import { configureMovementNotifications } from "../board/placement.js";
import { applyMovementDestabilisation, wakeFromMovement } from './effects.js';
import { notifyProjectileTargetMoved } from '../rendering/animations.js';

// Publish logical movement consequences before updating visual followers.
export function notifyCombatantMoved(entity, effect = null, origin = 'automatic') {
  if (entity && typeof entity === 'object') {
    applyMovementDestabilisation(entity, effect, origin);
    wakeFromMovement(entity);
  }
  return notifyProjectileTargetMoved(entity);
}

configureMovementNotifications(notifyCombatantMoved);
