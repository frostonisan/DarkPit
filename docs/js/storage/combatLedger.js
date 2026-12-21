// Combat and progression counters with their existing immediate persistence and pause lifecycle.
import { registerCombatState, clockNow } from '../combat/clock.js';
import { loadFromLocalStorage, loadCombatArmyForUpdate, saveCombatArmyUpdate } from './valueStorage.js';
import { getCycleLenFor } from '../entities/archetypeRules.js';
import { entites, removedEntities } from '../entities/battleRoster.js';

const combatNatureKeys = new Set([
    'physicalDamage', 'magicalDamage', 'transpiercingDamage', 'hybridalDamage',
    'physicalPiercingDamage', 'magicalPiercingDamage', 'hybridalPiercingDamage', 'inerte'
]);

const combatComponentKeys = ['physical', 'magical', 'piercing'];

const combatRangeKeys = ['melee', 'ranged', 'other'];

export const COMBAT_ROLES = ['gueux', 'tank', 'fantassin', 'mage'];

const battleRoleSessions = new Map();

const manualMovementVersions = new Map();

let movementVersion = 0;

const combatAmountKeys = [
    'hypercognitionDamage',
    'inertResistanceInput', 'inertPhysicalReduction', 'inertMagicalReduction',
    'hpDamageDealt', 'armorDamageDealt', 'hpDamageReceived',
    'battleHpRegenerated', 'dailyHpRecovered',
    'fleeAttempts', 'fleeSuccesses', 'fleeFailures', 'trailerCharges',
    'blockedMovements', 'negativeMovements', 'physicalProjectilesAvoided',
    'consumablesUsed', 'consumablesGround', 'consumablesPouch', 'consumablesInventory',
    'consumablesCombatGround', 'consumablesCombatPouch',
    'consumablesHostile', 'consumablesSupport', 'consumableDamageReceived', 'consumableHealingReceived',
];

const nonnegative = value => Number.isFinite(Number(value)) ? Math.max(0, Number(value)) : 0;

const normalizeTotals = values => Object.fromEntries(Object.entries(values || {}).map(([key, value]) => [key, nonnegative(value)]));

const summonAmountKeys = ['count', 'consumed', 'expired', 'lost', 'kills', 'deaths',
    'damageDealt', 'healingDone', 'damageReceived', 'healingReceived'];

function readSummonRecords(value) {
    return Object.fromEntries(['entities', 'consumables'].map(kind => [kind,
        Object.fromEntries(Object.entries(value?.[kind] || {}).map(([key, entry]) => [key, {
            name: String(entry.name || 'Invocation'),
            combatFunction: ['Attaquant', 'Support', 'Arbitre'].includes(entry.combatFunction) ? entry.combatFunction : 'Attaquant',
            ...Object.fromEntries(summonAmountKeys.map(metric => [metric, nonnegative(entry[metric])])),
            damageByNature: normalizeTotals(entry.damageByNature),
        }]))]));
}

function findSummonOwner(id, source) {
    if (String(source?.id) === String(id)) return source;
    const pools = [entites, removedEntities];
    if (typeof window !== 'undefined') pools.push(window.selectedArmyA, window.selectedArmyB);
    for (const pool of pools) {
        const owner = Array.isArray(pool) && pool.find(item => String(item?.id) === String(id));
        if (owner) return owner;
    }
    const ally = loadFromLocalStorage('selectedArmyA', []).find(item => String(item.id) === String(id));
    if (ally) return ally;
    for (const army of Object.values(loadFromLocalStorage('ArmyB', {})?.armies || {})) {
        const enemy = army.entities?.find(item => String(item.id) === String(id));
        if (enemy) return enemy;
    }
    return null;
}

export function recordSummonOutcome(source, amounts, origin = source?.summonOrigin?.statistics, nature = null) {
    if (!origin || !['entities', 'consumables'].includes(origin.kind)) return false;
    const owner = findSummonOwner(origin.casterId, source);
    if (!owner) return false;
    const details = editableCombatDetails(owner);
    const record = details.summons[origin.kind][origin.key];
    if (!record) return false;
    for (const key of summonAmountKeys) {
        if (key !== 'count') record[key] += nonnegative(amounts?.[key]);
    }
    if (amounts?.damageDealt > 0) {
        const key = combatNatureKeys.has(nature) ? nature : 'unclassified';
        record.damageByNature[key] = nonnegative(record.damageByNature[key]) + nonnegative(amounts.damageDealt);
    }
    saveEntityCombatTotals(owner);
    return true;
}

export function recordSummonCreated(owner, subject, { kind = 'entities', template = subject } = {}) {
    if (owner?.id == null || !subject || !['entities', 'consumables'].includes(kind)) return null;
    const previous = kind === 'entities' ? subject.summonOrigin?.statistics : subject.summonStatsOrigin;
    if (previous) return previous;
    const functions = new Set((subject.attackDetails || []).map(attack => attack.combatFunction)
        .filter(value => value === 'Attaquant' || value === 'Support'));
    if (kind === 'consumables' && subject.combatFunction) {
        functions.add(subject.combatFunction);
    } else if (kind === 'consumables') {
        if (template.summonEffet?.includes('poisonConsommable')) functions.add('Attaquant');
        if (template.summonEffet?.includes('healConsommable')) functions.add('Support');
    }
    const combatFunction = functions.size > 1 ? 'Arbitre' : functions.has('Support') ? 'Support' : 'Attaquant';
    const name = String(template.summonDisplayName || template.name || template.class || 'Invocation');
    // Jarrets share summonId; their effect distinguishes the healthy and rotten types.
    const type = kind === 'consumables' ? template.summonEffect || template.summonId || name
        : template.templateKey || template.class || name;
    const key = JSON.stringify([String(type), name, combatFunction]);
    const origin = { casterId: owner.id, kind, key };
    if (kind === 'entities') {
        subject.summonOrigin = { ...subject.summonOrigin, casterId: owner.id, statistics: origin };
    } else subject.summonStatsOrigin = origin;
    const details = editableCombatDetails(owner);
    details.summons[kind][key] ||= {
        name, combatFunction, ...Object.fromEntries(summonAmountKeys.map(metric => [metric, 0])), damageByNature: {},
    };
    details.summons[kind][key].count++;
    saveEntityCombatTotals(owner);
    return origin;
}

export function recordEntityKill(entity, summonOrigin) {
    if (!entity) return;
    entity.kills = nonnegative(entity.kills) + 1;
    recordSummonOutcome(entity, { kills: 1 }, summonOrigin);
    saveEntityCombatTotals(entity);
}

export function recordInertResistance(entity, stages) {
    if (!entity || !stages || stages.before <= 0) return;
    const details = editableCombatDetails(entity);
    details.inertResistanceInput += nonnegative(stages.before);
    details.inertPhysicalReduction += nonnegative(stages.before - stages.afterPhysical);
    details.inertMagicalReduction += nonnegative(stages.afterPhysical - stages.afterMagical);
    saveEntityCombatTotals(entity);
}

function readRoleTotals(entity) {
    return Object.fromEntries(COMBAT_ROLES.map(role => [role, Object.fromEntries(
        ['battles', 'damageDealt', 'damageReceived', 'durationMs'].map(key =>
            [key, nonnegative(entity?.combatDetails?.roles?.[role]?.[key])]))]));
}

function currentCombatRole(entity) {
    const role = Array.isArray(entity?.role) ? entity.role[0] : entity?.role;
    return entity?.type === 'sbire' && COMBAT_ROLES.includes(role) ? role : null;
}

function settleCombatRole(entity, now = clockNow()) {
    const session = battleRoleSessions.get(String(entity?.id));
    if (!session || session.paused) return;
    entity.combatDetails ||= {};
    entity.combatDetails.roles = readRoleTotals(entity);
    if (session.role) entity.combatDetails.roles[session.role].durationMs += Math.max(0, now - session.since);
    session.since = now;
    const role = currentCombatRole(entity);
    session.role = role;
    if (role && !session.visited.has(role)) {
        entity.combatDetails.roles[role].battles++;
        session.visited.add(role);
    }
}

export function beginEntityBattleRole(entity, now = clockNow()) {
    if (!entity || entity.type !== 'sbire') return;
    if (battleRoleSessions.has(String(entity.id))) return;
    battleRoleSessions.set(String(entity.id), { entity, role: currentCombatRole(entity), since: now, visited: new Set(), paused: false });
    settleCombatRole(entity, now);
    saveEntityCombatTotals(entity, now);
}

export function endEntityBattleRole(entity, { pause = false, now = clockNow() } = {}) {
    const session = battleRoleSessions.get(String(entity?.id));
    if (!session) return;
    settleCombatRole(entity, now);
    if (pause) session.paused = true;
    else battleRoleSessions.delete(String(entity.id));
    saveEntityCombatTotals(entity, now);
}

function combatRangeKey(range) {
    return range === 'ranged' ? 'ranged' : 'melee';
}

function combatRangeTotals(value) {
    return Object.fromEntries(combatRangeKeys.map(key =>
        [key, Math.max(0, Number(value?.[key]) || 0)]));
}

export function getEntityCombatDetails(entity, { elapsed = true, now = clockNow() } = {}) {
    const details = entity?.combatDetails || {};
    const roles = readRoleTotals(entity);
    const session = battleRoleSessions.get(String(entity?.id));
    if (elapsed && session?.role && !session.paused) roles[session.role].durationMs += Math.max(0, now - session.since);
    return {
        ...Object.fromEntries(combatAmountKeys.map(key => [key, nonnegative(details[key])])),
        defenseHp: normalizeTotals(details.defenseHp),
        summons: readSummonRecords(details.summons),
        livesUsed: normalizeTotals(details.livesUsed),
        roles,
        lifetime: {
            ...Object.fromEntries(['experienceSpent', 'daysAlive', 'daysDead', 'aliveStreak', 'deadStreak',
                'longestAliveStreak', 'longestDeadStreak', 'lastTrackedDay'].map(key =>
                [key, nonnegative(details.lifetime?.[key])])),
            maxLevelReached: Math.max(1, nonnegative(entity?.level?.current ?? entity?.level), nonnegative(details.lifetime?.maxLevelReached)),
            archetypesCompleted: Math.max(countCompletedArchetypes(entity), nonnegative(details.lifetime?.archetypesCompleted)),
        },
        damageByNature: details.damageByNature || {},
        criticalDamage: Math.max(0, Number(details.criticalDamage) || 0),
        criticalBonusDamage: Math.max(0, Number(details.criticalBonusDamage) || 0),
        executionDamage: Math.max(0, Number(details.executionDamage) || 0),
        ambidextryDamage: Math.max(0, Number(details.ambidextryDamage) || 0),
        ambidextryHealing: Math.max(0, Number(details.ambidextryHealing) || 0),
        damageByRange: combatRangeTotals(details.damageByRange),
        healingByRange: combatRangeTotals(details.healingByRange),
        lifeStealHealed: Math.max(0, Number(details.lifeStealHealed) || 0),
        damageReceived: Math.max(0, Number(details.damageReceived) || 0),
        armorDamageReceived: Math.max(0, Number(details.armorDamageReceived) || 0),
        healingReceived: Math.max(0, Number(details.healingReceived) || 0),
        movements: Math.max(0, Number(details.movements) || 0),
        marathonMovements: Math.max(0, Number(details.marathonMovements) || 0),
        forcedMovements: Math.max(0, Number(details.forcedMovements) || 0),
        procs: details.procs || {},
    };
}

function editableCombatDetails(entity) {
    settleCombatRole(entity);
    entity.combatDetails = getEntityCombatDetails(entity, { elapsed: false });
    return entity.combatDetails;
}

function apportionCombatDamage(amount, weights, fallback) {
    const total = Math.max(0, Math.round(Number(amount) || 0));
    const clean = Object.fromEntries(combatComponentKeys.map(key =>
        [key, Math.max(0, Number(weights?.[key]) || 0)]));
    if (!Object.values(clean).some(Boolean)) {
        for (const key of combatComponentKeys) clean[key] = fallback[key] || 0;
    }
    const sum = Object.values(clean).reduce((value, part) => value + part, 0) || 1;
    const result = Object.fromEntries(combatComponentKeys.map(key => [key, Math.floor(total * clean[key] / sum)]));
    let remainder = total - Object.values(result).reduce((value, part) => value + part, 0);
    const ranked = [...combatComponentKeys].sort((a, b) =>
        (total * clean[b] / sum - result[b]) - (total * clean[a] / sum - result[a]));
    for (let i = 0; i < remainder; i++) result[ranked[i]]++;
    return result;
}

function combatSourceWeights(sources, hybridPhysicalShare = 0.5) {
    const hybrid = Math.max(0, Number(sources?.hybridalDamage) || 0);
    const share = Math.max(0, Math.min(1, Number(hybridPhysicalShare) || 0));
    return {
        physical: Math.max(0, Number(sources?.physical) || 0) + hybrid * share,
        magical: Math.max(0, Number(sources?.magical) || 0) + hybrid * (1 - share),
        piercing: Math.max(0, Number(sources?.piercingDamage) || 0),
    };
}

const combatNatureFallbacks = {
    physicalDamage: { physical: 1 }, magicalDamage: { magical: 1 },
    transpiercingDamage: { piercing: 1 }, hybridalDamage: { physical: 1, magical: 1 },
    physicalPiercingDamage: { physical: 1, piercing: 1 },
    magicalPiercingDamage: { magical: 1, piercing: 1 },
    hybridalPiercingDamage: { physical: 1, magical: 1, piercing: 1 },
};

export function recordEntityDamageDetails(entity, nature, {
    armorDamage = 0, hpDamage = 0, armorSources = {}, hpSources = {},
    hybridPhysicalShare = 0.5, critical = false, execution = false,
    ambidextry = false, hypercognition = false, criticalBonusDamage = 0, range = 'melee', summonOrigin
} = {}) {
    if (!entity) return false;
    const amount = Math.max(0, Math.round(Number(armorDamage) || 0))
        + Math.max(0, Math.round(Number(hpDamage) || 0));
    if (!amount) return false;
    const details = editableCombatDetails(entity);
    const key = combatNatureKeys.has(nature) ? nature : 'unclassified';
    const storedEntry = details.damageByNature[key] || {};
    const entry = Object.fromEntries(['total', ...combatComponentKeys].map(part =>
        [part, Math.max(0, Number(storedEntry[part]) || 0)]));
    const fallback = combatNatureFallbacks[key] || { physical: 1 };
    const armorParts = apportionCombatDamage(armorDamage, combatSourceWeights(armorSources), fallback);
    const hpParts = apportionCombatDamage(hpDamage, combatSourceWeights(hpSources, hybridPhysicalShare), fallback);
    entry.total += amount;
    if (key !== 'inerte') for (const part of combatComponentKeys) entry[part] += armorParts[part] + hpParts[part];
    details.damageByNature[key] = entry;
    details.damageByRange[combatRangeKey(range)] += amount;
    details.hpDamageDealt += nonnegative(hpDamage);
    details.armorDamageDealt += nonnegative(armorDamage);
    const role = currentCombatRole(entity);
    if (role) details.roles[role].damageDealt += amount;
    if (critical) {
        details.criticalDamage += amount;
        const bonus = Math.min(amount, Math.max(0, Math.round(Number(criticalBonusDamage) || 0)));
        details.criticalBonusDamage += bonus;
        details.procs.critical = (Number(details.procs.critical) || 0) + 1;
    }
    if (execution) {
        details.executionDamage += amount;
        details.procs.execution = (Number(details.procs.execution) || 0) + 1;
    }
    if (ambidextry) details.ambidextryDamage += amount;
    if (hypercognition) details.hypercognitionDamage += amount;
    recordSummonOutcome(entity, { damageDealt: amount }, summonOrigin, key);
    saveEntityCombatTotals(entity);
    return true;
}

export function recordEntityLifeSteal(entity, restoredHP, range = 'melee') {
    const amount = Math.max(0, Number(restoredHP) || 0);
    if (!entity || !amount) return false;
    const details = editableCombatDetails(entity);
    details.lifeStealHealed += amount;
    details.healingReceived += amount;
    details.healingByRange[combatRangeKey(range)] += amount;
    details.procs.lifesteal = (Number(details.procs.lifesteal) || 0) + 1;
    recordSummonOutcome(entity, { healingDone: amount, healingReceived: amount });
    saveEntityCombatTotals(entity);
    return true;
}

export function recordEntityHealingDone(entity, amount, range = 'melee', { ambidextry = false, summonOrigin } = {}) {
    const healed = Math.max(0, Number(amount) || 0);
    if (!entity || !healed) return false;
    const details = editableCombatDetails(entity);
    details.healingByRange[combatRangeKey(range)] += healed;
    if (ambidextry) details.ambidextryHealing += healed;
    recordSummonOutcome(entity, { healingDone: healed }, summonOrigin);
    saveEntityCombatTotals(entity);
    return true;
}

export function recordEntityDamageReceived(entity, hpDamage = 0, armorDamage = 0) {
    const hp = Math.max(0, Number(hpDamage) || 0);
    const armor = Math.max(0, Number(armorDamage) || 0);
    if (!entity || hp + armor <= 0) return false;
    const details = editableCombatDetails(entity);
    details.damageReceived += hp + armor;
    details.hpDamageReceived += hp;
    details.armorDamageReceived += armor;
    const role = currentCombatRole(entity);
    if (role) details.roles[role].damageReceived += hp + armor;
    recordSummonOutcome(entity, { damageReceived: hp + armor });
    saveEntityCombatTotals(entity);
    return true;
}

export function recordEntityHealingReceived(entity, amount) {
    const healed = Math.max(0, Number(amount) || 0);
    if (!entity || !healed) return false;
    const details = editableCombatDetails(entity);
    details.healingReceived += healed;
    recordSummonOutcome(entity, { healingReceived: healed });
    saveEntityCombatTotals(entity);
    window.dispatchEvent(new CustomEvent('entityCombatInteraction', { detail: { entity, kind: 'healing' } }));
    return true;
}

export function recordEntityCombatMovement(entity, { marathon = false, forced = false, negative = false } = {}) {
    if (!entity) return false;
    const details = editableCombatDetails(entity);
    details.movements++;
    manualMovementVersions.set(String(entity.id), forced ? 0 : ++movementVersion);
    if (negative && !forced && !marathon) details.negativeMovements++;
    if (marathon) {
        details.marathonMovements++;
        details.procs.marathon = (Number(details.procs.marathon) || 0) + 1;
    }
    if (forced) {
        details.forcedMovements++;
        details.procs.swap = (Number(details.procs.swap) || 0) + 1;
    }
    saveEntityCombatTotals(entity);
    return true;
}

export function getEntityManualMovementVersion(entity) {
    return manualMovementVersions.get(String(entity?.id)) || 0;
}

export function countCompletedArchetypes(entity) {
    const completed = new Set();
    for (const entry of entity?.Archetype?.achieve || []) {
        const length = getCycleLenFor(entry.key, entity);
        if (length > 0 && Number(entry.step ?? entry.stage) >= length) completed.add(`${entry.key}:${entry.level}`);
    }
    return completed.size;
}

export function recordEntityProgression(entity, { experienceSpent = 0, completedBefore = countCompletedArchetypes(entity) } = {}) {
    if (!entity) return;
    const previousCompleted = Math.max(completedBefore, nonnegative(entity.combatDetails?.lifetime?.archetypesCompleted));
    const details = editableCombatDetails(entity);
    details.lifetime.experienceSpent += nonnegative(experienceSpent);
    details.lifetime.archetypesCompleted = previousCompleted + Math.max(0, countCompletedArchetypes(entity) - completedBefore);
    saveEntityCombatTotals(entity);
}

export function recordEntityDays(entity, previousDay, newDay) {
    if (!entity || !(newDay > previousDay)) return;
    const details = editableCombatDetails(entity);
    const life = details.lifetime;
    const start = Math.max(previousDay, life.lastTrackedDay, Number(entity.acquisition?.gameDay) || previousDay);
    const days = Math.max(0, newDay - start);
    if (!days) return;
    const alive = !entity.isDEAD && !entity.statut?.includes('dead') && Number(entity.stats?.HP?.current) > 0;
    const state = alive ? 'Alive' : 'Dead';
    const streak = alive ? 'aliveStreak' : 'deadStreak';
    life[`days${state}`] += days;
    life[streak] += days;
    life[alive ? 'deadStreak' : 'aliveStreak'] = 0;
    life[`longest${state}Streak`] = Math.max(life[`longest${state}Streak`], life[streak]);
    life.lastTrackedDay = newDay;
    saveEntityCombatTotals(entity);
}

export function recordEntityConsumable(entity, { source = 'inventory', inCombat = false, hostile = false, support = false } = {}) {
    if (!entity) return;
    const details = editableCombatDetails(entity);
    details.consumablesUsed++;
    const key = { ground: 'consumablesGround', pouch: 'consumablesPouch', inventory: 'consumablesInventory' }[source];
    if (key) details[key]++;
    if (inCombat && source === 'ground') details.consumablesCombatGround++;
    if (inCombat && source === 'pouch') details.consumablesCombatPouch++;
    if (hostile) details.consumablesHostile++;
    if (support) details.consumablesSupport++;
    saveEntityCombatTotals(entity);
}

export function recordEntityCombatProc(entity, key) {
    if (!entity || !/^[a-z][A-Za-z0-9]{0,63}$/.test(key)) return false;
    const details = editableCombatDetails(entity);
    details.procs[key] = (Number(details.procs[key]) || 0) + 1;
    saveEntityCombatTotals(entity);
    return true;
}

export function recordEntityCombatAmount(entity, key, value, { persist = true } = {}) {
    const amount = nonnegative(value);
    if (!entity || !combatAmountKeys.includes(key) || !amount) return 0;
    const details = editableCombatDetails(entity);
    details[key] += amount;
    if (persist) saveEntityCombatTotals(entity);
    return amount;
}

export function recordEntityDefenseHp(entity, contributions) {
    if (!entity) return;
    const details = editableCombatDetails(entity);
    for (const [key, value] of Object.entries(contributions)) {
        details.defenseHp[key] = nonnegative(details.defenseHp[key]) + nonnegative(value);
    }
    saveEntityCombatTotals(entity);
}

export function recordEntityLifeUsed(entity, pool) {
    if (!entity || !['extraLife', 'fadedLife', 'eternalLife'].includes(pool)) return;
    const details = editableCombatDetails(entity);
    details.livesUsed[pool] = nonnegative(details.livesUsed[pool]) + 1;
    recordEntityCombatStat(entity, 'extraLivesUsed');
}

export function saveEntityCombatTotals(entity, now = clockNow()) {
    if (entity?.id == null) return false;
    settleCombatRole(entity, now);
    const totals = {
        kills: Math.max(0, Number(entity.kills) || 0),
        totalDamage: Math.max(0, Number(entity.totalDamage) || 0),
        totalHeal: Math.max(0, Number(entity.totalHeal) || 0),
        totalBalancedHeal: Math.max(0, Number(entity.totalBalancedHeal) || 0),
        deaths: Math.max(0, Number(entity.deaths) || 0),
        resurrections: Math.max(0, Number(entity.resurrections) || 0),
        overkills: Math.max(0, Number(entity.overkills) || 0),
        battlesFought: Math.max(0, Number(entity.battlesFought) || 0),
        extraLivesUsed: Math.max(0, Number(entity.extraLivesUsed) || 0),
        combatDetails: structuredClone(getEntityCombatDetails(entity, { elapsed: false })),
    };
    const pools = [entites];
    if (typeof window !== 'undefined') pools.push(window.entites, window.selectedArmyA, window.selectedArmyB);
    const updatedCopies = new Set([entity]);
    for (const pool of new Set(pools)) {
        if (!Array.isArray(pool)) continue;
        for (const copy of pool) {
            if (!updatedCopies.has(copy) && String(copy?.id) === String(entity.id)) {
                Object.assign(copy, structuredClone(totals));
                updatedCopies.add(copy);
            }
        }
    }
    if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('entityCombatStatsChanged', { detail: { entity } }));
    }
    const armyA = loadCombatArmyForUpdate('selectedArmyA', []);
    const ally = armyA.find(candidate => String(candidate.id) === String(entity.id));
    if (ally) {
        Object.assign(ally, totals);
        saveCombatArmyUpdate('selectedArmyA', armyA, [ally], Object.keys(totals));
        return true;
    }
    const allArmyB = loadCombatArmyForUpdate('ArmyB');
    for (const army of Object.values(allArmyB?.armies || {})) {
        const enemy = army.entities?.find(candidate => String(candidate.id) === String(entity.id));
        if (!enemy) continue;
        Object.assign(enemy, totals);
        saveCombatArmyUpdate('ArmyB', allArmyB, [enemy], Object.keys(totals));
        return true;
    }
    return false;
}

const recordableCombatStats = new Set([
    'deaths', 'resurrections', 'overkills', 'battlesFought', 'extraLivesUsed'
]);

export function recordEntityCombatStat(entity, key) {
    if (!entity || !recordableCombatStats.has(key)) return false;
    entity[key] = Math.max(0, Number(entity[key]) || 0) + 1;
    if (key === 'deaths') recordSummonOutcome(entity, { deaths: 1 });
    if (key === 'deaths' || key === 'resurrections') {
        const details = editableCombatDetails(entity);
        details.lifetime[key === 'deaths' ? 'aliveStreak' : 'deadStreak'] = 0;
    }
    if (key === 'deaths') endEntityBattleRole(entity, { pause: true });
    if (key === 'resurrections') {
        const session = battleRoleSessions.get(String(entity.id));
        if (session) { session.paused = false; session.since = clockNow(); }
    }
    saveEntityCombatTotals(entity);
    return true;
}

registerCombatState('roles', () => [...battleRoleSessions.values()].map(({ entity, visited, ...state }) => ({
    ...state, entity: entity.id, visited: [...visited],
})), (saved, { entities }) => {
    battleRoleSessions.clear();
    for (const entry of saved) {
        const entity = entities.find(e => e.id === entry.entity);
        if (entity) battleRoleSessions.set(String(entity.id), { ...entry, entity, visited: new Set(entry.visited) });
    }
});

registerCombatState('movement', () => ({ sequence: movementVersion, versions: [...manualMovementVersions] }), saved => {
    movementVersion = saved.sequence; manualMovementVersions.clear();
    for (const [key, value] of saved.versions) manualMovementVersions.set(key, value);
});

export { battleRoleSessions, manualMovementVersions };
