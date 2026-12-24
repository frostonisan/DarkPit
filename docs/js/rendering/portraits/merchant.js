import { createMeshRenderer, make } from './mesh.js';

// Le Marchand, vente V4. Le sprite du jeu reprend les contours du WebP fourni
// à la même résolution (569 × 503). Les pièces sont découpées à l’ouverture.
const {
  sin,
  cos,
  hypot,
  atan2,
  PI,
  min,
  max,
  floor,
  ceil,
  abs,
  sqrt
} = Math;
const T = 2 * PI,
  D = PI / 180,
  cl = v => max(0, min(1, v)),
  mix = (a, b, t) => a + (b - a) * t,
  S = v => cl(v) ** 2 * (3 - 2 * cl(v)),
  ramp = (x, a, b) => S((x - a) / (b - a)),
  gate = (v, a, b, c, d) => ramp(v, a, b) * ramp(v, d, c);
const mod = (t, p) => t - p * floor(t / p);
const add = ([x, y], a, b) => [x + a, y + b],
  rot = ([x, y], u, v, a) => [x + cos(a) * u - sin(a) * v, y + sin(a) * u + cos(a) * v],
  blend = (a, b, f) => [mix(a[0], b[0], f), mix(a[1], b[1], f)],
  ang = (a, b) => atan2(b[1] - a[1], b[0] - a[0]),
  len = (a, b) => hypot(a[0] - b[0], a[1] - b[1]);
function hash(i, k = 0) {
  let s = Math.imul(i, 12340967) ^ Math.imul(k, 1718491);
  s = Math.imul(s ^ s >>> 15, 14046347);
  return ((s ^ s >>> 14) >>> 0) / 4294967296;
}
function curve(t, keys) {
  let i = 0;
  while (i < keys.length - 4 && t > keys[i + 2]) i += 2;
  const a = keys[i],
    b = keys[i + 2],
    z = cl((t - a) / (b - a));
  function slope(j) {
    if (j < 2 || j >= keys.length - 2) return 0;
    let l = (keys[j + 1] - keys[j - 1]) / (keys[j] - keys[j - 2]),
      r = (keys[j + 3] - keys[j + 1]) / (keys[j + 2] - keys[j]);
    return l * r > 0 ? 2 * l * r / (l + r) : 0;
  }
  return mix(keys[i + 1], keys[i + 3], S(z)) + (b - a) * z * (1 - z) * ((1 - z) * slope(i) - z * slope(i + 2));
}
function path(c, p) {
  c.beginPath();
  for (let i = 0; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]);
  c.closePath();
}
function line(c, a, b, color, w) {
  c.strokeStyle = color;
  c.lineWidth = w;
  c.beginPath();
  c.moveTo(...a);
  c.lineTo(...b);
  c.stroke();
}
function ellipse(c, x, y, rx, ry, col, th = 0) {
  c.fillStyle = col;
  c.beginPath();
  c.ellipse(x, y, rx, ry, th, 0, T);
  c.fill();
}
function clearPoly(c, p) {
  c.save();
  c.globalCompositeOperation = 'destination-out';
  path(c, p);
  c.fillStyle = '#000';
  c.fill();
  c.restore();
}
function os(A, B, X, Y) {
  const t = ang(X, Y) - ang(A, B),
    r = len(X, Y) / len(A, B),
    c = cos(t),
    s = sin(t),
    u = cos(ang(A, B)),
    v = sin(ang(A, B));
  return (x, y) => {
    let a = x - A[0],
      b = y - A[1],
      f = (r - 1) * (u * a + v * b);
    a += f * u;
    b += f * v;
    return [X[0] + c * a - s * b, X[1] + s * a + c * b];
  };
}
function halo(c, x, y, r, col, a) {
  if (a <= .001) return;
  c.save();
  c.globalAlpha *= cl(a);
  c.globalCompositeOperation = "lighter";
  let grad = c.createRadialGradient(x, y, 0, x, y, r);
  for (let [d, v] of [[0, 'ed'], [.18, '9e'], [.46, '46'], [.75, '10'], [1, '00']]) grad.addColorStop(d, col + v);
  c.fillStyle = grad;
  c.fillRect(x - r, y - r, 2 * r, 2 * r);
  c.restore();
}
async function textures(image, signal) {
  let reprise = performance.now();
  async function ceder() {
    if (performance.now() - reprise > 6) {
      if (globalThis.scheduler?.yield) await globalThis.scheduler.yield();
      else await new Promise(resolve => setTimeout(resolve, 0));
      signal?.throwIfAborted();
      reprise = performance.now();
    }
  }
  const pieces = {},
    W = 569,
    H = 503;
  const stage = make(W, H),
    c = stage.getContext('2d', {
      willReadFrequently: true
    });
  async function part(id, points, step, paint, prep) {
    await ceder();
    c.clearRect(0, 0, W, H);
    c.save();
    path(c, points);
    c.clip();
    c.drawImage(image, 0, 0);
    if (paint) paint(c);
    c.restore();
    let x0 = W,
      y0 = H,
      x1 = 0,
      y1 = 0;
    for (let i = 0; i < points.length; i += 2) {
      x0 = min(x0, points[i]);
      y0 = min(y0, points[i + 1]);
      x1 = max(x1, points[i]);
      y1 = max(y1, points[i + 1]);
    }
    let l = x0 - 2,
      t = y0 - 2,
      w = x1 - x0 + 5,
      h = y1 - y0 + 5;
    let array = c.getImageData(l, t, w, h).data;
    for (let n = 3; n < array.length; n += 4) if (array[n] < 117 && id !== 'sol' && id !== 'ombreV') array[n] = 0;
    if (id !== 'sol') {
      const seen = new Uint8Array(w * h),
        queue = new Int32Array(w * h);
      for (let i = 0; i < seen.length; i++) {
        if (seen[i] || array[i * 4 + 3] < 8) continue;
        queue[0] = i;
        let count = 1;
        seen[i] = 1;
        for (let j = 0; j < count; j++) {
          let at = queue[j];
          for (let v = -1; v <= 1; v++) for (let u = -1; u <= 1; u++) {
            let k = at + v * w + u;
            if (!seen[k] && array[k * 4 + 3] > 7) seen[k] = 1, queue[count++] = k;
          }
        }
        if (count < 30) for (let k = 0; k < count; k++) array[queue[k] * 4 + 3] = 0;
      }
    }
    for (let i = 0; i < array.length; i += 4) {
      let a = array[i + 3] / 255;
      array[i] *= a;
      array[i + 1] *= a;
      array[i + 2] *= a;
    }
    let cols = ceil((w - 1) / step),
      rows = ceil((h - 1) / step),
      vs = [],
      ind = [];
    for (let j = 0; j <= rows; j++) for (let i = 0; i <= cols; i++) {
      let u = i * (w - 1) / cols,
        v = j * (h - 1) / rows,
        x = u + l,
        y = v + t;
      if (i && j) {
        let ok = false;
        for (let q = floor(v - step - 1); q < ceil(v + 1) && !ok; q++) for (let a = floor(u - step - 1); a < ceil(u + 1); a++) if (array[(q * w + a) * 4 + 3]) {
          ok = true;
          break;
        }
        if (ok) {
          let z = vs.length;
          ind.push(z - cols - 2, z - cols - 1, z, z - cols - 2, z, z - 1);
        }
      }
      vs.push({
        x,
        y,
        u,
        v,
        ...(prep ? prep(x, y) : {})
      });
    }
    let unique = [...new Set(ind)],
      map = new Map(unique.map((n, j) => [n, j]));
    pieces[id] = {
      vs: unique.map(i => vs[i]),
      ind: new Uint16Array(ind.map(i => map.get(i))),
      w,
      h,
      array,
      xy: new Float32Array(unique.length * 5)
    };
  }
  // Les découpes se font une fois à la taille native. Les empiècements
  // derrière les articulations prolongent la toile, le cuir et les manches.
  function zone(c, points, fn) {
    c.save();
    path(c, points);
    c.clip();
    fn();
    c.restore();
  }
  function texture(c, p, sx, sy, sw, sh, x, y, w, h, tone) {
    zone(c, p, () => {
      let layer = make(w, h),
        p = layer.getContext('2d');
      p.fillStyle = '#11090a';
      p.fillRect(0, 0, w, h);
      p.drawImage(image, sx, sy, sw, sh, 0, 0, w, h);
      p.fillStyle = tone;
      p.fillRect(0, 0, w, h);
      c.drawImage(layer, x, y);
    });
  }
  function detoure(c, d) {
    c.save();
    c.globalCompositeOperation = "destination-in";
    c.fillStyle = "#000";
    c.fill(new Path2D(d));
    c.restore();
  }
  function passe(c, d, f) {
    c.save();
    const p = new Path2D(d);
    c.clip(p);
    f(p);
    c.restore();
  }
  const piedG = [107, 443, 143, 432, 163, 420, 179, 423, 181, 417, 147, 388, 145, 355, 170, 338, 191, 326, 211, 332, 209, 359, 182, 373, 197, 389, 196, 409, 207, 423, 216, 447, 194, 454, 194, 456, 163, 463, 140, 472, 126, 472, 113, 466, 108, 468];
  const piedD = [278, 341, 306, 330, 319, 351, 316, 374, 360, 400, 370, 402, 384, 445, 375, 462, 369, 470, 356, 469, 350, 474, 339, 469, 331, 468, 319, 472, 317, 464, 323, 446, 337, 432, 333, 418, 297, 409, 284, 395];
  await part('sol', [0, 422, 554, 422, 554, 502, 0, 502], 188, c => {
    c.clearRect(0, 420, 565, 85);
    c.save();
    c.translate(284, 466);
    c.scale(1, .119);
    const v = c.createRadialGradient(0, 0, 24, 0, 0, 256);
    v.addColorStop(0, '#050206ee');
    v.addColorStop(.64, '#040206d2');
    v.addColorStop(.84, '#06020480');
    v.addColorStop(1, '#06020400');
    c.fillStyle = v;
    c.fillRect(-265, -265, 530, 530);
    c.restore();
    for (let [x, y] of [[150, 460], [348, 462]]) ellipse(c, x, y, 38, 7, '#05020ad4');
    for (let [x, y, w, h] of [[210, 458, 15, 8.5], [259, 469, 13, 7]]) {
      c.save();
      c.beginPath();
      c.ellipse(x, y, w, h, -.14, 0, T);
      c.clip();
      c.drawImage(image, 0, 0);
      c.restore();
    }
  });
  await part('gauche', piedG, 3, c => {
    clearPoly(c, [194, 455, 222, 445, 225, 467, 194, 474]);
    c.globalCompositeOperation = "destination-over";
    ellipse(c, 193, 344, 16, 16, '#101704');
    detoure(c, 'M141 340 L185 309 L220 331 L217 363 L187 374 L202 392 L228 440 L209 454 Q179 457 168 461 L145 470 L140 471 L132 473 Q118 468 112 462 L111 456 L117 446 L151 431 L155 403 L139 380 Z');
  });
  await part('droite', piedD, 3, c => {
    clearPoly(c, [312, 355, 329, 369, 349, 380, 348, 387, 331, 379, 313, 377]);
    c.globalCompositeOperation = "destination-over";
    c.save();
    c.globalCompositeOperation = "source-over";
    clearPoly(c, [270, 331, 308, 329, 309, 342, 274, 350]);
    c.restore();
    texture(c, [280, 346, 290, 330, 312, 331, 313, 359, 307, 371, 280, 371], 289, 351, 22, 32, 276, 320, 86, 96, '#10140768');
    ellipse(c, 300, 349, 14, 17, '#162003');
    detoure(c, 'M276 326 L356 326 L406 450 L375 459 L372 467 L361 470 L357 467 L354 474 L342 472 L339 469 L328 469 L319 471 L318 462 L325 448 L337 438 L337 421 L278 410 Z');
  });
  // Doublure visible entre la ceinture et les cuisses.
  await part('doublure', [162, 303, 307, 294, 322, 377, 183, 376], 4, c => {
    c.clearRect(152, 285, 182, 97);
    texture(c, [172, 327, 194, 313, 240, 311, 305, 321, 312, 353, 285, 352, 282, 369, 256, 355, 238, 363, 201, 363, 191, 355], 206, 320, 47, 45, 158, 294, 165, 83, '#0c0205b7');
  });
  const main = [0, 223, 26, 225, 39, 241, 50, 239, 35, 221, 41, 208, 49, 208, 61, 225, 84, 232, 88, 258, 123, 285, 142, 245, 178, 236, 179, 276, 144, 307, 130, 327, 105, 327, 62, 291, 0, 281];
  for (const partie of ['brasLibre', 'brasCourt']) await part(partie, main, 2.1, c => {
    clearPoly(c, [135, 261, 175, 221, 186, 289, 147, 313, 137, 284]);
    c.globalCompositeOperation = 'destination-over';
    texture(c, [114, 306, 131, 271, 154, 236, 178, 254, 166, 274, 135, 312], 100, 290, 24, 17, 107, 231, 74, 89, '#020a05ad');
    c.save();
    c.globalCompositeOperation = 'source-atop';
    passe(c, "M119 311 Q125 281 146 245 L169 241 L176 261 L128 314 Z", p => {
      c.drawImage(image, 283, 348, 30, 51, 122, 246, 43, 69);
      let ga = c.createLinearGradient(149, 247, 134, 296);
      ga.addColorStop(0, '#000508eb');
      ga.addColorStop(1, '#0b15043d');
      c.fillStyle = ga;
      c.fillRect(118, 235, 65, 84);
      c.strokeStyle = '#0c1004bd';
      c.lineWidth = 2.4;
      c.stroke(p);
      for (let j = 0; j < 175; j++) {
        let x = 123 + hash(j, 5) * 33,
          y = 253 + hash(j, 7) * 55;
        ellipse(c, x, y, hash(j) * 1.35, hash(j, 5) * 2.22, j % 4 ? '#0c1406ad' : '#87ae3735', .44);
      }
    });
    c.restore();
    if (partie === 'brasCourt') clearPoly(c, [-1, 188, 100, 188, 100, 239, 74, 246, 67, 274, 61, 306, -1, 306]);
    clearPoly(c, [138, 228, 154, 229, 148, 253, 135, 260, 126, 262]);
  });
  const sac = [220, 163, 225, 107, 277, 64, 378, 54, 478, 130, 503, 171, 511, 276, 467, 327, 407, 353, 347, 345, 288, 317, 249, 297];
  const cloche = [379, 320, 391, 321, 395, 344, 406, 351, 415, 368, 402, 396, 372, 399, 367, 358, 380, 345];
  const crochet = [400, 308, 412, 302, 420, 328, 440, 349, 443, 387, 425, 394, 416, 383, 424, 369, 414, 354];
  const canif = [317, 151, 328, 146, 351, 180, 368, 190, 383, 206, 384, 227, 372, 248, 366, 247, 363, 217, 356, 202, 342, 194, 327, 169];
  const gourde = [368, 159, 382, 156, 399, 185, 407, 193, 415, 206, 432, 215, 432, 225, 427, 229, 437, 233, 452, 270, 442, 279, 411, 288, 397, 280, 391, 247, 398, 229, 389, 215, 385, 195];
  const noix = [393, 121, 406, 120, 411, 137, 436, 140, 458, 154, 462, 178, 446, 195, 423, 200, 402, 187, 397, 163, 404, 149];
  const flacon = [213, 49, 234, 41, 251, 68, 263, 83, 276, 86, 286, 99, 285, 123, 250, 120, 241, 110, 241, 95, 233, 78, 221, 73];
  const baluchon = [232, 0, 280, 0, 275, 37, 306, 61, 300, 89, 255, 90, 242, 73, 253, 47];
  const osPapier = [402, 98, 421, 72, 434, 62, 426, 37, 475, 29, 469, 81, 449, 76, 430, 105];
  const protege = [297, 36, 310, 16, 344, 2, 376, 9, 399, 28, 409, 53, 400, 80, 386, 84, 374, 81, 361, 93, 323, 96, 301, 67];
  const grand = [195, 74, 226, 79, 240, 96, 248, 116, 272, 122, 326, 125, 361, 113, 371, 95, 414, 78, 477, 99, 480, 151, 457, 173, 395, 160, 371, 197, 256, 178, 197, 115];
  const glisse = [233, 233, 251, 229, 280, 241, 284, 256, 306, 257, 329, 241, 307, 240, 278, 215, 280, 202, 303, 191, 319, 204, 361, 235, 367, 256, 355, 269, 297, 277, 276, 286, 251, 286, 236, 275, 239, 260, 227, 253];
  const veste = [132, 220, 217, 126, 278, 141, 314, 178, 333, 246, 365, 301, 362, 396, 345, 374, 330, 387, 317, 356, 287, 344, 286, 403, 267, 389, 267, 419, 231, 398, 213, 408, 195, 369, 181, 345, 153, 333, 195, 308, 209, 305, 191, 296, 145, 325];
  const bourse = [306, 301, 327, 295, 356, 301, 368, 324, 361, 353, 342, 363, 322, 363, 306, 340];
  const ecusson = [272, 313, 295, 312, 303, 333, 296, 345, 280, 346, 271, 336];
  const capuche = [92, 168, 135, 138, 178, 108, 229, 128, 245, 153, 242, 184, 233, 213, 228, 237, 221, 259, 201, 267, 168, 287, 145, 274, 133, 250, 118, 243, 92, 245];
  const museau = [90, 241, 105, 238, 119, 240, 138, 222, 145, 206, 157, 200, 172, 212, 177, 223, 169, 234, 144, 246, 130, 260, 129, 274, 110, 279, 90, 267];
  const courroie = [219, 299, 223, 250, 230, 182, 248, 149, 275, 127, 302, 119, 316, 125, 287, 149, 264, 172, 250, 202, 249, 231, 242, 243, 237, 281, 231, 298];
  const manche = [252, 216, 251, 182, 270, 160, 296, 152, 326, 163, 338, 185, 318, 208, 306, 207, 265, 231];
  const epee = [389, 68, 390, 13, 420, 10, 419, 56, 407, 78];
  await part('sac', sac, 5, c => {
    c.clearRect(210, 30, 197, 58);
    c.clearRect(203, 64, 76, 275);
    clearPoly(c, [253, 64, 369, 72, 378, 269, 350, 285, 243, 302]);
    clearPoly(c, [276, 281, 354, 295, 376, 320, 368, 376, 265, 366]);
    for (let p of [cloche, crochet, noix, gourde, canif, glisse]) clearPoly(c, p);
    clearPoly(c, [215, 100, 272, 47, 418, 43, 483, 125, 464, 126, 414, 116, 368, 161, 348, 221, 235, 242]);
    c.globalCompositeOperation = 'destination-over';
    c.save();
    c.beginPath();
    c.ellipse(384, 225, 104, 116, -.42, 0, T);
    c.clip();
    let tmp = make(569, 503),
      ctx = tmp.getContext('2d');
    ctx.fillStyle = '#180b05';
    ctx.fillRect(228, 87, 278, 267);
    for (let j = 0; j < 4; j++) for (let i = 0; i < 5; i++) {
      ctx.drawImage(image, 447 + 3 * (j % 3), 185 + 5 * (i % 2), 24, 56, 282 + 43 * i, 92 + 65 * j, 45, 68);
    }
    const tone = c.createRadialGradient(441, 220, 31, 419, 209, 108);
    tone.addColorStop(0, '#32110062');
    tone.addColorStop(.7, '#200b06b4');
    tone.addColorStop(1, '#080409f8');
    ctx.fillStyle = tone;
    ctx.fillRect(228, 87, 278, 267);
    c.drawImage(tmp, 0, 0);
    c.restore();
    ellipse(c, 331, 210, 91, 100, '#170901');
    c.globalCompositeOperation = 'source-atop';
    passe(c, 'M352 157 Q367 128 416 113 Q452 118 456 163 Q455 200 440 224 L416 286 Q409 303 384 313 C360 315 314 267 315 232 Z', p => {
      c.fillStyle = '#45220d';
      c.fillRect(300, 94, 163, 231);
      for (let i = 0; i < 5; i++) {
        c.save();
        c.translate(324 + i * 25, 137 - 7 * Math.abs(i - 2));
        c.rotate(.06 * sin(i));
        c.drawImage(image, 452, 191 + i % 2 * 5, 19, 66, -10, 0, 45, 92);
        c.drawImage(image, 446 + i % 2 * 4, 207, 24, 64, -10, 88, 45, 105);
        c.restore();
      }
      for (let i = 0; i < 38; i++) {
        let x = 365 + hash(i, 8) * 87,
          y = 113 + hash(i, 4) * 92;
        c.beginPath();
        c.moveTo(x, y);
        c.quadraticCurveTo(x + 17, y + 85, x - 30, y + 119);
        c.strokeStyle = i % 4 ? '#18080176' : '#ca7c3930';
        c.lineWidth = .55 + hash(i, 5) * 1.6;
        c.stroke();
      }
      let f = c.createLinearGradient(368, 206, 454, 242);
      f.addColorStop(0, '#0a0104dc');
      f.addColorStop(.64, '#24070668');
      f.addColorStop(1, '#16050742');
      c.fillStyle = f;
      c.fillRect(300, 94, 168, 230);
      c.strokeStyle = '#150802a3';
      c.lineWidth = 4;
      c.stroke(p);
    });
    c.globalCompositeOperation = "source-over";
    c.save();
    c.globalCompositeOperation = 'source-atop';
    for (let i = 0; i < 38; i++) {
      let s = i / 37,
        x = 363 + 65 * s,
        y = 302 + 8 * sin(s * PI) - 95 * s * s;
      line(c, [x, y], [x + .56, y + 2.55], '#140502d8', 1.45);
      line(c, [x - .75, y - .34], [x + .16, y + 1], '#c9894647', .96);
    }
    c.restore();
    // Coutures de la panse, visibles quand le sac se décolle du dos.
    c.save();
    c.globalCompositeOperation = "source-atop";
    for (let i = 0; i < 1900; i++) {
      let x = 279 + hash(i, 6) * 162,
        y = 203 + hash(i, 7) * 146;
      if (y < 313 - 0.24 * (373 - x) && x > 342) continue;
      line(c, [x, y], [x + 2.35 * hash(i, 1), y + 3 * hash(i, 3)], i % 4 ? '#13070687' : '#79432061', 1.2);
    }
    for (const [w, col] of [[6, '#160804'], [2.8, '#542c14'], [1.2, '#834314']]) {
      c.beginPath();
      c.moveTo(300, 238);
      c.bezierCurveTo(319, 314, 372, 346, 430, 330);
      c.strokeStyle = col;
      c.lineWidth = w;
      c.stroke();
    }
    for (let i = 0; i < 29; i++) {
      let t = i / 29,
        p = 1 - t,
        x = 300 * p * p * p + 3 * 319 * p * p * t + 3 * 372 * p * t * t + 430 * t * t * t,
        y = 238 * p * p * p + 3 * 314 * p * p * t + 3 * 346 * p * t * t + 330 * t * t * t;
      line(c, [x + 3, y - 3], [x + 4.3, y - 1.42], '#a46431aa', 1.4);
    }
    c.restore();
    detoure(c, 'M276 115 L348 82 L465 122 Q548 264 435 342 Q372 356 321 303 Q279 256 276 115 Z');
  });
  await part('fond', [222, 107, 231, 46, 296, 17, 362, 8, 426, 57, 446, 91, 419, 126, 294, 149], 6, c => {
    c.clearRect(220, 0, 233, 154);
    c.fillStyle = '#0a0503';
    c.beginPath();
    c.ellipse(327, 80, 94, 49, -.13, 0, T);
    c.fill();
    c.strokeStyle = '#130701';
    c.lineWidth = 7;
    c.stroke();
    c.strokeStyle = '#714221';
    c.lineWidth = 2;
    c.stroke();
    texture(c, [246, 80, 295, 49, 385, 35, 413, 77, 404, 103, 276, 132], 333, 122, 32, 28, 234, 32, 186, 102, '#080400af');
  });
  await part('os', osPapier, 3, c => detoure(c, "M401 92 L428 29 L470 24 L480 78 L450 74 L424 106 Z"));
  await part('epee', epee, 4);
  await part('toile', baluchon, 4, c => {
    clearPoly(c, flacon);
    clearPoly(c, [288, 69, 301, 65, 302, 86, 286, 88]);
  });
  await part('bouclier', protege, 4, c => {
    clearPoly(c, [308, 100, 310, 88, 333, 86, 345, 89, 357, 102]);
    detoure(c, 'M303 55 C300 20 326 5 350 6 C391 6 402 40 400 58 C401 82 386 97 360 102 L317 98 Z');
  });
  await part('elixir', [278, 110, 291, 68, 307, 68, 333, 108, 328, 143, 286, 141], 3, c => {
    c.save();
    c.beginPath();
    c.rect(275, 122, 60, 24);
    c.clip();
    c.translate(303, 244);
    c.scale(1, -1);
    c.drawImage(image, -303, 0);
    c.fillStyle = '#28010372';
    c.fillRect(-28, 94, 58, 33);
    c.restore();
    detoure(c, "M289 85 L289 66 L303 67 L309 92 C329 95 335 121 322 132 Q303 145 286 129 C278 116 282 102 292 96 Z");
  });
  await part('flacon', flacon, 3);
  await part('col', grand, 4, c => {
    clearPoly(c, [227, 69, 250, 63, 375, 61, 414, 50, 407, 74, 379, 93, 360, 87, 338, 86, 328, 93, 329, 123, 287, 123, 261, 116, 236, 108, 226, 98]);
    clearPoly(c, osPapier);
    clearPoly(c, noix);
    clearPoly(c, canif);
    clearPoly(c, gourde);
    clearPoly(c, [214, 107, 223, 119, 252, 131, 256, 173, 208, 169]);
    clearPoly(c, [320, 160, 360, 152, 379, 170, 373, 217, 316, 196]);
    clearPoly(c, [213, 177, 261, 123, 296, 127, 322, 135, 339, 160, 314, 203, 219, 196]);
    clearPoly(c, [418, 71, 456, 62, 468, 92, 442, 97, 437, 120, 420, 112]);
    c.globalCompositeOperation = 'destination-over';
    ellipse(c, 344, 133, 49, 27, '#281305', -.32);
    c.globalCompositeOperation = 'source-over';
    clearPoly(c, [418, 71, 476, 97, 496, 174, 438, 158, 407, 112]);
    c.save();
    c.globalCompositeOperation = 'destination-over';
    texture(c, [390, 82, 415, 73, 428, 111, 439, 134, 405, 158, 366, 146], 309, 120, 56, 28, 363, 69, 77, 92, '#1b080581');
    c.restore();
    c.save();
    path(c, [324, 113, 333, 88, 351, 83, 363, 96, 358, 117, 327, 124]);
    c.clip();
    c.drawImage(image, 0, 0);
    c.restore();
    c.save();
    c.beginPath();
    c.moveTo(238, 107);
    c.quadraticCurveTo(287, 140, 357, 113);
    c.lineTo(351, 125);
    c.quadraticCurveTo(299, 153, 242, 123);
    c.clip();
    c.drawImage(image, 0, 0);
    c.restore();
  });
  await part('grelot', cloche, 3);
  await part('crochet', crochet, 3);
  await part('canif', canif, 3);
  await part('gourde', gourde, 3);
  await part('bourseHaute', noix, 3);
  await part('rouleau', [324, 86, 347, 84, 361, 91, 359, 110, 350, 123, 327, 124, 320, 109], 3);
  await part('ourlet', [165, 306, 211, 297, 267, 318, 289, 373, 233, 388, 207, 355, 176, 333], 4, c => {
    clearPoly(c, [161, 338, 188, 329, 197, 326, 206, 337, 208, 345, 210, 356, 187, 361]);
    clearPoly(c, [268, 314, 302, 318, 301, 387, 279, 380, 273, 348]);
    clearPoly(c, [167, 301, 207, 276, 220, 292, 222, 308, 194, 313]);
  });
  await part('tunique', veste, 4, c => {
    for (let p of [piedG, piedD, bourse, ecusson, glisse, manche, capuche, courroie]) clearPoly(c, p);
    clearPoly(c, [127, 226, 178, 236, 160, 333, 128, 354]);
    clearPoly(c, [137, 205, 206, 117, 296, 120, 242, 209]);
    clearPoly(c, [241, 236, 319, 204, 367, 229, 380, 278, 236, 286]);
    clearPoly(c, [270, 315, 309, 314, 345, 356, 327, 394, 273, 377]);
    clearPoly(c, [319, 364, 369, 336, 370, 392, 321, 389]);
    c.globalCompositeOperation = 'destination-over';
    texture(c, [168, 204, 217, 141, 302, 158, 352, 270, 324, 348, 283, 337, 268, 387, 197, 332, 220, 309, 170, 281], 231, 324, 32, 56, 163, 136, 191, 253, '#08020bc4');
    texture(c, [177, 319, 204, 312, 308, 326, 312, 367, 236, 369, 214, 348], 218, 325, 42, 38, 174, 300, 145, 73, '#03031474');
    c.globalCompositeOperation = "source-atop";
    passe(c, 'M222 240 L270 174 L312 181 L336 261 L325 282 L252 284 Z', p => {
      c.drawImage(image, 228, 321, 34, 63, 218, 162, 100, 132);
      c.fillStyle = '#0e040798';
      c.fillRect(209, 158, 128, 134);
      for (let j = 0; j < 7; j++) {
        c.beginPath();
        c.moveTo(238 + 12 * j, 212);
        c.quadraticCurveTo(234 + 9 * j, 255, 255 + j * 12, 294);
        c.lineWidth = 1.5 + hash(j) * 4;
        c.strokeStyle = '#03020075';
        c.stroke();
      }
    });
    c.globalCompositeOperation = "source-over";
    // Coutures et usure de la sangle révélée sous l'avant-bras.
    passe(c, "M235 226 L276 179 L324 186 L354 271 Q340 291 249 288 Z", p => {
      const ombre = c.createLinearGradient(255, 215, 320, 288);
      ombre.addColorStop(0, '#10050770');
      ombre.addColorStop(.64, '#4528184d');
      ombre.addColorStop(1, '#0d0309a3');
      c.fillStyle = ombre;
      c.fillRect(229, 178, 132, 124);
      for (let j = 0; j < 1250; j++) {
        const x = 228 + hash(j, 3) * 130,
          y = 180 + hash(j, 4) * 114;
        line(c, [x, y], [x + hash(j, 1) * 2, y + hash(j, 5) * 2], j % 4 ? '#0c03046c' : '#a073413e', .86 + hash(j, 2) * 1.5);
      }
    });
    c.globalCompositeOperation = "source-over";
    clearPoly(c, [150, 171, 174, 102, 282, 123, 238, 156, 217, 180]);
    clearPoly(c, [328, 322, 377, 296, 395, 377, 352, 368, 312, 344]);
    clearPoly(c, [273, 347, 283, 349, 288, 403, 278, 410]);
    detoure(c, "M144 252 Q232 138 263 155 L330 169 L379 329 L313 391 L222 428 L213 396 L160 337 Z");
  });
  await part('bourse', bourse, 4);
  await part('medaille', ecusson, 3);
  await part('manche', manche, 3, c => {
    clearPoly(c, glisse);
    clearPoly(c, canif);
    c.globalCompositeOperation = 'destination-over';
    ellipse(c, 295, 204, 35, 20, '#0c0507', -.45);
  });
  await part('echarpe', [136, 196, 211, 175, 239, 257, 235, 293, 206, 293, 192, 300, 182, 318, 174, 295, 161, 330, 146, 318], 3, c => {
    clearPoly(c, capuche);
    clearPoly(c, [128, 207, 146, 222, 141, 289, 127, 284]);
    c.globalCompositeOperation = 'destination-over';
    texture(c, [139, 230, 211, 201, 235, 241, 226, 285, 208, 298, 180, 286, 148, 308], 229, 330, 28, 50, 131, 188, 109, 128, '#05000695');
    c.save();
    c.globalCompositeOperation = 'source-atop';
    c.drawImage(image, 145, 276, 30, 31, 135, 233, 54, 49);
    c.drawImage(image, 218, 326, 36, 53, 177, 200, 60, 88);
    c.fillStyle = '#0a000696';
    c.fillRect(133, 191, 110, 93);
    for (let j = 0; j < 8; j++) {
      let x = 156 + j * 10,
        y = 247 + hash(j) * 16;
      c.beginPath();
      c.moveTo(x, y - 20);
      c.quadraticCurveTo(x - 3, y + 22, x + 9, y + 42);
      c.strokeStyle = '#090305';
      c.lineWidth = 4;
      c.stroke();
      c.strokeStyle = '#4b2d16';
      c.lineWidth = 1.1;
      c.stroke();
    }
    for (let j = 0; j < 270; j++) {
      let x = 144 + hash(j, 2) * 83,
        y = 236 + hash(j, 1) * 56;
      line(c, [x, y], [x + hash(j, 27) * 4, y + 1], j % 3 ? '#070005a4' : '#7b58354f', .94);
    }
    c.drawImage(image, 196, 261, 23, 29, 181, 250, 42, 37);
    let om = c.createLinearGradient(177, 235, 177, 279);
    om.addColorStop(0, '#000109ae');
    om.addColorStop(1, '#0a010622');
    c.fillStyle = om;
    c.fillRect(130, 192, 116, 100);
    c.restore();
    detoure(c, 'M143 253 L218 172 L236 288 L160 331 L146 298 Z');
  });
  await part('capuche', capuche, 2.6, c => {
    clearPoly(c, courroie);
    clearPoly(c, [86, 216, 127, 221, 148, 220, 150, 243, 134, 284, 92, 287]);
    c.globalCompositeOperation = 'destination-over';
    texture(c, [126, 207, 154, 190, 196, 216, 163, 259, 142, 234], 175, 170, 28, 21, 124, 186, 82, 74, '#020802a2');
    detoure(c, 'M89 172 L174 101 L249 137 L242 198 L221 237 C207 254 182 276 166 277 Q154 276 148 265 L146 235 L134 225 L123 220 L122 212 L113 230 L95 235 Z');
    c.globalCompositeOperation = 'source-over';
    // La dent dorée est polie séparément pour garder un reflet fugitif.
    ellipse(c, 188, 236, 6, 6, '#0c0608');
    ellipse(c, 187, 237, 3.8, 4.35, '#744723', .41);
    ellipse(c, 186.5, 236.7, 2.9, 3.3, '#c38b38', .41);
    ellipse(c, 185.6, 235.6, 1.7, 1.4, '#ecd78c');
  });
  await part('nez', museau, 2.2);
  // Lanière en cuir. Sa moitié haute passe sur la manche et son retour
  // sous le bras. Le repère 146 est commun aux doigts et au cuir.
  await part('courroieV', [0, 0, 28, 0, 28, 280, 0, 280], 2.2, c => {
    c.clearRect(0, 0, 32, 285);
    const bandes = c.createLinearGradient(3, 0, 25, 0);
    for (const [x, col] of [[0, '#100903'], [.065, '#170901'], [.11, '#aa6531'], [.17, '#5e381b'], [.24, '#2c160c'], [.28, '#6f3a18'], [.4, '#975327'], [.56, '#653313'], [.72, '#4e290f'], [.78, '#2c1309'], [.85, '#673718'], [.9, '#301209'], [.955, '#100502'], [1, '#080204']]) bandes.addColorStop(x, col);
    c.fillStyle = bandes;
    c.fillRect(3, 0, 22, 280);
    c.globalAlpha = .28;
    for (let j = 0; j < 7; j++) c.drawImage(image, 449 + j % 3 * 3, 209, 18, 42, 6, j * 40, 16, 40);
    c.globalAlpha = 1;
    for (let j = 0; j < 2000; j++) {
      let x = 5 + hash(j, 3) * 18,
        y = hash(j, 2) * 280;
      line(c, [x, y], [x + hash(j, 4) * 2 - 1, y + hash(j, 6) * 3], j % 4 ? '#15060693' : '#ffc17561', .5 + hash(j, 7) * 1.3);
    }
    for (let x of [7, 20]) for (let y = 1; y < 279; y += 6) {
      line(c, [x, y], [x, y + 3.46], '#170807de', 2.4);
      line(c, [x - .35, y], [x + .13, y + 2.42], '#b57639', 1.33);
    }
    for (let y = 99; y < 261; y += 21) {
      ellipse(c, 14, y, 1.96, 2.1, '#94522d');
      ellipse(c, 14, y - .75, 1.71, 1.95, '#1c0c04');
    }
    for (let y of [16, 54, 93, 260]) {
      ellipse(c, 14, y, 3.8, 3.92, '#1b0802');
      ellipse(c, 14, y, 2.9, 3.1, '#95521e');
      ellipse(c, 13.55, y - .67, 2.29, 1.83, '#d4913e');
      ellipse(c, 13.32, y - 1.42, 1.28, .88, '#ffec95');
    }
    for (const [l, col] of [[6.5, '#120700'], [4.3, '#65401b'], [2.54, '#b07932']]) {
      c.strokeStyle = col;
      c.lineWidth = l;
      c.beginPath();
      c.roundRect(3.9, 63.8, 20.2, 17, 3.6);
      c.stroke();
    }
    line(c, [5, 64], [20, 64], '#ffda82', 1.39);
    line(c, [4, 67], [4, 75], '#cca66d', 1.64);
    line(c, [14, 69], [14, 82], '#160604', 4.53);
    line(c, [13.6, 69], [13.6, 82], '#be853a', 2.64);
    line(c, [13, 70], [13, 77], '#f2ce90', 1.04);
  });
  // L'ombre accompagne le sac lorsqu'il touche le sol.
  await part('ombreV', [0, 0, 220, 0, 220, 56, 0, 56], 4, c => {
    c.clearRect(0, 0, 224, 61);
    c.save();
    c.translate(110, 28);
    c.scale(1, .217);
    for (let i = 0; i < 60; i++) ellipse(c, 0, 0, 106 - 1.6 * i, 106 - 1.6 * i, '#0602040b');
    c.restore();
  });
  // La capuche et la veste continuent derrière la bretelle détachée.
  await part('dosV', [192, 137, 284, 137, 337, 157, 362, 193, 371, 298, 305, 330, 186, 302], 3, c => {
    c.clearRect(182, 129, 195, 211);
    passe(c, 'M213 183 Q233 151 272 152 Q311 143 327 177 Q344 211 336 232 Q344 269 354 294 Q329 319 284 300 L211 281Z', p => {
      c.fillStyle = '#160b07';
      c.fillRect(190, 141, 175, 180);
      for (let i = 0; i < 5; i++) {
        c.drawImage(image, 228, 324, 33, 54, 206 + i * 28, 141, 35, 102);
        c.drawImage(image, 232, 344, 30, 40, 206 + i * 28, 242, 35, 63);
      }
      let g = c.createLinearGradient(260, 145, 291, 300);
      g.addColorStop(0, '#140c06ce');
      g.addColorStop(.4, '#0e0606a5');
      g.addColorStop(1, '#140607d0');
      c.fillStyle = g;
      c.fillRect(187, 143, 184, 184);
      c.strokeStyle = '#090404';
      c.lineWidth = 7;
      c.stroke(p);
    });
  });
  // Deux pièces distinctes permettent à l'avant-bras de replier la main
  // devant la tunique et de couvrir entièrement l'objet échangé.
  await part('hum', [269, 180, 368, 180, 368, 278, 269, 278], 3, c => {
    c.clearRect(265, 175, 114, 124);
    passe(c, 'M278 204 L298 191 Q317 203 323 215 Q358 236 361 246 Q366 262 350 267 Q335 274 324 247 L304 240 Q279 227 277 213 Z', p => {
      c.drawImage(image, 0, 0);
      c.lineWidth = 2.2;
      c.strokeStyle = '#0b1105d7';
      c.stroke(p);
    });
    c.globalCompositeOperation = "destination-over";
    ellipse(c, 291, 211, 18, 14, '#142106', -.4);
  });
  await part('bras', [227, 224, 370, 224, 370, 290, 227, 290], 2.35, c => {
    c.clearRect(225, 221, 151, 72);
    passe(c, 'M230 254 Q235 233 252 234 Q275 233 284 254 L304 255 Q318 252 325 244 Q335 239 345 239 Q360 239 363 253 Q366 266 349 269 L315 276 L287 277 Q278 287 260 285 Q242 285 239 266 L235 262 L238 254 Z', p => {
      c.drawImage(image, 0, 0);
      c.lineWidth = 2.43;
      c.strokeStyle = '#091000cd';
      c.stroke(p);
    });
  });
  await part('poignetV', [266, 225, 370, 225, 370, 292, 266, 292], 2.2, c => {
    c.clearRect(262, 220, 150, 86);
    passe(c, 'M274 257 L304 255 Q318 252 325 244 Q335 239 345 239 Q360 239 363 253 Q366 266 349 269 L315 276 L280 277 Q268 272 274 257 Z', p => {
      c.drawImage(image, 0, 0);
      c.lineWidth = 2.2;
      c.strokeStyle = '#091000cd';
      c.stroke(p);
    });
  });
  await part('paume', main, 2.1, c => clearPoly(c, [89, 213, 218, 191, 218, 343, 94, 320, 81, 285, 79, 261]));
  Object.defineProperty(pieces, 'mainArticulee', {
    value: fabriqueMain(image)
  });
  Object.defineProperty(pieces, 'regard', {
    value: regardNatif(image)
  });
  Object.defineProperty(pieces, 'premierPlan', {
    value: await mainPremierPlan(image, ceder)
  });
  Object.defineProperty(pieces, 'flan', {
    value: frapper(image)
  });
  return pieces;
}
const envol = 42 / 60,
  contact = 74 / 60;

// La prise se prolonge de douze images. Le clin d’œil garde son propre
// repère à 60 images/s pendant que le bras ralentit et que le sac glisse.
function vente(t) {
  const o = maintien(t),
    i = t * 60;
  // L’œil du côté du poing se ferme après la saisie. L’autre garde son regard.
  const clinVente = gate(i, 79, 81.55, 90.5, 96);
  if (clinVente > 0) {
    o.veille = clinVente;
    o.ecart = 0;
    o.clinVente = clinVente;
  }
  return o;
}
function maintien(t) {
  const i = t * 60;
  if (i <= 77) return mouvementVente(t);
  // L'impulsion se termine à 77. Le poing reprend sa trajectoire à 92.
  // La tangente initiale et la tangente finale sont celles du mouvement de référence.
  const extra = 12,
    arrivee = 80 + extra;
  let temps;
  if (i >= arrivee) {
    // La suite conserve les poses initiales, décalées de 12 images.
    const source = i - extra,
      n = Math.round(source);
    temps = abs(source - n) < 1e-7 ? 1000 * n / 60 * .001 : source / 60;
  } else {
    const d = i - 77,
      L = arrivee - 77,
      pente = (3 - 1) / (L - 1);
    const amorti = x => x < 1 ? x - (1 - pente) * x * x * .5 : (1 - pente) * .5 + pente * x;
    const source = d < L * .5 ? 77 + amorti(d) : 80 - amorti(L - d);
    temps = source / 60;
  }
  const o = mouvementVente(temps);
  o.instantReflet = i;
  return o;
}
function mouvementVente(t) {
  const i = t * 60,
    o = venteDeBase(i > 42 && i < 96 ? Math.round(t * 1e8) / 1e8 : t);
  if (i <= 42 || i >= 96) return o;
  const f = (...v) => curve(i, v),
    s = (a, b, c, d) => gate(i, a, b, c, d);
  const suit = s(52, 59, 64, 69.5);
  const bond = s(63, 74, 75, 93);
  const guette = s(67, 74, 79, 92.9);
  const sursaut = s(69, 74, 75, 92);
  // La tête précède la main, puis les paupières se resserrent au contact.
  o.cran = mix(o.cran + .09 * suit, -.106, bond);
  o.roulis = mix(o.roulis, .027, bond);
  o.nuque = blend(o.nuque, [-12, 7], bond);
  o.fronce = mix(o.fronce, .48, sursaut);
  o.ruse = mix(o.ruse, .76, guette);
  o.rictus = mix(o.rictus, .97, guette);
  o.sourire = mix(o.sourire, -3.66, guette);
  o.pli = mix(o.pli, .829, guette);
  o.loin = mix(o.loin, .668, guette);
  o.guet = mix(o.guet, .12, guette);
  const vu = s(70, 74, 78, 91);
  o.oeil = mix(o.oeil, .21, vu);
  o.regard = mix(o.regard, .56, vu);
  o.basOeil = mix(o.basOeil, .35, vu);
  o.mainX -= 10 * bond;
  o.mainY -= 25 * bond;
  o.tourne += .105 * bond;
  if (i < 63 || i >= 95) return o;
  // Guides de la poussée et du recul, en images à 60 Hz. Pose de référence à 74.
  const p = [f(63, 260, 65, 278, 67, 305, 69, 330, 70.5, 348, 71.5, 350, 72.5, 328, 73.4, 276, 74, 253, 75.2, 243, 76.8, 249, 80, 252, 82, 249, 85, 247, 90, 258, 94, 275, 95, 277), f(63, 268, 65, 257, 67, 240, 69, 219, 70.5, 212, 72, 228, 73, 250, 74, 260, 75.4, 270, 77.3, 261, 80.8, 256, 82, 248, 86, 199, 89, 166, 91, 161, 95, 182)];
  const e = f(63, .443, 66, .459, 69, .492, 71, .56, 72, .72, 73, .89, 74, 1, 75.35, 1.065, 77.32, 1.019, 80, 1, 82, .935, 85, .667, 88, .49, 91, .457, 95, .449);
  const angle = f(63, -4, 65, 4, 68, 31, 70, 39, 71, 37, 72, 25, 73, 10, 74, 0, 75.7, -6.8, 77.7, -1.37, 80, .64, 82, -1.4, 84, 6, 87, 19, 90, 21, 95, 24) * D;
  const coude = [f(63, 345, 66, 356, 69, 386, 71, 396, 72, 391, 73, 372, 74, 326, 76, 320, 80, 323, 83, 334, 86, 342, 90, 339, 95, 348), f(63, 252, 67, 235, 70, 238, 72, 251, 74, 225, 78, 220, 82, 221, 85, 209, 88, 193, 90, 200, 95, 222)];
  const projection = s(72.5, 74, 81, 85.5),
    sort = s(63, 65, 91, 95);
  const pliage = d => s(63.25 + d, 68.25 + d, 71.88 + d, 73.88 + .12 * d);
  o.clef = {
    p,
    angle,
    e,
    coude,
    sort,
    projection,
    pliage,
    i
  };
  return o;
}
function venteDeBase(t) {
  const b = (...v) => curve(t, v),
    s = (a, b, c, d) => gate(t, a, b, c, d);
  const ancien = t < 2.48 ? t : b(2.35, 2.35, 2.48, 2.48, 2.655, 2.834, 2.842, 3.171, 3.04, 3.40);
  const o = gesteVente(ancien);
  o.t = t;
  o.dur = 4.6;
  o.eclat = 4.168;
  const poids = s(1.043, 1.619, 3.815, 4.345);
  const glisse = b(1.053, 0, 1.28, .136, 1.61, .26, 1.98, .342, 2.257, .454, 2.486, .599, 2.727, .813, 2.931, 1, 3.021, .975, 3.116, 1, 3.236, .906, 3.365, .29, 3.508, 0);
  const elan = b(2.795, 0, 2.95, .49, 3.06, .36, 3.122, .6, 3.262, -1, 3.36, -.77, 3.651, .63, 3.821, -.14, 3.995, .09, 4.176, 0);
  const tirage = s(2.875, 3.106, 3.154, 3.385);
  const contre = s(3.145, 3.264, 3.374, 3.679);
  const souleve = b(2.92, 0, 3.09, 3, 3.258, -22, 3.326, -24, 3.53, -3, 3.662, 7, 3.788, -3, 3.927, 1.4, 4.153, 0);
  const regard = s(2.318, 2.481, 3.082, 3.305);
  const panic = s(2.356, 2.535, 3.035, 3.258);
  const effort = s(3.072, 3.229, 3.334, 3.506);
  const amorti = s(3.522, 3.635, 3.711, 3.864);
  const ouf = s(3.794, 4.08, 4.286, 4.577);
  const recul = b(2.312, 0, 2.51, -5, 2.74, 6, 2.914, 17, 3.106, 21, 3.304, -23, 3.47, -18, 3.655, -5, 3.786, -10, 3.998, 2, 4.6, 0);
  const flechi = b(2.321, 0, 2.519, -6, 2.752, 7, 2.931, 21, 3.018, 15, 3.107, 25, 3.303, -17, 3.405, -14, 3.525, -3, 3.657, 17, 3.802, -3, 3.998, 1, 4.18, -2, 4.6, 0);
  const torsion = b(2.31, 0, 2.478, 4.2, 2.713, 6.1, 2.927, 10.3, 3.108, 11.9, 3.29, -10, 3.455, -7.7, 3.665, 3.56, 3.798, -2.62, 3.959, .71, 4.327, 0);
  const hautBras = s(2.54, 2.704, 3.816, 4.147);
  o.haut += flechi;
  o.dehanche += recul;
  o.roulis += torsion * D;
  o.plie += .79 * flechi;
  o.centre += .26 * recul;
  o.laniere += 3.8 * elan;
  o.nuque[0] += 15 * regard - 5 * effort - 4 * ouf;
  o.nuque[1] += -5 * panic + 4 * effort + 3 * amorti;
  o.cran += D * b(2.287, 0, 2.503, 6, 2.815, -14.5, 2.987, -17, 3.115, -18.5, 3.324, 8.2, 3.486, 4.5, 3.669, -10, 3.856, 3.95, 4.13, -2, 4.521, 0);
  o.regard = mix(o.regard, 1.801, regard);
  o.basOeil = mix(o.basOeil, .827, regard);
  o.pli = mix(o.pli, .005, regard);
  o.pli = cl(o.pli + .12 * ouf - .56 * s(3.367, 3.501, 3.538, 3.619) - .27 * s(3.724, 3.815, 3.845, 4.02));
  o.loin = .905 * o.pli;
  const ouvre = 1 - ramp(t, 2.26, 2.417);
  o.clin = max(o.clin * ouvre, effort, .932 * amorti);
  o.veille = max(o.veille * ouvre, effort, .819 * amorti);
  o.ecart = .159 + .063 * effort;
  o.rictus = mix(o.rictus, -.142, panic) + .393 * ouf;
  o.ruse = o.ruse * (1 - panic) + .64 * ouf;
  o.machoire = o.machoire * (1 - panic) + .37 * panic + .204 * amorti;
  o.ricane = max(o.ricane, panic, .48 * amorti);
  o.sourire += 1.38 * panic - .98 * ouf;
  o.fronce += .55 * s(3.63, 3.722, 3.755, 3.91) + .82 * s(4.01, 4.122, 4.166, 4.32);
  o.rebond += .71 * elan;
  // Le bras libre s'écarte pour équilibrer la traction du sac.
  o.mainX += b(2.294, 0, 2.61, -10, 2.943, -19, 3.119, -21, 3.346, -16, 3.701, -6, 4.012, 5, 4.48, 0);
  o.mainY += b(2.287, 0, 2.571, 5, 2.9, -27, 3.11, -28, 3.323, 14, 3.51, 20, 3.723, -17, 3.9, 5, 4.29, 0);
  o.tourne += D * b(2.416, 0, 2.938, 17, 3.11, 18, 3.355, -19, 3.715, 9, 4.037, -6, 4.329, 0);
  if (t > 2.256) {
    o.fermeture = d => 1 - gate(t, 2.373 + d, 2.618 + d, 3.618 + d, 3.973 + d);
    o.prise = o.fermeture(.034);
    o.paumeVide = s(2.47, 2.745, 3.293, 3.715);
  }
  if (t > 2.492) {
    o.priseB = d => 1 - gate(t, 2.611 + d * .63, 2.735 + d * .63, 2.79 + d * .69, 2.878 + d * .69);
  }
  o.reprendre = t >= 2.648 && t < 2.917;
  o.levier = max(o.levier, hautBras);
  const agitation = b(1.054, 0, 1.325, 4.2, 1.539, -1.7, 1.85, 3.2, 2.03, -1, 2.26, 3.3, 2.47, 1.3, 2.833, -2.6, 2.978, 9.3, 3.112, -4.8, 3.312, -13.1, 3.47, 14.2, 3.565, -8.4, 3.688, 9, 3.86, -6.58, 4.051, 2.6, 4.228, -1.3, 4.513, 0);
  const rebond = b(1.12, 0, 1.36, -2.13, 1.65, .96, 2.19, 1.78, 2.36, -1.44, 2.68, -2.53, 2.913, -4, 2.992, 6.81, 3.128, -3.6, 3.27, 8.2, 3.4, -2.9, 3.527, -9.6, 3.691, 6.6, 3.815, -3.57, 3.966, 2.1, 4.21, -.37, 4.411, 0);
  o.tint = mix(o.tint, agitation, poids);
  o.ballotte = mix(o.ballotte, rebond, poids);
  o.bagage = {
    poids,
    glisse,
    elan,
    tirage,
    contre,
    souleve,
    agitation,
    rebond,
    x: b(1.031, 361, 1.321, 367, 1.626, 376, 2.074, 378, 2.381, 382, 2.612, 390, 2.838, 404, 2.992, 406, 3.16, 401, 3.32, 384, 3.465, 346, 3.574, 341, 3.704, 358, 3.846, 350, 4.025, 361, 4.233, 355, 4.457, 355),
    y: b(1.028, 215, 1.333, 221, 1.606, 234, 1.848, 236, 2.088, 244, 2.31, 253, 2.521, 266, 2.73, 288, 2.929, 309, 3.035, 304, 3.119, 308, 3.228, 298, 3.339, 251, 3.484, 177, 3.539, 169, 3.684, 236, 3.798, 202, 3.934, 223, 4.121, 211, 4.389, 217),
    angle: b(1.052, 0, 1.38, 1.7, 1.735, 4.1, 2.026, 3.6, 2.412, 6.3, 2.774, 10.4, 2.98, 13.2, 3.225, 11, 3.38, 5.3, 3.536, -7, 3.692, 4.5, 3.849, -3.3, 4.063, 1.28, 4.342, 0) * D,
    balancier: b(1.079, 0, 1.424, -12, 1.638, 4, 1.947, -6, 2.234, 7, 2.433, -8, 2.622, -31, 2.86, -45, 3.015, -53, 3.156, -47, 3.258, -49, 3.407, -32, 3.542, 16, 3.683, 38, 3.815, -22, 4.052, 15, 4.218, -6.1, 4.5, 0) * D
  };
  return o;
}
function gesteVente(t) {
  const o = pose(0, 'idle');
  const a = t * T / 3.4,
    f = (...v) => curve(t, v),
    s = (a, b, c, d) => gate(t, a, b, c, d);
  const souffle = sin(a * 2) * .49,
    bal = sin(a) * .5;
  const surprise = s(.017, .168, .218, .44),
    malin = s(.138, .331, .422, .62);
  const assise = f(0, 0, .14, -4, .283, 2, .534, 11, .717, -11, .942, -3, 1.048, 6, 1.254, -14, 1.396, -7, 1.56, 6, 1.65, 5, 1.77, -4, 2.52, 0, 2.81, 10, 3.105, -4, 3.4, 0);
  const saute = f(0, 0, .408, 0, .553, .93, .675, -.46, .747, -.87, .905, -.12, 1, 0);
  const fixe = s(.465, .565, 1.35, 1.564);
  const leve = s(.621, .944, 1.249, 1.507);
  const retour = s(1.353, 1.594, 1.68, 1.913);
  const achat = s(1.373, 1.632, 2.709, 3.34);
  const poche = s(2.553, 2.812, 2.892, 3.219);
  const arc = s(1.039, 1.213, 1.39, 1.655);
  const sourire = s(1.272, 1.506, 3.043, 3.344);
  const rire = s(1.527, 1.798, 2.512, 2.792);
  const coup = lag => {
    let r = 0;
    for (const [b, z] of [[1.783, .61], [2.014, .99], [2.283, 1.14], [2.517, .93]]) r += z * s(b + lag - .102, b + lag, b + lag + .019, b + lag + .155);
    return r;
  };
  const epaule = coup(0),
    joue = coup(.029),
    retard = coup(.087),
    bouche = coup(-.015);
  const joie = f(0, 0, 1.476, 0, 1.605, .45, 1.84, 1, 2.375, .47, 2.634, .79, 2.843, -.28, 3.16, .11, 3.4, 0);
  const fermeture = delai => 1 - s(.077 + delai, .303 + delai, 1.438 + delai * 1.35, 1.888 + delai);
  const prise = fermeture(.034);
  const mainX = f(0, 0, .338, -7, .555, 1, .729, 5, .88, -2, 1.27, -8, 1.454, -10, 1.793, -3, 2.214, 0, 2.662, -5, 2.959, 3, 3.4, 0);
  const mainY = f(0, 0, .342, -33, .553, -11, .727, -61, .854, -39, 1.097, -28, 1.36, -22, 1.571, -10, 1.802, -36, 2.082, -26, 2.45, -28, 2.858, 6, 3.04, -3, 3.4, 0);
  const tourne = f(0, 0, .329, 11, .565, -4, .739, 16, .91, 4, 1.38, 1, 1.661, 13, 1.908, -3, 2.545, 7, 2.93, 0, 3.4, 0);
  const lever = .65 * arc + .54 * epaule + .64 * joie + .11 * sourire;
  const mouvement = f(0, 0, .331, -2, .578, -4, .94, 2, 1.094, 7, 1.251, -13, 1.354, -9, 1.61, 4, 1.957, 5, 2.237, 0, 2.56, 2, 2.812, 8, 3.177, -3, 3.4, 0);
  const respiration = 3.1 * souffle + 1.6 * bal;
  const guet = .49 * leve + .46 * surprise;
  const sourireCoin = .57 + .405 * malin - .416 * fixe + .467 * sourire + .03 * joue;
  const ruse = .51 * malin + .813 * sourire - .34 * rire;
  const escamote = s(1.061, 1.181, 1.329, 1.436);
  const priseB = d => 1 - s(1.041 + d * .5, 1.16 + d * .55, 1.218 + d * .48, 1.304 + d * .46);
  const plie = 3 + souffle * 2 + assise * .54 - 2.6 * joie + 3.1 * joue;
  const roulis = D * (-2.2 * bal - .62 * souffle + 2.3 * saute - 4.1 * arc + 4.54 * joie + 1.9 * epaule - 4.9 * poche);
  const contrainte = f(0, 0, .369, 1, .561, 5, .774, -2, 1.106, 7.8, 1.252, -6, 1.518, 4, 1.71, -4, 2.27, 0, 2.597, -3, 2.86, 7, 3.22, -1, 3.4, 0);
  const pli = cl(.85 - .53 * surprise + .129 * malin - .788 * fixe + .14 * sourire + .14 * joue - .277 * poche);
  const cran = D * (-3.9 - 2.6 * sourireCoin + 1.9 * souffle - 2 * bal + 3 * surprise - 5.3 * malin - 4.4 * saute + 18 * leve - 7.5 * retour + 5.9 * joie + 5.8 * epaule - 4.9 * retard - 8.3 * poche + 2.15 * sourire);
  const nuque = [-4.8 - 4.7 * sourireCoin - 3.2 * malin - 5.63 * leve - 6.2 * arc - 1.6 * joue + 1.8 * joie + 1.46 * souffle - 2.25 * retour, 5.5 + 2.6 * sourireCoin + 1.5 * bal - 3.4 * surprise - 4.5 * leve + 3.1 * retour - 7 * joie - 4.7 * epaule + 3.93 * retard + 2.9 * poche];
  const tint = 6 * sin(a) + 7.3 * contrainte / 5 + 14.2 * retard - 12.13 * epaule + 5.1 * saute;
  const tate = s(2.62, 2.829, 2.872, 3.061);
  const clin = s(1.648, 1.844, 2.509, 2.665);
  const veille = s(1.704, 1.922, 2.407, 2.635);
  const flair = (k, prof = 1) => prof * (s(k - .117, k, k + .012, k + .166) - .3 * s(k + .066, k + .172, k + .19, k + .261));
  Object.assign(o, {
    t,
    a,
    dur: 3.4,
    phase: 'vente',
    fermeture,
    prise,
    priseB,
    escamote,
    levier: s(1.008, 1.126, 3.041, 3.267),
    clin,
    veille,
    ecart: .177 + .087 * s(2.062, 2.138, 2.19, 2.311) - .034 * joue,
    paumeVide: s(.947, 1.223, 1.389, 1.71),
    cale: s(.251, .483, .741, .919),
    pouce: s(.587, .71, .793, .923),
    tir: envol,
    fin: contact,
    plie,
    centre: 3.1 * bal + .46 * mouvement,
    haut: 3 + assise + respiration - 8 * joie - 10.61 * epaule + 7.82 * retard,
    dehanche: -5 + mouvement,
    roulis,
    cran,
    nuque,
    lever,
    sourire: -5.4 + .42 * souffle - .92 * ruse + 2.9 * sourireCoin + .81 * guet,
    nez: 1.75 * souffle + 1.35 * bal + 3.82 * joue - 2.3 * ruse - 2.1 * saute,
    laniere: 3.3 * souffle + 1.6 * bal - 5.84 * lever - 4.1 * epaule - 2.2 * arc,
    bagX: 3.5 * bal + 2.33 * retard + 1.61 * contrainte,
    bagY: 3.7 * souffle + contrainte + 7.9 * epaule - 10.21 * retard,
    bagR: D * (3.92 * bal + .5 * contrainte + 3.92 * retard - 2.54 * epaule),
    tint,
    ballotte: 2.6 * bal + .45 * contrainte + 7.2 * retard - 7 * epaule,
    tate,
    regard: .49 - .087 * malin - .103 * retour + .123 * s(2.145, 2.239, 2.395, 2.597) + .323 * poche - .067 * sourire,
    basOeil: .18 - .107 * sourire + .45 * poche + .039 * epaule,
    guet,
    pli,
    loin: .905 * pli,
    rictus: sourireCoin,
    ruse,
    oeil: fixe,
    resp: souffle,
    bal,
    cible: leve,
    mainX: o.mainX + mainX + .325 * mouvement,
    mainY: o.mainY + mainY - 8 * epaule + 4.8 * retard,
    tourne: o.tourne + D * (tourne + 6.6 * joue),
    pan: .34 * retour,
    saute,
    secoue: .86 * joue,
    eclat: 3.048,
    machoire: 1.16 * bouche + .185 * achat,
    ricane: max(rire, .36 * achat),
    fronce: flair(.291, .9) + flair(1.521, .75) + flair(2.782, .82) + flair(3.08, .54),
    rebond: .42 * sin(a * 2) + rire * (.74 * retard - .58 * epaule) + .48 * saute + .38 * contrainte * .43,
    epaule,
    retard,
    joie
  });
  return o;
}

// La boutique choisit le geste, le temps local est en secondes.
const gestes = ['disparition', 'rire', 'mouches', 'pouffe', 'lancer'];
const durees = {
  idle: 3.2,
  lancer: 4.6,
  disparition: 3.8,
  rire: 2.4,
  mouches: 5.2,
  pouffe: 3.2
};
// Départ, arrivée, élévation de la parabole, demi-tours.
const tirs = {
  idle: [[1.3, 2.1, 102, 4]],
  lancer: [[.9, 49 / 30, 105, 4], [68 / 30, 86 / 30, 73, 4], [3.2, 3.7, 44, 2]],
  disparition: [[26 / 30, 46 / 30, 70, 4]]
};
function pose(t, phase) {
  if (phase === 'vente') return vente(t);
  const dur = durees[phase],
    a = T * t / dur;
  const pulse = (p, b, m, e) => gate(t, p, b, m, e),
    at = (...arr) => curve(t, arr);
  const resp = sin(a * 2) * .49,
    bal = sin(a) * .5,
    inertie = (harm, lag) => sin(a * harm - lag) + sin(lag);
  const l = phase === 'lancer',
    i = phase === 'idle',
    h = phase === 'rire',
    d = phase === 'disparition',
    m = phase === 'mouches',
    p = phase === 'pouffe';
  const charge = 0,
    appel = 0,
    poche = 0,
    tate = 0,
    souffle = 0,
    rentre = 0,
    cache = 0,
    gant = 1;
  let pan = 0,
    saute = 0,
    cible = 0,
    doigts = 0,
    doigt = 0,
    brasX = 0,
    brasY = 0,
    tourne = 0,
    serre = 0;
  let secoue = 0,
    doute = 0,
    regard = .49,
    basOeil = .18,
    guet = 0,
    rictus = .57,
    oeil = 0,
    ruse = 0,
    pli = .85;
  let machoire = 0,
    hausse = 0,
    retard = 0,
    ricane = 0,
    anticipe = 0,
    menton = 0;
  const jet = tirs[phase],
    tir = jet?.[0][0] ?? 0,
    fin = jet?.[jet.length - 1][1] ?? .94;
  const ov = i ? .327 : l ? .116 : d ? .088 : .158;
  // Chaque doigt avance ou retarde légèrement son repli. La pièce reste
  // dans le creux du poing jusqu'à l'ouverture suivante.
  const fermeture = delai => {
    if (h || p) return 1;
    let v = pulse(ov + delai, ov + .302 + delai, fin - .039 + delai, fin + .223 + delai);
    if (d) v += pulse(2.104 + delai, 2.505 + delai, 3.103 + delai, 3.488 + delai);
    if (m) v += pulse(1.626 + delai, 1.944 + delai, 3.325 + delai, 3.91 + delai);
    return 1 - cl(v);
  };
  const prise = fermeture(.034);
  const paumeVide = d ? pulse(2.163, 2.554, 3.085, 3.509) : m ? pulse(1.685, 2.064, 3.309, 3.9) : 0;
  const tenue = l ? pulse(1.044, 1.554, 3.225, 3.634) : 0;
  const plieIndex = l ? at(0, 0, 1.564, 0, 1.707, 4.7, 1.844, -1.7, 2.07, 0, 2.14, 3.2, 2.267, -5, 2.47, 0, 2.813, 0, 2.929, 4, 3.073, 0, 3.129, 3, 3.226, -4, 3.434, 0) : 0;
  const fouette = l ? tenue * (2.44 * sin((t - 1.6) * 6) + 1.4 * plieIndex) : 0;
  const cale = jet ? pulse(ov + .135, tir - .212, tir + .035, tir + .218) : 0;
  const pouce = jet ? pulse(tir - .116, tir + .021, tir + .092, tir + .271) : 0;
  const montrer = h || p ? 0 : pulse(ov - .034, ov + .43, fin + .264, d ? 3.649 : m ? 4.076 : dur - .062);
  const impact = (u, p) => gate(u, p - .111, p, p + .026, p + .182);
  if (jet) {
    const f = t - tir,
      e = t - fin;
    saute = curve(f, [-.39, 0, -.214, .64, -.132, .693, 0, -.42, .089, -1, .21, -.57, .419, 0]);
    pan = curve(e, [-.27, 0, -.1, -.28, 0, -.14, .11, .868, .253, .251, .478, -.057, .645, 0]);
    for (const [b, z] of jet) {
      oeil += pulse(b - .205, b - .089, z + .038, z + .185);
      cible += pulse(b - .1, b + .391 * (z - b), b + .583 * (z - b), z + .066) * (z - b + .181);
    }
    if (l) {
      pan += .58 * impact(t, 1.72) - .43 * impact(t, 2.285) + .485 * impact(t, 2.935) - .47 * impact(t, 3.23);
      brasX += at(0, 0, 1.31, -3, 1.73, -10, 2.25, 2, 2.865, -9, 3.331, -3, 3.76, -5, 4.6, 0);
      brasY += -17 * tenue;
      tourne += 3.8 * tenue * sin(7 * t);
      doute += .54 * pulse(1.698, 1.947, 2.075, 2.28);
    }
    brasY += 23 * saute + 20 * pan;
    brasX += 3.7 * saute - 4.1 * pan;
    tourne += -9 * saute - 8 * pan;
    const malin = pulse(fin + .067, fin + .405, fin + .539, min(dur, fin + 1.068));
    pli = cl(.85 + .118 * malin - .804 * oeil - .206 * pulse(ov + .069, ov + .258, tir - .18, tir + .012));
    regard = .49 - .07 * malin + .045 * sin(a);
    basOeil = .18 - .085 * malin;
    doute += .844 * malin;
    guet = .32 * cible;
    rictus += .41 * malin - .472 * oeil;
    ruse = .61 * malin;
  }
  if (d) {
    const hop = pulse(2.06, 2.531, 3.156, 3.619);
    brasX -= 7 * hop;
    brasY += at(0, 0, 1.772, 0, 2.058, -24, 2.407, 7, 2.61, -6, 3.15, -7, 3.584, 0);
    tourne += 15 * hop;
    oeil += .939 * pulse(2.052, 2.233, 2.461, 2.583);
    pli = cl(pli - .709 * pulse(2.116, 2.267, 2.421, 2.678) + .135 * pulse(2.642, 2.838, 3.241, 3.647));
    rictus += .397 * pulse(2.461, 2.859, 3.316, 3.764);
    doute += .91 * pulse(2.442, 2.666, 3.051, 3.476);
  }
  if (m) {
    // La main s'ouvre avant les trois départs. Le regard suit le dernier insecte.
    brasY += at(0, 0, .761, 1, .938, 9, 1.119, -9, 1.47, -17, 1.659, -14, 1.915, 1, 2.23, -4, 2.691, -9, 3.31, 1, 3.976, 3, 4.783, 0);
    brasX += at(0, 0, .849, -1, 1.36, 5, 1.65, -1, 2.037, -9, 2.55, -4, 3.95, 0);
    tourne += at(0, 0, .77, -7, 1.24, 8, 1.589, 6, 2.009, 11, 2.537, 14, 3.128, 9, 3.847, 0);
    oeil = pulse(.15, .37, .793, 1.029) + pulse(1.573, 1.731, 2.662, 2.982);
    pli = at(0, .85, .327, .352, .808, .57, 1.137, .94, 1.525, .96, 1.845, .147, 2.101, .061, 2.512, .221, 2.744, .06, 3.062, .992, 3.38, .931, 4.16, .986, 4.464, .923, 5.2, .85);
    cible = .595 * pulse(2.249, 2.749, 2.899, 3.319);
    guet = .845 * pulse(1.784, 2.106, 2.59, 2.974);
    doute = .792 * pulse(1.003, 1.334, 1.566, 1.966);
    rictus += .391 * pulse(.762, 1.113, 1.557, 1.868) - .442 * pulse(1.66, 1.924, 2.47, 2.935);
    ruse = .538 * pulse(1.135, 1.407, 1.617, 1.804);
  }
  if (h || m) {
    const u = m ? t - 2.37 : t;
    const feel = (a, b, c, d) => gate(u, a, b, c, d);
    const accent = (lag, largeur) => {
      const coup = (p, k) => k * gate(u - lag, p - .105 * largeur, p, p + .025 * largeur, p + .162 * largeur);
      return m ? coup(.48, .62) + coup(.76, .922) + coup(1.05, 1.23) + coup(1.36, 1.11) + coup(1.65, 1.27) + coup(1.9, .794) : coup(.491, .38) + coup(.749, .73) + coup(1.063, 1) + coup(1.33, .81);
    };
    const finR = m ? 1.99 : 1.415;
    anticipe = feel(.054, .282, .354, .626);
    ricane = feel(.14, .46, finR, finR + .52);
    hausse = accent(.011, 1.09);
    retard = accent(.098, 1.19);
    machoire = accent(-.012, 1.05);
    menton = accent(.042, 1.13);
    const decoin = feel(.09, .42, finR + .226, finR + .81);
    rictus += .422 * decoin;
    doute += .719 * feel(.01, .376, .54, .993) + .42 * feel(finR - .01, finR + .192, finR + .312, finR + .711);
    pli = cl(pli + .085 * decoin - .23 * anticipe + .079 * machoire - .058 * feel(finR + .12, finR + .246, finR + .391, finR + .765));
    if (h) regard = at(0, .49, .329, .411, 1.38, .404, 1.506, .655, 1.732, .61, 1.866, .442, 2.4, .49);else regard += .13 * feel(1.095, 1.233, 1.41, 1.566) - .083 * decoin;
    basOeil = .18 - .127 * decoin + .056 * hausse;
    ruse += .69 * decoin;
    brasX -= 6.5 * ricane + 2.55 * hausse;
    brasY += 7.5 * ricane - 1.7 * menton + 5.6 * retard;
    tourne += 3.8 * ricane + 2.5 * hausse;
    secoue = .71 * menton;
  }
  let clin = 0,
    veille = 0,
    ecart = 0,
    repli = 0,
    regain = 0;
  if (p) {
    const battements = [[.555, .72], [.80, 1.06], [1.09, 1.23], [1.36, .91], [1.94, .83], [2.22, 1.063]];
    function pousser(decal, largeur) {
      let s = 0;
      for (const [b, h] of battements) s += h * gate(t - decal, b - .098 * largeur, b, b + .015 * largeur, b + .155 * largeur);
      return s;
    }
    anticipe = pulse(.03, .307, .36, .549) + .57 * pulse(1.405, 1.66, 1.72, 1.96);
    ricane = pulse(.166, .495, 2.273, 2.77);
    machoire = .90 * pousser(-.014, 1.064);
    hausse = pousser(.004, .934);
    retard = pousser(.094, 1.11);
    menton = pousser(.053, 1.14);
    repli = at(0, 0, .33, -.27, .655, .24, 1.21, .893, 1.447, .88, 1.769, -.17, 2.08, .43, 2.32, .68, 2.782, -.16, 3.2, 0);
    regain = pulse(1.467, 1.674, 1.732, 1.931);
    clin = pulse(.287, .488, 2.366, 2.69);
    veille = pulse(.335, .543, 2.313, 2.675);
    ecart = .177 + .116 * regain + .043 * pulse(.819, .915, .954, 1.102) - .042 * menton + .031 * sin(11 * t + .43);
    rictus += .458 * pulse(.12, .438, 2.53, 3.095);
    doute = .476 * pulse(.01, .26, .38, .674) + .563 * regain + .497 * pulse(2.396, 2.62, 2.816, 3.107);
    pli = cl(.85 + .15 * ricane - .21 * anticipe + .094 * pulse(2.45, 2.776, 2.847, 3.12));
    regard += at(0, 0, .342, -.156, .681, -.074, 1.456, -.13, 1.597, .146, 1.725, .11, 1.875, -.082, 2.31, -.02, 2.575, .045, 2.831, -.102, 3.2, 0);
    basOeil = .18 - .093 * ricane - .082 * regain;
    ruse = .793 * pulse(.101, .501, 2.518, 3.097);
    brasX += -5.8 * ricane - 3.35 * hausse + 3.66 * anticipe;
    brasY += -14.4 * ricane - 3.1 * menton + 5.73 * retard - 3.7 * anticipe;
    tourne += -6.7 * ricane + 4.8 * hausse;
    secoue = .94 * menton;
  }
  const flair = (k, prof = 1) => prof * (gate(t, k - .14, k, k + .012, k + .179) - .31 * gate(t, k + .065, k + .182, k + .207, k + .359));
  const fronce = i ? flair(.331, .64) + flair(.602, .8) + flair(2.657, .61) : l ? flair(.489, .75) + flair(2.014, .66) + flair(4.108, .88) : d ? flair(.389, .57) + flair(2.682, .81) + flair(2.978, .67) : m ? flair(.318, .63) + flair(1.484, .77) + flair(2.736, .92) + flair(4.721, .57) : p ? flair(.274, 1.09) + flair(1.692, .931) + flair(2.745, .724) : flair(.312, .83) + flair(1.857, .9);
  const rebond = .33 * sin(2 * a) + .24 * sin(3 * a) + ricane * (.749 * retard - .57 * hausse) + .24 * saute - .68 * pan;
  const lever = .46 * hausse + .35 * ricane;
  const plie = 3 + 3 * resp + 1.5 * bal + 2.3 * saute + 3.1 * pan - 3.1 * anticipe + 5.9 * menton + 3 * ricane;
  const centre = 3.6 * bal - 3.61 * cible + 3 * ricane;
  const haut = 4.5 * repli + 3.2 * resp + 2.7 * bal + plie - 3 * cible + 3 * saute - 6 * anticipe - 13.2 * hausse + 6.45 * retard + 3 * ricane;
  const dehanche = -2 + 4.5 * bal + .9 * resp - 8.8 * cible + 3.1 * pan - 3 * prise - 5 * paumeVide - 5.3 * ricane + 3 * hausse;
  const roulis = D * (-3.82 * repli - 2.2 * bal - .62 * resp + 4.4 * cible - (m ? 5.8 : 4) * ricane + 2.4 * hausse);
  const nez = secoue * 4 + 1.8 * resp + 1.2 * bal - 2.2 * ruse + 2.9 * anticipe;
  const cran = D * (-10.37 * repli + 6.78 * regain - 3.9 - 2.2 * bal + 1.9 * resp + 12.27 * cible - 4 * saute - 4.4 * pan + 1.6 * secoue + 4.4 * doute - 5 * ruse - 2.6 * rictus - 3.16 * paumeVide + 1.55 * tenue + 8 * anticipe + (m ? 9 : 5.5) * ricane + 4.25 * hausse - 3.71 * retard);
  const nuque = [-3.8 * repli - 4.8 - 4.2 * bal + 2.5 * resp - 8 * cible - 2 * secoue - 4.7 * rictus - 3 * doute + 6 * ruse - 4 * paumeVide - 5 * ricane + 4.4 * hausse, 4.25 * repli + 2.8 * resp - 7 * lever - 5 * cible + 2 * secoue + 3.1 * pan + 5.5 + 3.7 * ruse - 1.6 * guet + 2.6 * rictus + 4 * paumeVide - 1.5 * anticipe + 3 * ricane - 1.51 * hausse + 3.32 * retard];
  const laniere = 3.3 * resp + 1.65 * bal - 6 * lever - 2 * secoue - 4.1 * hausse;
  const bagX = 4.3 * inertie(1, .48) + 4 * retard - 3.1 * pan + 3 * ricane;
  const bagY = 3 * inertie(2, .6) - 2.2 * saute + 4.3 * pan + 6.8 * hausse - 10.9 * retard + 2.9 * menton;
  const bagR = D * (1.9 * inertie(1, .2) + .95 * inertie(2, .73) + 3.6 * retard - 1.32 * hausse + 2 * saute - 1.42 * pan);
  const tint = 6 * inertie(1, .78) + 4.2 * inertie(2, .38) - 8 * pan - 5 * saute + 12.6 * retard - 10.1 * hausse;
  const ballotte = 2.4 * inertie(2, 1.26) + 1.4 * inertie(1, .3) - 2 * pan - 2.8 * saute + 6.39 * retard - 6.73 * hausse;
  const eclat = i ? 2.656 : l ? 2.002 : d ? 2.933 : m ? 4.52 : p ? 2.708 : 1.602;
  const sourire = -5.4 + .42 * resp - .97 * ruse + 2.9 * rictus + .99 * guet;
  const mainX = -2 + brasX + .33 * dehanche + 2.5 * bal + 1.2 * (1 - montrer);
  const mainY = brasY + .52 * haut + 2.75 * bal + 3.3 * resp + 2.51 * secoue + 32 * (1 - montrer);
  tourne += 3.7 * resp - 3.12 * bal - 11 * (1 - montrer) + 5 * prise;
  return {
    t,
    a,
    phase,
    dur,
    clin,
    veille,
    ecart,
    fronce,
    rebond,
    tenue,
    gant,
    prise,
    paumeVide,
    fouette,
    plieIndex,
    plie,
    centre,
    haut,
    dehanche,
    roulis,
    nez,
    cran,
    nuque,
    laniere,
    bagX,
    bagY,
    bagR,
    tint,
    ballotte,
    lever,
    charge,
    sourire,
    pli,
    loin: .905 * pli,
    doute,
    regard,
    basOeil,
    guet,
    rictus,
    ruse,
    cache,
    rentre,
    poche,
    tate,
    oeil,
    resp,
    bal,
    cible,
    serre,
    doigts,
    doigt,
    mainX,
    mainY,
    tourne: tourne * D,
    appel,
    pan,
    saute,
    souffle,
    secoue,
    eclat,
    machoire,
    ricane,
    fermeture,
    cale,
    pouce,
    tir,
    fin
  };
}
// Les chevilles restent sur la ligne de sol. Les genoux se déplacent
// en opposition quand il abaisse le bassin ou bascule sa besace.
function squelette(o) {
  const {
    t,
    roulis,
    plie,
    centre,
    dehanche,
    haut,
    nuque,
    cran,
    sourire,
    nez,
    bagX,
    bagY,
    bagR,
    ballotte,
    mainX,
    mainY,
    tourne,
    doigts,
    doigt,
    serre
  } = o;
  const z = o.bagage;
  const tronc = (x, y) => {
    const ep = z ? ramp(x, 218, 292) * ramp(y, 298, 210) : 0;
    return rot([247 + dehanche, 221 + haut], x - 247 + ep * (z?.souleve || 0) * .20, y - 221 + ep * (z?.souleve || 0), roulis);
  };
  const ceinture = (x, y) => rot([247 + centre, 317 + plie], x - 247, y - 317, .38 * roulis);
  const habit = (x, y) => {
    let pt = blend(tronc(x, y), ceinture(x, y), ramp(y, 229, 328));
    let r = ramp(y, 328, 408);
    pt[0] += (o.tint * .52 + 5 * o.charge + 3 * o.resp) * r;
    pt[1] += r * (ballotte * .46 - 3 * o.charge);
    return pt;
  };
  const H = add(tronc(210, 205), ...nuque),
    incl = cran + roulis * .46;
  const crane = (x, y) => rot(H, x - 210, y - 205, incl);
  function tete(x, y) {
    const mach = ramp(y, 216, 268) * ramp(x, 223, 174);
    const cote = ramp(x, 161, 205) * ramp(y, 202, 234) * ramp(y, 267, 234) * ramp(x, 226, 203);
    const crochu = o.rictus * 7.7 + 2.3 - .77 * o.guet;
    const babine = mach * (1 - .89 * ramp(x, 169, 221));
    let pt = crane(x - .32 * mach * sourire + .58 * crochu * cote, y + babine * sourire - cote * crochu - 2.5 * cote * o.rictus * ramp(x, 176, 207));
    // Charnière de la mandibule. Les dents inférieures suivent le menton.
    if (o.ricane > 0) {
      const fente = 253 - .64 * (x - 160) - .0047 * (x - 170) ** 2;
      const bas = ramp(y - fente, -2.8, 4.4) * ramp(x, 129, 153) * ramp(x, 213, 193);
      const phi = -.232 * o.machoire - .031 * o.ricane;
      const q = rot([201, 232], x - 201, y - 232, phi);
      const d = rot([0, 0], q[0] - x, q[1] - y, incl);
      pt[0] += d[0] * bas;
      pt[1] += d[1] * bas;
    }
    const racine = ramp(x, 201, 245) * ramp(y, 151, 229);
    return blend(pt, tronc(x, y), .51 * racine);
  }
  function trompe(x, y) {
    const effort = o.fronce || 0,
      retour = o.rebond || 0;
    const axe = (157 - x) * .752 + (y - 219) * .659;
    const k = ramp(axe, 6, 63),
      bout = ramp(axe, 40, 60);
    const courbe = sin(PI * k),
      tilt = (.112 * effort - .053 * retour) * bout;
    const u = x - 109,
      v = y - 258;
    const anneau = ramp(axe, 35, 57);
    const elargir = anneau * (.071 * effort + .019 * o.machoire);
    const plis = courbe * (nez * .25 - 1.6 * effort - 1.2 * retour);
    const dx = k * (1.2 * o.resp - 2.7 * o.secoue + 1.93 * effort - 1.3 * retour);
    const dy = k * (-nez - 4.43 * effort + 4.05 * retour);
    const ox = u * (1 + elargir),
      oy = v * (1 - .036 * effort * bout);
    return crane(109 + ox * cos(tilt) - oy * sin(tilt) + plis + dx, 258 + oy * cos(tilt) + ox * sin(tilt) + .54 * plis + dy);
  }
  const W = [78 + mainX, 269 + mainY];
  function paume(x, y) {
    let u = x,
      v = y;
    if (y <= 249 && x > 30) {
      const mixte = ramp(251 - y, 3, 21) * ramp(x, 29, 39);
      const d = rot([59, 244], x - 59, y - 244, (doigt - 4 * serre) * D);
      u = mix(x, d[0], mixte);
      v = mix(y, d[1], mixte);
    }
    if (x < 52) {
      // La paume se creuse et les phalanges s'arrondissent sans s'étirer.
      const k = cl(.72 * doigts + .52 * serre) * 1.69 + min(0, doigts) * .62;
      if (abs(k) > .0001) {
        let arc = (52 - x) * k / 52,
          rayon = 52 / k;
        const f = 1 - ramp(x, 30, 39) * ramp(y, 247, 233),
          z = y - 254;
        u += f * (52 - (rayon + z) * sin(arc) - x);
        v += f * ((rayon + z) * cos(arc) - rayon - z);
      }
    }
    return rot(W, (u - 78) * (1 + .066 * o.appel), v - 269, tourne);
  }
  const P = tronc(154, 253),
    avant = add(W, 0, 0);
  const elbow = blend(add(blend(P, avant, .5), 7 + 4 * o.saute + 3 * o.pan, 39 + 3 * o.bal - 4 * o.saute - 4 * o.appel), [211, 377 + 3 * o.resp], o.rentre);
  const hum = os([154, 253], [122, 300], P, elbow),
    radius = os([122, 300], [78, 269], elbow, avant);
  function brasLibre(x, y) {
    if (x <= 63) return paume(x, y);
    let at = blend(radius(x, y), hum(x, y), ramp(x - .24 * (y - 298), 112, 131));
    return blend(paume(x, y), at, ramp(x + .24 * (y - 271), 64, 92));
  }
  const rac = tronc(290, 200),
    G = add(tronc(254, 260), -6 * o.lever + 1.5 * o.resp, o.laniere);
  // L'épaule mène l'impulsion, le coude sort, la paume coupe la trajectoire.
  // Bras droit dans la vue, du côté de la sangle. Le raccourci de l'avant-bras
  // varie avec la profondeur du coude. La main conserve ses proportions.
  const enVente = o.phase === 'vente',
    k = enVente ? o.levier : 0;
  const repos = add(tronc(341, 254), 4 * o.resp + 7 * o.lever + 2 * o.charge, 4 * o.resp + o.laniere * .74);
  const a0 = roulis + .072 * o.resp - .21 * o.lever - .23 * o.cache - 1.03 * o.poche;
  const depart = rot(G, 27, 5, a0);
  let joint = repos,
    W2 = depart,
    incl2 = a0;
  if (k > 0) {
    const f = (...keys) => curve(t, keys);
    const poignetX = f(1.002, 281, 1.065, 301, 1.103, 298, 1.15, 261, 1.2, 225, 1.2333333, 214, 1.27, 208, 1.365, 248, 1.51, 286, 1.662, 307, 1.797, 295, 2.053, 301, 2.315, 309, 2.567, 304, 2.734, 334, 2.855, 363, 2.945, 353, 3.187, 281, 3.27, 281);
    const poignetY = f(1.002, 266, 1.075, 270, 1.114, 237, 1.164, 171, 1.209, 125, 1.2333333, 116, 1.274, 111, 1.382, 132, 1.52, 180, 1.646, 207, 1.832, 142, 2.061, 161, 2.294, 149, 2.52, 165, 2.809, 322, 2.88, 331, 3.067, 277, 3.237, 264);
    const coudeX = f(1.002, 340, 1.07, 357, 1.12, 339, 1.179, 307, 1.2333333, 280, 1.276, 274, 1.402, 318, 1.537, 341, 1.704, 360, 1.89, 351, 2.152, 363, 2.338, 356, 2.54, 363, 2.775, 370, 2.916, 369, 3.087, 346, 3.261, 341);
    const coudeY = f(1.002, 248, 1.077, 216, 1.141, 165, 1.213, 139, 1.265, 130, 1.389, 159, 1.596, 222, 1.86, 180, 2.061, 198, 2.356, 185, 2.544, 202, 2.829, 266, 2.998, 243, 3.22, 254);
    const fx = o.epaule,
      fy = o.retard;
    W2 = blend(depart, [poignetX + 3.1 * fx - 2.7 * fy, poignetY - 14 * fx + 8.4 * fy], k);
    joint = blend(repos, [coudeX + 4.5 * fx, coudeY - 11 * fx + 4 * fy], k);
    incl2 = mix(a0, D * f(.98, 0, 1.083, -13, 1.181, 8, 1.2333333, 13, 1.279, 2, 1.395, 13, 1.616, 26, 1.815, 47, 2.16, 42, 2.59, 39, 2.804, -29, 2.937, -14, 3.22, 0), k) + .108 * o.epaule;
  }
  // La pièce est à la ceinture. La même main s'ouvre pour chercher le cuir.
  if (z && t > 2.495) {
    const f = (...v) => curve(t, v),
      h = gate(t, 2.495, 2.648, 3.647, 4.032);
    const main2 = [f(2.496, 302, 2.567, 321, 2.648, 360, 2.689, 361, 2.762, 346, 2.817, 336, 2.943, 339, 3.023, 328, 3.11, 329, 3.237, 259, 3.31, 231, 3.455, 230, 3.656, 281, 3.779, 261, 4.023, 276), f(2.496, 163, 2.566, 231, 2.662, 326, 2.706, 329, 2.803, 283, 2.859, 293, 2.952, 312, 3.031, 299, 3.103, 310, 3.226, 240, 3.297, 202, 3.421, 211, 3.647, 284, 3.773, 247, 4.023, 265)];
    const guide = [f(2.496, 358, 2.567, 371, 2.68, 367, 2.837, 388, 2.946, 388, 3.11, 381, 3.226, 329, 3.305, 298, 3.459, 300, 3.662, 345, 3.772, 324, 4.023, 340), f(2.49, 205, 2.62, 255, 2.676, 266, 2.806, 239, 2.954, 273, 3.105, 272, 3.238, 225, 3.295, 176, 3.43, 190, 3.657, 262, 3.773, 234, 4.023, 253)];
    const angle = D * f(2.496, 39, 2.635, -34, 2.687, -28, 2.804, 1, 2.938, -12, 3.109, -7, 3.269, 15, 3.457, 10, 3.689, -6, 3.855, 4, 4.014, 0);
    W2 = blend(W2, main2, h);
    joint = blend(joint, guide, h);
    incl2 = mix(incl2, angle, h);
  }
  if (o.clef) {
    const {
      p,
      angle,
      e,
      coude,
      sort,
      projection
    } = o.clef;
    const guide = rot(p, e * 73, -35 * e, angle);
    joint = blend(joint, blend(coude, guide, projection), sort);
    W2 = blend(W2, rot(p, e * 51, e * 10, angle), sort);
    incl2 = mix(incl2, angle, sort);
  }
  const poing = k ? rot(W2, -27, -5, incl2) : G;
  const bicep = os([290, 200], [341, 254], rac, joint),
    coudeD = os([341, 254], [254, 260], joint, poing);
  const main = (x, y) => rot(poing, (x - 254) * (1 - .05 * o.lever + .1 * o.cache), (y - 260) * (1 - .055 * o.lever + .08 * o.cache + .07 * o.tate), incl2);
  const manchette = os([343, 254], [281, 265], joint, W2);
  function bras(x, y) {
    const repos = blend(coudeD(x, y), main(x, y), ramp(x, 298, 272));
    if (k <= 0) return repos;
    const poingFixe = rot(W2, x - 281, y - 265, incl2);
    return blend(repos, blend(poingFixe, manchette(x, y), ramp(x, 278, 306)), k);
  }
  function jambe(a, b, c, flip) {
    const U = ceinture(...a),
      d = add(b, centre * .32 + plie * flip * .53, plie * .57 + o.charge * 3);
    const tib = os(b, c, d, c),
      fem = os(a, b, U, d);
    return (x, y) => blend(blend(fem(x, y), tib(x, y), ramp(y, b[1] - 17, b[1] + 13)), [x, y], ramp(y, c[1] - 7, c[1] + 14));
  }
  const g = jambe([197, 340], [168, 367], [189, 426], -1),
    d = jambe([295, 349], [301, 390], [347, 415], .66);
  // Le sac a son propre centre de gravité. La main l'entraîne par la sangle.
  const poids = z?.poids || 0,
    glisse = z?.glisse || 0;
  const B = add(tronc(300, 162), bagX, bagY);
  const b = mix(roulis + bagR, z ? z.angle : 0, poids);
  const B0 = rot(B, 60, 52, roulis + bagR);
  const centreSac = z ? blend(B0, [z.x, z.y], poids) : B0;
  const charge = (x, y) => rot(centreSac, x - 360, y - 214, b);
  const sac = (x, y) => {
    let pt = charge(x, y);
    let w = ramp(y, 169, 347);
    pt[0] += w * (o.tint * .36 + 2.6 * o.resp);
    pt[1] += w * (2 * o.bal - .35 * ballotte);
    return pt;
  };
  const A = charge(302, 122),
    B2 = blend(habit(304, 291), sac(340, 261), glisse);
  const C0 = tronc(242, 253);
  const Csl = z ? add(charge(267, 220), -9 + 5 * sin(t * 9), 2.6 * cos(10 * t)) : C0;
  const lache = z ? gate(t, 1.025, 1.574, 3.281, 3.67) : 0;
  const geste = z ? gate(t, 2.754, 2.852, 3.715, 4.117) : 0;
  const contactCuir = rot(W2, -29, -6, incl2);
  const C = blend(blend(C0, Csl, lache), contactCuir, geste);
  const XX = cl(1 - len(A, C) / 147),
    YY = cl(1 - len(C, B2) / 126);
  const libre = glisse * (1 - geste * .87);
  const ploi = z ? cl(geste * gate(t, 2.88, 3.158, 3.39, 3.531)) : 0;
  const haut1 = add(A, -35 - 24 * XX + 18 * ploi, 10 + 7 * libre - 17 * XX);
  const haut2 = add(C, -23 * XX - 7 + 10 * libre + 39 * ploi, -56 + 17 * libre + 29 * ploi);
  const bas1 = add(C, 6 + 25 * ploi, 31 + 30 * YY - 15 * ploi);
  const bas2 = add(B2, -42 + 9 * ploi, 21 + 47 * YY - 26 * ploi);
  function ruban(q) {
    const a = q < 146 ? A : C,
      v = q < 146 ? C : B2,
      m = q < 146 ? haut1 : bas1,
      n = q < 146 ? haut2 : bas2;
    const d = q < 146 ? q / 146 : (q - 146) / 134,
      h = 1 - d;
    return [0, 1].map(i => a[i] * h * h * h + 3 * m[i] * h * h * d + 3 * n[i] * h * d * d + v[i] * d * d * d);
  }
  const rangees = new Map();
  function attache(x, y) {
    if (!rangees.has(y)) {
      const p = ruban(y),
        a = ruban(y - 3.1),
        f = ruban(y + 3.1);
      const n = ang(a, f),
        largeur = .93 + .078 * cos(.026 * y) - .061 * glisse;
      rangees.set(y, [p, largeur * sin(n), -largeur * cos(n)]);
    }
    const [q, u, v] = rangees.get(y);
    return [q[0] + u * (x - 14), q[1] + v * (x - 14), .89 + .065 * cos(.022 * y) + .19 * glisse];
  }
  return {
    sac,
    charge,
    b,
    C,
    A,
    B2,
    glisse,
    centreSac,
    contactCuir,
    tronc,
    habit,
    ceinture,
    tete,
    trompe,
    crane,
    incl,
    g,
    d,
    bras,
    brasLibre,
    paume,
    attache,
    W,
    main,
    poing,
    bicep,
    joint,
    manchette,
    W2,
    incl2
  };
}
function animer(draw, o) {
  const r = squelette(o),
    {
      sac,
      charge,
      tronc,
      habit,
      ceinture,
      tete,
      trompe,
      g,
      d,
      bras,
      brasLibre,
      attache
    } = r;
  const {
    tint,
    ballotte: k,
    roulis,
    bal,
    resp,
    lever
  } = o;
  function mobile(n, point, px, py, a, dx = 0, dy = 0) {
    const origin = add(point(px, py), dx, dy);
    draw(n, (x, y) => rot(origin, x - px, y - py, a));
  }
  draw.start();
  draw('sol', (x, y) => [x, y]);
  const z = o.bagage;
  if (z && z.glisse > .002) draw('ombreV', (x, y) => [416 + (x - 110) * (.48 + .56 * z.glisse), 461 + (y - 28) * z.glisse]);
  draw('sac', sac);
  draw('fond', charge);
  let b = r.b,
    relache = z ? z.poids : 0,
    ps = z ? z.balancier : 0;
  mobile('epee', charge, 394, 80, b - D * .44 * tint, 0, .37 * k);
  mobile('os', charge, 416, 93, b + D * (.68 * tint + .5 * k), 0, .76 * k);
  mobile('toile', charge, 274, 87, b - D * (.32 * tint + .72 * k), 0, .52 * k);
  mobile('bouclier', charge, 352, 67, b + D * (.61 * tint + 3 * lever), 0, .32 * k);
  mobile('flacon', charge, 262, 109, b - D * (.58 * tint + 1.15 * k), 0, .51 * k);
  mobile('rouleau', charge, 344, 116, b - D * .35 * tint, 0, .39 * k);
  mobile('elixir', charge, 309, 122, b + D * (.37 * tint + .5 * k), 0, .86 * k);
  draw('col', charge);
  mobile('bourseHaute', charge, 402, 129, b * (.6 + .4 * relache) + D * (.72 * tint + .46 * k));
  mobile('gourde', charge, 375, 161, (.33 + .67 * relache) * b + D * (.66 * tint + 1.24 * k));
  mobile('canif', charge, 323, 152, (.62 + .38 * relache) * b + D * (.8 * tint - .66 * k));
  mobile('grelot', sac, 385, 324, mix(.38 * b + D * (1.45 * tint + 2 * k + 3 * bal), ps, relache));
  mobile('crochet', sac, 407, 310, mix(.44 * b + D * (.86 * tint + .82 * k + 3 * resp), ps * .94 + D * 5, relache));
  draw('doublure', habit);
  draw('gauche', g);
  draw('droite', d);
  draw(o.gant > 0 ? 'brasCourt' : 'brasLibre', brasLibre);
  draw('dosV', habit);
  draw('tunique', habit);
  draw('ourlet', habit);
  mobile('bourse', ceinture, 337, 307, roulis * .67 + D * (.68 * tint + .5 * k - 5 * o.tate), 4 * o.tate, .2 * k + 4 * o.tate);
  mobile('medaille', ceinture, 287, 316, roulis + D * (1.4 * tint + .7 * k + 3 * resp));
  draw('echarpe', (x, y) => {
    let f = ramp(y, 218, 302),
      p = blend(tete(x, y), habit(x, y), .35 + .47 * f);
    p[0] += f * (.57 * tint + 1.3 * k);
    return p;
  });
  draw('manche', (x, y) => blend(tronc(x, y), r.bicep(x, y), ramp(y, 175, 218) * .37));
  draw('courroieV', attache);
  draw('hum', r.bicep);
  if (!o.clef) {
    if (o.reprendre) draw('poignetV', r.manchette);else draw('bras', bras);
  } else if (o.clef.sort < .9999) draw('bras', bras);else if (o.clef.projection < .9999) draw('poignetV', r.manchette);
  draw('capuche', tete);
  draw('nez', trompe);
  draw.end();
  return r;
}
// Les positions XYZ des phalanges sont exprimées dans le repère du poignet.
// Les colonnes de la table décrivent l'ouverture, l'équilibre, la prise et la révélation.
const gestesMain = [[
// index
[[32, 251, -9], [20, 246, -10], [11, 243, -10], [5, 240, -9]], [[37, 248, -9], [32, 231, -10], [32, 218, -9], [32, 207, -8]], [[33, 245, 0], [29, 229, -1], [38, 220, 4], [50, 229, 7]], [[31, 244, -8], [21, 230, -5], [11, 220, 0], [4, 216, 2]], [8.5, 7.2, 6.65, 5.15]], [[[32, 259, 4], [19, 254, 5], [10, 250, 5], [6, 246, 6]], [[34, 260, 6], [24, 249, 8], [30, 237, 14], [42, 239, 15]], [[31, 256, 11], [23, 242, 14], [33, 231, 15], [46, 238, 19]], [[28, 260, 3], [12, 253, 5], [-1, 244, 6], [-8, 239, 7]], [8.7, 7.9, 7.1, 5.85]], [[[41, 270, 15], [28, 267, 16], [19, 261, 17], [14, 255, 17]], [[40, 270, 17], [27, 263, 18], [30, 251, 21], [41, 250, 22]], [[39, 269, 22], [25, 259, 23], [32, 247, 26], [46, 250, 27]], [[35, 275, 14], [21, 274, 17], [11, 272, 18], [3, 269, 18]], [8.7, 7.75, 7., 5.3]], [
// pouce opposable
[[66, 249, -6], [57, 234, -5], [47, 226, -4], [44, 216, -2]], [[68, 250, 0], [59, 235, 6], [49, 228, 11], [44, 236, 16]], [[65, 250, 5], [64, 235.25, 12], [56, 233, 22], [45, 244.5, 27]], [[62, 242, 0], [64, 226, 6], [59, 214, 11], [55, 207, 14]], [12, 9.3, 7.4, 5.5]]];
function articuler(o) {
  const {
    tenue,
    paumeVide,
    prise
  } = o;
  const rotules = gestesMain.map(([libre, dresse, serre, vide, ep], i) => {
    const retard = [.00, .024, .044, .069][i];
    const ferme = o.fermeture(retard);
    const montre = paumeVide;
    const pointe = tenue;
    const pts = libre.map((p, j) => {
      const w = p.map((v, k) => mix(mix(mix(v, dresse[j][k], pointe), vide[j][k], montre), serre[j][k], ferme));
      if (i === 3 && o.cale > 0) {
        const replie = [[66, 249, -6], [60, 239, -4], [52, 242, -3], [41, 246, -1]][j],
          tendu = [[66, 249, -6], [56, 235, -5], [47, 223, -4], [39, 213, -2]][j];
        for (let k = 0; k < 3; k++) w[k] = mix(w[k], mix(replie[k], tendu[k], o.pouce), o.cale);
      }
      if (i === 0) {
        w[0] += o.fouette * j / 3;
        w[1] += o.plieIndex * j * j / 9;
      }
      // La pointe des doigts décrit un arc au-dessus de la paume.
      if (j) {
        w[1] -= sin(PI * ferme) * (j * j / 9) * (i === 3 ? 2 : 14);
        w[2] += sin(PI * ferme) * (j * j / 9) * (i === 3 ? 6 : 9);
        if (i > 0 && i !== 3) w[1] -= sin(PI * pointe) * j * 2.7;
      }
      w.push(ep[j] * (1 + (i === 3 && j === 3 ? .28 * ferme : 0) + .075 * montre + .047 * ferme));
      return w;
    });
    return pts;
  });
  return rotules;
}
function coordMain(r, o, x, y) {
  const taille = 1 + .088 * o.paumeVide + .034 * o.tenue;
  return rot(r.W, (x - 78) * taille, (y - 269) * taille, o.tourne);
}
function bout(r, o) {
  const p = articuler(o)[0][3];
  return coordMain(r, o, p[0], p[1] - p[3] - .08);
}
// Microrelief de la main sur un petit tampon à profondeur. Les doigts devant la
// pièce la recouvrent en suivant les mêmes articulations que la paume.
function fabriqueMain(image) {
  const K = 1,
    L = -22,
    H = 184,
    W = 120,
    Y = 114;
  const cv = make(W, Y),
    g = cv.getContext('2d'),
    im = g.createImageData(W, Y),
    face = make(W, Y),
    f = face.getContext('2d'),
    av = f.createImageData(W, Y);
  const N = W * Y;
  const z = new Float32Array(N),
    ids = new Int8Array(N),
    rain = new Float32Array(N),
    zone = new Float32Array(N);
  const orig = make(94, 90),
    src = orig.getContext('2d');
  src.drawImage(image, 0, 208, 94, 90, 0, 0, 94, 90);
  src.globalCompositeOperation = "destination-in";
  src.fillStyle = '#fff';
  src.fill(new Path2D('M0 17L25 17L37 30L48 31L36 14L41 1L48 1L60 15L86 21L87 77L60 78L0 72Z'));
  const ecorce = make(48, 22),
    pec = ecorce.getContext('2d');
  pec.drawImage(image, 298, 254, 39, 13, 0, 0, 48, 22);
  const pix = pec.getImageData(0, 0, 48, 22).data;
  function osDebout(A, B, id, j, cannelure = 1) {
    const [a, b, e, R] = A,
      [u, v, t, S] = B,
      U = u - a,
      V = v - b,
      T = t - e,
      d2 = U * U + V * V,
      len = sqrt(d2),
      d = max(.0001, d2);
    const x0 = max(0, floor((min(a - R, u - S) - L) * K) - 2),
      x1 = min(W, ceil((max(a + R, u + S) - L) * K) + 2);
    const y0 = max(0, floor((min(b - R, v - S) - H) * K) - 2),
      y1 = min(Y, ceil((max(b + R, v + S) - H) * K) + 2);
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
      const dx = L + (x + .5) / K - a,
        dy = H + (y + .5) / K - b,
        pr = (U * dx + V * dy) / d,
        h = cl(pr);
      const r = mix(R, S, h),
        rx = dx - h * U,
        ry = dy - h * V;
      const p = r * r - rx * rx - ry * ry;
      if (p <= 0) continue;
      const l = pr * len,
        across = (U * dy - V * dx) / max(len, .01);
      const pli = cannelure * (.67 * ramp(abs(l - len + 1.6 - across * .21 + .047 * across ** 2), 1.6, 0) + .48 * ramp(abs(l - 1.6 - across * .15), 1.18, 0));
      const bZ = e + h * T + sqrt(p) - .42 * pli;
      const k = x + y * W;
      if (z[k] >= bZ) continue;
      ids[k] = id;
      z[k] = bZ;
      rain[k] = pli;
      zone[k] = j + cl(pr);
    }
  }
  function couche(c, o, r, avant = false) {
    const {
      gant,
      prise,
      paumeVide
    } = o;
    if (!gant) return;
    c.save();
    c.translate(...r.W);
    c.rotate(o.tourne);
    c.translate(-78, -269);
    if (!avant && gant < 1) {
      c.globalAlpha = 1 - gant;
      c.drawImage(orig, 0, 208);
    }
    const a = 1 + .088 * o.paumeVide + .034 * o.tenue;
    c.translate(78, 269);
    c.scale(a, a);
    c.translate(-78, -269);
    c.globalAlpha = gant;
    if (!avant) {
      const poigne = o.seconde ? rabattre(o) : articuler(o);
      z.fill(-120);
      ids.fill(-1);
      im.data.fill(0);
      av.data.fill(0);
      // Talon de la main, éminence du pouce et paume tournée vers le public.
      osDebout([78, 269, -7, 11.8], [55, 262, -6, 18.3 + 2 * paumeVide], 0, 0, 0);
      osDebout([60, 258, -5, 18.5 + 3 * paumeVide], [38, 258, -5, 15.2 + 6 * paumeVide], 0, 0, 0);
      osDebout([65, 261, 0, 13], [60, 246, 1, 11.5], 0, 0, 0);
      osDebout([62, 270, 2, 10.6], [42, 269, 4, 11.9], 0, 0, 0);
      for (let i = 0; i < 4; i++) {
        const points = poigne[i];
        for (let j = 0; j < 3; j++) osDebout(points[j], points[j + 1], i + 1, j, j === 2 ? .52 : 1);
      }
      const rgb = im.data,
        front = av.data;
      const dir = o.tourne,
        lx = -.34 * cos(dir) - .75 * sin(dir),
        ly = .34 * sin(dir) - .75 * cos(dir);
      for (let y = 2; y < Y - 2; y++) for (let x = 2; x < W - 2; x++) {
        const k = x + y * W,
          s = z[k],
          id = ids[k];
        if (s < -100) continue;
        const a = L + (x + .5) / K,
          b = H + (y + .5) / K,
          i = k * 4;
        const m = z[k - 1],
          n = z[k + 1],
          p = z[k - W],
          q = z[k + W];
        const limite = min(m, n, p, q);
        const dx = K * (max(s - 2, min(s + 1, m)) - max(s - 2, min(s + 1, n))) * .5;
        const dy = K * (max(s - 2, min(s + 1, p)) - max(s - 2, min(s + 1, q))) * .5;
        const lumiere = cl((.6 + dx * lx + dy * ly) / sqrt(1 + dx * dx + dy * dy));
        const contour = 1 - .79 * ramp(s - limite, .7, 3.8);
        const ombre = 1 - .65 * ramp(max(z[k - W - 1], z[k - W * 2], z[k - 2]) - s, .6, 6);
        const grain = hash(floor(a * .93), floor(b * .93));
        const xtex = (floor(a * .85) + 54) % 48,
          ytex = (floor(b) + 12) % 22;
        const mat = (pix[4 * (xtex + 48 * ytex) + 1] - 80) / 155;
        const life = abs(a - 51 + .041 * (b - 251) ** 2);
        const petit = abs(b - 255 - .18 * (a - 35) - .007 * (a - 38) ** 2);
        const crease = id === 0 ? paumeVide * (.45 * ramp(life, 1.98, 0) + .32 * ramp(petit, 1.85, .1) * ramp(a, 56, 48)) : 0;
        const tache = hash(floor(a * .52), floor(b * .52));
        const ecaille = hash(floor(a * .35 + .034 * b), floor(b * .45 + .09 * a));
        const pli = 1 - .23 * ramp(tache, .77, 1) - .62 * ramp(ecaille, .881, .994);
        const rehaut = grain > .89 && lumiere > .77 && tache < .49 ? .36 : 0;
        const spec = lumiere ** 6 * (.11 + .72 * grain);
        let val = cl(.1 + .74 * lumiere - .5 * rain[k] + .275 * mat + .278 * (grain - .49) - crease + rehaut);
        val *= contour * ombre * pli * (id === 1 ? .93 : id === 0 ? .83 : 1);
        const encre = (limite < -100 ? .12 : 1) * (1 - .16 * ramp(a, 64, 78));
        rgb[i] = (4 + val * 116 + spec * 87) * encre;
        rgb[i + 1] = (10 + val * 151 + spec * 70) * encre;
        rgb[i + 2] = (1 + 16 * val + spec * 45) * encre;
        rgb[i + 3] = 255 * ramp(a, 84, 72);
        if (id > 0 && s > 4.5 && prise > 0) {
          front[i] = rgb[i];
          front[i + 1] = rgb[i + 1];
          front[i + 2] = rgb[i + 2];
          front[i + 3] = rgb[i + 3] * ramp(prise, .008, .13);
        }
      }
      g.putImageData(im, 0, 0);
      if (prise > 0) f.putImageData(av, 0, 0);
    }
    c.drawImage(avant ? face : cv, L, H, W / K, Y / K);
    c.restore();
  }
  return couche;
}
// Les insectes décollent l'un après l'autre. Leur premier appui suit le creux
// de la main. Après le décollage leur trajectoire est indépendante du bras.
const vols = [[65 / 30, 24, 248, 1.63, -1, [0, 0, .19, -26, .36, -14, .56, -43, .793, -16, 1.1, 47, 1.32, 31, 1.63, -37], [0, 0, .19, -48, .36, -72, .56, -102, .793, -157, 1.1, -185, 1.32, -221, 1.63, -282]], [70 / 30, 49, 237, 1.88, 1, [0, 0, .14, 18, .26, 6, .46, 34, .68, 24, .98, 111, 1.19, 158, 1.47, 138, 1.88, 229], [0, 0, .14, -40, .26, -66, .46, -113, .68, -151, .98, -183, 1.19, -226, 1.47, -240, 1.88, -294]], [76 / 30, 49, 263, 1.94, 1, [0, 0, .147, 36, .305, 50, .48, 22, .696, 42, .95, 6, 1.22, 82, 1.46, 65, 1.94, 121], [0, 0, .147, -27, .305, -59, .48, -80, .696, -99, .95, -135, 1.22, -162, 1.46, -236, 1.94, -299]]];
const origines = [];
function essaim(r, o) {
  const res = [];
  if (o.phase !== 'mouches' || o.t < 1.73) return res;
  for (let id = 0; id < 3; id++) {
    const [depart, x, y, d, sens, X, Y] = vols[id],
      t = o.t - depart;
    if (t >= d) continue;
    if (!origines[id]) {
      const v = pose(depart, 'mouches');
      origines[id] = coordMain(squelette(v), v, x, y);
    }
    const amorce = ramp(t, -.13, .061),
      a = T * (t * (10.7 + id * .43) + id * .29);
    const p = t < 0 ? coordMain(r, o, x, y) : add(origines[id], curve(t, X) + sin(t * 38) * 2.1, curve(t, Y) + sin(t * 33 + id) * 2 * ramp(t, 0, .14));
    const tail = (.731 + .31 * ramp(t, -.062, .193) - .219 * ramp(t, .82, 1.45)) * [1, .965, .889][id];
    const vx = curve(t + .035, X) - curve(t - .035, X);
    const dir = abs(vx) > 1 ? Math.sign(vx) : sens;
    res.push({
      id,
      p,
      tail,
      a,
      amorce,
      dir,
      angle: .11 * sin(23 * t + id) - .32 * amorce,
      alpha: ramp(o.t, 1.73, 1.88) * ramp(t, d, d - .38)
    });
  }
  return res;
}
function mouche(c, f, details) {
  const {
    id,
    p,
    tail,
    a,
    amorce,
    dir,
    angle,
    alpha
  } = f;
  c.save();
  c.translate(...p);
  c.scale(tail * dir, tail);
  c.rotate(angle);
  c.globalAlpha = alpha;
  c.lineCap = 'round';
  const noir = '#0d090c';
  if (amorce < 1) ellipse(c, 0, 6.6, 8.5, 2.4, 'rgba(24,12,4,' + .66 * (1 - amorce) + ')');
  for (let s of [-1, 1]) for (let j = -1; j < 2; j++) {
    const z = j * 4 + s;
    c.beginPath();
    c.moveTo(z * .59, -.34);
    c.lineTo(1.6 * z, 2.3 + s);
    c.lineTo(2.07 * z - 1.6 * amorce, 6.7 + s + 1.12 * amorce * sin(a + j));
    c.lineTo(2.07 * z + 1, 7 + s);
    c.strokeStyle = noir;
    c.lineWidth = 1.2;
    c.stroke();
  }
  ellipse(c, -4.7, 1.23, 6.6, 4.87, noir, -.26);
  ellipse(c, -5.7, .87, 4.79, 3.54, '#214346', -.32);
  ellipse(c, -6.7, -.04, 3.17, 1.62, '#739181', -.32);
  if (details) for (let k = -8; k < 0; k += 2.82) line(c, [k, -2], [k + 1.48, 4.04], '#0e111c', 1.31);
  ellipse(c, .2, .05, 5.87, 5.44, noir);
  ellipse(c, .5, -1.27, 4.44, 3.13, '#264e52');
  ellipse(c, .24, -2.16, 2.81, 1.34, '#88b597');
  ellipse(c, 6.41, -.09, 4.82, 4.45, noir);
  ellipse(c, 8.9, -1.87, 2.62, 2.14, '#902e18');
  ellipse(c, 5.39, -1.1, 3.04, 3.32, '#6f1510');
  ellipse(c, 5.57, -1.95, 2.06, 2.04, '#dc5023');
  ellipse(c, 6.15, -2.85, .94, .9, '#ffecac');
  line(c, [9, 1.4], [11.3, 4], noir, 1.51);
  for (let i = 0; i < 2; i++) {
    c.save();
    c.translate(.14, -2.64);
    const beat = (sin(a + i * .33) + .22 * sin(a * 2)) * .67;
    c.rotate((i ? -.058 : .82) + (.12 + amorce * .716) * beat);
    c.scale(1, .72 + .26 * cos(a));
    c.beginPath();
    c.moveTo(.4, 1);
    c.bezierCurveTo(-3, -8, -14, -13, -16.2, -7.8);
    c.bezierCurveTo(-18.34, -2, -7.31, -.42, .4, 1);
    c.strokeStyle = '#182127';
    c.lineWidth = 1.83;
    c.stroke();
    c.fillStyle = i ? '#d9f9e6de' : '#96c7c8ce';
    c.fill();
    if (details) {
      line(c, [-1, 0], [-13, -7], '#4c7076', .82);
      line(c, [-7, -3.3], [-8, -7], '#7a9a96', .68);
      line(c, [-10, -8.6], [-14, -8.62], '#fffee1', 1.33);
    }
    c.restore();
  }
  c.restore();
}
// Géométrie du jeton. L'avers reste dans le plan de la face,
// la tranche cannelée garde son épaisseur pendant le lancer.
function frapper(image) {
  const cv = make(144, 144),
    c = cv.getContext('2d');
  c.translate(72, 72);
  c.scale(4, 4);
  const g = c.createLinearGradient(-7, -15, 6, 16);
  for (let [s, col] of [[0, '#fff7b2'], [.13, '#d58626'], [.41, '#83501e'], [.73, '#ffd57b'], [.94, '#995020'], [1, '#48260b']]) g.addColorStop(s, col);
  const rond = (r, f) => ellipse(c, 0, 0, r, r, f);
  rond(15, '#2c1203');
  rond(14.1, g);
  rond(12.25, '#4c250c');
  rond(11.45, g);
  c.save();
  c.beginPath();
  c.arc(0, 0, 11.45, 0, T);
  c.clip();
  c.rotate(.74);
  c.scale(1, 2.1);
  c.globalAlpha = .6;
  c.drawImage(image, 23, 180, 30, 30, -15, -15, 30, 30);
  c.restore();
  for (let i = 0; i < 20; i++) {
    let p = rot([0, 0], 10, 0, i * T / 20);
    ellipse(c, ...p, .67, .67, i < 9 ? '#ffcd70' : '#fff3ba');
  }
  const motif = new Path2D('M0 -8 L2.1 -3 L7.8 0 L2.1 2.5 L0 8 L-2.1 2.5 L-7.8 0 L-2.1 -3 Z');
  c.strokeStyle = '#4b2005';
  c.lineWidth = 2;
  c.stroke(motif);
  c.fillStyle = g;
  c.fill(motif);
  c.fillStyle = '#65320e';
  c.fillRect(-1.25, -1.25, 2.5, 2.5);
  c.globalCompositeOperation = "source-atop";
  for (let j = 0; j < 320; j++) {
    const x = hash(j, 8) * 30 - 15,
      y = hash(j, 1) * 30 - 15;
    ellipse(c, x, y, .13 + .38 * hash(j, 3), .19 + .23 * hash(j, 2), j % 3 ? '#3a0c0044' : '#fff5b74c');
  }
  return cv;
}
function reflet(c, p, d, ray = 1) {
  if (d < .003) return;
  c.save();
  c.translate(...p);
  c.scale(ray * d, ray * d);
  c.rotate(d * .24 - .11);
  halo(c, 0, 0, 18, '#ffb937', .32 * d);
  c.fillStyle = '#fff4a8';
  c.beginPath();
  c.moveTo(0, -11);
  c.quadraticCurveTo(1, -1.45, 9, 0);
  c.quadraticCurveTo(1.33, 1.25, 0, 11);
  c.quadraticCurveTo(-1.3, 1.75, -9, 0);
  c.quadraticCurveTo(-1, -1.45, 0, -11);
  c.fill();
  ellipse(c, 0, 0, 2.3, 2.4, '#ffffea');
  c.restore();
}
// Les cinq trajectoires ordinaires et la vente utilisent onze points fixes.
const contacts = new Map();
// La main qui saisit vient par-dessus la pièce. Les trois doigts passent
// devant le métal avec un retard l'un sur l'autre, le pouce le bloque en dessous.
const pince = [[[[54, 250, -6], [43, 234, -5], [27, 225, -3], [17, 225, -2]], [[56, 247, 1], [44, 242, 5], [34, 246, 11], [38, 254, 12]], [9.3, 8.4, 6.6, 5.3]], [[[47, 255, 1], [30, 245, 0], [16, 242, 0], [8, 244, 1]], [[50, 255, 6], [38, 251, 12], [31, 257, 17], [39, 263, 18]], [9.5, 8, 7.3, 5.8]], [[[45, 264, 5], [29, 261, 7], [17, 260, 5], [9, 263, 5]], [[48, 267, 11], [37, 263, 18], [34, 270, 20], [44, 274, 22]], [9.1, 7.9, 6.7, 5.7]], [[[66, 272, -3], [52, 280, -1], [38, 283, 3], [32, 282, 5]], [[66, 273, 5], [56, 269, 13], [47, 262, 24], [41, 253, 26]], [11, 9.1, 7.9, 5.9]]];
function rabattre(o) {
  return pince.map(([etire, plie, R], i) => {
    const g = o.fermeture([0, .023, .042, .058][i]);
    return etire.map((p, j) => {
      const v = blend(p, plie[j], g);
      v[0] -= sin(g * PI) * j * 1.54;
      v[1] -= sin(g * PI) * j * (i === 3 ? -1.5 : 1.04);
      v.push(mix(p[2], plie[j][2], g) + j * 2.7 * sin(g * PI), R[j]);
      return v;
    });
  });
}
function reception(c, o, r, parts, avant = false) {
  const h = {
    seconde: true,
    fermeture: o.priseB,
    gant: 1,
    prise: o.priseB(.024),
    paumeVide: 0,
    tenue: 0,
    tourne: r.incl2
  };
  parts.mainArticulee(c, h, {
    W: r.W2
  }, avant);
}
function relais(o, r) {
  const t = o.t,
    i = t * 60;
  if (t < envol) return {
    ...ancrage(o, r),
    visible: o.prise < .99999
  };
  if (t >= contact - 1e-8) {
    if (i < 95 && o.clef) return {
      p: o.clef.p,
      visible: false
    };
    return {
      p: add(rot(r.W2, -31, -11, r.incl2), -5, 1.25),
      visible: false
    };
  }
  if (!contacts.has('vente')) {
    let a = vente(envol);
    contacts.set('vente', ancrage(a, squelette(a)));
  }
  const A = contacts.get('vente'),
    u = cl((t - envol) / (contact - envol)),
    v = 1 - u;
  // La vitesse latérale tombe à zéro, la distance à la caméra diminue.
  const x = mix(A.p[0], 253, 1 - v * v * (.75 + .25 * v)),
    y = mix(A.p[1], 260, u) - 4 * u * v * (224 + 48 * u + 36 * u ** 4);
  const ferme = ramp(i, 73, 74),
    p = [x + 16 * ferme, y + 4 * ferme],
    z = 4 * u * v;
  const scale = A.scale / (1 - .697 * (.66 * u + .34 * u * u));
  const spin = mix(A.spin, 2 * T + .17, 1.09 * u - .09 * u * u) + 1.285 * ferme;
  return {
    p,
    visible: true,
    th: mix(A.th, -.22, u) + .463 * z,
    spin,
    face: A.face + T * u + .18 * u,
    scale,
    vol: z + .46 * u ** 5,
    u
  };
}
function ancrage(o, r) {
  const {
    t,
    tourne,
    prise
  } = o;
  if (o.phase === 'lancer' && t >= 49 / 30 - 1e-6 && t <= 3.200001) {
    const v = t - 49 / 30,
      osc = sin(v * 14) * .09 + .13 * sin(v * 23) * ramp(v, .52, 1.17);
    const p = bout(r, o);
    return {
      p: add(p, 17.1 * sin(osc), -17.15 * cos(osc)),
      th: -PI * .5 + osc,
      spin: (2.86 * v - .39 * v * v) * T + .18,
      face: PI * .5 + .35 * v,
      vol: 0,
      scale: 1.192,
      roule: true
    };
  }
  const k = prise;
  let p = coordMain(r, o, 43 - 3.1 * k, 240 + 1.25 * k);
  if (o.cale > 0 && t <= o.tir) {
    const q = articuler(o)[3][3];
    const appui = coordMain(r, o, q[0], q[1] - 14.6);
    p = blend(p, appui, o.cale * (.26 + .74 * o.pouce));
  }
  return {
    p,
    th: tourne - .15,
    spin: .73 + .59 * k,
    face: .16,
    vol: 0,
    scale: 1.074
  };
}
function lieu(phase, t) {
  const id = phase + '_' + t;
  if (!contacts.has(id)) {
    const o = pose(t, phase);
    contacts.set(id, ancrage(o, squelette(o)));
  }
  return contacts.get(id);
}
function piece(o, r) {
  if (o.phase === 'vente') return relais(o, r);
  const {
    t,
    phase
  } = o;
  for (let [b, e, h, nt] of tirs[phase] || []) {
    if (t < b || t > e) continue;
    const A = lieu(phase, b),
      B = lieu(phase, e);
    const u = cl((t - b) / (e - b)),
      z = 4 * u * (1 - u),
      p = blend(A.p, B.p, u);
    p[1] -= h * z;
    const th = mix(A.th, B.th, u) + z * ((b > 3 ? -.19 : .54) + .153 * sin(u * T));
    const cycles = T * Math.round((A.spin + PI * nt - B.spin) / T);
    return {
      p,
      th,
      spin: mix(A.spin, B.spin + cycles, u),
      face: mix(A.face, B.face, u) + T * u,
      vol: z,
      u,
      scale: mix(A.scale || 1, B.scale || 1, u) + .125 * z,
      visible: true
    };
  }
  const vide = phase === 'rire' || phase === 'mouches' && t > 1.3 || phase === 'disparition' && t > 1.915;
  return {
    ...ancrage(o, r),
    visible: !vide && o.prise < .99999
  };
}
function jeter(c, jeton, o, flan, details) {
  if (!jeton.visible) return;
  let {
    p,
    th,
    spin,
    face,
    vol,
    u,
    scale,
    roule
  } = jeton;
  const f = abs(cos(spin)),
    h = sin(spin),
    tranche = abs(h) * 4.3;
  c.save();
  c.translate(...p);
  c.rotate(th);
  const facteur = scale || 1 + .1 * vol;
  c.scale(facteur, facteur);
  const metal = c.createLinearGradient(-15, 0, 15, 0);
  for (let [s, col] of [[0, '#361608'], [.21, '#ad6420'], [.45, '#ffed91'], [.59, '#cb842e'], [.82, '#965119'], [1, '#461f0d']]) metal.addColorStop(s, col);
  c.beginPath();
  c.ellipse(0, tranche / 2, 14.55, 14.55 * f, 0, 0, PI);
  c.ellipse(0, -tranche / 2, 14.55, 14.55 * f, 0, PI, T);
  c.closePath();
  c.lineWidth = 1.5;
  c.strokeStyle = '#210d06';
  c.stroke();
  c.fillStyle = metal;
  c.fill();
  if (details && tranche > 1) {
    for (let i = 0; i < 20; i++) {
      const t = PI * i / 19,
        a = 14.44 * cos(t),
        b = 14.44 * sin(t) * f;
      line(c, [a, b - tranche * .5], [a, b + tranche * .48], '#481e0ec4', .94);
    }
  }
  if (f > .027) {
    c.save();
    c.translate(0, -tranche / 2);
    c.scale(1, f);
    c.rotate(face);
    c.drawImage(flan, -18, -18, 36, 36);
    c.globalCompositeOperation = 'lighter';
    const flash = (.24 + .73 * vol) * max(0, sin(spin * 2 + .32)) ** 5;
    ellipse(c, 0, 0, 13.4, 13.4, 'rgba(255,222,102,' + flash * .57 + ')');
    c.restore();
  }
  let brillant = vol ? max(0, cos(spin * 2 + .74)) ** 6 * vol : 0;
  if (roule) brillant = gate(o.t, 1.73, 1.87, 1.89, 2.035) + gate(o.t, 2.943, 3.051, 3.073, 3.191);
  if (details) reflet(c, [8, -11 * f - tranche * .5], brillant, 1.43);
  c.restore();
  if (details && vol > .22) halo(c, ...p, 31, '#ffad38', .18 * vol);
}
// Les deux iris, les reflets et le bord du pli proviennent des pixels du sprite.
// Table des bords supérieur et inférieur en coordonnées de la tête, au repos.
const contours = [{
  u: 127,
  w: 18,
  v: 196,
  h: 24,
  haut: [128, 205, 129, 200.3, 131.7, 198, 134, 197.7, 136.5, 197.9, 138.6, 198.8, 140.8, 201.1, 142, 204, 143.7, 208, 144, 210],
  bas: [128, 205, 129, 211, 130, 213.9, 132, 215.9, 135, 216.9, 137.7, 217, 140, 216.1, 142, 214.5, 143.7, 212, 144, 210]
}, {
  u: 168,
  w: 32,
  v: 181,
  h: 32,
  haut: [169.5, 199, 171.2, 192.3, 173.1, 189.5, 175, 187.4, 178, 185.54, 182, 183.9, 185, 183.58, 189, 184, 192, 185.6, 194, 187.65, 196, 189, 197.25, 191.75],
  bas: [169.5, 199, 171.2, 202.1, 174, 203.5, 178.5, 204, 182, 203.98, 186.5, 203.17, 189.5, 202, 192, 200, 194, 197.6, 196.1, 194.65, 197.25, 191.75]
}];
function regardNatif(image) {
  const fond = make(88, 55),
    c = fond.getContext('2d', {
      willReadFrequently: true
    });
  c.drawImage(image, 120, 168, 88, 55, 0, 0, 88, 55);
  const src = c.getImageData(0, 0, 88, 55).data;
  // Échantillonnage bilinéaire dans la texture d’origine.
  function lire(x, y, n) {
    x -= 120.5;
    y -= 168.5;
    const u = floor(x),
      v = floor(y),
      a = x - u,
      b = y - v;
    const i = (u + 88 * v) * 4 + n;
    return mix(mix(src[i], src[i + 4], a), mix(src[i + 352], src[i + 356], a), b);
  }
  // On étend le fond ambré uniquement sous la pupille pour les regards latéraux.
  function iris(j, x, y) {
    const X = j ? x - 186.1 : x - 138.4,
      Y = j ? y - 196 : y - 208.6;
    const r = j ? sqrt((X - Y * .06) ** 2 + (.98 * Y) ** 2) : sqrt((X + .11 * Y) ** 2 + (.8 * Y) ** 2);
    return ramp(r, j ? 8.8 : 5.95, j ? 6.6 : 4.15);
  }
  const plans = contours.map(({
    u,
    v,
    w,
    h,
    haut,
    bas
  }, j) => {
    const couche = make(2 * w, 2 * h),
      g = couche.getContext('2d'),
      im = g.createImageData(2 * w, 2 * h);
    const cols = [];
    for (let p = 0; p < 2 * w; p++) {
      const x = u + (p + .5) / 2,
        top = curve(x, haut),
        b = curve(x, bas),
        d = b - top;
      if (d < .26) continue;
      const sx = j ? x : 186.5 - (x - 136) * 1.23;
      const sb = curve(sx, contours[1].bas);
      let lift = (j ? .339 : .274) * d * (.79 + .31 * ramp(x, j ? 173 : 130, j ? 192 : 140));
      const echant = [];
      for (let q = 0; q < 2 * h; q++) {
        const y = v + (q + .5) / 2;
        if (y < top - .25 || y > b + 7.8) continue;
        const old = iris(j, x, y);
        const lumiere = j ? 1 - .19 * ramp(x, 185, 197) : .84;
        const ombre = cl(.37 + .64 * ramp(y - top, -.5, 4)) * lumiere;
        const a = ramp(y - top, -.2, 1.8) * ramp(b - y, -.5, 2);
        const neutre = [];
        for (let n = 0; n < 3; n++) {
          const px = lire(x, y, n);
          const lim = j ? 194 : 208;
          const or = ([241, 171, 91][n] - [69, 80, 48][n] * cl(abs(y - lim) / 10 + .52 * ramp(x, j ? 187 : 138, j ? 196 : 143)) + 11 * (hash(floor(x), floor(y)) - .5)) * ombre;
          neutre.push(mix(px, or, old * a));
        }
        echant.push({
          y,
          neutre,
          ix: 4 * (q * 2 * w + p)
        });
      }
      cols.push({
        x,
        top,
        b,
        lift,
        sx,
        sb,
        echant
      });
    }
    return {
      g,
      couche,
      im,
      cols,
      u,
      v,
      w,
      h
    };
  });
  return function peindre(c, r, o, piece) {
    for (let j = 0; j < 2; j++) {
      const {
        g,
        couche,
        im,
        cols,
        u,
        v,
        w,
        h
      } = plans[j];
      const pt = r.crane(j ? 185 : 136, j ? 195 : 208),
        dir = ang(pt, piece.p) - r.incl;
      const px = mix(o.regard, cos(dir) * .94, o.oeil);
      const py = mix(o.basOeil, sin(dir) * 1.13, o.oeil);
      const pl = j ? o.pli : o.loin;
      const frein = (j ? o.veille : o.clin) || 0;
      const dx = (px - .57) * (j ? 4.95 : 2.96) + frein * (px - .49) * 4.42;
      const dy = (py - .25) * (j ? 4.75 : 2.63) - pl * (j ? 1.455 : .91) - .35 * frein;
      const data = im.data;
      for (const {
        x,
        top,
        b,
        lift,
        sx,
        sb,
        echant
      } of cols) {
        const large = b - top;
        const vx = (x - (j ? 183.4 : 135.9)) / (j ? 13.85 : 7.93);
        const rond = cl(1 - vx * vx);
        const cible = top + large * (.536 - .063 * rond - .051 * vx);
        const fente = j ? (o.ecart || 0) * large * (.64 + .47 * rond) : 0;
        const monte = mix(lift * pl, b - cible - fente * .55, frein),
          base = b - monte;
        const paupiere = mix(top, cible - fente * .45, frein);
        const bx = x - dx;
        const intensite = ramp(monte, 0, 1.47);
        for (const {
          ix,
          y,
          neutre
        } of echant) {
          const z = y - base,
            by = y - dy;
          const recouvre = ramp(z, -1.34, .23) * intensite;
          const limite = ramp(y - top, -.08, 1.22) * ramp(b + 7.45 - y, 0, 3.8);
          const oeil = iris(j, bx, by) * ramp(y - top, .27, 2.4) * ramp(b - y, -.25, 1.7);
          const bord = j ? 1 : ramp(b - y, -1.7, -.11) * ramp(144 - x, 0, 2.6) * ramp(x, 128.3, 129.85);
          const masque = max(ramp(b - y, -.58, 1.22), recouvre) * limite * bord;
          data[ix + 3] = 255 * masque;
          if (masque < .002) continue;
          // La peau forme un bourrelet mobile, puis un creux qui suit la pommette.
          const ml = monte * (j ? .84 : .74);
          const dpli = 2.3 + ml * .41 + .48 * sin(x * .31 + 1.7);
          const t2 = z - dpli,
            leger = ramp(ml, .48, 4.82);
          const pli2 = ramp(t2, -1.28, 1.22) * leger;
          const ride = 1 - .70 * leger * ramp(t2, -1.8, -.25) * ramp(t2, 1.7, .12);
          const sy = sb + z - (1 - leger) * monte;
          const sy2 = sb + z - ml * .73;
          const fin = j ? ramp(y - b, -1.6, 4.23) : 0;
          const ombre = 1 - .33 * intensite * ramp(z, -3.05, -.2);
          const ombreBas = j ? 1 : .75 - .59 * ramp(z, 1, 5.75);
          const bordure = 1 - .65 * intensite * ramp(z, -1.1, .2) * ramp(z, 1.86, .52);
          const chatoiement = intensite * ramp(z, .44, 1.82) * ramp(z, dpli + .4, 2.04) * (.48 + .52 * sin(.32 * sx + 2.6) ** 2);
          const grain = hash(floor(x * 1.3), floor(sy)) - .5;
          for (let n = 0; n < 3; n++) {
            let vitre = neutre[n];
            if (oeil > 0) {
              let teinte = lire(bx, by, n);
              if (j && by > 199.5) teinte = mix(teinte, n === 0 ? 9 : 5, ramp(by, 200.2, 202.6) * ramp(bx, 178, 183));
              vitre = mix(vitre, teinte, oeil);
            }
            if (recouvre > .001) {
              const ton = mix(lire(sx, min(214.9, sy), n), lire(sx + .41, min(214.9, sy2), n), pli2);
              const mult = ombreBas * bordure * ride;
              const peau = mix((ton + grain * 21 + chatoiement * [38, 51, 13][n]) * mult, lire(x, y, n), fin);
              vitre = mix(vitre * ombre, peau, recouvre);
            } else vitre *= ombre;
            if (frein > .0001) {
              const zH = paupiere - y,
                prof = cl(zH / Math.max(1, paupiere - top));
              const couvert = ramp(zH, -.597, .609) * ramp(frein, 0, .131);
              const syH = curve(sx, contours[1].haut) - 3.4 - prof * 3.1;
              const peau = lire(sx, syH, n);
              const grain = hash(floor(x * 1.07), floor(y * .96)) - .5;
              const bomb = (.29 + .76 * sqrt(rond)) * (.32 + .68 * sin(PI * (.088 + prof * .756)));
              const bascule = cl(.16 + .51 * rond - .16 * vx);
              const ton = mix(peau, [102, 145, 26][n] * (.68 + .46 * bascule), .48) + grain * 37;
              const couche = ton * bomb * (j ? 1 : .78);
              const trait = ramp(zH, .02, 1.98);
              const crease = 1 - .56 * ramp(prof, .49, .78) * ramp(prof, 1, .843);
              const lueur = [37, 45, 13][n] * ramp(zH, 1.2, 2.4) * ramp(zH, 3.8, 2.5) * rond;
              vitre = mix(vitre, (couche * crease + lueur) * trait + [4, 3, 2][n], couvert);
              if (j) {
                const visible = (o.clinVente ? 0 : 1) * ramp(zH, .45, -.58) * ramp(z, .33, -.59) * ramp(frein, .65, .99);
                const etincelle = ramp(hypot((bx - 186.8) * .89, y - (cible - .21)), 1.54, .59);
                const pupille = ramp(abs(bx - 185.2), 5.24, 3.8) * visible * .926;
                vitre = mix(vitre, [11, 6, 3][n], pupille);
                vitre = mix(vitre, [255, 250, 195][n], visible * etincelle);
              }
            }
            data[ix + n] = vitre;
          }
        }
      }
      g.putImageData(im, 0, 0);
      c.save();
      c.translate(...r.crane(u, v));
      c.rotate(r.incl);
      c.drawImage(couche, 0, 0, w, h);
      c.restore();
    }
  };
}
// L'or est caché par la prise. Un bref éclat en marque la fermeture.
function bravo(c, o, r) {
  const t = o.t,
    i = o.instantReflet ?? t * 60;
  if (i > 66 && i < 74) {
    const jet = piece(o, r),
      m = jet.scale,
      p = jet.p;
    const q = gate(i, 66, 70.6, 72.55, 73.7);
    c.save();
    c.translate(...p);
    const phi = atan2(12 - 10 * q, 66);
    c.rotate(-phi);
    const tail = c.createLinearGradient(0, -91, 0, -13);
    tail.addColorStop(0, '#ffb32f00');
    tail.addColorStop(.67, '#ffc25250');
    tail.addColorStop(1, '#ffde84ca');
    c.fillStyle = tail;
    c.globalAlpha = .72 * q;
    for (const [x, l, w] of [[-8, 86, 1.74], [9, 67, 1.28], [12, 48, .71]]) {
      const a = x * m;
      c.beginPath();
      c.moveTo(a * .82, -l);
      c.quadraticCurveTo(a, -l * .64, a + w, -14);
      c.lineTo(a - w, -14);
      c.closePath();
      c.fill();
    }
    c.restore();
  }
  if (i > 74 && i < 87) {
    let u = (i - 74) / 13;
    for (const [a, d, n, delay] of [[-2.37, 28, .62, .03], [-1.85, 34, .97, 0], [-1.44, 25, .45, .16], [-1, 27, .53, .17], [2.98, 21, .36, .13]]) {
      const f = cl((u - delay) / (1 - delay)),
        ray = 1 - (1 - f) ** 3;
      const pin = rot([251, 257], 52 + d * ray, 0, a);
      pin[1] += f * f * 10;
      if (f > 0) reflet(c, pin, gate(f, 0, .172, .252, 1), n);
    }
  }
  if (t > 2.674 && t < 2.87) reflet(c, r.ceinture(340, 324), gate(t, 2.685, 2.753, 2.77, 2.88), .51);
}
function effets(c, r, o, details, parts) {
  const monnaie = piece(o, r);
  const insectes = essaim(r, o);
  parts.regard(c, r, o, insectes.find(f => f.id === 2) || monnaie);
  if (details) {
    const t = o.t,
      g = gate(t, o.eclat - .126, o.eclat, o.eclat + .025, o.eclat + .27);
    reflet(c, r.tete(187, 236), g, .89);
    const brille = o.phase === "lancer" ? gate(t, 1.64, 1.91, 1.93, 2.11) : 0;
    const bouteille = add(r.charge(312, 108), 0, o.ballotte * .85);
    halo(c, ...bouteille, 22, '#ff3803', .21 + .15 * o.resp);
    reflet(c, bouteille, brille, .27);
  }
  if (details && o.phase === 'vente') bravo(c, o, r);
  if (o.gant) parts.mainArticulee(c, o, r);
  if (o.clef) {
    const bras = parts.premierPlan;
    bras(c, o, r, true);
    jeter(c, monnaie, o, parts.flan, details);
    bras(c, o, r, false);
    return;
  }
  // Quand la main s'ouvre, elle se glisse derrière la bretelle.
  // Les doigts reviennent par-dessus le même morceau de cuir.

  if (o.reprendre) {
    c.save();
    if (o.t > 2.727 && o.t < 2.886) {
      const h = 10.4 * gate(o.t, 2.727, 2.766, 2.843, 2.886);
      c.beginPath();
      c.rect(-80, -100, 660, 660);
      for (let j = 87; j <= 204; j += 3) {
        const p = r.attache(14 - h, j);
        if (j === 87) c.moveTo(p[0], p[1]);else c.lineTo(p[0], p[1]);
      }
      for (let j = 204; j >= 87; j -= 3) {
        const p = r.attache(14 + h, j);
        c.lineTo(p[0], p[1]);
      }
      c.closePath();
      c.clip('evenodd');
    }
    reception(c, o, r, parts);
    c.restore();
    reception(c, o, r, parts, true);
  }
  jeter(c, monnaie, o, parts.flan, details);
  for (let f of insectes) mouche(c, f, details);
  if (o.prise && (monnaie.visible || insectes.length && o.t < 2.1)) parts.mainArticulee(c, o, r, true);
}

// Pose de saisie vue de face. L'axe du poignet continue vers le coude.
// Les articulations projettent chacune leur propre relief sur le dos de la main.
async function mainPremierPlan(image, ceder) {
  const X = 82,
    Y = 866,
    R = .337,
    k = .71,
    W = 464,
    H = 344,
    paint = make(W, H),
    ctx = paint.getContext('2d');
  const ecorce = make(44, 23),
    pec = ecorce.getContext('2d');
  pec.drawImage(image, 300, 253, 41, 20, 0, 0, 44, 23);
  const pix = pec.getImageData(0, 0, 44, 23).data;
  let N = W * H,
    h = new Float32Array(N).fill(-400),
    id = new Uint8Array(N),
    L = new Float32Array(N),
    occlusion = new Float32Array(N);
  const masque = make(W, H),
    mc = masque.getContext('2d', {
      willReadFrequently: true
    });
  const ep = (x, y, a, b, r, s, t = 0) => {
    let u = x - a,
      v = y - b,
      p = (u * cos(t) + v * sin(t)) / r,
      q = (v * cos(t) - u * sin(t)) / s;
    return Math.exp(-(p * p + q * q));
  };
  // Distance au contour de chaque groupe d'os. Les tendons se fondent au niveau du carpe.
  async function couche(n, path, prof, largeur, bosse, teinte) {
    await ceder();
    mc.clearRect(0, 0, W, H);
    mc.save();
    mc.scale(k, k);
    mc.translate(-X, -Y);
    mc.fillStyle = '#fff';
    mc.fill(new Path2D(path));
    mc.restore();
    let data = mc.getImageData(0, 0, W, H).data,
      m = new Float32Array(N);
    const diag = Math.SQRT2;
    for (let j = 0; j < N; j++) if (data[j * 4 + 3] > 100) m[j] = min(m[j - 1] + 1, m[j - W] + 1, m[j - W - 1] + diag, m[j - W + 1] + diag);
    for (let j = N - 1; j >= 0; j--) if (m[j] > 0) m[j] = min(m[j], m[j + 1] + 1, m[j + W] + 1, m[j + W + 1] + diag, m[j + W - 1] + diag);
    for (let j = 0; j < N; j++) {
      if (m[j] < .5) continue;
      const x = X + (j % W + .5) / k,
        y = Y + (floor(j / W) + .5) / k;
      const d = m[j] / k,
        v = cl(d / largeur);
      let z = prof + largeur * .75 * sqrt(2 * v - v * v) + bosse(x, y);
      if (z < h[j]) continue;
      h[j] = z;
      id[j] = n;
      L[j] = teinte;
      occlusion[j] = d;
    }
  }
  // Radius et cubitus, raccourcis dans l'axe du regard.
  await couche(1, 'M316 919 C354 940 402 976 441 954 Q504 918 538 934 C566 944 583 982 561 1034 Q538 1082 516 1100 Q478 1130 389 1194 L290 1174Z', -118, 79, (x, y) => -.137 * (x - 421) - .065 * (x - 452) + 9 * ep(x, y, 466, 1060, 105, 22, -.23) + 15 * ep(x, y, 540, 1051, 73, 54, -.27) + 7 * ep(x, y, 413, 1143, 88, 22, -.46) - 9 * ep(x, y, 466, 1144, 95, 12, -.36) + 10 * ep(x, y, 389, 1051, 67, 13, .33) + 8 * ep(x, y, 420, 1086, 70, 12, .1), .85);
  // Le pouce se rabat sur les extrémités cachées. Seuls le bord et la base dépassent.
  await couche(2, 'M131 987 Q104 978 119 949 Q131 935 151 922 L171 907 Q188 897 203 903 L279 927 L278 1001 L183 1010Z', -29, 36, (x, y) => 9 * ep(x, y, 192, 926, 26, 23) - 9 * ep(x, y, 155, 939, 7, 24, -.42) + 5 * ep(x, y, 137, 960, 16, 24, .21), .88);
  // Base des métacarpiens. Les saillies dorsales rejoignent les crêtes du poignet.
  await couche(3, 'M182 973 Q227 927 288 911 Q312 905 331 921 Q357 943 387 965 L418 988 Q449 1034 463 1103 Q472 1151 423 1199 C388 1231 366 1254 326 1246 Q271 1242 226 1215 L193 1112 Z', -42, 90, (x, y) => -0.29 * (x - 320) + 17 * ep(x, y, 343, 975, 65, 21, .58) + 12 * ep(x, y, 376, 1053, 64, 23, .39) + 12 * ep(x, y, 372, 1139, 66, 21, .12) + 7 * ep(x, y, 364, 1182, 59, 25, -.11) - 13 * ep(x, y, 351, 1012, 47, 19, .4) - 14 * ep(x, y, 365, 1096, 55, 17, .24), .94);
  // Les premières phalanges se superposent en diagonale.
  await couche(6, 'M205 1130 Q225 1105 297 1090 C364 1066 394 1105 395 1166 Q395 1209 358 1235 Q340 1250 316 1244 L245 1229 Q213 1221 202 1198 Q188 1163 205 1130Z', -4, 56, (x, y) => 14 * ep(x, y, 329, 1149, 32, 31) + 7 * ep(x, y, 245, 1166, 57, 38, -.29) - 4 * ep(x, y, 268, 1186, 45, 6, -.26) - .43 * max(0, x - 317) + 8 * ep(x, y, 336, 1145, 23, 21), .76);
  await couche(5, 'M160 1070 Q164 1046 197 1025 L279 991 C322 970 357 980 374 1016 Q392 1052 370 1092 Q352 1123 293 1133 L222 1152 Q193 1156 176 1140 Q150 1115 160 1070Z', 12, 60, (x, y) => 22 * ep(x, y, 325, 1046, 38, 33) + 8 * ep(x, y, 220, 1084, 64, 24, -.4) - 6 * ep(x, y, 281, 1086, 16, 18) - .44 * max(0, x - 314) - 7 * ep(x, y, 320, 1089, 22, 10, -.3) + 12 * ep(x, y, 324, 1031, 35, 21) + 6 * ep(x, y, 178, 1096, 15, 28, -.35), .97);
  await couche(4, 'M142 994 Q143 978 161 961 L248 918 C281 907 307 886 337 911 Q361 936 358 962 Q359 988 336 1002 Q293 1016 268 1031 L200 1061 Q171 1066 153 1041 Q139 1020 142 994Z', 32, 55, (x, y) => 18 * ep(x, y, 295, 952, 38, 32, -.4) + 9 * ep(x, y, 200, 994, 53, 24, -.51) - 6 * ep(x, y, 252, 1003, 23, 11, -.63) - .64 * max(0, x - 303) - 9 * ep(x, y, 286, 985, 28, 8, -.4) + 14 * ep(x, y, 315, 934, 27, 22) + 3 * ep(x, y, 175, 1007, 16, 29, -.48), 1.03);
  const buffer = ctx.createImageData(W, H),
    a = buffer.data;
  // Modelé par la normale locale, la patine du sprite et les ombres entre les doigts.
  for (let j = 4 * W; j < N - 4 * W; j++) {
    if (j % (32 * W) === 0) await ceder();
    let n = id[j];
    if (!n) continue;
    let x = X + (j % W + .5) / k,
      y = Y + (floor(j / W) + .5) / k;
    const s = h[j];
    let u = (max(s - 9, min(s + 9, h[j - 3])) - max(s - 9, min(s + 9, h[j + 3]))) / 7.5;
    let v = (max(s - 9, min(s + 9, h[j - 3 * W])) - max(s - 9, min(s + 9, h[j + 3 * W]))) / 7.5;
    let e = 0,
      shade = 0;
    for (let off of [-3, 3, -3 * W, 3 * W, -2 * W - 2, -2 * W + 2, 2 * W - 2, 2 * W + 2]) {
      if (!id[j + off]) e = max(e, .99);else if (id[j + off] != n && n >= 4 && id[j + off] >= 4) e = max(e, .95);
    }
    for (let b = 3; b <= 18; b += 3) {
      const idx = j - b * W - (b >> 1);
      if (id[idx] && id[idx] != n) shade = max(shade, .87 * ramp(h[idx] - s - b, 4, 36) * (1 - b / 25));
    }
    const norm = hypot(u, v, 1),
      light = cl((-.43 * u - .77 * v + .59) / norm);
    const grain = hash(floor(x * .254), floor(y * .254));
    const scale = hash(floor(.177 * x + .042 * y), floor(.177 * y - .024 * x));
    const ec = hash(floor(.083 * x + .038 * y), floor(.079 * y));
    let texture = pix[4 * (mod(floor(x * .213 + .016 * y), 44) + 44 * mod(floor(y * .219), 23)) + 1];
    const grainfin = .30 * (grain - .5) + .26 * (scale - .5) + .25 * (texture - 103) / 114;
    let val = (.104 + .76 * light + .94 * grainfin + .072 * ec) * L[j];
    if (n >= 3) val *= 1 - .33 * ramp(occlusion[j], 13, 1);
    if (n < 3) val *= 1 - .26 * ramp(y, 1075, 1150);
    val *= 1 - .59 * ramp(scale, .841, 1);
    val *= 1 - .24 * ramp(ec, .79, 1);
    const spec = Math.pow(light, 9) * (.05 + .45 * grain) * (1 - .59 * ramp(ec, .824, 1));
    const t = cl(val) * (1 - shade);
    const speck = grain > .89 && light > .70 ? .14 : 0;
    const b = j * 4;
    if (n == 3 && x > 408) e = max(e, .5 * ramp(x, 408, 447) * ramp(occlusion[j], 13, 1));
    if (n == 1) e = max(e, .18 * ramp(y, 1030, 1100));
    if (n > 1) e = max(e, .08);
    a[b] = (4 + (t + speck) * 117 + spec * 61) * (1 - e);
    a[b + 1] = (10 + (t + speck) * 157 + spec * 63) * (1 - e);
    a[b + 2] = (3 + t * 14 + spec * 31) * (1 - e);
    a[b + 3] = 255;
  }
  ctx.putImageData(buffer, 0, 0);
  ctx.save();
  ctx.scale(k, k);
  ctx.translate(-X, -Y);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  const trait = (col, w, p) => {
    ctx.lineWidth = w;
    ctx.strokeStyle = col;
    ctx.stroke(new Path2D('M' + p));
  };
  const ride = (p, w = 3, opacity = 'aa') => {
    ctx.save();
    ctx.translate(-1, -3.5);
    trait('#dbf86818', w * .8, p);
    ctx.restore();
    trait('#0c0b02' + opacity, w, p);
  };
  // Pièce du côté de la paume. Traits de compression sous les phalanges.
  ride('144 991 Q153 965 179 952 Q205 942 251 918', 5, 'c6');
  ride('174 1057 Q193 1068 221 1052 Q258 1035 274 1029 L309 1007', 5.9, 'fd');
  ride('161 1075 Q162 1065 174 1054 M168 1068 L184 1059', 4);
  ride('193 1148 Q208 1157 239 1148 L280 1137 Q303 1136 322 1125', 5.3, 'f4');
  ride('207 1154 Q195 1160 199 1175', 3.3);
  ride('210 1044 Q218 1046 235 1035 M224 1045 L234 1041', 3);
  ride('260 1018 Q265 1013 267 1005 M264 1025 Q272 1015 287 1011', 3);
  ride('169 1010 L165 997 M171 1009 Q166 997 174 983', 3.8);
  ride('187 993 Q180 984 191 970', 2.4);
  ride('181 1113 Q174 1090 184 1082 M187 1101 L187 1089', 3.5);
  ride('226 1134 L248 1128 M228 1141 L245 1136', 3.2);
  ride('218 1191 L215 1173 M222 1182 L220 1173', 3);
  ride('277 1109 Q284 1105 283 1098 M278 1118 Q303 1103 307 1094', 3.6, '7b');
  ride('315 1210 L335 1206 M317 1216 Q342 1210 353 1193', 4.8, '88');
  // Dos de la main. Tendons des extenseurs et joint du poignet.
  ride('309 1004 L328 992 Q337 988 344 968', 5, '83');
  ride('345 985 Q366 994 387 1018', 5.8, '7c');
  ride('341 1093 Q372 1075 399 1094 M355 1096 L370 1092', 6, '8d');
  ride('295 1131 Q336 1105 348 1089', 4, '95');
  ride('364 1191 Q392 1177 401 1151', 5.4, '77');
  ride('377 1024 Q404 1047 404 1064 Q415 1071 418 1096', 4.2, '96');
  ride('419 1117 Q427 1140 412 1163 M418 1168 L425 1152', 4.6, '80');
  ride('442 1044 Q465 1056 466 1098 M457 1058 L459 1071', 3.7, '97');
  ride('452 1110 Q462 1145 449 1150', 4.8, '7f');
  ride('472 1086 Q492 1073 521 1044 M501 1053 L522 1032', 4, '83');
  ride('474 1121 Q514 1080 548 1078', 4.3, '8f');
  ride('533 1040 Q549 1027 559 1009', 3, '9a');
  // Grain discontinu des phalanges.
  for (let i = 0; i < 297; i++) {
    const x = 136 + hash(i, 3) * 441,
      y = 909 + hash(i, 16) * 309;
    const q = floor((x - X) * k) + floor((y - Y) * k) * W;
    if (!id[q] || occlusion[q] < 9) continue;
    const l = hash(i, 39),
      m = .55 + hash(i, 12) * 1.2;
    let t = 1.3 + hash(i, 55) * 1.1;
    ellipse(ctx, x, y, t * m, 2.52 * m, l > .27 ? '#0c0900b8' : '#edff845a', .48);
    if (l > .8) ellipse(ctx, x + 1, y - 3, t * .7 * m, 1.51 * m, '#ecff8a67');
  }
  ctx.restore();

  // Les surfaces du poing sont calculées une fois à l’ouverture de la boutique.
  const seul = make(W, H),
    g = seul.getContext('2d');
  let isol = ctx.getImageData(0, 0, W, H);
  for (let i = 0; i < N; i++) if (id[i] === 1) isol.data[i * 4 + 3] = 0;
  g.putImageData(isol, 0, 0);
  // Phalanges distales vues en raccourci, derrière les premières phalanges.
  const peau = make(90, 50),
    pg = peau.getContext('2d');
  for (let i = 0; i < 4; i++) pg.drawImage(image, 294 + i % 2 * 4, 252, 42, 19, i % 2 * 45, floor(i / 2) * 25, 45, 25);
  function segment(c, p, q, ra, rb, v) {
    const d = len(p, q);
    if (d < .6) return;
    c.save();
    c.translate(...p);
    c.rotate(ang(p, q));
    const b = new Path2D();
    b.moveTo(0, -ra);
    b.lineTo(d, -rb);
    b.arc(d, 0, rb, -PI * .5, PI * .5);
    b.lineTo(0, ra);
    b.arc(0, 0, ra, PI * .5, PI * 1.5);
    b.closePath();
    let teinte = c.createLinearGradient(0, -ra, 0, ra);
    for (const [t, col] of [[0, '#090e01'], [.19, '#192204'], [.44, '#4e6809'], [.73, '#83a61d'], [.87, '#536c0c'], [1, '#111903']]) teinte.addColorStop(t, col);
    c.fillStyle = teinte;
    c.fill(b);
    c.strokeStyle = '#050600';
    c.lineWidth = 2.85;
    c.stroke(b);
    c.clip(b);
    c.globalAlpha = .6;
    c.drawImage(peau, -ra, -ra, d + ra + rb, 2 * ra);
    c.globalAlpha = 1;
    let a = d * .45;
    c.beginPath();
    c.moveTo(a - 1.6, -ra * .94);
    c.quadraticCurveTo(a + 3, 0, a, ra * .52);
    c.lineWidth = 1.55;
    c.strokeStyle = '#0c1001b8';
    c.stroke();
    if (v > 0) {
      ellipse(c, d + .28 * rb, rb * .33, .56 * rb, .36 * rb, '#192207', -.14);
      ellipse(c, d + .22 * rb, rb * .38, .44 * rb, .26 * rb, '#738126', -.14);
    }
    c.restore();
  }
  // Les angles diffèrent légèrement pour que les doigts ne se ferment pas ensemble.
  const doigts = [[-19, -26, 24, 23, 14.4, 11.9, 8.85, .33, -.07], [-22, 3, 27, 25, 13.7, 11.7, 8.72, -.03, -.35], [-10, 29, 24, 21, 12.4, 10.5, 8.01, -.39, -.65], [-16, -39, 19, 19, 13.6, 11.4, 8.51, 1.33, 1.18]];
  function extension(c, vo, index) {
    const [x, y, a, b, r1, r2, r3, ang1, ang2] = doigts[index],
      k = vo.pliage([0, .31, .52, .18][index]);
    if (k < .04) return;
    const p = [x, y],
      v = sin(PI * .485 * k),
      q = rot(p, -a * v, 0, ang1 * k),
      fin = rot(q, -b * v * v, 0, ang2 * k + .55 * (1 - v));
    const f = .7 + .3 * v;
    segment(c, q, fin, r2 * f, r3 * f, 1);
    segment(c, p, q, r1 * f, r2 * f, 0);
  }
  return (c, o, r, arriere) => {
    const vo = o.clef,
      {
        p,
        e,
        angle,
        projection,
        sort,
        i
      } = vo;
    c.save();
    c.translate(...p);
    c.rotate(angle);
    c.scale(e, e);
    c.globalAlpha = sort;
    if (arriere) extension(c, vo, 3);else {
      for (let j = 2; j >= 0; j--) extension(c, vo, j);
      c.scale(R, R);
      c.translate(-255, -1077);
      if (projection >= .9999) c.drawImage(paint, X, Y, W / k, H / k);else {
        if (projection > 0) {
          c.save();
          c.globalAlpha = projection * sort;
          c.drawImage(paint, X, Y, W / k, H / k);
          c.restore();
        }
        c.drawImage(seul, X, Y, W / k, H / k);
      }
    }
    c.restore();
    if (!arriere && i > 71 && i < 74) {
      const f = gate(i, 71, 72.6, 73, 74);
      halo(c, p[0] - 38 * e, p[1] - 11 * e, 38, '#ffb23a', .26 * f);
    }
  };
}
export async function createRenderer([image], signal) {
  const parts = await textures(image, signal);
  const render = createMeshRenderer(parts, signal, {
    size: 640,
    offsetX: 72,
    offsetY: 96
  }, animer, (ctx, rig, o) => effets(ctx, rig, o, true, parts));
  // Du bout des doigts au sac, la vente occupe les colonnes 24 à 616
  // du carré de 640. Reculer avant le lancer et revenir après le coup
  // d’épaule. Un autre achat repart du cadrage courant, sans saut.
  let recul = 0, depart = 0;
  return (ctx, frame, special, variant) => {
    const achat = variant === 'vente';
    const phase = achat ? 'vente' : special ? gestes[variant] : 'idle';
    if (achat && frame === 0) depart = recul;
    const cadrage = achat ? mix(depart, 1, ramp(frame, 0, 42)) * ramp(frame, 287, 234) : 0;
    if (cadrage !== recul) {
      recul = cadrage;
      ctx.canvas.style.transform = recul
        ? `translate(${-5.2 * recul}%, ${-10 * recul}%) scale(${1 - .4 * recul})` : '';
    }
    render(ctx, pose(frame / (achat ? 60 : 30), phase));
  };
}
