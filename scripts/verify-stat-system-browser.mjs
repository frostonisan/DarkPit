import assert from 'node:assert/strict';
import { dismissStarterForFixture } from './browser-test-fixture.mjs';
import { createServer } from 'node:http';
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { resolve, relative, extname, sep } from 'node:path';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const root = resolve('docs');
const output = resolve('outputs/stat-system');
await mkdir(output, { recursive: true });
const server = createServer(async (req, res) => {
  const file = resolve(root, '.' + decodeURIComponent(new URL(req.url, 'http://localhost').pathname));
  const rel = relative(root, file);
  if (rel === '..' || rel.startsWith('..' + sep)) return res.writeHead(403).end();
  try {
    res.setHeader('Content-Type', ({ '.js': 'text/javascript', '.html': 'text/html', '.css': 'text/css', '.svg': 'image/svg+xml' })[extname(file)] || 'application/octet-stream');
    res.end(await readFile(file === root ? resolve(root, 'index.html') : file));
  } catch { res.writeHead(404).end(); }
});
await new Promise(done => server.listen(0, '127.0.0.1', done));
const browser = await chromium.launch({ channel: process.env.PLAYWRIGHT_CHANNEL || 'msedge', headless: true });
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(`http://127.0.0.1:${server.address().port}/index.html`);
  await dismissStarterForFixture(page);
  // Keep the historical lab isolated from the production module startup graph.
  await page.evaluate(async () => {
    const lab = document.createElement('iframe');
    lab.hidden = true;
    const loaded = new Promise((resolve, reject) => { lab.onload = resolve; lab.onerror = reject; });
    lab.src = '/index-13.html';
    document.body.append(lab);
    await loaded;
    window.statLab = lab.contentWindow.statLab;
  });
  const report = await page.evaluate(async () => {
    // Enter the game's module graph in its normal startup order.
    await Promise.all([import("/js/ui/application.js"), import("/js/ui/attacks.js"), import("/js/ui/codex/index.js"), import("/js/ui/codex/profile.js"), import("/js/ui/codex/stats.js"), import("/js/ui/dialogue.js"), import("/js/ui/display.js"), import("/js/ui/drag.js"), import("/js/ui/essences.js"), import("/js/ui/inventory.js"), import("/js/ui/navigation.js"), import("/js/ui/statistics/components.js"), import("/js/ui/statistics/details.js"), import("/js/ui/statistics/helpers.js")]).then(parts => Object.defineProperties({}, Object.fromEntries(parts.flatMap(part => Object.keys(part).map(key => [key, { enumerable: true, get: () => part[key] }])))));
    const S = await import("/js/entities/statSystem.js");
    const E = await import("/js/entities/runtime.js");
    const D = await import("/js/ui/statistics/details.js"), _D = await import("/js/combat/statistics.js");
    const H = await import('/js/data/helpers.js');
    const R = await import("/js/entities/rules.js");
    const U = await import("/js/entities/progression.js");
    const Ess = await import("/js/items/essenceInventory.js");
    const checks = [];
    const check = (condition, message) => { if (!condition) throw new Error(message); checks.push(message); };
    const equal = (actual, expected, message) => check(Math.abs(actual - expected) < 0.00001, `${message}: ${actual} = ${expected}`);
    for (const key of ['magicalPen', 'bloodFuryExecutionChance']) {
      const mixed = document.createElement('span');
      mixed.className = key;
      mixed.dataset.statState = 'X';
      const reference = document.createElement('span');
      reference.className = key;
      reference.style.backgroundImage = 'linear-gradient(to right, var(--stat-x-from), var(--stat-x-to))';
      document.body.append(mixed, reference);
      check(getComputedStyle(mixed).backgroundImage === getComputedStyle(reference).backgroundImage
        && getComputedStyle(mixed).backgroundImage !== 'none', `${key}: X gradient uses the attribute and Umbra colors`);
      check(!getComputedStyle(mixed).backgroundImage.includes('rgb(220, 225, 230)'), `${key}: workshop X gradient has no neutral endpoint`);
      mixed.remove();
      reference.remove();
    }
    const fixture = values => ({ id: 987131, name: 'System audit', type: 'sbire', side: 'A',
      awakening: 1, level: { current: 1, max: 250 }, attacks: ['autoAttack'],
      baseStats: { HP: 100, ...values }, stats: structuredClone(values), stuff: {} });
    const recompute = entity => E.recomputeEntityStats(entity, { equippedItems: [], persistEquipment: false, skipReverseArchetype: true });
    const readAudit = fixture({ strength: 170, vigueur: 160, haste: 8, HP: { current: 43, max: 100 } });
    readAudit.modifierStats = { durable: { level: {}, adminLevel: {}, archetype: {}, statLeveled: {}, stuff: { byId: {} } } };
    const verifyFreshRead = label => {
      const before = JSON.stringify(readAudit);
      for (const preview of [false, true]) for (const combat of [false, true]) {
        const encode = values => JSON.stringify([values, values[S.STAT_POINT_INPUTS]]);
        const actual = E.getStatSystemInputs(readAudit, { preview, combat });
        const fresh = E.getStatSystemInputs(structuredClone(readAudit), { preview, combat });
        check(encode(actual) === encode(fresh), `${label}: repeated stat reads match a fresh owner (${preview}/${combat})`);
        actual.strength = -999;
        check(encode(E.getStatSystemInputs(readAudit, { preview, combat })) === encode(fresh), 'Changing a returned top-level projection never changes another read');
      }
      check(JSON.stringify(readAudit) === before, `${label}: read-only stat projection preserves entity inputs`);
    };
    verifyFreshRead('Initial source read');
    readAudit.baseStats.strength = 190; readAudit.baseStats.HP.current = 21;
    verifyFreshRead('In-place base stat and reserve edit');
    readAudit.baseStatSources = { crystal: { vigueur: 50 } };
    readAudit.modifierStats.durable.level.strength = { flat: 13, percent: 10 };
    readAudit.modifierStats.durable.stuff.byId.e1 = { vigueur: 30 };
    verifyFreshRead('Natural, equipment and crystal gains');
    readAudit.battleBoosts = { strength: [{ mode: 'flat', value: 10 }], vigueur: [{ mode: 'percent', value: 20 }] };
    verifyFreshRead('Buff applied');
    readAudit.battleBoosts.strength[0].value = -7;
    verifyFreshRead('Buff amount edited in place');
    delete readAudit.battleBoosts;
    verifyFreshRead('Buff removed');
    readAudit.modifierStats.preview = { statLeveled: { vigueur: 4, strength: { percent: 30 } } };
    verifyFreshRead('Preview applied');
    delete readAudit.modifierStats.preview;
    readAudit.seuilUmbra = 220; readAudit.Archetype = { current: { key: 'egare' } };
    verifyFreshRead('Threshold and archetype changed');
    readAudit.modifierStats.durable.adminLevel.haste = 4;
    readAudit._statSystemOverrides = { strength: 9 };
    verifyFreshRead('Admin unlock and attack view override');
    const progression = (await import('/js/data/balanceData.js')).balanceData.generatedUmbraStats.progression;
    const oldOverflow = progression.levelOverflowRate;
    try { progression.levelOverflowRate = .27; verifyFreshRead('Live balance edit'); }
    finally { progression.levelOverflowRate = oldOverflow; }
    verifyFreshRead('Balance restored');
    const generatedRules = (await import('/js/data/balanceData.js')).balanceData.generatedUmbraStats.sources;
    const sharedFlatKeys = new Set(Object.values(generatedRules).map(rule => rule.target));
    const progressiveGain = (u, a) => {
      const curve = n => 1 + .85 * (1 - Math.exp(-2.5 * n / 150)) / (1 - Math.exp(-2.5));
      return u ? Math.round(u * curve(u)) + Math.round(a * .5 * curve(a)) : Math.round(a * .5);
    };
    for (const [gain, expected] of [[{ vigueur: 6 }, 44], [{ physicalDamagePlus: 6 }, 36], [{ physicalDamage: 31 }, 31]]) {
      const entity = fixture({ physicalDamage: 25, strength: 10, ...gain });
      recompute(entity);
      equal(entity.stats.physicalDamage, expected, 'Force 10: plus retains its flat amount and unlocks ratios without inventing Vigueur');
      equal(D.calculateStatsDisplay('physicalDamage', entity).statSystem.value, expected, 'The reported three-entity case uses the same helper and combat total');
    }
    for (const plus of [1, 6, 100]) {
      equal(S.calculateStatSources({ physicalDamage: 25, physicalDamagePlus: plus, strength: 10 }, 'physicalDamage').value, 30 + plus,
        'Every additional plus point adds its flat power');
      equal(S.calculateStatSources({ physicalDamage: 25, physicalDamagePlus: plus, vigueur: 6, strength: 10 }, 'physicalDamage').value, 44 + plus,
        'Plus and Umbra share their ratios exactly once');
    }
    for (const [values, expected] of [[{ physicalDamagePlus: 9 }, 14], [{ vigueur: 9 }, 25],
      [{ physicalDamage: 10, physicalDamagePlus: 4, vigueur: 6 }, 33]]) {
      const actor = fixture({ strength: 10, ...values });
      recompute(actor);
      equal(actor.stats.physicalDamage, expected, 'Vigueur combines independent progressive ratios and a fixed gift');
      recompute(actor);
      equal(actor.stats.physicalDamage, expected, 'Repeated recomputation does not persist the derived Umbra flat');
    }
    const convertGenerated = {
      physicalPen: points => R.calculatePenetrationPercent(null, 'physicalPen', points),
      magicalPen: points => R.calculatePenetrationPercent(null, 'magicalPen', points),
      velocity: points => E.calculateVelocityReduction(points, 1000000).percentage,
    };
    for (const [origin, rule] of Object.entries(generatedRules)) {
      const config = ['physicalPen', 'magicalPen'].includes(rule.target)
        ? { ...globalThis.umbraProgression.penetration.curve, ...rule } : rule;
      const key = config.target;
      // HP is a resource pool, with a minimum grant and current/max preservation.
      // Exercise it explicitly below; the scalar matrix does not model pools.
      if (key === 'HP') continue;
      for (const [normal, plus, umbra, attribute] of [
        [0, 0, 0, 10], [0, 6, 0, 10], [25, 6, 6, 10], [3, 4, 5, 0],
        [10, 0, 0, 10], [0, 10, 0, 10], [0, 0, 10, 10],
        [0, -4, 0, 20], [5, -2, 0, 10], [0, -100, 3, 10], [7, -2, 3, 10], [-5, 110, 0, 10], [.25, 1.25, 4, 7],
      ]) {
        const inputs = { [key]: normal, [`${key}Plus`]: plus, [origin]: umbra, [config.attribute]: attribute };
        const curve = n => 1 + .85 * (1 - Math.exp(-2.5 * n / 150)) / (1 - Math.exp(-2.5));
        const score = umbra * config.ratios.source * (umbra > 0 ? curve(umbra) : 1)
          + (plus > 0 || umbra > 0 ? attribute * config.ratios.attribute * (umbra > 0 ? curve(attribute) : 1) : 0);
        const generated = config.ratioPercent ? config.maxPercent * score / (config.constant + score) : plus > 0 || umbra > 0 ? config.progressive ? progressiveGain(umbra, attribute)
          : Math.round(umbra * config.ratios.source + attribute * config.ratios.attribute) : 0;
        const ratio = !config.ratioPercent && convertGenerated[key] ? convertGenerated[key](generated) : generated;
        const cap = key === 'velocity' ? 65 : convertGenerated[key] ? 99 : Infinity;
        const umbraFlat = config.progressive ? umbra : 0;
        const expected = key === 'armor' ? Math.max(0,Math.round(normal+Math.round(plus+umbraFlat+ratio))) : Math.max(0, Math.min(cap, normal + plus + umbraFlat + ratio));
        const result = S.calculateStatSources(inputs, key);
        equal(result.value, expected, `${key}: normal ${normal} + plus ${plus} + Umbra flat ${umbraFlat} + one existing ratio ${ratio}`);
        const actor = fixture(inputs);
        recompute(actor);
        equal(S.getStatSystemResult(actor, key)?.value ?? actor.stats[key], expected, `${key}: entity recomputation retains the complete flat`);
        equal(S.getStatSystemSourceTotals(actor, key).reduce((sum, source) => sum + source.value, 0), expected,
          `${key}: signed and capped sources reconcile without duplicate gains`);
        const model = S.buildStatSystemModel(result);
        equal(model.parts.reduce((sum, part) => sum + (part.operator === '\u2212' ? -part.value : part.value), 0), expected,
          `${key}: detailed formula reconciles with the shared total`);
        const summary = document.createElement('div');
        summary.innerHTML = H.buildAutonomousCalculationHelper(model, '', key);
        const summaryNumber = kind => Number(summary.querySelector(`[data-autonomous-kind="${kind}"] .helper-figure`).textContent.replace(/\s|%/g, ''));
        if (model.contributions) {
          check(!summary.querySelector('[data-autonomous-kind="base"]'), 'PP never mislabels Umbra flat as base');
          for (const part of model.contributions.filter(part => part.value)) equal(summaryNumber(part.kind), Math.round(Math.abs(part.value) * 100) / 100, `PP ${part.kind}: exclusive amount`);
          equal([...summary.querySelectorAll('[data-contribution-value]')].reduce((sum, node) => sum + Number(node.dataset.contributionValue), 0), expected, 'PP exclusive signed amounts reconcile');
          check(!summary.querySelector('[data-autonomous-kind="total"], .helper-calculation-detail'), 'PP detail contains no repeated total or equations');
        } else equal(summaryNumber('base'), Math.round((normal + plus) * 100) / 100, `${key}: base displays owned fixed gains before ratios and caps`);
        const totalLine = key !== 'physicalDamage' && summary.querySelector('[data-autonomous-kind="total"]');
        if (totalLine) {
          const summaryTotal = Number(totalLine.querySelector('.helper-calculation-result').textContent.replace(/\s|%/g, ''));
          equal(summaryTotal, Math.round(expected * 100) / 100, `${key}: direct helper reconciles signed flat values and caps`);
          const expectedLabel = key + (umbra > 0 ? ' X' : plus > 0 ? ' +' : '');
          check(totalLine.querySelector(':scope > [data-stat-state]').textContent === expectedLabel,
            `${key}: normal, plus and Umbra results retain the appropriate stat name`);
        }
        if (plus > 0 || umbra > 0) {
          equal(S.calculateStatSources({ ...inputs, [key]: normal + 4 }, key).value,
            S.calculateStatSources({ ...inputs, [`${key}Plus`]: plus + 4 }, key).value,
            `${key}: after unlock normal and plus additions have the same effect`);
        }
      }
      const actor = fixture({ [key]: 3, [`${key}Plus`]: 1, [config.attribute]: 10 });
      recompute(actor);
      const committed = key === 'armor' ? actor.stats.armor.totalMax : actor.stats[key];
      actor.modifierStats.preview = { statLeveled: { [`${key}Plus`]: 4 } };
      U.ComputeStatPreview(actor);
      equal(S.getStatSystemResult(actor, key).value, committed + 4, `${key}: Level up previews the added flat`);
      equal(key === 'armor' ? actor.stats.armor.totalMax : actor.stats[key], committed, `${key}: preview does not commit its gain`);
      actor.modifierStats.preview = { statLeveled: { [`${key}Plus`]: -1 } };
      U.ComputeStatPreview(actor);
      equal(S.getStatSystemResult(actor, key).value, 3, `${key}: removing the final plus disables ratios but keeps the normal flat`);
      actor.modifierStats.preview.statLeveled[origin] = 4;
      U.ComputeStatPreview(actor);
      check(S.getStatSystemResult(actor, key).state === 'X', `${key}: Umbra keeps ratio access after the final plus is removed`);
      const curve = n => 1 + .85 * (1 - Math.exp(-2.5 * n / 150)) / (1 - Math.exp(-2.5));
      const percent = score => config.maxPercent * score / (config.constant + score);
      const previewRatio = config.ratioPercent ? percent(4 * curve(4) + 5 * curve(10)) : config.progressive ? progressiveGain(4, 10) : convertGenerated[key] ? convertGenerated[key](9) : 9;
      const directUmbra = config.progressive ? 4 : 0;
      equal(S.getStatSystemResult(actor, key).value, 3 + directUmbra + previewRatio, `${key}: preview uses the appropriate Umbra contribution`);
      const wearer = fixture({ [key]: 3, [`${key}Plus`]: 1, [config.attribute]: 10, charge: 3 });
      const recipient = { ...fixture({ [key]: 1, [config.attribute]: 20, charge: 3 }), id: 987132 };
      const item = { equippedId: `e-two-layers-${key}`, equippedTo: wearer.id, itemId: `i-two-layers-${key}`,
        name: `Umbra ${origin}`, serial: 'i42', itemType: ['stuff'], Stuffeffets: [
          { type: 'stat-buff', stat: origin, value: 4 },
          { type: 'stat-buff', stat: key, value: 2 },
          { type: 'stat-buff', stat: `${key}Plus`, value: 3 },
        ] };
      const update = entity => E.recomputeEntityStats(entity, { equippedItems: [item], persistEquipment: false, skipReverseArchetype: true });
      const converted = points => config.ratioPercent ? percent(points) : convertGenerated[key] ? convertGenerated[key](points) : points;
      wearer.stuff = { slot1: [item.equippedId] };
      update(wearer);
      equal((key === 'armor' ? wearer.stats.armor.totalMax : wearer.stats[key]), 9 + directUmbra + previewRatio, `${key}: equipped flat, plus and Umbra combine exactly once`);
      const umbraSource = S.getStatSystemSourceTotals(wearer, key).find(source => source.category === 'umbra');
      equal(umbraSource.value, config.ratioPercent ? previewRatio : config.progressive ? directUmbra + previewRatio : converted(9) - converted(5), `${key}: equipment Umbra contribution counts its owned ratios once`);
      check(umbraSource.provenance.length > 0, `${key}: equipment Umbra keeps its provenance`);
      const restored = JSON.parse(JSON.stringify(wearer));
      update(restored);
      equal((key === 'armor' ? restored.stats.armor.totalMax : restored.stats[key]), (key === 'armor' ? wearer.stats.armor.totalMax : wearer.stats[key]), `${key}: reloading never adds the derived flat a second time`);
      wearer.stuff.slot1 = [];
      recipient.stuff = { slot1: [item.equippedId] };
      item.equippedTo = recipient.id;
      update(wearer);
      update(recipient);
      equal((key === 'armor' ? wearer.stats.armor.totalMax : wearer.stats[key]), 4 + converted(5), `${key}: removal clears both Umbra layers from the previous wearer`);
      equal((key === 'armor' ? recipient.stats.armor.totalMax : recipient.stats[key]), 6 + directUmbra + (config.ratioPercent ? percent(4 * curve(4) + 10 * curve(20)) : config.progressive ? progressiveGain(4, 20) : converted(14)), `${key}: swap uses the new wearer's attribute`);
      equal(S.getStatSystemSourceTotals(recipient, key).reduce((sum, source) => sum + source.value, 0) + (key === 'armor' ? recipient.stats.armor.stuffMax : 0), (key === 'armor' ? recipient.stats.armor.totalMax : recipient.stats[key]),
        `${key}: swapped source calculations reconcile`);
      equal(D.calculateStatsDisplay(key, recipient).umbraHelperCalculations.autonomousTotal.value, (key === 'armor' ? recipient.stats.armor.totalMax : recipient.stats[key]), `${key}: swapped helper reads the new total`);
    }
    for (const [vitality, strength, bonus] of [[0, 0, 0], [1, 0, 10], [1, 10, 10], [25, 10, 64]]) {
      const actor = fixture({ HP: { current: 3, max: 20 }, vitality, strength });
      recompute(actor);
      equal(actor.stats.HP.max, 20 + bonus, 'Vitality adds its rounded grant to native max HP');
      equal(_D.calculateGeneratedUmbraStatBonus(actor, 'vitality'), bonus, 'Vitality provider preserves the minimum grant');
      const current = actor.stats.HP.current;
      recompute(actor);
      equal(actor.stats.HP.current, current, 'Reading and recomputing Vitality does not heal');
      equal(D.calculateStatsDisplay('vitality', actor).vitalityBonus, bonus, 'Vitality helper matches the pool grant');
    }
    for (const [key, attribute, channel] of [['physicalResistance', 'strength', 'Physical'], ['magicalResistance', 'intelligence', 'Magical']]) {
      const actor = fixture({ [attribute]: 10, [`${key}Plus`]: 6 });
      const physical = key === 'physicalResistance';
      const expected = Math.floor(100 * (1 - .99 * 11 / (11 + 70)));
      recompute(actor);
      equal(R.calculateResistances(actor, { physical: 100, magical: 100 })[`reduced${channel}Damage`], expected,
        `${key}: combat uses the appropriate resistance unit`);
      const origin = S.STAT_SYSTEM_ORIGINS[key];
      actor.baseStats[origin] = 3;
      recompute(actor);
      for (const penetration of [0, 25, 100]) {
        const attacker = fixture({ physicalPen: penetration, magicalPen: penetration });
        recompute(attacker);
        const retained = 1 - Math.min(99, penetration) / 100;
        const ratio = .99 * 18 * retained / (18 * retained + 70);
        equal(R.calculateResistances(actor, { physical: 100, magical: 100 }, attacker)[`reduced${channel}Damage`],
          Math.floor(100 * (1 - ratio)), `${key}: penetration applies before the resistance conversion`);
      }
    }
    for (const normal of [-5, -2, 0, 3]) {
      const improved = S.calculateStatSources({ weaponMastery: 4, strength: 10 }, 'charge').value;
      equal(S.calculateStatSources({ charge: normal }, 'charge').value, normal, 'Normal Charge preserves its signed amount');
      equal(S.calculateStatSources({ charge: normal, weaponMastery: 4, strength: 10 }, 'charge').value,
        normal + improved, 'Charge debt offsets the Umbra contribution without changing its formula');
    }
    equal(S.calculateStatSources({ criticalChance: -5 }, 'criticalChance').value, 0, 'Probabilities retain their zero minimum');
    const debt = fixture({ charge: 3 });
    const debtItem = { equippedId: 'e-charge-debt', equippedTo: debt.id, itemId: 'charge-debt', itemType: ['stuff'],
      Stuffeffets: [{ type: 'stat-buff', stat: 'charge', value: -5 }] };
    debt.stuff = { slot1: [debtItem.equippedId] };
    const recomputeDebt = entity => E.recomputeEntityStats(entity, { equippedItems: [debtItem], persistEquipment: false, skipReverseArchetype: true });
    recomputeDebt(debt);
    equal(debt.stats.charge, -2, 'Equipment Charge debt is not clamped away');
    equal(R.getSafe(debt, 'charge'), -2, 'Charge reader preserves equipment debt');
    equal(_D.calculateChargeEquipmentSlots(debt), 0, 'Negative Charge grants no usable equipment capacity');
    equal(D.calculateStatsDisplay('charge', debt).chargeEquipmentSlots, 0, 'Charge helper does not describe negative slots');
    check(E.getEquipmentSlotKeys(debt).join() === 'slot1' && debt.stuff.slot1[0] === debtItem.equippedId,
      'Only the malus equipment slot remains accessible at negative Charge');
    const chargeSources = S.getStatSystemSourceTotals(debt, 'charge');
    equal(chargeSources.find(part => part.category === 'fixed').value, 3, 'Charge source retains the base amount');
    equal(chargeSources.find(part => part.category === 'equipment').value, -5, 'Charge source retains the full equipment malus');
    equal(chargeSources.reduce((sum, part) => sum + part.value, 0), -2, 'Charge sources reconcile with the signed total');
    const reloadedDebt = JSON.parse(JSON.stringify(debt));
    recomputeDebt(reloadedDebt);
    equal(reloadedDebt.stats.charge, -2, 'Charge debt survives serialization and recomputation');
    debt.modifierStats.preview = { statLeveled: { charge: 1 } };
    U.ComputeStatPreview(debt);
    equal(R.getSafe(debt, 'charge'), -1, 'Level-up preview offsets Charge debt instead of discarding it');
    equal(S.getStatSystemSourceTotals(debt, 'charge').reduce((sum, part) => sum + part.value, 0), -1, 'Preview Charge sources reconcile');
    equal(debt.stats.charge, -2, 'Charge preview leaves committed debt unchanged');
    delete debt.modifierStats.preview;
    debt.stuff.slot1 = [];
    recompute(debt);
    equal(debt.stats.charge, 3, 'Removing the malus restores base Charge');
    for (const [values, expected] of [
      [{ cognitiveGenerator: 0.9 }, 0],
      [{ cognitiveGenerator: 3.9 }, 3],
      [{ cognitiveGenerator: 0.9, cognitiveGeneratorPlus: 2 }, 2],
      [{ cognitiveGenerator: 2.9, hypercognition: 1 }, 3],
      [{ cognitiveGenerator: 3.9, hypercognition: 150 }, 10],
    ]) {
      const generator = fixture(values);
      recompute(generator);
      equal(generator.stats.cognitiveGenerator, expected, 'Generator total is a whole available essence count');
      equal(Ess.calculateCognitiveEssenceCount(generator), expected, 'Generator reader agrees with the stored total');
      equal(D.calculateStatsDisplay('cognitiveGenerator', generator).hypercognitionEssences, expected, 'Generator helper agrees with the available count');
      equal(generator.attackEssenceInventory.linkedItems.filter(item => item.hyperco).length, expected, 'Generator inventory contains exactly the displayed count');
      equal(S.getStatSystemSourceTotals(generator, 'cognitiveGenerator').reduce((sum, part) => sum + part.value, 0), expected, 'Generator source totals include final whole-count rounding');
    }
    const randomBeforeDodge = Math.random;
    try {
      // Final autonomous percentages must not pass through the points curve again in combat.
      for (const [values, expected] of [
        [{ adresse: 3, agility: 6 }, 9],
        [{ dodge: 6 }, 6],
        [{ dodgePlus: 3, agility: 6 }, 6],
        [{ dodge: 2, dodgePlus: 3, adresse: 3, agility: 6 }, 14],
      ]) {
        const target = fixture(values);
        recompute(target);
        equal(target.stats.dodge, expected, 'Dodge stored as score');
        equal(D.calculateStatsDisplay('dodge', target).calculateTotalDodgeBonus, 99 * expected / (expected + 98), 'Dodge helper converts score to chance');
        equal(_D.calculateTotalDodgeBonus(target), 99 * expected / (expected + 98), 'Dodge reader converts generated points once');
        for (const precision of [0, 10]) for (const offset of [-0.001, 0.001]) {
          const chance = 99 * expected / (expected + 98) * (1 - E.calculatePrecisionPercent(precision) / 100);
          Math.random = () => (chance + offset) / 100;
          check(_D.attemptDodge(fixture({ precision }), target) === (offset < 0),
            `Actual dodge roll respects ${expected}% and precision ${precision} at boundary ${offset}`);
        }
      }
    } finally { Math.random = randomBeforeDodge; }
    const source = (kind, key, value) => ({ id: `${kind}-${key}`, kind, key, value });
    const compositions = [
      [0, 0, 0, 'normal'], [3, 0, 0, 'normal'], [0, 4, 0, '+'], [0, 0, 10, '+'],
      [3, 4, 0, 'X'], [3, 0, 10, '◇'], [0, 4, 10, '◆'], [3, 4, 10, 'Ω'],
    ];
    const inputsForState=(key,origin,normal,plus,umbra)=>({[key]:normal,[key+'Plus']:plus,[origin]:umbra});
    for (const [key, origin] of Object.entries(S.STAT_SYSTEM_ORIGINS)) {
      for (const [normal, plus, umbra, legacyState] of compositions) {
        const shape = S.calculateStatSources(inputsForState(key,origin,normal,plus,umbra),key);
        const state = shape.uniquePassive ? 'normal' : (sharedFlatKeys.has(key) || shape.progression || shape.critical || shape.ratioPercent || shape.vitalityRegen || shape.bloodExecution || shape.passiveCurve || ['resilience','equilibre','astrality','robustness'].includes(origin)) ? umbra > 0 ? 'X' : plus > 0 ? '+' : 'normal' : legacyState;
        const inputs = { strength: 20, agility: 20, intelligence: 30, [key]: normal, [`${key}Plus`]: plus, [origin]: umbra };
        const row = S.calculateStatSources(inputs, key);
        check(row.state === state, `${key}: ${normal}/${plus}/${umbra} composition is ${state}`);
        const withoutNormal = S.calculateStatSources({ ...inputs, [key]: 0 }, key);
        equal(row.enhanced, withoutNormal.enhanced, `${key}/${state}: normal does not enter the improvement ratios`);
        equal(row.normalApplied + row.enhanced + (row.vitalityRegen ? row.fixed : 0), row.value, `${key}/${state}: contributions sum to the final total`);
        const model = S.buildStatSystemModel(row);
        equal(model.parts.reduce((sum, part) => sum + (part.operator === '−' ? -part.value : part.value), 0), row.value, `${key}/${state}: helper total unchanged`);
        const entries = [source('normal', key, normal), source('improved', key, plus), source('umbra', origin, umbra),
          ...['strength', 'agility', 'intelligence'].map(stat => source('normal', stat, inputs[stat]))];
        // Index 13 keeps the historical experiment. Only unchanged rule
        // families can be compared with it; live curves are audited above.
        if (!row.progression && !row.ratioPercent && !row.vitalityRegen && !row.passiveCurve && !row.uniquePassive && !row.converted && !['criticalPower','resilience','vision','transcendence','bloodFury','movement','robustness','hypercognition'].includes(origin)) {
          const lab = window.statLab.calculate(entries).rows.find(entry => entry.id === key);
          check(lab.state === state, key+': unchanged standalone composition');
          equal(lab.value,row.value,key+': unchanged standalone formula');
        }
        const entity = fixture(inputs);
        recompute(entity);
        for (const total of S.getStatSystemSourceTotals(entity, key)) for (const kind of ['normal', 'improved']) {
          const detail = total.calculations[kind];
          equal(detail.parts.reduce((sum, part) => sum + (part.operator === '\u2212' ? -part.value : part.value), 0),
            total[kind === 'normal' ? 'normalValue' : 'improvedValue'], `${key}/${state}/${kind}: source calculation reconciles, including caps and rounding`);
        }
      }
    }
    for (const value of [1, 5, 20, 80, 150]) for (const spec of window.statLab.catalogs.improved) {
      const inputs = { [spec.key]: 2, [`${spec.key}Plus`]: value, strength: 20, agility: 20, intelligence: 20 };
      const entries = [source('normal', spec.key, 2), source('improved', spec.key, value),
        ...['strength', 'agility', 'intelligence'].map(key => source('normal', key, 20))];
      const system = S.calculateStatSources(inputs,spec.key);
      if(system.progression || system.ratioPercent || system.vitalityRegen || system.passiveCurve || system.uniquePassive || system.converted || ['criticalPower','resilience','vision','transcendence','bloodFury','movement','robustness','hypercognition'].includes(spec.origin)) continue;
      const expected = window.statLab.calculate(entries).rows.find(row => row.id === spec.key);
      if (!['physicalResistance', 'magicalResistance'].includes(spec.key)) equal(S.calculateStatSources(inputs, spec.key).value, expected.value, `${spec.key} agrees with approved workshop`);
      for (const mode of ['umbra', 'mixed']) {
        const umbraInputs = { [spec.origin]: value, strength: 20, agility: 20, intelligence: 20,
          ...(mode === 'mixed' ? { [spec.key]: 2, [`${spec.key}Plus`]: 6 } : {}) };
        const umbraEntries = [source('umbra', spec.origin, value), ...['strength', 'agility', 'intelligence'].map(key => source('normal', key, 20)),
          ...(mode === 'mixed' ? [source('normal', spec.key, 2), source('improved', spec.key, 6)] : [])];
        const expectedUmbra = window.statLab.calculate(umbraEntries).rows.find(row => row.id === spec.key);
        if (!generatedRules[spec.origin]?.progressive && spec.key !== 'magicalResistance') equal(S.calculateStatSources(umbraInputs, spec.key).value, expectedUmbra.value, `${spec.key}: ${mode} parity`);
      }
    }
    const pen = fixture({ magicalPen: 1, magicalPenPlus: 7, intelligence: 0 });
    recompute(pen);
    equal(R.calculateMagicalPenPercent(pen), 8, 'Plus retains its flat penetration without Intelligence or Inflexion');
    check(D.getStatImprovement(pen, 'magicalPen').state === '+', 'Normal and plus without Umbra display plus');
    pen.modifierStats.preview = { statLeveled: { magicalPenPlus: 3, intelligence: 20 } };
    U.ComputeStatPreview(pen);
    const preview = S.getStatSystemResult(pen, 'magicalPen');
    equal(R.calculateMagicalPenPercent(pen), preview.value, 'Preview and combat reader share result');
    equal(pen.stats.magicalPen, 8, 'Preview leaves committed stats unchanged');
    delete pen.modifierStats.preview;
    const split = fixture({ physicalDamage: 5, strength: 20 });
    split.modifierStats = { durable: { level: { physicalDamagePlus: 4 }, statLeveled: { physicalDamagePlus: 3 } } };
    recompute(split);
    equal(R.getSafe(split, 'physicalDamage'), 22, 'Both plus amounts and the shared attribute bonus are counted');
    split.modifierStats.durable.statLeveled.physicalDamagePlus += 2;
    recompute(split);
    equal(R.getSafe(split, 'physicalDamage'), 24, 'Third plus source adds only its input points, not another ratio');
    equal(S.getStatSystemSourceTotals(split, 'physicalDamage').reduce((sum, part) => sum + part.value, 0), 24, 'Sources sum to total');
    const ordinary = fixture({ physicalDamage: 5, strength: 100 });
    recompute(ordinary);
    equal(R.getSafe(ordinary, 'physicalDamage'), 5, 'Normal stat does not receive attribute ratio');
    check(!D.getStatImprovement(ordinary, 'physicalDamage'), 'Normal stat has no plus');
    check(R.normalizeStatKey('magicalPen+') === 'magicalPenPlus', 'Explicit plus source key');
    equal(E.buildStuffModifierDelta({ Stuffeffets: [{ type: 'stat-buff', stat: 'magicalPen', value: 6, variant: '+' }] }).magicalPenPlus, 6, 'Existing equipment pipeline accepts plus sources');
    const equipped = fixture({ charge: 3, intelligence: 20 });
    const gear = [
      { equippedId: 'e-system-normal', variant: 'normal', value: 2 },
      { equippedId: 'e-system-plus-a', variant: '+', value: 5 },
      { equippedId: 'e-system-plus-b', variant: '+', value: 6 },
    ].map(({ equippedId, variant, value }) => ({ equippedId, equippedTo: equipped.id, itemId: equippedId, serial: 'i42', itemType: ['stuff'],
      Stuffeffets: [{ type: 'stat-buff', stat: 'magicalPen', variant, value }] }));
    equipped.stuff = Object.fromEntries(gear.map((item, index) => [`slot${index + 1}`, [item.equippedId]]));
    const gearRecompute = () => E.recomputeEntityStats(equipped, { equippedItems: gear, persistEquipment: false, skipReverseArchetype: true });
    gearRecompute();
    const fixedIntelligencePen = 99 * 10 / (98 + 10);
    equal(R.calculateMagicalPenPercent(equipped), 13 + fixedIntelligencePen, 'Equipment plus sources add 11 flat percent and share one Intelligence improvement');
    equal(S.getStatSystemSourceTotals(equipped, 'magicalPen').reduce((sum, part) => sum + part.value, 0), 13 + fixedIntelligencePen, 'Equipment source totals reconcile');
    equipped.stuff.slot3 = [];
    gearRecompute();
    equal(R.calculateMagicalPenPercent(equipped), 7 + fixedIntelligencePen, 'Removing one plus equipment removes its flat but retains ratio access from the other');
    equipped.stuff.slot2 = [];
    gearRecompute();
    equal(R.calculateMagicalPenPercent(equipped), 2, 'Removing last plus equipment disables improvement');
    const boost = R.entityBattleBooste(pen, { stat: 'magicalPen', value: 2, mode: 'flat', source: 'system-test' });
    equal(R.calculateMagicalPenPercent(pen), 10, 'Normal combat buff adds its final value');
    boost.remove();
    equal(R.calculateMagicalPenPercent(pen), 8, 'Expired buff no longer contributes');
    const enemy = fixture({ magicalResistance: 50 });
    recompute(enemy);
    // Eight percent penetration removes four of the fifty resistance points.
    equal(R.calculateResistances(enemy, { magical: 100 }, pen).reducedMagicalDamage,
      Math.floor(100 * (1 - .99 * 46 / (46 + 70))), 'Penetration applies to resistance points before conversion; damage rounds down');
    for (const spec of window.statLab.catalogs.improved) {
      const entity = fixture({ [spec.key]: 2, [`${spec.key}Plus`]: 6, strength: 20, agility: 20, intelligence: 20 });
      recompute(entity);
      const row = S.getStatSystemResult(entity, spec.key);
      const before = JSON.stringify(entity);
      const display = D.calculateStatsDisplay(spec.key, entity);
      check(before === JSON.stringify(entity), `${spec.key}: helper is read-only`);
      equal(display.statSystem.value, row.value, `${spec.key}: helper uses final total`);
      check(!/NaN|undefined|Infinity/.test(display.helpContent), `${spec.key}: valid helper text`);
      const model = display.umbraHelperCalculations.autonomousTotal;
      equal(model.parts.reduce((sum, part) => sum + (part.operator === '−' ? -part.value : part.value), 0), model.value, `${spec.key}: detail adds up`);
      if (model.contributions || row.uniquePassive || row.ratioPercent || row.passiveCurve || ['criticalPower', 'resilience'].includes(S.STAT_SYSTEM_ORIGINS[spec.key])) {
        equal(S.getStatSystemSourceTotals(entity, spec.key).reduce((sum, part) => sum + part.value, 0), row.value, `${spec.key}: exclusive passive sources reconcile`);
        recompute(entity);
        equal(S.getStatSystemResult(entity, spec.key).value, row.value, `${spec.key}: repeated passive recompute cannot stack gains`);
        continue;
      }
      check(model.sourceGroups, `${spec.key}: current contribution model provides source groups`);
      equal(model.sourceGroups.normal.reduce((sum, part) => sum + part.value, 0), row.normal, `${spec.key}: normal detail reconciles`);
      equal(model.sourceGroups.improved.reduce((sum, part) => sum + part.value, 0), row.plus, `${spec.key}: improved input detail reconciles`);
      equal(model.improvement.parts.reduce((sum, part) => sum + part.value, 0), row.generated, `${spec.key}: Umbra-style contributions match generated gains`);
      const detail = document.createElement('div');
      detail.innerHTML = H.buildAutonomousCalculationHelper(model, '', spec.name);
      if (spec.key === 'physicalDamage') {
        check(!detail.querySelector('.helper-calculation-detail'), 'PP: total hover contains exclusive amounts only');
        check(!detail.querySelector('[data-umbra-calculation]'), 'PP: complete formulas do not create recursive hovers');
      } else {
        check(!detail.querySelector('.helper-calculation-detail, [data-umbra-calculation]'), `${spec.key}: direct hover contains no formulas`);
        check(!/Autonome|Base :|Stuff :|[()×→]/.test(detail.textContent), `${spec.key}: no repeated source or conversion text`);
      }
      const summaryLines = model.contributions
        ? model.contributions.filter(part => part.value).map(part => [part.kind, part.value, part.state])
        : [['base', row.normal + row.plusApplied + (row.umbraFlat || 0), 'normal'], ['total', row.value, row.state]];
      for (const [kind, value, state] of summaryLines) {
        const line = detail.querySelector(`[data-autonomous-kind="${kind}"]`);
        const labelState = spec.key === 'physicalDamage' && kind === 'total' ? 'normal' : state;
        const label = spec.key === 'physicalDamage' && kind === 'total' ? 'Total' : kind === 'base' ? 'Stat de base' : (spec.key === 'shift' ? 'Déplacements max' : spec.name) + (state === 'normal' ? '' : ` ${state}`);
        check(line.querySelector(':scope > [data-stat-state]').textContent === label, `${spec.key}: base and final stat are explicitly labelled`);
        check(line.querySelector(':scope > [data-stat-state]').dataset.statState === labelState, `${spec.key}: ${kind} keeps its color state`);
        check(line.querySelector('.picto-stat').classList.contains(model.stat), `${spec.key}: ${kind} keeps its pictogram`);
        equal(Number(line.querySelector('.helper-figure').textContent.replace(/\s|%/g, '')), Math.round(value * 100) / 100, `${spec.key}: ${kind} shows its final amount`);
        if (kind === 'base' && value > 0) check(line.querySelector('.helper-figure').textContent.startsWith('+'), `${spec.key}: positive base has an explicit plus sign`);
      }
      equal(S.getStatSystemSourceTotals(entity, spec.key).reduce((sum, part) => sum + part.value, 0), row.value, `${spec.key}: sources add up`);
      const oldValue = row.value;
      recompute(entity);
      equal(S.getStatSystemResult(entity, spec.key).value, oldValue, `${spec.key}: repeated recompute cannot stack bonuses`);
    }
    const requestedTexts = {
      physicalDamage: /^Renforce les dégâts des attaques qui utilisent la puissance physique de \d+(?:[.,]\d+)?\s*\./,
      magicalDamage: /^Renforce les dégâts des attaques qui utilisent la puissance magique de \d+(?:[.,]\d+)?\s*\./,
      piercingDamage: /^Renforce les dégâts des attaques qui utilisent la puissance perçante de \d+(?:[.,]\d+)?\s*\./,
      magicalPen: /Les attaques de nature magique ignorent .* de la résistance magique de la cible\./,
      physicalPen: /Les attaques de nature physique ignorent .* de la résistance physique de la cible\./,
      physicalResistance: /Les dégâts de nature physique subis sont réduits de/,
      magicalResistance: /Les dégâts de nature magique subis sont réduits de/,
      criticalChance: /Chance de critique : .*\./,
      criticalDamage: /Bonus critique : .*répartition en dégâts et propriétés dépend de la nature/,
      bloodFuryExecutionChance: /Une attaque qui le peut a .* de chance d'exécuter sa cible\./,
      bloodFuryExecutionDamage: /Les exécutions infligent .* dégâts supplémentaires\./,
      bloodFuryTargetThreshold: /Les cibles avec .* de leurs HP max ou moins sont exécutables par les attaques qui le peuvent\./,
      bloodThirsty: /L’entité récupère .* des dégâts et soins effectués par ses attaques, ainsi que des dégâts de ses invocations\./,
      cognitiveExplosion: /Ajoute .* dégâts à l’attaque sans modifier sa nature\./,
      cognitiveGenerator: /Génère .* essences d'intelligence hypercognitive\./,
      dodge: /Chance d’esquive : .*Score d’esquive total :/,
      hpBattleRegen: /Au début de son tour, à partir du deuxième, l’entité restaure .* de ses HP maximum, soit .* dans la limite des HP manquants\./,
      extraLife: /L'entité gagne .* vies transcendées supplémentaires\./,
      dayHpRegen: /L'entité récupère .* HP au début de chaque nouvelle journée\./,
      attackCooldownReduc: /Le cooldown des attaques de l'entité est réduit de/,
      attackPreparationReduc: /La durée de préparation des attaques de l'entité est réduite de/,
      attackExecutionReduc: /La durée d'exécution des attaques de l'entité est réduite de/,
      attackRecoveryReduc: /La durée de récupération des attaques de l'entité est réduite de/,
      attackProjectileSpeed: /Les projectiles de l'entité sont .* plus rapides\./,
    };
    const visibleContent = html => {
      const node = document.createElement('div');
      node.innerHTML = html;
      node.querySelectorAll('.helper-calculation-detail').forEach(detail => detail.remove());
      return node;
    };
    for (const [key, pattern] of Object.entries(requestedTexts)) for (const mode of ['normal', '+', 'X']) {
      const spec = window.statLab.catalogs.improved.find(stat => stat.key === key);
      const entity = fixture({ strength: 20, agility: 20, intelligence: 20,
        ...(mode !== '+' ? { [key]: 2 } : {}), ...(mode !== 'normal' ? { [`${key}Plus`]: 3 } : {}),
        ...(mode === 'X' && sharedFlatKeys.has(key) ? { [S.STAT_SYSTEM_ORIGINS[key]]: 4 } : {}) });
      recompute(entity);
      for (const preview of [false, true]) {
        if (preview) {
          entity.modifierStats.preview = { statLeveled: { intelligence: 4, [mode === 'normal' ? key : `${key}Plus`]: 2 } };
          U.ComputeStatPreview(entity);
        }
        const saved = JSON.stringify(entity);
        const display = D.calculateStatsDisplay(key, entity);
        const body = visibleContent(display.helpContent);
        const text = body.textContent.replace(/\s+/g, ' ').trim();
        check(pattern.test(text), `${key} ${mode}${preview ? ' preview' : ''}: requested sentence`);
        if (key === 'dodge') {
          const figures = [...body.querySelectorAll('.helper-figure[data-helper-stat="dodge"]')];
          equal(Number(figures[0].textContent.replace(/\s|%/g, '')), Math.round(display.calculateTotalDodgeBonus * 100) / 100, 'Dodge displays the converted probability to two decimals');
          equal(Number(figures[1].textContent.trim()), display.statSystem.value, 'Dodge also displays its score');
        } else {
          check(body.querySelectorAll('.helper-calculation-result').length === 1, `${key}: one result in the body`);
          equal(Number(body.querySelector('.helper-calculation-result').textContent.replace(/\s|%/g, '')), Math.round(display.statSystem.value * 100) / 100, `${key}: sentence displays the total to two decimals`);
        }
        const sourceDetails = document.createElement('div');
        const totals = S.getStatSystemSourceTotals(entity, key);
        sourceDetails.innerHTML = H.buildStatisticOrigins({ compact: true, totals, statName: spec.name });
        const sourceValues = [];
        for (const template of sourceDetails.querySelectorAll('template[data-helper-source-detail]')) {
          check(!!template.dataset.helperSourceTitle, `${key}: source header identifies its origin`);
          check(!/Autonome|Base :|Stuff :|Umbra :/.test(template.content.textContent), `${key}: source has no redundant category`);
          const figures = template.content.querySelectorAll('.stat-source-details > .helper-calculation > .helper-calculation-result > .helper-figure');
          const names = template.content.querySelectorAll('.stat-source-details > [data-stat-state]');
          check(names.length === figures.length, `${key}: one named line per source contribution`);
          for (const name of names) check(name.textContent === spec.name + (name.dataset.statState === 'normal' ? '' : ` ${name.dataset.statState}`), `${key}: source uses the stat name and state`);
          for (const figure of figures) sourceValues.push(Number(figure.textContent.replace(/\s|%/g, '')));
        }
        equal(sourceValues.reduce((sum, value) => sum + value, 0), Math.round(display.statSystem.value * 100) / 100, `${key} ${mode}${preview ? ' preview' : ''}: displayed sources add up without duplicate totals`);
        check(saved === JSON.stringify(entity), `${key}: text refresh leaves the entity unchanged`);
        if (key === 'bloodFuryExecutionDamage') check(!text.includes('%'), 'Execution damage remains a flat amount');
      }
    }
    const effectsEntity = fixture({ strength: 20, agility: 20, intelligence: 20, ambidextry: 20, resilience: 20,
      indestructibility: 20, occultism: 20, equilibre: 20, mysticism: 20, speed: 1000 });
    recompute(effectsEntity);
    for (const [stat, key, pattern] of [
      ['ambidextry', 'ambidextryTotalChance', /Les attaques qui le peuvent ont .* de chance de réaliser un deuxième coup/],
      ['ambidextry', 'ambidextryDamageBonus', /Les dégâts du deuxième coup représentent .* des dégâts du premier coup/],
      ['resilience', 'resilienceCritTotalBonus', /Le supplément de dégâts des coups critiques subis est réduit de/],
      ['resilience', 'resilienceAlteTotalBonus', /Les altérations d'état subies par l'entité sont .* moins efficaces/],
      ['resilience', 'resilienceTotalCancelBonus', /Les altérations d'état et entraves subies par l'entité ont .* de chance d'échouer totalement/],
      ['indestructibility', 'indestructibilityBonus', /L'entité a .* de chance d’annuler les dégâts restants lorsque son armure est épuisée/],
      ['indestructibility', 'indestructibilityReductionTotal', /Lorsque l’armure est épuisée, l’entité réduit les dégâts subis sur ses HP de/],
      ['occultism', 'occultismInvisibilityChance', /L'entité a .* de chance de devenir invisible/],
      ['occultism', 'occultismTargetableChance', /L’entité a .* de chance d’échapper au ciblage pendant l’invisibilité/],
      ['occultism', 'occultismCritChanceBonus', /Le prochain jet de critique après la sortie d’invisibilité bénéficie de/],
      ['equilibre', 'equilibreAggroReduction', /L'entité génère .* d'aggro en moins en attaquant/],
      ['equilibre', 'equilibreInvisibleDetection', /L’entité réduit l’évitement du ciblage des ennemis invisibles de .* points de pourcentage/],
      ['equilibre', 'equilibreBalancedAttackChance', /L'entité a .* de chance que son attaque soit équilibrée/],
      ['mysticism', 'mysticismProcChance', /L'entité a .* de chance d'entrer en transe mystique/],
      ['mysticism', 'mysticismTranceDuration', /Les transes mystiques durent .* s\s*\./],
      ['mysticism', 'mysticismPreparationAcceleration', /Durant une transe mystique, la vitesse de préparation de l'attaque est .* plus rapide/],
      ['mysticism', 'mysticismDamageBonus', /Une attaque lancée pendant la transe mystique inflige/],
    ]) {
      const display = H.selectStatisticHelper(D.calculateStatsDisplay(stat, effectsEntity), key);
      const body = visibleContent(display.helpContent);
      check(pattern.test(body.textContent.replace(/\s+/g, ' ')), `${key}: dedicated requested sentence`);
      check(body.querySelectorAll('.helper-calculation-result').length === 1, `${key}: only its own result`);
      equal(Number(body.querySelector('.helper-calculation-result').textContent.replace(/\s|%|s|\+/g, '')), Math.round(display.umbraHelperCalculations[key].value * 100) / 100, `${key}: current calculated value displayed to two decimals`);
    }
    check(/L'entité met 1 s\s+à charger son tour\./.test(visibleContent(D.calculateStatsDisplay('speed', effectsEntity).helpContent).textContent), 'Speed sentence uses seconds');
    const movementCases = [
      { label: 'normal', values: { shift: 10 } },
      { label: 'plus', values: { shiftPlus: 10 } },
      { label: 'mixed', values: { shift: 5, shiftPlus: 7 } },
      { label: 'Umbra with both source types', values: { shift: 5, shiftPlus: 7, movement: 20 } },
      { label: 'explicit starting reserve', values: { shift: { current: 3, max: 8 }, shiftPlus: 7, movement: 20 } },
      { label: 'explicit empty starting reserve', values: { shift: { current: 0, max: 8 }, movement: 20 } },
      { label: 'default reserve', values: {} },
    ];
    for (const { label, values } of movementCases) for (const agility of [0, 30, 150]) {
      const entity = fixture({ ...values, agility });
      recompute(entity);
      const initial = structuredClone(entity.stats.shift);
      const checkDisplay = expected => {
        const before = JSON.stringify(entity);
        const display = D.calculateStatsDisplay('shift', entity);
        const model = display.umbraHelperCalculations.shiftStartingCharges;
        const daily = expected.baseDefault ? 0 : _D.calculateShiftDailyStartingChargeDetails(entity).total;
        equal(display.shiftStartingCharges, daily, `${label}: daily reserve includes every capacity source`);
        equal(model.value, daily, `${label}: daily calculation model agrees`);
        equal(display.umbraHelperCalculations.autonomousTotal.value, expected.max, `${label}: capacity includes every source`);
        const body = visibleContent(display.helpContent);
        const text = body.textContent.replace(/\s+/g, ' ');
        check(text.includes(`Déplacements disponibles : ${R.getSafe(entity, 'shift').current}.`)
          && new RegExp(`Déplacements max : ${expected.max}\\s*\\.`).test(text), `${label}: current and maximum explicitly distinguished`);
        check(text.includes(`sa réserve revient à ${daily} déplacements`), `${label}: daily refill is distinguished from current charges`);
        check(text.includes(`Poids actuel · ${display.shiftWeightScore} · ${display.shiftWeightLabel}`)
          && text.includes(`Chaque déplacement coûte ${1 + display.shiftWeightMalus} charge`),
        'Movement displays the current weight, class and charge cost');
        equal(D.getStatisticSourceTotals(entity, 'shift', display).reduce((sum, part) => sum + part.value, 0), expected.max, `${label}: capacity sources reconcile`);
        check(JSON.stringify(entity) === before, 'Starting reserve helper is read-only');
      };
      checkDisplay(initial);
      entity.stats.shift.current = 0;
      checkDisplay(initial);
      entity.modifierStats.preview = { statLeveled: { shiftPlus: 3, movement: 2, agility: 4 } };
      U.ComputeStatPreview(entity);
      const inputs = E.getStatSystemInputs(entity);
      const expected = fixture({ ...inputs, ...(typeof values.shift === 'object'
        ? { shift: { current: values.shift.current, max: inputs.shift?.max ?? inputs.shift } } : {}) });
      recompute(expected);
      checkDisplay(expected.stats.shift);
      equal(entity.stats.shift.current, 0, 'Preview helper never restores spent movement');
    }
    const inactiveMovement = fixture({ shift: 5, shiftPlus: 7, movement: 20, agility: 30 });
    inactiveMovement.Archetype = { current: { key: 'egare' } };
    recompute(inactiveMovement);
    const inactiveMovementDisplay = D.calculateStatsDisplay('shift', inactiveMovement);
    equal(inactiveMovementDisplay.shiftMax, 12, 'Inactive Movement contributes no capacity');
    equal(inactiveMovementDisplay.shiftStartingCharges, inactiveMovement.stats.shift.current, 'Inactive Umbra does not hide the autonomous starting reserve');
    const equippedMovement = fixture({ movement: 20, agility: 30, charge: 3 });
    const movementGear = [{ stat: 'shift', value: 5 }, { stat: 'shiftPlus', value: 7 }].map((effect, index) => ({
      equippedId: `e-movement-${index}`, equippedTo: equippedMovement.id, itemId: `i-movement-${index}`,
      serial: 'i42', itemType: ['stuff'], Stuffeffets: [{ type: 'stat-buff', ...effect }],
    }));
    equippedMovement.stuff = Object.fromEntries(movementGear.map((item, index) => [`slot${index + 1}`, [item.equippedId]]));
    E.recomputeEntityStats(equippedMovement, { equippedItems: movementGear, persistEquipment: false, skipReverseArchetype: true });
    const equippedMovementDisplay = D.calculateStatsDisplay('shift', equippedMovement);
    equal(equippedMovementDisplay.shiftMax, 19, 'Twelve equipment capacity adds to seven from Movement');
    equal(equippedMovementDisplay.shiftStartingCharges, equippedMovement.stats.shift.current, 'Equipment is counted in the initial reserve');
    const movementSources = D.getStatisticSourceTotals(equippedMovement, 'shift', equippedMovementDisplay);
    equal(movementSources.find(source => source.category === 'equipment').value, 12, 'Both equipment source types are counted once');
    equal(movementSources.reduce((sum, source) => sum + source.value, 0), 19, 'Movement equipment source footer matches capacity');
    const removedMovement = fixture({ shiftPlus: 10, agility: 30 });
    recompute(removedMovement);
    removedMovement.modifierStats.preview = { statLeveled: { shiftPlus: -10 } };
    U.ComputeStatPreview(removedMovement);
    const emptyMovementDisplay = D.calculateStatsDisplay('shift', removedMovement);
    equal(emptyMovementDisplay.shiftStartingCharges, 0, 'Removing the last source previews an empty starting reserve');
    equal(emptyMovementDisplay.umbraHelperCalculations.autonomousTotal.value, 1, 'Empty preview keeps the engine default capacity');
    equal(Ess.calculateCognitiveEssenceCount(fixture({ cognitiveGenerator: 8, cognitiveGeneratorPlus: 8 })), 10, 'Essence cap remains ten');
    const restricted = fixture({ inflexion: 30, intelligence: 20, magicalPen: 2 });
    restricted.Archetype = { current: { key: 'egare' } };
    recompute(restricted);
    equal(R.calculateMagicalPenPercent(restricted), 2, 'Inactive Umbra grants no ratio');
    restricted.baseStats.magicalPenPlus = 6;
    recompute(restricted);
    equal(R.calculateMagicalPenPercent(restricted), 8 + 99 * 10 / 108, 'Independent plus keeps its flat and shared-curve ratio without an active Umbra');
    const umbraExample = fixture({ magicalPen: 2, magicalPenPlus: 3, inflexion: 1, intelligence: 44 });
    recompute(umbraExample);
    const penetrationGrant = (points, intelligence) => {
      const curve = globalThis.umbraProgression.getProgressiveRatio;
      const score = points * curve(points, 'inflexion', 150) + intelligence * 0.5 * curve(intelligence, 'intelligence', 150);
      return points * .5 * curve(points, 'inflexion', 150) >= 10 ? score : 99 * score / (98 + score);
    };
    const compareUmbraDetail = (entity, label) => {
      const autonomous = D.calculateStatsDisplay('magicalPen', entity).umbraHelperCalculations.autonomousTotal;
      const umbra = D.calculateStatsDisplay('inflexion', entity).umbraHelperCalculations.generatedUmbraSource;
      const ratios = umbra;
      equal(autonomous.improvement.value, ratios.value, `${label}: same converted ratio as Inflexion`);
      equal(umbra.value, autonomous.system.generated, `${label}: Umbra helper isolates its grant from autonomous plus`);
      check(JSON.stringify(autonomous.improvement.parts.map(({ stat, value, unit }) => ({ stat, value, unit })))
        === JSON.stringify(ratios.parts.map(({ stat, value, unit }) => ({ stat, value, unit }))), `${label}: same Umbra contributions and units`);
      const detail = document.createElement('div');
      detail.innerHTML = H.buildAutonomousCalculationHelper(autonomous, '', 'Pénétration magique');
      check(!detail.querySelector('[data-autonomous-improvement], .helper-calculation-detail'), `${label}: Umbra ratios stay out of the direct hover`);
      equal([...detail.querySelectorAll('[data-contribution-value]')].reduce((sum, node) => sum + Number(node.dataset.contributionValue), 0),
        autonomous.system.value, `${label}: exclusive contributions retain the final stat amount`);
      return autonomous.improvement.value;
    };
    equal(compareUmbraDetail(umbraExample, 'Equipped plus with Inflexion'), penetrationGrant(1, 44), 'Underlying Umbra calculation follows the common percentage curve');
    umbraExample.modifierStats.preview = { statLeveled: { intelligence: 2, inflexion: 1 } };
    U.ComputeStatPreview(umbraExample);
    equal(compareUmbraDetail(umbraExample, 'Inflexion preview'), penetrationGrant(2, 46), 'Preview still calculates all Umbra contributions');
    const previewSource = fixture({ physicalDamage: 5, strength: 20 });
    recompute(previewSource);
    previewSource.modifierStats.preview = { statLeveled: { physicalDamage: 4, physicalDamagePlus: 3 } };
    U.ComputeStatPreview(previewSource);
    equal(R.getSafe(previewSource, 'physicalDamage'), 22, 'Preview preserves both flat inputs and one shared ratio');
    Object.assign(previewSource.modifierStats.durable.statLeveled, previewSource.modifierStats.preview.statLeveled);
    delete previewSource.modifierStats.preview;
    recompute(previewSource);
    equal(R.getSafe(previewSource, 'physicalDamage'), 22, 'Confirmed preview matches its result');
    const removed = fixture({ physicalDamagePlus: 5, strength: 20 });
    recompute(removed);
    removed.modifierStats.preview = { statLeveled: { physicalDamagePlus: -5 } };
    U.ComputeStatPreview(removed);
    equal(R.getSafe(removed, 'physicalDamage'), 0, 'Removing last plus source deactivates its ratio in preview');
    const pools = fixture({ HP: 10, HPPlus: 7, extraLife: 2, extraLifePlus: 3, armor: 4, armorPlus: 6 });
    recompute(pools);
    equal(pools.stats.extraLife.current, 5, 'New life pool gets its full capacity');
    const stocks = await import('/js/items/resourceStocks.js');
    for (let i = 0; i < 5; i++) check(stocks.consumeRechargeableLife(pools, 'extraLife'), 'Spend a real life reserve');
    pools.stats.HP.current = 3;
    recompute(pools);
    equal(pools.stats.extraLife.current, 0, 'Recompute does not refill spent lives');
    equal(pools.stats.HP.current, 3, 'Recompute does not heal');
    const spell = { essences: ['red'], attackRange: ['melee'], combatFunction: 'Attaquant', attackTarget: ['enemy'] };
    const affinity = fixture({ inflexion: 15, intelligence: 20, magicalPen: 2, magicalPenPlus: 6 });
    affinity.Archetype = { current: { key: 'mage' } };
    recompute(affinity);
    const view = _D.createAttackStatView(affinity, spell);
    equal(R.calculateMagicalPenPercent(view), 8 + 99 * 10 / 108, 'Incompatible attack loses Umbra but retains independent normal/plus');
    const umbrella = fixture({ criticalPower: 15, bloodFury: 15, strength: 20, agility: 20, physicalDamage: 10,
      criticalChance: 2, criticalChancePlus: 4, criticalDamage: 3, criticalDamagePlus: 6,
      bloodFuryExecutionChance: 2, bloodFuryExecutionChancePlus: 4, bloodFuryExecutionDamage: 3, bloodFuryExecutionDamagePlus: 6 });
    umbrella.Archetype = { current: { key: 'mage' } };
    recompute(umbrella);
    for (const key of ['criticalPower', 'bloodFury']) {
      const display = D.calculateStatsDisplay(key, umbrella);
      for (const model of Object.values(display.umbraHelperCalculations)) {
        const sum = model.parts.reduce((total, part) => total + (part.operator === '−' ? -part.value : part.value), 0);
        check(Math.abs(sum - model.value) < 1.01 || model.maximumReached, `${key}: no duplicated source in Umbra helper (${sum}, ${model.value})`);
      }
    }
    const Store = await import("/js/storage/gameStorage.js");
    const Manager = await import('/js/items/itemManager.js');
    const { ItemDetails } = await import('/js/data/itemList.js');
    window.levelRunning = 'worldmap';
    const shop = document.createElement('section');
    shop.className = 'shop-interface';
    const mosaic = document.createElement('div');
    const buy = document.createElement('button');
    buy.className = 'seller-button';
    shop.append(mosaic, buy);
    document.body.append(shop);
    const listed = () => [...mosaic.querySelectorAll('.item-wrapper:not(.entity)')]
      .map(node => Manager.getIngameItemById(node.dataset.itemId).serial);
    Store.setAdminMode(false);
    Manager.displayShopItems(mosaic, shop);
    equal(listed().length, 6, 'Normal merchant retains six-item selection');
    Store.setAdminMode(true);
    check(ItemDetails.every(item => listed().includes(item.serial)), 'Admin merchant offers every catalogue item');
    equal(new Set(listed()).size, ItemDetails.length, 'Admin catalogue has no duplicates');
    Store.setAdminMode(false);
    equal(listed().length, 6, 'Leaving admin restores normal merchant selection');
    Store.setAdminMode(true);
    const info = Store.loadPlayerInfo();
    Store.savePlayerInfo({ ...info, battleSlotCount: 24 });
    Manager.displayShopItems(mosaic, shop);
    check(ItemDetails.every(item => listed().includes(item.serial)), 'Admin catalogue remains complete at full satchel capacity');
    const xpBefore = Store.getAvailablePlayerExperience();
    const owned = () => Store.loadFromLocalStorage('PlayerSave', {}).Playerinventory || [];
    const initialOwnedCount = owned().length;
    for (const [index, serial] of ['i47', 'i48', 'i49'].entries()) {
      const node = [...mosaic.children].find(node => Manager.getIngameItemById(node.dataset.itemId)?.serial === serial);
      check(Boolean(node), `${serial}: test equipment is available`);
      if (index === 0) { node.click(); buy.click(); }
      else node.dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));
      equal(owned().length, initialOwnedCount + index + 1, `${serial}: purchase grants exactly one item after repeated shop refreshes`);
    }
    equal(Store.getAvailablePlayerExperience(), xpBefore, 'Admin test purchases remain free');
    const testGear = owned().filter(item => ['i47', 'i48', 'i49'].includes(item.serial));
    const testEntity = fixture({ intelligence: 30, charge: 3 });
    const equippedTests = testGear.map(item => ({ ...item, equippedId: `equipped-${item.itemId}`, equippedTo: testEntity.id }));
    const equip = serials => {
      testEntity.stuff = Object.fromEntries(equippedTests.filter(item => serials.includes(item.serial))
        .map((item, index) => [`slot${index + 1}`, [item.equippedId]]));
      E.recomputeEntityStats(testEntity, { equippedItems: equippedTests, persistEquipment: false, skipReverseArchetype: true });
    };
    equip(['i47']);
    equal(R.calculateMagicalPenPercent(testEntity), 2, 'Purchased normal equipment stays at 2 percent with 30 Intelligence');
    const gearRatio = 99 * 15 / 113;
    equip(['i48']);
    equal(R.calculateMagicalPenPercent(testEntity), 3 + gearRatio, 'Purchased plus equipment keeps its flat 3 and one Intelligence improvement');
    check(D.getStatImprovement(testEntity, 'magicalPen').state === '+', 'Purchased plus equipment displays plus state');
    equip(['i49']);
    equal(R.calculateMagicalPenPercent(testEntity), 9 + gearRatio, 'Purchased mixed equipment combines normal 4, plus 5 and one Intelligence improvement');
    check(D.getStatImprovement(testEntity, 'magicalPen').state === '+', 'Mixed equipment without Umbra displays plus state');
    equip(['i47', 'i48', 'i49']);
    equal(R.calculateMagicalPenPercent(testEntity), 14 + gearRatio, 'Three purchased items pool 6 normal and 8 plus with one Intelligence bonus');
    equal(S.getStatSystemSourceTotals(testEntity, 'magicalPen').reduce((sum, part) => sum + part.value, 0), 14 + gearRatio, 'Purchased item source totals reconcile');
    const mixedModel = D.calculateStatsDisplay('magicalPen', testEntity).umbraHelperCalculations.autonomousTotal;
    equal(mixedModel.contributions.find(part => part.kind === 'normal').value, 6, 'Normal equipment sources are grouped separately');
    equal(mixedModel.contributions.find(part => part.kind === 'plus').value, 8 + gearRatio, 'Plus equipment inputs share one ratio');
    testEntity.modifierStats.preview = { statLeveled: { weaponOrfevre: 100 } };
    U.ComputeStatPreview(testEntity);
    const orfevreModel = D.calculateStatsDisplay('magicalPen', testEntity).umbraHelperCalculations.autonomousTotal;
    equal(orfevreModel.contributions.find(part => part.kind === 'normal').value, 12, 'Orfevre preview belongs to normal equipment sources');
    equal(orfevreModel.contributions.find(part => part.kind === 'plus').value, 16 + gearRatio, 'Orfevre preview belongs to plus equipment sources');
    const orfevreSources = S.getStatSystemSourceTotals(testEntity, 'magicalPen');
    check(orfevreSources.every(part => ['fixed', 'plus'].includes(part.category)), 'Orfevre preview stays in its fixed and Stat+ contributions');
    equal(orfevreSources.reduce((sum, part) => sum + part.value, 0), 28 + gearRatio, 'Orfevre preview sources match the displayed total');
    delete testEntity.modifierStats.preview;
    const effect = R.entityBattleBooste(testEntity, { stat: 'magicalPen', value: 25, mode: 'percent', source: 'helper-audit' });
    const combatModel = D.calculateStatsDisplay('magicalPen', testEntity).umbraHelperCalculations.autonomousTotal;
    equal(combatModel.contributions.find(part => part.kind === 'normal').value, 7.5, 'Combat multiplier applies only to the six normal equipment points');
    equal(S.getStatSystemSourceTotals(testEntity, 'magicalPen').reduce((sum, part) => sum + part.value, 0), 15.5 + gearRatio, 'Combat sources match the total');
    effect.remove();
    testEntity.modifierStats.preview = { statLeveled: { inflexion: 20 } };
    U.ComputeStatPreview(testEntity);
    equal(R.calculateMagicalPenPercent(testEntity), 14 + penetrationGrant(20, 30), 'Purchased items combine with the Inflexion ratio in preview');
    equal(testEntity.stats.magicalPen, 14 + gearRatio, 'Purchased-item preview does not change committed total');
    delete testEntity.modifierStats.preview;
    equip(['i47']);
    equal(R.calculateMagicalPenPercent(testEntity), 2, 'Removing improved test gear removes its ratios');
    shop.remove();
    Store.setAdminMode(false);
    window.__systemAudit = { pen, split };
    return { checks: checks.length, last: checks.slice(-8) };
  });
  assert.deepEqual(errors, []);
  const uiEntity = await page.evaluate(() => window.__systemAudit.pen);
  await page.goto(`http://127.0.0.1:${server.address().port}/index.html`);
  await dismissStarterForFixture(page);
  await page.evaluate(async entity => {
    const UI = await import("/js/ui/codex/index.js");
    const E = await import("/js/entities/runtime.js");
    Object.assign(entity.baseStats, { physicalDamage: 5, inflexion: 1, bloodFuryExecutionChancePlus: 4, bloodFury: 15, transcendenceTotal: 12 });
    E.recomputeEntityStats(entity, { equippedItems: [], persistEquipment: false, skipReverseArchetype: true });
    localStorage.setItem('selectedArmyA', JSON.stringify([entity]));
    const root = document.createElement('main');
    root.id = 'system-test';
    root.className = 'menu-map-container';
    const gameUI = document.querySelector('#game-windows .Game-UI');
    gameUI.style.cssText = 'position:fixed;inset:0;display:block;background:#240000;z-index:1000';
    gameUI.replaceChildren(root);
    document.querySelector('[data-browser-test-fixture="starter-hidden"]')?.remove();
    UI.createCodexEntityScan(entity, root, `codex-entity_${entity.id}`);
    root.querySelector('.codex-inner-menu:has(.codex-stat)').click();
    root.querySelector('.section-content.stats [data-mode="stat"]').click();
  }, uiEntity);
  const row = page.locator('#system-test .stat-container[data-stat="magicalPen"]').first();
  const helper = page.locator('[data-umbra-pinned="true"]');
  const closeHelpers = () => page.evaluate(async () => (await import('/js/ui/statistics/helpers.js')).closeOpenHelpers());
  const checkCurrentHelper = async (target, key) => {
    await closeHelpers();
    await target.scrollIntoViewIfNeeded();
    await target.click();
    await helper.waitFor({ state: 'visible' });
    const result = await helper.evaluate(async (node, key) => {
      const H = await import('/js/ui/statistics/helpers.js');
      const S = await import('/js/entities/statSystem.js');
      const owner = H.getBoundHelperEntity(node._helperHost);
      const system = S.getStatSystemResult(owner, key);
      const model = node._umbraCalculations?.autonomousTotal;
      if (!model || Math.abs(model.value - system.value) > 1e-8) throw Error(key + ': visible helper must use current engine total');
      const sum = model.parts.reduce((n, part) => n + (part.operator === '−' ? -part.value : part.value), 0);
      if (Math.abs(sum - system.value) > 1e-8) throw Error(key + ': displayed contributions must reconcile');
      if (/NaN|undefined|Infinity/.test(node.innerText)) throw Error(key + ': invalid helper text');
      return { value: system.value, state: system.state, text: node.innerText };
    }, key);
    assert.equal(await target.locator('.entite-stat').first().getAttribute('data-stat-state'), result.state);
    return result;
  };
  const initialPen = await checkCurrentHelper(row, 'magicalPen');
  assert.ok(initialPen.value > 8, 'Inflexion adds its own contribution to independent statistics');
  const gradient = await row.locator('.entite-stat').first().evaluate(node => getComputedStyle(node).backgroundImage);
  assert.match(gradient, /linear-gradient/);
  assert.doesNotMatch(gradient, /rgb\(220, 225, 230\)/, 'X endpoints retain attribute and Umbra colours');
  await page.screenshot({ path: resolve(output, 'stats-x-helper.png') });
  await closeHelpers();
  // Rebuild and refresh a real equipped owner: no stale Codex snapshot and no heal/refill.
  await page.evaluate(async () => {
    const E = await import('/js/entities/runtime.js'), P = await import('/js/ui/statistics/components.js');
    const G = await import('/js/storage/gameStorage.js');
    const { ItemDetails } = await import('/js/data/itemList.js');
    const entity = JSON.parse(localStorage.getItem('selectedArmyA'))[0];
    const before = structuredClone(entity.stats);
    entity.baseStats = { HP: 100, magicalPen: 2, intelligence: 30, charge: 3 };
    entity.modifierStats = {};
    const gear = { ...structuredClone(ItemDetails.find(item => item.serial === 'i48')),
      itemId: 'i-helper-plus', equippedId: 'e-helper-plus', equippedTo: entity.id };
    G.saveToLocalStorage('equippedItems', [gear]); entity.stuff = { slot1: [gear.equippedId] };
    E.recomputeEntityStats(entity, { equippedItems: [gear], persistEquipment: false, skipReverseArchetype: true });
    E.entites.splice(0, E.entites.length, entity); G.saveToLocalStorage('selectedArmyA', [entity]);
    P.updateStatsInDOM(entity.stats, { ...before, id: entity.id }, entity);
    window.__helperEquipmentAudit = { entity, gear };
  });
  const equippedPen = await checkCurrentHelper(row, 'magicalPen');
  assert.ok(Math.abs(equippedPen.value - (5 + 99 * 15 / 113)) < 1e-8, 'Equipment grants flat + one shared Intelligence ratio');
  assert.ok(await helper.locator('[data-helper-source]').count(), 'Source details remain accessible');
  await page.evaluate(async () => {
    const E = await import('/js/entities/runtime.js'), P = await import('/js/ui/statistics/components.js');
    const G = await import('/js/storage/gameStorage.js');
    const { entity } = window.__helperEquipmentAudit;
    const before = structuredClone(entity.stats); entity.stuff = {};
    E.recomputeEntityStats(entity, { equippedItems: [], persistEquipment: false, skipReverseArchetype: true });
    G.saveToLocalStorage('selectedArmyA', [entity]);
    P.updateStatsInDOM(entity.stats, { ...before, id: entity.id }, entity);
    window.dispatchEvent(new CustomEvent('selectedArmyAUpdated', { detail: { entity } }));
  });
  await page.waitForFunction(() => document.querySelector('[data-umbra-pinned]')?._umbraCalculations?.autonomousTotal?.value === 2);
  assert.equal((await checkCurrentHelper(row, 'magicalPen')).value, 2, 'Removing last improved equipment removes its ratio live');
  await closeHelpers();
  await page.evaluate(async () => {
    const UI = await import('/js/ui/codex/index.js'), E = await import('/js/entities/runtime.js');
    const entity = { id: 987132, name: 'Helper text audit', type: 'sbire', side: 'A', awakening: 1,
      level: { current: 1, max: 250 }, attacks: ['autoAttack'], stuff: {},
      baseStats: { HP: 100, physicalDamage: 5, cognitiveExplosion: 2, cognitiveExplosionPlus: 3,
        bloodFury: 20, resilience: 20, indestructibility: 20, ambidextry: 20, mysticism: 20,
        hpBattleRegen: 50, shift: 5, shiftPlus: 7, movement: 20, agility: 30 } };
    E.recomputeEntityStats(entity, { equippedItems: [], persistEquipment: false, skipReverseArchetype: true });
    E.entites.splice(0, E.entites.length, entity);
    localStorage.setItem('selectedArmyA', JSON.stringify([entity]));
    const root = document.getElementById('system-test'); root.replaceChildren();
    UI.createCodexEntityScan(entity, root, `codex-entity_${entity.id}`);
    root.querySelector('.codex-inner-menu:has(.codex-stat)').click();
    root.querySelector('.section-content.stats [data-mode="stat"]').click();
    window.__liveStatsOwner = entity;
  });
  for (const viewport of [{ width: 1280, height: 900 }, { width: 390, height: 844 }]) {
    await page.setViewportSize(viewport);
    for (const key of ['physicalDamage', 'cognitiveExplosion', 'hpBattleRegen', 'shift']) {
      const target = page.locator(`#system-test .stat-container[data-stat="${key}"]`).first();
      const current = await checkCurrentHelper(target, key);
      if (key === 'shift') {
        assert.equal(current.value, 19, 'Movement keeps 12 native + 7 Umbra maximum');
        assert.match(current.text, /Déplacements disponibles :/);
        assert.match(current.text, /Déplacements max :/);
      }
      if (key === 'hpBattleRegen') assert.match(current.text, /à partir du deuxième/);
      const box = await helper.boundingBox();
      assert.ok(box.x >= -1 && box.y >= -1 && box.x + box.width <= viewport.width + 1 && box.y + box.height <= viewport.height + 1,
        key + ': helper fits viewport');
      await page.screenshot({ path: resolve(output, `${key}-${viewport.width}.png`) });
    }
  }
  await closeHelpers();
  await page.evaluate(async () => {
    const P = await import('/js/entities/progression.js'), C = await import('/js/ui/codex/stats.js');
    const H = await import('/js/ui/statistics/helpers.js'), D = await import('/js/ui/statistics/details.js');
    const entity = window.__liveStatsOwner;
    entity.stats.shift.current = 0;
    const before = JSON.stringify(entity.stats);
    P.setPlayerExperience(1000000);
    const form = C.createLevelUpForm(entity); document.body.append(form);
    try {
      entity.modifierStats.preview = { statLeveled: { shiftPlus: 3, movement: 2, agility: 4 } };
      P.ComputeStatPreview(entity);
      const bound = H.getBoundHelperEntity(form.querySelector('.axis-line'));
      const display = D.calculateStatsDisplay('shift', bound);
      if (display.shiftMax !== 22 || display.shiftStartingCharges !== 13) throw Error('Movement preview loses native/Umbra contributions');
      if (JSON.stringify(entity.stats) !== before) throw Error('Preview refilled spent movement or changed live stats');
    } finally { form.remove(); delete entity.modifierStats.preview; }
  });
  await page.evaluate(async () => {
    document.getElementById('system-test').remove();
    const Store = await import("/js/storage/gameStorage.js");
    const UI = await import("/js/ui/inventory.js");
    window.levelRunning = 'worldmap';
    Store.setAdminMode(true);
    const gameUI = document.querySelector('.Game-UI') || document.body.appendChild(document.createElement('div'));
    gameUI.classList.add('Game-UI');
    gameUI.style.cssText = 'display:block;position:fixed;inset:0;z-index:1;visibility:visible';
    UI.openShopInterface();
    document.querySelector('[data-browser-test-fixture="starter-hidden"]')?.remove();
  });
  const mixedTile = page.locator('.shop-interface .item-wrapper:has(img.DevMagicalPenMixed)');
  await mixedTile.scrollIntoViewIfNeeded();
  await page.waitForFunction(() => [...document.querySelectorAll('.shop-interface img.DevMagicalPenNormal, .shop-interface img.DevMagicalPenPlus, .shop-interface img.DevMagicalPenMixed')]
    .every(image => image.complete && image.naturalWidth > 0));
  await page.evaluate(async () => {
    const Manager = await import('/js/items/itemManager.js');
    const node = document.querySelector('.shop-interface img.DevMagicalPenMixed').closest('.item-wrapper');
    const id = node.dataset.itemId;
    Manager.createItemDescription(Manager.getIngameItemById(id), id, node, { persistent: true });
  });
  const itemHelper = page.locator('.shop-item-card.item-description-card.persistent');
  await itemHelper.waitFor({ state: 'visible' });
  assert.equal(await itemHelper.locator('.stuff-stat-row').count(), 2, 'Mixed equipment helper keeps both source lines');
  assert.match(await itemHelper.locator('[data-stat="magicalPenPlus"] .stat-line').getAttribute('aria-label'), /\+$/);
  assert.equal(await itemHelper.locator('[data-stat="magicalPenPlus"] .stat-improved-label').innerText(), 'Pénétration magique +');
  assert.equal(await itemHelper.locator('.stuff-stat-row[data-stat="magicalPen"] .stat-name').innerText(), 'Pénétration magique');
  assert.match(await itemHelper.locator('.stuff-stat-row[data-stat="magicalPenPlus"] .stuff-stat-effective').innerText(), /5\s*%/);
  assert.match(await itemHelper.locator('.stuff-stat-row[data-stat="magicalPen"] .stuff-stat-effective').innerText(), /4\s*%/);
  assert.equal(await itemHelper.locator('.stuff-stat-row[data-stat="magicalPen"] .stat-name [data-stat-state]').evaluate(node => getComputedStyle(node).color), 'rgb(220, 225, 230)');
  assert.equal(await itemHelper.locator('.stuff-stat-row[data-stat="magicalPen"] .stuff-stat-effective').evaluate(node => getComputedStyle(node).color), 'rgb(220, 225, 230)');
  assert.equal(await itemHelper.locator('[data-stat="magicalPenPlus"] .stat-improved-label').getAttribute('data-stat-state'), '+');
  await page.screenshot({ path: resolve(output, 'admin-shop-mixed-equipment.png') });
  assert.deepEqual(errors, []);
  await writeFile(resolve(output, 'report.json'), JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report));
} finally {
  await browser.close();
  await new Promise(done => server.close(done));
}
