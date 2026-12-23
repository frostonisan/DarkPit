// Tirs de contrôle des natures. Les temps sont exprimés en millisecondes.
function testShot(functionName, displayName, nature, range, preparationTime, executionTime, attackId = functionName) {
  return {
    adminOnly: true,
    attackId, functionName, displayName,
    combatFunction: 'Attaquant',
    attackTarget: ['enemy'],
    attackRange: [range],
    attackDescription: 'Test de nature. Inflige {$totalDamage} à la cible.',
    attacknature: [nature],
    tacticalConsequence: [],
    baseDamage: 0,
    ratio: { physicalDamage: 0.5, magicalDamage: 0.5 },
    preparationTime, executionTime, recoveryTime: 1000, cooldown: 2000,
    effets: ['none'],
    attackAsset: './media/assets/spells/tir',
    castingAsset: './media/assets/effects/castingfx-base.gif',
  };
}

export const adminAttackDetails = [
  testShot('shot-p-r', 'Tir physique à distance', 'physicalDamage', 'range', 1000, 10000),
  testShot('shot-p-c', 'Tir physique au contact', 'physicalDamage', 'melee', 1000, 3000),
  testShot('shot-m-c', 'Tir magique au contact', 'magicalDamage', 'melee', 1000, 3000),
  testShot('shot-m-r', 'Tir magique à distance', 'magicalDamage', 'range', 10000, 10000),
  testShot('shot-h-r', 'Tir hybride à distance', 'hybridalDamage', 'range', 1000, 10000),
  testShot('shot-h-c', 'Tir hybride au contact', 'hybridalDamage', 'melee', 1000, 3000),
  testShot('shot-b-r', 'Tir perçant à distance', 'piercingDamage', 'range', 10000, 3000, 'a14'),
];

const adminKeys = new Set(adminAttackDetails.flatMap(attack => [attack.functionName, attack.attackId]));

export function isAdminAttack(attack) {
  if (typeof attack === 'string') return adminKeys.has(attack);
  return attack?.adminOnly === true || adminKeys.has(attack?.functionName)
    || adminKeys.has(attack?.attackKey) || adminKeys.has(attack?.attackId);
}
