// Footprint shapes, size projection and placement animation; no movement decisions.
import {
  boxFor, entityFootprint, removeOccupant, rebuildBoardOccupancy, boardOccupancy, getFootprintOccupant,
  footprintRole,
} from '../board/occupancy.js';
import { updateRoleInDOM } from './combatProfile.js';
import { entitySizeInCells, boardOccupantsAt } from '../board/model.js';
import { getBoardGeometry as geometry, gridForHex as gridFor, getFootprintCenter, getOccupantView } from './boardAdapter.js';
import { notifyTargetGeometryChanged } from './projectileGeometry.js';

const SCALES = { 1: 1, 2: 1.35, 3: 1.65, 4: 2, 5: 2.25, 6: 2.5 };

const motions = new Map();

let smokeSequence = 0;

function center(members) { return getFootprintCenter(members); }

function ensureStyles() {
  if(document.getElementById('entity-footprint-styles')) return;
  const style=document.createElement('style');style.id='entity-footprint-styles';style.textContent=`
    .entity-size-layer{transform:scale(var(--entity-size-scale,1));transform-origin:center var(--entity-foot-y,120px);transition:transform 160ms ease-out}
    .entity-footprint-overlay{position:absolute;left:0;top:0;width:100%;height:100%;overflow:visible;pointer-events:none}
    .entity-footprint-smoke{position:absolute;left:50%;top:50px;width:110px;height:auto;transform:translate(-50%,-70%);pointer-events:none;z-index:1000}
    @media(prefers-reduced-motion:reduce){.entity-size-layer{transition:none}}
  `;document.head.append(style);
}

export function applyEntitySizeVisual(entity) {
  const box=boxFor(entity);if(!box) return;
  ensureStyles();box.dataset.sizeInCells=entitySizeInCells(entity);
  const sprite=document.getElementById(`spriteContainer_${entity.id}`);
  if(!sprite || !box.contains(sprite)) return;
  let layer=sprite.parentElement;
  if(!layer.classList.contains('entity-size-layer')) {
    layer=document.createElement('div');layer.className='entity-size-layer';sprite.before(layer);layer.append(sprite);
    const frame=box.querySelector('.sprite'),animation=box.querySelector('.animation-sprite');
    if(frame) {const css=getComputedStyle(frame);layer.style.setProperty('--entity-foot-y',`${(parseFloat(css.height)||120)+(parseFloat(css.top)||0)+(parseFloat(animation&&getComputedStyle(animation).top)||0)}px`);}
  }
  const scale = SCALES[entitySizeInCells(entity)] ?? SCALES[6];
  layer.style.setProperty('--entity-size-scale',scale);
  box.style.setProperty('--entity-size-scale',scale);
}

function outline(members) {
  const edges=new Map(),data=geometry(gridFor(members[0]));
  const vertex=p=>p.map(v=>v.toFixed(2)).join(',');
  for(const hex of members) {
    const p=data.points.get(hex),w=hex.offsetWidth,h=hex.offsetHeight;
    const corners=[[.5,0],[1,.25],[1,.75],[.5,1],[0,.75],[0,.25]].map(([x,y])=>[p.x+x*w,p.y+y*h]);
    for(let i=0;i<6;i++) {const a=corners[i],b=corners[(i+1)%6],id=[vertex(a),vertex(b)].sort().join('|');if(edges.has(id)) edges.delete(id);else edges.set(id,`M${a}L${b}`);}
  }
  return [...edges.values()].join('');
}

function footprintOverlay(grid) {
  ensureStyles();
  let overlay=grid.querySelector(':scope > .entity-footprint-overlay');
  if(!overlay) {overlay=document.createElementNS('http://www.w3.org/2000/svg','svg');overlay.classList.add('entity-footprint-overlay');overlay.setAttribute('aria-hidden','true');grid.append(overlay);}
  return overlay;
}

function syncOccupiedCells(registry,cells) {
  for(const hex of cells) {
    const records=boardOccupantsAt(registry.model,hex.dataset.position);
    const occupant=records.find(record=>record.movable);
    if(occupant) {
      hex.dataset.footprintOwner=occupant.id;hex.dataset.occupiedBy=occupant.id;hex.classList.add('occupied');
      hex.querySelector('.socle')?.style.removeProperty('opacity');
    } else if(hex.dataset.footprintOwner) {
      delete hex.dataset.footprintOwner;delete hex.dataset.occupiedBy;
      if(!records.length) hex.classList.remove('occupied');
    }
  }
}

function renderEntityFootprints(grid,occupants) {
  const overlay=footprintOverlay(grid),data=geometry(grid);
  for(const occupant of occupants) {
    if(!occupant.movable || !occupant.members.length) continue;
    const {box,entity,members}=occupant,origin=data.points.get(occupant.anchor),p=center(members);
    box.dataset.occupiedPositions=members.map(hex=>hex.dataset.position).join(' ');
    box.style.left=`${p.x-origin.x}px`;box.style.top=`${p.y-origin.y}px`;
    entity.role=footprintRole(members,entity.role);updateRoleInDOM(entity);applyEntitySizeVisual(entity);
    let path=overlay.querySelector(`[data-footprint-entity="${CSS.escape(occupant.id)}"]`);
    if(members.length>1) {
      if(!path) {path=document.createElementNS(overlay.namespaceURI,'path');path.dataset.footprintEntity=entity.id;overlay.append(path);}
      path.setAttribute('d',outline(members));path.setAttribute('fill','none');path.setAttribute('stroke',entity.side==='B'?'#ee9292':'#ebd68c');path.setAttribute('stroke-width','3');
    } else path?.remove();
  }
}

export function syncEntityFootprints(grid=document.getElementById('hexGrid')) {
  if(!grid) return;
  const registry=rebuildBoardOccupancy(grid);
  footprintOverlay(grid).replaceChildren();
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
    delete hex.dataset.footprintOwner;delete hex.dataset.occupiedBy;
    if(!getFootprintOccupant(hex)) hex.classList.remove('occupied');
  }
  grid.querySelector(`[data-footprint-entity="${entity.id}"]`)?.remove();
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
