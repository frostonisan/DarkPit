// Catalogue de la carte de campagne. Chaque fiche regroupe les illustrations d'une
// famille. Pour ajouter un lieu, copiez une ligne de « points » dans la famille
// voulue, donnez-lui une clé unique, un titre et sa case dans une planche.
// Rechargez la page après modification. Le jeu et index-17 lisent le même catalogue.
//
// serial : rang sur la carte et niveau d'origine. Conserver les numéros 0 à 12.
// classe : identifiant de level.js. Le camp et le Trône sont des étapes fixes.
// active : false retire la famille (y compris les lieux isolés). Le parcours
//          réutilise alors les gravures disponibles dans d'autres biomes.
// poids : 0 interdit le format. Plus le poids de zone est grand par rapport à
//         biome, plus la famille a de chances de former une enclave. Le poids
//         de lieu départage les familles lors de la création d'un détour.
// hotes : où cette famille peut s'installer en zone ou en lieu isolé. La clé
//         désigne le terrain d'accueil. Une clé absente interdit l'association.
//         « libre » autorise les deux formats, « zone » impose du sol propre,
//         « moyenne » impose au moins deux cases. Voir mapSettings.js pour
//         les codes rares (eau, roche, hauteur, rive, col, basalte).
// maxLieux : plafond de solitaires de cette famille. preference favorise un
//            relief, une plaine humide ou un promontoire sans les imposer.
// fusion : false empêche une absorption complète par un biome voisin.
//
// ground : teinte du sol en 0xRRGGBB. wash : lavis en '#rrggbb'. pigment :
// filtre CSS appliqué à la gravure. district : motifs du décor (ids), pas entre
// les motifs (pitch), largeur (size) et rapport hauteur/largeur (aspect).
// abords ajoute quelques accessoires près des lieux sans couvrir tout le sol.
// count est le nombre maximal par lieu, size la largeur en unités de carte.
// Les numéros de 128 à 135 désignent les huit dernières cases de
// gravures-terroirs.png, des cyprès aux vestiges rouges, dans l'ordre.
// Enlevez la ligne abords ou mettez count à zéro pour les retirer.
//
// Dans points, tile est la case de media/worldmap/gravures-sites.png, de gauche à
// droite puis de haut en bas. La première ligne va de 0 à 8, la deuxième
// de 9 à 17. Les 66 dessins ont le même point d'appui, en bas de leur case.
// Conservez ce numéro si vous déplacez un lieu dans le catalogue.
// lieu: true ouvre le format solitaire à cette illustration précise. Par
// défaut un point est disponible en zone et en biome. Ajoutez zone: false ou
// biome: false pour l'en retirer, ou poids: 0 pour désactiver la gravure.
// poids: 2 donne deux fois le poids par défaut à chaque tirage sans remise.
// combat: 'grotte' peut remplacer la classe de rencontre d'une illustration.
// Le moteur de combat utilise cette classe pour choisir le décor du combat.
// Exemple : pour empêcher un moulin isolé, retirez « lieu: true » au moulin.
// Pour retirer tous les villages isolés, mettez le poids « lieu » du Village à 0.
//
// La planche contient 9 colonnes et 8 lignes de 384 px. Pour un nouveau dessin,
// utilisez la première case libre (66), augmentez count de 1 et ajoutez sa fiche.
// Les six emplacements de fin sont réservés aux prochains lieux.
const siteAtlas = Object.freeze({file: 'gravures-sites.png', cols: 9, rows: 8, count: 66});

// Une grande région peut épuiser ses lieux. Pour les cases supplémentaires,
// choisir des vignettes dans les planches déjà utilisées par la carte.
// Numéros à partir de zéro, de gauche à droite. Chaque case n'est tirée
// qu'une fois. Le nom précis reste dans la fiche ouverte au clic.
function annexes(sheet, tiles, titles) {
  return tiles.map((tile,i)=>({key:sheet+'-'+tile,sheet,tile,title:titles[i]}));
}

// Chaque appel donne une copie indépendante, y compris en ouverture file://.
const locationNest = () => [
    {
      serial: 0, classe: 'homecamp', name: 'Homecamp', fixe: true,
      ground: 0xedb068, wash: '#c7803f',
      abords: {ids: [132,133], size: 0.19, count: 2},
      points: [
        { key: 'campement', title: 'Campement de départ', tile: 0 }
      ]
    },

    {
      serial: 1, classe: 'lande', name: 'Lande', active: true, fusion: false,
      extensions: annexes('reliefArt',[0,1,3],['Pin solitaire','Pins jumeaux','Rochers du couchant']),
      poids: { biome: 5, zone: 1, lieu: 0 },
      hotes: { forest: 'zone', marecage: 'eau', desert: 'roche' },
      ground: 0xc9a781, wash: '#866b3c',
      pigment: 'saturate(.82) brightness(.96)',
      points: [
        { key: 'bosquet-des-pins', title: 'Bosquet des pins', tile: 1 },
        { key: 'pin-du-vent', title: 'Pin du vent', tile: 2 },
        { key: 'clairiere-des-sables', title: 'Clairière des sables', tile: 3 },
        { key: 'roches-aux-bruyeres', title: 'Roches aux bruyères', tile: 4 },
        { key: 'pineraie', title: 'Pineraie des vents', tile: 5 },
        { key: 'hautes-aiguilles', title: 'Hautes aiguilles', tile: 6 },
        { key: 'clair-bois', title: 'Bois des sables', tile: 7 },
        { key: 'pins-du-cap', title: 'Pins du cap', tile: 8 }
      ]
    },

    {
      serial: 2, classe: 'village', name: 'Village', active: true,
      extensions: annexes('districtArt',[2,7,10,11],['École du bourg','Échoppe','Grange','Four du boulanger']),
      poids: { biome: 2, zone: 4, lieu: 4 }, maxLieux: 2, preference: 'plaine',
      hotes: { lande: 'libre', forest: 'libre', marecage: 'libre', zelen: 'rive', desert: 'libre', glacier: 'col',
        citadelle: 'libre' },
      ground: 0x96735b, wash: '#523d2b',
      pigment: 'saturate(.69) brightness(.85)',
      district: {pitch: 0.244, ids: [64,65,66,67,68,69,70,71], size: 0.325, aspect: 0.84},
      points: [
        { key: 'auberge-du-renard', title: 'Auberge du Renard', tile: 9, lieu: true },
        { key: 'moulin', title: 'Moulin du bourg', tile: 10, lieu: true },
        { key: 'place-du-clocher', title: 'Place du clocher', tile: 11 },
        { key: 'porte-des-tuiles', title: 'Porte des Tuiles', tile: 12 },
        { key: 'chaumiere', title: 'Chaumière des bois', tile: 13, lieu: true },
        { key: 'vigie', title: 'Vigie du bourg', tile: 14 },
        { key: 'chapelle', title: 'Chapelle de la colline', tile: 15 },
        { key: 'palissade', title: 'Enclos des pionniers', tile: 16 }
      ]
    },

    {
      serial: 3, classe: 'prison', name: 'Prison', active: true,
      extensions: annexes('districtArt',[12,15,19,20,21,22,23],['Corps de garde en ruine','Grille brisée','Escalier des geôles','Tour basse','Bastille','Tour de ronde','Tour carrée']),
      poids: { biome: 2, zone: 6, lieu: 5 }, maxLieux: 2, preference: 'promontoire',
      hotes: { lande: 'libre', forest: 'libre', marecage: 'libre', zelen: 'libre', desert: 'libre', glacier: 'libre',
        magma: 'basalte', village: 'libre', citadelle: 'libre' },
      ground: 0x747f93, wash: '#624a3b',
      pigment: 'saturate(.7)',
      district: {pitch: 0.4, ids: [72,72,74,75,82,83,83], size: 0.39, aspect: 0.79},
      points: [
        { key: 'tour-de-garde', title: 'Tour de garde', tile: 17, lieu: true },
        { key: 'cachot', title: 'Cachot de fer', tile: 18, lieu: true },
        { key: 'forteresse', title: 'Forteresse de la Herse', tile: 19 },
        { key: 'donjon', title: 'Donjon des chaînes', tile: 20, lieu: true },
        { key: 'bastion', title: 'Bastion de guet', tile: 21 }
      ]
    },

    {
      serial: 4, classe: 'grotte', name: 'Grotte', active: true,
      minCases: 3, // Même dans une enclave. Les passages et grottes solitaires sont à part.
      extensions: annexes('reliefArt',[32,33,34,35,36,37,38,39],['Galerie calcaire','Aiguilles de pierre','Piliers du gouffre','Salle des crocs','Éboulis','Champignons bleus','Colonie de spores','Filon de cristal']),
      poids: { biome: 2, zone: 6, lieu: 6 }, maxLieux: 2, preference: 'relief',
      hotes: { lande: 'libre', forest: 'libre', marecage: 'libre', zelen: 'libre', desert: 'libre', glacier: 'libre',
        magma: 'libre', village: 'libre', prison: 'libre', citadelle: 'libre' },
      ground: 0x446e7b, wash: '#5eaeb8',
      pigment: 'saturate(.84)',
      district: {pitch: 0.29, ids: [80,81,80,81,82,83,85,86,87], size: 0.43, aspect: 0.86},
      points: [
        { key: 'autel-amethyste', title: 'Autel d’améthyste', tile: 22 },
        { key: 'treuil', title: 'Treuil de la mine', tile: 23, lieu: true },
        { key: 'vasque', title: 'Vasque des profondeurs', tile: 24 },
        { key: 'pont-des-spores', title: 'Pont des spores', tile: 25 },
        // Dans une grotte étendue, les bouches sont déjà dessinées aux passages de la paroi.
        { key: 'grotte-isolee', title: 'Grotte de la source', tile: 26, lieu: true, zone: false, biome: false }
      ]
    },

    {
      serial: 5, classe: 'forest', name: 'Forêt sombre', active: true, fusion: false,
      extensions: annexes('reliefArt',[12,13,14,15],['Lisière obscure','Taillis des ombres','Chêne creux','Sapins noirs']),
      poids: { biome: 5, zone: 1, lieu: 0 },
      hotes: { lande: 'zone', marecage: 'zone', zelen: 'zone', glacier: 'hauteur' },
      ground: 0x2a3967, wash: '#1a1e35',
      pigment: 'saturate(.92) brightness(.92)',
      points: [
        { key: 'chene-noir', title: 'Chêne noir', tile: 27 },
        { key: 'sapiniere', title: 'Sapinière obscure', tile: 28 },
        { key: 'arche-des-racines', title: 'Arche des racines', tile: 29 },
        { key: 'etang-de-minuit', title: 'Étang de minuit', tile: 30 },
        { key: 'chenes-anciens', title: 'Chênaie ancienne', tile: 31 },
        { key: 'bois-muet', title: 'Bois muet', tile: 32 },
        { key: 'sous-bois', title: 'Sous-bois des ombres', tile: 33 },
        { key: 'futaie', title: 'Futaie de la nuit', tile: 34 }
      ]
    },

    {
      serial: 6, classe: 'marecage', name: 'Marécage', active: true,
      extensions: annexes('reliefArt',[18,24,25,26,27],['Mare aux nénuphars','Palmeraie','Mangrove','Racines nouées','Fougères géantes']),
      poids: { biome: 4, zone: 2, lieu: 0 },
      hotes: { lande: 'zone', forest: 'zone', zelen: 'zone', desert: 'eau' },
      ground: 0x96a681, wash: '#6e7b59',
      district: {pitch: 0.302, ids: [88,89,90,91,94,95,120,121,122,123,120,121,122,123], size: 0.47, aspect: 0.61},
      points: [
        { key: 'pilotis', title: 'Maison sur pilotis', tile: 35 },
        { key: 'temple-des-lianes', title: 'Temple des lianes', tile: 36 },
        { key: 'idole', title: 'Idole des fougères', tile: 37 },
        { key: 'pont-suspendu', title: 'Pont suspendu', tile: 38 },
        { key: 'observatoire', title: 'Observatoire des lianes', tile: 39 }
      ]
    },

    {
      serial: 7, classe: 'zelen', name: 'Zelen', active: true,
      extensions: annexes('zelenArt',[0,1,2,3,6],['Arbre noyé','Saulaie','Saule pleureur','Souche des brumes','Îlot mort']),
      // Même pour la cabane, garder un sol de marais autour du bouton.
      poids: { biome: 2, zone: 5, lieu: 0 },
      hotes: { lande: 'eau', forest: 'zone', marecage: 'zone' },
      ground: 0x70827a, wash: '#515a52',
      pigment: 'saturate(.72) brightness(.9)',
      district: {pitch: 0.35, ids: [88,89,90,91,92,93,94,95], size: 0.43, aspect: 0.61},
      points: [
        { key: 'cabane-sorciere', title: 'Cabane de sorcière', tile: 40 },
        { key: 'arbre-aux-lanternes', title: 'Arbre aux lanternes', tile: 41 },
        { key: 'beffroi', title: 'Beffroi englouti', tile: 42 },
        { key: 'arche-du-marais', title: 'Arche du marais', tile: 43 },
        { key: 'cabane-aux-brumes', title: 'Chaumière des brumes', tile: 44 }
      ]
    },

    {
      serial: 8, classe: 'desert', name: 'Désert', active: true,
      extensions: annexes('reliefArt',[17,28,29,30,31,54],['Broussailles sèches','Dune solitaire','Erg du sud','Crêtes de sable','Vallon des dunes','Plateau fendu']),
      poids: { biome: 4, zone: 1, lieu: 0 },
      hotes: { lande: 'moyenne', magma: 'roche' },
      ground: 0xffdb9c, wash: '#deb67e',
      district: {pitch: 0.415, ids: [76,77,78,79], size: 0.72, aspect: 0.5},
      points: [
        { key: 'oasis', title: 'Oasis du voyageur', tile: 45 },
        { key: 'tour-de-turquoise', title: 'Tour de turquoise', tile: 46 },
        { key: 'temple-du-sphinx', title: 'Temple du Sphinx', tile: 47 },
        { key: 'cite-des-dunes', title: 'Cité des dunes', tile: 48 }
      ]
    },

    {
      serial: 9, classe: 'glacier', name: 'Glacier', active: true,
      extensions: annexes('reliefArt',[44,45,46,47,48,49],['Dent de glace','Pointe des vents','Col gelé','Cirque enneigé','Sommet blanc','Crête de givre']),
      poids: { biome: 4, zone: 1, lieu: 0 },
      hotes: { lande: 'hauteur', forest: 'hauteur', grotte: 'hauteur' },
      ground: 0xaccfe9, wash: '#527795',
      district: {pitch: 0.38, ids: [116,117,118,119], size: 0.79, aspect: 0.88},
      points: [
        { key: 'refuge-des-cimes', title: 'Refuge des cimes', tile: 49 },
        { key: 'vigie-des-neiges', title: 'Vigie des neiges', tile: 50 },
        { key: 'sanctuaire-de-glace', title: 'Sanctuaire de glace', tile: 51 },
        { key: 'monastere', title: 'Monastère du col', tile: 52 }
      ]
    },

    {
      serial: 10, classe: 'magma', name: 'Magma', active: true,
      extensions: annexes('reliefArt',[40,41,42,43,50,55],['Flèche de lave','Fissure brûlante','Colonnes de basalte','Obsidienne','Pic de cendres','Orgues de pierre']),
      poids: { biome: 4, zone: 2, lieu: 0 },
      hotes: { lande: 'roche', forest: 'roche', desert: 'zone', glacier: 'roche', grotte: 'zone' },
      ground: 0x965349, wash: '#8f260f',
      district: {pitch: 0.42, ids: [112,113,114,115,58], size: 0.41, aspect: 0.97},
      points: [
        { key: 'forge', title: 'Forge du brasier', tile: 53 },
        { key: 'autel-des-braises', title: 'Autel des braises', tile: 54 },
        { key: 'pont-de-basalte', title: 'Pont de basalte', tile: 55 },
        { key: 'porte-du-volcan', title: 'Porte du volcan', tile: 56 }
      ]
    },

    {
      serial: 11, classe: 'citadelle', name: 'Citadelle', active: true,
      extensions: annexes('reliefArt',[56,57,58,59,60,62],['Allée royale','Balustrade','Colonne antique','Jardins','Réserves','Bannières royales']),
      poids: { biome: 3, zone: 4, lieu: 0 },
      hotes: { lande: 'zone', forest: 'zone', marecage: 'eau', zelen: 'eau', desert: 'zone', glacier: 'hauteur', magma: 'roche' },
      ground: 0x355949, wash: '#187058',
      abords: {ids: [128,129,130,131,128], size: 0.3, count: 7},
      pigment: 'saturate(.85) brightness(.92)',
      points: [
        { key: 'caserne', title: 'Caserne du rempart', tile: 57 },
        { key: 'cathedrale', title: 'Cathédrale royale', tile: 58 },
        { key: 'porte-des-lions', title: 'Porte des lions', tile: 59 },
        { key: 'citadelle', title: 'Citadelle d’émeraude', tile: 60 }
      ]
    },

    {
      serial: 12, classe: 'throne', name: 'Trône', fixe: true,
      ground: 0x84323e, wash: '#431419',
      abords: {ids: [134,135], size: 0.28, count: 4},
      points: [
        { key: 'trone-du-lion', title: 'Trône du Lion', tile: 61 },
        { key: 'tour-du-souverain', title: 'Tour du souverain', tile: 62 },
        { key: 'palais-obsidienne', title: 'Palais d’obsidienne', tile: 63 },
        { key: 'trone-de-fer', title: 'Trône de fer', tile: 64 },
        { key: 'palais-vermeil', title: 'Palais vermeil', tile: 65 }
      ]
    }
];
