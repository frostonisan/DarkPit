import { syncOccupiedCells, renderEntityFootprints, visibleOrigin, clearMotion, animatePlacement } from '../rendering/footprints.js';
import {
  boxFor, entityFootprint, removeOccupant, boardOccupancy, planEntityPlacements, footprintDistance,
  hexDistance,
} from './occupancy.js';
import { updateMovementDisplay } from '../rendering/movementCounter.js';
import { consumeEntityMovement } from '../combat/movementCharges.js';
import { ENTITY_SIZE_OPTIONS, INVALID_SIZE, entitySizeInCells, applyBoardPlacements, footprintError, expandedFootprint } from './model.js';
import { getOccupantView } from '../rendering/boardAdapter.js';
import { notifyCombatAction } from '../combat/clock.js';
import { saveEntityPositionState } from '../storage/entityStorage.js';
import { recordEntityCombatMovement, recordEntityCombatProc } from '../storage/combatLedger.js';
// Movement effects are supplied by combat/movement.js; placement itself owns
// occupancy, geometry and persistence, not the execution of combat effects.
let notifyCombatantMoved = () => { throw new Error('Combat movement is not initialized.'); };
export function configureMovementNotifications(notify) {
  if (typeof notify !== 'function') throw new TypeError('Missing movement notifier.');
  notifyCombatantMoved = notify;
}
import { notifyTargetGeometryChanged } from '../rendering/projectileGeometry.js';
import { findNearestAvailableHex } from '../rendering/boardElements.js';
import { attemptAlterationResistance } from '../combat/statistics.js';
import { isEntityMovementBlocked } from '../combat/control.js';

export function commitEntityPlacements(plan,{animate=false,persist=false,notify=false,forced=false}={}) {
  if(!plan?.valid) return false;
  const requests=[...plan.moves.values()],check=planEntityPlacements(requests,{
    swap:plan.logical.swap,allowGroundConsumables:plan.allowGroundConsumables===true,
  });
  if(!check.valid || requests.some(({entity})=>!boxFor(entity))) return false;
  const starts=new Map(requests.map(({entity})=>[String(entity.id),visibleOrigin(entity)]));
  const registry=boardOccupancy(plan.grid),dirtyCells=new Set();
  // Publish the entire logical move before updating the HTML views or notifying combat.
  for(const {entity} of requests) {
    const previous=getOccupantView(registry,String(entity.id));
    previous?.members.forEach(hex=>dirtyCells.add(hex));
  }
  applyBoardPlacements(registry.model,check.logical);
  for(const {entity,hex,size,footprint} of requests) {
    const box=boxFor(entity);clearMotion(entity.id);entity.sizeInCells=size;
    if (footprint) entity.footprint = footprint;
    else if (entity.footprint) delete entity.footprint;
    entity.position=entity.battlePosition=box.dataset.position=hex.dataset.position;
    hex.append(box);
    if(box.dataset.footprintReleased==='true') removeOccupant(registry,{id:String(entity.id)});
    else registry.views.set(String(entity.id),{entity,box});
    entityFootprint(entity,hex).forEach(cell=>dirtyCells.add(cell));
  }
  syncOccupiedCells(registry,dirtyCells);
  renderEntityFootprints(plan.grid,requests.map(({entity})=>getOccupantView(registry,String(entity.id))).filter(Boolean));
  for(const {entity,hex} of requests) {
    if(persist) saveEntityPositionState(entity);
    if(notify) {notifyCombatantMoved(entity);if(forced) recordEntityCombatMovement(entity,{forced:true});}
    hex.dispatchEvent(new Event('hexOccupied'));
    if(animate) animatePlacement(entity,starts.get(String(entity.id)));
    notifyTargetGeometryChanged(boxFor(entity));
  }
  return true;
}

export function setEntitySizeInCells(entity,size,{push=true,animate=true,temporary=false,footprint=null}={}) {
  size=Number(size);
  if (temporary) footprint = expandedFootprint(entity._gigantismBaseFootprint ?? entity.footprint, size);
  if (footprint != null) {
    const reason = footprintError(footprint);
    if (reason) return {valid:false,reason};
    size = footprint.length;
    if (!temporary && entity._gigantismBaseSize != null)
      return {valid:false,reason:'Attendez la fin du Gigantisme pour modifier la forme.'};
    // Rotation and reflection can produce -0. Keep live offsets identical to exported JSON.
    footprint = footprint.map(([q,r]) => [q || 0, r || 0]);
  } else if(!ENTITY_SIZE_OPTIONS.includes(size)) return {valid:false,reason:INVALID_SIZE};
  const baseSize=size;
  if(!temporary && entity._gigantismBaseSize != null) size=Math.max(size,...Object.values(entity.controlEffects||{})
    .filter(state=>state.kind==='gigantisme').map(state=>state.effect.effectSize));
  const updateBase=()=>{
    if(!temporary && entity._gigantismBaseSize != null) {
      entity._gigantismBaseSize=baseSize;
      delete entity._gigantismBaseFootprint;
    }
  };
  const anchor=boxFor(entity)?.closest('.hex');
  if(!anchor) {
    entity.sizeInCells=size;
    if (footprint) entity.footprint=footprint;
    else delete entity.footprint;
    updateBase();return {valid:true};
  }
  if(entitySizeInCells(entity)===size && (!footprint && !entity.footprint ||
    footprint?.every(([q,r],i)=>q===entity.footprint?.[i]?.[0] && r===entity.footprint[i][1]))) {
    updateBase();return {valid:true};
  }
  const plan=planEntityPlacements([{entity,hex:anchor,size,footprint}],{push});
  if(!plan.valid) return plan;
  if(!commitEntityPlacements(plan,{animate,persist:!temporary})) return {valid:false,reason:'Le placement a changé.'};
  updateBase();
  for(const id of plan.pushed) {const other=plan.moves.get(id).entity;recordEntityCombatMovement(other,{forced:true});notifyCombatantMoved(other);}
  document.dispatchEvent(new Event('projectileTargetsMoved'));
  return plan;
}

function commitPositions(moves, effect = null, plan = planEntityPlacements(moves)) {
  if (!plan.valid) return false;
  const prepared = moves.map(({ entity, hex }) => ({ entity, hex,
    box: document.getElementById(`Box_Entite_${entity.id}`) }));
  if (prepared.some(({ box, hex }) => !box || !hex?.isConnected)) return false;
  if (!commitEntityPlacements(plan, { animate: true })) return false;
  for (const { entity, hex } of prepared) {
    hex.classList.add('occupied', `Side${entity.side}`);
    hex.dataset.occupiedBy = entity.id;
    saveEntityPositionState(entity);
    recordEntityCombatMovement(entity, { forced: true });
    notifyCombatantMoved(entity, effect);
    hex.dispatchEvent(new Event('hexOccupied'));
  }
  notifyCombatAction();
  return true;
}

export function pullEntityToward(target, attacker, distance = 5, effect = null) {
  const origin = document.getElementById(`Box_Entite_${target.id}`)?.closest('.hex');
  const anchor = document.getElementById(`Box_Entite_${attacker.id}`)?.closest('.hex');
  if (!origin || !anchor || origin === anchor) return false;
  const grid = origin.closest('.hex-grid') || origin.parentElement;
  const attackerCells = entityFootprint(attacker, anchor);
  const separation = footprintDistance(entityFootprint(target, origin), attackerCells);
  const candidates = [...grid.querySelectorAll('.hex[data-position]')].filter(hex =>
    hex !== origin && hexDistance(origin, hex) <= Math.max(0, Math.floor(distance))
    && footprintDistance(entityFootprint(target, hex), attackerCells) < separation
    && planEntityPlacements([{entity:target,hex}]).valid);
  // Exactly the free-cell proximity selector used by chest/summon placement.
  const destination = findNearestAvailableHex(anchor, candidates, { excludeElement: document.getElementById(`Box_Entite_${target.id}`) });
  return destination ? commitPositions([{ entity: target, hex: destination }], effect) : false;
}

export function moveEntityRandomly(entity, random = Math.random, effect = null) {
  if (isEntityMovementBlocked(entity) || entity.hasFled || entity.isDEAD) return false;
  const origin = document.getElementById(`Box_Entite_${entity.id}`)?.closest('.hex');
  const grid = origin?.closest('.hex-grid') || origin?.parentElement;
  if (!grid) return false;
  const cells = [...grid.querySelectorAll('.hex[data-position]')].filter(hex =>
    hexDistance(origin, hex) === 1 && planEntityPlacements([{entity,hex}]).valid);
  if (!cells.length || !consumeEntityMovement(entity).allowed) return false;
  updateMovementDisplay(entity);
  return commitPositions([{ entity, hex: cells[Math.min(cells.length-1, Math.floor(random()*cells.length))] }], effect);
}

export function swapEntitiesFromEffect(attacker, first, second, effect = { type: ['entrave'], forcedMovement: true }) {
  if (!first || !second || first === second || first.isDEAD || second.isDEAD) return false;
  const a = document.getElementById(`Box_Entite_${first.id}`)?.closest('.hex');
  const b = document.getElementById(`Box_Entite_${second.id}`)?.closest('.hex');
  if (!a || !b || a === b) return false;
  // Validate both differently sized footprints before resistance rolls or any mutation.
  const moves = [{entity:first,hex:b},{entity:second,hex:a}];
  const plan = planEntityPlacements(moves, { swap: true });
  if (!plan.valid) return false;
  // All resistance checks precede both position changes and consume no movement.
  for (const entity of [first, second]) {
    const resistance = attemptAlterationResistance(attacker, entity, effect);
    if (resistance.canceled) {
      recordEntityCombatProc(entity, resistance.kind);
      return false;
    }
  }
  return commitPositions(moves, effect, plan);
}
