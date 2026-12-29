'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { test } = require('node:test');
const engine = require('./game-engine.js');

const output = path.resolve(__dirname, '../outputs/梦尘水培站.html');
const runtime = path.join(process.env.USERPROFILE ?? '', '.cache', 'codex-runtimes', 'codex-primary-runtime', 'dependencies', 'node', 'node_modules');
const chrome = process.env.DREAM_GAME_CHROME ?? path.join(process.env.ProgramFiles ?? 'C:\\Program Files', 'Google', 'Chrome', 'Application', 'chrome.exe');
const saveKey = 'dream-dust-station.v1';
const startTime = Date.UTC(2026, 0, 1);
const material = (state, id) => engine.view(state).resources.find((resource) => resource.id === id);
const device = (state, id) => engine.view(state).devices.find((item) => item.id === id);

function perform(state, action) {
  const result = engine.perform(state, action);
  assert.equal(result.ok, true, result.message);
  return result;
}

test('100 ms fixed steps, batch equivalence and upgrade preview', () => {
  const state = engine.newGame();
  for (let n = 1; n <= 10; n += 1) {
    engine.tick(state);
    assert.equal(material(state, 'waste').amount, n / 10);
  }
  assert.equal(material(state, 'water').amount, 0);
  assert.equal(engine.perform(state, { type: 'toggle', id: 'mixer' }).ok, false);
  perform(state, { type: 'toggle', id: 'purifier' });
  const copy = engine.restore(state);
  for (let n = 0; n < 220; n += 1) engine.tick(state);
  engine.tick(copy, 220);
  assert.deepEqual(state, copy);
  const { sale } = engine.view(state, { selectedDevice: 'purifier' }).resources.find(({id}) => id === 'water');
  assert.equal(sale.quantity, 8, 'Sell precisely enough for the selected 8-credit purifier upgrade');
  perform(state, { type: 'sell', resource: 'water', qty: sale.quantity });
  assert.equal(state.credits, 8);
  const forecast = device(state, 'purifier').preview;
  perform(state, { type: 'upgrade', id: 'purifier' });
  assert.equal(device(state, 'purifier').speed, forecast.speed);
  assert.equal(state.credits, 0);
  assert.deepEqual(engine.restore(JSON.parse(JSON.stringify(state))), state);
});

test('sales and feeding keep separate totals, thresholds and balances', () => {
  const state = engine.newGame();
  state.levels.collector = 3;
  state.levels.purifier = 3;
  state.stock.dust = 103_000_000;
  assert.equal(perform(state, { type: 'sell', resource: 'dust', qty: 1 }).credits, 64);
  assert.equal(engine.view(state).dustFed, 0);
  for (const [qty, total, stage] of [[32, 32, 0], [1, 33, 1], [33, 66, 2], [34, 100, 3]]) {
    const result = perform(state, { type: 'feed', qty });
    assert.equal(result.dustFed, total);
    assert.equal(engine.view(state).giorgioStage, stage);
    assert.equal(engine.view(state).won, total === 100);
    assert.equal(state.credits, 64);
  }
  assert.equal(engine.perform(state, { type: 'feed', qty: 1 }).ok, false);
  assert.equal(material(state, 'dust').amount, 2);
});

test('standalone Chrome playthrough on desktop and phone', { timeout: 105_000 }, async () => {
  assert.ok(fs.existsSync(output), 'Run the game assembly first');
  const { chromium } = require(require.resolve('playwright', { paths: [runtime, __dirname] }));
  const browser = await chromium.launch({ executablePath: chrome, headless: true });
  const errors = [];
  const remoteReads = [];
  const url = pathToFileURL(output).href;

  async function setup(context, time = startTime, original) {
    const page = await context.newPage();
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('console', (message) => { if (message.type() === 'error') errors.push(message.text()); });
    page.on('request', (request) => { if (/^https?:/.test(request.url())) remoteReads.push(request.url()); });
    page.on('dialog', (dialog) => dialog.accept());
    await page.clock.install({ time: time - 1000 });
    await page.clock.pauseAt(time);
    if (original) {
      await page.addInitScript(({ key, original }) => {
        if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify(original));
      }, { key: saveKey, original });
    }
    await page.goto(url);
    return page;
  }

  const snapshot = (page) => page.evaluate((key) => JSON.parse(localStorage.getItem(key)), saveKey);
  const tab = (page, id) => page.locator(`[data-action="select-device"][data-device-id="${id}"]`);
  const toggle = (page, id) => page.locator(`[data-action="toggle"][data-device-id="${id}"]`);
  const buy = (page, id) => page.locator(`[data-action="upgrade"][data-device-id="${id}"]`);
  const quantity = (page) => page.locator('#sale-quantity');
  const click = (control) => control.click({ timeout: 3500 });
  const advance = (page, seconds) => page.clock.fastForward(seconds * 1000);
  const funds = async (page) => Number((await page.locator('#credits').innerText()).replace(/[^0-9]/g, ''));
  const reading = async (page, id) => Number((await page.locator(`[data-resource="${id}"] [data-field="amount"]`).textContent()).replaceAll(',', '').match(/\d+(?:\.\d+)?/)?.[0]);

  async function trade(page, id, useMax = true) {
    const opener = page.locator(`[data-action="open-sale"][data-resource-id="${id}"]:visible`).first();
    await click(opener);
    assert.ok(await page.locator('#sale-dialog').isVisible());
    if (useMax) {
      await quantity(page).fill(await quantity(page).getAttribute('max'));
    }
    await click(page.locator('#sale-confirm'));
    assert.equal(await page.locator('#sale-dialog').isVisible(), false);
  }

  try {
    const desktop = await browser.newContext({ viewport: { width: 1440, height: 960 } });
    const page = await setup(desktop);
    const cargo = page.locator('#cargo-dialog');
    const openCargo = page.locator('header [data-action="open-cargo"]');
    const closeCargo = page.locator('[data-action="close-cargo"]');
    assert.equal(await cargo.isVisible(), false);
    assert.equal(await page.locator('[data-resource="waste"]').isVisible(), false);
    assert.equal(await reading(page, 'waste'), 0);
    await page.clock.runFor(99);
    assert.equal(await reading(page, 'waste'), 0);
    await page.clock.runFor(1);
    assert.equal(await reading(page, 'waste'), 0.1);
    for (let n = 2; n <= 10; n += 1) {
      await page.clock.runFor(100);
      assert.equal(await reading(page, 'waste'), n / 10);
    }
    assert.equal(await tab(page, 'collector').getAttribute('data-flow'), 'stopped');
    await click(tab(page, 'purifier'));
    await click(toggle(page, 'purifier'));
    await advance(page, 22);
    assert.equal(await tab(page, 'collector').getAttribute('data-flow'), 'running');
    assert.equal(await tab(page, 'purifier').getAttribute('data-flow'), 'stopped');
    await click(openCargo);
    const cargoWater = cargo.locator('[data-action="open-sale"][data-resource-id="water"]');
    await click(cargoWater);
    assert.equal(await quantity(page).evaluate((slider) => slider === document.activeElement), true);
    await page.keyboard.press('Escape');
    assert.equal(await cargo.isVisible(), true);
    await page.waitForFunction(() => document.activeElement === document.querySelector('#cargo-dialog [data-resource-id="water"]'), undefined, {timeout: 3500, polling: 50});
    await click(closeCargo);
    await click(page.locator('#quick-trade'));
    assert.equal(await quantity(page).inputValue(), '8');
    await quantity(page).fill('6');
    await page.clock.runFor(300);
    assert.equal(await quantity(page).inputValue(), '6', '100 ms updates must respect a player-edited sale quantity');
    await click(page.locator('#sale-confirm'));
    assert.equal(await funds(page), 6);
    assert.match(await page.locator('#station-status').textContent(), /6/);
    await click(page.locator('#quick-trade'));
    assert.equal(await quantity(page).inputValue(), '2');
    await click(page.locator('#sale-confirm'));
    await click(buy(page, 'purifier'));
    assert.equal(await funds(page), 0);
    await advance(page, 32);
    await trade(page, 'water');
    await click(tab(page, 'collector'));
    await click(buy(page, 'collector'));

    await click(tab(page, 'mixer'));
    await click(toggle(page, 'mixer'));
    await advance(page, 35);
    await trade(page, 'nutrient');
    await click(buy(page, 'mixer'));
    await click(tab(page, 'collector'));
    await click(buy(page, 'collector'));
    await click(tab(page, 'grower'));
    await click(toggle(page, 'grower'));
    await advance(page, 44);
    await trade(page, 'mushroom');
    await click(buy(page, 'grower'));
    await click(tab(page, 'mixer'));
    await click(buy(page, 'mixer'));
    await click(tab(page, 'processor'));
    await click(toggle(page, 'processor'));
    await advance(page, 35);
    assert.ok(await reading(page, 'dust') >= 1);
    assert.match(await page.locator('#station-status').textContent(), /第一克梦尘/);
    await click(page.locator('#feed-button'));
    let save = await snapshot(page);
    assert.equal(save.state.dustFed, 1);
    assert.equal(save.state.dustSold, 0);
    assert.equal(await page.locator('#giorgio').getAttribute('data-mood'), '0');

    await advance(page, 400);
    await trade(page, 'dust');
    await click(buy(page, 'processor'));
    await click(tab(page, 'purifier'));
    await click(buy(page, 'purifier'));
    await click(openCargo);
    assert.equal(await cargo.isVisible(), true);
    await page.locator('#auto-resource').selectOption('water');
    await page.locator('#auto-reserve').fill('5');
    await page.locator('#auto-reserve').press('Tab');
    await page.locator('#auto-enabled').check({ timeout: 3500 });
    await click(closeCargo);
    await click(page.locator('#save-button'));
    save = await snapshot(page);
    assert.ok(save.state.dustSold >= 1);
    assert.equal(save.state.dustFed, 1);
    assert.equal(save.state.auto.enabled, true);

    const returning = await browser.newContext({ reducedMotion: 'reduce', viewport: { width: 1440, height: 960 } });
    const away = await setup(returning, save.savedAt + 30_000, save);
    const settled = await snapshot(away);
    const expected = engine.restore(save.state);
    engine.tick(expected, 300);
    assert.deepEqual(settled.state, expected);
    assert.equal(await away.locator('#offline-banner').isVisible(), true);
    assert.match(await away.locator('#offline-banner').innerText(), /30|离线/);
    assert.equal(await away.locator('#motion-toggle').isChecked(), true);
    await away.reload();
    assert.deepEqual((await snapshot(away)).state, settled.state, 'Reload must not reapply the offline earnings');

    await advance(page, 2200);
    const victoryFeed = page.locator('[data-action="feed"][data-qty="all"]');
    const winBalance = await funds(page);
    await click(victoryFeed);
    const won = (await snapshot(page)).state;
    assert.equal(won.dustFed, 100);
    assert.equal(won.credits, winBalance);
    assert.equal(await page.locator('#giorgio').getAttribute('data-mood'), '3');
    assert.match(await page.locator('#goal-message').textContent(), /胜利/);
    assert.equal(await victoryFeed.isEnabled(), false);

    const celebration = await browser.newContext({ viewport: { width: 1440, height: 960 } });
    const feeding = engine.restore(save.state);
    feeding.stock.dust = 34_000_000;
    feeding.dustFed = 32;
    const finale = await setup(celebration, save.savedAt, { ...save, state: feeding });
    const balanceBefore = await funds(finale);
    await click(finale.locator('#feed-button'));
    assert.equal(await finale.locator('#giorgio').getAttribute('data-mood'), '1');
    assert.equal((await snapshot(finale)).state.dustFed, 33);
    const batch = finale.locator('[data-action="feed"][data-qty="all"]');
    await click(batch);
    assert.equal(await finale.locator('#giorgio').getAttribute('data-mood'), '2');
    assert.equal(await funds(finale), balanceBefore);

    const phoneContext = await browser.newContext({ viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1 });
    const phone = await setup(phoneContext);
    const screen = await phone.evaluate(() => ({width: document.documentElement.clientWidth, content: document.documentElement.scrollWidth}));
    assert.ok(screen.width >= 370 && screen.width <= 375);
    assert.ok(screen.content <= screen.width + 1, 'Phone layout overflows horizontally');
    const quick = phone.locator('#quick-trade');
    const bounds = await quick.boundingBox();
    assert.ok(bounds && bounds.y >= 0 && bounds.y + bounds.height <= 812, 'First-sale entry must be on the first phone screen');
    await toggle(phone, 'purifier').tap({ timeout: 3500 });
    await advance(phone, 3);
    await quick.tap({ timeout: 3500 });
    assert.ok(await phone.locator('#sale-dialog').isVisible());
    await phone.locator('#sale-confirm').tap({ timeout: 3500 });
    assert.equal(await funds(phone), 1);

    const shortContext = await browser.newContext({ viewport: { width: 320, height: 568 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1 });
    const short = await setup(shortContext);
    const inThumbReach = (control) => control.evaluate((button) => {
      const {left, top, width, height} = button.getBoundingClientRect();
      return button.contains(document.elementFromPoint(left + width / 2, top + height / 2)) && window.scrollY === 0;
    });
    assert.equal(await inThumbReach(toggle(short, 'purifier')), true, 'Startup button is covered or offscreen on a 320×568 phone');
    await toggle(short, 'purifier').tap({ timeout: 3500 });
    await advance(short, 3);
    assert.equal(await inThumbReach(short.locator('#quick-trade')), true, 'Quick sale is covered or offscreen on a 320×568 phone');
    await short.locator('#quick-trade').tap({ timeout: 3500 });
    await short.locator('#sale-confirm').tap({ timeout: 3500 });
    assert.equal(await funds(short), 1);

    const legacy = await browser.newContext({ viewport: { width: 320, height: 568 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1 });
    await legacy.addInitScript(() => {
      delete Array.prototype.at;
      delete Object.hasOwn;
      window.matchMedia = undefined;
      delete HTMLDialogElement.prototype.showModal;
      delete HTMLDialogElement.prototype.close;
    });
    const oldPhone = await setup(legacy);
    const intake = oldPhone.locator('#waste-intake');
    assert.equal(await intake.textContent(), '0.0');
    for (let n = 1; n <= 10; n += 1) {
      await oldPhone.clock.runFor(100);
      assert.equal(await intake.textContent(), (n / 10).toFixed(1));
    }
    assert.equal(await inThumbReach(tab(oldPhone, 'purifier')), true, 'Controls must not cover the machine');
    assert.equal(await inThumbReach(toggle(oldPhone, 'purifier')), true);
    await toggle(oldPhone, 'purifier').tap({ timeout: 3500 });
    await advance(oldPhone, 18);
    await oldPhone.locator('#quick-trade').tap({ timeout: 3500 });
    assert.equal(await oldPhone.locator('#sale-dialog').getAttribute('aria-modal'), 'true');
    assert.equal(await quantity(oldPhone).inputValue(), '8');
    await quantity(oldPhone).fill('4');
    await oldPhone.clock.runFor(300);
    assert.equal(await quantity(oldPhone).inputValue(), '4');
    await oldPhone.locator('#sale-confirm').tap({ timeout: 3500 });
    assert.equal(await funds(oldPhone), 4);

    assert.deepEqual(errors, []);
    assert.deepEqual(remoteReads, []);

    if (process.env.DREAM_GAME_SCREENSHOTS === '1') {
      await page.screenshot({path: path.join(__dirname, 'game-desktop.png'), fullPage: true});
      await phone.screenshot({path: path.join(__dirname, 'game-mobile.png'), fullPage: true});
    }
  } finally {
    await browser.close();
  }
});
