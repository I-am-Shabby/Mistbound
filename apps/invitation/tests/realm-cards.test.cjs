'use strict';
// 文件名按专项验收约定保留，独立运行：node --test apps/invitation/tests/realm-cards.cjs
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const w = {};
for (const name of ['balance', 'cards', 'save']) {
  const src = fs.readFileSync(require.resolve(`../src/${name}.js`), 'utf8');
  new Function('window', src)(w);
}
const { start, act, view } = w.Cards;
const ids = (h) => view(h).actions.map((a) => a.id);
const cards = (h) => [...h.deck, ...h.board, ...h.top, ...h.bottom, ...h.discard].sort();
const pack = cards(start({ game: 'bj', seed: 0 }));
function deal(game, bottom, top, next = [], opts = {}) {
  const h = start({ game, hell: true, npc: '空椅', seed: 0, ...opts });
  const reserved = [...bottom, ...top, ...next];
  h.bottom = bottom.slice();
  h.top = top.slice();
  h.deck = [...pack.filter((c) => !reserved.includes(c)), ...next.slice().reverse()];
  assert.deepEqual(cards(h), pack);
  return h;
}
function reload(hand, interrupted = false) {
  const store = new Map();
  const storage = {
    getItem: (key) => store.get(key),
    setItem: (key, value) => store.set(key, value),
    removeItem: (key) => store.delete(key),
  };
  const state = { match: { hand } };
  w.Save.commit(storage, 'test', state);
  if (interrupted) w.Save.begin(storage, 'test', state);
  const saved = w.Save.load(storage, 'test', () => ({}));
  assert.equal(saved.status.recovered, interrupted);
  assert.deepEqual(saved.state.match.hand, hand);
  assert.deepEqual(view(saved.state.match.hand), view(hand));
  return saved.state.match.hand;
}
function play(h, ...actions) {
  for (const id of actions) {
    assert.ok(ids(h).includes(id), `${id} not in ${ids(h)}`);
    const other = reload(h, true);
    act(h, id);
    act(other, id);
    assert.deepEqual(other, h);
    assert.deepEqual(cards(h), pack);
  }
  return h;
}
function reject(h, ...actions) {
  const before = structuredClone(h);
  for (const id of actions) act(h, id);
  assert.deepEqual(h, before);
}

test('仅布尔 true 启用新规则；原档、关闭和未传参数状态一致，发牌随机数一致', () => {
  for (const game of ['bj', 'bac', 'tx']) {
    for (const variant of ['normal', 'advanced', 'open', 'hidden']) {
      const args = { game, variant, seed: 317 };
      const old = start(args);
      assert.ok(!('hell' in old));
      for (const hell of [false, null, 1, 'true']) assert.deepEqual(start({ ...args, hell }), old);
      reject(old, 'transfer', 'deal', 'stop0', 'stop1');
      const h = reload(start({ ...args, hell: true }));
      assert.equal(h.hell, true);
      for (const key of ['top', 'bottom', 'deck', 'rng']) assert.deepEqual(h[key], old[key]);
    }
  }
});

test('硬 12–20 可转送；暗牌和牌顶不影响动作提示，能退牌也能接牌', () => {
  const round = (seed) => deal('bj', ['7♦', '9♥'], ['K♥', '9♠'], ['K♣'], { seed });
  const h = round(0);
  assert.deepEqual(view(h), view(deal('bj', ['7♦', '9♥'], ['K♥', '3♣'], ['2♠'])));
  assert.deepEqual(view(h).top, ['K♥', '?']);
  assert.doesNotMatch(JSON.stringify(view(h)), /9♠|K♣/);
  play(h, 'transfer');
  assert.equal(h.delta, -5);
  assert.equal(h.bottom.at(-1), 'K♣');
  assert.match(h.log.join(''), /退牌 D16：11/);
  const accepted = play(round(2), 'transfer');
  assert.equal(accepted.delta, 5);
  assert.equal(accepted.top.at(-1), 'K♣');
  assert.match(accepted.log.join(''), /退牌 D16：2 /);
  reject(accepted, 'transfer', 'hit');
  for (const pair of [
    ['A♣', '8♠'],
    ['5♣', '6♠'],
    ['A♣', 'K♠'],
  ])
    reject(deal('bj', pair, ['4♦', 'K♥']), 'transfer');
  for (const pair of [
    ['6♣', '6♠'],
    ['K♣', 'Q♠'],
  ])
    assert.ok(ids(deal('bj', pair, ['4♦', 'K♥'])).includes('transfer'));
});

test('转送后不能再送，不占点片和叫穿；庄家安全收牌不掷骰', () => {
  const h = deal('bj', ['K♠', '8♦'], ['9♠', '6♠'], ['3♣'], {
    variant: 'open',
    tools: ['一点余地'],
    npcReady: false,
  });
  const rng = h.rng;
  play(h, 'transfer');
  assert.equal(h.rng, rng);
  assert.equal(h.phase, 'point');
  assert.equal(h.used, '');
  assert.equal(h.call, true);
  reject(h, 'transfer', 'hit');
  assert.equal(play(h, 'point').delta, 5);
});

test('百家乐先锁边再亮补牌灯，不亮暗牌、牌顶或点数；不能改选或反复干预', () => {
  for (const stake of [5, 10, 20]) {
    const h = deal('bac', ['3♥', '5♥'], ['2♠', 'A♥'], ['6♠'], { stake });
    reject(h, 'stop0', 'deal');
    play(h, 'pick1');
    assert.deepEqual(ids(h), ['deal', 'stop0']);
    assert.deepEqual(view(h).top, ['2♠', '?']);
    assert.deepEqual(view(h).bottom, ['3♥', '?']);
    assert.doesNotMatch(JSON.stringify(view(h)), /5♥|A♥|6♠/);
    const sameLights = deal('bac', ['3♥', '4♣'], ['2♠', '2♥'], ['8♣'], { stake });
    assert.deepEqual(view(play(sameLights, 'pick1')), view(h));
    reject(h, 'pick0', 'scan1', 'stop1');
    const unchanged = play(reload(h), 'deal');
    assert.equal(unchanged.delta, -stake);
    assert.equal(play(h, 'stop0').delta, stake - stake / 5);
    assert.equal(h.deck.at(-1), '6♠');
    assert.equal(h.used, '');
    reject(h, 'stop1', 'stop0', 'deal');
  }
});

test('双方待补只拦一侧；和局付费，亏损与暗招处罚合计不超过底注', () => {
  const h = play(deal('bac', ['3♥', 'K♥'], ['2♠', 'A♥'], ['Q♠', '6♠']), 'pick0');
  assert.deepEqual(ids(h), ['deal', 'stop0', 'stop1']);
  for (const action of ['stop0', 'stop1']) {
    const copy = play(reload(h), action);
    assert.equal(copy.delta, -1);
    assert.equal(copy.deck.at(-1), '6♠');
  }
  const loss = deal('bac', ['3♥', '5♥'], ['2♠', 'A♥'], ['6♠']);
  loss.exposure = 3;
  assert.equal(play(loss, 'pick0', 'stop0').delta, -5);
  assert.match(loss.result, /拦牌实扣 0 枚/);
  const final = deal('bac', ['3♥', '5♥'], ['2♠', 'A♥'], ['6♠'], { final: true });
  play(final, 'pick' + final.prediction);
  assert.ok(final.done && final.delta === 0);
  assert.ok(play(deal('bac', ['3♥', '5♥'], ['4♣', '4♥']), 'pick1').done);
});

function tx(bottom, top, board, options = {}) {
  const h = deal('tx', bottom, top, board, options);
  h.board = board.map(() => h.deck.pop());
  h.street = h.board.length ? h.board.length - 2 : 0;
  return h;
}

test('同牌序：普通桌三条赢，地狱桌 A 当 1 比小；顺子、同花均不计', () => {
  const cards = [
    ['A♠', '2♥'],
    ['K♠', 'K♦'],
    ['3♣', '4♥', '7♠', '9♣', 'K♥'],
  ];
  const low = play(tx(...cards), 'check');
  assert.equal(low.delta, 1);
  assert.match(low.result, /7·4·3·2·A/);
  const high = play(tx(...cards, { hell: false }), 'check');
  assert.equal(high.delta, -1);
  assert.match(high.result, /三条/);
  const wheel = tx(['A♣', '2♣'], ['5♦', '6♥'], ['3♣', '4♣', '5♣', '9♠', 'Q♠']);
  play(wheel, 'check');
  assert.equal(wheel.delta, 1);
  assert.match(wheel.result, /5·4·3·2·A/);
  const pair = tx(['2♠', '2♦'], ['Q♣', 'Q♥'], ['A♠', 'A♦', 'A♥', '3♣', '3♠']);
  play(pair, 'check');
  assert.equal(pair.delta, 1);
  assert.match(pair.result, /两对 2·2·A·A·3/);
  const full = tx(['2♠', '2♦'], ['Q♣', 'Q♥'], ['A♠', 'A♦', 'A♥', '2♣', '2♥']);
  play(full, 'check');
  assert.equal(full.delta, -1);
  assert.match(full.result, /葫芦 A·A·A·2·2/);
});

test('公牌 5、4、3、2、A 必平：AI 不开注、不弃牌、不再加注；全下也一样', () => {
  const board = ['A♣', '3♠', '2♥', '5♦', '4♣'];
  for (const npc of ['陈遇', '许算盘', '空椅']) {
    const h = tx(['9♠', '8♣'], ['J♥', 'J♦'], board, { npc });
    h.deck.push(h.board.pop());
    h.street = 2;
    play(h, 'check');
    assert.ok(ids(h).includes('check'));
    assert.equal(h.theirs, 1);
    assert.deepEqual(view(h).top, ['?', '?']);
    for (const choice of ['check', 'bet1', 'bet4']) {
      const ended = play(reload(h), choice);
      assert.ok(ended.done && ended.showdown);
      assert.equal(ended.delta, 0);
      assert.match(ended.result, /平分底池/);
      assert.doesNotMatch(ended.log.join(''), /皇家同花顺/);
    }
  }
});

test('AI 不读玩家暗牌或牌堆：翻前到河牌同一可见信息下回应相同；弃牌不翻底牌', () => {
  const board = ['A♣', '3♠', '2♥', '5♦', 'K♣'];
  for (const len of [0, 3, 4, 5]) {
    for (const seed of [0, 1, 47, 121]) {
      const run = (bottom) => {
        const h = tx(bottom, ['J♥', '9♦'], board.slice(0, len), { seed });
        if (len) h.myShow = 0;
        const before = h.log.length;
        play(h, 'bet1');
        const decision = h.log[before + 1];
        assert.match(decision, /^(空椅跟|退还你未被跟上)/);
        return decision;
      };
      assert.deepEqual(run(['8♦', '4♥']), run(['8♦', 'Q♥']));
    }
  }
  const h = tx(['2♦', '3♦'], ['A♥', 'Q♠'], board, { cap: 4 });
  h.theirs = 4;
  play(h, 'fold');
  assert.deepEqual(view(h).top, ['?', '?']);
  assert.equal(h.delta, -1);
  assert.doesNotMatch(JSON.stringify(view(reload(h))), /A♥|Q♠/);
  assert.match(h.log.join(''), /退还空椅未被跟上的 3 枚/);
});

// 独立参照：枚举七选五，按每组出现次数、同组点数依次比较。
function reference(cards) {
  let best = Infinity;
  for (let i = 0; i < 7; i++) {
    for (let j = i + 1; j < 7; j++) {
      const counts = new Map();
      cards.forEach((card, k) => {
        if (k === i || k === j) return;
        const face = card.slice(0, -1);
        const n = { A: 1, J: 11, Q: 12, K: 13 }[face] || Number(face);
        counts.set(n, (counts.get(n) || 0) + 1);
      });
      const sorted = [...counts].sort(([a, n], [b, m]) => m - n || b - a);
      // 所有可成牌型的次数序列各不相同；右补零固定次数段宽度。
      const type = sorted
        .map(([, n]) => n)
        .join('')
        .padEnd(5, '0');
      const score = sorted.reduce((v, [r]) => v * 15 + r, Number(type)) * 15 ** (5 - sorted.length);
      best = Math.min(best, score);
    }
  }
  return best;
}

test('600 副完整牌序：对照七选五穷举，包含公牌独占、重复点数和踢脚', () => {
  for (let seed = 0; seed < 600; seed++) {
    const h = start({ game: 'tx', hell: true, seed });
    h.street = 3;
    h.board = h.deck.splice(-5);
    const diff = reference(h.top.concat(h.board)) - reference(h.bottom.concat(h.board));
    act(h, 'check');
    assert.equal(h.delta, Math.sign(diff), `seed=${seed}`);
  }
});

test('四类桌、三个档位：内存存档往返，手法窗口、牌张守恒和亏损上限', () => {
  const tools = ['一点余地', '再抽一次', '双窗试听', '一面完整的窗', '半张名片'];
  for (const game of ['bj', 'bac', 'tx']) {
    for (const variant of ['normal', 'advanced', 'open', 'hidden']) {
      for (let seed = 0; seed < 24; seed++) {
        const stake = [5, 10, 20][seed % 3];
        let h = start({ game, hell: true, variant, stake, seed, tools, level: 2, ordinary: true });
        for (let turn = 0; !h.done && turn < 32; turn++) {
          const all = ids(h).filter((a) => a !== 'cancel');
          assert.ok(all.length);
          const id = all[(turn + seed) % all.length];
          h = play(h, id);
          if (!h.done && game === 'bj' && !h.stood && variant !== 'advanced')
            assert.equal(view(h).top[1], '?');
          if (game === 'tx' && !h.showdown)
            assert.deepEqual(
              view(h).top,
              h.top.map((c, i) => (i === h.theirShow ? c : '?')),
            );
          if (game === 'bac' && !h.done)
            for (const [i, zone] of ['top', 'bottom'].entries())
              if (!h.shown[i]) assert.equal(view(h)[zone][1], '?');
        }
        assert.ok(h.done && Math.abs(h.delta) <= stake);
        assert.deepEqual(ids(h), []);
      }
    }
  }
});
