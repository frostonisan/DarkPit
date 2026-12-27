// The Dark Pit · Le Profanateur engoulemort
const rects = {
  "sceptre": [3, 3, 49, 547, 438, 155],
  "tissu": [58, 3, 206, 248, 107, 453],
  "haillon": [270, 3, 124, 219, 250, 472],
  "torse": [400, 3, 161, 217, 219, 172],
  "tissu2": [567, 3, 198, 215, 102, 490],
  "orbe": [771, 3, 158, 207, 392, 0],
  "mollet": [935, 3, 60, 181, 363, 506],
  "bassin": [3, 556, 189, 146, 226, 372],
  "lambeau": [198, 556, 70, 142, 222, 520],
  "fil": [274, 556, 102, 141, 401, 101],
  "avantD": [382, 556, 81, 134, 371, 285],
  "cuisse": [469, 556, 136, 133, 304, 424],
  "entrailles": [611, 556, 126, 130, 236, 379],
  "cotes": [743, 556, 122, 124, 222, 240],
  "griffe": [871, 556, 55, 120, 488, 94],
  "brasD": [932, 556, 51, 117, 343, 267],
  "cou": [3, 708, 69, 115, 291, 149],
  "tendon": [78, 708, 80, 112, 132, 391],
  "avant": [164, 708, 83, 111, 138, 308],
  "pli": [253, 708, 121, 109, 188, 431],
  "bras": [380, 708, 111, 108, 159, 226],
  "vrille": [497, 708, 162, 105, 308, 8],
  "pointe": [665, 708, 84, 104, 442, 532],
  "tronc": [755, 708, 103, 100, 220, 323],
  "dos": [864, 708, 104, 97, 170, 153],
  "main": [3, 829, 95, 90, 174, 403],
  "boucle": [104, 829, 73, 89, 447, 335],
  "corne1": [183, 829, 97, 89, 71, 183],
  "crane": [286, 829, 101, 78, 303, 136],
  "corne4": [393, 829, 91, 78, 205, 118],
  "crochet": [490, 829, 80, 77, 133, 211],
  "doigts": [576, 829, 57, 76, 212, 417],
  "pied": [639, 829, 63, 76, 161, 656],
  "pic": [708, 829, 76, 75, 370, 431],
  "poing": [790, 829, 68, 73, 427, 246],
  "machoire": [864, 829, 47, 71, 339, 180],
  "corne2": [917, 829, 56, 71, 143, 150],
  "ver": [3, 925, 95, 68, 142, 64],
  "deltoide": [104, 925, 78, 66, 201, 211],
  "corne3": [188, 925, 105, 66, 100, 117],
  "genou": [299, 925, 66, 66, 377, 492],
  "coude": [371, 925, 57, 60, 140, 286],
  "langue": [434, 925, 64, 60, 365, 208],
  "corne5": [504, 925, 88, 59, 219, 96],
  "piedD": [598, 925, 92, 48, 362, 665]
};
const {
    cos,
    sin,
    abs,
    atan2,
    hypot,
    sqrt,
    min,
    max,
    PI,
    round,
    floor,
    exp
  } = Math,
  D = PI / 180,
  T = PI * 2;
const mix = (a, b, f) => a + (b - a) * f,
  clip = t => max(0, min(1, t)),
  ease = t => clip(t) ** 2 * (3 - 2 * clip(t)),
  win = (t, a, b, c, d) => ease((t - a) / (b - a)) * ease((d - t) / (d - c)),
  mod = (t, p) => t - p * floor(t / p);
const add = ([x, y], u, v) => [x + u, y + v],
  rot = ([x, y], u, v, a) => [x + cos(D * a) * u - sin(D * a) * v, y + sin(D * a) * u + cos(D * a) * v];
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
const clips = {
  boucle: [0, 300],
  veille: [0, 50],
  marche: [50, 50],
  rituel: [100, 200]
};
const blend = (a, z, t) => [mix(a[0], z[0], t), mix(a[1], z[1], t)],
  ang = (a, b) => atan2(b[1] - a[1], b[0] - a[0]) / D;
const mag = (a, b) => hypot(a[0] - b[0], a[1] - b[1]);
function elbow(A, B, L, M, k = 1) {
  const d = mag(A, B),
    theta = atan2(B[1] - A[1], B[0] - A[0]);
  const h = max(-L, min(L, (d * d + L * L - M * M) / (2 * d))),
    v = sqrt(max(0, L * L - h * h)) * k;
  return [A[0] + h * cos(theta) - v * sin(theta), A[1] + h * sin(theta) + v * cos(theta)];
}
// Les deux épaules suivent la taille. La main droite garde sa prise sur le
// sceptre et le bras libre termine son balancement après le pivot.
function articulerBuste(b, pivot = 0, swing = 0) {
  if (pivot) {
    b.waist = add(b.waist, 9 * pivot, -7 * pivot);
    b.a -= 39 * pivot;
  }
  const point = (x, y) => rot(b.waist, (x - 276) * (1 + b.twist), y - 348, b.a);
  const spread = 4 * pivot * (1 - pivot);
  b.sh = point(248 - 15 * spread, 241 + 9 * pivot);
  b.socket = [356 + 14 * spread, 284 - 11 * pivot];
  b.far = point(...b.socket);
  b.n = point(342, 184);
  b.breach = point(289, 271);
  b.bend = elbow(b.far, b.wrist, 96, 116);
  b.freeA -= 18 * swing;
  b.freeB += 26 * swing;
  b.hand += 26 * swing;
  b.elbowL = rot(b.sh, -78, 79, b.freeA + b.a * .42);
  b.palm = rot(b.elbowL, 40, 94, b.freeB + b.flinch * 4);
  b.aura = rot(b.palm, 16, 122, b.hand);
  return b;
}
function attitude(frame) {
  const t = mod(frame, 300),
    S = (...p) => interp(t, p),
    q = min(50, max(t - 50, 0)),
    f = T * t / 50;
  // Le contrecoup ne modifie pas les tangentes des poses du rituel.
  const fin = (base, debut, apres) => t <= 228 ? interp(t, base.concat(debut)) : t >= 235 ? interp(t, base.concat(apres)) : mix(interp(t, base.concat(debut)), interp(t, base.concat(apres)), ease((t - 228) / 7));
  const gait = sin(PI * q / 50) ** 2,
    cast = win(t, 101, 158, 198, 272),
    spasm = win(t, 195, 206, 223, 236);
  const wave = sin(f),
    flinch = spasm * (sin(2.07 * t) + .4 * sin(3.35 * t));
  const tension = S(0, 0, 96, 0, 109, .26, 124, .77, 132, 1, 135, .4, 140, .9, 153, .86, 166, 1, 170, .68, 176, 1, 185, .81, 192, 1, 202, .65, 212, .81, 224, .42, 233, .55, 248, .09, 265, 0, 300, 0);
  const burst = win(t, 131, 135, 135, 143),
    grow = win(t, 137, 149, 208, 224);
  const pulse = sin(f * 3 + .4) + .44 * sin(f * 6 + 1.6);
  const heart = win(t, 141, 163, 208, 230),
    rotter = ease((t - 198) / 43);
  const dy = fin([0, 0, 17, 5, 39, -6, 50, 0, 54, 10, 64, -15, 73, 4, 79, 14, 89, -8, 97, 5, 100, 0, 110, 15, 127, -19, 131, -21, 135, 15, 139, 8, 154, -9, 176, -16, 199, -15, 209, -1, 214, -12, 224, 6, 229, -11], [241, 16, 252, 11, 266, 3, 277, -4, 300, 0], [236, -2, 239, -3, 245, 8, 252, 6, 277, 3, 282, 3, 297, 0, 300, 0]);
  const dx = fin([0, 0, 26, 4, 50, 0, 62, 14, 75, 0, 86, -11, 97, -2, 100, 0, 110, -12, 129, -26, 135, 19, 144, 5, 162, -9, 179, -18, 206, -6, 220, -16, 239, 14], [260, 5, 285, -3, 300, 0], [245, 16, 254, 11, 279, 7, 283, 7, 299, 0, 300, 0]);
  const H = [294 + dx + flinch * 2, 435 + dy],
    a = fin([0, 0, 17, 4.2, 25, 5, 39, -3.3, 50, 0, 54, 4, 66, -5, 74, 1, 79, 8, 94, -3, 100, 0, 111, 10, 125, -6, 131, -9, 135, 14, 138, 10, 147, 2, 168, -9, 183, -15, 195, -13, 203, -7, 211, -19, 221, -4, 227, -16], [240, 15, 248, 14, 261, 8, 276, -3, 300, 0], [236, -2.8, 239, -3.3, 244, 14.4, 247, 14, 253, 11.8, 271, 10.6, 281, 10.1, 295, -.75, 300, 0]) + flinch * 3.1;
  const twist = .09 * cast + .04 * sin(T * q / 50);
  const waist = rot(H, -18, -87, a * .44);
  const skull = fin([0, 0, 14, 8, 22, 10, 28, 5, 32, 8, 36, -8, 42, -7, 50, 0, 58, 8, 66, -4, 75, 6, 81, 12, 91, -6, 100, 0, 111, 11, 128, -19, 135, 13, 143, 6, 158, -13, 179, -33, 192, -28, 198, -22, 206, 8, 211, -32, 219, 2, 227, -28], [237, 17, 244, 20, 255, 15, 267, 3, 276, -10, 288, -2, 300, 0], [235, -6, 239, -6, 241, -7.2, 246, 16, 250, 15.2, 261, 8.2, 274, 5.6, 282, 4, 295, -2.3, 300, 0]) + 2.8 * flinch;
  const jaw = fin([0, 0, 12, -16, 21, -24, 24, -16, 26, -21, 28, -14, 31, -21, 37, -4, 46, -7, 50, 0, 59, -15, 63, -7, 70, -17, 79, -5, 83, -19, 92, -8, 100, 0, 110, -22, 123, -26, 133, -16, 137, 4, 149, -11, 166, 5, 182, 12, 197, 9, 203, -12, 210, 11, 216, -7, 223, 9, 228, 11], [236, -22, 247, -24, 253, -17, 258, -24, 271, -14, 281, 3, 300, 0], [236, -18, 239, -19, 247, -17, 258, -14, 280, -13, 300, 0]);
  const step = (x, y, l, r, dy) => {
    const u = clip((q - l) / (r - l)),
      lift = sin(PI * u) ** 2;
    return [x + 132 * (ease(u) - q / 50), y - dy * lift, lift, u];
  };
  const L = step(192, 686, 1, 22, 29),
    R = step(386, 681, 24, 46, 19);
  const knee = add(H, 113 + .47 * (R[0] - 386) - .45 * dy + 8 * R[2], 84 - .7 * dy - 39 * R[2]);
  const staffTilt = fin([0, 0, 19, -1.7, 31, .5, 39, 2, 50, 0, 61, 1, 77, -1, 90, 3, 100, 0, 112, 4, 127, 11, 131, 10, 135, 3, 137, 4.4, 140, 3.8, 154, 2, 179, 1.3, 213, 3, 232, 5], [251, 3.5, 280, -1, 300, 0], [239, 5.2, 246, 9.3, 256, 8.1, 280, 7, 295, -.25, 300, 0]);
  const base = step(463, 700, 17, 35, 16);
  base[0] += S(0, 0, 103, 0, 119, -8, 127, -39, 135, 8, 284, 8, 295, 0, 300, 0);
  base[1] -= S(0, 0, 109, 0, 122, 31, 129, 51, 131, 49, 135, 0, 284, 0, 289, 9, 295, 0, 300, 0);
  const wrist = rot(base, -3, -414, staffTilt),
    orb = rot(base, 9, -611, staffTilt);
  const freeA = fin([0, 0, 17, -6, 41, 7, 50, 0, 61, -22, 76, 15, 86, 19, 100, 0, 112, -11, 129, 14, 135, -14, 143, -11, 157, 6, 174, 18, 188, 23, 199, 21, 210, 7, 219, 22, 229, 14], [242, -19, 254, -13, 267, 4, 281, -6, 300, 0], [239, -4, 243, 1, 250, -15, 260, -10.9, 281, -10, 295, 1, 300, 0]);
  const freeB = fin([0, 0, 17, -6, 32, 2, 42, 12, 50, 0, 60, -11, 72, 17, 79, 26, 92, -6, 100, 0, 110, -15, 127, 22, 135, -10, 144, 13, 154, 53, 168, 99, 184, 121, 196, 112, 208, 63, 215, 95, 225, 83], [242, -8, 248, -13, 257, 17, 266, 2, 278, -6, 300, 0], [238, 7, 243, 12, 251, -14, 262, -4, 279, -3.5, 289, -6, 300, 0]);
  const thorax = S(0, 0, 239, 0, 244, .37, 256, .055, 274, 0, 300, 0);
  const hand = freeB * 1.12 + 9 * cast + 5 * sin(2 * f) + 5 * flinch;
  return articulerBuste({
    thorax,
    geste: articulation(t),
    t,
    q,
    f,
    wave,
    flinch,
    burst,
    gait,
    cast,
    tension,
    grow,
    pulse,
    heart,
    rotter,
    H,
    a,
    twist,
    waist,
    skull,
    jaw,
    L,
    R,
    knee,
    staffTilt,
    base,
    wrist,
    orb,
    freeA,
    freeB,
    hand,
    advance: q * 132 / 50
  });
}
function chair() {
  // Relief des fibres, âge d'apparition et front de lyse, dans le repère des côtes.
  const w = 168,
    h = 185,
    muscles = [[273, 319, 37, 17, -29], [285, 332, 27, 15, -32], [272, 343, 16, 12, -30], [264, 300, 42, 19, -23], [317, 314, 17, 14, 24], [326, 298, 23, 14, 27], [309, 246, 15, 37, 22], [275, 251, 48, 25, 12], [263, 278, 46, 22, -9], [325, 268, 28, 34, -23], [272, 260, 41, 33, -24], [301, 284, 24, 34, -16], [274, 291, 18, 14, -27], [320, 254, 12, 16, 24], [335, 266, 10, 12, 4], [252, 244, 19, 12, 15], [284, 229, 10, 12, 9]];
  for (let i = 0; i < 29; i++) {
    let p = muscles[i % 13],
      s = 3 + hash(i, 411) * 8;
    muscles.push([p[0] + (hash(i, 921) - .5) * p[2] * 1.8, p[1] + (hash(i, 871) - .5) * p[3] * 1.85, s, .9 * s, 0]);
  }
  const fields = muscles.map(([x, y, a, b, r]) => [x, y, a, b, cos(D * r), sin(D * r)]);
  const table = ['090208 2c030e 580314 810418 b80b22 e52329 f64b36 fe8560 ffca91 fff7c5', '0b0611 260f20 431622 5f252d 794236 88584a a97856 bfa376 e6ce90 f6ebae', '05040c 0e0817 171120 25182a 362533 483043 675266 787078 918783 b6949c'].map(s => s.split(' ').map(a => [0, 2, 4].map(o => parseInt(a.slice(o, o + 2), 16))));
  const data = [];
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const x = i + 204,
      y = j + 193,
      K = j * w + i,
      u = hash(i, j) - .5;
    let m = -100,
      v = 0,
      light = 0,
      xx = x + sin(y * .19) * 1.3 + u,
      yy = y + 1.6 * sin(x * .28) + u;
    for (let M = 0; M < fields.length; M++) {
      const [px, py, a, b, co, si] = fields[M];
      let X = ((xx - px) * co + (yy - py) * si) / a,
        Y = ((yy - py) * co - (xx - px) * si) / b,
        r = 1 - X * X - Y * Y;
      if (r < -.22) continue;
      let z = r + M * .048 + (M > 16 ? -.8 : 0);
      if (z < m) continue;
      const vein = sin((b * Y + X * X * b * .46) * 1.37 + .7 * cos(y * .36 + x * .6)),
        l = (.5 * X - Y * .88) * .82 + .67 * sqrt(max(0, r));
      light = 1.5 + 3.68 * l + vein + .53 * sin(y * 1.03 - x * .65) + (l > .85 && vein > .5 ? 2.3 : 0) + 2 * u;
      if (r < .13) light = r > 0 ? .5 + u : 0;
      m = z;
      v = M;
    }
    if (m < -6) continue;
    const r = hypot((x - 298) * 1.17, y - 277),
      k = 7 * sin(.09 * x + .167 * y) + 4 * cos(.22 * x - .08 * y) + 2 * sin(.42 * y + .62 * x) + u * 5;
    const e = abs(sin(.09 * x + .141 * y + sin(y * .06) * 2 + .18 * sin(x * .65) + u * .28));
    data.push([K * 4, light, 155 + .122 * max(0, 333 - y) + .128 * r + .239 * k, 193 + .253 * r + .69 * k, 214 + .24 * r + .87 * k, e]);
  }
  let layer, g, r;
  return (ctx, t, pulse) => {
    if (t < 134 || t >= 254) return;
    if (!layer) {
      layer = typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(w, h) : typeof document !== 'undefined' ? document.createElement('canvas') : new ctx.canvas.constructor(w, h);
      layer.width = w;
      layer.height = h;
      g = layer.getContext('2d');
      r = g.createImageData(w, h);
    }
    let d = r.data;
    d.fill(0);
    for (let [i, val, start, death, end, crack] of data) {
      if (t < start || t > end) continue;
      const rot = t - death,
        loss = end - t;
      if (rot > 0 && crack < min(.16, rot * .016) && loss < 14) continue;
      let idx = val + .69 * pulse;
      if (t - start < 2.1) idx -= 3;else if (t - start < 3.3) idx += 1.8;
      if (rot > 0) idx -= rot * .107;
      if (loss < 3) idx = 0;
      let rgb = table[rot < 0 ? 0 : rot < 6 ? 1 : 2][min(9, max(0, round(idx)))];
      d[i] = rgb[0];
      d[i + 1] = rgb[1];
      d[i + 2] = rgb[2];
      d[i + 3] = 255;
    }
    g.putImageData(r, 0, 0);
    ctx.save();
    ctx.translate(296, 275);
    ctx.scale(1 + .038 * pulse, 1 + .054 * pulse);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(layer, -92, -82);
    ctx.restore();
  };
}
// Les doigts se déploient à partir des métacarpes. Les angles de flexion
// sont cumulés dans le plan de chaque doigt avant la projection de profil.
const rayons = [[[198, 445], [17, 14, 10], [-24, -10, 11], [-52, -51, -39], .79, -.08], [[209, 442], [22, 16, 12], [-7, 6, 16], [-24, -26, -19], .90, .01], [[219, 442], [23, 18, 14], [1, 14, 22], [2, 5, 10], .97, .055], [[232, 444], [21, 16, 13], [11, 22, 44], [26, 33, 39], 1, .105], [[230, 432], [16, 14, 11], [43, 31, 9], [64, 72, 60], 1.02, -.46]];
function articulation(t) {
  const main = win(t, 132, 165, 194, 228);
  const serree = win(t, 194, 231, 242, 268);
  const doigts = rayons.map(([origine, lens, repos, bord, largeur, biais], i) => {
    let u = 4 - i,
      etale = win(t, 138 + 2 * u, 157 + 2 * u, 191 + 2 * i, 215 + 2 * i);
    let replie = win(t, 192 + 2 * i, 219 + 2 * i, 241 + u, 260 + u);
    let base = add(origine, (origine[0] - 216) * (.13 * etale - .23 * replie), i === 4 ? replie * 6 : -1.6 * etale);
    let points = [base],
      depth = 0,
      angles = [],
      elevations = [];
    for (let j = 0; j < 3; j++) {
      let sort = win(t, 137 + 2 * u + 2 * j, 155 + 2 * u + 2 * j, 191 + 2 * i + 1.5 * j, 217 + 2 * i + j);
      let serre = win(t, 194 + i * 2 - j, 220 + i * 2 - j, 242 + u, 261 + u);
      const accent = sort * (.022 * sin(t * .4 + i * 1.6) + .012 * sin(t * .57 + j));
      const flat = mix(mix(repos[j], bord[j] + (i - 2) * 1.1, sort), i === 4 ? [15, -34, -62][j] : (i - 1.5) * 1.05, serre) * D + accent;
      const elev = (i === 4 ? mix([3, 16, 36][j] * (1 - sort), [28, 54, 71][j], serre) : mix([6, 20, 34][j] * (1 - sort), [51, 126, 180][j], serre)) * D;
      // Une composante de profondeur garde la courbure lisible à la fermeture.
      const len = lens[j] * (1 + .155 * sort),
        xx = sin(flat) * cos(elev) + biais * sin(elev),
        yy = cos(flat) * cos(elev);
      depth += len * sin(elev);
      points.push(add(points[j], len * xx, len * yy));
      angles.push(flat);
      elevations.push(elev);
    }
    return {
      points,
      largeur,
      etale,
      replie,
      depth
    };
  });
  return {
    main,
    serree,
    doigts
  };
}
function surfaceLoc(c, w, h) {
  let node = typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(w, h) : typeof document !== 'undefined' ? document.createElement('canvas') : new c.canvas.constructor(w, h);
  node.width = w;
  node.height = h;
  return node;
}
function phalanges(c) {
  // Petites pièces osseuses peintes dans la palette du poignet.
  const pal = ['0c060b', '180c0a', '2f150f', '4e2118', '733822', '955035', 'b87951', 'e0a467', 'ffda97', 'fff0c3', 'fffeec'].map(s => [0, 2, 4].map(o => parseInt(s.slice(o, o + 2), 16)));
  const b = surfaceLoc(c, 80, 40),
    k = b.getContext('2d'),
    buf = k.createImageData(80, 40),
    d = buf.data;
  for (let s = 0; s < 5; s++) {
    for (let j = 0; j < 40; j++) for (let i = 0; i < 16; i++) {
      let x = i - 7.5,
        y = j - 6,
        t = clip(y / 27),
        fin = s === 4;
      if (s === 3) {
        x *= .93;
        y -= 1;
      }
      const grain = hash(i + 43 * s, j) - .5;
      let dx = x - (s === 4 ? -1.7 : 1.04) * sin(PI * t);
      let w = (s === 3 ? 5.8 : 4.7) - 1.75 * sin(t * PI) ** .63 + grain * .56;
      if (fin) w = 4.8 - 4.1 * t;
      let r = hypot(dx / w, min(0, y) / 5.5 + max(y - 27, 0) / (fin ? 1.5 : 5.25));
      if (r > 1.3) continue;
      let light = 4.53 + 2.5 * dx / w + 1.32 * sin(s * 1.2) + grain * 3.1 + sin(y * .4 + 1) * .92;
      if (abs(dx - w * .5) < 1.07) light += 2.9;
      if (r > .85) light -= 3;
      if (r > 1) light = 0;
      if ((y === 0 || y === 26) && abs(dx) < 2.8) light -= 1.4;
      const col = pal[max(0, min(10, round(light)))],
        p = (j * 80 + i + s * 16) * 4;
      d[p] = col[0];
      d[p + 1] = col[1];
      d[p + 2] = col[2];
      d[p + 3] = 255;
    }
  }

  // Les condyles portent les mêmes petites stries que les phalanges.
  for (let v = 0; v < 3; v++) for (let y = 0; y < 13; y++) for (let x = 0; x < 15; x++) {
    const q = x - 7,
      j = y - 6,
      grain = hash(x + v * 34, y + 112) - .5;
    let rho = hypot(q * .177, (j + .23 * q + .96 * cos(x * .61 + v)) * .208) + grain * .23;
    let color = -1;
    if (rho < 1.23) {
      let value = 5.25 + .41 * q - .42 * j + 2.5 * grain + .57 * sin(x * 2.7 + j * .3);
      if (rho > .8) value -= 2.2;
      if (rho > 1.01) value = .2;
      if (q < 1 && q > -1.9 && j > 0) value -= 1.9;
      if (rho < .8 && abs(q - 2) < 2 && j <= 0) value += 1.38;
      color = min(10, max(0, round(value - v * .31)));
    }
    const p = ((y + 13 * v) * 80 + x + 3 * 16) * 4;
    if (color < 0) {
      d[p + 3] = 0;
      continue;
    }
    const rgb = pal[color];
    d[p] = rgb[0];
    d[p + 1] = rgb[1];
    d[p + 2] = rgb[2];
    d[p + 3] = 255;
  }
  k.putImageData(buf, 0, 0);
  return b;
}
// Courbes de croissance, dans les coordonnées des fragments du dessin.
const lobes = {
  ver: [.905, [[215, 117], [218, 96], [210, 84], [190, 81], [177, 84], [169, 93], [167, 108]]],
  corne5: [.217, [[229, 123], [244, 132], [257, 114], [268, 109], [282, 112], [290, 126], [284, 136], [275, 136], [269, 129]]],
  corne1: [.578, [[168, 207], [150, 211], [126, 203], [109, 202], [91, 210], [86, 224], [87, 244]]],
  crochet: [.385, [[183, 230], [168, 244], [159, 260], [170, 275], [183, 273], [191, 264], [204, 268]]],
  corne2: [.905, [[167, 207], [155, 188], [155, 161]]],
  corne3: [.905, [[155, 161], [155, 148], [170, 135], [193, 129], [215, 117]]],
  corne4: [.217, [[268, 182], [251, 155], [223, 147], [214, 118]]]
};
function saison(t) {
  return t < 100 ? t / 50 : 2 + (t - 100) * .015;
}
function repousse(c, image, rects) {
  const couches = {};
  for (const [nom, [retard, trace]] of Object.entries(lobes)) {
    const [u, v, w, h, l, k] = rects[nom],
      layer = surfaceLoc(c, w, h),
      g = layer.getContext('2d', {
        willReadFrequently: true
      });
    g.drawImage(image, u, v, w, h, 0, 0, w, h);
    const original = g.getImageData(0, 0, w, h).data,
      buf = g.createImageData(w, h),
      pixels = [],
      axial = /^corne[234]$/.test(nom);
    const trajet = [],
      brins = [];
    let L = 0;
    for (let i = 1; i < trace.length; i++) {
      let A = trace[i - 1],
        Z = trace[i],
        len = mag(A, Z);
      trajet.push([A, Z, len, L]);
      L += len;
    }
    function position(x, y) {
      let best = 1e6,
        U = 0;
      for (let [A, Z, len, offset] of trajet) {
        let u = clip(((x - A[0]) * (Z[0] - A[0]) + (y - A[1]) * (Z[1] - A[1])) / (len * len));
        let B = blend(A, Z, u),
          d = hypot(x - B[0], y - B[1]);
        if (d < best) {
          U = (offset + len * u) / L;
          best = d;
        }
      }
      return [U, best];
    }
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      let x = l + i,
        y = k + j,
        p = 4 * (i + j * w);
      if (original[p + 3] < 8) continue;
      let [r, d] = position(x, y);
      if (nom === 'corne1' && x >= 97 && x < 133 && y > 214 || nom === 'ver' && y > 112 && x < 205 || nom === 'corne3' && x < 142 || nom === 'corne1' && y < 191 || nom === 'corne5' && y > 140 && x < 250) continue;
      let R = original[p],
        G = original[p + 1],
        B = original[p + 2],
        al = original[p + 3];
      const grain = hash(x, y) - .5,
        fibre = sin(.18 * x + .31 * y + sin(.4 * x) * 1.23) + .57 * cos(y * .68 - .17 * x) + grain;
      const z = r + .043 * fibre + grain * .035 + .002 * d;
      const lum = .27 * R + .54 * G + .19 * B;
      const vein = sin(x * .27 + y * .29 + sin(y * .19) * 1.88 + grain * .68);
      const ombre = clip(lum / 254),
        noir = 4 + ombre * (55 + 22 * fibre + 18 * grain) + (vein < -.79 ? 0 : 6);
      pixels.push({
        p,
        R,
        G,
        B,
        al,
        z,
        lum,
        ombre,
        noir,
        vein,
        fibre
      });
      if (d < 11 && r > .18 && hash(x, y + 156) < .019) brins.push({
        x,
        y,
        z,
        phi: hash(i, 10 + j)
      });
    }
    couches[nom] = {
      retard,
      layer,
      g,
      buf,
      pixels,
      l,
      k,
      brins,
      axial,
      w,
      h
    };
  }
  return function tracer(ctx, nom, t, details) {
    const {
      retard,
      layer,
      g,
      buf,
      pixels,
      l,
      k,
      brins,
      axial
    } = couches[nom];
    const phase = mod(saison(t) + retard, 1),
      q = buf.data;
    const desc = ease((phase - .18) / .27),
      monte = ease((phase - .465) / .318);
    const front = 1.19 - desc * 1.04 + monte * 1.04;
    const noirci = 1.18 - 1.42 * ease((phase - .016) / .291);
    const flux = win(phase, .41, .615, .737, .916);
    const stalk = win(phase, .166, .385, .46, .645);
    for (let a = 0; a < pixels.length; a++) {
      let {
        p,
        R,
        G,
        B,
        al,
        z,
        lum,
        ombre,
        noir,
        vein,
        fibre
      } = pixels[a];
      if (!axial && z > front) {
        q[p + 3] = 0;
        continue;
      }
      const vif = monte > 0 ? ease((monte * 1.42 - z + .046) * 7) : 0;
      let necrose = axial ? stalk * (.35 + .63 * z) : ease((z - noirci + .06) * 4.47) * (1 - vif);
      if (!axial && phase > .74) necrose *= 1 - ease((phase - .74) / .08);
      let sec = 4 * necrose * (1 - necrose),
        brule = vein < -.68 ? 1 - .87 * necrose : 1;
      const cendre = clip((lum + 19 * fibre) / 250);
      let r = mix(R, noir * .88, necrose) * brule,
        vert = mix(G, noir * .78, necrose) * brule,
        b = mix(B, noir * 1.32, necrose) * brule;
      r = mix(r, 24 + 116 * cendre, .78 * sec);
      vert = mix(vert, 12 + 132 * cendre, sec);
      b = mix(b, 15 + 78 * cendre, sec);
      const frais = flux * (axial ? .43 : vif * (.85 + .22 * fibre));
      if (frais > 0) {
        r += frais * (51 + 69 * ombre);
        vert += frais * 39 * ombre;
        b += frais * (11 + 11 * ombre);
      }
      if (!axial && front - z < .051) {
        if (monte > .002) {
          r = 150 + 118 * ombre;
          vert = 14 + 125 * ombre;
          b = 32 + 57 * ombre;
        } else {
          r *= .42;
          vert *= .4;
          b *= .6;
        }
      }
      q[p] = r;
      q[p + 1] = vert;
      q[p + 2] = b;
      q[p + 3] = al;
    }
    g.putImageData(buf, 0, 0);
    ctx.drawImage(layer, l, k);
    if (!axial && details && phase > .17 && phase < .765) {
      for (let i = 0; i < brins.length; i++) {
        const {
          x,
          y,
          z,
          phi
        } = brins[i];
        let deces = .201 + .23 * (1 - z),
          age = (phase - deces) / (.19 + .11 * phi);
        if (age <= 0 || age >= 1) continue;
        let s = sin(PI * age) ** .54 * (1.07 + phi * 2.7),
          d = age * (3 + phi * 42);
        let X = x + d * (phi - .81) + sin(6 * age + 7 * i) * 5 * age,
          Y = y + d * (i % 3 ? -1 : 1.04);
        ctx.fillStyle = i % 6 === 0 ? '#69324a' : i % 9 === 1 ? '#ab5750' : '#150d1d';
        ctx.fillRect(round(X), round(Y), s * .83, s * 1.17);
      }
    }
  };
}
// Géométrie du cimetière dans le même repère que le squelette.
// x, sol, taille, côté, sortie, retrait, hauteur du poignet, inclinaison, profondeur
const sepultures = [[27, 681, .73, 1, 135, 201, 86, .18, 0], [563, 673, .71, -1, 142, 213, 73, -.17, 0], [-145, 731, 1.06, 1, 142, 220, 90, .32, 1], [765, 725, 1.07, -1, 137, 216, 110, .27, 1], [318, 751, .77, -1, 150, 198, 23, .02, 1]];
const foyers = [[103, 727, 137, 156, -1], [507, 717, 142, 163, 1]];
function matiere(c) {
  const v = surfaceLoc(c, 292, 210),
    g = v.getContext('2d');
  function trace(k, w, ...p) {
    g.beginPath();
    for (let j = 0; j < p.length; j += 2) g.lineTo(p[j], p[j + 1]);
    g.lineWidth = w;
    g.strokeStyle = k;
    g.stroke();
  }
  function lame(k, ...p) {
    g.beginPath();
    for (let j = 0; j < p.length; j += 2) g.lineTo(p[j], p[j + 1]);
    g.closePath();
    g.fillStyle = k;
    g.fill();
  }
  function tache(k, x, y, rx, ry, r = 0) {
    g.fillStyle = k;
    g.beginPath();
    g.ellipse(x, y, rx, ry, r, 0, T);
    g.fill();
  }
  const n = '#0a060f';
  // Motte de terre et cailloux.
  for (let j = 0; j < 4; j++) {
    g.save();
    g.translate(110 + j * 44, 110);
    const R = hash(j, 97) * 4;
    lame(n, -18, 5, -12, -6, -7, -10, 3, -11, 13, -7, 17, 1, 13, 7, -8, 8);
    lame('#261828', -16, 3, -11, -5, -6, -8, 3, -10, 13, -5, 14, 2, -3, 5);
    lame('#483040', -12, -2, -6, -8, 2, -9, 12, -5, 0, -6, -4, -3);
    trace('#926054', 2, -13, 0, -8, -6, -4, -7, 3, -9);
    trace('#b28b75', 1, -11, -4, -7, -6);
    trace(n, 1.6, -6, -6, -2, -4, -2 + R, 0, 1, 2);
    g.restore();
  }
  const p = g.getImageData(0, 0, v.width, v.height),
    data = p.data;
  for (let j = 0; j < v.height; j++) for (let i = 0; i < v.width; i++) {
    let idx = 4 * (j * v.width + i),
      e = hash(i + 721, j + 199) - .5,
      z = hash(i, j + 21);
    if (data[idx + 3] < 75) {
      data[idx + 3] = 0;
      continue;
    }
    let l = 1 + e * .49 + (z > .96 ? .27 : 0);
    for (let k = 0; k < 3; k++) data[idx + k] = data[idx + k] * l;
    data[idx + 3] = 255;
  }
  g.putImageData(p, 0, 0);
  return v;
}
// Nodules de la greffe, avec lobes, faisceaux de muscle et liserés graisseux.
function lobules(c) {
  const pal = ['0c060c', '190414', '370611', '580818', '7c091f', 'a00b23', 'c91b29', 'ee3533', 'fa6851', 'ffa679', 'ffe1aa', 'fffae4'].map(x => [0, 2, 4].map(y => parseInt(x.slice(y, y + 2), 16)));
  const b = surfaceLoc(c, 384, 116),
    g = b.getContext('2d'),
    im = g.createImageData(384, 116),
    out = im.data;
  for (let k = 0; k < 4; k++) {
    let M = [[0, 0, 24, 39, .2], [5, 11, 15, 37, -.3], [-1, -13, 22, 23, .5]];
    for (let j = 0; j < 13; j++) {
      const d = j + 17 * k,
        u = T * hash(d, 29),
        rad = j < 5 ? 12 : 5;
      M.push([cos(u) * 21, sin(u) * 27, rad + hash(d, 78) * 6, rad + hash(d, 178) * 13, hash(d, 91) * 1.6 - .8]);
    }
    for (let y = -55; y <= 55; y++) for (let x = -46; x <= 46; x++) {
      let p = 4 * ((y + 57) * 384 + k * 96 + 48 + x);
      let mech = hash(x + 412 * k, y + 329) - .5,
        xx = x + sin(y * .23 + k) * 1.56 + sin(y * .64) * .7 + mech,
        yy = y + 1.6 * sin(x * .32) + mech;
      let T0 = -10,
        v = 0;
      for (let i = 0; i < M.length; i++) {
        let [cx, cy, w, h, r] = M[i],
          A = xx - cx,
          B = yy - cy;
        let X = (A * cos(r) + B * sin(r)) / w,
          Y = (B * cos(r) - A * sin(r)) / h,
          z = 1 - X * X - Y * Y;
        if (z < -.28) continue;
        let m = z + (i < 4 ? 0 : i < 9 ? .08 : .2);
        if (m < T0) continue;
        T0 = m;
        let groove = sin(1.48 * (X * w + Y * Y * 5) + .57 * cos(y * .24 + x * .38));
        let li = .63 * sqrt(max(0, z)) - .84 * X - .61 * Y;
        v = 2.3 + 4.25 * li + 1.34 * groove + mech * 2.7 + .66 * cos(.45 * y);
        if (li > .72 && groove > .52) v += 2.9;
        if (z < .13) v = z < .005 ? 0 : v * .47;
      }
      if (T0 === -10) continue;
      let col = pal[max(0, min(11, round(v)))];
      out[p] = col[0];
      out[p + 1] = col[1];
      out[p + 2] = col[2];
      out[p + 3] = 255;
    }
  }
  g.putImageData(im, 0, 0);
  return b;
}
// Modelé en relief, os par os, dans le repère du poignet.
// Les sillons et les taches de la peau sont attachés à la surface de chaque segment.
function sculpter(c) {
  const W = 224,
    Ht = 322,
    cx = 92,
    cy = 150;
  const cache = Array.from({
    length: 5
  }, () => ({
    t: -1
  }));
  let support,
    g,
    im,
    out,
    limite = Ht - 3;
  const alt = new Float32Array(W * Ht),
    nature = new Uint8Array(W * Ht),
    teinte = new Float32Array(W * Ht);
  const low = new Int16Array(Ht),
    high = new Int16Array(Ht);
  const palettes = ['09040d 170c14 311a1c 553127 875138 b07449 cf9564 eec08b fbe6b2 fff5d5', '080510 170b1d 301624 532536 7c3441 a34c47 bd6857 de8d73 feae84 ffe3b5', '06050b 130d12 271620 411d27 572a2b 844239 aa614d c27e60 dea480 f2c69a', '08040c 190411 390618 610514 950a19 ca1320 dc3727 ed6346 ff9961 f7d5a0', '08050c 14101c 25182a 3e2e38 615057 80655f 9b826f bda182 dfbd98 f6dcad', '08030b 100610 1d1118 2a1522 452331 55353a 734747 98644c aa7159 c69365'].map(r => r.split(' ').map(q => [0, 2, 4].map(o => parseInt(q.slice(o, o + 2), 16))));
  let n = 0,
    mini = 0,
    maxi = 0;
  function os(A, B, r0, r1, mat, lum = 0) {
    const x0 = A[0] + cx,
      y0 = A[1] + cy,
      z0 = A[2],
      dx = B[0] - A[0],
      dy = B[1] - A[1],
      dz = B[2] - A[2],
      dr = r1 - r0;
    let m = max(r0, r1) + 1,
      xmin = max(2, floor(x0 + min(0, dx) - m)),
      xmax = min(W - 3, round(x0 + max(0, dx) + m));
    let ymin = max(2, floor(y0 + min(0, dy) - m)),
      ymax = min(limite, round(y0 + max(0, dy) + m));
    if (ymin > ymax) {
      n++;
      return;
    }
    mini = min(mini, ymin);
    maxi = max(maxi, ymax);
    const a = dx * dx + dy * dy - dr * dr,
      div = 1 / max(a, .0001),
      slope = dz / sqrt(max(.0001, a * (a + dz * dz))),
      seed = ++n * 29;
    for (let y = ymin; y <= ymax; y++) {
      let yy = y - y0,
        oy = yy * dy + r0 * dr,
        i = y * W + xmin;
      for (let x = xmin; x <= xmax; x++, i++) {
        let xx = x - x0,
          dot = xx * dx + oy;
        let u = dot * div;
        if (a > .01 && dz !== 0) u += slope * sqrt(max(0, r0 * r0 - xx * xx - yy * yy + dot * dot * div));
        let t = u < 0 ? 0 : u > 1 ? 1 : u;
        if (a <= .01) t = dz + r1 > r0 ? 1 : 0;
        let du = xx - t * dx,
          dv = yy - t * dy,
          rad = r0 + t * dr;
        let sq = rad * rad - du * du - dv * dv;
        if (sq < 0) continue;
        let z = z0 + t * dz + sqrt(sq);
        if (z <= alt[i]) continue;
        const grain = hash(seed + floor(t * 19), floor(du * .86 + dv * .33) * 118 + seed);
        let bump = (grain - .5) * (mat === 0 ? .73 : 1.04);
        alt[i] = z + bump * .51;
        nature[i] = mat;
        teinte[i] = lum + bump * 1.83 - (grain < .083 ? 1.5 : 0);
        if (x < low[y]) low[y] = x;
        if (x > high[y]) high[y] = x;
      }
    }
  }
  function rotule(A, r, m, tone = 0) {
    os(A, A, r, r, m, tone);
  }
  function inter(A, B, t) {
    return [mix(A[0], B[0], t), mix(A[1], B[1], t), mix(A[2], B[2], t)];
  }
  function selon(A, x, y, z) {
    return [A[0] + x, A[1] + y, A[2] + z];
  }
  function membre(A, B, r, m, l = 0) {
    const b = inter(A, B, .27),
      a = inter(A, B, .77);
    os(A, b, r * 1.15, r * .82, m, l);
    os(b, a, r * .84, r * .76, m, l);
    os(a, B, r * .76, r * 1.02, m, l - .23);
  }
  function eclairer(id) {
    out.fill(0);
    let ombre = id < 2 ? -.91 : id === 4 ? -.38 : -.17;
    for (let y = mini - 1; y <= maxi + 1; y++) {
      let l = min(low[y - 1], low[y], low[y + 1]) - 1,
        h = max(high[y - 1], high[y], high[y + 1]) + 1;
      for (let x = l; x <= h; x++) {
        const i = y * W + x,
          d = i * 4,
          z = alt[i],
          a = alt[i - 1],
          b = alt[i + 1],
          e = alt[i - W],
          f = alt[i + W];
        if (z < -200) {
          if (a < -200 && b < -200 && e < -200 && f < -200) continue;
          out[d] = 11;
          out[d + 1] = 4;
          out[d + 2] = 13;
          out[d + 3] = 255;
          continue;
        }
        const dx = (a < -200 ? -4 : max(-4, a - z)) - (b < -200 ? -4 : max(-4, b - z));
        const dy = (e < -200 ? -4 : max(-4, e - z)) - (f < -200 ? -4 : max(-4, f - z));
        const s = 1 / sqrt(dx * dx + dy * dy + 4);
        const n = (dx * .54 - dy * .74 + .72) * s;
        let ao = max(0, max(e - z - 1.6, b - z - 2.9, a - z - 3.1, f - z - 5));
        let q = nature[i],
          v = 2.87 + 5.23 * n + teinte[i] + ombre - min(ao, 4.4);
        if (z > max(a, b) + 2 || z > max(e, f) + 2) v += 1.02;
        if ((dx * .41 - dy * .46 + 1.59) * s > .96) v += 1.13;
        if (y > cy + 79) v -= (y - cy - 79) * .042;
        let k = palettes[q][max(0, min(9, round(v)))];
        const contour = a < -200 || e < -200;
        out[d] = k[0] + (contour ? 17 : 0);
        out[d + 1] = k[1] + (contour ? 9 : 0);
        out[d + 2] = k[2] + (contour ? 24 : 0);
        out[d + 3] = 255;
      }
    }
    g.putImageData(im, 0, 0);
  }
  return function modele(id, pose) {
    const {
      t,
      angle,
      yaw,
      flexion,
      pince,
      secousse,
      hauteur,
      bras
    } = pose;
    const F = cache[id];
    if (t === F.t) return F.canvas;
    if (!F.canvas) F.canvas = surfaceLoc(c, W, Ht);
    F.t = t;
    support = F.canvas;
    g = support.getContext('2d');
    if (!im) {
      im = g.createImageData(W, Ht);
      out = im.data;
    }
    limite = min(Ht - 3, cy + round(hauteur + 9 + abs(Math.tan(bras)) * 48));
    const peau = [4, 2, 2, 4, 1][id],
      garniture = [.65, .78, .76, .44, .88][id];
    const heure = t * .116 + id * 3.68;
    n = 0;
    mini = Ht - 2;
    maxi = 2;
    alt.fill(-999);
    low.fill(W);
    high.fill(0);
    // Avant-bras : radius et cubitus, fléchisseurs déchirés, tendons dénudés.
    let dist = cos(yaw) * .9;
    const vers = (x, y, z) => [x * dist + sin(yaw) * z * .76, y, -sin(yaw) * x + z * cos(yaw)];
    const P0 = vers(-10, 1, 1),
      P1 = vers(10, 0, 1);
    for (let side of [-1, 1]) {
      let A = side < 0 ? P0 : P1,
        m = side === 1 ? 7.2 : 5.7;
      const B = [side * 7.3, 26, side * 3.1],
        C = [side * (10 + 2 * sin(id)), 78, side * 1.7],
        E = [side * 13, 161, side];
      os(A, B, m, 4.15, 0, -.8);
      os(B, C, 4.1, 5.25, 0, -.8);
      os(C, E, 5.25, 8, 2, -1.37);
      rotule(A, m + 1, peau, -.63);
      let lambeau = side === (id % 2 ? 1 : -1),
        j = lambeau ? 1 : .64;
      let b0 = selon(A, side * 2, 4, 2),
        b1 = selon(B, side * 2, -6, 2),
        b2 = selon(C, side * 4, 5, 0);
      os(b0, b1, m * j, 5 * j, peau, -1.04);
      os(b1, b2, 3.8 * j, 6.6 * j, lambeau ? peau : 3, -.74);
      os(b2, selon(E, side * 7, 0, 0), 7 * j, 10 * j, 5, -.4);
      os(selon(B, -side * 3, 0, -4), selon(E, side * 2, 0, -6), 1.6, 9, 3, -.72);
      if (lambeau) {
        const U = selon(B, side * 8, 9, 3);
        os(selon(b0, side, 4, 0), U, 4.7, 2.1, peau, -.41);
        os(U, selon(U, side * (3 + secousse * 6), 20 + id * 2, -1), 2.1, .33, 5);
      }
      for (let k = 0; k < 4; k++) {
        let bias = hash(id * 5 + k, 13 + side) * 2 - 1;
        const Q = selon(A, 3 * bias, 3, 3),
          M = selon(B, 5 * bias, 2, 4),
          Y = selon(E, 10 * bias, -12, 6);
        os(Q, M, 1.3, 1.8, k === 2 ? 3 : peau, -1.6);
        os(M, Y, 1.4, 1.1 + k * .59, k === 1 ? 3 : 5, -1.26);
      }
    }
    os([0, 72, -6], [0, 153, -6], 9, 20, 5, -1.06);
    os([2, 91, 5], [2, 158, 8], 8, 17, 5, -.89);
    // Petits lambeaux suspendus qui retardent le mouvement du poignet.
    for (let i = 0; i < 5; i++) {
      let signe = (i + id) % 2 ? 1 : -1,
        m = hash(i + 22, id * 44);
      const Q = [signe * (8 + 5 * m), 20 + m * 66, 4],
        R = selon(Q, signe * (9 + 6 * m + 4 * secousse), 14 + m * 12, 2);
      const Z = selon(R, -signe * 4 + secousse * 7, 15 + 25 * m, -2);
      os(Q, R, 3.9, 1.9, i === 1 ? 3 : peau, -1.15);
      os(R, Z, 1.95, .32, 5, -1);
    }
    // Débris collés aux tendons et plis obliques de la peau de l'avant-bras.
    for (let j = 0; j < 12; j++) {
      const u = hash(id * 38 + j, 519),
        v = hash(id * 19 + j, 27),
        sg = j % 2 ? 1 : -1;
      const y = 29 + u * 93,
        X = sg * (8 + .083 * y + v * 3);
      const Q = [X, y, 4.6 + v * 3.5],
        R = selon(Q, -sg * (3 + u * 11), 2 + v * 10, .14);
      os(Q, R, 1.7 + u * 2, .4, 5, -.4);
      os(selon(Q, 0, -1.22, .7), selon(R, 0, -.8, 1.04), 1.01, .31, j % 2 ? 2 : 4, -.54);
    }
    for (let i = 0; i < 5; i++) {
      const sg = i % 2 ? 1 : -1,
        m = hash(81 + i, id);
      let ro = [sg * (7 + 14 * m), 84 + 46 * m, 8.5];
      os(ro, selon(ro, sg * (5 + 4 * m), 13, -5), 5.5, 2, 5, -.8);
    }
    // Rotation et flexion du carpe puis orientation de la normale de la paume.
    const co = cos(angle),
      si = sin(angle),
      cyaw = cos(yaw),
      syaw = sin(yaw),
      cf = cos(flexion),
      sf = sin(flexion);
    function local(x, y, z) {
      let u = y * cf + z * sf,
        v = z * cf - y * sf,
        U = x * cyaw + v * syaw;
      return [U * co - u * si, u * co + U * si, x * syaw - v * cyaw];
    }
    const carpe = local(0, -5, 0);
    os(P0, carpe, 6.2, 9, peau, -1.2);
    os(P1, carpe, 6.9, 9, peau, -.9);
    const knuckles = [[-21, -42, 5], [-10, -51, 1], [4, -55, 0], [18, -51, 2]];
    const ph = [[21, 15, 12], [26, 18, 14], [29, 20, 14], [26, 18, 13]];
    const hyp = local(0, -16, 3);
    os(carpe, hyp, 10, 11, peau, -.5);
    for (let j = 0; j < 4; j++) {
      const [x, y, z] = knuckles[j],
        A = local(x * .43, -10, 0),
        K = local(x, y, z);
      const v = j === 0 ? .84 : j === 2 ? 1.06 : 1;
      membre(A, K, 4.46 * v, 0, -.89);
      if (j < 3) {
        const [u, h] = knuckles[j + 1];
        const M = local(.25 * (u + x), -14, -.3),
          F = local(.5 * (u + x), mix(-8, (y + h) / 2, garniture) - 1, 1);
        os(M, F, 7.9, 2.7, j === id % 3 ? 3 : 5, -1.52);
      }
      const a = local(x * .4, -6, -5.7),
        d = local(x * .93, y + 4, z - 3.5);
      os(a, d, 2.7, 1.8, j === id % 4 ? 3 : peau, -.65);
      const B = local(x * .5, -12, 4),
        J = local(x * .86, y * .77, z + 2);
      os(B, J, 4.7 * garniture, 5.2 * garniture, peau, -1.3);
      os(J, K, 5.2 * garniture, 3.8 * garniture, peau, -.37);
      rotule(K, 5.05 * v, peau, .67);
      rotule(selon(K, .55, -1, 1), 4.29 * v, j % 3 === 0 ? 0 : peau, .21);
      // Chaque doigt travaille dans son propre plan, autour de trois pivots.
      let p = [x, y, z],
        U = K;
      const fluct = sin(heure * 1.64 - j * .85) * .065 + sin(heure * .89 + j) * .037;
      const ferme = clip(pince + .11 * sin(heure * 1.52 + j * .75) + [.23, .12, -.14, -.1][j] + [.05, .15, -.02, .04, .16][id]);
      const ecarte = ([-.54, -.185, .104, .424][j] + fluct) * (1 - .36 * ferme) + [-.09, 0, -.09, .025, .02][id];
      const angles = [-.19 + ferme * .95 + fluct, .27 + ferme * 1.68 + fluct, .64 + ferme * 2.08 + fluct];
      let lastDir;
      for (let k = 0; k < 3; k++) {
        let m = ph[j][k],
          alpha = angles[k] + .055 * cos(heure + 2 * j + k);
        let dir = [sin(ecarte) * cos(alpha), -cos(ecarte) * cos(alpha), sin(alpha)];
        let V = p.map((q, i) => q + dir[i] * m);
        let Z = local(...V),
          rayon = v * (4.03 - .52 * k);
        let tons = k === 0 && (j === id % 4 || j === 1) ? peau : 0;
        membre(U, Z, rayon, tons, .18);
        const peauA = selon(U, -1.13, 0, -.82),
          peauZ = selon(Z, -.87, 1, -.86);
        os(peauA, peauZ, rayon * 1.05, rayon * .74, j === 2 ? 3 : peau, -1.2);
        if (k < 2) {
          rotule(Z, rayon * 1.17, peau, -.19);
          rotule(selon(Z, .08, -.41, .7), rayon * .97, 0, .06);
        }
        U = Z;
        p = V;
        lastDir = dir;
      }
      const length = [6.5, 8, 9.5, 8][j];
      const ongle = local(p[0] + lastDir[0] * length, p[1] + lastDir[1] * length + 1.6, p[2] + lastDir[2] * length + 3.1);
      os(U, ongle, 3.10 * v, .31, 4, .76);
      const griffe = inter(U, ongle, .82);
      os(selon(U, .75, -.72, 2.04), selon(griffe, .55, -.25, .84), 1.2, .33, 0, .4);
    }
    // Rainures de la paume et petites fibres qui passent au-dessus du carpe.
    for (let i = 0; i < 3; i++) {
      let j = 4 * i;
      const A = local(-13, -28 + j, 6),
        B = local(-3, -35 + j, 8),
        C = local(10, -36 + j, 8);
      os(A, B, 1.45, .78, 5, -.81);
      os(B, C, .87, .61, 2, -.81);
    }
    // Le pouce s'oppose à l'index. Le relief de la pulpe passe devant la paume.
    const q = clip(.115 + .72 * pince + .069 * cos(heure)),
      A = local(8, -7, 4);
    const M = local(29 - q * 4, -16 + 3 * q, 9 + 8 * q);
    const V = local(45 - 10 * q, -30, 15 + 12 * q);
    const Z = local(48 - 16 * q, -46, 19 + 17 * q);
    const Q = local(46 - 23 * q, -54, 23 + 17 * q);
    os(A, M, 9, 6.26, peau, -.81);
    os(A, local(17, -22, 13), 5.83, 6.52 * garniture, peau, -.18);
    membre(M, V, 4.86, 0, -.11);
    rotule(M, 5.85, peau, .13);
    membre(V, Z, 4.15, 0, -.38);
    rotule(V, 4.82, peau, .41);
    os(Z, Q, 3.32, .42, 4, .69);
    os(selon(Z, .4, -.46, 2.17), inter(Z, Q, .83), 1.22, .47, 0, .4);
    // Tendons et bribes de peau le long des poignets.
    for (let i = 0; i < 3; i++) {
      let dx = (i - 1) * 6,
        A = local(dx, -14, -6),
        B = [dx + 1, 11, 6],
        V = [dx + 3, 34 + i * 9, 8];
      os(A, B, 1.6, 1.55, i === 0 ? 3 : 4, -.14);
      os(B, V, 1.36, .74, i === 0 ? 3 : 2, -.54);
    }
    eclairer(id);
    return support;
  };
}
export function createRenderer(images) {
  const image = images[0];
  const frames = Array.from({
    length: 300
  }, (_, j) => attitude(j));
  const pose = (i, mode = 'boucle') => {
    let [a, n] = clips[mode] || clips.boucle;
    return frames[a + floor(mod(i, n))];
  };
  const tissu = chair();
  let os, cycler, soussol, viande, modeleMort;
  function draw(c, x, sol, ms, hauteur = 900, details = true, mode = "boucle") {
    const idle = mode === 'veille' ? ms / 40 : 0;
    const pivot = win(idle, 111, 134, 156, 179);
    // Au passage de face, l'épaule du bras libre recule derrière les côtes.
    const recul = ease((pivot - .36) / .55);
    const brasEnRetrait = recul > 0;
    const swing = win(idle, 114, 139, 158, 183);
    const basePose = pose(ms / 40, mode);
    // Garder intactes les 50 poses de respiration communes aux quatre cycles.
    const b = pivot || swing ? articulerBuste({ ...basePose }, pivot, swing) : basePose,
      {
        t,
        q,
        f,
        wave,
        flinch,
        burst,
        gait,
        cast,
        tension,
        grow,
        pulse,
        heart,
        rotter,
        H,
        a,
        twist,
        waist,
        sh,
        far,
        n,
        skull,
        jaw,
        L,
        R,
        knee,
        staffTilt,
        base,
        wrist,
        orb,
        bend,
        freeA,
        freeB,
        elbowL,
        palm,
        hand,
        aura,
        breach
      } = b;
    // Quatre respirations par veille. Les yeux partent les premiers, puis
    // le cou se redresse pendant que le crâne pivote au-dessus de l'épaule.
    const turn = win(idle, 113, 129, 161, 175);
    const lean = win(idle, 116, 135, 157, 181);
    const lift = win(idle, 108, 121, 164, 185);
    c.save();
    c.translate(x, sol);
    c.scale(hauteur / 900, hauteur / 900);
    c.translate(-300, -720);
    c.imageSmoothingEnabled = true;
    c.lineCap = 'round';
    c.lineJoin = 'round';
    function tile(id) {
      if (lobes[id]) {
        if (!cycler) cycler = repousse(c, image, rects);
        cycler(c, id, t, details);
        return;
      }
      const [u, v, w, h, l, k] = rects[id];
      c.drawImage(image, u, v, w, h, l, k, w, h);
    }
    function put(id, px, py, X, Y, theta = 0, sx = 1, sy = sx) {
      c.save();
      c.translate(X, Y);
      c.rotate(theta * D);
      c.scale(sx, sy);
      c.translate(-px, -py);
      tile(id);
      c.restore();
    }
    function limb(id, a, z, A, Z, thick = 1) {
      const ang = atan2(Z[1] - A[1], Z[0] - A[0]),
        r = atan2(z[1] - a[1], z[0] - a[0]);
      const d = mag(A, Z),
        len = mag(a, z);
      if (d < 1) return;
      c.save();
      c.translate(A[0], A[1]);
      c.rotate(ang);
      c.scale(d / len, thick);
      c.rotate(-r);
      c.translate(-a[0], -a[1]);
      tile(id);
      c.restore();
    }
    function oval(x, y, r, h, k, angle = 0) {
      if (r < .06 || h < .06) return;
      c.fillStyle = k;
      c.beginPath();
      c.ellipse(x, y, r, h, angle, 0, T);
      c.fill();
    }
    function stroke(k, w) {
      c.strokeStyle = k;
      c.lineWidth = w;
      c.stroke();
    }
    function line(k, w, ...v) {
      c.beginPath();
      for (let i = 0; i < v.length; i += 2) c.lineTo(v[i], v[i + 1]);
      stroke(k, w);
    }
    function poly(k, ...v) {
      c.beginPath();
      for (let j = 0; j < v.length; j += 2) c.lineTo(v[j], v[j + 1]);
      c.closePath();
      c.fillStyle = k;
      c.fill();
    }
    function quad(k, w, a, b, z) {
      c.beginPath();
      c.moveTo(...a);
      c.quadraticCurveTo(...b, ...z);
      stroke(k, w);
    }
    const black = '#0d0309';
    function torso() {
      c.translate(...waist);
      c.rotate(a * D);
      c.scale(1 + twist, 1);
      c.translate(-276, -348);
    }
    function posterieur() {
      for (let i = 0; i < 5; i++) oval(295, 706, 262 - 37 * i, 17 - 1.6 * i, '#12071833');
      for (let [x, y, j] of [L, R, base]) {
        c.save();
        c.globalAlpha *= 1 - j;
        oval(x + 11, x === L[0] ? 721 : 701, 47, 5.6, '#0e061cd3');
        c.restore();
      }
      line('#0f050c', 30, knee[0], knee[1], R[0], R[1]);
      limb('mollet', [406, 519], [386, 681], knee, R);
      put('piedD', 386, 681, R[0], R[1], R[2] * (12 - 26 * R[3]));
      const J = add(H, 30, 7);
      line('#1e080d', 67, ...J, ...knee);
      limb('cuisse', [324, 442], [406, 519], J, knee);
      put('genou', 406, 519, ...knee, -6 * wave + flinch * 5);
      const K = add(H, 12, 44);
      line('#0b060d', 49, H[0] - 9, H[1] + 35, L[0] - 1, L[1] - 14);
      put('pied', 192, 686, L[0], L[1], L[2] * (23 - 43 * L[3]));
      limb('tissu', [306, 479], [192, 686], K, L, 1.04);
      const rag = rot(K, -14, 177, 6 * wave - gait * 9 + cast * 7 + 6 * sin(2 * f) * cast);
      limb('haillon', [320, 493], [306, 670], add(K, 14, 14), rag, 1);
      limb('tissu2', [280, 495], [168, 680], add(K, -26, 16), add(L, -26 + 7 * sin(f) + 13 * gait, -6 + gait * 9));
      put('lambeau', 252, 547, ...rot(K, -54, 68, ang(K, L) - 119), 9 * sin(f) + 12 * sin(T * q / 50));
      put('pli', 260, 501, ...add(K, -46, 22), 4 * wave + 7 * gait);
      put('bassin', 294, 435, ...H, a * .25, 1, 1);
      put('pic', 392, 457, ...add(H, 98, 22), 14 * wave + flinch * 11);
      put('entrailles', 294, 435, ...H, 4 * sin(f * 2) + cast * 4, 1 + .03 * pulse, .994 + .04 * wave);
      limb('tronc', [294, 435], [276, 348], H, waist, 1.09);
    }
    function baton() {
      c.save();
      c.translate(base[0], base[1]);
      c.rotate(staffTilt * D);
      c.translate(-463, -700);
      line(black, 12, 466, 698, 460, 644, 463, 585, 455, 545, 461, 476, 453, 421, 465, 400, 460, 301, 454, 207, 459, 154);
      tile('sceptre');
      quad('#0c050f', 5, [459, 557], [472, 548], [485, 556]);
      put('pointe', 459, 565, 459, 565, 3 * wave + 4 * cast);
      put('boucle', 460, 408, 460, 408, 12 * sin(2 * f) + 18 * cast + 19 * burst);
      const beat = 1 + .026 * pulse + .088 * tension + .042 * burst;
      put('griffe', 506, 112, 506, 112, -8 * sin(f * 2) + 17 * tension);
      const u = -9 * wave - 17 * cast + 15 * burst;
      put('vrille', 445, 48, 445, 48, u, 1 + .09 * sin(f * 2), 1);
      put('fil', 450, 133, 450, 133, 8 * sin(f * 2) + 9 * cast + 16 * burst);
      put('orbe', 468, 119, 468, 119, 2.4 * sin(f * 2) + 2 * flinch, beat, beat);
      c.restore();
    }
    function brasD() {
      line(black, 24, ...far, ...bend, ...wrist);
      limb('brasD', [356, 284], [381, 368], far, bend, 1.03);
      limb('avantD', [381, 368], [460, 286], bend, wrist);
      put('poing', 460, 286, ...wrist, staffTilt);
    }
    function appendices() {
      const ext = 14 * cast + 5 * burst;
      const r = -7 * wave + 13 * cast + 6 * flinch;
      let joint = rot([204, 222], -36, -15, r);
      put('crochet', 184, 229, 184, 229, 13 * sin(2 * f) + ext);
      put('corne1', 168, 207, ...joint, 17 * sin(f) + ext + 9 * flinch);
      line(black, 20, 229, 224, ...joint);
      put('dos', 218, 218, 218, 218, r);
      const A = rot(joint, -12, -46, -22 * cast + 12 * wave),
        B = rot(A, 59, -44, 7 * wave - 17 * cast);
      limb('corne2', [168, 207], [156, 161], joint, A);
      const nervure = add(blend(A, B, .52), -11, -9);
      quad('#2b0d12', 4, A, nervure, B);
      quad('#872531', 1.25, add(A, 0, -1), add(nervure, -.5, -1), add(B, 0, -1));
      limb('corne3', [156, 161], [215, 117], A, B);
      const Z = rot([268, 182], -53, -65, -18 * cast + 8 * sin(f * 2));
      limb('corne4', [268, 182], [215, 117], [268, 182], Z);
      quad('#21060a', 6, B, add(blend(B, Z, .5), 0, 21 + 9 * wave), Z);
      put('corne5', 226, 123, ...add(Z, 11, 6), 12 * wave - 10 * cast);
      let bat = win(mod(saison(t) + .905, 1), .47, .72, .783, .93);
      put('ver', 215, 117, ...B, 11 * sin(2 * f) + 9 * flinch, 1 + .044 * pulse + .096 * bat, 1 + .09 * sin(2 * f) + .099 * bat);
    }
    function langueDuRituel(J) {
      // La pointe accompagne le premier afflux de chair, puis repasse derrière la mandibule.
      const sortie = win(t, 155, 167, 182, 192);
      if (sortie <= 0) return;
      const racine = rot(J, 12, 28, jaw * .75);
      const lacet = sin(f * 3) * 11 + sin(f * 2) * 5 + flinch * 10;
      const relache = 1 - sortie,
        angle = (lacet + 8 * cast) * sortie + relache * (t < 167 ? -12 : 16);
      // La pointe glisse vers l'avant depuis la base de la langue.
      const maintien = ease(sortie / .43);
      line('#310610', 10 * maintien, 354, 205, ...rot(J, 12 + 11 * sortie, 28 + sortie, jaw * .75));
      line('#a01b1b', 3 * maintien, 357, 210, ...rot(J, 12 + 8 * sortie, 28, jaw * .75));
      c.save();
      c.translate(...racine);
      c.rotate(angle * D);
      // Masque buccal, fixe par rapport à la mâchoire. La partie rentrée est occultée.
      c.beginPath();
      c.rect(-6, -45, 116, 112);
      c.clip();
      const sx = .8 + .22 * wave + .34 * cast;
      const portion = .42 + .58 * sortie;
      const passage = 60 * relache * .42 * sx;
      c.translate(-passage, relache * (-4 + 2 * sin(f * 3)));
      c.scale(sx * portion, .97 * (.16 + .84 * sortie));
      c.translate(-365, -218);
      tile('langue');
      c.restore();
    }
    function tete() {
      c.save();
      c.translate(...rot(n, -25 * lean * (1 + twist), -14 * lift, a));
      const facing = 1 - 2 * turn;
      const side = abs(facing);
      c.rotate((skull * facing - 8 * lift + 12 * lean) * D);
      if (facing < 0) c.scale(-1, 1);
      if (side >= .56) {
        if (side < 1) c.scale(.72 + .28 * side, 1);
        profil();
      } else {
        // Les deux orbites se partagent la face autour de l'arête nasale.
        const depth = 1 - side, nose = 50 * side;
        const near = side + .78 * depth, far = .78 * Math.sqrt(1 - 1.5 * side);
        const centre = 8 * side, radius = 36 + 10 * side;
        c.beginPath();
        c.ellipse(centre, -4, radius, 38, 0, 0, T);
        c.moveTo(centre - radius, 0);
        c.lineTo(centre + radius, 0);
        c.lineTo(centre + radius - 4, 21);
        c.lineTo(nose + 14 * depth - 9 * side, 69);
        c.lineTo(-22, 69);
        c.lineTo(centre - radius, 23);
        c.clip();
        // Une seule voûte crânienne, même de face.
        c.save();
        c.beginPath();
        c.rect(-46, -50, 100, 57);
        c.clip();
        c.translate(centre, 0);
        c.scale(1 - .1 * depth, 1);
        c.translate(-350, -184);
        tile('crane');
        c.restore();
        function joue(direction, span) {
          c.save();
          c.translate(nose, 0);
          c.scale(direction * span, 1);
          c.beginPath();
          c.moveTo(-90, -7);
          c.quadraticCurveTo(-40, -9, -29, -20);
          c.quadraticCurveTo(-18, -30, 2 + 6 * side, -15);
          c.lineTo(2 + 6 * side, 72);
          c.lineTo(-90, 72);
          c.clip();
          c.translate(-50, 0);
          profil();
          c.restore();
        }
        oval(centre, 3, radius - 4, 15, black);
        oval(nose - 10 * side, 18, 19, 34, black);
        // Le menton relie les extrémités mobiles de la mandibule.
        const [dx, y] = rot([-39, 6], 15, 47, jaw);
        const l = [nose + near * dx, y], r = [nose - far * dx, y];
        quad(black, 12, l, [nose, y + 6], r);
        quad('#813125', 8, l, [nose, y + 6], r);
        quad('#f6b682', 4, l, [nose, y + 5], r);
        joue(-1, far);
        joue(1, near);
      }
      c.restore();
    }
    function profil() {
      c.translate(-342, -184);
      oval(351, 185, 18, 24, black);
      const J = [353, 190],
        lip = rot(J, 15, 37, jaw);
      poly('#1a0309', 345, 174, 372, 195, 365, 206, ...lip, 351, 213);
      langueDuRituel(J);
      // Détourage d'un vestige de la langue dans la découpe de la mâchoire.
      c.save();
      c.translate(...J);
      c.rotate(jaw * D);
      c.translate(-353, -190);
      c.beginPath();
      c.rect(332, 170, 46, 90);
      c.rect(378, 227, 18, 33);
      c.clip();
      tile('machoire');
      c.restore();
      tile('crane');
      yeux();
    }
    const epaule = recul ? add(sh, 12 * recul, -5 * recul) : sh;
    function deltoideGauche() {
      put('deltoide', 248, 241, ...epaule, freeA * .63 + a * .65, 1 - .24 * recul);
    }
    function gauche() {
      function libre() {
        if (!os) os = phalanges(c);
        const {
          main,
          serree,
          doigts
        } = b.geste;
        const facteur = 1 + .082 * cast + .055 * main;
        c.save();
        c.translate(...palm);
        c.rotate((hand + 10 * main - 5 * serree) * D);
        c.scale(facteur + .04 * sin(2 * f), facteur);
        c.translate(-210, -414);
        function segment(A, B, w, k) {
          let len = mag(A, B);
          if (len < .6) return;
          const angle = atan2(A[0] - B[0], B[1] - A[1]);
          c.save();
          c.translate(...A);
          c.rotate(angle);
          const sy = len / 27,
            ss = max(.5, sy);
          c.drawImage(os, 16 * k, 0, 16, 40, -8 * w, -6 * ss, 16 * w, len + 12 * ss);
          c.restore();
        }
        function articulationOs(A, r, k) {
          let idx = k ? 0 : 2;
          c.drawImage(os, 48, 13 * idx, 15, 13, A[0] - 1.46 * r, A[1] - 1.31 * r, r * 2.92, r * 2.62);
        }
        function doigt(i) {
          const {
            points: p,
            largeur: w,
            replie: v
          } = doigts[i];
          // Phalanges distales derrière les articulations lors de la flexion.
          for (let j = 2; j >= 0; j--) {
            let thickness = w * (.97 - .087 * j);
            segment(p[j], p[j + 1], thickness, j === 2 ? 4 : i < 2 ? 2 : 0);
            articulationOs(p[j], thickness * (j === 0 ? 4.7 : j === 1 ? 3.72 + 1.5 * v : 3.72), i >= 2);
          }
        }
        // Les tendons se rejoignent dans la paume du sprite.
        for (let i = 0; i < 5; i++) {
          const P = doigts[i].points[0],
            Z = [201 + i * 5, 417];
          line('#1b0d0a', 8.4, ...Z, ...P);
          line('#73402c', 4.2, ...Z, ...P);
        }
        for (let i = 0; i < 4; i++) doigt(i);
        c.save();
        c.beginPath();
        const masque = [[192, 408], [223, 399], [232, 421], [234, 434], [239, 446], [228, 449], [224, 444], [212, 446], [196, 450], [195, 441], [199, 429], [192, 423]];
        for (let p of masque) c.lineTo(...p);
        c.closePath();
        c.clip();
        tile('main');
        c.restore();
        for (let i = 0; i < 4; i++) {
          const P = doigts[i].points[0];
          articulationOs(P, i < 1 ? 3.2 : 3.9, i >= 2);
        }
        doigt(4);
        c.restore();
      }
      line(black, 28, ...epaule, ...elbowL);
      line('#1a0408', 21, ...elbowL, ...palm);
      limb('bras', [248, 241], [170, 320], epaule, elbowL, 1 - .12 * recul);
      deltoideGauche();
      put('coude', 170, 320, ...elbowL, freeA * .61 + freeB * .39);
      limb('avant', [170, 320], [210, 414], elbowL, palm);
      const suspendu = win(t, 132, 155, 227, 251);
      put('tendon', 201, 407, ...rot(palm, -9, -7, freeB), mix(freeB * .54 - 18 + 17 * wave + 12 * flinch, -39 + 13 * wave + 3 * flinch, suspendu), 1 - .16 * suspendu, 1 - .16 * suspendu);
      libre();
    }
    function cageThoracique() {
      const sx = 1 + .017 * wave + .026 * heart + .055 * b.thorax;
      const sy = 1 + .023 * wave + .029 * b.thorax;
      if (!pivot) return put('cotes', 284, 292, 284, 292, 0, sx, sy);
      // L'axe du sternum est incliné de 22° dans la découpe des côtes.
      // Chaque flanc se raccourcit ou se découvre autour de cet axe commun.
      c.save();
      c.translate(284, 292);
      c.scale(sx, sy);
      c.rotate(22 * D);
      c.translate(26 - 48 * pivot, 0);
      function flanc(x, width, scale) {
        c.save();
        c.scale(scale, 1);
        c.beginPath();
        c.rect(x, -90, width, 180);
        c.clip();
        c.translate(-26, 0);
        c.rotate(-22 * D);
        c.translate(-284, -292);
        tile('cotes');
        c.restore();
      }
      const reveal = ease(pivot / .2);
      if (reveal < 1) flanc(0, 60, 1 + 1.48 * pivot);
      if (reveal > 0) {
        c.save();
        c.globalAlpha *= reveal;
        flanc(-100, 102, -.42 - .63 * pivot);
        c.restore();
      }
      flanc(-100, 102, 1 - .61 * pivot);
      c.restore();
    }
    function squelette() {
      c.save();
      torso();
      if (pivot || swing) {
        c.save();
        c.translate(248 + 75 * pivot, 221 + 24 * pivot);
        c.rotate((112 * pivot - 6 * (swing - pivot)) * D);
        c.translate(-248, -221);
        appendices();
        c.restore();
      } else appendices();
      oval(281, 292, 41, 57, '#170408', .38);
      if (brasEnRetrait) {
        // Le torse contient aussi l'épaule de face. Remplacer cette zone
        // par la partie ombrée de l'autre clavicule, sous les côtes mobiles.
        const bord = 238 + 11 * recul;
        c.save();
        c.beginPath();
        c.ellipse(bord + 18, 230, 21, 32, 0, 0, T);
        c.fillStyle = black;
        c.fill();
        c.clip();
        put('torse', 356, 284, bord + 1, 238, 44, -1, 1);
        c.restore();
        c.save();
        c.beginPath();
        c.moveTo(bord + 14, 172);
        c.lineTo(380, 172);
        c.lineTo(380, 389);
        c.lineTo(219, 389);
        c.lineTo(219, 265);
        c.bezierCurveTo(295, 249, 277, 224, bord + 1, 221);
        c.clip();
        tile('torse');
        c.restore();
      } else tile('torse');
      if (lift) limb('cou', [311, 236], [342, 184], [311, 236], [342 - 25 * lean, 184 - 14 * lift]);
      else tile('cou');
      cageThoracique();
      if (pivot) {
        c.globalAlpha *= ease(pivot / .42);
        put('deltoide', 248, 241, b.socket[0] - 6, b.socket[1], 44, -.87, .87);
      }
      c.restore();
    }
    function lueur(A, R, col, op = 1) {
      if (op <= 0 || R <= 0) return;
      c.save();
      c.globalAlpha *= clip(op);
      let g = c.createRadialGradient(...A, 0, ...A, R);
      g.addColorStop(0, col + 'ff');
      g.addColorStop(.38, col + '6b');
      g.addColorStop(1, col + '00');
      c.fillStyle = g;
      c.fillRect(A[0] - R, A[1] - R, R * 2, R * 2);
      c.restore();
    }
    function sillon(P, L, k, trait) {
      const A = [],
        B = [];
      for (let i = 0; i < P.length; i++) {
        const [x, y] = P[i],
          U = P[max(0, i - 1)],
          V = P[min(i + 1, P.length - 1)],
          w = L[i] / max(.15, mag(U, V)),
          dx = w * (U[1] - V[1]),
          dy = w * (V[0] - U[0]);
        A.push([x + dx, y + dy]);
        B.unshift([x - dx, y - dy]);
      }
      poly(k, ...A.flat(), ...B.flat());
      if (trait) line(trait, 1.5, ...B.flat());
    }
    const encre = '#080213',
      lilas = '#c16dff',
      flamme = '#e9cdff';
    function miasme(A, taux, N, haut, etale, graine) {
      if (taux < .02) return;
      for (let i = 0; i < N; i++) {
        const j = i + graine,
          p = mod(2 * f / T + hash(j, 144), 1),
          r = hash(j, 23) * 2 - 1;
        let P = [],
          L = [],
          Y = min(haut * (.31 + hash(j, 710) * .69) * (.75 + .33 * p), A[1] + 69),
          W = taux * (6 + hash(j, 164) * 16);
        let X = etale * (r + .18 * sin(2 * f + j)),
          start = etale * r * .18,
          osc = .78 + .44 * cos(f * 2 + j);
        for (let h = 0; h <= 18; h++) {
          let u = h / 18,
            ww = sin(7 * u + f * 3 + j) * 16 + sin(11 * u + f * 2 + j * 9) * 7;
          P.push(add(A, start + X * u + ww * osc * sqrt(u), -Y * u));
          L.push(W * (.4 + sin(u * 3.1)) * (1 - u) ** 1.11 * (.87 + .28 * sin(9 * u + 3 * f + j)));
        }
        c.save();
        c.globalAlpha *= clip(taux * 1.6) * sin(PI * p) ** .32;
        sillon(P, L.map(l => l * 1.32), '#48117a68');
        sillon(P, L, encre, j % 3 ? '#8a36dc' : '#361460');
        if (i % 2 === 0) line('#56207f', 2, ...P.slice(4, 13).flat());
        c.restore();
      }
    }
    function ruban(A, Z, F, start, width, h, seed) {
      if (F <= 0) return;
      let P = [],
        L = [],
        dx = Z[0] - A[0],
        dy = Z[1] - A[1],
        d = max(1, hypot(dx, dy));
      for (let i = 0; i <= 26; i++) {
        let u = i / 26,
          amp = sin(u * PI) ** .65,
          hop = u * 8.6 + seed - f * 3,
          r = (sin(hop) * h + sin(hop * 1.76) * h * .24) * amp;
        P.push(add(blend(A, Z, u), dy * r / d, -dx * r / d));
        L.push((width * (.72 + .22 * cos(hop * 1.54)) + 1.2) * F * (.22 + .78 * amp));
      }
      sillon(P, L.map(v => v * 1.47), '#a535ff67');
      sillon(P, L, '#080112', '#aa48ff');
      let u = mod(start, 1),
        point = P[floor(26 * u)];
      if (details) {
        lueur(point, 19, '#9b37ff', F);
        line('#ebafff', 1.8 * F, ...P.slice(floor(22 * u), floor(22 * u) + 4).flat());
      }
    }
    function yeux() {
      let e = .19 + .12 * sin(2 * f) + .63 * tension + .37 * heart + .75 * burst;
      e += .38 * lift;
      let A = [376 - 4 * win(idle, 106, 110, 117, 122) + 3 * lean, 175 - 2 * lift];
      if (t > 244 && t < 296) {
        // La lumière se pince dans l'orbite et se rallume à peine plus vive.
        const s = win(t, 244, 257, 284, 296),
          ferme = win(t, 273, 276, 277, 281),
          retour = win(t, 277, 281, 281, 288);
        const v = 1 - .96 * ferme;
        e += .235 * s + .19 * retour;
        c.save();
        c.globalAlpha *= .06 + .94 * v;
        lueur(A, 7 + 14 * e, '#ad28ff', e);
        oval(...A, 2 + 1.6 * e, (1 + 3.8 * e) * v, '#edc0ff', .24);
        oval(...A, .5 + e, (1 + 1.8 * e) * v, '#fff6ff', .24);
        // Un reflet lointain, contre le bord opposé du crâne de profil.
        if (s > 0) {
          c.globalAlpha *= s * .65;
          lueur([390, 173], 5.3, '#8111c2', .48);
          oval(390, 173, 1, 1.5 * v, '#edbaff', .24);
        }
        c.restore();
        return;
      }
      lueur(A, 7 + 14 * e, '#ad28ff', e);
      oval(...A, 2 + 1.6 * e, 1 + 3.8 * e, '#edc0ff', .24);
      oval(...A, .5 + e, 1 + 1.8 * e, '#fff6ff', .24);
      if (e > .75) line('#f8baff', 1, A[0] - 10 * e, A[1] - 1, A[0] + 13 * e, A[1] + 1);
    }
    function greffe() {
      if (t < 129 || t > 266) return;
      c.save();
      torso();
      lueur([295, 277], 102, '#fa1648', .52 * win(t, 149, 163, 168, 190));
      tissu(c, t + 10 * ease((t - 228) / 11), pulse * heart);
      let trop = win(t, 157, 179, 195, 225);
      if (trop > 0) {
        for (let i = 0; i < 8; i++) {
          let side = i % 2 ? 1 : -1,
            y = 249 + floor(i / 2) * 15;
          let P = [],
            L = [];
          for (let j = 0; j <= 16; j++) {
            const x = j / 16 * u1(trop, i),
              p = sin(10 * x + i + f * 2);
            P.push([299 + side * (x * (47 + hash(i, 8) * 31) + 4 * sin(13 * x + i + f)), y + sin(4.5 * x + i * 2) * x * 22 + 5 * p + 29 * x * x * (i / 4 - .44)]);
            L.push(((i === 2 || i === 7 ? 6 : 3) + 1.4 * p) * (1 - j / 16) ** .6 * trop);
          }
          function u1(g, i) {
            return g * (1 + .11 * sin(f * 2 + i));
          }
          sillon(P, L.map(v => v + 1), '#210413');
          sillon(P, L, t > 209 ? '#392035' : '#9e0a20', t > 207 ? '#705465' : '#ffaf84');
        }
      }
      const oeil = win(t, 169, 180, 196, 207);
      if (oeil > 0) {
        c.save();
        c.translate(298, 278);
        c.rotate(-.27);
        c.scale(oeil + .04, oeil * (1 + .1 * pulse));
        lueur([0, 0], 33, '#f00f53', .76);
        for (let i = 0; i < 3; i++) {
          let r = 1 - i * .17;
          c.beginPath();
          c.moveTo(0, -29 * r);
          c.bezierCurveTo(16 * r, -12 * r, 23 * r, 6 * r, 0, 29 * r);
          c.bezierCurveTo(-16 * r, 10 * r, -18 * r, -13 * r, 0, -29 * r);
          c.fillStyle = ['#38000b', '#f56046', '#0b020e'][i];
          c.fill();
        }
        oval(1, 0, 7.5, 12, '#8e07dd');
        oval(2, 0, 6, 9, '#ffbaff');
        oval(2, 0, 2.4, 8, '#180529');
        oval(4, -4, 2.7, 2.7, '#fff8ff');
        c.restore();
      }
      c.restore();
      if (t > 200) {
        for (let i = 0; i < (details ? 189 : 68); i++) {
          let age = (t - 200 - 32 * hash(i, 432)) / (11 + 22 * hash(i, 823));
          if (age <= 0 || age >= 1) continue;
          let j = i * 214,
            p = hash(j, 97),
            A = frames[floor(t - age * 15)].breach;
          let x = A[0] + (p - .54) * (106 + 223 * age) + sin(f * 3 + j) * age * 24 - 45 * age,
            y = A[1] + hash(j, 176) * 116 - 42 - age * (i % 4 ? 44 + 144 * hash(j, 7) : -114 * age);
          let r = (1.8 + hash(i, 129) * 6.8) * sin(PI * age) ** .59;
          oval(x, y, r * .54, r, i % 6 === 1 ? '#70485f' : i % 9 === 2 ? '#d785ff' : '#130914', f * 4 + i);
          if (i % 7 === 2) line('#ed81ff', 1.4, x, y, x + 2, y - r);
        }
      }
    }
    function energie(arriere) {
      const act = win(t, 106, 131, 224, 255),
        at = win(t, 134, 144, 212, 246);
      if (arriere) {
        if (at > 0 || burst > 0) {
          c.save();
          c.translate(314, 701);
          c.scale(1, .17);
          c.globalAlpha *= at;
          const r = 302 * ease((t - 134) / 17);
          for (let [mul, width, k] of [[1, 9, '#1c0128'], [.99, 2.6, '#ebadff'], [.91, 3, '#7e16b6'], [.72, 5, '#160422'], [.68, 2, '#ac3ef3']]) {
            c.beginPath();
            c.arc(0, 0, r * mul, 0, T);
            stroke(k, width);
          }
          if (details) for (let i = 0; i < 32; i++) {
            let a = i * T / 32 - f * .13;
            c.save();
            c.rotate(a);
            let b = r * .82;
            line(i % 4 ? '#340951' : '#f8cbff', 4, b - 20, -4, b + 15, 2, b + 6, 10, b - 7, -11);
            c.restore();
          }
          c.restore();
        }
        let shock = clip((t - 135) / 22);
        if (shock > 0 && shock < 1) {
          const R = 416 * shock ** .6;
          c.save();
          c.globalAlpha *= 1 - shock;
          oval(...base, R, 50 * shock, '#8729e669');
          c.beginPath();
          c.ellipse(...base, R, 51 * shock, 0, 0, T);
          stroke(lilas, 5 * (1 - shock));
          for (let i = 0; i < 54; i++) {
            const A = add(base, R * (hash(i, 17) * 2 - 1), sin(i) * 28 * shock);
            const h = (33 + hash(i, 772) * 118) * sin(PI * shock);
            poly(i % 5 ? '#120523' : flamme, A[0] - 9, A[1], A[0] + (A[0] - base[0]) * .13, A[1] - h, A[0] + 8, A[1]);
          }
          c.restore();
        }
        lueur(base, 174, '#a337ff', .55 * at + burst);
        lueur(orb, min(orb[1] + 69, 74 + 62 * act), '#9b25ff', .26 + .54 * act);
        miasme(orb, .15 + .87 * act, details ? 14 : 7, 156, 129, 117);
        if (at > 0) {
          lueur(breach, 240, '#8322d9', .94 * at);
          for (let i of [-1, 1]) {
            let A = add(H, i * 81, 95);
            miasme(A, at * .94, details ? 9 : 5, 412, 204, i * 93);
            miasme(add(H, i * 124, 237), at * .87, 5, 205, 147, i * 223);
          }
          if (details) for (let i = 0; i < 92; i++) {
            let u = mod(hash(i, 234) + t / 103, 1),
              j = hash(i, 245) * T;
            let x = 290 + (156 + u * 216) * sin(j + u * 2),
              y = 696 - 715 * u + 34 * cos(j + u * 2);
            const d = sin(u * PI) * at * (2 + hash(i, 36) * 9);
            oval(x, y, d * .39, d, i % 3 ? '#090112' : '#ae49ff', -.39 + .46 * sin(j + f));
          }
        }
        return;
      }
      if (act < .01) return;
      let route = [orb, wrist, bend, far, breach];
      for (let i = 0; i < 4; i++) {
        let strength = win(t, 107 + i * 8, 125 + i * 7, 206 + i * 4, 223 + i * 5) * (i === 3 ? 1 - .84 * heart : 1);
        ruban(route[i], route[i + 1], strength, t / 13, 5, i === 0 ? 27 : 13, i * 2.7);
      }
      let n1 = win(t, 141, 161, 205, 222),
        n2 = win(t, 150, 165, 197, 213);
      ruban(sh, elbowL, n1, t / 12, 5, 19, 1);
      ruban(elbowL, palm, n2, t / 12, 4, 19, 5);
      lueur(orb, 48, '#a809ff', act * .83);
      for (let i = 0; i < 3; i++) {
        const P = [],
          L = [];
        for (let j = 0; j <= 23; j++) {
          const u = j / 23,
            h = f * 2 + i * T / 3 + u * 1.65;
          let r = 58 + sin(h * 4 + f) * 9;
          P.push(add(orb, r * cos(h), r * .78 * sin(h) + 7 * sin(f + h * 2)));
          L.push(6 * sin(u * PI) * act);
        }
        sillon(P, L, encre, '#c644ff');
      }
    }
    function decombres(x, y, id, w, h, ang) {
      c.save();
      c.translate(x, y);
      c.rotate(ang);
      c.drawImage(soussol, 90 + 44 * (id % 4), 96, 40, 26, -w / 2, -h / 2, w, h);
      c.restore();
    }
    function faille(x, y, S, debut, fin, id, devant, sang = false) {
      let ouvert = win(t, debut - 2, debut + 9, fin - 6, fin + 4);
      if (ouvert <= 0) return;
      c.save();
      c.translate(x, y);
      c.scale(S * ouvert, S * ouvert);
      if (!devant) {
        oval(0, 3, 85, 11, '#0805148a');
        oval(-3, 0, 66, 8, '#08010d');
        const P = [],
          L = [];
        for (let j = 0; j <= 24; j++) {
          const d = (j - 12) / 12;
          P.push([d * 100, hash(j, id + 33) * 12 - 6 - d * d * 3]);
          L.push(13 * (1 - abs(d)) ** 1.62);
        }
        sillon(P, L.map(z => z + 1), '#09030e');
        sillon(P, L.map(z => z * .85), sang ? '#95162e' : '#672987');
        sillon(P, L.map(z => z * .65), '#120419');
        for (let i = 0; i < 8; i++) {
          let m = i + id * 33,
            X = hash(m, 123) * 113 - 56;
          decombres(X, -4 - hash(m, 52) * 6, i, 14 + hash(m, 26) * 26, 11 + hash(m, 591) * 19, .5 - hash(m, 627));
        }
      } else {
        poly('#100819', -51, 3, -23, -2, 8, 2, 31, -4, 52, 5, 39, 11, -2, 15, -42, 10);
        for (let i = 0; i < 11; i++) {
          let j = id * 51 + i;
          const X = (i - 5) * 10 + hash(j, 560) * 6;
          decombres(X, 4 + hash(j, 442) * 6, i, 14 + hash(j, 341) * 22, 8 + hash(j, 60) * 12, .52 - hash(j, 603));
        }
      }
      c.restore();
      if (details && devant) for (let i = 0; i < 23; i++) {
        let j = i + id * 53,
          r = hash(j, 890),
          q = i < 16 ? t - debut - 2 - hash(j, 531) * 7 : t - fin + 15 - r * 9;
        let u = q / (9 + 11 * r);
        if (u <= 0 || u >= 1) continue;
        let X = (hash(j, 330) > .5 ? 1 : -1) * (3 + hash(j, 712) * 32 + u * (24 + 75 * hash(j, 36))),
          Y = -(24 + 86 * hash(j, 124)) * 4 * u * (1 - u) * (i < 16 ? 1 : .45);
        let sz = (3 + 14 * hash(j, 332)) * S * (1 - u * u * .6);
        decombres(x + X * S, y + Y * S, i, sz, sz * .8, u * 5 + j);
      }
    }
    function revenant(id) {
      const [x, y, S, sens, debut, retrait, longueur, inclinaison] = sepultures[id],
        fin = retrait + 27;
      if (t < debut - 2 || t > fin + 4) return;
      faille(x, y, S * .94, debut, fin, id, false);
      const p = t - debut,
        s = t - retrait;
      const approche = ease((p - 1) / 11),
        sortie = ease((p - 10) / 14),
        tirer = ease((p - 23) / 12);
      const retour = ease(s / 13) * .45 + ease((s - 11) / 13) * .55;
      const vie = win(t, debut + 12, debut + 27, retrait, retrait + 15);
      const k = [1.6, -.4, 2.4, 4.7, 1.3][id];
      const cherche = win(t, 158 + 4 * id, 170 + 4 * id, 181 + 4 * id, 197 + 3 * id);
      const ressaut = win(t, retrait - 14, retrait - 6, retrait - 4, retrait + 5);
      const agrippe = win(p, 4, 10, 14, 24) * .74 + win(s, -6, 5, 10, 20) * .69;
      const hauteur = cherche * [-14, 19, 14, -13, 9][id] + ressaut * [12, -14, -13, 10, 5][id] + mix(-138 + 103 * approche + (longueur + 48) * sortie - 13 * tirer, -145, retour) + vie * (sin(f * 1.6 + k) * 7 + sin(f * 2.7 + k) * 4);
      const bras = inclinaison + cherche * [.05, .17, -.09, .16, -.18][id] + vie * (.084 * sin(f * 1.4 + k) + .048 * cos(f * 1.91 - k)) + .035 * agrippe;
      if (hauteur > -131) {
        if (!modeleMort) modeleMort = sculpter(c);
        // La main est portée par le poignet, le poignet par les deux os de l'avant-bras.
        const repli = win(s, -3, 6, 12, 25);
        const secousse = sin(2.2 * f + k) * .62 + sin(3.1 * f + 2 * k) * .32;
        const defaut = [.18, -.16, .145, .06, .36][id];
        const angle = defaut + cherche * [.41, .2, -.12, .42, -.32][id] + vie * (.13 * sin(1.45 * f + k) + .085 * secousse) + .39 * agrippe;
        const yaw = [2.32, .10, .27, 2.88, -.10][id] + (id === 3 ? .117 : .17) * vie * sin(1.45 * f + k) + (id === 3 ? -.092 : .081) * cherche;
        const flexion = [-.09, .06, .02, -.1, -.28][id] + vie * .14 * sin(2 * f + k) + repli * .2;
        const pince = clip([.17, .31, .205, .26, .15][id] + .46 * agrippe + vie * (.095 + .16 * sin(1.77 * f + k)) + .26 * ressaut + .21 * retour);
        const sprite = modeleMort(id, {
          t,
          angle,
          yaw,
          flexion,
          pince,
          hauteur,
          bras,
          secousse
        });
        c.save();
        c.translate(x, y);
        c.scale(sens * S, S);
        c.beginPath();
        c.rect(-220, -340, 440, 341);
        c.clip();
        c.rotate(bras);
        c.translate(0, -hauteur);
        c.drawImage(sprite, -92, -150);
        c.restore();
      }
      faille(x, y, S * .94, debut, fin, id, true);
    }
    function cimetiere(plan) {
      if (t < 133 || t > 255) return;
      if (!soussol) soussol = matiere(c);
      for (let i = 0; i < sepultures.length; i++) if (sepultures[i][8] === plan) revenant(i);
    }
    function monte(id) {
      const [x, y, depart, arrivee, signe] = foyers[id],
        fin = 191 + id * 4;
      if (t < depart - 2 || t >= fin + 4) return;
      if (!viande) viande = lobules(c);
      faille(x, y, .85, depart, fin, 7 + id, false, true);
      const a = win(t, depart - 1, depart + 4, fin - 12, fin);
      const Z = add(breach, 13 + signe * 22, 40),
        h = y - Z[1],
        j = id * 7;
      const G = win(t, depart - 1, depart + 9, fin - 20, fin - 2);
      function chemin(u, lateral = 0, rayon = 0) {
        const T0 = clip(u),
          v = ease(T0),
          m = sin(PI * T0),
          z = sin(PI * T0) ** .68;
        const onde = sin(12 * T0 - 1.42 * f + j) * 21 + sin(21 * T0 - 2.36 * f + j) * 7;
        const coude = signe * ((id ? 31 : 48) * m - (id ? 41 : 46) * sin(2 * PI * T0));
        const dx = mix(x, Z[0], v) + coude + onde * z;
        return [dx + lateral * (.25 + .75 * z) + rayon * sin(11 * u - 2.4 * f + j) * z, y - u * h];
      }
      const paquets = [[depart, arrivee, .895, 0], [depart + 16, arrivee + 19, .71, 2]];
      const courbes = paquets.map(([debut, fin, poids, num]) => {
        let e = clip((t - debut) / (fin - debut)),
          u = .03 + (.75 * e + .25 * ease(e)) * .97;
        return [u, poids * win(t, debut - 1, debut + 4, fin - 3, fin + (num === 0 ? 10 : 4)), num];
      });
      const haut = clip(.035 + 1.04 * (t - depart) / (arrivee - depart)),
        bas = ease((t - depart - 18) / (arrivee - depart + 4));
      c.save();
      c.beginPath();
      c.rect(-350, 0, 1350, y + 1);
      c.clip();
      if (haut > bas) {
        let P = [],
          L = [];
        for (let i = 0; i <= 53; i++) {
          const u = mix(bas, haut, i / 53);
          let largeur = 5.1 + 2.1 * sin(u * 39 - 4 * f + j) + 1.65 * cos(u * 21 - 2 * f + j);
          for (let [v, w] of courbes) largeur += w * (14.3 * exp(-((u - v) ** 2) * 137) + 4 * exp(-((u - v + .104) ** 2) * 420));
          const pointe = clip((haut - u) * 17 + .1) * clip((u - bas) * 16 + .23);
          P.push(chemin(u));
          L.push(largeur * (bas === 0 && i < 5 ? .98 : pointe) * a);
        }
        sillon(P, L.map(l => l + 1.85 * a), '#13000d');
        sillon(P, L, '#670019', '#220817');
        const filets = details ? 5 : 3;
        for (let k = 0; k < filets; k++) {
          const seg = [],
            larg = [],
            idx = k + id * 8,
            biais = (hash(idx, 222) - .5) * 62;
          for (let i = 0; i <= 53; i++) {
            const v = i / 53,
              u = mix(bas, haut, v);
            const d = sin(v * PI) ** .78;
            const dx0 = k < 4 ? 0 : biais * d;
            const R = chemin(u, dx0, k >= 4 ? 19 : 0);
            const w = L[i] * (1 + .23 * sin(44 * u - f * 3.5));
            const X = R[0] + w * (k === 0 ? -.44 : k === 1 ? .37 : k === 2 ? -.15 : .1) + d * (sin(u * (13 + k) + k - 2 * f) * 4.6);
            seg.push([X, R[1]]);
            larg.push((k === 0 ? .37 * w : k < 4 ? .19 * w : 1.32 * a * d) * (1 + .39 * sin(43 * u - f * 6 + k)));
          }
          if (k > 3) sillon(seg, larg.map(w => w * 2), '#20030b');
          sillon(seg, larg, ['#ce0a25', '#880818', '#fd5040', '#4f0011', '#bd1021', '#670021', '#eb3328'][k], k === 0 || k === 4 ? '#ff9866' : null);
        }
        for (let [u, w, n] of courbes) {
          if (w < .01) continue;
          let X = chemin(u),
            A = chemin(u - .05),
            B = chemin(u + .05);
          if (u > .84) {
            let joint = ease((u - .84) / .16);
            X = add(X, -7 * joint * signe, -6 * joint);
            lueur(X, 54, '#fc2c40', joint * .53 * w);
          }
          const theta = atan2(B[0] - A[0], A[1] - B[1]);
          c.save();
          c.translate(...X);
          c.rotate(theta * .69 + .21 * sin(f * 2 + n));
          c.scale(w * (1 + .058 * pulse), w * (1 - .073 * pulse));
          c.drawImage(viande, 96 * ((n + j) % 4), 0, 96, 116, -48, -58, 96, 116);
          if (n === 0) c.drawImage(viande, 96 * ((n + j + 1) % 4), 0, 96, 116, -11, 27, 34, 41);
          c.restore();
        }
      }
      if (details && G > 0) {
        for (let i = 0; i < 23; i++) {
          const p = (t - depart - 21 * hash(i, 8 + j)) / (18 + 10 * hash(i, 91)),
            w = sin(PI * p);
          if (p <= 0 || p >= 1) continue;
          const X = chemin(p, (hash(i, 309) - .5) * 143, 17);
          const r = (.9 + 5.5 * hash(i, 617)) * w ** .4;
          oval(...X, r * .76, r * 1.35, '#390418', sin(i + f));
          oval(X[0] - .6, X[1] - 1, r * .48, r * .92, '#de2131', sin(i + f));
          if (r > 3) oval(X[0] - r * .29, X[1] - r * .91, r * .26, r * .23, '#ffd99c');
        }
      }
      c.restore();
      if (t < depart + 28) {
        c.save();
        c.translate(x, y);
        let k = win(t, depart - 1, depart + 7, depart + 19, depart + 28);
        c.scale(.84 * k, .39 * k);
        if (k > 0) c.drawImage(viande, 96 * id, 0, 96, 116, -48, -61, 96, 116);
        c.restore();
      }
      faille(x, y, .85, depart, fin, 7 + id, true, true);
    }
    function offrande() {
      if (t >= 135 && t < 199) {
        monte(0);
        monte(1);
      }
    }
    // Vapeur résiduelle en suspension. Une seule émission après le contrecoup.
    // Chaque fil est reconstruit d'après son âge, même en lecture image par image.
    function expiration() {
      if (t <= 248 || t >= 279) return;
      const dt = t - 248;
      const lever = win(t, 248, 255, 267, 279);
      function source(p, j) {
        if (j === 0) return rot(p.n, 37, -9, p.skull);
        if (j === 1) return rot(p.n, 47, -11, p.skull);
        return rot(p.n, 30 - .15 * p.jaw, 30 + .18 * p.jaw, p.skull);
      }
      for (const id of [1, 2, 0]) {
        const bouche = id === 2,
          loin = id === 1;
        const graine = id * 2.7 + .9,
          delai = loin ? 1 : bouche ? 2 : 0;
        const A = source(b, id);
        const debit = (bouche ? .79 : loin ? .48 : 1) * lever;
        const rayon = bouche ? 4.28 : loin ? 2.6 : 3.56;
        const nb = 58;
        const points = [];
        for (let j = 0; j <= nb; j++) {
          const u = j / nb,
            age = u * (bouche ? 14 : 17),
            k = t - age - delai;
          let F = win(k, 248, 253, 261, 268);
          const old = frames[floor(k + delai)],
            z = source(old, id),
            z1 = source(frames[floor(k + delai) + 1], id);
          const P = blend(A, blend(z, z1, k - floor(k)), ease(u * 2));
          const a = age * .78 + graine - dt * .24,
            sec = age * .47 - dt * .11 + graine;
          const w = sin(a) * .64 + sin(1.43 * a - .21 * dt + .8) * .26 + .2 * cos(3 * sec);
          const drift = ease(u * 3.1),
            fuse = ease(u * 4);
          let dx, dy;
          if (bouche) {
            // La volute quitte le bord des dents et remonte près de la joue.
            dx = 53 * (1 - exp(-u * 5.7)) + u * 9 + drift * (8 * w + 5 * sin(2 * sec));
            dy = 3 * (1 - exp(-u * 13)) - 101 * u ** 1.42 + 4 * fuse * cos(a + .74);
          } else {
            dx = (loin ? 37 : 23) * (1 - exp(-u * 9)) + u * (loin ? 5 : -22) + drift * (9 * w + 6 * sin(1.6 * sec));
            dy = -u * (loin ? 103 : 134) + fuse * (6 * cos(a + .7) + 3 * sin(2 * sec));
          }
          const width = rayon * (.62 + u * 1.9) * (.98 + .21 * cos(1.16 * a) + .14 * sin(2 * sec) + .13 * sin(1.8 * k + u * 5));
          let vis = debit * F * (1 - ease((u - .38) / .62)) * (.96 - .19 * u);
          let X = P[0] + dx,
            Y = P[1] + dy;
          points.push({
            X,
            Y,
            width,
            vis,
            u,
            a,
            w,
            sec,
            F
          });
        }
        c.save();
        const base = c.globalAlpha;
        for (let j = 0; j <= nb; j++) {
          let {
            X,
            Y,
            width: r,
            vis,
            u,
            a,
            w,
            sec,
            F
          } = points[j];
          if (vis < .003) continue;
          const rho = (.44 + .56 * ease(4 * u)) * (.78 + .22 * sin(a * .86));
          c.globalAlpha = base * vis * .072;
          oval(X, Y, 1.97 * r, 2.4 * r, '#1c1028', w * .45);
          c.globalAlpha = base * vis * .13;
          oval(X, Y, r * .96, r * 1.33, '#04020b', w * .45);
          if (details && u > .08) {
            for (let d of [1, -1]) {
              let twist = a * .91 + sec + d * 2.2,
                rr = r * (1.62 + .49 * sin(twist * 1.3));
              const xx = X + cos(twist) * rr,
                yy = Y + sin(twist) * rr;
              c.globalAlpha = base * vis * rho * .057;
              oval(xx, yy, r * 1.29, r * .82, '#150922', twist + 1.57);
              const vol = twist * 1.6 + dt * .11;
              const amp = r * (1.23 + .46 * sin(vol * 2.2));
              c.globalAlpha = base * vis * rho * .12;
              oval(xx + cos(vol) * amp, yy + sin(vol) * amp, r * .49, r * .82, '#0e0616', vol);
            }
          }
        }
        // Les fils de suie se détachent en remontant puis s'évanouissent.
        for (let d = 0; d < (details ? 3 : 1); d++) {
          const liaison = [],
            W = [];
          for (let j = 0; j <= nb; j++) {
            let {
              X,
              Y,
              width: r,
              vis,
              u,
              a,
              w,
              sec,
              F
            } = points[j];
            const phi = a * .65 + sec * .60 + d * 2.35;
            let e = d === 0 ? .34 : 1.55 + .45 * sin(1.31 * phi + .45);
            let x = X + rayon * (.7 + u * 1.67) * e * cos(phi),
              y = Y + .73 * rayon * (.7 + u * 1.67) * e * sin(phi);
            liaison.push([x, y]);
            W.push(vis * sqrt(F) * (.68 + .32 * cos(phi * .82)) * (d === 0 ? 1.58 : .98));
          }
          const k = liaison.findIndex((p, i) => W[i] > .014);
          if (k < 0) continue;
          let m = nb;
          while (m > k && W[m] < .014) m--;
          if (m - k < 2) continue;
          c.globalAlpha = base * debit * (d === 0 ? .64 : d === 1 ? .48 : .35);
          sillon(liaison.slice(k, m + 1), W.slice(k, m + 1), d === 2 ? '#bb7aff' : '#06010a');
        }
        if (details && !loin) {
          for (let n = 0; n < 3; n++) {
            let u = (dt - 4.1 * n - 4 - delai) / 16;
            if (u < 0 || u >= 1) continue;
            let p = points[floor(nb * u)],
              q = (n + 1) * 1.7 + .34 * dt;
            const x = p.X + cos(q) * p.width * 2.1,
              y = p.Y + sin(q) * p.width * 1.2;
            c.globalAlpha = base * debit * sin(u * PI) * .74;
            oval(x, y, .94, 1.45, n === 1 ? '#d09cfb' : '#100818', .63 * sin(q));
          }
        }
        c.restore();
      }
    }
    energie(true);
    cimetiere(0);
    posterieur();
    baton();
    brasD();
    if (brasEnRetrait) gauche();
    squelette();
    if (brasEnRetrait && pivot < .6) {
      c.save();
      c.globalAlpha *= ease((.6 - pivot) / .24);
      deltoideGauche();
      c.restore();
    }
    tete();
    offrande();
    greffe();
    if (!brasEnRetrait) gauche();
    energie(false);
    expiration();
    cimetiere(1);
    c.restore();
  }
  return (ctx, frame, special) => draw(ctx, 0, 0, (special ? frame + 50 : frame) * 40,
    900, true, special ? 'boucle' : 'veille');
}
