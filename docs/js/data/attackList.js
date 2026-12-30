// Shared attack catalogue constants must not depend on combat/UI initialization.
import { adminAttackDetails } from './adminAttacks.js';
import { JARRET_GROUND_SECONDS, JARRET_POISON_SECONDS, JARRET_ROTTEN_CHANCE } from './summons.js';

export const ATTACK_ESSENCE_COLORS = Object.freeze({ RED: "red", BLUE: "blue", YELLOW: "yellow" });
export const ATTACK_ESSENCE_MAX_SLOTS = 10;
export const PROFANATION_INTELLIGENCE_RATIO = 0.3;
const MORSURE_HEAL_MAGICAL_RATIO = 0.1;
const smashControlDuration = { flat: 2, ratios: [{ stat: 'strength', coefficient: 0.05 }] };
export const ATTACK_ESSENCE_SLOT_SOURCES = Object.freeze({
  INITIAL_FAMILY: "initial-attack-family",
  MASTERY: "attack-mastery",
  CONFIGURED: "configured",
  EMPTY: "empty",
});

export const ATTACK_POWER_RATIO_FIELDS = {
  physical: 'physicalRatio', magical: 'magicalRatio', piercing: 'piercingRatio',
};

export const ATTACK_ARRAY_KEYS = [
  "attackTarget",
  "attackRange",
  "attacknature",
  "effets",
  "selfEffects",
  "deadTarget",
];

export const ATTACK_RUNTIME_STATE_KEYS = [
  "baseTimings",
  "meleeExecDebug",
  "meleeAmbidextryToken",
  "isLaunchedUnderMysticism",
  "isBalancedNoAggro",
  "isBrokenSpell",
  "isAmbidextry",
  "forceDamageSources",
  "ambidextryHitIndex",
  "logVariant",
];

export const ENTITY_ATTACK_MODIFIER_LAYERS = Object.freeze({
  DURABLE: "durable",
  TEMPORARY: "temporary",
});

export const ATTACK_ESSENCE_CONTENT_SOURCES = Object.freeze({
  LINKED: "linked",
  INVENTORY: "inventory",
});

export const ATTACK_NATURE_TO_ESSENCE_COLORS = Object.freeze({
  physicalDamage: [ATTACK_ESSENCE_COLORS.RED],
  magicalDamage: [ATTACK_ESSENCE_COLORS.BLUE],
  piercingDamage: [ATTACK_ESSENCE_COLORS.YELLOW],
  transpiercingDamage: [ATTACK_ESSENCE_COLORS.YELLOW],
  physicalPiercingDamage: [ATTACK_ESSENCE_COLORS.RED, ATTACK_ESSENCE_COLORS.YELLOW],
  magicalPiercingDamage: [ATTACK_ESSENCE_COLORS.BLUE, ATTACK_ESSENCE_COLORS.YELLOW],
  hybridalDamage: [ATTACK_ESSENCE_COLORS.RED, ATTACK_ESSENCE_COLORS.BLUE],
  hybridalPiercingDamage: [
    ATTACK_ESSENCE_COLORS.RED,
    ATTACK_ESSENCE_COLORS.BLUE,
    ATTACK_ESSENCE_COLORS.YELLOW,
  ],
});

export const ATTACK_ESSENCE_COLOR_ALIASES = Object.freeze({
  red: ATTACK_ESSENCE_COLORS.RED,
  rouge: ATTACK_ESSENCE_COLORS.RED,
  force: ATTACK_ESSENCE_COLORS.RED,
  physical: ATTACK_ESSENCE_COLORS.RED,
  physique: ATTACK_ESSENCE_COLORS.RED,
  physicaldamage: ATTACK_ESSENCE_COLORS.RED,

  blue: ATTACK_ESSENCE_COLORS.BLUE,
  bleu: ATTACK_ESSENCE_COLORS.BLUE,
  intelligence: ATTACK_ESSENCE_COLORS.BLUE,
  magical: ATTACK_ESSENCE_COLORS.BLUE,
  magique: ATTACK_ESSENCE_COLORS.BLUE,
  magicaldamage: ATTACK_ESSENCE_COLORS.BLUE,

  yellow: ATTACK_ESSENCE_COLORS.YELLOW,
  jaune: ATTACK_ESSENCE_COLORS.YELLOW,
  agility: ATTACK_ESSENCE_COLORS.YELLOW,
  agilite: ATTACK_ESSENCE_COLORS.YELLOW,
  agilité: ATTACK_ESSENCE_COLORS.YELLOW,
  piercing: ATTACK_ESSENCE_COLORS.YELLOW,
  percant: ATTACK_ESSENCE_COLORS.YELLOW,
  perçant: ATTACK_ESSENCE_COLORS.YELLOW,
  piercingdamage: ATTACK_ESSENCE_COLORS.YELLOW,
  transpiercingdamage: ATTACK_ESSENCE_COLORS.YELLOW,
});

export const VALID_COMBAT_FUNCTIONS = new Set(['Attaquant', 'Support']);

// Chaque attaque reçoit ses propres tableaux et conserve sa source de puissance
// quand le joueur change la nature de ses essences.
function basicMeleeAttack({
  attackId, functionName, displayName, power, attackDescription, attackAsset,
  preparationTime, executionTime, recoveryTime,
}) {
  return {
    attackId, functionName, displayName, attackDescription,
    combatFunction: 'Attaquant',
    attackTarget: ['enemy'],
    attackRange: ['melee'],
    attacknature: [power],
    baseDamage: 5,
    ratio: { [power]: 0.5 },
    preparationTime, executionTime, recoveryTime,
    cooldown: 3000,
    tacticalConsequence: [],
    effets: ['none'],
    attackAsset,
    castingAsset: './media/assets/effects/castingfx-base.gif',
  };
}

// Dégâts bruts = baseDamage + somme des statistiques actuelles × leurs coefficients.
// Exemple : baseDamage: 5, ratio: { armor: 0.5 }. La nature répartit le résultat.
// Une table explicite ne reçoit aucun complément automatique.
const gameplayAttacks = [
  {
    attackId: 'a0',
    combatFunction: 'Attaquant',
    displayName: 'Éternuement',
    attackTarget: ['enemy'],
    attackDescription: '« Un nez bien rempli fait les meilleurs éternuements. » Inflige {$totalDamage} à la cible.',
    attackRange: ['melee'],
    attacknature: ['inerte'],
    baseDamage: 5,
    ratio: { charge: 1 },
    functionName: 'sneeze',
    tacticalConsequence: [],
    preparationTime: 2000,
    executionTime: 1000,
    recoveryTime: 1000,
    cooldown: 1000,
    effets: ['none'],
    attackAsset: './media/assets/spells/sneeze',
    castingAsset: './media/assets/effects/castingfx-base.gif',
  },
  basicMeleeAttack({
    attackId: 'a1', functionName: 'autoAttack', displayName: 'Auto-attaque',
    power: 'physicalDamage',
    preparationTime: 1100, executionTime: 1100, recoveryTime: 1800,
    attackDescription: 'Porte un coup simple qui inflige {$totalDamage} à la cible.',
    attackAsset: './media/assets/spells/auto-attack',
  }),
  basicMeleeAttack({
    attackId: 'a15', functionName: 'impulsion', displayName: 'Impulsion',
    power: 'magicalDamage',
    preparationTime: 1800, executionTime: 1100, recoveryTime: 1100,
    attackDescription: 'Libère une impulsion au contact et inflige {$totalDamage} à la cible.',
    attackAsset: './media/assets/spells/impulsion',
  }),
  basicMeleeAttack({
    attackId: 'a16', functionName: 'piqure', displayName: 'Piqûre',
    power: 'piercingDamage',
    preparationTime: 1600, executionTime: 800, recoveryTime: 1600,
    attackDescription: 'Pique la cible et lui inflige {$totalDamage}.',
    attackAsset: './media/assets/spells/piqure',
  }),
  {
    attackId: 'a2',
    combatFunction: 'Attaquant',
    displayName: 'Frappe vive',
    attackTarget: ['enemy'],
    attackRange: ['melee'],
    attacknature: ['piercingDamage'],
    baseDamage: 3,
    ratio: { strength: 0.3 },
    attackDescription: '« Le temps de comprendre, le deuxième coup est déjà parti. » Inflige {$totalDamage} à la cible.',
    functionName: 'quickAttack',
    tacticalConsequence: [],
    preparationTime: 500,
    executionTime: 500,
    recoveryTime: 500,
    cooldown: 3000,
    effets: ['none'],
    attackAsset: './media/assets/spells/quick-attack',
  }, {
    attackId: 'a3',
    combatFunction: 'Attaquant',
    displayName: 'Asticoterie',
    attackTarget: ['enemy'],
    attackRange: ['melee'],
    attacknature: ['physicalDamage'],
    baseDamage: 1,
    ratio: {},
    attackDescription: '« Un seul, c’est agaçant. Une centaine, c’est une autre histoire. » Inflige {$totalDamage} et immobilise la cible.',
    functionName: 'asticoterie',
    tacticalConsequence: [],
    preparationTime: 1000,
    executionTime: 3000,
    recoveryTime: 2000,
    cooldown: 5000,
    effets: ['immobilisation'],
    effectOverrides: {
      immobilisation: {
        effectDuration: { flat: 3, ratios: [{ stat: 'strength', coefficient: 0.05 }] },
      },
    },
    attackAsset: './media/assets/spells/asticoterie',
  }, {
    attackId: 'a4',
    combatFunction: 'Attaquant',
    displayName: 'Venin',
    attackTarget: ['enemy'],
    attackRange: ['range'],
    attacknature: ['magicalDamage'],
    baseDamage: 0,
    ratio: {},
    attackDescription: 'Le projectile empoisonne la cible. La puissance magique augmente les dégâts du poison et l’Intelligence accélère son action.',
    functionName: 'venin',
    tacticalConsequence: [],
    preparationTime: 4000,
    executionTime: 2000,
    recoveryTime: 3000,
    cooldown: 5000,
    effets: ['poison'],
    effectOverrides: {
      poison: {
        effectDot: 7,
        effectPhysicalRatio: 0,
        effectMagicalRatio: 0.5,
        effectDuration: { flat: 10, min: 1, ratios: [{ stat: 'intelligence', coefficient: -0.3 }] },
      },
    },
    attackAsset: './media/assets/spells/venin',
    attackAssetHD: './media/assets/spells/venin-hd-1.jpg',
    castingAsset: './media/assets/effects/castingfx-base.gif',
  }, {
	attackId: 'a5',
    combatFunction: 'Attaquant',
    displayName: 'Incinération', 
	attackTarget: ['enemy'],
	attackRange: ['range'],
	attacknature: ['magicalDamage'],
	baseDamage: 0,
	ratio: { magicalDamage: 1 },
	attackDescription: 'Incinére la cible, lui infligeant des dégats à l\'impact ainsi que brûlure. La brulure se stacke 5 fois, infligeant des dégats supplémentaires à chaque stacke, et réinitialisant sa durée.',
    functionName: 'incineration', 
    tacticalConsequence: [],
	attackAP: 10,
    preparationTime: 3000,
    executionTime: 1000,
    recoveryTime: 2000,
    cooldown: 6000, 
	effets:	['brulure'],
	attackAsset: './media/assets/spells/burnt',
	castingAsset: './media/assets/effects/magic-circle.png',
  },{
	attackId: 'a6',
    combatFunction: 'Support',
    displayName: 'Soin', 
	attackTarget: ['ally'],
	attacknature: ['magicalDamage'],
	baseDamage: 0,
	ratio: { magicalDamage: 1 },
	attackRange: ['range'],
	attackDescription: 'Restaure des HP à la cible.',
    functionName: 'soin', 
    tacticalConsequence: [],
    preparationTime: 3000,
    executionTime: 1000,
    recoveryTime: 2000,
    cooldown: 6000, 
	effets:	['heal'],
	attackAsset: './media/assets/spells/heal-spell',
	castingAsset: './media/assets/effects/magic-circle.png',
  },{
    attackId: 'a7',
    combatFunction: 'Support',
    displayName: 'Résurrection',
    attackTarget: ['ally'],
    attackRange: ['range'],
    deadTarget: ['yes'],
    attacknature: ['magicalDamage'],
    baseDamage: 10,
    ratio: { magicalDamage: 0.5 },
    attackDescription: 'Ressuscite un allié avec {totalExecutionDamage} PV, dans la limite de ses PV maximum.',
    functionName: 'resurrection',
    tacticalConsequence: [],
    preparationTime: 5000,
    executionTime: 2000,
    recoveryTime: 3000,
    cooldown: 20000,
    effets: ['rez'],
    attackAsset: './media/assets/spells/resurrection',
    castingAsset: './media/assets/effects/magic-circle.png',
  }, {
    attackId: 'a8',
    displayName: 'Lancé de jarret',
    attacknature: ['physicalDamage'],
    baseDamage: 10,
    ratio: { physicalDamage: 0.75 },
    attackTarget: ['hexa'],
    combatFunction: 'Support',
    attackRange: ['range'],
    attackDescription: `Lance un jarret qui reste ${JARRET_GROUND_SECONDS} s au sol. Il rend {totalExecutionDamage} PV à la première entité qui le ramasse. Dans ${JARRET_ROTTEN_CHANCE * 100} % des cas, il est foireux et inflige à la place {totalExecutionDamage} dégâts de poison en ${JARRET_POISON_SECONDS} s.`,
    functionName: 'lancedejarret',
    tacticalConsequence: [],
    preparationTime: 3000,
    executionTime: 2000,
    recoveryTime: 4000,
    cooldown: 6000,
    effets: ['summonJarret'],
    attackAsset: './media/assets/spells/lance-de-jarret',
  }, {
	attackId: 'a9',
    combatFunction: 'Attaquant',
    displayName: 'Profanation', 
	attackTarget: ['enemy'],
	attackRange: ['range'],
	attacknature: ['magicalDamage'],
	baseDamage: 0,
	ratio: { magicalDamage: 1 },
	deadTarget: ['yes'],
	attackDescription: 'Profane le cadavre d\'un ennemi et invoque une Aberration Profanée de niveau {profanationLevel} {profanationCalculation}.',
    functionName: 'profanation', 
    tacticalConsequence: [],
    summonLevelIntelligenceRatio: PROFANATION_INTELLIGENCE_RATIO,
    preparationTime: 3000,
    executionTime: 2000,
    recoveryTime: 4000,
    cooldown: 6000, 
	effets:	['summonProfanation'],
	attackAsset: './media/assets/spells/profanation',
	 },{
    attackId: 'a10',
    combatFunction: 'Attaquant',
    displayName: 'Dead-shot',
    attackTarget: ['enemy'],
    attacknature: ['piercingDamage'],
    baseDamage: 20,
    ratio: { piercingDamage: 1.5 },
    attackRange: ['range'],
    attackDescription: 'Après une longue visée, décoche une flèche fulgurante qui inflige {$totalDamage} à la cible.',
    functionName: 'deadshot',
    tacticalConsequence: [],
    preparationTime: 16000,
    executionTime: 500,
    recoveryTime: 1000,
    cooldown: 4000,
    effets: ['deadshotfx'],
    projectileSprite: { src: './media/assets/projectiles/projectile-deadshot.png', width: 54, height: 11 },
    attackAsset: './media/assets/spells/deadshot',
  }, {
	attackId: 'a11',
    combatFunction: 'Attaquant',
    displayName: 'Morsure goulue',
    attackTarget: ['enemy'],
	attackRange: ['melee'],
    attackDescription: `Mord la cible et lui inflige {$totalDamage}. Le lanceur récupère 20 % des PV réellement retirés à la cible, plus ${MORSURE_HEAL_MAGICAL_RATIO * 100} % de sa propre puissance magique.`,
    functionName: 'morsure-goulue',
    tacticalConsequence: [],
    preparationTime: 2500,
    executionTime: 3000,
    recoveryTime: 1000,
    cooldown: 500,
    effets: ['none'],
    selfEffects: ['lifesteal'],
    selfEffectOverrides: { lifesteal: { effectMagicalRatio: MORSURE_HEAL_MAGICAL_RATIO } },
    attackAsset: './media/assets/spells/morsure-goulue',
	castingAsset: './media/assets/effects/castingfx-base.gif',
	attacknature: ['hybridalDamage'],
	baseDamage: 0,
	ratio: { physicalDamage: 0.4 },
	
	 },{
    attackId: 'a12',
    combatFunction: 'Attaquant',
    displayName: 'Boulasse de feu',
    attackTarget: ['enemy'],
    attackRange: ['range'],
    attackDescription: 'Projette une boule de feu qui inflige {$totalDamage} et embrase la cible à l’impact.',
    functionName: 'boulassefeu',
    tacticalConsequence: [],
    attacknature: ['magicalDamage'],
    baseDamage: 10,
    ratio: { magicalDamage: 0.75 },
    preparationTime: 4000,
    executionTime: 2000,
    recoveryTime: 2000,
    cooldown: 7000,
    effets: ['brulure'],
    effectOverrides: { brulure: { effectImpactPercent: 5, effectDuration: 3 } },
	attackAsset: './media/assets/spells/flamme-spell',
	castingAsset: './media/assets/effects/magic-circle.png',
  },
  {
    attackId: 'a17',
    functionName: 'regard-vide',
    displayName: 'Regard vide',
    attackDescription: 'Fixe la cible d’un regard vide. Ne produit absolument rien.',
    combatFunction: 'Attaquant',
    attackTarget: ['enemy'],
    attackRange: ['melee'],
    attacknature: ['inerte'],
    noImpact: true,
    baseDamage: 0,
    ratio: {},
    preparationTime: 1000,
    executionTime: 2000,
    recoveryTime: 1000,
    cooldown: 3000,
    effets: ['none'],
    tacticalConsequence: [],
    attackAsset: './media/assets/spells/no-attack',
  },
  {
    attackId: 'a18', functionName: 'carapace', displayName: 'Carapace',
    combatFunction: 'Support', attackTarget: ['self'], attackRange: ['melee'],
    attacknature: ['physicalDamage'], baseDamage: 0, ratio: {},
    attackDescription: 'Renforce sa propre armure. Les points gagnés se cumulent jusqu’à absorption.',
    preparationTime: 2500, executionTime: 1000, recoveryTime: 1500, cooldown: 6000,
    effets: ['armorGrant'],
    effectOverrides: {
      armorGrant: { effectAmount: { flat: 10, ratios: [{ stat: 'physicalDamage', coefficient: 0.5 }] } },
    },
    tacticalConsequence: [],
    attackAsset: './media/assets/spells/heal-balise',
  },
  {
    attackId: 'a19', functionName: 'frappe-fracassante', displayName: 'Frappe fracassante',
    combatFunction: 'Attaquant', attackTarget: ['enemy'], attackRange: ['melee'],
    attacknature: ['physicalDamage'], baseDamage: 5, ratio: { strength: 0.7 },
    attackDescription: 'Inflige {$totalDamage}, étourdit la cible et l’immobilise.',
    preparationTime: 3500, executionTime: 1000, recoveryTime: 1500, cooldown: 12000,
    effets: ['stun', 'immobilisation'],
    effectOverrides: {
      stun: { effectDuration: smashControlDuration },
      immobilisation: { effectDuration: smashControlDuration },
    },
    tacticalConsequence: [],
    attackAsset: './media/assets/spells/frappe-assomante',
  },
];

// The merchant's stock is independent of the admin catalogue toggle.
export const scrollAttacks = gameplayAttacks.filter(attack => !attack.noImpact);
// Preserve the array reference held by already-open views. Only a mode change
// touches this list. Reserved templates can be prepared before the first switch.
export const allAttackDetails = [...gameplayAttacks, ...adminAttackDetails];
export const attackDetails = [...gameplayAttacks];

export function setAdminAttacksEnabled(enabled) {
  attackDetails.length = gameplayAttacks.length;
  if (enabled) attackDetails.push(...adminAttackDetails);
}

export const ESSENCE_LEDGER_SCHEMA_VERSION = 3;

export const ESSENCE_COLORS = Object.freeze(["red", "blue", "yellow"]);

export const ESSENCE_HISTORY_LIMIT = 100;

export const ESSENCE_PROVENANCE_VERSION = 1;

export const ESSENCE_OBJECT_TYPES = Object.freeze({
  UNIVERSAL: "universal",
  LINKED: "linked",
  SOCKET: "socket",
});
