// 单手牌局。仅 hand 需要存档；动作和可见信息均从 hand 重新生成。
(function (window) {
  'use strict';
  const faces = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'];
  const pack = ['♠', '♥', '♦', '♣'].flatMap((s) => faces.map((f) => f + s));
  const rank = (c) => faces.indexOf(c.slice(0, -1)) + 2;
  const suit = (c) => c.slice(-1);
  const value = (c) => (rank(c) === 14 ? 1 : Math.min(10, rank(c)));
  const sum = (cards) => cards.reduce((n, c) => n + value(c), 0);
  const last = (a) => a[a.length - 1];
  const sign = (n) => (n > 0 ? '+' + n : String(n));
  const say = (h, text) => h.log.push(text);
  const draw = (h, zone) => zone.push(h.deck.pop());
  function replace(h, zone) {
    h.discard.push(zone.pop());
    draw(h, zone);
    return `${last(h.discard)} → ${last(zone)}`;
  }

  // Mulberry32. 保存当前位置；渲染、取消预览和非法输入都不推进随机数。
  function random(h) {
    let x = (h.rng = (h.rng + 0x6d2b79f5) >>> 0);
    x = Math.imul(x ^ (x >>> 15), x | 1);
    x ^= x + Math.imul(x ^ (x >>> 7), x | 61);
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  }
  function shuffle(h, cards) {
    for (let i = cards.length - 1; i > 0; i--) {
      const j = Math.floor(random(h) * (i + 1));
      [cards[i], cards[j]] = [cards[j], cards[i]];
    }
  }
  const permanent = ['一点余地', '双窗试听', '半张名片'];
  const aids = [
    '看平常怎么下',
    '验大牌',
    '借一点',
    '看一次退路',
    '问一条补牌线',
    '一面完整的窗',
    '找错位',
    '有看过，还是只说过',
    '放出一张',
    '只亮想说的',
    '盯住那一格',
  ];
  const trick = (h) => h.variant === 'open' || h.variant === 'hidden';
  const hidden = (h) => h.variant === 'hidden';
  const advanced = (h) => h.variant === 'advanced';
  const tactics = (h) => hidden(h) && !h.final && h.stake <= 10;
  const canDeceive = (h) => tactics(h) && !h.deceptionUsed && !(h.art && h.used);
  const fine = (h) => Math.ceil(h.stake / 2);
  const level = (h, name) => Math.min(3, Math.max(0, Number(h.skills[name]) || 0));
  function tool(h, name) {
    if (
      h.used ||
      (h.art && h.deceptionUsed) ||
      !trick(h) ||
      h.stake === 20 ||
      h.final ||
      !h.tools.includes(name)
    )
      return '';
    if (permanent.includes(name) && (h.stake !== 5 || !h.charge || h.level < 1)) return '';
    return name;
  }
  function spend(h, name) {
    if (permanent.includes(name)) h.charge = false;
    if (aids.includes(name)) h.aid = name;
    h.used = name;
    say(h, `你使用了「${name}」。`);
  }
  function npcSpend(h, name) {
    h.npcReady = false;
    h.npcUsed = true;
    h.npcMove = name;
  }
  function finish(h, delta, detail) {
    const cap = h.cap || h.stake;
    if (h.art || h.duel) {
      const base = delta;
      delta = window.Arts.adjust(h, base);
      if (h.game === 'tx' && delta !== base) h.txAdjustment = delta - base;
    }
    if (h.exposure) {
      const paid = Math.min(h.exposure, cap + delta);
      if (h.game === 'tx') h.txPenalty = paid;
      delta -= paid;
      detail += `，暗招实扣 ${paid} 枚${paid < h.exposure ? '（已封顶）' : ''}`;
    }
    h.done = true;
    h.phase = 'done';
    h.delta = delta || 0;
    h.result = `${delta > 0 ? '你赢了' : delta < 0 ? '你输了' : '和局'} · ${detail}`;
    h.log.push(...h.review, `${h.result}（${sign(h.delta)} 枚）`);
    h.review = [];
  }
  function start({
    game,
    stake = 5,
    cap,
    npc = '陈遇',
    variant = 'normal',
    skills = {},
    charge = true,
    call = true,
    npcCall = true,
    tools = [],
    seed,
    ordinary = false,
    day = 1,
    final = false,
    level = 1,
    hell = false,
    realmTable = false,
    echo = 0,
    npcReady = true,
    art,
  }) {
    if (
      !['bj', 'bac', 'tx'].includes(game) ||
      ![5, 10, 20].includes(stake) ||
      !['normal', 'advanced', 'open', 'hidden'].includes(variant)
    )
      throw new RangeError('牌桌参数无效');
    const h = {
      game,
      stake,
      npc,
      variant,
      skills: { ...skills },
      tools: [...new Set(tools)],
      charge,
      call,
      npcCall,
      final,
      level,
      npcReady,
      rng: (seed === undefined ? Math.random() * 4294967296 : seed) >>> 0,
      deck: pack.slice(),
      top: [],
      bottom: [],
      board: [],
      discard: [],
      log: [],
      review: [],
      phase: '',
      pending: null,
      done: false,
      delta: 0,
      result: '',
      used: '',
      aid: '',
      npcUsed: false,
      npcMove: '',
      called: false,
      npcCalled: false,
      deceptionUsed: false,
      readUsed: false,
      bacIntelUsed: false,
      exposure: 0,
      heat: 0,
      playerPressure: 0,
      npcBluff: false,
    };
    // 开局锁定桌规；旧断点不增加字段或随机抽取。
    if (hell === true) h.hell = true;
    // 新手牌锁定策略；老存档没有 policy，按原有规则打完，不按姓名推断身份。
    const tuning = window.Balance?.opponents;
    if (ordinary && tuning && (variant === 'normal' || realmTable) && !final) {
      h.policy = { ...(day <= tuning.earlyDays ? tuning.early : tuning.later) };
    }
    // 两界普通客按天逐步收紧；技能检定用独立种子，不消耗洗牌或对手的随机数。
    if (realmTable && h.policy) {
      const step = Math.min(1, Math.max(0, (day - 2) / 6));
      for (const k of Object.keys(h.policy))
        h.policy[k] = tuning.early[k] + (tuning.later[k] - tuning.early[k]) * step;
      // 连续小注不应轻易逼退普通客。余光只在翻牌后生效。
      h.policy.caution -= 0.1;
      if (hell && game === 'tx') h.policy.reserve = 0.06;
      if (echo > 0 && stake <= 10) {
        const lv = Math.min(3, Math.trunc(echo));
        if (game === 'tx') {
          h.policy.edge = lv * (hell ? 0.036 : 0.016);
          if (hell) h.policy.reserve += 0.026 * lv;
          say(
            h,
            '余光：翻牌后你下小注，对方拿着边缘牌时更容易弃牌。' +
              (hell ? '在地狱，对方加注也更谨慎。' : ''),
          );
        } else {
          const face = 1 + Math.floor(random({ rng: h.rng ^ 0x23de716b }) * 16),
            limit = lv * (game === 'bj' ? 2 : 1);
          const gift = game === 'bj' ? '看一次退路' : '一面完整的窗';
          if (face <= limit && !h.tools.includes(gift)) h.tools.push(gift);
          say(
            h,
            `余光 D16 掷出 ${face}（1–${limit} 生效）${face <= limit ? '，获得「' + gift + '」' + (game === 'bj' ? '，仅起手硬 12 到 16 点可用。' : '。') : '，这次没看清。'}`,
          );
        }
      }
    }
    shuffle(h, h.deck);
    if (game === 'bj' && final && hidden(h) && npcReady) {
      // 只在终章点片演示预置可停牌的练习起手；正式桌从不挑牌或改序。
      for (const points of [10, 8]) {
        const index = h.deck.findIndex((c) => value(c) === points);
        h.top.push(h.deck.splice(index, 1)[0]);
        draw(h, h.bottom);
      }
      say(h, '点片演示使用预设的庄家练习起手。');
    } else {
      for (let i = 0; i < 2; i++) {
        draw(h, h.bottom);
        draw(h, h.top);
      }
    }
    if (realmTable && hidden(h) && !final) {
      if (art && stake !== 20) {
        h.art = art;
        if (art.vow) {
          if (art.vow === 'hush') h.call = false;
          const vow = window.Apprentice.vows[art.vow];
          say(h, vow.name + '：' + vow.rule);
        }
      }
      if (npcReady && !ordinary) window.Duels?.init(h);
    }
    if (hidden(h) && game !== 'tx' && h.npcReady && !['季禾', '程夏'].includes(npc)) {
      say(
        h,
        final
          ? '演示藏招：可凭确证撤销，或掷识局骰举证。'
          : `藏招：${npc}稳手 +${npcBonus(h)}，DC 10。模糊痕迹叫穿：识局 DC 12。`,
      );
    }
    if (game === 'bj') {
      Object.assign(h, { phase: 'play', plus: 0, dealerPlus: 0, stood: false });
      if (h.policy) say(h, tuning.hints.bj);
      else if (h.duel) say(h, '庄家通常补到 17，也可能在硬 16 停手。');
      else say(h, `庄家不足 17 必补，软 17 停牌。${advanced(h) ? '庄家起手全明。' : ''}`);
      if (variant === 'open' && npcReady)
        say(h, npc === '季禾' ? '季禾可换掉首次补牌。' : `${npc}停牌后可借一点，最高 21。`);
      if (h.hell)
        say(h, '硬 12–20 点可转送下一张牌，随后停牌。庄家若会爆牌，掷出 9–16 就把牌退给你。');
    } else if (game === 'bac') {
      initBac(h);
    } else {
      // 只压低双方投入上限，原桌档位仍用于判断手法资格。
      h.cap = (stake === 5 && cap === 4) || (stake === 10 && cap === 7) ? cap : stake;
      initTx(h);
    }
    return h;
  }

  // 检定：预览只存指认或待出的招；NPC 的骰面与真相留到结算。
  const npcBonus = (h) => (['叶岚', '梁祺', '陈遇'].includes(h.npc) ? 2 : 1);
  const npcSense = (h) =>
    h.duel
      ? [0, 2, 2, 1, 1, 0, 2, 1, 0, 2][h.duel.index]
      : ['叶岚', '陈遇', '周岑'].includes(h.npc)
        ? 2
        : ['梁祺', '许算盘'].includes(h.npc)
          ? 1
          : 0;
  const percent = (dc, b) => `${(17 - dc + b) * 6.25}%`;
  const chance = (dc, b) => `${dc - b}+，${percent(dc, b)}`;
  const oddsLabel = (h, skill, dc) =>
    `${skill} +${level(h, skill)} · DC ${dc} · ${percent(dc, level(h, skill))}`;
  function roll(h, who, skill, bonus, dc, privateLog) {
    const face = 1 + Math.floor(random(h) * 16);
    const pass = face + bonus >= dc;
    (privateLog ? h.review : h.log).push(
      `${who}·${skill} D16：${face} + ${bonus} = ${face + bonus}，DC ${dc}，${pass ? '达标' : '未达标'}。`,
    );
    return pass;
  }
  function markExposure(h, light) {
    const penalty = light ? 1 : fine(h);
    h.exposure = Math.max(h.exposure || 0, penalty);
    h.heat = (h.heat || 0) + 1;
    say(h, `暗招被抓到，结算最多扣 ${penalty} 枚，不超过本手亏损上限。`);
  }
  // 未确认的效果只保存在 pending 内。被叫穿的玩家不能先看暗牌再收手。
  function resumeCheat(h, effect) {
    if (effect.active) {
      if (effect.kind === 'bjPoint') h.plus = 1;
      if (effect.kind === 'bjPeek') {
        h.peeked = last(h.deck);
        say(h, `牌顶是 ${h.peeked}。没有动过牌序。`);
      }
      if (effect.kind === 'bacPeek') {
        const cards = side(h, effect.side),
          hiddenIndex = 1 - visible(h, effect.side);
        const zero = value(cards[hiddenIndex]) === 10;
        h.bacSneak = { side: effect.side, zero };
        say(h, `${sides[effect.side]}侧牌角：暗牌${zero ? '是' : '不是'}零点牌。没有翻出整侧。`);
      }
      if (effect.kind === 'txTell') h.playerPressure = 0.2;
    }
    if (effect.resume === 'dealer') dealerPoint(h);
  }
  function hiddenMove(h, effect, dc, successText, failText) {
    h.deceptionUsed = true;
    if (effect.kind === 'bjPoint') h.concealed = true;
    effect.active = roll(h, '你', '稳手', level(h, '稳手'), dc, false);
    say(h, effect.active ? successText : failText);
    // 对方只依据公开动作、下注和牌风选择是否指认，不读执行骰或未公开底牌。
    if (h.npcCall) {
      const suspicion =
        effect.kind === 'bjPoint'
          ? +(Math.abs(bj(h.bottom) - bj(h.top)) <= 1)
          : effect.kind === 'txTell'
            ? +(h.theirs > h.mine)
            : effect.kind === 'bacPeek'
              ? +(effect.side === h.tip)
              : 0;
      if (random(h) < 0.45 + npcSense(h) * 0.12 + suspicion * 0.18) {
        h.npcCall = false;
        h.npcCalled = true;
        say(h, `${h.npc}指认了你的暗招，本场不能再次叫穿。`);
        if (roll(h, h.npc, '识局', npcSense(h), 12, true)) {
          h.pending = { kind: 'counter', effect };
          say(h, '对方举证成功。收手还是反叫穿？');
          return;
        }
        say(h, '对方举证失败。');
      }
    }
    resumeCheat(h, effect);
  }
  function resolveCounter(h, fight) {
    const { effect } = h.pending;
    // 较早版本在发起反制前已经写入效果。先还原，再按最终裁决提交。
    if (effect.before !== undefined) {
      if (effect.kind === 'bjPoint') h.plus = effect.before;
      if (effect.kind === 'bacPeek') {
        h.shown[effect.side] = effect.before;
        if (!effect.before) h.bacSneak = null;
      }
      if (effect.kind === 'txTell') h.playerPressure = effect.before;
    }
    h.pending = null;
    if (fight && roll(h, '你', '交涉', level(h, '交涉'), 11 + npcSense(h), false)) {
      say(h, effect.active ? '反叫穿成立，保留动作。' : '反叫穿成立，免罚；原动作仍未成功。');
    } else {
      effect.active = false;
      markExposure(h, !fight);
      say(h, fight ? '反叫穿失败，暗招撤销。' : '你收回动作，没有争辩。');
    }
    resumeCheat(h, effect);
  }
  function seal(h, name, target, attempt) {
    if (attempt) npcSpend(h, name);
    const active = attempt && (h.final || roll(h, h.npc, '稳手', npcBonus(h), 10, true));
    const proof = active && random(h) < 0.2;
    h.trace = { target, active, proof, cancelled: false };
    const what = target === 'point' ? '停牌后借一点' : `选边前挪${sides[target]}窗`;
    h.review.push(
      `复盘：${h.npc}${attempt ? `${what}，${active ? '成功' : '未成功'}` : '只是收起标记，未出招'}。`,
    );
    return active;
  }
  function callText(target) {
    return target === 'point' ? '停牌后加了一点' : `挪了${sides[target]}窗`;
  }
  function accuse(h, add) {
    const t = h.trace;
    if (!t || !h.call || h.called) return;
    const targets = t.proof ? [t.target] : h.game === 'bj' ? ['point'] : [0, 1];
    for (const target of targets) {
      add(
        'accuse' + target,
        `叫穿 · ${callText(target)}${t.proof ? '（确证）' : ''}`,
        () => {
          h.pending = { kind: 'call', target, proof: t.proof };
        },
        true,
      );
    }
  }
  function resolveCall(h, aid) {
    const p = h.pending,
      t = h.trace;
    h.pending = null;
    h.call = false;
    h.called = true;
    if (aid) spend(h, aid);
    say(h, `你指认：${h.npc}${callText(p.target)}。`);
    const pass = p.proof || roll(h, '你', '识局', level(h, '识局') + (aid ? 1 : 0), 12, false);
    if (pass && t.active && p.target === t.target) {
      t.cancelled = true;
      if (h.game === 'bj') h.dealerPlus = 0;
      else {
        // 新旧明牌都见过了，复原后保留这份公开信息，不要求玩家背牌。
        h.window = -1;
        h.shown[t.target] = true;
        say(h, `${sides[t.target]}窗复位，已见两张：起手 ${bac(side(h, t.target))} 点。`);
      }
      say(h, '叫穿成立，撤销这一步；不重发牌，不退手法。');
    } else {
      say(h, '未能撤销，手后核对记录。');
    }
    if (h.game === 'bj') scoreBj(h);
  }
  function confirm(h, add) {
    const p = h.pending;
    if (p.kind === 'talk') return talkMenu(h, add);
    if (p.kind === 'counter') {
      const dc = 11 + npcSense(h);
      add('countercall', `反叫穿 · 交涉 +${level(h, '交涉')} · DC ${dc}`, () =>
        resolveCounter(h, true),
      );
      add('backoff', '收手 · 罚 1 枚', () => resolveCounter(h, false), true);
      return `${h.npc}已经叫穿。交涉需 ${chance(dc, level(h, '交涉'))}。成功免罚${p.effect.active ? '并保留动作' : '，不能补救失手'}；失败撤招、罚 ${fine(h)} 枚。亏损封顶 ${h.cap || h.stake} 枚。`;
    }
    const calling = p.kind === 'call';
    const aid = calling ? !p.proof && tool(h, '盯住那一格') : tool(h, '稳住手');
    const skill = calling ? '识局' : '稳手';
    const dc = calling ? 12 : 10;
    const bonus = level(h, skill);
    add('confirm', p.proof ? '凭确证撤销' : `掷 D16 · ${skill}`, () =>
      calling ? resolveCall(h) : playerPoint(h, p.name, true),
    );
    if (aid)
      add(
        'assist',
        `${aid} +1 · ${chance(dc, bonus + 1)}`,
        () => (calling ? resolveCall(h, aid) : playerPoint(h, p.name, true, aid)),
        true,
      );
    add(
      'cancel',
      '再想想',
      () => {
        h.pending = null;
      },
      true,
    );
    if (p.proof) return `确证：${callText(p.target)}。不掷骰，耗一次叫穿。`;
    const cost = calling
      ? '误判或未达标只耗叫穿。' + (aid ? '选援助另耗出招位和充能。' : '')
      : '耗出招位和充能，失败仍停在原点。' +
        (h.npcCall ? '成功也可能被叫穿。' : '') +
        (aid ? '选援助另耗帮手充能。' : '');
    return `${calling ? `指认「${callText(p.target)}」，若判断正确` : `藏用「${p.name}」加一点`}：${skill} +${bonus}，DC ${dc}，需 ${chance(dc, bonus)}。${cost}`;
  }

  // 21 点。有效点数与实体牌分开，叫穿只撤销点片。
  const soft = (cards) => sum(cards) <= 11 && cards.some((c) => rank(c) === 14);
  const bj = (cards) => sum(cards) + (soft(cards) ? 10 : 0);
  function scoreBj(h) {
    const me = bj(h.bottom) + h.plus,
      them = bj(h.top) + h.dealerPlus;
    const outcome = me > 21 ? -1 : them > 21 ? 1 : Math.sign(me - them);
    const show = (v) => (v > 21 ? `${v} 爆牌` : `${v} 点`);
    finish(h, outcome * h.stake, `你 ${show(me)}，庄家 ${show(them)}`);
  }
  function dealerPoint(h) {
    const base = bj(h.top);
    if (!trick(h) || !h.npcReady || h.npc === '季禾' || base >= 21) return scoreBj(h);
    // 只按已公开的玩家点数决定是否花点片，不能偷读藏招骰。
    const seen = bj(h.bottom) + (h.concealed ? 0 : h.plus);
    const attempt = h.final || seen === base || seen === base + 1 || random(h) < 0.18;
    if (!hidden(h)) {
      if (attempt) {
        npcSpend(h, '借一点');
        h.dealerPlus = 1;
        say(h, `${h.npc}明用「借一点」：${base} → ${base + 1}。`);
      }
    } else {
      h.dealerPlus = +seal(h, '借一点', 'point', attempt);
      say(h, `${h.npc}：「我停在 ${base}。」停牌灯亮后，点片滑到了封存格。`);
      if (h.trace.proof) say(h, '确证：记分灯在停牌后又跳了一点。');
      if (h.call) {
        h.phase = 'challenge';
        return;
      }
    }
    scoreBj(h);
  }
  function playerPoint(h, name, conceal, aid) {
    h.pending = null;
    spend(h, name);
    h.concealed = conceal;
    if (conceal) {
      if (aid) {
        h.aid = aid;
        say(h, '援助「稳住手」：本次稳手 +1。');
      }
      const ok = roll(h, '你', '稳手', level(h, '稳手') + (aid ? 1 : 0), 10, false);
      h.plus = +ok;
      say(h, '你封存了点片，对面只看到封存动作。');
      const gap = bj(h.top) - bj(h.bottom);
      const proof = random(h) < 0.15 && ok;
      if (h.npcCall && (proof || random(h) < (gap === 1 || gap === 0 ? 0.78 : 0.2))) {
        h.npcCall = false;
        h.npcCalled = true;
        say(h, `${h.npc}指认你在停牌后加了一点。`);
        if (proof) h.review.push('记分灯留下确证，无需掷骰。');
        const pass = proof || roll(h, h.npc, '识局', npcBonus(h), 12, true);
        if (pass && ok) {
          h.plus = 0;
          h.review.push('对面叫穿成立，你的加点已撤销。');
        } else h.review.push('对面未能叫穿。');
      }
    } else {
      h.plus = 1;
      say(h, `你明用点片：${bj(h.bottom)} → ${bj(h.bottom) + 1}。`);
    }
    dealerPoint(h);
  }
  function canPoint(h) {
    const n = bj(h.bottom);
    return n <= 19 && n >= (h.level >= 2 ? 17 : 18) && tool(h, '一点余地');
  }
  const canBorrow = (h) => [18, 19].includes(bj(h.bottom)) && tool(h, '借一点');
  function stand(h, transfer = false) {
    h.stood = true;
    if (transfer) {
      // 转送与退牌一次结清，不提供看完再取消的窗口。退牌是公开桌规，不占双方的手法位。
      h.transferred = true;
      delete h.peeked;
      const card = last(h.deck);
      say(h, `你把 ${card} 转给庄家。`);
      if (bj([...h.top, card]) > 21 && roll(h, '庄家', '退牌', 0, 9, false)) {
        draw(h, h.bottom);
        say(h, `庄家把 ${card} 退了回来，你必须收下。`);
        if (bj(h.bottom) + h.plus > 21) return scoreBj(h);
      } else {
        draw(h, h.top);
        say(h, `庄家收下了 ${card}。`);
      }
    }
    if (h.duel && window.Duels.begin(h, random)) return;
    dealerDraw(h);
  }
  function dealerDraw(h) {
    say(
      h,
      `你在 ${soft(h.bottom) ? '软' : ''}${bj(h.bottom) + h.plus} 停牌，庄家亮出 ${h.top[1]}。`,
    );
    while (bj(h.top) + h.dealerPlus < 17) {
      if (
        h.duel &&
        bj(h.top) + h.dealerPlus === 16 &&
        !soft(h.top) &&
        (h.duel.heard || h.duel.effect === 11 || random(h) < window.Duels.profile(h).stop)
      ) {
        say(h, '庄家在硬 16 收手。');
        break;
      }
      // 普通客怕爆牌，只按自己的硬 16 决定是否停手，不读玩家点数或牌顶。
      if (h.policy?.stand16 && bj(h.top) === 16 && !soft(h.top) && random(h) < h.policy.stand16) {
        say(h, '庄家在硬 16 提前停牌。');
        break;
      }
      draw(h, h.top);
      say(h, `庄家补到 ${last(h.top)}。`);
      if (
        h.top.length === 3 &&
        trick(h) &&
        h.npc === '季禾' &&
        h.npcReady &&
        (bj(h.top) > 21 || (bj(h.top) === 17 && bj(h.bottom) > 17))
      ) {
        npcSpend(h, '留个退路');
        say(h, `季禾明用「留个退路」：${replace(h, h.top)}，新牌必须保留。`);
      }
    }
    if (h.duel) window.Duels.settleBj(h, bj);
    const rawSleight = !h.plus && canDeceive(h) && [18, 19].includes(bj(h.bottom));
    if (!h.plus && bj(h.top) + h.dealerPlus <= 21 && (canPoint(h) || canBorrow(h) || rawSleight)) {
      h.phase = 'point';
    } else dealerPoint(h);
  }
  function afterHit(h) {
    if (bj(h.bottom) + h.plus > 21) scoreBj(h);
    else if (bj(h.bottom) + h.plus === 21) stand(h);
    else h.phase = 'play';
  }
  function hit(h) {
    delete h.peeked;
    draw(h, h.bottom);
    say(h, `你补到 ${last(h.bottom)}，共 ${bj(h.bottom) + h.plus} 点。`);
    if (
      (h.bottom.length === 3 && tool(h, '再抽一次')) ||
      [
        'goat',
        'dream',
        'forget',
        'split',
        'birth',
        ...(bj(h.bottom) + h.plus > 21 ? ['last', 'pardon', 'shade'] : []),
      ].some((id) => window.Arts?.can(h, id))
    )
      h.phase = 'keep';
    else afterHit(h);
  }
  function bjMenu(h, add, use) {
    const n = bj(h.bottom);
    if (h.phase === 'keep') {
      add('keep', n + h.plus > 21 ? '保留 · 爆牌' : '保留这张', () => afterHit(h));
      use('redraw', '再抽一次', '换牌', () => {
        say(h, `换牌：${replace(h, h.bottom)}。`);
        afterHit(h);
      });
      return '先决定要不要动这张牌。保留后按当前点数继续。';
    }
    if (h.phase === 'point') {
      add('pass', '不加点', () => dealerPoint(h));
      const name = canPoint(h);
      if (name) {
        add('point', `${name} · 明加到 ${n + 1}`, () => playerPoint(h, name, false));
        if (hidden(h) && h.npcReady && h.npc !== '季禾' && bj(h.top) < 21) {
          add(
            'conceal',
            `${name} · 藏加一点`,
            () => {
              h.pending = { kind: 'point', name };
            },
            true,
          );
        }
      }
      if (canBorrow(h))
        add('borrow', `借一点 · 明加到 ${n + 1}`, () => playerPoint(h, '借一点', false), true);
      if (canDeceive(h) && [18, 19].includes(n)) {
        add(
          'sleight',
          `暗压 +1 · ${oddsLabel(h, '稳手', 12)}`,
          () => {
            hiddenMove(
              h,
              { kind: 'bjPoint', resume: 'dealer' },
              12,
              '点片被压进封存格；若没被叫穿，结算按 +1 点。',
              '点片卡在指间，没有成功入格。',
            );
          },
          true,
        );
      }
      return '已停牌。你先交点片，对方再决定是否出招。';
    }
    if (h.phase === 'challenge') {
      add('pass', '按实点结算', () => scoreBj(h));
      accuse(h, add);
      return h.trace.proof ? '有改点确证，可直接撤销。' : '封存未必代表生效。结算前可指认一次。';
    }
    if (h.duel?.index === 3 && !h.duel.offered && n + h.plus < 21) {
      add('accept', '收下白鸦的一点', () => {
        h.duel.gift = h.duel.offered = true;
        h.plus++;
        say(h, '白鸦：「我先替你添上。别急着谢我。」');
      });
      add('refuse', '谢绝赠点', () => {
        h.duel.offered = true;
        say(h, '她笑了一下，把金线绕回指间。');
      });
    }
    if (n + h.plus < 21) add('hit', '要牌', () => hit(h));
    add('stand', '停牌', () => stand(h));
    const transfer = h.hell && !h.transferred && n >= 12 && n + h.plus < 21 && !soft(h.bottom);
    if (transfer) add('transfer', '转送下张并停牌', () => stand(h, true));
    if (h.bottom.length === 2) {
      if (canDeceive(h) && n >= 12 && n <= 16 && !soft(h.bottom)) {
        add(
          'skim',
          `偷看牌顶 · ${oddsLabel(h, '稳手', 11)}`,
          () => {
            hiddenMove(h, { kind: 'bjPeek' }, 11, '你拨开了牌角。', '没看清，牌序未变。');
          },
          true,
        );
      }
      use('ten', '验大牌', '查庄家暗牌', () => {
        say(h, `庄家暗牌${value(h.top[1]) === 10 ? '是' : '不是'} 10 点牌。`);
      });
      if (n >= 12 && n <= 16 && !soft(h.bottom))
        use('escape', '看一次退路', '补牌会爆吗', () => {
          const bust = bj([...h.bottom, last(h.deck)]) + h.plus > 21;
          say(h, bust ? '下一张到手会立刻爆牌。' : '下一张到手不会爆牌，但不保证能赢。');
        });
    }
    if (n + h.plus === 21) return '已到 21 点，请停牌。';
    const risk = transfer ? ' 转送会让庄家爆牌时，庄家有一半机会退牌。退回的牌不能换。' : '';
    if (h.peeked)
      return (
        `牌顶 ${h.peeked} · 要牌后 ${bj([...h.bottom, h.peeked]) + h.plus} 点。停牌则留给庄家。` +
        risk
      );
    // 只排除玩家已见过的牌；庄家暗牌仍在未知牌池中。
    const visible = h.bottom.concat(
      advanced(h) ? h.top : h.top.slice(0, 1),
      h.art?.hiddenBurn ? h.discard.slice(0, -1) : h.discard,
    );
    const unknown = pack.filter((c) => !visible.includes(c));
    const bust = unknown.filter((c) => bj([...h.bottom, c]) + h.plus > 21).length;
    const warning =
      advanced(h) && bj(h.top) >= 17 ? '庄家已停在 ' + bj(h.top) + ' 点' : '庄家不足 17 必补';
    const rule = h.duel
      ? '庄家可能在硬 16 停牌。'
      : h.policy?.stand16
        ? window.Balance.opponents.hints.bj
        : warning + ' · ';
    return `${rule}未见牌中 ${bust}/${unknown.length} 张会让你爆牌。` + risk;
  }

  // 简化百家乐。window 只改展示索引，庄闲实体牌和补牌顺序不动。
  const sides = ['庄', '闲'];
  const bac = (cards) => sum(cards) % 10;
  const side = (h, i) => (i === 0 ? h.top : h.bottom);
  const visible = (h, i) => Number(h.window === i);
  const front = (h, i) => side(h, i)[visible(h, i)];
  const stopFee = (h) => h.stake / 5;
  const bacScore = (h, i) =>
    (sum(side(h, i)) - (h.art?.ten === i ? value(front(h, i)) : 0) + 10) % 10;
  const needsDraw = (h, i) => {
    const k = h.duel?.effect;
    if (k === 14 && i === h.pick) return false;
    if (h.art?.third === i || (k === 5 && i === h.pick) || (k === 9 && i !== h.pick)) return true;
    return bacScore(h, i) <= 5;
  };
  function initBac(h) {
    Object.assign(h, { phase: advanced(h) ? 'peek' : 'pick', window: -1, shown: [false, false] });
    say(h, '庄、闲各自看起手个位，0–5 补一张，6–9 不补。');
    if (h.hell)
      say(
        h,
        `选边后不能改。亮起补牌灯时，可花 ${stopFee(h)} 枚拦下一侧的补牌，最多亏 ${h.stake} 枚。`,
      );
    let peek = -1;
    if (trick(h) && h.npcReady) {
      const target = Math.floor(random(h) * 2);
      if (h.npc === '程夏') {
        if (random(h) < 0.8) {
          peek = target;
          npcSpend(h, '一侧复看');
          if (!hidden(h)) say(h, '程夏先锁定一侧，再复看暗牌。');
          h.review.push(`复盘：程夏看的是${sides[peek]}。`);
        }
      } else if (hidden(h)) {
        const attempt = h.final || random(h) < 0.82;
        if (seal(h, '挪一扇窗', target, attempt)) h.window = target;
        const mark = random(h) < 0.75 ? target : 1 - target;
        say(h, `${h.npc}：「两扇窗都没动。」${sides[mark]}窗边有一道旧压痕。`);
        if (h.trace.proof) say(h, `确证：${sides[target]}窗的第二张牌移到了明位。`);
      } else if (random(h) < 0.8) {
        npcSpend(h, '挪一扇窗');
        h.window = target;
        say(
          h,
          `${h.npc}明挪${sides[target]}窗：${side(h, target)[0]} 换成 ${front(h, target)}，只换展示。`,
        );
      }
    }
    // 换窗者见过原明牌和新明牌；仅成功换位才看全这一侧，不另给一次复看。
    if (h.window >= 0) peek = h.window;
    h.looked = peek >= 0;
    if (h.policy) say(h, window.Balance.opponents.hints.bac);
    // 只用桌上明牌、自己的查看机会和偏好，先于玩家锁定选择。
    const estimate = (i) => {
      if (peek === i) {
        // NPC 看过一侧也只形成有限判断：知道的信息会提高判断质量，但不会直接等价于知道胜负。
        const high = bac(side(h, i)) > 5;
        const cue = random(h) < (h.npc === '程夏' ? 0.66 : 0.6) ? high : !high;
        return (cue ? 5.15 : 4.55) + random(h) * 0.45;
      }
      const n = value(front(h, i)) % 10;
      return 4.55 + (n >= 6 ? (n - 5) * 0.16 : 0) + random(h) * 0.9;
    };
    h.prediction = estimate(0) > estimate(1) + (h.npc === '陆小满' ? 0.25 : 0) ? 0 : 1;
    // 普通客更常说出基于明牌的判断；仍可能误判或故意反着说。
    const misdirect =
      window.Duels?.profile(h)?.lie ?? h.policy?.misdirect ?? (h.npc === '程夏' ? 0.48 : 0.42);
    const tip = random(h) < misdirect ? 1 - h.prediction : h.prediction;
    h.tip = tip;
    if (h.final)
      say(h, `${h.npc}：「我想看${sides[tip]}窗。」双方各猜一边，只有一人猜中才分胜负。`);
    else say(h, `${h.npc}：「我看好${sides[tip]}。」这句话未必可信。`);
    h.review.push(
      `复盘：${h.npc}锁定${sides[h.prediction]}，${h.prediction === tip ? '说出了倾向' : '故意说了另一边'}。`,
    );
  }
  function lockBac(h, pick) {
    h.pick = pick;
    say(h, `你选${sides[pick]}${h.final ? `，${h.npc}选${sides[h.prediction]}` : ''}。`);
    if (h.duel && window.Duels.begin(h, random)) return;
    afterLock(h);
  }
  function afterLock(h) {
    const pick = h.pick;
    if (h.duel || h.art?.items.length) {
      h.phase = 'intervene';
      return;
    }
    // 锁边后只公开补牌灯。终局选同边必平，不提供无效的付费动作。
    if (h.hell && !(h.final && pick === h.prediction) && [0, 1].some((i) => needsDraw(h, i))) {
      h.phase = 'intervene';
      return;
    }
    settleBac(h);
  }
  function dealBac(h, stop = -1) {
    const k = h.duel?.effect,
      me = h.pick;
    const order = h.art?.fork ? [me, 1 - me] : k === 15 ? [1, 0] : [0, 1];
    for (const i of order) {
      if (i === stop || !needsDraw(h, i)) continue;
      const cards = side(h, i),
        before = bacScore(h, i);
      if (k === 4 && i !== me && value(last(h.deck)) >= 6) {
        draw(h, h.discard);
        continue;
      }
      draw(h, cards);
      if (i !== me && k === 10 && bacScore(h, i) < before) h.discard.push(cards.pop());
      if (i !== me && k === 12) {
        const old = bacScore(h, i),
          first = cards.pop();
        draw(h, cards);
        if (old >= bacScore(h, i)) {
          h.discard.push(cards.pop());
          cards.push(first);
        } else h.discard.push(first);
      }
    }
    h.stopSide = stop;
    if (
      [
        ...(h.top.length === 3 && h.bottom.length === 3 ? ['snow'] : []),
        'erase',
        'scales',
        'drain',
      ].some((id) => window.Arts.can(h, id))
    ) {
      h.phase = 'weigh';
      return;
    }
    weigh(h);
  }
  function weigh(h) {
    const k = h.duel?.effect,
      me = h.pick,
      other = 1 - me,
      points = [bacScore(h, 0), bacScore(h, 1)];
    if (h.art?.frozen != null) {
      const i = h.art.frozen;
      points[i] = (points[i] + 10 - value(side(h, i)[2])) % 10;
    }
    if ([1, 6].includes(k) || (k === 19 && points[other] < 9)) points[other]++;
    if ([8, 18].includes(k)) points[me]--;
    const steal = h.art?.drain || 0;
    points[me] = (points[me] + 10 + steal) % 10;
    points[other] = (points[other] + 10 - steal) % 10;
    h.scores = points;
    const diff = points[me] - points[other];
    const tie = h.art?.scales && Math.abs(diff) <= 2 && (diff < 0 || h.hell);
    if (tie) say(h, '天平把这一手改判为和局。');
    payBac(h, h.stopSide, points[0], points[1], tie ? 0 : Math.sign(diff));
  }
  function settleBac(h, stop = -1) {
    const pick = h.pick;
    for (const i of [0, 1]) {
      const cards = side(h, i),
        n = bac(cards);
      if (i === stop) {
        say(h, `${sides[i]}起手 ${n} 点，你拦下了这次补牌。`);
        continue;
      }
      if (n <= 5) draw(h, cards);
      say(h, `${sides[i]}起手 ${n} 点，${n <= 5 ? '补到 ' + last(cards) : '不补'}。`);
    }
    const a = bac(h.top),
      b = bac(h.bottom);
    const outcome = h.final && pick === h.prediction ? 0 : Math.sign(a - b) * (pick === 0 ? 1 : -1);
    payBac(h, stop, a, b, outcome);
  }
  function payBac(h, stop, a, b, outcome) {
    const pick = h.pick;
    const detail = h.final
      ? `，你选${sides[pick]}、${h.npc}选${sides[h.prediction]}`
      : `，你选${sides[pick]}`;
    // 只从返还额扣费；暗招罚款再由 finish 按剩余额度结算。
    const fee = stop < 0 ? 0 : Math.min(stopFee(h), (1 + outcome) * h.stake);
    const cost = stop < 0 ? '' : `，拦牌实扣 ${fee} 枚${fee ? '' : '（已封顶）'}`;
    finish(h, outcome * h.stake - fee, `庄 ${a} 点，闲 ${b} 点${detail}${cost}`);
  }
  function bacMenu(h, add, use) {
    if (h.phase === 'weigh') {
      add('deal', '开牌结算', () => weigh(h));
      return '补牌落桌了。暗牌还没翻开，这是最后一次动手的机会。';
    }
    if (h.phase === 'intervene' && (h.duel || h.art?.items.length)) {
      add('deal', '照常开牌', () => dealBac(h));
      if (h.hell)
        sides.forEach((s, i) => {
          if (needsDraw(h, i))
            add('stop' + i, '拦' + s + '补牌 · ' + stopFee(h) + ' 枚', () => dealBac(h, i));
        });
      return (
        '已押' +
        sides[h.pick] +
        '。' +
        sides.map((s, i) => s + (needsDraw(h, i) ? '要补' : '停牌')).join('，') +
        '。' +
        (h.hell ? '拦牌费从返还里扣。' : '')
      );
    }
    if (h.hell && h.phase === 'intervene') {
      add('deal', '照常补牌', () => settleBac(h));
      sides.forEach((s, i) => {
        if (needsDraw(h, i))
          add('stop' + i, `拦${s}补牌 · ${stopFee(h)} 枚`, () => settleBac(h, i));
      });
      return `已选${sides[h.pick]}。可拦一侧，让它保留起手点数。和局也扣费，最多亏 ${h.stake} 枚。`;
    }
    if (h.phase === 'peek') {
      sides.forEach((s, i) =>
        add('peek' + i, `看${s}走势`, () => {
          const truth = bac(side(h, i)) <= 5;
          const cue = random(h) < 0.6 ? truth : !truth;
          h.bacIntelUsed = true;
          h.phase = 'pick';
          say(h, `${s}侧深读：线索偏向${cue ? '补牌' : '停牌'}，约六成可信；没有翻出具体点数。`);
        }),
      );
      return '进阶桌：先深读一侧走势，再选择庄或闲；信息更可靠，但仍不是明牌。';
    }
    sides.forEach((s, i) => add('pick' + i, `选${s}`, () => lockBac(h, i)));
    accuse(h, add);
    if (!h.final && !h.bacIntelUsed && h.variant === 'normal')
      sides.forEach((s, i) =>
        add('scan' + i, `察看${s}走势`, () => {
          h.bacIntelUsed = true;
          const truth = bac(side(h, i)) <= 5;
          const cue = random(h) < 0.52 ? truth : !truth;
          say(h, `${s}侧快扫：线索偏向${cue ? '补牌' : '停牌'}，只比猜测略可靠；具体点数仍未知。`);
        }),
      );
    if (!h.final && !h.bacIntelUsed && h.variant === 'open')
      sides.forEach((s, i) =>
        add('inspect' + i, `精查${s}一侧`, () => {
          h.bacIntelUsed = true;
          const truth = bac(side(h, i)) <= 5;
          const cue = random(h) < 0.56 ? truth : !truth;
          say(
            h,
            `${s}侧公开精查：线索偏向${cue ? '补牌' : '停牌'}，可信度高于基础桌，但仍不翻具体点数。`,
          );
        }),
      );
    if (tactics(h) && !h.bacIntelUsed && !h.readUsed && h.tip !== undefined)
      add(
        'readtip',
        `辨口风 · ${oddsLabel(h, '识局', 11)}`,
        () => {
          h.bacIntelUsed = true;
          h.readUsed = true;
          const ok = roll(h, '你', '识局', level(h, '识局'), 11, false);
          say(
            h,
            ok
              ? `识局成立：刚才那句话${h.tip === h.prediction ? '接近真实倾向' : '是在故意误导'}。`
              : '识局未达标：只能确认这句话有表演成分，分不清真假。',
          );
        },
        true,
      );
    if (canDeceive(h) && !h.bacIntelUsed)
      sides.forEach(
        (s, i) =>
          !h.shown[i] &&
          add(
            'sneak' + i,
            `偷看${s} · ${oddsLabel(h, '稳手', 11)}`,
            () => {
              h.bacIntelUsed = true;
              hiddenMove(
                h,
                { kind: 'bacPeek', side: i },
                11,
                `你掀起了${s}侧的牌角。`,
                '你没找到安全的遮挡角度，什么也没看清。',
              );
            },
            true,
          ),
      );
    use('both', '两边都看', '听两边补牌线', () => {
      const same = bac(h.top) <= 5 === bac(h.bottom) <= 5;
      say(
        h,
        `双窗试听：两侧补牌节奏${same ? '同线' : '不同线'}。不指出哪一侧补或停，也不揭具体点数。`,
      );
    });
    use('looked', '有看过，还是只说过', '核对查看记录', () => {
      say(h, h.looked ? '对手在表态前看过一侧暗牌。' : '对手在表态前没有查看暗牌。');
    });
    sides.forEach((s, i) => {
      const line = () => say(h, `${s}方${bac(side(h, i)) <= 5 ? '要' : '不'}补牌。`);
      use('line' + i, '问一条补牌线', `${s}补不补`, line);
      use('draw' + i, '双窗试听', `${s}补不补`, line);
      if (!h.shown.some(Boolean))
        use('window' + i, '一面完整的窗', `翻开${s}暗牌`, () => {
          h.shown[i] = true;
          say(h, `${s}起手 ${bac(side(h, i))} 点。`);
        });
      use('offset' + i, '找错位', `核对${s}窗`, () => {
        // 叫穿复原后仍能查到发生过的换位；查到确证本身不消耗叫穿。
        const moved = h.window === i || (h.trace && h.trace.active && h.trace.target === i);
        if (moved && h.trace) h.trace.proof = true;
        say(h, `${s}窗本手${moved ? '改过' : '未改过'}展示位置。`);
      });
      if (h.level >= 2)
        use('zero' + i, '双窗试听', `${s}暗牌是否为零`, () => {
          const zero = value(side(h, i)[1 - visible(h, i)]) === 10;
          say(h, `${s}方当前暗牌${zero ? '是' : '不是'}零点牌。`);
        });
    });
    if (h.trace && !h.called && h.call)
      return h.trace.proof
        ? `记录确证：${sides[h.trace.target]}窗错位，可直接叫穿。`
        : '叫穿错位可看全该侧两张牌，不改点数。也可直接选边。';
    if (h.hell)
      return `先选边，再看哪侧要补牌。可花 ${stopFee(h)} 枚拦一次。${h.final ? '双方选同边直接算和。' : ''}`;
    return '选边后各自补牌，只比个位。' + (h.final ? '双方选同边或点数相同记平。' : '同点退回。');
  }

  // 单挑德州。先按牌型，再按该牌型的关键点数、踢脚依次比较。
  const categories = ['高牌', '一对', '两对', '三条', '顺子', '同花', '葫芦', '四条', '同花顺'];
  const streets = ['翻前', '翻牌', '转牌', '河牌'];
  function straight(ranks) {
    const set = new Set(ranks);
    if (set.has(14)) set.add(1);
    let run = 0;
    for (let i = 14; i >= 1; i--) {
      run = set.has(i) ? run + 1 : 0;
      if (run === 5) return i + 4;
    }
    return 0;
  }
  function poker(cards) {
    const counts = Array(15).fill(0),
      suits = {};
    for (const card of cards) {
      const r = rank(card),
        s = suit(card);
      counts[r]++;
      if (!suits[s]) suits[s] = [];
      suits[s].push(r);
    }
    const ranks = [],
      pairs = [],
      trips = [];
    for (let r = 14; r >= 2; r--) {
      if (counts[r]) ranks.push(r);
      if (counts[r] >= 2) pairs.push(r);
      if (counts[r] >= 3) trips.push(r);
    }
    function score(type, ...keys) {
      let weight = type;
      for (let i = 0; i < 5; i++) weight = weight * 15 + (keys[i] || 0);
      return { type, high: keys[0], weight };
    }
    const flush = Object.values(suits).find((a) => a.length >= 5);
    const sf = flush && straight(flush);
    if (sf) return score(8, sf);
    const quad = ranks.find((r) => counts[r] === 4);
    if (quad)
      return score(
        7,
        quad,
        ranks.find((r) => r !== quad),
      );
    if (trips.length && pairs.length > 1)
      return score(
        6,
        trips[0],
        pairs.find((r) => r !== trips[0]),
      );
    if (flush) return score(5, ...flush.sort((a, b) => b - a));
    const run = straight(ranks);
    if (run) return score(4, run);
    if (trips.length) return score(3, trips[0], ...ranks.filter((r) => r !== trips[0]).slice(0, 2));
    if (pairs.length >= 2)
      return score(
        2,
        pairs[0],
        pairs[1],
        ranks.find((r) => !pairs.slice(0, 2).includes(r)),
      );
    if (pairs.length) return score(1, pairs[0], ...ranks.filter((r) => r !== pairs[0]).slice(0, 3));
    return score(0, ...ranks);
  }
  // 地狱德州：A 算 1，不计顺子和同花。先凑五个不同点数，缺牌才从最小对子补起。
  const lowRank = (c) => (rank(c) === 14 ? 1 : rank(c));
  const lowRule = '七选五比小：A 算 1，顺子和同花不算。散牌胜对子。';
  function lowFive(ranks) {
    // 七张牌中总能去掉四条里的至少一张，最小组合最多有三张同点。
    const counts = Array(14).fill(0),
      picked = Array(14).fill(0);
    for (const r of ranks) counts[r]++;
    let left = 5;
    for (let n = 1; n <= 3 && left; n++) {
      for (let r = 1; r <= 13 && left; r++) {
        if (counts[r] < n) continue;
        picked[r]++;
        left--;
      }
    }
    // 先比三条或对子本身，再比踢脚；花色不破同分。
    const keys = [];
    let type = 0;
    for (let n = 3; n >= 1; n--) {
      for (let r = 13; r >= 1; r--) {
        if (picked[r] !== n) continue;
        if (n === 3) type = 3;
        if (n === 2) type = type === 3 ? 6 : type + 1;
        for (let i = 0; i < n; i++) keys.push(r);
      }
    }
    return { type, keys, weight: keys.reduce((w, r) => w * 15 + r, type) };
  }
  function lowName(best) {
    const ranks = best.keys.map((r) => (r === 1 ? 'A' : faces[r - 2]));
    return `${best.type ? categories[best.type] : '散牌'} ${ranks.join('·')}`;
  }
  const limit = (h) => h.cap || h.stake; // 旧存档没有 cap
  const pot = (h) => h.mine + h.theirs;
  const style = (h) =>
    h.npc === '陈遇' ? 0.16 : h.npc === '许算盘' ? -0.14 : h.npc === '周岑' ? 0.08 : 0;
  function initTx(h) {
    Object.assign(h, {
      phase: 'bet',
      street: 0,
      mine: 1,
      theirs: 1,
      minRaise: 1,
      myShow: -1,
      theirShow: -1,
      showdown: false,
      tempo: 0,
      npcBluff: false,
      playerPressure: 0,
    });
    say(h, `双方各下底注 1 枚，每人整手最多 ${limit(h)} 枚。翻前你先，翻后${h.npc}先。`);
    if (!h.duel)
      say(h, `牌风：${h.policy ? window.Balance.opponents.hints.tx : txHabit(h.npc).note}`);
    if (h.hell) {
      say(h, lowRule + '散牌从最大一张往下比，越小越好。最小的是 5、4、3、2、A。');
      say(h, '一对胜两对，两对胜三条，三条胜葫芦。同牌型先比成组的牌，再比剩下的牌。');
    }
    if (advanced(h)) say(h, '翻牌后双方同时公开一张自选底牌。');
    if (hidden(h)) say(h, '合法诈唬不能叫穿。');
    if (h.variant === 'open' && h.npcReady && h.npc === '周岑')
      say(h, '周岑可在翻牌时先亮后问。合法诈唬不能叫穿。');
    if (trick(h) && h.npcReady && h.npc === '陈遇') {
      h.tempo = h.final || random(h) < 0.55 ? 1 : 2;
      if (!hidden(h)) say(h, '陈遇可在翻牌或转牌反拍。合法诈唬不能叫穿。');
    }
  }
  // 幻术不替换牌堆里的实体，也不能靠按钮消失探测对手暗牌。
  function shadowHand(h) {
    const s = h.art?.shadow;
    if (!s || s.faded || h.board.includes(s.face) || h.top[h.theirShow] === s.face) return h.bottom;
    return h.bottom.map((c, i) => (i === s.i ? s.face : c));
  }
  function showdown(h) {
    h.showdown = true;
    if (h.art?.shadow && (h.top.includes(h.art.shadow.face) || h.board.includes(h.art.shadow.face)))
      h.art.shadow.faded = true;
    const hand = shadowHand(h);
    if (h.art?.shadow?.faded) say(h, '真牌现身，牌影散了。按原牌结算。');
    if (h.hell) {
      const me = lowFive(hand.concat(h.board).map(lowRank)),
        them = lowFive(h.top.concat(h.board).map(lowRank));
      const outcome = Math.sign(them.weight - me.weight);
      return finish(
        h,
        outcome * h.mine,
        `比小：你${lowName(me)}，${h.npc}${lowName(them)}${outcome ? '' : '，平分底池'}`,
      );
    }
    const me = poker(hand.concat(h.board)),
      them = poker(h.top.concat(h.board));
    const outcome = Math.sign(me.weight - them.weight);
    finish(
      h,
      outcome * h.mine,
      `你${categories[me.type]}，${h.npc}${categories[them.type]}${outcome ? '' : '，平分底池'}`,
    );
  }
  function fold(h, player) {
    if (h.art) h.art.folded = player;
    // 未被跟上的部分不计入净收支。
    const matched = Math.min(h.mine, h.theirs);
    const excess = Math.abs(h.mine - h.theirs);
    say(h, `退还${player ? h.npc : '你'}未被跟上的 ${excess} 枚。`);
    // 只记玩家实际收到的退款。归并投入后，mine 仍表示参与比牌的金额。
    h.txRefund = h.mine - matched;
    h.mine = h.theirs = matched;
    finish(h, (player ? -1 : 1) * matched, `${player ? '你' : h.npc}弃牌`);
  }
  function chooseShow(h) {
    const impact = (c) => {
      const pair = h.board.some((b) => rank(b) === rank(c));
      return h.hell ? 14 - lowRank(c) - (pair ? 13 : 0) : rank(c) + (pair ? 12 : 0);
    };
    const best = impact(h.top[0]) > impact(h.top[1]) ? 0 : 1;
    return random(h) < 0.68 ? best : 1 - best;
  }
  function reveal(h, mine, theirs) {
    h.myShow = mine;
    if (theirs !== -1) h.theirShow = theirs;
    say(h, `你公开 ${h.bottom[mine]}${theirs !== -1 ? `，${h.npc}公开 ${h.top[theirs]}` : ''}。`);
    firstTx(h);
  }
  function nextStreet(h) {
    // 仅在双方投入相等时进入；全下也保留进阶桌翻牌亮牌窗口。
    if (h.street === 3) return showdown(h);
    h.street++;
    h.minRaise = 1;
    const n = h.street === 1 ? 3 : 1;
    for (let i = 0; i < n; i++) draw(h, h.board);
    say(h, `${streets[h.street]}：${h.board.slice(-n).join(' ')}。`);
    if (h.street === 1) {
      if (advanced(h)) {
        h.phase = 'show';
        return;
      }
      if (trick(h) && h.npcReady && h.npc === '周岑' && random(h) < 0.8) {
        npcSpend(h, '先亮后问');
        h.theirShow = chooseShow(h);
        say(h, `周岑先亮后问，公开 ${h.top[h.theirShow]}。`);
      }
      if (
        h.mine < limit(h) &&
        (tool(h, '半张名片') ||
          tool(h, '放出一张') ||
          tool(h, '只亮想说的') ||
          (tool(h, '亮一角') && h.theirShow < 0))
      ) {
        h.phase = 'show';
        return;
      }
    }
    firstTx(h);
  }
  function firstTx(h) {
    h.phase = 'bet';
    if (h.mine === limit(h)) return nextStreet(h);
    if (h.duel && window.Duels.begin(h, random)) return;
    npcTx(h, false);
  }
  // AI 只接收自己的手牌、公共牌和已亮出的一张，不用剩余牌序或玩家暗牌。
  function txAssessment(hand, board, shown) {
    const [a, b] = hand.map(rank).sort((x, y) => y - x);
    if (!board.length) {
      const v =
        a === b
          ? 0.6 + a * 0.025
          : 0.05 +
            (a * 2 + b) / 62 +
            (suit(hand[0]) === suit(hand[1]) ? 0.07 : 0) +
            (a - b === 1 ? 0.04 : 0);
      return { v, shared: false, contribution: '起手结构', type: -1 };
    }
    const all = hand.concat(board),
      best = poker(all);
    const boardBest = board.length === 5 ? poker(board) : null;
    const shared = !!boardBest && best.weight === boardBest.weight;
    const lockedTie = !!boardBest && boardBest.type === 8 && boardBest.high === 14;
    let v;
    if (shared) {
      // 河牌公共五张本身就是最佳牌时，强公牌属于双方共同资源，不是私牌优势。
      v = 0.22;
    } else {
      v = [0.09, 0.39, 0.64, 0.75, 0.82, 0.88, 0.93, 0.98, 1][best.type];
      v += best.type <= 1 ? best.high / 70 : best.high / 180;
      if (best.type === 1 && a !== best.high && b !== best.high) v -= 0.23;
    }
    let draw = false;
    if (board.length < 5 && best.type < 4) {
      const flushDraw = hand.some((c) => all.filter((t) => suit(t) === suit(c)).length === 4);
      const ranks = all.map(rank);
      const straightDraw = faces.some((_, i) => straight([...ranks, i + 2]));
      draw = flushDraw || straightDraw;
      if (draw) v += 0.13;
    }
    if (shown) {
      if (board.some((c) => rank(c) === rank(shown))) v -= 0.14;
      else if (rank(shown) >= 12) v -= 0.05;
      else v += 0.04;
      if (board.filter((c) => suit(c) === suit(shown)).length >= 3) v -= 0.07;
    }
    const contribution = shared
      ? '公牌主导，私牌没有抬高最终牌型'
      : best.type >= 4
        ? '私牌明显参与成牌'
        : draw
          ? '私牌带来听牌潜力'
          : best.type >= 2
            ? '私牌形成实质补强'
            : '私牌只提供有限补强';
    return {
      v: Math.max(0.05, Math.min(1.05, v)),
      shared,
      lockedTie,
      contribution,
      type: best.type,
    };
  }
  // 只从完整牌组扣除已知牌。前几街独立抽样，不消耗实际发牌或行动随机数。
  // 河牌按点数枚举可能的底牌，用每个点数剩余的张数加权。
  function lowAssessment(hand, board, shown) {
    const mine = hand.map(lowRank),
      table = board.map(lowRank),
      seen = shown ? [lowRank(shown)] : [];
    const known = [...mine, ...table, ...seen];
    const counts = Array(14).fill(4);
    for (const r of known) counts[r]--;
    let points = 0,
      total = 0,
      shared = false,
      lockedTie = false;
    function compare(own, other, ways) {
      points += (1 + Math.sign(other - own)) * ways;
      total += 2 * ways;
    }
    if (table.length === 5) {
      const own = lowFive([...table, ...mine]).weight;
      shared = own === lowFive(table).weight;
      let ties = 0;
      const check = (cards, ways) => {
        if (!ways) return;
        const other = lowFive(cards).weight;
        if (own === other) ties += 2 * ways;
        compare(own, other, ways);
      };
      for (let a = 1; a <= 13; a++) {
        if (shown) check([...table, ...seen, a], counts[a]);
        else {
          for (let b = a; b <= 13; b++) {
            const ways = a === b ? (counts[a] * (counts[a] - 1)) / 2 : counts[a] * counts[b];
            check([...table, a, b], ways);
          }
        }
      }
      lockedTie = ties === total;
    } else {
      const pool = [];
      for (let r = 1; r <= 13; r++) {
        for (let n = 0; n < counts[r]; n++) pool.push(r);
      }
      const sampler = { rng: known.reduce((s, r) => s * 17 + r, 1) };
      const missing = 5 - table.length;
      for (let trial = 0; trial < 96; trial++) {
        for (let i = 0; i < missing + 2 - seen.length; i++) {
          const j = i + Math.floor(random(sampler) * (pool.length - i));
          [pool[i], pool[j]] = [pool[j], pool[i]];
        }
        const river = table.concat(pool.slice(0, missing));
        const other = seen.concat(pool.slice(missing, missing + 2 - seen.length));
        compare(lowFive(river.concat(mine)).weight, lowFive(river.concat(other)).weight, 1);
      }
    }
    const v = points / total;
    const contribution = v > 0.6 ? '小牌占优' : v < 0.4 ? '小牌落后' : '比小胜负难料';
    return { v, shared, lockedTie, contribution };
  }
  const txHabit = (npc) =>
    npc === '陈遇'
      ? {
          name: '中段持续施压',
          bluff: 0.18,
          open: 0.08,
          note: '陈遇通常用中等尺寸连续施压。',
        }
      : npc === '许算盘'
        ? {
            name: '赔率收紧',
            bluff: 0.08,
            open: -0.08,
            note: '许算盘先看跟注价格，边缘牌很少主动扩池；偶尔用小注伪装价值。',
          }
        : npc === '周岑'
          ? {
              name: '小注问路',
              bluff: 0.14,
              open: -0.02,
              note: '周岑偏爱小注问路。',
            }
          : { name: '常规', bluff: 0.11, open: 0, note: '这名牌客按常规牌力与底池价格行动。' };
  // 以开注前的底池计算该牌客在本街的惯用尺寸。比较时同样受上限和最小注约束。
  function usualOpen(h) {
    const habit = window.Duels?.profile(h) || txHabit(h.npc);
    const fraction = [0.55, 0.5, 0.6, 0.7][h.street] + style(h) + habit.open;
    return Math.min(limit(h) - h.mine, Math.max(h.minRaise, Math.round(pot(h) * fraction)));
  }
  // 口头施压只随一次真实的半池下注发出，不占出招位，不掷检定骰。
  function bet(h, size, claim) {
    h.pending = null;
    if (claim) {
      h.talked = true;
      say(
        h,
        claim === 'strong' ? '你：「这张正好让我成牌。」' : '你：「没等到想要的牌，试试吧。」',
      );
    }
    say(h, `你${h.mine < h.theirs ? '跟上再加' : '开注'} ${size} 枚。`);
    h.mine = h.theirs + size;
    h.minRaise = size;
    h.raises = (h.raises || 0) + 1;
    if (h.duel) h.duel.raises = h.raises;
    npcTx(h, true, claim);
  }
  function talkMenu(h, add) {
    const size = h.pending.size,
      cost = h.theirs - h.mine;
    add('strong', '报强 · 逼退', () => bet(h, size, 'strong'));
    add('weak', '示弱 · 诱跟', () => bet(h, size, 'weak'));
    add(
      'cancel',
      '再想想',
      () => {
        h.pending = null;
      },
      true,
    );
    return `本手一次，${cost ? '先跟 ' + cost + ' 再加' : '开注'} ${size} 枚，共付 ${size + cost}。对方会对照亮牌和下注记录，也可能反着读。`;
  }
  function readClaim(h, claim) {
    const shown = h.myShow < 0 ? null : h.bottom[h.myShow];
    const pair = shown && h.board.some((c) => rank(c) === rank(shown));
    const credible = h.hell ? shown && !pair && lowRank(shown) <= 5 : pair;
    const doubt =
      (h.npc === '陈遇' ? 0.42 : h.npc === '许算盘' ? 0.22 : 0.32) +
      (claim === 'strong'
        ? (credible ? -0.18 : 0) + (h.raises >= 2 ? 0.28 : 0)
        : credible
          ? 0.4
          : 0);
    const reverse = !h.art?.silent && random(h) < doubt;
    h.review.push(
      `复盘：${streets[h.street]}你${claim === 'strong' ? '报强' : '示弱'}，${h.npc}${reverse ? '反着读了这句话' : '信了你的说法'}。`,
    );
    return (claim === 'strong' ? -0.16 : 0.16) * (reverse ? -1 : 1);
  }
  function npcTx(h, responding, claim) {
    const cost = h.mine - h.theirs;
    const assess = h.hell ? lowAssessment : txAssessment;
    const read = assess(h.top, h.board, h.myShow < 0 ? null : h.bottom[h.myShow]);
    const v = read.v,
      bias = style(h),
      habit = window.Duels?.profile(h) || txHabit(h.npc);
    const tempo = !responding && h.tempo === h.street && h.npcReady;
    if (tempo) {
      npcSpend(h, '反拍');
      say(h, '陈遇的手停在筹码旁，等了一拍。');
      h.review.push(
        `复盘：陈遇在${streets[h.street]}用了反拍；这是节奏变化，不是违规假动作，也不改变牌面。`,
      );
    }
    const sharedLock = read.shared && h.board.length === 5;
    const baseBluff = habit.bluff + (h.duel?.brave ? 0.26 : 0) + Math.max(0, bias) * 0.35;
    // 合法诈唬只改变下注选择；与需要稳手检定、可能被叫穿的“强牌假动作”严格分离。
    const bluff =
      !tempo &&
      !sharedLock &&
      h.mine < limit(h) &&
      v < 0.49 &&
      random(h) < baseBluff * (cost ? 0.28 : 1);
    let pressure =
      v +
      bias * 0.55 +
      random(h) * 0.28 -
      0.14 +
      (claim ? readClaim(h, claim) : 0) -
      (cost ? h.playerPressure || 0 : 0);
    if (h.duel) {
      pressure += window.Duels.adjust(h, cost, v);
      if (h.duel.clear && h.playerPressure && cost) {
        pressure += h.playerPressure;
        h.duel.clear = false;
      }
    }
    if (h.npc === '许算盘' && cost) pressure -= Math.min(0.12, (cost / Math.max(1, pot(h))) * 0.12);
    if (h.npc === '周岑' && h.theirShow >= 0 && !cost) pressure += 0.05;
    if (cost && h.playerPressure) {
      h.playerPressure = 0;
      h.review.push(
        `复盘：${streets[h.street]}这笔下注用上了强牌假动作；它属于可被叫穿的违规手法，不是正常诈唬。`,
      );
    }
    const odds = cost / (pot(h) + cost);
    const source = sharedLock ? '公牌已锁住共同强度，私牌没有形成独占优势' : read.contribution;
    if (read.lockedTie) {
      h.npcBluff = false;
      h.theirs = h.mine;
      say(h, cost ? `${h.npc}跟注 ${cost} 枚。` : `${h.npc}过牌。`);
      h.review.push(
        h.hell
          ? `复盘：剩下的暗牌无论是什么，双方比小都打平，${h.npc}不再加注。`
          : `复盘：河牌皇家同花顺完全来自公牌，双方最佳五张已锁平；${h.npc}不会把公共牌当成私有优势继续加注。`,
      );
      if (responding) nextStreet(h);
      return;
    }
    // 普通客面对小注偏谨慎，仅提高边缘牌的跟注门槛，不改诈唬和加注。
    const caution =
      odds <= 0.25 && !sharedLock
        ? (h.policy?.caution ?? 0) + (h.street ? (h.policy?.edge ?? 0) : 0)
        : 0;
    if (cost && !bluff && pressure < caution + 0.13 + odds * 0.93) {
      h.review.push(
        `复盘：${h.npc}在${streets[h.street]}选择收紧；依据是${source}，同时跟注价格约占底池 ${Math.round(odds * 100)}%。`,
      );
      return fold(h, false);
    }
    let raise =
      bluff ||
      (!sharedLock &&
        (cost
          ? pressure > 0.76 + (h.policy?.reserve ?? 0)
          : random(h) <
            v * 0.72 +
              bias +
              habit.open +
              (h.duel ? window.Duels.adjust(h, cost, v) : 0) -
              0.04 -
              (h.policy?.reserve ?? 0)));
    if (h.duel?.effect === 14 && h.street === 3 && !cost) raise = true;
    if (sharedLock || (h.duel?.effect === 8 && h.street === 1)) raise = false;
    if (raise && h.mine < limit(h) && !tempo) {
      h.usual = cost ? 0 : usualOpen(h);
      const r = random(h);
      let size = h.usual;
      if (cost) size = Math.round(pot(h) * (r < 0.65 ? 0.45 : 0.9));
      else if (h.npc === '许算盘' && bluff) size = Math.max(h.minRaise, Math.round(pot(h) * 0.35));
      else if (h.npc === '周岑' && bluff && r > 0.55) size = Math.ceil(pot(h) * 0.9);
      else if (r < 0.2) size = Math.floor(size / 2);
      else if (r >= 0.8) size = Math.ceil(size * 1.6);
      if (h.duel?.effect === 14 && h.street === 3) size = pot(h);
      const more = Math.min(limit(h) - h.mine, Math.max(h.minRaise, size));
      h.theirs = h.mine + more;
      h.minRaise = more;
      h.npcBluff = bluff;
      say(
        h,
        `${h.npc}${cost ? '跟上再加' : '开注'} ${more} 枚${h.theirs === limit(h) ? '，到顶' : ''}。`,
      );
      h.review.push(
        bluff
          ? `复盘：${h.npc}在${streets[h.street]}偏离“${habit.name}”的常规线，做了一次合法诈唬；依据是公开节奏与下注空间，不涉及违规假动作。`
          : `复盘：${h.npc}在${streets[h.street]}按“${habit.name}”下注；${source}，所以选择${cost ? '再加压' : '主动开注'}。`,
      );
      return;
    }
    h.npcBluff = false;
    h.theirs = h.mine;
    say(h, cost ? `${h.npc}跟注 ${cost} 枚。` : `${h.npc}过牌。`);
    h.review.push(
      `复盘：${h.npc}在${streets[h.street]}按“${habit.name}”选择${cost ? '跟注' : '过牌'}；${source}，没有把公牌强度误当成私牌优势。`,
    );
    if (responding) nextStreet(h);
  }
  function txMenu(h, add, use) {
    if (h.phase === 'show') {
      if (!advanced(h)) add('skip', '不亮牌', () => firstTx(h));
      if (advanced(h) || (tool(h, '半张名片') && h.level >= 2)) {
        h.bottom.forEach((c, i) =>
          add('show' + i, `${advanced(h) ? '亮出' : '半张名片 · 亮'} ${c}`, () => {
            if (!advanced(h)) spend(h, '半张名片');
            reveal(h, i, advanced(h) ? chooseShow(h) : -1);
          }),
        );
      } else
        use('randomShow', '半张名片', '随机亮一张', () => reveal(h, Math.floor(random(h) * 2), -1));
      use('release', '放出一张', '随机亮一张', () => reveal(h, Math.floor(random(h) * 2), -1));
      h.bottom.forEach((c, i) =>
        use('select' + i, '只亮想说的', `亮 ${c}`, () => reveal(h, i, -1)),
      );
      if (h.theirShow < 0)
        use('exchange', '亮一角', '双方随机亮牌', () =>
          reveal(h, Math.floor(random(h) * 2), Math.floor(random(h) * 2)),
        );
      return advanced(h)
        ? '翻牌后各亮一张，选你想展示的底牌。'
        : '翻牌下注前，可亮一张真牌诱导对方。';
    }
    const cost = h.theirs - h.mine,
      room = h.duel?.effect === 8 && h.street === 1 ? 0 : limit(h) - h.theirs;
    if (tactics(h) && cost && h.duel?.blind !== h.street && !h.readUsed && h.npcBluff !== undefined)
      add(
        'readbet',
        `读下注 · ${oddsLabel(h, '识局', 11)}`,
        () => {
          h.readUsed = true;
          const ok = roll(h, '你', '识局', level(h, '识局'), 11, false);
          say(
            h,
            ok
              ? `识局成立：这笔下注${h.npcBluff ? '更像虚张声势' : '更像真牌施压，未必是强牌'}。`
              : '识局未达标：节奏、尺寸和牌面给出的信号互相冲突。',
          );
        },
        true,
      );
    if (canDeceive(h) && room)
      add(
        'tell',
        `强牌假动作 · ${oddsLabel(h, '稳手', 11)}`,
        () => {
          hiddenMove(
            h,
            { kind: 'txTell' },
            11,
            '假动作做成；你下一次开注或加注更容易让对手相信你很强。',
            '假动作有明显停顿，没有形成有效误导。',
          );
        },
        true,
      );
    if (cost) {
      if (h.usual)
        use('usual', '看平常怎么下', '比较开注', () => {
          const size = cost < h.usual ? '偏小' : cost > h.usual ? '偏大' : '相当';
          say(h, `对照${h.npc}在${streets[h.street]}的惯用尺寸，这笔开注${size}。`);
        });
      add('call', `跟注 ${cost}`, () => {
        h.mine = h.theirs;
        say(h, `你跟注 ${cost} 枚。`);
        nextStreet(h);
      });
    } else
      add('check', '过牌', () => {
        say(h, '你过牌。');
        if (h.street === 0) npcTx(h, true);
        else nextStreet(h);
      });
    if (room) {
      const min = Math.min(room, h.minRaise);
      const mid = Math.min(room, Math.max(min, Math.ceil((pot(h) + cost) / 2)));
      for (const size of new Set([min, mid, room])) {
        add(
          'bet' + size,
          `${cost ? '加注' : '开注'} ${size}${size === room ? ' · 到顶' : ''}`,
          () => bet(h, size),
        );
      }
      if ((trick(h) || advanced(h)) && !h.final && h.street && !h.talked && !h.playerPressure) {
        add(
          'talk',
          '放话下注',
          () => {
            h.pending = { kind: 'talk', size: mid };
          },
          true,
        );
      }
    }
    if (cost) add('fold', `弃牌 · 亏 ${h.mine}`, () => fold(h, true), true);
    const price = cost
      ? `跟 ${cost} 占跟后底池 ${Math.round((100 * cost) / (pot(h) + cost))}%，加注另计`
      : '可过牌或开注';
    return `${streets[h.street]} · 底池 ${pot(h)} · ${price} · 还可投 ${limit(h) - h.mine} 枚。${h.playerPressure ? '假动作待下注。' : ''}`;
  }

  // 菜单即合法动作集合，回调只活在本次调用内，不进入存档或 view。
  function menu(h) {
    const actions = [],
      handlers = new Map();
    function add(id, label, fn, secondary) {
      actions.push(secondary ? { id, label, secondary: true } : { id, label });
      handlers.set(id, fn);
    }
    function use(id, name, label, fn) {
      if (!tool(h, name)) return;
      add(
        id,
        `${name} · ${label}`,
        () => {
          spend(h, name);
          fn();
        },
        true,
      );
    }
    let hint = h.result;
    if (!h.done) {
      if (h.pending) hint = confirm(h, add);
      else if (h.duel?.wait) hint = window.Duels.menu(h, add, api);
      else if (h.art?.choice) hint = window.Arts.menu(h, add, api);
      else if (h.game === 'bj') hint = bjMenu(h, add, use);
      else if (h.game === 'bac') hint = bacMenu(h, add, use);
      else hint = txMenu(h, add, use);
      if (h.art && !h.art.choice && !h.duel?.wait && !h.pending) window.Arts.menu(h, add, api);
    }
    if (h.art?.vow && !h.done) hint += ' 【' + window.Apprentice.vows[h.art.vow].name + '】';
    if (h.art?.shadow && !h.done && shadowHand(h) === h.bottom) hint += ' 真牌出现了，按原牌算。';
    else if (h.art?.shadow && !h.done)
      hint +=
        ' 牌影：' + h.bottom[h.art.shadow.i] + ' → ' + h.art.shadow.face + '。真牌现身时还原。';
    if (h.hell && h.game === 'tx' && !h.done && !h.pending && !h.duel?.wait && !h.art?.choice)
      hint = lowRule + ' ' + hint;
    if (actions.some((a) => ['skim', 'sleight', 'sneak0', 'sneak1', 'tell'].includes(a.id))) {
      hint += h.npcCall ? ` 暗招被抓：收手罚 1，反驳失败罚 ${fine(h)}。` : ' 对方已无叫穿。';
    }
    return { actions, handlers, hint };
  }
  function act(h, actionId) {
    const execute = menu(h).handlers.get(actionId);
    if (execute) {
      if (h.duel) {
        if (actionId === 'call') h.duel.calls = (h.duel.calls || 0) + 1;
      }
      execute();
    }
    return h;
  }
  // 只报告已公开的实际使用。封存、猜测、错误指认和举证失败都不是确证。
  // via 描述揭露依据；outcome 为该手法的结果，不代表牌局胜负。
  function npcReveal(h) {
    if (!h.npcUsed || !h.npcMove) return null;
    if (h.duel)
      return h.done || h.duel.cancelled
        ? {
            move: h.npcMove,
            via: h.duel.cancelled ? 'call' : 'review',
            outcome: h.duel.cancelled ? 'cancelled' : 'applied',
          }
        : null;
    const t = h.trace;
    let via = 'action';
    if (t) {
      if (t.cancelled) via = 'call';
      else if (t.proof) via = 'proof';
      else if (h.done) via = 'review';
      else return null;
    } else if (hidden(h) && h.npcMove === '一侧复看') {
      if (h.used === '有看过，还是只说过') via = 'proof';
      else if (h.done) via = 'review';
      else return null;
    }
    const outcome = t?.cancelled ? 'cancelled' : t && !t.active ? 'failed' : 'applied';
    return { move: h.npcMove, via, outcome };
  }
  // 旧断点可能已保存带招名的开场白；只处理这几种旧预告，不过滤操作或举证记录。
  function publicLog(h) {
    if (!hidden(h)) return h.log.slice();
    return h.log.flatMap((line) => {
      if (line === `${h.npc}停牌后可借一点，最高 21。` || line === '季禾可换掉首次补牌。')
        return [];
      if (line === '陈遇可在翻牌或转牌反拍。合法诈唬不能叫穿。') return ['合法诈唬不能叫穿。'];
      if (line.startsWith('牌风：') && /反拍|先亮后问/.test(line))
        return [`牌风：${txHabit(h.npc).note}`];
      return [line];
    });
  }
  function view(h) {
    const { actions, hint } = menu(h);
    const reveal = npcReveal(h);
    const v = {
      top: h.top.slice(),
      bottom: h.bottom.slice(),
      board: h.board.slice(),
      topLabel: h.npc,
      bottomLabel: '你',
      boardLabel: '',
      hint,
      log: publicLog(h),
      actions,
      done: h.done,
      delta: h.delta,
      result: h.result,
      used: h.used,
      aid: h.aid,
      called: h.called,
      npcCalled: h.npcCalled,
      npcReveal: reveal,
      npcUsed: h.done ? h.npcUsed : !!reveal,
    };
    if (h.game === 'bj') {
      const show = h.done || (h.stood && !h.duel?.wait) || advanced(h);
      if (!show) v.top[1] = '?';
      const total = bj(h.top) + (h.done || h.duel ? h.dealerPlus : 0);
      v.topLabel = `${h.npc} · 庄家${show ? ` ${total} 点` : ''}`;
      const sealed = !h.done && h.concealed;
      v.bottomLabel = `你 · ${soft(h.bottom) ? '软 ' : ''}${bj(h.bottom) + (sealed ? 0 : h.plus)} 点${sealed ? ' · 已封存' : ''}`;
    } else if (h.game === 'bac') {
      for (const i of [0, 1]) {
        const pending = h.pending?.effect;
        const withheld = pending?.kind === 'bacPeek' && pending.side === i && !pending.before;
        const cards = side(h, i),
          show = h.done || (h.shown[i] && !withheld);
        const zone = i === 0 ? 'top' : 'bottom';
        if (!h.done) v[zone] = [front(h, i), show ? cards[1 - visible(h, i)] : '?'];
        v[zone + 'Label'] =
          sides[i] +
          (show
            ? ` · ${h.scores?.[i] ?? bacScore(h, i)} 点${h.done ? '' : cards.length === 3 ? ' · 已补' : needsDraw(h, i) ? ' · 待补' : ' · 停牌'}`
            : '');
        if (!h.done && cards.length === 3) v[zone].push(cards[2]);
        if ((h.hell || h.duel || h.art?.items.length) && h.phase === 'intervene' && !show)
          v[zone + 'Label'] += needsDraw(h, i) ? ' · 待补' : ' · 停牌';
      }
      v.boardLabel = `${h.npc} · ${h.final ? '各选一边' : '庄闲比点'}`;
    } else {
      v.bottom = shadowHand(h).slice();
      if (!h.showdown) v.top = h.top.map((c, i) => (i === h.theirShow ? c : '?'));
      const matched = h.done && !h.showdown ? '（不含退款）' : '';
      v.topLabel = `${h.npc} · 已投 ${h.theirs}${matched}`;
      v.bottomLabel = `你 · 已投 ${h.mine}${matched}${h.myShow >= 0 ? ' · 已亮 ' + h.bottom[h.myShow] : ''}`;
      v.boardLabel = `${streets[h.street]} · 底池 ${pot(h)} · 每人上限 ${limit(h)}`;
    }
    return v;
  }
  const api = {
    bj,
    value,
    rank,
    faces,
    draw,
    side,
    front,
    random,
    roll,
    level,
    chooseShow,
    needsDraw,
    finish,
    scoreBj,
    stand,
    afterHit,
    resume(h) {
      if (h.game === 'bj') dealerDraw(h);
      else if (h.game === 'bac') afterLock(h);
      else firstTx(h);
    },
  };
  window.Cards = { start, act, view };
})(window);
