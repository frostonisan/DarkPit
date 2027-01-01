import assert from 'node:assert/strict';
import { installEntityTestEnvironment } from './entity-test-environment.mjs';
const store = await installEntityTestEnvironment();
const { entitesNest } = await import('../docs/js/data/entityNest.js');
const { generateWildSpecies, generateWildEntity, wildArchetypeChoices, wildEncounterWeight,
    pickWildSpecies, wildRoleProfile } = await import('../docs/js/entities/wildGeneration.js');
const { recomputeEntityStats } = await import('../docs/js/entities/model.js');
const { calculateEntityPower } = await import('../docs/js/combat/statCalculations.js');
const { getStatContributions } = await import('../docs/js/entities/statProvenance.js');
const { stats } = await import('../docs/js/data/statsData.js');
const { previewEntityReset } = await import('../docs/js/entities/progression.js');
const { scrollAttacks } = await import('../docs/js/data/attackList.js');
const regular = entitesNest.filter(e => e.spawn.includes('battle'));
const template = serial => entitesNest.find(t => t.serial === serial);
const before = structuredClone(entitesNest);
const seed = () => .4;
const writes = store.writes;

assert.deepEqual(regular.filter(e => !e.spawn.includes('shop')).map(e => e.serial), [10,25]);
for (const e of entitesNest) {
    if (e.adminOnly || [666,4568773,900012].includes(e.serial)) assert.deepEqual(e.spawn,[]);
    if (e.spawn.includes('shop')) assert.equal(e.type,'sbire');
    if (!e.spawn.length) continue;
    assert.ok(Object.values(e.biome).every(n => [10,25,50,75,100].includes(n)));
    assert.ok([5,15,25,35,45,60,80,100,120].includes(e['p-lvl']));
}
for (const biome of ['lande','village','prison','grotte','forest','marecage','zelen','desert','glacier','magma','citadelle','throne']) {
    assert.ok(regular.some(e => e.type === 'sbire' && e.biome[biome]));
    for (const value of [0,.001,.2,.4,.7,.9999]) {
        const chosen = pickWildSpecies(entitesNest,biome,40,() => value);
        assert.ok(chosen.biome[biome] && chosen.spawn.includes('battle'));
    }
}
assert.equal(pickWildSpecies(entitesNest,'homecamp',1),null);
assert.equal(wildEncounterWeight(template(10),'forest',100),0);
assert.ok(wildEncounterWeight(template(10),'magma',100) > wildEncounterWeight(template(10),'magma',5));
assert.ok(wildArchetypeChoices(template(10)).close.every(entry => entry.gap <= .15));
assert.equal(wildArchetypeChoices(template(15)).close.length,1,'nearest when all outside tolerance');

const manual = { ...template(20), 'p-archetype':['oracle'], 'p-attacks':['a5','incineration'] };
for (const value of [0, .04, .1, .9]) {
    const unit = generateWildEntity(manual, { level:50, alpha:false, random:()=>value });
    assert.equal(unit.wild.target,'oracle');
    assert.equal(unit.wild.exception,value < .05);
    assert.deepEqual(unit.attacks,['soin','incineration']);
}
const mage = { ...template(20), attacks:[] };
const weighted = { ...mage, 'p-archetype':{ arcaniste:75, oracle:25 } };
assert.equal(generateWildEntity(weighted,{alpha:false,random:()=>.74}).wild.target,'arcaniste');
assert.equal(generateWildEntity(weighted,{alpha:false,random:()=>.76}).wild.target,'oracle');
for (const value of [.05,.4,.94]) {
    const unit = generateWildEntity(mage, { level:1, alpha:false, random:()=>value });
    assert.equal(unit.attackDetails.length,1);
    assert.ok(unit.attackDetails[0].attacknature.includes('magicalDamage'));
}
for (const [stat, expected] of [['esprit','attaque'],['integrite','defense'],['haste','utilitaire']]) {
    assert.equal(wildRoleProfile({stats:{[stat]:10}})[expected],1);
}
assert.equal(generateWildSpecies(10,{random:()=>.00099}).isAlpha,true);
assert.equal(generateWildSpecies(10,{random:()=>.001}).isAlpha,false);
const normal = generateWildSpecies(10,{level:50,alpha:false,random:seed});
const alpha = generateWildSpecies(10,{level:50,alpha:true,random:seed});
assert.ok(alpha.wild.alphaUmbra && alpha.stats[alpha.wild.alphaUmbra] === 1);
assert.equal(alpha.stats.intelligence,Math.round(normal.stats.intelligence * 1.5));
const sources = getStatContributions(alpha,'intelligence');
assert.deepEqual(sources.filter(s => s.source === 'Alpha').map(s => s.value),[17]);
assert.equal(sources.reduce((sum,s) => sum + s.value,0),alpha.stats.intelligence);
assert.equal(alpha.stats.HP.max,Math.round(normal.stats.HP.max * 1.5));
assert.equal(alpha.modifierStats.durable.alpha.speed,-600);
assert.ok(calculateEntityPower(alpha).score > calculateEntityPower(normal).score);
const original = structuredClone(alpha.modifierStats.durable.alpha);
const restored = JSON.parse(JSON.stringify(alpha));
recomputeEntityStats(restored,{persistEquipment:false});
assert.deepEqual(restored.modifierStats.durable.alpha,original);
assert.deepEqual(restored.attacks,alpha.attacks);
const reset = previewEntityReset(restored).projection;
assert.equal(reset.level.current,1);
assert.equal(reset.stats[alpha.wild.alphaUmbra],1);
assert.equal(reset.modifierStats.durable.alpha.HP,28);
assert.equal(reset.modifierStats.durable.alpha.intelligence,4);
assert.ok(!generateWildSpecies(10,{level:50,alpha:true,random:()=>.5}).wild.alphaUmbra);
for (const [known, tier] of [[null,1],['esprit',2],['inflexion',3],['hypercognition',3]]) {
    const baseStats = {...mage.baseStats};
    if (known) baseStats[known] = 2;
    const entity = generateWildEntity({...mage,baseStats},{alpha:true,random:seed});
    const key = entity.wild.alphaUmbra;
    assert.notEqual(key,known);
    assert.equal(stats.find(s => s.key === key).type.split('-')[1],String(tier));
    assert.equal(entity.stats[key],1);
}
for (const t of regular) {
    for (const level of [1,50,120,150]) {
        let i = 0;
        const e = generateWildEntity(t,{level,alpha:true,random:()=> (++i%2 ? .9999 : .0001)});
        assert.equal(e.level.current,level);
        assert.equal(e.attacks.length,new Set(e.attacks).size);
        assert.ok(t.attacks.every(key => e.attacks.includes(key)));
        assert.ok(e.attacks.every(key => scrollAttacks.some(a => a.functionName === key)));
        assert.ok(e.baseStats.HP >= .8*t.baseStats.HP && e.baseStats.HP <= 1.2*t.baseStats.HP);
        assert.deepEqual(e.baseStats.shift,t.baseStats.shift);
        const power = calculateEntityPower(e);
        assert.ok(power.eligibleForGeneration && power.score > 0,t.name + ' ' + level);
    }
}
assert.deepEqual(entitesNest,before);
assert.equal(store.writes,writes,'simulation cannot change player storage');
console.log('PASS: habitats, spawn, profiles, native attacks, genetic limits, Alpha tiers, power, resets, isolation.');
