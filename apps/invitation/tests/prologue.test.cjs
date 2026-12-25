'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const vm = require('node:vm');

// 只替代对话框和时钟，发牌、遮牌、动作及结算都跑正式引擎。
function setup(reduced = false) {
  const handlers = {};
  const round = { querySelector: () => ({ setAttribute() {}, focus() {} }) };
  const layer = {
    classList: { add() {} },
    setAttribute() {},
    querySelector: (selector) => (selector === '.iv-round' ? round : { remove() {} }),
    insertAdjacentHTML(_, markup) {
      this.innerHTML = markup;
    },
    addEventListener(type, fn) {
      handlers[type] = fn;
    },
    showModal() {
      this.open = true;
    },
    close() {
      this.open = false;
    },
    remove() {
      this.removed = true;
    },
  };
  const motion = {
    matches: reduced,
    addEventListener(_, fn) {
      this.change = fn;
    },
    removeEventListener(_, fn) {
      if (this.change === fn) delete this.change;
    },
  };
  const window = { matchMedia: () => motion };
  const timer = {};
  const ctx = vm.createContext({
    window,
    document: {
      body: { append() {} },
      querySelector: () => (layer.open ? layer : null),
      createElement: () => layer,
    },
    setTimeout(fn, ms) {
      Object.assign(timer, { fn, ms });
      return timer;
    },
    clearTimeout(id) {
      if (id === timer) timer.cleared = true;
    },
  });
  for (const file of ['balance', 'cards', 'ui/prologue']) {
    vm.runInContext(readFileSync(require.resolve(`../src/${file}.js`), 'utf8'), ctx);
  }
  let count = 0;
  window.Prologue.start({ portrait: (n) => n, card: (c) => `<i>${c}</i>`, done: () => count++ });
  function click(act) {
    assert.ok((layer.innerHTML + round.innerHTML).includes(`data-act="${act}"`), act);
    let stopped = false;
    handlers.click({
      stopPropagation() {
        stopped = true;
      },
      target: { closest: () => ({ dataset: { act } }) },
    });
    assert.ok(stopped, act);
  }
  return { layer, round, timer, motion, handlers, click, calls: () => count };
}

test('开场定时交给邱工；两段跳过互相独立，不向大厅冒泡，收尾只执行一次', () => {
  const { timer, motion, layer, click, calls } = setup();
  assert.ok(timer.ms >= 10000 && timer.ms <= 15000);
  assert.doesNotMatch(layer.innerHTML, /天幕|陈遇|https?:/);
  click('skip-intro');
  assert.ok(timer.cleared && !motion.change);
  assert.equal(calls(), 0);
  assert.match(layer.innerHTML, /邱工/);
  click('skip-tutorial');
  timer.fn();
  assert.equal(calls(), 1);
  assert.ok(layer.removed && !layer.open);
});

test('普通桌手牌：暗牌不可见，11 要到 20 再停，庄家补到 19；练习不结算钱包', () => {
  const { timer, round, click, calls } = setup();
  timer.fn();
  assert.match(round.innerHTML, /6♠、暗牌/);
  assert.doesNotMatch(round.innerHTML, /4♥/);
  assert.match(round.innerHTML, /你 · 11 点/);
  click('prologue-hit');
  assert.match(round.innerHTML, /你 · 20 点/);
  click('prologue-stand');
  assert.match(round.innerHTML, /6♠、4♥、9♦/);
  assert.match(round.innerHTML, /你赢了 · 你 20 点，庄家 19 点/);
  assert.match(round.innerHTML, /邱工.*常规.*1 体力.*5 枚起/);
  assert.equal(calls(), 0);
  click('prologue-done');
  assert.equal(calls(), 1);
});

test('减动直接试牌，早停和追牌会输，可反复重试同一手', () => {
  const { timer, round, click, calls } = setup(true);
  assert.equal(timer.fn, undefined);
  const initial = round.innerHTML;
  click('prologue-stand');
  assert.match(round.innerHTML, /你输了 · 你 11 点，庄家 19 点/);
  click('prologue-retry');
  assert.equal(round.innerHTML, initial);
  click('prologue-hit');
  click('prologue-hit');
  assert.match(round.innerHTML, /你 29 爆牌/);
  click('prologue-done');
  assert.equal(calls(), 1);
});

test('播放中切到减动或按 Escape 都只跳过当前段，按住不连跳', () => {
  for (const change of [true, false]) {
    const { motion, handlers, round, calls } = setup();
    const escape = (repeat = false) =>
      handlers.keydown({ key: 'Escape', repeat, stopPropagation() {}, preventDefault() {} });
    if (change) motion.change();
    else escape();
    escape(true);
    assert.match(round.innerHTML, /要牌/);
    assert.equal(calls(), 0);
    escape();
    assert.equal(calls(), 1);
  }
});
