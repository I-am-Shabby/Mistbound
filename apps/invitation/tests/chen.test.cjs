'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
global.window = global;
for (const name of ['balance', 'cards', 'story', 'economy', 'bonds', 'game'])
  require(`../src/${name}.js`);
const { Cards, Game, Story } = global;
const copy = (s) => JSON.parse(JSON.stringify(s));
function sit(s, kind, game) {
  const t = Game.tables(s).find((t) => t.kind === kind);
  assert.ok(t, kind);
  assert.ok(Game.start(s, { ...t, game: game || t.game, stake: 5 }));
}
function settle(s) {
  for (let n = 0; !s.match.settled; n++) {
    assert.ok(n < 25 && s.match.hand);
    const { actions } = Cards.view(s.match.hand);
    const a =
      actions.find((a) => ['stand', 'pick:0', 'check', 'call', 'pass'].includes(a.id)) ||
      actions[0];
    Game.play(s, a.id);
  }
  return Cards.view(s.match.hand);
}
function choose(s, id) {
  assert.ok(Story.choose(s, id || Story.next(s).choices[0].id));
}
function final(game, choice, seed) {
  let s = Game.init();
  s.hall = '天幕';
  s.story.node = 'final';
  s.story.unlocked = true;
  const { energy, chips } = s;
  sit(s, 'final', game);
  const first = settle(s);
  assert.equal(Game.respond(s, 'audit', choice), false);
  Game.advance(s);
  s = copy(s);
  assert.equal(s.match.hand, null);
  const before = copy(s);
  const event = Story.checkpoint(s, s.match);
  assert.ok(event.record.includes(first.result));
  assert.match(
    event.record,
    { bj: /庄家/, bac: /你选.+陈遇选/, tx: /你 · 已投.+陈遇 · 已投/ }[game],
  );
  Game.advance(s);
  Game.play(s, 'stand');
  assert.equal(Game.respond(s, 'show', '陈遇'), false);
  assert.equal(Game.respond(s, 'audit', 'no'), false);
  assert.deepEqual(s, before);
  assert.ok(Game.respond(s, 'audit', choice));
  assert.equal(Game.respond(s, 'audit', choice), false);
  const audit = s.story.finalAudit;
  assert.equal(audit.choice, choice);
  assert.ok(s.history[0].log.at(-1).includes(audit.record));
  assert.ok(Cards.view(s.match.hand).log.includes(audit.reply));
  if (game === 'tx' && choice !== 'consent') {
    for (const act of ['stand', 'accusepoint', 'confirm']) Game.play(s, act);
    assert.ok(s.match.settled && s.match.hand.called);
    assert.equal(s.match.hand.trace.cancelled, seed === 2);
    assert.match(s.match.review, seed === 2 ? /叫穿了.*撤掉/ : /叫穿未成立.*19 点/);
  }
  const second = settle(s);
  if (game !== 'tx') assert.match(s.match.review, second.npcUsed ? /慢了那一拍/ : /没用反拍/);
  else if (!second.called) assert.match(s.match.review, /借了一点/);
  Game.advance(s);
  s = copy(s);
  assert.equal(s.match.hand, null);
  assert.equal(Game.respond(s, 'audit', choice), false);
  assert.equal(Game.respond(s, 'show', 'no'), false);
  assert.ok(Game.respond(s, 'show', '陈遇'));
  assert.equal(Game.respond(s, 'show', '自己'), false);
  settle(s);
  const results = s.match.results.slice();
  Game.advance(s);
  assert.equal(s.match, null);
  assert.equal(s.chips, chips);
  assert.equal(s.energy, energy - 2);
  assert.equal(s.history.length, 3);
  assert.deepEqual(s.story.score.results, results);
  assert.equal(s.story.score.chen, results.filter((x) => x < 0).length);
  assert.match(Story.next(s).body, /赴约成功.*实分.*\n表演分另列：陈遇 \+1/);
  choose(s);
  choose(s);
  assert.equal(s.story.node, 'pact');
  assert.ok(Story.next(s).body.includes(s.story.tablePact.effect));
  return s;
}
for (const game of ['bj', 'bac', 'tx']) {
  test(`${game} 开场：首手三种核对均不能跳过，第二手按实际出招回看，节目分另列`, (t) => {
    let seed;
    t.mock.method(Math, 'random', () => seed / 2 ** 32);
    for (const [id, value] of [
      ['announce', 2],
      ['verify', 3],
      ['consent', 4],
    ]) {
      seed = value;
      const s = final(game, id, seed);
      choose(s, 'pact.keep');
      assert.equal(s.story.tablePact.id, id);
    }
  });
}
test('结尾可改约：两厅复战和三手重演都遵守新习惯，不改主线记录', (t) => {
  t.mock.method(Math, 'random', () => 3 / 2 ** 32);
  const base = final('tx', 'verify', 3);
  for (const id of ['announce', 'verify', 'consent']) {
    const s = copy(base);
    choose(s, id === 'verify' ? 'pact.keep' : 'pact.' + id);
    choose(s, 'rematch.light');
    for (let n = 0; !s.story.ended; n++) {
      assert.ok(n < 5);
      choose(s);
    }
    const { name } = s.story.tablePact;
    assert.ok(Story.objective(s).includes(name));
    assert.equal(s.story.finalAudit.choice, 'verify');
    const main = copy(s.story);
    for (const hall of ['港湾', '天幕']) {
      s.hall = hall;
      assert.ok(
        Game.tables(s)
          .find((x) => x.kind === 'rematch')
          .detail.includes(name),
      );
      sit(s, 'rematch');
      const h = s.match.hand;
      assert.equal(h.variant, hall === '港湾' || id === 'announce' ? 'open' : 'hidden');
      assert.equal(h.npcReady, id !== 'consent');
      const v = settle(s);
      assert.ok(s.history[0].log.some((x) => x.includes(name)));
      if (id === 'verify') {
        assert.ok(s.history[0].log.at(-1).includes(v.result));
        assert.match(s.match.checkSlip, /核对单.*净额/);
        // 德州反拍是合法诈唬，不造叫穿目标；模拟本场已有叫穿记录，验证下手资格刷新。
        s.match.called = true;
      }
      Game.advance(s);
      if (id === 'verify') assert.equal(s.match.hand.call, true);
      if (id === 'consent') assert.equal(s.match.hand.npcReady, true);
      settle(s);
      Game.advance(s);
    }
    sit(s, 'replay', 'tx');
    settle(s);
    Game.advance(s);
    assert.equal(s.match.hand.variant, id === 'announce' ? 'open' : 'hidden');
    settle(s);
    Game.advance(s);
    assert.ok(Game.respond(s, 'show', '自己'));
    settle(s);
    Game.advance(s);
    assert.deepEqual(copy(s.story), { ...main, pactSeen: 3 });
  }
});
