Save.exclusive(() => {
  'use strict';
  const { Realms, RealmUI } = window;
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
    recoveryNotice = '',
    fresh = true,
    bookmark,
    leaf = 0,
    note = 0,
    returnTo = '',
    bondReply = '',
    activeRule = 'bj';
  const classic = new URLSearchParams(location.search).has('classic');
  const create = () => (classic ? { ...Game.init(), prologuePending: true } : Realms.init());
  let stopped = false;
  let refreshSlots = () => {};
  const lockNotice = window.navigator?.locks ? '' : '浏览器不支持页面锁，请只开一个游戏页面。';
  function promptSave(title, text, actions) {
    stopped = true;
    const alert = document.createElement('dialog');
    alert.id = 'save-alert';
    alert.setAttribute('aria-labelledby', 'save-title');
    alert.innerHTML = '<h2 id="save-title"></h2><p role="status"></p><div class="row"></div>';
    alert.querySelector('h2').textContent = title;
    const message = alert.querySelector('p');
    message.textContent = text;
    for (const [label, action] of actions) {
      const button = document.createElement('button');
      button.textContent = label;
      button.addEventListener('click', () => action(message, button));
      alert.querySelector('.row').append(button);
    }
    alert.addEventListener('cancel', (e) => e.preventDefault());
    alert.addEventListener('keydown', (e) => e.stopPropagation());
    alert.addEventListener('click', (e) => e.stopPropagation());
    document.body.append(alert);
    alert.showModal();
  }
  const reload = ['读取最新进度', () => location.reload()];
  function conflict() {
    if (stopped) return;
    promptSave(
      '另一页更新了进度',
      '这一页已暂停。想留下这里的进度，可以先存到空书签，再读取最新进度。',
      [
        reload,
        [
          '另存为书签',
          (message, button) =>
            Save.exclusive(() => {
              if (button.disabled) return;
              const id = Bookmarks.ids.find((i) => i !== 'previous' && !Bookmarks.occupied(i));
              if (!id) message.textContent = '三个书签都已满，原来的记录没有改动。';
              else
                try {
                  if (!Bookmarks.write(id, s, null)) {
                    message.textContent = '书签保存失败。请检查浏览器的存储空间，再试一次。';
                    return;
                  }
                  button.disabled = true;
                  message.textContent = `这一页已存到书签 ${id}。现在可以读取最新进度了。`;
                } catch (error) {
                  if (!error.slotChanged) throw error;
                  message.textContent = '刚才的空位已被占用，请再试一次。';
                }
            }),
        ],
      ],
    );
  }
  function guard(fn) {
    return (...args) =>
      Save.exclusive(() => {
        if (stopped) return;
        if (!unavailable && !Save.current(localStorage, key)) return conflict();
        try {
          return fn(...args);
        } catch (error) {
          if (error.slotChanged) return refreshSlots();
          if (error.conflict) return conflict();
          if (!error.saveFailed) throw error;
          promptSave(
            '这一步没能保存',
            '这一步没有生效。请检查浏览器的存储空间，再读取上次保存的进度。',
            [reload],
          );
        }
      });
  }
  try {
    const loaded = Save.load(localStorage, key, Game.init, create);
    if (loaded.status.blocked) {
      promptSave('暂时读不到进度', '自动存档、检查点、离席记录和书签都无法恢复。原记录还在。', [
        ['重新读取', () => location.reload()],
        [
          '新游戏',
          (message, button) => {
            if (!button.dataset.confirm) {
              message.textContent = '重新开始会替换损坏的自动存档和检查点，保留书签和离席记录。';
              button.textContent = '确认重新开始';
              button.dataset.confirm = 'yes';
              return;
            }
            Save.exclusive(() => {
              try {
                Save.restart(localStorage, key, create());
                location.reload();
              } catch {
                message.textContent =
                  '无法开始新游戏。请重新读取，检查其他页面或浏览器的存储空间。';
              }
            });
          },
        ],
      ]);
      return;
    }
    s = loaded.state;
    fresh = loaded.status.source === 'new' || s.prologuePending === true;
    if (loaded.status.recovered) recoveryNotice = loaded.status.reason;
    const check = guard(() => {
      if (Bookmarks.changed()) refreshSlots();
    });
    window.addEventListener('storage', (e) => {
      if (e.key === key || e.key === null || e.key.startsWith(Bookmarks.key)) check();
    });
    window.addEventListener('pageshow', check);
  } catch (error) {
    if (error.name !== 'SecurityError') {
      promptSave('无法恢复进度', '请检查浏览器的存储空间，再重新读取。没有开始新游戏。', [reload]);
      return;
    }
    s = create();
    Wallet.ensure(s);
    unavailable = true;
  }
  if (s.realm) {
    refreshSlots = RealmUI.mount(
      app,
      () => s,
      transact,
      swap,
      () => unavailable,
      recoveryNotice || lockNotice,
      guard,
    );
    return;
  }
  refreshSlots = () => {
    if (!['store', 'loadbook', 'overwrite', 'resume'].includes(screen)) return;
    screen = ['store', 'overwrite'].includes(screen) ? 'store' : 'loadbook';
    render();
    const note = document.createElement('p');
    note.setAttribute('role', 'status');
    note.textContent = Bookmarks.updateNotice;
    panel.prepend(note);
  };
  document.title = '老对手的邀约 · 港湾牌厅';
  function transact(reason, fn, switching = false) {
    const before = JSON.stringify(s);
    let saving = true;
    try {
      if (!unavailable) Save.begin(localStorage, key, s, reason, switching);
      else if (switching) throw new Error('无法备份');
      saving = false;
      const result = fn();
      Wallet.sync(s, reason);
      saving = true;
      if (!unavailable) Save.commit(localStorage, key, s, reason);
      return result;
    } catch (error) {
      s = JSON.parse(before);
      if (!unavailable) {
        try {
          Save.abort(localStorage, key);
        } catch {
          /* 保留未完成标记，下次加载再恢复。 */
        }
      }
      if (!saving) throw error;
      throw Object.assign(error, { saveFailed: true });
    }
  }
  function swap(target) {
    if (!target) throw Object.assign(new Error('无法读取'), { saveFailed: true });
    const next = Realms.normalize(Save.migrate(target, Game.init));
    transact(
      '换档',
      () => {
        s = next;
      },
      true,
    );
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
  function newSeatedCast(fresh) {
    if (fresh || !s.castSeed) s.castSeed = SeatedArt.castSeed(fresh);
    return SeatedArt.create(s.castSeed, globalThis.seatedPortraits);
  }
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
    reset: '开始新游戏？',
    store: '保存进度',
    loadbook: '加载存档',
    overwrite: '覆盖这枚书签？',
    resume: '回到这一天？',
    recap: '回想这一手',
    table: '入座',
    log: '本手记录',
  };
  const rules = {
    bj: '要牌或停牌，尽量接近 21。A 计 1 或 11，人头牌计 10。爆点立即输；通常补到 17。普通客在硬 16（没有按 11 计算的 A）也可能停牌。同点打和。',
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
  const promises = {
    借一点: '我停牌以后还能借一点。最多到二十一，先说好了。',
    留个退路: '头一张补牌不合心意，我会换一张。换过就认。',
    一侧复看: '我能看一边的暗牌。至于我怎么报，你自己拿主意。',
    挪一扇窗: '我能让一边的明暗牌换个位置。点数照旧。',
    先亮后问: '翻牌时，我可以亮一张底牌给你看。',
    反拍: '要是我突然换了下注的节奏，你还敢跟吗？',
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
    const mark = `<span class="crest">${icon('brand')}</span><span><small>第 ${s.day} 天\u3000/\u3000${s.hall === '天幕' ? 'SKYLINE' : 'HARBOR'}</small><h1>${s.hall}牌厅 ${s.story.unlocked ? icon('switch') : ''}</h1></span>`;
    const place = s.story.unlocked
      ? btn('hall', mark, 'bare place')
      : `<div class="place">${mark}</div>`;
    return `<header>
 <div class="location">${s.match ? `<div class="logo">${icon('brand')}${s.hall}牌厅</div>` : `${place}<div class="objective">${icon('flag')}${Story.objective(s)}</div>`}</div>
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
        const label =
          { practice: '两手陪练', final: '三手约战', first: game }[t.kind] ||
          Game.publicAbility(t).title;
        const tag = t.variant === 'advanced' ? '变体' : t.kind === 'standard' ? '' : labels[t.kind];
        const suit = t.choose ? '♠' : t.game === 'bac' ? '♦' : t.game === 'tx' ? '♣' : '♥';
        return btn(
          'seat:' + seat,
          `<span class="art">${portrait(t.npc, t.npcSeed)}</span>${harbor ? '<span class="furniture" aria-hidden="true"></span>' : ''}
  <span class="info"><span class="name">${t.npc}${tag ? `<i>${tag}</i>` : ''}</span><b><span>${suit}</span>${label}</b><span class="meta">${icon('bolt')}${t.cost}\u3000${paid ? icon('chip') + min + ' 起' : '练习'}</span><span class="tablefacts">${paid ? '正式 · 最大亏 ' + max : '练习 · 不动本金'} · ${technique}${Game.publicAbility(t).move ? ' · ' + Game.publicAbility(t).move : ''}</span></span>`,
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
         (k === 'jobs'
           ? `<i class="job-seal">${s.econ.recovery ? '回本' : s.econ.active ? '继续' : Econ.ferryReady(s) ? '赴托' : s.econ.urgent ? '急' : s.jobsSeen !== s.day ? '新' : ''}</i>`
           : ''),
       'bare',
     ),
   )
   .join('')}</nav>${btn('day', icon('sun') + '结束一天', 'bare end')}</footer></section>`;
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
    if (!m.hand)
      return `<section class="play"><div class="parlor" aria-hidden="true"></div>${surface()}</section>`;
    const v = Cards.view(m.hand),
      done = v.done,
      last = m.results.length === m.count;
    const r = done ? Game.settlementBreakdown(m, m.hand, v) : null;
    const settlement =
      r && m.paid && game === 'tx'
        ? `<div class="settlement ${r.outcome}">${Reading.txReceipt(r, sign)}</div>`
        : r && m.paid
          ? `<div class="settlement ${r.outcome}"><span>本手投入 <b>${r.invested}</b></span><span>返还/派奖 <b>${r.returned}</b></span><span>实际净变化 <b>${sign(r.net)}</b></span></div>`
          : '';
    return `<section class="play"><div class="parlor" aria-hidden="true"></div><div class="dealer">${portrait(m.npc, m.npcSeed)}</div>${surface()}
 <div class="matchInfo"><h2>${m.npc}<span> · </span><b>${Game.games[game]}</b></h2><small>${labels[m.kind]}\u3000${idx + 1} / ${m.count} 手<span>\u3000</span><b>${m.paid ? '上限 ' + (m.hand.cap || m.stake) + ' 枚' : '练习筹码'}</b></small></div><div class="extras">${btn('log', icon('journal') + '记录', 'bare')}${btn('rules', icon('help') + '规则', 'bare')}</div>
 <div class="felt ${game}">${zone(v.topLabel, v.top)}${v.board?.length ? zone(v.boardLabel, v.board, 'community') : ''}${zone(v.bottomLabel, v.bottom)}<div class="wager"><div>${m.paid ? m.hand.cap || m.stake : '白'}</div>${m.paid ? (game === 'tx' ? '投入上限' : '本手筹码') : '练习筹码'}</div></div>
 <div class="console"><div class="feedback">${done ? `<strong class="${v.delta < 0 ? 'loss' : v.delta > 0 ? 'gold' : ''}">${v.result}\u3000${m.paid ? sign(v.delta) + ' 枚' : ''}</strong>${settlement}` : v.hint}</div>
 <div class="history">${done && m.count > 1 ? `${m.checkSlip ? m.checkSlip + '\u3000' : ''}本场 ${m.results.map((d) => (d > 0 ? '净赢' : d < 0 ? '净亏' : '打和')).join(' · ')}${m.bonus ? '\u3000专项首达 +8 枚' : ''}${m.showPoint && m.showPoint !== '收回' ? '\u3000节目分：' + m.showPoint + ' +1' : ''}` : done ? '' : v.log.slice(-2).join('\u3000') || ''}</div>
 <div class="actions">${done ? btn('advance', (last ? '返回牌厅' : Story.checkpoint(s, m) ? '先对记分纸' : Game.isFinal(m) && idx === 1 ? '看节目点片' : '下一手 · ' + Game.games[m.games[idx + 1]]) + icon('arrow'), 'primary') + btn('recap:0', icon('journal') + '回想这一手', 'recall') : v.actions.map((a) => btn('act:' + a.id, a.label, a.secondary ? '' : 'primary')).join('')}</div></div></section>`;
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
    const ability = Game.publicAbility(t);
    const opening = Openings.line(s, t);
    const a = tricky && stake === 5 && s.econ.moves[t.game] > 0;
    const reasons =
      s.energy < t.cost
        ? '体力不足，结束一天后再来'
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
    return `<div class="actor">${portrait(t.npc, t.npcSeed)}</div><h2>${t.npc} · ${ability.title}</h2><p class="opening">${opening}</p>${t.detail && t.kind !== 'first' && t.detail !== opening ? `<p>${t.detail}</p>` : ''}${t.kind === 'visit' ? `<p class="gold">${Game.games[t.game]} · 两手共用一次拿手招，${Balance.economy.rotationHands - (s.regular % Balance.economy.rotationHands)} 手常规后换班。</p>` : ''}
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
 ${ability.move && promises[ability.move] ? `<p class="pledge">${t.npc}\u3000「${promises[ability.move]}」</p>` : ability.text ? `<p class="gold">${ability.text}</p>` : ''}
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
 <div class="table-brief"><span>${paid ? '正式牌局' : '练习牌局'}</span><span>${icon('bolt')}${t.cost} 体力</span><span>${paid ? '最低投入 ' + stake + ' · 最大可能亏损 ' + max : '不动本金'}</span><span>${technique}</span>${ability.move ? `<span>${ability.move}</span>` : ''}</div><div class="summary">${t.count} 手\u3000${icon('bolt')}${t.cost} 体力\u3000${paid ? '最多投入 ' + max + ' 枚' : '练习筹码 · 不动本金'}</div>${btn('start', reasons || '确认入座 ' + icon('arrow'), 'primary wide', !!reasons)}`;
  }
  const eventNow = () => (s.match ? Dialogue.checkpoint(s) : Story.next(s));
  const cost = (id) =>
    ({ 'fog.play': Balance.energy.regular, 'sky.note': Balance.energy.focused })[id] || 0;
  function content() {
    switch (screen) {
      case 'table':
        return options();
      case 'talk':
        return Dialogue.html(eventNow(), s, { portrait, card, btn });
      case 'jobs':
      case 'shop':
        return Econ.render(s, screen);
      case 'wallet':
        return Wallet.render(s);
      case 'bonds':
        return (
          (bondReply ? `<div class="bond-response" role="status">${bondReply}</div>` : '') +
          seatedCast.album(Bonds.render(s), globalThis.portraits)
        );
      case 'rules':
        return Reading.rules(rules, activeRule, btn, card);
      case 'log':
        return Reading.trace(Cards.view(s.match.hand).log);
      case 'recap':
        return Reading.recap(s.history[note], { card, portrait, btn, sign });
      case 'journal':
        return Reading.journal(s, leaf, { btn, sign, portrait, card });
      case 'hall':
        return s.story.unlocked
          ? `<p>双面座牌翻到哪面，今晚就在哪儿落座。换厅不消耗筹码和体力。</p><div class="row">${['港湾', '天幕'].map((n) => btn('go:' + n, n + '牌厅', n === s.hall ? 'selected' : '', n === s.hall)).join('')}</div>`
          : '';
      case 'day':
        return `${Econ.night(s) ? `<blockquote class="night-note">${Econ.night(s)}</blockquote>` : ''}<p>今天打了 ${s.today} 手常规牌，还剩 ${s.energy} 点体力。明日体力回满到 ${Balance.energy.daily}，当日委托换新，来访牌客依旧按手数轮换。</p>${btn('sleep', '进入第 ' + (s.day + 1) + ' 天', 'primary')}`;
      case 'menu':
        return `<h3>${Bookmarks.where(s)}</h3><p>${unavailable ? '当前浏览器不允许写入本地存档。' : '每次行动后自动续存。书签只保存在当前设备和浏览器。'}</p><div class="row">${btn('close', '继续游戏', 'primary')}${btn('store', '保存进度')}${btn('loadbook', '加载存档')}${btn('reset', '新游戏')}</div><div class="row">${btn('rules', '玩法说明')}${btn('journal', '随身手记')}</div>`;
      case 'store':
      case 'loadbook':
        return Bookmarks.list(screen === 'store', btn);
      case 'overwrite':
      case 'resume':
        return `<p>${Bookmarks.read(bookmark) ? Bookmarks.where(Bookmarks.read(bookmark).state) : '未找到存档'}</p><p>${screen === 'overwrite' ? '这枚书签的旧内容将被替换。' : '会把当前进度放入「上一次离席」，再接着这一页玩。'}</p><div class="row">${btn(screen === 'overwrite' ? 'store' : 'loadbook', '取消')}${btn(screen === 'overwrite' ? 'save-slot' : 'read-slot', '确认', 'primary')}</div>`;
      case 'reset':
        return `<p>当前进度将自动存入「上一次离席」，替换之前的离席记录。三个手动书签都保留。</p><div class="row">${btn('menu', '取消')}${btn('erase', classic ? '从港湾重新开始' : '从天堂赌场重新开始', 'primary')}</div>`;
    }
  }
  function intro() {
    app.inert = true;
    Prologue.start({
      portrait,
      card,
      done: guard(() => {
        transact('prologue', () => {
          s.prologuePending = false;
        });
        render();
      }),
    });
  }
  function render(keep = false) {
    if (panel.contains($('toast'))) {
      $('toast').classList.remove('show');
      document.body.append($('toast'));
    }
    const ev = eventNow();
    if ((ev?.action || ev?.type === 'talk') && !screen) screen = 'talk';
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
      if (screen === 'talk') Dialogue.mount(panel, ev, s);
      else Reading.mount(panel, screen, keep);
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
  document.addEventListener('click', guard(handleClick));
  function handleClick(e) {
    const b = e.target.closest('button');
    if (!b || b.disabled || !b.isConnected) return;
    const d = b.dataset;
    const fromHall = s.hall;
    let replayIntro = false,
      keep = false,
      msg = '';
    bondReply = '';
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
      if (typeof msg === 'string' && msg) {
        bondReply = msg;
        msg = '';
      }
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
        case 'menu':
        case 'jobs':
          if (a === 'jobs' && s.jobsSeen !== s.day)
            transact('jobs:open', () => {
              s.jobsSeen = s.day;
            });
          screen = a;
          break;
        case 'write':
          bookmark = v;
          if (Bookmarks.expected(v) !== null) {
            screen = 'overwrite';
            break;
          }
          msg = Bookmarks.write(v, s, null) ? '已存入书签 0' + v : '保存失败，请检查存储空间。';
          break;
        case 'save-slot':
          msg = Bookmarks.write(bookmark, s, Bookmarks.expected(bookmark))
            ? '已覆盖书签 0' + bookmark
            : '保存失败，请检查存储空间。';
          screen = 'store';
          break;
        case 'load':
          Bookmarks.expected(v);
          bookmark = v;
          screen = 'resume';
          break;
        case 'read-slot': {
          swap(Bookmarks.decode(Bookmarks.expected(bookmark))?.state);
          if (s.realm) return location.reload();
          seatedCast = newSeatedCast(false);
          screen = '';
          page = 0;
          break;
        }
        case 'journal':
          leaf = 0;
          screen = a;
          break;
        case 'leaf':
          leaf = Number(v);
          break;
        case 'recap':
          note = Number(v);
          returnTo = screen;
          screen = a;
          break;
        case 'back-note':
          screen = returnTo;
          break;
        case 'rules':
          activeRule = s.match?.hand?.game || 'bj';
          screen = a;
          break;
        case 'rule':
          activeRule = v;
          break;
        case 'hall':
          if (!s.story.unlocked || s.match) return;
          screen = a;
          break;
        case 'go':
          if (
            Passage.busy ||
            !s.story.unlocked ||
            s.match ||
            s.hall === v ||
            !['港湾', '天幕'].includes(v)
          )
            return;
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
          swap(create());
          if (!classic) return location.reload();
          seatedCast = newSeatedCast(true);
          replayIntro = true;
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
          screen = '';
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
    if (!replayIntro && d.act?.startsWith('go:') && fromHall !== s.hall)
      Passage.cross(fromHall, s.hall);
    if (replayIntro) intro();
    if (msg) notify(msg);
  }
  narrow.addEventListener('change', () => {
    page = 0;
    if (!s.match && !s.prologuePending && screen !== 'talk') render(true);
  });
  render();
  if (fresh) intro();
  if (recoveryNotice || lockNotice) notify(recoveryNotice || lockNotice);
  else if (unavailable) notify('浏览器未允许本地保存。');
});
