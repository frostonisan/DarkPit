import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createProjectileFixture } from './projectile-test-fixture.mjs';

const output = process.env.VERIFY_OUTPUT || 'outputs/summon-critical';
const fixture = await createProjectileFixture(output);
try {
  const { page, errors } = await fixture.open({ viewport: { width: 1440, height: 900 } });
  const lostTargets = [];
  page.on('console', message => {
    if (message.type() === 'error' && message.text().includes('Cible perdue')) lostTargets.push(message.text());
  });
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
    const { calculateAttackDamagePreview, calculateBrokenSpellDamage } = await import('/js/combat/statCalculations.js');
    const { calculateStatsDisplay } = await import('/js/ui/statistics/details.js');
    const { createAttackFlight } = await import('/js/combat/attackFlight.js');
    const { executeAttack, resolveAttackImpact } = await import('/js/combat/attackExecution.js');
    const { captureCombatState, freezeCombatClock, resumeCombatClock, restoreCombatClock, restoreCombatState,
      clockNow } = await import('/js/combat/clock.js');
    const { summonEntite } = await import('/js/combat/summons.js');
    const { clearAttackNatureEffects, getActiveEffectStates } = await import('/js/combat/effects.js');
    const { getEntityCombatDetails } = await import('/js/storage/combatLedger.js');
    const { attackDetails } = await import('/js/data/attackList.js');
    const { cachedResourceUrl } = await import('/js/data/loaderList.js');
    const { createEntityIngame } = await import('/js/entities/spawn.js');
    const { rebuildBoardOccupancy } = await import('/js/board/controller.js');
    const { setGameOver } = await import('/js/app/state.js');
    const { createAttackSubmenu } = await import('/js/ui/attacks.js');
    const { createAttackDescriptionContent } = await import('/js/ui/attackSummary.js');
    const { closeOpenHelpers } = await import('/js/ui/statistics/helpers.js');
    const { setEntityAttackDefinitions, getAttackMastery } = await import('/js/combat/attackResolution.js');
    const results = [];
    const check = (v, label) => { if (!v) throw Error(label); results.push(label); };
    const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
    const original = Math.random;
    const catalog = key => structuredClone(attackDetails.find(a => a.functionName === key));
    const jarret = catalog('lancedejarret'), profane = catalog('profanation');
    const spectral = { ...jarret, essences: ['blue', 'yellow'], preparationTime: 20, executionTime: 600, recoveryTime: 20 };
    const magical = { ...spectral, attacknature: ['magicalDamage'], essences: ['blue'] };
    const template = { name: 'Invocation', type: 'sbire', class: 'mouche-asticoteuse', level: 1,
      attacks: ['autoAttack'], sprite: './media/entites/mouche-asticoteuse/sprite.png', baseStats: { HP: 200, physicalDamage: 100,
        magicalDamage: 100, piercingDamage: 100, strength: 10, agility: 10, intelligence: 10, armor: 40,
        physicalResistance: 100, magicalResistance: 100, dodge: 100, precision: 100, speed: 1000, attackPreparationReduc: 20 } };
    const profiles = {
      red: { physicalDamage: 133, HP: 267, physicalResistance: 133 },
      blue: { magicalDamage: 133, attackPreparationReduc: 40, magicalResistance: 133 },
      yellow: { piercingDamage: 133, dodge: 133, speed: 750 },
      hybrid: { physicalDamage: 133, magicalDamage: 133, HP: 267 },
      'physical-piercing': { physicalDamage: 133, piercingDamage: 133, HP: 267 },
      'magical-piercing': { magicalDamage: 133, piercingDamage: 133, attackPreparationReduc: 40 },
      prism: { physicalDamage: 133, magicalDamage: 133, piercingDamage: 133 },
      none: {},
    };
    for (const [nature, expected] of Object.entries(profiles)) {
      Math.random = () => 0;
      const spawned = enrichEntityStats({ ...structuredClone(template), id: 'check-' + nature, side: 'A',
        summonOrigin: { critical: { nature, bonus: 100 } } });
      Math.random = () => .9999;
      const e = JSON.parse(JSON.stringify(spawned));
      recomputeEntityStats(e);
      Math.random = original;
      for (const [stat, value] of Object.entries({ ...template.baseStats, ...expected })) {
        const got = e.stats[stat]?.current ?? e.stats[stat];
        if (got !== value) throw Error(nature + ' ' + stat + ' expected ' + value + ' got ' + got);
      }
      check(Object.keys(e.modifierStats.durable.summonCritical).length === Object.keys(expected).length,
        nature + ' uses only its own stats and never doubles on recompute');
      if (nature === 'red') check(getStatContributions(e, 'physicalDamage').some(c =>
        c.source === 'Invocation critique' && c.value === 33), 'Critical source visible in the stat breakdown');
    }
    Math.random = () => .9999;
    const mixed = enrichEntityStats({ ...structuredClone(template), id: 'check-mixed', side: 'A',
      summonOrigin: { critical: { nature: 'physical-piercing', bonus: 50 } } });
    Math.random = original;
    check(mixed.stats.physicalResistance === 117 && mixed.stats.speed === 857 && mixed.stats.dodge === 117,
      'The third roll can also pick a remaining stat from the second color');
    const native = enrichEntityStats({ ...structuredClone(template), id: 'check-base', side: 'A',
      summonOrigin: { critical: { nature: 'red', bonus: 50 } } });
    check(native.stats.physicalDamage === 117 && native.stats.HP.current === 233 && native.stats.armor.current === 40,
      'Native +50% is divided by three, rounding each gain only once');
    const rounded = enrichEntityStats({ ...structuredClone(template), id: 'check-rounded', side: 'A',
      baseStats: { HP: 10, physicalDamage: 10 }, summonOrigin: { critical: { nature: 'red', bonus: 105 } } });
    check(rounded.stats.HP.current === 14 && rounded.stats.HP.max === 14 && rounded.stats.physicalDamage === 14,
      'A gain of 3.5 gives four whole HP and four power');
    const unarmed = enrichEntityStats({ ...structuredClone(template), id: 'check-zero', side: 'A',
      baseStats: { HP: 200, physicalDamage: 100, magicalDamage: 0, magicalResistance: 0 },
      summonOrigin: { critical: { nature: 'blue', bonus: 100 } } });
    check(!unarmed.stats.magicalDamage && !unarmed.stats.magicalResistance && unarmed.stats.physicalDamage === 100
      && unarmed.stats.attackPreparationReduc === 25, 'Only preparation speeds up when both magic stats are zero');
    check(!getAttackResolutionFlags({ ...profane, essences: [] }).canCrit
      && getAttackResolutionFlags(catalog('resurrection')).canCrit, 'Inert creature cannot crit but resurrection can');
    window.levelRunning = 'worldmap';
    setGameOver(false);
    entites.length = 0;
    const host = document.createElement('main');
    host.style.cssText = 'position:fixed;inset:0;background:#222;z-index:9000';
    document.body.append(host);
    const hexes = Array.from({ length: 8 }, (_, i) => {
      const node = document.createElement('div');
      node.className = 'hex Neutral'; node.dataset.position = 'hex_' + (960 + i);
      node.innerHTML = '<div class="socle neutre"></div>';
      node.style.cssText = 'position:absolute;top:300px;width:110px;height:110px;left:' + (250 + 185*i) + 'px';
      host.append(node); return node;
    });
    const spawn = (index, side, stats) => createEntityIngame({ ...template, baseStats: { HP: 200, ...stats } },
      { side, position: hexes[index].dataset.position });
    // Keep Profanation at level 1 to isolate the critical bonus from archetype gains.
    const owner = await spawn(0, 'A', { intelligence: 1, physicalDamage: 99, bullsEye: 99, criticalChance: 99, criticalDamage: 50,
      bloodThirsty: 50 });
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
      owner.stats.HP.current = 50;
      const power = calculateAttackDamagePreview(owner, magical).totalDamage;
      const expectedReturn = Math.round(power * calculateBrokenSpellDamage(owner) / 100);
      Math.random = () => .001;
      await executeAttack(owner, hexes[1], magical);
      const overload = captureCombatState();
      const details = getEntityCombatDetails(owner);
      check(details.procs.brokenSpell === 1 && expectedReturn > 0 && owner.stats.HP.current === 50 + expectedReturn,
        'Magical Jarret overload heals the caster once, without critical or life steal');
      check(!overload.flights.active.length && !overload.ground.records.length && !overload.ground.poisons.length
        && !Object.keys(details.summons.consumables).length && !criticalIcon()
        && !document.querySelector('.projectile-parent .jarret-fx, [data-ground-summon]'),
        'Overload creates no Jarret, projectile, poison, summon record or critical buff');
      owner.stats.HP.current = owner.stats.HP.max;
      Math.random = () => .9999;
      target.stats.HP.current = 100;
      await executeAttack(owner, hexes[1], magical);
      check(captureCombatState().flights.active.some(row => row.flight.attack.functionName === 'lancedejarret'),
        'The same magical spell launches a Jarret on the next successful cast');
      await wait(750);
      move(1); await wait(40);
      check(target.stats.HP.current === 100 + power && !effects().length, 'A successful magical Jarret still heals on pickup');
      move(2);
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
      check(effects().length === 0, 'Normal spectral Jarret gives no magical resistance even with a low roll at pickup');
      move(2);
      for (const role of ['Support', 'Attaquant']) {
        for (const critical of [false, true]) {
          const random = critical ? .5 : .9999;
          target.stats.HP.current = 100;
          await cast({ ...spectral, combatFunction: role, essences: ['red', 'yellow'] }, random);
          move(1); await wait(40);
          const stacks = effects();
          check(critical ? stacks.length === 1 && stacks[0].signature.resistance === 'physicalResistance'
            && stacks[0].signature.sign === (role === 'Support' ? 1 : -1) && stacks[0].amounts.join() === '5'
            : stacks.length === 0, 'Kinetic resistance only on critical pickup, ' + role + ', critical=' + critical);
          move(2); clearAttackNatureEffects(target);
          target.stats.HP.current = 100;
          await cast({ ...spectral, combatFunction: role, essences: ['red', 'blue', 'yellow'] }, random);
          const groundPower = captureCombatState().ground.records[0].power;
          move(1); await wait(40);
          const extra = critical ? (role === 'Support' ? 9 : -9) : 0;
          check(target.stats.HP.current === 100 + groundPower + extra,
            'Prismatic pickup changes HP once only on critical, ' + role + ', critical=' + critical);
          move(2);
        }
      }
      await cast({ ...spectral, combatFunction: 'Attaquant' }, .9999);
      move(1); await wait(40);
      check(!effects().length, 'A normal offensive consumable applies no Dissolution');
      target.stats.HP.current = 352;
      move(2); clearAttackNatureEffects(target);
      await cast({ ...spectral, combatFunction: 'Attaquant' }, .5);
      move(1); await wait(40);
      check(effects()[0]?.signature.sign === -1 && effects()[0].amounts.length === 1, 'Offensive spell keeps its malus even for a heal');
      move(2); clearAttackNatureEffects(target);
      await cast({ ...spectral, summonCritical: { isCritical: false, bonus: 0 } }, .01);
      move(1); await wait(40);
      check(captureCombatState().ground.poisons.find(row => row.entity === target.id)?.record.power === 84
        && !effects().length, 'Rotten noncritical Jarret poisons without granting resistance');
      move(2);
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
      check(child?.stats.physicalDamage === 13 && child.stats.HP.max === 13 && !child.stats.magicalDamage && child.level.current === 1
        && !child.stats.criticalChance && child.summonOrigin.critical.bonus === 100, 'No copied caster stats or corpse mitigation');
      check(child.summonLifetime === 'map-session' && child.summonExpiresAt == null, 'Profanation stays untimed');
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
        [profane, 'entité', 'Vitesse de préparation +33,33 %'],
        [{ ...profane, combatFunction: 'Support', essences: ['red'] }, 'entité', 'Puissance physique +33,33 %'],
        [{ ...profane, essences: ['yellow'] }, 'entité', 'Puissance Perçante +33,33 %'],
        [{ ...profane, essences: ['red', 'blue'] }, 'entité', 'une troisième parmi les restantes'],
        [{ ...profane, essences: ['red', 'yellow'] }, 'entité', 'une troisième parmi les restantes'],
        [{ ...profane, essences: ['blue', 'yellow'] }, 'entité', 'une troisième parmi les restantes'],
        [{ ...profane, essences: ['red', 'blue', 'yellow'] }, 'entité', 'au hasard par couleur'],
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
        const stats = changedStat ? [changedStat] : nature.colors.flatMap(color => Object.keys(profiles[color]))
          .map(key => key === 'attackPreparationReduc' ? 'preparationTime' : key);
        if (!changedStat) check(helper.includes('limitée, elle augmente de 100 %') && helper.includes('33,33 %')
          && contextHost.querySelectorAll('.attack-critical-panel .summon-critical-boosts').length === nature.colors.length,
          'Helper distinguishes the full lifetime bonus from the three stat shares');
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
          check(signatureHelp?.includes('Uniquement en cas de critique') && helper.includes('Uniquement en cas de critique')
            && signatureHelp.includes(changedStat === 'HP' ? 'une seule fois' : 'une seule charge')
            && signatureHelp.includes('picto-stat ' + changedStat), 'Consumable signature shows one application of ' + changedStat);
          if (spell.combatFunction === 'Support') check(helper.includes('Même foireux'), 'The rotten Jarret keeps its support role');
        }
      }
      const inert = createAttackDescriptionContent({ ...profane, essences: [] }, owner, { compact: true });
      const inertHelp = inert.querySelector('[data-summon-kind="entity"]').dataset.helperText;
      check(inertHelp.includes('aucun bonus critique') && !/criticalHit|summon-critical-stat/.test(inertHelp), 'Compact inert entity helper has no critical or boost icons');
      const magicHelp = createAttackDescriptionContent(magical, owner).querySelector('.attack-nature').dataset.helperText;
      const overloadHelp = calculateStatsDisplay('brokenSpell', { ...owner, currentAttack: magical }, 0).helpContent;
      check(magicHelp.includes('Aucun Jarret') && overloadHelp.includes('Seul le lanceur reçoit')
        && overloadHelp.includes('Aucun consommable'), 'Magic Jarret and overload helpers describe the heal without a summon');
      setEntityAttackDefinitions(owner, ['venin'], attackDetails);
      const venomMenu = document.createElement('section');
      createAttackSubmenu(owner, attackDetails, { contextHost: venomMenu });
      check(!venomMenu.querySelector('.attack-critical-panel')
        && createAttackDescriptionContent(owner.attackDetails[0], owner).querySelector('.attack-nature')
          .dataset.helperText.includes('ne peuvent pas critiquer'), 'Venin never advertises a magical critical');

      setEntityAttackDefinitions(owner, ['resurrection'], attackDetails);
      const resurrection = owner.attackDetails[0];
      const rezCard = createAttackDescriptionContent(resurrection, owner);
      const rezMenu = document.createElement('section');
      createAttackSubmenu(owner, attackDetails, { contextHost: rezMenu });
      const rezPanel = rezMenu.querySelector('.attack-critical-panel');
      check(!rezCard.querySelector('[data-summon-kind]') && rezCard.querySelector('.attack-nature')
        .dataset.helperText.includes('PV maximum'), 'Resurrection has a capped HP rule and no summon details');
      check(rezPanel?.querySelector('.criticalHit.magicalDamage') && rezPanel.textContent.includes('+100 % de PV')
        && !rezPanel.textContent.includes('adjacents'), 'Resurrection shows only the HP critical bonus');
      for (const [spell, sign, effect] of [[profane, 'Le lanceur subit', 'Le cadavre reste disponible'],
        [resurrection, 'Seul le lanceur reçoit', 'L’allié reste mort']]) {
        for (const stat of ['brokenSpell', 'rangeAttackMagical']) {
          const help = calculateStatsDisplay(stat, { ...owner, currentAttack: spell }, 0).helpContent;
          check(help.includes(sign) && help.includes(effect) && !help.includes('undefined'),
            spell.displayName + ' explains the overload return and corpse in ' + stat);
        }
      }

      Math.random = original;
      const ally = await spawn(5, 'A', { HP: 100, criticalResistance: 50 });
      for (const [amount, random, hp, points] of [[21, .9999, 21, 1], [21, .5, 42, 2], [80, .5, 100, 2]]) {
        ally.stats.HP.current = 0;
        ally.isDEAD = true;
        Math.random = () => random;
        const before = getAttackMastery(owner.attackDetails[0]).points;
        const shot = createAttackFlight(owner, ally, owner.attackDetails[0], { magical: amount });
        check(await resolveAttackImpact(shot) === 'hit' && !ally.isDEAD && ally.stats.HP.current === hp
          && ally.stats.HP.max === 100, 'Resurrection restores ' + hp + ' HP at impact');
        check(getAttackMastery(owner.attackDetails[0]).points - before === points && !getActiveEffectStates(ally).length,
          'Resurrection mastery counts one impact and its critical without a regeneration tick');
        check(Boolean(document.querySelector('#PopDow_' + ally.id + ' .healing-feedback-line .criticalHit.magicalDamage'))
          === (points === 2), 'Resurrection critical icon matches the roll');
        check(await resolveAttackImpact(shot) === 'miss' && getAttackMastery(owner.attackDetails[0]).points === before + points,
          'A living target cannot pay out a second resurrection critical');
      }

      // Successive spawns need distinct IDs. The critical roll is already set.
      Math.random = original;
      const spawnTimed = async (index, duration, critical, essences = ['red']) => {
        const result = await summonEntite(hexes[index], template, owner, null, duration, {
          ...profane, essences, summonCritical: { isCritical: critical, bonus: critical ? 50 : 0 },
        });
        return entites.find(e => e.id === result.summonId);
      };
      const timed = await spawnTimed(1, 10000, true);
      const baseline = await spawnTimed(4, 10000, false);
      const remaining = timed.summonExpiresAt - clockNow();
      check(remaining <= 15000 && remaining > 14000 && baseline.summonExpiresAt - clockNow() <= 10000
        && baseline.summonExpiresAt - clockNow() > 9000, '10 s becomes 15 s only for a critical entity');
      freezeCombatClock(timed.summonExpiresAt - 250);
      const deadline = timed.summonExpiresAt;
      const saved = JSON.parse(JSON.stringify(timed));
      restoreCombatClock(clockNow());
      Object.assign(timed, saved);
      recomputeEntityStats(timed);
      await restoreCombatState({ ground: { records: [], poisons: [] } }, { entities: [timed, baseline, child] });
      await wait(300);
      check(timed.summonExpiresAt === deadline && deadline - clockNow() === 250 && !timed.isDEAD,
        'Pause and restoration preserve the remaining lifetime without applying a second critical bonus');
      resumeCombatClock();
      await wait(450);
      check(timed.isDEAD && baseline.isDEAD && !child.isDEAD, 'Only the timed entities expire after resume');
      const permanent = await spawnTimed(1, Infinity, true);
      const inertTimed = await spawnTimed(4, 10000, true, []);
      check(permanent.summonExpiresAt == null && permanent.stats.physicalDamage === 117,
        'Infinite duration stays infinite with the same stat bonus');
      check(inertTimed.summonExpiresAt - clockNow() <= 10000 && !inertTimed.summonOrigin.critical,
        'An inert summon never extends its lifetime');

      // Exercise preparation and the actual overload roll before any flight or critical decision.
      const caster = await spawn(6, 'A', { intelligence: 1, magicalDamage: 99, criticalChance: 99,
        criticalDamage: 50, bloodThirsty: 50, bullsEye: 99 });
      const enemy = await spawn(7, 'B', {});
      for (const [key, dead, support] of [['resurrection', ally, true], ['profanation', enemy, false]]) {
        const spell = { ...catalog(key), essences: ['blue'], preparationTime: 20, executionTime: 400, recoveryTime: 20 };
        const count = () => getEntityCombatDetails(caster).procs.brokenSpell || 0;
        const before = count();
        const summons = () => entites.filter(e => e.summonOrigin?.sourceCorpseId === dead.id);
        const successes = () => (support ? caster.totalResurrects : caster.totalProfanations) || 0;
        const previous = successes();
        dead.isDEAD = true;
        dead.stats.HP.current = 0;
        caster.stats.HP.current = 100;
        Math.random = () => .001;
        await executeAttack(caster, dead, spell);
        const power = calculateAttackDamagePreview(caster, spell).totalDamage;
        const amount = Math.round(power * calculateBrokenSpellDamage(caster) / 100);
        check(count() === before + 1 && amount > 0 && caster.stats.HP.current === 100 + (support ? amount : -amount),
          key + ' overload returns only the reduced amount to the caster without a critical or life steal');
        check(dead.isDEAD && dead.stats.HP.current === 0 && !dead.corpseConsumed && !dead.runtimeProfanation
          && entites.includes(dead) && successes() === previous && summons().length === 0,
          key + ' overload leaves the same corpse available without a resurrection or summon');
        check(!captureCombatState().flights.active.length && !caster.projectiles.some(p => p.status === 'in-flight')
          && !document.querySelector('#PopDow_' + caster.id + ' .criticalHit'), key + ' overload launches no projectile or critical buff');
        Math.random = () => .9999;
        await executeAttack(caster, dead, spell);
        const active = captureCombatState().flights.active.find(r => r.flight.attack.functionName === key);
        check(active && !dead.corpseConsumed && dead.isDEAD, key + ' can launch at that corpse on the next cast');
        const projectile = caster.projectiles.find(p => p.id === active.flight.id);
        for (let i = 0; i < 80 && projectile?.status === 'in-flight'; i++) await wait(50);
        check(projectile?.status === 'hit' && count() === before + 1 && successes() === previous + 1,
          key + ' finishes the projectile as a hit with exactly one successful cast');
        check(support ? !dead.isDEAD && dead.stats.HP.current === power
          : dead.corpseConsumed && summons().length === 1 && summons()[0].side === caster.side,
          key + ' applies its original effect once at impact');
      }
    } finally { Math.random = original; }
    return results;
  });
  assert.deepEqual(lostTargets, [], 'Profanation must finish its own projectile when it removes the corpse');
  assert.deepEqual(errors, []);
  const lost = await fixture.open();
  const warnings = [];
  lost.page.on('console', message => { if (message.text().includes('Cible perdue')) warnings.push(message.text()); });
  const status = await lost.page.evaluate(async () => {
    const id = window.launchShot({ duration: 700, nature: 'magicalDamage' });
    document.getElementById('sbire_998002').remove();
    return window.shots.find(shot => shot.id === id).done;
  });
  assert.equal(status, 'removed');
  assert.equal(warnings.length, 1, 'Real target loss still stops the projectile and reports once');
  assert.deepEqual(lost.errors, []);
  console.log(checks.join('\n'), '\nPASS', checks.length, 'summon critical checks');
} finally { await fixture.close(); }
