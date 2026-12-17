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

// Only a new level may retry from an empty formation. Try the largest shapes
// first, leaving the shared neutral strip available to either camp.
function packInitialFormation(entries, hexes, occupied, allowed) {
    const demand = new Map();
    for (const {entity} of entries) {
        demand.set(entity.side, (demand.get(entity.side) || 0) + entitySizeInCells(entity));
    }
    for (const [side, count] of demand) {
        if (count > hexes.filter(hex => !occupied.has(hex) && allowed({side}, hex)).length) return [];
    }
    const groups = entries.map(({entity}) => {
        const size = entitySizeInCells(entity);
        const roles = (Array.isArray(entity.role) ? entity.role : [entity.role])
            .map(role => role === 'gueux' ? 'neutre' : role);
        const options = [];
        for (const hex of hexes) {
            if (!allowed(entity, hex)) continue;
            const cells = size === 1 ? [hex] : entityFootprint(entity, hex);
            if (cells.length !== size || cells.some(cell => occupied.has(cell) || !allowed(entity, cell))) continue;
            const neutral = cells.filter(cell => cell.classList.contains('Neutral')).length;
            // Pack from each outer edge to avoid splitting a row into unusable gaps.
            const edge = size === 1 ? 0 : Number(hex.dataset.col) * (entity.side === 'B' ? -1 : 1);
            const preference = hex.dataset.position === entity.position ? 0 : roles.includes(hex.dataset.role) ? 1 : 2;
            options.push({hex, cells, neutral, edge, preference});
        }
        options.sort((a,b) => a.neutral - b.neutral || a.edge - b.edge || a.preference - b.preference);
        return {entity, size, options};
    }).sort((a,b) => b.size - a.size || a.options.length - b.options.length);
    if (groups.some(group => !group.options.length)) return [];

    // A one-cell unit can use any remaining cell of its camp, then neutral.
    // Backtrack only on multi-cell choices, with a bound for impossible layouts.
    const requests = [];
    let remaining = 20000;
    function fit(index) {
        if (index === groups.length) return true;
        const {entity, size, options} = groups[index];
        for (const {hex, cells} of options) {
            if (cells.some(cell => occupied.has(cell))) continue;
            if (size > 1 && --remaining < 0) return false;
            cells.forEach(cell => occupied.add(cell));
            requests.push({entity, hex});
            if (fit(index + 1)) return true;
            requests.pop();
            cells.forEach(cell => occupied.delete(cell));
            if (size === 1 || remaining < 0) break;
        }
        return false;
    }
    return fit(0) && commitEntityPlacements(planEntityPlacements(requests))
        ? requests.map(({entity}) => entity) : [];
}

// POSITION DANS LE DOM

export function positionnerEntites(
    newEntite = null,
    {
        previousCoordinates = new Map(),
        preferredPositions = null,
        preserveCoordinates = false,
        compact = false
    } = {}
) {
    const hexes = [
        ...document.querySelectorAll('#hexGrid .hex[data-position]')
    ];

    if (!hexes.length) return [];

    const byPosition = new Map(
        hexes.map(hex => [hex.dataset.position, hex])
    );

    const byCoordinates = new Map(
        hexes.map(hex => [
            `${hex.dataset.row}:${hex.dataset.col}`,
            hex
        ])
    );

    const entries = (newEntite ? [newEntite] : entites)
        .map(entity => ({
            entity,
            element: document.getElementById(`Box_Entite_${entity.id}`)
        }))
        .filter(e => e.element);

    const movingIds = new Set(
        entries.map(({ entity }) => String(entity.id))
    );

    const occupied = new Set();
    const assignments = new Map();

    const sideClass = entity =>
        entity.side === 'A' ? 'SideA'
        : entity.side === 'B' ? 'SideB'
        : 'Neutral';

    const allowed = (entity, hex) =>
        hex.classList.contains(sideClass(entity)) ||
        hex.classList.contains('Neutral');

    // Conservation des occupations existantes.
    for (const other of entites) {

        if (movingIds.has(String(other.id))) continue;

        entityFootprint(other).forEach(
            hex => occupied.add(hex)
        );
    }

    for (const hex of hexes) {

        if (
            hex.classList.contains('consommable-summoned') ||
            hex.querySelector(
                ':scope > .battle-element, :scope > [data-occupies-hex="true"]'
            )
        ) {
            occupied.add(hex);
        }
    }

    if (compact) return packInitialFormation(entries, hexes, occupied, allowed);

    // Vérification complète de l'empreinte.
    const fits = (entity, hex) => {

        const cells = entityFootprint(entity, hex);

        return cells.length &&
            (
                !preserveCoordinates ||
                cells.length === entitySizeInCells(entity)
            ) &&
            cells.every(cell =>
                cell &&
                !occupied.has(cell) &&
                allowed(entity, cell)
            );
    };

    const reserve = (entity, hex) => {

        assignments.set(entity, hex);

        entityFootprint(entity, hex).forEach(
            cell => occupied.add(cell)
        );
    };

    // Recherche par coordonnées lors d'un changement de hLimit.
    const getCurrentHex = entity => {
        if (preferredPositions && entity.side === 'A') {
            return byPosition.get(preferredPositions.get(entity));
        }

        if (!preserveCoordinates) {
            return byPosition.get(entity.position);
        }

        const previous = previousCoordinates.get(entity.position);

        return previous
            ? byCoordinates.get(`${previous.row}:${previous.col}`)
            : undefined;
    };

    const canKeep = (entity, hex) =>

        hex && (
            hex.classList.contains(sideClass(entity)) ||
            (
                hex.classList.contains('Neutral') &&
                (
                    newEntite ||
                    previousCoordinates.get(entity.position)?.side === 'Neutral' ||
                    document.getElementById(
                        `Box_Entite_${entity.id}`
                    )?.parentElement === hex
                )
            )
        );

    const normalizeRole = role =>
        role === 'gueux' ? 'neutre' : role;

    const getRoles = entity =>
        (Array.isArray(entity.role) ? entity.role : [entity.role])
            .map(normalizeRole);

    // Réutilisation du calcul de rôle des entités multicases.
    const getHexRole = (entity, hex) =>

        preserveCoordinates && entitySizeInCells(entity) > 1

            ? normalizeRole(
                footprintRole(
                    entityFootprint(entity, hex),
                    entity.role
                )
            )

            : hex.dataset.role;

    // Recherche d'une nouvelle position.
    const findTarget = entity => {

        const current = getCurrentHex(entity);

        const own = hexes.filter(
            hex => hex.classList.contains(sideClass(entity))
        );

        const origin =
            previousCoordinates.get(entity.position) ||
            (
                current && {
                    row: Number(current.dataset.row),
                    col: Number(current.dataset.col)
                }
            ) ||
            {
                row: own.reduce(
                    (n, h) => n + Number(h.dataset.row), 0
                ) / (own.length || 1),

                col: own.reduce(
                    (n, h) => n + Number(h.dataset.col), 0
                ) / (own.length || 1)
            };

        // Conservation du calcul spatial d'origine.
        const distance = hex => (
            Number(hex.dataset.col) +
            (Number(hex.dataset.row) % 2) / 2 -
            origin.col -
            (origin.row % 2) / 2
        ) ** 2 + .75 * (
            Number(hex.dataset.row) - origin.row
        ) ** 2;

        const available = own
            .filter(hex => fits(entity, hex))
            .sort((a, b) => distance(a) - distance(b));

        let target = getRoles(entity)
            .map(role =>
                available.find(
                    hex => getHexRole(entity, hex) === role
                )
            )
            .find(Boolean) || available[0];

        // Zone neutre en dernier recours.
        target ||= hexes
            .filter(hex =>
                hex.classList.contains('Neutral') &&
                fits(entity, hex)
            )
            .sort((a, b) => distance(a) - distance(b))[0];

        return target;
    };

    if (preserveCoordinates) {

        // HLIMIT : priorité aux entités les plus volumineuses.
        entries.sort((a, b) =>
            entitySizeInCells(b.entity) -
            entitySizeInCells(a.entity)
        );

        for (const { entity } of entries) {

            const current = getCurrentHex(entity);

            const target =
                canKeep(entity, current) &&
                fits(entity, current) &&
                getRoles(entity).includes(
                    getHexRole(entity, current)
                )

                    ? current
                    : findTarget(entity);

            if (!target) {
                console.warn(
                    'Aucun placement complet pour',
                    entity.name || entity.id
                );
                return [];
            }

            reserve(entity, target);
        }

    } else {

        // COMPORTEMENT ORIGINAL.
        for (const { entity } of entries) {

            const hex = getCurrentHex(entity);

            if (canKeep(entity, hex) && fits(entity, hex)) {
                reserve(entity, hex);
            }
        }

        for (const { entity } of entries) {

            if (assignments.has(entity)) continue;

            const target = findTarget(entity);

            if (!target) {
                console.warn(
                    'Aucun placement complet pour',
                    entity.name || entity.id
                );
                return [];
            }

            reserve(entity, target);
        }
    }

    if (!assignments.size) return [];

    // Validation et application par le moteur existant.
    const plan = planEntityPlacements(
        [...assignments].map(([entity, hex]) => ({
            entity,
            hex
        }))
    );

    return commitEntityPlacements(plan)
        ? [...assignments.keys()]
        : [];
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
