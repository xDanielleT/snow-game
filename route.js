// The winding mountain-town route. Gameplay stays in straight "street
// coordinates" (rider x across the street, distance down it); everything
// visual is shifted by how far the street centreline has bent at that
// point relative to where Bertie is now. The street therefore visibly
// curves left and right through town, while controls, collisions,
// checkpoints and the finish distance all stay exactly as they were.
//
// The curve eases in after her house and straightens out before the
// Bingo Hall, so both bookends line up with the street.

function smoothstep(a, b, x) {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

// Lateral offset of the street centreline, in metres, at a distance
// down the route. Two sine waves: broad bends plus tighter wiggles.
export function centerOffset(distance) {
  const envelope = smoothstep(50, 230, distance) * (1 - smoothstep(1010, 1140, distance));
  return envelope * (10 * Math.sin(distance / 140) + 5 * Math.sin(distance / 73 + 2.0));
}

// How far to shift something sitting at `objectDistance` so it sits on
// the bent street, seen from Bertie's current distance.
export function curveShift(objectDistance, currentDistance) {
  return centerOffset(objectDistance) - centerOffset(currentDistance);
}

// Rate the centreline is bending (metres sideways per metre forward).
// Positive: the street bends right, so Bertie drifts left unless she
// steers into the bend — that is the maneuvering.
export function curveSlope(distance) {
  const e = 2;
  return (centerOffset(distance + e) - centerOffset(distance - e)) / (2 * e);
}
