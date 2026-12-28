// Turns the Mixamo downloads in tools/mixamo into the small mixamo-moves.json the game loads.
// Run: node tools/convert-moves.mjs
import { writeFile } from 'node:fs/promises';
import { chromium } from 'playwright';
import { createServer } from 'vite';

const server = await createServer({ server: { port: 5298, host: '127.0.0.1' }, logLevel: 'error' });
await server.listen();
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const page = await browser.newPage();
page.on('pageerror', (error) => console.log(error.message));
await page.goto(`${server.resolvedUrls.local[0]}tools/convert.html`);
await page.waitForFunction(() => window.moves, null, { timeout: 30000 });
const moves = await page.evaluate(() => window.moves);
for (const [name, move] of Object.entries(moves)) console.log(name, move.frames.length, 'frames', JSON.stringify(move.frames[Math.floor(move.frames.length / 2)]));
await writeFile(new URL('../mixamo-moves.json', import.meta.url), JSON.stringify(moves));
await browser.close();
await server.close();
