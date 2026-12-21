import { loadResource } from '../data/loaderList.js';
import { effectViewport } from '../ui/viewport.js';

// Bounds include the full gesture and translucent particles, in the artist's
// coordinates relative to the ground pivot. Keep a single scale for both clips.
// These URLs deliberately stay outside the level and army preload manifests.
const portraits = new Map([
  ['torche-noire', {
    texture: './media/entites/torche-noire/animation.webp',
    renderer: () => import('./portraits/torcheNoire.js'),
    idle: 120, special: 120, left: 640, right: 640, above: 920, below: 160, center: 0,
  }],
  ['porc-bas-fond', {
    texture: './media/entites/porc-bas-fond/animation.webp',
    renderer: () => import('./portraits/porc.js'),
    idle: 60, special: 120, left: 464, right: 316, above: 470, below: 30, center: 14,
  }],
  ['lance-jarret', {
    texture: './media/entites/lance-jarret/animation.webp',
    renderer: () => import('./portraits/lanceJarret.js'),
    idle: 75, special: 150, left: 236, right: 312, above: 550, below: 24, center: 34,
  }],
]);

// 25 original poses/s. Only visible Codex cards share this UI clock. Combat
// pause, projectile playback and the game's random rolls are independent.
const FRAME_MS = 40;
const views = new Map();
let frameId = null, intersection, resize, reducedMotion;

function randomInt(min, max) {
  const value = crypto.getRandomValues(new Uint32Array(1))[0] / 2 ** 32;
  return min + Math.floor(value * (max - min + 1));
}

function schedule() {
  if (frameId === null && !document.hidden) frameId = requestAnimationFrame(tick);
}

function tick(now) {
  frameId = null;
  for (const view of views.values()) {
    if (!view.playing || !view.sprite.isConnected) continue;
    const delta = view.lastTime === null ? 0 : Math.max(0, now - view.lastTime);
    view.lastTime = now;
    view.elapsed += delta;
    const { spec } = view;
    if (view.elapsed >= spec.special * FRAME_MS) {
      // Subsequent rests last 10–22 s in whole cycles, ending at the join.
      const cycles = randomInt(Math.ceil(250 / spec.idle), Math.floor(550 / spec.idle));
      view.elapsed = (view.elapsed % FRAME_MS) - cycles * spec.idle * FRAME_MS;
    }
    const index = Math.floor(view.elapsed / FRAME_MS);
    if (index !== view.index) {
      try {
        paint(view, index);
      } catch (error) {
        fail(view, error);
        continue;
      }
    }
    schedule();
  }
}

function paint(view, index) {
  const { ctx, canvas, image, draw, spec } = view;
  const special = index >= 0;
  const frame = special ? index : (index % spec.idle + spec.idle) % spec.idle;
  ctx.clearRect(-spec.left, -spec.above, spec.left + spec.right, spec.above + spec.below);
  draw(ctx, image, frame, special);
  if (view.index === null || special !== (view.index >= 0)) {
    canvas.dataset.motion = special ? 'special' : 'idle';
  }
  view.index = index;
  if (!canvas.parentNode) {
    view.sprite.append(canvas);
    view.sprite.classList.add('codex-portrait-playing');
  }
}

// Layout reads are limited to mount, card resizing and shell/DPR changes.
// The existing sprite owns the support line, the crown and the aura geometry.
function fit(view) {
  const { spec, canvas, sprite, card } = view;
  const half = card.clientWidth / 2 - 8;
  const height = sprite.clientHeight * view.footY;
  if (!height || half <= 0) return;
  const w = spec.left + spec.right, h = spec.above + spec.below;
  const scale = Math.min(height / spec.above, 2 * half / w);
  const pivot = Math.max(spec.left * scale - half, Math.min(half - spec.right * scale, -spec.center * scale));
  // Supersample the thin moving edges on low-density screens. Keep the
  // actual pixel count on high-DPI screens, including the rotated shell.
  const density = Math.max(1.5, effectViewport().scale * devicePixelRatio);
  const width = Math.ceil(w * scale * density), pixels = Math.ceil(h * scale * density);
  if (view.scale === scale && width === canvas.width && pixels === canvas.height && view.pivot === pivot) return;
  view.scale = scale;
  view.pivot = pivot;
  canvas.width = width;
  canvas.height = pixels;
  canvas.style.width = w * scale + 'px';
  canvas.style.height = h * scale + 'px';
  canvas.style.left = `calc(50% + ${pivot - spec.left * scale}px)`;
  canvas.style.bottom = `calc(${100 * (1 - view.footY)}% - ${spec.below * scale}px)`;
  canvas.style.transformOrigin = `${100 * spec.left / w}% ${100 * spec.above / h}%`;
  view.ctx.setTransform(width / w, 0, 0, pixels / h, width * spec.left / w, pixels * spec.above / h);
  const previous = view.index;
  view.index = null;
  if (previous != null) paint(view, previous);
}

function stop(view) {
  view.playing = false;
  view.lastTime = null;
  view.request?.abort();
  view.request = null;
  if (view.canvas) view.sprite.classList.remove('codex-portrait-playing');
  view.canvas?.remove();
  view.canvas = view.ctx = view.image = view.draw = null;
  view.scale = null;
}

function fail(view, error) {
  stop(view);
  view.failed = true;
  console.warn('Animation de portrait indisponible', view.spec.texture, error);
}

async function start(view) {
  const { spec, sprite } = view;
  const request = view.request = new AbortController();
  try {
    const [{ image }, { draw }] = await Promise.all([
      loadResource(spec.texture, { viewSignal: request.signal }), spec.renderer(),
    ]);
    if (request.signal.aborted || !sprite.isConnected) return;
    const canvas = view.canvas = document.createElement('canvas');
    canvas.className = 'codex-portrait-animation';
    canvas.setAttribute('aria-hidden', 'true');
    view.ctx = canvas.getContext('2d');
    if (!view.ctx) throw Error('Canvas 2D indisponible');
    view.image = image;
    view.draw = draw;
    fit(view);
    update(view);
  } catch (error) {
    if (!request.signal.aborted) fail(view, error);
  }
}

function update(view) {
  if (reducedMotion.matches || !view.visible || view.hidden || document.hidden) {
    view.playing = false;
    view.lastTime = null;
    if (view.request && (reducedMotion.matches || !view.canvas)) stop(view);
    return;
  }
  if (!view.request && !view.failed) void start(view);
  if (view.canvas && view.scale) {
    view.playing = true;
    schedule();
  }
}

function refresh() {
  for (const view of views.values()) update(view);
}

function layout() {
  for (const view of views.values()) {
    if (!view.canvas || !view.sprite.isConnected) continue;
    try {
      fit(view);
      update(view);
    } catch (error) {
      fail(view, error);
    }
  }
}

// Watch direct child removals along the two card paths only. This also covers
// hidden cards, replaced tabs and whole-menu teardown without scanning the DOM.
function watch() {
  intersection = new IntersectionObserver(entries => {
    for (const entry of entries) {
      const view = views.get(entry.target);
      if (!view) continue;
      view.visible = entry.isIntersecting && entry.intersectionRatio > 0;
      view.hidden = getComputedStyle(view.sprite).visibility !== 'visible';
      update(view);
    }
  }, { threshold: 0.0001 });
  resize = new ResizeObserver(layout);
  reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  reducedMotion.addEventListener('change', refresh);
  document.addEventListener('visibilitychange', refresh);
  window.addEventListener('gameViewportChanged', layout);
  window.addEventListener('resize', layout);
}

function detach(view) {
  stop(view);
  view.removals.disconnect();
  intersection.unobserve(view.sprite);
  resize.unobserve(view.sprite);
  resize.unobserve(view.card);
  views.delete(view.sprite);
  if (views.size) return;
  intersection.disconnect();
  resize.disconnect();
  reducedMotion.removeEventListener('change', refresh);
  document.removeEventListener('visibilitychange', refresh);
  window.removeEventListener('gameViewportChanged', layout);
  window.removeEventListener('resize', layout);
  if (frameId !== null) cancelAnimationFrame(frameId);
  frameId = null;
}

export function animateCodexPortrait(sprite, entityClass, footY) {
  const spec = portraits.get(entityClass);
  if (!spec || !globalThis.IntersectionObserver || !globalThis.ResizeObserver) return;
  // A freshly built card can be discarded immediately by the restored subtab.
  queueMicrotask(() => {
    const card = sprite.closest('.codex-profile-portrait');
    if (!sprite.isConnected || !card || views.has(sprite)) return;
    if (!views.size) watch();
    const view = { sprite, spec, card, footY, lastTime: null, elapsed: -randomInt(100, 200) * FRAME_MS };
    views.set(sprite, view);
    view.removals = new MutationObserver(records => {
      if (!sprite.isConnected) return detach(view);
      if (view.visible && records.some(record => record.type === 'attributes')) {
        const hidden = getComputedStyle(sprite).visibility !== 'visible';
        if (hidden !== view.hidden) {
          view.hidden = hidden;
          update(view);
        }
      }
    });
    for (let parent = sprite; parent; parent = parent.parentElement) {
      view.removals.observe(parent, { childList: true, attributeFilter: ['class', 'style', 'hidden'] });
    }
    resize.observe(card);
    resize.observe(sprite);
    intersection.observe(sprite);
  });
}
