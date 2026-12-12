// One synchronous stat read context. No entity is retained after the callback.
let reads = null;
let rules = null;

export function withStatReadSnapshot(read) {
  if (reads) return read();
  reads = new WeakMap();
  try { return read(); }
  finally { reads = null; rules = null; }
}

export function readStatSnapshotEntry(entity, createInputs) {
  if (!reads || !entity || typeof entity !== 'object') return null;
  let entry = reads.get(entity);
  if (!entry) {
    entry = { inputs: createInputs(entity), results: new Map() };
    reads.set(entity, entry);
  }
  return entry;
}

export function readStatSnapshotRules(createRules) {
  return reads ? (rules ??= createRules()) : createRules();
}
