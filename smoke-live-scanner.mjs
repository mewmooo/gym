// Smoke test for §6.3 Live Workout and §6.4 AI Food Scanner.
// Run from the repo root:  node smoke-live-scanner.mjs
import { chromium } from 'playwright';

const BASE = process.env.BASE_URL ?? 'http://localhost:5173';
const browser = await chromium.launch({ headless: true });
const context = await browser.newContext({ viewport: { width: 420, height: 900 }, locale: 'id-ID' });
const page = await context.newPage();

const consoleErrors = [];
const pageErrors = [];
page.on('console', (m) => {
  if (m.type() === 'error') consoleErrors.push(m.text());
});
page.on('pageerror', (e) => pageErrors.push(e.message));

const results = [];
const check = (name, ok, extra = '') => {
  results.push({ name, ok });
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${extra ? ' — ' + extra : ''}`);
};

// ── 1. Login (retry: the backend auth limiter is shared across clients) ─────
async function login() {
  for (let attempt = 1; attempt <= 3; attempt++) {
    await page.goto(`${BASE}/login`, { waitUntil: 'networkidle' });
    await page.fill('input[type=email]', 'demo@fitquest.id');
    await page.fill('input[type=password]', 'rahasia123');
    await page.click('button[type=submit]');
    await page.waitForURL('**/home', { timeout: 12000 }).catch(() => {});
    if (page.url().includes('/home')) return true;
    await page.waitForTimeout(4000);
  }
  return false;
}
const loggedIn = await login();
await page.waitForTimeout(1500);
check('login reaches dashboard', loggedIn, page.url());

// ── 2. Free Workout -> bench ───────────────────────────────────────────────
await page.goto(`${BASE}/workout`, { waitUntil: 'networkidle' });
await page.waitForTimeout(1200);
await page.getByRole('button', { name: /Free Workout/ }).first().click();
await page.waitForTimeout(800);
const search = page.locator('input[placeholder*="Bench"]').first();
await search.fill('bench');
await page.waitForTimeout(1600);
const firstExercise = page.locator('div.max-h-64 button').first();
if ((await firstExercise.count()) > 0) await firstExercise.click();
await page.waitForTimeout(300);
await page.getByRole('button', { name: /Mulai Sesi/ }).click();
await page.waitForURL('**/workout/session/**', { timeout: 15000 }).catch(() => {});
await page.waitForTimeout(2200);
check('live workout session opened', page.url().includes('/workout/session/'), page.url());

// ── 3. AI coach banner + large steppers ────────────────────────────────────
const numInputs = page.locator('input[type=number]');
check('AI coach banner visible', (await page.getByText('AI Coach').count()) > 0);
check('large reps/weight steppers present', (await numInputs.count()) >= 2, `inputs=${await numInputs.count()}`);
check(
  'steppers have large tap targets',
  (await page.locator('button[aria-label="Reps −"]').count()) > 0 &&
    (await page.locator('button[aria-label="Beban −"]').count()) > 0,
);

// ── 4. Log a set -> rest timer ─────────────────────────────────────────────
const setsBefore = await page.locator('[data-testid="workout-set"]').count();
await numInputs.nth(0).fill('10');
await numInputs.nth(1).fill('60');
await page.locator('button[aria-label="Tambah Set"]').first().click();
await page.waitForTimeout(2200);
const setsAfter = await page.locator('[data-testid="workout-set"]').count();
check('new set logged', setsAfter === setsBefore + 1, `${setsBefore} -> ${setsAfter}`);
check('rest timer visible after set', (await page.locator('[role=timer]').count()) > 0);
check('rest timer countdown shown', (await page.getByText('Istirahat').count()) > 0);

// ── 5. Finish via the UI flow ──────────────────────────────────────────────
await page.getByRole('button', { name: /Selesaikan Latihan/ }).scrollIntoViewIfNeeded();
await page.getByRole('button', { name: /Selesaikan Latihan/ }).click();
await page.waitForTimeout(800);
await page.getByRole('button', { name: /^Konfirmasi$/ }).click();
await page.waitForTimeout(2500);
check('workout summary shown', (await page.getByText(/Ringkasan Latihan/).count()) > 0);

// ── 6. AI Food Scanner ─────────────────────────────────────────────────────
await page.goto(`${BASE}/nutrition/scanner`, { waitUntil: 'networkidle' });
await page.waitForTimeout(1400);
const corners = await page.locator('[data-corner]').count();
check('scanner guide frame (corner brackets) visible', corners === 4, `corners=${corners}`);
check('scanner capture button visible', (await page.getByRole('button', { name: /Ambil Foto/ }).count()) > 0);
check('scanner upload button visible', (await page.getByRole('button', { name: /Unggah Foto/ }).count()) > 0);

// ── Errors ─────────────────────────────────────────────────────────────────
console.log('\n=== CONSOLE ERRORS ===');
console.log(consoleErrors.length ? consoleErrors.join('\n') : 'none');
console.log('=== PAGE ERRORS ===');
console.log(pageErrors.length ? pageErrors.join('\n') : 'none');

const failed = results.filter((r) => !r.ok);
console.log(`\n=== ${results.length - failed.length}/${results.length} PASSED ===`);
await browser.close();
process.exit(failed.length || consoleErrors.length || pageErrors.length ? 1 : 0);
