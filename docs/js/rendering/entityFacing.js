// The board keeps its original orientation during Charme. Only a permanent
// change of camp may mirror the layout, including the monster's CSS offsets.
export function setEntityFacing(box, image, layoutSide, side) {
  const mirrored = layoutSide === 'B';
  box.classList.toggle('mirror-layout', mirrored);
  image.classList.toggle('charm-turn', mirrored !== (side === 'B'));
}

// Canvas copies and directional effects are outside the mirrored frame.
// Resolve its current direction once at launch, without a layout read.
export function spriteFacesLeft(sprite) {
  const image = sprite.closest('.img-container');
  if (!image) return sprite.matches('.side-B, .sideB, .B');
  const mirrored = image.parentElement.classList.contains('B');
  return mirrored !== image.matches('.flip-horizontal, .surprised, .charm-turn');
}

export function syncEntitySideView(entity, layoutSide) {
  const { id, side } = entity;
  const box = document.getElementById(`Box_Entite_${id}`);
  const image = document.getElementById(`imgContainer_${id}`);
  const hud = document.getElementById(`headsup-container_${id}`);
  const scan = document.getElementById(`ScanEntity_${id}`);
  if (box && image) setEntityFacing(box, image, layoutSide, side);
  for (const root of [box, hud, scan]) {
    if (!root) continue;
    for (const node of [root, ...root.querySelectorAll('[class]')]) {
      // The sprite container also supplies the base mirror to impact poses.
      const nodeSide = node.classList.contains('sprite-container') ? layoutSide : side;
      for (const prefix of ['', 'side-', 'img-side-']) {
        const previous = ['A', 'B', 'neutral'].find(camp => node.classList.contains(prefix + camp));
        if (previous && previous !== nodeSide) node.classList.replace(prefix + previous, prefix + nodeSide);
      }
    }
  }
  const camp = scan?.querySelector('.entity-camp');
  if (camp) camp.textContent = `Camp ${side === 'neutral' ? 'Neutre' : side}`;
  const hudSide = document.querySelector(`.headsup-hud-side.side-${side}`);
  if (hudSide && hud) hudSide.append(hud);
  if (hud) hud.hidden = side === 'neutral';
}
