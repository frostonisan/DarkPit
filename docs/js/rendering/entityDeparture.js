import { removeCombatVisualAfter } from '../combat/clock.js';

// One finite animation per visible part, only when an entity leaves. The pause
// snapshot owns WAAPI progress/delays and combatRemoveAt owns HUD expiration.
export function playRunawayDeparture(entity) {
  const fadeDuration = 400, departureDuration = 2000;
  const hud = ['hudIngame_', 'headsup-container_']
    .map(prefix => document.getElementById(prefix + entity.id)).filter(Boolean);
  const departing = [['Animationsprite_', 100], ['effectsContainer_', -100]]
    .map(([prefix, distance]) => ({ node: document.getElementById(prefix + entity.id), distance }))
    .filter(part => part.node);
  const parts = [...hud.map(node => ({ node })), ...departing];
  const starts = parts.map(({ node, distance }) => {
    const style = getComputedStyle(node);
    return { node, distance, opacity: style.opacity, transform: style.transform };
  });
  for (const { node, distance, opacity, transform } of starts) {
    if (distance === undefined) {
      node.inert = true;
      node.animate([{ opacity }, { opacity: 0 }], { duration: fadeDuration, easing: 'ease', fill: 'both' });
      removeCombatVisualAfter(node, fadeDuration);
    } else {
      node.animate([{ opacity, transform }, { opacity: 0, transform: `translateX(${distance}px)` }],
        { delay: fadeDuration, duration: departureDuration, easing: 'ease', fill: 'both' });
    }
  }
  return fadeDuration + departureDuration;
}
