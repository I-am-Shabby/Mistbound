'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const { readFileSync } = require('node:fs');

const harbor =
  'again fog river white oldHand closing bench roster shifts confirm shiftResult boxes fan fanHand chip program blank ticket'.split(
    ' ',
  );
const skyline =
  'sky demoOne demoTwo note seat alone wait phone chipBack eighteen answer witness ready score nextGuest pact rematch sign chair window'.split(
    ' ',
  );

function setup(reduced = true) {
  const timers = new Set();
  const window = { matchMedia: () => ({ matches: reduced }) };
  const context = vm.createContext({
    window,
    setTimeout: (fn) => {
      timers.add(fn);
      return fn;
    },
    clearTimeout: (fn) => timers.delete(fn),
  });
  for (const file of ['balance', 'story', 'ui/dialogue']) {
    vm.runInContext(readFileSync(require.resolve(`../src/${file}.js`), 'utf8'), context);
  }
  const { Story, Dialogue } = window;
  function state(node, overrides) {
    const unlocked = skyline.includes(node);
    return {
      hall: unlocked ? '天幕' : '港湾',
      day: 5,
      port: 12,
      regular: 14,
      skills: { 交涉: 2 },
      energy: 0,
      story: {
        ...Story.init(),
        node,
        unlocked,
        firstGame: 'tx',
        fogMove: '跟注',
        roster: '留空',
        fanConsent: 'allow',
        check: { dice: [1, 14], bonus: 2, total: 16, passed: true },
        demo: ['闲', '庄'],
        score: { player: 2, chen: 0, ties: 1 },
        showPoint: '陈遇',
        rematch: '港湾',
        ...overrides,
      },
    };
  }
  return { Story, Dialogue, state, timers };
}

// 小型局部 DOM 替身：不依赖全局 document 或第三方测试库。通过真实 html / mount 读完每段。
function present({ Dialogue }, s, ev, panel = {}) {
  const buttons = [];
  const markup = Dialogue.html(ev, s, {
    portrait: (name, seed, pose) => `<img alt="${name}" data-pose="${pose}">`,
    card: (face) => `<i>${face}</i>`,
    btn: (id, label, cls, disabled) => {
      buttons.push({ id, label, disabled });
      return `<button>${label}</button>`;
    },
  });
  assert.doesNotMatch(markup, /data-act=|undefined/);
  const elements = {};
  const listeners = new Map();
  const root = {
    isConnected: true,
    dataset: {},
    querySelector: (name) =>
      (elements[name.slice(4)] ||= {
        textContent: '',
        innerHTML: '',
        focus() {},
        contains: (el) => el === elements.choices,
        querySelector: () => null,
      }),
    addEventListener: (type, fn) => {
      assert.ok(!listeners.has(type));
      listeners.set(type, fn);
    },
    removeEventListener: (type) => listeners.delete(type),
  };
  root.querySelector('.vn-choices').hidden = true;
  for (const key of ['actor', 'prop']) {
    const start = `<div class="vn-${key}"`;
    const end = key === 'actor' ? '<div class="vn-script"' : '<h2 class="vn-name"';
    root.querySelector('.vn-' + key).innerHTML = markup.slice(
      markup.indexOf(start),
      markup.indexOf(end),
    );
  }
  panel.querySelector = () => root;
  const dispose = Dialogue.mount(panel, { ...ev }, s);
  const click = (target = root) => listeners.get('click')({ target, stopPropagation() {} });
  const key = (value, repeat = false) =>
    listeners.get('keydown')({ target: elements.next, key: value, repeat, preventDefault() {} });
  function read() {
    const rows = [];
    for (let i = 0; i < 20; i++) {
      const { name, text, prop, actor, choices } = elements;
      const speaker = name.textContent;
      assert.ok(text.textContent && !/undefined|null/.test(text.textContent), ev.title);
      if (['你', '旁白'].includes(speaker)) assert.doesNotMatch(actor.innerHTML, /<img/);
      else assert.ok(actor.innerHTML.includes(`alt="${speaker}" data-pose="story"`), speaker);
      rows.push({
        speaker,
        text: text.textContent,
        prop: prop.innerHTML,
        cards: [...prop.innerHTML.matchAll(/<i>(.*?)<\/i>/g)].map((m) => m[1]),
      });
      if (!choices.hidden) return rows;
      assert.equal(buttons.length, 0);
      click();
    }
    assert.fail('无法到达选项：' + ev.title);
  }
  return { panel, elements, click, key, read, buttons, dispose, markup, listeners };
}

function talk(api, node, overrides) {
  const s = api.state(node, overrides);
  const ev = api.Story.next(s);
  const original = JSON.stringify([s, ev]);
  const view = present(api, s, ev);
  const rows = view.read();
  assert.equal(JSON.stringify([s, ev]), original);
  assert.deepEqual(
    view.buttons.map((b) => b.id),
    Array.from(ev.choices, (c) => 'say:' + c.id),
  );
  view.dispose();
  return { rows, buttons: view.buttons, text: rows.map((r) => r.text).join('') };
}

test('全部 talk 节点多句演出，立绘随说话人切换；仅末句结束后生成原选项，读取不改状态', () => {
  const api = setup();
  for (const node of [...harbor, ...skyline]) {
    const { rows, buttons } = talk(api, node);
    assert.ok(rows.length > 1, node);
    assert.ok(
      rows.some((r) => !['旁白', '你'].includes(r.speaker)),
      node,
    );
    for (const b of buttons)
      assert.equal(b.disabled, ['say:fog.play', 'say:sky.note'].includes(b.id));
  }
  assert.deepEqual(
    talk(api, 'oldHand').rows.map((r) => r.speaker),
    ['范叔', '陈遇', '范叔', '范叔'],
  );
  assert.deepEqual(
    talk(api, 'phone').rows.map((r) => r.speaker),
    ['旁白', '陆小满', '陆小满', '旁白', '阿绮'],
  );
  assert.match(talk(api, 'confirm').text, /交涉 \+2.*优势取高/);
  assert.match(talk(api, 'shiftResult').text, /1、14.*16，通过/);
  assert.match(talk(api, 'score').text, /你 2 : 0 陈遇.*表演分另列：陈遇 \+1/);
  assert.equal(talk(api, 'alone', { items: ['折角手记'] }).buttons.length, 2);
});

test('前两天台词、道具、选项都不透露天幕；第三天先见盒签，交牌后才解锁', () => {
  const api = setup();
  const { Story } = api;
  for (const day of [1, 2]) {
    for (const node of harbor) {
      const early = ['again', 'fog', 'river', 'white', 'oldHand'].includes(node);
      for (const fogMove of node === 'white' ? ['旁观', '跟注', '弃牌'] : ['跟注']) {
        const s = api.state(node, { firstDay: 1, fogMove });
        s.day = day;
        const ev = Story.next(s);
        if (!early) {
          assert.equal(ev, null, node);
          s.story.replyDay = 1;
          assert.equal(Story.next(s), null, node);
          continue;
        }
        const view = present(api, s, ev);
        const rows = view.read();
        assert.doesNotMatch(
          JSON.stringify([ev, view.markup, rows, view.buttons]),
          /天幕|双面座牌|城里/,
          node,
        );
        view.dispose();
      }
    }
  }
  const s = api.state('closing', { firstDay: 1 });
  s.day = 3;
  const view = present(api, s, Story.next(s));
  const rows = view.read();
  assert.doesNotMatch(view.markup, /天幕/);
  assert.equal(rows[1].speaker, '陆小满');
  assert.match(rows[1].text, /天幕牌厅/);
  assert.match(rows[1].prop, /城里 · 天幕牌厅/);
  assert.equal(s.story.unlocked, false);
  view.dispose();
  s.story.node = 'ticket';
  const ticket = present(api, s, Story.next(s));
  ticket.read();
  assert.equal(s.story.unlocked, false);
  assert.equal(ticket.buttons[0].id, 'say:ticket.go');
  assert.ok(Story.choose(s, 'ticket.go'));
  assert.equal(s.story.unlocked, true);
  ticket.dispose();
});

test('插话优先于 story.node；回信、复盘、旧档范叔不串戏', () => {
  const api = setup();
  const reply = talk(api, 'boxes', { replyDay: 4 });
  assert.match(reply.text, /两边都回话/);
  const s = api.state('program', { progressMarks: ['完成一次核对'] });
  s.port = 7;
  const mid = present(api, s, api.Story.next(s));
  assert.match(mid.read()[0].text, /完成一次核对/);
  assert.equal(mid.buttons[0].id, 'say:midbeat.go');
  const legacy = talk(api, 'chip', { fanResult: { game: 'tx', delta: -1 }, fanConsent: 'verify' });
  assert.match(legacy.text, /范叔赢了这手.*核对/);
  assert.ok(legacy.rows.every((row) => !row.cards.length));
});

test('河牌 KQ 对暗牌，选择后 88 才出现，旁观不虚构底牌', () => {
  const api = setup();
  const river = talk(api, 'river').rows.at(-1);
  assert.equal(river.speaker, '陈遇');
  assert.deepEqual(river.cards, ['K♦', '9♣', '7♥', '4♠', '2♦', 'K♠', 'Q♥', '?', '?']);
  for (const fogMove of ['跟注', '弃牌']) {
    const cards = talk(api, 'white', { fogMove }).rows[0].cards;
    assert.deepEqual(cards, [...river.cards.slice(0, -2), '8♣', '8♦']);
    assert.equal(new Set(cards).size, 9);
  }
  assert.ok(talk(api, 'white', { fogMove: '旁观' }).rows.every((r) => !r.cards.length));
});

test('庄闲两手分阶段亮牌；范叔和戴诚的点片不替换牌面', () => {
  const api = setup();
  assert.deepEqual(talk(api, 'demoOne').rows.at(-1).cards, ['4♠', '?', '5♦', '?']);
  const second = talk(api, 'demoTwo', { demo: ['庄'] }).rows;
  assert.deepEqual(second[0].cards, ['4♠', '3♥', '5♦', '4♣']);
  assert.match(second[0].text, /选庄.*闲赢/);
  assert.deepEqual(second.at(-1).cards, ['6♠', '?', '7♦', '?']);
  assert.deepEqual(talk(api, 'note').rows[0].cards, ['6♠', '2♥', '7♦', 'K♣']);
  for (const node of ['fanHand', 'eighteen'])
    assert.deepEqual(talk(api, node).rows[1].cards, ['10♠', '8♥', '10♦', '9♣']);
  assert.match(talk(api, 'chip').rows[1].prop, /＋1 · 19 对 19/);
  assert.match(talk(api, 'chip', { fanConsent: 'refuse' }).rows[0].prop, /收回 · 18 对 19/);
});

test('点击和键盘先补齐再换句；重复挂载、重绘及清理不叠加计时器或监听', () => {
  const api = setup(false);
  const s = api.state('again');
  const ev = api.Story.next(s);
  const view = present(api, s, ev);
  assert.equal(view.elements.text.textContent, '我');
  assert.equal(api.Dialogue.mount(view.panel, ev, s), view.dispose);
  view.click();
  assert.match(view.elements.text.textContent, /杯子底下了。$/);
  assert.equal(api.timers.size, 0);
  view.key('Enter', true);
  assert.equal(view.elements.name.textContent, '陈遇');
  view.key('Enter');
  assert.equal(view.elements.name.textContent, '你');
  assert.equal(api.timers.size, 1);
  const replacement = present(api, s, ev, view.panel);
  assert.equal(view.listeners.size, 0);
  assert.equal(api.timers.size, 1);
  replacement.key(' ');
  assert.equal(replacement.elements.name.textContent, '你');
  replacement.key('ArrowRight');
  assert.equal(replacement.buttons.length, 0);
  replacement.click();
  assert.equal(replacement.buttons[0].id, 'say:again.go');
  assert.equal(api.timers.size, 0);
  replacement.dispose();
  assert.equal(replacement.listeners.size, 0);
});

test('局中 checkpoint 仅在真实停牌间隙出现，保留核对记录、复盘与三组动作 ID', () => {
  const api = setup();
  const s = api.state('final', { fanConsent: null });
  const cp = () => api.Dialogue.checkpoint(s);
  assert.equal(cp(), null);
  function visit(stage) {
    const original = JSON.stringify(s);
    const event = cp();
    const view = present(api, s, event);
    const rows = view.read();
    assert.equal(JSON.stringify(s), original);
    assert.deepEqual(
      view.buttons.map((b) => b.id),
      Array.from(event.choices, (c) => `${stage}:${c.id}`),
    );
    view.dispose();
    return rows;
  }
  s.match = { kind: 'fan', results: [] };
  assert.equal(visit('fan')[0].speaker, '范叔');
  for (const game of ['tx', 'bj', 'bac']) {
    s.match = { kind: 'final', results: [1], games: [game], firstResult: '真实首手 <记录>' };
    const audit = visit('audit');
    assert.match(audit.at(-1).prop, /真实首手 &lt;记录&gt;/);
    assert.ok(audit.every((r) => !r.cards.length));
  }
  s.match.hand = {};
  assert.equal(cp(), null);
  for (const kind of ['final', 'replay']) {
    s.match = { kind, results: [1, -1], games: ['tx', 'bj', 'bac'], review: '「这手没借点。」' };
    const rows = visit('show');
    assert.equal(rows[0].text, '这手没借点。');
    assert.equal(rows.at(-1).speaker, '陆小满');
    assert.match(rows.at(-1).text, /不改实分/);
    s.match.showPoint = '收回';
    assert.equal(cp(), null);
  }
});

test('陈遇公开快照复用 card()，弃牌不翻暗牌，旧记录或其他桌的快照不串入', () => {
  const api = setup();
  const s = api.state('final');
  s.match = {
    kind: 'final',
    games: ['tx', 'bj', 'bac'],
    results: [-1],
    firstResult: '弃牌 <记录>',
  };
  s.history = [
    {
      npc: '陈遇',
      game: 'tx',
      delta: -1,
      snapshot: {
        top: ['?', '?'],
        topLabel: '陈遇 · 已投 2',
        board: ['3♦', '5♣', '7♠'],
        boardLabel: '翻牌',
        bottom: ['A♥', '4♠'],
        bottomLabel: '你 · 已投 1',
      },
    },
  ];
  const render = () => present(api, s, api.Dialogue.checkpoint(s)).read()[0];
  const row = render();
  assert.deepEqual(row.cards, ['3♦', '5♣', '7♠', 'A♥', '4♠', '?', '?']);
  assert.match(row.prop, /弃牌 &lt;记录&gt;/);
  s.history[0].npc = '邱工';
  assert.deepEqual(render().cards, []);
  s.history[0].npc = '陈遇';
  s.history[0].snapshot.top[0] = '<bad>';
  assert.deepEqual(render().cards, []);
});
