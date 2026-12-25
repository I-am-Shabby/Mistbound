(() => {
  'use strict';
  const $ = (id) => document.getElementById(id),
    app = $('app'),
    panel = $('panel');
  const key = 'invitation.pve.1';
  let s,
    screen = '',
    pending,
    page = 0,
    noticeTimer,
    unavailable = false,
    recoveryNotice = '';
  try {
    const loaded = Save.load(localStorage, key, Game.init);
    s = loaded.state;
    if (loaded.status.recovered) recoveryNotice = loaded.status.reason || '上次操作未完整保存';
  } catch {
    s = Game.init();
    Wallet.ensure(s);
    unavailable = true;
  }
  function transact(reason, fn) {
    let begun = false;
    try {
      Save.begin(localStorage, key, s, reason);
      begun = true;
    } catch {
      unavailable = true;
    }
    const result = fn();
    Wallet.sync(s, reason);
    if (begun) {
      try {
        Save.commit(localStorage, key, s, reason);
      } catch {
        unavailable = true;
      }
    }
    return result;
  }
  const shapes = {
    brand:
      'M2 14h20M3 17q3-2 6 0t6 0t6 0M6 20q3-1 6 0t6 0M5 14a7 7 0 0 1 14 0M12 2v2M5 4l1 2m13-2-1 2M2 9l1 1m19-1-1 1',
    chip: 'M22 12A10 10 0 1 1 2 12a10 10 0 1 1 20 0M18 12A6 6 0 1 1 6 12a6 6 0 1 1 12 0M12 2v4m0 12v4M2 12h4m12 0h4M5 5l3 3m8 8 3 3M5 19l3-3m8-8 3-3',
    bolt: 'M14 2 4 14h7l-1 8 10-12h-7z',
    sun: 'M20 15A9 9 0 0 1 9 3a9 9 0 1 0 11 12Z M17 3v6m-3-3h6',
    close: 'M5 5l14 14M19 5 5 19',
    right: 'M9 5l7 7-7 7',
    left: 'M15 5l-7 7 7 7',
    arrow: 'M3 12h17m-6-6 6 6-6 6',
    jobs: 'M8 5H4v17h16V5h-4M9 3h6v4H9zM8 12h8m-8 5h5',
    bonds: 'M11 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0M1 20a6 6 0 0 1 12 0m2-16a4 4 0 0 1 0 8m1 2q6 0 6 6',
    shop: 'M12 2 3 7v10l9 5 9-5V7zM3 7l9 5 9-5M12 12v10M3 17l9-15 9 15z',
    journal: 'M12 6Q8 3 2 4v15q6-1 10 2 4-3 10-2V4q-6-1-10 2v15',
    switch: 'M3 7h17l-4-4M21 17H4l4 4',
    lock: 'M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3m-4 4v3',
    help: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M9 9a3 3 0 1 1 4 3q-1 .5-1 2m0 3v.1',
    cards: 'M4 17 2 5l11-2 1 3M8 7h13v15H8zM14.5 11l-2.5 3.5 2.5 3.5 2.5-3.5z',
    menu: 'M4 6h16M4 12h16M4 18h16',
    flag: 'M5 22V4q4-2 8 0t7 0v10q-4 2-7 0t-8 0',
  };
  const icon = (n) =>
    `<svg class="ico ${n}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${shapes[n]}"/></svg>`;
  const btn = (id, label, cls = '', off = false) =>
    `<button data-act="${id}" class="${cls}" ${off ? 'disabled' : ''}>${label}</button>`;
  const newSeatedCast = (fresh) =>
    SeatedArt.create(
      SeatedArt.castSeed(fresh),
      typeof seatedPortraits === 'undefined' ? null : seatedPortraits,
    );
  let seatedCast = newSeatedCast(false);
  function portrait(n, seed = '', pose = 'seated') {
    const special = NPCArt.special.has(n);
    const standing = pose === 'story' && SeatedArt.isFixed(n);
    const src = !special
      ? NPCArt.dataUri(seed || `guest|${n}`)
      : standing
        ? globalThis.portraits?.[n] || `assets/portraits/${n}.svg`
        : seatedCast.src(n);
    return `<img class="person ${special ? 'npc-special' : 'npc-random'}" src="${src}" alt="${n}">`;
  }
  const sign = (n) => (n > 0 ? '+' + n : String(n));
  const title = {
    jobs: '委托簿',
    bonds: '熟人录',
    shop: '研习与钱匣',
    wallet: '筹码盒',
    journal: '随身手记',
    rules: '牌桌规则',
    menu: '游戏选项',
    day: '今天就到这里？',
    hall: '换一家牌厅',
    reset: '重新开始？',
    table: '入座',
    log: '本手记录',
  };
  const rules = {
    bj: '要牌或停牌，尽量接近 21。A 计 1 或 11，人头牌计 10。爆点立即输；荷官补到 17 或以上。同点打和。',
    bac: '先看明牌，选庄或闲。点数只取个位，A 计 1，10 和人头牌计 0。双方各自判断，起手不超过 5 就补一张。大的一侧赢。',
    tx: '双方各付 1 枚底注。翻前、翻牌、转牌和河牌分轮下注。弃牌损失已跟的筹码；摊牌时，七张取最强五张，同牌力平分。',
  };
  const labels = {
    standard: '常规',
    first: '常客',
    practice: '陪练',
    fan: '范叔短局',
    final: '赴约',
    replay: '重演',
    character: '专场',
    special: '专项',
    rematch: '复战',
    visit: '来访',
    bond: '约练',
    trial: '试打',
  };
  const desc = {
    叶岚: '停牌后借 1 点，最多到 21。',
    季禾: '首次补牌后，有机会用下一张替换。',
    梁祺: '选择一侧交换明暗牌，留心原来的窗口。',
    程夏: '她能先看一侧暗牌，给出的建议未必可信。',
    周岑: '翻牌前后留心他主动亮出的牌。',
    陈遇: '留意他用下注节奏传递的假信号。',
  };
  function notify(text) {
    if (!text) return;
    const toast = $('toast');
    if (panel.open) panel.append(toast);
    else document.body.append(toast);
    clearTimeout(noticeTimer);
    $('toast').textContent = text;
    $('toast').classList.add('show');
    noticeTimer = setTimeout(() => $('toast').classList.remove('show'), 3100);
  }
  const narrow = matchMedia('(max-aspect-ratio: 10/11), (max-width: 620px)');
  const seatCount = () => (narrow.matches ? 2 : 4);
  function header() {
    return `<header>
 <div class="location">${s.match ? `<div class="logo">${icon('brand')}${s.hall}牌厅</div>` : `${btn('hall', `<span class="crest">${icon('brand')}</span><span><small>第 ${s.day} 天\u3000/\u3000${s.hall === '天幕' ? 'SKYLINE' : 'HARBOR'}</small><h1>${s.hall}牌厅 ${icon('switch')}</h1></span>`, 'bare place')}<div class="objective">${icon('flag')}${Story.objective(s)}</div>`}</div>
 <div class="hud">${btn('wallet', icon('chip') + s.chips, 'bare wallet')}<span class="energy">${icon('bolt')}${s.energy}<small>/${Balance.energy.daily}</small></span>${btn('menu', icon('menu') + '<span class="sr">游戏选项</span>', 'bare')}</div></header>`;
  }
  const surface = () =>
    '<div class="surface" aria-hidden="true"></div><div class="stakes" aria-hidden="true"></div>';
  // 吧台沿用背景图的坐标和对齐方式；不注册座位，也不占用发牌随机数。
  function barGuest() {
    const src = NPCArt.dataUri(`港湾:${s.day}:${page}`);
    return `<svg class="bar-guest" viewBox="0 0 400 520" preserveAspectRatio="xMidYMax meet" width="100%" height="100%"><svg x="100" y="82" width="118" height="166" overflow="hidden"><image class="npc-random" href="${src}" width="118" height="184"/></svg></svg>`;
  }
  function lobby() {
    const harbor = s.hall === '港湾',
      list = Game.tables(s),
      count = seatCount(),
      pages = Math.ceil(list.length / count);
    page = Math.min(page, pages - 1);
    const offset = page * count,
      group = list.slice(offset, offset + count);
    const cards = group
      .map((t, i) => {
        const seat = offset + i,
          game = t.choose ? '自选开场' : Game.games[t.game];
        const paid = t.paid !== false,
          min = t.stake || 5,
          max = paid ? min * (t.count || 1) : 0;
        const technique =
          t.variant === 'hidden'
            ? '可能暗招'
            : t.variant === 'open'
              ? '公开手法'
              : t.variant === 'advanced'
                ? '高级变体'
                : '基础牌桌';
        const label = { practice: '两手陪练', final: '三手约战', first: game }[t.kind] || t.title;
        const tag = t.variant === 'advanced' ? '变体' : t.kind === 'standard' ? '' : labels[t.kind];
        const suit = t.choose ? '♠' : t.game === 'bac' ? '♦' : t.game === 'tx' ? '♣' : '♥';
        return btn(
          'seat:' + seat,
          `<span class="art">${portrait(t.npc, t.npcSeed)}</span>${harbor ? '<span class="furniture" aria-hidden="true"></span>' : ''}
  <span class="info"><span class="name">${t.npc}${tag ? `<i>${tag}</i>` : ''}</span><b><span>${suit}</span>${label}</b><span class="meta">${icon('bolt')}${t.cost}\u3000${paid ? icon('chip') + min + ' 起' : '练习'}</span><span class="tablefacts">${paid ? '正式 · 最大亏 ' + max : '练习 · 不动本金'} · ${technique}${desc[t.npc] ? ` · ${desc[t.npc]}` : ''}</span></span>`,
          'seat ' + (t.kind === 'standard' ? t.game : 'guest'),
        );
      })
      .join('');
    return `<section class="lobby ${harbor ? 'harbor' : ''}"><div class="seats many${group.length}">${cards}</div>${harbor ? `<div class="room" aria-hidden="true"><i class="bar">${barGuest()}</i><i class="palm"></i><i class="pendant"></i></div>` : surface()}
 ${pages > 1 ? `<div class="pager">${btn('prev', icon('left') + '<span class="sr">上一桌</span>', 'bare')}<small>第 ${page + 1} / ${pages} ${harbor ? '区' : '桌'}</small>${btn('next', '邻桌' + icon('right'), 'bare')}</div>` : ''}
 <footer><nav>${[
   ['jobs', '委托簿'],
   ['bonds', '熟人录'],
   ['shop', '研习室'],
   ['journal', '手记'],
 ]
   .map(([k, n]) =>
     btn(
       k,
       icon(k) +
         n +
         (k === 'jobs' && (s.econ.urgent || s.econ.recovery || s.econ.active)
           ? '<i class="dot"></i>'
           : ''),
       'bare',
     ),
   )
   .join('')}</nav>${btn('day', icon('sun') + '结束营业', 'bare end')}</footer></section>`;
  }
  function card(c) {
    if (c === '?') return '<div class="poker back"><span>✧</span></div>';
    const suit = c.slice(-1),
      rank = c.slice(0, -1);
    const n = Number(rank),
      layouts = [
        null,
        null,
        [1, 13],
        [1, 7, 13],
        [0, 2, 12, 14],
        [0, 2, 7, 12, 14],
        [0, 2, 6, 8, 12, 14],
        [0, 2, 4, 6, 8, 12, 14],
        [0, 2, 4, 6, 8, 10, 12, 14],
        [0, 2, 3, 5, 7, 9, 11, 12, 14],
        [0, 2, 3, 4, 5, 9, 10, 11, 12, 14],
      ];
    const pips = layouts[n]
      ? '<i class="pips">' +
        layouts[n]
          .map(
            (pos) =>
              '<i style="grid-area:' +
              (1 + Math.floor(pos / 3)) +
              ' / ' +
              (1 + (pos % 3)) +
              ';rotate:' +
              (pos >= 9 ? 180 : 0) +
              'deg">' +
              suit +
              '</i>',
          )
          .join('') +
        '</i>'
      : '<span>' + suit + '</span>';
    return `<div class="poker ${'♥♦'.includes(suit) ? 'red' : ''}"><b>${rank}</b>${pips}<b>${rank}</b></div>`;
  }
  function zone(text, arr, cls = '') {
    return `<div class="zone ${cls}"><div>${text || ''}</div><div class="hand" style="--n:${arr.length}">${arr.map(card).join('')}</div></div>`;
  }
  function board() {
    const m = s.match,
      idx = m.results.length - (m.settled ? 1 : 0),
      game = m.games[idx];
    if (!m.hand) {
      const fan = Story.fanCheckpoint?.(s, m);
      if (fan)
        return `<div class="interlude fan-consent"><div class="kicker">${fan.title}</div><h2>这点要不要借？</h2><p>${fan.body}</p><div class="row">${fan.choices.map((c, i) => btn('fan:' + c.id, c.label, i === 2 ? 'primary' : '')).join('')}</div></div>`;
      const audit = Story.checkpoint(s, m);
      if (audit)
        return `<div class="interlude"><div class="kicker">${audit.title}</div><h2>这一格谁来填？</h2><p>${audit.body}</p><p>${audit.record}</p><div class="row">${audit.choices.map((c) => btn('audit:' + c.id, c.label)).join('')}</div></div>`;
      return `<div class="interlude"><div class="kicker">第三手 · 开场之前</div><h2>节目点片留给谁？</h2><p>${m.review || ''}陈遇把节目点片推过来：「要给台下一个痛快结局吗？」</p><p>陆小满会先向观众说明。节目分单列，双方确认后使用，不改实分。</p><div class="row">${['收回', '自己', '陈遇'].map((x, i) => btn('show:' + x, ['收回点片', '说明后给自己一分', '说明后给陈遇一分'][i], i ? '' : 'primary')).join('')}</div></div>`;
    }
    const v = Cards.view(m.hand),
      done = v.done,
      last = m.results.length === m.count;
    const r = done ? m.lastReceipt || Game.settlementBreakdown(m, m.hand, v) : null;
    const settlement =
      r && m.paid
        ? `<div class="settlement ${r.outcome}"><span>本手投入 <b>${r.invested}</b></span><span>返还/派奖 <b>${r.returned}</b></span>${r.refund ? `<span>未跟注退款 <b>${r.refund}</b></span>` : ''}<span>实际净变化 <b>${sign(r.net)}</b></span></div>`
        : '';
    return `<section class="play"><div class="dealer">${portrait(m.npc, m.npcSeed)}</div>${surface()}
 <div class="matchInfo"><h2>${m.npc}<span> · </span><b>${Game.games[game]}</b></h2><small>${labels[m.kind]}\u3000${idx + 1} / ${m.count} 手<span>\u3000</span><b>${m.paid ? '上限 ' + (m.hand.cap || m.stake) + ' 枚' : '练习筹码'}</b></small></div><div class="extras">${btn('log', icon('journal') + '记录', 'bare')}${btn('rules', icon('help') + '规则', 'bare')}</div>
 <div class="felt ${game}">${zone(v.topLabel, v.top)}${v.board?.length ? zone(v.boardLabel, v.board, 'community') : ''}${zone(v.bottomLabel, v.bottom)}<div class="wager"><div>${m.paid ? m.hand.cap || m.stake : '白'}</div>${m.paid ? (game === 'tx' ? '投入上限' : '本手筹码') : '练习筹码'}</div></div>
 <div class="console"><div class="feedback">${done ? `<strong class="${v.delta < 0 ? 'loss' : v.delta > 0 ? 'gold' : ''}">${v.result}\u3000${m.paid ? sign(v.delta) + ' 枚' : ''}</strong>${settlement}` : v.hint}</div>
 <div class="history">${done && m.count > 1 ? `${m.checkSlip ? m.checkSlip + '\u3000' : ''}本场 ${m.results.map((d) => (d > 0 ? '净赢' : d < 0 ? '净亏' : '打和')).join(' · ')}${m.bonus ? '\u3000专项首达 +8 枚' : ''}${m.showPoint && m.showPoint !== '收回' ? '\u3000节目分：' + m.showPoint + ' +1' : ''}` : v.log.slice(-2).join('\u3000') || ''}</div>
 <div class="actions">${done ? btn('advance', (last ? '返回牌厅' : Story.checkpoint(s, m) ? '先对记分纸' : Game.isFinal(m) && idx === 1 ? '看节目点片' : '下一手 · ' + Game.games[m.games[idx + 1]]) + icon('arrow'), 'primary') : v.actions.map((a) => btn('act:' + a.id, a.label, a.secondary ? '' : 'primary')).join('')}</div></div></section>`;
  }
  function options() {
    const t = pending,
      normal = t.kind === 'standard' && t.variant !== 'advanced',
      mode = normal ? t.mode || 'normal' : t.variant;
    const paid = normal ? mode !== 'trial' : t.paid,
      stake = paid ? t.stake : 5;
    const tricky = ['hidden', 'open'].includes(mode);
    const max = paid ? t.count * stake : 0;
    const technique =
      mode === 'hidden'
        ? '可能暗招 · 可叫穿'
        : mode === 'open'
          ? '公开手法 · 当面结算'
          : mode === 'advanced'
            ? '高级变体'
            : '基础牌桌';
    const ability = desc[t.npc] || '无额外牌桌能力';
    const a = tricky && stake === 5 && s.econ.moves[t.game] > 0;
    const reasons =
      s.energy < t.cost
        ? '体力不足，结束营业后再来'
        : s.chips < max
          ? '筹码不够，去钱匣或委托簿看看'
          : '';
    const selections = (field, arr, val) =>
      `<div class="row">${arr.map(([v, label]) => btn(`${field}:${v}`, label, val === v ? 'selected' : '')).join('')}</div>`;
    let aids = [['', '不用帮助']];
    if (tricky && !s.helpWait) {
      const offer = (name, n, game, skill) => {
        if (t.npc !== name && s.affinity[name] >= n && (!game || t.game === game))
          aids.push([skill, name + ' · ' + skill]);
      };
      offer('季禾', 25, 'bj', '看一次退路');
      offer('叶岚', 50, 'bj', '验大牌');
      offer('叶岚', 100, 'bj', '借一点');
      offer('陆小满', 25, 'bac', '问一条补牌线');
      offer('陆小满', 100, 'bac', '一面完整的窗');
      offer('梁祺', 20, 'bac', '找错位');
      offer('程夏', 20, 'bac', '有看过，还是只说过');
      offer('陈遇', 25, 'tx', '看平常怎么下');
      offer('周岑', 50, 'tx', '放出一张');
      offer('周岑', 100, 'tx', '只亮想说的');
      offer('许算盘', 40, 'tx', '先说今晚打多大');
      if (mode === 'hidden') offer('阿绮', 75, '', '这一手先讲明');
    }
    if (mode === 'hidden' && !s.helpWait && t.game === 'bj' && t.npc !== '季禾') {
      if (t.npc !== '邱工' && s.affinity.邱工 >= 40) aids.push(['盯住那一格', '邱工 · 叫穿 +1']);
    }
    if (!aids.some(([id]) => id === t.aid)) t.aid = '';
    return `<div class="actor">${portrait(t.npc, t.npcSeed)}</div><h2>${t.npc} · ${t.title}</h2>${t.detail ? `<p>${t.detail}</p>` : ''}${t.kind === 'visit' ? `<p class="gold">${Game.games[t.game]} · 两手共用一次拿手招，${Balance.economy.rotationHands - (s.regular % Balance.economy.rotationHands)} 手常规后换班。</p>` : ''}
 ${t.choose ? `<h3>第一手你来选</h3>${selections('game', Object.entries(Game.games), t.game)}` : ''}
 ${
   normal
     ? selections(
         'mode',
         [
           ['normal', '常规'],
           [s.hall === '港湾' ? 'open' : 'hidden', '手法桌'],
           ['trial', '练习'],
         ],
         mode,
       )
     : ''
 }
 <p>${rules[t.game]}</p>${t.variant === 'advanced' ? `<p class="gold">${{ bj: '从起手就能看见荷官两张牌。', tx: '翻牌时双方各选一张底牌公开。', bac: '先翻一侧暗牌，再选边。' }[t.game]}</p>` : ''}
 ${tricky ? `<p class="gold">${mode === 'hidden' ? '藏招 · 每场各一次叫穿，确证直接撤招，模糊线索须识局 DC 12。' : '明招 · 当面亮出手法。'}${desc[t.npc] || ''}</p>` : ''}
 ${t.kind === 'character' || t.kind === 'special' ? `<p>目标：两手合计不亏。${t.kind === 'special' ? '首次达标奖励 8 枚。' : '计入角色专场进度。'}</p>` : ''}
 ${
   paid && !t.fixed
     ? selections(
         'stake',
         (s.hall === '天幕' && !tricky ? [5, 10, 20] : [5, 10]).map((n) => [
           n,
           icon('chip') + n + ' 枚',
         ]),
         stake,
       )
     : ''
 }
 ${tricky ? `<p>${a ? `${Game.moves[t.game]} Lv.${s.econ.moves[t.game]} · ${s.econ.cooldown[t.game] ? '充能还差 ' + s.econ.cooldown[t.game] + ' 手' : '已装备'}\u3000` : ''}${s.econ.items.includes(Game.items[t.game]) ? Game.items[t.game] + ' 可用\u3000' : ''}每手限用一种帮助、手法或道具。</p>${s.helpWait ? '<p>熟人帮助还需 ' + s.helpWait + ' 手充能。</p>' : ''}${aids.length > 1 ? '<h3>熟人帮助 · 选一项</h3>' + selections('aid', aids, t.aid) + (t.aid ? '<small>' + Bonds.describe(t.aid) + '</small>' : '') : ''}` : ''}
 <div class="table-brief"><span>${paid ? '正式牌局' : '练习牌局'}</span><span>${icon('bolt')}${t.cost} 体力</span><span>${paid ? '最低投入 ' + stake + ' · 最大可能亏损 ' + max : '不动本金'}</span><span>${technique}</span><span>${t.npc}：${ability}</span></div><div class="summary">${t.count} 手\u3000${icon('bolt')}${t.cost} 体力\u3000${paid ? '最多投入 ' + max + ' 枚' : '练习筹码 · 不动本金'}</div>${btn('start', reasons || '确认入座 ' + icon('arrow'), 'primary wide', !!reasons)}`;
  }
  function dialogue() {
    const ev = Story.next(s);
    return `<div class="scene"><div class="actor">${portrait(ev.person, `story|${ev.person}|${ev.id || ev.title || ''}`, 'story')}</div><div><small>${s.hall} · ${ev.title}</small><h2>${ev.person}</h2><p>${ev.body}</p><div class="choices">${ev.choices.map((c) => btn('say:' + c.id, c.label, '', s.energy < cost(c.id))).join('')}</div></div></div>`;
  }
  const cost = (id) => ({ 'fog.play': 1, 'sky.note': 2 })[id] || 0;
  function content() {
    switch (screen) {
      case 'table':
        return options();
      case 'talk':
        return dialogue();
      case 'jobs':
      case 'shop':
        return Econ.render(s, screen);
      case 'wallet':
        return Wallet.render(s);
      case 'bonds':
        return seatedCast.album(Bonds.render(s), globalThis.portraits);
      case 'rules':
        return (
          Object.entries(rules)
            .map(([g, text]) => `<h3>${Game.games[g]}</h3><p>${text}</p>`)
            .join('') +
          '<h3>诈唬与手法</h3><p>口头判断和下注可以骗人，叫穿只针对暗中改动的桌面条件。D16 骰面加训练值和至多一项临场加值，达到难度就成功。普通打牌不用骰子。</p>'
        );
      case 'log':
        return s.match?.hand
          ? Cards.view(s.match.hand)
              .log.map((x) => `<p>${x}</p>`)
              .join('') || '尚未行动。'
          : '还没有发牌。';
      case 'journal':
        return (
          `<h3>第 ${s.day} 天 · ${Story.objective(s)}</h3><p>港湾 ${s.port} 手\u3000天幕 ${s.regular - s.port} 手\u3000留存 ${s.reserve} 枚</p><h3>物件</h3><p>${s.story.items.join('\u3000/\u3000') || '还没有收下纪念物。'}</p><h3>最近的牌局</h3>` +
          s.history
            .map(
              (x) =>
                `<details><summary>第 ${x.day} 天\u3000${x.hall} · ${x.npc}\u3000${Game.games[x.game]}\u3000${x.paid ? sign(x.delta) + ' 枚' : '练习'}</summary><p>${x.log.join('<br>')}</p></details>`,
            )
            .join('')
        );
      case 'hall':
        return `<p>${s.story.unlocked ? '两厅共用钱包与体力，换厅不收费。' : '和陈遇相识，打满 ${Balance.unlocks.skyPortHands} 手港湾常规牌，再完成两手陪练，拿到双面座牌。'}</p><div class="row">${['港湾', '天幕'].map((n) => btn('go:' + n, (n === '天幕' && !s.story.unlocked ? icon('lock') : '') + n + '牌厅', n === s.hall ? 'selected' : '', n === '天幕' && !s.story.unlocked)).join('')}</div>`;
      case 'day':
        return `<p>今天打了 ${s.today} 手常规牌，还剩 ${s.energy} 点体力。明日体力回满到 ${Balance.energy.daily}，当日委托换新，来访牌客依旧按手数轮换。</p>${btn('sleep', '进入第 ' + (s.day + 1) + ' 天', 'primary')}`;
      case 'menu':
        return `<p>${unavailable ? '无法写入本地存档，请检查浏览器存储权限。' : '每次操作后自动保存在这台设备的当前浏览器。'}</p><div class="row">${btn('rules', '玩法说明')}${btn('journal', '随身手记')}${btn('reset', '重新开始')}</div>`;
      case 'reset':
        return `<p>将清除当前游戏的进度，包括人物关系与手中筹码。确定开始新的故事吗？</p>${btn('erase', '确认清空这个存档', 'danger')}`;
    }
  }
  function render(keep = false) {
    if (panel.contains($('toast'))) {
      $('toast').classList.remove('show');
      document.body.append($('toast'));
    }
    const ev = !s.match && Story.next(s);
    if (ev?.type === 'talk' && !screen) screen = 'talk';
    document.body.dataset.hall = s.hall;
    document.body.dataset.focus = screen;
    document.body.classList.toggle('playing', !!s.match);
    document.title = '老对手的邀约 · ' + s.hall + '牌厅';
    const entering = !!s.match && !app.querySelector('.play');
    app.innerHTML = header() + (s.match ? board() : lobby());
    if (entering) app.querySelector('.play')?.classList.add('arrival');
    app.inert = !!screen;
    if (!screen && s.match && s.match.hand) {
      const logs = Cards.view(s.match.hand).log;
      const roll = logs.findLast((x) => x.includes('D16：'));
      if (roll) {
        const line = document.createElement('div');
        line.className = 'roll';
        line.textContent = roll;
        app.querySelector('.console').prepend(line);
      }
    }
    if (screen) {
      const scroll = panel.scrollTop;
      panel.className = screen;
      panel.innerHTML =
        (screen === 'talk'
          ? ''
          : `<div class="panelhead"><h2>${title[screen]}</h2><span class="line"></span>${icon('chip')}${s.chips}\u3000${icon('bolt')}${s.energy}${btn('close', icon('close') + '<span class="sr">关闭</span>', 'bare')}</div>`) +
        content();
      if (!panel.open) panel.showModal();
      panel.scrollTop = keep ? scroll : 0;
    } else if (panel.open) panel.close();
  }
  function dismiss() {
    if (screen !== 'talk') {
      screen = '';
      render();
    }
  }
  panel.addEventListener('cancel', (e) => {
    e.preventDefault();
    dismiss();
  });
  panel.addEventListener('click', (e) => {
    if (e.target === panel) {
      const r = panel.getBoundingClientRect();
      if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)
        dismiss();
    }
  });
  document.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b || b.disabled || !b.isConnected) return;
    const d = b.dataset;
    let keep = false,
      msg = '';
    if (d.wallet !== undefined) {
      msg = transact('wallet:' + d.wallet, () => Wallet.action(s, d.wallet));
      keep = true;
    } else if (d.econ !== undefined) {
      msg = transact('economy:' + d.econ, () => Econ.click(s, d.econ));
      keep = !s.econ.active;
      if (s.match) screen = '';
    } else if (d.bond !== undefined) {
      msg = transact('bond:' + d.bond, () => Bonds.click(s, d.bond));
      keep = false;
      if (msg?.npc) {
        const { npc, game } = msg;
        msg = '';
        const started = transact('bond-match:' + npc, () =>
          Game.start(
            s,
            Game.table(npc, game, '约练', {
              kind: 'bond',
              cost: Balance.energy.focused,
              count: 2,
              stake: 5,
              regular: false,
              paid: false,
            }),
          ),
        );
        if (started) screen = '';
        else msg = '体力不足。';
      }
    } else if (d.act) {
      const [a, ...rest] = d.act.split(':'),
        v = rest.join(':');
      switch (a) {
        case 'close':
          return dismiss();
        case 'go':
          transact('hall:' + v, () => {
            s.hall = v;
          });
          page = 0;
          screen = '';
          break;
        case 'prev':
        case 'next': {
          const n = Math.ceil(Game.tables(s).length / seatCount());
          page = (page + (a === 'prev' ? -1 : 1) + n) % n;
          break;
        }
        case 'sleep':
          transact('next-day', () => Game.nextDay(s));
          page = 0;
          screen = '';
          break;
        case 'erase':
          transact('reset', () => {
            s = Game.init();
            Wallet.ensure(s);
          });
          seatedCast = newSeatedCast(true);
          screen = '';
          page = 0;
          break;
        case 'seat':
          pending = { ...Game.tables(s)[+v], stake: 5, aid: '' };
          screen = 'table';
          break;
        case 'stake':
          pending.stake = +v;
          break;
        case 'mode':
          pending.mode = v;
          pending.stake = 5;
          break;
        case 'aid':
        case 'game':
          pending[a] = v;
          break;
        case 'start': {
          const t = { ...pending };
          if (t.mode === 'trial')
            Object.assign(t, { variant: 'normal', kind: 'trial', regular: false, paid: false });
          else if (t.mode) t.variant = t.mode;
          if (transact('match-start:' + t.npc, () => Game.start(s, t))) {
            screen = '';
            window.scrollTo(0, 0);
          }
          break;
        }
        case 'act':
          transact('play:' + v, () => Game.play(s, v));
          break;
        case 'advance':
          transact('advance', () => Game.advance(s));
          page = 0;
          break;
        case 'fan':
        case 'audit':
        case 'show':
          transact(a + ':' + v, () => Game.respond(s, a, v));
          break;
        case 'say':
          transact('story:' + v, () => {
            if (s.energy >= cost(v) && Story.choose(s, v)) {
              s.energy -= cost(v);
              return true;
            }
            return false;
          });
          screen = '';
          page = 0;
          break;
        default:
          screen = a;
      }
    } else return;
    render(keep);
    if (msg) notify(msg);
  });
  narrow.addEventListener('change', () => {
    page = 0;
    if (!s.match) render(true);
  });
  render();
  if (recoveryNotice) notify('上次操作未完整保存，已恢复到最近稳定检查点。');
  else if (unavailable) notify('浏览器未允许本地保存。');
})();
