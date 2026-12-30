// 两界共用牌桌与本地事务。渲染牌面只消费 Cards.view 的公开快照。
(function (w) {
  'use strict';
  const {
    Apprentice,
    Arts,
    RealmFaces,
    Realms,
    RealmEconomy,
    RealmTables,
    RealmStory,
    RealmCast,
    RealmFilm,
    RealmHall,
    RealmGrowth,
  } = window;
  const esc = (x) =>
    String(x ?? '').replace(
      /[&<>"']/g,
      (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
    );
  const btn = (id, label, cls = '', off = false) =>
    `<button type="button" data-r="${esc(id)}" class="${cls}" ${off ? 'disabled' : ''}>${esc(label)}</button>`;
  const gold = (id, text, off) => btn(id, text, 'r-gold', off);
  const signed = (v) => (v > 0 ? '+' + v : String(v));
  const portraitCache = new Map();
  function portrait(n, hell) {
    const cacheKey = String(hell) + n;
    if (!n || n === '我') return '';
    if (!portraitCache.has(cacheKey)) {
      const profile = NPCArt.profile('guest|' + n);
      const traits = {
        空椅: ['side', 'stud', '#372538'],
        雾手: ['back', 'none', '#5f6873'],
        白鸦: ['updo', 'earring', '#e2d2bf'],
        听雪: ['braid', 'stud', '#93aebe'],
        铁算盘: ['crop', 'round', '#636072'],
        天使: ['wave', 'none', '#e6bc76'],
        黑蜡: ['short', 'glasses', '#29212a'],
        金喉: ['side', 'mustache', '#965121'],
        月食: ['bob', 'stud', '#321b33'],
        典梦人: ['back', 'beard', '#928383'],
        一刻钟: ['crop', 'round', '#795131'],
      }[n];
      if (traits) {
        [profile.hair, profile.accessory, profile.hairColor] = traits;
        profile.age = ['雾手', '白鸦', '铁算盘'].includes(n) ? 'mature' : 'adult';
        profile.smile = n === '雾手' ? 0 : 1;
      }
      portraitCache.set(cacheKey, RealmFaces.uri(profile, n, hell));
    }
    return `<img class="r-face" alt="" src="${portraitCache.get(cacheKey)}">`;
  }
  const rules = {
    bj: '比谁更接近 21 点。超过 21 就输。J、Q、K 算 10，A 可算 1 或 11。',
    bac: '押庄或闲，点数只看个位，越大越好。10 和花牌算 0。双方各自 5 点及以下补一张，平手退回底注。',
    tx: '两张底牌配五张公共牌，取最强的五张。你可跟注、加注，也可以弃牌，放弃已经投下的筹码。',
  };
  const reversals = {
    bj: '硬 12 到 20 点，可以把下一张转给庄家，自己停牌。如果会让庄家爆牌，他掷出 9 点以上就能退给你。',
    bac: '选边以后，可花底注的五分之一拦住一边补牌。即使平手也收这笔费用。',
    tx: '这里比小。先比谁的对子少，再比谁的点数小。A 算 1，顺子和同花都不算，最好的牌是 5、4、3、2、A。',
  };
  const goals = {
    hands: '打牌',
    bj: '21 点',
    bac: '百家乐',
    tx: '德州',
    wins: '赢牌',
    level: '观察等级',
    friends: '好感达到 10 的朋友',
  };
  function cards(list) {
    return list
      .map((c) =>
        c === '?'
          ? '<span class="r-card r-back" aria-label="暗牌">✧</span>'
          : `<span class="r-card ${/[♥♦]/.test(c) ? 'r-red' : ''}"><b>${esc(c.slice(0, -1))}</b><i>${esc(c.slice(-1))}</i></span>`,
      )
      .join('');
  }
  const row = (title, body, action = '') =>
    `<article class="r-row"><h3>${esc(title)}</h3>${body}<div class="r-actions">${action}</div></article>`;
  const log = (v) => v.map((x) => `<p>${esc(x)}</p>`).join('');
  function mount(app, get, transact, swap, unavailable, recoveryNotice, guard) {
    document.body.classList.add('in-realms');
    if (get().realm.energyLimit !== Realms.dailyEnergy)
      transact('调整每日体力', () => Realms.normalize(get()));
    const sheet = document.createElement('dialog');
    sheet.id = 'r-sheet';
    sheet.setAttribute('aria-labelledby', 'r-heading');
    document.body.append(sheet);
    const reduce = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
    let still,
      clock,
      complete,
      overlay = '',
      reported = recoveryNotice,
      filmCancel,
      noticeTimer;
    function message(text) {
      const el = document.getElementById('toast');
      el.textContent = text;
      el.classList.add('r-show');
      clearTimeout(noticeTimer);
      noticeTimer = setTimeout(() => el.classList.remove('r-show'), 2600);
    }
    function close() {
      sheet.close();
      overlay = '';
    }
    function write(reason, fn, after = '') {
      const result = transact(reason, fn);
      close();
      render();
      if (after) open(after);
      return result;
    }
    function header(s) {
      const r = s.realm;
      return `<header class="r-head"><div><strong>${Realms.isHell(s) ? '地狱赌场' : '天堂赌场'}</strong><small>第 ${s.day} 晚</small></div><div>${(!r.scene || s.match) && s.match?.kind !== 'lesson' ? btn('wallet', '◉ ' + s.chips + ' 枚') + `<span>✦ ${s.energy}/${Realms.dailyEnergy}</span>` : ''}${btn('menu', '菜单')}</div></header>`;
    }
    function hall(s) {
      const r = s.realm,
        hell = Realms.isHell(s),
        ready = RealmEconomy.jobs(s).filter(
          (j) => j.progress >= j.need && j.played >= j.min && s.energy >= j.cost,
        ).length;
      const scenes = Realms.tables(s)
        .map(
          ({ game, npc }, i) =>
            `<button data-r="seat:${i}" class="r-seat seat-${i}"><span class="r-seat-base" aria-hidden="true"></span>${portrait(npc, hell)}<span class="r-felt">${RealmTables.art(hell, i)}</span><span class="r-caption"><strong>${Game.games[game]}</strong><small>${esc(npc)} · 5 枚起</small></span></button>`,
        )
        .join('');
      const story =
        r.relic && !s.story.unlocked
          ? gold('descent', '把生日牌给空椅')
          : hell && r.truth && !r.ending
            ? gold('seat:3', '赴约 · 雾手')
            : '';
      return `<div class="r-floor">${scenes}</div><div class="r-goal"><span>${esc(Realms.objective(s))}</span>${story}${s.story.unlocked ? btn('switch', hell ? '回天堂' : '去地狱') : ''}</div>
       <nav class="r-nav">${r.learned ? gold('jobs', '委托' + (ready ? ' · ' + ready : '')) + btn('growth', '成长') + btn('friends', '熟人录') : ''}${btn('log', '手记')}${btn('tomorrow', '结束一天')}</nav>`;
    }
    function dialogue(s) {
      const r = s.realm;
      if (r.scene === 'choice')
        return `<section class="r-choice"><h2>蜡烛还没点。</h2>${gold('end:forgive', '请他们坐下，陪我过这次生日')}${btn('end:refuse', '今天只想跟空椅坐一会儿')}</section>`;
      const scene = RealmStory.scenes[r.scene],
        [who] = scene[r.line];
      const actor =
        who && who !== '我'
          ? who
          : scene
              .slice(0, r.line + 1)
              .reverse()
              .find((x) => x[0] && x[0] !== '我')?.[0];
      const relic = ['relic', 'descent', 'below', 'truth', 'final'].includes(r.scene);
      return `<div class="r-actor">${portrait(actor, Realms.isHell(s))}</div>${relic ? '<div class="r-relic">24<br>✧<br>生日牌</div>' : r.scene === 'trick' ? `<div class="r-vision">${cards(['J♣', '5♥'])}</div>` : ''}
       <button class="r-say ${who === '我' ? 'r-own' : ''}" data-r="next"><b>${esc(who || '· · ·')}</b><span id="r-line"></span><small>${r.line + 1} / ${scene.length} 继续 ▸</small></button>${btn('skip', '略过这段', 'r-skip')}`;
    }
    function typing(s) {
      const el = app.querySelector('#r-line');
      if (!el) return;
      const text = Array.from(RealmStory.lineFor(s));
      let pos = 0;
      complete = () => {
        clearInterval(clock);
        el.textContent = text.join('');
        complete = null;
      };
      if (reduce()) return complete();
      clock = setInterval(() => {
        el.textContent += text[pos++];
        if (pos >= text.length) complete();
      }, 32);
    }
    function play(s) {
      const m = s.match,
        v = Cards.view(m.hand),
        game = m.games[0],
        r = s.realm,
        first = m.kind === 'first';
      const pile = (label, list) =>
        `<div class="r-pile"><span>${esc(label)}</span><div>${cards(list)}</div></div>`;
      let hint = v.hint;
      if (r.level.insight < 3)
        hint = hint.replace(/\s*·?\s*未见牌中 .*?张会让你爆牌。/, '。').replace('。。', '。');
      if (!v.done) {
        if (m.kind === 'lesson')
          hint =
            v.bottom.length === 2
              ? '空椅：「三加八，十一。再来一张，最多也就二十一。点『要牌』试试。」'
              : '空椅：「二十点够好了。停牌，让我开。」';
        if (m.kind === 'swap')
          hint =
            v.bottom.length === 2
              ? '空椅：「十五点。先要一张，我教你怎么换。」'
              : v.actions.some((a) => a.id === 'redraw')
                ? '空椅：「二十五，爆了。趁牌还没落桌，点『再抽一次』。」'
                : '空椅：「二十点。新牌必须留下，停牌吧。」';
        if (first && v.bottom.length === 2)
          hint = '雾手抬了抬手。那张背朝上的牌下面，露出半个红色的 6。';
      }
      const q = m.receipt;
      const settlement = !q
        ? ''
        : game === 'tx'
          ? `<div class="r-receipt">${w.Reading.txReceipt(q, signed)}</div>`
          : `<div class="r-receipt">投入 ${q.invested} 退款 ${q.refund} 发回 ${q.returned}（含退款） <b>净 ${signed(q.net)}</b></div>`;
      const review = first
        ? '他是故意让我看见那张六的吗？'
        : v.npcUsed
          ? '刚才那一下，是他动了手脚吗？'
          : '再看一遍，这手还有别的走法吗？';
      const echoActive =
        r.level.echo > 0 &&
        m.paid &&
        m.stake <= 10 &&
        !RealmCast.specials.includes(m.npc) &&
        !v.done &&
        (game === 'tx' ||
          v.actions.some((a) => a.id === 'escape' || a.id === 'window0' || a.id === 'window1'));
      const handArts = (m.hand.art?.items || []).filter(({ id }) =>
        v.actions.some((a) => a.id.startsWith('art_' + id)),
      );
      const question = RealmStory.inquiry(s),
        cue = RealmStory.cue(s, v);
      const investigate = question
        ? gold('inquiry', v.done ? '核对 · ' + question.title : question.title)
        : '';
      const actions =
        v.done && question
          ? investigate + btn('leave', '先离桌，下回再查')
          : v.done
            ? `${!m.paid ? btn('retry', '再练一次') : ''}${gold('leave', m.paid ? '离桌' : m.kind === 'lesson' ? '收牌' : '学会了')}`
            : v.actions
                .filter((a) => !a.id.startsWith('art_'))
                .map((a) =>
                  btn(
                    'act:' + a.id,
                    a.id === 'both' ? '听两边补牌' : a.label,
                    a.secondary ? 'r-trick' : 'r-gold',
                  ),
                )
                .join('') + (!m.paid ? btn('leave', '跳过练习') : investigate);
      return `<div class="r-game"><div class="r-game-top">${portrait(m.npc, Realms.isHell(s))}<div><b>${esc(m.npc)} · ${Game.games[game]}</b><small>${m.paid ? '正式局 · 最多亏 ' + m.stake + ' 枚' : '练习 · 不扣筹码和体力'}${echoActive ? ' · 余光 ' + r.level.echo + ' 级' : ''}</small></div>${btn('rules', '规则')}</div>
       <div class="r-cloth">${RealmTables.art(Realms.isHell(s), 3)}${pile(v.topLabel, v.top)}${v.boardLabel || v.board.length ? pile(v.boardLabel, v.board) : ''}${pile(v.bottomLabel, v.bottom)}</div>
       <div class="r-controls"><div class="r-hint">${esc(hint)}</div>${settlement}${v.done && m.hand.duel ? '<small>手记 ' + Apprentice.entry(s, m.npc).marks + '/4 · 离桌后可在熟人录请教或约局。</small>' : ''}${cue ? `<div class="r-trace">${esc(cue)}</div>` : ''}${!v.done && m.paid && v.log.at(-1) !== hint ? `<small>${esc(v.log.at(-1))}</small>` : ''}<div class="r-actions">${actions}${handArts.length ? gold('cast', '使千术 · ' + handArts.length) : ''}</div>
       <details><summary>${v.done ? '回想这一手' : '查看桌上动静'}</summary>${v.done ? `<strong>${review}</strong>` : ''}${log(v.log)}</details></div></div>`;
    }
    function render() {
      clearInterval(clock);
      complete = null;
      const s = get(),
        r = s.realm,
        hell = Realms.isHell(s);
      if (!r) {
        location.reload();
        return;
      }
      app.className = hell ? 'r-hell' : 'r-heaven';
      if (r.scene === 'film') {
        app.innerHTML = '<div class="r-cinema"></div>';
        filmCancel = RealmFilm.play(
          app.firstChild,
          guard(() => {
            still = app.firstChild;
            if (get() === s && r.scene === 'film')
              write('初到天堂', () => Realms.scene(s, 'intro'));
          }),
        );
        return;
      }
      app.innerHTML =
        RealmHall.scene(hell, !!s.match || !!r.scene) +
        header(s) +
        (s.match ? play(s) : r.scene ? dialogue(s) : hall(s)) +
        (unavailable()
          ? '<span class="r-warning">无法保存，关闭页面后会丢失本次进度。</span>'
          : '');
      if (r.scene === 'intro' && r.line < 10 && still) {
        app.querySelector('.realm-hall').replaceWith(still);
      } else if (still) {
        filmCancel?.();
        still = null;
      }
      typing(s);
      if (reported) {
        message(reported);
        reported = '';
      }
      if (r.lesson) open('lesson');
      else if (r.reply) open('reply');
    }
    function open(page) {
      const [name, arg] = page.split(':'),
        s = get(),
        r = s.realm,
        hell = Realms.isHell(s);
      let title, body;
      const pages = w.LessonPages(s, { gold, btn, esc, portrait, row, hell });
      const rule = (g) =>
        `<p>${esc(hell && g === 'tx' ? '两张底牌配五张公共牌，挑出五张来比。' : rules[g])}</p>${hell ? `<p class="r-accent">${esc(reversals[g])}</p>` : ''}`;
      const wallet = () =>
        Wallet.render(s)
          .replace('PORT · CASH CASE', '✧ 筹码盒')
          .replaceAll('营业日', '晚')
          .replace('牌厅筹码盒', hell ? '地狱赌场' : '天堂赌场');
      const recover =
        s.chips + s.reserve < 5
          ? s.econ.recoveryUsedDay === s.day
            ? '<p>今晚已经领过回本委托，明晚再来。</p>'
            : row(
                '空椅 · 帮忙带个新人',
                '<p>「十一点再加九点，还要不要牌？」答对拿 5 枚，今晚一次，不用体力。</p>',
                gold('recover', '二十点，停牌') + btn('wrong', '再要一张'),
              )
          : '';
      if (['lesson', 'manual', 'rematch', 'arts', 'vows'].includes(name)) {
        ({ title, body } = pages[name](arg));
      } else if (name === 'seat') {
        const final = arg === '3',
          t = final ? { npc: '雾手', game: 'bj' } : Realms.tables(s)[+arg],
          n = t.npc;
        const line =
          r.ending && ['雾手', '白鸦'].includes(n)
            ? r.ending === 'forgive'
              ? '门框上响了两下。我说了「进来」，他俩才把椅子拉开。'
              : '两把空椅子还收在桌下。没人替我决定要跟谁坐。'
            : RealmCast.opening(n, (r.visits[n] || 0) + 1, r.seed);
        title = Game.games[t.game] + ' · ' + n;
        body = `<div class="r-guest">${portrait(n, hell)}<p>${esc(line)}</p></div>${rule(t.game)}<p>正式局 · ${final ? 2 : 1} 点体力 · 最多亏掉本次底注。</p><div class="r-actions">${(final || t.kind === 'first' ? [5] : [5, 10, 20]).map((v) => gold('start:' + arg + ':' + v, `入座 · ${v} 枚`, s.energy < (final ? 2 : 1) || s.chips < v)).join('')}</div><small>${r.learned ? '5、10 枚桌可带千术和道具。20 枚桌只凭自己，仍可观察和叫穿。' : '这一手只打牌。'}</small>`;
        if (r.learned && t.kind !== 'first') {
          const names = Apprentice.load(s, t.game).items.map(
            (x) =>
              Arts.get(x.id).name +
              (!final && Arts.conflict(Apprentice.active(s, n), x.id) ? '（受契约限制）' : ''),
          );
          body +=
            '<p>随身千术：' +
            (names.join('、') || '没带') +
            '。</p>' +
            btn('arts:' + t.game, '换手艺') +
            pages.contract(n, final);
        }
        if (r.level.echo && !RealmCast.specials.includes(n))
          body +=
            '<p class="r-accent">余光 ' + r.level.echo + ' 级 · 只在 5 枚和 10 枚桌生效。</p>';
        if (hell && t.game === 'tx')
          body += '<small>对手加大注时，先比自己的低牌。赢几次小底池，未必够赔一次大注。</small>';
        if (s.energy < (final ? 2 : 1)) body += '<p>体力不够了。结束一天，明晚再来。</p>';
        if (s.chips < 5) body += btn('wallet', '打开筹码盒');
      } else if (name === 'cast') {
        title = '这一手怎么动？';
        body = '<p>只能出一次手，没掷够点数也算。高阶每晚两次，禁术每晚一次。</p>';
        const actions = Cards.view(s.match.hand).actions;
        for (const { id } of s.match.hand.art.items) {
          const a = Arts.get(id),
            options = actions.filter((x) => x.id.startsWith('art_' + id));
          if (options.length)
            body += row(
              a.name,
              '<p>' + esc(Arts.description(a, hell)) + '</p>',
              options.map((x) => btn('act:' + x.id, x.label)).join(''),
            );
        }
      } else if (name === 'rules') {
        title = Game.games[s.match.games[0]];
        body =
          rule(s.match.games[0]) +
          '<p>暗牌上只会看见牌背。桌上的人说了什么，不一定就是真的。</p>' +
          (r.learned
            ? '<p>每手只能选一次：用道具、使手艺，或请熟人帮忙。余光查牌也算这一次。藏招可能被叫穿。若你怀疑对面动了手脚，先看线索，再决定要不要指出来。掷骰加上本领，达到目标才算成功。</p><p>对方动手时可以盯住一处。确证能直接叫穿，否则要过识局检定。每手只能叫穿一次。也可以不打断，散场后去熟人录请教。学到的招式在成长里装备。</p>'
            : '');
      } else if (name === 'wallet') {
        title = '筹码盒';
        body = recover + wallet();
      } else if (name === 'inquiry') {
        const q = RealmStory.inquiry(s);
        if (!q) return;
        title = q.title;
        body =
          '<p>' +
          esc(q.ask) +
          '</p>' +
          (q.piles || [])
            .map(
              ([label, pile]) => '<div class="r-evidence">' + esc(label) + cards(pile) + '</div>',
            )
            .join('') +
          (q.review
            ? '<details><summary>回看下注顺序</summary>' + log(q.review) + '</details>'
            : '') +
          '<div class="r-actions">' +
          q.options.map((label, i) => btn('trace:' + q.id + ':' + i, label)).join('') +
          '</div>' +
          '<p class="r-accent" role="status" id="r-rethink">不耗体力和筹码，不占出招机会。</p>';
      } else if (name === 'jobs') {
        title = '委托簿';
        body =
          recover +
          '<small>每天有 ' +
          Realms.dailyEnergy +
          ' 点体力。今晚的事和急事过夜就换。长线、奇遇和邀约会一直等你。进度自动记录。</small>';
        for (const j of RealmEconomy.jobs(s)) {
          const prize = j.bonus ? '本领已满，另给 5 枚' : RealmEconomy.reward[j.reward];
          const clue = RealmStory.leads[j.id];
          const recall = j.id === 'story01' && RealmStory.inquiry(s);
          const progress = clue
            ? (j.id === 'story01' ? '观察等级 ' + j.progress + ' / 2 · ' : '') +
              clue[1] +
              (RealmStory.found(r, j.id) ? ' · 已核对' : ' · 待核对')
            : goals[j.goal] + ' ' + j.progress + ' / ' + j.need;
          body += row(
            `${RealmEconomy.headline[j.type]} · ${j.name}`,
            `<p>${esc(j.npc)}：${esc(j.text)}${j.reward === 'relic' && r.level.insight === 1 ? ' 牌角有道刮痕。把观察升到二级，就能看清下面的字。' : ''}</p><small>${esc(progress)} · 报酬 ${j.coins} 枚${prize ? ' · ' + prize : ''}</small>`,
            (recall ? btn('inquiry', '对照雾手的动作') : '') +
              gold(
                'claim:' + j.id,
                `交付 · ${j.cost} 体力`,
                j.progress < j.need || j.played < j.min || s.energy < j.cost,
              ),
          );
        }
      } else if (name === 'growth') {
        title = '带得走的本领';
        body =
          gold('arts:bj', '随身千术 · 装备与研习') +
          btn('vows', '命运契约' + (r.vow ? ' · ' + Apprentice.vows[r.vow].name : '')) +
          `<p>至少留 5 枚上桌。今晚还有 ${r.bag.redraw} 张换牌券、${r.bag.peek} 次听两边补牌、${r.bag.tell} 次亮一角。</p>`;
        if (r.bag.peek)
          body += '<small>听两边补牌：只听得出两边动作是否相同，听不出哪边补牌。</small>';
        if (r.level.pact)
          body += gold(
            'subsidy',
            r.subsidy === s.day
              ? '今晚领过了'
              : s.today < 2
                ? '今晚打满两手再领'
                : '领契约补助 · ' + r.level.pact * 2 + ' 枚',
            r.subsidy === s.day || s.today < 2,
          );
        for (const { name, key, levels } of RealmGrowth.tracks) {
          const lv = r.level[key],
            next = levels[lv];
          body += row(
            name + ' ' + ('◆'.repeat(lv) + '◇'.repeat(3 - lv)),
            `<p>${lv && next ? '现在：' + esc(levels[lv - 1].text) + '</p><p>升级后：' : next ? '学会后：' : ''}${esc((next || levels[2]).text)}</p>`,
            next
              ? gold('buy:' + key, `升到 ${lv + 1} 级 · ${next.price} 枚`, s.chips < next.price + 5)
              : '已满级',
          );
        }
      } else if (name === 'friends') {
        title = '熟人录';
        body =
          '<small>想偷师，先约一手，再问对方刚才的招。聊心事和请教各有一次机会。掷出 9 点或以上才加好感。好感到了 10 和 20，聊的事也会变。</small>';
        for (const n of r.seen.filter((n) => RealmCast.events[n])) {
          const [threshold, gift] = Realms.gifts[n],
            a = s.affinity[n] || 0;
          body += row(
            `${n} · 好感 ${a}`,
            `<p>${a >= threshold ? '已能帮忙' : threshold + ' 好感可帮忙'}：${esc(gift)}。与其他人同桌时可用。</p>`,
            btn(
              'friend:' + n,
              r.talked[n] === s.day ? '今晚聊过了' : '听听' + n + '想说什么',
              '',
              r.talked[n] === s.day,
            ) + pages.friend(n),
          );
        }
      } else if (name === 'friend') {
        const a = s.affinity[arg] || 0,
          event = RealmCast.events[arg][a >= 20 ? 2 : a >= 10 ? 1 : 0];
        title = arg;
        body = `<div class="r-guest">${portrait(arg, hell)}<p>${esc(event.line)}</p></div><p>选一句回应 · 1 体力 · D16 + ${r.level.die}，目标 9</p><div class="r-actions">${event.choices.map((x, i) => gold('talk:' + arg + ':' + i, x.label, !s.energy)).join('')}</div>`;
      } else if (name === 'reply') {
        title = r.reply.n + ' · 目标 9';
        body =
          '<div id="r-dice"></div><div id="r-answer" hidden><p>' +
          esc(r.reply.reply) +
          '</p>' +
          gold('ack', '回牌厅') +
          '</div>';
      } else if (name === 'log') {
        title = '手记';
        body =
          `<p>${esc(Realms.objective(s))}</p>` +
          (r.relic ? '<p>口袋里有一张折过的生日牌。两个签名，一个日期。</p>' : '') +
          Object.entries(RealmStory.notes)
            .filter(([route]) => r.claimed['route:' + route])
            .map(
              ([route, text]) =>
                '<p class="r-trace">第 ' +
                r.claimed['route:' + route] +
                ' 晚 · ' +
                esc(text) +
                '</p>',
            )
            .join('') +
          (r.ending
            ? `<p>${r.ending === 'forgive' ? '我请他们下次先敲门。' : '那晚，我只给空椅留了位子。'}</p>`
            : '');
        body +=
          r.record
            .map(
              (x) =>
                `<details><summary>第 ${x.day} 晚 · ${esc(x.npc)} · ${Game.games[x.game]} · ${signed(x.net)} 枚</summary>${log(x.log)}</details>`,
            )
            .join('') || '<p>等打完第一手，再来翻翻看。</p>';
      } else if (name === 'menu') {
        title = '老对手的邀约 · 1230.02';
        body = `<p>${esc(Bookmarks.where(s))}</p><div class="r-actions">${gold('close', '继续游戏')}${btn('save', '保存进度')}${btn('load', '加载存档')}${btn('new', '新游戏')}</div>`;
      } else if (name === 'save' || name === 'load') {
        const save = name === 'save';
        title = save ? '保存进度' : '加载存档';
        body = '<small>每一步都会自动保存。手动存档可以保留另一条故事线。</small>';
        for (const id of save ? ['1', '2', '3'] : ['1', '2', '3', 'previous']) {
          const { slot, occupied } = Bookmarks.capture(id);
          body += row(
            id === 'previous' ? '上一次离席' : '书签 ' + id,
            slot
              ? `<p>${esc(Bookmarks.where(slot.state))}</p><small>${esc(new Date(slot.at).toLocaleString('zh-CN'))}</small>`
              : occupied
                ? '<p>书签受损，无法读取。</p>'
                : '<p>空白</p>',
            btn(
              (save ? (occupied ? 'overwrite:' : 'write:') : 'read:') + id,
              save ? (occupied ? '覆盖' : '保存') : '读取',
              '',
              !save && !slot,
            ),
          );
        }
      } else if (['new', 'read', 'overwrite', 'tomorrow'].includes(name)) {
        const day = name === 'tomorrow',
          over = name === 'overwrite';
        title = day
          ? '结束一天？'
          : over
            ? '覆盖这个书签？'
            : name === 'new'
              ? '从头开始？'
              : '读取这一页？';
        body = `<p>${day ? '还剩 ' + s.energy + ' 点体力。明晚恢复到 ' + Realms.dailyEnergy + ' 点，今晚的日常委托和急事会换掉。' : over ? '这个位置原来的进度将被替换。' : '当前进度会留在「上一次离席」，替换那里的旧进度。'}</p>${gold(day ? 'sleep' : over ? 'write:' + arg : 'reset:' + (arg || ''), '确认')}`;
      } else return;
      overlay = page;
      sheet.innerHTML = `<div class="r-bar"><h2 id="r-heading">${esc(title)}</h2>${name === 'reply' || name === 'lesson' ? '' : btn('close', '返回')}</div><div class="r-pages">${body}</div>`;
      if (!sheet.open) sheet.showModal();
      sheet.scrollTop = 0;
      if (name === 'reply' || (name === 'lesson' && r.lesson.step === 'result')) {
        const answer = sheet.querySelector('#r-answer');
        RealmGrowth.animate(sheet.querySelector('#r-dice'), (r.lesson || r.reply).result, () => {
          answer.hidden = false;
        });
      }
    }
    function handle(e) {
      const b = e.target.closest('button');
      if (!b || b.disabled || !b.isConnected) return;
      const s = get(),
        r = s.realm;
      if (b.dataset.wallet) {
        write('筹码盒', () => Wallet.action(s, b.dataset.wallet), 'wallet');
        return;
      }
      if (!b.dataset.r) return;
      const id = b.dataset.r,
        [kind, arg, k] = id.split(':');
      switch (kind) {
        case 'close':
          return close();
        case 'next':
          if (complete) return complete();
          return write('对话', () => Realms.next(s));
        case 'skip':
          return write('略过对话', () => {
            r.line = RealmStory.scenes[r.scene].length - 1;
            Realms.next(s);
          });
        case 'end':
          return write('留给谁的位置', () => Realms.scene(s, arg));
        case 'start':
          return write('入座', () => Realms.start(s, +arg, +k));
        case 'act':
          return write('牌局', () => Realms.act(s, id.slice(4)));
        case 'leave':
          return write('离桌', () => Realms.leave(s));
        case 'retry':
          return write('重练', () => Realms.practice(s, s.match.kind === 'swap'));
        case 'sleep':
          return write('结束一天', () => Realms.tomorrow(s));
        case 'descent':
          if (r.relic && !s.story.unlocked)
            return write('生日牌', () => Realms.scene(s, 'descent'));
          break;
        case 'switch':
          if (s.story.unlocked) {
            write('换厅', () => {
              s.hall = Realms.isHell(s) ? '港湾' : '天幕';
            });
            if (!reduce())
              app.animate(
                [
                  { opacity: 0.1, transform: 'translateY(3%)' },
                  { opacity: 1, transform: 'none' },
                ],
                450,
              );
          }
          break;
        case 'trace': {
          const q = RealmStory.inquiry(s);
          if (!q || q.id !== arg || overlay !== 'inquiry') return;
          if (q.answer !== undefined && q.answer !== +k) {
            sheet.querySelector('#r-rethink').textContent = q.help;
            return;
          }
          const result = write(
            '核对牌局',
            () => RealmStory.investigate(s, arg, +k),
            s.match ? '' : 'jobs',
          );
          if (result?.note) message(result.note);
          return;
        }
        case 'claim': {
          const j = write('委托', () => RealmEconomy.claim(s, arg));
          if (j && !r.scene) {
            open('jobs');
            sheet.querySelector('.r-pages').innerHTML =
              `<p>${esc(j.end)}</p><p>收到 ${j.coins + j.bonus} 枚 ${j.bonus ? '含满级补偿 5 枚' : esc(RealmEconomy.reward[j.reward])}</p>` +
              gold('jobs', '再翻翻委托簿');
          }
          break;
        }
        case 'reserve':
          return write('命运契约', () => Apprentice.reserve(s, arg), 'vows');
        case 'ask':
          return write('私下请教', () => Apprentice.ask(s, arg));
        case 'answer': {
          const n = r.lesson?.n;
          return write(
            '偷师',
            () => Apprentice.answer(s, arg === 'kit' ? 'back' : /^\d+$/.test(arg) ? +arg : arg),
            arg === 'kit' ? 'manual:' + n : '',
          );
        }
        case 'invite':
          return write('约一手', () => Realms.start(s, +k, 5, arg));
        case 'raise':
          return write('研习', () => Apprentice.upgrade(s, arg), 'manual:' + arg);
        case 'equip':
          return write('随身手艺', () => Apprentice.equip(s, arg), 'arts:' + Arts.get(arg).game);
        case 'buy':
          return write('升级本领', () => RealmEconomy.buy(s, arg), 'growth');
        case 'subsidy':
          return write('契约补助', () => RealmEconomy.subsidy(s), 'growth');
        case 'talk':
          return write('聊一会儿', () => RealmEconomy.chat(s, arg, +k));
        case 'ack':
          return write('道别', () => {
            delete r.reply;
          });
        case 'wrong':
          b.textContent = '容易爆牌。再想想？';
          break;
        case 'recover':
          return write('回本委托', () => RealmEconomy.recovery(s), 'wallet');
        case 'overwrite':
        case 'read':
          Bookmarks.expected(arg);
          return open(id);
        case 'write': {
          const original = overlay === 'overwrite:' + arg ? Bookmarks.expected(arg) : null;
          const ok = Bookmarks.write(arg, s, original);
          close();
          message(ok ? '已存到书签 ' + arg : '没有存好，请检查浏览器的储存空间。');
          break;
        }
        case 'reset': {
          const target = arg ? Bookmarks.decode(Bookmarks.expected(arg))?.state : Realms.init();
          swap(target);
          close();
          return render();
        }
        default:
          open(id);
      }
    }
    sheet.addEventListener('cancel', (e) => {
      if (overlay === 'reply' || overlay === 'lesson') e.preventDefault();
    });
    const click = guard(handle);
    sheet.addEventListener('click', click);
    app.addEventListener('click', click);
    document.addEventListener('keydown', (e) => {
      if (sheet.open || get().realm.scene === 'film' || e.defaultPrevented) return;
      if (e.key === 'Escape') open('menu');
      else if ((e.key === ' ' || e.key === 'Enter') && e.target === document.body) {
        e.preventDefault();
        app.querySelector('[data-r="next"]')?.click();
      }
    });
    render();
    return () => {
      if (!sheet.open) return;
      const name = overlay.split(':')[0];
      if (!['save', 'load', 'overwrite', 'read'].includes(name)) return;
      open(['save', 'overwrite'].includes(name) ? 'save' : 'load');
      const note = document.createElement('p');
      note.setAttribute('role', 'status');
      note.textContent = Bookmarks.updateNotice;
      sheet.querySelector('.r-pages').prepend(note);
    };
  }
  w.RealmUI = { mount };
})(window);
