import { scenarios } from '../data/boardList.js';
import { createBoardGeometry, entitySizeInCells, footprintCells } from './model.js';

export const specialRoles = ['tank', 'mage', 'fantassin'];
export const roleLimit = 3;
export const medium = scenarios[1];
export const campWidth = Math.floor(medium.cols * .4);
export const dummyCell = { row: Math.floor((medium.rows - 1) / 2), col: medium.cols - 1 - Math.floor(campWidth / 2) };
const key = (row, col) => row + ':' + col;
const source = createBoardGeometry(Array.from({ length: medium.rows * campWidth }, (_, index) => {
    const row = Math.floor(index / campWidth), col = index % campWidth;
    return { id: key(row, col), row, col };
}));

export function setCellRole(draft, cell, role) {
    if (!source.byId.has(cell)) return false;
    if (role === 'gueux') delete draft.roles[cell];
    else if (specialRoles.includes(role) && Object.values(draft.roles).filter(r => r === role).length < roleLimit) {
        draft.roles[cell] = role;
    } else return false;
    return true;
}

const members = (geometry, unit, anchor) =>
    footprintCells(geometry, anchor, entitySizeInCells(unit), unit.footprint);

export function compositionOccupants(draft, army) {
    const occupied = new Map();
    for (const unit of army) {
        const anchor = draft.positions[unit.id];
        if (!anchor) continue;
        const cells = members(source, unit, anchor);
        if (!cells.length || cells.some(cell => occupied.has(cell))) return null;
        cells.forEach(cell => occupied.set(cell, unit));
    }
    return occupied;
}

// A move (including a swap) is atomic even when either unit spans multiple cells.
export function moveUnit(draft, army, unit, cell) {
    const previous = draft.positions[unit.id];
    const other = compositionOccupants(draft, army).get(cell);
    const positions = { ...draft.positions };
    if (cell == null) delete positions[unit.id];
    else if (!source.byId.has(cell)) return false;
    else {
        if (other && other !== unit) {
            if (previous) positions[other.id] = previous;
            else delete positions[other.id];
        }
        positions[unit.id] = cell;
    }
    if (!compositionOccupants({ positions }, army)) return false;
    draft.positions = positions;
    return true;
}

export function createComposition(saved, army) {
    const draft = { roles: {}, positions: {} };
    for (const [cell, role] of Object.entries(saved?.roles || {})) setCellRole(draft, cell, role);
    const occupied = new Set();
    for (const unit of army) {
        const anchor = saved?.positions?.[unit.id];
        if (!source.byId.has(anchor)) continue;
        const cells = members(source, unit, anchor);
        if (!cells.length || cells.some(cell => occupied.has(cell))) continue;
        draft.positions[unit.id] = anchor;
        cells.forEach(cell => occupied.add(cell));
    }
    return draft;
}

// Scale depth separately for each row so clipped levels retain front and back lines.
export function projectComposition(saved, army, geometry, camp, blocked = []) {
    const draft = createComposition(saved, army);
    const positions = new Map(), roles = new Map();
    const available = geometry.cells.filter(cell => camp.has(cell.id));
    const maxRow = Math.max(...available.map(cell => cell.row));
    const lastCol = new Map();
    for (const { row, col } of available) lastCol.set(row, Math.max(lastCol.get(row) || 0, col));
    function nearest(origin) {
        const { row, col } = source.byId.get(origin);
        const distance = cell => (cell.row - row * maxRow / (medium.rows - 1)) ** 2
            + (cell.col - col * lastCol.get(cell.row) / (campWidth - 1)) ** 2;
        return [...available].sort((a, b) => distance(a) - distance(b));
    }
    const units = army.filter(unit => draft.positions[unit.id])
        .sort((a, b) => entitySizeInCells(b) - entitySizeInCells(a));
    const occupied = new Set(blocked), mapped = new Map();
    for (const unit of units) {
        const origin = draft.positions[unit.id];
        const from = members(source, unit, origin);
        for (const cell of nearest(origin)) {
            const to = members(geometry, unit, cell.id);
            if (!to.length || to.some(id => !camp.has(id) || occupied.has(id))) continue;
            positions.set(unit, cell.id);
            to.forEach((id, i) => {
                occupied.add(id);
                mapped.set(from[i], id);
            });
            break;
        }
    }
    for (const [origin, id] of mapped) {
        if (draft.roles[origin]) roles.set(id, draft.roles[origin]);
    }
    for (const [origin, role] of Object.entries(draft.roles)) {
        if (mapped.has(origin)) continue;
        const options = nearest(origin).filter(cell => !roles.has(cell.id));
        const cell = options.find(candidate => !occupied.has(candidate.id)) || options[0];
        if (cell) roles.set(cell.id, role);
    }
    return { positions, roles };
}
