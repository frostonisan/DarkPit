import { aberrationSprite } from '../data/entityVisuals.js';
import { POWER_HELPER_LABELS, buildPowerUncertaintyHelper, buildPowerBreakdownHelper } from '../data/helpers.js';
import { entitySizeInCells } from '../board/model.js';
import { powerStatKey, metadata, isUmbraRestricted } from '../entities/umbraRestrictions.js';
export { powerStatKey, isUmbraRestricted, isPowerEntityAwakened, filterRestrictedUmbras } from '../entities/umbraRestrictions.js';

import { POWER_BAREME } from '../data/powerBareme.js';
import { EQUIPMENT_PROFILES, EQUIPMENT_DELTAS, SCROLL_POWER } from '../data/equipmentPowerReference.js';
import { evaluateDefenseInteraction } from './powerDefense.js';
import { getEquippedPercentGains } from './powerEquipment.js';
import { isPercentModifier } from '../entities/statModifiers.js';
import { itemPoison } from '../items/itemEffects.js';
import { getScrollAttack } from '../data/attackScrolls.js';
export { POWER_BAREME };

// This module is pure: evaluation never creates items, restores pools or saves.
// Compatibility settings for the independent rate preview; all Power prices
// come from the editable tariff. No fallback price is invented for unknown data.
export const POWER_RULES = {
  get version() { return POWER_BAREME.version; },
  get pointsPerLevel() { return POWER_BAREME.conversion.points_par_niveau; },
  get maxLevel() { return POWER_BAREME.conversion.niveau_max; },
  get qualityByPower() { return POWER_BAREME.conversion.qualites; },
  get dpsCoefficient() { return POWER_BAREME.attaque_nouvelle.valeur_par_DPS; },
  get hpsCoefficient() { return POWER_BAREME.attaque_nouvelle.valeur_par_HPS; },
  maxDepth: 8, rateActions: 100, maxRateActions: 10000, minimumHorizonMs: 60000,
  unknownCoefficient: 0, premiums: { get additionalAttack() { return POWER_BAREME.diversite.pourcent_par_ajout / 100; } },
};

// Set synchronously by the existing battle lifecycle, including restored fights.
// Deferred results never masquerade as zero Power and are never persisted.
let powerCombatActive = false;
export function setPowerCombatActive(active) { powerCombatActive = !!active; }
export function isPowerCalculationAllowed() { return !powerCombatActive; }
export function deferredPower() {
  return { score: null, details: [], fallbacks: [], deferred: true, incomplete: true,
    eligibleForGeneration: false, reason: 'Calcul Power suspendu pendant le combat.' };
}

// Reglage : floor = points fixes hors multiplicateur ; coefficient = bonus additif.
// Exemple : 100 points quantitatifs, socle 50, coefficient 0.25 => 175 points.
// Les zeros sont volontaires : deja chiffre dans DPS/HPS, ou tarif a equilibrer.
// Les groupes des mecaniques peuvent restreindre la base (damage/healing/summon).
export const TACTICAL_RULES = {
  maxScore: 999999999,
  maxNodes: 512,
  maxDepth: 8,
  consequences: {
    suppression: { floor: 100, coefficient: 0.95 },
    generation_entite: { floor: 50, coefficient: 0.25 },
    resurrection: { floor: 10, coefficient: 0 },
    generation_objet: { floor: 10, coefficient: 0 },
    direct: { floor: 0, coefficient: 0 },
    differe: { floor: 0, coefficient: 0 },
    periodique: { floor: 0, coefficient: 0 },
    definitive: { floor: 0, coefficient: 0 },
    prolongee: { floor: 0, coefficient: 0 },
    temporaire: { floor: 0, coefficient: 0 },
    soin: { floor: 0, coefficient: 0, scope: 'healing', coveredBy: 'hps' },
    degats: { floor: 0, coefficient: 0, scope: 'damage', coveredBy: 'dps' },
    renforcement: { floor: 0, coefficient: 0 },
    affaiblissement: { floor: 0, coefficient: 0 },
    blocage_total: { floor: 0, coefficient: 0 },
    blocage_partiel: { floor: 0, coefficient: 0 },
    deplacement_entite: { floor: 0, coefficient: 0 },
    multicible: { floor: 0, coefficient: 0 },
    dissimulation: { floor: 0, coefficient: 0 },
    revelation: { floor: 0, coefficient: 0 },
    modification_aggro: { floor: 0, coefficient: 0 },
    ciblage_force: { floor: 0, coefficient: 0 },
    fixe: { floor: 0, coefficient: 0 },
    proportionnel: { floor: 0, coefficient: 0 },
    entite: { floor: 0, coefficient: 0 },
    terrain: { floor: 0, coefficient: 0 },
    allie: { floor: 0, coefficient: 0 },
    ennemi: { floor: 0, coefficient: 0 },
    vivant: { floor: 0, coefficient: 0 },
    mort: { floor: 0, coefficient: 0 },
    melee: { floor: 0, coefficient: 0 },
    distance: { floor: 0, coefficient: 0 },
    harmonie: { floor: 0, coefficient: 0 },
    maitrise: { floor: 0, coefficient: 0 },
  },
};

export function integerPower(value) {
  if (Number.isNaN(Number(value))) throw new TypeError('Power non numerique');
  return Math.round(Math.max(-TACTICAL_RULES.maxScore, Math.min(TACTICAL_RULES.maxScore, Number(value))));
}

// Functions passed as mechanics are inspected, never invoked. Repeated branches
// merge provenance; tacticalId explicitly distinguishes independent applications.
export function collectTacticalConsequences(root = {}, { effects = [], mechanicFor = () => null, inferred = [], source = 'attack' } = {}) {
  const rows = new Map();
  const diagnostics = [];
  const pathNodes = new Set();
  const visited = new Set();
  let nodes = 0;
  const list = value => Array.isArray(value) ? value : [];
  const rootTarget = list(root.attackTarget).includes('self') ? 'self'
    : list(root.attackTarget).includes('hexa') ? 'terrain'
    : `${list(root.attackTarget).includes('ally') ? 'ally' : 'enemy'}${list(root.deadTarget).includes('yes') ? '-corpse' : ''}`;
  const diagnose = (reason, path) => diagnostics.push({ reason, path: [...path] });
  function visit(node, context, path, depth = 0) {
    if (!node) return;
    if (depth > TACTICAL_RULES.maxDepth || ++nodes > TACTICAL_RULES.maxNodes) { diagnose('limite-parcours', path); return; }
    if (pathNodes.has(node)) { diagnose('reference-circulaire', path); return; }
    pathNodes.add(node);
    const target = node.target || context.target;
    const identity = node.tacticalId || context.identity;
    const quantity = node.quantity ?? context.quantity;
    const scope = node.tacticalScope || context.scope;
    if (!Number.isFinite(quantity) || quantity < 0) { diagnose('quantite-invalide', path); pathNodes.delete(node); return; }
    if (node.tacticalConsequence !== undefined && !Array.isArray(node.tacticalConsequence)) diagnose('liste-invalide', path);
    for (const keyword of new Set(list(node.tacticalConsequence))) {
      const rule = typeof keyword === 'string' && own(TACTICAL_RULES.consequences, keyword) ? TACTICAL_RULES.consequences[keyword] : null;
      if (!rule) { diagnose(`mot-cle-inconnu:${String(keyword)}`, path); continue; }
      const basis = node.tacticalScope || rule.scope || scope;
      if (!['attack', 'damage', 'healing', 'summon'].includes(basis)) { diagnose(`portee-invalide:${basis}`, path); continue; }
      const key = JSON.stringify([identity, target, keyword]);
      const existing = rows.get(key);
      if (existing) {
        existing.sources.push([...path]);
        if (existing.quantity !== quantity) diagnose(`declaration-contradictoire:${keyword}`, path);
        // A generic declaration and its specific mechanic describe one effect.
        if (existing.scope === 'attack') existing.scope = basis;
        else if (basis !== 'attack' && existing.scope !== basis) diagnose(`portee-contradictoire:${keyword}`, path);
        continue;
      }
      rows.set(key, { keyword, scope: basis, target, quantity, identity, sources: [[...path]] });
    }
    if (node.tacticalEffects !== undefined && !Array.isArray(node.tacticalEffects)) diagnose('groupes-invalides', path);
    list(node.tacticalEffects).slice(0, TACTICAL_RULES.maxNodes).forEach((group, index) => visit(group, { target, identity, quantity, scope }, [...path, group?.id || `group-${index}`], depth + 1));
    if (list(node.tacticalEffects).length > TACTICAL_RULES.maxNodes) diagnose('limite-parcours', path);
    for (const name of list(node.tacticalMechanics)) {
      const mechanic = mechanicFor(name);
      if (!mechanic) diagnose(`mecanique-inconnue:${name}`, path);
      else visit(mechanic, { target, identity, quantity, scope }, [...path, `mechanic:${name}`], depth + 1);
    }
    pathNodes.delete(node);
  }
  const context = { target: rootTarget, identity: '', quantity: 1, scope: 'attack' };
  visit(root, context, [source]);
  for (const node of inferred) visit(node, context, [source, 'inferred', ...(node.id ? [node.id] : [])]);
  for (const [field, self] of [['effets', false], ['selfEffects', true]]) {
    for (const name of list(root[field])) {
      const key = `${field}:${name}`;
      if (visited.has(key)) continue;
      visited.add(key);
      const path = [source, `${field}:${name}`];
      const snapshot = self ? root.resolvedSelfEffects : root.resolvedEffects;
      const effect = (snapshot || effects).find(entry => entry.effectName === name)
        || (name === 'none' ? effects.find(entry => entry.effectName === name) : null);
      if (!effect) { diagnose(`effet-inconnu:${name}`, path); continue; }
      const handler = mechanicFor(name, { self });
      const ctx = { ...context, target: self ? 'self' : rootTarget, scope: handler?.tacticalScope || 'attack' };
      visit(effect, ctx, path);
      if (handler) visit(handler, ctx, [...path, `mechanic:${handler.name || name}`]);
      else if (!effect.tacticalVisualOnly) diagnose(`mecanique-absente:${name}`, path);
    }
  }
  return { rows: [...rows.values()], diagnostics, incomplete: diagnostics.length > 0 };
}

export function evaluateTacticalPower(collected, basis = {}, { covered = [] } = {}) {
  if (!isPowerCalculationAllowed()) return { ...deferredPower(), floor: 0, bonus: 0, rows: [], diagnostics: [] };
  const diagnostics = [...collected.diagnostics];
  const coveredSet = new Set(covered);
  const rows = collected.rows.map(row => {
    const rule = TACTICAL_RULES.consequences[row.keyword];
    const valid = rule && Number.isFinite(rule.floor) && rule.floor >= 0 && Number.isFinite(rule.coefficient) && rule.coefficient >= 0;
    if (!valid) diagnostics.push({ reason: `bareme-invalide:${row.keyword}`, path: row.sources[0] });
    const alreadyCovered = valid && rule.coveredBy && coveredSet.has(rule.coveredBy);
    const amount = Math.max(0, powerNumber(basis[row.scope]));
    const floor = valid && !alreadyCovered ? rule.floor * row.quantity : 0;
    const coefficient = valid && !alreadyCovered ? rule.coefficient * row.quantity : 0;
    return { ...row, floor, coefficient, basis: amount, bonus: amount * coefficient,
      score: integerPower(floor + amount * coefficient),
      coveredBy: alreadyCovered ? rule.coveredBy : null };
  });
  const floor = rows.reduce((sum, row) => sum + row.floor, 0);
  const bonus = rows.reduce((sum, row) => sum + row.bonus, 0);
  return { floor, bonus, coefficient: rows.reduce((sum, row) => sum + row.coefficient, 0),
    score: integerPower(floor + bonus), rows, diagnostics, incomplete: diagnostics.length > 0,
    saturated: floor + bonus > TACTICAL_RULES.maxScore };
}

const own = (object, key) => Object.prototype.hasOwnProperty.call(object || {}, key);
export const powerNumber = (value, fallback = 0) => Number.isFinite(Number(value)) ? Number(value) : fallback;
export const roundPower = value => Math.round(powerNumber(value) * 100) / 100;

export function getPowerStatDefinition(stat, hints = {}) {
  const key = powerStatKey(stat);
  const meta = metadata.get(key) || metadata.get(key.replace(/Plus$/, '')) || hints;
  const tariff = own(POWER_BAREME.umbras, key) ? POWER_BAREME.umbras[key]
    : own(POWER_BAREME.statistiques, key) ? POWER_BAREME.statistiques[key] : null;
  const valid = tariff && Number.isFinite(tariff.valeur_par_point) && tariff.valeur_par_point >= 0
    && Number.isFinite(tariff.deblocage) && tariff.deblocage >= 0;
  const excluded = POWER_BAREME.champs_derives_exclus.includes(key);
  const rank = Number(String(meta.type || '').split('-').pop()) || 0;
  const category = String(meta.type || '').startsWith('defense') || ['HP', 'armor', 'physicalResistance', 'magicalResistance', 'dodge'].includes(key) ? 'defense'
    : String(meta.type || '').startsWith('attaque') || ['physicalDamage', 'magicalDamage', 'piercingDamage', 'physicalPen', 'magicalPen'].includes(key) ? 'attack' : 'utility';
  return { stat: key, rank, category, nature: meta.nature || 'statistic',
    coefficient: valid ? tariff.valeur_par_point : 0, unlock: valid ? tariff.deblocage : 0,
    label: tariff?.nom || meta.name || key, excluded,
    fallback: !excluded && (!valid || tariff.eligible_generation === false),
    path: [key, excluded ? 'derive-non-recompte' : !tariff ? 'non-tarife' : tariff.statut || 'bareme'] };
}

function valuesByUnit(value, stat, mode) {
  if (!value || typeof value !== 'object') return [{ unit: mode, quantity: powerNumber(value) }];
  if (own(value, 'current') || own(value, 'max')) {
    const amount = value.max ?? value.current;
    return [{ unit: 'flat', quantity: powerNumber(amount) }];
  }
  return ['flat', 'percent'].filter(unit => own(value, unit))
    .map(unit => ({ unit, quantity: powerNumber(value[unit]) }));
}

export function normalizePowerEffects(effects = []) {
  const groups = new Map();
  for (const effect of Array.isArray(effects) ? effects : []) {
    if (!effect || typeof effect !== 'object') continue;
    const type = String(effect.type || 'stat').toLowerCase();
    const entries = effect.stats && typeof effect.stats === 'object'
      ? Object.entries(effect.stats) : [[effect.stat || effect.umbra || effect.umbraKey, effect.value ?? effect.amount ?? effect.quantity ?? 1]];
    for (const [rawKey, value] of entries) {
      if (!rawKey) continue;
      const base = powerStatKey(rawKey);
      const stat = effect.variant === '+' && !base.endsWith('Plus') ? base + 'Plus' : base;
      const mode = effect.mode === 'speed-percent' ? 'speed-percent' : isPercentModifier(effect) ? 'percent' : 'flat';
      for (const entry of valuesByUnit(value, stat, mode)) {
        const quantity = type === 'stat-malus' ? -Math.abs(entry.quantity) : entry.quantity;
        const condition = JSON.stringify([effect.condition ?? null, effect.trigger ?? null, effect.duration ?? effect.effectDuration ?? null,
          effect.target ?? null, effect.stacking ?? null, effect.grantsUmbra ?? null]);
        const id = JSON.stringify([stat, entry.unit, condition]);
        const group = groups.get(id) || { stat, unit: entry.unit, quantity: 0, hints: effect, condition, sources: [] };
        group.quantity += quantity;
        group.sources.push({ type, source: effect.source || 'propriete', quantity, unit: entry.unit });
        groups.set(id, group);
      }
    }
  }
  return [...groups.values()].filter(entry => entry.quantity !== 0);
}

function premiumDetail(stat, score, source = stat) {
  return { stat, quantity: 1, unit: 'premium', kind: 'premium', coefficient: score, power: score,
    score, category: 'utility', fallback: false, path: [source], iterations: 1 };
}

function addDiversity(details, values, stat, label, category) {
  const percent = Math.max(0, values.size - 1) * POWER_BAREME.diversite.pourcent_par_ajout;
  if (!percent) return 1;
  const subtotal = [...values.values()].reduce((sum, score) => sum + score, 0);
  // Keep the attack total independent of fractional defense adjustments.
  // Timed item bonuses, in contrast, are prorated before the final item rounding.
  const bonus = subtotal * percent / 100;
  details.push({ ...premiumDetail(stat, category === 'attack' ? integerPower(bonus) : bonus), category,
    label: `Diversité de ${values.size} ${label}`, quantity: subtotal, coefficient: percent / 100,
    calculation: `${roundPower(subtotal)} × ${percent} %` });
  return 1 + percent / 100;
}

function priceStatLines(effects, equippedGains = null) {
  const unlocked = new Set();
  const entries = normalizePowerEffects(effects);
  const referenceSeconds = POWER_BAREME.effet_temporaire.duree_reference_secondes;
  const duration = entry => entry.hints.duration ?? entry.hints.effectDuration;
  // Price the access once, for the longest grant of the same stat, irrespective of input order.
  if (entries.some(entry => duration(entry) != null)) {
    entries.sort((a, b) => (duration(b) ?? referenceSeconds) - (duration(a) ?? referenceSeconds));
  }
  return entries.flatMap(entry => {
    const definition = getPowerStatDefinition(entry.stat, entry.hints);
    if (definition.excluded) return [];
    let quantity = entry.quantity;
    let fallback = definition.fallback;
    const relative = entry.unit === 'percent';
    const actual = relative && duration(entry) == null && equippedGains?.get(entry.stat);
    let reference;
    if (actual) {
      quantity = actual.percent ? actual.gain * entry.quantity / actual.percent : 0;
    } else if (entry.stat === 'speed') {
      // Positive quoted speed points mean a faster frequency. The engine's
      // signed millisecond and relative-delay modifiers use the fixed reference.
      const delay = entry.unit === 'speed-percent' ? null : entry.unit === 'percent'
        ? POWER_BAREME.references.speed * (1 + quantity / 100) : POWER_BAREME.references.speed + quantity;
      if (delay !== null) {
        fallback ||= !(delay > 0);
        quantity = delay > 0 ? (POWER_BAREME.references.speed / delay - 1) * 100 : 0;
      }
    } else if (relative) {
      const key = entry.stat.replace(/Plus$/, '');
      reference = own(POWER_BAREME.references, key) ? POWER_BAREME.references[key] : null;
      fallback ||= !Number.isFinite(reference) || reference <= 0;
      quantity = fallback ? 0 : reference * quantity / 100;
    }
    const rawQuantity = actual ? quantity : entry.quantity;
    if (entry.stat === 'weight') quantity = -quantity;
    const seconds = duration(entry);
    const timed = seconds != null;
    const valid = !timed || (Number.isFinite(seconds) && seconds >= 0);
    fallback ||= !valid;
    const factor = !valid ? 0 : timed ? seconds / referenceSeconds : 1;
    const unlock = quantity > 0 && factor > 0 && !unlocked.has(entry.stat) ? definition.unlock : 0;
    if (quantity > 0 && factor > 0) unlocked.add(entry.stat);
    const coefficient = definition.coefficient;
    const potential = relative && !actual && quantity > 0 ? 1 + POWER_BAREME.prime_potentiel_pourcentage : 1;
    const amount = (unlock + quantity * coefficient * potential) * factor;
    const points = actual ? `(${entry.quantity} % → ${roundPower(quantity)} sur le porteur)`
      : reference ? `(${reference} × ${entry.stat === 'weight' ? -entry.quantity : entry.quantity} %)` : roundPower(quantity);
    const calculation = `${unlock} + ${points} × ${coefficient}` + (potential !== 1 ? ` × ${roundPower(potential)}` : '');
    return [{ ...definition, ...entry, quantity: roundPower(quantity), rawQuantity,
      kind: definition.nature, coefficient, power: coefficient, unlock,
      score: timed || relative ? amount : roundPower(amount), fallback,
      ...(relative ? { percent: entry.quantity, reference, potential, equipped: !!actual } : {}),
      ...(actual ? { unit: 'flat' } : {}),
      ...(timed ? { durationSeconds: seconds, unit: 'temporary' } : {}),
      ...(!valid ? { path: [entry.stat, 'durée invalide'] } : {}),
      calculation: timed ? `(${calculation}) × ${seconds}/${referenceSeconds}` : calculation, iterations: 1 }];
  });
}

export function evaluatePowerEffects(effects) {
  if (!isPowerCalculationAllowed()) return deferredPower();
  return finishPower(priceStatLines(effects));
}

export function pricedPowerLine(stat, quantity, tariff, extra = {}) {
  const unlock = quantity > 0 ? powerNumber(tariff?.deblocage ?? tariff?.valeur_fixe) : 0;
  const coefficient = powerNumber(tariff?.valeur_par_point);
  return { ...premiumDetail(stat, unlock + quantity * coefficient), quantity, coefficient, unlock,
    label: tariff?.nom || stat, calculation: `${unlock} + ${roundPower(quantity)} × ${coefficient}`, ...extra };
}

export function finishPower(details, extra = {}) {
  if (!isPowerCalculationAllowed()) return deferredPower();
  const exact = details.reduce((sum, row) => sum + row.score, 0);
  const valued = details.filter(row => row.stat !== 'rounding' && row.stat !== 'scoreCap');
  const positiveScore = integerPower(valued.reduce((sum, row) => sum + (row.breakdown?.positiveScore ?? Math.max(0, row.score)), 0));
  const negativeScore = integerPower(valued.reduce((sum, row) => sum + (row.breakdown?.negativeScore ?? Math.max(0, -row.score)), 0));
  details = details.map(row => ({ ...row, score: integerPower(row.score) }));
  const score = integerPower(exact);
  const correction = score - details.reduce((sum, row) => sum + row.score, 0);
  if (correction) details.push({ ...premiumDetail(Math.abs(exact) > TACTICAL_RULES.maxScore ? 'scoreCap' : 'rounding', correction) });
  const fallbacks = details.flatMap(row => row.breakdown?.fallbacks || (row.fallback ? [{ stat: row.stat, path: row.path }] : []));
  return {
    incomplete: fallbacks.length > 0, eligibleForGeneration: fallbacks.length === 0,
    version: POWER_RULES.version, score, positiveScore, negativeScore, details,
    quality: qualityFromPower(score), equivalentLevel: equivalentPowerLevel(score),
    provisional: true, fallbacks,
    categories: groupPowerByCategory(details), negativeDiscount: 0, lineMixMultiplier: 1,
    saturated: Math.abs(exact) > TACTICAL_RULES.maxScore, ...extra,
  };
}

export function equivalentPowerLevel(score) {
  return Math.min(POWER_RULES.maxLevel, Math.max(1, Math.ceil(Math.max(0, powerNumber(score)) / POWER_RULES.pointsPerLevel)));
}

export function qualityFromPower(score) {
  return POWER_RULES.qualityByPower.reduce((quality, threshold, index) => score >= threshold ? index : quality, 0);
}

export function getScoredItemQuality(item, result = null) {
  if (item?.itemQuality !== undefined && item?.itemQuality !== null && Number.isFinite(Number(item.itemQuality))) return Number(item.itemQuality);
  if (Number.isFinite(item?.generatedPowerQuality)) return item.generatedPowerQuality;
  if (!isPowerCalculationAllowed()) return Number.isFinite(item?.powerQuality) ? item.powerQuality : 0;
  return (result || evaluateItemPower(item)).quality;
}

export function evaluateItemTariff(item = {}, equippedGains = null) {
  if (!isPowerCalculationAllowed()) return deferredPower();
  const itemTypes = [].concat(item.itemType || []);
  const duration = item.duration ?? item.effectDuration;
  const effects = (Array.isArray(item.Stuffeffets) ? item.Stuffeffets : []).flatMap(effect =>
    effect?.stats && typeof effect.stats === 'object'
      ? Object.entries(effect.stats).map(([stat, value]) => ({ ...effect, stats: undefined, stat, value })) : [effect]).filter(Boolean);
  const details = [];
  const statEffects = [];
  const types = POWER_BAREME.types_objets;
  const add = (stat, q, tariff) => { if (q) details.push(pricedPowerLine(stat, q, tariff)); };
  for (const source of effects) {
    const effect = duration != null && source.duration == null && source.effectDuration == null
      ? { ...source, duration } : source;
    if (effect.stat === 'shift' && effect.value && typeof effect.value === 'object' && 'current' in effect.value) {
      add('movementCharges', powerNumber(effect.value.current), types.charge_deplacement_ponctuelle);
      statEffects.push({ ...effect, value: powerNumber(effect.value.max) });
    } else if (effect.stat === 'fadedLife' && effect.value?.percent == null) {
      statEffects.push({ ...effect, value: effect.value?.current ?? effect.value?.max ?? effect.value?.flat ?? effect.value });
    } else statEffects.push(effect);
    if (effect.stat === 'extraLife') {
      const q = powerNumber(effect.value?.max ?? effect.value?.flat ?? (isPercentModifier(effect) ? 0 : effect.value));
      const rule = types.recharge_vie_supplementaire;
      const days = Math.max(1, powerNumber(effect.rechargeDays, 3));
      add('rechargeExtraLife', q * Math.max(0, rule.reference_jours - days), { valeur_par_point: rule.valeur_par_jour_gagne_par_vie });
    }
    if (!effect.stat && !effect.umbra && !effect.umbraKey && effect.type !== 'none')
      details.push({ ...premiumDetail(effect.type || 'unknown-effect', 0), fallback: true, path: ['objet', 'non-tarife'] });
  }
  const grant = item.permanentStat;
  if (itemTypes.includes('permanent') && grant) {
    add('crystalAccess', 1, types.cristal_permanent);
    if (Number.isSafeInteger(grant.amount) && grant.amount > 0 && !getPowerStatDefinition(grant.key).excluded) {
      statEffects.push({ stat: grant.key, value: grant.key === 'weight' ? -grant.amount : grant.amount,
        mode: grant.key === 'speed' ? 'speed-percent' : 'flat' });
    } else details.push({ ...premiumDetail('permanentStat', 0), fallback: true, path: ['cristal-invalide'] });
  }
  const bonuses = new Map();
  const statLines = priceStatLines(statEffects, equippedGains);
  details.push(...statLines);
  for (const row of statLines) {
    if (row.fallback || row.score <= 0) continue;
    const key = row.stat.replace(/Plus$/, '');
    bonuses.set(key, (bonuses.get(key) || 0) + row.score);
  }
  const lineMixMultiplier = addDiversity(details, bonuses, 'itemDiversity', 'statistiques', 'utility');
  if (itemTypes.includes('stuff') || (!itemTypes.length && effects.length)) add('equipment', 1, types.equipement);
  const itemEffects = new Set([].concat(item.effets || []));
  if (itemEffects.has('itemRez')) {
    add('itemRez', 1, types.resurrection_ponctuelle);
    add('heal', powerNumber(item.HealAmount), { valeur_par_point: types.resurrection_ponctuelle.valeur_par_HP_rendu });
  } else if (itemEffects.has('itemHeal')) add('heal', powerNumber(item.HealAmount), types.soin_ponctuel);
  if (itemEffects.has('itemMovement')) add('movementCharges', powerNumber(item.MovementAmount), types.charge_deplacement_ponctuelle);
  for (const [effect, field] of [['itemFadedLife','FadedLifeAmount'],['itemExtraLife','ExtraLifeAmount'],['itemEternalLife','EternalLifeAmount']])
    if (itemEffects.has(effect)) details.push(...evaluatePowerEffects([{ stat: 'fadedLife', value: item[field] || 0 }]).details);
  if (itemEffects.has('itemDamage')) {
    const q = ['physicalDamage', 'piercingDamage', 'hybridalDamage'].reduce((sum, key) => sum + powerNumber(item[key]), 0)
      + powerNumber(item.magicalDamage ?? item.MagicDamage);
    add('damage', q, types.degats_ponctuels);
  }
  add('bagSlotBonus', powerNumber(item.bagSlotBonus), types.emplacement_sac);
  for (const effect of itemEffects) {
    if (effect === 'itemLearnAttack') {
      const attack = getScrollAttack(item);
      const price = attack && SCROLL_POWER[attack.attackId];
      details.push(pricedPowerLine(effect, 1, { deblocage: price }, {
        label: attack?.displayName || 'Parchemin inconnu', calculation: 'Attaque sans porteur',
        fallback: !Number.isFinite(price), path: [item.scrollAttackId, 'parchemin'],
      }));
      continue;
    }
    if (effect === 'itemPoison' || effect === 'Unpoison') {
      // Inflicting or clearing the same alteration uses its tier once.
      // One dose also delivers a single damage budget over its lifetime.
      const tier = POWER_BAREME.effets.poison.niveau;
      const premium = POWER_BAREME.primes_alterations[tier];
      details.push(pricedPowerLine(effect, 1, { deblocage: premium }, {
        label: effect === 'itemPoison' ? 'Poison' : 'Guérison du poison',
        calculation: `Palier ${tier} · ${premium}`, fallback: !Number.isFinite(premium),
      }));
      if (effect === 'itemPoison') add('damage', itemPoison.effectDot, types.degats_ponctuels);
      continue;
    }
    if (['none','itemHeal','itemRez','itemDamage','itemMovement','itemFadedLife','itemExtraLife','itemEternalLife','itemPermanentStat'].includes(effect)) continue;
    if (effect === 'itemResetProgression') add(effect, 1, types.reinitialisation_progression);
    else details.push({ ...premiumDetail(effect, 0), fallback: true, path: [effect, 'non-tarife'] });
  }
  if (own(POWER_BAREME.objets_a_verifier, item.serial)) details.push({
    ...premiumDetail('itemReview', 0), fallback: true, path: [item.serial, POWER_BAREME.objets_a_verifier[item.serial]],
  });
  return finishPower(details, { lineMixMultiplier });
}

// Only permanent modifiers affect the projection. A copy, a renamed item or a
// depleted reserve must keep the same reference, even without a catalog id.
export function equipmentPowerKey(tariff) {
  return tariff.details.filter(row => row.rawQuantity != null)
    .map(row => `${row.stat}:${row.unit}:${row.rawQuantity}`).sort().join('|');
}

function equippedTariffs(entity, equipment, equippedInputs) {
  const seen = new Set(), entries = [];
  for (const item of equipment) {
    const id = item?.equippedId || item?.itemId || item;
    if (!item || seen.has(id)) continue;
    seen.add(id);
    entries.push({ item, id, tariff: evaluateItemTariff(item) });
  }
  if (entries.some(entry => entry.tariff.details.some(row => row.unit === 'percent'))) {
    getEquippedPercentGains(entity, entries, equippedInputs);
    for (const entry of entries) {
      if (entry.gains) entry.tariff = evaluateItemTariff(entry.item, entry.gains);
    }
  }
  return entries;
}

export function evaluateItemPower(item = {}, { owner, equipment = [item] } = {}) {
  if (owner && isPowerCalculationAllowed()) {
    const id = item.equippedId || item.itemId || item;
    const worn = equippedTariffs(owner, equipment).find(entry => entry.id === id);
    if (worn) return worn.tariff;
  }
  const tariff = evaluateItemTariff(item);
  if (!isPowerCalculationAllowed() || ![].concat(item.itemType || []).includes('stuff')) return tariff;
  // A measured carrier average would replace the fixed percentage reference.
  if (tariff.details.some(row => row.unit === 'percent')) return { ...tariff, equipmentProfiles: 0 };
  const key = equipmentPowerKey(tariff);
  // Custom combinations retain their own tariff until measured.
  if (!own(EQUIPMENT_DELTAS, key)) return { ...tariff, equipmentProfiles: 0 };
  const [total, attacks, survival, rotation, offense, protection] = EQUIPMENT_DELTAS[key];
  const n = EQUIPMENT_PROFILES;
  const mean = sum => roundPower(sum / n);
  const rounding = total - attacks - survival - rotation - offense - protection;
  const adjustment = integerPower(total / n);
  const matchup = { offense: (attacks + rotation + offense) / n, protection: (survival + protection) / n };
  const calculation = `Attaques ${mean(attacks)} · survie ${mean(survival)} · rotation ${mean(rotation)}`
    + ` · adversaires ${mean(offense + protection)}` + (rounding ? ` · arrondis ${mean(rounding)}` : '');
  const interaction = { ...premiumDetail('equipmentReference', adjustment), category: 'interaction',
    label: `Interactions moyennes sur ${n} porteurs`, calculation, matchup };
  return finishPower([...tariff.details, interaction], { equipmentProfiles: n, tariff: tariff.score,
    lineMixMultiplier: tariff.lineMixMultiplier });
}

export function evaluateEntityPower(entity, { equipment = [], attacks = [], rotation = null, opposition = null, equippedInputs = null } = {}) {
  if (!isPowerCalculationAllowed()) return deferredPower();
  const base = entity?.baseStats || entity?.stats || {};
  const effects = Object.entries(base).filter(([key]) => key !== 'speed' && key !== 'weight' && !isUmbraRestricted(entity, key))
    .filter(([, value]) => typeof value === 'number' || (value && typeof value === 'object' && ('current' in value || 'max' in value)))
    .map(([stat, value]) => ({ stat, value, source: 'base' }));
  const weightDelta = entity?.baseStatSources?.crystal?.weight;
  if (weightDelta) effects.push({ stat: 'weight', value: weightDelta, source: 'crystal' });
  const durable = entity?.modifierStats?.durable || {};
  let speed = powerNumber(base.speed, POWER_BAREME.references.speed);
  for (const source of ['level', 'adminLevel', 'archetype', 'statLeveled']) {
    for (const [stat, value] of Object.entries(durable[source] || {})) {
      if (isUmbraRestricted(entity, stat)) continue;
      if (stat === 'speed') {
        speed += powerNumber(value?.flat ?? value);
        if (value?.percent) effects.push({ stat, value: { percent: value.percent }, source });
      } else if (typeof value === 'number' || value?.flat !== undefined || value?.percent !== undefined) effects.push({ stat, value, source });
    }
  }
  if (speed > 0) effects.push({ stat: 'speed', mode: 'speed-percent', value: (POWER_BAREME.references.speed / speed - 1) * 100 });
  const details = [...evaluatePowerEffects(effects).details];
  // The reference bonus of an unequipped item belongs only to its standalone
  // score. Attack prices, rotation and opponents already use the actual wearer.
  const gear = equippedTariffs(entity, equipment, equippedInputs).map(({ id, item, tariff }) => ({
    ...premiumDetail('equippedItem', tariff.score, String(id)), itemId: id,
    label: item.displayName, breakdown: tariff, calculation: 'Tarif avant interactions du porteur',
  }));
  const survival = evaluateDefenseInteraction(details, entity?.seuilUmbra);
  let equippedSurvival = survival;
  if (survival && gear.length) {
    const modifiers = gear.flatMap(row => row.breakdown.details)
      .filter(row => !row.fallback && !isUmbraRestricted(entity, row.stat));
    equippedSurvival = evaluateDefenseInteraction([...details, ...modifiers], entity?.seuilUmbra, equippedInputs ?? {});
  }
  if (survival) {
    const { adjustment, effectiveHp, alreadyPriced, rate, tariff, weight } = survival;
    const capacity = alreadyPriced ? `(${roundPower(effectiveHp)} − ${alreadyPriced})` : roundPower(effectiveHp);
    details.push({ ...premiumDetail('defenseInteraction', adjustment), category: 'defense',
      unit: 'interaction', kind: 'interaction',
      label: 'Survie moyenne (PV effectifs)', survival, coefficient: weight, quantity: survival.target - tariff,
      calculation: `${roundPower(weight * 100)} % × (${capacity} × ${Number(rate.toFixed(5))} − ${tariff})` });
  }
  const cells = entity?._gigantismBaseSize ?? entitySizeInCells(entity);
  if (cells > 1) details.push(pricedPowerLine('footprint', cells - 1, POWER_BAREME.case_supplementaire));
  const distinctAttacks = new Map();
  for (const { attack, power } of attacks) {
    const key = attack.attackKey || attack.functionName || attack.attackId || attack.entityAttackId;
    details.push({ ...premiumDetail('ownedAttack', power.score, attack.entityAttackId || key),
      label: attack.displayName || attack.functionName, breakdown: power, category: 'attack' });
    // Two instances of the same move offer only one strategic choice.
    if (key && !attack.noImpact && !power.incomplete && power.score > 0) {
      distinctAttacks.set(key, Math.max(distinctAttacks.get(key) || 0, power.score));
    }
  }
  addDiversity(details, distinctAttacks, 'attackDiversity', 'attaques', 'attack');
  if (rotation) {
    const { adjustment, damage, healing, losses, tariff, weight, rate, target } = rotation;
    // The correction applies to the already rounded entity score, including defense.
    details.push({ ...premiumDetail('rotationInteraction', integerPower(adjustment)), category: 'attack',
      unit: 'interaction', kind: 'interaction', label: 'Rotation (dégâts et soins par seconde)',
      rotation, coefficient: weight, quantity: target - tariff,
      calculation: `${roundPower(weight * 100)} % × ((${roundPower(damage)} + ${roundPower(healing)} − ${roundPower(losses)}) × ${Number(rate.toFixed(5))} − ${roundPower(tariff)})` });
  }
  if (equippedSurvival !== survival) {
    const delta = equippedSurvival.adjustment - survival.adjustment;
    details.push({ ...premiumDetail('equipmentDefense', delta), category: 'defense',
      label: 'Survie avec équipement', survival: equippedSurvival,
      calculation: `Correction équipée ${roundPower(equippedSurvival.adjustment)} − correction native ${roundPower(survival.adjustment)}` });
  }
  const matchup = opposition?.(equippedSurvival);
  if (matchup) {
    const { adjustment, offense, protection, weight } = matchup;
    details.push({ ...premiumDetail('opponentInteraction', integerPower(adjustment)), category: 'interaction',
      unit: 'interaction', kind: 'interaction', label: 'Adversaires de référence (attaque et défense)',
      matchup, coefficient: weight, quantity: adjustment / weight,
      calculation: `À ${roundPower(weight * 100)} % · attaque ${roundPower(offense)} + défense ${roundPower(protection)}` });
  }
  details.push(...gear);
  for (const id of new Set(Object.values(entity?.stuff || {}).flat().filter(id => typeof id === 'string'))) {
    if (!gear.some(row => row.itemId === id)) details.push({ ...premiumDetail('missingEquipment', 0, id), fallback: true });
  }
  return finishPower(details, { intrinsicScore: integerPower(details.filter(row => row.stat !== 'equippedItem').reduce((sum, row) => sum + row.score, 0)) });
}

export function tacticalPowerDetails(tactical, source) {
  return tactical.rows.filter(row => row.floor || row.bonus).map(row => ({
    ...premiumDetail(`tactical:${row.keyword}`, row.floor + row.bonus, source),
    tactical: row, coefficient: row.coefficient, quantity: row.quantity,
  }));
}

export function evaluateAttackPowerFromRates(rates) {
  if (!isPowerCalculationAllowed()) return deferredPower();
  const details = [
    { ...premiumDetail('dps', rates.dps * POWER_RULES.dpsCoefficient), quantity: rates.dps, coefficient: POWER_RULES.dpsCoefficient, category: 'attack' },
    { ...premiumDetail('hps', rates.hps * POWER_RULES.hpsCoefficient), quantity: rates.hps, coefficient: POWER_RULES.hpsCoefficient, category: 'utility' },
    ...tacticalPowerDetails(rates.tactical, 'attack'),
  ];
  if (rates.summonNonRatePower) details.push(premiumDetail('summonPotential', rates.summonNonRatePower));
  if (rates.inheritedTacticalPower) details.push(premiumDetail('summonTactical', rates.inheritedTacticalPower));
  for (const key of rates.unmeasured) details.push({ ...premiumDetail('attackEffect', POWER_RULES.unknownCoefficient, key), fallback: true });
  return finishPower(details, { rates });
}

// Schedule legal actions on one actor clock. Projectile arrivals use their own clock.
export function evaluateActionRates(actions, { horizonMs = null } = {}) {
  const usable = (actions || []).filter(action => action && Number.isFinite(action.busyMs) && action.busyMs > 0 && Number.isFinite(action.cooldownMs));
  if (!usable.length) return { dps: 0, hps: 0, directDps: 0, directHps: 0, summonDps: 0, summonHps: 0, attackCount: 0, durationMs: 0, actions: [], incomplete: false };
  const longest = Math.max(...usable.map(action => Math.max(action.busyMs, action.cooldownMs)));
  const horizon = Math.max(1, powerNumber(horizonMs ?? Math.max(POWER_RULES.minimumHorizonMs, longest * POWER_RULES.rateActions), POWER_RULES.minimumHorizonMs));
  const { counts, iterations, time, impacts } = schedulePowerActions(usable, horizon);
  return accumulateActionRates(usable, horizon, counts, iterations, time, impacts);
}

// Use the same selection credits and deadlines for rate previews and entity pricing.
// A recurring state gives the exact long-run cadence, without counting startup twice.
export function powerRotationCycle(actions) {
  if (actions.length === 1) {
    const { busyMs, cooldownMs } = actions[0];
    return { durationMs: Math.max(busyMs, cooldownMs), counts: [1], approximate: false };
  }
  return schedulePowerActions(actions, Infinity, true);
}

function schedulePowerActions(usable, horizon, rotation = false) {
  const states = rotation ? new Map() : null;
  const limit = rotation ? POWER_RULES.rateActions : POWER_RULES.maxRateActions;
  const ready = usable.map(() => 0);
  const credits = usable.map(() => 0);
  const counts = usable.map(() => 0);
  const summons = usable.map(() => []);
  let time = 0;
  const impacts = [];
  let iterations = 0;
  while (time < horizon && iterations < limit) {
    const available = usable.map((action, index) => ({ action, index }))
      .filter(({ action, index }) => ready[index] <= time && (!action.summon || !action.summon.maxActive || summons[index].filter(end => end > time).length < action.summon.maxActive));
    available.sort((a, b) => (credits[b.index] + (b.action.weight || 1)) - (credits[a.index] + (a.action.weight || 1))
      || (rotation ? b.action.weight - a.action.weight : 0) || a.index - b.index);
    const index = available[0]?.index ?? -1;
    if (index < 0) {
      const future = ready.filter(value => value > time);
      for (const ends of summons) future.push(...ends.filter(value => value > time));
      if (!future.length) break;
      time = Math.min(...future);
      continue;
    }
    if (states) {
      const key = credits.join(',') + '/' + ready.map(at => Math.round(Math.max(0, at - time) * 1000)).join(',');
      const previous = states.get(key);
      if (previous) return { durationMs: time - previous.time, approximate: false,
        counts: counts.map((n, i) => n - previous.counts[i]) };
      states.set(key, { time, counts: counts.slice() });
    }
    const action = usable[index];
    const totalWeight = available.reduce((sum, entry) => sum + (entry.action.weight || 1), 0);
    for (const entry of available) credits[entry.index] += (entry.action.weight || 1) - (entry.index === index ? totalWeight : 0);
    iterations++;
    counts[index]++;
    const impact = time + Math.max(0, powerNumber(action.impactMs));
    if (!rotation && impact <= horizon) {
      impacts.push({ at: impact, action });
      if (action.summon) {
        const end = Math.min(horizon, impact + Math.max(0, powerNumber(action.summon.durationMs, horizon)));
        summons[index].push(end);
      }
    }
    ready[index] = time + Math.max(0, action.cooldownMs);
    time += action.busyMs;
  }
  if (rotation) return { durationMs: time, counts, approximate: true };
  return { counts, iterations, time, impacts };
}

function accumulateActionRates(usable, horizon, counts, iterations, time, impacts) {
  const incomplete = iterations >= POWER_RULES.maxRateActions && time < horizon;
  const durationMs = incomplete ? Math.max(1, time) : horizon;
  let damage = 0;
  let healing = 0;
  let summonDamage = 0;
  let summonHealing = 0;
  const contributions = usable.map(() => ({ dps: 0, hps: 0, summonDps: 0, summonHps: 0, summonPresence: 0 }));
  for (const { at, action } of impacts) {
    if (at > durationMs) continue;
    damage += Math.max(0, powerNumber(action.damage));
    healing += Math.max(0, powerNumber(action.healing));
    const contribution = contributions[usable.indexOf(action)];
    contribution.dps += Math.max(0, powerNumber(action.damage));
    contribution.hps += Math.max(0, powerNumber(action.healing));
    if (action.summon) {
      const seconds = Math.max(0, Math.min(durationMs - at, powerNumber(action.summon.durationMs, durationMs))) / 1000;
      summonDamage += seconds * Math.max(0, powerNumber(action.summon.dps));
      summonHealing += seconds * Math.max(0, powerNumber(action.summon.hps));
      contribution.summonDps += seconds * Math.max(0, powerNumber(action.summon.dps));
      contribution.summonHps += seconds * Math.max(0, powerNumber(action.summon.hps));
      contribution.summonPresence += seconds;
    }
  }
  const seconds = durationMs / 1000;
  return {
    dps: (damage + summonDamage) / seconds, hps: (healing + summonHealing) / seconds,
    directDps: damage / seconds, directHps: healing / seconds,
    summonDps: summonDamage / seconds, summonHps: summonHealing / seconds,
    durationMs, requestedDurationMs: horizon, attackCount: usable.length, iterations,
    incomplete,
    actions: usable.map((action, index) => ({ key: action.key, count: counts[index], approximate: !!action.approximate,
      ...Object.fromEntries(Object.entries(contributions[index]).map(([key, value]) => [key, value / seconds])) })),
  };
}

export function getProfanationTemplate(level) {
  return {
    name: 'Aberration Profanée', class: 'aberration-profanee', type: 'sbire',
    sprite: aberrationSprite, level,
    baseStats: { HP: 10, strength: 1, agility: 1, intelligence: 1, physicalDamage: 10, speed: 1000 },
    attacks: ['autoAttack'], isTemporarySummon: true, summonLifetime: 'map-session',
  };
}

export function readOwnedPowerAttacks(entity, catalog = []) {
  const raw = Array.isArray(entity?.attackDetails) ? entity.attackDetails
    : Array.isArray(entity?.attacks) ? entity.attacks : entity?.currentAttack ? [entity.currentAttack] : [];
  const seen = new Set();
  return raw.map(entry => {
    const template = typeof entry === 'string'
      ? catalog.find(attack => [attack.attackKey, attack.functionName, attack.attackId].includes(entry))
      : entry;
    if (!template) return typeof entry === 'string' ? { attackKey: entry, unresolvedPower: true } : null;
    const key = template.entityAttackId || template.attackKey || template.functionName || template.attackId;
    if (!key || seen.has(key)) return null;
    seen.add(key);
    return structuredClone(template);
  }).filter(Boolean);
}

export function createPowerRandom(seed) {
  let state = 2166136261;
  for (const char of String(seed)) state = Math.imul(state ^ char.charCodeAt(0), 16777619) >>> 0;
  return () => {
    state = (state + 0x6D2B79F5) >>> 0;
    let value = Math.imul(state ^ state >>> 15, 1 | state);
    value ^= value + Math.imul(value ^ value >>> 7, 61 | value);
    return ((value ^ value >>> 14) >>> 0) / 4294967296;
  };
}

export function buildPowerAction(attack, rate, timings, speed, { isMelee = true, isSelfMelee = false } = {}) {
  const prep = Math.max(0, powerNumber(timings.preparationTime));
  const execution = Math.max(0, powerNumber(timings.executionTime));
  const recovery = Math.max(0, powerNumber(timings.recoveryTime));
  const cooldownMs = Math.max(0, powerNumber(timings.cooldown));
  const move = Math.max(1, powerNumber(speed, 1000));
  const impact = isSelfMelee ? 0 : Math.max(isMelee ? 200 : 1, execution);
  const baseBusy = prep + recovery + move + (isMelee ? impact : 0);
  let busyMs = baseBusy;
  if (rate?.ambidextryChance && isMelee) {
    const repeat = isSelfMelee ? 0 : Math.max(120, execution);
    const repeatedBusy = prep + Math.max(impact, rate.secondDelay + repeat) + recovery + move;
    busyMs += (1 - (rate.brokenChance || 0)) * rate.ambidextryChance * (repeatedBusy - baseBusy);
  }
  return {
    key: attack.entityAttackId || attack.attackKey || attack.functionName || attack.attackId,
    priority: Math.max(0, powerNumber(attack.priority ?? attack.attackPriority)),
    cooldownMs, busyMs: Math.max(1, busyMs),
    impactMs: move + prep + impact,
    damage: rate?.expectedDamage || 0, healing: rate?.expectedHealing || 0,
  };
}

export function summarizePowerSamples(samples) {
  const rows = (samples || []).filter(row => Number.isFinite(row?.dps) && Number.isFinite(row?.hps));
  if (!rows.length) return { dps: 0, hps: 0, samples: 0, incomplete: true };
  const mean = key => rows.reduce((sum, row) => sum + row[key], 0) / rows.length;
  const dps = mean('dps');
  const hps = mean('hps');
  const spread = (key, average) => Math.sqrt(rows.reduce((sum, row) => sum + (row[key] - average) ** 2, 0) / rows.length);
  return {
    dps, hps, samples: rows.length,
    dpsMin: Math.min(...rows.map(row => row.dps)), dpsMax: Math.max(...rows.map(row => row.dps)),
    hpsMin: Math.min(...rows.map(row => row.hps)), hpsMax: Math.max(...rows.map(row => row.hps)),
    dpsDeviation: spread('dps', dps), hpsDeviation: spread('hps', hps),
    incomplete: rows.some(row => row.incomplete),
  };
}

export function evaluateEncounterPower(entries) {
  if (!isPowerCalculationAllowed()) return deferredPower();
  const ids = new Set((entries || []).map(entry => String(entry.entity?.id)));
  const included = (entries || []).filter(entry => {
    const owner = entry.entity?.summonOrigin?.casterId;
    return owner == null || !ids.has(String(owner));
  });
  const details = included.map(entry => ({
    ...premiumDetail('entity', powerNumber(entry.power?.score), String(entry.entity?.id)),
    breakdown: entry.power,
  }));
  return finishPower(details, { entityCount: included.length, summoningIncluded: true });
}

export function groupPowerByCategory(details = []) {
  const totals = { attack: 0, defense: 0, utility: 0 };
  for (const detail of details) {
    if (detail.stat === 'opponentInteraction' || detail.stat === 'equipmentReference') {
      // Split the single rounded adjustment without pricing it as utility.
      const attack = integerPower(detail.matchup.offense);
      totals.attack += attack;
      totals.defense += detail.score - attack;
    } else if (detail.breakdown?.details) {
      const nested = groupPowerByCategory(detail.breakdown.details);
      for (const key of Object.keys(totals)) totals[key] += nested[key];
    } else {
      const key = own(totals, detail.category) ? detail.category : 'utility';
      totals[key] += powerNumber(detail.score);
    }
  }
  for (const key of Object.keys(totals)) totals[key] = roundPower(totals[key]);
  return totals;
}

export function describePowerUncertainty(rates) {
  return buildPowerUncertaintyHelper(rates, { roundPower });
}

export function getPowerBreakdownLines(result) {
  return buildPowerBreakdownHelper(result, { roundPower, powerLabels: POWER_HELPER_LABELS, metadata, describePowerUncertainty, TACTICAL_RULES });
}
