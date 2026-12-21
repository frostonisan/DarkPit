// Planches sans perte, marges transparentes retirées par groupe de poses.
// Largeur et hauteur de cellule, origine dans le carré source de 640 px.
const sheets = [[607,595,14,29], [603,603,20,19], [607,599,16,23], [614,589,9,33]];

// Rhume 40 ms, ailes 60 ms.
export const frameAt = (frame, special) => Math.floor(frame / (special ? 2 : 3));

export function createRenderer(images) {
  return (ctx, pose, special) => {
    const page = special ? 1 + Math.floor(pose / 25) : 0;
    const [w, h, x, y] = sheets[page];
    ctx.drawImage(images[page], pose % 5 * w, Math.floor(pose % 25 / 5) * h, w, h, x - 320, y - 620, w, h);
  };
}
