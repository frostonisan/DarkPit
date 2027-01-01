import { entitesNest } from '../data/entityNest.js';
import { allAttackDetails, scrollAttacks } from '../data/attackList.js';
import { CLASS_INDEX, AUTO_TARGET_EXCLUDED_KEYS, ARCHETYPE_ATTRIBUTS, ATTRIBUT_TO_STAT_KEY } from '../data/cycleData.js';
import { stats } from '../data/statsData.js';
import { balanceData } from '../data/balanceData.js';
import { getArchetypeTargetRatios, normalizeArchetypeKey } from './archetypeRules.js';
import { calculateLvlMaxEntiteWithWill } from './derivedStats.js';
import { recomputeEntityStats } from './model.js';
import { fixedBirthStats } from './statInputs.js';
import { setEntityAttackDefinitions } from '../combat/attackResolution.js';

export const WILD_ALPHA_RATE = 0.001;
const EXCEPTION_RATE = .05;
const archetypes = Object.keys(CLASS_INDEX).filter(key => !AUTO_TARGET_EXCLUDED_KEYS.has(key));
const umbras = stats.filter(s => s.nature === 'umbra').map(stat => {
    const [role, tier] = stat.type.split('-');
    return { key: stat.key, attribute: stat.attribut, role, tier: Number(tier) };
});
const list = value => Array.isArray(value) ? value : value ? [value] : [];
const pick = (items, random) => items[Math.floor(random() * items.length)];

// The stage rank and the individual's level are separate. A 15-level gap
// gives about 40% of the weight, without ever opening a forbidden habitat.
export function wildEncounterWeight(template, biome, level) {
    if (!template.spawn?.includes('battle')) return 0;
    const habitat = biome == null ? 1 : Number(template.biome?.[biome]) || 0;
    if (!(habitat > 0)) return 0;
    const gap = Number.isFinite(template['p-lvl']) ? level - template['p-lvl'] : 0;
    return habitat * Math.max(.01, Math.exp(-(gap * gap) / 250));
}

export function pickWildSpecies(pool, biome, level, random = Math.random) {
    const weights = pool.map(template => wildEncounterWeight(template, biome, level));
    const total = weights.reduce((sum, weight) => sum + weight, 0);
    if (!total) return null;
    let remaining = random() * total;
    return pool.find((_, index) => (remaining -= weights[index]) < 0) || null;
}

function proportions(values) {
    const total = Object.values(values).reduce((sum, value) => sum + value, 0);
    return Object.fromEntries(Object.entries(values).map(([key, n]) => [key, total ? n / total : 1 / 3]));
}

function attributes(values) {
    return proportions(Object.fromEntries(ARCHETYPE_ATTRIBUTS.map(attr =>
        [attr, Math.max(0, Number(values[ATTRIBUT_TO_STAT_KEY[attr]]) || 0)])));
}

// Compare each native share with the existing cycle, before individual variation.
// A declared shortlist always takes precedence, including for unusual builds.
export function wildArchetypeChoices(template) {
    const native = attributes(template.baseStats);
    const config = template['p-archetype'];
    const weighted = config && typeof config === 'object' && !Array.isArray(config);
    const priorities = weighted ? new Map(Object.entries(config).map(([key,value]) =>
        [normalizeArchetypeKey(key), Number(value)])) : null;
    const requested = weighted ? [...priorities.keys()].filter(key => priorities.get(key) > 0)
        : list(config).map(normalizeArchetypeKey);
    if (weighted && !requested.length) throw new RangeError('Pondération vide pour ' + template.name);
    const allowed = archetypes.filter(key => !requested.length || requested.includes(key));
    if (!allowed.length) throw new RangeError('Aucun archétype potentiel valide pour ' + template.name);
    const ranked = allowed.map(key => {
        const target = getArchetypeTargetRatios(key);
        return { key, gap: Math.max(...ARCHETYPE_ATTRIBUTS.map(a => Math.abs(native[a] - target[a]))),
            priority: priorities?.get(key) };
    }).sort((a,b) => a.gap - b.gap);
    const tolerance = weighted ? 1 : Math.max(.15, ranked[0].gap) + 1e-10;
    return { native, close: ranked.filter(candidate => candidate.gap <= tolerance), ranked };
}

function chooseTarget(template, exception, random) {
    const {close, ranked} = wildArchetypeChoices(template);
    const nearby = ranked.slice(close.length).filter(candidate => candidate.gap <= close[0].gap + .30);
    if (exception && nearby.length) return pick(nearby, random).key;
    if (exception && ranked.length > 1 && !ranked[0].priority) return pick(ranked.slice(1), random).key;
    const weight = entry => entry.priority ?? 1 / (.05 + entry.gap);
    let cursor = random() * close.reduce((total, entry) => total + weight(entry), 0);
    return (close.find(entry => (cursor -= weight(entry)) <= 0) || close[0]).key;
}

export function wildRoleProfile(entity) {
    const values = { attaque: 0, defense: 0, utilitaire: 0 };
    for (const {key, role} of umbras) values[role] += Math.max(0, Number(entity.stats[key]) || 0);
    return proportions(values);
}

const scaling = { force: ['strength','physicalDamage'], agilite: ['agility','piercingDamage','transpiercingDamage'],
    intelligence: ['intelligence','magicalDamage'] };
function attackRole(attack) {
    const effects = attack.effets || [];
    if (effects.includes('armorGrant')) return 'defense';
    if (attack.combatFunction === 'Support' || effects.includes('summonProfanation')
        || (effects.includes('immobilisation') && !attack.baseDamage && !Object.keys(attack.ratio || {}).length)) return 'utilitaire';
    return 'attaque';
}

function attackAffinity(attack, shares, profile) {
    const role = attackRole(attack);
    const ratios = Object.keys(attack.ratio || {});
    const match = fields => ARCHETYPE_ATTRIBUTS.filter(a => scaling[a].some(key => fields.includes(key)));
    const direct = match(ratios);
    const axes = direct.length ? direct : match(attack.attacknature || []);
    // A flat defensive ability has no damage scaling to contradict the build.
    const affinity = role === 'defense' && !direct.length ? 1 / 3
        : axes.length ? Math.max(...axes.map(attr => shares[attr])) : .04;
    return .65 * affinity + .35 * profile[role];
}

function learnAttacks(entity, target, exception, random) {
    const manual = entity['p-attacks'];
    const references = list(manual);
    const level = entity.level.current;
    const existing = new Set(entity.attacks || []);
    const minimum = level >= 200 ? 3 : level >= 100 ? 2 : level >= 50 ? 1 : 0;
    const maximum = level >= 200 ? 5 : level >= 150 ? 4 : level >= 75 ? 3 : level >= 50 ? 2 : level >= 10 ? 1 : 0;
    const count = Math.max(existing.size ? 0 : 1, minimum + Math.floor(random() * (maximum - minimum + 1)));
    if (!count) return;
    const ratios = getArchetypeTargetRatios(target);
    const actual = attributes(entity.stats);
    const shares = Object.fromEntries(ARCHETYPE_ATTRIBUTS.map(key => [key, (actual[key] + ratios[key]) / 2]));
    const profile = wildRoleProfile(entity);
    const choices = scrollAttacks.filter(attack => !existing.has(attack.functionName) &&
        (manual == null || references.includes(attack.functionName) || references.includes(attack.attackId)))
        .map(attack => ({ attack, score: attackAffinity(attack, shares, profile) }))
        .sort((a,b) => b.score - a.score);
    const learned = [];
    while (choices.length && learned.length < count) {
        const rare = exception && !learned.length;
        const options = choices.filter(e => e.score >= choices[0].score - (rare ? .3 : .065));
        const choice = pick(rare && options.length > 1 ? options.slice(1) : options, random);
        choices.splice(choices.indexOf(choice), 1);
        learned.push(choice.attack.functionName);
    }
    if (!existing.size && !learned.length) throw new RangeError('Aucune attaque autorisée pour ' + entity.name);
    if (learned.length) setEntityAttackDefinitions(entity, [...(entity.attackDetails || []), ...learned],
        entity.adminOnly ? allAttackDetails : scrollAttacks);
}

function varyBase(base, random) {
    for (const [key, value] of Object.entries(base)) {
        if (typeof value !== 'number' || value <= 0 || fixedBirthStats.has(key)) continue;
        const factor = 1 + .2 * (random() - random());
        const varied = key === 'speed' ? value / factor : value * factor;
        const min = key === 'speed' ? value / 1.2 : value * .8;
        const max = key === 'speed' ? value / .8 : value * 1.2;
        base[key] = Number.isInteger(value) ? Math.min(Math.floor(max), Math.max(Math.ceil(min), Math.round(varied)))
            : Math.min(max, Math.max(min, varied));
    }
}

function grantAlphaUmbra(entity, target, random) {
    if (random() >= .5) return;
    const base = entity.baseStats;
    const progression = entity.modifierStats.durable.archetype || {};
    const owned = s => entity.stats[s.key] > 0 || base[s.key] > 0 || progression[s.key] > 0;
    const tier = Math.min(3, 1 + Math.max(0, ...umbras.filter(owned).map(s => s.tier)));
    const ratios = getArchetypeTargetRatios(target);
    const profile = wildRoleProfile(entity);
    const nativeRoles = new Set((entity.attackDetails || []).map(attackRole));
    const candidates = umbras.filter(s => s.tier === tier && !owned(s))
        .map(s => ({ key:s.key, score: ratios[s.attribute] + profile[s.role] + (nativeRoles.has(s.role) ? .18 : 0) }))
        .sort((a,b) => b.score - a.score);
    if (candidates.length) {
        const selected = pick(candidates.filter(s => s.score >= candidates[0].score - .15), random);
        entity.wild.alphaUmbra = selected.key;
    }
}

export function generateWildEntity(template, { level = 1, alpha, random = Math.random } = {}) {
    const requested = Math.max(1, Math.floor(Number(level)) || 1);
    const entity = structuredClone(template);
    const isAlpha = alpha ?? random() < WILD_ALPHA_RATE;
    const exception = random() < EXCEPTION_RATE;
    const target = chooseTarget(template, exception, random);
    entity.isAlpha = isAlpha;
    entity.wild = { target, exception };
    entity.reverseArchetype = target;
    entity.level = { current: requested };
    const base = entity.baseStats;
    varyBase(base, random);
    base.will ??= entity.will ?? 0;
    const cap = balanceData.level.will.willCap;
    while (base.will < cap && calculateLvlMaxEntiteWithWill(entity, base.will) < requested) base.will++;
    entity.level.max = calculateLvlMaxEntiteWithWill(entity, base.will);
    entity.level.current = Math.min(requested, entity.level.max);
    const options = { persistEquipment: false, equippedItems: [] };
    recomputeEntityStats(entity, options);
    if (isAlpha) {
        grantAlphaUmbra(entity, target, random);
        if (entity.wild.alphaUmbra) recomputeEntityStats(entity, options);
    }
    learnAttacks(entity, target, exception, random);
    return entity;
}

// Always start from the native catalogue, never from a previous roll, equipped
// combatant, enriched shop entry or a level editor preview.
export function generateWildSpecies(serial, options) {
    const template = entitesNest.find(entry => entry.serial === Number(serial));
    if (!template) throw new RangeError('Espèce inconnue ' + serial);
    return generateWildEntity(template, options);
}
