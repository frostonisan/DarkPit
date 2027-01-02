import { cachedResourceUrl } from '../data/loaderList.js';

export function createReinforcementSlot(index) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'reinforcement-slot';
    button.dataset.reinforcement = index;
    const image = document.createElement('img');
    image.alt = '';
    image.draggable = false;
    button.append(image);
    return button;
}

export function displayReinforcementSlot(button, unit, state = '') {
    const id = unit ? String(unit.id) : '';
    if ((button.dataset.unit || '') === id && button.dataset.state === state) return;
    button.dataset.state = state;
    const title = 'Renfort ' + (Number(button.dataset.reinforcement) + 1);
    button.title = title + ' · ' + (unit ? unit.nickname || unit.name : 'Libre') + (unit && state ? ' · ' + state : '');
    button.setAttribute('aria-label', button.title);
    button.draggable = !!unit && !state;
    const image = button.firstElementChild;
    image.hidden = !unit;
    if (unit) {
        button.dataset.unit = id;
        image.src = cachedResourceUrl(unit.sprite || unit.portrait);
    } else {
        delete button.dataset.unit;
        image.removeAttribute('src');
    }
}
