import { loadArmyComposition } from '../storage/gameSession.js';
import { getBoardGeometry } from '../rendering/boardAdapter.js';
import { createFormation, projectComposition, trainingSlot } from './composition.js';
import { boardOccupancy, planEntityPlacements } from './occupancy.js';
import { commitEntityPlacements } from './placement.js';
import { isEntiteAlive } from '../entities/identity.js';

// Called only for a new formation. Movement, resize and resume keep their live positions.
export function prepareComposition(grid, entities) {
    if (window.levelRunning === 'admin') return null;
    const saved = loadArmyComposition();
    if (!saved) return null;
    return { positions: applyTerrain(grid, entities, saved), required: !saved.automatic };
}

function applyTerrain(grid, entities, saved, blocked = []) {
    const { model, cells } = getBoardGeometry(grid);
    const camp = cells.filter(hex => hex.classList.contains('SideA'));
    const army = entities.filter(unit => unit.side === 'A');
    const projection = projectComposition(createFormation(saved, army), army,
        model, new Set(camp.map(hex => hex.dataset.position)), blocked);
    if (!projection) return null;
    const { positions, roles } = projection;
    const training = window.levelRunning === 'composition';
    for (const hex of training ? cells : camp) {
        const enemy = training && hex.classList.contains('SideB');
        const assigned = enemy ? trainingSlot(hex.dataset.row + ':' + hex.dataset.col)?.role : roles.get(hex.dataset.position);
        const role = !assigned || assigned === 'gueux' ? 'neutre' : assigned;
        if (role === hex.dataset.role) continue;
        hex.classList.remove(hex.dataset.role + '-role');
        hex.querySelector('.socle').classList.replace(hex.dataset.role, role);
        hex.dataset.role = role;
        const details = hex.querySelector('.hex-details');
        details.querySelector('.hex-role-detail')?.remove();
        if (role !== 'neutre') {
            hex.classList.add(role + '-role');
            const label = document.createElement('span');
            label.className = 'hex-role-detail';
            label.textContent = role.toUpperCase();
            details.prepend(label);
        }
    }
    return positions;
}

// An event can start another fight without loading a level. Leave fixed objects,
// opponents and allies without an assigned slot on their current hexes.
export function redeployAfterVictory(grid, entities) {
    if (!grid || window.levelRunning === 'admin') return;
    const saved = loadArmyComposition();
    if (!saved) return;
    const registry = boardOccupancy(grid);
    const squad = entities.filter(unit => unit.side === 'A' && !unit.hasFled && isEntiteAlive(unit)
        && registry.model.occupants.has(String(unit.id)));
    const assigned = new Set(squad.filter(unit => saved.positions?.[unit.id]).map(unit => String(unit.id)));
    const blocked = [];
    for (const occupant of registry.model.occupants.values()) {
        if (!assigned.has(occupant.id)) blocked.push(...occupant.members);
    }
    const positions = applyTerrain(grid, squad, saved, blocked);
    if (!positions) return; // A fixed obstacle prevents redeployment on this live board.
    const moves = squad.map(entity => ({ entity, hex: registry.geometry.byPosition.get(positions.get(entity) || entity.position) }));
    if (moves.length) commitEntityPlacements(planEntityPlacements(moves));
}
