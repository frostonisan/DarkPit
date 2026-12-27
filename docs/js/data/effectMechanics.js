// Shared effect semantics. Scoring reads these descriptors without loading effect execution.
export const EFFECT_MECHANICS = {
  armorGrant: { name: 'armorGrant', tacticalConsequence: ['direct', 'renforcement', 'proportionnel'], tacticalScope: 'attack' },
  immobilisation: { name: 'immobilisation', tacticalConsequence: ['temporaire', 'deplacement_entite'], tacticalScope: 'attack' },
  gigantisme: { name: 'gigantisme', tacticalConsequence: ['temporaire', 'deplacement_entite'], tacticalScope: 'attack' },
  statModifier: { name: 'statModifier', tacticalConsequence: ['temporaire'], tacticalScope: 'attack' },
  stun: { name: 'stun', tacticalConsequence: ['temporaire', 'blocage_total'], tacticalScope: 'attack' },
  silence: { name: 'silence', tacticalConsequence: ['temporaire', 'blocage_total'], tacticalScope: 'attack' },
  bafouillage: { name: 'bafouillage', tacticalConsequence: ['temporaire'], tacticalScope: 'attack' },
  interruption: { name: 'interruption', tacticalConsequence: ['direct'], tacticalScope: 'attack' },
  lourdeur: { name: 'lourdeur', tacticalConsequence: ['temporaire', 'affaiblissement', 'proportionnel'], tacticalScope: 'attack' },
  grab: { name: 'grab', tacticalConsequence: ['direct', 'deplacement_entite'], tacticalScope: 'attack' },
  exaust: { name: 'exaust', tacticalConsequence: ['direct'], tacticalScope: 'attack' },
  dephasage: { name: 'dephasage', tacticalConsequence: ['direct'], tacticalScope: 'attack' },
  corruptionPrismatique: { name: 'corruptionPrismatique', tacticalConsequence: ['temporaire'], tacticalScope: 'attack' },
  poison: { name: 'poison', tacticalConsequence: ['periodique', 'temporaire', 'degats', 'fixe', 'proportionnel'], tacticalScope: 'damage' },
  brulure: { name: 'brulure', tacticalConsequence: ['periodique', 'temporaire', 'degats', 'fixe'], tacticalScope: 'damage' },
  heal: { name: 'heal', tacticalConsequence: ['soin', 'proportionnel'], tacticalScope: 'healing' },
  rez: { name: 'rez', tacticalConsequence: ['resurrection', 'fixe'] },
  lifesteal: { name: 'lifesteal', tacticalConsequence: ['soin', 'proportionnel'], tacticalScope: 'healing' },
  summonProfanation: { name: 'summonProfanation', tacticalConsequence: [], tacticalEffects: [
    { id: 'corpse-removal', target: 'enemy-corpse', tacticalScope: 'summon', quantity: 1,
      tacticalConsequence: ['suppression', 'prolongee', 'fixe'] },
    { id: 'allied-reinforcement', target: 'summoned-ally', tacticalScope: 'summon', quantity: 1,
      tacticalConsequence: ['generation_entite', 'prolongee', 'fixe', 'proportionnel'] },
] },
  summonJarret: { name: 'summonJarret', tacticalConsequence: ['generation_objet', 'differe', 'temporaire', 'fixe', 'proportionnel'], tacticalScope: 'healing' }
};

export function getAttackEffectMechanics(name, { self = false } = {}) {
  if (self) return name === 'lifesteal' ? EFFECT_MECHANICS.lifesteal : null;
  if (/^(bonus|malus)-/.test(name)) return EFFECT_MECHANICS.statModifier;
  if (name === 'lifesteal' || name === 'statModifier') return null;
  if (['lenteur','folie','insolence','confusion','charme','effroi','sommeil'].includes(name)) return EFFECT_MECHANICS.bafouillage;
  return Object.hasOwn(EFFECT_MECHANICS, name) ? EFFECT_MECHANICS[name] : null;
}

// Keep handler metadata and scoring on the same mutable configuration.
export function bindEffectMechanics(handler, name) {
  const metadata = EFFECT_MECHANICS[name];
  for (const key of ['tacticalConsequence','tacticalEffects','tacticalScope','tacticalMechanics']) {
    Object.defineProperty(handler, key, { configurable: true, enumerable: true,
      get: () => metadata[key], set: value => { metadata[key] = value; } });
  }
}
