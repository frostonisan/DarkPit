import { POWER_BAREME } from '../data/powerBareme.js';
import {
  evaluatePowerEffects, finishPower, pricedPowerLine, powerNumber, isPowerCalculationAllowed, deferredPower,
} from './proc-bareme.js';

// Prices describe the attack itself. The caller supplies only measurements on
// the fixed reference profile, never the owner's statistics or combat state.
export function evaluatePowerEffect(effect, { self = false, support = false } = {}) {
  if (!isPowerCalculationAllowed()) return deferredPower();
  const name = effect.effectName;
  const path = [self ? 'selfEffects' : 'effets', name];
  if (effect.statKey) {
    const permanent = evaluatePowerEffects([{ stat: effect.statKey,
      value: effect.effectValue, mode: effect.effectModifierMode }]);
    const cfg = POWER_BAREME.effet_temporaire;
    const amount = Math.abs(permanent.score) * cfg.fraction_permanent
      * powerNumber(effect.effectDuration) / cfg.duree_reference_secondes;
    const row = pricedPowerLine(name, 1, { deblocage: cfg.deblocage + amount }, { path,
      label: effect.effectDisplay, fallback: permanent.incomplete,
      calculation: `${cfg.deblocage} + ${Math.abs(permanent.score)} × ${cfg.fraction_permanent} × ${effect.effectDuration}/${cfg.duree_reference_secondes}` });
    // A harmful self effect or a beneficial enemy effect remains a signed cost.
    if ((self && !effect.beneficial) || (!self && effect.beneficial && !support)) row.score *= -1;
    return finishPower([row]);
  }
  const cfg = Object.hasOwn(POWER_BAREME.effets, name) ? POWER_BAREME.effets[name] : null;
  if (!cfg) return finishPower([pricedPowerLine(name, 1, {}, { path, fallback: true })]);
  const n = key => powerNumber(effect[key]);
  const ratio = key => effect[key] === 'attacker' ? 1 : n(key);
  const quantities = {
    degat_fixe_total: n('effectDot'), ratio_physique_sur_reference_100: ratio('effectPhysicalRatio'),
    ratio_magique_sur_reference_100: ratio('effectMagicalRatio'),
    point_de_degats_par_tick: n('effectDot'), charge_max_supplementaire: Math.max(0, n('effectStack') - 1),
    HP_soigne_sur_reference: support ? 0 : ratio('effectMagicalRatio') * POWER_BAREME.attaque_reference.magicalDamage,
    point_de_soin_de_la_ressource: POWER_BAREME.references.jarretHeal,
    point_de_ratio_de_soin_base_en_pourcentage: POWER_BAREME.references.lifestealPercent,
    case: n('effectDistance'), point_de_recul_des_timings: n(name === 'dephasage' ? 'effectAmount' : 'effectMovementRecoilPercent'),
    point_de_pourcentage_de_poids: n('effectWeightPercent'), seconde: n('effectDuration'),
    charge_de_deplacement_retiree: 1, HP_max_retire: n('effectAmount'),
    case_au_dela_de_1: Math.max(0, n('effectSize') - 1), point_de_ralentissement: n('effectSlowPercent'),
  };
  const details = [pricedPowerLine(name, 1, cfg, { path, label: cfg.nom })];
  for (const [parameter, cost] of Object.entries(cfg.tarifs_parametres || {})) {
    details.push(pricedPowerLine(parameter, quantities[parameter] ?? 0, { valeur_par_point: cost },
      { path: [...path, parameter], fallback: !Number.isFinite(quantities[parameter]) }));
  }
  return finishPower(details);
}

export function evaluateAttackComponents(attack, { dps = 0, hps = 0, effects = [], selfEffects = [], nature = {}, flags = {} } = {}) {
  if (!isPowerCalculationAllowed()) return deferredPower();
  const cfg = POWER_BAREME.attaque_nouvelle;
  const details = [pricedPowerLine('attackAccess', 1, cfg),
    pricedPowerLine('referenceDps', dps, { valeur_par_point: cfg.valeur_par_DPS }, { category: 'attack' }),
    pricedPowerLine('referenceHps', hps, { valeur_par_point: cfg.valeur_par_HPS })];
  for (const [declared, resolved] of [[attack.effets, effects], [attack.selfEffects, selfEffects]]) {
    for (const name of new Set([].concat(declared || []))) {
      if (name !== 'none' && !resolved.some(effect => effect.effectName === name))
        details.push(pricedPowerLine(name, 1, {}, { fallback: true, path: ['effet-inconnu', name] }));
    }
  }
  const addTrait = (key, q) => { if (q) details.push(pricedPowerLine(key, q, POWER_BAREME.traits_attaque[key])); };
  addTrait('distance', flags.isRange ? 1 : 0);
  addTrait('inesquivable_explicite', attack.isUndodgeable === true ? 1 : 0);
  const signature = nature.signature;
  if (signature && signature.key !== 'resonance') addTrait(signature.key, signature.amount ?? signature.percent ?? 0);
  for (const [list, self] of [[effects, false], [selfEffects, true]]) for (const effect of list) {
    const result = evaluatePowerEffect(effect, { self, support: attack.combatFunction === 'Support' });
    details.push({ ...pricedPowerLine(effect.effectName, 1, { deblocage: result.score }),
      path: [self ? 'selfEffects' : 'effets', effect.effectName], label: effect.effectDisplay, breakdown: result });
  }
  return finishPower(details, { reference: { dps, hps } });
}

export function evaluateIndependentAttackPower(attack, components, baseline = null) {
  if (!isPowerCalculationAllowed()) return deferredPower();
  const key = attack.functionName || attack.attackKey;
  if (attack.unresolvedPower) return finishPower([pricedPowerLine('unresolvedAttack', 1, {},
    { fallback: true, path: [key || 'attaque-inconnue'] })]);
  const fixed = Object.hasOwn(POWER_BAREME.attaques, key) ? POWER_BAREME.attaques[key] : null;
  const details = [];
  if (fixed && baseline) {
    details.push(pricedPowerLine('catalogueAttack', 1, fixed, { path: [key], label: fixed.nom }));
    if (components.score !== baseline.score || components.incomplete) {
      details.push({ ...pricedPowerLine('attackVariation', 1, {}), score: components.score - baseline.score,
        calculation: `${components.score} − ${baseline.score}`, comparison: { reference: baseline, variant: components },
        fallback: components.incomplete, path: [key, 'variation-propre'] });
    }
  } else details.push(...components.details);
  const step = POWER_BAREME.attaque_nouvelle.arrondi;
  const total = details.reduce((sum, row) => sum + row.score, 0);
  const adjustment = Math.max(POWER_BAREME.attaque_nouvelle.deblocage, Math.round(total / step) * step) - total;
  if (adjustment) details.push(pricedPowerLine('rounding', 1, { deblocage: adjustment }));
  return finishPower(details, { reference: components.reference, pricing: fixed && baseline ? 'catalogue-plus-variation' : 'reference-fixe' });
}
