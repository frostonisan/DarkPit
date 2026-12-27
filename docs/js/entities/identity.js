// Entity identity, combat role and target contract. No runtime or UI initialization.
import { VALID_COMBAT_FUNCTIONS } from '../data/attackList.js';
import { buildCombatProfileHelper } from '../data/helpers.js';

export const ENTITY_TYPE = Object.freeze({
    MINION: 'sbire',
    LORD: 'lord',
});

const VALID_ENTITY_TYPES = new Set(Object.values(ENTITY_TYPE));

export function assertEntityType(entity) {
    const type = entity?.type;
    if (!VALID_ENTITY_TYPES.has(type)) {
        throw new TypeError(`Type d'entité invalide : ${String(type)}.`);
    }
    return type;
}

export function isLord(entity) {
    return entity?.type === ENTITY_TYPE.LORD;
}

export function isNonLordCombatant(entity) {
    return entity?.type === ENTITY_TYPE.MINION;
}

export function getBattleEntityDomPrefix(entity) {
    return assertEntityType(entity);
}

export function getBattleEntityDomId(entity) {
    if (entity?.id == null || entity.id === '') {
        throw new TypeError("Une entité de combat doit posséder un id.");
    }
    return `${getBattleEntityDomPrefix(entity)}_${entity.id}`;
}

export function getBattleEntityElement(entity) {
    if (typeof document === 'undefined') return null;
    return document.getElementById(getBattleEntityDomId(entity));
}

export function assertEntityTargetingIdentity(entity, attacks) {
    assertEntityType(entity);
    if (!Array.isArray(attacks) || attacks.length === 0) {
        throw new TypeError(`${entity.name || entity.id} doit posséder au moins une attaque valide.`);
    }

    attacks.forEach(assertAttackCombatDefinition);

    return true;
}

export function assertAttackCombatDefinition(attack) {
    const name = attack?.functionName || attack?.attackKey || 'sans nom';
    if (!VALID_COMBAT_FUNCTIONS.has(attack?.combatFunction)) {
        throw new TypeError(`L'attaque ${name} doit déclarer combatFunction (Attaquant ou Support).`);
    }
    for (const [key, allowed] of [
        ['attackTarget', ['ally', 'enemy', 'hexa', 'self']],
        ['attackRange', ['melee', 'range']],
    ]) {
        if (!Array.isArray(attack[key]) || !attack[key].length || attack[key].some(value => !allowed.includes(value))) {
            throw new TypeError(`L'attaque ${name} possède un ${key} invalide.`);
        }
    }
    if (attack.attackTarget.includes('self') && (attack.attackTarget.length !== 1 || attack.deadTarget?.includes('yes'))) {
        throw new TypeError(`L'attaque ${name} ne peut cibler que son lanceur vivant.`);
    }
    return true;
}

export function describeAttackCombat(attack) {
    const targets = attack.attackTarget || [];
    const domains = [];
    if (targets.some(target => target === 'ally' || target === 'enemy' || target === 'self')) {
        domains.push(attack.deadTarget?.includes('yes') ? 'necro' : 'combattant');
    }
    if (targets.includes('hexa')) domains.push('invocateur');
    return { domains, combatFunction: attack.combatFunction, ranges: [...(attack.attackRange || [])] };
}

const DOMAIN_LABELS = {
    combattant: 'Combattant', invocateur: 'Invocateur', necro: 'Nécro',
    'invocateur-combattant': 'Invo-combattant',
    'necro-combattant': 'Nécro-combattant',
    'necro-invocateur': 'Nécro-invocateur',
    'necro-invocateur-combattant': 'Nécro-invo-combattant',
};

export function analyzeEntityCombatProfile(entity, attacks) {
    assertEntityTargetingIdentity(entity, attacks);
    const descriptions = attacks.map(describeAttackCombat);
    const domains = ['necro', 'invocateur', 'combattant']
        .filter(domain => descriptions.some(attack => attack.domains.includes(domain)));
    const functions = [...new Set(descriptions.map(attack => attack.combatFunction))];
    const ranges = ['melee', 'range'].filter(range => descriptions.some(attack => attack.ranges.includes(range)));
    const combatFunction = functions.length > 1 ? 'Arbitre' : functions[0];
    const range = ranges.length > 1 ? 'multi' : ranges[0];
    const rankLabel = entity.type === 'lord' ? 'Lord' : 'Sbire';
    const rangeLabel = { melee: 'de mêlée', range: 'à distance', multi: 'multi-portée' }[range];
    const label = `${rankLabel} ${DOMAIN_LABELS[domains.join('-')]} ${combatFunction} ${rangeLabel}`;
    const classes = [`rank-${entity.type}`, ...domains.map(domain => `domain-${domain}`),
        `function-${combatFunction.toLowerCase()}`, `range-${range}`, combatFunction];
    const helper = buildCombatProfileHelper({ entity, domains, attacks, describeAttackCombat, range, combatFunction, label });
    return { rank: entity.type, domains, combatFunction, range, label, classes, helper };
}

export function isEntiteAlive(entite) {
  const hp = entite?.stats?.HP?.current;

  // ✅ Si on a une valeur HP fiable, elle tranche.
  if (typeof hp === "number") {
    if (hp <= 0) return false;
  }

  const st = entite?.statut;

  // dead prioritaire
  if (Array.isArray(st)) {
    if (st.includes("dead")) return false;
    if (st.includes("alive")) return true;
  } else if (typeof st === "string") {
    if (st === "dead") return false;
    if (st === "alive") return true;
  }

  // fallback final (si ni HP ni statut exploitable)
  return true;
}
