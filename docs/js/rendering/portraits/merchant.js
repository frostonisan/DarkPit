import { createMeshRenderer, make } from './mesh.js';

// Le Marchand V7. Le sprite du jeu reprend les contours du WebP fourni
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
function coude(A, B, L, M, k) {
  let d = max(.01, len(A, B)),
    h = (d * d + L * L - M * M) / (2 * d),
    l = max(0, L * L - h * h);
  return rot(A, h, k * sqrt(l), ang(A, B));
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
  const pieces = {},
    W = 569,
    H = 503;
  const stage = make(W, H),
    c = stage.getContext('2d', {
      willReadFrequently: true
    });
  async function part(id, points, step, paint, prep) {
    if (performance.now() - reprise > 6) {
      if (globalThis.scheduler?.yield) await globalThis.scheduler.yield();else await new Promise(resolve => setTimeout(resolve, 0));
      signal?.throwIfAborted();
      reprise = performance.now();
    }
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
    for (let n = 3; n < array.length; n += 4) if (array[n] < 117 && id !== 'sol') array[n] = 0;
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
  function remplir(c, p, col) {
    path(c, p);
    c.fillStyle = col;
    c.fill();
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
  const fiole = [281, 117, 289, 102, 288, 87, 291, 71, 305, 69, 310, 90, 322, 95, 330, 108, 331, 125, 287, 125];
  const flacon = [213, 49, 234, 41, 251, 68, 263, 83, 276, 86, 286, 99, 285, 123, 250, 120, 241, 110, 241, 95, 233, 78, 221, 73];
  const baluchon = [232, 0, 280, 0, 275, 37, 306, 61, 300, 89, 255, 90, 242, 73, 253, 47];
  const osPapier = [402, 98, 421, 72, 434, 62, 426, 37, 475, 29, 469, 81, 449, 76, 430, 105];
  const protege = [297, 36, 310, 16, 344, 2, 376, 9, 399, 28, 409, 53, 400, 80, 386, 84, 374, 81, 361, 93, 323, 96, 301, 67];
  const grand = [195, 74, 226, 79, 240, 96, 248, 116, 272, 122, 326, 125, 361, 113, 371, 95, 414, 78, 477, 99, 480, 151, 457, 173, 395, 160, 371, 197, 256, 178, 197, 115];
  const glisse = [233, 233, 251, 229, 280, 241, 284, 256, 306, 257, 329, 241, 307, 240, 278, 215, 280, 202, 303, 191, 319, 204, 361, 235, 367, 256, 355, 269, 297, 277, 276, 286, 251, 286, 236, 275, 239, 260, 227, 253];
  const veste = [132, 220, 217, 126, 278, 141, 314, 178, 333, 246, 365, 301, 362, 396, 345, 374, 330, 387, 317, 356, 287, 344, 286, 403, 267, 389, 267, 419, 231, 398, 213, 408, 195, 369, 181, 345, 153, 333, 195, 308, 209, 305, 191, 296, 145, 325];
  const rabat = [147, 246, 197, 212, 226, 245, 236, 295, 205, 296, 189, 292, 183, 321, 174, 291, 161, 330, 146, 318];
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
    detoure(c, 'M276 115 L348 82 L465 122 Q548 264 435 342 L388 346 L285 281 Z');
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
    function bande(dx, dy, width, col) {
      c.beginPath();
      c.moveTo(251 + dx, 209 + dy);
      c.bezierCurveTo(233 + dx, 251 + dy, 243 + dx, 278 + dy, 284 + dx, 297 + dy);
      c.lineWidth = width;
      c.strokeStyle = col;
      c.stroke();
    }
    bande(2, 1, 18, '#0a0403');
    bande(0, 0, 13, '#44240e');
    bande(-3, 0, 7, '#29140a');
    bande(-5, 0, 1.56, '#775026');
    c.save();
    c.setLineDash([2.5, 4]);
    bande(4, 0, 1.51, '#906039');
    c.restore();
    for (let i = 0; i < 200; i++) {
      let t = hash(i, 8),
        u = 1 - t,
        k = hash(i, 7) * 11 - 4;
      let x = 251 * u * u * u + 3 * 233 * t * u * u + 3 * 243 * t * t * u + 284 * t * t * t + k,
        y = 209 * u * u * u + 3 * 251 * t * u * u + 3 * 278 * t * t * u + 297 * t * t * t - .57 * k;
      line(c, [x, y], [x + 1, y + 1.6], i % 4 ? '#12070482' : '#b481423e', 1.14);
    }
    clearPoly(c, [150, 171, 174, 102, 282, 123, 238, 156, 217, 180]);
    clearPoly(c, [328, 322, 377, 296, 395, 377, 352, 368, 312, 344]);
    clearPoly(c, [273, 347, 283, 349, 288, 403, 278, 410]);
    detoure(c, "M144 252 L238 143 L330 169 L379 329 L313 391 L222 428 L213 396 L160 337 Z");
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
  await part('sangle', courroie, 3, c => {
    clearPoly(c, [226, 264, 231, 248, 232, 241, 243, 235, 249, 236, 263, 254, 257, 280, 238, 285]);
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
  await part('paume', main, 2.1, c => clearPoly(c, [89, 213, 218, 191, 218, 343, 94, 320, 81, 285, 79, 261]));
  Object.defineProperty(pieces, 'mainArticulee', {
    value: fabriqueMain(image)
  });
  Object.defineProperty(pieces, 'regard', {
    value: regardNatif(image)
  });
  Object.defineProperty(pieces, 'flan', {
    value: frapper(image)
  });
  return pieces;
}
// La boutique choisit le geste, le temps local est en secondes.
const gestes = ['disparition', 'rire', 'mouches', 'pouffe'];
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
  // Un pouffement retenu, puis deux petits sursauts qui lui échappent.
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
    // Les paupières se posent avec un léger décalage. L’œil proche
    // conserve son petit jour et surveille le joueur entre deux secousses.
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
  // Les deux petits appels d'air sont décalés du souffle du thorax.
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
    a,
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
  const tronc = (x, y) => rot([247 + dehanche, 221 + haut], x - 247, y - 221, roulis);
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
  // Axe de la trompe, du chanfrein vers les narines. La racine reste
  // soudée au visage. L'extrémité suit l'effort avec un peu de retard.
  const souffleNez = o.fronce,
    retour = o.rebond;
  function trompe(x, y) {
    const axe = (157 - x) * .752 + (y - 219) * .659;
    const k = ramp(axe, 6, 63),
      bout = ramp(axe, 40, 60);
    const courbe = sin(PI * k),
      tilt = (.112 * souffleNez - .053 * retour) * bout;
    const u = x - 109,
      v = y - 258;
    const anneau = ramp(axe, 35, 57);
    const elargir = anneau * (.071 * souffleNez + .019 * o.machoire);
    const plis = courbe * (nez * .25 - 1.6 * souffleNez - 1.2 * retour);
    const dx = k * (1.2 * o.resp - 2.7 * o.secoue + 1.93 * souffleNez - 1.3 * retour);
    const dy = k * (-nez - 4.43 * souffleNez + 4.05 * retour);
    const ox = u * (1 + elargir),
      oy = v * (1 - .036 * souffleNez * bout);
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
  const poing = G;
  const repos = add(tronc(341, 254), 4 * o.resp + 7 * o.lever + 2 * o.charge, 4 * o.resp + o.laniere * .74);
  const joint = repos;
  const bicep = os([290, 200], [341, 254], rac, joint),
    coudeD = os([341, 254], [254, 260], joint, poing);
  const poignet = roulis + .072 * o.resp - .21 * o.lever - .23 * o.cache - 1.03 * o.poche;
  const main = (x, y) => rot(poing, (x - 254) * (1 - .05 * o.lever + .1 * o.cache), (y - 260) * (1 - .055 * o.lever + .08 * o.cache + .07 * o.tate), poignet);
  function bras(x, y) {
    return blend(coudeD(x, y), main(x, y), ramp(x, 298, 272));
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
  const B = add(tronc(300, 162), bagX, bagY);
  const charge = (x, y) => rot(B, x - 300, y - 162, roulis + bagR);
  const sac = (x, y) => {
    let pt = charge(x, y);
    let w = ramp(y, 169, 347);
    pt[0] += w * (o.tint * .36 + 2.6 * o.resp);
    pt[1] += w * (2 * o.bal - .35 * ballotte);
    return pt;
  };
  const attache = (x, y) => {
    let r = ramp(y, 120, 266);
    const p = blend(charge(x, y), tronc(x, y), r);
    p[0] += (-7 * o.lever + 1.6 * o.resp) * ramp(y, 184, 245);
    p[1] += o.laniere * ramp(y, 184, 248) * ramp(y, 302, 267);
    return p;
  };
  return {
    sac,
    charge,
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
    joint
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
    bagR,
    bal,
    resp,
    lever,
    pan,
    tourne
  } = o;
  function mobile(n, point, px, py, a, dx = 0, dy = 0) {
    const origin = add(point(px, py), dx, dy);
    draw(n, (x, y) => rot(origin, x - px, y - py, a));
  }
  draw.start();
  draw('sol', (x, y) => [x, y]);
  draw('doublure', habit);
  draw('gauche', g);
  draw('droite', d);
  draw(o.gant > 0 ? 'brasCourt' : 'brasLibre', brasLibre);
  draw('sac', sac);
  draw('fond', charge);
  let b = roulis + bagR;
  mobile('epee', charge, 394, 80, b - D * .44 * tint, 0, .37 * k);
  mobile('os', charge, 416, 93, b + D * (.68 * tint + .5 * k), 0, .76 * k);
  mobile('toile', charge, 274, 87, b - D * (.32 * tint + .72 * k), 0, .52 * k);
  mobile('bouclier', charge, 352, 67, b + D * (.61 * tint + 3 * lever), 0, .32 * k);
  mobile('flacon', charge, 262, 109, b - D * (.58 * tint + 1.15 * k), 0, .51 * k);
  mobile('rouleau', charge, 344, 116, b - D * .35 * tint, 0, .39 * k);
  mobile('elixir', charge, 309, 122, b + D * (.37 * tint + .5 * k), 0, .86 * k);
  draw('col', charge);
  mobile('bourseHaute', charge, 402, 129, b * .6 + D * (.72 * tint + .46 * k));
  mobile('gourde', charge, 375, 161, .33 * b + D * (.66 * tint + 1.24 * k));
  mobile('canif', charge, 323, 152, .62 * b + D * (.8 * tint - .66 * k));
  mobile('grelot', sac, 385, 324, .38 * b + D * (1.45 * tint + 2 * k + 3 * bal));
  mobile('crochet', sac, 407, 310, .44 * b + D * (.86 * tint + .82 * k + 3 * resp));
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
  draw('sangle', attache);
  draw('hum', r.bicep);
  draw('bras', bras);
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
      const poigne = articuler(o);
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
// Dix points de départ et d’arrivée fixes pour les cinq trajectoires.
const contacts = new Map();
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
function jeter(c, r, o, flan, details) {
  const jeton = piece(o, r);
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
      // Le ricanement habituel n'utilise que le pli inférieur. Pour le
      // pouffement, la paupière haute descend sur le globe, sans écraser l'iris.
      const frein = j ? o.veille : o.clin;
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
        const fente = j ? o.ecart * large * (.64 + .47 * rond) : 0;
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
            // Le bombé du couvercle reprend le grain et la lumière du
            // bourrelet vert situé immédiatement au-dessus du regard.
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
                // Un minuscule reflet de la pupille reste visible dans la fente.
                const visible = ramp(zH, .45, -.58) * ramp(z, .33, -.59) * ramp(frein, .65, .99);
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
  if (o.gant) parts.mainArticulee(c, o, r);
  jeter(c, r, o, parts.flan, details);
  for (let f of insectes) mouche(c, f, details);
  if (o.prise && (monnaie.visible || insectes.length && o.t < 2.1)) parts.mainArticulee(c, o, r, true);
}
export async function createRenderer([image], signal) {
  const parts = await textures(image, signal);
  const render = createMeshRenderer(parts, signal, {
    size: 640,
    offsetX: 72,
    offsetY: 96
  }, animer, (ctx, rig, o) => effets(ctx, rig, o, true, parts));
  return (ctx, frame, special, variant) => {
    const phase = variant === 'lancer' ? 'lancer' : special ? gestes[variant] : 'idle';
    render(ctx, pose(frame / 30, phase));
  };
}
