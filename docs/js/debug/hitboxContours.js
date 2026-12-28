// Génération hors combat et atelier index-18. Toutes les coordonnées sont
// exprimées en pixels du PNG source, indépendamment du zoom de la vue.

export const hitboxDefaults = Object.freeze({ threshold: 1, tolerance: 3, minArea: 10 });

// Chaque arête garde le pixel plein à droite. Au contact de deux coins
// en diagonale, tourner à droite sépare les deux îlots.
export function traceAlpha(alpha, width, height, threshold) {
  const stride = width + 1;
  const edges = new Uint8Array(stride * (height + 1));
  const steps = [1, stride, -1, -stride];
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = y * width + x;
      if (alpha[i] < threshold) continue;
      const v = y * stride + x;
      if (!y || alpha[i - width] < threshold) edges[v] |= 1;
      if (x === width - 1 || alpha[i + 1] < threshold) edges[v + 1] |= 2;
      if (y === height - 1 || alpha[i + width] < threshold) edges[v + stride + 1] |= 4;
      if (!x || alpha[i - 1] < threshold) edges[v + stride] |= 8;
    }
  }
  const loops = [];
  for (let start = 0; start < edges.length; start++) {
    while (edges[start]) {
      const points = [];
      let v = start, direction = -1, area = 0;
      do {
        const right = (direction + 1) % 4;
        const next = edges[v] & (1 << right) ? right : 31 - Math.clz32(edges[v]);
        const x = v % stride;
        if (next !== direction) points.push([x, Math.floor(v / stride)]);
        // Intégrale de x dy sur les segments verticaux.
        if (next === 1) area += x;
        if (next === 3) area -= x;
        edges[v] ^= 1 << next;
        v += steps[next];
        direction = next;
      } while (v !== start);
      points.push(points[0]);
      loops.push({ points, area: Math.abs(area) });
    }
  }
  return loops;
}

// Douglas-Peucker itératif sur une boucle fermée. Le dernier point,
// identique au premier, n'est pas nécessaire dans le tracé SVG ou CSS.
function simplify(points, tolerance) {
  if (!tolerance) return points.slice(0, -1);
  const kept = [];
  const stack = [0, points.length - 1];
  while (stack.length) {
    const last = stack.pop(), first = stack.pop();
    const [x, y] = points[first];
    const dx = points[last][0] - x, dy = points[last][1] - y;
    const length2 = dx * dx + dy * dy || 1;
    let max = tolerance * tolerance, split = -1;
    for (let i = first + 1; i < last; i++) {
      const u = points[i][0] - x, v = points[i][1] - y;
      const t = Math.max(0, Math.min(1, (u * dx + v * dy) / length2));
      const distance2 = (u - t * dx) ** 2 + (v - t * dy) ** 2;
      if (distance2 > max) {
        max = distance2;
        split = i;
      }
    }
    if (split === -1) kept.push(points[first]);
    else stack.push(split, last, first, split);
  }
  return kept;
}

export function simplifyContours(loops, tolerance, minArea) {
  const paths = [];
  for (const { points, area } of loops) {
    if (area < minArea) continue;
    const path = simplify(points, tolerance);
    if (path.length >= 3) paths.push(path);
  }
  return paths;
}

// polygon() n'a qu'un sous-chemin. Chaque liaison est donc parcourue
// dans les deux sens et s'annule avec la règle pair-impair, y compris
// pour les trous imbriqués. Aucun pont dans le dessin du contour.
export function toClipPath(paths, width, height) {
  if (!paths.length) return 'inset(50%)';
  const percent = n => Number(n.toFixed(4)) + '%';
  const coords = ([x, y]) => percent(x * 100 / width) + ' ' + percent(y * 100 / height);
  const vertices = paths[0].map(coords);
  if (paths.length > 1) vertices.push(vertices[0]);
  for (let i = 1; i < paths.length; i++) {
    for (const point of paths[i]) vertices.push(coords(point));
    vertices.push(coords(paths[i][0]), vertices[0]);
  }
  return 'polygon(evenodd, ' + vertices.join(', ') + ')';
}

// Comparer les centres des pixels du fichier original, sans l'anticrénelage
// du navigateur. La référence reste alpha > 0 quel que soit le seuil choisi.
export function comparePixels(paths, evenodd, alpha, width, height) {
  const rows = Array.from({ length: height }, () => []);
  for (const path of paths) {
    let [x0, y0] = path.at(-1);
    for (const [x1, y1] of path) {
      const start = Math.max(0, Math.ceil(Math.min(y0, y1) - 0.5));
      const end = Math.min(height, Math.ceil(Math.max(y0, y1) - 0.5));
      for (let y = start; y < end; y++) {
        const x = x0 + (y + 0.5 - y0) * (x1 - x0) / (y1 - y0);
        rows[y].push({ x, sign: y1 > y0 ? 1 : -1 });
      }
      x0 = x1;
      y0 = y1;
    }
  }
  let inside = 0, extra = 0, missed = 0;
  for (let y = 0; y < height; y++) {
    const row = rows[y].sort((a, b) => a.x - b.x);
    let index = 0, winding = 0;
    for (let x = 0; x < width; x++) {
      while (index < row.length && row[index].x <= x + 0.5) winding += row[index++].sign;
      const visible = alpha[y * width + x] > 0;
      if (evenodd ? winding % 2 : winding) {
        if (visible) inside++;
        else extra++;
      } else if (visible) missed++;
    }
  }
  return {
    points: paths.reduce((total, path) => total + path.length, 0),
    extra, missed, overlap: inside / (inside + extra + missed || 1),
  };
}

// Recherche bornée hors jeu. Compter aussi les liaisons CSS. Un allègement
// doit préserver à la fois les pixels visibles et les espaces transparents.
export function automaticHitbox(alpha, width, height, loops = traceAlpha(alpha, width, height, hitboxDefaults.threshold)) {
  let best;
  for (const minArea of [hitboxDefaults.minArea, 25, 50, 100, 0]) {
    if (minArea === 0 && best) break;
    // Garder le réglage moyen, sauf si le PNG est si petit que sa zone disparaît.
    const tolerance = minArea ? hitboxDefaults.tolerance : 0;
    const paths = simplifyContours(loops, tolerance, minArea);
    if (!paths.length) continue;
    const vertices = paths.reduce((n, path) => n + path.length, 0)
      + (paths.length > 1 ? 1 + 2 * (paths.length - 1) : 0);
    if (best && vertices >= best.vertices) continue;
    const score = comparePixels(paths, true, alpha, width, height);
    if (best && (score.extra > best.score.extra || score.missed > best.score.missed)) continue;
    best = { paths, vertices, score, settings: { ...hitboxDefaults, tolerance, minArea } };
  }
  if (!best) throw new Error('PNG entièrement transparent');
  return best;
}

export function hitboxRule(key, css) {
  return '.sprite.hb.' + key + '::after { clip-path: ' + css + '; }';
}
