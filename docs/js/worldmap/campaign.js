import { getOrCreateGameData, saveStageConfig } from '../storage/gameSession.js';
import { reserveGameIDs } from '../storage/identifiers.js';
import { loadFromLocalStorage, saveToLocalStorage } from '../storage/valueStorage.js';

// Profils de combat du jeu. Le sol de la carte et la scène du combat
// peuvent différer, par exemple pour une prison isolée dans la lande.
// Ordre : points, puissance moyenne, répétitions, variation, difficulté, seigneurs.
const encounters = {
    marecage: [25, 3, 4, 15, 1, 1],
    prison: [15, 3, 3, 10, 1, 0],
    desert: [40, 7, 2, 20, 0, 2],
    glacier: [60, 15, 1, 25, 5, 1],
    forest: [20, 5, 1, 25, 5, 0],
    village: [6, 2, 4, 2, 5, 0],
    grotte: [10, 2, 8, 2, 5, 0],
    lande: [7, 1, 8, 2, 5, 0],
    magma: [55, 1, 8, 2, 5, 0],
    citadelle: [25, 35, 8, 2, 5, 0],
    zelen: [20, 15, 8, 2, 5, 0],
    throne: [30, 2, 8, 2, 5, 0]
};

export function difficultyFor(point) {
    // Une enclave prend le budget de son hôte majoré du bonus de la zone.
    const [budget, moyennepower, maxutilisation, variation, difficulte, lord] =
        encounters[point.hostBiome] ?? encounters[point.combat];
    const totalpoints = Math.max(1, Math.round(budget * (1 + point.bonus / 100)));
    return { totalpoints, moyennepower, maxutilisation, variation, difficulte, lord };
}

export const readStages = () => loadFromLocalStorage('GameStages', { stages: [] });
export const writeStages = data => saveToLocalStorage('GameStages', data);

// Une génération par partie. La carte ne sérialise ni le terrain ni les
// armées. GameStages reste la seule source des victoires et des coffres.
export function openCampaign(mapId, { expedition, regions, settings }, initialSeed) {
    const data = readStages();
    const saved = data.campaign?.mapId === mapId ? data.campaign : null;
    const seed = saved?.seed ?? initialSeed ?? Math.floor(Math.random() * 4294967296);
    const { nodes, world } = expedition(seed);
    if (!saved) {
        const ids = reserveGameIDs(nodes.length - 1);
        const account = getOrCreateGameData();
        data.campaign = { mapId, seed, ids: [null, ...ids.map(String)], here: 0,
            light: settings.initialLight, maxLight: settings.maxLight, discovered: [] };
        for (const point of nodes.slice(1)) {
            const id = ids[point.id - 1];
            const scripted = point.id === 1;
            const type = scripted ? 'scripted' : 'randomized';
            const hostBiome = regions[point.host].classe;
            const level = difficultyFor({ ...point, hostBiome: point.bonus ? hostBiome : point.combat });
            saveStageConfig(point.combat, level, id, null, type, data);
            const stage = data.stages.at(-1);
            stage.levelName = point.place.title;
            if (point.kind === 'boss') data.campaign.throneId = stage.id;
            if (scripted) {
                stage.scripted_entites = { sbires: [{ serial: 1, level: 5 }], lords: [] };
                account.scriptedLevels.push(id);
            } else account.randomLevels.push(id);
            if (scripted || point.kind === 'beacon' || ['glacier', 'forest'].includes(point.combat)) stage.reward = 'chest';
            if (scripted || ['village','grotte','lande','magma','citadelle','zelen','throne'].includes(point.combat))
                stage.permanentReward = true;
            if (point.combat === 'desert') stage.surpriseAttack = 'sideA';
            if (point.combat === 'glacier') stage.surpriseAttack = 'sideB';
        }
        saveToLocalStorage('gameData', account);
        writeStages(data);
    }
    return { seed, world, nodes };
}

export function restoreProgress(game, view) {
    const { campaign, stages } = readStages();
    const byId = new Map(stages.map(stage => [String(stage.id), stage]));
    for (const n of game.nodes) {
        if (!n.id) continue;
        n.stage = byId.get(campaign.ids[n.id]);
        n.cleared = !!n.stage?.victory;
    }
    game.here = campaign.here;
    game.discovered = new Set(campaign.discovered);
    game.light = campaign.light;
    game.gate = null;
    if (campaign.zoom) view.z = campaign.zoom;
}

export function journeyState(game, zoom) {
    return { here: game.here, discovered: [...game.discovered], zoom };
}

// Une première exploration coûte un jour, même en cas de fuite. La victoire
// est déjà enregistrée à la sortie, y compris après un rechargement du plateau.
export function resolveArrival(stageId, fought) {
    const data = readStages(), state = data.campaign;
    if (!state?.pending || state.ids[state.pending.point] !== String(stageId)) return null;
    const { point, refuge, replay } = state.pending;
    delete state.pending;
    const stage = data.stages.find(stage => String(stage.id) === String(stageId));
    // Un lieu déjà conquis ne s'ouvre que depuis la position courante.
    const conquered = stage?.victory && state.here !== point;
    if (conquered) {
        state.here = point;
        state.light = Math.min(state.maxLight, state.light + 2);
    } else if (fought && stage && !stage.victory) {
        stage.statut = 'visited';
        state.light = Math.max(0, state.light - 1);
    }
    writeStages(data);
    if (replay || !stage || (!fought && !conquered)) return null;
    return { healingDays: state.light || refuge || conquered ? 1 : 0 };
}
