// 两厅共用一份状态。桌规、牌序、剧本选择、结算标记均随局保存。
(function (w) {
  'use strict';
  const names = [
    '陈遇',
    '邱工',
    '陆小满',
    '许算盘',
    '阿绮',
    '叶岚',
    '季禾',
    '梁祺',
    '程夏',
    '周岑',
  ];
  const games = { bj: '21 点', bac: '百家乐', tx: '德州扑克' };
  const moves = { bj: '一点余地', bac: '双窗试听', tx: '半张名片' };
  const items = { bj: '再抽一次', bac: '两边都看', tx: '亮一角' };
  const guests = {
    叶岚: ['bj', '借一点'],
    季禾: ['bj', '留个退路'],
    梁祺: ['bac', '挪一扇窗'],
    程夏: ['bac', '一侧复看'],
    周岑: ['tx', '先亮后问'],
    陈遇: ['tx', '反拍'],
  };
  const pick = (list) => list[Math.floor(Math.random() * list.length)];
  const B = w.Balance || {
    energy: { daily: 10, regular: 1, focused: 2 },
    economy: { initialChips: 60, rotationHands: 6 },
  };
  function init() {
    return {
      day: 1,
      hall: '港湾',
      regular: 0,
      today: 0,
      port: 0,
      energy: B.energy.daily,
      chips: B.economy.initialChips,
      reserve: 0,
      skills: { 稳手: 0, 交涉: 0, 识局: 0 },
      affinity: Object.fromEntries(names.map((n) => [n, 0])),
      met: [],
      specials: [],
      visits: [],
      visitor: '叶岚',
      history: [],
      helpWait: 0,
      story: Story.init(),
      econ: Econ.init(),
      bonds: Bonds.init(),
      match: null,
    };
  }
  function table(npc, game, title, opts = {}) {
    const kind = opts.kind || 'standard';
    return {
      npc,
      game,
      title,
      npcSeed: opts.npcSeed || ['guest', npc, game, title, kind].join('|'),
      kind: 'standard',
      variant: 'normal',
      cost: B.energy.regular,
      regular: true,
      count: 1,
      paid: true,
      ...opts,
    };
  }
  // 桌卡只消费这份预告；title / npcSeed 仍是原始专项、立绘键，不拿来当藏招文案。
  const ordinaryTable = (t) => t.ordinary === true && t.kind === 'standard' && t.paid;
  function publicAbility(t) {
    const mode = t.mode || t.variant;
    const guest = guests[t.npc];
    if (mode === 'hidden') {
      const title = guest && t.title?.includes(guest[1]) ? games[t.game] : t.title;
      const text = {
        bj: '留意停牌后的记录，确证可撤销，模糊痕迹需识局 DC 12。',
        bac: '口风未必可信。选边前留意证据，只有可核对的改动才能叫穿。',
        tx: '关注下注和亮牌。合法诈唬不能叫穿。',
      }[t.game];
      return { title, text, move: '' };
    }
    const title = t.title;
    if (mode === 'open') {
      // 自选牌型时以本桌玩法为准，不能直接拿角色常驻桌的招名。
      const fallback = { bj: '借一点', bac: '挪一扇窗', tx: '' };
      const move = guest?.[0] === t.game ? guest[1] : fallback[t.game];
      const text =
        {
          借一点: '停牌后可加 1 点，最高 21。',
          留个退路: '首次补牌可换一次，新牌必须保留。',
          一侧复看: '可以查看一侧暗牌，口风未必可信。',
          挪一扇窗: '交换一侧明暗展示，不改变点数。',
          先亮后问: '翻牌时可主动亮一张底牌。',
          反拍: '翻牌或转牌可能改变下注节奏。',
        }[move] || '';
      return { title, text: text + (t.game === 'tx' ? '合法诈唬不能叫穿。' : ''), move };
    }
    const text = mode === 'normal' && ordinaryTable(t) ? B.opponents?.hints[t.game] : '';
    return { title, text: text || '', move: '' };
  }
  const surnames =
    '林王李赵钱孙吴郑冯沈韩杨朱秦尤何张孔曹严华金魏陶姜谢邹苏潘葛彭鲁韦马方任袁柳贺罗高顾徐胡唐宋傅江曾戴夏钟简白丁萧姚';
  const givenNames = (
    '宁 昕 林晓 安然 文博 佳音 晓彤 昊 宇航 思齐 亦凡 岩 正阳 远航 嘉树 慧 佩云 颖 海燕 书宁 ' +
    '明远 泽宇 静 柏舟 璐 雨晴 新月 清和 知行 洋 启明 佳琪 秋实 晓冬 松 云帆 旭 桐 志成 一鸣 ' +
    '舒然 映雪 朗 星河 可欣 俊杰 琳 振华 晨曦 云舒 昕怡 南星 俊逸 浩然 羽 凌峰 文静 雨桐 ' +
    '子墨 凯 思源 晓楠 海平 书航 维安 冬青 怀远 雯 青 佳宁 明哲 锦程 宇晴 晓峰 远 泽 林溪'
  ).split(' ');
  function pierName(s, position, seated) {
    // 独立的确定性索引，不取 Math.random，也不接触手牌 RNG。老档无 castSeed 时仍可重建。
    let hash = 2166136261;
    for (const c of [s.castSeed ?? 'pier', s.day, s.regular, s.hall, position].join('|'))
      hash = Math.imul(hash ^ c.charCodeAt(0), 16777619);
    let index = (hash ^ (hash >>> 16)) >>> 0;
    for (;;) {
      const surname = surnames[index % surnames.length];
      const given = givenNames[Math.floor(index / surnames.length) % givenNames.length];
      const name = surname + given;
      if (surname !== given[0] && !seated.has(name)) return name;
      index++;
    }
  }
  function tables(s) {
    const sky = s.hall === '天幕',
      e = s.econ,
      ev = Story.next(s),
      all = [];
    if (ev?.type === 'match' && (ev.kind === 'final') === sky) {
      const first = ev.kind === 'first',
        fan = ev.kind === 'fan';
      all.push(
        table(ev.person || '陈遇', 'bj', ev.title, {
          kind: ev.kind,
          detail: ev.body,
          choose: true,
          paid: first,
          regular: first,
          cost: first || fan ? B.energy.regular : B.energy.focused,
          count: first || fan ? 1 : ev.kind === 'final' ? 3 : 2,
        }),
      );
    }
    // 只轮换常规座，不按大厅列表索引排人：剧情插桌、刷新和读档不换客。
    const n = s.regular;
    const guide = !sky && (s.day === 1 || !s.port || n % 3 === 0);
    const lu = !sky && n >= 3 && n % 2 === 1;
    const xu = (sky || !e.characters) && n >= 4 && n % 2 === 0;
    const seated = new Set();
    function standard(position, game, npc) {
      if (npc) {
        all.push(table(npc, game, games[game]));
        return;
      }
      const name = pierName(s, position, seated);
      seated.add(name);
      all.push(table(name, game, games[game], { ordinary: true, npcSeed: 'pier|' + name }));
    }
    standard(0, 'bj', guide && '邱工');
    standard(1, 'bac', lu && '陆小满');
    standard(2, 'tx', xu && '许算盘');
    function short(npc, kind) {
      const [g, move] = guests[npc];
      return table(npc, g, move, {
        kind,
        variant: sky ? 'hidden' : 'open',
        count: 2,
        cost: B.energy.focused,
        regular: false,
      });
    }
    // 前五手用一手普通桌占来访席，不改预约、换班时钟或故事场的入口。
    if (n < 5 && !sky && !s.story.unlocked) standard(3, 'bj');
    else all.push(short(s.visitor, 'visit'));
    if (!sky && e.characters) {
      for (const npc of ['季禾', '叶岚', '梁祺', '周岑']) all.push(short(npc, 'character'));
      all.push(
        table('许算盘', 'tx', '小底池约局', {
          kind: 'character',
          regular: false,
          fixed: true,
          count: 2,
          cost: B.energy.focused,
        }),
      );
    }
    if (s.story.ended) {
      const rematch = short('陈遇', 'rematch'),
        replay = table('陈遇', 'bj', '三手重演', {
          kind: 'replay',
          choose: true,
          cost: B.energy.focused,
          count: 3,
          regular: false,
          paid: false,
        });
      for (const t of [rematch, replay]) {
        const rule = Story.chenRule(s, t);
        if (rule) {
          t.detail = Story.pactText(s) + ' ' + s.story.tablePact.effect + '。';
          if (rule.forceOpen && t.variant === 'hidden') t.variant = 'open';
        }
        all.push(t);
      }
    }
    if (sky) {
      all.push(
        table('邱工', 'bj', '明一张', { variant: 'advanced' }),
        table('陆小满', 'bac', '单窗开牌', { variant: 'advanced', paid: false, regular: false }),
        table('周岑', 'tx', '半张名片', { variant: 'advanced' }),
      );
      if (e.rotation) {
        const choices = [
          short('叶岚', 'special'),
          short('梁祺', 'special'),
          table('陈遇', 'bj', '换牌型短场', {
            kind: 'special',
            choose: true,
            count: 2,
            cost: B.energy.focused,
            regular: false,
            variant: 'hidden',
          }),
          short('季禾', 'special'),
        ];
        const at = Math.floor(s.regular / B.economy.rotationHands) % choices.length;
        all.push(choices[at], choices[(at + 1) % choices.length]);
      }
    }
    return all;
  }
  const isFinal = (m) => ['final', 'replay'].includes(m.kind);
  const canTrick = (m) => ['hidden', 'open'].includes(m.variant) && m.paid && m.stake <= 10;
  const add = (arr, item) => {
    if (!arr.includes(item)) arr.push(item);
  };
  function deal(s) {
    const m = s.match,
      i = m.results.length,
      game = m.games[i],
      e = s.econ;
    if (
      Story.checkpoint(s, m) ||
      Story.fanCheckpoint?.(s, m) ||
      (i === 2 && isFinal(m) && !m.showPoint)
    ) {
      m.hand = null;
      return;
    }
    const rule = Story.chenRule(s, m, i);
    const tools = [];
    const preAid =
      i === 0 && !s.helpWait && canTrick(m) && ['先说今晚打多大', '这一手先讲明'].includes(m.aid);
    const cap = preAid && m.aid === '先说今晚打多大' ? (m.stake === 5 ? 4 : 7) : undefined;
    if (canTrick(m) && !preAid) {
      if (m.stake === 5 && e.moves[game] && !e.cooldown[game] && game === m.game)
        tools.push(moves[game]);
      if (e.items.includes(items[game])) tools.push(items[game]);
      if (!s.helpWait && m.aid) tools.push(m.aid);
    }
    m.settled = false;
    const variant = isFinal(m)
      ? ['normal', 'hidden', 'advanced'][i]
      : preAid && m.aid === '这一手先讲明'
        ? 'open'
        : m.variant;
    m.hand = Cards.start({
      game,
      npc: m.npc,
      ordinary: ordinaryTable(m),
      day: s.day,
      stake: m.stake,
      cap,
      skills: { ...s.skills },
      variant: rule?.forceOpen && variant === 'hidden' ? 'open' : variant,
      final: isFinal(m),
      level: e.moves[game],
      call: !m.called || !!rule?.refreshCall,
      npcCall: !m.npcCalled,
      npcReady: !m.npcUsed && !rule?.suppressNpcMove,
      charge: true,
      tools,
    });
    if (rule) {
      if (i === 0) Story.markPactSeen(s);
      m.hand.log.push(rule.note);
    }
    if (m.kind === 'final' && i === 1 && s.story.finalAudit?.reply)
      m.hand.log.push(s.story.finalAudit.reply);
    if (preAid) {
      m.hand.used = m.hand.aid = m.aid;
      m.hand.log.push(
        '已用熟人帮助：' + m.aid + (cap ? '，双方投入上限 ' + cap + ' 枚。' : '，本手公开手法。'),
      );
    }
    settle(s);
  }
  function start(s, t) {
    if (s.match || s.energy < t.cost || (t.paid && s.chips < t.stake * t.count)) return false;
    if (t.invite && !s.econ.invites) return false;
    if (t.invite) s.econ.invites--;
    s.energy -= t.cost;
    const gamesOrder = [t.game];
    if (t.count > 1) {
      gamesOrder.push(t.choose ? (t.game === 'tx' ? 'bj' : 'tx') : t.game);
      if (t.count === 3) gamesOrder.push(Object.keys(games).find((g) => !gamesOrder.includes(g)));
    }
    s.match = { ...t, games: gamesOrder, results: [], bonus: 0, receipts: [] };
    deal(s);
    return true;
  }
  function settle(s) {
    const m = s.match,
      v = Cards.view(m.hand);
    if (!v.done || m.settled) return;
    m.settled = true;
    const e = s.econ,
      game = m.games[m.results.length];
    const receiptData = settlementBreakdown(m, m.hand, v);
    m.lastReceipt = receiptData;
    m.receipts.push(receiptData);
    m.results.push(v.delta);
    m.called ||= !!v.called;
    m.npcCalled ||= !!v.npcCalled;
    m.npcUsed ||= !!v.npcUsed;
    // 随机牌客只需计入钱匣的人数门槛；固定人物仍依姓名保留关系进度。
    if (!m.ordinary || s.met.length < (B.unlocks?.cashboxPeople ?? 2)) add(s.met, m.npc);
    if (m.variant === 'advanced') add(e.tried, game);
    if (m.paid) {
      s.chips += v.delta;
      if (m.regular) {
        s.regular++;
        s.today++;
        if (s.hall === '港湾') s.port++;
        if (s.regular % B.economy.rotationHands === 0)
          s.visitor = pick(
            Object.keys(guests).filter(
              (n) => n !== s.visitor && (n !== '陈遇' || s.story.unlocked),
            ),
          );
      }
      if (canTrick(m)) {
        if (m.stake === 5 && e.moves[game]) {
          if (v.used === moves[game]) e.cooldown[game] = e.moves[game] === 3 ? 2 : 3;
          else if (e.cooldown[game]) e.cooldown[game]--;
        }
        if (m.aid && (v.aid === m.aid || v.used === m.aid)) s.helpWait = 4;
        else if (s.helpWait) s.helpWait--;
        if (v.used === items[game]) e.items = e.items.filter((x) => x !== v.used);
      }
      Econ.after(s, v.delta, m.regular);
    }
    if (m.results.length === m.count) {
      const net = m.results.reduce((a, b) => a + b, 0);
      if (m.kind === 'special' && net >= 0 && !s.specials.includes(m.title)) {
        add(s.specials, m.title);
        s.chips += 8;
        m.bonus = 8;
      }
      if (m.kind === 'character' && net >= 0) add(s.visits, m.npc);
    }
    if (m.kind === 'final' && m.results.length === 1) m.firstResult = receipt(game, v);
    if (Story.chenRule(s, m, m.results.length - 1)?.refreshCall) {
      const move = v.npcUsed ? m.hand.npcMove : '未出招';
      const score = m.paid
        ? '净额 ' + (v.delta > 0 ? '+' : '') + v.delta + ' 枚'
        : v.delta > 0
          ? '你 +1'
          : v.delta < 0
            ? '陈遇 +1'
            : '双方 +0';
      m.checkSlip = '核对单 · ' + move + ' · ' + score;
      const line = m.checkSlip + ' · ' + receipt(game, v);
      m.hand.log.push(line);
    }
    if (isFinal(m) && m.results.length === 2) m.review = reviewHand(m.hand, v);
    if (m.paid && m.regular && v.delta !== 0)
      Story.markProgress?.(s, v.delta > 0 ? '记下一手净赢' : '记下一手净亏');
    if (v.called) Story.markProgress?.(s, '完成一次手法核对/叫穿');
    if (v.used || v.aid) Story.markProgress?.(s, '主动使用一次牌桌手法或帮助');
    if ((v.called || v.used || v.aid) && s.story && !s.story.techniqueLessonSeen) {
      s.story.techniqueLessonSeen = true;
      m.hand.log.push(
        '手法复盘：先看提示，再判断是否有确证，最后决定叫穿或放过；这手可以在“记录”里重看。',
      );
    }
    s.history.unshift({
      day: s.day,
      hall: s.hall,
      npc: m.npc,
      npcSeed: m.npcSeed,
      game,
      // 只留终局公开视图。弃牌时未亮的底牌仍是 '?'，绝不序列化整手。
      snapshot: {
        variant: m.hand.variant,
        stake: m.hand.stake,
        cap: m.hand.cap || m.hand.stake,
        top: v.top,
        board: v.board,
        bottom: v.bottom,
        topLabel: v.topLabel,
        boardLabel: v.boardLabel,
        bottomLabel: v.bottomLabel,
        used: v.used,
        aid: v.aid,
        called: v.called,
        npcCalled: v.npcCalled,
        npcReveal: v.npcReveal,
      },
      delta: v.delta,
      paid: m.paid,
      result: v.result,
      outcome: receiptData.outcome,
      receipt: receiptData,
      log: Cards.view(m.hand).log,
    });
    s.history.length = Math.min(40, s.history.length);
  }
  function settlementBreakdown(m, h, v) {
    if (!m.paid)
      return {
        paid: false,
        invested: 0,
        refund: 0,
        returned: 0,
        net: v.delta,
        outcome: v.delta > 0 ? 'win' : v.delta < 0 ? 'loss' : 'tie',
      };
    const tx = h.game === 'tx';
    // 旧版弃牌后只保存了匹配额，退款和实扣只能从当时的公开记录还原。
    const refund = tx && !h.showdown ? (h.txRefund ?? legacyRefund(h.log)) : 0;
    const penalty = tx ? (h.txPenalty ?? legacyPenalty(h.result)) : 0;
    const matched = tx ? h.mine : h.stake || m.stake || 0;
    const invested = matched + refund;
    const adjustment = tx ? (h.txAdjustment ?? 0) : 0;
    const potReturn = Math.max(0, matched + v.delta + penalty - adjustment);
    const returned = potReturn + refund + adjustment;
    return {
      paid: true,
      ...(tx && { potReturn, penalty }),
      ...(adjustment && { adjustment }),
      invested,
      refund,
      returned,
      net: v.delta,
      outcome: v.delta > 0 ? 'win' : v.delta < 0 ? 'loss' : 'tie',
    };
  }
  function legacyRefund(log) {
    const line = log?.find((x) => /^退还你未被跟上的/.test(x));
    return Number(line?.match(/^退还你未被跟上的\s*(\d+)\s*枚。?$/)?.[1] || 0);
  }
  function legacyPenalty(result) {
    return Number(result?.match(/，暗招实扣 (\d+) 枚/)?.[1] || 0);
  }
  function receipt(game, v) {
    return game === 'tx' ? v.result + ' · ' + v.bottomLabel + '，' + v.topLabel : v.result;
  }

  // 只在结算后回看。提前弃牌、爆牌不一定触发反拍或借点。
  function reviewHand(h, v) {
    if (h.game === 'tx')
      return v.npcUsed
        ? '「我故意慢了那一拍。牌没动，我还是想赢。」'
        : '「这手我没用反拍。」他把手法卡翻回来。';
    if (h.game === 'bj') {
      if (!v.npcUsed) return '陈遇摊开手掌，点片还在。「这手没借点。」';
      if (v.called && !h.dealerPlus) return '「你叫穿了。那一点撤掉，照牌面记。」';
      return (
        (v.called ? '叫穿未成立。' : '') + '「我借了一点。」他指给你看记分灯：' + v.topLabel + '。'
      );
    }
    return v.npcUsed ? '陈遇指给你看刚才挪过的牌窗。' : '两扇牌窗都没动。';
  }
  function respond(s, stage, choice) {
    const m = s.match;
    if (!m || m.hand || m.settled) return false;
    if (stage === 'fan') {
      if (m.kind !== 'fan') return false;
      if (!Story.chooseFanCheckpoint?.(s, m, choice)) return false;
    } else if (stage === 'audit') {
      if (!isFinal(m)) return false;
      if (!Story.chooseCheckpoint(s, m, choice)) return false;
      const audit = s.story.finalAudit;
      s.history[0].log.push(audit.rule + ' · ' + audit.record + '。' + audit.reply);
    } else if (
      stage === 'show' &&
      m.results.length === 2 &&
      !m.showPoint &&
      ['收回', '自己', '陈遇'].includes(choice)
    ) {
      m.showPoint = choice;
      if (m.kind === 'final') s.story.showPoint = choice;
    } else return false;
    deal(s);
    return true;
  }
  function advance(s) {
    const m = s.match;
    if (!m?.settled) return;
    if (m.results.length < m.count) {
      m.settled = false;
      deal(s);
      return;
    }
    if (['first', 'practice', 'fan', 'final'].includes(m.kind))
      Story.finish(s, m.kind, m.games, m.results);
    if (m.kind === 'bond') Bonds.finish(s, m.npc);
    s.match = null;
  }
  function play(s, id) {
    if (!s.match?.hand || s.match.settled) return;
    Cards.act(s.match.hand, id);
    settle(s);
  }
  function nextDay(s) {
    if (s.match) return;
    s.day++;
    s.today = 0;
    s.energy = B.energy.daily;
    Econ.day(s);
  }
  w.Game = {
    init,
    tables,
    table,
    publicAbility,
    start,
    play,
    advance,
    deal,
    respond,
    nextDay,
    games,
    names,
    moves,
    guests,
    items,
    canTrick,
    isFinal,
    settlementBreakdown,
  };
})(window);
