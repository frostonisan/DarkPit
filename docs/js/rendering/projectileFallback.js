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
  const source = makeSheet(id, attackTone(nature.natures).color);
  const curved = !nature.colors.includes(ATTACK_ESSENCE_COLORS.BLUE);
  const sheet = curved ? curveTrail(source, id) : source;
  if (curved) source.width = 0;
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
  const ghost = id === 'magical-piercing',
    prism = id === 'prism',
    kinetic = id === 'physical-piercing';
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
    length: 26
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
  function shape(pts, fill, width = 0) {
    c.beginPath();
    c.moveTo(...pts[0]);
    for (let i = 1; i < pts.length; i++) c.lineTo(...pts[i]);
    if (width) {
      c.lineWidth = width;
      c.lineJoin = 'round';
      c.lineCap = 'round';
      c.strokeStyle = fill;
      c.stroke();
    } else {
      c.closePath();
      c.fillStyle = fill;
      c.fill();
    }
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
  function dust(t, limit, span) {
    for (let n = 0; n < limit; n++) {
      const [start, y0, z, j] = motes[n],
        u = (t + start) % 1;
      const x = -9 - u * span * (.6 + .4 * j),
        y = y0 * (14 + 18 * u) + sin(z * tau + u * 7) * 2,
        r = (.62 + z * 1.24) * (1 - u * .58);
      c.globalAlpha = Math.min(1, 6 * u, (1 - u) * 3);
      if (id === 'none') gem(x, y + u * u * 7, r * 1.8, r * 1.45, u * 9, '#a69b90');else if (prism) gem(x, y, 2.4 * r, r, u * 6, bands[n % 3]);else if (ghost || id === "blue" || id === "hybrid") {
        glow(x, y, r * 3, r * 3, edge);
        spark(x, y, r * 1.9, ghost ? '#ebffcb' : '#fff3ff');
      } else shape([[x, y], [x - r * (kinetic ? 3 : 6), y + .5 - j]], n % 3 === 0 ? '#fffcd7' : accent, r * .88);
    }
    c.globalAlpha = 1;
  }
  function stone(a) {
    for (let j = 0; j < 4; j++) {
      const offset = j * 3.18;
      shape([[-5, offset - 5], [-63 + 6 * j + sin(a + j) * 8, offset - 5.3]], '#ebebea69', .9);
    }
    c.save();
    c.rotate(a);
    const pts = [[-11, 1], [-6, -8], [2, -10], [10, -5], [11, 2], [5, 9], [-6, 7]];
    shape(pts, '#201e25', 2.4);
    const tones = ['#646068', '#b3ac9d', '#ddd7c9', '#93919a', '#595660', '#797780', '#39383f'];
    for (let j = 0; j < 7; j++) shape([pts[j], pts[(j + 1) % 7], [2, -2]], tones[j]);
    shape([[-5, -2], [2, -6], [6, -1], [0, 4], [-5, 2]], '#939098');
    shape([[-5, -2], [2, -6], [6, -1], [1, -3]], '#f7f2eb');
    shape([[-9, 2], [-4, 3], [-1, 1], [2, 2], [5, 1], [2, 3], [-2, 2], [-4, 4]], '#252330a0');
    for (const [x, y, j] of motes) {
      const px = (x - .5) * 13,
        py = y * 11;
      shape([[px, py], [px + 1.4, py + .2], [px + .65, py + 1]], j > .57 ? '#fff5cd68' : '#17131d66');
    }
    c.restore();
  }
  function piercing(a) {
    glow(-25, 0, 89, 9, edge);
    glow(0, 0, 23, 14, accent);
    for (const s of [-1, 1]) {
      const w = 4 + 1.6 * sin(a);
      shape([[-96, 7 * s], [-30, s * w], [10, 0], [-35, s * w * .62]], color);
      shape([[-36, 0], [-14, s * 3], [-24, s * 8], [5, 0]], '#ffbe00');
    }
    shape([[-117, 0], [-8, -2.5], [30, 0], [-8, 2.5]], '#fff9ad');
    shape([[-75, 0], [1, -1.2], [28, 0], [1, 1.2]], '#ffffff');
    spark(2, 0, 10 + 2 * sin(a * 2), '#ffffff');
  }
  function rupture(a) {
    glow(-17, 0, 71, 16, edge, .96);
    glow(1, 0, 22, 22, edge);
    for (let j = -2; j < 3; j++) {
      const y = j * 3.4;
      shape([[-101 + sin(a + j) * 9, y * 1.35], [-9, y - 2], [7, 0], [-14, y + .5]], j === 0 ? '#fff9a6' : '#ff6609');
    }
    for (let j = 0; j < 3; j++) {
      const q = (j + a / tau) / 3;
      c.globalAlpha = 1 - q * .9;
      c.beginPath();
      c.ellipse(-10 - 59 * q, 0, 4 + 5 * q, 10 + 13 * q, 0, 0, tau);
      c.strokeStyle = accent;
      c.lineWidth = 2.5 - 1.6 * q;
      c.stroke();
    }
    c.globalAlpha = 1;
    glow(1, 0, 17, 17, '#ffe848');
    glow(-3, 0, 13, 12, '#fffada');
    c.save();
    c.rotate(a);
    for (let i = 0; i < 9; i++) {
      c.rotate(tau / 9);
      const r = 9 + motes[i][2] * 3,
        inner = 3 + 4 * motes[i][3];
      const p = [[inner, 0], [r - 2, -3], [r, -2], [r + .6, 2.4], [r - 3, 3.8]];
      shape(p, '#ffaf29', 1.3);
      shape(p, i % 2 ? '#872903' : '#ce4600');
      shape([[r - 2, -2.8], [r, -2], [r + .6, 2.4], [r - 1, .8]], '#ffdd5d');
    }
    c.restore();
    glow(0, 0, 7, 7, '#ffffb2');
    spark(0, 0, 5, '#ffffff');
  }
  function specter(a) {
    glow(-16, 0, 74, 21, edge, .73);
    glow(0, 0, 24, 24, accent);
    for (let j = 0; j < 5; j++) {
      const p = [],
        q = [],
        s = j - 2;
      for (let i = 0; i <= 36; i++) {
        const u = i / 36,
          x = -u * (104 - 6 * Math.abs(s));
        const y = s * 3.2 + (4 + u * 4) * sin(a - 8 * u + s * .79) - u * u * 8;
        const r = (1 - u) ** 1.55 * (j === 2 ? 5 : 3.3);
        p.push([x, y - r]);
        q.push([x, y + r]);
      }
      shape([...p, ...q.reverse()], ['#14f0a887', '#41ed81d9', '#e2ffac', '#75ffafdb', '#71ed64b0'][j]);
    }
    c.save();
    c.rotate(sin(a) * .12);
    c.beginPath();
    c.ellipse(0, 0, 11, 12.5, .25, 0, tau);
    c.fillStyle = '#cefcb2';
    c.fill();
    c.beginPath();
    c.ellipse(2, 1, 8.9, 10, .12, 0, tau);
    c.fillStyle = '#04342a';
    c.fill();
    for (const s of [-1, 1]) {
      const x = 3 + s * 3.6;
      shape([[x - 3 * s, -.6], [x + 2.6 * s, -4], [x + 1.1 * s, 1.9], [x - 1.5 * s, 2.6]], '#acff74');
      glow(x, 0, 3.8, 3.8, '#deffbb');
    }
    c.restore();
  }
  function convergence(a) {
    glow(-24, 0, 87, 20, color, .72);
    glow(0, 0, 27, 26, '#d58bff');
    for (let j = 0; j < 3; j++) {
      const s = j - 1,
        h = sin(a + j * 1.3) * 4;
      const p = [],
        q = [];
      for (let i = 0; i <= 36; i++) {
        const u = i / 36,
          x = -u * (103 + s * 8);
        const y = (s * 9 + h) * sin(u * 2.7) + 3 * u * sin(a - u * 8 + j);
        const r = (1 - u) * 2.5 + .15;
        p.push([x, y - r]);
        q.push([x, y + r]);
      }
      shape(p, bands[j] + '55', 5);
      shape([...p, ...q.reverse()], bands[j]);
      shape(p, '#fffdf4c4', .69);
    }
    c.save();
    c.rotate(a);
    const facets = [[0, -18], [11, -4], [10, 5], [0, 18], [-10, 5], [-11, -4]];
    for (let j = 0; j < 6; j++) {
      const face = [facets[j], facets[(j + 1) % 6], [0, 0]];
      shape(face, bands[j % 3]);
      shape(face, '#ffffffcc', .94);
    }
    gem(0, 0, 6.6, 17, 0, '#eadeff');
    shape([[-10, -4], [9, 4], [0, -17]], '#ffffff62');
    c.restore();
    for (let j = 0; j < 3; j++) {
      const t = a + j * tau / 3;
      gem(22 * cos(t), 22 * sin(t), 4.8, 2.4, t + tau / 4, bands[j]);
    }
    glow(0, 0, 10, 10, '#ffeaff');
    spark(0, 0, 9, '#ffffff');
  }
  function blaze(a) {
    glow(-25, 0, 85, 19, edge);
    glow(0, 0, 29, 25, edge);
    for (let j = -3; j <= 3; j++) {
      const points = [],
        lower = [];
      for (let i = 0; i <= 24; i++) {
        const u = i / 24,
          x = -u * (88 + 14 * sin(j * 3.7 + a));
        const y = j * 2.7 + u * (4 * sin(a + j - 10 * u) + 3 * sin(24 * u + j * 2 - a));
        const r = (1 - u) * (4 + sin(u * 32 + a + j));
        points.push([x, y - r]);
        lower.push([x, y + r]);
      }
      shape([...points, ...lower.reverse()], j === 0 ? '#fffabc' : Math.abs(j) === 1 ? '#ff6460' : '#ff1510d9');
    }
    glow(0, 0, 17, 14, '#fffada');
    c.beginPath();
    c.ellipse(0, 0, 11 + sin(a), 8, 0, 0, tau);
    c.fillStyle = '#fffbec';
    c.fill();
  }
  function eclipse(a) {
    glow(-19, 0, 76, 20, edge);
    glow(0, 0, 30, 30, accent);
    for (let j = 0; j < 3; j++) {
      const points = [];
      for (let i = 0; i <= 34; i++) {
        const u = i / 34;
        points.push([-u * 99, sin(a - u * 10 + j * tau / 3) * (8 + u * 7) * (1 - u * .88)]);
      }
      shape(points, edge + '68', 6);
      shape(points, j ? color : accent, 2.4);
      shape(points, '#ffecff', .65);
    }
    c.beginPath();
    c.arc(0, 0, 11.5, 0, tau);
    c.fillStyle = '#10002c';
    c.fill();
    c.lineWidth = 1.6;
    c.strokeStyle = '#ffbbff';
    c.stroke();
    for (const [w, h, angle, phase] of [[15, 14, .4, a], [21, 5, -.35 + sin(a) * .12, -a], [18, 3, .54, a]]) {
      c.save();
      c.rotate(angle);
      c.beginPath();
      c.ellipse(0, 0, w, h, 0, phase, phase + tau * .73);
      c.strokeStyle = w === 15 ? accent : '#fff3ff';
      c.lineWidth = 1.15;
      c.stroke();
      spark(w * cos(phase), h * sin(phase), 4, '#fff3ff');
      c.restore();
    }
    spark(9, -7, 7, '#fff3ff');
  }
  function lightning(a) {
    glow(-22, 0, 92, 17, edge);
    glow(-1, 0, 25, 25, accent);
    const points = [[0, 0]];
    for (let j = 1; j <= 16; j++) {
      const y = sin(j * 3.2 + a) * 7 + motes[j][1] * 16;
      const x = -j * 6.8;
      points.push([x, y]);
      if (j % 3 === 0) shape([[x, y], [x - 8, y + 5], [x - 12, y + 2], [x - 20, y + sin(a + j) * 16]], color, 1.3);
    }
    shape(points, edge + '55', 9);
    shape(points, accent, 4);
    shape(points, '#fff1ff', 1.8);
    for (const s of [-1, 1]) shape([[-35, s * 3], [-21, (9 + sin(a) * 5) * s], [-16, 6 * s], [-10, 9 * s], [6, 0]], '#fff4ff', 1.5);
    spark(0, 0, 20, '#ffffff');
    c.save();
    c.rotate(.83 + sin(a) * .3);
    spark(0, 0, 14, '#ffffff');
    c.restore();
  }
  const render = {
    red: blaze,
    blue: eclipse,
    hybrid: lightning,
    none: stone,
    yellow: piercing,
    'physical-piercing': rupture,
    'magical-piercing': specter,
    prism: convergence
  }[id];
  for (let i = 0; i < 12; i++) {
    cell(0, i * 64, 152, 64, 120, 32);
    dust(i / 12, id === 'none' ? 13 : 26, id === 'none' ? 62 : 103);
    render(i * tau / 12);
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
// La pointe suit déjà la tangente de la trajectoire. La traînée décrit
// l'arc derrière elle, sans toucher à la tête ni aux huit poses d'impact.
function curveTrail(source, id) {
  const sheet = document.createElement('canvas');
  sheet.width = source.width;
  sheet.height = source.height;
  const g = sheet.getContext('2d', { willReadFrequently: true });
  const flightHeight = 12 * 128,
    join = 208; // à 2x, 16 px derrière la pointe
  g.drawImage(source, join, 0, 304 - join, flightHeight, join, 0, 304 - join, flightHeight);
  g.drawImage(source, 0, flightHeight, 304, 608, 0, flightHeight, 304, 608);
  // Même inflexion sur le sillage plus court des fragments de roche.
  const factor = id === 'none' ? .003 : .00165;
  const drop = x => Math.min(36, factor * (join - x) ** 2 / 2);
  for (let x = 0; x < join; x += 8) {
    const start = drop(x),
      end = drop(x + 8);
    g.setTransform(1, (end - start) / 8, 0, 1, x, start);
    for (let y = 0; y < flightHeight; y += 128) {
      const height = 128 - Math.ceil(start);
      g.drawImage(source, x, y, 8, height, 0, y, 8, height);
    }
  }
  return sheet;
}
