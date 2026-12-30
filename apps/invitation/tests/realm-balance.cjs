'use strict';
// 单独运行：node apps/invitation/tests/realm-balance.cjs [每组晚数，默认 10000]
// 每一组都用同一批种子。只模拟首晚普通客基础桌，不改存档或游戏规则。
const assert = require('node:assert/strict');
global.window = global;
require('../src/balance.js');
require('../src/cards.js');
require('../src/realms.js');
const { Cards, Balance, Realms } = global;
const nights = Number(process.argv[2] ?? 10000);
assert.ok(
  Number.isSafeInteger(nights) && nights >= 1 && nights <= 1000000,
  '晚数应为 1 到 1000000 的整数',
);
const { initialChips: start, minStake: min } = Balance.economy;
const rounds = Math.floor(Realms.dailyEnergy / Balance.energy.regular);
const loss = 5;
assert.deepEqual([start, min, rounds], [60, 5, 6], '首晚配置有变，请先核对模拟口径');
const games = ['bj', 'bac', 'tx'];
const titles = ['21点', '百家乐', '德州', '三桌轮换'];
const rank = (card) => {
  assert.ok(card && card !== '?', '策略只能用明牌');
  return '23456789TJQKA'.indexOf(card.slice(0, -1).replace('10', 'T')) + 2;
};

// 策略只收到公开视图。新手在 17 点停、固定选庄、只过牌跟注。
// 熟手区分软硬点；庄家亮 4–6 时硬 12 起停，亮 2–3 时硬 13 起停。
function blackjack(v, skilled) {
  const n = Number(v.bottomLabel.match(/(\d+) 点/)[1]);
  let stop = 17;
  if (skilled) {
    const up = rank(v.top[0]);
    if (v.bottomLabel.includes('软')) stop = up >= 9 ? 19 : 18;
    else if (up <= 6) stop = up <= 3 ? 13 : 12;
  }
  return n < stop ? 'hit' : 'stand';
}

// 闲庄明牌 6–9 优先选点数大的，其余同档听对方的公开判断。
function baccarat(v, skilled) {
  if (!skilled) return 'pick0';
  const strength = (card) => {
    const n = rank(card);
    return n >= 6 && n <= 9 ? n : 0;
  };
  const gap = strength(v.top[0]) - strength(v.bottom[0]);
  if (gap) return gap > 0 ? 'pick0' : 'pick1';
  const tip = v.log.join('').match(/我看好(庄|闲)/);
  assert.ok(tip, '找不到公开选边提示');
  return tip[1] === '庄' ? 'pick0' : 'pick1';
}

// 熟手翻前小注，翻后用口袋对子或击中公共牌的底牌下注。
// 无对、无同花听牌且跟注超过跟后底池的 1/4 时弃牌；不把公共对子当作手牌贡献。
function holdem(v, skilled, step) {
  const has = (id) => v.actions.some((a) => a.id === id);
  if (skilled && step === 0 && has('bet1')) return 'bet1';
  if (skilled && v.board.length) {
    const [a, b] = v.bottom.map(rank);
    const pair = a === b || v.board.some((c) => rank(c) === a || rank(c) === b);
    if (pair && has('check') && has('bet1')) return 'bet1';
    if (!pair && has('call')) {
      const cards = v.bottom.concat(v.board);
      const flush = v.bottom.some(
        (c) => cards.filter((p) => p.at(-1) === c.at(-1)).length >= (v.board.length === 5 ? 5 : 4),
      );
      const cost = Number(v.actions.find((a) => a.id === 'call').label.match(/\d+/)[0]);
      const pot = Number(v.boardLabel.match(/底池 (\d+)/)[1]);
      if (!flush && 3 * cost > pot) return 'fold';
    }
  }
  return has('call') ? 'call' : 'check';
}

const strategies = { bj: blackjack, bac: baccarat, tx: holdem };
function play(game, skilled, seed, stake) {
  const hand = Cards.start({
    game,
    npc: '红背',
    ordinary: true,
    realmTable: true,
    day: 1,
    variant: 'normal',
    seed,
    stake,
  });
  for (let step = 0; step < 32; step++) {
    const v = Cards.view(hand);
    if (v.done) {
      assert.ok(
        Number.isInteger(v.delta) && Math.abs(v.delta) <= stake,
        `${game} ${seed} 结算越界`,
      );
      return v.delta; // 只取已结算的净变动，不另扣入场筹码。
    }
    const id = strategies[game](v, skilled, step);
    assert.ok(
      v.actions.some((a) => a.id === id),
      `${game} ${seed} 非法操作 ${id}`,
    );
    Cards.act(hand, id);
  }
  assert.fail(`${game} ${seed} 未能在 32 步内结算`);
}

// 按相同顺序重放每晚的普通桌净变动。首遇放在第一手普通局后：
// 占一手：5 手普通局加一次固定损失；额外扣：保留 6 手普通局，另计一次固定损失。
// 跌破 5 枚即停止，10 枚档余额不足时改打 5 枚档。没有假定破产后能继续下注。
function night(rows, preferred, encounter) {
  let chips = start;
  const count = rounds - Number(encounter === 'replace');
  for (let i = 0; i < count && chips >= min; i++) {
    const stake = chips >= preferred ? preferred : min;
    chips += rows[i][stake];
    if (i === 0 && encounter !== 'none') chips -= loss;
    assert.ok(chips >= 0, '本金不可为负');
  }
  return chips;
}

function tally() {
  return { total: 0, bankrupt: 0, lowest: Infinity };
}
function record(t, chips) {
  t.total += chips;
  t.bankrupt += Number(chips < min);
  t.lowest = Math.min(t.lowest, chips);
}
const rate = (n, count) => ((100 * n) / count).toFixed(3) + '%';
const mean = (t) => (t.total / nights).toFixed(3);
function simulate(skilled) {
  const groups = titles.flatMap((title, index) =>
    [5, 10].map((stake) => ({
      title,
      index,
      stake,
      wins: 0,
      ties: 0,
      net: 0,
      base: tally(),
      replace: tally(),
      extra: tally(),
    })),
  );
  for (let n = 0; n < nights; n++) {
    // 不同牌型、不同手各自有种子；换打法、档位或首遇场景不会更换普通局的牌序。
    const rows = games.map((game, g) =>
      Array.from({ length: rounds }, (_, i) => {
        const seed = 3 * (n * rounds + i) + g;
        return { 5: play(game, skilled, seed, 5), 10: play(game, skilled, seed, 10) };
      }),
    );
    rows.push(Array.from({ length: rounds }, (_, i) => rows[(n + i) % games.length][i]));
    for (const g of groups) {
      const series = rows[g.index];
      // 单手统计固定档位、全样本，不剔除亏完本金之后的牌序；首晚统计另按可用余额截断。
      for (const row of series) {
        const delta = row[g.stake];
        g.net += delta;
        g.wins += Number(delta > 0);
        g.ties += Number(delta === 0);
      }
      const base = night(series, g.stake, 'none');
      const replace = night(series, g.stake, 'replace');
      const extra = night(series, g.stake, 'extra');
      if (g.stake === min) {
        assert.equal(extra, base - loss);
        assert.ok(replace >= start - rounds * min && extra >= min);
      }
      record(g.base, base);
      record(g.replace, replace);
      record(g.extra, extra);
    }
  }
  const hands = nights * rounds;
  return groups.map((g) => ({
    打法: skilled ? '熟手' : '新手',
    桌: g.title,
    档: g.stake,
    胜率: rate(g.wins, hands),
    和率: rate(g.ties, hands),
    每手净赚: (g.net / hands).toFixed(4),
    常规余款: mean(g.base),
    占一手余款: mean(g.replace),
    加扣余款: mean(g.extra),
    常规破产: rate(g.base.bankrupt, nights),
    占一手破产: rate(g.replace.bankrupt, nights),
    加扣破产: rate(g.extra.bankrupt, nights),
    加扣后最低: g.extra.lowest,
  }));
}

console.log(
  `每组 ${nights} 晚，首晚 ${start} 枚、${rounds} 手。破产指余额不足 ${min} 枚，含最后一手。`,
);
console.log('单手胜率以全部手数为分母；余款为首晚结束时的平均筹码。10 枚桌不够入场就改打 5 枚桌。');
console.log(
  '常规：6 手普通局。占一手：5 手普通局和首遇。加扣：6 手普通局外再算首遇。首遇按最多亏 5 枚计。',
);
console.table([...simulate(false), ...simulate(true)]);
console.log(
  '只测首日普通基础桌，不含委托、道具、成长、储蓄、教学或回本。熟手按固定经验打牌，并非最优策略。',
);
console.log(
  '三桌轮换复用同批结果，每晚轮换首桌。首遇只估算损失，不验证剧情。5 枚档加扣后理论最低仍有 25 枚。',
);
