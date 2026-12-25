'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
global.window = global;
for (const name of [
  'balance',
  'story',
  'bonds',
  'economy',
  'cards',
  'game',
  'save',
  'ui/bookmarks',
  'ui/reading',
])
  require(`../src/${name}.js`);
const { Game, Bookmarks, Reading, Save } = global;
const key = 'invitation.bookmark.1.';
function setup() {
  const data = new Map([[Save.key, 'auto']]);
  Object.defineProperty(global, 'localStorage', {
    configurable: true,
    value: { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => data.set(k, v) },
  });
  return data;
}
test('手动书签彼此独立，离席备份可互换，自动档不受影响', () => {
  const data = setup(),
    s = Game.init();
  for (const id of ['1', '2', '3']) {
    s.day = Number(id);
    assert.ok(Bookmarks.write(id, s));
  }
  assert.ok(Bookmarks.write('previous', s));
  const previous = Bookmarks.read('previous');
  assert.ok(Bookmarks.write('previous', Bookmarks.read('1').state));
  assert.equal(previous.state.day, 3);
  assert.equal(Bookmarks.read('previous').state.day, 1);
  assert.deepEqual(
    ['1', '2', '3'].map((id) => Bookmarks.read(id).state.day),
    [1, 2, 3],
  );
  assert.equal(data.get(Save.key), 'auto');
});
test('三种牌局的书签均保留实牌、牌序与剩余体力', () => {
  setup();
  for (const game of ['bj', 'tx', 'bac']) {
    const s = Game.init();
    assert.ok(Game.start(s, Game.table('邱工', game, '常规')));
    assert.ok(Bookmarks.write('1', s));
    const saved = Bookmarks.read('1').state;
    assert.deepEqual(saved.match, JSON.parse(JSON.stringify(s.match)));
    assert.equal(saved.energy, s.energy);
  }
});
test('受损书签和写入空间不足不会覆盖旧进度', () => {
  const data = setup(),
    s = Game.init();
  for (const partial of [
    { day: 0 },
    { hall: '未知' },
    { chips: null },
    { story: {} },
    { match: { npc: '邱工' } },
    { energy: -1 },
    { econ: null },
  ]) {
    data.set(key + '1', JSON.stringify({ version: 1, at: 1, state: { ...s, ...partial } }));
    assert.equal(Bookmarks.read('1'), null);
  }
  for (const bad of ['{', JSON.stringify({ version: 2, at: 1, state: s })]) {
    data.set(key + '1', bad);
    assert.equal(Bookmarks.read('1'), null);
  }
  assert.ok(Bookmarks.write('1', s));
  global.localStorage.setItem = () => {
    throw Error('quota');
  };
  assert.equal(Bookmarks.write('1', { ...s, day: 7 }), false);
  assert.equal(Bookmarks.read('1').state.day, 1);
  assert.equal(data.get(Save.key), 'auto');
});
test('复盘只画公开牌，不推测未见底牌或直接断言动机；兼容旧记录', () => {
  const seen = [];
  const ui = {
    btn: () => '',
    portrait: () => '',
    card: (c) => {
      seen.push(c);
      return c;
    },
    sign: String,
  };
  const h = {
    day: 1,
    game: 'tx',
    npc: '庄师傅',
    hall: '港湾',
    log: ['过牌', '复盘：故意说了另一边。'],
  };
  assert.match(Reading.recap(h, ui), /想不起全貌/);
  h.snapshot = { top: ['?', '?'], bottom: ['8♠', '9♣'] };
  const page = Reading.recap(h, ui);
  assert.match(page, /过牌/);
  assert.doesNotMatch(page, /故意说了另一边/);
  assert.deepEqual(seen, ['?', '?', '8♠', '9♣']);
});
