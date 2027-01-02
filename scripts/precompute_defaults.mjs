/**
 * Regenerate data/default_results.json from the live model in index.html.
 * Uses Playwright so the page's own simulation, tornado, and swing-curve code
 * cannot drift from the stored default curves / summary / tornado / swing chart.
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
  __swingCache = null;
  mcResults = null;
  resultsBasis = null;

  const ok = await runStochasticSimulation();
  if (!ok) throw new Error('runStochasticSimulation returned false');
  const swing = await computeSwingCurves(vals(), simGeneration);
  if (!swing) throw new Error('computeSwingCurves returned null');
  __swingCache = swing;
  resultsBasis = snapshotVals();
  draw();

  if (!mcResults || !window.__tornado || !__swingCache) {
    throw new Error('Missing mcResults, tornado, or swingCurves after default run');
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
    },
    swingCurves: {
      x_points: __swingCache.x_points,
      year: __swingCache.year,
      series: __swingCache.series,
      baseCosts: __swingCache.baseCosts
    }
  };
});

function topSignedAt(payload, windGw) {
  const idx = payload.swingCurves.x_points.indexOf(windGw);
  if (idx < 0) return [];
  return payload.swingCurves.series
    .map(s => ({ label: s.label, key: s.key, signed: s.effects[idx], abs: Math.abs(s.effects[idx]) }))
    .sort((a, b) => b.abs - a.abs)
    .slice(0, 6);
}

mkdirSync(join(root, 'data'), { recursive: true });
writeFileSync(outPath, JSON.stringify(payload, null, 2) + '\n');

await browser.close();
server.close();

if (errors.length) {
  console.error('PAGE ERRORS:', errors);
  process.exitCode = 1;
} else {
  const top30 = topSignedAt(payload, 30);
  console.log('Wrote', outPath);
  console.log(JSON.stringify({
    app_version: payload.app_version,
    defaults_fingerprint: payload.defaults_fingerprint,
    iterations: payload.mcResults.iterations,
    vary_mode: payload.mcResults.vary_mode,
    median: payload.mcResults.summary.median,
    tornado_top: payload.tornado.rows.slice()
      .sort((a, b) => {
        const sa = (typeof a.swing === 'number') ? a.swing : Math.abs(a.cMax - a.cMin);
        const sb = (typeof b.swing === 'number') ? b.swing : Math.abs(b.cMax - b.cMin);
        return sb - sa;
      })
      .slice(0, 3)
      .map(r => ({
        label: r.label,
        signed: (typeof r.signed === 'number') ? r.signed : (r.cMax - r.cMin),
        cMin: r.cMin,
        cMax: r.cMax
      })),
    swing_points: payload.swingCurves.x_points.length,
    swing_top_at_0: topSignedAt(payload, 0),
    swing_top_at_30: top30,
    swing_top_at_60: topSignedAt(payload, 60),
    swing_top_at_90: topSignedAt(payload, 90)
  }, null, 2));
}
