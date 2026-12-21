import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createProjectileFixture } from './projectile-test-fixture.mjs';

const output = process.env.VERIFY_OUTPUT || 'outputs/summon-critical';
const fixture = await createProjectileFixture(output);
try {
  const { page, errors } = await fixture.open({ viewport: { width: 1440, height: 900 } });
  const version = JSON.parse(await readFile('package.json', 'utf8')).gameVersion;
  for (const [width, height] of [[1440, 900], [390, 844]]) {
    await page.setViewportSize({ width, height });
    await page.reload();
    await page.waitForFunction(v => document.querySelector('#game-version')?.textContent.includes(v), version);
    assert.ok(await page.locator('#game-version').isVisible());
  }
  await page.setViewportSize({ width: 1440, height: 900 });
  const checks = await page.evaluate(async () => {
    const { entites, enrichEntityStats, recomputeEntityStats } = await import('/js/entities/runtime.js');
    const { getStatContributions } = await import('/js/entities/statProvenance.js');
    const { getAttackNatureRules, getAttackResolutionFlags } = await import('/js/combat/attackNature.js');
    const { calculateAttackDamagePreview } = await import('/js/combat/statCalculations.js');
    const { createAttackFlight } = await import('/js/combat/attackFlight.js');
    const { executeAttack, resolveAttackImpact } = await import('/js/combat/attackExecution.js');
    const { captureCombatState } = await import('/js/combat/clock.js');
    const { clearAttackNatureEffects } = await import('/js/combat/effects.js');
    const { getEntityCombatDetails } = await import('/js/storage/combatLedger.js');
    const { attackDetails } = await import('/js/data/attackList.js');
    const { cachedResourceUrl } = await import('/js/data/loaderList.js');
    const { createEntityIngame } = await import('/js/entities/spawn.js');
    const { rebuildBoardOccupancy } = await import('/js/board/controller.js');
    const { setGameOver } = await import('/js/app/state.js');
    const { createAttackSubmenu } = await import('/js/ui/attacks.js');
    const { createAttackDescriptionContent } = await import('/js/ui/attackSummary.js');
    const { closeOpenHelpers } = await import('/js/ui/statistics/helpers.js');
    const { setEntityAttackDefinitions } = await import('/js/combat/attackResolution.js');
    const results = [];
    const check = (v, label) => { if (!v) throw Error(label); results.push(label); };
    const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
    const original = Math.random;
    const catalog = key => structuredClone(attackDetails.find(a => a.functionName === key));
    const jarret = catalog('lancedejarret'), profane = catalog('profanation');
    const spectral = { ...jarret, essences: ['blue', 'yellow'], preparationTime: 20, executionTime: 600, recoveryTime: 20 };
    const template = { name: 'Invocation', type: 'sbire', class: 'mouche-asticoteuse', level: 1,
      attacks: ['autoAttack'], sprite: './media/entites/mouche-asticoteuse/sprite.png', baseStats: { HP: 200, physicalDamage: 100,
        magicalDamage: 100, piercingDamage: 100, strength: 10, agility: 10, intelligence: 10, armor: 40,
        physicalResistance: 100, magicalResistance: 100, dodge: 100, precision: 100 } };
    const profiles = {
      red: { physicalDamage: 150, armor: 50 }, blue: { magicalDamage: 150, magicalResistance: 125 },
      yellow: { piercingDamage: 150, precision: 125 }, hybrid: { physicalDamage: 135, magicalDamage: 135 },
      'physical-piercing': { physicalDamage: 130, piercingDamage: 130, physicalResistance: 120 },
      'magical-piercing': { magicalDamage: 130, piercingDamage: 130, magicalResistance: 120, dodge: 120 },
      prism: { physicalDamage: 120, magicalDamage: 120, piercingDamage: 120, HP: 240, physicalResistance: 110, magicalResistance: 110 },
      none: {},
    };
    for (const [nature, expected] of Object.entries(profiles)) {
      const e = enrichEntityStats({ ...structuredClone(template), id: 'check-' + nature, side: 'A',
        summonOrigin: { critical: { nature, bonus: 100 } } });
      recomputeEntityStats(e);
      for (const [stat, value] of Object.entries({ ...template.baseStats, ...expected })) {
        const got = e.stats[stat]?.current ?? e.stats[stat];
        if (got !== value) throw Error(nature + ' ' + stat + ' expected ' + value + ' got ' + got);
      }
      check(Object.keys(e.modifierStats.durable.summonCritical).length === Object.keys(expected).length,
        nature + ' uses only its own stats and never doubles on recompute');
      if (nature === 'red') check(getStatContributions(e, 'physicalDamage').some(c =>
        c.source === 'Invocation critique' && c.value === 50), 'Critical source visible in the stat breakdown');
    }
    const native = enrichEntityStats({ ...structuredClone(template), id: 'check-base', side: 'A',
      summonOrigin: { critical: { nature: 'red', bonus: 50 } } });
    check(native.stats.physicalDamage === 125 && native.stats.armor.current === 45,
      'Native +50% alone grants +25% power and +12.5% armor');
    const unarmed = enrichEntityStats({ ...structuredClone(template), id: 'check-zero', side: 'A',
      baseStats: { HP: 200, physicalDamage: 100, magicalDamage: 0, magicalResistance: 0 },
      summonOrigin: { critical: { nature: 'blue', bonus: 100 } } });
    check(!Object.keys(unarmed.modifierStats.durable.summonCritical).length && unarmed.stats.physicalDamage === 100,
      'No gain on missing stats and no redistribution to the available power');
    check(!getAttackResolutionFlags({ ...profane, essences: [] }).canCrit
      && !getAttackResolutionFlags(catalog('resurrection')).canCrit, 'Inert creature and resurrection cannot crit');
    window.levelRunning = 'worldmap';
    setGameOver(false);
    entites.length = 0;
    const host = document.createElement('main');
    host.style.cssText = 'position:fixed;inset:0;background:#222;z-index:9000';
    document.body.append(host);
    const hexes = Array.from({ length: 5 }, (_, i) => {
      const node = document.createElement('div');
      node.className = 'hex Neutral'; node.dataset.position = 'hex_' + (960 + i);
      node.innerHTML = '<div class="socle neutre"></div>';
      node.style.cssText = 'position:absolute;top:300px;width:110px;height:110px;left:' + (250 + 185*i) + 'px';
      host.append(node); return node;
    });
    const spawn = (index, side, stats) => createEntityIngame({ ...template, baseStats: { HP: 200, ...stats } },
      { side, position: hexes[index].dataset.position });
    // Keep Profanation at level 1 to isolate the critical bonus from archetype gains.
    const owner = await spawn(0, 'A', { intelligence: 1, physicalDamage: 99, bullsEye: 99, criticalChance: 99, criticalDamage: 50 });
    const target = await spawn(2, 'A', { HP: 600 });
    const corpse = await spawn(3, 'B', { criticalResistance: 99 });
    const move = index => {
      const box = document.getElementById('Box_Entite_' + target.id);
      box.closest('.hex').classList.remove('occupied');
      target.position = box.dataset.position = hexes[index].dataset.position;
      hexes[index].append(box); hexes[index].classList.add('occupied');
      rebuildBoardOccupancy(host);
      hexes[index].dispatchEvent(new Event('hexOccupied'));
    };
    const effects = () => captureCombatState()['nature-effects'].find(row => row.entity === target.id)?.effects || [];
    const buffs = document.getElementById('PopDow_' + owner.id);
    const criticalIcon = () => buffs.querySelector('.BattleText .picto-stat.criticalHit');
    const showsCriticalIcon = (icon, asset) => {
      if (!icon || !icon.getBoundingClientRect().width) return false;
      const path = '/media/assets/ui/picto-crit-' + asset + '.svg';
      const image = getComputedStyle(icon).backgroundImage;
      return image.includes(path) || image.includes(cachedResourceUrl(path));
    };
    const checkLaunch = (nature, support) => {
      const icon = criticalIcon();
      const message = icon?.closest('.BattleText');
      check(icon?.closest('.combat-popup-status') === buffs && message.textContent === 'Invocation critique !'
        && message.classList.contains('support-properties') === support
        && showsCriticalIcon(icon, nature), 'Caster buff shows the ' + nature + ' critical icon at launch');
      check(!document.querySelector('#PopUp_' + owner.id + ' .criticalHit'), 'No damage popup on the caster');
      return icon;
    };
    const cast = async (attack, random) => {
      Math.random = () => random;
      const flight = createAttackFlight(owner, hexes[1], attack, calculateAttackDamagePreview(owner, attack).sources);
      check(await resolveAttackImpact(flight) === 'hit', 'Summon lands even without direct damage');
      return flight;
    };
    try {
      Math.random = () => .5;
      target.stats.HP.current = 100;
      await executeAttack(owner, hexes[1], spectral);
      const active = captureCombatState().flights.active.find(r => r.flight.attack.functionName === 'lancedejarret');
      check(active?.flight.attack.summonCritical?.bonus === 100, 'Launch stores the native 50 plus 50 bonus');
      check(document.querySelector('.projectile-parent.summon-critical .jarret-fx'), 'Critical flight is marked');
      const firstIcon = checkLaunch('spectral', true);
      Math.random = () => .9999;
      await wait(750);
      const ground = hexes[1].querySelector('[data-ground-summon].summon-critical');
      check(ground && getComputedStyle(ground).filter.includes('255, 108, 0'), 'Critical orange shadow persists on landing');
      move(1);
      await wait(40);
      check(!ground.isConnected && target.stats.HP.current === 268, 'Critical Jarret doubles the 84 launch power exactly once');
      check(effects()[0]?.amounts.join() === '5' && effects()[0].signature.sign === 1, 'One spectral support stack');
      check(!criticalIcon() || criticalIcon() === firstIcon, 'Landing and consumption never restart the caster buff');
      move(2); clearAttackNatureEffects(target);
      await wait(650);
      check(!criticalIcon(), 'The critical launch buff expires');
      await executeAttack(owner, hexes[1], spectral);
      const miss = captureCombatState().flights.active.find(r => r.flight.attack.functionName === 'lancedejarret').flight;
      check(!criticalIcon(), 'A normal launch has no critical buff');
      await wait(750);
      Math.random = () => 0;
      move(1); await wait(40);
      check(!miss.attack.summonCritical.isCritical && target.stats.HP.current === 352, 'A normal Jarret restores 84 HP');
      move(2); clearAttackNatureEffects(target);
      await cast({ ...spectral, combatFunction: 'Attaquant' }, .5);
      move(1); await wait(40);
      check(effects()[0]?.signature.sign === -1 && effects()[0].amounts.length === 1, 'Offensive spell keeps its malus even for a heal');
      move(2); clearAttackNatureEffects(target);
      await cast(spectral, .01);
      Math.random = () => .5;
      move(1); await wait(40);
      const poison = captureCombatState().ground.poisons.find(row => row.entity === target.id);
      check(poison?.record.power === 168 && poison.record.durationMs === 15000
        && effects()[0]?.signature.sign === 1 && effects()[0].amounts.join() === '5',
        'Rotten critical Jarret doubles the poison budget and still gives +5 RM');
      const records = Object.values(getEntityCombatDetails(owner).summons.consumables);
      check(records.some(r => r.name === 'Jarret foireux' && r.combatFunction === 'Support'), 'Rotten Jarret remains Support in the ledger');
      await wait(2300);
      check(effects()[0]?.amounts.join() === '5' && target.stats.HP.current < 520, 'Poison ticks deal damage without stacking the nature effect');
      corpse.stats.HP.current = 0; corpse.isDEAD = true;
      await executeAttack(owner, corpse, { ...profane, essences: ['red'], preparationTime: 20, executionTime: 600, recoveryTime: 20 });
      checkLaunch('physic', false);
      const findSummon = () => entites.find(e => e.summonOrigin?.sourceCorpseId === corpse.id);
      for (let i = 0; i < 80 && !findSummon(); i++) await wait(50);
      check(corpse.corpseConsumed, 'Profanation consumes the corpse');
      const child = findSummon();
      check(child?.stats.physicalDamage === 15 && !child.stats.magicalDamage && child.level.current === 1
        && !child.stats.criticalChance && child.summonOrigin.critical.bonus === 100, 'No copied caster stats or corpse mitigation');
      check(document.querySelector('#spriteContainer_' + child.id + '.summon-critical'), 'Critical creature glow');
      const reference = document.createElement('span');
      host.append(reference);
      const checkIcons = (root, nature, stats, support, label) => {
        const icon = root.querySelector('strong .picto-stat.criticalHit.' + nature.stat);
        const asset = { red: 'physic', blue: 'magic', yellow: 'piercing', hybrid: 'hybrid', prism: 'prismatic',
          'physical-piercing': 'cinetic', 'magical-piercing': 'spectral' }[nature.key];
        check(showsCriticalIcon(icon, asset), label + ' shows the ' + asset + ' critical icon');
        check((getComputedStyle(icon).filter !== 'none') === support, label + ' uses the ' + (support ? 'support' : 'attacker') + ' variant for ' + asset);
        check(root.querySelectorAll('.summon-critical-stat').length === stats.length && stats.every(key => {
          reference.className = key;
          const picto = root.querySelector('.summon-critical-stat .picto-stat.' + key);
          const text = picto?.nextElementSibling;
          return text?.classList.contains(key) && getComputedStyle(text).color === getComputedStyle(reference).color
            && getComputedStyle(picto).backgroundImage !== 'none' && picto.getBoundingClientRect().width > 0;
        }), label + ' shows matching icons and colors for ' + stats.join(', '));
      };
      for (const [spell, kind, line, changedStat] of [
        [spectral, 'consommable', '+5 de résistance magique', 'magicalResistance'],
        [{ ...spectral, combatFunction: 'Attaquant' }, 'consommable', '−5 de résistance magique', 'magicalResistance'],
        [{ ...spectral, essences: ['red', 'yellow'] }, 'consommable', 'de résistance physique', 'physicalResistance'],
        [{ ...spectral, essences: ['red', 'blue', 'yellow'] }, 'consommable', 'des PV maximum', 'HP'],
        [profane, 'entité', 'Puissance magique +50 %'],
        [{ ...profane, combatFunction: 'Support', essences: ['red'] }, 'entité', 'Puissance physique +50 %'],
        [{ ...profane, essences: ['yellow'] }, 'entité', 'Précision +25 %'],
        [{ ...profane, essences: ['red', 'blue'] }, 'entité', 'Puissance magique +35 %'],
        [{ ...profane, essences: ['blue', 'yellow'] }, 'entité', 'Puissance magique +30 %'],
        [{ ...profane, essences: ['red', 'blue', 'yellow'] }, 'entité', 'Puissance physique +20 %'],
      ]) {
        const definition = spell.essences
          ? { ...spell, entityAttackId: 'test-' + spell.functionName + spell.combatFunction, mastery: { points: 100 },
            essenceSlots: spell.essences.map(color => ({ color, linkedColor: color, kind: 'open', source: 'initial-attack-family' })) } : spell;
        setEntityAttackDefinitions(owner, [definition], attackDetails);
        const contextHost = document.createElement('section');
        createAttackSubmenu(owner, attackDetails, { contextHost });
        const panel = contextHost.querySelector('.attack-critical-panel');
        check(panel?.textContent.includes(line) && !panel.textContent.includes('Brûlure'), 'Summon-specific critical description for ' + spell.functionName);
        const label = kind === 'entité' ? 'Invocation d’entité' : 'Invocation de consommable';
        const card = createAttackDescriptionContent(spell, owner);
        const effect = card.querySelector('[data-summon-kind]');
        check(effect?.querySelector('strong').textContent === label, label + ' in the attack description');
        const helper = card.querySelector('.attack-nature').dataset.helperText;
        check(helper === effect.dataset.helperText && helper.includes(line) && helper.includes('· ' + spell.combatFunction)
          && !/brûlure|explosions magiques|bonus critique effectif divisé/i.test(helper), 'Nature and summon helpers agree for ' + spell.combatFunction);
        contextHost.classList.add('codex-entity-scan');
        contextHost.append(card);
        host.append(contextHost);
        const nature = getAttackNatureRules(spell);
        const stats = changedStat ? [changedStat] : Object.keys(profiles[nature.key]);
        const support = spell.combatFunction === 'Support';
        panel.querySelector('.attack-critical-details summary').click();
        checkIcons(panel, nature, stats, support, 'Attack details');
        for (const selector of ['.attack-nature', '[data-summon-kind]', '.attack-critical-panel > strong',
          '.attack-critical-metrics [data-stat="criticalChance"]', '.attack-critical-metrics [data-stat="criticalDamage"]']) {
          const source = contextHost.querySelector(selector);
          source.click();
          await wait(55);
          const tooltip = document.querySelector('.stat-hover[data-stat="' + source.dataset.stat + '"]');
          check(tooltip?.textContent.includes(label) && tooltip.textContent.includes(line),
            'Visible ' + source.dataset.stat + ' tooltip matches ' + spell.combatFunction);
          checkIcons(tooltip, nature, stats, support, source.dataset.stat);
          closeOpenHelpers();
        }
        contextHost.remove();
        if (kind === 'consommable') {
          const signatureHelp = contextHost.querySelector('.attack-nature-signature')?.dataset.helperText;
          check(signatureHelp?.includes(changedStat === 'HP' ? 'une seule fois' : 'une seule charge')
            && signatureHelp.includes('picto-stat ' + changedStat), 'Consumable signature shows one application of ' + changedStat);
          if (spell.combatFunction === 'Support') check(helper.includes('Même foireux'), 'The rotten Jarret keeps its support role');
        }
      }
      const inert = createAttackDescriptionContent({ ...profane, essences: [] }, owner, { compact: true });
      const inertHelp = inert.querySelector('[data-summon-kind="entity"]').dataset.helperText;
      check(inertHelp.includes('aucun bonus critique') && !/criticalHit|summon-critical-stat/.test(inertHelp), 'Compact inert entity helper has no critical or boost icons');
      check(!createAttackDescriptionContent(catalog('resurrection'), owner).querySelector('[data-summon-kind]'),
        'Resurrection has no summon details');
    } finally { Math.random = original; }
    return results;
  });
  assert.deepEqual(errors, []);
  console.log(checks.join('\n'), '\nPASS', checks.length, 'summon critical checks');
} finally { await fixture.close(); }
