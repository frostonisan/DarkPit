// Stat source pooling and formulas. Inputs are explicit; no entity runtime or rendering.
import { STAT_SYSTEM_ORIGINS, STAT_POINT_INPUTS, isPercentageStat } from '../data/statSources.js';
import { balanceData as B, roundBalance } from '../data/balanceData.js';
import { stats as STATS_DATA } from '../data/statsData.js';
import {
  calculateDodgePercent as E_calculateDodgePercent,
  calculateTranscendenceExtraLife as E_calculateTranscendenceExtraLife,
  calculatePrecisionPercent as E_calculatePrecisionPercent,
} from './statMath.js';
import { clampPenetrationPercent, calculateHypercognitionEssenceCount } from './statMath.js';
import { readStatSnapshotRules } from './statReadContext.js';

function capacity(value) { return Number(value?.max ?? value?.current ?? value) || 0; }

function round(value) { return roundBalance(value, 6); }

function clamp(value, maximum = Infinity, minimum = 0) { return Math.max(minimum, Math.min(maximum, value)); }

function term(stat, value, detail = {}) { return { stat, value, ...detail }; }

function product(ctx, stat, coefficient, rounding = value => value) { return term(stat,
  rounding(ctx.read(stat) * coefficient), { rounded: true,
    compact: { source: { stat, value: ctx.read(stat) }, multiplier: { stat, value: coefficient } } }); }

export function isStatSystemReady() { return true; }

export function getProgressiveStatKeys() {
  return globalThis.umbraProgression.getProgressiveStatKeys();
}

var umbraStatKeys;

function getUmbraStatKeys() {
  return umbraStatKeys ??= new Set(STATS_DATA.filter(stat => stat.nature === 'umbra').map(stat => stat.key));
}

var pointLimitedProgressiveKeys, pointLimitedKeys;

function readPointLimitedKeys() {
  const progressive = getProgressiveStatKeys();
  if (!pointLimitedProgressiveKeys || progressive.length !== pointLimitedProgressiveKeys.length
    || progressive.some((key, index) => key !== pointLimitedProgressiveKeys[index])) {
    pointLimitedProgressiveKeys = progressive;
    pointLimitedKeys = new Set([...progressive, ...getUmbraStatKeys()]);
  }
  return pointLimitedKeys;
}

export function getPointLimitedStatKeys() {
  return [...readPointLimitedKeys()];
}

export function getUmbraThreshold(entity) {
  return globalThis.umbraProgression.getUmbraThreshold(entity);
}

export function getStatPointThreshold(entity, key) {
  return getUmbraThreshold(entity);
}

export function calculateProgressivePower(source, attribute, cfg, origin, limit) {
  return globalThis.umbraProgression.calculateProgressivePower(source, attribute, cfg, origin, limit);
}

export function calculateStatPointLimit(natural, other = 0, crystal = 0, threshold) {
  return globalThis.umbraProgression.calculateStatPointLimit(natural, other, crystal, threshold);
}

var statPointNumberFormatter;

export function describeStatPointLimit(points) {
  if (points?.limit == null) return '';
  statPointNumberFormatter ??= new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 6 });
  const f = n => statPointNumberFormatter.format(Number(n.toFixed(6)));
  return `Seuil ${f(points.limit)} : naturels ${f(points.natural)} → ${f(points.naturalApplied)}, `
    + `bonus externes ${f(points.other)} → ${f(points.otherApplied)}${points.crystal ? `, cristaux ${f(points.crystal)} → ${f(points.crystalApplied)}` : ''} ; total ${f(points.value)} points. `
    + `Au-delà : niveaux ${f(points.levelRate * 100)} %, équipements et buffs ${f(points.otherRate * 100)} %. Cristaux ${f(points.crystalRate * 100)} %. Sous zéro : naturels ${f(points.levelRate * 100)} %, externes ${f(points.otherRate * 100)} %, cristaux ${f(points.crystalRate * 100)} %.`;
}

export function getProgressiveRatio(points, stat, limit) {
  return globalThis.umbraProgression.getProgressiveRatio(points, stat, limit);
}

function progressivePowerPart(stat, points, base, enabled = true, limit) {
  return globalThis.umbraProgression.progressivePowerPart(stat, points, base, enabled, limit);
}

function makeRules() {
  const rules = new Map();
  const add = (key, rule) => rules.set(key, rule);
  const addProgressive = (key, origin, cfg) => add(key, {
    base: c => progressivePowerPart(origin, c.umbra, cfg.ratios.source, true, c.limit).value,
    bonus: c => [progressivePowerPart(cfg.attribute, c.read(cfg.attribute), cfg.ratios.attribute, c.umbra > 0, c.limit)],
    flat: c => c.umbra * cfg.flatPerPoint, finish: round, sharedFlat: true, progressive: cfg,
  });
  for (const [origin, cfg] of Object.entries(B.generatedUmbraStats.sources)) {
    if (cfg.ratioPercent) {
      add(cfg.target, { ratioPercent: true, attribute: cfg.attribute,
        penetration: !!B.penetration.effects[cfg.target], vivacite: cfg.target === 'velocity' });
      continue;
    }
    if (cfg.progressive || cfg.resistance) {
      addProgressive(cfg.target, origin, cfg);
      continue;
    }
    const convert = ({
      physicalPen: clampPenetrationPercent,
      magicalPen: clampPenetrationPercent,
      dodge: E_calculateDodgePercent,
    })[cfg.target];
    add(cfg.target, { base: c => c.umbra * cfg.ratios.source,
      bonus: c => [product(c, cfg.attribute, cfg.ratios.attribute)],
      convert: convert && (value => convert(roundBalance(value, cfg.decimals))),
      finish: value => roundBalance(value, convert ? 6 : cfg.decimals),
      max: convert ? 99 : Infinity,
      sourceRatio: cfg.ratios.source, sharedFlat: true });
  }
  add('bullsEye', { directPercentage: true });
  add('dayHpRegen', { vitalityRegen: true });
  addProgressive('cognitiveExplosion', 'hypercognition', B.hypercognition.explosion);
  add('cognitiveGenerator', { base: c => calculateHypercognitionEssenceCount(c.umbra, c.limit), finish: Math.floor,
    finishTotal: Math.floor, max: B.hypercognition.essences.maxCount });
  add('extraLife', { base: c => E_calculateTranscendenceExtraLife(c.umbra, c.limit), finish: Math.floor });
  add('transcendenceTotal', { directPercentage: true });
  add('fatalSurvival', { ratioPercent: true, attribute: 'intelligence', astrality: true });
  add('astralBody', { ratioPercent: true, attribute: 'intelligence', astrality: true });
  add('criticalChance', { critical: true });
  add('criticalDamage', { critical: true });
  add('criticalResistance', { ratioPercent: true, attribute: 'strength' });
  add('alterationResistance', { ratioPercent: true, attribute: 'intelligence' });
  add('hindranceResistance', { ratioPercent: true, attribute: 'agility' });
  add('resilienceTotal', { directPercentage: true });
  add('controlledSpeed', { directPercentage: true, requiresUmbra: true });
  add('equilibreAggroReduction', { ratioPercent: true, attribute: 'intelligence', equilibre: true });
  add('equilibreInvisibleDetection', { ratioPercent: true, attribute: 'agility', equilibre: true });
  add('equilibreBalancedAttackChance', { directPercentage: true });
  add('imposingPresence', { ratioPercent: true, attribute: 'strength', robustnessPresence: true });
  for (const key of ['bloodFuryExecutionChance', 'bloodFuryTargetThreshold', 'bloodFuryExecutionDamage']) {
    add(key, { bloodExecution: true });
  }
  add('bloodThirsty', { ratioPercent: true, attribute: 'strength', bloodThirsty: true });
  add('hpBattleRegen', { ratioPercent: true, attribute: 'strength', battleRegen: true });
  for (const [key, effect] of Object.entries(B.attackTime.effects)) {
    add(key, { ratioPercent: true, attribute: effect.attribute, haste: true });
  }
  for (const key of ['shift', 'marathon', 'trailer']) add(key, { ratioPercent: true, movement: true });
  for (const [key, effect] of [['charge', 'charge'], ['weaponOrfevre', 'orfevre'], ['weaponCollector', 'trophy']]) {
    add(key, { ratioPercent: true, weaponMastery: effect });
  }
  return rules;
}

export function calculateStatSources(inputs, requestedKey = null, { effective = false, seuilUmbra } = {}) {
  if (!effective && !inputs[STAT_POINT_INPUTS]) {
    inputs = { ...inputs };
    const details = {};
    for (const key of getPointLimitedStatKeys()) if (Object.hasOwn(inputs, key)) {
      details[key] = calculateStatPointLimit(capacity(inputs[key]), 0, 0, getStatPointThreshold({ seuilUmbra }, key));
      inputs[key] = details[key].value;
    }
    inputs[STAT_POINT_INPUTS] = details;
  }
  // Definitions depend on configuration, not on the entity or requested key.
  // Share them only inside the existing synchronous, read-only snapshot.
  const rules = readStatSnapshotRules(makeRules);
  const results = new Map();
  const resolving = new Set();
  const evaluate = key => {
    if (results.has(key)) return results.get(key);
    const rule = rules.get(key);
    if (!rule) return { value: capacity(inputs[key]) };
    if (resolving.has(key)) throw new Error(`Stat dependency cycle: ${key}`);
    resolving.add(key);
    const uniquePassive = STATS_DATA.some(stat => stat.key === key && stat.uniquePassive);
    // Unique passives have no displayed +/X variants, but manual admin inputs
    // remain valid sources while balancing the game.
    const normal = capacity(inputs[key]);
    const plus = capacity(inputs[`${key}Plus`]);
    const origin = STAT_SYSTEM_ORIGINS[key];
    const umbra = Math.max(0, capacity(inputs[origin]));
    const improved = plus > 0 || umbra > 0;
    const limit = inputs[STAT_POINT_INPUTS]?.[origin]?.limit ?? getUmbraThreshold({ seuilUmbra });
    const ctx = { key, normal, plus, umbra, limit, read: stat => evaluate(stat).value,
      view: { stats: inputs, _statSystemFormula: true, seuilUmbra: limit } };
    if (rule.vitalityRegen) {
      const d = globalThis.umbraProgression.vitalityRegenDetails(umbra, ctx.read('strength'),
        Math.max(1, ctx.read('HP')), normal, plus, limit);
      const row = { key, origin, normal, plus, umbra, uniquePassive: false, vitalityRegen: d,
        value: d.value, unit: '', state: umbra > 0 ? 'X' : plus > 0 ? '+' : 'normal',
        generated: d.generated, base: d.generated, fixed: d.native, enhanced: d.generated + d.plusApplied,
        normalApplied: d.normalApplied, plusApplied: d.plusApplied, bonuses: [], umbraFlat: 0,
        present: normal !== 0 || plus !== 0 || umbra > 0, maximum: d.maximum,
        maximumReached: d.value >= d.maximum, rounded: true,
        pointLimit: inputs[STAT_POINT_INPUTS]?.[origin] };
      results.set(key, row); resolving.delete(key); return row;
    }
    if (rule.bloodExecution) {
      const execution = globalThis.umbraProgression.bloodFuryExecutionDetails(umbra, ctx.read('strength'),
        key === 'bloodFuryExecutionDamage' ? ctx.read('physicalDamage') : 0, limit);
      const value = key === 'bloodFuryExecutionChance' ? execution.chance.percent
        : key === 'bloodFuryTargetThreshold' ? execution.threshold.percent : execution.damage.value;
      const maximum = key === 'bloodFuryExecutionChance' ? execution.chance.max
        : key === 'bloodFuryTargetThreshold' ? execution.threshold.maxPercent : undefined;
      const row = { key, origin, normal: 0, plus: 0, umbra, uniquePassive: true, bloodExecution: execution,
        value, unit: key === 'bloodFuryExecutionDamage' ? '' : ' %', state: 'normal',
        base: value, generated: value, conversion: value, enhanced: value, fixed: 0, umbraFlat: 0,
        normalApplied: 0, plusApplied: 0, bonuses: [], attributeConversion: 0,
        present: umbra > 0, maximum, maximumReached: false, rounded: key === 'bloodFuryExecutionDamage',
        pointLimit: inputs[STAT_POINT_INPUTS]?.[origin] };
      results.set(key, row); resolving.delete(key); return row;
    }
    if (rule.critical || rule.ratioPercent) {
      const chance = key !== 'criticalDamage';
      const detail = rule.movement ? globalThis.umbraProgression.movementDetails(key, umbra, key === 'marathon' ? ctx.read('agility') : 0, normal, plus, limit)
        : rule.weaponMastery ? globalThis.umbraProgression.weaponMasteryDetails(rule.weaponMastery, umbra, ctx.read('strength'), normal, plus, limit)
        : rule.astrality ? (key === 'astralBody'
        ? globalThis.umbraProgression.astralBodyDetails(umbra, ctx.read('intelligence'), undefined, limit)
        : globalThis.umbraProgression.astralityChanceDetails(umbra, ctx.read('intelligence'), normal, plus, undefined, limit))
        : rule.bloodThirsty ? globalThis.umbraProgression.bloodThirstyDetails(umbra, ctx.read('strength'), normal, plus, undefined, limit)
        : rule.battleRegen ? globalThis.umbraProgression.indestructibilityRegenDetails(umbra, ctx.read('strength'), normal, plus, undefined, limit)
        : rule.haste ? globalThis.umbraProgression.hasteDetails(key, umbra, ctx.read(rule.attribute), normal, plus, limit)
        : rule.robustnessPresence ? globalThis.umbraProgression.robustnessPresenceDetails(umbra, ctx.read('strength'), normal, plus, undefined, limit)
        : rule.penetration ? globalThis.umbraProgression.penetrationDetails(key, umbra, ctx.read(rule.attribute), normal, plus, undefined, limit)
        : rule.ratioPercent ? globalThis.umbraProgression[rule.vivacite ? 'vivaciteDetails' : rule.equilibre ? 'equilibreDetails' : 'resilienceDetails'](key, umbra, ctx.read(rule.attribute), normal, plus, undefined, limit)
        : chance ? globalThis.umbraProgression.criticalChanceDetails(umbra, ctx.read('agility'), normal, plus, undefined, limit)
        : globalThis.umbraProgression.criticalDamageDetails(umbra, limit);
      const fixed = chance ? 0 : B.critical.damage.nativeBasePercent;
      const generated = chance ? detail.generated : detail.value;
      const value = chance ? detail.value : Math.max(0, fixed + normal + plus + generated);
      const parts = chance ? [detail.source, detail.attribute] : [detail];
      const row = { key, origin, normal, plus, umbra, uniquePassive, critical: !!rule.critical, ratioPercent: !!rule.ratioPercent,
        ...(rule.haste ? { hasteCurve: detail } : {}),
        ...(rule.weaponMastery ? { weaponMasteryCurve: detail } : {}),
        ...(rule.movement ? { movementCurve: detail } : {}),
        ...(rule.penetration ? { penetrationCurve: { ...detail, points: umbra,
          attributeKey: rule.attribute, attributePoints: ctx.read(rule.attribute), limit } } : {}),
        ...(rule.bloodThirsty ? { ratioCurve: { ...detail, points: umbra, attributePoints: ctx.read('strength') } } : {}),
        value, unit: ['charge', 'shift'].includes(key) ? '' : ' %', state: uniquePassive ? 'normal' : umbra > 0 ? 'X' : plus > 0 ? '+' : 'normal',
        fixed, generated, conversion: generated, enhanced: chance ? value - detail.normalApplied : generated + fixed + plus,
        normalApplied: chance ? detail.normalApplied : value - fixed - generated - plus,
        plusApplied: chance ? detail.plusApplied : plus,
        base: parts[0].value, bonuses: chance ? [parts[1]] : [], criticalParts: parts,
        umbraFlat: 0, attributeConversion: 0, present: normal !== 0 || plus !== 0 || umbra > 0,
        rounded: !chance || ['charge', 'shift'].includes(key), maximum: chance ? detail.max : undefined, maximumReached: chance && value >= detail.max,
        pointLimit: inputs[STAT_POINT_INPUTS]?.[origin] };
      results.set(key, row); resolving.delete(key); return row;
    }
    if (rule.directPercentage) {
      const curve = key === 'transcendenceTotal'
        ? globalThis.umbraProgression.transcendenceDetails(umbra, ctx.read('intelligence'), undefined, limit)
        : key === 'resilienceTotal'
        ? globalThis.umbraProgression.resilienceCancelDetails(umbra, ctx.read('strength'), undefined, limit)
        : key === 'equilibreBalancedAttackChance' ? globalThis.umbraProgression.balancedAttackDetails(umbra, ctx.read('intelligence'), undefined, limit)
        : key === 'controlledSpeed' ? globalThis.umbraProgression.controlledSpeedDetails(umbra, ctx.read('agility'), undefined, limit)
        : globalThis.umbraProgression.bullsEyeDetails(umbra, ctx.read('agility'), undefined, limit);
      const enabled = !rule.requiresUmbra || umbra > 0;
      const fixed = enabled ? clamp(curve.percent + normal, curve.max) : 0;
      const total = enabled ? clamp(curve.percent + normal + plus, curve.max) : 0;
      const pooled = { total, normal: fixed - curve.percent, plus: total - fixed };
      const row = { key, origin, normal, plus, umbra, uniquePassive, directPercentage: true,
        value: pooled.total, chancePercent: pooled.total, unit: ' %', state: 'normal',
        normalApplied: pooled.normal, plusApplied: pooled.plus, enhanced: curve.percent + pooled.plus,
        base: curve.percent, generated: curve.percent, conversion: curve.percent,
        fixed: 0, umbraFlat: 0, bonuses: [], attributeConversion: 0,
        present: normal !== 0 || plus !== 0 || umbra > 0, maximum: curve.max, maximumReached: pooled.total >= curve.max,
        rounded: false, converted: false, passiveCurve: curve,
        pointLimit: inputs[STAT_POINT_INPUTS]?.[origin], attributePointLimit: inputs[STAT_POINT_INPUTS]?.[curve.attribute || 'agility'] };
      results.set(key, row); resolving.delete(key); return row;
    }
    const base = improved && rule.base ? rule.base(ctx) : 0;
    let fixed = improved ? rule.fixed || 0 : 0;
    const bonuses = improved && rule.bonus ? rule.bonus(ctx) : [];
    for (const part of bonuses) if (!part.compact && !part.curvePreview && !part.arithmetic) {
      part.curvePreview = { current: { points: ctx.read(part.stat), value: part.value } };
    }
    if (umbra > 0 && rule.progressive?.minimumGenerated) fixed += Math.max(0,
      rule.progressive.minimumGenerated - base - bonuses.reduce((sum, part) => sum + part.value, 0) - rule.flat(ctx));
    const generated = base + fixed + bonuses.reduce((sum, part) => sum + part.value, 0);
    const conversion = rule.convert ? rule.convert(generated) : generated;
    const plusApplied = plus;
    const umbraFlat = rule.flat ? round(rule.flat(ctx)) : 0;
    // Direct gains share the output unit; only the generated ratio contribution is rounded.
    const enhancedInput = rule.sharedFlat ? plusApplied + umbraFlat + (rule.finish || round)(conversion)
      : improved ? (rule.finish || round)(plusApplied + conversion) : 0;
    const enhanced = key === 'armor' || rule.progressive?.integerPool ? Math.round(enhancedInput) : rule.sharedFlat ? Math.min(enhancedInput, rule.max ?? Infinity)
      : clamp(enhancedInput, rule.max);
    const total = normal + (rule.sharedFlat && key !== 'armor' && !rule.progressive?.integerPool ? enhancedInput : enhanced);
    const value = round(clamp(key === 'armor' || rule.progressive?.integerPool ? Math.round(total) : rule.finishTotal ? rule.finishTotal(total) : total, rule.max, rule.min));
    // Composition labels never alter the pooled improvement or its ratios.
    const state = uniquePassive ? 'normal' : rule.sharedFlat ? umbra > 0 ? 'X' : plus > 0 ? '+' : 'normal' : umbra > 0
      ? plus > 0 ? normal !== 0 ? 'Ω' : '◆' : normal !== 0 ? '◇' : '+'
      : plus > 0 ? normal !== 0 ? 'X' : '+' : 'normal';
    const attributePoints = bonuses.reduce((sum, part) => sum + part.value, 0);
    const attributeConversion = rule.sharedFlat && plus > 0
      ? (key === 'armor' || rule.progressive?.integerPool ? Math.round : rule.finish || round)(rule.convert ? rule.convert(attributePoints) : attributePoints) : 0;
    const progression = rule.progressive ? {
      source: progressivePowerPart(origin, umbra, rule.progressive.ratios.source, true, limit),
      attribute: bonuses[0], sourcePoints: inputs[STAT_POINT_INPUTS]?.[origin],
      attributePoints: inputs[STAT_POINT_INPUTS]?.[rule.progressive.attribute],
      limit: inputs[STAT_POINT_INPUTS]?.[origin]?.limit ?? getUmbraThreshold({ seuilUmbra }),
    } : null;
    if (progression) {
      progression.source.note += ' ' + describeStatPointLimit(progression.sourcePoints);
      if (bonuses[0]) bonuses[0].note += ' ' + describeStatPointLimit(progression.attributePoints);
    }
    const row = { key, origin, normal, plus, plusApplied, umbra, umbraFlat, base, fixed, bonuses, generated, conversion, enhanced, value, progression,
      attributeConversion, uniquePassive,
      normalApplied: round(value - enhanced), state,
      present: normal !== 0 || plus !== 0 || umbra > 0, maximum: rule.max, maximumReached: value >= (rule.max ?? Infinity),
      unit: isPercentageStat(key) && !rule.progressive?.resistance && !rule.progressive?.dodge ? ' %' : '',
      ...(rule.progressive?.dodge ? { dodgePoints: true, chancePercent: globalThis.umbraProgression.dodgeChancePercent(value) } : {}),
      ...(rule.progressive?.precision ? { precisionPoints: true, chancePercent: E_calculatePrecisionPercent(value) } : {}),
      ...(rule.progressive?.resistance ? { resistancePoints: true,
        reductionRatio: globalThis.umbraProgression.resistanceReductionRatio(value,
          globalThis.umbraProgression.getResistanceConstant(key)) } : {}),
      converted: !!rule.convert, sourceRatio: progression?.source.coefficient ?? rule.sourceRatio,
      rounded: !!rule.finish || !!rule.convert };
    results.set(key, row);
    resolving.delete(key);
    return row;
  };
  if (requestedKey) return evaluate(requestedKey);
  for (const key of rules.keys()) evaluate(key);
  return results;
}

export { capacity, round, getUmbraStatKeys, readPointLimitedKeys };
