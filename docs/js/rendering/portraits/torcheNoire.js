// The Dark Pit · Torche Noire · Canvas 2D
// Adapté du module fourni torche-noire.js pour le Codex. Les poses sont partagées,
// la texture et le temps de lecture restent la responsabilité de la vue.
const rects = [[287, 1091, 38, 46, -46, -76, 90, 110],
  [331, 1091, 42, 40, -31, -84, 100, 96],
  [131, 1091, 92, 54, -101, -116, 218, 128],
  [659, 1091, 33, 28, -14, -16, 79, 66],
  [379, 1091, 34, 37, -14, -12, 80, 87],
  [698, 1091, 42, 21, -9, -36, 99, 49],
  [503, 1091, 56, 33, -110, -29, 134, 79],
  [229, 1091, 52, 52, -108, -19, 123, 124],
  [3, 1091, 58, 56, -42, -46, 138, 134],
  [67, 1091, 58, 56, -46, -34, 137, 134],
  [419, 1091, 30, 37, -30, -21, 72, 88],
  [565, 1091, 66, 32, -4, -26, 156, 76],
  [746, 1091, 84, 16, -193, -14, 201, 37],
  [637, 1091, 16, 29, -12, -12, 39, 69],
  [455, 1091, 42, 34, -46, -66, 100, 81],
  [716, 205, 181, 131, -334, -281, 432, 313],
  [206, 396, 184, 129, -341, -280, 439, 308],
  [396, 396, 184, 126, -340, -277, 438, 301],
  [586, 396, 189, 122, -351, -269, 449, 291],
  [830, 533, 191, 117, -356, -257, 454, 278],
  [206, 659, 192, 112, -360, -244, 458, 267],
  [404, 659, 194, 111, -365, -239, 463, 265],
  [3, 659, 197, 114, -371, -240, 469, 271],
  [3, 533, 199, 120, -376, -251, 474, 285],
  [208, 533, 201, 120, -381, -252, 479, 285],
  [622, 533, 202, 118, -383, -256, 481, 282],
  [415, 533, 201, 119, -381, -262, 479, 284],
  [781, 396, 202, 121, -382, -263, 480, 288],
  [604, 659, 201, 105, -380, -221, 478, 251],
  [3, 396, 197, 131, -371, -278, 469, 311],
  [487, 205, 109, 179, -222, -74, 260, 425],
  [248, 205, 109, 182, -221, -74, 259, 433],
  [920, 3, 108, 186, -219, -74, 257, 443],
  [347, 3, 106, 191, -215, -74, 253, 455],
  [3, 3, 103, 196, -207, -74, 245, 466],
  [803, 3, 111, 187, -226, -74, 264, 445],
  [127, 205, 115, 184, -235, -74, 273, 439],
  [363, 205, 118, 181, -242, -74, 280, 430],
  [3, 205, 118, 185, -244, -74, 282, 441],
  [459, 3, 119, 191, -246, -74, 284, 454],
  [112, 3, 119, 194, -245, -74, 283, 463],
  [697, 3, 100, 189, -200, -74, 238, 449],
  [237, 3, 104, 194, -209, -74, 247, 463],
  [584, 3, 107, 191, -216, -74, 254, 454],
  [602, 205, 108, 175, -220, -74, 258, 417],
  [206, 879, 197, 68, -234, -128, 470, 161],
  [3, 954, 197, 64, -234, -120, 470, 153],
  [409, 879, 197, 68, -234, -130, 470, 163],
  [3, 879, 197, 69, -234, -132, 470, 165],
  [206, 954, 197, 64, -234, -119, 470, 152],
  [815, 954, 197, 61, -234, -112, 470, 145],
  [409, 1024, 197, 60, -234, -109, 470, 142],
  [3, 1024, 197, 61, -234, -113, 470, 146],
  [612, 879, 197, 68, -234, -128, 470, 161],
  [409, 954, 197, 64, -234, -119, 470, 152],
  [815, 1024, 197, 59, -234, -108, 470, 141],
  [206, 1024, 197, 61, -234, -112, 470, 145],
  [612, 1024, 197, 60, -234, -109, 470, 142],
  [612, 954, 197, 64, -234, -120, 470, 153],
  [815, 879, 197, 66, -234, -125, 470, 158],
  [400, 779, 77, 92, -80, -99, 183, 218],
  [3, 779, 74, 94, -74, -105, 175, 223],
  [83, 779, 72, 94, -69, -104, 171, 224],
  [483, 779, 71, 92, -71, -100, 170, 220],
  [963, 779, 74, 89, -78, -92, 175, 212],
  [560, 779, 75, 92, -81, -95, 179, 218],
  [811, 659, 77, 95, -80, -99, 184, 225],
  [894, 659, 76, 95, -77, -101, 180, 227],
  [161, 779, 74, 94, -76, -100, 176, 223],
  [722, 779, 74, 91, -75, -99, 175, 217],
  [885, 779, 72, 90, -75, -99, 171, 214],
  [320, 779, 74, 93, -75, -99, 175, 221],
  [241, 779, 73, 94, -74, -97, 173, 224],
  [641, 779, 75, 92, -81, -93, 179, 220],
  [802, 779, 77, 91, -84, -93, 184, 216]];
// Courbes d'animation à 25 repères par seconde. Chaque rotation est mesurée en degrés.
export const draw = createRenderer();

function createRenderer() {
  const {
      cos,
      sin,
      PI,
      min,
      max,
      hypot,
      abs,
      round,
      atan2
    } = Math,
    R = PI / 180,
    T = PI * 2;
  const clip = t => max(0, min(1, t)),
    ease = t => clip(t) ** 2 * (3 - 2 * clip(t)),
    mix = (a, b, t) => a + (b - a) * t;
  const windowed = (t, a, b, c, d) => ease((t - a) / (b - a)) * ease((d - t) / (d - c));
  const shift = ([x, y], vx, vy, deg = 0) => [x + vx * cos(deg * R) - vy * sin(deg * R), y + vx * sin(deg * R) + vy * cos(deg * R)];
  const polar = (p, l, d) => shift(p, l, 0, d);
  // Interpolation cubique avec tangentes limitées au voisinage des extrêmes.

  function curve(rows) {
    const n = rows.length - 1,
      gradient = rows.map((a, i) => a.map((v, k) => {
        const b = rows[i === 0 ? n - 1 : i - 1],
          c = rows[i === n ? 1 : i + 1];
        const u = (v - b[k]) / (a[0] - b[0] + (i === 0 ? 120 : 0)),
          w = (c[k] - v) / (c[0] - a[0] + (i === n ? 120 : 0));
        return u * w <= 0 ? 0 : 2 * u * w / (u + w);
      }));
    return t => {
      let j = 0;
      while (j < n - 1 && t > rows[j + 1][0]) j++;
      const a = rows[j],
        b = rows[j + 1],
        d = b[0] - a[0],
        x = clip((t - a[0]) / d),
        f = x * x * (3 - 2 * x);
      const p = [];
      for (let k = 1; k < a.length; k++) p.push(mix(a[k], b[k], f) + d * x * (1 - x) * ((1 - x) * gradient[j][k] - x * gradient[j + 1][k]));
      return p;
    };
  }
  // Bassin, inclinaison des lombaires, rotation des côtes, rotation des épaules, crâne, mâchoire
  const trunk = curve([[0, 401, 395, 0, 0, 0, 0, 2],
    [9, 393, 371, -5, -11, -.16, -9, 7],
    [17, 370, 411, 8, 7, .13, 7, 0],
    [22, 408, 330, 2, 1, -.28, -7, 14],
    [29, 419, 358, 7, 6, .06, 2, 5],
    [36, 411, 409, 12, 10, .18, 12, 1],
    [46, 399, 369, 1, -7, -.08, -7, 7],
    [53, 390, 392, 4, 0, -.2, 0, 2],
    [59, 375, 405, 1, -11, -.4, -5, 4],
    [66, 342, 488, -3, -23, -.76, -9, 8],
    [71, 334, 493, -10, -34, -.92, -16, 11],
    [77, 329, 422, -17, -39, -.98, -18, 18],
    [82, 350, 312, -21, -44, -1, -21, 23],
    [85, 365, 293, -19, -43, -1, -17, 18],
    [87, 383, 287, -7, -34, -.94, -10, 11],
    [88, 398, 286, 4, -21, -.72, -6, 9],
    [89, 420, 290, 16, -2, -.33, 2, 4],
    [90, 444, 299, 28, 17, .21, 10, 1],
    [91, 464, 318, 37, 32, .73, 19, 0],
    [92, 477, 345, 42, 43, 1, 16, 2],
    [94, 477, 345, 42, 43, 1, 16, 2],
    [96, 483, 385, 46, 51, 1.08, 22, 8],
    [99, 477, 461, 40, 44, .91, 25, 14],
    [103, 442, 518, 24, 29, .46, 22, 10],
    [106, 421, 488, 12, 15, .1, 15, 3],
    [112, 406, 406, -2, -9, -.22, -9, 6],
    [120, 401, 395, 0, 0, 0, 0, 2]]);
  // Azimut du bras, de l'avant-bras, de la pointe, des deux segments du bras libre et de la crinière.
  const action = curve([[0, 162, 140, 117, 56, -8, 0],
    [9, 162, 155, 126, 60, -25, -7],
    [17, 172, 140, 140, 46, 0, 11],
    [22, 176, 168, 152, 34, -23, -18],
    [29, 161, 142, 128, 56, -13, -5],
    [36, 137, 123, 100, 66, -34, 11],
    [46, 153, 132, 108, 58, -16, -6],
    [53, 159, 145, 121, 63, -29, 1],
    [59, 178, 160, 143, 54, -8, 4],
    [66, 188, 166, 156, 26, -18, 14],
    [71, 202, 183, 172, 22, -19, 16],
    [77, 201, 176, 178, 31, -13, -8],
    [82, 196, 171, 182, 32, -14, -20],
    [85, 195, 174, 183, 35, -19, -17],
    [87, 196, 177, 185, 44, -24, -13],
    [88, 210, 188, 186, 55, -11, -8],
    [89, 242, 219, 204, 82, 16, -7],
    [90, 285, 253, 239, 123, 101, -1],
    [91, 336, 318, 308, 163, 151, 8],
    [92, 382, 367, 363, 180, 158, 18],
    [94, 382, 367, 363, 180, 158, 18],
    [96, 407, 398, 394, 176, 159, 31],
    [99, 442, 431, 433, 152, 125, 36],
    [103, 479, 463, 462, 50, -23, 25],
    [106, 502, 486, 469, 38, -29, 11],
    [112, 524, 507, 481, 57, -27, -16],
    [120, 522, 500, 477, 56, -8, 0]]);
  // Cuisse, tibia, pied pour chaque jambe. L'angle arrière de 176° ramène le talon près du bassin.
  const legs = curve([[0, 43, 50, 59, 13, 176, 77],
    [9, 31, 61, 72, 6, 171, 87],
    [17, 27, 79, 91, 9, 167, 90],
    [22, 33, 39, 62, 54, 143, 102],
    [30, 31, 64, 69, 39, 156, 89],
    [36, 22, 83, 92, 3, 179, 73],
    [46, 47, 51, 60, 15, 173, 84],
    [55, 36, 55, 66, 8, 173, 92],
    [64, 9, 69, 71, -9, 185, 69],
    [71, 1, 76, 65, -10, 184, 66],
    [77, 26, 71, 77, 30, 166, 95],
    [81, 41, 62, 87, 72, 141, 121],
    [85, 40, 53, 72, 83, 136, 135],
    [88, 31, 47, 66, 88, 135, 125],
    [92, 12, 44, 59, 90, 144, 122],
    [94, 12, 44, 59, 90, 144, 122],
    [98, 15, 62, 82, 45, 160, 103],
    [103, 1, 80, 54, -10, 183, 73],
    [107, 10, 73, 71, 6, 185, 81],
    [112, 36, 57, 79, 26, 164, 92],
    [120, 43, 50, 59, 13, 176, 77]]);
  const range = curve([[0, 379],
    [10, 364],
    [22, 394],
    [32, 384],
    [44, 352],
    [55, 370],
    [64, 306],
    [71, 269],
    [78, 281],
    [85, 311],
    [87, 342],
    [88, 370],
    [89, 322],
    [90, 243],
    [90.4, 248],
    [91, 252],
    [91.4, 252],
    [92, 242],
    [94, 242],
    [96, 307],
    [98, 201],
    [100, 165],
    [103, 175],
    [106, 252],
    [111, 344],
    [120, 379]]);
  const swingAngle = curve([[0, 195], [85, 195], [87, 201], [88, 210], [89, 229], [90, 265], [91, 311], [92, 361], [94, 361], [95, 374], [96, 390], [97, 402], [98, 412], [99, 421], [103, 430], [120, 195]]);
  // La pointe, la traînée et les étincelles suivent la même ellipse dans le cadre fixe.
  const arcX = 379, arcY = 414, radiusX = 420, radiusY = 310;
  const arcPoint = (a, offset = 0) => [arcX + (radiusX + offset) * cos(a * R), arcY + (radiusY + offset) * sin(a * R)];

  function pose(t, special = false) {
    const [x, y, waist, chest, yaw, head, gape] = trunk(t),
      [upper, fore, startEdge, out, free, flow] = action(t),
      [thigh, shin, toe, far, calf, heel] = legs(t);
    // Recentrer l'élan sur le socle et laisser passer la lame au-dessus de la tête.
    // Le bassin reste immobile sur les trois poses de l'impact.
    const approach = special ? 20 * windowed(t, 0, 9, 55, 66) : 0;
    const swing = 80 * windowed(t, 51, 66, 83, 91) - 70 * windowed(t, 87, 92, 96, 103);
    const dip = 100 * windowed(t, 79, 89, 94, 99) + 45 * windowed(t, 79, 89, 90, 92);
    const hip = [x + approach + swing, y + dip],
      rib = shift(hip, 4, -47, waist);
    const neck = shift(rib, 31 - 13 * abs(yaw), -58, chest),
      jaw = shift(neck, 28, -14, head);
    const crest = shift(neck, 19, -48, head);
    // Les épaules passent chacune de l'autre côté du sternum pendant la torsion.
    const sh = shift(rib, -25 + 43 * yaw, -61 + 20 * yaw, chest),
      el = polar(sh, 95.5, upper),
      hand = polar(el, 58.05, fore);
    const off = shift(rib, 18 - 32 * yaw, -40 - 6 * yaw, chest),
      crook = polar(off, 82.62, out),
      palm = polar(crook, 58.94, free);
    const knee = polar(hip, 101.91, thigh),
      ankle = polar(knee, 109.23, shin);
    const seat = shift(hip, 6, -1),
      back = polar(seat, 131.24, far),
      foot = polar(back, 185.46, calf);
    const charge = windowed(t, 59, 76, 97, 104);
    let edge = startEdge,
      dx = cos(edge * R),
      dy = sin(edge * R);
    const cap = (u, v, a, b) => abs(v) < .00001 ? 2000 : ((v > 0 ? b : a) - u) / v;
    const left = special ? mix(60, -20, charge) : -220;
    let len = min(range(t)[0], cap(hand[0], dx, left, 965), cap(hand[1], dy, -195, 735));
    let tip = polar(hand, len, edge);
    if (t > 84 && t < 101) {
      const u = windowed(t, 84, 87, 97, 101),
        q = arcPoint(swingAngle(t)[0]);
      tip = [mix(tip[0], q[0], u), mix(tip[1], q[1], u)];
      len = hypot(tip[0] - hand[0], tip[1] - hand[1]);
      edge = atan2(tip[1] - hand[1], tip[0] - hand[0]) / R;
      edge += 360 * round((startEdge - edge) / 360);
    }
    return {
      t,
      hip,
      rib,
      waist,
      chest,
      yaw,
      neck,
      head,
      gape,
      jaw,
      crest,
      flow: flow - 5 * windowed(t, 10, 17, 71, 76) - 13 * windowed(t, 88, 92, 100, 105),
      sh,
      el,
      hand,
      upper,
      fore,
      edge,
      off,
      crook,
      palm,
      out,
      free,
      knee,
      ankle,
      thigh,
      shin,
      toe,
      seat,
      back,
      foot,
      far,
      calf,
      heel,
      charge,
      tip,
      len
    };
  }
  let seed = 783143;
  const rand = () => (seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 4294967296;
  const dust = Array.from({
    length: 162
  }, () => [rand(), rand(), rand(), rand(), rand(), rand()]);
  const colors = ['#c93715', '#ff5e13', '#ff9731', '#ffdb71', '#fff6c1'];
  const base = Array.from({
    length: 120
  }, (_, i) => pose(i, true));

  // Les articulations respirent sur les huit premières poses. Feu, orbite et
  // braises gardent leur sens et leur cadence sur le cycle complet de 120 poses.
  const rest = Array.from({
    length: 120
  }, (_, i) => pose(4 * (1 - cos(2 * T * i / 120))));
  // Bord extérieur de la lame, parcouru en sens inverse. Une rotation
  // complète contient au plus 270 intervalles, deux coordonnées par point.
  const outer = new Float64Array(2 * (270 + 1));

  function paint(c, image, frame, special) {
    const t = special ? frame : 0;
    const a = special ? base[frame] : rest[frame];
    const {
      hip,
      rib,
      waist,
      chest,
      yaw,
      neck,
      head,
      gape,
      jaw,
      crest,
      flow,
      sh,
      el,
      hand,
      upper,
      fore,
      edge,
      off,
      crook,
      palm,
      out,
      free,
      knee,
      ankle,
      thigh,
      shin,
      toe,
      seat,
      back,
      foot,
      far,
      calf,
      heel,
      charge,
      len
    } = a;
    const phi = frame * T / 120,
      flick = j => j + frame % 15;
    const leap = windowed(t, 72, 81, 88, 96),
      slam = windowed(t, 99, 103, 104, 111),
      cut = windowed(t, 88.8, 91.85, 94, 100);
    const impact = windowed(t, 91.5, 92, 93.5, 97);
    // Même cadrage au repos et pendant toute la frappe.
    c.save();
    c.translate(-24, -56);
    c.scale(1.352, 1.352);
    c.translate(-380, -687);
    c.imageSmoothingEnabled = true;
    function part(idx, [x, y], angle = 0, sx = 1, sy = sx, alpha = 1) {
      if (alpha <= 0) return;
      const [l, v, w, h, i, j, d, e] = rects[idx];
      c.save();
      c.translate(x, y);
      c.rotate(angle * R);
      c.scale(sx, sy);
      c.globalAlpha *= alpha;
      c.drawImage(image, l, v, w, h, i, j, d, e);
      c.restore();
    }
    function glow([x, y], w, h, color, amt) {
      if (amt < .005) return;
      c.save();
      c.translate(x, y);
      c.scale(w, h);
      c.globalAlpha *= amt;
      let g = c.createRadialGradient(0, 0, .03, 0, 0, 1);
      g.addColorStop(0, color);
      g.addColorStop(.25, color + '95');
      g.addColorStop(.66, color + '2f');
      g.addColorStop(1, color + '00');
      c.fillStyle = g;
      c.fillRect(-1, -1, 2, 2);
      c.restore();
    }
    function fill(nodes, col, alpha = 1) {
      if (alpha <= 0) return;
      c.save();
      c.globalAlpha *= alpha;
      c.fillStyle = col;
      c.beginPath();
      c.moveTo(...nodes[0]);
      for (let j = 1; j < nodes.length; j++) c.lineTo(...nodes[j]);
      c.closePath();
      c.fill();
      c.restore();
    }
    // Même quadrilatère et même reflet pour chaque braise, sans tableau
    // de sommets temporaire ni recalcul de la direction pour chaque sommet.
    function spark([x, y], dir, s, l, col, alpha) {
      if (alpha <= 0) return;
      const dx = cos(dir * R), dy = sin(dir * R);
      const baseAlpha = c.globalAlpha;
      c.globalAlpha = baseAlpha * alpha;
      c.fillStyle = col;
      c.beginPath();
      c.moveTo(x + s * dx, y + s * dy);
      c.lineTo(x - s * dy, y + s * dx);
      c.lineTo(x - l * dx, y - l * dy);
      c.lineTo(x + s * dy, y - s * dx);
      c.closePath();
      c.fill();
      if (s > 2.5) {
        c.globalAlpha = baseAlpha * alpha * .8;
        c.fillStyle = '#fff6be';
        c.beginPath();
        c.moveTo(x, y);
        c.lineTo(x - s * dy, y + s * dx);
        c.lineTo(x - l * .5 * dx, y - l * .5 * dy);
        c.closePath();
        c.fill();
      }
      c.globalAlpha = baseAlpha;
    }
    const P = [426, 687];
    glow(P, 318, 54, '#2b1023', .86);
    glow(P, 232, 96, '#ff4406', .53 + .22 * slam);
    part(flick(45), P, 0, 1.08 + slam * .28, 1 + slam * .82 + .32 * leap + .1 * cos(9 * phi));
    for (let i = 0; i < 48; i++) {
      let [r, b, d, w, h, k] = dust[i],
        u = (r + (i % 3 + 1) * frame / 120) % 1;
      spark([425 + (b - .5) * 410 + 18 * cos(u * 5 + k * 6) + 35 * u * u, 674 - u * (70 + 235 * d)], -79 + 14 * k, 1.2 + w * 3, 2 + 9 * h, colors[i % 5], sin(u * PI));
    }
    // Bras libre. La flamme et toutes les braises de son orbite sont référencées à la paume.
    const spin = phi / R * 4 + 32 * sin(3 * phi) + 90 * windowed(t, 58, 80, 89, 108);
    const orb = .52 + .052 * sin(6 * phi) + .07 * leap - .105 * cut;
    glow(palm, 102, 102, '#fc4900', .32 + .14 * leap);
    part(flick(60), palm, spin, orb);
    part(4, off, out - 51.88);
    part(5, crook, free + 14.74);
    glow(palm, 37, 35, '#ff6502', .76);
    // Une mèche reste dans le creux de la main pendant que la couronne tourne autour.
    c.save();
    c.translate(...palm);
    c.rotate(spin * R);
    c.scale(orb / .52, orb / .52);
    const v = sin(phi * 16) * 3;
    fill([[-6, 1], [0, -8], [11, -8 + v], [21, -16], [18, -8], [32, -9], [43, -23], [37, -3], [25, 3], [16, 1], [7, 10], [-3, 7]], '#d5440b', .86);
    fill([[-4, 0], [4, -6], [13, -4], [26, -10], [21, -2], [34, -3], [27, 1], [14, 0], [5, 7]], '#ffac1c');
    fill([[-2, 1], [8, -3], [18, -3], [10, 0], [3, 4]], '#fff9cd');
    c.restore();
    for (let i = 0; i < 12; i++) {
      let [r, b, d, w, h] = dust[52 + i],
        u = (r + frame / 30) % 1,
        q = spin + 135 * d + u * 52 - 86;
      spark(polar(palm, (84 + 18 * b + 21 * u) * orb, q), q + 90, 1.3 + w * 2.7, 5 + 8 * h, colors[i % 4 + 1], sin(u * PI));
    }
    part(13, foot, heel - 77);
    part(12, back, calf - 175.98);
    part(11, seat, far - 12.77);
    part(0, hip, waist);
    part(1, rib, chest, 1 - .115 * abs(yaw), 1);
    part(10, ankle, toe - 59);
    part(9, knee, shin - 49.46);
    part(8, hip, thigh - 42.61);
    // En gros plan, orienter la crinière et ses braises sous le bord supérieur.
    const wind = flow - head * .13 + 3 * sin(phi * 6) - 21;
    glow(crest, 171, 126, '#ff4203', .44 + .25 * leap);
    part(flick(15), crest, wind, 1 + .07 * sin(8 * phi) + .045 * cut, 1 + .06 * sin(7 * phi));
    part(3, jaw, head + gape);
    part(2, neck, head);
    glow(jaw, 80, 59, '#ff6603', .22 + gape * .021);
    for (let i = 0; i < 26; i++) {
      let [r, b, d, w, h] = dust[70 + i],
        u = (r + 4 * frame / 120) % 1;
      const ang = wind + 198 + 31 * b;
      let p = polar(crest, 100 + u * (163 + d * 202), ang);
      spark(p, ang, 1.2 + h * 3, 7 + 11 * w, colors[i % 4], sin(u * PI));
    }
    part(6, sh, upper - 162.32);
    part(7, el, fore - 137.8);
    part(14, sh, 15 + .38 * chest, .64, .65, .96);
    const burn = 1 - charge;
    const strength = 1 - .28 * charge;
    part(flick(30), hand, edge - 117.8, strength * (.98 + .11 * sin(5 * phi)), len / 415, burn);
    glow(hand, 102, 107, '#ff4605', .44 + .17 * charge);
    if (charge > .002) {
      c.save();
      c.translate(...hand);
      c.rotate(edge * R);
      const poly = (q, col, opacity = 1) => fill(q.map(([x, y]) => [x * len, y]), col, opacity);
      const heat = 1 + .09 * sin(12 * phi) + impact * .15;
      c.scale(.43 + .57 * charge, heat * charge);
      c.globalAlpha *= charge;
      poly([[-.06, -6], [.1, -40], [.21, -69], [.2, -54], [.38, -83], [.33, -64], [.51, -71], [.46, -59], [.64, -59], [.71, -48], [.84, -33], [.96, -8], [1, 0], [.82, 21], [.61, 35], [.27, 43], [.06, 22]], '#150916');
      poly([[.03, -7], [.18, -50], [.17, -40], [.3, -60], [.26, -41], [.56, -58], [.72, -43], [.63, -39], [.83, -29], [1, 0], [.6, 32], [.14, 25]], '#070411');
      poly([[.03, 17], [.17, -11], [.31, -27], [.26, -38], [.42, -27], [.59, -32], [.75, -19], [.65, -22], [.84, -8], [.63, -13], [.58, -24], [.35, -15], [.29, -22], [.22, -9]], '#302035');
      poly([[.15, -29], [.21, -43], [.37, -50], [.28, -46], [.42, -53], [.31, -40], [.26, -36], [.25, -42]], '#7c2223');
      poly([[.13, 13], [.46, -11], [.5, -4], [.59, -9], [.73, 2], [.52, -2], [.47, -1], [.48, -7]], '#d0380d');
      poly([[.32, -65], [.42, -79], [.5, -75], [.44, -73], [.49, -70], [.43, -74]], '#f33c0a');
      poly([[.48, -62], [.68, -55], [.76, -46], [.91, -22], [.75, -40], [.66, -52]], '#842125');
      poly([[.01, 8], [.17, 26], [.39, 29], [.66, 23], [.88, 9], [1, 0], [.78, 29], [.52, 42], [.25, 44], [.08, 28]], '#512035');
      poly([[.02, 13], [.15, 30], [.4, 39], [.71, 28], [.9, 12], [1, 0], [.87, 21], [.65, 38], [.4, 45], [.18, 40]], '#ff4804');
      poly([[.06, 19], [.23, 37], [.41, 40], [.6, 36], [.8, 24], [1, 0], [.82, 25], [.64, 38], [.4, 44], [.2, 38]], '#ffdb80');
      poly([[.29, 33], [.43, 33], [.76, 21], [.96, 6], [.79, 22], [.52, 34]], '#ec5a19');
      poly([[.51, 42], [.76, 29], [1, 0], [.8, 29], [.62, 39]], '#fff9cb');
      c.restore();
      glow(hand, 102, 108, '#ff6303', .63 * charge);
      c.save();
      c.translate(...hand);
      c.rotate(edge * R);
      c.globalAlpha *= charge;
      fill([[-29, 0], [-13, -7], [-14, -19], [0, -11], [28, -22], [9, -4], [44, -8], [7, 3], [29, 18], [1, 8], [-4, 24], [-11, 6]], '#ed4203');
      fill([[-27, -2], [2, -7], [19, -15], [3, -2], [27, 0], [4, 2], [-1, 13], [-5, 4]], '#ffad20');
      fill([[-15, -2], [1, -4], [13, -1], [0, 2]], '#fffcd7');
      c.restore();
      // Fissures brûlantes le long de la lame.
      for (let i = 0; i < 16; i++) {
        const [r, b, d, w, h] = dust[102 + i],
          u = (r + 6 * t / 120) % 1,
          q = polar(hand, len * (.08 + .80 * u), edge);
        spark(polar(q, (45 + 52 * b) * sin(u * PI), edge - 90), edge - 13 + 16 * h, 1.8 + w * 2.7, 7 + 16 * d, colors[i % 4], sin(u * PI) * charge);
      }
    }
    if (t > 87.3 && t < 98) {
      // La traînée parcourt l'ellipse de la pointe. Le tracé se résorbe même pendant l'arrêt.
      let stop = swingAngle(t)[0];
      let tail = 201 + max(0, t - 91.3) ** 2 * 4.5;
      const strength = ease((t - 87.3) / 1.8) * ease((98 - t) / 2.8);
      function ribbon(o, w, col, alpha, offset = 0, trim = 0) {
        const j0 = tail + offset * 25, j1 = stop - trim * 41;
        if (j1 <= j0) return;
        const n = Math.ceil((j1 - j0) * .75);
        c.save();
        c.globalAlpha *= alpha * strength;
        c.fillStyle = col;
        c.beginPath();
        for (let j = 0; j <= n; j++) {
          const v = j / n, angle = mix(j0, j1, v) * R;
          const x = cos(angle), y = sin(angle), width = sin(PI * v) ** .87;
          c.lineTo(arcX + (radiusX + o * width) * x, arcY + (radiusY + o * width) * y);
          outer[2 * j] = arcX + (radiusX + (o + w) * width) * x;
          outer[2 * j + 1] = arcY + (radiusY + (o + w) * width) * y;
        }
        for (let j = 2 * n; j >= 0; j -= 2) c.lineTo(outer[j], outer[j + 1]);
        c.closePath();
        c.fill();
        c.restore();
      }
      ribbon(-114, 136, '#7f1724', .36);
      ribbon(-93, 93, '#28102a', .91);
      ribbon(-68, 68, '#080514', .98);
      ribbon(-9, 12, '#de310a', 1);
      ribbon(-5, 7, '#ffb853', 1);
      ribbon(-3, 4, '#ffffce', .96, .82);
      ribbon(14, 3, '#ff7810', .98, .49, .24);
      ribbon(-100, 5, '#fd4905', .89, .79, .05);
      ribbon(-125, 3, '#ffad18', .76, 1.57, .55);
      ribbon(-49, 8, '#3b1b2c', 1, .98, .14);
      for (let i = 0; i < 32; i++) {
        let [u, b,, w,, k] = dust[126 + i],
          dir = mix(tail, stop, u);
        spark(arcPoint(dir, 16 + k * 31), dir + 62, 1.5 + 3 * w, 11 + 19 * b, colors[i % 4], strength * sin(u * PI));
      }
    }
    if (t >= 91.7 && t < 99) {
      const p = base[92].tip,
        age = t - 92;
      glow(shift(p, -26, 0), 94, 141, '#ff5a04', .96 * impact);
      c.save();
      c.translate(...p);
      c.rotate(-.27 + age * .04);
      c.scale(impact, impact);
      fill([[-161, 0], [-16, -12], [-4, -27], [0, -129], [7, -23], [21, -8], [60, 0], [18, 10], [5, 18], [0, 134], [-8, 21], [-16, 8]], '#fe6701');
      fill([[-93, 0], [-11, -6], [0, -89], [6, -8], [57, 0], [8, 6], [0, 89], [-6, 8]], '#ffffd9');
      c.restore();
      for (let i = 0; i < 46; i++) {
        const [, b, d, v, k] = dust[i + 48],
          j = age + .27,
          dx = -49 * b - 2,
          dy = 99 * d - 37;
        const q = [p[0] + j * dx, p[1] + j * dy + 1.6 * j * j];
        spark(q, atan2(dy + j * 3, dx) / R, 1.5 + k * 5, 7 + 17 * v, i % 4 ? colors[i % 5] : '#1d1025', clip((6.2 - j) / 3) * clip((778 - q[1]) / 75));
      }
    }
    for (let m of [19, 74, 102]) {
      let age = t - m;
      if (age < 0 || age > 15) continue;
      for (let i = 0; i < 36; i++) {
        const [w, b, d, v] = dust[4 + i],
          dx = (b - .5) * 50,
          dy = -42 * d - 11;
        const q = [423 + (b - .5) * 210 + age * dx, 674 + age * dy + 2.55 * age * age];
        if (q[1] > 693) continue;
        spark(q, atan2(dy + 5.1 * age, dx) / R, 2 + 6 * w, 13 + 17 * v, i % 3 ? colors[i % 4 + 1] : '#200f25', clip((15 - age) / 5));
      }
    }
    c.restore();
  }
  return paint;
}
