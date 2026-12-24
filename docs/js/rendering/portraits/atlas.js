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

// À l'échelle 1:1, même après un redimensionnement CSS, le rectangle précédent
// couvre exactement les pixels à effacer. Chaque fiche garde son propre suivi.
// Un fond animé qui dépasse la pose renvoie la zone totale à effacer au dessin suivant.
export function nativeAtlasRenderer(frames, index = frame => frame, drawBackground) {
  return images => {
    let previous, bounds;
    function draw(ctx, frame, special, variant) {
      const pose = frames[index(frame, special, variant)];
      if (pose === previous) return;
      if (bounds) {
        ctx.clearRect(bounds.x, bounds.y, bounds.width, bounds.height);
      } else if (previous) {
        const [, , w, h, x, y] = previous;
        ctx.clearRect(x, y, w, h);
      }
      bounds = drawBackground?.(ctx, frame, special, variant);
      const [u, v, w, h, x, y, page = 0] = pose;
      ctx.drawImage(images[page], u, v, w, h, x, y, w, h);
      previous = pose;
    }
    draw.nativeAtlas = true;
    return draw;
  };
}
