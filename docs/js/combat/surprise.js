let surprisedSide = null;

export function getSurprisedSide() {
  return surprisedSide;
}

export function releaseSurprisedSide(side) {
  const normalizedSide = String(side || '').trim().toUpperCase();
  if (normalizedSide !== surprisedSide) return null;

  const releasedSide = surprisedSide;
  surprisedSide = null;
  return releasedSide;
}

export { surprisedSide };

export function setSurprisedSide(side) { surprisedSide = side; }
