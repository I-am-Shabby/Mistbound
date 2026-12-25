'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
global.window = global;
for (const name of ['balance', 'story', 'economy', 'bonds', 'game']) require(`../src/${name}.js`);
const { Story, Game, Econ, Balance } = global;
const jobs = (s) => Econ.render(s, 'jobs');
const saved = (s) => JSON.parse(JSON.stringify(s));

test('第一晚只托付，第二天开门即可接一次；不占每日名额、不推进主线', () => {
  const s = Game.init();
  const original = saved(s);
  assert.match(Econ.night(s), /明天去委托簿.*末班船/);
  assert.doesNotMatch(Econ.night(s), /天幕/);
  assert.doesNotMatch(jobs(s), /data-econ="ferry"/);
  Econ.click(s, 'ferry');
  assert.deepEqual(s, original);
  Game.nextDay(s);
  delete s.econ.ferryDone; // 已到第二天的旧档
  assert.ok(Econ.ferryReady(s));
  assert.match(jobs(s), /靠窗桌的末班船/);
  const energy = s.energy;
  Econ.click(s, 'ferry');
  assert.equal(Econ.ferryReady(s), false);
  assert.match(Econ.night(s), /接着来/);
  for (const id of [
    'ferry',
    'do:1:0:0',
    'do:1:0:1',
    'do:1:0:1',
    'do:1:1:1',
    'do:1:1:0',
    'do:1:1:0',
    'ferry',
  ])
    Econ.click(s, id);
  assert.equal(s.energy, energy - Balance.energy.commission);
  assert.equal(s.chips, original.chips + Balance.economy.dailyCoins[0]);
  assert.equal(s.econ.invites, 1);
  assert.equal(s.econ.active, null);
  assert.equal(s.econ.ferryDone, true);
  assert.match(Econ.night(s), /赶上船/);
  assert.deepEqual(s.story, original.story);
  s.today = Balance.economy.dailyUnlockHands;
  Econ.click(s, 'daily:2:0');
  assert.equal(s.econ.active.kind, 'daily');
});

test('第二晚未接则过期，已付体力则跨日、读档接续；不覆盖现有委托', () => {
  const s = Game.init();
  Game.nextDay(s);
  s.energy = 0;
  assert.equal(Econ.ferryReady(s), false);
  Econ.click(s, 'ferry');
  assert.equal(s.econ.active, null);
  assert.match(Econ.night(s), /不再接单/);
  const late = saved(s);
  Game.nextDay(late);
  assert.equal(Econ.night(late), '');
  Econ.click(late, 'ferry');
  assert.equal(late.econ.active, null);
  s.energy = Balance.energy.daily;
  s.today = Balance.economy.dailyUnlockHands;
  Econ.click(s, 'daily:2:0');
  Econ.click(s, 'ferry');
  assert.equal(s.econ.active.kind, 'daily');
  for (const id of ['do:1:0:1', 'do:1:1:0', 'ferry', 'do:2:0:1']) Econ.click(s, id);
  const loaded = saved(s);
  Game.nextDay(loaded);
  assert.match(jobs(loaded), /do:2:1:0/);
  Econ.click(loaded, 'do:2:1:0');
  assert.equal(loaded.econ.ferryDone, true);
  assert.equal(loaded.energy, Balance.energy.daily);
});

test('旧档节点、回信和高累计手数不越过第二晚；已解锁旧档不重锁', () => {
  for (const node of ['closing', 'bench', 'roster', 'practice', 'program', 'ticket']) {
    const s = Game.init();
    s.port = s.regular = 20;
    Object.assign(s.story, { node, firstDay: 1, replyDay: 1 });
    for (const day of [1, 2]) {
      s.day = day;
      assert.equal(Story.next(s), null);
      assert.doesNotMatch(Story.objective(s) + Econ.night(s), /天幕|座牌|20\/10/);
      for (const id of ['closing.go', 'ticket.go', 'reply.go', 'midbeat.go'])
        assert.equal(Story.choose(s, id), false);
      assert.equal(s.story.node, node);
    }
    Game.nextDay(s);
    assert.equal(Story.choose(s, 'reply.go'), !['closing', 'bench', 'roster'].includes(node));
    assert.equal(s.story.node, node);
    if (node === 'closing') assert.match(Story.next(s).body, /天幕/);
    if (node === 'ticket') assert.ok(Story.choose(s, 'ticket.go'));
  }
  const s = Game.init();
  s.day = 2;
  s.story.node = 'sky';
  s.hall = '天幕';
  assert.equal(Story.next(s), null);
  s.story.unlocked = true;
  assert.ok(Story.next(s));
  assert.equal(Econ.night(s), '');
  assert.equal(Econ.ferryReady(s), false);
});

test('第二天旧档已扣费的陪练和范叔牌局先结清，不被到期回信冲掉', () => {
  for (const [node, games, next] of [
    ['practice', ['bj', 'tx'], 'fan'],
    ['fan', ['bj'], 'chip'],
  ]) {
    const s = Game.init();
    s.day = 2;
    Object.assign(s.story, { node, replyDay: 2 });
    s.match = { kind: node };
    assert.equal(Story.next(s).kind, node);
    assert.ok(
      Story.finish(
        s,
        node,
        games,
        games.map(() => 0),
      ),
    );
    s.match = null;
    assert.equal(s.story.node, next);
    assert.equal(Story.next(s), null);
    Game.nextDay(s);
    assert.ok(Story.choose(s, 'reply.go'));
    assert.equal(s.story.node, next);
    assert.equal(Story.choose(s, 'reply.go'), false);
  }
});

test('班表、陪练甚至看到交牌对白也不开放换厅相关委托、预约和商店', () => {
  const s = Game.init();
  Object.assign(s, { day: 4, port: 10, regular: 10, chips: 200, visitor: '周岑' });
  Object.assign(s.story, { known: true, practiced: true, node: 'ticket' });
  Object.assign(s.econ, {
    tickets: 1,
    invites: 1,
    seen: ['周岑'],
    tried: ['tx'],
    pinned: 'tx',
    lights: true,
  });
  const snapshot = saved(s);
  assert.match(Story.next(s).body, /天幕/);
  assert.doesNotMatch(
    jobs(s) + Econ.render(s, 'shop'),
    /天幕|双面座牌|两厅|周岑|轮换专项|claim:seat|buy:rotation|try:tx|practice:tx|pin:tx/,
  );
  for (const id of ['claim:seat', 'buy:rotation', 'book:周岑', 'try:tx', 'practice:tx', 'pin:tx'])
    Econ.click(s, id);
  assert.deepEqual(s, snapshot);
  assert.ok(Story.choose(s, 'ticket.go'));
  assert.match(jobs(s), /claim:seat/);
  assert.match(jobs(s), /周岑/);
  assert.match(Econ.render(s, 'shop'), /buy:rotation/);
});

test('第三天不跳过初见、港湾五手与初见后的营业日', () => {
  const s = Game.init();
  s.day = 3;
  assert.equal(Story.next(s), null);
  assert.doesNotMatch(Story.objective(s), /天幕|班表/);
  s.story.node = 'closing';
  s.story.firstDay = 2;
  s.port = 4;
  assert.equal(Story.next(s), null);
  assert.doesNotMatch(Story.objective(s), /天幕|班表/);
  s.story.firstDay = 3;
  s.port = 5;
  assert.equal(Story.next(s), null);
  assert.doesNotMatch(Story.objective(s), /天幕|班表/);
  Game.nextDay(s);
  assert.match(Story.next(s).body, /天幕/);
});

test('委托题头按原 task 与 id 取专属开场；不重复到下一题，不为末班船套普通牌桌台词', () => {
  const s = Game.init();
  s.today = Balance.economy.dailyUnlockHands;
  Econ.click(s, 'daily:1:0');
  const bare = jobs(s);
  require('../src/openings.js');
  const { Openings } = global;
  try {
    for (const task of [
      'rescue',
      'stop',
      'count',
      'hint',
      'side',
      'pot',
      'probe',
      'show',
      'raise',
    ]) {
      for (const id of [1, 2]) {
        Object.assign(s.econ.active, { task, id });
        const line = Openings.line(s, s.econ.active);
        assert.ok(line && jobs(s).includes(line));
        assert.ok(jobs(saved(s)).includes(line));
        s.econ.active.step = 1;
        assert.ok(!jobs(s).includes(line));
        s.econ.active.step = 0;
      }
    }
    const next = Game.init();
    Game.nextDay(next);
    Econ.click(next, 'ferry');
    const ferry = jobs(next);
    const ferryLine = Openings.line(next, next.econ.active);
    assert.match(ferryLine, /末班船/);
    assert.ok(ferry.includes(ferryLine));
    global.Openings = { line: () => '' };
    const silent = jobs(next);
    delete global.Openings;
    assert.equal(silent, jobs(next));
    assert.equal(ferry.replace('<p>' + ferryLine + '</p>', ''), silent);
    Object.assign(s.econ.active, { task: 'stop', id: 1 });
    assert.equal(jobs(s), bare);
  } finally {
    delete global.Openings;
  }
});
