/**
 * Startup / hash / layout checks for v1.9.3.
 * Usage: node scripts/test_startup_hash.mjs
 */
import { chromium } from 'playwright';
import { createServer } from 'http';
import { readFileSync, existsSync, mkdirSync, writeFileSync } from 'fs';
import { extname, join } from 'path';

const root = new URL('..', import.meta.url).pathname;
const outDir = '/opt/cursor/artifacts';
mkdirSync(outDir, { recursive: true });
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
const results = [];

async function waitForReady(page, { expectMismatch = false, waitForSim = false } = {}) {
  await page.waitForFunction(() => window.dbData && Object.keys(window.dbData).length > 0, null, { timeout: 60000 });
  if (waitForSim) {
    await page.waitForFunction(() => {
      const btn = document.getElementById('run_mc_btn');
      return !!(window.mcResults && window.mcResults.summary && btn && !btn.disabled && btn.textContent === 'Run simulation');
    }, null, { timeout: 180000 });
  } else {
    // Precomputed path: mcResults applied shortly after dbData
    await page.waitForFunction(() => !!(window.mcResults && window.mcResults.summary), null, { timeout: 30000 });
    // Allow menubar flag to settle
    await page.waitForTimeout(200);
  }
  const snap = await page.evaluate(() => {
    const flag = document.getElementById('results_mismatch');
    const mismatch = !!(flag && flag.className.indexOf('show') >= 0);
    const hash = location.hash;
    const wacc = document.getElementById('wacc').value;
    const versionLabel = document.getElementById('app_version_label').textContent;
    const summary = document.getElementById('sys_summary').innerText.slice(0, 200);
    const hasMc = !!(window.mcResults && window.mcResults.summary);
    const fetchUrl = window.__lastDefaultResultsUrl || null;
    return { mismatch, hash, wacc, versionLabel, summary, hasMc, fetchUrl, appVersion: APP_VERSION };
  });
  if (expectMismatch !== snap.mismatch) {
    throw new Error(`Expected mismatch=${expectMismatch}, got ${snap.mismatch}. hash=${snap.hash}`);
  }
  if (!snap.hasMc) throw new Error('mcResults missing after load');
  return snap;
}

// Patch fetch observer via init script for cache-bust check
async function newPage(viewport) {
  const page = await browser.newPage({ viewport });
  await page.addInitScript(() => {
    const orig = window.fetch;
    window.fetch = function(input, init) {
      const url = typeof input === 'string' ? input : (input && input.url);
      if (url && String(url).indexOf('default_results.json') >= 0) {
        window.__lastDefaultResultsUrl = String(url);
        window.__lastDefaultResultsInit = init || null;
      }
      return orig.apply(this, arguments);
    };
  });
  return page;
}

// 1) Bare URL
{
  const page = await newPage({ width: 390, height: 844 });
  await page.goto(base, { waitUntil: 'networkidle' });
  const snap = await waitForReady(page, { expectMismatch: false, waitForSim: false });
  if (!String(snap.fetchUrl || '').includes('default_results.json?v=')) {
    throw new Error('Expected cache-busting fetch URL, got ' + snap.fetchUrl);
  }
  await page.screenshot({ path: join(outDir, 'v19-bare-390.png'), fullPage: false });
  results.push({ case: 'bare-url-390', ok: true, snap });
  await page.close();
}

// 2) Old v1.7-style hash (no v=, old params only)
{
  const page = await newPage({ width: 390, height: 844 });
  const oldHash = '#wacc=7&w_capex=1400&sys_wind_cap=30&selected_year=2022&iterations=1000&vary_mode=Both&auto_gas=1';
  await page.goto(base + oldHash, { waitUntil: 'networkidle' });
  const snap = await waitForReady(page, { expectMismatch: false, waitForSim: false });
  if (snap.hash && snap.hash.includes('wacc=') && !snap.hash.includes('v=' + snap.appVersion)) {
    // After ignore+clear, draw() may rewrite a current-version hash — that is fine,
    // but it must include v=APP_VERSION if present.
  }
  const hashOk = !snap.hash || snap.hash.includes('v=' + snap.appVersion) || snap.hash === '#' || snap.hash === '';
  if (!hashOk) throw new Error('Old hash was not cleared/replaced: ' + snap.hash);
  if (snap.wacc !== '7') throw new Error('Expected defaults after old hash clear');
  await page.screenshot({ path: join(outDir, 'v19-old-hash-390.png'), fullPage: false });
  results.push({ case: 'old-v17-hash', ok: true, snap: { hash: snap.hash, mismatch: snap.mismatch, hasMc: snap.hasMc } });
  await page.close();
}

// 3) Same-version hash with one changed input → auto-run once, then no mismatch
{
  const page = await newPage({ width: 390, height: 844 });
  await page.goto(base + '#v=1.9.3&wacc=8&selected_year=2022&tab=main', { waitUntil: 'networkidle' });
  const snap = await waitForReady(page, { expectMismatch: false, waitForSim: true });
  if (snap.wacc !== '8') throw new Error('Expected wacc=8 from same-version hash, got ' + snap.wacc);
  // Missing params should default; wacc stays 8
  await page.screenshot({ path: join(outDir, 'v19-changed-hash-390.png'), fullPage: false });
  // After load, changing an input should warn and NOT auto-run
  await page.fill('#wacc', '9');
  await page.waitForTimeout(400);
  const afterEdit = await page.evaluate(() => {
    const flag = document.getElementById('results_mismatch');
    return {
      mismatch: !!(flag && flag.className.indexOf('show') >= 0),
      btn: document.getElementById('run_mc_btn').textContent,
      disabled: document.getElementById('run_mc_btn').disabled
    };
  });
  if (!afterEdit.mismatch) throw new Error('Expected mismatch warning after edit');
  if (afterEdit.disabled || afterEdit.btn !== 'Run simulation') {
    throw new Error('Simulation should not auto-run after edit: ' + JSON.stringify(afterEdit));
  }
  results.push({ case: 'same-version-changed-input', ok: true, snap: { wacc: snap.wacc, hasMc: snap.hasMc }, afterEdit });
  await page.close();
}

// 4) Wind scrub does not mismatch; updates summary / tornado from stored steps
{
  const page = await newPage({ width: 390, height: 1200 });
  await page.goto(base, { waitUntil: 'networkidle' });
  await waitForReady(page, { expectMismatch: false });
  const before = await page.evaluate(() => ({
    wind: document.getElementById('sys_wind_cap').value,
    summary: document.getElementById('sys_summary').innerText.slice(0, 80),
    mismatch: document.getElementById('results_mismatch').className.indexOf('show') >= 0
  }));
  await page.fill('#sys_wind_cap', '60');
  await page.waitForTimeout(500);
  const after = await page.evaluate(() => ({
    wind: document.getElementById('sys_wind_cap').value,
    slider: document.getElementById('sys_wind_cap_slider').value,
    summary: document.getElementById('sys_summary').innerText.slice(0, 120),
    mismatch: document.getElementById('results_mismatch').className.indexOf('show') >= 0,
    tornadoTitle: (document.querySelector('#sys_tornado_chart .gtitle') || {}).textContent || '',
    hasP15: /P15/.test(document.body.innerText)
  }));
  if (after.wind !== '60' || after.slider !== '60') throw new Error('Expected wind snapped to 60: ' + JSON.stringify(after));
  if (after.mismatch) throw new Error('Wind scrub should not show mismatch warning');
  if (!/60 gigawatts/.test(after.summary)) throw new Error('Summary did not update to 60 GW: ' + after.summary);
  if (!after.hasP15) throw new Error('Expected P15 labels on page');
  // Figure 1 and Figure 4 red markers must track the scrubbed wind capacity.
  await page.waitForTimeout(400);
  const markers = await page.evaluate(() => {
    function shapeX(id) {
      const gd = document.getElementById(id);
      const sh = gd && gd.layout && gd.layout.shapes && gd.layout.shapes[0];
      return sh ? Number(sh.x0) : null;
    }
    return { cost: shapeX('sys_cost_chart'), swing: shapeX('sys_swing_chart') };
  });
  if (markers.cost !== 60 || markers.swing !== 60) {
    throw new Error('Expected Figure 1 and Figure 4 markers at 60 GW: ' + JSON.stringify(markers));
  }
  await page.evaluate(() => {
    document.getElementById('wind_cap_control').scrollIntoView({ block: 'start' });
  });
  await page.waitForTimeout(250);
  await page.screenshot({ path: join(outDir, 'v193-wind-slider-390.png'), fullPage: false });
  results.push({ case: 'wind-scrub-no-mismatch', ok: true, before, after, markers });
  await page.close();
}

// 4b) Figure 3 fixed P-order and fixed x-range while scrubbing wind
{
  const page = await newPage({ width: 390, height: 1200 });
  await page.goto(base, { waitUntil: 'networkidle' });
  await waitForReady(page, { expectMismatch: false });
  const readTornado = () => page.evaluate(() => {
    const gd = document.getElementById('sys_tornado_chart');
    const cats = (gd && gd.layout && gd.layout.yaxis && gd.layout.yaxis.categoryarray) || [];
    const range = (gd && gd.layout && gd.layout.xaxis && gd.layout.xaxis.range) || null;
    const keys = (window.__tornado && window.__tornado.rows) ? window.__tornado.rows.map(r => r.key) : [];
    const topLabel = cats.length ? String(cats[cats.length - 1]) : '';
    const bottomLabel = cats.length ? String(cats[0]) : '';
    return {
      n: keys.length,
      keys,
      topLabel,
      bottomLabel,
      range: range ? [Number(range[0]), Number(range[1])] : null,
      storedRange: window.__tornadoXRange || null
    };
  });
  const at30 = await readTornado();
  if (!at30.n || at30.n < 20) throw new Error('Expected all tornado rows: ' + JSON.stringify(at30));
  if (at30.keys[0] !== 'sys_avg_demand') throw new Error('Expected P1 (sys_avg_demand) first in tornado rows: ' + at30.keys[0]);
  if (!/^P1\b/.test(at30.topLabel.replace(/<br>/g, ' '))) {
    throw new Error('Expected P1 at top of Figure 3: ' + at30.topLabel);
  }
  if (!at30.range || !(at30.range[0] < 0) || !(at30.range[1] > 0)) {
    throw new Error('Expected fixed bipolar x-range: ' + JSON.stringify(at30.range));
  }
  await page.fill('#sys_wind_cap', '0');
  await page.waitForTimeout(500);
  const at0 = await readTornado();
  await page.fill('#sys_wind_cap', '100');
  await page.waitForTimeout(500);
  const at100 = await readTornado();
  if (at0.keys.join(',') !== at30.keys.join(',') || at100.keys.join(',') !== at30.keys.join(',')) {
    throw new Error('Tornado row order changed while scrubbing wind');
  }
  const sameRange = (a, b) => a && b && Math.abs(a[0] - b[0]) < 1e-9 && Math.abs(a[1] - b[1]) < 1e-9;
  if (!sameRange(at0.range, at30.range) || !sameRange(at100.range, at30.range)) {
    throw new Error('Tornado x-range changed while scrubbing: ' + JSON.stringify({ at30, at0, at100 }));
  }
  await page.evaluate(() => {
    document.getElementById('sys_tornado_chart').scrollIntoView({ block: 'start' });
  });
  await page.waitForTimeout(300);
  await page.screenshot({ path: join(outDir, 'v193-fig3-fixed-axes-390.png'), fullPage: false });
  results.push({ case: 'tornado-fixed-axes', ok: true, at30, at0, at100 });
  await page.close();
}

// 4c) Figure 3 short chart labels do not multi-wrap / overlap at 390 and 1024
{
  async function assertShortLabels(width) {
    const page = await newPage({ width, height: 1400 });
    await page.goto(base, { waitUntil: 'networkidle' });
    await waitForReady(page, { expectMismatch: false });
    const info = await page.evaluate(() => {
      const gd = document.getElementById('sys_tornado_chart');
      const cats = (gd && gd.layout && gd.layout.yaxis && gd.layout.yaxis.categoryarray) || [];
      const swing = document.getElementById('sys_swing_chart');
      const legendNames = (swing && swing.data) ? swing.data.map(t => t.name) : [];
      const p19 = cats.find(c => /^P19\b/.test(String(c).replace(/<br>/g, ' '))) || '';
      const maxBreaks = cats.reduce((m, c) => Math.max(m, String(c).split('<br>').length - 1), 0);
      const longestPlain = cats.reduce((m, c) => Math.max(m, String(c).replace(/<br>/g, ' ').length), 0);
      return {
        p19: String(p19),
        maxBreaks,
        longestPlain,
        n: cats.length,
        height: gd.layout.height,
        legendP19: legendNames.find(n => /^P19\b/.test(n || '')) || '',
        hoverHasFullP19: !!(swing && swing.data && swing.data.some(t =>
          Array.isArray(t.customdata) && t.customdata.some(x => /start cost spread over each megawatt-hour/i.test(String(x || '')))
        ))
      };
    });
    if (!info.n) throw new Error('No tornado labels at width ' + width);
    if (info.maxBreaks > 1) {
      throw new Error('Tornado labels wrap too many lines at ' + width + ': ' + JSON.stringify(info));
    }
    if (!/P19 Combined-cycle start cost per MWh|P19 Start\/MWh/.test(info.p19.replace(/<br>/g, ' '))) {
      throw new Error('Expected short P19 chart label at ' + width + ': ' + info.p19);
    }
    if (width >= 600 && info.longestPlain > 42) {
      throw new Error('Chart labels longer than ~35–40 chars at ' + width + ': ' + JSON.stringify(info));
    }
    if (!/P19 Combined-cycle start cost per MWh/.test(info.legendP19)) {
      throw new Error('Expected short P19 in Figure 4 legend at ' + width + ': ' + info.legendP19);
    }
    if (!info.hoverHasFullP19) {
      throw new Error('Expected Figure 4 hover customdata to keep the full P19 name at ' + width);
    }
    const bandInfo = await page.evaluate(() => {
      const swing = document.getElementById('sys_swing_chart');
      const data = swing && swing.data ? swing.data : [];
      const p5 = data.filter(t => /^P5\b/.test(t.name || ''));
      const p15 = data.filter(t => /^P15\b/.test(t.name || ''));
      const colors = {};
      data.forEach(t => {
        if (!t.showlegend) return;
        const c = (t.line && t.line.color) || '';
        colors[t.name] = c;
      });
      const unique = new Set(Object.values(colors));
      return {
        p5Count: p5.length,
        p15Count: p15.length,
        p5Color: p5[0] && p5[0].line && p5[0].line.color,
        p15Color: p15[0] && p15[0].line && p15[0].line.color,
        hasFill: data.some(t => t.fill === 'tonexty'),
        yTitle: ((swing.layout && swing.layout.yaxis && swing.layout.yaxis.title && swing.layout.yaxis.title.text) || '').replace(/<br>/g, ' '),
        uniqueLegendColors: unique.size,
        legendCount: Object.keys(colors).length,
        hasWhiskers: !!(document.getElementById('sys_tornado_chart').data || []).some(t => t.error_x),
        topN: document.getElementById('swing_top_n') && document.getElementById('swing_top_n').value,
        controlsVisible: document.getElementById('swing_view_controls').style.display !== 'none'
      };
    });
    if (!(bandInfo.p5Count >= 2 && bandInfo.p15Count >= 2 && bandInfo.hasFill)) {
      throw new Error('Expected Figure 4 min/max band traces at ' + width + ': ' + JSON.stringify(bandInfo));
    }
    if (!bandInfo.p5Color || bandInfo.p5Color === bandInfo.p15Color) {
      throw new Error('P5 and P15 must have distinct colours at ' + width + ': ' + JSON.stringify(bandInfo));
    }
    if (!/Change in cost from usual/.test(bandInfo.yTitle)) {
      throw new Error('Expected Figure 4 y-axis title at ' + width + ': ' + bandInfo.yTitle);
    }
    if (!bandInfo.hasWhiskers) throw new Error('Expected Figure 3 whiskers (error_x) at ' + width);
    if (!bandInfo.controlsVisible || bandInfo.topN !== '6') {
      throw new Error('Expected Figure 4 top-N controls at ' + width + ': ' + JSON.stringify(bandInfo));
    }
    if (bandInfo.uniqueLegendColors < bandInfo.legendCount) {
      throw new Error('Duplicate Figure 4 legend colours at ' + width + ': ' + JSON.stringify(bandInfo));
    }
    info.bandInfo = bandInfo;
    await page.evaluate(() => {
      const el = document.getElementById('sys_tornado_chart');
      const y = el.getBoundingClientRect().top + window.scrollY - 90;
      window.scrollTo(0, Math.max(0, y));
    });
    await page.waitForTimeout(300);
    await page.screenshot({ path: join(outDir, 'v193-fig3-short-labels-' + width + '.png'), fullPage: false });
    await page.close();
    return info;
  }
  const at390 = await assertShortLabels(390);
  const at1024 = await assertShortLabels(1024);
  results.push({ case: 'tornado-short-labels', ok: true, at390, at1024 });
}

// 4d) Figure 3 host shows full plot; Figure 4 short y-title + distinct P5/P15 styles
{
  async function assertFullTornado(width) {
    const page = await newPage({ width, height: 1600 });
    await page.goto(base, { waitUntil: 'networkidle' });
    await waitForReady(page, { expectMismatch: false });
    await page.waitForTimeout(400);
    const info = await page.evaluate(() => {
      const gd = document.getElementById('sys_tornado_chart');
      const swing = document.getElementById('sys_swing_chart');
      const key = document.getElementById('sys_swing_chart_key');
      const hostH = gd.getBoundingClientRect().height;
      const layoutH = gd.layout && gd.layout.height;
      const svg = gd.querySelector('.main-svg, .js-plotly-plot .svg-container svg, svg.main-svg');
      const svgH = svg ? svg.getBoundingClientRect().height : 0;
      const cats = (gd.layout && gd.layout.yaxis && gd.layout.yaxis.categoryarray) || [];
      const bottomLabel = cats.length ? String(cats[0]).replace(/<br>/g, ' ') : '';
      const xTitle = (gd.layout && gd.layout.xaxis && gd.layout.xaxis.title && gd.layout.xaxis.title.text) || '';
      const legendNames = (gd.data || []).map(t => t.name).filter(Boolean);
      const yTitle = (swing.layout && swing.layout.yaxis && swing.layout.yaxis.title && swing.layout.yaxis.title.text) || '';
      const p5 = (swing.data || []).find(t => /^P5\b/.test(t.name || ''));
      const p15 = (swing.data || []).find(t => /^P15\b/.test(t.name || ''));
      const styleKey = t => [(t.line && t.line.color) || '', (t.line && t.line.dash) || 'solid'].join('|');
      const colors = (swing.data || []).map(t => styleKey(t));
      const unique = new Set(colors);
      return {
        hostH,
        layoutH,
        svgH,
        bottomLabel,
        xTitle: String(xTitle).replace(/<br>/g, ' '),
        legendNames,
        hostFitsPlot: hostH + 1 >= Math.min(layoutH || 0, svgH || 0),
        yTitle: String(yTitle).replace(/<br>/g, ' '),
        keyText: key ? key.textContent : '',
        keyVisible: !!(key && key.style.display !== 'none'),
        p5Style: p5 ? styleKey(p5) : null,
        p15Style: p15 ? styleKey(p15) : null,
        uniqueStyles: unique.size,
        nSeries: colors.length
      };
    });
    if (!(info.hostH > 600) || !(info.svgH > 600)) {
      throw new Error('Expected tall tornado host/SVG at ' + width + ': ' + JSON.stringify(info));
    }
    if (!info.hostFitsPlot) throw new Error('Tornado host shorter than plot at ' + width + ': ' + JSON.stringify(info));
    if (!/^P24\b/.test(info.bottomLabel)) throw new Error('Expected P24 at bottom of Figure 3 at ' + width + ': ' + info.bottomLabel);
    if (!/Change in yearly cost/.test(info.xTitle)) throw new Error('Missing Figure 3 x-axis title at ' + width + ': ' + info.xTitle);
    if (!info.legendNames.includes('Assumption at its minimum') || !info.legendNames.includes('Assumption at its maximum')) {
      throw new Error('Missing Figure 3 min/max legend at ' + width + ': ' + JSON.stringify(info.legendNames));
    }
    if (!(info.legendNames || []).some(n => /Range across wind/i.test(n || ''))) {
      // Whisker traces may hide from legend; still require error bars via short-label case.
    }
    if (!/Change in cost from usual \(p\/kWh\)/.test(info.yTitle)) {
      throw new Error('Expected short Figure 4 y-axis title at ' + width + ': ' + info.yTitle);
    }
    if (!info.keyVisible || !/minimum or maximum/.test(info.keyText)) {
      throw new Error('Expected Figure 4 full y-axis caption at ' + width + ': ' + JSON.stringify(info));
    }
    if (!info.p5Style || !info.p15Style || info.p5Style.split('|')[0] === info.p15Style.split('|')[0]) {
      throw new Error('P5 and P15 must have distinct colours at ' + width + ': ' + JSON.stringify(info));
    }
    const legendColors = await page.evaluate(() => {
      const swing = document.getElementById('sys_swing_chart');
      const map = {};
      (swing.data || []).forEach(t => {
        if (!t.showlegend) return;
        map[t.name] = (t.line && t.line.color) || '';
      });
      return map;
    });
    if (new Set(Object.values(legendColors)).size < Object.keys(legendColors).length) {
      throw new Error('Duplicate Figure 4 legend colours at ' + width + ': ' + JSON.stringify(legendColors));
    }
    await page.screenshot({ path: join(outDir, 'v193-fullpage-main-' + width + '.png'), fullPage: true });
    await page.close();
    return info;
  }
  const full390 = await assertFullTornado(390);
  const full768 = await assertFullTornado(768);
  const full1024 = await assertFullTornado(1024);
  results.push({ case: 'tornado-full-visible', ok: true, full390, full768, full1024 });
}

// 5) Layout at 390: menubar styles + charts, wind control above Figure 3
{
  const page = await newPage({ width: 390, height: 1200 });
  await page.goto(base, { waitUntil: 'networkidle' });
  await waitForReady(page, { expectMismatch: false });
  const order = await page.evaluate(() => {
    const ids = ['sys_energy_chart', 'wind_cap_control', 'sys_tornado_chart', 'sys_swing_chart'];
    const nodes = ids.map(id => document.getElementById(id));
    if (nodes.some(n => !n)) return { ok: false, reason: 'missing node' };
    const tops = nodes.map(n => n.getBoundingClientRect().top + window.scrollY);
    for (let i = 1; i < tops.length; i++) {
      if (!(tops[i] > tops[i - 1])) return { ok: false, tops, ids };
    }
    const controlNext = nodes[1].nextElementSibling && nodes[1].nextElementSibling.id;
    const label = (document.querySelector('#wind_cap_control .hint-term') || {}).textContent || '';
    return {
      ok: controlNext === 'sys_tornado_chart' && /Figures 2 and 3/.test(label),
      tops,
      ids,
      controlNext,
      label
    };
  });
  if (!order.ok) throw new Error('Expected wind control directly above Figure 3: ' + JSON.stringify(order));
  // Scroll to figure 2 / tornado
  await page.evaluate(() => {
    document.getElementById('sys_energy_chart').scrollIntoView({ block: 'start' });
  });
  await page.waitForTimeout(300);
  await page.screenshot({ path: join(outDir, 'v193-figure2-390.png'), fullPage: false });
  await page.evaluate(() => {
    document.getElementById('wind_cap_control').scrollIntoView({ block: 'start' });
  });
  await page.waitForTimeout(300);
  await page.screenshot({ path: join(outDir, 'v193-wind-above-fig3-390.png'), fullPage: false });
  await page.evaluate(() => {
    document.getElementById('sys_tornado_chart').scrollIntoView({ block: 'start' });
  });
  await page.waitForTimeout(300);
  await page.screenshot({ path: join(outDir, 'v193-figure3-390.png'), fullPage: false });
  await page.evaluate(() => {
    document.getElementById('sys_swing_chart').scrollIntoView({ block: 'start' });
  });
  await page.waitForTimeout(300);
  const swingVisible = await page.evaluate(() => {
    const n = document.getElementById('sys_swing_chart');
    return !!(n && n.style.display !== 'none' && n.clientWidth > 0);
  });
  if (!swingVisible) throw new Error('Expected Figure 4 swing chart to be visible at 390px');
  await page.screenshot({ path: join(outDir, 'v193-figure4-390.png'), fullPage: false });
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(200);
  await page.screenshot({ path: join(outDir, 'v193-menubar-390.png'), fullPage: false });

  const styles = await page.evaluate(() => {
    const run = document.getElementById('run_mc_btn');
    const how = document.getElementById('how_it_works_btn');
    const reset = document.getElementById('reset_top');
    const tab = document.getElementById('tab_btn_main');
    const tabInactive = document.getElementById('tab_btn_lcoe');
    const cs = el => getComputedStyle(el);
    return {
      runBg: cs(run).backgroundColor,
      howBg: cs(how).backgroundColor,
      resetBg: cs(reset).backgroundColor,
      runH: run.getBoundingClientRect().height,
      tabH: tab.getBoundingClientRect().height,
      tabBg: cs(tab).backgroundColor,
      tabBorderBottom: cs(tab).borderBottomColor + ' ' + cs(tab).borderBottomWidth,
      tabInactiveBg: cs(tabInactive).backgroundColor,
      actionsBorder: getComputedStyle(document.querySelector('.menubar-actions')).borderBottomWidth,
      energyOverflow: document.getElementById('sys_energy_chart').getBoundingClientRect().right <= window.innerWidth + 1,
      tornadoOverflow: document.getElementById('sys_tornado_chart').getBoundingClientRect().right <= window.innerWidth + 1
    };
  });
  if (styles.runH < 44 || styles.tabH < 44) throw new Error('Tap targets under 44px: ' + JSON.stringify(styles));
  if (styles.runBg === styles.tabBg) throw new Error('Run button and tab look the same: ' + JSON.stringify(styles));
  if (parseFloat(styles.actionsBorder) < 1) throw new Error('Missing divider under actions');
  if (!styles.energyOverflow || !styles.tornadoOverflow) throw new Error('Chart overflows viewport: ' + JSON.stringify(styles));
  results.push({ case: 'layout-390', ok: true, styles, order });
  await page.close();
}

// 6) Layout at 1024: wind control above Figure 3 + Figure 4 marker / two-column legend
{
  const page = await newPage({ width: 1024, height: 1200 });
  await page.goto(base, { waitUntil: 'networkidle' });
  await waitForReady(page, { expectMismatch: false });
  await page.evaluate(() => {
    document.getElementById('wind_cap_control').scrollIntoView({ block: 'start' });
  });
  await page.waitForTimeout(300);
  await page.screenshot({ path: join(outDir, 'v193-wind-above-fig3-1024.png'), fullPage: false });
  await page.fill('#sys_wind_cap', '45');
  await page.waitForTimeout(500);
  const markers1024 = await page.evaluate(() => {
    function shapeX(id) {
      const gd = document.getElementById(id);
      const sh = gd && gd.layout && gd.layout.shapes && gd.layout.shapes[0];
      return sh ? Number(sh.x0) : null;
    }
    const gd = document.getElementById('sys_tornado_chart');
    const cats = (gd && gd.layout && gd.layout.yaxis && gd.layout.yaxis.categoryarray) || [];
    const range = (gd && gd.layout && gd.layout.xaxis && gd.layout.xaxis.range) || null;
    return {
      cost: shapeX('sys_cost_chart'),
      swing: shapeX('sys_swing_chart'),
      wind: document.getElementById('sys_wind_cap').value,
      tornadoTop: cats.length ? String(cats[cats.length - 1]) : '',
      tornadoRange: range ? [Number(range[0]), Number(range[1])] : null
    };
  });
  if (markers1024.wind !== '45' || markers1024.cost !== 45 || markers1024.swing !== 45) {
    throw new Error('Expected markers at 45 GW on 1024 layout: ' + JSON.stringify(markers1024));
  }
  if (!/^P1\b/.test(String(markers1024.tornadoTop).replace(/<br>/g, ' '))) {
    throw new Error('Expected P1 at top of Figure 3 at 1024: ' + markers1024.tornadoTop);
  }
  await page.evaluate(() => {
    document.getElementById('sys_tornado_chart').scrollIntoView({ block: 'start' });
  });
  await page.waitForTimeout(300);
  await page.screenshot({ path: join(outDir, 'v193-figure3-1024.png'), fullPage: false });
  await page.evaluate(() => {
    document.getElementById('sys_swing_chart').scrollIntoView({ block: 'start' });
  });
  await page.waitForTimeout(300);
  await page.screenshot({ path: join(outDir, 'v193-figure4-1024.png'), fullPage: false });
  results.push({ case: 'layout-1024-figure4', ok: true, markers1024 });
  await page.close();
}

// 7) Layout at 768
{
  const page = await newPage({ width: 768, height: 1024 });
  await page.goto(base, { waitUntil: 'networkidle' });
  await waitForReady(page, { expectMismatch: false });
  await page.screenshot({ path: join(outDir, 'v193-menubar-768.png'), fullPage: false });
  const styles = await page.evaluate(() => {
    const run = document.getElementById('run_mc_btn');
    const tab = document.getElementById('tab_btn_main');
    return {
      runH: run.getBoundingClientRect().height,
      tabH: tab.getBoundingClientRect().height,
      runBg: getComputedStyle(run).backgroundColor,
      tabBg: getComputedStyle(tab).backgroundColor
    };
  });
  if (styles.runH < 44 || styles.tabH < 44) throw new Error('768 tap targets under 44px');
  results.push({ case: 'layout-768', ok: true, styles });
  await page.close();
}

await browser.close();
server.close();

writeFileSync(join(outDir, 'v19-test-results.json'), JSON.stringify(results, null, 2));
console.log(JSON.stringify(results, null, 2));
console.log('All startup/hash/layout checks passed.');
