import { getBoardHex, planEntityPlacements, refreshHexOccupancy } from './occupancy.js';

// Reservations are fixed board objects, including every secondary cell. They
// block ordinary moves, swaps and pushes through the same placement rules.
export function reinforcementCells(entity, hex, { restoring = false } = {}) {
    if (!hex?.isConnected || !hex.matches('#hexGrid .hex[data-position]')) return null;
    const plan = planEntityPlacements([{ entity, hex }], { allowGroundConsumables: true, push: restoring });
    return plan.valid ? plan.moves.get(String(entity.id)).members : null;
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
