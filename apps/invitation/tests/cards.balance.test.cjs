'use strict';
// node --test tests/cards.balance.test.cjs；同一批种子，和局计入分母。
const { test } = require('node:test');
const assert = require('node:assert/strict');
global.window = global;
require('../src/balance.js');
require('../src/cards.js');
const { Cards } = global;
const opponents = { bj: '林师傅', bac: '张姐', tx: '老吴' };
const samples = 10000;
// h.delta 是玩家净变化。胜率 = 玩家净赢手数 / 全部手数，和局不算赢。

// 只按公开视图操作，不读底牌、牌序、意图或检定结果。
function action(game, v, step, control) {
  if (game === 'bj') return Number(v.bottomLabel.match(/\d+/)[0]) < 17 ? 'hit' : 'stand';
  if (game === 'bac') {
    if (control) return 'pick0';
    const tip = v.log.join('').match(/我看好(庄|闲)/)[1];
    return tip === '庄' ? 'pick0' : 'pick1';
  }
  if (!control && !step) return 'bet1';
  return v.actions.some((a) => a.id === 'call') ? 'call' : 'check';
}
function simulate(game, day, control = false) {
  let wins = 0,
    ties = 0,
    net = 0;
  for (let seed = 0; seed < samples; seed++) {
    const h = Cards.start({ game, npc: opponents[game], ordinary: !!day, day, seed, stake: 5 });
    for (let step = 0; !h.done; step++) {
      assert.ok(step < 20, `未结束：${game} ${day} ${seed}`);
      Cards.act(h, action(game, Cards.view(h), step, control));
    }
    wins += h.delta > 0;
    ties += h.delta === 0;
    net += h.delta;
  }
  return { wins, ties, net };
}
for (const game of Object.keys(opponents)) {
  test(`${opponents[game]}：常规桌配对模拟，玩家胜率前期提升最多，双方仍可赢`, (t) => {
    const old = simulate(game, undefined),
      early = simulate(game, 1),
      late = simulate(game, 4);
    t.diagnostic(
      `${game} 各 ${samples} 手，玩家胜、和、净筹码：${JSON.stringify({ old, early, late })}`,
    );
    for (const r of [old, early, late]) {
      assert.ok(r.wins > samples * 0.25 && samples - r.wins - r.ties > samples * 0.25);
      assert.ok(r.ties > 0);
    }
    for (const r of [early, late]) {
      const gain = ((r.wins - old.wins) * 100) / samples;
      assert.ok(gain >= 1 && gain <= 4, `玩家胜率变化 ${gain} 个百分点，应提升 1–4 个百分点`);
      assert.ok(r.net > old.net, '玩家净筹码也应有所改善');
    }
    assert.ok(early.wins > late.wins, '玩家前 3 天受益最多');
  });
}

test('同种子同起手与余牌；固定选庄、只过牌跟注不因天数改变结果', () => {
  for (const [game, npc] of Object.entries(opponents)) {
    for (let seed = 0; seed < 512; seed++) {
      const old = Cards.start({ game, npc, seed });
      const early = Cards.start({ game, npc, seed, ordinary: true, day: 1 });
      for (const field of ['top', 'bottom', 'deck', 'rng'])
        assert.deepEqual(early[field], old[field]);
      if (game === 'bj') continue;
      for (const h of [old, early]) {
        for (let step = 0; !h.done; step++) {
          assert.ok(step < 20);
          Cards.act(h, action(game, Cards.view(h), step, true));
        }
      }
      assert.equal(early.delta, old.delta);
      assert.deepEqual(early.deck, old.deck);
    }
  }
});

test('普通桌仅硬 16 可随机停牌；不看牌顶，不换牌，原桌与软 16 照常补', () => {
  const start = (seed, ordinary) => Cards.start({ game: 'bj', npc: '林师傅', seed, ordinary });
  const observed = new Set();
  let soft16 = 0,
    stood17 = 0;
  for (let seed = 0; seed < 2000; seed++) {
    const h = start(seed, true);
    const first = h.top.map((c) => c.slice(0, -1));
    const soft = first.includes('A');
    const total = first.reduce((n, f) => n + (f === 'A' ? 11 : Number(f) || 10), 0);
    if (![16, 17, 18].includes(total)) continue;
    const before = h.deck.slice();
    const old = start(seed, false);
    const restored = JSON.parse(JSON.stringify(h));
    Cards.act(h, 'stand');
    Cards.act(old, 'stand');
    Cards.act(restored, 'stand');
    assert.deepEqual(restored, h);
    if (total >= 17) {
      stood17++;
      assert.equal(h.top.length, 2);
      assert.deepEqual(h.deck, before);
      continue;
    }
    assert.ok(old.top.length > 2);
    if (soft) {
      soft16++;
      assert.ok(h.top.length > 2);
      assert.equal(h.top[2], before.at(-1));
      continue;
    }
    const stopped = h.top.length === 2;
    observed.add(stopped);
    assert.equal(h.log.includes('庄家在硬 16 提前停牌。'), stopped);
    if (!stopped) assert.equal(h.top[2], before.pop());
    assert.deepEqual(h.deck, before);
    // 反转测试副本的未知牌堆，庄家仍应做出同一停补决定。
    const counter = start(seed, true);
    counter.deck.reverse();
    Cards.act(counter, 'stand');
    assert.equal(counter.top.length === 2, stopped);
  }
  assert.ok(soft16 && stood17);
  assert.equal(observed.size, 2);
});
