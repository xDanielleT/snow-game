// The mountain-town route: Bertie starts high at her house, then the
// street genuinely turns left and right through town, switchbacking
// between the houses on the way down to the Bingo Hall. It is not a
// straight shot with a wiggle.
//
// Gameplay stays in straight "street coordinates" (rider x across the
// street, distance down it); everything visual is shifted by how far
// the street centreline has turned at that point relative to where
// Bertie is now. Controls, collisions, checkpoints, voice triggers and
// the finish distance therefore stay exactly as they were, while the
// street she sees makes clear turns at the cross streets.
//
// Centreline control points: [distance down route, lateral offset].
// Each leg between points is one street segment heading a new way;
// the cross streets sit near the middle of each turn.
export const ROUTE_POINTS = [
  [0, 0], // her house, high on the mountain
  [120, 0], // the opening drop, town spread out below
  [280, 30], // turn right at Elm St
  [440, -28], // turn left at Pine Ave, across town
  [600, 28], // turn right at Maple St, Main Street
  [760, -26], // turn left at Cedar Ave
  [920, 0], // turn right at Birch St, lining up for home
  [1050, 0], // straightens for the hall approach
  [1200, 0], // Bingo Hall doors
];

function smoothstep(t) {
  const x = Math.min(1, Math.max(0, t));
  return x * x * (3 - 2 * x);
}

// Lateral offset of the street centreline, in metres, at a distance
// down the route.
export function centerOffset(distance) {
  if (distance <= ROUTE_POINTS[0][0]) return ROUTE_POINTS[0][1];
  for (let i = 1; i < ROUTE_POINTS.length; i++) {
    const [d1, x1] = ROUTE_POINTS[i];
    if (distance <= d1) {
      const [d0, x0] = ROUTE_POINTS[i - 1];
      return x0 + (x1 - x0) * smoothstep((distance - d0) / (d1 - d0));
    }
  }
  return ROUTE_POINTS[ROUTE_POINTS.length - 1][1];
}

// How far to shift something sitting at `objectDistance` so it sits on
// the turned street, seen from Bertie's current distance.
export function curveShift(objectDistance, currentDistance) {
  return centerOffset(objectDistance) - centerOffset(currentDistance);
}

// Rate the centreline is turning (metres sideways per metre forward).
// Positive: the street turns right, so Bertie drifts left unless she
// steers into the turn. That steering is the maneuvering.
export function curveSlope(distance) {
  const e = 2;
  return (centerOffset(distance + e) - centerOffset(distance - e)) / (2 * e);
}

// Heading of the street at a distance, as a yaw to add to objects that
// front or line the street so they turn with it.
export function curveHeading(distance) {
  return -Math.atan(curveSlope(distance));
}
