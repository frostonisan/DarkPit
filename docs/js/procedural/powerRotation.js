import { POWER_BAREME } from '../data/powerBareme.js';
import { JARRET_ROTTEN_CHANCE } from '../data/summons.js';
import { buildPowerAction, powerRotationCycle } from './proc-bareme.js';

// Use the same whole-HP convention for individual prices and sustained healing.
export function priceableLifesteal(damage, magicalDamage, drain) {
  return Math.floor(damage * POWER_BAREME.references.lifestealPercent / 100)
    + Math.floor(magicalDamage * (drain.effectMagicalRatio || 0));
}

// Use the permanent, attack-specific stat view. Generated Umbra stats affect the
// outcome through that view, never through an extra line in the stat tariff.
export function rotationAction(attack, current, rate, returnPercent, periodicRate) {
  const { flags, effects, selfEffects, dps, hps, impact, magicalDamage } = current;
  const action = buildPowerAction(attack, rate, rate.timings, rate.speed, flags);
  const cfg = POWER_BAREME.attaque_nouvelle;
  const tariffs = POWER_BAREME.effets;
  const has = name => effects.some(effect => effect.effectName === name);
  const jarret = has('summonJarret');
  const resurrection = has('rez');
  const heal = has('heal');
  const drain = selfEffects.find(effect => effect.effectName === 'lifesteal');
  // Only replace the HP component. Keep access, tactical effects, resurrection,
  // critical potential, attack ratios and multi-effect premiums in their own rows.
  const tariff = dps * cfg.valeur_par_DPS + hps * cfg.valeur_par_HPS
    + (jarret ? impact * tariffs.summonJarret.tarifs_parametres.point_de_soin_de_la_ressource : 0)
    + (resurrection ? impact * tariffs.rez.par_pv_restitue : 0);
  const damaging = attack.combatFunction === 'Attaquant' && current.usesImpact && !flags.noImpact;
  const damage = damaging ? rate.expectedAmount : 0;
  let healing = heal || resurrection ? rate.expectedAmount : 0;
  let losses = 0;
  if (drain && damaging) healing += priceableLifesteal(rate.directAmount, magicalDamage, drain);
  if (jarret) {
    healing += rate.expectedAmount * (1 - JARRET_ROTTEN_CHANCE);
    losses += rate.expectedAmount * JARRET_ROTTEN_CHANCE;
  }
  // A ranged overload returns the scaled, non-critical impact to the caster.
  // The missing launch was already deducted by the direct rate calculation.
  if (flags.isRange && rate.brokenChance) {
    const feedback = rate.brokenChance * Math.round(rate.rawImpact * returnPercent / 100);
    if (heal || resurrection || jarret) healing += feedback;
    else if (damaging) losses += feedback;
  }
  return { ...action, damage, healing, losses, tariff, periodicRate };
}

export function assignAutomaticWeights(actions) {
  // Stable sort preserves catalogue order when cooldowns match.
  const ordered = [...actions].sort((a, b) => b.cooldownMs - a.cooldownMs);
  ordered.forEach((action, i) => { action.weight = ordered.length - i; });
}

export function evaluatePowerRotation(actions) {
  const { taux: weight, power_par_pv_seconde: rate } = POWER_BAREME.rotation;
  if (!weight || !actions.length || !actions.some(a => a.tariff || a.damage || a.healing)) return null;
  assignAutomaticWeights(actions);
  const { durationMs, counts, approximate } = powerRotationCycle(actions);
  const contributions = actions.map((action, i) => {
    const frequency = counts[i] * 1000 / durationMs;
    const periodic = frequency && action.periodicRate ? action.periodicRate(1000 / frequency) : 0;
    return { key: action.key, count: counts[i], tariff: action.tariff,
      damage: action.damage * frequency + periodic, periodic,
      healing: action.healing * frequency, losses: action.losses * frequency };
  });
  const sum = key => contributions.reduce((total, row) => total + row[key], 0);
  const damage = sum('damage'), healing = sum('healing'), losses = sum('losses');
  const tariff = sum('tariff');
  const net = damage + healing - losses;
  const target = rate * net;
  return { durationMs, approximate, contributions, damage, healing, losses, net,
    tariff, rate, target, weight, adjustment: weight * (target - tariff) };
}
