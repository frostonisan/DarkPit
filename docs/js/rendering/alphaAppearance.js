// Only the visual instance owns its filter and motes. No animation scheduler or
// sprite copy is needed, and removing the instance removes the whole effect.
export const ALPHA_PALETTES = 'DarkPitAlphaWorkshop';
export const DENSITY_PER_WISP = 4;
export const alphaDefaults = Object.freeze({
    size: 108, hue: 165, blend: 90, saturation: 115,
    color: '#62f5d2', glow: 42, particles: 'sparks', count: 16
});

export function normalizeAlphaAppearance(input) {
    const number = (key, min, max) => Number.isFinite(input?.[key])
        ? Math.min(max, Math.max(min, Math.round(input[key]))) : alphaDefaults[key];
    return {
        size: number('size', 100, 125),
        hue: number('hue', 0, 360),
        blend: number('blend', 0, 100),
        saturation: number('saturation', 0, 200),
        color: /^#[a-f0-9]{6}$/i.test(input?.color) ? input.color : alphaDefaults.color,
        glow: number('glow', 0, 100),
        particles: ['sparks', 'orbs', 'shards', 'runes', 'smoke', 'none'].includes(input?.particles)
            ? input.particles : alphaDefaults.particles,
        count: number('count', 0, 32)
    };
}

let filterNumber = 0;
function svgElement(name, attrs) {
    const node = document.createElementNS('http://www.w3.org/2000/svg', name);
    for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value);
    return node;
}

function makeParticle(i) {
    const mote = document.createElement('i');
    // Distribute across both edges of the silhouette, with staggered starts.
    const fraction = (i * 0.618034) % 1;
    mote.style.left = (i % 2 ? 68 + 30 * fraction : 32 - 30 * fraction) + '%';
    mote.style.setProperty('--drift', ((i * 31) % 41 - 20) + 'px');
    mote.style.setProperty('--rise', (58 + (i * 29) % 44) + 'cqh');
    mote.style.setProperty('--dot', (1.2 + (i * 13 % 9) * .17) + '%');
    mote.style.animationDuration = (2.9 + (i % 8) * .24) + 's';
    mote.style.animationDelay = (-.15 - fraction * (2.9 + (i % 8) * .24)) + 's';
    return mote;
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
        aura.dataset.particles = settings.particles;
        // Une volute couvre davantage de surface qu'une étincelle. Au plus huit par Alpha.
        const count = settings.particles === 'none' || !settings.glow ? 0
            : settings.particles === 'smoke' ? Math.ceil(settings.count / DENSITY_PER_WISP) : settings.count;
        while (aura.childElementCount > count) aura.lastElementChild.remove();
        while (aura.childElementCount < count) aura.append(makeParticle(aura.childElementCount));
    };
}
