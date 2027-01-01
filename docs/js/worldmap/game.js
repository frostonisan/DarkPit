import { createSectorRenderer, initialSheets, localMaterials, paintWoodland, revealedSectors, sectorWindow } from './sectors.js';
import { configureStageNavigation, launchLevel, createQuitButton } from '../app/stages.js';
import { gameStorage, beginAdminSession } from '../storage/sessionStorage.js';
import { buildLevelHelper } from '../data/helpers.js';
import { getStageChests, getOrCreateStageChest, stageHasRewardChest } from '../storage/lootStorage.js';
import { getOrCreateGameID, getOrCreateWorldMapID, saveStageConfig } from '../storage/gameSession.js';
import { isAdminMode } from '../storage/playerState.js';
import { loadFromLocalStorage, saveToLocalStorage } from '../storage/valueStorage.js';
import { PlayerArmyCodex } from '../ui/codex/index.js';
import { createArmyPowerSummary } from '../ui/statistics/components.js';
import { overlayPoint, overlayRect } from '../ui/viewport.js';
import { entitesNestUp } from '../entities/catalog.js';
import { generateUniqueID } from '../storage/identifiers.js';
import { cleanupAdminLevel, initializeAdminLevel } from '../debug/admin.js';
import { openCampaign, readStages, restoreProgress, resolveArrival, journeyState, writeStages } from './campaign.js';

let stageLaunchPending = false;
// Une seule surface par partie, réutilisée au retour du plateau. Pendant
// le combat elle est détachée, sans animation ou surveillance de la taille.
let surface;

function dispatchPersistentStageChests(stageId) {
    const persistentChests = getStageChests(stageId, {
        includeDestroyed: true,
    });
    const detail = {
        stageId: String(stageId),
        chests: persistentChests,
        // Un coffre restauré ne doit jamais rejouer sa chute initiale.
        spawnMode: 'in-place',
    };

    // Le DOM du niveau est créé de façon asynchrone par launchLevel.
    // Plusieurs émissions garantissent la restauration sans F5, tandis que items/loot.js
    // déduplique les coffres par leur identifiant persistant.
    [0, 50, 150, 300, 600, 1000, 1500, 2200, 3200].forEach(delay => {
        setTimeout(() => {
            const activeStageId = String(
                window.currentStageId ??
                gameStorage.getItem('currentStageId') ??
                ''
            );

            // Un callback retardé d'un ancien niveau ne doit jamais injecter
            // ses coffres dans le niveau actuellement affiché.
            if (activeStageId !== String(stageId)) return;

            window.dispatchEvent(new CustomEvent('stageChestsLoaded', { detail }));
        }, delay);
    });
}

function configureFinishedLevelControls(stage) {
    if (!stage?.victory) return;

    const removeCombatControls = () => {
        const selectors = [
            '#startButton',
            '#fleeButton',
            '#escapeButton',
            '.start-button',
            '.fight-button',
            '.launch-fight-button',
            '.battle-start-button',
            '.flee-button',
            '.escape-button',
            '.run-away-button',
            '[data-action="start-fight"]',
            '[data-action="launch-combat"]',
            '[data-action="flee"]',
            '[data-action="escape"]'
        ];
        document.querySelectorAll(selectors.join(',')).forEach(control => control.remove());
    };

    removeCombatControls();
    createQuitButton();

    if (typeof MutationObserver !== 'undefined') {
        const observer = new MutationObserver(removeCombatControls);
        observer.observe(document.documentElement, { childList: true, subtree: true });
        setTimeout(() => observer.disconnect(), 3000);
    }
}

const replayHint = 'Rejouer le combat sans modifier la campagne';

// Dans la copie temporaire, conserver les adversaires tirés lors de la
// première visite. Le chargement normal recalcule leurs réserves à neuf.
function prepareAdminReplay(stage) {
    beginAdminSession();
    const armies = loadFromLocalStorage('ArmyB', { armies: {} });
    const enemies = armies.armies[stage.ArmyB_id]?.entities;
    if (!enemies?.length) return;
    for (const enemy of enemies) {
        enemy.statut = ['alive'];
        enemy.isDEAD = enemy.hasFled = false;
        enemy.hasDeathBeenLogged = enemy.hasAlreadyDeadBeenLogged = false;
        enemy.corpseConsumed = enemy.corpseDestroyed = false;
        enemy.stats = {};
        delete enemy.armorLayers;
        delete enemy.resourceStocks;
        delete enemy.extraLifeRegen;
        delete enemy.eternalLifeRegen;
    }
    saveToLocalStorage('ArmyB', armies);
}

// Même lancement pour une case, une reprise après rechargement et l'atelier.
async function enterStage(id, journey = null) {
    if (stageLaunchPending || !id) return false;
    const data = readStages();
    const stage = data.stages.find(s => String(s.id) === String(id));
    if (!stage || (stage.level_type === 'admin' && !isAdminMode())) return false;
    stageLaunchPending = true;
    try {
        const replay = journey?.pending?.replay && stage.victory && isAdminMode();
        if (replay) prepareAdminReplay(stage);
        if (stage.level_type === 'admin') beginAdminSession();
        else cleanupAdminLevel();
        if (journey) Object.assign(data.campaign, journey);
        writeStages(data);
        surface?.atlas.suspend();
        const loaded = await launchLevel({
            levelId: stage.id, biome: stage.biome_serial,
            difficulty: stage.difficulty, surpriseAttack: stage.surpriseAttack
        });
        if (!loaded || replay) return loaded;
        if (stage.level_type === 'admin') initializeAdminLevel(entitesNestUp);
        if (stageHasRewardChest(stage)) {
            getOrCreateStageChest(stage);
            dispatchPersistentStageChests(stage.id);
        }
        configureFinishedLevelControls(stage);
        return true;
    } finally {
        stageLaunchPending = false;
    }
}

export function launchCurrentLevelFromStorage() {
    return enterStage(gameStorage.getItem('currentStageId'));
}

function launchAdmin() {
    if (!isAdminMode() || stageLaunchPending) return;
    beginAdminSession();
    const id = generateUniqueID(), data = readStages();
    saveStageConfig('marecage', {}, id, null, 'admin', data);
    Object.assign(data.stages.at(-1), { adminTabs: ['entities','events'], levelName: 'Atelier' });
    writeStages(data);
    return enterStage(id);
}

function createStageHelper({ stage, threat }, region) {
    const tip = document.createElement('div');
    tip.className = 'fightInfos';
    if (isAdminMode()) {
        const { level_type: levelType, biome_serial: biome, id: storageId, statut, reward, permanentReward, difficulty } = stage;
        tip.innerHTML = buildLevelHelper({ levelType, biome, statut, reward, permanentReward,
            infosDisponibles: levelType === 'randomized', isAdminMode, ...difficulty, storageId });
        tip.appendChild(createArmyPowerSummary(() =>
            loadFromLocalStorage('ArmyB', { armies: {} }).armies?.['ArmyB_' + storageId]?.entities,
            'Power du niveau'));
        if (stage.victory) {
            const replay = document.createElement('small');
            replay.textContent = replayHint;
            tip.appendChild(replay);
        }
    } else {
        tip.classList.add('player-level-info');
        const title = document.createElement('strong');
        const feminine = ['lande', 'prison', 'grotte', 'forest', 'citadelle'].includes(region.classe);
        const article = region.classe === 'zelen' ? '' : feminine ? 'La ' : 'Le ';
        title.textContent = article + region.name;
        const status = stage.victory || stage.statut === 'finished' ? 'Conquis'
            : stage.statut === 'visited' ? 'Exploré' : 'Non exploré';
        const difficulty = threat === 0 ? 'facile' : threat === 1 ? 'moyen' : 'difficile';
        tip.append(title, `\n${status}\nCombat ${difficulty}`);
    }
    return tip;
}

function bindStageHelper(el, n, region) {
    const show = () => {
        if (el.classList.contains('touch-selected') || el.querySelector('.fightInfos')) return;
        el.appendChild(createStageHelper(n, region));
    };
    const hide = () => el.querySelector('.fightInfos')?.remove();
    el.addEventListener('mouseenter', show);
    el.addEventListener('mouseleave', hide);
    el.addEventListener('focusin', show);
    el.addEventListener('focusout', hide);
}

// La distance sert à classer les destinations. Un retour ne coûte aucun jour.
function campaignController({ root, $, map, game, model, changeMap, render, location, sheltered, inFog, clearTouchPreview,
                              travel, access, view, inspectMap, isOverview }) {
    const { regions, landscapeNames, makeTerrain } = model;
    const menu = root.querySelector('.route-menu');
    const ways = root.querySelector('.journey-choices');
    menu.querySelector('.route-admin').onclick = launchAdmin;
    const close = () => {
        ways.hidden = true;
        $('returns').setAttribute('aria-expanded','false');
    };
    root.addEventListener('keydown', e => { if (e.key === 'Escape') close(); });
    map.addEventListener('pointerdown', close);
    $('returns').onclick = () => {
        if (!ways.hidden) return close();
        const distance = access();
        const destinations = game.nodes.filter(n => n.cleared && n !== location() && distance.has(n.id));
        destinations.sort((a,b) => distance.get(a.id) - distance.get(b.id));
        ways.replaceChildren(...destinations.map(n => {
            const button = document.createElement('button');
            button.dataset.return = n.id;
            button.textContent = regions[n.rank].name + ' · ' + n.place.title + ' · Gratuit';
            button.onclick = () => { close(); travel(n); };
            return button;
        }));
        ways.hidden = false;
        $('returns').setAttribute('aria-expanded','true');
    };
    // Les essais de l'administrateur n'appellent ni openCampaign ni le
    // stockage. Une seule référence à la partie originale, même après
    // plusieurs tirages. Les secteurs sont libérés en changeant de carte.
    const tools = root.querySelector('.atlas-tools');
    const full = $('generate-all'), reveal = $('reveal-map'), grid = $('sector-toggle');
    let original = null;
    let admin = false;
    const canOpenDirectly = n => admin && !original && !!n.stage;
    function inspect(mode) {
        close();
        if (!mode && original) {
            Object.assign(game, original.game);
            map.dataset.landscape = original.landscape;
            $('landscape').textContent = landscapeNames[original.landscape];
            original = null;
            changeMap();
        }
        root.classList.toggle('atlas-inspection', !!mode);
        full.setAttribute('aria-pressed', String(mode === 'complete'));
        reveal.setAttribute('aria-pressed', String(mode === 'reveal'));
        $('leave-preview').hidden = !mode;
        inspectMap(mode);
    }
    function showGrid(on) {
        map.classList.toggle('sector-grid', on);
        grid.setAttribute('aria-pressed', String(on));
    }
    function adminChanged(event) {
        clearTouchPreview();
        root.querySelectorAll('.fightInfos').forEach(tip => tip.remove());
        admin = isAdminMode();
        tools.hidden = !admin;
        if (!admin) showGrid(false);
        if (!admin && isOverview()) inspect(null);
        else if (event) render();
    }
    tools.onclick = event => {
        if (!isAdminMode() || stageLaunchPending || !root.isConnected) return;
        const button = event.target.closest('button');
        if (button === full || button === reveal) {
            inspect(button.getAttribute('aria-pressed') === 'true' ? null : button === full ? 'complete' : 'reveal');
        } else if (button === grid) {
            showGrid(!map.classList.contains('sector-grid'));
        } else if (button === $('leave-preview')) {
            inspect(null);
        } else if (button === $('sample-map')) {
            const seed = Math.floor(Math.random() * 4294967296);
            const { nodes, world } = model.expedition(seed, map.dataset.landscape);
            const terrain = makeTerrain(nodes, world, seed);
            original ??= { game: { ...game }, landscape: map.dataset.landscape };
            Object.assign(game, { terrain, nodes, here: 0, gate: null, discovered: new Set() });
            map.dataset.landscape = world.template;
            $('landscape').textContent = landscapeNames[world.template];
            changeMap();
            inspect('complete');
        }
    };
    root.addEventListener('keydown', event => {
        if (event.key === 'Escape' && isOverview()) inspect(null);
    });
    function suspend() {
        window.removeEventListener('adminModeChanged', adminChanged);
        showGrid(false);
        if (isOverview()) inspect(null);
    }
    function resume() {
        window.addEventListener('adminModeChanged', adminChanged);
        adminChanged();
        if (isOverview()) inspect(null);
        close();
        restoreProgress(game, view);
        render(true);
    }
    function start(initialSeed, prepared) {
        const { seed, world, nodes } = openCampaign(root.dataset.mapId, model, initialSeed, prepared);
        root.dataset.seed = seed;
        const terrain = prepared?.nodes === nodes ? prepared.terrain : makeTerrain(nodes, world, seed);
        Object.assign(game, { nodes, terrain });
        map.dataset.landscape = world.template;
        $('landscape').textContent = landscapeNames[world.template];
        changeMap();
        resume();
    }
    function details(el, n, { locked, active, unknown, direct }) {
        const button = el.querySelector('.place');
        button.removeAttribute('popovertarget');
        button.type = 'button';
        button.disabled = (isOverview() && !direct) || locked || (active && !n.id);
        if (isOverview()) {
            button.title = regions[n.environment].name + ' · ' + n.place.title;
            if (direct && n.cleared) button.title += ' · ' + replayHint;
        }
        if (!n.stage) return;
        const stage = n.stage;
        el.classList.add('LevelButton', stage.level_type);
        button.classList.add('level-button', stage.level_type, stage.statut);
        Object.assign(button.dataset, {
            leveltype: stage.level_type, storageid: stage.id, biome: stage.biome_serial,
            statut: stage.statut, ...stage.difficulty
        });
        if (stage.reward) button.dataset.reward = stage.reward;
        if (stage.permanentReward) button.dataset.permanentReward = 'true';
        if (isOverview()) return;
        if (n.cleared && !active && !direct) button.title = 'Rejoindre gratuitement';
        else if (!unknown && !locked) bindStageHelper(el, n, regions[n.environment]);
    }
    const isReturn = n => n.cleared && n !== location();
    // Au toucher, garder la fiche hors des voiles et à taille fixe, même
    // après rotation du téléphone. Laisser le repère libre pour confirmer.
    function touchInfo(site, n) {
        const tip = site.querySelector('.fightInfos') ?? createStageHelper(n, regions[n.environment]);
        tip.classList.add('touch-level-info');
        if (!n.cleared) {
            const hint = document.createElement('small');
            hint.className = 'touch-combat-hint';
            hint.textContent = 'Appuyer à nouveau pour combattre';
            tip.appendChild(hint);
        }
        map.appendChild(tip);
        const area = overlayRect(map, map), pin = overlayRect(map, site.querySelector('.place'));
        const width = tip.offsetWidth, height = tip.offsetHeight;
        const left = pin.left - area.left - width - 12, right = pin.right - area.left + 12;
        const west = left >= 8 && (site.classList.contains('west') || right + width > area.width - 8);
        const top = pin.top - area.top + (pin.height - height) / 2;
        tip.style.left = (west ? left : right) + 'px';
        tip.style.top = Math.max(8, Math.min(top, area.height - height - 8)) + 'px';
        return tip;
    }
    function activate(n) {
        if (stageLaunchPending || !root.isConnected || original) return;
        if (canOpenDirectly(n)) {
            if (!isAdminMode()) return;
            // Restaurer le zoom de la partie avant d'enregistrer le trajet.
            if (isOverview()) inspect(null);
        } else {
            if (isOverview() || !access().has(n.id)) return;
            if (isReturn(n)) return travel(n);
        }
        if (!n.stage) return;
        return enterStage(n.stage.id, {
            ...journeyState(game, view.z),
            pending: { point: n.id, replay: n.cleared, refuge: sheltered(location()) }
        });
    }
    function arrive(n) {
        game.here = n.id;
        const data = readStages();
        Object.assign(data.campaign, journeyState(game, view.z));
        writeStages(data);
    }
    function update(completed) {
        if (isOverview()) {
            $('biome').textContent = original ? 'Carte d’essai' : 'Carte de la partie';
            $('progress').textContent = landscapeNames[map.dataset.landscape] + ' · ' + (game.nodes.length - 1) + ' cases';
            return;
        }
        $('progress').textContent = game.nodes.some(n => n.kind === 'boss' && n.cleared)
            ? 'Trône conquis' : completed + ' / ' + (game.nodes.length - 1) + ' conquis';
        if (inFog()) $('sight').textContent = 'Récupération quotidienne suspendue';
    }
    return { start, resume, suspend, canOpenDirectly, details, touchInfo, activate, arrive, update };
}

function createSurface(parent, mapId, preparation) {
    const root = document.createElement('section');
    root.className = 'worldmap campaign-map';
    root.dataset.mapId = mapId;
    root.innerHTML = `<div class="route-menu">
        <div class="route-title"><svg class="icon"><use href="#compass"/></svg>
        <div><h1 id="biome" aria-live="polite"></h1><small id="progress"></small></div></div>
        <button id="returns" aria-expanded="false" hidden><svg class="icon"><use href="#backtrack"/></svg>Retour</button>
        <div data-admin-power><button class="level-button admin route-admin" data-leveltype="admin">Atelier</button></div>
        <div class="journey-choices" hidden></div></div>
        <div class="atlas-tools" data-admin-power hidden>
            <button type="button" id="generate-all" aria-pressed="false">Générer la carte entière</button>
            <button type="button" id="reveal-map" aria-pressed="false" title="Masquer les brouillards à l’échelle actuelle">Révéler la carte</button>
            <button type="button" id="sector-toggle" aria-pressed="false">Secteurs</button>
            <button type="button" id="sample-map" title="Carte d’essai indépendante de la partie">Nouvelle génération</button>
            <button type="button" id="leave-preview" hidden>Retour à la partie</button>
        </div>
        <div class="map-status" role="status"><span>Génération du terrain…</span><output id="sector-count"></output></div>`;
    parent.prepend(root);
    const atlas = mountCampaignMap(root, campaignController, {
        overlayPoint, overlayRect, createSectorRenderer, localMaterials, paintWoodland, revealedSectors, sectorWindow,
        preparation, initialSheets
    });
    return { root, atlas, mapId };
}

export function rebuildWorldMapLevelButtons(preparation) {
    const parent = document.getElementById('game-container');
    if (!parent || stageLaunchPending) return preparation?.stop();
    window.levelRunning = 'worldmap';
    const mapId = String(getOrCreateWorldMapID());
    const saved = readStages().campaign;
    if (preparation && (preparation.mapId !== mapId || saved?.mapId === mapId)) {
        preparation.stop();
        preparation = undefined;
    }
    if (surface?.mapId === mapId && saved?.mapId === mapId && Number(surface.root.dataset.seed) === saved.seed) {
        if (!surface.root.isConnected) parent.prepend(surface.root);
        surface.atlas.resume();
        return;
    }
    surface?.atlas.suspend();
    surface?.root.remove();
    surface = createSurface(parent, mapId, preparation);
}

export function initializeWorldMapInterface(preparation) {
    if (!window.levelRunning || window.levelRunning === 'worldmap') rebuildWorldMapLevelButtons(preparation);
    else preparation?.stop();
    PlayerArmyCodex();
    const label = document.getElementById('game-id-display');
    if (label) label.textContent = 'ID de la partie : ' + getOrCreateGameID();
}

configureStageNavigation(rebuildWorldMapLevelButtons, resolveArrival);
