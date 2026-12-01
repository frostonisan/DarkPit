import { glitterLoot } from '../biome/meteo.js';

// Menu presentation uses UI time, including while the combat clock is paused.
// One pending reveal, at most two short bursts, no permanent RAF or observers.
export function revealLootRewards(mosaic, entries) {
  const queue = [...entries.values()];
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
    wrapper.dataset.lootReveal = 'ready';
    wrapper.style.removeProperty('visibility');
    wrapper.removeAttribute('aria-hidden');
    wrapper.inert = false;
    if (!animate || reducedMotion || !wrapper.isConnected) return;
    const animation = wrapper.animate(reward.collectorLoot === true ? [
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
    glitterLoot(host, { count: 15, color: 'var(--stat-color)', sizeMin: 15, sizeMax: 35 });
    const particles = host.querySelectorAll('.glitter-loot');
    particles.forEach((particle, index) => {
      const angle = index * Math.PI * 2 / particles.length + Math.random() * .25;
      const distance = 34 + Math.random() * 36;
      particle.style.setProperty('--burst-x', `${Math.cos(angle) * distance}px`);
      particle.style.setProperty('--burst-y', `${Math.sin(angle) * distance}px`);
    });
    bursts.set(host, later(() => { host.remove(); bursts.delete(host); }, 560));
  };
  const next = index => {
    if (stopped || index >= queue.length) return;
    const entry = queue[index];
    if (!entry.wrapper.isConnected) { next(index + 1); return; }
    if (entry.reward.collectorLoot === true && !reducedMotion) {
      entry.wrapper.dataset.lootReveal = 'burst';
      burst(entry.wrapper);
      later(() => {
        show(entry);
        later(() => next(index + 1), 300);
      }, 180);
    } else {
      show(entry);
      later(() => next(index + 1), queue[index + 1]?.reward.collectorLoot === true ? 180 : 110);
    }
  };
  for (const { wrapper } of queue) {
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
      for (const animation of animations) if (animation.effect?.target === wrapper) {
        animation.onfinish = null; animation.cancel(); animations.delete(animation);
      }
      for (const [host, timer] of bursts) if (host.parentElement === wrapper) {
        globalThis.clearTimeout(timer); timers.delete(timer); host.remove(); bursts.delete(host);
      }
    },
    finish() { cancel(); for (const entry of queue) if (entry.wrapper.isConnected) show(entry, false); },
  };
}
