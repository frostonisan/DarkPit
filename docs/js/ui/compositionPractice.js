// This entry point runs in the disposable practice frame only. Establish a private
// storage session before importing any module that can write during initialization.
import { beginAdminSession } from '../storage/sessionStorage.js';
import { dummyLimit, trainingSlot } from '../board/composition.js';

document.addEventListener('beginPractice', async event => {
    try {
        await startPractice(structuredClone(event.detail));
        window.frameElement?.dispatchEvent(new Event('practiceReady'));
    } catch (error) {
        console.error('Entraînement', error);
        window.frameElement?.dispatchEvent(new Event('practiceError'));
    }
}, { once: true });

// Une seule mesure au lancement, après la projection normale du niveau.
// Les 78 cases restent jouables mais seules les positions occupées contraignent la caméra.
function framePractice(viewport) {
    const grid = document.getElementById('hexGrid');
    const scene = grid.closest('.board-global');
    const bounds = [...grid.querySelectorAll(':scope > .hex.occupied, .sprite-canvas, .hud-ingame')]
        .map(node => node.getBoundingClientRect()).filter(rect => rect.width && rect.height);
    if (!bounds.length) return;
    const gridRect = grid.getBoundingClientRect();
    const gridWidth = grid.offsetWidth;
    if (!gridWidth || !gridRect.width) return;
    const left = Math.min(...bounds.map(rect => rect.left));
    const top = Math.min(...bounds.map(rect => rect.top));
    const right = Math.max(...bounds.map(rect => rect.right));
    const bottom = Math.max(...bounds.map(rect => rect.bottom));
    const { width, height } = viewport.effectViewport();
    const frame = viewport.screenEffectRect(gridRect);
    const units = viewport.screenEffectRect(new DOMRect(left, top, right - left, bottom - top));
    const margin = 52;
    const minHorizon = height * 0.18;
    const depth = units.bottom - frame.top;
    // Garder le zoom du niveau, sauf si l'écartement ou le dernier rang impose du recul.
    const zoom = Math.min(1, (width - 2 * margin) / units.width, (height - margin - minHorizon) / depth);
    // La grille se projette autour de son centre horizontal, à la jonction du mur et du sol.
    const pivot = frame.left + frame.width / 2;
    const center = pivot + zoom * ((units.left + units.right) / 2 - pivot);
    const lift = Math.min(0, height - margin - frame.top - zoom * depth);
    grid.style.scale = String(zoom);
    grid.style.translate = `${(width / 2 - center) * gridWidth / frame.width}px 0px`;
    if (lift) scene.style.translate = `0px ${lift}px`;
    document.dispatchEvent(new Event('projectileTargetsMoved'));
}

async function startPractice({ army, draft, targets }) {
    if (!targets.length || targets.length > dummyLimit || new Set(targets).size !== targets.length
        || !targets.every(trainingSlot)) throw new Error('Placement des mannequins invalide');
    beginAdminSession();
    const [stages, game, session, storage, roster, catalog, model, board, renderer, hud, display, viewport, biome] =
        await Promise.all([
            import('../app/stages.js'), import('../app/state.js'), import('../storage/gameSession.js'),
            import('../storage/valueStorage.js'), import('../entities/battleRoster.js'), import('../data/entityNest.js'),
            import('../entities/model.js'), import('../board/controller.js'), import('../rendering/entities.js'),
            import('../rendering/hud.js'), import('./display.js'), import('./viewport.js'), import('../biome/level.js')
        ]);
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
    // In this frame the decor has no second ambient soundtrack.
    const prison = biome.levelBiome.find(entry => entry.classe === 'prison');
    prison.sound = '';
    prison.hLimit = 0;
    document.dispatchEvent(new CustomEvent('biomeUpdated', { detail: prison.classe }));
    board.StageLoading();
    const draws = await Promise.all(entites.map(unit => renderer.createEntiteInDOM(unit).spriteReady));
    if (!window.frameElement) return;
    if (draws.some(result => !result?.loaded)) throw new Error('Sprite indisponible');
    board.getStyleProperties();
    board.calculerPointsHexagone();
    board.genererSvgHexagone();
    board.setupBoard(entites.length);
    // Dans cette vue sans interaction, cadrer le plateau dès la première image.
    display.resetParallaxView({ force: true });
    framePractice(viewport);
    document.addEventListener('entityTurnCompleted', () => {
        const damage = army.reduce((sum, unit) => sum + hud.getLevelBattleStats(unit).totalDamage, 0);
        const received = dummies.map(unit => unit.combatDetails?.damageReceived || 0);
        window.frameElement?.dispatchEvent(new CustomEvent('practiceDamage', { detail: { damage, received } }));
    });
    window.addEventListener('stopPractice', () => game.StopGame(), { once: true });
    game.startGame();
}
