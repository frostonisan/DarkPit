// The Dark Pit · Cloporte commun · Canvas 2D
const atlas = {
  "W": 512,
  "H": 328,
  "rects": {
    "coque": [2, 2, 316, 200, -152, -145],
    "queueA": [322, 2, 81, 95, -50, -51],
    "tête": [407, 2, 97, 92, -14, -65],
    "queueB": [2, 206, 72, 75, -45, -42],
    "trompeA": [78, 206, 53, 53, -20, -9],
    "queueC": [135, 206, 89, 51, -50, -24],
    "trompeD": [228, 206, 21, 46, -11, -5],
    "mâchoire": [253, 206, 54, 42, -6, -6],
    "tibia0": [311, 206, 23, 42, -12, -7],
    "tibia1": [338, 206, 21, 41, -10, -7],
    "tibia2": [363, 206, 22, 41, -9, -7],
    "trompeB": [389, 206, 39, 40, -19, -11],
    "cuisse2": [432, 206, 26, 40, -17, -7],
    "cuisse3": [462, 206, 25, 40, -8, -6],
    "tibia3": [2, 285, 23, 40, -14, -7],
    "cuisse0": [29, 285, 41, 39, -32, -8],
    "cuisse1": [74, 285, 33, 38, -25, -6],
    "tibiaFond": [111, 285, 22, 33, -11, -7],
    "œil": [137, 285, 32, 32, -16, -16],
    "trompeC": [173, 285, 28, 27, -12, -8],
    "griffeA": [205, 285, 30, 27, -9, -2],
    "piedFond": [239, 285, 41, 25, -14, -3],
    "pied": [284, 285, 25, 22, -13, -4],
    "griffeB": [313, 285, 31, 22, -7, -4]
  }
};

// The Dark Pit — Cloporte commun
// Plan de travail 544 × 324, appui du premier plan à (240,252).
export function createRenderer(images) {
  const image = images[0];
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
      atan2,
      sqrt
    } = Math,
    R = PI / 180,
    T = PI * 2;
  const clip = t => max(0, min(1, t)),
    ease = t => clip(t) ** 2 * (3 - 2 * clip(t)),
    mix = (a, b, t) => a + (b - a) * t;
  const win = (t, a, b, c, d) => ease((t - a) / (b - a)) * ease((d - t) / (d - c));
  const shift = ([x, y], vx, vy, deg = 0) => [x + vx * cos(deg * R) - vy * sin(deg * R), y + vx * sin(deg * R) + vy * cos(deg * R)];
  const polar = (p, l, d) => shift(p, l, 0, d);
  const fract = x => x - floor(x),
    deg = (a, b) => atan2(b[1] - a[1], b[0] - a[0]) / R;
  // Les silences séparent les deux éclats et le dernier petit hoquet.
  const syllabes = [[7, 10, 10.7, 12, .31], [13, 15, 15.2, 16.3, .24], [21, 25.7, 27.7, 29.3, .96], [29.5, 31.5, 32.2, 33.6, .7], [34, 36.4, 37.3, 38.8, .85], [39, 40.5, 41, 42.4, .51], [42.7, 44, 44.5, 45.7, .34], [53, 56.5, 59.7, 61.1, 1], [61.3, 63.3, 64.7, 65.9, .78], [66.1, 68.6, 69.5, 70.6, .93], [70.8, 72.7, 73.6, 75, .7], [75.4, 77.5, 78.4, 79.7, .82], [80, 81.4, 81.9, 83.5, .52], [84, 85.3, 86.1, 87.7, .42], [99.2, 101.5, 102.8, 104.1, .64], [104.2, 105.5, 105.6, 106.9, .22]];
  function laugh(t) {
    let L = 0;
    for (let [a, b, c, d, q] of syllabes) if (t > a && t < d) L += win(t, a, b, c, d) * q;
    return L;
  }
  function motion(t, walk) {
    const h = walk ? 0 : win(t, 19, 25, 40, 47) + win(t, 51, 57, 79, 90);
    const ha = walk ? 0 : laugh(t),
      bounce = walk ? 0 : laugh(t - 1.6);
    const squeeze = walk ? 0 : win(t, 23.2, 25, 27.8, 30) + win(t, 34, 36, 37.3, 39.4) + win(t, 54, 56.5, 60, 62.4) + win(t, 66, 68, 74, 76.4) + win(t, 100, 101.8, 103, 105);
    const blink = walk ? 0 : win(t, 16.7, 17.8, 18.5, 20.2) + win(t, 90, 91.4, 92.4, 94.1);
    const glee = max(blink, squeeze, .36 * h + .19 * ha);
    const anticipation = walk ? 0 : win(t, 18, 20, 20.5, 23.5) + win(t, 47, 51.2, 52.1, 55.3) + win(t, 96, 98.8, 99, 101.5);
    const s = t / 24 + (walk ? 0 : .048 * sin(t * T / 60) - .031 * sin(t * T / 40));
    const gait = s * T;
    const body = [240 + 1.6 * sin(gait - .35) - 1.4 * h, 146 - 2.95 * cos(gait * 2 - .45) + .95 * sin(gait) - 1.8 * ha + .96 * bounce + anticipation];
    const tilt = .79 * sin(gait - .65) - .6 * h - .42 * ha + .43 * anticipation;
    const root = shift(body, 110, -9, tilt);
    const head = tilt + 1.45 * sin(gait + .3) - 6.5 * h - 5.8 * ha + 3.1 * bounce + 4.3 * anticipation;
    const open = clip(.135 + .074 * cos(gait + 1) + .012 * h + ha - .15 * anticipation);
    const chin = -14 + open * 47;
    const hips = [155, 214, 267, 309],
      rest = [129, 194, 259, 321];
    const legs = [];
    // Deux chaînes d'appuis décalées. La patte quitte le sol à u = 0.
    for (let far of [true, false]) for (let i = 0; i < 4; i++) {
      let u = fract(s - .25 * i + (far ? .405 : 0) + .11);
      const z = .409,
        progress = clip(u / z),
        swing = sin(PI * progress) ** 1.42;
      const point = progress < 1 ? -1 + 2 * ease(progress) - .24 * sin(T * progress) : 1 - 2 * (u - z) / (1 - z);
      const span = far ? 12.3 : 15.35;
      const step = (far ? 14.3 : 23.0) * (1 + .08 * sin(i * 3 + .4) + h * .13) * swing;
      const footPitch = swing * (41 * cos(PI * progress) - 14 * sin(PI * progress));
      const flick = swing * (22 * cos(PI * progress) - 3 * sin(PI * progress));
      const ankle = [rest[i] + (far ? [35, 32, 28, 21][i] : 0) + point * span, (far ? 214 : 224) - step];
      const hip = shift(body, hips[i] - 240 + (far ? 21 : 0), far ? 3 : 7, tilt);
      // Cinématique inverse. La position des doigts détermine le pli du genou.
      const a = far ? 47.7 : 49.1,
        b = far ? 27.7 : 34.2;
      const d = hypot(ankle[0] - hip[0], ankle[1] - hip[1]);
      const m = (a * a - b * b + d * d) / (2 * d),
        v = sqrt(max(0, a * a - m * m));
      const knee = shift(hip, m, v * (i === 3 ? -1 : 1), deg(hip, ankle));
      const thigh = deg(hip, knee),
        calf = deg(knee, ankle);
      legs.push({
        i,
        far,
        u,
        swing,
        ankle,
        hip,
        knee,
        thigh,
        calf,
        footPitch,
        flick,
        step
      });
    }
    const hinge = shift(root, -1, 25, head),
      eye = shift(root, 20, -4, head);
    const nose = shift(root, 64, -7, head);
    const proboscis = [];
    let attachment = nose;
    for (let j = 0; j < 4; j++) {
      const delay = t - .86 * j,
        angle = tilt + head * .56 - 9 * h - 7.5 * (walk ? 0 : laugh(delay)) + 3.4 * sin(gait - .75 * j) + 1.55 * sin(gait * 2 - .66 * j);
      proboscis.push([attachment, angle]);
      attachment = shift(attachment, [21, 9, 6, 0][j], [29, 20, 16, 30][j], angle);
    }
    const tail = [];
    attachment = shift(body, -119, 3, tilt);
    for (let j = 0; j < 3; j++) {
      const angle = tilt + (1.12 + j * .89) * sin(gait - .68 * j + .7) + h * 1.65;
      tail.push([attachment, angle]);
      attachment = shift(attachment, [-27, -25, 0][j], [28, 21, 0][j], angle);
    }
    return {
      body,
      tilt,
      root,
      head,
      hinge,
      chin,
      eye,
      glee,
      blink,
      open,
      ha,
      h,
      s,
      anticipation,
      legs,
      proboscis,
      tail
    };
  }
  const base = Array.from({
      length: 120
    }, (_, n) => motion(n, false)),
    march = Array.from({
      length: 24
    }, (_, n) => motion(n, true));
  function position(t, walk = false) {
    const n = walk ? 24 : 120,
      k = (t % n + n) % n;
    return Number.isInteger(k) ? (walk ? march : base)[k] : motion(k, walk);
  }
  // Bord intérieur de la dernière plaque, découvert quand la tête s'abaisse.
  const lining = new Path2D('M97 -24 Q103 -65 138 -78 Q164 -79 164 -63 L127 -42 Z');
  // Limites de chaque plaque dans la planche du Cloporte.
  const plates = [
    [14, 96, -53, -115, 'M2 206V77H29 Q28 132 66 144 L60 169 L2 165Z'],
    [51, 39, -42, -72, 'M27 81Q24 129 65 144 L79 145 Q23 102 83 21 V2H29Z'],
    [110, 10, -20, -34, 'M77 20Q25 99 69 143 L106 139 Q58 49 145 2 V1H76Z'],
    [162, 4, -3, 0, 'M140 1Q64 37 97 136 L147 140 Q98 57 190 1Z'],
    [210, 8, 11, 29, 'M184 1 Q104 50 133 138 L184 137 Q148 64 244 13V1Z'],
    [260, 29, 28, 59, 'M234 10 Q146 52 179 139 L222 146 Q196 59 287 45 V2H234Z'],
    [300, 60, 37, 88, 'M281 41 Q195 56 216 145 L255 152 L314 90 H318 V41Z']
  ];
  // Sept découpes et une boule par portrait, créées à la première roulade.
  // Seul le rendu de la fiche les conserve, jusqu’à sa fermeture ou l’arrêt caméra.
  let scales, ball;
  function cutScales() {
    return plates.map(([u, v, baseAngle, arc, d]) => {
      const path = new Path2D(d);
      const x0 = max(2, u - 121),
        y0 = 2;
      const tile = document.createElement('canvas');
      tile.width = min(318, u + 80) - x0;
      tile.height = 168;
      const g = tile.getContext('2d');
      g.translate(-x0, -y0);
      g.clip(path);
      g.drawImage(image, 2, 2, 316, 166, 2, 2, 316, 166);
      return {
        tile,
        dx: x0 - u,
        dy: y0 - v,
        u,
        v,
        baseAngle,
        arc
      };
    });
  }
  // Déplacement de l’axe à mesure que le contact passe des griffes à la tête,
  // puis aux plaques du dos. Profil lissé mesuré sur la silhouette sans ombre.
  // Une hauteur toutes les trois images à partir de la 57e, interpolée entre deux appuis.
  const contactHeights = [0, 0.1, 1.2, 2.3, 3.8, 5.7, 7.7, 8.9, 9.3, 11.1, 13.3, 15.2, 16.4, 18.3,
    20.3, 22.2, 24.1, 26.6, 26.4, 22.2, 16, 10.9, 8.7, 6.7, 4.3, 2.3, 1, 0.1, 0];
  function pivotHeight(sec) {
    const u = (sec * 60 - 57) / 3;
    if (u <= 0 || u >= contactHeights.length - 1) return 0;
    const n = floor(u),
      k = u - n;
    const a = contactHeights[n - 1] ?? 0,
      b = contactHeights[n],
      d = contactHeights[n + 1],
      e = contactHeights[n + 2] ?? 0;
    return b + .5 * k * (d - a + k * (2 * a - 5 * b + 4 * d - e + k * (3 * (b - d) + e - a)));
  }
  function support(t, sec) {
    const f = t * 60;
    if (f < 365) return .4 * ease((sec - 2.1) / .4) - pivotHeight(sec);
    if (f >= 431) return 0;
    const rise = (a, b) => ease((f - a) / (b - a));
    return .4 + 18.4 * rise(388, 402) + 4.2 * rise(402, 410) - 23 * rise(418, 429)
      + 1.6 * win(f, 418, 420, 420.01, 421.7) - 2 * win(f, 420.2, 422, 422.1, 424.3) + .8 * win(f, 424, 426, 428, 430);
  }
  // Le thorax bascule d'abord sur les pattes arrière. La rotation reprend cette
  // vitesse avant la fermeture de la coque et s'accélère sans recul ni arrêt.
  // Temps en secondes, angle en degrés et vitesse en degrés par seconde.
  const rollSpeed = [[.78, 0, 0], [1.08, 2.1, 17], [1.38, 11, 48], [1.64, 31, 106], [1.99, 83, 195], [2.36, 177, 325], [4.52, 1080, 0]];
  function rotationAt(sec) {
    let degrees = 0;
    for (let i = 1; i < rollSpeed.length; i++) {
      const [a, x, v] = rollSpeed[i - 1],
        [b, y, w] = rollSpeed[i];
      const k = clip((sec - a) / (b - a));
      degrees = mix(x, y, ease(k)) + (b - a) * k * (1 - k) * ((1 - k) * v - k * w);
      if (sec <= b) break;
    }
    const t = sec + 1.4;
    const braking = 10 * win(t, 5.68, 5.99, 6.01, 6.23) - 3 * win(t, 6.09, 6.25, 6.26, 6.47);
    return (degrees + braking) * R;
  }
  function polish(c, intensity, rotation) {
    if (intensity > .001) {
      // Le reflet reste du côté éclairé, à l'inverse des écailles qui tournent.
      c.save();
      c.translate(240, 150);
      c.rotate(-rotation);
      c.globalAlpha = intensity;
      const light = c.createRadialGradient(-30, -45, 10, -10, -15, 117);
      light.addColorStop(0, '#e9fcff17');
      light.addColorStop(.4, '#e7e4ff07');
      light.addColorStop(.64, '#21163416');
      light.addColorStop(.85, '#0c09252b');
      light.addColorStop(1, '#03010b9f');
      c.beginPath();
      c.arc(0, 0, 100.9, 0, T);
      c.fillStyle = light;
      c.fill();
      c.lineWidth = 2.5;
      c.strokeStyle = '#050415';
      c.stroke();
      c.beginPath();
      c.arc(0, 0, 98.8, 3.8, 4.87);
      c.strokeStyle = '#bdedff47';
      c.lineWidth = 1.6;
      c.stroke();
      c.restore();
    }
  }

  // Après le freinage, le regard flotte, puis deux coups de tête et un dernier petit rebond.
  function shake(t) {
    const u = t - 9.02;
    return win(t, 9.02, 9.14, 9.33, 9.69) * sin(2 * PI * (3.92 * u + .24 * u * u)) * (1 - .64 * u);
  }
  function stars(c, r, behind) {
    if (!r || !r.dazed) return;
    const power = win(r.time, 7.72, 7.98, 8.94, 9.28);
    if (!power) return;
    const x = r.eye[0] + 7,
      y = 53 + 3 * sin(r.phase * .61) + r.sway * 2 - 13 * (1 - power);
    for (let i = 0; i < 3; i++) {
      const a = r.phase + T * i / 3;
      if (sin(a) < 0 !== behind) continue;
      const front = (sin(a) + 1) / 2;
      const sx = x + 60 * cos(a),
        sy = y + 13 * sin(a) + 7 * cos(a);
      const size = (7 + 4.4 * front) * power;
      c.save();
      c.globalAlpha = power * (.66 + .34 * front);
      c.lineCap = 'round';
      c.lineWidth = 1.6;
      c.strokeStyle = '#ffdc748a';
      c.beginPath();
      c.ellipse(x, y, 60, 13, .11, a - .67, a - .18);
      c.stroke();
      c.translate(sx, sy);
      c.rotate(.58 * a - .3 * i);
      c.beginPath();
      for (let j = 0; j < 10; j++) {
        const d = j * PI / 5;
        const rad = size * (j % 2 ? .46 : 1);
        c.lineTo(rad * sin(d), -rad * cos(d));
      }
      c.closePath();
      c.lineJoin = 'round';
      c.lineWidth = 3.1 * power;
      c.strokeStyle = '#3c1a21';
      c.stroke();
      c.fillStyle = '#ffb632';
      c.fill();
      c.scale(.72, .72);
      c.fillStyle = '#fff7bd';
      c.fill();
      c.restore();
    }
  }
  const turnTo = (start, end, k) => start + ((end - start + 540) % 360 - 180) * k;

  function rollPose(t, sec = 0) {
    const stage = (a, b) => ease((t - a) / (b - a));
    const braced = stage(.42, .76) * (1 - stage(9.93, 10.6));
    const bend = stage(.84, 3.04) * (1 - stage(6.11, 7.53));
    const wrap = stage(1.09, 2.88) * (1 - stage(6.18, 7.82));
    const settle = stage(.42, 2.09) * (1 - stage(6.73, 8.12));
    const drawIn = stage(1.23, 2.37) * (1 - stage(6.61, 7.62));
    const rotation = rotationAt(sec);
    const stride = sec < .36 ? 25 * (sec - .5 * sec * sec / .36) : t < 9.9 ? 4.5 + 10.75 * stage(2.1, 5.86) : 15.25 + 25 * (t - 9.9) ** 2 / 1.4;
    const p = motion(stride, true);
    const body = p.body;
    // Le dos pivote autour de la hanche arrière à chaque perte d'appui.
    const lean = (6.6 * stage(.42, .93) + 9.3 * stage(.8, 1.31) + 10.5 * stage(1.19, 1.79)) * (1 - stage(1.83, 2.94));
    const dazed = win(t, 7.63, 8.04, 8.87, 9.21);
    const phase = (t - 7.8) * T * 1.23;
    const sway = dazed * sin(phase - .85);
    const jolt = shake(t);
    const recover = win(t, 9.4, 9.65, 9.71, 10.06);
    const weight = win(t, .42, 1.53, 1.9, 2.85);
    body[0] = mix(body[0], 240, braced) - 1.8 * weight + 3.8 * sway + 1.9 * jolt;
    const drop = t < 3.04 ? 82 * sin(lean * R) + 3 * stage(1.5, 2.07) + 8 * stage(1.76, 2.29) : 32 * settle - 19 * drawIn + 5 * bend;
    body[1] = mix(body[1], 145, braced) + drop + 3.8 * dazed + 1.6 * sway - 2 * recover;
    p.tilt = mix(p.tilt, 0, braced) + lean + 1.9 * sway + 1.15 * jolt - 1.6 * recover;
    const axle = [240, 150];
    const spin = (x, y) => [axle[0] + 102 * sin(x * R), axle[1] - 102 * cos(x * R)];
    p.back = (u, v, arc, baseAngle, w = bend) => {
      if (t < 3.04) w += w * (1 - w) * .30 * arc / 115;
      const org = shift(body, u - 154, v - 147, p.tilt);
      const end = spin(arc);
      return [mix(org[0], end[0], w), mix(org[1], end[1], w), mix(p.tilt, arc - baseAngle, w)];
    };
    for (const q of p.legs) {
      const {
        far,
        i
      } = q;
      // Les pattes sont numérotées depuis la queue. Celles du fond suivent avec un léger retard.
      const start = .42 + .35 * (3 - i) + (far ? .13 : 0);
      const fold = stage(start, start + .49) * (1 - stage(6.67 + (3 - i) * .265 + (far ? .09 : 0), 7.2 + (3 - i) * .265 + (far ? .09 : 0)));
      const hip = shift(body, [155, 214, 267, 309][i] - 240 + (far ? 21 : 0), far ? 3 : 7, p.tilt);
      const rest = [129, 194, 259, 321][i] + (far ? [35, 32, 28, 21][i] : 0);
      const ankle = [mix(q.ankle[0], rest, braced), mix(q.ankle[1], far ? 214 : 224, braced)];
      if (sec < 1.6 && rotation) {
        const flat = shift(axle, ankle[0] - 240, ankle[1] - 150, -rotation / R);
        ankle[0] = flat[0];
        ankle[1] = flat[1];
      }
      const a = far ? 47.7 : 49.1,
        b = far ? 27.7 : 34.2;
      const d = hypot(ankle[0] - hip[0], ankle[1] - hip[1]);
      const m = (a * a - b * b + d * d) / (2 * d),
        v = sqrt(max(0, a * a - m * m));
      const knee = shift(hip, m, v * (i === 3 ? -1 : 1), deg(hip, ankle));
      const thigh = turnTo(deg(hip, knee), (i === 3 ? -31 : 209) + lean, fold);
      const calf = turnTo(deg(knee, ankle), (i === 3 ? 202 : -22) + lean, ease(fold * 1.63));
      q.hip = hip;
      q.knee = fold ? polar(hip, a, thigh) : knee;
      q.ankle = fold ? polar(q.knee, b, calf) : ankle;
      q.thigh = thigh;
      q.calf = calf;
      q.footPitch = mix(q.footPitch * (1 - braced) - (sec < 1.6 ? rotation / R : 0), i === 3 ? 135 : -132, ease(fold * 1.54));
      q.flick = mix(q.flick * (1 - braced), -16, fold);
      q.fold = fold;
    }
    const root = shift(body, 110, -9, p.tilt);
    const tuck = stage(.76, 2.81) * (1 - stage(6.27, 7.64));
    const [px, py, pa] = p.back(300, 60, 88, 37);
    const socket = shift([px, py], -6, 20, pa);
    p.head = mix(p.head, 1, braced) + pa * braced + 63 * tuck;
    p.root = shift(socket, -30, 58, p.head);
    p.root[0] += 11 * tuck + 11 * sin(PI * tuck);
    p.root[1] += 49 * tuck - 17 * sin(PI * tuck) + 2.3 * win(t, 1.19, 1.4, 1.46, 1.57);
    p.root = [mix(root[0], p.root[0], braced), mix(root[1], p.root[1], braced)];
    // Une charnière sous la dernière plaque conserve l'attache pendant la secousse.
    const nod = 5.2 * dazed + 4.7 * sway + 13.6 * jolt - 4.1 * recover;
    if (nod) {
      const neck = shift(p.root, 16, -32, p.head);
      p.head += nod;
      p.root = shift(neck, -16, 32, p.head);
      p.root[1] -= 1.6 * dazed;
    }
    p.open = mix(p.open, .04, braced) + .28 * dazed + .064 * sway + .06 * abs(jolt);
    p.chin = -14 + p.open * 47;
    p.hinge = shift(p.root, -1, 25, p.head);
    p.eye = shift(p.root, 20, -4, p.head);
    p.glee = p.blink = win(t, 1.23, 1.59, 7.08, 7.32) + dazed * (.32 + .10 * sin(phase * 1.5)) + .86 * win(t, 9.06, 9.13, 9.4, 9.58);
    let point = shift(p.root, 64, -7, p.head);
    for (let i = 0; i < 4; i++) {
      const curl = stage(.42 + .026 * (3 - i), .99 + .07 * (3 - i)) * (1 - stage(6.63 + .07 * i, 7.73 + .06 * i));
      const lag = shake(t - .038 * (i + 1));
      const loose = p.proboscis[i][1] + dazed * (27 + 6 * i + 13 * sin(phase - .30 * i)) + 17 * lag + 9 * recover;
      const theta = mix(loose, p.head + [55, 95, 134, 182][i], curl);
      p.proboscis[i] = [point, theta];
      point = shift(point, [21, 9, 6, 0][i], [29, 20, 16, 30][i], theta);
    }
    const tip = stage(1.21, 2.88) * (1 - stage(6.26, 7.99));
    for (let i = 0; i < 3; i++) {
      const t0 = shift(body, [-119, -146, -171][i], [3, 31, 52][i], p.tilt);
      const full = [[194, 193, -93], [226, 205, -128], [262, 216, -155]][i];
      const f = i === 2 ? tip : i === 1 ? wrap : mix(wrap, bend, .48);
      const src = p.tail[i][0];
      const offX = mix(src[0], t0[0], braced),
        offY = mix(src[1], t0[1], braced);
      const pull = i === 0 ? f : i === 1 ? mix(tip, f, .54) : f;
      p.tail[i] = [[mix(offX, full[0], pull), mix(offY, full[1], pull) - [11, 22, 36][i] * sin(PI * pull)], mix(p.tail[i][1] + lean, full[2], f)];
    }
    return Object.assign(p, { time: t, dazed, phase, sway, drop: support(t, sec), bend, wrap, rotation });
  }
  function paint(c, center, ground, ms, height = 162, accents = true, walk = false, roll = null) {
    const t = (ms % 4800 + 4800) % 4800 / 40;
    const {
      body,
      tilt,
      root,
      head,
      hinge,
      chin,
      eye,
      glee,
      blink,
      open,
      ha,
      h,
      s,
      anticipation,
      legs,
      proboscis,
      tail
    } = roll || position(t, walk);
    c.save();
    c.translate(center, ground);
    c.scale(height / 324, height / 324);
    c.translate(-240, -252);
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
      const g = c.createRadialGradient(0, 0, .1, 0, 0, 1);
      g.addColorStop(0, '#0c0718');
      g.addColorStop(.59, '#0c0718b5');
      g.addColorStop(1, '#0c071800');
      c.fillStyle = g;
      c.fillRect(-1, -1, 2, 2);
      c.restore();
    }
    const compact = roll ? roll.wrap : 0;
    if (!roll?.bake) {
      shade(239, 239 + 10 * compact, 222 - 99 * compact, 21 - 10 * compact, .58);
      shade(227 + 13 * compact, 243 + 7 * compact, 173 - 104 * compact, 13 - 7 * compact, .44);
      for (const q of legs) {
        if (q.fold === 1) continue;
        shade(q.ankle[0] + 9, q.far ? 232 : 249, 31 + 3 * q.swing,
          q.far ? 4 : 5, (.78 - .59 * q.swing) * (1 - (q.fold ?? 0)));
      }
    }
    if (roll) {
      c.translate(0, roll.drop);
      c.translate(240, 150);
      c.rotate(roll.rotation);
      c.translate(-240, -150);
      if (roll.packed) {
        c.drawImage(ball, 136, 46, 208, 208);
        polish(c, 1, roll.rotation);
        c.restore();
        return;
      }
      const radius = 102 + 170 * (1 - roll.bend) ** 1.37;
      if (roll.bend > .005) {
        c.beginPath();
        c.arc(240, 150, radius, 0, T);
        c.clip();
      }
    }
    function leg(q) {
      const {
        far,
        i,
        knee,
        hip,
        ankle,
        thigh,
        calf,
        swing,
        footPitch,
        flick,
        step
      } = q;
      c.save();
      c.translate(...hip);
      c.rotate(thigh * R);
      oval(23, 0, 30, 9, far ? '#06080d' : '#060311');
      if (!far) fill([7, -6, 14, -8, 24, -7, 18, -5, 13, -6, 9, -4], '#291128');
      c.restore();
      if (!far) {
        const theta = thigh - [132.6, 124.7, 112.2, 70.35][i];
        const anchor = shift(knee, [23, 18, 11, -10][i], [-25, -26, -27, -28][i], theta);
        part('cuisse' + i, anchor, theta);
      }
      c.save();
      c.translate(...knee);
      c.rotate((calf - 90) * R);
      const length = hypot(ankle[0] - knee[0], ankle[1] - knee[1]);
      fill([-5, -5, 4, -4, 6, 5, 4, length - 2, 2, length + 4, -5, length + 2, -4, 11], far ? '#050812' : '#080614');
      if (far) {
        part('tibiaFond', [0, 1], 0, 1, 1.12);
        fill([-4, 5, -2, 4, 0, 9, -2, 16, -4, 14], '#132636');
        fill([-3, 6, 0, 4, 1, 6, -3, 9], '#273046');
      } else {
        const adj = [-.15, -1, 4.1, -4.2][i];
        part('tibia' + i, [0, 1], adj, 1, 1.06);
      }
      c.restore();
      if (far) {
        part('piedFond', ankle, footPitch * .87);
        c.save();
        c.translate(...ankle);
        c.rotate(footPitch * .87 * R);
        fill([1, 7, 5, 7, 10, 11, 13, 16, 7, 13], '#713948');
        fill([10, 4, 15, 5, 21, 10, 14, 8], '#683440');
        c.restore();
      } else {
        part('pied', ankle, footPitch);
        const toe1 = shift(ankle, 0, 6, footPitch),
          toe2 = shift(ankle, 11, 4, footPitch);
        part('griffeB', toe2, footPitch + .68 * flick);
        part('griffeA', toe1, footPitch + flick);
      }
    }
    function armor() {
      if (!roll || !roll.bend) {
        if (!roll) {
          c.save();
          c.translate(...body);
          c.rotate(tilt * R);
          c.fillStyle = '#070416';
          c.fill(lining);
          c.restore();
        }
        part('coque', body, tilt);
        return;
      }
      scales ??= cutScales();
      const f = roll.bend;
      oval(240, mix(body[1] - 31, 150, f), mix(116, 98, f), mix(80, 98, f), '#040412');
      const round = ease((f - .52) / .36);
      if (f > .52) oval(240, 150, 77 + 24.9 * round, 77 + 24.9 * round, '#070618');
      if (f < .99) {
        c.save();
        c.translate(...body);
        c.rotate(tilt * R);
        c.scale(1 - .54 * f, 1 - .62 * f);
        c.drawImage(image, 2, 145, 263, 57, 2 - 154, 145 - 147, 263, 57);
        c.restore();
      }
    }
    function overlapping() {
      const f = roll.bend;
      for (let i = 0; i < scales.length; i++) {
        const plate = scales[i];
        const [x, y, a] = roll.back(plate.u, plate.v, plate.arc, plate.baseAngle);
        c.save();
        c.translate(x, y);
        c.rotate(a * R);
        if (i === 6) {
          // Le bourrelet sous la dernière plaque relie l'œil au collier.
          c.save();
          c.globalAlpha = ease(f * 5);
          c.drawImage(plate.tile, plate.dx - 3, plate.dy + 10);
          c.restore();
        }
        c.scale(1, 1 - .10 * f);
        c.drawImage(plate.tile, plate.dx, plate.dy);
        c.restore();
      }
    }
    function helmet() {
      if (!roll || roll.bend < .14) for (let j = 2; j >= 0; j--) part('queue' + 'ABC'[j], ...tail[j]);
      armor();
    }
    stars(c, roll, true);
    for (let i = 0; i < 4; i++) if (!roll || legs[i].fold < .89) leg(legs[i]);
    if (roll && roll.time > 7.72 && roll.time < 9.78) {
      const collar = shift(body, 135, -54, tilt);
      oval(...collar, 24, 11, '#090618', tilt - 26);
    }
    helmet();
    for (let i = 4; i < 8; i++) {
      const q = legs[i];
      if (!roll || q.fold <= .01) leg(q);
      else if (q.fold < .99) {
        c.save();
        c.translate(...body);
        c.rotate(tilt * R);
        c.beginPath();
        c.rect(-280, -1 + 8 * q.fold, 560, 270);
        c.clip();
        c.rotate(-tilt * R);
        c.translate(-body[0], -body[1]);
        leg(q);
        c.restore();
      }
    }
    // Intérieur de la bouche accroché à la charnière de la mandibule.
    c.save();
    c.translate(...hinge);
    c.rotate(head * R);
    const opening = chin,
      inner = shift([0, 0], 39, 15, opening),
      tip = shift([0, 0], 43, 15, opening);
    const ax = inner[0],
      ay = inner[1];
    fill([-7, -16, 32, -14, 44, -4, 45, 2, 43 - .32 * ay, ay * .25, 39 - .33 * ay, ay * .52, ...tip, ...inner, 3, 7, -6, 8], '#06030b');
    if (ay > 5) {
      fill([1, 1, 29, -1, 36, 4, 34 - .32 * ay, ay * .45, ax - 2, ay - 1, 12, ay * .47], '#380922');
      fill([8, 3, 21, 3, 26, 6, 24, ay * .52, 12, ay * .39], '#190817');
      c.save();
      c.rotate(chin * R);
      if (open > .26) {
        const u = ease((open - .26) / .65);
        fill([13, 5, 21, 4 - 4 * u, 28, 5 - 5 * u, 35, 10 - 5 * u, 40, 14, 34, 17, 18, 11], '#b42d4b');
        fill([21, 5 - 4 * u, 29, 6 - 4 * u, 32, 8 - 3.5 * u, 24, 7 - 4 * u], '#ff8190');
      }
      c.restore();
    }
    for (let j = 0; j < 5; j++) {
      const x = 17 + 5 * j,
        y = -1.3 + .14 * j + open * 2.7;
      fill([x, y - 2, x + 4, y - 2, x + 3, y + 3, x + 1, y + 4, x, y + 3], '#a2a796');
      fill([x + 1, y, x + 4, y, x + 3, y + 2, x + 1, y + 2], '#ffe5ae');
    }
    part('mâchoire', [0, 0], chin);
    c.save();
    c.rotate(chin * R);
    for (let j = 0; j < 4; j++) {
      const x = 20 + j * 5.25,
        y = 9 + j * 2;
      fill([x - 1, y, x + 1, y - 4, x + 4, y - 3, x + 4, y + 1, x + 1, y + 1], '#aca89a');
      fill([x, y - 2, x + 1, y - 4, x + 4, y - 3, x + 3, y - 1], '#fff4c9');
    }
    c.restore();
    c.restore();
    for (let j = 3; j >= 0; j--) part('trompe' + 'ABCD'[j], ...proboscis[j]);
    part('tête', root, head);
    // Les paupières se plissent et la joue remonte pendant le rire.
    c.save();
    c.translate(...eye);
    c.rotate(head * R);
    c.beginPath();
    c.ellipse(0, 0, 17.4, 17.2, 0, 0, T);
    c.clip();
    c.fillStyle = '#050513';
    c.fillRect(-18, -18, 36, 36);
    const glance = walk ? 0 : 1.55 * win(t, 1, 4, 9, 13) - 2.5 * win(t, 91, 94, 96, 98) + .9 * win(t, 109, 111, 113, 115);
    const expand = 1 + .088 * anticipation + .025 * ha;
    const eyeX = roll?.dazed ? 3.6 * roll.dazed * cos(roll.phase) : 0;
    const eyeY = roll?.dazed ? roll.dazed * sin(roll.phase) : 0;
    part('œil', [glance + eyeX, -.8 * h + 1.3 * anticipation + 2.7 * eyeY], 8 * eyeY, expand, expand);
    const skin = '#34203b',
      rim = '#0a0410';
    if (glee > .007) {
      const smile = glee * (1 - blink);
      let top = [],
        bot = [];
      for (let q = -19; q <= 19; q += 2) {
        let arc = smile * (-5 + .037 * q * q) + blink * (3 - .014 * q * q);
        top.push(q, round(-19 * (1 - glee) + arc - 1.6));
        bot.push(q, round(19 * (1 - glee) + arc + 1.6));
      }
      fill([-19, -21, 19, -21, ...top.slice().reduce((a, v, i) => {
        if (!(i % 2)) a.unshift(v, top[i + 1]);
        return a;
      }, [])], skin);
      fill([-19, 21, ...bot, 19, 21], skin);
      for (let j = 0; j < top.length; j += 2) {
        c.fillStyle = rim;
        c.fillRect(top[j], top[j + 1] - 1, 2.1, 3.8);
        c.fillRect(bot[j], bot[j + 1] - 1.9, 2.1, 3.4);
        if (glee > .25) {
          c.fillStyle = j < 22 ? '#a25757' : '#88404e';
          c.fillRect(top[j], top[j + 1] - 2.7, 2.1, 1.8);
          c.fillStyle = '#603345';
          c.fillRect(bot[j], bot[j + 1] + 1.5, 2.1, 2.3);
        }
      }
    }
    c.restore();
    stars(c, roll, false);
    if (roll && roll.bend > 0) {
      const cover = ease(roll.bend / .14);
      c.save();
      c.globalAlpha = cover;
      for (let j = 2; j >= 0; j--) part('queue' + 'ABC'[j], ...tail[j]);
      c.restore();
      overlapping();
      if (!roll.bake) polish(c, ease((roll.bend - .86) / .14), roll.rotation);
    }
    if (accents && h > .05) {
      // Accents dessinés au rythme du rire, au-dessus de la trompe.
      const power = win(t, 24, 26, 27, 30) + win(t, 55, 57, 58, 61) + win(t, 66, 68, 69, 71) + win(t, 76, 77, 78, 80);
      if (power > .01) {
        c.save();
        c.translate(...shift(eye, 47, -31, head));
        for (let j = 0; j < 3; j++) {
          c.save();
          c.rotate((-68 + 27 * j) * R);
          c.translate(13 + 3.4 * power, 0);
          c.scale(power, Math.sqrt(power));
          const nl = j === 1 ? 22 : 14;
          fill([0, 0, nl - 4, -3, nl, -1, nl - 1, 2, 3, 1], '#fff4ba');
          c.restore();
        }
        c.restore();
      }
    }
    if (accents && glee > .38 && h > .02) {
      let bead = shift(eye, -13, 7, head);
      const amount = ease((glee - .38) / .55);
      oval(...bead, 3.9 * amount, 2.7 * amount, '#4e9eaf', -36);
      oval(bead[0] - .75, bead[1] - .7, 2.3 * amount, 1.3 * amount, '#dcfff4', -36);
    }
    // Deux petites larmes partent dans la tangente de la joue.
    if (accents && !walk) {
      for (let [b, d, v, size] of [[26, 9, -3.9, 3.3], [27, 7, -5.7, 2.1], [57, 11, -4.7, 4.2], [58, 8, -6.8, 2.5], [69, 10, -4.4, 3.7], [77, 8, -4, 2.5]]) {
        let age = t - b;
        if (age >= 0 && age < d) {
          const q = base[b].eye,
            w = size * sin((.12 + .88 * age / d) * PI) ** .56;
          const x = q[0] - 14 + age * v,
            y = q[1] + 6 - 5.3 * age + .79 * age * age;
          c.save();
          c.translate(x, y);
          c.rotate(atan2(-5.3 + 1.58 * age, v));
          c.scale(w, w);
          fill([-2, 0, -.3, -1, 1, -.75, 1.4, 0, .8, 1, -.4, 1], '#468dac');
          fill([-1.5, 0, 0, -.7, .7, -.5, .9, .16, -.6, .6], '#befdf7');
          c.restore();
        }
      }
      // Petits traits de claquement et gouttelettes au coin des lèvres.
      for (let [b, d] of [[28, 7], [37, 6], [59, 8], [69, 7], [78, 6], [103, 5]]) {
        if (t >= b && t < b + d) {
          let u = (t - b) / d;
          let x = base[b].hinge[0] + 45,
            y = base[b].hinge[1] + 22;
          for (let j = 0; j < 2; j++) {
            const ox = x + u * (16 + j * 18) + 8,
              oy = y + u * (28 - j * 17) + 10 * u * u;
            oval(ox, oy, (2.2 - j * .6) * (1 - u), 3.3 * (1 - u), '#bbeeee', j ? -58 : -20);
          }
        }
      }
    }
    c.restore();
  }
  // Une fois toutes les plaques emboîtées, seul le pivot tourne.
  // Une tuile locale double résolution conserve le détail pendant la rotation.
  function pack() {
    const tile = document.createElement('canvas');
    tile.width = tile.height = 416;
    const ctx = tile.getContext('2d');
    ctx.scale(2, 2);
    const pose = rollPose(3.1);
    pose.bake = true;
    pose.rotation = pose.drop = 0;
    paint(ctx, 104, 206, 0, 324, false, true, pose);
    return tile;
  }
  return (ctx, frame, special, variant = 0) => {
    if (special && variant === 1) {
      const sec = frame / 60;
      // La bascule et la fermeture se chevauchent. L’horloge des articulations
      // reprend sa vitesse normale à la sortie du troisième tour.
      const t = sec + .42 + .98 * ease((sec - 1.6) / 2.92);
      if (t >= 3.04 && t <= 6.11) {
        ball ??= pack();
        paint(ctx, 0, 0, 0, 324, false, true, {
          packed: true,
          rotation: rotationAt(sec),
          drop: support(t, sec),
          wrap: 1,
          legs: []
        });
      } else paint(ctx, 0, 0, 0, 324, false, true, rollPose(t, sec));
    } else paint(ctx, 0, 0, frame * 40, 324, true, !special);
  };
}
