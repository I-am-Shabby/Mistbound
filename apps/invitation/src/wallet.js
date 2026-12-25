(function (window) {
  'use strict';
  const MAX_LEDGER = 12;
  const esc = (value) =>
    String(value ?? '').replace(
      /[&<>"']/g,
      (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch],
    );
  function ensure(s) {
    if (!s.wallet || typeof s.wallet !== 'object') s.wallet = {};
    const w = s.wallet;
    if (!Array.isArray(w.ledger)) w.ledger = [];
    if (!Number.isFinite(w.lastChips)) w.lastChips = Number(s.chips) || 0;
    if (!Number.isFinite(w.lastReserve)) w.lastReserve = Number(s.reserve) || 0;
    if (!Number.isFinite(w.serial)) w.serial = 0;
    return w;
  }
  function total(s) {
    return Math.max(0, Number(s.chips) || 0) + Math.max(0, Number(s.reserve) || 0);
  }
  function push(s, kind, amount, label) {
    const w = ensure(s);
    if (!amount) return;
    w.ledger.unshift({
      id: ++w.serial,
      day: s.day || 1,
      kind,
      amount,
      label: String(label || '余额变动'),
    });
    if (w.ledger.length > MAX_LEDGER) w.ledger.length = MAX_LEDGER;
  }
  function sync(s, label = '牌厅结算') {
    const w = ensure(s),
      chips = Number(s.chips) || 0,
      reserve = Number(s.reserve) || 0;
    const dc = chips - w.lastChips,
      dr = reserve - w.lastReserve;
    if (dc) push(s, 'chips', dc, label);
    if (dr) push(s, 'reserve', dr, dr > 0 ? '转入留存本金' : '取用留存本金');
    w.lastChips = chips;
    w.lastReserve = reserve;
    return summary(s);
  }
  function summary(s) {
    ensure(s);
    return {
      available: Number(s.chips) || 0,
      reserve: Number(s.reserve) || 0,
      total: total(s),
      minimum: 5,
      canPlay: (Number(s.chips) || 0) >= 5,
      canRecover: !!s.econ?.recovery && s.econ?.recoveryUsedDay !== s.day && total(s) < 5,
      recoveryUsedToday: s.econ?.recoveryUsedDay === s.day,
    };
  }
  function action(s, id) {
    ensure(s);
    if (s.match) return '牌局进行中，钱匣已锁上；可以查看余额，不能存取或办理回本。';
    const [kind, raw] = String(id || '').split(':'),
      n = Number(raw);
    if (kind === 'deposit' && Number.isInteger(n) && n > 0 && s.chips >= n) {
      s.chips -= n;
      s.reserve += n;
      sync(s, '存入钱匣');
      return `已把 ${n} 枚转入留存本金。`;
    }
    if (kind === 'withdraw' && Number.isInteger(n) && n > 0 && s.reserve >= n) {
      s.reserve -= n;
      s.chips += n;
      sync(s, '从钱匣取出');
      return `已取出 ${n} 枚可用筹码。`;
    }
    if (kind === 'refill' && s.chips < 5 && total(s) >= 5) {
      const need = 5 - s.chips;
      if (s.reserve < need) return '留存本金不足。';
      s.reserve -= need;
      s.chips += need;
      sync(s, '凑足最低门票');
      return '已凑足 5 枚最低门票。';
    }
    return '当前不能办理这项钱匣操作。';
  }
  function render(s) {
    const q = summary(s),
      w = ensure(s),
      locked = !!s.match;
    const amounts = [1, 5, 20].filter((n) => n <= q.available),
      takes = [1, 5, 20].filter((n) => n <= q.reserve);
    const button = (id, label, disabled = false) =>
      `<button data-wallet="${id}"${disabled ? ' disabled' : ''}>${label}</button>`;
    const rows = w.ledger.length
      ? w.ledger
          .map(
            (x) =>
              `<li><span>第 ${x.day} 日 · ${esc(x.label)}</span><b class="${x.amount > 0 ? 'income' : 'expense'}">${x.amount > 0 ? '+' : ''}${x.amount}</b></li>`,
          )
          .join('')
      : '<li class="empty">还没有收支记录。</li>';
    const recovery = q.canRecover
      ? '<div class="wallet-recovery"><b>最低门票已见底</b><span>去“委托”完成一次免费回本练习，可拿 5 枚；同一营业日最多一次。</span></div>'
      : q.recoveryUsedToday && q.total < 5
        ? '<div class="wallet-recovery used"><b>今日回本已用</b><span>下一营业日若仍低于 5 枚，会重新开放。</span></div>'
        : '';
    return `<section class="chipcase${locked ? ' locked' : ''}"><div class="case-lid"><div><small>PORT · CASH CASE</small><h3>牌厅筹码盒</h3></div><span class="case-total">总资产 ${q.total}</span></div><div class="case-trays"><div class="chip-stack available"><small>可下注</small><strong>${q.available}</strong><span>枚</span></div><div class="case-divider"></div><div class="chip-stack reserve"><small>留存本金</small><strong>${q.reserve}</strong><span>枚</span></div></div><div class="case-rule"><span>最低门票 5</span><span>${locked ? '牌局中 · 钱匣锁定' : '大厅可存取'}</span></div>${recovery}<div class="case-actions">${q.available < 5 && q.total >= 5 ? button('refill', '凑足 5 枚', locked) : ''}${amounts.map((n) => button('deposit:' + n, '存 ' + n, locked)).join('')}${takes.map((n) => button('withdraw:' + n, '取 ' + n, locked)).join('')}</div><div class="case-ledger"><h4>近期收支</h4><ul>${rows}</ul></div></section>`;
  }
  window.Wallet = { ensure, sync, summary, action, render };
})(window);
