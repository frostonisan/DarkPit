import { createLifeBars } from '../rendering/lifeBars.js';
import { createLifeCounter, createArmorCounter, createMovementCounter } from '../rendering/resourceCounters.js';

export function createEntityResourceSummary(entite, { header = null } = {}) {
    const root = document.createElement('div');
    root.className = 'codex-entite-infos entity-resource-summary';
    if (header) root.append(header);

    const movement = createMovementCounter(entite);
    const armor = createArmorCounter(entite);
    if (movement) root.append(movement);
    if (armor) root.append(armor);

    const hp = document.createElement('div');
    hp.classList.add('headsup-HP-container', entite.side || 'A', entite.type);
    hp.id = `headsup-HP-container_${entite.id}`;
    const bars = createLifeBars(entite);
    if (bars) {
        bars.id = `HeadsupLifeBars_${entite.id}`;
        bars.classList.add('headsup');
        hp.append(bars);
    }
    root.append(hp);
    const lives = createLifeCounter(entite);
    if (lives) root.append(lives);
    return root;
}
