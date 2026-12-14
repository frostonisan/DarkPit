// Logical hex geometry and occupancy. Values and IDs only: no elements or entity instances.
const SHAPES = { 1: [[0, 0]], 2: [[0, 0], [1, 0]], 3: [[0, 0], [1, 0], [0, 1]],
  4: [[0, 0], [1, 0], [0, 1], [1, 1]],
  6: [[0, 0], [1, 0], [2, 0], [0, 1], [1, 1], [2, 1]] };
export const ENTITY_SIZE_OPTIONS = Object.freeze(Object.keys(SHAPES).map(Number));
export const INVALID_SIZE = 'Taille invalide. Choisissez une forme ou une taille parmi ' + ENTITY_SIZE_OPTIONS.join(', ') + '.';
const directions = [[1,0],[-1,0],[0,1],[0,-1],[1,-1],[-1,1]];
const key = (q, r) => `${q},${r}`;
export const entitySizeInCells = entity => Array.isArray(entity?.footprint) ? entity.footprint.length
  : ENTITY_SIZE_OPTIONS.includes(Number(entity?.sizeInCells)) ? Number(entity.sizeInCells) : 1;
export const entityOffsets = entity => (entity.footprint ?? SHAPES[entitySizeInCells(entity)]).map(pair => [...pair]);
// Horizontal position in axial space is q + r/2. Reflecting twice recovers the
// template coordinates, which are always stored in side A's orientation.
export const mirrorAxialQ = (q, r) => -(q + r) || 0;

// Coordinates are relative to the anchor in axial space, independent of row parity.
export function footprintError(points, capacity = Infinity) {
  if (!Array.isArray(points) || !points.length) return 'Indiquez une liste de coordonnées.';
  if (points.length > capacity) return 'La forme dépasse la taille du plateau.';
  const cells = new Map();
  for (const point of points) {
    if (!Array.isArray(point) || point.length !== 2 || !point.every(Number.isSafeInteger))
      return 'Chaque case doit contenir deux entiers, par exemple [1,0].';
    const id = key(...point);
    if (cells.has(id)) return `La case [${id}] apparaît deux fois.`;
    cells.set(id, point);
  }
  if (!cells.has('0,0')) return 'La forme doit contenir l’ancrage [0,0].';
  const seen = new Set(['0,0']);
  for (const id of seen) {
    const [q,r] = cells.get(id);
    for (const [dq,dr] of directions) {
      const next = key(q+dq, r+dr);
      if (cells.has(next)) seen.add(next);
    }
  }
  return seen.size === cells.size ? '' : 'Toutes les cases doivent rester reliées par un côté.';
}

// Temporary growth always contains the original footprint, even after moving.
export function expandedFootprint(base, size) {
  if (!base || base.length >= size) return base;
  const result = base.slice();
  for (const [q,r] of SHAPES[6]) {
    if (!result.some(([x,y]) => x === q && y === r)) result.push([q,r]);
    if (result.length === size) break;
  }
  return result;
}
export const offsetToAxial = (row, col) => ({ q: col - (row - (row & 1)) / 2, r: row });
export const axialDistance = (a, b) => Math.max(Math.abs(a.q - b.q), Math.abs(a.r - b.r), Math.abs(a.q + a.r - b.q - b.r));

export function createBoardGeometry(input) {
  const cells = input.map(cell => ({ id: String(cell.id), row: cell.row, col: cell.col,
    ...offsetToAxial(cell.row, cell.col), x: cell.x, y: cell.y }));
  const byId = new Map(cells.map(cell => [cell.id, cell]));
  const byAxial = new Map(cells.filter(cell => Number.isFinite(cell.q) && Number.isFinite(cell.r))
    .map(cell => [key(cell.q, cell.r), cell.id]));
  // Build footprints once; planning only reads this cache, including on a restored board.
  const footprints = new Map();
  for (const cell of cells) for (const size of ENTITY_SIZE_OPTIONS) {
    const id = `${cell.id}:${size}`;
    if (size === 1) { footprints.set(id, [cell.id]); continue; }
    footprints.set(id, projectOffsets(byAxial, cell, SHAPES[size], 'A'));
    footprints.set(id + ':B', projectOffsets(byAxial, cell, SHAPES[size], 'B'));
  }
  const neighbours = new Map(cells.map(cell => [cell.id, directions
    .map(([q,r]) => byAxial.get(key(cell.q+q, cell.r+r))).filter(Boolean)]));
  return { cells, byId, byAxial, footprints, neighbours };
}

export function adjacentBoardOccupants(state, id) {
  const record = state?.occupants.get(String(id));
  const result = new Set();
  for (const cell of record?.members || []) for (const adjacent of state.geometry.neighbours.get(cell) || []) {
    for (const other of state.byCell.get(adjacent) || []) if (other !== record.id) result.add(other);
  }
  return [...result];
}

function projectOffsets(byAxial, origin, offsets, side) {
  const members = [];
  for (const [q,r] of offsets) {
    const cell = byAxial.get(key(origin.q + (side === 'B' ? mirrorAxialQ(q,r) : q), origin.r + r));
    if (cell == null) return [];
    // The board always exposes the anchor first, independently of the drawing order.
    if (cell === origin.id) members.unshift(cell);
    else members.push(cell);
  }
  return members;
}

export function footprintCells(geometry, anchor, size = 1, footprint = null, side = 'A') {
  // Custom offsets are resolved only for the requested anchor, never cached per drawing.
  if (footprint) {
    const origin = geometry?.byId.get(anchor);
    if (!origin || footprint.length !== size) return [];
    return projectOffsets(geometry.byAxial, origin, footprint, side);
  }
  const id = `${anchor}:${size}`;
  return geometry?.footprints.get(side === 'B' && size > 1 ? id + ':B' : id) || [];
}

export function footprintCenter(geometry, members) {
  return members.reduce((point, id) => {
    const cell = geometry.byId.get(id);
    return { x: point.x + cell.x / members.length, y: point.y + cell.y / members.length };
  }, { x: 0, y: 0 });
}

export function createBoardState(geometry) {
  return { geometry, occupants: new Map(), byCell: new Map() };
}

export function removeBoardOccupant(state, id) {
  const record = state.occupants.get(String(id));
  if (!record) return;
  state.occupants.delete(record.id);
  for (const cell of record.members) {
    const ids = state.byCell.get(cell);
    ids?.delete(record.id);
    if (!ids?.size) state.byCell.delete(cell);
  }
}

export function putBoardOccupant(state, input) {
  const record = { id: String(input.id), anchor: input.anchor, size: input.size,
    footprint: input.footprint ?? null, side: input.side,
    members: [...input.members], movable: input.movable === true,
    groundConsumable: input.groundConsumable === true };
  removeBoardOccupant(state, record.id);
  state.occupants.set(record.id, record);
  for (const cell of record.members) {
    if (!state.byCell.has(cell)) state.byCell.set(cell, new Set());
    state.byCell.get(cell).add(record.id);
  }
  return record;
}

export function boardOccupantsAt(state, cell) {
  return [...(state?.byCell.get(cell) || [])].map(id => state.occupants.get(id));
}

// Commit the entire validated group before any renderer or gameplay notification runs.
export function applyBoardPlacements(state, plan) {
  if (!plan?.valid) return false;
  for (const move of plan.moves.values()) removeBoardOccupant(state, move.id);
  for (const move of plan.moves.values()) putBoardOccupant(state, { ...move, movable: true });
  return true;
}

export function snapshotBoardState(state) {
  return { cells: state.geometry.cells.map(cell => ({ ...cell })),
    occupants: [...state.occupants.values()].map(record => ({ ...record, members: [...record.members],
      footprint: record.footprint?.map(pair => [...pair]) ?? null })) };
}
