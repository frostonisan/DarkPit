import { getBoardHex, planEntityPlacements, refreshHexOccupancy } from './occupancy.js';
import { hexesSideA, hexesSideB } from './hexRegistry.js';
import { getOriginalCombatSide } from '../combat/control.js';

export function reinforcementCellRule(entity) {
    const side = getOriginalCombatSide(entity);
    // The planner also checks displaced occupants. Only the reinforcement is deploying.
    return (unit, cell) => unit !== entity
        || ((side === 'A' || side === 'B') && cell.classList.contains('Side' + side));
}

// Reservations are fixed board objects, including every secondary cell. They
// block ordinary moves, swaps and pushes through the same placement rules.
export function reinforcementCells(entity, hex, { restoring = false } = {}) {
    if (!hex?.isConnected || !hex.matches('#hexGrid .hex[data-position]')) return null;
    const plan = planEntityPlacements([{ entity, hex }], {
        allowedCell: reinforcementCellRule(entity), allowGroundConsumables: true, push: restoring
    });
    return plan.valid ? plan.moves.get(String(entity.id)).members : null;
}

// Keep blocked anchors in the preview so the view can notice when they become free.
export function reinforcementPlacements(entity) {
    const side = getOriginalCombatSide(entity);
    const camp = side === 'A' ? hexesSideA : side === 'B' ? hexesSideB : [];
    return new Map(camp.map(hex => [hex, reinforcementCells(entity, hex)]));
}

export function reserveCells(cells, position) {
    const markers = cells.map(cell => {
        const marker = document.createElement('span');
        marker.className = 'reinforcement-marker';
        marker.dataset.occupiesHex = 'true';
        marker.dataset.position = cell.dataset.position;
        if (marker.dataset.position === position) marker.classList.add('war-horn');
        cell.append(marker);
        refreshHexOccupancy(cell);
        return marker;
    });
    return () => {
        for (const marker of markers) {
            const cell = marker.parentElement;
            marker.remove();
            if (cell) refreshHexOccupancy(cell);
        }
    };
}

export function restoreReservation(entity, position) {
    const cells = reinforcementCells(entity, getBoardHex(position), { restoring: true });
    return cells && reserveCells(cells, position);
}
