import { animationProjectile, animationMelee, getMeleeFlightVisual } from "./animations.js";
import { getAttackNatureRules, normArr } from '../combat/attackNature.js';
import { attackEffects } from '../data/attackEffects.js';
import { EffectMessage } from './effectFeedback.js';

function getProjectileEffectClasses(attack = {}) {
  return normArr(attack?.effets)
    .map(effectName => attackEffects.find(effect => effect.effectName === effectName)?.effectProjectile)
    .flatMap(value => Array.isArray(value) ? value : [value])
    .map(value => String(value || "").trim())
    .filter(value => value && value !== "none");
}

function showSummonCritical(attacker, attack) {
  const line = document.createDocumentFragment();
  const icon = document.createElement('span');
  icon.className = `picto-stat criticalHit ${getAttackNatureRules(attack).stat}`;
  icon.setAttribute('aria-hidden', 'true');
  const label = document.createElement('span');
  label.className = 'criticalPower';
  label.textContent = 'Invocation critique !';
  line.append(icon, label);
  EffectMessage(attacker, line, attack.combatFunction === 'Support' ? 'support-properties' : 'normal');
}

// The combat scheduler supplies the impact promise. Rendering only observes it.
export async function presentAttackTransport(flight, impact, { duration, at, isRange, options, restored }) {
  const { attacker, target, attack } = flight;
  const self = attack.attackTarget?.includes('self');
  if (self && (!isRange || duration <= 0)) return impact;
  if (!restored && attack.summonCritical?.isCritical) showSummonCritical(attacker, attack);
  if (isRange) {
    // The visual follows the scheduled impact, never the other way round.
    void animationProjectile(attacker, target, () => impact, {
      id: flight.id, attackId: attack.attackId, attacknature: attack.attacknature,
      executionTime: duration, effectProjectileClasses: getProjectileEffectClasses(attack),
      ...(self && Number.isFinite(at) ? { launchedAt: at - duration } : {}),
      isLaunchedUnderMysticism: Boolean(attack.isLaunchedUnderMysticism),
      aura: options.secondHit ? 'ambidextry' : undefined,
      flight, impactPromise: impact, restoredVisual: restored?.visual,
    }).catch(error => console.error('[ProjectileVisual]', error));
    return impact;
  }
  const controller = (restored && getMeleeFlightVisual(flight.id))
    || animationMelee(attacker, target, Boolean(options.secondHit), {
      duration, flightId: flight.id, attacknature: attack.attacknature,
    });
  const status = await impact;
  // Display completion must not delay the next gameplay phase.
  void controller?.resolveImpact?.(status === 'hit');
  return status;
}
