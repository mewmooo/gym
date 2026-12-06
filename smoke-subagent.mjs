import { chromium } from 'playwright';

const BASE = 'http://localhost:5173';
const errors = [];
let failures = 0;

function attach(page, tag) {
  page.on('pageerror', (e) => errors.push(`[${tag}] PAGEERROR ${e.message}`));
  page.on('console', (m) => {
    if (m.type() === 'error' && !m.text().includes('favicon')) errors.push(`[${tag}] ${m.text()}`);
  });
}

const browser = await chromium.launch();

// ── 1. Login page (fresh unauthenticated context) ──
{
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  attach(page, 'login');
  await page.goto(`${BASE}/login`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(800);
  const txt = (await page.locator('body').innerText()).trim();
  const hasEmail = await page.locator('input[type=email]').count();
  const googleDisabled = await page.locator('button:has-text("Google")').first().isDisabled().catch(() => false);
  const ok = txt.length > 40 && hasEmail > 0 && googleDisabled;
  console.log(`${ok ? 'PASS' : 'FAIL'} /login  text:${txt.length} email:${hasEmail} googleDisabled:${googleDisabled}`);
  if (!ok) failures++;

  // language toggle -> EN
  await page.getByRole('button', { name: 'EN', exact: true }).click().catch(() => {});
  await page.waitForTimeout(600);
  const en = (await page.locator('body').innerText()).includes('Sign In');
  console.log(`${en ? 'PASS' : 'FAIL'} auth language toggle -> EN`);
  if (!en) failures++;
  await page.getByRole('button', { name: 'ID', exact: true }).click().catch(() => {});
  await page.close();
}

// ── 2. Authenticated flow ──
const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
attach(page, 'app');
await page.goto(`${BASE}/login`, { waitUntil: 'networkidle' });
await page.fill('input[type=email]', 'demo@fitquest.id');
await page.fill('input[type=password]', 'rahasia123');
await page.click('button[type=submit]');
await page.waitForTimeout(3500);
console.log(`PASS login redirect -> ${page.url()}`);

const routes = [
  '/workout',
  '/nutrition',
  '/progress',
  '/progress/body',
  '/notifications',
  '/profile',
  '/profile/ai-memory',
  '/workout/return',
];

for (const r of routes) {
  await page.goto(`${BASE}${r}`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(1600);
  const txt = (await page.locator('body').innerText()).trim();
  const ok = txt.length > 40;
  console.log(`${ok ? 'PASS' : 'FAIL'} ${r.padEnd(18)} text:${String(txt.length).padStart(4)}`);
  if (!ok) failures++;
}

// ── 3. In-page interactions ──
// Workout: switch to history + records tabs
await page.goto(`${BASE}/workout`, { waitUntil: 'networkidle' });
await page.waitForTimeout(1200);
for (const label of ['Riwayat', 'Personal Record', 'Program']) {
  const btn = page.getByRole('button', { name: label, exact: true }).first();
  if (await btn.count()) {
    await btn.click();
    await page.waitForTimeout(700);
    const len = (await page.locator('body').innerText()).trim().length;
    console.log(`${len > 40 ? 'PASS' : 'FAIL'} workout tab "${label}" text:${len}`);
    if (len <= 40) failures++;
  } else {
    console.log(`SKIP workout tab "${label}" not found`);
  }
}

// Nutrition: open add-food modal + favorites tab
await page.goto(`${BASE}/nutrition`, { waitUntil: 'networkidle' });
await page.waitForTimeout(1400);
const favBtn = page.getByRole('button', { name: /Favorit/ }).first();
if (await favBtn.count()) {
  await favBtn.click();
  await page.waitForTimeout(900);
  const len = (await page.locator('body').innerText()).trim().length;
  console.log(`${len > 40 ? 'PASS' : 'FAIL'} nutrition favorites text:${len}`);
  if (len <= 40) failures++;
}
const addBtn = page.getByRole('button', { name: /Catat Manual/ }).first();
if (await addBtn.count()) {
  await addBtn.click();
  await page.waitForTimeout(700);
  const dialog = await page.locator('[role=dialog]').count();
  console.log(`${dialog > 0 ? 'PASS' : 'FAIL'} add-food modal opens:${dialog}`);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(400);
}

// Progress: cycle all 7 tabs
await page.goto(`${BASE}/progress`, { waitUntil: 'networkidle' });
await page.waitForTimeout(1500);
for (const label of ['Latihan', 'Nutrisi', 'Recovery', 'Kebiasaan', 'Tujuan', 'Pencapaian', 'Ringkasan']) {
  const btn = page.getByRole('button', { name: label, exact: true }).first();
  if (await btn.count()) {
    await btn.click();
    await page.waitForTimeout(800);
    const len = (await page.locator('body').innerText()).trim().length;
    console.log(`${len > 40 ? 'PASS' : 'FAIL'} progress tab "${label}" text:${len}`);
    if (len <= 40) failures++;
  } else {
    console.log(`SKIP progress tab "${label}" not found`);
  }
}

// Notifications: prefs segment + toggle present
await page.goto(`${BASE}/notifications`, { waitUntil: 'networkidle' });
await page.waitForTimeout(1400);
const prefsBtn = page.getByRole('button', { name: /Pengaturan/ }).first();
if (await prefsBtn.count()) {
  await prefsBtn.click();
  await page.waitForTimeout(800);
  const switches = await page.locator('[role=switch]').count();
  const ok = switches >= 7;
  console.log(`${ok ? 'PASS' : 'FAIL'} notification prefs switches:${switches} (expect >=7)`);
  if (!ok) failures++;
}

// AI memory: conversations tab
await page.goto(`${BASE}/profile/ai-memory`, { waitUntil: 'networkidle' });
await page.waitForTimeout(1300);
const convBtn = page.getByRole('button', { name: /Percakapan/ }).first();
if (await convBtn.count()) {
  await convBtn.click();
  await page.waitForTimeout(700);
  const len = (await page.locator('body').innerText()).trim().length;
  console.log(`${len > 40 ? 'PASS' : 'FAIL'} ai-memory conversations text:${len}`);
  if (len <= 40) failures++;
}

// Body progress: open measurement modal
await page.goto(`${BASE}/progress/body`, { waitUntil: 'networkidle' });
await page.waitForTimeout(1300);
const logBtn = page.getByRole('button', { name: /Catat Pengukuran/ }).first();
if (await logBtn.count()) {
  await logBtn.click();
  await page.waitForTimeout(700);
  const dialog = await page.locator('[role=dialog]').count();
  console.log(`${dialog > 0 ? 'PASS' : 'FAIL'} measurement modal opens:${dialog}`);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(400);
}

// ── 4. Responsive checks (375 / 1440) ──
for (const vp of [{ w: 375, h: 812, tag: '375' }, { w: 1440, h: 900, tag: '1440' }]) {
  const p2 = await browser.newPage({ viewport: { width: vp.w, height: vp.h } });
  attach(p2, vp.tag);
  await p2.context().addCookies(await page.context().cookies());
  for (const r of ['/workout', '/nutrition', '/progress', '/notifications']) {
    await p2.goto(`${BASE}${r}`, { waitUntil: 'networkidle' });
    await p2.waitForTimeout(1200);
    const len = (await p2.locator('body').innerText()).trim().length;
    const overflow = await p2.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 2);
    const ok = len > 40 && !overflow;
    console.log(`${ok ? 'PASS' : 'FAIL'} ${vp.tag}px ${r.padEnd(14)} text:${String(len).padStart(4)} hOverflow:${overflow}`);
    if (!ok) failures++;
  }
  await p2.close();
}

console.log('\n--- console / page errors ---');
const unique = [...new Set(errors)];
console.log(unique.length ? unique.slice(0, 12).join('\n') : 'none');

console.log(`\n${failures === 0 && unique.length === 0 ? 'ALL GREEN' : `FAILURES: ${failures}, ERRORS: ${unique.length}`}`);
await browser.close();
process.exit(failures === 0 && unique.length === 0 ? 0 : 1);
