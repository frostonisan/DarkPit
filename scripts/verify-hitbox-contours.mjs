import assert from 'node:assert/strict';
import { comparePixels, simplifyContours, toClipPath, traceAlpha } from '../docs/js/debug/hitboxContours.js';

// Toutes les configurations locales, dont les bords, diagonales et trous.
for (let mask = 0; mask < 512; mask++) {
  const alpha = Uint8Array.from({ length: 9 }, (_, i) => (mask >> i) & 1);
  const paths = simplifyContours(traceAlpha(alpha, 3, 3, 1), 0, 0);
  const { extra, missed } = comparePixels(paths, true, alpha, 3, 3);
  assert.equal(extra + missed, 0, 'Écart sur le motif ' + mask);
}

const alpha = Uint8Array.from([
  255,255,255,255,255,0,0,
  255,  0,  0,  0,255,0,0,
  255,  0,127,  0,255,0,0,
  255,  0,  0,  0,255,0,0,
  255,255,255,255,255,0,0,
    0,  0,  0,  0,  0,1,0,
]);
const loops = traceAlpha(alpha, 7, 6, 1);
assert.deepEqual(loops.map(loop => loop.area), [25, 9, 1, 1]);
const exact = simplifyContours(loops, 0, 0);
assert.deepEqual(comparePixels(exact, true, alpha, 7, 6), { points: 16, extra: 0, missed: 0, overlap: 1 });
assert.match(toClipPath(exact, 7, 6), /^polygon\(evenodd,/);
assert.equal(toClipPath([], 7, 6), 'inset(50%)');
const ring = simplifyContours(loops, .5, 2);
assert.equal(ring.length, 2);
assert.equal(comparePixels(ring, true, alpha, 7, 6).missed, 2);
assert.equal(comparePixels(simplifyContours(loops, .5, 10), true, alpha, 7, 6).extra, 8);
assert.equal(traceAlpha(alpha, 7, 6, 127).length, 3);
assert.equal(traceAlpha(alpha, 7, 6, 128).length, 2);
assert.equal(simplifyContours(loops, 10, 0).length, 0);
assert.deepEqual(simplifyContours(loops, 0, 0), exact, 'Réglages réversibles');
console.log('PASS contours, trous, îlots, seuil, simplification et référence alpha.');
