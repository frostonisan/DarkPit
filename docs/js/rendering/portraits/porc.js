// The Dark Pit · Porc des bas-fonds · Canvas 2D
// Adapté du module fourni porc-des-bas-fonds.js pour le Codex. Les poses sont partagées,
// la texture et le temps de lecture restent la responsabilité de la vue.
const atlas = {
  "edge": [[-24.5, 48.5], [-1.5, 51.5], [16.5, 51.5], [32.5, 46.5], [37.5, 43.5], [42.5, 39.5], [50.5, 32.5]],
  "rects": {
    "corps": [2, 2, 300, 290, -135, -178],
    "crane": [306, 2, 251, 276, -58, -141],
    "oreille": [2, 296, 130, 197, -67, -172],
    "oreilleLoin": [136, 296, 137, 158, -52, -104],
    "flanc": [277, 296, 115, 139, -71, -78],
    "bajoue": [2, 497, 200, 129, -51, -33],
    "patteD": [206, 497, 62, 123, -31, -95],
    "groin": [272, 497, 111, 98, -55, -46],
    "patteC": [387, 497, 78, 97, -43, -68],
    "patteG": [469, 497, 75, 96, -43, -68],
    "museau": [2, 630, 88, 83, -22, -31],
    "plis": [94, 630, 62, 64, -32, -28],
    "queue": [160, 630, 75, 56, -69, -39],
    "narineD": [239, 630, 40, 55, -19, -28],
    "narineG": [283, 630, 35, 54, -17, -28],
    "defense": [322, 630, 27, 42, -15, -27],
    "oeil": [353, 630, 31, 31, -15, -16],
    "oeilLoin": [388, 630, 24, 23, -12, -12],
    "effort": [86, 730, 50, 16, 15, 28],
    "plisYeux": [140, 730, 41, 30, -23, -15]
  },
  "gaz": {
    "x": 580,
    "y": 2,
    "w": 100,
    "h": 104,
    "pasX": 110,
    "pasY": 106,
    "colonnes": 4,
    "poses": 40
  }
};
export const draw = createRenderer();

function createRenderer() {
  const {
      cos,
      sin,
      PI,
      min,
      max,
      hypot,
      floor,
      abs,
      round,
      exp,
      atan2
    } = Math,
    R = PI / 180,
    T = PI * 2;
  const clip = t => max(0, min(1, t)),
    ease = t => clip(t) ** 2 * (3 - 2 * clip(t)),
    mix = (a, b, t) => a + (b - a) * t;
  const win = (t, a, b, c, d) => ease((t - a) / (b - a)) * ease((d - t) / (d - c));
  const shift = ([x, y], vx, vy, deg = 0) => [x + vx * cos(deg * R) - vy * sin(deg * R), y + vx * sin(deg * R) + vy * cos(deg * R)];
  const mod = (a, b) => a - b * floor(a / b);
  // Courbe cyclique à vitesse continue.

  function curve(rows) {
    const n = rows.length - 1,
      span = rows[n][0];
    const tangents = rows.map(([t, v], i) => {
      const l = rows[i === 0 ? n - 1 : i - 1],
        r = rows[i === n ? 1 : i + 1];
      const a = (v - l[1]) / (t - l[0] + (i === 0 ? span : 0)),
        b = (r[1] - v) / (r[0] - t + (i === n ? span : 0));
      return a * b <= 0 ? 0 : 2 * a * b / (a + b);
    });
    return time => {
      const t = mod(time, span);
      let i = 0;
      while (i < n - 1 && t >= rows[i + 1][0]) i++;
      const dt = rows[i + 1][0] - rows[i][0],
        u = (t - rows[i][0]) / dt;
      return mix(rows[i][1], rows[i + 1][1], u * u * (3 - 2 * u)) + dt * u * (1 - u) * ((1 - u) * tangents[i] - u * tangents[i + 1]);
    };
  }
  const breaths = [[1, 3.8, 4.35, 7, .98], [7.2, 9.25, 9.8, 12.4, .84], [16, 18.75, 19.5, 23, .68], [23.25, 26.8, 27.7, 31.8, 1], [42.4, 45.4, 46, 48.5, .75], [48.7, 51.25, 51.65, 54, 1], [54.1, 56.15, 56.7, 59.2, .89]];

  function inhale(u) {
    const f = mod(u, 60);
    let v = 0;
    for (const [a, b, c, d, w] of breaths) if (f > a && f < d) v += win(f, a, b, c, d) * w;
    return v;
  }
  const explore = curve([[0, .19], [6, .39], [10, .31], [16, -.28], [21, -.81], [26, -1], [30, -.95], [36, -.48], [40, -.12], [45, .64], [51, 1], [55, .93], [60, .19]]);
  const twitch = curve([[0, 0], [30, 0], [33, 8], [36.3, -39], [37.4, -37], [40, 11.3], [42.3, -10.4], [45, 3.1], [48.6, 0], [60, 0]]);
  const raise = curve([[0, 0], [6, -4], [10, -5], [15, 9], [24, 0], [84, 0], [91, 5], [101, -7.2], [106, -4], [113, 1.3], [120, 0]]);
  const listen = curve([[0, 4.5], [5, 4], [12, 7], [20, 5], [26, 3], [30, 7], [35.8, 31], [38, 27], [44, 6], [51, 4], [56, 3.7], [60, 4.5]]);
  // La seconde partie se joue après le pistage. Pose, effort, détente et regard.
  const chin = curve([[0, 0],
    [104, 0],
    [110, -2.5],
    [116, 6.6],
    [119, 5],
    [126, 10.5],
    [127.5, 11],
    [130, -7.2],
    [132, -5.7],
    [136, 3.8],
    [141, 1.1],
    [146, -3.8],
    [155, -2.9],
    [164, -4.4],
    [171, -2],
    [178, 0],
    [180, 0]]);
  const tension = curve([[0, 0], [107, 0], [112, .2], [117, .79], [119.5, .57], [124, 1], [127.5, 1.07], [130, 0], [180, 0]]);
  const snap = curve([[0, 0], [127.2, 0], [129.9, 1], [132, .6], [135, -.28], [139, .13], [143, -.04], [147, 0], [180, 0]]);
  const flick = curve([[0, 0], [107, 0], [113, -7], [119, -16], [126, -26], [127.7, -23], [131.7, 15], [135.2, -10], [139, 6], [143, -2], [148, 0], [180, 0]]);
  const lift = curve([[0, 0], [111, 0], [119, 11], [122, 8], [127, 37], [129.5, 44], [133, 30], [136, 32], [140, 12], [144, 19], [149, -6], [154, 2], [160, 0], [180, 0]]);

  function posture(t) {
    const g = win(t, 8, 24, 84, 103);
    const v = t < 24 ? mod(-0.52 * (1 - exp((t - 24) / .52)), 60) : t > 84 ? .9 * (1 - exp((84 - t) / .9)) : mod(t - 24, 60),
      p = t * T / 60;
    const pulse = win(t, 19, 24, 84, 89);
    const search = explore(v) * g,
      air = inhale(v) * pulse,
      lag = inhale(v - 1.6) * pulse,
      lag2 = inhale(v - 3) * pulse;
    const force = tension(t),
      kick = snap(t),
      jolt = snap(t - 1.6);
    const tight = win(t, 111, 115, 130, 135),
      closed = win(t, 109, 112, 137, 141);
    const turn = win(t, 137, 146, 168, 178),
      look = win(t, 138, 143.5, 171, 177),
      settle = win(t, 144, 151, 168.5, 177);
    const shake = win(t, 115, 121, 127, 129) * sin((t - 120) * 2.12);
    const breath = cos(2 * p - .53),
      lean = raise(Math.min(t, 120)) + chin(t) + .78 * shake;
    const cloud = t >= 127 && t < 167 ? t - 127 : -1;
    const shiftX = 35 * g + 18.5 * search + 1.25 * sin(2 * p) + 2.5 * air + 5.5 * force + 17.5 * kick + shake * 1.6 - 5 * turn;
    const alpha = (1 - g) * (1.12 * sin(2 * p) + lean) + g * (30.9 - 3.85 * search - .157 * listen(v)) + 1.6 * air - .66 * lag - 1.7 * turn;
    const padAngle = alpha * .78 + g * 1.1 + 3.1 * air - 1.9 * lag + sin(2 * p + .2) * 1.5;
    const nx = 1 + .057 * air + .017 * lag + .012 * breath + .02 * g + .052 * force + .08 * turn + .033 * jolt,
      ny = 1 - .077 * air - .026 * lag + .01 * breath - .048 * force + .021 * turn;
    const local = [181 + 3.5 * air + 6 * search + 4 * g - 24 * turn - 5.8 * force + 3.5 * jolt, 34 + 12 * g - 3.7 * air + 3.2 * lag + breath * 1.3 - 7 * settle + 3.4 * force - 2.2 * jolt];
    const offset = shift([0, 0], ...local, alpha);
    // Le bord réel du sprite détermine la hauteur de contact avec le sol.
    let reach = -Infinity;
    for (let [x, y] of atlas.edge) reach = max(reach, x * nx * sin(padAngle * R) + y * ny * cos(padAngle * R));
    const distance = max(1.15, (listen(v) + 4) * (1 - .95 * air) + 2 * lag - 1.65 * air);
    const restY = 226 + breath * 2.7 + .61 * lean + 20 * force - 11 * kick + 1.6 * shake + 1.9 * turn;
    const skull = [216 + shiftX, mix(restY, 441 - reach - distance - offset[1], g)];
    const pad = shift(skull, ...local, alpha);
    const bridge = shift(skull, 110 - 5 * turn, 6 - 3 * settle, alpha);
    const frontEar = shift(skull, -36, -54, alpha),
      farEar = shift(skull, 137 + 5.5 * turn, -103 + 3 * turn, alpha);
    const earAngle = alpha + g * (twitch(v) - .31 * alpha) + 2.2 * (1 - g) * sin(p - .55) - .4 * lean + 2 * (lag2 - air) + flick(t) - 4.5 * turn;
    const shoulder = shift(skull, -1, 24 + 2.55 * lag - 1.35 * air + 2 * g - 4 * settle + 7 * force + 4 * jolt, alpha);
    const truffleEye = shift(skull, 50 - 3 * turn, -12, alpha),
      backEye = shift(skull, 165 + 1.2 * turn, -24, alpha);
    const blink = win(t, 10, 11.7, 12.35, 14) + win(t, 97.6, 99.2, 100.6, 103.3);
    const lids = max(blink, closed, .19 * air + .66 * win(v, 24.3, 26.7, 27.3, 29.4) * g, .34 * win(v, 49, 50, 51.6, 53) * g);
    const glance = win(t, 2, 6, 17, 22) + .56 * win(t, 103, 107, 110, 113);
    const weight = win(t, 10, 24, 84, 106);
    const rib = [183 + 9 * weight + 6.6 * search + 2.85 * lag + 1.6 * sin(p * 2) - 4.7 * force + 10 * kick + 1.2 * shake, 288 + 6 * weight - 1.74 * breath + 1.7 * lag - .88 * lag2 + 19 * force - 11 * kick + 2 * jolt + 1.05 * shake];
    const bellyX = 1.029 + .052 * weight + .025 * breath + .026 * lag + .014 * lag2 + .111 * force - .049 * kick + .022 * jolt;
    const bellyY = 1 - .025 * weight + .012 * breath - .013 * lag - .078 * force + .025 * kick - .021 * jolt;
    const roll = 3.1 * weight + 1.8 * search + .6 * sin(2 * p - 1) + 1.2 * force + 3.5 * kick;
    const skin = (x, y) => shift(rib, (x - 183) * bellyX, (y - 288) * bellyY, roll);
    const tail = skin(69, 331 - 12 * force - 5 * kick);
    const tailAngle = roll + 3 * sin(3 * p + .42) + g * 5 * sin(5 * p) + g * (10.3 * win(v, 32, 36, 37, 42) - 5.8 * win(v, 40, 42, 44, 47)) + lift(t) + 1.2 * shake;
    const eyes = [truffleEye, backEye];
    return {
      g,
      v,
      p,
      air,
      lag,
      lag2,
      search,
      breath,
      alpha,
      nx,
      ny,
      padAngle,
      pad,
      skull,
      frontEar,
      farEar,
      earAngle,
      shoulder,
      eyes,
      lids,
      glance,
      weight,
      rib,
      bellyX,
      bellyY,
      roll,
      tail,
      tailAngle,
      bridge,
      force,
      kick,
      jolt,
      tight,
      closed,
      turn,
      look,
      settle,
      cloud,
      distance: 441 - reach - pad[1]
    };
  }
  const loop = Array.from({
    length: 180
  }, (_, i) => posture(i));
  // Le pistage (24 à 83) retrouve la même pose à 84. On reprend
  // la fin du cycle, puis sa descente initiale avant le pistage suivant.

  function paint(c, image, frame, special) {
    const t = special ? (84 + frame) % 180 : 24 + frame;
    const a = loop[t];
    const {
      g,
      v,
      air,
      lag,
      lag2,
      search,
      breath,
      alpha,
      nx,
      ny,
      padAngle,
      pad,
      skull,
      frontEar,
      farEar,
      earAngle,
      shoulder,
      eyes,
      lids,
      glance,
      weight,
      rib,
      bellyX,
      bellyY,
      roll,
      tail,
      tailAngle,
      bridge,
      force,
      kick,
      jolt,
      tight,
      closed,
      turn,
      look,
      settle,
      cloud
    } = a;
    c.save();
    c.translate(-250, -441);
    c.imageSmoothingEnabled = true;
    function part(idx, [x, y], angle = 0, sx = 1, sy = sx) {
      const [l, v, w, H, i, j] = atlas.rects[idx];
      c.save();
      c.translate(x, y);
      c.rotate(angle * R);
      c.scale(sx, sy);
      c.drawImage(image, l, v, w, H, i, j, w, H);
      c.restore();
    }
    function fill(nodes, col) {
      c.fillStyle = col;
      c.beginPath();
      for (let j = 0; j < nodes.length; j += 2) c.lineTo(nodes[j], nodes[j + 1]);
      c.closePath();
      c.fill();
    }
    function oval(x, y, rx, ry, col, angle = 0) {
      c.beginPath();
      c.ellipse(x, y, rx, ry, angle * R, 0, T);
      c.fillStyle = col;
      c.fill();
    }
    function shade(x, y, r, b, opacity) {
      c.save();
      c.translate(x, y);
      c.scale(r, b);
      c.globalAlpha *= opacity;
      const gradient = c.createRadialGradient(0, 0, .1, 0, 0, 1);
      gradient.addColorStop(0, '#100818');
      gradient.addColorStop(.59, '#100818c4');
      gradient.addColorStop(1, '#10081800');
      c.fillStyle = gradient;
      c.fillRect(-1, -1, 2, 2);
      c.restore();
    }
    shade(228, 439, 202, 25, .75);
    shade(226, 439, 135, 13, .74);
    shade(pad[0] - 8 * g, 441, 83, 12, .06 + .62 * g * clip(1.1 - a.distance / 48));
    for (let x of [133, 217, 298]) shade(x, x === 217 ? 441 : 436, 36, 8, .95);
    // Les trois sabots visibles restent posés. Les plis compriment la naissance des pattes.
    for (const [id, x, y, f] of [['patteD', 298, 411, 1], ['patteG', 135, 411, 0], ['patteC', 217, 415, .7]]) {
      c.save();
      c.translate(x, y + 24);
      c.transform(1, 0, -.12 * weight - .055 * search + .04 * force - .065 * kick, 1 - .085 * force + .052 * kick, 0, 0);
      part(id, [0, -24], 0, 1 + .048 * f * weight + .08 * force, 1);
      c.restore();
    }
    if (cloud >= 0) {
      const i = floor(cloud),
        b = atlas.gaz;
      c.save();
      c.imageSmoothingEnabled = false;
      c.drawImage(image, b.x + i % b.colonnes * b.pasX, b.y + floor(i / b.colonnes) * b.pasY, b.w, b.h, -222, 93, 3 * b.w, 3 * b.h);
      c.restore();
    }
    if (kick > 0) oval(133 + 4 * kick, 356, 39, 39, '#000009', 20);
    const tailRoot = tail[0] - 11 * force - 16 * max(0, kick) - abs(lift(t)) * .21;
    if (tailRoot < tail[0] - .1) fill([tailRoot - 4, tail[1] - 3, tail[0] + 7, tail[1] - 9, tail[0] + 7, tail[1] + 4, tailRoot - 4, tail[1] + 7], '#000009');
    part('queue', [tailRoot, tail[1]], tailAngle, 1 + .15 * force + .29 * max(kick, 0), 1);
    oval(286 + 6 * weight, 336, 47, 63, '#000009', 20);
    c.save();
    c.translate(...rib);
    c.rotate(roll * R);
    c.scale(bellyX, bellyY);
    part('corps', [0, 0]);
    part('flanc', [-36 + 2.7 * lag - 6 * force, -18 + 3.6 * lag2 + 5 * jolt], -g * 4.8, 1 + .14 * g + .04 * lag + .18 * force, 1 - .028 * lag2 - .13 * force);
    part('plis', [27 + weight * 6, 82 - 2.2 * lag + 4 * weight], -roll, 1 + .14 * weight, 1 - .08 * weight - .036 * lag - .18 * force);
    c.restore();
    part('oreilleLoin', farEar, alpha + force * 18 - 4 * jolt + 6 * turn);
    part('crane', skull, alpha);
    part('bajoue', shoulder, alpha - 1.7 * lag2 + 1.25 * lag, 1 + .043 * lag - .017 * air + .094 * force + .037 * jolt + .032 * settle, 1 + .047 * lag2 - .048 * settle + .037 * force);
    part('oreille', frontEar, earAngle);
    const eyeDir = [7.8 - 4 * g + 7 * search, -3 + 12 * g + 9 * glance + air * 2.6];
    for (let i = 0; i < 2; i++) {
      const [x, y] = eyes[i],
        e = i ? .54 : 1;
      c.save();
      c.translate(x, y);
      c.rotate(alpha * R);
      c.scale(e, e);
      const eyeClose = clip(lids * (i ? .95 + .05 * closed : 1));
      if (eyeClose < .96) {
        const direct = [mix(eyeDir[0], i ? -10.2 : -6, look), mix(eyeDir[1], (i ? -9 : 1) - 3 * settle, look)];
        part(i ? 'oeilLoin' : 'oeil', direct, 0, (1 + .26 * look) / e, (1 + .26 * look) * (1 - eyeClose) / e);
        if (look > .01) {
          c.save();
          c.globalAlpha *= look;
          c.fillStyle = '#b8dbec';
          c.fillRect(direct[0] + 13, direct[1] + 13, 5, 5);
          c.fillStyle = '#fbffff';
          c.fillRect(direct[0] - 7, direct[1] - 9, 8, 7);
          c.restore();
        }
      }
      if (eyeClose > .005) {
        c.save();
        c.beginPath();
        c.ellipse(0, 0, 44.7, 42.4, 0, 0, T);
        c.clip();
        const f = eyeClose,
          y0 = -45 + 48 * f,
          y1 = 45 - 41 * f;
        const tint = c.createLinearGradient(-18, -28, 8, 2);
        tint.addColorStop(0, '#2e1226');
        tint.addColorStop(.5, '#73354a');
        tint.addColorStop(.83, '#592334');
        tint.addColorStop(1, '#482034');
        c.beginPath();
        c.moveTo(-50, -45);
        c.lineTo(50, -45);
        c.lineTo(50, y0 - 10 * f);
        c.quadraticCurveTo(0, y0 + 10 * f, -50, y0 - 10 * f);
        c.closePath();
        c.fillStyle = tint;
        c.fill();
        if (f > .38) {
          c.fillStyle = '#944859';
          c.fillRect(-18, y0 - 14, 13, 3);
          c.fillRect(-24, y0 - 17, 6, 3);
          c.fillRect(1, y0 - 14, 6, 2);
        }
        c.beginPath();
        c.moveTo(-50, 44);
        c.lineTo(50, 44);
        c.lineTo(50, y1 - 9 * f);
        c.quadraticCurveTo(0, y1 + 12 * f, -50, y1 - 9 * f);
        c.closePath();
        c.fillStyle = '#39172c';
        c.fill();
        c.strokeStyle = '#0a0311';
        c.lineWidth = 5;
        c.beginPath();
        c.moveTo(-50, y0 - 10 * f);
        c.quadraticCurveTo(0, y0 + 10 * f, -50, y0 - 10 * f);
        c.stroke();
        // Les paupières se plissent et rougissent pendant la poussée.
        if (tight > 0) {
          c.save();
          c.globalAlpha *= tight;
          c.fillStyle = '#753341';
          c.fillRect(-50, -45, 100, 95);
          oval(i ? -11 : 13, 20, 45, 20, '#542238');
          oval(0, -29, 41, 20, '#934450');
          const m = i ? -1 : 1;
          c.scale(m, 1);
          c.save();
          c.imageSmoothingEnabled = false;
          part('plisYeux', [0, 0], 0, 2);
          c.restore();
          c.restore();
        }
        c.restore();
      }
      c.restore();
    }
    c.save();
    c.translate(...skull);
    c.rotate(alpha * R);
    if (force > .01 || settle > .01) {
      c.save();
      c.globalAlpha *= min(.93, force * .84 + settle * .71);
      const flush = c.createRadialGradient(8, 41, 1, 8, 41, 34);
      flush.addColorStop(0, '#ff746f');
      flush.addColorStop(.7, '#ed4e54aa');
      flush.addColorStop(1, '#ed4e5e00');
      c.fillStyle = flush;
      c.fillRect(-29, 8, 72, 65);
      for (const x of [-7, 4, 15]) fill([x, 35, x + 4, 35, x + 1, 46, x - 4, 46], '#ad354b');
      c.restore();
    }
    if (tight > .01) {
      c.save();
      c.globalAlpha *= tight;
      c.save();
      c.imageSmoothingEnabled = false;
      part('effort', [0, 0], 0, 2);
      c.restore();
      c.restore();
    }
    c.restore();
    part('defense', shift(skull, 89 - 9 * turn, 47 + 2 * lag - 6 * settle, alpha), alpha - 1 * lag, 1 - .09 * settle);
    const dir = atan2(pad[1] - bridge[1], pad[0] - bridge[0]) / R - 21.51;
    const span = hypot(pad[1] - bridge[1], pad[0] - bridge[0]) / 76.33;
    c.save();
    c.translate(...bridge);
    c.rotate((dir + 21.51) * R);
    c.scale(span, 1 + .037 * air);
    part('museau', [0, 0], -21.51);
    c.restore();
    c.save();
    c.translate(...pad);
    c.rotate(padAngle * R);
    c.scale(nx, ny);
    part('groin', [0, 0]);
    const inhaleLeft = inhale(v + .19) * g,
      inhaleRight = inhale(v - .22) * g;
    part('narineG', [-16 - .6 * air, 4 - .9 * air], -2 * air, .92 + .23 * inhaleLeft - .105 * lag + .06 * breath + .10 * force - .128 * turn, .91 + .16 * air - .05 * lag + .035 * breath + .06 * force - .032 * turn);
    part('narineD', [26 + .6 * air, 4 - .6 * air], 1.6 * air, .92 + .23 * inhaleRight - .105 * lag + .06 * breath + .10 * force - .128 * turn, .91 + .16 * air - .05 * lag + .035 * breath + .06 * force - .032 * turn);
    c.restore();
    // Quelques grains de terre emportés par chaque inspiration.
    if (g === 1) for (const [start,,, stop, size] of breaths) {
      const phase = (v - start) / (stop - start);
      if (phase <= 0 || phase >= 1) continue;
      c.save();
      for (let j = 0; j < 5; j++) {
        const u = clip(phase * 1.52 - j * .111);
        if (u <= 0 || u >= 1) continue;
        const side = j % 2 ? 1 : -1,
          offset = j * 1.618;
        const x = pad[0] + side * mix(68 + 19 * cos(offset), j % 2 ? 35 : 25, u) - 9;
        const y = mix(438, pad[1] + (side < 0 ? 15 : 32), u * u) - (7 + 5 * cos(offset)) * sin(u * PI);
        const w = j === 0 || j === 3 ? 4 : 2.6;
        c.globalAlpha = g * size * min(1, sin(PI * u) * 1.6);
        c.fillStyle = '#5e3328';
        c.fillRect(round(x), round(y), w + 1, w + 1);
        c.fillStyle = j % 2 ? '#ffcd82' : '#df9f66';
        c.fillRect(round(x), round(y) - 1, w, w - 1);
      }
      c.restore();
    }
    c.restore();
  }
  return paint;
}
