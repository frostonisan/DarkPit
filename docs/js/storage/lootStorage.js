// Chest and entity loot records, transactions and stage reward persistence.
import { getIngameItems } from './equipmentStorage.js';
import { saveToLocalStorage, loadFromLocalStorage } from './valueStorage.js';
import { generateUniqueID } from './identifiers.js';

const CHEST_STORAGE_TRACE_PREFIX = '[CHEST STORAGE]';

function storageTrace(level, message, payload = {}) {
    const method = console[level] ? level : 'log';
    console[method](`${CHEST_STORAGE_TRACE_PREFIX} ${message}`, payload);
}

function createStorageTraceId(chestId, action) {
    const randomPart = globalThis.crypto?.randomUUID?.().slice(0, 8)
        ?? Math.random().toString(36).slice(2, 10);
    return `${String(chestId || 'unknown')}::${action}::${Date.now()}::${randomPart}`;
}

function summarizeStoredChest(chest) {
    return {
        id: chest?.id ?? null,
        level: chest?.level ?? null,
        statut: chest?.statut ?? null,
        openedAt: chest?.openedAt ?? null,
        updatedAt: chest?.updatedAt ?? null,
        counts: {
            entities: Array.isArray(chest?.loot?.entities) ? chest.loot.entities.length : 0,
            stuff: Array.isArray(chest?.loot?.stuff) ? chest.loot.stuff.length : 0,
            consommables: Array.isArray(chest?.loot?.consommables) ? chest.loot.consommables.length : 0,
        },
        lootInstanceIds: ['entities', 'stuff', 'consommables'].flatMap(category =>
            (Array.isArray(chest?.loot?.[category]) ? chest.loot[category] : [])
                .map(entry => entry?.lootInstanceId ?? null)
                .filter(Boolean)
        ),
    };
}

export const CHESTS_STORAGE_KEY = 'ChestLoot';

export const ENTITY_LOOT_STORAGE_KEY = 'EntityLoot';

const STAGE_CHEST_STATUS = Object.freeze({
    LOCKED: 'locked',
    CLOSED: 'closed',
    OPENED: 'opened',
    PARTIALLY_LOOTED: 'partially-looted',
    DESTROYED: 'destroyed',
});

function countChestLoot(chest) {
    return ['entities', 'stuff', 'consommables'].reduce((total, category) =>
        total + (Array.isArray(chest?.loot?.[category]) ? chest.loot[category].length : 0), 0
    );
}

function deriveChestStatus(chest) {
    if (!chest) return STAGE_CHEST_STATUS.LOCKED;
    if (chest.statut === STAGE_CHEST_STATUS.LOCKED) return STAGE_CHEST_STATUS.LOCKED;
    if (chest.statut === STAGE_CHEST_STATUS.DESTROYED || countChestLoot(chest) === 0) {
        return STAGE_CHEST_STATUS.DESTROYED;
    }
    const collectedCount = (Array.isArray(chest.history) ? chest.history : [])
        .filter(event => event?.event === 'loot-collected').length;
    if (collectedCount > 0) return STAGE_CHEST_STATUS.PARTIALLY_LOOTED;
    if (chest.openedAt || chest.statut === STAGE_CHEST_STATUS.OPENED) return STAGE_CHEST_STATUS.OPENED;
    return STAGE_CHEST_STATUS.CLOSED;
}

function syncStageChestState(chest, providedStagesData = null) {
    if (!chest?.id || chest.level == null) return null;
    const stagesData = providedStagesData || loadFromLocalStorage('GameStages', { stages: [] });
    const stage = stagesData.stages.find(entry => String(entry.id) === String(chest.level));
    if (!stage) {
        storageTrace('warn', 'SYNCHRONISATION stage/coffre impossible : stage introuvable', {
            chestId: chest.id,
            stageId: chest.level,
        });
        return null;
    }

    const status = deriveChestStatus(chest);
    stage.chest = {
        id: String(chest.id),
        status,
        createdAt: chest.createdAt ?? null,
        openedAt: chest.openedAt ?? null,
        updatedAt: chest.updatedAt ?? null,
        destroyedAt: chest.destroyedAt ?? null,
        remainingLoot: countChestLoot(chest),
    };
    // Compatibilité temporaire avec les anciennes sauvegardes/modules.
    stage['chest-id-1'] = String(chest.id);
    saveToLocalStorage('GameStages', stagesData);
    storageTrace('log', 'SYNCHRONISATION stage/coffre', {
        stageId: stage.id,
        chest: cloneStorageValue(stage.chest),
    });
    return stage.chest;
}

function createPersistentUniqueId(prefix) {
    const randomPart = (globalThis.crypto?.randomUUID?.() || generateUniqueID?.() || Math.random().toString(36).slice(2));
    return `${prefix}-${Date.now()}-${String(randomPart).replace(/[^a-zA-Z0-9_-]/g, '')}`;
}

function cloneStorageValue(value) {
    return value == null ? value : JSON.parse(JSON.stringify(value));
}

function getArmyBEntitiesForStage(stage) {
    const armyBData = loadFromLocalStorage('ArmyB', { armies: {} });
    const armies = armyBData?.armies || {};
    const army = armies[stage.ArmyB_id] || armies[String(stage.id)] || armies[`ArmyB_${stage.id}`];
    if (Array.isArray(army)) return army;
    if (Array.isArray(army?.entities)) return army.entities;
    if (Array.isArray(army?.entites)) return army.entites;
    return [];
}

function isConsumableItem(item) {
    const type = String(item?.type || item?.category || item?.itemType || item?.serial || '').toLowerCase();
    return /consomm|consum|potion|food|scroll|elixir/.test(type);
}

function instantiateItemLoot(source, kind) {
    if (!source) return null;
    const instance = cloneStorageValue(source);
    instance.lootInstanceId = createPersistentUniqueId('li');
    instance.sourceId = source.id ?? source.itemId ?? source.serial ?? null;
    instance.lootType = kind;
    instance.collected = false;
    return instance;
}

function getChestTracePart(chestId) {
    const parts = String(chestId || '').split('-').filter(Boolean);
    const uuidPart = parts.find(part => /^[a-f0-9]{8}$/i.test(part) && /[a-f]/i.test(part))
        || parts.find(part => /^[a-f0-9]{8,}$/i.test(part) && /[a-f]/i.test(part));
    return (uuidPart || parts.at(-1) || Date.now().toString(36)).slice(0, 8);
}

function createEntityLootId(sourceEntity, chestId) {
    const sourceId = sourceEntity?.id ?? sourceEntity?.serial ?? 'unknown';
    return `el-${sourceId}-${getChestTracePart(chestId)}`;
}

function normalizeEntityLootInstance(sourceEntity, entityLootId, chestId, stageId) {
    const entity = cloneStorageValue(sourceEntity);
    entity.id = entityLootId;
    entity.entityLootId = entityLootId;
    entity.sourceEntityId = sourceEntity?.id ?? null;
    entity.sourceSerial = sourceEntity?.serial ?? null;
    entity.sourceChestId = chestId;
    entity.sourceStageId = String(stageId);
    entity.lootType = 'entity';
    entity.collected = false;
    entity.collectedAt = null;
    entity.createdAt = new Date().toISOString();
    entity.side = 'A';
    entity.isDEAD = false;
    entity.statut = Array.isArray(entity.statut)
        ? entity.statut.filter(status => status !== 'dead')
        : [];
    if (entity.stats?.HP && typeof entity.stats.HP === 'object') {
        entity.stats.HP.current = entity.stats.HP.max ?? entity.stats.HP.current;
    }
    return entity;
}

export function getEntityLootStorage() {
    const data = loadFromLocalStorage(ENTITY_LOOT_STORAGE_KEY, { entities: [] });
    return { entities: Array.isArray(data?.entities) ? data.entities : [] };
}

export function getEntityLoot(entityLootId) {
    return getEntityLootStorage().entities.find(entity => entity.entityLootId === entityLootId || entity.id === entityLootId) || null;
}

function createEntityLootReference(sourceEntity, chestId, stageId) {
    if (!sourceEntity) return null;
    const storage = getEntityLootStorage();
    let entityLootId = createEntityLootId(sourceEntity, chestId);
    let suffix = 1;
    while (storage.entities.some(entity => entity.entityLootId === entityLootId || entity.id === entityLootId)) {
        entityLootId = `${createEntityLootId(sourceEntity, chestId)}-${suffix++}`;
    }

    const entity = normalizeEntityLootInstance(sourceEntity, entityLootId, chestId, stageId);
    storage.entities.push(entity);
    saveToLocalStorage(ENTITY_LOOT_STORAGE_KEY, storage);

    return {
        entityLootId,
        sourceEntityId: sourceEntity?.id ?? null,
        sourceSerial: sourceEntity?.serial ?? null,
        lootInstanceId: entityLootId,
        lootType: 'entity',
    };
}

export function getChestStorage() {
    const data = loadFromLocalStorage(CHESTS_STORAGE_KEY, { chests: [] });
    return { chests: Array.isArray(data?.chests) ? data.chests : [] };
}

export function getStageChests(stageId, { includeDestroyed = false } = {}) {
    return getChestStorage().chests.filter(chest =>
        String(chest.level) === String(stageId) && (includeDestroyed || chest.statut !== 'destroyed')
    );
}

export function stageHasRewardChest(stage) {
    return stage?.reward === 'chest';
}

function normalizeStageChestStatus(status, fallback) {
    const normalized = String(status || '').trim().toLowerCase();
    if (normalized === 'lootable' || normalized === 'unlocked') return STAGE_CHEST_STATUS.CLOSED;
    if (Object.values(STAGE_CHEST_STATUS).includes(normalized)) return normalized;
    return fallback;
}

function normalizeStageChestSide(side) {
    const normalized = String(side || '').trim().toLowerCase();
    if (normalized === 'a' || normalized === 'sidea' || normalized === 'side-a') return 'A';
    if (normalized === 'b' || normalized === 'sideb' || normalized === 'side-b') return 'B';
    return 'neutral';
}

export function getOrCreateStageChest(stage, options = {}) {
    if (!stage?.id || !stageHasRewardChest(stage)) return null;

    const chestStorage = getChestStorage();
    const existing = chestStorage.chests.find(chest => String(chest.level) === String(stage.id));
    if (existing && options.forceNew !== true) {
        syncStageChestState(existing);
        return existing;
    }

    const createdAt = new Date().toISOString();
    const fallbackStatus = stage.victory ? STAGE_CHEST_STATUS.CLOSED : STAGE_CHEST_STATUS.LOCKED;
    const status = normalizeStageChestStatus(options.status ?? options.statut, fallbackStatus);
    const side = normalizeStageChestSide(options.side);
    const chest = {
        id: createPersistentUniqueId(`c-${stage.id}`),
        level: String(stage.id),
        statut: status,
        createdAt,
        unlockedAt: status === STAGE_CHEST_STATUS.LOCKED ? null : createdAt,
        openedAt: null,
        updatedAt: createdAt,
        destroyedAt: status === STAGE_CHEST_STATUS.DESTROYED ? createdAt : null,
        durabilityState: status === STAGE_CHEST_STATUS.DESTROYED ? STAGE_CHEST_STATUS.DESTROYED : 'normal',
        metadata: {
            side,
            source: options.source || null
        },
        loot: { entities: [], stuff: [], consommables: [] },
        history: [{
            at: createdAt,
            event: status === STAGE_CHEST_STATUS.LOCKED ? 'created-locked' : `created-${status}`,
            stageId: String(stage.id),
            side,
        }],
    };

    chestStorage.chests.push(chest);
    saveToLocalStorage(CHESTS_STORAGE_KEY, chestStorage);
    syncStageChestState(chest);
    return chest;
}

function populateStageVictoryChestLoot(chest, stage) {
    if (!chest || !stage) return chest;
    if (chest.lootGeneratedAt) return chest;
    if (countChestLoot(chest) > 0) return chest;

    const defeated = getArmyBEntitiesForStage(stage).filter(entity =>
        entity?.isDEAD === true || entity?.statut?.includes?.('dead') || entity?.stats?.HP?.current <= 0
    );
    const items = getIngameItems();
    const stuff = items.find(item => !isConsumableItem(item)) || null;
    const consumable = items.find(isConsumableItem) || null;
    const entityReference = defeated.length
        ? createEntityLootReference(defeated[0], chest.id, stage.id)
        : null;

    chest.loot = {
        entities: entityReference ? [entityReference] : [],
        stuff: stuff ? [instantiateItemLoot(stuff, 'stuff')] : [],
        consommables: consumable ? [instantiateItemLoot(consumable, 'consommable')] : [],
    };

    const allIds = ['entities', 'stuff', 'consommables'].flatMap(category =>
        chest.loot[category].map(entry => entry?.lootInstanceId).filter(Boolean)
    );
    if (new Set(allIds).size !== allIds.length) {
        throw new Error(`Collision lootInstanceId dans le coffre ${chest.id}`);
    }
    return chest;
}

export function createStageVictoryChest(stage) {
    const chest = getOrCreateStageChest(stage);
    if (!chest) return null;
    populateStageVictoryChestLoot(chest, stage);
    chest.statut = STAGE_CHEST_STATUS.CLOSED;
    chest.unlockedAt ||= new Date().toISOString();
    chest.updatedAt = new Date().toISOString();
    return chest;
}

export function registerStageVictory(stageId) {
    const stagesData = loadFromLocalStorage('GameStages', { stages: [] });
    const stage = stagesData.stages.find(entry => String(entry.id) === String(stageId));
    if (!stage) return { isNewVictory: false, stage: null, chest: null, reason: 'stage-not-found' };

    // La présence de victory est le verrou idempotent définitif.
    if (stage.victory) {
        const linkedChestId = stage.chest?.id ?? stage['chest-id-1'] ?? null;
        const chest = linkedChestId
            ? getChestStorage().chests.find(entry => String(entry.id) === String(linkedChestId)) || null
            : getStageChests(stage.id, { includeDestroyed: true })[0] || null;
        if (chest) syncStageChestState(chest, stagesData);
        return { isNewVictory: false, stage, chest, reason: 'already-won' };
    }

    const victoryAt = new Date().toISOString();
    stage.statut = 'finished';
    stage.victory = victoryAt;

    let chest = null;

    if (stageHasRewardChest(stage)) {
        chest = getOrCreateStageChest(stage);
        populateStageVictoryChestLoot(chest, stage);
        chest.statut = STAGE_CHEST_STATUS.CLOSED;
        chest.unlockedAt = victoryAt;
        chest.updatedAt = victoryAt;
        chest.history ||= [];
        chest.history.push({ at: victoryAt, event: 'unlocked-after-victory', stageId: String(stage.id) });

        const chestStorage = getChestStorage();
        const chestIndex = chestStorage.chests.findIndex(entry => String(entry.id) === String(chest.id));
        if (chestIndex !== -1) chestStorage.chests[chestIndex] = chest;
        saveToLocalStorage(CHESTS_STORAGE_KEY, chestStorage);

        stage['chest-id-1'] = chest.id;
        stage.chest = {
            id: String(chest.id),
            status: deriveChestStatus(chest),
            createdAt: chest.createdAt ?? null,
            openedAt: chest.openedAt ?? null,
            updatedAt: chest.updatedAt ?? null,
            destroyedAt: chest.destroyedAt ?? null,
            remainingLoot: countChestLoot(chest),
        };
    } else {
        // Un stage sans reward chest ne doit jamais créer ni annoncer de coffre.
        delete stage['chest-id-1'];
        delete stage.chest;
    }

    saveToLocalStorage('GameStages', stagesData);

    if (chest) {
        window.dispatchEvent(new CustomEvent('stageVictoryChestUnlocked', {
            detail: { stageId: String(stage.id), chest: cloneStorageValue(chest) },
        }));
    }

    window.dispatchEvent(new CustomEvent('stageVictoryRegistered', {
        detail: { stage: cloneStorageValue(stage) },
    }));
    return { isNewVictory: true, stage, chest, victoryAt };
}

export function openChest(chestId) {
    const traceId = createStorageTraceId(chestId, 'open-storage');
    try {
        const data = getChestStorage();
        const chest = data.chests.find(entry => String(entry.id) === String(chestId));
        storageTrace('log', `OUVERTURE stockage demandée | trace=${traceId}`, { traceId, chestId, found: Boolean(chest), chest: summarizeStoredChest(chest) });

        if (!chest) {
            storageTrace('warn', `OUVERTURE stockage refusée : coffre introuvable | trace=${traceId}`, { traceId, chestId });
            return null;
        }
        if (chest.statut === STAGE_CHEST_STATUS.LOCKED) {
            storageTrace('warn', `OUVERTURE stockage refusée : coffre verrouillé | trace=${traceId}`, { traceId, chestId });
            return null;
        }
        if (chest.statut === 'destroyed') {
            storageTrace('warn', `OUVERTURE stockage refusée : coffre vidé/détruit | trace=${traceId}`, { traceId, chestId, chest: summarizeStoredChest(chest) });
            return null;
        }

        const now = new Date().toISOString();
        chest.history ||= [];
        const firstOpening = chest.statut === STAGE_CHEST_STATUS.CLOSED || !chest.openedAt;

        if (firstOpening) {
            chest.statut = STAGE_CHEST_STATUS.OPENED;
            chest.openedAt ||= now;
            chest.updatedAt = now;
            chest.history.push({ at: now, event: 'opened', openingType: 'first' });
            saveToLocalStorage(CHESTS_STORAGE_KEY, data);
            syncStageChestState(chest);
            storageTrace('log', `PREMIERE OUVERTURE persistée | trace=${traceId}`, { traceId, chest: summarizeStoredChest(chest), loot: cloneStorageValue(chest.loot) });
        } else {
            chest.statut = deriveChestStatus(chest) === STAGE_CHEST_STATUS.PARTIALLY_LOOTED
                ? STAGE_CHEST_STATUS.PARTIALLY_LOOTED
                : STAGE_CHEST_STATUS.OPENED;
            chest.updatedAt = now;
            chest.history.push({ at: now, event: 'reopened', openingType: 'reopen' });
            saveToLocalStorage(CHESTS_STORAGE_KEY, data);
            syncStageChestState(chest);
            storageTrace('log', `REOUVERTURE persistée | trace=${traceId}`, { traceId, chest: summarizeStoredChest(chest), loot: cloneStorageValue(chest.loot) });
        }

        return cloneStorageValue(chest);
    } catch (error) {
        storageTrace('error', `EXCEPTION ouverture stockage | trace=${traceId}`, { traceId, chestId, error, stack: error?.stack });
        return null;
    }
}

function chestHasLoot(chest) {
    return ['entities', 'stuff', 'consommables'].some(key => Array.isArray(chest.loot?.[key]) && chest.loot[key].length > 0);
}

export function inspectChestLoot(chestId, lootInstanceId) {
    const traceId = createStorageTraceId(chestId, `inspect-${lootInstanceId}`);
    try {
        storageTrace('log', `INSPECTION loot demandée | trace=${traceId}`, { traceId, chestId, lootInstanceId });

    const data = getChestStorage();
    const chest = data.chests.find(entry => entry.id === chestId && entry.statut !== 'destroyed');
    if (!chest) return { success: false, reason: 'chest-not-found' };

    for (const category of ['entities', 'stuff', 'consommables']) {
        const list = Array.isArray(chest.loot?.[category]) ? chest.loot[category] : [];
        const index = list.findIndex(entry => entry?.lootInstanceId === lootInstanceId);
        if (index === -1) continue;

        const collected = list[index];
        if (category === 'entities') {
            const entity = getEntityLoot(collected.entityLootId);
            if (!entity) return { success: false, reason: 'entity-loot-not-found' };
            if (entity.collected === true) return { success: false, reason: 'entity-already-collected' };
        }

        return {
            success: true,
            chest,
            category,
            index,
            collected: cloneStorageValue(collected),
        };
    }

    const alreadyCollected = (chest.history || []).some(event =>
        event?.event === 'loot-collected' && event?.lootInstanceId === lootInstanceId
    );
    return { success: false, reason: alreadyCollected ? 'already-collected' : 'loot-not-found' };

    } catch (error) {
        storageTrace('error', `EXCEPTION inspection loot | trace=${traceId}`, { traceId, chestId, lootInstanceId, error, stack: error?.stack });
        return { success: false, reason: 'inspect-exception', error };
    }
}

export function collectChestLoot(chestId, lootInstanceId) {
    const traceId = createStorageTraceId(chestId, `collect-${lootInstanceId}`);
    try {
        storageTrace('group', `COLLECTE stockage demandée | trace=${traceId}`, { traceId, chestId, lootInstanceId });

    const inspected = inspectChestLoot(chestId, lootInstanceId);
    if (!inspected.success) return inspected;

    const data = getChestStorage();
    const chest = data.chests.find(entry => entry.id === chestId && entry.statut !== 'destroyed');
    if (!chest) return { success: false, reason: 'chest-not-found' };

    const list = Array.isArray(chest.loot?.[inspected.category])
        ? chest.loot[inspected.category]
        : [];
    const index = list.findIndex(entry => entry?.lootInstanceId === lootInstanceId);
    if (index === -1) return { success: false, reason: 'loot-not-found' };

    const [collected] = list.splice(index, 1);
    const now = new Date().toISOString();
    collected.collected = true;
    collected.collectedAt = now;

    if (inspected.category === 'entities') {
        const entityStorage = getEntityLootStorage();
        const entity = entityStorage.entities.find(entry =>
            entry.entityLootId === collected.entityLootId || entry.id === collected.entityLootId
        );
        if (!entity || entity.collected === true) {
            list.splice(index, 0, collected);
            return { success: false, reason: entity ? 'entity-already-collected' : 'entity-loot-not-found' };
        }
        entity.collected = true;
        entity.collectedAt = now;
        entity.currentOwner = 'player';
        saveToLocalStorage(ENTITY_LOOT_STORAGE_KEY, entityStorage);
    }

    chest.statut = chestHasLoot(chest)
        ? STAGE_CHEST_STATUS.PARTIALLY_LOOTED
        : STAGE_CHEST_STATUS.DESTROYED;
    chest.updatedAt = now;
    chest.destroyedAt = chest.statut === 'destroyed' ? now : null;
    chest.history ||= [];
    chest.history.push({
        at: now,
        event: 'loot-collected',
        lootInstanceId,
        category: inspected.category,
        itemId: collected.itemId ?? null,
        sourceId: collected.sourceId ?? null,
        entityLootId: collected.entityLootId ?? null,
        sourceEntityId: collected.sourceEntityId ?? null,
    });
    if (chest.statut === STAGE_CHEST_STATUS.DESTROYED) chest.history.push({ at: now, event: 'destroyed-empty' });
    saveToLocalStorage(CHESTS_STORAGE_KEY, data);
    syncStageChestState(chest);

    storageTrace('log', `COLLECTE stockage validée | trace=${traceId}`, { traceId, chestId, lootInstanceId, category: inspected.category, collected: cloneStorageValue(collected), chest: summarizeStoredChest(chest) });
    return {
        success: true,
        collected: cloneStorageValue(collected),
        category: inspected.category,
        originalIndex: index,
        chest: cloneStorageValue(chest),
    };

    } catch (error) {
        storageTrace('error', `EXCEPTION collecte stockage | trace=${traceId}`, { traceId, chestId, lootInstanceId, error, stack: error?.stack });
        return { success: false, reason: 'collect-exception', error };
    } finally {
        console.groupEnd?.();
    }
}

export function restoreCollectedChestLoot(chestId, transaction) {
    const traceId = createStorageTraceId(chestId, `rollback-${transaction?.collected?.lootInstanceId || 'unknown'}`);
    try {
        storageTrace('warn', `ROLLBACK stockage demandé | trace=${traceId}`, { traceId, chestId, transaction });

    if (!transaction?.success || !transaction?.collected || !transaction?.category) {
        return { success: false, reason: 'invalid-transaction' };
    }

    const data = getChestStorage();
    const chest = data.chests.find(entry => entry.id === chestId);
    if (!chest) return { success: false, reason: 'chest-not-found' };

    const category = transaction.category;
    chest.loot ||= {};
    chest.loot[category] = Array.isArray(chest.loot[category]) ? chest.loot[category] : [];

    const lootInstanceId = transaction.collected.lootInstanceId;
    if (!chest.loot[category].some(entry => entry?.lootInstanceId === lootInstanceId)) {
        const restored = cloneStorageValue(transaction.collected);
        restored.collected = false;
        delete restored.collectedAt;
        const index = Math.max(0, Math.min(Number(transaction.originalIndex) || 0, chest.loot[category].length));
        chest.loot[category].splice(index, 0, restored);
    }

    if (category === 'entities') {
        const entityStorage = getEntityLootStorage();
        const entity = entityStorage.entities.find(entry =>
            entry.entityLootId === transaction.collected.entityLootId ||
            entry.id === transaction.collected.entityLootId
        );
        if (entity) {
            entity.collected = false;
            entity.collectedAt = null;
            delete entity.currentOwner;
            saveToLocalStorage(ENTITY_LOOT_STORAGE_KEY, entityStorage);
        }
    }

    chest.statut = STAGE_CHEST_STATUS.OPENED;
    chest.destroyedAt = null;
    chest.updatedAt = new Date().toISOString();
    chest.history = (chest.history || []).filter(event => !(
        (event?.event === 'loot-collected' || event?.event === 'destroyed-empty') &&
        (event?.lootInstanceId === lootInstanceId || event?.event === 'destroyed-empty') &&
        event?.at === transaction.collected.collectedAt
    ));
    chest.history.push({
        at: chest.updatedAt,
        event: 'loot-collection-rollback',
        lootInstanceId,
        category,
    });
    chest.statut = deriveChestStatus(chest);
    saveToLocalStorage(CHESTS_STORAGE_KEY, data);
    syncStageChestState(chest);
    return { success: true, chest: cloneStorageValue(chest) };

    } catch (error) {
        storageTrace('error', `EXCEPTION rollback stockage | trace=${traceId}`, { traceId, chestId, transaction, error, stack: error?.stack });
        return { success: false, reason: 'rollback-exception', error };
    }
}
