// Search aliases for existing catalogue and instance identifiers. No generated IDs.
const IDENTIFIER_FIELDS = [
  'id', 'serial', 'itemId', 'equippedId', 'attackId', 'entityAttackId',
  'summonId', 'effectId', 'sourceId', 'sourceSerial', 'sourceEntityId',
];

export function getCatalogSearchIdentifiers(record) {
  const identifiers = new Set();
  for (const field of IDENTIFIER_FIELDS) {
    const value = record?.[field];
    if (typeof value !== 'string' && typeof value !== 'number') continue;
    const identifier = String(value).trim().toLowerCase();
    if (!identifier) continue;
    identifiers.add(identifier);
    const prefixed = identifier.match(/^[a-z]+(\d+)$/);
    if (prefixed) identifiers.add(prefixed[1]);
  }
  return [...identifiers];
}

export function isCatalogIdentifierQuery(query) {
  return /^(?:[a-z]+)?\d+$/.test(query);
}
