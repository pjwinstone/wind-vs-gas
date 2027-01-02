/**
 * Regenerate data/default_results.json from the live model in index.html.
 * Uses Playwright so the page's own simulation and tornado code cannot drift
 * from the stored default curves / summary / tornado.
 *
 * Usage:
 *   npx playwright install chromium
 *   node scripts/precompute_defaults.mjs
 */
import { chromium } from 'playwright';
import { createServer } from 'http';
import { readFileSync, existsSync, writeFileSync, mkdirSync } from 'fs';
import { extname, join } from 'path';

const root = new URL('..', import.meta.url).pathname;
const outPath = join(root, 'data', 'default_results.json');
const mime = {
  '.html': 'text/html',
  '.js': 'application/javascript',
  '.json': 'application/json',
  '.css': 'text/css',
  '.md': 'text/markdown'
};

const server = createServer((req, res) => {
  const urlPath = decodeURIComponent((req.url || '/').split('?')[0].split('#')[0]);
  const filePath = join(root, urlPath === '/' ? 'index.html' : urlPath);
  if (!filePath.startsWith(root) || !existsSync(filePath)) {
    res.writeHead(404); res.end('not found'); return;
  }
  res.writeHead(200, { 'Content-Type': mime[extname(filePath)] || 'text/plain' });
  res.end(readFileSync(filePath));
});

await new Promise(r => server.listen(0, '127.0.0.1', r));
const { port } = server.address();
const base = `http://127.0.0.1:${port}/`;

const browser = await chromium.launch({ headless: true });
const page = await browser.newPage();
const errors = [];
page.on('pageerror', e => errors.push(String(e)));
page.on('console', msg => {
  if (msg.type() !== 'error') return;
  const text = msg.text();
  // Missing cache on first generate is expected.
  if (text.includes('default_results.json') || text.includes('404')) return;
  errors.push(text);
});

await page.goto(base, { waitUntil: 'networkidle' });
await page.waitForFunction(() => window.dbData && Object.keys(window.dbData).length > 0, null, { timeout: 60000 });

const payload = await page.evaluate(async () => {
  // Cancel any in-flight work and force defaults + 2022 year data for a live run.
  if (typeof simGeneration !== 'undefined') simGeneration++;
  location.hash = '';
  load();
  applyYearData('2022');
  syncYearMirrors();
  __tornadoCache = null;
  mcResults = null;
  resultsBasis = null;

  const ok = await runStochasticSimulation();
  if (!ok) throw new Error('runStochasticSimulation returned false');
  resultsBasis = snapshotVals();
  draw();

  if (!mcResults || !window.__tornado) {
    throw new Error('Missing mcResults or tornado after default run');
  }

  return {
    app_version: APP_VERSION,
    defaults_fingerprint: defaultsFingerprint(),
    effective_inputs: vals(),
    mcResults: mcResults,
    tornado: {
      baseCost: window.__tornado.baseCost,
      year: window.__tornado.year,
      rows: window.__tornado.rows
    }
  };
});

mkdirSync(join(root, 'data'), { recursive: true });
writeFileSync(outPath, JSON.stringify(payload, null, 2) + '\n');

await browser.close();
server.close();

if (errors.length) {
  console.error('PAGE ERRORS:', errors);
  process.exitCode = 1;
} else {
  console.log('Wrote', outPath);
  console.log(JSON.stringify({
    app_version: payload.app_version,
    defaults_fingerprint: payload.defaults_fingerprint,
    iterations: payload.mcResults.iterations,
    vary_mode: payload.mcResults.vary_mode,
    median: payload.mcResults.summary.median,
    tornado_top: payload.tornado.rows.slice(0, 3).map(r => r.label)
  }, null, 2));
}
