// Combat stat calculations and attack previews. Effect execution and its feedback remain in statistics.js.
import {
  calculateHpBattleRegenDetails, hasteResult, calculateHasteCDReduc, calculateHasteRecupReduc,
  calculateHastePrepReduc, calculateHasteExecReduc, calculateHasteProjectilSpeed, toNumber, getHastePoints,
  calculateLvlMaxEntiteWithWill, getGeneratedUmbraStatConfigs, getGeneratedUmbraStatConfig,
  getGeneratedUmbraStatTier, calculateGeneratedUmbraStatRatio, calculateGeneratedUmbraStatBonus,
  weaponMasteryDetail,
} from '../entities/derivedStats.js';
import { number, getStatContributions } from '../entities/statProvenance.js';
import { evaluateOpposition } from '../procedural/powerOpponents.js';
import { evaluateAttackComponents } from '../procedural/powerAttack.js';
import { assignAutomaticWeights, evaluatePowerRotation, priceableLifesteal, rotationAction } from '../procedural/powerRotation.js';
import { evaluateAttackEffect } from './effectParameters.js';
import { DAMAGE_SOURCE_KEYS, roundAttackDamageSources, calculateDamageComposition } from './damageRules.js';
import { isCombatEnemy, getControlState } from './control.js';
import { POWER_RATE_HELPER_TEXT, buildPowerRateAssumption } from '../data/helpers.js';
import { JARRET_ROTTEN_CHANCE } from '../data/summons.js';
import { withStatReadSnapshot } from '../entities/statReadContext.js';
import { getStatSystemResult, getDirectingStatResult } from '../entities/statRead.js';
import { calculateStatSources, getProgressiveRatio, getUmbraThreshold } from '../entities/statFormula.js';
import { stats as statDefinitions, stats } from '../data/statsData.js';
import { balanceData, easeOutPowerRatio, roundBalance } from '../data/balanceData.js';
import {
  isUmbraRestricted, POWER_RULES, evaluateActionRates, evaluateEntityPower, buildPowerAction,
  readOwnedPowerAttacks, getProfanationTemplate, summarizePowerSamples, createPowerRandom,
  getPowerStatDefinition, evaluateEncounterPower, TACTICAL_RULES, collectTacticalConsequences,
  evaluateTacticalPower, powerNumber, isPowerCalculationAllowed, deferredPower,
} from '../procedural/proc-bareme.js';
import { POWER_BAREME } from '../data/powerBareme.js';
import { getAttackEffectMechanics } from '../data/effectMechanics.js';
import { inheritSummonEssences } from '../entities/summonTemplate.js';
import { buildReverseArchetypePlan, getAutoReverseArchetypeCandidates } from '../entities/archetypes.js';
import { attackDetails as powerAttackCatalog, PROFANATION_INTELLIGENCE_RATIO } from '../data/attackList.js';
import { getSafe } from '../entities/statAccess.js';
import { normalizeStatKey } from '../entities/statModifiers.js';
import { getAttackPowerRatios, getAttackStatRatios, isAttackPowerStat, initializeAttackPowerRatios,
  getAttackMastery, normalizeAttackDefinitionForEntity } from './attackResolution.js';
import { getAttackEssenceProfile, getAttackNatureRules, getAttackResolutionFlags, getAttackResonance, normArr } from './attackNature.js';
import { projectEntityForPower } from '../entities/model.js';
import { getStatSystemInputs, statCapacityValue } from '../entities/statInputs.js';
import { calculateDodgePercent, calculatePrecisionPercent, calculateIndestructibilityPercent } from '../entities/statMath.js';
import { loadEquippedItems } from '../storage/valueStorage.js';
import { attackEffects } from '../data/attackEffects.js';
import { burnRules, feedBurn, decayBurn, burnPower, burnExpiresAt, impactBurnDamage } from './effectRules.js';

const projectedAttack = Symbol('projected-attack');

const attributeColor = { force: 'red', intelligence: 'blue', agilite: 'yellow' };

function equipmentUmbraValue(entity, key) {
  if (isUmbraRestricted(entity, key)) return 0;
  const stuff = entity?.modifierStats?.durable?.stuff;
  const byId = stuff?.orfevre?.effectiveById || stuff?.byId || {};
  // With no equipment contribution, its effective share is exactly zero.
  // Avoid building provenance for every unrelated stat and reading its threshold.
  if (!Object.values(byId).some(delta => number(delta[key]) || delta[key]?.percent)) return 0;
  const entries = getStatContributions(entity, key, { resolveLabels: false }).filter(entry => entry.equipment);
  const flat = entries.filter(entry => entry.mode === 'flat').reduce((sum, entry) => sum + entry.value, 0);
  const percent = entries.filter(entry => entry.mode === 'percent').reduce((sum, entry) => sum + entry.value, 0);
  const points = getDirectingStatResult(entity, key);
  if (points) {
    // Preserve the effective equipment share after the owner's common threshold.
    const totalExternal = points.other;
    const rawEquipment = flat * (1 + percent / 100);
    return Math.max(0, totalExternal > 0 ? rawEquipment * points.otherApplied / totalExternal : rawEquipment);
  }
  return Math.max(0, Math.round(flat * (1 + percent / 100)));
}

export function getAttackUmbraAccess(entity, attack) {
  const profile = getAttackEssenceProfile(attack);
  const pure = ['red', 'blue', 'yellow'].filter(color => profile[color] > 0).length === 1;
  return withStatReadSnapshot(() => statDefinitions.filter(stat => stat.key !== 'hypercognition' && stat.nature === 'umbra' && stat.type?.startsWith('attaque-'))
    .map(stat => {
      const color = attributeColor[stat.attribut];
      const tier = Number(stat.type.split('-')[1]);
      const count = profile[color] || 0;
      const compatible = count > 0 && (pure || count >= tier);
      const owned = Math.max(0, Number(getSafe(entity, stat.key, 0)) || 0);
      const equipment = profile.total > 0 ? equipmentUmbraValue(entity, stat.key) : 0;
      return { ...stat, color, tier, count, pure, compatible, owned, equipment,
        usable: owned > 0 && (compatible || equipment > 0),
        value: compatible ? owned : equipment };
    }));
}

export function getAttackPurity(attack) {
  const nature = getAttackNatureRules(attack || {});
  return { level: nature.level, color: nature.pure, bonus: nature.purityBonus };
}

export function createAttackStatView(entity, attack = entity?.currentAttack) {
  if (!entity || !attack || entity[projectedAttack] === attack) return entity;
  const original = entity.modifierStats?.preview?.total || entity.stats || {};
  const stats = { ...original };
  const modifiers = entity.modifierStats;
  const access = getAttackUmbraAccess(entity, attack);
  for (const entry of access) {
    if (entry.compatible) continue;
    stats[entry.key] = entry.equipment;
    const generated = balanceData.generatedUmbraStats.sources[entry.key];
    if (generated) {
      const before = calculateGeneratedUmbraStatBonus({ stats: original }, entry.key);
      const after = calculateGeneratedUmbraStatBonus({ stats }, entry.key);
      const percent = getStatContributions(entity, generated.target, { resolveLabels: false }).filter(source => source.mode === 'percent')
        .reduce((sum, source) => sum + source.value, 0);
      stats[generated.target] = Math.max(0, (Number(original[generated.target]) || 0) - Math.round((before - after) * (1 + percent / 100)));
    }

  }
  const battleBoosts = { ...entity.battleBoosts };
  for (const entry of access) if (!entry.compatible) delete battleBoosts[entry.key];
  if (getAttackNatureRules(attack).isInert) {
    stats.hypercognition = 0;
    delete battleBoosts.hypercognition;
  }
  return new Proxy(entity, {
    get: (owner, key) => key === projectedAttack ? attack : key === 'stats' ? stats
      : key === '_statSystemOverrides' ? Object.fromEntries([...access.filter(entry => !entry.compatible).map(entry => [entry.key, entry.equipment]),
        ...(getAttackNatureRules(attack).isInert ? [['hypercognition', 0]] : [])])
      : key === 'currentAttack' ? attack : key === 'battleBoosts' ? battleBoosts
      : key === 'modifierStats' ? { ...modifiers, preview: modifiers?.preview ? { ...modifiers.preview, total: stats } : undefined } : owner[key],
  });
}

function currentAttackStat(view, key) {
  // The live pools already contain the remaining equipment and spell reserves.
  // Reading through stats also prevents a missing key from using an entity ID.
  const stat = getSafe(view, `stats.${key}`, 0);
  const value = typeof stat === 'object' ? stat?.current : stat;
  return Number.isFinite(value) ? value : 0;
}

function additionalAttackPowers(view, ratio) {
  let terms;
  for (const key in ratio) {
    if (isAttackPowerStat(key) || !ratio[key] || !Object.hasOwn(ratio, key)) continue;
    (terms ??= []).push({ key, value: currentAttackStat(view, key), ratio: ratio[key] });
  }
  return terms;
}

export function getAttackAppliedStats(entity, attack) {
  return withStatReadSnapshot(() => {
    const view = createAttackStatView(entity, attack);
    const nature = getAttackNatureRules(attack), flags = getAttackResolutionFlags(attack);
    const offensive = !flags.noImpact && attack.combatFunction !== 'Support';
    const ratios = getAttackStatRatios(attack);
    const keys = new Set(Object.keys(ratios).filter(key => ratios[key] !== 0));
    for (const key of ['attackCooldownReduc', 'attackPreparationReduc', 'attackExecutionReduc', 'attackRecoveryReduc']) keys.add(key);
    if (flags.isRange) keys.add('attackProjectileSpeed');
    if (!flags.noImpact && (flags.hasPhysicalBehavior || nature.isInert)) keys.add('precision');
    if (flags.applyRangeRatio) keys.add('bullsEye');
    if (flags.canCrit) {
      keys.add('criticalChance');
      if (getSafe(view, 'criticalChance', 0) > 0) keys.add('criticalDamage');
    }
    if (flags.canBloodThirsty) keys.add('bloodThirsty');
    if (!nature.isInert) keys.add('cognitiveExplosion');
    if (offensive) {
      if (nature.isInert || nature.profile.red || nature.profile.yellow) keys.add('physicalPen');
      if (nature.isInert || nature.profile.blue || nature.profile.yellow) keys.add('magicalPen');
      if (flags.canBloodFuryExec && getSafe(view, 'bloodFuryExecutionChance', 0) > 0) {
        for (const key of ['bloodFuryExecutionChance', 'bloodFuryExecutionDamage', 'bloodFuryTargetThreshold']) keys.add(key);
      }
    }
    return [...keys].map(key => {
      const meta = statDefinitions.find(stat => normalizeStatKey(stat.key) === key);
      const value = currentAttackStat(view, key);
      return meta && value !== 0 ? { key, name: meta.name, value, view,
        unit: getStatSystemResult(view, key)?.unit || '' } : null;
    }).filter(Boolean);
  });
}

export const ATTACK_TIME_REDUC_CAP = balanceData.attackTime.reductionCapPercent;

export const attackDamageModifiers = [];

export function runAttackDamageModifiers(ctx) {
  let sources = { ...ctx.sources };
  let flags = {};
  for (const mod of attackDamageModifiers) {
    if (mod.match && mod.match(ctx) === false) continue;
    const res = mod.apply({ ...ctx, sources }) || {};
    if (res.sources) sources = res.sources;
    if (res.flags) flags = { ...flags, ...res.flags };
  }
  return { sources, flags };
}

export function calculateAttackDamagePreview(attacker, attack) {
  const a = createAttackStatView(attacker || {}, attack);
  const atk = attack || {};
  const natureRules = getAttackNatureRules(atk);
  const flags = getAttackResolutionFlags(atk);
  const physicalDamageBase = Math.max(0, Number(getSafe(a, "physicalDamage", 0)) || 0);
  const magicalDamageBase = Math.max(0, calculateMagicalTotal(a));
  const piercingDamageBase = Math.max(0, Number(getSafe(a, "piercingDamage", 0)) || 0);
  const resonance = getAttackResonance(atk, physicalDamageBase, magicalDamageBase);
  const { details, sources: totalDamageSources } = calculateDamageComposition({
    attack: atk, natureRules, flags, physicalDamageBase, magicalDamageBase, piercingDamageBase, resonance,
    physicalBase: flags.isPurePhysicalBrutality ? brutalityTotalBonus(a) : physicalDamageBase,
    magicalBase: flags.isPureMagicalPsionique ? psionicTotalBonus(a) : magicalDamageBase,
    agility: Math.max(0, Number(getSafe(a, "agility", 0)) || 0),
    transpiercingBonus: flags.isTranspiercing ? transpiercingAgiRatio(a) : 0,
    hypercognitionBonus: calculateCognitiveExplosionTotal(a),
    powerRatios: getAttackPowerRatios(atk),
    additionalPowers: additionalAttackPowers(a, atk.ratio),
    inertRatioReductionPercent: balanceData.attackNature.inertRatioReductionPercent,
  });
  const { sources: moddedSources } = runAttackDamageModifiers({
    phase: "pre-resolve",
    attacker: a,
    attack: atk,
    sources: totalDamageSources,
  });

  const finalSources = roundAttackDamageSources(flags.noImpact ? {} : moddedSources);

  const totalDamage = DAMAGE_SOURCE_KEYS.reduce((n, key) => n + (finalSources[key] || 0), 0);

  return {
    attacker: a,
    attack: atk,
    flags,
    details,
    sourcesBeforeModifiers: roundAttackDamageSources(totalDamageSources),
    sources: finalSources,
    totalDamage,
  };
}

export function calculateTotalDodgeBonus(entite) {
  const system = getStatSystemResult(entite, 'dodge');
  if (system) return system.chancePercent;
  if (!entite) return 0;

  const dodgePoints = Number(getSafe(entite, "dodge")) || 0;
  if (dodgePoints <= 0) return 0;

  return calculateDodgePercent(dodgePoints);
}

export function calculateIndestructibilityPercentFromEntity(entite) {
  const points = Number(getSafe(entite, "indestructibility")) || 0;
  return calculateIndestructibilityPercent(points, getUmbraThreshold(entite));
}

export function calculateIndestructibilityReductionDetails(entite) {
  return globalThis.umbraProgression.indestructibilityReductionDetails(
    getSafe(entite, 'indestructibility', 0), getSafe(entite, 'strength', 0), getUmbraThreshold(entite));
}

export function caluclateIndestructibilityStrengthReduction(entite) {
  return calculateIndestructibilityReductionDetails(entite).attribute.value;
}

export function caluclateIndestructibilityReduction(entite) {
  return calculateIndestructibilityReductionDetails(entite).source.value;
}

export function caluclateIndestructibilityReductionTotal(entite) {
  return calculateIndestructibilityReductionDetails(entite).value;
}

export function calculateIndestructibilityCooldown(entite) {
  return globalThis.umbraProgression.indestructibilityCooldownDetails(
    getSafe(entite, 'indestructibility', 0), getSafe(entite, 'strength', 0), undefined, getUmbraThreshold(entite));
}

export function calculateHpBattleRegenGenerated(entite) {
  if (!entite) return 0;
  return calculateHpBattleRegenDetails(entite).generated;
}

export function calculateHpBattleRegenBase(entite) {
  if (!entite) return 0;
  const finalValue = Math.max(0, Number(getSafe(entite, "hpBattleRegen")) || 0);
  const generatedValue = calculateHpBattleRegenGenerated(entite);
  return Math.max(0, finalValue - generatedValue);
}

export function calculateHpBattleRegenPercent(entite) {
  if (!entite) return 0;
  return Math.max(0, Math.min(balanceData.regeneration.battleHp.maxPercent, Number(getSafe(entite, "hpBattleRegen")) || 0));
}

export function calculateHpBattleRegenAmount(entite) {
  if (!entite) return 0;
  const maxHp = Math.max(0, Number(getSafe(entite, "HP.max", 0)) || 0);
  if (maxHp <= 0) return 0;
  const regenPercent = calculateHpBattleRegenPercent(entite);
  if (regenPercent <= 0) return 0;
  return Math.max(0, Math.round(maxHp * regenPercent / 100));
}

export function esoterismResult(entity, effect = 'chance') {
  return withStatReadSnapshot(() => {
    const P = globalThis.umbraProgression, points = getSafe(entity, 'esoterism', 0), limit = getUmbraThreshold(entity);
    if (effect === 'reduction') return P.esoterismReductionDetails(points, points > 0 ? getSafe(entity, 'agility', 0) : 0, limit);
    if (effect === 'piercing') return P.esoterismPiercingDetails(points, points > 0 ? getSafe(entity, 'strength', 0) : 0, limit);
    if (effect === 'cooldown') return P.esoterismCooldownDetails(points, points > 0 ? getSafe(entity, 'intelligence', 0) : 0, undefined, limit);
    return P.esoterismChanceDetails(points, limit);
  });
}

export function calculateEsoterismAgiRatio(entity) { return esoterismResult(entity, 'reduction').attribute.value; }

export function calculateEsoterismBaseReduction() { return balanceData.esoterism.reduction.basePercent; }

export function calculateEsoterismtotalReduction(entity) { return esoterismResult(entity, 'reduction').value; }

export function calculateEsoterismChance(entity, points = getSafe(entity, 'esoterism', 0)) {
  return globalThis.umbraProgression.esoterismChanceDetails(points, getUmbraThreshold(entity)).value;
}

export function transcendenceConsoProtection(entiteOrValue, config = {}) {
  const points = typeof entiteOrValue === 'number' ? entiteOrValue : getSafe(entiteOrValue, 'transcendence', 0);
  return globalThis.umbraProgression.transcendenceDetails(points, 0,
    { ...balanceData.transcendence.consoProtection, ...config }, getUmbraThreshold(entiteOrValue)).percent;
}

export function calculateTranscendenceConsoProtectionTotal(entite) {
  const system = getStatSystemResult(entite, 'transcendenceTotal');
  if (system) return system.value;
  const autonomous = Number(getSafe(entite, 'transcendenceTotal', 0)) || 0;
  const cfg = balanceData.transcendence.consoProtection;
  return clamp(calculateTranscendenceUmbraProtection(entite) + autonomous, 0, cfg.maxPercent);
}

export function calculateTranscendenceUmbraProtection(entite) {
  return globalThis.umbraProgression.transcendenceDetails(getSafe(entite, 'transcendence', 0),
    getSafe(entite, 'intelligence', 0), undefined, getUmbraThreshold(entite)).percent;
}

export function transcendenceConsoIntel(entite) {
  return calculateTranscendenceUmbraProtection(entite) - transcendenceConsoProtection(entite);
}

export function calculateTranscendentalCooldown(entite) {
  return globalThis.umbraProgression.transcendenceCooldownDetails(getSafe(entite, 'transcendence', 0),
    getSafe(entite, 'intelligence', 0), undefined, getUmbraThreshold(entite));
}

export function bloodFuryExecutionResult(entity) {
  return withStatReadSnapshot(() => globalThis.umbraProgression.bloodFuryExecutionDetails(
    getSafe(entity, 'bloodFury', 0), getSafe(entity, 'strength', 0),
    getSafe(entity, 'physicalDamage', 0), getUmbraThreshold(entity)));
}

export function calculateBloodThirstyPercent(entityOrValue, strength = null) {
  if (typeof entityOrValue === 'number') {
    return strength === null ? Math.max(0, Math.min(balanceData.blood.thirsty.maxPercent, entityOrValue))
      : globalThis.umbraProgression.bloodThirstyDetails(entityOrValue, strength).value;
  }
  const system = getStatSystemResult(entityOrValue, 'bloodThirsty');
  if (system) return system.value;
  return globalThis.umbraProgression.bloodThirstyDetails(getSafe(entityOrValue, 'bloodFury', 0),
    getSafe(entityOrValue, 'strength', 0), getSafe(entityOrValue, 'bloodThirsty', 0),
    getSafe(entityOrValue, 'bloodThirstyPlus', 0), undefined, getUmbraThreshold(entityOrValue)).value;
}

export function calculateBloodFuryExecutionPercent(entity) {
  return getStatSystemResult(entity, 'bloodFuryExecutionChance')?.value ?? bloodFuryExecutionResult(entity).chance.percent;
}

export function calculateBloodFuryTargetThreshold(entity) {
  return getStatSystemResult(entity, 'bloodFuryTargetThreshold')?.value ?? bloodFuryExecutionResult(entity).threshold.percent;
}

export function calculateExecutionDamage(entity) {
  return getStatSystemResult(entity, 'bloodFuryExecutionDamage')?.value ?? bloodFuryExecutionResult(entity).damage.value;
}

export function ambidextryResult(entity, effect = 'chance') {
  return withStatReadSnapshot(() => {
    const points = getSafe(entity, 'ambidextry', 0), agility = points > 0 ? getSafe(entity, 'agility', 0) : 0;
    const limit = getUmbraThreshold(entity);
    return effect === 'damage'
      ? globalThis.umbraProgression.ambidextryDamageDetails(points, agility, limit)
      : globalThis.umbraProgression.ambidextryChanceDetails(points, agility, limit);
  });
}

export function calculateAmbidextryProcBonus(entity) { return ambidextryResult(entity).source.value; }

export function calculateAmbidextryAgiChance(entity) { return ambidextryResult(entity).attribute.value; }

export function calculateAmbidextryTotalChance(entity) { return ambidextryResult(entity).value; }

export function calculateAmbidextryRatioBonus(entity) { return ambidextryResult(entity, 'damage').source.value; }

export function calculateAmbidextryAgiRatioBonus(entity) { return ambidextryResult(entity, 'damage').attribute.value; }

export function calculateAmbidextryDamageBonus(entity) { return ambidextryResult(entity, 'damage').value; }

export function calculateInvisibleTargetAvoidChance(attacker, precisionBonus = 0) {
  const precision = calculatePrecisionPercent((Number(getSafe(attacker, 'precision', 0)) || 0) + precisionBonus);
  return balanceData.occultism.forcedTarget.avoidChancePercent * (1 - precision / 100);
}

export function transpiercingAgiRatio(entite) {
  const agility = Math.max(0, Number(getSafe(entite, "agility", 0)) || 0);
  return Math.floor(agility * getAttackNatureRules(entite?.currentAttack).agilityDamageRatio);
}

export function transpiercingTotal(entite) {
  const piercingPower = Math.max(0, Number(getSafe(entite, "piercingDamage", 0)) || 0);

  return transpiercingAgiRatio(entite) + piercingPower;
}

export function criticalResult(entity, key, override = null) {
  if (!entity) return calculateStatSources({}, key);
  if (override == null) {
    const system = getStatSystemResult(entity, key);
    if (system) return system;
  }
  const inputs = entity.baseStats ? getStatSystemInputs(entity) : entity.stats || {};
  return calculateStatSources(override == null ? inputs : { ...inputs, criticalPower: override }, key, { effective: true, seuilUmbra: getUmbraThreshold(entity) });
}

export function calculateCritAgiChanceBonus(entity) {
  return criticalResult(entity, 'criticalChance').bonuses[0]?.value || 0;
}

export function calculateCritTotalChance(entity, override = null) {
  return criticalResult(entity, 'criticalChance', override).value;
}

export function calculateCritRatioBonus(entity, override = null) {
  return criticalResult(entity, 'criticalDamage', override).generated;
}

export function calculateCritAgiRatioBonus() { return 0; }

export function calculateCritDamageBonus(entity, override = null) {
  return criticalResult(entity, 'criticalDamage', override).value;
}

export function getFinalCriticalChanceFlat(entite) {
  return Math.max(
    0,
    Number(getSafe(entite, "criticalChance", 0)) || 0
  );
}

export function getFinalCriticalDamageFlat(entite) {
  return Math.max(
    0,
    Number(getSafe(entite, "criticalDamage", 0)) || 0
  );
}

export function resilienceResult(entity, key) {
  const system = getStatSystemResult(entity, key);
  if (system) return system;
  const inputs = entity?.baseStats ? getStatSystemInputs(entity) : entity?.stats || {};
  return calculateStatSources(inputs, key, { effective: true, seuilUmbra: getUmbraThreshold(entity) });
}

export function calculateResilienceStrengthCritBonus(entity) {
  return resilienceResult(entity, 'criticalResistance').bonuses[0]?.value || 0;
}

export function calculateResilienceCritTotalBonus(entity) {
  return resilienceResult(entity, 'criticalResistance').value;
}

export function calculateResilienceAlterationBonus(entity) {
  return resilienceResult(entity, 'alterationResistance').base;
}

export function calculateResilienceIntelligenceAlterBonus(entity) {
  return resilienceResult(entity, 'alterationResistance').bonuses[0]?.value || 0;
}

export function calculateResilienceAlterationTotalBonus(entity) {
  return resilienceResult(entity, 'alterationResistance').value;
}

export function calculateResilienceCancelBonus(entity) {
  const row = resilienceResult(entity, 'resilienceTotal');
  return globalThis.umbraProgression.resilienceCancelDetails(row.umbra, 0, undefined, getUmbraThreshold(entity)).percent;
}

export function calculateResilienceStrengthCancelBonus(entity) {
  return resilienceResult(entity, 'resilienceTotal').generated - calculateResilienceCancelBonus(entity);
}

export function calculateResilienceTotalCancelBonus(entity) {
  return resilienceResult(entity, 'resilienceTotal').value;
}

export function calculateHindranceResistance(entity) {
  return resilienceResult(entity, 'hindranceResistance').value;
}

export function isHindranceEffect(effect, attacker = null, target = null) {
  const types = Array.isArray(effect?.type) ? effect.type : [effect?.type];
  if (effect?.blocksMovement || effect?.increasesMovementCost) return true;
  if (effect?.forcedMovement && attacker && target) {
    return Boolean(attacker._folieAtLaunch || getControlState(attacker, 'folie'))
      || attacker !== target && isCombatEnemy(attacker, target);
  }
  return types.includes('entrave') || effect?.forcedMovement === true;
}

export function isAlterationEffect(effect) {
  const types = Array.isArray(effect?.type) ? effect.type : [effect?.type];
  return types.includes('alteration');
}

export function calculateResilienceEffectIntensity(target, value) {
  return (Number(value) || 0) * (1 - calculateResilienceAlterationTotalBonus(target) / 100);
}

export function calculateResilienceEffectDuration(target, effect, handler) {
  const duration = Number(effect?.effectDuration);
  const damaging = Number(effect?.effectDot) > 0 || effect?.effectPhysicalRatio === 'attacker'
    || effect?.effectMagicalRatio === 'attacker' || Number(effect?.effectPhysicalRatio) > 0
    || Number(effect?.effectMagicalRatio) > 0 || handler?.tacticalScope === 'damage';
  // The effect's explicit type alone controls mitigation, not its attack's aggregated categories.
  if (![].concat(effect?.type || []).includes('alteration') || damaging || !Number.isFinite(duration) || duration <= 0) return effect?.effectDuration;
  return duration * (1 - calculateResilienceAlterationTotalBonus(target) / 100);
}

export function getAlterationTiming(target, effect) {
  const baseDuration = Math.max(0, Number(effect.baseEffectDuration ?? effect.effectDuration) || 0);
  const duration = Math.max(0, Number(effect.baseEffectDuration == null
    ? calculateResilienceEffectDuration(target, effect) : effect.effectDuration) || 0);
  return { baseDuration, duration };
}

export const round1 = (n) => Math.round((Number(n) || 0) * 10) / 10;

export function calculateBullsEyePercent(entite) {
  const system = getStatSystemResult(entite, 'bullsEye');
  return system?.value ?? Math.max(0, Math.min(balanceData.vision.bullsEyeCurve.maxPercent, Number(getSafe(entite, 'bullsEye', 0)) || 0));
}

export function getRangePenaltyDetails(entite, attack = entite?.currentAttack) {
  if (attack?.rangePenaltyAtLaunch) return { ...attack.rangePenaltyAtLaunch };
  const cfg = balanceData.range.ratio;
  const flags = attack ? getAttackResolutionFlags(attack) : null;
  // effectiveExecutionTime is captured at launch. Preview definitions need their reductions applied once.
  const executionMs = attack ? Math.max(0, Number(attack.effectiveExecutionTime
    ?? getEffectiveAttackTimings(attack.baseTimings ? { ...attack, ...attack.baseTimings } : attack, entite).effective.executionTime) || 0) : 0;
  const durationRatio = Math.min(1, executionMs / Math.max(1, cfg.executionAtMaximumMs));
  const basePenalty = cfg.basePercent + (cfg.maxPercent - cfg.basePercent) * durationRatio;
  const bullsEyePercent = calculateBullsEyePercent(entite);
  const applicable = !!flags?.applyRangeRatio;
  const rangeImmunity = flags?.rangeImmunity ?? 0;
  return { executionMs, basePenalty, bullsEyePercent, applicable, rangeImmunity,
    penalty: applicable ? basePenalty * (1 - rangeImmunity) * (1 - bullsEyePercent / 100) : 0 };
}

export function calculateRangeRatio(entite, attack = entite?.currentAttack) {
  return getRangePenaltyDetails(entite, attack).penalty;
}

const clamp = (n, min, max) => Math.min(max, Math.max(min, n));

export function calculateStrength(entite) {
  const v = (getSafe(entite, "strength") ?? 0);
  return parseFloat(Number(v).toFixed(2));
}

export function calculateAgility(entite) {
  const v = (getSafe(entite, "agility") ?? 0);
  return parseFloat(Number(v).toFixed(2));
}

export function calculateHasteIntelRatio(entite, hasteValue = null) {
  return hasteResult(entite, 'attackPreparationReduc', hasteValue).attribute.value;
}

export function getFinalAttackCooldownReduc(entite) {
  const system = getStatSystemResult(entite, 'attackCooldownReduc');
  if (system) return system.value;
  const direct = Number(getSafe(entite, "attackCooldownReduc", 0)) || 0;
  const haste = Number(getSafe(entite, "haste", 0)) > 0 ? Number(calculateHasteCDReduc(entite)) || 0 : 0;
  return Math.min(ATTACK_TIME_REDUC_CAP, Math.max(0, direct + haste));
}

export function getFinalAttackPreparationReduc(entite) {
  const system = getStatSystemResult(entite, 'attackPreparationReduc');
  if (system) return system.value;
  const direct = Number(getSafe(entite, "attackPreparationReduc", 0)) || 0;
  const hasteValue = Number(getSafe(entite, "haste", 0)) || 0;
  const haste = hasteValue > 0 ? Number(calculateHastePrepReduc(entite, hasteValue)) || 0 : 0;
  return Math.min(ATTACK_TIME_REDUC_CAP, Math.max(0, direct + haste));
}

export function getFinalAttackExecutionReduc(entite) {
  const system = getStatSystemResult(entite, 'attackExecutionReduc');
  if (system) return system.value;
  const direct = Number(getSafe(entite, "attackExecutionReduc", 0)) || 0;
  const haste = Number(getSafe(entite, "haste", 0)) > 0 ? Number(calculateHasteExecReduc(entite)) || 0 : 0;
  return Math.min(ATTACK_TIME_REDUC_CAP, Math.max(0, direct + haste));
}

export function getFinalAttackRecoveryReduc(entite) {
  const system = getStatSystemResult(entite, 'attackRecoveryReduc');
  if (system) return system.value;
  const direct = Number(getSafe(entite, "attackRecoveryReduc", 0)) || 0;
  const haste = Number(getSafe(entite, "haste", 0)) > 0 ? Number(calculateHasteRecupReduc(entite)) || 0 : 0;
  return Math.min(ATTACK_TIME_REDUC_CAP, Math.max(0, direct + haste));
}

export function speedBonusToReducPercent(speedBonus) {
  const base = balanceData.attackTime.projectileSpeedBasePercent;
  const bonus = Math.max(0, Number(speedBonus) || 0);
  return bonus > 0 ? (bonus / (base + bonus)) * 100 : 0;
}

export function getFinalAttackProjectileSpeed(entite) {
  const system = getStatSystemResult(entite, 'attackProjectileSpeed');
  if (system) return system.value;
  const direct = Number(getSafe(entite, 'attackProjectileSpeed', 0)) || 0;
  return Math.min(globalThis.umbraProgression.hasteProjectileMaximum(), Math.max(0, direct + calculateHasteProjectilSpeed(entite)));
}

export function combineAttackExecutionReduction(executionReduction, projectileSpeedBonus) {
  const execution = clampPercent(executionReduction);
  const speed = Math.max(0, Number(projectileSpeedBonus) || 0);
  return clampPercent(100 * (1 - (1 - execution / 100) / (1 + speed / balanceData.attackTime.projectileSpeedBasePercent)));
}

export function calculateProjectilSpeedPercent(entite) {
  return balanceData.attackTime.projectileSpeedBasePercent + getFinalAttackProjectileSpeed(entite);
}

export function calculateIntelligence(entite) {
  return parseFloat((getSafe(entite, "intelligence") ?? 0).toFixed(2));
}

export const clampPercent = (p, min = 0, max = balanceData.attackTime.reductionCapPercent) => {
  const upper = max ?? balanceData.attackTime.reductionCapPercent;
  const n = Number(p);
  if (!Number.isFinite(n)) return min;
  return Math.min(upper, Math.max(min, n));
};

export const applyReducToMs = (baseMs, reducPercent) => {
  const ms = Number(baseMs) || 0;
  const p = clampPercent(reducPercent, 0, balanceData.attackTime.reductionCapPercent);
  return Math.max(0, Math.round(ms * (1 - p / 100)));
};

// Exhaustion affects the remaining recovery after the ordinary reductions.
export function applyRecoveryExhaustion(reducedMs, percent) {
  return percent ? Math.round(reducedMs * (100 + percent) / 100) : reducedMs;
}

export function getReducedAttackDurations(base, flags, prep, exec, recovery, cooldown) {
  return {
    preparationTime: applyReducToMs(base.preparationTime, prep),
    executionTime: flags.isSelfMelee ? 0 : applyReducToMs(base.executionTime, exec),
    recoveryTime: applyRecoveryExhaustion(applyReducToMs(base.recoveryTime, recovery), flags.exhaustionPercent),
    cooldown: applyReducToMs(base.cooldown, cooldown),
  };
}

export function getEffectiveAttackTimings(attack, entite) {
  return withStatReadSnapshot(() => readEffectiveAttackTimings(attack, entite));
}

function readEffectiveAttackTimings(attack, entite) {
  const hastePoints = getHastePoints(entite);
  const hasHaste = hastePoints > 0;

  const hasteBase = hasHaste ? hasteResult(entite, 'attackPreparationReduc', hastePoints).source.value : 0;

const prepReduc = clampPercent(getFinalAttackPreparationReduc(entite));
const cdReduc   = clampPercent(getFinalAttackCooldownReduc(entite));
const execReduc = clampPercent(getFinalAttackExecutionReduc(entite));
const recReduc  = clampPercent(getFinalAttackRecoveryReduc(entite));

  const flags = getAttackResolutionFlags(attack);
  const { isMelee: isMeleeAttack, isRange: isRangeAttack, isSelfMelee, isTranspiercing } = flags;
  // An in-progress action already carries its effective recovery. Reading it
  // back for a card must not apply exhaustion a second time.
  const raw = attack.baseTimings ?? attack;
  const base = {
    cooldown:        Number(raw.cooldown) || 0,
    preparationTime: Number(raw.preparationTime) || 0,
    executionTime:   Number(raw.executionTime) || 0,
    recoveryTime:    Number(raw.recoveryTime) || 0,
  };

  const attackNatures = getAttackNatureRules(attack).natures;

  const hasEssence = getAttackNatureRules(attack).profile.total > 0;
  const hasPiercingRecoveryBonus = hasEssence && (
    attackNatures.includes("piercingDamage") ||
    attackNatures.includes("transpiercingDamage"));

const hasBaseNature =
  attackNatures.includes("physicalDamage") ||
  attackNatures.includes("magicalDamage") ||
  attackNatures.includes("hybridalDamage");

const hasPiercingNature =
  attackNatures.includes("piercingDamage") ||
  attackNatures.includes("transpiercingDamage");

const isPiercing =
  hasEssence && hasPiercingNature &&
  !isTranspiercing;
  const meleeExecBaseBonus = isMeleeAttack && !isSelfMelee ? calculateMeleeExecBonus(entite, attack) : 0;
  const meleeExecStrengthBonus = isMeleeAttack && !isSelfMelee
    ? calculateExecStrengthRatio(Number(getSafe(entite, "strength", 0)) || 0)
    : 0;
  const projectileSpeedBonus = isRangeAttack
    ? getFinalAttackProjectileSpeed(entite)
    : 0;

  const totalExecReduc = isRangeAttack
    ? combineAttackExecutionReduction(execReduc, projectileSpeedBonus)
    : isMeleeAttack
      ? clampPercent(execReduc + meleeExecBaseBonus + meleeExecStrengthBonus)
      : execReduc;

const piercingRecupReduc = isPiercing
  ? totalPiercingRecupReductionWithAgi(entite, attack)
  : 0;

const transpiercingRecupReduc = isTranspiercing
  ? totalTranspiercingRecupReductionWithAgi(entite, attack)
  : 0;

const specificRecoveryReduc = isTranspiercing
  ? transpiercingRecupReduc
  : isPiercing
    ? piercingRecupReduc
    : 0;

const totalRecoveryReduc = clampPercent(
  recReduc + specificRecoveryReduc,
  0,
  balanceData.attackTime.reductionCapPercent
);

  const effective = getReducedAttackDurations(base, flags, prepReduc, totalExecReduc, totalRecoveryReduc, cdReduc);

  const phase = {
    executionPhaseTime: isRangeAttack
      ? effective.preparationTime
      : effective.executionTime,
  };

  return {
    base,
    effective,
    impactExecutionTime: isMeleeAttack && !isSelfMelee ? Math.max(200, effective.executionTime) : effective.executionTime,
    phase,
    reduc: {
      isSelfMelee,
      exhaustionPercent: flags.exhaustionPercent,
      hasHaste,
      hastePoints,
      hasteBase,

      prepReduc,
      cdReduc,

      execReduc,
      projectileSpeedReduc: speedBonusToReducPercent(projectileSpeedBonus),
      projectileSpeedBonus,
      meleeExecBaseBonus,
      meleeExecStrengthBonus,
      totalExecReduc,

      recReduc,
       isPiercing,
  isTranspiercing,

  piercingRecupReduc,
  transpiercingRecupReduc,
  specificRecoveryReduc,

  totalRecoveryReduc,
    },
  };
}

function isDirectAttackRateEligible(attack, entity, combatFunction, includePeriodic = false) {
  if (!entity || !attack || attack.combatFunction !== combatFunction) return false;
  const targets = normArr(attack?.attackTarget);
  const flags = getAttackResolutionFlags(attack);
  const effects = normArr(attack?.effets);
  const hasExcludedEffect = effects.some(name => {
    const effect = attackEffects.find(entry => entry.effectName === name);
    return !effect || (Number(effect.effectDot) > 0 && Number(effect.effectDuration) > 0
        && !(includePeriodic && ['poison', 'brulure'].includes(name)))
      || Boolean(effect.summonType || effect.effectSummon)
      || (combatFunction === 'Support' && !['none', 'heal'].includes(name));
  });
  return !(!targets.includes(combatFunction === 'Support' ? 'ally' : 'enemy')
    || targets.includes('hexa') || normArr(attack?.deadTarget).includes('yes')
    || normArr(attack?.type).includes('alteration') || attack?.natureEffectSecondary
    || (!flags.isMelee && !flags.isRange) || hasExcludedEffect
    || (Number(attack.effectDot) > 0 && Number(attack.effectDuration) > 0));
}

function calculateDirectAttackRate(attack, entity) {
  const flags = getAttackResolutionFlags(attack);
  const view = createAttackStatView(entity, attack);
  const amount = Math.max(0, Number(calculateAttackDamagePreview(view, attack).totalDamage) || 0);
  const { effective: timings, impactExecutionTime, reduc } = getEffectiveAttackTimings(attack, view);
  const speed = Math.max(1, Number(getSafe(view, 'speed', 1000)) || 1000);
  if (![amount, speed, ...Object.values(timings)].every(Number.isFinite)) return null;
  const prep = timings.preparationTime;
  const execution = flags.isMelee ? impactExecutionTime : timings.executionTime > 0 ? timings.executionTime : 1000;
  const recovery = timings.recoveryTime;
  const cooldown = timings.cooldown;
  const baseCycle = Math.max(1, cooldown, prep + recovery + speed + (flags.isMelee ? execution : 0));

  const critChance = flags.canCrit ? Math.min(1, Math.max(0, calculateCritTotalChance(view) / 100)) : 0;
  const critBonus = flags.canCrit ? calculateCritDamageBonus(view) : 0;
  const expectedCrit = amount => amount + critChance * (Math.round(amount * (1 + critBonus / 100)) - amount);
  const brokenChance = flags.canBrokenSpell ? Math.min(1, Math.max(0, calculateBrokenSpellChance(view) / 100)) : 0;
  const brokenAmount = flags.isMelee && brokenChance > 0
    ? Math.round(amount * calculateBrokenSpellDamage(view) / 100) : 0;
  const ambidextryChance = flags.canAmbidextry
    ? Math.min(1, Math.max(0, calculateAmbidextryTotalChance(view) / 100)) : 0;
  const secondAmount = Math.round(amount * calculateAmbidextryDamageBonus(view) / 100);
  const secondDelay = applyReducToMs(500, reduc.totalExecReduc);
  const secondExecution = flags.isMelee && !flags.isSelfMelee ? Math.max(120, timings.executionTime) : 0;
  const doubleCycle = flags.isMelee
    ? Math.max(baseCycle, cooldown, prep + Math.max(execution, secondDelay + secondExecution) + recovery + speed)
    : baseCycle;

  const directAmount = (1 - brokenChance) * expectedCrit(amount) + brokenChance * expectedCrit(brokenAmount);
  const procAmount = (1 - brokenChance) * ambidextryChance * expectedCrit(secondAmount);
  const expectedAmount = directAmount + procAmount;
  const expectedCycle = baseCycle + (1 - brokenChance) * ambidextryChance * (doubleCycle - baseCycle);
  if (![expectedAmount, expectedCycle].every(Number.isFinite)) return null;
  const projectedCycles = 100;
  return {
    perSecond: expectedAmount * 1000 / expectedCycle,
    perMinute: expectedAmount * 60000 / expectedCycle,
    expectedAmount,
    directAmount,
    procAmount,
    rawImpact: amount,
    secondImpact: secondAmount,
    expectedCycle,
    projectedCycles,
    projectedDuration: projectedCycles * expectedCycle,
    expectedProcs: projectedCycles * (1 - brokenChance) * ambidextryChance,
    critChance,
    ambidextryChance,
    brokenChance,
    baseCycle,
    doubleCycle,
    secondDelay,
    firstImpact: speed + prep + execution,
    speed,
    timings,
    range: flags.isRange ? 'distance' : 'melee',
  };
}

const profanationPowerSamples = new Map();

export function getPowerConfigurationSignature() {
  const seen = new WeakSet();
  return JSON.stringify([POWER_BAREME, TACTICAL_RULES, powerAttackCatalog, attackEffects,
    balanceData.resurrection.fadedLifeRatio, balanceData.attackNature, balanceData.attackTime,
    balanceData.brokenSpell, balanceData.melee, balanceData.effectRules, balanceData.critical, balanceData.ambidextry,
    balanceData.resistance, balanceData.baseUmbraCurves.dodge, balanceData.generatedUmbraStats.sources,
    attackEffects.map(effect => {
      const handler = getAttackEffectMechanics(effect.effectName) || getAttackEffectMechanics(effect.effectName, { self: true });
      return [handler?.tacticalConsequence, handler?.tacticalEffects, handler?.tacticalScope, handler?.tacticalMechanics];
    })], (key, value) => {
      if (value && typeof value === 'object') {
        if (seen.has(value)) return '[reference]';
        seen.add(value);
      }
      return value;
    });
}

function estimateProfanationPowerRates(entity, attack, context) {
  const levelResult = calculateProfanationSummonLevel(entity, attack);
  const level = typeof levelResult === 'number' ? levelResult : levelResult.level;
  const template = inheritSummonEssences(getProfanationTemplate(level), attack);
  const definitionKey = JSON.stringify(['profanation', level, template.attackDetails]);
  if (context.depth >= TACTICAL_RULES.maxDepth || context.path.includes(definitionKey) || context.budget.remaining <= 0) {
    return { dps: 0, hps: 0, nonRatePower: 0, inheritedTacticalPower: 0, samples: 0, level, incomplete: true,
      convention: POWER_RATE_HELPER_TEXT.summonLimit };
  }
  const key = `${isPowerCalculationAllowed() ? getPowerConfigurationSignature() : 'rates-only'}:${definitionKey}`;
  if (profanationPowerSamples.has(key)) return profanationPowerSamples.get(key);
  const candidates = level > 1 ? getAutoReverseArchetypeCandidates(template, level - 1) : [];
  const samples = (candidates.length ? candidates : [null]).map(archetype => {
    const clone = { ...structuredClone(template), reverseArchetype: archetype,
      Archetype: { current: { key: 'egare', step: 0 }, achieve: [], inProgress: [] } };
    const plan = archetype ? buildReverseArchetypePlan(clone, { preview: true }) : null;
    if (plan) {
      clone.Archetype = plan.archetypeState;
      clone.modifierStats = { durable: { statLeveled: plan.delta } };
    }
    const projected = projectEntityForPower(clone);
    const rates = calculateEntityRates(projected, { depth: context.depth + 1,
      path: [...context.path, definitionKey], budget: context.budget });
    const own = isPowerCalculationAllowed() ? evaluateEntityPower(projected) : { details: [] };
    const nonRatePower = own.details.filter(row => row.unit !== 'premium').reduce((sum, row) => sum + row.score, 0);
    const fixedPower = own.details.filter(row => row.unit === 'premium').reduce((sum, row) => sum + row.score, 0);
    return { ...rates, archetype: archetype || 'egare',
      nonRatePower: nonRatePower + rates.summonNonRatePower,
      inheritedTacticalPower: fixedPower + rates.tactical.floor + rates.tactical.bonus + rates.inheritedTacticalPower
        + Math.max(0, rates.attackCount - 1) * POWER_RULES.premiums.additionalAttack
        + rates.unmeasured.length * POWER_RULES.unknownCoefficient };
  });
  const average = key => samples.reduce((sum, sample) => sum + sample[key], 0) / samples.length;
  const result = { ...summarizePowerSamples(samples), level,
    nonRatePower: average('nonRatePower'), inheritedTacticalPower: average('inheritedTacticalPower'),
    tacticalSamples: samples.map(sample => ({ archetype: sample.archetype, nonRatePower: sample.nonRatePower,
      inheritedTacticalPower: sample.inheritedTacticalPower, tactical: sample.tactical,
      incomplete: sample.incomplete, unmeasured: sample.unmeasured })),
    convention: POWER_RATE_HELPER_TEXT.profanation };
  if (profanationPowerSamples.size >= 250) profanationPowerSamples.clear();
  if (!result.incomplete) profanationPowerSamples.set(key, result);
  return result;
}

function inferredAttackConsequences(attack, directRate) {
  const targets = normArr(attack.attackTarget);
  const flags = getAttackResolutionFlags(attack);
  const { colors, signature } = getAttackNatureRules(attack);
  const ratios = getAttackPowerRatios(attack);
  const harmony = (ratios.physical > 0 && colors.includes('red')) || (ratios.magical > 0 && colors.includes('blue'))
    || (ratios.piercing > 0 && colors.includes('yellow'));
  const tacticalConsequence = [targets.includes('hexa') ? 'terrain' : 'entite',
    ...(targets.includes('enemy') ? ['ennemi'] : []), ...(targets.includes('ally') ? ['allie'] : []),
    ...(!targets.includes('hexa') ? [normArr(attack.deadTarget).includes('yes') ? 'mort' : 'vivant'] : []),
    flags.isRange ? 'distance' : 'melee', ...(harmony ? ['harmonie'] : [])];
  const result = [{ tacticalConsequence }, { tacticalConsequence: ['maitrise'], quantity: getAttackMastery(attack).level }];
  if (directRate) result.push({ tacticalScope: attack.combatFunction === 'Support' ? 'healing' : 'damage',
    tacticalConsequence: ['direct', attack.combatFunction === 'Support' ? 'soin' : 'degats', 'proportionnel'] });
  // Resonance is already included in direct power. Other signatures depend on the target.
  if (signature && signature.key !== 'resonance') result.push({ id: `nature:${signature.key}`,
    tacticalId: `nature:${signature.key}`, tacticalScope: 'attack',
    tacticalConsequence: signature.resistance
      ? ['direct', 'temporaire', 'fixe', signature.sign > 0 ? 'renforcement' : 'affaiblissement']
      : ['direct', 'proportionnel', signature.key === 'effusion' ? 'soin' : 'degats'] });
  return result;
}

export function calculateEntityRates(entity, { depth = 0, path = [], budget = { remaining: TACTICAL_RULES.maxNodes } } = {}) {
  const attacks = readOwnedPowerAttacks(entity, powerAttackCatalog);
  const assumptions = [];
  const unmeasured = [];
  const tacticalResults = new Map();
  let resurrectionCount = 0;
  const actions = attacks.map((attack, index) => {
    try {
      if (--budget.remaining < 0) throw new Error('Limite du parcours des attaques');
      if (attack.unresolvedPower) throw new Error('Définition d’attaque introuvable');
      initializeAttackPowerRatios(attack, { random: createPowerRandom(attack.entityAttackId || attack.functionName || index) });
      const view = createAttackStatView(entity, attack);
      let rate = calculateDirectAttackDps(attack, entity) || calculateDirectAttackHps(attack, entity);
      // DOT payloads remain separately flagged; their ordinary impact is still measurable.
      if (!rate && attack.combatFunction === 'Attaquant' && normArr(attack.attackTarget).includes('enemy')
        && !normArr(attack.deadTarget).includes('yes') && !normArr(attack.attackTarget).includes('hexa')) {
        const direct = calculateDirectAttackRate(attack, entity);
        if (direct) rate = { ...direct, expectedDamage: direct.expectedAmount };
      }
      const { effective } = getEffectiveAttackTimings(attack, view);
      const action = buildPowerAction(attack, rate, effective, getSafe(view, 'speed', 1000), getAttackResolutionFlags(attack));
      const collected = isPowerCalculationAllowed() ? collectTacticalConsequences(attack, { effects: attackEffects, mechanicFor: getAttackEffectMechanics,
        inferred: inferredAttackConsequences(attack, rate), source: action.key }) : { rows: [], diagnostics: [], incomplete: false };
      tacticalResults.set(action.key, collected);
      const effects = normArr(attack.effets);
      if (effects.includes('rez')) resurrectionCount++;
      if (effects.includes('summonProfanation')) {
        const estimate = estimateProfanationPowerRates(entity, attack, { depth, path, budget });
        action.summon = { ...estimate, durationMs: 60000, maxActive: 1 };
        action.approximate = true;
        assumptions.push({ key: action.key, ...estimate });
      } else if (effects.includes('summonJarret')) {
        action.healing = calculateAttackDamagePreview(view, attack).totalDamage * (1 - JARRET_ROTTEN_CHANCE);
        action.approximate = true;
        assumptions.push({ key: action.key, convention: POWER_RATE_HELPER_TEXT.jarret });
      } else if (!rate && !effects.includes('rez')) {
        unmeasured.push(action.key);
      }
      for (const name of [...effects, ...normArr(attack.selfEffects)]) {
        if (['poison', 'brulure', 'lifesteal'].includes(name)) {
          unmeasured.push(`${action.key}:${name}`);
          assumptions.push({ key: action.key, convention: buildPowerRateAssumption('secondary', name) });
        }
      }
      const signature = getAttackNatureRules(attack).signature;
      if (signature && signature.key !== 'resonance') {
        unmeasured.push(`${action.key}:nature:${signature.key}`);
        assumptions.push({ key: action.key, convention: buildPowerRateAssumption('targetDependent', signature.label) });
      }
      if (collected.incomplete) unmeasured.push(`${action.key}:tactical`);
      return action;
    } catch (error) {
      const key = attack.entityAttackId || attack.attackKey || attack.functionName || `attack-${index}`;
      unmeasured.push(key);
      assumptions.push({ key, convention: buildPowerRateAssumption('error', key, error.message) });
      return null;
    }
  }).filter(Boolean);
  // Use the same credit/weight convention as automatic combat selection.
  assignAutomaticWeights(actions);
  const result = evaluateActionRates(actions, { horizonMs: actions.some(action => action.summon) ? 60000 : null });
  const tactical = { floor: 0, bonus: 0, rows: [], diagnostics: [], incomplete: false };
  let summonNonRatePower = 0;
  let inheritedTacticalPower = 0;
  for (const action of isPowerCalculationAllowed() ? actions : []) {
    const contribution = result.actions.find(entry => entry.key === action.key) || {};
    const nonRatePower = (action.summon?.nonRatePower || 0) * (contribution.summonPresence || 0);
    summonNonRatePower += nonRatePower;
    inheritedTacticalPower += (action.summon?.inheritedTacticalPower || 0) * (contribution.summonPresence || 0);
    const basis = { damage: (contribution.dps || 0) * POWER_RULES.dpsCoefficient,
      healing: (contribution.hps || 0) * POWER_RULES.hpsCoefficient,
      summon: (contribution.summonDps || 0) * POWER_RULES.dpsCoefficient
        + (contribution.summonHps || 0) * POWER_RULES.hpsCoefficient + nonRatePower };
    basis.attack = basis.damage + basis.healing + basis.summon;
    const evaluated = isPowerCalculationAllowed() ? evaluateTacticalPower(tacticalResults.get(action.key), basis, { covered: ['dps', 'hps'] }) : { floor: 0, bonus: 0, rows: [], diagnostics: [], incomplete: false };
    tactical.floor += evaluated.floor;
    tactical.bonus += evaluated.bonus;
    tactical.rows.push(...evaluated.rows);
    tactical.diagnostics.push(...evaluated.diagnostics);
    tactical.incomplete ||= evaluated.incomplete;
    if (evaluated.incomplete) unmeasured.push(`${action.key}:tactical`);
  }
  return { ...result, attackCount: attacks.length, resurrectionCount, assumptions, unmeasured: [...new Set(unmeasured)],
    tactical, summonNonRatePower, inheritedTacticalPower,
    incomplete: result.incomplete || tactical.incomplete || unmeasured.length > 0 || assumptions.some(entry => entry.incomplete),
    convention: POWER_RATE_HELPER_TEXT.entity };
}

export function calculateEntityPower(entity, { equipment = null } = {}) {
  if (!isPowerCalculationAllowed()) return deferredPower();
  const ownedIds = new Set(Object.values(entity?.stuff || {}).flat().filter(id => typeof id === 'string'));
  const equipped = (equipment || loadEquippedItems()).filter(item => ownedIds.has(item?.equippedId));
  const owned = readOwnedPowerAttacks(entity, powerAttackCatalog);
  return withStatReadSnapshot(() => {
    const profile = owned.length ? attackPowerProfile(entity) : null;
    const actions = POWER_BAREME.rotation.taux ? [] : null;
    const attacks = owned.map(attack => ({ attack, power: priceAttack(attack, profile, 'porteur', actions) }));
    const rotation = actions && evaluatePowerRotation(actions);
    const opposition = POWER_BAREME.adversaires.taux
      ? survival => evaluateOpposition(actions, rotation, survival, referenceBurnRuns()) : null;
    const modifiers = entity.modifierStats?.durable?.stuff?.byId;
    const equippedInputs = entity.baseStats && equipped.some(item => modifiers?.[item.equippedId])
      ? getStatSystemInputs(entity, { preview: false, combat: false }) : null;
    return evaluateEntityPower(entity, { equipment: equipped, equippedInputs, attacks, rotation, opposition });
  });
}

// A catalogue profile contains final values. Owners retain durable equipment and
// progression, but no preview, spent reserves or short-lived combat modifiers.
function attackPowerProfile(owner) {
  if (!owner) return { stats: { ...POWER_BAREME.attaque_reference } };
  const profile = { ...owner, stats: { ...(owner.stats || projectEntityForPower(owner).stats) }, battleBoosts: {},
    modifierStats: { durable: owner.modifierStats?.durable } };
  for (const [key, value] of Object.entries(profile.stats)) {
    if (value && typeof value === 'object' && ('max' in value || 'current' in value))
      profile.stats[key] = statCapacityValue(value);
  }
  if (owner.baseStats && (owner.armorLayers || Object.keys(owner.battleBoosts || {}).length)) {
    const inputs = getStatSystemInputs(profile, { preview: false, combat: false });
    for (const key of ['HP', 'shift', 'extraLife', 'armor']) {
      const pool = calculateStatSources(inputs, key);
      if (pool.present || owner.battleBoosts?.[key] || key === 'armor') profile.stats[key] = pool.value;
    }
    for (const layer of Object.values(owner.armorLayers?.stuff || {}))
      profile.stats.armor += statCapacityValue(layer);
  }
  return profile;
}

export function calculateAttackPower(attack, owner = null) {
  if (!isPowerCalculationAllowed()) return deferredPower();
  return withStatReadSnapshot(() => priceAttack(attack, attackPowerProfile(owner), owner ? 'porteur' : 'reference-fixe'));
}

function priceAttack(attack, profile, pricing = 'porteur', actions = null) {
  if (attack.unresolvedPower || (attack.noImpact && !actions)) return evaluateAttackComponents(attack, { pricing });
  // Owned definitions are snapshots. Only an uninstantiated model can still
  // have a partial override (e.g. the prism slots of Grouille-Doigt).
  const template = attack.entityAttackId ? null : powerAttackCatalog.find(row =>
    row.functionName === (attack.functionName || attack.attackKey) || row.attackId === attack.attackId);
  const source = { ...template, ...attack };
  // Resolve the original ratios before projecting inherited or changed colours,
  // in the same order as attack creation, without allocating owned essence IDs.
  initializeAttackPowerRatios(source, { random: createPowerRandom(source.functionName || 'power-reference') });
  const copy = normalizeAttackDefinitionForEntity(source, [], { readOnly: true, projectEssences: true });
  const view = createAttackStatView(profile, copy);
  const current = measureAttackPower(copy, view);
  if (actions) {
    // All actions occupy the owner's clock, including armor grants with no HP output.
    const direct = calculateDirectAttackRate(copy, view);
    if (direct) {
      const periodic = current.effects.filter(effect => ['poison', 'brulure'].includes(effect.effectName));
      const dots = [];
      const periodicRate = periodic.length ? interval =>
        periodic.reduce((total, effect) => total + periodicEffectRate(effect, view, direct, interval, true, dots), 0) : null;
      const action = rotationAction(copy, current, direct,
        direct.brokenChance ? calculateBrokenSpellDamage(view) : 0, periodicRate);
      if (POWER_BAREME.adversaires.taux && (action.damage || periodic.length)) {
        const drain = current.selfEffects.find(effect => effect.effectName === 'lifesteal');
        action.opponent = {
          view, direct, dots, nature: current.nature, flags: current.flags,
          sources: calculateAttackDamagePreview(view, copy).sources, range: calculateRangeRatio(view, copy),
          precision: getSafe(view, 'precision', 0), bonus: direct.critChance ? calculateCritDamageBonus(view) : 0,
          execution: current.flags.canBloodFuryExec && getSafe(view, 'bloodFury', 0) ? bloodFuryExecutionResult(view) : null,
          drain: drain ? hp => priceableLifesteal(hp, current.magicalDamage, drain) : null,
        };
      }
      actions.push(action);
    }
  }
  const projected = projectAttackPotential(copy, view, current);
  return evaluateAttackComponents(copy, { ...current, pricing }, projected);
}

function projectAttackPotential(attack, view, current) {
  const { budget, tranche, taux } = POWER_BAREME.attaque_nouvelle.potentiel;
  if (!(budget > 0 && tranche > 0 && taux > 0)) return null;
  // Share the budget once per stat, even if several effects use the same ratio.
  const costs = new Map();
  const include = (key, ratio) => {
    if (!powerNumber(ratio)) return;
    const { stat, coefficient, excluded, fallback } = getPowerStatDefinition(key);
    if (coefficient > 0 && !excluded && !fallback) costs.set(stat, coefficient);
  };
  if (current.usesImpact) {
    for (const [stat, ratio] of Object.entries(getAttackStatRatios(attack))) include(stat, ratio);
  }
  include('intelligence', current.summonRatio);
  for (const effect of [...current.effects, ...current.selfEffects]) {
    for (const formula of Object.values(effect.parameterFormulas || {})) {
      for (const term of formula.ratios || []) include(term.stat, term.coefficient);
    }
    if (effect.effectName === 'poison') include('physicalDamage', effect.effectPhysicalRatio);
    if (['poison', 'lifesteal', 'itemHeal'].includes(effect.effectName)) include('magicalDamage', effect.effectMagicalRatio);
  }
  if (!costs.size) return null;
  // Freeze effective values. Reusing the owner's baseStats would regenerate
  // derived powers, erasing the investment or counting an attribute twice.
  const stats = { ...view.stats, speed: currentAttackStat(view, 'speed'),
    physicalDamage: currentAttackStat(view, 'physicalDamage'), magicalDamage: current.magicalDamage };
  const share = budget / costs.size;
  for (const [stat, cost] of costs) stats[stat] = currentAttackStat(view, stat) + share / cost;
  return measureAttackPower(attack, { stats, seuilUmbra: getUmbraThreshold(view) });
}

function measureAttackPower(copy, view) {
  const evaluate = effect => evaluateAttackEffect(effect, view);
  const effects = copy.resolvedEffects.map(evaluate);
  const selfEffects = copy.resolvedSelfEffects.map(evaluate);
  // Price the full ratio sum before nature. A bare impact on the existing rate
  // preview keeps native timings and DoTs without colour bonuses or criticals.
  let raw = powerNumber(copy.baseDamage);
  for (const [key, coefficient] of Object.entries(getAttackStatRatios(copy))) {
    raw += currentAttackStat(view, key) * coefficient;
  }
  const impact = roundAttackDamageSources({ physical: raw }).physical;
  const magicalDamage = currentAttackStat(view, 'magicalDamage');
  const reference = { stats: { speed: currentAttackStat(view, 'speed') || POWER_BAREME.attaque_reference.speed,
    physicalDamage: currentAttackStat(view, 'physicalDamage'), magicalDamage } };
  const periodic = effects.filter(effect => ['poison', 'brulure'].includes(effect.effectName));
  const measured = {
    functionName: copy.functionName, combatFunction: copy.combatFunction, attackTarget: copy.attackTarget,
    attackRange: copy.attackRange, deadTarget: copy.deadTarget, type: copy.type, natureEffectSecondary: copy.natureEffectSecondary,
    preparationTime: copy.preparationTime, executionTime: copy.executionTime, recoveryTime: copy.recoveryTime,
    cooldown: copy.cooldown, attacknature: ['inerte'], ratio: {}, baseDamage: impact,
    effets: periodic.map(effect => effect.effectName),
  };
  const damage = calculateAttackDps(measured, reference, periodic);
  const healing = effects.some(effect => effect.effectName === 'heal')
    ? calculateDirectAttackHps({ ...measured, effets: ['heal'] }, reference) : null;
  let hps = healing?.hps || 0;
  const drain = selfEffects.find(effect => effect.effectName === 'lifesteal');
  if (drain && damage) {
    const heal = priceableLifesteal(damage.directAmount, magicalDamage, drain);
    hps += heal * 1000 / damage.expectedCycle;
  }
  const summon = effects.some(effect => effect.effectName === 'summonProfanation')
    ? calculateProfanationSummonLevel(view, copy) : null;
  return {
    impact, magicalDamage, summonLevel: summon?.level, summonRatio: summon?.ratio,
    usesImpact: Boolean(damage || healing || effects.some(effect => ['rez', 'summonJarret'].includes(effect.effectName))),
    dps: damage?.dps || 0, directDps: damage?.directDps || 0, hps, effects, selfEffects,
    mastery: getAttackMastery(copy).level, nature: getAttackNatureRules(copy), flags: getAttackResolutionFlags(copy),
  };
}

export function calculateArmyPower(army = []) {
  if (!isPowerCalculationAllowed()) return deferredPower();
  const equipment = loadEquippedItems();
  return evaluateEncounterPower(army.map(entity => ({ entity, power: calculateEntityPower(entity, { equipment }) })));
}

export function calculateDirectAttackDps(attack, entity) {
  if (!isDirectAttackRateEligible(attack, entity, 'Attaquant')) return null;
  const rate = calculateDirectAttackRate(attack, entity);
  return rate && { ...rate, dps: rate.perSecond, damagePerMinute: rate.perMinute,
    expectedDamage: rate.expectedAmount, directDamage: rate.directAmount, procDamage: rate.procAmount };
}

// The only overlapping fire in the reference panel. Its normalized distribution
// is a fixed calibration input, computed once with the same decay simulation.
let referenceRuns;
function referenceBurnRuns() {
  if (!referenceRuns) {
    const runs = [];
    const effect = { effectName: 'brulure', effectDuration: 5, effectTickInterval: 1, effectDot: 5, effectStack: 5 };
    const rules = { tickSeconds: 1, maintenanceSeconds: 5, lossPercent: 60, extinctionPercent: 30 };
    const rate = projectPeriodicAttackRate(effect, null, 8800, 100, .271, runs, rules);
    referenceRuns = runs.map(([damage, frequency]) => [damage, frequency / rate]);
  }
  return referenceRuns;
}

function projectPeriodicAttackRate(effect, view, interval, cycles, breakChance = 0, groups = null, fixedRules = null) {
  if (!(interval > 0) || !Number.isFinite(interval)) return 0;
  const duration = effect.effectDuration * 1000, tick = effect.effectTickInterval * 1000;
  if (!(duration > 0 && tick > 0) || ![duration, tick, effect.effectDot].every(Number.isFinite)) return 0;
  const burning = effect.effectName === 'brulure';
  const rules = burning ? fixedRules || { ...burnRules() } : null;
  const poisonPower = burning ? 0 : effect.effectDot
    + Math.ceil(getSafe(view, 'physicalDamage', 0) * effect.effectPhysicalRatio)
    + Math.ceil(getSafe(view, 'magicalDamage', 0) * effect.effectMagicalRatio);
  let state = null, damage = 0;
  const advance = until => {
    if (!state) return;
    if (burning) {
      let decays = 0;
      while (state && state.expiresAt <= until) {
        // Guard malformed/extreme configurations without returning a partial estimate.
        if (++decays > 256) { damage = NaN; state = null; return; }
        burnTicks(state.expiresAt);
        if (!decayBurn(state, rules)) state = null;
      }
      if (state) burnTicks(until);
    } else {
      const end = Math.min(until, state.expiresAt);
      const ticks = Math.max(0, Math.floor((end - state.nextTickAt) / tick + 1e-9) + 1);
      const expiry = state.expiresAt <= until;
      if (!ticks && !expiry) return;
      const accruedAt = expiry ? end : state.nextTickAt + (ticks - 1) * tick;
      state.pending += (accruedAt - state.accruedAt) / duration * poisonPower;
      const dealt = Math.floor(state.pending + 1e-9);
      damage += dealt; state.pending -= dealt;
      state.accruedAt = accruedAt;
      state.nextTickAt += ticks * tick;
      if (expiry) state = null;
    }
  };
  const burnTicks = until => {
    const ticks = Math.max(0, Math.floor((until - state.nextTickAt) / tick + 1e-9) + 1);
    state.pending += ticks * burnPower(state);
    const dealt = Math.floor(state.pending + 1e-9);
    damage += dealt; state.pending -= dealt;
    state.nextTickAt += ticks * tick;
  };
  let weightedDamage = 0;
  for (let index = 0; index < cycles; index++) {
    const now = index * interval;
    advance(now);
    if (!Number.isFinite(damage)) return NaN;
    if (burning) {
      state ||= { sources: {}, nextTickAt: now + tick, pending: 0 };
      feedBurn(state, { ...effect, provenance: 'preview' }, 'preview', now, rules);
      if (breakChance) {
        // A missed cast lets this fire expire. Weight each run of n consecutive
        // successes between two overloads, including its final decay ticks.
        const probability = breakChance ** 2 * (1 - breakChance) ** (index + 1);
        const active = state, accrued = damage;
        state = { ...active, sources: { preview: { ...active.sources.preview } } };
        advance(Infinity);
        groups?.push([damage, probability * 1000 / interval]);
        weightedDamage += probability * damage;
        state = active;
        damage = accrued;
      }
    } else {
      const previous = state;
      state = { expiresAt: now + duration, nextTickAt: previous?.nextTickAt ?? now + tick,
        accruedAt: now, pending: previous && effect.applicationMode !== 'replace'
          ? previous.pending + (now - previous.accruedAt) / duration * poisonPower : 0 };
    }
  }
  if (breakChance) return weightedDamage * 1000 / interval;
  advance(cycles * interval);
  if (groups && damage > 0) {
    const amount = burning ? Math.round(damage / cycles) || damage : poisonPower;
    if (amount > 0) groups.push([amount, damage * 1000 / (cycles * interval * amount)]);
  }
  return damage * 1000 / (cycles * interval);
}

function periodicEffectRate(effect, view, direct, interval, rotation = false, groups = null) {
  // Independent burns use the hit before the critical supplement and before defenses.
  const second = direct.expectedProcs / direct.projectedCycles;
  if (effect.effectImpactPercent > 0) {
    const first = impactBurnDamage(effect, direct.rawImpact), extra = impactBurnDamage(effect, direct.secondImpact);
    groups?.push([first, (1 - direct.brokenChance) * 1000 / interval]);
    if (second) groups?.push([extra, second * 1000 / interval]);
    return ((1 - direct.brokenChance) * first + second * extra) * 1000 / interval;
  }
  const miss = direct.range === 'melee' ? 0 : direct.brokenChance;
  const cycles = direct.projectedCycles;
  if (rotation && effect.effectName === 'brulure' && miss && !second && (1 - miss) ** cycles < 1e-6) {
    const rules = burnRules();
    const lifetime = burnExpiresAt({ rules, expiresAt: rules.maintenanceSeconds * 1000,
      sources: { preview: { values: [effect.effectDot] } } });
    if (interval < lifetime && 2 * interval >= lifetime)
      return projectPeriodicAttackRate(effect, view, interval, cycles, miss, groups);
  }
  return projectPeriodicAttackRate(effect, view, interval / (1 - miss + second), cycles, 0, groups);
}

export function calculateAttackDps(attack, entity, effects) {
  if (!Array.isArray(effects)) return null;
  if (!isDirectAttackRateEligible(attack, entity, 'Attaquant', true)) return null;
  const direct = calculateDirectAttackRate(attack, entity);
  if (!direct) return null;
  const view = createAttackStatView(entity, attack);
  const periodicEffects = effects
    .filter(effect => ['poison', 'brulure'].includes(effect.effectName))
    .map(effect => ({ name: effect.effectName, label: effect.effectDisplay,
      perSecond: periodicEffectRate(effect, view, direct, direct.expectedCycle) }));
  const periodicDps = periodicEffects.reduce((sum, effect) => sum + effect.perSecond, 0);
  if (!Number.isFinite(periodicDps)) return null;
  const perSecond = direct.perSecond + periodicDps;
  const expectedAmount = direct.expectedAmount + periodicDps * direct.expectedCycle / 1000;
  return { ...direct, perSecond, dps: perSecond, perMinute: perSecond * 60, damagePerMinute: perSecond * 60,
    expectedAmount, expectedDamage: expectedAmount, directDamage: direct.directAmount, procDamage: direct.procAmount,
    directDps: direct.perSecond, periodicDps, periodicEffects };
}

export function calculateDirectAttackHps(attack, entity) {
  if (!isDirectAttackRateEligible(attack, entity, 'Support')) return null;
  const rate = calculateDirectAttackRate(attack, entity);
  const signature = getAttackNatureRules(attack).signature;
  return rate && { ...rate, hps: rate.perSecond, healingPerMinute: rate.perMinute,
    expectedHealing: rate.expectedAmount, directHealing: rate.directAmount, procHealing: rate.procAmount,
    targetDependentHealing: signature?.key === 'effusion'
      ? { label: signature.label, percent: signature.percent } : null };
}

export function calculateExtraLifeMaxHP(entite) {
  const candidates = [
    "HP.max",
    "maxHP",
    "stats.HP.max",
    "stats.maxHP",
    "baseStats.maxHP",
    "stats.baseStats.maxHP"
  ];

  for (const path of candidates) {
    const val = getSafe(entite, path, null);
    const n = toNumber(val, null);
    if (n !== null && n > 0) return n;
  }
  return 0;
}

export function calculateExtraLifeBasePercent(config = {}) {
  const cfg = {
    ...balanceData.extraLife.resurrect,
    ...config,
  };
  return parseFloat(toNumber(cfg.basePercent, balanceData.extraLife.resurrect.basePercent).toFixed(cfg.decimals));
}

export function calculateExtraLifeHealingDetails(entite, config = {}) {
  const cfg = { ...balanceData.extraLife.resurrect, ...config };
  cfg.intelligencePercentPerPoint = config.intelligencePercentPerPoint ?? config.perIntel ?? cfg.intelligencePercentPerPoint;
  const P = globalThis.umbraProgression;
  return P.resurrectionDetails(getSafe(entite, 'transcendence', 0), calculateIntelligence(entite), cfg, P.getUmbraThreshold(entite));
}

export function calculateExtraLifeIntelPercent(entite, config = {}) {
  return calculateExtraLifeHealingDetails(entite, config).bonus;
}

export function calculateExtraLifeTotalPercent(entite, config = {}) {
  const cfg = {
    ...balanceData.extraLife.resurrect,
    ...config,
  };
  const base = calculateExtraLifeBasePercent(config);
  const intelP = calculateExtraLifeIntelPercent(entite, config);
  return Math.max(0, Math.min(cfg.maxPercent, base + intelP));
}

export function calculateExtraLifeRestoredHP(entite, config = {}) {
  const maxHP = calculateExtraLifeMaxHP(entite);
  const totalP = calculateExtraLifeTotalPercent(entite, config);
  return maxHP > 0 ? Math.max(1, Math.ceil(maxHP * (totalP / 100))) : 0;
}

export function calculateExtraLifeResurrect(entite, config = {}) {
  const cfg = {
    ...balanceData.extraLife.resurrect,
    ...config,
  };
  const maxHP = calculateExtraLifeMaxHP(entite);
  const basePercent = calculateExtraLifeBasePercent(config);
  const intelPercent = calculateExtraLifeIntelPercent(entite, config);
  const rawPercent = basePercent + intelPercent;
  const totalPercent = calculateExtraLifeTotalPercent(entite, config);
  const restoredHP = calculateExtraLifeRestoredHP(entite, config);

  return { maxHP, basePercent, intelPercent, rawPercent, totalPercent, restoredHP, curve: calculateExtraLifeHealingDetails(entite, config) };
}

export function astralityResult(entity, key = 'fatalSurvival') {
  return getStatSystemResult(entity, key) || calculateStatSources(entity?.baseStats ? getStatSystemInputs(entity)
    : { ...entity?.stats, astrality: getSafe(entity, 'astrality', 0) }, key, { effective: true, seuilUmbra: getUmbraThreshold(entity) });
}

export function calculateIntelAstralityRatio(entity) { return astralityResult(entity).bonuses[0]?.value || 0; }

export function calculateAstralityTotal(entity) { return astralityResult(entity).value; }

export function calculateAstralCooldown(entity) {
  return globalThis.umbraProgression.astralCooldownDetails(getSafe(entity, 'astrality', 0), getSafe(entity, 'agility', 0), undefined, getUmbraThreshold(entity));
}

export function calculateAstralReturn(entity) {
  return globalThis.umbraProgression.astralReturnDetails(getSafe(entity, 'astrality', 0), getSafe(entity, 'strength', 0), getSafe(entity, 'HP', 0), getSafe(entity, 'agility', 0), undefined, getUmbraThreshold(entity));
}

export function calculateAstralBody(entity) {
  return globalThis.umbraProgression.astralBodyDetails(getSafe(entity, 'astrality', 0), getSafe(entity, 'intelligence', 0), undefined, getUmbraThreshold(entity));
}

export function calculateHypercognitionRatio(value, limit) {
  return globalThis.umbraProgression.getProgressiveRatio(value, 'hypercognition', limit);
}

export function calculateHypercognitionBonus(entite, value = getSafe(entite, 'hypercognition', 0)) {
  const hyperco = Number(value) || 0;
  if (hyperco <= 0) return 0;
  const intelligence = Number(getSafe(entite, 'intelligence', 0)) || 0;
  return globalThis.umbraProgression.hypercognitionExplosionDetails(hyperco, intelligence, getUmbraThreshold(entite)).value;
}

export function calculateCognitiveExplosionTotal(entite) {
  const system = getStatSystemResult(entite, 'cognitiveExplosion');
  if (system) return system.value;
  return Math.max(0, calculateHypercognitionBonus(entite) + (Number(getSafe(entite, 'cognitiveExplosion', 0)) || 0));
}

export function calculateMagicalTotal(entite) {
  const magicalDamage = Number(getSafe(entite, "magicalDamage", 0)) || 0;
  return Math.round(magicalDamage);
}

export function calculateProfanationSummonLevel(entite, attack = entite?.currentAttack) {
  const baseLevel = 1;
  const rawIntelligence = Number(getSafe(entite, 'intelligence', 0));
  const intelligence = Number.isFinite(rawIntelligence) ? Math.max(0, rawIntelligence) : 0;
  const rawRatio = Number(attack?.summonLevelIntelligenceRatio ?? PROFANATION_INTELLIGENCE_RATIO);
  const ratio = Number.isFinite(rawRatio) ? Math.max(0, rawRatio) : PROFANATION_INTELLIGENCE_RATIO;
  const maxLevel = Math.min(balanceData.level.will.hardMaxLevel, balanceData.level.progression.tableMaxLevel);
  const level = Math.min(maxLevel, Math.round(baseLevel + intelligence * ratio));
  return { level, baseLevel, intelligence, ratio, maxLevel };
}

export function calculateLvlMaxEntite(entite, config = {}) {
  const will = getSafe(entite, "stats.will", null) ?? getSafe(entite, "will", 0);
  return calculateLvlMaxEntiteWithWill(entite, will, config);
}

export function calculatewillAwakeBonus(value, config = {}) {
  const cfg = {
    ...balanceData.level.will,
    ...config,
  };
  const {
    pointsPerAwakeningLevel,
    minAwakeningLevels,
    maxAwakeningLevels,
  } = cfg;

  const v   = Math.max(0, Number(value) || 0);
  const raw = Math.ceil(v / pointsPerAwakeningLevel);

  const clamped = Math.max(minAwakeningLevels, Math.min(maxAwakeningLevels, raw));
  return clamped;
}

function normalizeNumber(v) {
  if (typeof v === "number") return v;
  if (typeof v === "string") {
    const n = parseFloat(v.replace(",", "."));
    return Number.isFinite(n) ? n : 0;
  }
  return 0;
}

export function calculateStatGraphValue(entiteStats, statDefinitions) {
  // Résultat
  const result = {
    force:       { attaque: 0, defense: 0, utilitaire: 0 },
    intelligence:{ attaque: 0, defense: 0, utilitaire: 0 },
    agilite:     { attaque: 0, defense: 0, utilitaire: 0 },
  };

  // Mapping spécial non présent dans les définitions “normales”
  const specialGraphMapping = {
    HP: {
      attribut: "force",
      type: "utilitaire-0.5", // HP.max => force / utilitaire-0.5
      valuePath: "max",
    },
    armor: {
      attribut: "force",
      type: "defense-0.5",
      valuePath: "current",
    },
    extraLife: {
      attribut: "intelligence",
      type: "utilitaire-3", // extraLife.max => intel / utilitaire-3
      valuePath: "max",
    },
  };

  // Index des définitions par key
  const configByKey = (Array.isArray(statDefinitions) ? statDefinitions : []).reduce((acc, def) => {
    if (!def || !def.key) return acc;
    if (!acc[def.key]) acc[def.key] = [];
    acc[def.key].push(def);
    return acc;
  }, {});

  const ignoredKeys = new Set(["strength", "agility", "intelligence", "will", "speed"]);

  // Sécurité : si entiteStats n’est pas un objet, on sort
  if (!entiteStats || typeof entiteStats !== "object") {
    console.warn("[calculateStatGraphValue] entiteStats invalide :", entiteStats);
    return result;
  }

  for (const [key, rawValue] of Object.entries(entiteStats)) {
    // 1) ignorés d’office
    if (ignoredKeys.has(key)) continue;

    // 2) Cas spéciaux (HP, armor, extraLife)
    if (specialGraphMapping[key]) {
      const mapping = specialGraphMapping[key];
      let numeric = 0;

      if (rawValue && typeof rawValue === "object" && mapping.valuePath in rawValue) {
        numeric = normalizeNumber(rawValue[mapping.valuePath]);
      }

      if (!numeric) continue;

      const [category, levelStr] = mapping.type.split("-");
      const weight = getPowerStatDefinition(key, mapping).coefficient;

      if (!weight) continue;
      if (result[mapping.attribut]?.[category] === undefined) continue;

      const score = numeric * weight;
      result[mapping.attribut][category] += score;
      continue;
    }

    // 3) Stats classiques
    let numericValue = rawValue;

    // Si c’est un objet {current, max}, on prend max
    if (rawValue && typeof rawValue === "object" && "max" in rawValue) {
      numericValue = rawValue.max;
    }

    numericValue = normalizeNumber(numericValue);
    if (!numericValue) continue;

    const defs = configByKey[key];
    if (!defs || !defs.length) continue;

    for (const def of defs) {
      const attribut = def.attribut; // "force" / "intelligence" / "agilite" ou null

      if (!attribut || !result[attribut]) continue;

      const typeStr = def.type; // "attaque-1", "defense-2", etc.
      if (!typeStr || !typeStr.includes("-")) continue;

      const [category, levelStr] = typeStr.split("-");
      const bucket = result[attribut][category];
      if (bucket === undefined) continue;

      const weight = getPowerStatDefinition(key, def).coefficient;
      if (!weight) continue;

      const score = numericValue * weight;
      result[attribut][category] += score;
    }
  }

  // Debug (tu peux enlever après vérif)
  console.log("[calculateStatGraphValue] stats =", entiteStats);
  console.log("[calculateStatGraphValue] result =", result);

  return result;
}

export function baseBrokenSpellChance() {
  return balanceData.brokenSpell.chance.basePercent;
}

export function intelBrokenSpellChance(entite) {
  if (!entite) return 0.0;
  const cfg = balanceData.brokenSpell.chance;
  const intel = Number(getSafe(entite, "intelligence")) || 0;

  const eased = easeOutPowerRatio(intel, cfg.intelligenceCap, cfg.curvePower);

  const reduc = cfg.intelligenceMaxReductionPercent * eased;
  return roundBalance(clamp(reduc, 0, cfg.intelligenceMaxReductionPercent), cfg.decimals);
}

export function calculateBrokenSpellChance(entite) {
  const cfg = balanceData.brokenSpell.chance;
  const base = baseBrokenSpellChance();
  const reduc = entite ? intelBrokenSpellChance(entite) : 0.0;
  const purityMultiplier = 1 - getAttackNatureRules(entite?.currentAttack).overloadReduction / 100;
  return roundBalance(clamp(base - reduc, 0, cfg.maxPercent) * purityMultiplier, cfg.decimals);
}

export function baseBrokenSpellDamage() {
  return balanceData.brokenSpell.damage.basePercent;
}

export function intelBrokenSpellBaseDamage(entite) {
  if (!entite) return 0.0;
  const cfg = balanceData.brokenSpell.damage;
  const intel = Number(getSafe(entite, "intelligence")) || 0;

  const eased = easeOutPowerRatio(intel, cfg.intelligenceCap, cfg.curvePower);

  const reduc = cfg.intelligenceMaxReductionPercent * eased;
  return roundBalance(clamp(reduc, 0, cfg.intelligenceMaxReductionPercent), cfg.decimals);
}

export function magicalBrokenSpellDamage(entite) {
  if (!entite) return 0.0;
  const cfg = balanceData.brokenSpell.damage;

  // adapte ici si ta stat s'appelle différemment
  const magicAttack =
    Number(getSafe(entite, "magicAttack")) ||
    Number(getSafe(entite, "magicalAttack")) ||
    Number(getSafe(entite, "magicPower")) ||
    Number(getSafe(entite, "magicalPower")) ||
    0;

  const eased = easeOutPowerRatio(magicAttack, cfg.magicalPowerCap, cfg.curvePower);

  const bonus = cfg.magicalPowerMaxBonusPercent * eased;
  return roundBalance(clamp(bonus, 0, cfg.magicalPowerMaxBonusPercent), cfg.decimals);
}

export function calculateBrokenSpellDamage(entite) {
  if (!entite) return 0.0;
  const cfg = balanceData.brokenSpell.damage;

  const total =
    (baseBrokenSpellDamage() - intelBrokenSpellBaseDamage(entite)) +
    magicalBrokenSpellDamage(entite);

  return roundBalance(clamp(total, 0, cfg.maxPercent), cfg.decimals);
}

export function calculateExecStrengthRatio(strength) {
  const cfg = balanceData.melee.execution;
  const str = Math.max(0, Number(strength) || 0);
  if (str === 0) return 0;

  const ratio = (str / cfg.strengthCap) * cfg.strengthMaxPercent;
  const capped = Math.min(ratio, cfg.strengthMaxPercent);
  return Math.floor(capped);
}

export function calculateMeleeExecBonus(attacker, ctx) {
  if (ctx && typeof ctx === 'object' && getAttackNatureRules(ctx).isInert) return 0;
  const cfg = balanceData.melee.execution;
  let bonus = cfg.basePercent;

  // ctx peut être : statKey (string) OU attack (object)
  const type =
    (typeof ctx === "string")
      ? ctx
      : (ctx?.statKey || ctx?.key || ctx?.attackKey || ctx?.type || null);

  if (type === "meleeAttackMagical") bonus += cfg.magicalTypeBonus;
  if (type === "meleeAttackHybridal") bonus += cfg.hybridalTypeBonus;
  if (type === "meleeAttackpiercing") bonus += cfg.piercingTypeBonus;

  return Math.floor(bonus); // entier
}

export function totalMeleeExecReduction(entite, ctx = null) {
  const attackExecutionReduc = Number(getFinalAttackExecutionReduc(entite)) || 0;
  const meleeReduc = Number(calculateMeleeExecBonus(entite, ctx)) || 0;

  const strength = Number(getSafe(entite, "strength", 0)) || 0;
  const strengthReduc = Number(calculateExecStrengthRatio(strength)) || 0;

  return clampPercent(attackExecutionReduc + meleeReduc + strengthReduc, 0, balanceData.attackTime.reductionCapPercent);
}

export function calculateRecupAgilityRatio(agility) {
  const cfg = balanceData.piercing.recovery;
  const agi = Math.max(0, Number(agility) || 0);
  if (agi === 0) return 0;

  const ratio = (agi / cfg.agilityCap) * cfg.agilityMaxPercent;
  const capped = Math.min(ratio, cfg.agilityMaxPercent);
  return Math.floor(capped);
}

export function calculatePiercingRecupBonus(entite, attack = null) {
  return balanceData.piercing.recovery.piercingBasePercent + getAttackNatureRules(attack || entite?.currentAttack).recoveryExtra;
}

export function calculateTranspiercingRecupBonus(entite, attack = null) {
  return balanceData.piercing.recovery.transpiercingBasePercent + getAttackNatureRules(attack || entite?.currentAttack).recoveryExtra;
}

export function calculatePiercingRecupAgiRatio(entite) {
  const cfg = balanceData.piercing.recovery;
  const agility = Number(getSafe(entite, "agility", 0)) || 0;

  return Math.round(cfg.agilityMaxPercent * (agility / (agility + cfg.agilitySoftCapDivider)));
}

export function calculateTranspiercingRecupAgiRatio(entite) {
  const cfg = balanceData.piercing.recovery;
  const agility = Math.max(0, Number(getSafe(entite, "agility", 0)) || 0);

  return Math.round(cfg.transpiercingAgilityMultiplier * Math.log1p(agility / cfg.transpiercingAgilityDivider));
}

export function totalPiercingRecupReductionWithAgi(entite, attack = null) {
  const piercingRecup = Number(calculatePiercingRecupBonus(entite, attack)) || 0;
  const agiRecup = Number(calculatePiercingRecupAgiRatio(entite)) || 0;
  return clampPercent(piercingRecup + agiRecup, 0, balanceData.piercing.recovery.maxReductionPercent);
}

export function totalTranspiercingRecupReductionWithAgi(entite, attack = null) {
  const transpiercingRecup = Number(calculateTranspiercingRecupBonus(entite, attack)) || 0;
  const agiRecup = Number(calculateTranspiercingRecupAgiRatio(entite)) || 0;
  return clampPercent(transpiercingRecup + agiRecup, 0, balanceData.piercing.recovery.maxReductionPercent);
}

export function getGeneratedUmbraSourceKeys() {
  return Object.keys(getGeneratedUmbraStatConfigs());
}

export function getGeneratedUmbraSourceForTarget(targetKey) {
  const target = normalizeStatKey(targetKey);
  return Object.values(getGeneratedUmbraStatConfigs())
    .find(cfg => cfg.target === target)?.source || null;
}

function getGeneratedUmbraStatName(statKey) {
  const key = normalizeStatKey(statKey);
  return stats.find(stat => normalizeStatKey(stat.key) === key)?.name || key;
}

export function getGeneratedUmbraStatDetail(
  entite,
  sourceKey,
  sourceOverride = null,
  attributeOverride = null
) {
  const cfg = getGeneratedUmbraStatConfig(sourceKey);
  if (!cfg) return null;

  const sourceValue = Math.max(
    0,
    Number(sourceOverride ?? getSafe(entite, cfg.source, 0)) || 0
  );
  const attributeValue = Math.max(
    0,
    Number(attributeOverride ?? getSafe(entite, cfg.attribute, 0)) || 0
  );
  const tier = cfg.ratios ? null : getGeneratedUmbraStatTier(cfg.source, attributeValue);
  const ratio = cfg.progressive ? cfg.ratios.source * getProgressiveRatio(sourceValue, cfg.source, getUmbraThreshold(entite))
    : calculateGeneratedUmbraStatRatio(entite, cfg.source, attributeValue);
  const bonus = calculateGeneratedUmbraStatBonus(entite, cfg.source, sourceValue, attributeValue);
  const factor = 10 ** cfg.decimals;
  const system = calculateStatSources({ [cfg.source]: sourceValue, [cfg.attribute]: attributeValue }, cfg.target, { effective: true, seuilUmbra: getUmbraThreshold(entite) });
  const sourceBonus = cfg.progressive || cfg.ratioPercent ? system.base : cfg.ratios ? Math.round(sourceValue * ratio * factor) / factor : sourceValue;

  return {
    ...cfg,
    sourceValue,
    attributeValue,
    tier,
    ratio,
    bonus,
    system,
    flatBonus: system.umbraFlat,
    sourceBonus,
    attributeBonus: bonus - sourceBonus - system.umbraFlat,
    sourceLabel: getGeneratedUmbraStatName(cfg.source),
    targetLabel: getGeneratedUmbraStatName(cfg.target),
    attributeLabel: getGeneratedUmbraStatName(cfg.attribute),
  };
}

export function getGeneratedUmbraTargetDetail(entite, targetKey, finalOverride = null) {
  const target = normalizeStatKey(targetKey);
  const source = getGeneratedUmbraSourceForTarget(target);
  if (!source) return null;

  const detail = getGeneratedUmbraStatDetail(entite, source);
  if (!detail) return null;

  const pool = getSafe(entite, target, 0);
  const finalValue = Math.max(0, number(finalOverride ?? (target === 'armor'
    ? pool?.totalMax ?? getStatSystemResult(entite, target)?.value ?? pool : pool)));
  const generatedBonus = Math.min(finalValue, Math.max(0, Number(detail.bonus) || 0));

  return {
    ...detail,
    finalValue,
    generatedBonus,
    autonomousValue: Math.max(0, finalValue - generatedBonus),
  };
}

export function brutalityPercantBonus(entite) {
  const cfg = balanceData.damageIntensifiers.brutality;
  const strength = Math.max(0, Number(getSafe(entite, "strength", 0)) || 0);
  const base = cfg.piercingBasePercent + getAttackPurity(entite?.currentAttack).bonus;
  const ratioBonus = brutalityBonus(entite);
  return Math.round(base + ratioBonus);
}

export function brutalityBonus(entite) {
  const cfg = balanceData.damageIntensifiers.brutality;
  const strength = Math.max(0, Number(getSafe(entite, "strength", 0)) || 0);
  return Math.max(cfg.minBonus, Math.round(cfg.maxRatioPercent * (strength / (strength + cfg.softCapDivider))));
}

export function brutalityPhysicalPowerBonus(entite) {
  const physicalPower = Math.max(0, Number(getSafe(entite, "physicalDamage", 0)) || 0);
  const ratioBonusPercent = brutalityBonus(entite) + getAttackPurity(entite?.currentAttack).bonus;
  return Math.max(balanceData.damageIntensifiers.brutality.minBonus, Math.round(physicalPower * (ratioBonusPercent / 100)) );
}

export function brutalityTotalBonus(entite) {
  const physicalPower = Math.max(0, Number(getSafe(entite, "physicalDamage", 0)) || 0);
  return physicalPower + brutalityPhysicalPowerBonus(entite);
}

function getPsionicDamageIntensifierConfig() {
  return balanceData.damageIntensifiers.psionic
    || balanceData.damageIntensifiers.intellect;
}

export function psionicPercantBonus(entite) {
  const cfg = getPsionicDamageIntensifierConfig();
  const base = cfg.piercingBasePercent + getAttackPurity(entite?.currentAttack).bonus;
  const ratioBonus = psionicBonus(entite);
  return Math.round(base + ratioBonus);
}

export function psionicBonus(entite) {
  const cfg = getPsionicDamageIntensifierConfig();
  const intelligence = Math.max(0, Number(getSafe(entite, "intelligence", 0)) || 0);
  return Math.max(cfg.minBonus, Math.round(cfg.maxRatioPercent * (intelligence / (intelligence + cfg.softCapDivider))));
}

export function psionicPMBonus(entite) {
  const magicalPower = Math.max(0, calculateMagicalTotal(entite));
  const ratioBonusPercent = psionicBonus(entite) + getAttackPurity(entite?.currentAttack).bonus;

  return Math.max(
    getPsionicDamageIntensifierConfig().minBonus,
    Math.round(magicalPower * (ratioBonusPercent / 100))
  );
}

export function psionicTotalBonus(entite) {
  const magicalPower = Math.max(0, calculateMagicalTotal(entite));

  return magicalPower + psionicPMBonus(entite);
}

export const intellectPercantBonus = psionicPercantBonus;

export const intellectBonus = psionicBonus;

export const intellectPMBonus = psionicPMBonus;

export const intellectTotalBonus = psionicTotalBonus;

export function mysticismResult(entity, key = 'proc') {
  return withStatReadSnapshot(() => {
    const points = getSafe(entity, 'mysticism', 0);
    return globalThis.umbraProgression.mysticismDetails(key, points,
      points > 0 ? getSafe(entity, 'intelligence', 0) : 0, getUmbraThreshold(entity));
  });
}

export function calculateMysticismBaseProcChance(entity) { return mysticismResult(entity, 'proc').base; }

export function calculateMysticismIntelProcChance(entity) { return mysticismResult(entity, 'proc').attribute.value; }

export function calculateMysticismProcChance(entity) { return mysticismResult(entity, 'proc').value; }

export function calculateMysticismBaseTranceDuration(entity) { return mysticismResult(entity, 'trance').base * 1000; }

export function calculateMysticismIntelTranceDuration(entity) { return mysticismResult(entity, 'trance').attribute.value * 1000; }

export function calculateMysticismTranceDuration(entity) { return mysticismResult(entity, 'trance').value * 1000; }

export function calculateMysticismBasePreparationAcceleration(entity) { return mysticismResult(entity, 'preparation').base; }

export function calculateMysticismIntelPreparationAcceleration(entity) { return mysticismResult(entity, 'preparation').attribute.value; }

export function calculateMysticismPreparationAcceleration(entity) { return mysticismResult(entity, 'preparation').value; }

export function calculateMysticismBaseDamageBonus(entity) { return mysticismResult(entity, 'damage').base; }

export function calculateMysticismIntelDamageBonus(entity) { return mysticismResult(entity, 'damage').attribute.value; }

export function calculateMysticismTotalDamageBonus(entity) { return mysticismResult(entity, 'damage').value; }

export function vivaciteResult(entity, key) {
  const system = getStatSystemResult(entity, key);
  if (system) return system;
  const inputs = entity?.baseStats ? getStatSystemInputs(entity) : { ...entity?.stats, vivacite: getSafe(entity, 'vivacite', 0) };
  return calculateStatSources(inputs, key, { effective: true, seuilUmbra: getUmbraThreshold(entity) });
}

export function calculateControlledSpeed(entity) { return vivaciteResult(entity, 'controlledSpeed').value; }

export function calculateAgileRetreatChance(entity) { return globalThis.umbraProgression.retreatChance(vivaciteResult(entity, 'velocity').value); }

export function equilibreResult(entity, key) {
  const system = getStatSystemResult(entity, key);
  if (system) return system;
  const inputs = entity?.baseStats ? getStatSystemInputs(entity)
    : { ...entity?.stats, equilibre: getSafe(entity, 'equilibre', 0) };
  return calculateStatSources(inputs, key, { effective: true, seuilUmbra: getUmbraThreshold(entity) });
}

export function calculateEquilibreBaseAggroReduction(entity) {
  return equilibreResult(entity, 'equilibreAggroReduction').base;
}

export function imposingPresenceResult(entity) {
  const system = getStatSystemResult(entity, 'imposingPresence');
  if (system) return system;
  const inputs = entity?.baseStats ? getStatSystemInputs(entity)
    : { ...entity?.stats, robustness: getSafe(entity, 'robustness', 0) };
  return calculateStatSources(inputs, 'imposingPresence', { effective: true, seuilUmbra: getUmbraThreshold(entity) });
}

export function calculateImposingPresence(entity) { return imposingPresenceResult(entity).value; }

export function calculateEquilibreIntelAggroReduction(entity) {
  return equilibreResult(entity, 'equilibreAggroReduction').bonuses[0]?.value || 0;
}

export function calculateEquilibreAggroReduction(entity) {
  return equilibreResult(entity, 'equilibreAggroReduction').value;
}

export function calculateEquilibreBaseInvisibleDetection(entity) {
  return equilibreResult(entity, 'equilibreInvisibleDetection').base;
}

export function calculateEquilibreAgiInvisibleDetection(entity) {
  return equilibreResult(entity, 'equilibreInvisibleDetection').bonuses[0]?.value || 0;
}

export function calculateEquilibreInvisibleDetection(entity) {
  return equilibreResult(entity, 'equilibreInvisibleDetection').value;
}

export function calculateEquilibreBaseBalancedAttackChance(entity) {
  return globalThis.umbraProgression.balancedAttackDetails(equilibreResult(entity, 'equilibreBalancedAttackChance').umbra, 0, undefined, getUmbraThreshold(entity)).percent;
}

export function calculateEquilibreIntelBalancedAttackChance(entity) {
  return equilibreResult(entity, 'equilibreBalancedAttackChance').generated - calculateEquilibreBaseBalancedAttackChance(entity);
}

export function calculateEquilibreAttackChance(entity) {
  return equilibreResult(entity, 'equilibreBalancedAttackChance').value;
}

export function isOccultismInvisibleTarget(target) {
  return (
    Boolean(target?.flags?.occultismInvisible) ||
    Boolean(target?.isInvisible) ||
    Boolean(target?.invisible)
  );
}

function getOccultismValue(entite) {
  return Number(getSafe(entite, "occultism", 0)) || 0;
}

export function occultismResult(entity, effect = 'invisibility') {
  return withStatReadSnapshot(() => globalThis.umbraProgression.occultismDetails(effect,
    getOccultismValue(entity), getSafe(entity, 'agility', 0), getUmbraThreshold(entity)));
}

export function calculateOccultismBaseInvisibilityChance(entity) {
  const d = occultismResult(entity); return d.base + d.source.value;
}

export function calculateOccultismAgiInvisibilityChance(entity) { return occultismResult(entity).attribute.value; }

export function calculateOccultismInvisibilityChance(entity) { return occultismResult(entity).value; }

export function calculateOccultismBaseTargetableChance(entity) {
  const d = occultismResult(entity, 'avoidance'); return d.active ? 100 - d.base - d.source.value : 0;
}

export function calculateOccultismAgiTargetableChance(entity) { return occultismResult(entity, 'avoidance').attribute.value; }

export function calculateOccultismTargetableChance(entity) {
  const d = occultismResult(entity, 'avoidance'); return d.active ? 100 - d.value : 0;
}

export function calculateOccultismTargetableChanceDisplay(entity) { return occultismResult(entity, 'avoidance').value; }

export function calculateOccultismBaseDodgeBonus(entity) {
  const d = occultismResult(entity, 'dodge'); return d.base + d.source.value;
}

export function calculateOccultismAgiDodgeBonus(entity) { return occultismResult(entity, 'dodge').attribute.value; }

export function calculateOccultismDodgeBonus(entity) { return occultismResult(entity, 'dodge').value; }

export function calculateOccultismBaseCritChanceBonus(entity) {
  const d = occultismResult(entity, 'critical'); return d.base + d.source.value;
}

export function calculateOccultismAgiCritChanceBonus(entity) { return occultismResult(entity, 'critical').attribute.value; }

export function calculateOccultismCritChanceBonus(entity) { return occultismResult(entity, 'critical').value; }

export function calculateOccultismShadowFragilityPercent(entity) {
  return getOccultismValue(entity) > 0 ? balanceData.occultism.drawbacks.shadowFragilityPercent : 0;
}

export function calculateOccultismPreparationSpeedDebuff(entity) {
  return getOccultismValue(entity) > 0 ? balanceData.occultism.drawbacks.preparationSpeedDebuffPercent : 0;
}

export function calculateWeaponOrfevreBonus(entity) {
  return weaponMasteryDetail(entity, 'orfevre').generated;
}

export function calculateWeaponMasteryTotalTrophyChance(entity, value) {
  return weaponMasteryDetail(entity, 'trophy', value).generated;
}

export function getFinalWeaponOrfevreBonus(entite) {
  return Number(getSafe(entite, "weaponOrfevre", 0)) || 0;
}

export function getFinalWeaponCollectorBonus(entite, { preview = true } = {}) {
  // Loot uses owned/combat sources, never an unconfirmed level-up preview.
  if (!preview && entite?.baseStats) return calculateStatSources(getStatSystemInputs(entite, { preview: false }), 'weaponCollector').value;
  return Number(getSafe(entite, "weaponCollector", 0)) || 0;
}

export function calculateChargeEquipmentSlots(entity, value) {
  return Math.max(0, Math.min(balanceData.weaponMastery.charge.max,
    Math.round(Number(value ?? getSafe(entity, 'charge', 0)) || 0)));
}

export function calculateWeaponMasteryTotalChargeBonus(entity, value) {
  return weaponMasteryDetail(entity, 'charge', value).generated;
}
