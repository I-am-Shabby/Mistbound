'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
global.window = global;
for (const mod of ['balance', 'cards', 'story', 'economy', 'bonds', 'game'])
  require('../src/' + mod + '.js');
const { Game, Balance } = global;
const regulars = (s) =>
  Game.tables(s).filter((t) => t.kind === 'standard' && t.variant === 'normal');
const names = (s) =>
  regulars(s)
    .filter((t) => t.ordinary)
    .map((t) => t.npc);

test('港湾开场保留邱工，三玩法随时可选，陆、许和来访席按已完成常规手数登场', () => {
  const s = Game.init();
  s.castSeed = '早班';
  for (let n = 0; n <= 5; n++) {
    const tables = Game.tables(s);
    const base = regulars(s);
    assert.equal(s.regular, n);
    assert.equal(s.port, n);
    assert.equal(base[0].npc, '邱工');
    assert.deepEqual(new Set(base.map((t) => t.game)), new Set(['bj', 'bac', 'tx']));
    assert.equal(base.length, n < 5 ? 4 : 3);
    assert.ok(names(s).length >= 1);
    if (n < 3)
      assert.deepEqual(
        base.filter((t) => !t.ordinary).map((t) => t.npc),
        ['邱工'],
      );
    if (n === 3) assert.equal(base[1].npc, '陆小满');
    if (n === 4) assert.equal(base[2].npc, '许算盘');
    // 原剧情首场仍在一手后出现，不能挪到来访席解锁时。
    assert.equal(
      tables.some((t) => t.kind === 'first'),
      n > 0,
    );
    assert.equal(tables.find((t) => t.kind === 'visit')?.npc, n < 5 ? undefined : s.visitor);
    const t = base.find((t) => t.ordinary && t.game === 'bj') || base[1];
    assert.ok(Game.start(s, { ...t, stake: 5 }));
    if (t.ordinary) assert.deepEqual(s.match.hand.policy, Balance.opponents.early);
    Game.play(s, t.game === 'bj' ? 'stand' : 'pick0');
    assert.equal(s.history[0].npcSeed, t.npcSeed);
    Game.advance(s);
  }
  assert.equal(s.econ.rotationAt, Balance.economy.rotationHands);
  assert.equal(Game.tables(s).find((t) => t.kind === 'visit').npc, s.visitor);
});

test('姓名独立于发牌和剧情插桌；刷新、读档及无 castSeed 的旧档可复现', (t) => {
  const s = Game.init();
  t.mock.method(Math, 'random', () => assert.fail('排桌不应消耗发牌随机数'));
  for (const seed of [undefined, '码头一号']) {
    if (seed) s.castSeed = seed;
    const saved = JSON.stringify(s);
    const list = Game.tables(s);
    assert.deepEqual(Game.tables(JSON.parse(saved)), list);
    assert.equal(JSON.stringify(s), saved);
    const batch = names(s);
    assert.deepEqual(names({ ...s, port: 1 }), batch);
    for (const change of [{ castSeed: '另一档' }, { day: 2 }, { regular: 1 }, { hall: '天幕' }]) {
      // 比同一位置的普通客，不能只靠人数或桌序变化让断言通过。
      const other = regulars({ ...s, ...change });
      assert.notDeepEqual(
        other.slice(1, 3).map((t) => t.npc),
        batch.slice(0, 2),
      );
    }
  }
});

test('两厅后期仍有普通客；批内不重名、不占剧情名，立绘键只跟姓名走', () => {
  const s = Game.init();
  const pool = new Set();
  for (let seed = 0; seed < 512; seed++) {
    s.castSeed = String(seed);
    for (const [day, regular, hall] of [
      [1, 0, '港湾'],
      [8, 61, '港湾'],
      [9, 62, '天幕'],
    ]) {
      Object.assign(s, { day, regular, hall, port: Math.min(regular, 20) });
      const base = regulars(s);
      assert.equal(new Set(base.map((t) => t.npc)).size, base.length);
      assert.ok(base.some((t) => t.ordinary));
      for (const t of base.filter((t) => t.ordinary)) {
        assert.ok(!Game.names.includes(t.npc) && t.npc !== '范叔');
        assert.equal(t.npcSeed, 'pier|' + t.npc);
        assert.ok(t.paid && t.regular && t.count === 1);
        pool.add(t.npc);
      }
    }
  }
  assert.ok(pool.size > 1500, `只见到 ${pool.size} 个普通姓名`);
});
