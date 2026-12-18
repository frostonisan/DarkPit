// A revision lists the immutable chunks needed for one complete army. Only the
// small root is published, synchronously, after all changes in a call are ready.
// A failed publication leaves the previous root readable, even after a reload.
const marker = '@DarkPitArmy/';
const prefix = key => 'DarkPitArmy/' + key + '/';
export const isArmyPart = key => key.startsWith('DarkPitArmy/');
export const isArmy = key => key === 'selectedArmyA' || key === 'ArmyB';
export const isRevision = raw => raw?.startsWith(marker);
const cache = new Map(); // At most the two persistent armies, never live or admin objects.

// Key by ID plus occurrence so reordering or removing members changes only the
// roster, even with repeated IDs in a stage. Non-integer keys preserve order.
function members(array) {
    if (!Array.isArray(array) || !array.every(e => e && typeof e === 'object' && !Array.isArray(e))) return array;
    const counts = new Map();
    return Object.fromEntries(array.map(e => {
        const id = JSON.stringify(e.id), i = counts.get(id) || 0;
        counts.set(id, i + 1);
        return ['m' + i + '/' + id, e];
    }));
}

function transform(key, parsed, convert) {
    if (key === 'selectedArmyA') return convert(parsed);
    if (!parsed?.armies || typeof parsed.armies !== 'object') return parsed;
    const armies = Array.isArray(parsed.armies) ? [...parsed.armies] : { ...parsed.armies };
    for (const [id, army] of Object.entries(armies)) {
        if (army && Object.hasOwn(army, 'entities')) armies[id] = { ...army, entities: convert(army.entities) };
    }
    return { ...parsed, armies };
}

const object = value => value !== null && typeof value === 'object';
const unpack = group => object(group) && !Array.isArray(group)
    && Object.keys(group).every(name => /^m\d+\//.test(name)) ? Object.values(group) : group;
const put = (parent, name, value) => Object.defineProperty(parent, name,
    { value, writable: true, enumerable: true, configurable: true });

// [path, value] changes a value. [path, keys, 1] changes just the order and
// membership of an object (or the length of an array). No unchanged subtree
// is serialized in a patch. Only normalized JSON reaches this boundary.
function diff(old, next, path, changes) {
    if (old === next) return;
    if (!object(old) || !object(next) || Array.isArray(old) !== Array.isArray(next)) {
        changes.push(object(old) ? [path, next, 0] : [path, next]);
        return;
    }
    const keys = Object.keys(next), previous = Object.keys(old);
    if (previous.length !== keys.length || previous.some((k, i) => keys[i] !== k)) {
        changes.push([path, Array.isArray(next) ? next.length : keys, 1]);
    }
    for (const k of keys) {
        if (!Object.hasOwn(old, k)) changes.push([[...path, k], next[k]]);
        else if (old[k] !== next[k]) diff(old[k], next[k], [...path, k], changes);
    }
}

function apply(state, [path, value, shape]) {
    let parent = state, name = 'tree';
    for (const key of path) {
        if (!Object.hasOwn(parent, name)) throw new Error('Chemin de sauvegarde incomplet');
        parent = parent[name]; name = key;
    }
    if (!shape) put(parent, name, value);
    else if (typeof value === 'number') parent[name].length = value;
    else {
        const old = parent[name];
        put(parent, name, Object.fromEntries(value.map(k => [k, Object.hasOwn(old, k) ? old[k] : undefined])));
    }
}

// One current value and one current shape per path. Discard descendants when a
// subtree is removed or replaced. A chunk is released when its last path expires.
function indexChanges(index, id, changes) {
    for (const op of changes) {
        const [path, value, shape] = op, key = JSON.stringify(path);
        if (op.length === 3 || object(value)) {
            const start = key.slice(0, -1) + (path.length ? ',' : '');
            const keep = shape && Array.isArray(value) ? new Set(value) : null;
            for (const [name, entry] of index) {
                const child = entry.op[0];
                if (!name.startsWith(start) || child.length <= path.length) continue;
                if (!shape || (keep ? !keep.has(child[path.length]) : +child[path.length] >= value)) index.delete(name);
            }
        }
        if (!shape) index.delete(key + '#');
        index.set(key + (shape ? '#' : ''), { id, op });
    }
}

function cleanup(storage, key, keep) {
    const start = prefix(key);
    for (const name of storage.keys()) {
        if (name.startsWith(start) && !keep.has(name)) storage.removeItem(name);
    }
}

export function forgetArmy(storage, key) {
    cache.delete(key);
    cleanup(storage, key, new Set());
}

function read(storage, key, raw) {
    const last = cache.get(key);
    if (last?.raw === raw) return last;
    const [base, ...parts] = JSON.parse(raw.slice(marker.length));
    const load = id => {
        const text = storage.getItem(prefix(key) + id);
        if (text == null) throw new Error('Fragment de sauvegarde absent pour ' + key);
        return JSON.parse(text);
    };
    const state = { raw, base, parts, index: new Map(), tree: transform(key, load(base), members), recover: true };
    for (const id of parts) {
        // A retained chunk can contain both a live change and an obsolete
        // descendant. The intermediate deletion may already be gone. On cold
        // reads even a scalar supersedes every older path below its location.
        const changes = load(id);
        for (const op of changes) if (op.length === 2) op.push(0);
        indexChanges(state.index, id, changes);
    }
    // Parents first: the latest shape can outlive a child's original insertion.
    const ops = [...state.index.values()].map(item => item.op);
    ops.sort((a, b) => a[0].length - b[0].length || (a[2] || 0) - (b[2] || 0));
    for (const op of ops) apply(state, op);
    cache.set(key, state);
    return state;
}

export function readArmy(storage, key, raw) {
    if (!isRevision(raw)) { cache.delete(key); return raw; }
    const state = read(storage, key, raw);
    return state.text ??= JSON.stringify(transform(key, state.tree, unpack));
}

export function writeArmy(storage, key, raw, text, updates, write) {
    const initial = !isRevision(raw);
    const state = initial ? { parts: [], index: new Map() } : read(storage, key, raw);
    // On the first persistent update after a reload, drop unpublished and
    // superseded chunks left by an interrupted write. Reads never delete data.
    if (state.recover) {
        cleanup(storage, key, new Set([state.base, ...state.parts].map(id => prefix(key) + id)));
        state.recover = false;
    }
    const changes = [];
    if (!initial) {
        if (updates) {
            const paths = state.paths ??= key === 'selectedArmyA'
                ? Object.keys(state.tree).map(name => [name])
                : Object.entries(state.tree.armies).flatMap(([stage, army]) =>
                    Object.keys(army.entities).map(name => ['armies', stage, 'entities', name]));
            for (const { record, normalized, fields } of updates.records) {
                const path = paths[record.position];
                const current = path.reduce((node, name) => node[name], state.tree);
                if (fields && updates.fields && updates.fields.every(name =>
                    Object.hasOwn(current, name) === Object.hasOwn(normalized, name))) {
                    for (const name of updates.fields) diff(current[name], normalized[name], [...path, name], changes);
                } else diff(current, normalized, path, changes);
            }
        } else diff(state.tree, transform(key, JSON.parse(text), members), [], changes);
        if (!changes.length) return raw;
    }
    const id = crypto.randomUUID(), slot = prefix(key) + id;
    const chunk = initial ? text : JSON.stringify(changes);
    const tree = initial ? transform(key, JSON.parse(text), members) : state.tree;
    const index = new Map(state.index);
    indexChanges(index, id, changes);
    const needed = new Set([...index.values()].map(item => item.id));
    const parts = initial ? [] : [...state.parts.filter(part => needed.has(part)), id];
    const base = initial ? id : state.base;
    const head = marker + JSON.stringify([base, ...parts]);
    write(slot, chunk);
    try {
        if (storage.getItem(key) !== raw) throw new Error('Armée modifiée dans un autre onglet');
        write(key, head);
    } catch (error) {
        storage.removeItem(slot);
        throw error;
    }
    // Parse the small chunk to isolate the committed tree from private mutable combat copies.
    const next = { base, parts, raw: head, index, tree };
    if (updates) next.paths = state.paths;
    if (initial) next.text = text;
    else for (const op of JSON.parse(chunk)) apply(next, op);
    cache.set(key, next);
    for (const part of state.parts) if (!needed.has(part)) storage.removeItem(prefix(key) + part);
    if (initial) cleanup(storage, key, new Set([slot]));
    return head;
}
