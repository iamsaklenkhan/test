/**
 * Layout check for the landing page.
 *
 *   node landing/verify-layout.mjs [--url http://127.0.0.1:8080]
 *
 * Loads the built site at 1440px and 390px, asserts there is no horizontal
 * overflow, reports any element wider than the viewport, and writes
 * landing/verify/<width>.png for a visual diff.
 */
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(HERE, 'verify');

const urlArg = process.argv.indexOf('--url');
const URL = urlArg > -1 ? process.argv[urlArg + 1] : 'http://127.0.0.1:8080';

const VIEWPORTS = [
  { name: 'desktop-1440', width: 1440, height: 900 },
  { name: 'mobile-390', width: 390, height: 844 },
];

const browser = await chromium.launch();
const report = [];

for (const vp of VIEWPORTS) {
  const page = await browser.newPage({
    viewport: { width: vp.width, height: vp.height },
    deviceScaleFactor: 1,
  });

  const consoleErrors = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error') consoleErrors.push(msg.text());
  });
  page.on('pageerror', (err) => consoleErrors.push(String(err)));

  await page.goto(URL, { waitUntil: 'networkidle' });
  await page.waitForTimeout(900);

  const metrics = await page.evaluate(() => {
    const doc = document.documentElement;
    const offenders = [];
    const limit = doc.clientWidth + 1;
    document.querySelectorAll('body *').forEach((el) => {
      const r = el.getBoundingClientRect();
      if (r.width === 0 && r.height === 0) return;
      if (r.right > limit || r.left < -1) {
        const style = getComputedStyle(el);
        if (style.position === 'fixed') return;
        // Decorative layers that are clipped by an overflow-hidden ancestor
        // (the ambient mesh) never widen the page.
        let clipped = false;
        for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
          const ps = getComputedStyle(p);
          if (ps.overflow !== 'visible' || ps.overflowX !== 'visible' || ps.overflowY !== 'visible') {
            clipped = true;
            break;
          }
        }
        if (clipped) return;
        offenders.push({
          tag: el.tagName.toLowerCase(),
          cls: (el.className && String(el.className).slice(0, 70)) || '',
          left: Math.round(r.left),
          right: Math.round(r.right),
        });
      }
    });
    return {
      innerWidth: window.innerWidth,
      clientWidth: doc.clientWidth,
      scrollWidth: doc.scrollWidth,
      overflow: doc.scrollWidth > doc.clientWidth,
      offenders: offenders.slice(0, 12),
    };
  });

  // scroll links still land on their section
  const linkCheck = await page.evaluate(async () => {
    const out = [];
    const links = Array.from(document.querySelectorAll('header nav[aria-label="Primary"] a'));
    for (const link of links) {
      link.click();
      await new Promise((r) => setTimeout(r, 900));
      const id = link.getAttribute('href').slice(1);
      const top = Math.round(document.getElementById(id).getBoundingClientRect().top);
      out.push({ id, top });
    }
    window.scrollTo(0, 0);
    return out;
  });

  // Scroll through the whole page so every scroll-reveal has fired before the
  // screenshot, then confirm nothing is left invisible.
  await page.evaluate(async () => {
    const step = Math.max(200, Math.round(window.innerHeight * 0.6));
    const max = document.body.scrollHeight;
    for (let y = 0; y <= max; y += step) {
      window.scrollTo(0, y);
      await new Promise((r) => setTimeout(r, 110));
    }
    window.scrollTo(0, max);
    await new Promise((r) => setTimeout(r, 400));
    window.scrollTo(0, 0);
    await new Promise((r) => setTimeout(r, 300));
  });

  const hidden = await page.evaluate(() => {
    const out = [];
    document.querySelectorAll('.card, section h2, section h3').forEach((el) => {
      let opacity = 1;
      for (let p = el; p && p !== document.documentElement; p = p.parentElement) {
        const v = parseFloat(getComputedStyle(p).opacity);
        if (!Number.isNaN(v)) opacity *= v;
      }
      // The pinned walkthrough dims its blocks on purpose (scroll scrub), so it is
      // excluded from the "left invisible" check.
      if (el.closest('#features')) return;
      if (opacity < 0.9 && el.getBoundingClientRect().height > 0) {
        out.push({ tag: el.tagName.toLowerCase(), cls: String(el.className).slice(0, 50), opacity });
      }
    });
    return out.slice(0, 10);
  });

  fs.mkdirSync(OUT, { recursive: true });
  await page.screenshot({ path: path.join(OUT, vp.name + '.png'), fullPage: true });

  report.push({ viewport: vp.name, ...metrics, linkCheck, hiddenAfterReveal: hidden, consoleErrors });
  await page.close();
}

await browser.close();

console.log(JSON.stringify(report, null, 2));

const failed = report.filter(
  (r) => r.overflow || r.offenders.length > 0 || r.consoleErrors.length > 0 || r.hiddenAfterReveal.length > 0,
);
if (failed.length) {
  console.error('\nFAILED viewport checks: ' + failed.map((f) => f.viewport).join(', '));
  process.exit(1);
}
console.log('\nOK — no horizontal overflow, no console errors at 1440px and 390px.');
