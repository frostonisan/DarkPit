import { recordTileScene } from './tileScene.js';

// Au départ d'un combat ou pendant un glissement, le worker peut être
// interrompu avant d'avoir envoyé les PNG. Dans ce cas seulement, terminer
// la compression des deux plans à partir des pixels déjà publiés.
async function compact(entry) {
    if (entry.encoding) return;
    entry.encoding = true;
    try {
        const blobs = entry.images ?? await Promise.all(entry.pair.map(canvas =>
            new Promise(resolve => canvas.toBlob(resolve, 'image/png'))));
        if (!blobs.every(Boolean)) return;
        const images = await Promise.all(blobs.map(async blob => {
            const image = new Image();
            const url = URL.createObjectURL(blob);
            try {
                image.src = url;
                await image.decode();
                return image;
            } finally { URL.revokeObjectURL(url); }
        }));
        // Une nouvelle fenêtre a pu reprendre les canevas pendant l'encodage.
        if (entry.active) {
            entry.images = blobs;
            return;
        }
        entry.pair.forEach((canvas, i) => {
            images[i].className = canvas.className;
            images[i].style.cssText = canvas.style.cssText;
            canvas.replaceWith(images[i]);
        });
        entry.pair = images;
        entry.images = null;
    } catch {
        // En cas d'échec de conversion, les canevas originaux restent valides.
    } finally { entry.encoding = false; }
}

// Une session appartient à la surface de campagne. Au plus deux résolutions
// par secteur et par face, sans aucune entrée pour les aperçus administrateur.
// Les 24 emplacements sur disque restent indépendants pour un rechargement.
export function createCampaignTiles(map, side) {
    let available = typeof Worker !== 'undefined' && typeof OffscreenCanvas !== 'undefined' &&
        typeof createImageBitmap === 'function' && !!document.createElement('canvas').getContext('bitmaprenderer');
    let current;
    const session = new Map();
    const layers = [document.createElement('div'), document.createElement('div')];
    for (const layer of layers) {
        layer.className = 'session-tiles';
        layer.setAttribute('aria-hidden', 'true');
    }
    map.querySelector('#terrain').before(layers[0]);
    map.querySelector('#decor').after(layers[1]);
    // Garder les secteurs sortis du cadre dans le repère du monde, derrière
    // le voile. Une seule résolution par position. Aucun double mélange des
    // transparences quand le premier plan revient dans la fenêtre active.
    function remember(area) {
        const visible = new Set(area?.tiles.map(t => t.key));
        const outside = new Map();
        for (const [key, entry] of session) {
            entry.active = area?.saved.get(key) === entry;
            if (entry.active) continue;
            if (entry.pair[0] instanceof HTMLCanvasElement) compact(entry);
            if (!area || area.reveal || entry.inside !== area.inside || entry.projection !== area.projection ||
                visible.has(entry.tile.key) || !area.known.has(entry.tile.key)) continue;
            if (!outside.has(entry.tile.key) || entry.scale === area.scale) outside.set(entry.tile.key, entry);
        }
        // Ne pas détacher puis rattacher les images inchangées à chaque
        // franchissement de tuile. Les deux plans changent dans la même tâche.
        for (let i = 0; i < layers.length; i++) {
            const layer = layers[i];
            const wanted = new Set();
            for (const {tile, pair} of outside.values()) {
                const el = pair[i];
                wanted.add(el);
                if (el.parentNode === layer) continue;
                el.className = 'session-tile';
                el.style.left = tile.x + 'px';
                el.style.top = tile.y + 'px';
                layer.append(el);
            }
            for (const el of [...layer.children]) if (!wanted.has(el)) el.remove();
        }
        return outside.size;
    }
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
    // Identifier les images disponibles dès le déplacement. Le worker
    // ne démarrera qu'à la prochaine trame et uniquement pour les manques.
    function plan(area) {
        const { scale, inside, saved, tiles } = area;
        const id = [area.projection,map.dataset.landscape,side,+inside].join('/');
        const tasks = [];
        const name = t => 'tile/' + id + '/' + t.key + '/' + scale;
        for (const tile of tiles) {
            const key = name(tile);
            if (session.has(key)) saved.set(key, session.get(key));
            else tasks.push({key, side, scale, inside, x:tile.x, y:tile.y,
                slot:tile.col%6 + 6*(tile.row%4)});
        }
        return {id, name, tasks};
    }
    function start(area) {
        const { scale, inside, saved, tiles } = area;
        const {id, name, tasks} = area.plan;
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
        function receive({ key, layers, images }) {
            const pair = layers.map(bitmap => {
                const cv = document.createElement('canvas');
                cv.width = cv.height = side * scale;
                cv.className = 'scenery-tile';
                cv.style.width = cv.style.height = side + 'px';
                cv.getContext('bitmaprenderer').transferFromImageBitmap(bitmap);
                return cv;
            });
            saved.set(key, {pair, images, scale, inside, projection:area.projection});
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
                        if (data.images) {
                            saved.get(data.key).images = data.images;
                            return;
                        }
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
                const key = name(tile), entry = saved.get(key);
                entry.tile = tile;
                session.set(key, entry);
                const [ground, front] = entry.pair;
                ground.className = front.className = 'scenery-tile';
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
    return { enabled, plan, start, cancel, remember };
}
