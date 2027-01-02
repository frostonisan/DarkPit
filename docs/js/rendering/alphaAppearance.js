import { showFireflies, releaseFireflies } from './alphaFireflies.js';

export const ALPHA_PALETTES = 'DarkPitAlphaWorkshop';
export const DENSITY_PER_WISP = 4;
export const DEFAULT_PARTICLE_COUNT = 16;
export const MAX_FIREFLIES = 8;
export const fireflyRanges = Object.freeze({
    fireflySize: [25, 250],
    fireflySpeed: [0, 300],
    fireflyDistance: [50, 160]
});
// Les variantes utilisent la même clé de particules que les autres effets.
export const fireflyPalettes = Object.freeze({
    fireflies: { label: 'Dorées', count: 4, hues: [42, 48, 52] },
    'fireflies-ultra': { label: 'Cyan', count: 5, hues: [175, 190, 205] },
    'fireflies-legendary': { label: 'Violet et or', count: 6, hues: [270, 285, 45] },
    'fireflies-mythic': { label: 'Arc-en-ciel', count: 7 },
    'fireflies-custom': { label: 'Couleur de l’aura', count: 5 }
});
export const isFireflyMode = mode => typeof mode === 'string' && Object.hasOwn(fireflyPalettes, mode);
export const defaultAlphaEffect = Object.freeze({
    particles: 'fireflies-custom', count: fireflyPalettes['fireflies-custom'].count,
    fireflySize: 25, fireflySpeed: 90, fireflyDistance: 57
});
export const alphaDefaults = Object.freeze({
    size: 108, hue: 165, blend: 90, saturation: 115,
    color: '#62f5d2', glow: 42, ...defaultAlphaEffect
});

export function normalizeAlphaAppearance(input) {
    const particles = isFireflyMode(input?.particles) || ['sparks', 'orbs', 'shards', 'runes', 'smoke', 'none'].includes(input?.particles)
        ? input.particles : alphaDefaults.particles;
    const preset = fireflyPalettes[particles];
    const number = (key, min, max, fallback = alphaDefaults[key]) => Number.isFinite(input?.[key])
        ? Math.min(max, Math.max(min, Math.round(input[key]))) : fallback;
    return {
        size: number('size', 100, 125),
        hue: number('hue', 0, 360),
        blend: number('blend', 0, 100),
        saturation: number('saturation', 0, 200),
        color: typeof input?.color === 'string' && /^#[a-f0-9]{6}$/i.test(input.color) ? input.color : alphaDefaults.color,
        glow: number('glow', 0, 100),
        particles,
        count: number('count', 0, preset ? MAX_FIREFLIES : 32, preset?.count ?? DEFAULT_PARTICLE_COUNT),
        fireflySize: number('fireflySize', ...fireflyRanges.fireflySize),
        fireflySpeed: number('fireflySpeed', ...fireflyRanges.fireflySpeed),
        fireflyDistance: number('fireflyDistance', ...fireflyRanges.fireflyDistance)
    };
}

let filterNumber = 0;
function svgElement(name, attrs) {
    const node = document.createElementNS('http://www.w3.org/2000/svg', name);
    for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value);
    return node;
}

function positionParticle(mote, i, mode) {
    if (mode === 'smoke') {
        // À quatre volutes, chaque côté garde deux panaches espacés d'un demi-cycle.
        // Les suivants s'intercalent entre eux sans augmenter la cadence.
        const right = i % 2;
        const duration = right ? 4.6 : 4.2;
        const phase = [0, .5, .25, .75][Math.floor(i / 2)] + (right ? .44 : .28);
        const inset = [20, 13, 30, 24][Math.floor(i / 2)];
        mote.style.left = (right ? 100 - inset : inset) + '%';
        mote.style.animationDuration = duration + 's';
        mote.style.animationDelay = (-duration * phase) + 's';
        return;
    }
    // Distribute across both edges of the silhouette, with staggered starts.
    const fraction = (i * 0.618034) % 1;
    mote.style.left = (i % 2 ? 68 + 30 * fraction : 32 - 30 * fraction) + '%';
    mote.style.setProperty('--drift', ((i * 31) % 41 - 20) + 'px');
    mote.style.setProperty('--rise', (58 + (i * 29) % 44) + 'cqh');
    mote.style.setProperty('--dot', (1.2 + (i * 13 % 9) * .17) + '%');
    mote.style.animationDuration = (2.9 + (i % 8) * .24) + 's';
    mote.style.animationDelay = (-.15 - fraction * (2.9 + (i % 8) * .24)) + 's';
}

export function createAlphaAppearance(host, sprite) {
    const id = 'alpha-tint-' + (++filterNumber);
    const svg = svgElement('svg', { width: 0, height: 0, 'aria-hidden': true });
    svg.style.position = 'absolute';
    const filter = svgElement('filter', { id, 'color-interpolation-filters': 'sRGB' });
    const hue = svgElement('feColorMatrix', { type: 'hueRotate' });
    const saturation = svgElement('feColorMatrix', { type: 'saturate' });
    // A linear mix of the rotated image and the source preserves the alpha channel.
    const blend = svgElement('feComposite', { in2: 'SourceGraphic', operator: 'arithmetic' });
    filter.append(hue, saturation, blend);
    svg.append(filter);
    const aura = document.createElement('span');
    aura.className = 'alpha-aura';
    aura.setAttribute('aria-hidden', 'true');
    host.append(svg, aura);
    host.classList.add('alpha-form');
    sprite.classList.add('alpha-image');
    host.style.setProperty('--alpha-filter', 'url(#' + id + ')');
    return input => {
        const settings = normalizeAlphaAppearance(input);
        hue.setAttribute('values', settings.hue);
        saturation.setAttribute('values', settings.saturation / 100);
        blend.setAttribute('k2', settings.blend / 100);
        blend.setAttribute('k3', 1 - settings.blend / 100);
        host.style.setProperty('--alpha-size', settings.size / 100);
        host.style.setProperty('--alpha-color', settings.color);
        host.style.setProperty('--alpha-glow', settings.glow / 100);
        const mode = settings.particles;
        const fireflies = isFireflyMode(mode);
        // Une volute couvre davantage de surface qu'une étincelle. Au plus huit par Alpha.
        const count = mode === 'none' || !settings.glow ? 0
            : mode === 'smoke' ? Math.ceil(settings.count / DENSITY_PER_WISP) : settings.count;
        const changeMotion = mode !== aura.dataset.particles;
        aura.dataset.particles = mode;
        if (fireflies && count) {
            // À l’intensité initiale, restituer exactement la lumière de LuciolesShiny.
            showFireflies(aura, count, {
                hues: fireflyPalettes[mode].hues ?? null,
                color: mode === 'fireflies-custom'
                    ? settings.color.slice(1).match(/../g).map(hex => parseInt(hex, 16)).join(',') : null,
                strength: settings.glow / alphaDefaults.glow,
                scale: settings.fireflySize / 100,
                speed: settings.fireflySpeed / 100,
                distance: settings.fireflyDistance / 100
            });
            return;
        }
        releaseFireflies(aura);
        while (aura.childElementCount > count) aura.lastElementChild.remove();
        for (let i = changeMotion ? 0 : aura.childElementCount; i < count; i++) {
            const mote = aura.children[i] || document.createElement('i');
            if (mote.parentNode) mote.removeAttribute('style');
            positionParticle(mote, i, mode);
            if (!mote.parentNode) aura.append(mote);
        }
    };
}
