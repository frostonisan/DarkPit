import { getAvailablePlayerExperience } from '../storage/playerState.js';

export function updateExperienceDisplay(experience = getAvailablePlayerExperience()) {
    const scoringDiv = document.getElementById('score');
    if (scoringDiv) {
        const label = `${Number(experience).toLocaleString('fr-FR')} XP`;
        scoringDiv.textContent = label;
        scoringDiv.classList.toggle('long-xp', label.length > 15);
    }
}
