import {
  attackDamageModifiers, calculateAttackDamagePreview, calculateTotalDodgeBonus, esoterismResult,
  calculateEsoterismChance, calculateTranscendenceConsoProtectionTotal, bloodFuryExecutionResult,
  calculateInvisibleTargetAvoidChance, criticalResult, calculateCritAgiChanceBonus, calculateCritTotalChance,
  calculateCritRatioBonus, calculateCritAgiRatioBonus, calculateCritDamageBonus,
  calculateResilienceCritTotalBonus, calculateResilienceAlterationTotalBonus,
  calculateResilienceTotalCancelBonus, calculateHindranceResistance, isHindranceEffect, isAlterationEffect,
  calculateResilienceEffectDuration, getFinalAttackExecutionReduc, clampPercent, applyReducToMs,
  calculateAstralityTotal, calculateBrokenSpellChance, calculateBrokenSpellDamage, calculateExecStrengthRatio,
  calculateMeleeExecBonus, calculateRecupAgilityRatio, calculatePiercingRecupBonus,
  calculateMysticismProcChance, calculateMysticismTranceDuration, calculateMysticismPreparationAcceleration,
  calculateEquilibreAttackChance, isOccultismInvisibleTarget, calculateOccultismInvisibilityChance,
  calculateOccultismDodgeBonus, calculateOccultismCritChanceBonus,
} from './statCalculations.js';
import { calculateHasteRecupReduc, calculateHasteExecReduc } from '../entities/derivedStats.js';

import { reportAttackDamage, presentDodgeResult, presentIndestructibilityResult, presentEsoterismResult,
  presentEsoterismInactive, reportCriticalRoll, reportConsumedCriticalBoost, presentExecutionImpact,
  presentBrokenSpell, showResilienceCancellation } from "../rendering/damageFeedback.js";
import { reduceCriticalSupplement, resolveCriticalDamage } from './damageRules.js';
import {
  removeCombatVisualAfter, setTimeout, clockNow,
} from "./clock.js";
import { canEntityProc } from './control.js';

import { withStatReadSnapshot } from '../entities/statReadContext.js';

import { getUmbraThreshold } from '../entities/statFormula.js';

import { balanceData } from '../data/balanceData.js';

import { entityBattleBooste } from '../entities/rules.js';
import { getSafe, getEntityBattleBoostValue } from '../entities/statAccess.js';

import { getBattleEntityElement } from '../entities/identity.js';

import { getAttackNatureRules, getAttackResolutionFlags } from './attackNature.js';

import { calculatePrecisionPercent, calculateIndestructibilityPercent } from '../entities/statMath.js';

import { playCachedGif } from "../data/loaderList.js";

import { EffectMessage } from '../rendering/effectFeedback.js';
import { startAstralCooldown, startTranscendentalCooldown, startEsoterismCooldown, startIndestructibilityCooldown } from './passives.js';
import {
  isAstralReturnActive, astralCooldownRemaining, transcendentalCooldownRemaining, esoterismCooldownRemaining,
  indestructibilityCooldownRemaining,
} from './passiveState.js';
import { animateAstrality, animateMysticism, animateOccultism } from "../rendering/animations.js";

// The view only changes attack calculations. HP, defenses and resource writes stay on the owner.

// Read-only list for an attack's statistic panel. Autonomous sources remain
// available even when their corresponding Umbra is absent or incompatible.

// Combat stat adapters and runtime decisions; read-only stat helpers live in ui/statistics/details.js.
export {
  calculateResistanceReductionPercent,
  calculateResistances,
} from "../entities/rules.js";

export {
  getSafe,
  entityBattleBooste,
  getEntityBattleBoostValue,
} from "../entities/rules.js";

// Autonomous points are added after the Umbra calculation, never fed into its ratios.

// Presentation only: values come from the engine; formula tokens describe their inputs.
// Formulas contain no equality sign: discrete contributions and capped totals are authoritative.

// { id, priority, match(ctx), apply(ctx) -> { sources? , clamp0? } }

export function registerAttackDamageModifier(mod) {
  attackDamageModifiers.push(mod);
  attackDamageModifiers.sort((a,b) => (a.priority||0) - (b.priority||0));
}

// --- calcul des dégâts par source + pipeline ---
export function attemptAttackerDamages(attacker, attack) {
  const preview = calculateAttackDamagePreview(attacker, attack);
  reportAttackDamage(preview);
  return { totalDamageSources: preview.sources, totalDamage: preview.totalDamage };
}

export function attemptResilience(attacker, target, attackDetail) {
  // Ne s’applique qu’aux altérations
  const types = Array.isArray(attackDetail?.type) ? attackDetail.type : (attackDetail?.type ? [attackDetail.type] : []);
  const isAlteration = types.includes('alteration');
  if (!isAlteration) return { enabled: false, percent: 0 };

  // Calcule le pourcentage de réduction propre à la cible
  let percent = Number(calculateResilienceAlterationTotalBonus(target)) || 0;

  // The common stat calculator already bounds the final percentage.
  if (percent < 0) percent = 0;
  if (percent === 0) {
    console.log(`⛨ ${target.name} → Résilience altérations : 0%`);
    return { enabled: false, percent: 0 };
  }

  console.log(`⛨ ${target.name} → Résilience altérations (base + INT) : ${percent}%`);
  return { enabled: true, percent };
}

export function attemptDodge(attacker, target, { partial = false, precisionBonus = 0 } = {}) {
  if (!canEntityProc(target)) return false;
  const dodgeStat = Number(getSafe(target, "dodge")) || 0;
  const precisionStat = (Number(getSafe(attacker, "precision")) || 0) + precisionBonus;
  const boostedDodgeFlat = Number(getEntityBattleBoostValue(target, "dodge", "flat")) || 0;
  const boostedDodgePercent = Number(getEntityBattleBoostValue(target, "dodge", "percent")) || 0;

  const baseDodgePercent = calculateTotalDodgeBonus(target);
  const totalDodgePercent = dodgeStat > 0 ? baseDodgePercent : 0;

  const precisionPercent = calculatePrecisionPercent(precisionStat);

  const adjustedDodgeChance = Math.max(0, totalDodgePercent * (1 - precisionPercent / 100));
  const adjustedHitChance = 100 - adjustedDodgeChance;

  const roll = Math.random() * 100;
  const dodgeSuccess = roll < adjustedDodgeChance;

  presentDodgeResult(attacker, target, { partial, boostedDodgeFlat, boostedDodgePercent, baseDodgePercent, totalDodgePercent, precisionPercent, adjustedDodgeChance, adjustedHitChance, roll, dodgeSuccess });

  return dodgeSuccess;
}

export function attemptIndestructibility(attacker, target, rng = Math.random) {
  if (!canEntityProc(target) || indestructibilityCooldownRemaining(target) > 0) return false;
  const points = getSafe(target, "indestructibility");
  if (points <= 0) return false;
  const indestructPercent = calculateIndestructibilityPercent(points, getUmbraThreshold(target));
  const roll = rng() * 100;
  const success = roll < indestructPercent;
  if (success) startIndestructibilityCooldown(target);
  presentIndestructibilityResult(target, { indestructPercent, minIndestructFloor: 0, roll, success });

  return success;
}

// ================================
// RÉGÉNÉRATION DE COMBAT

// One Umbra roll, then a Force roll only when piercing damage is present.
// Pure piercing can trigger protection; failure to protect consumes no cooldown.
export function resolveEsoterismProtection(attacker, target, { magical = true, piercing = false, rng = Math.random } = {}) {
  const result = { attempted: false, success: false, magicalReduction: 0, piercingReduction: 0 };
  if ((!magical && !piercing) || !canEntityProc(target) || esoterismCooldownRemaining(target) > 0) return result;
  return withStatReadSnapshot(() => {
    const points = getSafe(target, 'esoterism', 0);
    if (!(points > 0)) { presentEsoterismInactive(target); return result; }
    result.attempted = true;
    const esoterismPercent = calculateEsoterismChance(target, points), roll = rng() * 100;
    const proc = roll < esoterismPercent;
    const piercingChance = proc && piercing ? esoterismResult(target, 'piercing').value : 0;
    const protectPiercing = piercingChance > 0 && rng() * 100 < piercingChance;
    result.success = proc && (magical || protectPiercing);
    if (result.success) {
      const reduction = esoterismResult(target, 'reduction');
      result.magicalReduction = magical ? reduction.value : 0;
      result.piercingReduction = protectPiercing ? reduction.piercingValue : 0;
      startEsoterismCooldown(target);
    }
    presentEsoterismResult(target, { esoterismPercent, roll, success: result.success });
    return result;
  });
}
export function attemptEsoterism(attacker, target, rng = Math.random) {
  return resolveEsoterismProtection(attacker, target, { rng }).success;
}
// === Transcendence ===
export function attemptTranscendenceConsoProtection(entite, rng = Math.random, config = {}) {
  if (!canEntityProc(entite) || transcendentalCooldownRemaining(entite) > 0) return false;
  const p = calculateTranscendenceConsoProtectionTotal(entite); // %

  if (p <= 0) return false;

  const roll = rng() * 100;
  const success = roll < p;

  console.log(`✨ ${entite.name} → Transcendance (protection conso) : ${p.toFixed(2)}%`);
  console.log(`🎲 Jet : ${roll.toFixed(2)} → ${success ? "✅ PROTECTION" : "❌ ÉCHEC"}`);

  if (success) {
    startTranscendentalCooldown(entite);
    EffectMessage(entite, "Transcendance !");

    const effectsContainer = document.getElementById(`effectsContainer_${entite.id}`);
    if (effectsContainer) {
      const vfx = document.createElement("img");
      playCachedGif(vfx, `./media/assets/effects/transcendence.gif`);
      vfx.className = "effect-vfx transcendence";
      vfx.style.opacity = "1";
      vfx.style.transition = "opacity 0.7s linear"; // 4.5 - 3.8 = 0.7
      effectsContainer.appendChild(vfx);

      // 🔻 À 3.8s, on lance le fade-out (1 → 0 jusqu'à 4.5s)
      setTimeout(() => {
        vfx.style.opacity = "0";
      }, 3500);

      // 🧹 On retire à 4.5s
      removeCombatVisualAfter(vfx, 4500);
    }
  }

  return success;
}

// === ASTRALITY ===
export function attemptAstrality(attacker, target) {
  if (!canEntityProc(target)) return false;
  if (isAstralReturnActive(target) || astralCooldownRemaining(target) > 0) return false;
  const chance = calculateAstralityTotal(target);
  if (!(chance > 0) || Math.random() * 100 >= chance) return false;
  startAstralCooldown(target);
  animateAstrality(target.id);
  const effectsContainer = document.getElementById(`effectsContainer_${target.id}`);
  if (effectsContainer) {
    const astralityVFX = document.createElement("img");
    playCachedGif(astralityVFX, `./media/assets/effects/astrality.gif`);
    astralityVFX.className = "effect-vfx astrality";
    astralityVFX.alt = `${target.name} déclenche l'Astralité !`;
    astralityVFX.style.position = "absolute";
    effectsContainer.appendChild(astralityVFX);
    removeCombatVisualAfter(astralityVFX, 2500);
  }
  return true;
}

export function attemptBloodFuryExec(attacker, target, options = {}) {
  if (!canEntityProc(attacker)) return 0;
  const ignoreHpThreshold = Boolean(options.ignoreHpThreshold);

  const execution = bloodFuryExecutionResult(attacker);
  const bloodFuryExecChanceBonus = execution.threshold.percent;
  const bloodFuryExecDamage = execution.damage.value;
  const bloodFuryProcChance = execution.chance.percent;

  if (bloodFuryExecChanceBonus <= 0 || bloodFuryExecDamage <= 0 || bloodFuryProcChance <= 0) {
    return 0;
  }

  const targetHP = getSafe(target, "HP", null);
  const targetCurrentHP = Number(targetHP?.current ?? 0) || 0;
  const targetMaxHP = Number(targetHP?.max ?? 0) || 0;
  const hpPercent = targetMaxHP > 0 ? (targetCurrentHP / targetMaxHP) * 100 : 100;

  if (!ignoreHpThreshold && hpPercent > bloodFuryExecChanceBonus) {
    console.log(
      `💀 [EXECUTION FAIL HP] ${attacker.name} → ${target.name} a ${hpPercent.toFixed(1)} % HP ` +
      `(seuil requis : ${bloodFuryExecChanceBonus} %).`
    );
    return 0;
  }

  const roll = Math.random() * 100;

  if (roll > bloodFuryProcChance) {
    console.log(
      `💀 [EXECUTION FAIL PROC] ${attacker.name} rate l'exécution sur ${target.name} ` +
      `(${roll.toFixed(1)} > ${bloodFuryProcChance} %).`
    );
    return 0;
  }

  console.log(
    `💀 [EXECUTION SUCCESS] ${attacker.name} exécute ${target.name} ` +
    `(${hpPercent.toFixed(1)} % HP, seuil ${bloodFuryExecChanceBonus} %, proc ${bloodFuryProcChance} %).`
  );

  presentExecutionImpact(target);

  return Math.ceil(bloodFuryExecDamage);
}

export function attemptInvisibleTargetAccuracy(attacker, target, precisionBonus = 0) {
  const avoidChance = calculateInvisibleTargetAvoidChance(attacker, precisionBonus);
  const roll = Math.random() * 100;
  const success = roll >= avoidChance;
  attacker.lastInvisibleAccuracy = { avoidChance, hitChance: 100 - avoidChance, roll, success, targetId: target?.id };
  return success;
}

export function attemptCriticalHit(attacker, target, totalDamage) {
  if (!attacker || !canEntityProc(attacker)) {
    return {
      isCritical: false,
      popupType: "normal",
      finalDamage: Number(totalDamage) || 0,
      critTotalChance: 0,
      critDamageBonus: 0,
      components: {}
    };
  }

  const critValue = Number(getSafe(attacker, "criticalPower")) || 0;
  const occultismCritBoost = getEntityBattleBoostValue(attacker, "criticalChance", "flat");

  const critChanceBonus = criticalResult(attacker, 'criticalChance').base;

  const critAgiChanceBonus = critValue > 0
    ? calculateCritAgiChanceBonus(attacker)
    : 0;

  const critTotalChance = calculateCritTotalChance(attacker, critValue);

  const critRatioBonus = calculateCritRatioBonus(attacker, critValue);
  const critAgiRatioBonus = calculateCritAgiRatioBonus(attacker);

  const critDamageBonus = calculateCritDamageBonus(attacker, critValue);

  const randomRoll = Math.random() * 100;
  const { isCritical, finalDamage } = resolveCriticalDamage(totalDamage, critTotalChance, critDamageBonus, randomRoll);
reportCriticalRoll(attacker, { critTotalChance, randomRoll, isCritical, occultismCritBoost });
  if (
    occultismCritBoost > 0 &&
    typeof attacker.removeOccultismCritBoost === "function"
  ) {
    attacker.removeOccultismCritBoost();
    attacker.removeOccultismCritBoost = null;

    reportConsumedCriticalBoost(attacker, occultismCritBoost);
  }

  return {
    isCritical,
    popupType: isCritical ? "critical" : "normal",
    finalDamage,
    critTotalChance,
    critDamageBonus,
    components: {
      critChanceBonus,
      critAgiChanceBonus,
      occultismCritBoost,
      critRatioBonus,
      critAgiRatioBonus,
    }
  };
}

// One decision per impact, shared with accuracy and damage. No source stat mutation.
export function rollAttackCritical(attacker, target, attack) {
  if (!getAttackResolutionFlags(attack).canCrit) return { isCritical: false, bonus: 0, precision: 0 };
  const roll = attemptCriticalHit(attacker, target, 0);
  const reduction = attack.combatFunction === 'Support' ? 0
    : Math.max(0, Math.min(100, calculateResilienceCritTotalBonus(target)));
  const bonus = roll.isCritical ? Math.max(0, roll.critDamageBonus) * (1 - reduction / 100) : 0;
  return { ...roll, bonus, reduction, precision: getAttackNatureRules(attack).key === 'red' ? bonus / 10 : 0 };
}

// =========================
// CRITIQUES AUTONOMES

export function prepareResilienceEffect(target, effect, handler) {
  if (!isAlterationEffect(effect)) return effect;
  // One mitigation per effect: DoT damage in applyDamage, otherwise duration here.
  return { ...effect, baseEffectDuration: effect.effectDuration,
    effectDuration: calculateResilienceEffectDuration(target, effect, handler) };
}
export function rollAlterationResistance(target, effect, random = Math.random, attacker = null) {
  if (!canEntityProc(target)) return { canceled: false, kind: null };
  const hindrance = isHindranceEffect(effect, attacker, target);
  if (![].concat(effect?.type || []).includes('alteration') && !hindrance) return { canceled: false, kind: null };
  const totalChance = calculateResilienceTotalCancelBonus(target);
  if (random() * 100 < totalChance) return { canceled: true, kind: 'resilienceCancel', chance: totalChance };
  if (hindrance) {
    const chance = calculateHindranceResistance(target);
    if (random() * 100 < chance) return { canceled: true, kind: 'hindranceResistance', chance };
  }
  return { canceled: false, kind: null };
}
export function attemptAlterationResistance(attacker, target, effect) {
  const result = rollAlterationResistance(target, effect, Math.random, attacker);
  if (result.canceled) showResilienceCancellation(target, result.kind);
  return result;
}

export function attemptResilienceCancel(attacker, target, effect) {
  if (!canEntityProc(target)) return false;
  // Lecture du bonus de résilience pur
  const chance = calculateResilienceTotalCancelBonus(target);
  const roll = Math.random() * 100;
  const success = roll < chance;

  console.log(
    `⛨ [Cancel Alté] ${target.name} — chance ${chance.toFixed(2)}% | jet ${roll.toFixed(2)} → ${success ? "✅ ANNULÉE" : "❌ passe"}`
  );

  if (success) showResilienceCancellation(target, 'resilienceCancel');
  return success;
}

export function attemptResilienceCritReduction(attacker, target, damage, normalDamage = damage) {
  return reduceCriticalSupplement(damage, normalDamage, calculateResilienceCritTotalBonus(target));
}

// UI-only projection: 100 applications at the mean successful-impact cadence.
// State is local to this read; ticks are integrated in batches, never scheduled.
// Reuse the combat burn quotas/decay and resolved effect parameters.

// Y : 20% + Z%

// X : maxHP * Y%

// Agrégateur

const trunc2 = (n) => Math.trunc(n * 100) / 100;

export { calculateCognitiveEssenceCount as calculateHypercognitionEssences } from '../items/essenceInventory.js';

const LEVEL_WEIGHTS = balanceData.statGraph.levelWeights;

// === Broken Spell (range magical) ===

export function attemptRangeBrokenSpell(attacker, target, attack) {
  // Garde-fous
  if (!attacker || !attack || !canEntityProc(attacker)) {
    return { success: false, damagePct: 0, roll: 0, chance: 0 };
  }

  // Conditions d’éligibilité : range + magique exclusif
  const isRange = attack.attackRange && attack.attackRange.includes("range");
  const n = Array.isArray(attack.attacknature) ? attack.attacknature : [];
  const isMagicalOnly =
    n.includes("magicalDamage") &&
    !n.includes("physicalDamage") &&
    !n.includes("hybridDamage"); // si tu utilises ce tag

  if (!isRange || !isMagicalOnly) {
    return { success: false, damagePct: 0, roll: 0, chance: 0 };
  }

  // Jet
  const chance = calculateBrokenSpellChance(attacker); // 0..100 (1 décimale)
  const roll = Math.random() * 100;
  const success = roll < chance;

  console.log(
    `💥 [Broken Spell] ${attacker.name}${target?.name ? ` → ${target.name}` : ""} — chance ${chance.toFixed(
      1
    )}% | jet ${roll.toFixed(1)} → ${success ? "✅ PÈTE (retour)" : "❌ ok"}`
  );

  // Si ça pète : on calcule le % de dégâts renvoyés + VFX sur le lanceur
  let damagePct = 0;

  if (success) {
    damagePct = calculateBrokenSpellDamage(attacker); // 0..100 (1 décimale)

    presentBrokenSpell(attacker, damagePct, attack.combatFunction === 'Support');
  }

  return { success, damagePct, roll, chance };
}
export function attemptMeleeBrokenSpell(attacker, target, attack) {
  if (!attacker || !attack || !canEntityProc(attacker)) {
    return { success: false, damagePct: 0, roll: 0, chance: 0 };
  }

  // Conditions : melee + magique exclusif
  const isMelee = attack.attackRange && attack.attackRange.includes("melee");
  const n = Array.isArray(attack.attacknature) ? attack.attacknature : [];
  const isMagicalOnly =
    n.includes("magicalDamage") &&
    !n.includes("physicalDamage") &&
    !n.includes("hybridDamage");

  if (!isMelee || !isMagicalOnly) {
    return { success: false, damagePct: 0, roll: 0, chance: 0 };
  }

  const chance = calculateBrokenSpellChance(attacker); // 0..100
  const roll = Math.random() * 100;
  const success = roll < chance;

  console.log(
    `💥 [Broken Spell MELEE] ${attacker.name}${target?.name ? ` → ${target.name}` : ""} — chance ${chance.toFixed(
      1
    )}% | jet ${roll.toFixed(1)} → ${success ? "✅ PÈTE (double hit)" : "❌ ok"}`
  );

  let damagePct = 0;

  // helper : applique VFX + message sur une entité donnée

  if (success) {
    damagePct = calculateBrokenSpellDamage(attacker); // 0..100

    // VFX + message sur le lanceur ET la cible (si cible valide)
    if (attacker?.id) presentBrokenSpell(attacker, damagePct, attack.combatFunction === 'Support');
    if (target && target.id !== attacker.id) {
      if (target?.id) presentBrokenSpell(target, damagePct, attack.combatFunction === 'Support');
    }
  }

  return { success, damagePct, roll, chance };
}

// MELEE GENERAL BONUS
// 0 STR -> 0%
// 150 STR -> 10% max

export function attemptMeleeExecBonus(attacker, attack, baseExecMs) {
  const base = Number(baseExecMs) || 0;

  const attackTimeCap = balanceData.attackTime.reductionCapPercent;
  const attackExecutionReduc = clampPercent(
    Number(getFinalAttackExecutionReduc(attacker)) || 0,
    0,
    attackTimeCap
  );
  const hasteReduc = clampPercent(Number(calculateHasteExecReduc(attacker)) || 0, 0, attackTimeCap);
  const directExecReduc = Math.max(0, attackExecutionReduc - hasteReduc);
  const meleeReduc = clampPercent(Number(calculateMeleeExecBonus(attacker, attack)) || 0, 0, attackTimeCap);

  const strength = Number(getSafe(attacker, "strength", 0)) || 0;
  const strengthReduc = clampPercent(
    Number(calculateExecStrengthRatio(strength)) || 0,
    0,
    balanceData.melee.execution.strengthMaxPercent
  );

  const totalReduc = clampPercent(attackExecutionReduc + meleeReduc + strengthReduc, 0, attackTimeCap);
  const finalExecMs = applyReducToMs(base, totalReduc);

  return {
    applied: totalReduc > 0,
    totalReduc,
    baseExecMs: base,
    finalExecMs,
    debug: {
      baseExecMs: base,
      attackExecutionReduc,
      directExecReduc,
      hasteReduc,
      meleeReduc,
      strengthReduc,
      totalReduc,
      finalExecMs
    },
  };
}
// piercing GENERAL BONUS (RECUP)
// 0 AGI -> 0%
// 150 AGI -> 10% max

export function attemptPiercingRecupBonus(attacker, attack, baseRecupMs) {
  const base = Number(baseRecupMs) || 0;

  const maxReduction = balanceData.piercing.recovery.maxReductionPercent;
  const hasteRecup = clampPercent(Number(calculateHasteRecupReduc(attacker)) || 0, 0, maxReduction);
  const piercingRecup = clampPercent(Number(calculatePiercingRecupBonus(attacker, attack)) || 0, 0, maxReduction);

  const agility = Number(getSafe(attacker, "agility", 0)) || 0;
  const agiRecup = clampPercent(Number(calculateRecupAgilityRatio(agility)) || 0, 0, balanceData.piercing.recovery.agilityMaxPercent);

  const totalReduc = clampPercent(hasteRecup + piercingRecup + agiRecup, 0, maxReduction);
  const finalRecupMs = applyReducToMs(base, totalReduc);

  return {
    applied: totalReduc > 0,
    totalReduc,
    baseRecupMs: base,
    finalRecupMs,
    debug: {
      baseRecupMs: base,
      hasteRecup,
      piercingRecup,
      agility,
      agiRecup,
      totalReduc,
      finalRecupMs,
    },
  };
}

export function attemptMysticismTrance(entite) {
  const chance = canEntityProc(entite) ? calculateMysticismProcChance(entite) : 0;

  if (chance <= 0) {
    return {
      success: false,
      chance: 0,
      roll: null,
      durationMs: 0,
      accelerationPercent: 0,
    };
  }

  const roll = Math.random() * 100;
  const success = roll < chance;

  const durationMs = success ? calculateMysticismTranceDuration(entite) : 0;
  const accelerationPercent = success
    ? calculateMysticismPreparationAcceleration(entite)
    : 0;

  console.log(
    `🔮 ${entite.name} → Mysticisme : ${chance}% | roll ${roll.toFixed(2)} → ${
      success ? "✅ TRANSE" : "❌ échec"
    }`
  );

  if (success) {
    const stopMysticismAnimation = animateMysticism(entite.id, durationMs);

    if (typeof stopMysticismAnimation === "function") {
      entite.stopMysticismAnimation = stopMysticismAnimation;
    }

    EffectMessage(entite, "Transe mystique !");
  }

  return {
    success,
    chance,
    roll: Number(roll.toFixed(2)),
    durationMs,
    accelerationPercent,
  };
}

export function attemptEquilibreAttack(entite) {
  const chance = canEntityProc(entite) ? calculateEquilibreAttackChance(entite) : 0;

  if (chance <= 0) {
    entite.attackBalancedNoAggro = false;
    return { success: false, chance: 0, roll: null };
  }

  const roll = Math.random() * 100;
  const success = roll < chance;

  entite.attackBalancedNoAggro = success;

  if (entite.currentAttack) {
    entite.currentAttack.isBalancedNoAggro = success;
  }

  console.log(
    `⚖️ ${entite.name} → Attaque équilibrée : ${chance}% | roll ${roll.toFixed(2)} → ${
      success ? "✅ 0 aggro" : "❌ aggro normale"
    }`
  );

  if (success) {
    const sprite = document.getElementById(`DragSprite_${entite.id}`);
    let effectsContainer = document.getElementById(`effectsContainer_${entite.id}`);

    if (!effectsContainer && sprite?.parentNode) {
      effectsContainer = document.createElement("div");
      effectsContainer.id = `effectsContainer_${entite.id}`;
      effectsContainer.className = "effects-container";
      sprite.parentNode.appendChild(effectsContainer);
    }

    if (effectsContainer) {
      const balanceVFX = document.createElement("img");
      playCachedGif(balanceVFX, `./media/assets/effects/balance-strike.gif`);
      balanceVFX.className = "effect-vfx balance-strike";
      balanceVFX.alt = "";
      balanceVFX.style.position = "absolute";
      balanceVFX.style.pointerEvents = "none";
      balanceVFX.style.zIndex = "12";

      effectsContainer.appendChild(balanceVFX);
      removeCombatVisualAfter(balanceVFX, 3500);
    }

    EffectMessage(entite, "Attaque équilibrée !");
  }

  return {
    success,
    chance,
    roll: Number(roll.toFixed(2)),
  };
}
const FORCED_INVISIBLE_TARGET_ACCURACY_FLAG = "forcedInvisibleTargetAccuracy";

export function markForcedInvisibleTargetAccuracy(attacker, target, source = "targeting") {
  if (!attacker || !target || target.id == null || !isOccultismInvisibleTarget(target)) return;

  if (!attacker.flags || typeof attacker.flags !== "object") {
    attacker.flags = {};
  }

  attacker.flags[FORCED_INVISIBLE_TARGET_ACCURACY_FLAG] = {
    targetId: String(target.id),
    source,
    createdAt: clockNow(),
  };
}

export function clearForcedInvisibleTargetAccuracy(attacker, target = null) {
  const marker = attacker?.flags?.[FORCED_INVISIBLE_TARGET_ACCURACY_FLAG];
  if (!marker) return;

  if (target?.id != null && String(marker.targetId) !== String(target.id)) {
    return;
  }

  delete attacker.flags[FORCED_INVISIBLE_TARGET_ACCURACY_FLAG];
}

export function shouldApplyForcedInvisibleTargetAccuracy(attacker, target) {
  const marker = attacker?.flags?.[FORCED_INVISIBLE_TARGET_ACCURACY_FLAG];
  if (!marker || !target || target.id == null) return false;
  if (String(marker.targetId) !== String(target.id)) return false;

  return isOccultismInvisibleTarget(target);
}

function getOccultismDomNodes(entite) {
  const id = entite?.id;
  if (!id) return [];

  return [
    getBattleEntityElement(entite),
    document.getElementById(`DragSprite_${id}`),
    document.getElementById(`spriteCanvas_${id}`),
    document.getElementById(`Animationsprite_${id}`),
  ].filter(Boolean);
}

export function setOccultismInvisibleState(entite) {
  if (!entite) return;

  entite.isInvisible = true;
  entite.invisible = true;

  entite.flags = entite.flags || {};
  entite.flags.occultismInvisible = true;

  getOccultismDomNodes(entite).forEach(node => {
    node.classList.add("invisible", "occultism-invisible");
    node.dataset.invisible = "true";
  });
}

export function clearOccultismInvisibleState(entite) {
  if (!entite) return;

  entite.isInvisible = false;
  entite.invisible = false;

  if (entite.flags) {
    entite.flags.occultismInvisible = false;
  }

if (typeof entite.stopOccultismAnimation === "function") {
  entite.stopOccultismAnimation();
  entite.stopOccultismAnimation = null;
}

if (typeof entite.removeOccultismDodgeBoost === "function") {
  entite.removeOccultismDodgeBoost();
  entite.removeOccultismDodgeBoost = null;
}

  getOccultismDomNodes(entite).forEach(node => {
    if (node.classList.contains("invisible") || node.classList.contains("occultism-invisible")) {
      node.classList.remove("invisible", "occultism-invisible");
    }
    if (node.hasAttribute('data-invisible')) delete node.dataset.invisible;
  });
}
export function attemptOccultismInvisibility(entite) {
  const chance = canEntityProc(entite) ? calculateOccultismInvisibilityChance(entite) : 0;

  if (chance <= 0) {
    return { success: false, chance: 0, roll: null };
  }

  const roll = Math.random() * 100;
  const success = roll < chance;

  console.log(
    `🌑 ${entite.name} → Occultisme : ${chance}% | roll ${roll.toFixed(2)} → ${
      success ? "✅ INVISIBLE jusqu'à la fin de la préparation" : "❌ visible"
    }`
  );

  if (success) {
    setOccultismInvisibleState(entite);
if (typeof entite.removeOccultismDodgeBoost === "function") {
  entite.removeOccultismDodgeBoost();
  entite.removeOccultismDodgeBoost = null;
}

const dodgeBoost = entityBattleBooste(entite, {
  stat: "dodge",
  value: calculateOccultismDodgeBonus(entite),
  source: "occultismInvisible",
  mode: "flat",
  durationMs: null,
  stackable: false,
});

entite.removeOccultismDodgeBoost = dodgeBoost.remove;
    if (typeof entite.stopOccultismAnimation === "function") {
      entite.stopOccultismAnimation();
      entite.stopOccultismAnimation = null;
    }

    entite.stopOccultismAnimation = animateOccultism(entite.id);

    EffectMessage(entite, "Invisible !");
  }
  return {
    success,
    chance,
    roll: Number(roll.toFixed(2)),
  };
}
export function applyOccultismExitCritBoost(entite) {
  if (!entite) {
    return { applied: false, remove: () => {} };
  }

  const critBonus = Number(calculateOccultismCritChanceBonus(entite)) || 0;

  if (critBonus <= 0) {
    return { applied: false, remove: () => {} };
  }

  if (typeof entite.removeOccultismCritBoost === "function") {
    entite.removeOccultismCritBoost();
    entite.removeOccultismCritBoost = null;
  }

  const critBoost = entityBattleBooste(entite, {
    stat: "criticalChance",
    value: critBonus,
    source: "occultismExitCrit",
    mode: "flat",
    durationMs: null,
    stackable: false,
  });

  entite.removeOccultismCritBoost = critBoost.remove;

  console.log(
    `🌑 Critique occulte appliqué : ${entite.name} | +${critBonus}% chance critique prochaine attaque`
  );

  return critBoost;
}

// Native reserve keeps its existing daily allowance. The new Umbra grant is

export {
  getMovementValue, getMovementAgilityValue, calculateMovementMaxCharges,
  calculateMovementStartingChargeDetails, calculateMovementStartingChargePercent,
  calculateMovementStartingCharges, calculateMovementInitialCharges, calculateShiftDailyStartingChargeDetails,
  calculateShiftDailyStartingCharges, calculateMovementMarathonChance, calculateMovementTrailerChance,
  getMarathonChance, getTrailerChance,
} from '../entities/movementRules.js';

export { getStatContributions, getStatInputProvenance } from '../entities/statProvenance.js';

export {
  calculateHpBattleRegenStrengthRatio, calculateHpBattleRegenIndestructibilityRatio, hasteResult,
  calculateHasteCDReduc, calculateHasteRecupReduc, calculateHastePrepReduc, calculateHasteExecReduc,
  calculateHasteProjectilSpeed, toNumber, getHastePoints, calculateLvlMaxBaseEntite,
  calculateLvlMaxEntiteWithWill, calculateVitalityRegenPercent, calculateVitalityRegenAmount,
  calculateTotalRegenAmount, getGeneratedUmbraStatConfigs, getGeneratedUmbraTargetKeys,
  getGeneratedUmbraStatConfig, getGeneratedUmbraStatTier, calculateGeneratedUmbraStatRatio,
  calculateGeneratedUmbraStatBonus, calculateGeneratedUmbraStats, calculateWeaponOrfevreWeaponMastery,
  calculateWeaponOrfevreStrength, calculateWeaponMasteryTrophyChance,
  calculateWeaponMasteryTrophyStrengthBonus, weaponMasteryChargeStrenghtRatioBonus,
} from '../entities/derivedStats.js';

export {
  getAttackUmbraAccess, getAttackPurity, createAttackStatView, getAttackAppliedStats, ATTACK_TIME_REDUC_CAP,
  attackDamageModifiers, runAttackDamageModifiers, calculateAttackDamagePreview, calculateTotalDodgeBonus,
  calculateIndestructibilityPercentFromEntity, calculateIndestructibilityReductionDetails,
  caluclateIndestructibilityStrengthReduction, caluclateIndestructibilityReduction,
  caluclateIndestructibilityReductionTotal, calculateIndestructibilityCooldown,
  calculateHpBattleRegenGenerated, calculateHpBattleRegenBase, calculateHpBattleRegenPercent,
  calculateHpBattleRegenAmount, esoterismResult, calculateEsoterismAgiRatio, calculateEsoterismBaseReduction,
  calculateEsoterismtotalReduction, calculateEsoterismChance, transcendenceConsoProtection,
  calculateTranscendenceConsoProtectionTotal, calculateTranscendenceUmbraProtection, transcendenceConsoIntel,
  calculateTranscendentalCooldown, bloodFuryExecutionResult, calculateBloodThirstyPercent,
  calculateBloodFuryExecutionPercent, calculateBloodFuryTargetThreshold, calculateExecutionDamage,
  ambidextryResult, calculateAmbidextryProcBonus, calculateAmbidextryAgiChance, calculateAmbidextryTotalChance,
  calculateAmbidextryRatioBonus, calculateAmbidextryAgiRatioBonus, calculateAmbidextryDamageBonus,
  calculateInvisibleTargetAvoidChance, transpiercingAgiRatio, transpiercingTotal, criticalResult,
  calculateCritAgiChanceBonus, calculateCritTotalChance, calculateCritRatioBonus, calculateCritAgiRatioBonus,
  calculateCritDamageBonus, getFinalCriticalChanceFlat, getFinalCriticalDamageFlat, resilienceResult,
  calculateResilienceStrengthCritBonus, calculateResilienceCritTotalBonus, calculateResilienceAlterationBonus,
  calculateResilienceIntelligenceAlterBonus, calculateResilienceAlterationTotalBonus,
  calculateResilienceCancelBonus, calculateResilienceStrengthCancelBonus, calculateResilienceTotalCancelBonus,
  calculateHindranceResistance, isHindranceEffect, isAlterationEffect, calculateResilienceEffectIntensity,
  calculateResilienceEffectDuration, getAlterationTiming, round1, calculateBullsEyePercent,
  getRangePenaltyDetails, calculateRangeRatio, calculateStrength, calculateAgility, calculateHasteIntelRatio,
  getFinalAttackCooldownReduc, getFinalAttackPreparationReduc, getFinalAttackExecutionReduc,
  getFinalAttackRecoveryReduc, speedBonusToReducPercent, getFinalAttackProjectileSpeed,
  combineAttackExecutionReduction, calculateProjectilSpeedPercent, calculateIntelligence, clampPercent,
  applyReducToMs, getEffectiveAttackTimings, getPowerConfigurationSignature, calculateEntityRates,
  calculateEntityPower, calculateAttackPower, calculateArmyPower, calculateDirectAttackDps, calculateAttackDps,
  calculateDirectAttackHps, calculateExtraLifeMaxHP, calculateExtraLifeBasePercent,
  calculateExtraLifeHealingDetails, calculateExtraLifeIntelPercent, calculateExtraLifeTotalPercent,
  calculateExtraLifeRestoredHP, calculateExtraLifeResurrect, astralityResult, calculateIntelAstralityRatio,
  calculateAstralityTotal, calculateAstralCooldown, calculateAstralReturn, calculateAstralBody,
  calculateHypercognitionRatio, calculateHypercognitionBonus, calculateCognitiveExplosionTotal,
  calculateMagicalTotal, calculateProfanationSummonLevel, calculateLvlMaxEntite, calculatewillAwakeBonus,
  calculateStatGraphValue, baseBrokenSpellChance, intelBrokenSpellChance, calculateBrokenSpellChance,
  baseBrokenSpellDamage, intelBrokenSpellBaseDamage, magicalBrokenSpellDamage, calculateBrokenSpellDamage,
  calculateExecStrengthRatio, calculateMeleeExecBonus, totalMeleeExecReduction, calculateRecupAgilityRatio,
  calculatePiercingRecupBonus, calculateTranspiercingRecupBonus, calculatePiercingRecupAgiRatio,
  calculateTranspiercingRecupAgiRatio, totalPiercingRecupReductionWithAgi,
  totalTranspiercingRecupReductionWithAgi, getGeneratedUmbraSourceKeys, getGeneratedUmbraSourceForTarget,
  getGeneratedUmbraStatDetail, getGeneratedUmbraTargetDetail, brutalityPercantBonus, brutalityBonus,
  brutalityPhysicalPowerBonus, brutalityTotalBonus, psionicPercantBonus, psionicBonus, psionicPMBonus,
  psionicTotalBonus, intellectPercantBonus, intellectBonus, intellectPMBonus, intellectTotalBonus,
  mysticismResult, calculateMysticismBaseProcChance, calculateMysticismIntelProcChance,
  calculateMysticismProcChance, calculateMysticismBaseTranceDuration, calculateMysticismIntelTranceDuration,
  calculateMysticismTranceDuration, calculateMysticismBasePreparationAcceleration,
  calculateMysticismIntelPreparationAcceleration, calculateMysticismPreparationAcceleration,
  calculateMysticismBaseDamageBonus, calculateMysticismIntelDamageBonus, calculateMysticismTotalDamageBonus,
  vivaciteResult, calculateControlledSpeed, calculateAgileRetreatChance, equilibreResult,
  calculateEquilibreBaseAggroReduction, imposingPresenceResult, calculateImposingPresence,
  calculateEquilibreIntelAggroReduction, calculateEquilibreAggroReduction,
  calculateEquilibreBaseInvisibleDetection, calculateEquilibreAgiInvisibleDetection,
  calculateEquilibreInvisibleDetection, calculateEquilibreBaseBalancedAttackChance,
  calculateEquilibreIntelBalancedAttackChance, calculateEquilibreAttackChance, isOccultismInvisibleTarget,
  occultismResult, calculateOccultismBaseInvisibilityChance, calculateOccultismAgiInvisibilityChance,
  calculateOccultismInvisibilityChance, calculateOccultismBaseTargetableChance,
  calculateOccultismAgiTargetableChance, calculateOccultismTargetableChance,
  calculateOccultismTargetableChanceDisplay, calculateOccultismBaseDodgeBonus, calculateOccultismAgiDodgeBonus,
  calculateOccultismDodgeBonus, calculateOccultismBaseCritChanceBonus, calculateOccultismAgiCritChanceBonus,
  calculateOccultismCritChanceBonus, calculateOccultismShadowFragilityPercent,
  calculateOccultismPreparationSpeedDebuff, calculateWeaponOrfevreBonus,
  calculateWeaponMasteryTotalTrophyChance, getFinalWeaponOrfevreBonus, getFinalWeaponCollectorBonus,
  calculateChargeEquipmentSlots, calculateWeaponMasteryTotalChargeBonus,
} from './statCalculations.js';
