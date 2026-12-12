// Pure source metadata: safe before runtime, combat or UI initialization.
export const STAT_SYSTEM_ORIGINS = Object.freeze({
  physicalDamage: 'vigueur', magicalDamage: 'esprit', piercingDamage: 'finesse',
  physicalPen: 'brutality', magicalPen: 'inflexion', physicalResistance: 'constitution',
  magicalResistance: 'integrite', dodge: 'adresse', velocity: 'vivacite', precision: 'vision', bullsEye: 'vision',
  controlledSpeed: 'vivacite', fatalSurvival: 'astrality', astralBody: 'astrality',
  armor: 'robustness', imposingPresence: 'robustness', HP: 'vitality', dayHpRegen: 'vitality',
  cognitiveExplosion: 'hypercognition', cognitiveGenerator: 'hypercognition',
  extraLife: 'transcendence', transcendenceTotal: 'transcendence',
  criticalChance: 'criticalPower', criticalDamage: 'criticalPower',
  criticalResistance: 'resilience', alterationResistance: 'resilience', hindranceResistance: 'resilience', resilienceTotal: 'resilience',
  equilibreAggroReduction: 'equilibre', equilibreInvisibleDetection: 'equilibre', equilibreBalancedAttackChance: 'equilibre',
  bloodFuryExecutionChance: 'bloodFury', bloodFuryTargetThreshold: 'bloodFury',
  bloodFuryExecutionDamage: 'bloodFury', bloodThirsty: 'bloodFury',
  hpBattleRegen: 'indestructibility', attackCooldownReduc: 'haste',
  attackPreparationReduc: 'haste', attackExecutionReduc: 'haste',
  attackRecoveryReduc: 'haste', attackProjectileSpeed: 'haste',
  shift: 'movement', marathon: 'movement', trailer: 'movement',
  charge: 'weaponMastery', weaponOrfevre: 'weaponMastery', weaponCollector: 'weaponMastery',
});

const percentages = new Set(['physicalPen', 'magicalPen', 'physicalResistance', 'magicalResistance',
  'dodge', 'velocity', 'controlledSpeed', 'fatalSurvival', 'astralBody', 'transcendenceTotal', 'criticalChance', 'criticalDamage',
  'criticalResistance', 'alterationResistance', 'hindranceResistance', 'resilienceTotal',
  'imposingPresence', 'equilibreAggroReduction', 'equilibreInvisibleDetection', 'equilibreBalancedAttackChance',
  'bloodFuryExecutionChance', 'bloodFuryTargetThreshold', 'bloodThirsty', 'hpBattleRegen',
  'attackCooldownReduc', 'attackPreparationReduc', 'attackExecutionReduc', 'attackRecoveryReduc',
  'attackProjectileSpeed', 'marathon', 'trailer', 'weaponOrfevre', 'weaponCollector']);
export const STAT_POINT_INPUTS = Symbol('stat-point-inputs');
export function isPercentageStat(key) { return percentages.has(key); }
