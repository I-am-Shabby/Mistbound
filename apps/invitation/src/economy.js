// 大厅委托与钱匣。存档里只放数据；接单锁定题目，重绘不抽签、不发奖。
(function (window) {
  'use strict';

  const tools = ['再抽一次', '两边都看', '亮一角'];
  const guests = ['叶岚', '季禾', '梁祺', '程夏', '周岑', '陈遇'];
  const pick = (list) => list[Math.floor(Math.random() * list.length)];
  const unique = (list) => [...new Set(list)];
  const levels = () => ({ bj: 0, bac: 0, tx: 0 });
  const B = window.Balance || {
    energy: { commission: 2, trial: 1 },
    economy: {
      initialChips: 60,
      minStake: 5,
      dailyUnlockHands: 4,
      dailyCoins: [4, 3, 3],
      urgentCash: 8,
      urgentItemCash: 5,
      recoveryTarget: 5,
      rotationHands: 6,
      urgentChance: 0.3,
      urgentPityMisses: 2,
      cashboxAutoSaveWin: 5,
      cashboxAutoSaveAmount: 1,
    },
    unlocks: {
      cashboxHands: 6,
      cashboxPeople: 2,
      lightsRegular: 34,
      lightsPort: 10,
      lightsSky: 10,
      lightsSpecials: 2,
      ownTableRegular: 58,
      ownTableVisits: 3,
    },
    milestoneCoins: { cashbox: 6, seat: 10, signed: 16, lights: 24, table: 32 },
    growth: { move: [12, 22, 36], skill: [14, 26, 42], characters: 32, rotation: 55 },
  };
  const BE = B.economy,
    BU = B.unlocks,
    BM = B.milestoneCoins,
    BG = B.growth;

  function init() {
    return {
      moves: levels(),
      cooldown: levels(),
      items: [],
      characters: false,
      rotation: false,
      cashbox: false,
      auto: false,
      seat: false,
      signed: false,
      lights: false,
      table: '',
      gift: false,
      recovery: false,
      recoveryUsedDay: 0,
      recoveryCount: 0,
      dailyDay: 0,
      ferryDone: false,
      urgent: null,
      misses: 0,
      rotationAt: 0,
      active: null,
      serial: 0,
      invites: 0,
      tickets: 0,
      seen: [],
      booking: '',
      choices: [],
      tried: [],
      pinned: '',
    };
  }

  const ferryPay = `${BE.dailyCoins[0]} 枚＋试打邀请 1 张`;
  // 只看营业日，不要求旧档补看收摊对白。接下后和普通委托共用跨日工作台。
  function ferryOffered(s) {
    return s.day === 2 && !s.story.unlocked && !s.econ.ferryDone && s.econ.active?.kind !== 'ferry';
  }

  function ferryReady(s) {
    return ferryOffered(s) && !s.econ.active && s.energy >= B.energy.commission && !s.match;
  }

  // 结束一天确认前读取；取消、重开不会改档。
  function night(s) {
    if (s.story.unlocked) return '';
    if (s.day === 1)
      return `邱工把一把椅子留在窗边。「明晚我得去码头接人。替我看一班？有个小伙子下了工，赶末班船前只够打一手。」\n明天去委托簿接《靠窗桌的末班船》 · ${B.energy.commission} 体力 · ${ferryPay}，不占每日委托名额。`;
    if (s.day !== 2) return '';
    if (s.econ.ferryDone)
      return '邱工指了指窗边收好的椅子。「赶上船了。那小子还托我问你，下回能不能再陪他打一手？」';
    if (s.econ.active?.kind === 'ferry')
      return '邱工把练习盒留在了窗边。「这班算你接了。明天从委托簿接着来，不用从头练。」';
    return '邱工解下围裙。「要收摊了？那我自己看靠窗桌，码头那边我找人去。」\n过了今晚，《靠窗桌的末班船》不再接单。';
  }

  function remember(s) {
    if (guests.includes(s.visitor) && !s.econ.seen.includes(s.visitor)) s.econ.seen.push(s.visitor);
  }

  function day(s) {
    // dailyDay 是接单日期；跨日保留已付体力的练习，未接题目随 s.day 更换。
    remember(s);
    const e = s.econ;
    if (
      s.chips + s.reserve < BE.recoveryTarget &&
      e.active?.kind !== 'recovery' &&
      e.recoveryUsedDay !== s.day
    )
      e.recovery = true;
  }

  // 主程序已更新余额、手数和当班来客。手法冷却由能看见桌规与出招的牌局侧维护。
  function after(s, delta, isRegular) {
    const e = s.econ;
    if (e.cashbox && e.auto && delta >= BE.cashboxAutoSaveWin) {
      s.chips -= BE.cashboxAutoSaveAmount;
      s.reserve += BE.cashboxAutoSaveAmount;
    }
    e.recovery =
      s.chips + s.reserve < BE.recoveryTarget &&
      e.active?.kind !== 'recovery' &&
      e.recoveryUsedDay !== s.day;
    if (!isRegular || !s.regular || s.regular % BE.rotationHands || e.rotationAt === s.regular) {
      remember(s);
      return;
    }
    e.rotationAt = s.regular;
    e.urgent = null;
    if (e.misses >= BE.urgentPityMisses || Math.random() < BE.urgentChance) {
      e.misses = 0;
      const item = Math.random() < 0.25 ? pick(tools) : '';
      e.urgent = { task: pick(['show', 'raise']), item };
    } else {
      e.misses++;
    }
    e.choices = [];
    const reserved = e.booking;
    if (reserved) {
      s.visitor = e.booking;
      e.booking = '';
    }
    remember(s);
    if (e.table && !reserved) {
      const first = pick(guests);
      e.choices = [first, pick(guests.filter((name) => name !== first))];
    }
  }

  // 每一步都是一个桌面决定。错误动作仅给提示，不重扣体力或重发牌。
  const steps = {
    whistle: [
      '「离开船还有八分钟，走到码头要五分钟。练一手要两分钟，来得及吗？」',
      ['能打两手，打完再走', '只够一手，打完就走'],
      1,
      '扣掉走路的五分钟，桌上只剩三分钟。',
    ],
    decide: [
      '对面加了一枚。旁边有人催他赶船，伸手就要收牌。小伙子按住牌角：「等等，我还在算。」离出发还有一分钟。',
      ['拦下收牌的手，报个时，让他自己选', '替他弃牌，催他去码头'],
      0,
      '他还有一分钟。看好时间就行，这手牌是他的。',
    ],
    deal: [
      '邱工把白筹码推过来。请给两边各发两张起手牌。',
      ['各发一张', '各发两张'],
      1,
      '先轮发两圈，每边两张。',
    ],
    collect: [
      '客人 10♠ 8♥，荷官 9♦ 9♣，双方停牌。打和了，退回白筹码，收好牌。',
      ['退筹并收牌', '再发一张'],
      0,
      '两边都是 18，打和直接收牌。',
    ],
    soft: [
      'A♠ 7♦，荷官明牌 6。演示软 18 停牌，保留 A 的 11 点。',
      ['要牌', '停牌'],
      1,
      'A 算 11 时没有爆牌，现在就能停。',
    ],
    hard: [
      '10♦ 6♠ 3♣，荷官亮出 18。把领先的一点留在桌上。',
      ['停在 19', '再要一张'],
      0,
      '已经 19，对面 18 不再补牌。',
    ],
    ace: [
      'A♥ 6♣ 9♠。这手还没爆，请把正确点数报给客人。',
      ['26 点', '16 点'],
      1,
      'A 可以从 11 改算 1。',
    ],
    open: [
      '荷官明牌 10♣ 7♦，你有 9♥ 9♣。不再冒险，把这一手收下。',
      ['停牌', '要牌'],
      0,
      '荷官到 17 停，你的 18 已经够了。',
    ],
    window: [
      '庄亮 3，闲亮 7。按陆小满的手势，先查明牌较小的一侧。',
      ['看闲窗', '看庄窗'],
      1,
      '比的是明牌，不是最后点数。',
    ],
    draw: [
      '庄 3＋2，闲 7＋K。只押需要补牌的那一边。',
      ['押庄', '押闲'],
      0,
      'K 记 0 点。庄 5 必补，闲 7 停。',
    ],
    bank: ['庄 6＋9，闲 4＋4。找出不用补牌的一侧。', ['押庄', '押闲'], 1, '只取个位。庄 5，闲 8。'],
    zero: [
      '庄亮 Q，闲亮 A。先查那张零点牌所在的窗。',
      ['看庄窗', '看闲窗'],
      0,
      '人头牌是 0 点，A 是 1 点。',
    ],
    small: [
      '底池 2 枚，许算盘过牌。把底池原样带到下一街。',
      ['开注 2 枚', '过牌'],
      1,
      '两边都过牌，底池不变。',
    ],
    big: [
      '新一手，双方已各下 1 枚。你先开注，他会跟齐。把底池做到 8 枚。',
      ['开注 3 枚', '开注 1 枚'],
      0,
      '还差 6 枚，两人各加 3 枚。',
    ],
    call: [
      '底池原有 2 枚，对手又下了 1 枚。只跟齐，别再抬价。',
      ['跟注 1 枚', '加到 3 枚'],
      0,
      '跟齐对方刚放下的 1 枚就好。',
    ],
    lead: [
      '翻牌 8♠ 4♦ 2♣，你先说话。主动下一枚试探对手。',
      ['过牌', '开注 1 枚'],
      1,
      '过牌会把先开价的机会交出去。',
    ],
  };
  const tasks = {
    ferry: [
      '邱工 · 靠窗桌的末班船',
      '邱工去码头接人。替他陪晚班的小伙子练一手，别让他误了船。',
      'whistle',
      'decide',
    ],
    rescue: ['邱工 · 发牌与收牌', '用白筹码走一轮，不押本金。', 'deal', 'collect'],
    stop: ['邱工 · 两次停牌', '先演示软 18，再守住硬 19。', 'soft', 'hard'],
    count: ['叶岚 · A 的两种点数', '先报点，再对着明牌停牌。', 'ace', 'open'],
    hint: ['陆小满 · 两种提示', '找小窗，再用补牌线索选边。', 'window', 'draw'],
    side: ['程夏 · 看清再押', '认零点牌，再找停牌的一侧。', 'zero', 'bank'],
    pot: ['许算盘 · 一小一大', '一手稳住小池，一手把池做大。', 'small', 'big'],
    probe: ['周岑 · 谁先开价', '先跟注，再主动试探。', 'call', 'lead'],
    show: ['陆小满 · 临时表演桌', '演示软点数停牌，再给观众指窗。', 'soft', 'window'],
    raise: ['许算盘 · 缺一位陪练', '先控池，换一手主动开注。', 'small', 'lead'],
  };
  // 题面和报酬不变，未赴约前不在委托标题中点名天幕来客。
  const taskFor = (s, key) => {
    return key === 'probe' && !s.story.unlocked
      ? ['德州 · 谁先开价', ...tasks[key].slice(1)]
      : tasks[key];
  };
  const wages = [
    `${BE.dailyCoins[0]} 枚`,
    `${BE.dailyCoins[1]} 枚＋试打邀请`,
    `${BE.dailyCoins[2]} 枚＋换桌预约签`,
  ];
  const urgentPay = (item) =>
    item ? `${BE.urgentCash} 枚，或 ${BE.urgentItemCash} 枚＋${item}` : `${BE.urgentCash} 枚`;
  const canKeep = (e, item) => e.items.length < 3 && !e.items.includes(item);

  function accept(s, kind, task, slot = -1) {
    const e = s.econ;
    const item = kind === 'urgent' ? e.urgent.item : '';
    if (kind === 'urgent') e.urgent = null;
    if (kind === 'daily') e.dailyDay = s.day;
    if (kind === 'recovery') e.recovery = false;
    if (kind !== 'recovery') s.energy -= B.energy.commission;
    e.active = { id: ++e.serial, kind, task, item, slot, step: 0 };
    return '已开练习桌。中途离开会保留这一步。';
  }

  function pay(s, takeItem = false) {
    const e = s.econ;
    const { kind, slot, item } = e.active;
    let coins = kind === 'recovery' ? Math.max(0, BE.recoveryTarget - s.chips) : 5;
    let label = kind === 'recovery' ? `${coins} 枚（补到 ${BE.recoveryTarget} 枚本金）` : '5 枚';
    if (kind === 'ferry') {
      coins = BE.dailyCoins[0];
      e.invites++;
      e.ferryDone = true;
      label = ferryPay;
    } else if (kind === 'daily') {
      coins = BE.dailyCoins[slot];
      if (slot === 1) e.invites++;
      if (slot === 2) e.tickets++;
      label = wages[slot];
    } else if (kind === 'urgent') {
      coins = takeItem ? BE.urgentItemCash : BE.urgentCash;
      if (takeItem) e.items.push(item);
      label = takeItem ? `${BE.urgentItemCash} 枚＋${item}` : `${BE.urgentCash} 枚`;
    }
    s.chips += coins;
    if (kind === 'recovery') {
      e.recoveryUsedDay = s.day;
      e.recoveryCount = (e.recoveryCount || 0) + 1;
      e.recovery = false;
    }
    e.active = null;
    if (kind === 'ferry') return `他自己跟了注，笑着往码头跑去。收到 ${label}。`;
    return `委托完成，收到 ${label}。`;
  }

  const box = (title, body) => `<div class="box"><h3>${title}</h3>${body}</div>`;
  const row = (html) => `<div class="row">${html}</div>`;
  const grid = (html) => `<div class="grid">${html}</div>`;
  const gold = (text) => `<span class="gold">${text}</span>`;

  function workbench(s, button) {
    const e = s.econ;
    const a = e.active;
    const [title, , ...sequence] = taskFor(s, a.task);
    const key = `do:${a.id}:${a.step}:`;
    if (a.step === sequence.length) {
      const keep = canKeep(e, a.item);
      return box(
        title,
        `<p>两步都完成了，挑一份报酬。</p>` +
          row(
            button(key + 'cash', `收 ${BE.urgentCash} 枚`, () => pay(s), true) +
              button(
                key + 'item',
                `收 ${BE.urgentItemCash} 枚＋${a.item}`,
                keep && (() => pay(s, true)),
              ),
          ) +
          (keep ? '' : '<small>同名道具只能带一件，最多三件。可先去牌桌使用，再回来领。</small>'),
      );
    }
    const [prompt, options, answer, hint] = steps[sequence[a.step]];
    const opening = a.step === 0 && window.Openings?.line(s, a);
    const reward =
      a.kind === 'ferry'
        ? ferryPay
        : a.kind === 'daily'
          ? wages[a.slot]
          : a.kind === 'urgent'
            ? urgentPay(a.item)
            : `${BE.recoveryTarget} 枚`;
    return box(
      title,
      `<small>练习 ${a.step + 1} / ${sequence.length} · ${reward}</small>` +
        (opening ? `<p>${opening}</p>` : '') +
        `<p>${prompt}</p>` +
        row(
          options
            .map((label, i) =>
              button(key + i, label, () => {
                if (i !== answer) return hint;
                a.step++;
                if (a.step < sequence.length) return '对了，接着来。';
                return a.item ? '演示完毕，请选报酬。' : pay(s);
              }),
            )
            .join(''),
        ),
    );
  }

  function jobs(s, button) {
    const e = s.econ;
    const free = !e.active;
    const funded = free && s.energy >= B.energy.commission;
    let html = free ? '' : workbench(s, button);
    if (e.recovery && e.recoveryUsedDay !== s.day && s.chips + s.reserve < BE.recoveryTarget) {
      html += box(
        '回本 · ' + tasks.rescue[0],
        `<p>${tasks.rescue[1]} ${gold(`补到 ${BE.recoveryTarget} 枚本金`)}</p>` +
          button(
            'rescue',
            '免费帮忙 · 0 体力',
            free && (() => accept(s, 'recovery', 'rescue')),
            true,
          ),
      );
    }
    if (s.chips < BE.recoveryTarget && s.chips + s.reserve >= BE.recoveryTarget) {
      html += box('本金还在钱匣里', `<p>可取回 ${s.reserve} 枚。</p>` + withdrawToFive(s, button));
    }
    if (!free) html += '<p>先完成桌上的练习，再接下一单。</p>';
    if (ferryOffered(s)) {
      const [title, info] = tasks.ferry;
      html += box(
        title,
        `<p>${info}</p><p>${gold(ferryPay)} · 仅今日可接，不占每日委托名额。</p>` +
          '<small>接下后可跨日继续，答错可免费重试。</small>' +
          button(
            'ferry',
            `替他看一班 · ${B.energy.commission} 体力`,
            ferryReady(s) && (() => accept(s, 'ferry', 'ferry')),
            true,
          ),
      );
    }
    if (e.urgent) {
      const { task, item } = e.urgent;
      const [title, info] = tasks[task];
      html += box(
        `急单 · ${title}`,
        `<small>再打 ${BE.rotationHands - (s.regular % BE.rotationHands)} 手常规后换班，跨日保留</small>` +
          `<p>${info} ${gold(urgentPay(item))}</p>` +
          button(
            `urgent:${e.rotationAt}`,
            `接急单 · ${B.energy.commission} 体力`,
            funded && (() => accept(s, 'urgent', task)),
            true,
          ),
      );
    }
    const taken = e.dailyDay === s.day;
    const ready = s.today >= BE.dailyUnlockHands && !taken;
    const status = taken
      ? '今日已接单'
      : ready
        ? '可选一单'
        : `还差 ${BE.dailyUnlockHands - s.today} 手常规`;
    html += `<h3>今日委托 · ${gold(status)}</h3>`;
    if (s.energy < B.energy.commission && (!taken || e.urgent || ferryOffered(s)))
      html += `<p>体力不足 ${B.energy.commission} 点，暂时不能接有薪单。</p>`;
    if (!taken) {
      const list = s.day % 2 ? ['stop', 'hint', 'pot'] : ['count', 'side', 'probe'];
      html += grid(
        list
          .map((task, slot) => {
            const [title, info] = taskFor(s, task);
            return box(
              title,
              `<p>${info}</p><p>${gold(wages[slot])}</p>` +
                button(
                  `daily:${s.day}:${slot}`,
                  `接单 · ${B.energy.commission} 体力`,
                  ready && funded && (() => accept(s, 'daily', task, slot)),
                ),
            );
          })
          .join(''),
      );
    }
    return html + extras(s, button) + milestones(s, button);
  }

  // 剧情侧交付座牌并解锁场次，长单只结算筹码。
  const trained = (s) =>
    s.story.practiced || s.story.unlocked || s.story.ended || s.story.items.includes('缺角点片');
  function milestones(s, button) {
    const e = s.econ;
    const people = unique(s.met).length;
    const special = unique(s.specials).length;
    const visits = unique(s.visits).length;
    const city = s.regular - s.port;
    const count = (n, target) => `${Math.min(n, target)} / ${target}`;
    function claim(flag, title, progress, reward, coins, ready) {
      if (e[flag]) return box(title, `<small>已领取 · ${coins} 枚＋${reward}</small>`);
      return box(
        title,
        `<p>${progress}</p><p>${gold(`${coins} 枚＋${reward}`)}</p>` +
          button(
            'claim:' + flag,
            '领取 · 0 体力',
            ready &&
              (() => {
                e[flag] =
                  flag === 'table'
                    ? s.port === city
                      ? s.hall
                      : s.port > city
                        ? '港湾'
                        : '天幕'
                    : true;
                if (flag === 'table') e.gift = true;
                s.chips += coins;
                return `收到 ${coins} 枚和${reward}。`;
              }),
            ready,
          ),
      );
    }
    let cards = claim(
      'cashbox',
      '把靠窗那张坐熟',
      `常规 ${count(s.regular, BU.cashboxHands)} · 对手 ${count(people, BU.cashboxPeople)}`,
      '折叠钱匣',
      BM.cashbox,
      s.regular >= BU.cashboxHands && people >= BU.cashboxPeople,
    );
    // 长单是交牌后的回执，不是第二个解锁入口，也不预报交牌条件。
    if (s.story.unlocked) {
      cards += claim(
        'seat',
        '留给对面的人',
        '双面座牌已到手，天幕开放。',
        '双面座牌',
        BM.seat,
        true,
      );
      cards += claim(
        'signed',
        '下一手，由你先挑',
        s.story.ended
          ? '主线已完成 · 约战座牌已到手。'
          : '去天幕挑第一手，打完三手并选好下次见面的地方。',
        '约战座牌',
        BM.signed,
        s.story.ended,
      );
    }
    if (s.story.unlocked && s.story.ended) {
      cards += claim(
        'lights',
        '两处灯光',
        `常规 ${count(s.regular, BU.lightsRegular)} · 港湾 ${count(s.port, BU.lightsPort)} · 天幕 ${count(city, BU.lightsSky)} · 不同专项 ${count(special, BU.lightsSpecials)}`,
        '常驻试桌牌',
        BM.lights,
        s.regular >= BU.lightsRegular &&
          s.port >= BU.lightsPort &&
          city >= BU.lightsSky &&
          special >= BU.lightsSpecials,
      );
    }
    if (s.story.unlocked && e.lights) {
      cards += claim(
        'table',
        '今晚由你留座',
        `常规 ${count(s.regular, BU.ownTableRegular)} · 不同角色专场 ${count(visits, BU.ownTableVisits)}`,
        '自己的桌牌＋自选道具',
        BM.table,
        s.regular >= BU.ownTableRegular && visits >= BU.ownTableVisits,
      );
    }
    if (e.gift) {
      cards += box(
        '桌牌赠礼 · 自选一件',
        '<p>同名限一件，满了可稍后领。</p>' +
          row(
            tools
              .map((item, i) =>
                button(
                  'gift:' + i,
                  item,
                  canKeep(e, item) &&
                    (() => {
                      e.items.push(item);
                      e.gift = false;
                      return `收好「${item}」。`;
                    }),
                ),
              )
              .join(''),
          ),
      );
    }
    return '<h3>长线委托</h3>' + grid(cards);
  }

  function withdrawToFive(s, button) {
    const need = BE.recoveryTarget - s.chips;
    return button(
      'refill',
      `取 ${need} 枚凑足本金`,
      () => {
        s.reserve -= need;
        s.chips += need;
        return `已凑足 ${BE.recoveryTarget} 枚，可以上桌。`;
      },
      true,
    );
  }

  function bank(s, button) {
    const e = s.econ;
    function transfer(save) {
      const from = save ? 'chips' : 'reserve';
      const to = save ? 'reserve' : 'chips';
      const label = save ? '存入' : '取出';
      return row(
        unique([1, 5, 20, s[from]])
          .filter((n) => n > 0 && n <= s[from])
          .map((n) =>
            button(`${from}:${n}`, `${label} ${n}`, () => {
              s[from] -= n;
              s[to] += n;
              return `已${label} ${n} 枚，手上 ${s.chips} 枚。`;
            }),
          )
          .join(''),
      );
    }
    let body = `<p>手上 ${gold(s.chips)} 枚 · 留存 ${gold(s.reserve)} 枚</p>`;
    if (s.chips < BE.recoveryTarget && s.chips + s.reserve >= BE.recoveryTarget)
      body += withdrawToFive(s, button);
    body += transfer(true) + transfer(false);
    if (e.cashbox) {
      body +=
        '<p>折叠钱匣 · 每手净赢至少 5 枚，自动存 1 枚。</p>' +
        button(`auto:${+e.auto}`, e.auto ? '关闭自动留存' : '开启自动留存', () => {
          e.auto = !e.auto;
          return e.auto ? '已开启自动留存。' : '已关闭自动留存。';
        });
    } else body += '<small>完成《把靠窗那张坐熟》后可开启自动留存。</small>';
    return box(s.story.unlocked ? '两厅共用钱匣' : '钱匣', body);
  }

  const moves = {
    bj: ['一点余地 · 21 点', '停在 18 或 19 时可加 1 点。', '17 点也能用，最高改到 20。'],
    bac: ['双窗试听 · 百家乐', '选边前问一侧是否补牌。', '也可改问该侧暗牌是否为零点牌。'],
    tx: ['半张名片 · 德州', '翻牌下注前亮出一张随机底牌。', '自己挑一张底牌亮出。'],
  };
  const skills = {
    稳手: '执行藏招：暗压点片、偷看暗牌、牌桌假动作',
    识局: '识别误导、读取下注并叫穿暗招',
    交涉: '反叫穿、说清安排、争取线索或试桌',
  };

  function shop(s, button) {
    const e = s.econ;
    const open = trained(s);
    function buy(id, price, label, available, apply) {
      if (!available) return '<small>尚未开放</small>';
      const left = s.chips - price;
      const ok = left >= BE.minStake;
      const preview = ok
        ? `买后余 ${left} 枚 · 够打 ${Math.floor(left / BE.minStake)} 手最低档`
        : `保留 ${BE.minStake} 枚本金，还差 ${BE.minStake - left} 枚`;
      return (
        `<p><small>${preview}</small></p>` +
        button(
          'buy:' + id,
          `${label} · ${price} 枚`,
          ok &&
            (() => {
              s.chips = left;
              apply();
              return `花费 ${price} 枚，手上还剩 ${left} 枚。`;
            }),
        )
      );
    }
    const moveCards = Object.entries(moves)
      .map(([key, [title, first, second]]) => {
        const lv = e.moves[key];
        const charge = !lv ? '未学' : e.cooldown[key] ? `还需 ${e.cooldown[key]} 手充能` : '已充能';
        const effect = [first, second, '充能从 3 手缩至 2 手。'][lv];
        const offer =
          lv === 3
            ? '<small>已满级</small>'
            : `<p>下一级：${effect}</p>` +
              buy(`${key}:${lv}`, BG.move[lv], lv ? '升级' : '学习', open, () => {
                e.moves[key]++;
                if (!lv) e.cooldown[key] = 0;
                if (lv === 2) e.cooldown[key] = Math.max(0, e.cooldown[key] - 1);
              });
        return box(
          title,
          `<small>${lv} / 3 · ${charge}</small>` +
            (lv ? `<p>${first}${lv >= 2 ? second : ''}</p>` : '') +
            offer,
        );
      })
      .join('');
    const training = Object.entries(skills)
      .map(([key, info]) => {
        const lv = s.skills[key];
        return box(
          `${key} · +${lv}`,
          `<p>${info}</p>` +
            (lv === 3
              ? '<small>已满级</small>'
              : buy(`${key}:${lv}`, BG.skill[lv], `练到 +${lv + 1}`, open, () => {
                  s.skills[key]++;
                })),
        );
      })
      .join('');
    function pass(flag, title, price) {
      return box(
        title,
        e[flag]
          ? gold('已开放 · 到当班牌桌入座')
          : buy(flag, price, '永久开放', true, () => {
              e[flag] = true;
            }),
      );
    }
    return (
      bank(s, button) +
      `<p>随身道具 ${e.items.length} / 3 · ${e.items.join('、') || '暂无'}。限兼容的 5／10 枚手法桌。</p>` +
      (open ? '' : '<p>先在港湾认识牌友，跟着靠窗桌的故事学习手法和检定。</p>') +
      `<h3>永久手法 · ${BG.move.join(' / ')} 枚</h3><p>每场限一招，限兼容的 5 枚手法桌。用后再打 3 手兼容正式局充满，三级只需 2 手。</p>` +
      grid(moveCards) +
      `<h3>D16 训练 · ${BG.skill.join(' / ')} 枚</h3><p>稳手提高暗招执行，识局提高读局与叫穿，交涉提高反叫穿；都只提高检定，不保证成功。</p>` +
      grid(training) +
      '<h3>新桌资格 · 一次买断</h3>' +
      grid(
        pass('characters', '港湾 · 角色专场', BG.characters) +
          (s.story.unlocked ? pass('rotation', '天幕 · 轮换专项', BG.rotation) : ''),
      )
    );
  }

  const variants = {
    bj: ['邱工', '明一张'],
    bac: ['陆小满', '单窗开牌'],
    tx: ['周岑', '半张名片'],
  };
  function trial(s, game, invite) {
    const [npc, title] = variants[game];
    const t = window.Game.table(npc, game, title, {
      kind: 'standard',
      variant: 'advanced',
      regular: false,
      paid: false,
      invite,
      stake: 5,
      cost: B.energy.trial,
    });
    // 与当班列表共用入场、扣邀请和结算逻辑，不产生主筹码或常规手数。
    return window.Game.start(s, t) ? `${title} · 练习筹码，不计输赢。` : '暂时不能开桌。';
  }

  function extras(s, button) {
    const e = s.econ;
    const visible = (name) => name !== '周岑' || s.story.unlocked;
    let html = '';
    if (e.booking && visible(e.booking))
      html += box(
        '已留座',
        `<p>${e.booking} · 再打 ${BE.rotationHands - (s.regular % BE.rotationHands)} 手常规后到场。</p>`,
      );
    else if (e.tickets && !e.booking) {
      const names = unique([...e.seen, s.visitor]).filter((n) => guests.includes(n) && visible(n));
      html += box(
        `换桌预约签 × ${e.tickets}`,
        '<p>约一位见过的来客参加下一班，消耗一张。</p>' +
          row(
            names
              .map((n) =>
                button(`book:${n}`, n, () => {
                  e.booking = n;
                  e.tickets--;
                  return `已约${n}下一班来。`;
                }),
              )
              .join(''),
          ),
      );
    }
    if (s.story.unlocked && e.table) {
      const choices = e.choices
        .map((n) =>
          button(`guest:${e.rotationAt}:${n}`, n, () => {
            s.visitor = n;
            remember(s);
            e.choices = [];
            return `${n}已入座，请看当班牌桌。`;
          }),
        )
        .join('');
      html += box(
        `${e.table} · 自己的桌牌`,
        choices
          ? '<p>挑一位替换本班来客。</p>' + row(choices)
          : '<small>换班时可二选一，已有预约则优先赴约。</small>',
      );
    }
    const available = !e.active && !s.match && s.energy >= B.energy.trial && window.Game;
    if (e.invites) {
      html += box(
        `试打邀请 × ${e.invites}`,
        `<p>选一种变体试打一手 · ${B.energy.trial} 体力＋1 张邀请</p>` +
          row(
            Object.keys(variants)
              .filter((g) => visible(variants[g][0]))
              .map((g) =>
                button('try:' + g, variants[g][1], available && (() => trial(s, g, true))),
              )
              .join(''),
          ),
      );
    }
    if (e.lights) {
      const pins = Object.keys(variants)
        .filter((g) => e.tried.includes(g) && visible(variants[g][0]))
        .map((g) =>
          button(
            'pin:' + g,
            `常驻${variants[g][1]}`,
            e.pinned !== g &&
              (() => {
                e.pinned = g;
                return `已把「${variants[g][1]}」设为常驻。`;
              }),
          ),
        )
        .join('');
      const play =
        e.pinned && visible(variants[e.pinned][0])
          ? button(
              'practice:' + e.pinned,
              `试打${variants[e.pinned][1]} · ${B.energy.trial} 体力`,
              available && (() => trial(s, e.pinned, false)),
              true,
            )
          : '';
      html += box('常驻试桌牌', play + (pins ? row(pins) : '<p>先用试打邀请体验一种变体。</p>'));
    }
    return html ? '<h3>试桌与留座</h3>' + grid(html) : '';
  }

  // 点击时按当前存档重建可执行动作，旧按钮不能重复领奖、越级购买或跳过步骤。
  function screen(s, tab, actions) {
    function button(id, label, run, primary = false) {
      if (actions && run) actions.set(id, run);
      return `<button data-econ="${id}"${primary ? ' class="primary"' : ''}${run ? '' : ' disabled'}>${label}</button>`;
    }
    return tab === 'shop' ? shop(s, button) : jobs(s, button);
  }

  function render(s, tab) {
    return screen(s, tab);
  }
  function click(s, id) {
    if (s.match) return '请先完成当前牌局。';
    const actions = new Map();
    screen(s, 'jobs', actions);
    screen(s, 'shop', actions);
    const run = actions.get(id);
    if (!run) return '当前条件不符或已办理。';
    const result = run();
    if (s.chips + s.reserve >= BE.recoveryTarget || s.econ.recoveryUsedDay === s.day)
      s.econ.recovery = false;
    return result;
  }

  window.Econ = { init, after, day, night, ferryReady, render, click };
})(window);
