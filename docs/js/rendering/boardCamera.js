import { effectViewport } from '../ui/viewport.js';
import { notifyTargetGeometryChanged } from './projectileGeometry.js';

// Coordonnées de la scène en unités logiques, avant l'adaptation par game-shell.
// Le centre du plateau est l'origine. En CSS, Y va vers la corniche et Z vers le haut.
const FOCAL = 1260;
const DISTANCE = 2176;
const DEG = Math.PI / 180;
const PITCH = 22;
const MIN_PITCH = 8;
const LOW = 560, NORMAL = 800;
const DOWN = 25, UP = 40;
const NORMAL_DEPTH = NORMAL * Math.sin(PITCH * DEG) + DISTANCE * Math.cos(PITCH * DEG);
const NORMAL_VERTICAL = NORMAL * Math.cos(PITCH * DEG) - DISTANCE * Math.sin(PITCH * DEG);
const TRAVEL_MS = 4000;
const cameras = new WeakMap();
const mix = (a, b, t) => a + (b - a) * t;
const smooth = t => t * t * (3 - 2 * t);

// Courbe CSS ease de la caméra classique. Inverser le temps de la Bézier
// (.25, .1, .25, 1) une seule fois par image pour toutes les faces.
function ease(time) {
    let u = time;
    for (let i = 0; i < 5; i++) {
        const x = u * (.75 + u * (u - .75));
        u -= (x - time) / (.75 + u * (3 * u - 1.5));
    }
    return u * (.3 + u * (2.4 - 1.7 * u));
}

// Déplacement du milieu des cases relevé en caméra 1 sur le terrain moyen
// (676 px logiques). Les deux changements de cadrage sont à -1 et +16.
// Seules les destinations utilisent ces repères, jamais une image en transit.
const framing = [
    [-25, 42], [-15, 86], [-5, 122], [-1, 133], [0, 0],
    [1, 2.65], [5, 12], [10, 21.5], [15, 28], [16, -52], [25, -47], [40, -52]
];
function panAt(step) {
    for (let i = 1; i < framing.length; i++) {
        const [end, y] = framing[i];
        if (step > end) continue;
        const [start, previousY] = framing[i - 1];
        return mix(previousY, y, (step - start) / (end - start));
    }
    return framing.at(-1)[1];
}

export function boardCameraMode(biome) {
    if (biome?.camera === 1 || biome?.camera === 2) return biome.camera;
    return [biome?.underground, biome?.deepBackground].some(
        value => typeof value === 'string' && value.trim()
    ) ? 2 : 1;
}

// Une lecture par reconstruction, jamais pendant la rotation. Les rangées
// décalées et la redistribution hLimit rendent rows * cols insuffisant.
function measure(grid) {
    const cells = grid.querySelectorAll(':scope > .hex');
    if (!cells.length) return null;
    const w = cells[0].offsetWidth, h = cells[0].offsetHeight;
    if (!w || !h) return null;
    let left = Infinity, top = Infinity, right = -Infinity, bottom = -Infinity;
    for (const cell of cells) {
        const x = parseFloat(cell.style.left), y = parseFloat(cell.style.top);
        left = Math.min(left, x);
        right = Math.max(right, x + w);
        top = Math.min(top, y);
        bottom = Math.max(bottom, y + h);
    }
    const { width, height } = effectViewport();
    const scale = Math.min(2080 / (right - left), 900 / (bottom - top));
    const span = (right - left) * scale, depth = (bottom - top) * scale;
    // Marge supplémentaire pendant la bascule pour les coins les plus proches.
    const high = Math.ceil(FOCAL * Math.max(span / (.862 * width), depth / (.88 * height)));
    const half = depth / 2;
    const center = projectedCenter(half, 90 - PITCH, NORMAL_DEPTH, NORMAL_VERTICAL);
    return { width, height, scale, x: (left + right) / 2, y: (top + bottom) / 2,
        high, half, center };
}

function projectedCenter(half, tilt, depth, vertical) {
    const z = half * Math.sin(tilt * DEG);
    const y = half * Math.cos(tilt * DEG);
    return FOCAL * .5 * ((vertical + y) / (depth - z) + (vertical - y) / (depth + z));
}

function downwardPitch(steps) {
    return PITCH - steps / (1 + (steps - 1) / 16);
}

// Conserver la sensibilité de départ et rejoindre la butée basse sur les dix derniers crans.
function poseAt(view, step) {
    const above = Math.max(0, (step - 15) / (UP - 15));
    const overhead = smooth(above);
    const extraDip = (downwardPitch(DOWN) - MIN_PITCH) * smooth(Math.max(0, (-step - (DOWN - 10)) / 10));
    const pitch = step < 0 ? downwardPitch(-step) - extraDip
        : PITCH + step + (90 - PITCH - UP) * overhead;
    const scale = step < 0 ? .65 / .7 : 1;
    const depth = mix(NORMAL_DEPTH / scale, view.high, overhead);
    const center = (view.center + panAt(step) * view.height / 676) * (1 - overhead);
    return { step, tilt: 90 - pitch, depth, center };
}

function heightAt(view, step) {
    return NORMAL + step * (step < 0 ? (NORMAL - LOW) / DOWN : (view.high - NORMAL) / UP);
}

function stepAt(view, y) {
    const step = y < NORMAL ? (y - NORMAL) * DOWN / (NORMAL - LOW)
        : (y - NORMAL) * UP / (view.high - NORMAL);
    return Math.max(-DOWN, Math.min(UP, step));
}

function project(view, pose) {
    const { grid, root, width, height, half } = view;
    const { tilt, depth, center, step } = pose;
    // Recadrer après la projection comme le déplacement de .board en caméra 1.
    // Le panoramique ne doit pas changer la hauteur apparente de la dalle.
    const vertical = NORMAL_VERTICAL * Math.min(1, tilt / (90 - PITCH));
    const screenY = height / 2 + center - projectedCenter(half, tilt, depth, vertical);
    // La division perspective est faite par le navigateur, avec les mêmes
    // sommets pour la grille interactive, la dalle, sa tranche et ses appuis.
    root.style.setProperty('--board-projection',
        `translate(${width / 2}px, ${screenY}px) perspective(${FOCAL}px) ` +
        `translate3d(0, ${vertical}px, ${FOCAL - depth}px) rotateX(${tilt}deg)`);
    if (tilt !== view.pose?.tilt) root.style.setProperty('--board-facing', `${-tilt}deg`);
    if (view.foreground) {
        const opacity = String(1 - smooth(Math.max(0, Math.min(1, step / 15))));
        if (view.foreground.style.opacity !== opacity) view.foreground.style.opacity = opacity;
    }
    view.pose = pose;
    grid.dataset.cameraHeight = String(heightAt(view, step));
    // La pause clone le DOM. Entre deux cadrages, le cran seul ne suffit
    // pas à retrouver la pose affichée (notamment au passage de 15 à 16).
    grid.dataset.cameraPose = `${tilt} ${depth} ${center}`;
    notifyTargetGeometryChanged(grid);
    document.dispatchEvent(new Event('projectileTargetsMoved'));
}

export function releaseBoardCamera(grid) {
    const view = cameras.get(grid);
    if (!view) return;
    if (view.frame) cancelAnimationFrame(view.frame);
    cameras.delete(grid);
    delete grid.dataset.cameraHeight;
    delete grid.dataset.cameraPose;
    delete view.root.dataset.camera;
    for (const key of ['projection', 'facing', 'layout', 'surface']) {
        view.root.style.removeProperty('--board-' + key);
    }
}

export function hasBoardCamera(grid) {
    return cameras.has(grid);
}

export function configureBoardCamera(grid, biome) {
    const root = grid.closest('.board-global');
    if (!root || boardCameraMode(biome) !== 2) {
        releaseBoardCamera(grid);
        return;
    }
    const bounds = measure(grid);
    if (!bounds) return;
    const previous = cameras.get(grid);
    const saved = Number(grid.dataset.cameraHeight);
    const restored = !previous && grid.dataset.cameraPose;
    const step = previous?.target.step ?? (Number.isFinite(saved) ? stepAt(bounds, saved) : 0);
    const background = root.querySelector('.board > .background');
    // Une URL relative dans une variable CSS serait résolue depuis combat.css.
    const texture = background && getComputedStyle(background).backgroundImage;
    releaseBoardCamera(grid);
    const { x, y: centerY, scale } = bounds;
    const foreground = root.parentElement.querySelector(':scope > .foreground');
    const target = poseAt(bounds, step);
    const view = { ...bounds, grid, root, foreground, target, frame: 0 };
    cameras.set(grid, view);
    root.dataset.camera = '2';
    root.style.setProperty('--board-layout', `scale3d(${scale},${scale},${scale}) translate(${-x}px,${-centerY}px)`);
    // Ramener les textures, enfants de la grille, aux dimensions du monde.
    root.style.setProperty('--board-surface', `translate(${x}px,${centerY}px) scale3d(${1/scale},${1/scale},${1/scale})`);
    if (background) {
        const floor = grid.querySelector(':scope > .ground');
        floor?.style.setProperty('--wall-texture', texture);
        background.style.removeProperty('top');
        background.style.removeProperty('background-size');
    }
    Object.assign(root.style, { transform: 'none', left: '0px', top: '0px' });
    Object.assign(grid.parentElement.style, { transform: 'none', top: '0px', transition: 'none' });
    Object.assign(grid.style, { transform: '', scale: '', translate: '', transformOrigin: '', transition: 'none' });
    if (foreground) Object.assign(foreground.style, { top: '', transform: '', transition: 'none' });
    for (const node of grid.querySelectorAll('.hud-ingame, .drag-box, .chest-container, .consommable-container')) {
        node.style.removeProperty('transform');
        node.style.removeProperty('transition');
    }
    if (restored) {
        const [tilt, depth, center] = restored.split(' ').map(Number);
        project(view, { step, tilt, depth, center });
    } else {
        project(view, target);
    }
}

export function stepBoardCamera(grid, deltaY) {
    const view = cameras.get(grid);
    if (!view || !deltaY) return;
    // Comme en caméra 1, chaque événement déplace la destination d'un cran.
    // Les impulsions suivantes redirigent la même transition depuis la vue affichée.
    const step = Math.round(view.target.step) - Math.sign(deltaY);
    if (step < -DOWN || step > UP) return;
    animateCamera(view, poseAt(view, step), TRAVEL_MS);
}

export function moveBoardCamera(grid, action, duration = 0) {
    const view = cameras.get(grid);
    if (!view) return false;
    const step = action === 'intro' ? -DOWN : action === 'normal' ? 0 :
        action === 'cinematic' ? -5 : stepAt(view, heightAt(view, view.target.step) + action);
    const target = poseAt(view, step);
    if (action === 'cinematic') {
        target.center = view.center + .09 * view.height;
        target.depth = NORMAL_DEPTH * .7 / .675;
    }
    animateCamera(view, target, action === 'normal' && duration ? TRAVEL_MS : duration);
    return true;
}

function animateCamera(view, target, duration) {
    const from = view.pose;
    view.target = target;
    const unchanged = target.tilt === from.tilt && target.depth === from.depth && target.center === from.center;
    if (!duration || unchanged || matchMedia('(prefers-reduced-motion: reduce)').matches) {
        if (view.frame) cancelAnimationFrame(view.frame);
        view.frame = 0;
        view.motion = null;
        if (!unchanged) project(view, target);
        return;
    }
    // Une inversion vers le point de départ raccourcit le trajet comme une
    // transition CSS interrompue. Aucun palier intermédiaire à rejouer.
    const previous = view.motion;
    let factor = 1, reverseStep = from.step;
    if (previous && target.step === previous.reverseStep) {
        factor = 1 - previous.factor * (1 - previous.progress);
        reverseStep = previous.target.step;
    }
    view.motion = { from, start: performance.now(), duration: duration * factor,
        factor, progress: 0, reverseStep, target };
    if (view.frame) return;
    function tick(time) {
        view.frame = 0;
        if (!view.grid.isConnected || cameras.get(view.grid) !== view) return;
        const motion = view.motion;
        const elapsed = Math.max(0, time - motion.start);
        if (elapsed >= motion.duration) {
            view.motion = null;
            project(view, motion.target);
            return;
        }
        const t = motion.progress = ease(elapsed / motion.duration);
        const a = motion.from, b = motion.target;
        project(view, {
            step: mix(a.step, b.step, t), tilt: mix(a.tilt, b.tilt, t),
            depth: mix(a.depth, b.depth, t), center: mix(a.center, b.center, t)
        });
        view.frame = requestAnimationFrame(tick);
    }
    view.frame = requestAnimationFrame(tick);
}

export function isBoardCameraOffset(grid) {
    const view = cameras.get(grid);
    return !!view && view.target.step !== 0;
}
