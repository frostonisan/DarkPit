import { EffectMessage } from './effectFeedback.js';
import { showCodexStatGains } from './codexFeedback.js';
import { HELPER_PICTOGRAM_NAMES, formatStatNumber } from '../data/helpers.js';
import { getDisplayStatKey, normalizeStatKey } from '../entities/statModifiers.js';
import { calculateStatSources } from '../entities/statFormula.js';
import { stats as STATS_DATA } from '../data/statsData.js';

export function showStatGainFeedback(entity, gains = []) {
  if (!entity?.id || typeof document === 'undefined') return null;
  const lines = document.createElement('div');
  lines.className = 'stat-gain-lines';
  for (const { stat, amount, unit, sign = 1 } of gains) {
    const key = normalizeStatKey(stat);
    const visual = getDisplayStatKey(key);
    const name = STATS_DATA.find(entry => getDisplayStatKey(entry.key) === visual)?.name || HELPER_PICTOGRAM_NAMES[visual];
    const value = Number(Number(amount).toFixed(4));
    if (!name || !Number.isFinite(value) || value <= 0) continue;
    const suffix = unit ?? (calculateStatSources({}, key.replace(/Plus$/, '')).unit
      || ({ HP: ' HP', speed: ' ms', shift: ' ch. max', dayHpRegen: ' HP/j', lifesteal: ' %' })[visual] || '');
    const row = document.createElement('span');
    row.className = 'stat-gain-line';
    row.dataset.statGain = key;
    row.dataset.amount = String(sign === -1 ? -value : value);
    const displayedValue = formatStatNumber(value);
    const displayedSign = sign === -1 ? '−' : '+';
    row.title = `${name}${key.endsWith('Plus') ? ' +' : ''}`;
    row.setAttribute('aria-label', `${row.title} : ${displayedSign}${displayedValue}${suffix}`);
    const icon = document.createElement('span');
    icon.className = `picto-stat ${visual}`;
    icon.setAttribute('aria-hidden', 'true');
    const text = document.createElement('span');
    text.className = `${visual} stat-gain-value`;
    if (key.endsWith('Plus')) text.dataset.statState = '+';
    text.textContent = `${displayedSign}${displayedValue}${suffix}`;
    row.append(icon, text);
    lines.appendChild(row);
  }
  if (!lines.childElementCount) return null;
  const codex = showCodexStatGains(entity, lines);
  if (codex) return codex;
  const id = CSS.escape(String(entity.id));
  const anchor = [...document.querySelectorAll(`[id="PopDow_${id}"]`)]
    .find(node => node.getClientRects().length && getComputedStyle(node).visibility !== 'hidden');
  const panel = EffectMessage(entity, lines, 'stat-gain-feedback', { container: anchor || document.body });
  if (!panel) return null;
  if (!anchor) panel.classList.add('stat-gain-feedback--global');
  panel.setAttribute('role', 'status');
  panel.setAttribute('aria-live', 'polite');
  return panel;
}

export function showStatGainsFromDiff(entity, before = {}, after = entity?.stats || {}, extraShiftGain) {
  const gains = [];
  for (const [stat, value] of Object.entries(after)) {
    const capacity = entry => Number(entry?.totalMax ?? entry?.max ?? entry?.current ?? entry) || 0;
    const delta = capacity(value) - capacity(before[stat]);
    if (delta > 0) gains.push({ stat, amount: delta });
    // Current-only charges are a separate contribution, not a second max-stat gain.
    if (stat === 'shift' && extraShiftGain === undefined && delta <= 0 && value?.current > (before[stat]?.current ?? 0)) {
      gains.push({ stat, amount: value.current - (before[stat]?.current ?? 0), unit: ' ch. sup.' });
    }
  }
  if (extraShiftGain > 0) gains.push({ stat: 'shift', amount: extraShiftGain, unit: ' ch. sup.' });
  return showStatGainFeedback(entity, gains);
}
