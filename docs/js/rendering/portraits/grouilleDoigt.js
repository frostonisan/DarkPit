// Unités de l'illustration (en pixels), horloge en secondes.
const W = 296, H = 220, FPS = 25;
const { sin, cos, min, max, abs, round, exp } = Math;
const sat = x => min(1, max(0, x)),
  mix = (x, y, k) => x + (y - x) * k;

function smoothstep(a, b, x) {
  const k = sat((x - a) / (b - a));
  return k * k * (3 - 2 * k);
}
const pulse = (t, a, b, c) => t < b ? smoothstep(a, b, t) : smoothstep(c, b, t);

// Tangentes communes entre les repères, sans dépassement aux changements de sens.
function ease(t, k) {
  const last = k.length - 2;
  if (t <= k[0]) return k[1];
  if (t >= k[last]) return k[last + 1];
  let i = 0;
  while (k[i + 2] < t) i += 2;
  const slope = j => (k[j + 3] - k[j + 1]) / (k[j + 2] - k[j]);
  function tangent(j) {
    if (j === 0 || j === last) return 0;
    const a = slope(j - 2),
      b = slope(j);
    return a * b > 0 ? 2 * a * b / (a + b) : 0;
  }
  const span = k[i + 2] - k[i],
    p = (t - k[i]) / span;
  return mix(k[i + 1], k[i + 3], p * p * (3 - 2 * p)) + span * p * (1 - p) * ((1 - p) * tangent(i) - p * tangent(i + 2));
}

const spin = (x, y, u, v, a) => {
  const c = cos(a),
    b = sin(a);
  return [u + (x - u) * c - (y - v) * b, v + (x - u) * b + (y - v) * c];
};

// L'ongle avance quand la queue est en appui. Au retour, la pulpe tire la queue.
// Départ, corps ramassé, fin du transfert, abscisse et profondeur des appuis.
const strides = [
  [.23, .79, 1.30, 13.4, 2.8, -1.7, 1],
  [1.32, 1.68, 2.13, 22.0, -1.6, 2.6, -1],
  [2.83, 3.30, 3.73, 1.0, -2.0, -2.5, 1],
  [3.83, 4.32, 4.91, -15.0, 2.1, 1.7, -1],
  [5.36, 5.91, 6.43, 0.0, 0.0, 0.0, 1],
];

// Enroulement sur le bord de la pulpe. On intègre la distance entre l'articulation
// et son point de contact au fur et à mesure que le doigt pivote.
function pose(f, model) {
  const x0 = 69,
    y0 = 196,
    px = 115,
    py = 166,
    dx = 188,
    dy = 176;
  const [P, Q] = spin(px, py, x0, y0, -f.flex);
  const a0 = Math.atan2(dy - py, dx - px);
  const angle = Math.asin((dy - f.lift - Q) / Math.hypot(dx - px, dy - py)) - a0;
  const [cx, cy] = spin(dx, dy, px, py, angle);
  const U = cx + P - px,
    V = cy + Q - py;
  let contact = .95;
  for (const [x, y] of model.edge) {
    const h = Math.hypot(x, y);
    if (h + V >= 199) contact = min(contact, Math.asin(sat((199 - V) / h)) - Math.atan2(y, x));
  }
  const roll = contact * (23 + f.lift * .5);
  return {
    x0,
    y0,
    px,
    py,
    dx,
    dy,
    P,
    Q,
    U,
    V,
    angle,
    contact,
    shorten: dx - U + roll
  };
}

function maxLift(model, run) {
  let low = 0,
    high = 24;
  for (let j = 0; j < 20; j++) {
    const lift = (low + high) * .5;
    if (pose({
      flex: lift * .0115,
      lift
    }, model).shorten < run) low = lift;
    else high = lift;
  }
  return (low + high) * .5;
}

function stride(t, model) {
  if (!model.lifts) {
    // Les cinq amplitudes dépendent du contour de cette texture et de ses appuis.
    model.lifts = new Map();
    let last = 0;
    for (const [,,, mark] of strides) {
      model.lifts.set(mark, maxLift(model, abs(mark - last)));
      last = mark;
    }
  }
  let x = 0,
    back = 0,
    front = 0;
  for (const [a, b, c, to, backEnd, frontEnd, side] of strides) {
    if (t < a) break;
    if (t >= c) {
      x = to;
      back = backEnd;
      front = frontEnd;
      continue;
    }
    const forward = to > x,
      folding = t < b;
    const rearMoves = folding === forward;
    const m = forward ? [a, b, b, c] : [b, c, a, b];
    const r = (t - m[0]) / (m[1] - m[0]),
      h = (t - m[2]) / (m[3] - m[2]);
    const p = folding ? (t - a) / (b - a) : (c - t) / (c - b);
    const v = smoothstep(0, 1, p),
      skew = 4 * v * (1 - v);
    const height = model.lifts.get(to);
    const flex = .0115 * height * (v + (folding ? .078 : -.068) * skew);
    const lift = height * (v - (folding ? .043 : -.054) * skew);
    const arch = pose({ flex, lift }, model);
    const root = rearMoves ? min(x, to) + arch.shorten : forward ? to : x;
    const heel = pulse(r, .045, .53, .976),
      toe = pulse(h, .025, .60, .965);
    return {
      flex,
      lift,
      root,
      raise: toe * (forward ? .105 : .084),
      rearZ: mix(back, backEnd, smoothstep(0, 1, r)),
      frontZ: mix(front, frontEnd, smoothstep(0, 1, h)),
      lateral: side * (2.56 * v + 1.32 * sin(r * Math.PI) * heel),
      heel,
      dir: forward ? 1 : -1,
      phase: (t - a) / (c - a)
    };
  }
  return {
    root: x,
    flex: 0,
    lift: 0,
    raise: 0,
    rearZ: back,
    frontZ: front,
    lateral: 0,
    heel: 0,
    dir: 1,
    phase: 0
  };
}

function crawl(t, model) {
  const f = stride(t, model);
  const test = pulse(t, 2.13, 2.46, 2.80);
  const recoil = pulse(t, 2.58, 2.735, 2.96);
  const rest = pulse(t, 4.89, 5.11, 5.38);
  f.flex += .042 * test + .022 * rest;
  f.lift += 4.2 * test + 2.6 * rest;
  f.raise += .227 * test + .064 * recoil;
  f.t = t;
  f.waves = [
    [.01, .88, 1.0],
    [.88, .655, .84],
    [1.36, .74, .72],
    [2.09, .76, .53],
    [2.67, .82, 1.02, -1],
    [3.58, .91, .89, -1],
    [4.57, .82, .62, -1],
    [5.06, .92, 1.0],
    [5.80, .674, .51],
  ];
  return f;
}

// La trajectoire au sol serpente légèrement avec un retard entre les deux appuis.
function ground(f, u) {
  const a = smoothstep(0, 1, u);
  const bow = sin(Math.PI * u);
  return mix(f.rearZ, f.frontZ, a) + bow * f.lateral * cos(Math.PI * (u - f.phase));
}

function groundMap(f, levels) {
  if (f.root === undefined) return;
  for (let i = 0; i < W; i++) levels[i] = ground(f, sat((i - f.root - 32) / 218));
  return levels;
}

// Repos, repli, double tapotement puis progression latérale.
function motion(frame, model) {
  if (frame >= 250) return crawl((frame - 250) / FPS, model);
  if (frame < 104) {
    const t = frame / FPS;
    const first = pulse(t, .32, .94, 1.84),
      second = pulse(t, 2.1, 2.62, 3.55);
    return {
      waves: [[.016, 1.03, 1], [.89, .83, .62], [1.97, .94, .89], [2.81, .94, .57]],
      t,
      flex: .132 * first + .053 * pulse(t, 1.29, 1.59, 2.14) + .104 * second + .046 * pulse(t, 2.97, 3.39, 4.14),
      lift: 7.6 * pulse(t, .49, 1.12, 2.14) + 1.2 * pulse(t, 1.37, 1.84, 2.19) + 5.42 * pulse(t, 2.21, 2.83, 3.93),
      raise: 0
    };
  }
  if (frame < 174) {
    const t = (frame - 104) / FPS;
    const bend = ease(t, [0, 0, .21, .019, .54, .183, .82, .323, 1.07, .364, 1.56, .189, 1.97, .087, 2.41, .016, 2.8, 0]);
    const arch = ease(t, [0, 0, .32, 1.9, .61, 11.3, .96, 27.7, 1.19, 30.5, 1.49, 23.2, 1.94, 10.7, 2.49, .97, 2.80, 0]);
    return {
      t,
      waves: [[0, .875, 1.05], [.608, .83, .69], [1.51, .94, .85]],
      flex: bend,
      lift: arch,
      raise: .033 * pulse(t, 1.48, 1.70, 2.03)
    };
  }
  const t = (frame - 174) / FPS;
  const prep = pulse(t, .19, .80, 1.81),
    after = pulse(t, 1.74, 2.12, 2.9);
  const a = ease(t, [0, 0, .4, 0, .72, .173, .99, .301, 1.043, .31, 1.19, 0, 1.355, 0, 1.55, .18, 1.60, .19, 1.72, 0, 1.8, .014, 1.92, 0]);
  return {
    t,
    waves: [[.014, .95, .87], [.978, .76, .56], [1.73, .941, .82]],
    flex: .093 * prep + .072 * after,
    lift: 9.33 * pulse(t, .23, .935, 1.31) + 4.8 * pulse(t, 1.265, 1.565, 1.88) + 3.55 * pulse(t, 1.78, 2.22, 2.952),
    raise: a
  };
}

// Les limites suivent les plis de la texture du Grouille-Doigt, depuis la pointe.
const folds = [26, 38, 54, 64, 74, 84, 98];
const lag = [0, .150, .294, .437, .565, .681];
const contraction = [.235, .356, .328, .278, .210, .133];
const mass = [.079, .121, .094, .084, .057, .032];

function metameres(f) {
  const strain = [],
    heights = [],
    belly = [],
    active = [],
    lengths = [],
    pos = [26];
  let shortening = 0;
  for (let i = 0; i < 6; i++) {
    let force = 0,
      release = 0;
    for (const [at, span, amp, direction] of f.waves) {
      const u = (f.t - at) / span - (direction === -1 ? lag[5] - lag[i] : lag[i]);
      const power = amp * pulse(u, 0, .20, .536);
      force += power;
      release += amp * pulse(u, .454, .578, .683);
    }
    const len = folds[i + 1] - folds[i];
    lengths[i] = len;
    active[i] = force;
    strain[i] = contraction[i] * (force - .13 * release);
    shortening += strain[i] * len;
  }
  // Les anneaux au repos s'étirent légèrement, les autres gagnent en épaisseur.
  for (let i = 0; i < 6; i++) {
    const k = 1 - strain[i] + shortening * .62 / 72;
    pos[i + 1] = pos[i] + lengths[i] * k;
    heights[i] = 1 / Math.sqrt(k) - 1 + mass[i] * active[i];
    belly[i] = active[i] * [0, .85, 1.45, 1.34, .74, .18][i];
  }
  const raw = [],
    ring = [];
  for (let x = 0; x <= 118; x += 2) {
    let i = 0;
    while (i < 5 && x > folds[i + 1]) i++;
    const u = sat((x - folds[i]) / lengths[i]);
    const l = max(0, i - 1),
      r = min(5, i + 1);
    const gate = smoothstep(26, 35, x) * smoothstep(101, 77, x);
    const bump = sin(Math.PI * u) ** 2;
    const interpolate = a => mix(a[i], u < .5 ? a[l] : a[r], .5 * smoothstep(.5, 0, min(u, 1 - u)));
    const shift = x > 98 ? (pos[6] - 98) * smoothstep(118, 98, x) : mix(pos[i], pos[i + 1], u) - x;
    const thick = gate * (interpolate(heights) + bump * .044 * active[i]);
    raw[x] = [shift * smoothstep(26, 34, x), thick, interpolate(belly) * gate];
  }
  // Le tissu voisin accompagne chaque repli. La pointe et le dernier appui restent fixés.
  for (let x = 0; x <= 118; x += 2) {
    const sample = d => raw[min(118, max(0, x + d))];
    const spread = k => (sample(-6)[k] + 4 * sample(-4)[k] + 7 * sample(-2)[k]
      + 10 * sample(0)[k] + 7 * sample(2)[k] + 4 * sample(4)[k] + sample(6)[k]) / 34;
    const lock = smoothstep(26, 34, x) * smoothstep(118, 109, x);
    ring[x] = [mix(raw[x][0], spread(0), .53) * lock, spread(1) * lock, spread(2) * lock];
  }
  return ring;
}

// Les trois segments sont solidaires. La phalange distale se pose sur la pulpe.
// Le contour réel détermine l'angle de contact avec le sol.
function skeleton(f, model) {
  const { x0, y0, px, py, dx, dy, P, Q, U, V, angle, contact } = pose(f, model);
  const end = contact - f.raise;
  const c0 = cos(-f.flex),
    s0 = sin(-f.flex),
    c1 = cos(angle),
    s1 = sin(angle),
    c2 = cos(end),
    s2 = sin(end);
  const ring = metameres(f);
  function vertex(x, y) {
    let X = x,
      Y = y;
    if (x > 65) {
      const u = x0 + c0 * (x - x0) - s0 * (y - y0),
        v = y0 + s0 * (x - x0) + c0 * (y - y0);
      const w = P + c1 * (x - px) - s1 * (y - py),
        z = Q + s1 * (x - px) + c1 * (y - py);
      const a = smoothstep(66, 107, x),
        b = smoothstep(86, 144, x),
        d = smoothstep(162, 213, x);
      X = mix(x, mix(u, w, b), a);
      Y = mix(y, mix(v, z, b), a);
      if (d > 0) {
        X = mix(X, U + c2 * (x - dx) - s2 * (y - dy), d);
        Y = mix(Y, V + s2 * (x - dx) + c2 * (y - dy), d) + .10 * f.lift * 4 * d * (1 - d) * smoothstep(170, 198, y);
      }
    }
    if (x <= 118) {
      const [shift, thick, pad] = ring[x];
      const grip = smoothstep(33, 47, x),
        top = smoothstep(200, 184, y);
      X += shift * (grip * .66 + top * .34);
      Y -= thick * max(0, 199 - y) * smoothstep(144, 168, y) + pad;
    }
    Y = min(max(199, y), Y);
    if (f.root !== undefined) {
      const u = sat((X - 32) / 218);
      // Le dernier anneau se ramène d'abord, puis les autres se resserrent.
      const rear = smoothstep(98, 35, x) * f.heel;
      X += f.root + f.dir * 2.15 * rear;
      Y += ground(f, u) - rear * 1.35;
    }
    return [X, Y, x, y];
  }
  return vertex;
}

// Du sol à la posture debout. Les repères suivent les appuis, les deux plis
// interphalangiens et la pointe de l'ongle dans chaque angle dessiné.
const guides = {
  0: [26, 194, 88, 194, 115, 166, 188, 176, 253, 184],
  1: [41, 194, 95, 194, 119, 162, 195, 170, 257, 190],
  2: [56, 194, 101, 193, 127, 154, 200, 158, 254, 192],
  3: [65, 194, 106, 191, 133, 145, 204, 147, 247, 191],
  4: [71, 194, 107, 189, 136, 137, 208, 142, 234, 189],
  5: [74, 194, 108, 187, 136, 131, 208, 138, 217, 189],
  6: [76, 194, 109, 186, 135, 125, 206, 137, 199, 190],
  7: [76, 194, 108, 186, 134, 120, 199, 141, 181, 191],
  8: [77, 194, 108, 186, 132, 117, 193, 145, 168, 190],
  9: [77, 194, 108, 186, 131, 116, 188, 150, 159, 191],
  10: [77, 194, 108, 186, 131, 117, 190, 144, 167, 191],
  23: [77, 194, 108, 186, 132, 118, 193, 134, 186, 182],
  24: [75, 194, 108, 187, 131, 120, 201, 122, 201, 166],
  25: [73, 194, 108, 187, 131, 124, 201, 116, 214, 158],
  26: [69, 194, 106, 187, 132, 132, 199, 110, 225, 147],
  27: [67, 194, 104, 188, 132, 140, 196, 108, 236, 132],
  28: [74, 194, 109, 188, 133, 149, 193, 105, 234, 112],
  29: [75, 194, 110, 188, 134, 152, 192, 101, 230, 92],
  30: [76, 194, 110, 188, 136, 154, 188, 94, 222, 72],
  31: [76, 194, 110, 189, 139, 155, 185, 88, 209, 55],
  32: [76, 194, 110, 189, 141, 156, 179, 84, 196, 45],
  33: [75, 194, 110, 189, 141, 156, 173, 81, 181, 39],
  34: [74, 194, 110, 189, 141, 156, 167, 79, 165, 31],
  35: [72, 194, 110, 189, 141, 156, 159, 78, 149, 26],
  36: [70, 194, 109, 189, 141, 156, 153, 78, 137, 25],
  37: [67, 194, 108, 189, 141, 156, 149, 78, 130, 25],
  38: [63, 194, 106, 189, 141, 156, 146, 78, 125, 24],
  59: [68, 194, 107, 189, 141, 156, 149, 78, 142, 24],
  60: [67, 194, 107, 189, 141, 156, 153, 78, 157, 24],
  61: [64, 194, 105, 190, 141, 156, 163, 78, 177, 28],
  62: [61, 194, 102, 190, 140, 156, 172, 83, 194, 36],
  63: [58, 194, 101, 190, 139, 156, 184, 90, 218, 49],
  64: [55, 194, 100, 191, 138, 156, 191, 99, 233, 68],
  65: [54, 194, 99, 191, 137, 155, 198, 111, 247, 85],
  66: [53, 194, 98, 191, 136, 155, 203, 119, 257, 102],
  67: [54, 194, 97, 191, 135, 155, 207, 129, 261, 123],
  68: [55, 194, 97, 191, 133, 154, 207, 136, 261, 144],
  69: [57, 194, 97, 191, 132, 154, 206, 143, 256, 166],
  70: [57, 194, 97, 191, 132, 154, 204, 149, 246, 183],
  71: [56, 194, 97, 191, 132, 155, 203, 153, 243, 192],
  72: [51, 194, 94, 191, 130, 156, 200, 157, 247, 193],
  73: [40, 194, 90, 193, 125, 161, 197, 164, 252, 192],
  74: [31, 194, 89, 194, 119, 164, 192, 170, 254, 189]
};
const upKeys = [
  10, 0, 14, 1, 16, 2, 17.5, 3, 19, 4, 20, 5, 21, 6,
  22, 7, 23.5, 8, 25, 9, 27, 10, 29, 23, 30.5, 24, 32, 25,
  33.5, 26, 35, 27, 36.5, 28, 37.7, 29, 39, 30, 40.25, 31, 41.7, 32,
  43, 33, 44, 34, 45.5, 35, 47, 36, 48.5, 37, 50, 38,
];
const downKeys = [
  1, 38, 5, 59, 7.5, 60, 9, 61, 10.5, 62, 12, 63, 13.4, 64,
  14.7, 65, 16, 66, 17.3, 67, 18.6, 68, 20, 69, 21.3, 70, 23, 71,
  24.5, 72, 26, 73, 28, 74, 31, 0,
];

// Pour une pose intermédiaire, on déplace et oriente localement le dessin le
// plus proche. On ne fond pas deux ongles ou deux silhouettes l'un sur l'autre.
function transitionKeys(times, n) {
  let j = 0;
  while (j + 2 < times.length && n >= times[j + 2]) j += 2;
  if (j + 2 === times.length || n <= times[j]) return [times[j + 1], times[j + 1], 0];
  const u = (n - times[j]) / (times[j + 2] - times[j]);
  return u <= .5 ? [times[j + 1], times[j + 3], u] : [times[j + 3], times[j + 1], 1 - u];
}

function between(id, next, k) {
  if (!k) return (x, y) => [x, y];
  const A = guides[id],
    B = guides[next],
    weights = new Float64Array(5);
  return (x, y) => {
    let a = 0,
      b = 0,
      c = 0,
      d = 0,
      sum = 0;
    for (let j = 0; j < 10; j += 2) {
      const rx = x - A[j],
        ry = y - A[j + 1],
        q = 1 / (rx * rx + ry * ry + 170);
      weights[j / 2] = q * q;
      const w = weights[j / 2];
      sum += w;
      a += w * A[j];
      b += w * A[j + 1];
      c += w * B[j];
      d += w * B[j + 1];
    }
    a /= sum;
    b /= sum;
    c /= sum;
    d /= sum;
    let dot = 0,
      cross = 0;
    for (let j = 0; j < 10; j += 2) {
      const rx = A[j] - a,
        ry = A[j + 1] - b,
        tx = B[j] - c,
        ty = B[j + 1] - d,
        w = weights[j / 2];
      dot += w * (rx * tx + ry * ty);
      cross += w * (rx * ty - ry * tx);
    }
    const [u, v] = spin(x, y, a, b, k * Math.atan2(cross, dot));
    const Y = v + (d - b) * k;
    return [u + (c - a) * k, mix(Y, y, smoothstep(182, 199, y) * smoothstep(150, 105, x))];
  };
}

// Les contractions sont ramenées aux six anneaux visibles de la pose courante.
function ripple(id, f) {
  const ring = metameres(f);
  const a = guides[id][0],
    span = guides[id][2] - a,
    scale = span / 62;
  return (x, y) => {
    if (x < a || y < 141) return [0, 0];
    const xx = (x - a) / scale + 26;
    if (xx > 118) return [0, 0];
    const q = 2 * Math.floor(xx / 2),
      r = min(q + 2, 118),
      p = (xx - q) * .5;
    const shift = mix(ring[q][0], ring[r][0], p),
      thick = mix(ring[q][1], ring[r][1], p),
      pad = mix(ring[q][2], ring[r][2], p);
    const mask = smoothstep(144, 171, y) * smoothstep(118, 101, xx);
    return [shift * (smoothstep(33, 47, xx) * .66 + smoothstep(200, 184, y) * .34) * mask * scale, -(thick * min(26, max(0, 199 - y)) * .92 + pad) * mask];
  };
}

function standing(f) {
  const t = f.t;
  // Transfert du poids au pli inférieur, le mouvement de l'ongle vient ensuite.
  const low = ease(t, [
    0, 0, .42, -.026, 1.33, .047, 1.92, .025, 2.44, -.008, 3.16, .072,
    3.73, .049, 4.52, -.048, 5.24, -.019, 5.72, .017, 6.36, 0,
  ]);
  const high = ease(t, [
    0, 0, .67, -.032, 1.59, .066, 2.05, .014, 2.67, -.009, 3.42, .115,
    3.72, .085, 4.21, .033, 4.8, -.091, 5.58, .025, 6.36, 0,
  ]);
  const lean = low + (f.settle || 0),
    nod = high + (f.follow || 0);
  const press = 1.30 * pulse(t, .14, .77, 1.76) + .85 * pulse(t, 1.94, 2.36, 2.86)
    + 1.75 * pulse(t, 3.16, 3.65, 4.40) + 1.06 * pulse(t, 4.65, 5.44, 6.32) + (f.weight || 0);
  return (x, y) => {
    let [X, Y] = spin(x, y, 146, 78, nod * smoothstep(104, 54, y));
    [X, Y] = spin(X, Y, 141, 156, lean * smoothstep(186, 126, y));
    X += press * .038 * (x - 140) * smoothstep(190, 157, y) * smoothstep(102, 143, y);
    Y += press * smoothstep(194, 130, y);
    return [X, Y];
  };
}
const watchWaves = [[.04, 1.08, .72], [1.44, .91, .58], [2.28, 1.03, .86], [3.86, .92, .6], [4.8, 1.06, .76]];

// 50 images de montée, 10 pour se stabiliser, 160 de veille et 40 de descente.
function upright(n, skin) {
  let f, keys, move;
  if (n < 50) {
    keys = transitionKeys(upKeys, n);
    f = {
      t: n / FPS,
      waves: [[0, .87, .94], [.68, .73, .60]]
    };
  } else if (n < 60) {
    keys = [38, 38, 0];
    const p = (n - 50) / 10;
    f = {
      t: 0,
      waves: [],
      settle: -.055 * pulse(p, 0, .24, .67) + .012 * pulse(p, .40, .65, 1),
      follow: -.041 * pulse(p, 0, .35, .92),
      weight: 1.55 * pulse(p, 0, .53, 1)
    };
    move = standing(f);
  } else if (n < 220) {
    keys = [38, 38, 0];
    f = {
      t: (n - 60) / FPS,
      waves: watchWaves
    };
    move = standing(f);
  } else {
    keys = transitionKeys(downKeys, n - 220);
    f = {
      t: (n - 220) / FPS,
      waves: [[.014, .96, .59, -1], [.73, .58, .41, -1]]
    };
  }
  const [id, next, k] = keys,
    model = skin(id);
  const map = move || between(id, next, k),
    tail = ripple(id, f);
  function vertex(x, y) {
    const [dx, dy] = tail(x, y),
      [X, Y] = map(x, y);
    return [X + dx, min(max(199, y), Y + dy), x, y];
  }
  return { model, f, vertex };
}

// Rectangles et décalages depuis l’appui. La pose 0 est la seule de la première
// planche. Les autres numéros reprennent les repères du dessin original.
const frames = {
  0: [0, 0, 277, 80, -141, -67],
  1: [1114, 2, 264, 84, -127, -71],
  2: [801, 208, 245, 93, -113, -80],
  3: [259, 392, 226, 101, -103, -88],
  4: [232, 497, 208, 108, -97, -95],
  5: [702, 543, 194, 115, -93, -102],
  6: [197, 737, 190, 120, -91, -107],
  7: [204, 609, 191, 124, -90, -111],
  8: [2, 825, 189, 126, -89, -113],
  9: [391, 786, 187, 128, -89, -115],
  10: [1350, 468, 188, 127, -90, -114],
  23: [900, 551, 188, 126, -91, -113],
  24: [2, 955, 184, 123, -92, -110],
  25: [641, 662, 188, 129, -95, -116],
  26: [2, 560, 198, 133, -99, -120],
  27: [744, 404, 210, 135, -101, -122],
  28: [1227, 327, 196, 137, -93, -124],
  29: [195, 861, 186, 143, -91, -130],
  30: [1092, 594, 179, 157, -91, -144],
  31: [1382, 2, 168, 171, -91, -158],
  32: [1253, 1201, 158, 181, -91, -168],
  33: [1387, 1386, 158, 186, -92, -173],
  34: [1222, 1400, 161, 195, -94, -182],
  35: [1085, 1196, 164, 200, -96, -187],
  36: [177, 1354, 167, 202, -98, -189],
  37: [2, 1284, 171, 201, -101, -188],
  38: [582, 795, 175, 202, -105, -189],
  59: [940, 959, 169, 202, -100, -189],
  60: [358, 1330, 168, 202, -101, -189],
  61: [742, 1093, 169, 198, -104, -185],
  62: [1367, 806, 171, 189, -107, -176],
  63: [444, 606, 193, 176, -110, -163],
  64: [489, 440, 209, 162, -112, -149],
  65: [2, 412, 226, 144, -114, -131],
  66: [517, 214, 244, 125, -115, -112],
  67: [2, 296, 253, 112, -114, -99],
  68: [801, 100, 253, 104, -113, -91],
  69: [1058, 204, 247, 98, -111, -85],
  70: [765, 305, 236, 95, -111, -82],
  71: [507, 343, 233, 93, -112, -80],
  72: [259, 299, 244, 89, -117, -76],
  73: [281, 87, 258, 85, -128, -72],
  74: [563, 2, 272, 81, -137, -68],
};

function surface(height, readPixels = false) {
  const el = document.createElement('canvas');
  el.width = W;
  el.height = height;
  return el.getContext('2d', { willReadFrequently: readPixels });
}
const contactShade = [0, 0, 1, 2, 4, 10, 19, 34, 54, 79, 106, 135, 163, 184];

function readPose(tex, image, id) {
  tex.clearRect(0, 0, W, H);
  const [x, y, w, h, dx, dy] = frames[id];
  tex.drawImage(image, x, y, w, h, 148 + dx, 200 + dy, w, h);
  const rgba = tex.getImageData(0, 0, W, H).data;

  // Sépare la vieille ombre de contact du contour, sans éclaircir les plis.
  for (let y = 186; y < 200 + dy + h; y++) for (let x = 148 + dx; x < 148 + dx + w; x++) {
    const off = (x + y * W) * 4,
      a = rgba[off + 3];
    if (y >= 200) rgba[off + 3] = 0;
    else if (a < 250) {
      const shade = contactShade[y - 186];
      const k = smoothstep(54, 22, rgba[off]);
      rgba[off + 3] = min(255, max(0, (a - k * shade) * 255 / (255 - k * shade)));
      if (rgba[off + 3] < 14) rgba[off + 3] = 0;
    }
  }
  const trim = min(W - 2, 148 + dx + w),
    left = max(2, 148 + dx),
    top = 200 + dy - 1;
  const cells = [];
  for (let y = top; y < 202; y += 4) {
    let a = trim,
      b = left;
    for (let j = y - 1; j < y + 6; j++) for (let i = left; i < trim; i++) {
      if (rgba[4 * (j * W + i) + 3]) {
        a = min(a, i);
        b = max(b, i);
      }
    }
    if (a <= b) cells.push([y, max(left, a - 2), min(trim, b + 3)]);
  }
  const edge = [];
  if (id === 0) for (let i = 206; i < 264; i++) {
    for (let j = 199; j > 163; j--) {
      if (rgba[(j * W + i) * 4 + 3] > 145) {
        edge.push([i - 188, j - 176]);
        break;
      }
    }
  }
  return { id, rgba, cells, edge };
}

// Échantillonnage bilinéaire en alpha prémultiplié. Deux triangles partagent chaque arête.
function triangle(pix, src, A, B, C) {
  const [ax, ay, u, v] = A,
    dx = B[0] - ax,
    dy = B[1] - ay,
    ex = C[0] - ax,
    ey = C[1] - ay;
  const det = dx * ey - dy * ex;
  if (abs(det) < .001) return;
  const i0 = max(0, Math.ceil(min(ax, B[0], C[0]))),
    i1 = min(W - 1, Math.floor(max(ax, B[0], C[0])));
  const j0 = max(0, Math.ceil(min(ay, B[1], C[1]))),
    j1 = min(H - 1, Math.floor(max(ay, B[1], C[1])));
  const du = B[2] - u,
    dv = B[3] - v,
    fu = C[2] - u,
    fv = C[3] - v;
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
    const p = ((i - ax) * ey - (j - ay) * ex) / det,
      q = ((j - ay) * dx - (i - ax) * dy) / det;
    if (p < -.00001 || q < -.00001 || p + q > 1.00001) continue;
    const tx = u + p * du + q * fu,
      ty = v + p * dv + q * fv;
    const x = tx | 0,
      y = ty | 0,
      f = tx - x,
      g = ty - y;
    const r = (x + y * W) * 4,
      l = r + 4,
      m = r + W * 4,
      n = m + 4;
    const a = src[r + 3] * (1 - f) * (1 - g),
      b = src[l + 3] * f * (1 - g),
      c = src[m + 3] * (1 - f) * g,
      d = src[n + 3] * f * g,
      total = a + b + c + d;
    if (total < 1) continue;
    const off = (i + j * W) * 4;
    pix[off + 3] = total;
    for (let k = 0; k < 3; k++) pix[off + k] = (a * src[r + k] + b * src[l + k] + c * src[m + k] + d * src[n + k]) / total;
  }
}

function falloff(z) {
  return 131 * exp(-((z - 16) ** 2) / 35) + 45 * exp(-((z - 15) ** 2) / 4);
}

// L'ombre de contact est calculée sur le contour déformé, au niveau des appuis.
function shadow(c, f, { cast, sh, foot, column, pix, levels: offsets }) {
  const levels = groundMap(f, offsets);
  let left = W,
    right = 0,
    bottom = 0;
  foot.fill(0);
  for (let x = 0; x < W; x++) {
    let depth = -1;
    for (let y = H - 1; y >= 0; y--) {
      if (pix[(y * W + x) * 4 + 3] < 125) continue;
      depth = y;
      break;
    }
    if (depth < 0) continue;
    bottom = max(bottom, depth);
    left = min(left, x);
    right = x;
    foot[x] = exp(-max(0, 198 + (levels?.[x] || 0) - depth) * .087);
  }
  const w = right - left,
    mid = (right + left) * .5;
  const strength = .25 + .11 * exp(-max(0, 199 - bottom) / 25);
  c.save();
  c.translate(mid, 200 + (levels?.[round(mid)] || 0));
  c.scale(17 + w * .5, 12 + .075 * max(0, 200 - bottom));
  const g = c.createRadialGradient(0, 0, 0, 0, 0, 1);
  g.addColorStop(0, 'rgba(9,4,13,' + strength + ')');
  g.addColorStop(.67, 'rgba(10,4,14,' + strength * .54 + ')');
  g.addColorStop(1, 'rgba(12,5,16,0)');
  c.fillStyle = g;
  c.fillRect(-1, -1, 2, 2);
  c.restore();
  for (let i = 0; i < 3; i++) {
    let tot = 0;
    for (let x = -6; x < W; x++) {
      tot += (foot[x + 6] || 0) - (foot[x - 7] || 0);
      if (x >= 0) column[x] = tot / 13;
    }
    foot.set(column);
  }
  for (let y = 0; y < 32; y++) {
    const flat = falloff(y);
    for (let x = 0; x < W; x++) {
      const factor = levels ? falloff(y - levels[x]) : flat;
      const off = (x + y * W) * 4;
      sh.data[off + 3] = factor * foot[x];
    }
  }
  cast.putImageData(sh, 0, 0);
  c.drawImage(cast.canvas, 0, 184);
}

// Tampons de travail propres à chaque fiche. Le portrait gère le chargement et
// la fermeture des deux bitmaps. Seule la pose au sol survit au geste.
export function createRenderer(images) {
  const tex = surface(H, true),
    cast = surface(32);
  const buf = tex.createImageData(W, H),
    pix = buf.data;
  const sh = cast.createImageData(W, 32);
  for (let i = 0; i < sh.data.length; i += 4) {
    sh.data[i] = 12;
    sh.data[i + 1] = 6;
    sh.data[i + 2] = 16;
  }
  const scratch = {
    cast,
    sh,
    pix,
    foot: new Float32Array(W),
    column: new Float32Array(W),
    levels: new Float32Array(W)
  };
  const rest = readPose(tex, images[0], 0);
  let current;
  function skin(id) {
    if (id === 0) return rest;
    if (current?.id !== id) current = readPose(tex, images[1], id);
    return current;
  }
  function draw(c, frame, special) {
    let model, f, vertex;
    if (special) {
      ({ model, f, vertex } = upright(frame, skin));
    } else {
      current = null;
      model = rest;
      f = motion(frame, rest);
      vertex = skeleton(f, rest);
    }
    pix.fill(0);
    for (const [y, l, r] of model.cells) {
      let x = Math.floor(l / 2) * 2,
        a = vertex(x, y),
        b = vertex(x, y + 4);
      while (x < r) {
        x += x < 116 ? 2 : 4;
        const e = vertex(x, y),
          d = vertex(x, y + 4);
        triangle(pix, model.rgba, a, e, b);
        triangle(pix, model.rgba, e, d, b);
        a = e;
        b = d;
      }
    }
    tex.putImageData(buf, 0, 0);
    c.save();
    c.translate(-148, -200);
    c.clearRect(0, 0, W, H);
    shadow(c, f, scratch);
    c.drawImage(tex.canvas, 0, 0);
    c.restore();
  }
  draw.nativeAtlas = true;
  return draw;
}
