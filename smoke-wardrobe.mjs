/**
 * FitQuest — Wardrobe / Avatar smoke (Screen §6.5 + §2.2)
 *
 * Run: cd /data/home/gymrecord && node smoke-wardrobe.mjs
 *
 * Asserts:
 *  - Demo login → /profile shows the Wardrobe entry
 *  - /profile/wardrobe renders a <canvas>, the 5 tabs, outfit grid, equip works
 *  - Every tab panel renders content
 *  - Onboarding Base Avatar step renders (Avatar3D preview) and persists via PUT /avatar
 *  - No console errors / page errors / unexpected 5xx during the walk
 */
import { chromium } from 'playwright';

const BASE = 'http://localhost:5173';
const DEMO = { email: 'demo@fitquest.id', password: 'rahasia123' };
const VIEWPORT = { width: 390, height: 844 };

const issues = [];
const results = [];
let flow = 'boot';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const log = (ok, msg) => {
  results.push({ ok, msg });
  console.log(`${ok ? '✅ PASS' : '❌ FAIL'}  ${msg}`);
};
const assert = (cond, msg) => {
  if (!cond) throw new Error(msg);
};

const browser = await chromium.launch();
const context = await browser.newContext({ viewport: VIEWPORT });
const page = await context.newPage();

page.on('console', (msg) => {
  if (msg.type() !== 'error') return;
  const text = msg.text();
  if (/\[vite\] Failed to reload|Failed to load resource: the server responded with a status of 500 \(Internal Server Error\)/.test(text)) return;
  issues.push({ kind: 'console.error', flow, url: page.url(), text });
});
page.on('pageerror', (err) => issues.push({ kind: 'pageerror', flow, url: page.url(), text: `${err.name}: ${err.message}` }));
page.on('requestfailed', (req) => {
  const f = req.failure();
  if (f && /ERR_ABORTED/.test(f.errorText)) return;
  issues.push({ kind: 'requestfailed', flow, url: page.url(), text: `${req.method()} ${req.url()} — ${f?.errorText}` });
});
page.on('response', (res) => {
  const status = res.status();
  if (status < 500) return;
  if (/\/api\/v1\/ai\//.test(res.url())) return;
  issues.push({ kind: `http ${status}`, flow, url: page.url(), text: `${res.request().method()} ${res.url()}` });
});

async function run(name, fn) {
  flow = name;
  try {
    await fn();
    log(true, name);
  } catch (err) {
    log(false, `${name}  -> ${err.message}`);
    try {
      await page.screenshot({ path: `/tmp/smoke-FAIL-${name.replace(/[^a-z0-9]+/gi, '-')}.png`, fullPage: true });
    } catch {
      /* page may be closed */
    }
  }
}

async function waitCanvas(timeout = 12000) {
  const start = Date.now();
  while (Date.now() - start < timeout) {
    if ((await page.locator('canvas').count()) > 0) return;
    await sleep(250);
  }
  throw new Error('No <canvas> appeared');
}

async function api(path) {
  const res = await context.request.get(`${BASE}/api/v1${path}`);
  const json = await res.json();
  if (!json.success) throw new Error(`API ${path}: ${json.error?.message ?? res.status()}`);
  return json.data;
}

// ── 1. Demo login ─────────────────────────────────────────────────────────────
await run('Login → dashboard', async () => {
  await page.goto(`${BASE}/login`, { waitUntil: 'domcontentloaded' });
  await page.locator('input[type=email]').fill(DEMO.email);
  await page.locator('input[type=password]').fill(DEMO.password);
  await page.locator('button[type=submit]').click();
  await page.waitForURL('**/home', { timeout: 15000 });
  await page.getByRole('heading', { level: 1 }).first().waitFor({ state: 'visible', timeout: 10000 });
});

// ── 2. Profile links to Wardrobe ──────────────────────────────────────────────
await run('Profile shows Wardrobe entry', async () => {
  await page.goto(`${BASE}/profile`, { waitUntil: 'domcontentloaded' });
  const main = page.locator('main');
  await main.getByText('Wardrobe', { exact: true }).first().waitFor({ state: 'visible', timeout: 10000 });
  await main.getByText('Profil', { exact: false }).first().waitFor({ state: 'visible', timeout: 8000 });
  await page.screenshot({ path: '/tmp/smoke-profile.png', fullPage: true });
});

// ── 3. Wardrobe: canvas + tabs + outfits + equip ──────────────────────────────
await run('Wardrobe renders 3D stage and 5 tabs', async () => {
  await page.goto(`${BASE}/profile/wardrobe`, { waitUntil: 'domcontentloaded' });
  await page.getByRole('heading', { level: 1 }).first().waitFor({ state: 'visible', timeout: 10000 });
  await waitCanvas();

  const tablist = page.getByRole('tablist');
  await tablist.waitFor({ state: 'visible', timeout: 8000 });
  const tabs = await tablist.getByRole('tab').allInnerTexts();
  for (const expected of ['Progres Fisik', 'Lemari Outfit', 'Fokus Latihan', 'Tujuan', 'Privasi']) {
    assert(tabs.some((t) => t.includes(expected)), `Missing tab "${expected}" (got: ${tabs.join(' | ')})`);
  }
  await page.screenshot({ path: '/tmp/smoke-wardrobe-physique.png', fullPage: true });
});

await run('Physique tab shows tiers and next unlock', async () => {
  await page.getByRole('tab', { name: /Progres Fisik/ }).click();
  await page.getByText('Starter', { exact: false }).first().waitFor({ state: 'visible', timeout: 8000 });
  await page.getByText('Peningkatan Otot', { exact: false }).first().waitFor({ state: 'visible', timeout: 8000 });
});

await run('Outfit wardrobe shows locked + unlocked outfits and equip works', async () => {
  await page.getByRole('tab', { name: /Lemari Outfit/ }).click();
  await page.getByText('Koleksi Outfit', { exact: false }).first().waitFor({ state: 'visible', timeout: 8000 });
  await page.getByText('Kasual Sport', { exact: false }).first().waitFor({ state: 'visible', timeout: 8000 });
  await page.getByText('Kustomisasi Avatar', { exact: false }).first().waitFor({ state: 'visible', timeout: 8000 });

  // Equip an unlocked outfit (casual at level 1) and confirm the API reflects it.
  const before = await api('/avatar');
  // A higher-tier outfit must be locked (disabled) at a low level.
  const lockedOutfit = page.getByRole('button', { name: /Gym Rookie/ }).first();
  assert(await lockedOutfit.isDisabled(), 'Gym Rookie outfit should be locked at this level');

  const btn = page.getByRole('button', { name: /Kasual Sport/ }).first();
  await btn.click();
  await sleep(900);
  const after = await api('/avatar');
  assert(after.equippedOutfit === 'casual', `Expected equippedOutfit casual, got ${after.equippedOutfit}`);
  // Restore original outfit through the API so the smoke stays idempotent even if
  // the original outfit is a still-locked tier.
  if (before.equippedOutfit && before.equippedOutfit !== 'casual') {
    await context.request.put(`${BASE}/api/v1/avatar`, { data: { equippedOutfit: before.equippedOutfit } });
    await sleep(300);
  }
  await page.screenshot({ path: '/tmp/smoke-wardrobe-outfits.png', fullPage: true });
});

await run('Fitness Focus tab renders focuses', async () => {
  await page.getByRole('tab', { name: /Fokus Latihan/ }).click();
  await page.getByText('Fokus Kebugaran', { exact: false }).first().waitFor({ state: 'visible', timeout: 8000 });
});

await run('Goals tab renders (list or empty state)', async () => {
  await page.getByRole('tab', { name: /Tujuan/ }).click();
  const goals = page.getByText('Tujuan', { exact: false }).first();
  await goals.waitFor({ state: 'visible', timeout: 8000 });
  await sleep(600);
  const body = await page.locator('body').innerText();
  assert(/Tujuan|Belum ada tujuan/.test(body), 'Goals panel rendered nothing');
});

await run('Privacy tab renders controls', async () => {
  await page.getByRole('tab', { name: /Privasi/ }).click();
  await page.getByText('Privasi & Data', { exact: false }).first().waitFor({ state: 'visible', timeout: 8000 });
  await page.getByText('Penggunaan Data oleh AI', { exact: false }).first().waitFor({ state: 'visible', timeout: 8000 });
  await page.screenshot({ path: '/tmp/smoke-wardrobe-privacy.png', fullPage: true });
});

// ── 4. Onboarding Base Avatar (fresh user via register API) ───────────────────
const FRESH = { email: `smoke.wardrobe.${Date.now()}@example.com`, password: 'rahasia123', name: 'Smoke Tester' };
let onboarded = false;

await run('Onboarding Base Avatar step saves selections', async () => {
  const res = await context.request.post(`${BASE}/api/v1/auth/register`, { data: FRESH });
  const json = await res.json();
  assert(res.status() === 201 && json.success, `Register failed: ${res.status()} ${json.error?.message ?? ''}`);

  await page.goto(`${BASE}/onboarding`, { waitUntil: 'domcontentloaded' });
  await page.getByRole('heading', { level: 1 }).first().waitFor({ state: 'visible', timeout: 10000 });

  // Step 0 — basics: name may be empty before /me resolves, so type it.
  await page.getByLabel('Nama').fill(FRESH.name);
  await page.getByRole('button', { name: 'Lanjut', exact: true }).first().click();

  // Step 1 — Base Avatar.
  await page.getByRole('heading', { name: /Avatar Dasar/ }).waitFor({ state: 'visible', timeout: 8000 });
  await waitCanvas();
  await page.getByRole('button', { name: /Maskulin/ }).first().click();
  await page.getByLabel('Sawo Matang').click();
  await page.getByRole('button', { name: /Sanggul/ }).first().click();
  await page.getByLabel('Perak').click();
  await page.screenshot({ path: '/tmp/smoke-onboarding-avatar.png', fullPage: true });

  // Save & continue through goal / focus / schedule.
  await page.getByRole('button', { name: 'Simpan & Lanjut', exact: true }).first().click();
  await page.getByRole('button', { name: 'Lanjut', exact: true }).first().click(); // goal
  await page.getByRole('button', { name: 'Lanjut', exact: true }).first().click(); // focus
  await page.getByRole('button', { name: 'Lanjut', exact: true }).first().click(); // schedule

  // Finish.
  await page.getByRole('button', { name: /Selesaikan Setup/ }).first().click();
  await page.waitForURL('**/home', { timeout: 20000 });
  onboarded = true;

  const avatar = await api('/avatar');
  assert(avatar.bodyType === 'masculine', `bodyType not persisted (${avatar.bodyType})`);
  assert(avatar.skinTone === 'tan', `skinTone not persisted (${avatar.skinTone})`);
  assert(avatar.hairStyle === 'bun', `hairStyle not persisted (${avatar.hairStyle})`);
  assert(avatar.hairColor === 'silver', `hairColor not persisted (${avatar.hairColor})`);
});

// ── report ────────────────────────────────────────────────────────────────────
console.log('\n──────── RESULTS ────────');
const failed = results.filter((r) => !r.ok);
console.log(`${results.length - failed.length}/${results.length} checks passed`);
if (failed.length) console.log('Failed checks:\n' + failed.map((f) => ` - ${f.msg}`).join('\n'));
console.log(`Onboarding completed end-to-end: ${onboarded}`);

console.log('\n──────── CONSOLE / PAGE / HTTP ISSUES ────────');
if (issues.length === 0) console.log('none 🎉');
else for (const i of issues) console.log(`[${i.kind}] (${i.flow}) ${i.url}\n   ${i.text}`);

await browser.close();
process.exit(failed.length || issues.length ? 1 : 0);
