const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

// 每个用例单独开一份内存存档。仅固定发牌入口和好感骰的随机源，牌局仍走正式引擎。
const modules = [
  'balance',
  'duels',
  'arts',
  'apprentice',
  'cards',
  'story',
  'economy',
  'bonds',
  'wallet',
  'save',
  'game',
  'ui/bookmarks',
  'realm-story',
  'realm-cast',
  'realm-jobs',
  'realm-growth',
  'realms',
  'realm-economy',
].map((name) => {
  const filename = path.join(__dirname, '..', 'src', name + '.js');
  return new vm.Script(fs.readFileSync(filename, 'utf8'), { filename });
});
function setup() {
  const data = new Map();
  const store = {
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, value) => data.set(k, String(value)),
    removeItem: (k) => data.delete(k),
  };
  const c = vm.createContext({ localStorage: store, Math: Object.create(Math) });
  c.window = c;
  const seed = (n) => {
    c.Math.random = () => n / 2 ** 32;
  };
  seed(5);
  for (const script of modules) script.runInContext(c);
  const { Realms: R, RealmEconomy: E, Cards, Save, Game } = c;
  function finishScene(s, id) {
    assert.equal(s.realm.scene, id);
    const length = c.RealmStory.scenes[id].length;
    assert.ok(length > 0);
    for (let line = s.realm.line; line < length; line++) {
      assert.equal(s.realm.scene, id);
      assert.equal(s.realm.line, line);
      R.next(s);
    }
    assert.notEqual(s.realm.scene, id);
  }
  const view = (s) => Cards.view(s.match.hand);
  const actions = (s) => Array.from(view(s).actions, (a) => a.id);
  function play(s, ...ids) {
    for (const id of ids) {
      assert.ok(actions(s).includes(id), `不能在 ${actions(s)} 中选择 ${id}`);
      R.act(s, id);
    }
  }
  function hand(s, seat, review) {
    const { chips, energy, regular } = s;
    assert.equal(R.start(s, seat), true);
    for (let i = 0; !s.match.settled; i++) {
      assert.ok(i < 30, '超过 30 步仍未结算');
      const ids = actions(s);
      play(
        s,
        ['stand', 'pass', 'pick0', 'deal', 'check', 'call', 'skip'].find((x) => ids.includes(x)) ??
          ids[0],
      );
    }
    assert.equal(s.regular, regular + 1);
    assert.equal(s.energy, energy - (seat === 3 ? 2 : 1));
    const receipt = s.match.receipt;
    assert.equal(receipt.net, s.chips - chips);
    assert.equal(receipt.returned - receipt.invested, receipt.net);
    review?.(s);
    R.leave(s);
    return receipt;
  }
  function trained(skip = false, firstTable = 0) {
    const s = R.init();
    assert.equal(s.realm.scene, 'film');
    assert.equal(R.start(s, 0), false);
    R.scene(s, 'intro');
    finishScene(s, 'intro');
    assert.equal(s.match.kind, 'lesson');
    assert.equal(s.match.paid, false);
    if (!skip) {
      play(s, 'hit', 'stand');
      assert.ok(view(s).done && view(s).delta > 0);
    }
    R.leave(s);
    finishScene(s, 'lesson');
    assert.deepEqual([s.day, s.chips, s.energy, s.regular], [1, 60, 6, 0]);
    assert.ok(!s.story.unlocked && !s.realm.learned);
    assert.equal(E.jobs(s).length, 0);
    assert.equal(E.buy(s, 'insight'), false);
    assert.ok(R.tables(s).every((t) => c.RealmCast.regulars.includes(t.npc)));
    hand(s, firstTable);
    const chips = s.chips;
    finishScene(s, 'trick');
    assert.equal(s.match.kind, 'swap');
    assert.equal(s.match.paid, false);
    if (!skip) {
      play(s, 'hit');
      assert.ok(actions(s).includes('redraw'));
      play(s, 'redraw', 'stand');
      assert.ok(view(s).done && view(s).delta > 0);
    }
    R.leave(s);
    assert.deepEqual([s.energy, s.chips, s.regular, s.realm.total.hands], [5, chips, 1, 1]);
    assert.ok(s.realm.learned && !s.realm.seen.includes('雾手'));
    assert.equal(s.realm.bag.redraw, 1);
    assert.equal(R.tables(s)[0].npc, '雾手');
    return s;
  }
  function reload(s) {
    c.Wallet.sync(s, '存档');
    Save.commit(store, Save.key, s);
    return Save.load(store, Save.key, Game.init).state;
  }
  return { c, R, E, seed, store, finishScene, view, actions, play, hand, trained, reload };
}

test('新档：三种首桌都能学会换牌，练习和跳过均不占体力、不发第二份本金', () => {
  const { trained, E } = setup();
  for (const seat of [0, 1, 2]) {
    for (const skip of [false, true]) {
      const s = trained(skip, seat);
      assert.ok(E.jobs(s).some((j) => j.type === 'daily'));
      assert.ok(!E.jobs(s).some((j) => j.type === 'story'));
    }
  }
});

test('雾手首遇：穷举所有公开动作，五条路径都只输 5 枚，不扣自带的换牌券', () => {
  const { R, E, trained, actions, play, view, finishScene } = setup();
  const s = trained();
  assert.equal(R.start(s, 0, 10), false);
  assert.equal(R.start(s, 0, 20), false);
  const before = s.chips;
  assert.ok(R.start(s, 0));
  const paths = [];
  function walk(state, steps) {
    assert.ok(steps.length < 10);
    if (!view(state).done) {
      assert.equal(view(state).top[1], '?');
      assert.ok(actions(state).length > 0);
      for (const id of actions(state)) {
        const copy = structuredClone(state);
        play(copy, id);
        walk(copy, [...steps, id]);
      }
      return;
    }
    paths.push(steps.join('/'));
    assert.equal(view(state).delta, -5);
    assert.equal(state.match.receipt.net, -5);
    R.act(state, 'stand');
    assert.deepEqual(
      [state.chips, state.energy, state.regular, state.realm.fog],
      [before - 5, 4, 2, 1],
    );
    assert.equal(state.realm.bag.redraw, 1);
    R.leave(state);
    finishScene(state, 'lost');
    assert.equal(state.realm.visits['雾手'], 1);
    assert.ok(!R.tables(state).some((t) => t.npc === '雾手'));
    assert.ok(!E.claim(state, 'story01'));
  }
  walk(s, []);
  assert.deepEqual(paths.sort(), [
    'hit/keep/hit',
    'hit/keep/stand',
    'hit/redraw/hit',
    'hit/redraw/stand',
    'stand',
  ]);
});

test('断点：补牌后读书签或恢复未完成的结算，都能接着换牌，结算只记一次', () => {
  const { c, R, E, store, trained, view, play, reload } = setup();
  const { Save, Game, Bookmarks } = c;
  let s = trained();
  const before = s.chips;
  R.start(s, 0);
  play(s, 'hit');
  const snapshot = JSON.stringify(view(s));
  assert.ok(Bookmarks.write('1', s));
  s = reload(s);
  R.leave(s);
  R.tomorrow(s);
  assert.equal(R.start(s, 1), false);
  assert.equal(E.buy(s, 'trick'), false);
  assert.equal(E.recovery(s), false);
  assert.equal(s.day, 1);
  Save.begin(store, Save.key, s, 'settle');
  play(s, 'keep', 'stand');
  const restored = Save.load(store, Save.key, Game.init);
  assert.ok(restored.status.recovered);
  for (const mid of [restored.state, Save.migrate(Bookmarks.read('1').state, Game.init)]) {
    assert.equal(JSON.stringify(view(mid)), snapshot);
    assert.equal(mid.chips, before);
    play(mid, 'redraw', 'stand');
    const done = reload(mid);
    R.act(done, 'stand');
    assert.deepEqual([done.chips, done.energy, done.realm.record.length], [before - 5, 4, 2]);
    assert.equal(done.realm.record[0].net, -5);
    R.leave(done);
    R.next(done);
    const resumed = reload(done);
    assert.equal(resumed.realm.scene, 'lost');
    assert.equal(resumed.realm.line, 1);
  }
  assert.ok(Bookmarks.write('previous', Game.init()));
  assert.ok(!Save.migrate(Bookmarks.read('previous').state, Game.init).realm);
});

test('回本：先算留存，身家不足 5 枚才可免费领 5 枚，每天一次，读档不重置', () => {
  const { R, E, trained, reload } = setup();
  let s = trained();
  Object.assign(s, { chips: 0, reserve: 5, energy: 0 });
  assert.equal(E.recovery(s), false);
  s.reserve = 0;
  assert.ok(E.recovery(s));
  assert.deepEqual([s.chips, s.energy], [5, 0]);
  assert.equal(R.start(s, 1), false);
  s = reload(s);
  s.chips = 0;
  assert.equal(E.recovery(s), false);
  R.tomorrow(s);
  assert.ok(E.recovery(s));
  assert.ok(R.start(s, 1));
  assert.equal(s.energy, 5);
});

test('成长：保留最低本金，升级只扣本级费用，次日补券不叠加也不吞库存', () => {
  const { R, E, trained, reload } = setup();
  let s = trained();
  s.chips = 18;
  assert.equal(E.buy(s, 'trick'), false);
  assert.equal(s.chips, 18);
  s.chips++;
  assert.ok(E.buy(s, 'trick'));
  assert.equal(s.chips, 5);
  s.chips += 28 + 44;
  assert.ok(E.buy(s, 'trick') && E.buy(s, 'trick'));
  assert.deepEqual([s.chips, s.realm.level.trick, s.realm.bag.redraw], [5, 3, 3]);
  s.chips = 100;
  assert.equal(E.buy(s, 'trick'), false);
  s.realm.bag.redraw = 1;
  s = reload(s);
  R.tomorrow(s);
  assert.equal(s.realm.bag.redraw, 3);
  s.realm.bag.redraw = 4;
  R.tomorrow(s);
  assert.equal(s.realm.bag.redraw, 4);
});

test('好感：逐面核对 D16 和四档加值，未见面、选项越界、同日重复都不收费', () => {
  const { c, E, R, trained, reload } = setup();
  const base = trained();
  assert.ok(!E.chat(base, '雾手', 0));
  assert.ok(!E.chat(base, '空椅', 99));
  assert.equal(base.energy, 5);
  for (let bonus = 0; bonus <= 3; bonus++) {
    for (let raw = 1; raw <= 16; raw++) {
      const s = structuredClone(base);
      c.Math.random = () => (raw - 0.5) / 16;
      s.realm.level.die = bonus;
      const total = raw + bonus;
      const gain = total < 9 ? 0 : total < 13 ? 3 : total < 17 ? 5 : 8;
      const { result } = E.chat(s, '空椅', 0);
      assert.deepEqual(
        [result.raw, result.total, result.success, result.gain],
        [raw, total, total >= 9, gain],
      );
      assert.equal(s.affinity['空椅'], gain);
      const restored = reload(s);
      assert.equal(restored.realm.reply.result.raw, raw);
      assert.ok(!E.chat(restored, '空椅', 1));
      assert.equal(restored.energy, 4);
    }
  }
  base.affinity['空椅'] = 99;
  assert.equal(E.chat(base, '空椅', 1).result.gain, 1);
  assert.equal(base.affinity['空椅'], 100);
  base.realm.reply = null;
  R.tomorrow(base);
  base.energy = 0;
  assert.ok(!E.chat(base, '空椅', 0));
});

test('十名熟人：刚到门槛才带来牌桌援助，和本人同桌时不能向本人借招', () => {
  const { c, R, trained } = setup();
  const base = trained();
  assert.equal(Object.keys(R.gifts).length, 10);
  for (const name of c.RealmCast.specials) {
    const [threshold, tool] = R.gifts[name];
    for (const distance of [-1, 0]) {
      const s = structuredClone(base);
      s.affinity[name] = threshold + distance;
      assert.ok(R.start(s, 1));
      assert.equal(s.match.hand.tools.includes(tool), distance === 0, name);
    }
  }
  base.regular = 2;
  const npc = R.tables(base)[2].npc;
  assert.ok(R.gifts[npc]);
  base.affinity[npc] = 100;
  assert.ok(R.start(base, 2));
  assert.ok(!base.match.hand.tools.includes(R.gifts[npc][1]));
});

test('委托：今晚与急事按天刷新，长线跨日计数，奇遇奖励只能领一次', () => {
  const { E, R, trained, hand, reload } = setup();
  let s = trained();
  s.realm.seed = 17; // 第一天的第一份日常要求打一手。
  const jobs = (type) => E.jobs(s).filter((j) => j.type === type);
  assert.equal(jobs('daily').length, 3);
  assert.equal(jobs('urgent').length, 0);
  const balance = s.chips;
  assert.ok(E.claim(s, 'daily01'));
  assert.equal(E.claim(s, 'daily01'), false);
  assert.deepEqual([s.energy, s.chips], [4, balance + 3]);
  assert.equal(E.claim(s, 'special01'), false);
  assert.ok(E.buy(s, 'insight'));
  assert.ok(E.claim(s, 'special01'));
  assert.deepEqual([s.energy, s.realm.bag.peek], [3, 1]);
  for (let i = 0; i < 3; i++) hand(s, 1);
  assert.equal(jobs('urgent').length, 1);
  assert.equal(E.claim(s, 'long01'), false);
  R.tomorrow(s);
  assert.ok(jobs('daily').every((j) => j.progress === 0));
  assert.equal(jobs('urgent').length, 0);
  assert.equal(s.realm.total.hands, 4);
  hand(s, 1);
  hand(s, 1);
  s.energy = 0;
  assert.equal(E.claim(s, 'long01'), false);
  R.tomorrow(s);
  assert.ok(E.claim(s, 'long01'));
  s = reload(s);
  assert.equal(E.claim(s, 'long01'), false);
  assert.equal(E.claim(s, 'special01'), false);
  assert.deepEqual([s.energy, s.realm.bag.peek], [5, 1]);
});

test('从第一晚到终局：三次见雾手、观察二级、生日牌、换厅、四份邀约、输赢和及两种选择', () => {
  const { c, R, E, trained, hand, seed, reload, finishScene } = setup();
  const T = c.RealmStory;
  let s = trained();
  const story = () =>
    E.jobs(s)
      .filter((j) => j.type === 'story')
      .map((j) => j.id)
      .join(',');
  const playUntil = (count, seat = 0) => {
    while (s.regular < count) {
      if (s.energy === 0) R.tomorrow(s);
      hand(s, seat);
    }
  };
  assert.equal(R.start(s, 3), false);
  for (const [i, hands] of [1, 4, 7].entries()) {
    playUntil(hands);
    assert.equal(s.realm.fog, i);
    assert.equal(R.tables(s)[0].npc, '雾手');
    hand(s, 0);
    if (!i) finishScene(s, 'lost');
    assert.equal(s.realm.fog, i + 1);
    assert.equal(story(), '');
  }
  assert.equal(s.realm.visits['雾手'], 3);
  assert.equal(s.day, 2);
  assert.equal(story(), '');
  R.tomorrow(s);
  assert.equal(story(), 'story01');
  const twice = structuredClone(s);
  twice.realm.fog = 2;
  twice.realm.level.insight = 2;
  assert.equal(E.claim(twice, 'story01'), false);
  assert.ok(E.buy(s, 'insight'));
  assert.equal(E.claim(s, 'story01'), false);
  assert.ok(E.buy(s, 'insight'));
  assert.equal(E.claim(s, 'story01'), false, '见过三回也得认出那根手指');
  assert.ok(T.investigate(s, 'story01', 0).help);
  assert.equal(E.claim(s, 'story01'), false);
  assert.ok(T.investigate(s, 'story01', 1).note);
  s = reload(s);
  assert.ok(E.claim(s, 'story01'));
  assert.equal(s.energy, 4);
  assert.ok(!s.story.unlocked && !s.realm.relic);
  finishScene(s, 'relic');
  assert.ok(s.realm.relic && !s.story.unlocked);
  assert.equal(story(), '');
  const preserved = JSON.stringify([s.chips, s.energy, s.realm.level, s.realm.bag, s.realm.total]);
  R.scene(s, 'descent');
  finishScene(s, 'descent');
  finishScene(s, 'below');
  s = reload(s);
  assert.ok(s.story.unlocked && R.isHell(s));
  assert.equal(
    JSON.stringify([s.chips, s.energy, s.realm.level, s.realm.bag, s.realm.total]),
    preserved,
  );
  assert.equal(R.start(s, 3), false);
  assert.equal(story(), 'story02');
  const review = (state) => {
    const q = T.inquiry(state);
    const before = [state.energy, state.chips, state.regular];
    assert.ok(q && q.id === E.jobs(state).find((j) => j.type === 'story').id);
    assert.ok(T.investigate(state, q.id, (q.answer + 1) % q.options.length).help);
    assert.ok(!T.found(state.realm, q.id));
    assert.ok(T.investigate(state, q.id, q.answer).note);
    assert.equal(T.investigate(state, q.id, q.answer), undefined);
    assert.equal(E.claim(state, q.id), false, '还没离桌不能交单');
    assert.deepEqual([state.energy, state.chips, state.regular], before);
  };
  assert.equal(E.claim(s, 'story03'), false);
  for (const [seat, id] of [
    [0, 'story02'],
    [1, 'story03'],
    [2, 'story04'],
    [0, 'story05'],
  ]) {
    assert.equal(story(), id);
    const rich = structuredClone(s);
    Object.assign(rich.realm.total, { hands: 100, bj: 60, bac: 20, tx: 20 });
    assert.equal(E.claim(rich, id), false, '天堂累计不能交单');
    Object.assign(rich.realm.below, { hands: 100, bj: 60, bac: 20, tx: 20 });
    assert.equal(E.claim(rich, id), false, '地狱累计也不能代替取证');
    if (s.energy < 3) R.tomorrow(s);
    hand(s, seat, review);
    s = reload(s);
    assert.ok(T.found(s.realm, id));
    if (id !== 'story05') {
      assert.ok(E.claim(s, id));
      assert.equal(E.claim(s, id), false);
    }
  }
  assert.deepEqual([s.realm.total.hands, s.realm.below.hands, s.port], [12, 4, 8]);
  assert.deepEqual([s.realm.bag.peek, s.realm.bag.tell, s.realm.bag.redraw], [1, 1, 2]);
  // 晚交单：仍覆盖原来的三类桌、36 手累计和手记轮转，证据不随手记被挤掉。
  const late = structuredClone(s);
  playUntil(18);
  playUntil(24, 1);
  playUntil(31, 2);
  playUntil(36);
  assert.deepEqual([s.realm.total.hands, s.realm.below.hands, s.port], [36, 28, 8]);
  assert.equal(s.realm.record.length, 16);
  R.tomorrow(s);
  assert.ok(E.claim(s, 'story05'));
  s = late;
  const upstairs = structuredClone(s);
  upstairs.hall = '港湾';
  assert.equal(E.claim(upstairs, 'story05'), false);
  assert.ok(E.claim(s, 'story05'));
  assert.ok(!s.realm.truth);
  finishScene(s, 'truth');
  assert.ok(s.realm.truth);
  assert.equal(story(), '');
  assert.equal(R.start(s, 3, 10), false);
  for (const [n, outcome] of [
    [1, 'loss'],
    [3, 'win'],
    [28, 'tie'],
  ]) {
    const final = structuredClone(s);
    seed(n);
    const receipt = hand(final, 3);
    assert.equal(receipt.outcome, outcome);
    finishScene(final, 'final');
    assert.equal(final.realm.scene, 'choice');
    assert.equal(R.start(final, 0), false);
    for (const choice of ['refuse', 'forgive']) {
      let after = structuredClone(final);
      R.scene(after, choice);
      finishScene(after, choice);
      after = reload(after);
      assert.equal(after.realm.ending, choice);
      assert.equal(R.start(after, 3), false);
      assert.ok(R.start(after, 1));
      assert.equal(after.match.hand.hell, true);
    }
  }
});

test('六点夜：旧档只折算一次，两点委托不可透支，补助必须当晚实打两手', () => {
  const { c, R, E, trained, hand, reload } = setup();
  const classic = c.Game.init();
  R.normalize(classic);
  assert.equal(classic.energy, 10);
  const s = trained();
  delete s.realm.energyLimit;
  delete s.realm.level.echo;
  s.energy = 9;
  R.normalize(s);
  R.normalize(s);
  assert.deepEqual([s.energy, s.realm.level.echo], [5, 0]);
  assert.equal(c.RealmJobs.filter((j) => E.cost(j) === 1).length, 46);
  assert.equal(c.RealmJobs.filter((j) => E.cost(j) === 2).length, 14);
  assert.ok(E.buy(s, 'pact'));
  assert.equal(E.subsidy(s), false);
  hand(s, 1);
  const old = s.chips;
  assert.ok(E.subsidy(s));
  assert.equal(s.chips, old + 2);
  assert.equal(E.subsidy(reload(s)), false);
  R.tomorrow(s);
  assert.equal(s.energy, 6);
  assert.equal(E.subsidy(s), false);
  Object.assign(s.affinity, { 空椅: 10, 雾手: 10, 听雪: 10 });
  s.realm.level.die = 3;
  s.energy = 1;
  assert.equal(E.claim(s, 'special02'), false);
  assert.equal(s.energy, 1);
  const before = s.chips;
  s.energy = 2;
  assert.equal(E.claim(s, 'special02').bonus, 5);
  assert.deepEqual([s.energy, s.chips, s.realm.level.die], [0, before + 13, 3]);
});

test('余光：升级既不改牌序也不泄露暗牌；普通桌收益随级生效，20 枚和特殊客不叠加', () => {
  const { c, R, E, trained, reload } = setup();
  const s = trained();
  s.chips = 89;
  for (let n = 1; n <= 3; n++) {
    assert.ok(E.buy(s, 'echo'));
    assert.equal(s.realm.level.echo, n);
  }
  assert.equal(s.chips, 5);
  assert.equal(E.buy(s, 'echo'), false);
  assert.equal(reload(s).realm.level.echo, 3);
  for (const game of ['bj', 'bac', 'tx'])
    for (const hell of [false, true])
      for (const stake of [5, 10, 20]) {
        const tools = [0, 0, 0, 0];
        for (let seed = 0; seed < 96; seed++) {
          const make = (echo, ordinary = true) =>
            c.Cards.start({
              game,
              hell,
              stake,
              echo,
              npc: ordinary ? '红背' : '空椅',
              seed,
              ordinary,
              realmTable: true,
              variant: 'hidden',
              npcReady: !ordinary,
            });
          const base = make(0);
          assert.deepEqual(make(3, false), make(0, false));
          for (let i = 1; i <= 3; i++) {
            const h = make(i);
            if (stake === 20) assert.deepEqual(h, base);
            assert.deepEqual(h.deck, base.deck);
            assert.equal(h.rng, base.rng);
            assert.deepEqual(c.Cards.view(h).top, c.Cards.view(base).top);
            if (game === 'tx')
              assert.equal(h.policy.edge || 0, stake === 20 ? 0 : i * (hell ? 0.036 : 0.016));
            else tools[i] += Number(h.tools.length > 0);
          }
        }
        if (game !== 'tx' && stake !== 20)
          assert.ok(tools[3] > tools[2] && tools[2] > tools[1] && tools[1] > 0);
      }
  s.regular = 3;
  assert.ok(R.start(s, 1));
  assert.ok(s.match.hand.policy);
});

test('普通客前两晚保留新手策略，第三至八晚平滑过渡，之后难度不再上涨', () => {
  const { c } = setup();
  const policy = (day) =>
    c.Cards.start({
      game: 'bj',
      day,
      ordinary: true,
      realmTable: true,
      variant: 'hidden',
      seed: 100,
    }).policy;
  assert.deepEqual(policy(1), policy(2));
  assert.deepEqual(policy(8), policy(99));
  for (let day = 3; day <= 8; day++) {
    const a = policy(day - 1),
      b = policy(day);
    assert.ok(a.stand16 > b.stand16 && a.stand16 - b.stand16 < 0.045);
    assert.ok(b.misdirect > a.misdirect && b.misdirect - a.misdirect < 0.017);
    assert.ok(a.caution > b.caution && a.caution - b.caution < 0.003);
  }
});

// 旧档已交付的委托不必补做。只改变此前进度与种子，仍由正式桌发牌、执行动作和结算。
function investigationTable(seat, n, legacy = false) {
  const api = setup();
  const { trained, seed, R, c } = api;
  const s = trained();
  s.day = 4;
  // 补齐模拟旧档的累计账目，保持原座次和发牌种子。
  s.regular = 6;
  s.port = 6 - seat;
  Object.assign(s.realm.total, { hands: 6, bj: 6 - Number(seat === 2), bac: Number(seat === 2) });
  Object.assign(s.realm.below, { hands: seat, bj: Number(seat >= 1), bac: Number(seat === 2) });
  s.story.unlocked = true;
  s.hall = '天幕';
  s.realm.fog = 3;
  s.realm.relic = true;
  s.realm.level.insight = 2;
  for (let i = 1; i <= seat + 1; i++) s.realm.claimed['story0' + i] = 3;
  seed(n);
  // 旧版开局没有双招系统；读回这手时恢复新版模块，仍须能完成原来的指认。
  const duels = c.Duels;
  // Node 24 从外部 delete 后，虚拟机内仍可能读到原来的全局属性。
  if (legacy) c.Duels = undefined;
  assert.ok(R.start(s, seat));
  c.Duels = duels;
  if (legacy) {
    assert.equal(s.match.hand.duel, undefined);
    delete s.match.hand.art;
    Object.assign(s, api.reload(s));
  }
  return { ...api, s, T: c.RealmStory };
}

test('地狱 21 点：叫穿成功才拿到刻痕；指认失误可以复核，也可以直接离桌', () => {
  for (const n of [2, 3]) {
    const { s, play, T, view, R, E, reload } = investigationTable(0, n, true);
    assert.equal(view(s).top[1], '?');
    assert.equal(T.inquiry(s), undefined);
    play(s, 'stand');
    assert.match(T.cue(s, view(s)), /叫穿/);
    play(s, 'accusepoint', 'confirm');
    assert.ok(s.match.settled);
    if (n === 2) {
      assert.equal(view(s).npcReveal.via, 'call');
      assert.equal(T.routeFor(s.realm, 'story02'), 'call');
      assert.equal(T.inquiry(s), undefined);
      assert.ok(reload(s).realm.claimed['route:call']);
    } else {
      assert.equal(T.found(s.realm, 'story02'), false);
      assert.equal(T.inquiry(s).route, 'count');
    }
    R.leave(s);
    assert.equal(!!E.claim(s, 'story02'), n === 2);
  }
});

test('百家乐：先听口风再押另一边，刷新不能改猜测；辨口风失败仍能对灯', () => {
  for (const [n, guess, expected] of [
    [1, 1, true],
    [1, 0, false],
    [1, null, false],
    [2, null, true],
  ]) {
    const { s, T, play, reload, view } = investigationTable(1, n);
    assert.ok(!T.inquiry(s).piles && !T.inquiry(s).answer);
    if (guess === null) play(s, 'readtip');
    else {
      assert.ok(T.investigate(s, 'story03', guess).note);
      assert.equal(T.investigate(s, 'story03', 1 - guess), undefined);
    }
    const resumed = reload(s);
    if (guess !== null) assert.equal(T.inquiry(resumed), undefined);
    play(resumed, 'pick0', 'deal');
    assert.ok(resumed.match.settled);
    assert.ok(view(resumed).log.some((x) => x.includes('锁定闲')));
    assert.equal(T.found(resumed.realm, 'story03'), expected);
    assert.ok(!Object.keys(resumed.realm.claimed).some((k) => k.startsWith('listen:')));
    if (!expected) assert.equal(T.inquiry(resumed).route, 'light');
  }
});

test('德州：读下注后弃牌也能拿到纸条；全过牌、对面开注各自留下线索', () => {
  for (const [n, steps, answer, route] of [
    [4, ['check', 'skip', 'readbet', 'fold'], null, 'read'],
    [5, ['check', 'readbet', 'fold'], 1, 'bet'],
    [1, ['check', 'skip', 'check', 'check', 'check'], 2, 'quiet'],
  ]) {
    const { s, play, T, view } = investigationTable(2, n);
    play(s, ...steps);
    assert.ok(s.match.settled);
    if (answer !== null) {
      const q = T.inquiry(s);
      assert.equal(q.piles, undefined);
      assert.ok(q.review.length > 0);
      assert.ok(T.investigate(s, 'story04', answer).note);
    } else {
      assert.ok(view(s).delta < 0);
      assert.equal(T.inquiry(s), undefined);
    }
    assert.equal(T.routeFor(s.realm, 'story04'), route);
  }
});

test('雾手：初遇不能查指印，再遇可以记下；终局两种动作和不干预分别有回应', () => {
  const { c, trained, R, hand, finishScene, play, actions, seed } = setup(),
    T = c.RealmStory;
  const s = trained();
  hand(s, 0, (x) => assert.equal(T.inquiry(x), undefined));
  finishScene(s, 'lost');
  hand(s, 1);
  hand(s, 2);
  assert.ok(R.start(s, 0));
  assert.equal(s.match.npc, '雾手');
  assert.ok(T.investigate(s, 'story01', 1).note);
  assert.equal(T.routeFor(s.realm, 'story01'), 'finger');
  const lines = new Set();
  for (const pick of [0, 1, null]) {
    const f = structuredClone(s);
    f.match = null;
    f.hall = '天幕';
    f.story.unlocked = true;
    f.realm.truth = true;
    f.energy = 6;
    seed(1);
    assert.ok(R.start(f, 3));
    if (pick !== null) assert.ok(T.investigate(f, 'final', pick).note);
    play(f, 'stand');
    while (!f.match.settled) play(f, actions(f)[0]);
    R.leave(f);
    R.next(f);
    assert.match(T.lineFor(f), /剪断了黑线/);
    lines.add(T.lineFor(f));
  }
  assert.equal(lines.size, 3);
});

test('地狱 21 点：双招叫穿前可续局，成功给刻痕，失败可核对', () => {
  for (const n of [1, 2]) {
    const { s, play, T, view, reload } = investigationTable(0, n);
    play(s, 'stand');
    const resumed = reload(s);
    assert.equal(view(resumed).top[1], '?');
    assert.match(T.cue(resumed, view(resumed)), /叫穿/);
    play(resumed, 'object');
    assert.ok(resumed.match.settled);
    const end = reload(resumed);
    if (n === 2) {
      assert.equal(view(end).npcReveal.via, 'call');
      assert.equal(T.routeFor(end.realm, 'story02'), 'call');
      assert.equal(T.inquiry(end), undefined);
    } else {
      assert.equal(T.found(end.realm, 'story02'), false);
      assert.equal(T.inquiry(end).route, 'count');
    }
  }
});
