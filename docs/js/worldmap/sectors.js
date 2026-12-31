import { createCampaignTiles } from './campaignTiles.js';

// Une seule fenêtre de rendu pour l'atlas de la partie. Les pixels du voile
// d'exploration donnent les secteurs découverts, même sur une côte ou à une
// porte. On ne lit jamais les images du décor ni la brume de progression.
const SIDE = 576;
const MARGIN = 180;
// Ces planches font partie de toutes les fenêtres de terrain neuves.
// Les charger pendant le calcul du relief. Les planches propres aux
// biomes restent demandées à la découverte de ces secteurs uniquement.
export const initialSheets = new Set(['reliefArt','scenery','soilArt','fringeArt',
    'fringeGround','beltArt','peakArt','trackArt','earthTracks']);

export function revealedSectors(canvas, bounds) {
    const { width, height } = canvas;
    const alpha = canvas.getContext('2d').getImageData(0, 0, width, height).data;
    const known = new Set(), cols = Math.ceil(bounds.w / SIDE);
    for (let y = 0; y < height; y++) {
        const row = Math.floor(y * bounds.h / height / SIDE);
        for (let x = 0; x < width; x++) {
            if (alpha[(x + y * width) * 4 + 3] < 254)
                known.add(row * cols + Math.floor(x * bounds.w / width / SIDE));
        }
    }
    return known;
}

// Les dalles partagent leur repère avec la carte, jamais avec l'écran.
// Le débord absorbe un déplacement court et prépare les bords du prochain écran.
export function sectorWindow(terrain, view, map, reveal, complete) {
    const { bounds, cave } = terrain;
    const { x0, y0, w, h } = bounds;
    const cols = Math.ceil(w / SIDE), rows = Math.ceil(h / SIDE);
    const left = -view.x / view.z - MARGIN, top = -view.y / view.z - MARGIN;
    const right = left + map.clientWidth / view.z + 2 * MARGIN;
    const bottom = top + map.clientHeight / view.z + 2 * MARGIN;
    const tiles = [];
    for (let row = 0; row < rows; row++) for (let col = 0; col < cols; col++) {
        const key = row * cols + col;
        const x = x0 + col * SIDE, y = y0 + row * SIDE;
        if (!complete && (!reveal && !cave.known.has(key) || x >= right || x + SIDE <= left ||
            y >= bottom || y + SIDE <= top)) continue;
        tiles.push({ key, col, row, x, y, w: Math.min(SIDE, w - col * SIDE), h: Math.min(SIDE, h - row * SIDE) });
    }
    const inside = map.classList.contains('inside-cave') && !reveal;
    const selection = subset => sectorSelection(subset, bounds, inside, complete, reveal);
    const area = selection(tiles);
    const keepRoads = !reveal && map.dataset.render === 'tiles' && !map.classList.contains('new-terrain');
    const trails = terrain.trails.filter(t => {
        if (t.ink.state == null) return false;
        if (complete || (keepRoads && t.ink.canvas)) return true;
        // Inclure les deux points de contrôle de la courbe de Bézier.
        return area.intersects(t.ink.x, t.ink.y, t.ink.w, t.ink.h);
    });
    const key = [complete, reveal, inside, ...tiles.map(t=>t.key), '/', ...trails.map(t => t.a.id + '-' + t.b.id)].join(':');
    return { ...area, key, selection, total: cols * rows, trails, known:cave.known,
        projection:[terrain.seed,x0,y0,w,h].join('/'), scale:view.z>1 ? 2:1 };
}

function sectorSelection(tiles, {x0,y0,w,h}, inside, complete, reveal) {
    const cols = Math.ceil(w / SIDE), rows = Math.ceil(h / SIDE);
    const mask = new Set(tiles.map(t=>t.key));
    function intersects(x, y, width = 0, height = 0) {
        const col = Math.max(0, Math.floor((x - x0) / SIDE));
        const last = Math.min(cols - 1, Math.floor((x + width - x0) / SIDE));
        const end = Math.min(rows - 1, Math.floor((y + height - y0) / SIDE));
        for (let j = Math.max(0, Math.floor((y - y0) / SIDE)); j <= end; j++) {
            for (let i = col; i <= last; i++) if (mask.has(i + j * cols)) return true;
        }
        return false;
    }
    return { tiles, intersects, inside, complete, reveal, pixelRows };

    // Les secteurs sont déjà rangés de gauche à droite. Fusionner les voisins
    // avant le lavis évite de calculer chaque pixel des trous entre deux bras
    // explorés. Le même intervalle de colonnes sert à toute la bande.
    function pixelRows({a,d,e,f}, width, height) {
        const bands = new Map(), rows = Array(height);
        for (const tile of tiles) {
            const start = Math.max(0, Math.floor(tile.y * d + f));
            if (!bands.has(start)) {
                const end = Math.min(height, Math.ceil((tile.y + tile.h) * d + f));
                const spans = [];
                bands.set(start, spans);
                rows.fill(spans, start, end);
            }
            const spans = bands.get(start);
            const left = Math.max(0, Math.floor(tile.x * a + e));
            const right = Math.min(width, Math.ceil((tile.x + tile.w) * a + e));
            if (spans.length && spans.at(-1).right >= left) spans.at(-1).right = right;
            else spans.push({left, right});
        }
        return rows;
    }
}

// Une planche est demandée quand son terrain apparaît dans la fenêtre.
// La petite grille des familles suffit pour les sols. Les reliefs et les
// cours d'eau emploient la grille fine pour ne pas manquer un bras étroit.
export function localMaterials(area, terrain, project, floorType) {
    const { cols, rows, factor, surface, biome, distance, floor, bank, res, u0, v0 } = terrain;
    const ranks = new Set(), sheets = new Set(initialSheets);
    const unit = project(1,1);
    for (const tile of area.tiles) {
        const x0 = Math.max(0, Math.floor(((tile.x-96)/unit.x-u0)*res));
        const x1 = Math.min(cols-1, Math.ceil(((tile.x+tile.w+96)/unit.x-u0)*res));
        const y0 = Math.max(0, Math.floor(((tile.y-96)/unit.y-v0)*res));
        const y1 = Math.min(rows-1, Math.ceil(((tile.y+tile.h+96)/unit.y-v0)*res));
        for (let y=y0; y<=y1; y++) for (let x=x0; x<=x1; x++) {
            const i=x+y*cols;
            if (!(x%factor || y%factor)) {
                const k=x/factor+y/factor*(cols/factor);
                ranks.add(surface[k]);
                ranks.add(biome[k]);
            }
            if (distance[i]<6) sheets.add('seaArt');
            if (Math.abs(distance[i])<6) { sheets.add('coastArt'); sheets.add('cliffArt'); }
            if (bank[i]<4 || floor[i]===floorType.lake) sheets.add('riverArt');
            if (floor[i]>floorType.rock) sheets.add('fractureArt');
            if (floor[i]===floorType.crater) sheets.add('impactArt');
            if (floor[i]===floorType.lake) sheets.add('seaArt');
            if (floor[i]===floorType.lava) sheets.add('flowArt');
        }
    }
    if (ranks.has(7)) sheets.add('zelenArt');
    if (ranks.has(2) || ranks.has(3)) sheets.add('districtArt');
    if (ranks.has(3)) { sheets.add('wallArt'); sheets.add('pavingArt'); }
    if (area.inside || area.reveal && ranks.has(4)) sheets.add('calciteArt');
    if (!area.inside && !area.reveal) ranks.delete(4);
    return {ranks,sheets};
}

// La canopée forme la couche arrière, indépendante des bâtiments, des
// montagnes, des murs et des boutons. Même ordre de profondeur et cadrage
// que les vignettes CSS. Les petites surfaces sont peintes au zoom maximal.
// En vue globale admin, garder les gravures natives de l'atlas pour éviter
// d'allouer des textures à 200 % pour tout le continent.
export function paintWoodland(area, decor, image, trees) {
    if (!trees.length) return;
    const sw=image.naturalWidth/8, sh=image.naturalHeight/8;
    for (const t of area.tiles) {
        const batch=trees.filter(p=>p.x<t.x+t.w && p.x+p.w>t.x && p.y<t.y+t.h && p.y+p.h>t.y);
        if (!batch.length) continue;
        area.canvas('grove-'+t.x+'-'+t.y,decor,()=>{
            const x=Math.max(t.x, Math.floor(Math.min(...batch.map(p=>p.x))));
            const y=Math.max(t.y, Math.floor(Math.min(...batch.map(p=>p.y))));
            const right=Math.min(t.x+t.w, Math.ceil(Math.max(...batch.map(p=>p.x+p.w))));
            const bottom=Math.min(t.y+t.h, Math.ceil(Math.max(...batch.map(p=>p.y+p.h))));
            const canvas=document.createElement('canvas');
            canvas.className='landform grove';
            canvas.width=Math.ceil(2*(right-x));
            canvas.height=Math.ceil(2*(bottom-y));
            Object.assign(canvas.style,{left:x+'px',top:y+'px',width:right-x+'px',height:bottom-y+'px'});
            const ctx=canvas.getContext('2d');
            ctx.scale(canvas.width/(right-x),canvas.height/(bottom-y));
            for (const p of batch) {
                ctx.save();
                ctx.translate(p.x-x+(p.flip?p.w:0),p.y-y);
                ctx.scale(p.flip?-p.w:p.w,p.h);
                ctx.save();
                ctx.translate(.51,.79);
                ctx.scale(.49,.16);
                const shade=ctx.createRadialGradient(0,0,0,0,0,1);
                shade.addColorStop(0,'#21160f88');
                shade.addColorStop(1,'#21160f00');
                ctx.fillStyle=shade;
                ctx.fillRect(-1,-1,2,2);
                ctx.restore();
                ctx.drawImage(image,p.tile%8*sw,Math.floor(p.tile/8)*sh,sw,sh,0,0,1,1);
                ctx.restore();
            }
            return canvas;
        });
    }
}

// En dessin classique, conserver les canevas de la dernière fenêtre.
// Pour les tuiles, la session de campagne gère les deux plans déjà publiés.
// clear() retire la projection, sans perdre les tuiles de la partie en cours.
// On abandonne aussi les travaux en cours au départ vers un combat.
export function createSectorRenderer(map, paint) {
    const tiles = createCampaignTiles(map, SIDE);
    const guide = document.createElement('div');
    guide.className = 'sector-guide';
    guide.setAttribute('aria-hidden','true');
    map.querySelector('#world').append(guide);
    const count = map.parentElement.querySelector('#sector-count');
    let frame = 0, idle = 0, job, target, active, retained = new Map();
    function cancel() {
        cancelAnimationFrame(frame);
        if (idle) window.cancelIdleCallback(idle);
        idle = frame = 0;
        job?.return();
        tiles.cancel();
        job = null;
        target = null;
    }
    function advance() {
        idle = 0;
        if (!map.isConnected || !job) return;
        const {done, value} = job.next();
        if (done) {
            const {key, inside, reveal, saved} = target;
            active = {key, inside, reveal};
            retained = target.batch ? new Map() : saved;
            target = job = null;
            map.dataset.pending = 'false';
            return;
        }
        if (target.starting && window.scheduler?.yield) {
            // Pendant le premier affichage, le fondu du sélecteur peut
            // occuper chaque image. Laisser passer les entrées sans attendre
            // un créneau d'inactivité entre chaque étape de dessin.
            const pending = job;
            (value || window.scheduler.yield()).then(() => { if (job === pending) advance(); });
        } else if (value) {
            const pending = job;
            value.then(() => { if (job === pending) frame = requestAnimationFrame(advance); });
        } else if (window.requestIdleCallback) {
            idle = window.requestIdleCallback(advance,{timeout:60});
        } else frame = requestAnimationFrame(advance);
    }
    function* draw(area, tiled) {
        // Déplacer ou zoomer plusieurs fois dans la même image ne doit
        // démarrer que le dernier lot de travail.
        if (tiled) area.batch = tiles.start(area);
        yield* paint(area);
    }
    function update(area) {
        const tiled = tiles.enabled(area);
        if (tiled) area.key += '/tiles/' + area.scale;
        if (area.key === (target ?? active)?.key) return;
        cancel();

        const saved = new Map(), transfers = [];
        if (active && (area.inside !== active.inside || area.reveal !== active.reveal))
            map.classList.add('new-terrain');
        target = area;
        area.saved = saved;
        if (tiled) area.plan = tiles.plan(area);
        map.classList.toggle('session-view', !area.tiles.length || area.plan?.tasks.length === 0);
        area.canvas = (key, layer, draw) => {
            const previous = retained.get(key);
            if (previous) {
                const placeholder = document.createComment('');
                layer.append(placeholder);
                transfers.push([placeholder,previous]);
                saved.set(key,previous);
            } else {
                const canvas = draw();
                layer.append(canvas);
                saved.set(key,canvas);
            }
        };
        area.publish = () => {
            const outside = tiles.remember(area);
            for (const [slot,canvas] of transfers) slot.replaceWith(canvas);
            transfers.length = 0;
            map.dataset.sectors = String(area.tiles.length);
            map.dataset.total = String(area.total);
            count.textContent = (area.tiles.length + outside) + ' / ' + area.total + ' secteurs chargés' +
                (outside ? ' · ' + outside + ' hors champ' : '');
            guide.replaceChildren(...area.tiles.map(({x,y,w,h}) => {
                const tile = document.createElement('div');
                tile.className = 'map-sector';
                Object.assign(tile.style,{left:x+'px', top:y+'px', width:w+'px', height:h+'px'});
                return tile;
            }));
        };
        map.dataset.pending = 'true';
        job = draw(area, tiled);
        frame = requestAnimationFrame(advance);
    }
    function clear() {
        cancel();
        tiles.remember();
        active = null;
        retained = new Map();
        map.dataset.pending = 'false';
    }
    return { update, clear, suspend:tiles.cancel };
}
