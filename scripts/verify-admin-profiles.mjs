import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { entitesNest, isAdminEntity, isEntityAvailableInMode } from '../docs/js/data/entityNest.js';

// Fingerprints captured before isolation: native stats, attacks, sockets, level and archetype.
const originals = {
  'mouche-admin': '6a26e005cf88dbc783bbe48a0f02e0c008f70c95b54df3d466185ff22cbf6079',
  'porc-admin': '5d5bdbd34c5b278e9a58331332dd11aa48b0ac4ed44b1e225ea482ca4e45c546',
  'grouille-doigt-admin': 'ffba210e6784d2effd15cf87de30860d1ebd4e88752743da93906b3492eeae37',
  'grouille-doigt-multi-admin': '1b9c2434a877c8d72c8b5fad23e670a606d1252e2fd6aa64fd9a00b1fe44a1fb',
};
const profiles = entitesNest.filter(isAdminEntity);
assert.deepEqual(profiles.map(e => e.name), [...Object.keys(originals), 'Mannequin de frappe']);
const dummy = profiles.find(e => e.name === 'Mannequin de frappe');
assert.equal(dummy.isTrainingDummy, true);
assert.equal(dummy.sprite, './media/entites/training-dummy/sprite.png');
for (const entity of profiles.filter(e => e !== dummy)) {
  const hash = createHash('sha256').update(JSON.stringify([
    entity.baseStats, entity.attacks, entity.attackDetails, entity.level, entity.reverseArchetype,
  ])).digest('hex');
  assert.equal(hash, originals[entity.name], `${entity.name}: gameplay preserved`);
}
for (const entity of profiles) {
  assert.equal(entitesNest.filter(e => e.id === entity.id).length, 1, 'Unique catalogue ID');
  assert.equal(entitesNest.filter(e => e.serial === entity.serial).length, 1, 'Unique serial');
  assert.equal(isEntityAvailableInMode(entity), false);
  assert.equal(isEntityAvailableInMode(entity, true), true);
  assert.equal(isEntityAvailableInMode({ serial: String(entity.serial), id: 12345 }), false, 'Serial-only references remain reserved');
}
assert.equal(isEntityAvailableInMode(null, true), false);
const normal = entitesNest.filter(e => isEntityAvailableInMode(e));
assert.ok(normal.some(e => e.serial === 1 && e.name === 'Mouche asticoteuse'));
const playable = normal.find(e => e.serial === 11);
const admin = profiles.find(e => e.name === 'grouille-doigt-admin');
assert.equal(playable.name, 'Grouille-Doigt');
assert.notEqual(playable.baseStats, admin.baseStats);
assert.notEqual(playable.attackDetails, admin.attackDetails);
const before = admin.baseStats.physicalDamage;
const playableBefore = playable.baseStats.physicalDamage;
playable.baseStats.physicalDamage = 99999;
assert.equal(admin.baseStats.physicalDamage, before, 'Future balancing cannot change the preserved admin copy');
playable.baseStats.physicalDamage = playableBefore;
console.log('PASS: 4 preserved profiles and training dummy, unique identities, normal/admin access and independent playable copy.');
