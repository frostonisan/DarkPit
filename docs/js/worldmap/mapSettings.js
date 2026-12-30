// Réglages communs au jeu et à index-17. Modifiez les valeurs, enregistrez puis rechargez
// la page. « Générer » tire une nouvelle carte avec les réglages déjà chargés.
// Les autorisations propres à un lieu sont dans locationNest.js.
// Fabrique sans état partagé pour permettre aussi l'ouverture directe en file://.
const mapSettings = () => ({
  // Répartition visée en nombre de cases, hors camp et Trône. Poids relatifs.
  // Les chemins, les hôtes autorisés et les gravures disponibles ont priorité.
  // Mettre lieu ou zone à 0 coupe ce format sur toutes les cartes.
  repartition: { biome: 70, zone: 20, lieu: 10 },
  maxCases: 56,              // Camp et Trône inclus. Minimum 35 (46 avec biome.min à 4).
  biome: {
    min: 3,                  // 3 = deux entrées et une sortie dans les cols, 4 = deux sorties partout.
    max: 10,                 // Plafond de véritables cases, hors entrées, sorties et solitaires.
    gigantesque: 0.55,       // Chance d'agrandir un biome jusqu'au plafond si la carte le permet.
    fusion: 0.58             // Probabilité d'absorber un secteur voisin s'il reste de la place.
  },
  zone: {
    min: 1, max: 3,          // 1 à 3 cases connexes avec un sol et des décors propres.
    moyenne: 2,              // Taille minimale pour les hôtes classés « moyenne ».
    maxParCarte: 4,          // Une seule zone d'une même famille par carte.
    bonus: [10, 30],         // % du niveau de l'hôte, bornes incluses. Un tirage pour toute la zone.
    anima: 1, seuil: 25, animaForte: 2, // Gain unique à la conquête de la dernière case.
    diffusion: 1.48          // Plus élevé = le sol de la zone s'étend moins loin.
  },
  lieu: {
    maxParCarte: 7,          // Une case par lieu, toujours facultative, sans changer le sol.
    bonus: [20, 50],         // Exemple : hôte niv. 6 et +35 % donnent un combat niv. 8,1.
    anima: 1, seuil: 40, animaForte: 2, // Gain à la victoire, jamais au retour.
    premierPas: 2,           // Pas de départ en excursion depuis le camp ou ses voisins immédiats.
    espacement: 2.45,        // Distance en unités de carte entre lieux isolés indépendants.
    margeCote: 0.42,         // Distance minimale de la mer, dans les mêmes unités.
    raccourci: 0.8,          // Chance d'essayer de rejoindre la route 3 ou 4 étapes plus loin.
    decouverte: 0.55,        // Chance d'essayer de prolonger un détour par un second lieu.
    profondeur: 2            // 1 = aucun détour en chaîne. Les deux gardent le même hôte.
  },

  // Codes utilisés dans « hotes » de locationNest. Une famille absente y est interdite.
  // lieu autorise aussi le solitaire si la famille ET le dessin le permettent.
  // poids est un coefficient de fréquence, sans pouvoir annuler une interdiction.
  hotes: {
    libre:    { lieu: true, poids: 1 },
    zone:     { lieu: false, poids: 1 },
    moyenne:  { lieu: false, poids: 1, moyenne: true },
    eau:      { lieu: false, poids: 0.25, condition: 'eau' },
    hauteur:  { lieu: false, poids: 0.25, condition: 'hauteur' },
    roche:    { lieu: false, poids: 0.25, condition: 'roche' },
    col:      { lieu: true, poids: 0.25, condition: 'hauteur' },
    rive:     { lieu: true, poids: 0.25, condition: 'eau' },
    basalte:  { lieu: true, poids: 0.25, condition: 'roche' }
  },
  terrain: {
    debit: 4,                // Au-delà, la rivière permet une implantation humide.
    cote: 1,                 // Ou à moins d'une unité du rivage.
    hauteur: 48, roche: 44   // Altitudes minimales sur la grille du relief (mer à 20).
  },
  // Espaces naturels sans niveau entre climats contrastés. Largeur indicative
  // de chaque côté en unités de carte (1 ≈ la distance entre deux étapes).
  // Le relief, les précipitations et la proximité des lieux ajustent l'emprise.
  climat: {
    extremes: 0.45,          // Glace contre dunes ou marais, y compris Zelen.
    sec: 0.31,               // Désert contre forêt ou marécage.
    altitude: 0.20,          // Limite basse des neiges et abords volcaniques.
    noyau: 0.41,             // Rayon de sol à préserver autour d'un lieu.
    gel: 4,                  // Sous cette température, la toundra gagne les cols.
    humidite: 0.66           // Pluie minimale pour les prairies humides hors rivière.
  },

  initialLight: 4, maxLight: 6, fogBand: 2.25, // Lumière initiale, plafond et largeur de brume.
  // Simulation du laboratoire uniquement. Les PV et les XP sont des valeurs par jour.
  regen: 6, nightRegen: 30, enemyRegen: 10, dailyXP: 25
});
