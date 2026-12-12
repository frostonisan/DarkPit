import { getSafe } from './statAccess.js';
import { normalizeStatKey } from './statModifiers.js';

export { STAT_INDEX } from '../data/statsData.js';

export { DEFAULT_CYCLE, ARCHETYPE_ATTRIBUTS, ATTRIBUT_TO_STAT_KEY, STAT_KEY_TO_ATTRIBUT, CLASS_INDEX } from '../data/cycleData.js';

import { registerCombatState } from "../combat/clock.js";
import { setTimeout, clearTimeout, clockNow } from "../combat/clock.js";

import { syncEntityEssenceRewards } from "../items/essenceInventory.js";

import { calculateRobustnessBonus, syncEntityRobustnessArmorCapacity } from '../items/armor.js';

export function entityBattleBooste(entite, {
  stat,
  value = 0,
  source = "unknown",
  mode = "flat",
  durationMs = null,
  stackable = true,
} = {}) {
  const statKey = normalizeStatKey(stat);

  if (!entite || !statKey) {
    return {
      applied: false,
      remove: () => {},
    };
  }

  const boostValue = Number(value) || 0;
  const confirmedGainValue = () => getSafe({ ...entite, modifierStats: null }, statKey, 0);
  const valueBefore = confirmedGainValue();
  const syncArmorCapacity = () => {
    if (statKey !== 'strength' && statKey !== 'robustness') return;
    const confirmed = { ...entite, modifierStats: null };
    syncEntityRobustnessArmorCapacity(entite, calculateRobustnessBonus(
      getSafe(confirmed, 'robustness', 0), getSafe(confirmed, 'strength', 0), globalThis.umbraProgression.getUmbraThreshold(confirmed)
    ));
  };
  const boostId = `${source}_${statKey}_${clockNow()}_${Math.random().toString(16).slice(2)}`;

  entite.battleBoosts = entite.battleBoosts || {};
  entite.battleBoosts[statKey] ??= [];

  if (!stackable) {
    entite.battleBoosts[statKey]
      .filter(boost => boost.source === source)
      .forEach(boost => {
        if (typeof boost.remove === "function") boost.remove({ syncArmor: false });
      });

    entite.battleBoosts[statKey] = (entite.battleBoosts[statKey] || [])
      .filter(boost => boost.source !== source);
  }

  const boost = {
    id: boostId,
    stat: statKey,
    value: boostValue,
    source,
    mode,
    createdAt: clockNow(),
    expiresAt: durationMs === null ? null : clockNow() + Math.max(0, Number(durationMs) || 0),
    timeout: null,
    remove: null,
  };

  const removeBoost = ({ syncArmor = true } = {}) => {
    if (!entite.battleBoosts?.[statKey]) return;

    if (boost.timeout) {
      clearTimeout(boost.timeout);
      boost.timeout = null;
    }

    entite.battleBoosts[statKey] = entite.battleBoosts[statKey]
      .filter(activeBoost => activeBoost.id !== boostId);

    if (entite.battleBoosts[statKey].length === 0) {
      delete entite.battleBoosts[statKey];
    }
    if (statKey === 'hypercognition' || statKey === 'cognitiveGenerator') syncEntityEssenceRewards(entite);
    if (syncArmor) syncArmorCapacity();

    console.log(
      `Battle boost retire : ${entite.name} | ${statKey} ${boostValue >= 0 ? "+" : ""}${boostValue} | source=${source}`
    );
  };

  boost.remove = removeBoost;
  entite.battleBoosts[statKey].push(boost);
  if (statKey === 'hypercognition' || statKey === 'cognitiveGenerator') syncEntityEssenceRewards(entite);
  syncArmorCapacity();

  if (durationMs !== null) {
    boost.timeout = setTimeout(removeBoost, Math.max(0, Number(durationMs) || 0));
  }
  if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent('entityStatsGained', {
    detail: { entity: entite, gains: [{ stat: statKey, amount: confirmedGainValue() - valueBefore }] },
  }));

  console.log(
    `Battle boost applique : ${entite.name} | ${statKey} ${boostValue >= 0 ? "+" : ""}${boostValue} | source=${source}`
  );

  return {
    applied: true,
    id: boostId,
    stat: statKey,
    value: boostValue,
    source,
    mode,
    remove: removeBoost,
  };
}

// A projection of the whole owned kit, never of cooldowns or current targets.

// This cache can be requested while the entity catalogue is initializing.

registerCombatState('boosts', () => true, (_, { entities }) => {
  for (const entity of entities) for (const [stat, boosts] of Object.entries(entity.battleBoosts || {})) {
    for (const boost of boosts) {
      boost.remove = ({ syncArmor = true } = {}) => {
        clearTimeout(boost.timeout);
        if (!entity.battleBoosts?.[stat]) return;
        entity.battleBoosts[stat] = entity.battleBoosts[stat].filter(b => b.id !== boost.id);
        if (!entity.battleBoosts[stat].length) delete entity.battleBoosts[stat];
        if (stat === 'hypercognition' || stat === 'cognitiveGenerator') syncEntityEssenceRewards(entity);
        if (syncArmor && (stat === 'strength' || stat === 'robustness')) {
          const confirmed = { ...entity, modifierStats: null };
          syncEntityRobustnessArmorCapacity(entity, calculateRobustnessBonus(
            getSafe(confirmed, 'robustness', 0), getSafe(confirmed, 'strength', 0), globalThis.umbraProgression.getUmbraThreshold(confirmed)));
        }
      };
      // Nature stacks own a renewable shared deadline in effects.js.
      boost.timeout = boost.expiresAt === null || boost.attackNatureTemporary ? null
        : setTimeout(boost.remove, Math.max(0, boost.expiresAt - clockNow()));
      // Occultisme ends these indefinite buffs at preparation completion / the
      // next critical roll. Restore their existing lifecycle handles after F5.
      if (stat === 'dodge' && boost.source === 'occultismInvisible') entity.removeOccultismDodgeBoost = boost.remove;
      if (stat === 'criticalChance' && boost.source === 'occultismExitCrit') entity.removeOccultismCritBoost = boost.remove;
    }
  }
});

export {
  ENTITY_TYPE, assertEntityType, isLord, isNonLordCombatant, getBattleEntityDomPrefix, getBattleEntityDomId,
  getBattleEntityElement, assertEntityTargetingIdentity, assertAttackCombatDefinition, describeAttackCombat,
  analyzeEntityCombatProfile,
} from './identity.js';

export {
  normalizeStatKey, getDisplayStatKey, addStatModifierValue, normalizeStatModifierMap,
  normalizeStatModifierMapInPlace,
} from './statModifiers.js';

export {
  normalizeArchetypeKey, isKnownArchetypeKey, ensureEntityLevelObject, getArchetypeUID,
  calculateAwakeningStepCount, getArchetypeConfig, buildEgareCycle, getCycleForKey, getCycleLenFor,
  getClassLabel, getNormalArchetype, getClassFromAttributs, resolveMutation, getStatKeyForArchetypeStep,
  getArchetypeMilestones, getArchetypeTargetRatios,
} from './archetypeRules.js';

export { normalizeStatPath, getEntityBattleBoostValue, getSafe } from './statAccess.js';

export {
  calculateResistanceReductionPercent, calculatePenetrationPercent, calculateResistanceBreak,
  calculatePhysicalPenPercent, calculateMagicalPenPercent, calculateResistances,
} from '../combat/resistance.js';
