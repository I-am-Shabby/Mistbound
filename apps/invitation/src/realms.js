// 新故事沿用单手引擎、钱包与书签。只有新档带 realm；旧档从原来的那一手继续。
(function (w) {
  'use strict';
  const { RealmStory, RealmCast } = window;
  const dailyEnergy = 6;
  function normalize(s) {
    if (!s.realm) return s;
    const oldLimit = s.realm.energyLimit ?? 10;
    s.energy = Math.max(0, Math.min(dailyEnergy, s.energy - Math.max(0, oldLimit - dailyEnergy)));
    s.realm.energyLimit = dailyEnergy;
    s.realm.level.echo ??= 0;
    return s;
  }
  const empty = () => ({ hands: 0, bj: 0, bac: 0, tx: 0, wins: 0 });
  const keys = ['bj', 'bac', 'tx'];
  const kit = { redraw: '再抽一次', peek: '两边都看', tell: '亮一角' };
  const isHell = (s) => s.hall === '天幕';
  function init() {
    const s = Game.init();
    s.energy = dailyEnergy;
    s.realm = {
      version: 1,
      energyLimit: dailyEnergy,
      scene: 'film',
      line: 0,
      learned: false,
      fog: 0,
      seen: ['空椅'],
      level: { echo: 0, insight: 0, trick: 0, mask: 0, die: 0, pact: 0 },
      bag: { redraw: 0, peek: 0, tell: 0 },
      total: empty(),
      daily: empty(),
      below: empty(),
      claimed: {},
      talked: {},
      visits: {},
      ending: '',
      seed: Math.floor(Math.random() * 100000),
      record: [],
      subsidy: 0,
    };
    s.affinity = {};
    s.visitor = '空椅';
    Wallet.ensure(s);
    return s;
  }
  function scene(s, name) {
    s.realm.scene = name;
    s.realm.line = 0;
  }
  function meet(r, n) {
    if (!r.seen.includes(n)) r.seen.push(n);
  }
  function next(s) {
    const r = s.realm,
      id = r.scene;
    if (!RealmStory.scenes[id] || ++r.line < RealmStory.scenes[id].length) return;
    scene(s, '');
    switch (id) {
      case 'intro':
        return practice(s, false);
      case 'trick':
        return practice(s, true);
      case 'relic':
        r.relic = true;
        meet(r, '听雪');
        break;
      case 'descent':
        s.story.unlocked = true;
        s.hall = '天幕';
        meet(r, '铁算盘');
        scene(s, 'below');
        break;
      case 'truth':
        r.truth = true;
        meet(r, '白鸦');
        break;
      case 'final':
        scene(s, 'choice');
        break;
      case 'forgive':
      case 'refuse':
        r.ending = id;
        break;
    }
  }
  function practice(s, swap) {
    const hand = Cards.start({
      npc: '空椅',
      game: 'bj',
      seed: swap ? 38 : 71663,
      ordinary: !swap,
      variant: swap ? 'open' : 'normal',
      npcReady: false,
      tools: swap ? [kit.redraw] : [],
    });
    hand.hell = false;
    s.match = {
      games: ['bj'],
      npc: '空椅',
      results: [],
      kind: swap ? 'swap' : 'lesson',
      paid: false,
      hand,
    };
  }
  function tables(s) {
    const r = s.realm,
      k = s.regular,
      d = s.day,
      pool = RealmCast.regulars;
    const due = r.learned && !isHell(s) && r.fog < 3 && k >= [1, 4, 7][r.fog];
    const special = [
      '空椅',
      '听雪',
      '黑蜡',
      '典梦人',
      '一刻钟',
      '月食',
      '白鸦',
      '金喉',
      '铁算盘',
      '雾手',
    ];
    return keys.map((game, i) => {
      let npc = pool[(r.seed + d * 7 + k * 3 + i) % pool.length];
      if (r.learned && k >= 2 && k % 2 === 0 && i === k % 3)
        npc = special[(k + d - 3) % (s.story.unlocked ? 10 : 7)];
      if (!i && due) npc = '雾手';
      return { npc, game, kind: npc === '雾手' && !r.fog ? 'first' : 'regular' };
    });
  }
  function objective(s) {
    const r = s.realm;
    if (!r.learned) return '选一桌，打完第一手。空椅说要教你个小把戏。';
    if (r.fog < 3)
      return !r.fog
        ? '试试左边的 21 点桌。换牌的时机，你自己挑。'
        : tables(s)[0].npc === '雾手'
          ? '那人又在抹牌角了。去和他再打一手。'
          : '再打几手，留意那个总把牌角抹平的人。';
    if (!r.relic)
      return s.day < 3
        ? '等到第三晚，去找黑蜡。'
        : r.level.insight < 2
          ? '把观察升到二级，看看黑蜡捎来了什么。'
          : '去委托簿里找黑蜡。';
    if (!s.story.unlocked) return '把折过的生日牌拿给空椅。';
    if (r.ending) return '这次，和谁同桌由你自己决定。';
    if (!isHell(s)) return '回地狱赌场，接着追查生日牌。';
    if (!r.truth) return '办完地狱赌场的四份委托，取回那声啼哭。';
    return '雾手给你留了最后一席。';
  }
  const gifts = {
    空椅: [20, '验大牌'],
    听雪: [20, '问一条补牌线'],
    雾手: [25, '看平常怎么下'],
    白鸦: [25, '只亮想说的'],
    黑蜡: [15, '找错位'],
    一刻钟: [20, '看一次退路'],
    金喉: [25, '借一点'],
    铁算盘: [20, '盯住那一格'],
    月食: [15, '放出一张'],
    典梦人: [20, '有看过，还是只说过'],
  };
  function start(s, index, stake = 5) {
    const r = s.realm,
      final = index === 3;
    if (s.match || r.scene || ![5, 10, 20].includes(stake)) return false;
    if (final && (!isHell(s) || !r.truth || r.ending)) return false;
    const t = final ? { game: 'bj', npc: '雾手', kind: 'final' } : tables(s)[index];
    if (!t) return false;
    const first = t.kind === 'first',
      cost = final ? 2 : 1;
    if (((first || final) && stake !== 5) || s.chips < stake || s.energy < cost) return false;
    const { npc, game } = t,
      L = r.level;
    const tools = Object.keys(kit)
      .filter((x) => r.bag[x] > 0)
      .map((x) => kit[x]);
    if (r.learned) tools.push(Game.moves[game]);
    for (const [n, [threshold, tool]] of Object.entries(gifts)) {
      if (s.affinity[n] >= threshold && npc !== n) tools.push(tool);
    }
    // 只在固定剧情桌用演示牌序。四条路（停、补、保留、换牌）由 Cards 正常判胜。
    const hand = Cards.start({
      game,
      npc,
      stake,
      day: s.day,
      hell: isHell(s),
      ordinary: !RealmCast.specials.includes(npc),
      realmTable: true,
      echo: L.echo,
      variant: first ? 'open' : r.learned ? 'hidden' : 'normal',
      npcReady: !first && RealmCast.specials.includes(npc),
      tools: first ? [kit.redraw] : tools,
      seed: first ? 82029 : undefined,
      level: 1 + L.trick,
      skills: { 稳手: L.mask, 交涉: L.mask, 识局: L.insight },
    });
    s.energy -= cost;
    s.match = { ...t, games: [game], results: [], paid: true, hand, stake, settled: false };
    meet(r, npc);
    r.visits[npc] = (r.visits[npc] || 0) + 1;
    settle(s);
    return true;
  }
  function settle(s) {
    const m = s.match,
      r = s.realm,
      h = m.hand;
    if (m.settled || !h.done) return;
    m.settled = true;
    if (!m.paid) return;
    const v = Cards.view(h);
    m.receipt = Game.settlementBreakdown(m, h, v);
    s.chips += v.delta;
    s.regular++;
    s.today++;
    if (!isHell(s)) s.port++;
    if (m.npc === '雾手') r.fog++;
    for (const stats of [r.total, r.daily, ...(isHell(s) ? [r.below] : [])]) {
      stats.hands++;
      stats[h.game]++;
      if (v.delta > 0) stats.wins++;
    }
    for (const [id, name] of Object.entries(kit))
      if (m.kind !== 'first' && v.used === name && r.bag[id]) r.bag[id]--;
    r.record.unshift({
      npc: m.npc,
      game: h.game,
      day: s.day,
      net: v.delta,
      result: v.result,
      log: v.log,
    });
    r.record.length = Math.min(16, r.record.length);
  }
  function act(s, id) {
    const m = s.match;
    if (!m || m.settled) return;
    Cards.act(m.hand, id);
    settle(s);
  }
  function leave(s) {
    const m = s.match,
      r = s.realm;
    if (!m || (m.paid && !m.settled)) return;
    s.match = null;
    if (m.kind === 'lesson') scene(s, 'lesson');
    else if (m.kind === 'swap') {
      r.learned = true;
      r.bag.redraw++;
    } else if (m.kind === 'first') scene(s, 'lost');
    else if (m.kind === 'final') scene(s, 'final');
    else if (!r.learned) scene(s, 'trick');
  }
  function tomorrow(s) {
    if (s.match || s.realm.scene) return;
    const r = s.realm;
    s.day++;
    s.today = 0;
    s.energy = dailyEnergy;
    r.daily = empty();
    r.bag.redraw = Math.max(r.bag.redraw, r.level.trick);
  }
  w.Realms = {
    dailyEnergy,
    normalize,
    gifts,
    init,
    scene,
    next,
    tables,
    objective,
    start,
    act,
    leave,
    tomorrow,
    practice,
    isHell,
    meet,
    kit,
  };
})(window);
