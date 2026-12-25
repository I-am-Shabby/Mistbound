'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
global.window = global;
for (const mod of [
  'balance',
  'cards',
  'story',
  'economy',
  'bonds',
  'game',
  'art/npc-art',
  'openings',
])
  require('../src/' + mod + '.js');
const { Game, NPCArt, Openings } = global;
const classic = '他把外套往椅背上拢了拢。「这儿空着。你平常打什么？」';
const moves = /借一点|留个退路|挪一扇窗|一侧复看|先亮后问|反拍/;
const guest = Game.table('林澜', 'bj', '21 点', { ordinary: true, npcSeed: 'pier|林澜' });

// 只统计公开接口实际能抽到的整句；男女代词、空格和标点差异不算新内容。
function scene(s, t) {
  const text = Openings.line(s, t);
  assert.equal(typeof text, 'string');
  assert.ok(text.length >= 10 && text === text.trim(), text);
  assert.doesNotMatch(text, /[<>\r\n]|undefined|null/);
  assert.equal(text.split('「').length, text.split('」').length, text);
  if (text !== classic) assert.ok((text.match(/[。！？]/g) || []).length <= 2, text);
  if (!s.story.unlocked) assert.doesNotMatch(text, /天幕/);
  if ((t.mode || t.variant) === 'hidden') assert.doesNotMatch(text, moves);
  return text.replace(/[他她]/g, '某').replace(/[\p{P}\s]/gu, '');
}

test('真实随机姓名：基础桌三种牌各 68 条，头像代词不扩充计数，四种模式互不混用', () => {
  const s = Game.init();
  const normal = new Set();
  const all = new Set();
  const byGame = { bj: new Set(), bac: new Set(), tx: new Set() };
  const hair = new Set();
  for (let i = 0; i < 1024; i++) {
    s.castSeed = String(i);
    for (const t of Game.tables(s).filter((t) => t.ordinary)) {
      assert.ok(!NPCArt.special.has(t.npc));
      assert.equal(t.npcSeed, 'pier|' + t.npc);
      const p = NPCArt.profile(t.npcSeed);
      const female = ['updo', 'wave', 'bob', 'braid'].includes(p.hair);
      for (const mode of ['normal', 'open', 'hidden', 'trial']) {
        const card = { ...t, mode };
        const text = Openings.line(s, card);
        if (/[他她]/.test(text)) hair.add(p.hair);
        assert.doesNotMatch(text, female ? /他/ : /她/);
        assert.doesNotMatch(text, /邱工|陆小满|许算盘|陈遇|外套/);
        const key = scene(s, card);
        all.add(key);
        if (mode === 'normal') {
          normal.add(key);
          byGame[t.game].add(key);
        }
      }
    }
  }
  assert.deepEqual(hair, new Set(NPCArt.pools.hair));
  for (const group of Object.values(byGame)) assert.equal(group.size, 68);
  assert.equal(normal.size, 204);
  assert.equal(all.size, 372);
});

test('常客按专属坐姿取代词，变体、小底池和约练另有各自的文案', () => {
  const s = Game.init();
  const other = new Set();
  for (const [npc, game] of [
    ['邱工', 'bj'],
    ['陆小满', 'bac'],
    ['许算盘', 'tx'],
  ]) {
    const table = Game.table(npc, game, Game.games[game]);
    const special = game === 'tx' ? { kind: 'character' } : { variant: 'advanced' };
    for (let i = 0; i < 256; i++) {
      s.castSeed = String(i);
      for (const opts of [{}, special, { kind: 'bond' }]) {
        const card = { ...table, ...opts };
        assert.doesNotMatch(Openings.line(s, card), npc === '陆小满' ? /他/ : /她/);
        if (card.kind !== 'standard' || card.variant !== 'normal') other.add(scene(s, card));
      }
    }
  }
  assert.equal(other.size, 60);
});

test('刷新、改注、看别桌不重抽，不改档也不消费发牌随机数；复遇和换日轮换', (t) => {
  const s = Game.init();
  const before = structuredClone([s, guest]);
  t.mock.method(Math, 'random', () => assert.fail('开场白不能消耗牌局随机数'));
  const first = Openings.line(s, guest);
  assert.equal(Openings.line(...JSON.parse(JSON.stringify(before))), first);
  assert.equal(Openings.line(s, { ...guest, stake: 10, aid: '帮助' }), first);
  assert.deepEqual([s, guest], before);
  s.history.unshift({ day: s.day, npc: '邱工' });
  assert.equal(Openings.line(s, guest), first);
  // 旧档记录可能没有 npcSeed；试打也算一次碰面。
  s.history.unshift({ day: s.day, npc: guest.npc, paid: false });
  const next = Openings.line(s, guest);
  assert.notEqual(next, first);
  Game.nextDay(s);
  assert.ok(![first, next].includes(Openings.line(s, guest)));
  const voices = new Set();
  for (let i = 0; i < 32; i++) voices.add(scene(s, { ...guest, personalitySeed: i }));
  assert.equal(voices.size, 4);
});

test('陈遇首见沿用原作，未开厅不透出地点；固定人物按场次定句，藏招不引用标题', () => {
  const s = Game.init();
  s.regular = s.port = s.today = 1;
  const first = Game.tables(s).find((t) => t.kind === 'first');
  assert.equal(Openings.line(s, first), classic);
  const final = { ...first, kind: 'final', detail: '天幕' };
  assert.doesNotMatch(Openings.line(s, final), /天幕|外套/);
  s.story.unlocked = true;
  assert.match(Openings.line(s, final), /天幕/);
  const cast = {
    陈遇: 'first practice final replay rematch special hidden bond visit',
    阿绮: 'bond visit',
    范叔: 'fan',
    叶岚: 'visit character hidden special bond',
    季禾: 'visit character hidden special bond',
    梁祺: 'visit character hidden special bond',
    程夏: 'visit hidden bond',
    周岑: 'visit character hidden advanced bond',
  };
  const lines = new Set();
  for (const [npc, kinds] of Object.entries(cast)) {
    for (const key of kinds.split(' ')) {
      const opts =
        key === 'hidden'
          ? { kind: 'visit', variant: 'hidden' }
          : key === 'advanced'
            ? { variant: key }
            : { kind: key };
      const card = Game.table(npc, 'bj', '<借一点>', opts);
      const text = Openings.line(s, card);
      assert.equal(
        Openings.line({ ...s, day: 8, castSeed: '另一档' }, { ...card, npcSeed: '重抽' }),
        text,
      );
      if (key !== 'first') assert.doesNotMatch(text, /外套/);
      lines.add(scene(s, card));
    }
  }
  assert.equal(lines.size, 35);
});

test('按委托 task 和接单 id 取句；末班船专用，未知任务为空，进行中的委托不串桌', () => {
  const s = Game.init();
  const lines = new Set();
  const ordinary = Openings.line(s, guest);
  for (const task of [
    'ferry',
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
      s.econ.active = { task, id };
      const text = Openings.line(s, s.econ.active);
      if (task === 'ferry') assert.match(text, /末班船/);
      assert.equal(Openings.line({ ...s, day: 2 }, { task, id, step: 1 }), text);
      assert.equal(Openings.line(s, guest), ordinary);
      lines.add(scene(s, s.econ.active));
    }
  }
  assert.equal(lines.size, 19);
  for (const task of ['unknown', '', 'toString', '__proto__', undefined])
    assert.equal(Openings.line(s, { task, id: 42 }), '');
});
