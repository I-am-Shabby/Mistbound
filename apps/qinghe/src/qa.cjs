const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const fs = require('node:fs/promises');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { setTimeout: delay } = require('node:timers/promises');

const workspace = path.resolve(__dirname, '..');
const requestedGamePath = process.argv.slice(2).find(argument => !argument.startsWith('--'));
const gamePath = requestedGamePath ?? path.join(workspace, 'outputs', '青河镖局.html');
const scratch = path.join(__dirname, '.qa');
const enginePath = path.join(__dirname, 'engine.js');
const gameUrl = pathToFileURL(gamePath).href;
const saveKey = 'qinghe-v1';
const chromePath = process.env.QINGHE_CHROME ??
  'C:/Program Files/Google/Chrome/Application/chrome.exe';

async function until(probe, description, timeout = 9000) {
  const deadline = Date.now() + timeout;
  let previousError;
  do {
    try {
      const value = await probe();
      if (value) return value;
    } catch (error) {
      previousError = error;
    }
    await delay(50);
  } while (Date.now() < deadline);
  throw new Error(`Timed out waiting for ${description}`, { cause: previousError });
}

class Browser {
  constructor(profile) {
    this.profile = profile;
    this.pending = new Map();
    this.errors = [];
    this.sequence = 0;
  }

  async launch() {
    this.child = spawn(chromePath, [
      '--headless=new',
      '--no-sandbox',
      '--disable-gpu',
      '--no-first-run',
      '--no-default-browser-check',
      '--disable-background-networking',
      '--remote-debugging-pipe',
      `--user-data-dir=${this.profile}`,
      'about:blank',
    ], { windowsHide: true, stdio: ['ignore', 'ignore', 'pipe', 'pipe', 'pipe'] });
    this.stderr = '';
    this.child.stderr.on('data', (chunk) => {
      this.stderr = (this.stderr + chunk.toString()).slice(-8000);
    });
    this.child.on('error', (error) => this.failPending(error));
    this.child.on('exit', () => this.failPending(new Error(`Chrome exited: ${this.stderr}`)));
    this.child.stdio[3].on('error', (error) => this.failPending(error));
    this.child.stdio[4].setEncoding('utf8');
    let buffered = '';
    this.child.stdio[4].on('data', (chunk) => {
      const frames = (buffered + chunk).split('\0');
      buffered = frames.pop();
      for (const frame of frames) this.receive(JSON.parse(frame));
    });
    const { targetInfos } = await this.call('Target.getTargets');
    const target = targetInfos.find(({ type }) => type === 'page');
    assert(target, 'Chrome should expose a page target');
    const { sessionId } = await this.call('Target.attachToTarget', { targetId: target.targetId, flatten: true });
    this.sessionId = sessionId;
    await Promise.all([this.call('Runtime.enable'), this.call('Page.enable'), this.call('Log.enable')]);
    await this.motion();
  }

  receive(message) {
    if (message.id !== undefined) {
      const call = this.pending.get(message.id);
      if (!call) return;
      clearTimeout(call.timer);
      this.pending.delete(message.id);
      if (message.error) call.reject(new Error(message.error.message));
      else call.resolve(message.result);
    } else if (message.method === 'Runtime.exceptionThrown') {
      const data = message.params.exceptionDetails;
      this.errors.push(data.exception?.description ?? data.text);
    } else if (message.method === 'Runtime.consoleAPICalled' && message.params.type === 'error') {
      this.errors.push(message.params.args.map(arg => arg.value ?? arg.description).join(' '));
    } else if (message.method === 'Log.entryAdded' && message.params.entry.level === 'error') {
      this.errors.push(message.params.entry.text);
    }
  }

  failPending(error) {
    for (const pending of this.pending.values()) {
      clearTimeout(pending.timer);
      pending.reject(error);
    }
    this.pending.clear();
  }

  call(method, params = {}, browserScope = false) {
    return new Promise((resolve, reject) => {
      const id = ++this.sequence;
      const timer = setTimeout(() => {
        this.pending.delete(id);
        reject(new Error(`Chrome did not answer ${method}`));
      }, 12000);
      this.pending.set(id, { resolve, reject, timer });
      const sessionId = browserScope ? undefined : this.sessionId;
      this.child.stdio[3].write(JSON.stringify({ id, method, params, sessionId }) + '\0');
    });
  }

  async evaluate(expression) {
    const reply = await this.call('Runtime.evaluate', {
      expression, returnByValue: true, awaitPromise: true,
    });
    if (reply.exceptionDetails) {
      throw new Error(reply.exceptionDetails.exception?.description ?? reply.exceptionDetails.text);
    }
    return reply.result.value;
  }

  async viewport(width, height, mobile = false) {
    this.mobile = mobile;
    await this.call('Emulation.setDeviceMetricsOverride', {
      width, height, mobile, deviceScaleFactor: mobile ? 2 : 1,
    });
    await this.call('Emulation.setTouchEmulationEnabled', { enabled: mobile });
  }

  async openTab() {
    const { targetId } = await this.call('Target.createTarget', { url: 'about:blank' }, true);
    this.sessionId = (await this.call('Target.attachToTarget', { targetId, flatten: true }, true)).sessionId;
    await Promise.all([this.call('Runtime.enable'), this.call('Page.enable'), this.call('Log.enable')]);
    return targetId;
  }

  async navigate(url) {
    const { errorText } = await this.call('Page.navigate', { url });
    assert(!errorText, errorText);
    await until(() => this.evaluate("document.readyState === 'complete' && location.href !== 'about:blank'"), 'page ready');
  }

  async motion(reduced = false) {
    await this.call('Emulation.setEmulatedMedia', {
      features: [{ name: 'prefers-reduced-motion', value: reduced ? 'reduce' : 'no-preference' }],
    });
  }

  async screenshot(name, settle = true) {
    if (settle) await this.evaluate("new Promise(resolve => setTimeout(resolve, 180))");
    const { data } = await this.call('Page.captureScreenshot', { format: 'png', fromSurface: true });
    await fs.writeFile(path.join(scratch, `${name}.png`), Buffer.from(data, 'base64'));
  }

  async close() {
    if (this.child?.exitCode === null) {
      await Promise.race([this.call('Browser.close', {}, true).catch(() => {}), delay(1200)]);
      if (this.child.exitCode === null) this.child.kill();
    }
    for (const pending of this.pending.values()) clearTimeout(pending.timer);
  }
}

const testId = id => `[data-testid="${id}"]`;
function find(selector, includeDisabled = true) {
  return `[...document.querySelectorAll(${JSON.stringify(selector)})].find(
    node => node.getClientRects().length && getComputedStyle(node).visibility !== 'hidden'${
      includeDisabled ? '' : " && !node.disabled && node.getAttribute('aria-disabled') !== 'true'"
    }
  )`;
}

async function shown(browser, label) {
  return until(() => browser.evaluate(`Boolean(${find(testId(label))})`), `visible ${label}`);
}

async function visible(browser, label) {
  return browser.evaluate(`Boolean(${find(testId(label))})`);
}

async function click(browser, label, selector = testId(label)) {
  const position = await until(() => browser.evaluate(`(() => {
    const node = ${find(selector, false)};
    if (!node) return null;
    node.scrollIntoView({ block: 'center', behavior: 'instant' });
    const box = node.getBoundingClientRect();
    const x = Math.round(box.left + box.width / 2);
    const y = Math.round(box.top + box.height / 2);
    const hit = document.elementFromPoint(x, y);
    return node === hit || node.contains(hit) ? { x, y } : null;
  })()`), `interactive ${label}`);
  if (browser.mobile) {
    await browser.call('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [position] });
    await browser.call('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  } else {
    await browser.call('Input.dispatchMouseEvent', { type: 'mousePressed', button: 'left', clickCount: 1, ...position });
    await browser.call('Input.dispatchMouseEvent', { type: 'mouseReleased', button: 'left', clickCount: 1, ...position });
  }
}

async function view(browser, id) {
  const selector = `[data-view="${id}"]`;
  return until(() => browser.evaluate(`Boolean(${find(selector)})`), `scene ${id}`);
}

async function go(browser, id) {
  await click(browser, `navigation ${id}`,
    `button${testId(id)}, a${testId(id)}, button[data-action="${id}"], [data-action="nav"][data-arg="${id}"]`);
  await view(browser, id);
}

async function enabled(browser, id) {
  return browser.evaluate(`(() => {
    const node = ${find(testId(id))};
    return Boolean(node && !node.disabled && node.getAttribute('aria-disabled') !== 'true');
  })()`);
}

async function readState(browser) {
  const state = await browser.evaluate(`JSON.parse(localStorage.getItem(${JSON.stringify(saveKey)}))`);
  assert(state?.profile, 'Game stores a profile on disk');
  return state;
}

async function renderedNumber(browser, id) {
  const text = await browser.evaluate(`${find(testId(id))}?.textContent`);
  return Number(text?.match(/\d[\d,]*/)?.[0].replaceAll(',', ''));
}

function resources({ profile }) {
  return { gold: profile.gold, tickets: profile.tickets };
}

async function viewportCheck(browser) {
  const width = await browser.evaluate(`({
    page: document.documentElement.scrollWidth,
    viewport: document.documentElement.clientWidth,
    overflow: [...document.querySelectorAll('button')].filter(
      node => node.getClientRects().length && node.getBoundingClientRect().right > innerWidth + 2
    ).map(node => node.textContent.trim()),
  })`);
  assert(width.page <= width.viewport + 2, `No horizontal overflow: ${JSON.stringify(width)}`);
  assert.deepEqual(width.overflow, [], 'Visible controls remain within the viewport');
}

async function frameCheck(browser, selector) {
  const boxed = await browser.evaluate(`[...document.querySelectorAll(${JSON.stringify(selector)})].filter(node => {
    const style = getComputedStyle(node);
    return ['Top', 'Right', 'Bottom', 'Left'].every(side => parseFloat(style['border' + side + 'Width']) > 0) &&
      ['TopLeft', 'TopRight', 'BottomRight', 'BottomLeft'].every(corner => parseFloat(style['border' + corner + 'Radius']) < 7);
  }).map(node => node.className)`);
  assert.deepEqual(boxed, [], 'Decorative containers use open edges or rounded accents');
}

async function smoke(browser) {
  await browser.viewport(1440, 1000);
  await browser.navigate(gameUrl);
  await shown(browser, 'opening');
  await shown(browser, 'skip-opening');
  assert(await browser.evaluate('document.getElementById("app").inert'), 'The opening keeps title controls behind it inactive');
  await viewportCheck(browser);
  await browser.screenshot('desktop-opening');
  const skippedAt = performance.now();
  await click(browser, 'skip-opening');
  await until(async () => !await visible(browser, 'opening'), 'opening closes after Skip', 1500);
  assert(performance.now() - skippedAt < 1500, 'Skip returns to the interactive title promptly');
  await shown(browser, 'main-menu');
  assert(!await browser.evaluate('document.getElementById("app").inert'), 'Skip restores title controls');
  assert.equal(await browser.evaluate("sessionStorage.getItem('qinghe-opening-seen')"), '1', 'Skipping marks the opening as seen in this tab');
  assert.equal(await browser.evaluate(`localStorage.getItem(${JSON.stringify(saveKey)})`), null, 'The opening and title do not create a save');
  assert(!await enabled(browser, 'load-game'), 'Load is disabled before a save exists');
  await viewportCheck(browser);
  await browser.screenshot('desktop-title');
  await reload(browser);
  await shown(browser, 'main-menu');
  assert(!await visible(browser, 'opening'), 'A refresh in the same tab does not replay the opening');
  await click(browser, 'new-game');
  await shown(browser, 'home');
  assert(!await visible(browser, 'confirm-new-game'), 'An empty save slot can start without an overwrite confirmation');
  assert(await browser.evaluate("typeof globalThis.QH === 'object'"), 'Gameplay engine loaded');
  await viewportCheck(browser);
  await frameCheck(browser, '.team-tile, .power-tag');
  assert.deepEqual(await browser.evaluate(`[...document.querySelectorAll('img')].filter(image =>
    image.complete && image.naturalWidth === 0
  ).map(image => image.className)`), [], 'Embedded opening art loads offline');
  await browser.screenshot('desktop-home');
  assert.deepEqual(browser.errors, [], 'No browser errors on first screen');
}

async function reload(browser) {
  const before = await browser.evaluate('performance.timeOrigin');
  await browser.call('Page.reload');
  await until(() => browser.evaluate(
    `performance.timeOrigin !== ${before} && document.readyState === 'complete' && typeof globalThis.QH === 'object'`
  ), 'reloaded game');
}

async function load(browser, destination) {
  await shown(browser, 'main-menu');
  await click(browser, 'load-game');
  await view(browser, destination);
}

async function reloadSaved(browser, destination) {
  await reload(browser);
  assert(!await visible(browser, 'opening'), 'Opening stays seen across refreshes in one tab');
  await load(browser, destination);
}

async function openingAuto(browser) {
  const desktop = browser.sessionId;
  const targetId = await browser.openTab();
  try {
    await browser.viewport(393, 852, true);
    await browser.motion();
    await browser.call('Page.bringToFront');
    await browser.call('Page.addScriptToEvaluateOnNewDocument', { source: `
      let started;
      let firstCanvas;
      globalThis.qaOpening = { beats: [], elapsed: null, hasCanvas: false, swappedCanvas: false };
      function sample(now) {
        const opening = document.querySelector('[data-testid="opening"]');
        if (opening) {
          started ??= now;
          const film = opening.querySelector('.opening-film');
          const canvases = film?.matches('canvas') ? [film] : [...(film?.querySelectorAll('canvas') ?? [])];
          if (canvases.length) {
            const [canvas] = canvases;
            firstCanvas ??= canvas;
            qaOpening.hasCanvas ||= canvas.width > 0 && canvas.height > 0;
            qaOpening.swappedCanvas ||= canvases.length !== 1 || canvas !== firstCanvas;
            const beat = film.dataset.beat;
            if (beat && qaOpening.beats.at(-1) !== beat) qaOpening.beats.push(beat);
          }
        } else if (started !== undefined) {
          qaOpening.elapsed = now - started;
          return;
        }
        requestAnimationFrame(sample);
      }
      requestAnimationFrame(sample);
    ` });
    await browser.navigate(gameUrl);
    await shown(browser, 'opening');
    await viewportCheck(browser);
    await until(() => browser.evaluate("qaOpening.beats.includes('blockade')"), 'the river blockade opens the film');
    await delay(450);
    await browser.screenshot('mobile-opening');
    await until(() => browser.evaluate("qaOpening.beats.includes('departure')"), 'the escorts depart in the opening');
    await delay(1250);
    await browser.screenshot('mobile-opening-escorts', false);
    await until(() => browser.evaluate("qaOpening.beats.includes('title')"), 'the opening reveals the title');
    await delay(700);
    await browser.screenshot('mobile-opening-title-shot', false);
    const report = await until(() => browser.evaluate('qaOpening.elapsed === null ? null : qaOpening'), 'automatic opening completion', 11000);
    assert(report.elapsed > 0 && report.elapsed <= 10000, `The opening ends within ten seconds (${Math.round(report.elapsed)}ms)`);
    assert(report.hasCanvas && !report.swappedCanvas, 'The whole opening plays on one continuous canvas');
    assert.deepEqual(report.beats, ['blockade', 'departure', 'title'], 'The story beats play in order');
    await shown(browser, 'main-menu');
    await viewportCheck(browser);
    await browser.screenshot('mobile-title');
    console.log(`Opening completed on its own in ${Math.round(report.elapsed)}ms.`);
  } finally {
    await browser.call('Target.closeTarget', { targetId }, true);
    browser.sessionId = desktop;
    browser.mobile = false;
  }
}

async function dragPreviewPosition(browser, fraction) {
  const points = await browser.evaluate(`(() => {
    const slider = document.getElementById('preview-position');
    const box = slider.getBoundingClientRect();
    const y = Math.round(box.top + box.height / 2);
    const xAt = ratio => Math.round(box.left + 8 + (box.width - 16) * ratio);
    return { from: { x: xAt(Number(slider.value) / Number(slider.max)), y },
      to: { x: ${fraction} === 1 ? Math.min(innerWidth - 1, Math.ceil(box.right + 8)) : xAt(${fraction}), y } };
  })()`);
  await browser.call('Input.dispatchMouseEvent', { type: 'mousePressed', button: 'left', clickCount: 1, ...points.from });
  await browser.call('Input.dispatchMouseEvent', { type: 'mouseMoved', button: 'left', buttons: 1, ...points.to });
  await browser.call('Input.dispatchMouseEvent', { type: 'mouseReleased', button: 'left', clickCount: 1, ...points.to });
}

async function openingPreview(browser) {
  const previewPath = path.join(path.dirname(gamePath), '青河镖局-开场预览.html');
  try {
    assert((await fs.stat(previewPath)).isFile(), 'The opening preview is a standalone file');
  } catch (error) {
    if (error.code === 'ENOENT' && requestedGamePath) return;
    throw error;
  }

  const desktop = browser.sessionId;
  const errorCount = browser.errors.length;
  const targetId = await browser.openTab();
  const position = 'Number(document.getElementById("preview-position").value)';
  try {
    await browser.viewport(1440, 1000);
    await browser.motion();
    await browser.call('Page.bringToFront');
    await browser.navigate(pathToFileURL(previewPath).href);
    const duration = await until(() => browser.evaluate(`(() => {
      const slider = document.getElementById('preview-position');
      return slider && !slider.disabled && Number(slider.max);
    })()`), 'preview finishes loading');
    assert(duration >= 6500 && duration <= 10000, 'The preview exposes the full opening runtime');
    await viewportCheck(browser);
    await until(() => browser.evaluate(`${position} > 120`), 'preview begins to play');
    await click(browser, 'pause preview', '#preview-toggle');
    const paused = await browser.evaluate(position);
    await delay(200);
    assert.equal(await browser.evaluate(position), paused, 'Pausing stops the preview playhead');
    assert.equal(await browser.evaluate('document.getElementById("preview-toggle").textContent'), '播放');

    await dragPreviewPosition(browser, 0.52);
    const scrubbed = await browser.evaluate(position);
    assert(scrubbed > duration * 0.45 && scrubbed < duration * 0.59, 'Dragging the slider seeks to the middle of the film');
    assert.equal(await browser.evaluate("document.querySelector('#preview-stage .opening-film').dataset.beat"), 'departure',
      'Seeking updates the rendered story immediately');
    await browser.screenshot('desktop-opening-preview');

    await dragPreviewPosition(browser, 1);
    assert.equal(await browser.evaluate(position), duration, 'Dragging to the right edge reaches the end');
    assert.equal(await browser.evaluate('document.getElementById("preview-toggle").textContent'), '重播');
    await click(browser, 'replay preview', '#preview-toggle');
    await until(() => browser.evaluate(`${position} > 20 && ${position} < 900`), 'the preview begins again from the start');
    assert.equal(await browser.evaluate("document.querySelector('#preview-stage .opening-film').dataset.beat"), 'blockade');
    assert.deepEqual(browser.errors.slice(errorCount), [], 'The standalone preview runs without script or console errors');
  } finally {
    await browser.call('Target.closeTarget', { targetId }, true);
    browser.sessionId = desktop;
    browser.mobile = false;
  }
}

async function watchBattle(browser) {
  await browser.evaluate(`(() => {
    const arena = document.querySelector('.arena');
    const log = document.querySelector('[data-battle-log]');
    const sample = { logTimes: [], windups: 0, impacts: 0, ultimateEffect: false, hudOverlap: false };
    globalThis.qaBattleSample = sample;
    const logWatcher = new MutationObserver(() => {
      if (log.children.length > sample.logTimes.length) sample.logTimes.push(performance.now());
    });
    logWatcher.observe(log, { childList: true });
    const skillWatcher = new MutationObserver(() => {
      if (!arena.classList.contains('is-ultimate')) return;
      if (arena.classList.contains('ultimate-windup')) sample.windups++;
      if (arena.classList.contains('ultimate-impact')) sample.impacts++;
      const banner = arena.querySelector('.ultimate-ribbon').getBoundingClientRect();
      sample.hudOverlap ||= [...arena.querySelectorAll('.fighter-info')].some(node => {
        const info = node.getBoundingClientRect();
        return banner.left < info.right && banner.right > info.left &&
          banner.top < info.bottom && banner.bottom > info.top;
      });
      sample.ultimateEffect ||= arena.getAnimations({ subtree: true }).some(animation =>
        animation.playState === 'running' && animation.effect.getComputedTiming().duration > 40);
    });
    skillWatcher.observe(arena, { attributes: true, attributeFilter: ['class'] });
  })()`);
}

async function samplePlayback(browser) {
  const times = await until(() => browser.evaluate(`(() => {
    const times = globalThis.qaBattleSample?.logTimes;
    return times?.length >= 7 ? times.slice(0, 7) : null;
  })()`), 'seven visible combat events');
  return times.at(-1) - times[0];
}

async function checkOpeningPlayback(browser) {
  const speedControl = testId('battle-speed');
  const defaultSpeed = `${speedControl}[data-playback-rate="2"]`;
  const fastSpeed = `${speedControl}[data-playback-rate="4"]`;
  assert(await browser.evaluate(`Boolean(${find(defaultSpeed)})`), 'Playback starts at original 2× speed');
  await viewportCheck(browser);
  await frameCheck(browser, '.fighter-info, .round-stamp');
  await checkBattleControlContrast(browser);
  await watchBattle(browser);
  const savedFight = (await readState(browser)).run.result;
  if (browser.mobile) {
    await click(browser, 'battle-speed', defaultSpeed);
    assert(await browser.evaluate(`Boolean(${find(fastSpeed)})`), 'Touch switches the battle rate to 4×');
    await checkBattleControlContrast(browser);
    await waitForUltimate(browser, 'mobile-ultimate');
    return;
  }
  const normalDuration = await samplePlayback(browser);
  await click(browser, 'pause-battle');
  const pauseState = await browser.evaluate(`({
    pressed: ${find(testId('pause-battle'))}.getAttribute('aria-pressed'),
    moves: document.querySelector('[data-battle-log]').children.length,
    round: document.querySelector('[data-round]').textContent,
  })`);
  assert.equal(pauseState.pressed, 'true', 'Pause indicates the pressed state');
  await delay(550);
  assert.deepEqual(await browser.evaluate(`({
    pressed: ${find(testId('pause-battle'))}.getAttribute('aria-pressed'),
    moves: document.querySelector('[data-battle-log]').children.length,
    round: document.querySelector('[data-round]').textContent,
  })`), pauseState, 'Pause freezes automatic battle movement');
  await click(browser, 'pause-battle');
  await until(() => browser.evaluate(`document.querySelector('[data-battle-log]')?.children.length > ${pauseState.moves}`),
    'autoplay resumes after pause');
  await browser.screenshot('desktop-battle');
  await waitForUltimate(browser, 'desktop-ultimate');
  await shown(browser, savedFight.won ? 'boon' : 'battle-end');
  assert.deepEqual(await displayedHealth(browser), savedFight.final.map(unit => unit.hp),
    'Playing a battle to completion shows the computed outcome');
  await reloadSaved(browser, 'battle');
  await click(browser, 'battle-speed', defaultSpeed);
  assert(await browser.evaluate(`Boolean(${find(fastSpeed)})`), 'Speed toggle doubles the default 2× playback rate');
  await watchBattle(browser);
  const fastDuration = await samplePlayback(browser);
  assert(fastDuration < normalDuration * 0.82 && fastDuration > normalDuration * 0.28,
    `Fast playback roughly halves the same interval (${normalDuration.toFixed(0)}ms to ${fastDuration.toFixed(0)}ms)`);
  console.log(`Same six combat log intervals: ${normalDuration.toFixed(0)}ms at default speed, ${fastDuration.toFixed(0)}ms at 2× fast-forward.`);
  assert.deepEqual((await readState(browser)).run.result, savedFight, 'Changing speed preserves the replayed result');
  await click(browser, 'battle-speed', fastSpeed);
  assert(await browser.evaluate(`Boolean(${find(defaultSpeed)})`), 'Speed control returns to the original 2× default');
  await browser.motion(true);
  assert(await browser.evaluate('matchMedia("(prefers-reduced-motion: reduce)").matches'), 'Reduced motion is available');
  await reloadSaved(browser, 'battle');
  await watchBattle(browser);
  const firstUltimate = savedFight.events.find(event => event.ultimate);
  assert(firstUltimate, 'The opening encounter fixture has an ultimate');
  await until(() => browser.evaluate(`[...document.querySelector('[data-battle-log]').children].some(
    row => row.textContent === ${JSON.stringify(firstUltimate.text)}
  )`), 'ultimate resolves with reduced motion');
  assert.deepEqual(await browser.evaluate('(({windups, impacts}) => ({windups, impacts}))(globalThis.qaBattleSample)'),
    { windups: 0, impacts: 0 }, 'Reduced motion skips the ultimate windup and impact effects');
}

async function checkBattleControlContrast(browser) {
  const controls = await browser.evaluate(`(() => {
    const panel = document.querySelector('.battle-controls');
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 1;
    const brush = canvas.getContext('2d', { willReadFrequently: true });
    const paint = color => { brush.fillStyle = color; brush.fillRect(0, 0, 1, 1); };
    function luminance() {
      const channels = [...brush.getImageData(0, 0, 1, 1).data].slice(0, 3).map(value => value / 255);
      const [red, green, blue] = channels.map(value => value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4);
      return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
    }
    return [...panel.querySelectorAll('button:not(:disabled)')].map(node => {
      const style = getComputedStyle(node);
      paint('#233a31');
      paint(getComputedStyle(panel).backgroundColor);
      paint(style.backgroundColor);
      const background = luminance();
      paint(style.color);
      const foreground = luminance();
      return { label: node.textContent.trim(), contrast: (Math.max(background, foreground) + 0.05) / (Math.min(background, foreground) + 0.05) };
    });
  })()`);
  assert.equal(controls.length, 3, 'All three battle playback controls are active');
  for (const { label, contrast } of controls) {
    assert(contrast >= 4.5, `Battle control ${label} remains readable (contrast ${contrast.toFixed(1)})`);
  }
}

async function waitForUltimate(browser, snapshot) {
  await until(() => browser.evaluate('globalThis.qaBattleSample.windups > 0'), 'ultimate windup');
  await until(() => browser.evaluate('globalThis.qaBattleSample.impacts > 0'), 'ultimate impact');
  assert(await browser.evaluate('globalThis.qaBattleSample.ultimateEffect'), 'An ultimate visibly animates while motion is allowed');
  assert(!await browser.evaluate('globalThis.qaBattleSample.hudOverlap'), 'The ultimate banner stays clear of all health bars');
  await browser.screenshot(snapshot, false);
}

async function displayedHealth(browser) {
  return browser.evaluate(`[...document.querySelectorAll('[data-fighter]')].map(
    node => Number(node.querySelector('[data-fighter-hp]').textContent.split(' / ')[0])
  )`);
}

async function getResult(browser, runNumber = 1) {
  await click(browser, 'start run', `${testId('start-run')}, button[data-action="start"]`);
  await view(browser, 'route');
  const state = await readState(browser);
  assert(state.run, 'Starting a run is persisted');
  assert.equal(state.run.index, 0, 'A trip starts at the first waypoint');
  assert.deepEqual(state.run.buffs, [], 'Prior trip buffs do not carry over');
  assert.equal(new Set(state.run.route).size, 5, 'Trip contains four distinct waypoints, plus the boss');
  assert.equal(state.run.route.at(-1), 'boss', 'The boss is the final waypoint');
  await viewportCheck(browser);
  await frameCheck(browser, '.route-track, .trail-buffs');
  if (runNumber === 1) {
    await browser.screenshot(browser.mobile ? 'mobile-route' : 'desktop-route');
    if (!browser.mobile) {
      await reloadSaved(browser, 'route');
      assert.deepEqual((await readState(browser)).run, state.run, 'Reload preserves the trip and randomized route');
    }
  }
  const battles = [];
  const boons = [];
  for (let waypoint = 0; waypoint < state.run.route.length; waypoint++) {
    await click(browser, 'next-battle');
    await view(browser, 'battle');
    if (waypoint === 0 && runNumber === 1) {
      await checkOpeningPlayback(browser);
      if (browser.mobile) await browser.screenshot('mobile-battle');
    }
    const beforePlayback = await readState(browser);
    const savedFight = beforePlayback.run.result;
    const skip = await enabled(browser, 'skip-battle');
    const playbackFinishedAt = Date.now();
    if (skip) await click(browser, 'skip-battle');
    const outcome = await until(() => browser.evaluate(`(() => {
      const nextScene = ['boon', 'battle-end', 'victory-film'].find(id => [...document.querySelectorAll('[data-testid="' + id + '"]')]
        .some(node => node.getClientRects().length));
      return nextScene ?? null;
    })()`), 'waypoint outcome', 16000);
    const resolved = (await readState(browser)).run.result;
    assert.deepEqual(resolved, savedFight, 'Skip and visual playback preserve combat outcome');
    assert(['victory', 'defeat'].includes(resolved.reason), 'A new battle ends with a knockout');
    battles.push(resolved);
    if (outcome === 'victory-film') {
      const after = await checkVictory(browser, beforePlayback, playbackFinishedAt);
      return { route: state.run.route, traveled: waypoint + 1, state: after, battles, boons };
    }
    assert.deepEqual(await displayedHealth(browser), resolved.final.map(unit => unit.hp),
      'Battle UI shows all four resolved health totals');
    if (outcome === 'battle-end') {
      const before = await readState(browser);
      if (runNumber === 1 && !browser.mobile) {
        const resolved = before.run.result;
        await click(browser, 'return-menu');
        await shown(browser, 'main-menu');
        assert.deepEqual(await readState(browser), before, 'Returning to title preserves the resolved active encounter');
        await reloadSaved(browser, 'battle');
        assert.deepEqual((await readState(browser)).run.result, resolved, 'Refresh cannot reroll an active battle');
        if (await enabled(browser, 'skip-battle')) await click(browser, 'skip-battle');
        await shown(browser, 'battle-end');
      }
      await click(browser, 'claim');
      await view(browser, 'result');
      await frameCheck(browser, testId('settlement-rewards'));
      const after = await readState(browser);
      const { reward } = after.run;
      assert.deepEqual(resources(after), {
        gold: before.profile.gold + reward.gold,
        tickets: before.profile.tickets + reward.tickets,
      }, 'Claim credits the reward exactly once');
      assert.equal(after.profile.completed, before.profile.completed + 1, 'Trip counts once');
      assert.equal(await renderedNumber(browser, 'gold-count'), after.profile.gold, 'HUD updates gold');
      assert.equal(await renderedNumber(browser, 'ticket-count'), after.profile.tickets, 'HUD updates tickets');
      if (runNumber === 1) {
        if (!browser.mobile) {
          await reloadSaved(browser, 'result');
          assert.deepEqual(await readState(browser), after, 'Reload keeps settlement unchanged');
          assert(!await visible(browser, 'claim'), 'Finished settlement has no claim action');
        }
        await browser.screenshot(browser.mobile ? 'mobile-settlement' : 'desktop-defeat');
      }
      return { route: state.run.route, traveled: waypoint + 1, state: after, battles, boons };
    }
    if (waypoint === 0 && runNumber === 1) {
      await browser.screenshot(browser.mobile ? 'mobile-boon' : 'desktop-boon');
    }
    const chosen = await selectBoon(browser, boons);
    await view(browser, 'route');
    assert.equal((await readState(browser)).run.buffs.at(-1), chosen, 'Selected boon applies to this trip');
  }
  assert.fail('A trip settles no later than its fifth battle');
}

async function checkVictory(browser, before, startedAt) {
  const won = await readState(browser);
  const { run } = won;
  const { result, runNumber } = run;
  assert.equal(won.screen, 'victory');
  assert.deepEqual(resources(won), resources(before), 'Victory leaves both balances unchanged');
  assert.deepEqual(run.reward, { gold: 0, tickets: 0, won: true, cleared: 5, runNumber });
  assert.equal(won.profile.completed, before.profile.completed + 1);
  assert.deepEqual(won.profile.clearTrips, [...before.profile.clearTrips, runNumber]);
  assert.equal(await browser.evaluate('document.querySelector("h1").textContent'), '恭喜通关');
  assert(!await visible(browser, 'view-record'), 'Victory plays before the summary button appears');
  await shown(browser, 'view-record');
  const elapsed = Date.now() - startedAt;
  assert(elapsed >= 4800 && elapsed <= 8500, `Victory plays for about five seconds (${elapsed}ms)`);
  await viewportCheck(browser);
  await browser.screenshot('desktop-victory-film');
  await browser.motion(true);
  await reloadSaved(browser, 'victory');
  await shown(browser, 'view-record');
  assert.deepEqual(await readState(browser), won, 'Reloading the film preserves the completed trip exactly once');

  await click(browser, 'view-record');
  await view(browser, 'result');
  await frameCheck(browser, testId('settlement-record'));
  assert(!await visible(browser, 'settlement-rewards'), 'Victory displays no currency rewards');
  assert.equal(await browser.evaluate('document.querySelectorAll("button[data-action]").length'), 1);
  const allies = result.final.filter(unit => unit.side === 'ally');
  assert.equal(await renderedNumber(browser, 'victory-rounds'), result.rounds);
  assert.equal(await browser.evaluate(`${find(testId('victory-standing'))}.textContent`),
    `${allies.filter(unit => unit.hp > 0).length} / ${allies.length}`);
  const engine = require(enginePath);
  const places = await browser.evaluate("[...document.querySelectorAll('.victory-route li span:first-of-type')].map(node => node.textContent)");
  assert.deepEqual(places, run.route.map(id => engine.sites[id].name));
  await browser.screenshot('desktop-victory');
  await browser.motion();
  return readState(browser);
}

async function selectBoon(browser, boons) {
  await frameCheck(browser, '.boon-panel');
  const offered = await browser.evaluate(`[...document.querySelectorAll('.boon-button')].map(card => ({
    id: card.dataset.value, testId: card.dataset.testid,
    gilded: card.dataset.rarity === 'gold' && card.classList.contains('is-gold'),
  }))`);
  const { buffs } = require(enginePath);
  for (const card of offered) {
    assert.equal(card.gilded, ['gold', 'rare'].includes(buffs[card.id].rarity), 'Gold frame is specific to legendary boons');
  }
  const chosen = offered.find(card => card.gilded) ?? offered[0];
  if (chosen.gilded && !boons.some(card => card.gilded) && !browser.mobile) {
    await browser.motion();
    await goldEffect(browser, testId(chosen.testId));
    await browser.screenshot('desktop-gold-boon');
    const before = await readState(browser);
    await reloadSaved(browser, 'battle');
    await click(browser, 'skip-battle');
    await shown(browser, 'boon');
    assert.deepEqual(await readState(browser), before, 'Refresh preserves the offered gold boon and its pity state');
  }
  boons.push(chosen);
  await click(browser, chosen.testId);
  return chosen.id;
}

async function goldEffect(browser, selector) {
  const animated = await browser.evaluate(`(() => {
    const card = ${find(selector)};
    const sparks = card?.querySelectorAll('.gold-marks i') ?? [];
    const layers = [...sparks].map(node => getComputedStyle(node));
    layers.push(getComputedStyle(card, '::before'), getComputedStyle(card, '::after'));
    return sparks.length > 0 && layers.some(layer =>
      layer.animationName !== 'none' && parseFloat(layer.animationDuration) > 0.08);
  })()`);
  assert(animated, 'The gold reward has moving highlights under normal-motion settings');
}

async function draw(browser, count, expectGuarantee, goldSnapshot) {
  const engine = require(enginePath);
  await go(browser, 'recruit');
  await frameCheck(browser, '.recruit-bottom');
  const before = await readState(browser);
  const id = count === 10 ? 'draw-ten' : 'draw-one';
  assert(await enabled(browser, id), `Enough tickets to draw ${count}`);
  await click(browser, id);
  await shown(browser, 'draw-results');
  const after = await readState(browser);
  assert.equal(after.profile.pulls - before.profile.pulls, count, 'Draw records all pulls');
  assert.equal(before.profile.tickets - after.profile.tickets, count, 'Draw consumes one ticket per pull');
  const cards = await browser.evaluate(`[...document.querySelectorAll('dialog .draw-card')].map(card => ({
    gilded: card.dataset.rarity === 'rare' && card.classList.contains('is-gold'),
    guaranteed: card.textContent.includes('十抽保底'),
    name: card.querySelector('strong').textContent,
  }))`);
  const expectation = engine.draw(structuredClone(before.profile), count);
  assert.deepEqual(cards, expectation.map(pull => ({
    gilded: pull.rarity === 'rare',
    guaranteed: pull.guaranteed,
    name: (pull.kind === 'hero' ? engine.heroes : engine.gear)[pull.id].name,
  })), 'Every draw displays the expected reward and rare-card treatment');
  if (expectGuarantee) {
    assert.deepEqual(cards.filter(card => card.guaranteed).map(card => card.gilded), [true],
      'Every tenth pull is explicitly marked as a guaranteed rare item');
    const tenthIndex = 9 - (before.profile.pulls % 10);
    assert(cards[tenthIndex].guaranteed, 'The guaranteed prize occupies the correct cumulative slot');
    await goldEffect(browser, 'dialog .draw-card.is-gold');
    await browser.screenshot('desktop-pity');
  }
  if (goldSnapshot) {
    await goldEffect(browser, 'dialog .draw-card.is-gold');
    await browser.screenshot(goldSnapshot);
  }
  if (count === 1 && !browser.mobile) {
    await browser.call('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
    await browser.call('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
  } else {
    await click(browser, 'close-draw');
  }
  await until(async () => !await visible(browser, 'draw-results'), 'draw dialog closes');
  assert.deepEqual(await readState(browser), after, 'Closing the reveal preserves the result without drawing again');
  return expectation;
}

async function train(browser, requireUpgrade = false) {
  const engine = require(enginePath);
  await go(browser, 'roster');
  const before = await readState(browser);
  const oldPower = engine.power(before.profile);
  const score = hero => (hero.rarity === 'rare' ? 160 : hero.rarity === 'uncommon' ? 80 : 0) +
    (hero.atk * 4) + hero.hp * 0.08;
  for (const role of engine.roles) {
    await click(browser, `role-${role}`);
    let { profile } = await readState(browser);
    const current = engine.heroes[profile.party[role]];
    const selected = profile.ownedHeroes.map(id => engine.heroes[id])
      .filter(hero => hero.role === role).sort((left, right) => score(right) - score(left))[0];
    if (selected.id !== current.id) {
      await click(browser, `select ${selected.id}`, `button[data-action="select-hero"][data-value="${selected.id}"]`);
      const next = await readState(browser);
      assert.equal(next.profile.party[role], selected.id, 'Recruit joins their own role slot');
      assert.equal(next.profile.heroLevels[role], profile.heroLevels[role], 'Same-role recruit inherits training');
      profile = next.profile;
    }
    if (await enabled(browser, `upgrade-${role}`)) {
      await click(browser, `upgrade-${role}`);
      const next = await readState(browser);
      assert.equal(next.profile.heroLevels[role], profile.heroLevels[role] + 1, 'Role training applies to the selected role');
      assert.equal(next.profile.gold, profile.gold - engine.heroCost(profile, role), 'Role training charges the displayed cost');
      assert(engine.stats(next.profile, role).atk > engine.stats(profile, role).atk, 'Training raises attack');
      assert(engine.stats(next.profile, role).maxHp > engine.stats(profile, role).maxHp, 'Training raises health');
    }
  }
  if (requireUpgrade) {
    await frameCheck(browser, '.character-panel, .side-panel');
    await browser.screenshot('desktop-roster');
  }
  await go(browser, 'armory');
  for (const slot of ['weapon', 'armor']) {
    await click(browser, `gear-${slot}`);
    let { profile } = await readState(browser);
    const property = slot === 'weapon' ? 'atk' : 'hp';
    const order = [...engine.roles];
    const best = Object.keys(profile.gearLevels).filter(id => engine.gear[id].slot === slot)
      .sort((left, right) => engine.gearStats(profile, right)[property] - engine.gearStats(profile, left)[property])
      .slice(0, order.length);
    for (let index = 0; index < order.length; index++) {
      const role = order[index];
      const id = best[index];
      await click(browser, `role-${role}`);
      if (profile.equipped[role][slot] !== id) {
        await click(browser, `equip ${id}`, `button[data-action="equip-gear"][data-value="${id}"]`);
        profile = (await readState(browser)).profile;
        assert.equal(profile.equipped[role][slot], id, 'Equipping updates the correct role and gear slot');
        assert.equal(new Set(engine.roles.map(role => profile.equipped[role][slot])).size, 3,
          'A piece of equipment is never assigned to multiple roles');
      }
      const cost = engine.gearCost(profile, id);
      if (cost !== null && profile.gold >= cost && (slot === 'weapon' || index === 0)) {
        await click(browser, `upgrade ${id}`, `button[data-action="upgrade-gear"][data-value="${id}"]`);
        const next = (await readState(browser)).profile;
        assert.equal(next.gearLevels[id], profile.gearLevels[id] + 1, 'Gear upgrades change the item level');
        assert.equal(next.gold, profile.gold - cost, 'Gear upgrades charge the visible cost');
        assert(engine.gearStats(next, id)[property] > engine.gearStats(profile, id)[property],
          `Upgrading ${slot} increases ${property}`);
        profile = next;
      }
    }
  }
  if (requireUpgrade) {
    await checkEquipment(browser);
    await browser.screenshot('desktop-armory');
    assert(engine.power((await readState(browser)).profile) > oldPower, 'Upgrading increases party power');
  }
  await go(browser, 'home');
}

async function checkEquipment(browser) {
  const engine = require(enginePath);
  const { profile } = await readState(browser);
  await click(browser, 'gear-armor');
  await viewportCheck(browser);
  await frameCheck(browser, '.inventory-card');
  const items = await browser.evaluate(`[...document.querySelectorAll('.inventory-card')].map(item => {
    const owner = item.querySelector('.equipment-owner');
    const stat = item.querySelector('.equipment-stat');
    const copy = item.querySelector('.item-description');
    function textSize(node) {
      return node ? Math.max(...[node, ...node.querySelectorAll('b,strong')].map(part => parseFloat(getComputedStyle(part).fontSize))) : 0;
    }
    return {
      id: item.querySelector('[data-action="equip-gear"]').dataset.value,
      owner: owner?.textContent.trim() ?? '',
      stat: stat?.textContent.trim() ?? '',
      ownerSize: textSize(owner), statSize: textSize(stat), copySize: textSize(copy),
    };
  })`);
  assert(items.length >= engine.roles.length, 'The armor tab presents its starter set');
  for (const item of items) {
    const wearer = engine.roles.find(role => profile.equipped[role].armor === item.id);
    if (wearer) {
      assert(item.owner.includes(engine.heroes[profile.party[wearer]].name), `Armor ${item.id} identifies its actual wearer`);
      assert(item.ownerSize >= 15 && item.ownerSize > item.copySize, `Armor ${item.id} highlights its wearer`);
    } else assert.equal(item.owner, '未装备', `Armor ${item.id} shows when no one is wearing it`);
    const { hp, level } = engine.gearStats(profile, item.id);
    const currentHealth = new RegExp(`\\+\\s*${hp}\\b`);
    assert(item.stat.includes('生命') && currentHealth.test(item.stat), `Armor ${item.id} shows its current health bonus`);
    assert(item.statSize >= 18 && item.statSize > item.copySize, `Armor ${item.id} highlights its health bonus`);
    if (engine.gearCost(profile, item.id) !== null) {
      const next = engine.gearStats({ gearLevels: { [item.id]: level + 1 } }, item.id).hp;
      assert(new RegExp(`\\+\\s*${next}\\b`).test(item.stat), `Armor ${item.id} previews its next health bonus`);
    }
  }
}

async function campaign(browser) {
  const engine = require(enginePath);
  await browser.call('Page.addScriptToEvaluateOnNewDocument', {
    source: `Date.now = () => 833120;`,
  });
  await browser.evaluate(`localStorage.removeItem(${JSON.stringify(saveKey)})`);
  await reload(browser);
  await shown(browser, 'main-menu');
  await click(browser, 'new-game');
  await view(browser, 'home');
  const reports = [];
  const battles = [];
  const boons = [];
  let priorRoute;
  let drawnTen = false;
  for (let runNumber = 1; runNumber <= 6; runNumber++) {
    const result = await getResult(browser, runNumber);
    const { reward } = result.state.run;
    battles.push(...result.battles);
    boons.push(...result.boons);
    const last = result.battles.at(-1);
    if (!reward.won) assert(reward.gold > 0 && reward.tickets >= 10 && reward.tickets <= 18,
      'A defeat awards gold and 10 to 18 recruit tickets');
    if (priorRoute) assert.notDeepEqual(result.route, priorRoute, 'Two consecutive trips sample fresh route orders in this fixture');
    else {
      assert.equal(last.site, engine.boss, 'The first trip fixture reaches the boss');
      assert.equal(last.reason, 'defeat', 'The starter party loses by knockout');
      assert(last.final.filter(unit => unit.side === 'ally').every(unit => unit.hp === 0), 'Boss knocks out all three starters');
      assert(last.final.find(unit => unit.side === 'enemy').hp > 0, 'Boss is still standing at the end of the first trip');
      assert.equal(reward.tickets, 18, 'A loss at the boss earns 18 tickets and funds the first ten-draw batch');
    }
    priorRoute = result.route;
    reports.push({
      run: runNumber,
      won: reward.won,
      gold: reward.gold,
      tickets: reward.tickets,
      power: engine.power(result.state.run.loadout),
      lastRounds: last.rounds,
    });
    if (runNumber === 1) await draw(browser, 1, false);
    if (reward.won || runNumber === 6) break;
    while ((await readState(browser)).profile.tickets >= 10) {
      await browser.motion();
      await draw(browser, 10, true);
      drawnTen = true;
    }
    if (drawnTen) {
      while ((await readState(browser)).profile.tickets > 0) await draw(browser, 1, false);
    }
    await train(browser, runNumber === 1);
  }
  console.table(reports);
  assert(drawnTen, 'Through regular play a ten-pull batch exercises the pity mechanic');
  assert(reports.slice(2).some(round => round.won), 'The desktop fixture wins during its third to sixth trip');
  assert(boons.some(card => card.gilded), 'The campaign offers a gold boon through normal play');
  assert(battles.some(fight => fight.rounds > 7), 'The campaign observes a battle continuing beyond the original seven-round cap');
  const attackTargets = new Set(battles.flatMap(fight => fight.events.flatMap((event, index) => {
    if (event.actor !== 'enemy' || event.type !== 'attack' || event.targets.length !== 1) return [];
    const before = fight.events[index - 1]?.units ?? fight.initial;
    return before.filter(unit => unit.side === 'ally' && unit.hp > 0).length > 1 ? event.targets : [];
  })));
  assert(attackTargets.size >= 2, 'Enemy strikes land on multiple eligible party members during the campaign');
  const victory = await readState(browser);
  const number = victory.run.runNumber;
  await go(browser, 'home');
  await shown(browser, 'clear-history');
  await browser.screenshot('desktop-clear-history');
  await click(browser, 'return-menu');
  assert((await browser.evaluate('document.querySelector(".title-save").textContent')).includes(`第 ${number} 趟通关`));
  await load(browser, 'home');
  await click(browser, 'expedition');
  await view(browser, 'route');
  assert.deepEqual((await readState(browser)).profile.clearTrips, [number]);
  assert.equal((await readState(browser)).run.runNumber, number + 1);
  await reloadSaved(browser, 'route');
  await go(browser, 'home');
  assert((await browser.evaluate('document.querySelector(".clear-ledger").textContent')).includes(`第 ${number} 趟通关`));
  await replaceSave(browser, { ...victory, screen: 'home' });
}

async function replaceSave(browser, state) {
  await browser.evaluate(`localStorage.setItem(${JSON.stringify(saveKey)}, ${JSON.stringify(JSON.stringify(state))})`);
  await reloadSaved(browser, state.screen);
}

async function goldDraws(browser) {
  const engine = require(enginePath);
  const campaignSave = await readState(browser);
  await browser.motion();
  for (const guaranteed of [false, true]) {
    for (const kind of ['hero', 'gear']) {
      let fixture;
      for (let seed = 0; seed < 500 && !fixture; seed++) {
        const profile = engine.fresh(seed);
        profile.tickets = 1;
        profile.pulls = guaranteed ? 9 : 0;
        const [preview] = engine.draw(structuredClone(profile), 1);
        if (preview.kind === kind && preview.rarity === 'rare') fixture = profile;
      }
      assert(fixture, `Found a deterministic ${kind} draw fixture`);
      await replaceSave(browser, { profile: fixture, run: null, screen: 'recruit' });
      const [item] = await draw(browser, 1, false, `desktop-gold-${guaranteed ? 'guaranteed' : 'natural'}-${kind}`);
      assert.equal(item.guaranteed, guaranteed);
    }
  }
  await replaceSave(browser, campaignSave);
}

async function batchDraws(browser) {
  const engine = require(enginePath);
  const campaignSave = await readState(browser);
  const profile = engine.fresh(29020);
  profile.tickets = 21;
  await replaceSave(browser, { profile, run: null, screen: 'recruit' });
  const sequence = [
    ...await draw(browser, 1, false),
    ...await draw(browser, 10, true),
    ...await draw(browser, 10, true),
  ];
  const guarantees = sequence.flatMap((pull, index) => pull.guaranteed ? [index + 1] : []);
  assert.deepEqual(guarantees, [10, 20], 'Single and successive batches share the same cumulative pity counter');
  const { profile: settled } = await readState(browser);
  assert.equal(settled.tickets, 0, 'One single draw and two batches spend exactly 21 tickets');
  assert.equal(settled.pulls, 21, 'Three draw actions create exactly 21 rewards');
  assert(!await enabled(browser, 'draw-one') && !await enabled(browser, 'draw-ten'), 'A zero balance disables both draw actions');
  await replaceSave(browser, campaignSave);
}

async function legacySave(browser) {
  const engine = require(enginePath);
  const campaignSave = await readState(browser);
  const profile = engine.fresh(77032);
  Object.assign(profile, { gold: 333, tickets: 7, pulls: 17, completed: 3, wins: 1 });
  profile.ownedHeroes.push('cheng');
  profile.party.guard = 'cheng';
  profile.heroLevels.guard = 3;
  profile.gearLevels.iron = 2;
  delete profile.boonDry;
  delete profile.boonCooldown;
  const source = engine.start(profile);
  const run = {
    seed: source.seed, runNumber: source.runNumber, route: source.route, index: source.route.length - 1,
    buffs: ['edge', 'meal', 'rope', 'herb'], phase: 'ready', result: null, reward: null, loadout: source.loadout,
  };
  const simulated = engine.battle(structuredClone(profile), structuredClone(run));
  const oldEvents = simulated.events.filter(event => event.round <= 7);
  run.result = { ...simulated, won: false, reason: 'time', rounds: 7, events: oldEvents, final: oldEvents.at(-1).units };
  run.phase = 'resolved';

  await replaceSave(browser, { profile, run, screen: 'battle' });
  const migrated = await readState(browser);
  for (const [field, value] of Object.entries(profile)) assert.deepEqual(migrated.profile[field], value, `Old ${field} persists`);
  assert.deepEqual(migrated.run.route, run.route, 'The v1 route survives');
  assert.deepEqual(migrated.run.buffs, run.buffs, 'Previously earned boons survive');
  assert.equal(migrated.run.index, run.index, 'The v1 waypoint survives');
  assert(['victory', 'defeat'].includes(migrated.run.result.reason), 'An old timed-out encounter replays using the new rules');
  await click(browser, 'skip-battle');
  await shown(browser, 'battle-end');
  await reloadSaved(browser, 'battle');
  assert.deepEqual((await readState(browser)).run.result, migrated.run.result, 'Updated encounter remains stable after refresh');

  run.phase = 'settled';
  run.reward = { gold: 254, tickets: 3, won: false, cleared: 4, runNumber: run.runNumber };
  const paid = { ...profile, gold: profile.gold + run.reward.gold, tickets: profile.tickets + run.reward.tickets, completed: run.runNumber };
  await replaceSave(browser, { profile: paid, run, screen: 'result' });
  assert(!await visible(browser, 'claim'), 'A settled v1 result stays paid');
  await go(browser, 'home');
  const stored = await readState(browser);
  assert.deepEqual(resources(stored), resources({ profile: paid }), 'Migration does not double-pay an old settlement');
  assert.equal(stored.profile.completed, paid.completed, 'Migration counts the old trip once');
  assert.deepEqual(stored.run.reward, run.reward, 'Previously paid rewards remain in the old settlement');

  const oldWin = structuredClone(campaignSave);
  assert(oldWin.run.reward.won, 'The legacy win fixture uses the real campaign victory');
  delete oldWin.profile.clearTrips;
  oldWin.run.reward.gold = 334;
  oldWin.run.reward.tickets = 20;
  oldWin.profile.gold += 334;
  oldWin.profile.tickets += 20;
  oldWin.screen = 'result';
  await replaceSave(browser, oldWin);
  await shown(browser, 'settlement-record');
  assert.deepEqual(resources(await readState(browser)), resources(oldWin), 'Old balances survive upgrading');
  await go(browser, 'home');
  assert.deepEqual((await readState(browser)).profile.clearTrips, [oldWin.run.runNumber]);
  await shown(browser, 'clear-history');
  await replaceSave(browser, campaignSave);
}

async function menuRoundTrips(browser) {
  const engine = require(enginePath);
  const previous = await readState(browser);
  const raw = await browser.evaluate(`localStorage.getItem(${JSON.stringify(saveKey)})`);
  assert(previous.profile.completed >= 1, 'The overwrite test starts from meaningful progress');
  await click(browser, 'return-menu');
  await shown(browser, 'main-menu');
  assert(await enabled(browser, 'load-game'), 'A saved game can be loaded from the title');
  assert.equal(await browser.evaluate(`localStorage.getItem(${JSON.stringify(saveKey)})`), raw, 'Returning to title leaves the save intact');

  await click(browser, 'new-game');
  await shown(browser, 'confirm-new-game');
  await viewportCheck(browser);
  await browser.screenshot('desktop-confirm-new');
  assert.equal(await browser.evaluate(`localStorage.getItem(${JSON.stringify(saveKey)})`), raw, 'Showing the overwrite confirmation leaves the save intact');
  await click(browser, 'cancel-new-game');
  await until(async () => !await visible(browser, 'confirm-new-game'), 'cancelled overwrite dialog closes');
  assert.equal(await browser.evaluate(`localStorage.getItem(${JSON.stringify(saveKey)})`), raw, 'Cancelling does not write anything');
  await load(browser, previous.screen);
  assert.equal(await browser.evaluate(`localStorage.getItem(${JSON.stringify(saveKey)})`), raw, 'Loading a current save leaves it intact');

  await click(browser, 'return-menu');
  await click(browser, 'new-game');
  await click(browser, 'confirm-new-game');
  await shown(browser, 'home');
  const started = await readState(browser);
  assert.deepEqual(started, { profile: engine.fresh(started.profile.seed), run: null, screen: 'home' },
    'Confirming overwrite creates a fresh profile with the three starters');
  await reloadSaved(browser, 'home');
  assert.deepEqual(await readState(browser), started, 'The new profile can be read back after a refresh');
  await replaceSave(browser, previous);
}

async function mobile(browser) {
  const victory = await readState(browser);
  await browser.openTab();
  await browser.motion(true);
  await browser.viewport(320, 640, true);
  await browser.navigate(gameUrl);
  await shown(browser, 'main-menu');
  assert(!await visible(browser, 'opening'), 'A fresh tab with reduced motion enters the menu immediately');
  await viewportCheck(browser);
  await browser.screenshot('mobile-compact-title');
  await replaceSave(browser, { ...victory, screen: 'victory' });
  await shown(browser, 'view-record');
  await viewportCheck(browser);
  await browser.screenshot('mobile-compact-victory-film');
  await click(browser, 'view-record');
  await viewportCheck(browser);
  await browser.screenshot('mobile-compact-victory');
  await browser.viewport(393, 852, true);
  await viewportCheck(browser);
  await browser.screenshot('mobile-victory');
  await go(browser, 'home');
  await viewportCheck(browser);
  await browser.screenshot('mobile-home');
  const profile = require(enginePath).fresh(833120);
  profile.tickets = 1;
  await replaceSave(browser, { profile, run: null, screen: 'home' });
  await go(browser, 'recruit');
  await viewportCheck(browser);
  await browser.screenshot('mobile-recruit');
  await draw(browser, 1, false);
  await browser.viewport(320, 640, true);
  await go(browser, 'roster');
  await viewportCheck(browser);
  await go(browser, 'armory');
  await checkEquipment(browser);
  await browser.screenshot('mobile-compact-armory');
  await browser.viewport(393, 852, true);
  await browser.motion();
  await go(browser, 'home');
  await getResult(browser, 1);
}

async function main() {
  await fs.mkdir(scratch, { recursive: true });
  const profile = await fs.mkdtemp(path.join(scratch, 'chrome-'));
  const browser = new Browser(profile);
  try {
    await browser.launch();
    if (process.argv.includes('--probe')) {
      await browser.navigate('data:text/html,<button>Chrome local probe</button>');
      assert.equal(await browser.evaluate("document.querySelector('button').textContent"), 'Chrome local probe');
      console.log('Chrome CDP and DOM evaluation passed.');
      return;
    }
    await smoke(browser);
    console.log('Desktop smoke passed.');
    if (!process.argv.includes('--smoke')) {
      await openingAuto(browser);
      await openingPreview(browser);
      await campaign(browser);
      await goldDraws(browser);
      await batchDraws(browser);
      await legacySave(browser);
      await menuRoundTrips(browser);
      await mobile(browser);
      assert.deepEqual(browser.errors, [], 'No script or console errors during campaign and mobile checks');
      console.log('Desktop campaign and mobile touch/viewport passed.');
    }
  } catch (error) {
    if (browser.sessionId && browser.child.exitCode === null) {
      console.error('Browser state:', await browser.evaluate(`({
        scene: document.querySelector('[data-view]')?.dataset.view,
        heading: document.querySelector('h1')?.textContent,
        errors: ${JSON.stringify(browser.errors)},
      })`).catch(() => null));
      await browser.screenshot('failure').catch(() => {});
    }
    throw error;
  } finally {
    await browser.close();
    assert.equal(path.dirname(profile), scratch);
    await fs.rm(profile, { recursive: true, force: true, maxRetries: 6, retryDelay: 200 })
      .catch(error => console.error(`Chrome scratch profile cleanup: ${error.message}`));
  }
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
