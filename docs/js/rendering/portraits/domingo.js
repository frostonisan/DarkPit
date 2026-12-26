import { withTransparentClip } from './transparentClip.js';

// Domingo lacté • tracé des hanches, de l'épaule et de l'œil sur le mouvement existant.
// Repères à la cadence d'origine, déplacements en pixels de la planche.
const tracks = [
  [0, 0, 0, 0, 0, 0, 0, 0],
  [4, 0.21, 0.66, 0.38, 0.9, 0.41, 0.86, -0.03],
  [8, 0.21, 0.84, 0.59, 1.08, 0.16, 0.19, -0.09],
  [12, 0.35, 0.6, 0.72, 0.96, 0.45, 0.32, -0.07],
  [16, 0.42, 0.42, 0.18, 0.42, -0.11, -0.33, -0.05],
  [20, 0.24, 0.21, -0.17, 0.26, -0.02, 0.5, 0.02],
  [23, 0.17, -0.04, -0.45, 0.63, 0.57, 1.6, 0.01],
  [26, -0.21, -0.24, -0.87, 1.63, 1.16, 3.62, -0.04],
  [29, -0.67, -0.24, -1.25, 3.59, 2.15, 6.79, -0.11],
  [32, -1.23, 0.24, -1.67, 6.18, 2.67, 10.15, -0.28],
  [34, -1.67, 0.69, -1.75, 8.34, 3.11, 13.57, -0.35],
  [36, -1.96, 1.34, -1.92, 10.62, 3.74, 17.47, -0.36],
  [38, -2.17, 1.9, -1.54, 13.18, 6.06, 24.92, -0.19],
  [40, -2.58, 2.35, -2.19, 14.73, 5.68, 26.35, -0.28],
  [43, -3, 2.79, -2.3, 17.02, 5.81, 30.3, -0.34],
  [46, -3.62, 2.97, -2.96, 18.68, 4.6, 32.09, -0.42],
  [49, -4.41, 2.79, -4.11, 19.36, 3.78, 32.88, -0.38],
  [52, -5.07, 2.55, -5.17, 19.59, 2.17, 33.2, -0.44],
  [55, -5.25, 2.38, -5.73, 19.38, 0.51, 32.82, -0.54],
  [57, -5.21, 2.16, -5.81, 19.02, 0.93, 32.07, -0.5],
  [58, -4.72, 2.21, -4.94, 18.81, 1.41, 31.47, -0.57],
  [59, -2.9, 2.58, -2.09, 17.94, 4.71, 29.38, -0.61],
  [60, -0.37, 3.05, 2.28, 16.74, 9.78, 26.18, -0.68],
  [61, 2.07, 3.52, 6.92, 15.56, 15.7, 23.13, -0.68],
  [62, 3.82, 3.75, 10.35, 14.62, 21.19, 21.69, -0.58],
  [63, 4.65, 3.75, 12.29, 14.12, 24.97, 22.8, -0.44],
  [64, 4.78, 3.62, 12.17, 13.86, 24.81, 21.93, -0.46],
  [65, 4.7, 3.54, 11.4, 13.67, 23.65, 20.64, -0.51],
  [66, 4.31, 3.37, 10.35, 13.72, 22.32, 20.64, -0.52],
  [68, 2.54, 3.09, 6.81, 14.85, 17.64, 23.4, -0.5],
  [70, 0.57, 2.71, 2.95, 16.01, 13.25, 27.5, -0.41],
  [72, -0.39, 2.71, 1.12, 16.63, 11.34, 30.35, -0.35],
  [74, -1.02, 2.71, -0.52, 16.96, 9.08, 30.14, -0.38],
  [76, -1.34, 2.71, -1.15, 17.5, 7.59, 30.63, -0.41],
  [78, -1.71, 2.75, -1.4, 17.55, 6.67, 30.21, -0.48],
  [79, -1.05, 2.92, 0.17, 17.44, 9.17, 30.53, -0.43],
  [80, -0.42, 3.1, 1.72, 17.64, 12.05, 32.53, -0.28],
  [81, -0.33, 3.16, 1.68, 17.26, 12.18, 31.65, -0.29],
  [82, -0.53, 3.31, 1.27, 17.31, 11.5, 30.83, -0.33],
  [84, -0.98, 3.34, 0.58, 17.39, 10.48, 30.94, -0.32],
  [86, -1.63, 3.34, -0.25, 17.24, 8.91, 30.95, -0.29],
  [88, -2.06, 3.31, -1.21, 16.38, 7.16, 29.46, -0.26],
  [90, -2.09, 2.96, -1.42, 14.92, 6.43, 26.76, -0.23],
  [92, -1.89, 2.68, -1.21, 13.06, 5.96, 23.21, -0.2],
  [94, -1.68, 2.16, -1, 10.68, 5.28, 18.88, -0.17],
  [96, -1.41, 1.53, -0.83, 8.1, 4.53, 14.43, -0.15],
  [98, -1.16, 0.88, -0.66, 5.95, 3.27, 9.94, -0.15],
  [100, -0.95, 0.4, -0.62, 3.75, 2.06, 5.82, -0.16],
  [102, -0.77, -0.01, -0.58, 1.96, 1.02, 2.78, -0.12],
  [104, -0.69, -0.23, 0.13, 1.03, 1.26, 3.07, 0.03],
  [106, -0.32, -0.43, -0.58, -0.47, -0.52, -0.56, -0.02],
  [108, -0.32, -0.47, -0.62, -0.81, -0.51, -0.9, 0.02],
  [112, -0.28, -0.68, -0.48, -1.12, -0.44, -0.99, 0.05],
  [116, -0.11, -0.65, -0.41, -0.81, -0.41, -0.82, 0],
  [120, 0, 0, 0, 0, 0, 0, 0]
];
const tailKeys = [[0, 0], [6, .07], [15, .11], [23, .02], [29, .18], [39, .57], [47, .66], [55, .61], [59, .53], [65, .16], [72, .56], [78, .62], [81, .74], [89, .57], [96, .26], [105, -.027], [112, .045], [120, 0]];
const jawKeys = [[0, .015], [6, .10], [11, .018], [16, .045], [20, .24], [23, .09], [27, .04], [32, .34], [36, .06], [40, .14], [44, .27], [47, .69], [50, .46], [54, .55], [58, .88], [62, .48], [66, .15], [70, .06], [74, .29], [78, .51], [80, .028], [85, .18], [90, .06], [96, .015], [102, .17], [109, .042], [116, .07], [120, .015]];

const limit = x => Math.max(0, Math.min(1, x)),
  mix = (a, b, t) => a + (b - a) * t;
const smooth = x => {
  x = limit(x);
  return x * x * (3 - 2 * x);
};
const rise = (x, a, b) => smooth((x - a) / (b - a));
const {
  sin,
  cos,
  atan2,
  hypot
} = Math;

function key(list, t, k = 1) {
  let i = 0;
  while (i < list.length - 2 && list[i + 1][0] < t) i++;
  const a = list[i],
    b = list[i + 1],
    before = list[i - 1] || a,
    after = list[i + 2] || b;
  const d = b[0] - a[0],
    x = limit((t - a[0]) / d);
  const dx = d * (b[k] - before[k]) / (b[0] - before[0]),
    dy = d * (after[k] - a[k]) / (after[0] - a[0]);
  return mix(a[k], b[k], smooth(x)) + x * (1 - x) * ((1 - x) * dx - x * dy);
}

function rotate(a, b, angle) {
  const c = cos(angle),
    s = sin(angle);
  return [c, s, -s, c, b[0] - c * a[0] + s * a[1], b[1] - s * a[0] - c * a[1]];
}
const at = (m, x, y) => [x * m[0] + y * m[2] + m[4], x * m[1] + y * m[3] + m[5]];
// La longueur s'adapte entre les deux pivots. Le diamètre reste constant.

function link(a, b, u, v) {
  const l = hypot(b[1] - a[1], b[0] - a[0]),
    h = hypot(v[1] - u[1], v[0] - u[0]);
  const x = (b[0] - a[0]) / l,
    y = (b[1] - a[1]) / l,
    c = (v[0] - u[0]) / h,
    s = (v[1] - u[1]) / h,
    r = h / l;
  const A = x * r * c + y * s,
    B = x * r * s - y * c,
    C = y * r * c - x * s,
    D = y * r * s + x * c;
  return [A, B, C, D, u[0] - A * a[0] - C * a[1], u[1] - B * a[0] - D * a[1]];
}
const hip = [291, 143],
  shoulder = [505, 112],
  skull = [670, 30],
  jaw = [646, 42],
  neck = [527, 70],
  nape = [633, 32];
const elbow = [439, 239],
  wrist = [530, 317],
  farElbow = [571, 252],
  farWrist = [660, 317];

function joints(t) {
  const val = n => key(tracks, t, n) * 5.04;
  const h = [hip[0] + val(1), hip[1] + val(2)],
    s = [shoulder[0] + val(3), shoulder[1] + val(4)];
  const angle = key(tracks, t, 7);
  const eye = [670 + val(5), 30 + val(6)];
  const chest = link(hip, shoulder, h, s);
  const head = rotate(skull, eye, angle);
  const mandible = rotate(jaw, at(head, ...jaw), angle + key(jawKeys, t));
  const low = rise(s[1], 120, 205);
  const target = at(head, ...nape);
  const spine = link(neck, nape, at(chest, ...neck), [target[0] + 1 * low, target[1] + 6 * low]);
  const follow = key(tailKeys, t),
    delayed = key(tailKeys, wrap(t - 1.6, 120));
  const tail = rotate([266, 141], [h[0] - 25, h[1] - 2], follow * .60);
  const mid = rotate([182, 181], at(tail, 182, 181), follow * .93 + delayed * .34);
  const end = rotate([135, 247], at(mid, 135, 247), follow * .42 + delayed * .8);
  const bend = limit((s[1] - 113) / 95),
    rush = rise(t, 57, 63) * rise(t, 74, 63);
  const e = [439 + (s[0] - 505) * .66 - 28 * bend - 28 * rush, 239 + 82 * bend - 48 * rush];
  const far = [571 + (s[0] - 505) * .42 - 12 * bend, 252 + 72 * bend - 23 * rush];
  const rearKnee = [251 + (h[0] - 291) * .62, 282 + (h[1] - 143) * .53];
  return {
    h,
    s,
    eye,
    head,
    chest,
    spine,
    tail,
    mid,
    end,
    mandible,
    e,
    far,
    bend,
    rush,
    upper: link(shoulder, elbow, s, e),
    lower: link(elbow, wrist, e, wrist),
    back: link([538, 176], farElbow, at(chest, 538, 176), far),
    paw: link(farElbow, farWrist, far, farWrist),
    thigh: link(hip, [251, 282], h, rearKnee),
    shin: link([251, 282], [154, 276], rearKnee, [154, 276]),
    backThigh: link(hip, [319, 318], h, [319, 318])
  };
}
// L'illustration native est découpée une fois. Les empreintes et la flaque restent au sol.

function split(image) {
  const layers = {};
  function piece(id, x, y, w, h, d) {
    const el = document.createElement('canvas');
    el.width = w;
    el.height = h;
    const c = el.getContext('2d');
    c.translate(-x, -y);
    if (id === 'chest') {
      // Revers du flanc sous la hanche mobile, découpé une fois avec le buste.
      c.fillStyle = '#030613';
      c.fill(new Path2D('M296 106 Q309 130 322 149 L337 129 L319 103 Z'));
    }
    c.clip(new Path2D(d));
    c.drawImage(image, 0, 0);
    if (id === 'chest') {
      const dark = c.createRadialGradient(509, 159, 1, 509, 159, 73);
      dark.addColorStop(0, '#0e2430');
      dark.addColorStop(1, '#02010a');
      c.fillStyle = dark;
      c.fill(new Path2D('M448 188 L450 142 L472 101 L539 113 L511 158 L505 179 L493 202 L470 218 L438 217Z'));
    }
    if (id === 'tail') {
      const fade = c.createLinearGradient(177, 184, 197, 173);
      fade.addColorStop(0, '#0000');
      fade.addColorStop(1, '#000');
      c.globalCompositeOperation = 'destination-in';
      c.fillStyle = fade;
      c.fillRect(x, y, w, h);
    }
    if (id === 'head') {
      const X = 600;
      const fade = c.createLinearGradient(X, 0, X + 28, 0);
      fade.addColorStop(0, 'rgba(0,0,0,0)');
      fade.addColorStop(1, '#000');
      c.globalCompositeOperation = 'destination-in';
      c.fillStyle = fade;
      c.fillRect(x, y, w, h);
    }
    if (id === 'floor') {
      c.clearRect(603, 290, 18, 64);
    }
    if (id === 'spurs') {
      c.clearRect(x, y, w, h);
      c.fillStyle = '#090516';
      c.fill(new Path2D('M443 261 Q443 279 421 283 Q428 291 454 276 Q454 291 434 299 Q442 305 463 286 Q462 302 447 308 Q462 314 477 295 L479 280Z'));
    }
    if (id === 'shin') {
      c.clearRect(132, 241, 16, 19);
    }
    if (id === 'paw') {
      c.clearRect(524, 216, 11, 45);
      c.clearRect(564, 279, 12, 39);
    }
    layers[id] = {
      el,
      x,
      y
    };
  }
  piece('spurs', 418, 252, 67, 61, 'M418 252 H485 V315 H418Z');
  piece('floor', 0, 270, 837, 185, 'M0 355 H115 L153 331 L138 277 L177 276 L179 321 L197 339 L225 345 L260 350 L278 366 L299 360 L307 345 L302 301 L338 301 L364 333 L397 359 L402 365 L408 354 L435 354 L442 361 L467 358 L490 354 L501 352 L514 338 L510 309 L549 307 L569 337 L596 354 L624 355 L639 334 L629 308 L678 308 L718 346 L800 355 L837 455 H0Z');
  piece('rear', 241, 131, 150, 197, 'M263 142 L369 139 Q390 249 386 283 L317 277 L333 315 L309 321 L284 291 L279 267 L280 165Z');
  piece('tail', 154, 100, 136, 116, 'M251 105 L266 113 L257 155 L235 180 L188 200 Q174 194 171 164Z');
  piece('mid', 110, 133, 98, 133, 'M184 151 L202 164 L199 194 L146 243 L139 256 L112 252 L118 183Z');
  piece('end', 95, 228, 65, 94, 'M116 241 L156 232 L140 265 L132 295 L121 318 L101 318Z');
  piece('shin', 132, 242, 160, 79, 'M143 255 L226 245 L254 258 L279 278 L272 294 L262 304 L244 319 L199 310 L168 294 L145 300 L137 282Z');
  piece('thigh', 217, 81, 120, 238, 'M254 111 L277 88 L303 91 Q309 110 320 127 Q343 196 292 252 L275 289 L260 306 L239 310 L225 281 L229 251 L247 200 L256 180 L250 167Z');
  piece('paw', 517, 217, 163, 122, 'M550 221 L574 221 L616 246 L677 306 L674 332 L655 330 L584 280 L548 279 L533 258 L532 236Z');
  piece('back', 516, 122, 98, 156, 'M524 134 L592 146 L561 193 L596 218 L608 250 L563 267 L520 234Z');
  piece('chest', 238, 0, 374, 245, 'M238 103 L268 60 L363 47 L395 12 L429 0 L545 0 L553 62 L603 85 L610 149 L558 211 Q504 242 462 208 L453 188 Q440 176 431 176 L416 177 L403 167 L390 176 L371 149 Q336 157 336 199 L324 168 L323 141 Q306 99 274 111 L238 120Z');
  piece('neck', 492, 0, 168, 173, 'M493 19 L510 0 L643 0 L640 55 Q631 78 607 97 L596 112 L571 126 L541 115 L525 83Z');
  piece('head', 581, 0, 137, 93, 'M584 20 L606 0 L715 0 L717 75 L703 83 L691 74 L683 68 L668 56 L658 49 L652 43 L647 32 L641 32 Q631 49 608 45 L593 31Z');
  piece('jaw', 636, 27, 70, 69, 'M644 34 L650 34 Q657 50 687 68 L697 80 L701 85 L694 89 L674 78 L667 67 L648 57 L638 51Z');
  piece('upper', 416, 65, 136, 188, 'M474 76 L489 69 L523 76 Q559 101 538 136 L516 155 L501 162 L504 173 Q497 198 466 211 L456 214 L455 236 L438 245 L421 231 L438 201 L448 172 L456 133 L468 123 Q461 103 474 76Z');
  piece('lower', 409, 205, 147, 129, 'M419 216 L451 225 L479 244 L496 272 L538 302 L549 321 L518 331 L481 299 L457 278 L427 254 L416 245Z');
  return layers;
}

function layer(c, part, m) {
  c.save();
  if (m) c.transform(...m);
  c.drawImage(part.el, part.x, part.y);
  c.restore();
}

// L'écoulement garde son propre sens du temps lors du retour au repos.
const wrap = (t, n) => (t % n + n) % n;

function sample(t, idle) {
  if (!idle) return joints(wrap(t, 120));
  const k = wrap(t, 48);
  const u = 24 - 24 * Math.abs(1 - k / 24);
  return joints(u - .5 * rise(u, 20, 24));
}

function bead(c, x, y, rx, ry, r, opacity = 1) {
  c.save();
  c.translate(x, y);
  c.rotate(r);
  c.globalAlpha *= opacity;
  c.beginPath();
  c.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
  c.fillStyle = '#a3968d';
  c.fill();
  c.beginPath();
  c.ellipse(-rx * .28, -ry * .16, .55 * rx, .72 * ry, 0, 0, Math.PI * 2);
  c.fillStyle = '#fffae6';
  c.fill();
  c.restore();
}

function jet(c, points, alpha = 1) {
  if (points.length < 2) return;
  c.save();
  c.globalAlpha *= alpha;
  c.lineCap = 'round';
  c.lineJoin = 'round';
  for (const [color, factor, dx] of [['#574847', 1.45, .75], ['#bcb1a3', 1, 0], ['#fff6dc', .32, -.55]]) {
    c.strokeStyle = color;
    c.beginPath();
    c.lineWidth = (points.at(-1)[2] * .4 + points[Math.floor(points.length / 2)][2] * .6) * factor;
    c.moveTo(points[0][0] + dx, points[0][1]);
    for (let i = 1; i < points.length - 1; i++) {
      const [x, y] = points[i],
        [X, Y] = points[i + 1];
      c.quadraticCurveTo(x + dx, y, (x + X) / 2 + dx, (y + Y) / 2);
    }
    c.lineTo(points.at(-1)[0] + dx, points.at(-1)[1]);
    c.stroke();
  }
  c.restore();
}

function thread(c, points, alpha = 1) {
  if (points.length < 2) return;
  c.save();
  c.globalAlpha *= alpha;
  c.lineCap = 'round';
  c.lineJoin = 'round';
  for (const [color, factor, dx] of [['#574847', 1.45, .75], ['#bcb1a3', 1, 0], ['#fff6dc', .32, -.55]]) {
    c.fillStyle = color;
    c.beginPath();
    for (let i = 0; i < points.length; i++) {
      const [x, y, w] = points[i];
      c.lineTo(x + dx - w * factor * .5, y);
    }
    for (let i = points.length - 1; i >= 0; i--) {
      const [x, y, w] = points[i];
      c.lineTo(x + dx + w * factor * .5, y);
    }
    c.closePath();
    c.fill();
  }
  c.restore();
}

function cord(c, a, b, width, bow, alpha) {
  const points = [];
  for (let i = 0; i <= 22; i++) {
    const k = i / 22,
      d = sin(k * Math.PI);
    points.push([mix(a[0], b[0], k) + bow * d, mix(a[1], b[1], k), width * (1 + 3.1 * (1 - k) ** 14 + 1.85 * k ** 21)]);
  }
  thread(c, points, alpha);
}

function underside(c, j, t) {
  const wave = t * Math.PI / 12;
  for (const [x, y, x0, y0, r, lag] of [[307, 210, 276, 371, 1.9, 1], [401, 155, 402, 369, 3.8, .4], [436, 181, 439, 366, 2.1, 1.2], [499, 213, 461, 365, 3.1, 2.4], [528, 216, 570, 371, 1.35, 1.7]]) {
    const a = at(x < 330 ? j.thigh : j.chest, x, y);
    const swing = 1.8 * sin(wave - lag) - j.rush * 23;
    cord(c, a, [x0, y0], r, swing, .72);
    const u = wrap(t + lag * 13, 24) / 24;
    bead(c, mix(a[0], x0, u) + swing * sin(u * Math.PI), mix(a[1], y0, u), r * .78, r * 1.72, atan2(a[0] - x0, y0 - a[1]), .9);
  }
}

function rain(c, t, j, idle, samples) {
  const past = [j];
  for (let i = 1; i <= 16; i++) past.push(samples[wrap(t - i, samples.length)]);
  const nozzle = past.map(p => at(p.mandible, 689, 82));
  const upper = past.map(p => at(p.head, 700, 77));
  const period = idle ? 48 : 120;
  const open = key(jawKeys, idle ? 24 - Math.abs(24 - wrap(t, 48)) : wrap(t, 120));
  // Filaments encore tendus entre les mâchoires.
  if (open > .12) {
    for (const [x, y, r] of [[685, 62, 1.85], [664, 49, 1.55], [695, 71, 1.1]]) {
      const a = at(j.head, x, y),
        b = at(j.mandible, x, y + 11);
      cord(c, a, b, r, -1.2 - 1.6 * sin(.4 * t + x), .55 * rise(open, .12, .33));
    }
  }
  const wave = Math.PI * t / 12;
  function sampleStrand(path, i, dx, fall, phase) {
    const [x, y] = path[i],
      v = x - path[i + 1][0],
      z = y - path[i + 1][1];
    const u = wrap(t - i, period);
    const thrust = idle ? 0 : rise(u, 60, 64) * rise(u, 73, 65);
    const shake = rise(u, 13, 17) * rise(u, 24, 18);
    const impulse = Math.min(6, Math.max(-5, v * .28)) + thrust * 6 + shake * 2;
    const travel = impulse * i + Math.min(i * 1.2, 9) * sin(wave - i * .41 + phase);
    const maxReach = Math.max(15, 870 - x - dx);
    return [x + dx + (travel > 0 ? maxReach * Math.tanh(travel / maxReach) : travel), y + Math.max(-3, Math.min(4, z * .15)) * i + fall * i * i + (3.1 - 4 * thrust) * i];
  }
  for (const [path, r, dx, fall, phase] of [[nozzle, 4.35, 0, 1.68, 0], [upper, 1.8, 1, 2.44, 2.6], [nozzle, 2.1, -19, 1.95, 1.8]]) {
    let streak = [];
    for (let i = 0; i <= 15; i++) {
      const stage = wrap(t - i + phase * 6, 12);
      const [x, y] = sampleStrand(path, i, dx, fall, phase);
      const extent = phase === 0 ? 15 : phase > 2 ? 6 : 5;
      if (i > extent) break;
      const visible = i < 2 || stage < 8.25;
      const width = r * (.66 + .28 * cos((stage - 3) * .65) + 1.4 * expDecay(i) + .08 * cos(phase + i));
      if (y >= 394 && streak.length) {
        const p = streak.at(-1),
          k = limit((394 - p[1]) / (y - p[1]));
        const foot = mix(p[0], x, k);
        streak.push([foot, 394, width * 1.25]);
        jet(c, streak, .94);
        streak = [];
        bead(c, foot, 394, 6 + 2 * sin(t * .4), 2.2, 0, .85);
        break;
      }
      if (y >= 394) break;
      if (visible) streak.push([x, y, width]);
      if (!visible || i === extent) {
        jet(c, streak, phase === 0 ? .97 : .82);
        if (streak.length) {
          const [u, v] = streak.at(-1);
          bead(c, u, v, r * .74, r * 1.4, 0, .93);
        }
        streak = [];
      }
    }
  }
  const a = at(j.mandible, 650, 55);
  const tip = [a[0] - 1 + 2 * cos(wave), a[1] + 24 + 11 * sin(wave)];
  cord(c, a, tip, 3, 1, .82);
  bead(c, ...tip, 2.8, 5.5, 0, .87);
  // Les petites gouttes suivent une trajectoire balistique dès qu'elles se détachent.
  for (const [start, count, speed] of idle ? [[16, 10, 5.8], [34, 4, 2.4]] : [[16, 10, 5.8], [43, 11, 4.2], [61, 12, 4.7], [68, 18, 6.6], [78, 9, 3.5], [98, 6, 3]]) {
    for (let i = 0; i < count; i++) {
      const birth = start + i % 5 * .8,
        age = wrap(t - birth, period);
      if (age > 17) continue;
      const seed = sin(i * 49.7 + start * 7.9);
      const v = speed * (.85 + .48 * seed),
        vy = -8 + 8 * cos(15.23 * i + speed);
      const src = at(samples[Math.round(birth)].mandible, 693, 82);
      const x = src[0] + age * v,
        y = src[1] + age * vy + 1.14 * age * age;
      if (y < 394 && x < 896) bead(c, x, y, 1.22 + .42 * seed, 2.61 + .82 * seed, -atan2(v, vy + age * 2.28), rise(age, 0, 1.5) * rise(age, 17, 14) * rise(x, 895, 856) * .94);
    }
  }
}

function expDecay(x) {
  return Math.exp(-x * 1.4);
}

function articulatedRenderer(img) {
  const parts = split(img);
  const wait = Array.from({
      length: 48
    }, (_, i) => sample(i, true)),
    act = Array.from({
      length: 120
    }, (_, i) => sample(i, false));
  return (c, t, idle = false) => {
    const samples = idle ? wait : act;
    const j = samples[t];
    const draw = (name, m = j[name]) => layer(c, parts[name], m);
    c.save();
    c.translate(-429, -398);
    draw('floor');
    draw('rear', j.backThigh);
    draw('end');
    draw('mid');
    draw('tail');
    draw('shin');
    draw('back');
    draw('paw');
    underside(c, j, t);
    draw('chest');
    draw('thigh');
    draw('neck', j.spine);
    draw('spurs', j.lower);
    draw('upper');
    draw('lower');
    rain(c, t, j, idle, samples);
    draw('head');
    draw('jaw', j.mandible);
    c.restore();
  };
}

// Les trois cycles partagent la ligne d'appui du sprite à (480, 450).
// Les 444 poses du bain incluent les six secondes de repos dans la crème.
export function createRenderer([sprite], signal) {
  const pose = articulatedRenderer(sprite);
  const clip = withTransparentClip(signal, {
    first: 0,
    fps: 25,
    idle(ctx, frame) {
      pose(ctx, frame % 48, true);
    }
  });
  function draw(ctx, frame, special, variant) {
    if (special && variant === 0) pose(ctx, frame);
    else clip(ctx, frame, special);
  }
  draw.prepare = clip.prepare;
  draw.setActive = clip.setActive;
  Object.defineProperty(draw, 'overlay', {
    get: () => clip.overlay
  });
  return draw;
}
