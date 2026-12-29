import assert from 'node:assert/strict';
import test from 'node:test';
import { isCleanLanding, scoreGroundTrick, scoreTrick } from '../tricks.js';

const PI = Math.PI;

test('a plain jump scores nothing', () => {
  assert.deepEqual(scoreTrick({ spin: 0, flip: 0, grab: 0 }), { name: '', points: 0 });
});
test('spins and flips are named by size and direction', () => {
  assert.equal(scoreTrick({ spin: PI * 2, flip: 0, grab: 0 }).name, '360');
  assert.equal(scoreTrick({ spin: -PI, flip: 0, grab: 0 }).name, '180');
  assert.equal(scoreTrick({ spin: 0, flip: PI * 2, grab: 0 }).name, 'Backflip');
  assert.equal(scoreTrick({ spin: 0, flip: -PI * 4, grab: 0 }).name, 'Double Frontflip');
});
test('harder tricks are worth more', () => {
  const points = (spin, flip = 0, grab = 0) => scoreTrick({ spin, flip, grab }).points;
  assert.ok(points(PI) < points(PI * 2));
  assert.ok(points(PI * 2) < points(PI * 3));
  assert.ok(points(0, PI * 2) < points(PI * 2, PI * 2));
  assert.ok(points(0, PI * 4) > points(0, PI * 2) * 2);
});
test('a coffin slide into a backflip beats a plain backflip', () => {
  const plain = scoreTrick({ spin: 0, flip: PI * 2, grab: 0 });
  const coffin = scoreTrick({ spin: 0, flip: PI * 2, grab: 0, coffin: true });
  assert.equal(coffin.name, 'Coffin + Backflip');
  assert.ok(coffin.points > plain.points);
});
test('ground tricks pay from a short hold and stop earning', () => {
  assert.equal(scoreGroundTrick('coffin', 0.2), 0);
  assert.ok(scoreGroundTrick('coffin', 0.3) > 0);
  assert.equal(scoreGroundTrick('coffin', 1), 100);
  assert.equal(scoreGroundTrick('coffin', 3), scoreGroundTrick('coffin', 30));
  assert.equal(scoreGroundTrick('coffin', 30), 250);
});
test('a short grab on a flat jump still scores', () => {
  const trick = scoreTrick({ spin: 0, flip: 0, grab: 0.2 });
  assert.equal(trick.name, 'Method');
  assert.ok(trick.points > 0);
});
test('landing sideways or upside down is a crash', () => {
  assert.ok(isCleanLanding({ spin: PI, flip: PI * 2 }));
  assert.ok(isCleanLanding({ spin: 0.6, flip: -0.6 }));
  assert.ok(!isCleanLanding({ spin: PI / 2, flip: 0 }));
  assert.ok(!isCleanLanding({ spin: 0, flip: PI }));
});
