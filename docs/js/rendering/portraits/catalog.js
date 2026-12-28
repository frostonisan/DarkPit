import { aberrationSprite, cockroachKingVisuals, DEFAULT_DEAD_SPRITE, entityVisuals } from '../../data/entityVisuals.js';

// Poses par cycle aux cadences des planches originales. Les gestes distincts
// sont tirés au sort. Les marges couvrent aussi les projections et particules.
// Seuls les modules des fiches visibles sont importés.
export const portraits = new Map([
  ['aberration-profanee', {
    renderer: () => import('./aberration.js'), idle: 100, special: [100, 325],
    sources: [aberrationSprite, DEFAULT_DEAD_SPRITE],
    left: 296, right: 336, above: 488, below: 52, center: 32,
  }],
  ['alpha-poulet', {
    renderer: () => import('./alphaPoulet.js'), idle: 80, special: [120, 100],
    left: 264, right: 220, above: 448, below: 24, center: -21,
  }],
  ['baliseur-soin', {
    renderer: () => import('./baliseur.js'), idle: 130, special: 150, fps: 25, viewBitmap: true,
    // Marge au-dessus du chapeau et à droite du bâton pour l'étincelle.
    left: 260, right: 344, above: 488, below: 50, center: 0,
  }],
  ['cloporte-commun', {
    // Marche et rire à 25 images/s, roulade sur place à 60 images/s.
    renderer: () => import('./cloporte.js'), idle: 24, special: [120, 552], specialFps: [25, 60],
    left: 236, right: 256, above: 264, below: 16, center: 10, bodyWidth: 476,
  }],
  ['cockroach-king', {
    renderer: () => import('./souverain.js'), idle: 110, special: 260,
    sources: [cockroachKingVisuals.sprite],
    left: 630, right: 630, above: 660, below: 120, center: 60, bodyWidth: 810,
  }],
  ['diarrheux-immortel', {
    renderer: () => import('./immortel.js'), idle: 160, special: 210,
    left: 268, right: 268, above: 388, below: 52, center: -8,
  }],
  ['domingo-lacte', {
    renderer: () => import('./domingo.js'), idle: 48, special: [120, 444], fps: 25,
    sources: [entityVisuals('domingo-lacte').sprite],
    clip: './media/entites/domingo-lacte/creme.webm', clipVariant: 1,
    left: 480, right: 480, above: 450, below: 90, center: 0,
  }],
  ['escargot-coulissant', {
    renderer: () => import('./escargot.js'), idle: 100, special: 100,
    left: 236, right: 352, above: 316, below: 28, center: -4,
  }],
  ['fireling', {
    renderer: () => import('./fireling.js'), idle: 126, special: [306, 252], fps: 60,
    // Au repos, une planche et les déplacements. Chaque geste a ses propres
    // planches, chargées à son approche et libérées à la fin de la séquence.
    sources: ['./media/entites/fireling/animation.webp', './media/entites/fireling/motion.bin',
      './media/entites/fireling/animation-2.webp', './media/entites/fireling/animation-3.webp',
      './media/entites/fireling/animation-4.webp', './media/entites/fireling/animation-5.webp',
      './media/entites/fireling/animation-6.webp'],
    idlePages: 2, variantPages: [5, 4], variantOffsets: [2, 5], viewBitmap: true,
    left: 464, right: 544, above: 592, below: 80, center: -8,
  }],
  ['foudre-fange', {
    renderer: () => import('./foudreFange.js'), idle: 88, special: 420, fps: 30,
    left: 156, right: 180, above: 228, below: 12, center: 6,
  }],
  ['goinfre-vase', {
    renderer: () => import('./goinfre.js'), idle: 75, special: 150, fps: 25,
    sources: ['./media/entites/goinfre-vase/grattage.webp'],
    clip: './media/entites/goinfre-vase/repas.webm',
    left: 116, right: 124, above: 204, below: 16, center: -12,
  }],
  ['grouille-doigt', {
    renderer: () => import('./grouilleDoigt.js'), idle: 420, special: 260, fps: 25,
    // Le cycle au sol utilise une seule pose. La seconde planche ne sert qu'au redressement.
    pages: 2, variantPages: [2], viewBitmap: true,
    left: 148, right: 148, above: 200, below: 20, center: -4,
  }],
  ['jeune-salamandron', {
    renderer: () => import('./salamandron.js'), idle: 50, special: 100, pages: 3,
    // Le jet et les poses du geste sont libérés ensemble au retour au repos.
    variantPages: [3], viewBitmap: true, cpuCanvas: true,
    left: 484, right: 680, above: 592, below: 192, center: -5,
  }],
  ['lance-jarret', {
    renderer: () => import('./lanceJarret.js'), idle: 75, special: 150,
    left: 236, right: 312, above: 550, below: 24, center: 34,
  }],
  ['lezard-louzeux', {
    renderer: () => import('./lezard.js'), idle: 150, special: [200, 200],
    sources: ['./media/entites/lezard-louzeux/animation.webp', './media/entites/lezard-louzeux/queue.bin'],
    left: 876, right: 536, above: 762, below: 88, center: -170, bodyWidth: 1396,
  }],
  ['mimic', {
    renderer: () => import('./mimic.js'), idle: 1, special: 660, fps: 25,
    sources: ['./media/entites/mimic/coffre.webp'],
    clip: './media/entites/mimic/eveil.webm',
    left: 295, right: 295, above: 453, below: 47, center: 0,
  }],
  ['mouche-asticoteuse', {
    renderer: () => import('./mouche.js'), continuous: true, fps: 25,
    left: 320, right: 320, above: 600, below: 40, center: 0,
  }],
  ['pleureuse-transcandee', {
    renderer: () => import('./pleureuse.js'), idle: 176, special: 384, fps: 30,
    sources: ['./media/entites/pleureuse-transcandee/habit.webp',
      './media/entites/pleureuse-transcandee/larmes.webp', './media/entites/pleureuse-transcandee/priere.bin'],
    clip: './media/entites/pleureuse-transcandee/apparition.webm',
    left: 130, right: 130, above: 240, below: 20, center: 2,
  }],
  ['poisson-macabe', {
    renderer: () => import('./poisson.js'), idle: 225, special: 225,
    left: 148, right: 160, above: 156, below: 28, center: 6,
  }],
  ['porc-bas-fond', {
    renderer: () => import('./porc.js'), idle: 60, special: 120,
    left: 464, right: 316, above: 470, below: 30, center: 14,
  }],
  ['precheur-eteint', {
    renderer: () => import('./precheur.js'), idle: 100, special: 360, fps: 30,
    sources: ['./media/entites/precheur-eteint/veille.webp'],
    clip: './media/entites/precheur-eteint/ascension.webm',
    left: 116, right: 128, above: 224, below: 28, center: 10,
  }],
  ['profanateur-engoulmort', {
    renderer: () => import('./profanateur.js'), idle: 200, special: 250,
    left: 588, right: 620, above: 800, below: 52, center: 20,
  }],
  ['sangogne-viperine', {
    renderer: () => import('./sangogne.js'), idle: 120, special: [150, 162, 72, 96], fps: 30,
    sources: [entityVisuals('sangogne-viperine').sprite],
    // Centrer la flaque et laisser la queue déborder devant les griffes.
    left: 500, right: 524, above: 900, below: 124, center: 20,
  }],
  ['torche-noire', {
    renderer: () => import('./torcheNoire.js'), idle: 120, special: 120,
    left: 640, right: 640, above: 920, below: 160, center: 0,
  }],
  ['training-dummy', {
    renderer: () => import('./mannequin.js'), idle: 100, special: [54, 42, 200, 145],
    sources: [entityVisuals('training-dummy').sprite],
    left: 328, right: 458, above: 1062, below: 62, center: 0,
  }],
  ['vers-basique', {
    renderer: () => import('./verCyclope.js'), idle: 100, special: 125, pages: 2,
    // La seconde planche ne sert que pendant le plongeon et la remontée.
    variantPages: [2], viewBitmap: true,
    left: 116, right: 116, above: 152, below: 16, center: -4,
  }],
  ['versa-soufle', {
    // Respiration articulée à 60 i/s. Les poses dessinées restent à 30 i/s.
    renderer: () => import('./versaSoufflet.js'), idle: 480, fps: 60, special: 198, specialFps: [30],
    pages: 3, variantPages: [3], viewBitmap: true,
    left: 736, right: 528, above: 512, below: 48, center: 48, bodyWidth: 904,
  }],
]);

// En boutique, le jonglage rejoint les gestes d’attente à 30 images/s.
// Seule la vente passe à 60 images/s pour la saisie de la pièce.
export const merchantPortrait = {
  renderer: () => import('./merchant.js'), sources: [entityVisuals('seller-coquin').sprite],
  fps: 30, idle: 96, special: [114, 72, 156, 96, 138],
  purchase: { fps: 60, frames: 288 },
  left: 320, right: 320, above: 559, below: 81, center: 0,
};
