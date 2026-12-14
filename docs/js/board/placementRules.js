import { ENTITY_SIZE_OPTIONS, INVALID_SIZE, footprintError, footprintCells, footprintCenter, boardOccupantsAt } from './model.js';

// Clip the centre-to-centre segment against the three pairs of parallel hex edges.
// In axial coordinates each pair bounds one of 2q+r, q+2r, q-r between -1 and 1.
// Following a shared edge counts both cells; touching a single corner does not.
function crossesHex(from, dq, dr, obstacle) {
  const q = obstacle.q - from.q, r = obstacle.r - from.r;
  if (q < Math.min(0,dq) || q > Math.max(0,dq) || r < Math.min(0,dr) || r > Math.max(0,dr)) return false;
  let enter = 0, leave = 1;
  for (const [offset, step] of [[2*q+r, 2*dq+dr], [q+2*r, dq+2*dr], [q-r, dq-dr]]) {
    if (step === 0) {
      if (Math.abs(offset) > 1) return false;
      continue;
    }
    const a = (offset - 1) / step, b = (offset + 1) / step;
    enter = Math.max(enter, Math.min(a,b));
    leave = Math.min(leave, Math.max(a,b));
    if (enter >= leave) return false;
  }
  return true;
}

function clearSwapPaths(state, moves) {
  if (moves.size !== 2) return false;
  const [first, second] = moves.values();
  const left = state.occupants.get(first.id), right = state.occupants.get(second.id);
  if (!left?.movable || !right?.movable || first.anchor !== right.anchor || second.anchor !== left.anchor) return false;
  const { byId } = state.geometry;
  const start = byId.get(left.anchor), end = byId.get(right.anchor);
  const dq = end.q - start.q, dr = end.r - start.r;
  if (!Number.isFinite(dq) || !Number.isFinite(dr) || (!dq && !dr)) return false;
  // Both participants leave their own cells. Test every lane of both shapes
  // against the rest of the logical occupants, including their secondary cells.
  for (const other of state.occupants.values()) {
    if (!other.movable || moves.has(other.id)) continue;
    for (const cell of other.members) {
      const obstacle = byId.get(cell);
      if (!Number.isFinite(obstacle?.q) || !Number.isFinite(obstacle.r)) continue;
      for (const member of left.members) if (crossesHex(byId.get(member), dq, dr, obstacle)) return false;
      for (const member of right.members) if (crossesHex(byId.get(member), -dq, -dr, obstacle)) return false;
    }
  }
  return true;
}

// No writes to the board, entities, random state or presentation while searching.
export function planBoardPlacements(state, requests, {
  push = false, swap = false, allowedCell = () => true, allowGroundConsumables = false,
} = {}) {
  const fail = reason => ({ valid: false, reason });
  if (!requests.length) return fail('Aucun placement.');
  if (!state) return fail('Terrain introuvable.');
  const data = state.geometry, moves = new Map(), fixed = new Set(), collisions = new Set();
  for (const { id: rawId, anchor, side, footprint = null, size = footprint?.length ?? 1 } of requests) {
    if (footprint != null) {
      const error = footprintError(footprint, data.cells.length);
      if (error) return fail(error);
    } else if (!ENTITY_SIZE_OPTIONS.includes(Number(size))) return fail(INVALID_SIZE);
    const members = footprintCells(data, anchor, Number(size), footprint, side), id = String(rawId);
    if (members.length !== Number(size)) return fail('Le groupement entier doit rester dans les limites du terrain.');
    if (members.some(cell => fixed.has(cell) || !allowedCell(id, cell))) return fail('Les groupements se chevauchent ou traversent une zone interdite.');
    members.forEach(cell => fixed.add(cell));
    moves.set(id, { id, anchor, side, size: Number(size), members, footprint });
  }
  if (swap && (push || !clearSwapPaths(state, moves))) return fail('Déplacement impossible !');
  for (const cell of fixed) for (const occupant of boardOccupantsAt(state, cell)) {
    if (moves.has(occupant.id)) continue;
    if (allowGroundConsumables && !occupant.movable && occupant.groundConsumable) continue;
    if (!push || !occupant.movable) return fail('Une case du groupement est déjà occupée.');
    collisions.add(occupant.id);
  }
  if (!collisions.size) return { valid: true, moves, pushed: [], allowGroundConsumables, swap };
  const occupants = [...state.occupants.values()];
  for (const occupant of occupants) if (!moves.has(occupant.id) && !collisions.has(occupant.id)) occupant.members.forEach(cell => fixed.add(cell));
  const displaced = occupants.filter(o => collisions.has(o.id)).sort((a, b) => b.members.length - a.members.length || a.id.localeCompare(b.id));
  const candidates = displaced.map(occupant => {
    const origin = footprintCenter(data, occupant.members);
    return data.cells.map(cell => {
      const members = footprintCells(data, cell.id, occupant.size, occupant.footprint, occupant.side);
      if (!members.length || members.some(member => fixed.has(member) || !allowedCell(occupant.id, member))) return null;
      const point = footprintCenter(data, members);
      return { id: occupant.id, anchor: cell.id, side: occupant.side, size: occupant.size, members, footprint: occupant.footprint,
        cost: (point.x - origin.x) ** 2 + (point.y - origin.y) ** 2 };
    }).filter(Boolean).sort((a, b) => a.cost - b.cost);
  });
  // Same bounded, deterministic nearest-first search as the visible game.
  let nodes = 0, best = null, bestCost = Infinity;
  function search(index, reserved, chosen, cost) {
    if (++nodes > 20000 || cost >= bestCost) return;
    if (index === displaced.length) { best = new Map(chosen); bestCost = cost; return; }
    for (const candidate of candidates[index]) {
      if (nodes > 20000 || cost + candidate.cost >= bestCost) break;
      if (candidate.members.some(cell => reserved.has(cell))) continue;
      const next = new Set(reserved); candidate.members.forEach(cell => next.add(cell));
      chosen.set(displaced[index].id, candidate);
      search(index + 1, next, chosen, cost + candidate.cost);
      chosen.delete(displaced[index].id);
    }
  }
  search(0, fixed, new Map(moves), 0);
  return best ? { valid: true, moves: best, pushed: [...collisions], allowGroundConsumables }
    : fail('Aucun placement complet disponible pour repousser les voisins.');
}
