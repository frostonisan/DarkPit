// The Dark Pit · Le Diarrheux immortel
const rects = {
  "crown": [3, 3, 291, 169, 82, 5],
  "head": [300, 3, 262, 166, 111, 80],
  "rear": [568, 3, 104, 97, 78, 188],
  "puddle": [3, 178, 451, 92, 5, 300],
  "tangle": [460, 178, 110, 84, 127, 141],
  "thin": [576, 178, 29, 83, 192, 237],
  "hook": [611, 178, 43, 82, 336, 222],
  "calf3": [660, 178, 51, 80, 290, 262],
  "calf0": [717, 178, 37, 78, 126, 265],
  "thigh2": [3, 276, 31, 78, 218, 199],
  "calf2": [40, 276, 42, 78, 226, 265],
  "calf1": [88, 276, 40, 76, 166, 265],
  "thigh1": [134, 276, 53, 75, 165, 203],
  "thigh0": [193, 276, 69, 73, 120, 207],
  "palm": [268, 276, 37, 69, 249, 196],
  "yellow": [311, 276, 123, 63, 9, 137],
  "nail": [440, 276, 20, 62, 264, 250],
  "green": [466, 276, 59, 47, 64, 197],
  "elbow": [531, 276, 46, 39, 326, 203],
  "brow": [583, 276, 58, 26, 279, 123],
  "knee": [647, 276, 21, 18, 227, 261],
  "seed": [674, 276, 27, 18, 187, 341],
  "clot": [707, 276, 32, 16, 291, 343]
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
const parse = (a, b, t) => a.map((v, i) => mix(v, b[i], t));
const loci = [[172, 212], [205, 215], [233, 210], [299, 207]];
const sole = [137, 204, 267, 346];
const gaits = [[46, 59, 27], [18, 29, 25], [30, 45, 33], [1, 17, 40]];
function dist(u) {
  return 56 * floor(u / 60) + interp(mod(u, 60), [0, 0, 10, 0, 18, 14, 22, 14, 30, 27, 38, 27, 46, 43, 53, 43, 60, 56]);
}
// La phase de sommeil précède les poses de lever, de marche et de chute.
function sommeil(t) {
  const v = t + 120;
  const hauteur = interp(v, [0, 0, 9, .01, 26, .84, 33, 1, 39, .986, 57, .22, 67, .05, 79, 0, 86, .018, 103, .79, 110, 1.08, 115, 1.09, 130, .26, 140, .13, 146, .21, 157, 0, 160, 0]);
  const ventre = interp(v, [0, 0, 14, .01, 36, .99, 43, .98, 61, .19, 80, 0, 91, 0, 115, 1.07, 120, 1.08, 133, .25, 140, .125, 149, .17, 160, 0]);
  return [hauteur, ventre];
}
function base(t) {
  const g = max(0, min(120, t - 90)),
    w = mod(g, 60),
    [inspire, ventre] = sommeil(t);
  const f = (...v) => interp(t, v),
    m = (...v) => interp(w, v),
    step = sin(T * w / 60);
  const up = f(40, 0, 48, 0, 54, .105, 58, .039, 63, .095, 69, .49, 73, .53, 80, 1.054, 84, .95, 90, 1, 210, 1, 214, 1.017, 219, .82, 223, .77, 229, .015, 231, -.028, 235, .058, 239, 0);
  const flat = 1 - clip(up);
  const shiver = win(t, 45, 50, 59, 68) * sin(2.1 * t);
  const tilt = m(0, 0, 6, -3.3, 11, -4.1, 14, -3, 18, 2, 22, -.9, 27, 2.4, 32, -1, 36, -2.1, 41, -.3, 46, 3.8, 50, 1, 56, -2, 60, 0);
  const bounce = m(0, 0, 6, 6, 10, 4, 13, -4.3, 18, 6, 20, 3, 23, 6, 27, -4, 30, 1, 34, 6, 39, 4, 43, -5, 46, 5, 50, 3, 56, -5, 60, 0);
  const sway = m(0, 0, 5, -4, 10, -7, 14, 4, 18, 6, 21, -1, 26, 4, 31, -1, 36, -4, 39, -6, 44, 5, 47, 3, 52, -2, 55, -4, 58, 1, 60, 0);
  let x = 233 + sway + f(44, 0, 53, -5, 58, 3, 65, 6, 72, -8, 80, 5, 85, -2, 90, 0, 210, 0, 213, 4, 220, 12, 225, -7, 230, -3, 235, 3, 241, 0);
  let y = 172 + 120 * (1 - up) + bounce - 5.8 * inspire + 1.5 * shiver;
  let a = tilt + flat * 4.8 - 1.6 * inspire + shiver * 1.5 + f(45, 0, 54, -7, 59, 2, 65, -10, 69, -12, 74, -4, 78, 3, 82, 1, 86, -2, 90, 0, 210, 0, 214, -5, 219, -8, 224, -5, 229, 1, 232, -2, 240, 0);
  let sx = 1 + .206 * (1 - up) - .026 * ventre,
    sy = 1 - .29 * (1 - up) + .079 * inspire;
  let rock = f(40, 0, 51, -1, 56, 7, 59, -3, 65, -8, 72, 8, 78, -13, 82, 11, 86, -4, 90, 0, 210, 0, 215, 7, 220, -9, 225, 10, 230, 18, 233, -9, 237, 5, 244, 0);
  let acc = m(0, 0, 6, 5, 10, 1, 14, -9, 17, 1, 20, 6, 24, -3, 27, -7, 30, 6, 34, 1, 38, 4, 43, -8, 46, 4, 49, 6, 54, 1, 56, -8, 58, 2, 60, 0);
  const shake = rock + acc + 2.4 * shiver + .28 * ventre;
  const blink = max(win(t, 163, 165, 166, 169), win(t, 110, 112, 113, 116), win(t, 197, 199, 200, 202));
  const open = clip(f(40, 0, 45, 0, 48, .22, 50, .14, 54, 1, 58, .62, 62, 1, 81, .98, 84, .53, 90, 1, 127, 1, 132, .72, 139, 1, 169, 1, 177, .86, 191, 1, 210, 1, 215, .46, 217, .9, 220, .94, 225, .1, 227, 0)) * (1 - blink);
  return {
    t,
    g,
    w,
    x,
    y,
    a,
    sx,
    sy,
    up,
    flat,
    shake,
    inspire,
    ventre,
    open,
    step,
    advance: dist(g)
  };
}
function seat(b, x, y) {
  return rot([b.x, b.y], (x - 233) * b.sx, (y - 172) * b.sy, b.a);
}
// La charge du dos conserve sa géométrie d'origine, quelle que soit la pose.
function rigide(b, x, y, px = 233, py = 110) {
  return rot(seat(b, px, py), x - px, y - py, b.a);
}
function legs(b) {
  const {
    t,
    g,
    w,
    flat
  } = b;
  return loci.map(([x, y], i) => {
    let A = seat(b, x, y);
    const [a, z, h] = gaits[i],
      r = clip((w - a) / (z - a)),
      slow = i === 3;
    const motion = slow ? interp(r, [0, 0, .24, .25, .44, .27, .54, .18, .79, .96, .91, 1.025, 1, 1]) : interp(r, [0, 0, .23, .08, .56, .67, .73, .96, .85, 1.02, 1, 1]);
    const height = h * (slow ? interp(r, [0, 0, .18, .8, .34, 1, .48, .86, .54, .9, .72, .72, .83, .25, .9, .19, 1, 0]) : interp(r, [0, 0, .23, .66, .42, 1, .58, .86, .8, .2, .91, .16, 1, 0]));
    const frameBias = (dist(a) + dist(z) - 56) * .5;
    let shift = frameBias + 56 * motion - dist(w);
    const show = win(t, 51 + [9, 6, 2, 0][i], 65 + [9, 6, 4, 1][i], 218 + [0, 1, 3, 4][i], 229 + [0, 0, 1, 1][i]);
    const toeTap = [win(t, 61, 64, 69, 73), win(t, 56, 61, 64, 70), win(t, 53, 56, 59, 66), win(t, 49, 53, 58, 64)][i];
    const stagger = win(t, 215 + i, 218 + i, 220 + i, 224 + i);
    let C = [mix([143, 183, 256, 345][i], sole[i] + shift, show) + toeTap * (i < 2 ? -18 : 18) + stagger * 13, 339 - [0, 1, 0, 0][i] - height - toeTap * (4 + 4 * i) - stagger * 7];
    const u = C[0] - A[0],
      v = C[1] - A[1],
      d = max(hypot(u, v), 1);
    let l = [72, 69.8, 71.5, 73][i],
      L = [78, 78, 78, 81][i];
    let z1 = (d * d + l * l - L * L) / (2 * d),
      alt = sqrt(max(0, l * l - z1 * z1));
    let B = add(A, (z1 * u - alt * v) / d, (z1 * v + alt * u) / d);
    const fold = 1 - ease((b.up - .03) / .47);
    B = parse(B, add(A, [-56, -51, -47, -54][i], min(16, 330 - A[1])), fold);
    B[1] = min(B[1], C[1] - 6, 329);
    return {
      A,
      B,
      C,
      r,
      lift: height + toeTap * 16 + stagger * 7,
      show
    };
  });
}
function fly(b) {
  let {
    t,
    g
  } = b;
  const corn = rigide(b, 221, 9),
    skull = rigide(b, 180, 99),
    nose = seat(b, 363, 152);
  const u = t + 53,
    meander = win(u, 2, 6, 25, 29);
  let P, air, mirror, base;
  const to = (a, b, u) => parse(a, b, ease(u));
  if (t <= 40 || t >= 232) {
    air = meander;
    base = corn;
    const y = interp(u, [0, 0, 4, -35, 7, -66, 12, -88, 16, -75, 18, -79, 21, -70, 24, -33, 29, 0]);
    const x = interp(u, [0, 0, 5, -14, 9, 16, 14, 83, 18, 103, 23, 37, 29, 0]);
    P = add(base, x * air, y * air);
    mirror = u > 15 && u < 27 ? -1 : 1;
  } else if (t < 90) {
    const u = clip((t - 47) / 34);
    air = win(t, 47, 51, 78, 82);
    P = to(corn, skull, u);
    const x = interp(t, [46, 0, 54, -71, 62, -99, 68, -65, 74, -27, 82, 0]);
    const y = interp(t, [46, 0, 53, -49, 60, -91, 64, -70, 69, -43, 73, -42, 82, 0]);
    P = add(P, x, y);
    mirror = t > 49 && t < 62 ? -1 : 1;
  } else if (t < 210) {
    let x = interp(g, [5, 0, 14, -38, 24, -85, 32, 14, 39, 80, 45, 147, 50, 205, 55, 248, 61, 258, 65, 207, 72, 0, 90, 0, 100, 60, 104, -4, 109, -26, 117, 0]);
    let y = interp(g, [6, 0, 15, -42, 23, -68, 29, -91, 39, -100, 45, -84, 51, -45, 60, 53, 65, 79, 71, 29, 75, 0, 89, 0, 96, -10, 101, -68, 105, -102, 108, -111, 114, -58, 118, 0]);
    air = max(win(g, 6, 10, 69, 75), win(g, 89, 93, 115, 118));
    let transition = win(g, 65, 72, 91, 107);
    P = add(to(skull, nose, transition), x, y);
    mirror = g > 54 && g < 109 ? -1 : 1;
  } else {
    P = to(skull, corn, (t - 210) / 22);
    air = win(t, 210, 214, 228, 232);
    P = add(P, -64 * air, -61 * air);
    mirror = t > 210 && t < 220 ? -1 : 1;
  }
  P = add(P, air * (3.46 * sin(1.13 * t) + 1.7 * cos(.43 * t)), air * 3.86 * cos(1.37 * t));
  const agitation = t < 40 ? .032 + .124 * win(t, -100, -97, -95, -92) + .1 * win(t, -18, -15, -14, -9) + .178 * ease((t - 29) / 11) : .21 - .178 * ease((t - 235) / 13);
  return {
    pos: P,
    dir: mirror,
    air,
    wing: (.5 + .5 * sin((t - 10 * ease((t - 220) / 15)) * T * 3 / 8)) * (agitation + (1 - agitation) * air)
  };
}
function pose(i) {
  const t = i - 120;
  let b = base(t);
  b.frame = i;
  b.clock = t < 40 ? interp(i, [0, 0, 60, 15, 120, 27, 145, 35, 160, 40]) : t - 10 * ease((t - 220) / 15);
  b.charge = rigide(b, 233, 110);
  b.legs = legs(b);
  b.fly = fly(b);
  b.eye = seat(b, 326, 163);
  b.blink = 1 - b.open;
  return b;
}
export function createRenderer(images) {
  const image = images[0];
  const clips = {
    boucle: [0, 370],
    tas: [0, 160],
    lever: [160, 50],
    marche: [210, 120],
    chute: [330, 40]
  };
  const frames = Array.from({
    length: 370
  }, (_, i) => pose(i));
  function at(frame, mode = "boucle") {
    const [start, n] = clips[mode] || clips.boucle;
    return frames[start + floor(mod(frame, n))];
  }
  function draw(c, x, sol, ms, hauteur = 468, details = true, mode = "boucle") {
    const b = at(ms / 40, mode),
      {
        t,
        w,
        g,
        up,
        flat,
        shake
      } = b,
      clock = b.clock,
      phase = clock * T / 40,
      gun = '#140804';
    c.save();
    c.translate(x, sol);
    c.scale(hauteur / 468, hauteur / 468);
    c.translate(-232, -339);
    c.imageSmoothingEnabled = true;
    c.lineCap = 'round';
    c.lineJoin = 'round';
    function tile(id) {
      const [u, v, a, h, x, y] = rects[id];
      c.drawImage(image, u, v, a, h, x, y, a, h);
    }
    function obj(id, x, y, theta = 0, sx = 1, sy = sx, dx = 0, dy = 0) {
      c.save();
      c.translate(x + dx, y + dy);
      c.rotate(theta * D);
      c.scale(sx, sy);
      c.translate(-x, -y);
      tile(id);
      c.restore();
    }
    function body() {
      c.save();
      c.translate(b.x, b.y);
      c.rotate(b.a * D);
      c.scale(b.sx, b.sy);
      c.translate(-233, -172);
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
    function slime(x, y, r, h, br = 1) {
      if (r < .23 || h < .27) return;
      oval(x, y, r + .49, h + .46, '#190602');
      oval(x, y, r, h, '#61210b');
      oval(x - .13 * r, y - .25 * h, r * .83, h * .7, '#994017');
      oval(x - .27 * r, y - .39 * h, r * .48, h * .37, br ? '#dc9141' : '#c26722');
      if (br) oval(x - .32 * r, y - .49 * h, r * .24, h * .21, '#fff4c0');
    }
    function bridge(x, y, a, z, r) {
      if (z < y + 1 || r < .2) return;
      for (let [k, d, h] of [['#180605', 1.18, 0], ['#592009', .84, 0], ['#a14b1a', .39, -.29], ['#eeae60', .125, -.51]]) {
        const w = r * d,
          mid = (z + y) * .5;
        c.beginPath();
        c.moveTo(x - w + h * r, y);
        c.bezierCurveTo(x - .16 * w + h * r, mid, a - .15 * w + h * r, mid, a - 1.6 * w + h * r, z);
        c.lineTo(a + 1.6 * w + h * r, z);
        c.bezierCurveTo(a + .15 * w + h * r, mid, x + .16 * w + h * r, mid, x + w + h * r, y);
        c.fillStyle = k;
        c.fill();
      }
    }
    function splash(x, y, s, R, key) {
      if (s < 0 || s >= 1 || !details) return;
      let r = R * (2 - s) * s;
      c.save();
      c.globalAlpha *= 1 - s * s;
      c.beginPath();
      c.ellipse(x, y, r, r * .18, 0, .2, 2.7);
      stroke('#dc893b', 1.7);
      c.beginPath();
      c.ellipse(x, y, r, r * .14, 0, 3.8, 5.9);
      stroke('#5d1b06', 1.2);
      for (let j = 0; j < 5; j++) {
        const u = s * (1.02 + .48 * hash(j, key));
        if (u >= 1) continue;
        const dx = u * (j % 2 ? 1 : -1) * R * (.48 + .85 * hash(j + 10, key)),
          dy = 4 * u * (1 - u) * R * (.27 + .85 * hash(j + 22, key));
        const a = R * (.057 + .09 * hash(key, j)) * (1 - u * .61);
        slime(x + dx, y - dy, a, a * (1.16 + .4 * abs(2 * u - 1)), j % 2 === 0);
      }
      c.restore();
    }
    // Traînée humide et ombre portée
    for (let j = 0; j < 4; j++) oval(223, 338, 226 - 14 * j + 9 * flat, 35 - 4 * j, '#11050b39');
    const stretch = 1 + .088 * flat - .015 * sin(T * w / 30) + .099 * win(t, 226, 231, 232, 241);
    c.save();
    c.translate(230, 340);
    c.scale(stretch, .85 + .08 * flat);
    c.translate(-230, -340);
    tile('puddle');
    c.restore();
    oval(223, 330, 145 + 29 * flat, 18 + 8 * flat, '#16050690');
    for (let i = 0; i < 11; i++) {
      let x = 72 + i * 31 + 4 * sin(11 * i),
        y = 344 + 14 * sin(i * 1.84),
        h = 1.5 + hash(i, 3) * 2.1;
      let u = mod(clock + i * 13, 10) / 10;
      oval(x, y, 6, 2, '#3b1109');
      if (details) slime(x, y, 3, h * (.78 + .22 * sin(u * T)), i % 2 === 1);
    }
    for (const [i, l] of b.legs.entries()) {
      let [x, y] = l.C;
      oval(x, 340, 12 + .3 * l.lift, 3, '#1605049f');
      if (y >= 337) oval(x, 340, 7, 2.4, '#0e0101');
      const [a, z] = gaits[i];
      if (t >= 90 && t < 210) splash(x, 339, (w - z) / 7, 16, i + 5);
      if (l.r > 0 && l.r < .23 && l.lift > 2) bridge(x, y, x - 5, 340, 2.5 - l.r * 9);
    }
    const kp = [[136, 273], [178, 272], [237, 270], [299, 272]],
      fp = [[158, 339], [199, 338], [262, 340], [337, 339]];
    function leg(i) {
      const {
        A,
        B,
        C,
        lift
      } = b.legs[i];
      let W = 1 - .19 * flat;
      limb('calf' + i, kp[i], fp[i], B, C, W);
      if (i === 3) {
        line('#100507', 12, ...A, ...B);
        limb('thigh1', [205, 212], kp[1], A, B, .69 * W);
      } else limb('thigh' + i, loci[i], kp[i], A, B, W);
      obj('knee', 238, 270, -17 + 24 * sin(.5 + i), .86 * W, .76 * W, B[0] - 238, B[1] - 270);
      if (details && lift > 9) slime(C[0], C[1] + 1, 1.3, 1.8);
    }
    function hook(far) {
      let a = far ? seat(b, 330, 208) : seat(b, 263, 202);
      const swing = far ? interp(w, [0, 0, 3, 11, 7, -24, 14, -20, 17, 7, 24, 1, 29, -5, 35, 3, 42, -8, 50, 5, 60, 0]) : interp(w, [0, 0, 9, 13, 16, -14, 22, 6, 28, 2, 34, -26, 38, -21, 44, 12, 48, 1, 54, 9, 60, 0]);
      const pinch = far ? win(w, 4, 8, 11, 16) : win(w, 27, 34, 41, 46);
      const space = clip((334 - a[1]) / 99);
      const droop = flat * (far ? -23 : 10);
      let h = (far ? 34 : 78) + swing - (far ? 0 : 29) * win(w, 0, 6, 11, 16) + .27 * shake + droop;
      let elbow = rot(a, (far ? 48 : 55) * (.84 + .16 * space), 0, h);
      elbow[1] = min(elbow[1], 321);
      let tip = rot(elbow, far ? 71 : 52, 0, (far ? 107 : 95) + swing * .82 - (far ? 0 : 24) * win(w, 0, 6, 11, 16) - pinch * 19 + .65 * shake - 80 * flat);
      tip[1] = min(338, tip[1] + pinch * 22);
      if (far) {
        limb('elbow', [329, 209], [364, 231], a, elbow);
        limb('hook', [364, 232], [340, 298], elbow, tip);
      } else {
        limb('palm', [264, 202], [275, 257], a, elbow);
        limb('nail', [275, 256], [269, 305], elbow, tip);
      }
      if (details) slime(tip[0] - .2, tip[1], 1.35, 2.1);
    }
    // L'ombre ne se découvre que quand la patte arrière se déplie.
    const rear = b.legs[0];
    if (rear.B[1] - rear.A[1] > 54) oval(...seat(b, 141, 245), 20, 6, '#100507', b.a * D - .66);
    hook(true);
    leg(3);
    const mid = seat(b, 216, 218);
    limb('thin', [216, 245], [203, 319], mid, [196 + 23 * sin(w * T / 60), min(335, mid[1] + 95 + 14 * cos(T * w / 30))], 1.16);
    body();
    oval(234, 207, 96, 34, '#0c0305');
    oval(288, 196, 48, 33, '#130605');
    oval(174, 209, 46, 24, '#1b0803');
    obj('tangle', 211, 184, 6, 1.27, 1.08, 54, 29);
    obj('tangle', 196, 176, 3, 1.18, 1, 3, 31);
    obj('rear', 158, 203, 47 * flat + shake * .69, 1 - .08 * flat, 1);
    c.restore();
    leg(0);
    leg(1);
    leg(2);
    if (up < .3) hook(false);
    // La crête est une pièce d’un seul tenant. Seuls le corps et les pattes se replient.
    function rigideAuDos(id, x, y) {
      c.save();
      c.translate(...seat(b, x, y));
      c.rotate(b.a * D);
      c.translate(-x, -y);
      tile(id);
      c.restore();
    }
    rigideAuDos('green', 120, 216);
    rigideAuDos('yellow', 128, 196);
    body();
    tile('head');
    c.restore();
    rigideAuDos('crown', 233, 110);
    body();
    // Regard de la créature
    const gaze = atan2(b.fly.pos[1] - b.eye[1], b.fly.pos[0] - b.eye[0]) - b.a * D;
    const attention = win(t, 149, 155, 182, 193);
    const closed = 1 - b.open;
    if (closed > .01) {
      c.save();
      c.beginPath();
      c.ellipse(325.7, 162.6, 11.38, 10.5, 0, 0, T);
      c.clip();
      for (let i of [-1, 1]) {
        let z = 163 + i * 12 * b.open;
        c.save();
        c.beginPath();
        c.moveTo(310, 162 + i * 20);
        c.lineTo(310, z - 1.6);
        c.quadraticCurveTo(325, z + 3.6, 341, z - 2.2);
        c.lineTo(341, 162 + i * 20);
        c.closePath();
        c.clip();
        obj('brow', 313, 136, 2, 1.33, 1.35, 13, 26);
        oval(325, 162, 20, 20, '#4b18054d');
        c.restore();
        quad('#1c0703', 1.96, [311, z - 1.6], [326, z + 3.6], [341, z - 2.2]);
      }
      c.restore();
    }
    if (b.open > .44) {
      oval(326.2, 160.2, 3.1, 2.6, '#000000');
      let u = mix(-.44, cos(gaze), attention),
        v = mix(-.53, sin(gaze), attention);
      oval(326 + 3 * u, 162 + 4 * v, 1.65, 1.44, '#e6d3ac');
      oval(326 + 3 * u, 161.4 + 4 * v, .89, .93, '#fff4e6');
    }
    c.restore();
    if (up >= .3) hook(false);
    function drip(i, X, Y, L, R, k) {
      let [x, y] = seat(b, X, Y);
      const f = mod(clock + k, 20) / 20,
        land = 339 + 4 * sin(i * 22);
      let gap = land - y;
      if (gap < 3) return;
      let u = min(1, f / .64),
        h = min(gap - 2, L * (.36 + .44 * u + .27 * u ** 4) + 4 * sin(.45 * i + phase));
      const shift = clip(up) * (-shake * .48 + b.a * .05);
      const dx = shift + .032 * h * sin(i + phase);
      const r = R * (.6 + .4 * u);
      let Yend = y + h;
      if (f >= .65) {
        const fall = (f - .65) / .35;
        let j = mix(Yend, land, fall * fall);
        slime(x + dx + 2 * fall, j, r * 1.08, r * (1.4 - .54 * fall));
        Yend = mix(Yend, y + L * .38, ease(fall * 3));
      }
      const nr = min(R, .21 * h);
      bridge(x, y, x + dx, Yend, nr * 1.07);
      slime(x + dx, Yend, r, r * 1.49);
      if (f < .21 && gap > 30) splash(x, land, f / .21, 2.8 * R, i);
    }
    const strands = [[285, 179, 73, 3.1, 1], [293, 178, 41, 1.6, 8], [302, 178, 69, 4.2, 12], [311, 179, 43, 1.83, 6], [316, 181, 31, 1.64, 4], [325, 179, 84, 3.91, 17], [330, 180, 51, 1.4, 8], [340, 181, 32, 1.5, 15], [350, 185, 54, 1.58, 4], [357, 189, 19, 1.3, 9], [366, 192, 15, 1.27, 13]];
    for (let i = 0; i < strands.length; i++) if (details || i % 3 === 0) drip(i, ...strands[i]);
    if (details) {
      for (let i = 0; i < 6; i++) {
        let X = 135 + 35 * i,
          [x, y] = seat(b, X, 216 + i % 2 * 4);
        let age = t - 61 - i * 2.7;
        if (age >= 0 && age < 11) bridge(x, y, x - 11, 339, 7 * (1 - age / 11) ** 1.25);
        if (age > 10 && age < 18) slime(x - 10, mix(y, 339, ((age - 10) / 8) ** 2), 2.6, 5);
        splash(x - 11, 339, (age - 18) / 7, 14, i);
        if (i % 2 === 0) splash(X, 342, (t - 228 - i % 3) / 11, 43, i);
      }
      splash(75, 337, (t - 229) / 13, 56, 19);
      splash(393, 338, (t - 228) / 14, 54, 20);
      const a = clip((t - 228) / 13);
      if (a > 0 && a < 1) for (let i = 0; i < 5; i++) {
        const sign = i % 2 ? -1 : 1,
          xx = 226 + sign * (113 + 65 * a + hash(51, i) * 24),
          yy = 336 - 4 * a * (1 - a) * (22 + hash(31, i) * 59);
        obj(i % 2 ? 'clot' : 'seed', i % 2 ? 305 : 200, 352, sign * a * 294, .36, .38, xx - (i % 2 ? 305 : 200), yy - 352);
      }
    }
    // Mouche avec deux paires de reflets irisés
    const f = b.fly,
      F = f.air;
    c.save();
    c.translate(...f.pos);
    c.scale(f.dir, 1);
    c.rotate((F * .14 + .055) * sin(clock * T * .3));
    c.translate(0, -5);
    c.scale(1.09, 1.09);
    for (let i = -1; i <= 1; i++) line('#160e16', 1.45, i * 2.55, -1, i * 5.2, 1.2, i * 6.8 + 1.2, 5.6);
    function wing(z, d) {
      const k = z * .01745,
        x = -8 * cos(k) - .5,
        y = -6 - 8 * sin(k);
      oval(x, y, 10.1, d + 1, '#141121', k);
      oval(x + .3, y - .25, 9.43, d, '#9bcae1d6', k);
      oval(x + .2, y - 1.25, 7.36, 1.17, '#e5faffce', k);
      line('#404057a3', .69, -1, -5, x - 6 * cos(k), y - 6 * sin(k));
    }
    wing(12 + 72 * f.wing, 3.8);
    oval(-3, -3.3, 6.9, 4.9, '#0c0712', -.16);
    oval(-3.9, -4.43, 5.4, 2.88, '#215054', -.1);
    line('#6cb294', 1.4, -7, -5, -5, -6.5, -2, -6.5);
    oval(1, -5, 4.1, 4.5, '#070618');
    wing(4 + 47 * f.wing, 3.15);
    oval(5.1, -4.55, 4.62, 4.7, '#100615');
    oval(6.7, -4.8, 3.14, 3.35, '#9f231f');
    oval(7, -5.7, 2.44, 2.23, '#f45731');
    oval(7.5, -6.5, 1.27, 1.13, '#fff1c1');
    line('#100714', 1.09, 7, -1, 9, 1, 10, 1);
    c.restore();
    c.restore();
  }
  return (ctx, frame, special) => draw(ctx, 0, 0, (special ? frame + 160 : frame) * 40);
}
