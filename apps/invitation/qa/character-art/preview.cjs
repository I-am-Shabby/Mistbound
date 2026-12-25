const { chromium } = require('playwright'),
  { pathToFileURL } = require('node:url'),
  path = require('node:path');
(async () => {
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  try {
    const page = await browser.newPage({
      viewport: { width: 1600, height: 900 },
      deviceScaleFactor: 1,
    });
    await page.goto(pathToFileURL(path.resolve(__dirname, 'preview.html')).href);
    await page.waitForLoadState('load');
    await page.evaluate(() => Promise.all([...document.images].map((x) => x.decode())));
    await page.screenshot({ path: path.resolve(__dirname, 'contact-sheet.png'), fullPage: true });
    console.log('wrote', path.resolve(__dirname, 'contact-sheet.png'));
  } finally {
    await browser.close();
  }
})();
