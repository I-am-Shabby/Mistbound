// 书签只复制稳定快照，不与自动续局、事务回滚共用键。
(function (w) {
  const key = 'invitation.bookmark.1.';
  const ids = ['1', '2', '3', 'previous'];
  function valid(s) {
    if (!s || !Number.isSafeInteger(s.day) || s.day < 1 || !['港湾', '天幕'].includes(s.hall))
      return false;
    if (
      ![s.chips, s.reserve, s.energy, s.regular, s.port, s.today].every(
        (n) => Number.isSafeInteger(n) && n >= 0,
      )
    )
      return false;
    if (
      !s.story?.node ||
      typeof s.story.node !== 'string' ||
      (s.hall === '天幕' && !s.story.unlocked) ||
      !s.econ?.moves ||
      !s.bonds
    )
      return false;
    if (![s.story.items, s.met, s.history, s.specials, s.visits, s.econ.items].every(Array.isArray))
      return false;
    const m = s.match;
    if (m === null) return true;
    if (
      !m?.npc ||
      typeof m.npc !== 'string' ||
      !Array.isArray(m.results) ||
      !Array.isArray(m.games) ||
      !m.games.length ||
      !m.games.every((g) => ['bj', 'bac', 'tx'].includes(g))
    )
      return false;
    const h = m.hand;
    if (h === null) return ['final', 'fan', 'replay'].includes(m.kind);
    return (
      ['bj', 'bac', 'tx'].includes(h?.game) && [h.deck, h.log, h.top, h.bottom].every(Array.isArray)
    );
  }
  function read(id) {
    try {
      if (!ids.includes(id)) return null;
      const slot = JSON.parse(localStorage.getItem(key + id));
      if (slot?.version === 1 && Number.isFinite(slot.at) && valid(slot.state)) return slot;
    } catch {
      /* 存储被禁用或此书签受损 */
    }
    return null;
  }
  function write(id, state) {
    if (!ids.includes(id) || !valid(state)) return false;
    try {
      localStorage.setItem(key + id, JSON.stringify({ version: 1, at: Date.now(), state }));
      return true;
    } catch {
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
          const slot = read(id);
          return `<div class="bookmark"><div><h3>${id === 'previous' ? '上一次离席' : '书签 0' + id}</h3>${slot ? `<b>${where(slot.state)}</b><br><small>${new Date(slot.at).toLocaleString('zh-CN')}</small>` : '还没有写下这一页'}</div>${btn((save ? 'write:' : 'load:') + id, save ? (slot ? '覆盖' : '保存') : '读取', '', !save && !slot)}</div>`;
        })
        .join('')
    );
  }
  w.Bookmarks = { read, write, list, where };
})(window);
