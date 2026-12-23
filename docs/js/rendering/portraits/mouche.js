// Mouche asticoteuse. Le Codex avance le temps à 25 images/s. La respiration
// se poursuit pendant et entre les gestes d'une même fiche.
const modes = {
  rafale: 1640,
  battement: 850,
  rhume: 3130,
  regard: 670,
  patte: 1010,
  groin: 900,
  toilette: 2290
};
const {
    sin,
    cos,
    PI,
    atan2,
    hypot,
    sqrt,
    min,
    max,
    floor,
    round
  } = Math,
  D = PI / 180,
  T = 2 * PI;
const pieces = {
  "corps": [4, 4, 371, 334, 100, 208],
  "tete": [378, 4, 220, 295, 390, 241],
  "aile": [602, 4, 286, 180, 60, 170],
  "loin": [602, 190, 136, 132, 219, 120],
  "oeil": [892, 4, 108, 122, 423, 311],
  "t2": [892, 132, 60, 101, 395, 460],
  "t0": [956, 132, 56, 100, 206, 456],
  "groin": [742, 190, 98, 99, 495, 382],
  "t1": [844, 190, 34, 95, 314, 460],
  "autre": [956, 238, 59, 91, 548, 318],
  "p1": [844, 291, 73, 54, 322, 539],
  "p0": [742, 295, 87, 52, 148, 535],
  "p2": [378, 305, 91, 52, 427, 535],
  "p4": [472, 305, 77, 43, 351, 537],
  "p3": [552, 328, 75, 42, 211, 539],
  "f0": [630, 328, 70, 41, 240, 455],
  "f2": [920, 335, 67, 40, 354, 461],
  "f1": [4, 344, 37, 38, 311, 449],
  "d0": [44, 344, 83, 30, 113, 579],
  "d1": [130, 344, 100, 29, 323, 585],
  "d2": [234, 344, 82, 27, 461, 579],
  "d4": [832, 351, 77, 27, 386, 572],
  "d3": [704, 353, 64, 23, 193, 573]
};
const pattes = [[[304, 485], [253, 468], [221, 544], [170, 591]], [[321, 462], [326, 476], [335, 547], [357, 598]], [[361, 485], [408, 473], [442, 546], [488, 590]], [[301, 498], [283, 508], [269, 542], [226, 583]], [[386, 493], [382, 508], [372, 542], [416, 582]]];
// Pointes suivies dans les quatre planches, puis rééchantillonnées entre deux poses.
const angles = [31.7, 55.5, 44.3, 14.9, 5.3, 32.4, 38.1, 40.8, 38.8, 33.5, 28.1, 24.6, 25.2, 29, 35.9, 43.5, 48.5, 48, 40, 28.7, 17.3, 12, 14.9, 25.3, 39, 51.6, 57.1, 55.6, 46.6, 31.9, 20.5, 12.7, 14.9, 26, 41, 52, 53.8, 47.5, 35.2, 25.9, 21.9, 23.4, 29, 36.6, 42.1, 42.1, 36.1, 27.7, 20.6, 18.8, 20.4, 26.9, 36.6, 46.1, 48, 41.5, 29.3, 16.9, 8.8, 8.5, 15.4, 27.6, 40, 48.4, 50.5, 44.8, 33.6, 21.5, 13.3, 12.7, 18.8, 29.3, 37.8, 41.8, 40.5, 34.6, 29, 24, 23.4, 27];
const fil = [27, 27, 30, 30, 30, 32, 30, 30, 26, 24, 24, 24, 26, 29, 32, 36, 38, 38, 38, 35, 39, 41, 45, 51, 56, 62, 66, 69, 72, 72, 72, 72, 74, 74, 77, 78, 83, 84, 87, 92, 95, 95, 98, 99, 98, 96, 93, 90, 89, 87, 84, 83, 83, 84, 90, 98, 108, 119];
const clip = x => max(0, min(1, x)),
  mod = (x, n) => x - n * floor(x / n),
  mix = (a, b, t) => a + (b - a) * t;
const ease = x => {
  x = clip(x);
  return x * x * (3 - 2 * x);
};
const ramp = (t, a, b) => ease((t - a) / (b - a)),
  win = (t, a, b, c, d) => ramp(t, a, b) * ramp(t, d, c);
function trace(t, values, start, count, loop = false) {
  const at = i => values[start + (loop ? mod(i, count) : min(max(i, 0), count - 1))];
  const k = floor(t),
    u = t - k,
    a = at(k - 1),
    b = at(k),
    c = at(k + 1),
    d = at(k + 2);
  return b + u * .5 * (c - a + u * (2 * a - 5 * b + 4 * c - d + u * (3 * (b - c) + d - a)));
}
function cle(t, ...keys) {
  for (let i = 2; i < keys.length; i += 2) if (t <= keys[i]) return mix(keys[i - 1], keys[i + 1], ramp(t, keys[i - 2], keys[i]));
  return keys[keys.length - 1];
}
function map(x, y, X, Y, deg = 0, sx = 1, sy = 1) {
  const a = cos(deg * D) * sx,
    b = sin(deg * D) * sx,
    c = -sin(deg * D) * sy,
    d = cos(deg * D) * sy;
  return [a, b, c, d, X - a * x - c * y, Y - b * x - d * y];
}
const xy = ([a, b, c, d, e, f], x, y) => [a * x + c * y + e, b * x + d * y + f];
function os(o, z, b, e) {
  const a = atan2(e[1] - b[1], e[0] - b[0]) - atan2(z[1] - o[1], z[0] - o[0]);
  const s = hypot(e[1] - b[1], e[0] - b[0]) / hypot(z[1] - o[1], z[0] - o[0]);
  return map(...o, ...b, a / D, s, s);
}
// Un tirage initial indépendant du jeu, puis des tirages aux changements
// de gestes. Seul le geste en cours et les deux derniers noms sont utiles.
function hasard(graine) {
  let x = graine >>> 0;
  return () => {
    x = x + 0x6d2b79f5 >>> 0;
    let a = Math.imul(x ^ x >>> 15, 1 | x);
    a ^= a + Math.imul(a ^ a >>> 7, 61 | a);
    return ((a ^ a >>> 14) >>> 0) / 4294967296;
  };
}
const noms = ['rafale', 'battement', 'rhume', 'regard', 'patte', 'groin', 'toilette'];
const poids = [23, 19, 17, 17, 12, 12, 23];
const repos = {
  phase: 'idle',
  debut: 0,
  fin: 0,
  force: 1,
  sens: 1,
  variation: 0
};
function conduite() {
  const graine = crypto.getRandomValues(new Uint32Array(1))[0];
  const court = 1450,
    long = 4700;
  const rng = hasard(graine),
    decalage = rng() * 5310;
  let precedent = '',
    avant = '',
    dernierVol = -1,
    derniereToilette = -1;
  let geste = repos,
    prochaine = attendre(true);
  function attendre(initial = false) {
    const u = rng();
    // Plus de pauses moyennes que de très longues pauses.
    return court + (long - court) * (initial ? .46 : 1) * (.35 * u + .65 * u * u);
  }
  function ajouter(nom) {
    const debut = prochaine;
    const longueur = modes[nom] * (.90 + .205 * rng());
    const e = {
      phase: nom,
      debut,
      fin: debut + longueur,
      force: .91 + .16 * rng(),
      sens: rng() < .5 ? -1 : 1,
      variation: rng()
    };
    if (nom === 'rafale') dernierVol = debut;
    if (nom === 'toilette') derniereToilette = debut;
    avant = precedent;
    precedent = nom;
    prochaine = e.fin + attendre();
    return e;
  }
  function choisir() {
    const a = poids.map((n, i) => {
      if (noms[i] === precedent) return 0;
      const bonus = noms[i] === 'rafale' ? 1 + 2.7 * ramp(prochaine - max(0, dernierVol), 7000, 16000) : noms[i] === 'toilette' ? 1 + 1.9 * ramp(prochaine - max(0, derniereToilette), 15000, 30000) : 1;
      return n * bonus * (noms[i] === avant ? .47 : 1);
    });
    let x = rng() * a.reduce((s, n) => s + n, 0);
    for (let i = 0; i < a.length; i++) {
      x -= a[i];
      if (x < 0) return noms[i];
    }
    return noms[a.findLastIndex(x => x > 0)];
  }
  // Le temps fourni par la fiche est local, croissant et suspendu hors champ.
  return ms => {
    if (ms - prochaine > 60000) prochaine = ms + attendre();
    while (prochaine <= ms) geste = ajouter(choisir());
    return pose(ms, ms < geste.fin ? geste : repos, decalage);
  };
}
// Interpolation à vitesse et accélération nulles aux bornes.
function doux(u) {
  u = clip(u);
  return u * u * u * (10 + u * (6 * u - 15));
}
const fondu = (x, a, b) => doux((x - a) / (b - a));
const zone = (x, a, b, c, d) => fondu(x, a, b) * fondu(x, d, c);
function respiration(ms, decalage) {
  const t = (ms + decalage) * .001;
  // Modulation lente de l'amplitude, du rythme et de la durée d'expiration.
  const phi = T * (t * .591 + .064 * sin(t * 1.277) + .029 * sin(t * 2.503) + .116 * sin(t * .463));
  const phase = phi + .155 * sin(phi - .33) + .102 * (1 - cos(phi));
  return (.5 - .5 * cos(phase)) * (.844 + .115 * sin(.983 * t - .65) + .076 * sin(1.947 * t + 1.6));
}
// Les deux tarses glissent en sens inverse sur une même tangente.
// Deux séries séparées par une hésitation. Le second mouvement est plus haut.
function friction(u, e) {
  const k = e.variation,
    q = u + .011 * sin(T * u) * e.sens;
  const premier = zone(q, .165, .233, .416, .479);
  const second = zone(q, .496, .561, .758, .817);
  const pause = zone(q, .401, .48, .5, .584);
  const transfert = zone(q, .016, .20, .809, .991);
  const p1 = T * (q - .175) * (8.3 + 1.31 * k);
  const p2 = T * (q - .493) * (10.1 + 1.22 * k);
  const course = e.sens * e.force * (premier * sin(p1) + second * .93 * sin(p2));
  const contretemps = e.sens * (premier * sin(p1 - .92) + second * sin(p2 - .99));
  const inclinaison = -46 - 11 * fondu(q, .42, .71) + 6 * pause + 4 * contretemps;
  return {
    transfert,
    course,
    contretemps,
    pause,
    angle: inclinaison,
    proche: zone(q, .011, .179, .817, .968),
    loin: zone(q, .044, .194, .799, .989),
    x: 560 + 4 * pause + 3.1 * contretemps + 2 * sin(12 * q),
    y: 528 + 7 * pause - 7 * fondu(q, .47, .649) + 3.6 * contretemps
  };
}
function laver(g, i, b, z, e, E, deport) {
  const pres = i === 2,
    poids = pres ? g.proche : g.loin,
    signe = pres ? 1 : -1;
  const an = g.angle * D,
    ux = cos(an),
    uy = sin(an);
  const ecart = signe * 6.2,
    course = signe * 14.8 * g.course;
  const direction = g.angle - (pres ? 15 : 11) - signe * 3;
  const pivot = direction * D,
    px = pres ? 27 : 23,
    py = pres ? 6 : 5;
  const x = g.x + course * ux - ecart * uy - px * cos(pivot) + py * sin(pivot);
  const y = g.y + deport + course * uy + ecart * ux - px * sin(pivot) - py * cos(pivot);
  const arc = 4 * poids * (1 - poids);
  e[0] = mix(e[0], x, poids) + (pres ? 20 : 9) * arc;
  e[1] = mix(e[1], y, poids) - (pres ? 3 : 12) * arc;
  b[0] += poids * (pres ? 10 : 43);
  b[1] += poids * (pres ? -1 : 3);
  z[0] = mix(z[0], (pres ? 466 : 474) + .49 * course * ux, poids);
  z[1] = mix(z[1], (pres ? 575 : 529) + .25 * course * uy + deport, poids);
  return map(...E, ...e, direction * poids);
}
function pose(ms, e, decalage) {
  const phase = e.phase;
  const u = phase === 'idle' ? 0 : clip((ms - e.debut) / (e.fin - e.debut));
  const f = phase === 'rafale' ? u * 35 : -10,
    h = phase === 'rhume' ? u * 75 : -10,
    j = phase === 'battement' ? u * 15 : -10;
  const t = phase === 'rafale' ? 75 + f : phase === 'rhume' ? 125 + h : phase === 'battement' ? 110 + j : 0;
  const s = (ms + decalage) * .001;
  const energie = e.force,
    variation = e.variation;
  const v = zone(f, 2.4, 6.6, 23.5, 28.2);
  const effort = zone(f, .45, 4.6, 17, 26.8);
  const vol = zone(f, 5.3, 14, 20, 27.7);
  const souffle = respiration(ms, decalage) * (1 - .82 * effort);
  const retard = respiration(ms - 118, decalage) * (1 - .72 * effort);
  const compression = cle(f, 0, 0, 3.8, 11, 7, 0, 26, 0, 28.8, 14, 31.8, -3.3, 35, 0);
  // Poussée, suspension brève puis chute accélérée suivie d'un amorti.
  const chute = clip((f - 20.2) / 7.6);
  const hauteur = energie * (54 * ramp(f, 5.6, 14) + 4.8 * win(f, 14, 16.9, 17.1, 20.2)) * (1 - chute ** 3 * (4 - 3 * chute));
  const vibrato = v * sin(f * 2.694 + .8 * variation);
  const actif = zone(h, 0, 6, 67, 75);
  const museau = phase === 'groin' ? energie * (win(u, 0, .24, .31, .53) + .60 * win(u, .45, .63, .69, 1)) : 0;
  const gratte = phase === 'patte' ? zone(u, 0, .33, .68, 1) : 0;
  const geste = phase === 'toilette' ? friction(u, e) : null;
  const assise = geste?.transfert ?? 0,
    frictionNez = geste?.contretemps ?? 0;
  const sniff = win(h, 13, 20, 22, 28) + museau * .69;
  const tic = win(h, 45, 49, 50, 54),
    peur = win(h, 53, 61, 65, 73);
  const ordinaire = zone(j, 0, 3.3, 11.3, 15),
    pulsation = sin(T * j / 7.5) * ordinaire;
  const mouvement = actif * (5.1 * sin(T * h / 37) + 2.1 * sin(T * h / 9.5));
  const dx = -2.5 * souffle + .63 * sin(s * 2.81) + vol * (6 * sin(.27 * f - 2) + 2) * e.sens + .83 * vibrato - 5 * peur - 2 * sniff - 2.5 * gratte - 5.5 * assise;
  const dy = -hauteur + compression - 11.2 * souffle + vibrato * 1.35 + mouvement - 9 * peur + 3.1 * pulsation + 1.5 * gratte - 2.4 * assise;
  const angle = 1.1 * souffle + .13 * sin(s * 1.51) + cle(f, 0, 0, 4, 1.8, 11, -3.3, 17, -1, 24, 2.1, 28, 2.7, 33, 0) + .29 * vibrato - 2.2 * peur - 1.6 * assise;
  const corps = map(345, 379, 345 + dx, 379 + dy, angle, 1 + .033 * souffle + .0015 * compression, 1 + .038 * souffle - .0035 * compression);
  const [nx, ny] = xy(corps, 410, 387);
  const tete = map(410, 387, nx + 2.4 * retard - 2 * sniff - 1.6 * effort, ny + 3.1 * retard - 5 * sniff + 1.12 * vibrato + 1.6 * tic + 3.6 * effort, angle - 2.1 * retard - 5 * sniff + 2 * tic - 3.8 * peur + compression * .155 + 1.85 * effort + .34 * sin(1.59 * s) + 1.35 * gratte - 1.25 * assise + .31 * frictionNez);
  const renifle = sniff + .48 * tic + .35 * win(h, 31, 34, 34, 38) + .21 * retard + .22 * effort + .23 * assise + .17 * frictionNez + .29 * (geste?.pause ?? 0);
  const groin = map(546, 409, 546 + 3 * renifle + 2.7 * frictionNez, 409 - 3.2 * renifle + sin(h * .75) * actif * 1.8 + .62 * vibrato - 2.1 * frictionNez, -2.5 * renifle + 2.3 * frictionNez, 1 + .17 * renifle, 1 - .085 * renifle);
  const source = xy(tete, ...xy(groin, 534, 455));
  const yeux = [xy(tete, 477, 373), xy(tete, 578, 358)];
  const oeil = i => {
    const retard = (e.sens > 0 ? i : 1 - i) * (.108 + .097 * variation);
    return phase === 'regard' ? win(u - retard, .02, .215, .302, .548) : 0;
  };
  const cligne = [max(oeil(0), win(h, 16, 19, 22, 25), win(h, 46, 49, 50, 53)), max(oeil(1), win(h, 25, 28, 31, 34), win(h, 49, 52, 54, 57))];
  // Pli en biais, avec une vraie fente ouverte au lieu d'un clignement tenu.
  const plisse = [effort * (.79 + .15 * win(f, 3, 6, 10, 14) + .032 * vibrato), zone(f, 1.15, 5.5, 18.3, 27.1) * (.86 + .082 * win(f, 4, 7, 11, 15) - .032 * vibrato)];
  const aileRepos = 14;
  let ailes = aileRepos;
  if (phase === 'rafale') ailes = cle(f, 0, 14, 2.1, 8, 4.4, 51, 5.7, 13, 7.6, 49, 21, 24, 24.3, 50, 25.9, 9, 27.9, 43, 30.5, 10, 32.4, 18, 35, 14);
  if (phase === 'battement') ailes = mix(aileRepos, trace(j / 1.5, angles, 0, 5, true), ordinaire);
  if (phase === 'rhume') ailes = mix(aileRepos, trace(h, angles, 5, 75), actif);
  // Les attaches subissent exactement la transformation du thorax. La membrane
  // est rigide, elle prend son inclinaison mais ne s'étire pas avec l'abdomen.
  const base = xy(corps, 342, 345),
    fond = xy(corps, 347, 258);
  const sensAction = e.sens;
  const phasePatte = u;
  // Les genoux suivent le thorax. Le tarse, fixé au sol, libère sa prise en vol.
  const membres = pattes.map(([A, B, C, E], i) => {
    const front = i === 2,
      arriere = i === 0,
      sens = arriere || i === 3 ? -1 : 1;
    const anime = arriere ? max(win(h, 1, 7, 7, 13), win(h, 23, 28, 29, 35), .72 * win(h, 41, 46, 48, 53)) : front ? max(win(h, 11, 18, 21, 26), .54 * win(h, 26, 30, 31, 37), .42 * win(h, 49, 53, 54, 57), .88 * win(h, 59, 63, 67, 73)) : i === 1 ? .4 * win(h, 34, 38, 38, 43) : i === 3 ? .24 * win(h, 11, 15, 16, 21) : .32 * win(h, 4, 8, 8, 12);
    const main = sensAction === 1 ? 2 : 0;
    const leve = max(anime, i === main ? gratte * (.53 + .071 * sin(T * phasePatte * 2.7 + .26)) : 0);
    const flight = win(f, 6.6 + i * .31, 13 + i * .34, 20 + i * .2, 26.8);
    const pli = cle(f, 0, 0, 3, 1, 6, 0, 26, 0, 28, 1, 32, 0);
    const a = xy(corps, ...A),
      b = xy(corps, ...B);
    b[0] += sens * (5 * pli + 5 * flight + 6 * leve);
    b[1] += 3 * pli - 3 * flight - 3 * leve;
    const swing = sin(f * .39 + i * .8);
    const e = [E[0] + flight * (-sens * (i === 1 ? 10 : 29) + 9 * swing + dx) + (front ? 16 : arriere ? -27 : 4) * leve, E[1] - max(0, hauteur - (9 + 4 * sin(i * 1.1)) * flight) + (front ? -106 : arriere ? -70 : -53) * leve + flight * (3.3 * swing + 2)];
    // Intersection des deux cercles du tibia et du tarse, avec une petite marge de flexion.
    const u = e[0] - b[0],
      w = e[1] - b[1],
      l = hypot(u, w) || 1;
    let r1 = hypot(C[0] - B[0], C[1] - B[1]),
      r2 = hypot(E[0] - C[0], E[1] - C[1]);
    const defaut = l + .25 - r1 - r2;
    const stretch = 1 + .5 * (defaut + sqrt(defaut * defaut + 51)) / (r1 + r2);
    r1 *= stretch;
    r2 *= stretch;
    const along = min(l, max(0, (l * l + r1 * r1 - r2 * r2) / (2 * l)));
    const side = sqrt(max(0, r1 * r1 - along * along)) * (i === 1 ? 1 : sens);
    let z = [b[0] + (along * u - side * w) / l, b[1] + (along * w + side * u) / l];
    if (front && leve > .05) {
      const blend = ramp(leve, .05, .80);
      z = [mix(z[0], b[0] + 36 - 14 * leve, blend), mix(z[1], b[1] + 76 - 24 * leve, blend)];
      e[0] = mix(e[0], z[0] + 60 - 4 * leve, blend);
      e[1] = mix(e[1], z[1] + 33 - 66 * leve, blend);
    }
    const roll = atan2(e[1] - z[1], e[0] - z[0]) - atan2(E[1] - C[1], E[0] - C[0]);
    const toes = geste && (front || i === 4) ? laver(geste, i, b, z, e, E, .49 * dy) : map(...E, ...e, atan2(sin(roll), cos(roll)) / D * max(.79 * flight, .82 * ramp(leve, 0, .65)));
    return {
      a,
      b,
      z,
      e,
      toes,
      haut: os(A, B, a, b),
      bas: os(B, C, b, z),
      pied: os(C, E, z, e)
    };
  });
  const mucus = zone(h, 0, 5, 69, 75);
  const len = trace(min(57, max(0, h)), fil, 0, 58);
  const goutte = [source[0] + sin(h * .39) * min(len * .18, 11) - 2, source[1] + len - 12];
  const detache = h >= 57.5,
    impact = 62;
  if (detache) {
    // Position de rupture dans le repère du monde, calculée une seule fois
    // et gardée pendant la chute même si la mouche recule.
    if (!e.depart) {
      const debutChute = e.debut + (e.fin - e.debut) * (57.5 - .000001) / 75;
      e.depart = pose(debutChute, e, decalage).goutte;
    }
    const k = clip((h - 57.5) / (impact - 57.5));
    goutte[0] = mix(e.depart[0], 558, k);
    goutte[1] = mix(e.depart[1], 593, .4 * k + .6 * k * k);
  }
  const balancier = 1.75 * sin(s * 4.2) + 1.2 * sin(s * 2.83) + v * 5.4 * sin(f * 2.51) - 2.4 * (geste?.course ?? 0);
  // Juste après la rupture, le filet repart du point exact de séparation.
  const retrait = fondu(h, 57.5, 60.8);
  const pointe = [mix(source[0] + balancier - 1, detache ? mix(e.depart[0], source[0] + 1.6 * sin(.7 * h), retrait) : goutte[0], mucus), mix(source[1] + 15 + 3 * souffle + 1.6 * sin(s * 5.7) - 1.4 * frictionNez, detache ? mix(e.depart[1], source[1] + 12, retrait) : goutte[1], mucus)];
  return {
    ms,
    t,
    phase,
    corps,
    tete,
    groin,
    source,
    yeux,
    cligne,
    plisse,
    ailes,
    base,
    fond,
    v,
    hauteur,
    membres,
    geste,
    pointe,
    souffle,
    mucus,
    goutte,
    detache,
    impact,
    dx,
    dy,
    compression,
    angle,
    progression: u,
    balancier,
    f,
    h
  };
}
function support(w, h) {
  if (typeof OffscreenCanvas !== 'undefined') return new OffscreenCanvas(w, h);
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}
export function createRenderer([image]) {
  const lire = conduite();
  function sprite(c, key, m, retrait = 0) {
    const [x, y, w, h, X, Y] = pieces[key];
    if (m) {
      c.save();
      c.transform(...m);
    }
    c.drawImage(image, x + retrait, y, w - retrait, h, X + retrait, Y, w - retrait, h);
    if (m) c.restore();
  }
  function aile(c, loin, base, angle, alpha, echelle = 1) {
    if (alpha <= .001) return;
    const origine = loin ? [347, 258] : [342, 345];
    const deg = angle - 31.7;
    // Rotation de la membrane et raccourcissement apparent en bout de course.
    const sx = echelle * (1 - .001 * max(0, deg)),
      sy = echelle * (1 - .008 * max(0, -deg));
    c.save();
    c.globalAlpha *= alpha;
    c.translate(...base);
    c.rotate((loin ? .94 : 1) * D * deg);
    c.scale(sx, sy);
    c.translate(-origine[0], -origine[1]);
    sprite(c, loin ? 'loin' : 'aile');
    c.restore();
  }
  // Deux éventails d'exposition statiques. Pas de lecture des pixels pendant le jeu.
  const flous = [];
  function voile(c, loin, base, phase, opacite) {
    const k = loin ? 1 : 0,
      s = loin ? 214 : 346;
    if (!flous[k]) {
      const b = support(s + 12, s + 48),
        g = b.getContext('2d');
      g.globalCompositeOperation = 'lighter';
      for (let j = 0; j < 68; j++) {
        const angle = 26.5 + 32.5 * sin((j + .5) * PI / 68 - PI / 2);
        aile(g, loin, [s, s], angle, .011, .926);
      }
      flous[k] = b;
    }
    c.save();
    c.globalAlpha *= opacite * (.58 + .19 * cos(phase));
    c.translate(...base);
    c.rotate(.028 * sin(phase));
    c.drawImage(flous[k], -s, -s);
    c.restore();
  }
  function battement(c, p, loin, details) {
    const b = loin ? p.fond : p.base,
      t = p.f,
      v = p.v,
      phase = t * 2.554 + (loin ? .22 : 0);
    c.save();
    c.translate(...b);
    c.rotate(p.angle * D);
    c.translate(-b[0], -b[1]);
    if (v < 1) aile(c, loin, b, p.ailes, 1 - v, 1 - v * .09);
    if (v <= 0) {
      c.restore();
      return;
    }
    const flash = 1 - win(t, 12.5, 14.5, 17.5, 20.5);
    if (details && flash > 0) voile(c, loin, b, phase, v * flash);
    // À pleine vitesse, la membrane se confond avec sa traînée, puis disparaît.
    const a = 26 + 31 * sin(phase);
    const alpha = v * flash * (details ? .075 : .10) * sin(phase) ** 4;
    aile(c, loin, b, a, alpha, .932);
    if (!details) {
      c.restore();
      return;
    }
    c.save();
    c.translate(...b);
    const opacite = c.globalAlpha;
    const rayon = loin ? 170 : 299;
    for (let i = 0; i < (loin ? 3 : 6); i++) {
      const u = mod(.123 + t * .383 + i * .382, 1),
        ang = PI + (-6 + 52 * u) * D;
      c.globalAlpha = opacite * v * win(u, 0, .15, .85, 1);
      c.beginPath();
      c.arc(0, 0, rayon - 13 * (i % 3) + 4 * cos(phase + i), ang, ang + D * (4 + 9 * sin(PI * u)));
      c.strokeStyle = loin ? '#f0d7ff47' : i % 3 === 0 ? '#fff9ecbc' : '#fff4e260';
      c.lineWidth = i === 1 ? 2.55 : 1.65;
      c.stroke();
    }
    c.restore();
    c.restore();
  }
  const noir = '#02010b';
  function rond(c, x, y, rx, ry, col) {
    if (rx < .1 || ry < .1) return;
    c.beginPath();
    c.ellipse(x, y, rx, ry, 0, 0, T);
    c.fillStyle = col;
    c.fill();
  }
  function trait(c, a, b, r, col) {
    c.strokeStyle = col;
    c.lineWidth = r;
    c.beginPath();
    c.moveTo(...a);
    c.lineTo(...b);
    c.stroke();
  }
  function patte(c, p, i) {
    const {
      a,
      b,
      z,
      e,
      toes,
      haut,
      bas,
      pied
    } = p.membres[i];
    trait(c, a, b, i === 1 ? 11 : 15, noir);
    trait(c, b, z, i >= 3 ? 21 : 15, noir);
    trait(c, z, e, i === 1 ? 13 : 15, noir);
    if (i < 3) {
      sprite(c, 'f' + i, haut);
      sprite(c, 't' + i, bas);
    }
    const levage = p.geste ? i === 2 ? p.geste.proche : i === 4 ? p.geste.loin : 0 : 0;
    sprite(c, 'p' + i, pied);
    if (levage > 0) {
      // Le poignet se déplie et expose le dessus des griffes à la lumière.
      c.save();
      c.globalAlpha *= levage;
      const pres = i === 2;
      const x = z[0],
        y = z[1];
      c.translate(x, y);
      c.rotate(atan2(e[1] - y, e[0] - x));
      c.fillStyle = pres ? '#201a2c' : '#171525';
      c.fillRect(-6, -8, 17, 7);
      c.fillRect(4, -6, 19, 3);
      c.fillRect(26, -5, 9, 3);
      c.fillStyle = pres ? '#58465b' : '#392f45';
      c.fillRect(-4, -7, 8, 4);
      c.fillRect(2, -8, 6, 2);
      c.fillRect(11, -6, 8, 2);
      c.fillStyle = pres ? '#988596' : '#625368';
      c.fillRect(-2, -7, 4, 2);
      c.restore();
    }
    sprite(c, 'd' + i, toes, round((i === 2 ? 21 : 24) * fondu(levage, 0, .37)));
    if (levage > 0) {
      c.save();
      c.globalAlpha *= levage;
      c.transform(...toes);
      const pres = i === 2,
        [x, y] = pattes[i][3];
      const ton = pres ? '#75485e' : '#534158';
      for (let j = 0; j < 3; j++) {
        const a = x + (pres ? 5 : 1) + j * 13,
          b = y + 4 + (j !== 1 ? 1 : -2);
        c.beginPath();
        c.moveTo(a, b);
        c.quadraticCurveTo(a + 8, b - 1, a + 15, b + 7);
        c.lineWidth = 3.5;
        c.strokeStyle = ton;
        c.stroke();
        trait(c, [a + 2, b], [a + 6, b + 1], 2, pres ? '#c08891' : '#987385');
      }
      c.restore();
    }
  }
  function cligner(c, i, fermeture) {
    if (fermeture <= 0) return;
    // Deux masques dévoilent le dessin original de la paupière depuis ses deux bords.
    const x = i ? 578 : 477,
      y = i ? 367 : 379,
      w = i ? 33 : 55,
      h = i ? 53 : 67;
    const vide = (1 - fermeture) ** 1.4 * h;
    c.save();
    c.beginPath();
    for (let s of [-1, 1]) {
      const l = x - w - 4,
        r = x + w + 4;
      c.moveTo(l, y + s * (h + 9));
      c.lineTo(l, y + s * vide - 7);
      c.quadraticCurveTo(x, y + s * vide + 9, r, y + s * vide - 7);
      c.lineTo(r, y + s * (h + 9));
      c.closePath();
    }
    c.clip();
    sprite(c, i ? 'autre' : 'oeil');
    c.restore();
  }
  function plisser(c, i, s) {
    if (s <= 0) return;
    const cx = i ? 577 : 477,
      cy = i ? 359 : 373,
      rx = i ? 31 : 53,
      ry = i ? 43 : 60;
    const sens = i ? -1 : 1;
    // Le bord interne est plus bas. Le pli extérieur remonte vers la tempe.
    const courbe = (x, haut) => {
      const z = x * sens;
      const pente = .235 * z * s;
      const contour = haut ? .097 * (1 - z * z) : -.14 * (1 - z * z);
      const ecart = (1 - s) * 1.03 + .111;
      return cy + ry * (pente + contour * s - .045 * s + (haut ? -ecart : ecart));
    };
    function bord(haut) {
      c.moveTo(cx - 1.13 * rx, courbe(-1.13, haut));
      c.quadraticCurveTo(cx, 2 * courbe(0, haut) - .5 * (courbe(-1.13, haut) + courbe(1.13, haut)), cx + 1.13 * rx, courbe(1.13, haut));
    }
    c.save();
    c.beginPath();
    c.ellipse(cx, cy, rx + .2, ry, 0, 0, T);
    c.clip();
    for (const haut of [true, false]) {
      const limite = cy + (haut ? -ry : ry) * 1.4;
      c.save();
      c.beginPath();
      bord(haut);
      c.lineTo(cx + rx * 1.13, limite);
      c.lineTo(cx - rx * 1.13, limite);
      c.closePath();
      c.clip();
      sprite(c, i ? 'autre' : 'oeil');
      if (!haut) {
        c.save();
        c.globalAlpha *= ramp(s, .28, .66);
        c.fillStyle = '#37233b';
        c.fillRect(cx - rx, cy - ry, 2 * rx, ry * 1.78);
        c.beginPath();
        c.moveTo(cx - rx, cy + ry * .35);
        c.quadraticCurveTo(cx, cy + ry * .81, cx + rx, cy + ry * .35);
        c.lineTo(cx + rx, cy + ry);
        c.lineTo(cx - rx, cy + ry);
        c.fillStyle = '#301c34';
        c.fill();
        c.beginPath();
        bord(false);
        c.lineWidth = i ? 13 : 19;
        c.strokeStyle = '#5e3853';
        c.stroke();
        c.restore();
      }
      c.globalAlpha *= ramp(s, .02, .55);
      c.beginPath();
      bord(haut);
      c.strokeStyle = haut ? '#35162f' : '#2b1327';
      c.lineWidth = i ? 7 : 10;
      c.stroke();
      c.strokeStyle = haut ? '#a95474' : '#73435d';
      c.lineWidth = i ? 3.5 : 5;
      c.stroke();
      c.strokeStyle = '#130d20';
      c.lineWidth = 1.8;
      c.stroke();
      if (haut) {
        c.beginPath();
        c.moveTo(cx - sens * .86 * rx, cy - .65 * ry);
        c.quadraticCurveTo(cx - .35 * sens * rx, cy - .43 * ry, cx + sens * .66 * rx, cy - .39 * ry);
        c.strokeStyle = '#35182fb0';
        c.lineWidth = i ? 2.3 : 3.1;
        c.stroke();
      }
      c.restore();
    }
    const xx = -.48 * sens,
      top = courbe(xx, true),
      bas = courbe(xx, false);
    if (bas > top + 3) {
      c.globalAlpha *= ramp(s, .48, .76);
      const r = min((bas - top) * .22, i ? 1.7 : 2.65);
      rond(c, cx + xx * rx, top + .43 * (bas - top), r, r, '#efeaf5');
      rond(c, cx + (xx + .18 * sens) * rx, top + .63 * (bas - top), r * .57, r * .57, '#c8d7e5');
    }
    c.restore();
  }
  function perle(c, x, y, r, s) {
    if (r < .25) return;
    rond(c, x, y, r + 2, s + 2, '#0e1920');
    rond(c, x, y, r, s, '#305141');
    rond(c, x - .7, y - .9, .84 * r, .86 * s, '#68973d');
    rond(c, x - .19 * r, y - .16 * s, .64 * r, .68 * s, '#a5cf60');
    rond(c, x - .32 * r, y - .28 * s, .38 * r, .42 * s, '#daf488');
    rond(c, x - .39 * r, y - .48 * s, .23 * r, .19 * s, '#ffffe4');
    if (r > 7) rond(c, x + r * .41, y + s * .31, r * .12, s * .16, '#c6f097');
  }
  function bave(c, p, details) {
    const h = p.h,
      [x, y] = p.source,
      [a, b] = p.goutte;
    const u = p.mucus;
    c.save();
    const r = mix(7, 6 + 5.9 * ramp(h, 5, 40), u);
    const [bx, by] = p.pointe;
    const m = (x + bx) / 2 - 5.7 * sin(.42 * h) * u;
    for (const [col, w] of [['#172930', 9], ['#6fa342', 6], ['#cef187', 2.4]]) {
      const o = w === 2.4 ? -1 : 0;
      c.strokeStyle = col;
      c.lineWidth = w * (1 - .64 * win(h, 53, 57.5, 57.5, 59));
      c.beginPath();
      c.moveTo(x + o, y);
      c.bezierCurveTo(x + o, y + (by - y) * .43, m + o, y + .64 * (by - y), bx + o, by);
      c.stroke();
    }
    perle(c, x, y, 6.4, 6.2);
    if (p.detache) perle(c, bx, by, mix(7, 4.6, u), mix(8.05, 6.1, u));
    if (h < p.impact) perle(c, p.detache ? a : bx, p.detache ? b : by, r, r * (1.15 + .16 * sin(.4 * h) * u + .19 * win(h, 55, 59, 61, 62)));
    if (by - y < 30) {
      c.save();
      c.globalAlpha *= 1 - fondu(by - y, 19, 30);
      trait(c, [x, y + 3], [bx, by - 4], 7.1, '#70a440');
      trait(c, [x - 1.1, y + 2], [bx - 1, by - 3], 3.7, '#bde667');
      c.restore();
    }
    c.restore();
    if (h < p.impact) return;
    const dt = h - p.impact;
    c.save();
    c.globalAlpha *= 1 - ramp(dt, 7, 11);
    const R = 14 + 25 * ramp(dt, 0, 3);
    rond(c, 558, 600, R + 2, 7, '#122022');
    rond(c, 558, 600, R, 5.6, '#567849');
    rond(c, 558, 599, R * .85, 3.8, '#a9cd62');
    rond(c, 549, 598, R * .36, 1.9, '#efffab');
    for (let i = 0; i < (details ? 8 : 3); i++) {
      const z = dt / (5.3 + 2.7 * sin(3.43 * i + 1.4));
      if (z >= 1) continue;
      const X = 558 + (i % 2 ? -1 : 1) * (11 + i * 19 % 62) * z,
        Y = 596 - 4 * z * (1 - z) * (14 + i * 6);
      perle(c, X, Y, (5 - i * .36) * (1 - z * .64), 5.5 - z * 3);
    }
    c.restore();
  }
  const ombre = support(570, 44),
    o = ombre.getContext('2d');
  o.scale(285, 22);
  const g = o.createRadialGradient(1, 1, 0, 1, 1, 1);
  for (const [k, v] of [[0, .82], [.52, .68], [.82, .29], [1, 0]]) g.addColorStop(k, 'rgba(9,4,14,' + v + ')');
  o.fillStyle = g;
  o.fillRect(0, 0, 2, 2);
  function sol(c, p, details) {
    const f = p.f,
      z = p.hauteur / 54;
    c.save();
    c.globalAlpha *= 1 - .56 * z;
    c.drawImage(ombre, 53 + 29 * z, 577 - 5 * z, 570 - 58 * z, 44 + 10 * z);
    c.restore();
    if (!details) return;
    for (let i = 0; i < 14; i++) {
      const dt = f - (i < 8 ? 6 : 27) - i * 3.173 % 3;
      if (dt <= 0 || dt > 8) continue;
      const k = dt / 8,
        x = (i % 2 ? 485 : 174) + (i % 2 ? 1 : -1) * k * (54 + 28 * cos(i)),
        y = 598 - 4 * k * (1 - k) * (7 + 18 * (.5 + .5 * sin(i * 7.3)));
      c.save();
      c.globalAlpha *= sin(k * PI) * .74 * (1 - fondu(f, 31, 35));
      rond(c, x, y, 1.7 + i % 3 * .65, 1.2 + i % 2 * .7, i % 3 ? '#ae8764' : '#fce5a4');
      c.restore();
    }
  }
  function afficher(c, x, solY, p, hauteur, details) {
    c.save();
    c.translate(x, solY);
    c.scale(hauteur / 640, hauteur / 640);
    c.translate(-320, -600);
    c.imageSmoothingEnabled = true;
    c.lineCap = 'round';
    c.lineJoin = 'round';
    sol(c, p, details);
    battement(c, p, true, details);
    patte(c, p, 3);
    patte(c, p, 4);
    sprite(c, 'corps', p.corps);
    c.save();
    c.transform(...p.tete);
    sprite(c, 'tete');
    cligner(c, 0, p.cligne[0]);
    cligner(c, 1, p.cligne[1]);
    plisser(c, 0, p.plisse[0]);
    plisser(c, 1, p.plisse[1]);
    sprite(c, 'groin', p.groin);
    c.restore();
    patte(c, p, 0);
    patte(c, p, 1);
    patte(c, p, 2);
    battement(c, p, false, details);
    bave(c, p, details);
    c.restore();
  }
  return (ctx, frame) => {
    const p = lire(frame * 40);
    afficher(ctx, 0, 0, p, 640, true);
    return p.phase;
  };
}
