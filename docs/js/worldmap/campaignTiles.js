import { recordTileScene } from './tileScene.js';

// Le renderer des secteurs possède la seule fenêtre en mémoire (retained).
// Le worker garde sur disque 24 emplacements au plus, partagés entre les
// deux faces et les campagnes. Changer les gravures invalide la révision
// dans tilePainter.js. Aucun état de progression ne fait partie du dessin.
export function createCampaignTiles(map, side) {
    let available = typeof Worker !== 'undefined' && typeof OffscreenCanvas !== 'undefined' &&
        typeof createImageBitmap === 'function' && !!document.createElement('canvas').getContext('bitmaprenderer');
    let current;
    // En vue admin ou au-delà du budget des deux plans, conserver le rendu
    // natif. Aucun secteur caché n'est demandé pour remplir un rectangle.
    function enabled(area) {
        return available && !area.reveal && area.tiles.length &&
            2 * area.tiles.length * (side * area.scale) ** 2 <= 36e6;
    }
    function cancel() {
        current?.stop();
        current = null;
    }
    function start(area, previous) {
        const { scale, inside, saved, tiles } = area;
        const id = [area.projection,map.dataset.landscape,side,+inside].join('/');
        const tasks = [];
        const name = t => 'tile/' + id + '/' + t.key + '/' + scale;
        for (const tile of tiles) {
            const key = name(tile);
            if (previous.has(key)) saved.set(key, previous.get(key));
            else tasks.push({key, side, scale, inside, x:tile.x, y:tile.y,
                slot:tile.col%6 + 6*(tile.row%4)});
        }
        let worker, timer, resolve, stopped = false;
        const lookup = new Promise(done => { resolve = done; });
        const missing = () => tiles.filter(t => !saved.has(name(t)));
        function stop() {
            stopped = true;
            clearTimeout(timer);
            worker?.terminate();
            resolve();
        }
        function fallback(error) {
            if (stopped) return;
            console.warn('Carte par secteurs, retour au dessin classique', error);
            available = false;
            saved.clear();
            stop();
        }
        // Un navigateur sans stockage continue à peindre. Un worker qui
        // ne répond plus ne doit jamais bloquer les commandes de la carte.
        function monitor() {
            clearTimeout(timer);
            timer = setTimeout(() => fallback('délai de rendu dépassé'), 15000);
        }
        function receive({ key, layers }) {
            const pair = layers.map(bitmap => {
                const cv = document.createElement('canvas');
                cv.width = cv.height = side * scale;
                cv.className = 'scenery-tile';
                cv.style.width = cv.style.height = side + 'px';
                cv.getContext('bitmaprenderer').transferFromImageBitmap(bitmap);
                return cv;
            });
            saved.set(key, pair);
        }
        if (tasks.length) {
            try {
                worker = new Worker(new URL('./tilePainter.js', import.meta.url));
                worker.onerror = event => fallback(event.message);
                worker.onmessageerror = () => fallback('lecture des images');
                worker.onmessage = ({ data }) => {
                    if (stopped) return;
                    try {
                        if (data.error) return fallback(data.error);
                        if (data.finished) {
                            clearTimeout(timer);
                            worker.terminate();
                            return;
                        }
                        if (data.hits) data.hits.forEach(receive);
                        else receive(data);
                        if (data.hits || saved.size === tiles.length) {
                            clearTimeout(timer);
                            if (saved.size === tiles.length) timer = setTimeout(() => worker.terminate(), 15000);
                            resolve();
                        } else monitor();
                    } catch (error) { fallback(error); }
                };
                monitor();
                worker.postMessage({campaign:true,id,tasks});
            } catch (error) { fallback(error); }
        } else resolve();

        // Les limites SVG et les teintes CSS nécessitent une lecture dans
        // le document. Retirer le brouillon avant de céder la main, sans
        // remplacer la scène visible ni y inclure les chemins interactifs.
        const masks = new WeakMap();
        async function paint({decor, terrain, lavaLayer, images, byId}) {
            try {
                const draft = document.createElement('div');
                draft.style.visibility = 'hidden';
                draft.append(decor);
                byId('decor').append(draft);
                let recording;
                try {
                    recording = recordTileScene({decor:draft, terrain, lavaLayer, images, masks, byId});
                } finally { draft.remove(); }
                const message = await recording;
                if (stopped) {
                    for (const bitmap of message.bitmaps) bitmap.close();
                    return;
                }
                const done = new Promise(finish => { resolve = finish; });
                monitor();
                worker.postMessage({...message,campaign:true}, message.bitmaps);
                await done;
            } catch (error) { fallback(error); }
        }
        // Toutes les tuiles changent ensemble, y compris au retour d'un
        // niveau. Les pistes restent entre l'arrière-plan et les reliefs.
        function publish(decor) {
            const terrain = document.createElement('div');
            const {left,top,right,bottom} = area;
            Object.assign(terrain.style, {left:left+'px', top:top+'px', width:(right-left)+'px', height:(bottom-top)+'px'});
            for (const tile of tiles) {
                const [ground, front] = saved.get(name(tile));
                ground.style.left = tile.x-left+'px';
                ground.style.top = tile.y-top+'px';
                front.style.left = tile.x+'px';
                front.style.top = tile.y+'px';
                terrain.append(ground);
                decor.append(front);
            }
            return terrain;
        }
        current = { stop };
        return {lookup, masks, paint, publish, missing, stop, get failed() { return stopped; }};
    }
    return { enabled, start, cancel };
}
