import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { dismissStarterForFixture } from './browser-test-fixture.mjs';
import { createProjectileFixture } from './projectile-test-fixture.mjs';

const output = process.env.VERIFY_OUTPUT || 'outputs/attack-attributes';
const { gameVersion } = JSON.parse(await readFile('package.json', 'utf8'));
const fixture = await createProjectileFixture(output);
try {
  for (const mobile of [false, true]) {
    const viewport = mobile ? { width: 390, height: 844 } : { width: 1440, height: 900 };
    const { page, context, errors } = await fixture.open({ viewport, isMobile: mobile, hasTouch: mobile, reducedMotion: 'reduce' });
    await page.reload();
    await dismissStarterForFixture(page);
    await page.waitForFunction(v => document.querySelector('#game-version')?.textContent.includes(v), gameVersion);
    assert.ok(await page.locator('#game-version').isVisible());
    const selectors = ['.attack-role-value', '.attack-target-value', '.attack-range', '.attack-nature'];
    await page.evaluate(async selectors => {
      const E = await import('/js/entities/runtime.js');
      const A = await import('/js/ui/attackSummary.js');
      const H = await import('/js/ui/statistics/helpers.js');
      const S = await import('/js/combat/statCalculations.js');
      const { attackDetails } = await import('/js/data/attackList.js');
      const owner = structuredClone(E.entitesNestUp.find(e => e.sprite && e.type === 'sbire' && !e.adminOnly));
      Object.assign(owner, { id: 987222, side: 'A', attacks: ['boulassefeu'], stuff: {},
        baseStats: { HP: 500, physicalDamage: 100, magicalDamage: 100, strength: 30, intelligence: 20, agility: 30, criticalDamage: 50 } });
      E.recomputeEntityStats(owner, { equippedItems: [], persistEquipment: false, skipReverseArchetype: true });
      E.entites.splice(0, E.entites.length, owner);
      window.levelRunning = 'worldmap';
      const host = document.createElement('main');
      host.id = 'attributes-audit';
      host.className = 'codex-entity-scan';
      host.style.cssText = 'position:fixed;inset:30px;background:#141211;padding:30px;display:block;overflow:auto';
      document.getElementById('game-shell').append(host);
      H.bindHelperEntity(host, owner);
      const spell = (key, colors, extra) => ({ ...structuredClone(attackDetails.find(a => a.functionName === key)),
        essenceSlots: colors.map(color => ({ color, active: true })), ...extra });
      const see = attack => {
        const card = A.createAttackDescriptionContent(attack, owner);
        host.replaceChildren(card);
        return card;
      };
      const expect = (condition, message) => { if (!condition) throw Error(message); };
      const pct = value => value.toLocaleString('fr-FR', { maximumFractionDigits: 2 }) + ' %';
      const describe = card => selectors.map(selector => {
        const element = card.querySelector(selector);
        const box = document.createElement('div');
        box.innerHTML = element.dataset.helperText;
        const text = box.textContent;
        expect(box.querySelector('.attack-help-title') && !/NaN|undefined|Infinity|\[object /.test(text), selector + ' ' + text);
        const [plus, minus] = ['.attack-help-benefits', '.attack-help-limits'].map(key => box.querySelector(key));
        if (plus && minus) expect(plus.compareDocumentPosition(minus) & Node.DOCUMENT_POSITION_FOLLOWING, text);
        return text;
      });
      const red = 'red', blue = 'blue', yellow = 'yellow';
      const shell = see(spell('carapace', [red]));
      const [supportHelp, selfHelp, personalHelp] = describe(shell);
      expect(supportHelp.includes('Support') && selfHelp.includes('Seul le lanceur') && personalHelp.includes('Personnelle')
        && personalHelp.includes('immédiate') && personalHelp.includes('Contrecoup thaumaturgique')
        && personalHelp.includes('20 %') && shell.querySelector('.attack-range').textContent.includes('Corps à corps'),
        supportHelp + selfHelp + personalHelp);
      const icon = shell.querySelector('.attack-target-picto.domain-self');
      expect(icon?.offsetWidth && icon.offsetHeight && getComputedStyle(icon).backgroundImage.includes('picto-targeted-self.svg'),
        'Personal target has its own visible double chevron');
      const grant = shell.querySelector('[data-effect-name="armorGrant"][data-effect-target="self"]');
      expect(grant?.textContent.includes('60 points d’armure') && grant.querySelector('.picto-stat.physicalDamage'),
        'Carapace shows armor scaled from 100 physical power with its stat icon: ' + grant?.textContent);
      for (const color of [red, blue]) {
        const shot = see(spell('carapace', [color], { attackRange: ['range'] }));
        const [, target, range] = describe(shot);
        expect(shot.querySelector('.attack-range').textContent.includes('À distance') && target.includes('Seul le lanceur')
          && range.includes('mi-parcours') && !range.includes('Contrecoup thaumaturgique')
          && range.includes(color === red ? 'sans affecter son remplaçant' : 'suit le lanceur'), target + range);
      }
      const { createAttackSubmenu } = await import('/js/ui/attacks.js');
      const { setEntityAttackDefinitions } = await import('/js/combat/attackResolution.js');
      for (const range of ['melee', 'range']) {
        const caster = { ...owner, id: 987223, attacks: [], attackDetails: [], currentAttack: null };
        const [attack] = setEntityAttackDefinitions(caster, [spell('carapace', [red], { attackRange: [range] })], attackDetails);
        const contextHost = document.createElement('div');
        const menu = createAttackSubmenu(caster, [attack], { contextHost, compact: false });
        host.replaceChildren(menu, contextHost);
        const modifiers = contextHost.querySelector('[data-attack-property-group="modifiers"]');
        const immediate = modifiers?.querySelector('[data-stat="selfImmediate"]');
        const exhaustion = modifiers?.querySelector('[data-stat="selfExhaustion"]');
        if (range === 'melee') {
          expect(immediate?.textContent.includes('Portée immédiate') && immediate.textContent.includes('0 s')
            && immediate.dataset.helperText.includes('préparation') && !modifiers.querySelector('[data-stat="executionMelee"]')
            && exhaustion?.textContent.includes('Contrecoup thaumaturgique') && exhaustion.textContent.includes('+20 %')
            && exhaustion.dataset.helperText.includes('réductions'), 'Self modifiers missing: ' + contextHost.textContent);
          for (const [row, file] of [[immediate, 'picto-self-immediate.svg'], [exhaustion, 'picto-thaumaturgic-backlash.svg']]) {
            const icon = row.querySelector('.stat-picto-valeur > .picto-stat');
            const url = getComputedStyle(icon).backgroundImage.match(/^url\("(.+)"\)$/)?.[1];
            expect(icon.offsetWidth && icon.offsetHeight && url?.endsWith('/media/assets/ui/' + file), 'Missing modifier icon ' + file);
            const image = new Image();
            image.src = url;
            await image.decode();
          }
        } else expect(!immediate && !exhaustion, 'No melee modifiers on a self projectile');
        menu._dispose();
      }
      const smash = see(spell('frappe-fracassante', [red]));
      expect(smash.textContent.includes('Suspend les actions pendant 3.5 s') && smash.textContent.includes('Bloque les déplacements pendant 3.5 s'),
        'Both control descriptions account for 30 strength: ' + smash.textContent);
      for (const support of [false, true]) {
        const make = colors => spell('boulassefeu', colors, { combatFunction: support ? 'Support' : 'Attaquant',
          attackTarget: [support ? 'ally' : 'enemy'], ratio: { physicalDamage: 0.5, magicalDamage: 0.5 } });
        const card = see(make([red]));
        for (const colors of [[red], [blue], Array(10).fill(blue), [yellow], Array(10).fill(yellow), [blue, red, red],
          [red, yellow], [blue, blue, yellow], [blue, blue, yellow, yellow], [], ...[1, 2, 3].map(n =>
            [...Array(n).fill(red), ...Array(n).fill(blue), ...Array(10 - 2 * n).fill(yellow)])]) {
          const attack = make(colors);
          attack.essenceSlots.push({ color: red, active: false });
          A.renderAttackEffects(card.querySelector('.attack-effects-list'), attack, owner);
          const [role, target, range, nature] = describe(card);
          const view = S.createAttackStatView(owner, attack);
          const { details: { nature: rules }, flags } = S.calculateAttackDamagePreview(view, attack);
          const distance = S.getRangePenaltyDetails(view, attack);
          const natureContent = document.createElement('div');
          natureContent.innerHTML = card.querySelector('.attack-nature').dataset.helperText;
          expect(natureContent.querySelector('.criticalHit.' + rules.stat) && nature.includes('+' + pct(S.calculateCritDamageBonus(view))), nature);
          expect(natureContent.querySelector('.attack-help').classList.contains('support-properties') === support, nature);
          expect(range.includes('Temps de vol de ' + (distance.executionMs / 1000).toLocaleString('fr-FR', { maximumFractionDigits: 2 }) + ' s'), range);
          expect(card.querySelector('.attack-nature').textContent.trim() === rules.label && nature.includes(rules.label), nature);
          const distribution = card.querySelector('.attack-nature-distribution');
          expect(Boolean(distribution) === (!support && rules.colors.length > 1), nature);
          if (distribution) expect(distribution.textContent.split(' : ')[1].slice(0, -1).split(' / ').every(s => nature.includes(s)), nature);
          expect(target.includes(support ? 'allié' : 'ennemi') && role.includes(support ? 'Support' : 'Attaque'), role + target);
          if (distance.penalty) expect(range.includes('−' + pct(distance.penalty)), range);
          if (rules.key === 'red') expect(range.includes('Projectile puissant') && range.includes('persiste'), range);
          if (rules.key === 'blue') {
            expect(range.includes('se dissipe') && nature.includes(pct(S.calculateBrokenSpellChance(view))), range + nature);
            expect(nature.includes(support ? 'Seul le lanceur reçoit' : 'Le lanceur subit'), nature);
          } else expect(!range.includes('Surcharge'), range);
          if (flags.isTranspiercing) {
            expect(nature.includes(pct(rules.agilityDamageRatio * 100)), nature);
            expect(support ? !nature.includes('Perforation') : nature.includes(pct(flags.armorBypassPercent)), nature);
          }
          if (rules.key === 'hybrid') expect(nature.includes('50 % physique') && nature.includes('Résonance'), nature);
          if (rules.key === 'prism') expect(range.includes(pct(distance.rangeImmunity * 100))
            && nature.includes(support ? 'Effusion' : 'Décharge'), range + nature);
          if (rules.signature?.resistance) expect(nature.includes((support ? '+' : '−') + rules.signature.amount), nature);
          if (rules.key === 'none') expect(nature.includes('Ratios réduits') && !range.includes('Projectile puissant'), nature);
        }
      }
      for (const [key, index, fragment] of [['venin', 3, 'ne peuvent pas critiquer'], ['resurrection', 1, 'cadavres alliés'],
        ['profanation', 3, 'Le cadavre reste disponible'], ['lancedejarret', 3, 'Aucun Jarret'], ['autoAttack', 2, 'Corps à corps']]) {
        const text = describe(see(spell(key, [blue])))[index];
        expect(text.includes(fragment), text);
      }
      see(spell('boulassefeu', [blue, blue, yellow])).style.maxWidth = '500px';
      await document.fonts.ready;
    }, selectors);
    const tooltip = page.locator('.stat-hover:not([data-helper-closing])');
    for (const selector of selectors) {
      const source = page.locator('#attributes-audit ' + selector);
      const icon = source.locator('.attack-attribute-picto, .picto-stat');
      if (mobile) await icon.tap({ timeout: 3500 });
      else await icon.click({ timeout: 3500 });
      await tooltip.locator('.attack-help').waitFor({ state: 'visible', timeout: 3500 });
      const result = await tooltip.evaluate(async node => {
        const { overlayRect, overlayBounds } = await import('/js/ui/viewport.js');
        const rect = overlayRect(node, node), bounds = overlayBounds(node);
        const body = node.querySelector('.stat-hover-body');
        const icons = Array.from(node.querySelectorAll('.attack-help .picto-stat, .attack-help .attack-attribute-picto'));
        const color = key => getComputedStyle(node.querySelector('.attack-help-' + key + ' .attack-help-line')).color;
        return { text: node.textContent, colors: node.querySelector('.attack-help-limits') && [color('benefits'), color('limits')],
          pictos: icons.length > 0 && icons.every(i => i.offsetWidth && i.offsetHeight && getComputedStyle(i).backgroundImage !== 'none'),
          fits: body.scrollWidth <= body.clientWidth + 2 && rect.left >= bounds.left - 1 && rect.right <= bounds.right + 1
            && rect.top >= bounds.top - 1 && rect.bottom <= bounds.bottom + 1 };
      });
      await tooltip.screenshot({ path: resolve(output, selector.slice(1) + '-' + viewport.width + '.png') });
      assert.ok(result.pictos && result.fits, JSON.stringify(result));
      if (result.colors) assert.deepEqual(result.colors, ['rgb(131, 217, 139)', 'rgb(242, 121, 121)']);
      if (selector === '.attack-nature') {
        await page.evaluate(async () => {
          const { entites } = await import('/js/entities/runtime.js');
          const { setEntityAttackDefinitions } = await import('/js/combat/attackResolution.js');
          const { attackDetails } = await import('/js/data/attackList.js');
          const owner = entites.find(e => e.id === 987222);
          setEntityAttackDefinitions(owner, ['boulassefeu'], attackDetails);
          window.dispatchEvent(new CustomEvent('attackEssenceSocketUpdated', { detail: { entite: owner } }));
        });
        await tooltip.locator('.attack-help-title .magicalDamage').first().waitFor({ state: 'visible', timeout: 3000 });
        assert.match(await tooltip.textContent(), /Surcharge/);
        assert.doesNotMatch(await tooltip.textContent(), /Dissolution/);
        assert.equal(await tooltip.getAttribute('data-helper-key'), await source.getAttribute('data-helper-key'));
      }
      await page.evaluate(async () => (await import('/js/ui/statistics/helpers.js')).closeOpenHelpers());
    }
    assert.deepEqual(errors, []);
    console.log(viewport.width, gameVersion, 'four helpers, 8 natures, both roles, essence refresh, summons and resurrection');
    await context.close();
  }
} finally { await fixture.close(); }
