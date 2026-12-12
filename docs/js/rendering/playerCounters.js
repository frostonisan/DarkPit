import { getAvailablePlayerExperience } from '../storage/playerState.js';

export function updateExperienceDisplay(experience = getAvailablePlayerExperience()) {
    const scoringDiv = document.getElementById('score');
    if (scoringDiv) {
        scoringDiv.textContent = `Experience : ${experience}`;
    }
}
