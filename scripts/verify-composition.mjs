import assert from 'node:assert/strict';
import { createBoardGeometry, footprintCells } from '../docs/js/board/model.js';
import { assignReinforcement, validReinforcements, appointCommander, createFormation, createComposition, compositionOccupants, moveUnit, projectComposition,
    campWidth, dummyCell, medium, setCellRole, specialRoles, trainingSlot, placeDummy } from '../docs/js/board/composition.js';

assert.equal(campWidth, 10);
assert.equal(medium.cols - campWidth, 3);
assert.deepEqual(dummyCell, { row: 2, col: 11 });
const dummies = new Set();
for (const [depth, role] of ['tank', 'fantassin', 'mage'].entries()) {
    const column = Array.from({ length: medium.rows }, (_, row) => trainingSlot(row + ':' + (campWidth + depth)));
    assert.deepEqual(column.map(slot => slot.role), ['gueux', role, role, role, 'gueux', 'gueux']);
    assert.equal(column[2].position, 'hex_' + (37 + depth));
}
assert.equal(placeDummy(dummies, null, '2:9'), false);
for (const cell of ['1:10', '2:10', '1:11', '2:11', '1:12', '2:12']) assert.ok(placeDummy(dummies, null, cell));
assert.equal(placeDummy(dummies, null, '5:12'), false);
assert.equal(placeDummy(dummies, '2:11', '2:12'), false);
assert.equal(placeDummy(dummies, '2:11', '2:9'), false);
assert.ok(placeDummy(dummies, '2:11', '5:12'));
assert.equal(dummies.size, 6);
assert.equal(placeDummy(dummies, '2:11', null), false);
assert.ok(placeDummy(dummies, '5:12', null));
assert.equal(dummies.size, 5);
const troops = Array.from({ length: 60 }, (_, i) => ({ id: i + 1 }));
const filled = createFormation(null, troops);
assert.equal(compositionOccupants(filled, troops).size, 60);
assert.equal(moveUnit(filled, troops, troops[0], '5:10'), false);
assert.equal(setCellRole(filled, '5:9', 'mage'), true);
assert.equal(setCellRole(filled, '5:10', 'tank'), false);
assert.deepEqual(createFormation(filled, troops), filled);

const army = [{ id: 21, sizeInCells: 3 }, { id: 22 }, { id: 23 }, { id: 24, footprint: [[0,0], [-1,0]] }];
const draft = createComposition(null, army);
for (const [row, role] of specialRoles.entries()) {
    for (let col = 0; col < 3; col++) assert.ok(setCellRole(draft, row + ':' + col, role));
    assert.equal(setCellRole(draft, row + ':3', role), false);
}
assert.equal(setCellRole(draft, '0:1', 'mage'), false);
assert.equal(draft.roles['0:1'], 'tank');
assert.ok(setCellRole(draft, '0:1', 'gueux'));
assert.ok(setCellRole(draft, '5:4', 'tank'));
assert.equal(setCellRole(draft, '0:10', 'mage'), false);
assert.equal(moveUnit(draft, army, army[0], '5:4'), false);
assert.ok(moveUnit(draft, army, army[0], '0:0'));
assert.ok(moveUnit(draft, army, army[1], '5:4'));
assert.ok(moveUnit(draft, army, army[2], '2:1'));
assert.ok(moveUnit(draft, army, army[3], '3:2'));
const before = structuredClone(draft);
assert.equal(moveUnit(draft, army, army[0], '5:4'), false);
assert.deepEqual(draft, before);
assert.ok(moveUnit(draft, army, army[2], '5:4'));
assert.equal(draft.positions[22], '2:1');
assert.equal(draft.roles['2:1'], 'fantassin');
assert.equal(compositionOccupants(draft, army).size, 7);
assert.equal(createComposition(draft, army.slice(1)).positions[21], undefined);
const invalid = createComposition({ roles:{ '0:10':'tank', '0:3':'invalid' },
    positions:{21:'0:0', 22:'0:1', 23:'0:10', 24:'1:0'} }, army);
assert.deepEqual(invalid, { roles: {}, positions:{21:'0:0'} });

const wide = [{ id: 1, sizeInCells: 2 }, { id: 2 }];
const edge = createComposition(null, wide);
assert.ok(moveUnit(edge, wide, wide[0], '2:8'));
assert.equal(moveUnit(edge, wide, wide[0], '2:9'), false);
assert.ok(moveUnit(edge, wide, wide[1], '5:9'));
assert.ok(setCellRole(edge, '2:8', 'mage'));
assert.ok(setCellRole(edge, '5:9', 'tank'));

for (const widths of [[10,10,10,10,10,10], [4,4,4,4,4], [5,5,5,5,5,5], [6,6,6,6,6,6,6], [3,4,5,5,4,3]]) {
    const cells = widths.flatMap((width,row) => Array.from({length:width}, (_,col) => ({id:row+':'+col,row,col})));
    const model = createBoardGeometry(cells);
    const camp = new Set(cells.map(cell => cell.id));
    // The automatic army still supports packing on fixed, irregular boards.
    const { roles, positions } = projectComposition({ ...draft, automatic:true }, army, model, camp);
    assert.equal(positions.size, 4);
    assert.equal(new Set(positions.values()).size, 4);
    assert.equal(roles.size, 9);
    assert.equal(roles.get(positions.get(army[0])), 'tank');
    assert.equal(roles.get(positions.get(army[2])), 'tank');
    assert.equal(roles.get(positions.get(army[1])), 'fantassin');
    const mapped = projectComposition(edge, wide, model, camp);
    assert.equal(mapped.positions.size, 2);
    assert.equal(mapped.roles.get(mapped.positions.get(wide[0])), 'mage');
    assert.equal(mapped.roles.get(mapped.positions.get(wide[1])), 'tank');
    if (widths[0] === 10) assert.equal(mapped.positions.get(wide[1]), '5:9');
    if (widths.every(width => width === 5 || width === 10)) {
        assert.deepEqual(Object.fromEntries(roles), draft.roles);
        for (const unit of army) assert.equal(positions.get(unit), draft.positions[unit.id]);
    }
}
assert.ok(moveUnit(draft, army, army[1], null));
assert.equal(draft.positions[22], undefined);
const full = createFormation(null, army);
assert.equal(Object.keys(full.positions).length, 4);
assert.equal(full.lordId, 21);
assert.equal(moveUnit(full, army, army[0], null), false);
assert.ok(moveUnit(full, army, army[1], null));
assert.equal(moveUnit(full, army, army[1], full.positions[21]), false);
assert.ok(appointCommander(full, army, army[1]));
assert.equal(full.lordId, 22);
assert.ok(full.positions[22]);
assert.ok(moveUnit(full, army, army[0], null));
const selected = createFormation({ ...full, automatic: false }, [...army, { id: 25 }]);
assert.deepEqual(selected.positions, full.positions);
assert.equal(selected.lordId, 22);
const remaining = createFormation(selected, army.filter(unit => unit.id !== 22));
assert.ok(remaining.positions[remaining.lordId]);

const mixed = [{id:61, type:'sbire'}, {id:62, type:'lord'}];
const command = createFormation(null, mixed);
assert.equal(command.lordId, 61, 'The first unit can command even with a Lord in the army');
for (const unit of [mixed[1], mixed[0]]) {
    assert.ok(appointCommander(command, mixed, unit));
    assert.equal(createFormation(command, mixed).lordId, unit.id);
    assert.deepEqual(mixed.map(member => member.type), ['sbire','lord']);
}

const small = createBoardGeometry(Array.from({ length: 20 }, (_, i) =>
    ({ id: Math.floor(i / 4) + ':' + i % 4, row: Math.floor(i / 4), col: i % 4 })));
const camp = new Set(small.byId.keys());
// Three adjacent roles above two staggered roles. Only the bottom-right tank
// is occupied. Numbering, insertion order and row parity must not change this.
const fly = { id:501 };
const escort = { lordId:501, positions:{501:'3:4'},
    roles:{'3:4':'tank', '3:3':'mage', '2:4':'mage', '2:5':'tank', '2:3':'fantassin'} };
const original = structuredClone(escort);
const expected = [[-3,-1,'fantassin'], [-1,-1,'mage'], [1,-1,'tank'], [-2,0,'mage'], [0,0,'tank']].sort();
const renumbered = createBoardGeometry(small.cells.map((cell, i) => ({...cell, id:'hex_' + (83 - 3*i)})));
for (const board of [small, renumbered]) {
    const territory = new Set(board.byId.keys());
    const tall = { id:502, footprint:[[0,1],[1,0],[0,0]] };
    for (const blocked of [[], ...board.cells.map(cell => [cell.id])]) {
        const squad = { ...escort, positions:{...escort.positions, 502:'2:3'},
            roles:Object.fromEntries(Object.entries(escort.roles).reverse()) };
        for (const [drawing, units] of [[escort,[fly]], [squad,[tall,fly]]]) {
            const { positions, roles } = projectComposition(drawing, units, board, territory, blocked);
            const leader = board.byId.get(positions.get(fly));
            const x = cell => 2 * cell.col + cell.row % 2;
            assert.deepEqual([...roles].map(([id, role]) => {
                assert.ok(!blocked.includes(id));
                const cell = board.byId.get(id);
                return [x(cell)-x(leader), cell.row-leader.row, role];
            }).sort(), expected);
            if (drawing === squad) assert.equal(roles.get(positions.get(tall)), 'fantassin');
        }
    }
}
assert.deepEqual(escort, original);
const spaced = { lordId:501, positions:{501:'2:4'}, roles:{'2:0':'mage','2:4':'tank'} };
assert.equal(projectComposition(spaced, [fly], small, camp), null, 'An empty role can require a larger board');
assert.equal(projectComposition(escort, [fly], small, camp, [...camp]), null);
const rank = [1,2,3,4].map(id => ({ id }));
const front = { lordId: 1, positions:{1:'1:1', 2:'1:2', 3:'1:3', 4:'1:4'}, roles:{'1:4':'mage'} };
const shifted = projectComposition(front, rank, small, camp);
assert.deepEqual(rank.map(unit => shifted.positions.get(unit)), ['1:0','1:1','1:2','1:3']);
assert.equal(shifted.roles.get('1:3'), 'mage');
assert.equal(front.positions[4], '1:4');
const rear = { lordId: 2, positions:{1:'3:0', 2:'3:1', 3:'3:2'} };
const advanced = projectComposition(rear, rank, small, camp, ['2:0']);
assert.deepEqual(rank.slice(0, 3).map(unit => advanced.positions.get(unit)), ['2:1','2:2','2:3']);
const grown = createFormation(front, [{id:1},{id:2},{id:3},{id:4, sizeInCells:4},{id:5}]);
assert.equal(Object.keys(grown.positions).length, 4);
assert.ok(grown.positions[4]);
assert.equal(grown.positions[5], undefined);
const broad = Array.from({length:6}, (_, i) => ({id:i+1, sizeInCells:4}));
assert.equal(compositionOccupants(createFormation(null, broad), broad).size, 24);
const packed = ['0:0', '0:3', '3:0', '3:2', '5:0', '5:1', '5:3', '5:4'];
const large = packed.map((_, i) => ({ id: 101 + i, sizeInCells: i < 4 ? 4 : 1 }));
const formation = { lordId: 101, positions: Object.fromEntries(large.map((unit, i) => [unit.id, packed[i]])),
    roles: { '3:2': 'mage', '0:3': 'tank', '5:3': 'fantassin' } };
assert.equal(projectComposition(formation, large, small, camp), null, 'Never compress a saved layout');
const compressed = projectComposition({ ...formation, automatic:true }, large, small, camp);
assert.equal(compressed.positions.size, large.length);
const occupied = [...compressed.positions].flatMap(([unit, anchor]) => footprintCells(small, anchor, unit.sizeInCells));
assert.equal(new Set(occupied).size, 20, 'All 20 cells used without overlaps');
for (const unit of large) {
    const role = formation.roles[formation.positions[unit.id]];
    if (role) assert.equal(compressed.roles.get(compressed.positions.get(unit)), role);
}
const pair = [{id:1}, {id:2}];
// A pair on the left and a pair near the centre both keep their relative order.
for (const [left, right, expected] of [['1:2','1:1','1:0'], ['1:1','1:2','1:1'],
    ['1:4','1:3','1:0'], ['1:3','1:4','1:2']]) {
    const line = projectComposition({ lordId:1, positions:{1:left, 2:right} }, pair, small, camp);
    assert.equal(line.positions.get(pair[1]), expected);
}
console.log('PASS composition quotas, valid footprints, atomic swaps and layout projection');

{
    const team = [1, 2, 3, 4].map(id => ({ id }));
    const [leader, first, second, third] = team;
    const formation = createFormation(null, team);
    const reserve = (unit, slot) => assignReinforcement(formation, team, unit, slot, 2);
    assert.equal(reserve(leader, 0), false);
    assert.equal(reserve(first, 2), false);
    assert.ok(reserve(first, 0));
    assert.ok(reserve(second, 1));
    assert.equal(reserve(third, 0), false);
    assert.ok(reserve(first, 1));
    assert.deepEqual(formation.reinforcements, { 2: 1, 3: 0 });
    assert.deepEqual(Object.keys(createFormation(formation, team).positions), ['1', '4']);
    assert.deepEqual(validReinforcements(formation, 1), { 3: 0 });
    assert.equal(moveUnit(formation, team, second, formation.positions[leader.id]), false);
    assert.equal(formation.reinforcements[second.id], 0);
    assert.ok(moveUnit(formation, team, second, '0:0'));
    assert.ok(appointCommander(formation, team, first));
    assert.deepEqual(formation.reinforcements, {});
    assert.ok(reserve(leader, 0));
    assert.ok(moveUnit(formation, team, leader, null));
    assert.deepEqual(formation.reinforcements, {});
    console.log('PASS renforts, exclusivité, capacité, échange et commandement');
}
