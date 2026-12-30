// 书签只复制稳定快照，不与自动续局、事务回滚共用键。
(function (w) {
  const key = 'invitation.bookmark.1.';
  const ids = Object.freeze(['1', '2', '3', 'previous']);
  const games = ['bj', 'bac', 'tx'];
  const variants = ['normal', 'advanced', 'open', 'hidden'];
  const object = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
  const integer = (v, min = 0, max = Number.MAX_SAFE_INTEGER) =>
    Number.isSafeInteger(v) && v >= min && v <= max;
  const bool = (v) => typeof v === 'boolean';
  const text = (v) => typeof v === 'string';
  const strings = (v) => Array.isArray(v) && v.every(text);
  const card = (c) => text(c) && /^(?:[2-9]|10|[JQKA])[♠♥♦♣]$/.test(c);
  const side = (i) => i === 0 || i === 1;
  const levels = (map, keys) => object(map) && keys.every((k) => integer(map[k], 0, 3));

  // 确认框只保存动作描述；读档后必须能按原阶段确认或取消，不能把未知动作当成加点。
  function validPending(h, actions) {
    const p = h.pending;
    if (p === null) return true;
    if (!object(p) || h.done) return false;
    const offered = (id) => actions.some((a) => a.id === id);
    switch (p.kind) {
      case 'call':
        return (
          !!h.trace &&
          p.proof === h.trace.proof &&
          (p.target === 'point' || side(p.target)) &&
          offered('accuse' + p.target)
        );
      case 'point':
        return p.name === '一点余地' && offered('conceal');
      case 'talk':
        return (
          offered('talk') &&
          integer(p.size, 1, (h.cap ?? h.stake) - h.theirs) &&
          offered('bet' + p.size)
        );
      case 'counter': {
        const e = p.effect;
        if (
          !object(e) ||
          !bool(e.active) ||
          h.variant !== 'hidden' ||
          h.stake > 10 ||
          h.final ||
          !h.deceptionUsed ||
          !h.npcCalled ||
          h.npcCall
        )
          return false;
        // 旧版反制先保存已生效的值，裁决时会把 before 写回对应字段。
        if (
          e.before !== undefined &&
          !(e.kind === 'bjPoint'
            ? side(e.before)
            : e.kind === 'bacPeek'
              ? bool(e.before)
              : e.kind === 'txTell' && Number.isFinite(e.before))
        )
          return false;
        if (e.kind === 'bjPoint') return h.phase === 'point' && e.resume === 'dealer';
        if (e.resume !== undefined) return false;
        if (e.kind === 'bjPeek') return h.phase === 'play';
        if (e.kind === 'bacPeek') return h.phase === 'pick' && side(e.side);
        return e.kind === 'txTell' && h.phase === 'bet';
      }
      default:
        return false;
    }
  }
  function validPhase(h) {
    const t = h.trace;
    if (
      t !== undefined &&
      (h.variant !== 'hidden' ||
        !object(t) ||
        ![t.active, t.proof, t.cancelled].every(bool) ||
        !(h.game === 'bj' ? t.target === 'point' : h.game === 'bac' && side(t.target)))
    )
      return false;
    if (h.game !== 'tx' && (h.board.length || h.cap !== undefined)) return false;
    if (h.game === 'bj') {
      const split = h.art?.used === 'split';
      const moved =
        h.hell && ['twin', 'birth', 'seat', 'price', 'later', 'last'].includes(h.art?.used);
      if (
        !bool(h.stood) ||
        !integer(h.plus, -(split ? 9 : 0) - Number(!!h.duel), 1) ||
        !integer(h.dealerPlus, h.duel ? -2 : 0, split && h.hell ? 10 : 1)
      )
        return false;
      if (h.duel?.wait) return h.stood && ['play', 'keep'].includes(h.phase);
      if (h.done) return true;
      if (h.phase === 'play' || h.phase === 'keep')
        return (
          !h.stood &&
          (h.top.length === 2 || (moved && h.top.length === 3)) &&
          (h.phase !== 'keep' ||
            h.bottom.length === 3 ||
            (h.art?.items.length && h.bottom.length > 3))
        );
      return h.stood && (h.phase === 'point' || (h.phase === 'challenge' && !!t));
    }
    if (h.game === 'bac') {
      if (
        !Array.isArray(h.shown) ||
        h.shown.length !== 2 ||
        !h.shown.every(bool) ||
        !integer(h.window, -1, 1) ||
        !side(h.prediction) ||
        (h.tip !== undefined && !side(h.tip))
      )
        return false;
      if (h.done) return side(h.pick) && h.top.length <= 3 && h.bottom.length <= 3;
      if (h.phase === 'weigh')
        return !!h.art?.items.length && side(h.pick) && h.top.length <= 3 && h.bottom.length <= 3;
      if (h.top.length !== 2 || h.bottom.length !== 2) return false;
      if (h.duel?.wait) return h.phase === 'pick' && side(h.pick);
      if (h.phase === 'intervene')
        return !!(h.hell || h.duel || h.art?.items.length) && side(h.pick);
      return (
        h.pick === undefined &&
        (h.phase === 'pick' || (h.phase === 'peek' && h.variant === 'advanced'))
      );
    }
    // 早期德州没有 cap；小底池援助可以把 5/10 枚的投入上限降至 4/7。
    const cap = h.cap === undefined ? h.stake : h.cap;
    if (cap !== h.stake && !(h.stake === 5 && cap === 4) && !(h.stake === 10 && cap === 7))
      return false;
    if (
      h.top.length !== 2 ||
      h.bottom.length !== 2 ||
      !integer(h.street, 0, 3) ||
      h.board.length !== [0, 3, 4, 5][h.street] ||
      !integer(h.mine, 1, cap) ||
      !integer(h.theirs, h.mine, cap) ||
      !integer(h.minRaise, 1, cap) ||
      !integer(h.myShow, -1, 1) ||
      !integer(h.theirShow, -1, 1) ||
      !bool(h.showdown)
    )
      return false;
    if (h.done) {
      if (h.mine !== h.theirs || (h.showdown && (h.street !== 3 || h.txRefund !== undefined)))
        return false;
      const { refund, penalty, potReturn } = w.Game.settlementBreakdown({ paid: true }, h, h);
      if (!integer(refund, 0, cap - h.mine) || !integer(penalty, 0, h.exposure || 0)) return false;
      const beforeFee = h.delta + penalty;
      const base = beforeFee - (h.txAdjustment ?? 0);
      // 重算公开结算中的千术分利/退回；用独立日志，不改动正在检查的快照。
      if (
        (h.art || h.duel) &&
        w.Arts.adjust({ art: h.art, duel: h.duel, hell: h.hell, log: [] }, base) !== beforeFee
      )
        return false;
      return (
        penalty === Math.min(h.exposure || 0, cap + beforeFee) &&
        (h.showdown ? [0, h.mine, -h.mine].includes(base) : base === (refund ? h.mine : -h.mine)) &&
        potReturn === h.mine + base
      );
    }
    if (h.showdown) return false;
    if (h.phase === 'show') return h.street === 1 && h.mine === h.theirs;
    return h.phase === 'bet' && h.mine < cap;
  }
  function validHand(m) {
    const h = m.hand;
    if (
      !object(h) ||
      !games.includes(h.game) ||
      h.npc !== m.npc ||
      !variants.includes(h.variant) ||
      ![5, 10, 20].includes(h.stake) ||
      !integer(h.rng, 0, 0xffffffff) ||
      !integer(h.level, 0, 4) ||
      !object(h.skills) ||
      !Object.values(h.skills).every((v) => integer(v, 0, 3)) ||
      ![h.tools, h.log, h.review].every(strings) ||
      ![h.used, h.aid, h.result, h.npcMove].every(text) ||
      (h.policy !== undefined &&
        (!object(h.policy) || !Object.values(h.policy).every(Number.isFinite))) ||
      ![
        h.deceptionUsed,
        h.readUsed,
        h.bacIntelUsed,
        h.npcBluff,
        h.talked,
        h.concealed,
        h.transferred,
      ].every((v) => v === undefined || bool(v)) ||
      (h.exposure !== undefined && !integer(h.exposure, 0, h.stake)) ||
      ((h.txRefund !== undefined || h.txPenalty !== undefined) && (h.game !== 'tx' || !h.done)) ||
      (h.txAdjustment !== undefined &&
        ((!h.art && !h.duel) ||
          h.game !== 'tx' ||
          !h.done ||
          !integer(h.txAdjustment, -h.stake, h.stake))) ||
      (h.txRefund !== undefined && !integer(h.txRefund)) ||
      (h.txPenalty !== undefined && !integer(h.txPenalty)) ||
      (h.playerPressure !== undefined && !Number.isFinite(h.playerPressure)) ||
      ![
        h.done,
        h.final,
        h.charge,
        h.call,
        h.npcCall,
        h.npcReady,
        h.npcUsed,
        h.called,
        h.npcCalled,
      ].every(bool) ||
      (h.hell !== undefined && !bool(h.hell)) ||
      h.done !== (h.phase === 'done') ||
      h.done !== !!m.settled ||
      (h.done ? !h.result : h.delta !== 0) ||
      !integer(h.delta, -h.stake, h.stake)
    )
      return false;
    if (
      h.duel !== undefined &&
      (!object(h.duel) ||
        !w.Duels ||
        h.variant !== 'hidden' ||
        !Object.hasOwn(w.Duels.styles, h.npc) ||
        h.duel.index !== Object.keys(w.Duels.styles).indexOf(h.npc) ||
        (h.duel.wait && (h.done || h.duel.resolved || !side(h.duel.move) || !bool(h.duel.real))))
    )
      return false;
    const zones = [h.deck, h.top, h.bottom, h.board, h.discard];
    if (h.art !== undefined) {
      const a = h.art;
      if (
        !object(a) ||
        h.variant !== 'hidden' ||
        h.stake === 20 ||
        !Array.isArray(a.items) ||
        a.items.length > 3 ||
        !a.items.every((t) => w.Arts.get(t.id)?.game === h.game && integer(t.lv, 1, 5)) ||
        (a.used && !a.items.some((t) => t.id === a.used)) ||
        (a.choice && (a.choice !== a.used || h.done || h.duel?.wait)) ||
        (a.shadow && (h.game !== 'tx' || !side(a.shadow.i) || !card(a.shadow.face)))
      )
        return false;
      if (a.reserve !== undefined) {
        if (h.game !== 'bj' || a.used !== 'seat' || !card(a.reserve)) return false;
        zones.push([a.reserve]);
      }
    }
    if (
      !zones.every(Array.isArray) ||
      h.top.length < 2 ||
      h.bottom.length < 2 ||
      !h.deck.length ||
      zones.reduce((n, a) => n + a.length, 0) !== 52
    )
      return false;
    const cards = zones.flat();
    if (new Set(cards).size !== 52 || !cards.every(card) || !validPhase(h)) return false;
    // view 不发牌、不推进 RNG。阶段白名单不可用 view 代替：引擎对未知阶段有默认菜单。
    const v = w.Cards.view(h);
    const actions = h.pending ? w.Cards.view({ ...h, pending: null }).actions : v.actions;
    if (!validPending(h, actions) || (!h.done && !v.actions.length)) return false;
    if (h.duel?.wait) return actions.some((a) => a.id === 'pass');
    if (h.art?.choice) return actions.some((a) => a.id.startsWith('take'));
    if (h.phase === 'keep')
      return actions.some(
        (a) =>
          a.id === 'redraw' ||
          a.id.startsWith('art_') ||
          (a.id === 'keep' && w.Arts?.can(h, 'split')),
      );
    if (h.phase === 'point')
      return h.pending?.kind === 'counter' || actions.some((a) => a.id !== 'pass');
    if (h.phase === 'challenge') return actions.some((a) => a.id === 'accusepoint');
    if (h.phase === 'intervene')
      return actions.some(
        (a) => a.id.startsWith('stop') || ((h.duel || h.art?.items.length) && a.id === 'deal'),
      );
    if (h.phase === 'show') return actions.some((a) => a.id !== 'skip');
    return true;
  }
  function validMatch(s) {
    const m = s.match;
    if (m === null) return true;
    if (
      !object(m) ||
      !text(m.npc) ||
      !m.npc.trim() ||
      /[<>]/.test(m.npc) ||
      !bool(m.paid) ||
      !Array.isArray(m.games) ||
      !m.games.length ||
      !m.games.every((g) => games.includes(g)) ||
      !Array.isArray(m.results) ||
      !m.results.every(Number.isSafeInteger)
    )
      return false;
    if (s.realm) return validHand(m);
    if (m.hand?.art !== undefined || m.hand?.duel !== undefined) return false;
    const counts = {
      standard: 1,
      trial: 1,
      first: 1,
      fan: 1,
      practice: 2,
      visit: 2,
      character: 2,
      special: 2,
      rematch: 2,
      bond: 2,
      final: 3,
      replay: 3,
    };
    const n = m.results.length;
    if (
      !Object.hasOwn(counts, m.kind) ||
      m.count !== counts[m.kind] ||
      m.games.length !== m.count ||
      m.game !== m.games[0] ||
      !variants.includes(m.variant) ||
      (m.stake !== undefined && ![5, 10, 20].includes(m.stake)) ||
      !Array.isArray(m.receipts) ||
      m.receipts.length !== n ||
      n > m.count
    )
      return false;
    if (m.hand === null) {
      if (m.settled !== false && !(m.kind === 'fan' && m.settled === undefined)) return false;
      if (m.kind === 'fan') return !n && !!w.Story.fanCheckpoint(s, m);
      if (w.Story.checkpoint(s, m)) return !!s.history[0];
      return w.Game.isFinal(m) && n === 2 && !m.showPoint;
    }
    const i = n - Number(m.settled);
    return (
      bool(m.settled) &&
      integer(i, 0, m.count - 1) &&
      validHand(m) &&
      m.hand.game === m.games[i] &&
      !m.hand.hell &&
      m.hand.stake === (m.stake ?? 5) &&
      m.hand.final === w.Game.isFinal(m) &&
      (!m.settled || m.results[i] === m.hand.delta)
    );
  }
  function validProgress(s) {
    const wallet = s.wallet;
    if (
      wallet !== undefined &&
      (!object(wallet) ||
        ![wallet.serial, wallet.lastChips, wallet.lastReserve].every((n) => integer(n)) ||
        !Array.isArray(wallet.ledger) ||
        !wallet.ledger.every(
          (x) =>
            object(x) &&
            integer(x.day, 1, s.day) &&
            integer(x.id, 1, wallet.serial) &&
            ['chips', 'reserve'].includes(x.kind) &&
            Number.isSafeInteger(x.amount) &&
            text(x.label),
        ))
    )
      return false;
    if (
      !bool(s.story.ended) ||
      !strings(s.story.demo) ||
      (s.story.node === 'score' && !object(s.story.score))
    )
      return false;
    if (s.saveRevision !== undefined && !integer(s.saveRevision)) return false;
    return w.Game.names.every((n) => {
      const p = s.bonds.people[n];
      return (
        object(p) &&
        object(p.bookings) &&
        integer(p.step, 0, 2) &&
        Array.isArray(p.drills) &&
        p.drills.length === 4 &&
        p.drills.every(bool)
      );
    });
  }
  function valid(s) {
    try {
      if (
        !object(s) ||
        !integer(s.day, 1) ||
        !['港湾', '天幕'].includes(s.hall) ||
        ![s.chips, s.reserve, s.energy, s.regular, s.port, s.today, s.helpWait].every((n) =>
          integer(n),
        ) ||
        s.energy > 10 ||
        !object(s.story) ||
        !text(s.story.node) ||
        !s.story.node.trim() ||
        !bool(s.story.unlocked) ||
        (s.hall === '天幕' && !s.story.unlocked) ||
        !object(s.econ) ||
        !levels(s.econ.moves, games) ||
        !levels(s.econ.cooldown, games) ||
        !object(s.bonds) ||
        !object(s.bonds.people) ||
        !levels(s.skills, ['稳手', '交涉', '识局']) ||
        !object(s.affinity) ||
        !Object.values(s.affinity).every((v) => integer(v, 0, 100)) ||
        ![
          s.story.items,
          s.met,
          s.specials,
          s.visits,
          s.econ.items,
          s.econ.seen,
          s.econ.tried,
          s.econ.choices,
        ].every(strings) ||
        !Array.isArray(s.history) ||
        !s.history.every((x) => object(x) && strings(x.log))
      )
        return false;
      if (s.prologuePending !== undefined && !bool(s.prologuePending)) return false;
      if (
        s.prologuePending &&
        (s.realm ||
          s.match ||
          s.day !== 1 ||
          s.story.node !== 'first' ||
          s.story.unlocked ||
          s.regular ||
          s.history.length)
      )
        return false;
      if (!validProgress(s) || !validMatch(s)) return false;
      if ('realm' in s) return !!w.Realms?.valid(s);
      return Object.hasOwn(w.Game.guests, s.visitor);
    } catch {
      return false;
    }
  }
  function decode(raw) {
    try {
      if (typeof raw !== 'string') return null;
      const slot = JSON.parse(raw);
      if (slot?.version !== 1 || !integer(slot.at, 0, 8640000000000000) || !valid(slot.state))
        return null;
      if (slot.state.realm) w.Realms.normalize(slot.state);
      return slot;
    } catch {
      return null;
    }
  }
  function read(id) {
    try {
      return ids.includes(id) ? decode(localStorage.getItem(key + id)) : null;
    } catch {
      return null;
    }
  }
  function occupied(id) {
    try {
      return ids.includes(id) && localStorage.getItem(key + id) !== null;
    } catch {
      // 无法读取不等于空槽，不能据此跳过覆盖确认。
      return true;
    }
  }
  // 菜单展示和最终确认共用同一份原文；即使两次保存时间相同也能识别变化。
  function snapshot(id) {
    try {
      if (ids.includes(id)) return localStorage.getItem(key + id);
    } catch {
      // undefined 表示无法读取，不能当成空槽 null。
    }
  }
  const viewed = new Map();
  function capture(id) {
    const raw = snapshot(id);
    viewed.set(id, raw);
    return { slot: decode(raw), occupied: raw !== null };
  }
  const changed = () => [...viewed].some(([id, raw]) => snapshot(id) !== raw);
  const updateNotice = '另一页刚更新了书签。请看过新进度后再选择。';
  function expected(id) {
    const raw = viewed.get(id);
    if (raw === undefined || raw !== snapshot(id))
      throw Object.assign(new Error(updateNotice), { slotChanged: true });
    return raw;
  }
  function write(id, state, original = snapshot(id)) {
    if (!ids.includes(id) || !valid(state)) return false;
    try {
      const raw = JSON.stringify({ version: 1, at: Date.now(), state });
      if (!decode(raw)) return false;
      if (original === undefined) return false;
      if (snapshot(id) !== original)
        throw Object.assign(new Error(updateNotice), { slotChanged: true });
      localStorage.setItem(key + id, raw);
      if (snapshot(id) !== raw) throw Object.assign(new Error(updateNotice), { slotChanged: true });
      return true;
    } catch (error) {
      if (error.slotChanged) throw error;
      return false;
    }
  }
  const where = (s) =>
    `第 ${s.day} 天 · ${s.realm ? (s.hall === '天幕' ? '地狱赌场' : '天堂赌场') : s.hall + '牌厅'} · ${s.chips} 枚${s.match ? ' · 与' + s.match.npc + '同桌' : ''}`;
  function list(save, btn) {
    return (
      `<p>${save ? '把现在这一刻夹进手记。自动续局仍会继续更新。' : '按时间选择一处接着玩。读档前，当前进度会留在「上一次离席」。'}</p>` +
      ids
        .filter((id) => !save || id !== 'previous')
        .map((id) => {
          const { slot, occupied: taken } = capture(id);
          return `<div class="bookmark"><div><h3>${id === 'previous' ? '上一次离席' : '书签 0' + id}</h3>${slot ? `<b>${where(slot.state)}</b><br><small>${new Date(slot.at).toLocaleString('zh-CN')}</small>` : taken ? '书签受损，无法读取' : '还没有写下这一页'}</div>${btn((save ? 'write:' : 'load:') + id, save ? (taken ? '覆盖' : '保存') : '读取', '', !save && !slot)}</div>`;
        })
        .join('')
    );
  }
  w.Bookmarks = {
    key,
    ids,
    valid,
    decode,
    occupied,
    read,
    write,
    list,
    where,
    snapshot,
    capture,
    changed,
    expected,
    updateNotice,
  };
})(window);
