// Artwork filenames are independent of the effect keys used by the combat engine.
const artworkNames = {
  bafouillage: 'statut-baffouillage', effroi: 'statut-effroie', gigantisme: 'statut-gigantism',
  dephasage: 'statuts-dephase', corruptionPrismatique: 'statuts-corruption-prismatic',
};
export const EFFECT_VISUALS = Object.fromEntries([
  ['poison', 'Poison', '#9be83c'], ['brulure', 'Brûlure', '#ffa735'],
  ['immobilisation', 'Immobilisation', '#86b9fa'], ['stun', 'Stun', '#ffdc63'],
  ['silence', 'Silence', '#78e8f5'], ['interruption', 'Interruption', '#ff5a72'],
  ['bafouillage', 'Bafouillage', '#d493ff'],
  ['lenteur', 'Lenteur', '#6ee6dd'], ['lourdeur', 'Lourdeur', '#f69d61'],
  ['folie', 'Folie', '#f575ec'], ['insolence', 'Insolence', '#ff8fa3'],
  ['confusion', 'Confusion', '#c391ff'], ['charme', 'Charme', '#ff79c9'],
  ['effroi', 'Effroi', '#c0efb1'], ['sommeil', 'Sommeil', '#91b7ff'],
  ['grab', 'Grab', '#eeb474'], ['rupture', 'Rupture', '#ff9863'],
  ['dissolution', 'Dissolution', '#b4ee43'],
  ['exaust', 'Exaust', '#efb45b'], ['dephasage', 'Déphasage', '#9595ff'],
  ['corruptionPrismatique', 'Corruption prismatique', '#ba82dd'],
  ['gigantisme', 'Gigantisme', '#cd7f32'],
].map(([key, label, color]) => [key, {
  key, label, color, src: `./media/assets/statuts/${artworkNames[key] || `statut-${key}`}.jpg`,
}]));

EFFECT_VISUALS.impactBurn = { ...EFFECT_VISUALS.brulure, key: 'impactBurn', label: 'Brûlure d’impact' };
EFFECT_VISUALS.magicalBurn = { ...EFFECT_VISUALS.brulure,
  key: 'magicalBurn', label: 'Brûlure magique', nature: 'magicalDamage',
  color: 'var(--stat-color)', iconClass: 'magical-burn-icon',
};

// Support variants share the original artwork and preload paths.
for (const [key, source, label, iconClass] of [
  ['consolidation', 'rupture', 'Anti-rupture', 'support-anti-rupture'],
  ['cohesion', 'dissolution', 'Anti-dissolution', 'support-anti-dissolution'],
  ['movementGain', 'exaust', 'Déplacement +1', 'support-movement-gain'],
  ['enphasage', 'dephasage', 'Enphasage', 'support-enphasage'],
  ['benedictionPrismatique', 'corruptionPrismatique', 'Bénédiction prismatique', 'support-blessing'],
  ['regenerationMagique', 'brulure', 'Régénération magique', 'support-regeneration'],
]) EFFECT_VISUALS[key] = { ...EFFECT_VISUALS[source], key, label, iconClass, color: '#87e6cc' };
