import test from 'node:test';
import assert from 'node:assert/strict';
import { readArmy, writeArmy, forgetArmy } from '../docs/js/storage/armyStorage.js';
import { writeWithReportRelief } from '../docs/js/storage/reportStorage.js';

const A = 'selectedArmyA', B = 'ArmyB';
const quota = () => new DOMException('Quota test', 'QuotaExceededError');
function store() {
    const data = new Map(), writes = [];
    return {
        data, writes, keys: () => [...data.keys()],
        getItem: key => data.get(key) ?? null,
        setItem(key, text) { writes.push([key, text]); data.set(key, text); },
        removeItem(key) { data.delete(key); },
    };
}

test('reconstruction indépendante, ordre des champs, doublons, suppressions et alternance A/B', () => {
    const s = store();
    function check(key, value) {
        const text = JSON.stringify(value);
        writeArmy(s, key, s.getItem(key), text, null, s.setItem);
        assert.equal(readArmy(s, key, s.getItem(key)), text);
        readArmy(s, key, null); // New document: no cached state or pending game object.
        assert.equal(readArmy(s, key, s.getItem(key)), text);
    }
    const a = [{ id: '42', stats: { HP: { current: 27, max: 30 } }, name: 'Unchanged' },
        { id: 42, stats: {}, name: 'Second' }, { id: 42, stats: { HP: 0 } }];
    const b = { armies: { first: { entities: structuredClone(a) }, second: { entities: structuredClone(a) } }, meta: 7 };
    for (const [key, army] of [[A, a], [B, b]]) check(key, army);
    s.writes.length = 0;
    for (let i = 1; i <= 50; i++) {
        a[0].stats.HP.current = i;
        check(A, a);
        b.armies.first.entities[1].stats.armor = { current: i, max: 80 };
        b.armies.second.entities[1].stats.armor = { current: 50 - i, max: 80 };
        check(B, b);
    }
    assert.ok(s.data.size <= 7, 'bounded updates');
    assert.ok(!JSON.stringify(s.writes).includes('Unchanged'));
    const n = s.writes.length;
    check(A, a);
    assert.equal(s.writes.length, n);
    a.reverse(); check(A, a);
    a.pop(); check(A, a);
    const e = a[1];
    e.skills = [{ name: 'first' }, null]; check(A, a);
    e.skills[0].name = 'second'; check(A, a);
    e.skills[0] = 4; check(A, a);
    e.skills[0] = { newValue: 'third' }; check(A, a);
    e.skills.length = 0; check(A, a);
    e.skills.push({ x: 99 }); check(A, a);
    e.stats = JSON.parse('{"__proto__":{"a":1},"\\\\":3}'); check(A, a);
    e.stats.__proto__.a = 2; check(A, a);
    delete e.stats; check(A, a);
    e.stats = { HP: 4 }; check(A, a);
    assert.equal({}.a, undefined);
    delete b.armies.first; check(B, b);
    b.armies.first = { entities: structuredClone(a) }; check(B, b);
    s.removeItem(A); forgetArmy(s, A);
    assert.ok(!s.keys().some(k => k.includes(A)));
    check(B, b);
});

test('un fragment encore utile ne restaure pas un enfant sous un champ redevenu scalaire', () => {
    const s = store();
    const e = { id: 1, stats: { HP: 30 }, mastery: 1 };
    for (const patch of [{}, { stats: { HP: 10 }, mastery: 2 }, { stats: null }, { stats: 3 }]) {
        Object.assign(e, patch);
        const text = JSON.stringify([e]);
        const head = writeArmy(s, A, s.getItem(A), text, null, s.setItem);
        readArmy(s, A, null);
        assert.equal(readArmy(s, A, head), text);
    }
});

test('interruption avant publication, quota, lecture froide et remplacement externe', () => {
    const s = store();
    const before = '[{"id":1,"hp":8},{"id":2,"hp":9}]', after = '[{"id":1,"hp":1},{"id":2,"hp":0}]';
    writeArmy(s, A, null, before, null, s.setItem);
    const original = new Map(s.data);
    for (const root of [false, true]) {
        assert.throws(() => writeArmy(s, A, s.getItem(A), after, null, (k, v) => {
            if ((k === A) === root) throw quota();
            s.setItem(k, v);
            readArmy(s, A, null);
            assert.equal(readArmy(s, A, s.getItem(A)), before);
        }), { name: 'QuotaExceededError' });
        assert.deepEqual(s.data, original);
    }
    writeArmy(s, A, s.getItem(A), after, null, s.setItem);
    readArmy(s, A, null);
    assert.equal(readArmy(s, A, s.getItem(A)), after);
    s.setItem(A, before);
    assert.equal(readArmy(s, A, s.getItem(A)), before);
});

test('quota uniquement, grand âge, ancienneté moyenne, récent, ouvert et refus persistant', () => {
    const s = store(), logs = [];
    const types = ['battle_start', 'entity_move', 'attack_missed', 'damage_resolution', 'entity_death',
        'extra_life_used', 'runaway_success', 'battle_defeat'];
    for (let i = 0; i < 8; i++) {
        const key = 'battleLog_' + i;
        logs.push({ key });
        const entries = types.slice(0, i === 7 ? -1 : undefined).map(type => ({ type, message: type.repeat(8) }));
        s.setItem(key, JSON.stringify({ id: key, entries }));
    }
    s.setItem('BattleLogsIndex', JSON.stringify({ logs }));
    const saved = new Map(s.data);
    let attempts = 0;
    const restricted = { ...s, setItem(key, text) {
        if (key === A && ++attempts !== 2) throw quota();
        s.setItem(key, text);
    } };
    writeWithReportRelief(restricted, A, 'ok');
    assert.equal(s.getItem(A), 'ok');
    assert.equal(s.getItem(logs[1].key), saved.get(logs[1].key));
    assert.deepEqual(JSON.parse(s.getItem(logs[0].key)).omitted, { entity_move: 1 });
    assert.throws(() => writeWithReportRelief(restricted, A, 'fail'), { name: 'QuotaExceededError' });
    for (const [i, { key }] of logs.entries()) {
        const { entries, omitted } = JSON.parse(s.getItem(key));
        const count = i === 7 ? 0 : i < 2 ? 3 : i < 6 ? 2 : 1;
        assert.equal(Object.keys(omitted || {}).length, count);
        assert.deepEqual(entries.map(e => e.type), types.slice(0, i === 7 ? -1 : undefined).filter(t => !omitted?.[t]));
    }
    assert.equal(s.getItem(logs[7].key), saved.get(logs[7].key));
    assert.equal(s.getItem('BattleLogsIndex'), saved.get('BattleLogsIndex'));
    assert.equal(s.getItem(A), 'ok');
});
