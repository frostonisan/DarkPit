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
  function paint(c, center, ground, ms, height = 162, accents = true, walk = false) {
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
    } = position(t, walk);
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
    shade(239, 239, 222, 21, .58);
    shade(227, 243, 173, 13, .44);
    for (const {
      ankle,
      far,
      swing
    } of legs) shade(ankle[0] + 9, far ? 232 : 249, 31 + 3 * swing, far ? 4 : 5, .78 - .59 * swing);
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
    for (let i = 0; i < 4; i++) leg(legs[i]);
    for (let i = 2; i >= 0; i--) part('queue' + 'ABC'[i], ...tail[i]);
    part('coque', body, tilt);
    for (let i = 4; i < 8; i++) leg(legs[i]);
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
    part('œil', [glance, -.8 * h + 1.3 * anticipation], 0, expand, expand);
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
  return (ctx, frame, special) => paint(ctx, 0, 0, frame * 40, 324, true, !special);
}
