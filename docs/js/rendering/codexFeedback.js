import { showDamagePopup } from './popups.js';
import { playCachedGif } from '../data/loaderList.js';

// Only committed menu actions call this adapter. Two visible sprites at most;
// anchors belong to their view, and the shared popup pool remains capped at eight.
function targets(entity, includeArmy = false) {
  if (!entity?.id || typeof document === 'undefined') return [];
  const hosts = [document.getElementById(`codex-image_${entity.id}`)];
  if (includeArmy) hosts.push(document.getElementById(`codex-entity-sprite-container_${entity.id}`));
  const views = hosts.filter(host => host?.getClientRects().length && getComputedStyle(host).visibility !== 'hidden')
    .map(host => ({ host, sprite: host.querySelector('.codex-scan-image, .codex-entity-sprite') }))
    .filter(view => view.sprite);
  // All geometry is local to the sprite's positioned parent, so the shared
  // game-shell rotation/scale needs no second screen-coordinate conversion.
  const measured = views.map(view => ({ ...view, parent: view.sprite.parentElement,
    width: view.sprite.offsetWidth, height: view.sprite.offsetHeight,
    x: view.sprite.offsetLeft + view.sprite.offsetWidth / 2,
    y: view.sprite.offsetTop + view.sprite.offsetHeight / 2 }));
  return measured.map(view => {
    // The full portrait image lives inside its positioned silhouette wrapper;
    // army thumbnails still live directly in their host. Share the image's origin.
    let anchor = view.parent.querySelector(':scope > .codex-feedback-anchor');
    if (!anchor) {
      anchor = document.createElement('div');
      anchor.className = 'codex-feedback-anchor combat-popup-damages';
      view.parent.append(anchor);
    }
    anchor.style.left = `${view.x}px`; anchor.style.top = `${view.y}px`;
    anchor.style.setProperty('--codex-feedback-width', `${view.width}px`);
    anchor.style.setProperty('--codex-feedback-height', `${view.height}px`);
    return { ...view, anchor };
  });
}

function gif(view, kind, src, duration) {
  const previous = view.anchor.querySelector(`[data-codex-vfx="${kind}"]`);
  previous?._disposeCodexVfx?.();
  const image = document.createElement('img');
  image.className = 'codex-feedback-vfx'; image.dataset.codexVfx = kind;
  image.alt = ''; image.setAttribute('aria-hidden', 'true');
  let timer;
  image._disposeCodexVfx = () => { globalThis.clearTimeout(timer); image.remove(); };
  timer = globalThis.setTimeout(image._disposeCodexVfx, 10000);
  image.addEventListener('load', () => {
    globalThis.clearTimeout(timer);
    if (!image.isConnected) return;
    timer = globalThis.setTimeout(image._disposeCodexVfx, duration);
  }, { once: true });
  image.addEventListener('error', image._disposeCodexVfx, { once: true });
  view.anchor.append(image);
  playCachedGif(image, src);
}

const impacts = new WeakMap();
function hit(sprite) {
  impacts.get(sprite)?.forEach(animation => animation.cancel());
  const baseFilter = getComputedStyle(sprite).filter;
  const filter = baseFilter === 'none' ? '' : `${baseFilter} `;
  // IMG portraits keep their native idle transform. Independent rotate/filter
  // tracks provide the combat hit reaction without touching the entity model.
  const animations = [
    sprite.animate([{ rotate: '0deg' }, { rotate: '2deg' }, { rotate: '-2deg' },
      { rotate: '2deg' }, { rotate: '-2deg' }, { rotate: '0deg' }], { duration: 200 }),
    sprite.animate([{ filter: baseFilter }, { filter: `${filter}sepia(1) saturate(8) hue-rotate(315deg)`, offset: .5 },
      { filter: baseFilter }], { duration: 800 }),
  ];
  impacts.set(sprite, animations);
  Promise.allSettled(animations.map(animation => animation.finished)).then(() => {
    animations.forEach(animation => animation.cancel());
    if (impacts.get(sprite) === animations) impacts.delete(sprite);
  });
}

const STAT_GAIN_INTERVAL = 250;
const statGainFeeds = new WeakMap();

export function showCodexStatGains(entity, lines) {
  const view = targets(entity)[0];
  if (!view || !lines.childElementCount) return null;
  let feed = statGainFeeds.get(view.host);
  if (feed && (feed.sprite !== view.sprite || feed.anchor !== view.anchor)) {
    feed.stop();
    feed = null;
  }
  if (feed) {
    feed.batches.push(lines);
    return feed.content;
  }
  // Only pending committed gains are retained, never a history or entity copy.
  // One UI timer per portrait drains finite batches, including repeated boosts.
  // An empty/removed/replaced/hidden portrait stops the feed on its next step;
  // active cards still use the existing eight-card pool and UI-time expiration.
  const id = entity.id;
  let timer;
  const stop = () => {
    globalThis.clearTimeout(timer);
    feed.batches.length = 0;
    if (statGainFeeds.get(view.host) === feed) statGainFeeds.delete(view.host);
  };
  feed = { batches: [lines], content: null, sprite: view.sprite, anchor: view.anchor, stop };
  statGainFeeds.set(view.host, feed);
  const next = () => {
    if (!view.host.isConnected || !view.anchor.isConnected || !view.sprite.isConnected) {
      stop();
      return;
    }
    const current = feed.batches.length ? targets({ id })[0] : null;
    if (!current || current.host !== view.host || current.sprite !== view.sprite) {
      stop();
      return;
    }
    const batch = feed.batches[0];
    const single = batch.cloneNode(false);
    single.append(batch.firstElementChild);
    if (!batch.childElementCount) feed.batches.shift();
    const content = showDamagePopup(current.anchor, { className: 'damage-popup stat-gain-feedback',
      iconClass: '', valueClass: 'damage-popup-value', contentNode: single, uiTime: true });
    content.dataset.entityId = String(id);
    content.setAttribute('role', 'status'); content.setAttribute('aria-live', 'polite');
    feed.content = content;
    // Keep the last interval even when empty: a second action during this gap
    // joins the same sequence instead of launching another simultaneous popup.
    timer = globalThis.setTimeout(next, STAT_GAIN_INTERVAL);
  };
  next();
  return feed.content;
}

export function showCodexItemFeedback(entity, { kind, amount }) {
  const value = Math.max(0, Math.round(Number(amount) || 0));
  if (!value) return false;
  const views = targets(entity, true);
  for (const view of views) {
    const heal = kind === 'heal';
    showDamagePopup(view.anchor, { className: `damage-popup codex-item-feedback ${heal ? 'codex-item-feedback--heal' : 'physicalDamage'}`,
      iconClass: heal ? 'healing-feedback-icon' : 'picto-stat physicalDamage', valueClass: `damage-popup-value ${heal ? 'HP' : 'physicalDamage'}`,
      label: `${heal ? '+' : '−'}${value}${heal ? ' HP' : ''}`, uiTime: true });
    gif(view, kind, heal ? './media/assets/effects/heal-green.gif'
      : `./media/assets/effects/blood-impact-${Math.floor(Math.random() * 4) + 1}.gif`, heal ? 1000 : 800);
    if (!heal) {
      hit(view.sprite);
      const animation = view.parent.querySelector(':scope > .codex-portrait-animation');
      if (animation) hit(animation);
    }
  }
  return views.length > 0;
}
