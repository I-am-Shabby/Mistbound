// 新故事沿用单手引擎、钱包与书签。只有新档带 realm；旧档从原来的那一手继续。
(function (w) {
  'use strict';
  const { RealmStory, RealmCast } = window;
  const dailyEnergy = 6;
  function normalize(s) {
    if (!s.realm || !object(s.realm.level)) return s;
    const oldLimit = s.realm.energyLimit ?? 10;
    s.energy = Math.max(0, Math.min(dailyEnergy, s.energy - Math.max(0, oldLimit - dailyEnergy)));
    s.realm.energyLimit = dailyEnergy;
    s.realm.level.echo ??= 0;
    const m = s.match;
    if (m?.settled && m.game === 'tx' && m.receipt?.potReturn === undefined)
      m.receipt = Game.settlementBreakdown(m, m.hand, m.hand);
    return s;
  }
  const empty = () => ({ hands: 0, bj: 0, bac: 0, tx: 0, wins: 0 });
  const keys = ['bj', 'bac', 'tx'];
  const kit = { redraw: '再抽一次', peek: '两边都看', tell: '亮一角' };
  const isHell = (s) => s.hall === '天幕';
  // 校验只读。只有旧十点夜和新增的余光有缺字段迁移依据，不用新档填补损坏的进度。
  const object = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
  const count = (v, max = Number.MAX_SAFE_INTEGER) => Number.isSafeInteger(v) && v >= 0 && v <= max;
  const guest = (n) => RealmCast.specials.includes(n) || RealmCast.regulars.includes(n);
  const entries = (map, check) => object(map) && Object.entries(map).every(([k, v]) => check(k, v));
  function knownClaim(id) {
    if (w.RealmJobs.some((j) => j.id === id)) return true;
    // 线索与委托共用 claimed；只接受当前剧情定义的路线。
    if (!RealmStory.leads) return false;
    if (id === 'listen:庄' || id === 'listen:闲') return true;
    return id.startsWith('route:') && Object.hasOwn(RealmStory.notes, id.slice(6));
  }
  function stats(t) {
    return (
      object(t) &&
      Object.keys(empty()).every((k) => count(t[k])) &&
      t.wins <= t.hands &&
      t.bj + t.bac + t.tx === t.hands
    );
  }
  // 结算时同步更新总手数、当晚和分厅统计。手记只留最近 16 手，不能拿它重建累计进度。
  function consistentStats(s) {
    const { total, daily, below, record, fog } = s.realm;
    if (
      s.regular !== total.hands ||
      s.today !== daily.hands ||
      s.port !== total.hands - below.hands ||
      fog > total.hands ||
      record.length > total.hands ||
      (below.hands && !s.story.unlocked)
    )
      return false;
    return [daily, below].every(
      (part) =>
        Object.keys(empty()).every((k) => part[k] <= total[k]) &&
        part.hands - part.wins <= total.hands - total.wins,
    );
  }
  function consistentStory(s) {
    const r = s.realm,
      c = r.claimed,
      scene = r.scene;
    const unlocked = s.story.unlocked;
    // 交单先记日期，再播放对白。仅在这段对白内允许信物或真相尚未生效。
    if (c.story01 && (!r.learned || r.fog < 3 || r.level.insight < 2)) return false;
    if (scene === 'relic' && (!c.story01 || unlocked)) return false;
    if (!!r.relic !== (!!c.story01 && scene !== 'relic') || (unlocked && !r.relic)) return false;
    if (scene === 'descent' && (!r.relic || unlocked || isHell(s))) return false;
    if (scene === 'below' && (!unlocked || !isHell(s))) return false;
    if (scene === 'truth' && (!c.story05 || !isHell(s))) return false;
    if (!!r.truth !== (!!c.story05 && scene !== 'truth')) return false;
    const finale = ['final', 'choice', 'forgive', 'refuse'].includes(scene);
    if (finale && (!isHell(s) || !r.truth || r.ending)) return false;
    if (r.ending && (!r.truth || scene)) return false;
    const inFinal = finale || !!r.ending || s.match?.kind === 'final';
    if (inFinal && !r.truth) return false;

    // 旧版靠累计手数交单，不要求补交路线。已有路线则必须互斥、按序取得。
    let previous = 0;
    for (const [id, group] of Object.entries(RealmStory.routes)) {
      const paths = group.map((route) => c['route:' + route]).filter(Boolean);
      if (paths.length > 1) return false;
      const found = paths[0],
        done = c[id];
      if (id === 'final') return !found || (inFinal && found >= previous);
      if (id !== 'story01' && (done || found) && (!previous || !unlocked)) return false;
      if (
        done &&
        (done < previous || (id !== 'story01' && !r.below[RealmStory.leads[id][0] || 'hands']))
      )
        return false;
      if (found && (!r.learned || !r.fog || found < previous || (done && found > done)))
        return false;
      previous = done;
    }
    return true;
  }
  function validGuess(s) {
    const r = s.realm,
      c = r.claimed;
    const guess = c['listen:庄'] || c['listen:闲'];
    if (!guess) return true;
    return (
      !(c['listen:庄'] && c['listen:闲']) &&
      guess === s.day &&
      s.match?.game === 'bac' &&
      !s.match.settled &&
      isHell(s) &&
      !!c.story02 &&
      !c.story03 &&
      !RealmStory.found(r, 'story03')
    );
  }
  function validReply(reply, r) {
    if (reply == null) return true;
    const { n, result: d } = reply;
    return (
      object(reply) &&
      r.seen.includes(n) &&
      RealmCast.specials.includes(n) &&
      typeof reply.reply === 'string' &&
      !!reply.reply &&
      object(d) &&
      count(d.raw, 16) &&
      d.raw > 0 &&
      d.total === d.raw + r.level.die &&
      d.success === d.total >= 9 &&
      count(d.gain, d.success ? 8 : 0)
    );
  }
  // 旧档没有研习记录。新档读回问话时必须能渲染当前步骤，不能重新掷骰。
  function validLessons(s) {
    const r = s.realm,
      A = w.Apprentice,
      t = r.lesson;
    if (
      r.apprentice !== undefined &&
      !entries(
        r.apprentice,
        (n, e) =>
          Object.hasOwn(A.scenes, n) &&
          object(e) &&
          count(e.level, 5) &&
          count(e.marks, 4) &&
          count(e.fails) &&
          (e.day === undefined || (count(e.day, s.day) && e.day > 0)) &&
          (e.observed === undefined ||
            entries(e.observed, (game, bits) => keys.includes(game) && count(bits, 3))),
      )
    )
      return false;
    if (
      r.loadout !== undefined &&
      !entries(
        r.loadout,
        (game, ids) =>
          keys.includes(game) &&
          Array.isArray(ids) &&
          ids.length <= A.slots(s) &&
          new Set(ids).size === ids.length &&
          ids.every((id) => {
            const art = w.Arts.get(id);
            return art?.game === game && A.unlocked(s, art);
          }),
      )
    )
      return false;
    if (
      r.uses !== undefined &&
      (!object(r.uses) ||
        !count(r.uses.day, s.day) ||
        !r.uses.day ||
        !count(r.uses.high, 2) ||
        !count(r.uses.forbidden, 1))
    )
      return false;
    if (r.vowDay !== undefined && (!count(r.vowDay, s.day) || !r.vowDay)) return false;
    if (
      r.vow !== undefined &&
      (!Object.hasOwn(A.vows, r.vow) || !A.entry(s, A.vows[r.vow].n).level)
    )
      return false;
    if (t === undefined) return true;
    if (
      !object(t) ||
      s.match ||
      r.scene ||
      r.reply ||
      !r.learned ||
      !r.seen.includes(t.n) ||
      !Object.hasOwn(A.scenes, t.n)
    )
      return false;
    const e = A.entry(s, t.n),
      d = A.scenes[t.n];
    if (t.step === 'intro' || t.step === 'choice')
      return A.progress(s, t.n).ready && t.pick === undefined;
    if (!count(t.pick, d.choices.length - 1) || e.day !== s.day) return false;
    if (t.step === 'wrong') return t.pick !== d.answer && !e.level;
    if (t.pick !== d.answer || !count(t.bonus, 5) || t.dc !== d.dc) return false;
    if (t.step === 'roll') return !e.level && t.result === undefined;
    const x = t.result;
    return (
      t.step === 'result' &&
      object(x) &&
      count(x.raw, 16) &&
      x.raw > 0 &&
      x.total === x.raw + t.bonus &&
      x.success === x.total >= t.dc &&
      e.level === Number(x.success)
    );
  }
  function validTable(s) {
    const m = s.match;
    if (m === null) return true;
    if (
      !object(m) ||
      !object(m.hand) ||
      s.realm.scene ||
      !guest(m.npc) ||
      m.games.length !== 1 ||
      m.results.length ||
      m.hand.game !== m.games[0] ||
      !!m.hand.hell !== isHell(s) ||
      m.hand.final
    )
      return false;
    // 教学桌没有 game、stake 和初始 settled；正式桌的终局仍是单手，不走港湾三手检查点。
    if (['lesson', 'swap'].includes(m.kind)) {
      return (
        !m.paid &&
        !isHell(s) &&
        m.npc === '空椅' &&
        m.hand.game === 'bj' &&
        m.hand.stake === 5 &&
        m.hand.variant === (m.kind === 'lesson' ? 'normal' : 'open') &&
        (m.settled === undefined || typeof m.settled === 'boolean') &&
        !m.receipt
      );
    }
    if (
      !['regular', 'first', 'final'].includes(m.kind) ||
      !m.paid ||
      typeof m.settled !== 'boolean' ||
      m.game !== m.hand.game ||
      m.stake !== m.hand.stake ||
      (!m.settled && s.chips < m.stake)
    )
      return false;
    if (m.kind !== 'regular' && (m.npc !== '雾手' || m.game !== 'bj' || m.stake !== 5))
      return false;
    if (m.kind === 'final' && (!isHell(s) || !s.realm.truth || s.realm.ending)) return false;
    if (!m.settled) return m.receipt === undefined;
    const q = m.receipt;
    const expected = Game.settlementBreakdown(m, m.hand, m.hand);
    if (!object(q) || q.adjustment !== expected.adjustment) return false;
    // 旧版账单只把匹配额算作投入。仅在原字段逐项吻合时允许迁移，不重放结算。
    if (
      m.game === 'tx' &&
      !('potReturn' in q) &&
      !('penalty' in q) &&
      m.hand.txRefund === undefined &&
      m.hand.txPenalty === undefined
    ) {
      return (
        q.paid === true &&
        q.invested === m.hand.mine &&
        q.refund === expected.refund &&
        q.returned === Math.max(0, m.hand.mine + expected.net) &&
        q.net === expected.net &&
        q.outcome === expected.outcome
      );
    }
    return Object.keys(expected).every((k) => q[k] === expected[k]);
  }
  function valid(s) {
    const r = s.realm;
    if (
      !object(r) ||
      r.version !== 1 ||
      !object(r.level) ||
      !object(r.bag) ||
      ![undefined, 10, dailyEnergy].includes(r.energyLimit) ||
      s.energy > (r.energyLimit ?? 10) ||
      !['insight', 'trick', 'mask', 'die', 'pact'].every((k) => count(r.level[k], 3)) ||
      (r.level.echo !== undefined && !count(r.level.echo, 3)) ||
      !Object.keys(kit).every((k) => count(r.bag[k]))
    )
      return false;
    if (typeof r.scene !== 'string' || !count(r.line)) return false;
    if (['', 'film', 'choice'].includes(r.scene)) {
      if (r.line !== 0) return false;
    } else if (
      !Object.hasOwn(RealmStory.scenes, r.scene) ||
      r.line >= RealmStory.scenes[r.scene].length
    )
      return false;
    if (
      typeof r.learned !== 'boolean' ||
      !count(r.fog) ||
      !count(r.seed, 99999) ||
      !count(r.subsidy, s.day) ||
      !['', 'forgive', 'refuse'].includes(r.ending) ||
      ![r.relic, r.truth].every((v) => v === undefined || typeof v === 'boolean') ||
      ![r.total, r.daily, r.below].every(stats)
    )
      return false;
    const day = (d) => count(d, s.day) && d > 0;
    if (
      !Array.isArray(r.seen) ||
      !r.seen.includes('空椅') ||
      !r.seen.every(guest) ||
      !entries(r.claimed, (id, d) => day(d) && knownClaim(id)) ||
      !entries(r.talked, (n, d) => RealmCast.specials.includes(n) && day(d)) ||
      !entries(r.visits, (n, v) => guest(n) && count(v)) ||
      !validReply(r.reply, r)
    )
      return false;
    if (
      !Array.isArray(r.record) ||
      r.record.length > 16 ||
      !r.record.every(
        (x) =>
          object(x) &&
          guest(x.npc) &&
          keys.includes(x.game) &&
          day(x.day) &&
          Number.isSafeInteger(x.net) &&
          typeof x.result === 'string' &&
          Array.isArray(x.log) &&
          x.log.every((line) => typeof line === 'string'),
      )
    )
      return false;
    return (
      validLessons(s) && validTable(s) && consistentStats(s) && consistentStory(s) && validGuess(s)
    );
  }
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
          ? '他又在抹牌角了。这回看清他的下一步。'
          : '再打几手，留意那个总把牌角抹平的人。';
    if (!r.relic)
      return s.day < 3
        ? '等到第三晚，去找黑蜡。'
        : r.level.insight < 2
          ? '把观察升到二级，看看黑蜡捎来了什么。'
          : RealmStory.found(r, 'story01')
            ? '指印对上了。去委托簿找黑蜡。'
            : '去委托簿找黑蜡，回想雾手收牌的动作。';
    if (!s.story.unlocked) return '把折过的生日牌拿给空椅。';
    if (r.ending) return '这次，和谁同桌由你自己决定。';
    if (!isHell(s)) return '回地狱赌场，接着追查生日牌。';
    const id = RealmStory.active(s);
    if (id) {
      const [, title, hint] = RealmStory.leads[id];
      return RealmStory.found(r, id) ? '记下了「' + title + '」。去委托簿交付。' : hint;
    }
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
  function start(s, index, stake = 5, guest = '') {
    const r = s.realm,
      final = index === 3;
    if (s.match || r.scene || r.lesson || r.reply || ![5, 10, 20].includes(stake)) return false;
    if (final && (!isHell(s) || !r.truth || r.ending)) return false;
    const t = final ? { game: 'bj', npc: '雾手', kind: 'final' } : tables(s)[index];
    if (!t) return false;
    if (guest) {
      if (
        final ||
        !r.learned ||
        !r.seen.includes(guest) ||
        !RealmCast.specials.includes(guest) ||
        (guest === '雾手' && r.fog < 3) ||
        t.kind === 'first'
      )
        return false;
      t.npc = guest;
    }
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
      art:
        !first && r.learned && stake !== 20 && w.Apprentice
          ? { ...w.Apprentice.load(s, game), vow: final ? '' : w.Apprentice.active(s, npc) }
          : undefined,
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
    w.Apprentice?.settle(s, h);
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
    RealmStory.onResult(s, v);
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
    if (s.match || s.realm.scene || s.realm.lesson || s.realm.reply) return;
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
    valid,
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
