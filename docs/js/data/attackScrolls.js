import { scrollAttacks } from './attackList.js';
import { SCROLL_POWER } from './equipmentPowerReference.js';

// Separate offers keep the scrolls out of ordinary shops and random loot.
// The i8 prefix reserves numeric serials for the existing item drag protocol.
export const attackScrolls = scrollAttacks.map(attack => ({
  serial: 'i8' + attack.attackId.slice(1).padStart(3, '0'),
  functionName: 'attackScroll',
  scrollAttackId: attack.attackId,
  displayName: 'Parchemin · ' + attack.displayName,
  itemDescription: attack.attackDescription
    .replaceAll('{$totalDamage}', 'des dégâts')
    .replaceAll('{totalExecutionDamage} PV', 'des PV')
    .replaceAll('{totalExecutionDamage} dégâts', 'des dégâts')
    .replace('de niveau {profanationLevel} {profanationCalculation}', 'dont le niveau dépend du lanceur'),
  itemAsset: attack.attackAsset + '-ld.jpg',
  itemType: ['consumable', 'attack-scroll'],
  itemTarget: ['ally'],
  effets: ['itemLearnAttack'],
  battleUsable: false,
  itemCost: SCROLL_POWER[attack.attackId],
}));

export function getScrollAttack(item) {
  const scroll = attackScrolls.find(entry => entry.serial === item?.serial);
  if (!scroll || scroll.scrollAttackId !== item.scrollAttackId) return null;
  return scrollAttacks.find(attack => attack.attackId === scroll.scrollAttackId) || null;
}
