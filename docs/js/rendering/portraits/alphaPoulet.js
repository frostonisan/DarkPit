// The Dark Pit · Alpha Poulet
const rects = {
  "body": [3, 3, 192, 179, 181, 158],
  "wing": [201, 3, 212, 146, 90, 172],
  "top": [419, 3, 64, 141, 138, 11],
  "wattle": [489, 3, 73, 130, 326, 91],
  "back": [568, 3, 73, 130, 326, 91],
  "mid": [3, 188, 129, 127, 60, 29],
  "chest": [138, 188, 106, 118, 279, 188],
  "neck": [250, 188, 140, 118, 210, 84],
  "flight": [396, 188, 142, 107, 98, 211],
  "root": [544, 188, 143, 105, 112, 100],
  "hackle": [693, 188, 65, 96, 268, 105],
  "curl": [3, 321, 71, 83, 273, 49],
  "comb": [80, 321, 132, 79, 292, 0],
  "thigh": [218, 321, 75, 78, 177, 260],
  "black": [299, 321, 113, 76, 39, 111],
  "belly": [418, 321, 94, 71, 254, 259],
  "blue": [518, 321, 133, 70, 32, 72],
  "tuft": [657, 321, 94, 67, 83, 175],
  "low": [3, 410, 104, 64, 60, 172],
  "eye": [113, 410, 68, 53, 316, 68],
  "dark": [187, 410, 119, 51, 52, 144],
  "cap": [312, 410, 118, 48, 276, 46],
  "shankB": [436, 410, 39, 44, 270, 331],
  "shankA": [481, 410, 30, 43, 199, 332],
  "furrow": [517, 410, 72, 40, 320, 51],
  "beak": [595, 410, 44, 31, 377, 75],
  "footB": [645, 410, 93, 29, 265, 365],
  "footA": [3, 480, 89, 28, 177, 366],
  "saddle": [98, 480, 117, 27, 151, 160],
  "lid": [221, 480, 57, 27, 331, 52],
  "lower": [284, 480, 33, 9, 375, 91]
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
const mount = [254, 244],
  home = [351, 85],
  toes = [[220, 373], [300, 373]],
  stepLen = 80;
const clips = {
  boucle: [0, 300],
  pose: [0, 80],
  parade: [80, 120],
  salut: [200, 100]
};
function distance(g) {
  const r = mod(g, 15);
  return stepLen * (floor(g / 15) + interp(r, [0, 0, 3, .12, 7, .445, 10, .63, 14, .969, 15, 1]));
}
function place(b, x, y) {
  return rot(b.hip, (x - 254) * b.sx, (y - 244) * b.sy, b.lean);
}
function aim(b, x, y) {
  return rot(b.head, x, y, b.tilt);
}
function attitude(i) {
  const t = mod(i, 300),
    g = max(0, min(120, t - 80)),
    v = mod(g, 15),
    u = mod(g, 30);
  const S = (...pts) => interp(v, pts),
    K = (...pts) => interp(t, pts);
  const walk = sin(u * PI / 15),
    wr = sin(T * v / 15),
    gait = win(t, 80, 85, 195, 200);
  const air = S(0, 0, 1.8, 3, 7, -9, 10, -7.2, 12, -2, 14, 2.4, 15, 0);
  const puff = K(0, 0, 8, -.12, 18, .24, 33, 1.08, 37, .96, 50, .92, 62, .27, 72, -.03, 80, 0, 91, .83, 107, .59, 122, .86, 140, .57, 158, .98, 174, .6, 187, .79, 200, 0, 207, .14, 217, .88, 228, .8, 241, 1, 253, .79, 259, .56, 272, 1.2, 283, .96, 291, .13, 300, 0);
  const flare = K(0, 0, 12, -.07, 29, .92, 34, .76, 48, .67, 58, .42, 72, 0, 80, 0, 95, .65, 113, .75, 131, .58, 155, .78, 178, .76, 195, .25, 200, 0, 213, .65, 230, .93, 249, .79, 260, .66, 271, 1, 280, .9, 290, .39, 300, 0);
  const wing = K(0, 0, 11, -.03, 27, .56, 31, .38, 45, .28, 60, .14, 72, 0, 80, 0, 94, .12, 121, .31, 144, .12, 174, .26, 191, .14, 200, 0, 218, .31, 229, .5, 247, .35, 255, .21, 267, 1, 271, .82, 275, .96, 282, .45, 292, 0);
  const dip = K(0, 0, 9, 4, 22, -3, 32, -5, 46, -3, 68, 1, 75, 4, 80, 0, 200, 0, 211, 4, 221, -4, 241, -5, 251, -4, 261, 8, 270, -6, 282, -4, 291, 4, 300, 0);
  // Le port de parade part du bassin, puis remonte jusqu'au menton.
  const port = K(0, .27, 9, 0, 21, .78, 28, 1, 37, .97, 44, .68, 51, .77, 62, .93, 71, .52, 80, .27, 88, .92, 101, .99, 109, .95, 117, .75, 129, .93, 144, .99, 156, .95, 165, .68, 178, .96, 190, .98, 200, .27, 207, .7, 216, .98, 227, .85, 239, .99, 248, .79, 255, .92, 261, .23, 269, 1, 282, .99, 295, .35, 300, .27);
  const lean = -9.5 - 6.2 * port - 1.6 * puff + S(0, 0, 5, -1.7, 10, -.3, 14, 1.2, 15, 0) + K(0, 0, 23, 0, 40, .4, 64, 1.4, 78, 0, 210, 0, 221, -1, 241, -.6, 261, 3, 272, -2, 290, 2, 300, 0);
  const hip = [260 + 4 * port + 4 * walk + S(0, 0, 4, -3, 9, 2, 13, 2.7, 15, 0) + K(0, 0, 10, 2, 31, -5, 48, -3, 70, 2, 80, 0, 200, 0, 216, -7, 237, -5, 252, -3, 260, 5, 275, -6, 293, 2, 300, 0), 234 - 3 * port + dip + air];
  const sx = 1.04 + .037 * puff,
    sy = 1 + .015 * puff;
  const yaw = K(0, 0, 12, 4, 22, 6, 36, 13, 40, 47, 45, 55, 53, 51, 59, 9, 64, 6, 80, 0, 101, 6, 110, 7, 118, 37, 124, 39, 133, 4, 149, 2, 155, 8, 164, 45, 169, 42, 177, 6, 193, 10, 200, 0, 206, 2, 219, 83, 225, 101, 228, 104, 235, 104, 241, 82, 248, 67, 255, 66, 261, 28, 266, 6, 281, 2, 290, 10, 300, 0);
  const side = sin(yaw * D),
    forward = cos(yaw * D);
  const chin = K(0, 0, 10, -.31, 18, .21, 23, 1.16, 28, 1.03, 33, .93, 41, .37, 50, .35, 55, .56, 66, .22, 78, 0, 80, 0, 94, .72, 109, .52, 119, .44, 128, .67, 151, .59, 164, .48, 172, .68, 192, .65, 200, 0, 208, .47, 221, .21, 231, .42, 236, .36, 247, .47, 257, .29, 262, -.46, 269, 1.18, 281, 1.04, 289, -.2, 300, 0);
  const X = S(0, 0, 2, 6, 6, -6, 7, -8, 10, 7, 13, -1, 15, 0);
  const turn = K(0, 0, 36, 0, 45, -8, 57, 0, 80, 0, 200, 0, 206, 3, 217, -13, 231, -16, 238, -12, 250, -2, 259, 1, 263, 7, 271, -2, 290, 0);
  const head = [325 + X + .61 * turn - 7 * chin - 15 * port - 5 * side + 4 * walk + K(0, 0, 10, 7, 31, -4, 40, 1, 54, -3, 66, 2, 80, 0, 200, 0, 211, -3, 231, -5, 251, 3, 262, 9, 273, -3, 288, 6, 300, 0), 54 + dip * .78 - 7 * chin - 8 * port - 2 * puff + S(0, 0, 1, 4, 5, -3, 8, -3, 10, 1, 14, 1, 15, 0) + 5.5 * side];
  const tilt = -(33 + 10 * port + 8 * chin + 4 * win(t, 265, 270, 279, 285)) * (1 - ease((yaw - 17) / 71)) + S(0, 0, 2, 3, 7, -1.2, 10, 2, 13, .4, 15, 0) + K(0, 0, 11, 4, 20, -2, 32, 1, 39, -4, 46, 6, 53, 3, 61, -1, 71, 2, 80, 0, 200, 0, 210, -2, 221, -6, 231, -2, 238, 1, 246, 7, 253, 4, 261, 6, 271, -4, 280, -1, 289, 6, 300, 0);
  const blink = max(win(t, 19, 25, 29, 33), win(t, 134, 137, 142, 146), win(t, 9, 11, 12, 15), win(t, 55, 57, 58, 60), win(t, 103, 105, 106, 108), win(t, 175, 177, 177.5, 179), win(t, 209, 211, 212, 214), win(t, 235, 237, 238, 240), win(t, 265, 268, 277, 281), win(t, 288, 290, 291, 294));
  const beak = K(0, 0, 27, 0, 30, .21, 36, 0, 45, 0, 48, .25, 51, 0, 80, 0, 100, 0, 103, .17, 108, 0, 147, 0, 150, .21, 153, 0, 200, 0, 220, 0, 223, .36, 226, 0, 242, 0, 244, .36, 247, 0, 248, 0, 250, .31, 254, 0, 262, 0, 267, .9, 271, .73, 275, 1, 281, .67, 285, 0);
  const focus = K(0, 0, 10, 0, 16, .47, 31, .33, 34, -.81, 46, -.89, 51, .74, 59, .55, 66, 0, 80, 0, 112, 0, 114, -.71, 124, -.56, 128, .48, 139, 0, 154, 0, 158, -.74, 167, -.43, 172, .51, 186, 0, 200, 0, 205, -.87, 219, -1, 233, -.84, 235, .81, 251, .9, 255, .35, 269, 0, 288, 0, 295, -.24, 300, 0);
  return {
    t,
    g,
    v,
    u,
    gait,
    port,
    walk,
    wr,
    hip,
    lean,
    head,
    tilt,
    blink,
    beak,
    focus,
    puff,
    flare,
    chin,
    wing,
    yaw,
    side,
    forward,
    sx,
    sy,
    advance: distance(g)
  };
}
function leg(b, k) {
  const q = mod(b.g + 15 * k, 30),
    t = min(15, q);
  const swing = q > 0 && q < 14;
  const high = k ? 57 : 62,
    dx = interp(t, [0, 0, 2, .054, 4, .405, 7, 1.073, 9, 1.255, 11, 1.234, 12, 1.155, 14, 1, 15, 1]);
  const x = 220 + 160 * dx - distance(q);
  const lift = high * interp(t, [0, 0, 1, .075, 3, .64, 5, .967, 6, 1, 8, .95, 10, .73, 12, .325, 14, 0, 15, 0]);
  const angle = interp(t, [0, 0, 1, 9, 3, 29, 4, 26, 6, 5, 8, -17, 10, -22, 12, -11, 14, 0]);
  const heel = [x + 4 * k, 373 - 2 * k - lift],
    ankle = rot(heel, -1, -1, angle);
  const phi = interp(q, [0, 76, 2, 59, 5, 23, 8, 8, 10, 4, 12, 24, 14, 55, 15, 60, 22, 69, 30, 76]);
  const L = 44 + 3 * k + 6 * sin(PI * t / 15) ** 2;
  const hock = rot(ankle, -L, 0, phi);
  const base = place(b, 235 + 26 * k + min(1, lift / 64) * 30, 279);
  return {
    base,
    hock,
    heel,
    angle,
    phi,
    lift,
    swing,
    q
  };
}
function articulation(b, k) {
  const H = aim(b, 28 * b.forward - 4 - 4 * b.side + k * (4 + 11 * b.side), 20 + 2 * b.side);
  return H;
}
function poses() {
  const frames = Array.from({
    length: 300
  }, (_, i) => attitude(i));
  const at = i => frames[mod(i, 300)];
  for (let b of frames) {
    b.legs = [leg(b, 0), leg(b, 1)];
    b.plumes = Array.from({
      length: 7
    }, (_, i) => {
      let a = at(b.t - 2 - i % 4);
      return a.flare * (16 - i * 4) + a.wr * (4 + i * .44) + a.walk * 2.7 + .29 * a.tilt - .17 * b.tilt;
    });
    b.battement = at(b.t - 1).wing * 23 + b.wr * 4.2 + b.walk * 3;
    b.crest = (at(b.t - 2).tilt - b.tilt) * .61 + (b.head[0] - at(b.t - 2).head[0]) * .25 + 4 * b.wr;
    b.wattles = [0, 1].map(k => ({
      A: articulation(b, k)
    }));
  }
  // Deux pendules, calculés sur plusieurs tours pour que leur inertie passe le raccord.
  for (const k of [0, 1]) {
    let a = 0,
      vel = 0,
      full = 0,
      speed = 0;
    for (let f = -900; f < 300; f++) {
      const b = at(f),
        a0 = at(f - 1).wattles[k].A,
        a1 = b.wattles[k].A,
        a2 = at(f + 1).wattles[k].A;
      const ax = a2[0] - 2 * a1[0] + a0[0],
        ay = a2[1] - 2 * a1[1] + a0[1];
      const sec = at(f - (k ? 4 : 2)),
        target = sec.puff * .95 + .17 * sec.wr + .08 * sec.walk + sec.beak * .21;
      speed = (speed + (target - full) * .178) * .64;
      full += speed;
      const neutral = (k ? -3 : -1) + (k ? -5 : 6) * b.side + .094 * b.tilt - 2.2 * (1 - b.side) + (k ? -.2 : .7) * full;
      const gravity = k ? .103 : .169;
      vel = (vel - gravity * (a - neutral) + .58 * ax + sin(a * D) * .14 * ay) * .77;
      a = max(-32, min(32, a + vel));
      Object.assign(b.wattles[k], {
        angle: a,
        fill: full,
        sx: (k ? .87 : 1) * (1 + .24 * full - .008 * ay),
        sy: (k ? .94 : 1) * (1 + .102 * full + .008 * ay)
      });
    }
  }
  for (const b of frames) {
    const r = ease(min(b.t, abs(b.t - 80), abs(b.t - 200), 300 - b.t) / 5);
    b.plumes = b.plumes.map(v => v * r);
    b.crest *= r;
    b.battement *= r;
    b.wattles.forEach((v, k) => {
      v.angle = mix(k ? -8 : -6, v.angle, r);
      v.sx = mix(k ? .87 : 1, v.sx, r);
      v.sy = mix(k ? .94 : 1, v.sy, r);
      v.fill *= r;
    });
  }
  return frames;
}
export function createRenderer(images) {
  const image = images[0];
  const frames = poses();
  function at(frame, mode = "boucle") {
    const [start, n] = clips[mode] || clips.boucle;
    return frames[start + floor(mod(frame, n))];
  }
  function draw(c, x, sol, ms, hauteur = 522, details = true, mode = "boucle") {
    const b = at(ms / 40, mode),
      {
        t,
        tilt,
        side,
        forward,
        yaw,
        puff,
        flare,
        wing,
        port
      } = b;
    c.save();
    c.translate(x, sol);
    c.scale(hauteur / 522, hauteur / 522);
    c.translate(-254, -390);
    c.imageSmoothingEnabled = true;
    c.lineCap = 'round';
    c.lineJoin = 'round';
    function tile(id) {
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
    function track(id, px, py, angle = 0, sx = 1, sy = sx, dx = 0, dy = 0) {
      const a = place(b, px + dx, py + dy);
      put(id, px, py, ...a, angle + b.lean, sx, sy);
    }
    // Pieds, ombres de contact et particules du pas.
    for (let i = 0; i < 8; i++) oval(251, 389, 192 - i * 14, 17 - i * 1.35, '#0c061025');
    for (const [k, l] of b.legs.entries()) {
      const [X, Y] = l.heel,
        u = clip(l.lift / 60);
      c.save();
      c.globalAlpha *= 1 - u * .77;
      oval(X + 7, 389, 47, 5, '#0b051564');
      oval(X + 5, 388, 36, 3, '#08040f96');
      c.restore();
      if (details && b.g > 0 && b.g < 120 && l.q >= 14 && l.q < 23) {
        let h = (l.q - 14) / 9;
        for (let i = 0; i < 8; i++) {
          let x = X - 6 + (i % 2 === 0 ? -1 : 1) * (16 + h * (23 + hash(i, k + 1) * 45)),
            y = 387 - 4 * h * (1 - h) * (3 + hash(i + 44, k + 3) * 17);
          c.save();
          c.globalAlpha *= .64 * (1 - h);
          oval(x, y, 1.1 + hash(i, 8) * 2, 1.15, i % 3 ? '#a3673e' : '#f1bc64');
          c.restore();
        }
      }
    }
    function leg(k) {
      const {
        base,
        hock,
        heel,
        angle
      } = b.legs[k];
      const p = k ? 'B' : 'A';
      limb('shank' + p, k ? [280, 334] : [210, 334], k ? [300, 374] : [220, 374], hock, heel, 1.07);
      oval(hock[0], hock[1], 8, 7, '#1d0e08');
      line('#09040e', 22, ...base, ...hock);
      limb('thigh', [218, 282], [209, 333], base, hock, k ? .91 : 1.04);
      put('foot' + p, ...toes[k], ...heel, angle, 1);
    }
    leg(1);
    leg(0);
    // Éventail de rémiges, chaque plume suit son propre mouvement.
    const tail = place(b, 195, 169);
    c.save();
    c.translate(...tail);
    c.rotate((6 + 3 * port + 1.6 * b.walk) * D);
    c.translate(-195, -169);
    tile('root');
    for (const [id, j, x, y] of [['low', 5, 144, 181], ['tuft', 6, 157, 191], ['black', 3, 139, 131], ['dark', 4, 151, 167], ['top', 0, 181, 137], ['mid', 1, 168, 122], ['blue', 2, 148, 121]]) {
      put(id, x, y, x, y - j * flare, .67 * b.plumes[j] + (2 - j) * 1.3, 1.15 + .065 * flare, 1.10 + .05 * flare);
    }
    tile('root');
    c.restore();
    c.save();
    c.translate(...b.hip);
    c.rotate(b.lean * D);
    c.scale(b.sx, b.sy);
    c.translate(-254, -244);
    oval(270, 238, 104, 75, '#08040d');
    oval(244, 287, 54, 30, '#05020b');
    tile('body');
    tile('belly');
    c.restore();
    // Le jabot se développe au-dessus du bréchet.
    const neckTop = aim(b, -20, 3),
      neckBase = place(b, 287, 181);
    const cx = 343 + 12 * puff + 8 * port,
      cy = 230 - 3 * puff;
    const breast = place(b, cx, cy);
    oval(breast[0] + 1, breast[1] - 8, 61 + 10 * puff, 62 + 4 * puff, '#0a0512', .23);
    track('chest', 330, 230, -27, 1.11 + .10 * puff, 1.07, cx - 323, -16);
    track('chest', 330, 230, -9, 1.1 + .05 * puff, .92, cx - 328, -34);
    track('chest', 315, 235, 3 - 3 * puff, 1.28 + .245 * puff, 1.18 + .1 * puff, cx - 332, -5 - 4 * puff);
    track('chest', 296, 244, 11 - 4 * puff, 1.16 + .2 * puff, 1.09 + .03 * puff, 5, 4);
    line('#100915', 70, ...place(b, 325, 193), ...aim(b, -1, 11));
    line('#200e06', 51, ...place(b, 315, 159), ...neckTop);
    const throat = aim(b, 19, 26);
    limb('hackle', [302, 187], [315, 108], place(b, cx + 43, 213), throat, 1.16 + .1 * puff);
    limb('hackle', [302, 187], [315, 108], place(b, cx + 18, 219), aim(b, 13, 14), 1.42 + .18 * puff);
    limb('hackle', [302, 187], [315, 108], place(b, 328, 218), aim(b, -6, 12), 1.73);
    limb('neck', [277, 171], [320, 91], neckBase, neckTop, 1.08 + .05 * puff);
    limb('hackle', [302, 187], [315, 108], place(b, 302, 215), aim(b, -20, 32), 1.35);
    track('saddle', 239, 173, -.75, 1, 1);
    track('flight', 229, 229, .48 * b.battement + 13 + 4 * port, 1.04 + .12 * wing, 1, -1, 2);
    track('wing', 286, 211, b.battement + 10 + 6 * port, 1.085 + .075 * wing, 1 + .045 * wing, -4 * puff, 1 - 7 * wing);
    // Forme de la tête sous la crête et les caroncules.
    function skull() {
      c.save();
      c.translate(...b.head);
      c.rotate(tilt * D);
      const d = ease((yaw - 32) / 40);
      // La base sombre de la crête suit le front quand les plumes se soulèvent.
      oval(-10 + 12 * d, -38, 12 - 5 * d, 5, '#160613');
      oval(-7 + 7 * d, -1, 44 + 10 * d, 37 + 3 * d, '#281309');
      put('curl', 321, 82, -30 - 3 * d, 0, 0, 1 - .16 * d, 1);
      if (d > .003) {
        c.save();
        c.globalAlpha *= d;
        put('curl', 321, 82, 30, 1, 0, -.8, 1);
        put('hackle', 309, 123, 20, 20, 11, -.98, .82);
        put('hackle', 309, 123, -21, 20, -11, .98, .82);
        c.restore();
      }
      c.restore();
    }
    skull();
    function wattle(k) {
      const w = b.wattles[k],
        id = k ? 'back' : 'wattle';
      c.save();
      c.translate(...w.A);
      c.rotate(w.angle * D);
      c.scale(w.sx, w.sy);
      c.translate(k ? -345 : -378, -100);
      tile(id);
      c.restore();
    }
    wattle(1);
    wattle(0);
    function face() {
      c.save();
      c.translate(...b.head);
      c.rotate(tilt * D);
      const front = ease((yaw - 37) / 42),
        far = ease((yaw - 41) / 33);
      const combX = -1 + 9 * front;
      put('comb', 353, 63, combX, -20, b.crest + 5 * front + 5 * (1 - front), 1 - .397 * front, 1 + .072 * front + .04 * flare);
      put('cap', 352, 78, -1 - 4 * front, -5, 0, 1 - .12 * front, 1);
      if (front > .001) {
        c.save();
        c.globalAlpha *= front;
        put('cap', 352, 78, 3, -5, -5, -.88, 1.05);
        c.restore();
      }
      function eye(k) {
        const x = k ? 50 - 20 * far + 25 * min(0, forward) : 3 * forward - 30.5 * side;
        const y = k ? 6 + 1 * far : 5 + 2 * side;
        const sx = k ? -(.085 + .75 * far) : 1 - .165 * side;
        if (k && far <= .002) return;
        c.save();
        c.translate(x, y);
        c.scale(sx, 1 - .047 * side);
        put('eye', 354, 90, 0, 0);
        const regard = (k ? -1 : 1) * b.focus * 5.7 - 2 * (1 - side),
          bas = 5 + .35 * port;
        c.save();
        c.translate(0, bas);
        oval(.5, -3.3, 4, 3.8, '#080107');
        oval(regard, 0, 8.15, 6.53, '#080109');
        oval(-.6 + regard, -3.1, 2.85, 1.77, '#fff5d4', .36);
        if (details) oval(2 + regard, -2.4, .85, .7, '#fff');
        c.restore();
        const lid = .21 + .08 * port + (.79 - .08 * port) * b.blink;
        if (lid > .01) {
          c.save();
          c.beginPath();
          c.ellipse(0, 0, 22, 17, 0, 0, T);
          c.clip();
          const h = -13 + 21.4 * lid;
          put('lid', 356, 75, 0, h, 7, 1.03, 1.29);
          quad('#170619', 2.52, [-20, h - 4], [.9, h + 5], [20, h + .31]);
          c.restore();
        }
        put('furrow', 354, 81, .5, -10 - .8 * b.blink + 1.23 * sin(T * b.g / 15), 5 * side, 1, .95);
        c.restore();
      }
      eye(1);
      eye(0);
      // En tournant, le bec raccourcit et révèle le dessous de la mandibule.
      const dist = 37 * forward,
        op = b.beak;
      if (yaw < 25) {
        if (op > .02) poly('#280611', dist - 3, 7, dist + 15, 6, dist + 21, 10 + op * 10, dist + 3, 10 + op * 6);
        put('lower', 379, 95, dist - 9, 10 + op * 2.7, 30 * op, 1, 1.14);
        put('beak', 382, 91, dist - 6, 6, -6.5 * op, 1, 1);
      } else {
        const loft = ease((yaw - 25) / 54);
        const x = dist + 3 * (1 - loft),
          a = -9 - 8.5 * loft,
          r = 14 + 3 * loft;
        const tip = 29 * forward,
          top = -6 - 2 * loft;
        const y = 16 - 4 * loft - 5 * op,
          bottom = 12 + 8 * loft + op * 10;
        c.save();
        c.translate(x, -4 * loft);
        poly('#2a0a16', a - 1, 8, 1, 3, r, 5, 15 * forward, bottom, 2 * forward, bottom + 1);
        poly('#b45d4e', a + 2, 9, r - 1, 7, 12 * forward, bottom - 1, 5 * forward, bottom);
        poly('#f5be82', a + 4, 10, r - 3, 8, 9 * forward, bottom - 3, 6 * forward, bottom - 2);
        poly('#661a2a', a + 1, 8, r, 6, 15 * forward, 11 + op * 12, 6 * forward, 10 + op * 12);
        poly('#2f0a19', a - 2, 10, a + 1, 0, a + 7, top + 2, 8 * forward, top - 2, r - 2, top + 1, 14 + 7 * forward, 0, r + 6 * forward, 7, tip, y + 2, 14 * forward, 10);
        poly('#cb795e', a, 8, a + 3, 1, a + 8, top + 2, 6 * forward, top, r - 3, top + 3, 14 + 6 * forward, 1, r + 5 * forward, 6, tip, y, 14 * forward, 8);
        poly('#f8dfaf', a, 6, a + 6, -2, 7 * forward, top, r - 5, top + 2, r + 4 * forward, 5, tip, y - 1, 15 * forward, 5);
        poly('#fffce3', a + 5, 4, a + 8, -2, 6 * forward, top + 1, r - 3, 2, tip, y - 2, 9 * forward, 4);
        line('#793124', 1.8, a + 4, 4, a + 8, 2);
        if (loft > .34) line('#8f3227', 1.5, r - 8, 1, r - 5, 3);
        c.restore();
      }
      c.restore();
    }
    face();
    c.restore();
  }
  return (ctx, frame, special, variant) => draw(ctx, 0, 0, frame * 40, 522, true, special ? variant ? 'salut' : 'parade' : 'pose');
}
