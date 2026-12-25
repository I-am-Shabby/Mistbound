'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const browser = {};
new Function('window', fs.readFileSync(require.resolve('../src/cards.js'), 'utf8'))(browser);
const { start, view, act } = browser.Cards;
const copy = (h) => JSON.parse(JSON.stringify(h));
const ids = (h) => view(h).actions.map((a) => a.id);
function play(h, ...moves) {
  for (const id of moves) {
    assert.ok(ids(h).includes(id), `${id} 不在 ${ids(h)}`);
    act(h, id);
  }
  return h;
}
function find(make, condition) {
  for (let seed = 0; seed < 3000; seed++) {
    const h = make(seed);
    if (h && condition(h)) return h;
  }
  assert.fail('找不到指定的固定种子场景');
}
const hand = (game, seed, opts = {}) =>
  start({ game, seed, variant: 'hidden', skills: { 稳手: 3, 交涉: 3, 识局: 3 }, ...opts });
function finish(h) {
  for (let i = 0; i < 20 && !h.done; i++) {
    const choices = ids(h);
    play(
      h,
      choices.find((id) => ['check', 'call', 'pass', 'stand', 'pick0', 'show0'].includes(id)) ||
        choices[0],
    );
  }
  assert.ok(h.done);
  return h;
}

test('21 点：未见牌风险不偷读庄家暗牌；偷看不改牌序，和暗压共用一次机会', () => {
  const h = find(
    (seed) => hand('bj', seed, { npcCall: false }),
    (h) => ids(h).includes('skim') && play(copy(h), 'skim').peeked,
  );
  const before = copy(h),
    other = copy(h);
  [other.top[1], other.deck[0]] = [other.deck[0], other.top[1]];
  assert.deepEqual(view(other), view(h));
  assert.match(view(h).hint, /\/49 张/);
  play(h, 'skim');
  assert.deepEqual(h.deck, before.deck);
  assert.equal(h.peeked, h.deck.at(-1));
  assert.ok(view(h).hint.includes(h.peeked));
  assert.ok(!ids(h).includes('skim'));
  play(h, 'hit');
  assert.equal(h.bottom[2], before.deck.at(-1));
  assert.equal(h.peeked, undefined);
  if (!h.done && ids(h).includes('stand')) play(h, 'stand');
  assert.ok(!ids(h).includes('sleight'));
  const advanced = hand('bj', 0, { variant: 'advanced' });
  assert.deepEqual(view(advanced).top, advanced.top);
  assert.match(view(advanced).hint, /\/48 张|已到 21/);
});

test('21 点：同一封存动作，执行骰不同不影响 NPC 的指认决定；叫穿前不加点', () => {
  const h = find(
    (seed) => play(hand('bj', seed), 'stand'),
    (h) => ids(h).includes('sleight') && play(copy(h), 'sleight').pending?.effect.active,
  );
  const other = copy(h);
  other.skills.稳手 = 0;
  play(h, 'sleight');
  play(other, 'sleight');
  assert.equal(h.npcCalled, other.npcCalled);
  assert.ok(h.concealed);
  assert.equal(h.plus, 0);
  assert.deepEqual(ids(h), ['countercall', 'backoff']);
  play(h, 'backoff');
  assert.equal(h.plus, 0);
  assert.equal(h.exposure, 1);
  finish(h);
  assert.ok(Math.abs(h.delta) <= h.stake);
});

test('百家乐：复原错窗保留已见两张；确证无需掷骰，不能重复偷看已知牌', () => {
  const h = find(
    (seed) => hand('bac', seed),
    (h) => h.trace?.proof,
  );
  const i = h.window,
    zone = i === 0 ? 'top' : 'bottom',
    rng = h.rng,
    deck = h.deck.slice();
  assert.equal(view(h)[zone][1], '?');
  play(h, 'accuse' + i, 'confirm');
  assert.deepEqual(view(h)[zone], h[zone]);
  assert.match(view(h)[zone + 'Label'], /待补|停牌/);
  assert.ok(!ids(h).includes('sneak' + i));
  assert.equal(h.rng, rng);
  assert.deepEqual(h.deck, deck);
  assert.ok(h.called && !h.npcCalled);
});

test('百家乐：先反制后揭牌；未出结果前不泄露暗牌、复盘或 NPC 骰面', () => {
  const make = (seed) => play(hand('bac', seed, { npc: '梁祺', stake: 10 }), 'sneak0');
  for (const win of [true, false]) {
    const h = find(
      make,
      (h) => h.pending?.effect.active && (play(copy(h), 'countercall').exposure === 0) === win,
    );
    assert.equal(view(h).top[1], '?');
    assert.equal(h.shown[0], false);
    assert.ok(!view(h).log.some((x) => /复盘：|梁祺·识局 D16/.test(x)));
    assert.match(view(h).hint, /罚 5 枚/);
    const safe = play(copy(h), 'backoff');
    assert.equal(safe.exposure, 1);
    assert.equal(view(safe).top[1], '?');
    const replay = play(copy(h), 'countercall');
    play(h, 'countercall');
    assert.deepEqual(h, replay);
    assert.equal(h.exposure, win ? 0 : 5);
    assert.equal(h.shown[0], false);
    assert.equal(!!h.bacSneak, win);
    assert.ok(h.npcCalled && !h.called && !ids(h).includes('sneak1'));
    const baseline = copy(h);
    baseline.exposure = 0;
    play(baseline, 'pick0');
    play(h, 'pick0');
    assert.equal(h.delta, Math.max(-10, baseline.delta - (win ? 0 : 5)));
    assert.ok(view(h).log.some((x) => x.includes('梁祺·识局 D16')));
    const settled = copy(h);
    act(h, 'countercall');
    assert.deepEqual(h, settled);
  }
});

test('辨口风和读注最多一次，成功只揭示已锁定的意图，不透露牌面或直接判胜', () => {
  for (const lied of [true, false]) {
    const h = find(
      (seed) => hand('bac', seed),
      (h) =>
        (h.tip !== h.prediction) === lied &&
        play(copy(h), 'readtip').log.at(-1).includes('识局成立'),
    );
    const prior = view(h);
    play(h, 'readtip');
    assert.equal(view(h).log.at(-1).includes('故意误导'), lied);
    assert.deepEqual(view(h).top, prior.top);
    assert.deepEqual(view(h).bottom, prior.bottom);
    assert.ok(!ids(h).includes('readtip') && !h.done);
    const t = find(
      (seed) => play(hand('tx', seed), 'check'),
      (t) =>
        ids(t).includes('readbet') &&
        t.npcBluff === lied &&
        play(copy(t), 'readbet').log.at(-1).includes('识局成立'),
    );
    const before = view(t);
    play(t, 'readbet');
    assert.equal(view(t).log.at(-1).includes('虚张声势'), lied);
    assert.deepEqual(view(t).top, before.top);
    assert.ok(!t.done && !ids(t).includes('readbet'));
    assert.ok(!ids(t).some((id) => id.startsWith('accuse')));
  }
});

test('德州：假动作只作用在下一笔主动下注，跨街过牌不会误消耗', () => {
  const h = find(
    (seed) => play(hand('tx', seed, { npcCall: false, stake: 10 }), 'tell'),
    (h) => h.playerPressure && ids(play(copy(h), 'check')).some((id) => id.startsWith('bet')),
  );
  play(h, 'check');
  assert.ok(h.playerPressure);
  assert.ok(!ids(h).includes('talk'));
  play(
    h,
    ids(h).find((id) => id.startsWith('bet')),
  );
  assert.equal(h.playerPressure, 0);
  finish(h);
  assert.equal(h.log.filter((s) => s.includes('用上了强牌假动作')).length, 1);
});

test('德州：放话可取消；报强、诱跟改变 NPC 响应，但不窥视未亮出的底牌', () => {
  const flop = (seed) =>
    play(hand('tx', seed, { variant: 'open', stake: 10, npc: '许算盘' }), 'check');
  const h = find(
    flop,
    (h) =>
      ids(h).includes('talk') &&
      ['strong', 'weak']
        .map((id) => play(copy(h), 'talk', id))
        .filter((t) => t.result.includes('弃牌')).length === 1,
  );
  const prior = copy(h);
  play(h, 'talk', 'cancel');
  assert.deepEqual(h, prior);
  const other = copy(h);
  [other.bottom[0], other.deck[0]] = [other.deck[0], other.bottom[0]];
  for (const t of [h, other]) play(t, 'talk', 'strong');
  assert.equal(h.theirs, other.theirs);
  assert.deepEqual(h.log, other.log);
  assert.ok(!ids(h).includes('talk'));
  finish(h);
  assert.ok(h.log.some((x) => x.startsWith('复盘：') && x.includes('报强')));
  assert.ok(!h.log.some((x) => x.includes('D16')));
});

test('德州：特殊上限内罚筹封顶；普通、终章与 20 枚桌没有额外暗招', () => {
  const h = find(
    (seed) => play(hand('tx', seed, { stake: 5, cap: 4 }), 'tell'),
    (h) => h.pending && play(copy(h), 'countercall').exposure === 3,
  );
  play(h, 'countercall', 'bet3');
  finish(h);
  assert.ok(h.mine <= 4 && h.theirs <= 4 && Math.abs(h.delta) <= 4);
  for (const game of ['bj', 'bac', 'tx'])
    for (const opts of [{ variant: 'normal' }, { final: true }, { stake: 20 }]) {
      const h = hand(game, 0, opts);
      assert.ok(
        !ids(h).some((x) =>
          ['skim', 'sleight', 'readtip', 'sneak0', 'sneak1', 'tell', 'readbet'].includes(x),
        ),
      );
    }
});
