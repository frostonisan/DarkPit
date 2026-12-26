// Le Baliseur de soin. Repère de l'animation 560 × 512, appui au point (250, 462).
// Le Codex donne le temps et la texture. Les deux séquences se raccordent de face.
const box = {
  "baton": [2, 2, 148, 340, 326, 126],
  "retard": [154, 2, 296, 292, 73, 30],
  "face": [454, 2, 296, 289, 78, 34],
  "quart": [2, 346, 290, 285, 82, 35],
  "retour": [296, 346, 282, 280, 78, 35],
  "demi": [582, 346, 281, 274, 86, 47],
  "profil": [2, 635, 373, 268, 20, 50],
  "trois": [379, 635, 282, 260, 86, 55],
  "bras": [665, 635, 93, 141, 96, 257],
  "jupe": [2, 907, 275, 121, 60, 345],
  "corps": [281, 907, 170, 113, 126, 244],
  "manche": [455, 907, 88, 84, 258, 283],
  "frange": [547, 907, 84, 65, 57, 388],
  "pause": [635, 907, 41, 49, 158, 168],
  "boucle": [680, 907, 82, 41, 183, 344],
  "ferme": [766, 907, 38, 41, 164, 169]
};
const {
  sin,
  cos,
  PI,
  exp,
  hypot,
  atan2,
  round,
  max
} = Math;
const rev = 2 * PI,
  deg = PI / 180;
const clamp = x => Math.max(0, Math.min(1, x));

function ease(x) {
  x = clamp(x);
  return x * x * (3 - 2 * x);
}
const ramp = (t, a, b) => ease((t - a) / (b - a));
const pulse = (t, a, b, c, d) => ramp(t, a, b) * (1 - ramp(t, c, d));

function key(t, seq) {
  for (let i = 2; i < seq.length; i += 2) {
    if (t <= seq[i]) return seq[i - 1] + (seq[i + 1] - seq[i - 1]) * ramp(t, seq[i - 2], seq[i]);
  }
  return seq.at(-1);
}

function rotate(x, y, a, u, v) {
  a *= deg;
  return [x + (u - x) * cos(a) - (v - y) * sin(a), y + (u - x) * sin(a) + (v - y) * cos(a)];
}

function hinge(c, x, y, angle) {
  c.translate(x, y);
  c.rotate(angle * deg);
  c.translate(-x, -y);
}

function surface(w, h) {
  const img = document.createElement('canvas');
  img.width = w;
  img.height = h;
  return img;
}

function ellipse(c, x, y, w, h, color, angle = 0) {
  c.beginPath();
  c.ellipse(x, y, w, h, angle, 0, rev);
  c.fillStyle = color;
  c.fill();
}

function glowMap(green = false) {
  const tex = surface(128, 128),
    c = tex.getContext('2d');
  const g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
  const stops = green ? [[0, '#eaffe5'], [.11, '#8cff77ff'], [.25, '#25ff65cc'], [.58, '#00ef633e'], [1, '#00d35500']] : [[0, '#ffffcd'], [.09, '#dbff86ea'], [.24, '#8ffa4bb0'], [.52, '#67f5393a'], [1, '#58e73000']];
  for (const [stop, color] of stops) g.addColorStop(stop, color);
  c.fillStyle = g;
  c.fillRect(0, 0, 128, 128);
  return tex;
}

// Les vues de trois quarts servent de transitions. Seuls le profil et la face
// restent tenus. Leur nez, leur chapeau et leurs paupières bougent séparément.

function prepare(image) {
  const tex = {};
  for (const [name, [u, v, w, h, x, y]] of Object.entries(box)) tex[name] = [image, u, v, w, h, x, y];
  function stamp(c, name) {
    const [im, u, v, w, h, x, y] = tex[name];
    c.drawImage(im, u, v, w, h, x, y, w, h);
  }
  function part(name, source, x, y, w, h, shape, finish) {
    const img = surface(w, h),
      c = img.getContext('2d');
    c.translate(-x, -y);
    c.save();
    if (shape) c.clip(new Path2D(shape));
    stamp(c, source);
    c.restore();
    finish?.(c);
    tex[name] = [img, 0, 0, w, h, x, y];
  }
  function erase(c, shape) {
    c.save();
    c.globalCompositeOperation = 'destination-out';
    c.fill(new Path2D(shape));
    c.restore();
  }
  part('nez', 'face', 187, 170, 70, 152, 'M195 174Q220 161 247 175L251 202L246 237L251 310L235 322H190L194 259L198 226L192 208Z');
  part('pointe', 'face', 152, 35, 111, 85, 'M154 35H245L261 119H153Z');
  // Les deux moitiés du sourire utilisent la dentition de profil. Laisser
  // trois pixels entre les mâchoires au repos, puis fermer cet espace.
  function jaw(c, tight) {
    const [image, u, v,,, x, y] = tex.profil;
    c.save();
    c.clip(new Path2D('M168 254Q166 231 186 227L255 227Q279 235 270 255L249 280Q220 311 193 280Z'));
    const gap = tight ? -1 : 3;
    c.fillStyle = '#160b15';
    c.fillRect(179, 237, 84, 23);
    for (const dir of [1, -1]) {
      c.save();
      c.translate(221, 0);
      c.scale(dir, 1);
      c.drawImage(image, u + 168 - x, v + 219 - y, 54, 27, 0, 223, 54, 27);
      if (!tight) c.drawImage(image, u + 168 - x, v + 245 - y, 54, 1, 0, 250, 54, gap);
      c.drawImage(image, u + 168 - x, v + 246 - y, 54, 43, 0, 250 + gap, 54, 43);
      c.restore();
    }
    c.restore();
  }
  part('front', 'face', 77, 93, 298, 231, null, c => {
    erase(c, 'M187 313L197 221L194 202H247L244 236L250 313L249 323L185 322Z');
    c.save();
    c.globalCompositeOperation = 'destination-over';
    const [im, u, v,,, x, y] = tex.profil;
    ellipse(c, 220, 257, 43, 46, '#30101a');
    c.restore();
    c.save();
    c.clip(new Path2D('M184 260Q220 283 258 260L245 293Q221 310 198 293Z'));
    c.drawImage(im, u + 162 - x, v + 259 - y, 68, 42, 183, 262, 76, 43);
    c.restore();
    jaw(c, false);
  });
  part('bout', 'profil', 20, 143, 131, 175, 'M18 197L56 183L86 177L121 151L149 142Q149 199 134 231L111 287L81 316H18Z');
  part('corne', 'profil', 296, 49, 94, 153, 'M300 48H393V201H322L297 151Z');
  part('cote', 'profil', 81, 46, 309, 272, null, c => {
    erase(c, 'M80 185L110 161L116 320H79Z');
    erase(c, 'M317 48H391V193H332L315 137Z');
  });
  part('tunique', 'corps', 126, 245, 170, 113, 'M127 255L159 254L174 283L204 318L235 320L274 266L299 270V360H148L143 336Z', c => {
    c.globalCompositeOperation = 'destination-over';
    const [im, u, v,,, x, y] = tex.corps;
    c.imageSmoothingEnabled = false;
    for (let i = 0; i < 2; i++) {
      c.save();
      if (i) {
        c.translate(438, 0);
        c.scale(-1, 1);
      }
      c.clip(new Path2D('M156 281L189 271L217 304L231 331L168 322Z'));
      c.drawImage(im, u + 141 - x, v + 277 - y, 30, 43, 154, 271, 79, 63);
      c.restore();
    }
    ellipse(c, 216, 299, 63, 41, '#150d1f');
  });
  part('robe', 'jupe', 61, 345, 274, 121, null, c => erase(c, 'M60 390H138L120 426L60 451Z'));
  // Le halo est recalculé. Éteindre doucement les bords de la lueur déjà présente.
  part('hampe', 'baton', 326, 126, 148, 340, null, c => {
    const f = c.createLinearGradient(0, 128, 0, 163);
    f.addColorStop(0, '#0000');
    f.addColorStop(1, '#000');
    c.globalCompositeOperation = 'destination-in';
    c.fillStyle = f;
    c.fillRect(320, 125, 170, 345);
  });
  part('machoire', 'front', 165, 220, 114, 70, 'M166 252Q167 224 188 226L256 226Q279 229 271 253L250 278Q220 301 191 276Z', c => jaw(c, true));
  part('profilSerre', 'profil', 152, 219, 75, 60, 'M154 233L210 223Q231 236 210 260L171 273L156 263Z', c => {
    const [im, u, v,,, x, y] = tex.profil;
    c.drawImage(im, u + 155 - x, v + 247 - y, 55, 18, 155, 245, 55, 18);
  });
  part('avantBras', 'bras', 95, 310, 67, 86, 'M97 320L136 312L147 330L145 347L156 360V395H98Z');
  part('epaule', 'bras', 94, 255, 90, 90, 'M96 267H180V297L147 335L117 343L95 326Z');
  // Modeler le pli au chargement avec la peau du personnage. Sa ligne sombre
  // reste lisible quand la taille du portrait diminue.
  part('pli', 'ferme', 159, 163, 49, 51, null, c => {
    c.fillStyle = '#370819dd';
    c.fill(new Path2D('M165 172L165 169L173 169L178 171L181 171L191 174L198 181L192 180L179 175L173 172ZM164 185L177 187L196 189L182 191L167 195L175 191L168 190Z'));
    c.fillStyle = '#f9b676dd';
    c.fill(new Path2D('M166 169L174 167L182 169L194 176L180 171ZM170 196L184 192L190 193L174 198Z'));
  });
  return stamp;
}
const names = ['front', 'quart', 'demi', 'trois', 'cote', 'retour', 'retard'];
const look = [[0, 0], [10, 1], [11, 2], [12, 3], [13, 4], [25, 5], [26, 6], [27, 0], [29, -2], [30, -3], [31, -4], [43, -5], [44, -6], [46, 0], [80, -1], [81, -2], [82, -3], [83, -4], [96, -5], [97, -6], [98, 0], [100, 2], [101, 3], [102, 4], [114, 5], [115, 6], [117, 0]];
const inspect = [[0, 0], [8, -1], [9, -2], [10, -3], [11, -4], [119, -5], [120, -6], [122, 0], [126, 1], [127, 0]];

function angleIndex(t, sequence) {
  let index = 0;
  for (const [start, i] of sequence) {
    if (t < start) break;
    index = i;
  }
  return index;
}

function pose(t, gesture) {
  const cycle = t * rev / (gesture ? 150 : 130);
  const a = angleIndex(t, gesture ? inspect : look);
  const face = Math.abs(a);
  const dir = a ? Math.sign(a) : 1;
  const breath = sin(cycle * 3) + .21 * sin(cycle * 6);
  const crouch = gesture ? key(t, [0, 0, 41, 0, 55, 5, 60, 1, 77, 9, 82, 12, 86, -12, 92, 3, 96, 0, 108, 0, 114, 7, 120, -3, 134, 0]) : 0;
  const lift = gesture ? key(t, [0, 0, 8, -2, 18, 2, 25, 11, 34, 8, 51, 7, 77, 12, 86, 11, 97, 5, 106, 0, 111, -4, 115, 3, 126, 0, 150, 0]) : 0;
  const lean = gesture ? key(t, [0, 0, 7, -4, 14, 11, 24, 4, 47, 10, 60, 0, 79, -16, 85, 11, 93, 2, 103, -4, 113, -9, 126, 3, 134, 0]) : key(t, [0, 0, 7, -2, 10, 5, 15, -9, 22, -11, 28, 2, 33, 12, 39, 9, 48, -4, 55, 2, 67, -1, 76, 0, 80, -5, 84, 12, 92, 9, 99, 0, 105, -10, 111, -11, 118, 3, 126, 0]);
  const tilt = gesture ? key(t, [0, 0, 6, -3, 11, -1, 16, -7, 26, -4, 34, -8, 47, 2, 51, 6, 56, 1, 64, 5, 77, 7, 82, 9, 86, -13, 94, -8, 100, -13, 111, -5, 115, 3, 124, -6, 132, 2, 142, 0]) : key(t, [0, 0, 4, .9, 8, -2, 12, -5, 18, 1, 21, 3, 24, -2, 28, 2, 32, 5, 37, -3, 42, 0, 47, -4, 54, 1, 59, 0, 68, -1, 78, 2, 85, 4, 89, -1, 94, -2, 100, -5, 106, 2, 112, 1, 120, 3, 126, -1, 130, 0]);
  const nod = breath * -3.5 + crouch + sin(cycle * 7) * 1.1;
  let flex = gesture ? key(t, [0, 0, 11, -5, 15, 9, 19, -4, 23, 2, 34, 4, 46, 0, 51, -8, 56, 0, 60, -4, 66, -2, 75, -7, 82, -10, 86, 13, 90, -9, 94, 5, 99, -3, 104, 1, 114, 2, 122, -9, 125, 7, 128, -11, 132, 5, 136, -3, 142, 0]) : key(t, [0, 0, 6, -2, 10, 3, 13, -8, 16, -2, 20, 4, 24, -4, 27, -11, 29, -7, 31, -7, 34, 5, 40, -2, 43, -5, 46, 9, 49, -12, 54, 6, 58, -4, 65, 2, 70, -3, 80, 2, 83, -7, 86, 6, 91, -2, 95, -3, 98, 12, 101, -7, 105, 4, 111, -2, 116, -8, 118, 10, 122, -6, 126, 1, 130, 0]);
  if (face === 4) flex += 1.3 * sin(cycle * 10);
  const flap = sin(cycle * 4) * 2 + tilt * .47 + flex * .69;
  const staff = .72 * sin(cycle * 2) + lift;
  const arm = gesture ? key(t, [0, 0, 11, -8, 20, 4, 26, -20, 42, -8, 52, -14, 62, -7, 82, -18, 86, -29, 94, -16, 112, -6, 116, -26, 129, 0, 139, -2, 150, 0]) : key(t, [0, 0, 10, -10, 16, -3, 22, 1, 27, -7, 35, -4, 46, -14, 51, -1, 63, 0, 73, -5, 82, -12, 92, 0, 99, -6, 111, -2, 117, -9, 125, 0]);
  const blink = (gesture ? [5, 53, 79, 81, 104, 115, 131] : [6, 39, 59, 76, 94, 115, 120]).reduce((b, k) => max(b, clamp(1.13 - Math.abs(t - k) * .63)), 0);
  return {
    t,
    gesture,
    face,
    dir,
    cycle,
    breath,
    lean,
    nod,
    tilt,
    flex,
    flap,
    staff,
    arm,
    blink
  };
}

// Les yeux partent les premiers. Le poing remonte, le cou rentre dans les
// épaules, puis le nez poursuit sa course après le relâchement du visage.

function nerves(p) {
  const {
    t,
    face
  } = p;
  const front = pulse(t, 52, 59, 69, 74),
    side = pulse(t, 86, 89, 92, 95);
  const tense = max(front, .77 * side);
  const clench = max(pulse(t, 54, 58, 70, 73), pulse(t, 87, 89, 92, 94));
  const squeeze = max(pulse(t, 55, 57, 70, 72), pulse(t, 87, 89, 92, 94));
  const strain = sin((t - 56) * 2.46) + .34 * sin((t - 55) * 1.72);
  const shiver = tense * strain;
  const hunch = tense * (1 + .08 * strain);
  const recoil = pulse(t, 70, 74, 74, 79) + .5 * pulse(t, 93, 95, 95, 98);
  const alarm = key(t, [0, 0, 2, 4, 4, 4, 5, -4, 9, -4, 14, -3, 19, 3, 21, 3, 22, -4, 24, -4, 27, 5, 31, -4, 37, -4, 38, 3, 41, 3, 42, -4, 45, 2, 46, -4, 49, -4, 50, 5, 52, 5, 54, -3, 58, 0, 70, 0, 72, 5, 76, 5, 77, -3, 79, 5, 83, -4, 88, -2, 93, 3, 97, 5, 98, -5, 102, -4, 106, -3, 107, 3, 110, 3, 111, -4, 114, -4, 117, 4, 119, 4, 121, -4, 124, -4, 125, 2, 130, 0]);
  const startle = key(t, [0, 0, 6, 0, 8, -4, 10, 2, 13, -5, 17, 0, 23, 2, 26, -5, 31, -1, 36, 3, 40, 0, 43, 3, 46, -8, 50, 0, 53, -7, 57, 0, 72, 0, 75, -3, 78, 3, 84, -4, 87, 0, 95, 0, 98, -7, 102, 4, 107, 0, 113, 2, 117, -4, 123, 1, 130, 0]);
  p.lean += key(t, [0, 0, 8, -3, 11, 0, 14, -3, 19, 0, 26, 2, 31, 5, 36, 0, 46, -5, 51, 1, 57, 0, 64, -4, 69, 1, 74, 5, 79, 0, 83, 4, 86, 0, 96, -4, 100, 0, 104, -4, 110, 0, 117, 6, 121, -2, 126, 0]) + 2.25 * shiver;
  p.tilt += 1.2 * shiver - 3.7 * front + 2.7 * recoil - .32 * startle;
  p.nod += startle + 18 * hunch - 12 * recoil + shiver;
  p.staff += -5.8 * hunch + 2.8 * recoil + shiver * .58 + startle * .16;
  p.arm += -28 * tense + shiver * 3 + 6 * recoil;
  p.flap += 4.5 * tense + 2 * shiver - 5 * recoil;
  p.blink = max(p.blink, squeeze);
  p.hunch = hunch;
  p.clench = clench;
  p.squeeze = squeeze;
  p.alarm = alarm;
  p.grind = shiver;
  if (face === 0) {
    p.flex = key(t, [0, 0, 4, -3, 6, 2, 9, 4, 27, -16, 28, -7, 45, 13, 46, 15, 49, -17, 52, 10, 55, -7, 58, 7, 62, 13, 66, 9, 70, 14, 73, -15, 76, 10, 79, -6, 98, 17, 99, 10, 117, -16, 120, 12, 123, -7, 126, 3, 130, 0]) + 1.9 * shiver;
  } else if (face === 4) {
    // Rebond amorti à chaque arrivée de profil. Le nez retombe d'abord,
    // remonte à contretemps et finit par se stabiliser.
    const dt = t - (t >= 102 ? 102 : t >= 83 ? 83 : t >= 31 ? 31 : 13);
    const right = p.dir < 0;
    p.flex = p.flex * .6 - 10.5 * exp(-dt * .15) * cos(.97 * dt) + 1.2 * shiver;
    if (right) {
      const snap = 1 - ramp(dt, 0, 4);
      p.flex += 5 * snap;
      p.nod -= 11 * snap + 3 * side;
      p.tilt -= 5 * snap + 2.6 * side;
    }
  }
  return p;
}
const idlePoses = Array.from({
  length: 130
}, (_, i) => nerves(pose(i, false)));
// Deux petites décharges partent du point de contact. Les mouvements de
// recul sont appliqués avant le calcul des attaches et de la trajectoire.

function shock(p) {
  const t = p.t;
  if (t < 50 || t >= 85) return p;
  const jolt = max(pulse(t, 50, 52, 55, 60), pulse(t, 68, 71, 76, 82));
  const squeeze = max(pulse(t, 51, 52, 54, 56), pulse(t, 70, 72, 76, 78));
  const kick = key(t, [50, 0, 52, 1, 55, .35, 58, -.18, 61, 0, 68, 0, 71, .84, 74, .36, 78, .6, 82, 0]);
  const shake = jolt * (sin(t * 2.35) + .25 * cos(t * 1.5));
  p.lean -= 8 * kick + 2 * shake;
  p.nod -= 8 * kick + 2 * shake;
  p.tilt -= 4.2 * kick - .9 * shake;
  p.flex += 5 * kick + 1.6 * shake;
  p.flap += 4.5 * shake;
  p.staff += .9 * shake;
  p.arm -= 12 * jolt;
  p.grind = shake;
  p.hunch = .54 * jolt;
  p.clench = squeeze;
  p.squeeze = squeeze;
  p.blink = max(p.blink, squeeze);
  return p;
}
const trickPoses = Array.from({
  length: 150
}, (_, i) => shock(pose(i, true)));

function glow(c, img, x, y, size, alpha) {
  if (alpha <= 0 || size <= 0) return;
  c.save();
  c.globalCompositeOperation = 'lighter';
  c.globalAlpha *= clamp(alpha);
  c.drawImage(img, x - size, y - size, size * 2, size * 2);
  c.restore();
}

function star(c, x, y, r, color) {
  if (r < .28) return;
  c.fillStyle = color;
  c.beginPath();
  c.moveTo(x, y - r * 1.35);
  for (const [u, v] of [[.18, -.21], [1, 0], [.18, .21], [0, 1.35], [-.18, .21], [-1, 0], [-.18, -.21]]) c.lineTo(x + u * r, y + v * r);
  c.closePath();
  c.fill();
}

function piece(c, stamp, name, x, y, angle) {
  c.save();
  hinge(c, x, y, angle);
  stamp(c, name);
  c.restore();
}

function eyelid(c, stamp, x, y, r, k) {
  if (k <= 0) return;
  c.save();
  c.beginPath();
  c.ellipse(x, y + 1, r + 1, r + 3, 0, 0, rev);
  c.clip();
  c.translate(x, y - (1 - k) * 26);
  c.scale(r / 14, r / 15);
  c.translate(-178, -192);
  stamp(c, 'pause');
  c.restore();
}

function pupil(c, x, y, r, blink, dx, dy) {
  if (blink > .5) return;
  ellipse(c, x, y, r, r * .98, '#070419');
  ellipse(c, x + dx - 2, y + dy - 3, 3.8, 4.2, '#fffdf3');
  ellipse(c, x + dx - 5, y + dy + 1, 1.5, 1.4, '#ffecbb');
  ellipse(c, x + dx + 3, y + dy + 4, 1.4, 1.4, '#d7e5cd');
}

// Texture originale de la paupière fermée, plissée vers l'arête du nez.

function wince(c, stamp, x, y, side, k) {
  if (!k) return;
  c.save();
  c.translate(x, y);
  c.scale(side, 1);
  c.globalAlpha = k;
  c.rotate(.35 * k);
  c.scale(1.11, 1.08);
  c.translate(-183, -189);
  stamp(c, 'pli');
  c.restore();
}

function grit(c, stamp, p) {
  if (!p.clench) return;
  const front = p.face === 0;
  const x = front ? 221 : 182,
    y = front ? 251 : 247;
  c.save();
  c.translate(x + p.grind * 1.35, y - p.clench * 1.6);
  c.scale(1 + (front ? .17 : .11) * p.clench, 1 + .1 * p.clench);
  c.translate(-x, -y);
  c.globalAlpha = p.clench;
  stamp(c, front ? 'machoire' : 'profilSerre');
  c.restore();
}

function head(c, stamp, p) {
  const {
    face,
    dir,
    tilt,
    nod,
    lean,
    flap,
    flex,
    blink,
    cycle,
    t,
    gesture
  } = p;
  c.save();
  c.translate(222 + lean, nod + 273);
  c.rotate(tilt * deg);
  c.scale(dir, 1);
  c.translate(-222, -273);
  if (face === 0) {
    piece(c, stamp, 'pointe', 203, 108, flap);
    stamp(c, 'front');
    grit(c, stamp, p);
    const shift = gesture ? 2.7 * sin(cycle * 6) + 1.4 * sin(cycle * 5) : p.alarm;
    for (const [x, sign] of [[180, 1], [263, -1]]) {
      pupil(c, x, 195, 11.8, blink, shift + sign * 2, 1.5 * cos(cycle * 4));
      eyelid(c, stamp, x, 195, 15, blink);
      wince(c, stamp, x, 195, sign, p.squeeze);
    }
    c.save();
    hinge(c, 221, 192, flex * dir);
    if (p.clench) {
      // Le nez se retrousse pendant le rictus.
      c.translate(221, 192);
      c.scale(1 + .045 * p.clench, 1 - .115 * p.clench);
      c.translate(-221, -192);
    }
    stamp(c, 'nez');
    c.restore();
  } else if (face === 4) {
    piece(c, stamp, 'corne', 311, 96, flap);
    stamp(c, 'cote');
    grit(c, stamp, p);
    piece(c, stamp, 'bout', 143, 190, flex);
    const follows = gesture ? key(t, [0, 0, 22, -2, 50, 5, 82, 6, 89, -4, 107, -2, 118, 0]) : sin(cycle * 6);
    pupil(c, 207, 189, 13.3, blink, gesture ? -3 + sin(cycle * 5) * 1.5 : p.alarm, follows);
    eyelid(c, stamp, 207, 189, 16, blink);
    wince(c, stamp, 207, 189, -1, p.squeeze);
  } else stamp(c, names[face]);
  c.restore();
}

function body(c, stamp, p, lining) {
  const {
    lean,
    nod,
    arm,
    breath,
    cycle,
    staff,
    hunch = 0
  } = p;
  const shoulders = nod - 48 * hunch;
  c.save();
  // La doublure passe derrière les plis. Le col suit les épaules et le
  // flanc se rétracte sous la manche quand le poing remonte.
  c.fillStyle = '#050311';
  c.fill(lining.ourlet);
  c.save();
  c.translate(lean * .6, shoulders * .45);
  c.fill(lining.col);
  if (names[p.face] === 'retour' && p.dir > 0) c.fill(lining.revers);
  c.restore();
  c.save();
  c.translate(28 * hunch - arm * .95, 0);
  c.fill(lining.flanc);
  c.restore();
  piece(c, stamp, 'frange', 126, 405, 5 * sin(cycle * 4) + .48 * arm);
  stamp(c, 'robe');
  const hand = rotate(348, 462, staff, 337, 335);
  const ax = 274 + lean * .42,
    ay = 304 + shoulders * .5;
  c.save();
  c.translate(ax, ay);
  c.rotate(atan2(hand[1] - ay, hand[0] - ax) - atan2(31, 63));
  c.scale(hypot(hand[1] - ay, hand[0] - ax) / hypot(31, 63), 1);
  c.translate(-274, -304);
  stamp(c, 'manche');
  c.restore();
  c.save();
  c.transform(1, 0, -lean * .006, 1 - shoulders * .006, lean * 2.12, shoulders * 2.12);
  stamp(c, 'tunique');
  if (hunch) {
    c.save();
    c.translate(-7 * hunch, -5 * hunch);
    hinge(c, 155, 283, arm * .31);
    stamp(c, 'epaule');
    piece(c, stamp, 'avantBras', 127, 326, -59 * hunch + 2 * p.grind);
    c.restore();
  } else piece(c, stamp, 'bras', 155, 283, arm + breath * 2);
  c.restore();
  stamp(c, 'boucle');
  piece(c, stamp, 'hampe', 348, 462, staff);
  c.restore();
}

// Les ancrages de la magie suivent les articulations, même image par image.

function anchor(p) {
  const [x, y] = rotate(143, 190, p.flex, 54, 210);
  const a = rotate(222, 273, p.tilt, 444 - x, y);
  a[0] += p.lean;
  a[1] += p.nod;
  return a;
}

function lamp(p) {
  return rotate(348, 462, p.staff, 434, 161);
}

function bezier(q, [x, y], u, v, r, s, [dx, dy]) {
  const h = 1 - q;
  return [h * h * h * x + 3 * h * h * q * u + 3 * h * q * q * r + q * q * q * dx, h * h * h * y + 3 * h * h * q * v + 3 * h * q * q * s + q * q * q * dy];
}
const flight = trickPoses.map(p => {
  const t = p.t;
  if (t < 20 || t > 113) return lamp(p);
  if (t < 35) return bezier((t - 20) / 15, lamp(trickPoses[20]), 465, 63, 365, 45, [345, 92]);
  if (t < 50) return bezier((t - 35) / 15, [345, 92], 318, 152, 408, 154, anchor(trickPoses[50]));
  if (t < 85) return anchor(p);
  if (t <= 98) return bezier((t - 85) / 13, anchor(trickPoses[85]), 430, 64, 352, 25, [288, 44]);
  return bezier((t - 98) / 15, [288, 44], 195, 71, 449, 39, lamp(trickPoses[113]));
});

function staffMagic(c, light, p) {
  const {
      t,
      gesture,
      cycle
    } = p,
    [x, y] = lamp(p);
  const summon = gesture ? pulse(t, 9, 20, 20, 27) : 0;
  const burst = gesture ? pulse(t, 108, 113, 114, 128) : 0;
  const lit = 1 - .63 * (gesture ? pulse(t, 21, 28, 106, 112) : 0);
  glow(c, light, x, y, 83 + 11 * sin(5 * cycle) + summon * 42 + burst * 54, .48 * lit + summon + burst);
  glow(c, light, x - 3, y + 1, 36 + 4 * cos(11 * cycle), .75 * lit);
  c.save();
  c.globalAlpha = lit;
  for (let i = 0; i < 18; i++) {
    const q = (p.cycle / rev * (i % 3 + 2) + i * .381966) % 1;
    const rx = x + sin(i * 4.9 + q * 4) * (11 + q * 21) - 9 * q;
    const ry = y + 11 - 84 * q;
    const r = (i % 3 + 1) * 1.25 * sin(PI * q);
    glow(c, light, rx, ry, r * 4, .65);
    if (i % 3 === 2) star(c, rx, ry, r * 1.3, '#ecffad');else {
      c.fillStyle = i % 2 ? '#b8ff40' : '#faffbb';
      c.fillRect(round(rx), round(ry), r, r);
    }
  }
  c.restore();
  if (!gesture || t < 111 || t > 143) return;
  // Onde de soin au retour de l’étincelle.
  const k = (t - 111) / 32,
    size = 1 - (1 - k) ** 3;
  c.save();
  c.globalAlpha = sin(PI * k) ** .5 * (1 - k);
  c.lineWidth = 2;
  c.strokeStyle = '#c2ff76';
  c.beginPath();
  c.ellipse(x, y, 85 * size, 51 * size, -.45, 0, rev);
  c.stroke();
  for (let i = 0; i < 13; i++) {
    const z = rev * i / 13 + .3,
      r = 4 + i % 4;
    const u = x + cos(z) * size * 92,
      v = y + sin(z) * size * 85 - k * 32;
    glow(c, light, u, v, 3 * r, .8);
    if (i % 3 === 1) {
      c.fillStyle = '#bdff66';
      c.fillRect(u - 2, v - r, 4, 2 * r);
      c.fillRect(u - r, v - 2, 2 * r, 4);
    } else star(c, u, v, r * .75, '#feffae');
  }
  c.restore();
}
// Les ramifications suivent le nez et le chapeau, y compris au ralenti.
// Chaque arc garde deux images la même forme pour éviter un bruit continu.

function discharge(p) {
  const {
    t,
    tilt,
    lean,
    nod,
    flex
  } = p;
  const energy = max(pulse(t, 49, 51, 54, 61), pulse(t, 67, 70, 76, 84));
  if (!energy) return;
  const age = t < 64 ? t - 49 : t - 67;
  const main = new Path2D(),
    forks = new Path2D(),
    wisps = new Path2D();
  const seed = Math.floor(t / 2) * 17;
  function local(x, y, bend = 0) {
    // Repère du profil droit. Le pivot du nez est le miroir de (143,190).
    const a = rotate(301, 190, -flex * bend, x, y);
    const b = rotate(222, 273, tilt, ...a);
    return [b[0] + lean, b[1] + nod];
  }
  function arc(path, points, s, amount) {
    let [x, y] = points[0];
    path.moveTo(x, y);
    for (let i = 1; i < points.length; i++) {
      const [u, v] = points[i],
        dx = u - x,
        dy = v - y,
        len = hypot(dx, dy);
      const n = max(2, round(len / 8.5));
      for (let j = 1; j < n; j++) {
        s++;
        const d = amount * (.68 * sin(s * 37) + .32 * sin(s * 9.4));
        const q = (j + .37 * sin(5 * s)) / n;
        const a = x + dx * q - dy * d / len,
          b = y + dy * q + dx * d / len;
        if (j === 1 && path === main && i % 2) {
          const h = atan2(dy, dx) + Math.sign(d) * (.9 + .5 * cos(s));
          wisps.moveTo(a, b);
          wisps.lineTo(a + 12 * cos(h), b + 12 * sin(h));
          wisps.lineTo(a + 13 * cos(h + 0.38), b + 13 * sin(h + 0.38));
          wisps.lineTo(a + 26 * cos(h + .18), b + 26 * sin(h + .18));
        }
        path.lineTo(a, b);
      }
      path.lineTo(u, v);
      x = u;
      y = v;
    }
  }
  const start = anchor(p),
    bridge = local(351, 178, 1),
    root = local(298, 154, .25);
  const brim = local(248, 135),
    tip = local(410, 262, 1);
  const run = [start, local(375, 187, 1), bridge];
  if (age > 1) run.push(local(332, 158, 1), root);
  if (age > 2) run.push(brim);
  if (age > 4 && t > 67) run.push(local(205, 143), local(173, 164));
  arc(main, run, seed, 9);
  if (run.length > 6) arc(wisps, [run.at(-1), local(141, 156), local(126, 161)], seed + 11, 8);
  arc(forks, [start, local(413, 235, 1), tip, local(395, 284, 1)], seed + 51, 8);
  if (age > 1) arc(forks, [bridge, local(353, 149, 1), local(339 + 7 * cos(seed), 136, 1)], seed + 32, 9);
  if (age > 3) arc(forks, [brim, local(223, 156), local(211, 179)], seed + 82, 7);
  if (t >= 72 && t <= 79) arc(forks, [root, local(266, 129), local(273, 109), local(238, 91)], seed + 6, 10);
  return {
    energy,
    main,
    forks,
    wisps,
    bridge,
    brim: age > 2 ? brim : null,
    tip
  };
}

function filament(c, path, width) {
  c.lineJoin = 'round';
  c.lineCap = 'round';
  c.strokeStyle = '#10ff5925';
  c.lineWidth = width * 9;
  c.stroke(path);
  c.strokeStyle = '#2afb635c';
  c.lineWidth = width * 4.2;
  c.stroke(path);
  c.strokeStyle = '#08d941bb';
  c.lineWidth = width * 2.45;
  c.stroke(path);
  c.strokeStyle = '#83ff76';
  c.lineWidth = width * 1.58;
  c.stroke(path);
  c.strokeStyle = '#efffd4';
  c.lineWidth = width;
  c.stroke(path);
}

function spark(c, light, p, arc) {
  const t = p.t;
  if (t < 16 || t > 116) return;
  const [x, y] = flight[t],
    k = pulse(t, 16, 24, 108, 116);
  const contact = pulse(t, 48, 50, 84, 86);
  const strength = arc?.energy ?? 0;
  c.save();
  c.globalAlpha = k;
  // Traînée effilée en vol, entièrement dissipée pendant le contact.
  if (contact < 1) {
    const trail = new Path2D();
    trail.moveTo(x, y);
    for (let i = 1; i <= 7; i++) {
      const [u, v] = flight[t - i],
        f = (1 - i / 8) * (1 - contact);
      glow(c, light, u, v, 26 * f, .64 * f);
      star(c, u + 5 * sin(i + t), v + 6 * cos(3 * i - t), 4 * f, '#98ff82');
      if (i <= 4) trail.lineTo(u + 3 * cos(i * 5 + t), v + 4 * sin(4 * i + t));
    }
    c.save();
    c.globalAlpha *= .73 * (1 - contact);
    filament(c, trail, 1.3);
    c.restore();
  }
  if (arc) {
    c.save();
    c.globalAlpha *= strength;
    for (const a of [arc.bridge, arc.tip, arc.brim]) {
      if (!a) continue;
      glow(c, light, ...a, 36, .55);
      star(c, ...a, 3.8, '#deffbc');
    }
    filament(c, arc.wisps, .46);
    filament(c, arc.forks, .94);
    filament(c, arc.main, 1.46 + .21 * cos(t * 1.1));
    c.restore();
  }
  // Fragments de la décharge, puis de la détente du nez.
  for (const start of [50, 69, 85]) {
    const q = (t - start) / 11;
    if (q < 0 || q >= 1) continue;
    const [u, v] = flight[start];
    for (let i = 0; i < 8; i++) {
      const a = i * 2.4 + start,
        d = (34 + i * 4) * (1 - (1 - q) ** 2);
      const px = u + cos(a) * d,
        py = v + sin(a) * d - 23 * q + 31 * q * q;
      glow(c, light, px, py, 12 * (1 - q), .8);
      star(c, px, py, 4 * (1 - q), '#9cff89');
    }
  }
  // Un cœur blanc-vert, deux pointes obliques et des éclats brefs.
  glow(c, light, x, y, 57 + 9 * strength + 4 * sin(t * .71), .93 - .22 * contact);
  glow(c, light, x, y, 25, .87 - .23 * contact);
  c.translate(x, y);
  c.rotate(.19 * t + .25 * sin(t * .8));
  const r = (13 + 2.6 * sin(t * 1.3) + 2.4 * strength) * (.72 + .28 * k);
  star(c, 0, 0, r * 1.23, '#29ff59');
  star(c, 0, 0, r, '#dcff9f');
  c.rotate(.83);
  star(c, 0, 0, r * .78, '#7aff58');
  star(c, 0, 0, r * .59, '#f8ffed');
  ellipse(c, 0, 0, 3.8, 3.8, '#fff');
  c.restore();
}

export function createRenderer([image]) {
  const stamp = prepare(image),
    light = glowMap();
  const lining = {
    col: new Path2D('M138 283Q143 260 151 252Q153 244 162 221L190 223L211 293H146Z M238 289L246 243Q263 253 277 272L274 294Z'),
    revers: new Path2D('M113 288Q135 243 161 244L160 279L123 298Z'),
    flanc: new Path2D('M128 310Q133 338 127 371Q124 383 130 396L146 399L162 376L163 313Z'),
    ourlet: new Path2D('M119 413Q121 394 138 384L154 376L161 410Z')
  };
  let energy, arcs;
  return function draw(c, frame, special = false) {
    const p = (special ? trickPoses : idlePoses)[frame];
    c.save();
    c.translate(-250, -462);
    ellipse(c, 221, 462, 164, 9, '#09041448');
    body(c, stamp, p, lining);
    head(c, stamp, p);
    staffMagic(c, light, p);
    if (special) {
      energy ??= glowMap(true);
      arcs ??= trickPoses.map(discharge);
      spark(c, energy, p, arcs[frame]);
    }
    c.restore();
  };
}
