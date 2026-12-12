// Admin-only controls: delegate impacts and timed effects to their existing owners.
import { entites, removedEntities } from '../entities/battleRoster.js';
import { isAdminMode } from '../storage/playerState.js';
import { applyDamage, applyEffect } from '../combat/vitals.js';
import { itemDamage } from '../items/itemEffectMecanics.js';
import { attackEffects, EFFECT_PARAMETER_SCHEMAS, getAttackEffectDefinition } from '../data/attackEffects.js';
import { evaluateAttackEffect } from '../combat/effectParameters.js';
import { EFFECT_VISUALS } from '../data/effectVisuals.js';
import { cachedResourceUrl } from '../data/loaderList.js';

export const ADMIN_STATUS_GROUPS = [
  { key: 'resources', label: 'Ressources' }, { key: 'damage', label: 'Dégâts' },
  { key: 'heal', label: 'Soins' }, { key: 'alteration', label: 'Altérations' }, { key: 'entrave', label: 'Entraves' },
];
const impacts = [
  { key: 'pure', name: 'Dégâts purs', stat: 'HP' },
  { key: 'physical', name: 'Dégâts physiques', stat: 'physicalDamage', color: 'red' },
  { key: 'magical', name: 'Dégâts magiques', stat: 'magicalDamage', color: 'blue' },
  { key: 'piercingDamage', name: 'Dégâts perçants', stat: 'piercingDamage', color: 'yellow' },
  { key: 'hybridalDamage', name: 'Dégâts hybrides', stat: 'hybridalDamage', color: ['red', 'blue'] },
  { key: 'heal', name: 'Soin', stat: 'healing' },
];
// Bounded by the buttons in this catalogue; retained during this page's admin session.
// No timer, polling, entity reference, or player-save write is owned by this map.
const preferences = new Map();
const optionsFor = key => {
  if (!preferences.has(key)) preferences.set(key, {});
  return preferences.get(key);
};

function adminSource(target) {
  const side = target.side === 'A' ? 'B' : 'A';
  const available = entites.filter(e => e !== target && !e.isDEAD && e.stats?.HP?.current > 0);
  const other = available.find(e => e.side === side) || available[0];
  // Two off-board sources at most, owned/persisted with the existing removed-source
  // pool. They have no DOM, timers or references to entities, and never participate
  // in combat. A distinct identity prevents overwriting a real entity's totals.
  const id = `admin-status-source-${side}`;
  let source = removedEntities.find(entity => entity.id === id);
  if (!source) {
    source = { id, name: 'Admin', side, stats: { HP: { current: 1, max: 1 } }, flags: {} };
    removedEntities.push(source);
  }
  source.position = other?.position;
  source.battlePosition = other?.battlePosition;
  return source;
}

export function applyAdminStatusAction(target, key, values = optionsFor(key)) {
  if (!isAdminMode() || !entites.includes(target)) throw Error('Sélectionnez une entité en jeu.');
  if (target.isDEAD || !(target.stats?.HP?.current > 0)) throw Error('Cette entité est morte : utilisez Ressusciter.');
  if (target.isInvincible) throw Error('Cette entité est invincible.');
  const source = adminSource(target);
  const impact = impacts.find(entry => entry.key === key);
  const attack = { functionName: `admin-status-${key}`, displayName: `Admin · ${impact?.name || key}`,
    combatFunction: key === 'heal' ? 'Support' : 'Attaquant', attackRange: ['other'], type: [],
    attackTarget: ['entity'], natureEffectSecondary: true, isUndodgeable: true, effets: [], selfEffects: [],
    launchContextId: `admin-status-${key}` };
  if (impact) {
    const amount = values.amount == null ? Math.max(1, Math.round(target.stats.HP.max * .1)) : Number(values.amount);
    if (!Number.isFinite(amount) || amount < 0) throw Error('Le montant doit être un nombre positif ou nul.');
    if (key === 'pure') {
      // The direct HP path already handles death, resurrection and item-style feedback.
      itemDamage(target, { effectName: 'adminDamage' }, {}, null, { step: { amount } });
    } else {
      attack.essenceSlots = [].concat(impact.color || 'blue').map(color => ({ color, kind: 'open', active: true }));
      applyDamage(target, amount, source, attack, key === 'heal' ? {} : { [key]: amount });
    }
    return `${impact.name} : ${amount}${key === 'pure' || key === 'heal' ? ' HP' : ' avant défenses'}.`;
  }
  const definition = getAttackEffectDefinition(key);
  if (!definition || definition.statKey || !definition.type?.some(t => ['alteration', 'entrave'].includes(t))) {
    throw Error('Effet indisponible.');
  }
  if (key === 'grab' && !source.position) throw Error('Le Grab nécessite une autre entité en jeu comme point d’attraction.');
  const effect = evaluateAttackEffect({ ...definition, ...values }, source);
  const result = applyEffect(target, key, source, attack, effect);
  if (result === 'alteration_canceled') return `${definition.effectDisplay} : résisté.`;
  if (result === false) return `${definition.effectDisplay} : aucun effet applicable.`;
  return `${definition.effectDisplay} appliqué.`;
}

export function createAdminStatusRows(group, { getTarget, onApply, onError }) {
  const entries = group === 'damage' ? impacts.filter(e => e.key !== 'heal')
    : group === 'heal' ? impacts.filter(e => e.key === 'heal')
      : attackEffects.filter(e => !e.statKey && e.type?.includes(group))
        .map(e => ({ key: e.effectName, name: e.effectDisplay, effect: e }));
  return entries.map(entry => {
    const values = optionsFor(entry.key);
    const row = document.createElement('div');
    row.className = 'admin-status-action'; row.dataset.adminStatusAction = entry.key;
    const line = document.createElement('div'); line.className = 'admin-status-action-line';
    const trigger = document.createElement('button'); trigger.type = 'button'; trigger.className = 'admin-status-trigger';
    const visual = EFFECT_VISUALS[entry.key];
    const icon = document.createElement(visual?.src ? 'img' : 'span');
    icon.className = `picto-stat ${entry.stat || entry.key}`;
    if (visual?.src) { icon.src = cachedResourceUrl(visual.src); icon.alt = ''; }
    icon.setAttribute('aria-hidden', 'true');
    const label = document.createElement('span'); label.textContent = entry.name;
    const amount = document.createElement('small');
    trigger.append(icon, label, amount);
    trigger.addEventListener('click', () => {
      try { onApply(getTarget(), entry.key, values); }
      catch (error) { onError(error); }
      refresh();
    });
    const options = document.createElement('button'); options.type = 'button'; options.textContent = '⚙';
    options.className = 'admin-status-options-toggle'; options.setAttribute('aria-label', `Options ${entry.name}`);
    const fields = document.createElement('div'); fields.className = 'admin-status-options'; fields.hidden = true;
    options.setAttribute('aria-expanded', 'false');
    options.addEventListener('click', () => { fields.hidden = !fields.hidden; options.setAttribute('aria-expanded', String(!fields.hidden)); });
    const schemas = entry.effect ? EFFECT_PARAMETER_SCHEMAS[entry.key] || {}
      : { amount: { label: 'Montant en HP', min: 0 } };
    for (const [key, schema] of Object.entries(schemas)) {
      const field = document.createElement('label');
      field.append(document.createTextNode(`${schema.label}${schema.unit ? ` (${schema.unit})` : ''}`));
      const input = document.createElement(schema.choices ? 'select' : 'input');
      input.dataset.statusParameter = key; input.setAttribute('aria-label', `${schema.label} — ${entry.name}`);
      if (schema.choices) for (const [value, text] of Object.entries(schema.choices)) input.add(new Option(text, value));
      else { input.type = 'number'; input.step = schema.integer ? '1' : 'any'; input.min = String(schema.min ?? 0); if (schema.max != null) input.max = schema.max; }
      input.value = values[key] ?? entry.effect?.[key] ?? schema.default ?? '';
      if (key === 'amount') input.placeholder = '10 % des HP max';
      input.addEventListener('keydown', event => { event.stopPropagation(); if (event.key === 'Enter') { event.preventDefault(); input.blur(); } });
      input.addEventListener('change', () => {
        if (key === 'amount' && input.value.trim() === '') delete values[key];
        else if (schema.choices) values[key] = typeof schema.default === 'number' ? Number(input.value) : input.value;
        else if (input.value.trim() !== '' && Number.isFinite(input.valueAsNumber)) {
          let value = Math.max(schema.min ?? 0, Math.min(schema.max ?? Infinity, input.valueAsNumber));
          if (schema.integer) value = Math.round(value);
          values[key] = value; input.value = value;
        }
        refresh();
      });
      field.append(input); fields.append(field);
    }
    if (!fields.childElementCount) fields.textContent = 'Cet effet est instantané et ne possède pas de paramètre.';
    if (entry.key === 'pure') trigger.title = 'Retire directement des HP, sans armure ni résistance.';
    else if (!entry.effect && entry.key !== 'heal') trigger.title = 'Montant avant les défenses de la cible.';
    const refresh = () => { amount.textContent = entry.effect ? '' : values.amount == null ? '10 % HP max' : `${values.amount} HP`; };
    refresh(); line.append(trigger, options); row.append(line, fields);
    return { element: row, searchText: `${entry.name} ${entry.key}` };
  });
}
