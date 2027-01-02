import { scenarios } from '../data/boardList.js';
import { createBoardGeometry, entitySizeInCells, footprintCells } from './model.js';

export const specialRoles = ['tank', 'mage', 'fantassin'];
export const roleLimit = 3;
export const medium = scenarios[1];
const enemyLines = ['tank', 'fantassin', 'mage'];
const enemyWidth = enemyLines.length;
export const campWidth = medium.cols - enemyWidth;
export const dummyCell = { row: Math.floor((medium.rows - 1) / 2), col: campWidth + Math.floor(enemyWidth / 2) };
export const dummyLimit = 6;
const key = (row, col) => row + ':' + col;

// The editor and the disposable fight share the same 18 enemy cells.
const enemySlots = new Map();
for (let row = 0; row < medium.rows; row++) {
    for (let col = campWidth; col < medium.cols; col++) {
        enemySlots.set(key(row, col), {
            position: 'hex_' + (row * medium.cols + col + 1),
            role: Math.abs(row - dummyCell.row) <= 1 ? enemyLines[col - campWidth] : 'gueux'
        });
    }
}
export const trainingSlot = cell => enemySlots.get(cell);

export function placeDummy(cells, from, to) {
    if (from != null && !cells.has(from)) return false;
    if (to != null && (!enemySlots.has(to) || cells.has(to))) return false;
    if (from == null && (to == null || cells.size >= dummyLimit)) return false;
    if (from != null) cells.delete(from);
    if (to != null) cells.add(to);
    return true;
}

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
    if (draft.lordId != null && !positions[draft.lordId]) return false;
    if (!compositionOccupants({ positions }, army)) return false;
    draft.positions = positions;
    if (draft.reinforcements) delete draft.reinforcements[unit.id];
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

// Fill from the middle towards the edges. Give wide footprints room before
// placing single units, which can use any remaining cell.
const startingCells = [...source.cells].sort((a, b) => {
    const distance = cell => (cell.row - (medium.rows - 1) / 2) ** 2 + (cell.col - (campWidth - 1) / 2) ** 2;
    return distance(a) - distance(b);
});

function placeAvailable(draft, unit, occupied) {
    for (const cell of startingCells) {
        const cells = members(source, unit, cell.id);
        if (!cells.length || cells.some(id => occupied.has(id))) continue;
        draft.positions[unit.id] = cell.id;
        cells.forEach(id => occupied.add(id));
        return true;
    }
    return false;
}

// The saved formation key lordId identifies the crown holder only.
// Command is independent of the unit's combat type.
export function appointCommander(draft, army, unit) {
    if (!army.includes(unit)) return false;
    if (!draft.positions[unit.id]) {
        const occupied = new Set(compositionOccupants(draft, army).keys());
        if (!placeAvailable(draft, unit, occupied)) return false;
    }
    if (draft.reinforcements) delete draft.reinforcements[unit.id];
    draft.lordId = unit.id;
    return true;
}

export function assignReinforcement(draft, army, unit, slot, capacity) {
    if (!army.includes(unit) || unit.id === draft.lordId || !Number.isInteger(slot)
        || slot < 0 || slot >= capacity) return false;
    const slots = draft.reinforcements;
    const other = army.find(member => slots[member.id] === slot);
    if (other && other !== unit) {
        if (slots[unit.id] == null) return false;
        slots[other.id] = slots[unit.id];
    }
    delete draft.positions[unit.id];
    slots[unit.id] = slot;
    return true;
}

export function validReinforcements(formation, capacity) {
    const used = new Set();
    return Object.fromEntries(Object.entries(formation?.reinforcements || {}).filter(([id, slot]) => {
        if (formation.positions?.[id] || id === String(formation.lordId) || !Number.isInteger(slot)
            || slot < 0 || slot >= capacity || used.has(slot)) return false;
        used.add(slot);
        return true;
    }));
}

export function createFormation(saved, army) {
    const automatic = !saved || saved.automatic === true;
    const draft = createComposition(saved, army);
    draft.name = saved?.name || 'Formation initiale';
    draft.automatic = automatic;
    draft.lordId = null;
    draft.reinforcements = {};
    for (const unit of army) {
        const slot = saved?.reinforcements?.[unit.id];
        if (slot != null && !draft.positions[unit.id]) draft.reinforcements[unit.id] = slot;
    }
    if (!army.length) return draft;
    const commander = army.find(unit => String(unit.id) === String(saved?.lordId))
        || army.find(unit => draft.positions[unit.id]) || army.find(unit => draft.reinforcements[unit.id] == null) || army[0];
    // A changed footprint can invalidate a previously deployed unit's anchor.
    // Only the initial automatic formation also accepts new recruits.
    const squad = army.filter(unit => unit === commander || (draft.reinforcements[unit.id] == null
        && (automatic || source.byId.has(saved.positions?.[unit.id]))));
    const unplaced = squad.filter(unit => !draft.positions[unit.id])
        .sort((a, b) => entitySizeInCells(b) - entitySizeInCells(a));
    if (unplaced.length) {
        const occupied = new Set(compositionOccupants(draft, army).keys());
        for (const unit of unplaced) placeAvailable(draft, unit, occupied);
        if (unplaced.some(unit => !draft.positions[unit.id])
            && squad.reduce((sum, unit) => sum + entitySizeInCells(unit), 0) <= source.cells.length) {
            const groups = squad.map(unit => ({
                unit, size: entitySizeInCells(unit),
                options: startingCells.map(cell => members(source, unit, cell.id)).filter(cells => cells.length)
            })).sort((a, b) => b.size - a.size);
            if (fitGroups(groups, new Set())) {
                occupied.clear();
                for (const { unit, choice } of groups) {
                    if (choice) {
                        draft.positions[unit.id] = choice[0];
                        choice.forEach(cell => occupied.add(cell));
                    } else placeAvailable(draft, unit, occupied);
                }
            }
        }
    }
    if (!appointCommander(draft, army, commander)) {
        draft.lordId = army.find(unit => draft.positions[unit.id])?.id ?? null;
    }
    return draft;
}

// Try a complete layout of the large footprints first. Keep single-cell units
// for the free spaces. Limit backtracking on impossible or irregular boards.
function fitGroups(groups, occupied) {
    let remaining = 12000;
    function fit(index) {
        const group = groups[index];
        if (!group || group.size === 1) return true;
        for (const cells of group.options) {
            if (--remaining < 0) return false;
            if (cells.some(id => occupied.has(id))) continue;
            cells.forEach(id => occupied.add(id));
            const success = fit(index + 1);
            cells.forEach(id => occupied.delete(id));
            if (success) {
                group.choice = cells;
                return true;
            }
        }
        return false;
    }
    return fit(0);
}

// Treat the whole drawing as one footprint. Axial offsets preserve the gaps
// and diagonals even when the anchor moves from an odd row to an even one.
function slideFormation(origins, targets, geometry, camp, blocked) {
    if (origins.size > camp.size) return null;
    const cells = [...origins].map(id => source.byId.get(id));
    const anchor = cells[0];
    const offsets = cells.map(cell => [cell.q - anchor.q, cell.r - anchor.r]);
    for (const target of targets) {
        const ids = footprintCells(geometry, target.id, offsets.length, offsets);
        if (ids.length && ids.every(id => camp.has(id) && !blocked.has(id))) {
            return new Map(cells.map((cell, i) => [cell.id, ids[i]]));
        }
    }
    return null;
}

export function projectComposition(saved, army, geometry, camp, blocked = []) {
    const draft = createComposition(saved, army);
    const positions = new Map(), roles = new Map();
    const deployed = army.filter(unit => draft.positions[unit.id]);
    const roleCells = Object.keys(draft.roles);
    const anchor = draft.positions[saved?.lordId] ?? draft.positions[deployed[0]?.id] ?? roleCells[0];
    if (!anchor) return { positions, roles };
    const unitCells = new Set([anchor, ...compositionOccupants(draft, deployed).keys()]);
    const pattern = new Set([...unitCells, ...roleCells]);
    const available = geometry.cells.filter(cell => camp.has(cell.id));
    const maxRow = Math.max(...available.map(cell => cell.row));
    const lastCol = new Map();
    for (const { row, col } of available) lastCol.set(row, Math.max(lastCol.get(row) || 0, col));
    // Board proportions only guide the search for the anchor of the drawing.
    const keepColumns = maxRow === medium.rows - 1 && [...pattern].every(id => {
        const { row, col } = source.byId.get(id);
        return col <= lastCol.get(row);
    });
    function nearest(origin) {
        const { row, col } = source.byId.get(origin);
        const targetRow = Math.round(row * maxRow / (medium.rows - 1));
        // Move forward or backward on the same line before changing rows.
        const depth = cell => Math.abs(cell.col - (keepColumns ? col : col * lastCol.get(cell.row) / (campWidth - 1)));
        return [...available].sort((a, b) => Math.abs(a.row - targetRow) - Math.abs(b.row - targetRow)
            || depth(a) - depth(b));
    }
    const occupied = new Set(blocked);
    const targets = nearest(anchor);
    let mapped = slideFormation(pattern, targets, geometry, camp, occupied);
    // A player's drawing is indivisible. Let the level try the next board size.
    // Only the automatically generated initial squad may be packed to fit.
    if (!mapped && !saved?.automatic) return null;
    if (!mapped && pattern.size > unitCells.size) {
        mapped = slideFormation(unitCells, targets, geometry, camp, occupied);
    }
    if (!mapped) mapped = packUnits(deployed, draft, saved?.lordId, geometry, camp, occupied, nearest);
    for (const unit of deployed) {
        const id = mapped.get(draft.positions[unit.id]);
        if (id) positions.set(unit, id);
    }
    for (const [origin, id] of mapped) {
        occupied.add(id);
        if (draft.roles[origin]) roles.set(id, draft.roles[origin]);
    }
    for (const origin of roleCells) {
        if (mapped.has(origin)) continue;
        const options = nearest(origin).filter(cell => !roles.has(cell.id));
        const cell = options.find(candidate => !occupied.has(candidate.id)) || options[0];
        if (cell) roles.set(cell.id, draft.roles[origin]);
    }
    return { positions, roles };
}

// Last resort for a board too small for even the occupied part of the drawing.
function packUnits(deployed, draft, commanderId, geometry, camp, occupied, nearest) {
    const mapped = new Map();
    const groups = deployed.map(unit => {
        const origin = draft.positions[unit.id];
        const from = members(source, unit, origin);
        const options = nearest(origin).map(cell => members(geometry, unit, cell.id))
            .filter(cells => cells.length && cells.every(id => camp.has(id) && !occupied.has(id)));
        return { unit, from, size: from.length, options };
    }).sort((a, b) => b.size - a.size || a.options.length - b.options.length
        || Number(b.unit.id === commanderId) - Number(a.unit.id === commanderId));
    if (groups.reduce((sum, group) => sum + group.size, 0) <= camp.size) fitGroups(groups, occupied);
    for (const { from, options, choice } of groups) {
        const to = choice || options.find(cells => cells.every(id => !occupied.has(id)));
        if (!to) continue; // The level's deployment can still use the neutral strip.
        to.forEach((id, i) => {
            occupied.add(id);
            mapped.set(from[i], id);
        });
    }
    return mapped;
}
