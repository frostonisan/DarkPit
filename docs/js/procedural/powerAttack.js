import { getAttackEffectDefinition, resolveAttackEffects } from '../data/attackEffects.js';
import { POWER_BAREME } from '../data/powerBareme.js';
import {
  evaluatePowerEffects, finishPower, pricedPowerLine, powerNumber, roundPower, isPowerCalculationAllowed, deferredPower,
  getPowerStatDefinition,
} from './proc-bareme.js';

// Compare the projected control with its catalogue settings, without running combat.
// Doubling both Insolence weights leaves the probabilities unchanged.
function controlAdjustment(effect, definition, cfg, subtotal) {
  const actual = { ...definition, ...effect };
  if (actual.effectDuration <= 0) return -subtotal;
  if (cfg.reveil) {
    const { perte_pv_pourcent, deplacements, cout_par_point } = cfg.reveil;
    const risk = e => (Math.min(100, e.effectWakeBase + perte_pv_pourcent * e.effectWakeRatio)
      + Math.min(100, e.effectWakeBase + deplacements * e.effectWakeMovement)) / 2;
    return (risk(definition) - risk(actual)) * cout_par_point;
  }
  const { intervalle, priorite, activation } = cfg.cadence;
  const first = intervalle ? actual[intervalle] : actual.effectMinInterval;
  if (first >= actual.effectDuration) return -subtotal;
  const interval = e => intervalle ? e[intervalle] : (e.effectMinInterval + Math.max(e.effectMinInterval, e.effectMaxInterval)) / 2;
  const impact = e => {
    if (intervalle) return 1;
    const total = e.effectPriorityWeight + e.effectActivationWeight;
    return total ? (priorite * e.effectPriorityWeight + activation * e.effectActivationWeight) / total : 0;
  };
  // Smooth the frequency ratio to keep very short intervals below twice the standard cadence premium.
  const nominal = interval(definition);
  const cadence = 2 * nominal / (nominal + interval(actual));
  return subtotal * (cadence * impact(actual) / impact(definition) - 1);
}

// Measurements come from the same permanent profile as the attack's ratios.
export function evaluatePowerEffect(effect, { self = false, support = false, impact = 0,
  magicalDamage = POWER_BAREME.attaque_reference.magicalDamage } = {}) {
  if (!isPowerCalculationAllowed()) return deferredPower();
  const name = effect.effectName;
  const path = [self ? 'selfEffects' : 'effets', name];
  if (effect.statKey) {
    // On the delay and weight scales a beneficial percentage reduces the input.
    const sign = effect.effectModifierMode === 'percent' ? effect.modifierSign ?? 1 : 1;
    const temporary = evaluatePowerEffects([{ stat: effect.statKey, duration: effect.effectDuration ?? 0,
      value: effect.effectValue * sign, mode: effect.effectModifierMode }]);
    const cfg = POWER_BAREME.effet_temporaire;
    const fee = effect.effectDuration > 0 ? cfg.deblocage : 0;
    const row = pricedPowerLine(name, 1, { deblocage: fee + Math.abs(temporary.score) }, { path,
      label: effect.effectDisplay, fallback: temporary.incomplete,
      calculation: `${fee} + |${temporary.details[0]?.calculation ?? 0}|` });
    // A harmful self effect or a beneficial enemy effect remains a signed cost.
    if ((self && !effect.beneficial) || (!self && effect.beneficial && !support)) row.score *= -1;
    return finishPower([row]);
  }
  const cfg = Object.hasOwn(POWER_BAREME.effets, name) ? POWER_BAREME.effets[name] : null;
  if (!cfg) return finishPower([pricedPowerLine(name, 1, {}, { path, fallback: true })]);
  const definition = getAttackEffectDefinition(name);
  const base = cfg.niveau ? POWER_BAREME.primes_alterations[cfg.niveau] : cfg.deblocage || 0;
  const details = [pricedPowerLine(name, 1, { deblocage: base },
    { path, label: cfg.nom || definition?.effectDisplay || name })];
  for (const [parameter, cost] of Object.entries(cfg.tarifs_parametres || {})) {
    // At nominal duration/intensity the tier already covers the whole effect.
    let amount;
    if (parameter === 'point_de_soin_de_la_ressource') amount = impact;
    else if (parameter === 'HP_soigne_sur_reference') amount = support ? 0
      : powerNumber(effect.effectMagicalRatio) * magicalDamage;
    else amount = powerNumber(effect[parameter] ?? definition[parameter]) - definition[parameter];
    if (amount) details.push(pricedPowerLine(parameter, amount, { valeur_par_point: cost },
      { path: [...path, parameter] }));
  }
  if (cfg.cadence || cfg.reveil) {
    const subtotal = details.reduce((sum, line) => sum + line.score, 0);
    const delta = controlAdjustment(effect, definition, cfg, subtotal);
    if (delta) details.push(pricedPowerLine('controlAdjustment', 1, { deblocage: delta }, {
      label: cfg.reveil ? 'Probabilité de réveil' : 'Fréquence et nature des actions imposées',
      path: [...path, 'controlAdjustment'], calculation: String(roundPower(delta)),
    }));
  }
  return finishPower(details);
}

// Ratios are checked even when the owner has zero points or potential pricing is disabled.
function ratioDiagnostics(attack, current) {
  const diagnostics = [];
  function check(key, path) {
    if (!getPowerStatDefinition(key).fallback) return;
    diagnostics.push(pricedPowerLine('unknownRatio', 1, {}, {
      label: 'Statistique de ratio inconnue', fallback: true, path: [...path, String(key)],
    }));
  }
  for (const key of Object.keys(attack.ratio || {})) check(key, ['ratio']);
  // Targeting-only attacks can bypass measurement but still carry overrides.
  const resolved = !current?.effects && (attack.effectOverrides || attack.selfEffectOverrides)
    ? resolveAttackEffects({ ...attack }) : null;
  for (const [field, list] of [['effects', current?.effects ?? resolved?.resolvedEffects],
    ['selfEffects', current?.selfEffects ?? resolved?.resolvedSelfEffects]]) {
    for (const effect of list || []) {
      for (const [parameter, formula] of Object.entries(effect.parameterFormulas || {})) {
        for (const term of formula.ratios || []) check(term.stat, [field, effect.effectName, parameter, 'ratios']);
      }
    }
  }
  return diagnostics;
}

function priceComponents(attack, {
  dps = 0, directDps = dps, hps = 0, effects = [], selfEffects = [], nature = {}, flags = {}, mastery = 0,
  impact = 0, magicalDamage, summonLevel = 0, pricing = 'reference-fixe',
} = {}) {
  const cfg = POWER_BAREME.attaque_nouvelle;
  const details = [pricedPowerLine('attackAccess', 1, cfg, { category: 'attack' })];
  const add = (key, label, quantity, unit) => {
    if (quantity) details.push(pricedPowerLine(key, quantity, { valeur_par_point: unit }, { label, category: 'attack' }));
  };
  add('mastery', 'Maîtrise', mastery, cfg.maitrise);
  add('essences', 'Essences enchâssées', nature.profile?.total, cfg.essence);
  add('integrity', 'Intégrité', nature.combinationLevel, cfg.integrite[nature.colors?.length || 0]);
  add('distance', 'Distance', flags.isRange ? 1 : 0, cfg.distance);
  add('referenceDps', 'DPS avec effets', dps, cfg.valeur_par_DPS);
  add('referenceHps', 'Soins par seconde', hps, cfg.valeur_par_HPS);

  // Count each useful consequence once. Healing includes lifesteal. DoT ticks,
  // attack colours, built-in nature traits and visuals never add another slot.
  const consequences = new Set();
  if (directDps > 0) consequences.add('damage');
  if (hps > 0) consequences.add('healing');
  for (const [field, list] of [['effets', effects], ['selfEffects', selfEffects]]) {
    const self = field === 'selfEffects';
    const resolved = new Map(list.map(effect => [effect.effectName, effect]));
    for (const name of new Set([].concat(attack[field] || []))) {
      if (name !== 'none' && !resolved.has(name))
        details.push(pricedPowerLine(name, 1, {}, { fallback: true, path: ['effet-inconnu', name] }));
    }
    for (const [name, effect] of resolved) {
      if (effect.tacticalVisualOnly || ['none', 'deadshotfx', 'heal', 'lifesteal'].includes(name)) continue;
      const result = evaluatePowerEffect(effect, { self, support: attack.combatFunction === 'Support', impact, magicalDamage });
      if (!result.incomplete && result.score > 0) consequences.add(name);
      details.push(pricedPowerLine(name, 1, { deblocage: result.score }, {
        path: [field, name], label: effect.effectDisplay || name, breakdown: result, category: 'attack',
      }));
      // The restored HP belong to the resurrection itself. Keep fractions until
      // the final attack rounding. Never price the target or recurse into a summon.
      if (name === 'rez') add('restoredHP', 'PV restitués', impact, POWER_BAREME.effets.rez.par_pv_restitue);
      if (name === 'summonProfanation') {
        const tariff = POWER_BAREME.effets.summonProfanation;
        add('summonLevel', 'Niveau invoqué', summonLevel, tariff.par_niveau);
        add('corpseClaim', 'Confiscation du cadavre', 1, tariff.confiscation);
        add('cellOccupation', 'Occupation territoriale', 1, tariff.occupation);
        consequences.add('corpseClaim');
        consequences.add('cellOccupation');
      }
    }
  }

  const count = consequences.size;
  const extras = Math.max(0, count - 1);
  const percent = extras * cfg.cumul.premiere_majoration + extras * (extras - 1) / 2 * cfg.cumul.progression;
  const subtotal = details.reduce((sum, line) => sum + line.score, 0);
  const total = subtotal * (100 + percent) / 100;
  if (percent) details.push(pricedPowerLine('effectMultiplier', 1, { deblocage: total - subtotal }, {
    label: 'Cumul de ' + count + ' effets', category: 'attack', calculation: roundPower(subtotal) + ' × ' + percent + ' %',
  }));
  return { details, pricing, reference: { dps, hps, directDps, mastery, impact, summonLevel,
    effects: [...consequences], multiplier: 1 + percent / 100, subtotal, total } };
}

export function evaluateAttackComponents(attack, current, projected = null) {
  if (!isPowerCalculationAllowed()) return deferredPower();
  if (attack.unresolvedPower) return finishPower([pricedPowerLine('unresolvedAttack', 1, {},
    { fallback: true, path: [attack.attackKey || 'attaque-inconnue'] })]);
  // Targeting alone grants neither an attack unlock nor any scaling potential.
  const diagnostics = ratioDiagnostics(attack, current);
  if (attack.noImpact) return finishPower(diagnostics, {
    pricing: current?.pricing ?? 'reference-fixe',
    reference: { dps: 0, directDps: 0, hps: 0, impact: 0, mastery: 0, summonLevel: 0, effects: [],
      multiplier: 1, subtotal: 0, currentTotal: 0, projectedTotal: 0, normalizedGain: 0, potentialBonus: 0, total: 0 },
  });
  const cfg = POWER_BAREME.attaque_nouvelle;
  const { budget, tranche, taux } = cfg.potentiel;
  const { details, pricing, reference } = priceComponents(attack, current);
  details.push(...diagnostics);
  // Both prices already include the effect multiplier. Round only the final price.
  const currentTotal = reference.total;
  const projectedTotal = projected ? priceComponents(attack, projected).reference.total : currentTotal;
  const normalizedGain = budget > 0 ? (projectedTotal - currentTotal) * tranche / budget : 0;
  const potentialBonus = normalizedGain * taux;
  if (potentialBonus) details.push(pricedPowerLine('ratioPotential', normalizedGain, { valeur_par_point: taux }, {
    label: 'Potentiel des ratios', category: 'attack',
    calculation: `(${roundPower(projectedTotal)} − ${roundPower(currentTotal)}) × ${tranche}/${budget} × ${roundPower(taux * 100)} %`,
  }));
  const beforeTarget = currentTotal + potentialBonus;
  const discount = attack.attackTarget?.includes('self') ? beforeTarget * cfg.decote_soi_meme : 0;
  if (discount) details.push(pricedPowerLine('selfTarget', -discount, { valeur_par_point: 1 }, {
    label: 'Cible limitée au lanceur', category: 'attack',
    calculation: `−${roundPower(cfg.decote_soi_meme * 100)} % × ${roundPower(beforeTarget)}`,
  }));
  const total = beforeTarget - discount;
  const rounded = Math.max(cfg.deblocage, Math.round(total / cfg.arrondi) * cfg.arrondi);
  if (rounded !== total) details.push(pricedPowerLine('rounding', 1, { deblocage: rounded - total }, { label: 'Arrondi final' }));
  return finishPower(details, { pricing, reference: { ...reference, currentTotal, projectedTotal, normalizedGain, potentialBonus, total } });
}
