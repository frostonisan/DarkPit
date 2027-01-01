import assert from 'node:assert/strict';
import { installEntityTestEnvironment } from './entity-test-environment.mjs';

await installEntityTestEnvironment();
const { cyclesData } = await import('../docs/js/data/cycleData.js');
const { stats } = await import('../docs/js/data/statsData.js');
const { getEntityEssenceRewards } = await import('../docs/js/items/essenceInventory.js');
const { buildReverseArchetypePlan } = await import('../docs/js/entities/archetypes.js');
const { getPendingRepairKey, resolveMutation } = await import('../docs/js/entities/archetypeRules.js');
const {
  advanceLevelUpArchetypeStage, completeLevelUpArchetypeCycle, initArchetypeProgress,
  resolveLevelUpReward, restoreLevelUpArchetypeStage,
} = await import('../docs/js/entities/progression.js');

const attributes = [
  ['F', 'force', 'strength', 'attaque', 'red'],
  ['A', 'agilite', 'agility', 'defense', 'yellow'],
  ['I', 'intelligence', 'intelligence', 'utilitaire', 'blue'],
];
const pairs = {
  sanguinaire: [14, 2], croise: [14, 2], mangemage: [14, 2],
  titan: [22, 2], spectre: [22, 2], oracle: [22, 2],
  golgoth: [24, 3], shinobi: [24, 3], archimaitre: [24, 3],
};

function draft(key, step) {
  const current = { key, step, level: 1, milestone: Array(step).fill('force') };
  return {
    archetypeProgress: initArchetypeProgress({ Archetype: { current } }),
    touchedArchetypes: new Set(), achievedArchetypes: [],
    stats: { strength: 1, agility: 1, intelligence: 1 },
  };
}

function invest(state, key, short) {
  const info = advanceLevelUpArchetypeStage(state, key, {});
  const reward = resolveLevelUpReward(state, short, key, info);
  return { ...reward, ...info };
}

function checkReward(state, result, stageName, [, point, , , color]) {
  const { classKey: key, appliedStage: step } = result;
  const stat = stats.find(item => item.attribut === point && item.type === stageName);
  assert.ok(stat, point + ' ' + stageName);
  assert.equal(result.stageName, stageName);
  assert.equal(result.pickKey, stat.key);
  const entry = state.archetypeProgress[key];
  const current = { key, step, level: 1, milestone: entry.milestones, mutationStages: entry.mutationStages };
  const earned = getEntityEssenceRewards({ Archetype: { current, inProgress: [current] } })
    .filter(r => r.milestoneIndex === step - 1);
  assert.equal(earned.length, Number(stageName.endsWith('-3')));
  if (earned.length) {
    const [item] = earned;
    assert.deepEqual([item.color, item.stageName, item.statKey], [color, stageName, stat.key]);
  }
}

let broken = 0, mutations = 0;
for (const { key, cycle } of cyclesData) {
  for (const [index, raw] of cycle.entries()) {
    if (raw.startsWith('broken-')) assert.equal(cycle[index - 1], 'repair');
    if (raw === 'repair') {
      broken++;
      const [step, rank] = pairs[key];
      assert.equal(index + 1, step);
      assert.equal(cycle[step], 'broken-' + rank);
      for (const [short, attr, , family] of attributes) for (const choice of attributes) {
        const state = draft(key, index);
        const first = invest(state, key, short);
        assert.equal(first.pickKey, null);
        assert.equal(first.effect, 'broken');
        assert.equal(first.stageName, family + '-' + rank);
        assert.equal(getPendingRepairKey(state.archetypeProgress), key);
        const next = invest(state, 'archon', choice[0]);
        assert.equal(next.classKey, key);
        assert.equal(next.effect, 'setting');
        assert.deepEqual(state.archetypeProgress[key].milestones.slice(index), [attr, choice[1]]);
        assert.equal(getPendingRepairKey(state.archetypeProgress), null);
        checkReward(state, next, family + '-' + rank, choice);
        restoreLevelUpArchetypeStage(state, { ...next, archetypeKey: key });
        assert.equal(getPendingRepairKey(state.archetypeProgress), key);
        restoreLevelUpArchetypeStage(state, { ...first, archetypeKey: key });
        assert.equal(getPendingRepairKey(state.archetypeProgress), null);
      }
    }
    if (!raw.startsWith('mutation-')) continue;
    mutations++;
    for (const [, , dominant, family] of attributes) for (const choice of attributes) {
      const state = draft(key, index);
      state.stats[dominant]++;
      const result = invest(state, key, choice[0]);
      const name = family + '-' + raw.at(-1);
      assert.equal(result.effect, 'mutation');
      checkReward(state, result, name, choice);
      if (result.completed) {
        completeLevelUpArchetypeCycle(state, {}, key, cycle.length, 1, false);
        assert.equal(state.achievedArchetypes[0].mutationStages[index], name);
      }
      restoreLevelUpArchetypeStage(state, { ...result, archetypeKey: key });
      assert.equal(state.achievedArchetypes.length, 0);
      assert.equal(state.archetypeProgress[key].stage, index);
      assert.equal(state.archetypeProgress[key].mutationStages, undefined);
    }
  }
}
assert.deepEqual([broken, mutations], [9, 38]);
for (const [, point, , family] of attributes) {
  assert.equal(resolveMutation('mutation-3', 4, 4, 4, point).finalName, family + '-3');
}
assert.equal(resolveMutation('mutation-2', 4, 4, 1, 'intelligence').finalName, 'attaque-2');
assert.equal(resolveMutation('mutation-2', 1, 4, 4, 'force').finalName, 'defense-2');

function generate(key, level, route) {
  return buildReverseArchetypePlan({
    baseStats: { strength: 1, agility: 1, intelligence: 1, will: 1 },
    level: { current: level }, reverseArchetype: { key, mode: 'specialiste', route },
  });
}
const repair = generate('golgoth', 26);
assert.equal(getPendingRepairKey(initArchetypeProgress({ Archetype: repair.archetypeState })), 'golgoth');
assert.equal(getEntityEssenceRewards({ Archetype: repair.archetypeState }).length, 0);
const done = generate('golgoth', 27);
assert.equal(done.delta.bloodFury, 1);
assert.equal(getEntityEssenceRewards({ Archetype: done.archetypeState })[0].stageName, 'attaque-3');
const changed = generate('golgoth', 27, [{ key: 'golgoth', steps: 24 }, { key: 'oracle', steps: 2 }]);
assert.equal(changed.delta.hypercognition, 1);
assert.deepEqual(changed.meta.routeProgress.map(entry => entry.step), [25, 0]);
const archon = generate('archon', 22);
assert.equal(archon.archetypeState.current.mutationStages[19], 'attaque-3');
assert.equal(archon.delta.hypercognition, 1);
console.log('OK · 81 combinaisons Broken, 342 Mutations, égalités, essences, annulation et génération.');
