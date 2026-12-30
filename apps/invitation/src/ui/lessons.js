// 熟人录的私下约局、说服对话和随身手艺。只展示已相识的人和已揭晓的组合。
(function (w) {
  'use strict';
  function pages(s, { gold, btn, esc, portrait, row, hell }) {
    const { Arts, Duels, Realms, RealmCast } = w;
    const r = s.realm,
      A = w.Apprentice,
      games = ['bj', 'bac', 'tx'];
    const say = (n, line) =>
      `<div class="r-guest lesson-voice">${portrait(n, hell)}<p>${esc(line)}</p></div>`;
    function lesson() {
      const t = r.lesson,
        n = t.n,
        d = A.scenes[n],
        p = A.progress(s, n),
        chance = (17 - t.dc + t.bonus) * 6.25;
      const mine =
        t.pick === undefined
          ? ''
          : `<p class="lesson-mine">我\u3000「${esc(d.choices[t.pick])}」</p>`;
      const next = (id, label) => gold('answer:' + id, label);
      const back = btn('answer:back', '先不问了');
      const round = (line) => say(n, line) + next('back', '回牌厅 · 明晚再来');
      let body;
      switch (t.step) {
        case 'intro':
          body = say(n, p.fails ? d.again : d.opening) + next('listen', '听下去') + back;
          break;
        case 'choice':
          body =
            say(n, '「' + d.question + '」') +
            '<small>开口要花 1 点体力。对方愿意听下去，你才有机会掷骰说服。今晚只能试一回。</small><div class="lesson-lines">' +
            d.choices.map((line, i) => btn('answer:' + i, line)).join('') +
            back +
            '</div>';
          break;
        case 'wrong':
          body =
            mine +
            round(d.wrong[t.pick]) +
            '<small>对方收起了牌。明晚再问，留意刚才那句话。</small>';
          break;
        case 'roll':
          body =
            mine +
            say(n, d.invite) +
            `<section class="lesson-roll"><h3>说服 · 目标 ${t.dc}</h3><p>掷一枚十六面骰，加上 ${t.bonus} 点。成功机会 ${chance}%。</p><small>命运 +${r.level.die}\u3000好感 +${Number(s.affinity[n] >= 10)}\u3000观察 +${Number(p.marks + Number(!!t.note) >= 2)}\u3000重试 +${Math.min(2, p.fails)}${t.note ? '\u3000出示手记 +1' : ''}（合计最多 +5）</small>${!t.note && p.marks >= 2 && t.bonus < 5 ? '<p>肯把破绽指给对方看吗？撕下这一页，研习时就少一笔手记。今晚的观察加值保留。</p>' + btn('answer:note', '交出一笔手记 · 说服 +1') : t.note ? '<p>我把那一页推到桌子对面。对方终于低头看了。</p>' : ''}<p class="lesson-mine">我\u3000「${esc(A.appeals[n])}」</p>${next('roll', '说服 · 掷十六面骰')}</section>`;
          break;
        case 'result': {
          const learned = w.Arts.list.find((a) => a.n === n && a.lv === 1),
            ok = t.result.success;
          body =
            '<div id="r-dice"></div><div id="r-answer" hidden>' +
            say(n, ok ? d.win : d.miss) +
            (ok
              ? `<h3>偷学到了「${learned.name}」</h3><p>${esc(w.Arts.description(learned, hell))}</p><small>${A.load(s, learned.game).items.some((x) => x.id === learned.id) ? '已带上。' : '随身的位置满了，去换一招。'}</small>` +
                next('kit', '看看这门手艺')
              : '<p>这回没学成。明晚可以再来，重试最多加两点。</p>') +
            next('back', '回牌厅') +
            '</div>';
          break;
        }
      }
      return { title: n + (t.step === 'result' ? ' · 目标 ' + t.dc : ' · 散场以后'), body };
    }
    function friend(n) {
      const p = A.progress(s, n);
      return (
        btn('rematch:' + n, '约一手') +
        (p.level
          ? gold('manual:' + n, '手艺 · ' + p.level + ' 级')
          : gold(
              'ask:' + n,
              p.day === s.day
                ? '明晚再问'
                : !p.marks
                  ? '先约一手'
                  : !s.energy
                    ? '体力不够'
                    : '问问刚才那一招',
              !p.ready,
            ))
      );
    }
    function contract(n, final = false) {
      const id = !final && A.active(s, n);
      return id
        ? '<p class="r-accent">5、10 枚桌 · ' +
            A.vows[id].name +
            '：' +
            A.vows[id].rule +
            '</p>' +
            btn('vows', '重看约定')
        : r.vow
          ? '<p>这手不履约，约定留给下一桌。</p>'
          : '';
    }
    function vows() {
      let body =
        '<p>每晚只能履约一次。签下后，下一手符合条件的 5 枚或 10 枚桌自动生效，整手不用千术也算。教学、初遇雾手和终局除外。</p><small>发牌前可以改签或撤回。没用掉的约定留到下一晚。契约升到三级，按半利分账时少付 1 枚。</small>';
      if (r.vowDay === s.day) body += '<h3>今晚已履约。明晚再来。</h3>';
      let count = 0;
      for (const [id, v] of Object.entries(A.vows)) {
        if (!r.seen.includes(v.n)) continue;
        count++;
        const signed = r.vow === id;
        body += row(
          v.name + (signed ? ' · 已签下' : ''),
          say(v.n, v.line) + '<p>' + v.rule + '</p>',
          !A.entry(s, v.n).level
            ? btn('friends', '先向' + v.n + '偷师')
            : r.vowDay === s.day
              ? ''
              : signed
                ? btn('reserve:', '收回约定')
                : gold('reserve:' + id, r.vow ? '改签这份' : '签下这份'),
        );
      }
      if (!count) body += '<p>还没有人找你签约。多和牌桌上的熟人聊聊。</p>';
      return { title: '命运契约', body: body + btn('growth', '回到成长') };
    }
    function remembered(n, p) {
      let body = '';
      for (const note of Duels.notes(n, p))
        body += row(
          Game.games[note.g] + ' · ' + note.name,
          '<p>我见过这招：' + note.effect + '。有确证时能直接叫穿。</p>',
        );
      return body;
    }
    function rematch(n) {
      const p = A.progress(s, n),
        locked = n === '雾手' && r.fog < 3;
      let body = say(
        n,
        p.marks ? Duels.styles[n].talent : RealmCast.opening(n, (r.visits[n] || 0) + 1, r.seed),
      );
      if (locked) body += '<p>他没留下约局的地方。下次见他，还得去左边那桌。</p>';
      else
        body += `<p>每手 1 点体力，最多亏 5 枚。${!p.marks ? '一手打完，可以回来问问这人的本事。' : '手记 ' + p.marks + '/4，留心这人的动作。'}</p><div class="r-actions">${Realms.tables(
          s,
        )
          .map((t, i) =>
            gold(
              'invite:' + n + ':' + i,
              t.kind === 'first' ? '左桌有人等你' : Game.games[t.game],
              t.kind === 'first' || !s.energy || s.chips < 5,
            ),
          )
          .join('')}</div>`;
      return {
        title: n + ' · 约一手',
        body: body + remembered(n, p) + (locked ? '' : contract(n)) + btn('friends', '回熟人录'),
      };
    }
    const pair = {
      birth: '折痕一头是指影，一头是白羽。我把两端叠在一起，正好遮住了生日。',
      last: '金喉说时间也有价。一刻钟把最后一粒沙倒进他掌心，问他敢不敢收。',
      snow: '雪花落进沙漏，停在了半空。听雪说：「趁它还没化，换过来。」',
      eclipse: '月食把印戒压在椅背上。空椅笑了：「这下谁也不能说这儿没人了。」',
    };
    function arts(g = 'bj') {
      const kit = A.load(s, g),
        seats = A.slots(s);
      let body = `<div class="r-actions">${games.map((k) => (k === g ? gold : btn)('arts:' + k, Game.games[k])).join('')}</div><h3>随身 ${kit.items.length}/${seats}\u3000高阶余 ${kit.high}\u3000禁术余 ${kit.forbidden}</h3><p>${kit.items.map((x) => Arts.get(x.id).name).join('、') || '这桌还没带手艺。'}</p><small>5 枚、10 枚桌能用。每手一招，和道具、熟人帮忙共用机会。高阶与禁术按晚计，失手也算。戏法一、三级各添一个位置。</small>`;
      for (const a of Arts.list.filter(
        (a) =>
          a.game === g &&
          r.seen.includes(a.n) &&
          (!a.secret || r.truth) &&
          (!a.partner || r.seen.includes(a.partner)),
      )) {
        const have = A.unlocked(s, a),
          on = kit.items.some((x) => x.id === a.id),
          p = A.entry(s, a.n),
          bucket = Arts.limit(a, hell);
        const tag =
          (bucket === 'high' ? '高阶 · ' : bucket ? '禁术 · ' : '') +
          (a.dc ? '施展目标 ' + a.dc : '无需掷骰');
        body += row(
          a.name + ' · ' + a.n + (a.partner ? ' ＋ ' + a.partner : ''),
          `${have && a.partner ? '<p>' + pair[a.id] + '</p>' : ''}<p>${esc(Arts.description(a, hell))}</p><small>${A.scenes[a.n].school} ${a.lv} 级 · ${tag}${a.partner ? ' · 还需学会' + a.partner + '的本事' : ''}</small>`,
          (have
            ? gold(
                'equip:' + a.id,
                on ? '取下' : kit.items.length >= seats ? '先取下一招' : '带上',
                !on && kit.items.length >= seats,
              )
            : '') +
            (p.level
              ? btn('manual:' + a.n, '研习 · ' + p.level + ' 级')
              : btn('friends', '去熟人录请教')),
        );
      }
      return {
        title: (hell ? '地狱' : '天堂') + ' · 随身千术',
        body: body + btn('growth', '回到成长'),
      };
    }
    function manual(n) {
      const p = A.entry(s, n),
        u = A.next(s, n),
        bond = s.affinity[n] || 0;
      let body =
        say(n, Duels.styles[n].talent) +
        `<p>手记 ${p.marks}/4\u3000好感 ${bond}\u3000手头 ${s.chips} 枚</p><small>同桌记一笔，叫穿真招或让对方演完真招并记下，改记两笔。二级标明观察位置，三级和五级各给本门千术的骰子加一点，合计最多 +5。四级起，和这人打 5、10 枚桌，盯住任一处都能看清动作。五级能看清双生牌、双生灵魂和梦中河牌的真牌面。</small>`;
      if (p.level >= 2)
        body += '<p>观察时选「' + Duels.sideHint(n) + '」。留意' + Duels.styles[n].spot + '。</p>';
      body += remembered(n, p);
      if (u.price) {
        body +=
          `<p>下一级要 ${u.need} 笔手记、${u.bond} 好感。花完至少留 5 枚。</p>` +
          gold(
            'raise:' + n,
            '升到 ' + (p.level + 1) + ' 级 · ' + u.price + ' 枚',
            p.marks < u.need || bond < u.bond || s.chips < u.price + 5,
          );
      }
      body += btn('rematch:' + n, '再约一手') + btn('friends', '回熟人录');
      for (const a of Arts.list.filter(
        (a) =>
          (a.n === n || a.partner === n) &&
          (!a.partner || r.seen.includes(a.partner)) &&
          (!a.secret || r.truth),
      ))
        body += row(
          a.name + ' · ' + Game.games[a.game],
          `<p>${esc(Arts.description(a, hell))}</p><small>${a.n} ${a.lv} 级${a.partner ? ' ＋ ' + a.partner + ' 1 级' : ''}</small>`,
          btn('arts:' + a.game, '查看随身手艺'),
        );
      return { title: n + ' · ' + A.scenes[n].school + ' ' + p.level + ' 级', body };
    }
    return { contract, vows, friend, lesson, arts, manual, rematch };
  }
  w.LessonPages = pages;
})(window);
