import { glitterLoot } from '../biome/meteo.js';

// Menu presentation uses UI time, including while the combat clock is paused.
// One pending reveal, at most three short bursts, no permanent RAF or observers.
export function revealLootRewards(mosaic, entries, onDiscover) {
  const all = [...entries.values()];
  const queue = all.filter(({ reward }) => reward.discovered !== true);
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const timers = new Set(), animations = new Set(), bursts = new Map();
  let stopped = false;
  const later = (callback, delay) => {
    const timer = globalThis.setTimeout(() => {
      timers.delete(timer);
      if (!stopped && mosaic.isConnected) callback();
    }, delay);
    timers.add(timer);
    return timer;
  };
  const show = ({ wrapper, reward }, animate = true) => {
    if (reward.discovered !== true) {
      onDiscover?.([reward]);
      reward.discovered = true;
    }
    wrapper.dataset.lootReveal = 'ready';
    wrapper.style.removeProperty('visibility');
    wrapper.removeAttribute('aria-hidden');
    wrapper.inert = false;
    if (!animate || reducedMotion || !wrapper.isConnected) return;
    // Keep the explosion and halo at full size while the sprite pops in.
    const target = reward.collectorLoot === true ? wrapper.querySelector('.item-icon') || wrapper : wrapper;
    const animation = target.animate(reward.collectorLoot === true ? [
      { opacity: 0, transform: 'scale(.35)' },
      { opacity: 1, transform: 'scale(1.14)', offset: .7 },
      { opacity: 1, transform: 'scale(1)' },
    ] : [
      { opacity: 0, transform: 'translateY(7px) scale(.9)' },
      { opacity: 1, transform: 'translateY(0) scale(1)' },
    ], { duration: reward.collectorLoot === true ? 260 : 170, easing: 'ease-out' });
    animations.add(animation);
    animation.onfinish = () => { animations.delete(animation); animation.cancel(); };
  };
  const burst = wrapper => {
    const host = document.createElement('span');
    host.className = 'loot-collector-burst weaponCollector';
    host.setAttribute('aria-hidden', 'true');
    wrapper.appendChild(host);
    glitterLoot(host, { count: 24, color: 'var(--stat-color)', sizeMin: 34, sizeMax: 60 });
    const particles = host.querySelectorAll('.glitter-loot');
    particles.forEach((particle, index) => {
      const angle = index * Math.PI * 2 / particles.length + Math.random() * .25;
      const distance = 60 + Math.random() * 55;
      particle.style.setProperty('--burst-x', `${Math.cos(angle) * distance}px`);
      particle.style.setProperty('--burst-y', `${Math.sin(angle) * distance}px`);
    });
    bursts.set(host, later(() => { host.remove(); bursts.delete(host); }, 660));
  };
  const next = index => {
    if (stopped || index >= queue.length) return;
    const entry = queue[index];
    if (!entry.wrapper.isConnected) { next(index + 1); return; }
    show(entry);
    if (entry.reward.collectorLoot === true && !reducedMotion) burst(entry.wrapper);
    later(() => next(index + 1), 300);
  };
  for (const entry of all) {
    if (entry.reward.discovered === true) { show(entry, false); continue; }
    const { wrapper } = entry;
    wrapper.dataset.lootReveal = 'pending';
    wrapper.style.visibility = 'hidden';
    wrapper.setAttribute('aria-hidden', 'true');
    wrapper.inert = true;
  }
  const cancel = () => {
    stopped = true;
    for (const timer of timers) globalThis.clearTimeout(timer);
    for (const animation of animations) { animation.onfinish = null; animation.cancel(); }
    for (const host of bursts.keys()) host.remove();
    timers.clear(); animations.clear(); bursts.clear();
  };
  next(0);
  return {
    cancel,
    remove(wrapper) {
      for (const animation of animations) if (wrapper.contains(animation.effect?.target)) {
        animation.onfinish = null; animation.cancel(); animations.delete(animation);
      }
      for (const [host, timer] of bursts) if (host.parentElement === wrapper) {
        globalThis.clearTimeout(timer); timers.delete(timer); host.remove(); bursts.delete(host);
      }
    },
    finish() {
      cancel();
      const remaining = queue.filter(({ wrapper, reward }) => wrapper.isConnected && reward.discovered !== true);
      if (remaining.length) onDiscover?.(remaining.map(({ reward }) => reward));
      for (const entry of remaining) { entry.reward.discovered = true; show(entry, false); }
    },
  };
}
