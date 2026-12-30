import { configureStageNavigation, launchLevel, createQuitButton, nextDay } from '../app/stages.js';
import { gameStorage, beginAdminSession } from '../storage/sessionStorage.js';
import { buildLevelHelper } from '../data/helpers.js';
import { getStageChests, getOrCreateStageChest, stageHasRewardChest } from '../storage/lootStorage.js';
import { getOrCreateGameID, getOrCreateWorldMapID, saveStageConfig } from '../storage/gameSession.js';
import { isAdminMode } from '../storage/playerState.js';
import { loadFromLocalStorage } from '../storage/valueStorage.js';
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

// Même lancement pour une case, une reprise après rechargement et l'atelier.
async function enterStage(id, journey = null) {
    if (stageLaunchPending || !id) return false;
    const data = readStages();
    const stage = data.stages.find(s => String(s.id) === String(id));
    if (!stage || (stage.level_type === 'admin' && !isAdminMode())) return false;
    stageLaunchPending = true;
    try {
        if (stage.level_type === 'admin') beginAdminSession();
        else cleanupAdminLevel();
        if (!stage.victory) stage.statut = 'visited';
        if (journey) Object.assign(data.campaign, journey);
        writeStages(data);
        surface?.atlas.suspend();
        const loaded = await launchLevel({
            levelId: stage.id, biome: stage.biome_serial,
            difficulty: stage.difficulty, surpriseAttack: stage.surpriseAttack
        });
        if (!loaded) return false;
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

function bindStageHelper(el, stage) {
    const { level_type: levelType, biome_serial: biome, id: storageId, statut, reward, permanentReward, difficulty } = stage;
    const show = () => {
        if (el.querySelector('.fightInfos')) return;
        const tip = document.createElement('div');
        tip.className = 'fightInfos';
        tip.innerHTML = buildLevelHelper({ levelType, biome, statut, reward, permanentReward,
            infosDisponibles: levelType === 'randomized', isAdminMode, ...difficulty, storageId });
        tip.appendChild(createArmyPowerSummary(() =>
            loadFromLocalStorage('ArmyB', { armies: {} }).armies?.['ArmyB_' + storageId]?.entities,
            'Power du niveau'));
        el.appendChild(tip);
    };
    const hide = () => el.querySelector('.fightInfos')?.remove();
    el.onmouseenter = el.onfocusin = show;
    el.onmouseleave = el.onfocusout = hide;
}

// Le trajet est mesuré par le graphe affiché. Seul nextDay gère
// les soins et les ressources des entités réelles.
function campaignController({ root, $, map, game, model, changeMap, render, location, sheltered, inFog,
                              travel, duration, access, view }) {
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
            button.textContent = regions[n.rank].name + ' · ' + n.place.title + ' · ' + duration(distance.get(n.id));
            button.onclick = () => { close(); travel(n); };
            return button;
        }));
        ways.hidden = false;
        $('returns').setAttribute('aria-expanded','true');
    };
    function resume() {
        close();
        restoreProgress(game, view);
        render(true);
    }
    function start() {
        const { seed, world, nodes } = openCampaign(root.dataset.mapId, model);
        root.dataset.seed = seed;
        Object.assign(game, { nodes, terrain: makeTerrain(nodes, world, seed) });
        map.dataset.landscape = world.template;
        $('landscape').textContent = landscapeNames[world.template];
        changeMap();
        resume();
    }
    function details(el, n, { locked, active, unknown }) {
        const button = el.querySelector('.place');
        button.removeAttribute('popovertarget');
        button.type = 'button';
        button.disabled = locked || (active && !n.id);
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
        if (n.cleared && !active) button.title = 'Rejoindre · ' + duration(access().get(n.id));
        else if (!unknown && !locked) bindStageHelper(el, stage);
    }
    function activate(n) {
        if (stageLaunchPending || !access().has(n.id) || !root.isConnected) return;
        if (n.cleared && n !== location()) return travel(n);
        if (!n.stage) return;
        return enterStage(n.stage.id, {
            ...journeyState(game, view.z),
            pending: { point: n.id, replay: n.cleared, refuge: sheltered(location()) }
        });
    }
    function arrive(n, path) {
        const healingDays = game.light ? path.length : path.filter(id => sheltered(game.nodes[id])).length;
        game.here = n.id;
        nextDay(path.length, { healingDays });
        const data = readStages();
        Object.assign(data.campaign, journeyState(game, view.z));
        writeStages(data);
    }
    function update(completed) {
        $('progress').textContent = game.nodes.some(n => n.kind === 'boss' && n.cleared)
            ? 'Trône conquis' : completed + ' / ' + (game.nodes.length - 1) + ' conquis';
        $('sight').textContent = inFog() ? 'Soins de marche suspendus' : $('sight').textContent;
    }
    return { start, resume, details, activate, arrive, update };
}

function createSurface(parent, mapId) {
    const root = document.createElement('section');
    root.className = 'worldmap campaign-map';
    root.dataset.mapId = mapId;
    root.innerHTML = `<div class="route-menu">
        <div class="route-title"><svg class="icon"><use href="#compass"/></svg>
        <div><h1 id="biome" aria-live="polite"></h1><small id="progress"></small></div></div>
        <button id="returns" aria-expanded="false" hidden><svg class="icon"><use href="#backtrack"/></svg>Retour</button>
        <div data-admin-power><button class="level-button admin route-admin" data-leveltype="admin">Atelier</button></div>
        <div class="journey-choices" hidden></div></div>`;
    parent.prepend(root);
    const atlas = mountCampaignMap(root, campaignController, { overlayPoint, overlayRect });
    return { root, atlas, mapId };
}

export function rebuildWorldMapLevelButtons() {
    const parent = document.getElementById('game-container');
    if (!parent || stageLaunchPending) return;
    window.levelRunning = 'worldmap';
    const mapId = String(getOrCreateWorldMapID());
    const saved = readStages().campaign;
    if (surface?.mapId === mapId && saved?.mapId === mapId && Number(surface.root.dataset.seed) === saved.seed) {
        if (!surface.root.isConnected) parent.prepend(surface.root);
        surface.atlas.resume();
        return;
    }
    surface?.atlas.suspend();
    surface?.root.remove();
    surface = createSurface(parent, mapId);
}

export function initializeWorldMapInterface() {
    if (!window.levelRunning || window.levelRunning === 'worldmap') rebuildWorldMapLevelButtons();
    PlayerArmyCodex();
    const label = document.getElementById('game-id-display');
    if (label) label.textContent = 'ID de la partie : ' + getOrCreateGameID();
}

configureStageNavigation(rebuildWorldMapLevelButtons, resolveArrival);
