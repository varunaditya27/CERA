// End-to-end checks against the running app and backend: upload, recommend, measure, diagnose, repeat,
// draft and error recovery, UI against API numbers, responsive overflow and Core Web Vitals.
// Usage: CHROME_PATH=/usr/bin/google-chrome npm run check:flow   (both servers must be up)
import { chromium } from 'playwright-core';
import { mkdirSync } from 'node:fs';

const WEB = process.env.CERA_WEB_URL ?? 'http://127.0.0.1:3000';
const API = process.env.CERA_API_URL ?? 'http://127.0.0.1:8000';
const results = [];
const check = (name, ok, detail = '') => { results.push(ok); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  (${detail})` : ''}`); };
const get = async (path) => (await fetch(API + path)).json();
const post = async (path, body) => (await fetch(API + path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })).json();
const until = async (fn) => { for (let i = 0; i < 40; i++) { if (await fn()) return true; await new Promise((r) => setTimeout(r, 400)); } return false; };
async function ready(id) { for (let i = 0; i < 90; i++) { const p = await get(`/api/projects/${id}`); if (p.status !== 'preparing') return p; await new Promise((r) => setTimeout(r, 1500)); } throw new Error('project never became ready'); }

const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH, args: ['--no-sandbox'] });
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));

// 1. landing -> open an example in one click
await page.goto(WEB + '/', { waitUntil: 'networkidle' });
const ctaVisible = await page.getByRole('button', { name: /Open an example protein/ }).isVisible();
check('landing shows the example button above the fold', ctaVisible);
await page.getByRole('button', { name: /Open an example protein/ }).click();
await page.waitForURL(/\/app\/[0-9a-f]{12}/, { timeout: 15000 });
const exampleId = page.url().match(/app\/([0-9a-f]{12})/)[1];
await page.getByRole('navigation', { name: 'Project views' }).waitFor({ timeout: 90000 });
check('example project reaches the ready state', true, exampleId);

// 2. simulate: reveal and compare the UI with the API
await page.getByRole('button', { name: 'Open round' }).click();
await page.getByRole('button', { name: 'Reveal results from the file' }).click();
await until(async () => (await get(`/api/projects/${exampleId}`)).rounds_detail[0].results.length > 0);
const api1 = await get(`/api/projects/${exampleId}`);
const r1 = api1.rounds_detail[0];
const inside = r1.results.filter((r) => r.lower <= r.score && r.score <= r.upper).length;
await page.getByRole('button', { name: /^Diagnostics/ }).click();
await page.getByText(`${inside} of ${r1.results.length}`).first().waitFor();
check('diagnostics show the same inside-range count as the API', true, `${inside} of ${r1.results.length}`);
check('verdict label matches the API', await page.getByText(api1.watch.label).first().isVisible(), api1.watch.label);
check('view is addressable by URL', await page.waitForURL(/view=diagnostics/, { timeout: 3000 }).then(() => true, () => false));
await page.getByRole('button', { name: /^Rounds/ }).click();
await page.getByRole('button', { name: 'Suggest the next ten' }).click();
await page.getByText('Next ten chosen').waitFor();
check('a second round is created', (await get(`/api/projects/${exampleId}`)).rounds === 2);

// 3. explorer: search, select, URL state, 3D toggle
await page.getByRole('button', { name: /^Explorer/ }).click();
const key = r1.results[0].key;
await page.getByLabel('Search variants').fill(key.slice(0, 4));
await page.locator('.w-matches button').first().click();
check('selecting a variant is stored in the URL', await page.waitForURL(/[?&]v=/, { timeout: 3000 }).then(() => true, () => false));
await page.getByRole('button', { name: '3D landscape' }).click();
check('3D mode is addressable', await page.waitForURL(/mode=3d/, { timeout: 3000 }).then(() => true, () => false));

// 4. real-data project: drafts survive a scoring switch and a reload; partial results; diagnose
const file = await (await fetch(`${API}/api/examples/hydro-P0A9X9/file`)).text();
const real = await post('/api/projects', { name: 'flow-check', sequence: '', csv: file, hide_scores: null });
const rp = await ready(real.id);
check('uploaded project becomes ready', rp.status === 'ready' && !rp.simulate);
await page.goto(`${WEB}/app/${real.id}?view=rounds`, { waitUntil: 'networkidle' });
const picks = rp.rounds_detail[0].batch.map((p) => p.key);
const field = (k) => page.getByLabel(`Result for ${k}`, { exact: true });
await field(picks[0]).fill('-2.5');
await field(picks[1]).fill('-3.1');
await page.locator('.w-cmp-col').nth(1).getByRole('button').click();
await page.locator('.w-cmp-col').nth(0).getByRole('button', { name: 'Use this batch' }).click();
check('typed results survive switching scoring modes', (await field(picks[0]).inputValue()) === '-2.5');
await page.reload({ waitUntil: 'networkidle' });
check('typed results survive a reload', (await field(picks[1]).inputValue()) === '-3.1');
for (const [i, v] of [-2.9, -3.4, -2.2, -5.0].entries()) await field(picks[i + 2]).fill(String(v));
await page.getByRole('button', { name: /^Save 6 results/ }).click();
await until(async () => (await get(`/api/projects/${real.id}`)).rounds_detail[0].results.length === 6);
const saved = await get(`/api/projects/${real.id}`);
check('six typed results are saved', saved.rounds_detail[0].results.length === 6 && saved.watch.n === 6, saved.watch.label);
await field(picks[6]).fill('-2.8');
await page.getByRole('button', { name: /^Save 1 result/ }).click();
await until(async () => (await get(`/api/projects/${real.id}`)).rounds_detail[0].results.length === 7);
check('the rest of a round can be added later', (await get(`/api/projects/${real.id}`)).rounds_detail[0].results.length === 7);
check('a bad number blocks saving', await (async () => { await field(picks[7]).fill('abc'); return page.getByRole('button', { name: /^Save/ }).isDisabled(); })());

// 5. upload form: bad file is explained, draft survives a reload
await page.goto(WEB + '/new', { waitUntil: 'networkidle' });
await page.locator('input[type=file]').setInputFiles({ name: 'bad.csv', mimeType: 'text/csv', buffer: Buffer.from('a,b\n1,2\n') });
check('a file without the right columns is explained', await page.getByText('needs two columns').waitFor({ timeout: 4000 }).then(() => true, () => false));
await page.getByLabel('Protein name').fill('keep me');
await page.reload({ waitUntil: 'networkidle' });
check('an unfinished new-project draft is restored', (await page.getByLabel('Protein name').inputValue()) === 'keep me');
await page.evaluate(() => localStorage.removeItem('cera-new-project'));

// 6. failure recovery: backend unreachable, then back
await page.route(`${API}/api/projects/${real.id}*`, (r) => r.abort());
await page.goto(`${WEB}/app/${real.id}`, { waitUntil: 'domcontentloaded' });
await page.getByText('Cannot reach the backend').waitFor({ timeout: 10000 });
check('an unreachable backend shows a recovery state', true);
await page.unroute(`${API}/api/projects/${real.id}*`);
await page.getByRole('button', { name: 'Try again' }).click();
await page.getByRole('navigation', { name: 'Project views' }).waitFor();
check('retry recovers without a reload', true);
await page.goto(`${WEB}/app/000000000000`, { waitUntil: 'networkidle' });
check('an unknown project says so', await page.getByText('Protein not found').isVisible());

// 7. delete
await page.goto(`${WEB}/app/${real.id}`, { waitUntil: 'networkidle' });
const hold = page.getByRole('button', { name: 'Hold to delete' });
const box = await hold.boundingBox();
await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
await page.mouse.down();
await page.waitForTimeout(1500);
await page.mouse.up();
await page.waitForURL(/\/app$/);
check('delete removes the project', (await fetch(`${API}/api/projects/${real.id}`)).status === 404);
await fetch(`${API}/api/projects/${exampleId}`, { method: 'DELETE' });

// 8. desktop widths: no horizontal overflow at each width, and screenshots for review (this is a desktop-first app)
mkdirSync('checks/shots', { recursive: true });
const keep = await post('/api/projects/example', { dataset: 'ired' });
const kp = await ready(keep.id);
await post(`/api/projects/${keep.id}/reveal`, {});
for (const width of [1024, 1280, 1440, 1920, 2560]) {
  const p = await (await browser.newContext({ viewport: { width, height: 900 } })).newPage();
  for (const [name, path] of [['landing', '/'], ['projects', '/app'], ['overview', `/app/${keep.id}`], ['rounds', `/app/${keep.id}?view=rounds`], ['evidence', '/evidence']]) {
    await p.goto(WEB + path, { waitUntil: 'networkidle' });
    await p.waitForTimeout(600);
    const over = await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    check(`no horizontal overflow: ${name} at ${width}px`, over <= 1, over > 1 ? `${over}px over` : '');
    if (name === 'overview' || name === 'landing') await p.screenshot({ path: `checks/shots/${name}-${width}.png` });
  }
  await p.context().close();
}

// 9. Core Web Vitals on the landing page and a project
const vitals = async (url) => {
  const p = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
  await p.addInitScript(() => { window.__v = { lcp: 0, cls: 0 }; new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__v.lcp = e.startTime; }).observe({ type: 'largest-contentful-paint', buffered: true }); new PerformanceObserver((l) => { for (const e of l.getEntries()) if (!e.hadRecentInput) window.__v.cls += e.value; }).observe({ type: 'layout-shift', buffered: true }); });
  await p.goto(url, { waitUntil: 'networkidle' });
  await p.waitForTimeout(1500);
  const v = await p.evaluate(() => window.__v);
  await p.context().close();
  return v;
};
for (const [name, url] of [['landing', WEB + '/'], ['project', `${WEB}/app/${keep.id}`]]) {
  const v = await vitals(url);
  check(`LCP under 2.5 s on ${name}`, v.lcp <= 2500, `${Math.round(v.lcp)} ms`);
  check(`CLS under 0.1 on ${name}`, v.cls <= 0.1, v.cls.toFixed(3));
}
await fetch(`${API}/api/projects/${keep.id}`, { method: 'DELETE' });

check('no uncaught page errors', errors.length === 0, errors[0] ?? '');
await browser.close();
const failed = results.filter((r) => !r).length;
console.log(failed ? `${failed} check(s) failed` : `all ${results.length} checks passed`);
process.exit(failed ? 1 : 0);
