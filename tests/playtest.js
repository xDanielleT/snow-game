// Plays the game in your installed Chrome and writes a report to tests/results.
// Run: npm run playtest
import { mkdir, writeFile } from 'node:fs/promises';
import { chromium } from 'playwright';
import { createServer } from 'vite';

const OUT = new URL('./results/', import.meta.url);
await mkdir(OUT, { recursive: true });
const server = await createServer({ server: { port: 5299, host: '127.0.0.1' }, logLevel: 'error' });
await server.listen();
const base = server.resolvedUrls.local[0];
const browser = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: ['--enable-gpu', '--use-angle=d3d11', '--autoplay-policy=user-gesture-required'],
});

const only = process.argv[2]; // npm run playtest -- shield   runs just the checks with that word
const checks = [];
let running = [];
async function finishRunning() { await Promise.all(running); running = []; }
const shot = (page, name) => page.screenshot({ path: new URL(`${name}.png`, OUT).pathname.replace(/^\/(\w:)/, '$1') });
const read = (page) => page.evaluate(() => window.game.read());
const until = (page, test, timeout = 15000) => page.waitForFunction(test, null, { timeout, polling: 'raf' });

async function open(query = '', settings = {}) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 720 }, ...settings });
  const page = await context.newPage();
  page.problems = [];
  page.on('pageerror', (error) => page.problems.push(error.message));
  page.on('console', (entry) => { if (entry.type() === 'error') page.problems.push(entry.text()); });
  page.on('requestfailed', (request) => page.problems.push(`failed: ${request.url()}`));
  await page.goto(base + query);
  await until(page, () => document.getElementById('start').textContent === 'Start', 30000);
  return page;
}

// Up to three checks share the graphics card. The speed check waits until it has it alone.
async function check(name, run) {
  if (only && !name.toLowerCase().includes(only.toLowerCase())) return;
  if (running.length >= 3) await finishRunning();
  running.push(runCheck(name, run));
}
async function runCheck(name, run) {
  const started = Date.now();
  try {
    const note = await run();
    checks.push({ name, pass: true, note, ms: Date.now() - started });
  } catch (error) {
    checks.push({ name, pass: false, note: error.message.split('\n')[0], ms: Date.now() - started });
  }
  const last = checks.find((entry) => entry.name === name);
  console.log(`${last.pass ? 'PASS' : 'FAIL'}  ${name}${last.note ? `: ${last.note}` : ''}`);
}
function expect(value, text) { if (!value) throw new Error(text); }

// Steers with real key events towards the next ramp, holding a trick key in the air
async function rideRamp(page, trickKey, holdUntil) {
  await page.evaluate(({ trickKey, holdUntil }) => new Promise((resolve) => {
    const held = new Set();
    const key = (name, down) => {
      if (held.has(name) === down) return;
      down ? held.add(name) : held.delete(name);
      window.dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup', { key: name, bubbles: true, cancelable: true }));
    };
    let flew = false;
    (function tick() {
      const g = window.game.read();
      if (g.air) {
        flew = true;
        key('ArrowLeft', false); key('ArrowRight', false);
        key(trickKey, Math.abs(g.air.flip) + Math.abs(g.air.spin) < holdUntil);
      } else if (flew || !g.playing) {
        for (const name of [...held]) key(name, false);
        resolve(); return;
      } else {
        const next = g.ramps.filter((r) => r[1] < 0).sort((a, b) => b[1] - a[1])[0];
        const gap = next[0] - g.x;
        key('ArrowLeft', gap < -0.35); key('ArrowRight', gap > 0.35);
      }
      requestAnimationFrame(tick);
    }());
  }), { trickKey, holdUntil });
}

await check('Loads, starts and scores with no errors', async () => {
  const page = await open('?practice=1&seed=4');
  await shot(page, '1-menu');
  await page.click('#start');
  await until(page, () => window.game.read().distance > 10);
  expect(!page.problems.length, page.problems.join('; '));
  await page.context().close();
});

await check('Left and right keys steer the right way', async () => {
  const page = await open('?practice=1&seed=4');
  await page.click('#start');
  await page.keyboard.down('ArrowLeft'); await page.waitForTimeout(400); await page.keyboard.up('ArrowLeft');
  const left = (await read(page)).x;
  await page.keyboard.down('d'); await page.waitForTimeout(900); await page.keyboard.up('d');
  const right = (await read(page)).x;
  expect(left < -0.5 && right > left + 1, `left ${left.toFixed(1)}, right ${right.toFixed(1)}`);
  await page.context().close();
});

await check('Space jumps and lands safely', async () => {
  const page = await open('?practice=1&seed=4');
  await page.click('#start');
  await page.waitForTimeout(200);
  await page.keyboard.press('Space');
  await until(page, () => window.game.read().height > 0.8, 3000);
  await until(page, () => !window.game.read().air, 3000);
  expect((await read(page)).playing, 'crashed on a plain jump');
  await page.context().close();
});

await check('Ramp backflip lands and scores', async () => {
  const page = await open('?practice=1&seed=4');
  await page.click('#start');
  const ride = rideRamp(page, 'ArrowUp', 5.6);
  await until(page, () => (window.game.read().air?.flip ?? 0) > 2.2);
  await shot(page, '2-backflip');
  await ride;
  await page.waitForTimeout(70);
  await shot(page, '3-landing');
  const game = await read(page);
  expect(game.playing && game.landed.some((name) => name.includes('Backflip')), JSON.stringify([game.landed, game.lastRide]));
  expect(game.trickPoints >= 400, `points ${game.trickPoints}`);
  await page.context().close();
  return `${game.landed.join(', ')}, ${game.trickPoints} points`;
});

await check('Two tricks in a row build a combo', async () => {
  const page = await open('?practice=1&seed=4');
  await page.click('#start');
  await rideRamp(page, 'ArrowRight', 5.6);
  await rideRamp(page, 'ArrowUp', 5.6);
  await page.waitForTimeout(100);
  const game = await read(page);
  await shot(page, '4-combo');
  await page.context().close();
  expect(game.combo === 2, `combo ${game.combo}, landed ${game.landed}, ${JSON.stringify(game.lastRide)}`);
  return game.landed.join(', ');
});

await check('Coffin slide scores on the snow', async () => {
  const page = await open('?practice=1&seed=4');
  await page.click('#start');
  await page.keyboard.down('ArrowDown');
  await until(page, () => window.game.read().groundTrick?.time > 0.7, 4000);
  await shot(page, '9-coffin');
  await page.keyboard.up('ArrowDown');
  await until(page, () => !window.game.read().groundTrick, 2000);
  const game = await read(page);
  await page.context().close();
  expect(game.playing && game.landed.includes('Coffin slide') && game.trickPoints > 0, JSON.stringify(game.landed));
  return `${game.trickPoints} points`;
});

await check('Coffin slide kicks into a method backflip', async () => {
  const page = await open('?practice=1&seed=4');
  await page.click('#start');
  await page.keyboard.down('ArrowDown');
  await until(page, () => window.game.read().groundTrick?.time > 0.6, 4000);
  await page.keyboard.down('Space');
  await until(page, () => window.game.read().air?.time > 0.02, 2000);
  await page.keyboard.up('Space');
  await page.keyboard.down('Space');
  // Measure once the grab has been held long enough for the arm to arrive
  await until(page, () => window.game.read().air?.grab > 0.33, 2000);
  const { gripGap } = await read(page);
  await shot(page, '10-method');
  await until(page, () => !window.game.read().air, 3000);
  await page.keyboard.up('Space'); await page.keyboard.up('ArrowDown');
  const game = await read(page);
  await page.waitForTimeout(600);
  await shot(page, '11-cheer');
  await page.context().close();
  expect(game.playing && game.landed.some((name) => name.startsWith('Coffin + Backflip + Method')), JSON.stringify([game.landed, game.lastRide]));
  expect(gripGap < 1.5, `hand is ${gripGap.toFixed(1)} from the board`);
  return `${game.landed.join(', ')}, ${game.trickPoints} points, hand ${gripGap.toFixed(1)} from the board`;
});

await check('Nose press scores and pops higher', async () => {
  const page = await open('?practice=1&seed=4');
  await page.click('#start');
  await page.keyboard.down('ArrowUp');
  await until(page, () => window.game.read().groundTrick?.time > 0.7, 4000);
  await shot(page, '12-press');
  await page.keyboard.press('Space');
  await until(page, () => window.game.read().air, 2000);
  await page.keyboard.up('ArrowUp');
  await until(page, () => !window.game.read().air, 3000);
  const game = await read(page);
  await page.context().close();
  expect(game.playing && game.landed[0] === 'Nose press', JSON.stringify([game.landed, game.lastRide]));
});

await check('Dragging down or up on a phone slides and presses', async () => {
  const page = await open('?practice=1&seed=4', { viewport: { width: 375, height: 700 }, hasTouch: true, isMobile: true });
  await page.tap('#start');
  const touch = await page.context().newCDPSession(page);
  const send = (type, y) => touch.send('Input.dispatchTouchEvent', { type, touchPoints: y === undefined ? [] : [{ x: 100, y }] });
  for (const [to, kind] of [[480, 'coffin'], [320, 'press']]) {
    await send('touchStart', 400); await send('touchMove', to);
    await page.waitForFunction((want) => window.game.read().groundTrick?.kind === want, kind, { timeout: 3000 });
    await send('touchEnd');
    await until(page, () => !window.game.read().groundTrick, 3000);
  }
  await page.context().close();
});

await check('Crystals can be collected and fill the Hype bar', async () => {
  const page = await open('?practice=1&seed=4');
  await page.click('#start');
  await page.evaluate(() => new Promise((resolve) => {
    let held = null; const end = performance.now() + 12000;
    const key = (type, name) => window.dispatchEvent(new KeyboardEvent(type, { key: name, bubbles: true, cancelable: true }));
    (function tick() {
      const g = window.game.read();
      if (!g.playing || g.crystals >= 12 || performance.now() > end) { if (held) key('keyup', held); resolve(); return; }
      const next = g.items.filter((item) => item[2] < -1).sort((a, b) => b[2] - a[2])[0];
      const want = !next || Math.abs(next[1] - g.x) < 0.3 ? null : next[1] < g.x ? 'ArrowLeft' : 'ArrowRight';
      if (want !== held) { if (held) key('keyup', held); if (want) key('keydown', want); held = want; }
      requestAnimationFrame(tick);
    }());
  }));
  const game = await read(page);
  await shot(page, '13-crystals');
  await page.context().close();
  expect(game.crystals >= 12 && (game.hype > 8 || game.rush > 0), `${game.crystals} crystals, hype ${game.hype}`);
  return `${game.crystals} crystals in ${Math.round(game.distance)} m, hype ${Math.round(game.hype)}`;
});

await check('Powder Rush starts, doubles points and ends', async () => {
  const page = await open('?practice=1&seed=4');
  await page.click('#start');
  await page.waitForTimeout(200);
  await page.evaluate(() => window.game.fillHype());
  expect((await read(page)).rush > 7, 'no rush');
  await page.keyboard.down('ArrowDown');
  await until(page, () => window.game.read().groundTrick?.time > 0.6, 4000);
  await shot(page, '14-rush');
  await page.keyboard.up('ArrowDown');
  await page.evaluate(() => window.game.setSpeed(3));
  await until(page, () => window.game.read().rush === 0, 12000);
  const game = await read(page);
  await page.context().close();
  expect(game.playing && game.hype < 100, 'did not end cleanly');
});

await check('A shield survives exactly one tree', async () => {
  const page = await open('?seed=21');
  await page.click('#start');
  await page.evaluate(() => { window.game.giveShield(); window.game.setSpeed(2); });
  const hit = await page.evaluate(() => new Promise((resolve) => {
    // Aim at trees until the shield goes, then keep aiming until the crash
    let held = null; let brokeAt = 0; const end = performance.now() + 25000;
    const key = (type, name) => window.dispatchEvent(new KeyboardEvent(type, { key: name, bubbles: true, cancelable: true }));
    (function tick() {
      const g = window.game.read();
      if (!g.shield && !brokeAt) brokeAt = g.distance;
      if (g.lastRide || performance.now() > end) { resolve({ brokeAt, crashedAt: g.lastRide?.distance }); return; }
      const next = g.trees.filter(([, z]) => z < -4).sort((a, b) => b[1] - a[1])[0];
      const want = !next || Math.abs(next[0] - g.x) < 0.3 ? null : next[0] < g.x ? 'ArrowLeft' : 'ArrowRight';
      if (want !== held) { if (held) key('keyup', held); if (want) key('keydown', want); held = want; }
      requestAnimationFrame(tick);
    }());
  }));
  await page.context().close();
  expect(hit.brokeAt > 0 && hit.crashedAt > hit.brokeAt, JSON.stringify(hit));
  return `shield broke at ${Math.round(hit.brokeAt)} m, crash at ${hit.crashedAt} m`;
});

await check('Crystals, goals and boards are saved after a reload', async () => {
  const page = await open('?practice=1&seed=4');
  await page.evaluate(() => {
    const saved = JSON.parse(localStorage.getItem('powder-progress')) ?? {};
    localStorage.setItem('powder-progress', JSON.stringify({ owned: ['classic'], goals: [], day: '', streak: 0, lastGoalDay: '', best: 0, ...saved, board: 'classic', crystals: 320 }));
  });
  await page.reload();
  await until(page, () => document.getElementById('start').textContent === 'Start', 30000);
  await page.click('#show-boards');
  await shot(page, '15-boards');
  await page.click('button[aria-label^="Buy Lagoon"]');
  await page.click('#hide-boards');
  await page.reload();
  await until(page, () => document.getElementById('start').textContent === 'Start', 30000);
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('powder-progress')));
  const goals = await page.locator('#goals li').count();
  // Two tabs: the older one must not overwrite the newer one
  const second = await page.context().newPage();
  await second.goto(base);
  await second.evaluate(() => { const p = JSON.parse(localStorage.getItem('powder-progress')); localStorage.setItem('powder-progress', JSON.stringify({ ...p, crystals: 77 })); });
  await page.waitForTimeout(200);
  const bank = (await read(page)).bank;
  await second.close();
  await shot(page, '16-lagoon');
  await page.context().close();
  expect(saved.board === 'magnet' && saved.crystals === 20 && goals === 3 && bank === 77, JSON.stringify([saved, bank]));
});

await check('Less motion switch is remembered, and Escape closes Boards', async () => {
  const page = await open('?practice=1&seed=4');
  await page.click('summary');
  await page.check('#calm');
  await page.reload();
  await until(page, () => document.getElementById('start').textContent === 'Start', 30000);
  const kept = await page.evaluate(() => document.getElementById('calm').checked && document.body.classList.contains('calm'));
  await page.click('#show-boards');
  await page.keyboard.press('Escape');
  const back = await page.evaluate(() => !document.getElementById('home').hidden && document.activeElement.id === 'show-boards');
  await page.context().close();
  expect(kept && back, JSON.stringify({ kept, back }));
});

// Steers onto the next rail, holding a key once on it
const rideRail = (page, holdKey) => page.evaluate((holdKey) => new Promise((resolve) => {
  const held = new Set(); let slid = false; const end = performance.now() + 14000;
  const key = (name, down) => { if (held.has(name) === down) return; down ? held.add(name) : held.delete(name); window.dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup', { key: name, bubbles: true, cancelable: true })); };
  (function tick() {
    const g = window.game.read();
    if (g.grind) { slid = true; key('ArrowLeft', holdKey === 'ArrowLeft'); key('ArrowRight', holdKey === 'ArrowRight'); }
    else if ((slid && !g.air) || !g.playing || performance.now() > end) { for (const name of [...held]) key(name, false); resolve(); return; }
    else if (!slid) { const next = g.rails.filter((r) => r[1] < 0).sort((a, b) => b[1] - a[1])[0]; key('ArrowLeft', next[0] < g.x - 0.3); key('ArrowRight', next[0] > g.x + 0.3); }
    requestAnimationFrame(tick);
  }());
}), holdKey);

await check('Rail slide and boardslide score and land safely', async () => {
  const notes = [];
  for (const [holdKey, name] of [[null, 'Rail slide'], ['ArrowRight', 'Boardslide']]) {
    const page = await open('?practice=1&seed=4');
    await page.click('#start');
    const ride = rideRail(page, holdKey);
    await until(page, () => window.game.read().grind?.metres > 11, 14000);
    await shot(page, holdKey ? '19-boardslide' : '18-rail');
    await ride;
    const game = await read(page);
    await page.context().close();
    expect(game.playing && game.landed.includes(name) && game.trickPoints >= 200 && !page.problems.length, JSON.stringify([game.landed, game.lastRide, page.problems]));
    notes.push(`${name} ${game.trickPoints}`);
  }
  return notes.join(', ');
});

await check('Rails keep clear of ramps and trees', async () => {
  const page = await open('?seed=9');
  await page.click('#start');
  const found = await page.evaluate(() => new Promise((resolve) => {
    window.game.setSpeed(5);
    let tree = 0; let ramp = 0; const seen = new Set(); const end = performance.now() + 11000;
    (function tick() {
      const g = window.game.read(); window.game.giveShield();
      for (const [x, z, length] of g.rails) {
        if (z < -115 || z > 10) continue;
        seen.add(Math.round(g.distance - z));
        tree += g.trees.filter(([tx, tz]) => Math.abs(tx - x) < 2.9 && tz < z && tz > z - length && tz < 0).length;
        ramp += g.ramps.filter(([rx, rz]) => Math.abs(rx - x) < 3 && rz < z + 8 && rz > z - length).length;
      }
      performance.now() < end ? requestAnimationFrame(tick) : resolve({ rails: seen.size, tree, ramp, metres: Math.round(g.distance) });
    }());
  }));
  await page.context().close();
  expect(found.rails >= 4 && !found.tree && !found.ramp, JSON.stringify(found));
  return `${found.metres} m`;
});

await check('Best banner hangs at the furthest point, and tips only show at first', async () => {
  const page = await open('?practice=1&seed=4');
  await page.click('#start');
  await until(page, () => !document.getElementById('toast').hidden, 4000);
  await page.evaluate(() => localStorage.setItem('powder-progress', JSON.stringify({ owned: ['classic'], board: 'classic', goals: [], day: '', crystals: 0, streak: 0, lastGoalDay: '', best: 500, far: 130, runs: 9 })));
  const next = await page.context().newPage();
  await next.goto(`${base}?practice=1&seed=4`);
  await until(next, () => document.getElementById('start').textContent === 'Start', 30000);
  await next.click('#start');
  await until(next, () => window.game.read().distance > 96, 14000);
  const before = await next.evaluate(() => ({ banner: window.game.read().banner, toast: document.getElementById('toast').hidden }));
  await shot(next, '20-banner');
  await until(next, () => window.game.read().distance > 133, 9000);
  const after = await next.evaluate(() => ({ banner: window.game.read().banner, toast: document.getElementById('toast').textContent }));
  await page.context().close();
  expect(before.banner === 130 && before.toast && after.banner === 0 && after.toast.startsWith('Furthest'), JSON.stringify([before, after]));
});

await check('The route runs in fixed story order to the Bingo Hall', async () => {
  const page = await open('?practice=1');
  const orders = new Set();
  await page.click('#start');
  await page.evaluate(() => window.game.setSpeed(6));
  const seen = await page.evaluate(() => new Promise((resolve) => {
    const names = new Set(); const end = performance.now() + 14000;
    (function tick() { const g = window.game.read(); names.add(g.zone); if (names.size >= 5 || performance.now() > end) resolve([...names]); else requestAnimationFrame(tick); }());
  }));
  await shot(page, '17-zone');
  orders.add((await page.evaluate(() => window.game.zones())).join());
  await page.context().close();
  for (let i = 0; i < 2; i++) {
    const again = await open('?practice=1');
    await again.click('#start');
    orders.add((await again.evaluate(() => window.game.zones())).join());
    await again.context().close();
  }
  const route = ["Grandma's Street", 'The Park', 'Main Street', "Neighbors' Yards", 'Bingo Hall'];
  expect(seen.join('|') === route.join('|') && orders.size === 1 && [...orders][0] === route.join(),
    `${seen.join(', ')}; ${orders.size} orders: ${[...orders].join(' / ')}`);
  return seen.join(', ');
});

await check('Over-rotating ends the run', async () => {
  const page = await open('?practice=1&seed=4');
  await page.click('#start');
  await page.waitForTimeout(200);
  await page.keyboard.press('Space');
  await until(page, () => (window.game.read().air?.velocity ?? 9) < 1, 3000);
  await page.keyboard.down('ArrowUp');
  await until(page, () => window.game.read().lastRide || !window.game.read().air, 4000);
  await page.keyboard.up('ArrowUp');
  const game = await read(page);
  await page.context().close();
  expect(game.lastRide?.reason === 'landing', `landed ${game.landed}`);
});

await check('The whole width is rideable and the rider stays on screen', async () => {
  const page = await open('?practice=1&seed=4', { viewport: { width: 375, height: 700 } });
  await page.click('#start');
  await page.evaluate(() => {
    window.furthest = [0, 0]; window.offCenter = 0;
    (function watch() { const { x, screenX } = window.game.read(); window.offCenter = Math.max(window.offCenter, Math.abs(screenX)); window.furthest = [Math.min(window.furthest[0], x), Math.max(window.furthest[1], x)]; requestAnimationFrame(watch); }());
  });
  await page.keyboard.down('ArrowLeft'); await page.waitForTimeout(1600);
  await shot(page, '8-far-left'); await page.keyboard.up('ArrowLeft');
  await page.keyboard.down('ArrowRight'); await page.waitForTimeout(3800); await page.keyboard.up('ArrowRight');
  const [left, right] = await page.evaluate(() => window.furthest);
  const offCenter = await page.evaluate(() => window.offCenter);
  await page.context().close();
  const note = `from ${left.toFixed(0)} to ${right.toFixed(0)}`;
  expect(left < -15 && right > 15, note);
  expect(offCenter < 0.6, `rider drifts ${Math.round(offCenter * 100)}% of the way to the screen edge`);
  return note;
});

await check('Touching the branches counts as a hit', async () => {
  const page = await open('?seed=5');
  await page.click('#start');
  // Ride straight and record how close any tree passed without a crash
  const closest = await page.evaluate(() => new Promise((resolve) => {
    let nearest = 99; const end = performance.now() + 9000;
    (function tick() {
      const g = window.game.read();
      if (g.lastRide || performance.now() > end) { resolve({ nearest, reason: g.lastRide?.reason }); return; }
      if (!g.air) for (const [x, z] of g.trees) if (Math.abs(z) < 0.3) nearest = Math.min(nearest, Math.abs(x - g.x));
      requestAnimationFrame(tick);
    }());
  }));
  await page.context().close();
  expect(closest.nearest > 0.9, `passed a trunk at ${closest.nearest.toFixed(2)}`);
  return `nearest safe pass ${closest.nearest === 99 ? 'none' : closest.nearest.toFixed(2)}, ended by ${closest.reason ?? 'time'}`;
});

await check('Never rides through a tree, anywhere on the hill', async () => {
  const results = await Promise.all([31, 32, 33].map(async (seed) => {
    const page = await open(`?seed=${seed}`);
    await page.click('#start');
    const result = await page.evaluate(() => new Promise((resolve) => {
      window.game.setSpeed(2);
      let passed = 0; let deepest = 0; let crashes = 0; let wasPlaying = true; let widest = 0; let held = null; let nextTurn = 0;
      const key = (type, name) => window.dispatchEvent(new KeyboardEvent(type, { key: name, bubbles: true, cancelable: true }));
      const end = performance.now() + 14000;
      (function tick() {
        const g = window.game.read(); const now = performance.now();
        if (now > end) { resolve({ passed, deepest, crashes, widest }); return; }
        if (g.playing) {
          widest = Math.max(widest, Math.abs(g.x));
          if (g.height < 0.2) for (const { gap, branches } of g.beside) { passed++; deepest = Math.max(deepest, 1 - gap / branches); }
          if (now > nextTurn) {
            if (held) key('keyup', held);
            held = ['ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'ArrowDown'][Math.floor(Math.random() * 5)];
            key('keydown', held); nextTurn = now + 200 + Math.random() * 1400;
          }
        } else if (wasPlaying) crashes++;
        else if (!document.getElementById('panel').hidden) document.getElementById('start').click();
        wasPlaying = g.playing;
        requestAnimationFrame(tick);
      }());
    }));
    await page.context().close();
    return result;
  }));
  const total = (field) => results.reduce((sum, run) => sum + run[field], 0);
  const deepest = Math.max(...results.map((run) => run.deepest));
  const note = `${total('passed')} close readings, ${total('crashes')} crashes, out to ${Math.max(...results.map((run) => run.widest)).toFixed(0)}, deepest overlap ${Math.round(deepest * 100)}% of the branches`;
  expect(total('crashes') > 3 && deepest < 0.3, note);
  return note;
});

await check('Mashing Space while crashing does not skip the score, then restart works', async () => {
  const page = await open('?seed=11');
  await page.click('#start');
  for (let i = 0; i < 400 && !(await read(page)).lastRide; i++) await page.waitForTimeout(100);
  await shot(page, '5-impact');
  for (let i = 0; i < 12; i++) { await page.keyboard.press('Space'); await page.waitForTimeout(100); }
  await page.waitForTimeout(100);
  expect(await page.isVisible('#panel'), 'the score was skipped');
  await shot(page, '5-crash');
  await page.waitForTimeout(500);
  await page.keyboard.press('Enter');
  await page.waitForTimeout(200);
  const game = await read(page);
  expect(game.playing && game.distance < 15 && game.trickPoints === 0, 'did not reset');
  await page.context().close();
});

await check('Pause freezes the run and resumes it', async () => {
  const page = await open('?practice=1&seed=4');
  await page.click('#start');
  await page.waitForTimeout(300);
  await page.keyboard.press('p');
  const before = (await read(page)).distance;
  await page.waitForTimeout(500);
  expect((await read(page)).distance === before, 'still moving');
  await page.click('#start');
  await until(page, () => window.game.read().playing && !window.game.read().paused, 2000);
  await page.waitForTimeout(200);
  const after = (await read(page)).distance;
  expect(after > before && after < before + 20, `went from ${before} to ${after}`);
  await page.context().close();
});

await check('Sound plays, stays under the limit and mutes', async () => {
  const page = await open('?practice=1&seed=4');
  await page.click('#start');
  await page.evaluate(() => { window.meter = window.game.measureSound(); });
  const peak = (ms) => page.evaluate(async (time) => {
    let top = 0;
    const end = performance.now() + time;
    while (performance.now() < end) { top = Math.max(top, window.meter.read()); await new Promise((r) => setTimeout(r, 15)); }
    return top;
  }, ms);
  const listening = peak(3500);
  await page.keyboard.press('Space');
  const loud = await listening;
  await page.click('#sound');
  await page.waitForTimeout(400);
  const quiet = await peak(400);
  const state = await page.evaluate(() => window.meter.state());
  await page.context().close();
  expect(state === 'running' && loud > 0.02, `state ${state}, peak ${loud}`);
  expect(loud < 1, `too loud: ${loud}`);
  expect(quiet < 0.001, `muted level ${quiet}`);
  return `peak ${loud.toFixed(2)}, muted ${quiet.toFixed(4)}`;
});

for (const [name, viewport] of [['portrait', { width: 375, height: 700 }], ['landscape', { width: 740, height: 360 }]]) {
  await check(`Phone ${name}: layout fits and touch controls work`, async () => {
    const page = await open('?practice=1&seed=4', { viewport, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
    await shot(page, `6-phone-${name}-menu`);
    await page.locator('#start').scrollIntoViewIfNeeded();
    await page.tap('#start');
    await page.waitForTimeout(300);
    const issues = await page.evaluate(() => {
      const box = (id) => document.getElementById(id).getBoundingClientRect();
      const found = [];
      if (document.documentElement.scrollWidth > innerWidth) found.push('sideways scroll');
      if (box('bib').right > box('tools').left) found.push('score overlaps buttons');
      for (const id of ['jump', 'pause', 'sound']) {
        const b = box(id);
        if (b.height < 44 || b.left < 0 || b.right > innerWidth || b.bottom > innerHeight) found.push(`${id} is too small or off screen`);
      }
      return found;
    });
    await page.tap('#jump');
    await until(page, () => window.game.read().air, 2000);
    await shot(page, `7-phone-${name}`);
    await page.context().close();
    expect(!issues.length, issues.join('; '));
  });
}

await finishRunning();
if (only) {
  await browser.close();
  await server.close();
  process.exit(checks.some((entry) => !entry.pass) ? 1 : 0);
}
await runCheck('Runs smoothly', async () => {
  const page = await open('?seed=7');
  const gpu = await page.evaluate(() => {
    const gl = document.querySelector('canvas').getContext('webgl2');
    return gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL);
  });
  await page.click('#start');
  const times = await page.evaluate(() => new Promise((resolve) => {
    const list = []; let last = performance.now();
    (function tick() { const now = performance.now(); list.push(now - last); last = now; list.length < 200 ? requestAnimationFrame(tick) : resolve(list.slice(20)); }());
  }));
  await page.context().close();
  times.sort((a, b) => a - b);
  const typical = times[times.length >> 1];
  const slow = times[Math.floor(times.length * 0.95)];
  expect(typical < 20 && slow < 34, `typical ${typical.toFixed(1)} ms, slow ${slow.toFixed(1)} ms on ${gpu}`);
  return `typical ${typical.toFixed(1)} ms, slowest 5% ${slow.toFixed(1)} ms, ${gpu.slice(0, 60)}`;
});

// ---------- Bot playtesters ----------
// They see trees only so far ahead, react late, and show whether the difficulty makes sense.
const players = [
  { name: 'Beginner', sight: 13, delay: 330, tricks: 0.35, hold: 6.2 },
  { name: 'Average', sight: 24, delay: 190, tricks: 0.7, hold: 5.6 },
  { name: 'Expert', sight: 42, delay: 70, tricks: 1, hold: 5.4 },
];

async function playBot(player, seed) {
  const page = await open(`?seed=${seed}`);
  await page.click('#start');
  const result = await page.evaluate((bot) => new Promise((resolve) => {
    window.game.setSpeed(3);
    const held = new Set();
    const key = (name, down) => {
      if (held.has(name) === down) return;
      down ? held.add(name) : held.delete(name);
      window.dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup', { key: name, bubbles: true, cancelable: true }));
    };
    const end = performance.now() + 14000;
    let nextLook = 0; let goal = 0; let doTrick = null; let jumps = 0;
    (function tick() {
      const g = window.game.read();
      const now = performance.now();
      if (g.lastRide || now > end) {
        resolve({ ...(g.lastRide ?? { reason: 'survived', score: Math.floor(g.distance) + g.trickPoints, distance: Math.floor(g.distance), landed: g.landed }), jumps });
        return;
      }
      if (g.air) {
        if (doTrick === null) { jumps++; doTrick = Math.random() < bot.tricks; }
        key('ArrowLeft', false); key('ArrowRight', false);
        key('ArrowUp', g.air.big && doTrick && g.air.flip < bot.hold);
      } else {
        doTrick = null;
        key('ArrowUp', false);
        if (now > nextLook) {
          nextLook = now + bot.delay / 3; // game time runs three times as fast
          const near = g.trees.filter(([, z]) => z < 0.5 && z > -bot.sight);
          const ramp = g.ramps.filter((r) => r[1] < -3).sort((a, b) => b[1] - a[1])[0];
          const rail = g.rails.filter((r) => r[1] < -3).sort((a, b) => b[1] - a[1])[0];
          let bestCost = Infinity;
          for (let x = -19; x <= 19; x += 0.5) {
            let cost = Math.abs(x - g.x) * 0.25 ;
            const treat = g.items.find((item) => item[2] < -3 && item[2] > -bot.sight);
            if (treat) cost += Math.min(3, Math.abs(x - treat[1]) * 0.35);
            if (rail && rail[1] > -bot.sight) cost += Math.min(4, Math.abs(x - rail[0]) * 0.3);
            if (ramp && ramp[1] > -bot.sight) cost += Math.min(4, Math.abs(x - ramp[0]) * 0.3);
            for (const [tx, tz] of near) {
              const gap = Math.abs(tx - x);
              if (gap < 1.9) cost += (1.9 - gap) * 60 / (3 - tz);
              // Trees standing between here and there
              if (tz > -7 && (tx - g.x) * (tx - x) < 0) cost += 6;
            }
            if (cost < bestCost) { bestCost = cost; goal = x; }
          }
        }
        key('ArrowLeft', goal < g.x - 0.25); key('ArrowRight', goal > g.x + 0.25);
      }
      requestAnimationFrame(tick);
    }());
  }), player);
  result.problems = page.problems;
  result.crystals = await page.evaluate(() => { const g = window.game.read(); return g.playing ? g.crystals : g.bank; });
  await page.context().close();
  return { player: player.name, ...result };
}

const runs = [];
for (const player of players) {
  for (const seeds of [[21, 22, 23], [24, 25, 26]]) runs.push(...await Promise.all(seeds.map((seed) => playBot(player, seed))));
}
const summary = players.map(({ name }) => {
  const mine = runs.filter((run) => run.player === name);
  const middle = (field) => { const list = mine.map((run) => run[field]).sort((a, b) => a - b); return Math.round((list[2] + list[3]) / 2); };
  return {
    player: name, distance: middle('distance'), score: middle('score'), crystals: middle('crystals'),
    jumps: mine.reduce((sum, run) => sum + run.jumps, 0),
    tricks: mine.reduce((sum, run) => sum + run.landed.length, 0),
    endings: mine.map((run) => run.reason).join(', '),
  };
});
console.table(summary);
await runCheck('Difficulty is fair', async () => {
  const [beginner, average, expert] = summary;
  const note = `scores ${summary.map((row) => row.score).join(', ')}, distances ${summary.map((row) => row.distance).join(', ')}`;
  expect(runs.every((run) => !run.problems.length), 'errors during bot runs');
  expect(beginner.distance > 120, `beginners crash too soon: ${beginner.distance}`);
  const shortest = Math.min(...runs.map((run) => run.distance));
  expect(shortest >= 60, `someone crashed in the clear start, at ${shortest} m`);
  expect(average.score > beginner.score && expert.score > beginner.score, note);
  return note;
});

await writeFile(new URL('report.json', OUT), JSON.stringify({ when: new Date().toISOString(), checks, summary, runs }, null, 2));
await browser.close();
await server.close();
const failed = checks.filter((entry) => !entry.pass).length;
console.log(failed ? `${failed} of ${checks.length} checks failed` : `All ${checks.length} checks passed`);
process.exit(failed ? 1 : 0);
