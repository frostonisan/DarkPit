import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile, mkdir } from 'node:fs/promises';
import { resolve, extname, relative, sep } from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_PATH || 'playwright');
const root = resolve('docs');
const gameVersion = JSON.parse(await readFile('package.json', 'utf8')).gameVersion;
const mime = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.gif': 'image/gif' };
const server = createServer(async (req, res) => {
  let path = resolve(root, '.' + decodeURIComponent(new URL(req.url, 'http://localhost').pathname));
  const rel = relative(root, path);
  if (rel === '..' || rel.startsWith('..' + sep)) { res.writeHead(403).end(); return; }
  if (path === root) path = resolve(root, 'index.html');
  try { res.setHeader('Content-Type', mime[extname(path)] || 'application/octet-stream'); res.end(await readFile(path)); }
  catch { res.writeHead(404).end(); }
});
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
const browser = await chromium.launch({ channel: 'msedge', headless: true });
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(`http://127.0.0.1:${server.address().port}/`, { waitUntil: 'load' });
  await page.waitForFunction(version => document.querySelector('#game-version')?.textContent.includes(version), gameVersion);
  await page.locator('#game-windows .Game-UI').waitFor({ state: 'attached' });
  await page.evaluate(() => document.querySelectorAll('.entitylootContainer, #black-overlay').forEach(node => node.remove()));
  const reports = await page.evaluate(async () => {
    const ui = await import("/js/ui/codex/index.js"), _ui = await import("/js/ui/attacks.js"), _ui2 = await import("/js/ui/inventory.js");
    const { attackDetails } = await import('/js/data/attackList.js');
    const { entitesNestUp, entites, recomputeEntityStats } = await import("/js/entities/runtime.js");
    const { getAttackNatureRules, readAttackDefinitionsForEntity, isAttackSublime } = await import("/js/combat/attackResolution.js");
    const { closeOpenHelpers } = await import('/js/ui/statistics/helpers.js');
    const check = (ok, label) => { if (!ok) throw Error(label); reports.push(label); };
    const reports = [];
    const entity = structuredClone(entitesNestUp.find(e => e.name === 'Grouille-Doigt TEST 2A support'));
    entity.side = 'A'; entity.role = 'mage';
    entites.length = 0;
    entites.push(entity);
    localStorage.setItem('selectedArmyA', JSON.stringify([entity]));
    window.selectedArmyA = [entity];
    const host = document.querySelector('#game-windows .Game-UI');
    host.style.cssText = 'position:fixed;inset:0;z-index:2000000;display:block;background:#191414;';
    host.replaceChildren();
    const menu = document.createElement('div');
    menu.className = 'menu-map-container'; host.append(menu);
    let codex = ui.createCodexEntityScan(entity, menu, `codex-entity_${entity.id}`);
    const attackTab = codex.querySelector('.codex-attacks').parentElement;
    const nextFrame = () => new Promise(resolve => requestAnimationFrame(resolve));
    check([...codex.querySelectorAll('.codex-inner-menu')].map(node => node.textContent).join('|') === 'Profil|Attaques|Stats|Soul|Informations|Objets', 'Attack tab appears immediately after Profile, with Objets appended');

    codex.querySelector('.codex-profil').parentElement.click();
    const titlePortrait = codex.querySelector('.codex-profile-heading .codex-profile-title-portrait');
    check(titlePortrait?.querySelector('.portrait-cadre.sbire')
      && titlePortrait.querySelector('img')?.getAttribute('src').endsWith(entity.portrait.replace(/^\.\//, '')),
      'Profile heading includes the selected entity portrait in the existing minion frame');
    const profileEntityView = codex.querySelector(':scope > .codex-colomn-1 .codex-entity-view');
    let profileOverview = codex.querySelector('.section-content.profil .attack-readonly-overview');
    check(profileOverview?.querySelectorAll('.attack-details').length === 2
      && profileOverview.querySelectorAll('.attack-description-wrapper').length === 2
      && profileOverview.querySelectorAll('.attack-type-container').length === 2
      && profileOverview.querySelectorAll('.attack-range').length === 2
      && profileOverview.querySelectorAll('.timers-detail').length === 8
      && !profileOverview.querySelector('.attack-mastery-gauge, .attack-umbra-panel, .attack-submenu-infos, .attack-enabled-control, .attack-priority-field, .attack-active-spark'),
      'Profile retains the complete historical attack description and timings without editing controls');
    const profileTargetKey = profileOverview.querySelector('.attack-details').dataset.attackKey;
    profileOverview.querySelector('.codex-attack-detail-link').click();
    check(codex.classList.contains('section-attaques')
      && codex.querySelector('.section-content.attaques .attack-details').dataset.attackKey === profileTargetKey,
      'Profile Detail opens the matching attack in the dedicated tab');
    check(codex.querySelector(':scope > .codex-colomn-1 .codex-entity-view') === profileEntityView,
      'Profile portrait, equipment and resources remain mounted when opening Attacks');
    codex.querySelector('.codex-profil').parentElement.click();
    profileOverview = codex.querySelector('.section-content.profil .attack-readonly-overview');
    const profileSocket = profileOverview.querySelector('.attack-essence-socket');
    profileSocket.click();
    await nextFrame(); await nextFrame();
    check(codex.classList.contains('section-attaques') && document.querySelector('.attack-essence-popup'),
      'Profile essence opens its socket only after navigating to the dedicated attack tab');
    const popup = document.querySelector('.attack-essence-popup');
    check(popup.parentElement.matches('#game-shell > .Game-helper')
      && popup.previousElementSibling.classList.contains('attack-essence-popup-backdrop')
      && popup.querySelector('.attack-essence-popup-owner')?.textContent.includes(entity.name)
      && popup.querySelector('.attack-essence-popup-attack')?.textContent.includes(profileTargetKey === 'soin' ? 'Soin' : 'Résurrection')
      && getComputedStyle(popup).backgroundColor === 'rgba(8, 9, 15, 0.97)'
      && getComputedStyle(popup.previousElementSibling).backgroundColor === 'rgba(0, 0, 0, 0.38)',
      'Socket popup lives in Game-helper with its owner, attack and dimmed backdrop');
    document.querySelector('.attack-essence-popup-close').click();
    check(!document.querySelector('.attack-essence-popup-backdrop'), 'Closing the socket popup removes its backdrop');

    codex.querySelector('.codex-stat').parentElement.click();
    check(codex.querySelector(':scope > .codex-colomn-1 .codex-entity-view')
      && !codex.querySelector(':scope > .codex-colomn-1 .codex-colomn-5'), 'Stats retains the shared profile rail');
    check([...codex.querySelectorAll('.codex-stats-tabs > [data-mode]')].map(tab => tab.dataset.mode).join('|') === 'umbra|stat',
      'Stats puts Umbras before Statistics');
    check(codex.querySelector('.codex-stats-tabs > [data-mode="umbra"]').getAttribute('aria-pressed') === 'true',
      'Stats opens on Umbras by default');
    check(!codex.querySelector('.codex-stats-details, .codex-stats-detail-panel, .codex-substat-tab--details'),
      'The removed Details view is not built or hidden in the page');

    attackTab.click();
    check(codex.classList.contains('section-attaques') && !codex.classList.contains('section-stats'), 'New section clears previous section state');
    check(!codex.querySelector('.codex-colomn-3').classList.contains('stat'), 'Stats display modes do not leak into Attacks');
    const surface = codex.querySelector('.section-content.attaques');
    const supportCritical = codex.querySelector('.codex-attack-context .attack-critical-panel');
    check(Boolean(supportCritical) === Boolean(surface.querySelector('[data-attack-property-group="criticals"]')),
      'Support critical panel and heading share eligibility');
    check(surface.querySelectorAll('.attack-browser-thumb').length === 2, 'All owned attacks are listed');
    surface.querySelector('.attack-browser-thumb[data-attack-key="resurrection"] img.attack-image').click();
    check(surface.querySelector('.attack-details').dataset.attackKey === 'resurrection', 'Thumbnail opens the chosen attack');
    const rezDescription = surface.querySelector('.attack-details .attack-description');
    check(rezDescription.textContent.includes('19 PV') && !rezDescription.textContent.includes('{'),
      'Resurrection displays 10 base HP plus half the effective magical power');
    const attackAttributes = [...surface.querySelectorAll('.attack-details .attack-text-container > .attack-attribute-row')];
    check(attackAttributes.map(row => row.querySelector('.attack-info-type')?.textContent.trim()).join('|')
      === 'Rôle :|Cible :|Portée :|Nature :'
      && attackAttributes.map(row => row.textContent.replace(/\s+/g, ' ').trim()).join('|')
        .includes('Rôle : Support|Cible : Cadavre|Portée : À distance|Nature : Magique'),
    'Attack description separates role, target, range and nature in the expected order');
    const attributeHelperHosts = [
      attackAttributes[0]?.querySelector('.attack-role-value'),
      attackAttributes[1]?.querySelector('.attack-target-value'),
      attackAttributes[2]?.querySelector('.attack-range'),
      attackAttributes[3]?.querySelector('.attack-nature'),
    ];
    const attributeHelperTexts = attributeHelperHosts.map(node => node?.dataset.helperText || '');
    check(attributeHelperHosts.every(node => node?.dataset.hover === 'true')
      && attributeHelperTexts[0].includes('effet bénéfique')
      && attributeHelperTexts[1].includes('cible les cadavres')
      && attributeHelperTexts[2].includes('Projectile guidé')
      && !attributeHelperTexts[2].includes('Cinétique')
      && !attributeHelperTexts[2].includes('Prismatique')
      && attributeHelperTexts[3].includes('PV restaurés'),
    'Role, target, range and nature expose helpers conditioned to the selected attack');
    // Click opens immediately; hovering pictograms now uses the shared delay.
    closeOpenHelpers();
    const rangeIcon = attributeHelperHosts[2].querySelector('.picto-stat');
    rangeIcon.click();
    await nextFrame();
    check(document.querySelector('.Game-helper .stat-hover-body')?.textContent.includes('Projectile guidé')
      && !document.querySelector('.Game-helper .stat-hover-body')?.textContent.includes('Cinétique'),
    'Clicking the range pictogram renders its conditional helper instead of the generic nature catalogue');
    closeOpenHelpers();

    const spectralDescription = _ui.createAttackDescriptionContent({
      entityAttackId: 'spectral-helper-test', functionName: 'spectral-helper-test', displayName: 'Spectrale test',
      combatFunction: 'Attaquant', attackTarget: ['enemy'], deadTarget: ['no'], attackRange: ['range'],
      attacknature: ['magicalDamage', 'piercingDamage'],
    }, entity);
    const spectralRangeHelper = spectralDescription.querySelector('.attack-range')?.dataset.helperText || '';
    const spectralNatureHelper = spectralDescription.querySelector('.attack-nature')?.dataset.helperText || '';
    check(spectralRangeHelper.includes('partie perçante poursuit sa trajectoire')
      && !spectralRangeHelper.includes('partie physique')
      && !spectralRangeHelper.includes('Prismatique')
      && spectralNatureHelper.includes('Spectrale')
      && spectralNatureHelper.includes('magique')
      && spectralNatureHelper.includes('perçant')
      && spectralNatureHelper.includes('Dissolution 1'),
    'Spectrale helpers describe only spectral transport, intake and signature');

    const kineticDescription = _ui.createAttackDescriptionContent({
      entityAttackId: 'kinetic-helper-test', functionName: 'kinetic-helper-test', displayName: 'Cinétique test',
      combatFunction: 'Attaquant', attackTarget: ['enemy'], deadTarget: ['no'], attackRange: ['range'],
      attacknature: ['physicalDamage', 'piercingDamage'],
    }, entity);
    const kineticRangeHelper = kineticDescription.querySelector('.attack-range')?.dataset.helperText || '';
    const kineticNatureHelper = kineticDescription.querySelector('.attack-nature')?.dataset.helperText || '';
    check(kineticRangeHelper.includes('sans composante magique')
      && !kineticRangeHelper.includes('se dissipe')
      && kineticNatureHelper.includes('Cinétique')
      && kineticNatureHelper.includes('physique')
      && kineticNatureHelper.includes('perçant')
      && kineticNatureHelper.includes('Rupture 1'),
    'Cinétique helpers contain no magical behavior and expose the physical-piercing split');
    const attributePictos = [
      attackAttributes[0]?.querySelector('.attack-role-picto'),
      attackAttributes[1]?.querySelector('.attack-target-picto'),
      attackAttributes[2]?.querySelector('.picto-stat'),
      attackAttributes[3]?.querySelector('.picto-stat'),
    ];
    check(attributePictos.every(picto => picto && getComputedStyle(picto).backgroundImage !== 'none')
      && attributePictos.every(picto => picto.tagName !== 'IMG'),
    'Every attack attribute uses a CSS pictogram before its value');
    const detailTitle = surface.querySelector('.attack-details > .attack-heading .attack-loot-name');
    const attributeLabelColors = attackAttributes.map(row => getComputedStyle(row.querySelector('.attack-info-type')).color);
    check(attackAttributes.every(row => getComputedStyle(row.querySelector('.attack-info-type')).fontWeight === '400')
      && attributeLabelColors.every(color => color === 'rgb(232, 227, 216)')
      && getComputedStyle(surface.querySelector('.attack-details .attack-target-value')).color === getComputedStyle(detailTitle).color
      && getComputedStyle(surface.querySelector('.attack-details .attack-range-type')).color === getComputedStyle(detailTitle).color,
    'Attribute labels remain neutral while title and qualifications share the light nature tint');
    const renderedAttackDefinitions = readAttackDefinitionsForEntity(entity);
    check([...surface.querySelectorAll('.attack-details--codex, .attack-browser-thumb')].every(container => {
      const attack = renderedAttackDefinitions.find(candidate => candidate.attackKey === container.dataset.attackKey);
      const title = container.querySelector(container.matches('.attack-details--codex')
        ? '.attack-heading .attack-loot-name' : '.attack-loot-name');
      return title.textContent.includes('sublime') === isAttackSublime(attack);
    }), 'Detail and multi-attack titles share the current sublime classification');
    check([...surface.querySelectorAll('.attack-details--codex, .attack-browser-thumb')].every(container => {
        const attack = renderedAttackDefinitions.find(candidate => candidate.key === container.dataset.attackKey
          || candidate.attackKey === container.dataset.attackKey
          || candidate.id === container.dataset.attackKey);
        const image = container.querySelector('.attackElement-asset-spell');
        if (!image) return true;
        const expectedNature = getAttackNatureRules(attack).stat;
        return image.dataset.attackNature === expectedNature && image.classList.contains(expectedNature);
      })
      && [...surface.querySelectorAll('.attack-browser-thumb')].every(thumb => {
        const image = thumb.querySelector('.attackElement-asset-spell');
        return image.classList.contains('attack-nature-border') && getComputedStyle(image).borderTopColor !== 'rgb(208, 0, 0)';
      }),
    'Selected and thumbnail attack borders use their effective nature color');
    const necroTargetPicto = surface.querySelector('.attack-details .picto-target-attack-detail');
    check(necroTargetPicto?.classList.contains('Support')
      && necroTargetPicto.classList.contains('Necro')
      && necroTargetPicto.classList.contains('domain-necro'),
    'Codex target pictogram reuses the HUD combat function and domain classes');
    const targetLines = necroTargetPicto?.querySelector(':scope > .target-picto-hud.Support');
    check(targetLines && getComputedStyle(targetLines).backgroundImage.includes('picto-target-support.svg'),
      'Codex target pictogram reuses the matching HUD targeting lines');
    const targetPictoVariants = [
      ['Attaquant', 'domain-combattant', 'picto-targeted-entity-atk.svg'],
      ['Support', 'domain-combattant', 'picto-targeted-entity-sup.svg'],
      ['Attaquant', 'domain-invocateur', 'picto-targeted-hex-atk.svg'],
      ['Support', 'domain-invocateur', 'picto-targeted-hex-sup.svg'],
      ['Attaquant Necro', 'domain-necro', 'picto-targeted-necro-atk.svg'],
      ['Support Necro', 'domain-necro', 'picto-targeted-necro-sup.svg'],
    ];
    const targetPictoSamples = targetPictoVariants.map(([functionClasses, domainClass, asset]) => {
      const sample = document.createElement('div');
      sample.className = `picto-target-attack-detail ${functionClasses} ${domainClass}`;
      surface.append(sample);
      const matches = getComputedStyle(sample).backgroundImage.includes(asset);
      sample.remove();
      return matches;
    });
    check(targetPictoSamples.every(Boolean), 'All six Codex target pictogram variants resolve through CSS');
    const attackSide = surface.querySelector('.codex-attack-context');
    let sideInfos = attackSide?.querySelector('.attack-submenu-infos');
    let umbraBand = surface.querySelector('.attack-submenu-umbra');
    let umbras = umbraBand?.querySelector('.attack-umbra-panel');
    check(attackSide && codex.querySelector(':scope > .codex-colomn-1 .codex-profile-resources')
      && !codex.querySelector(':scope > .codex-colomn-1 .codex-attack-context'), 'Attack tab retains the profile column and moves effects below the attack');
    check(!attackSide.querySelector('.attack-nature-overview, .attack-umbra-panel')
      && sideInfos?.querySelector('.attack-property-eyebrow')?.textContent === 'Propriétés de l’attaque',
      'Effects contain the selected attack skills');
    check(umbras.dataset.contributionView === 'effects' && !attackSide.hidden
      && [...umbras.querySelectorAll('.attack-contribution-switch button')].map(button => button.textContent).join('|') === 'Effets|Umbras|Caractéristiques',
      'Effects are selected by default with Umbras and Stats alongside');
    umbras.querySelector('[data-mode="stats"]').click();
    check(attackSide.hidden && !umbras.querySelector('.attack-applied-stats').hidden, 'Stats hides effects');
    check([...umbras.querySelectorAll('.attack-applied-stats .stat-container')].every(row => row.parentElement.matches('.attack-applied-stat-group'))
      && !umbras.querySelector('.attack-applied-stats h3'), 'Applied statistics are grouped without visible headings');
    umbras.querySelector('[data-mode="umbra"]').click();
    check(attackSide.hidden && !umbras.querySelector('.attack-umbra-content').hidden, 'Umbras hides effects');
    const selectedDefinition = readAttackDefinitionsForEntity(entity).find(attack => attack.functionName === 'resurrection');
    let focusedCard = surface.querySelector('.attack-details');
    window.dispatchEvent(new CustomEvent('attackEssenceSocketUpdated', {
      detail: { entityId: entity.id, entite: entity, attack: { ...selectedDefinition, essenceSlots: [{ color: 'red', active: true }] } },
    }));
    check(surface.querySelector('.attack-details') !== focusedCard
      && surface.querySelector('.attack-submenu-umbra .attack-umbra-panel') !== umbras
      && surface.querySelector('.attack-details')?.dataset.attackKey === 'resurrection',
      'Socket update rebuilds the attack card and its affinities without losing focus');
    check(surface.querySelector('.attack-umbra-panel').dataset.contributionView === 'umbra', 'Socket rebuild keeps the selected lower tab');
    window.dispatchEvent(new CustomEvent('attackEssenceSocketUpdated', {
      detail: { entityId: entity.id, entite: entity, attack: selectedDefinition },
    }));
    focusedCard = surface.querySelector('.attack-details');
    sideInfos = attackSide.querySelector('.attack-submenu-infos');
    umbraBand = surface.querySelector('.attack-submenu-umbra');
    umbras = umbraBand.querySelector('.attack-umbra-panel');
    umbras.querySelector('[data-mode="effects"]').click();
    check(sideInfos && umbras && (focusedCard.compareDocumentPosition(umbraBand) & Node.DOCUMENT_POSITION_FOLLOWING),
      'Umbra affinities form a section beneath the attack card');
    check(attackSide.querySelector('.attack-context-title')?.textContent.includes('Résurrection')
      && !sideInfos.querySelector('.attack-property-group[data-attack-property-group="criticals"]'),
      'Attack context separates its global title from attack skills');
    check(!umbras.querySelector('.attack-umbra-title')
      && umbras.querySelector('.attack-umbra-heading')?.textContent === `Vous trouverez ici les effets actifs sur l’attaque « ${selectedDefinition.displayName} ».`
      && umbras.querySelector('.attack-umbra-empty--all')?.textContent === "L'entité ne possède pas d'Umbra d'attaque.",
      'Empty Umbra affinity keeps its direct message alongside the selected tab introduction');
    check(!umbras.querySelector('.attack-umbra-entry small')
      && !/Essence de .*pure|Valeur utilisable/.test(umbras.textContent)
      && [...umbras.querySelectorAll('.attack-umbra-entry')].every(row => !/Valeur utilisable|Essence de .*pure/.test(row.dataset.helperText || '')),
      'Umbra rows omit repetitive essence summaries and obsolete compatibility helpers');
    check(focusedCard.querySelector('.attack-image-container > .attack-progression .attack-mastery-gauge')
      && focusedCard.querySelector('.attack-essence-socket')
      && focusedCard.querySelector('.attack-more-details > .attack-timing-settings-row > .attack-more-details-reveal .timers-detail')
      && focusedCard.querySelector('.attack-image-container > .attack-settings-panel > .attack-priority-field')
      && focusedCard.querySelector('.attack-heading > .attack-enabled-control input[role="switch"]')
      && !focusedCard.querySelector('.attack-umbra-panel')
      && surface.querySelector('.codex-attack-context .attack-submenu-infos'),
      'Mastery and priorities stay below artwork, activation beside the name, timings below the description');
    const timingRow = focusedCard.querySelector('.attack-timing-settings-row').getBoundingClientRect();
    const descriptionColumn = focusedCard.querySelector('.attack-more-details').getBoundingClientRect();
    check(timingRow.width <= descriptionColumn.width + 1
      && Math.abs(timingRow.left - descriptionColumn.left) < 2
      && ['.attack-text-container', '.attack-rate-preview'].every(selector =>
        !focusedCard.querySelector(selector) ||
        focusedCard.querySelector(selector).getBoundingClientRect().bottom <= timingRow.top + 1),
    'Compact timing row stays inside the description column and below the attack information');
    const detailActivationButton = focusedCard.querySelector('.attack-image-frame > button.attack-activation-indicator');
    check(detailActivationButton
      && !focusedCard.querySelector('.attack-active-spark, .attack-active-trail')
      && detailActivationButton.getAttribute('aria-pressed') === 'true',
      'Codex detail replaces the active spark with an image activation button');
    const supportActiveImage = focusedCard.querySelector('.attack-image-frame--active > .attack-image');
    const attackerGlowProbe = document.createElement('div');
    attackerGlowProbe.className = 'attack-details Attaquant';
    attackerGlowProbe.innerHTML = '<div class="attack-image-frame--active"><div class="attack-image"></div></div>';
    surface.append(attackerGlowProbe);
    check(getComputedStyle(supportActiveImage).animationName.includes('glowSlow')
      && getComputedStyle(supportActiveImage).getPropertyValue('--glow-slow-color').trim() === '#3f8cff7d'
      && getComputedStyle(attackerGlowProbe.querySelector('.attack-image')).getPropertyValue('--glow-slow-color').trim() === '#ff3b477d',
    'Active attack glow inherits the Support or Attaquant color');
    attackerGlowProbe.remove();
    const detailPriorityBadge = focusedCard.querySelector('.attack-image-frame > .attack-priority-badge--detail');
    check(detailPriorityBadge?.querySelector('.attack-priority-badge-value')
      && getComputedStyle(detailPriorityBadge).transform !== 'none'
      && getComputedStyle(detailPriorityBadge.querySelector('.attack-priority-badge-value')).transform !== 'none',
    'Selected attack displays a diamond priority badge with upright text');
    const enabledControl = focusedCard.querySelector('.attack-enabled-control');
    check(enabledControl.querySelector('input').checked
      && getComputedStyle(enabledControl.querySelector('span')).color === getComputedStyle(focusedCard.querySelector('.attack-role-value')).color,
    'Enabled switch inherits the selected attack function color');
    check(enabledControl.dataset.helperText.includes('cible valide')
      && detailActivationButton.dataset.helperText.includes('cible valide'),
    'Activation switch and image indicator share the active-state helper');
    const timingCards = [...focusedCard.querySelectorAll('.attack-timing-settings-row .timers-detail')];
    check(timingCards.length === 4
      && timingCards.every(card => card.querySelector('.attack-timing-icon')
        && card.querySelector('.attack-timing-label')
        && card.querySelector('.attack-timing-values'))
      && timingCards.map(card => card.querySelector('.attack-timing-label').textContent).join('|')
        === 'Cooldown|Préparation|Vitesse projectile|Récupération'
      && focusedCard.querySelectorAll('.attack-timing-step').length === 3
      && focusedCard.querySelector('.attack-timing-separator')
      && timingCards[0].classList.contains('attack-timing-cooldown'),
      'Codex timings keep cooldown and the three phases in four columns');
    const checkTotalTiming = (card, isRange = false) => {
      const total = card.querySelector('.attack-speed-summary');
      const summary = card.querySelector('.attack-performance-summary');
      const phaseRow = card.querySelector('.attack-more-details-reveal');
      const separator = card.querySelector('.attack-timing-separator');
      check(total.parentElement === summary
        && summary.nextElementSibling === phaseRow
        && summary.getBoundingClientRect().top >= card.querySelector('.attack-text-container').getBoundingClientRect().bottom - 1
        && total.getBoundingClientRect().bottom <= phaseRow.getBoundingClientRect().top + 1
        && getComputedStyle(total.querySelector('.attack-speed-icon')).backgroundImage.includes('picto-attackspeed.svg')
        && separator.getBoundingClientRect().width > 0
        && separator.getBoundingClientRect().height > 20
        && [...card.querySelectorAll('.attack-timing-step + .attack-timing-step')].every(node => {
          const arrow = getComputedStyle(node, '::before');
          return arrow.height === getComputedStyle(separator).height && arrow.clipPath !== 'none' && arrow.transform !== 'none';
        }), 'Attack speed uses its pictogram immediately above the timers; cooldown and phase arrows keep their shared height');
      const phases = [...card.querySelectorAll('.attack-timing-step')]
        .filter(node => !isRange || !node.classList.contains('attack-timing-step--last'));
      const effective = phases.reduce((sum, node) => sum + JSON.parse(node.dataset.timingDetail).effectiveMs, 0);
      check(Number(total.dataset.effectiveMs) === effective
        && total.querySelector('.attack-speed-value').textContent === `${(effective / 1000).toFixed(2)}s`
        && total.textContent.startsWith('Vitesse d’attaque : ')
        && !card.querySelector('.attack-timing-total')
        && !total.closest('.attack-more-details-reveal')
        && total.dataset.hover === 'true'
        && total.dataset.helperText.includes('Vitesse d’un cycle complet d’attaque')
        && total.dataset.helperText.includes('récupération n’est pas comptée') === isRange,
      'Attack speed is a separate helper line: ranged omits recovery; melee includes all three final phases');
    };
    checkTotalTiming(focusedCard, true);
    check([...umbras.querySelectorAll('.attack-umbra-entry > span')].every(node => !/\s[123]$/.test(node.textContent.trim())),
      'Umbra names omit their level suffix');
    const unavailableUmbra = umbras.querySelector('.attack-umbra-entry.is-unavailable');
    if (unavailableUmbra) check(getComputedStyle(unavailableUmbra.querySelector('span')).color === 'rgb(133, 133, 133)'
      && getComputedStyle(unavailableUmbra.querySelector('.picto-stat')).filter !== 'none', 'Unavailable umbras are greyed out');
    for (const selector of ['.is-available', '.is-unavailable']) {
      const accessRow = umbras.querySelector('.attack-umbra-entry' + selector);
      if (!accessRow) continue;
      closeOpenHelpers(); accessRow.click();
      await new Promise(resolve => setTimeout(resolve, 350));
      const accessHelper = document.querySelector('.stat-hover:not([data-helper-closing])');
      check(accessHelper?.textContent.includes('Conditions d’activation')
        && accessHelper.querySelector('.attack-umbra-requirements')
        && !accessHelper.classList.contains('umbra-helper-card'), 'Attack Umbra opens only essence activation conditions');
      accessHelper.querySelector('[data-helper-picto-stat]').click();
      await new Promise(resolve => setTimeout(resolve, 350));
      check(document.querySelector('[data-umbra-detail]')?.classList.contains('umbra-helper-card'),
        'Umbra link inside activation conditions opens the full nested Umbra card');
      closeOpenHelpers();
    }
    const otherThumb = [...surface.querySelectorAll('.attack-browser-thumb')]
      .find(node => node.dataset.attackKey !== 'resurrection');
    otherThumb.querySelector('.attack-loot-name').click();
    check(attackSide.querySelector('.attack-context-title')?.textContent.includes(otherThumb.dataset.attackKey === 'soin' ? 'Soin' : 'Résurrection')
      && umbras !== umbraBand.querySelector('.attack-umbra-panel'),
      'Clicking the attack name selects it and refreshes the skills and Umbra section');
    const supportToggle = surface.querySelector('.attack-details .attack-heading input[role="switch"]');
    check(supportToggle.checked && supportToggle.getAttribute('aria-checked') === 'true',
      'Settings switch reflects the focused attack activation state');
    supportToggle.click();
    await new Promise(resolve => setTimeout(resolve, 120));
    surface.querySelector('.attack-browser-thumb[data-attack-key="resurrection"] img.attack-image').click();
    await new Promise(resolve => setTimeout(resolve, 180));
    const focusedThumb = surface.querySelector('.attack-browser-thumb.is-focused');
    const focusedStyle = focusedThumb ? getComputedStyle(focusedThumb, '::before') : null;
    const focusDebug = {
      count: surface.querySelectorAll('.attack-browser-thumb.is-focused').length,
      key: focusedThumb?.dataset.attackKey,
      border: focusedStyle?.borderTopColor,
      background: focusedStyle?.backgroundImage,
    };
    check(focusedThumb
      && surface.querySelectorAll('.attack-browser-thumb.is-focused').length === 1
      && focusedStyle.backgroundImage !== 'none',
      `Only the selected multi-attack receives the focused card treatment ${JSON.stringify(focusDebug)}`);
    const attackPilot = surface.querySelector('.attack-imgs.multi-attacks');
    const thumbRects = [...attackPilot.querySelectorAll('.attack-browser-thumb')].map(node => node.getBoundingClientRect());
    const selectedFrame = surface.querySelector('.attack-details--codex .attack-image-frame');
    const thumbFrame = surface.querySelector('.attack-browser-thumb .attack-image-frame');
    const pilotRect = attackPilot.getBoundingClientRect();
    const pilotParentRect = attackPilot.parentElement.getBoundingClientRect();
    const pilotStyle = getComputedStyle(attackPilot);
    const headingRect = surface.querySelector('.attack-heading').getBoundingClientRect();
    const pilotDebug = {
      position: pilotStyle.position,
      width: attackPilot.clientWidth,
      parentWidth: attackPilot.parentElement.clientWidth,
      centerDelta: Math.abs((pilotRect.left + pilotRect.width / 2) - (pilotParentRect.left + pilotParentRect.width / 2)),
      imageTop: selectedFrame.getBoundingClientRect().top,
      pilotBottom: pilotRect.bottom,
      thumbWidths: thumbRects.map(rect => rect.width),
      thumbTops: thumbRects.map(rect => rect.top),
    };
    check(pilotStyle.position === 'relative'
      && attackPilot === attackPilot.parentElement.firstElementChild
      && attackPilot.nextElementSibling.classList.contains('attack-details-multi')
      && attackPilot.clientWidth === attackPilot.parentElement.clientWidth
      && Math.abs((pilotRect.left + pilotRect.width / 2) - (pilotParentRect.left + pilotParentRect.width / 2)) <= 2
      && Math.abs(thumbRects[0].width - thumbRects[1].width) <= 1
      && Math.abs(thumbRects[0].top - thumbRects[1].top) <= 1
      && headingRect.top >= pilotRect.bottom
      && selectedFrame.getBoundingClientRect().top >= headingRect.bottom
      && thumbFrame.getBoundingClientRect().width < selectedFrame.getBoundingClientRect().width,
      `Full-width multi-attack selection precedes the title and selected illustration ${JSON.stringify(pilotDebug)}`);
    check(getComputedStyle(surface.querySelector('.attack-submenu > .submenu-header')).display === 'none',
      'No redundant Attacks heading or reserved header space');
    const headerBefore = getComputedStyle(attackPilot, '::before');
    const headerAfter = getComputedStyle(attackPilot, '::after');
    check(headerBefore.content !== 'none' && headerAfter.content !== 'none'
      && headerBefore.backgroundImage !== 'none' && headerAfter.backgroundImage !== 'none',
      'Multi-attack header frames its selector with top and bottom gold lines');
    const browserSocketLayer = attackPilot.querySelector('.attack-essence-sockets');
    const browserName = attackPilot.querySelector('.attack-browser-thumb .attack-loot-name');
    const compactDebug = {
      height: pilotRect.height,
      sockets: browserSocketLayer ? getComputedStyle(browserSocketLayer).display : 'absent',
      fontSize: getComputedStyle(browserName).fontSize,
    };
    check(pilotRect.height <= 132
      && browserSocketLayer && getComputedStyle(browserSocketLayer).display === 'contents'
      && [...attackPilot.querySelectorAll('.attack-essence-socket')].every(socket => getComputedStyle(socket).display === 'grid')
      && Number.parseFloat(getComputedStyle(browserName).fontSize) <= 13,
      `Selection bar stays compact and displays its essence sockets ${JSON.stringify(compactDebug)}`);
    check(surface.querySelector('.attack-priority-auto')?.dataset.helperText.includes('cooldown le plus long')
      && surface.querySelector('.attack-priority-label')?.dataset.helperText.includes('La priorité 1 est la plus forte')
      && surface.querySelector('.attack-priority-label')?.dataset.helperText.includes('échange les deux attaques'),
      'Automatic and manual priority controls explain their selection rules');
    const currentFocusedThumb = surface.querySelector('.attack-browser-thumb.is-focused');
    const currentOtherThumb = surface.querySelector(`.attack-browser-thumb[data-attack-key="${otherThumb.dataset.attackKey}"]`);
    const activeIndicator = currentFocusedThumb.querySelector('.attack-activation-indicator.is-active');
    const disabledIndicator = currentOtherThumb.querySelector('.attack-activation-indicator.is-disabled');
    check(activeIndicator && disabledIndicator
      && !surface.querySelector('.attack-browser-thumb .attack-active-spark, .attack-browser-thumb .attack-active-trail')
      && getComputedStyle(activeIndicator).backgroundColor === 'rgb(24, 227, 63)'
      && getComputedStyle(disabledIndicator).backgroundColor === 'rgb(217, 39, 39)',
      'Attack thumbnails use minimal green and red activation indicators');
    const focusedBeforeToggle = surface.querySelector('.entite-attack-container.multi-attacks').dataset.focusedAttackKey;
    activeIndicator.click();
    check(activeIndicator.getAttribute('aria-pressed') === 'false'
      && surface.querySelector('.entite-attack-container.multi-attacks').dataset.focusedAttackKey === focusedBeforeToggle,
      'Codex thumbnail indicator disables its attack without changing focus');
    check([...surface.querySelectorAll('.attack-browser-thumb .attack-img-complete')].every(node =>
      getComputedStyle(node).opacity === '1' && getComputedStyle(node).filter === 'none'),
      'Disabling the focused attack does not dim the whole picker');
    activeIndicator.click();
    check(activeIndicator.getAttribute('aria-pressed') === 'true',
      'Codex thumbnail indicator re-enables its attack');
    const disabledVisualState = {
      indicator: Boolean(disabledIndicator),
      overlay: Boolean(currentOtherThumb.querySelector('.attack-disabled-overlay')),
      overlayColor: getComputedStyle(currentOtherThumb.querySelector('.attack-disabled-overlay')).backgroundColor,
      imageOpacity: getComputedStyle(currentOtherThumb.querySelector('.attack-image')).opacity,
      completeOpacity: getComputedStyle(currentOtherThumb.querySelector('.attack-img-complete')).opacity,
      label: currentOtherThumb.querySelector('.attack-disabled-label')?.textContent || '',
      key: currentOtherThumb.dataset.attackKey,
      disabled: entity.attackSelection?.disabled?.[currentOtherThumb.dataset.attackKey] === true,
    };
    check(disabledVisualState.indicator && disabledVisualState.overlay
      && disabledVisualState.overlayColor !== 'rgba(0, 0, 0, 0)'
      && disabledVisualState.label === 'Désactivée'
      && getComputedStyle(currentOtherThumb.querySelector('.attack-disabled-label')).display === 'inline',
      `Disabled attack combines its red indicator with the dark overlay and title status ${JSON.stringify(disabledVisualState)}`);
    surface.querySelector('.attack-priority-auto').click();
    const priority = surface.querySelector('.attack-priority-field select');
    priority.value = '1'; priority.dispatchEvent(new Event('change', { bubbles: true }));
    const manualPriorities = { ...entity.attackSelection.priorities };
    check(surface.querySelector('.attack-priority-auto').textContent === 'Priorité personnalisée',
      'Manual priority mode is named Priorité personnalisée');
    surface.querySelector('.attack-priority-auto').click();
    check(entity.attackSelection.priorityMode === 'auto'
      && surface.querySelector('.attack-priority-auto').textContent === 'Priorité auto',
      'Priority control enables automatic ordering');
    surface.querySelector('.attack-priority-auto').click();
    check(entity.attackSelection.priorityMode === 'manual'
      && JSON.stringify(entity.attackSelection.priorities) === JSON.stringify(manualPriorities),
      'Leaving automatic mode restores the last player priority order');
    surface.querySelector('.attack-enabled-control input').click();
    const saved = JSON.parse(localStorage.getItem('selectedArmyA'))[0];
    check(saved.attackSelection.priorityMode === 'manual' && saved.attackSelection.priorities.resurrection === 1
      && saved.attackSelection.disabled.resurrection === true, 'Priority and enablement changes persist from the new tab');
    check(getComputedStyle(surface.querySelector('.attack-enabled-control > span')).color === 'rgb(200, 200, 200)',
      'Disabled switch label returns to light grey');
    surface.querySelector('.attack-details .attack-essence-socket').click();
    check(document.querySelector('.attack-essence-popup'), 'Socket card opens in the new tab');
    codex.querySelector('.codex-profil').parentElement.click();
    check(!document.querySelector('.attack-essence-popup'), 'Leaving the tab closes its socket popup');
    codex.querySelector('.codex-attacks').parentElement.click();
    codex.remove();
    codex = ui.createCodexEntityScan(saved, menu, `codex-entity_${entity.id}`);
    check(codex.classList.contains('section-attaques'), 'The attack tab is restored on reopening');
    codex.querySelector('.codex-profil').parentElement.click();
    const noActiveProfile = codex.querySelector('.section-content.profil .attack-active-empty');
    check(noActiveProfile?.textContent === 'Aucune attaque active sur 2 disponibles.'
      && !codex.querySelector('.section-content.profil .attack-details'),
      'Profile reports zero active attacks with the available attack count');
    noActiveProfile.click();
    check(codex.classList.contains('section-attaques'), 'Profile zero-active message opens attack management');
    codex.querySelector('.codex-stat').parentElement.click();
    check(codex.querySelectorAll('.codex-stats-tabs > [data-mode]').length === 2
      && !codex.querySelector('.codex-stats-details'), 'Reopening Stats does not restore the removed Details view');
    codex.querySelector('.codex-attacks').parentElement.click();
    const single = structuredClone(saved);
    single.id += 1000000;
    single.attackDetails = [single.attackDetails[0]];
    single.attacks = [single.attackDetails[0].functionName];
    const singleCodex = ui.createCodexEntityScan(single, menu, `codex-entity_${single.id}`);
    singleCodex.querySelector('.codex-attacks').parentElement.click();
    check(!singleCodex.querySelector('.attack-browser-select') && singleCodex.querySelector('.attack-mastery-gauge')
      && singleCodex.querySelectorAll('.codex-attack-context .attack-submenu-infos').length === 1
      && singleCodex.querySelectorAll('.attack-submenu-umbra .attack-umbra-panel').length === 1,
      'Single attack has all controls and one Umbra section without a redundant selector');
    singleCodex.remove();
    const ratioEntity = structuredClone(single);
    ratioEntity.id += 2000000;
    delete ratioEntity.attackEssenceInventory;
    delete ratioEntity.nativeAttacks;
    ratioEntity.attackDetails = [structuredClone(attackDetails.find(attack => attack.functionName === 'quickAttack'))];
    ratioEntity.attacks = ['quickAttack'];
    ratioEntity.attackDetails[0].essenceSlots = [{ color: 'red', active: true }];
    ratioEntity.attackDetails[0].baseDamage = 0;
    ratioEntity.attackDetails[0].ratio = { piercingDamage: 1 };
    ratioEntity.baseStats = { ...ratioEntity.baseStats, criticalChance: 12 };
    recomputeEntityStats(ratioEntity, { equippedItems: [], persistEquipment: false, skipReverseArchetype: true });
    for (const [label, stats, attackOptions, expected] of [
      ['no critical source', {}, {}, false],
      ['critical damage only', { criticalDamage: 200 }, {}, false],
      ['autonomous chance', { criticalChance: 12 }, {}, true],
      ['autonomous chance plus', { criticalChancePlus: 12 }, {}, true],
      ['compatible critical Umbra', { criticalPower: 5 }, { essenceSlots: [{ color: 'yellow', active: true }] }, true],
      ['incompatible critical Umbra', { criticalPower: 5 }, { essenceSlots: [{ color: 'blue', active: true }] }, false],
      ['alteration cannot crit', { criticalChance: 12 }, { type: ['alteration'] }, false],
      ['secondary nature effect cannot crit', { criticalChance: 12 }, { natureEffectSecondary: true }, false],
      ['critical explosion can crit', { criticalChance: 12 }, { natureEffectSecondary: true, criticalExplosion: true }, true],
      ['support can crit', { criticalChance: 12 }, { combatFunction: 'Support' }, true],
      ['support corpse has no entity critical', { criticalChance: 12 }, { combatFunction: 'Support', deadTarget: ['yes'] }, false],
    ]) {
      const owner = structuredClone(ratioEntity);
      owner.id += 100;
      delete owner.attackEssenceInventory;
      delete owner.nativeAttacks;
      owner.baseStats = { ...owner.baseStats, criticalPower: 0, criticalChance: 0, criticalChancePlus: 0, ...stats };
      owner.attackDetails[0] = { ...owner.attackDetails[0], ...attackOptions };
      recomputeEntityStats(owner, { equippedItems: [], persistEquipment: false, skipReverseArchetype: true });
      const view = _ui.createAttackSubmenu(owner, attackDetails, { compact: false, contextHost: document.createElement('div') });
      check(Boolean(view.querySelector('[data-attack-property-group="criticals"]')) === expected
        && Boolean(view.querySelector('.attack-critical-panel')) === expected
        && view.querySelectorAll('.attack-critical-metrics > .stat-container').length === (expected ? 2 : 0),
        `${label}: critical heading, values and explanation share eligibility`);
      if (expected) {
        const sheet = view.querySelector('.attack-property-sheet');
        owner.baseStats.criticalChance = 0;
        owner.baseStats.criticalChancePlus = 0;
        owner.baseStats.criticalPower = 0;
        recomputeEntityStats(owner, { equippedItems: [], persistEquipment: false, skipReverseArchetype: true });
        sheet._refreshStats(owner);
        check(!sheet.querySelector('[data-attack-property-group="criticals"]'), `${label}: removing the source removes the whole group`);
      }
      view._dispose();
    }
    const ratioCodex = ui.createCodexEntityScan(ratioEntity, menu, `codex-entity_${ratioEntity.id}`);
    ratioCodex.querySelector('.codex-attacks').parentElement.click();
    const fracassRow = ratioCodex.querySelector('.codex-attack-context [data-stat="fracass"]');
    check(fracassRow?.classList.contains('attack-ratio-inactive')
      && fracassRow.dataset.helperSuffix.includes('puissance physique'),
      'Fracassante is dimmed and explains that the attack has no physical-power ratio');
    const previousRatioCard = ratioCodex.querySelector('.attack-details');
    const changedRatioEntity = structuredClone(ratioEntity);
    changedRatioEntity.attackDetails[0].essenceSlots[0].color = 'blue';
    changedRatioEntity.attackDetails[0].attacknature = ['magicalDamage'];
    window.dispatchEvent(new CustomEvent('selectedArmyAUpdated', { detail: {
      source: 'essenceur', entityId: ratioEntity.id, entite: changedRatioEntity,
      attack: changedRatioEntity.attackDetails[0],
    } }));
    const nextRatioCard = ratioCodex.querySelector('.attack-details');
    const compactDescription = document.createElement('div');
    compactDescription.innerHTML = _ui.generateAttackDescription({ ...changedRatioEntity.attackDetails[0],
      attackDescription: 'Inflige {$totalDamage} à la cible.' }, changedRatioEntity);
    check(compactDescription.querySelector('.attack-damage-summary .picto-stat.magicalDamage')
      && /^\d+(?:[.,]\d+)?$/.test(compactDescription.querySelector('.attack-damage-summary').textContent.trim())
      && compactDescription.querySelector('.attack-power-calculation [data-power-source="piercingDamage"]')
      && !/[a-zà-ÿ]/i.test(compactDescription.querySelector('.attack-power-calculation').textContent)
      && !compactDescription.querySelector('.attack-power-ratio, .attack-damage-nature'),
      'Damage prose shows only the effective-nature icon and amount, retaining fixed power details without x1');
    const psionicRow = ratioCodex.querySelector('.codex-attack-context [data-stat="psionic"]');
    check(nextRatioCard && nextRatioCard !== previousRatioCard
      && nextRatioCard.querySelector('.attack-nature')?.textContent.includes('Magique')
      && psionicRow?.classList.contains('attack-ratio-inactive')
      && psionicRow.dataset.helperSuffix.includes('puissance magique'),
      'A live essence change rebuilds the single attack and dims unused Psionique');
    check(!nextRatioCard.querySelector('.attack-loot-name').textContent.includes('sublime'),
      'Magical nature with a piercing-only ratio is not sublime');
    const matchingEntity = structuredClone(changedRatioEntity);
    matchingEntity.attackDetails[0].essenceSlots[0].color = 'yellow';
    matchingEntity.attackDetails[0].attacknature = ['piercingDamage'];
    window.dispatchEvent(new CustomEvent('selectedArmyAUpdated', { detail: {
      source: 'essenceur', entityId: ratioEntity.id, entite: matchingEntity, attack: matchingEntity.attackDetails[0],
    } }));
    check(ratioCodex.querySelector('.attack-details .attack-loot-name').textContent === 'Frappe vive sublime'
      && ratioCodex.querySelector('.attack-context-name').textContent === 'Frappe vive sublime',
      'Matching essence immediately adds sublime to the detail and context titles');
    const piercingSheet = ratioCodex.querySelector('.attack-property-sheet');
    checkTotalTiming(ratioCodex.querySelector('.attack-details'));
    const shortRangeIcon = piercingSheet.querySelector('[data-stat="executionMelee"] .stat-picto-valeur > .picto-stat');
    check(shortRangeIcon.classList.contains('shortRange')
      && getComputedStyle(shortRangeIcon).backgroundImage.includes('picto-short-range.svg'),
    'Short range uses its dedicated pictogram');
    const propertyOrder = node => [...node.querySelectorAll(':scope > .attack-property-group')]
      .map(group => group.dataset.attackPropertyGroup).join('|');
    check(propertyOrder(piercingSheet) === 'nature|modifiers|criticals'
      && piercingSheet.querySelector('[data-attack-property-group="nature"] [data-stat="transpiercingPower"]')
      && piercingSheet.querySelector('[data-attack-property-group="nature"] [data-stat="perforation"]')
      && piercingSheet.querySelector('[data-attack-property-group="modifiers"] [data-stat="executionMelee"]')
      && piercingSheet.querySelector('[data-attack-property-group="criticals"] .attack-critical-panel'),
      'Piercing properties keep nature, modifiers, then all critical effects together');
    check(piercingSheet.dataset.attackNature === 'yellow'
      && getComputedStyle(piercingSheet).getPropertyValue('--property-accent').trim() === '#ffd400'
      && !piercingSheet.querySelector('img')
      && !getComputedStyle(piercingSheet).backgroundImage.includes('url(')
      && [...piercingSheet.querySelectorAll('.stat-container')].every(row => row.dataset.hover === 'true'),
      'The piercing sheet reuses the yellow nature color and helper rows without decorative images');
    const beforeRefresh = [...piercingSheet.querySelectorAll('.stat-container')].map(row =>
      [row.dataset.stat, row.querySelector('.entite-stat').textContent]);
    piercingSheet._refreshStats(matchingEntity);
    check(propertyOrder(piercingSheet) === 'nature|modifiers|criticals'
      && JSON.stringify(beforeRefresh) === JSON.stringify([...piercingSheet.querySelectorAll('.stat-container')]
        .map(row => [row.dataset.stat, row.querySelector('.entite-stat').textContent])),
      'Stat refresh preserves grouping and all displayed attack values');
    window.__piercingPropertyFixture = structuredClone(matchingEntity);
    check(_ui.createAttackLightDescription(matchingEntity.attackDetails[0], matchingEntity)
      .querySelector('.combat-attack-helper-name').textContent === 'Frappe vive sublime',
      'The compact combat helper shares the sublime title');
    window.dispatchEvent(new CustomEvent('selectedArmyAUpdated', { detail: {
      source: 'essenceur', entityId: ratioEntity.id, entite: changedRatioEntity, attack: changedRatioEntity.attackDetails[0],
    } }));
    check(ratioCodex.querySelector('.attack-details .attack-loot-name').textContent === 'Frappe vive'
      && !ratioCodex.querySelector('.attack-context-title').textContent.includes('sublime'),
      'A mismatched essence immediately removes sublime');
    const spectralAttack = { ...matchingEntity.attackDetails[0],
      essenceSlots: [{ color: 'blue' }, { color: 'yellow' }],
      ratio: { magicalDamage: 0.8, piercingDamage: 0.2 }, mastery: { points: 100, level: 2 },
    };
    const spectralTitle = _ui.AttackDetailInfos(spectralAttack, matchingEntity, false, 0, {
      codexLayout: true, showProgression: false, showUmbraPanel: false, showActivation: false,
    }).querySelector('.attack-loot-name');
    check(spectralTitle.textContent === 'Frappe vive 2 sublime',
      'A spectral attack with both matching ratios places sublime after the title and mastery');
    check(spectralAttack.displayName === 'Frappe vive' && spectralAttack.ratio.magicalDamage === 0.8
      && spectralAttack.ratio.piercingDamage === 0.2 && matchingEntity.attackDetails[0].displayName === 'Frappe vive',
      'The suffix does not alter stored names or ratios');
    let stableAttackLayout;
    for (const [colors, key, label, asset, expected] of [
      [['red'], 'red', 'physique', 'physic', 'Précision'],
      [['blue'], 'blue', 'magique', 'magic', 'Chaque explosion peut critiquer à partir de ses propres dégâts'],
      [['yellow'], 'yellow', 'perçant', 'piercing', 'même écart de résistances et la même réduction commune'],
      [['red', 'red', 'red', 'blue'], 'hybrid', 'hybride', 'hybrid', '50 % physique'],
      [['red', 'red', 'red', 'yellow'], 'physical-piercing', 'cinétique', 'cinetic', 'Exaust'],
      [['blue', 'blue', 'blue', 'yellow'], 'magical-piercing', 'spectral', 'spectral', 'sans rattrapage'],
      [['red', 'blue', 'yellow'], 'prism', 'prismatique', 'prismatic', 'Les dégâts normaux de l’attaque sont conservés'],
      [[], 'none', 'inerte', 'power', 'soumis à toutes les résistances'],
    ]) {
      const owner = structuredClone(ratioEntity);
      const attack = owner.attackDetails[0];
      attack.essenceSlots = colors.map(color => ({ color, active: true }));
      attack.attacknature = [];
      window.dispatchEvent(new CustomEvent('selectedArmyAUpdated', { detail: {
        source: 'essenceur', entityId: owner.id, entite: owner, attack,
      } }));
      const panel = ratioCodex.querySelector('.codex-attack-context .attack-critical-panel');
      const sheet = ratioCodex.querySelector('.attack-property-sheet');
      const themedSheet = sheet.closest('.attack-sheet');
      const card = ratioCodex.querySelector('.attack-details--codex');
      const rect = node => node.getBoundingClientRect();
      const origin = rect(card);
      const stableNodes = ['.attack-image-container', '.attack-text-container'];
      const currentLayout = stableNodes.flatMap(selector => {
        const box = rect(card.querySelector(selector));
        return [box.left - origin.left, box.top - origin.top, box.width];
      });
      if (stableAttackLayout) check(currentLayout.every((value, index) => Math.abs(value - stableAttackLayout[index]) < 1),
        `${label}: changing nature and essence count retains image and metadata anchors ${JSON.stringify({ before: stableAttackLayout, after: currentLayout })}`);
      stableAttackLayout = currentLayout;
      const description = rect(card.querySelector('.attack-description-wrapper'));
      const precedingBottom = Math.max(...[...card.querySelectorAll('.attack-attribute-row, .attack-nature-distribution, .attack-rate-preview:not([hidden])')].map(row => rect(row).bottom));
      const scale = origin.width / card.offsetWidth;
      check(description.top >= precedingBottom - 1 && description.top - precedingBottom <= 8 * scale,
        `${label}: description follows the present metadata without a reserved empty row`);
      check(card.querySelector('.attack-rate-preview').parentElement === card.querySelector('.attack-text-container')
        && (getComputedStyle(card.querySelector('.attack-rate-preview')).gridColumnStart === '3'
          || (getComputedStyle(card.querySelector('.attack-rate-preview')).gridRowStart === '3'
            && getComputedStyle(card.querySelector('.attack-rate-preview')).justifySelf === 'end'))
        && getComputedStyle(card.querySelector('.attack-rate-preview')).borderTopWidth === '1px'
        && card.querySelector('.attack-speed-summary').closest('.attack-performance-summary')
        && getComputedStyle(card.querySelector('.attack-description-wrapper')).borderTopWidth === '1px'
        && [...sheet.querySelectorAll('.attack-property-heading, .stat-name, .entite-stat, .attack-critical-panel > strong')]
          .every(node => getComputedStyle(node).fontFamily === getComputedStyle(card.querySelector('.attack-description-wrapper')).fontFamily),
        `${label}: DPS frame/right placement, speed row, separator and typeface: ${JSON.stringify({
          parent: card.querySelector('.attack-rate-preview').parentElement.className,
          column: getComputedStyle(card.querySelector('.attack-rate-preview')).gridColumnStart,
          border: getComputedStyle(card.querySelector('.attack-rate-preview')).borderTopWidth,
          separator: getComputedStyle(card.querySelector('.attack-description-wrapper')).borderTopWidth,
          speed: card.querySelector('.attack-speed-summary').parentElement.className,
          fonts: [...sheet.querySelectorAll('.attack-property-heading, .stat-name, .entite-stat, .attack-critical-panel > strong')].map(node => getComputedStyle(node).fontFamily),
          referenceFont: getComputedStyle(card.querySelector('.attack-description-wrapper')).fontFamily,
        })}`);
      check(themedSheet.dataset.attackNature === getAttackNatureRules(attack).stat
        && getComputedStyle(themedSheet).getPropertyValue('--attack-sheet-accent').trim()
          === getComputedStyle(sheet).getPropertyValue('--property-accent').trim()
        && getComputedStyle(sheet.querySelector('.attack-property-heading')).backgroundColor !== 'rgba(0, 0, 0, 0)'
        && getComputedStyle(sheet.querySelector('.attack-property-heading')).fontWeight === '600'
        && [...sheet.querySelectorAll('.attack-property-body')].every(body => getComputedStyle(body).backgroundImage === 'none')
        && sheet.querySelectorAll('.attack-property-heading > .attack-property-icon').length
          === sheet.querySelectorAll('.attack-property-group').length,
        `${label}: essence changes update the sheet and discreet separators from the shared nature palette`);
      const presentGroups = propertyOrder(sheet).split('|');
      check(sheet.dataset.attackNature === key
        && presentGroups.join('|') === ['nature', 'modifiers', 'criticals'].filter(group => presentGroups.includes(group)).join('|')
        && panel.closest('[data-attack-property-group="criticals"]')
        && [...sheet.querySelectorAll('.attack-nature-signature')].every(row => row.closest('[data-attack-property-group="nature"]')),
        `${label}: nature changes retain ordered groups and separate critical effects from nature signatures`);
      check(ratioCodex.querySelectorAll('.attack-critical-panel').length === 1
        && panel?.dataset.criticalNature === key
        && panel.querySelector('strong').textContent === `Coup critique ${label}`
        && panel.textContent.includes(expected)
        && !panel.textContent.includes('NaN')
        && getComputedStyle(panel.querySelector('.criticalHit')).backgroundImage.includes(`picto-crit-${asset}.svg`),
        `${label}: live essence changes refresh the unique left critical panel and its icon`);
      const shortCritical = panel.querySelector(':scope > ul');
      check(!panel.querySelector('.attack-critical-bonus')
        && shortCritical.children.length === 1
        && shortCritical.firstElementChild.matches('.attack-critical-summary')
        && shortCritical.textContent.length < 90
        && panel.querySelector('.attack-critical-details').textContent.includes(expected),
        `${label}: one short critical summary replaces the redundant bonus, with full explanations in details`);
      if (key === 'magical-piercing') {
        check(panel.textContent.includes('sur les ticks') && panel.textContent.includes('projectiles en vol sont inchangés')
          && panel.textContent.includes('La jauge devient verte pendant le temps ajouté')
          && panel.textContent.includes('Dissolution') && !panel.textContent.includes('Vol de vie'),
          'Spectral helper explains burn recoil, permanent delay, temporary green and excluded timings');
        window.__criticalHelperFixture = owner;
      }
      if (key === 'prism') check(shortCritical.textContent === 'Applique la corruption prismatique.'
        && panel.textContent.includes('20 s') && panel.textContent.includes('sans soin'),
        'Prismatic helper keeps the alteration duration and capacity-only recovery');
      check(panel.scrollWidth <= panel.clientWidth + 1, `${label}: critical panel has no horizontal overflow`);
    }
    ratioCodex.remove();
    const { getAttackAppliedStats } = await import('/js/combat/statistics.js');
    const groupedOwner = structuredClone(ratioEntity);
    groupedOwner.baseStats = { ...groupedOwner.baseStats, physicalDamage: 20, physicalPen: 5, precision: 8,
      attackCooldownReduc: 4, attackPreparationReduc: 5, attackExecutionReduc: 6, attackRecoveryReduc: 7,
      attackProjectileSpeed: 10, criticalChance: 6, criticalDamage: 20, bloodThirsty: 3 };
    recomputeEntityStats(groupedOwner, { equippedItems: [], persistEquipment: false, skipReverseArchetype: true });
    const groupedAttack = { ...groupedOwner.attackDetails[0], combatFunction: 'Attaquant', attackRange: ['range'],
      essenceSlots: [{ color: 'red', active: true }], ratio: { physicalDamage: 1 } };
    const groupedPanel = _ui.createAttackUmbraPanel(groupedOwner, groupedAttack, { initialMode: 'stats' });
    const groupedStats = groupedPanel.querySelector('.attack-applied-stats');
    const groupedKeys = key => [...groupedStats.querySelectorAll(`[data-stat-group="${key}"] > .stat-container`)].map(row => row.dataset.stat);
    check(groupedKeys('speed').join('|') === 'attackCooldownReduc|attackPreparationReduc|attackExecutionReduc|attackRecoveryReduc|attackProjectileSpeed'
      && groupedKeys('damage').includes('physicalDamage')
      && groupedKeys('accuracy').includes('physicalPen') && groupedKeys('accuracy').includes('precision')
      && groupedKeys('critical').join('|') === 'criticalChance|criticalDamage'
      && groupedKeys('life').includes('bloodThirsty'), 'Speed, damage, accuracy, criticals and life contributions stay together');
    const appliedKeys = getAttackAppliedStats(groupedOwner, groupedAttack).map(entry => entry.key).sort();
    const displayedKeys = [...groupedStats.querySelectorAll('.stat-container')].map(row => row.dataset.stat).sort();
    check(JSON.stringify(appliedKeys) === JSON.stringify(displayedKeys)
      && [...groupedStats.children].every(group => group.children.length > 0 && group.getAttribute('aria-label')
        && [...group.children].every(row => row.matches('.stat-container'))), 'Grouping preserves every engine contribution exactly once, with accessible labels and no visible titles');
    window.__groupedContributionFixture = { owner: groupedOwner, attack: groupedAttack };
    const disabled = structuredClone(saved);
    disabled.id = single.id + 1;
    disabled.attackSelection.disabled = Object.fromEntries(disabled.attacks.map(key => [key, true]));
    const disabledCodex = ui.createCodexEntityScan(disabled, menu, `codex-entity_${disabled.id}`);
    disabledCodex.querySelector('.codex-attacks').parentElement.click();
    check(disabledCodex.querySelectorAll('.attack-browser-thumb').length === 2
      && !disabledCodex.querySelector('.attack-enabled-control input').checked, 'Fully disabled kits remain visible and editable');
    disabledCodex.remove();
    check(readAttackDefinitionsForEntity(entity).length === 2, 'Navigation leaves the attack kit unchanged');
    _ui2.createInventory();
    const inventory = document.querySelector('.inventory-interface');
    inventory.querySelector('[data-inventory-tab="essences"]').click();
    const used = inventory.querySelector('[data-inventory-show-used="true"]');
    if (!used.checked) used.click();
    const socketed = inventory.querySelector('.inventory-item--socketed');
    check(socketed, 'Equipped essence is visible in inventory');
    window.__codexAttackEntityId = entity.id;
    socketed.dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));
    return reports;
  });
  await page.waitForSelector('.section-attaques .section-content.attaques .attack-details');
  await page.waitForSelector('.attack-essence-popup');
  assert.equal(await page.locator('.inventory-interface').count(), 0, 'Inventory jump closes inventory');
  assert.equal(await page.locator('.section-attaques').count(), 1, 'Inventory jump targets the dedicated attack tab');
  await mkdir('outputs/codex-attacks-tests', { recursive: true });
  await page.screenshot({ path: 'outputs/codex-attacks-tests/essence-popup.png' });
  await page.evaluate(async () => {
    const { showGamePopupMessage } = await import("/js/ui/display.js");
    window.__essenceOverlayConfirmation = showGamePopupMessage({
      mode: 'manual', title: 'Confirmer', message: 'Essence universelle',
      actions: [{ label: 'Annuler', value: false }, { label: 'Continuer', value: true, primary: true }],
    });
  });
  await page.locator('.game-popup-layer--manual button.primary').click();
  assert.equal(await page.evaluate(() => window.__essenceOverlayConfirmation), true,
    'Universal essence confirmation remains clickable above the socket popup');
  await page.locator('.attack-essence-popup-backdrop').click({ position: { x: 5, y: 5 } });
  assert.equal(await page.locator('.attack-essence-popup, .attack-essence-popup-backdrop').count(), 0,
    'Clicking outside closes the socket popup and removes its backdrop');
  const attackSpeed = page.locator('.section-content.attaques .attack-speed-summary');
  await attackSpeed.locator('.attack-speed-icon').hover();
  await page.locator('.stat-hover').filter({ hasText: 'Vitesse d’un cycle complet d’attaque' }).waitFor({ state: 'visible' });
  await page.mouse.move(0, 0);
  await page.evaluate(async () => (await import('/js/ui/statistics/helpers.js')).closeOpenHelpers());
  // The multi-attack screen also stays inside the shared landscape frame.
  await page.screenshot({ path: 'outputs/codex-attacks-tests/multi-attack-desktop.png' });
  await page.setViewportSize({ width: 390, height: 900 });
  await page.screenshot({ path: 'outputs/codex-attacks-tests/multi-attack-mobile.png' });
  const multiMobile = await page.locator('.section-content.attaques .attack-imgs.multi-attacks').evaluate(node => {
    const submenu = node.closest('.attack-submenu');
    return {
      overflow: node.scrollWidth - node.clientWidth,
      thumbsInside: [...node.querySelectorAll('.attack-browser-thumb')].every(thumb => {
      const parent = node.getBoundingClientRect();
      const rect = thumb.getBoundingClientRect();
      return rect.left >= parent.left - 1 && rect.right <= parent.right + 1;
      }),
      logicalColumns: getComputedStyle(submenu.querySelector('.attack-details--codex .attack-details-colomne')).gridTemplateColumns,
    };
  });
  assert.ok(multiMobile.overflow <= 1 && multiMobile.thumbsInside,
  JSON.stringify(multiMobile));
  await page.setViewportSize({ width: 1280, height: 900 });
  const visual = await page.evaluate(async () => {
    const ui = await import("/js/ui/codex/index.js");
    const { entitesNestUp, entites, recomputeEntityStats } = await import("/js/entities/runtime.js");
    const sample = structuredClone(entitesNestUp.find(entity => entity.name === 'Mouche asticoteuse'));
    sample.id = 777001;
    // Test both availability colors independently of the catalogue's current balance.
    sample.baseStats.bloodFury = 20;
    sample.baseStats.criticalPower = 20;
    recomputeEntityStats(sample);
    sample.side = 'A';
    sample.role = 'tank';
    entites.length = 0;
    entites.push(sample);
    localStorage.setItem('selectedArmyA', JSON.stringify([sample]));
    document.querySelectorAll('.codex-entity-scan').forEach(node => node.remove());
    const menu = document.querySelector('.menu-map-container');
    const codex = ui.createCodexEntityScan(sample, menu, `codex-entity_${sample.id}`);
    codex.querySelector('.codex-attacks').parentElement.click();
    return {
      umbras: codex.querySelectorAll('.attack-umbra-entry.is-available').length,
      leftSkills: !!codex.querySelector('.codex-attack-context .attack-submenu-infos'),
      availableInk: getComputedStyle(codex.querySelector('.attack-umbra-entry.is-available > span')).color,
      unavailableInk: getComputedStyle(codex.querySelector('.attack-umbra-entry.is-unavailable > span')).color,
    };
  });
  assert.ok(visual.umbras > 0 && visual.leftSkills && visual.availableInk !== visual.unavailableInk,
    `Representative attack has skills and colored Umbras: ${JSON.stringify(visual)}`);
  const emptyUmbraPanel = await page.evaluate(async () => {
    const ui = await import("/js/ui/codex/index.js");
    const { enrichEntityStats } = await import("/js/entities/runtime.js");
    const sample = enrichEntityStats({id:777002,name:'Sans Umbra',type:'sbire',side:'A',level:1,awakening:1,attacks:['autoAttack'],baseStats:{HP:100},stuff:{}});
    sample.id = 777002;
    [
      'vigueur', 'constitution', 'vitality', 'brutality', 'robustness', 'resilience', 'bloodFury',
      'indestructibility', 'weaponMastery', 'esprit', 'integrite', 'haste', 'inflexion', 'astrality',
      'equilibre', 'hypercognition', 'transcendence', 'mysticism', 'finesse', 'adresse', 'precision',
      'criticalPower', 'esoterism', 'vivacite', 'ambidextry', 'occultism', 'movement',
    ].forEach(key => { sample.stats[key] = 0; });
    const mount = document.createElement('div');
    document.body.append(mount);
    const codex = ui.createCodexEntityScan(sample, mount, `codex-entity_${sample.id}`);
    codex.querySelector('.codex-stat').parentElement.click();
    codex.querySelector('.codex-substat-tab--umbra').click();
    const empty = codex.querySelector('.codex-umbra-empty');
    const result = {
      text: empty?.textContent,
      alignment: empty ? getComputedStyle(empty).textAlign : '',
      strayStats: codex.querySelectorAll('.codex-substat-panel--umbra .stat-container').length,
    };
    mount.remove();
    return result;
  });
  assert.deepEqual(emptyUmbraPanel, {
    text: "L'entité ne sait pas ce qu'est une Umbra.",
    alignment: 'center',
    strayStats: 0,
  }, 'Entity without Umbras receives one centered explanatory message');
  // Keep the Codex inside the real game window: it shares the game's one scale.
  await page.screenshot({ path: 'outputs/codex-attacks-tests/desktop.png' });
  await page.setViewportSize({ width: 1920, height: 900 });
  await page.screenshot({ path: 'outputs/codex-attacks-tests/wide-desktop.png' });
  await page.setViewportSize({ width: 390, height: 900 });
  await page.screenshot({ path: 'outputs/codex-attacks-tests/mobile.png' });
  await page.locator('.section-attaques').evaluate(node => { node.scrollTop = node.scrollHeight; });
  await page.screenshot({ path: 'outputs/codex-attacks-tests/mobile-affinities.png' });
  const layout = await page.evaluate(() => {
    const root = document.querySelector('.section-attaques');
    const rect = root.getBoundingClientRect();
    const panel = root.querySelector('.codex-colomn-3');
    const close = root.querySelector('.close-button').getBoundingClientRect();
    const side = root.querySelector('.codex-attack-context').getBoundingClientRect();
    return { left: rect.left, right: rect.right, width: innerWidth, overflow: panel.scrollWidth - panel.clientWidth,
      sideReachable: side.top < innerHeight && side.bottom > 0,
      closeClear: [...root.querySelectorAll('.codex-inner-menu')].every(node => {
        const r = node.getBoundingClientRect();
        return r.right <= close.left || r.left >= close.right || r.top >= close.bottom || r.bottom <= close.top;
      }),
      menus: [...root.querySelectorAll('.codex-inner-menu')].every(node => node.scrollWidth <= node.clientWidth + 1) };
  });
  assert.ok(layout.left >= -1 && layout.right <= layout.width + 1 && layout.overflow <= 1
    && layout.menus && layout.closeClear && layout.sideReachable, JSON.stringify(layout));
  for (const width of [390, 844, 1280, 1920]) {
    await page.setViewportSize({ width, height: 900 });
    let profilePanel = null;
    let profileMenu = null;
    for (const section of ['profil', 'attacks', 'stat', 'soul', 'lore', 'inventory-icon']) {
      await page.locator('.codex-entity-scan .codex-inner-menu').filter({ has: page.locator(`.codex-${section}`) }).click();
      await page.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done))));
      const frame = await page.locator('.codex-entity-scan').evaluate(root => {
        const nav = root.querySelector('.codex-colomn-2');
        const frame = root.getBoundingClientRect();
        const menu = nav.getBoundingClientRect();
        const panel = root.querySelector('.codex-colomn-3').getBoundingClientRect();
        const game = document.getElementById('game-windows');
        const scale = game.getBoundingClientRect().width / game.offsetWidth;
        return {
          display: getComputedStyle(root).display,
          characteristicIcons: [...root.querySelectorAll('.codex-stat, .picto-stat-percent, .picto-battlestat')]
            .every(icon => getComputedStyle(icon).backgroundImage.includes('picto-statistiques.svg')),
          columnDisplay: getComputedStyle(root.querySelector('.codex-colomn-4')).display,
          sideOrder: getComputedStyle(root.querySelector('.codex-colomn-1')).order,
          panelRect: { left: panel.left, top: panel.top, width: panel.width, height: panel.height },
          top: (menu.top - frame.top) / scale, right: (frame.right - menu.right) / scale,
          width: menu.width / scale, height: menu.height / scale,
          panelTop: (panel.top - frame.top) / scale,
          anchoredToRoot: nav.parentElement === root,
          spacerHeight: root.querySelector('.codex-menu-spacer').getBoundingClientRect().height / scale,
          buttons: [...nav.children].map(node => ({ left: (node.getBoundingClientRect().left - menu.left) / scale,
            width: node.getBoundingClientRect().width / scale,
            height: node.getBoundingClientRect().height / scale, fits: node.scrollWidth <= node.clientWidth + 1 })),
          labels: [...nav.querySelectorAll(':scope > .codex-inner-menu')].map(node => {
            const text = [...node.childNodes].find(child => child.nodeType === Node.TEXT_NODE && child.textContent.trim());
            const range = document.createRange();
            range.selectNodeContents(text);
            const rect = range.getBoundingClientRect();
            const icon = node.querySelector('.codex-picto-menu-entity').getBoundingClientRect();
            const style = getComputedStyle(node);
            return {
              text: text.textContent.trim(),
              font: [style.fontFamily, style.fontSize, style.fontWeight, style.fontStyle,
                style.lineHeight, style.letterSpacing, style.textTransform],
              geometry: [rect.left - menu.left, rect.top - menu.top, rect.width, rect.height,
                icon.left - menu.left, icon.top - menu.top, icon.width, icon.height].map(value => value / scale),
            };
          }),
        };
      });
      assert.equal(frame.display, 'flex', `${width}px/${section}: the original Codex container is restored`);
      assert.ok(frame.characteristicIcons, `${width}px/${section}: all characteristic entries share the statistics pictogram`);
      assert.notEqual(frame.columnDisplay, 'contents', 'Content columns keep their original boxes');
      if (section === 'soul') assert.equal(frame.sideOrder, '2', 'Soul keeps its original right-hand Umbra column');
      if (section === 'profil') { profilePanel = frame.panelRect; profileMenu = frame.labels; }
      frame.labels.forEach((label, index) => {
        assert.deepEqual(label.font, profileMenu[index].font, `${width}px/${section}: ${label.text} keeps the Profile typography`);
        assert.ok(label.geometry.every((value, coordinate) => Math.abs(value - profileMenu[index].geometry[coordinate]) < .05),
          `${width}px/${section}: ${label.text} text and icon must not shift ${JSON.stringify({ before: profileMenu[index], after: label })}`);
      });
      if (section === 'attacks' || section === 'stat') assert.ok(Object.keys(profilePanel).every(key => Math.abs(profilePanel[key] - frame.panelRect[key]) < 1),
        JSON.stringify({ width, profilePanel, attackPanel: frame.panelRect }));
      assert.ok(frame.anchoredToRoot && frame.top >= 0 && Math.abs(frame.right - 50) < 1,
        `${width}px/${section}: only the menu uses a shared anchor ${JSON.stringify(frame)}`);
      assert.ok(Math.abs(frame.top + frame.height - frame.panelTop) < 1,
        `${width}px/${section}: the tabs touch the panel border ${JSON.stringify(frame)}`);
      assert.ok(Math.abs(frame.height - 36) < .01);
      assert.ok(Math.abs(frame.spacerHeight - 36) < .01, 'The original menu space above the content is retained');
      assert.ok(Math.abs(frame.width - 816) < .01, 'All devices share the same logical menu width');
      assert.ok(frame.buttons.length === 6 && frame.buttons.every(button => button.fits && Math.abs(button.height - 36) < .01
        && Math.abs(button.width - frame.buttons[0].width) < 1),
      'Six readable buttons with the same layout on every device');
      assert.ok(frame.buttons.every((button, index, buttons) => index === 0
        || Math.abs(button.left - buttons[index - 1].left - buttons[index - 1].width) < 1),
      'The six tabs are joined without gaps');
      await page.screenshot({ path: `outputs/codex-attacks-tests/frame-${width}-${section}.png` });
    }
  }
  console.log('PASS: stable menu text, icons and typography on six sections at 390, 844, 1280 and 1920px');
  for (const width of [1920, 390]) {
    await page.setViewportSize({ width, height: 900 });
    await page.locator('.codex-inner-menu:has(.codex-stat)').click();
    await page.waitForFunction(() => document.querySelector('.section-stats')?.dataset.navigationRestoring === 'false');
    const rail = await page.locator('.section-stats > .codex-colomn-1 .codex-entity-view').elementHandle();
    assert.deepEqual(await page.locator('.codex-stats-tabs > [data-mode]').evaluateAll(nodes => nodes.map(node => node.getAttribute('aria-label'))), ['Voir les Umbras', 'Voir les caractéristiques']);
    assert.equal(await page.locator('.codex-stats-details, .codex-stats-detail-panel, .codex-substat-tab--details').count(), 0);
    for (const mode of ['stat', 'umbra']) {
      await page.locator('.section-content.stats [data-mode="' + mode + '"]').click();
      assert.equal(await page.locator('.section-content.stats [data-mode="' + mode + '"]').getAttribute('aria-pressed'), 'true');
      assert.ok(await rail.evaluate(node => node.isConnected), 'Stats tab changes preserve the shared profile rail');
      await page.screenshot({ path: 'outputs/codex-attacks-tests/stats-' + mode + '-' + width + '.png' });
    }
    await page.locator('.codex-inner-menu:has(.codex-profil)').click();
    await page.locator('.codex-inner-menu:has(.codex-stat)').click();
    await page.waitForFunction(() => document.querySelector('.section-stats')?.dataset.navigationRestoring === 'false');
    assert.equal(await page.locator('.section-content.stats [data-mode="umbra"]').getAttribute('aria-pressed'), 'true',
      'Navigation memory restores the Umbras tab');
    await page.locator('.section-content.stats [data-mode="stat"]').click();
    assert.ok(await page.locator('.codex-stats-content > .codex-attack-stat-block').isVisible());
  }
  await page.evaluate(async () => {
    const { createCodexEntityScan } = await import('/js/ui/codex/index.js');
    document.querySelectorAll('.codex-entity-scan').forEach(node => node.remove());
    const host = document.querySelector('#game-windows .Game-UI .menu-map-container');
    const entity = window.__criticalHelperFixture;
    const codex = createCodexEntityScan(entity, host, `codex-entity_${entity.id}`);
    codex.querySelector('.codex-attacks').parentElement.click();
  });
  for (const viewport of [{ width: 1280, height: 900 }, { width: 390, height: 844 }]) {
    await page.setViewportSize(viewport);
    const panel = page.locator('.codex-attack-context .attack-critical-panel');
    await panel.scrollIntoViewIfNeeded();
    assert.equal(await panel.getAttribute('data-critical-nature'), 'magical-piercing');
    assert.ok(await panel.evaluate(node => node.scrollWidth <= node.clientWidth + 1));
    await page.screenshot({ path: `outputs/codex-attacks-tests/critical-spectral-${viewport.width}.png` });
  }
  await page.evaluate(async () => {
    const { createCodexEntityScan } = await import('/js/ui/codex/index.js');
    document.querySelectorAll('.codex-entity-scan').forEach(node => node.remove());
    const host = document.querySelector('#game-windows .Game-UI .menu-map-container');
    const owner = window.__piercingPropertyFixture;
    const { recomputeEntityStats } = await import('/js/entities/runtime.js');
    owner.baseStats = { ...owner.baseStats, criticalPower: 50, agility: 100, piercingDamage: 80 };
    recomputeEntityStats(owner, { equippedItems: [], persistEquipment: false, skipReverseArchetype: true });
    const codex = createCodexEntityScan(owner, host, `codex-entity_${owner.id}`);
    codex.querySelector('.codex-attacks').parentElement.click();
  });
  for (const viewport of [{ width: 1812, height: 900 }, { width: 1280, height: 900 }, { width: 390, height: 844 }]) {
    await page.setViewportSize(viewport);
    assert.ok(await page.locator('#game-version').isVisible(), 'Current release remains visible on desktop and mobile');
    await page.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done))));
    const sheet = page.locator('.codex-attack-context .attack-property-sheet');
    assert.equal(await sheet.locator('.attack-critical-metrics .stat-container').count(), 2);
    const geometry = await sheet.evaluate(root => ({
      overflow: root.scrollWidth - root.clientWidth,
      rowsFit: [...root.querySelectorAll('.stat-picto-valeur')].every(row => row.scrollWidth <= row.clientWidth + 1),
      groups: [...root.querySelectorAll('.attack-property-group')].map(group => group.getBoundingClientRect().top),
      theme: getComputedStyle(root).getPropertyValue('--property-accent').trim(),
    }));
    assert.ok(geometry.overflow <= 1 && geometry.rowsFit, JSON.stringify({ viewport, geometry }));
    assert.ok(geometry.groups.every(top => Math.abs(top - geometry.groups[0]) < 1), 'Effects are arranged horizontally');
    assert.equal(geometry.theme, '#ffd400');
    const restored = await sheet.evaluate(root => {
      const card = root.closest('.section-attaques').querySelector('.attack-details--codex');
      const metrics = [...root.querySelectorAll('.attack-critical-metrics .stat-container')].map(node => node.getBoundingClientRect());
      return {
        leftTitle: parseFloat(getComputedStyle(root.querySelector('.attack-context-title')).fontSize),
        mainTitle: parseFloat(getComputedStyle(card.querySelector('.attack-loot-name')).fontSize),
        values: [...root.querySelectorAll('.entite-stat')].map(node => parseFloat(getComputedStyle(node).fontSize)),
        directAttributes: card.querySelectorAll('.attack-text-container > .attack-attribute-row').length,
        framedMetrics: metrics.length === 2 && Math.abs(metrics[0].top - metrics[1].top) < 1 && metrics[0].right <= metrics[1].left,
      };
    });
    assert.equal(restored.directAttributes, 4, 'All four attack characteristics remain present');
    assert.ok(restored.framedMetrics, 'Critical statistics retain their original two-column cards');
    assert.equal(restored.leftTitle, 14);
    assert.ok(restored.mainTitle >= 16, 'Attack title leads the sheet');
    assert.ok(restored.values.every(size => size === 12 || size === 17), 'Critical metrics stand out from effect row values');
    const compactLayout = await sheet.evaluate(root => {
      const card = root.closest('.section-attaques').querySelector('.attack-details--codex');
      const rect = node => node.getBoundingClientRect();
      const rows = [...card.querySelectorAll('.attack-text-container > .attack-attribute-row')];
      const [role, target, range, nature] = rows.map(rect);
      const title = rect(card.querySelector('.attack-loot-name'));
      const control = rect(card.querySelector('.attack-heading .attack-enabled-control'));
      const image = rect(card.querySelector('.attack-image-container > .attack-img-complete > .attack-image-frame'));
      const gauge = rect(card.querySelector('.attack-mastery-gauge'));
      const speed = rect(card.querySelector('.attack-speed-summary'));
      const rate = rect(card.querySelector('.attack-rate-preview'));
      return {
        centeredImage: Math.abs((image.left + image.right - gauge.left - gauge.right) / 2) < 1,
        columns: Math.abs(role.top - range.top) < 1 && Math.abs(target.top - nature.top) < 1 && range.left > role.left,
        separator: getComputedStyle(rows[0]).borderRightWidth,
        activation: control.left >= title.right && Math.abs((control.top + control.bottom - title.top - title.bottom) / 2) < 1,
        separateSummary: Math.abs(rate.right - rect(card.querySelector('.attack-text-container')).right) < 1
          && speed.top >= rect(card.querySelector('.attack-text-container')).bottom - 1
          && card.querySelector('.attack-performance-summary').nextElementSibling.matches('.attack-more-details-reveal'),
        overflow: card.scrollWidth - card.clientWidth,
      };
    });
    assert.ok(compactLayout.centeredImage && compactLayout.columns && compactLayout.separator === '0px' && compactLayout.activation && compactLayout.separateSummary && compactLayout.overflow <= 1,
      JSON.stringify({ viewport, compactLayout }));
    await page.screenshot({ path: `outputs/codex-attacks-tests/properties-piercing-${viewport.width}.png` });
    if (viewport.width === 1812) {
      await sheet.screenshot({ path: 'outputs/codex-attacks-tests/properties-piercing-panel.png' });
      await page.locator('.attack-sheet').screenshot({ path: 'outputs/codex-attacks-tests/attack-sheet-piercing.png' });
    }
    const details = sheet.locator('.attack-critical-details');
    if (await details.count()) {
      await details.locator('summary').click();
      assert.equal(await details.getAttribute('open'), '');
      await sheet.evaluate(root => root._refreshStats(window.__piercingPropertyFixture));
      assert.equal(await details.getAttribute('open'), '', 'Refreshing stats keeps critical details expanded');
      assert.ok(await sheet.evaluate(root => root.scrollWidth <= root.clientWidth + 1));
      await page.screenshot({ path: `outputs/codex-attacks-tests/properties-piercing-details-${viewport.width}.png` });
      await details.locator('summary').click();
    }
  }
  await page.setViewportSize({ width: 1812, height: 900 });
  for (const [selector, label] of [['.attack-role-value', 'Rôle'], ['.attack-target-value', 'Cible'],
    ['.attack-range', 'Portée'], ['.attack-nature', 'Nature']]) {
    const source = page.locator('.attack-details--codex ' + selector).first();
    await source.locator('.attack-attribute-picto, .picto-stat').first().hover();
    const key = await source.getAttribute('data-helper-key');
    const helper = page.locator(`.stat-hover[data-helper-key="${key}"]`);
    await helper.waitFor({ state: 'visible' });
    assert.equal((await helper.locator('.stat-hover-header .umbra-description').textContent()).trim(),
      'Caractéristique d’attaque : ' + label);
    await page.screenshot({ path: `outputs/codex-attacks-tests/characteristic-${label}.png` });
    await page.mouse.move(0, 0);
    await page.evaluate(async () => (await import('/js/ui/statistics/helpers.js')).closeOpenHelpers());
  }
  const touchPage = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
  touchPage.on('pageerror', error => errors.push(error.message));
  await touchPage.addInitScript(() => {
    Element.prototype.requestFullscreen = async () => { throw new DOMException('Test refuses fullscreen', 'NotAllowedError'); };
  });
  await touchPage.goto(`http://127.0.0.1:${server.address().port}/`, { waitUntil: 'load' });
  await touchPage.locator('#game-windows .Game-UI').waitFor({ state: 'attached' });
  await touchPage.evaluate(async owner => {
    const { createCodexEntityScan } = await import('/js/ui/codex/index.js');
    const { entites } = await import('/js/entities/runtime.js');
    entites.splice(0, entites.length, owner);
    window.selectedArmyA = [owner];
    localStorage.setItem('selectedArmyA', JSON.stringify([owner]));
    document.querySelectorAll('.entitylootContainer, #black-overlay').forEach(node => node.remove());
    const host = document.querySelector('#game-windows .Game-UI');
    host.style.cssText = 'position:fixed;inset:0;z-index:2000000;display:block;background:#191414;';
    const menu = document.createElement('div');
    menu.className = 'menu-map-container';
    host.replaceChildren(menu);
    const codex = createCodexEntityScan(owner, menu, `codex-entity_${owner.id}`);
    codex.querySelector('.codex-attacks').parentElement.click();
  }, await page.evaluate(() => window.__piercingPropertyFixture));
  await touchPage.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done))));
  assert.equal(await touchPage.locator('#game-shell').getAttribute('data-rotated'), 'true', 'Touch portrait keeps automatic landscape');
  const touchSheet = touchPage.locator('.attack-property-sheet');
  assert.ok(await touchSheet.evaluate(root => root.scrollWidth <= root.clientWidth + 1));
  await touchPage.screenshot({ path: 'outputs/codex-attacks-tests/properties-piercing-touch-portrait.png' });
  const touchDetails = touchSheet.locator('.attack-critical-details');
  await touchDetails.locator('summary').tap();
  assert.equal(await touchDetails.getAttribute('open'), '', 'Critical details remain reachable by touch in automatic landscape');
  await touchPage.screenshot({ path: 'outputs/codex-attacks-tests/properties-piercing-touch-details.png' });
  for (const [view, label] of [[page, 'desktop'], [touchPage, 'mobile']]) {
    await view.evaluate(async () => {
      const { entites, entitesNestUp } = await import('/js/entities/runtime.js');
      const { createCodexEntityScan } = await import('/js/ui/codex/index.js');
      const { attackDetails } = await import('/js/data/attackList.js');
      const owner = structuredClone(entitesNestUp.find(entity => entity.name === 'Mouche asticoteuse'));
      owner.side = 'A';
      // Exercise the ornaments even for a level-one profile without native Umbras.
      Object.assign(owner.baseStats, { constitution: 10, vitality: 10, brutality: 10, vision: 10, esprit: 10 });
      (await import('/js/entities/runtime.js')).recomputeEntityStats(owner, { equippedItems: [], persistEquipment: false });
      owner.attackDetails = structuredClone([...attackDetails.slice(0, 5), attackDetails.find(a => a.functionName === 'carapace')]);
      entites.splice(0, entites.length, owner);
      window.selectedArmyA = [owner];
      localStorage.setItem('selectedArmyA', JSON.stringify([owner]));
      const host = document.querySelector('#game-windows .Game-UI');
      const menu = document.createElement('div'); menu.className = 'menu-map-container';
      host.replaceChildren(menu);
      const codex = createCodexEntityScan(owner, menu, `codex-entity_${owner.id}`);
      codex.querySelector('.codex-attacks').parentElement.click();
    });
    await view.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done))));
    const picker = view.locator('.section-content.attaques .attack-imgs.multi-attacks');
    const layout = await picker.evaluate(node => {
      const rect = node.getBoundingClientRect();
      const cards = [...node.children].map(card => card.getBoundingClientRect());
      const image = node.parentElement.querySelector('.attack-focus-visual .attack-img-complete')
        || [...node.parentElement.querySelectorAll('.attack-img-complete')].find(element => !node.contains(element));
      const mastery = node.parentElement.querySelector('.attack-mastery-label');
      const topInColumn = element => {
        let top = 0;
        for (let current = element; current && current !== node.parentElement; current = current.offsetParent) top += current.offsetTop;
        return top;
      };
      const rows = new Set([...node.children].map(card => card.offsetTop));
      return { count: cards.length, rows: rows.size, overflow: node.scrollWidth - node.clientWidth,
        aboveImage: topInColumn(node) + node.offsetHeight <= topInColumn(image) + 1,
        masteryBelowImage: topInColumn(mastery) >= topInColumn(image) + image.offsetHeight - 1,
        inside: cards.every(card => card.left >= rect.left - 1 && card.right <= rect.right + 1) };
    });
    assert.equal(layout.count, 6, label + ': all six attacks remain selectable');
    assert.equal(layout.rows, 2, label + ': picker uses two rows');
    assert.ok(layout.overflow <= 1 && layout.inside && layout.aboveImage && layout.masteryBelowImage, JSON.stringify(layout));
    const lastThumb = picker.locator('.attack-browser-thumb').last();
    const chosenKey = await lastThumb.getAttribute('data-attack-key');
    await lastThumb.locator('img.attack-image').click();
    assert.equal(await view.locator('.attack-details--codex').getAttribute('data-attack-key'), chosenKey);
    await picker.locator('.attack-browser-thumb[data-attack-key="carapace"] img.attack-image').click();
    assert.equal(await view.locator('.attack-details--codex .attack-target-value.domain-self').innerText(), 'Soi-même');
    assert.equal(await picker.locator('.attack-browser-thumb').count(), 6, 'Changing focus retains the picker');
    await view.evaluate(async () => (await import('/js/ui/statistics/helpers.js')).closeOpenHelpers());
    await view.mouse.move(0, 0);
    await view.screenshot({ path: `outputs/codex-attacks-tests/two-row-picker-${label}.png` });
    await view.locator('.codex-colomn-2 .codex-soul').click();
    await view.waitForFunction(() => [...document.querySelectorAll('.soul-umbras .umbra-ornement.lvl-3')]
      .every(ornament => ornament.querySelector('img')?.complete));
    const ornaments = await view.locator('.soul-umbras .umbra-ornement').evaluateAll(nodes => nodes.map(node => {
      const a = node.getBoundingClientRect(), b = node.parentElement.getBoundingClientRect();
      return { level: node.className, centered: Math.abs(a.x + a.width / 2 - b.x - b.width / 2) <= 1
        && Math.abs(a.y + a.height / 2 - b.y - b.height / 2) <= 1 };
    }));
    assert.ok(ornaments.length > 3 && ornaments.every(item => item.centered), label + ': ornaments centered on their icon: ' + JSON.stringify(ornaments));
    await view.screenshot({ path: `outputs/codex-attacks-tests/soul-ornaments-${label}.png` });
  }
  for (const [view, label] of [[page, 'desktop'], [touchPage, 'mobile']]) {
    await view.evaluate(async () => {
      const { entites, entitesNestUp } = await import('/js/entities/runtime.js');
      const { createCodexEntityScan } = await import('/js/ui/codex/index.js');
      const owner = structuredClone(entitesNestUp.find(entity => entity.attacks?.includes('profanation')));
      owner.side = 'A';
      entites.splice(0, entites.length, owner);
      window.selectedArmyA = [owner];
      localStorage.setItem('selectedArmyA', JSON.stringify([owner]));
      const host = document.querySelector('#game-windows .Game-UI');
      const menu = document.createElement('div'); menu.className = 'menu-map-container';
      host.replaceChildren(menu);
      const codex = createCodexEntityScan(owner, menu, `codex-entity_${owner.id}`);
      codex.querySelector('.codex-attacks').parentElement.click();
    });
    const card = view.locator('.attack-details--codex');
    const compact = await card.evaluate(root => {
      const top = node => { let y = 0; for (; node; node = node.offsetParent) y += node.offsetTop; return y; };
      const description = root.querySelector('.attack-description-wrapper');
      const summary = root.querySelector('.attack-performance-summary');
      const attributes = [...root.querySelectorAll('.attack-attribute-row')];
      const descriptionGap = top(description) - Math.max(...attributes.map(row => top(row) + row.offsetHeight));
      const effects = root.querySelector('.attack-effects-list');
      const summaryGap = top(summary) - top(effects) - effects.offsetHeight;
      const timings = root.querySelector('.attack-more-details-reveal');
      return { descriptionGap, summaryGap, timingGap: top(timings) - top(summary) - summary.offsetHeight,
        columns: getComputedStyle(root.querySelector('.attack-text-container')).gridTemplateColumns.split(' ').length,
        overflow: root.scrollWidth - root.clientWidth,
        rate: Boolean(root.querySelector('.attack-rate-preview:not([hidden])')) };
    });
    assert.ok(!compact.rate && compact.columns === 2 && compact.descriptionGap >= 0 && compact.descriptionGap <= 8
      && compact.summaryGap >= 0 && compact.summaryGap <= 8
      && compact.timingGap >= 0 && compact.timingGap <= 10 && compact.overflow <= 1,
      label + ': Profanation keeps no empty rate/distribution track: ' + JSON.stringify(compact));
    await view.screenshot({ path: `outputs/codex-attacks-tests/profanation-compact-${label}.png` });
    if (label === 'desktop') await view.locator('.attack-sheet').screenshot({ path: 'outputs/codex-attacks-tests/profanation-compact-sheet.png' });
    await view.locator('.attack-contribution-switch [data-mode="stats"]').click();
    assert.ok(await view.locator('.attack-applied-stats').evaluate(root => root.scrollWidth <= root.clientWidth + 1
      && [...root.querySelectorAll('.stat-picto-valeur')].every(row => row.scrollWidth <= row.clientWidth + 1)),
    label + ': grouped statistics fit the available width');
    await view.screenshot({ path: `outputs/codex-attacks-tests/profanation-stats-${label}.png` });
    await view.locator('.attack-umbra-panel').evaluate(async (root, { owner, attack }) => {
      const { createAttackUmbraPanel } = await import('/js/ui/attacks.js');
      root.replaceWith(createAttackUmbraPanel(owner, attack, { initialMode: 'stats' }));
    }, await page.evaluate(() => window.__groupedContributionFixture));
    assert.ok(await view.locator('.attack-applied-stats').evaluate(root => root.scrollWidth <= root.clientWidth + 1
      && [...root.querySelectorAll('.stat-picto-valeur')].every(row => row.scrollWidth <= row.clientWidth + 1)),
    label + ': all five speed rows and the other themes fit without horizontal overflow');
    await view.locator('.attack-submenu-umbra').screenshot({ path: `outputs/codex-attacks-tests/grouped-stats-${label}.png` });
  }
  for (const [view, label] of [[page, 'desktop'], [touchPage, 'mobile']]) {
    await view.evaluate(async () => {
      const { entites, enrichEntityStats } = await import('/js/entities/runtime.js');
      const { createCodexEntityScan } = await import('/js/ui/codex/index.js');
      const owner = enrichEntityStats({ id: 777030, name: 'Altérations', side: 'A', type: 'sbire', level: 1,
        attacks: ['venin'], baseStats: { HP: 100, will: 1, intelligence: 10, magicalDamage: 20, physicalDamage: 100 }, stuff: {} });
      for (const attack of owner.attackDetails) { attack.essenceSlots = []; attack.attacknature = []; }
      entites.splice(0, entites.length, owner);
      window.selectedArmyA = [owner];
      const host = document.querySelector('#game-windows .Game-UI');
      const menu = document.createElement('div'); menu.className = 'menu-map-container'; host.replaceChildren(menu);
      const codex = createCodexEntityScan(owner, menu, `codex-entity_${owner.id}`);
      codex.querySelector('.codex-attacks').parentElement.click();
      const { createAttackLightDescription } = await import('/js/ui/attacks.js');
      const { EFFECT_VISUALS } = await import('/js/data/effectVisuals.js');
      for (const compact of [false, true]) {
        const helper = createAttackLightDescription(owner.attackDetails[0], owner, { compact });
        if (!helper.querySelector('.effect-description[data-effect-name="poison"]')
          || helper.querySelector('.attack-light-amount, .attack-damage-summary')) {
          throw Error('Venin helpers should show the poison without a zero-damage impact');
        }
      }
      const compact = createAttackLightDescription({ ...owner.attackDetails[0], effets: ['poison', 'brulure', 'silence', 'heal'] }, owner, { compact: true });
      for (const row of compact.querySelectorAll('.effect-description')) {
        const visual = EFFECT_VISUALS[row.dataset.effectName];
        const image = row.querySelector('strong > .attack-effect-thumbnail');
        if (Boolean(image) !== Boolean(visual)) throw Error('Effect thumbnail follows the shared artwork catalogue');
        if (image && (!row.dataset.helperText.includes('attack-effect-thumbnail')
          || image.style.getPropertyValue('--effect-color') !== visual.color)) throw Error('Compact helper keeps its effect image and color');
      }
    });
    const poison = view.locator('.attack-details--codex .effect-description[data-effect-name="poison"]');
    assert.match(await poison.innerText(), /7 secondes[\s\S]*Dégâts sur la durée\s*:\s*17\b/,
      label + ': Venin shows the full poison amount over the duration reduced by Intelligence');
    assert.equal(await view.locator('.attack-details--codex .attack-description .attack-damage-summary').count(), 0,
      label + ': a poison-only projectile has no zero-damage impact row');
    const thumbnail = poison.locator('strong > .attack-effect-thumbnail');
    await thumbnail.evaluate(image => image.decode());
    const frame = await thumbnail.evaluate(async image => {
      const { EFFECT_VISUALS } = await import('/js/data/effectVisuals.js');
      const { cachedResourceUrl } = await import('/js/data/loaderList.js');
      return { correctSource: image.getAttribute('src') === cachedResourceUrl(EFFECT_VISUALS.poison.src),
        color: image.style.getPropertyValue('--effect-color'),
        width: image.offsetWidth, height: image.offsetHeight, border: getComputedStyle(image).borderTopWidth,
        first: image === image.parentElement.firstChild, loaded: image.naturalWidth > 0 };
    });
    assert.ok(frame.loaded && frame.first && frame.width === 24 && frame.height === 24 && frame.border === '1px'
      && frame.color === '#9be83c' && frame.correctSource, label + ': Poison has its small framed artwork before the name');
    assert.ok(await poison.evaluate(row => row.scrollWidth <= row.clientWidth + 1), label + ': effect description fits');
    const total = await view.locator('.attack-details--codex').evaluate(card => {
      const summary = card.querySelector('.attack-performance-summary');
      const rate = card.querySelector('.attack-text-container .attack-dps-preview');
      return { dps: rate.querySelector('.attack-dps-value')?.textContent,
        color: getComputedStyle(rate.querySelector('.attack-dps-value')).color,
        order: [...summary.children].map(node => node.className),
        aboveTimers: summary.nextElementSibling.matches('.attack-more-details-reveal') };
    });
    assert.ok(Number(total.dps?.replace(',', '.')) > 0 && total.order[0] === 'attack-speed-summary'
      && total.aboveTimers && total.color === 'rgb(228, 223, 213)',
      label + ': Venin displays readable total DPS in its frame and speed above the timers');
    const inertRows = view.locator('.attack-property-sheet .attack-nature-signature.inerte');
    assert.equal(await inertRows.count(), 2);
    assert.ok(await inertRows.evaluateAll(rows => rows.every(row => getComputedStyle(row).color === 'rgb(228, 223, 213)'
      && getComputedStyle(row).opacity === '1')), label + ': both inert nature effects have opaque, readable text');
    await poison.scrollIntoViewIfNeeded();
    await view.screenshot({ path: `outputs/codex-attacks-tests/venin-effects-${label}.png` });
    if (label === 'desktop') await view.locator('.attack-sheet').screenshot({ path: 'outputs/codex-attacks-tests/venin-effect-sheet.png' });
  }
  await touchPage.close();
  assert.deepEqual(errors, [], 'No browser runtime errors');
  console.log(reports.join('\n'));
  console.log('PASS: codex attack tab, settings, single/disabled states, inventory deep link and desktop/mobile layout');
} finally {
  await browser.close();
  await new Promise(resolve => server.close(resolve));
}
