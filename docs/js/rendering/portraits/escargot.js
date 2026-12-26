// The Dark Pit · Escargot coulissant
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
function corps(t) {
  const s = mod(t, 50) * T / 50;
  const key = (...v) => interp(t, [100, 0, ...v, 200, 0]);
  const zoom = key(110, .68, 117, 1, 125, .78, 144, 0);
  const vx = key(114, 10, 128, 3, 142, 8, 152, 20, 154, 16, 159, -57, 162, -61, 169, -52, 177, 6, 181, -3, 186, 0);
  const vy = key(116, 12, 126, 4, 144, -11, 151, -16, 154, -15, 159, 61, 163, 66, 170, 54, 177, -9, 181, 4, 187, 0);
  const bow = key(115, 6, 127, 0, 145, -6, 154, -6, 160, 14, 169, 6, 178, 0);
  const lean = key(114, 4, 127, 0, 150, 4, 154, 5, 160, -8, 166, 2, 171, -4, 179, 3, 184, 0);
  const shellX = 8.1 * sin(s - 1.6) + 1.4 * sin(2 * s - .66) + key(112, 3, 123, 0, 154, 2, 163, -13, 173, -8, 181, 0);
  const shellY = 3.15 * cos(s - .55) + 1.46 * sin(2 * s - 1.3) + key(112, 1, 120, 0, 155, 0, 159, -9, 165, 5, 171, 1, 177, 0);
  const sa = 4.5 * sin(s - 2.2) + .84 * cos(2 * s - 1.7) + lean;
  const dx = 10.4 * sin(s + .66) + 3 * cos(2 * s) + vx,
    dy = 5.1 * sin(s - 1) + 1.7 * cos(2 * s - .7) + vy;
  const rock = 3.43 * sin(s - 1.77) + bow;
  return {
    s,
    t,
    sa,
    shellX,
    shellY,
    dx,
    dy,
    rock,
    zoom,
    shock: win(t, 154, 159, 169, 178)
  };
}
function peau(p, x, y) {
  const q = x * .033 - p.s;
  const floorWeight = ease((y - 217) / 46),
    foot = ease((y - 169) / 79);
  const hx = ease((x - 169) / 162),
    hy = ease((262 - y) / 110);
  const head = hx * hy;
  const squeeze = p.shock * ease((x - 164) / 154);
  const ripple = (.52 + .48 * cos(q)) ** 2.75;
  const sx = 7.6 * sin(q - .15) * (.53 + .47 * foot) + 3.6 * sin(p.s + .47) * foot;
  const sy = (2.6 - 13.6 * ripple) * (.43 + .57 * foot);
  const k = 1 - ease((y - 242) / 21);
  const a = p.rock * D;
  const tx = p.dx + (cos(a) - 1) * (x - 337) - sin(a) * (y - 140);
  const ty = p.dy + sin(a) * (x - 337) + (cos(a) - 1) * (y - 140);
  const pull = 1 - .28 * p.shock;
  const belly = clip((262 - y) / 143);
  return [x + mix(sx + 2.2 * sin(p.s - .73) * (1 - foot), tx * pull, head), y + mix(sy * k, ty, mix(head, belly, squeeze)) + floorWeight * 1.25 * sin(q + .7)];
}
function coquille(p, x, y) {
  return rot([189 + p.shellX, 193 + p.shellY], x - 189, y - 193, p.sa);
}
function globe(t) {
  const r = interp(t, [112, 0, 117, 11, 122, 18, 126, 27, 135, 32, 144, 34, 150, 34, 153, 37, 154, 0]);
  const x = interp(t, [112, 414, 119, 424, 128, 453, 134, 467, 145, 444, 149, 443, 153, 455]);
  const y = interp(t, [112, 254, 119, 243, 125, 221, 129, 195, 135, 151, 143, 98, 148, 74, 153, 51]);
  return {
    x,
    y,
    r,
    poke: win(t, 144, 148, 152, 154)
  };
}
function pose(f) {
  const t = mod(f, 200),
    p = corps(t),
    s = p.s,
    u = mod(t, 100),
    bulle = globe(t);
  const key = (...v) => interp(t, [0, 0, ...v, 200, 0]);
  const small = peau(p, 341, 121),
    large = peau(p, 324, 121);
  const lng = key(10, 9, 25, -20, 38, 10, 47, 19, 61, -24, 73, -15, 86, 13, 100, 0, 114, 10, 126, 16, 136, 18, 148, 14, 153, 12, 157, -15, 163, 0, 170, 0, 176, -16, 184, -7, 192, 1);
  const lngY = key(10, 3, 25, 14, 38, 8, 47, 1, 60, 8, 73, -14, 86, -6, 100, 0, 114, 6, 126, 14, 141, 2, 153, 3, 157, 11, 174, 3, 177, -24, 181, 7, 187, -6, 193, 0);
  const smx = key(12, 12, 27, 6, 34, -8, 45, -17, 56, 4, 63, 15, 78, 12, 87, -8, 100, 0, 116, 7, 129, 25, 140, 21, 145, 6, 153, 2, 155, -11, 169, 0, 179, -6, 184, 17, 190, 2);
  const smy = key(11, -12, 24, 7, 36, 23, 48, -10, 62, 12, 73, 9, 87, -10, 100, 0, 115, 21, 123, 26, 134, 19, 142, 8, 149, 0, 154, 0, 171, 0, 183, -15, 191, 0);
  let hide1 = win(t, 155, 160, 171, 177),
    hide2 = win(t, 154, 158, 177, 184);
  const far = add(small, 37 + smx + 6.6 * sin(s - .7), -80 + smy + 5 * cos(2 * s - .8)),
    near = add(large, -2 + lng + 6.3 * sin(s - 1.9), -103 + lngY + 5.1 * sin(s - 2.41));
  let meet = win(t, 141, 147, 153, 156);
  far[0] = mix(far[0], bulle.x - 39, meet);
  far[1] = mix(far[1], bulle.y + 6, meet);
  const each = (a, b, h, dx, dy) => [mix(b[0], a[0] + dx, h), mix(b[1], a[1] + dy, h)];
  const one = each(large, near, hide1, -5, -5),
    two = each(small, far, hide2, 9, -3);
  const dyEyes = two[1] - one[1];
  if (abs(dyEyes) < 36 && t < 100) two[0] = max(two[0], one[0] + sqrt(36 * 36 - dyEyes * dyEyes));
  const looking = win(t, 109, 117, 153, 156);
  const lookx = key(6, .1, 15, -.86, 31, -.85, 34, .5, 43, .5, 47, 1, 54, .96, 58, -.75, 66, -.63, 71, .1, 87, .09, 92, .61, 100, 0, 156, 0, 164, -.3, 175, .8, 183, .55, 185, -.47, 194, -.4);
  const looky = key(8, .1, 19, .78, 27, .73, 35, -.3, 46, .7, 56, .14, 66, -.14, 73, .53, 87, .32, 94, -.12, 100, 0, 159, 0, 176, -.83, 182, .42, 187, .8, 194, .63);
  function eye(A, B, i, hidden) {
    let h = i ? 12.5 : 19.2;
    const dx = bulle.x - B[0],
      dy = bulle.y - B[1],
      d = max(1, hypot(dx, dy));
    const x = mix((i ? .51 : .16) + lookx * (i ? .7 : .97) + .09 * sin(s), dx / d, looking),
      y = mix((i ? -.12 : -.47) + looky * .94, dy / d, looking);
    const blink = max(win(u, 28 + i * 4, 30 + i * 4, 31 + i * 4, 34 + i * 4) * (t < 100 ? 1 : 0), win(u, 79 + i * 3, 81 + i * 3, 82 + i * 3, 85 + i * 3) * (t < 100 ? 1 : 0), win(t, 153 - i, 156, 169 + i * 6, 174 + i * 6), win(t, 189 + i * 2, 191 + i * 2, 192 + i * 2, 194 + i * 2));
    return {
      base: A,
      end: B,
      dir: [x, y],
      r: h * (1 - hidden * .88),
      blink,
      hidden,
      curve: (i ? -13 : -17) + 8 * sin(s - .91 + i * 1.3) + 6 * sin(2 * s - 2.03) + 9 * p.shock
    };
  }
  return {
    ...p,
    bulle,
    yeux: [eye(large, one, 0, hide1), eye(small, two, 1, hide2)],
    snout: peau(p, 401, 157),
    index: t > 100 && t < 187 ? t - 51 : mod(t, 50)
  };
}
// Une maille couvre 8 × 8 pixels. Les deux triangles de chaque maille
// partagent les mêmes sommets, même quand la peau se contracte.
function buildSkinMesh(rgba, width) {
  // Inclure le pixel voisin de chaque côté utilisé par le filtrage bilinéaire.
  const cells = [], vertices = [], ids = new Map();
  function vertex(x, y) {
    const key = x + width * y;
    if (!ids.has(key)) {
      ids.set(key, vertices.length);
      vertices.push(x, y);
    }
    return ids.get(key);
  }
  for (let y = 112; y < 272; y += 8) {
    for (let x = 56; x < 424; x += 8) {
      let opaque = true, visible = false;
      for (let v = y - 1; v <= y + 8; v++) for (let u = x - 1; u <= x + 8; u++) {
        const a = rgba[(v * width + u) * 4 + 3];
        if (a) visible = true;
        if (a !== 255) opaque = false;
      }
      if (!visible) continue;
      cells.push(vertex(x, y), vertex(x + 8, y), vertex(x, y + 8), vertex(x + 8, y + 8), Number(opaque));
    }
  }
  return { mesh: new Uint16Array(cells), sourceXY: new Uint16Array(vertices) };
}

// Une bande contient son premier pixel, sa longueur puis ses couleurs RGBA.
// On regroupe les petits intervalles vides pour limiter le nombre de bandes.
// Deux bandes distinctes sont ainsi séparées par au moins huit pixels vides.
function packSkin(words, raw) {
  let at = 0, n = 0;
  while (at < words.length) {
    while (at < words.length && !words[at]) at++;
    if (at === words.length) break;
    const start = at;
    let end = at + 1;
    while (at < words.length && at < end + 8) {
      if (words[at]) end = at + 1;
      at++;
    }
    raw[n++] = start;
    raw[n++] = end - start;
    raw.set(words.subarray(start, end), n);
    n += end - start;
  }
  return raw.slice(0, n);
}

function unpackSkin(words, data) {
  let n = 0;
  while (n < data.length) {
    const start = data[n++], count = data[n++];
    for (let k = 0; k < count; k++) words[start + k] = data[n++];
  }
}

function creerPeau(image, makeCanvas) {
  const width = 448;
  const src = makeCanvas(width, 284).getContext('2d', { willReadFrequently: true });
  src.drawImage(image, 0, 0);
  const rgba = src.getImageData(0, 0, width, 284).data;
  for (let j = 0; j < rgba.length; j += 4) {
    const k = rgba[j + 3] / 255;
    rgba[j] *= k;
    rgba[j + 1] *= k;
    rgba[j + 2] *= k;
  }
  const { mesh, sourceXY } = buildSkinMesh(rgba, width);
  const canvas = makeCanvas(400, 200);
  const buffer = canvas.getContext('2d');
  const im = buffer.createImageData(400, 200), dst = im.data;
  const words = new Uint32Array(dst.buffer);
  const raw = new Uint32Array(words.length + 2);
  const xy = new Float64Array(sourceXY.length);

  // La peau seule se répète après 50 poses. La fiche conserve ses bandes
  // jusqu'à la fermeture. Les déformations propres à la bulle restent temporaires.
  const idleSkin = new Array(50);
  function deform(p) {
    for (let j = 0; j < sourceXY.length; j += 2) {
      const pair = peau(p, sourceXY[j], sourceXY[j + 1]);
      xy[j] = pair[0] - 40;
      xy[j + 1] = pair[1] - 84;
    }
  }

  function triangle(i, j, k, step, opaque) {
    const x0 = xy[i], y0 = xy[i + 1];
    const x1 = xy[j] - x0, y1 = xy[j + 1] - y0;
    const x2 = xy[k] - x0, y2 = xy[k + 1] - y0;
    const det = x1 * y2 - x2 * y1;
    if (det < .02) return;
    const left = max(0, floor(min(x0, xy[j], xy[k])));
    const right = min(400, Math.ceil(max(x0, xy[j], xy[k])));
    const top = max(0, floor(min(y0, xy[j + 1], xy[k + 1])));
    const bottom = min(200, Math.ceil(max(y0, xy[j + 1], xy[k + 1])));
    const u = sourceXY[i], v = sourceXY[i + 1];
    for (let y = top; y < bottom; y++) {
      const dy = y + .5 - y0, ax = dy * x2, by = dy * x1;
      for (let x = left; x < right; x++) {
        const dx = x + .5 - x0;
        const a = (dx * y2 - ax) / det;
        if (a < -.00001) continue;
        const b = (by - dx * y1) / det;
        if (b < -.00001 || a + b > 1.00001) continue;
        const X = u + a * step - .5, Y = v + b * step - .5;
        const m = floor(X), n = floor(Y);
        const e = X - m, g = Y - n, f = 1 - e, h = 1 - g;
        const r = (n * width + m) * 4, s = r + width * 4, out = (y * 400 + x) * 4;
        const alpha = opaque ? 255 :
          (rgba[r + 3] * f + rgba[r + 7] * e) * h + (rgba[s + 3] * f + rgba[s + 7] * e) * g;
        dst[out + 3] = alpha;
        if (alpha < 1) continue;
        const red = (rgba[r] * f + rgba[r + 4] * e) * h + (rgba[s] * f + rgba[s + 4] * e) * g;
        const green = (rgba[r + 1] * f + rgba[r + 5] * e) * h + (rgba[s + 1] * f + rgba[s + 5] * e) * g;
        const blue = (rgba[r + 2] * f + rgba[r + 6] * e) * h + (rgba[s + 2] * f + rgba[s + 6] * e) * g;
        dst[out] = round(opaque ? red : red * 255 / alpha);
        dst[out + 1] = round(opaque ? green : green * 255 / alpha);
        dst[out + 2] = round(opaque ? blue : blue * 255 / alpha);
      }
    }
  }

  return p => {
    words.fill(0);
    const cached = idleSkin[p.index];
    if (cached) {
      unpackSkin(words, cached);
    } else {
      deform(p);
      for (let m = 0; m < mesh.length; m += 5) {
        const a = mesh[m], b = mesh[m + 1], c = mesh[m + 2], d = mesh[m + 3], opaque = mesh[m + 4];
        triangle(a, b, c, 8, opaque);
        triangle(d, c, b, -8, opaque);
      }
      if (p.index < idleSkin.length) idleSkin[p.index] = packSkin(words, raw);
    }
    buffer.putImageData(im, 0, 0);
    return canvas;
  };
}

function support(w, h) {
  if (typeof OffscreenCanvas !== "undefined") return new OffscreenCanvas(w, h);
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  return canvas;
}
export function createRenderer(images) {
  const image = images[0];
  const surface = creerPeau(image, support);
  const poses = new Array(200);
  function at(frame, mode = "boucle") {
    const index = floor(mod(frame, mode === "glisse" || mode === "bulle" ? 100 : 200)) + (mode === "bulle" ? 100 : 0);
    return poses[index] ??= pose(index);
  }
  const ink = '#090413',
    deep = '#143134',
    moss = '#568930',
    citron = '#b2e13e',
    acid = '#e8fd78',
    white = '#ffffdd';
  const gouttes = [[275, 220, 50, 37, 29, 2.4], [285, 217, 50, 8, 24, 1.3], [294, 210, 50, 19, 30, 2], [307, 201, 50, 45, 34, 3.8], [318, 195, 100, 35, 39, 2], [324, 192, 50, 2, 22, 1.5], [336, 176, 50, 28, 47, 3.6], [349, 156, 100, 64, 43, 2], [366, 149, 50, 24, 56, 1.9], [372, 151, 100, 19, 74, 2.7], [381, 152, 50, 13, 39, 1.7], [401, 156, 100, 65, 56, 4.1]];
  const shellDrops = [[132, 180, 50, 25, 23, 2.4], [150, 73, 100, 80, 14, 1.7], [234, 102, 100, 17, 24, 2.2], [277, 78, 100, 56, 17, 1.5], [209, 146, 50, 44, 15, 1.6], [163, 192, 100, 46, 16, 1.5], [266, 136, 50, 5, 21, 2]];
  function draw(c, x, sol, ms, hauteur = 396, details = true, mode = "boucle") {
    const p = at(ms / 40, mode),
      t = p.t,
      s = p.s;
    c.save();
    c.translate(x, sol);
    c.scale(hauteur / 396, hauteur / 396);
    c.translate(-240, -262);
    c.imageSmoothingEnabled = true;
    c.lineCap = 'round';
    c.lineJoin = 'round';
    function oval(x, y, r, h, k, angle = 0) {
      if (r < .1 || h < .1) return;
      c.fillStyle = k;
      c.beginPath();
      c.ellipse(x, y, r, h, angle, 0, T);
      c.fill();
    }
    function stroke(k, w) {
      c.lineWidth = w;
      c.strokeStyle = k;
      c.stroke();
    }
    function line(k, w, ...v) {
      c.beginPath();
      c.moveTo(v[0], v[1]);
      for (let i = 2; i < v.length; i += 2) c.lineTo(v[i], v[i + 1]);
      stroke(k, w);
    }
    function arc(x, y, r, h, a, b, k, w) {
      if (min(r, h) < .1) return;
      c.beginPath();
      c.ellipse(x, y, r, h, 0, a, b);
      stroke(k, w);
    }
    function pearl(x, y, r, h = r) {
      if (r < .38) return;
      oval(x, y, r + .54, h + .6, deep);
      oval(x, y, r, h, moss);
      oval(x + .12 * r, y - .14 * h, .85 * r, .83 * h, citron);
      oval(x - .12 * r, y - .19 * h, .57 * r, .68 * h, acid);
      oval(x - .28 * r, y - .48 * h, .33 * r, .31 * h, white);
    }
    function ripple(x, y, u, r, seed = 5) {
      if (u < 0 || u >= 1 || !details) return;
      const R = r * (1 - (1 - u) ** 2);
      c.save();
      c.globalAlpha *= (1 - u) ** .9;
      arc(x, y, R, R * .21, .18, 2.68, acid, 1.7);
      arc(x, y, R * .9, R * .18, 3.14, 5.25, citron, 1.5);
      for (let i = 0; i < 4; i++) {
        let b = u * (1 + .58 * hash(i, seed));
        if (b >= 1) continue;
        pearl(x + (i % 2 ? 1 : -1) * r * b * (.3 + hash(seed, i) * .73), y - 4 * b * (1 - b) * r * (.27 + .78 * hash(i, seed + 7)), (2 + hash(i, seed) * r * .063) * (1 - b * .84));
      }
      c.restore();
    }
    function filament(x, y, a, b, r, f = 1) {
      if (r < .12 || b < y + 1) return;
      const h = b - y,
        d = min(h * .21, 4 * r),
        w = r * (.19 + .23 * f);
      const mid = (x + a) * .5;
      function fil(k, u, v) {
        c.fillStyle = k;
        c.beginPath();
        c.moveTo(x - u, y);
        c.bezierCurveTo(x - v, y + d, mid - v, b - r * 1.6, a - r * .69, b);
        c.lineTo(a + .77 * r, b);
        c.bezierCurveTo(mid + v, b - 1.6 * r, x + v, y + d, x + u, y);
        c.closePath();
        c.fill();
      }
      fil(deep, r * 1.6, w + .6);
      fil(moss, r * 1.3, w);
      fil(citron, r * .88, w * .42);
      if (r > 2.2) line(acid, .86, x - .5, y + .6, mix(x, a, .18) - .4, y + h * .54);
      pearl(a, b, r, r * 1.44);
    }
    function leak(A, anchor, shell = false) {
      const [X, Y, period, k, L, R] = A,
        [px, py] = anchor(p, X, Y);
      const age = mod(t + k, period),
        end = period * (R >= 3 ? .67 : .62),
        breakAt = floor(end);
      const G = 260 + 3 * sin(X),
        u = clip(age / end);
      const length = (y, f) => min(max(2, G - y - 9), 2.5 + L * (.37 * f + .63 * f ** 3.8));
      let len = length(py, u),
        r = R * (.42 + .69 * sqrt(u)) * (1 + (X === 401 ? .82 * win(t, 100, 103, 110, 113) : 0)),
        xx = px + 1.6 * sin(s + X) * u,
        yy = py + len;
      if (age >= breakAt) {
        const b = age - breakAt,
          T0 = at(t - b, mode),
          [fx, fy] = anchor(T0, X, Y),
          a = fx + 1.6 * sin(T0.s + X),
          z = fy + length(fy, 1);
        const land = shell ? min(249, z + 46) : G;
        const fall = max(3, round(sqrt(max(1, land - z) / .9))),
          v = b / fall;
        if (v < 1) {
          const Yd = mix(z, land, v * v),
            Xd = a + v * 1.75 * sin(X);
          c.save();
          if (shell) c.globalAlpha *= 1 - v * v;
          if (v < .31) filament(px, py, Xd, Yd, R * (1 - v * 2), 0);
          let big = X === 401 ? 1 + .92 * win(t, 100, 103, 110, 113) : 1;
          pearl(Xd, Yd, R * 1.06 * big, R * big * (1.46 - .41 * v));
          if (b > 1 && R > 2) pearl(Xd + 1, Yd - 5 - b, R * .41, R * .56);
          c.restore();
        }
        if (!shell) ripple(a, land, (b - fall) / 10, 4 + R * 3, X);
        const start = (age - breakAt) / (period - breakAt);
        len = mix(min(len * .65, 24), 2.5, ease(start * 3.4));
        xx = px + sin(s + X) * len * .05;
        yy = py + len;
        r = R * (.31 + .23 * (1 - start) ** 4);
      }
      filament(px, py, xx, yy, r, 1 - u);
    }
    function stalk(e, i) {
      let [x, y] = e.base,
        [a, b] = e.end,
        k = e.curve * (1 - e.hidden),
        g = i ? .79 : 1;
      if (e.hidden > .96) return;
      const curve = (color, width, dx, from = 0, to = 1) => {
        c.beginPath();
        for (let j = 0; j <= 18; j++) {
          const v = mix(from, to, j / 18),
            bx = mix(x, a, v) + 4 * k * v * (1 - v) * (1.26 - .6 * v);
          c.lineTo(bx + dx * g, mix(y + 4, b, v) - 5 * sin(v * PI * 2) * (1 - e.hidden));
        }
        stroke(color, g * width);
      };
      curve(ink, 9.3, .52);
      curve(ink, 14, 0, 0, .16);
      curve('#2d2347', 7.4, 0);
      curve('#404b39', 11, 0, 0, .144);
      curve('#79a535', 5.35, -1);
      curve('#bde344', 3.3, -1.7, .04, .86);
      curve('#f0ff9a', 1.45, -2, .45, .83);
      curve('#495038', 2.52, 1.8, .06, .64);
      curve('#89a43a', 2.9, -2.8, .06, .19);
      for (let j of [.22, .46, .74]) {
        let h = mix(x, a, j) + 4 * k * j * (1 - j) * (1.26 - .6 * j),
          z = mix(y + 4, b, j) - 5 * sin(j * PI * 2) * (1 - e.hidden);
        oval(h - 2, z, 2.6 * g, 2 * g, j == .46 ? '#e1fd6d' : '#779c27');
        oval(h - 3, z - 1, 1.2 * g, 1.1 * g, acid);
      }
    }
    function eye(e, i) {
      if (e.hidden > .94) return;
      const [x, y] = e.end,
        [dx, dy] = e.dir;
      let r = e.r,
        blink = e.blink;
      c.save();
      c.translate(x, y);
      c.rotate((i ? .3 : -.1) + sin(s) * .04);
      c.scale(r / 19, r / 19);
      const oo = (a, b, u, v, k) => oval(a, b, u, v, k);
      oo(0, 1.4, 20.2, 18.9, ink);
      oo(-.7, 1.2, 18.9, 17.1, '#343a34');
      oo(0, -.7, 18.7, 16.3, '#628834');
      oo(.6, -1.8, 18.2, 15.4, '#a4c938');
      oo(1.2, -3.3, 17.9, 14, '#dcf9ae');
      let shift = i ? 3.5 : 1.55;
      oo(shift, -4, 17.5 - shift * .45, 13.3, '#beedde');
      oo(shift + 1, -5.7, 16.2 - shift * .54, 11.65, '#ffffea');
      c.save();
      c.beginPath();
      c.ellipse(shift + .8, -4.5, 17.3 - shift * .45, 13.5, 0, 0, T);
      c.clip();
      let j = dx * 7.4 + shift * 1.35,
        l = -3 + dy * 6 - 1.5;
      oo(j, l, 12.6, 12.31, '#090414');
      oo(j, l - 2, 11.45, 9.8, '#02010a');
      oo(j + 2.35, l - 2.8, 3.42, 5.6, '#fff');
      oo(j + 5.25, l + 1.4, 1.21, 1.76, '#cdfffc');
      c.restore();
      if (blink > 0) {
        c.save();
        c.beginPath();
        c.ellipse(0, -2.4, 19.2, 15.9, 0, 0, T);
        c.clip();
        for (let d of [-1, 1]) {
          const z = -2 + d * 17 * (1 - blink);
          c.beginPath();
          c.moveTo(-20, d * 21);
          c.lineTo(-20, z + 2);
          c.quadraticCurveTo(0, z - 5, 21, z + 2);
          c.lineTo(22, d * 21);
          c.fillStyle = d < 0 ? '#99bf38' : '#537828';
          c.fill();
          stroke(ink, 2.4);
          if (d < 0) arc(0, -3, 15.5, 12, 3.7, 5.06, '#ebfa93', 2.4);
        }
        c.restore();
      }
      c.restore();
    }
    function globeVert(x, y, R, angle, petit = false) {
      if (R < .7) return;
      c.save();
      c.translate(x, y);
      c.rotate(angle);
      const a = petit ? 1 : 1 + .05 * sin(.56 * t) - .16 * p.bulle.poke;
      c.scale(a * R / 32, R / (a * 32));
      const color = c.createRadialGradient(-4, -7, 7, -1, 0, 33);
      for (let [k, v] of [[0, '#38654244'], [.56, '#67d33266'], [.81, '#86dd33a1'], [.91, '#b1e337d8'], [1, '#d7ff70fa']]) color.addColorStop(k, v);
      oval(0, 0, 32.7, 32.7, '#0f332d6b');
      oval(0, 0, 31.7, 31.7, color);
      arc(0, 0, 31.4, 31.4, 0, T, '#cbf73c', 1.75);
      arc(0, 0, 29, 29, .11, 2.14, '#d0ff53', 2.1);
      arc(0, 0, 29, 29, 3.04, 4.94, '#eaff8e', 2.36);
      arc(0, 0, 26, 26, 3.69, 4.31, '#ffffff', 3.7);
      oval(-9, -25, 3.7, 1.9, white, -.36);
      arc(0, 0, 22.3, 22.3, 3.82, 4.2, white, 1.3);
      arc(0, 0, 26, 26, .36, 1.02, '#efff99', 2.5);
      oval(-25, -8, 2.5, 3.6, white, .4);
      oval(16, -19, 1.46, 1.7, white);
      if (!petit) {
        oval(5, 22, 7, 1.7, '#9bff6799', -.28);
        oval(-17, 15, 3.1, 3.6, '#fbffb5a4');
        oval(-12, 19, 1.45, 1.65, '#e0ffab');
      }
      c.restore();
    }
    function explosion() {
      const o = t - 154;
      if (o < 0 || o > 38) return;
      const X = 455,
        Y = 51;
      if (o < 6) {
        c.save();
        c.globalAlpha *= 1 - o / 6;
        for (let j = 0; j < 12; j++) {
          const a = j * T / 12,
            w = 42 + o * (4 + 7 * hash(13, j)),
            rr = 37 + o * 4.6;
          arc(X, Y, rr * .9, rr * 1.07, a + .021 * o, a + .49 - .054 * o, j % 3 === 0 ? white : acid, 3.8 - o * .61);
          line(j % 3 ? citron : acid, 4 - o * .67, X + cos(a) * rr * .91, Y + sin(a) * rr, X + w * cos(a), Y + w * sin(a));
        }
        c.restore();
      }
      for (let j = 0; j < (details ? 36 : 14); j++) {
        let a = j * 2.399,
          dx = cos(a),
          dy = sin(a),
          z = 3 + 9 * hash(j, 8),
          R = 1.2 + 4.4 * hash(j, 99) ** 2;
        let w = X + dx * (29 + z * 13 * (1 - exp(-o / 13))),
          h = Y + dy * (31 + z * o) + .58 * o * o,
          land = 257 + 9 * hash(j, 78);
        let hit = (-dy * z + sqrt((dy * z) ** 2 + 2.32 * (land - Y - dy * 31))) / 1.16;
        if (o < hit) {
          c.save();
          c.globalAlpha *= clip((hit - o) / 2.5) * clip((578 - w) / 22);
          c.translate(w, h);
          c.rotate(atan2(dy * z + o * 1.16, dx * z * exp(-o / 13)) - PI / 2);
          pearl(0, 0, R, R * (1 + .6 * exp(-o / 3) + o * .026));
          c.restore();
        } else if (j % 3 == 0 && w < 542) ripple(w, land, (o - hit) / 7, 4 + 1.64 * R, j + 2);
      }
    }
    // Ombre de contact et bord de la flaque
    oval(237, 262, 222, 21, '#06031137');
    oval(235, 261, 203, 16, '#05020d7c');
    oval(229, 259, 176, 11, '#040111cc');
    for (let i = 0; i < 14; i++) {
      let y = 255 + 11 * hash(i, 16) + 2.4 * sin(i * .36),
        a = 77 + 26 * i + 3 * sin(s + i),
        r = (13 + 17 * hash(34, i)) * (1 + .1 * sin(s + i));
      oval(a, y, r + 3, 4.32, ink);
      oval(a, y, r, 3.6, '#435838');
      oval(a, y - .5, r * .95, 2.43, '#8dc32c');
      oval(a + 5, y - 1, r * .48, 1.1, acid);
    }
    oval(208, 211, 95, 34, ink);
    oval(238 - 12 * p.shock, 206 + 10 * p.shock, 51, 35, ink);
    // La jonction suit les deux bords quand le cou s'étire sous la coquille.
    const lip = coquille(p, 293 - 57 * p.shock, 144 + 26 * p.shock);
    const back = peau(p, 299 - 23 * p.shock, 158 + 7 * p.shock);
    c.beginPath();
    c.moveTo(218, 198);
    c.lineTo(226, 151);
    c.lineTo(...lip);
    c.quadraticCurveTo(lip[0] + 4, lip[1] + 18, ...back);
    c.lineTo(265, 198);
    c.closePath();
    c.fillStyle = ink;
    c.fill();
    c.save();
    c.translate(189 + p.shellX, 193 + p.shellY);
    c.rotate(p.sa * D);
    c.translate(-189, -193);
    c.drawImage(image, 452, 4, 244, 211, 72, 30, 244, 211);
    c.restore();
    if (details) for (let A of shellDrops) leak(A, coquille, true);
    stalk(p.yeux[1], 1);
    stalk(p.yeux[0], 0);
    c.drawImage(surface(p), 40, 84);
    c.drawImage(image, 8, 286, 393, 78, 48, 210, 393, 78);
    for (let i = 0; i < gouttes.length; i++) if (details || i % 3 === 0 || i === 11) leak(gouttes[i], peau);
    if (details) {
      for (let j = 0; j < 9; j++) {
        let k = mod(t + floor(hash(17, j) * 50), 50),
          x = [93, 71, 112, 386, 413, 333, 270, 169, 425][j],
          y = 255 + hash(21, j) * 12,
          r = 2.7 + hash(j, 37) * 4.6;
        if (k < 28) {
          let u = k / 28;
          globeVert(x + u * sin(s + j) * 4, y - (4 + 18 * hash(j, 18)) * u * u, r * ease(u * 2.8), 0, true);
        } else if (k < 34) ripple(x, y, (k - 28) / 6, 7, j);
      }
      let m = p.yeux[1],
        f = mod(t + 26, 50) / 50;
      if (m.hidden < .15) filament(m.end[0] - 3, m.end[1] + 9, m.end[0] - 4, m.end[1] + 13 + 10 * sin(PI * f) ** 4, 1.5);
    }
    eye(p.yeux[1], 1);
    eye(p.yeux[0], 0);
    const b = p.bulle;
    if (b.r > 0) {
      if (t < 128) {
        filament(b.x, b.y + b.r * .55, 417, 255, 5.5 * clip((128 - t) / 5));
        ripple(418, 255, (t - 115) / 14, 27, 17);
      }
      globeVert(b.x, b.y, b.r, .12 * sin(t * .4));
      if (t >= 146) {
        const [a, h] = p.yeux[1].end;
        line(acid, 2.2, a + 10, h + 1, b.x - b.r * .87, b.y + 5);
        pearl(a + 12, h + 2, 1.8);
      }
    }
    explosion();
    c.restore();
  }
  return (ctx, frame, special) => draw(ctx, 0, 0, (special ? frame + 100 : frame) * 40);
}
