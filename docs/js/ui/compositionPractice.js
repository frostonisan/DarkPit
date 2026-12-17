// This entry point runs in the disposable practice frame only. Establish a private
// storage session before importing any module that can write during initialization.
import { beginAdminSession } from '../storage/sessionStorage.js';
import { createFormation, dummyLimit, trainingSlot } from '../board/composition.js';
import { formatStatNumber } from '../data/helpers.js';
import { setDisplayText } from '../rendering/displayBatch.js';
import { getBoardGeometry } from '../rendering/boardAdapter.js';

document.addEventListener('beginPractice', async event => {
    try {
        const missingSheets = await startPractice(structuredClone(event.detail));
        window.frameElement?.dispatchEvent(new CustomEvent('practiceReady', { detail: { missingSheets } }));
    } catch (error) {
        console.error('Entraînement', error);
        window.frameElement?.dispatchEvent(new Event('practiceError'));
    }
}, { once: true });

function showDamageTotals(entities, hud, publishSummary) {
    // Dans le document jetable de l'essai, ancrer le compteur au-dessus du
    // sprite calibré, hors du conteneur retourné pour les unités de droite.
    const style = document.createElement('style');
    style.textContent = `
        .practice-damage {
            position: absolute; z-index: 230; pointer-events: none;
            left: calc(50% + var(--entity-visual-left));
            top: calc(var(--entity-foot-y) - var(--sprite-h) - var(--aura-stack-height) - 6px);
            transform: translate(-50%, -100%);
            display: flex; align-items: center; gap: 6px; padding: 2px 8px;
            border: 2px solid #ac8b5a; border-radius: 6px;
            background: #100e0bfa; color: #ffdf8b;
            font: bold 32px/1.05 'EB Garamond', serif;
            font-variant-numeric: tabular-nums; white-space: nowrap;
        }
        .practice-damage::before {
            content: ""; width: 24px; height: 24px;
            background: url("./media/assets/ui/picto-raw-damage.svg") center/contain no-repeat;
        }
        .practice-damage.received { border-color: #b65943; color: #ffb49a; }
        .practice-damage.received::before { filter: hue-rotate(-36deg); }
    `;
    document.head.append(style);

    let summaryFrame = null;
    function update(entity) {
        const counter = document.getElementById('practice-damage-' + entity.id);
        if (!counter) return;
        const amount = entity.isTrainingDummy
            ? entity.combatDetails?.damageReceived
            : hud.getLevelBattleStats(entity).totalDamage;
        const text = formatStatNumber(amount);
        if (counter.textContent === text) return;
        setDisplayText(counter, text);
        // Les dégâts reçus et infligés sont publiés séparément par le moteur.
        // Lire le bilan une fois les impacts de cette image résolus.
        if (amount > 0 && summaryFrame === null) {
            summaryFrame = requestAnimationFrame(() => {
                summaryFrame = null;
                publishSummary();
            });
        }
    }

    function mount(entity) {
        const host = document.getElementById('Box_Entite_' + entity.id)?.querySelector('.entitesContainer');
        if (!host || host.querySelector('.practice-damage')) return;
        const counter = document.createElement('span');
        counter.id = 'practice-damage-' + entity.id;
        counter.className = entity.isTrainingDummy ? 'practice-damage received' : 'practice-damage';
        counter.title = entity.isTrainingDummy ? 'Dégâts reçus' : 'Dégâts infligés';
        host.append(counter);
        update(entity);
    }

    entities.forEach(mount);
    const controller = new AbortController();
    const { signal } = controller;
    window.addEventListener('entitySceneCreated', ({ detail }) => mount(detail.entity), { signal });
    window.addEventListener('entityCombatStatsChanged', ({ detail }) => {
        // Un projectile peut signaler une copie de l'attaquant. Le point de
        // départ des statistiques du niveau appartient à l'entité du plateau.
        const unit = entities.find(candidate => candidate.id === detail.entity.id);
        if (unit) update(unit);
    }, { signal });
    window.addEventListener('stopPractice', () => {
        controller.abort();
        if (summaryFrame !== null) cancelAnimationFrame(summaryFrame);
    }, { once: true });
}

// Réserver la place de cinq chiffres dès le départ pour éviter de déplacer les
// compteurs à chaque impact. Parcourir les rangées du bas vers le haut.
function separateDamageTotals(counters) {
    const placed = [];
    for (const { node, rect } of counters.sort((a, b) => b.rect.top - a.rect.top)) {
        const x = rect.left + rect.width / 2;
        const halfWidth = 1.5 * rect.height;
        let y = rect.top;
        for (const other of placed) {
            if (Math.abs(x - other.x) < halfWidth + other.halfWidth) {
                y = Math.min(y, other.y - 1.12 * rect.height);
            }
        }
        placed.push({ x, y, halfWidth });
        if (y < rect.top) node.style.translate = `0 ${100 * (y - rect.top) / rect.height}%`;
    }
    return Math.min(...placed.map(counter => counter.y));
}

// Rapprocher les deux territoires dans la vue uniquement. Les cellules de
// rôle libres et toutes les parties d'une grande unité délimitent le front.
function closePracticeGap(grid) {
    const { cells, points } = getBoardGeometry(grid);
    const step = points.get(cells[1]).x - points.get(cells[0]).x;
    let allies = -Infinity, enemies = Infinity;
    for (const cell of cells) {
        if (!cell.classList.contains('occupied') && cell.dataset.role === 'neutre') continue;
        const { x } = points.get(cell);
        if (cell.classList.contains('SideA')) allies = Math.max(allies, x);
        if (cell.classList.contains('SideB')) enemies = Math.min(enemies, x);
    }
    // Garder au moins une colonne libre entre les fronts, sans écarter un duel déjà rapproché.
    const advance = Math.floor((enemies - allies) / step) - 2;
    if (advance > 0 && Number.isFinite(advance)) {
        grid.style.setProperty('--practice-advance', (advance * step / 2) + 'px');
    }
}

// Une seule mesure au lancement, après la projection normale du niveau.
// Les 78 cases restent jouables mais seules les positions occupées contraignent la caméra.
function framePractice(viewport) {
    const grid = document.getElementById('hexGrid');
    const scene = grid.closest('.board-global');
    const small = scene.querySelector('.background.small');
    if (small) closePracticeGap(grid);
    const counters = [];
    const bounds = [];
    for (const node of grid.querySelectorAll(':scope > .hex.occupied, .sprite-canvas, .hud-ingame, .practice-damage')) {
        const rect = node.getBoundingClientRect();
        if (!rect.width || !rect.height) continue;
        bounds.push(rect);
        if (node.classList.contains('practice-damage')) counters.push({ node, rect });
    }
    if (!bounds.length) return;
    const gridRect = grid.getBoundingClientRect();
    const gridWidth = grid.offsetWidth;
    if (!gridWidth || !gridRect.width) return;
    const left = Math.min(...bounds.map(rect => rect.left));
    const top = Math.min(...bounds.map(rect => rect.top), separateDamageTotals(counters));
    const right = Math.max(...bounds.map(rect => rect.right));
    const bottom = Math.max(...bounds.map(rect => rect.bottom));
    const { width, height } = viewport.effectViewport();
    const frame = viewport.screenEffectRect(gridRect);
    const units = viewport.screenEffectRect(new DOMRect(left, top, right - left, bottom - top));
    const margin = 52;
    // L'iframe peut montrer du décor au-dessus du cadre logique du jeu.
    const visibleTop = small ? viewport.screenEffectRect(new DOMRect(0, 0, innerWidth, innerHeight)).top : 0;
    const minHorizon = height * (small ? 0.17 : 0.18);
    const depth = units.bottom - frame.top;
    // Au premier rang, une grande créature et son compteur peuvent dépasser l’horizon.
    const zoom = Math.min(1, (width - 2 * margin) / units.width, (height - margin - minHorizon) / depth,
        small ? (height - visibleTop - 2 * margin) / units.height : 1);
    // La grille se projette autour de son centre horizontal, à la jonction du mur et du sol.
    const pivot = frame.left + frame.width / 2;
    const center = pivot + zoom * ((units.left + units.right) / 2 - pivot);
    const headroom = small ? margin - frame.top - zoom * (units.top - frame.top) : 0;
    const lift = Math.min(Math.max(0, headroom), height - margin - frame.top - zoom * depth);
    grid.style.scale = String(zoom);
    grid.style.translate = `${(width / 2 - center) * gridWidth / frame.width}px 0px`;
    if (lift) scene.style.translate = `0px ${lift}px`;
    document.dispatchEvent(new Event('projectileTargetsMoved'));
}

// Only the disposable practice frame owns these units. The player's party and
// unsaved placements stay in the parent, including when it has no ranged unit.
async function projectileSquad(catalog, model) {
    const [{ ATTACK_ESSENCE_COLORS, attackDetails }, { updateEntityAttackDefinition }, { formationArmy }] =
        await Promise.all([import('../data/attackList.js'), import('../combat/attackResolution.js'),
            import('../entities/armies.js')]);
    const template = catalog.entitesNest.find(unit => unit.serial === 8);
    const combinations = Object.values(ATTACK_ESSENCE_COLORS).reduce(
        (sets, color) => sets.concat(sets.map(set => [...set, color])), [[]]);
    const shooters = combinations.map((essences, index) => {
        const unit = model.enrichEntityStats({
            ...structuredClone(template), id: 'training-shooter-' + index, side: 'A', level: 5,
            statut: ['alive'], stats: {}, stuff: {}, resourceStocks: {}
        });
        const essenceSlots = (essences.length ? essences : [null]).map(color => ({ kind: 'open', color }));
        updateEntityAttackDefinition(unit, unit.attackDetails[0], { essences, essenceSlots }, attackDetails);
        return unit;
    });
    const draft = createFormation(null, shooters);
    return { army: formationArmy(shooters, draft), draft };
}

async function startPractice({ army, draft, targets, showProjectiles }) {
    if (!targets.length || targets.length > dummyLimit || new Set(targets).size !== targets.length
        || !targets.every(trainingSlot)) throw new Error('Placement des mannequins invalide');
    beginAdminSession();
    const [stages, game, session, storage, roster, catalog, model, board, renderer, hud, display, viewport, biome, loader] =
        await Promise.all([
            import('../app/stages.js'), import('../app/state.js'), import('../storage/gameSession.js'),
            import('../storage/valueStorage.js'), import('../entities/battleRoster.js'), import('../data/entityNest.js'),
            import('../entities/model.js'), import('../board/controller.js'), import('../rendering/entities.js'),
            import('../rendering/hud.js'), import('./display.js'), import('./viewport.js'), import('../biome/level.js'),
            import('../data/loaderList.js')
        ]);
    if (showProjectiles) ({ army, draft } = await projectileSquad(catalog, model));
    if (!window.frameElement) return;
    window.levelRunning = 'composition';
    window.currentStageId = 'composition';
    stages.configureBattleSystemsOnce();
    session.setCurrentLevel('composition');
    session.saveArmyComposition(draft);
    const dummies = targets.map((cell, index) => model.enrichEntityStats({
        ...structuredClone(catalog.trainingDummy), ...trainingSlot(cell), id: 'training-dummy-' + (index + 1),
        name: 'Mannequin ' + (index + 1), side: 'B', statut: ['alive'],
        stats: {}, stuff: {}, resourceStocks: {}
    }));
    for (const unit of army) {
        unit.side = 'A';
        unit.isDEAD = unit.hasFled = false;
        unit.statut = ['alive'];
        model.enrichEntityStats(unit);
        unit.stats.HP.current = unit.stats.HP.max;
    }
    const { entites } = roster;
    entites.splice(0, entites.length, ...army, ...dummies);
    storage.saveToLocalStorage('selectedArmyA', army);
    storage.saveToLocalStorage('ArmyB', { armies: { ArmyB_composition: { entities: dummies } } });
    hud.resetLevelBattleStats(entites);
    viewport.layoutGameShell();
    // The practice frame owns its biome and cache. Keep the parent soundtrack.
    const camp = biome.levelBiome.find(entry => entry.classe === 'homecamp');
    camp.sound = '';
    await loader.preloadResources([camp.background, camp.ground, camp.foreground]);
    if (!window.frameElement) return;
    document.dispatchEvent(new CustomEvent('biomeUpdated', { detail: camp.classe }));
    board.StageLoading();
    // Each shot keeps the artwork selected at launch. Finish decoding alongside
    // the units before starting the clock, even on a cold connection.
    const [missingSheets, draws] = await Promise.all([
        loader.preloadPracticeProjectiles(army),
        Promise.all(entites.map(unit => renderer.createEntiteInDOM(unit).spriteReady))
    ]);
    if (!window.frameElement) return;
    if (draws.some(result => !result?.loaded)) throw new Error('Sprite indisponible');
    board.getStyleProperties();
    board.calculerPointsHexagone();
    board.genererSvgHexagone();
    board.setupBoard(entites.length);
    // Dans cette vue sans interaction, cadrer le plateau dès la première image.
    display.resetParallaxView({ force: true });
    showDamageTotals(entites, hud, () => {
        const damage = army.reduce((sum, unit) => sum + hud.getLevelBattleStats(unit).totalDamage, 0);
        const received = dummies.map(unit => unit.combatDetails?.damageReceived || 0);
        window.frameElement?.dispatchEvent(new CustomEvent('practiceDamage', { detail: { damage, received } }));
    });
    framePractice(viewport);
    window.addEventListener('stopPractice', () => game.StopGame(), { once: true });
    game.startGame();
    return missingSheets;
}
