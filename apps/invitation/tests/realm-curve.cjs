'use strict';
// 同种子配对。只看公开视图；平局计入分母，净收益按实际结算。
const assert = require('node:assert/strict');
global.window = global;
require('../src/balance.js');
require('../src/cards.js');
const { Cards } = global;
const count = Number(process.argv[2] || 10000);
const stake = Number(process.argv[3] || 5);
const day = Number(process.argv[4] || 8);
assert.ok(Number.isInteger(count) && count > 0 && [5, 10, 20].includes(stake));
function action(v, game) {
  const has = (id) => v.actions.some((a) => a.id === id);
  if (game === 'bj') {
    if (has('escape')) return 'escape';
    if (has('pass')) return 'pass';
    if (has('stand'))
      return v.log.at(-1).includes('立刻爆牌。') ||
        parseInt(v.bottomLabel.match(/(\d+) 点/)[1]) >= 17
        ? 'stand'
        : 'hit';
  }
  if (game === 'bac') {
    if (has('deal')) return 'deal';
    if (has('window0')) return 'window0';
    if (v.top[1] !== '?') return parseInt(v.topLabel.match(/(\d+) 点/)[1]) >= 6 ? 'pick0' : 'pick1';
    const cue = (c) => (/^[6-9]/.test(c) ? Number(c[0]) : 0);
    return cue(v.top[0]) >= cue(v.bottom[0]) ? 'pick0' : 'pick1';
  }
  if (game === 'tx')
    return has('skip') ? 'skip' : has('call') ? 'call' : has('bet1') ? 'bet1' : 'check';
  throw Error(JSON.stringify(v));
}
function play(game, hell, echo, seed) {
  const h = Cards.start({
    game,
    hell,
    npc: '红背',
    stake,
    seed,
    day,
    ordinary: true,
    realmTable: true,
    variant: 'hidden',
    npcReady: false,
    echo,
    tools: ['一点余地', '双窗试听', '半张名片'],
  });
  for (let i = 0; i < 32; i++) {
    const v = Cards.view(h);
    if (v.done) {
      assert.ok(Math.abs(v.delta) <= stake);
      return v.delta;
    }
    const id = action(v, game);
    if (!v.actions.some((a) => a.id === id)) assert.fail(JSON.stringify(v.actions));
    Cards.act(h, id);
  }
  throw Error('未能结算');
}
const rows = [];
for (const hell of [false, true])
  for (const game of ['bj', 'bac', 'tx']) {
    let previous = 0;
    for (const echo of [0, 1, 2, 3]) {
      let wins = 0,
        ties = 0,
        total = 0;
      for (let seed = 0; seed < count; seed++) {
        const delta = play(game, hell, echo, seed);
        wins += Number(delta > 0);
        ties += Number(delta === 0);
        total += delta;
      }
      rows.push({
        厅: hell ? '地狱' : '天堂',
        game,
        echo,
        胜率: ((100 * wins) / count).toFixed(2),
        和率: ((100 * ties) / count).toFixed(2),
        净收益: (total / count).toFixed(3),
      });
      if (process.argv.includes('--check') && echo)
        assert.ok(stake === 20 ? wins === previous : wins > previous, JSON.stringify(rows));
      previous = wins;
    }
  }
console.log(
  `第 ${day} 晚 · 每组 ${count} 手 · ${stake} 枚档。普通客，只使用余光带来的选项，德州主动下小注。`,
);
console.table(rows);
