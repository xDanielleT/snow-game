// Trick rules. No graphics in here, so the rules can be tested on their own.

const TURN = Math.PI * 2;

// How far each rotation is from a safe landing, in radians.
// The board works both ways round, so a spin can land on any half turn. A flip needs a full turn.
export function landingError({ spin, flip }) {
  return {
    spin: Math.abs(spin - Math.round(spin / Math.PI) * Math.PI),
    flip: Math.abs(flip - Math.round(flip / TURN) * TURN),
  };
}

export function isCleanLanding(rotation) {
  const error = landingError(rotation);
  return error.spin < 1.05 && error.flip < 0.95;
}

// Turns the rotation and grab time of one jump into a name and points
export function scoreTrick({ spin, flip, grab, coffin = false }) {
  const halves = Math.abs(Math.round(spin / Math.PI));
  const flips = Math.round(flip / TURN);
  const names = [];
  let points = 0;

  // Zeb Powell's winning move: slide on your back, then flip out of it
  if (coffin && flips > 0) {
    names.push('Coffin');
    points += 300;
  }
  if (flips !== 0) {
    const count = Math.abs(flips);
    const prefix = ['', '', 'Double ', 'Triple '][count] ?? `${count}x `;
    names.push(`${prefix}${flips > 0 ? 'Backflip' : 'Frontflip'}`);
    points += count * 400 + (count - 1) * 200;
  }
  if (halves > 0) {
    names.push(String(halves * 180));
    points += halves * 100 + Math.max(0, halves - 1) * 50;
  }
  if (grab >= 0.15) {
    names.push('Method');
    points += Math.round(grab * 20) * 10;
  }
  return { name: names.join(' + '), points };
}

// Tricks held on the snow. They pay from a short hold so a quick coffin on
// the flat street counts, and stop earning after 2.5 seconds, so nobody can
// lie down for a whole run and farm points.
export const GROUND_TRICKS = { coffin: 'Coffin slide', press: 'Nose press' };
export function scoreGroundTrick(kind, seconds) {
  if (seconds < 0.25) return 0;
  return Math.round(Math.min(seconds, 2.5) * (kind === 'coffin' ? 10 : 8)) * 10;
}

// Points for the metres slid on a rail. Sideways is harder, so it pays more.
export function scoreRail(metres, sideways) {
  if (metres < 4) return { name: '', points: 0 };
  return { name: sideways ? 'Boardslide' : 'Rail slide', points: Math.round(metres * (sideways ? 1.6 : 1)) * 10 };
}

export const MAX_COMBO = 5;
export const COMBO_SECONDS = 9;
