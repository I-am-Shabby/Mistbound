'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
global.window = global;
for (const mod of ['balance', 'cards', 'story', 'economy', 'bonds', 'game'])
  require('../src/' + mod + '.js');
const { Cards, Game, Balance } = global;
const { start, act, view } = Cards;
const clone = (h) => JSON.parse(JSON.stringify(h));
function find(npc, check, options = {}) {
  for (let seed = 0; seed < 1000; seed++) {
    const h = start({
      game: options.game || Game.guests[npc][0],
      npc,
      seed,
      variant: 'hidden',
      ...options,
    });
    if (check(h)) return h;
  }
  assert.fail(`找不到测试场景：${npc}`);
}
function concealed(h) {
  const v = view(h);
  assert.equal(v.npcReveal, null);
  assert.equal(v.npcUsed, false);
  assert.ok(!JSON.stringify(v).includes(Game.guests[h.npc][1]));
  assert.ok(
    !v.log.some(
      (line) => line.startsWith('复盘：') || (line.startsWith(h.npc) && line.includes('D16：')),
    ),
  );
}

test('桌卡藏招预告不含原招名，明招仍公开；旧存档开场白脱敏，保留合规提示', () => {
  for (const [npc, [game, move]] of Object.entries(Game.guests)) {
    const t = Game.table(npc, game, move, { variant: 'hidden' });
    const pub = Game.publicAbility(t);
    assert.equal(pub.move, '');
    assert.ok(pub.text && !JSON.stringify(pub).includes(move));
    assert.equal(Game.publicAbility({ ...t, variant: 'open' }).move, move);
    assert.equal(t.title, move);
    const h = find(npc, (h) => !h.trace?.proof);
    concealed(h);
    assert.ok(!h.log.join('').includes(move));
    if (npc === '陈遇')
      h.log.push(
        '牌风：陈遇通常用中等尺寸连续施压，偶尔用反拍改变节奏。',
        '陈遇可在翻牌或转牌反拍。合法诈唬不能叫穿。',
      );
    if (npc === '叶岚') h.log.push('叶岚停牌后可借一点，最高 21。');
    const before = clone(h);
    concealed(h);
    if (game === 'tx') assert.match(view(h).log.join(''), /合法诈唬不能叫穿/);
    assert.deepEqual(h, before);
  }
});

test('叶岚封存：假动作、失手、有效但未确证均不提前亮招，结算如实区分', () => {
  for (const outcome of [null, 'failed', 'applied']) {
    const h = find('叶岚', (h) => {
      act(h, 'stand');
      return (
        h.phase === 'challenge' &&
        !h.trace.proof &&
        (h.npcUsed ? (h.trace.active ? 'applied' : 'failed') : null) === outcome
      );
    });
    concealed(h);
    act(h, 'accusepoint');
    assert.match(view(h).hint, /DC 12/);
    concealed(h);
    act(h, 'cancel');
    act(h, 'pass');
    assert.deepEqual(view(h).npcReveal, outcome && { move: '借一点', via: 'review', outcome });
  }
});

test('梁祺：错误指认不算证据；找错位、确证撤销和断点恢复均与真实效果一致', () => {
  const h = find('梁祺', (h) => h.trace.active && !h.trace.proof, { tools: ['找错位'] });
  const wrong = clone(h);
  act(wrong, 'accuse' + (1 - h.window));
  act(wrong, 'confirm');
  concealed(wrong);
  act(h, 'offset' + h.window);
  assert.deepEqual(view(h).npcReveal, { move: '挪一扇窗', via: 'proof', outcome: 'applied' });
  act(h, 'accuse' + h.window);
  assert.match(view(h).hint, /不掷骰/);
  const resumed = clone(h);
  act(resumed, 'confirm');
  assert.deepEqual(view(resumed).npcReveal, {
    move: '挪一扇窗',
    via: 'call',
    outcome: 'cancelled',
  });
  assert.equal(resumed.rng, h.rng);
  act(resumed, 'pick0');
  assert.equal(view(resumed).npcReveal.outcome, 'cancelled');
});

test('程夏只在查到记录后亮招，不公布查看侧；周岑、陈遇仅实际动作后亮招', () => {
  const h = find('程夏', (h) => h.looked, { tools: ['有看过，还是只说过'] });
  concealed(h);
  act(h, 'looked');
  assert.deepEqual(view(h).npcReveal, { move: '一侧复看', via: 'proof', outcome: 'applied' });
  for (const npc of ['周岑', '陈遇']) {
    const h = find(npc, (h) => {
      act(h, 'check');
      return h.npcUsed;
    });
    const v = view(h);
    assert.deepEqual(v.npcReveal, { move: Game.guests[npc][1], via: 'action', outcome: 'applied' });
    assert.ok(!v.actions.some((a) => a.id.startsWith('accuse')));
    assert.ok(!v.log.some((x) => x.startsWith('复盘：')));
    const skipped = find(npc, (h) => {
      act(h, 'check');
      return !h.npcUsed;
    });
    concealed(skipped);
  }
});

test('普通标记独立于姓名，只有正式常规基础桌适配；旧手牌无策略也能恢复', () => {
  const table = Game.table('新牌客', 'bj', '常规', { stake: 5, ordinary: true });
  for (const [game, pattern] of [
    ['bj', /硬 16 可能停牌/],
    ['bac', /也可能反着说/],
    ['tx', /边缘牌也可能弃牌/],
  ]) {
    const t = { ...table, game };
    const { text } = Game.publicAbility(t);
    assert.match(text, pattern);
    const hand = start({ ...t, seed: 42 });
    assert.ok(view(hand).log.join('').includes(text));
    assert.equal(Game.publicAbility({ ...t, mode: 'trial' }).text, '');
    assert.equal(Game.publicAbility({ ...t, ordinary: false }).text, '');
  }
  for (const day of [1, 3, 4, 20]) {
    const s = Game.init();
    s.day = day;
    assert.ok(Game.start(s, table));
    assert.deepEqual(
      s.match.hand.policy,
      day <= 3 ? Balance.opponents.early : Balance.opponents.later,
    );
    const v = view(s.match.hand);
    assert.doesNotMatch(v.log.join(''), /追补|可再补一张/);
    assert.match(v.hint, /硬 16 可能停牌|已到 21 点/);
    delete s.match.hand.policy;
    s.match.hand.log = ['庄家不足 17 必补，软 17 停牌。'];
    const saved = clone(s);
    Game.play(saved, 'stand');
    assert.ok(saved.match.settled);
    assert.doesNotMatch(saved.history[0].log.join(''), /追补一张|硬 16/);
  }
  for (const opts of [
    { ordinary: false },
    { paid: false },
    { kind: 'trial' },
    { kind: 'first' },
    { variant: 'advanced' },
    { variant: 'open' },
    { variant: 'hidden' },
  ]) {
    const s = Game.init();
    assert.ok(Game.start(s, { ...table, ...opts }));
    assert.equal(s.match.hand.policy, undefined);
  }
});

test('history 快照只含独立公开牌面，德州弃牌后仍遮住未亮底牌，保留 npcSeed', () => {
  const s = Game.init();
  const t = Game.table('新牌客', 'tx', '常规', { ordinary: true, stake: 5, npcSeed: 'guest42' });
  assert.ok(Game.start(s, t));
  // 固定一个可弃牌的手牌断点，再从 Game 层执行和结算。
  s.match.hand = find(
    t.npc,
    (h) => {
      act(h, 'check');
      return view(h).actions.some((a) => a.id === 'fold');
    },
    { ...t, day: 1 },
  );
  Game.play(s, 'fold');
  const h = s.match.hand,
    v = view(h),
    entry = s.history[0];
  assert.equal(entry.npcSeed, t.npcSeed);
  assert.deepEqual(entry.snapshot.top, ['?', '?']);
  for (const key of ['top', 'board', 'bottom']) {
    assert.deepEqual(entry.snapshot[key], v[key]);
    assert.notEqual(entry.snapshot[key], h[key]);
  }
  for (const key of [
    'deck',
    'rng',
    'trace',
    'review',
    'prediction',
    'npcBluff',
    'pending',
    'policy',
  ])
    assert.ok(!(key in entry.snapshot));
  assert.deepEqual(clone(entry), entry);
});
