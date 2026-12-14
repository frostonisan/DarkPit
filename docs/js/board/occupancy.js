// Board occupation and placement queries. Rebuilt on scene changes and updated synchronously on movement.
import {
  entitySizeInCells, createBoardState, footprintCells, putBoardOccupant,
  removeBoardOccupant, boardOccupantsAt, snapshotBoardState, offsetToAxial, axialDistance,
  adjacentBoardOccupants,
} from './model.js';
import { planBoardPlacements } from './placementRules.js';
import {
  getBoardGeometry as geometry, gridForHex as gridFor, getFootprintElements, getPlacementViews,
  readHexCoordinates,
} from '../rendering/boardAdapter.js';
import { entites } from '../entities/battleRoster.js';
import { getOriginalCombatSide } from '../combat/control.js';

const occupancyRegistries = new WeakMap();

const boxFor = entity => document.getElementById(`Box_Entite_${entity?.id}`);

export function entityFootprint(entity, anchor=boxFor(entity)?.closest('.hex'), size=entitySizeInCells(entity)) {
  return getFootprintElements(anchor, size, entity?.footprint?.length === size ? entity.footprint : null, getOriginalCombatSide(entity));
}

function removeOccupant(registry, record) {
  if (!record) return;
  removeBoardOccupant(registry.model, record.id);
  registry.views.delete(record.id);
}

function registerEntityOccupant(registry,entity,box,anchor) {
  const id=String(entity.id);
  removeOccupant(registry,registry.model.occupants.get(id));
  if(!anchor || box.dataset.footprintReleased==='true') return;
  const size=entitySizeInCells(entity);
  const side = getOriginalCombatSide(entity);
  putBoardOccupant(registry.model,{id,anchor:anchor.dataset.position,size,footprint:entity.footprint,side,
    members:footprintCells(registry.model.geometry,anchor.dataset.position,size,entity.footprint,side),movable:true});
  registry.views.set(id,{entity,box});
}

function registerHexObjects(registry,hex) {
  const id=`object:${hex.dataset.position}`;
  removeOccupant(registry,registry.model.occupants.get(id));
  const nodes=[...hex.children].filter(node=>node.dataset.occupiesHex!=='false'
    && node.matches('.battle-element, [data-occupies-hex="true"]')&&!node.matches('.entite-box'));
  if(nodes.length || hex.classList.contains('consommable-summoned')) {
    putBoardOccupant(registry.model,{id,anchor:hex.dataset.position,size:1,
      members:[hex.dataset.position],movable:false,groundConsumable:nodes.length===0});
    registry.views.set(id,{nodes});
  }
}

export function rebuildBoardOccupancy(grid=document.getElementById('hexGrid')) {
  if(!grid) return null;
  const data=geometry(grid), registry={geometry:data,model:createBoardState(data.model),views:new Map()};
  occupancyRegistries.set(grid,registry);
  const entitiesById=new Map(entites.map(entity=>[String(entity.id),entity]));
  for(const box of grid.querySelectorAll('.entite-box')) {
    const anchor=box.closest('.hex');
    const id=box.id.replace('Box_Entite_','');
    const entity=entitiesById.get(id)||{id,sizeInCells:Number(box.dataset.sizeInCells)||1,side:box.classList.contains('side-B')?'B':'A'};
    registerEntityOccupant(registry,entity,box,anchor);
  }
  for(const hex of registry.geometry.cells) registerHexObjects(registry,hex);
  return registry;
}

function boardOccupancy(grid) {
  if(!grid) return null;
  const registry=occupancyRegistries.get(grid);
  return registry?.geometry===geometry(grid)?registry:rebuildBoardOccupancy(grid);
}

export function getAdjacentEntities(entity) {
  const registry = boardOccupancy(gridFor(boxFor(entity)?.closest('.hex')));
  const ids = new Set(adjacentBoardOccupants(registry?.model, entity.id));
  return entites.filter(other => ids.has(String(other.id)));
}

export function refreshHexOccupancy(hex) {
  if(hex?.isConnected) registerHexObjects(boardOccupancy(gridFor(hex)),hex);
}

export function getBoardHex(position,root=document) {
  const grid=root===document?document.getElementById('hexGrid'):root;
  if(!grid?.matches?.('.hex-grid, #hexGrid')) return null;
  return geometry(grid).byPosition.get(position)||null;
}

export function getFootprintOccupants(hex,excludeElement=null) {
  if(!hex) return [];
  const registry=boardOccupancy(gridFor(hex));
  const records=boardOccupantsAt(registry?.model,hex.dataset.position);
  const entities=[],objects=[];
  for(const record of records) {
    const view=registry.views.get(record.id);
    if(record.movable) {
      if(view.box!==excludeElement && view.box.dataset.occupiesHex!=='false') entities.push(view.box);
    } else for(const node of view.nodes) if(node!==excludeElement) objects.push(node);
  }
  return [...entities,...objects];
}

export function getFootprintOccupant(hex, excludeElement=null) {
  return getFootprintOccupants(hex,excludeElement)[0]||null;
}

const boardRoles = ['gueux', 'tank', 'fantassin', 'mage'];

export function footprintRole([anchor], previous = 'gueux') {
  if (!anchor) return previous;
  const role = anchor.dataset.role;
  if (role === 'neutre') return 'gueux';
  if (boardRoles.includes(role)) return role;
  const base = anchor.querySelector('.socle');
  return boardRoles.find(name => anchor.classList.contains(`${name}-role`) || base?.classList.contains(name)) || 'gueux';
}

export function planEntityPlacements(requests,{push=false,swap=false,allowedCell=()=>true,allowGroundConsumables=false}={}) {
  if(!requests.length) return {valid:false,reason:'Aucun placement.'};
  const grid=gridFor(requests[0].hex),registry=boardOccupancy(grid);
  if(!registry) return {valid:false,reason:'Terrain introuvable.'};
  const entities=new Map([...registry.views].filter(([,view])=>view.entity).map(([id,view])=>[id,view.entity]));
  for(const {entity} of requests) entities.set(String(entity.id),entity);
  const logicalRequests=requests.map(({entity,hex,size=entitySizeInCells(entity),
    footprint=entity.footprint?.length===size ? entity.footprint : null})=>({id:String(entity.id),size,footprint,side:getOriginalCombatSide(entity),
    anchor:hex?.isConnected&&gridFor(hex)===grid?hex.dataset.position:null}));
  const logical=planBoardPlacements(registry.model,logicalRequests,{push,swap,allowGroundConsumables,
    allowedCell:(id,cell)=>allowedCell(entities.get(id),registry.geometry.byPosition.get(cell))});
  if(!logical.valid) return logical;
  return {valid:true,grid,moves:getPlacementViews(registry,logical,entities),pushed:logical.pushed,
    allowGroundConsumables,logical};
}

export function getBoardSnapshot(grid=document.getElementById('hexGrid')) {
  const registry=boardOccupancy(grid);
  return registry?snapshotBoardState(registry.model):null;
}

export function groupedHexDistance(first,second) {
  const members=hex=>{const box=getFootprintOccupant(hex);const entity=box&&entites.find(e=>String(e.id)===box.id.replace('Box_Entite_',''));return entity?entityFootprint(entity):[hex];};
  return footprintDistance(members(first),members(second));
}

export function footprintDistance(first,second) {
  let best=Infinity;
  for(const a of first) for(const b of second) {
    const c1=readHexCoordinates(a),c2=readHexCoordinates(b);
    best=Math.min(best,axialDistance(offsetToAxial(c1.row,c1.col),offsetToAxial(c2.row,c2.col)));
  }
  return best;
}

export function hexDistance(first, second) {
  const a=readHexCoordinates(first),b=readHexCoordinates(second);
  if(![a.row,a.col,b.row,b.col].every(Number.isFinite)) return Infinity;
  return axialDistance(offsetToAxial(a.row,a.col),offsetToAxial(b.row,b.col));
}

export { occupancyRegistries, boxFor, removeOccupant, boardOccupancy };
