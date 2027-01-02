import { chromium } from 'playwright';
import { createServer } from 'http';
import { readFileSync, existsSync } from 'fs';
import { extname, join } from 'path';

const root = new URL('..', import.meta.url).pathname;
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
  if (text.includes('default_results.json') || text.includes('404')) return;
  errors.push(text);
});

await page.goto(base, { waitUntil: 'networkidle' });
await page.waitForFunction(() => window.dbData && Object.keys(window.dbData).length > 0, null, { timeout: 30000 });

const modes = ['Both', 'Weather only', 'Assumptions only'];
const results = {};

for (const mode of modes) {
  await page.evaluate((m) => {
    document.getElementById('vary_mode').value = m;
    document.getElementById('random_seed').value = '42';
    document.getElementById('iterations').value = '1000';
    document.getElementById('sys_wind_cap').value = '30';
    // Keep year 2022 defaults from page load
  }, mode);

  const run = await page.evaluate(async () => {
    const logs = { runtime: null, summary: null, meta: null, tornado: null, errors: [] };
    const orig = console.log;
    console.log = (...args) => {
      const s = args.map(String).join(' ');
      if (s.startsWith('MC_RUNTIME_MS')) logs.runtime = parseFloat(s.split(' ')[1]);
      if (s.startsWith('MC_SUMMARY')) logs.summary = JSON.parse(s.slice('MC_SUMMARY '.length));
      if (s.startsWith('MC_META')) logs.meta = JSON.parse(s.slice('MC_META '.length));
      if (s.startsWith('TORNADO_TOP3')) logs.tornado = JSON.parse(s.slice('TORNADO_TOP3 '.length));
      orig.apply(console, args);
    };
    try {
      // Cancel any load-time / precomputed path and time a live async run.
      if (typeof simGeneration !== 'undefined') simGeneration++;
      __tornadoCache = null;
      mcResults = null;
      const t0 = performance.now();
      const ok = await runStochasticSimulation();
      logs.runtime = performance.now() - t0;
      if (!ok) logs.errors.push('runStochasticSimulation returned false');
    } catch (e) {
      logs.errors.push(String(e));
    }
    logs.summary = mcResults && mcResults.summary;
    logs.meta = mcResults && { iterations: mcResults.iterations, N_weather: mcResults.N_weather, vary_mode: mcResults.vary_mode };
    draw();
    logs.tornado = window.__tornado && window.__tornado.rows.slice()
      .sort((a, b) => (b.swing || 0) - (a.swing || 0))
      .slice(0, 3)
      .map(r => ({
        label: r.label, swing: r.swing, cMin: r.cMin, cMax: r.cMax, base: window.__tornado.baseCost
      }));
    logs.tornadoOrder = window.__tornado && window.__tornado.rows.map(r => r.key);
    logs.tornadoXRange = window.__tornadoXRange || null;
    logs.avgDemand = document.getElementById('sys_avg_demand').value;
    logs.gasCapInput = document.getElementById('sys_gas_cap').value;
    logs.autoGas = document.getElementById('auto_gas').checked;
    logs.reliabilityHours = document.getElementById('reliability_hours').value;
    logs.summaryHtml = document.getElementById('sys_summary').innerText;
    logs.det = {
      gasCapCurrent: (window.__det && window.__det.gasCapCurrent) || null,
      impliedVoll: (window.__det && window.__det.impliedVoll) || null,
      systemCost: (window.__det && window.__det.systemCost) || null,
      optimalWind: (window.__det && window.__det.optimalWind) || null,
      minCost: (window.__det && window.__det.minCost) || null,
      windShare: (window.__det && window.__det.windShare) || null,
      curtailment: (window.__det && window.__det.curtailment) || null,
      gasUtil: (window.__det && window.__det.gasUtil) || null,
      E_D: (window.__det && window.__det.E_D) || null,
      E_U: (window.__det && window.__det.E_U) || null,
      E_G: (window.__det && window.__det.E_G) || null,
      E_CCGT: (window.__det && window.__det.E_CCGT) || null,
      E_OCGT: (window.__det && window.__det.E_OCGT) || null,
      ccgtCap: (window.__det && window.__det.ccgtCap) || null,
      ocgtCap: (window.__det && window.__det.ocgtCap) || null,
      crossoverHours: (window.__det && window.__det.crossoverHours) || null,
      crossoverPct: (window.__det && window.__det.crossoverPct) || null,
      crossoverMode: (window.__det && window.__det.crossoverMode) || null,
      E_C: (window.__det && window.__det.E_C) || null,
      E_Unserved: (window.__det && window.__det.E_Unserved) || null,
      peakDemand: (window.__det && window.__det.peakDemand) || null,
      cross: (window.__det && window.__det.cross) || null,
      wAtCF: (window.__det && window.__det.wAtCF) || null,
      gAtCF: (window.__det && window.__det.gAtCF) || null,
      fuel: (window.__det && window.__det.fuel) || null,
      carbon: (window.__det && window.__det.carbon) || null
    };
    console.log = orig;
    return logs;
  });

  results[mode] = run;
  console.log('\n===', mode, '===');
  console.log(JSON.stringify(run, null, 2));
}

await browser.close();
server.close();

if (errors.length) {
  console.error('\nPAGE ERRORS:', errors);
  process.exitCode = 1;
} else {
  console.log('\nNo page errors.');
}

console.log('\nFINAL_JSON');
console.log(JSON.stringify(results, null, 2));
