import { loadFromLocalStorage, normalizeEquippedItems } from '../storage/valueStorage.js';
import { gameStorage } from '../storage/sessionStorage.js';
import { entites } from '../entities/battleRoster.js';
import { attackDetails } from '../data/attackList.js';
import { calculateEntityPower } from '../combat/statCalculations.js';
import { POWER_BAREME } from '../data/powerBareme.js';
import {
  evaluateItemPower, evaluateEncounterPower, readOwnedPowerAttacks, isPowerCalculationAllowed,
  getPowerBreakdownLines,
} from './proc-bareme.js';

// Read-only snapshot of generated instances still present in the current game.
// Catalog templates are not generated instances; destroyed/deleted data is not invented.
export function createSessionPowerReport() {
  if (!isPowerCalculationAllowed()) throw new Error('Export Power disponible hors combat.');
  const keys = ['selectedArmyA', 'ArmyB', 'IngameItems', 'equippedItems', 'PlayerSave',
    'ChestLoot', 'EntityLoot', 'PersistentCorpseLootSources'];
  const sources = Object.fromEntries(keys.map(key => [key, loadFromLocalStorage(key, null)]));
  const equipment = normalizeEquippedItems([
    ...(sources.PlayerSave?.equippedItems || []), ...(sources.equippedItems || []),
  ]);
  const entities = new Map(), items = new Map();
  const register = (map, id, value, path, live) => {
    const previous = map.get(id);
    if (previous) { previous.locations.push(path); if (live) previous.value = value; }
    else map.set(id, { value, locations: [path] });
  };
  const visited = new WeakSet();
  const inspect = (value, path, live = false) => {
    if (!value || typeof value !== 'object' || visited.has(value)) return;
    visited.add(value);
    if ((value.baseStats || value.stats) && value.id != null) {
      register(entities, String(value.id), value, path, live);
      return;
    }
    if (value.itemId || (value.equippedId && value.itemType)) {
      // The registry and equipment pool can refer to the same physical copy.
      register(items, String(value.itemId || value.equippedId), value, path, live || !!value.equippedId);
      return;
    }
    if (Array.isArray(value)) value.forEach((entry, i) => inspect(entry, `${path}[${i}]`, live));
    else Object.entries(value).forEach(([key, entry]) => inspect(entry, `${path}.${key}`, live));
  };
  Object.entries(sources).forEach(([path, value]) => inspect(value, path));
  inspect(window.selectedArmyA, 'selectionA', true);
  inspect(window.selectedArmyB, 'selectionB', true);
  inspect(entites, 'plateau', true);
  const entityRows = [...entities.values()].map(({ value: entity, locations }) => {
    const power = calculateEntityPower(entity, { equipment });
    const pricedAttacks = power.details.filter(row => row.stat === 'ownedAttack');
    const attacks = readOwnedPowerAttacks(entity, attackDetails).map((attack, index) => ({
      id: attack.entityAttackId || attack.attackKey || attack.functionName,
      definition: attack, power: pricedAttacks[index].breakdown,
    }));
    return { id: entity.id, name: entity.nickname || entity.name, locations, power,
      sources: { baseStats: entity.baseStats || entity.stats, durable: entity.modifierStats?.durable,
        equipment: entity.stuff, archetype: entity.Archetype?.current, archetypeFrozen: entity.archetypeFrozen,
        essenceInventory: entity.attackEssenceInventory },
      attacks, calculation: getPowerBreakdownLines(power) };
  });
  const worn = new Map(entityRows.flatMap(entity => entity.power.details
    .filter(row => row.stat === 'equippedItem').map(row => [row.itemId, row.breakdown])));
  const itemRows = [...items.values()].map(({ value, locations }) => {
    const inventoryPower = evaluateItemPower(value);
    const equipped = worn.get(value.equippedId);
    return { id: value.itemId || value.equippedId, equippedId: value.equippedId, name: value.displayName,
      locations, definition: value, power: equipped ?? inventoryPower, ...(equipped ? { inventoryPower } : {}) };
  });
  const byId = new Map(entityRows.map(row => [String(row.id), row]));
  const armyRows = [];
  const addArmy = (id, list) => {
    if (!Array.isArray(list)) return;
    const seen = new Set();
    const entries = list.filter(entity => {
      const key = String(entity.id);
      if (seen.has(key) || !byId.has(key)) return false;
      seen.add(key); return true;
    }).map(entity => ({ entity, power: byId.get(String(entity.id)).power }));
    armyRows.push({ id, entityIds: [...seen], power: evaluateEncounterPower(entries) });
  };
  addArmy('ArmeeA', sources.selectedArmyA || []);
  Object.entries(sources.ArmyB?.armies || {}).forEach(([key, value]) => addArmy(key,
    Array.isArray(value) ? value : value?.entities || value?.entites || []));
  for (const side of ['A', 'B']) addArmy(`Plateau${side}`, entites.filter(entity => entity.side === side));
  return {
    format: 'power-partie-1', generatedAt: new Date().toISOString(), gameId: gameStorage.getItem('currentGameID'),
    bareme: structuredClone(POWER_BAREME),
    conventions: [
      'Les attaques utilisent les statistiques permanentes du porteur et les réserves maximales. Aucun calcul en combat.',
      'Équipements et attaques déjà inclus dans leurs entités : ne pas les additionner une seconde fois.',
      'Pour un équipement porté, power indique sa contribution directe et inventoryPower sa valeur en inventaire.',
      'Les armées peuvent partager des instances : aucun grand total entre armées.',
      'Instances encore conservées dans la partie ; les instances effacées ne sont pas reconstituées.',
      'Une essence montée est valorisée dans la définition de son attaque. Les essences libres n’ont pas encore de tarif autonome.',
    ],
    counts: { entities: entityRows.length, items: itemRows.length,
      attacks: entityRows.reduce((n, row) => n + row.attacks.length, 0), armies: armyRows.length },
    armies: armyRows, entities: entityRows, items: itemRows,
    unpriced: [...entityRows, ...itemRows].filter(row => row.power.incomplete)
      .map(row => ({ id: row.id, name: row.name, properties: row.power.fallbacks })),
  };
}
