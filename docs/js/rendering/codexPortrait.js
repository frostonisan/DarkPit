import { loadResource } from '../data/loaderList.js';
import { effectViewport } from '../ui/viewport.js';
import { loadFromLocalStorage, saveToLocalStorage } from '../storage/valueStorage.js';
import { merchantPortrait, portraits } from './portraits/catalog.js';

const preference = 'codexAnimatedPortraits';
let enabled = true;
const views = new Map();
let frameId = null, intersection, resize, reducedMotion;

function randomInt(min, max) {
  const value = crypto.getRandomValues(new Uint32Array(1))[0] / 2 ** 32;
  return min + Math.floor(value * (max - min + 1));
}

function schedule() {
  if (frameId === null && !document.hidden) frameId = requestAnimationFrame(tick);
}

// Une page propre à un geste ne reste pas décodée pendant le repos suivant.
// Les pages du repos restent attachées à la requête principale de la fiche.
function releaseGesture(view) {
  if (!view.gestureRequest) return;
  view.gestureRequest.abort();
  view.gestureRequest = null;
  view.images.length = view.spec.idlePages ?? 1;
  view.loading = false;
}

function selectGesture(view, variant) {
  const { special, specialFps, clipVariant } = view.spec;
  // Une variante vidéo facultative partage le repos des gestes articulés.
  // La première variante reste disponible même sans décodeur transparent.
  if (clipVariant !== undefined) {
    if (variant === clipVariant && view.clipState === 'failed') variant = 0;
    view.ready = variant !== clipVariant || view.clipState === 'ready';
  }
  view.variant = variant;
  // La cadence d’un geste ne modifie ni la durée ni les poses du cycle de repos.
  if (specialFps) view.gestureFrameMs = 1000 / specialFps[variant];
  view.duration = (Array.isArray(special) ? special[variant] : special) * (view.gestureFrameMs ?? view.frameMs);
}

function rest(view, first = false) {
  const { idle, special } = view.spec;
  if (view.spec.purchase) view.frameMs = 1000 / view.spec.fps;
  const cycleMs = idle * view.frameMs;
  // Finish on the artist's loop boundary, including the longer 30 fps clips.
  const cycles = view.spec.purchase ? randomInt(1, 2) : first ? randomInt(4000, 8000) / cycleMs
    : randomInt(Math.ceil(10000 / cycleMs), Math.floor(22000 / cycleMs));
  view.elapsed = -cycles * cycleMs;
  selectGesture(view, Array.isArray(special) ? randomInt(0, special.length - 1) : 0);
  if (view.spec.variantPages) {
    releaseGesture(view);
    view.ready = view.images.length >= view.spec.variantPages[view.variant];
  }
}

function tick(now) {
  frameId = null;
  for (const view of views.values()) {
    if (!view.playing || !view.sprite.isConnected) continue;
    const delta = view.lastTime === null ? 0 : Math.max(0, now - view.lastTime);
    view.lastTime = now;
    view.elapsed += delta;
    if (view.elapsed >= (view.idleOnly ? 0 : view.duration)) rest(view);
    if (!view.ready && view.elapsed >= -3000) {
      if (!view.loading) void prepareGesture(view);
      // A slow connection extends the idle loop without freezing the portrait.
      if (view.elapsed >= 0) {
        const cycle = view.spec.idle * view.frameMs;
        view.elapsed = (view.elapsed % cycle) - cycle;
      }
    }
    const frameMs = view.elapsed < 0 ? view.frameMs : view.gestureFrameMs ?? view.frameMs;
    const index = Math.floor(view.elapsed / frameMs);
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
  const { ctx, canvas, draw, spec } = view;
  const special = index >= 0;
  const step = special ? index : (index % spec.idle + spec.idle) % spec.idle;
  const frame = view.frameAt ? view.frameAt(step, special) : step;
  if (view.index !== null && special === (view.index >= 0) && frame === view.frame) {
    view.index = index;
    return;
  }
  // La vidéo prend le relais sur un canevas vide. Une planche native
  // efface elle-même le rectangle exact de la pose précédente.
  if (!draw.overlay && !draw.nativeAtlas) {
    ctx.clearRect(-spec.left, -spec.above, spec.left + spec.right, spec.above + spec.below);
  }
  const phase = draw(ctx, frame, special, view.variant);
  view.frame = frame;
  if (spec.continuous) {
    if (phase !== view.phase) {
      view.phase = phase;
      canvas.dataset.gesture = phase;
      canvas.dataset.motion = phase === 'idle' ? 'idle' : 'special';
    }
  } else if (view.index === null || special !== (view.index >= 0)) {
    canvas.dataset.motion = view.variant === 'vente' ? 'vente' : special ? 'special' : 'idle';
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
  const w = spec.left + spec.right, h = spec.above + spec.below;
  let scale, pivot = 0;
  if (spec === merchantPortrait) {
    // La boutique seule réserve 320 px au marchand. Réduire le même cadrage
    // en vue partagée, y compris pour l'image fixe sans animation.
    const size = Math.min(320, sprite.clientWidth);
    if (!size) return;
    if (size !== view.shopSize) {
      view.shopSize = size;
      sprite.style.setProperty('--seller-size', size + 'px');
    }
    if (!canvas) return;
    // Conserver la résolution de dessin du marchand (542 px avant densité).
    // Le cadre CSS reste identique pour la vente, les autres gestes et le sprite.
    scale = (size / 320) * 542 / w;
  } else {
    const half = card.clientWidth / 2 - 8;
    const height = sprite.clientHeight * view.footY;
    if (!height || half <= 0) return;
    // Keep the heads of long, low creatures between the equipment columns.
    // Their particles can still travel across the full card.
    const bodyScale = view.figure ? view.figure.clientWidth / spec.bodyWidth : Infinity;
    scale = Math.min(height / spec.above, 2 * half / w, bodyScale);
    if (!scale) return;
    pivot = Math.max(spec.left * scale - half, Math.min(half - spec.right * scale, -spec.center * scale));
  }
  // Supersample the thin moving edges on low-density screens. Keep the
  // actual pixel count on high-DPI screens, including the rotated shell.
  // Une planche native garde ses pixels source. Seul le cadre CSS suit l'écran.
  const native = view.draw.nativeAtlas;
  const density = native ? 1 : Math.max(1.5, effectViewport().scale * devicePixelRatio);
  const width = native ? w : Math.ceil(w * scale * density);
  const pixels = native ? h : Math.ceil(h * scale * density);
  if (view.scale === scale && width === canvas.width && pixels === canvas.height && view.pivot === pivot) return;
  const keepPixels = native && view.scale != null;
  view.scale = scale;
  view.pivot = pivot;
  if (spec !== merchantPortrait) {
    canvas.style.width = w * scale + 'px';
    canvas.style.height = h * scale + 'px';
    canvas.style.left = `calc(50% + ${pivot - spec.left * scale}px)`;
    canvas.style.bottom = `calc(${100 * (1 - view.footY)}% - ${spec.below * scale}px)`;
  }
  if (keepPixels) return;
  canvas.width = width;
  canvas.height = pixels;
  canvas.style.transformOrigin = `${100 * spec.left / w}% ${100 * spec.above / h}%`;
  view.ctx.setTransform(width / w, 0, 0, pixels / h, width * spec.left / w, pixels * spec.above / h);
  if (view.draw.overlay) view.draw.overlay.style.cssText = canvas.style.cssText;
  const previous = view.index;
  view.index = null;
  if (previous != null) paint(view, previous);
}

function stop(view) {
  view.playing = false;
  view.lastTime = null;
  releaseGesture(view);
  view.request?.abort();
  view.request = null;
  if (view.canvas) view.sprite.classList.remove('codex-portrait-playing');
  view.canvas?.remove();
  view.canvas = view.ctx = view.images = view.draw = view.frameAt = null;
  view.loading = false;
  view.index = null;
  view.scale = null;
}

function fail(view, error) {
  stop(view);
  view.failed = true;
  console.warn('Animation de portrait indisponible', view.key, error);
}

async function loadPage(source, viewSignal, viewBitmap) {
  const { image, blob } = await loadResource(source, { viewSignal, viewBitmap });
  return image ?? blob.arrayBuffer();
}

// Drawn portraits can reuse existing game textures. For numbered sheets,
// load only the idle pages until the first gesture approaches.
function loadPages({ key, spec, request, variant }, offset = 0, count = spec.idlePages ?? 1, signal = request.signal) {
  // Les gestes indépendants occupent le même emplacement dans images.
  // Ne décoder que la plage du geste choisi, même si ce n'est pas le premier.
  if (spec.variantOffsets) {
    const first = offset ? spec.variantOffsets[variant] : 0;
    return Promise.all(spec.sources.slice(first, first + count).map(source =>
      loadPage(source, signal, spec.viewBitmap)));
  }
  const sources = spec.sources ?? Array.from({ length: count }, (_, i) => {
    const number = offset + i + 1;
    const suffix = number === 1 ? '' : '-' + number;
    return `./media/entites/${key}/animation${suffix}.webp`;
  });
  return Promise.all(sources.map(source => loadPage(source, signal, spec.viewBitmap)));
}

async function prepareGesture(view) {
  const { spec, images } = view;
  const request = spec.variantPages ? (view.gestureRequest = new AbortController()) : view.request;
  view.loading = true;
  try {
    if (spec.clip) {
      // Un geste vidéo facultatif ne doit jamais interrompre le repos.
      try {
        const { url } = await loadResource(spec.clip, { viewSignal: request.signal });
        if (request.signal.aborted) return;
        await view.draw.prepare(url);
        if (request.signal.aborted) return;
        view.clipState = 'ready';
      } catch (error) {
        if (request.signal.aborted) return;
        if (spec.clipVariant === undefined) view.idleOnly = true;
        else {
          view.clipState = 'failed';
          selectGesture(view, 0);
        }
        console.warn('Geste de portrait indisponible', view.key, error);
      }
    } else {
      const count = spec.variantPages?.[view.variant] ?? spec.pages;
      const pages = await loadPages(view, images.length, count - images.length, request.signal);
      if (request.signal.aborted) return;
      images.push(...pages);
    }
    view.ready = true;
  } catch (error) {
    if (request.signal.aborted) return;
    if (spec.variantPages) {
      // Une page manquante ne doit pas bloquer les autres gestes de la fiche.
      console.warn('Geste de portrait indisponible', view.key, error);
      rest(view);
    } else fail(view, error);
  }
}

async function start(view) {
  const { spec, sprite } = view;
  const request = view.request = new AbortController();
  try {
    const [images, renderer] = await Promise.all([
      loadPages(view), spec.renderer(),
    ]);
    if (request.signal.aborted || !sprite.isConnected) return;
    // A mesh can yield while preparing its pieces. Keep the classic sprite
    // until the renderer is ready, and discard work for a closed card.
    const draw = renderer.createRenderer ? await renderer.createRenderer(images, request.signal)
      : (ctx, frame, special) => renderer.draw(ctx, images[0], frame, special);
    if (request.signal.aborted || !sprite.isConnected) return;
    const canvas = view.canvas = document.createElement('canvas');
    canvas.className = view.button ? 'codex-portrait-animation' : 'seller-animation';
    canvas.setAttribute('aria-hidden', 'true');
    // Le Salamandron privilégie aussi le rendu logiciel, à la densité de l'écran.
    const cpuCanvas = draw.nativeAtlas || spec.cpuCanvas;
    view.ctx = canvas.getContext('2d', cpuCanvas ? { willReadFrequently: true } : undefined);
    if (!view.ctx) throw Error('Canvas 2D indisponible');
    view.images = images;
    view.idleOnly = false;
    view.clipState = null;
    view.ready = !spec.clip && images.length === (spec.sources?.length ?? spec.pages ?? 1);
    view.frameAt = renderer.frameAt;
    view.draw = draw;
    if (spec.continuous) {
      // Un seul compteur depuis l’ouverture, même quand le geste change.
      view.elapsed = 0;
      view.duration = Infinity;
      view.phase = null;
    } else if (view.variant !== 'vente') {
      // Un achat peut déjà avoir eu lieu pendant le décodage du sprite.
      rest(view, true);
    }
    fit(view);
    update(view);
  } catch (error) {
    if (!request.signal.aborted) fail(view, error);
  }
}

function update(view) {
  // La préférence de la caméra ne concerne que les fiches du Codex.
  const disabled = (view.button && !enabled) || reducedMotion.matches;
  if (disabled || !view.visible || view.hidden || document.hidden) {
    view.playing = false;
    view.draw?.setActive?.(false);
    view.lastTime = null;
    if (disabled) view.variant = null;
    if (view.request && (disabled || !view.canvas)) stop(view);
    return;
  }
  if (!view.request && !view.failed) void start(view);
  if (view.canvas && view.scale) {
    view.playing = true;
    view.draw.setActive?.(true);
    schedule();
  }
}

function syncButton(button) {
  const disabled = reducedMotion.matches;
  button.disabled = disabled;
  button.setAttribute('aria-pressed', String(enabled && !disabled));
  button.title = disabled ? 'Animations désactivées par la réduction des mouvements'
    : enabled ? 'Revenir aux portraits classiques' : 'Activer les portraits animés';
}

function refresh() {
  let playing = false;
  for (const view of views.values()) {
    if (view.button) syncButton(view.button);
    update(view);
    playing ||= view.playing;
  }
  if (!playing && frameId !== null) {
    cancelAnimationFrame(frameId);
    frameId = null;
  }
}

function cameraButton() {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'codex-portrait-camera';
  button.setAttribute('aria-label', 'Portraits animés du Codex');
  button.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor"
    stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <rect x="2" y="6" width="13" height="12" rx="2"/>
    <path d="M15 10l6-3v10l-6-3"/>
    <path class="codex-camera-slash" d="M3 3l18 18"/>
  </svg>`;
  syncButton(button);
  button.addEventListener('click', event => {
    event.stopPropagation();
    enabled = !enabled;
    for (const view of views.values()) if (view.button) view.failed = false;
    refresh();
    saveToLocalStorage(preference, enabled);
  });
  return button;
}

function layout() {
  for (const view of views.values()) {
    if ((!view.canvas && view.spec !== merchantPortrait) || !view.sprite.isConnected) continue;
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
  enabled = loadFromLocalStorage(preference, true) !== false;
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
  view.button?.remove();
  view.cleanup?.();
  intersection.unobserve(view.sprite);
  resize.unobserve(view.sprite);
  if (view.figure) resize.unobserve(view.figure);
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
    const button = cameraButton();
    card.append(button);
    const view = { sprite, spec, key: entityClass, card, button, footY, lastTime: null,
      frameMs: 1000 / (spec.fps ?? 25) };
    observePortrait(view);
  });
}

// Un ordonnanceur et les mêmes observateurs pour les portraits visibles.
function observePortrait(view) {
  const { sprite, spec, card } = view;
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
  if (spec.bodyWidth) {
    view.figure = sprite.parentElement;
    resize.observe(view.figure);
  }
  intersection.observe(sprite);
}

export function animateShopMerchant(sprite, shopRight) {
  if (!sprite.isConnected || views.has(sprite) || !globalThis.IntersectionObserver || !globalThis.ResizeObserver) return;
  if (!views.size) watch();
  const view = { sprite, spec: merchantPortrait, key: 'seller-coquin', card: sprite,
    frameMs: 1000 / merchantPortrait.fps, lastTime: null };
  function purchase() {
    if (reducedMotion.matches || !sprite.isConnected || view.failed) return;
    // Un nouvel achat relance le geste immédiatement, même pendant un autre tour.
    view.variant = 'vente';
    view.frameMs = 1000 / view.spec.purchase.fps;
    view.duration = view.spec.purchase.frames * view.frameMs;
    view.elapsed = 0;
    view.index = view.lastTime = null;
  }
  shopRight.addEventListener('shopPurchase', purchase);
  view.cleanup = () => shopRight.removeEventListener('shopPurchase', purchase);
  observePortrait(view);
}
