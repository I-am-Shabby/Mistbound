// node invitation/cards.test.cjs  （不依赖 DOM、npm 包或其他游戏脚本）
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const source = fs.readFileSync(require.resolve('../src/cards.js'), 'utf8');
const window = {};
// 只在内存中的测试副本访问纯函数，不扩充浏览器公开 API。
const { poker, shuffle, txAssessment, txHabit } = new Function(
  'window',
  source.replace(
    'window.Cards =',
    'window.test = {poker,shuffle,txAssessment,txHabit}; window.Cards =',
  ) + '\nreturn window.test;',
)(window);
const { start, act, view } = window.Cards;
assert.deepEqual(Object.keys(window.Cards), ['start', 'act', 'view']);
const tools = [
  '一点余地',
  '双窗试听',
  '半张名片',
  '再抽一次',
  '两边都看',
  '亮一角',
  '盯住那一格',
  '稳住手',
];
const aids = [
  '看平常怎么下',
  '验大牌',
  '借一点',
  '看一次退路',
  '问一条补牌线',
  '一面完整的窗',
  '找错位',
  '有看过，还是只说过',
  '放出一张',
  '只亮想说的',
];
const equipped = [...tools, ...aids];
const clone = (h) => JSON.parse(JSON.stringify(h));
const ids = (h) => view(h).actions.map((a) => a.id);
const all = (h) => [...h.deck, ...h.top, ...h.bottom, ...h.board, ...h.discard];
const base = all(start({ game: 'bj', seed: 0 })).sort();
function play(h, ...actions) {
  for (const id of actions) {
    assert.ok(ids(h).includes(id), `${id} not in ${ids(h)}`);
    act(h, id);
  }
  return h;
}
function deal(game, bottom, top, next = [], opts = {}) {
  const h = start({ game, seed: 19, npc: '邱工', ...opts });
  const reserved = [...bottom, ...top, ...next];
  assert.equal(new Set(reserved).size, reserved.length);
  h.bottom = bottom;
  h.top = top;
  h.deck = [...base.filter((c) => !reserved.includes(c)), ...next.slice().reverse()];
  return h;
}
function find(make, predicate) {
  for (let i = 0; i < 1000; i++) {
    const h = make(i);
    if (predicate(h)) return h;
  }
  assert.fail('未找到所需测试场景');
}

// 21 点：多 A、软 17、即时爆牌、原牌序替换、出招位与级别。
{
  let h = deal('bj', ['A♠', 'A♥'], ['A♦', '6♦'], ['9♥']);
  assert.deepEqual(view(h).top, ['A♦', '?']);
  play(h, 'hit');
  assert.equal(h.delta, 5);
  assert.equal(h.top.length, 2);
  h = deal('bj', ['K♥', '8♥'], ['7♣', 'A♦']);
  assert.equal(play(h, 'stand').delta, 0);
  h = deal('bj', ['K♥', '8♥'], ['7♣', 'A♦'], ['5♣']);
  assert.equal(play(h, 'hit').delta, -5);
  h = deal('bj', ['K♥', '6♥'], ['7♣', 'A♦'], ['5♣'], { variant: 'advanced' });
  assert.deepEqual(view(h).top, h.top);
  const opts = { npc: '叶岚', variant: 'hidden', tools, level: 2, skills: { 稳手: 2, 识局: 2 } };
  h = deal('bj', ['8♣', '8♦'], ['7♣', 'A♦'], ['K♥', '2♠'], opts);
  play(h, 'hit', 'redraw');
  assert.equal(h.used, '再抽一次');
  assert.deepEqual(h.discard, ['K♥']);
  assert.equal(h.bottom[2], '2♠');
  play(h, 'stand');
  assert.ok(!ids(h).includes('point'));
  const point = (overrides) =>
    play(deal('bj', ['10♥', '7♥'], ['10♣', '7♣'], [], { ...opts, ...overrides }), 'stand');
  for (const overrides of [
    { level: 1 },
    { charge: false },
    { stake: 10 },
    { stake: 20 },
    { variant: 'normal' },
  ]) {
    assert.ok(!ids(point(overrides)).includes('point'));
  }
  assert.equal(play(point({ npcReady: false }), 'point').delta, 5);
  assert.equal(play(point({ variant: 'open' }), 'point').delta, 0);
  h = point({ npcCall: false });
  const before = clone(h);
  play(h, 'conceal');
  assert.match(view(h).hint, /DC 10.*56.25%/);
  play(h, 'cancel');
  assert.deepEqual(h, before);
  play(h, 'conceal', 'assist');
  assert.equal(h.aid, '稳住手');
  assert.equal(h.used, '一点余地');
  assert.equal(h.charge, false);
  assert.equal(h.npcCalled, false);
  assert.match(h.log.join(''), /D16：\d+ \+ 3/);
  assert.ok(!h.log.some((s) => s.includes('叶岚·稳手')));
  const challenge = (seed) => play(point({ seed }), 'pass');
  h = find(challenge, (h) => !h.trace.proof);
  play(h, 'accusepoint');
  assert.match(view(h).hint, /DC 12/);
  assert.match(view(h).actions.find((a) => a.id === 'assist').label, /9\+，50%/);
  play(h, 'assist');
  assert.ok(h.called && h.done && h.npcUsed);
  assert.equal(h.used, '盯住那一格');
  h = find(challenge, (h) => h.trace.proof);
  const rng = h.rng;
  play(h, 'accusepoint', 'confirm');
  assert.equal(h.rng, rng);
  assert.equal(h.delta, 0);
  assert.equal(h.used, '');
  assert.equal(h.npcUsed, true);
  h = deal('bj', ['K♣', '9♦'], ['10♥', '6♥'], ['Q♠', '4♠'], { variant: 'open', npc: '季禾' });
  play(h, 'stand');
  assert.deepEqual(h.discard, ['Q♠']);
  assert.equal(h.delta, -5);
}

// 庄闲独立补牌；移窗撤销不触碰牌序；终章预测在选择前已锁定。
{
  let h = deal('bac', ['3♠', '3♦'], ['K♣', '5♣'], ['4♠'], { variant: 'advanced' });
  assert.deepEqual(ids(h), ['peek0', 'peek1']);
  play(h, 'peek0');
  assert.equal(view(h).top[1], '?');
  assert.equal(view(h).bottom[1], '?');
  assert.match(h.log.at(-1), /侧深读/);
  play(h, 'pick0');
  assert.equal(h.delta, 5);
  assert.equal(h.bottom.length, 2);
  h = deal('bac', ['K♣', 'Q♣'], ['A♣', '8♦'], ['9♠']);
  play(h, 'pick1');
  assert.equal(h.delta, 0);
  assert.equal(h.bottom.length, 3);
  const opts = { game: 'bac', npc: '梁祺', tools, variant: 'hidden', level: 2 };
  h = start({ ...opts, npcReady: false });
  assert.ok(ids(h).includes('zero0'));
  play(h, 'draw1');
  assert.ok(['pick0', 'pick1'].every((id) => ids(h).includes(id)));
  assert.ok(ids(h).includes('readtip'));
  assert.ok(ids(h).includes('sneak0'));
  h = start({ ...opts, level: 1 });
  assert.ok(!ids(h).includes('zero0'));
  const beforeBoth = view(h);
  play(h, 'both');
  assert.ok([...view(h).top, ...view(h).bottom].includes('?'));
  assert.deepEqual(view(h).top, beforeBoth.top);
  assert.deepEqual(view(h).bottom, beforeBoth.bottom);
  assert.match(h.log.at(-1), /双窗试听/);
  h = find(
    (seed) => start({ ...opts, seed }),
    (h) => h.trace.proof,
  );
  const original = clone(h);
  play(h, 'accuse' + h.window, 'confirm');
  assert.equal(h.window, -1);
  assert.deepEqual(h.deck, original.deck);
  assert.ok(!h.done && h.called);
  play(h, 'pick1');
  play(original, 'pick1');
  assert.equal(original.delta, h.delta);
  h = find(
    (seed) => start({ ...opts, seed, final: true, npc: '陈遇' }),
    (h) => !h.trace.proof,
  );
  assert.ok(h.trace.active);
  const target = h.window;
  play(h, 'accuse' + (1 - target), 'confirm');
  assert.equal(h.window, target);
  play(h, 'pick' + h.prediction);
  assert.equal(h.delta, 0);
  assert.doesNotMatch(h.log.join(''), /陈遇·稳手/);
  for (let seed = 0; seed < 100; seed++) {
    h = start({ game: 'bj', npc: '陈遇', final: true, variant: 'hidden', seed });
    play(h, 'stand');
    assert.ok(h.trace.active);
    assert.ok(h.npcUsed);
    play(h, 'pass');
    assert.doesNotMatch(h.log.join(''), /稳手/);
  }
}

// 乐彩信息经济：基础桌粗侦察、明招桌单侧精查、藏招桌读人/偷看互斥，进阶桌仍只完整揭一侧。
{
  let h = deal('bac', ['4♠', '2♥'], ['9♣', '8♦'], [], { variant: 'normal', npcReady: false });
  assert.ok(ids(h).includes('scan0') && ids(h).includes('scan1'));
  const normalRng = h.rng;
  play(h, 'scan0');
  assert.match(h.log.at(-1), /侧快扫：线索偏向(补牌|停牌)/);
  assert.equal(view(h).top[1], '?');
  assert.equal(view(h).bottom[1], '?');
  assert.ok(!ids(h).some((id) => id.startsWith('scan')));
  assert.notEqual(h.rng, normalRng);
  const used = clone(h),
    usedRng = h.rng;
  act(h, 'scan1');
  assert.deepEqual(h, used);
  assert.equal(h.rng, usedRng);

  h = deal('bac', ['4♠', '2♥'], ['9♣', '8♦'], [], { variant: 'open', npcReady: false });
  assert.ok(ids(h).includes('inspect0') && ids(h).includes('inspect1'));
  play(h, 'inspect0');
  assert.equal(view(h).top[1], '?');
  assert.equal(view(h).bottom[1], '?');
  assert.ok(!ids(h).some((id) => id.startsWith('inspect')));

  h = deal('bac', ['4♠', '2♥'], ['9♣', '8♦'], [], {
    variant: 'hidden',
    npcReady: false,
    skills: { 稳手: 3, 识局: 3 },
  });
  assert.ok(ids(h).includes('readtip') && ids(h).includes('sneak0'));
  play(h, 'readtip');
  assert.ok(!ids(h).includes('sneak0') && !ids(h).includes('sneak1'));
  h = deal('bac', ['4♠', '2♥'], ['9♣', '8♦'], [], {
    variant: 'hidden',
    npcReady: false,
    skills: { 稳手: 3, 识局: 3 },
  });
  play(h, 'sneak0');
  if (h.pending) play(h, 'backoff');
  assert.ok(!ids(h).includes('readtip'));

  h = deal('bac', ['4♠', '2♥'], ['9♣', '8♦'], [], { variant: 'advanced', npcReady: false });
  assert.deepEqual(ids(h), ['peek0', 'peek1']);
  play(h, 'peek1');
  assert.equal(view(h).top[1], '?');
  assert.equal(view(h).bottom[1], '?');
  assert.match(h.log.at(-1), /侧深读/);
}
// 德州：牌型、踢脚、A2345、两组三条、三对、公牌平分和投入上限。
{
  const hands = [
    'A♠ K♥ 9♦ 8♣ 7♠ 4♠ 2♦',
    'A♠ A♥ 9♦ 8♣ 7♠ 4♠ 2♦',
    'A♠ A♥ 9♦ 9♣ 7♠ 7♥ 2♦',
    '3♠ 3♥ 3♦ A♣ 7♠ 8♣ 2♦',
    'A♠ 2♥ 3♦ 4♣ 5♠ K♣ Q♦',
    'A♠ 3♠ 5♠ 6♠ 7♠ 9♠ 10♠',
    'K♠ K♥ K♦ A♣ A♥ A♦ 8♦',
    '8♠ 8♥ 8♦ 8♣ 2♦ 2♣ K♥',
    'A♠ 2♠ 3♠ 4♠ 5♠ K♣ Q♦',
  ];
  hands.forEach((cards, i) => assert.equal(poker(cards.split(' ')).type, i));
  const score = (cards) => poker(cards.split(' ')).weight;
  assert.equal(score(hands[2]), score('A♠ A♥ 9♦ 9♣ 7♥'));
  assert.ok(score(hands[4]) < score('2♣ 3♦ 4♣ 5♠ 6♥'));
  assert.equal(score(hands[6]), score('A♣ A♥ A♦ K♠ K♥'));
  assert.ok(score('8♠ 8♥ 8♦ 8♣ A♦') > score(hands[7]));
  let h = deal('tx', ['A♥', 'A♣'], ['K♥', 'K♣'], ['10♠', 'J♠', 'Q♠', 'K♠', 'A♠'], {
    variant: 'advanced',
  });
  play(h, 'bet4');
  assert.equal(h.phase, 'show');
  play(h, 'show1');
  assert.equal(h.delta, 0);
  assert.ok(h.showdown && h.mine === 5);
  const tx = (seed) =>
    play(start({ game: 'tx', npc: '陈遇', variant: 'hidden', tools, level: 2, seed }), 'check');
  h = find(tx, (h) => ids(h).includes('fold'));
  const invested = h.mine;
  play(h, 'fold');
  assert.equal(h.delta, -invested);
  assert.deepEqual(view(h).top, ['?', '?']);
  h = find(tx, (h) => h.phase === 'show');
  const other = clone(h);
  play(h, 'show1');
  assert.equal(h.myShow, 1);
  assert.equal(h.used, '半张名片');
  play(other, 'exchange');
  assert.ok(other.theirShow >= 0 && other.myShow >= 0);
  assert.equal(other.used, '亮一角');
}

// 德州 PvE AI：固定牌面验证公共牌贡献、明显强弱与三名牌客的可读习惯。
{
  const royal = ['10♠', 'J♠', 'Q♠', 'K♠', 'A♠'];
  const tied = txAssessment(['2♥', '3♦'], royal, null);
  assert.equal(tied.shared, true);
  assert.equal(tied.lockedTie, true);
  assert.ok(tied.v < 0.3);
  const ahead = txAssessment(['A♥', 'A♣'], ['A♦', 'K♣', '7♣', '2♥', '3♦'], null);
  const behind = txAssessment(['4♥', '5♦'], ['K♣', 'K♦', 'Q♠', '9♥', '8♣'], null);
  assert.ok(ahead.v > behind.v + 0.35);
  assert.match(ahead.contribution, /参与成牌|实质补强/);
  assert.match(behind.contribution, /有限补强|公牌主导/);
  assert.match(txHabit('陈遇').note, /中等尺寸|反拍/);
  assert.match(txHabit('许算盘').note, /跟注价格|小注/);
  assert.match(txHabit('周岑').note, /小注问路|反常大注/);
  // 固定领先牌面：陈遇拿到明显由私牌形成的三条后，会按自己的持续施压习惯继续加压。
  const lead = deal('tx', ['Q♥', 'J♦'], ['A♥', 'A♣'], [], {
    seed: 0,
    npc: '陈遇',
    variant: 'open',
    stake: 10,
    npcReady: false,
  });
  Object.assign(lead, {
    board: ['A♦', 'K♣', '7♣', '2♥', '3♦'],
    street: 3,
    phase: 'bet',
    mine: 1,
    theirs: 1,
    minRaise: 1,
    showdown: false,
  });
  play(lead, 'bet1');
  assert.ok(lead.theirs > lead.mine);
  assert.match(lead.review.join(''), /中段持续施压/);
  assert.match(lead.review.join(''), /私牌形成实质补强|私牌明显参与成牌/);

  // 固定落后牌面：许算盘的私牌没有改善公共对子时，面对下注会按赔率习惯收紧而不是硬顶。
  const weak = deal('tx', ['A♥', 'Q♦'], ['4♥', '5♦'], [], {
    seed: 0,
    npc: '许算盘',
    variant: 'open',
    stake: 10,
    npcReady: false,
  });
  Object.assign(weak, {
    board: ['K♣', 'K♦', 'Q♠', '9♥', '8♣'],
    street: 3,
    phase: 'bet',
    mine: 1,
    theirs: 1,
    minRaise: 1,
    showdown: false,
  });
  play(weak, 'bet1');
  assert.ok(weak.done && /许算盘弃牌/.test(weak.result));
  assert.match(weak.log.join(''), /选择收紧/);

  // 河牌皇家同花顺是绝对平局：面对玩家下注只跟，不允许把公共牌当成私有强度再加到顶。
  const h = deal('tx', ['2♥', '3♦'], ['4♥', '5♦'], [], { npc: '陈遇', variant: 'open', stake: 10 });
  Object.assign(h, {
    board: royal.slice(),
    street: 3,
    phase: 'bet',
    mine: 1,
    theirs: 1,
    minRaise: 1,
    showdown: false,
  });
  play(h, 'bet1');
  assert.equal(h.delta, 0);
  assert.equal(h.mine, 2);
  assert.equal(h.theirs, 2);
  assert.ok(h.log.some((x) => /皇家同花顺.*公牌|最佳五张已锁平/.test(x)));
  assert.ok(!h.log.some((x) => /陈遇跟上再加|陈遇开注 .*到顶/.test(x)));

  // 合法诈唬仍存在，并在复盘里明确与违规假动作分开。
  const bluff = find(
    (seed) => {
      const x = deal('tx', ['A♣', 'K♦'], ['3♣', '7♦'], ['2♠', '9♥', 'J♣'], {
        seed,
        npc: '周岑',
        variant: 'open',
        stake: 10,
        npcReady: false,
      });
      play(x, 'check');
      return x;
    },
    (x) => x.npcBluff === true,
  );
  const bluffText = bluff.review.join('') + bluff.log.join('');
  assert.match(bluffText, /合法诈唬/);
  assert.doesNotMatch(bluffText, /可被叫穿的违规手法/);
}
// 援助只在实际确认时占一格；不动永久技充能。纯查看不推进牌序或随机数。
function help(h, id, name) {
  const before = clone(h);
  assert.equal(view(h).used, '');
  assert.equal(view(h).aid, '');
  assert.ok(view(h).actions.some((a) => a.id === id && a.label.includes(name)));
  assert.deepEqual(h, before);
  play(h, id);
  const v = view(h);
  assert.equal(v.used, name);
  assert.equal(v.aid, name);
  assert.equal(h.charge, before.charge);
  assert.ok(!v.actions.some((a) => equipped.some((n) => a.label.includes(n))));
  assert.deepEqual(h.deck, before.deck);
  if (!['放出一张', '只亮想说的', '借一点'].includes(name)) assert.equal(h.rng, before.rng);
  return v;
}
{
  const opts = { variant: 'hidden', tools: equipped, npcReady: false, level: 2 };
  const hand = (cards, down = 'J♦', next = '6♣') => deal('bj', cards, ['8♣', down], [next], opts);
  for (const down of ['J♦', '9♦']) {
    const v = help(hand(['10♠', '6♠'], down), 'ten', '验大牌');
    assert.deepEqual(v.top, ['8♣', '?']);
    assert.ok(!v.log.join('').includes(down));
    assert.equal(v.log.at(-1).includes('不是'), down === '9♦');
  }
  for (const next of ['6♣', '5♣']) {
    const h = hand(['10♠', '6♠'], 'J♦', next);
    const v = help(h, 'escape', '看一次退路');
    assert.equal(v.log.at(-1).includes('立刻爆牌'), next === '6♣');
    assert.ok(!v.log.join('').includes(next));
    play(h, 'hit');
    assert.equal(h.bottom[2], next);
  }
  for (const cards of [
    ['A♣', '4♦'],
    ['6♥', '5♦'],
    ['10♠', '7♦'],
  ])
    assert.ok(!ids(hand(cards)).includes('escape'));
  const after = play(hand(['5♥', '6♥'], 'J♦', '3♥'), 'hit', 'keep');
  assert.deepEqual(ids(after), ['hit', 'stand']);
  for (const n of [17, 18, 19, 20]) {
    const h = play(hand(['K♣', n - 10 + '♥']), 'stand');
    assert.equal(ids(h).includes('borrow'), n === 18 || n === 19);
    if (n === 18 || n === 19) {
      const rng = h.rng;
      assert.ok(ids(h).includes('point'));
      const v = help(h, 'borrow', '借一点');
      assert.ok(v.done && !h.concealed);
      assert.equal(h.rng, rng);
      assert.ok(v.bottomLabel.includes(n + 1 + ' 点'));
      assert.equal(v.delta, 5);
    }
  }
  const solo = deal('bj', ['K♣', '8♥'], ['8♣', 'J♦'], [], {
    ...opts,
    stake: 10,
    tools: ['借一点'],
  });
  assert.equal(play(solo, 'stand', 'borrow').delta, 10);
}
{
  const opts = { game: 'bac', npc: '梁祺', variant: 'hidden', tools: equipped };
  const initial = deal('bac', ['A♥', '5♥'], ['K♠', '5♦'], [], { ...opts, npcReady: false });
  for (const i of [0, 1]) {
    const v = help(clone(initial), 'line' + i, '问一条补牌线');
    assert.equal(v.log.at(-1), i ? '闲方不补牌。' : '庄方要补牌。');
    assert.equal(v.top[1], '?');
    assert.equal(v.bottom[1], '?');
    const open = help(clone(initial), 'window' + i, '一面完整的窗');
    assert.equal(open.top[1], i ? '?' : '5♦');
    assert.equal(open.bottom[1], i ? '5♥' : '?');
  }
  const moved = find(
    (seed) => start({ ...opts, seed }),
    (h) => h.window >= 0 && !h.trace.proof,
  );
  const i = moved.window,
    zone = i === 0 ? 'top' : 'bottom';
  const checked = clone(moved);
  const v = help(checked, 'offset' + i, '找错位');
  assert.match(v.log.at(-1), /本手改过/);
  assert.equal(v[zone][1], '?');
  assert.equal(checked.window, i);
  assert.ok(!v.called && checked.trace.proof);
  play(checked, 'accuse' + i, 'confirm');
  assert.equal(checked.window, -1);
  assert.equal(checked.rng, moved.rng);
  const other = clone(moved);
  assert.match(help(other, 'offset' + (1 - i), '找错位').log.at(-1), /未改过/);
  assert.ok(!other.trace.proof);
  assert.deepEqual(
    help(clone(moved), 'window' + i, '一面完整的窗')[zone],
    moved[zone].slice().reverse(),
  );
  for (const npc of ['程夏', '梁祺'])
    for (const yes of [true, false]) {
      const h = find(
        (seed) => start({ ...opts, npc, seed }),
        (h) =>
          !h.trace?.proof && (npc === '程夏' ? h.npcMove === '一侧复看' : h.window >= 0) === yes,
      );
      assert.ok(!view(h).npcUsed);
      const msg = help(h, 'looked', '有看过，还是只说过').log.at(-1);
      assert.equal(msg.includes('看过'), yes);
      assert.doesNotMatch(msg, /庄|闲/);
    }
}
{
  const opts = { game: 'tx', npc: '周岑', variant: 'open', npcReady: false, stake: 10 };
  for (const [stake, cap] of [
    [5, 4],
    [10, 7],
  ]) {
    const table = { ...opts, stake, cap, tools: equipped };
    const h = deal('tx', ['K♣', 'K♥'], ['A♠', 'A♥'], ['3♠', '4♥', '5♣', '8♠', '9♦'], table);
    assert.equal(h.stake, stake);
    assert.ok(view(h).boardLabel.endsWith('上限 ' + cap));
    assert.ok(!ids(h).includes('bet' + (stake - 1)));
    play(h, 'bet' + (cap - 1));
    assert.equal(h.delta, -cap);
    assert.equal(h.mine, cap);
    assert.equal(h.theirs, cap);
    const flop = find(
      (seed) => play(start({ ...table, seed }), 'check'),
      (h) => h.phase === 'show',
    );
    assert.equal(ids(flop).includes('randomShow'), stake === 5);
    const fold = find(
      (seed) => play(start({ ...table, seed }), 'check'),
      (h) => ids(h).includes('fold'),
    );
    play(fold, 'fold');
    assert.equal(fold.delta, -1);
    assert.equal(fold.theirs, 1);
  }
  for (const [id, name] of [
    ['release', '放出一张'],
    ['select0', '只亮想说的'],
    ['select1', '只亮想说的'],
  ]) {
    const h = find(
      (seed) => play(start({ ...opts, npc: '许算盘', seed, tools: [name] }), 'check'),
      (h) => h.phase === 'show',
    );
    const v = help(h, id, name);
    assert.equal(h.street, 1);
    assert.equal(h.phase, 'bet');
    assert.ok([0, 1].includes(h.myShow));
    assert.equal(h.theirShow, -1);
    if (id !== 'release') assert.equal(h.myShow, Number(id.at(-1)));
    assert.ok(v.bottomLabel.includes(h.bottom[h.myShow]));
  }
  const tx = (seed, id) => play(start({ ...opts, seed, tools: ['看平常怎么下'] }), id);
  const raised = find(
    (seed) => tx(seed, 'bet1'),
    (h) => h.street === 0 && ids(h).includes('call'),
  );
  assert.ok(!ids(raised).includes('usual'));
  const sizes = new Set();
  for (let seed = 0; seed < 1000 && sizes.size < 3; seed++) {
    const h = tx(seed, 'check');
    while (!h.done) {
      if (ids(h).includes('usual')) {
        const cost = h.theirs - h.mine;
        const size = cost < h.usual ? '偏小' : cost === h.usual ? '相当' : '偏大';
        assert.ok(help(clone(h), 'usual', '看平常怎么下').log.at(-1).includes(size));
        sizes.add(size);
      }
      play(h, ids(h).includes('call') ? 'call' : 'check');
    }
  }
  assert.equal(sizes.size, 3);
}

// 藏招专项：21 点暗压、百家乐识局/偷看、德州假动作，以及 NPC 反制和终章隔离。
{
  const bjBase = (seed) =>
    play(
      deal('bj', ['10♥', '8♥'], ['10♣', '7♣'], [], {
        seed,
        npc: '叶岚',
        variant: 'hidden',
        skills: { 稳手: 3, 识局: 2, 交涉: 3 },
        npcReady: false,
        npcCall: true,
      }),
      'stand',
    );
  let h = find(bjBase, (h) => ids(h).includes('sleight'));
  const noFinal = clone(h);
  play(noFinal, 'sleight');
  assert.ok(noFinal.deceptionUsed);
  assert.match(noFinal.log.join(''), /暗压点片|点片/);

  const caughtBj = find(
    (seed) => {
      const x = play(
        deal('bj', ['10♥', '8♥'], ['10♣', '7♣'], [], {
          seed,
          npc: '叶岚',
          variant: 'hidden',
          skills: { 稳手: 3, 交涉: 3 },
          npcReady: false,
          npcCall: true,
        }),
        'stand',
      );
      play(x, 'sleight');
      return x;
    },
    (x) => x.pending?.kind === 'counter',
  );
  assert.deepEqual(ids(caughtBj).sort(), ['backoff', 'countercall'].sort());
  const pendingBefore = clone(caughtBj),
    pendingRng = caughtBj.rng;
  act(caughtBj, 'invalid');
  assert.deepEqual(caughtBj, pendingBefore);
  assert.equal(caughtBj.rng, pendingRng);
  const weakCaller = clone(caughtBj);
  weakCaller.npc = '邱工';
  assert.match(view(caughtBj).actions.find((a) => a.id === 'countercall').label, /DC 13/);
  assert.match(view(weakCaller).actions.find((a) => a.id === 'countercall').label, /DC 11/);
  const backoff = clone(caughtBj);
  play(backoff, 'backoff');
  assert.equal(backoff.exposure, 1);
  assert.equal(backoff.plus, 0);
  assert.match(backoff.log.join(''), /收回动作|扣 1 枚/);
  const counterWin = find(
    (seed) => {
      const x = play(
        deal('bj', ['10♥', '8♥'], ['10♣', '7♣'], [], {
          seed,
          npc: '叶岚',
          variant: 'hidden',
          skills: { 稳手: 3, 交涉: 3 },
          npcReady: false,
          npcCall: true,
        }),
        'stand',
      );
      play(x, 'sleight');
      if (x.pending?.kind === 'counter') play(x, 'countercall');
      return x;
    },
    (x) => x.log.some((t) => t.includes('反叫穿成立')),
  );
  assert.equal(counterWin.exposure, 0);
  const counterLose = find(
    (seed) => {
      const x = play(
        deal('bj', ['10♥', '8♥'], ['10♣', '7♣'], [], {
          seed,
          npc: '叶岚',
          variant: 'hidden',
          skills: { 稳手: 3, 交涉: 0 },
          npcReady: false,
          npcCall: true,
          stake: 10,
        }),
        'stand',
      );
      play(x, 'sleight');
      if (x.pending?.kind === 'counter') play(x, 'countercall');
      return x;
    },
    (x) => x.log.some((t) => t.includes('反叫穿失败')),
  );
  assert.equal(counterLose.exposure, 5);
  assert.equal(counterLose.plus, 0);

  const finalBj = play(
    deal('bj', ['10♥', '8♥'], ['10♣', '7♣'], [], {
      seed: 7,
      npc: '陈遇',
      variant: 'hidden',
      skills: { 稳手: 3 },
      npcReady: false,
      final: true,
    }),
    'stand',
  );
  assert.ok(!ids(finalBj).includes('sleight'));
}
{
  const make = (seed) =>
    start({
      game: 'bac',
      seed,
      npc: '梁祺',
      variant: 'hidden',
      skills: { 稳手: 3, 识局: 3, 交涉: 2 },
      npcReady: false,
    });
  let truth = find(make, (h) => h.tip === h.prediction);
  play(truth, 'readtip');
  assert.match(truth.log.at(-1), /接近真实倾向|未达标/);
  let lie = find(make, (h) => h.tip !== h.prediction);
  play(lie, 'readtip');
  if (lie.log.at(-1).includes('识局成立')) assert.match(lie.log.at(-1), /故意误导/);
  const sneak = find(
    (seed) => {
      const x = make(seed);
      play(x, 'sneak0');
      return x;
    },
    (x) => x.bacSneak && !x.pending,
  );
  assert.equal(sneak.shown[0], false);
  assert.equal(sneak.shown[1], false);
  assert.equal(sneak.bacSneak.side, 0);
  assert.match(sneak.log.at(-1), /侧牌角：暗牌(是|不是)零点牌/);
  const caught = find(
    (seed) => {
      const x = start({
        game: 'bac',
        seed,
        npc: '叶岚',
        variant: 'hidden',
        skills: { 稳手: 3, 交涉: 0 },
        npcReady: false,
        npcCall: true,
      });
      play(x, 'sneak1');
      return x;
    },
    (x) => x.pending?.kind === 'counter',
  );
  play(caught, 'backoff');
  assert.equal(caught.shown[1], false);
  assert.equal(caught.exposure, 1);
  const fin = start({
    game: 'bac',
    seed: 3,
    npc: '陈遇',
    variant: 'hidden',
    skills: { 稳手: 3, 识局: 3 },
    npcReady: false,
    final: true,
  });
  assert.ok(!ids(fin).some((id) => ['readtip', 'sneak0', 'sneak1'].includes(id)));
}
{
  const txStart = (seed) =>
    play(
      start({
        game: 'tx',
        seed,
        npc: '许算盘',
        variant: 'hidden',
        skills: { 稳手: 3, 识局: 3, 交涉: 2 },
        npcReady: true,
        npcCall: false,
      }),
      'check',
    );
  const readable = find(txStart, (h) => ids(h).includes('readbet'));
  const knownBluff = readable.npcBluff;
  play(readable, 'readbet');
  if (readable.log.at(-1).includes('识局成立'))
    assert.match(readable.log.at(-1), knownBluff ? /虚张声势/ : /真牌施压/);

  const tellState = find(
    (seed) => {
      const x = start({
        game: 'tx',
        seed,
        npc: '许算盘',
        variant: 'hidden',
        skills: { 稳手: 3 },
        npcReady: false,
        npcCall: false,
      });
      return x;
    },
    (x) => ids(x).includes('tell'),
  );
  play(tellState, 'tell');
  assert.ok(tellState.deceptionUsed);
  assert.ok([0, 0.2].includes(tellState.playerPressure));

  // 找到同 RNG、同下注下，压力 0.2 与 0 会导致 NPC 不同响应，证明欺骗进入了决策而非纯文本。
  const pressureCase = find(
    (seed) => {
      const a = start({
        game: 'tx',
        seed,
        npc: '许算盘',
        variant: 'hidden',
        skills: { 稳手: 3 },
        npcReady: false,
        npcCall: false,
      });
      play(a, 'tell');
      if (a.playerPressure !== 0.2) return a;
      const bet = ids(a).find((id) => id.startsWith('bet'));
      if (!bet) return a;
      const b = clone(a);
      b.playerPressure = 0;
      play(a, bet);
      play(b, bet);
      a._different = a.done !== b.done || a.theirs !== b.theirs || a.phase !== b.phase;
      return a;
    },
    (x) => x._different,
  );
  assert.equal(pressureCase._different, true);

  const caught = find(
    (seed) => {
      const x = start({
        game: 'tx',
        seed,
        npc: '周岑',
        variant: 'hidden',
        skills: { 稳手: 3, 交涉: 0 },
        npcReady: false,
        npcCall: true,
      });
      play(x, 'tell');
      return x;
    },
    (x) => x.pending?.kind === 'counter',
  );
  assert.deepEqual(ids(caught).sort(), ['backoff', 'countercall'].sort());
  const fin = start({
    game: 'tx',
    seed: 4,
    npc: '陈遇',
    variant: 'hidden',
    skills: { 稳手: 3, 识局: 3 },
    npcReady: false,
    final: true,
  });
  assert.ok(!ids(fin).some((id) => ['readbet', 'tell'].includes(id)));
}
// 每副七张牌都穷举 21 种五张组合，检验直接评分的踢脚与选牌。
for (let seed = 0; seed < 2000; seed++) {
  const seven = start({ game: 'tx', seed }).deck.slice(0, 7);
  let best = 0;
  for (let i = 0; i < 6; i++)
    for (let j = i + 1; j < 7; j++) {
      best = Math.max(best, poker(seven.filter((_, k) => k !== i && k !== j)).weight);
    }
  assert.equal(poker(seven).weight, best);
}

// 乐彩收益边界：固定选边与机械信息策略都不能形成高额稳定正收益。
{
  function bacPolicyEV(opts, policy, samples = 12000) {
    let total = 0;
    for (let seed = 0; seed < samples; seed++) {
      const h = start({ game: 'bac', seed, stake: 5, npc: '梁祺', npcReady: false, ...opts });
      policy(h);
      assert.ok(h.done);
      total += h.delta;
    }
    return total / (samples * 5);
  }
  const fixedBanker = bacPolicyEV({ variant: 'normal' }, (h) => play(h, 'pick0'));
  const fixedPlayer = bacPolicyEV({ variant: 'normal' }, (h) => play(h, 'pick1'));
  const scanFollow = bacPolicyEV({ variant: 'normal' }, (h) => {
    play(h, 'scan0');
    play(h, h.log.at(-1).includes('偏向停牌') ? 'pick0' : 'pick1');
  });
  const openFollow = bacPolicyEV({ variant: 'open' }, (h) => {
    play(h, 'inspect0');
    play(h, h.log.at(-1).includes('偏向停牌') ? 'pick0' : 'pick1');
  });
  const advancedFollow = bacPolicyEV({ variant: 'advanced' }, (h) => {
    play(h, 'peek0');
    play(h, h.log.at(-1).includes('偏向停牌') ? 'pick0' : 'pick1');
  });
  assert.ok(Math.abs(fixedBanker) < 0.03 && Math.abs(fixedPlayer) < 0.03);
  assert.ok(scanFollow < 0.05 && openFollow < 0.06 && advancedFollow < 0.08);

  let tipTotal = 0,
    readTotal = 0,
    sneakTotal = 0,
    samples = 12000;
  for (let seed = 0; seed < samples; seed++) {
    let h = start({
      game: 'bac',
      seed,
      stake: 5,
      npc: '梁祺',
      variant: 'hidden',
      skills: { 识局: 3, 稳手: 3, 交涉: 3 },
    });
    play(h, 'pick' + h.tip);
    tipTotal += h.delta;

    h = start({
      game: 'bac',
      seed,
      stake: 5,
      npc: '梁祺',
      variant: 'hidden',
      skills: { 识局: 3, 稳手: 3, 交涉: 3 },
    });
    play(h, 'readtip');
    let pick = h.tip,
      line = h.log.at(-1);
    if (line.includes('识局成立') && line.includes('故意误导')) pick = 1 - h.tip;
    play(h, 'pick' + pick);
    readTotal += h.delta;

    h = start({
      game: 'bac',
      seed,
      stake: 5,
      npc: '梁祺',
      variant: 'hidden',
      skills: { 识局: 3, 稳手: 3, 交涉: 3 },
    });
    play(h, 'sneak0');
    if (h.pending) play(h, 'backoff');
    pick = 1;
    if (h.shown[0]) {
      const m = view(h).topLabel.match(/· (\d) 点/);
      if (m && Number(m[1]) >= 6) pick = 0;
    }
    play(h, 'pick' + pick);
    sneakTotal += h.delta;
  }
  assert.ok(tipTotal / (samples * 5) < 0.04);
  assert.ok(readTotal / (samples * 5) < 0.06);
  assert.ok(sneakTotal / (samples * 5) < 0.05);
}
// 4 张牌 24,000 次洗牌；再跑跨游戏、跨变体的合法动作与存档回放。
const counts = new Map(),
  randomState = { rng: 56789 };
for (let i = 0; i < 24000; i++) {
  const cards = [1, 2, 3, 4];
  shuffle(randomState, cards);
  const key = cards.join('');
  counts.set(key, (counts.get(key) || 0) + 1);
}
const chi = [...counts.values()].reduce((n, k) => n + (k - 1000) ** 2 / 1000, 0);
assert.equal(counts.size, 24);
assert.ok(chi < 41.6);
const games = ['bj', 'bac', 'tx'],
  variants = ['normal', 'advanced', 'open', 'hidden'];
const guests = [
  ['叶岚', '季禾', '陈遇'],
  ['梁祺', '程夏', '陆小满'],
  ['陈遇', '许算盘', '周岑'],
];
let turns = 0,
  chooser = 123;
const seen = new Set();
for (let seed = 0; seed < 10000; seed++) {
  const g = seed % 3,
    npc = guests[g][Math.floor(seed / 12) % 3];
  const opts = {
    game: games[g],
    variant: variants[seed % 4],
    stake: [5, 10, 20][Math.floor(seed / 36) % 3],
    seed,
    npc,
    tools: equipped,
    level: 1 + (Math.floor(seed / 108) % 3),
    skills: { 稳手: 2, 识局: 3 },
    npcReady: seed % 7 !== 0,
  };
  if (g === 2 && seed % 5 < 2) opts.cap = opts.stake === 5 ? 4 : 7;
  let h = start(opts);
  if (g === 2) assert.equal(h.cap, opts.stake === 20 ? 20 : opts.cap || opts.stake);
  const replay = start(opts);
  for (let i = 0; !h.done; i++) {
    assert.ok(i < 60, '手牌未能终止');
    const before = JSON.stringify(h),
      v = view(h);
    act(h, 'invalid');
    assert.equal(JSON.stringify(h), before);
    assert.equal(v.delta, 0);
    assert.equal(v.result, '');
    assert.ok(v.actions.length);
    assert.equal(new Set(v.actions.map((a) => a.id)).size, v.actions.length);
    assert.ok(!v.log.some((s) => s.startsWith('复盘：')));
    chooser = (Math.imul(chooser, 1664525) + 1013904223) >>> 0;
    const id = v.actions[Math.floor((chooser / 4294967296) * v.actions.length)].id;
    seen.add(id);
    h = clone(h);
    act(h, id);
    act(replay, id);
    turns++;
    assert.deepEqual(all(h).sort(), base);
    if (g === 2) assert.ok(h.mine <= h.cap && h.theirs <= h.cap);
  }
  assert.deepEqual(h, replay);
  const v = view(h);
  assert.deepEqual(v.actions, []);
  assert.ok(v.result);
  assert.equal(v.npcUsed, h.npcUsed);
  assert.equal(v.called, h.called);
  assert.equal(v.npcCalled, h.npcCalled);
  assert.ok(Number.isInteger(v.delta) && Math.abs(v.delta) <= (h.cap || h.stake));
  if (g === 2) assert.equal(h.mine, h.theirs);
  act(h, 'stand');
  assert.deepEqual(h, replay);
}
assert.ok(turns >= 10000);
console.log(
  `通过：10,000 手牌，${turns} 次合法动作，${seen.size} 种动作 ID；牌张守恒、存档重放与结算检查通过。`,
);
console.log(`4 张牌洗牌 24,000 次，24 种排列，χ²=${chi.toFixed(2)}。`);
