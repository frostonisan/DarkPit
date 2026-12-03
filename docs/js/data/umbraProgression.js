// Réglages et calculs communs au jeu et à Index 14 / Maj.
// Modifier ici la limite, les courbes ou les bases ; balanceData.js les réutilise.
// Classic script compatible with file://; no DOM, storage or game bootstrap.
(() => {
  'use strict';
  if (globalThis.umbraProgression) return;
  const defaultUmbraThreshold = 150;
  const penetration = {
    curve: { constant: 98, maxPercent: 99 },
    breaking: { ratio: 0.5, firstDepths: [10, 50], repeatingDepths: [100, 250, 500] },
    effects: {
      physicalPen: { origin: 'brutality', target: 'physicalPen', attribute: 'strength',
        ratioPercent: true, ratioDecimals: 6, ratios: { source: 1, attribute: 0.5 } },
      magicalPen: { origin: 'inflexion', target: 'magicalPen', attribute: 'intelligence',
        ratioPercent: true, ratioDecimals: 6, ratios: { source: 1, attribute: 0.5 } },
    },
  };
  function penetrationDetails(key, points, attributePoints = 0, normal = 0, plus = 0,
    settings = penetration.effects[key], limit = defaultUmbraThreshold) {
    const breaking = resistanceBreakDetails(settings.origin, points, limit);
    const curve = { ...penetration.curve, ...settings };
    if (breaking.floor < 0) curve.maxPercent = undefined;
    return { ...ratioPercentDetails(settings.origin, settings.attribute, points, attributePoints,
      normal, plus, curve, limit), breaking };
  }
  // Effective Umbra points have already passed through acquisition thresholds.
  // The tier unlock is independent of the penetration's attribute contribution.
  function resistanceBreakDetails(origin, points, limit = defaultUmbraThreshold) {
    points = Math.max(0, Math.min(Number.MAX_VALUE, capacity(points)));
    const ratio = penetration.breaking.ratio * getProgressiveRatio(points, origin, limit);
    const score = Math.min(Number.MAX_VALUE, points * ratio);
    const { firstDepths, repeatingDepths } = penetration.breaking;
    const depths = [...firstDepths];
    // At most one decimal cycle is needed, even for very large scores.
    const scale = 10 ** Math.max(0, Math.floor(Math.log10(Math.max(100, score))) - 2);
    depths.push(...repeatingDepths.map(depth => depth * scale), repeatingDepths[0] * scale * 10);
    const depth = Math.max(0, ...depths.filter(value => value <= score));
    const nextDepth = Math.min(...depths.filter(value => value > score));
    return { origin, points, limit, ratio, score, floor: depth > 0 ? -depth : 0,
      nextFloor: Number.isFinite(nextDepth) ? -nextDepth : null };
  }
  function penetratedResistanceDetails(points, percent = 0, floor = 0, constant = resistanceCurve.physicalConstant) {
    const base = capacity(points);
    // Penetration never heals an already negative resistance towards zero.
    const raw = base > 0 ? base * (1 - Math.max(0, capacity(percent)) / 100) : base;
    const value = Math.max(Math.min(0, capacity(floor)), raw);
    const reduction = Math.sign(value) * resistanceReductionRatio(Math.abs(value), constant);
    return { base, raw, value, floor, reduction };
  }
  const movement = {
    charges: {
      constant: 98, reserveBase: 3, reserveMax: 100, reserveRatio: 0.15,
      baseStartingPercent: 30, maxStartingPercent: 99, startingAgilityRatio: 0.3,
      chanceMaxPercent: 99, marathonBasePercent: 5, marathonAgilityRatio: 0.3,
      trailerBasePercent: 3, trailerMovementRatio: 0.6,
      refillBaseAmount: 1, trailerRefillAmount: 2,
      // Existing daily allowance for the entity's own reserve, outside the Umbra.
      nativeStarting: { agilityCap: 150, maxAgilityBonusPercent: 70, divider: 50 },
    },
  };
  function movementDetails(key, points, agility = 0, normal = 0, plus = 0, limit = defaultUmbraThreshold) {
    const cfg = movement.charges, reserve = key === 'shift', starting = key === 'starting';
    points = Math.max(0, capacity(points)); agility = Math.max(0, capacity(agility));
    normal = capacity(normal); plus = capacity(plus);
    const active = points > 0, enabled = active || (!reserve && !starting && plus > 0);
    const stat = reserve || key === 'trailer' ? 'movement' : 'agility';
    const count = stat === 'movement' ? points : agility;
    const coefficient = reserve ? cfg.reserveRatio : starting ? cfg.startingAgilityRatio
      : key === 'marathon' ? cfg.marathonAgilityRatio : cfg.trailerMovementRatio;
    const ratio = coefficient * (active ? getProgressiveRatio(count, stat, limit) : 1);
    const weight = enabled ? Math.min(Number.MAX_VALUE, count * ratio) : 0;
    const maximum = reserve ? cfg.reserveMax : starting ? cfg.maxStartingPercent : cfg.chanceMaxPercent;
    const base = enabled ? reserve ? cfg.reserveBase : starting ? cfg.baseStartingPercent
      : key === 'marathon' ? cfg.marathonBasePercent : cfg.trailerBasePercent : 0;
    const raw = base + (weight > 0 ? (maximum - base) / (1 + cfg.constant / weight) : 0);
    const generated = reserve ? Math.round(raw) : Math.min(maximum - Number.EPSILON * maximum, raw);
    // Only the Umbra reserve is capped at 100. Native and direct capacities add afterwards.
    const max = reserve ? undefined : maximum;
    const pool = value => reserve ? Math.max(0, Math.round(value)) : Math.max(0, Math.min(maximum, value));
    const fixed = pool(generated + normal), value = pool(generated + normal + plus);
    const unit = reserve ? '' : ' %';
    const part = (sourceStat, value) => ({ stat: sourceStat, value, unit, rounded: false,
      compact: { source: { stat: sourceStat, value: count }, multiplier: { stat: sourceStat,
        value: count > 0 ? value / count : 0, decimals: 6 } } });
    return { key, points, agility, limit, active, base, raw, generated, value, weight, ratio, count,
      max, generationMax: maximum, constant: cfg.constant, unit,
      normalApplied: fixed - generated, plusApplied: value - fixed,
      source: reserve ? part('movement', generated) : { stat: 'neutral', value: base, unit, fixed: true },
      attribute: part(stat, reserve ? 0 : generated - base) };
  }
  const vitalityRegenRatio = (98 * 5 / (99 - 5)) / (3 * 150 * 1.85);
  const vitality = {
    hp: { target: 'HP', attribute: 'strength', decimals: 0, progressive: true, integerPool: true,
      ratios: { source: 1, attribute: 0.5 }, flatPerPoint: 1, minimumGenerated: 10 },
    regeneration: { constant: 98, maxPercent: 99, minTotalBaseAmount: 1, ratioDecimals: 6,
      ratios: { source: vitalityRegenRatio * 2, attribute: vitalityRegenRatio } },
  };
  function vitalityRegenDetails(points, strength = 0, maxHP = 0, normal = 0, plus = 0, limit = defaultUmbraThreshold) {
    const cfg = vitality.regeneration;
    points = Math.max(0, capacity(points)); maxHP = Math.max(0, capacity(maxHP));
    normal = capacity(normal); plus = capacity(plus);
    const curve = ratioPercentDetails('vitality', 'strength', points, strength, 0, plus, cfg, limit);
    // Keep the percentage continuous; round only HP, without exceeding 99%.
    const maximum = Math.floor(maxHP * cfg.maxPercent / 100);
    const generated = Math.min(maximum, Math.round(maxHP * curve.generated / 100));
    const parts = [curve.source, curve.attribute].map(part => ({ ...part, unit: '',
      value: maxHP * part.value / 100,
      compact: { source: part.compact.source, multiplier: { ...part.compact.multiplier,
        value: part.compact.multiplier.value * maxHP / 100 } } }));
    const native = Math.min(maximum - generated, normal > 0 ? 0 : cfg.minTotalBaseAmount);
    const fixed = Math.max(0, Math.min(maximum, generated + native + normal));
    const value = Math.max(0, Math.min(maximum, fixed + plus));
    return { value, generated, native, normalApplied: fixed - generated - native,
      plusApplied: value - fixed, maximum, maxHP, percent: curve.generated,
      points, strength, limit, curve, parts };
  }
  // Fixed calibration, independent of the entity threshold. Charge uses the
  // Umbra alone; the two autonomous improvements use Force. At 150 points:
  // 9 slots (rounded), 41% equipment efficiency and 40% collection bonus.
  const weaponMastery = {
    charge: { base: 1, max: 18, constant: 98, ratio: (98 * 22 / 27) / (150 * 1.85), stat: 'weaponMastery', unit: '' },
    orfevre: { base: 1, max: 100, constant: 98, ratio: (98 * 40 / 59) / (150 * 1.85), stat: 'strength', unit: ' %' },
    trophy: { base: 5, max: 99, constant: 98, ratio: (98 * 35 / 59) / (150 * 1.85), stat: 'strength', unit: ' %' },
  };
  function weaponMasteryDetails(key, points, strength = 0, normal = 0, plus = 0, limit = defaultUmbraThreshold) {
    const cfg = weaponMastery[key], charge = key === 'charge';
    points = Math.max(0, capacity(points)); strength = Math.max(0, capacity(strength));
    normal = capacity(normal); plus = charge ? 0 : capacity(plus);
    const active = points > 0, enabled = active || (!charge && plus > 0);
    const count = charge ? points : strength;
    const ratio = cfg.ratio * (active ? getProgressiveRatio(count, cfg.stat, limit) : 1);
    const weight = enabled ? Math.min(Number.MAX_VALUE, count * ratio) : 0;
    const base = active ? cfg.base : 0;
    const bonus = weight > 0 ? (cfg.max - cfg.base) / (1 + cfg.constant / weight) : 0;
    const raw = base + bonus;
    const generated = charge ? Math.round(raw) : raw;
    // Charge debt remains signed; slot allocation clamps it separately.
    // Direct equipment efficiency may exceed the Umbra's own asymptote.
    const maximum = key === 'orfevre' ? Infinity : cfg.max;
    const pool = n => charge ? Math.min(maximum, Math.round(n)) : Math.max(0, Math.min(maximum, n));
    const fixed = pool(generated + normal), value = pool(generated + normal + plus);
    const part = (stat, n, amount) => ({ stat, value: amount, unit: cfg.unit, rounded: false,
      compact: { source: { stat, value: n }, multiplier: { stat, value: n > 0 ? amount / n : 0, decimals: 6 } } });
    return { key, points, strength, limit, active, base, raw, generated, value, weight, ratio, count,
      max: maximum, generationMax: cfg.max, constant: cfg.constant, unit: cfg.unit,
      normalApplied: fixed - generated, plusApplied: value - fixed,
      source: charge ? part('weaponMastery', points, generated) : { stat: 'neutral', value: base, unit: cfg.unit, fixed: true },
      attribute: part('strength', strength, charge ? 0 : bonus) };
  }
  function getUmbraThreshold(entity) {
    const threshold = Number(entity?.seuilUmbra ?? defaultUmbraThreshold);
    return Number.isFinite(threshold) && threshold >= 0 ? threshold : defaultUmbraThreshold;
  }
  const progression = {
      // Largeur des cycles de ratio ; la limite normale vient de chaque entité.
      limit: 150,
      levelOverflowRate: 0.10,
      otherOverflowRate: 0.50,
      crystalRate: 1,
      // Un cycle garde sa largeur propre. +85 % de la base sur un cycle normal.
      curve: { profile: 'exp', intensity: 2.5, gainPercent: 85, residualPercent: 0.05 },
      // Surcharges indépendantes possibles : ex. strength: { intensity: 3 }.
      curves: { weaponMastery: {}, haste: {}, mysticism: {}, esoterism: {}, ambidextry: {}, bloodFury: {}, strength: {}, vigueur: {}, intelligence: {}, esprit: {}, agility: {}, finesse: {}, constitution: {}, integrite: {}, adresse: {}, vision: {}, criticalPower: {}, resilience: {}, equilibre: {}, vivacite: {}, robustness: {}, astrality: {} },
    };
  // Conversions physique et magique indépendantes de la limite d'acquisition.
  const resistanceCurve = { physicalConstant: 70, magicalConstant: 70, maxPercent: 99 };
  const dodgeCurve = { constant: 98, maxPercent: 99 };
  // Direct passive percentage: the first Vision point grants 1%; Agility
  // accelerates the remaining progression without moving that first point.
  const bullsEyeCurve = { constant: 98, maxPercent: 99, firstPointPercent: 1, agilityInfluence: 1 };
  const precisionCurve = { firstPointPercent: 5, minPercent: 5, maxPercent: 80, growthK: 0.025, decimals: 1 };
  const vision = { bullsEyeCurve };
  // Fixed 150/150 calibration, independent of the owner's point limit.
  // Each effect keeps its original supporting attribute and its own curve.
  const hasteEffect = (reference, attribute, firstPointPercent = 0) => {
    const base = (98 * reference / (95 - reference)) / (150 * 1.85 * 3);
    return { attribute, maxPercent: 95, constant: 98, firstPointPercent, ratioDecimals: 6,
      ratios: { source: base * 2, attribute: base } };
  };
  const haste = {
    reductionCapPercent: 95,
    projectileSpeedBasePercent: 100,
    effects: {
      attackPreparationReduc: hasteEffect(61.1, 'intelligence', 1.5),
      attackCooldownReduc: hasteEffect(25, 'intelligence'),
      attackExecutionReduc: hasteEffect(25, 'strength'),
      attackRecoveryReduc: hasteEffect(25, 'agility'),
      attackProjectileSpeed: hasteEffect(25, 'strength'),
    },
  };
  function hasteProjectileMaximum() {
    const cap = haste.effects.attackProjectileSpeed.maxPercent;
    return haste.projectileSpeedBasePercent * cap / (100 - cap);
  }
  function hasteDetails(key, points, attributePoints = 0, normal = 0, plus = 0, limit = defaultUmbraThreshold) {
    const cfg = haste.effects[key];
    const detail = ratioPercentDetails('haste', cfg.attribute, points, attributePoints, 0, plus, cfg, limit);
    const minimum = points > 0 ? cfg.firstPointPercent : 0;
    if (detail.generated < minimum) {
      detail.source.value += minimum - detail.generated;
      detail.source.compact.multiplier.value = detail.source.value / points;
      detail.generated = minimum;
    }
    const reduction = detail.generated;
    if (key === 'attackProjectileSpeed') {
      detail.generated = haste.projectileSpeedBasePercent * reduction / (100 - reduction);
      const scale = reduction > 0 ? detail.generated / reduction : 0;
      for (const part of [detail.source, detail.attribute]) {
        part.value *= scale;
        part.compact.multiplier.value *= scale;
      }
      detail.max = hasteProjectileMaximum();
    }
    const fixed = Math.max(0, Math.min(detail.max, detail.generated + capacity(normal)));
    detail.value = Math.max(0, Math.min(detail.max, detail.generated + capacity(normal) + capacity(plus)));
    detail.normalApplied = fixed - detail.generated;
    detail.plusApplied = detail.value - fixed;
    return { ...detail, reduction, points: Math.max(0, capacity(points)),
      attributeKey: cfg.attribute, attributePoints: Math.max(0, capacity(attributePoints)), limit };
  }
  const critical = {
    chanceCurve: { constant: 98, maxPercent: 99, ratios: { source: 1, attribute: 0.5 } },
    damage: { nativeBasePercent: 50, sourceRatio: 1 },
  };
  // The three resistances share the same curve and base ratios; only their
  // supporting attribute differs. Exclusive cancellation has its own ratio.
  const resilienceCurve = { constant: 98, maxPercent: 50 };
  const resilience = {
    criticalResistance: { ...resilienceCurve, attribute: 'strength', ratios: { source: 1, attribute: 0.5 } },
    alterationResistance: { ...resilienceCurve, attribute: 'intelligence', ratios: { source: 1, attribute: 0.5 } },
    hindranceResistance: { ...resilienceCurve, attribute: 'agility', ratios: { source: 1, attribute: 0.5 } },
    // Exclusive cancellation shares the spread, with a lower ceiling and its own ratio.
    resilienceTotal: { ...resilienceCurve, maxPercent: 25, attribute: 'strength', sourceRatio: 0.25, attributeInfluence: 1 },
  };
  const equilibre = {
    equilibreAggroReduction: { constant: 98, maxPercent: 60, attribute: 'intelligence', ratios: { source: 1, attribute: 0.5 } },
    equilibreInvisibleDetection: { constant: 98, maxPercent: 99, attribute: 'agility', ratios: { source: 1, attribute: 0.5 } },
    equilibreBalancedAttackChance: { constant: 25, maxPercent: 40, attribute: 'intelligence', sourceRatio: 0.25, attributeInfluence: 1 },
  };
  const vivacite = {
    velocity: { target: 'velocity', attribute: 'agility', decimals: 6, ratioPercent: true,
      constant: 98, maxPercent: 65, ratios: { source: 1, attribute: 0.5 } },
    controlledSpeed: { constant: 25, maxPercent: 99, attribute: 'agility', sourceRatio: 0.25, attributeInfluence: 1 },
    retreat: { basePercent: 50, maxPercent: 99 },
    movementRecoilPercent: 20,
  };
  // Réglages d’Astralité, partagés par le combat, les helpers et index-14.
  // Les bases multiplient les courbes propres d’Astralité et de l’attribut.
  const astrality = {
    fatalSurvival: { maxPercent: 99, firstPointPercent: 1, ratios: { source: 1, attribute: 0.5 } },
    // Même délai pour toutes les sources de Survie fatale. Seule l’Umbra
    // permet à l’Agilité de le réduire ; aucun délai supplémentaire après le soin.
    astralCooldown: { baseSeconds: 5, minSeconds: 2, constant: 98, attributeRatio: 0.5 },
    // La Force seule augmente le budget. Il est versé pendant le cooldown astral.
    astralReturn: { basePercent: 10, maxPercent: 99, constant: 98,
      ratios: { attribute: 0.5 },
      // HP distribués par versement, selon le budget total de soin.
      ticks: [{ from: 0, amount: 1 }, { from: 100, amount: 2 }, { from: 300, amount: 3 }] },
    // Jet seulement à l’état inactif ; l’attente repart à la fin de l’effet.
    astralBody: { maxPercent: 25, firstPointPercent: 1, ratios: { source: 1, attribute: 0.5 },
      checkSeconds: 3, baseDurationSeconds: 3, opacity: 0.5 },
  };
  const transcendence = {
    extraLife: { referencePoints: 150, referenceLives: 7, exponent: 0.4626 },
    // 150 Transcendance / 150 Intelligence => 10,24 %, with the shared ratio 1,85.
    consoProtection: { maxPercent: 99, constant: 2405.361328125,
      sourceRatio: 1, attribute: 'intelligence', attributeInfluence: 1, ratioDecimals: 4 },
    cooldown: { baseSeconds: 5, minSeconds: 2, constant: 98, attributeRatio: 0.5 },
  };
  // Fixed calibration: chance 12.4% at 10/0 and 20% at 1/35;
  // damage 20% base + 20% from Ambidextrie + 75% from Agility at 150/150.
  // Changing the entity limit or a curve never renormalizes these coefficients.
  const ambidextry = {
    chance: { constant: 98, maxPercent: 99, ratioDecimals: 4,
      ratios: { source: 1.228578840119629, attribute: 0.47771102717543173 } },
    damage: { basePercent: 20, ratioDecimals: 4,
      ratios: { source: 20 / (150 * 1.85), attribute: 75 / (150 * 1.85) } },
  };
  function ambidextryChanceDetails(points, agility = 0, limit = defaultUmbraThreshold) {
    return ratioPercentDetails('ambidextry', 'agility', points, agility, 0, 0, ambidextry.chance, limit);
  }
  function ambidextryDamageDetails(points, agility = 0, limit = defaultUmbraThreshold) {
    points = Math.max(0, capacity(points)); agility = Math.max(0, capacity(agility));
    const cfg = ambidextry.damage, active = points > 0;
    const part = (stat, count, base) => {
      const ratio = base * getProgressiveRatio(count, stat, limit);
      const value = active ? count * ratio : 0;
      return { stat, value, unit: ' %', rounded: false,
        compact: { source: { stat, value: count }, multiplier: { stat, value: active ? ratio : 0, decimals: cfg.ratioDecimals } } };
    };
    const source = part('ambidextry', points, cfg.ratios.source);
    const attribute = part('agility', agility, cfg.ratios.attribute);
    const base = active ? cfg.basePercent : 0;
    return { points, agility, limit, active, base, source, attribute, value: base + source.value + attribute.value };
  }
  // Fixed 150/150 calibration: 20%, 12s, +199% preparation, +60% damage.
  // Mysticisme contributes twice as much as Intelligence; limits never recalibrate these bases.
  const mysticismRatios = score => ({ source: score / (150 * 1.85 * 1.5), attribute: score / (150 * 1.85 * 3) });
  const mysticism = {
    proc: { base: 5, max: 99, constant: 98, ratios: mysticismRatios(98 * 15 / 79), unit: ' %' },
    trance: { base: 2, max: 20, constant: 98, ratios: mysticismRatios(98 * 10 / 8), unit: ' s' },
    preparation: { base: 100, max: 400, constant: 98, ratios: mysticismRatios(98 * 99 / 201), unit: ' %' },
    damage: { base: 10, ratios: mysticismRatios(50), unit: ' %' },
  };
  function mysticismDetails(key, points, intelligence = 0, limit = defaultUmbraThreshold) {
    points = Math.max(0, capacity(points)); intelligence = Math.max(0, capacity(intelligence));
    const cfg = mysticism[key], active = points > 0, base = active ? cfg.base : 0;
    const sourceRatio = cfg.ratios.source * getProgressiveRatio(points, 'mysticism', limit);
    const attributeRatio = cfg.ratios.attribute * getProgressiveRatio(intelligence, 'intelligence', limit);
    const sourceWeight = active ? points * sourceRatio : 0;
    const attributeWeight = active ? intelligence * attributeRatio : 0;
    const weight = sourceWeight + attributeWeight;
    const generated = cfg.max == null ? weight : weight > 0 ? (cfg.max - base) / (1 + cfg.constant / weight) : 0;
    const sourceValue = weight > 0 ? generated * sourceWeight / weight : 0;
    const part = (stat, count, value) => ({ stat, value, unit: cfg.unit, rounded: false,
      compact: { source: { stat, value: count }, multiplier: { stat, value: count > 0 ? value / count : 0, decimals: 6 } } });
    return { key, points, intelligence, limit, active, base, generated, value: base + generated,
      source: part('mysticism', points, sourceValue), attribute: part('intelligence', intelligence, generated - sourceValue),
      sourceRatio, attributeRatio, weight, max: cfg.max, constant: cfg.constant, unit: cfg.unit };
  }
  // Fixed calibration at 150 Occultisme / 150 Agility: 65%, 98%, +75 points, +25%.
  // The entity limit changes retained points and curve progression, never these bases.
  const occultismRatios = score => ({ source: score / (150 * 1.85 * 1.5), attribute: score / (150 * 1.85 * 3) });
  const occultism = {
    invisibility: { base: 50, max: 99, constant: 98, ratios: occultismRatios(98 * 15 / 34), unit: ' %' },
    avoidance: { base: 90, max: 99, constant: 98, ratios: occultismRatios(98 * 8), unit: ' %' },
    dodge: { base: 50, ratios: occultismRatios(25), unit: '', rounded: true },
    critical: { base: 0, max: 99, constant: 98, ratios: occultismRatios(98 * 25 / 74), unit: ' %' },
    forcedTarget: { avoidChancePercent: 50 },
    drawbacks: { shadowFragilityPercent: 100, preparationSpeedDebuffPercent: 100 },
  };
  function occultismDetails(key, points, agility = 0, limit = defaultUmbraThreshold) {
    points = Math.max(0, capacity(points)); agility = Math.max(0, capacity(agility));
    const cfg = occultism[key], active = points > 0, base = active ? cfg.base : 0;
    const detail = ratioPercentDetails('occultism', 'agility', points, agility, 0, 0,
      { ...cfg, ratioDecimals: 4, maxPercent: cfg.max == null ? undefined : cfg.max - cfg.base }, limit);
    const raw = base + detail.value;
    // Keep the asymptote below its ceiling even after floating-point addition.
    const value = cfg.rounded ? Math.round(raw) : cfg.max == null ? raw : Math.min(cfg.max - Number.EPSILON * cfg.max, raw);
    const part = source => ({ ...source, unit: cfg.unit, rounded: false });
    return { key, points, agility, limit, active, base, generated: detail.generated, raw, value,
      source: part(detail.source), attribute: part(detail.attribute),
      sourceRatio: detail.sourceRatio, attributeRatio: detail.attributeRatio,
      weight: active ? Math.min(Number.MAX_VALUE, points * detail.sourceRatio + agility * detail.attributeRatio) : 0,
      max: cfg.max, constant: cfg.constant, unit: cfg.unit, rounded: !!cfg.rounded };
  }
  // Preserve 95% magical reduction at 150 Agility (shared curve 1.85).
  // Piercing uses exactly half the resolved magical reduction, not half a score.
  const esoterism = {
    chance: { constant: 98, maxPercent: 99, firstPointPercent: 2, ratioDecimals: 4, ratios: { source: 1, attribute: 0 } },
    reduction: { basePercent: 40, maxPercent: 99, constant: 98, attributeRatio: 98 * 55 / (4 * 150 * 1.85), ratioDecimals: 4 },
    piercing: { constant: 98, maxPercent: 99, ratioDecimals: 4, ratios: { source: 0, attribute: 0.5 }, reductionRatio: 0.5 },
    cooldown: { baseSeconds: 5, minSeconds: 2, constant: 98, attributeRatio: 0.5 },
  };
  function esoterismChanceDetails(points, limit = defaultUmbraThreshold) {
    const result = ratioPercentDetails('esoterism', 'intelligence', points, 0, 0, 0, esoterism.chance, limit);
    const minimum = points > 0 ? Math.min(result.max, Math.max(0, esoterism.chance.firstPointPercent)) : 0;
    if (result.value < minimum) {
      result.source.value = result.value = result.generated = minimum;
      result.source.compact.multiplier.value = minimum / points;
    }
    return result;
  }
  function esoterismReductionDetails(points, agility = 0, limit = defaultUmbraThreshold) {
    points = Math.max(0, capacity(points)); agility = Math.max(0, capacity(agility));
    const cfg = esoterism.reduction, active = points > 0;
    const ratio = cfg.attributeRatio * getProgressiveRatio(agility, 'agility', limit);
    const weight = Math.min(Number.MAX_VALUE, agility * ratio);
    const base = active ? cfg.basePercent : 0;
    const bonus = active && weight > 0 ? (cfg.maxPercent - base) / (1 + cfg.constant / weight) : 0;
    const value = active ? Math.min(cfg.maxPercent - Number.EPSILON * cfg.maxPercent, base + bonus) : 0;
    const attribute = { stat: 'agility', value: value - base, unit: ' %', rounded: false,
      compact: { source: { stat: 'agility', value: agility }, multiplier: { stat: 'agility', value: agility > 0 ? (value - base) / agility : 0, decimals: cfg.ratioDecimals } } };
    return { ...cfg, points, agility, limit, active, base, weight, ratio, value, attribute,
      piercingValue: value * esoterism.piercing.reductionRatio };
  }
  function esoterismPiercingDetails(points, strength = 0, limit = defaultUmbraThreshold) {
    return ratioPercentDetails('esoterism', 'strength', points, strength, 0, 0, esoterism.piercing, limit);
  }
  function esoterismCooldownDetails(points, intelligence = 0, settings = esoterism.cooldown, limit = defaultUmbraThreshold) {
    return passiveCooldownDetails(points, intelligence, 'intelligence', settings, limit);
  }
  const blood = {
    thirsty: { constant: 98, maxPercent: 99, ratios: { source: 1, attribute: 0.5 } },
    furyExecution: {
      chance: { constant: 98, maxPercent: 99, sourceRatio: 0.5, attribute: 'strength', attributeInfluence: 1 },
      threshold: { constant: 98, basePercent: 10, maxPercent: 50, sourceRatio: 0.5 },
      damage: { constant: 98, basePercent: 200, maxPercent: 600, attributeRatio: 0.5 },
    },
  };
  function bloodThirstyDetails(points, strength = 0, normal = 0, plus = 0, settings = blood.thirsty, limit = defaultUmbraThreshold) {
    return ratioPercentDetails('bloodFury', 'strength', points, strength, normal, plus, settings, limit);
  }
  // Execution parameters are generated only by the active Umbra. Autonomous
  // inputs never add to them. Combat and presentation consume this same result.
  function bloodFuryExecutionDetails(points, strength = 0, physicalDamage = 0, limit = defaultUmbraThreshold) {
    points = Math.max(0, capacity(points)); strength = Math.max(0, capacity(strength));
    physicalDamage = Math.max(0, capacity(physicalDamage));
    const cfg = blood.furyExecution, active = points > 0;
    const chance = exclusivePercentDetails('bloodFury', points, strength, cfg.chance, limit);
    const sourceRatio = cfg.threshold.sourceRatio * getProgressiveRatio(points, 'bloodFury', limit);
    const attributeRatio = cfg.damage.attributeRatio * getProgressiveRatio(strength, 'strength', limit);
    const bounded = (weight, settings) => {
      weight = Math.min(Number.MAX_VALUE, weight);
      const progress = weight > 0 ? 1 / (1 + settings.constant / weight) : 0;
      return { ...settings, weight, progress, percent: active
        ? Math.min(settings.maxPercent - Number.EPSILON * settings.maxPercent,
          settings.basePercent + (settings.maxPercent - settings.basePercent) * progress) : 0 };
    };
    const threshold = { ...bounded(points * sourceRatio, cfg.threshold), sourceRatio };
    const damage = { ...bounded(strength * attributeRatio, cfg.damage), attributeRatio, physicalDamage };
    damage.value = active ? Math.ceil(physicalDamage * (damage.percent / 100)) : 0;
    return { points, strength, limit, active, chance, threshold, damage };
  }
  // Fixed calibration: 15% at 150 source / 150 Force, whose ratios are 1.85.
  // Neither later curve edits nor the owner's point limit renormalize these bases.
  const indestructibilityRatio = (98 * 15 / (99 - 15)) / (150 * 1.85 * 3);
  const indestructibility = {
    chance: { constant: 98, maxPercent: 99, ratioDecimals: 4, ratios: { source: 1, attribute: 0 } },
    reduction: { constant: 98, maxPercent: 99, ratioDecimals: 4,
      ratios: { source: indestructibilityRatio, attribute: indestructibilityRatio * 2 } },
    regeneration: { constant: 98, maxPercent: 99, firstPointPercent: 1, ratioDecimals: 4,
      ratios: { source: indestructibilityRatio * 2, attribute: indestructibilityRatio } },
    cooldown: { baseSeconds: 5, minSeconds: 2, constant: 98, attributeRatio: 0.5 },
  };
  function indestructibilityChanceDetails(points, limit = defaultUmbraThreshold) {
    const detail = ratioPercentDetails('indestructibility', 'strength', points, 0, 0, 0, indestructibility.chance, limit);
    return { ...detail, points: Math.max(0, capacity(points)), limit };
  }
  function indestructibilityReductionDetails(points, strength = 0, limit = defaultUmbraThreshold) {
    return ratioPercentDetails('indestructibility', 'strength', points, strength, 0, 0, indestructibility.reduction, limit);
  }
  function indestructibilityRegenDetails(points, strength = 0, normal = 0, plus = 0, settings = indestructibility.regeneration, limit = defaultUmbraThreshold) {
    const detail = ratioPercentDetails('indestructibility', 'strength', points, strength, normal, plus, settings, limit);
    const minimum = points > 0 ? Math.min(detail.max, Math.max(0, Number(settings.firstPointPercent) || 0)) : 0;
    if (detail.generated >= minimum) return detail;
    // The first Umbra point guarantees 1%; preserve exact source attribution.
    detail.source.value += minimum - detail.generated;
    detail.source.compact.multiplier.value = detail.source.value / points;
    detail.generated = minimum;
    const fixed = Math.max(0, Math.min(detail.max, minimum + capacity(normal)));
    detail.value = Math.max(0, Math.min(detail.max, minimum + capacity(normal) + capacity(plus)));
    detail.normalApplied = fixed - minimum;
    detail.plusApplied = detail.value - fixed;
    return detail;
  }
  function indestructibilityCooldownDetails(points, strength = 0, settings = indestructibility.cooldown, limit = defaultUmbraThreshold) {
    return passiveCooldownDetails(points, strength, 'strength', settings, limit);
  }
  const hypercognition = {
    explosion: { attribute: 'intelligence', ratios: { source: 1, attribute: 0.5 }, flatPerPoint: 1, ratioDecimals: 4 },
    // Fixed base ratio calibrated to ten essences at 150 × 1.85. Changing
    // a curve or the owner's limit must not renormalize this coefficient.
    essences: { ratio: 10 / (150 * 1.85), firstPoint: 1, firstCount: 1, maxCount: 10 },
  };
  function hypercognitionExplosionDetails(points, intelligence = 0, limit = defaultUmbraThreshold) {
    const cfg = hypercognition.explosion;
    points = Math.max(0, capacity(points));
    const source = progressivePowerPart('hypercognition', points, cfg.ratios.source, true, limit);
    const attribute = progressivePowerPart(cfg.attribute, points > 0 ? capacity(intelligence) : 0, cfg.ratios.attribute, true, limit);
    const direct = points * cfg.flatPerPoint;
    return { points, limit, direct, source, attribute, value: round(direct + source.value + attribute.value) };
  }
  function hypercognitionEssenceDetails(points, limit = defaultUmbraThreshold) {
    const cfg = hypercognition.essences;
    points = Math.max(0, capacity(points));
    const multiplier = getProgressiveRatio(points, 'hypercognition', limit);
    const coefficient = cfg.ratio * multiplier;
    const raw = points * coefficient;
    const whole = Math.floor(raw + Number.EPSILON * Math.max(1, raw) * 4);
    const value = points < cfg.firstPoint ? 0 : Math.min(cfg.maxCount, Math.max(cfg.firstCount, whole));
    return { points, limit, ...cfg, multiplier, coefficient, raw, value };
  }
  function transcendenceDetails(points, intelligence = 0, settings = transcendence.consoProtection, limit = defaultUmbraThreshold) {
    return exclusivePercentDetails('transcendence', points, intelligence, settings, limit);
  }
  function transcendenceExtraLifeDetails(points, limit = defaultUmbraThreshold) {
    const cfg = transcendence.extraLife;
    points = Math.max(0, capacity(points)); limit = Math.max(0, capacity(limit));
    const curve = value => cfg.referenceLives * Math.pow(value / cfg.referencePoints, cfg.exponent);
    const normal = curve(Math.min(points, limit));
    const residualRate = ({ ...progression.curve, ...progression.curves.transcendence }).residualPercent / 100;
    const raw = normal + (curve(points) - normal) * residualRate;
    return { points, limit, raw, normal, residualRate, ...cfg,
      value: points > 0 ? Math.max(1, Math.round(raw)) : 0 };
  }
  // Native healing is separate from the Umbra contribution. The old initial
  // slope (one percentage point per Intelligence) calibrates the shared curve.
  function resurrectionDetails(points, intelligence = 0, settings, limit = defaultUmbraThreshold) {
    const {basePercent, maxPercent, intelligencePercentPerPoint = 1} = settings;
    const maximum = Math.max(0, maxPercent - basePercent);
    const count = Math.max(0, capacity(intelligence));
    const ratio = Math.max(0, intelligencePercentPerPoint) * getProgressiveRatio(count, 'intelligence', limit);
    const weight = points > 0 ? finite(count * ratio) : 0;
    const bonus = maximum > 0 && weight > 0
      ? Math.min(maximum - Number.EPSILON * maximum * 2, maximum / (1 + maximum / weight)) : 0;
    return {points, count, ratio, weight, bonus, maximum, basePercent, totalPercent: basePercent + bonus, limit};
  }
  function transcendenceCooldownDetails(points, intelligence = 0, settings = transcendence.cooldown, limit = defaultUmbraThreshold) {
    return passiveCooldownDetails(points, intelligence, 'intelligence', settings, limit);
  }
  // Calibrate the first source point with no attribute to exactly 1%, even
  // when the shared curve is edited. Autonomous + keeps its fixed base.
  function astralityChanceDetails(points, intelligence = 0, normal = 0, plus = 0, settings = astrality.fatalSurvival, limit = defaultUmbraThreshold) {
    const firstWeight = settings.ratios.source * getProgressiveRatio(1, 'astrality', limit);
    const constant = firstWeight * (settings.maxPercent / Math.max(Number.EPSILON, settings.firstPointPercent) - 1);
    return ratioPercentDetails('astrality', 'intelligence', points, intelligence, normal, plus, { ...settings, constant }, limit);
  }
  function astralCooldownDetails(points, agility = 0, settings = astrality.astralCooldown, limit = defaultUmbraThreshold) {
    return { ...passiveCooldownDetails(points, agility, 'agility', settings, limit), agility: Math.max(0, capacity(agility)) };
  }
  function passiveCooldownDetails(points, attributePoints, attribute, settings, limit) {
    points = Math.max(0, capacity(points)); attributePoints = Math.max(0, capacity(attributePoints));
    const attributeRatio = settings.attributeRatio * getProgressiveRatio(attributePoints, attribute, limit);
    const weight = points > 0 ? Math.min(Number.MAX_VALUE, attributePoints * attributeRatio) : 0;
    const progress = weight > 0 ? 1 / (1 + settings.constant / weight) : 0;
    const seconds = settings.baseSeconds - (settings.baseSeconds - settings.minSeconds) * progress;
    return { points, attribute, attributePoints, attributeRatio, weight, progress, seconds,
      baseSeconds: settings.baseSeconds, minSeconds: settings.minSeconds, constant: settings.constant };
  }
  function astralReturnDetails(points, strength = 0, maxHP = 0, agility = 0, settings = astrality.astralReturn, limit = defaultUmbraThreshold) {
    points = Math.max(0, capacity(points)); strength = Math.max(0, capacity(strength));
    const attributeRatio = settings.ratios.attribute * getProgressiveRatio(strength, 'strength', limit);
    const attributeWeight = strength * attributeRatio;
    const weight = Math.min(Number.MAX_VALUE, attributeWeight);
    const progress = weight > 0 ? 1 / (1 + settings.constant / weight) : 0;
    const percent = points > 0 ? settings.basePercent + (settings.maxPercent - settings.basePercent) * progress : 0;
    const cooldown = astralCooldownDetails(points, agility, astrality.astralCooldown, limit);
    const seconds = points > 0 ? cooldown.seconds : 0;
    const amount = Math.max(0, Math.round(Math.max(0, capacity(maxHP)) * (percent / 100)));
    const tickAmount = [...settings.ticks].reverse().find(tier => amount >= tier.from)?.amount || 1;
    return { points, strength, attributeRatio, attributeWeight, weight, cooldown,
      progress, percent, seconds, amount, tickAmount, maxHP: Math.max(0, capacity(maxHP)),
      maxPercent: settings.maxPercent, basePercent: settings.basePercent, constant: settings.constant };
  }
  function astralBodyDetails(points, intelligence = 0, settings = astrality.astralBody, limit = defaultUmbraThreshold) {
    const chance = astralityChanceDetails(points, intelligence, 0, 0, settings, limit);
    const ratio = getProgressiveRatio(points, 'astrality', limit);
    return { ...chance, value: points > 0 ? chance.value : 0, ratio,
      seconds: points > 0 ? settings.baseDurationSeconds * ratio : 0, checkSeconds: settings.checkSeconds };
  }
  function vivaciteDetails(key, points, agility = 0, normal = 0, plus = 0, settings = vivacite[key], limit = defaultUmbraThreshold) {
    return ratioPercentDetails('vivacite', settings.attribute, points, agility, normal, plus, settings, limit);
  }
  function controlledSpeedDetails(points, agility = 0, settings = vivacite.controlledSpeed, limit = defaultUmbraThreshold) {
    return exclusivePercentDetails('vivacite', points, agility, settings, limit);
  }
  function retreatChance(velocity) {
    return Math.max(0, Math.min(vivacite.retreat.maxPercent, vivacite.retreat.basePercent + capacity(velocity)));
  }
  function velocityTiming(velocity, baseSpeed) {
    const s = Math.max(0, Math.round(capacity(baseSpeed)));
    const percentage = Math.max(0, Math.min(vivacite.velocity.maxPercent, capacity(velocity)));
    const adjustedSpeed = s > 0 ? Math.max(1, Math.round(s * (1 - percentage / 100))) : 0;
    return { adjustedSpeed, speedReduction: Math.max(0, s - adjustedSpeed), reductionRatio: percentage / 100, percentage, seconds: adjustedSpeed / 1000 };
  }
  // Direct percentages. Normal gains have no ratio; + unlocks the fixed
  // Agility base, X uses both progressive curves, just like Vision.
  // Ratio gains approach the asymptote. Autonomous % gains are then pooled
  // directly, as for Bull's Eye, with a single final cap.
  function criticalChanceDetails(power, agility = 0, normal = 0, plus = 0, settings = critical.chanceCurve, limit = defaultUmbraThreshold) {
    return ratioPercentDetails('criticalPower', 'agility', power, agility, normal, plus, settings, limit);
  }
  function resilienceDetails(key, points, attribute = 0, normal = 0, plus = 0, settings = resilience[key], limit = defaultUmbraThreshold) {
    return ratioPercentDetails('resilience', settings.attribute, points, attribute, normal, plus, settings, limit);
  }
  function resilienceCancelDetails(points, strength = 0, settings = resilience.resilienceTotal, limit = defaultUmbraThreshold) {
    return exclusivePercentDetails('resilience', points, strength, settings, limit);
  }
  function equilibreDetails(key, points, attribute = 0, normal = 0, plus = 0, settings = equilibre[key], limit = defaultUmbraThreshold) {
    return ratioPercentDetails('equilibre', settings.attribute, points, attribute, normal, plus, settings, limit);
  }
  // Unbounded threat multiplier, calibrated to +49.5% at 150 / 150.
  // These fixed percentage ratios keep growing along the shared point curves.
  const presenceRatio = 49.5 / (150 * 1.85 * 1.5);
  const robustnessPresence = { attribute: 'strength',
    ratios: { source: presenceRatio, attribute: presenceRatio * 0.5 } };
  function robustnessPresenceDetails(points, strength = 0, normal = 0, plus = 0, settings = robustnessPresence, limit = defaultUmbraThreshold) {
    return ratioPercentDetails('robustness', 'strength', points, strength, normal, plus, settings, limit);
  }
  function balancedAttackDetails(points, intelligence = 0, settings = equilibre.equilibreBalancedAttackChance, limit = defaultUmbraThreshold) {
    return exclusivePercentDetails('equilibre', points, intelligence, settings, limit);
  }
  function exclusivePercentDetails(origin, points, attributePoints, settings, limit = defaultUmbraThreshold) {
    points = Math.max(0, capacity(points));
    attributePoints = Math.max(0, capacity(attributePoints));
    const max = Math.max(0, Math.min(99, Number(settings.maxPercent)));
    const constant = Math.max(Number.EPSILON, Number(settings.constant) || resilienceCurve.constant);
    const curveRatio = 1 + (getProgressiveRatio(attributePoints, settings.attribute, limit) - 1) * settings.attributeInfluence;
    const weight = Math.min(Number.MAX_VALUE, points * (settings.sourceRatio * curveRatio));
    const percent = weight > 0 ? Math.min(max - Number.EPSILON * max, max / (1 + constant / weight)) : 0;
    // The displayed product really equals the granted percentage.
    return { origin, points, attribute: settings.attribute, attributePoints, influence: settings.attributeInfluence, ratio: points > 0 ? percent / points : 0, curveRatio, max, constant, percent,
      ...(settings.ratioDecimals != null ? { ratioDecimals: settings.ratioDecimals } : {}) };
  }
  function ratioPercentDetails(origin, attributeKey, sourcePoints, attributePoints, normal, plus, settings, limit = defaultUmbraThreshold) {
    const points = Math.max(0, capacity(sourcePoints)), attribute = Math.max(0, capacity(attributePoints));
    const max = settings.maxPercent == null ? Infinity : Math.max(0, Math.min(99, Number(settings.maxPercent)));
    const constant = Math.max(Number.EPSILON, Number(settings.constant) || 98);
    const sourceRatio = settings.ratios.source * getProgressiveRatio(points, origin, limit);
    const attributeRatio = settings.ratios.attribute * (points > 0 ? getProgressiveRatio(attribute, attributeKey, limit) : 1);
    const sourceWeight = Math.min(Number.MAX_VALUE, points * sourceRatio);
    const attributeWeight = points > 0 || plus > 0 ? Math.min(Number.MAX_VALUE, attribute * attributeRatio) : 0;
    const weight = Math.min(Number.MAX_VALUE, sourceWeight + attributeWeight);
    // Only explicit ceilings use the saturating conversion. Without one, the
    // weighted progressive points are already percentage points of bonus.
    const generated = !Number.isFinite(max) ? weight
      : weight > 0 ? Math.max(0, Math.min(max - Number.EPSILON * max, max / (1 + constant / weight))) : 0;
    const scale = Math.max(1, sourceWeight, attributeWeight);
    const share = weight > 0 ? (sourceWeight / scale) / (sourceWeight / scale + attributeWeight / scale) : 0;
    const part = (stat, count, value) => ({ stat, value, unit: ' %', rounded: false, rounding: 'nearest',
      compact: { source: { stat, value: count }, multiplier: { stat, value: count > 0 ? value / count : 0, decimals: settings.ratioDecimals } } });
    const source = part(origin, points, Math.max(0, generated) * share);
    const attributePart = part(attributeKey, attribute, Math.max(0, generated) - source.value);
    // Number.MAX_VALUE prevents numeric overflow, never a displayed game MAX.
    const fixed = Math.max(0, Math.min(Number.MAX_VALUE, max, generated + capacity(normal)));
    const value = Math.max(0, Math.min(Number.MAX_VALUE, max, generated + capacity(normal) + capacity(plus)));
    const normalApplied = fixed - generated;
    return { value, generated, source, attribute: attributePart,
      normalApplied, plusApplied: value - generated - normalApplied, max, constant, sourceRatio, attributeRatio };
  }
  function criticalDamageDetails(power, limit = defaultUmbraThreshold) {
    return progressivePowerPart('criticalPower', Math.max(0, capacity(power)), critical.damage.sourceRatio, true, limit);
  }
  const sources = {
      vitality: vitality.hp,
      vigueur: {
        target: "physicalDamage",
        attribute: "strength",
        decimals: 0,
        ratios: { source: 1, attribute: 0.5 },
        progressive: true,
        flatPerPoint: 1,
      },
      esprit: {
        target: "magicalDamage",
        attribute: "intelligence",
        decimals: 0,
        ratios: { source: 1, attribute: 0.5 },
        progressive: true,
        flatPerPoint: 1,
      },
      finesse: {
        target: "piercingDamage",
        attribute: "agility",
        decimals: 0,
        ratios: { source: 1, attribute: 0.5 },
        progressive: true,
        flatPerPoint: 1,
      },
      robustness: {
        target: 'armor', attribute: 'strength', decimals: 0,
        ratios: { source: 1, attribute: 0.5 },
        progressive: true, flatPerPoint: 1,
      },
      constitution: {
        target: "physicalResistance",
        attribute: "strength",
        decimals: 0,
        ratios: { source: 1, attribute: 0.5 },
        progressive: true,
        flatPerPoint: 1,
        resistance: true,
      },
      integrite: {
        target: "magicalResistance",
        attribute: "intelligence",
        decimals: 0,
        ratios: { source: 1, attribute: 0.5 },
        progressive: true,
        flatPerPoint: 1,
        resistance: true,
      },
      adresse: {
        target: 'dodge', attribute: 'agility', decimals: 0,
        ratios: { source: 1, attribute: 0.5 },
        progressive: true, flatPerPoint: 1, dodge: true,
      },
      vision: {
        target: 'precision', attribute: 'agility', decimals: 0,
        ratios: { source: 1, attribute: 0.5 },
        progressive: true, flatPerPoint: 1, precision: true,
      },
  };
  function capacity(value) { return Number(value?.max ?? value?.current ?? value) || 0; }
  function finite(value) { return Math.max(-Number.MAX_VALUE, Math.min(Number.MAX_VALUE, value)); }
  function round(value) { const v = finite(value); const n = Math.abs(v) > Number.MAX_VALUE / 1e6 ? v : Math.round(v * 1e6) / 1e6; return Object.is(n, -0) ? 0 : n; }
  function getResistanceConstant(stat) {
    return stat === 'magicalResistance' ? resistanceCurve.magicalConstant : resistanceCurve.physicalConstant;
  }
  function dodgeChancePercent(points) {
    const amount = Math.max(0, capacity(points));
    const max = Math.min(99, Math.max(0, dodgeCurve.maxPercent));
    const k = Math.max(Number.EPSILON, Number(dodgeCurve.constant) || 98);
    // Avoid overflow and never let floating-point rounding reach the asymptote.
    return amount > 0 ? Math.min(max - Number.EPSILON * max, max / (1 + k / amount)) : 0;
  }
  function resistanceReductionRatio(points, constant = resistanceCurve.physicalConstant) {
    const amount = Math.max(0, capacity(points));
    const k = Math.max(Number.EPSILON, Number(constant) || resistanceCurve.physicalConstant);
    const maxPercent = Math.max(0, Math.min(99, resistanceCurve.maxPercent)), max = maxPercent / 100;
    if (amount <= 0) return 0;
    const denominator = amount + k;
    // Preserve ordinary arithmetic and damage rounding; avoid overflow for
    // extremely large point pools/constants without a gameplay point ceiling.
    const fraction = Number.isFinite(denominator) ? amount / denominator : 1 / (1 + k / amount);
    return Math.min(max - Number.EPSILON * max, fraction * maxPercent / 100);
  }
  function bullsEyeDetails(visionPoints, agilityPoints = 0, settings = bullsEyeCurve, limit = defaultUmbraThreshold) {
    const points = Math.max(0, capacity(visionPoints)), agility = Math.max(0, capacity(agilityPoints));
    const max = Math.min(99, Math.max(0, Number(settings.maxPercent)));
    const first = Math.min(max, Math.max(0, Number(settings.firstPointPercent ?? 1)));
    const constant = Math.max(Number.EPSILON, Number(settings.constant) || 98);
    const influence = Math.max(0, Number(settings.agilityInfluence ?? 1));
    const ratio = 1 + (getProgressiveRatio(agility, 'agility', limit) - 1) * influence;
    const percent = points <= 1 ? points * first
      : Math.min(max - Number.EPSILON * max, first + (max - first) / (1 + constant / (points - 1) / ratio));
    return { points, agility, ratio, constant, max, first, influence, percent };
  }
  function bullsEyePercent(visionPoints, agilityPoints = 0, settings = bullsEyeCurve, limit = defaultUmbraThreshold) {
    return bullsEyeDetails(visionPoints, agilityPoints, settings, limit).percent;
  }
  function bullsEyeVision(percent, agilityPoints = 0, settings = bullsEyeCurve, limit = defaultUmbraThreshold) {
    const { max, first, constant, ratio } = bullsEyeDetails(0, agilityPoints, settings, limit);
    if (!Number.isFinite(percent) || percent < 0 || percent > max) return NaN;
    if (percent === max) return Infinity;
    if (percent <= first) return first ? percent / first : 0;
    return 1 + constant * ((percent - first) / (max - percent)) / ratio;
  }
  function bullsEyeTotal(generated, normal = 0, plus = 0) {
    const max = bullsEyeCurve.maxPercent;
    const fixed = Math.max(0, Math.min(max, generated + normal));
    const total = Math.max(0, Math.min(max, generated + normal + plus));
    return { total, generated, normal: fixed - generated, plus: total - fixed };
  }
  function precisionPercent(points) {
    if (points <= 0) return 0;
    if (points === 1) return precisionCurve.firstPointPercent;
    const { minPercent: min, maxPercent: max, growthK: k } = precisionCurve;
    return Math.min(min + (max - min) * -Math.expm1(-k * (points - 1)), max - Number.EPSILON * max);
  }
  let progressiveKeyInputs = [], progressiveKeys = [];
  function getProgressiveStatKeys() {
    // Only source names, progression/resistance flags and attributes determine this list.
    // Inspect them on every read so in-place balance edits remain immediate;
    // rebuild the projection only when those inputs actually change.
    let index = 0, changed = false;
    for (const source in sources) {
      if (!Object.hasOwn(sources, source)) continue;
      const cfg = sources[source], enabled = !!(cfg.progressive || cfg.resistance);
      const previous = progressiveKeyInputs[index++];
      if (!previous || previous.source !== source || previous.enabled !== enabled
        || (enabled && previous.attribute !== cfg.attribute)) changed = true;
    }
    if (changed || index !== progressiveKeyInputs.length) {
      progressiveKeyInputs = Object.entries(sources).map(([source, cfg]) => ({
        source, enabled: !!(cfg.progressive || cfg.resistance), attribute: cfg.attribute,
      }));
      progressiveKeys = [...new Set(progressiveKeyInputs
        .filter(input => input.enabled).flatMap(input => [input.source, input.attribute]))];
    }
    // Callers have always owned their array; never expose the cached one.
    return progressiveKeys.slice();
  }
  function calculateProgressivePower(source, attribute, cfg, origin, limit = defaultUmbraThreshold) {
    const sourcePart = progressivePowerPart(origin, source, cfg.ratios.source, true, limit);
    const attributePart = progressivePowerPart(cfg.attribute, attribute, cfg.ratios.attribute, source > 0, limit);
    const value = Math.max(source > 0 ? cfg.minimumGenerated || 0 : 0,
      finite(sourcePart.value + attributePart.value + source * cfg.flatPerPoint));
    return cfg.integerPool ? Math.round(value) : round(value);
  }
  function calculateStatPointLimit(natural, other = 0, crystal = 0, threshold = defaultUmbraThreshold) {
    const cfg = progression, limit = Math.max(0, capacity(threshold));
    natural = capacity(natural); other = capacity(other); crystal = capacity(crystal);
    // Pool opposing signs before applying thresholds; acquisition order is not saved.
    // Cancellation uses natural, then external, then crystal points. Only the
    // remaining portion outside [0, limit] receives its source's reduced rate.
    let naturalPositive = natural, otherPositive = other;
    let naturalUnderflow = 0, otherUnderflow = 0, crystalUnderflow = 0;
    // The ordinary positive case needs no cancellation/underflow calculation.
    if (natural < 0 || other < 0 || crystal < 0) {
      const np = Math.max(0, natural), op = Math.max(0, other), cp = Math.max(0, crystal);
      const nn = Math.max(0, -natural), on = Math.max(0, -other), cn = Math.max(0, -crystal);
      const positive = np + op + cp, negative = nn + on + cn;
      naturalPositive = Math.max(0, np - negative);
      otherPositive = Math.max(0, op - Math.max(0, negative - np));
      naturalUnderflow = Math.max(0, nn - positive);
      otherUnderflow = Math.max(0, on - Math.max(0, positive - nn));
      crystalUnderflow = Math.max(0, cn - Math.max(0, positive - nn - on));
    }
    const retainedNatural = Math.min(naturalPositive, limit)
      + Math.max(0, naturalPositive - limit) * cfg.levelOverflowRate;
    const naturalApplied = natural - naturalPositive + retainedNatural
      + naturalUnderflow * (1 - cfg.levelOverflowRate);
    const otherExcess = Math.max(0, otherPositive - Math.max(0, limit - retainedNatural));
    const otherApplied = other - otherExcess * (1 - cfg.otherOverflowRate)
      + otherUnderflow * (1 - cfg.otherOverflowRate);
    // Crystals keep their full strength, with either sign.
    const crystalApplied = crystal * cfg.crystalRate;
    return { limit, natural, other, naturalApplied, otherApplied,
      crystal, crystalApplied, naturalUnderflow, otherUnderflow, crystalUnderflow,
      value: round(naturalApplied + otherApplied + crystalApplied), raw: round(natural + other + crystal),
      levelRate: cfg.levelOverflowRate, otherRate: cfg.otherOverflowRate, crystalRate: cfg.crystalRate };
  }

  function getProgressiveRatio(points, stat, limit = defaultUmbraThreshold) {
    const cfg = progression;
    const curve = { ...cfg.curve, ...cfg.curves[stat] };
    const width = Math.max(1, capacity(cfg.limit)), k = Math.max(.001, capacity(curve.intensity));
    const x = Math.max(0, capacity(points));
    limit = Math.max(0, capacity(limit));
    const gain = n => {
      const cycles = Math.floor(n / width), t = (n % width) / width;
      const normalized = curve.profile === 'j' ? Math.expm1(k * t) / Math.expm1(k)
        : -Math.expm1(-k * t) / -Math.expm1(-k);
      return finite((cycles + normalized) * (curve.gainPercent / 100));
    };
    const normal = gain(Math.min(x, limit));
    return finite(1 + normal + (gain(x) - normal) * (curve.residualPercent / 100));
  }
  function progressivePowerPart(stat, points, base, enabled = true, limit = defaultUmbraThreshold) {
    limit = Math.max(0, capacity(limit));
    const x = Math.max(0, points);
    const normalPoints = Math.min(x, limit), multiplier = enabled ? getProgressiveRatio(x, stat, limit) : 1;
    const normalMultiplier = enabled ? getProgressiveRatio(normalPoints, stat, limit) : 1;
    const coefficient = base * multiplier, normalCoefficient = base * normalMultiplier;
    const raw = finite(x * coefficient), normalRaw = finite(normalPoints * normalCoefficient);
    const epsilon = Number.EPSILON * Math.max(1, normalRaw) * 4;
    const normalValue = Math.round(finite(normalRaw + epsilon));
    const extra = Math.max(0, raw - normalRaw), value = round(normalValue + extra);
    const ratioNote = `Base ${base} × courbe ${multiplier} ; ${x} points propres. ${enabled ? 'Ratio progressif.' : 'Ratio autonome fixe.'}`;
    return { stat, value, base, points: x, multiplier, coefficient, raw, normalPoints, normalRaw, normalValue, extra,
      rounded: true, rounding: 'nearest',
      note: ratioNote + ' Arrondi au plus proche.' + (x > limit ? ' Supplément au-delà de la limite conservé sans arrondi entier.' : ''),
      ...(x > limit ? { arithmetic: { terms: [{ stat, value: normalValue }, '+', { stat, value: extra }, '→', { stat, value }] } }
        : { compact: { source: { stat, value: x }, multiplier: { stat, value: base * multiplier } } }) };
  }
  globalThis.umbraProgression = Object.freeze({ progression, sources, resistanceCurve, getResistanceConstant, resistanceReductionRatio, dodgeCurve, dodgeChancePercent, bullsEyeCurve, bullsEyeDetails, bullsEyePercent, bullsEyeVision, bullsEyeTotal, precisionCurve, precisionPercent, vision, resilience, resilienceDetails, resilienceCancelDetails, critical, criticalChanceDetails, criticalDamageDetails,
    astrality, astralityChanceDetails, astralCooldownDetails, astralReturnDetails, astralBodyDetails,
    transcendence, transcendenceDetails, transcendenceExtraLifeDetails, transcendenceCooldownDetails, resurrectionDetails,
    hypercognition, hypercognitionExplosionDetails, hypercognitionEssenceDetails,
    indestructibility, indestructibilityChanceDetails, indestructibilityReductionDetails, indestructibilityRegenDetails, indestructibilityCooldownDetails,
    blood, bloodThirstyDetails, bloodFuryExecutionDetails,
    esoterism, esoterismChanceDetails, esoterismReductionDetails, esoterismPiercingDetails, esoterismCooldownDetails,
    ambidextry, ambidextryChanceDetails, ambidextryDamageDetails, mysticism, mysticismDetails, occultism, occultismDetails,
    haste, hasteDetails, hasteProjectileMaximum, weaponMastery, weaponMasteryDetails, vitality, vitalityRegenDetails,
    vivacite, vivaciteDetails, controlledSpeedDetails, retreatChance, velocityTiming, penetration, penetrationDetails, resistanceBreakDetails, penetratedResistanceDetails,
    equilibre, equilibreDetails, balancedAttackDetails, defaultUmbraThreshold, getUmbraThreshold,
    robustnessPresence, robustnessPresenceDetails,
    getProgressiveStatKeys, calculateProgressivePower, calculateStatPointLimit,
    getProgressiveRatio, progressivePowerPart, movement, movementDetails });
})();
