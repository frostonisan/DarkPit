import { ensureMovementState } from '../combat/movementCharges.js';
import { determineClasse } from '../combat/attackResolution.js';

import { entites } from '../entities/battleRoster.js';
import { commitEntityPlacements } from './placement.js';
import { entityFootprint, footprintRole, planEntityPlacements } from './occupancy.js';
import { entitySizeInCells } from './model.js';
import { refreshStageAccess } from '../app/stageAccess.js';

import { isNonLordCombatant } from '../entities/identity.js';
import { clearBattleTargetDisplays, updateEntityAttackTargetDisplay } from "../rendering/hud.js";

// COMPTAGE DES ROLES
export let GlobalCombatantRoles = {
    sideA: [],
    sideB: []
};

export function logPositionsAndAnalyze() {
    return positionnerEntites();
}

// POSITION DANS LE DOM
export function positionnerEntites(newEntite = null, { previousCoordinates = new Map() } = {}) {
    const hexes = [...document.querySelectorAll('#hexGrid .hex[data-position]')];
    if (!hexes.length) return [];
    const byPosition = new Map(hexes.map(hex => [hex.dataset.position, hex]));
    const entries = (newEntite ? [newEntite] : entites)
        .map(entity => ({ entity, element: document.getElementById(`Box_Entite_${entity.id}`) })).filter(e => e.element);
    const movingIds = new Set(entries.map(({entity}) => String(entity.id))), occupied = new Set(), assignments = new Map();
    const sideClass = entity => entity.side === 'A' ? 'SideA' : entity.side === 'B' ? 'SideB' : 'Neutral';
    const allowed = (entity, hex) => hex.classList.contains(sideClass(entity)) || hex.classList.contains('Neutral');
    for (const other of entites) {
        if (movingIds.has(String(other.id))) continue;
        entityFootprint(other).forEach(hex => occupied.add(hex));
    }
    for (const hex of hexes) if (hex.classList.contains('consommable-summoned') || hex.querySelector(':scope > .battle-element, :scope > [data-occupies-hex="true"]')) occupied.add(hex);
    const fits = (entity, hex) => {
        const cells = entityFootprint(entity, hex);
        return cells.length && cells.every(cell => !occupied.has(cell) && allowed(entity, cell));
    };
    const reserve = (entity, hex) => { assignments.set(entity, hex); entityFootprint(entity, hex).forEach(cell => occupied.add(cell)); };
    for (const {entity} of entries) {
        const hex = byPosition.get(entity.position);
        const canKeep = hex && (hex.classList.contains(sideClass(entity)) || (hex.classList.contains('Neutral') &&
            (newEntite || previousCoordinates.get(entity.position)?.side === 'Neutral' || document.getElementById(`Box_Entite_${entity.id}`)?.parentElement === hex)));
        if (canKeep && fits(entity, hex)) reserve(entity, hex);
    }
    for (const {entity} of entries) {
        if (assignments.has(entity)) continue;
        const current = byPosition.get(entity.position), own = hexes.filter(hex => hex.classList.contains(sideClass(entity)));
        const origin = previousCoordinates.get(entity.position) || (current && {row:Number(current.dataset.row), col:Number(current.dataset.col)}) || {
            row:own.reduce((n,h)=>n+Number(h.dataset.row),0)/(own.length||1), col:own.reduce((n,h)=>n+Number(h.dataset.col),0)/(own.length||1)
        };
        const distance = hex => (Number(hex.dataset.col)+(Number(hex.dataset.row)%2)/2-origin.col-(origin.row%2)/2)**2 + .75*(Number(hex.dataset.row)-origin.row)**2;
        const available = own.filter(hex => fits(entity,hex)).sort((a,b)=>distance(a)-distance(b));
        const roles = (Array.isArray(entity.role)?entity.role:[entity.role]).map(role=>role==='gueux'?'neutre':role);
        let target = roles.map(role=>available.find(hex=>hex.dataset.role===role)).find(Boolean) || available[0];
        target ||= hexes.filter(hex=>hex.classList.contains('Neutral')&&fits(entity,hex)).sort((a,b)=>distance(a)-distance(b))[0];
        if (!target) { console.warn('Aucun placement complet pour', entity.name || entity.id); return []; }
        reserve(entity,target);
    }
    if (!assignments.size) return [];
    const plan = planEntityPlacements([...assignments].map(([entity,hex])=>({entity,hex})));
    return commitEntityPlacements(plan) ? [...assignments.keys()] : [];
}

// POSITIONNEMENT ET CALCUL
export function handlePositionsAndLogs() {
    return positionnerEntites();
}

// ECOUTEUR DEVENEMENT POUR MODIFICATION DE ROLES
	// ACTUALISTATION DU STOCKAGE DANS LA VARIABLE POUR LES SBIRES
export function updateCombatantRoleIndex() {
GlobalCombatantRoles = {
    sideA: entites
        .filter(entite => 
            entite.side === 'A' && 
            (entite.stats.HP?.current > 0 || entite.life > 0) && 
            isNonLordCombatant(entite)
        )
        .map(entite => ({
            name: entite.name || entite.type,
            role: entite.role || 'aucun',
            id: entite.id || 'inconnue',
            classe: entite.classe || 'aucune',
            type: entite.type
        })),

    sideB: entites
        .filter(entite => 
            entite.side === 'B' && 
            (entite.stats.HP?.current > 0 || entite.life > 0) && 
            isNonLordCombatant(entite)
        )
        .map(entite => ({
            name: entite.name || entite.type,
            role: entite.role || 'aucun',
            id: entite.id || 'inconnue',
            classe: entite.classe || 'aucune',
            type: entite.type
        }))
};

    // console.log('Rôles des combattants pour chaque côté:', GlobalCombatantRoles);
}

// Mettre à jour les classes pour toutes les entités
export function updateEntiteClasses() {
    entites.forEach(entite => determineClasse(entite));
}

export function updateCombatantTargetZones() {
    refreshStageAccess();
    const roleCounts = { sideA: {}, sideB: {} };
    for (const entity of entites) {
        if (entity.isDEAD) continue;
        const counts = roleCounts[`side${entity.side}`];
        if (counts && isNonLordCombatant(entity)) counts[entity.role] = (counts[entity.role] || 0) + 1;
        updateEntityAttackTargetDisplay(entity);
    }
    return roleCounts;
}

export function observeRoleChanges() {
    const observer = new MutationObserver(mutations => {
        let roleChanged = false;

        mutations.forEach(mutation => {
            if (mutation.type === 'attributes' && mutation.attributeName === 'class') {
                const target = mutation.target;
                const newRoleClass = Array.from(target.classList).find(cls => cls.startsWith('role-'));
                if (newRoleClass) {
                    const roleName = newRoleClass.split('-')[1];
                    const entityId = target.id.slice(target.id.lastIndexOf('_') + 1);

                    // Utiliser les priorités correctes en fonction du rôle et de la classe
                    const entite = entites.find(entite => entite.id == entityId);
                    if (entite) {
                        entite.role = roleName;
                        roleChanged = true;
                    }

                    // Mettre à jour la classe de l'élément ScanEntity
                    const entityScan = document.getElementById(`ScanEntity_${entityId}`);
                    if (entityScan) {
                        entityScan.classList.add('entite-details', roleName);

                    }
                }
            }
        });

        // Mettre à jour l'index des combattants une seule fois après toutes les mutations.
        if (roleChanged) {
            updateCombatantRoleIndex();
            updateCombatantTargetZones();
        }
    });

    const boxes = document.querySelectorAll('.entite-box');
    boxes.forEach(box => observer.observe(box, { attributes: true }));
}

window.addEventListener('entityCombatSideChanged', () => {
    clearBattleTargetDisplays();
    updateCombatantRoleIndex();
    updateCombatantTargetZones();
});

// Charges de deplacement : initialisation, recharge et consommation sans affichage.

function initializeMovementStateAtBattleStart(entite) {
  const movement = ensureMovementState(entite, { reset: true });
  return movement;
}

export function initializeAllMovementStatesAtBattleStart(entityList = entites) {
  if (!Array.isArray(entityList)) return [];
  return entityList.map(entite => initializeMovementStateAtBattleStart(entite));
}

export { determineClasse } from '../combat/attackResolution.js';

export {
  ensureMovementState, refillEntityMovement, attemptMovementMarathon, attemptMovementTrailer,
  consumeEntityMovement,
} from '../combat/movementCharges.js';
