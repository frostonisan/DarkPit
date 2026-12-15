import assert from 'node:assert/strict';
import { createBoardGeometry } from '../docs/js/board/model.js';
import { createComposition, compositionOccupants, moveUnit, projectComposition,
    setCellRole, specialRoles } from '../docs/js/board/composition.js';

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
assert.equal(setCellRole(draft, '0:5', 'mage'), false);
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
const invalid = createComposition({ roles:{ '0:5':'tank', '0:3':'invalid' },
    positions:{21:'0:0', 22:'0:1', 23:'0:5', 24:'1:0'} }, army);
assert.deepEqual(invalid, { roles: {}, positions:{21:'0:0'} });

for (const widths of [[4,4,4,4,4], [5,5,5,5,5,5], [6,6,6,6,6,6,6], [3,4,5,5,4,3]]) {
    const cells = widths.flatMap((width,row) => Array.from({length:width}, (_,col) => ({id:row+':'+col,row,col})));
    const model = createBoardGeometry(cells);
    const camp = new Set(cells.map(cell => cell.id));
    const { roles, positions } = projectComposition(draft, army, model, camp);
    assert.equal(positions.size, 4);
    assert.equal(new Set(positions.values()).size, 4);
    assert.equal(roles.size, 9);
    assert.equal(roles.get(positions.get(army[0])), 'tank');
    assert.equal(roles.get(positions.get(army[2])), 'tank');
    assert.equal(roles.get(positions.get(army[1])), 'fantassin');
    if (widths.every(width => width === 5)) {
        assert.deepEqual(Object.fromEntries(roles), draft.roles);
        for (const unit of army) assert.equal(positions.get(unit), draft.positions[unit.id]);
    }
}
assert.ok(moveUnit(draft, army, army[1], null));
assert.equal(draft.positions[22], undefined);
console.log('PASS composition quotas, valid footprints, atomic swaps and layout projection');
