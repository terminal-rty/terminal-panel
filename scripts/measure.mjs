import { chromium } from 'playwright';

const widths = [360,390,430,768,1440];
const langs = ['fa','en'];

async function measure(page) {
  return page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
    bodyScroll: document.body.scrollWidth,
    bodyClient: document.body.clientWidth,
  }));
}

const browser = await chromium.launch({ headless: true });
const page = await browser.newPage();
const results = [];
for (const w of widths) {
  for (const lang of langs) {
    await page.setViewportSize({ width: w, height: 800 });
    await page.goto('http://127.0.0.1:3000/login.html');
    await page.waitForLoadState('networkidle');
    // set lang
    await page.evaluate((l) => { if (window.setLang) window.setLang(l); }, lang);
    await page.waitForTimeout(300);
    const m = await measure(page);
    results.push({ page:'login', width:w, lang, ...m });
  }
}
console.table(results);
await browser.close();
