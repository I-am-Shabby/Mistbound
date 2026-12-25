const { test } = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');
function load() {
  const c = vm.createContext({ window: null });
  c.window = c;
  vm.runInContext(fs.readFileSync(path.join(__dirname, '../src/wallet.js'), 'utf8'), c);
  return c.Wallet;
}
function state() {
  return {
    day: 2,
    chips: 12,
    reserve: 8,
    match: null,
    econ: { recovery: false, recoveryUsedDay: 0 },
  };
}
test('钱包分层金额与真实经济一致，留存不算可下注本金', () => {
  const W = load(),
    s = state();
  assert.deepEqual(JSON.parse(JSON.stringify(W.summary(s))), {
    available: 12,
    reserve: 8,
    total: 20,
    minimum: 5,
    canPlay: true,
    canRecover: false,
    recoveryUsedToday: false,
  });
  assert.match(W.render(s), /可下注[\s\S]*12[\s\S]*留存本金[\s\S]*8/);
});
test('钱包大厅可存取，牌局中只读锁定', () => {
  const W = load(),
    s = state();
  W.action(s, 'deposit:5');
  assert.deepEqual([s.chips, s.reserve], [7, 13]);
  W.action(s, 'withdraw:1');
  assert.deepEqual([s.chips, s.reserve], [8, 12]);
  s.match = { hand: {} };
  assert.match(W.action(s, 'withdraw:5'), /锁上/);
  assert.deepEqual([s.chips, s.reserve], [8, 12]);
  assert.match(W.render(s), /钱匣锁定/);
});
test('低于门票时只能从留存凑足，不凭空增加', () => {
  const W = load(),
    s = state();
  s.chips = 2;
  s.reserve = 4;
  W.ensure(s);
  assert.equal(W.action(s, 'refill'), '已凑足 5 枚最低门票。');
  assert.deepEqual([s.chips, s.reserve], [5, 1]);
});
test('流水记录限制数量并跟踪筹码与留存', () => {
  const W = load(),
    s = state();
  W.ensure(s);
  s.chips += 3;
  W.sync(s, '赢牌');
  assert.equal(s.wallet.ledger[0].amount, 3);
  assert.equal(s.wallet.ledger[0].label, '赢牌');
  for (let i = 0; i < 20; i++) {
    s.chips++;
    W.sync(s, '测试');
  }
  assert.equal(s.wallet.ledger.length, 12);
});
