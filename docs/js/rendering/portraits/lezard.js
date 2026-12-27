// The Dark Pit · Le Lézard louzeux
const rects = {
  "torse": [3, 3, 266, 326, 154, 90],
  "cou": [275, 3, 194, 188, 327, 60],
  "ombre_cou": [475, 3, 194, 188, 327, 60],
  "hanche": [675, 3, 120, 166, 147, 309],
  "ombre_hanche": [801, 3, 120, 166, 147, 309],
  "cotes": [3, 335, 130, 165, 223, 161],
  "ombre_cotes": [139, 335, 130, 165, 223, 161],
  "tete": [275, 335, 305, 157, 355, 0],
  "queue": [3, 506, 533, 143, 45, 407],
  "bras": [542, 506, 89, 129, 316, 171],
  "ombre_bras": [637, 506, 89, 129, 316, 171],
  "tibia": [732, 506, 118, 116, 246, 346],
  "ombre_tibia": [856, 506, 118, 116, 246, 346],
  "cuisse": [3, 655, 170, 104, 196, 321],
  "ombre_cuisse": [179, 655, 170, 104, 196, 321],
  "machoire": [355, 655, 206, 95, 437, 106],
  "nuque": [567, 655, 147, 84, 305, 49],
  "fanons": [720, 655, 151, 76, 465, 156],
  "petit": [877, 655, 44, 76, 440, 342],
  "ombre_petit": [927, 655, 44, 76, 440, 342],
  "avant": [3, 765, 121, 71, 317, 273],
  "ombre_avant": [130, 765, 121, 71, 317, 273],
  "pied": [257, 765, 172, 69, 240, 430],
  "ombre_pied": [435, 765, 172, 69, 240, 430],
  "main": [613, 765, 71, 68, 394, 304],
  "ombre_main": [690, 765, 71, 68, 394, 304],
  "index": [767, 765, 31, 65, 407, 341],
  "ombre_index": [804, 765, 31, 65, 407, 341],
  "majeur2": [841, 765, 29, 61, 446, 393],
  "ombre_majeur2": [876, 765, 29, 61, 446, 393],
  "majeur": [911, 765, 48, 59, 425, 346],
  "ombre_majeur": [965, 765, 48, 59, 425, 346],
  "epaule": [3, 842, 62, 58, 345, 168],
  "ombre_epaule": [71, 842, 62, 58, 345, 168],
  "genou": [139, 842, 53, 52, 317, 325],
  "ombre_genou": [198, 842, 53, 52, 317, 325],
  "index2": [257, 842, 37, 44, 402, 390],
  "ombre_index2": [300, 842, 37, 44, 402, 390]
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
  boucle: [0, 550],
  reptation: [0, 150],
  lever: [150, 50],
  veille: [200, 100],
  retour: [300, 50]
};
const blend = (a, z, t) => [mix(a[0], z[0], t), mix(a[1], z[1], t)];
const ang = (a, b) => atan2(b[1] - a[1], b[0] - a[0]) / D;
const mag = (a, b) => hypot(a[0] - b[0], a[1] - b[1]);
function coude(a, z, l, m) {
  const d = mag(a, z),
    r = atan2(z[1] - a[1], z[0] - a[0]);
  const h = max(0, min(d, (d * d + l * l - m * m) / (2 * d))),
    v = sqrt(max(0, l * l - h * h));
  return [a[0] + h * cos(r) - v * sin(r), a[1] + h * sin(r) + v * cos(r)];
}
function attitude(frame) {
  const t = mod(frame, 350),
    S = (...p) => interp(t, p),
    u = min(t, 150),
    q = mod(u, 50),
    f = T * q / 50,
    w = sin(f),
    s = sin(2 * f),
    c = cos(f),
    d = cos(2 * f);
  const grip = win(t, 153, 178, 327, 349),
    up = win(t, 160, 197, 304, 339),
    watch = win(t, 189, 200, 300, 314);
  const z = T * (t - 200) / 100,
    breath = sin(2 * z) * watch;
  const lower = S(0, 0, 13, .4, 26, 0, 42, .33, 54, .05, 60, .37, 75, .22, 87, 1, 93, .86, 104, .09, 114, .25, 127, .56, 139, .03, 150, 0, 158, .76, 163, 1.08, 171, .32, 182, 0, 300, 0, 316, .08, 329, .82, 335, 1, 344, .25, 350, 0);
  const rush = S(0, 0, 18, .2, 26, -.1, 45, .4, 52, -.1, 63, .7, 87, .09, 94, -.25, 99, -.42, 115, .3, 130, .48, 138, -.3, 150, 0, 164, .36, 176, -.48, 181, -.96, 195, .21, 200, 0, 208, .07, 211, .86, 217, .76, 221, .71, 224, -.22, 230, .12, 245, .13, 251, -.4, 258, .37, 267, -.51, 275, -.51, 279, 1, 283, .75, 288, .13, 300, 0, 315, .55, 328, .8, 343, -.12, 350, 0);
  const pitch = S(0, 0, 17, -4, 34, 3, 44, 0, 54, -7, 68, 1, 78, 2, 88, 7, 92, 5, 97, -13, 102, -9, 109, -10, 111, -2, 121, 4, 137, -10, 145, -6, 150, 0, 165, 5, 176, -8, 184, -9, 197, .5, 200, 0, 208, .5, 212, 7, 221, 6, 224, -6, 243, -4, 253, -13, 263, -4, 269, -9, 274, -10, 279, 11, 285, 7, 289, 6, 293, -1, 300, 0, 309, 3, 317, -4, 326, 0, 335, 6, 350, 0);
  const H = [211 + 28 * grip + 6 * w - 3 * s + watch * 2 * sin(z), 364 + 40 * grip + 4 * s + 3 * (1 - d) + 25 * lower + breath * 1.6 - 13 * win(t, 165, 177, 181, 194)];
  const hip = drive(t);
  H[0] += hip.x;
  H[1] += hip.y;
  const twist = interp(t, [0, 0, 10, 1, 50, 0, 75, 1, 103, 0, 125, -1, 150, 0, 160, 0, 181, -3.3, 194, 1, 200, 0, 207, .15, 217, 2.1, 228, -1.7, 242, 1.5, 253, -2, 267, -3, 274, -2, 280, 3.8, 291, -.4, 300, 0, 321, .8, 350, 0]);
  const a = 49 * (1 - up) + twist + 5.5 * lower + 1.6 * s + 1.35 * w - 1.6 * breath + 3.8 * hip.thrust - 2.1 * hip.load;
  const sc = 1 - .075 * hip.thrust - .024 * hip.load - .02 * w + .018 * breath + .012 * win(t, 169, 179, 187, 198);
  const B = rot(H, 140 * sc, -210 * sc, a);
  const front = rot(B, 88 + 14 * rush - 13 * hip.thrust, -83 + 5 * lower + 3 * s - 4 * breath, 38 * (1 - up) + 6 * lower - 3 * w + twist * .7);
  const tilt = 3 * (1 - up) + pitch + 1.9 * s - 1.8 * breath + 6 * hip.thrust - 3 * hip.load;
  const jaw = S(0, 1.6, 15, 2, 19, 4, 24, 1, 32, 1, 42, 3, 53, 1, 68, 3, 88, .3, 94, 6, 99, 12, 105, 12, 109, 9, 113, 1, 124, 3, 142, 1, 150, 1.6, 159, 1, 169, 0, 182, 7, 190, 2, 200, 0, 220, 0, 224, 1, 240, 1, 245, 0, 252, 11, 259, 14, 267, 19, 274, 20, 278, 1, 281, 4, 284, 0, 300, 0, 309, 1, 316, 5, 331, 1, 341, 3, 350, 1.6);
  const b = {
    hip,
    t,
    q,
    f,
    w,
    s,
    H,
    B,
    a,
    sc,
    front,
    tilt,
    up,
    grip,
    rush,
    lower,
    breath,
    jaw,
    watch,
    advance: 4 * u
  };
  b.feet = [pied(b, 0), pied(b, 1)];
  b.arms = [bras(b, 0), bras(b, 1)];
  b.langue = S(0, 0, 92, 0, 95, 40, 98, 109, 99, 151, 102, 234, 104, 219, 105, 182, 107, 208, 109, 126, 111, 52, 113, 0, 246, 0, 250, 42, 253, 86, 255, 124, 259, 251, 261, 274, 265, 195, 269, 282, 271, 256, 274, 133, 276, 66, 278, 0, 350, 0);
  b.museau = rot(front, 177, 32, tilt);
  b.bave = rot(rot(front, 1, 1, tilt), 103, 69, tilt + jaw);
  return b;
}
// Second geste : l'animal prend appui sur ses pieds et la base de sa queue.
// Le bassin monte avant le sternum. Le regard se déplace par brèves saccades.
function sentinelle(frame) {
  const b = attitude(frame);
  const t = b.t;
  if (t <= 182 || t >= 320) return b;
  // queue.bin commence par les 350 poses du repos et du premier geste.
  // Le guet ajoute 70 poses, dont une seule pour tout l'appui (219 à 286).
  b.tailFrame = 350 + (min(t, 219) - 183) + max(0, t - 286);
  const key = (...pts) => interp(t, pts);
  const stance = win(t, 182, 199, 300, 320);
  const high = win(t, 191, 212, 286, 311);
  const brace = win(t, 183, 192, 193, 201);
  const lift = high + .044 * win(t, 204, 211, 211, 219) - .035 * win(t, 301, 309, 310, 318);
  const inhale = sin(T * (t - 216) / 47);
  const focus = key(182,0, 214,0, 219,.84, 224,.73, 235,.74, 241,-.81, 245,-.68, 261,-.68, 265,.14, 271,.05, 283,.18, 296,0, 320,0);
  const look = key(182,0, 193,6, 201,-4, 212,-16, 215,-12, 222,-11, 235,-10, 241,10, 244,6, 252,5, 257,2, 261,3, 266,-22, 270,-16, 275,-17, 278,-21, 281,-17, 284,-12, 290,1, 299,8, 320,0);
  const rib = key(182,0, 192,5, 202,-12, 212,-32, 217,-29, 234,-28, 243,-32, 255,-31, 267,-27, 278,-28, 286,-27, 297,-18, 310,3, 320,0);
  b.guard = high;
  b.fold = win(t, 186, 208, 291, 314);
  b.H = [mix(b.H[0], 239, stance) + 18 * lift - 6 * brace,
         mix(b.H[1], 404, stance) + 12 * brace - 166 * lift];
  b.a = mix(b.a, rib + .64 * inhale, stance);
  b.sc = mix(b.sc, 1 + .014 * inhale - .018 * brace, stance);
  b.breath = mix(b.breath, inhale, stance);
  // Le museau mène le regard. Les épaules et le cou suivent avec un léger retard.
  const alert = win(t, 222, 230, 268, 276);
  const pivot = win(t, 226, 240, 258, 272);
  const chest = win(t, 229, 244, 257, 272);
  const turn = win(t, 226, 242, 258, 274);
  const glance = key(222,0, 226,-5, 230,0, 235,-4, 240,-15, 243,-10,
    247,-10, 251,-2, 255,-4, 258,-4, 261,-8, 267,0, 272,-6, 276,0);
  b.a -= 5.2 * chest;
  b.facing = cos(PI * pivot);

  const oldB = b.B;
  b.B = rot(b.H, 140 * b.sc, -210 * b.sc, b.a);
  const neck = rot(b.B, 88 + 8 * focus, -83 - 2 * inhale, -24 * high + 11 * focus + .32 * look);
  b.front = blend(add(b.B, b.front[0] - oldB[0], b.front[1] - oldB[1]), neck, stance);
  b.tilt = mix(b.tilt, look - 2 + 1.4 * inhale, stance);
  b.rush = mix(b.rush, focus, stance);
  b.jaw = mix(b.jaw, 1.6 + 1.1 * inhale + 3.2 * win(t, 239, 244, 246, 250) + 2.8 * win(t, 260, 266, 267, 270), stance);
  if (alert) {
    const reach = 1 - abs(b.facing);
    const rear = add(b.B, -53 + 4 * inhale, -100 + 4 * inhale + .38 * glance);
    b.front = blend(b.front, rear, turn);
    b.front[1] += 13 * reach + 6 * win(t, 227, 232, 234, 238);
    b.tilt = mix(b.tilt, -9 + glance + .8 * inhale, alert);
    b.jaw = mix(b.jaw, .9 + .55 * inhale + 2.8 * win(t, 249, 252, 253, 256), alert);
  }
  b.langue = 0;
  b.feet = [0,1].map(k => {
    const leg = pied(b, k);
    const { A, C } = leg;
    const distance = mag(A, C);
    const thigh = k ? 113 : 118.5, shin = k ? 116 : 123;
    const along = (distance * distance + thigh * thigh - shin * shin) / (2 * distance);
    const out = sqrt(max(0, thigh * thigh - along * along));
    const dx = (C[0] - A[0]) / distance, dy = (C[1] - A[1]) / distance;
    leg.B = blend(leg.B, [A[0] + along * dx + out * dy, A[1] + along * dy - out * dx], ease(high * 1.85));
    return leg;
  });
  b.arms = [0,1].map(k => {
    const arm = bras(b, k);
    arm.A = add(arm.A, (k ? 3 : -5) * chest, (k ? 7 : -6) * chest);
    const fold = win(t, 187 - 3*k, 211 - 3*k, 288 + 3*k, 311 + 3*k);
    const twitch = 5 * win(t, 237+k, 242+k, 243+k, 250+k) + 3 * win(t, 264, 267, 271, 275);
    const palm = add(arm.A, 61 + 17 * k + 5 * focus - 9 * chest, 66 - k * 17 + 3 * inhale - twitch + 6 * chest);
    arm.C = blend(arm.C, palm, fold);
    arm.E = blend(arm.E, coude(arm.A, palm, k ? 96 : 99, k ? 80 : 85), fold);
    arm.angle = mix(arm.angle, -29 - 9 * k + 3 * inhale, fold);
    return arm;
  });
  return b;
}

function pas(b, phase) {
  let q = mod(b.q + phase, 50),
    v = clip((q - 31) / 19);
  const swing = sin(PI * v) ** 2,
    dx = 4 * (15.5 - q) + 200 * ease(v);
  return {
    dx,
    v,
    q,
    swing
  };
}
function pied(b, k) {
  const {
    t,
    grip,
    up,
    H,
    a
  } = b;
  const {
    dx,
    v,
    swing
  } = pas(b, k ? 4 : 29);
  const f = win(t, k ? 155 : 150, k ? 165 : 163, k ? 322 : 331, k ? 337 : 349);
  const h = f === 0 || f === 1 ? 0 : sin(PI * f) ** 2;
  const lift = 32 * swing + 33 * h;
  const yaw = b.hip.swing;
  const A = add(H, k ? 49 - 15 * yaw : 10 * yaw, k ? -18 - 6 * yaw : 7 * yaw);
  const C = [mix(178 + k * 49 + dx, 267 + 61 * k, f), 445 - 15 * k - lift];
  const K = add(A, 56 + .53 * (C[0] - A[0]), -55 - .30 * lift + 7 * (k ? 1 : -1) * b.w);
  const K2 = add(A, 105 + k * 10, -55 + 46 * k);
  const B = blend(K, K2, f);
  // Déplacement du genou sur un pied en appui.
  B[0] += f * (.67 * (239 - H[0]) + (k ? -13 : 3) * yaw - .22 * (404 - H[1]));
  B[1] += f * (.53 * (404 - H[1]) + (k ? -13 : 6) * yaw);
  const theta = (1 - f) * swing * 23 * cos(PI * v) + h * 14 * cos(PI * f);
  return {
    A,
    B,
    C,
    lift,
    theta
  };
}
function bras(b, k) {
  const {
    t,
    up,
    B,
    rush,
    breath,
    grip
  } = b;
  const {
    dx,
    v,
    swing
  } = pas(b, k ? 27 : 2);
  const carry = win(t, k ? 166 : 170, k ? 187 : 192, k ? 305 : 311, k ? 327 : 332);
  const h = sin(PI * carry);
  const A = add(B, k ? 46 : 0, k ? 10 * up - 18 * (1 - up) : 0);
  const lift = swing * 36 * (1 - .38 * b.lower);
  const plant = [497 + dx + 48 * k, 450 - 18 * k - lift];
  const pose = add(A, (k ? 75 : 38) + 7 * breath + 6 * rush, 126 - 3 * k + 6 * b.breath + 4 * sin(T * (t - 200) / 50) * b.watch);
  let C = blend(plant, pose, carry);
  C[0] += h * (k ? 9 : 28) - b.hip.thrust * h * 20;
  C[1] -= h * (18 + 22 * b.hip.thrust);
  const elbow = coude(A, C, k ? 101 : 99, k ? 77 : 85);
  const V = add(A, k ? 6 : -38, 91 + 6 * k + breath * 2);
  const folded = add(A, -51 + (C[0] - A[0]) * .37, min(85, C[1] - A[1] - 10));
  const E = blend(blend(folded, elbow, ease((mag(A, C) - 55) / 85)), V, carry ** 3);
  E[1] = min(E[1], 449 - 18 * k, C[1] + 4);
  E[0] = min(E[0], A[0] - 23 + (k ? 30 : -9) * carry, C[0] - 18);
  const dl = mag(E, C);
  const relache = win(t, 169, 176, 191, 198);
  if (dl > (k ? 86 : 94) && relache > 0) {
    C = blend(C, blend(E, C, (k ? 86 : 94) / dl), relache);
  }
  const angle = mix(-42 + 12 * swing * cos(PI * v), k ? -7 : 0, carry) + 11 * h + carry * (3.3 * breath + 5 * rush);
  const fingers = clip(carry * 1.19) + .7 * swing;
  const claw = rot(C, 22, 35, angle);
  return {
    A,
    E,
    C,
    angle,
    claw,
    carry,
    fingers,
    lift
  };
}
const rotationBassin = t => interp(t, [150, 0, 156, 0, 164, -.62, 165, -.59, 171, 1, 173, .91, 180, -.22, 188, .07, 199, 0, 302, 0, 309, .26, 316, -.42, 326, .16, 342, 0]);
// Les deux pieds prennent le poids avant l'extension. Le bassin amorce
// la rotation, puis freine quand le thorax revient à la verticale.
function drive(t) {
  const k = (...v) => interp(t, v);
  const load = win(t, 153, 163, 165, 171);
  const thrust = win(t, 165, 172, 172, 181);
  const swing = rotationBassin(t);
  const x = k(150, 0, 156, 0, 164, -20, 166, -17, 172, 36, 174, 31, 182, -10, 188, 4, 199, 0, 302, 0, 309, 9, 316, -13, 325, 6, 340, 0);
  const y = k(150, 0, 155, 0, 165, 10, 166, 6, 172, -44, 174, -39, 181, 4, 187, -5, 199, 0, 301, 0, 308, 3, 316, -12, 325, 4, 341, 0);
  const roll = k(150, 0, 155, 0, 164, -13, 166, -10, 171, 23, 173, 20, 180, -5, 188, 2, 199, 0, 302, 0, 311, 5, 316, -10, 328, 4, 341, 0);
  return {
    load,
    thrust,
    swing,
    x,
    y,
    roll
  };
}
// Dans le repère du bassin, la rotation se propage avec retard.
// Les coordonnées monde sont intégrées sur 136 segments de longueur imposée.
// Le bassin se hisse au-dessus d'un appui fixe. La racine sort vers
// l'arrière, s'aligne sous la croupe puis se recourbe au contact du sol.
// On répartit les articulations selon la longueur parcourue sur la courbe
// pour conserver la position des écailles pendant le transfert de poids.
function queueEnAppui(b, n, length) {
  const x0 = b.H[0] - 7, y0 = b.H[1] + 6;
  const heel = 120, floorY = 444;
  const gap = x0 - heel, height = floorY - y0;
  const erect = ease(height / 180);
  const x1 = x0 - gap * (.36 + .59 * erect);
  const x2 = heel + gap * (.36 + .51 * erect);
  const y1 = y0 + height * .085, y2 = floorY - height * .022;
  const steps = 64;
  const path = new Float64Array((steps + 1) * 3);
  let lengthToFloor = 0, prevX = x0, prevY = y0;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps, s = 1 - t;
    const px = s*s*s*x0 + 3*s*t*(s*x1 + t*x2) + t*t*t*heel;
    const py = s*s*s*y0 + 3*s*t*(s*y1 + t*y2) + t*t*t*floorY;
    lengthToFloor += hypot(px - prevX, py - prevY);
    path[3*i] = lengthToFloor;
    path[3*i+1] = prevX = px;
    path[3*i+2] = prevY = py;
  }

  const step = length / n, rest = length - lengthToFloor;
  const chain = [];
  let x = heel, z = 0, k = 3;
  for (let i = 0; i <= n; i++) {
    const distance = i * step, excess = distance - lengthToFloor;
    if (excess <= 0) {
      while (k < steps * 3 && path[k] < distance) k += 3;
      const f = (distance - path[k-3]) / (path[k] - path[k-3]);
      const px = mix(path[k-2],path[k+1],f);
      const py = mix(path[k-1],path[k+2],f);
      const u = distance / lengthToFloor;
      // La racine s’arrondit derrière la hanche et s’amincit au contact du sol.
      const muscle = interp(u, [0,44,.075,59,.16,72,.25,69,.43,60,.62,54,.78,51,.88,46,.96,38,1,34]);
      const radius = min(muscle, 478 - py);
      chain.push([px,py,radius,0]);
    } else {
      // La longueur libre de la queue s'enroule au sol devant les pieds.
      const u = excess / rest;
      const radius = interp(excess, [0,34,41,26,97,16,178,12.5,300,10.8,400,9.3,630,7])
        * (1 - .94 * ease((u - .77) / .23));
      const d = min(excess,step);
      const yaw = PI * ease((excess - d * .5 - (rest - 255) * .5) / 210 + .5)
        - .045 * ease((u - .32) / .24) + .38 * ease((u - .73) / .27);
      const y = 478 - radius - 7 * ease((u - .81) / .19);
      const previous = chain[i-1];
      const dy = y - (previous[1] - .466 * previous[3]);
      const advance = sqrt(max(0,d*d - dy*dy));
      x -= cos(yaw) * advance;
      z += sin(yaw) * advance;
      chain.push([x,y + .466 * z,radius,z]);
    }
  }
  return chain;
}

function caudales(b) {
  const {
      t,
      H,
      f,
      lower,
      watch,
      up,
      hip
    } = b,
    z = T * (t - 200) / 100;
  const rise = t >= 150 && t < 200;
  const stage = rise ? ease((t - 166) / 29) : win(t, 156, 200, 301, 346);
  const roll = sin(PI * stage),
    a = 1 - stage;
  const sg = t < 300 ? 1 : -1;
  const N = 136,
    L = 752,
    step = L / N;
  const brace = b.guard === undefined ? 0 : win(t, 182, 191, 311, 320);
  if (brace === 1) return {stage, chain:queueEnAppui(b, N, L)};
  const phase = f + .15 * sin(2 * f) + .41 * sg * roll;
  const middle = 205 + 653 * a - 28 * roll,
    span = 246 + (227 - 38 * sg) * roll + 35 * a;
  let X = H[0] - 7,
    Z = 0;
  function profil(d) {
    const r = interp(d, [0, 51, 60, 40, 120, 29, 185, 23.3, 247, 18.75, 340, 15, 420, 13.3, 540, 11.8, 645, 8.5, 699, 6.8, 735, 4.0, 747, 2.1, 752, .45]) * (1 + (.105 * hip.load + .064 * hip.thrust) * (1 - ease((d - 45) / 145)));
    const h = mix(H[1] + 6, 477 - .79 * r, 1 - (1 - clip(d / (174 + 32 * a))) ** 2.05);
    const lift = stage ** 4 * (34 * (max(0, d - 562) / 190) ** 2) + sg * 18 * roll * ease((d - 540) / 212) * sin(2.2 * PI * stage + .82);
    return [h - lift, r];
  }
  let [y0, r0] = profil(0);
  const chain = [[X, y0, r0, 0]];
  for (let j = 1; j <= N; j++) {
    const d = (j - .5) * step,
      u = d / L,
      [h, r] = profil(j * step);
    const bend = ease((d - middle) / span + .5);
    const trail = .344 * sin(phase - 9 * u - .45) + .083 * sin(phase * 2 - 12 * u + .14);
    const path = -(.246 - .043 * sg) * roll * sin(PI * clip(d / (middle - 24))) + .174 * roll * sin(1.7 * PI * clip(d / middle) + .11);
    const sweep = PI * bend;
    const curl = .51 * max(0, (d - 450) / 302) ** 2 - .066 * ease((d - 233) / 142);
    const flick = watch * (.124 * (sin(2 * z - 6 * u - 2.1) - sin(-6 * u - 2.1)) * ease((d - 389) / 355));
    let yaw = sweep + trail * (1 - ease((stage - .01) / .62)) * (1 - bend) + path + (curl + flick) * stage ** 6 + (.217 * roll + .105 * sg * roll) * ease((d - middle) / 235);
    let Y = h;
    if (rise) {
      const delay = 8.6 * u + .8 * u * u;
      const driveT = t - delay;
      const torque = rotationBassin(driveT);
      const tau = clip((driveT - 165) / (17.1 + u * 6.9));
      const q = .25 * ease(tau) + .75 * tau;
      const neutral = (.344 * sin(-9 * u - .45) + .083 * sin(-12 * u + .14)) * (1 - ease((d - 858) / 281 + .5)) + PI * ease((d - 858) / 281 + .5);
      const rest = PI * ease((d - 205) / 246 + .5) + curl + flick;
      yaw = mix(neutral, rest, q) + torque * (.87 - .67 * u) * (1 - ease((d - 80) / 460)) + .235 * sin(PI * q) * u + .46 * max(0, -torque) * ease(d / 86) * (1 - ease((d - 220) / 140));
      yaw -= .50 * hip.swing * win(t, 154, 163, 167, 176) * sin(PI * clip((d - 84) / 365));
      const tilt = .336 * win(t, 166, 174, 184, 194);
      const whip = win(driveT, 165, 172, 172, 183);
      const lev = 65 * whip * ease(d / 115) * (1 - ease((d - 150) / 538));
      const target = h - lev;
      const dy = target - tilt * Z - y0,
        k = tilt * sin(yaw);
      const dx = (k * dy + sqrt(max(0, (k * k + 1) * step ** 2 - dy * dy))) / (k * k + 1);
      Y = target - tilt * (Z + dx * sin(yaw));
    }
    const dy = max(-step * .995, min(step * .995, Y - y0));
    let arc = sqrt(max(0, step * step - dy * dy));
    X -= cos(yaw) * arc;
    Z += sin(yaw) * arc;
    y0 += dy;
    chain.push([X, y0 + .466 * Z, r, Z]);
  }
  if (brace) {
    const support = queueEnAppui(b, N, L);
    for (let i = 0; i <= N; i++) {
      for (let j = 0; j < 4; j++) chain[i][j] = mix(chain[i][j], support[i][j], brace);
    }
  }
  return {
    stage,
    chain
  };
}
// Chaque bande de queue.bin code une couleur sur 5 bits et une longueur
// sur 3 bits, prolongée d'un octet pour les séries de 8 pixels ou plus.
function restoreTail(pixels, pitch, w, h, palette, runs) {
  let n = 0;
  for (let y = 0; y < h; y++) {
    let pos = y * pitch;
    const end = pos + w;
    while (pos < end) {
      const run = runs[n++], code = run & 31;
      const count = run < 224 ? 1 + (run >> 5) : 8 + runs[n++];
      if (code) {
        const color = palette[code];
        for (let j = 0; j < count; j++) pixels[pos + j] = color;
      }
      pos += count;
    }
  }
}

function creerCaudale(atlas) {
  const shades = ['#040108', '#06020a', '#090210', '#100321', '#1a0527', '#240832', '#310d40', '#3b1145', '#43164b', '#4a1f53', '#532752', '#613358', '#693d60', '#754963', '#825671', '#926777', '#a47a88', '#b7868e', '#c8959c', '#deabb1', '#f5d1b3'];
  const colors = shades.map(s => {
    let v = parseInt(s.slice(1), 16);
    return (0xff000000 | (v & 255) << 16 | v & 65280 | v >> 16) >>> 0;
  });
  const palette = new Uint32Array([0, ...colors]);
  const offsets = new DataView(atlas.buffer, atlas.byteOffset);
  let pic, g, data, pixels, canvasWidth, canvasHeight;
  const scale = .824;
  const spines = [];
  for (let n = 0, c = 0; c < 15; c++) {
    if (c > 2) spines.push([n + 2, (17 - .77 * c) * (.7 + .59 * hash(c, 14))]);
    n += round((9 + 10 * exp(-n / 199)) * (.84 + .34 * hash(c, 1)));
  }
  return function paint(ctx, b, P) {
    let left = Infinity,
      top = Infinity,
      right = -Infinity,
      bottom = -Infinity;
    for (let [x, y, r] of P) {
      left = min(left, x - r);
      top = min(top, y - r);
      right = max(right, x + r);
      bottom = max(bottom, y + r);
    }
    left = floor(left - 19);
    top = floor(top - 24);
    let w = round((right + 8 - left) * scale),
      h = round((bottom + 9 - top) * scale);
    if (!pic || canvasWidth < w || canvasHeight < h) {
      canvasWidth = max(w, 655);
      canvasHeight = max(h, 233);
      pic = typeof OffscreenCanvas !== "undefined" ? new OffscreenCanvas(canvasWidth, canvasHeight) : typeof document !== "undefined" ? document.createElement("canvas") : new ctx.canvas.constructor(canvasWidth, canvasHeight);
      pic.width = canvasWidth;
      pic.height = canvasHeight;
      g = pic.getContext('2d');
      data = g.createImageData(canvasWidth, canvasHeight);
      pixels = new Uint32Array(data.data.buffer);
    }
    const frame = b.tailFrame ?? b.t;
    const start = offsets.getUint32(4 * frame, true);
    const end = offsets.getUint32(4 * (frame + 1), true);
    pixels.fill(0, 0, h * canvasWidth);
    restoreTail(pixels, canvasWidth, w, h, palette, atlas.subarray(start, end));
    const N = P.length - 1;
    g.putImageData(data, 0, 0, 0, 0, w, h);
    for (let [d, l] of spines) {
      let idx = round(d / 752 * N),
        [x, y, r] = P[idx],
        a = P[idx - 1],
        p = P[idx + 1];
      let theta = atan2(p[1] - a[1], p[0] - a[0]);
      g.save();
      g.translate((x - left) * scale, (y - top) * scale);
      g.scale(scale, scale);
      g.rotate(theta);
      g.beginPath();
      g.moveTo(-4, r - 3);
      g.lineTo(1, r + 2);
      g.lineTo(l * .66, r + l);
      g.lineTo(5, r - 3);
      g.closePath();
      g.fillStyle = '#070311';
      g.fill();
      g.beginPath();
      g.moveTo(0, r - 2);
      g.lineTo(l * .45, r + l * .72);
      g.strokeStyle = '#2e163c';
      g.lineWidth = 1.6;
      g.stroke();
      g.restore();
    }
    return {
      left,
      top,
      pic,
      w,
      h,
      scale
    };
  };
}
export async function createRenderer(images) {
  const stream = new Blob([images[1]]).stream().pipeThrough(new DecompressionStream('deflate'));
  const atlas = new Uint8Array(await new Response(stream).arrayBuffer());
  const image = images[0];
  const frames = new Array(550),
    caudale = creerCaudale(atlas);
  let appui;
  function at(frame, mode = "boucle") {
    const [start, n] = clips[mode] || clips.boucle;
    const index = start + floor(mod(frame, n));
    return frames[index] ??= index < 350 ? attitude(index) : sentinelle(index - 200);
  }
  function draw(c, x, sol, ms, hauteur = 648, details = true, mode = "boucle") {
    const b = at(ms / 40, mode),
      {
        t,
        H,
        B,
        front,
        tilt,
        up,
        grip,
        watch,
        jaw
      } = b;
    c.save();
    c.translate(x, sol);
    c.scale(hauteur / 648, hauteur / 648);
    c.translate(-336, -490);
    c.imageSmoothingEnabled = true;
    c.lineCap = 'round';
    c.lineJoin = 'round';
    let fond = false;
    function tile(id) {
      if (fond) id = "ombre_" + id;
      const [u, v, a, h, x, y] = rects[id];
      c.drawImage(image, u, v, a, h, x, y, a, h);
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
    function limb(id, a, z, A, Z, thick = 1) {
      const ang = atan2(Z[1] - A[1], Z[0] - A[0]),
        r = atan2(z[1] - a[1], z[0] - a[0]);
      const d = hypot(Z[1] - A[1], Z[0] - A[0]),
        len = hypot(z[1] - a[1], z[0] - a[0]);
      if (d < 1) return;
      c.save();
      c.translate(...A);
      c.rotate(ang);
      c.scale((d + .7) / len, thick);
      c.rotate(-r);
      c.translate(-a[0], -a[1]);
      tile(id);
      c.restore();
    }
    function queue() {
      // L'appui reste fixe pendant le guet. Une seule surface par fiche.
      const fixed = b.tailFrame !== undefined && t >= 219 && t <= 286;
      if (!fixed) appui = null;
      if (!appui) {
        const chain = caudales(b).chain;
        const image = caudale(c, b, chain);
        if (fixed) appui = { chain, image };
        else return queueTrace(chain, image);
      }
      queueTrace(appui.chain, appui.image);
    }
    function queueTrace(P, V) {
      c.save();
      c.save();
      c.globalAlpha *= 1 - .91 * win(t, 169, 174, 187, 191);
      if (b.guard !== undefined) {
        c.save();
        c.globalAlpha *= win(t, 182, 191, 311, 320);
        oval(121,478,92,12,'#08021268');
        oval(123,477,68,7,'#060311af');
        c.restore();
      }
      for (let i = 0; i < 3; i++) {
        c.beginPath();
        for (let j = 22; j < P.length; j++) {
          const [x, y, r, d] = P[j];
          c.lineTo(x, 478 + .466 * min(d, 162) - r * (.79 - .19 * i) - 1);
        }
        for (let j = P.length - 1; j >= 22; j--) {
          const [x, y, r, d] = P[j];
          c.lineTo(x, 478 + .466 * min(d, 162) + r * (.49 - .142 * i) + .6);
        }
        c.closePath();
        c.fillStyle = ['#0a021019', '#07011728', '#0603103b'][i];
        c.fill();
      }
      c.restore();
      c.imageSmoothingEnabled = false;
      c.drawImage(V.pic, 0, 0, V.w, V.h, V.left, V.top, V.w / V.scale, V.h / V.scale);
      c.restore();
    }
    function jambe(k) {
      const l = b.feet[k],
        {
          A,
          B,
          C,
          theta
        } = l;
      line('#0b0510', 42, ...A, ...B);
      line('#09040e', 32, ...B, ...C);
      // Quand la patte se replie sous le bassin, le tibia passe devant la cuisse.
      limb('cuisse', [239, 404], [344, 349], A, B, 1 + .12 * b.hip.load + .08 * b.hip.thrust);
      limb('tibia', [344, 349], [267, 445], B, C, 1 + .10 * b.hip.thrust);
      put('genou', 344, 349, ...B, -1.7 * b.w, 1);
      put('pied', 267, 445, ...C, theta, 1 - .145 * (1 - up), 1);
    }
    function main(arm, k) {
      const {
        A,
        E,
        C,
        angle,
        claw,
        carry,
        fingers
      } = arm;
      line('#0c0412', 30, ...A, ...E);
      line('#090411', 26, ...E, ...C);
      limb('bras', [379, 194], [341, 285], A, E, 1.04);
      limb('avant', [341, 285], [417, 320], E, C, 1.01);
      put('epaule', 379, 194, ...A, ang(A, E) - 112, 1.01, 1);
      const fl = fingers,
        del = sin((t - 201 + k * 6) * T * 3 / 100) * 4 * watch;
      const base = rot(C, 8, 36, angle);
      const x = base[0],
        y = base[1];
      // Les doigts se déploient au contact, puis les dernières phalanges se recourbent.
      function phalange(id, idx, a, m, e, S, J, Z) {
        line('#09030e', 11, ...S, ...J);
        line('#09030e', 8, ...J, ...blend(J, Z, .67));
        limb(id, a, m, S, J);
        limb(idx, m, e, J, Z);
      }
      const spread = 6 * k;
      const s1 = rot(C, 6, 36, angle),
        s2 = rot(C, 21, 34, angle),
        s3 = rot(C, 32, 31, angle);
      const n = 1 - carry;
      const g = sin((t - 205) * T * 4 / 100) * 6 * watch;
      const j1 = rot(s1, 8, 41, -(53 - fl * 8) * n + del + spread),
        j2 = rot(s2, 27, 42, -(41 - fl * 12) * n - g),
        j3 = rot(s3, 25, 48, -(49 - fl * 10) * n - del - spread);
      let d1 = rot(j1, -26, 34, (-98 + 15 * fl) * n + del + spread),
        d2 = rot(j2, -13, 52, (-84 + 14 * fl) * n + g),
        d3 = rot(j3, -4, 20, -71 * n - g);
      if (carry < 1) {
        let ground = 490 - 18 * k - arm.lift;
        j1[1] = mix(ground - 16, j1[1], carry);
        j2[1] = mix(ground - 21, j2[1], carry);
        j3[1] = mix(ground - 30, j3[1], carry);
        const roll = sin(PI * carry) ** 2;
        d1 = blend([s1[0] + 66, ground - 1], d1, min(1, carry + .28 * roll));
        d2 = blend([s2[0] + 95, ground + 3], d2, max(0, carry - .24 * roll));
        d1[1] -= 5 * roll;
        d2[1] += 8 * roll;
        d3 = blend([s3[0] + 65, ground - 15], d3, carry);
      }
      if (b.fold) {
        const f = b.fold;
        j1[0] -= 18*f; j2[0] -= 19*f;
        d1[0] -= 28*f; d1[1] -= 23*f;
        d2[0] -= 45*f; d2[1] -= 20*f;
        d3[0] -= 19*f; d3[1] -= 6*f;
      }
      if (watch > 0) {
        const tan = win(t, 206 + k * 4, 213 + k * 4, 219 + k * 4, 230 + k * 4) + .74 * win(t, 272, 278, 281, 294);
        d1[0] -= tan * 13;
        d1[1] -= tan * 19;
        d2[0] -= tan * 23;
        d2[1] -= tan * 11;
        j2[0] -= tan * 8;
        j1[0] -= tan * 4;
      }
      limb('petit', [449, 351], [470, 415], s3, d3, 1);
      phalange('majeur', 'majeur2', [438, 354], [465, 396], [452, 448], s2, j2, d2);
      phalange('index', 'index2', [423, 356], [431, 397], [405, 431], s1, j1, d1);
      put('main', 417, 320, ...C, angle);
    }
    function ombres() {
      for (let i = 0; i < 7; i++) oval(277, 481, 334 - i * 24 - 64 * up, 22 - i * 1.75, '#07021224');
      for (let k = 0; k < 2; k++) {
        const l = b.feet[k],
          arm = b.arms[k];
        c.save();
        c.globalAlpha *= 1 - clip(l.lift / 51);
        oval(l.C[0] + 58, 482 - 15 * k, 91, 9, '#070417b4');
        c.restore();
        c.save();
        c.globalAlpha *= (1 - arm.carry) * (1 - clip(arm.lift / 50));
        oval(arm.C[0] + 68, 482 - 18 * k, 93, 11, '#060416ae');
        c.restore();
      }
    }
    function peau() {
      const a = b.a;
      c.save();
      c.translate(...H);
      c.rotate(a * D);
      c.scale(1 + .016 * b.breath + .015 * b.w, b.sc);
      c.translate(-239, -404);
      oval(301, 283, 62, 145, '#080311', .42);
      put('ombre_cotes', 285, 245, 307, 314, 3, .91, .96);
      put('ombre_cotes', 285, 245, 347, 274, 11, .83, 1.11);
      put('ombre_cotes', 285, 245, 323, 265, 14, 1.02, 1.13);
      put('ombre_hanche', 250, 396, 277, 353, 9, .81, .92);
      if (b.hip.thrust > 0) {
        c.save();
        c.globalAlpha *= ease(b.hip.thrust * 2.7);
        oval(206, 342, 22, 32, '#090313', .53);
        limb('ombre_tibia', [344, 349], [267, 445], [217, 317], [188, 361], .65);
        c.restore();
      }
      tile('torse');
      c.restore();
      put('hanche', 239, 404, H[0] + 7 * (1 - up), H[1] - 5 * (1 - up) - 9 * b.hip.thrust - 4 * b.hip.load, -18 * (1 - up) - b.hip.roll * .48, .95 + .05 * up + .079 * b.hip.thrust, .83 + .17 * up - .035 * b.hip.load);
      put('ombre_hanche', 239, 404, H[0] - 4, H[1] + 6, 1 * (1 - up) - b.hip.roll * .63, .75, .78);
      limb('ombre_tibia', [344, 349], [267, 445], rot(H, -39, -9, b.a * .32), rot(H, 33, -53, b.a * .32), 1.25);
      const v = rot(B, -21, 18, a);
      line('#08030e', 86, ...v, ...add(front, -4, 21));
      put('ombre_cou', 379, 194, B[0] - 27, B[1] + 2, a - 8, .77, .9);
      limb('cou', [379, 194], [467, 111], B, front, 1.08 + .02 * b.breath);
      // Les épines de la nuque restent derrière les joues.
      if (b.facing === undefined || b.facing === 1) {
        put('nuque', 421, 90, ...rot(front, -46, -21, tilt), tilt + 3 * sin(b.f * 2), 1);
      } else {
        const facing = b.facing, width = abs(facing), side = facing < 0 ? -1 : 1;
        const span = .47 + .53 * width;
        c.save();
        c.translate(...front);
        c.scale(side * span, 1);
        put('nuque', 421, 90, ...rot([0,0], -46, -21, tilt), tilt, 1);
        c.restore();
      }
    }
    function tete() {
      const facing = b.facing ?? 1;
      if (facing === 1) return profilTete();
      const depth = 1 - abs(facing);
      const side = facing > 0 ? 1 : -1;
      const half = .49 * depth;
      const snout = 181 * facing;
      const near = abs(facing) + half;
      const far = half - .38 * abs(facing);
      function joue(direction, span) {
        c.save();
        c.translate(front[0] + snout - direction * (181 * span - 4.5 * depth), front[1]);
        c.scale(direction * span, 1);
        c.translate(-front[0], -front[1]);
        profilTete();
        c.restore();
      }
      if (far > .01) {
        chanfrein(side, near, far, snout);
        joue(-side, far);
      }
      joue(side, near);
    }
    // Le chanfrein apparaît entre les deux arcades pendant la rotation.
    // Les deux versants reprennent la texture du dessus du museau.
    function chanfrein(side, near, far, snout) {
      c.save();
      c.translate(front[0] + snout, front[1]);
      c.scale(side, 1);
      poly('#190d24', -85 * near, -48, 0, -57, 85 * far, -48,
        78 * far, 22, 0, 38, -78 * near, 22);
      const [u,v,,,x,y] = rects.tete;
      for (const [dir,ratio] of [[-1,near],[1,far]]) {
        c.save();
        c.scale(-dir * ratio * 2.95, 1);
        c.transform(1, -.65 * 1.3, 0, 1.3, 0, 0);
        c.drawImage(image, u+551-x, v+20-y, 42,120, -40,-115,42,120);
        c.restore();
      }
      c.restore();
    }
    function profilTete() {
      c.save();
      c.translate(...front);
      c.rotate(tilt * D);
      c.translate(-467, -111);
      oval(465, 123, 46, 32, '#0b0310');
      const gape = ease(jaw / 8);
      const lip = rot([467, 111], 87, 38, jaw);
      poly('#100312', 453, 112, 508, 108, 554, 140, 539, 140, ...lip, 493, 164, 463, 131);
      if (gape < 1) {
        c.save();
        c.globalAlpha *= 1 - gape;
        poly('#080412', 498, 131, 631, 147, 639, 166, 506, 152);
        c.restore();
      }
      if (jaw > .3) {
        const throat = rot([467, 111], 73, 36, jaw);
        poly('#360a20', 460, 112, 554, 139, ...throat, 497, 152, 456, 131);
        line('#7d3445', 3, 479, 125, 516, 139, throat[0], throat[1] - 2);
        for (let j of [0, 1, 2]) {
          const x = 518 + j * 12,
            y = 130 + 5 * j;
          const to = rot([467, 111], x - 464, y - 99, jaw);
          line(j === 1 ? '#641032' : '#a23c56', 1.8, x, y, ...to);
        }
      }
      langue();
      // Petites dents supérieures, visibles lorsque la mâchoire s'ouvre.
      for (let i = 0; i < 17; i++) {
        let x = 514 + i * 7.7,
          y = 131 + i * 1.98 - .063 * (i - 7) ** 2,
          l = (i === 1 || i === 12 || i === 15 ? 14 : 7.8) + 2 * sin(i * 7);
        poly('#110717', x - 3.5, y - 7, x + 4.7, y - 7, x + .6, y + l + 3, x - 1.6, y + l + 1);
        poly('#aa787a', x - 2.6, y - 2, x + 3.1, y - 2, x, y + l + 1);
        poly('#ffe5bd', x, y, x + 2.5, y, x + .2, y + l);
      }
      if (jaw > 3) {
        c.save();
        c.globalAlpha *= gape;
        c.translate(467, 111);
        c.rotate(jaw * D);
        c.translate(-467, -111);
        for (let j = 0; j < 15; j++) {
          let x = 518 + j * 8,
            y = 143 + j * 1.8 - .076 * (j - 7) ** 2;
          poly('#602542', x - 3, y + 4, x + .5, y - 7.5, x + 3.8, y + 5);
          poly('#f7d8b7', x - 1.7, y + 3, x + 1, y - 6, x + 2, y + 5);
        }
        c.restore();
      }
      c.save();
      c.translate(467, 111);
      c.rotate(jaw * D);
      c.translate(-467, -111);
      put('fanons', 530, 171, 530, 171, -.46 * jaw + 2 * b.w, 1, 1);
      tile('machoire');
      c.restore();
      tile('tete');
      c.restore();
    }
    function langue() {
      const L = b.langue;
      if (L < 1) return;
      const base = rot([467, 111], 51, 25, jaw);
      const reach = 641 - base[0],
        pro = clip((L - reach) / 60);
      const yLip = 158 + 1.93 * jaw;
      const open = clip(jaw / 8);
      // Courbe attachée au plancher buccal. La longueur visible avance sur cette courbe.
      function at(d) {
        const u = min(1, d / reach),
          out = max(0, d - reach);
        const y = mix(base[1], yLip, u) + sin(PI * u) * (4.2 - 6 * pro) + .098 * out + .00085 * out * out + ease(out / 64) * (7.2 * sin(out * .062 - t * .73) + 3.6 * sin(out * .079 - t * .34));
        return [base[0] + d, y];
      }
      const split = max(0, L - 25);
      function ribbon(points, c1, c2) {
        const top = [],
          bot = [];
        for (let [x, y, r] of points) {
          top.push(x, y - r);
          bot.unshift(x, y + r);
        }
        poly(c1, ...top, ...bot);
        line(c2, 1.25, ...top);
      }
      const pts = [],
        light = [];
      for (let i = 0; i <= 28; i++) {
        let d = split * i / 28,
          r = clip(d / reach),
          [x, y] = at(d);
        let size = (9.4 - 5.8 * r + .88 * sin(PI * r)) * (.46 + .54 * open) * (1 - .32 * ease((d - reach) / 96)) * (1 - .38 * ease(i / 28));
        pts.push([x, y, size]);
        light.push([x, y - .21 * size, .52 * size]);
      }
      if (split > 0) {
        ribbon(pts, '#4e0b26', '#35071e');
        ribbon(light, '#c03257', '#fc7893');
        line('#7b1537', 1.45, ...light.slice(1, 20).flatMap(([x, y, r]) => [x, y + .19 * r]));
      }
      const div = min(1, L / 25) * (0.55 + .45 * ease((L - reach + 3) / 26));
      const fork = at(split),
        tip = at(L);
      for (let k of [-1, 1]) {
        const pts = [];
        for (let j = 0; j <= 10; j++) {
          const u = j / 10;
          let y = mix(fork[1], tip[1], u) + k * div * (10 + 2 * sin(.9 * t)) * (.7 * u + .3 * u * u);
          pts.push([mix(fork[0], tip[0], u), y, 1.86 - 1.42 * u]);
        }
        ribbon(pts, '#aa204b', '#ff849d');
      }
      // Muqueuse qui rejoint la langue derrière les premières dents.
      const a = rot([467, 111], 26, 14, jaw);
      poly('#560e26', a[0] - 5, a[1] + 3, base[0] + 4, base[1] - 8, base[0] + 8, base[1] + 5, a[0] + 7, a[1] + 7);
      line('#a02a48', 2.2, a[0], a[1] + 1, base[0], base[1] - 4);
    }
    function ecoulement() {
      const motes = [[85, 12, 10], [91, 17, 11], [104, 11, 12], [162, 16, 10], [173, 11, 13], [205, 24, 16], [221, 20, 17], [242, 13, 16], [269, 11, 15], [281, 17, 16], [302, 10, 12]];
      for (let i = 0; i < motes.length; i++) {
        let [start, len, fall] = motes[i],
          l = t - start;
        if (l < 0 || l >= len + fall) continue;
        const a = at(start + min(len, l)),
          f = clip((l - len) / fall),
          r = (1 - f ** 3) * clip(l / 5);
        let pos = rot(a.front, [115, 144, 90][i % 3], [68, 68, 62][i % 3], a.tilt + a.jaw);
        const x = pos[0] - f * 8,
          y = pos[1],
          sy = y + clip(l / len) * min(26, max(3, 467 - y)),
          dy = mix(sy, 479, f ** 2);
        if (l <= len) {
          line('#4182a48c', 2.4, x, y - 4, x, dy);
          line('#b9fbfba6', 1, x + 1, y, x + 1, dy);
        }
        if (dy <= 479) {
          oval(x, dy, 3.8 * r, 6.6 * r, '#113658');
          oval(x, dy - 1, 2.7 * r, 5.3 * r, '#5fc4cb');
          oval(x - .4, dy - 2, 1.3 * r, 1.8 * r, '#d7ffff');
        }
      }
      const tack = win(t, 245, 256, 266, 269);
      if (tack) {
        let a = rot(front, 132, 48, tilt),
          z = rot(front, 130, 54, tilt + jaw);
        c.save();
        c.globalAlpha *= tack;
        quad('#aadad7c0', 1.8, a, [a[0] - 11, a[1] + 24], z);
        c.restore();
      }
    }
    ombres();
    c.save();
    fond = true;
    jambe(1);
    main(b.arms[1], 1);
    fond = false;
    c.restore();
    queue();
    peau();
    jambe(0);
    main(b.arms[0], 0);
    tete();
    if (details && (b.guard === undefined || t < 199 || t > 301)) ecoulement();
    c.restore();
  }
  return (ctx, frame, special, variant = 0) => draw(ctx, 0, 0, (special ? frame + (variant === 1 ? 350 : 150) : frame) * 40);
}
