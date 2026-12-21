// Les 24 premières poses en aller-retour précèdent le cycle complet.
export function draw(ctx, image, frame, special) {
  const pose = special ? frame : Math.min(frame, 47 - frame);
  ctx.drawImage(image, pose % 10 * 192, Math.floor(pose / 10) * 108, 192, 108, -96, -90, 192, 108);
}
