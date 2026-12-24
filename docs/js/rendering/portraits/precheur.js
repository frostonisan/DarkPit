import { withTransparentClip } from './transparentClip.js';

// Les 51 poses de veille font l'aller-retour 0…50…1. Le geste reprend
// l'aller, puis la vidéo couvre les poses 51 à 359 du même cadre de 244 × 252.
export function createRenderer([sheet], signal) {
  return withTransparentClip(signal, {
    first: 51, fps: 30,
    idle(ctx, frame) {
      const step = frame % 100;
      const i = Math.min(step, 100 - step);
      ctx.drawImage(sheet, i % 9 * 180, Math.floor(i / 9) * 120, 180, 120, -84, -112, 180, 120);
    },
  });
}
