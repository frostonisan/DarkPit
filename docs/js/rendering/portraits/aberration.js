// Horreur de chair V3 · dessin fourni pour l’Aberration Profanée.
// Les deux sprites PNG du jeu ont les mêmes repères que les WebP de la démo.
// La vue du Codex fournit les images et pilote les poses à 25 images/s.
const {
    abs,
    min,
    max,
    sqrt,
    hypot,
    sin,
    cos,
    atan2,
    PI,
    floor,
    ceil,
    round
  } = Math,
  D = PI / 180,
  T = PI * 2;
const mix = (a, b, u) => a + (b - a) * u,
  clip = t => max(0, min(1, t)),
  ease = t => clip(t) ** 2 * (3 - 2 * clip(t)),
  win = (t, a, b, c, d) => ease((t - a) / (b - a)) * ease((d - t) / (d - c)),
  mod = (t, p) => t - p * floor(t / p);
const add = ([x, y], u, v) => [x + u, y + v],
  rot = ([x, y], u, v, a) => [x + cos(D * a) * u - sin(D * a) * v, y + sin(D * a) * u + cos(D * a) * v];
const blend = (a, z, t) => [mix(a[0], z[0], t), mix(a[1], z[1], t)],
  ang = (a, b) => atan2(b[1] - a[1], b[0] - a[0]) / D,
  mag = (a, b) => hypot(a[0] - b[0], a[1] - b[1]);
function hash(i, k) {
  let s = Math.imul(i, 9533737) ^ Math.imul(k, 4230871);
  s = Math.imul(s ^ s >>> 15, 44106947);
  return ((s ^ s >>> 14) >>> 0) / 4294967296;
}
function interp(t, pts) {
  let i = 0;
  while (i < pts.length - 4 && t > pts[i + 2]) i += 2;
  let a = pts[i],
    b = pts[i + 2],
    z = clip((t - a) / (b - a));
  function slope(j) {
    if (j < 2 || j >= pts.length - 2) return 0;
    let l = (pts[j + 1] - pts[j - 1]) / (pts[j] - pts[j - 2]),
      r = (pts[j + 3] - pts[j + 1]) / (pts[j + 2] - pts[j]);
    return l * r > 0 ? 2 * l * r / (l + r) : 0;
  }
  return mix(pts[i + 1], pts[i + 3], ease(z)) + (b - a) * z * (1 - z) * ((1 - z) * slope(i) - z * slope(i + 2));
}
function coude(A, B, L, M, k = 1) {
  const d = max(.1, mag(A, B)),
    a = atan2(B[1] - A[1], B[0] - A[0]);
  const h = max(-L, min(L, (d * d + L * L - M * M) / (2 * d))),
    v = sqrt(max(0, L * L - h * h)) * k;
  return [A[0] + h * cos(a) - v * sin(a), A[1] + h * sin(a) + v * cos(a)];
}
const morceaux = {
  // Cage thoracique, nuque et saillies dorsales.
  flanc: [179, 167, 197, 97, 219, 72, 235, 49, 259, 34, 296, 29, 359, 32, 394, 43, 411, 61, 420, 81, 390, 132, 358, 151, 324, 169, 283, 192, 259, 199, 217, 213, 185, 194],
  nuque: [332, 56, 366, 48, 395, 61, 413, 75, 432, 77, 438, 153, 412, 158, 400, 141, 358, 143, 327, 111],
  deltoide: [200, 139, 220, 89, 253, 69, 265, 76, 254, 102, 220, 136, 188, 183],
  dos: [164, 113, 192, 51, 221, 42, 260, 32, 291, 46, 263, 123, 246, 142, 225, 172, 198, 186, 172, 182],
  cote: [214, 133, 259, 105, 321, 80, 360, 114, 339, 164, 293, 180, 254, 199, 230, 202, 221, 189],
  arete: [198, 17, 252, 11, 308, 28, 315, 57, 270, 77, 251, 57, 205, 60],
  dard: [293, 0, 378, 0, 398, 59, 358, 61, 315, 44],
  fouet: [60, 113, 154, 107, 177, 128, 201, 129, 201, 180, 161, 182, 117, 185, 87, 172, 61, 141],
  fibres: [80, 160, 169, 179, 187, 172, 195, 202, 166, 200, 155, 201, 163, 220, 172, 220, 164, 246, 66, 270],
  vrille: [172, 35, 223, 42, 251, 58, 224, 79, 202, 124, 165, 146, 153, 114],
  crane: [399, 30, 447, 17, 496, 28, 519, 85, 503, 120, 474, 121, 455, 120, 444, 117, 433, 102, 410, 96, 400, 78],
  goitre: [407, 81, 438, 91, 452, 104, 448, 118, 444, 133, 437, 137, 429, 121, 409, 115],
  bras: [166, 202, 187, 190, 206, 171, 221, 152, 243, 133, 250, 130, 259, 105, 279, 79, 288, 72, 304, 74, 321, 103, 311, 121, 298, 128, 271, 135, 257, 148, 239, 158, 222, 178, 202, 195, 195, 209, 187, 215, 178, 219],
  epaule: [250, 131, 258, 96, 274, 77, 285, 69, 299, 69, 312, 80, 322, 102, 329, 109, 340, 115, 345, 120, 338, 122, 317, 111, 310, 121, 295, 126, 272, 132, 257, 136],
  avant: [163, 199, 180, 194, 194, 183, 206, 214, 208, 240, 201, 258, 210, 302, 210, 334, 220, 394, 183, 396, 178, 350, 181, 315, 177, 284, 165, 251],
  metacarpe: [181, 337, 210, 342, 216, 371, 216, 383, 211, 394, 190, 396, 177, 386],
  phalange: [187, 370, 193, 370, 192, 389, 191, 406, 184, 412, 183, 400],
  main: [180, 350, 213, 341, 224, 385, 216, 402, 217, 416, 205, 426, 199, 416, 193, 429, 183, 417, 181, 406, 174, 400],
  hautLoin: [307, 155, 337, 143, 341, 209, 335, 228, 341, 247, 326, 268, 298, 246],
  basLoin: [301, 228, 318, 225, 339, 230, 397, 291, 414, 311, 420, 334, 393, 338, 378, 307, 323, 277, 309, 258],
  mainLoin: [378, 310, 399, 308, 417, 324, 438, 370, 422, 423, 396, 393, 362, 363],
  cuisse: [205, 203, 231, 203, 259, 227, 264, 247, 307, 289, 327, 312, 319, 333, 290, 335, 279, 309, 258, 285, 230, 286, 215, 266],
  bassin: [194, 148, 219, 152, 229, 182, 242, 198, 253, 233, 238, 265, 215, 258, 208, 223, 203, 195, 192, 188],
  jarret: [225, 361, 250, 341, 292, 319, 306, 316, 314, 333, 254, 375, 242, 385, 223, 379],
  genou: [282, 297, 307, 297, 325, 313, 321, 333, 308, 337, 295, 322],
  mollet: [224, 362, 246, 357, 260, 366, 276, 404, 285, 430, 255, 433, 229, 394],
  pied: [247, 404, 280, 405, 287, 420, 314, 432, 306, 442, 254, 441],
  attache: [90, 425, 107, 373, 131, 349, 152, 309, 173, 288, 178, 327, 175, 359, 181, 393, 175, 423, 164, 433],
  arriere: [88, 414, 120, 380, 148, 355, 170, 302, 181, 292, 190, 374, 171, 399, 178, 421, 160, 430, 99, 426],
  sol: [0, 394, 97, 410, 139, 416, 181, 417, 196, 425, 228, 425, 249, 430, 286, 431, 305, 437, 342, 424, 370, 423, 407, 422, 425, 417, 450, 407, 481, 430, 512, 432, 567, 428, 567, 459, 0, 459],
  eclabousse: [282, 373, 316, 369, 361, 353, 372, 375, 392, 398, 390, 418, 411, 423, 411, 442, 382, 446, 341, 443, 303, 432],
  bouillie: [441, 123, 459, 117, 489, 116, 499, 117, 510, 132, 516, 152, 505, 179, 498, 208, 495, 222, 483, 252, 472, 241, 453, 237, 441, 221, 435, 169],
  fondBouche: [438, 119, 452, 113, 495, 114, 502, 124, 500, 140, 482, 152, 449, 147, 439, 134],
  fil0: [448, 123, 473, 120, 472, 159, 459, 197, 443, 219, 439, 155],
  fil1: [461, 121, 490, 123, 492, 174, 480, 214, 466, 196],
  fil2: [482, 121, 508, 121, 507, 154, 502, 169, 498, 202, 479, 176],
  morceau0: [451, 132, 472, 130, 476, 155, 466, 173, 447, 164],
  morceau1: [458, 159, 481, 148, 487, 174, 475, 201, 453, 187],
  morceau2: [475, 144, 501, 139, 503, 151, 493, 177, 476, 184],
  morceau3: [450, 151, 462, 151, 480, 162, 467, 193, 457, 209, 448, 197]
};
const amas = {
  // Fragments superposés de la première silhouette.
  ar: [0, 0, 602, 0, 602, 168, 550, 179, 476, 142, 387, 149, 326, 171, 223, 176, 126, 152, 59, 183, 0, 192],
  couronne: [119, 0, 419, 0, 448, 48, 383, 80, 305, 68, 274, 77, 257, 112, 197, 125, 180, 105, 150, 118, 138, 84],
  flancG: [0, 54, 132, 37, 192, 54, 216, 92, 178, 103, 224, 126, 199, 157, 154, 176, 121, 204, 56, 223, 0, 203],
  centre: [117, 118, 209, 90, 249, 65, 283, 45, 310, 50, 341, 37, 386, 27, 408, 40, 395, 75, 360, 100, 372, 135, 308, 151, 259, 147, 217, 165, 141, 178],
  flancD: [361, 30, 441, 18, 601, 39, 602, 204, 541, 201, 471, 225, 416, 208, 385, 166, 369, 141, 345, 124, 355, 88],
  avantG: [9, 200, 102, 164, 156, 144, 204, 154, 249, 139, 251, 183, 217, 218, 276, 254, 244, 268, 133, 250, 76, 237, 0, 213],
  avantD: [298, 162, 346, 146, 393, 135, 420, 167, 472, 161, 501, 191, 572, 197, 594, 238, 542, 263, 457, 266, 404, 274, 361, 256, 316, 223],
  sternum: [199, 202, 224, 176, 252, 171, 286, 144, 307, 138, 352, 157, 340, 175, 315, 187, 275, 208, 319, 215, 366, 239, 357, 291, 296, 276, 232, 252, 211, 228],
  nappe: [0, 174, 70, 208, 123, 227, 175, 236, 231, 253, 274, 270, 316, 267, 367, 262, 438, 259, 487, 247, 603, 208, 603, 327, 0, 327],
  os: [243, 125, 262, 110, 282, 117, 331, 118, 348, 113, 354, 120, 354, 136, 331, 140, 263, 135, 250, 140],
  coteG: [88, 177, 96, 116, 166, 65, 205, 62, 171, 102, 150, 160, 104, 197],
  boulette: [325, 194, 360, 186, 394, 201, 385, 232, 347, 232, 324, 211],
  esquille: [206, 191, 238, 179, 270, 193, 278, 229, 227, 236]
};

// Une seule planche temporaire par portrait, libérée avec son dessinateur.
// On garde une marge transparente autour de chaque découpe pour le filtrage.
function preparerPlanche(vivant, mort) {
  const m = {},
    p = {},
    pieces = [];
  const nu = thorax(vivant);
  const fond = new Set(['flanc', 'nuque', 'dos', 'cote', 'arete', 'fouet', 'fibres', 'vrille', 'bassin', 'arriere', 'hautLoin']);
  const ombre = new Set(['cuisse', 'jarret', 'genou', 'mollet', 'pied']);
  for (const [table, formes] of [[m, morceaux], [p, amas]]) {
    for (const [nom, coord] of Object.entries(formes)) {
      const xx = coord.filter((_, i) => !(i % 2)),
        yy = coord.filter((_, i) => i % 2);
      const x = min(...xx) - 1,
        y = min(...yy) - 1;
      const piece = {
        table,
        nom,
        coord,
        x,
        y,
        w: max(...xx) - x + 1,
        h: max(...yy) - y + 1
      };
      pieces.push(piece);
      if (ombre.has(nom)) pieces.push({
        ...piece,
        nom: nom + '2',
        sombre: true
      });
    }
  }
  const largeur = 1024;
  let u = 0,
    v = 0,
    bas = 0;
  for (const piece of pieces.sort((a, b) => b.h - a.h)) {
    const {
      table,
      nom,
      w,
      h,
      x,
      y
    } = piece;
    if (u + w > largeur) {
      u = 0;
      v = bas;
    }
    table[nom] = [u, v, w, h, x, y];
    u += w;
    bas = max(bas, v + h);
  }
  const planche = surface(largeur, bas);
  const g = planche.getContext('2d');
  const ovales = {
    morceau0: [461, 151, 12, 17],
    morceau1: [470, 172, 13, 19],
    morceau2: [488, 158, 12, 17],
    morceau3: [461, 178, 11, 21],
    fil0: [455, 152, 16, 51],
    fil1: [477, 155, 16, 55],
    fil2: [493, 149, 14, 49],
    boulette: [357, 209, 29, 21],
    esquille: [240, 209, 32, 22]
  };
  for (const {
    table,
    nom,
    coord,
    x,
    y,
    w,
    h,
    sombre
  } of pieces) {
    const [u, v] = table[nom];
    g.save();
    g.translate(u - x, v - y);
    if (ovales[nom]) {
      g.beginPath();
      g.ellipse(...ovales[nom], 0, 0, T);
      g.clip();
    }
    g.beginPath();
    for (let i = 0; i < coord.length; i += 2) g.lineTo(coord[i], coord[i + 1]);
    g.closePath();
    g.clip();
    g.drawImage(table === p ? mort : fond.has(nom) ? nu : vivant, 0, 0);
    g.restore();
    if (sombre) {
      g.save();
      g.globalCompositeOperation = 'source-atop';
      g.fillStyle = '#170e245c';
      g.fillRect(u, v, w, h);
      g.restore();
    }
  }
  return {
    m,
    p,
    planche
  };
}
function surface(w, h) {
  if (typeof OffscreenCanvas !== 'undefined') return new OffscreenCanvas(w, h);
  const v = document.createElement('canvas');
  v.width = w;
  v.height = h;
  return v;
}
// Séparation du bras gauche et reconstruction de la paroi costale une fois au chargement.
const contourBras = [164, 219, 168, 200, 187, 190, 204, 173, 221, 151, 240, 133, 249, 127, 254, 109, 263, 89, 276, 75, 285, 69, 301, 68, 314, 79, 323, 101, 335, 111, 349, 115, 349, 123, 338, 123, 319, 113, 313, 120, 306, 124, 297, 128, 280, 132, 270, 140, 263, 149, 259, 155, 244, 164, 235, 174, 226, 183, 216, 190, 207, 198, 200, 209, 199, 225, 199, 241, 207, 246, 198, 293, 194, 365, 166, 356];
function thorax(img) {
  const v = surface(img.width, img.height),
    g = v.getContext('2d');
  g.drawImage(img, 0, 0);
  g.save();
  g.beginPath();
  for (let i = 0; i < contourBras.length; i += 2) g.lineTo(contourBras[i], contourBras[i + 1]);
  g.closePath();
  g.clip();
  g.clearRect(0, 0, v.width, v.height);
  const trace = (col, w, x, y, u, v, a, b) => {
    g.beginPath();
    g.moveTo(x, y);
    g.quadraticCurveTo(u, v, a, b);
    g.strokeStyle = col;
    g.lineCap = 'round';
    g.lineWidth = w;
    g.stroke();
  };
  const tronc = [193, 173, 198, 135, 224, 79, 277, 49, 342, 58, 355, 124, 290, 179, 248, 203, 220, 210, 210, 222, 210, 187, 195, 181];
  g.beginPath();
  for (let i = 0; i < tronc.length; i += 2) g.lineTo(tronc[i], tronc[i + 1]);
  g.closePath();
  g.clip();
  g.fillStyle = '#0c0211';
  g.fillRect(174, 35, 188, 216);
  g.globalAlpha = .74;
  g.save();
  g.translate(327, 64);
  g.scale(-1.29, 1.21);
  g.drawImage(img, 208, 80, 40, 52, 0, 0, 47, 51);
  g.restore();
  g.globalAlpha = 1;
  for (let i = 0; i < 16; i++) {
    const x = 197 + i * 6,
      y = 145 - i * 3.1 + sin(i) * 8;
    trace('#31051a', 5, x, y + 34, x - 1, y + 18, x + 16, y - 3);
    trace(i % 2 ? '#61122a' : '#410c25', 1.8, x, y + 29, x, y + 18, x + 11, y + 2);
  }
  for (let [i, [x, y, b, d]] of [[221, 171, 240, 200], [230, 157, 254, 192], [241, 145, 266, 185], [252, 136, 281, 178], [267, 131, 296, 167], [277, 122, 309, 156], [289, 116, 317, 147], [296, 107, 326, 138], [306, 103, 333, 130], [316, 98, 345, 120]].entries()) {
    trace('#180212', 9, x, y, x - .5, d - 2, b, d);
    trace('#57132a', 6, x + 1, y, x, d - 4, b, d);
    trace('#ac5a55', 3, x + 1, y + 2, x + 2, d - 3, b, d - 1);
    trace(i < 3 ? '#dda294' : '#fcdcc1', 1.7, x + 4, y + 11, x + 7, d - 5, b - 2, d - 2);
  }
  for (let i = 0; i < 9; i++) {
    const x = 247 + i * 8,
      y = 92 + sin(i * 1.6) * 8;
    trace('#370616', 5, x, y + 24, x + 4, y - 8, x + 13, y - 25);
    trace('#8b2a34', 1.7, x + 1, y + 14, x + 6, y - 9, x + 15, y - 21);
  }
  g.restore();
  // Raccord des extrémités de côtes à la partie cachée par le bras sur l'original.
  g.save();
  g.beginPath();
  const cc = [193, 171, 202, 157, 216, 150, 229, 131, 244, 126, 259, 113, 275, 111, 291, 103, 309, 99, 323, 115, 318, 133, 296, 151, 284, 166, 260, 175, 247, 189, 228, 198, 217, 208, 206, 214, 199, 196];
  for (let i = 0; i < cc.length; i += 2) g.lineTo(cc[i], cc[i + 1]);
  g.closePath();
  g.clip();
  g.fillStyle = '#0c020f';
  g.fillRect(190, 95, 141, 121);
  const lignes = [[199, 174, 225, 199], [210, 162, 236, 198], [222, 152, 246, 193], [237, 144, 256, 186], [251, 135, 267, 181], [268, 126, 280, 174], [281, 115, 293, 164], [292, 108, 308, 156], [300, 100, 317, 147], [314, 98, 332, 135]];
  for (let [i, [x, y, b, d]] of lignes.entries()) {
    let sx = x + 8,
      sy = y + 1;
    trace('#310616', 9, sx, sy, x - 4, d - 16, b, d);
    trace('#61132c', 5, sx, sy, x - 1, d - 17, b, d - 1);
    trace('#ae645c', 3, sx, sy, x + 1, d - 15, b, d - 1);
    trace(i < 3 ? '#a9535c' : '#eda99b', 1.45, sx - 1, sy + 4, x + 1, d - 15, b - 1, d - 2);
    trace('#370315', 1.3, sx - 3, sy + 3, x - 4, d - 15, b - 3, d + 1);
    for (let j = 0; j < 16; j++) {
      let l = hash(j, i);
      g.fillStyle = j % 3 ? '#27011798' : '#e37e7049';
      g.fillRect(round((1 - l) * (1 - l) * sx + 2 * (1 - l) * l * x + l * l * b - 2 + hash(i, j) * 5), round((1 - l) * (1 - l) * sy + 2 * (1 - l) * l * (d - 15) + l * l * d - 1 + hash(i + j, j) * 2), 1, 2);
    }
  }
  for (let i = 0; i < 16; i++) {
    let x = 197 + i * 6,
      y = 179 - i * 4.6 + sin(i * 4.14) * 5;
    trace('#2e051a', 6, x, y + 1, x, y - 13, x + 9, y - 33);
    trace('#661229', 2.4, x, y - 4, x, y - 14, x + 12, y - 35);
    trace('#ae3942', 1, x + 1, y - 7, x + 2, y - 14, x + 7, y - 24);
  }
  g.restore();
  return v;
}
// Mandibule mobile. Dessin en pixels à l'échelle de la tête du sprite.
function mandibule() {
  const v = surface(88, 65),
    g = v.getContext('2d');
  g.translate(-427, -88);
  function pol(col, ...p) {
    g.beginPath();
    for (let i = 0; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]);
    g.closePath();
    g.fillStyle = col;
    g.fill();
  }
  function fil(col, w, ...p) {
    g.lineJoin = g.lineCap = 'round';
    g.beginPath();
    for (let i = 0; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]);
    g.strokeStyle = col;
    g.lineWidth = w;
    g.stroke();
  }
  // Face intérieure de l'arcade.
  pol('#14010d', 436, 103, 449, 107, 458, 119, 471, 123, 486, 121, 489, 114, 499, 119, 505, 129, 502, 140, 493, 146, 482, 145, 470, 141, 455, 139, 446, 133, 440, 121, 432, 115);
  pol('#520715', 441, 109, 453, 111, 462, 122, 499, 123, 502, 129, 497, 136, 464, 134, 446, 123);
  fil('#c12c2c', 2.4, 453, 119, 469, 124, 490, 123, 499, 126);
  for (let [i, [x, y, h, w]] of [[454, 125, 7, 3], [459, 126, 9, 4], [464, 128, 6, 3], [469, 129, 11, 4], [475, 129, 8, 4], [480, 129, 13, 4], [486, 130, 10, 5], [492, 130, 12, 4], [497, 128, 12, 3]].entries()) {
    const dx = 1.2 * sin(2 * i);
    pol('#1d0713', x - w * .72, y, x - w * .47 + dx, y - h, x + 1 + dx, y - h - 2, x + w * .69, y + 1);
    pol('#bc8470', x - w * .46, y, x - .5 + dx, y - h, x + 1 + dx, y - h + .2, x + w * .48, y, x, y + 1);
    fil('#fff3cf', 1.25, x + dx, y - h + 1, x + .61, y - 3);
  }
  // Corps osseux et branche montante.
  pol('#170610', 434, 106, 436, 98, 443, 96, 448, 101, 447, 108, 451, 114, 455, 113, 457, 108, 460, 109, 459, 118, 467, 127, 478, 130, 500, 126, 504, 130, 502, 141, 497, 145, 483, 146, 478, 143, 459, 140, 448, 136, 444, 131, 440, 115);
  pol('#69303b', 436, 104, 438, 99, 443, 99, 446, 102, 444, 110, 451, 119, 456, 116, 460, 121, 469, 128, 485, 132, 501, 129, 501, 137, 496, 143, 482, 143, 476, 140, 461, 140, 448, 133);
  pol('#b17a68', 437, 102, 440, 99, 442, 99, 445, 102, 442, 111, 449, 124, 461, 126, 474, 131, 495, 132, 501, 130, 499, 138, 495, 141, 482, 141, 464, 137, 451, 133, 446, 128);
  pol('#f5d6b7', 440, 101, 444, 101, 441, 109, 446, 121, 453, 127, 461, 129, 477, 133, 494, 134, 500, 131, 497, 137, 487, 140, 469, 136, 452, 132, 446, 126, 442, 116);
  fil('#fff7dd', 1.7, 452, 129, 466, 133, 480, 135, 492, 135, 496, 133);
  fil('#310719', 1.4, 446, 105, 446, 111, 450, 117, 453, 123, 462, 127, 469, 130, 478, 131, 493, 130);
  fil('#731425', 1.5, 455, 117, 458, 124, 469, 128, 475, 131, 490, 132, 499, 129);
  for (let i = 0; i < 53; i++) {
    const x = 450 + hash(i, 90) * 49,
      y = 129 + (x - 450) * .155 + hash(i, 47) * 5 + sin(i * 4);
    g.fillStyle = ['#7b373866', '#f5e1c096', '#54112599', '#fff1d873'][i % 4];
    g.fillRect(round(x), round(y), 1 + i % 2, 1);
  }
  fil('#572234', 1, 465, 129, 463, 131, 467, 135, 465, 138);
  fil('#4d1320', 1, 495, 130, 489, 134, 491, 136, 488, 142);
  fil('#7b0815', 2, 473, 129, 474, 134, 479, 137, 480, 142);
  fil('#c4191e', .9, 473, 132, 475, 135, 480, 137);
  fil('#390018', 1.5, 443, 102, 441, 104, 444, 109, 443, 115);
  fil('#fc8072', 1, 441, 100, 439, 101, 439, 104);
  fil('#a20e19', 1.1, 451, 127, 455, 131, 457, 131, 458, 136);
  return [v, 427, 88];
}
const attaque = t => win(t, 213, 218, 224, 230) + .83 * win(t, 235, 239, 243, 250) + 1.15 * win(t, 261, 265, 275, 285);
function pose(n) {
  const t = n < 150 ? n : n < 300 ? 150 + (n - 150) % 50 : min(350, n - 100);
  const N = (...cles) => interp(n, cles),
    detente = win(n, 200, 216, 281, 300);
  const repos = detente * sin((n - 200) * T / 100);
  const recul = N(0, 0, 146, 0, 151, 1, 154, -9, 156, -8, 160, 9, 163, 6, 171, 8, 178, -3, 181, 4, 191, -1, 200, 0);
  const vacille = N(0, 0, 149, 0, 153, -15, 155, -24, 157, -15, 160, 23, 163, 16, 166, 32, 171, 18, 173, 29, 181, -11, 185, 13, 191, -6, 200, 0);
  // Coups de rein contrariés par la traction des attaches. Les reprises et les ratés ont des durées différentes.
  const accroc = N(0, 0, 76, 0, 80, -3, 87, 1, 94, -3, 98, 4, 104, 0, 108, -3, 115, 3.8, 120, -1, 127, 3, 133, -1, 148, 0, 207, 0, 221, 2.1, 224, 1.9, 227, -3, 230, -1, 235, 1.7, 248, 0, 257, -2.5, 264, 1.5, 266, -1, 278, 2.2, 282, -2, 296, 0, 314, 0, 318, 2, 322, 3, 324, -2, 332, 0, 341, 3, 347, -2, 355, -1.7, 359, -2, 365, 3, 374, 4, 377, 1, 381, 4, 392, 0, 403, 0, 409, 2, 413, -3, 417, 2, 422, 0);
  const tressaut = N(0, 0, 101, 0, 105, -10, 109, 3, 112, -4, 115, 12, 119, 0, 145, 0, 209, 0, 222, 2, 225, -9, 228, 6, 231, -3, 237, 0, 255, 1, 260, -5, 265, 9, 270, 2, 276, 12, 280, -6, 287, 0, 300, 0, 314, -3, 320, 7, 328, -6, 332, 2, 344, 6, 349, 0, 356, -4, 362, 0, 369, 8, 374, -6, 378, 9, 386, -2, 400, 0, 411, 5, 414, -7, 421, 0);
  const S = (...p) => interp(t, p),
    f = t * T / 50,
    sa = sin(f);
  const k = win(t, 50, 82, 325, 342),
    force = win(t, 57, 79, 312, 328),
    solide = win(t, 77, 136, 302, 325);
  const fatigue = win(t, 77, 93, 126, 150) + win(t, 201, 214, 287, 300) + win(t, 303, 310, 319, 327);
  const tremble = (sin(1.93 * t) + .64 * sin(t * 3.4)) * 2.55 * fatigue + .44 * (sin(f * 15) + .62 * sin(f * 27)) * force;
  const batt = S(0, 0, 9, .05, 12, .3, 18, .1, 24, .08, 34, .5, 39, .2, 48, 0, 50, 0, 56, .61, 60, .18, 69, 1, 76, .32, 108, 0, 311, 0, 321, .5, 328, 1, 339, -.3, 344, .12, 350, 0);
  const ouvert = S(0, 0, 54, 0, 63, .12, 68, .08, 80, .47, 89, .63, 99, .54, 108, .69, 114, .73, 134, 1, 307, 1, 318, .82, 324, .62, 330, .18, 336, 0, 350, 0);
  const a = accroc + recul + 1.6 * repos + S(0, 14, 57, 14, 67, -5, 75, -14, 81, -9, 91, 5, 98, 17, 107, -1, 113, -9, 118, 5, 126, -6, 131, 1, 139, -5, 149, 0, 200, 0, 206, -3, 212, -9, 218, 10, 224, 12, 233, -4, 239, 9, 242, 11, 249, 2, 258, -10, 265, 14, 274, 17, 284, 12, 295, -2, 300, 0, 309, 6, 314, -4, 324, 20, 332, 13, 350, 14) + force * (2.35 * sa + .42 * tremble);
  const hx = S(0, 155, 56, 155, 70, 152, 82, 196, 93, 203, 99, 180, 111, 203, 122, 198, 134, 220, 150, 210, 200, 210, 212, 190, 224, 218, 235, 194, 242, 213, 260, 184, 268, 224, 280, 218, 300, 210, 309, 215, 319, 190, 326, 163, 345, 155);
  const hy = S(0, 480, 55, 480, 62, 436, 67, 446, 76, 377, 86, 316, 92, 287, 98, 342, 105, 309, 112, 239, 117, 275, 127, 245, 135, 205, 141, 219, 150, 203, 200, 203, 211, 197, 221, 243, 231, 211, 242, 236, 258, 188, 270, 258, 282, 231, 298, 203, 300, 203, 310, 236, 315, 226, 322, 331, 327, 394, 332, 480, 350, 480);
  const sc = S(0, .62, 61, .62, 80, .89, 95, .99, 121, 1, 315, 1, 325, .87, 331, .7, 343, .62);
  const H = [hx + force * (3 * sin(f * 2) + tremble) + repos * 8 + accroc * 1.65, hy + force * (6 * sa + tremble) + recul * 1.4 + accroc * 1.38 + 7 * detente * (.6 - .6 * cos(f))];
  const tr = (x, y) => rot(H, (x - 210) * sc, (y - 203) * sc, a);
  const P = tr(294, 77),
    B = tr(324, 151),
    C = tr(407, 87),
    Q = tr(276, 151);
  const tilt = tressaut + vacille + detente * (4 * sin(2 * T * n / 100) + 3 * cos(T * n / 100)) + S(0, 25, 60, 25, 72, -21, 82, -14, 89, 6, 100, 35, 111, -26, 120, 23, 126, 6, 137, -14, 142, 8, 150, 0, 200, 0, 208, -13, 213, -28, 218, 24, 226, 31, 234, -13, 239, 19, 247, 29, 253, 5, 259, -31, 266, 25, 271, 39, 281, 24, 293, -7, 300, 0, 310, 17, 315, -21, 322, 27, 328, 49, 335, 15, 350, 25) + 4 * sa + 1.12 * tremble;
  const gorge = attaque(t),
    gonfle = win(n, 148, 153, 155, 161) + detente * (.38 + .34 * sin(f - .36)) + win(t, 201, 211, 213, 219) + win(t, 226, 233, 235, 240) + win(t, 246, 258, 261, 266);
  const pivot = rot(C, 8 * sc, 1 * sc, a + tilt * .15);
  const tete = (x, y) => rot(pivot, (x - 415) * sc, (y - 88) * sc, tilt);
  const bouche = tete(474, 119),
    oeil = tete(458, 81);
  const appui = win(t, 80, 87, 322, 332);
  const poignet = [S(0, 240, 64, 240, 73, 170, 79, 101, 84, 89, 99, 99, 108, 133, 117, 134, 128, 172, 140, 199, 200, 199, 230, 196, 256, 199, 266, 170, 282, 170, 296, 199, 310, 199, 322, 111, 331, 225, 350, 240), S(0, 490, 65, 490, 72, 364, 78, 324, 85, 377, 102, 377, 106, 354, 111, 378, 125, 378, 129, 347, 135, 378, 150, 378, 200, 378, 257, 378, 262, 352, 266, 378, 282, 378, 289, 365, 296, 378, 312, 378, 324, 381, 330, 458, 350, 490)];
  const arrache = win(n, 154, 158, 159, 163) + win(n, 223, 227, 228, 232) + win(n, 313, 316, 318, 321) + win(n, 353, 358, 360, 365);
  poignet[0] -= 13 * arrache;
  poignet[1] -= 27 * arrache;
  const e = coude(P, poignet, 174 * sc, 178 * sc);
  const E = blend(blend(P, poignet, .56), e, win(t, 70, 89, 320, 332));
  const W = poignet,
    A = ang(E, W) - 83;
  const V = [S(0, 345, 65, 345, 77, 379, 83, 446, 90, 456, 104, 448, 115, 421, 135, 391, 150, 399, 200, 399, 210, 379, 218, 428, 231, 430, 242, 435, 249, 425, 260, 379, 266, 445, 287, 445, 299, 399, 303, 399, 316, 444, 324, 444, 333, 321, 350, 345) + force * (8 * sin(f * 2)), S(0, 491, 65, 491, 78, 345, 83, 266, 90, 341, 115, 341, 134, 310, 150, 316, 200, 316, 212, 271, 220, 341, 247, 341, 258, 259, 267, 341, 285, 341, 300, 316, 309, 341, 325, 341, 333, 482, 350, 491) + force * (1 - win(t, 87, 92, 113, 123) - win(t, 213, 219, 248, 255) - win(t, 260, 266, 284, 291) - win(t, 304, 309, 323, 330)) * (8 * sa + 3 * sin(f * 2))];
  const F = blend(blend(B, V, .5), coude(B, V, 91 * sc, 119 * sc), win(t, 69, 79, 321, 330));
  const ampleur = win(t, 105, 141, 305, 322) * (1 - .68 * win(n, 306, 315, 386, 400));
  const griffe = win(n, 157, 160, 163, 172) + win(n, 212, 226, 228, 241) + win(n, 257, 260, 261, 274) + win(n, 309, 313, 314, 319) + win(n, 351, 358, 360, 368) + win(n, 407, 414, 416, 423);
  F[0] += ampleur * (13 + 5 * sin(f)) + 13 * griffe;
  F[1] -= ampleur * 24 + 12 * griffe;
  V[0] += ampleur * 17 + 10 * griffe;
  V[1] -= ampleur * 11 + 45 * griffe;
  const doigts = -22 * griffe + 14 * repos + (mod(ang(F, V) + 115, 360) - 157) * .34 + 5 * sin(f * 2) + gonfle * 18 - gorge * 7;
  const hanche = tr(224, 228);
  const cheville = [S(0, 225, 71, 225, 92, 268, 108, 268, 118, 251, 137, 243, 150, 243, 300, 243, 323, 212, 344, 225), S(0, 436, 68, 436, 90, 374, 121, 362, 150, 362, 300, 362, 324, 388, 335, 436, 350, 436)];
  const genou = coude(hanche, cheville, 127 * sc, 85 * sc, -1);
  return {
    n,
    t,
    f,
    k,
    force,
    tremble,
    ouvert,
    batt,
    solide,
    H,
    a,
    sc,
    P,
    B,
    C,
    Q,
    pivot,
    tilt,
    bouche,
    oeil,
    E,
    W,
    A,
    V,
    F,
    doigts,
    hanche,
    genou,
    cheville,
    gorge,
    gonfle
  };
}

// Les poses sont communes aux fiches visibles. Certains effets utilisent
// la position de départ d’un membre plusieurs images avant la pose courante.
const poses = Array.from({
  length: 525
}, (_, i) => pose(i));
export function createRenderer([vivant, mort]) {
  const {
    m,
    p,
    planche
  } = preparerPlanche(vivant, mort);
  const [os, osX, osY] = mandibule();
  return function draw(c, frame, special, variant) {
    // Repos debout (200–299), puis rejet (300–399) ou effondrement et
    // main (400–524) suivis du réveil et de la chute de la mâchoire (0–199).
    const b = poses[!special ? 200 + frame : variant === 0 ? 300 + frame : (400 + frame) % poses.length];
    const {
      n,
      t,
      f,
      k,
      force,
      tremble,
      ouvert,
      batt,
      solide,
      H,
      a,
      sc,
      P,
      B,
      C,
      Q,
      pivot,
      tilt,
      bouche,
      oeil,
      E,
      W,
      A,
      V,
      F,
      doigts,
      hanche,
      genou,
      cheville,
      gorge,
      gonfle
    } = b;
    const S = (...p) => interp(t, p);
    c.save();
    // L'appui du socle est au milieu de l'ombre, 12 unités sous les pieds.
    c.translate(-274, -447);
    c.lineCap = c.lineJoin = 'round';
    c.imageSmoothingEnabled = true;
    function trait(col, w, ...v) {
      if (w < .05) return;
      c.strokeStyle = col;
      c.lineWidth = w;
      c.beginPath();
      for (let i = 0; i < v.length; i += 2) c.lineTo(v[i], v[i + 1]);
      c.stroke();
    }
    function arc(col, w, x, y, z) {
      if (w < .05) return;
      c.strokeStyle = col;
      c.lineWidth = w;
      c.beginPath();
      c.moveTo(...x);
      c.quadraticCurveTo(...y, ...z);
      c.stroke();
    }
    function o(col, x, y, w, h, ang = 0) {
      if (w < .04 || h < .04) return;
      c.fillStyle = col;
      c.beginPath();
      c.ellipse(x, y, w, h, ang, 0, T);
      c.fill();
    }
    function tile(table, key) {
      if (key === 'mandibule') {
        c.drawImage(os, osX, osY);
        return;
      }
      const [u, v, w, h, x, y] = table[key];
      c.drawImage(planche, u, v, w, h, x, y, w, h);
    }
    function placer(table, id, x, y, X, Y, r = 0, w = 1, h = w) {
      if (w < .006 || h < .006) return;
      c.save();
      c.translate(X, Y);
      c.rotate(r * D);
      c.scale(w, h);
      c.translate(-x, -y);
      tile(table, id);
      c.restore();
    }
    const put = (...v) => placer(m, ...v);
    function membre(id, orig, fin, x, y, h = sc) {
      if (mag(x, y) < .1) return;
      c.save();
      c.translate(...x);
      c.rotate(D * ang(x, y));
      c.scale(mag(x, y) / mag(orig, fin), h);
      c.rotate(-D * ang(orig, fin));
      c.translate(-orig[0], -orig[1]);
      tile(m, id);
      c.restore();
    }
    function ombre() {
      for (let j = 0; j < 4; j++) o('#0a030e32', 275, 439, 287 - j * 29, 28 - j * 4);
      const v = win(t, 54, 96, 318, 342);
      if (v > 0) {
        c.save();
        c.globalAlpha *= v;
        tile(m, 'sol');
        c.restore();
      }
    }
    function jambe() {
      secondeJambe();
      entraves();
      const J = genou,
        L = cheville;
      let pied = [275, 430];
      trait('#0c0410', 31 * sc, ...add(H, 8, -23), ...hanche);
      put('bassin', 210, 203, ...H, a, sc);
      o('#100311', ...L, 11, 8);
      o('#100311', ...J, 13, 12);
      trait('#120512', 24 * sc, ...hanche, ...J);
      trait('#170711', 17 * sc, ...J, ...L, ...pied);
      membre('mollet', [240, 364], [275, 430], L, pied);
      put('pied', 275, 430, ...pied, -3 * saine());
      membre('jarret', [309, 325], [240, 365], J, L);
      membre('cuisse', [221, 224], [310, 320], hanche, J);
      put('genou', 310, 320, ...J, ang(hanche, J) - 47, sc);
      function saine() {
        return sin(f);
      }
    }
    function loin() {
      trait('#0b0310', 18 * sc, ...B, ...F, ...V);
      membre('hautLoin', [324, 151], [318, 237], B, F);
      membre('basLoin', [318, 237], [399, 316], F, V);
      put('mainLoin', 399, 316, ...V, doigts, sc);
    }
    function chair() {
      c.save();
      c.translate(...H);
      c.rotate(D * a);
      c.scale(sc, sc);
      c.translate(-210, -203);
      const r = sin(f * 2) + .32 * sin(f * 4) + .13 * tremble;
      put('fibres', 183, 189, 183, 187, r * 7 + gorge * 22);
      put('vrille', 227, 87, 227, 87, r * 9 + gonfle * 8);
      put('fouet', 194, 162, 194, 162, r * 11 - 10 * gorge, 1 + .08 * sin(f), 1 + .08 * cos(f));
      put('arete', 295, 49, 295, 49, -6 * r + 3 * gonfle);
      put('dard', 359, 48, 359, 48, 6 * r - 7 * gonfle);
      tile(m, 'dos');
      tile(m, 'flanc');
      put('cote', 276, 148, 276, 148, -1.7 * sin(f), 1 + .043 * gonfle + .019 * sin(f), 1 + .056 * gonfle + .015 * sin(2 * f));
      put('nuque', 388, 100, 388, 100, .9 * r, 1, 1 + .09 * gonfle);
      c.restore();
    }
    function pres() {
      trait('#1b0412', 18 * sc, ...P, ...E, ...W);
      const rel = mod(ang(P, E) + 45, 360) - 45;
      membre('bras', [294, 77], [184, 204], P, E);
      put('epaule', 294, 77, ...P, a * .68 + .27 * (rel - 131), sc);
      o('#2b0711', E[0], E[1], 11 * sc, 12 * sc);
      membre('avant', [184, 204], [199, 378], E, W);
      put('main', 199, 378, ...W, A * .35 + sin(f * 2) * 2, sc);
    }
    function crane() {
      c.save();
      c.translate(...pivot);
      c.rotate(D * tilt);
      c.scale(sc, sc);
      c.translate(-415, -88);
      o('#210511', 431, 104, 18, 24);
      put('goitre', 432, 94, 432, 94, 1.2 * tremble, 1 + .045 * gonfle, 1 + .11 * gonfle);
      o('#19000a', 475, 120, 25, 9);
      tile(m, 'crane');
      boucheFermee();
      let voile = .77 * win(t, 50, 60, 71, 80) + .91 * win(t, 94, 98, 101, 107) + .83 * win(n, 151, 154, 156, 159) + .81 * win(n, 235, 237, 239, 241) + .6 * win(n, 281, 283, 284, 286) + .75 * win(t, 208, 211, 213, 217) + .9 * win(t, 256, 260, 261, 265) + win(t, 316, 325, 335, 341);
      if (voile > 0) {
        for (let [x, y, w] of [[458, 81, 5.3], [493, 82, 2.4]]) {
          o('#0d040c', x, y, w * 1.27, w * 1.33);
          o('#fffce8', x, y, w * (1 - .32 * voile), w * (1 - voile));
        }
      }
      c.restore();
    }
    function secondeJambe() {
      const talon = S(0, 270, 81, 270, 91, 298, 106, 291, 115, 321, 142, 331, 312, 331, 325, 299, 350, 269);
      const h = rot(H, 45 * sc, 28 * sc, a);
      const ancre = [talon, 410 - 14 * win(t, 101, 105, 107, 112) - 7 * win(t, 126, 131, 132, 139)];
      const j = [talon - 1 + 4.4 * sin(f - .7), ancre[1] - 59 + 4.5 * sin(f)];
      const k = coude(h, j, 125 * sc, 63 * sc, -1),
        z = sc * .89;
      o('#1005109a', talon + 4, 413, 37 * sc, 6 * sc);
      trait('#0c0412', 28 * z, ...add(H, 17, -20), ...h, ...k);
      trait('#100415', 15 * z, ...k, ...j, ...ancre);
      membre('mollet2', [240, 364], [275, 430], j, ancre, z);
      put('pied2', 275, 430, ...ancre, 1.8 * sin(f - .8), z);
      membre('jarret2', [309, 325], [240, 365], k, j, z);
      membre('cuisse2', [221, 224], [310, 320], h, k, z);
      put('genou2', 310, 320, ...k, ang(h, k) - 47, z);
      o('#100210', ...j, 8 * z, 6 * z);
      arc('#441422', 3, add(j, -2, 7), add(j, -5, 35), add(ancre, -2, -6));
      arc('#743239', 1, add(j, -2, 7), add(j, -7, 37), add(ancre, -4, -8));
      for (let r = 0; r < 3; r++) {
        let p = add(ancre, 6 + r * 8, 0);
        arc('#100310', 3.4 * z, p, add(p, 6, -5), add(p, 10, 1));
        trait('#a97368', 1.4 * z, ...add(p, 6, -2), ...add(p, 10, 1));
      }
    }
    function paquet(avant) {
      const u = ouvert;
      const ouverture = ease(u * 2.7),
        v = 1 - ease((u - .56) / .44);
      const oscill = sin(2 * f + .6) * batt;
      c.save();
      c.translate(269, 432);
      c.scale(.79, .79);
      c.translate(-300, -252);
      if (!avant) {
        if (u < .77) {
          let coule = ease(u / .77);
          // Le sang au pied de la masse demeure au sol quand les os se soulèvent.
          c.save();
          c.translate(300, 259);
          c.scale(1 - .17 * coule, 1 - .42 * coule);
          c.translate(-300, -259);
          if (u > .39) c.globalAlpha *= 1 - ease((u - .39) / .38);
          tile(p, 'nappe');
          c.restore();
        }
        if (u < .74) {
          c.save();
          c.beginPath();
          c.rect(-220, -420, 1080, 685);
          c.clip();
          c.translate(300, 242 + 103 * u);
          c.scale(1 - .33 * u - .026 * batt, max(.1, 1 - 1.33 * u + .066 * batt));
          c.translate(-300, -242);
          c.drawImage(mort, 0, 0);
          c.restore();
        }
      }
      if (u === 0) {
        c.restore();
        return;
      }
      c.beginPath();
      c.rect(-220, -420, 1080, 685);
      c.clip();
      function bloc(n, x, y, dx, dy, r, q = 1) {
        const lq = 1 - (1 - q) * ouverture;
        placer(p, n, x, y, x + dx, y + dy, r, lq, lq);
      }
      if (!avant) {
        bloc('flancD', 438, 145, 65 * u, 276 * u - 25 * sin(PI * u), 24 * u, .9);
        bloc('flancG', 157, 146, -88 * u, 270 * u - 27 * sin(PI * u), -35 * u, .9);
        bloc('ar', 288, 118, -19 * u, 305 * u, 4 * u, .89);
        bloc('couronne', 270, 65, -80 * u, 295 * u - 18 * oscill, -53 * u, .87);
      } else {
        bloc('centre', 305, 97, 32 * u, 255 * u + 4 * oscill, 44 * u, .85);
        bloc('avantG', 148, 189, -64 * u, 145 * u, -19 * u, .96);
        bloc('avantD', 417, 201, 87 * u, 158 * u, 16 * u, .96);
        bloc('sternum', 279, 209, -59 * u, 140 * u - 34 * sin(PI * u), -34 * u, .95);
        bloc('os', 303, 125, 101 * u, 232 * u - 41 * sin(PI * u), 119 * u, .92);
      }
      c.restore();
    }
    function ouvertureM(N) {
      return interp(N, [0, 0, 70, 0, 82, 2, 91, 5, 97, .5, 112, 4, 118, 0, 127, 3, 138, 1, 148, 1, 151, 4, 153, 1, 155, 11, 156, 34, 157, 57, 525, 57]);
    }
    function boucheFermee() {
      if (n < 157) {
        const ang = ouvertureM(n),
          v = clip(ang / 17);
        if (ang > 1.3) {
          const u = rot([441, 103], 34, 26, ang);
          trait('#30000b', 8, ...[462, 119], ...add(u, -11, -4));
          if (n < 155) put('fondBouche', 472, 117, 472, 117, ang * .24, .80, .08 + .58 * v);
        }
      }
    }
    function mandibuleMobile() {
      if (n >= 450 || n < 60) return;
      const racine = rot(pivot, 26 * sc, 15 * sc, tilt);
      if (n <= 157) {
        const ang = tilt + ouvertureM(n);
        if (n > 150) {
          for (let i = 0; i < 3; i++) {
            const ut = rot(racine, (8 + i * 12) * sc, 8 * sc, tilt),
              ub = rot(racine, (8 + i * 13) * sc, 26 * sc, ang);
            if (i === 2 && n > 155) continue;
            trait('#27000b', (4 - i) * sc, ...ut, ...ub);
            trait('#99101c', (2.4 - i * .64) * sc, ...ut, ...ub);
          }
        }
        put('mandibule', 441, 103, ...racine, ang, sc);
        return;
      }
      const q = poses[157],
        charniere = rot(q.pivot, 26, 15, q.tilt),
        a0 = q.tilt + ouvertureM(157);
      const p0 = rot(charniere, 29, 25, a0),
        d = n - 157;
      // Chute libre, rotation, premier rebond et tassement sur les dalles.
      let x = p0[0] + (525 - p0[0]) * min(1, d / 8) + 37 * (1 - (1 - clip((d - 8) / 9)) ** 2);
      let rotat = mix(a0, 322, min(1, d / 8)) + interp(d, [0, 0, 8, 0, 10, 57, 13, 23, 17, 34]);
      let y = mix(p0[1], 413, .98 * clip(d / 8) + .02 * clip(d / 8) ** 2);
      if (d >= 8) y = interp(d, [8, 413, 10.5, 379, 13, 417, 14.5, 411, 16, 419, 18, 418]);
      if (d <= 3) {
        const bord = rot([x, y], -27, -22, rotat);
        for (let i = 0; i < 3; i++) {
          if (d > 2 - i) continue;
          let haut = add(racine, 7 + i * 3, 4),
            bas = add(bord, -2 + i * 3, 3);
          arc('#41000e', 2.2, haut, add(blend(haut, bas, .5), 8 * i, 14), bas);
          arc('#d62b26', 1, haut, add(blend(haut, bas, .5), 8 * i, 14), bas);
        }
      }
      if (d > 3) o('#0b020c8d', x, 434, 30 + 8 * clip(d / 14), 2 + 3 * clip(d / 14));
      c.save();
      c.beginPath();
      c.rect(-90, -50, 900, 490);
      c.clip();
      put('mandibule', 470, 128, x, y, rotat, 1);
      c.restore();
      if (n >= 165 && n <= 175) {
        let u = (n - 165) / 10;
        for (let i = 0; i < 8; i++) {
          let r = 1 + 1.4 * hash(i, 2);
          perle(522 + (i - 4) * 15 * u, 431 - 155 * u * (1 - u) * hash(i, 11), r * (1 - u), 2 * r * (1 - u), i - 3);
        }
      }
    }
    // Un filet s'étire, perle, se rompt et tombe par gravité.
    function perle(x, y, r, h, ang = 0, sombre = 0) {
      if (r < .28 || h < .2) return;
      o('#1c000c', x, y, r * 1.17, h * 1.1, ang);
      o(sombre ? '#6c061b' : '#b30a1b', x, y - .08 * h, r * .83, h * .84, ang);
      if (r > 1) o(sombre ? '#d64542' : '#ffb098', x + .27 * r, y - .32 * h, r * .32, h * .35, ang);
    }
    function sang(pt, l, w, i, vif, flex = 0) {
      let [x, y] = pt;
      l = min(l, 431 - y);
      if (l < 1 || w < .12) return;
      const d = (i % 2 === 0 ? 1 : -1) * sin(2 * f + i * 3.47) * min(l / 20, w * 1.64);
      const p = [x + flex + d, y + l];
      const q = [x + flex * .48 - d * .85, y + l * .47];
      arc('#15000b', w * 1.85, pt, q, p);
      arc(vif ? '#980814' : '#50071d', w, pt, q, p);
      let a = mod(.96 + i * .37 + t / 25, 1),
        b = mod(i * 1.21 + t / 25, 1);
      for (let n of [.15, a * a]) {
        const L = blend(blend(pt, q, n), blend(q, p, n), n);
        trait(vif ? '#ff8b67' : '#a82228', w * .45, L[0] + w * .2, L[1], L[0] + w * .21, L[1] + min(5, l * (1 - n)));
      }
      if (l < 428 - y) {
        perle(...p, w * (.88 + .67 * b), w * (1.1 + 1.79 * b), 0, !vif);
        if (b < .84 && l < 402 - y) {
          let z = clip(b * 1.2);
          perle(p[0] - d * .62 * z, p[1] + z * z * (429 - p[1]), w * (1.13 - .32 * z), w * (1.38 + z * 2.9), 0, !vif);
        }
      }
    }
    function filaments() {
      const tr = (x, y) => rot(H, (x - 210) * sc, (y - 203) * sc, a);
      for (let [i, [x, y, l, w]] of [[249, 177, 106, 1.25], [266, 178, 38, 1.4], [282, 177, 76, .85], [320, 156, 54, 1.3], [336, 130, 87, 1.82], [361, 116, 43, 1], [371, 114, 80, .72], [390, 106, 125, 1.31], [402, 102, 168, 1.6], [414, 102, 82, 1.03]].entries()) {
        sang(tr(x, y), l * (.75 + .17 * sin(f * 2 + i) + .29 * gonfle) * sc, w * sc, i + 6, i === 1 || i === 8, 5 * sin(f + i) + a * .2);
      }
      for (let j = 0; j < 3; j++) sang(add(hanche, 8 + j * 16, 24 + j * 12), 35 + sin(f + j * 2) * 22 + j * 11, 1.5 - .15 * j, j, false);
      sang(add(F, 2, 1), 48 + 13 * sin(f), 1.2, 21, false);
    }
    function morceau(i, pt, r, angle) {
      const b = mod(i, 4),
        [u, v] = [[461, 151], [470, 172], [488, 158], [461, 178]][b];
      o('#31000f', ...pt, r * .8, r * 1.1, angle * D);
      put('morceau' + b, u, v, ...pt, angle, r * .074, r * .067);
    }
    // La masse rouge du sprite sort du crâne. Les lobes continuent de pendre
    // depuis la gencive, même quand les derniers morceaux se détachent.
    function suspension(q) {
      const u = win(q.n, 154, 169, 422, 427);
      const v = win(q.n, 156, 168, 423, 427);
      const largeur = (.75 + .25 * v) * q.sc;
      const rac = rot(q.pivot, 59 * q.sc, 29 * q.sc, q.tilt);
      const chute = .98 + .09 * sin(q.f - .6) + .036 * sin(2 * q.f + .8) + q.gorge * .21 - .155 * q.gonfle;
      let h = (.19 * win(q.n, 154, 156, 423, 427) + .81 * u) * q.sc * chute;
      h = min(h, max(0, (428 - rac[1]) / 131));
      const angle = q.tilt * (.28 - .18 * v) + 2.4 * sin(q.f - .86) + win(q.n, 156, 159, 161, 171) * -12 + q.gorge * 4.4;
      return {
        rac,
        h,
        angle,
        largeur,
        u,
        v
      };
    }
    function lobe(q, j) {
      const {
        rac,
        h,
        angle,
        largeur,
        u
      } = suspension(q);
      const dx = [-20, -3, 14][j] * largeur,
        base = rot(rac, dx, 0, q.tilt * .86);
      const z = h * (1 + .11 * sin(q.f * 2 - 1.6 * j) + .045 * cos(q.f * 3 + j));
      const alpha = angle + 4 * sin(q.f * 1 + j * 1.6) * u;
      return {
        base,
        z,
        alpha,
        bas: rot(base, 0, z * [88, 111, 82][j], alpha)
      };
    }
    function rejet() {
      if (n < 154 || n >= 427) return;
      const {
        rac,
        h,
        angle,
        largeur,
        u,
        v
      } = suspension(b);
      if (h <= .012) return;
      const tr = (x, y) => rot(pivot, (x - 415) * sc, (y - 88) * sc, tilt);
      if (v > .01) {
        for (let i = 0; i < 8; i++) {
          let longueur = [305, 197, 269, 124, 165, 225, 323, 151][i] * v * sc * (.91 + .14 * sin(f + i * 4.8));
          let r = [1.49, 1.31, 1.97, 1.64, 2.1, 1.5, 2.3, 1.18][i];
          sang(tr(439 + i * 8.46, 109 + (i > 1 ? 12 : 3)), longueur, r * v * sc, 15 + i, i % 3 !== 1, tilt * .19 + 4 * sin(f + i * .34));
        }
      }
      const z = clip((n - 153) / 7);
      const ancre = tr(468, 118);
      trait('#29000c', min(21, h * 65), ...tr(450, 117), ...tr(490, 120));
      put('fondBouche', 471, 118, ...tr(471, 118), tilt, largeur, .19 + z * .53);
      // Les trois lobes sont prélevés directement sur le contenu d'origine.
      for (let j of [0, 2, 1]) {
        const {
            base,
            z: H,
            alpha,
            bas
          } = lobe(b, j),
          ax = [456, 476, 493][j];
        const depart = tr(ax, 120);
        trait('#38000b', min(H * 81, 14 * largeur), ...depart, ...add(base, 0, 17 * H));
        put('fil' + j, ax, 121, ...base, alpha, largeur, H * [1.04, 1.17, 1.07][j]);
        if (u > .25) sang(blend(base, bas, .73), u * (63 + 14 * sin(f + j * .5)), 1.64 * u, j + 35, true, alpha * .3);
      }
      put('bouillie', 474, 122, ...rac, angle, largeur, h * .85);
      if (n < 159) return;
      for (let i = 0; i < 5; i++) {
        let j = i % 3,
          {
            base,
            bas,
            z
          } = lobe(b, j);
        let s = mod(n / 25 + i * .224, 1);
        let pt = blend(base, bas, .26 + s * .67);
        let r = z * (2.37 + 3.01 * sin(PI * s));
        morceau(i, add(pt, 4.7 * sin(i * 2 + f), 0), r, 6 * sin(i + f) + angle);
      }
    }
    // Les fragments commencent sur le nodule d'origine et tombent quasi verticalement.
    function lambeau(n0, j, taille, vent) {
      const d = n - n0;
      if (d < 0 || d > 52 || n0 < 159) return;
      const ref = poses[n0],
        l0 = lobe(ref, j);
      const plan = 426 + 7 * hash(n0, j);
      const vie = clip(1 - max(0, d - 23) / 23) * (1 - ease((n - 414) / 13));
      if (l0.z < .1 || vie < .01) return;
      const delai = 5,
        origine = lobe(poses[n0 + delai], j).bas;
      const attache = lobe(b, j).bas;
      let dt = max(0, d - delai),
        sy = 4,
        baseY = origine[1] + 24;
      const contact = (sqrt(max(0, sy * sy + 4.4 * (plan - baseY))) - sy) / 2.2;
      let x = origine[0] + vent * min(dt, contact);
      let y = baseY + dt * (sy + dt * 1.10);
      let r = taille * vie;
      if (d < delai) {
        const u = d / delai;
        x = mix(attache[0], x, ease(u));
        y = mix(attache[1] - 16, max(attache[1] - 6, baseY), ease(u));
        r *= .48 + .52 * u;
      }
      if (dt < contact) {
        if (dt < 3.6) {
          const a = blend(attache, [x, y], .5);
          const w = clip(1 - dt / 3.6);
          if (mag(attache, [x, y]) < 96) {
            arc('#38010d', r * w, attache, add(a, 2, 5), [x, y]);
            arc('#990d17', r * .5 * w, attache, add(a, 2, 5), [x, y]);
            arc('#fb7247', max(0, r * .113 * w), add(attache, 1, 1), add(a, 4, 4), [x + 1, y]);
          }
        }
        morceau(j, [x, y], r, vent * 8 + dt * 10);
        if (r > 7) morceau(3 - j, [x - 4, y - 8], r * .6, dt * 11 - 29);
        if (dt > 2) perle(x - 4 - vent * 2, y - ceil(r * 2.7), r * .21, r * .56, vent * .13);
      } else {
        let rebond = dt - contact;
        o('#4b0112', x, plan + 3, r * 1.64, r * .41);
        placer(p, 'boulette', 360, 210, x, plan - 1, -9, r * .059, r * .032);
        morceau(j, [x, plan - r * .24], r * .57, 77 + vent * 18);
        if (rebond <= 9) for (let k = 0; k < 7; k++) {
          const vx = -5.3 + 10.6 * hash(k + 17, j + 8),
            vy = 5 + hash(k + 2, n0) * 10;
          let z = rebond * (vy - 1.7 * rebond);
          if (z > 0) perle(x + vx * rebond, plan - z, .11 * r + .53, .30 * r + .55, .51 * Math.sign(vx));
        }
      }
    }
    function mare() {
      let v = win(n, 165, 187, 412, 430);
      if (!v) return;
      const crise = win(t, 215, 229, 280, 299);
      for (let i = 0; i < 18; i++) {
        let X = 377 + hash(i, 1) * 145 + crise * 11,
          Y = 429 + hash(i, 37) * 15,
          r = (6 + hash(i, 4) * 37) * v;
        o('#21000c', X, Y, r, 3.8 * v);
        o('#690315', X + 1, Y - 1.6, r * .92, 2.6 * v);
        o('#ba0d19', X - 4, Y - 2.7, r * .48, .86 * v);
        if (i % 2) o('#ffa789', X + 4, Y - 3.1, r * .14, .8 * v);
      }
      put('eclabousse', 349, 431, 382, 435, 2 * sin(f), v * .64, .6 * v * (1 + .14 * sin(f * 2)));
      for (let j = 0; j < 7; j++) {
        const u = mod(n / 25 + .19 * j, 1);
        let z = v * (1 - abs(u * 2 - 1) ** 2);
        if (z < .03) continue;
        let X = 443 + 8 * j,
          Y = 426 + 3 * cos(j);
        perle(X + 12 * u, Y - 21 * z, 2.1 * z, 4 * z, .45);
      }
      for (let i = max(159, n - 52); i <= n; i++) {
        if (i % 25 === 1) lambeau(i, 0, 5.5, -.51);
        if (i % 25 === 14) lambeau(i, 2, 4.3, .73);
      }
      for (let [age, j, r, vx] of [[161, 0, 8, -.4], [164, 1, 12, 1.5], [169, 2, 8, 1.7], [218, 1, 8.4, -.54], [266, 1, 7, .34], [315, 0, 9, -1.7], [317, 1, 13.4, 1.37], [320, 2, 11, 2.27], [324, 1, 9, .13], [338, 2, 12.4, 1.8], [343, 1, 10, 1.28], [346, 0, 10, -1], [363, 2, 11.3, 2.2], [366, 1, 13.2, 1.84], [369, 0, 9, -1.26], [370, 2, 11, 1.35], [374, 1, 11, 2.14], [379, 1, 8, .74], [391, 0, 5, -.43]]) lambeau(age, j, r, vx);
    }
    // La mandibule ne se déplace qu'une fois les doigts refermés.
    function larcin() {
      if (n >= 500) return;
      const cle = (...p) => interp(n, p);
      const serrement = ease((n - 476) / 6),
        prise = ease((n - 478) / 5);
      const x = cle(450, 562, 481, 562, 484, 554, 488, 554, 491, 546, 497, 429, 503, 317, 510, 318),
        y = cle(450, 418, 481, 418, 484, 406, 487, 408, 490, 406, 495, 395, 500, 398, 504, 387, 510, 387),
        r = cle(450, -4, 481, -4, 484, -14, 487, -10, 490, -12, 496, -24, 502, -34, 510, -33);
      const racine = [x, y],
        rel = (u, v) => rot(racine, u, v, r + 4);
      const signe = cle(450, 0, 457, 1, 461, 0, 467, 1, 472, 0, 522, 0);
      const avance = cle(450, 309, 453, 341, 457, 387, 461, 411, 464, 403, 467, 402, 473, 463, 477, 489, 481, 495, 525, 495);
      const haut = cle(450, 371, 455, 367, 460, 355, 464, 358, 468, 361, 473, 352, 476, 365, 481, 394, 525, 394);
      const poignet = blend([avance, haut], rel(-67, -24), prise);
      const paume = blend(add(poignet, 32, 1 - 7 * signe), rel(-35, -29), prise);
      const recul = ease((n - 491) / 12);
      const vu = n >= 451 && n < 499;
      // Phalanges en trois parties, articulées au-dessus et derrière l’os.
      function tendon(a, b, d, k, col) {
        const phi = ang(a, b) * D,
          normal = [sin(phi), -cos(phi)];
        const pt = (s, l) => add(blend(a, b, s), normal[0] * l, normal[1] * l);
        const ombre = col ? '#1e0718' : '#1c010c',
          teinte = col ? '#511429' : '#75121d';
        trait('#0a030e', d + 3, ...a, ...b);
        trait(ombre, d + 1.4, ...a, ...b);
        trait(teinte, d * .9, ...pt(.07, .22), ...pt(.91, .18));
        trait(col ? '#782738' : '#ce4944', d * .51, ...pt(.08, d * .17), ...pt(.92, d * .2));
        trait(col ? '#ab5a5d' : '#f1ae93', d * .26, ...pt(.15, d * .23), ...pt(.79, d * .31));
        trait(col ? '#5c1e39' : '#7d1924', 1.25, ...pt(.08, -d * .29), ...pt(.84, -d * .29));
        if (!col) trait('#fff2d6', 1.05, ...pt(.24, d * .34), ...pt(.52, d * .37));
        for (let i = 0; i < 4; i++) {
          const u = .16 + hash(i, k) * .71;
          trait('#27051595', 1, ...pt(u, -d * .3), ...pt(u + .06, .6));
        }
        o(ombre, ...b, d * .6, d * .55, phi);
        o(col ? '#70293c' : '#af5450', ...pt(.97, d * .1), d * .46, d * .35, phi);
        o(col ? '#ae5f5e' : '#f2ceb4', ...pt(1, d * .2), d * .32, d * .2, phi);
      }
      function ongle(u, v, large, col) {
        let z = ang(u, v) * D,
          d = large * .56;
        const coin = (a, b) => add(blend(u, v, a), sin(z) * b, -cos(z) * b);
        c.beginPath();
        c.moveTo(...coin(0, d));
        c.quadraticCurveTo(...coin(.7, d), ...v);
        c.lineTo(...coin(.22, -d));
        c.lineTo(...coin(-.12, -d * .63));
        c.closePath();
        c.fillStyle = '#160318';
        c.fill();
        trait(col ? '#7b3445' : '#b96c62', d * .85, ...coin(.06, .3), ...coin(.62, d * .21));
        trait(col ? '#cb8478' : '#fbe7c4', 1.4, ...coin(.11, d * .5), ...coin(.58, d * .36));
      }
      function doigt(i) {
        const u = ease((n - 475 - i * .82) / 5.5);
        const courbe = sin(PI * ease((n - 465) / 12)),
          mord = sin(PI * ease((n - 478) / 6));
        const lev = [8, 6, 0, -12][i] * signe;
        const carpe = add(paume, 3 - i * 2, -10 + i * 6);
        const J = blend(add(carpe, 22 - i * .85, -2 + i * 1.7 - 10 * courbe - lev), rel(2 - 9 * i, [-36, -31, -25, -19][i] - 2 * mord), u);
        const K = blend(add(J, 17 - i * .94, 2 + i * 2.7 + 6 * signe - lev * .58 - 6 * courbe), rel(12 - 9 * i, [-17, -10, -7, -4][i]), u);
        const L = blend(add(K, 12 - i, 7 + 2 * i + 6 * courbe + lev * .27), rel(11 - 8.5 * i, [-2, 5, 7, 8][i]), u);
        const tip = blend(add(L, 6 - i * .6, 7 + 3 * courbe), rel(5 - 8 * i, [7, 12, 12, 11][i]), u);
        const w = 9 - i * .33;
        tendon(carpe, J, w, 10 + i, i === 0);
        tendon(J, K, w - .6, 14 + i, i === 0);
        tendon(K, L, w - 2, 18 + i, i === 0);
        ongle(L, tip, w - 2, i === 0);
      }
      if (vu) {
        o('#16031277', poignet[0] + 8, 431, 67, 5.3);
        const pouce = add(paume, 1, 10);
        const pouce1 = blend(add(pouce, 11, 13), rel(-30, 4), serrement);
        const pouce2 = blend(add(pouce1, 18, 4), rel(-9, 11), serrement);
        tendon(pouce, pouce1, 11, 24, 1);
        tendon(pouce1, pouce2, 8, 26, 1);
        ongle(pouce2, add(pouce2, 7, -4), 6, 1);
        doigt(0);
      }
      o('#0b020c8d', x, 434, 38 - prise * 6, 5 - prise);
      put('mandibule', 470, 128, x, y, r, 1);
      if (!vu) return;
      const base = [poignet[0] - 137, 383 + 11 * recul];
      arc('#190415', 21, base, add(poignet, -25, -3), poignet);
      membre('avant', [184, 204], [199, 378], base, poignet, .78);
      membre('metacarpe', [199, 358], [198, 390], poignet, paume, .98);
      for (let j = 1; j < 4; j++) doigt(j);
      for (let i = 0; i < 4; i++) {
        const rac = add(poignet, -10, -8 + i * 4.8);
        arc(i === 1 ? '#e98a72' : '#9a2c37', 1.6, rac, add(poignet, 8, -11 + i * 5.2), add(paume, 1 - i * 2, -9 + i * 6));
        arc('#3c0015', 1, add(rac, -7, 2), add(poignet, 12, -9 + i * 5.2), add(paume, -i * 2, -7 + i * 6));
      }
    }
    function entraves() {
      const prise = win(n, 75, 92, 418, 429);
      if (prise <= 0) return;
      // Les extrémités au sol ne coulissent pas. La courbure traduit le mou de chaque fibre.
      const haut = rot(H, 16 * sc, -16 * sc, a);
      const racines = [105, 124, 138, 150, 159, 171, 177, 185, 197, 213];
      const souplesse = clip((H[1] - 181) / 184);
      const jonction = blend(E, W, .47);
      for (let j = 0; j < racines.length; j++) {
        const att = j > 6 ? add(haut, 3 * j - 19, 10) : blend(E, W, .23 + .055 * j);
        const pied = [racines[j], 426.5 - 2.6 * sin(j * 1.84)];
        const lax = sin(j * 3.23 + f) * 3.2;
        const deflect = 11 + 4 * (j % 3) + souplesse * 30;
        const coude = add(blend(att, pied, .57), deflect + lax + 5 * sin(j * .7 + f), 8 + souplesse * 29);
        const w = prise * [2.4, 1.3, 1.9, 2.2, 3.3, 3.7, 4.4, 2.4, 1.6, 1.5][j];
        const noeud = blend(blend(att, coude, .85), blend(coude, pied, .85), .85);
        arc('#08030e', w, att, coude, pied);
        if (j > 2) arc('#22081a', w * .27, add(att, -.25, 0), add(coude, -.4, 0), pied);
        if (j === 0 || j === 2 || j === 6) {
          const anse = add(pied, -19, 1);
          arc('#08030e', w, noeud, add(pied, -22, -19), anse);
          arc('#1b0717', w * .84, anse, add(pied, -13, 1), pied);
        }
        arc('#0a0210', w * 1.69, noeud, add(pied, 1, -1), add(pied, -7, 1));
        if (j % 3 === 0) arc('#400c20', w * .59, add(noeud, 0, 6), add(pied, 2, 1), add(pied, -2, .6));
        if (j === 0 || j === 4 || j === 7) {
          let u = mod(f / T + j * .37, 1),
            tr = blend(blend(att, coude, u), blend(coude, pied, u), u);
          o('#100311', ...tr, 1.6, 5);
          o('#701529', ...add(tr, .35, -1), .6, 1.5);
        }
      }
      const hautFil = blend(E, W, .64);
      membre('attache', [150, 423], [174, 300], [144, 423], hautFil, .97);
      // Une dernière attache tire sur le poignet plutôt que sur le bassin.
      const priseMain = blend(E, W, .61);
      for (let j = 0; j < 3; j++) {
        let extr = [117 + 19 * j, 423];
        arc('#090410', prise * (2 + j * .51), add(priseMain, j, 0), [W[0] - 22 + 10 * j, 412 + 3 * sin(f + j)], extr);
      }
    }
    // L'abdomen perd des anses entières. Une extrémité lâche avant l'autre.
    function tripes() {
      if (n < 86 || n > 428) return;
      const visc = win(n, 86, 120, 414, 428);
      const rac = (q, off) => rot(q.H, (65 + off) * q.sc, (-28 - off * .45) * q.sc, q.a);
      const ab = rac(b, 0);
      const rouge = ['#10010f', '#360313', '#77051b', '#bd2027', '#fe6853', '#ffdfb4'];
      const lie = ['#0a010f', '#290217', '#580821', '#882039', '#d75149', '#f9b293'];
      function boyau(tab, R, teinte, seed, sec = 1) {
        if (R < .42) return;
        const points = [];
        for (let i = 0; i < tab.length - 1; i++) {
          const a = tab[max(0, i - 1)],
            b = tab[i],
            d = tab[i + 1],
            e = tab[min(i + 2, tab.length - 1)];
          for (let j = 0; j < 4; j++) {
            const u = j / 4;
            const val = k => b[k] + .5 * u * (d[k] - a[k] + u * (2 * a[k] - 5 * b[k] + 4 * d[k] - e[k] + u * (3 * (b[k] - d[k]) + e[k] - a[k])));
            points.push([val(0), val(1)]);
          }
        }
        points.push(tab[tab.length - 1]);
        // Les reflets restent sur le haut des plis.
        const courbe = (col, w, dx, dy, i0 = 0, i1 = points.length - 1) => {
          c.strokeStyle = col;
          c.lineWidth = max(.38, w);
          c.beginPath();
          for (let i = i0; i <= i1; i++) c.lineTo(points[i][0] + dx, points[i][1] + dy);
          c.stroke();
        };
        courbe(teinte[0], R * 2.35, 0, 1.3);
        courbe(teinte[1], R * 2, 0, 0);
        courbe(teinte[2], R * 1.54, R * .12, -R * .13 * sec);
        courbe(teinte[3], R * .82, R * .22, -R * .4 * sec);
        // Brides irrégulières et nervures solidaires de la peau.
        const delta = seed * .417;
        for (let j = 1; j < points.length - 1; j++) {
          let [x, y] = points[j],
            p = points[j - 1],
            q = points[j + 1];
          let angle = atan2(q[1] - p[1], q[0] - p[0]),
            m = sin(angle),
            h = -cos(angle);
          let k = (hash(j + 1, seed) - .55) * 1.62 * R,
            t = hash(seed + 60, j);
          const grain = t > .86 ? '#ffbf95a9' : t > .54 ? '#2d0018a1' : '#45000f55';
          o(grain, x + m * k, y + h * k, .085 * R + .18, t * .17 * R + .21, angle + .18);
          if (hash(seed + 71, j) > .7) {
            const ps = add([x, y], m * R * .83, h * R * .83),
              pi = add([x, y], -m * R * .83, -h * R * .83);
            const pli = add([x, y], h * R * .82, -m * R * .82);
            arc('#2301158e', .87, ps, pli, pi);
            arc('#e15a565c', .75, add(ps, -1, 0), add(pli, -1, 0), add(pi, -1, 0));
          }
        }
        for (let j = 1; j < points.length - 2; j += 2) {
          const u = hash(j, seed),
            v = hash(j + 88, seed),
            [x, y] = points[j];
          if (u > .39) courbe(teinte[4], R * (.15 + .2 * v), R * .35, -R * (.36 + v * .21) * sec, j, j + 1);
          if (u > .77) o(teinte[5], x + R * .36, y - R * .54 * sec, 1.12 * R / 6, .165 * R, -.34);
          if (v > .25) o('#2b04128f', x - R * .29, y + R * .43 * sec, R * .27, R * .16, u * 3.1);
        }
      }
      function anse(debut, rupture, duree, off, taille, hauteur, derive, style) {
        if (n < debut || n > rupture + duree + 23) return;
        const etape = n - rupture,
          evol = win(n, debut, debut + 7, rupture + duree + 4, rupture + duree + 23) * visc;
        if (evol < .04) return;
        const teinte = style % 2 ? lie : rouge;
        const horloge = min(rupture, n);
        const allonge = ease((horloge - debut) / (rupture - debut));
        const q = poses[horloge],
          v = atteinte(q);
        function atteinte(s) {
          return rac(s, off);
        }
        const z = clip(etape / duree),
          d = derive * z * (2 - z);
        const sol = 433 + hash(style, 44) * 9,
          vent = 8 * sin(q.f + style) * allonge;
        const souffle = sin(q.f * 1.6 + off) * 4 + q.gorge * 15;
        const longueur = min(sol - v[1] - 14, 17 + allonge * (hauteur + souffle)),
          w = taille * (.4 + .62 * allonge);
        const boucle = style % 3 === 0 ? [[-10, -.04], [-23, .14], [-16, .38], [3, .43], [8, .59], [-12, .68], [-22, .81], [-14, .96], [5, 1.02], [16, .95], [14, .78], [5, .69], [16, .57], [19, .36], [7, .2], [12, -.03]] : style % 3 === 1 ? [[-15, -.06], [-23, .22], [-10, .38], [8, .35], [18, .41], [14, .61], [-7, .77], [-11, .93], [3, .99], [18, .94], [20, .83], [0, .65], [-9, .51], [-2, .29], [13, .17], [11, -.04]] : [[-12, -3], [-15, .23], [-22, .44], [-11, .54], [1, .44], [12, .46], [16, .62], [1, .7], [-13, .78], [-10, .94], [5, 1], [21, .90], [25, .65], [16, .37], [11, .19], [14, 0]];
        const recroqueville = 1 - ease((etape - duree - .5) / 18);
        const pts = boucle.map(([dx, dy], i) => {
          if (i === 0 || i === 15) dy = -.06;
          const s = i / (boucle.length - 1);
          const retard = 3.0 * (1 - s);
          const chute = max(0, (etape - retard) / duree);
          const y0 = v[1] + dy * longueur;
          const x0 = v[0] + (dx * (style % 3 === 0 ? -1 : 1) * w / 6.5 + vent * dy + 3.71 * sin(i * 1.26 + style + q.f) + .09 * (style % 4 - 1.6) * dy * longueur) * evol;
          const ecrase = clip((y0 + chute * chute * (sol - v[1] + 34) - sol + 12) / 16);
          const relache = ease((etape - retard) / 6);
          const x = x0 + d * relache + ecrase * (s - .5) * 35 * evol;
          const y = mix(y0 + chute * chute * (sol - v[1] + 34), sol - (3 + 15 * (1 - dy) + sin(i * 1.6) * 2.6) * recroqueville * evol, ecrase);
          return [x, min(sol, y)];
        });
        let r = w * evol * (1 - .23 * z);
        if (etape > 0 && etape < 9) {
          const point = atteinte(b);
          const u = 1 - etape / 9;
          arc('#340114', 4.2 * u, point, add(blend(point, pts[15], .5), -3, 5), pts[15]);
          arc('#ba1320', 1.31 * u, point, add(blend(point, pts[15], .5), -3, 5), pts[15]);
        }
        if (etape >= duree - 3) o('#2c0212bf', v[0] + d, sol + 3, 37 * evol, 6 * evol);
        boyau(pts.slice(10), r * .77, lie, style + 3, 1 - z * .36);
        boyau(pts.slice(0, 11), r, teinte, style, 1 - z * .28);
        if (r > 2) {
          for (let i of [0, 15]) {
            const [x, y] = pts[i];
            morceau(style + i, [x, y + 1.6], r * .98, style * 15 + 4 * sin(f));
            perle(x + 1.8, y + 5.4, r * .31, r * .65);
          }
          morceau(style + 1, pts[5], r * .83, style * 71 + etape * 3);
          if (etape > 1 && etape < duree - 1) {
            let bout = pts[15],
              centre = add(bout, 4 + 4 * cos(f), -min(31, etape * 5));
            arc('#280415', 2.52, bout, add(bout, -5, -11), centre);
            arc('#8c172e', .99, bout, add(bout, -5, -10), centre);
          }
          if (n >= rupture - 14 && etape < duree - 1) sang(pts[10], min(32, 12 + 9 * sin(f + style)), r * .24, style, true);
          for (let j of [1, 6, 9, 13]) {
            const u = (j * 31 + style) % 4;
            o(teinte[2], ...pts[j], r * (.88 + .09 * u), r * .71, j);
            o(teinte[4], ...add(pts[j], r * .18, -r * .38), r * .47, r * .185, j * .83);
            o(teinte[5], ...add(pts[j], r * .15, -r * .45), r * .18, r * .105);
          }
        }
        if (etape >= duree - 3 && etape <= duree + 7) {
          let m = etape - duree + 3;
          for (let j = 0; j < 7; j++) {
            const h = m * (4.7 + hash(j + 2, style) * 11 - 1.6 * m);
            if (h > 0) perle(v[0] + d + 10 * (j - 3) + m * (j - 3) * 1.3, sol - h, 1.14 + hash(j + 1, 74) * 1.8, 4, .32 * (j - 3));
          }
        }
      }
      function debris(date, off, vx, r, s) {
        const u = n - date;
        if (u < 0 || u > 36) return;
        const src = rac(poses[date], off),
          j = max(0, u - 4);
        const sol = 431 + hash(date, 17) * 10,
          contact = (sqrt(49 + 4.4 * (sol - src[1] - 16)) - 7) / 2.2;
        const X = src[0] + vx * min(j, contact);
        const Y = u < 4 ? mix(rac(b, off)[1], src[1] + 16, u / 4) : src[1] + 16 + j * (7 + j * 1.10);
        if (j < contact) {
          const ep = r * (.33 + .67 * ease(u / 4)) * visc;
          if (j < 4) {
            const racine = rac(b, off);
            trait('#3c0014', (4 - j) * 1.44, ...racine, X, Y);
            trait('#bc1e25', max(.5, 2.4 - j * .53), ...racine, X + .5, Y);
          }
          if (s % 2 === 0) placer(p, 'boulette', 357, 209, X, Y, 35 + j * 13, .035 * ep, .045 * ep);
          morceau(s, [X, Y], ep * .77, j * 12 + s * 66);
          if (ep > 6) perle(X - 1.6 * vx, Y - 2.1 * ep, .23 * ep, .52 * ep, vx * .08);
        } else {
          const delta = j - contact,
            v = visc * ease((15 - delta) / 13);
          if (v < .04) return;
          o('#440314', X, sol, 1.6 * r * v, .54 * r * v);
          placer(p, 'boulette', 357, 209, X, sol - r * v * .37, 7, r * v * .046, r * v * .024);
          for (let k = 0; k < 4; k++) {
            const h = delta * (12 - 1.86 * delta - k * 1.3);
            if (h > 0) perle(X + delta * (k - 1.4) * 3.1, sol - h, r * .16, r * .34, k - .8);
          }
        }
      }
      // Petit paquet encore retenu contre l'abdomen.
      const z = visc * (1 + .14 * sin(f) + .38 * gonfle);
      const organe = [[-32, -1], [-28, 13], [-9, 24], [9, 9], [18, 10], [20, 23], [6, 33], [-6, 28], [-1, 13], [25, -3]].map(([x, y]) => add(ab, x * sc, y * z * sc));
      boyau(organe, 5.4 * z, lie, 9);
      if (visc > .2) {
        morceau(3, add(ab, -10, 11 * z), 11 * z, 18 + 3 * saillie());
        morceau(1, add(ab, 9, 7 * z), 7 * z, -15 + sin(f) * 8);
      }
      function saillie() {
        return sin(2 * f);
      }
      anse(92, 118, 12, 16, 5.1, 59, 38, 1);
      anse(132, 158, 13, 19, 6.6, 94, 34, 2);
      anse(152, 176, 12, -16, 5.4, 85, -31, 3);
      anse(204, 228, 14, 24, 5.52, 68, 31, 4);
      anse(243, 262, 13, -12, 4.76, 51, -23, 5);
      anse(304, 320, 13, 20, 7.15, 105, 43, 6);
      anse(323, 344, 12, -17, 5.78, 81, -25, 7);
      anse(347, 366, 11, 28, 6.44, 103, 39, 8);
      anse(361, 378, 11, -7, 5.2, 68, -19, 9);
      anse(400, 414, 10, 9, 6.2, 75, 25, 10);
      for (let [j, [date, x, v, r]] of [[101, 26, 2, 7], [114, -11, -1, 8], [130, -16, .5, 6], [150, 18, 1.8, 8], [161, -22, -1.7, 11], [166, 31, 1.6, 9], [177, 2, 2.1, 7], [213, -14, -2, 7], [227, 21, 2.3, 9], [232, 27, -.8, 5], [251, 6, 1.2, 7], [266, -18, -.9, 8], [271, 28, 2.6, 5], [312, 18, .8, 6], [317, -22, -2.33, 9], [322, 15, 2.8, 13], [326, -11, -2.4, 7], [339, 24, 2.6, 9], [341, -2, -1.57, 8], [349, 22, 1.36, 9], [361, -14, -1, 10], [365, -2, -3, 8], [367, 14, 1.9, 14], [373, 27, 3, 7], [377, 4, -2, 9], [380, 13, .83, 6], [404, -19, -1, 9], [411, 22, 1.6, 11], [415, -26, -.72, 7]].entries()) debris(date, x, v, r, j);
    }
    ombre();
    if (n >= 450) larcin();
    paquet(false);
    if (t >= 60 && t < 331) {
      c.save();
      c.beginPath();
      c.rect(-142, -126, 1100, 565 - 65 * ease((t - 324) / 7));
      c.clip();
      if (t >= 74 && t < 330) jambe();
      loin();
      chair();
      filaments();
      tripes();
      crane();
      pres();
      c.restore();
      rejet();
    }
    mare();
    mandibuleMobile();
    paquet(true);
    c.restore();
  };
}
