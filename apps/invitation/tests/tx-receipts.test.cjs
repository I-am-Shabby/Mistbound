'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
global.window = global;
require('../src/cards.js');
require('../src/game.js');
const { Cards, Game } = global;

function play(seed, actions, variant = 'normal') {
  const h = Cards.start({ game: 'tx', npc: '邱工', stake: 5, seed, variant });
  for (const id of actions) {
    const ids = Cards.view(h).actions.map((a) => a.id);
    assert.ok(ids.includes(id), `seed=${seed}: ${id} 不在 ${ids} 中`);
    Cards.act(h, id);
  }
  assert.equal(Cards.view(h).done, true);
  return h;
}

function receipt(h, paid = true) {
  return Game.settlementBreakdown({ paid, stake: h.stake }, h, Cards.view(h));
}

function checkPaid(h, expected) {
  const bill = receipt(h);
  assert.deepEqual(bill, { paid: true, penalty: 0, refund: 0, ...expected });
  assert.equal(bill.returned, bill.potReturn + bill.refund);
  assert.equal(bill.returned - bill.invested - bill.penalty, bill.net);
}

test('底注 1、开注 4 后对手弃牌：退 4 与匹配底池 2 分列，原投入仍为 5', () => {
  const h = play(0, ['bet4']);
  assert.equal(h.showdown, false);
  assert.equal(h.mine, 1);
  assert.equal(h.theirs, 1);
  assert.equal(h.txRefund, 4);
  assert.equal(h.txPenalty, undefined);
  const expected = { invested: 5, refund: 4, potReturn: 2, returned: 6, net: 1, outcome: 'win' };
  checkPaid(h, expected);
  checkPaid({ ...h, log: [] }, expected);
});

test('旧手牌仅凭退款日志还原投入，不把整手上限当作实际投入', () => {
  const h = play(0, ['bet1']);
  assert.ok(h.log.includes('退还你未被跟上的 1 枚。'));
  delete h.txRefund;
  checkPaid(h, { invested: 2, refund: 1, potReturn: 2, returned: 3, net: 1, outcome: 'win' });
});

test('玩家弃牌：未跟上的加注退给对手，玩家明确的零退款优先于日志', () => {
  const h = play(6, ['bet1', 'fold']);
  assert.equal(h.txRefund, 0);
  assert.ok(h.log.includes('退还邱工未被跟上的 2 枚。'));
  const expected = { invested: 2, potReturn: 0, returned: 0, net: -2, outcome: 'loss' };
  checkPaid(h, expected);
  checkPaid({ ...h, log: ['退还你未被跟上的 2 枚。'] }, expected);
  delete h.txRefund;
  checkPaid(h, expected);
});

for (const [seed, label, potReturn, net, outcome] of [
  [8, '赢牌', 10, 5, 'win'],
  [1, '输牌', 0, -5, 'loss'],
  [165, '平分', 5, 0, 'tie'],
]) {
  test(`摊牌${label}：只有匹配底池返还，没有弃牌退款`, () => {
    const h = play(seed, ['bet4']);
    assert.equal(h.showdown, true);
    assert.equal(h.txRefund, undefined);
    checkPaid(h, { invested: 5, potReturn, returned: potReturn, net, outcome });
  });
}

test('暗招实扣抵消净赢，不冲减底池返还：新版无需文案，旧版从日志和结果还原', () => {
  const h = play(5, ['tell', 'backoff', 'bet4'], 'hidden');
  assert.equal(h.txPenalty, 1);
  assert.equal(h.txRefund, 4);
  const expected = {
    invested: 5,
    refund: 4,
    potReturn: 2,
    returned: 6,
    penalty: 1,
    net: 0,
    outcome: 'tie',
  };
  checkPaid({ ...h, log: [], result: '和局' }, expected);
  delete h.txRefund;
  delete h.txPenalty;
  checkPaid(h, expected);
});

test('免费场对手弃牌：保留胜负和分差，不计实际投入、退款或返还', () => {
  const h = play(0, ['bet4']);
  assert.deepEqual(receipt(h, false), {
    paid: false,
    invested: 0,
    refund: 0,
    returned: 0,
    net: 1,
    outcome: 'win',
  });
});
