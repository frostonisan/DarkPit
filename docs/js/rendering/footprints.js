// Footprint shapes, size projection and placement animation; no movement decisions.
import {
  boxFor, entityFootprint, removeOccupant, rebuildBoardOccupancy, boardOccupancy, getFootprintOccupant,
  footprintRole,
} from '../board/occupancy.js';
import { updateRoleInDOM } from './combatProfile.js';
import { entitySizeInCells, boardOccupantsAt } from '../board/model.js';
import { getBoardGeometry as geometry, gridForHex as gridFor, getFootprintCenter, getOccupantView } from './boardAdapter.js';
import { notifyTargetGeometryChanged } from './projectileGeometry.js';

const motions = new Map();

let smokeSequence = 0;

function center(members) { return getFootprintCenter(members); }

function ensureStyles() {
  if(document.getElementById('entity-footprint-styles')) return;
  const style=document.createElement('style');style.id='entity-footprint-styles';style.textContent=`
    .entity-size-layer{transform:scale(var(--entity-size-scale,1));transform-origin:center var(--entity-foot-y,120px);transition:transform 160ms ease-out}
    .entity-footprint-smoke{position:absolute;left:50%;top:50px;width:110px;height:auto;transform:translate(-50%,-70%);pointer-events:none;z-index:1000}
    @media(prefers-reduced-motion:reduce){.entity-size-layer{transition:none}}
  `;document.head.append(style);
}

export function applyEntitySizeVisual(entity) {
  const box=boxFor(entity);if(!box) return;
  // The footprint determines placement only. Sprite dimensions belong to the monster's CSS.
  ensureStyles();box.dataset.sizeInCells=entitySizeInCells(entity);
  const sprite=document.getElementById(`spriteContainer_${entity.id}`);
  if(!sprite || !box.contains(sprite)) return;
  let layer=sprite.parentElement;
  if(!layer.classList.contains('entity-size-layer')) {
    layer=document.createElement('div');layer.className='entity-size-layer';sprite.before(layer);layer.append(sprite);
    const frame=box.querySelector('.sprite'),animation=box.querySelector('.animation-sprite');
    if(frame) {const css=getComputedStyle(frame);layer.style.setProperty('--entity-foot-y',`${(parseFloat(css.height)||120)+(parseFloat(css.top)||0)+(parseFloat(animation&&getComputedStyle(animation).top)||0)}px`);}
  }
}

function clearFootprintRole(hex) {
  if (!hex.hasAttribute('data-footprint-role')) return;
  delete hex.dataset.footprintRole;
  delete hex.dataset.footprintEntity;
}

function syncOccupiedCells(registry,cells) {
  for(const hex of cells) {
    const records=boardOccupantsAt(registry.model,hex.dataset.position);
    const occupant=records.find(record=>record.movable);
    if(occupant) {
      hex.dataset.footprintOwner=occupant.id;hex.dataset.occupiedBy=occupant.id;hex.classList.add('occupied');
      hex.querySelector('.socle')?.style.removeProperty('opacity');
    } else if(hex.dataset.footprintOwner) {
      clearFootprintRole(hex);
      delete hex.dataset.footprintOwner;delete hex.dataset.occupiedBy;
      if(!records.length) hex.classList.remove('occupied');
    }
  }
}

function renderEntityFootprints(grid,occupants) {
  const data=geometry(grid);
  for(const occupant of occupants) {
    if(!occupant.movable || !occupant.members.length) continue;
    const {box,entity,members}=occupant,origin=data.points.get(occupant.anchor),p=center(members);
    box.dataset.occupiedPositions=members.map(hex=>hex.dataset.position).join(' ');
    box.style.left=`${p.x-origin.x}px`;box.style.top=`${p.y-origin.y}px`;
    entity.role=footprintRole(members);updateRoleInDOM(entity);applyEntitySizeVisual(entity);
    // Keep the underlying terrain intact, including when swapping two occupants.
    if (members.length === 1) clearFootprintRole(occupant.anchor);
    else for (const hex of members) {
      if (hex.dataset.footprintRole !== entity.role) hex.dataset.footprintRole = entity.role;
      if (hex === occupant.anchor) {
        if (hex.dataset.footprintEntity !== occupant.id) hex.dataset.footprintEntity = occupant.id;
      } else if (hex.dataset.footprintEntity) delete hex.dataset.footprintEntity;
    }
  }
}

export function syncEntityFootprints(grid=document.getElementById('hexGrid')) {
  if(!grid) return;
  const registry=rebuildBoardOccupancy(grid);
  syncOccupiedCells(registry,registry.geometry.cells);
  renderEntityFootprints(grid,[...registry.model.occupants.keys()].map(id=>getOccupantView(registry,id)));
}

function visibleOrigin(entity) {
  const motion=motions.get(String(entity.id));
  if(motion) {const t=motion.animation.effect?.getComputedTiming?.().progress ?? 1;return {x:motion.from.x+(motion.to.x-motion.from.x)*t,y:motion.from.y+(motion.to.y-motion.from.y)*t};}
  const members=entityFootprint(entity);return members.length?center(members):null;
}

function clearMotion(id) {const motion=motions.get(String(id));if(!motion) return;globalThis.clearTimeout(motion.timer);motion.animation.cancel();motion.smoke.remove();motions.delete(String(id));notifyTargetGeometryChanged(motion.box);}

export function clearFootprintAnimations() {for(const id of motions.keys()) clearMotion(id);}

export function releaseEntityFootprint(entity) {
  const box=boxFor(entity),grid=gridFor(box?.closest('.hex'));clearMotion(entity.id);
  const registry=boardOccupancy(grid),record=registry?getOccupantView(registry,String(entity.id)):null;
  if(box) {box.dataset.footprintReleased='true';delete box.dataset.occupiedPositions;}
  if(!grid) return;
  removeOccupant(registry,record);
  for(const hex of record?.members||[]) if(hex.dataset.footprintOwner===String(entity.id)) {
    clearFootprintRole(hex);
    delete hex.dataset.footprintOwner;delete hex.dataset.occupiedBy;
    if(!getFootprintOccupant(hex)) hex.classList.remove('occupied');
  }
}

function animatePlacement(entity,from) {
  if(!from || globalThis.__combatSimulation || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const box=boxFor(entity),to=center(entityFootprint(entity));if(!box || Math.hypot(from.x-to.x,from.y-to.y)<.1) return;
  const animation=box.animate([{transform:`translate(${from.x-to.x}px,${from.y-to.y}px)`},{transform:'translate(0px,0px)'}],{duration:420,easing:'cubic-bezier(.22,.65,.3,1)',fill:'both'});
  const smoke=new Image();smoke.className='entity-footprint-smoke';smoke.alt='';smoke.src=new URL(`../../media/assets/effects/dodge-smoke.gif#push-${++smokeSequence}`,import.meta.url).href;
  (box.querySelector('.drag-box')||box).append(smoke);
  const motion={animation,from,to,smoke,box,timer:0};motions.set(String(entity.id),motion);
  notifyTargetGeometryChanged(box);
  motion.timer=globalThis.setTimeout(()=>{if(motions.get(String(entity.id))===motion) clearMotion(entity.id);},600);
}

document.addEventListener('visibilitychange',()=>{if(document.hidden) clearFootprintAnimations();});

export { syncOccupiedCells, renderEntityFootprints, visibleOrigin, clearMotion, animatePlacement };
