// Only the visual instance owns its filter and motes. No animation scheduler or
// sprite copy is needed, and removing the instance removes the whole effect.
export const ALPHA_PALETTES = 'DarkPitAlphaWorkshop';
export const DENSITY_PER_WISP = 4;
export const MAX_FIREFLIES = 8;
// Les variantes utilisent la même clé de particules que les autres effets.
export const fireflyPalettes = Object.freeze({
    fireflies: { label: 'Dorées', count: 4, hues: [42, 48, 52] },
    'fireflies-ultra': { label: 'Cyan', count: 5, hues: [175, 190, 205] },
    'fireflies-legendary': { label: 'Violet et or', count: 6, hues: [270, 285, 45] },
    'fireflies-mythic': { label: 'Arc-en-ciel', count: 7 },
    'fireflies-custom': { label: 'Couleur de l’aura', count: 5 }
});
export const isFireflyMode = mode => typeof mode === 'string' && Object.hasOwn(fireflyPalettes, mode);
export const alphaDefaults = Object.freeze({
    size: 108, hue: 165, blend: 90, saturation: 115,
    color: '#62f5d2', glow: 42, particles: 'sparks', count: 16
});

export function normalizeAlphaAppearance(input) {
    const preset = isFireflyMode(input?.particles) ? fireflyPalettes[input.particles] : null;
    const number = (key, min, max, fallback = alphaDefaults[key]) => Number.isFinite(input?.[key])
        ? Math.min(max, Math.max(min, Math.round(input[key]))) : fallback;
    return {
        size: number('size', 100, 125),
        hue: number('hue', 0, 360),
        blend: number('blend', 0, 100),
        saturation: number('saturation', 0, 200),
        color: typeof input?.color === 'string' && /^#[a-f0-9]{6}$/i.test(input.color) ? input.color : alphaDefaults.color,
        glow: number('glow', 0, 100),
        particles: preset || ['sparks', 'orbs', 'shards', 'runes', 'smoke', 'none'].includes(input?.particles)
            ? input.particles : alphaDefaults.particles,
        count: number('count', 0, preset ? MAX_FIREFLIES : 32, preset?.count)
    };
}

let filterNumber = 0;
function svgElement(name, attrs) {
    const node = document.createElementNS('http://www.w3.org/2000/svg', name);
    for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value);
    return node;
}

function positionParticle(mote, i, mode, count) {
    if (isFireflyMode(mode)) {
        const { hues } = fireflyPalettes[mode];
        const hue = hues ? hues[i % hues.length] : i * 360 / count;
        if (mode !== 'fireflies-custom') mote.style.color = 'hsl(' + hue + ' 100% 62%)';
        // Départ réparti autour du sprite, pulsation déphasée et indépendante de l’orbite.
        const phase = (i * .618034) % 1;
        mote.style.setProperty('--flight-delay', (-18 * (i + .4) / count) + 's');
        mote.style.setProperty('--flash-delay', (-3 * phase) + 's');
        mote.style.setProperty('--flash-time', (2.2 + phase * 1.3) + 's');
        mote.style.setProperty('--dot', (19 + phase * 7) + '%');
        return;
    }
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
        const previousCount = aura.childElementCount;
        const extendFlight = fireflies && previousCount > 0 && count > previousCount && isFireflyMode(aura.dataset.particles);
        const changeMotion = mode !== aura.dataset.particles || (fireflies && count !== previousCount);
        aura.dataset.particles = mode;
        while (aura.childElementCount > count) aura.lastElementChild.remove();
        for (let i = changeMotion ? 0 : aura.childElementCount; i < count; i++) {
            const mote = aura.children[i] || document.createElement('i');
            if (mote.parentNode) mote.removeAttribute('style');
            positionParticle(mote, i, mode, count);
            if (!mote.parentNode) aura.append(mote);
        }
        // Lors d’un ajout en cours de réglage, les décalages CSS supposent une
        // origine commune à toutes les orbites. Le scintillement reste indépendant.
        if (extendFlight) {
            const flights = aura.getAnimations({ subtree: true }).filter(a => a.animationName === 'alpha-flight');
            const time = flights[0]?.currentTime;
            if (time != null) for (const flight of flights.slice(previousCount)) flight.currentTime = time;
        }
    };
}
