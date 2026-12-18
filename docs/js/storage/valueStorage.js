// Storage values, normalized equipped items and bounded combat JSON snapshots. No UI or game lifecycle.
import { gameStorage as localStorage } from './sessionStorage.js';
import { serializeChangedJSONFields } from './jsonFields.js';
import { isRevision } from './armyStorage.js';

export function normalizeEquippedItems(rawEquippedItems = loadFromLocalStorage('equippedItems', [])) {
    if (!Array.isArray(rawEquippedItems)) return [];

    const byEquippedId = new Map();

    for (const rawItem of rawEquippedItems) {
        if (!rawItem || typeof rawItem !== 'object') continue;

        const { itemId, equippedId } = rawItem;
        if (typeof itemId !== 'string') continue;
        if (typeof equippedId !== 'string' || !equippedId.startsWith('e')) continue;

        byEquippedId.set(equippedId, {
            ...rawItem,
            itemId,
            equippedId,
        });
    }

    return [...byEquippedId.values()];
}

function mergeEquippedItemSources(...sources) {
    const byEquippedId = new Map();

    for (const source of sources) {
        normalizeEquippedItems(source).forEach(item => {
            byEquippedId.set(item.equippedId, item);
        });
    }

    return [...byEquippedId.values()];
}

function equippedItemsStorageSignature(rawEquippedItems) {
    return JSON.stringify(normalizeEquippedItems(rawEquippedItems));
}

function shouldSyncEquippedBucket(bucket) {
    return Boolean(
        bucket &&
        typeof bucket === 'object' &&
        !Array.isArray(bucket) &&
        (
            Array.isArray(bucket.equippedItems) ||
            Array.isArray(bucket.Playerinventory) ||
            Array.isArray(bucket.items)
        )
    );
}

export function loadEquippedItems() {
    const rawEquippedItems = loadFromLocalStorage('equippedItems', []);
    const playerSave = loadFromLocalStorage('PlayerSave', {});
    const ingameItemsData = loadFromLocalStorage('IngameItemsData', {});
    const equippedItems = mergeEquippedItemSources(
        rawEquippedItems,
        playerSave?.equippedItems,
        ingameItemsData?.equippedItems
    );
    const signature = JSON.stringify(equippedItems);

    if (!Array.isArray(rawEquippedItems) || equippedItemsStorageSignature(rawEquippedItems) !== signature) {
        saveToLocalStorage('equippedItems', equippedItems);
    }

    if (shouldSyncEquippedBucket(playerSave) && equippedItemsStorageSignature(playerSave.equippedItems) !== signature) {
        playerSave.equippedItems = equippedItems;
        saveToLocalStorage('PlayerSave', playerSave);
    }

    if (shouldSyncEquippedBucket(ingameItemsData) && equippedItemsStorageSignature(ingameItemsData.equippedItems) !== signature) {
        ingameItemsData.equippedItems = equippedItems;
        saveToLocalStorage('IngameItemsData', ingameItemsData);
    }

    return equippedItems;
}

export function getEquippedItemsById(rawEquippedItems = loadEquippedItems()) {
    return normalizeEquippedItems(rawEquippedItems).reduce((acc, item) => {
        if (item?.equippedId) acc[item.equippedId] = item;
        return acc;
    }, {});
}

export function getEquippedItemById(equippedId, rawEquippedItems = loadEquippedItems()) {
    if (!equippedId || typeof equippedId !== 'string') return null;
    if (!equippedId.startsWith('e')) return null;

    return getEquippedItemsById(rawEquippedItems)[equippedId] || null;
}

export var localStorageEnabled = true;

export function saveUpgradedEntity(entite) {
    const selectedArmy = loadFromLocalStorage('selectedArmyA', []);
    const index = selectedArmy.findIndex(e => String(e?.id) === String(entite?.id));

    if (index !== -1) {
        selectedArmy[index] = entite;
    } else {
        selectedArmy.push(entite);
    }

    saveToLocalStorage('selectedArmyA', selectedArmy);
    if (typeof window !== 'undefined') {
        window.selectedArmyA = selectedArmy;
        window.dispatchEvent(new CustomEvent('selectedArmyAUpdated', {
            detail: {
                source: 'saveUpgradedEntity',
                entityId: entite?.id,
                entite,
            },
        }));
    }

    // 🧾 Affichage console de l'entité sauvegardée
    console.log(`✅ Entité sauvegardée :`, {
        id: entite.id,
        name: entite.name,
		stats:entite.stats,
		leveledstats:entite.modifierStats.durable.statLeveled,
        preview: entite.modifierStats.preview,
    });
}

export function purgeStatPreview(entite) {
  const enrichedArmyA = loadFromLocalStorage('selectedArmyA', []);

  // 🧹 Si aucun argument, on purge toutes les entités
  if (!entite) {
    console.log(`🧹 [purgeStatPreview] Aucune entité spécifiée → purge de toutes les entités de l’armée A`);
    enrichedArmyA.forEach(e => {
      if (e?.modifierStats?.preview) {
        delete e.modifierStats.preview;
        console.log(`🧹 [purgeStatPreview] Preview supprimée pour ${e.name || e.id}`);
      }
    });
    saveToLocalStorage('selectedArmyA', enrichedArmyA);
    console.log(`💾 [purgeStatPreview] Toutes les entités de l’armée A ont été mises à jour`);
    return;
  }

  // 🔎 Si on reçoit seulement un ID, on récupère l'entité complète
  if (typeof entite === 'string' || typeof entite === 'number') {
    const foundEntite = enrichedArmyA.find(e => Number(e.id) === Number(entite));
    if (!foundEntite) {
      console.warn(`⚠️ [purgeStatPreview] Aucune entité trouvée avec l'ID ${entite}`);
      return;
    }
    entite = foundEntite;
  }

  // 🧱 Sécurité : si aucune preview, on quitte
  if (!entite?.modifierStats?.preview) return;

  // 🧹 Suppression de la preview
  delete entite.modifierStats.preview;
  console.log(`🧹 [purgeStatPreview] Preview supprimée pour ${entite.name || entite.id}`);

  // 💾 Sauvegarde mise à jour
  saveUpgradedEntity(entite);
  console.log(`💾 [purgeStatPreview] Entité mise à jour dans le localStorage`);
}

function filterSavedValue(field, data) {
    if (field !== 'battleBoosts' || !data || typeof data !== 'object') return data;
    // Nature stacks live only in the current battle, never in a saved army.
    return Object.fromEntries(Object.entries(data).map(([stat, boosts]) => [
        stat, Array.isArray(boosts) ? boosts.filter(boost => !boost?.attackNatureTemporary) : boosts,
    ]));
}

export function saveToLocalStorage(key, value) {
    if (localStorageEnabled !== false) {
        // console.log(`Enregistrement dans le localStorage de ${key}:`, value);
        const storedValue = key === 'armyAConfig' ? validateArmyConfig(value) : value;
        const serialized = JSON.stringify(storedValue, filterSavedValue);
        // Compare against the actual storage, not a cache: every changed state is written now.
        if (localStorage.getItem(key) !== String(serialized)) localStorage.setItem(key, serialized);
    } else {
        console.log(`localStorage désactivé - enregistrement de ${key} ignoré.`);
    }
}

var combatArmySnapshots;

export function loadCombatArmyForUpdate(key, fallback = null) {
    if (key !== 'selectedArmyA' && key !== 'ArmyB') return loadFromLocalStorage(key, fallback);
    const snapshots = combatArmySnapshots ??= new Map();
    const raw = localStorage.getItem(key, true);
    if (!raw) { snapshots.delete(key); return fallback; }
    const cached = snapshots.get(key);
    if (cached?.raw === raw) return cached.value;
    snapshots.delete(key);
    const value = JSON.parse(isRevision(raw) ? localStorage.getItem(key) : raw);
    const arrays = key === 'selectedArmyA' ? [value]
        : value?.armies && typeof value.armies === 'object'
            ? Object.values(value.armies).map(army => army?.entities) : [null];
    // Unusual records retain the ordinary loader/writer and its error behavior.
    if (arrays.every(army => Array.isArray(army)
        && army.every(entity => entity && typeof entity === 'object' && !Array.isArray(entity)))) {
        const records = arrays.flatMap(array => array.map((entity, index) => ({ array, index, entity, text: null })));
        records.forEach((record, position) => { record.position = position; });
        snapshots.set(key, { raw, value, records, parts: null });
    }
    return value;
}

export function saveCombatArmyUpdate(key, value, changedEntities, changedFields = null) {
    const snapshots = combatArmySnapshots;
    const snapshot = snapshots?.get(key);
    try {
        if (localStorageEnabled === false || !snapshot || snapshot.value !== value
            || localStorage.getItem(key, true) !== snapshot.raw) {
            snapshots?.delete(key);
            return saveToLocalStorage(key, value);
        }
        const changed = new Set(changedEntities);
        const records = snapshot.records.filter(record => changed.has(record.entity));
        if (records.length !== changed.size) {
            snapshots.delete(key);
            return saveToLocalStorage(key, value);
        }
        const firstWrite = !snapshot.parts;
        if (firstWrite) {
            // Build the surrounding JSON once, preserving all metadata/key order.
            // Check canonical JSON so escaped input strings cannot collide with a token.
            const canonical = JSON.stringify(value);
            let prefix = '~combat-entity~';
            while (canonical.includes(prefix)) prefix += '~';
            const tokens = new Map(snapshot.records.map((record, index) => [record.entity, `${prefix}${index}~`]));
            const template = JSON.stringify(value, (field, data) => tokens.has(data) ? tokens.get(data) : filterSavedValue(field, data));
            snapshot.parts = template.split(new RegExp(`"${prefix}(\\d+)~"`, 'g'))
                .map((part, index) => index % 2 ? snapshot.records[Number(part)] : part);
        }
        const dirty = firstWrite ? snapshot.records : records;
        // Serialize only changed entities. Normalize those private copies to the
        // exact JSON representation (undefined, NaN, key order, temporary boosts).
        const prepared = dirty.map(record => {
            const partial = !firstWrite && serializeChangedJSONFields(record, changedFields, filterSavedValue);
            if (partial) return partial;
            const text = JSON.stringify(record.entity, filterSavedValue);
            return { record, text, normalized: JSON.parse(text), fields: null };
        });
        // The live storage value was checked against snapshot.raw on entry.
        // A warmed template has fixed separators and one complete JSON token
        // per entity. Compare only the rewritten tokens before joining the army.
        if (firstWrite || prepared.some(({ record, text }) => record.text !== text)) {
            for (const { record, text } of prepared) record.text = text;
            if (isRevision(snapshot.raw) && !firstWrite) {
                snapshot.raw = localStorage.setItem(key, null, { records: prepared, fields: changedFields });
            } else {
                const serialized = snapshot.parts.map(part => typeof part === 'string' ? part : part.text).join('');
                if (!firstWrite || serialized !== snapshot.raw) snapshot.raw = localStorage.setItem(key, serialized);
            }
        }
        // Normalize even a no-op (e.g. undefined becoming an absent property).
        for (const { record, normalized, fields } of prepared) {
            record.entity = normalized;
            record.array[record.index] = normalized;
            record.fields = fields;
        }
    } catch (error) {
        // A failed serialization/quota write must never leave a mutated cache
        // looking like the unchanged persistent state on the next call.
        snapshots?.delete(key);
        throw error;
    }
}

export function loadFromLocalStorage(key, defaultValue = null) {
    // if (localStorageEnabled) {
        const savedValue = localStorage.getItem(key);
        if (savedValue) {
            if (key === 'armyAConfig') {
                try {
                    return validateArmyConfig(JSON.parse(savedValue));
                } catch (error) {
                    // A bad startup config must not abort all modules or erase a saved army.
                    console.warn('armyAConfig invalide : configuration ignorée pour ce chargement, données conservées.', error);
                    return validateArmyConfig(defaultValue ?? EMPTY_ARMY_CONFIG);
                }
            }

            return JSON.parse(savedValue);
        } else {
            // console.log(`Aucune donnée trouvée pour ${key} dans le localStorage, utilisation de la valeur par défaut:`, defaultValue);
            return defaultValue;
        }

}

const EMPTY_ARMY_CONFIG = Object.freeze({
    lordId: null,
    lordNickname: null,
    unitIds: [],
    unitNicknames: {},
    experience: 0
});

function validateArmyConfig(config) {
    if (!config || typeof config !== 'object') {
        throw new TypeError('armyAConfig doit être un objet.');
    }
    if (config.lordId !== null && !Number.isInteger(config.lordId)) {
        throw new TypeError('armyAConfig.lordId doit être null ou un entier.');
    }
    if (!Array.isArray(config.unitIds) || !config.unitIds.every(Number.isInteger)) {
        throw new TypeError('armyAConfig.unitIds doit être un tableau d’identifiants entiers.');
    }
    if (config.unitNicknames != null && (
        typeof config.unitNicknames !== 'object' ||
        Array.isArray(config.unitNicknames)
    )) {
        throw new TypeError('armyAConfig.unitNicknames doit être un objet.');
    }

    return {
        lordId: config.lordId,
        lordNickname: typeof config.lordNickname === 'string' ? config.lordNickname : null,
        unitIds: [...config.unitIds],
        unitNicknames: { ...(config.unitNicknames || {}) },
        experience: Math.max(0, Number(config.experience) || 0)
    };
}

export { EMPTY_ARMY_CONFIG };
