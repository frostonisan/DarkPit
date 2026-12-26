import { withTransparentClip } from './transparentClip.js';

// Le coffre fermé est aussi la première et la dernière pose du réveil.
export function createRenderer([coffre], signal) {
  return withTransparentClip(signal, {
    first: 0, fps: 25,
    idle(ctx) {
      ctx.drawImage(coffre, -295, -453);
    },
  });
}
