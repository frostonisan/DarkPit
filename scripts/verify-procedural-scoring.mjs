import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile, mkdir } from 'node:fs/promises';
import { resolve, relative, extname, sep } from 'node:path';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_PATH || 'playwright');
const root = resolve('docs');
const mime = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml' };
const server = createServer(async (req, res) => {
  let path = resolve(root, '.' + decodeURIComponent(new URL(req.url, 'http://localhost').pathname));
  const rel = relative(root, path);
  if (rel === '..' || rel.startsWith('..' + sep)) { res.writeHead(403).end(); return; }
  if (path === root) path = resolve(root, 'index.html');
  try { res.setHeader('Content-Type', mime[extname(path)] || 'application/octet-stream'); res.end(await readFile(path)); }
  catch { res.writeHead(404).end(); }
});
await new Promise(done => server.listen(0, '127.0.0.1', done));
const browser = await chromium.launch({ channel: 'msedge', headless: true });
try {
  const page = await browser.newPage({ viewport: { width: 1400, height: 950 } });
  const errors = [];
  page.on('pageerror', error => errors.push(error.stack || error.message));
  page.on('dialog', dialog => dialog.dismiss());
  await page.goto(`http://127.0.0.1:${server.address().port}/`, { waitUntil: 'load' });
  const lab = await browser.newPage();
  lab.on('pageerror', error => errors.push(error.message));
  const gameUrl = page.url();
  for (const [width, height] of [[1366, 768], [390, 844]]) {
    await lab.setViewportSize({ width, height });
    await lab.goto(gameUrl, { waitUntil: 'load' });
    await lab.reload({ waitUntil: 'load' });
    const label = lab.locator('#game-version');
    await label.waitFor({ state: 'visible' });
    assert.equal(await label.textContent(), 'The Dark Pit v' + JSON.parse(await readFile('package.json', 'utf8')).gameVersion);
    await lab.goto(pathToFileURL(resolve('docs/index-16.html')).href);
    const add = name => lab.getByRole('button', { name: 'Ajouter ' + name, exact: true }).click();
    const total = async expected => assert.equal(Number((await lab.locator('#total').innerText()).replace(/\s/g,'')), expected);
    await add('Volonté');
    await add('Charge');
    await add('Socle d’équipement');
    await add('Cases supplémentaires');
    await total(770);
    await add('Poids');
    await total(720);
    await lab.getByLabel('Points de Poids', { exact: true }).fill('-2');
    await total(870);
    await lab.locator('#reset').click();
    await total(0);
    assert.ok(await lab.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  }
  await lab.close();
  const result = await page.evaluate(async () => {
    const P = await import('/js/procedural/proc-bareme.js');
    const D = await import("/js/combat/statistics.js"), _D = await import("/js/ui/statistics/details.js");
    const E = await import("/js/entities/runtime.js");
    const S = await import("/js/storage/gameStorage.js");
    const U = await import("/js/ui/statistics/components.js"), _U = await import("/js/ui/codex/index.js");
    const R = await import("/js/entities/archetypes.js");
    const I = await import('/js/items/items.js');
    const { allAttackDetails: attackDetails } = await import('/js/data/attackList.js');
    const { stats } = await import('/js/data/statsData.js');
    const Rules = await import("/js/entities/rules.js");
    const Gear = await import('/js/items/armor.js');
    const Manager = await import('/js/items/itemManager.js');
    const { ItemDetails } = await import('/js/data/itemList.js');
    const checks = [];
    const check = (condition, label) => { if (!condition) throw new Error(label); checks.push(label); };
    const equal = (a, b, label) => check(Math.abs(a - b) < 0.00001, `${label}: ${a} / ${b}`);
    const buff = (stat, value, extra = {}) => ({ type: 'stat-buff', stat, value, ...extra });
    const Report = await import('/js/procedural/powerReport.js');
    const State = await import('/js/app/state.js');
    const entity = { id: 99101, name: 'Scoring', type: 'sbire', side: 'A', level: { current: 10 },
      baseStats: { HP: 100, physicalDamage: 20, piercingDamage: 20, speed: 1000, strength: 10, agility: 5, intelligence: 4 },
      Archetype: { current: { key: 'egare', step: 0 }, achieve: [], inProgress: {} },
      attacks: ['autoAttack'], stuff: {}, modifierStats: {} };
    const projected = E.projectEntityForPower(entity);
    const example = { id: 99111, baseStats: { physicalDamage: 10, physicalDamagePlus: 4, vigueur: 5 },
      modifierStats: { durable: { level: { physicalDamage: 5 }, derived: { physicalDamage: 999 } } }, attacks: [] };
    equal(D.calculateEntityPower(example, { equipment: [] }).score, 380, 'Accepted 380 example through production API');
    const prices = {
      sneeze: 235, autoAttack: 530, impulsion: 530, piqure: 530, quickAttack: 400, asticoterie: 455, venin: 595, incineration: 1345,
      soin: 700, resurrection: 1470, lancedejarret: 465, profanation: 2235, deadshot: 605,
      'morsure-goulue': 745, carapace: 310, 'frappe-fracassante': 650,
      boulassefeu: 895, 'regard-vide': 100, 'shot-p-r': 950, 'shot-p-c': 575, 'shot-m-c': 575,
      'shot-m-r': 540, 'shot-h-r': 1175, 'shot-h-c': 800, 'shot-b-r': 540,
    };
    const ratioPrice = (baseDamage, ratio, owner) => D.calculateAttackPower({
      ...attackDetails.find(a => a.functionName === 'autoAttack'), baseDamage, ratio: { physicalDamage: ratio },
    }, owner);
    const single = ratioPrice(30, 1), doubled = ratioPrice(0, 2), fixed = ratioPrice(60, 0);
    equal(single.reference.currentTotal, 900, 'Current price before potential');
    equal(single.reference.currentTotal, doubled.reference.currentTotal, 'Equal actual damage despite different ratios');
    equal(single.reference.projectedTotal, 2900, '1000 Power buys 200 PP without unlock fees');
    equal(single.reference.normalizedGain, 200, 'Projected gain normalized to 100 Power');
    equal(single.score, 960, '30% of normalized gain added to the current price');
    equal(doubled.score, 1020, 'Double ratio earns double potential at the same actual price');
    equal(fixed.score, 900, 'No ratio gives no potential');
    equal(ratioPrice(0, 1, { stats: { physicalDamage: 0 } }).reference.potentialBonus, 60,
      'Even an owner with zero power in the relevant stat benefits from the ratio');
    const { entitesNest } = await import('/js/data/entityNest.js');
    const { getPermanentStatChoices } = await import('/js/items/permanentItems.js');
    const permanentKeys = getPermanentStatChoices().map(item => item.key);
    check(['lifesteal','rangeAttack','brutality-old','fracass'].every(key => !permanentKeys.includes(key)),
      'Derived attack mechanics are not selectable permanent stats');
    const grouille = entitesNest.find(e => e.serial === 11);
    const prismAttack = entitesNest.find(e => e.name === 'grouille-doigt-admin').attackDetails[0];
    const prism = D.calculateAttackPower(prismAttack);
    equal(prism.reference.mastery, 10, 'Ten mastery slots on the prism override');
    equal(prism.score, 1380, 'Empty mastery slots are not priced as active essences');
    const bearer = { ...grouille, baseStats: { ...grouille.baseStats, physicalDamage: 8, speed: 1100 }, attackDetails: [prismAttack] };
    equal(D.calculateAttackPower(prismAttack, bearer).score, 1270, 'Owned prism uses the bearer');
    const priced = entity => D.calculateEntityPower(entity, { equipment: [] });
    equal(priced(bearer).details.filter(line => line.stat === 'ownedAttack').map(line => line.score).join(), '1270',
      'Native prism override included once');
    equal(priced(grouille).score, 736, 'Regular Grouille-Doigt has a simple physical attack');
    equal(priced({ ...grouille, baseStats: { ...grouille.baseStats, weight: 90 } }).score, 736, 'Birth weight is neutral');
    equal(priced({ ...grouille, baseStatSources: { crystal: { weight: -3 } } }).score, 886,
      'Permanent lightening earns 50 Power per point exactly once');
    const { inheritSummonEssences } = await import('/js/entities/summonTemplate.js');
    const summon = inheritSummonEssences(P.getProfanationTemplate(1), attackDetails.find(a => a.functionName === 'profanation'));
    const spawned = structuredClone(summon);
    const { ensureEntityAttackInstances } = await import('/js/combat/attackResolution.js');
    ensureEntityAttackInstances(spawned, attackDetails);
    equal(D.calculateEntityPower(summon, { equipment: [] }).score, 856, 'Summon uses native ratios and inherited blue essence');
    equal(D.calculateEntityPower(spawned, { equipment: [] }).score, 856, 'Spawning preserves the summon price');
    equal(D.calculateArmyPower([grouille, summon]).score, 736 + 856, 'Army counts the potential of each attack once');
    const drain = D.calculateAttackPower(attackDetails.find(a => a.functionName === 'morsure-goulue'));
    equal(drain.reference.directDps, 12 / 7.5, 'Neutral bite excludes resonance and uses the native cycle');
    equal(drain.reference.hps, (2 + 3) / 7.5, 'Bite heals from 20% of 12 HP lost and 10% of 30 magical power');
    equal(drain.reference.multiplier, 1.15, 'Lifesteal counts once as healing');
    equal(drain.reference.projectedTotal, 1178.75, 'Bite shares the budget between direct PP and lifesteal PM');
    const shell = attackDetails.find(a => a.functionName === 'carapace');
    const personal = D.calculateAttackPower(shell);
    const ally = D.calculateAttackPower({ ...shell, attackTarget: ['ally'] });
    equal(personal.reference.total, ally.reference.total * 0.95, 'Self discount applies to current power and potential before rounding');
    equal(personal.reference.hps, 0, 'Armor is not healing');
    const fireball = D.calculateAttackPower(attackDetails.find(a => a.functionName === 'boulassefeu'));
    equal(fireball.reference.directDps, 32 / 7, 'Nature-neutral rate excludes broken spells');
    equal(fireball.reference.dps - fireball.reference.directDps, 2 / 7, 'Each hit adds two burn damage total on the reference profile');
    equal(fireball.reference.multiplier, 1.15, 'A burn counts once regardless of tick count');
    const venin = attackDetails.find(a => a.functionName === 'venin');
    const poison = D.calculateAttackPower(venin);
    equal(poison.reference.directDps, 0, 'Venin deals no direct damage');
    check(poison.reference.dps > poison.reference.directDps, 'Poison contributes periodic DPS');
    equal(poison.reference.multiplier, 1, 'Venin has one consequence, even with multiple ticks');
    equal(poison.reference.projectedTotal, 900, 'Venin shares the budget between PM and the INT duration ratio');
    equal(poison.reference.potentialBonus, 9.375, 'Potential preserves fractions until final rounding');
    const mixedPoison = { ...venin, baseDamage: 4, ratio: { magicalDamage: 1 } };
    const splitProfile = { stats: { ...P.POWER_BAREME.attaque_reference, magicalDamage: 130, intelligence: 15 } };
    equal(D.calculateAttackPower(mixedPoison).reference.projectedTotal,
      D.calculateAttackPower(mixedPoison, splitProfile).reference.currentTotal,
      'PM used by both impact and poison still gets only half the budget');
    equal(D.calculateAttackPower(attackDetails.find(a => a.functionName === 'asticoterie')).reference.normalizedGain,
      0.46, 'A duration ratio contributes even if final rounding hides its gain');
    equal(D.calculateAttackPower({ ...venin, baseDamage: 1 }).reference.multiplier, 1.15,
      'Poison adds a second consequence only alongside direct damage');
    const raw = attackDetails.find(a => a.functionName === 'shot-h-r');
    equal(D.calculateAttackPower({ ...raw, isUndodgeable: true }).score, prices['shot-h-r'], 'No premium for undodgeable attacks');
    const colored = D.calculateAttackPower({ ...raw, essenceSlots: ['red','red','blue','blue','yellow'].map(color=>({color})) });
    equal(colored.details.find(line=>line.stat==='integrity').score,400,'One complete prism');
    const double = D.calculateAttackPower({ ...raw, essences: ['red','red','blue','blue','blue'] });
    equal(double.details.find(line=>line.stat==='integrity').score,450,'Two complete two-colour sets');
    const saved = JSON.stringify({ ...localStorage });
    const before = JSON.stringify([projected, E.entitesNestUp, attackDetails]);
    const random = Math.random;
    Math.random = () => { throw new Error('Power consumed gameplay randomness'); };
    try {
      for (const candidate of E.entitesNestUp) {
        const power = D.calculateEntityPower(candidate, { equipment: [] });
        check(Number.isFinite(power.score) && power.eligibleForGeneration, `Catalog entity ${candidate.name}`);
        if (candidate.serial === 10) {
          equal(power.score, 4299, 'Torche Noire, two attacks on the actual owner');
          equal(power.details.find(row => row.stat === 'attackDiversity').score, 56, '3% of 1140 + 725');
        }
      }
      const pair = P.evaluateItemPower(ItemDetails.find(item => item.serial === 'i25'));
      equal(pair.score, 356, 'Two attributes gain 3% on 200 points, plus the fixed 150');
      equal(pair.lineMixMultiplier, 1.03, 'Gear retains its diversity in the standalone price');
      for (const attack of attackDetails) {
        const score = D.calculateAttackPower(attack);
        check(score.eligibleForGeneration, `Known ratios for ${attack.functionName}`);
        equal(score.score, prices[attack.functionName], `Fixed catalogue attack ${attack.functionName}`);
        const owned = D.calculateAttackPower(attack, projected);
        equal(owned.score, D.calculateAttackPower(attack, { ...projected,
          battleBoosts: { physicalDamage: [{ mode: 'flat', value: 99999 }] } }).score, 'Temporary bonuses never change an owned price');
        equal(score.details.reduce((sum, row) => sum + row.score, 0), score.score, 'Attack ledger matches total');
      }
    } finally { Math.random = random; }
    check(JSON.stringify([projected, E.entitesNestUp, attackDetails]) === before, 'Scoring preserves entities and attack definitions');
    check(JSON.stringify({ ...localStorage }) === saved, 'Scoring writes no storage');
    const plain = attackDetails.find(attack => attack.functionName === 'quickAttack');
    const slower = { ...structuredClone(plain), cooldown: 30000 };
    check(D.calculateAttackPower(slower).score < D.calculateAttackPower(plain).score, 'A slower variant loses independent Power');
    const withStun = { ...structuredClone(plain), effets: ['stun'] };
    check(D.calculateAttackPower(withStun).score > D.calculateAttackPower(plain).score, 'Added effect gains its own price');
    const withLongStun = { ...withStun, effectOverrides: { stun: { effectDuration: 10 } } };
    equal(D.calculateAttackPower(withLongStun).score - D.calculateAttackPower(withStun).score, 115, 'Effect parameter changes are included before the multiplier');
    const prof = attackDetails.find(attack => attack.functionName === 'profanation');
    const levelFive = D.calculateAttackPower(prof, { stats: { intelligence: 12 } });
    equal(levelFive.reference.summonLevel, 5, 'Profanation uses rounded INT ratio');
    equal(levelFive.reference.multiplier, 1.35, 'Summoning, corpse and territory count once each');
    equal(levelFive.reference.projectedTotal, 2632.5, 'Profanation invests only in INT, ignoring unused PM');
    equal(D.calculateAttackPower(prof, { stats: { intelligence: 10000 } }).reference.potentialBonus, 0,
      'No potential once the summon level is capped');
    equal(levelFive.score, 2340, 'Level five, two 250 point premiums and one multiplier');
    const rez = attackDetails.find(attack => attack.functionName === 'resurrection');
    equal(D.calculateAttackPower(rez, { stats: { magicalDamage: 25 } }).score, 1465, 'Resurrection uses 22 restored HP without a second effect');
    equal(D.calculateAttackPower(prof, { level: 1 }).score, D.calculateAttackPower(prof, { level: 250 }).score, 'Invocation has no recursive owner calculation');
    const unknown = D.calculateEntityPower({ ...projected, attacks: ['unknown-test-spell'], attackDetails: undefined }, { equipment: [] });
    check(unknown.incomplete && !unknown.eligibleForGeneration, 'Unknown attack excluded from generation with explicit diagnostic');
    const formula = { flat: 5, ratios: [{ stat: 'unknownStat', coefficient: 1 }] };
    for (const [field, attack] of [
      ['ratio', { ...plain, ratio: { unknownStat: 1 } }],
      ['effects', { ...withStun, effectOverrides: { stun: { effectDuration: formula } } }],
      ['selfEffects', { ...plain, selfEffects: ['lifesteal'], selfEffectOverrides: { lifesteal: { effectMagicalRatio: formula } } }],
    ]) {
      const carrier = { ...projected, attackDetails: [attack] };
      for (const power of [D.calculateAttackPower(attack), D.calculateEntityPower(carrier, { equipment: [] }), D.calculateArmyPower([carrier])]) {
        check(!power.eligibleForGeneration && power.fallbacks.some(row => row.stat === 'unknownRatio'
          && row.path[0] === field && row.path.at(-1) === 'unknownStat'), `Unpriced ratio in ${field} propagates to the army`);
      }
    }
    const rank2 = stats.find(stat => stat.nature === 'umbra' && stat.type.endsWith('-2'));
    equal(P.filterRestrictedUmbras(entity, { [rank2.key]: 20 })[rank2.key], 0, 'Unawakened Umbra restrictions preserved');
    const frozen = { ...entity, level: { current: 250 }, reverseArchetype: 'tank', archetypeFrozen: true };
    const plan = R.buildReverseArchetypePlan(frozen, { preview: true });
    check(plan.archetypeState.current.key === 'egare' && !Object.keys(plan.delta).some(key => P.isUmbraRestricted(frozen, key)), 'Frozen reverse progression remains restricted');
    localStorage.removeItem('currentGameID');
    localStorage.removeItem('proceduralAdmin');
    S.saveToLocalStorage('playerExperience', 100);
    S.setAdminMode(true);
    equal(S.getAvailablePlayerExperience(), 1000000000100, 'Separate admin XP reserve');
    const payment = S.spendPlayerExperience(50);
    equal(payment.admin, 50, 'Admin reserve spent first');
    equal(S.getNormalPlayerExperience(), 100, 'Normal XP remains intact');
    S.setAdminMode(false);
    equal(S.getAvailablePlayerExperience(), 100, 'Leaving admin hides its reserve');
    S.creditPlayerExperience(20);
    S.setAdminMode(true);
    equal(S.getAvailablePlayerExperience(), 1000000000070, 'Toggle never repeats the grant and retains legitimate gains');
    S.creditPlayerExperience(25, { admin: true });
    S.setAdminMode(false);
    equal(S.getAvailablePlayerExperience(), 120, 'Admin refunds cannot become normal XP');
    check(S.spendPlayerExperience(121) === null, 'Insufficient balance cannot be spent');
    window.levelRunning = 'worldmap';
    const potion = ItemDetails.find(item => item.serial === 'i0');
    const inventoryBefore = localStorage.getItem('IngameItems');
    check(Manager.BuyItems(potion) === false && localStorage.getItem('IngameItems') === inventoryBefore, 'Insufficient shop balance creates no item');
    S.creditPlayerExperience(1000);
    const xpBefore = S.getNormalPlayerExperience();
    check(Manager.BuyItems(potion) === true, 'Normal shop purchase succeeds');
    equal(S.getNormalPlayerExperience(), xpBefore - potion.itemCost, 'Shop debits the displayed XP price');
    S.setAdminMode(true);
    const adminBefore = S.getAvailablePlayerExperience();
    check(Manager.BuyItems(potion) === true, 'Admin shop purchase succeeds');
    equal(S.getAvailablePlayerExperience(), adminBefore, 'Admin shop purchase is free');
    S.setAdminMode(false);
    S.creditPlayerExperience(20000);
    const info = S.loadPlayerInfo();
    info.battleSlotCount = 24;
    S.savePlayerInfo(info);
    const beforeFailure = S.getNormalPlayerExperience();
    check(Manager.BuyItems(ItemDetails.find(item => item.battleSlotBonus)) === false, 'Failed acquisition is rejected');
    equal(S.getNormalPlayerExperience(), beforeFailure, 'Failed acquisition refunds the normal wallet');
    const protectedEntity = structuredClone(E.entitesNestUp[0]);
    Object.assign(protectedEntity, { id: 99104, reverseArchetype: undefined, archetypeFrozen: true,
      baseStats: { HP: 100, strength: 20, intelligence: 20, agility: 20, charge: 3, speed: 1000, physicalDamage: 20 },
      level: { current: 1 }, Archetype: { current: { key: 'egare', step: 0 }, achieve: [], inProgress: [] },
      modifierStats: {}, stuff: { slot1: ['e-scoring-blocked'] } });
    const blockedGear = { serial: 'i42', equippedId: 'e-scoring-blocked', itemId: 'i42-scoring-blocked',
      itemType: ['stuff'], equippedTo: protectedEntity.id, armorReserve: { current: 20, max: 80 },
      Stuffeffets: [buff('armor', 80), buff('robustness', 100), buff('brutality', 100), buff('physicalResistance', 20)] };
    E.recomputeEntityStats(protectedEntity, { persistEquipment: false, equippedItems: [blockedGear] });
    equal(protectedEntity.stats.robustness, 0, 'Equipped rank two Umbra is inactive on Frozen entity');
    equal(protectedEntity.stats.armor.current, 20, 'No derived Robustness armor leaks through the restriction');
    equal(protectedEntity.stats.physicalResistance, 20, 'Ordinary equipment resistance stays active');
    protectedEntity.battleBoosts = { brutality: [{ mode: 'flat', value: 50 }], physicalDamage: [{ mode: 'flat', value: 7 }] };
    equal(Rules.getSafe(protectedEntity, 'brutality'), 0, 'Battle buffs cannot bypass the Umbra restriction');
    equal(Rules.getSafe(protectedEntity, 'physicalDamage'), 27, 'Ordinary battle buffs remain active');
    const restrictedHelp = _D.calculateStatsDisplay('robustness', protectedEntity);
    check(restrictedHelp.helpContent.includes('doit être éveillée'), 'Umbra helper explains the awakening requirement');
    const dagger = ItemDetails.find(item => item.serial === 'i13');
    const daggerPower = I.calculateItemPower(dagger);
    equal(daggerPower.equipmentProfiles, 24, 'The inventory uses the level-one panel');
    equal(dagger.power, daggerPower.score, 'The catalog and item display agree');
    equal(daggerPower.score, 233, 'Dagger includes the mean attack and rotation gain');
    const worn = D.calculateEntityPower(protectedEntity, { equipment: [blockedGear] });
    const beforeWear = worn.score;
    const equipped = worn.details.find(row => row.stat === 'equipmentDefense').survival.targetProfile;
    equal(equipped.armor, 80, 'Survival counts nominal equipment armor without restricted Robustness');
    equal(equipped.stats.physicalResistance, 20, 'Survival includes the equipment resistance once');
    check(!worn.details.some(row => row.stat === 'equipmentReference'), 'No average added to the wearer');
    const automatic = attackDetails.find(attack => attack.functionName === 'autoAttack');
    const armorRatio = { ...automatic, ratio: { armor: 0.5 }, baseDamage: 0 };
    equal(D.calculateAttackPower(armorRatio, protectedEntity).reference.impact, 40, 'Armor ratio uses the full equipment reserve');
    equal(D.calculateAttackPower(automatic, protectedEntity).reference.impact, 15, 'No combat buff in the owned damage');
    Gear.consumeEntityArmor(protectedEntity, 5);
    equal(D.calculateAttackPower(armorRatio, protectedEntity).reference.impact, 40, 'Spent armor does not lower Power');
    blockedGear.armorReserve.current = protectedEntity.armorLayers.stuff['e-scoring-blocked'].reserve.current;
    const afterWear = D.calculateEntityPower(protectedEntity, { equipment: [blockedGear] }).score;
    equal(beforeWear, afterWear, 'Real armor wear preserves nominal Power');
    const relative = (stat, value = 10) => buff(stat, value, { mode: 'percent' });
    const wearPercent = (...effects) => {
      const owner = structuredClone(entitesNest.find(entry => entry.serial === 12));
      Object.assign(owner.baseStats, { HP: { current: 61, max: 100 }, charge: 1, strength: 150, eternalLife: 10, fadedLife: 10 });
      owner.stuff = { slot1: ['ePercent'] };
      const equipment = [{ itemType: ['stuff'], equippedId: 'ePercent', itemId: 'sample',
        equippedTo: owner.id, Stuffeffets: effects }];
      const recompute = () => E.recomputeEntityStats(owner, { persistEquipment: false, equippedItems: equipment });
      recompute();
      const price = () => D.calculateEntityPower(owner, { equipment });
      return { owner, equipment, price, recompute };
    };
    for (const effect of [relative('armor'), buff('armor', { percent: 10 })]) {
      const { owner, equipment, price, recompute } = wearPercent(effect);
      equal(owner.stats.armor.totalMax, 26, 'Escargot gains two armor from 24');
      const initial = price();
      equal(initial.details.find(row => row.stat === 'equippedItem').score, 320, 'Armor fee and actual points');
      equal(initial.details.find(row => row.stat === 'equipmentDefense').survival.targetProfile.armor, 26,
        'Armor is counted once in survival');
      equal(I.calculateItemPower(equipment[0]).score, 333, 'Inventory keeps the neutral price');
      Gear.consumeEntityArmor(owner, 25);
      recompute();
      equal(owner.stats.armor.current, 1, 'Recomputing a relative armor layer cannot refill it');
      equal(price().score, initial.score, 'Price independent of wear');
    }
    const scaled = wearPercent(relative('strength'), relative('eternalLife'), relative('fadedLife'));
    equal(scaled.owner.stats.strength, 157.5, 'Wearer threshold applied');
    equal(scaled.owner.stats.eternalLife.max, 11, 'Relative life effect is not ten charges');
    equal(scaled.owner.stats.fadedLife, 11, 'Faded life reserve scales once');
    const scaledPower = scaled.price().details.find(row => row.stat === 'equippedItem').breakdown;
    const scaledSurvival = scaled.price().details.find(row => row.stat === 'equipmentDefense').survival;
    equal(scaledSurvival.restored, 550, 'Eleven faded lives restore fifty HP each');
    equal(scaledSurvival.targetProfile.hp - scaledSurvival.restored, 100,
      'A relative Force bonus keeps the full HP capacity of an object pool');
    equal(scaledPower.details.find(row => row.stat === 'strength').score, 750, 'Only the actual +7.5 is priced');
    const stocks = await import('/js/items/resourceStocks.js');
    stocks.consumeFadedLife(scaled.owner);
    stocks.consumeRechargeableLife(scaled.owner, 'eternalLife');
    scaled.recompute();
    equal(scaled.owner.stats.fadedLife, 10, 'Spent faded life stays spent');
    equal(scaled.owner.stats.eternalLife.current, 10, 'Eternal recharge timer survives recomputation');
    equal(scaled.price().details.find(row => row.stat === 'equippedItem').score, scaledPower.score,
      'Spent lives do not change capacity pricing');
    check(protectedEntity.archetypeFrozen, 'Combat resource changes preserve Frozen');
    const graphForward = D.calculateStatGraphValue({ armor: { current: 10, max: 500 }, robustness: 1 }, stats);
    const graphReverse = D.calculateStatGraphValue({ robustness: 1, armor: { current: 10, max: 500 } }, stats);
    check(JSON.stringify(graphForward) === JSON.stringify(graphReverse), 'Graph scoring is independent of key order');
    const Upgrade = await import("/js/ui/codex/stats.js"), _Upgrade = await import("/js/entities/progression.js");
    const levelFixture = { id: 99109, name: 'Frozen XP test', type: 'sbire', side: 'A', level: 1,
      archetypeFrozen: true, baseStats: { HP: 100, will: 20, strength: 1, agility: 1, intelligence: 1 },
      attacks: ['autoAttack'] };
    E.enrichEntityStats(levelFixture);
    E.entites.push(levelFixture);
    S.saveToLocalStorage('selectedArmyA', [levelFixture]);
    S.saveToLocalStorage('ArmyA', { entities: [levelFixture] });
    S.saveToLocalStorage('playerExperience', 0);
    S.setAdminMode(true);
    const form = Upgrade.createLevelUpForm(levelFixture);
    document.body.appendChild(form);
    form.querySelector('.axis-line[data-key="strength"] .right-arrow').click();
    const oldLevel = levelFixture.level.current;
    S.setAdminMode(false);
    form.querySelector('.confirm-button.yes').click();
    equal(levelFixture.level.current, oldLevel, 'Leaving admin during preview cannot commit unpaid levels');
    S.setAdminMode(true);
    const reserveBeforeLevel = S.getAdminSettings().experience;
    form.querySelector('.confirm-button.yes').click();
    equal(levelFixture.level.current, oldLevel + 1, 'The same preview commits when funding is restored');
    const spent = reserveBeforeLevel - S.getAdminSettings().experience;
    equal(levelFixture.adminExperienceSpent, spent, 'Confirmed levels remember the admin XP origin');
    check(spent > 0 && levelFixture.archetypeFrozen && levelFixture.Archetype.current.key === 'egare', 'Manual progression preserves Frozen');
    S.setAdminMode(false);
    const reserveBeforeReset = S.getAdminSettings().experience;
    const reset = await _Upgrade.resetEntityProgression(levelFixture);
    check(reset.ok && levelFixture.archetypeFrozen, 'Umbilical reset preserves Frozen');
    equal(S.getNormalPlayerExperience(), 0, 'Umbilical refund does not launder admin XP');
    equal(S.getAdminSettings().experience - reserveBeforeReset, reset.refundXP, 'Umbilical refund returns to the original reserve');
    equal(S.loadFromLocalStorage('selectedArmyA', [])[0].adminExperienceSpent, 0, 'Refunded admin spending is cleared in the save');
    S.setAdminMode(true);
    E.entites.splice(0, E.entites.length, projected);
    const panel = U.createEntityPowerValue(projected);
    const attackPanel = U.createAttackPowerValue(automatic, projected);
    const item = { itemId: 'power-item', equippedId: 'e-power-gear', equippedTo: projected.id,
      itemType: ['stuff'], Stuffeffets: [buff('armor', 80)], armorReserve: { current: 10, max: 80 } };
    const itemPanel = Manager.createItemPowerValue(item);
    const wait = () => new Promise(resolve => setTimeout(resolve, 300));
    document.body.append(panel, attackPanel, itemPanel);
    check(panel.textContent.startsWith('Power : ') && panel.title.includes('Barème'), 'Admin label and detailed tooltip');
    check(panel.title.includes('Survie moyenne') && panel.title.includes('30 %'), 'Defense interaction in the entity tooltip');
    check(panel.title.includes('Rotation (dégâts et soins par seconde)'), 'Entity tooltip explains net output');
    const initialScore = panel._powerResult.score;
    const opponent = panel._powerResult.details.find(row => row.stat === 'opponentInteraction');
    equal(opponent.score, -6, 'The same reference panel applies to a custom entity');
    check(panel.title.includes('Adversaires de référence'), 'Admin tooltip explains the opponent correction');
    const config = P.POWER_BAREME.adversaires;
    const opponentWeight = config.taux;
    config.taux = 0;
    U.refreshDisplayedPowers();
    equal(panel._powerResult.score, initialScore - opponent.score, 'Disabling opponents restores the neutral price');
    const correction = panel._powerResult.details.find(row => row.stat === 'rotationInteraction');
    const rotation = P.POWER_BAREME.rotation;
    const weight = rotation.taux;
    rotation.taux = 0;
    U.refreshDisplayedPowers();
    equal(panel._powerResult.score, initialScore - opponent.score - correction.score, 'Disabling rotation restores the prior entity price');
    equal(attackPanel._powerResult.score, 480, 'Entity rotation never changes individual prices');
    rotation.taux = weight;
    U.refreshDisplayedPowers();
    equal(panel._powerResult.score, initialScore - opponent.score, 'Restoring rotation refreshes the same display');
    const survival = P.POWER_BAREME.survie;
    const oldWeight = survival.taux;
    survival.taux = 0;
    U.refreshDisplayedPowers();
    equal(panel._powerResult.score, initialScore - opponent.score - 115, 'Disabling the interaction restores the 100 HP tariff');
    survival.taux = oldWeight;
    config.taux = opponentWeight;
    U.refreshDisplayedPowers();
    equal(panel._powerResult.score, initialScore, 'Restoring the interaction refreshes the tooltip');
    S.setAdminMode(false);
    check(panel.hidden && attackPanel.hidden && itemPanel.hidden, 'Normal mode hides all three Power displays');
    S.setAdminMode(true);
    const prior = panel.textContent;
    equal(attackPanel._powerResult.score, 480, 'Owned price on the attack panel');
    check(attackPanel.title.includes('Potentiel des ratios') && attackPanel.title.includes('30 %'), 'Power tooltip explains the potential');
    projected.baseStats.physicalDamage += 5;
    window.dispatchEvent(new CustomEvent('selectedArmyAUpdated'));
    await wait();
    check(panel.textContent !== prior, 'Off-combat edit refreshes on its existing event');
    equal(attackPanel._powerResult.score, 500, 'Attack panel follows its owner after an off-combat edit');
    const oldPrice = P.POWER_BAREME.statistiques.physicalDamage.valeur_par_point;
    P.POWER_BAREME.statistiques.physicalDamage.valeur_par_point += 1;
    U.refreshDisplayedPowers();
    equal(panel._powerResult.score, D.calculateEntityPower(projected).score, 'Tariff edit invalidates cached display');
    equal(attackPanel._powerResult.score, 495, 'Potential follows the updated cost per point');
    P.POWER_BAREME.statistiques.physicalDamage.valeur_par_point = oldPrice;
    const potential = P.POWER_BAREME.attaque_nouvelle.potentiel;
    const oldRate = potential.taux;
    potential.taux = 0;
    U.refreshDisplayedPowers();
    equal(attackPanel._powerResult.score, 470, 'Disabling potential restores the original price');
    potential.taux = oldRate;
    U.refreshDisplayedPowers();
    equal(attackPanel._powerResult.score, 500, 'Restoring the potential rate refreshes the same attack panel');
    const oneCell = panel._powerResult.score;
    projected.footprint = [[0,0],[1,0]];
    U.refreshDisplayedPowers();
    equal(panel._powerResult.score, oneCell - 100, 'Footprint change invalidates the Power display');
    delete projected.footprint;
    U.refreshDisplayedPowers();
    const stable = panel._powerResult;
    await wait();
    check(panel._powerResult === stable, 'Idle view has no periodic recalculation');
    const codex = document.createElement('div');
    _U.createEntityCodex(projected, codex);
    check(!!codex.querySelector('.entity-power-name-row .entity-power-value'), 'Codex puts Power next to entity name');
    projected.stuff = { slot1: [item.equippedId] };
    S.saveToLocalStorage('equippedItems', [item]);
    S.saveToLocalStorage('IngameItems', [item]);
    S.saveToLocalStorage('PlayerSave', { equippedItems: [item], Playerinventory: [], battleSlots: [], battleGroundItems: [] });
    S.saveToLocalStorage('ChestLoot', { chests: [] });
    S.saveToLocalStorage('PersistentCorpseLootSources', { corpses: [] });
    window.selectedArmyA = []; window.selectedArmyB = [];
    S.saveToLocalStorage('selectedArmyA', [projected]);
    S.saveToLocalStorage('ArmyB', { armies: { 'power-enemy': { entities: [{ ...structuredClone(projected), id: 99102, side: 'B', stuff: {} }] } } });
    S.saveToLocalStorage('EntityLoot', { entities: [{ ...structuredClone(example), id: 'loot-one' }] });
    const savedExport = JSON.stringify({ ...localStorage });
    const report = Report.createSessionPowerReport();
    const exported = report.entities.find(row => row.id === projected.id);
    const exportedRotation = exported.power.details.find(row => row.stat === 'rotationInteraction').rotation;
    check(exportedRotation.damage > 0 && exportedRotation.weight === 0.30, 'Session export preserves rotation and its weight');
    equal(exported.power.details.find(row => row.stat === 'defenseInteraction').survival.effectiveHp, 100,
      'Export preserves the intrinsic survival estimate');
    equal(exported.attacks[0].power.score, 500, 'Export uses the same bearer as the attack panel');
    equal(exported.attacks[0].power.reference.potentialBonus, 30, 'Export preserves the potential breakdown');
    equal(exported.attacks[0].power.score, exported.power.details.find(row => row.stat === 'ownedAttack').score, 'Export and entity totals agree');
    check(report.counts.entities === 3 && report.counts.items === 1 && report.counts.attacks === 2, `Full session includes remote army, loot entity and deduplicated item: ${JSON.stringify(report.counts)}`);
    check(report.entities.find(row => row.id === 'loot-one').power.score === 380, 'Full export preserves accepted example');
    check(report.items[0].power.score === 1100, 'Export prices nominal item reserves');
    check(JSON.stringify({ ...localStorage }) === savedExport, 'Session export is read-only');
    const percentItem = { ...item, Stuffeffets: [relative('strength')] };
    S.saveToLocalStorage('equippedItems', [percentItem]);
    S.saveToLocalStorage('PlayerSave', { equippedItems: [percentItem], Playerinventory: [], battleSlots: [], battleGroundItems: [] });
    const percentPanel = Manager.createItemPowerValue(percentItem);
    const exportedItem = Report.createSessionPowerReport().items[0];
    equal(exportedItem.inventoryPower.score, 370, 'Export keeps the inventory estimate');
    equal(exportedItem.power.score, 250, 'Export uses ten Force on wearer');
    equal(percentPanel._powerResult.score, exportedItem.power.score, 'Worn tooltip matches export');
    check(percentPanel.title.includes('sur le porteur'), 'Tooltip explains actual gain');
    projected.baseStats.strength += 10;
    percentPanel._refreshPower();
    equal(percentPanel._powerResult.score, 350, 'Equipped tooltip follows wearer edits');
    projected.baseStats.strength -= 10;
    S.saveToLocalStorage('equippedItems', [item]);
    S.saveToLocalStorage('PlayerSave', { equippedItems: [item], Playerinventory: [], battleSlots: [], battleGroundItems: [] });
    const Admin = await import('/js/debug/admin.js');
    Admin.AdminButtons();
    const buttons = ['PowerArmyA', 'PowerArmyB', 'downloadSessionPower'].map(id => document.getElementById(id));
    check(buttons.every(Boolean), 'Three Power download buttons exist');
    const header = document.createElement('h2'); header.textContent = 'Power — barème du porteur';
    const fixture = document.createElement('div'); fixture.style.cssText = 'display:flex;gap:12px;flex-wrap:wrap';
    fixture.append(panel, attackPanel, itemPanel, ...buttons);
    document.body.replaceChildren(header, fixture);
    document.documentElement.style.cssText = 'width:100%;min-width:0';
    document.body.style.cssText = 'margin:0;padding:16px;background:#111;color:#eee;min-height:100vh;box-sizing:border-box;width:100%;min-width:0';
    return { checks, report };
  });
  console.log(result.checks.join('\n'));
  for (const id of ['PowerArmyA', 'downloadSessionPower']) {
    const downloading = page.waitForEvent('download');
    await page.locator(`#${id}`).click();
    const download = await downloading;
    const report = JSON.parse(await readFile(await download.path(), 'utf8'));
    if (id === 'downloadSessionPower') {
      assert.equal(download.suggestedFilename(), 'PowerPartie.json');
      assert.equal(report.bareme.version, 16);
      assert.equal(report.bareme.prime_potentiel_pourcentage, 0.10);
      assert.equal(report.bareme.diversite.pourcent_par_ajout, 3);
      assert.equal(report.bareme.effet_temporaire.duree_reference_secondes, 60);
      assert.equal(report.bareme.adversaires.taux, 0.30);
      assert.equal(report.bareme.rotation.taux, 0.30);
      assert.equal(report.bareme.survie.taux, 0.30);
      assert.equal(report.counts.entities, 3);
      assert.equal(report.entities.find(row => row.id === 'loot-one').power.score, 380);
    } else assert.equal(report.side, 'A');
  }
  const powerOutput = `outputs/power-bareme-v${result.report.bareme.version}`;
  await mkdir(powerOutput, { recursive: true });
  await page.screenshot({ path: powerOutput + '/desktop.png', fullPage: true });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({ path: powerOutput + '/mobile.png', fullPage: true });
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false, 'Mobile overflow');
  assert.deepEqual(errors, [], 'Browser runtime errors');
  const combat = await page.evaluate(async () => {
    const P = await import('/js/procedural/proc-bareme.js');
    const D = await import('/js/combat/statistics.js');
    const E = await import('/js/entities/runtime.js');
    const G = await import('/js/app/state.js');
    const U = await import('/js/ui/statistics/components.js');
    const I = await import('/js/items/items.js');
    const App = await import('/js/ui/application.js');
    const Pause = await import('/js/combat/pause.js');
    const Clock = await import('/js/combat/clock.js');
    const S = await import('/js/storage/gameStorage.js');
    const Report = await import('/js/procedural/powerReport.js');
    const checks = [];
    const check = (v, label) => { if (!v) throw new Error(label); checks.push(label); };
    window.levelRunning = 'scripted'; App.createGameContainer(); App.GameUi();
    for (const count of [10, 40, 80]) {
      G.StopGame(); G.resetBattleResolution(); E.entites.length = 0;
      for (let i = 0; i < count; i++) {
        const entity = E.enrichEntityStats({ id: 700000 + i, name: 'Power combat', type: i === 0 ? 'lord' : 'sbire',
          side: i < count / 2 ? 'A' : 'B', role: 'gueux', level: 1, attacks: ['autoAttack'],
          baseStats: { HP: 100000, physicalDamage: 1, piercingDamage: 1, speed: 10000 }, stuff: {} });
        entity.isDEAD = false; entity.statut = ['alive']; E.entites.push(entity);
      }
      const panel = U.createEntityPowerValue(E.entites[0]); document.body.append(panel);
      const baseline = panel._powerResult;
      G.startGame();
      check(G.gameStarted && !P.isPowerCalculationAllowed(), `${count}: battle lifecycle locks Power`);
      const trap = new Proxy({}, { get() { throw new Error('Power read live combat input'); }, ownKeys() { throw new Error('Power enumerated combat input'); } });
      check(D.calculateEntityPower(trap).deferred && D.calculateAttackPower(trap).deferred && D.calculateArmyPower(trap).deferred, `${count}: all entity/attack/army entry points stop before reading inputs`);
      check(I.calculateItemPower(trap).deferred && I.applyItemPower(trap) === trap, `${count}: item creation/display cannot calculate Power`);
      for (const event of ['selectedArmyAUpdated', 'equippedItemsUpdated', 'attackMasteryChanged']) window.dispatchEvent(new CustomEvent(event, { detail: {
        entity: E.entites[0], attack: E.entites[0].attackDetails[0], before: { level: 1 }, after: { level: 1 },
      } }));
      U.refreshDisplayedPowers(); panel._refreshPower();
      let blocked = false; try { Report.createSessionPowerReport(); } catch { blocked = true; }
      check(blocked, `${count}: export does not calculate during combat`);
      await new Promise(resolve => setTimeout(resolve, 400));
      check(panel._powerResult === baseline, `${count}: visible cached Power remains frozen across events and frames`);
      S.setAdminMode(false);
      check(panel.hidden && panel._powerResult === baseline, `${count}: leaving admin hides cached Power without recalculating`);
      S.setAdminMode(true);
      if (count === 40) {
        await Pause.pauseCombat();
        check(Clock.isCombatPaused() && !P.isPowerCalculationAllowed(), 'Tactical pause keeps Power locked');
        await Pause.resumeCombat();
        check(!Clock.isCombatPaused() && !P.isPowerCalculationAllowed(), 'Resuming the fight keeps Power locked');
      }
      G.StopGame();
      check(P.isPowerCalculationAllowed(), `${count}: stop releases guard`);
      panel.remove();
    }
    E.entites.length = 0;
    G.restoreRunningBattle();
    check(!P.isPowerCalculationAllowed(), 'Restoring a paused/running battle restores Power lock');
    G.StopGame();
    return checks;
  });
  assert.deepEqual(errors, [], 'Battle guard runtime errors');
  console.log(combat.join('\n'));
  console.log(`PASS: ${result.checks.length + combat.length} browser checks, exports, desktop/mobile, combat locks at 10/40/80`);
} finally {
  await browser.close();
  await new Promise(done => server.close(done));
}
