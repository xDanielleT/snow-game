import assert from 'node:assert/strict';
import test from 'node:test';
import { BOARDS, bankRun, checkGoals, chooseBoard, goalsFor, newProgress, openDay } from '../progress.js';

test('each day has three goals, the same all day and different tomorrow', () => {
  assert.deepEqual(goalsFor('2027-01-01'), goalsFor('2027-01-01'));
  for (let d = 1; d < 28; d++) {
    const today = goalsFor(`2027-02-${String(d).padStart(2, '0')}`).map((goal) => goal.text);
    const tomorrow = goalsFor(`2027-02-${String(d + 1).padStart(2, '0')}`).map((goal) => goal.text);
    assert.equal(new Set(today).size, 3);
    today.forEach((text, i) => assert.notEqual(text, tomorrow[i]));
  }
});
test('day goals add up over runs, run goals do not', () => {
  const progress = openDay(newProgress(), '2027-01-01');
  progress.goals = [{ level: 'easy', metric: 'crystals', target: 40, scope: 'day', value: 0, done: false }, { level: 'hard', metric: 'score', target: 100, scope: 'run', value: 0, done: false }];
  bankRun(progress, { crystals: 25, score: 60 });
  assert.equal(progress.goals[0].done, false);
  bankRun(progress, { crystals: 25, score: 60 });
  assert.equal(progress.goals[0].done, true);
  assert.equal(progress.goals[1].done, false);
  assert.equal(progress.crystals, 25 + 25 + 20);
});
test('a goal pays once', () => {
  const progress = openDay(newProgress(), '2027-01-01');
  const run = { crystals: 999, distance: 9999, coffins: 9, presses: 9, spins: 9, rails: 9 };
  assert.ok(checkGoals(progress, run).length > 0);
  const paid = progress.crystals;
  checkGoals(progress, run);
  assert.equal(progress.crystals, paid);
});
test('the streak grows day by day and resets after a missed day', () => {
  const progress = newProgress();
  const all = { crystals: 99, distance: 9999, coffins: 9, presses: 9, spins: 9, rails: 9 };
  for (const day of ['2027-01-30', '2027-01-31', '2027-02-01']) { openDay(progress, day); checkGoals(progress, all); }
  assert.equal(progress.streak, 3);
  openDay(progress, '2027-02-02');
  assert.equal(progress.streak, 3);
  openDay(progress, '2027-02-04');
  assert.equal(progress.streak, 0);
});
test('boards cost crystals once', () => {
  const progress = newProgress();
  assert.equal(chooseBoard(progress, 'hype'), false);
  progress.crystals = BOARDS[1].price + 5;
  assert.equal(chooseBoard(progress, 'hype'), true);
  assert.equal(progress.crystals, 5);
  chooseBoard(progress, 'classic');
  assert.equal(chooseBoard(progress, 'hype'), true);
  assert.equal(progress.crystals, 5);
});
test('every goal gets its turn before any repeats', () => {
  for (const [i, days] of [6, 7, 7].entries()) {
    const seen = new Set();
    for (let d = 0; d < days; d++) seen.add(goalsFor(`2027-03-${String(d + 1).padStart(2, '0')}`)[i].text);
    assert.equal(seen.size, days);
  }
});
test('the furthest distance only ever goes up', () => {
  const progress = openDay(newProgress(), '2027-01-01');
  bankRun(progress, { distance: 300.7 });
  bankRun(progress, { distance: 120 });
  assert.deepEqual([progress.far, progress.runs], [300, 2]);
});
test('fastest finish time only ever goes down on completed runs', () => {
  const progress = openDay(newProgress(), '2027-01-01');
  bankRun(progress, { distance: 1200, finished: true, time: 62.4 });
  bankRun(progress, { distance: 1200, finished: true, time: 58.1 });
  bankRun(progress, { distance: 1200, finished: true, time: 65.0 });
  assert.deepEqual([progress.bestTime, progress.finishes], [58.1, 3]);
});
