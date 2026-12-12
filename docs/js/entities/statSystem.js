import { statDisplayRead } from './statRead.js';
import { capacity, round, calculateStatSources } from './statFormula.js';

export { STAT_SYSTEM_ORIGINS, STAT_POINT_INPUTS } from '../data/statSources.js';
import { balanceData as B, roundBalance } from '../data/balanceData.js';
import { stats as STATS_DATA } from '../data/statsData.js';

import { getStatContributions as D_getStatContributions, getStatInputProvenance as D_getStatInputProvenance } from './statProvenance.js';

import {
  getStatSystemInputs as E_getStatSystemInputs,
  getWeaponOrfevreStuffPreviewDelta as E_getWeaponOrfevreStuffPreviewDelta,
} from './statInputs.js';

import { getDisplayStatKey } from './statModifiers.js';
import { withStatReadSnapshot } from './statReadContext.js';

// Reuse reads only within one synchronous, read-only calculation.
// Nothing survives the call: edits, previews and live balance settings stay fresh.
export { withStatReadSnapshot };
export { withStatReadSnapshot as withStatDisplayReads };

function autonomousContributions(entity, key) {
  return D_getStatContributions(entity, key, { resolveLabels: false })
    .filter(source => !source.source.startsWith('Umbra :') && source.source !== 'Bonus dérivés')
    .map(source => ({ ...source, key }));
}

function autonomousSourceParts(entity, key, value) {
  const sources = autonomousContributions(entity, key);
  const parts = [];
  const add = (category, value) => {
    const existing = parts.find(part => part.category === category);
    if (existing) existing.value = round(existing.value + value);
    else if (value) parts.push({ category, value: round(value) });
  };
  let flat = 0, percent = 0, previous = 0;
  for (const category of ['fixed', 'stat', 'equipment']) {
    for (const source of sources.filter(source => source.category === category)) {
      if (source.mode === 'percent') percent += source.value;
      else flat += source.value;
    }
    const next = percent ? Math.round(flat * (1 + percent / 100)) : flat;
    add(category, next - previous);
    previous = next;
  }
  // Preview and combat modifiers follow durable sources, as in getStatSystemInputs.
  const apply = (category, delta) => {
    const flat = typeof delta === 'number' ? delta : capacity(delta?.flat ?? delta?.max ?? delta?.current);
    const next = (previous + flat) * (1 + (Number(delta?.percent) || 0) / 100);
    add(category, next - previous);
    previous = next;
  };
  if (entity?.modifierStats?.preview?.statLeveled) {
    apply('stat', entity.modifierStats.preview.statLeveled[key]);
    if (entity.modifierStats.durable?.stuff?.orfevre) apply('equipment', E_getWeaponOrfevreStuffPreviewDelta(entity)?.[key]);
  }
  const combat = sources.filter(source => source.category === 'combat');
  apply('combat', {
    flat: combat.filter(source => source.mode !== 'percent').reduce((sum, source) => sum + source.value, 0),
    percent: combat.filter(source => source.mode === 'percent').reduce((sum, source) => sum + source.value, 0),
  });
  add('stat', value - previous);
  return parts.filter(part => part.value);
}

export function buildStatSystemModel(row, entity = null) {
  const family = B.generatedUmbraStats.sources[row.origin]
    || (row.key === 'cognitiveExplosion' ? B.hypercognition.explosion : null);
  const stat = getDisplayStatKey(row.key);
  if (row.bloodExecution) {
    const e = row.bloodExecution;
    const chance = row.key === 'bloodFuryExecutionChance', threshold = row.key === 'bloodFuryTargetThreshold';
    const c = chance ? e.chance : threshold ? e.threshold : e.damage;
    const parts = chance ? [{ stat: row.origin, value: row.value, unit: row.unit,
      compact: { source: { stat: row.origin, value: e.points }, multiplier: { stat: 'strength', value: c.ratio, decimals: 4 } } }]
      : threshold ? [
        { stat: 'neutral', value: e.active ? c.basePercent : 0, unit: row.unit, fixed: true },
        { stat: row.origin, value: e.active ? row.value - c.basePercent : 0, unit: row.unit,
          compact: { source: { stat: row.origin, value: e.points }, multiplier: { stat: row.origin, value: e.active ? (row.value - c.basePercent) / e.points : 0, decimals: 4 } } },
      ] : [{ stat: 'physicalDamage', value: row.value, rounded: true,
        compact: { source: { stat: 'physicalDamage', value: c.physicalDamage }, multiplier: { stat: 'strength', value: c.percent / 100, decimals: 4 } } }];
    const score = chance ? e.points * B.blood.furyExecution.chance.sourceRatio * c.curveRatio : c.weight;
    const note = !e.active ? 'Fureur sanguinaire inactive : Exécution indisponible.' : chance
      ? `Score : ${e.points} Fureur × ${B.blood.furyExecution.chance.sourceRatio} × ${c.curveRatio} (courbe de Force) = ${score}. Chance : ${c.max} × ${score} / (${c.constant} + ${score}) = ${c.percent} %.`
      : threshold ? `Score : ${e.points} Fureur × ${c.sourceRatio} = ${score}. Seuil : ${c.basePercent} + (${c.maxPercent} − ${c.basePercent}) × ${score} / (${c.constant} + ${score}) = ${c.percent} % des HP maximum.`
      : `Score : ${e.strength} Force × ${c.attributeRatio} = ${score}. Bonus : ${c.basePercent} + (${c.maxPercent} − ${c.basePercent}) × ${score} / (${c.constant} + ${score}) = ${c.percent} % de PP. Dégâts : ${c.physicalDamage} × ${c.percent} / 100, arrondis au supérieur.`;
    const improvement = { stat, value: row.value, unit: row.unit, parts, note, execution: e, maximum: row.maximum, rounded: row.rounded };
    const contribution = { ...improvement, kind: 'umbra', input: row.origin, umbra: row.origin, state: 'normal' };
    return { ...improvement, system: row, improvement, contributions: [contribution] };
  }
  if (row.vitalityRegen) {
    const d = row.vitalityRegen, parts = d.parts.map(part => ({ ...part }));
    const adjustment = d.generated - parts.reduce((sum, part) => sum + part.value, 0);
    if (adjustment) parts.push({ stat: 'neutral', value: Math.abs(adjustment), operator: adjustment < 0 ? '−' : '+',
      unit: '', fixed: true, rounded: true, roundingAdjustment: true });
    const note = `Taux : ${d.percent} % = 99 × score / (98 + score). HP maximum : ${d.maxHP}. Soin arrondi en HP ; plafond total ${d.maximum} HP/jour (99 % des HP maximum). Limite : ${d.limit}.`;
    const component = (kind, input, value, terms, state = 'normal') => ({ kind, input, stat, value,
      parts: terms, state, unit: '', maximum: d.maximum, note,
      ...(kind === 'umbra' ? { umbra: row.origin } : {}) });
    const flat = value => [{ stat, value, unit: '', fixed: true }];
    const contributions = [
      component('umbra', row.origin, row.umbra > 0 ? d.generated : 0, row.umbra > 0 ? parts : [], 'X'),
      component('plus', `${row.key}Plus`, d.plusApplied + (row.umbra > 0 ? 0 : d.generated),
        [...flat(d.plusApplied), ...(row.umbra > 0 ? [] : parts)], '+'),
      component('normal', row.key, d.normalApplied, flat(d.normalApplied)),
      component('native', null, d.native, [{ stat: 'neutral', value: d.native, unit: '', fixed: true }]),
    ];
    return { stat, value: row.value, unit: '', system: row, contributions, note,
      improvement: { stat, value: d.generated, unit: '', parts, note },
      parts: contributions.filter(part => part.value !== 0).flatMap(part => part.parts),
      maximum: d.maximum, maximumReached: row.maximumReached, rounded: true };
  }
  if (row.critical || row.ratioPercent) {
    const sourceParts = row.criticalParts.filter(part => !(row.weaponMasteryCurve || row.movementCurve) || part.value !== 0).map(part => ({ ...part, unit: row.unit }));
    const c = row.ratioCurve;
    const score = c ? c.points * c.sourceRatio + (row.umbra > 0 || row.plus > 0 ? c.attributePoints * c.attributeRatio : 0) : 0;
    const h = row.hasteCurve, w = row.weaponMasteryCurve, m = row.movementCurve;
    let note = m ? `Score : ${m.count} × ${m.ratio} = ${m.weight}. Apport : ${m.base} + (${m.generationMax} − ${m.base}) × score / (${m.constant} + score). ${m.key === 'shift' ? 'Arrondi au plus proche. Plafond de +100 pour l’Umbra seule ; les autres déplacements s’ajoutent.' : 'Probabilité conservée sans arrondi entier ; plafond total de 99 %.'} Seuil de l’entité : ${m.limit}.` : w ? `Score : ${w.count} × ${w.ratio} = ${w.weight}. Apport : ${w.base} + (${w.generationMax} − ${B.weaponMastery[w.key].base}) × score / (${w.constant} + score). ${w.key === 'charge' ? 'Arrondi au plus proche ; 18 emplacements maximum, toutes sources comprises.' : 'La Force fournit le renforcement ; son ratio devient progressif avec l’Umbra.'} Seuil de l’entité : ${w.limit}.` : h ? `Hâte ${h.points} × ${h.sourceRatio} + ${STATS_DATA.find(stat => stat.key === h.attributeKey)?.name || h.attributeKey} ${h.attributePoints} × ${h.attributeRatio}. Réduction progressive : ${h.reduction} %.${row.key === 'attackProjectileSpeed' ? ` Vitesse : 100 × ${h.reduction} / (100 − ${h.reduction}) = ${h.generated} %.` : ''} Limite de l’entité : ${h.limit} points. Les bonus fixes s’ajoutent une seule fois.` : c ? `Score : ${c.points} Fureur × ${c.sourceRatio} + ${row.umbra > 0 || row.plus > 0 ? c.attributePoints : 0} Force × ${c.attributeRatio} = ${score}. Renforcement : ${c.max} × ${score} / (${c.constant} + ${score}) = ${c.generated} %. Les bonus fixes s’ajoutent une fois, dans la limite de ${c.max} %.` : '';
    if (row.penetrationCurve) {
      const p = row.penetrationCurve;
      const sourceName = STATS_DATA.find(stat => stat.key === row.origin)?.name || row.origin;
      const attributeName = STATS_DATA.find(stat => stat.key === p.attributeKey)?.name || p.attributeKey;
      const score = p.points * p.sourceRatio + (row.umbra > 0 || row.plus > 0 ? p.attributePoints * p.attributeRatio : 0);
      const conversion = p.breaking.floor < 0
        ? `Pénétration : score = ${p.generated} %. Plafond de pénétration débloqué ; résistance adverse limitée à ${p.breaking.floor} points au minimum.`
        : `Pénétration : ${p.max} × score / (${p.constant} + score) = ${p.generated} %. Plafond total ${p.max} % avant le premier palier.`;
      note = `${sourceName} ${p.points} × ${p.sourceRatio} + ${attributeName} ${row.umbra > 0 || row.plus > 0 ? p.attributePoints : 0} × ${p.attributeRatio} = ${score}. ${conversion} Limite de l’entité : ${p.limit} points. Les apports fixes s’ajoutent une seule fois.`;
    }
    const component = (kind, input, value, parts, state = 'normal') => ({ kind, input, stat, value, parts, state, unit: row.unit, maximum: kind === 'umbra' && w ? w.generationMax : row.maximum,
      ...(note && (kind === 'umbra' || kind === 'plus') ? { note } : {}),
      ...(kind === 'umbra' ? { umbra: row.origin } : {}) });
    const flat = value => [{ stat, value, unit: row.unit, fixed: true }];
    const contributions = [
      component('umbra', row.origin, row.umbra > 0 ? row.generated : 0, row.umbra > 0 ? sourceParts : [], row.uniquePassive ? 'normal' : 'X'),
      component('plus', `${row.key}Plus`, row.plusApplied + (row.umbra > 0 ? 0 : row.generated),
        [...flat(row.plusApplied), ...(row.umbra > 0 ? [] : sourceParts)], row.uniquePassive ? 'normal' : '+'),
      component('normal', row.key, row.normalApplied, flat(row.normalApplied)),
      component('native', null, row.fixed, [{ stat: 'neutral', value: row.fixed, unit: row.unit, fixed: true }]),
    ];
    return { stat, value: row.value, unit: row.unit, system: row, contributions, ...(note ? { note } : {}),
      improvement: { stat, value: row.generated, unit: row.unit, parts: sourceParts, ...(note ? { note } : {}) },
      parts: contributions.filter(part => part.value !== 0).flatMap(part => part.parts),
      maximum: row.maximum, maximumReached: row.maximumReached, rounded: row.rounded };
  }
  if (row.directPercentage) {
    const source = { stat: row.origin, value: row.generated, unit: row.unit, passiveCurve: row.passiveCurve,
      curvePreview: { current: { points: row.umbra, value: row.generated } } };
    const improvement = { stat, value: row.generated, unit: row.unit, parts: [source], passiveCurve: row.passiveCurve };
    const component = (kind, input, value, parts) => ({ kind, input, stat, value, unit: row.unit, parts, state: 'normal', maximum: row.maximum,
      ...(kind === 'umbra' ? { umbra: row.origin, passiveCurve: row.passiveCurve } : {}) });
    const contributions = [component('umbra', row.origin, row.generated, [source]),
      component('normal', row.key, row.normalApplied, [{ stat, value: row.normalApplied, unit: row.unit, fixed: true }]),
      component('plus', `${row.key}Plus`, row.plusApplied, [{ stat, value: row.plusApplied, unit: row.unit, fixed: true }])];
    return { stat, value: row.value, unit: row.unit, system: row, improvement, contributions,
      parts: contributions.filter(part => part.value !== 0).flatMap(part => part.parts),
      maximum: row.maximum, maximumReached: row.maximumReached, rounded: false };
  }
  const generatedUnit = row.converted ? '' : row.unit;
  const generatedParts = [];
  if (row.umbra && row.progression) generatedParts.push({ ...row.progression.source, unit: generatedUnit });
  else if (row.umbra) generatedParts.push({ stat: row.origin, value: row.base, unit: generatedUnit,
    ...(row.sourceRatio == null ? { curvePreview: { current: { points: row.umbra, value: row.base } } }
      : { compact: { source: { stat: row.origin, value: row.umbra }, multiplier: { stat: row.origin, value: row.sourceRatio } } }) });
  if (row.fixed) generatedParts.push({ stat: 'neutral', value: row.fixed, unit: generatedUnit, fixed: true });
  generatedParts.push(...row.bonuses.map(part => ({ ...part, unit: generatedUnit })));
  if (family?.ratioDecimals != null) for (const part of generatedParts) part.ratioDecimals = family.ratioDecimals;
  const improvement = { stat, unit: generatedUnit, parts: generatedParts,
    value: row.converted ? roundBalance(row.generated, B.generatedUmbraStats.sources[row.origin].decimals) : row.generated };
  const parts = [];
  const giftPart = row.umbraFlat ? { stat, value: row.umbraFlat, unit: row.unit, fixed: true } : null;
  if (row.normal !== 0) parts.push({ stat, value: row.normalApplied, unit: row.unit, fixed: true });
  if (row.plusApplied !== 0) parts.push({ stat, value: row.plusApplied, unit: row.unit, fixed: true });
  if (giftPart) parts.push(giftPart);
  if (row.converted && row.state !== 'normal') {
    parts.push({ stat: row.origin, value: row.conversion, unit: row.unit, rounded: true,
      arithmetic: { terms: [{ stat: row.origin, value: row.generated }, '→', { stat, value: row.conversion, unit: row.unit }] } });
  } else {
    parts.push(...generatedParts);
  }
  const difference = round(row.value - parts.reduce((sum, part) => sum + part.value, 0));
  if (difference) parts.push({ stat: 'neutral', value: Math.abs(difference), operator: difference < 0 ? '−' : '+', unit: row.unit, fixed: true,
    ...(family ? { roundingAdjustment: true } : {}) });
  if (parts.length && row.state !== 'normal' && row.rounded) parts[0].rounded = true;
  const sourceGroups = entity ? {
    normal: autonomousSourceParts(entity, row.key, row.normal),
    improved: autonomousSourceParts(entity, `${row.key}Plus`, row.plus),
  } : null;
  let contributions;
  if (family) {
    // Stat+ owns the attribute ratio once; the Umbra owns the remaining gain.
    // For percentage curves, subtract the converted attribute-only baseline.
    const attribute = row.progression && row.umbra > 0 ? 0 : row.attributeConversion;
    const plusValue = row.plus > 0 ? Math.min(row.plusApplied + attribute, row.enhanced) : row.plusApplied;
    const attributeModel = { stat, unit: '', parts: row.bonuses,
      value: roundBalance(row.bonuses.reduce((sum, part) => sum + part.value, 0), family.decimals) };
    const convertedPart = (source, value, calculation, operator = '+') => ({ stat: source, value, unit: row.unit, calculation, operator });
    const flatParts = (key, value) => {
      const raw = entity ? D_getStatContributions(entity, key, { resolveLabels: false, includePreview: true })
        .filter(source => source.category !== 'umbra') : [];
      const sources = raw.length && raw.every(source => source.mode !== 'percent') && round(raw.reduce((sum, part) => sum + part.value, 0)) === round(value)
        ? raw : entity ? autonomousSourceParts(entity, key, value) : [];
      return (sources.length ? sources : [{ value }]).map(part => ({ stat, value: part.value, unit: row.unit, fixed: true, malus: part.value < 0 }));
    };
    const component = (kind, input, value, componentParts) => {
      const terms = componentParts.filter(part => part.value !== 0 || !part.fixed);
      const adjustment = round(value - terms.reduce((sum, part) => sum + (part.operator === '−' ? -part.value : part.value), 0));
      if (adjustment) terms.push({ stat: 'neutral', value: Math.abs(adjustment), operator: adjustment < 0 ? '−' : '+', unit: row.unit, fixed: true, rounded: true,
        roundingAdjustment: kind !== 'normal' });
      return { kind, input, stat, value: round(value), unit: row.unit, parts: terms, maximum: row.maximum, maximumReached: row.maximumReached,
        state: row.uniquePassive || kind === 'normal' ? 'normal' : kind === 'umbra' ? 'X' : '+', ...(kind === 'umbra' ? { umbra: row.origin } : {}) };
    };
    contributions = [
      component('umbra', row.origin, row.enhanced - plusValue,
        row.converted ? [convertedPart(row.origin, row.conversion, improvement),
          ...(attribute ? [convertedPart(family.attribute, attribute, attributeModel, '−')] : [])]
          : row.progression && row.umbra > 0 ? [...generatedParts, ...(giftPart ? [giftPart] : [])]
            : generatedParts.filter(part => row.plus <= 0 || part.stat === row.origin)),
      component('plus', `${row.key}Plus`, plusValue,
        [...flatParts(`${row.key}Plus`, row.plusApplied), ...(row.plus > 0 && !(row.progression && row.umbra > 0)
          ? row.converted ? [convertedPart(family.attribute, attribute, attributeModel)] : row.bonuses : [])]),
      component('normal', row.key, row.normalApplied, flatParts(row.key, row.normal)),
    ];
  }
  return { stat, value: row.value, unit: row.unit, parts, system: row, sourceGroups, improvement, contributions,
    maximum: row.maximum, maximumReached: row.maximumReached, rounded: row.state !== 'normal' && row.rounded };
}

export function getStatSystemSourceTotals(entity, key) {
  const inputs = statDisplayRead(entity)?.inputs || E_getStatSystemInputs(entity);
  const final = calculateStatSources(inputs, key);
  if (B.generatedUmbraStats.sources[final.origin] || final.progression || final.critical || final.vitalityRegen || final.key === 'bloodThirsty' || final.bloodExecution) {
    return buildStatSystemModel(final, entity).contributions.filter(part => part.value !== 0).map(part => ({
      category: ['normal', 'native'].includes(part.kind) ? 'fixed' : part.kind,
      stat: part.stat, unit: part.unit, value: part.value, exclusive: true,
      normalValue: ['normal', 'native'].includes(part.kind) ? part.value : 0,
      improvedValue: ['normal', 'native'].includes(part.kind) ? 0 : part.value,
      calculations: { normal: { stat: part.stat, unit: part.unit, value: 0, parts: [] },
        improved: { stat: part.stat, unit: part.unit, value: 0, parts: [] },
        [['normal', 'native'].includes(part.kind) ? 'normal' : 'improved']: part },
      provenance: (part.input ? D_getStatInputProvenance(entity, part.input, part.kind === 'umbra' ? '' : part.unit) : [])
        .filter(source => source.state === (part.kind === 'plus' ? '+' : 'normal')),
      ...(part.umbra ? { umbra: part.umbra } : {}),
    }));
  }
  const sourceKeys = [key, `${key}Plus`];
  const contributions = sourceKeys.flatMap(sourceKey => autonomousSourceParts(entity, sourceKey, capacity(inputs[sourceKey]))
    .map(part => ({ ...part, key: sourceKey })));
  const totals = [];
  const active = new Set();
  const amount = sourceKey => contributions.filter(source => source.key === sourceKey && active.has(source.category))
    .reduce((sum, source) => sum + source.value, 0);
  const calculation = (category, before, after, kind) => {
    const stat = getDisplayStatKey(key);
    const component = row => {
      if (!row) return [];
      if (kind === 'normal') return [{ stat, value: row.normalApplied, unit: row.unit, fixed: true }];
      const model = buildStatSystemModel({ ...row, normal: 0, normalApplied: 0, value: row.enhanced });
      return model.parts.map(part => part.arithmetic && row.converted
        ? { ...part, calculation: model.improvement } : part);
    };
    const current = component(after);
    const previous = component(before);
    const parts = [];
    const signature = ({ rounded, ...value }) => JSON.stringify(value);
    // Cancel unchanged ratios. A later source only owns its actual increment.
    for (const part of current) {
      const match = previous.findIndex(other => signature(other) === signature(part));
      if (match >= 0) previous.splice(match, 1);
      else parts.push(part);
    }
    parts.push(...previous.map(part => ({ ...part, operator: part.operator === '\u2212' ? '+' : '\u2212' })));
    const sourceKey = kind === 'normal' ? key : `${key}Plus`;
    const fixed = parts.filter(part => part.fixed && part.stat === stat);
    const delta = round(fixed.reduce((sum, part) => sum + (part.operator === '\u2212' ? -part.value : part.value), 0));
    const raw = D_getStatContributions(entity, sourceKey, { resolveLabels: false, includePreview: true })
      .filter(source => source.category === category);
    const inputs = raw.length && raw.every(source => source.mode !== 'percent')
      && round(raw.reduce((sum, source) => sum + source.value, 0)) === delta
      ? raw.map(source => ({ stat, value: source.value, unit: after.unit, fixed: true, state: kind === 'normal' ? 'normal' : '+' }))
      : [{ stat, value: delta, unit: after.unit, fixed: true, state: kind === 'normal' ? 'normal' : '+' }];
    return { stat, unit: after.unit, parts: [...inputs, ...parts.filter(part => !fixed.includes(part))].filter(part => part.value !== 0),
      value: round(kind === 'normal' ? after.normalApplied - (before?.normalApplied || 0) : after.enhanced - (before?.enhanced || 0)) };
  };
  const add = (category, before, after) => {
    const normalValue = after.normalApplied - (before?.normalApplied || 0);
    const improvedValue = after.enhanced - (before?.enhanced || 0);
    const value = round(normalValue + improvedValue);
    if (value) totals.push({ category, value, normalValue: round(normalValue), improvedValue: round(improvedValue), stat: getDisplayStatKey(key), unit: final.unit,
      calculations: { normal: calculation(category, before, after, 'normal'), improved: calculation(category, before, after, 'improved') },
      ...(category === 'equipment' ? { family: 'fixed' } : {}),
      provenance: category === 'umbra' && final.umbra > 0 ? D_getStatInputProvenance(entity, final.origin)
        : ['fixed', 'equipment'].includes(category) ? D_getStatInputProvenance(entity, key, final.unit, category) : [],
      ...(category === 'umbra' && final.umbra > 0 ? { umbra: final.origin } : {}) });
  };
  let previous = calculateStatSources({ ...inputs, [key]: 0, [`${key}Plus`]: 0 }, key);
  add('umbra', null, previous);
  for (const category of ['fixed', 'stat', 'equipment', 'combat']) {
    active.add(category);
    const candidate = { ...inputs };
    for (const sourceKey of sourceKeys) candidate[sourceKey] = amount(sourceKey);
    const next = calculateStatSources(candidate, key);
    add(category, previous, next);
    previous = next;
  }
  return totals;
}

export {
  isStatSystemReady, getProgressiveStatKeys, getPointLimitedStatKeys, getUmbraThreshold, getStatPointThreshold,
  calculateProgressivePower, calculateStatPointLimit, describeStatPointLimit, getProgressiveRatio,
  calculateStatSources,
} from './statFormula.js';

export { getDirectingStatResult, getEntityVelocityTiming, getStatSystemResult } from './statRead.js';

export { applyStatSystemTotals } from './statTotals.js';
