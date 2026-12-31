import { gameStorage } from '../storage/sessionStorage.js';

// Entrée légère de l'index. Profiter du chargement des modules du jeu sur
// une partie vierge. Ne rien écrire avant la restauration de session.
let pending;
if (typeof Worker !== 'undefined' && !gameStorage.getItem('currentLevel') &&
    !gameStorage.getItem('worldmap_id') && !gameStorage.getItem('selectedArmyA') &&
    !gameStorage.getItem('GameStages')) pending = prepare();

// Le démarrage consomme le résultat une seule fois ou le libère si la
// session restaurée ne correspond finalement pas au choix du personnage.
export function takeStartingMap(mapId) {
    const task = pending;
    pending = undefined;
    if (mapId && typeof Worker !== 'undefined' && !gameStorage.getItem('GameStages')) {
        return { ...(task ?? prepare()), mapId };
    }
    task?.stop();
}

// Un seul tirage pour une nouvelle partie. Le chargement d'une sauvegarde
// et le retour de combat ne lancent jamais de génération spéculative.
function prepare() {
    const seed = Math.floor(Math.random() * 4294967296);
    let worker, timer, finish;
    const ready = new Promise(resolve => { finish = resolve; });
    function stop(result) {
        clearTimeout(timer);
        worker?.terminate();
        finish(result);
    }
    function fallback() {
        // Même graine sur le chemin synchrone, y compris si le navigateur
        // interdit les workers ou n'arrive pas à charger un des catalogues.
        console.warn('Préparation de la carte indisponible, reprise dans l’atlas.');
        stop();
    }
    try {
        worker = new Worker(new URL('./geographyWorker.js', import.meta.url));
        worker.onmessage = ({ data }) => stop(data);
        worker.onerror = event => { event.preventDefault(); fallback(); };
        worker.onmessageerror = fallback;
        timer = setTimeout(fallback, 15000);
        worker.postMessage(seed);
    } catch { fallback(); }
    return { seed, ready, stop };
}
