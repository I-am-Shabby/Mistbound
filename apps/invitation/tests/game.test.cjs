const { test } = require('node:test');
const assert = require('node:assert/strict');
global.window = global;
for (const mod of ['balance', 'cards', 'story', 'economy', 'bonds', 'game'])
  require('../src/' + mod + '.js');
const { Cards, Game } = global;
function play(s) {
  let steps = 0;
  while (!s.match.settled) {
    const v = Cards.view(s.match.hand);
    assert(++steps < 25);
    const a =
      v.actions.find((a) => ['stand', 'pick:0', 'check', 'call', 'pass'].includes(a.id)) ||
      v.actions[0];
    Game.play(s, a.id);
  }
  const frozen = JSON.stringify(s);
  Game.play(s, 'stand');
  assert.equal(JSON.stringify(s), frozen);
  Game.advance(s);
}
test('发牌前帮助只占第一手，换日与普通牌不补，四手兼容牌补满', () => {
  const s = Game.init();
  const t = Game.table('周岑', 'tx', '先亮后问', {
    regular: false,
    cost: 2,
    count: 2,
    stake: 5,
    variant: 'open',
    aid: '先说今晚打多大',
  });
  Game.start(s, t);
  assert.equal(s.match.hand.cap, 4);
  play(s);
  assert.equal(s.helpWait, 4);
  assert.equal(s.match.hand.cap, 5);
  play(s);
  assert.equal(s.helpWait, 3);
  Game.nextDay(s);
  Game.start(s, { ...Game.tables(s)[0], stake: 5 });
  play(s);
  assert.equal(s.helpWait, 3);
  for (let i = 0; i < 3; i++) {
    Game.start(s, Game.table('邱工', 'bj', '常规', { variant: 'open', stake: 5 }));
    play(s);
  }
  assert.equal(s.helpWait, 0);
});
test('阿绮只能将首手改明，下一手仍有藏招', () => {
  const s = Game.init();
  Game.start(
    s,
    Game.table('叶岚', 'bj', '点片', {
      variant: 'hidden',
      cost: 2,
      count: 2,
      stake: 5,
      aid: '这一手先讲明',
    }),
  );
  assert.equal(s.match.hand.variant, 'open');
  play(s);
  assert.equal(s.match.hand.variant, 'hidden');
  play(s);
  assert.equal(s.helpWait, 3);
});
test('可用本金不足禁止入场，留存不能直接下注', () => {
  const s = Game.init();
  s.reserve = 116;
  s.chips = 4;
  assert(!Game.start(s, { ...Game.tables(s)[0], stake: 5 }));
  assert.equal(s.energy, 10);
  assert.equal(s.match, null);
});

test('结算以净变化判胜负：拿回部分筹码但净亏仍记为输', () => {
  const m = { paid: true, stake: 100 };
  const h = { game: 'tx', mine: 100, stake: 100, log: ['退还你未被跟上的 60 枚。'] };
  const r = Game.settlementBreakdown(m, h, { delta: -60 });
  assert.equal(r.net, -60);
  assert.equal(r.outcome, 'loss');
  assert.ok(r.returned >= 0);
  assert.equal(Game.settlementBreakdown(m, h, { delta: 20 }).outcome, 'win');
  assert.equal(Game.settlementBreakdown(m, h, { delta: 0 }).outcome, 'tie');
});
