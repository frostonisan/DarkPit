// The Dark Pit · Lanceur de jarret
// Adapté du module fourni lanceur-de-jarret.js pour le Codex. Les poses sont partagées,
// la texture et le temps de lecture restent la responsabilité de la vue.
const rects = {
  "sac": [2, 2, 200, 209, 72, 76],
  "fumé": [207, 2, 129, 115, 342, 49],
  "corps": [341, 2, 103, 106, 201, 220],
  "frais": [449, 2, 90, 103, 126, 320],
  "tete": [544, 2, 95, 100, 265, 165],
  "bord": [2, 216, 134, 91, 128, 76],
  "jambon": [141, 216, 78, 89, 131, 332],
  "ceinture": [224, 216, 133, 88, 182, 305],
  "os9": [362, 216, 52, 87, 116, 105],
  "boudin": [419, 216, 93, 70, 118, 54],
  "pilon": [517, 216, 62, 69, 210, 69],
  "cuisseG": [584, 216, 30, 68, 212, 334],
  "molletD": [619, 216, 74, 68, 320, 330],
  "longe": [698, 216, 47, 68, 75, 135],
  "herbes": [2, 312, 60, 67, 161, 0],
  "epaule": [67, 312, 49, 66, 219, 215],
  "rotis": [121, 312, 58, 63, 177, 46],
  "oreille": [184, 312, 71, 62, 225, 192],
  "bouche": [260, 312, 68, 62, 283, 227],
  "os1": [333, 312, 47, 60, 112, 19],
  "brasG": [385, 312, 96, 58, 156, 211],
  "os2": [486, 312, 27, 58, 224, 33],
  "nez": [518, 312, 66, 56, 325, 219],
  "saucisse": [589, 312, 35, 56, 36, 166],
  "piedD": [629, 312, 84, 55, 373, 351],
  "os3": [718, 312, 31, 55, 249, 33],
  "avantD": [2, 384, 38, 54, 390, 211],
  "bout": [45, 384, 76, 54, 369, 248],
  "cuisseD": [126, 384, 74, 53, 277, 316],
  "molletG": [205, 384, 83, 52, 209, 382],
  "os4": [293, 384, 50, 51, 253, 64],
  "pouce": [348, 384, 31, 49, 391, 169],
  "sol": [384, 384, 155, 46, 123, 475],
  "doigt1": [544, 384, 29, 43, 423, 164],
  "piedG": [578, 384, 58, 42, 266, 407],
  "prise": [641, 384, 45, 37, 220, 163],
  "paume": [691, 384, 45, 37, 403, 197],
  "avantG": [2, 443, 77, 35, 153, 189],
  "os7": [84, 443, 40, 34, 91, 78],
  "doigt2": [129, 443, 41, 32, 431, 178],
  "os8": [175, 443, 40, 31, 69, 90],
  "osB": [220, 443, 35, 30, 91, 80],
  "genou": [260, 443, 28, 29, 213, 382],
  "petitOs": [293, 443, 49, 29, 54, 125],
  "doigt3": [347, 443, 39, 27, 438, 189],
  "oeil": [391, 443, 25, 27, 305, 209],
  "biceps": [421, 443, 67, 26, 163, 218],
  "os5": [493, 443, 52, 24, 249, 103],
  "goutte": [550, 443, 13, 23, 424, 286],
  "os6": [568, 443, 31, 22, 252, 130],
  "doigt4": [604, 443, 43, 21, 434, 203]
};
const {
    cos,
    sin,
    atan2,
    hypot,
    min,
    max,
    PI,
    floor,
    acos
  } = Math,
  D = PI / 180,
  T = PI * 2;
const mix = (a, b, f) => a + (b - a) * f,
  clip = t => max(0, min(1, t)),
  ease = t => clip(t) ** 2 * (3 - 2 * clip(t)),
  win = (t, a, b, c, d) => ease((t - a) / (b - a)) * ease((d - t) / (d - c)),
  mod = (t, p) => t - p * floor(t / p);
const add = ([x, y], u, v) => [x + u, y + v],
  aim = ([x, y], d, a) => [x + cos(D * a) * d, y + sin(D * a) * d],
  around = ([x, y], u, v, a) => [x + cos(D * a) * u - sin(D * a) * v, y + sin(D * a) * u + cos(D * a) * v];
const line = (a, b) => [b[0] - a[0], b[1] - a[1]];
const angle = ([x, y]) => atan2(y, x) / D;
const dates = [0, 18, 36, 54, 74, 92, 110, 128, 150];
const high = [62, 78, 59, 98, 65, 84, 66, 111];

function beat(frame) {
  const t = mod(frame, 150);
  let k = 0;
  while (dates[k + 1] <= t) k++;
  const time = dates[k],
    span = dates[k + 1] - time,
    x = t - time,
    phase = x / span,
    a = high[k];
  const air = clip((x - 3) / (span - 6)),
    arc = 4 * air * (1 - air),
    support = min(x, span - x);
  const big = k === 3 || k === 7;
  const rise = support < 3 ? 19 * (support / 3) ** 1.9 : 19 + (a + 7) * arc;
  return {
    t,
    k,
    x,
    phase,
    span,
    time,
    a,
    big,
    air,
    arc,
    rise,
    dy: 61 - rise,
    dx: 10 * cos((k + phase) * PI) - 7 * sin(T * phase) + 5 * sin(T * t / 150)
  };
}
const center = f => {
  let b = beat(f);
  return [254 + b.dx, 333 + b.dy];
};

function body(f) {
  let b = beat(f),
    p = b.phase * T,
    r = beat(f - .99),
    s = beat(f - 2.24);
  const spine = 3.5 + 6.6 * cos(p + .26) - 2.9 * sin(p) - 3.4 * b.arc - 4.9 * b.big * b.arc;
  const belt = 2.4 * sin(p) + 2.58 * cos(PI * f / 18.75);
  const apex = win(b.air, .024, .285, .748, .998);
  const joy = apex * [.26, 1, .12, 1, .28, 1, .08, 1][b.k];
  const turn = apex * (b.big ? .99 : b.k % 2 ? .91 : .08);
  const joyEye = max(win(joy, .49, .82, 1, 1.3), win(b.x, 0, 1, 1.3, 2.77) * .42);
  const neck = 2.1 + 5.25 * cos(p - .6) - 5.8 * sin(p + .2) - 4.5 * b.arc - 3.1 * joy;
  const hip = center(f),
    root = around(hip, 26, -76, spine);
  const head = add(root, -turn * 3, 2.7 * sin(p - .73) - turn * 4);
  const bagAngle = spine * .52 + 5.5 * sin(p - .97) - 4.1 * cos(f * PI / 75);
  const contact = around(hip, -15, -150, spine * .64);
  const bag = [contact[0] - (r.dx - b.dx) * .6, contact[1] + (r.dy - b.dy) * .65 + 2 * cos(p - .35)];
  const kick = win(b.air, .03, .35, .62, .97);
  const flutter = (s.dy - r.dy) * .49 + 5.1 * sin(p - 2.3);
  return {
    ...b,
    hip,
    spine,
    belt,
    head,
    turn,
    neck,
    joy,
    joyEye,
    bag,
    bagAngle,
    kick,
    flutter
  };
}

function IK(a, b, l, m, side = 1) {
  const v = line(a, b),
    d = hypot(...v),
    dir = angle(v),
    theta = acos(min(1, max(-1, (d * d + l * l - m * m) / (2 * d * l)))) / D;
  return aim(a, l * max(1, d / (l + m)), dir + side * theta);
}

function legs(p, side) {
  const rear = side > 0,
    lead = (p.k + 1) % 2 === (rear ? 1 : 0);
  const swing = sin(PI * p.air);
  const mount = rear ? [285, 336] : [228, 344],
    knee0 = rear ? [340, 343] : [230, 395],
    ankle0 = rear ? [384, 383] : [277, 419];
  const l = hypot(...line(mount, knee0)),
    m = hypot(...line(knee0, ankle0));
  const root = add(p.hip, mount[0] - 254, mount[1] - 333);
  const base = p.x < p.span / 2 ? p.time : p.time + p.span;
  const target = [(rear ? 304 : 232) + beat(base).dx, rear ? 491 : 489];
  const sideAngle = rear ? 22 : -18;
  let knee, ankle, sole;
  if (p.x < 3 || p.x > p.span - 3) {
    knee = IK(root, target, l, m, -1);
    ankle = target;
    sole = sideAngle;
  } else {
    const take = p.time + 3,
      landing = p.time + p.span - 3;
    const limb = (t, at) => {
      const r = add(center(t), mount[0] - 254, mount[1] - 333);
      const a = [(rear ? 304 : 232) + beat(at).dx, target[1]];
      let k = IK(r, a, l, m, -1);
      return [angle(line(r, k)), angle(line(k, a))];
    };
    const a = limb(take, p.time),
      b = limb(landing, p.time + p.span);
    const v = p.air,
      up = ease(v / .47) * ease((1 - v) / .53);
    const peak = p.big ? 1 : 0;
    let first = lead ? (rear ? 8 : 7) - 12 * peak : 65 + 14 * sin(PI * v);
    let second = lead ? 34 + 15 * cos(v * PI) - 10 * peak : 127 + 9 * peak + 12 * sin(T * v);
    if (p.k === 0 && !rear) {
      first = 85;
      second = 30;
    }
    if (p.k === 4 && !rear) {
      first = 72;
      second = 54;
    }
    let A = mix(mix(a[0], b[0], ease(v)), first + .7 * cos(T * v), up);
    let B = mix(mix(a[1], b[1], ease(v)), second, up);
    knee = aim(root, l, A);
    ankle = aim(knee, m, B);
    sole = sideAngle + (lead ? -24 - 10 * peak : 43 + 11 * peak) * up + 11 * sin(T * v) * swing;
    if (p.k === 0 && !rear) sole = sideAngle + 17 * up;
  }
  return {
    root,
    knee,
    ankle,
    sole,
    knee0,
    ankle0,
    mount
  };
}

function palm(f) {
  const b = beat(f),
    u = b.x,
    s = b.span;
  const load = win(u, s - 7.9, s - 5.3, s - 4, s - .2);
  const fling = win(u, 0, 4.35, 5.25, 10);
  const uncurl = win(u, 0, 3.8, 5.7, 9.7);
  const out = u >= s - 3.5 ? 1 - ease((u - s + 3.5) / 6.7) : 1 - ease((u + 3.5) / 6.7) + ease((u - s * .435) / (s * .565 - 4.1));
  const z = win(u, s - 4, s - 2.6, s - 2.4, s - .01);
  const x = 406 + 55 * out + b.dx + 8 * sin(PI * clip((u - 3) / (s - 5)));
  const y = 220 + b.dy - 29 * win(u, 0, 2.7, 3.0, 6.6) - 6 * load + 6 * sin(b.phase * T) + 6 * cos(b.phase * T) - 6 * (1 - cos(b.phase * T)) + b.big * (13 * win(u, 2.5, 4.2, s - 5.8, s - 4));
  const wrist = 1 - 18 * fling + 12 * z + 3 * sin(b.phase * T);
  const grab = 1 - win(u, .05, 2.77, s - 4.9, s - 2.3);
  return {
    x,
    y,
    wrist,
    grab,
    fling,
    uncurl
  };
}

function juggle(t, j) {
  let launch = -999,
    stop = 0,
    k0;
  for (let k = j; k < 8; k += 2) {
    let frame = dates[k] + 2.25;
    if (frame > t) frame -= 150;
    if (frame > launch) {
      launch = frame;
      stop = frame + (k === 7 ? 168 : dates[k + 2]) - dates[k] - 6.25;
      k0 = k;
    }
  }
  let a = palm(launch),
    b = palm(stop);
  let scale = j ? .79 : .744;
  const held = t > stop;
  let x,
    y,
    rot,
    u,
    stretch = 0;
  if (held) {
    const g = palm(t);
    const v = (t - stop) / 6.25;
    x = g.x - 2 + 2 * sin(PI * v);
    y = g.y - 38 - 2.3 * j;
    rot = (j ? 20 : -10) + g.wrist * .44 + (j ? 1 : -1) * 10 * sin(v * T);
    u = 1;
    stretch = .04 * sin(PI * v);
  } else {
    u = clip((t - launch) / (stop - launch));
    const height = (a.y + b.y) * .5 - 38 - (k0 === 2 || k0 === 6 ? -17 : 7 + 4 * (k0 % 3));
    x = mix(a.x, b.x, u) - 2 - 40 * sin(T * u) + 14 * sin(PI * u);
    y = mix(a.y, b.y, u) - 38 - 2.3 * j - height * 4 * u * (1 - u) - 13 * sin(T * u) ** 2;
    rot = (j ? 20 : -10) + mix(a.wrist, b.wrist, u) * .44 + (j ? 360 : -360) * u;
    scale *= 1 + .17 * sin(PI * u);
  }
  return {
    j,
    held,
    x,
    y,
    rot,
    u,
    scale,
    stretch
  };
}

function pose(f) {
  const t = mod(f, 150),
    p = body(t);
  return {
    ...p,
    hand: palm(t),
    gauche: legs(p, -1),
    droite: legs(p, 1),
    jarrets: [juggle(t, 0), juggle(t, 1)]
  };
}
// Le repos commence et finit sur le même appui que la série de bonds.
const tempsCalme = [0, 18, 36, 53, 75];
const abaissement = t => win(t, 0, 8, 66, 75);

function calme(t) {
  const u = mod(t, 75),
    phase = u * T / 75;
  let k = 0;
  while (tempsCalme[k + 1] <= u) k++;
  const span = tempsCalme[k + 1] - tempsCalme[k],
    x = u - tempsCalme[k],
    a = abaissement(u);
  return {
    t: u,
    k,
    x,
    span,
    phase: x / span,
    detente: a,
    resp: phase,
    dx: 10 + a * (-4 + 4.1 * sin(phase - .61) + 1.2 * sin(2 * phase)),
    dy: 61 - a * (16 + 1.6 * sin(phase * 2 - .55) + .66 * cos(phase * 4))
  };
}

function paumeRepos(t) {
  const b = calme(t),
    u = b.x,
    s = b.span,
    h = b.phase * T;
  const out = u >= s - 3.5 ? 1 - ease((u - s + 3.5) / 6.7) : 1 - ease((u + 3.5) / 6.7) + ease((u - s * .435) / (s * .565 - 4.1));
  const charge = win(u, s - 7.9, s - 5.3, s - 4, s - .2);
  const lance = win(u, 0, 4.35, 5.25, 10),
    prise = win(u, s - 4, s - 2.6, s - 2.4, s - .01);
  const x = 406 + 55 * out + b.dx + 8 * sin(PI * clip((u - 3) / (s - 5))) - 3 * b.detente;
  const y = 220 + b.dy - 31 * win(u, 0, 3.8, 5.6, 10.8) - 6 * charge + 5 * sin(h) + 6 * cos(h) - 5 * (1 - cos(h)) + b.detente * 9;
  return {
    x,
    y,
    wrist: 1 - 17 * lance + 12 * prise + 3 * sin(h),
    grab: 1 - win(u, .05, 2.77, s - 4.9, s - 2.3),
    fling: lance,
    uncurl: win(u, 0, 3.8, 5.7, 9.7)
  };
}

function lancerCalme(f, j) {
  const t = mod(f, 75);
  let launch = -999,
    stop = 0,
    k0;
  for (let k = j; k < 4; k += 2) {
    let frame = tempsCalme[k] + 2.25;
    if (frame > t) frame -= 75;
    if (frame > launch) {
      launch = frame;
      stop = frame + (k === 3 ? 93 : tempsCalme[k + 2]) - tempsCalme[k] - 6.25;
      k0 = k;
    }
  }
  const held = t > stop;
  let x,
    y,
    rot,
    u,
    stretch = 0,
    scale = j ? .79 : .744;
  if (held) {
    const g = paumeRepos(t),
      v = (t - stop) / 6.25;
    x = g.x - 2 + 2 * sin(PI * v);
    y = g.y - 38 - 2.3 * j;
    rot = (j ? 20 : -10) + g.wrist * .44 + (j ? 1 : -1) * 10 * sin(v * T);
    u = 1;
    stretch = .04 * sin(PI * v);
  } else {
    u = clip((t - launch) / (stop - launch));
    const a = paumeRepos(launch),
      b = paumeRepos(stop),
      last = k0 === 3;
    const height = (a.y + b.y) * .5 - 38 - [67, 81, 62, 11][k0];
    x = mix(a.x, b.x, u) - 2 - 39 * sin(T * u) + 14 * sin(PI * u);
    y = mix(a.y, b.y, u) - 38 - 2.3 * j - height * 4 * u * (1 - u) - 11 * sin(T * u) ** 2;
    rot = (j ? 20 : -10) + mix(a.wrist, b.wrist, u) * .44 + (j ? 360 : -360) * u;
    scale *= 1 + .17 * sin(PI * u);
    // Le même jarret est déjà en l’air à la réception du huitième saut.
    if (last) {
      const w = win(u, .16, .46, .72, 1);
      const m = juggle(mod(t - 75 * (t > 40 ? 1 : 0), 150), j);
      x = mix(x, m.x, w);
      y = mix(y, m.y, w);
      rot = mix(rot, m.rot, w);
    }
  }
  return {
    j,
    held,
    x,
    y,
    rot,
    u,
    scale,
    stretch
  };
}

function poseRepos(t) {
  const b = calme(t),
    p0 = body(0),
    a = b.detente,
    r = b.resp,
    s = b.phase * T;
  const hip = [254 + b.dx, 333 + b.dy];
  const aller = win(t, 18, 27, 42, 51),
    yeux = max(win(t, 11, 13, 14, 16), win(t, 28, 31, 37, 40), win(t, 56, 58, 59, 61));
  const turn = .96 * aller,
    joy = win(t, 24, 31, 37, 44) * .81;
  const spine = mix(p0.spine, 2.6 + 1.75 * sin(r - .6) + .76 * cos(s), a);
  const belt = mix(p0.belt, 1.17 * sin(r) + .87 * cos(s - .6), a);
  const root = around(hip, 26, -76, spine);
  const head = add(root, -turn * 3, mix(2.7 * sin(-.73), 1.25 * sin(2 * r - .86) - turn * 4, a));
  const neck = mix(p0.neck, -2.83 + 3.4 * cos(s - .4) + 1.85 * sin(r - 1) - 3 * joy, a);
  const lag = calme(t - 1.6),
    bagAngle = mix(p0.bagAngle, -2.4 + 1.67 * sin(r - .48) + .98 * sin(s - 1.34), a);
  const contact = around(hip, -15, -150, spine * .64);
  const bag = [contact[0] + mix(p0.bag[0] - around(p0.hip, -15, -150, p0.spine * .64)[0], .57 * (b.dx - lag.dx), a), contact[1] + mix(p0.bag[1] - around(p0.hip, -15, -150, p0.spine * .64)[1], .72 * (lag.dy - b.dy) + 1.7 * cos(2 * r - .62), a)];
  const p = {
    ...b,
    hip,
    spine,
    belt,
    head,
    turn,
    neck,
    joy,
    joyEye: yeux,
    bag,
    bagAngle,
    kick: 0,
    flutter: mix(p0.flutter, 1.8 * sin(s - 2), a),
    rise: 0,
    air: 0,
    arc: 0,
    big: false,
    idle: true,
    time: 0
  };

  function appui(side) {
    const limb = legs(p0, side),
      {
        mount,
        knee0,
        ankle0,
        ankle
      } = limb;
    const root = add(hip, mount[0] - 254, mount[1] - 333);
    const knee = IK(root, ankle, hypot(...line(mount, knee0)), hypot(...line(knee0, ankle0)), -1);
    return {
      ...limb,
      root,
      knee
    };
  }
  return {
    ...p,
    hand: paumeRepos(t),
    droite: appui(1),
    gauche: appui(-1),
    jarrets: [lancerCalme(t, 0), lancerCalme(t, 1)]
  };
}
export const draw = createRenderer();

function createRenderer() {
  const cache = Array.from({
    length: 150
  }, (_, i) => pose(i));
  const idle = Array.from({
    length: 75
  }, (_, i) => poseRepos(i));

  function draw(c, image, frame, special) {
    const p = special ? cache[frame] : idle[frame],
      f = p.t,
      s = p.phase * T,
      A = p.hip;
    const repos = p.idle ? p.detente : 0,
      calmer = (v, z) => mix(v, z, repos);
    c.save();
    c.scale(.94, .94);
    c.translate(-254, -506);
    c.imageSmoothingEnabled = true;
    function sprite(n, ox = 0, oy = 0, X = ox, Y = oy, rot = 0, sx = 1, sy = sx) {
      const [u, v, w, h, l, t] = rects[n];
      c.save();
      c.translate(X, Y);
      c.rotate(rot * D);
      c.scale(sx, sy);
      c.drawImage(image, u, v, w, h, l - ox, t - oy, w, h);
      c.restore();
    }
    function oval(x, y, a, b, col, angle = 0) {
      c.beginPath();
      c.ellipse(x, y, a, b, D * angle, 0, T);
      c.fillStyle = col;
      c.fill();
    }
    function stroke(x, y, X, Y, r, col) {
      c.beginPath();
      c.lineCap = 'round';
      c.moveTo(x, y);
      c.lineTo(X, Y);
      c.lineWidth = r;
      c.strokeStyle = col;
      c.stroke();
    }
    function poly(col, ...pa) {
      c.beginPath();
      for (let i = 0; i < pa.length; i += 2) c.lineTo(pa[i], pa[i + 1]);
      c.closePath();
      c.fillStyle = col;
      c.fill();
    }
    function limb(n, o1, o2, b1, b2) {
      const v = line(o1, o2),
        d = line(b1, b2),
        sc = hypot(...d) / hypot(...v);
      c.save();
      c.translate(...b1);
      c.rotate(angle(d) * D);
      c.scale(sc, 1);
      c.rotate(-angle(v) * D);
      sprite(n, ...o1, 0, 0);
      c.restore();
    }
    function local(a, ang, x, y) {
      c.save();
      c.translate(...a);
      c.rotate(D * ang);
      c.translate(-x, -y);
    }
    function curve(color, r, a, b, d) {
      c.beginPath();
      c.moveTo(...a);
      c.quadraticCurveTo(...b, ...d);
      c.lineWidth = r;
      c.strokeStyle = color;
      c.lineCap = 'round';
      c.stroke();
    }
    function star(x, y, r, turn = 0) {
      c.save();
      c.translate(x, y);
      c.rotate(turn);
      poly('#fff4ab', 0, -r, .17 * r, -.14 * r, .82 * r, 0, .14 * r, .15 * r, 0, r, -.15 * r, .15 * r, -.84 * r, 0, -.14 * r, -.17 * r);
      oval(0, 0, .2 * r, .2 * r, 'white');
      c.restore();
    }
    // Souffle de poussière et ombre de contact.
    c.save();
    c.translate(269, 506);
    c.scale(191 - .51 * p.rise, 16 - .025 * p.rise);
    const shade = c.createRadialGradient(0, 0, .04, 0, 0, 1);
    shade.addColorStop(0, '#100821d9');
    shade.addColorStop(.54, '#14071687');
    shade.addColorStop(1, '#0e061900');
    c.globalAlpha = .96 - .0031 * p.rise;
    oval(0, 0, 1, 1, shade);
    c.restore();
    {
      sprite('sol', 197, 506, 128, 507, 0, .97);
      const z = p.idle ? 1 : mod(p.x + 2, p.span) / 9;
      if (z < 1) for (let i = 0; i < 16; i++) {
        let j = i % 2 ? 1 : -1,
          k = i * 77.47 % 13;
        let X = 266 + j * (42 + (57 + k * 4) * z),
          Y = 505 - (13 + k * 2) * 4 * z * (1 - z);
        c.save();
        c.globalAlpha = (1 - z) * .72;
        oval(X, Y, 2 + k * .32, 1.6 + k * .17, i % 3 ? '#ffc169' : '#ffdc84', j * z * 180);
        c.restore();
      }
    }
    function leg(a, side) {
      const {
        root,
        knee,
        ankle,
        sole,
        knee0,
        ankle0,
        mount
      } = a;
      stroke(...root, ...knee, 24, '#1b140e');
      stroke(...knee, ...ankle, 18, '#081715');
      oval(...ankle, 11, 12, '#05110d');
      limb('mollet' + side, knee0, ankle0, knee, ankle);
      limb('cuisse' + side, mount, knee0, root, knee);
      if (side === 'G') sprite('genou', 229, 395, ...knee, angle(line(root, knee)) - 85);
      sprite('pied' + side, ...ankle0, ...ankle, sole, 1 + (side === 'G' && p.k % 2 ? .28 * p.kick : 0), 1);
    }
    leg(p.droite, 'D');
    leg(p.gauche, 'G');
    // Le second bras lance et amortit chaque pièce.
    const start = around(A, 19, -68, p.spine),
      g = p.hand,
      po = around([g.x, g.y], -5, 10, g.wrist);
    const elbow = IK(start, po, 108, 76, 1);
    oval(...elbow, 14, 14, "#09140d");
    stroke(...start, ...elbow, 19, '#06120d');
    stroke(...start, ...elbow, 13, '#254319');
    limb('biceps', [172, 228], [231, 232], start, elbow);
    stroke(...start, ...elbow, 20, '#051c1865');
    stroke(...elbow, ...po, 22, '#06100b');
    stroke(...elbow, ...po, 17, '#244c22');
    limb('avantD', [398, 264], [419, 222], elbow, po);
    sprite('genou', 229, 395, ...elbow, 122, .9);
    oval(...elbow, 10, 10, '#16332677');
    // Revers de l'épaule sous le bijou de l'oreille et la sangle du sac.
    oval(...around(A, -8, -111, p.spine), 11, 9, '#09120c');
    // Sac et provisions.
    local(p.bag, p.bagAngle, 239, 183);
    oval(172, 187, 86, 75, '#160d0e', 19);
    oval(197, 110, 74, 36, '#160e12', 23);
    sprite('sac');
    oval(197, 230, 43, 24, '#060c0e');
    oval(244, 184, 22, 25, '#17130e');
    const bob = (n, x, y, l, a, off, ratio = 1) => {
      let d = (beat(f - off).dy - beat(f - .77).dy) * l * 1.19 - 9.5 * (p.big ? 1.27 : 1) * win(mod(p.x + 5, p.span), 0, 3, 4, 7) * l;
      let da = a * (sin(s - off * .71) + .31 * cos(2 * s + off));
      if (p.idle) {
        let lag = calme(f - off),
          ref = calme(f - .77);
        const old = (beat(-off).dy - beat(-.77).dy) * l * 1.19 - 9.5 * win(5, 0, 3, 4, 7) * l;
        d = calmer(old, ((lag.dy - ref.dy) * 1.12 + 2.7 * sin(s - off * .82) + 1.35 * cos(p.resp * 2 - off)) * l);
        da = calmer(a * (sin(-off * .71) + .31 * cos(off)), .21 * da + .122 * a * sin(p.resp - off * .9));
      }
      sprite(n, x, y, x - .17 * d, y + d, da * 1.17, ratio);
    };
    oval(207, 106, 65, 29, '#251113', 22);
    bob('os1', 145, 73, .39, 11, 1.86);
    bob('os3', 253, 79, .46, -12, 1.64);
    bob('os4', 253, 96, .41, 13, 2.37);
    bob('os5', 252, 119, .31, 12, 2.8);
    bob('os6', 255, 133, .34, -9, 2.56);
    bob('os2', 232, 82, .48, -10, 2.24);
    bob('herbes', 192, 69, .42, -12, 2.45);
    bob('boudin', 155, 92, .29, 5.5, 2.87);
    bob('rotis', 201, 94, .37, -11, 2.29);
    bob('pilon', 238, 131, .46, 8.3, 1.79);
    sprite('bord');
    bob('os7', 121, 108, .18, -10, 2.9);
    bob('os9', 137, 136, .13, 7.1, 2.51);
    bob('petitOs', 100, 151, .14, 9, 2.23);
    bob('longe', 111, 144, .12, -13, 2.1);
    bob('os8', 106, 118, .2, -21, 2.03);
    let angleS = calmer(-31 + 22 * sin(s - 1.3) + 7 * cos(s * 2), -38 + 4 * sin(s - 1.1) + 3 * cos(s / 2)),
      link = around([98, 146], -28, 27, angleS);
    curve('#160e12', 4, [98, 144], add(link, 18, -20), link);
    curve('#c48356', 1.8, [98, 144], add(link, 18, -20), link);
    sprite('saucisse', 69, 170, ...link, angleS * .57 + .52 * p.flutter);
    c.restore();
    // Corps et ceinture.
    local(A, p.spine, 254, 333);
    oval(253, 276, 36, 56, '#09120c', 14);
    sprite('corps');
    c.restore();
    local(A, p.belt, 254, 333);
    oval(252, 343, 39, 19, '#2c190e');
    sprite('ceinture');
    const sway = calmer(10 * sin(s - .85) + 8 * cos(s * 2 - .55), 2.1 * sin(s - .86) + 1.25 * cos(2 * s));
    sprite('frais', 207, 324, 208, 325, sway + 6);
    c.restore();
    // Le coude suit l’anse.
    const grip = around(p.bag, -9, 8, p.bagAngle);
    const shoulder = around(A, -11, -72, p.spine);
    let E = IK(shoulder, grip, 88, 68, -1);
    stroke(...shoulder, ...E, 18, '#081b0f');
    stroke(...E, ...grip, 21, '#111410');
    limb('brasG', [244, 260], [163, 219], shoulder, E);
    sprite('epaule', 244, 260, ...shoulder, angle(line(shoulder, E)) + 154);
    limb('avantG', [163, 219], [226, 196], E, grip);
    sprite('prise', 227, 191, ...grip, p.bagAngle);
    // Paume, doigts et prises.
    local([g.x, g.y], g.wrist, 426, 212);
    for (let [i, x, y, v] of [[1, 430, 200, 9], [2, 437, 205, 5], [3, 440, 211, 0], [4, 440, 218, -4]]) {
      sprite('doigt' + i, x, y, x, y, -g.grab * (22 + v) + 4 * sin(s - i * .32) - g.fling * v, 1 - .08 * g.grab, 1);
    }
    sprite('paume');
    sprite('pouce', 411, 207, 411, 207, 22 * g.grab - 6 * g.fling);
    c.restore();
    // Tête, rire et trompe.
    local(p.head, p.neck, 280, 257);
    let turn = p.turn,
      blink = p.joyEye,
      laugh = p.joy;
    const j = sin(2 * s - .38) * 2.1 + sin(s - .9) * 3;
    if (turn > .03) {
      sprite('oreille', 280, 225, 330, 228, -15 + 6 * j / 4, -.78 * turn, .84 * turn);
      oval(340, 222, 10 + 11 * turn, 14 + 4 * turn, '#10130c');
      oval(340, 223, 10 + 9 * turn, 12 + 4 * turn, '#71a639');
    }
    oval(310, 233, 38, 33, '#161510');
    oval(317, 226, 32, 18, '#7bb537');
    oval(307, 248, 27, 29, '#070813');
    sprite('bouche', 294, 237, 294, 237, 1 + 2.4 * sin(s * 2) + 7 * laugh + 2 * sin(f * T * 23 / 150) * laugh);
    sprite('tete');
    sprite('oreille', 282, 228, 282, 228, calmer(3 * sin(s - 1) + 5 * cos(2 * s - 1.7), 2 * sin(s - 1) + 2.3 * cos(2 * s - 1.7)) + 7 * turn);
    const arch = (x, y, b, scale) => {
      c.save();
      c.translate(x, y);
      c.scale(scale, scale);
      oval(0, 0, 11.3, 10.8, '#1b260c');
      oval(.1, .4, 10.5, 9.2, '#618d22');
      oval(-.1, -.8, 9.96, 8.7, '#9cc735');
      oval(-3.1, -5.7, 3.8, 1.55, '#dbed65', -22);
      if (b < .84) sprite('oeil', 317, 223, .3, 0, 0, 1, 1 - b * .99);
      if (b > .18) {
        curve('#e5fa63', 1.7, [-9, 1], [-1, -10], [8, 1]);
        curve('#11100b', 3, [-8, 2], [-1, 2 - 10 * b], [8, 2]);
        curve('#345819', 1, [-5, 4], [0, 2], [5, 4]);
      }
      c.restore();
    };
    if (blink > .12) arch(317, 223, blink, 1.09);
    if (turn > .24) arch(341 + 6.3 * turn, 225, blink, .93 * ease((turn - .24) / .76));
    if (blink > .62) {
      stroke(308, 235, 311, 233, 1.8, '#f28a36');
      stroke(312, 236, 315, 234, 1.8, '#ef8b40');
    }
    const a = calmer(4.3 * sin(s - .91) + 2.9 * sin(2 * s - 1.7), 2 * sin(s - .92) - .9) + 6.5 * turn;
    const tip = a + calmer(9 * sin(s - 1.82) + 7.3 * sin(2 * s - 2.5), 4 * sin(s - 1.9) - 3) - 18 * laugh;
    const base = [334 - 9 * turn, 239 + turn],
      r = 1 - .205 * turn;
    let knot = around(base, 43 * r, 23, a);
    oval(...knot, 16, 14, '#792f21', tip);
    sprite('nez', 334, 239, ...base, a, r, 1);
    sprite('bout', 377, 262, ...knot, tip, r, 1);
    let drip = around(knot, 55 * r, 27, tip);
    sprite('goutte', 432, 289, ...drip, tip + 10 * sin(s), .88, .75 + .29 * cos(s - 1));
    c.restore();
    for (let m of p.jarrets) {
      const {
        x: X,
        y: Y,
        scale,
        rot,
        j,
        stretch
      } = m;
      c.save();
      c.translate(X, Y);
      c.rotate(rot * D);
      c.scale(scale * (1 + stretch), scale * (1 - stretch));
      if (j) {
        sprite('osB', 122, 105, 15, -18, 74, 1.18);
        sprite('jambon', 176, 371, 0, 0, 0, 1.08, 1.04);
      } else sprite('fumé', 408, 114, 0, 0);
      c.restore();
    }
    if (g.grab > .24) {
      local([g.x, g.y], g.wrist, 426, 212);
      sprite('pouce', 411, 207, 411, 207, 22 * g.grab - 6 * g.fling);
      sprite('doigt4', 440, 218, 440, 218, -18 * g.grab + 4 * sin(s - 1.28));
      c.restore();
    }
    if (p.big && p.joy > .05) {
      let u = p.air;
      for (let j = 0; j < 7; j++) {
        let a = -.46 - .31 * j;
        const r = 46 + 60 * u + cos(j * 13) * 11;
        const X = p.head[0] + 53 + r * cos(a),
          Y = p.head[1] - 48 + r * sin(a);
        if (j === 0 || j > 4) star(X, Y, 6 * win(u, .02, .4, .6, .98), .59 * j + u);
        if (j === 2 || j === 4) {
          let v = win(u, .06, .36, .65, .95);
          stroke(X, Y, X + cos(a) * v * 13, Y + sin(a) * v * 13, 5.1 * v + .02, '#c46717');
          stroke(X, Y, X + cos(a) * v * 13, Y + sin(a) * v * 13, 3.8 * v + .01, '#fff3a1');
        }
      }
    }
    for (let m of p.jarrets) {
      const k = win(m.u, .34, .45, .53, .63);
      if (k > 0) star(m.x - 25, m.y - 17, 10.5 * k, s * .26);
      if (!m.held && m.u > .025 && m.u < .93) for (let j = 1; j <= 4; j++) {
        const n = p.idle ? lancerCalme(f - j * .64, m.j) : juggle(mod(f - j * .64, 150), m.j);
        if (n.held || n.u < m.u - .2) continue;
        let a = n.rot * D + .7 + 1.8 * j;
        const r = 42 + j * 2;
        oval(n.x + cos(a) * r, n.y + sin(a) * r, 3.8 - j * .41, 1.3, '#fd7528', 90 + n.rot + 106 * j);
      }
    }
    c.restore();
  }
  return draw;
}
