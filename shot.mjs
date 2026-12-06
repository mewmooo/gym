import { chromium } from 'playwright';
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 420, height: 900 }, deviceScaleFactor: 2 });
await page.goto('http://localhost:5173/login', { waitUntil: 'networkidle' });
await page.fill('input[type=email]', 'demo@fitquest.id');
await page.fill('input[type=password]', 'rahasia123');
await page.click('button[type=submit]');
await page.waitForTimeout(3000);
await page.screenshot({ path: '/tmp/fitquest-dashboard.png', fullPage: true });

const d = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
await d.context().addCookies(await page.context().cookies());
await d.goto('http://localhost:5173/home', { waitUntil: 'networkidle' });
await d.waitForTimeout(2500);
await d.screenshot({ path: '/tmp/fitquest-dashboard-desktop.png' });
console.log('shots done');
await browser.close();
