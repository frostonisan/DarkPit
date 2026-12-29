// Catalogue de la carte d'index-17. Chaque fiche regroupe les illustrations d'une
// famille. Pour ajouter un lieu, copiez une ligne de « points » dans la famille
// voulue, donnez-lui une clé unique, un titre et sa case dans une planche.
// Rechargez la page après modification. Seul index-17 lit ce catalogue.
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
//
// Dans points, sheet = planche et tile = index depuis 0, de gauche à droite.
// « lieux » et « confins » ont 25 cases, « sylves » en a 8. Les planches
// « forets », « cavernes », « enceintes » et « climats » en ont 16 chacune.
// lieu: true ouvre le format solitaire à cette illustration précise. Par
// défaut un point est disponible en zone et en biome. Ajoutez zone: false ou
// biome: false pour l'en retirer, ou poids: 0 pour désactiver la gravure.
// poids: 2 donne deux fois le poids par défaut à chaque tirage sans remise.
// combat: 'grotte' peut remplacer la classe de rencontre d'une illustration.
// Ce lien est fourni à la fiche du prototype, les combats restent simulés.
// Exemple : pour empêcher un moulin isolé, retirez « lieu: true » au moulin.
// Pour retirer tous les villages isolés, mettez le poids « lieu » du Village à 0.
//
// Chaque appel donne une copie indépendante, y compris en ouverture file://.
const locationNest = () => [
    {
      serial: 0, classe: 'homecamp', name: 'Homecamp', fixe: true,
      ground: 0xedb068, wash: '#c7803f',
      points: [
        { key: 'campement', title: 'Campement de départ', sheet: 'lieux', tile: 0 }
      ]
    },

    {
      serial: 1, classe: 'lande', name: 'Lande', active: true, fusion: false,
      poids: { biome: 5, zone: 1, lieu: 0 },
      hotes: { forest: 'zone', marecage: 'eau', desert: 'roche' },
      ground: 0xc9a781, wash: '#866b3c',
      pigment: 'saturate(.74) brightness(.93) blur(.55px)',
      points: [
        { key: 'bosquet-des-pins', title: 'Bosquet des pins', sheet: 'sylves', tile: 0 },
        { key: 'pin-du-vent', title: 'Pin du vent', sheet: 'sylves', tile: 1 },
        { key: 'clairiere-des-sables', title: 'Clairière des sables', sheet: 'sylves', tile: 2 },
        { key: 'roches-aux-bruyeres', title: 'Roches aux bruyères', sheet: 'sylves', tile: 3 },
        { key: 'pineraie', title: 'Pineraie des vents', sheet: 'forets', tile: 0 },
        { key: 'hautes-aiguilles', title: 'Hautes aiguilles', sheet: 'forets', tile: 3 },
        { key: 'clair-bois', title: 'Bois des sables', sheet: 'forets', tile: 5 },
        { key: 'pins-du-cap', title: 'Pins du cap', sheet: 'forets', tile: 7 }
      ]
    },

    {
      serial: 2, classe: 'village', name: 'Village', active: true,
      poids: { biome: 2, zone: 4, lieu: 4 }, maxLieux: 2, preference: 'plaine',
      hotes: { lande: 'libre', forest: 'libre', marecage: 'libre', zelen: 'rive', desert: 'libre', glacier: 'col',
        citadelle: 'libre' },
      ground: 0x96735b, wash: '#523d2b',
      pigment: 'saturate(.69) brightness(.85)',
      district: {pitch: 0.244, ids: [64,65,66,67,68,69,70,71], size: 0.325, aspect: 0.84},
      points: [
        { key: 'auberge-du-renard', title: 'Auberge du Renard', sheet: 'lieux', tile: 5, lieu: true },
        { key: 'moulin', title: 'Moulin du bourg', sheet: 'lieux', tile: 6, lieu: true },
        { key: 'place-du-clocher', title: 'Place du clocher', sheet: 'lieux', tile: 7 },
        { key: 'porte-des-tuiles', title: 'Porte des Tuiles', sheet: 'lieux', tile: 8 },
        { key: 'chaumiere', title: 'Chaumière des bois', sheet: 'lieux', tile: 1, lieu: true },
        { key: 'vigie', title: 'Vigie du bourg', sheet: 'lieux', tile: 2 },
        { key: 'chapelle', title: 'Chapelle de la colline', sheet: 'lieux', tile: 3 },
        { key: 'palissade', title: 'Enclos des pionniers', sheet: 'lieux', tile: 4 }
      ]
    },

    {
      serial: 3, classe: 'prison', name: 'Prison', active: true,
      poids: { biome: 2, zone: 6, lieu: 5 }, maxLieux: 2, preference: 'promontoire',
      hotes: { lande: 'libre', forest: 'libre', marecage: 'libre', zelen: 'libre', desert: 'libre', glacier: 'libre',
        magma: 'basalte', village: 'libre', citadelle: 'libre' },
      ground: 0x747f93, wash: '#624a3b',
      pigment: 'saturate(.7)',
      district: {pitch: 0.4, ids: [72,72,74,75,82,83,83], size: 0.39, aspect: 0.79},
      points: [
        { key: 'tour-de-garde', title: 'Tour de garde', sheet: 'lieux', tile: 9, lieu: true },
        { key: 'cachot', title: 'Cachot de fer', sheet: 'lieux', tile: 10, lieu: true },
        { key: 'forteresse', title: 'Forteresse de la Herse', sheet: 'lieux', tile: 11 },
        { key: 'donjon', title: 'Donjon des chaînes', sheet: 'lieux', tile: 12, lieu: true },
        { key: 'bastion', title: 'Bastion de guet', sheet: 'enceintes', tile: 5 }
      ]
    },

    {
      serial: 4, classe: 'grotte', name: 'Grotte', active: true,
      poids: { biome: 2, zone: 6, lieu: 6 }, maxLieux: 2, preference: 'relief',
      hotes: { lande: 'libre', forest: 'libre', marecage: 'libre', zelen: 'libre', desert: 'libre', glacier: 'libre',
        magma: 'libre', village: 'libre', prison: 'libre', citadelle: 'libre' },
      ground: 0x446e7b, wash: '#5eaeb8',
      pigment: 'saturate(.7) hue-rotate(-12deg)',
      district: {pitch: 0.29, ids: [80,81,80,81,82,83,85,86,87], size: 0.43, aspect: 0.86},
      points: [
        { key: 'autel-amethyste', title: 'Autel d’améthyste', sheet: 'lieux', tile: 13 },
        { key: 'treuil', title: 'Treuil de la mine', sheet: 'lieux', tile: 14, lieu: true },
        { key: 'vasque', title: 'Vasque des profondeurs', sheet: 'lieux', tile: 15 },
        { key: 'pont-des-spores', title: 'Pont des spores', sheet: 'lieux', tile: 16 },
        // Dans une grotte étendue, les bouches sont déjà dessinées aux passages de la paroi.
        { key: 'grotte-isolee', title: 'Grotte de la source', sheet: 'cavernes', tile: 4, lieu: true, zone: false, biome: false }
      ]
    },

    {
      serial: 5, classe: 'forest', name: 'Forêt sombre', active: true, fusion: false,
      poids: { biome: 5, zone: 1, lieu: 0 },
      hotes: { lande: 'zone', marecage: 'zone', zelen: 'zone', glacier: 'hauteur' },
      ground: 0x2a3967, wash: '#1a1e35',
      pigment: 'grayscale(1) sepia(.7) hue-rotate(182deg) saturate(2.1) brightness(.83) blur(.55px)',
      points: [
        { key: 'chene-noir', title: 'Chêne noir', sheet: 'sylves', tile: 4 },
        { key: 'sapiniere', title: 'Sapinière obscure', sheet: 'sylves', tile: 5 },
        { key: 'arche-des-racines', title: 'Arche des racines', sheet: 'sylves', tile: 6 },
        { key: 'etang-de-minuit', title: 'Étang de minuit', sheet: 'sylves', tile: 7 },
        { key: 'chenes-anciens', title: 'Chênaie ancienne', sheet: 'forets', tile: 8 },
        { key: 'bois-muet', title: 'Bois muet', sheet: 'forets', tile: 11 },
        { key: 'sous-bois', title: 'Sous-bois des ombres', sheet: 'forets', tile: 13 },
        { key: 'futaie', title: 'Futaie de la nuit', sheet: 'forets', tile: 15 }
      ]
    },

    {
      serial: 6, classe: 'marecage', name: 'Marécage', active: true,
      poids: { biome: 4, zone: 2, lieu: 0 },
      hotes: { lande: 'zone', forest: 'zone', zelen: 'zone', desert: 'eau' },
      ground: 0x96a681, wash: '#6e7b59',
      district: {pitch: 0.302, ids: [88,89,90,91,94,95,120,121,122,123,120,121,122,123], size: 0.47, aspect: 0.61},
      points: [
        { key: 'pilotis', title: 'Maison sur pilotis', sheet: 'lieux', tile: 21 },
        { key: 'temple-des-lianes', title: 'Temple des lianes', sheet: 'lieux', tile: 22 },
        { key: 'idole', title: 'Idole des fougères', sheet: 'lieux', tile: 23 },
        { key: 'pont-suspendu', title: 'Pont suspendu', sheet: 'lieux', tile: 24 },
        { key: 'observatoire', title: 'Observatoire des lianes', sheet: 'lieux', tile: 20 }
      ]
    },

    {
      serial: 7, classe: 'zelen', name: 'Zelen', active: true,
      // Même pour la cabane, garder un sol de marais autour du bouton.
      poids: { biome: 2, zone: 5, lieu: 0 },
      hotes: { lande: 'eau', forest: 'zone', marecage: 'zone' },
      ground: 0x70827a, wash: '#515a52',
      pigment: 'saturate(.55) brightness(.86)',
      district: {pitch: 0.35, ids: [88,89,90,91,92,93,94,95], size: 0.43, aspect: 0.61},
      points: [
        { key: 'cabane-sorciere', title: 'Cabane de sorcière', sheet: 'confins', tile: 0 },
        { key: 'arbre-aux-lanternes', title: 'Arbre aux lanternes', sheet: 'confins', tile: 1 },
        { key: 'beffroi', title: 'Beffroi englouti', sheet: 'confins', tile: 2 },
        { key: 'arche-du-marais', title: 'Arche du marais', sheet: 'confins', tile: 3 },
        { key: 'cabane-aux-brumes', title: 'Chaumière des brumes', sheet: 'climats', tile: 14 }
      ]
    },

    {
      serial: 8, classe: 'desert', name: 'Désert', active: true,
      poids: { biome: 4, zone: 1, lieu: 0 },
      hotes: { lande: 'moyenne', magma: 'roche' },
      ground: 0xffdb9c, wash: '#deb67e',
      district: {pitch: 0.415, ids: [76,77,78,79], size: 0.72, aspect: 0.5},
      points: [
        { key: 'oasis', title: 'Oasis du voyageur', sheet: 'confins', tile: 4 },
        { key: 'tour-de-turquoise', title: 'Tour de turquoise', sheet: 'confins', tile: 5 },
        { key: 'temple-du-sphinx', title: 'Temple du Sphinx', sheet: 'confins', tile: 6 },
        { key: 'cite-des-dunes', title: 'Cité des dunes', sheet: 'confins', tile: 7 }
      ]
    },

    {
      serial: 9, classe: 'glacier', name: 'Glacier', active: true,
      poids: { biome: 4, zone: 1, lieu: 0 },
      hotes: { lande: 'hauteur', forest: 'hauteur', grotte: 'hauteur' },
      ground: 0xaccfe9, wash: '#527795',
      district: {pitch: 0.38, ids: [116,117,118,119], size: 0.79, aspect: 0.88},
      points: [
        { key: 'refuge-des-cimes', title: 'Refuge des cimes', sheet: 'confins', tile: 8 },
        { key: 'vigie-des-neiges', title: 'Vigie des neiges', sheet: 'confins', tile: 9 },
        { key: 'sanctuaire-de-glace', title: 'Sanctuaire de glace', sheet: 'confins', tile: 10 },
        { key: 'monastere', title: 'Monastère du col', sheet: 'confins', tile: 11 }
      ]
    },

    {
      serial: 10, classe: 'magma', name: 'Magma', active: true,
      poids: { biome: 4, zone: 2, lieu: 0 },
      hotes: { lande: 'roche', forest: 'roche', desert: 'zone', glacier: 'roche', grotte: 'zone' },
      ground: 0x965349, wash: '#8f260f',
      district: {pitch: 0.42, ids: [112,113,114,115,58], size: 0.41, aspect: 0.97},
      points: [
        { key: 'forge', title: 'Forge du brasier', sheet: 'confins', tile: 12 },
        { key: 'autel-des-braises', title: 'Autel des braises', sheet: 'confins', tile: 13 },
        { key: 'pont-de-basalte', title: 'Pont de basalte', sheet: 'confins', tile: 14 },
        { key: 'porte-du-volcan', title: 'Porte du volcan', sheet: 'confins', tile: 15 }
      ]
    },

    {
      serial: 11, classe: 'citadelle', name: 'Citadelle', active: true,
      poids: { biome: 3, zone: 4, lieu: 0 },
      hotes: { lande: 'zone', forest: 'zone', marecage: 'eau', zelen: 'eau', desert: 'zone', glacier: 'hauteur', magma: 'roche' },
      ground: 0x355949, wash: '#187058',
      pigment: 'sepia(.3) hue-rotate(100deg) saturate(.52) brightness(.79)',
      points: [
        { key: 'caserne', title: 'Caserne du rempart', sheet: 'confins', tile: 16 },
        { key: 'cathedrale', title: 'Cathédrale royale', sheet: 'confins', tile: 17 },
        { key: 'porte-des-lions', title: 'Porte des lions', sheet: 'confins', tile: 18 },
        { key: 'citadelle', title: 'Citadelle d’émeraude', sheet: 'confins', tile: 19 }
      ]
    },

    {
      serial: 12, classe: 'throne', name: 'Trône', fixe: true,
      ground: 0x84323e, wash: '#431419',
      points: [
        { key: 'trone-du-lion', title: 'Trône du Lion', sheet: 'confins', tile: 20 },
        { key: 'tour-du-souverain', title: 'Tour du souverain', sheet: 'confins', tile: 21 },
        { key: 'palais-obsidienne', title: 'Palais d’obsidienne', sheet: 'confins', tile: 22 },
        { key: 'trone-de-fer', title: 'Trône de fer', sheet: 'confins', tile: 23 },
        { key: 'palais-vermeil', title: 'Palais vermeil', sheet: 'confins', tile: 24 }
      ]
    }
];
