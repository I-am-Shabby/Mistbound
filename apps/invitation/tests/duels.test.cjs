const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'),
  path = require('node:path'),
  vm = require('node:vm');
const data = new Map(),
  storage = {
    setItem: (k, v) => data.set(k, v),
    getItem: (k) => data.get(k) ?? null,
    removeItem: (k) => data.delete(k),
  };
const env = vm.createContext({ Math: Object.create(Math), localStorage: storage });
env.window = env;
for (const name of [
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
])
  vm.runInContext(fs.readFileSync(path.join(__dirname, '../src', name + '.js'), 'utf8'), env, {
    filename: name,
  });
const { Cards: C, Arts, Apprentice: A, RealmCast, Realms: R, Save, Bookmarks } = env;
const cast = Array.from(RealmCast.specials),
  clone = (o) => JSON.parse(JSON.stringify(o));
function ready() {
  const s = R.init();
  s.port = s.regular = 3;
  Object.assign(s.realm.total, { hands: 3, bj: 3 });
  Object.assign(s.realm, { scene: '', learned: true, fog: 3, seen: [...cast] });
  return s;
}
const ids = (h) => Array.from(C.view(h).actions, (a) => a.id);
function act(h, id) {
  assert.ok(ids(h).includes(id), `${h.game} ${h.npc} ${id} not in ${ids(h)}`);
  C.act(h, id);
}
const fallback = ['stand', 'pass', 'pick0', 'deal', 'check', 'call', 'skip', 'keep', 'take0'];
function play(h, choose, guard = false) {
  const path = [];
  for (let i = 0; !h.done; i++) {
    assert.ok(i < 35, `${h.npc} ${h.game} ${path}`);
    const actions = ids(h);
    assert.equal(new Set(actions).size, actions.length);
    const id = choose?.(h, actions) || fallback.find((x) => actions.includes(x)) || actions[0];
    assert.ok(id && actions.includes(id), `${h.game} ${id} ${actions}`);
    if (guard) {
      const snapshot = JSON.stringify(h);
      const v = C.view(h);
      assert.equal(JSON.stringify(h), snapshot);
      if (h.duel?.wait && h.game === 'bj') assert.equal(v.top[1], '?');
      if (h.game === 'tx' && !h.showdown)
        for (let j = 0; j < 2; j++) if (j !== h.theirShow) assert.equal(v.top[j], '?');
      if (h.game === 'bac')
        for (const j of [0, 1]) if (!h.shown[j]) assert.equal(v[j ? 'bottom' : 'top'][1], '?');
      const copy = clone(h);
      C.act(copy, id);
      C.act(h, id);
      assert.deepEqual(clone(h), clone(copy));
    } else C.act(h, id);
    path.push([id, h.mine, h.theirs, h.top.length, h.bottom.length]);
  }
  const cards = [
    ...h.top,
    ...h.bottom,
    ...h.board,
    ...h.deck,
    ...h.discard,
    ...(h.art?.reserve ? [h.art.reserve] : []),
  ];
  assert.equal(cards.length, 52);
  assert.equal(new Set(cards).size, 52);
  assert.ok(Number.isInteger(h.delta) && Math.abs(h.delta) <= h.stake);
  assert.doesNotMatch(JSON.stringify(C.view(h)), /undefined|NaN/);
  return JSON.stringify([path, h.top, h.bottom, h.board, h.delta, h.plus, h.dealerPlus, h.scores]);
}
function hand(game, npc, seed, extra = {}) {
  return C.start({ game, npc, seed, realmTable: true, variant: 'hidden', ...extra });
}
test('同牌序同操作：十人×三种牌桌×100 种牌序。剔除台词、招名和人物标记', (t) => {
  for (const hell of [false, true])
    for (const g of ['bj', 'bac', 'tx']) {
      let diff = 0;
      const signatures = cast.map(() => []),
        observed = cast.map(() => new Set());
      for (let seed = 1; seed <= 100; seed++) {
        let cards;
        const paths = cast.map((n, i) => {
          const h = hand(g, n, seed, { hell });
          assert.ok(h.duel);
          const opening = JSON.stringify([h.bottom, h.top, h.deck]);
          cards ??= opening;
          assert.equal(opening, cards);
          const result = play(h);
          if (h.duel.effect != null) observed[i].add(h.duel.effect);
          signatures[i].push(result);
          return result;
        });
        if (new Set(paths).size > 1) diff++;
      }
      const distinct = new Set(signatures.map((x) => JSON.stringify(x))).size;
      t.diagnostic(
        `${hell ? '地狱' : '天堂'} ${g}: ${diff}/100 组实际路径不同，${distinct}/10 种完整行为序列`,
      );
      for (const [i, moves] of observed.entries()) {
        assert.ok(moves.size > 0, cast[i] + '在' + g + '没有出过真招');
        for (const k of moves) assert.equal(Math.floor(k / 2), i);
      }
      assert.ok(diff > 40);
      assert.equal(distinct, 10);
    }
});
test('十人：说错不能投骰；说对仍能失败。读档不重掷，成功才会授艺', () => {
  for (const n of cast) {
    const s = ready(),
      d = A.scenes[n];
    assert.equal(A.ask(s, n), false);
    A.settle(s, { npc: n, duel: {} });
    assert.ok(A.ask(s, n));
    assert.equal(A.answer(s, 'roll'), false);
    A.answer(s, 'listen');
    assert.equal(A.answer(s, 999), false);
    assert.ok(A.answer(s, (d.answer + 1) % 3));
    assert.equal(s.realm.lesson.step, 'wrong');
    assert.equal(A.answer(s, 'roll'), false);
    assert.equal(s.energy, 5);
    A.answer(s, 'back');
    assert.equal(A.ask(s, n), false);
    for (const win of [false, true]) {
      R.tomorrow(s);
      assert.ok(A.ask(s, n));
      A.answer(s, 'listen');
      A.answer(s, d.answer);
      assert.equal(s.energy, 5);
      assert.equal(A.answer(s, 'back'), false);
      assert.equal(R.start(s, 1), false);
      R.tomorrow(s);
      assert.equal(s.energy, 5);
      env.Math.random = () => (win ? 0.999 : 0);
      assert.ok(A.answer(s, 'roll'));
      assert.equal(s.realm.lesson.result.success, win);
      Save.commit(storage, Save.key, s);
      const reload = Save.load(storage, Save.key, R.init).state;
      const broken = clone(reload);
      delete broken.realm.lesson.result;
      assert.equal(Bookmarks.valid(broken), false);
      assert.ok(Bookmarks.write('1', reload));
      assert.equal(A.answer(Bookmarks.read('1').state, 'roll'), false);
      assert.equal(A.answer(reload, 'roll'), false);
      assert.equal(A.entry(reload, n).level, Number(win));
      A.answer(s, 'back');
    }
    assert.equal(A.load(s, 'bj').items.length, 1);
    assert.equal(A.load(s, 'tx').items.length, 0);
    assert.ok(!A.ask(s, n));
    assert.ok(A.upgrade(s, n));
    assert.ok(!A.upgrade(s, n));
    A.settle(s, { npc: n, duel: { study: 2 } });
    s.chips = 18;
    assert.equal(A.upgrade(s, n), false);
    s.chips = 19;
    assert.ok(A.upgrade(s, n));
    assert.equal(s.chips, 5);
  }
});
test('两界每种手法都能走到施展成功并结算，待选牌影可续局，动作列表不泄底牌', (t) => {
  const used = [];
  for (const hell of [false, true])
    for (const a of Arts.list) {
      let ok = false;
      for (let seed = 1; seed < 300 && !ok; seed++) {
        const art = {
          items: [{ id: a.id, lv: 5 }],
          mask: 3,
          pact: 0,
          insight: 2,
          high: 2,
          forbidden: 1,
          known: [],
        };
        const special = ['decree', 'silent'].includes(a.id);
        const h = hand(a.game, special ? '月食' : '白锚', seed, { art, ordinary: !special, hell });
        play(
          h,
          (h, ids) =>
            ids.find((x) => x === 'ban') ||
            ids.find((x) => x.startsWith('art_' + a.id)) ||
            (!h.art.used && h.game === 'bj' && ids.includes('hit') ? 'hit' : null),
          true,
        );
        ok = h.art.used === a.id && !h.log.some((x) => x.includes('没能施展'));
        if (ok) {
          used.push(a.id);
          if (a.id === 'decree' || (hell && a.id === 'silent')) {
            assert.ok(h.duel.resolved);
            assert.equal(h.duel.effect, undefined);
          }
        }
      }
      assert.ok(ok, `${a.id} ${hell ? '地狱' : '天堂'}`);
    }
  t.diagnostic(`两界 ${used.length} 项通过`);
});
test('雾手虚晃之后仍可观察、凭确证阻止真招；旧档与教学不插入对手事件', () => {
  const h = Array.from({ length: 80 }, (_, i) => hand('bj', '雾手', i)).find((x) => {
    act(x, 'stand');
    return x.duel.decoy;
  });
  act(h, 'watch1');
  assert.ok(h.duel.empty);
  act(h, 'pass');
  act(h, 'watch1');
  assert.ok(h.duel.proof);
  act(h, 'object');
  assert.equal(h.duel.cancelled, true);
  assert.equal(h.duel.study, 2);
  assert.ok(!C.start({ game: 'bj', npc: '雾手' }).duel);
  assert.ok(!hand('bj', '雾手', 1, { variant: 'open' }).duel);
});
test('传承、禁术、席位、次日补充与第 24 张牌的剧情门槛', () => {
  const s = ready();
  s.realm.apprentice = Object.fromEntries(cast.map((n) => [n, { marks: 4, level: 5, fails: 0 }]));
  assert.equal(A.equip(s, 'birth'), false);
  s.realm.truth = true;
  assert.ok(A.equip(s, 'birth'));
  assert.equal(A.equip(s, 'twin'), false);
  s.realm.level.trick = 3;
  assert.ok(A.equip(s, 'last'));
  assert.ok(A.equip(s, 'twin'));
  assert.equal(A.equip(s, 'seat'), false);
  assert.equal(A.load(s, 'bj').items.length, 3);
  A.settle(s, { art: { spent: 'forbidden' } });
  assert.equal(A.load(s, 'bj').forbidden, 0);
  R.tomorrow(s);
  assert.equal(A.load(s, 'bj').forbidden, 1);
  assert.equal(R.start(s, 0, 5, '空椅'), true);
  assert.equal(A.equip(s, 'birth'), false);
  assert.equal(s.match.hand.art.items.length, 3);
});
test('契约：限定本人已授艺；可撤销、跨夜预留，普通客和 20 枚桌不消耗专属誓约，结算一次', () => {
  const s = ready();
  assert.equal(A.reserve(s, 'share'), false);
  s.realm.apprentice = Object.fromEntries(cast.map((n) => [n, { marks: 2, level: 1, fails: 0 }]));
  assert.ok(A.reserve(s, 'share'));
  assert.ok(A.reserve(s, ''));
  assert.equal(A.active(s, '空椅'), '');
  assert.ok(A.reserve(s, 'eye'));
  assert.equal(A.active(s, '白锚'), '');
  R.tomorrow(s);
  assert.equal(A.active(s, '黑蜡'), 'eye');
  assert.ok(R.start(s, 0, 20, '黑蜡'));
  assert.ok(!s.match.hand.art);
  const close = () => {
    while (!s.match.settled) {
      const legal = ids(s.match.hand);
      R.act(s, fallback.find((x) => legal.includes(x)) || legal[0]);
    }
    R.leave(s);
  };
  close();
  assert.equal(s.realm.vow, 'eye');
  assert.ok(R.start(s, 0, 5, '黑蜡'));
  assert.equal(s.match.hand.art.vow, 'eye');
  assert.equal(A.reserve(s, ''), false);
  R.act(s, 'stand');
  R.act(s, 'watch0');
  const d = s.match.hand.duel;
  assert.ok(d.proof || d.empty);
  close();
  assert.equal(s.realm.vow, undefined);
  assert.equal(A.reserve(s, 'share'), false);
  R.tomorrow(s);
  assert.ok(A.reserve(s, 'share'));
  assert.equal(A.active(s, '白锚'), 'share');
});
test('分利、退回与铃钱按原胜负计算；和局不叠扣，契约三级减免一枚', () => {
  const adjust = (delta, art, fee) => Arts.adjust({ art, log: [], duel: { fee } }, delta);
  for (const [x, y] of [
    [-5, -3],
    [-1, 0],
    [0, 0],
    [1, 0],
    [5, 3],
  ])
    assert.equal(adjust(x, { vow: 'share' }, 'tie'), x === 0 ? -1 : y);
  assert.equal(adjust(0, { vow: 'eye' }, 'tie'), -1);
  assert.equal(adjust(5, { half: true, pact: 3 }), 3);
  assert.equal(adjust(5, { half: true, pact: 2 }), 2);
  for (const id of ['insure', 'price', 'pardon', 'split', 'exit'])
    assert.equal(Arts.can({ art: { vow: 'share', items: [{ id }] } }, id), false);
});
const kit = (id, vow = '') => ({
  items: [{ id, lv: 5 }],
  mask: 3,
  pact: 0,
  insight: 0,
  high: 2,
  forbidden: 1,
  vow,
});
test('噤声：重掷只发生在第一次失败时，不能叫穿；王令不能同时装备生效', () => {
  let rerolls = 0;
  for (let seed = 1; seed < 80; seed++) {
    const h = hand('bj', '黑蜡', seed, { art: kit('twin', 'hush') });
    assert.equal(h.call, false);
    if (!ids(h).includes('hit')) {
      assert.match(C.view(h).bottomLabel, /21 点/);
      assert.ok(!ids(h).includes('art_twin'));
      continue;
    }
    act(h, 'art_twin');
    if (h.log.some((l) => l.includes('噤声誓言 D16'))) rerolls++;
    assert.equal(
      h.log.filter((l) => l.includes('噤声誓言 D16')).length,
      Number(h.log.some((l) => l.includes('伪装 D16') && l.includes('未达标'))),
    );
    play(h, (_, a) => {
      assert.ok(!a.includes('object'));
    });
  }
  assert.ok(rerolls > 0);
  assert.ok(!ids(hand('bj', '黑蜡', 1, { art: kit('decree', 'hush') })).includes('art_decree'));
});
test('只记录实际发生的真招；观察空招不会凭空学到招名', () => {
  const s = ready(),
    h = hand('bj', '听雪', 12);
  act(h, 'stand');
  h.duel.real = false;
  act(h, 'pass');
  play(h);
  A.settle(s, h);
  assert.equal(env.Duels.notes('听雪', A.entry(s, '听雪')).length, 0);
  const h2 = hand('bj', '听雪', 12);
  act(h2, 'stand');
  h2.duel.real = true;
  act(h2, 'watch0');
  act(h2, 'object');
  play(h2);
  A.settle(s, h2);
  assert.equal(env.Duels.notes('听雪', A.entry(s, '听雪'))[0].name, h2.npcMove);
  assert.equal(A.entry(s, '听雪').marks, 3);
});
test('牌影：真牌藏在对方手里时菜单与牌面不泄露，摊牌才还原；实体牌始终 52 张', () => {
  const h = hand('tx', '白锚', 4, { ordinary: true, art: kit('suit') });
  const copy = clone(h);
  const face =
    h.bottom[0].slice(0, -1) +
    [...'♠♥♦♣'].find((c) => ![...h.top, ...h.bottom].includes(h.bottom[0].slice(0, -1) + c));
  const i = copy.deck.indexOf(face);
  [copy.deck[i], copy.top[0]] = [copy.top[0], copy.deck[i]];
  assert.deepEqual(clone(C.view(h)), clone(C.view(copy)));
  h.art.shadow = copy.art.shadow = { face, i: 0 };
  assert.deepEqual(clone(C.view(h)), clone(C.view(copy)));
  play(copy);
  assert.ok(copy.showdown);
  assert.equal(copy.art.shadow.faded, true);
  assert.deepEqual(clone(C.view(copy).bottom), copy.bottom);
});
test('两界双生牌：押闲时也优先拿所选牌，另一张在地狱才发给庄', () => {
  for (const hell of [true, false]) {
    let done = false;
    for (let seed = 1; seed < 500 && !done; seed++) {
      const h = hand('bac', '白锚', seed, {
        ordinary: true,
        npcReady: false,
        art: kit('fork'),
        hell,
      });
      act(h, 'pick1');
      if (!ids(h).includes('art_fork') || !C.view(h).hint.includes('庄要补')) continue;
      act(h, 'art_fork');
      if (!h.art.choice) continue;
      const [third, second, first] = h.deck.slice(-3);
      act(h, 'take1');
      act(h, 'deal');
      assert.equal(h.bottom[2], second);
      assert.equal(h.top[2], hell ? first : third);
      done = true;
    }
    assert.ok(done);
  }
});
test('说服前可自愿交一笔手记：保留观察加值，拒绝重复扣费及超过五点', () => {
  for (const capped of [false, true]) {
    const s = ready();
    s.realm.level.die = capped ? 3 : 0;
    s.affinity.空椅 = capped ? 10 : 0;
    A.settle(s, { npc: '空椅', duel: { study: 2 } });
    A.ask(s, '空椅');
    A.answer(s, 'listen');
    A.answer(s, A.scenes.空椅.answer);
    assert.equal(A.answer(s, 'note'), !capped);
    assert.equal(A.answer(s, 'note'), false);
    assert.equal(s.realm.lesson.bonus, capped ? 5 : 2);
    assert.equal(A.entry(s, '空椅').marks, capped ? 2 : 1);
    env.Math.random = () => 4 / 16;
    assert.ok(A.answer(s, 'roll'));
    assert.ok(s.realm.lesson.result.success);
    assert.equal(A.answer(s, 'note'), false);
  }
});

test('白鸦：收下的一点能被收回，也能当场叫穿；雾手第三次见面前不能私约', () => {
  const s = ready();
  for (const fog of [0, 1, 2]) {
    s.realm.fog = fog;
    assert.equal(R.start(s, 1, 5, '雾手'), false);
    assert.equal(s.energy, 6);
  }
  let h;
  for (let seed = 1; seed <= 100; seed++) {
    h = hand('bj', '白鸦', seed);
    if (!ids(h).includes('accept')) continue;
    act(h, 'accept');
    assert.equal(h.plus, 1);
    act(h, 'stand');
    if (h.duel.wait && h.duel.real) break;
  }
  assert.equal(h.duel.move, 0);
  const defended = clone(h);
  act(h, 'pass');
  assert.equal(h.plus, 0);
  act(defended, 'watch1');
  assert.equal(defended.duel.proof, true);
  act(defended, 'object');
  assert.equal(defended.plus, 1);
  assert.equal(defended.duel.cancelled, true);
});

test('两界千术：选牌、应对、结算均可从书签续玩，德州账单守恒', () => {
  for (const hell of [false, true])
    for (const a of Arts.list)
      for (let seed = 1; seed <= 12; seed++) {
        const s = ready(),
          r = s.realm,
          g = a.game;
        s.day = 5;
        r.level.trick = 3;
        r.level.mask = 3;
        r.level.insight = 3;
        r.apprentice = Object.fromEntries(cast.map((n) => [n, { level: 5, marks: 4, fails: 0 }]));
        if (hell) {
          s.hall = '天幕';
          s.story.unlocked = true;
          r.claimed.story01 = 2;
          r.relic = true;
        }
        if (a.secret) {
          if (!hell) continue;
          r.truth = true;
          Object.assign(r.claimed, { story02: 3, story03: 3, story04: 3, story05: 4 });
          Object.assign(r.below, { hands: 3, bj: 1, bac: 1, tx: 1 });
          Object.assign(r.total, { hands: 6, bj: 4, bac: 1, tx: 1 });
          s.regular = 6;
        }
        if (seed === 12) r.vow = 'share';
        r.loadout = { [g]: [a.id] };
        env.Math.random = () => seed / 4294967296;
        assert.ok(R.start(s, ['bj', 'bac', 'tx'].indexOf(g), 5, cast[seed % 10]));
        let state = s;
        for (let i = 0; ; i++) {
          const h = state.match.hand,
            actions = ids(h),
            label = [g, hell, a.id, seed, i, h.phase, actions].join('/');
          assert.ok(i < 40, label);
          const slot = Bookmarks.decode(JSON.stringify({ version: 1, at: 1, state }));
          assert.ok(slot, label);
          state = slot.state;
          if (h.done) {
            const q = state.match.receipt;
            assert.equal(q.returned - q.invested - (q.penalty || 0), q.net, label);
            break;
          }
          const id =
            actions.find((x) => x.startsWith('art_' + a.id)) ||
            (!h.art.used && g === 'bj' && h.bottom.length < 5 && actions.includes('hit')
              ? 'hit'
              : '') ||
            fallback.find((x) => actions.includes(x)) ||
            actions[0];
          R.act(state, id);
        }
      }
});
