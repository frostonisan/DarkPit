// Loaded only when a level cannot decode a nature WebP, even after its retry.
// Build the same twelve 2× flight poses and eight impacts used by projectileTrails.
// The level cache owns the decoded result. No canvas is retained or drawn in combat.
import { attackTone } from './attackAppearance.js';
import { getAttackNatureRules } from '../combat/attackNature.js';
import { ATTACK_ESSENCE_COLORS } from '../data/attackList.js';

export async function makeProjectileBlob(id) {
  const sets = Object.values(ATTACK_ESSENCE_COLORS).reduce(
    (rows, color) => rows.concat(rows.map(row => [...row, color])), [[]]);
  const nature = sets.map(essences => getAttackNatureRules({ essences })).find(n => n.key === id);
  if (!nature) throw new Error('Nature de projectile inconnue');
  const sheet = makeSheet(id, attackTone(nature.natures).color);
  try {
    // Avoid waiting for an idle encoder while the animated loading screen is busy.
    // This temporary buffer is released before preparing the next sheet.
    if (Uint8Array.fromBase64) {
      const png = sheet.toDataURL('image/png');
      return new Blob([Uint8Array.fromBase64(png.slice(png.indexOf(',') + 1))], { type: 'image/png' });
    }
    return await new Promise((resolve, reject) => {
      sheet.toBlob(blob => blob ? resolve(blob) : reject(new Error('Image de projectile indisponible')), 'image/webp', .92);
    });
  } finally {
    sheet.width = 0;
  }
}

function makeSheet(id, color) {
  const sheet = document.createElement('canvas');
  sheet.width = 304;
  sheet.height = 2144;
  const c = sheet.getContext('2d', { willReadFrequently: true });
  const tau = 2 * Math.PI, { sin, cos } = Math;
  const prism = id === 'prism';
  const [edge, accent] = {
    red: ['#ff1407', '#ff7258'], blue: [color, '#ee27ff'], hybrid: [color, '#ff91fb'],
    'magical-piercing': ['#14dc70', '#b4ff9b'], 'physical-piercing': ['#ff5100', '#ffb731'],
    prism: ['#7931ff', '#c6adff'], yellow: ['#ffb300', '#fff46b'], none: ['#a9a7a5', '#c6c4bd']
  }[id];
  const bands = ['#ff434f', '#ae7aff', '#ffdf36'];
  let seed = 2178;
  function random() {
    seed = Math.imul(seed, 1664525) + 1013904223 >>> 0;
    return seed / 4294967296;
  }
  const motes = Array.from({
    length: 18
  }, () => [random(), random() - .5, random(), random()]);
  function cell(x, y, w, h, dx, dy) {
    c.save();
    c.setTransform(2, 0, 0, 2, 2 * x, 2 * y);
    c.beginPath();
    c.rect(0, 0, w, h);
    c.clip();
    c.translate(dx, dy);
  }
  function glow(x, y, w, h, col, opacity = 1) {
    c.save();
    c.globalAlpha *= opacity;
    c.translate(x, y);
    c.scale(w, h);
    const gradient = c.createRadialGradient(0, 0, 0, 0, 0, 1);
    gradient.addColorStop(0, col);
    gradient.addColorStop(.38, col + '75');
    gradient.addColorStop(1, col + '00');
    c.fillStyle = gradient;
    c.fillRect(-1, -1, 2, 2);
    c.restore();
  }
  function shape(pts, fill) {
    c.beginPath();
    c.moveTo(...pts[0]);
    for (let i = 1; i < pts.length; i++) c.lineTo(...pts[i]);
    c.closePath();
    c.fillStyle = fill;
    c.fill();
  }
  function gem(x, y, w, h, a, col) {
    c.save();
    c.translate(x, y);
    c.rotate(a);
    shape([[w, 0], [0, h], [-w, 0], [0, -h]], col);
    shape([[-w, 0], [0, -h], [w, 0], [0, -h * .23]], '#ffffffbf');
    shape([[w, 0], [0, h], [-w, 0], [w * .32, h * .27]], '#130b394f');
    c.restore();
  }
  function spark(x, y, r, col) {
    c.save();
    c.translate(x, y);
    c.scale(r, r);
    c.beginPath();
    c.moveTo(1, 0);
    for (let n = 0; n < 4; n++) {
      c.quadraticCurveTo(.075, .075, 0, 1);
      c.rotate(tau / 4);
    }
    c.fillStyle = col;
    c.fill();
    c.restore();
  }
  for (let i = 0; i < 12; i++) {
    cell(0, i * 64, 152, 64, 120, 32);
    paintFlight(c, id, color, i);
    c.restore();
  }
  for (let i = 0; i < 8; i++) {
    cell(i % 2 * 76, 768 + Math.floor(i / 2) * 76, 76, 76, 38, 38);
    const t = i / 8,
      u = 1 - (1 - t) ** 2.4;
    c.globalAlpha = 1 - t;
    if (id !== 'none') {
      glow(0, 0, 36, 36, edge);
      glow(0, 0, 19, 18, accent);
      spark(0, 0, 30 * (1 - t), '#ffffff');
      c.beginPath();
      c.arc(0, 0, 8 + u * 24, 0, tau);
      c.strokeStyle = accent;
      c.lineWidth = 2.5 * (1 - t);
      c.stroke();
    }
    for (let j = 0; j < 18; j++) {
      const a = j * 2.4,
        r = 4 + (10 + 19 * motes[j][2]) * u;
      const col = prism ? bands[j % 3] : j % 2 ? color : accent;
      gem(r * cos(a), r * sin(a), 2 + (1 - t) * 5, 1.1 + 1.2 * t, a + (id === 'none' ? i : 0), col);
    }
    c.restore();
  }
  return sheet;
}

// Shared by the twelve flight poses. Bends are drawn along the ribbon itself.
function paintFlight(c, id, tone, frame) {
  const tau = Math.PI * 2, { sin, cos, pow } = Math;
  const phase = frame / 12,
    a = phase * tau;
  const [ink, glint, glow, length, bend] = {
    none: ['#b2c3d2', '#ecf7ff', '#a8bbce', 67, 7],
    red: ['#ff381f', '#ffbc77', '#ff2610', 96, 12],
    blue: ['#9850ff', '#e3baff', '#7d28ff', 93, 0],
    yellow: ['#ffce36', '#fff6a0', '#ffba22', 106, 13],
    hybrid: ['#ee51ff', '#ffbcf9', '#df26ff', 97, 0],
    'physical-piercing': ['#ff8125', '#ffdc91', '#ff610b', 94, 10.5],
    'magical-piercing': ['#42efb1', '#beffde', '#39e992', 102, 0],
    prism: ['#a78dff', '#f4e3ff', '#9561ff', 98, 0]
  }[id];
  const white = '#fffefa';
  const alpha = (color, k) => color + Math.round(255 * Math.max(0, Math.min(1, k))).toString(16).padStart(2, '0');
  // Tangent to the launch vector at the tip, with a shallower echo farther back.
  const path = d => bend * pow(Math.max(0, (d - 14) / (length - 14)), 2);
  function haze(x, y, rx, ry, col, k = 1, angle = 0) {
    c.save();
    c.translate(x, y);
    c.rotate(angle);
    c.scale(rx, ry);
    const g = c.createRadialGradient(0, 0, 0, 0, 0, 1);
    for (const [p, b] of [[0, 1], [.20, .77], [.45, .36], [.74, .092], [1, 0]]) g.addColorStop(p, alpha(col, k * b));
    c.fillStyle = g;
    c.fillRect(-1, -1, 2, 2);
    c.restore();
  }
  function poly(points, col) {
    c.beginPath();
    c.moveTo(...points[0]);
    for (const point of points.slice(1)) c.lineTo(...point);
    c.closePath();
    c.fillStyle = col;
    c.fill();
  }
  // A ribbon narrows continuously. No flat caps or visible start at the tail.
  const steps = 72,
    lower = new Float64Array(steps + 1);
  function silk(len, width, col, opacity, offset = () => 0, begin = 0) {
    c.beginPath();
    for (let i = 0; i <= steps; i++) {
      const t = i / steps,
        d = begin + t * len,
        y = path(d) + offset(t);
      const h = width * .5 * pow(1 - t, .67);
      if (i === 0) c.moveTo(-d, y - h);
      else c.lineTo(-d, y - h);
      lower[i] = y + h;
    }
    for (let i = steps; i >= 0; i--) c.lineTo(-begin - len * i / steps, lower[i]);
    c.closePath();
    const g = c.createLinearGradient(-begin, 0, -len - begin, 0);
    for (const [u, k] of [[0, 1], [.12, .89], [.4, .57], [.68, .29], [.86, .13], [1, 0]]) g.addColorStop(u, alpha(col, opacity * k));
    c.fillStyle = g;
    c.fill();
  }
  function streak(len, w, op, off = () => 0, start = 0, col = ink) {
    silk(len, w * 4.8, col, op * .145, off, start);
    silk(len, w * 2.5, col, op * .28, off, start);
    silk(len, w, col, op * .92, off, start);
  }
  function sliver(x, y, len, h, col) {
    poly([[x + len * .28, y], [x, y - h * .5], [x - len, y], [x, y + h * .5]], col);
  }
  function glimmer(x, y, r, col, rot = 0) {
    c.save();
    c.translate(x, y);
    c.rotate(rot);
    poly([[-r, 0], [-.11 * r, -.09 * r], [0, -r * .72], [.10 * r, -.09 * r], [r, 0], [.10 * r, .09 * r], [0, r * .72], [-.11 * r, .09 * r]], col);
    c.restore();
  }
  function motes(count, spread, material = glint) {
    for (let i = 0; i < count; i++) {
      const t = (phase + i * .618034) % 1,
        p = i * 2.39996;
      const d = 9 + t * length * .93,
        x = -d,
        y = path(d) + (sin(p) * .71 + cos(p * 5 + tau * t) * .34) * (1.2 + spread * t);
      const r = .32 + .68 * (.5 + .5 * cos(p * 1.65)),
        f = pow(sin(Math.PI * t), .78) * (.61 + .32 * sin(p + t * 11));
      const col = i % 3 === 0 ? tone : material;
      haze(x, y, 3.8 * r, 2.4 * r, col, .54 * f);
      sliver(x, y, 1.1 + 2.35 * r, .7 + r, alpha(col, col === tone ? .86 * f : f));
      if (i % 4 === 0) glimmer(x, y, 1.65 * r, alpha(white, .72 * f), .25);
    }
  }
  const beat = 1 + .046 * sin(a);
  function light(size, weight = 1) {
    haze(-5, 0, 29 * size, 12 * size, glow, .37 * weight);
    haze(-.9, 0, 12.6 * size, 10.4 * size, glow, .76 * weight);
    haze(0, 0, 7.8 * size, 5.9 * size, glint, .94 * weight);
    haze(0, 0, 5.1 * size, 4.7 * size, white, .98 * weight);
  }
  function seed(len, h, col = white) {
    c.beginPath();
    c.moveTo(3.1, 0);
    c.bezierCurveTo(2.4, -h * .64, -1.7, -h * .77, -len, 0);
    c.bezierCurveTo(-1.7, h * .77, 2.4, h * .64, 3.1, 0);
    c.fillStyle = col;
    c.fill();
  }
  function wave(t) {
    return sin(8.35 * t - a) * sin(Math.PI * t);
  }
  if (id === 'none') {
    silk(length, 4.4, tone, .14);
    streak(length, 1.05, .72, t => .5 * sin(t * 8 - a) * t, 1, '#bcc8d2');
    silk(49, .56, white, .77, t => -1.6 * sin(t * 3.1), 1);
    motes(7, 6, '#d4ebff');
    light(.77, .61);
    const v = 1.8 + .4 * sin(a);
    poly([[-8, 0], [-2, -v], [1.6, -1.3], [4, 0], [0, 2.1], [-4, 1.7]], '#687484');
    poly([[-8, 0], [-2, -v], [1.6, -1.3], [4, 0], [-1, -.38]], '#cedbe3');
    poly([[-1, -.38], [4, 0], [0, 2.1]], '#f7fbff');
    sliver(-1, -.45, 7, .96, white);
    glimmer(2.2, -.44, 2.6, white, .25);
  } else if (id === 'red') {
    const flick = t => sin(t * 16 - a) * t * 2.8;
    streak(length, 2.6, .96, flick);
    silk(71, 1.5, glint, .9, t => sin(t * 16 - a) * t * 1.4);
    for (const s of [-1, 1]) {
      const ember = t => s * 2.8 * sin(t * Math.PI) * (.88 + .43 * cos(t * 13 - a + s)) + sin(t * 10 - a) * t * 1.7;
      silk(63 + s * 10, 1.55, ink, .7, ember, 4);
      silk(53 + s * 8, .56, glint, .85, ember, 5);
    }
    motes(14, 9, '#ffb665');
    light(1.13 * beat);
    seed(19, 5.8, '#ff9b56');
    seed(13, 3.65, white);
    haze(.4, 0, 3.2, 2.7, white, .87);
  } else if (id === 'yellow') {
    streak(length, 1.18, .87);
    silk(95, .73, glint, 1);
    silk(73, .62, tone, .67, t => sin(t * 2.6) * 2.1, 7);
    motes(5, 5);
    light(.95, .84);
    sliver(1, 0, 19, 3.05, '#fff291');
    sliver(2, 0, 17, 1.75, white);
    glimmer(1.8, 0, 5.65 * beat, white, .1);
    haze(0, 0, 15, 1.1, glint, .85);
  } else if (id === 'blue') {
    streak(length, 2.4, .84, t => wave(t) * .93);
    for (const s of [-1, 1]) {
      const spin = t => s * (1.4 + 3.1 * t) * sin(t * 9.5 - a) * sin(Math.PI * Math.min(1, t + .10));
      silk(length - 5, 1.06, glint, .72, spin, 3);
      silk(length - 6, 3.4, ink, .22, spin, 3);
    }
    motes(13, 10);
    light(1.15 * beat);
    haze(-.7, 0, 4.2, 4.1, '#c894ff', 1);
    c.save();
    c.rotate(-.43 + .13 * sin(a));
    c.beginPath();
    c.ellipse(-.75, 0, 7.3, 2.56, 0, a, a + Math.PI * 1.25);
    c.strokeStyle = '#e7c7ffd7';
    c.lineWidth = .72;
    c.stroke();
    glimmer(7.3 * cos(a) - .75, 2.56 * sin(a), 1.85, white);
    c.restore();
    seed(7.9, 4.55, '#faf5ff');
    haze(.2, -.16, 2.52, 2.52, white, 1);
  } else if (id === 'hybrid') {
    streak(length, 1.84, .77);
    const arc = t => {
      const x = t * 15,
        k = Math.floor(x),
        d = x - k;
      const knot = j => sin(j * 3.64 + a) * 2.48 + cos(j * 5.2 - a) * 1.12;
      return ((1 - d) * knot(k) + d * knot(k + 1)) * (.21 + sin(Math.PI * t));
    };
    streak(88, 1.06, .94, arc, 2, '#ff77fb');
    silk(86, .65, white, .85, arc, 2);
    silk(62, .75, '#df8aff', .86, t => -arc(t) * 1.36, 9);
    motes(8, 9);
    light(1.08 * beat);
    sliver(1, 0, 14, 3.25, '#fff1fa');
    glimmer(0, 0, 7.75 * beat, white, .32);
    glimmer(0, 0, 5.1 * beat, '#fffafd', -.49);
  } else if (id === 'physical-piercing') {
    for (const s of [-1, 1]) {
      const arc = t => s * (1.92 + sin(t * 2.5)) * sin(Math.min(1, t * 3.4) * 1.57);
      streak(length - 9, 1.2, .95, arc, 2);
      silk(length - 12, .72, glint, .65, arc, 2);
    }
    streak(72, 1.35, .86);
    silk(46, .9, glint, .94);
    motes(9, 8);
    light(1);
    for (let n = 0; n < 2; n++) {
      const t = (phase + n * .5) % 1,
        h = 2 + 5 * t,
        x = -5 - 24 * t;
      c.beginPath();
      c.moveTo(x - 3, -h);
      c.quadraticCurveTo(x + 2, 0, x - 3, h);
      c.strokeStyle = alpha(glint, .78 * pow(1 - t, .92));
      c.lineWidth = .87;
      c.stroke();
    }
    sliver(0, 0, 11, 5.5, '#ffbe64');
    sliver(1, 0, 10, 3.3, white);
    haze(.3, 0, 4, 2.7, white, .83);
  } else if (id === 'magical-piercing') {
    const stream = t => wave(t) * 2.67;
    streak(length, 2.15, .88, stream);
    silk(length - 4, .88, glint, .9, stream);
    silk(87, 1.12, tone, .85, t => -stream(t) * 1.23, 1);
    silk(76, .69, '#b3fff6', .79, t => sin(8 * t + a) * sin(t * 3.14) * 3.4, 2);
    motes(10, 9, '#b4ffe1');
    light(1.07 * beat);
    seed(14, 4.5, '#baffdc');
    seed(9, 3.05);
    for (const s of [-1, 1]) silk(21, 1, '#eefff4', .84, t => s * 3 * sin(Math.PI * t), -1);
  } else {
    const split = ['#ff739e', '#b68aff', '#68ecff'];
    for (let i = 0; i < 3; i++) {
      const off = t => (i - 1) * 3.6 * sin(t * 2.72) + sin(t * 7 - a + 2 * i) * t * .92;
      streak(length - i * 4, 1.22, .96, off, 1, split[i]);
      silk(53, .52, white, .64, off, 1);
    }
    motes(10, 7);
    light(1.02);
    const y = 2.9 + .48 * cos(a);
    poly([[-6, 0], [0, -y], [4, 0], [0, y]], '#fff9ff');
    poly([[-6, 0], [0, -y], [.86, -.2]], '#ffc9ea');
    poly([[-6, 0], [.86, -.2], [0, y]], '#93f6ff');
    glimmer(.5, -.4, 4.65, white, .56);
  }
}
