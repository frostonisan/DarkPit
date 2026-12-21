// Rectangles des planches fournies, décalages relatifs à l'appui au sol.
// Une pose vide est intentionnelle pendant le plongeon du ver.
export function atlasRenderer(frames, index = frame => frame) {
  return images => (ctx, frame, special, variant) => {
    const pose = frames[index(frame, special, variant)];
    if (!pose) return;
    const [u, v, w, h, x, y, page = 0] = pose;
    ctx.drawImage(images[page], u, v, w, h, x, y, w, h);
  };
}
