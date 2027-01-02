import { clockNow, registerCombatState } from '../combat/clock.js';
import { scheduleProjectileFrame } from './projectileTrails.js';

const TAU = Math.PI * 2;

// Demi-envergure maximale rapportée au grand côté du sprite. L’oscillation
// verticale atteint .55 + .06 + .05 et le halo vaut six fois le rayon.
export function fireflyReach(scale = 1, distance = 1) {
    return .66 * distance + .018 * 1.2 * 6 * scale;
}

function disc(ctx, x, y, radius, fill) {
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, TAU);
    ctx.fill();
}

// LuciolesShiny. Le hasard décoratif ne consomme aucun tirage du combat.
export class LuciolesShiny {
    constructor(count, saved) {
        this.lastTime = saved?.lastTime ?? null;
        this.flightTime = saved?.flightTime ?? 0;
        this.lucioles = saved?.lucioles ?? Array.from({ length: count }, (_, i) => {
            const random = crypto.getRandomValues(new Uint32Array(3));
            return {
                angle: TAU * i / count,
                phase: random[0] / 2 ** 32 * TAU,
                vitesse: .8 + random[1] / 2 ** 32 * .5,
                taille: .7 + random[2] / 2 ** 32 * .5,
                trace: []
            };
        });
    }

    draw(ctx, x, y, width, height, time, { hues, color, strength, scale = 1, speed = 1, distance = 1 }) {
        const dt = this.lastTime === null ? 0 : time - this.lastTime;
        // Intégrer la vitesse sans décaler la phase lors d'un changement en vol.
        this.flightTime += (this.lastTime === null ? time : dt) * speed;
        const t = this.flightTime / 1000, lightTime = time / 1000;
        this.lastTime = time;
        const follow = speed ? 1 - Math.exp(-dt / 120) : 0;
        const cx = x + width / 2, cy = y + height / 2;
        const size = Math.max(width, height);
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        // La même projection s'applique à la trajectoire et à tout son historique,
        // y compris à l'arrêt. Le rayon des points est compensé séparément.
        if (distance !== 1) ctx.transform(distance, 0, 0, distance, cx * (1 - distance), cy * (1 - distance));
        const radiusScale = scale / distance;
        for (const [i, fly] of this.lucioles.entries()) {
            const p = fly.phase;
            const angle = fly.angle + t * .35 + Math.sin(t * fly.vitesse + p) * .35;
            const rx = width * .58 + Math.sin(t * 1.3 + p) * size * .07;
            const ry = height * .55 + Math.cos(t * 1.1 + p) * size * .06;
            const tx = cx + Math.cos(angle) * rx;
            const ty = cy + Math.sin(angle) * ry + Math.sin(t * 1.7 + p) * size * .05;
            const trace = fly.trace;
            if (fly.x === undefined || (speed && dt > 250) || Math.hypot(tx - fly.x, ty - fly.y) > size * 2) {
                fly.x = tx;
                fly.y = ty;
                trace.length = 0;
            }
            fly.x += (tx - fly.x) * follow;
            fly.y += (ty - fly.y) * follow;

            const alpha = (.58 + Math.sin(lightTime * 2.2 * fly.vitesse + p) * .32) * strength;
            const hue = hues ? hues[i % hues.length] : (lightTime * 35 + i * 72) % 360;
            const light = (level, opacity) => color
                ? `rgba(${color},${opacity})` : `hsla(${hue},100%,${level}%,${opacity})`;
            const r = Math.max(.9, size * .018 * fly.taille) * radiusScale;
            // Au plus huit positions par luciole, y compris à haute fréquence.
            if (!trace.length || time - trace.at(-1).time >= 25) {
                trace.push({ x: fly.x, y: fly.y, time });
            }
            while (trace.length && time - trace[0].time > 180) trace.shift();
            for (const point of trace) {
                const life = 1 - (time - point.time) / 180;
                disc(ctx, point.x, point.y, r * life, light(70, life * .18 * alpha));
            }
            const glow = ctx.createRadialGradient(fly.x, fly.y, 0, fly.x, fly.y, r * 6);
            glow.addColorStop(0, light(75, alpha));
            glow.addColorStop(.3, light(60, alpha * .45));
            glow.addColorStop(1, light(50, 0));
            disc(ctx, fly.x, fly.y, r * 6, glow);
            disc(ctx, fly.x, fly.y, r, `rgba(255,255,230,${alpha})`);
        }
        ctx.restore();
    }
}

// Le canvas est attaché au sprite. Le déplacement, le miroir et le zoom du
// plateau sont donc déjà appliqués, sans lecture de géométrie à chaque image.
const views = new WeakMap();
const visible = new Set();
const reducedMotion = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');

function paint(view, time) {
    const { ctx, width, height, margin, effect, palette } = view;
    ctx.clearRect(-margin, -margin, width + 2 * margin, height + 2 * margin);
    effect.draw(ctx, 0, 0, width, height, time, palette);
}

function tick(now, stamp) {
    // L'arrêt du combat annule les projectiles puis vide l'horloge. Une
    // scène conservée retrouve ses lucioles après cette opération synchrone.
    if (stamp === 0) {
        queueMicrotask(requestTick);
        return;
    }
    for (const view of visible) {
        if (!view.aura.isConnected) releaseFireflies(view.aura);
        else if (!view.paused) paint(view, now - view.start);
    }
    requestTick();
}

function requestTick() {
    for (const view of visible) {
        if (!view.paused) return scheduleProjectileFrame(tick);
    }
}

function updateMotion(view) {
    const paused = view.battle ? reducedMotion.matches : view.host.classList.contains('paused');
    if (view.paused && !paused) view.start = clockNow() - (view.effect.lastTime ?? 0);
    view.paused = paused;
    if (visible.has(view)) {
        paint(view, view.effect.lastTime ?? 0);
        requestTick();
    }
}

function motionChanged() {
    for (const view of visible) if (view.battle) updateMotion(view);
}

function hide(view) {
    visible.delete(view);
    if (!visible.size) reducedMotion.removeEventListener('change', motionChanged);
}

export function releaseFireflies(aura) {
    const view = views.get(aura);
    if (!view) return;
    hide(view);
    view.observer.disconnect();
    view.ctx.canvas.remove();
    views.delete(aura);
}

function resize(view, { width, height }) {
    if (!view.aura.isConnected || view.host.closest('.entite-box[data-dead=true]')) {
        return releaseFireflies(view.aura);
    }
    if (!width || !height) return hide(view);
    const { ctx, effect, palette } = view;
    const size = Math.max(width, height);
    const { distance = 1, scale = 1 } = palette;
    const horizontal = (.58 * width + .07 * size) * distance - width / 2;
    const vertical = (.55 * height + .11 * size) * distance - height / 2;
    const halo = Math.max(.9, .018 * 1.2 * size) * 6 * scale;
    const margin = Math.ceil(Math.max(0, Math.max(horizontal, vertical) + halo) + 1);
    const w = width + 2 * margin, h = height + 2 * margin;
    const dpr = devicePixelRatio;
    if (view.margin !== margin || view.width !== width || view.height !== height || view.dpr !== dpr) {
        ctx.canvas.width = Math.ceil(w * dpr);
        ctx.canvas.height = Math.ceil(h * dpr);
        ctx.canvas.style.inset = -margin + 'px';
        ctx.canvas.style.width = w + 'px';
        ctx.canvas.style.height = h + 'px';
        const sx = ctx.canvas.width / w, sy = ctx.canvas.height / h;
        // Origine sur le sprite pour garder les positions lors d'un recadrage.
        ctx.setTransform(sx, 0, 0, sy, margin * sx, margin * sy);
    }
    if (view.width !== width || view.height !== height) {
        for (const fly of effect.lucioles) fly.x = undefined;
    }
    Object.assign(view, { width, height, margin, dpr });
    if (!visible.size) reducedMotion.addEventListener('change', motionChanged);
    visible.add(view);
    updateMotion(view);
}

export function showFireflies(aura, count, palette, saved) {
    let view = views.get(aura);
    if (!view) {
        const canvas = aura.querySelector('canvas') ?? document.createElement('canvas');
        const host = aura.parentElement;
        view = { host, aura, ctx: canvas.getContext('2d'), battle: host.classList.contains('sprite'),
            start: saved?.start ?? clockNow(), width: saved?.width, height: saved?.height,
            effect: new LuciolesShiny(count, saved?.effect) };
        if (!canvas.parentNode) aura.replaceChildren(canvas);
        views.set(aura, view);
        view.observer = new ResizeObserver(([entry]) => resize(view, entry.contentRect));
        view.observer.observe(aura);
    } else if (count !== view.effect.lucioles.length) {
        const { lastTime, flightTime } = view.effect;
        view.effect = new LuciolesShiny(count, { lastTime, flightTime });
    }
    const reframe = view.palette && (palette.scale !== view.palette.scale || palette.distance !== view.palette.distance);
    view.palette = palette;
    if (reframe && visible.has(view)) resize(view, view);
    else updateMotion(view);
}

// La capture des pixels du combat est complétée par la phase, les positions,
// le temps écoulé et l'historique de chaque luciole, sans rejouer le départ.
registerCombatState('alpha-fireflies', () => [...visible].filter(v => v.battle && v.host.isConnected)
    .map(({ host, start, width, height, effect, palette }) => ({ id: host.id, start, width, height, effect, palette })),
saved => {
    for (const view of visible) if (!view.host.isConnected) releaseFireflies(view.aura);
    for (const entry of saved) {
        const aura = document.getElementById(entry.id)?.querySelector('.alpha-aura');
        if (aura) showFireflies(aura, entry.effect.lucioles.length, entry.palette, entry);
    }
});
