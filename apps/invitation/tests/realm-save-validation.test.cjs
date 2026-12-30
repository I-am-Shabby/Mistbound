'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
global.window = global;
for (const name of [
  'balance',
  'cards',
  'story',
  'economy',
  'bonds',
  'wallet',
  'game',
  'ui/bookmarks',
  'realm-story',
  'realm-cast',
  'realm-jobs',
  'realm-growth',
  'realms',
  'realm-economy',
])
  require(`../src/${name}.js`);
const { Bookmarks: B, Realms: R, Game, Story, RealmStory, RealmEconomy, Cards } = global;
const raw = (state) => JSON.stringify({ version: 1, at: 123, state });
function reload(s) {
  const h = s.match?.hand;
  const tag = [s.realm?.scene, s.match?.kind, h?.game, h?.variant, h?.phase, h?.pending?.kind].join(
    '/',
  );
  const before = raw(s);
  assert.equal(B.valid(s), true, tag);
  assert.equal(raw(s), before, '校验不能修改原状态或消耗随机数');
  const slot = B.decode(before);
  assert.deepEqual(slot, JSON.parse(before), tag);
  return slot.state;
}
function reject(s, changes) {
  for (const change of changes) {
    const copy = structuredClone(s);
    change(copy);
    assert.equal(B.valid(copy), false, String(change));
    assert.equal(B.decode(raw(copy)), null, String(change));
  }
}
function step(s, id) {
  const actions = Cards.view(s.match.hand).actions.map((a) => a.id);
  assert.ok(actions.includes(id), `${id} 不在 ${actions} 中`);
  (s.realm ? R.act : Game.play)(s, id);
  return reload(s);
}
function finish(s) {
  for (let i = 0; !s.match.settled; i++) {
    assert.ok(i < 30);
    const actions = Cards.view(s.match.hand).actions.map((a) => a.id);
    const id = ['stand', 'pass', 'pick0', 'deal', 'check', 'call', 'skip'].find((x) =>
      actions.includes(x),
    );
    s = step(s, id ?? actions[0]);
  }
  return s;
}
function dialogue(s, name) {
  assert.equal(s.realm.scene, name);
  for (let i = 0; i < RealmStory.scenes[name].length; i++) {
    s = reload(s);
    assert.equal(s.realm.line, i);
    R.next(s);
  }
  return reload(s);
}
function classic(game, variant, seed) {
  const s = Game.init(),
    npc = '陈遇';
  assert.ok(Game.start(s, Game.table(npc, game, '常规', { variant, stake: 5 })));
  s.match.hand = Cards.start({
    game,
    variant,
    npc,
    seed,
    skills: s.skills,
    tools: [Game.moves[game], Game.items[game]],
  });
  return reload(s);
}

test('受损槽位仍需覆盖确认；无效状态和序列化损坏均不触碰原记录', () => {
  const store = new Map();
  let writes = 0;
  Object.defineProperty(global, 'localStorage', {
    configurable: true,
    value: {
      getItem: (k) => store.get(k) ?? null,
      setItem(k, v) {
        writes++;
        store.set(k, v);
      },
    },
  });
  assert.equal(B.key, 'invitation.bookmark.1.');
  assert.deepEqual(B.ids, ['1', '2', '3', 'previous']);
  assert.equal(B.occupied('1'), false);
  const btn = (id, label, _, disabled) => `${id}:${label}:${disabled}`;
  for (const value of [
    '',
    '{',
    raw({}),
    JSON.stringify({ version: 1, at: '1', state: R.init() }),
  ]) {
    store.set(B.key + '1', value);
    assert.equal(B.read('1'), null);
    assert.equal(B.occupied('1'), true);
    assert.match(B.list(false, btn), /受损.*load:1:读取:true/);
    assert.match(B.list(true, btn), /受损.*write:1:覆盖:false/);
  }
  const s = R.init();
  assert.ok(B.write('1', s));
  const old = store.get(B.key + '1');
  assert.deepEqual(B.read('1'), B.decode(old));
  delete s.realm.level;
  assert.equal(B.write('1', s), false);
  assert.equal(B.write('1', { ...R.init(), toJSON: () => s }), false);
  assert.equal(writes, 1);
  assert.equal(store.get(B.key + '1'), old);
});

test('仅补旧十点夜与余光，缺少整组等级不能迁移；港湾不转为两界', () => {
  for (const limit of [undefined, 10]) {
    const s = R.init();
    s.energy = 9;
    s.realm.energyLimit = limit;
    delete s.realm.level.echo;
    assert.equal(B.valid(s), true);
    assert.equal(s.energy, 9);
    const t = B.decode(raw(s)).state;
    assert.deepEqual([t.energy, t.realm.energyLimit, t.realm.level.echo], [5, 6, 0]);
    reload(t);
    delete s.realm.level;
    assert.equal(B.decode(raw(s)), null);
    R.normalize(s);
    assert.equal(B.valid(s), false);
  }
  const port = Game.init();
  port.prologuePending = true;
  assert.equal('realm' in reload(port), false);
  reject(port, [(s) => s.day++, (s) => (s.prologuePending = 'true'), (s) => s.regular++]);
  delete port.prologuePending;
  assert.ok(Game.start(port, Game.tables(port)[0]));
  const t = finish(reload(port));
  Game.advance(t);
  assert.equal(reload(t).port, 1);
});

test('拒绝损坏的两界结构、场景行号、任务记录与骰面', () => {
  const s = R.init();
  reject(s, [
    (x) => delete x.realm,
    (x) => (x.realm = null),
    (x) => (x.realm.version = 2),
    (x) => delete x.realm.level,
    (x) => (x.realm.level = []),
    (x) => (x.realm.level.echo = null),
    (x) => (x.realm.level.die = 4),
    (x) => delete x.realm.level.mask,
    (x) => (x.realm.energyLimit = null),
    (x) => (x.energy = 7),
    (x) => (x.realm.bag.peek = -1),
    (x) => delete x.realm.bag.redraw,
    (x) => x.realm.total.bj++,
    (x) => x.realm.daily.wins++,
    (x) => delete x.realm.below.tx,
    (x) => (x.realm.record = [{}]),
    (x) => (x.realm.seen = [null]),
    (x) => (x.realm.claimed = []),
    (x) => (x.realm.talked = { 空椅: 2 }),
    (x) => (x.realm.visits = { 空椅: '1' }),
    (x) => (x.realm.subsidy = -1),
    (x) => (x.realm.seed = 1.5),
    (x) => (x.realm.fog = -1),
    (x) => (x.realm.scene = 'constructor'),
    (x) => (x.realm.scene = 'unknown'),
    (x) => (x.realm.line = 1),
    (x) => (x.realm.ending = 'bad'),
    (x) => (x.realm.relic = 1),
    (x) => (x.realm.truth = 'no'),
    (x) => (x.realm.learned = null),
    (x) => (x.prologuePending = true),
    (x) => (x.realm.reply = {}),
    (x) => (x.story.unlocked = 'false'),
    (x) => (x.chips = -1),
    (x) => (x.affinity = { 空椅: 101 }),
    (x) => (x.econ.moves.bj = -1),
    (x) => delete x.skills['交涉'],
    (x) => (x.wallet.ledger = [null]),
    (x) => (x.bonds.people = {}),
    (x) => (x.story.demo = null),
    (x) => (x.saveRevision = -1),
  ]);
  R.scene(s, 'intro');
  reject(s, [(x) => (x.realm.line = RealmStory.scenes.intro.length), (x) => (x.realm.line = -1)]);
  R.scene(s, '');
  RealmEconomy.chat(s, '空椅', 0);
  assert.ok(reload(s).realm.reply);
  reject(s, [
    (x) => (x.realm.reply.result.raw = 0),
    (x) => x.realm.reply.result.total++,
    (x) => (x.realm.reply.result.gain = 10),
  ]);
});

// 模拟已在旧版按累计手数完成的主线；没有新版的 route 也能继续。
function progress(steps = 5) {
  const s = R.init(),
    r = s.realm;
  Object.assign(s, { day: 8, regular: 36, port: 8, hall: '天幕' });
  s.story.unlocked = true;
  Object.assign(r, { scene: '', fog: 3, learned: true, relic: true, truth: steps === 5 });
  r.level.insight = 2;
  r.total = { hands: 36, bj: 18, bac: 9, tx: 9, wins: 12 };
  r.below = { hands: 28, bj: 10, bac: 9, tx: 9, wins: 9 };
  for (let i = 1; i <= steps; i++) r.claimed['story0' + i] = i + 2;
  return s;
}

test('推理记录只接受剧情定义的键及合法日期', () => {
  const s = R.init();
  const ids = ['listen:庄', 'listen:闲', 'route:stop'];
  if (RealmStory.leads) {
    for (const id of [...ids, ...Object.keys(RealmStory.notes).map((n) => 'route:' + n)]) {
      const guess = id.startsWith('listen:');
      const p = progress(guess ? 2 : 5);
      if (guess) assert.ok(R.start(p, 1));
      if (['route:stop', 'route:wait'].includes(id)) assert.ok(R.start(p, 3));
      const days = {
        finger: 3,
        recall: 3,
        call: 4,
        count: 4,
        ear: 5,
        light: 5,
        read: 6,
        bet: 6,
        quiet: 6,
        hold: 7,
        replay: 7,
      };
      p.realm.claimed[id] = days[id.slice(6)] ?? p.day;
      reload(p);
    }
  }
  for (const key of [
    'bad',
    'listen:和',
    'route:unknown',
    'route:constructor',
    ...(RealmStory.leads ? [] : ids),
  ])
    reject(s, [(x) => (x.realm.claimed = { [key]: 1 })]);
  reject(s, [
    (x) => (x.realm.claimed = { 'route:stop': 2 }),
    (x) => (x.realm.claimed = { 'listen:庄': 0 }),
  ]);
});

test('序章逐行与逐步读回：教学、任选首桌、换牌、雾手以及结算后离席', () => {
  for (const seat of [0, 1, 2]) {
    let s = reload(R.init());
    R.scene(s, 'intro');
    s = dialogue(s, 'intro');
    assert.equal(s.match.kind, 'lesson');
    if (seat !== 1) s = step(step(s, 'hit'), 'stand');
    R.leave(s);
    s = dialogue(s, 'lesson');
    assert.ok(R.start(s, seat));
    s = finish(reload(s));
    reject(s, [
      (x) => x.match.receipt.net++,
      (x) => (x.match.settled = false),
      (x) => (x.realm.record[0].log = [null]),
    ]);
    R.leave(s);
    s = dialogue(s, 'trick');
    assert.equal(s.match.kind, 'swap');
    if (seat !== 2) s = finish(step(step(s, 'hit'), seat === 0 ? 'redraw' : 'keep'));
    R.leave(s);
    assert.ok(R.start(s, 0));
    assert.equal(s.match.kind, 'first');
    s = finish(reload(s));
    R.leave(s);
    s = dialogue(s, 'lost');
    assert.equal(s.realm.total.hands, 2);
  }
});

test('两界三种牌桌、三档筹码和终局均能从快照继续到结算', () => {
  for (const hell of [false, true])
    for (const seat of [0, 1, 2, 3])
      for (const stake of [5, 10, 20]) {
        if (seat === 3 && (!hell || stake !== 5)) continue;
        let s = progress();
        if (!hell) {
          s = R.init();
          Object.assign(s, { day: 3, regular: 8, port: 8 });
          Object.assign(s.realm, { scene: '', learned: true, fog: 3 });
          Object.assign(s.realm.total, { hands: 8, bj: 8 });
        }
        s.realm.level.trick = 3;
        s.story.unlocked = hell;
        s.hall = hell ? '天幕' : '港湾';
        assert.ok(R.start(s, seat, stake));
        reject(s, [
          (x) => (x.match.hand = null),
          (x) => (x.match.kind = 'unknown'),
          (x) => (x.match.paid = false),
          (x) => (x.match.hand.hell = !hell),
          (x) => (x.realm.scene = 'film'),
          (x) => (x.match.games = []),
        ]);
        s = finish(reload(s));
        R.leave(s);
        if (seat === 3) {
          s = dialogue(s, 'final');
          assert.equal(s.realm.scene, 'choice');
          R.scene(s, 'refuse');
          s = dialogue(s, 'refuse');
          assert.equal(s.realm.ending, 'refuse');
        }
        reload(s);
      }
});

test('港湾明暗、进阶、普通桌和四类待确认动作可读回并实际执行', () => {
  for (const game of ['bj', 'bac', 'tx'])
    for (const variant of ['normal', 'advanced', 'open', 'hidden'])
      finish(classic(game, variant, 2));
  for (const [game, seed, seq, kind] of [
    ['bj', 9, ['stand', 'conceal'], 'point'],
    ['bj', 66, ['stand', 'sleight'], 'counter'],
    ['bj', 19, ['skim'], 'counter'],
    ['bj', 2, ['stand', 'accusepoint'], 'call'],
    ['bac', 2, ['sneak0'], 'counter'],
    ['bac', 1, ['accuse0'], 'call'],
    ['tx', 3, ['tell'], 'counter'],
    ['tx', 2, ['check', 'skip', 'talk'], 'talk'],
  ]) {
    let s = classic(game, 'hidden', seed);
    for (const id of seq) s = step(s, id);
    assert.equal(s.match.hand.pending.kind, kind);
    reject(s, [
      (x) => (x.match.hand.pending.kind = 'bad'),
      (x) => (x.match.hand.pending = { kind }),
    ]);
    for (const { id } of Cards.view(s.match.hand).actions) finish(step(reload(s), id));
  }
});

test('拒绝不能继续的牌局，不用默认操作菜单掩盖损坏阶段', () => {
  for (const game of ['bj', 'bac', 'tx']) {
    const s = classic(game, 'normal', 42);
    reject(s, [
      (x) => (x.match.hand = null),
      (x) => (x.match.settled = true),
      (x) => (x.match.hand.deck = []),
      (x) => (x.match.hand.deck[1] = x.match.hand.deck[0]),
      (x) => (x.match.hand.top[0] = '?'),
      (x) => (x.match.hand.bottom = []),
      (x) => (x.match.hand.log = [1]),
      (x) => delete x.match.hand.skills,
      (x) => (x.match.hand.rng = -1),
      (x) => (x.match.hand.tools = null),
      (x) => (x.match.hand.review = {}),
      (x) => (x.match.hand.policy = { stand16: 'bad' }),
      (x) => (x.match.hand.exposure = '1'),
      (x) => (x.match.hand.deceptionUsed = 1),
      (x) => (x.match.hand.phase = 'other'),
      (x) => (x.match.hand.pending = { kind: 'point', name: '一点余地' }),
      (x) => (x.match.hand.done = true),
      (x) => (x.match.hand.phase = { bj: 'keep', bac: 'intervene', tx: 'show' }[game]),
    ]);
  }
});

test('港湾范叔开局与终章、重演手间的合法空牌检查点可继续', () => {
  let s = Game.init();
  assert.ok(
    Game.start(s, Game.table('范叔', 'bj', '范叔', { kind: 'fan', paid: false, regular: false })),
  );
  assert.ok(Game.respond(reload(s), 'fan', 'verify'));
  for (const kind of ['final', 'replay']) {
    s = Game.init();
    assert.ok(
      Game.start(
        s,
        Game.table('陈遇', 'bj', '终章', {
          kind,
          count: 3,
          choose: true,
          paid: false,
          regular: false,
          stake: 5,
        }),
      ),
    );
    s = finish(reload(s));
    Game.advance(s);
    if (kind === 'final') {
      s = reload(s);
      assert.ok(Game.respond(s, 'audit', Story.checkpoint(s, s.match).choices[0].id));
    }
    s = finish(reload(s));
    Game.advance(s);
    s = reload(s);
    assert.ok(Game.respond(s, 'show', '收回'));
    finish(reload(s));
  }
});

test('德州旧弃牌书签：只纠正可核对的账单，不重结筹码，不接受半新半旧或损坏字段', () => {
  const s = R.init();
  R.scene(s, '');
  s.chips = 89;
  assert.ok(R.start(s, 2));
  const m = s.match;
  m.hand = Cards.start({ game: 'tx', npc: m.npc, seed: 2 });
  R.act(s, 'bet4');
  assert.equal(s.chips, 90);
  assert.equal(m.receipt.refund, 4);
  const corrected = reload(s).match.receipt;
  reject(s, [
    (x) => x.match.receipt.potReturn++,
    (x) => x.match.hand.txRefund++,
    (x) => (x.match.hand.txPenalty = 1),
    (x) => delete x.match.receipt.potReturn,
  ]);
  delete m.hand.txRefund;
  m.receipt = { paid: true, invested: 1, refund: 4, returned: 2, net: 1, outcome: 'win' };
  const old = raw(s);
  assert.ok(B.valid(s));
  assert.equal(raw(s), old);
  const restored = B.decode(old).state;
  assert.deepEqual(restored.match.receipt, corrected);
  assert.deepEqual(reload(restored), restored);
  assert.equal(restored.chips, 90);
  assert.equal(restored.realm.total.hands, 1);
  reject(s, [
    (x) => x.match.receipt.refund--,
    (x) => x.match.receipt.returned++,
    (x) => x.match.receipt.net++,
    (x) => (x.match.receipt.potReturn = 2),
  ]);
});

test('港湾旧德州手记只用公开记录修正账单，和新复盘一致', () => {
  require('../src/ui/reading.js');
  const s = classic('tx', 'normal', 2);
  Game.play(s, 'bet4');
  const h = s.history[0];
  assert.equal(h.receipt.refund, 4);
  assert.deepEqual(h.snapshot.top, ['?', '?']);
  const render = () =>
    global.Reading.recap(h, {
      card: String,
      portrait: () => '',
      btn: () => '',
      sign: String,
    });
  const html = render();
  assert.match(html, /累计投入&nbsp;<b>5<\/b>.*实际发回&nbsp;<b>6<\/b>/);
  h.receipt = { paid: true, invested: 1, refund: 4, returned: 2, net: 1, outcome: 'win' };
  assert.equal(render(), html);
  assert.equal(h.receipt.invested, 1);
});

test('生日牌和真相在对白最后一行才生效，旧档可继续赴约，缺失关键进度不能读入', () => {
  let s = progress(1);
  s.story.unlocked = false;
  s.hall = '港湾';
  s.port = s.regular;
  s.realm.below = R.init().realm.below;
  delete s.realm.relic;
  R.scene(s, 'relic');
  s = dialogue(s, 'relic');
  assert.ok(s.realm.relic);
  R.scene(s, 'descent');
  s = dialogue(s, 'descent');
  s = dialogue(s, 'below');
  assert.ok(s.story.unlocked);
  s = progress();
  delete s.realm.truth;
  R.scene(s, 'truth');
  s = dialogue(s, 'truth');
  assert.ok(s.realm.truth);
  reject(s, [
    (x) => delete x.realm.truth,
    (x) => (x.realm.truth = false),
    (x) => delete x.realm.relic,
    (x) => (x.realm.relic = false),
    (x) => delete x.realm.claimed.story03,
    (x) => delete x.realm.claimed.story05,
    (x) => (x.realm.claimed.story04 = 4),
    (x) => (x.realm.total = R.init().realm.total),
    (x) => (x.realm.daily = { ...x.realm.total, bj: 19, hands: 37 }),
    (x) => (x.realm.below = { ...x.realm.total, bj: 19, hands: 37 }),
    (x) => (x.realm.claimed['route:stop'] = 8),
    (x) => (x.realm.claimed['route:count'] = 7),
    (x) => (x.realm.claimed['listen:庄'] = 8),
  ]);
  assert.ok(R.start(reload(s), 3));
  reject(progress(2), [
    (x) => (x.realm.ending = 'refuse'),
    (x) => (x.realm.truth = true),
    (x) => (x.realm.claimed['route:hold'] = 8),
    (x) => (x.realm.scene = 'choice'),
  ]);
});

test('一手只能猜一边，每条线索至多一条取得路径', () => {
  const s = progress(2);
  assert.ok(R.start(s, 1));
  s.realm.claimed['listen:庄'] = s.day;
  reload(s);
  reject(s, [(x) => (x.realm.claimed['listen:闲'] = x.day)]);
  for (const [a, b, day] of [
    ['finger', 'recall', 3],
    ['call', 'count', 4],
    ['ear', 'light', 5],
    ['read', 'quiet', 6],
    ['bet', 'quiet', 6],
    ['hold', 'replay', 7],
    ['stop', 'wait', 8],
  ]) {
    const p = progress();
    if (a === 'stop') assert.ok(R.start(p, 3));
    p.realm.claimed['route:' + a] = day;
    reload(p);
    reject(p, [(x) => (x.realm.claimed['route:' + b] = day)]);
  }
});
