import { configureImpactResolution } from "./impactDispatch.js";
import { normalizeEffectValues as normArr } from "./attackNature.js";

import { updateScore, deductScore } from "./score.js";

import {
  updateBonusLifeCounters, updateHealthBar, updateHPCounters, presentEntityVitals,
  presentSupportHealing, presentDamageOutcome, presentExecutionHealing, presentVitalImpact,
  presentBloodCrazyGain, presentBloodCrazyConsumption, presentVitalSummary, presentDamageResolution,
} from "../rendering/vitalFeedback.js";

import { calculateHpDamage, finalizeHpDamage, calculateHpHealing, calculateFullHpRestoration,
  calculateDamageAccounting, calculateArmorBypass, calculateArmorGate, calculateResilienceSources,
  calculateEsoterismSources, calculateFragilitySources, calculateDefensiveHpTotal, calculateImpactDefenseInput } from "./vitalRules.js";
import { applyHpChange, applyArmorDamage, applySupportHealing, recordDamageResolution } from "./vitalApplication.js";
import { effectProvenance, impactBurnDamage } from './effectRules.js';
import { evaluateAttackEffect } from './effectParameters.js';
import { getAttackEffect } from '../data/attackEffects.js';

import {
  removeCombatVisualAfter, setTimeout, clockNow,
} from "./clock.js";

import { deferCombatDeath } from './timeline.js';
import { gameStorage as localStorage } from "../storage/sessionStorage.js";
import { cachedResourceUrl } from "../data/loaderList.js";
import { consumeFadedLife, consumeRechargeableLife } from "../items/resourceStocks.js";
import {
  attemptAttackerDamages, attemptIndestructibility, resolveEsoterismProtection, attemptAstrality,
  attemptBloodFuryExec, attemptResilience, attemptAlterationResistance, prepareResilienceEffect,
  attemptTranscendenceConsoProtection, rollAttackCritical,
} from './statistics.js';
import {
  createAttackStatView, calculateBloodFuryTargetThreshold, calculateBloodThirstyPercent, isAlterationEffect,
  isHindranceEffect, calculateExtraLifeResurrect, calculateRangeRatio,
  caluclateIndestructibilityReductionTotal, calculateMysticismTotalDamageBonus,
  calculateOccultismShadowFragilityPercent, calculateResilienceAlterationTotalBonus,
} from './statCalculations.js';

import { criticalNaturePlan, DAMAGE_SOURCE_KEYS, splitDamageByNature, piercingResistanceMultiplier, scaleCriticalAmount } from "./damageRules.js";
import { checkGameOver } from './battleState.js';
import {
  updateEternalLifeRegenOrders, updateExtraLifeRegenOrders, ensureExtraLifeRegen, ensureEternalLifeRegen,
} from '../entities/model.js';
import { entites } from '../entities/battleRoster.js';
import { calculateResistances } from './resistance.js';
import { updateKillsCounter, updateTotalDamageCounter, updateTotalHealCounter, updateScoreDisplay } from '../rendering/hud.js';

import { EffectMessage } from '../rendering/effectFeedback.js';
import {
  toggleEffectClass, poison, brulure, heal, armorGrant, rez, lifesteal, LifestealBloodFury, applyAttackNatureEffect,
  applyCriticalNatureEffects, prepareCriticalImpact, applySpectralRecoil, enphasage, benedictionPrismatique,
  clearCombatEffects, exaust, dephasage, corruptionPrismatique, grab, lourdeur, gigantisme, statModifier,
  immobilisation, stun, silence, interruption, bafouillage, lenteur, folie, confusion, charme, insolence,
  effroi, sommeil, wakeFromDamage, withSleepImpact, deferSleepImpactEffect as deferCombatEffect,
} from './effects.js';
import { startAstralReturn } from './passives.js';
import { blocksAstralSpell } from './passiveState.js';
import { summonJarret, summonProfanation } from "./summons.js";

import { attackDetails } from "../data/attackList.js";
import { updateCombatantRoleIndex, updateCombatantTargetZones } from "../board/deployment.js";
import { entiteCamp } from './turnRequests.js';
import { isAdminMode } from '../storage/playerState.js';
import { loadFromLocalStorage } from '../storage/valueStorage.js';
import {
  updateEntityStatusInStorage, saveEntityHPToStorage, saveEntityextraLifeToStorage,
  saveEntityfadedLifeToStorage, saveEntityEternalLifeToStorage, saveEntityEternalLifeRegenToStorage,
  saveEntityExtraLifeRegenToStorage,
} from '../storage/entityStorage.js';
import {
  recordEntityCombatStat, recordEntityDamageDetails, recordEntityDamageReceived, recordEntityHealingDone,
  recordEntityHealingReceived, recordEntityCombatProc, recordEntityDefenseHp, recordEntityLifeUsed,
  recordEntityKill, recordInertResistance,
} from '../storage/combatLedger.js';

import { getSafe } from '../entities/statAccess.js';
import { getBattleEntityElement } from '../entities/identity.js';
import { stabilizeDeadEntityVisual } from "../rendering/entities.js";
import { resolveAttackDefinitionForEntity } from './attackResolution.js';
import { getAttackResolutionFlags, getAttackNatureRules, getSummonKind } from './attackNature.js';
import { balanceData } from "../data/balanceData.js";

import { battleLogs } from "./journal.js";
import { syncEntityAuras, cleanupEntityAuras } from "../rendering/auras.js";
import { createCorpseLoot } from "../items/loot.js";

const ADMIN_INVINCIBLE_MODE_STORAGE_KEY = 'DarkPitAdminInvincibleMode';

function isAdminInvincibleModeEnabled() {
  return isAdminMode() && window.levelRunning === 'admin'
    && (
      window.__adminInvincibleMode === true
      || localStorage.getItem(ADMIN_INVINCIBLE_MODE_STORAGE_KEY) === 'true'
    );
}

function restoreAdminInvincibleEntity(entite) {
  const maxHP = Math.max(1, Number(entite.stats.HP.max ?? 0) || 1);
  entite.stats.HP.current = maxHP;
  entite.isDEAD = false;
  entite.statut = ['alive'];
  entite.hasDeathBeenLogged = false;
  entite.hasAlreadyDeadBeenLogged = false;

  const armorCur = entite.stats?.armor?.current ?? 0;
  const armorMax = entite.stats?.armor?.max ?? 0;
  saveEntityHPToStorage(entite);
  updateEntityStatusInStorage(entite);
  updateHealthBar(maxHP, maxHP, armorCur, armorMax, entite.id, entite.stats.HP.uncorruptedMax || 0);
  updateHPCounters(entite.id, maxHP, maxHP);
  updateBonusLifeCounters(entite);
}

// LIFE AND DEATH
// Intégrez l'appel de cette fonction dans votre fonction LifeandDeath
export function LifeandDeath(entite, attacker = null, { summonOrigin } = {}) {
  if (deferCombatDeath(entite, () => LifeandDeath(entite, attacker, { summonOrigin }), Boolean(attacker))) return;
  if (!entite?.stats?.HP) return;

  const statutArr = Array.isArray(entite.statut) ? entite.statut : [];
  const wasDead  = statutArr.includes("dead");
  const wasAlive = statutArr.includes("alive");
  const hpCur = Number(entite.stats.HP.current ?? 0) || 0;

  // Si HP <= 0, les mécaniques de survie passent TOUJOURS avant la mort.
  // Ne jamais retourner sur la seule base de statut/isDEAD/ancien log : ces
  // marqueurs peuvent avoir été posés avant cet appel ou provenir du stockage.
  if (hpCur <= 0) {
    if (entite.isTrainingDummy || isAdminInvincibleModeEnabled()) {
      restoreAdminInvincibleEntity(entite);
      if (!entite.isTrainingDummy) console.log(`🛡️ Mode invincible admin : ${entite.name} récupère tous ses HP.`);
      return;
    }

    const targetElement = getBattleEntityElement(entite);

    // 1.a) Cas resurrected (flag DOM)
    if (targetElement?.classList.contains("resurrected")) {
      rez(entite, attacker);
      entiteCamp(entites);
      targetElement.classList.remove("resurrected");

      // Une résurrection ouvre un nouveau cycle de vie/mort.
      entite.hasDeathBeenLogged = false;
      entite.hasAlreadyDeadBeenLogged = false;

      // UI (le rez peut déjà le faire, mais là tu garantis la synchro)
      updateBonusLifeCounters(entite);
      updateHPCounters(entite.id, entite.stats.HP.current ?? 0, entite.stats.HP.max ?? 0);

      return;
    }

    // 1.b) fadedLife (prioritaire, détruite définitivement)
if (attemptExtraLife(entite, { pool: "fadedLife", destroyOnUse: true })) {
  battleLogs("extra_life_used", {
    entity: entite,
    lifeType: "fadedLife",
    hpRestored: entite.stats.HP.current
  });

  updateBonusLifeCounters(entite);
  return;
}
    // 1.c) extraLife (réutilisable, max ne bouge pas)
if (attemptExtraLife(entite, { pool: "extraLife", destroyOnUse: false })) {
  battleLogs("extra_life_used", {
    entity: entite,
    lifeType: "extraLife",
    hpRestored: entite.stats.HP.current
  });

  updateBonusLifeCounters(entite);
  return;
}
// 1.d) eternalLife
if (attemptExtraLife(entite, { pool: "eternalLife", destroyOnUse: false })) {
  battleLogs("extra_life_used", {
    entity: entite,
    lifeType: "eternalLife",
    hpRestored: entite.stats.HP.current
  });

  updateBonusLifeCounters(entite);
  return;
}

// L'entité était déjà un cadavre finalisé et aucune nouvelle vie n'est prête.
// On garde l'appel idempotent, mais seulement APRÈS les tentatives de survie.
if (wasDead && entite.isDEAD === true && entite.hasDeathBeenLogged === true) {
  entite.stats.HP.current = 0;
  updateHPCounters(entite.id, 0, entite.stats.HP.max ?? 0);
  updateBonusLifeCounters(entite);
  const deadCanvas = document.getElementById(`spriteCanvas_${entite.id}`);
  if (!deadCanvas?.classList.contains("dead-sprite")) {
    CreateDeadSprite(entite, { playDeathBlood: false });
  }
  createCorpseLoot(entite);
  return;
}

// Mort définitive : aucune réserve de vie n'a pu être consommée.
if (entite.flags?.bloodCrazyNextExecution) {
  consumeBloodCrazy(entite);
}

entite.isDEAD = true;
clearCombatEffects(entite);
entite.statut = ["dead"];
entite.stats.HP.current = 0;
if (attacker && String(attacker.id) !== String(entite.id) && !entite.hasDeathBeenLogged) {
  recordEntityKill(attacker, summonOrigin);
  updateKillsCounter(`Kills_${attacker.id}`, attacker.kills);
}
if (!entite.hasDeathBeenLogged) {
  recordEntityCombatStat(entite, 'deaths');
  battleLogs("entity_death", { entity: entite });
  entite.hasDeathBeenLogged = true;
}
    console.log(`${entite.name} est mort pour de bon (plus de vies).`);
    updateEntityStatusInStorage(entite);

    // UI
    const armorCur = entite.stats?.armor?.current ?? 0;
    const armorMax = entite.stats?.armor?.max ?? 0;

    updateHealthBar(0, entite.stats.HP.max ?? 0, armorCur, armorMax, entite.id, entite.stats.HP.uncorruptedMax || 0);
    updateHPCounters(entite.id, 0, entite.stats.HP.max ?? 0);
    updateBonusLifeCounters(entite);

    cleanupEntityAuras(entite);
    CreateDeadSprite(entite);
    createCorpseLoot(entite);

    // Une mort individuelle ne stoppe pas le combat. La résolution centrale décide
    // immédiatement si cette mort termine réellement le combat.
    checkGameOver(entites);
    updateCombatantRoleIndex();
    updateCombatantTargetZones();
    return;
  }

  // 2) Encore vivant
  entite.isDEAD = false;

  if (!wasAlive) {
    entite.statut = ["alive"];
    console.log(`${entite.name} est toujours en vie.`);
    updateEntityStatusInStorage(entite);
  }

  // UI : resync compteur (optionnel, mais propre)
  updateBonusLifeCounters(entite);

  // Réinit visuelle
  const sprite = document.getElementById(`sprite_${entite.id}`);
  const battleEntityElement = getBattleEntityElement(entite);

  if (sprite) {
    sprite.classList.remove("dead", "hbox");
    sprite.classList.add("hb");
  }
  if (battleEntityElement) {
    battleEntityElement.classList.remove("dead", "hbox");
  }
}

function getLifePoolCurrent(raw) {
  const value = raw && typeof raw === "object" ? raw.current : raw;
  return Math.max(0, Number(value ?? 0) || 0);
}

function consumeLifePool(entite, key, { destroyOnUse = false } = {}) {
  if (!entite?.stats) return false;

  if (key === "fadedLife") {
    const raw = entite.stats.fadedLife;
    const cur = getLifePoolCurrent(raw);
    if (cur <= 0) return false;

    // ✅ Protection Transcendance : résurrection OK, pas de conso (avec FX)
    if (attemptTranscendenceConsoProtection(entite)) {
      return true;
    }

    if (!consumeFadedLife(entite)) return false;

    saveEntityfadedLifeToStorage(entite);

    return true;
  }

  if (key === "extraLife") {
    const cur = getLifePoolCurrent(entite.stats.extraLife);
    if (cur <= 0) return false;

    // ✅ Protection Transcendance : résurrection OK, pas de conso (avec FX)
    if (attemptTranscendenceConsoProtection(entite)) {
      return true;
    }

    const ok = extraLifeConsumption(entite);

    return ok;
  }

  if (key === "eternalLife") {
    const cur = getLifePoolCurrent(entite.stats.eternalLife);
    if (cur <= 0) return false;

    // ✅ Protection Transcendance : résurrection OK, pas de conso (avec FX)
    if (attemptTranscendenceConsoProtection(entite)) {
      return true;
    }

    const ok = eternalLifeConsumption(entite);

    return ok;
  }

  return false;
}

const DEFAULT_VFX_BY_POOL = {
  extraLife: "./media/assets/effects/life.gif",
  fadedLife: "./media/assets/effects/fadedlife.gif",
  eternalLife: "./media/assets/effects/eternallife.gif",
};

// ✅ Par défaut : extraLife est dynamique (20% + INT%) via calculateExtraLifeResurrect()
const DEFAULT_HEAL_RATIO_BY_POOL = {
  fadedLife: balanceData.resurrection.fadedLifeRatio,
  eternalLife: balanceData.resurrection.eternalLifeRatio,
  extraLife: (entite) => {
    // Shared Intelligence curve, owner limit and native base.
    const { totalPercent } = calculateExtraLifeResurrect(entite);
    return totalPercent / 100;
  }
};

function resolveHealRatio({ entite, pool, healRatio, healRatioByPool }) {
  // 1) override ponctuel
  if (typeof healRatio === "number") return healRatio;

  const entry = healRatioByPool?.[pool];

  // 2) entrée dynamique
  if (typeof entry === "function") return entry(entite);

  // 3) entrée statique
  if (typeof entry === "number") {
    // si quelqu’un force un number pour extraLife, on respecte,
    // mais tu peux supprimer ce "if" si tu veux extraLife toujours dynamique.
    return entry;
  }

  // 4) fallback solide : si extraLife et pas défini, on calcule quand même
  if (pool === "extraLife") {
    const { totalPercent } = calculateExtraLifeResurrect(entite);
    return totalPercent / 100;
  }

  // 5) fallback final
  return DEFAULT_HEAL_RATIO_BY_POOL?.[pool] ?? 0;
}

export function attemptExtraLife(entite, {
  pool = "extraLife",
  destroyOnUse = false,

  healRatioByPool = DEFAULT_HEAL_RATIO_BY_POOL,
  healRatio,

  vfxByPool = DEFAULT_VFX_BY_POOL,
  vfxDuration = 1000
} = {}) {

  const lifeBefore = getLifePoolCurrent(entite?.stats?.[pool]);
  if (!consumeLifePool(entite, pool, { destroyOnUse })) return false;
  if (getLifePoolCurrent(entite?.stats?.[pool]) < lifeBefore) {
    recordEntityLifeUsed(entite, pool);
  }

  // ✅ ratio effectif (nombre ou fonction)
  const rawRatio = resolveHealRatio({ entite, pool, healRatio, healRatioByPool });

  // ✅ sécurités
  const maxHP = Number(entite?.stats?.HP?.max ?? 0) || 0;
  const ratio = Math.max(0, Math.min(1, Number(rawRatio) || 0));

  // Revive (au moins 1 HP si maxHP > 0)
  entite.stats.HP.current = maxHP > 0 ? Math.max(1, Math.ceil(maxHP * ratio)) : 0;
  saveEntityHPToStorage(entite);

  entite.isDEAD = false;
  entite.statut = ["alive"];
  // Si une vie a été obtenue après une mort finalisée, la prochaine mort doit
  // pouvoir être journalisée normalement.
  entite.hasDeathBeenLogged = false;
  entite.hasAlreadyDeadBeenLogged = false;
  updateEntityStatusInStorage(entite);

  // Synchroniser seulement APRÈS avoir restauré HP/isDEAD/statut.
  // Avant, syncEntityAuras voyait HP=0 et supprimait toutes les auras.
  syncEntityAuras(entite, "battle");
  syncEntityAuras(entite, "codex");

  // Log
  if (pool === "fadedLife") {
    const raw = entite.stats.fadedLife;
    const remain = Math.max(
      0,
      Number(typeof raw === "object" ? (raw?.current ?? 0) : (raw ?? 0)) || 0
    );
    console.log(`${entite.name} consomme une fadedLife (reste ${remain}) et revient avec ${entite.stats.HP.current} HP.`);
  } else if (pool === "eternalLife") {
    const cur = entite.stats?.eternalLife?.current ?? 0;
    const max = entite.stats?.eternalLife?.max ?? 0;
    console.log(`${entite.name} consomme une eternalLife (${cur}/${max}) et revient avec ${entite.stats.HP.current} HP.`);
  } else {
    const cur = entite.stats?.extraLife?.current ?? 0;
    const max = entite.stats?.extraLife?.max ?? 0;
    console.log(`${entite.name} consomme une extraLife (${cur}/${max}) et revient avec ${entite.stats.HP.current} HP.`);
  }

  // VFX auto selon pool + anti-cache (inline)
  const baseSrc =
    (vfxByPool && vfxByPool[pool]) ||
    (vfxByPool && vfxByPool.extraLife) ||
    DEFAULT_VFX_BY_POOL.extraLife;

  const cacheBuster = `nc=${clockNow()}_${Math.random().toString(16).slice(2)}`;
  const vfxSrcToUse = baseSrc + (baseSrc.includes("?") ? "&" : "?") + cacheBuster;

  let effectsContainer = document.getElementById(`effectsContainer_${entite.id}`);
  if (!effectsContainer) {
    const parent = document.getElementById(`DragSprite_${entite.id}`);
    if (parent) {
      effectsContainer = document.createElement("div");
      effectsContainer.id = `effectsContainer_${entite.id}`;
      effectsContainer.className = "effects-container";
      parent.appendChild(effectsContainer);
    }
  }

  if (effectsContainer) {
    const lifeVFX = document.createElement("img");
    lifeVFX.src = cachedResourceUrl(vfxSrcToUse);
    lifeVFX.className = `effect-vfx life ${pool}`;
    lifeVFX.alt = `${entite.name} ressuscite !`;
    effectsContainer.appendChild(lifeVFX);
    removeCombatVisualAfter(lifeVFX, vfxDuration);
  }

  // UI
  const armorCur = entite.stats?.armor?.current ?? 0;
  const armorMax = entite.stats?.armor?.max ?? 0;

  updateHealthBar(entite.stats.HP.current, entite.stats.HP.max, armorCur, armorMax, entite.id, entite.stats.HP.uncorruptedMax || 0);
  updateHPCounters(entite.id, entite.stats.HP.current, entite.stats.HP.max);
  updateBonusLifeCounters(entite);

  return true;
}

export function extraLifeConsumption(entite) {
  ensureExtraLifeRegen(entite, entite.stats?.extraLife);
  updateExtraLifeRegenOrders(entite);
  if (!consumeRechargeableLife(entite, 'extraLife')) return false;
  saveEntityextraLifeToStorage(entite);
  saveEntityExtraLifeRegenToStorage(entite);
  return true;
}

export function eternalLifeConsumption(entite) {
  ensureEternalLifeRegen(entite, entite.stats?.eternalLife);
  updateEternalLifeRegenOrders(entite);
  if (!consumeRechargeableLife(entite, 'eternalLife')) return false;
  saveEntityEternalLifeToStorage(entite);
  saveEntityEternalLifeRegenToStorage(entite);
  return true;
}

export function loadEntitiesStatus() {
    const selectedArmy = loadFromLocalStorage('selectedArmyA', []);
    const enemyArmy = loadFromLocalStorage('ArmyB', []);

    const allEntities = [...selectedArmy, ...enemyArmy];

    allEntities.forEach(entite => {
		 entite.isInvincible = false; // Sécurité : toute entité redevient vulnérable au chargement
        let spriteElement = document.getElementById(`sprite_${entite.id}`);
        let targetElement = getBattleEntityElement(entite);

        if (entite.statut.includes("dead")) {
            console.log(`💀 ${entite.name} était mort, application du statut.`);
            spriteElement?.classList.add('dead', 'hbox');
            spriteElement?.classList.remove('hb');
            targetElement?.classList.add('dead', 'hbox');
        } else {
            console.log(`✨ ${entite.name} était vivant, mise à jour.`);
            spriteElement?.classList.remove('dead', 'hbox');
            spriteElement?.classList.add('hb');
            targetElement?.classList.remove('dead', 'hbox');
        }
    });

    console.log(`✅ Statut des entités rechargé.`);
}
export function CreateDeadSprite(entite, { playDeathBlood = true } = {}) {
    return stabilizeDeadEntityVisual(entite, { playDeathBlood });
}

//TIMER ATTAQUE ACTIVE ATTAQUANT
export function delay(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}

// detection armure
function hasActiveArmor(target) {
  return !!(target?.stats?.armor && target.stats.armor.current > 0);
}

function applyMysticismBonusToSources(sources, attacker, currentAttack) {
    if (!currentAttack?.isLaunchedUnderMysticism) {
        return {
            sources,
            applied: false,
            bonusPercent: 0,
        };
    }

    const bonusPercent = calculateMysticismTotalDamageBonus(attacker);

    if (bonusPercent <= 0) {
        return {
            sources,
            applied: false,
            bonusPercent: 0,
        };
    }

    const bonusSources = {
        piercingDamage: Math.round((sources.piercingDamage || 0) * bonusPercent / 100),
        physical: Math.round((sources.physical || 0) * bonusPercent / 100),
        magical: Math.round((sources.magical || 0) * bonusPercent / 100),
        hybridalDamage: Math.round((sources.hybridalDamage || 0) * bonusPercent / 100),
    };

    return {
        sources: {
            piercingDamage: (sources.piercingDamage || 0) + bonusSources.piercingDamage,
            physical: (sources.physical || 0) + bonusSources.physical,
            magical: (sources.magical || 0) + bonusSources.magical,
            hybridalDamage: (sources.hybridalDamage || 0) + bonusSources.hybridalDamage,
        },
        applied: true,
        bonusPercent,
        bonusSources,
    };
}
// APPLYDAMAGES
//Éxécution → Armure → indestructibilité → Dégats Bruts + Résistances → Ésotérisme → Blood Fury → Dégâts appliqués sur HP → Astralité
export { normalizeEffectValues as normArr } from "./attackNature.js";

function combatDamageNature(attackDetail) {
  const derived = getAttackNatureRules(attackDetail).stat;
  if (derived !== 'neutral') return derived;
  return normArr(attackDetail?.attacknature).find(nature => [
    'physicalDamage', 'magicalDamage', 'transpiercingDamage', 'hybridalDamage',
    'physicalPiercingDamage', 'magicalPiercingDamage', 'hybridalPiercingDamage',
  ].includes(nature)) || derived;
}

function combatRangeFromFlags(flags) {
  return flags.isRange ? 'ranged' : 'melee';
}
// -------------------- FINAL LOG HELPERS --------------------
const snapSources = (s) => ({
  piercingDamage:      Math.round(s?.piercingDamage      || 0),
  physical:       Math.round(s?.physical       || 0),
  magical:        Math.round(s?.magical        || 0),
  hybridalDamage: Math.round(s?.hybridalDamage || 0),
});

const sumSources = (s) =>
  (s?.piercingDamage || 0) + (s?.physical || 0) + (s?.magical || 0) + (s?.hybridalDamage || 0);

function logFinalDamageResolution(ctx) {
  presentDamageResolution(ctx);
  recordDamageResolution(ctx);
}
// ---------------APPLY DAMAGE----------------------

// Statistics-only replay: use resolved modifiers, never roll or apply an effect again.
export function calculateDefensiveHpOutcome(attacker, target, input, modifiers = {}) {
  let sources = Object.fromEntries(['physical', 'magical', 'piercingDamage', 'hybridalDamage']
    .map(key => [key, Math.max(0, Number(input?.[key]) || 0)]));
  const precise = modifiers.periodicCarry != null;
  if (modifiers.resilience > 0) sources = calculateResilienceSources(sources, modifiers.resilience, modifiers.resilienceCarry, { precise }).sources;
  const reduced = calculateResistances(target, sources, attacker, { inert: modifiers.inert, precise });
  return calculateDefensiveHpTotal({
    physical: reduced.reducedPhysicalDamage, magical: reduced.reducedMagicalDamage,
    piercingDamage: reduced.reducedpiercingDamage, hybridalDamage: reduced.reducedHybridalDamage,
  }, modifiers);
}

export function estimateCancelledAttackHp(attacker, target, attack, input, {
  armorBefore = Number(target.stats?.armor?.current) || 0, executionDamage = 0,
} = {}) {
  const flags = getAttackResolutionFlags(attack);
  let sources = Object.fromEntries(['physical', 'magical', 'piercingDamage', 'hybridalDamage']
    .map(key => [key, Math.max(0, Math.floor(Number(input?.[key]) || 0))]));
  sources = applyMysticismBonusToSources(sources, attacker, attack).sources;
  if (attack.criticalRoll?.isCritical) {
    const plan = criticalNaturePlan(getAttackNatureRules(attack), sumSources(sources), attack.criticalRoll.bonus, sources);
    sources = Object.fromEntries(DAMAGE_SOURCE_KEYS.map(key => [key, sources[key] + plan.immediate[key]]));
  }
  const rangeReduction = flags.applyRangeRatio ? Math.max(0, calculateRangeRatio(attacker, attack)) : 0;
  const impact = calculateImpactDefenseInput(sources, flags, armorBefore, executionDamage, rangeReduction);
  sources = impact.sources;
  const invisible = target.flags?.occultismInvisible || target.isInvisible || target.invisible;
  const damage = calculateDefensiveHpOutcome(attacker, target, sources, {
    inert: getAttackNatureRules(attack).isInert,
    resilience: normArr(attack.type).includes('alteration') ? calculateResilienceAlterationTotalBonus(target) : 0,
    occultismFragility: invisible ? calculateOccultismShadowFragilityPercent(target) : 0,
    indestructibility: armorBefore - impact.absorbed <= 0 ? caluclateIndestructibilityReductionTotal(target) : 0,
  });
  return Math.min(Math.max(0, Number(target.stats?.HP?.current) || 0), damage);
}

export function applyDamage(...args) {
  try {
    return withSleepImpact(args[0], () => resolveDamage(...args));
  } finally {
    if (args[0]?.stats?.HP) window.dispatchEvent(new CustomEvent('entityCombatInteraction', {
      detail: { entity: args[0], kind: 'received-action' },
    }));
  }
}

function applyAttackLifeSteal(attacker, target, amount, attack, plan, flags) {
  if (!(amount > 0)) return 0;
  const before = attacker.stats?.HP?.current || 0;
  if ((flags.canBloodThirsty || attack.combatFunction === 'Support') && !attacker.isDEAD) {
    LifestealBloodFury(attacker, target, amount,
      calculateBloodThirstyPercent(attacker) + (plan?.lifesteal || attack.criticalLifesteal || 0), combatRangeFromFlags(flags), attack.isBalancedNoAggro);
  }
  // Only the direct master receives the invocation's contribution. Healing here
  // writes HP directly and cannot trigger another life-steal event.
  if (attacker.casterId != null && attack.combatFunction !== 'Support') {
    const master = entites.find(entity => String(entity.id) === String(attacker.casterId));
    if (master && master !== attacker) LifestealBloodFury(master, target, amount,
      calculateBloodThirstyPercent(master), combatRangeFromFlags(flags), attack.isBalancedNoAggro);
  }
  return Math.max(0, (attacker.stats?.HP?.current || 0) - before);
}

function resolveDamage(
  target,
  totalDamage,
  attacker,
  currentAttack,
  totalDamageSources = {},
  selfEffects = [],
  attackType = []
) {
  if (target.isInvincible) {
    console.log(`⛔ ${target.name} est invincible, aucun effet (dégât, soin, effet) appliqué.`);
    return;
  }

  const attackTypes = normArr(currentAttack?.type);

  if (attackTypes.includes("alteration")) {
    console.log(
      `☠️ [ALTÉRATION] ${attacker.name} inflige une altération (${currentAttack.dotname || currentAttack.attacknature || "inconnu"}) à ${target.name}`
    );
  }

  let attackDetail;
  let popupContent = currentAttack?.popup || "";
  let popupType = "";

  if (typeof currentAttack === "string") {
    attackDetail = resolveAttackDefinitionForEntity(attacker, currentAttack, attackDetails);
  } else {
    attackDetail = currentAttack?.launchContextId || attackTypes.includes('alteration') ? currentAttack
      : resolveAttackDefinitionForEntity(attacker, currentAttack, attackDetails) || currentAttack || {};
  }

  // The return targets the caster. A corpse or ground spell contributes only
  // its scaled power, never its original effect, critical or life steal.
  const cancelledIndirect = attackDetail?.isBrokenSpell
    && (normArr(attackDetail.deadTarget).includes('yes') || getSummonKind(attackDetail) !== null);
  if (cancelledIndirect) attackDetail = { ...attackDetail, deadTarget: [], effets: [] };
  const flags = getAttackResolutionFlags(attackDetail);
  if (flags.isSelfTarget && attacker.id !== target.id) return;
  if (getAttackNatureRules(attackDetail).isInert) attacker = createAttackStatView(attacker, attackDetail);

  const isSupport = attackDetail?.combatFunction === 'Support';
  const isOffensive = attackDetail?.combatFunction === 'Attaquant';

  if (isSupport) {
    if (!target.isDEAD) {
      // Resource grants are evaluated from the launch snapshot. They do not
      // restore HP, trigger life steal or generate healing statistics.
      if (flags.effectOnly && attackDetail.effets?.includes('armorGrant')) {
        if (attackDetail.isBrokenSpell) return { hit: false };
        const applyGrant = () => {
          for (const name of attackDetail.effets) applyEffect(target, name, attacker, attackDetail);
        };
        if (!deferCombatEffect(applyGrant)) applyGrant();
        return { hit: true, critical: false, healedHP: 0 };
      }
      const nature = getAttackNatureRules(attackDetail);
      const supplied = currentAttack?.forceDamageSources || totalDamageSources;
      let sources = DAMAGE_SOURCE_KEYS.some(key => Number(supplied?.[key]) > 0)
        ? Object.fromEntries(DAMAGE_SOURCE_KEYS.map(key => [key, Math.max(0, Number(supplied[key]) || 0)]))
        : splitDamageByNature(nature, totalDamage);
      const periodic = attackDetail.criticalBurn === true;
      if (!periodic) sources = applyMysticismBonusToSources(sources, attacker, currentAttack).sources;
      const rawHealing = sumSources(sources);
      const critical = attackDetail.isBrokenSpell || !flags.canCrit || rawHealing <= 0 ? { isCritical: false }
        : currentAttack?.criticalRoll || rollAttackCritical(attacker, target, attackDetail, flags);
      // An invoked consumable already carries the full supplement in its power.
      const plan = critical.isCritical && !attackDetail.summonCritical
        ? criticalNaturePlan(nature, rawHealing, critical.bonus, sources) : null;
      if (plan) attackDetail = { ...attackDetail, criticalProperties: plan };
      const criticalEffects = plan ? prepareCriticalImpact(target, attacker, attackDetail, plan) : null;
      const incoming = Object.fromEntries(DAMAGE_SOURCE_KEYS.map(key => [key, sources[key] + (plan?.immediate[key] || 0)]));
      const adjusted = calculateImpactDefenseInput(incoming, flags, 0, 0,
        periodic ? 0 : calculateRangeRatio(attacker, attackDetail)).sources;
      if (adjusted.piercingDamage > 0) adjusted.piercingDamage *= piercingResistanceMultiplier(
        getSafe(target, 'physicalResistance', 0), getSafe(target, 'magicalResistance', 0));
      // Fractional periodic contributions keep their carry across pause/reload.
      const carry = periodic ? (attackDetail.alterationRounding ||= {}) : null;
      const pending = sumSources(adjusted) + (carry?.healing || 0);
      const amount = periodic ? Math.floor(pending + 1e-9) : Math.round(pending);
      if (carry) carry.healing = pending - amount;
      const outcome = { hit: true, critical: critical.isCritical, healedHP: 0 };
      const applyHealing = () => {
        const blessing = plan?.corruption > 0 ? benedictionPrismatique(target, plan.corruption) : 0;
        const hpMax = target.stats.HP.max;
        const healing = calculateHpHealing(target.stats.HP.current, hpMax, amount + blessing);
        const { healedHP } = healing;
        applySupportHealing(attacker, target, healing, combatRangeFromFlags(flags), attackDetail);
        presentSupportHealing(attacker, target, healedHP, critical.isCritical, nature.stat);
        if (healedHP > 0) updateScoreDisplay(updateScore(attacker, healedHP));
        if (attackDetail.effets) attackDetail.effets.forEach((e) => applyEffect(target, e, attacker, attackDetail));
        applyAttackNatureEffect(target, attacker, attackDetail);
        if (!cancelledIndirect) applyAttackLifeSteal(attacker, target, healedHP, attackDetail, plan, flags);
        if (criticalEffects) applyCriticalNatureEffects(target, attacker, attackDetail, criticalEffects, healedHP, hpMax);
        if (periodic && attackDetail.spectralBurn && healedHP > 0) enphasage(target, healedHP / hpMax * 100);
        outcome.healedHP = healedHP;
      };
      if (!deferCombatEffect(applyHealing)) applyHealing();
      return outcome;
    }
    return;
  }

  if (!isOffensive || target.isDEAD) {
    console.error("❌ Erreur : Cible invalide ou morte.");
    return;
  }

if (blocksAstralSpell(target, attackDetail)) {
  EffectMessage(target, 'Raté !');
  recordEntityCombatProc(target, 'astralBodyAvoidance');
  battleLogs('attack_missed', { attacker, target, attack: attackDetail, reason: 'Corps astral' });
  return { hit: false, astralBody: true };
}

const isBrokenMagicAttack =
  Boolean(attackDetail?.isBrokenSpell || currentAttack?.isBrokenSpell) &&
  (
    normArr(attackDetail?.attacknature).includes("magicalDamage") ||
    Number(totalDamageSources?.magical || 0) > 0
  );

presentVitalImpact(target, { broken: isBrokenMagicAttack, armored: hasActiveArmor(target) });

  attacker.totalDamage = Number(attacker.totalDamage) || 0;
if (!attacker.totalAggroDamage) attacker.totalAggroDamage = 0;

  const hpBefore = target.stats.HP.current;
  const armorBeforeGlobal = target.stats?.armor?.current || 0;

  let totalExecutionDamage = 0;

  const attackRangeArr = flags.ranges;
  const isMelee = flags.isMelee;
  const isRanged = flags.isRange;

  const finalLog = {
	  attackerFull: attacker,
		targetFull: target,
attackModifiers: {
  critical: false,
  execution: false,
  bloodCrazy: false,
  mysticism: false,
  esoterism: false,
  occultismFragility: false,
  armorAbsorbed: 0,
  armorBypass: false,
  indestructible: false,
  astrality: false,
  lifesteal: 0
},
    attacker: { id: attacker?.id, name: attacker?.name },
    target: { id: target?.id, name: target?.name },

attack: {
  functionName: attackDetail?.functionName || (typeof currentAttack === "string" ? currentAttack : undefined),
  nature: attackDetail?.attacknature,
  types: attackTypes,
  label: currentAttack?.dotname || currentAttack?.name || attackDetail?.dotname || attackDetail?.name || "",
  range: attackRangeArr,
  isMelee,
  isRanged,
  logVariant: currentAttack?.logVariant || "normal",
  ambidextryHitIndex: currentAttack?.ambidextryHitIndex || null,
},

    input: {
      totalDamageArg: totalDamage,
      hpBefore,
      hpMax: target?.stats?.HP?.max,
      armorBefore: armorBeforeGlobal,
      armorMax: target?.stats?.armor?.max || 0,
    },

    execution: { attempted: false },
    armor: { attempted: false },
    armorGate: { attempted: false },
    indestructible: { attempted: false },

sources: {
  base: null,
  afterMysticism: null,
  afterExecutionBonus: null,
  afterArmorGate: null,
  afterRangeRatio: null,
  afterResilience: null,
  afterResistances: null,
  afterEsoterism: null,
afterOccultismFragility: null,
},

    rangeRatio: { attempted: !!isRanged, applied: false },
    resilience: { attempted: attackTypes.includes("alteration"), applied: false },

    resistances: {},
    esoterism: { attempted: false, applied: false },
	occultismFragility: { attempted: false, applied: false },
	critical: { attempted: false },

    out: {
      pipelineOut: 0,
      indReducPercent: 0,
      afterInd: 0,
      finalDamage: 0,
      hpLoss: 0,
      astralityTriggered: false,
    },

    totals: {},
    hp: {},

    popupType: null,
    popupContent,
    effectsApplied: [],
    selfEffects: normArr(selfEffects),
  };
const hasBloodCrazy = getSafe(attacker, 'bloodFury', 0) > 0 && Boolean(attacker.flags?.bloodCrazyNextExecution);
if (!hasBloodCrazy && attacker.flags?.bloodCrazyNextExecution) consumeBloodCrazy(attacker);

finalLog.execution.bloodCrazy = hasBloodCrazy;

if (hasBloodCrazy) {
  finalLog.attackModifiers.bloodCrazy = true;
  finalLog.attackModifiers.bloodCrazyConsumed = true;
}

if (flags.canBloodFuryExec) {
  finalLog.execution.attempted = true;

  const bloodFuryExecChanceBonus = calculateBloodFuryTargetThreshold(attacker);
  const hpPercent = (target.stats.HP.current / target.stats.HP.max) * 100;

  finalLog.execution.targetHpPercent = Number(hpPercent.toFixed(1));
  finalLog.execution.thresholdPercent = bloodFuryExecChanceBonus;

  const canTryByHp = hpPercent <= bloodFuryExecChanceBonus;
  const canTryByBloodCrazy = hasBloodCrazy;

  if (canTryByHp || canTryByBloodCrazy) {
    totalExecutionDamage = attemptBloodFuryExec(attacker, target, {
      ignoreHpThreshold: canTryByBloodCrazy
    });

    finalLog.execution.triggered = totalExecutionDamage > 0;
    finalLog.execution.damage = totalExecutionDamage || 0;

    if (hasBloodCrazy) {
      if (totalExecutionDamage > 0) {
        finalLog.attackModifiers.bloodCrazySuccess = true;
        recordEntityCombatProc(attacker, 'bloodCrazy');
      } else {
        finalLog.attackModifiers.bloodCrazyFail = true;
        finalLog.attackModifiers.bloodCrazyFailReason = "proc_failed";
      }
    }
  } else {
    finalLog.execution.triggered = false;
    finalLog.execution.damage = 0;
  }
} else {
  finalLog.execution.attempted = hasBloodCrazy;
  finalLog.execution.triggered = false;
  finalLog.execution.damage = 0;
  finalLog.execution.skippedByAttackRules = true;

  if (hasBloodCrazy) {
    finalLog.attackModifiers.bloodCrazyFail = true;
    finalLog.attackModifiers.bloodCrazyFailReason = "incompatible_attack";
  }
}

if (hasBloodCrazy) {
  consumeBloodCrazy(attacker);
}
  const supplied = currentAttack?.forceDamageSources || totalDamageSources;
  // A resolved flight can explicitly carry zero. Recalculating here would
  // manufacture a second impact from the attacker's powers (e.g. resonance).
  let normalSources = currentAttack?.forceDamageSources || DAMAGE_SOURCE_KEYS.some(key => Number(supplied?.[key]) > 0)
    ? Object.fromEntries(DAMAGE_SOURCE_KEYS.map(key => [key, Math.max(0, Number(supplied[key]) || 0)]))
    : attemptAttackerDamages(attacker, attackDetail).totalDamageSources;
  const mysticismBonusResult = applyMysticismBonusToSources(normalSources, attacker, currentAttack);
  normalSources = mysticismBonusResult.sources;
  const rawImpact = sumSources(normalSources);
  const canCrit = !cancelledIndirect && flags.canCrit && rawImpact > 0;
  const critRoll = canCrit ? currentAttack?.criticalRoll || rollAttackCritical(attacker, target, attackDetail, flags)
    : { isCritical: false, bonus: 0 };
  const criticalPlan = critRoll.isCritical
    ? criticalNaturePlan(getAttackNatureRules(attackDetail), rawImpact, critRoll.bonus, normalSources) : null;
  const incomingArmorSources = Object.fromEntries(DAMAGE_SOURCE_KEYS.map(key =>
    [key, (normalSources[key] || 0) + (criticalPlan?.immediate[key] || 0)]));
  totalDamage = sumSources(incomingArmorSources);
  if (critRoll.isCritical) {
    popupType = 'critical';
    finalLog.attackModifiers.critical = true;
    attackDetail = { ...attackDetail, criticalProperties: criticalPlan,
      effets: [...new Set([...(attackDetail.effets || []), 'criticalHit'])] };
    if (critRoll.reduction > 0) recordEntityCombatProc(target, 'resilienceCrit');
  }
  finalLog.critical = { attempted: canCrit, isCritical: critRoll.isCritical,
    chance: critRoll.critTotalChance, bonusPercent: critRoll.bonus, rawBonusPercent: critRoll.critDamageBonus,
    before: rawImpact, afterCrit: totalDamage, properties: criticalPlan };
  // Capture adjacency before damage/death can release the victim's footprint.
  const criticalEffects = criticalPlan ? prepareCriticalImpact(target, attacker, attackDetail, criticalPlan) : null;

  const purePiercingArmorBypass = calculateArmorBypass(incomingArmorSources, flags);
  let remainingDamage = Math.max(0, totalDamage - purePiercingArmorBypass);

  if (purePiercingArmorBypass > 0) {
	  finalLog.attackModifiers.armorBypass = true;
    console.log(
      `🗡️ TRANSPERÇANTE : ${purePiercingArmorBypass} dégâts piercing traversent l'armor gate.`
    );

    finalLog.armorGate.bypass = {
      enabled: true,
      type: "purePiercing",
      amount: purePiercingArmorBypass,
    };
  }

  let absorbedByArmor = 0;

  if (target.stats?.armor && target.stats.armor.current > 0) {
    finalLog.armor.attempted = true;

    const armorBefore = Number(target.stats.armor.current) || 0;
    const armorConsumption = applyArmorDamage(target, remainingDamage);
    absorbedByArmor = armorConsumption.absorbed;
    remainingDamage = armorConsumption.remainingDamage;

    finalLog.armor.armorBefore = armorBefore;
    finalLog.armor.armorAfter = target.stats.armor?.current || 0;
    finalLog.armor.absorbedByArmor = absorbedByArmor;
    finalLog.armor.remainingAfterArmorStep = remainingDamage;
    finalLog.armor.layers = armorConsumption.layers;
    finalLog.armor.stuffDamage = armorConsumption.stuffDamage;
    finalLog.attackModifiers.armorAbsorbed = absorbedByArmor;
    console.log(
      `🛡️ ${target.name} perd ${absorbedByArmor} points d'armure (${target.stats.armor?.current || 0}/${target.stats.armor?.max || 0}).`
    );

    presentEntityVitals(target);
  } else {
    finalLog.armor.attempted = false;
    finalLog.armor.absorbedByArmor = 0;
    finalLog.armor.remainingAfterArmorStep = remainingDamage;
  }

  if ((target.stats.armor?.current || 0) <= 0) {
    const isIndestructible = attemptIndestructibility(attacker, target);
    if (isIndestructible) {
		finalLog.attackModifiers.indestructible = true;
      recordEntityCombatProc(target, 'indestructible');
      recordEntityDefenseHp(target, { indestructible: estimateCancelledAttackHp(attacker, target,
        { ...attackDetail, isLaunchedUnderMysticism: false, criticalRoll: null }, incomingArmorSources, { armorBefore: armorBeforeGlobal, executionDamage: totalExecutionDamage }) });
      finalLog.indestructible.attempted = true;
      finalLog.indestructible.triggered = true;
      finalLog.indestructible.note = "Dégâts annulés (altérations/effets appliqués).";

      console.log(`🧱 ${target.name} ignore les dégâts restants (indestructible).`);

      if (attackDetail.effets) {
        attackDetail.effets.forEach((effectName) => applyEffect(target, effectName, attacker, attackDetail, null, rawImpact));
      }

      presentEntityVitals(target);

      finalLog.effectsApplied = [...(attackDetail.effets || [])];
      finalLog.popupType = popupType || "";
      finalLog.totals = {
        totalDamageArg: totalDamage,
        remainingAfterArmorStep: remainingDamage,
        note: "Indestructible(proc): aucun dégât HP appliqué.",
      };
      finalLog.hp = {
        hpBefore,
        hpAfter: target.stats.HP.current,
        hpMax: target.stats.HP.max,
        delta: 0,
      };

      const armorDamageApplied = Math.max(0, Math.round(armorBeforeGlobal - (Number(target.stats?.armor?.current) || 0)));
      recordEntityDamageReceived(target, 0, armorDamageApplied);
      if (armorDamageApplied > 0 && String(attacker.id) !== String(target.id)) {
        attacker.totalDamage += armorDamageApplied;
        recordEntityDamageDetails(attacker, combatDamageNature(attackDetail), {
          summonOrigin: attackDetail.summonStatsOrigin,
          armorDamage: armorDamageApplied,
          armorSources: incomingArmorSources,
          critical: critRoll.isCritical,
          criticalBonusDamage: criticalPlan ? Math.max(0, armorDamageApplied - Math.min(armorBeforeGlobal,
            sumSources(normalSources) - calculateArmorBypass(normalSources, flags))) : 0,
          range: combatRangeFromFlags(flags),
          ambidextry: attackDetail.ambidextryHitIndex === 2,
          hypercognition: attackDetail.essenceSlots?.some(slot => slot.active !== false && slot.color === 'blue' && slot.hyperco) === true,
        });
        updateTotalDamageCounter(`TotalDamages_${attacker.id}`, attacker.totalDamage);
      }
      if (armorDamageApplied > 0) {
        presentDamageOutcome(target, { hpDamage: 0, armorDamage: armorDamageApplied,
          effects: attackDetail.effets, content: popupContent, popupType, nature: getAttackNatureRules(attackDetail).stat });
      }

      const logImpact = () => logFinalDamageResolution(finalLog);
  if (!deferCombatEffect(logImpact)) logImpact();
      applyAttackNatureEffect(target, attacker, attackDetail);
      if (criticalEffects) applyCriticalNatureEffects(target, attacker, attackDetail, criticalEffects, 0, finalLog.input.hpMax);
      // A fully cancelled hit earns impact mastery only; prior armor damage still counts as a critical hit.
      return { hit: true, critical: critRoll.isCritical && armorDamageApplied > 0 };
    }
  }

  let sources = { ...incomingArmorSources };
  let rawTotal = sumSources(sources);
  finalLog.sources.base = { ...normalSources };
  finalLog.sources.afterMysticism = { ...normalSources };
  finalLog.totals.rawTotalBase = sumSources(normalSources);
  finalLog.totals.rawTotalAfterMysticism = sumSources(normalSources);
  finalLog.mysticism = { applied: mysticismBonusResult.applied, bonusPercent: mysticismBonusResult.bonusPercent };
  finalLog.attackModifiers.mysticism = mysticismBonusResult.applied;

if (totalExecutionDamage > 0) {
  finalLog.attackModifiers.execution = true;

  sources.physical = (sources.physical || 0) + totalExecutionDamage;

  // IMPORTANT : sinon l'armorGate ratio écrase le bonus
  remainingDamage += totalExecutionDamage;

  rawTotal =
    (sources.piercingDamage || 0) +
    (sources.physical || 0) +
    (sources.magical || 0) +
    (sources.hybridalDamage || 0);

  finalLog.sources.afterExecutionBonus = snapSources(sources);
  finalLog.totals.remainingDamageAfterExecutionBonus = remainingDamage;
} else {
    finalLog.sources.afterExecutionBonus = snapSources(sources);
  }

  const gated = calculateArmorGate(sources, rawTotal, remainingDamage, purePiercingArmorBypass);
  if (purePiercingArmorBypass > 0) {
    finalLog.armorGate.beforeBypassExtraction = snapSources(gated.beforeBypassExtraction);
    console.log(`🗡️ TRANSPERÇANTE : extraction avant armor gate (${purePiercingArmorBypass})`);
  }
  finalLog.armorGate.attempted = true;
  if (gated.attempted) {
    finalLog.armorGate.ratio = gated.ratio;
    finalLog.armorGate.before = snapSources(gated.before);
    finalLog.armorGate.after = snapSources(gated.after);
  }
  sources = gated.sources;
  rawTotal = gated.rawTotal;
  if (purePiercingArmorBypass > 0) finalLog.armorGate.afterBypassReinject = snapSources(sources);
  finalLog.sources.afterArmorGate = snapSources(sources);
  finalLog.totals.rawTotalAfterArmorGate = rawTotal;

  if (flags.applyRangeRatio) {
    const rr = calculateRangeRatio(attacker, attackDetail);

    finalLog.rangeRatio.rrPercent = rr;

    if (rr > 0) {
      const factor = 1 - rr / 100;

      finalLog.rangeRatio.applied = true;
      finalLog.rangeRatio.factor = factor;
      finalLog.rangeRatio.before = snapSources(sources);

      if (flags.applyRangeRatioToPiercing) {
        sources.piercingDamage = Math.round((sources.piercingDamage || 0) * factor);
      }

      if (flags.applyRangeRatioToPhysical) {
        sources.physical = Math.round((sources.physical || 0) * factor);
      }

      if (flags.applyRangeRatioToHybridPhysicalHalf) {
        const beforeHybrid = sources.hybridalDamage || 0;

        if (beforeHybrid > 0) {
          const physHalf = beforeHybrid / 2;
          const magHalf = beforeHybrid - physHalf;
          const physHalfReduced = Math.round(physHalf * factor);
          // Keep the surviving parts separate: recombining them would make the
          // resistance stage split the reduced total 50/50 and also penalize magic.
          sources.physical = (sources.physical || 0) + physHalfReduced;
          sources.magical = (sources.magical || 0) + magHalf;
          sources.hybridalDamage = 0;
        }
      }

      rawTotal =
        (sources.piercingDamage || 0) +
        (sources.physical || 0) +
        (sources.magical || 0) +
        (sources.hybridalDamage || 0);

      finalLog.rangeRatio.after = snapSources(sources);
      finalLog.sources.afterRangeRatio = snapSources(sources);
      finalLog.totals.rawTotalAfterRangeRatio = rawTotal;
    } else {
      finalLog.sources.afterRangeRatio = snapSources(sources);
      finalLog.rangeRatio.applied = false;
    }
  } else {
    finalLog.sources.afterRangeRatio = snapSources(sources);
  }

  const defenseInput = { ...sources };
  // Each DoT owns its rounding state, including each contributor to a shared
  // fire. Keep fractions through all defenses until the integer HP change.
  const periodic = attackDetail.criticalRounding || attackDetail.impactBurnRounding || attackDetail.alterationRounding;
  const precise = Boolean(periodic);
  if (attackTypes.includes("alteration")) {
    const resAttempt = attemptResilience(attacker, target, attackDetail) || {};
    const { enabled, percent } = resAttempt;

    finalLog.resilience.enabled = !!enabled;
    finalLog.resilience.percent = percent || 0;

    if (enabled && percent > 0) {
      recordEntityCombatProc(target, 'resilience');
      const carry = attackDetail.alterationRounding;
      finalLog.resilience.carryBefore = carry ? { ...carry } : undefined;
      const beforeResilience = { ...sources };
      const resilience = calculateResilienceSources(beforeResilience, percent, carry, { precise });
      const factor = resilience.factor;
      sources = resilience.sources;
      if (carry) Object.assign(carry, resilience.carry);

      rawTotal =
        (sources.piercingDamage || 0) +
        (sources.physical || 0) +
        (sources.magical || 0) +
        (sources.hybridalDamage || 0);

      finalLog.resilience.applied = true;
      finalLog.resilience.factor = factor;
      finalLog.resilience.before = snapSources(beforeResilience);
      finalLog.resilience.after = snapSources(sources);
      finalLog.sources.afterResilience = snapSources(sources);
      finalLog.totals.rawTotalAfterResilience = rawTotal;
    } else {
      finalLog.resilience.applied = false;
      finalLog.sources.afterResilience = snapSources(sources);
    }
  } else {
    finalLog.sources.afterResilience = snapSources(sources);
  }

  const {
    reducedpiercingDamage,
    reducedPhysicalDamage,
    reducedMagicalDamage,
    reducedHybridalDamage,
    details: resistanceDetails,
  } = calculateResistances(target, sources, attacker, { inert: getAttackNatureRules(attackDetail).isInert, precise });
  if (String(attacker.id) !== String(target.id)) recordInertResistance(attacker, resistanceDetails.inert);

  let hybridPhysicalShare = Math.max(0, Math.min(1,
    Number(balanceData.resistance.hybrid.splitRatio) || 0.5));
  if (Number(sources.hybridalDamage) > 0) {
    const hybridParts = calculateResistances(target, {
      physical: sources.hybridalDamage * hybridPhysicalShare,
      magical: sources.hybridalDamage * (1 - hybridPhysicalShare),
    }, attacker);
    const hybridTotal = hybridParts.reducedPhysicalDamage + hybridParts.reducedMagicalDamage;
    if (hybridTotal > 0) hybridPhysicalShare = hybridParts.reducedPhysicalDamage / hybridTotal;
  }

  let totalDamageSourcesReduced = {
    piercingDamage: reducedpiercingDamage,
    physical: reducedPhysicalDamage,
    magical: reducedMagicalDamage,
    hybridalDamage: reducedHybridalDamage,
  };

  let totalReducedDamage =
    (reducedpiercingDamage || 0) +
    (reducedPhysicalDamage || 0) +
    (reducedMagicalDamage || 0) +
    (reducedHybridalDamage || 0);

  finalLog.resistances.before = snapSources(sources);
  finalLog.resistances.after = {
    piercingDamage: reducedpiercingDamage || 0,
    physical: reducedPhysicalDamage || 0,
    magical: reducedMagicalDamage || 0,
    hybridalDamage: reducedHybridalDamage || 0,
  };
  finalLog.sources.afterResistances = { ...finalLog.resistances.after };
  finalLog.totals.totalAfterResistances = totalReducedDamage;

  const hasMagicalPart =
    (totalDamageSourcesReduced.magical || 0) > 0 ||
    (totalDamageSourcesReduced.hybridalDamage || 0) > 0;

  const hasPiercingPart = (totalDamageSourcesReduced.piercingDamage || 0) > 0;
  if (target.stats?.esoterism && (hasMagicalPart || hasPiercingPart)) {
    const protection = resolveEsoterismProtection(attacker, target, { magical: hasMagicalPart, piercing: hasPiercingPart });
    finalLog.esoterism = { ...finalLog.esoterism, attempted: protection.attempted, success: protection.success,
      applied: protection.success, reductionPercent: protection.magicalReduction, piercingReductionPercent: protection.piercingReduction,
      before: { ...totalDamageSourcesReduced } };
    if (protection.success) {
      finalLog.attackModifiers.esoterism = true;
      recordEntityCombatProc(target, 'esoterism');
      totalDamageSourcesReduced = calculateEsoterismSources(totalDamageSourcesReduced, protection.magicalReduction, protection.piercingReduction);
      totalReducedDamage = (totalDamageSourcesReduced.piercingDamage || 0) + (totalDamageSourcesReduced.physical || 0)
        + (totalDamageSourcesReduced.magical || 0) + (totalDamageSourcesReduced.hybridalDamage || 0);
    }
    finalLog.esoterism.after = { ...totalDamageSourcesReduced };
  } else {
    finalLog.esoterism.attempted = false;
  }
  
  finalLog.sources.afterEsoterism = { ...totalDamageSourcesReduced };
  finalLog.totals.totalAfterEsoterism = totalReducedDamage;

  const targetIsOccultismInvisible =
    Boolean(target.flags?.occultismInvisible) ||
    Boolean(target.isInvisible) ||
    Boolean(target.invisible);

  const occultismFragilityPercent = targetIsOccultismInvisible
    ? Number(calculateOccultismShadowFragilityPercent(target)) || 0
    : 0;

  if (targetIsOccultismInvisible && occultismFragilityPercent > 0) {
	  finalLog.attackModifiers.occultismFragility = true;
    recordEntityCombatProc(target, 'occultismFragility');
    const multiplier = 1 + occultismFragilityPercent / 100;
    const beforeOccultismFragility = { ...totalDamageSourcesReduced };
    const beforeOccultismFragilityTotal = totalReducedDamage;

    totalDamageSourcesReduced = calculateFragilitySources(totalDamageSourcesReduced, occultismFragilityPercent);

    totalReducedDamage =
      (totalDamageSourcesReduced.piercingDamage || 0) +
      (totalDamageSourcesReduced.physical || 0) +
      (totalDamageSourcesReduced.magical || 0) +
      (totalDamageSourcesReduced.hybridalDamage || 0);

    finalLog.occultismFragility.attempted = true;
    finalLog.occultismFragility.applied = true;
    finalLog.occultismFragility.percent = occultismFragilityPercent;
    finalLog.occultismFragility.multiplier = multiplier;
    finalLog.occultismFragility.before = beforeOccultismFragility;
    finalLog.occultismFragility.after = { ...totalDamageSourcesReduced };
    finalLog.occultismFragility.beforeTotal = beforeOccultismFragilityTotal;
    finalLog.occultismFragility.afterTotal = totalReducedDamage;

    finalLog.sources.afterOccultismFragility = { ...totalDamageSourcesReduced };
    finalLog.totals.totalAfterOccultismFragility = totalReducedDamage;

    console.log(
      `🌑 Fragilité des ombres : ${target.name} est invisible → dégâts reçus +${occultismFragilityPercent}% (${beforeOccultismFragilityTotal} → ${totalReducedDamage}).`
    );
	EffectMessage(target, "Fragilité !");
  } else {
    finalLog.occultismFragility.attempted = targetIsOccultismInvisible;
    finalLog.occultismFragility.applied = false;
    finalLog.occultismFragility.percent = occultismFragilityPercent;
    finalLog.sources.afterOccultismFragility = { ...totalDamageSourcesReduced };
  }
  const indReduc =
    (target.stats?.armor?.current || 0) <= 0
      ? (Number(caluclateIndestructibilityReductionTotal(target)) || 0)
      : 0;

  const retained = Math.max(0, 1 - indReduc / 100);
  const periodicCarry = periodic ? periodic.hp || 0 : undefined;
  const exactHpDamage = totalReducedDamage * retained + (periodicCarry || 0);
  const hpChange = calculateHpDamage(hpBefore, periodic ? exactHpDamage : totalReducedDamage, periodic ? 0 : indReduc);
  if (periodic) periodic.hp = exactHpDamage - hpChange.finalDamage;
  const { pipelineOut, afterInd, finalDamage: finalDamagePreAstrality } = hpChange;
  applyHpChange(target, hpChange);

  let astralityTriggered = false;
  if (target.stats.HP.current <= 0 && attemptAstrality(attacker, target)) {
    applyHpChange(target, { hpAfter: 1 });
    startAstralReturn(target);
    target.flags = target.flags || {};
    target.flags.astralityLastStand = true;
    astralityTriggered = true;
    recordEntityCombatProc(target, 'astrality');
    try {
      typeof EffectMessage === "function" && EffectMessage(target, "Survie fatale !");
    } catch {}
  }

  const hpAfter = target.stats.HP.current;
  wakeFromDamage(target, hpBefore, Math.max(0, hpBefore - hpAfter));
  const { hpLoss } = finalizeHpDamage(hpChange, hpAfter);
  const damageApplied = hpLoss;
  const defenseModifiers = {
    inert: getAttackNatureRules(attackDetail).isInert,
    resilience: finalLog.resilience.applied ? finalLog.resilience.percent : 0,
    resilienceCarry: finalLog.resilience.carryBefore,
    periodicCarry,
    esoterism: finalLog.esoterism.applied ? finalLog.esoterism.reductionPercent : 0,
    esoterismPiercing: finalLog.esoterism.applied ? finalLog.esoterism.piercingReductionPercent : 0,
    occultismFragility: finalLog.occultismFragility.applied ? finalLog.occultismFragility.percent : 0,
    critical: false,
    resilienceCrit: 0,
    indestructibility: indReduc,
  };
  const defenseContributions = {};
  const hpCap = astralityTriggered ? Math.max(0, hpBefore - 1) : hpBefore;
  for (const key of ['resilience', 'esoterism', 'resilienceCrit', 'indestructibility', 'occultismFragility']) {
    if (!(defenseModifiers[key] > 0) && !(key === 'esoterism' && defenseModifiers.esoterismPiercing > 0)) continue;
    const without = Math.min(hpCap, calculateDefensiveHpOutcome(attacker, target,
      defenseInput, { ...defenseModifiers, [key]: 0, ...(key === 'esoterism' ? { esoterismPiercing: 0 } : {}) }));
    defenseContributions[key] = Math.max(0, key === 'occultismFragility' ? damageApplied - without : without - damageApplied);
  }
  if (astralityTriggered) defenseContributions.astrality = Math.max(0, finalDamagePreAstrality - 1);
  if (criticalPlan && critRoll.reduction > 0) {
    const unreduced = criticalNaturePlan(getAttackNatureRules(attackDetail), sumSources(normalSources), critRoll.critDamageBonus, normalSources);
    const input = Object.fromEntries(DAMAGE_SOURCE_KEYS.map(key => [key, (normalSources[key] || 0) + unreduced.immediate[key]]));
    const without = calculateImpactDefenseInput(input, flags, armorBeforeGlobal, totalExecutionDamage, finalLog.rangeRatio.rrPercent || 0);
    defenseContributions.resilienceCrit = Math.max(0, Math.min(hpCap,
      calculateDefensiveHpOutcome(attacker, target, without.sources, defenseModifiers)) - damageApplied);
  }
  if (Object.keys(defenseContributions).length) recordEntityDefenseHp(target, defenseContributions);
  const hasImmediateCritical = criticalPlan && sumSources(criticalPlan.immediate) > 0;
  const normalDefense = hasImmediateCritical ? calculateImpactDefenseInput(normalSources, flags, armorBeforeGlobal,
    totalExecutionDamage, finalLog.rangeRatio.rrPercent || 0) : null;
  const damageBeforeCritical = hasImmediateCritical
    ? calculateDefensiveHpOutcome(attacker, target, normalDefense.sources, { ...defenseModifiers, indestructibility: 0 })
    : totalReducedDamage;
  const accounting = calculateDamageAccounting({ hpBefore, hpAfter, armorBefore: armorBeforeGlobal,
    armorAfter: target.stats?.armor?.current, finalDamage: finalDamagePreAstrality, damageBeforeCritical,
    indestructibility: indReduc, critical: finalLog.critical.isCritical, astrality: astralityTriggered });
  const { armorDamageApplied, damageCredited, overkillDamage } = accounting;
  const criticalBonusCredited = attackDetail.criticalBurn ? damageCredited
    : accounting.criticalBonusCredited + (hasImmediateCritical ? Math.max(0, armorDamageApplied - normalDefense.absorbed) : 0);
  recordEntityDamageReceived(target, damageApplied, armorDamageApplied);

if (
  target.stats.HP.current <= 0 &&
  overkillDamage > 0 &&
  overkillDamage >= hpBefore * 1.5
) {
  finalLog.attackModifiers.overkill = {
    excess: overkillDamage,
    hpBefore,
  };
   recordEntityCombatStat(attacker, 'overkills');
   EffectMessage(target, "OVERKILL !");
} if (
  getSafe(attacker, 'bloodFury', 0) > 0 && finalLog.attackModifiers.execution &&
  target.stats.HP.current <= 0
) {
  attacker.flags = attacker.flags || {};
  attacker.flags.bloodCrazyNextExecution = true;
  finalLog.attackModifiers.bloodCrazyGain = true;

  presentBloodCrazyGain(attacker);
}
const applyExecutionHealing = () => {
// Voracité sanguinaire
if (
  getSafe(attacker, 'bloodFury', 0) > 0 && finalLog.attackModifiers.execution &&
  finalLog.attackModifiers.overkill
) {
  const hp = attacker?.stats?.HP;

  if (hp && typeof hp === "object") {
    const healing = calculateFullHpRestoration(hp.current, hp.max);
    applyHpChange(attacker, healing);
    const healGlutony = healing.healedHP;

    finalLog.attackModifiers.bloodGlutony = true;
    finalLog.attackModifiers.bloodGlutonyHeal = healGlutony;
    recordEntityCombatProc(attacker, 'bloodGlutony');

    if (healGlutony > 0) {
      attacker.totalHeal = (Number(attacker.totalHeal) || 0) + healGlutony;
      updateTotalHealCounter(attacker.id, attacker.totalHeal);
      recordEntityHealingDone(attacker, healGlutony, combatRangeFromFlags(flags));
      recordEntityHealingReceived(attacker, healGlutony);
    }

    saveEntityHPToStorage(attacker);

    presentExecutionHealing(attacker, healGlutony);
  }
}
};
if (!deferCombatEffect(applyExecutionHealing)) applyExecutionHealing();
  finalLog.out.pipelineOut = pipelineOut;
  finalLog.out.indReducPercent = indReduc;
  finalLog.out.afterInd = afterInd;
  finalLog.out.finalDamage = finalDamagePreAstrality;
  finalLog.out.hpLoss = hpLoss;
  finalLog.out.armorDamageApplied = armorDamageApplied;
  finalLog.out.damageCredited = damageCredited;
  finalLog.out.astralityTriggered = astralityTriggered;
finalLog.attackModifiers.astrality = astralityTriggered;

const applyImpactLeech = () => {
  const healed = applyAttackLifeSteal(attacker, target, damageApplied, attackDetail, criticalPlan, flags);
  if (healed > 0) finalLog.attackModifiers.bloodThirstyHeal = healed;
};
if (!cancelledIndirect && !deferCombatEffect(applyImpactLeech)) applyImpactLeech();
  if (String(attacker.id) !== String(target.id)) {
    attacker.totalDamage += damageCredited;
    if (damageCredited > 0) recordEntityDamageDetails(attacker, combatDamageNature(attackDetail), {
      summonOrigin: attackDetail.summonStatsOrigin,
      armorDamage: armorDamageApplied,
      hpDamage: damageApplied,
      armorSources: incomingArmorSources,
      hpSources: totalDamageSourcesReduced,
      hybridPhysicalShare,
      critical: finalLog.critical.isCritical === true,
      criticalBonusDamage: criticalBonusCredited,
      execution: finalLog.attackModifiers.execution === true,
      ambidextry: attackDetail.ambidextryHitIndex === 2,
      hypercognition: attackDetail.essenceSlots?.some(slot => slot.active !== false && slot.color === 'blue' && slot.hyperco) === true,
      range: combatRangeFromFlags(flags),
    });
  }

const balancedNoAggro =
  Boolean(attackDetail.isBalancedNoAggro);

const aggroDamageApplied = balancedNoAggro ? 0 : damageApplied;

attacker.totalAggroDamage += aggroDamageApplied;

if (balancedNoAggro && damageApplied > 0) {
  console.log(
    `⚖️ ${attacker.name} génère 0 aggro avec Attaque équilibrée (${damageApplied} dégâts ignorés pour l'aggro).`
  );
}

updateTotalDamageCounter(`TotalDamages_${attacker.id}`, attacker.totalDamage);

  console.log(`❤️ ${target.name} perd ${damageApplied} HP (${target.stats.HP.current}/${target.stats.HP.max}).`);

  saveEntityHPToStorage(target);

  presentDamageOutcome(target, { hpDamage: damageApplied, armorDamage: armorDamageApplied,
    effects: attackDetail.effets, content: popupContent, sources: totalDamageSourcesReduced,
    popupType, nature: getAttackNatureRules(attackDetail).stat,
    execution: finalLog.attackModifiers.execution, critical: finalLog.attackModifiers.critical });

  const applyImpactEffects = () => {
    if (attackDetail.effets) attackDetail.effets.forEach(effectName => applyEffect(target, effectName, attacker, attackDetail, null, rawImpact));
    applySelfEffects(attacker, damageApplied, selfEffects, combatRangeFromFlags(flags), attackDetail);
  };
  if (!deferCombatEffect(applyImpactEffects)) applyImpactEffects();

  updateScoreDisplay(updateScore(attacker, damageApplied));
  updateScoreDisplay(deductScore(target, damageApplied));

  presentEntityVitals(target);

  LifeandDeath(target, attacker, { summonOrigin: attackDetail.summonStatsOrigin });

  finalLog.popupType = popupType;
  finalLog.effectsApplied = [...(attackDetail.effets || [])];

  finalLog.totals = {
    totalDamageArg: totalDamage,
    armorStepRemainingDamage: remainingDamage,

    rawTotalBase: finalLog.totals.rawTotalBase,
    rawTotalAfterArmorGate: finalLog.totals.rawTotalAfterArmorGate,
    rawTotalAfterRangeRatio: finalLog.totals.rawTotalAfterRangeRatio,
    rawTotalAfterResilience: finalLog.totals.rawTotalAfterResilience,

    totalAfterResistances: finalLog.totals.totalAfterResistances,
    totalAfterEsoterism: finalLog.totals.totalAfterEsoterism,

    pipelineOut,
    indReduc,
    afterInd,
    finalDamagePreAstrality,
    damageApplied,
  };

  finalLog.hp = {
    hpBefore,
    hpAfter: target.stats.HP.current,
    hpMax: target.stats.HP.max,
    delta: damageApplied,
    astralityTriggered,
  };

  presentVitalSummary({ attacker, target, totalDamageSourcesReduced, absorbedByArmor,
    damageCredited, purePiercingArmorBypass, damageApplied });

  const logImpact = () => logFinalDamageResolution(finalLog);
  if (!deferCombatEffect(logImpact)) logImpact();

  if (target.isDEAD) {
    console.log(`${target.name} est mort suite aux dégâts infligés.`);
  }
  const applyNature = () => {
    applyAttackNatureEffect(target, attacker, attackDetail);
    if (criticalEffects) applyCriticalNatureEffects(target, attacker, attackDetail, criticalEffects, damageApplied, hpBefore > 0 ? finalLog.input.hpMax : 0);
    else if (attackDetail.spectralBurn) applySpectralRecoil(target, attacker, damageApplied, finalLog.input.hpMax);
  };
  if (!deferCombatEffect(applyNature)) applyNature();
  return { hit: true, critical: finalLog.critical.isCritical === true };
}

function consumeBloodCrazy(attacker) {
  if (!attacker) {
    return;
  }

  attacker.flags = attacker.flags || {};

  if (!attacker.flags.bloodCrazyNextExecution) {
    return;
  }

  attacker.flags.bloodCrazyNextExecution = false;

  presentBloodCrazyConsumption(attacker);
}
export function applySelfEffects(attacker, totalReducedDamage, selfEffects = [], range = 'other', attack = null) {
  if (!selfEffects || selfEffects.length === 0) return;

  selfEffects.forEach(effectName => {
    const effectData = evaluateAttackEffect(getAttackEffect(attack, effectName, { self: true }), attacker); // 🔎 Recherche l'effet
    if (!effectData) {
      console.warn(`⚠️ Effet ${effectName} non trouvé dans attackEffects.`);
      return;
    }

    const handler = getAttackEffectHandler(effectName, { self: true });
    if (handler) handler(attacker, totalReducedDamage, effectData, range);
    else applyEffect(attacker, effectName, attacker, attack, { ...effectData, selfApplication: true });
  });
}

export async function applyDamageToDead(target, amount, attacker, currentAttack) {
    if (!target?.isDEAD || target.corpseConsumed) return 'miss';
    const attack = typeof currentAttack === 'string'
        ? resolveAttackDefinitionForEntity(attacker, currentAttack, attackDetails) : currentAttack;
    if (!attack) return 'miss';
    for (const effect of attack.effets || []) {
        // The projectile already carries the rounded amount computed at launch.
        const evaluated = effect === 'rez' ? evaluateAttackEffect(getAttackEffect(attack, effect), attacker) : null;
        if (evaluated) {
            const critical = attack.criticalRoll;
            evaluated.restoredHP = critical?.isCritical ? scaleCriticalAmount(amount, critical.bonus) : amount;
            if (critical?.isCritical) evaluated.criticalNature = getAttackNatureRules(attack).stat;
        }
        const result = await applyEffect(target, effect, attacker, attack, evaluated);
        if ((effect === 'rez' || effect === 'summonProfanation') && !result) return 'miss';
    }
    if (attack.combatFunction === 'Support') {
        attacker.totalResurrects = (attacker.totalResurrects || 0) + 1;
        if (!target.isDEAD && attack.effets?.includes('rez')) applyAttackLifeSteal(attacker, target,
          target.stats?.HP?.current || 0, attack, null, getAttackResolutionFlags(attack));
        applyAttackNatureEffect(target, attacker, attack);
    } else {
        attacker.totalProfanations = (attacker.totalProfanations || 0) + 1;
    }
    updateScoreDisplay(updateScore(attacker, 2));
    return 'hit';
}

export async function applyDamageToHex(target, attacker, attack) {
    if (!target?.isConnected || !target.classList.contains('hex')) return 'miss';
    for (const effectName of attack.effets || []) {
        const result = await applyEffect(target, effectName, attacker, attack);
        if (result === false || result?.ok === false) return 'miss';
        target.appliedEffects ||= [];
        target.appliedEffects.push({
            effectName,
            attacker: attacker.name,
            timestamp: clockNow(),
            result: result?.status || 'applied',
        });
    }
    return 'hit';
}
// Combat and scoring resolve the same handler; scoring only reads its metadata.
export function getAttackEffectHandler(effectName, { self = false } = {}) {
  if (self) return effectName === 'lifesteal' ? lifesteal : null;
  if (effectName === 'armorGrant') return armorGrant;
  if (/^(bonus|malus)-/.test(effectName)) return statModifier;
  if (effectName === 'gigantisme') return gigantisme;
  const handlers = { poison, brulure, exaust, dephasage, corruptionPrismatique, heal, rez, summonJarret, summonProfanation, grab, lourdeur, immobilisation, stun, silence, interruption, bafouillage, lenteur, folie, confusion, charme, insolence, effroi, sommeil };
  return Object.hasOwn(handlers, effectName) ? handlers[effectName] : null;
}

// APPLY EFFECT
export function applyEffect(target, effectName, attacker, attack = null, evaluatedEffect = null, rawImpact = 0) {
  let effect = evaluatedEffect || evaluateAttackEffect(getAttackEffect(attack, effectName), attacker);
  if (!effect) {
    console.warn(`Effect ${effectName} not found.`);
    return;
  }

  if (effect.effectImpactPercent > 0) {
    effect = { ...effect, effectDot: impactBurnDamage(effect, rawImpact) };
    if (!effect.effectDot) return;
  }

  // 👉 Vérifie si c'est une altération d'état
  const isAlteration = isAlterationEffect(effect) || isHindranceEffect(effect, attacker, target);

  // 🎯 Tentative d'annulation À L'IMPACT (une seule fois)
  if (isAlteration) {
    const resistance = attemptAlterationResistance(attacker, target, effect);
    if (resistance.canceled) {
      recordEntityCombatProc(target, resistance.kind);
      console.log(`⛔ Altération "${effectName}" annulée à l'impact sur ${target.name}.`);
      return 'alteration_canceled'; // on sort : rien n’est appliqué, aucun tick ne sera lancé
    }
  }

  // Ajoute automatiquement la classe CSS basée sur le nom de l'effet
  toggleEffectClass(target, effectName, 'add');

  const handler = getAttackEffectHandler(effectName);
  if (handler) {
    const appliedEffect = { ...prepareResilienceEffect(target, effect, handler), provenance: effectProvenance(attacker, attack, effect),
      sourceLabel: [attacker.name, attack?.displayName].filter(Boolean).join(' · '), sourcePortrait: attacker.portrait };
    if (effect.summonType) appliedEffect.originAttack = attack;
    const result = handler(target, appliedEffect, attacker, () => toggleEffectClass(target, effectName, 'remove'));
    if (effect.statKey || effectName === 'gigantisme') return result;
    return ['rez', 'summonJarret', 'summonProfanation', 'grab', 'lourdeur', 'immobilisation', 'stun', 'silence', 'interruption', 'bafouillage', 'lenteur', 'folie', 'confusion', 'charme', 'insolence', 'effroi', 'sommeil'].includes(effectName) ? result : undefined;
  }
  toggleEffectClass(target, effectName, 'remove');
}

export { runPhaseTimer, runEntityRecovery } from './phases.js';

export { updateCurrentAttackDisplay } from '../rendering/combatProfile.js';

configureImpactResolution({ applyDamage, applyEffect, LifeandDeath });
