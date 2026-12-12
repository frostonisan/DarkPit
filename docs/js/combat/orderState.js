import { orderSide, getOrderSide } from './battleState.js';
import { entites } from '../entities/battleRoster.js';

export const fledEntities = [];

let enemyRunaway = null;

export function isEnemyFleeing(entity) {
    return entity?.side === 'B' && enemyRunaway?.candidates.has(entity) === true
        && !entity.hasFled && !isEntityAlreadyDead(entity);
}

function isEntityAlreadyDead(entite) {
    return entite?.isDEAD === true
        || entite?.statut?.includes?.('dead')
        || Number(entite?.stats?.HP?.current ?? 0) <= 0;
}

export { enemyRunaway, isEntityAlreadyDead };

export function OrderEntity(entite) {
    if (isEnemyFleeing(entite)) return true;
    if (orderSide !== null && entite.side === orderSide) {
        if (!entite.hasResetOrderTimers) {
            console.log(`🚨 BattleORDRE CONFIRMÉE pour ${entite.name} (phase actuelle : ${entite.currentPhase || 'indéterminée'})`);
            resetAllTimersForOrderSide();
            entite.hasResetOrderTimers = true;
        }
        return true;
    }
    return false;
}

async function resetAllTimersForOrderSide() {
    const side = getOrderSide();
    if (!side) return;

    entites.forEach(entite => {
        if (entite.side === side) {
            entite.speedTimer = 0;
            entite.preparationTime = 0;
            entite.executionTime = 0;
            entite.recoveryTime = 0;
            entite.cooldownTimer = 0;
            entite.hasResetOrderTimers = true;

            console.log(`⏹️ Timers remis à zéro pour ${entite.name} (ID: ${entite.id})`);
        }
    });
}

export function setEnemyRunaway(state) { enemyRunaway = state; return state; }
