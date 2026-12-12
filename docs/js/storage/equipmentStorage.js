// Equipped item transactions and their synchronous change notification.
import { loadEquippedItems, saveToLocalStorage, loadFromLocalStorage } from './valueStorage.js';

function notifyEquippedItemsUpdated(action, detail = {}) {
    if (typeof window === 'undefined') return;

    const eventDetail = {
        action,
        ...detail,
    };

    window.dispatchEvent(new CustomEvent('equippedItemsUpdated', {
        detail: eventDetail,
    }));

    window.dispatchEvent(new CustomEvent('inventoryItemsUpdated', {
        detail: {
            source: 'equipped-items',
            ...eventDetail,
        },
    }));
}

function getIngameItems() {
    const raw = loadFromLocalStorage('IngameItems', []);
    if (Array.isArray(raw)) return raw;
    if (Array.isArray(raw?.items)) return raw.items;
    return [];
}

export function addToEquippedItemsStorage(equippedId, fullEquippedItem) {
    if (!equippedId || !fullEquippedItem) return;

    const baseItemId = fullEquippedItem.itemId;
    if (typeof baseItemId !== 'string') {
        console.error('❌ itemId manquant pour l’objet équipé :', fullEquippedItem);
        return;
    }

    if (typeof equippedId !== 'string' || !equippedId.startsWith('e')) {
        console.error('❌ equippedId invalide pour l’objet équipé :', equippedId);
        return;
    }

    const equippedItem = {
        ...fullEquippedItem,
        itemId: baseItemId,
        equippedId
    };

    let equippedItems = loadEquippedItems();

    equippedItems = equippedItems.filter(
        item => item.equippedId !== equippedId
    );

    equippedItems.push(equippedItem);
    saveToLocalStorage('equippedItems', equippedItems);

    const playerSave = loadFromLocalStorage('PlayerSave', {});
    playerSave.Playerinventory = Array.isArray(playerSave.Playerinventory)
        ? playerSave.Playerinventory
        : [];

    playerSave.equippedItems = equippedItems;
    playerSave.Playerinventory = playerSave.Playerinventory.filter(
        item => {
            const id = typeof item === 'string' ? item : item?.itemId;
            return id !== baseItemId;
        }
    );

    saveToLocalStorage('PlayerSave', playerSave);

    const itemData = loadFromLocalStorage('IngameItemsData', {
        ItemsIDs: [],
        Playerinventory: [],
        equippedItems: [],
        items: []
    });

    itemData.equippedItems = equippedItems;
    itemData.Playerinventory = (
        Array.isArray(itemData.Playerinventory)
            ? itemData.Playerinventory
            : []
    ).filter(entry => {
        const id = typeof entry === 'string' ? entry : entry?.itemId;
        return id !== baseItemId;
    });

    saveToLocalStorage('IngameItemsData', itemData);
    notifyEquippedItemsUpdated('equip', {
        itemId: baseItemId,
        equippedId,
        equippedTo: equippedItem.equippedTo,
        slot: equippedItem.slot,
    });
}

export function removeFromEquippedItemsStorage(equippedId) {
    if (!equippedId || typeof equippedId !== 'string' || !equippedId.startsWith('e')) {
        console.error(
            '❌ equippedId invalide ou non défini :',
            equippedId
        );

        return null;
    }

    console.group(
        `🧹 Retrait de equippedItems : ${equippedId}`
    );

    const equippedItems = loadEquippedItems();

    /*
     * Recherche par equippedId et non par itemId.
     */
    const index = equippedItems.findIndex(item =>
        item?.equippedId === equippedId
    );

    if (index === -1) {
        console.warn(
            `⚠️ Aucun objet équipé avec equippedId ` +
            `${equippedId}.`
        );

        console.groupEnd();
        return null;
    }

    const removedItem = equippedItems[index];
    equippedItems.splice(index, 1);

    const baseItemId = removedItem.itemId;

    /*
     * Nettoyage des propriétés propres à l'équipement.
     */
    const inventoryItem = {
        ...removedItem,
        itemId: baseItemId
    };

    delete inventoryItem.equippedId;
    delete inventoryItem.equippedTo;
    delete inventoryItem.slot;
    delete inventoryItem.equippedAt;

    // Equipping removes the inventory registry entry; returning the item must restore it too.
    const registeredItems = getIngameItems().filter(item => item.itemId !== baseItemId);
    registeredItems.push(inventoryItem);
    saveToLocalStorage('IngameItems', registeredItems);

    /*
     * PlayerSave est la source principale de l'inventaire.
     */
    const playerSave = loadFromLocalStorage(
        'PlayerSave',
        {
            Playerinventory: [],
            equippedItems: [],
            items: []
        }
    );

    playerSave.Playerinventory = Array.isArray(
        playerSave.Playerinventory
    )
        ? playerSave.Playerinventory
        : [];

    /*
     * Suppression des doublons avant réinsertion.
     */
    playerSave.Playerinventory =
        playerSave.Playerinventory.filter(entry => {
            const id = typeof entry === 'string'
                ? entry
                : entry?.itemId;

            return id !== baseItemId;
        });

    playerSave.Playerinventory.push(inventoryItem);
    playerSave.equippedItems = equippedItems;

    saveToLocalStorage('PlayerSave', playerSave);
    saveToLocalStorage('equippedItems', equippedItems);

    /*
     * Synchronisation IngameItemsData.
     */
    const itemData = loadFromLocalStorage(
        'IngameItemsData',
        {
            ItemsIDs: [],
            Playerinventory: [],
            equippedItems: [],
            items: []
        }
    );

    itemData.Playerinventory = Array.isArray(
        itemData.Playerinventory
    )
        ? itemData.Playerinventory
        : [];

    itemData.Playerinventory =
        itemData.Playerinventory.filter(entry => {
            const id = typeof entry === 'string'
                ? entry
                : entry?.itemId;

            return id !== baseItemId;
        });

    /*
     * Ton code utilise actuellement des IDs dans
     * IngameItemsData.Playerinventory.
     */
    itemData.Playerinventory.push(baseItemId);
    itemData.equippedItems = equippedItems;

    itemData.items = Array.isArray(itemData.items)
        ? itemData.items
        : [];

    const existingItemIndex = itemData.items.findIndex(
        item => item?.itemId === baseItemId
    );

    if (existingItemIndex === -1) {
        itemData.items.push(inventoryItem);
    } else {
        itemData.items[existingItemIndex] = inventoryItem;
    }

    if (!Array.isArray(itemData.ItemsIDs)) {
        itemData.ItemsIDs = [];
    }

    if (!itemData.ItemsIDs.includes(baseItemId)) {
        itemData.ItemsIDs.push(baseItemId);
    }

    saveToLocalStorage('IngameItemsData', itemData);

    console.log(
        `✅ ${equippedId} déséquipé et ` +
        `${baseItemId} replacé dans l'inventaire.`
    );

    console.groupEnd();
    notifyEquippedItemsUpdated('unequip', {
        itemId: baseItemId,
        equippedId,
        equippedTo: removedItem.equippedTo,
        slot: removedItem.slot,
    });

    return baseItemId;
}

export { getIngameItems };
