// The Dark Pit · Jeune Salamandron · Canvas 2D
const atlas = {
  "W": 2700,
  "H": 2152,
  "rects": {
    "bouche0": [2, 1524, 248, 212, 204, 0, 309, 265],
    "bouche1": [254, 1524, 248, 212, 204, 0, 309, 265],
    "bouche2": [506, 1524, 248, 212, 204, 0, 309, 265],
    "bouche3": [758, 1524, 248, 212, 204, 0, 309, 265],
    "bouche4": [1010, 1524, 248, 212, 204, 0, 309, 265],
    "bouche5": [1262, 1524, 248, 212, 204, 0, 309, 265],
    "bouche6": [1514, 1524, 248, 212, 204, 0, 309, 265],
    "bouche7": [1766, 1524, 248, 212, 204, 0, 309, 265],
    "bouche8": [2018, 1524, 248, 212, 204, 0, 309, 265],
    "bouche9": [2270, 1524, 248, 212, 204, 0, 309, 265],
    "bouche10": [2, 1740, 248, 212, 204, 0, 309, 265],
    "bouche11": [254, 1740, 248, 212, 204, 0, 309, 265],
    "bouche12": [506, 1740, 248, 212, 204, 0, 309, 265],
    "bouche13": [758, 1740, 248, 212, 204, 0, 309, 265],
    "bouche14": [1010, 1740, 248, 212, 204, 0, 309, 265],
    "crane": [1262, 1740, 300, 215, 213, 0, 300, 215],
    "visage": [1566, 1740, 300, 273, 213, 0, 300, 273],
    "bas": [1870, 1740, 256, 134, 242, 142, 256, 134],
    "oeil": [2130, 1740, 37, 35, 314, 72, 37, 35],
    "bras2": [2171, 1740, 169, 180, 344, 250, 169, 180],
    "bras": [2344, 1740, 123, 111, 199, 230, 123, 111],
    "avant": [2471, 1740, 100, 81, 211, 297, 100, 81],
    "main0": [2, 2017, 132, 132, 246, 316, 132, 132],
    "main1": [138, 2017, 132, 132, 246, 316, 132, 132],
    "main2": [274, 2017, 132, 132, 246, 316, 132, 132],
    "main3": [410, 2017, 132, 132, 246, 316, 132, 132],
    "main4": [546, 2017, 132, 132, 246, 316, 132, 132],
    "main5": [682, 2017, 132, 132, 246, 316, 132, 132],
    "main6": [818, 2017, 132, 132, 246, 316, 132, 132],
    "main7": [954, 2017, 132, 132, 246, 316, 132, 132],
    "main8": [1090, 2017, 132, 132, 246, 316, 132, 132],
    "main9": [1226, 2017, 132, 132, 246, 316, 132, 132],
    "main10": [1362, 2017, 132, 132, 246, 316, 132, 132]
  }
};

// Le jeune Salamandron · Le tour de la bulle
const {
  round: r,
  hypot,
  sin,
  cos,
  min,
  max,
  sqrt,
  PI,
  exp,
  abs,
  floor,
  atan2,
  pow
} = Math;
const clip = t => max(0, min(1, t)),
  ease = t => clip(t) ** 2 * (3 - 2 * clip(t)),
  mix = (a, b, t) => a + (b - a) * t;
const win = (t, a, b, c, d) => ease((t - a) / (b - a)) * ease((d - t) / (d - c)),
  R = PI / 180,
  TAU = PI * 2;
const shift = ([x, y], vx, vy, ang = 0) => [x + vx * cos(ang * R) - vy * sin(ang * R), y + vx * sin(ang * R) + vy * cos(ang * R)];
const hash = (x, y) => {
  let k = Math.imul(x, 103357) + Math.imul(y, 977) | 0;
  k = Math.imul(k ^ k >>> 14, 9601369);
  return ((k ^ k >>> 11) >>> 0) / 4294967296;
};
function animate(keys, t) {
  let i = 0;
  while (i < keys.length - 2 && t >= keys[i + 1][0]) i++;
  const [a, v] = keys[i],
    [b, w] = keys[i + 1],
    f = clip((t - a) / (b - a));
  function slope(j) {
    if (j < 1 || j >= keys.length - 1) return 0;
    let [p, q] = keys[j - 1],
      [u, v] = keys[j],
      [x, y] = keys[j + 1];
    let l = (v - q) / (u - p),
      h = (y - v) / (x - u);
    return l * h <= 0 ? 0 : 2 * l * h / (l + h);
  }
  return mix(v, w, ease(f)) + (b - a) * f * (1 - f) * ((1 - f) * slope(i) - f * slope(i + 1));
}
function pose(t) {
  let k = t % 50,
    p = TAU * k / 50;
  const curve = (...keys) => animate([[0, 0], [50, 0], ...keys, [149, 0], [150, 0]], t);
  const tail = curve([58, 8], [66, -5], [73, 6], [78, -10], [85, 26], [94, 20], [98, -25], [110, -19], [119, -12], [124, 16], [134, -4], [142, 3]);
  const down = curve([54, 7], [59, -7], [65, 11], [73, 1], [76, -7], [79, 17], [82, 14], [90, -14], [94, -12], [96, 3], [99, 20], [104, 10], [112, 15], [117, 24], [123, -9], [129, 6], [133, 0], [137, 8], [140, 2], [145, 3]);
  const sway = curve([56, -5], [64, 14], [70, 16], [75, 20], [79, -12], [84, -2], [92, -17], [96, 19], [100, 2], [108, 13], [117, 17], [120, 2], [125, -6], [132, 9], [139, 6], [145, 0]);
  const lean = curve([59, -3], [65, 6], [71, 5], [75, 10], [80, -5], [83, 2], [92, -9], [96, 10], [100, 3], [108, 8], [117, 9], [124, -5], [131, 6], [136, 3], [145, 0]);
  const headTilt = curve([55, 5], [59, -4], [64, 1], [71, -7], [75, -12], [79, 8], [83, 6], [88, -11], [92, -13], [96, 7], [99, 4], [103, -3], [109, 2], [115, 5], [118, 11], [121, 7], [125, -4], [129, 5], [134, -6], [137, 0], [141, -4], [146, 0]);
  const jaw = curve([55, 3], [58, -14], [63, -17], [67, -12], [70, -3], [75, -8], [78, 6], [81, 0], [84, 9], [87, -15], [96, -16], [119, -14], [123, -9], [127, 0], [130, -5], [134, 3], [136, -3], [139, 4], [142, -3], [146, 0]) + 2.4 * sin(2 * p);
  const smile = win(t, 129, 132, 137, 141);
  const close = max(win(k, 27, 29, 30, 33), win(t, 75, 77, 79, 81), win(t, 86, 89, 91, 94), win(t, 97, 100, 107, 111), win(t, 116, 118, 120, 123), smile);
  const open = max(win(k, 7, 17, 22, 36), win(t, 56, 66, 73, 80) * .89, win(t, 91, 97, 114, 126));
  const sealed = t >= 59 && t < 68 || t >= 88 && t < 123;
  const puff = max(win(t, 58, 62, 64, 69) * .31, win(t, 87, 94, 97, 124) * (.93 + .07 * cos(.87 * (t - 94))));
  const jet = win(t, 94, 97, 115, 119);
  const wiggle = sin(p * 2),
    breath = sin(p);
  const dx = 3.25 * breath + sway * .59,
    dy = 4.4 * wiggle + down;
  const nod = headTilt + 2.4 * breath + 1.6 * wiggle + jet * .64 * sin(t * 1.52);
  const base = [317 + dx + sway * .60 + breath * 3 + lean * .68, 220 + dy * 1.1 + 2 * wiggle];
  const at = (x, y) => shift(base, x - 317, y - 220, nod);
  const mouth = at(471 - 11 * puff, 164 + 4 * puff);
  const fingers = curve([61, -14], [69, -3], [77, 12], [82, 3], [92, -26], [95, -4], [98, 23], [108, 13], [117, 19], [124, -29], [129, 4], [136, -4], [146, 0]);
  const arm = -15 * win(k, 5, 16, 24, 39) + 2.5 * breath + fingers * .48 - 10 * win(t, 60, 67, 73, 81);
  const fore = -45 * win(k, 6, 16, 24, 37) + 4 * wiggle + fingers - 34 * win(t, 60, 67, 73, 81);
  const tilt = curve([61, -11], [69, -1], [78, 10], [83, -3], [92, -31], [98, 12], [113, 3], [118, 10], [123, -13], [132, -1], [141, 3]);
  const wrist = -26 * win(k, 7, 17, 22, 36) + tilt + 6 * breath - 26 * win(t, 60, 67, 73, 81);
  const farArm = curve([55, 6], [62, -7], [72, -19], [76, -14], [81, 11], [90, 18], [95, -13], [99, -26], [110, -14], [119, -2], [127, 9], [137, -8], [145, 0]) + 6 * sin(p);
  const shoulder = [285 + dx + .36 * sway, 272 + dy * .89],
    elbow = shift(shoulder, -41, 45, arm),
    hand = shift(elbow, 42, 38, fore);
  const farS = [366 + dx + .4 * sway, 289 + dy * .9];
  const look = win(t, 56, 62, 76, 80),
    watch = win(k, 10, 16, 28, 37) + win(t, 80, 85, 124, 145);
  const eyeX = 4 * sin(p) + look * 10 - watch * 6,
    eyeY = 1.6 * wiggle + look * (8 - 17 * ease((t - 63) / 11)) + watch * 3;
  return {
    t,
    dx,
    dy,
    sway,
    lean,
    down,
    tail: tail + 11 * breath + 4 * wiggle,
    base,
    nod,
    jaw,
    close,
    smile,
    open,
    sealed,
    puff,
    mouth,
    jet,
    arm,
    fore,
    wrist,
    shoulder,
    elbow,
    hand,
    farS,
    farArm,
    eyeX,
    eyeY,
    tip: at(485, 109),
    chin: at(456, 216),
    eye: at(330, 96)
  };
}
function shape(c, v, col) {
  c.beginPath();
  for (let i = 0; i < v.length; i += 2) c.lineTo(v[i], v[i + 1]);
  c.closePath();
  if (col) {
    c.fillStyle = col;
    c.fill();
  }
}
function oval(c, x, y, rx, ry, col, ang = 0) {
  c.beginPath();
  c.ellipse(x, y, rx, ry, ang, 0, TAU);
  c.fillStyle = col;
  c.fill();
}
export function createRenderer(images) {
  const image = images[0];
  const cache = Array.from({
    length: 150
  }, (_, i) => pose(i));
  function at(frame, mode = 'boucle') {
    const mod = (x, n) => x - n * floor(x / n);
    let t = mode === 'jet' ? 50 + mod(frame, 100) : mod(frame, mode === 'repos' ? 50 : 150);
    return cache[floor(t)];
  }
  function paint(c, x, sol, ms, hauteur = 324, details = true, mode = 'boucle') {
    const p = at(ms / 40, mode),
      t = p.t;
    c.save();
    c.translate(x, sol);
    c.scale(hauteur / 648, hauteur / 648);
    c.translate(-292, -522);
    c.imageSmoothingEnabled = true;
    const draw = (c, name, ox, oy, [X, Y], a = 0, sx = 1, sy = sx) => {
      let [l, b, u, v, ax, ay, w, h] = atlas.rects[name];
      c.save();
      c.translate(X, Y);
      c.rotate(a * R);
      c.scale(sx, sy);
      c.drawImage(image, l, b, u, v, ax - ox, ay - oy, w, h);
      c.restore();
    };
    const art = {
      pupil: 'oeil'
    };
    function star(x, y, z, theta = 0, col = '#fcfffe') {
      c.save();
      c.translate(x, y);
      c.rotate(theta);
      shape(c, [0, -z, .18 * z, -.21 * z, .83 * z, 0, .18 * z, .20 * z, 0, z, -.19 * z, .18 * z, -.83 * z, 0, -.17 * z, -.2 * z], col);
      c.restore();
    }
    function waterdrop(x, y, size, stretch = 1, rot = 0, wet = 1) {
      if (size < .6) return;
      c.save();
      c.globalAlpha *= wet;
      c.translate(x, y);
      c.rotate(rot);
      c.scale(size, stretch * size);
      const g = c.createLinearGradient(-.36, -1, .38, 1);
      for (let [d, col] of [[0, '#dcffffee'], [.18, '#60d6ffcc'], [.44, '#2481ddd4'], [.72, '#064797cf'], [.88, '#3dd6ffeb'], [1, '#e1fffff9']]) g.addColorStop(d, col);
      oval(c, 0, .03, 1.05, 1.03, '#03256099');
      oval(c, 0, 0, 1, 1, g);
      oval(c, -.27, -.55, .37, .17, '#eeffff', -.39);
      oval(c, .37, .57, .34, .087, '#94f8ff', -.56);
      if (size > 7) oval(c, -.53, -.18, .11, .11, '#ddffff');
      c.restore();
    }
    function bubble(x, y, rad, angle) {
      if (rad < .4) return;
      c.save();
      c.translate(x, y);
      c.rotate(angle);
      c.scale(rad * (1 + .04 * cos(t * 1.1)), rad * (1 + .055 * sin(.88 * t)));
      const air = c.createRadialGradient(.1, .04, .05, .024, 0, 1);
      for (let [v, k] of [[0, '#488abc0b'], [.55, '#56dcff2c'], [.78, '#065dc26d'], [.91, '#63dcfe9a'], [.975, '#e1fcff'], [1, '#68e6ffba']]) air.addColorStop(v, k);
      oval(c, 0, 0, 1, 1, air);
      const arc = (v, a, b, col, l) => {
        c.strokeStyle = col;
        c.lineWidth = l;
        c.lineCap = 'round';
        c.beginPath();
        c.arc(0, 0, v, a, b);
        c.stroke();
      };
      arc(.83, 3.54, 4.87, '#d7faffae', .12);
      arc(.79, 4.55, 5.15, '#feccb7c4', .061);
      arc(.82, .53, 1.50, '#83fff9', .078);
      arc(.85, 1.50, 2.1, '#bd9fffbd', .14);
      arc(.76, .55, .88, '#f1ffff', .05);
      oval(c, -.43, -.56, .247, .131, '#fbffff', -.55);
      oval(c, -.635, -.30, .078, .084, '#ffffff');
      oval(c, .34, .45, .16, .063, '#82ffff9a', -.45);
      oval(c, .53, -.53, .1, .049, '#e5ffffce', .44);
      c.restore();
    }
    c.save();
    c.translate(292, 518);
    c.scale(208, 19);
    let g = c.createRadialGradient(0, 0, .02, 0, 0, 1);
    g.addColorStop(0, '#000520cf');
    g.addColorStop(.63, '#071021a4');
    g.addColorStop(1, '#0c112000');
    c.fillStyle = g;
    c.fillRect(-1, -1, 2, 2);
    c.restore();
    if (details) {
      for (let j = 0; j < 2; j++) {
        const u = (t + 31 * j) % 50 / 50;
        c.save();
        c.globalAlpha *= sin(PI * u) * .64;
        c.lineWidth = 1.6;
        c.strokeStyle = '#7ed6fa';
        c.beginPath();
        c.ellipse(237 + j * 131, 519, 32 + 74 * u, 5 + 9 * u, 0, .17, PI - .15);
        c.stroke();
        c.restore();
      }
    }
    draw(c, 'bras2', 366, 289, p.farS, p.farArm);
    c.drawImage(image, t % 15 * 180, floor(t / 15) * 152, 180, 152, 0, 156, 450, 380);
    draw(c, 'bras', 285, 272, p.shoulder, p.arm);
    draw(c, 'avant', 244, 317, p.elbow, p.fore);
    draw(c, 'main' + r(p.open * 10), 286, 355, p.hand, p.wrist);
    c.save();
    c.translate(...p.base);
    c.rotate(p.nod * R);
    c.translate(-317, -220);
    if (p.sealed) draw(c, 'bouche' + r(14 * p.puff), 0, 0, [0, 0]);else if (abs(p.jaw) < .20) draw(c, 'visage', 0, 0, [0, 0]);else {
      shape(c, [270, 135, 334, 138, 395, 137, 422, 161, 378, 185, 334, 185, 305, 177, 279, 194], '#0a0517');
      draw(c, 'bas', 283, 161, [283, 161], p.jaw);
      draw(c, 'crane', 0, 0, [0, 0]);
    }
    function drawEye(c, art, p) {
      const {
        eyeX,
        eyeY,
        close
      } = p;
      const reflected = [330 + eyeX, 90 + eyeY];
      if (close < .68) draw(c, art.pupil, 330, 90, reflected, 0, 1, 1 - close * 1.1);
      if (close < .05) return;
      let e = close;
      c.save();
      c.translate(331, 99);
      c.beginPath();
      c.ellipse(0, 0, 36, 35, 0, 0, PI * 2);
      c.clip();
      const top = -42 + 46 * e,
        bot = 42 - 38 * e,
        arc = (p.smile || win(p.t, 96, 99, 107, 112)) * .67 + .22;
      const g = c.createLinearGradient(-32, -22, 27, 19);
      g.addColorStop(0, '#1d3765');
      g.addColorStop(.4, '#3f7db7');
      g.addColorStop(.65, '#559ed2');
      g.addColorStop(.83, '#34699e');
      g.addColorStop(1, '#213d6a');
      const seam = (h, a) => {
        c.lineTo(41, h + 12 * a);
        c.quadraticCurveTo(0, h - 31 * a, -41, h + 12 * a);
      };
      c.beginPath();
      c.moveTo(-44, -40);
      c.lineTo(44, -40);
      seam(top, arc * e);
      c.closePath();
      c.fillStyle = g;
      c.fill();
      c.beginPath();
      c.moveTo(-44, 40);
      c.lineTo(44, 40);
      seam(bot - 1, arc * e);
      c.closePath();
      c.fill();
      c.strokeStyle = '#09132e';
      c.lineWidth = 5 + 3 * e;
      c.lineCap = 'round';
      c.beginPath();
      c.moveTo(41, top + 12 * arc * e);
      c.quadraticCurveTo(0, top - 31 * arc * e, -41, top + 12 * arc * e);
      c.stroke();
      if (e > .75) {
        c.fillStyle = '#78c9f188';
        c.fillRect(-8, top - 20, 14, 2.9);
        c.fillRect(-15, top - 17, 6, 2.9);
      }
      c.restore();
    }
    drawEye(c, art, p);
    c.restore();
    // Il relâche d’abord une bulle, et la suit du regard.
    if (t >= 60 && t < 76) {
      const u = ease((t - 60) / 6),
        v = clip((t - 65) / 10);
      const s = 42 * u * (1 + .079 * sin(t * .71));
      const bx = mix(p.mouth[0] + s * .82, 526, ease(v)) + 54 * sin(PI * v);
      const by = mix(p.mouth[1], 71, ease(v)) - 8 * sin(PI * v);
      bubble(bx, by, s, .18 * sin(t * .43));
      if (details && t > 64) star(bx + s * .68, by - s * .57, 6 + 6 * sin(PI * v), .16 * t);
    }
    if (t >= 76 && t < 85) {
      const u = (t - 76) / 9;
      c.save();
      c.globalAlpha *= 1 - u * u;
      for (let n = 0; n < 16; n++) {
        let a = n * 2.399,
          dist = 39 + (38 + 102 * hash(n, 16)) * (1 - (1 - u) ** 1.72);
        let x = 526 + dist * cos(a),
          y = 71 + dist * .86 * sin(a) + 91 * u * u;
        waterdrop(x, y, (2.3 + 4.4 * hash(n, 37)) * (1 - u), 1.25, a + 1.57);
        if (details && n % 4 === 0) star(x - 8, y + 13, 11 * sin(PI * u), .3 * n);
      }
      if (t < 79) star(517, 71, 24 - 8 * (t - 76), .2);
      c.restore();
    }
    if (images[1] && t >= 95 && t < 127) {
      const f = t - 95;
      c.save();
      c.imageSmoothingEnabled = false;
      c.drawImage(images[1], f % 8 * 384, floor(f / 8) * 216, 384, 216, -185, -62, 1152, 648);
      c.restore();
    }
    if (details && t > 111) {
      for (let n = 0; n < 26; n++) {
        const f = t - 112 - floor(9 * hash(n, 42));
        if (f < 0 || f > 28) continue;
        const u = f / 28,
          ratio = hash(n, 938),
          z = 5 + 19 * ratio ** 2;
        const opacity = win(f, -1, 2, 14, 28);
        const X = -145 + 1060 * hash(n, 31) + 4 * sin(.21 * f + n);
        if (X > 237 && X < 475) continue;
        const speed = f * f * (.19 + ratio * .41);
        const Y = -23 + 454 * hash(n, 60) + speed;
        c.save();
        c.globalAlpha *= opacity * .87;
        if (f > 4 && z > 11) {
          c.strokeStyle = '#99e7ff45';
          c.lineCap = 'round';
          c.lineWidth = .76 * z;
          c.beginPath();
          c.moveTo(X, Y);
          c.quadraticCurveTo(X + 5, Y - .25 * speed, X - 2, Y - min(z * 5.4, speed));
          c.stroke();
        }
        waterdrop(X, Y, z * (1 - .46 * u), 1 + .45 * u + .15 * cos(n + f * .79), .08 * sin(f * .14 + n));
        if (z > 19 && f < 6) star(X - z * .52, Y - z * .7, 15 * sin(f * PI / 6));
        c.restore();
      }
      for (const start of [118, 124]) {
        const f = t - start;
        if (f < 1 || f >= 20) continue;
        const [X, Y] = at(min(start + 4, t)).chin,
          dy = 2.14 * max(0, f - 4) ** 2;
        if (Y + dy < 519) waterdrop(X + f * 1.2, Y + dy, 8 * ease(f / 4), 1.35);else {
          c.save();
          c.globalAlpha *= clip((20 - f) / 4);
          c.beginPath();
          c.ellipse(X + 20, 520, 14 + 9 * max(0, f - 15), 2 + max(0, f - 15), 0, 0, TAU);
          c.strokeStyle = '#a1edff';
          c.lineWidth = 2;
          c.stroke();
          c.restore();
        }
      }
      if (t > 129 && t < 140) star(p.eye[0] + 52, p.eye[1] - 31 - (t - 130) * 1.6, 20 * sin((t - 130) * PI / 10), .09 * (t - 130));
    }
    c.restore();
  }
  return (ctx, frame, special) => paint(ctx, 0, 0, frame * 40, 648, true, special ? 'jet' : 'repos');
}
