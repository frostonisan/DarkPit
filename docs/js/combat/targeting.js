import { normArr } from './attackNature.js';
import { getControlState, getCombatSide, isCombatEnemy, isCharmedEnemyTarget } from "./control.js";
import { entites } from '../entities/battleRoster.js';
import { isHexTarget, getEntityHex } from '../board/targets.js';

export const isAttackEntityAlive = entity => Boolean(entity && !entity.isDEAD && Number(entity.stats?.HP?.current) > 0);

// Camp determines selection only. An in-flight action retains its original function.
export function acceptsImpactTarget(attack, target, caster = null) {
  const targets = normArr(attack.attackTarget);
  if (targets.includes('self')) {
    return caster === target && isAttackEntityAlive(caster) && !caster.hasFled && Boolean(getEntityHex(caster)?.isConnected);
  }
  if (isHexTarget(target)) return targets.includes('hexa') && target.isConnected;
  if (!targets.some(type => type === 'ally' || type === 'enemy') || !target || !getEntityHex(target)?.isConnected) return false;
  if (normArr(attack.deadTarget).includes('yes')) {
    return target.isDEAD === true && !target.corpseConsumed && !target.corpseDestroyed;
  }
  return isAttackEntityAlive(target);
}

export function acceptsSelectedTarget(attacker, attack, target) {
  // Self-targeting is exclusive even during madness or a change of camp.
  if (attack.attackTarget?.includes('self')) return acceptsImpactTarget(attack, target, attacker);
  if ((attack.folieTargeting || attacker._folieAtLaunch || getControlState(attacker, 'folie')) && !isHexTarget(target))
    return Boolean(target && !target.hasFled && getEntityHex(target)?.isConnected);
  if (!acceptsImpactTarget(attack, target)) return false;
  if (isHexTarget(target)) return true;
  const targets = normArr(attack.attackTarget);
  return targets.includes('enemy') && isCombatEnemy(attacker, target)
    || targets.includes('ally') && getCombatSide(attacker) === getCombatSide(target);
}

// Recheck the current allegiance and charm priority at the preparation boundary.
// Released attacks keep their launch-time targeting and never use this check.
export function acceptsExecutionTarget(attacker, attack, target) {
  const currentAttack = { ...attack, folieTargeting: false };
  if (target?.hasFled || !acceptsSelectedTarget(attacker, currentAttack, target)) return false;
  if (getControlState(attacker, 'folie') || isHexTarget(target)
      || !normArr(attack.attackTarget).includes('enemy') || !isCharmedEnemyTarget(attacker, target)) return true;
  return !entites.some(candidate => !candidate.hasFled && isAttackEntityAlive(candidate)
    && getCombatSide(candidate) !== getCombatSide(attacker)
    && acceptsSelectedTarget(attacker, currentAttack, candidate));
}

export function updateTargetStatut(attacker, targetEntity) {
    // Sélectionne l'élément avec l'id 'role-img_{attacker.id}'
    const lordRoleImg = document.getElementById(`Targetrole-img_${attacker.id}`);

    if (lordRoleImg) {
        // Supprimer les anciennes classes 'new-target', 'active-target', 'last-target'
        lordRoleImg.classList.remove('new-target', 'active-target', 'last-target');
        console.log(`ID de l'attaquant: ${attacker.id}`);

        // Ajouter la nouvelle classe en fonction du statut de la cible
        if (targetEntity.targetStatut === 'newTarget') {
            lordRoleImg.classList.add('new-target');
            console.log(`lordtarget : ajout de la classe 'new-target'`);
        } else if (targetEntity.targetStatut === 'activeTarget') {
            lordRoleImg.classList.add('active-target');
            console.log(`lordtarget : ajout de la classe 'active-target'`);
        } else if (targetEntity.targetStatut === 'lastTarget') {
            lordRoleImg.classList.add('last-target');
            console.log(`lordtarget : ajout de la classe 'last-target'`);
        }

        // Log pour vérifier les classes après l'ajout
        console.log(`Classes actuelles de l'élément : ${[...lordRoleImg.classList].join(', ')}`);
    } else {
        // Avertissement si l'élément avec l'id 'role-img_{attacker.id}' n'est pas trouvé
        console.warn(`L'élément avec l'id 'role-img_${attacker.id}' n'a pas été trouvé dans le DOM.`);
    }
}
