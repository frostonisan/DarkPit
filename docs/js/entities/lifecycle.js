import { entites, removedEntities } from './battleRoster.js';
import { releaseEntityFootprint } from '../rendering/footprints.js';
import { removeCombatVisualAfter } from '../combat/clock.js';
import { setTimeout } from '../combat/clock.js';
import { playRunawayDeparture } from '../rendering/entityDeparture.js';
import { endEntityBattleRole } from '../storage/combatLedger.js';

export function RemoveEntite(entite, mode = null) {
    if (!entite || !entite.id) {
        console.warn('RemoveEntite : entité invalide ou sans ID.');
        return;
    }

    const entiteIndex = entites.findIndex(e => e.id === entite.id);
    releaseEntityFootprint(entite);
    if (entiteIndex !== -1) {
        endEntityBattleRole(entite, { pause: true });
        const removedEntity = entites.splice(entiteIndex, 1)[0];
        removedEntities.push(removedEntity);
        console.log(`🗑️ RemoveEntite : ${removedEntity.name || removedEntity.id} supprimée du tableau.`);
    } else {
        console.warn(`RemoveEntite : ${entite.id} non trouvée dans le tableau.`);
    }

    const box = document.getElementById(`Box_Entite_${entite.id}`);

    if (box) {
        if (mode === 'runaway') {
            entite.isInvincible = true;
            const duration = playRunawayDeparture(entite);
            removeCombatVisualAfter(box, duration);
            setTimeout(() => {
                box.remove();
                entite.isInvincible = false;
                console.log(`✴️ RemoveEntite (runaway) : Box_Entite_${entite.id} retirée du DOM.`);
            }, duration);
        } else {
            box.remove();
            console.log(`✅ RemoveEntite : Box_Entite_${entite.id} retirée du DOM.`);
        }
    } else {
        console.warn(`⚠️ RemoveEntite : Box_Entite_${entite.id} introuvable.`);
    }
}
