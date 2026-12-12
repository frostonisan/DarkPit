// Build inherited summon attack definitions without spawning a combat actor.
import { cloneCombatSnapshot } from '../combat/snapshot.js';
import { readAttackDefinitionsForEntity } from '../combat/attackResolution.js';
import { getAttackNatureRules } from '../combat/attackNature.js';
import { attackDetails } from '../data/attackList.js';

export function inheritSummonEssences(template, originAttack) {
    const mode = template['essence-heritage'] ?? true;
    if (mode === false || !originAttack) return template;
    if (mode !== true && mode !== 'combine') throw new Error(`Mode essence-heritage invalide : ${mode}`);
    const inherited = getAttackNatureRules(originAttack).profile;
    const colors = ['red', 'blue', 'yellow'].flatMap(color => Array(inherited[color]).fill(color));
    const definitions = readAttackDefinitionsForEntity(template, attackDetails).map(definition => {
        const native = getAttackNatureRules(definition).profile;
        const nativeColors = mode === 'combine' ? ['red', 'blue', 'yellow'].flatMap(color => Array(native[color]).fill(color)) : [];
        const slots = [...nativeColors, ...colors].slice(0, 10).map((color, index) => ({
            slotId: `slot-${index + 1}`, color, linkedColor: color, kind: 'open', locked: false,
            source: 'initial-attack-family', essenceSource: 'linked',
        }));
        const copy = cloneCombatSnapshot(definition, 'summon-attack');
        for (const key of ['entityAttackId', 'entityId', 'essenceBaseProfile', 'mastery', 'nativeEssenceSlots']) delete copy[key];
        return { ...copy, essenceSlots: slots, essences: slots.map(slot => slot.color) };
    });
    return { ...template, attackDetails: definitions, attacks: definitions.map(attack => attack.functionName) };
}
