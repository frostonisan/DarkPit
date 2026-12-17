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
    document.addEventListener('entityTurnCompleted', () => {
        const damage = army.reduce((sum, unit) => sum + hud.getLevelBattleStats(unit).totalDamage, 0);
        const received = dummies.map(unit => unit.combatDetails?.damageReceived || 0);
        window.frameElement?.dispatchEvent(new CustomEvent('practiceDamage', { detail: { damage, received } }));
    });
    window.addEventListener('stopPractice', () => game.StopGame(), { once: true });
    game.startGame();
}
