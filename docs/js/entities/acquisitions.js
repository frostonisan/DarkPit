// Entity acquisition provenance and its persistent ordering counter.
import { loadFromLocalStorage, saveToLocalStorage } from '../storage/valueStorage.js';

export const ENTITY_ACQUISITION_COUNTER_KEY = 'entityAcquisitionCounter';

function normalizeEntityAcquisitionSource(source) {
  const normalized = String(source || 'unknown').trim().toLowerCase();
  return normalized || 'unknown';
}

function normalizeEntityAcquisitionReference(value) {
  return value == null || value === '' ? null : String(value);
}

function acquisitionOrder(value) {
  const order = Number.parseInt(value, 10);
  return Number.isInteger(order) && order > 0 ? order : 0;
}

function getStoredArmyAEntities() {
  const stored = loadFromLocalStorage('selectedArmyA', []);
  if (Array.isArray(stored)) return stored;
  return Array.isArray(stored?.entities) ? stored.entities : [];
}

function getHighestEntityAcquisitionOrder() {
  const gameData = loadFromLocalStorage('gameData', {});
  const storedCounter = acquisitionOrder(
    gameData?.[ENTITY_ACQUISITION_COUNTER_KEY]
  );
  const knownEntities = getStoredArmyAEntities();
  const highestEntityOrder = knownEntities.reduce(
    (highest, entity) => Math.max(
      highest,
      acquisitionOrder(entity?.acquisition?.order)
    ),
    0
  );
  return Math.max(storedCounter, highestEntityOrder);
}

function saveEntityAcquisitionCounter(order) {
  const normalizedOrder = acquisitionOrder(order);
  const gameData = loadFromLocalStorage('gameData', {});
  const currentOrder = acquisitionOrder(
    gameData?.[ENTITY_ACQUISITION_COUNTER_KEY]
  );
  if (currentOrder >= normalizedOrder) return currentOrder;

  saveToLocalStorage('gameData', {
    ...gameData,
    [ENTITY_ACQUISITION_COUNTER_KEY]: normalizedOrder
  });
  return normalizedOrder;
}

export function registerEntityAcquisition(entity, {
  source = 'unknown',
  sourceId = null,
  eventId = null,
  acquiredAt = null
} = {}) {
  if (!entity || typeof entity !== 'object') return null;

  const previous = entity.acquisition && typeof entity.acquisition === 'object'
    ? entity.acquisition
    : null;
  const previousOrder = acquisitionOrder(previous?.order);
  const order = previousOrder || (getHighestEntityAcquisitionOrder() + 1);

  entity.acquisition = {
    ...(previous || {}),
    order,
    gameDay: previous?.gameDay ?? Math.max(1, Number(loadFromLocalStorage('gameDay', 1)) || 1),
    acquiredAt: typeof previous?.acquiredAt === 'string' && previous.acquiredAt
      ? previous.acquiredAt
      : typeof acquiredAt === 'string' && acquiredAt
        ? acquiredAt
        : new Date().toISOString(),
    source: normalizeEntityAcquisitionSource(previous?.source || source),
    sourceId: normalizeEntityAcquisitionReference(
      previous?.sourceId ?? sourceId
    ),
    eventId: normalizeEntityAcquisitionReference(
      previous?.eventId ?? eventId
    )
  };

  saveEntityAcquisitionCounter(order);
  return entity;
}

export function migrateEntityAcquisitions(entities, {
  source = 'legacy',
  acquiredAt = new Date().toISOString()
} = {}) {
  if (!Array.isArray(entities)) return 0;
  let changed = 0;

  entities.forEach((entity) => {
    const before = JSON.stringify(entity?.acquisition ?? null);
    registerEntityAcquisition(entity, { source, acquiredAt });
    if (JSON.stringify(entity?.acquisition ?? null) !== before) changed += 1;
  });

  return changed;
}
