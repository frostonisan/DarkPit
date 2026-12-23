// Sangogne vipérine · adaptation de la Dionée V5 fournie pour le Codex.
// Le PNG du jeu conserve les 896 × 863 pixels et les contours de la source.
// Chaque phase retrouve la pose de repos. Le Codex choisit le geste et la date.
const gestes = ['affut', 'venin', 'morsure', 'parade'];
// Temps local en secondes, comme dans les courbes de la V5.
const durees = {
  affut: 5,
  idle: 4,
  venin: 5.4,
  morsure: 2.4,
  parade: 3.2
};
const {
  sin,
  cos,
  hypot,
  atan2,
  PI,
  min,
  max,
  floor,
  ceil,
  abs,
  sqrt
} = Math;
const T = 2 * PI,
  D = PI / 180,
  cl = v => max(0, min(1, v)),
  mix = (a, b, t) => a + (b - a) * t,
  S = v => cl(v) ** 2 * (3 - 2 * cl(v)),
  ramp = (x, a, b) => S((x - a) / (b - a)),
  gate = (v, a, b, c, d) => ramp(v, a, b) * ramp(v, d, c),
  mod = (t, p) => t - p * floor(t / p);
const add = ([x, y], a, b) => [x + a, y + b],
  rot = ([x, y], u, v, a) => [x + cos(a) * u - sin(a) * v, y + sin(a) * u + cos(a) * v],
  blend = (a, b, f) => [mix(a[0], b[0], f), mix(a[1], b[1], f)],
  ang = (a, b) => atan2(b[1] - a[1], b[0] - a[0]),
  len = (a, b) => hypot(a[0] - b[0], a[1] - b[1]);
function hash(i, k = 0) {
  let s = Math.imul(i, 12340967) ^ Math.imul(k, 1718491);
  s = Math.imul(s ^ s >>> 15, 14046347);
  return ((s ^ s >>> 14) >>> 0) / 4294967296;
}
function curve(t, keys) {
  let i = 0;
  while (i < keys.length - 4 && t > keys[i + 2]) i += 2;
  const a = keys[i],
    b = keys[i + 2],
    z = cl((t - a) / (b - a));
  function slope(j) {
    if (j < 2 || j >= keys.length - 2) return 0;
    let l = (keys[j + 1] - keys[j - 1]) / (keys[j] - keys[j - 2]),
      r = (keys[j + 3] - keys[j + 1]) / (keys[j + 2] - keys[j]);
    return l * r > 0 ? 2 * l * r / (l + r) : 0;
  }
  return mix(keys[i + 1], keys[i + 3], S(z)) + (b - a) * z * (1 - z) * ((1 - z) * slope(i) - z * slope(i + 2));
}
// Passage à quatre appuis, arrêt, pivot de la nuque et relèvement.
// Les extrémités des clips partagent la pose de référence de Dionée.
function embuscade(u) {
  const t = u,
    at = (...keys) => curve(t, keys);
  const a = .2 * T * t,
    br = sin(a * 3),
    slow = sin(a),
    drift = 1 - cos(a);
  const bas = at(0, 0, .24, -.064, .48, .11, .73, .47, 1.18, 1, 1.35, 1.066, 1.65, .986, 2.13, 1.02, 2.57, .96, 2.93, 1.025, 3.3, 1, 3.52, 1.128, 3.68, 1.045, 4.14, .16, 4.31, -.069, 4.61, .043, 5, 0);
  const poids = gate(t, .38, 1.15, 3.52, 4.31);
  const pivot = at(0, 0, .57, .15, .86, -.025, 1.29, 0, 2.82, 0, 3.28, -.38, 3.64, -.53, 4.09, 1, 4.36, .62, 4.61, -.17, 5, 0);
  const cap = at(0, 1, .26, .95, .49, .1, .57, -.03, .82, -.96, 1.14, -1, 2.86, -1, 3.02, -.94, 3.31, -.06, 3.48, .014, 3.65, .096, 3.95, .96, 4.15, 1, 5, 1);
  const elan = gate(t, 3.39, 3.65, 3.7, 4.16);
  const regarde = gate(t, 1.32, 1.85, 2.62, 3.04);
  const x = at(0, 0, .24, 7, .54, -39, .85, -125, 1.24, -176, 1.47, -169, 1.94, -177, 2.36, -173, 2.86, -186, 3.06, -170, 3.33, -121, 3.55, -98, 3.7, -88, 3.99, 13, 4.18, 56, 4.46, -5, 4.72, 3, 5, 0);
  const y = at(0, 0, .184, -11, .38, 9, .72, 91, 1.22, 226, 1.34, 236, 1.66, 205, 1.97, 202, 2.32, 208, 2.67, 198, 2.92, 206, 3.14, 179, 3.38, 161, 3.54, 176, 3.64, 168, 4.02, 6, 4.23, -64, 4.53, 4, 4.75, -3.5, 5, 0);
  const tilt = D * at(0, 0, .26, -6, .49, 0, .8, -7, 1.19, -21, 1.52, -12, 1.79, -13, 2.05, -10, 2.47, -13, 2.68, -9, 2.93, -11, 3.29, -4, 3.49, 4, 3.73, -3, 4.1, -13, 4.34, -5, 4.56, 4.5, 5, 0);
  let gape = at(0, .3, .28, .16, .53, .27, .87, .15, 1.28, .07, 1.74, .22, 2.16, .19, 2.57, .24, 2.89, .12, 3.16, .33, 3.43, .54, 3.64, .31, 4.15, .52, 4.51, .19, 4.84, .32, 5, .3);
  const blink = max(gate(t, .73, .794, .812, .92), gate(t, 2.16, 2.218, 2.252, 2.322), gate(t, 3.75, 3.798, 3.82, 3.91), gate(t, 4.42, 4.49, 4.504, 4.61));
  const sx = -59 * bas + 36 * pivot - 6 * regarde + 9 * elan + 3 * slow;
  const sy = 96 * bas - 41 * pivot + 3 * br - 17 * gate(t, 3.98, 4.19, 4.29, 4.5);
  const hx = at(0, 0, .23, 13, .83, -8, 1.3, 12, 1.87, 8, 2.65, 3, 3.38, 23, 3.64, 31, 3.95, 6, 4.18, -10, 4.52, 5, 5, 0);
  const hy = at(0, 0, .22, 2, .56, -9, 1.22, 17, 1.52, 14, 2.07, 18, 2.63, 12, 3.24, 21, 3.5, 32, 3.84, -9, 4.18, -29, 4.45, 7, 5, 0);
  const press = gate(t, .56, 1.02, 3.54, 3.96),
    garde = gate(t, 1.18, 1.39, 3.19, 3.68);
  const regard = gate(t, .18, .51, .55, .72) + gate(t, 2.895, 3.36, 3.69, 3.99);
  return {
    pi: 'affut',
    u,
    b: -3,
    p: -3,
    f: -3,
    a,
    x,
    y,
    tilt,
    roll: 0,
    fan: 0,
    gape,
    blink,
    sx,
    sy,
    hx,
    hy,
    bow: bas,
    paw: 0,
    br,
    slow,
    drift,
    hit: 0,
    prep: 0,
    roar: 0,
    load: 0,
    shake: 0,
    vise: 0,
    sac: 0,
    recover: 0,
    recoil: at(0, 0, .54, .39, .91, -.085, 1.27, .48, 1.71, 0, 3.64, 0, 4.02, -.58, 4.32, .68, 4.81, 0),
    scale: 1 + .058 * regard + .026 * poids,
    bas,
    cap,
    poids,
    pivot,
    regard,
    press,
    garde,
    elan,
    regarde
  };
}
function pose(u, pi) {
  if (pi === 'affut') return embuscade(u);
  const p = pi === 'parade' ? u : -3,
    b = pi === 'morsure' ? u : -3,
    f = pi === 'venin' ? u : -3;
  const at = (t, ...keys) => curve(t, keys),
    pulse = (t, a, w) => Math.exp(-((t - a) ** 2) / w ** 2);
  const a = u * T * 4 / durees[pi],
    br = sin(a * (pi === 'venin' ? 3 : pi === 'idle' ? 2 : 1)),
    slow = sin(a),
    drift = 1 - cos(a);
  const prep = at(b, 0, 0, .4, .7, .69, 1, .85, 0) + at(f, .16, 0, .69, .52, .9, .72, 1.24, .05, 1.88, .8, 2.035, 0);
  const hit = at(b, .66, 0, .79, .27, .898, 1, 1.02, .92, 1.16, .65, 1.56, .02, 1.8, -.045, 2.4, 0) + at(f, 1.895, 0, 1.99, .53, 2.07, 1, 2.16, .86, 2.32, .93, 2.48, .78, 2.89, .25, 3.55, 0);
  const load = at(p, 0, 0, .44, 1, .84, 0);
  const roar = at(p, .42, 0, .88, 1, 1.13, .91, 1.5, 1, 1.79, .93, 2.1, 1, 2.59, .18, 2.78, .02, 3.2, 0);
  const shake = gate(p, .89, 1.04, 2.06, 2.43);
  const vise = gate(f, .02, .71, 2.55, 3.76),
    sac = at(f, .52, 0, .92, .3, 1.42, .59, 1.92, 1, 2.12, .21, 2.4, 0);
  const recover = gate(f, 2.4, 2.93, 3.07, 3.94);
  const idle = pi === 'idle' ? 1 : 0,
    sniff = idle * (pulse(u, 1.42, .19) + .68 * pulse(u, 1.92, .17));
  let x = 9 * slow - 4 * br + sniff * 17 - 38 * prep + 149 * hit - 24 * load + 36 * roar + shake * (4 * sin(42 * p) + 13 * sin(9 * p)) + 18 * vise - 31 * sac + 18 * recover;
  let y = 7 * br + 6 * drift + sniff * 8 + 49 * prep + hit * (pi === 'morsure' ? 100 : 71) + 47 * load - 38 * roar + shake * (4 * sin(53 * p) + 7 * sin(13 * p)) + at(f, .1, 0, .83, 8, 1.31, -34, 1.9, -51, 2.13, 0, 2.8, 29, 3.7, -9, 4.32, 27, 5.4, 0);
  let tilt = 2.3 * br + 4 * slow + sniff * 4 + 9 * prep + (pi === 'morsure' ? 16 : 10) * hit + 12 * load - 14 * roar + shake * (1.6 * sin(35 * p) + 7 * sin(9 * p)) - 14 * sac + 10 * recover;
  let roll = slow * .3 + shake * .45 * sin(7 * p) - .74 * vise - prep * .42;
  // Les nervures commencent à bouger à la racine. Le bord suit avec un retard et rebondit.
  let fan = at(f, .93, 0, 1.035, .13, 1.23, 1.05, 1.37, .91, 1.53, .975, 1.88, .93, 2.09, 1, 2.39, .96, 2.94, .88, 3.41, .84, 3.86, .52, 4.24, .065, 4.43, 0, 4.57, .026, 4.85, 0) + at(p, .43, 0, .54, .08, .8, 1, .94, .87, 1.17, .975, 1.61, .95, 2.07, 1, 2.41, .82, 2.78, .11, 2.96, 0) + at(b, .68, 0, .95, .46, 1.08, .38, 1.68, .016, 1.94, 0);
  let gape = .3 + .085 * br + .035 * slow + .21 * sniff;
  if (pi === 'parade') gape = at(p, 0, .3, .43, .018, .8, 1.09, 1.23, .96, 1.53, 1.1, 1.85, .87, 2.04, 1.06, 2.51, .06, 2.76, .18, 3.2, .3) + .038 * sin(33 * p) * shake;
  if (pi === 'morsure') gape = at(b, 0, .3, .31, 0, .65, .59, .83, 1.17, .88, 1.11, .94, 0, 1.035, 0, 1.21, .22, 1.38, .03, 1.75, .11, 2.4, .30);
  if (pi === 'venin') gape = at(f, 0, .3, .68, .03, .94, .08, 1.32, .73, 1.6, .38, 1.87, .13, 2.01, .92, 2.21, 1, 2.4, .82, 2.63, .32, 2.97, .56, 3.4, .19, 3.81, .11, 4.3, .24, 4.62, .09, 5.4, .3);
  const blink = max(idle * gate(u, 2.62, 2.7, 2.735, 2.875), gate(b, .89, .93, .97, 1.07), gate(p, .25, .355, .39, .59), gate(f, .56, .63, .66, .77), gate(f, 2.345, 2.39, 2.45, 2.6), gate(f, 4.04, 4.15, 4.21, 4.34));
  let bow = prep * .9 + hit * .72 + load - roar * .7 - .83 * sac + .56 * recover;
  let sx = br * 4 + slow * 4 - 18 * prep + hit * 63 - 13 * load + roar * 15 + 10 * vise - 10 * sac;
  const appui = idle * gate(u, .16, .84, 1.32, 1.91);
  sx += 8 * appui;
  x += 4 * appui;
  y -= 6 * appui;
  let sy = br * 5 + drift * 2 + bow * 24 - 8 * appui + 4 * idle * gate(u, 1.58, 1.74, 1.78, 2.02),
    hx = slow * 5 + 19 * hit - 12 * prep + 4 * roar,
    hy = br * 3 + 13 * bow;
  let paw = at(p, .46, 0, .96, 1, 1.39, .75, 1.86, .94, 2.38, 0) + at(b, .18, 0, .61, .75, .93, .05, 1.06, 0) + at(f, .78, 0, 1.23, .38, 1.79, .64, 2.057, 0);
  let recoil = at(p, .4, 0, .75, -1, 1.18, .36, 1.6, 0, 2.1, 0, 2.55, 1, 2.92, -.13, 3.2, 0) + at(b, .64, 0, .86, -1, 1.16, .83, 1.53, -.2, 2, 0) + at(f, .9, 0, 1.22, -.39, 1.55, .14, 1.8, 0, 2.01, -1, 2.29, .34, 2.69, .55, 2.97, -.11, 3.3, 0, 4.24, .45, 4.71, 0);
  return {
    pi,
    u,
    b,
    p,
    f,
    a,
    x,
    y,
    tilt: tilt * D,
    roll,
    fan,
    gape,
    blink,
    sx,
    sy,
    hx,
    hy,
    bow,
    paw,
    br,
    slow,
    drift,
    hit,
    prep,
    roar,
    load,
    shake,
    vise,
    sac,
    recover,
    recoil,
    scale: 1 + .16 * hit + .055 * roar + .048 * vise
  };
}
// Polygones de découpe dans le repère du sprite. Les attaches se recouvrent sous les articulations.
const sol = [0, 635, 179, 650, 210, 647, 236, 651, 290, 654, 320, 659, 350, 636, 400, 646, 450, 650, 539, 635, 605, 639, 698, 637, 820, 629, 895, 665, 895, 862, 0, 862];
const bord = [227, 843, 239, 818, 253, 797, 266, 785, 251, 779, 287, 760, 310, 745, 273, 746, 296, 730, 343, 719, 315, 709, 372, 705, 350, 693, 405, 699, 375, 676, 427, 686, 408, 666, 453, 679, 427, 651, 491, 673, 458, 645, 530, 664, 586, 661, 625, 671, 650, 667, 682, 655, 700, 647, 731, 610];
const jambeLoin = [543, 415, 567, 425, 570, 498, 498, 536, 475, 540, 435, 558, 432, 564, 461, 570, 527, 608, 523, 625, 486, 641, 466, 664, 384, 661, 416, 646, 461, 618, 463, 612, 429, 609, 428, 650, 403, 650, 416, 606, 396, 603, 394, 651, 368, 650, 367, 578, 367, 540, 406, 519, 446, 495, 478, 470, 510, 453, 510, 433];
const jambe = [564, 395, 605, 419, 629, 460, 606, 529, 596, 542, 548, 553, 551, 561, 590, 587, 635, 606, 632, 631, 643, 673, 606, 674, 563, 666, 577, 646, 586, 627, 575, 610, 530, 598, 481, 586, 462, 560, 477, 517, 505, 478, 536, 435];
const loin = [324, 307, 365, 301, 357, 416, 344, 416, 337, 465, 321, 508, 305, 489, 283, 535, 266, 559, 254, 508, 237, 514, 216, 532, 239, 555, 252, 569, 235, 607, 229, 585, 213, 561, 205, 565, 224, 598, 235, 620, 207, 618, 195, 599, 197, 628, 180, 634, 143, 608, 162, 528, 189, 476, 278, 425, 284, 365];
const buste = [288, 248, 396, 189, 488, 237, 492, 249, 513, 233, 538, 251, 603, 229, 714, 237, 710, 277, 651, 286, 750, 299, 805, 399, 795, 484, 746, 479, 718, 491, 674, 503, 605, 473, 583, 447, 561, 430, 531, 437, 507, 436, 478, 429, 473, 485, 434, 489, 424, 456, 431, 433, 423, 396, 391, 404, 370, 441, 360, 427, 343, 417, 339, 473, 331, 462, 323, 405, 298, 392];
const bras = [379, 322, 414, 305, 465, 323, 470, 355, 440, 397, 460, 400, 436, 427, 467, 444, 449, 479, 429, 487, 448, 496, 427, 507, 446, 522, 412, 533, 410, 549, 406, 566, 401, 565, 397, 546, 376, 556, 356, 565, 337, 575, 329, 639, 320, 659, 319, 592, 311, 613, 313, 643, 317, 684, 308, 691, 288, 663, 291, 698, 278, 700, 281, 718, 271, 716, 270, 677, 258, 705, 240, 705, 247, 658, 245, 646, 270, 555, 307, 518, 351, 459, 365, 436, 364, 402, 361, 397, 375, 364];
const queue = [556, 411, 595, 428, 631, 443, 688, 436, 758, 446, 775, 467, 735, 462, 735, 470, 792, 467, 831, 492, 828, 520, 856, 523, 882, 582, 884, 698, 868, 729, 824, 749, 778, 760, 725, 776, 658, 794, 605, 798, 527, 789, 484, 790, 424, 798, 368, 803, 316, 820, 277, 826, 264, 847, ...bord, 721, 585, 703, 563, 687, 606, 689, 653, 677, 652, 678, 582, 662, 557, 651, 651, 644, 651, 639, 565, 623, 551, 617, 599, 613, 600, 594, 549, 570, 524, 565, 488];
const col = [141, 30, 287, 0, 577, 0, 649, 19, 683, 48, 715, 122, 656, 196, 580, 207, 564, 233, 537, 227, 502, 246, 491, 243, 469, 272, 459, 270, 455, 307, 448, 305, 441, 276, 443, 312, 434, 314, 430, 284, 403, 278, 396, 289, 391, 323, 382, 344, 374, 311, 360, 313, 347, 378, 339, 386, 331, 324, 316, 332, 311, 454, 301, 468, 300, 352, 295, 339, 283, 341, 264, 403, 255, 454, 233, 449, 220, 413, 214, 463, 203, 466, 186, 403, 144, 332];
const mach = [298, 168, 309, 180, 313, 177, 315, 184, 319, 182, 323, 193, 329, 185, 334, 167, 342, 173, 339, 188, 362, 182, 363, 191, 366, 199, 380, 199, 382, 206, 383, 223, 377, 234, 354, 236, 331, 227, 311, 215, 298, 202, 294, 181];
const haut = [261, 128, 302, 100, 332, 94, 362, 96, 378, 106, 386, 124, 384, 144, 380, 150, 373, 148, 370, 151, 367, 148, 358, 151, 354, 148, 349, 155, 343, 156, 340, 153, 334, 157, 329, 155, 327, 165, 321, 163, 318, 159, 313, 166, 308, 161, 301, 166, 298, 176, 291, 197, 285, 188, 293, 157, 267, 157];
const trou = [295, 156, 312, 136, 343, 124, 375, 126, 380, 137, 374, 159, 370, 180, 378, 202, 381, 215, 376, 231, 358, 235, 337, 226, 314, 212, 303, 201, 294, 175];
function path(c, p) {
  c.beginPath();
  for (let i = 0; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]);
  c.closePath();
}
const make = (w, h) => {
  let c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
};
function line(c, a, b, color, w) {
  c.strokeStyle = color;
  c.lineWidth = w;
  c.beginPath();
  c.moveTo(...a);
  c.lineTo(...b);
  c.stroke();
}
function ellipse(c, x, y, rx, ry, col, th = 0) {
  c.fillStyle = col;
  c.beginPath();
  c.ellipse(x, y, rx, ry, th, 0, T);
  c.fill();
}
function clearPoly(c, p) {
  c.save();
  c.globalCompositeOperation = 'destination-out';
  path(c, p);
  c.fillStyle = '#000';
  c.fill();
  c.restore();
}
// Les dix-neuf découpes se font une fois à l’ouverture. Laisser le navigateur
// afficher le sprite et traiter une fermeture entre les groupes de pièces.
async function textures(image, signal) {
  let reprise = performance.now();
  const pieces = {},
    W = 896,
    H = 863;
  const stage = make(W, H),
    c = stage.getContext('2d', {
      willReadFrequently: true
    });
  async function part(id, points, step, paint, prep) {
    if (performance.now() - reprise > 6) {
      if (globalThis.scheduler?.yield) await globalThis.scheduler.yield();
      else await new Promise(resolve => setTimeout(resolve, 0));
      signal?.throwIfAborted();
      reprise = performance.now();
    }
    c.clearRect(0, 0, W, H);
    c.save();
    path(c, points);
    c.clip();
    c.drawImage(image, 0, 0);
    if (paint) paint(c);
    c.restore();
    let x0 = W,
      y0 = H,
      x1 = 0,
      y1 = 0;
    for (let i = 0; i < points.length; i += 2) {
      x0 = min(x0, points[i]);
      y0 = min(y0, points[i + 1]);
      x1 = max(x1, points[i]);
      y1 = max(y1, points[i + 1]);
    }
    let l = x0 - 2,
      t = y0 - 2,
      w = x1 - x0 + 5,
      h = y1 - y0 + 5;
    let array = c.getImageData(l, t, w, h).data;
    if (id === 'cou' || id === 'haut') {
      for (let i = 0; i < array.length; i += 4) {
        let x = l + i / 4 % w,
          y = t + floor(i / (w * 4));
        if (x < 284 || x > 382 || y < 111) {
          let R = array[i],
            G = array[i + 1],
            B = array[i + 2];
          if (R > G * 1.17 && R > B * 1.14) {
            array[i] = G * .6;
            array[i + 1] = max(G, B * .7);
            array[i + 2] = min(B, 25);
          }
        }
      }
    }
    for (let n = 3; n < array.length; n += 4) if (array[n] < 76 && id !== 'sol') array[n] = 0;
    if (id !== 'sol') {
      const seen = new Uint8Array(w * h),
        queue = new Int32Array(w * h);
      for (let i = 0; i < seen.length; i++) {
        if (seen[i] || array[i * 4 + 3] < 8) continue;
        queue[0] = i;
        let count = 1;
        seen[i] = 1;
        for (let j = 0; j < count; j++) {
          let at = queue[j];
          for (let v = -1; v <= 1; v++) for (let u = -1; u <= 1; u++) {
            let k = at + v * w + u;
            if (!seen[k] && array[k * 4 + 3] > 7) seen[k] = 1, queue[count++] = k;
          }
        }
        if (count < 86) for (let k = 0; k < count; k++) array[queue[k] * 4 + 3] = 0;
      }
    }
    for (let i = 0; i < array.length; i += 4) {
      let a = array[i + 3] / 255;
      array[i] *= a;
      array[i + 1] *= a;
      array[i + 2] *= a;
    }
    let cols = ceil((w - 1) / step),
      rows = ceil((h - 1) / step),
      vs = [],
      ind = [];
    for (let j = 0; j <= rows; j++) for (let i = 0; i <= cols; i++) {
      let u = i * (w - 1) / cols,
        v = j * (h - 1) / rows,
        x = u + l,
        y = v + t;
      if (i && j) {
        let ok = false;
        for (let q = floor(v - step - 1); q < ceil(v + 1) && !ok; q++) for (let a = floor(u - step - 1); a < ceil(u + 1); a++) if (array[(q * w + a) * 4 + 3]) {
          ok = true;
          break;
        }
        if (ok) {
          let z = vs.length;
          ind.push(z - cols - 2, z - cols - 1, z, z - cols - 2, z, z - 1);
        }
      }
      vs.push({
        x,
        y,
        u,
        v,
        ...(prep ? prep(x, y) : {})
      });
    }
    let unique = [...new Set(ind)],
      map = new Map(unique.map((n, j) => [n, j]));
    pieces[id] = {
      vs: unique.map(i => vs[i]),
      ind: new Uint16Array(ind.map(i => map.get(i))),
      w,
      h,
      array,
      xy: new Float32Array(unique.length * 5)
    };
  }
  // L'ombre de contact reste sous les griffes pendant que le poignet fléchit.
  // L'épaule gauche apparaît sous la base du cou pendant le demi-tour.
  // Le pectoral se tend entre la patte en extension et le sternum.
  await part('epaule', [265, 261, 423, 261, 423, 444, 265, 444], 5, c => {
    c.clearRect(262, 257, 165, 190);
    c.save();
    const bord = new Path2D('M282 420 Q289 401 289 372 L281 381 Q286 352 302 336 L291 339 Q315 307 358 300 L403 278 L416 350 Q392 399 342 397 L315 422 L320 402 Q308 405 299 433 L301 413 Z');
    c.clip(bord);
    c.fillStyle = "#040513";
    c.fillRect(262, 257, 165, 190);
    c.drawImage(image, 381, 336, 59, 91, 271, 291, 107, 149);
    c.save();
    c.translate(390, 304);
    c.rotate(.81);
    c.drawImage(image, 456, 340, 65, 56, -48, -16, 112, 104);
    c.restore();
    for (let j = 0; j < 12; j++) {
      let x = 282 + hash(j, 3) * 63,
        y = 347 + hash(j) * 78;
      c.beginPath();
      c.moveTo(x, y);
      c.quadraticCurveTo(x + 5, y - 36, x + 22 + hash(j, 7) * 55, y - 46);
      c.strokeStyle = '#050418cd';
      c.lineWidth = 7;
      c.stroke();
      c.strokeStyle = '#879e46d7';
      c.lineWidth = 1.5;
      c.stroke();
    }
    const sh = c.createLinearGradient(287, 302, 344, 383);
    sh.addColorStop(0, '#00031062');
    sh.addColorStop(.59, '#050411bb');
    sh.addColorStop(1, '#000010dd');
    c.fillStyle = sh;
    c.fillRect(262, 257, 165, 190);
    c.lineWidth = 5;
    c.strokeStyle = '#030413';
    c.stroke(bord);
    c.restore();
  });
  await part('appui', [0, 0, 162, 0, 162, 40, 0, 40], 12, c => {
    c.clearRect(0, 0, 164, 42);
    c.save();
    c.translate(81, 20);
    c.scale(1, .234);
    const g = c.createRadialGradient(0, 0, 7, 0, 0, 81);
    g.addColorStop(0, '#00000af4');
    g.addColorStop(.58, '#050611c1');
    g.addColorStop(1, '#04051100');
    c.fillStyle = g;
    c.fillRect(-81, -81, 162, 162);
    c.restore();
    for (let i = 0; i < 32; i++) {
      let x = 20 + hash(i, 8) * 82,
        y = 14 + hash(i, 21) * 13;
      line(c, [x, y], [x + 5 + hash(i, 4) * 38, y - .65], ['#443d3651', '#11191c8e', '#02010fa2', '#3f651966'][i % 4], .55 + hash(i, 3));
    }
  });
  await part('sol', sol, 90, c => {
    clearPoly(c, bras);
    clearPoly(c, queue);
    clearPoly(c, jambe);
    clearPoly(c, jambeLoin);
    c.globalCompositeOperation = "destination-over";
    ellipse(c, 276, 686, 43, 21, '#0a0a13');
    c.drawImage(image, 117, 672, 97, 35, 221, 673, 101, 40);
    c.drawImage(image, 46, 666, 90, 35, 227, 649, 109, 33);
    c.drawImage(image, 314, 689, 48, 25, 253, 697, 71, 26);
    ellipse(c, 496, 682, 208, 29, '#090a12');
    ellipse(c, 291, 786, 73, 28, '#17151e', -.4);
    c.globalCompositeOperation = 'source-over';
    // Prolonger les reflets sous les doigts par petites stries.
    c.save();
    c.beginPath();
    c.moveTo(213, 665);
    c.lineTo(244, 658);
    c.lineTo(271, 654);
    c.lineTo(316, 660);
    c.lineTo(334, 673);
    c.lineTo(301, 679);
    c.lineTo(345, 683);
    c.lineTo(320, 687);
    c.lineTo(360, 691);
    c.lineTo(317, 694);
    c.lineTo(295, 706);
    c.lineTo(276, 712);
    c.lineTo(207, 710);
    c.lineTo(240, 707);
    c.lineTo(211, 700);
    c.lineTo(244, 696);
    c.lineTo(205, 688);
    c.closePath();
    c.clip();
    for (let i = 655; i < 716; i += 2) {
      let dx = hash(i, 6) * 41;
      c.drawImage(image, 87 + dx, i, 102, 2, 192, i, 171, 2);
    }
    const reflet = c.createLinearGradient(255, 667, 255, 718);
    reflet.addColorStop(0, '#0000092b');
    reflet.addColorStop(.38, '#03020aab');
    reflet.addColorStop(.82, '#357b1324');
    reflet.addColorStop(1, '#34432522');
    c.fillStyle = reflet;
    c.fillRect(190, 652, 175, 65);
    c.restore();
    for (let i = 0; i < 165; i++) {
      let x = 199 + hash(i, 3) * 132,
        y = 677 + hash(i, 8) * 36,
        t = hash(i, 7);
      let colors = y > 692 ? ['#59832a6f', '#131923cc', '#171a11b8', '#05200199', '#66983a56', '#82a4614d', '#e9ecbb75'] : ['#02020bcc', '#030413dd', '#2e342a52', '#211e2c99', '#17162957'];
      line(c, [x, y], [x + 5 + 29 * hash(i, 2), y + .9 * hash(i, 5)], colors[floor(t * colors.length)], .5 + hash(i, 9) * 1.6);
    }
    clearPoly(c, [250, 805, 290, 735, 367, 697, 427, 670, 612, 668, 777, 648, 841, 657, 844, 713, 746, 761, 585, 788, 365, 803]);
    c.globalCompositeOperation = "destination-over";
    ellipse(c, 506, 709, 328, 67, '#070611');
    ellipse(c, 530, 737, 299, 58, '#100d17');
    ellipse(c, 384, 779, 117, 32, '#100e14');
    c.globalCompositeOperation = "source-over";
    c.save();
    c.globalCompositeOperation = 'source-atop';
    for (let i = 0; i < 1900; i++) {
      let x = 215 + hash(i, 8) * 598,
        y = 672 + hash(i, 12) * 143;
      if (y < 725 && x < 370 || x > 730 && y > 764 || x < 311 && y > 782) continue;
      line(c, [x, y], [x + hash(i, 4) * 38, y - 1], ['#45405466', '#73637644', '#292e2855', '#4d751d66', '#10111b99'][i % 5], .5 + hash(i, 9) * 1.6);
    }
    c.restore();
    c.globalCompositeOperation = 'destination-over';
    c.drawImage(image, 138, 730, 105, 95, 205, 759, 145, 98);
    ellipse(c, 298, 813, 62, 20, '#141619', -.4);
    ellipse(c, 251, 829, 40, 9, '#090811', -.31);
    c.globalCompositeOperation = "source-atop";
    for (let i = 0; i < 225; i++) {
      let x = 202 + 122 * hash(i, 10),
        y = 798 + hash(i, 11) * 47;
      line(c, [x, y], [x + hash(i, 3) * 35, y - .4], ['#161820e0', '#393727a0', '#73814190', '#080a03b0'][i % 4], 1 + hash(i, 3) * 2);
    }
    // Raccord de la flaque au-dessous de la queue lorsqu'elle se relève.
    c.globalCompositeOperation = "destination-over";
    ellipse(c, 287, 791, 65, 21, '#131219', -.2);
    c.globalCompositeOperation = "source-atop";
    for (let i = 0; i < 580; i++) {
      let x = 186 + hash(i, 10) * 391,
        y = 732 + hash(i, 13) * 111;
      if (x < 264 - (y - 787) * .8 || 1.02 * (x - 286) + y - 769 < 0) continue;
      if (y > 818 + .05 * (x - 230)) continue;
      let w = 7 + 46 * hash(i, 4),
        p = hash(i, 9);
      let colors = ['#10142288', '#19162399', '#151923c9', '#272626bb', '#020510ad', '#4040297e', '#6b72396d', '#191827eb', '#141118ce'];
      line(c, [x, y], [x + w, y - 2.1], colors[floor(p * colors.length)], .5 + hash(i, 7) * 1.6);
    }
    for (let i = 0; i < 110; i++) {
      let x = 215 + hash(i, 14) * 151,
        y = 793 + hash(i, 5) * 24;
      line(c, [x, y], [x + 5 + hash(i, 7) * 47, y - 2], i % 4 ? '#1617229b' : '#54563a6b', 1.4);
    }
  });
  await part('loin', loin, 5, c => {
    clearPoly(c, col);
    c.globalCompositeOperation = 'destination-over';
    ellipse(c, 315, 404, 21, 65, '#090916', .19);
    c.drawImage(image, 289, 404, 47, 63, 295, 335, 52, 124);
    c.globalCompositeOperation = 'source-over';
    clearPoly(c, [244, 590, 272, 590, 272, 671, 238, 671]);
    clearPoly(c, [155, 556, 160, 590, 179, 618, 193, 628, 211, 635, 197, 655, 136, 655, 136, 549]);
    clearPoly(c, [142, 626, 181, 624, 211, 631, 216, 649, 145, 648]);
  });
  await part('arriere', jambeLoin, 12, c => {
    clearPoly(c, bras);
    clearPoly(c, jambe);
    clearPoly(c, [482, 469, 519, 446, 543, 414, 585, 450, 535, 509, 490, 527]);
    clearPoly(c, [362, 548, 413, 525, 410, 550, 360, 567]);
    c.globalCompositeOperation = 'destination-over';
    c.save();
    c.beginPath();
    c.ellipse(431, 541, 62, 24, -.38, 0, T);
    c.clip();
    c.drawImage(image, 432, 507, 57, 38, 372, 515, 95, 46);
    c.restore();
    ellipse(c, 425, 542, 63, 26, '#0a0817', -.39);
    ellipse(c, 504, 485, 36, 65, '#0b0917', .73);
    ellipse(c, 394, 561, 22, 22, '#0a0817');
    ellipse(c, 455, 650, 23, 9, '#090911', -.6);
  });
  // Racines relevées sur la colonne, dans les coordonnées de la texture.
  const racines = [[432, 299], [469, 309], [505, 321], [536, 344], [563, 373], [593, 401], [612, 427], [636, 444], [680, 457]];
  function implantation(x, y) {
    let u = y + .28 * x,
      k = 0;
    const proj = ([a, b]) => b + .28 * a;
    while (k < racines.length - 2 && proj(racines[k + 1]) < u) k++;
    let t = cl((u - proj(racines[k])) / (proj(racines[k + 1]) - proj(racines[k]))),
      [bx, by] = blend(racines[k], racines[k + 1], t);
    let dx = x - bx,
      dy = y - by;
    return {
      bx,
      by,
      dx,
      dy,
      pointe: cl(hypot(dx, dy) / 176),
      rang: (k + t) / 8,
      onde: sin(PI * (k + t))
    };
  }
  const voile = [440, 318, 451, 292, 466, 263, 488, 243, 507, 233, 538, 245, 625, 213, 699, 232, 706, 277, 660, 283, 742, 288, 809, 398, 788, 448, 735, 448, 696, 449, 657, 447, 648, 462, 593, 439, 555, 399, 517, 365, 493, 348, 435, 326];
  await part('voile', voile, 7, c => {
    // Bord souple du voile entre les épaules et le premier rayon.
    clearPoly(c, [410, 210, 535, 210, 531, 249, 513, 245, 502, 259, 484, 281, 469, 305, 427, 310]);
    clearPoly(c, [524, 243, 599, 214, 660, 218, 647, 230, 555, 251, 540, 251]);
    clearPoly(c, [599, 430, 649, 441, 692, 449, 727, 447, 741, 462, 672, 480, 615, 458]);
    c.save();
    c.globalCompositeOperation = 'source-over';
    const bordure = new Path2D('M428 314 Q451 292 460 284 Q487 273 507 239 Q509 245 527 250 Q536 251 543 251 Q512 267 498 282 Q481 305 455 316 Z');
    c.clip(bordure);
    c.drawImage(image, 536, 308, 104, 52, 415, 238, 140, 79);
    let relief = c.createLinearGradient(481, 247, 492, 301);
    relief.addColorStop(0, '#ed210021');
    relief.addColorStop(.52, '#3200128f');
    relief.addColorStop(1, '#030411f3');
    c.fillStyle = relief;
    c.fillRect(420, 232, 140, 110);
    c.lineWidth = 2.3;
    c.strokeStyle = '#08000ae8';
    c.stroke(bordure);
    for (let i = 0; i < 8; i++) {
      c.beginPath();
      c.moveTo(446 + i * 4, 303 + i * 1.6);
      c.quadraticCurveTo(486 + i * 4, 280, 507 + i * 5, 239 + i * 2.7);
      c.strokeStyle = i % 3 ? '#1e010cc7' : '#aa061599';
      c.lineWidth = .85 + hash(i, 9) * 1.6;
      c.stroke();
    }
    c.restore();
    c.globalCompositeOperation = 'destination-over';
    c.save();
    path(c, [442, 317, 464, 289, 490, 273, 511, 245, 532, 270, 568, 294, 578, 335, 609, 389, 639, 425, 649, 446, 608, 450, 535, 388, 496, 345, 437, 319]);
    c.clip();
    c.drawImage(image, 476, 332, 87, 54, 437, 274, 206, 171);
    c.fillStyle = '#150914';
    c.fillRect(420, 247, 270, 220);
    c.restore();
  }, implantation);
  await part('flanc', buste, 10, c => {
    clearPoly(c, bras);
    clearPoly(c, col);
    clearPoly(c, [277, 200, 481, 189, 505, 246, 474, 299, 434, 321, 384, 331, 357, 354, 328, 400, 272, 402]);
    clearPoly(c, [395, 316, 413, 312, 455, 345, 467, 402, 439, 435, 392, 433]);
    clearPoly(c, [592, 438, 643, 449, 694, 447, 712, 454, 738, 447, 748, 441, 771, 500, 592, 504]);
    clearPoly(c, jambe);
    c.globalCompositeOperation = 'destination-over';
    c.save();
    c.beginPath();
    c.ellipse(437, 345, 117, 77, -.32, 0, T);
    c.clip();
    c.drawImage(image, 456, 325, 78, 87, 368, 313, 103, 116);
    c.save();
    c.beginPath();
    c.ellipse(431, 322, 59, 46, -.57, 0, T);
    c.clip();
    c.drawImage(image, 485, 333, 77, 82, 372, 253, 119, 124);
    c.restore();
    c.restore();
    c.save();
    c.beginPath();
    c.ellipse(497, 277, 49, 22, -.48, 0, T);
    c.clip();
    c.drawImage(image, 557, 307, 98, 62, 444, 247, 101, 64);
    c.restore();
    c.save();
    ellipse(c, 393, 330, 66, 59, '#11101a');
    c.restore();
    c.save();
    c.beginPath();
    c.ellipse(431, 308, 71, 48, -.41, 0, T);
    c.clip();
    c.drawImage(image, 512, 350, 71, 69, 360, 245, 143, 128);
    c.restore();
    c.drawImage(image, 459, 316, 92, 77, 338, 273, 79, 79);
    ellipse(c, 411, 348, 95, 58, '#090815', -.16);
    ellipse(c, 557, 409, 59, 35, '#0c0a1a', .43);
    ellipse(c, 392, 323, 83, 59, '#130d1b', .5);
    c.globalCompositeOperation = 'source-over';
    for (let j = 0; j < 4; j++) {
      c.save();
      let x = 380 + j * 23,
        y = 326 - j * 3;
      c.translate(x, y);
      c.rotate(-.08 - .07 * j);
      path(c, [-18, 9, 2, -20, 19, -37, 37, -43, 28, -34, 19, -19, 18, -7, 14, 0, 9, 7]);
      c.clip();
      c.drawImage(image, 531, 287, 100, 83, -25, -57, 76, 80);
      c.restore();
    }
    clearPoly(c, [410, 381, 435, 383, 449, 396, 474, 403, 485, 414, 483, 491, 410, 491]);
    c.globalCompositeOperation = 'destination-over';
    ellipse(c, 447, 379, 37, 35, '#0a0915');
    for (let i = 0; i < 17; i++) {
      let x = 427 + i * 2.9,
        y = 393 + hash(i) * 12,
        j = 11 + hash(i, 8) ** 3 * 63;
      let p = [x - 6, y - 16, x + 4, y - 15, x + 2, y + 4, x - 2, y + j, x - 2.5, y + 5];
      path(c, p);
      c.fillStyle = i % 2 ? '#0c0a19' : '#05040e';
      c.fill();
      line(c, [x + 1, y + 1], [x - 2, y + j], i % 4 ? '#060518' : '#245019', .9);
      if (i % 4 === 0) ellipse(c, x - 2, y + j, 1.3, 2.4, '#406123');
    }
    c.globalCompositeOperation = 'destination-out';
    c.fillStyle = '#000';
    c.beginPath();
    c.moveTo(355, 287);
    c.bezierCurveTo(406, 268, 425, 296, 446, 303);
    c.bezierCurveTo(468, 307, 482, 311, 509, 317);
    c.bezierCurveTo(560, 337, 573, 385, 612, 404);
    c.lineTo(658, 445);
    c.lineTo(800, 456);
    c.lineTo(853, 175);
    c.lineTo(328, 152);
    c.closePath();
    c.fill();
    clearPoly(c, [700, 405, 830, 408, 826, 499, 705, 489]);
    c.globalCompositeOperation = 'source-atop';
    let tone = c.createRadialGradient(420, 285, 15, 420, 290, 95);
    tone.addColorStop(0, '#000010dd');
    tone.addColorStop(1, '#00000b00');
    c.fillStyle = tone;
    c.fillRect(277, 202, 280, 210);
    for (let i = 0; i < 18; i++) {
      let x = 346 + i * 2.7;
      c.beginPath();
      c.moveTo(x, 269);
      c.quadraticCurveTo(x - 23, 307, x + 6, 334 + hash(i) * 41);
      c.strokeStyle = i % 4 ? '#0c1019b0' : '#24441e9a';
      c.lineWidth = 1 + hash(i) * 4;
      c.stroke();
    }
  });
  // Les textures du cou proviennent du flanc, de la gorge et des plaques de la queue.
  // Elles sont calculées au chargement, dans le repère des vertèbres cervicales.
  // La même bande d'écailles fait le lien entre les deux arcades.
  await part('museau', [326, 91, 386, 91, 386, 141, 326, 141], 2.5, c => {
    c.clearRect(325, 90, 64, 59);
    c.save();
    const p = new Path2D('M338 130 L343 122 Q347 115 341 111 Q342 105 345 102 Q357 99 368 105 L370 114 L367 121 L376 128 Q368 129 355 128 Q344 129 338 130 Z');
    c.clip(p);
    c.drawImage(image, 0, 0);
    for (let i = 0; i < 80; i++) {
      let x = 338 + hash(i, 6) * 38,
        y = 100 + hash(i, 2) * 29;
      ellipse(c, x, y, .3 + hash(i) * .45, .3 + hash(i, 99) * .73, i % 3 ? '#143f1880' : '#c6fb9b97', Math.sin(i) * .7);
    }
    for (let k of [-1, 1]) {
      let x = 356.7 + k * 8.15,
        y = 123 + k * .27;
      ellipse(c, x, y + 1.23, 1.9, 3.8, '#ecffa8bd', -.57 * k);
      ellipse(c, x, y, 1.85, 3.4, '#40701ada', -.57 * k);
      ellipse(c, x, y + .31, 1.26, 2.4, '#080919', -.57 * k);
    }
    c.restore();
    c.globalCompositeOperation = "destination-in";
    const g = c.createLinearGradient(338, 0, 376, 0);
    g.addColorStop(0, '#0000');
    g.addColorStop(.29, '#000');
    g.addColorStop(.72, '#000');
    g.addColorStop(1, '#0000');
    c.fillStyle = g;
    c.fillRect(325, 90, 64, 59);
    const v = c.createLinearGradient(0, 100, 0, 132);
    v.addColorStop(0, '#0000');
    v.addColorStop(.26, '#000');
    v.addColorStop(.81, '#000');
    v.addColorStop(1, '#0000');
    c.fillStyle = v;
    c.fillRect(325, 90, 64, 59);
  });
  // Le bord de l'omoplate recouvre le haut du bras pendant la flexion.
  await part('scapula', [267, 254, 419, 254, 419, 398, 267, 398], 6, c => {
    c.clearRect(266, 253, 158, 150);
    c.save();
    const arrondi = new Path2D('M283 355 C280 337 284 316 301 302 Q320 281 351 282 L370 277 L360 289 Q372 286 389 290 Q375 294 371 306 Q390 301 399 306 Q386 309 378 321 C365 354 360 363 351 379 L317 386 Q297 378 283 355 Z');
    c.clip(arrondi);
    c.fillStyle = '#061315';
    c.fillRect(266, 253, 158, 150);
    c.drawImage(image, 381, 329, 56, 69, 279, 282, 94, 105);
    c.save();
    c.translate(320, 278);
    c.rotate(.19);
    c.drawImage(image, 488, 346, 56, 58, -6, -2, 92, 69);
    c.restore();
    for (let i = 0; i < 5; i++) {
      let x = 282 + 13 * i,
        y = 302 + 8 * hash(i, 3) - 7 * i;
      c.save();
      c.translate(x, y);
      const p = new Path2D('M-3 40 Q-3 14 29 5 L26 10 Q37 5 62 8 Q27 17 21 35 L23 30 Q1 47 5 62 Z');
      c.clip(p);
      c.drawImage(image, 388 + i * 4, 346 + i * 4, 33, 50, -4, 2, 68, 61);
      c.strokeStyle = '#050414';
      c.lineWidth = 4;
      c.stroke(p);
      c.restore();
    }
    const tone = c.createRadialGradient(315, 336, 5, 321, 312, 69);
    tone.addColorStop(0, '#00000409');
    tone.addColorStop(.52, '#04061542');
    tone.addColorStop(1, '#02040fc7');
    c.fillStyle = tone;
    c.fillRect(266, 253, 158, 150);
    c.strokeStyle = '#040414';
    c.lineWidth = 3.5;
    c.stroke(arrondi);
    c.restore();
    c.globalCompositeOperation = "destination-in";
    const g = c.createLinearGradient(319, 314, 307, 372);
    g.addColorStop(0, '#000');
    g.addColorStop(.55, '#000000b5');
    g.addColorStop(1, '#0000');
    c.fillStyle = g;
    c.fillRect(266, 253, 158, 150);
  });
  await part('echine', [1, 1, 463, 1, 463, 199, 1, 199], 6, c => {
    c.clearRect(0, 0, 464, 200);
    c.lineJoin = 'round';
    c.lineCap = 'round';
    const base = new Path2D('M8 67 Q23 38 55 35 Q139 22 230 31 C290 35 332 23 389 34 Q440 42 451 63 Q431 109 384 122 L404 117 Q357 140 318 139 L327 146 Q298 154 244 151 L258 166 C214 161 201 175 165 166 L178 179 Q136 174 108 167 Q80 162 47 169 Q15 141 8 103 Z');
    const nuance = (x0, y0, x1, y1, teintes) => {
      let g = c.createLinearGradient(x0, y0, x1, y1);
      for (let [k, v] of teintes) g.addColorStop(k, v);
      return g;
    };
    c.save();
    c.clip(base);
    c.fillStyle = '#080916';
    c.fillRect(0, 0, 463, 199);
    c.save();
    c.translate(2, 182);
    c.rotate(-1.57);
    c.drawImage(image, 267, 223, 74, 55, 0, 0, 167, 196);
    c.restore();
    c.drawImage(image, 469, 334, 78, 79, 142, 24, 170, 155);
    c.drawImage(image, 450, 324, 97, 81, 256, 11, 189, 145);
    c.fillStyle = nuance(0, 24, 0, 178, [[0, '#00041655'], [.22, '#06101a60'], [.64, '#050410ad'], [.92, '#040415e1'], [1, '#02000beb']]);
    c.fillRect(0, 0, 464, 200);
    // Faisceaux courbes à la base de la gorge.
    for (let i = 0; i < 36; i++) {
      let d = 50 + hash(i, 8) * 123,
        k = hash(i, 2),
        z = 16 + hash(i, 7) * 74;
      let a = 43 + hash(i, 1) * 145,
        b = 193 + hash(i, 5) * 81,
        r = hash(i, 22) * 32 - 15;
      c.beginPath();
      c.moveTo(z, d);
      c.bezierCurveTo(a, d + r, b - 55, d + r - 9, b, d + 25);
      c.lineWidth = 2 + 5 * k;
      c.strokeStyle = '#050411c9';
      c.stroke();
      c.strokeStyle = ['#19212c', '#486f33', '#15152b', '#729447', '#313348', '#233923', '#18152a'][i % 7];
      c.lineWidth = .85 + 1.6 * k;
      c.stroke();
    }
    // Tendons et écailles imbriquées. Les pointes suivent la direction du dos.
    function plaque(x, y, l, h, a, src, lum, ep) {
      c.save();
      c.translate(x, y);
      c.rotate(a);
      c.scale(l / 100, h / 40);
      const p = new Path2D('M0 23 Q13 5 41 6 L33 2 Q60 3 79 11 L75 7 Q86 11 101 21 Q75 18 62 26 L71 25 Q61 34 31 34 L38 39 Q17 38 0 23 Z');
      c.clip(p);
      c.fillStyle = '#07110e';
      c.fillRect(-3, -7, 109, 60);
      c.drawImage(image, ...src, 0, 0, 104, 42);
      c.fillStyle = nuance(0, 2, 1, 37, [[0, '#07040c88'], [.37, '#001c030b'], [.69, '#03081544'], [1, '#00010ce2']]);
      c.fillRect(-3, -6, 111, 58);
      c.fillStyle = 'rgba(0,5,14,' + (1 - lum) + ')';
      c.fillRect(-3, -6, 111, 58);
      c.strokeStyle = '#070311';
      c.lineWidth = ep;
      c.stroke(p);
      c.beginPath();
      c.moveTo(6, 23);
      c.quadraticCurveTo(37, 6, 92, 18);
      c.strokeStyle = '#040814e4';
      c.lineWidth = 2.8;
      c.stroke();
      c.beginPath();
      c.moveTo(9, 24);
      c.quadraticCurveTo(49, 9, 83, 17);
      c.strokeStyle = lum > .64 ? '#c2ff8279' : '#88d95e53';
      c.lineWidth = 1.5;
      c.stroke();
      c.restore();
    }
    const ecailles = [[492, 354, 56, 28], [473, 340, 50, 37], [499, 367, 62, 38], [383, 368, 39, 53], [621, 458, 58, 27], [389, 337, 47, 38], [458, 684, 49, 37], [502, 687, 43, 35], [664, 476, 57, 29], [407, 681, 52, 39]];
    for (let i = 0; i < 12; i++) {
      let x = 23 + i * 23,
        y = 99 + sin(i * .79) * 13 - 20 * hash(i, 44);
      plaque(x, y, 66 + hash(i, 9) * 60, 22 + 16 * hash(i, 13), .34 - .57 * hash(i, 16), ecailles[i % 4], .29 + .17 * hash(i, 11), 3.7);
    }
    for (let i = 0; i < 9; i++) {
      let x = 80 + i * 31,
        y = 59 + sin(i * 1.22) * 6;
      plaque(x, y, 65 + hash(i, 3) * 47, 46 + 14 * hash(i, 7), .08 + .54 * hash(i, 11), ecailles[(i * 3 + 1) % 6], .43 + .28 * hash(i, 1), 3.3);
    }
    c.strokeStyle = '#060510';
    c.lineWidth = 5;
    c.stroke(base);
    c.restore();
    for (let j = 0; j < 2; j++) for (let i = 0; i < 12; i++) {
      let x = 16 + i * 29 + j * 17,
        y = 33 - j * 11 + sin(.97 * i + .5 * j) * 4 - 8 * hash(i, 18);
      let mat = j ? [4, 6, 7, 4, 5, 7, 6, 8, 4, 8, 7, 6][i] : (2 * i + 1) % 6;
      let ll = 69 + hash(i, 4) * 38 - j * 18;
      plaque(x, y, ll, 41 - j * 10 + 12 * hash(i, 3), .12 - .19 * j + hash(i, 22) * .21, ecailles[mat], .63 + hash(i, 33) * .3, 3.8);
    }
    c.globalCompositeOperation = "source-atop";
    for (let i = 0; i < 4100; i++) {
      let x = 4 + hash(i, 1) * 444,
        y = 12 + hash(i, 9) * 159,
        w = hash(i, 23);
      line(c, [x, y], [x + w * 2.7, y - .75], i % 9 ? '#03041456' : '#d7f6774f', .42 + .87 * hash(i, 4));
    }
    c.fillStyle = nuance(0, 0, 378, 0, [[0, '#00000bf4'], [.22, '#01000d5e'], [.53, '#09152000'], [1, '#00000000']]);
    c.fillRect(0, 0, 450, 192);
    c.globalCompositeOperation = 'destination-in';
    c.fillStyle = nuance(216, 13, 402, 76, [[0, '#000'], [.33, '#000000f5'], [.67, '#00000065'], [1, '#0000']]);
    c.fillRect(0, 0, 463, 199);
  }, (X, Y) => ({
    axe: cl((X - 8) / 442),
    section: (Y - 31) / 136
  }));
  await part('nuque', [266, 206, 293, 194, 336, 193, 372, 205, 391, 225, 400, 249, 423, 273, 440, 295, 430, 330, 397, 359, 364, 378, 334, 376, 317, 367, 305, 345, 298, 316, 280, 275], 9, c => {
    c.fillStyle = '#080916';
    c.fillRect(262, 180, 185, 210);
    c.drawImage(image, 263, 224, 87, 56, 261, 188, 135, 150);
    c.drawImage(image, 451, 325, 76, 71, 346, 259, 114, 106);
    for (let i = 0; i < 6; i++) {
      let x = 273 + 13 * i;
      c.save();
      c.translate(x, 231 + i * 3);
      c.rotate(-.27 - i * .025);
      path(c, [0, 0, 9, -4, 19, 14, 25, 48, 24, 91, 16, 128, 5, 153, 13, 96, 10, 57, 3, 33]);
      c.clip();
      c.drawImage(image, 269 + i * 4, 223, 45, 56, -12, 0, 53, 161);
      c.restore();
    }
    const shade = c.createLinearGradient(285, 303, 427, 297);
    shade.addColorStop(0, '#0000144d');
    shade.addColorStop(.45, '#01102324');
    shade.addColorStop(1, '#090918a0');
    c.fillStyle = shade;
    c.fillRect(262, 180, 185, 210);
  });
  await part('cuisse', jambe, 11, c => {
    clearPoly(c, [591, 423, 645, 458, 645, 551, 602, 553, 584, 511, 601, 468]);
    c.globalCompositeOperation = 'destination-over';
    c.drawImage(image, 536, 451, 58, 84, 545, 448, 65, 84);
    ellipse(c, 554, 487, 38, 76, '#1e1920', .47);
  });
  await part('avant', bras, 5, c => {
    clearPoly(c, col);
    clearPoly(c, [429, 481, 466, 467, 470, 545, 409, 550, 408, 542, 421, 535, 432, 521, 422, 515, 433, 509, 429, 503, 420, 499]);
    clearPoly(c, [236, 641, 248, 653, 250, 668, 244, 684, 244, 714, 232, 714]);
    clearPoly(c, [295, 661, 309, 687, 310, 699, 296, 701]);
    clearPoly(c, [255, 696, 264, 662, 270, 650, 272, 668, 270, 707]);
    clearPoly(c, [278, 697, 290, 685, 295, 672, 301, 663, 305, 681, 301, 705, 282, 717]);
    clearPoly(c, [403, 482, 427, 481, 426, 472, 441, 474, 433, 467, 463, 456, 469, 497, 438, 497, 434, 494, 426, 489, 415, 488]);
    clearPoly(c, [432, 496, 450, 495, 444, 522, 416, 527, 430, 516, 420, 515, 434, 506, 424, 504]);
    clearPoly(c, [475, 318, 454, 357, 433, 412, 425, 411, 424, 422, 477, 434]);
    clearPoly(c, [392, 547, 412, 536, 410, 566, 401, 560, 397, 551]);
    clearPoly(c, [236, 695, 249, 692, 254, 693, 267, 663, 268, 668, 257, 697, 255, 713, 240, 713]);
    clearPoly(c, [402, 553, 400, 545, 420, 528, 455, 524, 431, 582, 379, 574, 398, 562]);
    c.globalCompositeOperation = 'destination-over';
    ellipse(c, 416, 354, 34, 41, '#122014', .3);
    // Garder les griffes distinctes sur la flaque et prolonger le pouce jusqu'à sa pointe.
    c.globalCompositeOperation = "source-over";
    c.clearRect(230, 606, 88, 117);
    const main = new Path2D('M246 606 L312 606 L308 616 Q304 617 304 626 L306 635 Q317 639 313 654 L311 662 Q309 675 311 690 Q304 677 304 661 L305 655 Q293 648 289 635 L285 632 L285 646 Q284 653 287 662 Q292 675 289 695 Q287 683 282 673 L275 658 L273 654 Q271 665 266 671 Q258 689 256 705 Q254 688 257 671 L259 658 Q250 677 244 695 Q243 681 249 653 L249 637 Z');
    c.save();
    c.clip(main);
    c.drawImage(image, 0, 0);
    c.strokeStyle = '#030511e0';
    c.lineJoin = 'round';
    c.lineWidth = 1.6;
    c.stroke(main);
    c.restore();
    clearPoly(c, [306, 604, 315, 604, 316, 632, 308, 628, 304, 621]);
    clearPoly(c, [327, 567, 365, 569, 393, 553, 403, 556, 454, 524, 448, 556, 390, 589, 347, 605, 332, 611]);
    clearPoly(c, [425, 417, 469, 415, 469, 426, 438, 454, 462, 449, 465, 470, 445, 469, 435, 459, 447, 441, 432, 458, 412, 470]);
    clearPoly(c, [426, 427, 468, 402, 477, 448, 453, 431, 441, 441, 431, 449, 417, 461, 421, 447]);
    clearPoly(c, [337, 575, 361, 559, 400, 549, 414, 545, 448, 525, 449, 565, 349, 599]);
    c.globalCompositeOperation = "destination-over";
    c.save();
    path(c, [344, 540, 383, 503, 422, 477, 433, 487, 408, 494, 445, 487, 428, 501, 414, 508, 447, 500, 425, 516, 412, 522, 436, 522, 416, 532, 400, 536, 395, 560, 389, 544, 358, 557, 338, 561]);
    c.clip();
    c.drawImage(image, 0, 0);
    c.restore();
    c.globalCompositeOperation = "source-over";
    clearPoly(c, [430, 389, 461, 380, 476, 425, 438, 433, 434, 442, 412, 458]);
  });
  await part('queue', queue, 10, c => {
    clearPoly(c, [553, 430, 578, 429, 609, 465, 610, 493, 600, 529, 596, 542, 562, 538]);
    clearPoly(c, [564, 400, 698, 400, 686, 451, 634, 452, 605, 433]);
    clearPoly(c, [611, 433, 710, 426, 749, 456, 711, 447, 685, 455, 653, 454, 614, 446]);
    clearPoly(c, [737, 454, 833, 467, 825, 479, 773, 474, 751, 477, 725, 467]);
    clearPoly(c, [630, 581, 665, 611, 686, 655, 678, 654, 682, 635, 658, 634, 653, 668, 628, 668]);
  }, tailLocal);
  await part('fleur', col, 10, c => {
    // Prolonger la texture entre les épines sans figer une empreinte de la tête
    // sur les pétales. Les stries viennent des mêmes pétales, le long de leur axe.
    const rayon = c.getImageData(154, 32, 354, 317);
    const src = rayon.data.slice(),
      dst = rayon.data;
    const rx = 99,
      ry = 113;
    for (let j = 25; j < 285; j++) for (let i = 58; i < 299; i++) {
      let x = (i - 172) / rx,
        y = (j - 157) / ry,
        r = hypot(x, y);
      if (r > 1.17) continue;
      let u = atan2(y, x);
      let bord = 1.025 + .047 * cos(u) + .045 * sin(u) - .045 * sin(2 * u);
      let a = ramp(r, bord + .070, bord - .055);
      if (a <= 0) continue;
      let t = bord + .047 + .54 * max(0, bord - r),
        I = 4 * (i + 354 * j);
      if (src[I] > src[I + 1] * 1.3 && src[I] > src[I + 2] * 1.43 && src[I] > 33) a *= ramp(r, bord + .055, bord - .18);
      t = min(t, y < 0 ? 1.255 : 1.185);
      let X = 172 + rx * t * cos(u),
        Y = 157 + ry * t * sin(u);
      let m = floor(X),
        n = floor(Y),
        k = 4 * (m + n * 354),
        g = X - m,
        h = Y - n;
      let f = (.21 + .65 * ramp(r, .64, 1.08)) * (.95 + .13 * cos(63 * u + 2 * r) + .05 * cos(157 * u + 9 * r));
      for (let d = 0; d < 3; d++) {
        let v = mix(mix(src[k + d], src[k + d + 4], g), mix(src[k + d + 1416], src[k + d + 1420], g), h);
        if (d > 0) v = min(v, src[k] * (d === 1 ? .26 : .3) + 9);
        dst[I + d] = mix(src[I + d], f * v + [3, 3, 11][d], a);
      }
    }
    c.putImageData(rayon, 154, 32);
    c.globalCompositeOperation = 'source-atop';
    const ombre = c.createRadialGradient(320, 192, 50, 318, 192, 114);
    ombre.addColorStop(0, '#00000aee');
    ombre.addColorStop(.58, '#0603118d');
    ombre.addColorStop(1, '#0e001000');
    c.fillStyle = ombre;
    c.fillRect(192, 45, 286, 289);
  }, (x, y) => {
    const a = atan2((y - 181) / 154, (x - 325) / 177);
    return {
      a,
      r: hypot((x - 325) / 177, (y - 181) / 154),
      co: cos(a),
      si: sin(a),
      rib: cos(a * 25 + sin(5 * a)),
      s: sin(3 * a),
      q: cos(9 * a)
    };
  });
  // Les deux joues suivent la boîte crânienne. Les épines sont découpées
  // en courbes jusque dans le creux qui sépare leurs racines.
  const contourJoues = new Path2D('M282 128 Q292 122 300 117 L291 113 Q300 107 311 107 L306 105 Q326 97 344 97 C369 97 384 108 384 133 L382 144 ' + 'Q399 139 418 139 Q399 144 389 154 Q399 158 414 158 Q403 164 390 165 L382 171 ' + 'Q403 168 424 175 Q409 179 394 180 Q385 181 379 188 L380 193 Q403 189 420 203 Q404 198 391 200 L382 204 ' + 'Q404 206 417 222 Q397 215 385 216 Q387 231 399 241 Q390 240 381 237 L376 249 Q370 252 369 257 ' + 'C356 270 348 276 333 284 Q311 299 288 282 C267 270 257 248 264 224 L260 228 Q263 213 270 202 L264 205 ' + 'Q267 195 274 187 Q264 189 255 196 Q258 189 269 183 Q262 184 254 178 Q262 174 273 174 Q269 170 260 169 L271 166 ' + 'Q264 165 258 161 Q269 157 281 158 L287 150 L280 150 Q271 154 262 152 Q271 144 283 143 Q277 141 273 139 L284 138 ' + 'Q271 137 264 132 Q277 132 282 128 Z');
  function peau(c) {
    c.globalCompositeOperation = "destination-in";
    c.fillStyle = "#000";
    c.fill(contourJoues);
    c.globalCompositeOperation = "source-atop";
    c.lineWidth = 1.85;
    c.lineJoin = 'round';
    c.strokeStyle = '#04050ddb';
    c.stroke(contourJoues);
    c.globalCompositeOperation = "source-over";
  }
  await part('cou', [244, 90, 433, 90, 433, 301, 244, 301], 4, c => {
    // Reconstituer la gorge derrière les crocs inférieurs lorsqu'ils se referment.
    c.save();
    let g = new Path2D('M294 151 Q329 117 376 128 L375 157 Q367 180 380 205 Q385 219 376 231 Q363 241 346 233 Q309 215 294 181 Z');
    c.clip(g);
    c.fillStyle = '#060510';
    c.fillRect(287, 118, 102, 132);
    c.save();
    c.translate(299, 170);
    c.transform(.96, .27, -.13, 1.14, 0, 0);
    c.drawImage(image, 267, 230, 78, 50, 0, 0, 90, 65);
    c.restore();
    let shade = c.createLinearGradient(319, 158, 308, 237);
    shade.addColorStop(0, '#00000b');
    shade.addColorStop(.46, '#01000db9');
    shade.addColorStop(1, '#04041235');
    c.fillStyle = shade;
    c.fillRect(288, 119, 99, 124);
    c.restore();
    c.globalCompositeOperation = 'source-atop';
    for (let i = 0; i < 30; i++) {
      let x = 299 + hash(i, 8) * 79,
        off = hash(i, 5);
      c.beginPath();
      c.moveTo(x, 161 + off * 25);
      c.bezierCurveTo(x - 3, 198, x - 4, 212 + off * 22, x - 18, 225 + off * 32);
      c.strokeStyle = ['#345a2398', '#14361d90', '#000010ba', '#2620369a', '#09071285'][i % 5];
      c.lineWidth = .85 + hash(i, 4) * 2.5;
      c.stroke();
    }
    for (let j = 0; j < 4; j++) {
      let x = 285 - j * 2,
        y = 135 + j * 14;
      line(c, [x, y], [x - 11 + 2 * j, y + 2], '#52843c96', .9);
    }
    peau(c);
  });
  await part('bouche', trou, 6, c => {
    c.globalCompositeOperation = 'destination-over';
    path(c, trou);
    c.fillStyle = '#08010a';
    c.fill();
  });
  await part('bas', mach, 5);
  // Garder uniquement le front et l'arcade dentaire sur le calque supérieur.
  await part('haut', haut, 4, c => {
    c.globalCompositeOperation = 'destination-in';
    path(c, [296, 115, 323, 102, 354, 101, 369, 106, 379, 114, 383, 128, 384, 146, 376, 161, 324, 169, 295, 202, 284, 198, 287, 167, 292, 152, 299, 137]);
    c.fillStyle = '#000';
    c.fill();
  });
  return pieces;
}
// Échantillonnage bilinéaire prémultiplié. Le même maillage sert au rendu hors ligne et au tampon 2D.
function moteur(ctx, parts) {
  let w, img, buf, sz;
  function start() {
    if (w !== ctx.canvas.width) {
      w = ctx.canvas.width;
      img = ctx.createImageData(w, w);
      buf = img.data;
      sz = w / 1024;
    } else buf.fill(0);
  }
  function dessine(id, fn) {
    const {
      vs,
      xy,
      ind,
      array,
      w: tw,
      h: th
    } = parts[id];
    for (let k = 0, i = 0; k < vs.length; k++, i += 5) {
      const n = vs[k],
        pt = fn(n.x, n.y, n);
      xy[i] = (pt[0] + 52) * sz - .5;
      xy[i + 1] = (pt[1] + 118) * sz - .5;
      xy[i + 2] = n.u - .5;
      xy[i + 3] = n.v - .5;
      xy[i + 4] = pt[2] ?? 1;
    }
    for (let k = 0; k < ind.length; k += 3) {
      const a = ind[k] * 5,
        b = ind[k + 1] * 5,
        c = ind[k + 2] * 5,
        ax = xy[a],
        ay = xy[a + 1],
        bx = xy[b],
        by = xy[b + 1],
        cx = xy[c],
        cy = xy[c + 1];
      let det = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay);
      if (abs(det) < .00001) continue;
      let x0 = max(0, ceil(min(ax, bx, cx))),
        x1 = min(w - 1, floor(max(ax, bx, cx))),
        y0 = max(0, ceil(min(ay, by, cy))),
        y1 = min(w - 1, floor(max(ay, by, cy)));
      let dbx = (cy - ay) / det,
        dby = (ax - cx) / det,
        dcx = (ay - by) / det,
        dcy = (bx - ax) / det;
      const u0 = xy[a + 2],
        ub = xy[b + 2] - u0,
        uc = xy[c + 2] - u0,
        v0 = xy[a + 3],
        vb = xy[b + 3] - v0,
        vc = xy[c + 3] - v0,
        l0 = xy[a + 4],
        lb = xy[b + 4] - l0,
        lc = xy[c + 4] - l0;
      for (let y = y0; y <= y1; y++) {
        let B = (x0 - ax) * dbx + (y - ay) * dby,
          C = (x0 - ax) * dcx + (y - ay) * dcy;
        for (let x = x0; x <= x1; x++, B += dbx, C += dcx) {
          if (B < -1e-6 || C < -1e-6 || B + C > 1.000001) continue;
          let u = u0 + ub * B + uc * C,
            v = v0 + vb * B + vc * C;
          const ix = u | 0,
            iy = v | 0;
          if (ix < 0 || ix >= tw - 1 || iy < 0 || iy >= th - 1) continue;
          let f = u - ix,
            g = v - iy,
            i = (iy * tw + ix) * 4,
            j = i + tw * 4,
            F = (1 - f) * (1 - g),
            G = f * (1 - g),
            H = (1 - f) * g,
            I = f * g;
          let alpha = F * array[i + 3] + G * array[i + 7] + H * array[j + 3] + I * array[j + 7];
          if (alpha < 1) continue;
          const pos = (y * w + x) * 4,
            inverse = 1 - alpha / 255,
            output = alpha + buf[pos + 3] * inverse,
            lum = (l0 + lb * B + lc * C) * 255 / output,
            prev = buf[pos + 3] * inverse / output;
          buf[pos] = (F * array[i] + G * array[i + 4] + H * array[j] + I * array[j + 4]) * lum + buf[pos] * prev;
          buf[pos + 1] = (F * array[i + 1] + G * array[i + 5] + H * array[j + 1] + I * array[j + 5]) * lum + buf[pos + 1] * prev;
          buf[pos + 2] = (F * array[i + 2] + G * array[i + 6] + H * array[j + 2] + I * array[j + 6]) * lum + buf[pos + 2] * prev;
          buf[pos + 3] = output;
        }
      }
    }
  }
  dessine.start = start;
  dessine.end = () => ctx.putImageData(img, 0, 0);
  return dessine;
}
// Colonne caudale. Chaque écaille suit le repère tangent/normal de sa vertèbre.
const centres = [[573, 436], [653, 486], [741, 541], [792, 622], [770, 686], [680, 721], [566, 730], [450, 732], [343, 756], [268, 808], [221, 841]];
const cp = i => centres[max(0, min(i, centres.length - 1))];
function spline(t) {
  let i = floor(t),
    u = t - i,
    a = cp(i - 1),
    b = cp(i),
    c = cp(i + 1),
    d = cp(i + 2);
  return [0, 1].map(k => mix(b[k], c[k], S(u)) + u * (1 - u) * ((1 - u) * (c[k] - a[k]) - u * (d[k] - b[k])) / 2);
}
const axis = Array.from({
  length: 161
}, (_, i) => spline(i / 16));
function tailLocal(x, y) {
  let d = 1e6,
    k = 0;
  for (let i = 0; i < axis.length; i++) {
    let p = axis[i],
      r = (x - p[0]) ** 2 + (y - p[1]) ** 2;
    if (r < d) d = r, k = i;
  }
  return {
    k,
    spine: max(0, 600 - y) * ramp(x, 600, 803)
  };
}
function vertebres(o) {
  const {
    a,
    pi,
    u,
    hx,
    hy,
    b,
    p,
    f
  } = o;
  let points = axis.map(([x, y], j) => {
    let s = j / 160,
      h = s * .79,
      rt = ramp(s, 0, .32),
      end = ramp(s, .45, 1.02),
      sweep = ramp(s, .33, .92),
      coil = ramp(s, 0, .35) * ramp(s, .74, .36);
    let w1 = sin(a - 5 * s) - sin(-5 * s),
      w2 = sin(2 * a - 10 * s) - sin(-10 * s);
    let lift = gate(b - h, 0, .24, .52, 1.29) + .82 * gate(f - h, .13, .8, 1.64, 2.21) + .7 * gate(p - h, 0, .58, 1.22, 2.17) + .52 * gate(f - h, 2.6, 3.06, 3.48, 4.22);
    let whip = gate(b - h, .45, .81, .9, 1.38) + gate(f - h, 1.55, 1.91, 2.03, 2.62) + gate(p - h, 1.32, 1.68, 1.79, 2.35);
    if (pi === 'affut') {
      lift += .22 * gate(u - h, .14, .63, .84, 1.59) + .55 * gate(u - h, 2.89, 3.42, 3.7, 4.1);
      whip += gate(u - h, .62, .92, .98, 1.51) + .95 * gate(u - h, 3.32, 3.75, 3.83, 4.15);
    }
    let liftEnd = end * end * (16 + lift * 97 + 24 * w1 + 9 * w2);
    return [x + hx * (1 - rt) + coil * (w1 * 10 + 12 * lift - 22 * whip) + sweep * (w1 * 14 + 25 * lift - 36 * whip) + liftEnd * .18, y + hy * (1 - rt) + coil * (w2 * 5 + 10 * whip - 9 * lift) + sweep * (w1 * 7 + 6 * whip) - liftEnd];
  });
  return points.map((pt, j) => {
    let prev = max(0, j - 2),
      next = min(160, j + 2),
      th = ang(points[prev], points[next]) - ang(axis[prev], axis[next]);
    return [pt[0], pt[1], cos(th), sin(th)];
  });
}
function coude(A, B, L, M, k) {
  let d = max(.01, len(A, B)),
    h = (d * d + L * L - M * M) / (2 * d),
    l = max(0, L * L - h * h);
  return rot(A, h, k * sqrt(l), ang(A, B));
}
function os(A, B, X, Y) {
  const t = ang(X, Y) - ang(A, B),
    r = len(X, Y) / len(A, B),
    c = cos(t),
    s = sin(t),
    u = cos(ang(A, B)),
    v = sin(ang(A, B));
  return (x, y) => {
    let a = x - A[0],
      b = y - A[1],
      f = (r - 1) * (u * a + v * b);
    a += f * u;
    b += f * v;
    return [X[0] + c * a - s * b, X[1] + s * a + c * b];
  };
}
function limb(A, B, C, E, P, Q, R, Z, k) {
  let J = coude(P, R, len(A, B), len(B, C), k);
  if (Q) J = Q;
  const seg1 = os(A, B, P, J),
    seg2 = os(B, C, J, R),
    seg3 = os(C, E, R, Z);
  const project = (x, y, U, V) => ((x - U[0]) * (V[0] - U[0]) + (y - U[1]) * (V[1] - U[1])) / len(U, V);
  return (x, y) => {
    let s = project(x, y, B, [B[0] + C[0] - A[0], B[1] + C[1] - A[1]]),
      v = project(x, y, C, [C[0] + E[0] - B[0], C[1] + E[1] - B[1]]);
    if (s < -26) return seg1(x, y);
    if (s < 26) return blend(seg1(x, y), seg2(x, y), ramp(s, -26, 26));
    return v < -16 ? seg2(x, y) : v > 17 ? seg3(x, y) : blend(seg2(x, y), seg3(x, y), ramp(v, -16, 17));
  };
}
// Deux hémi-faces, ancrées à la même charnière. Le côté opposé disparaît
// progressivement derrière le museau quand la tête revient de profil.
function profil(o) {
  const {
    x,
    y,
    tilt,
    cap: h,
    scale,
    gape
  } = o;
  const O = [316 + x, 179 + y],
    q = abs(h),
    dir = h < 0 ? -1 : 1;
  // La face se resserre vers la pointe du museau, et la gorge rentre sous l'os.
  const faceAvant = 1 - ramp(q, .065, .94),
    couBas = gate(o.u, .28, 1.05, 3.55, 4.23);
  const allonge = ramp(-h, .15, .98);
  const ouverture = gape - 1,
    th = ouverture * .195;
  const cx = 318 + x * .964,
    cy = 182 + y * .95;
  function face(sens) {
    const proche = sens === dir;
    const largeur = proche ? 1 : (1 - q) ** 1.43;
    const relief = proche ? 1 : 1 - ramp(q, .12, .87) * .41;
    function position(X, Y, inf = 0) {
      let dx = X - 316,
        dy = Y - 179;
      const base = cl((X - 285) / 92);
      const sommet = ramp(Y, 144, 106);
      const t = ramp(Y, 165, 240);
      // Le chanfrein tourne autour de l'axe du museau.
      const centre = 373 - 11 * sommet - 6 * inf - 6 * t;
      const profilX = dx + allonge * (22 * base - 4 * ramp(X, 316, 262));
      let frontal = (X - centre) * (.84 - .18 * sommet);
      frontal -= sommet * 9 * ramp(X, 351, 295);
      const recouvrement = mix(2.1, .81, ramp(q, .12, .87));
      let local = min(frontal, recouvrement);
      let xx = proche ? mix(local, profilX, q) : local * largeur - q * (centre - 316 + allonge * 19);
      let yy = dy + (1 - q) * (ramp(X, 316, 367) * (11 - 17 * sommet - 2 * inf) + .07 * (X - 337) * sommet);
      if (inf) yy += (1 - q) * (ramp(X, 342, 368) * 6.3 - 2);
      if (!proche) yy += q * 1.1;
      const axe = ramp(X, 306, 373),
        menton = ramp(Y, 152, 232);
      const etroit = 1 - faceAvant * (.245 + .094 * menton + .044 * axe);
      yy += faceAvant * (axe * (7.5 - 2.4 * inf) * ramp(Y, 111, 137) - 4.5 * ramp(X, 317, 277) * ramp(Y, 134, 176));
      if (inf) yy += faceAvant * (-4.9 * ramp(X, 341, 366) + 1.25 * ramp(X, 367, 384) + 1.72 * ramp(X, 354, 320));
      xx *= etroit;
      return rot(O, sens * xx * scale, yy * scale, tilt);
    }
    function tete(X, Y) {
      return position(X, Y);
    }
    function bas(X, Y) {
      let dx = X - 299,
        dy = Y - 166,
        t = cl((dx + dy * .43) / 90),
        lt = cl((dx + dy * .23) / 53);
      let v = rot([299, 166], dx, dy, th);
      return position(v[0] + ouverture * 10 * t, v[1] + (51 * t + 3 * lt) * ouverture, 1);
    }
    function gorge(X, Y) {
      const t = ramp(Y, 222, 307),
        f = ramp(o.bas, .03, .92);
      const r = position(X, Y);
      const normal = blend(r, [cx + (X - 318) * .75, cy + (Y - 182) * .74], t);

      // La gorge décrit une courbe jusqu'au sternum, sous les deux joues.
      const cote = (X - 316) / 80,
        dessous = ramp(Y, 182, 285);
      let xx = X - 316,
        yy = Y - 179;
      if (X > 371) {
        const limite = 374 - 23 * ramp(Y, 173, 252);
        xx = min(xx, limite - 316 + .19 * (X - 371));
      }
      xx += allonge * (22 * ramp(X, 285, 377) - 6 * ramp(X, 316, 262));
      const galbe = cl((Y - 175) / 114);
      xx = xx * (1 - .35 * galbe ** 1.35);
      const axial = 356 - 31 * dessous;
      const powLargeur = proche ? 1 : mix(largeur, 1, galbe * galbe * (1 - q));
      const distance = (X - axial) * (.90 + .11 * galbe) - 6 * ramp(Y, 171, 105);
      let xf = min(distance, 2.1) * powLargeur;
      xx = proche ? mix(xx, xf, 1 - q) : xf - q * (axial - 316 + allonge * 18) * (1 - .3 * galbe);
      yy += (1 - q) * ramp(X, 316, 367) * (11 - 17 * ramp(Y, 144, 106) + .9 * ramp(Y, 177, 261));
      yy -= galbe * (25 * allonge + 8 * f + 3 * abs(cote) + 22 * (1 - q));
      yy -= 6 * dessous * (1 - q) * ramp(X, 302, 271);
      const pli = ramp(Y, 149, 250),
        cou = ramp(Y, 179, 282);
      xx *= 1 - faceAvant * (.275 + .25 * pli);
      yy -= (22 * faceAvant + 5 * couBas) * cou;
      yy -= faceAvant * pli * cl((315 - X) / 50) * 6;
      const xg = sens * xx + allonge * (55 * galbe ** 1.8 + 9 * f * galbe) + 22 * f * galbe + 17 * o.pivot * galbe;
      let v = rot(O, xg * scale, yy * scale, tilt);
      if (proche && allonge > 0) {
        const x0 = X - 316,
          y0 = Y - 179;
        const pt = rot(O, (-x0 * .79 + 25 * galbe + 3 * galbe * galbe + 6 * f * galbe + 26 * ramp(X, 354, 425)) * scale, (y0 * .746 - 14 * galbe - 5 * ramp(X, 345, 266) - 18 * ramp(X, 351, 398) * ramp(Y, 155, 232)) * scale, tilt);
        v = blend(v, pt, allonge * ramp(Y, 154, 227) * .96);
      }
      if (h > 0 && proche) v = blend(normal, v, ramp(h, 1, .51));
      return [...v, relief * (1 - .53 * allonge * ramp(Y, 195, 286))];
    }
    function bouche(x, y) {
      const v = blend(tete(x, y), bas(x, y), ramp(y, 142, 207));
      return [...v, relief * (.65 + .35 * min(1, gape))];
    }
    return {
      gorge,
      tete,
      bas,
      bouche,
      sens,
      largeur,
      relief
    };
  }
  const near = face(dir),
    far = face(-dir),
    vue = q < .935 ? [far, near] : [near];
  function articuler(draw) {
    for (let n of vue) draw('cou', n.gorge);
    for (let n of vue) draw('bouche', n.bouche);
    for (let n of vue) draw('bas', (X, Y) => [...n.bas(X, Y), n.relief]);
    for (let n of vue) draw('haut', (X, Y) => [...n.tete(X, Y), n.relief]);
    const v = ramp(q, .64, .12);
    if (v > .001) draw('museau', (X, Y) => {
      let a = ramp(Y, 107, 130),
        z = X - 357;
      return rot(O, (h * (33 + 9 * a) + z * .88 * v) * scale, (-79.5 + (Y - 101) * 1.32 - .009 * z * z * a - 7 * q * a) * scale, tilt);
    });
  }
  return {
    ...near,
    vue,
    articuler
  };
}
function accessoires(c, o, rig) {
  let {
      gape,
      cap,
      scale,
      tilt,
      blink,
      regard,
      a,
      u
    } = o,
    {
      vue
    } = rig;
  for (let n of vue) {
    let E = n.tete(330, 123.5),
      lock = .72 * regard;
    let aimX = 1.2 * sin(a) + lock,
      aimY = 1.55 * sin(a * 2);
    aimX += 1.36 * o.garde - .44 * regard;
    aimY = mix(aimY, .32, o.garde + .26 * regard);
    const v = n.largeur;
    if (v < .13) continue;
    const frontal = 1 - ramp(abs(cap), .065, .94);
    c.save();
    c.translate(...E);
    c.rotate(tilt);
    c.scale(scale * n.sens * v * (1 - .18 * frontal), scale * (1 - .086 * frontal));
    c.rotate(-.25 + .49 * frontal);
    if (blink > .002) {
      c.save();
      c.globalAlpha = blink;
      ellipse(c, 0, 0, 11, 7.53, '#284219');
      line(c, [-9, -1], [9, -4], '#5b9435', 1.64);
      line(c, [-6, 4], [8, 1], '#132017', 2);
      line(c, [-8, 2], [9, 0], '#000708', 2);
      c.restore();
    }
    ellipse(c, 0, 0, 10.1, 6.25 * (1 - blink), '#07040b');
    if (blink < .994) {
      c.save();
      c.scale(1, 1 - blink);
      ellipse(c, aimX, aimY, 5.1 + .36 * lock, 4.7, '#c5111a');
      ellipse(c, aimX + 1, aimY - .75, 3.5 + .43 * lock, 3.8, '#ff5540');
      ellipse(c, aimX + 1.35, aimY, .98, 3.6, '#27020a');
      ellipse(c, aimX - 1, aimY - 1.6, 1.42, 1.3, '#ffffcb');
      c.restore();
    }
    if (frontal > .004) {
      c.globalAlpha = frontal;
      const b = new Path2D('M-16 -6 Q-9 -9 -6 -8 Q8 -5 12 -7 Q12 -5 9 -3 Q-4 -5 -9 -3 Z');
      c.fillStyle = '#061409';
      c.fill(b);
      c.beginPath();
      c.moveTo(-14, -7);
      c.quadraticCurveTo(-7, -12, 9, -7);
      c.strokeStyle = '#75ac398f';
      c.lineWidth = 1.25;
      c.stroke();
    }
    c.restore();
    halo(c, ...E, 20 + lock * 14, '#ff2312', (.22 - .02 * frontal + .23 * lock) * (1 - blink) * v);
  }
  salive(c, o, rig);

  // Quelques gouttes entraînées par les griffes à l'appui et au départ.
  for (let [moment, X, Y, sens, amp] of [[.77, 100, 674, -1, .87], [1.144, 204, 690, -1, 1], [3.72, 101, 674, 1, .62], [3.83, 203, 690, 1, .88]]) {
    const t = u - moment;
    if (t < 0 || t > .71) continue;
    c.save();
    c.lineWidth = 1.1;
    for (let j = 0; j < 2; j++) {
      let v = (t - j * .1) / .58;
      if (v <= 0 || v >= 1) continue;
      c.globalAlpha = amp * .63 * ramp(v, 0, .045) * ramp(v, 1, .16);
      for (let r = 0; r < 6; r++) {
        c.strokeStyle = ['#a2c284', '#c3cdb3', '#8dba4f', '#4d872f', '#dcd9b4', '#759a57'][r];
        c.beginPath();
        c.ellipse(X, Y + 2 * j, 17 + amp * 58 * (1 - (1 - v) ** 3), 1 + 8 * sqrt(v), 0, r + .12, r + .83);
        c.stroke();
      }
    }
    for (let j = 0; j < 11; j++) {
      let k = j + floor(moment * 664),
        tau = t - .069 * hash(k);
      if (tau < 0) continue;
      let xv = sens * (hash(k, 3) - .47) * 345,
        yv = -68 - 203 * hash(k, 4);
      let h = tau * (yv + 784 * tau),
        x = X + (hash(k, 9) - .5) * 75 + xv * tau;
      if (h > 0) continue;
      c.globalAlpha = amp * .84 * ramp(h, 0, -9);
      let r = 1 + 1.6 * hash(k, 4),
        y = Y + h;
      ellipse(c, x, y, r * .84, r * 1.6, '#223723', atan2(-xv, yv + 1568 * tau));
      ellipse(c, x - .35, y - .56, r * .64, r * .8, '#b0d486');
    }
    c.restore();
  }
}
function crane(o) {
  if (o.pi === "affut") return profil(o);
  const {
    x,
    y,
    tilt,
    roll,
    hit,
    scale,
    gape
  } = o;
  const origine = [316 + x, 179 + y];
  function tete(X, Y) {
    let a = X - 316,
      b = Y - 179;
    return rot(origine, (a * (1 - .055 * abs(roll)) + roll * ramp(a, 0, 58) * 14) * scale, (b * (1 + hit * .027) - roll * a * .05) * scale, tilt);
  }
  const ouverture = gape - 1,
    th = ouverture * .195;
  function bas(X, Y) {
    let dx = X - 299,
      dy = Y - 166,
      t = cl((dx + dy * .43) / 90),
      lt = cl((dx + dy * .23) / 53);
    let q = rot([299, 166], dx, dy, th);
    let h = (51 * t + 3 * lt) * ouverture;
    return tete(q[0] + ouverture * 10 * t, q[1] + h);
  }
  function bouche(x, y) {
    const h = ramp(y, 142, 207);
    let b = blend(tete(x, y), bas(x, y), h);
    return [...b, .65 + .35 * min(1, gape)];
  }
  return {
    tete,
    bas,
    bouche
  };
}
// Les deux poignets se posent à des instants distincts. Un coude se replie
// entre deux points d'appui, sans déplacer le bout des griffes sur la flaque.
function appuis(o) {
  const {
    sx,
    sy,
    bas,
    pivot,
    u: t,
    hx,
    hy,
    br,
    slow
  } = o;
  const at = (...keys) => curve(t, keys);
  const opp = at(0, 0, .19, -.1, .55, .76, .81, 1, 3.67, 1, 3.84, .93, 4.21, .19, 4.43, -.04, 5, 0);
  const distant = at(0, 0, .13, -.04, .36, -.37, .46, -.25, .78, 1, 3.64, 1, 3.81, .06, 3.965, -.34, 4.52, .12, 5, 0);
  const pas = at(0, 0, .48, 0, .68, -.18, .99, .87, 1.14, 1, 3.77, 1, 3.93, .91, 4.15, .61, 4.36, -.07, 4.68, .04, 5, 0);
  const leve = at(0, 0, .46, 0, .78, 1, .92, .78, 1.153, 0, 3.73, 0, 4.09, 1.81, 4.22, 1.77, 4.48, 0);
  const soul = at(0, 0, .46, .54, .78, 0, 3.67, 0, 4.08, 1.48, 4.51, .04, 5, 0);
  const press = gate(t, .79, 1.34, 3.47, 3.89);
  const S = [419 + sx + 10 * pivot + 6 * bas, 353 + sy - 4 * pivot],
    P = [331 + sx - 19 * pivot - 7 * bas, 342 + sy + 15 * pivot - 9 * bas];
  const suspension = gate(t, 3.8, 4.14, 4.255, 4.49);
  const W = [290 - 57 * pas + 7 * bas - 9 * leve + 5 * pivot + 54 * suspension, 577 + 18 * pas - 53 * leve + 7 * bas - 27 * suspension];
  const F = [271 - 76 * pas - 9 * leve + 87 * suspension, 682 - 2 * pas - 59 * leve - 36 * suspension];
  const R = [201 - 74 * opp - 12 * soul, 511 + 67 * distant + 3 * press - 16 * soul - 24 * gate(t, 3.79, 4.08, 4.21, 4.69)];
  const Z = [193 - 109 * opp - 17 * soul + 27 * gate(t, 3.82, 4.17, 4.23, 4.78), 593 + 50 * distant - 16 * soul - 24 * gate(t, 3.79, 4.08, 4.21, 4.69)];
  const O = [306 + .67 * sx - 21 * pivot - 27 * opp, 449 + .71 * sy + 24 * opp - 21 * soul];
  const arm = limb([419, 353], [393, 465], [290, 577], [271, 682], S, null, W, F, -1);
  const far = limb([331, 342], [308, 449], [201, 511], [193, 593], P, O, R, Z, 1);
  return {
    arm,
    far,
    S,
    P,
    W,
    F,
    R,
    Z,
    fermer: .69 * leve,
    griffe: gate(t, .82, 1.185, 3.72, 4.04) + gate(t, 4.19, 4.4, 4.47, 4.7) * .67,
    serre: .85 * soul,
    ecarte: gate(t, .46, .75, 3.68, 3.93)
  };
}
function animer(draw, o) {
  const {
    pi,
    u,
    b,
    p,
    f,
    a,
    x,
    y,
    tilt,
    roll,
    fan,
    gape,
    blink,
    sx,
    sy,
    hx,
    hy,
    bow,
    paw,
    br,
    slow,
    drift,
    hit,
    prep,
    roar,
    load,
    shake,
    vise,
    sac,
    recover,
    recoil,
    scale
  } = o;
  const visage = crane(o),
    {
      tete,
      bas,
      bouche
    } = visage;
  const entree = pi === 'affut',
    A = entree ? appuis(o) : null;
  let dorsale = vertebres(o);
  // Un transfert de poids, puis un second geste avec un temps de retard.
  // Les poignets décrivent des arcs. Le coude suit les longueurs des deux segments.
  const repos = pi === 'idle' ? u : -3;
  const leve = curve(repos, [.37, 0, .73, .47, 1.08, 1, 1.29, .94, 1.68, .04, 1.73, 0]);
  const sonde = curve(repos, [.43, 0, .78, -.32, 1.37, 1, 1.58, .63, 1.73, 0]);
  const pince = gate(repos, .58, .97, 1.04, 1.43),
    ouvre = gate(repos, 1.06, 1.46, 1.55, 1.88);
  const plie = gate(repos, 1.84, 2.38, 2.52, 3.04),
    tend = gate(repos, 2.61, 3.11, 3.19, 3.83);
  const serre = entree ? A.serre : gate(repos, 2.02, 2.47, 2.59, 3.04) + .64 * gate(f, .43, .91, 1, 1.38) + .47 * gate(b, .16, .55, .61, .9);
  const ecarte = entree ? A.ecarte : gate(repos, 2.76, 3.14, 3.29, 3.77) + .62 * gate(f, 1.04, 1.24, 1.63, 2.04) + .29 * shake * (.5 + .5 * sin(p * 15));
  const poids = gate(repos, .03, .45, .57, 1.12) - .67 * gate(repos, 1.5, 1.73, 1.81, 2.15);
  const fermer = entree ? A.fermer : pince + .56 * gate(f, 1.21, 1.51, 1.72, 1.95) + .47 * gate(p, .73, 1.25, 1.3, 1.67);
  const griffe = entree ? A.griffe : ouvre + .4 * gate(b, .4, .66, .72, .92) + .62 * gate(p, 1.31, 1.77, 1.86, 2.22);
  const arm = entree ? A.arm : limb([419, 353], [393, 465], [290, 577], [271, 682], [419 + sx, 353 + sy], null, [290 + 6 * slow - 41 * paw + 13 * hit - 21 * sonde + 6 * poids, 577 - 76 * paw - 6 * hit - 34 * leve + 3 * poids], [271 - 69 * paw - 30 * sonde + 10 * pince, 682 - 98 * paw - 39 * leve], -1);
  const far = entree ? A.far : limb([331, 342], [308, 449], [201, 511], [193, 593], [331 + sx, 342 + sy], [306 + .67 * sx - 15 * slow + 41 * roar + 21 * prep + 12 * plie - 9 * tend - 5 * leve, 449 + .5 * sy - 46 * roar - 23 * hit - 14 * plie + 5 * tend + 7 * leve], [201 + 19 * slow + 26 * prep + 68 * hit - 46 * roar - 16 * sac + 31 * plie - 16 * tend - 11 * leve, 511 + 11 * br + 13 * bow - 80 * roar - 17 * hit - 28 * plie + 12 * tend + 15 * leve], [193 + 21 * slow - 15 * roar + 110 * hit - 14 * sac + 34 * plie + 17 * serre - 23 * tend - 12 * leve, 593 + 19 * br - 79 * roar + 8 * bow - 39 * hit - 36 * plie + 11 * tend + 16 * leve], 1);
  const nearLeg = limb([573, 450], [499, 555], [609, 615], [592, 673], [573 + hx, 450 + hy], null, [609 + .28 * hx, 615 + .18 * hy], [592, 673], 1);
  const farLeg = limb([535, 463], [397, 560], [495, 617], [433, 658], [535 + hx, 463 + hy], null, [495 + .28 * hx, 617 + .18 * hy], [433, 658], 1);
  // Sur chaque rayon, la membrane pivote vers l'arrière du crâne avant de se coucher sur la nuque.
  const cx = 318 + x * .964,
    cy = 182 + y * .95;
  const rad = 1 + .07 * hit + .028 * roar;
  const bond = fan * (1 - fan);
  const pa = cos(tilt * .66),
    ps = sin(tilt * .66);
  const peauCou = entree ? gate(u, .23, .82, 3.8, 4.18) : 0;
  const rase = entree ? gate(u, .43, 1.005, 3.68, 4.185) : 0;
  const szCol = entree ? gate(u, .31, 1.27, 3.52, 4.32) : 0;
  function fleur(X, Y, n) {
    const dx = X - 325,
      dy = Y - 181,
      r = n.r,
      base = cl((r - .31) / .85),
      tip = cl((r - .82) / 1.07);
    const hang = ramp(Y, 312, 434) * ramp(X, 423, 283);
    let wave = (sin(2 * a + n.a * 4) - sin(n.a * 4)) * .018 + shake * .034 * sin(30 * p + n.a * 7) + .022 * n.q * br;
    let flex = base * (recoil * 20 + 4 * br) * (.81 + .19 * n.s);
    let k = cl(fan + bond * (.52 - .93 * base + .17 * n.q - .17 * n.si));
    let phi = 1.46 * k,
      splay = sin(phi),
      lay = cos(phi) - .111 * k;
    const pli = (1 - k) * n.rib;
    let reach = cl((r - .32) / .72) + max(0, r - 1.04) * .35;
    let shift = min(1.14, reach) * lay;
    let lens = rad * (1 + base * wave + .038 * tip * slow + .036 * fan);
    let rho = min(1, r / .48);
    let neck = roll * 10 + br * 3 + 6 * recoil;
    let tx = 26 + .39 * (sx - x) + 6 * slow,
      ty = 103 + .37 * (sy - y);
    let xx = mix(dx * lens, n.co * rho * (67 + pli * 4 + 22 * reach - 5 * n.si), 1 - splay) + tx * shift + roll * 11 * base * k + flex * (.48 + .92 * tip) * k - hang * (9 * slow + 17 * recoil) * k + neck * shift;
    let yy = mix(dy * lens * (1 - .055 * abs(roll)), n.si * rho * 42, 1 - splay) + ty * shift + (12 + pli * 8 + 9 * n.s + 6 * n.q) * lay * rho + tip * (13 * recoil + 6 * sin(3 * a + 5 * n.a)) * k + hang * lay * 49 + lay * (15 * n.co - 22 * n.si * n.si * n.si);
    if (entree) {
      // Faire pivoter le cône entier sur sa base et conserver l'ordre de ses plis.
      const z = cl(o.bas),
        L = szCol;
      xx += shift * (mix(tx, 20, z) - tx);
      yy += shift * (mix(ty, 109, z) - ty);
      xx *= 1 - .095 * z;
      yy += z * (5 * br + 3.1 * sin(2 * a + n.a)) * shift;
      let beta = -L * D * (45 + 12 * z) - tilt * .62 * L;
      let dx = xx * cos(beta) - yy * sin(beta),
        dy = xx * sin(beta) + yy * cos(beta);
      xx = dx;
      yy = dy;
    }
    let light = mix(.72 + .24 * n.rib + .08 * n.si, 1 + .046 * base * br * n.s + .055 * tip, k);
    return [cx + pa * xx - ps * yy, cy + pa * yy + ps * xx, light];
  }
  draw.start();
  draw('sol', (x, y) => [x, y]);
  if (entree) {
    const pose = (t, X, Y, k) => {
      if (t > .001) draw('appui', (x, y) => [X + (x - 81) * k * t, Y + (y - 20) * t ** .63]);
    };
    pose(gate(u, .49, .79, 3.67, 3.98), 106, 674, 1);
    pose(gate(u, .94, 1.15, 3.76, 4), 207, 691, .91);
  }
  draw('arriere', farLeg);
  draw('loin', (X, Y) => {
    let pt = far(X, Y),
      m = ramp(Y, 529, 604),
      k = ramp(X, 174, 197) + ramp(X, 205, 231) - 1;
    let serrage = serre * (1 - .28 * k),
      ouverture = ecarte * (1 + .19 * k);
    pt[0] += m * (k * (roar * 12 - 6 * prep + 12 * hit + 4 * br - 13 * serrage + 11 * ouverture) + 5 * slow);
    pt[1] -= m * ((3 * br + 5 * hit) * k + serrage * (8 + 5 * k) - ouverture * (4 - 4 * k));
    if (entree) {
      pt[0] += peauCou * 14 * ramp(Y, 420, 340);
      const t = gate(u, .51, .79, 3.67, 3.92) * ramp(Y, 553, 607);
      pt[1] += t * (-.12 - 6 * k + 3 * br * k + 6 * ramp(X, 227, 237));
      pt[0] -= t * (5 * slow + 4 * br * k);
    }
    return pt;
  });
  if (entree) {
    const visible = gate(u, 3.55, 3.96, 4.35, 4.75);
    if (visible > .001) draw('epaule', (x, y) => {
      const p = far(331 + (x - 331) * visible, 342 + (y - 342) * visible);
      const q = dos(343 + (x - 331) * .78, 345 + (y - 342) * .79);
      const pt = blend(p, q, visible * ramp(x, 312, 398));
      return [...pt, .49];
    });
  }
  // La voile et la collerette partagent l'angle d'ouverture. Chaque rayon
  // garde sa base sur le dos et son extrémité fléchit sous l'accélération.
  function dos(X, Y) {
    const s = ramp(X, 384, 570),
      root = ramp(Y, 382, 251) * ramp(X, 490, 370);
    if (entree) {
      const u = ramp(X, 384, 570),
        r = Y - (352 + (X - 400) * .49),
        twist = o.pivot;
      const ang = -o.bas * .405 + twist * .104;
      const pli = peauCou * ramp(X, 390, 315);
      return [X + mix(sx, hx, u) - r * sin(ang) + twist * 7 * (1 - u) + pli * 36, Y + mix(sy, hy, u) + r * (cos(ang) - 1) - o.bas * 12 * sin(u * PI) + twist * r * .04];
    }
    return [X + mix(sx, hx, s) + ramp(Y, 410, 475) * ramp(X, 525, 460) * (7 * slow + 9 * recoil) + root * (x - sx) * .74, Y + mix(sy, hy, s) + root * (y - sy) * .8];
  }
  draw('voile', (X, Y, n) => {
    const {
      bx,
      by,
      dx,
      dy,
      pointe,
      rang,
      onde
    } = n;
    const ouvert = cl(fan + bond * (.22 - .39 * rang - .14 * pointe));
    const th = D * (38 - (entree ? o.bas * 21 : 0) - 65 * ouvert + 2.4 * br + 1.6 * slow + recoil * 7 * pointe + shake * 2.7 * sin(23 * p - 4 * rang));
    const flex = sin(PI * pointe),
      q = rot(dos(bx, by), dx, dy, th);
    q[0] += pointe * (5 * slow + 4 * recoil) * rang;
    q[1] += pointe * (8 * br - 10 * recoil + 6 * (sin(a * 2 - 5 * rang) + sin(5 * rang))) + onde * flex * (1.1 - 1.6 * ouvert);
    const attache = ouvert * ramp(X, 591, 660) * ramp(Y, 409, 448) * ramp(X, 725, 700);
    if (rase > 0) {
      const t = blend(q, dos(bx - 14, by + 37), rase);
      return [...t, .77 + .045 * br];
    }
    return [...blend(q, dos(X, Y), attache), .72 + .29 * ouvert + .06 * onde * flex + .035 * br];
  });
  draw('flanc', dos);
  draw('nuque', (X, Y) => {
    let r = ramp(Y, 212, 362),
      v = tete(X, Y),
      end = [X + sx, Y + sy],
      q = blend(v, end, r);
    if (entree) {
      let v = rot([316 + x, 179 + y], X - 316, Y - 179, tilt);
      let dst = dos(X, Y),
        b = blend(v, dst, r);
      return [...blend([b[0] + o.bas * (Y - 318) * .16 * r, b[1] - o.bas * (X - 348) * .27 * sin(PI * r)], dos(369, 348), peauCou), .81 + .14 * r];
    }
    return [q[0] + sin(r * PI) * (X - 345) * sac * .21, q[1], .81 + .14 * r];
  });
  // Courbes guides pour la ligne de crête et la gorge. La section la plus
  // large suit les omoplates, l'autre extrémité reste derrière l'occiput.
  if (entree && peauCou > .0001) {
    const H = [316 + x, 179 + y],
      L = cl(o.bas),
      front = 1 - abs(o.cap);
    const p = dos(380, 291),
      q = dos(508, 318),
      fin = dos(560, 360);
    let omoplate = [A.S[0] - 22, A.S[1] - 85],
      nuque = [H[0] + 14 + front * 6, H[1] - 55 + 13 * front];
    const surf = [nuque, [mix(nuque[0], q[0], .315), mix(nuque[1], p[1], .38) - 8], [mix(nuque[0], q[0], .625), min(p[1] - 44, omoplate[1] - 33)], [q[0], q[1] - 9], [fin[0], fin[1] - 3]];
    const gorge = [[H[0] - 31 + 13 * front, H[1] + 28], [mix(H[0], A.S[0], .28) - 10, H[1] + 77 + front * 6], [A.S[0] - 26, A.S[1] + 41], dos(509, 424), dos(560, 413)];
    function courbe(p, u) {
      let i = min(3, floor(u * 4)),
        t = u * 4 - i,
        j = max(i - 1, 0),
        k = min(4, i + 2);
      let c = t * t * (3 - 2 * t),
        e = t * (1 - t) * .5;
      const axe = d => mix(p[i][d], p[i + 1][d], c) + e * ((1 - t) * (p[i + 1][d] - p[j][d]) - t * (p[k][d] - p[i][d]));
      return [axe(0), axe(1)];
    }
    const centre = dos(427, 350);
    draw('echine', (X, Y, n) => {
      let {
        axe: z,
        section: v
      } = n;
      let w = blend(courbe(surf, z), courbe(gorge, z), v);
      let vole = sin(PI * z) * sin(2 * a - 4 * z) * 2;
      w[1] += vole;
      return [...blend(centre, w, peauCou), .79 + .41 * ramp(z, 0, .49) + .23 * ramp(v, .8, .2) + .03 * cos(z * 12 - 3 * a)];
    });
  }
  draw('cuisse', nearLeg);
  draw('avant', (X, Y) => {
    let pt = arm(X, Y);
    let g = ramp(Y, 604, 686),
      toe = cl((X - 270) / 32),
      edge = ramp(X + Y * .75, 771, 805) * ramp(Y, 551, 459);
    let digit = ramp(X, 246, 270) + ramp(X, 268, 306) - 1;
    pt[0] += g * paw * ((X - 266) * .29 - 13);
    pt[1] += g * paw * (toe * 21 - 5);
    let m = ramp(Y, 609, 685);
    pt[0] += m * (digit * (griffe * 11 - fermer * 11) + 3 * leve + 4 * fermer);
    pt[1] -= m * ((9 + 5 * digit) * fermer + (5 + 6 * digit) * griffe + leve * digit * 6);
    pt[0] += edge * (recoil * 5 + br * 3);
    pt[1] += edge * (recoil * 8 + br * 3);
    return pt;
  });
  if (entree && peauCou > 0) {
    draw('scapula', (X, Y) => {
      const q = arm(419 + (X - 330) * .96, 353 + (Y - 342) * .91);
      const orig = arm(419, 347);
      const s = blend(orig, q, peauCou);
      return [...s, .77 + .28 * ramp(Y, 291, 361)];
    });
  }
  draw('queue', (X, Y, n) => {
    let [px, py, c, s] = dorsale[n.k],
      dx = X - axis[n.k][0],
      dy = Y - axis[n.k][1],
      q = n.spine;
    return [px + dx * c - dy * s + q * .067 * br, py + dy * c + dx * s + q * (.12 * recoil - .09 * slow), 1 + .035 * sin(2 * a - n.k * .047)];
  });
  if (rase < .99999) {
    if (rase === 0) draw('fleur', fleur);else draw('fleur', (X, Y, n) => {
      const pt = fleur(X, Y, n);
      const cible = [316 + x + (26 + 22 * n.si) * o.bas, 179 + y + o.bas * 16];
      return [...blend(pt, cible, rase), pt[2] * (1 - rase * .42)];
    });
  }
  if (entree) visage.articuler(draw);else {
    draw('cou', (X, Y) => {
      let t = ramp(Y, 222, 307),
        r = tete(X, Y);
      let g = sac * ramp(Y, 168, 236);
      r[0] += (X - 317) * g * .3;
      r[1] += g * 6;
      return blend(r, [cx + (X - 318) * (.98 - .23 * (1 - fan)), cy + (Y - 182) * (.96 - .22 * (1 - fan))], t);
    });
    draw('bouche', bouche);
    draw('bas', bas);
    draw('haut', tete);
  }
  draw.end();
  return {
    tete,
    bas,
    fleur,
    far,
    arm,
    A,
    vue: visage.vue
  };
}
function halo(c, x, y, r, col, a) {
  if (a <= .001) return;
  c.save();
  c.globalAlpha *= cl(a);
  c.globalCompositeOperation = "lighter";
  let grad = c.createRadialGradient(x, y, 0, x, y, r);
  for (let [d, v] of [[0, 'ed'], [.18, '9e'], [.46, '46'], [.75, '10'], [1, '00']]) grad.addColorStop(d, col + v);
  c.fillStyle = grad;
  c.fillRect(x - r, y - r, 2 * r, 2 * r);
  c.restore();
}
function drop(c, x, y, r, ang, bright = true) {
  ellipse(c, x, y, r * .79, r * 1.58, '#172a08', ang);
  ellipse(c, x, y - .54, r * .57, r * 1.28, bright ? '#98ce30' : '#679126', ang);
  ellipse(c, x - r * .21, y - .65 * r, .26 * r, .51 * r, '#f3ffac', ang);
}
function fil(c, U, V, k, width = 1) {
  c.beginPath();
  c.moveTo(...U);
  c.quadraticCurveTo((U[0] + V[0]) * .5 + k, (U[1] + V[1]) * .5, ...V);
  c.lineWidth = width * 2.16;
  c.strokeStyle = '#14290cdb';
  c.stroke();
  c.lineWidth = width;
  c.strokeStyle = '#bded72da';
  c.stroke();
}
function salive(c, o, rig) {
  let {
      gape,
      hit,
      roar,
      b,
      p,
      f,
      pi,
      u,
      a,
      br,
      shake,
      recoil
    } = o,
    {
      tete,
      bas,
      fleur
    } = rig;
  for (let [xx, yy, x2, y2] of [[348, 149, 342, 207], [377, 144, 370, 211], [319, 157, 327, 191]]) {
    let A = tete(xx, yy),
      B = bas(x2, y2);
    if (B[1] - A[1] > 2) {
      let pt = blend(A, B, .33 + .17 * sin(a * 2 + xx));
      pt[0] += sin(a + xx) * 1.5 + recoil * 4;
      fil(c, A, B, (pt[0] - A[0]) * .67, xx === 377 ? 1.12 : .9);
      ellipse(c, ...A, 1.48, 2.49, '#bdf378ad');
    }
  }
  let c1 = bas(363, 228),
    c2 = bas(339, 222);
  for (let k = 0; k < 2; k++) {
    let head = k ? c2 : c1,
      v = mod(a / T * (pi === 'venin' ? 4 : pi === 'idle' ? 3 : 2) + .4 * k + .14, 1);
    let l = (.4 + .3 * gape + .3 * roar) * (13 + 29 * S(v) - 15 * ramp(v, .8, 1)),
      shift = 9 * recoil + 3 * br + 2.6 * sin(a * 3 + 2 * k);
    let pt = add(head, shift, l - 8 * ramp(v, .8, 1));
    fil(c, head, pt, shift * .7, k ? .84 : 1.39);
    drop(c, ...pt, (k ? 1.62 : 2.72) * (.78 + .46 * sin(v * PI)), .28 * sin(a));
  }

  // La vitesse initiale d'une goutte est fixée au moment où elle quitte la dent.
  const jets = pi === 'parade' ? [[.91, 12], [1.41, 8], [1.95, 10], [2.43, 6]] : pi === 'morsure' ? [[.928, 24], [1.332, 7]] : pi === 'venin' ? [[2.08, 12], [2.43, 11], [3.1, 5]] : [];
  for (let [t, n] of jets) {
    let dt = u - t;
    if (dt < 0 || dt > 1.08) continue;
    let q = pose(t, pi),
      src = crane(q).bas(371, 213);
    for (let i = 0; i < n; i++) {
      let k = i + floor(t * 231),
        v = dt - hash(k, 1) * .063;
      if (v < 0) continue;
      let vx = 60 + 490 * hash(k, 2),
        vy = -276 + hash(k, 3) * 425 + q.tilt * 510;
      let x = src[0] + vx * v,
        y = src[1] + vy * v + 920 * v * v;
      if (y > 686 || x > 946) continue;
      let alpha = ramp(v, .78, .34) * ramp(x, 942, 823) * ramp(y, 686, 611),
        r = 1.2 + hash(k, 4) * 2;
      if (alpha < .01) continue;
      c.save();
      c.globalAlpha = alpha;
      if (i % 4 === 0) fil(c, [x, y], [x - vx * .023, y - (vy + 1840 * v) * .023], 0, .91);
      drop(c, x, y, r, atan2(vy + 1840 * v, vx) - PI / 2);
      c.restore();
    }
  }
  for (let i = 0; i < 5; i++) {
    let period = 2;
    let time = mod(u - .28 - i * .283, period),
      start = mod(u - time, durees[pi]);
    if (i === 1 || i === 2 || time > .92 || start > u || u > durees[pi] - .01) continue;
    let r = pose(start, pi),
      h = crane(r);
    let v = i === 0 ? h.bas(363, 229) : i === 3 ? h.bas(346, 221) : [679 + r.hx, 553 + r.hy];
    let y = v[1] + 56 * time + 1090 * time * time,
      x = v[0] + (r.hit * 175 + sin(i * 16 + start) * 34) * time;
    let ground = i === 4 ? 646 : 679 + 9 * i;
    if (y < ground) {
      c.save();
      c.globalAlpha = ramp(time, 0, .082) * ramp(y, ground, ground - 36) * ramp(u, durees[pi], durees[pi] - .25);
      drop(c, x, y, 1.9 + hash(i, 6) * 1.1, .03, false);
      c.restore();
    } else if (y < ground + 195) {
      let z = (y - ground) / 195;
      c.save();
      c.globalAlpha = (1 - z) * ramp(u, durees[pi], durees[pi] - .25);
      c.strokeStyle = '#9ec360bb';
      c.lineWidth = 1.2;
      c.beginPath();
      c.ellipse(x, ground, 3 + z * 25, 1 + z * 4, 0, 0, T);
      c.stroke();
      for (let j = 0; j < 4; j++) ellipse(c, x + (hash(j, 1) - .5) * 36 * z, ground - 17 * sin(z * PI) * hash(j, 2), 1.6, 1.6, '#a1cf45');
      c.restore();
    }
  }
}
function effets(c, rig, o, jet) {
  let {
      tete,
      bas
    } = rig,
    {
      pi,
      a,
      blink,
      br,
      b,
      p,
      f,
      gape,
      hit,
      roar,
      vise,
      sac,
      tilt,
      scale,
      shake,
      roll
    } = o;
  if (pi === 'affut') return accessoires(c, o, rig);
  let E = tete(330, 123.5),
    lock = hit + .82 * roar + .71 * vise;
  let aimX = 1.2 * sin(a) + lock,
    aimY = 1.55 * sin(a * 2) + 1.4 * hit;
  if (f > 0) {
    aimX = mix(aimX, -.82, vise);
    aimY = mix(aimY, 1, vise);
  }
  c.save();
  c.translate(...E);
  c.rotate(tilt - .25);
  c.scale(scale, scale);
  if (blink > .002) {
    c.save();
    c.globalAlpha = blink;
    ellipse(c, 0, 0, 11, 7.53, '#284219');
    line(c, [-9, -1], [9, -4], '#5b9435', 1.64);
    line(c, [-6, 4], [8, 1], '#132017', 2);
    line(c, [-8, 2], [9, 0], '#000708', 2);
    c.restore();
  }
  ellipse(c, 0, 0, 10.1, 6.25 * (1 - blink), '#07040b');
  if (blink < .994) {
    c.save();
    c.scale(1, 1 - blink);
    ellipse(c, aimX, aimY, 5.1 + lock, 4.7, '#c5111a');
    ellipse(c, aimX + 1, aimY - .75, 3.5 + lock, 3.8, '#ff5540');
    ellipse(c, aimX + 1.35, aimY, .98, 3.6, '#27020a');
    ellipse(c, aimX - 1, aimY - 1.6, 1.42, 1.3, '#ffffcb');
    c.restore();
  }
  c.restore();
  halo(c, ...E, 20 + lock * 14, '#ff2312', (.22 + .39 * lock) * (1 - blink));
  salive(c, o, rig);
  if (pi === 'venin') crachat(c, o, rig, jet);
}
// Les gouttes partagent un champ de densité. Leur contour se soude dans le jet,
// puis se sépare quand la vitesse radiale étire les filaments à l'impact.
// Un seul tampon de liquide par fiche, alloué au premier crachat.
function liquide(c, jet) {
  const n = min(832, max(240, Math.round(c.canvas.width * .8125)));
  if (jet.sheet?.width !== n) {
    const sheet = make(n, n),
      cx = sheet.getContext('2d'),
      img = cx.createImageData(n, n);
    Object.assign(jet, {
      sheet,
      cx,
      img,
      h: new Float32Array(n * n),
      ux: new Float32Array(n),
      uy: new Float32Array(n)
    });
  }
  const {
      sheet,
      cx,
      img,
      h,
      ux,
      uy
    } = jet,
    pix = img.data,
    z = n / 1024;
  let lt = n,
    rt = 0,
    top = n,
    bot = 0;
  h.fill(0);
  pix.fill(0);
  function blob(x, y, r, aspect = 1, angle = 0, weight = 1) {
    if (r < .71) return;
    const px = (52 + x) * z,
      py = (118 + y) * z,
      rx = r * z,
      ry = rx * aspect,
      w = max(rx, ry),
      ca = cos(angle),
      sa = sin(angle);
    const x0 = max(2, floor(px - w)),
      x1 = min(n - 3, ceil(px + w)),
      y0 = max(2, floor(py - w)),
      y1 = min(n - 3, ceil(py + w));
    lt = min(lt, x0);
    rt = max(rt, x1);
    top = min(top, y0);
    bot = max(bot, y1);
    const q = 1 / (rx * rx),
      p = 1 / (ry * ry),
      A = ca * ca * q + sa * sa * p,
      B = 2 * ca * sa * (q - p),
      C = sa * sa * q + ca * ca * p;
    for (let b = y0; b <= y1; b++) {
      const v = b - py,
        bc = B * v,
        cc = 1 - C * v * v;
      for (let a = x0, i = b * n + a; a <= x1; a++, i++) {
        let u = a - px,
          l = cc - u * (A * u + bc);
        if (l > 0) h[i] += weight * l * l * l;
      }
    }
  }
  function paint(t) {
    if (rt <= lt || bot <= top) return;
    for (let i = lt; i <= rt; i++) ux[i] = sin(i * .093 / z + t * 5) * .5 + sin(i * .187 / z - t * 8) * .21 + sin(i * .68 / z + t * 6) * .1;
    for (let j = top; j <= bot; j++) uy[j] = sin(j * .113 / z - t * 7) * .4 + sin(j * .218 / z + t * 12) * .19 + sin(j * .62 / z - t * 15) * .08;
    for (let j = top; j <= bot; j++) for (let i = lt, k = j * n + i; i <= rt; i++, k++) {
      let v = h[k];
      if (v < .115) continue;
      let noise = ux[i] + uy[j];
      v *= 1 + .105 * noise;
      let dx = (h[k - 1] - h[k + 1]) * z,
        dy = (h[k - n] - h[k + n]) * z;
      let slope = sqrt(dx * dx + dy * dy) + .0001,
        edge = max(.036, slope * .55);
      let alpha = cl(.5 + (v - .266) / edge);
      if (alpha < .005) continue;
      let d = (v - .266) / slope,
        ns = 1 / sqrt(dx * dx + dy * dy + .0034 * v * v);
      let light = -(dx * .55 + dy * .83) * ns;
      let gleam = cl(1 - abs(light - .81) * 8.2);
      let rim = cl(1 - abs(d - 3.1) * .84);
      let inner = cl((v - .4) * .68);
      let aa = cl((d - .7) * 1.5);
      let lit = cl(.41 + .44 * light + .097 * noise + inner * .14);
      let mul = cl(.21 + .75 * aa + .28 * light),
        high = (gleam ** 2 * .91 + .39 * rim + .88 * cl((light - .93) * 12)) * aa;
      let L = cl(.84 - v) * cl(-light) * .55;
      let pos = k * 4;
      pix[pos] = mul * (22 + lit * 157 + L * 154 + 63 * rim) + high * 163;
      pix[pos + 1] = mul * (84 + lit * 191 + L * 179 + 54 * rim) + high * 147;
      pix[pos + 2] = mul * (11 + lit * 6 + L * 30 + 20 * rim) + high * 200;
      pix[pos + 3] = 255 * alpha * min(1, .93 + high * .1 + (1 - aa) * .08);
    }
    cx.putImageData(img, 0, 0);
    c.drawImage(sheet, -52, -118, 1024, 1024);
  }
  return {
    blob,
    paint
  };
}
function crachat(c, o, rig, jet) {
  const rand = (i, k) => hash((i + 119) * 92737 + k * 73, k * 71 + 1931);
  const {
      f,
      sac,
      a
    } = o,
    {
      tete,
      bas
    } = rig;
  const origin = blend(tete(350, 150), bas(350, 209), .53);
  const pression = gate(f, .96, 1.81, 1.97, 2.1);
  if (pression > 0) {
    c.save();
    c.globalAlpha = .72 * pression;
    const rise = ramp(f, 1.6, 2.04);
    let at = tete(326 + 15 * rise, 237 - 41 * rise);
    halo(c, ...at, 72, '#78ea1d', .54 * pression);
    for (let k = 0; k < 8; k++) {
      let x = 287 + 9 * k,
        amp = sin(k * .97) * 9;
      let u = tete(x + amp, 212 + 3 * amp * .4),
        v = tete(x - 9, 248 + amp),
        w = tete(x + amp - 11, 263 + amp * .78);
      c.beginPath();
      c.moveTo(...u);
      c.quadraticCurveTo(...v, ...w);
      c.lineWidth = 1 + hash(k, 2);
      c.strokeStyle = '#98d0279c';
      c.stroke();
    }
    c.restore();
  }
  const launch = f - 2,
    impact = launch - .3;
  let lip = gate(f, 1.76, 1.975, 2.35, 2.62);
  if (lip > 0) halo(c, ...origin, 54, '#92fa0c', .67 * lip);
  if (launch < -.11 || impact > 1.55) return;
  const {
    blob,
    paint
  } = liquide(c, jet);
  // Chaque paquet est émis de l'intérieur de la bouche à son instant de départ.
  if (launch < .75) {
    const srcAt = t => {
      let rig = crane(pose(2 + t, 'venin'));
      return blend(rig.tete(350, 150), rig.bas(350, 209), .53);
    };
    const h = gate(launch, -.11, .02, .36, .48);
    blob(...origin, 21 * h, 1.08, -.28);
    let last = min(.381, launch),
      first = max(0, launch - .30);
    for (let e = last; e >= first - 1e-6; e -= .0055) {
      let life = (launch - e) / .30;
      let q = life / (1.59 - .59 * life),
        r = 1 + 2.25 * q;
      let [mx, my] = srcAt(e),
        lead = 1 - ramp(e, 0, .066);
      let px = mix(mx, 568 + 28 * sin(e * 12), q) + q * (16 * sin(e * 61) + cos(e * 89) * 12) + 22 * sin(life * PI);
      let py = mix(my, 405 + 27 * sin(22 * e), q) + q * 13 * cos(e * 62) + 15 * q * q;
      let w = (11 + 3.2 * sin(41 * e) + 1.85 * sin(e * 143) + 4.2 * lead) * r * ramp(e, .39, .306);
      blob(px, py, w * 1.13, 1.24, -.32, .81);
      if (e < .0055 && lead > 0) for (let l = 0; l < 9; l++) {
        let th = l * T / 9 + life * .86,
          dist = w * (.99 + rand(l, 31) * 1.46);
        let gl = w * (.37 + rand(l, 9) * .54);
        blob(px + cos(th) * dist, py + sin(th) * dist * .8, gl * lead, 1.31, th - PI / 2);
        blob(px + cos(th) * dist * .58, py + sin(th) * dist * .54, gl * .68 * lead, 1.64, th - PI / 2);
      }
      if (e < .27) {
        const tail = cl((.34 - e) / .14);
        for (let l = 0; l < 3; l++) {
          let th = l * T / 3 + sin(e * 22) + l * .9,
            dist = (.5 + q) * 26 * (1.52 + 1.11 * sin(e * 17 + l * 4));
          blob(px + dist * cos(th), py + dist * .61 * sin(th), (.5 + .29 * sin(e * 76 + l)) * w * tail, 1.3, -.25);
        }
      }
    }
    // Traînées détachées du corps du crachat.
    for (let i = 0; i < 94; i++) {
      let e = .329 * rand(i, 8) ** 2,
        q = (launch - e) / .338;
      if (q <= 0 || q > 1) continue;
      q = q / (1.23 - .23 * q);
      let [x, y] = srcAt(e),
        th = rand(i, 9) * T,
        d = (80 + 154 * rand(i, 2)) * q;
      let dx = cos(th) * d,
        dy = sin(th) * d * .91;
      let X = mix(x, 539, q) + dx,
        Y = mix(y, 383, q) + dy + q * q * 41;
      let r = (4 + rand(i, 1) * 11) * (.33 + q) * ramp(q, 1, .7);
      blob(X, Y, r, 1.38 + rand(i, 6) * 1.6, atan2(131 + dy, 67 + dx) - PI / 2);
    }
  }
  if (impact >= -.028) {
    const t = max(0, impact),
      spread = 1 - Math.exp(-11.6 * t),
      swell = gate(impact, -.028, .051, .21, .695);
    let x = 561 - 23 * spread + 16 * t * t,
      y = 403 + 3 * spread + 118 * t * t,
      span = 77 + 84 * spread;
    if (swell > .001) {
      blob(x, y, 96 * swell * (1 + .6 * spread), .88, -.4);
      for (let i = 0; i < 13; i++) {
        let th = i * T / 13 + rand(i, 12) * .42,
          dist = (.45 + .4 * rand(i, 9)) * span;
        let r = swell * (33 + rand(i, 3) * 62) * (1 + .4 * spread);
        blob(x + cos(th) * dist, y + sin(th) * dist * .82 + t * t * rand(i, 31) * 142, r, 1.32, th + .85);
      }
    }
    for (let i = 0; i < 18; i++) {
      let th = i * T / 18 + .31 * rand(i, 2) + .06,
        side = cos(th),
        vert = sin(th);
      let length = (122 + rand(i, 5) * 242) * (1 - .075 * side),
        l = length * (spread * .88 + .12);
      let g = gate(impact, -.014, .042, .19 + rand(i, 1) * .21, .66 + rand(i, 1) * .51);
      let flow = 1.25 * t * t * (31 + rand(i, 15) * 92);
      let dropR = (12 + 28 * rand(i, 13)) * g * (.45 + .55 * spread);
      let X = x + side * l,
        Y = y + vert * l * .85 + flow;
      let angle = th + PI / 2;
      if (g > 0) {
        blob(X, Y, dropR, 1.1 + rand(i, 31) * .67, angle);
        let bend = (rand(i, 3) - .47) * 122;
        let steps = ceil(length / 7);
        for (let j = 0; j <= steps; j++) {
          let q = .26 + .74 * j / steps,
            stretch = sin(q * PI),
            tail = g * ramp(t, .48 + .21 * q + .072 * rand(i, 7), .26 + .083 * q);
          let rad = (9 + (1 - q) ** 3 * 99 + 4 * sin(q * 11 + i * 3)) * tail * (.76 + rand(i, 8) * .69);
          if (rad < 3.12) continue;
          blob(x + side * l * q + stretch * bend, y + vert * l * .85 * q + flow * q * q + stretch * (rand(i, 63) - .5) * 72, rad, 1.93, angle, .83);
        }
      }
      if (t > .18) {
        let u = t - .18,
          fall = (141 + rand(i, 32) * 285) * u * u;
        let atX = 539 + side * length,
          atY = 418 + vert * length * .85,
          sz = gate(u, 0, .09, .43, .79 + rand(i, 11) * .4) * ramp(atY + fall, 850, 738);
        let r = (7 + 17 * rand(i, 23)) * sz;
        if (i % 4 !== 2 && r > 0) {
          let step = ceil(fall / 5) + 2;
          for (let j = 0; j <= step; j++) {
            let q = j / step;
            if (q < ramp(u, .39, .9)) continue;
            if (r > 5) blob(atX + q * sin(i) * 6, atY + fall * q, r * (.28 + .23 * (1 - q) + .07 * sin(i + q * 7)), 1.85, 0);
          }
          blob(atX + sin(i) * 6, atY + fall, r, 1.51, .02);
        }
      }
    }
    if (t > .19 && t < .71) {
      // La pellicule se troue en s'étirant, puis les bords ruissellent.
      for (let j = 0; j < 21; j++) {
        let angle = rand(j, 92) * T,
          dist = rand(j, 93) * 157;
        let r = (10 + 66 * rand(j, 94)) * ramp(t, .19 + .21 * rand(j, 99), .585);
        blob(x + cos(angle) * dist, y + sin(angle) * dist * .8 + (t - .3) * 98, r, 1.36, .41, -6);
      }
    }
    for (let i = 0; i < 95; i++) {
      let v = t - rand(i, 24) * .082;
      if (v < 0) continue;
      const th = rand(i, 18) * T,
        d = (1 - Math.exp(-6.1 * v)) * (209 + rand(i, 22) * 244);
      const X = 530 + cos(th) * d,
        Y = 381 + sin(th) * d * .83 + v * v * 331;
      const fade = gate(v, 0, .041, .19, .52 + rand(i, 1) * .42) * ramp(Y, 863, 773) * ramp(X, 936, 852);
      blob(X, Y, (4.5 + rand(i, 6) ** 2 * 17) * fade, 1.65 - .51 * cl(v * 2), th + PI / 2);
    }
  }
  paint(launch);
  if (impact > .015 && impact < .47) {
    let t = impact,
      w = gate(t, .015, .096, .27, .47);
    c.save();
    c.globalAlpha = .78 * w;
    for (let i = 0; i < 36; i++) {
      let theta = rand(i, 36) * T,
        d = rand(i, 35) * 151 * (1 - Math.exp(-10 * t));
      let x = 549 + cos(theta) * d,
        y = 397 + sin(theta) * d * .8 + t * t * 153;
      let radius = (1.15 + rand(i, 32) ** 4 * 6.61) * w;
      c.beginPath();
      c.arc(x, y, radius, 0, T);
      c.strokeStyle = '#3469079a';
      c.lineWidth = .9;
      c.stroke();
      c.beginPath();
      c.arc(x, y, radius, 3.8, 5.15);
      c.strokeStyle = '#fcffcb';
      c.lineWidth = 1.38;
      c.stroke();
    }
    c.restore();
  }
}

// Le maillage de la V5 peut être calculé par le GPU. L’affichage, le venin et
// les détails restent sur le canvas 2D du Codex, à sa densité effective.
function acceleration(ctx, parts, signal) {
  const target = make(ctx.canvas.width, ctx.canvas.height);
  const gl = target.getContext('webgl', {
    alpha: true,
    antialias: false,
    premultipliedAlpha: true,
    depth: false,
    stencil: false,
    failIfMajorPerformanceCaveat: true
  });
  if (!gl) return null;
  const liberer = () => gl.getExtension('WEBGL_lose_context')?.loseContext();
  try {
    function shader(kind, src) {
      const sh = gl.createShader(kind);
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(sh));
      return sh;
    }
    const program = gl.createProgram();
    gl.attachShader(program, shader(gl.VERTEX_SHADER, 'attribute vec2 pos; attribute vec3 uv; varying highp vec3 tex; void main(){gl_Position=vec4((pos.x+52.)/512.-1.,1.-(pos.y+118.)/512.,0.,1.);tex=uv;}'));
    gl.attachShader(program, shader(gl.FRAGMENT_SHADER, 'precision highp float;uniform sampler2D skin; varying highp vec3 tex;void main(){ vec4 a=texture2D(skin,tex.xy);gl_FragColor=vec4(min(a.rgb*tex.z,vec3(a.a)),a.a);}'));
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
    gl.useProgram(program);
    const pos = gl.getAttribLocation(program, 'pos'),
      uv = gl.getAttribLocation(program, 'uv');
    gl.enableVertexAttribArray(pos);
    gl.enableVertexAttribArray(uv);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.clearColor(0, 0, 0, 0);
    const cache = {};
    for (let [key, piece] of Object.entries(parts)) {
      let vbo = gl.createBuffer(),
        idx = gl.createBuffer(),
        tex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, piece.w, piece.h, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(piece.array.buffer, piece.array.byteOffset, piece.array.byteLength));
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, idx);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, piece.ind, gl.STATIC_DRAW);
      cache[key] = {
        vbo,
        idx,
        tex
      };
    }
    if (gl.getError() !== gl.NO_ERROR) throw Error('Textures de la Sangogne indisponibles');
    function draw(id, fn) {
      const {
          vs,
          xy,
          w,
          h,
          ind
        } = parts[id],
        {
          tex,
          vbo,
          idx
        } = cache[id];
      for (let i = 0, k = 0; i < vs.length; i++, k += 5) {
        let n = vs[i],
          pt = fn(n.x, n.y, n);
        xy[k] = pt[0];
        xy[k + 1] = pt[1];
        xy[k + 2] = n.u / w;
        xy[k + 3] = n.v / h;
        xy[k + 4] = pt[2] ?? 1;
      }
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
      gl.bufferData(gl.ARRAY_BUFFER, xy, gl.STREAM_DRAW);
      gl.vertexAttribPointer(pos, 2, gl.FLOAT, false, 20, 0);
      gl.vertexAttribPointer(uv, 3, gl.FLOAT, false, 20, 8);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, idx);
      gl.drawElements(gl.TRIANGLES, ind.length, gl.UNSIGNED_SHORT, 0);
    }
    draw.start = () => {
      if (target.width !== ctx.canvas.width) {
        target.width = target.height = ctx.canvas.width;
        gl.viewport(0, 0, target.width, target.height);
      }
      gl.clear(gl.COLOR_BUFFER_BIT);
    };
    draw.end = () => ctx.drawImage(target, 0, 0);
    draw.lost = () => gl.isContextLost();
    signal?.addEventListener('abort', liberer, {
      once: true
    });
    return draw;
  } catch (error) {
    liberer();
    console.warn('Sangogne vipérine, repli sur le dessin 2D', error);
    return null;
  }
}
export async function createRenderer([image], signal) {
  const parts = await textures(image, signal);
  const jet = {};
  let draw;
  return (ctx, frame, special, variant) => {
    if (!draw) draw = acceleration(ctx, parts, signal) || moteur(ctx, parts);
    if (draw.lost?.()) draw = moteur(ctx, parts);
    const phase = special ? gestes[variant] : 'idle';
    const o = pose(frame / 30, phase);
    // Le maillage couvre tout le carré de 1024 unités, y compris la queue
    // au premier plan. La vue a déjà dimensionné et effacé sa surface.
    ctx.save();
    ctx.resetTransform();
    const rig = animer(draw, o);
    const k = ctx.canvas.width / 1024;
    ctx.scale(k, k);
    ctx.translate(52, 118);
    ctx.lineCap = 'round';
    effets(ctx, rig, o, jet);
    ctx.restore();
  };
}
