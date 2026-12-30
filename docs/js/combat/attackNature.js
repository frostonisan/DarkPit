// Attack nature, essence profiles and resolution flags independent of attack instances.
import { ATTACK_NATURE_TO_ESSENCE_COLORS, ATTACK_ESSENCE_COLOR_ALIASES } from '../data/attackList.js';
import { balanceData } from '../data/balanceData.js';
import { getAttackEffectDefinition } from '../data/attackEffects.js';
import { ATTACK_ESSENCE_COLORS, ATTACK_ESSENCE_MAX_SLOTS } from '../data/attackList.js';

export function normArr(value) {
  if (Array.isArray(value)) return value.filter(Boolean);
  if (typeof value === "string") return [value].filter(Boolean);
  return [];
}

// A summon rolls at launch, before a living recipient exists. Resurrection
// and other terrain effects retain their own resolution rules.
export function getSummonKind(attack) {
  for (const name of normArr(attack.effets)) {
    const type = getAttackEffectDefinition(name)?.summonType;
    if (type === 'summon-consommable') return 'consumable';
    if (type === 'summon-presence' || type === 'summon-entite') return 'entity';
  }
  return null;
}

export function getAttackResolutionFlags(attack = {}) {
  const noImpact = attack.noImpact === true;
  const ranges = normArr(attack.attackRange);
  const nature = getAttackNatureRules(attack);
  const natures = nature.natures;

  // Self selects the recipient. The range still determines the transport.
  const isSelfTarget = attack.attackTarget?.includes('self') === true;
  const isRange = ranges.includes("range") ||
    ranges.includes("ranged") ||
    ranges.includes("distance");
  const isMelee = isSelfTarget ? !isRange : ranges.includes("melee") || ranges.length === 0;
  const isSelfMelee = isSelfTarget && isMelee;

  const hasPhysical = natures.includes("physicalDamage");
  const hasMagical = natures.includes("magicalDamage");
  const hasHybridal = natures.includes("hybridalDamage");
  const hasPiercing =
    natures.includes("piercingDamage") ||
    natures.includes("transpiercingDamage");

  const natureCount =
    Number(hasPhysical) +
    Number(hasMagical) +
    Number(hasHybridal) +
    Number(hasPiercing);

  const hasEssence = nature.profile.total > 0 && !attack.natureEffectSecondary;
  const isPurePhysical = hasPhysical && natureCount === 1 && hasEssence;
  const isPureMagical = hasMagical && natureCount === 1 && hasEssence;
  const isPureHybridal = hasHybridal && natureCount === 1;
  const isPurePiercing = hasPiercing && natureCount === 1 && hasEssence;
  const canBrokenSpell = !noImpact && isPureMagical
    && (attack.combatFunction === 'Attaquant' || attack.combatFunction === 'Support');

  const hasPhysicalBehavior =
    hasPhysical ||
    hasHybridal ||
    hasPiercing;

  const hasMagicalBehavior =
    hasMagical ||
    hasHybridal;

  const indirectTarget = attack.deadTarget?.includes('yes') || attack.attackTarget?.includes('hexa');
  const summonKind = indirectTarget ? getSummonKind(attack) : null;
  const isResurrection = attack.deadTarget?.includes('yes') === true && attack.combatFunction === 'Support'
    && normArr(attack.effets).includes('rez');
  // An explicit ratio map defines the entire impact. A poison's own ratios
  // and a possible resonance bonus do not make it a direct attack.
  const effectOnly = !noImpact && !attack.baseDamage && !summonKind && !isResurrection && attack.ratio != null
    && !Object.values(attack.ratio).some(value => value !== 0);
  const applyRangeRatio = isRange && summonKind !== 'consumable' && !attack.fromGroundConsumable
    && nature.rangeImmunity < 1 && (hasPhysicalBehavior || nature.isInert);

  return {
    ranges,
    natures,

    isMelee,
    isRange,
    isSelfMelee,
    exhaustionPercent: isSelfMelee ? 20 : 0,

    hasPhysical,
    hasMagical,
    hasHybridal,
    hasPiercing,

    isPurePhysical,
    isPureMagical,
    isPureHybridal,
    isPurePiercing,

    // =========================
    // ARCHETYPES
    // =========================
    isPurePhysicalBrutality: isPurePhysical,
    isPureMagicalPsionique: isPureMagical,
    isPureMagicalIntellect: isPureMagical,
    isTranspiercing: isPurePiercing,

    hasPhysicalBehavior,
    hasMagicalBehavior,

    // =========================
    // ATTACK ENTITES
    // =========================
    canMissAccuracy: false,

    isUndodgeable: attack.isUndodgeable === true || (hasMagical && !hasPhysicalBehavior),
    canBeDodged: !noImpact && attack.combatFunction !== 'Support' && attack.isUndodgeable !== true
      && !(hasMagical && !hasPhysicalBehavior),

    canBrokenSpell,
    brokenSpellMode: canBrokenSpell
      ? isRange
        ? "range_self"
        : isMelee
          ? "melee_double"
          : null
      : null,

    canAmbidextry: !noImpact && !attack.natureEffectSecondary,

    // =========================
    // APPLY DAMAGE
    // =========================
    summonKind, isResurrection, effectOnly, noImpact, isSelfTarget,
    canCrit: !noImpact && (!attack.natureEffectSecondary || attack.criticalExplosion === true)
      && !effectOnly && (!indirectTarget || Boolean(summonKind) || isResurrection)
      && !(summonKind === 'entity' && nature.isInert)
      && !normArr(attack.type).includes('alteration'),

    canBloodFuryExec:
      !noImpact && isMelee && !attack.natureEffectSecondary,

    canBloodFuryLifesteal:
      !noImpact && !attack.natureEffectSecondary,

    canBloodThirsty: !noImpact &&
      (!attack.natureEffectSecondary || attack.criticalBurn === true || attack.criticalExplosion === true),

    canBypassArmorGate: isPurePiercing,
    armorBypassPercent: nature.armorBypassPercent,
    rangeImmunity: nature.rangeImmunity,
    applyRangeRatio,
    applyRangeRatioToPiercing: applyRangeRatio && hasPiercing,
    applyRangeRatioToPhysical: applyRangeRatio && (hasPhysical || hasHybridal || nature.isInert),
    applyRangeRatioToHybridPhysicalHalf: applyRangeRatio && hasHybridal,

    applyEsoterismToMagical: hasMagical,
    applyEsoterismToHybridMagicalHalf: hasHybridal,
  };
}

function hasOwn(value, key) {
  return Boolean(value && Object.prototype.hasOwnProperty.call(value, key));
}

function normalizeEssenceLookupKey(value) {
  return String(value ?? "")
    .trim()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[\s_-]+/g, "");
}

function pushUnique(target, value) {
  if (value && !target.includes(value)) target.push(value);
}

export function normalizeAttackEssenceColor(value) {
  if (value && typeof value === "object") {
    const fromEssence = value.essence && typeof value.essence === "object"
      ? value.essence.color
        ?? value.essence.essenceColor
        ?? value.essence.nature
        ?? value.essence.key
        ?? value.essence.type
      : value.essence;

    return normalizeAttackEssenceColor(
      value.color
      ?? value.essenceColor
      ?? fromEssence
      ?? value.nature
      ?? value.attacknature
      ?? value.attackNature
      ?? value.stat
      ?? value.key
      ?? value.type
    );
  }

  const lookup = normalizeEssenceLookupKey(value);
  return ATTACK_ESSENCE_COLOR_ALIASES[lookup] || "";
}

function normalizeAttackEssenceEntries(value) {
  const values = Array.isArray(value) ? value : [value];
  return values
    .map(entry => normalizeAttackEssenceColor(entry))
    .filter(Boolean);
}

export function getAttackEssenceColorsFromNatures(natures = []) {
  const colors = [];
  normArr(natures).forEach(nature => {
    const mapped = ATTACK_NATURE_TO_ESSENCE_COLORS[nature];
    if (mapped) {
      mapped.forEach(color => pushUnique(colors, color));
      return;
    }

    pushUnique(colors, normalizeAttackEssenceColor(nature));
  });

  return colors;
}

function resolveAttackNaturesFromEssenceColors(colors = [], fallbackNatures = []) {
  const activeColors = normalizeAttackEssenceEntries(colors);
  if (!activeColors.length) return ['inerte'];

  const hasRed = activeColors.includes(ATTACK_ESSENCE_COLORS.RED);
  const hasBlue = activeColors.includes(ATTACK_ESSENCE_COLORS.BLUE);
  const hasYellow = activeColors.includes(ATTACK_ESSENCE_COLORS.YELLOW);

  if (hasRed && hasBlue) {
    return hasYellow ? ["hybridalDamage", "piercingDamage"] : ["hybridalDamage"];
  }
  if (hasRed) {
    return hasYellow ? ["physicalDamage", "piercingDamage"] : ["physicalDamage"];
  }
  if (hasBlue) {
    return hasYellow ? ["magicalDamage", "piercingDamage"] : ["magicalDamage"];
  }
  if (hasYellow) return ["piercingDamage"];

  return normalizeAttackArrayValue(fallbackNatures);
}

export function getAttackNatureRules(attack = {}) {
  attack = attack || {};
  const profile = getAttackEssenceProfile(attack);
  const colors = ['red', 'blue', 'yellow'].filter(color => profile[color] > 0);
  const pure = colors.length === 1 ? colors[0] : null;
  const level = pure ? Math.min(balanceData.attackPurity.maxLevel, profile.total) : 0;
  const combinationLevel = colors.length ? Math.min(...colors.map(color => profile[color])) : 0;
  const progress = level ? (level - 1) / (balanceData.attackPurity.maxLevel - 1) : 0;
  const cfg = balanceData.attackNature;
  const support = attack.combatFunction === 'Support';
  const secondary = Boolean(attack.natureEffectSecondary);
  const natures = secondary ? normArr(attack.attacknature)
    : resolveAttackNaturesFromEssenceColors(colors);
  const key = !colors.length ? 'none' : pure || (colors.length === 3 ? 'prism'
    : !profile.yellow ? 'hybrid' : profile.red ? 'physical-piercing' : 'magical-piercing');
  const [label, stat] = {
    none: ['Inerte', 'inerte'], red: ['Physique', 'physicalDamage'],
    blue: ['Magique', 'magicalDamage'], yellow: ['Transperçante', 'transpiercingDamage'],
    hybrid: ['Hybride', 'hybridalDamage'], prism: ['Prismatique', 'hybridalPiercingDamage'],
    'physical-piercing': ['Cinétique', 'physicalPiercingDamage'],
    'magical-piercing': ['Spectrale', 'magicalPiercingDamage'],
  }[key];
  let signature = null;
  if (!secondary && colors.length > 1) {
    if (key === 'hybrid') signature = { key: 'resonance', label: 'Résonance', stat, level: combinationLevel };
    else if (key === 'prism') signature = {
      key: support ? 'effusion' : 'discharge', label: support ? 'Effusion convergente' : 'Décharge convergente',
      stat, level: combinationLevel, percent: cfg.convergence.percent + (combinationLevel - 1) * cfg.convergence.perLevel,
    };
    else {
      const base = profile.red ? 'rupture' : 'dissolution';
      const id = support ? profile.red ? 'consolidation' : 'cohesion' : base;
      signature = { ...cfg[base], key: id, label: { rupture: 'Rupture', dissolution: 'Dissolution', consolidation: 'Anti-rupture', cohesion: 'Anti-dissolution' }[id],
        stat, level: combinationLevel, cap: cfg[base].cap,
        amount: cfg[base].amount + (combinationLevel - 1) * cfg[base].perLevel,
        resistance: profile.red ? 'physicalResistance' : 'magicalResistance', sign: support ? 1 : -1 };
    }
  }
  return { profile, colors, pure, level, combinationLevel, key, label, stat, natures, signature,
    isInert: !secondary && colors.length === 0,
    // Each complete RGB trio protects a share of the non-magical range penalty.
    rangeImmunity: key === 'red' ? 1 : key === 'prism' ? combinationLevel / Math.floor(profile.total / 3) : 0,
    purityBonus: !secondary && pure && pure !== 'yellow'
      ? Math.ceil(progress * balanceData.attackPurity.maxBaseBonus)
      : 0,
    armorBypassPercent: !secondary && pure === 'yellow' ? Math.min(100, level * cfg.armorBypassPerLevel) : 0,
    agilityDamageRatio: !secondary && pure === 'yellow' ? (cfg.transpiercingAgility.minPercent + progress * (cfg.transpiercingAgility.maxPercent - cfg.transpiercingAgility.minPercent)) / 100 : 0,
    recoveryExtra: !secondary && profile.yellow ? (Math.min(10, profile.yellow) - 1) * cfg.recoveryExtraMax / 9 : 0,
    overloadReduction: !secondary && pure === 'blue' ? progress * cfg.overloadReductionMax : 0,
  };
}

function decimalFraction(value) {
  const [mantissa, exponent = '0'] = String(value).split('e');
  const places = (mantissa.split('.')[1]?.length || 0) - Number(exponent);
  const units = BigInt(mantissa.replace('.', ''));
  return { units: places < 0 ? units * 10n ** BigInt(-places) : units, denominator: places > 0 ? 10n ** BigInt(places) : 1n };
}

export function getAttackResonance(attack, physicalPower, magicalPower) {
  const nature = getAttackNatureRules(attack);
  const cfg = balanceData.attackNature.resonance;
  const physical = Number.isFinite(Number(physicalPower)) ? Math.max(0, Number(physicalPower)) : 0;
  const magical = Number.isFinite(Number(magicalPower)) ? Math.max(0, Number(magicalPower)) : 0;
  const proximity = Math.max(physical, magical) > 0 ? Math.min(physical, magical) / Math.max(physical, magical) : 0;
  const eligible = nature.signature?.key === 'resonance' && physical > 0 && magical > 0 && proximity >= cfg.threshold;
  const perfect = eligible && physical === magical;
  const cap = cfg.normalCap + (nature.combinationLevel - 1) * cfg.capPerLevel;
  const percent = !eligible ? 0 : perfect ? cap + cfg.perfectJump
    : cfg.startPercent + (cap - cfg.startPercent) * (proximity - cfg.threshold) / (1 - cfg.threshold);
  const reference = nature.profile.total ? (physical * nature.profile.red + magical * nature.profile.blue) / nature.profile.total : 0;
  let bonus = 0;
  if (eligible) {
    // Decimal arithmetic until the final floor avoids losing one point at exact boundaries.
    const pp = decimalFraction(physical), pm = decimalFraction(magical);
    const unit = pp.denominator > pm.denominator ? pp.denominator : pm.denominator;
    const p = pp.units * (unit / pp.denominator), m = pm.units * (unit / pm.denominator);
    const min = p < m ? p : m, max = p > m ? p : m;
    const threshold = decimalFraction(cfg.threshold);
    const rates = [cfg.startPercent, cap, cfg.perfectJump].map(decimalFraction);
    const rateUnit = rates.reduce((largest, rate) => rate.denominator > largest ? rate.denominator : largest, 1n);
    const [start, ceiling, jump] = rates.map(rate => rate.units * (rateUnit / rate.denominator));
    const span = threshold.denominator - threshold.units;
    const numerator = perfect ? ceiling + jump
      : start * span * max + (ceiling - start) * (threshold.denominator * min - threshold.units * max);
    const denominator = perfect ? rateUnit : rateUnit * span * max;
    bonus = Number((p * BigInt(nature.profile.red) + m * BigInt(nature.profile.blue)) * numerator
      / (unit * BigInt(nature.profile.total) * denominator * 100n));
  }
  return { eligible, perfect, proximity, percent, bonus, reference };
}

export function getAttackEssenceProfile(attack = {}) {
  const colors = Array.isArray(attack.essenceSlots)
    ? attack.essenceSlots.filter(slot => slot?.active !== false).slice(0, 10).map(slot => normalizeAttackEssenceColor(slot?.color)).filter(Boolean)
    : hasOwn(attack, 'essences')
      ? normalizeAttackEssenceEntries(attack.essences).slice(0, ATTACK_ESSENCE_MAX_SLOTS)
      : getAttackEssenceColorsFromNatures(attack.attacknature);

  return colors.reduce((profile, color) => {
    profile[color] = (profile[color] || 0) + 1;
    profile.total += 1;
    return profile;
  }, {
    [ATTACK_ESSENCE_COLORS.RED]: 0,
    [ATTACK_ESSENCE_COLORS.BLUE]: 0,
    [ATTACK_ESSENCE_COLORS.YELLOW]: 0,
    total: 0,
  });
}

export function normalizeAttackArrayValue(value) {
  if (Array.isArray(value)) {
    return value
      .map(entry => String(entry ?? "").trim())
      .filter(Boolean);
  }

  const normalized = String(value ?? "").trim();
  return normalized ? [normalized] : [];
}

export { hasOwn, normalizeAttackEssenceEntries, resolveAttackNaturesFromEssenceColors, decimalFraction };

// Preserve scalar effect parameters, including zero and false.
export const normalizeEffectValues = v => Array.isArray(v) ? v : (v == null ? [] : [v]);
