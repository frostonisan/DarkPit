// The active battle roster and removed actors. Replaced only when a scene loads.

export let entites = [];

export const removedEntities = [];

export function replaceBattleRoster(entities) {
  entites = entities;
}
