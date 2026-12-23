import { getAvailablePlayerExperience } from '../storage/playerState.js';
import { setDOMText } from './displayBatch.js';

function fitCounterWidth(value) {
    value.style.removeProperty('--counter-font-size');
    // Measure in game pixels, independent of the shell's scale and rotation.
    const available = value.clientWidth;
    const required = value.scrollWidth;
    if (available && required > available) {
        const maximum = parseFloat(getComputedStyle(value).fontSize);
        const size = Math.floor(maximum * (available - 1) / required * 10) / 10;
        value.style.setProperty('--counter-font-size', `${size}px`);
    }
}

function fitCounterLabel(value) {
    fitCounterWidth(value);
    if (document.fonts.status === 'loading') {
        const label = value.textContent;
        document.fonts.ready.then(() => {
            if (value.isConnected && value.textContent === label) fitCounterWidth(value);
        });
    }
}

export function updateDayValue(value, day = value?.textContent) {
    if (!value) return;
    setDOMText(value, day);
    if (value.closest('.player-bar:has(> .menu-player-icons)')) fitCounterLabel(value);
}

export function updateExperienceDisplay(experience = getAvailablePlayerExperience()) {
    const score = document.getElementById('score');
    if (!score) return;
    const label = `${Number(experience).toLocaleString('fr-FR')} XP`;
    if (!score.closest('.player-bar:has(> .menu-player-icons)')) {
        setDOMText(score, label);
        return;
    }

    // The combat HUD replaces #score's contents with plain text, including in admin mode.
    let value = score.querySelector('.xp-value');
    if (value?.textContent === label) return;
    if (!value) {
        value = document.createElement('span');
        value.className = 'xp-value';
        score.replaceChildren(value);
    }
    setDOMText(value, label);
    fitCounterLabel(value);
}
