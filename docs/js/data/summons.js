// summontype : summon-consommable, summon-balise, summon-presence, summon-esprit, summon-entite
// Fallback for a consumable placed without a projectile (e.g. admin placement).
export const JARRET_POWER = 5;
export const JARRET_GROUND_SECONDS = 15;
export const JARRET_POISON_SECONDS = 10;
export const JARRET_ROTTEN_CHANCE = 0.15;
export const summons = [
    {
        summonDisplayName: 'Jarret juteux',
        'essence-heritage': true,
		summonEffect:'jarret-summon',
		summonClass: 'effect-jarret',
		summonDescription: 'Un jarret juteux d\'une intense saveur. Un délice',
		summonSprite:"./media/assets/effects/jarret.png",
		summonPortrait:"./media/assets/effects/jarret.png",
		summonId: 1, 
		summonType: 'consommable',
        summonPower: JARRET_POWER,
        summonHP: 1,
		summonDuration: JARRET_GROUND_SECONDS,
        summonSide: '',
		summonLife: 1,
		summonPosition: '',
		summonDeadSprite: null,
		summonEffet: ['healConsommable']
    },{
	   summonDisplayName: 'Jarret foireux',
        'essence-heritage': true,
		summonEffect:'rottenjarret-summon',
		summonClass: 'effect-jarret',
		summonDescription: 'Un jarret juteux pas très frais. Faites attention.',
		summonSprite:"./media/assets/effects/jarret-not-so-good.png",
		summonPortrait:"./media/assets/effects/jarret-not-so-good.png",
		summonId: 1, 
		summonType: 'consommable',
        summonPower: JARRET_POWER,
        summonHP: 1,
		summonDuration: JARRET_GROUND_SECONDS,
        summonSide: '',
		summonLife: 1,
		summonPosition: '',
		summonDeadSprite: null,
		summonEffet: ['poisonConsommable']

			},
];

