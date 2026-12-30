import { stats, STAT_KEY_ALIASES } from './statsData.js';
import { STAT_SYSTEM_ORIGINS } from './statSources.js';

// Prix des sources permanentes. Les propriétés générées par une source ne sont
// jamais réinjectées dans le coût de cette source.
const niveaux = [null, [100, 10], [300, 20], [600, 40]];
const facteurs = { umbra: 1, autonome: 0.5, plus: 0.75 };
const champs_derives_exclus = ['hybridalDamage', 'hybridalPiercingDamage', 'physicalPiercingDamage',
  'magicalPiercingDamage', 'bloodFuryExecutionChance', 'bloodFuryExecutionDamage', 'bloodFuryTargetThreshold'];
const umbras = {};
const statistiques = {};

function tarif(nom, niveau, famille) {
  const [acces, point] = niveaux[niveau];
  const facteur = facteurs[famille];
  return { nom, niveau, deblocage: acces * facteur, valeur_par_point: point * facteur };
}
for (const stat of stats) {
  if (stat.nature !== 'umbra') continue;
  const niveau = Number(stat.type.split('-').at(-1));
  umbras[stat.key] = tarif(stat.name, niveau, 'umbra');
}

// La vitesse conserve sa référence et son prix actuels. Les ajustements
// autonomes du poids sont signés dans evaluatePowerEffects.
const exceptions = {
  HP: [0, 1], strength: [0, 100], agility: [0, 100], intelligence: [0, 100], will: [0, 100],
  weight: [0, 50], speed: [0, 4], eternalLife: [0, 3000], charge: [niveaux[3][0], 20],
};
for (const stat of stats) {
  const key = STAT_KEY_ALIASES[stat.key] || stat.key;
  if (stat.nature === 'umbra' || stat.umbraParameter || champs_derives_exclus.includes(key)) continue;
  const parent = STAT_SYSTEM_ORIGINS[key];
  const niveau = parent ? umbras[parent].niveau : 1;
  const nom = key === 'shift' ? 'Déplacements max' : stat.name;
  if (Object.hasOwn(exceptions, key)) {
    const [deblocage, valeur_par_point] = exceptions[key];
    statistiques[key] = { nom, deblocage, valeur_par_point, niveau: parent ? niveau : 0, special: true };
  } else statistiques[key] = tarif(nom, niveau, 'autonome');
  if (parent && !stat.uniquePassive) statistiques[key + 'Plus'] = tarif(nom + ' +', niveau, 'plus');
}

export const POWER_BAREME = {
  version: 13, niveaux, facteurs, umbras, statistiques, champs_derives_exclus,
  // Calibration fixe sur les 24 profils de niveau 1 de la 0.105.57-dev.
  // Un changement de catalogue ne doit pas modifier le prix des autres profils.
  survie: { taux: 0.30, power_par_pv_effectif: 5550 / 1147.6708825228923 },
  // Tarif des dégâts et soins / rendement net des 24 profils de la 0.105.58-dev.
  rotation: { taux: 0.30, power_par_pv_seconde: 2724.235836873283 / 35.33846904607893 },
  // Adversaires de référence de la 0.105.59, après cumul des fractions par effet.
  // Rapports des sommes neutres aux sommes mesurées, avant arrondi individuel.
  adversaires: { taux: 0.30, attaque: 1.132118456963482, defense: 0.946492451412313 },
  // Même taux additif dès la deuxième attaque ou statistique positive distincte.
  diversite: { pourcent_par_ajout: 3 },
  case_supplementaire: { nom: 'Cases supplémentaires', valeur_par_point: -100 },
  conversion: { points_par_niveau: 100, niveau_max: 250, qualites: [0, 6, 14, 28, 48, 80, 120] },
  // Références fixes des bonus relatifs. Troisième quartile positif arrondi
  // sur 24 profils × 27 orientations × 3 niveaux (10, 35, 60), barème v12.
  // Les variantes + partagent la base du parent. Une vie pour les réserves
  // rares, y compris la vie éternelle absente du panel. La vitesse reste en ms.
  prime_potentiel_pourcentage: 0.10,
  references: {
    HP: 60, armor: 30, strength: 20, agility: 20, intelligence: 20, will: 2,
    physicalDamage: 35, magicalDamage: 35, piercingDamage: 35,
    physicalResistance: 30, magicalResistance: 30, physicalPen: 20, magicalPen: 20,
    speed: 1000, weight: 45, shift: 3, charge: 1, dodge: 30, velocity: 15,
    extraLife: 1, fadedLife: 1, eternalLife: 1, hpBattleRegen: 1, dayHpRegen: 1,
    vigueur: 10, brutality: 3, bloodFury: 1, constitution: 7, robustness: 4,
    indestructibility: 2, vitality: 6, resilience: 3, weaponMastery: 2, esprit: 7,
    inflexion: 3, hypercognition: 1, integrite: 6, astrality: 2, transcendence: 2,
    haste: 7, equilibre: 3, mysticism: 2, finesse: 7, criticalPower: 2, ambidextry: 1,
    adresse: 6, esoterism: 3, occultism: 1, vision: 6, vivacite: 3, movement: 2,
    fatalSurvival: 20, astralBody: 13, weaponOrfevre: 18, weaponCollector: 20,
    bloodThirsty: 21, trailer: 4, marathon: 17, cognitiveExplosion: 8, cognitiveGenerator: 1,
    transcendenceTotal: 0.12, precision: 30, criticalChance: 20, criticalDamage: 50,
    criticalResistance: 11, alterationResistance: 7, hindranceResistance: 4, resilienceTotal: 0.27,
    imposingPresence: 3, equilibreAggroReduction: 12, equilibreInvisibleDetection: 14,
    equilibreBalancedAttackChance: 1.4, controlledSpeed: 4, bullsEye: 7,
    attackCooldownReduc: 2, attackPreparationReduc: 10, attackExecutionReduc: 2,
    attackProjectileSpeed: 2, attackRecoveryReduc: 2, lifestealPercent: 20,
  },
  // Valeurs finales du catalogue, sans dérivation depuis les attributs.
  attaque_reference: {
    HP: 1000, strength: 10, agility: 10, intelligence: 10, will: 20,
    physicalDamage: 30, magicalDamage: 30, piercingDamage: 30,
    physicalResistance: 30, magicalResistance: 30, armor: 30, weight: 100,
    speed: 1000, movement: 3, shift: 3, charge: 2, dodge: 10, criticalChance: 0, haste: 0, eternalLife: 0,
  },
  attaque_nouvelle: {
    nom: 'Socle', deblocage: 100, maitrise: 50, essence: 50, integrite: [0, 100, 225, 400],
    valeur_par_DPS: 50, valeur_par_HPS: 50, distance: 100, arrondi: 5,
    decote_soi_meme: 0.05,
    potentiel: { budget: 1000, tranche: 100, taux: 0.30 },
    cumul: { premiere_majoration: 15, progression: 5 },
  },
  effet_temporaire: { deblocage: 10, duree_reference_secondes: 60 },
  objets_a_verifier: { i30: 'La description annonce +30 PP et les données accordent +300 PP. Prix calculé sur les données, à vérifier avant génération par budget.' },
  types_objets: {
    equipement: { nom: 'Équipement', deblocage: 150 },
    cristal_permanent: { deblocage: 0 },
    soin_ponctuel: { deblocage: 0, valeur_par_point: 1 },
    degats_ponctuels: { deblocage: 0, valeur_par_point: 1 },
    resurrection_ponctuelle: { deblocage: 250, valeur_par_HP_rendu: 1 },
    charge_deplacement_ponctuelle: { deblocage: 0, valeur_par_point: 4 },
    emplacement_sac: { deblocage: 0, valeur_par_point: 30 },
    reinitialisation_progression: { valeur_fixe: 80 },
    recharge_vie_supplementaire: { reference_jours: 6, valeur_par_jour_gagne_par_vie: 30 },
  },
  // Prime au réglage standard. Pour les variantes, conserver le différentiel
  // des paramètres déjà tarifés. Les dégâts périodiques sont dans le DPS.
  primes_alterations: [0, 50, 100, 200],
  effets: {
    none: {}, deadshotfx: {}, heal: {}, lifesteal: {},
    armorGrant: { nom: 'Gain d’armure', tarifs_parametres: { effectAmount: 1 } },
    itemHeal: { nom: 'Soin par effet', tarifs_parametres: { HP_soigne_sur_reference: 1 } },
    rez: { nom: 'Résurrection', deblocage: 1000, par_pv_restitue: 2.5 },
    summonJarret: { nom: 'Invocation du jarret', deblocage: 30, tarifs_parametres: { point_de_soin_de_la_ressource: 1 } },
    summonProfanation: { nom: 'Invocation par profanation', deblocage: 450, par_niveau: 75,
      confiscation: 250, occupation: 250 },
    poison: { niveau: 1 },
    brulure: { niveau: 2 },
    grab: { niveau: 2, tarifs_parametres: { effectDistance: 5, effectMovementRecoilPercent: 0.5 } },
    lourdeur: { niveau: 2, tarifs_parametres: { effectWeightPercent: 0.5, effectDuration: 0.5 } },
    immobilisation: { niveau: 2, tarifs_parametres: { effectDuration: 8 } },
    stun: { niveau: 2, tarifs_parametres: { effectDuration: 20 } },
    silence: { niveau: 3, tarifs_parametres: { effectDuration: 18 } },
    exaust: { niveau: 1 },
    dephasage: { niveau: 1, tarifs_parametres: { effectAmount: 1 } },
    corruptionPrismatique: { niveau: 3, tarifs_parametres: { effectAmount: 1 } },
    gigantisme: { niveau: 2, tarifs_parametres: { effectSize: 5, effectDuration: 0.5 } },
    interruption: { niveau: 2 },
    bafouillage: { niveau: 1, tarifs_parametres: { effectSlowPercent: 1, effectDuration: 2 } },
    lenteur: { niveau: 1, tarifs_parametres: { effectSlowPercent: 1, effectDuration: 2 } },
    folie: { niveau: 1, tarifs_parametres: { effectDuration: 6 } },
    // Changer l'activation d'une attaque a plus d'effet qu'échanger deux priorités.
    insolence: { niveau: 2, tarifs_parametres: { effectDuration: 6 },
      cadence: { priorite: 0.75, activation: 1.25 } },
    confusion: { niveau: 1, tarifs_parametres: { effectDuration: 7.5, effectMovementRecoilPercent: 0.5 },
      cadence: { intervalle: 'effectMoveInterval' } },
    charme: { niveau: 3, tarifs_parametres: { effectDuration: 30 } },
    effroi: { niveau: 1, tarifs_parametres: { effectDuration: 6 } },
    // Deux situations équiprobables : perte de PV ou déplacement imposé.
    sommeil: { niveau: 3, tarifs_parametres: { effectDuration: 16 },
      reveil: { perte_pv_pourcent: 10, deplacements: 1, cout_par_point: 1 } },
  },
};
