'use strict';

const byId = id => document.getElementById(id);
const ui = Object.fromEntries(
  ['hand-number', 'street-track', 'seats', 'pot-label', 'pot', 'board', 'board-note',
    'turn-light', 'turn-status', 'action-hint', 'fold', 'call', 'raise', 'next',
    'sizing', 'size-label', 'amount', 'commit', 'slider', 'presets', 'bankroll',
    'net', 'win-count', 'history-hand', 'history', 'rules', 'rule-scroll', 'reset']
    .map(id => [id, byId(id)]),
);
const positions = ['hero', 'west', 'north', 'east'];
const avatars = ['♠', '♣', '♦', '♥'];
const number = new Intl.NumberFormat('zh-CN');
const format = value => number.format(value);
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
let table;
let wins;
let balance;
let timer;
let lastBoard;
let sizingOpen = false;

function element(tag, className = '', text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function cardElement(card, { back = false, best = false, fresh = false } = {}) {
  const node = element('span', 'card');
  node.setAttribute('role', 'img');
  if (back || !card) {
    node.classList.add(back ? 'back' : 'empty');
    node.setAttribute('aria-label', back ? '背面朝上的底牌' : '未发出的公共牌');
    return node;
  }
  const rank = Poker.rankText(card.rank);
  const suitNames = { '♠': '黑桃', '♥': '红桃', '♣': '梅花', '♦': '方片' };
  node.setAttribute('aria-label', suitNames[card.suit] + rank + (best ? '，获胜组合用牌' : ''));
  if (card.red) node.classList.add('red');
  if (best) node.classList.add('best');
  if (fresh) node.classList.add('fresh');
  node.append(element('span', 'rank', rank), element('span', 'pip', card.suit), element('span', 'corner', card.suit));
  return node;
}

function renderBoard(winningCards, winners) {
  ui['hand-number'].textContent = '第 ' + String(table.handNumber).padStart(2, '0') + ' 手';
  ui['street-track'].replaceChildren(...Poker.streets.map((label, index) => {
    const step = element('span', 'street-step', label);
    if (index < table.street) step.classList.add('past');
    if (index === table.street) {
      step.classList.add('current');
      step.setAttribute('aria-current', 'step');
    }
    return step;
  }));
  ui['pot-label'].textContent = table.result ? '本手结算' : '底池';
  ui.pot.textContent = format(table.result?.total ?? table.pot);
  ui.board.replaceChildren(...Array.from({ length: 5 }, (_, index) => {
    const card = table.board[index];
    return cardElement(card, { best: winningCards.has(card?.id), fresh: !!card && !lastBoard.has(card.id) });
  }));
  lastBoard = new Set(table.board.map(card => card.id));

  const me = table.players[0];
  if (table.result?.uncontested !== undefined) {
    ui['board-note'].textContent = table.players[table.result.uncontested].name + '赢得底池，其余玩家已弃牌';
  } else if (table.result) {
    const main = table.result.pots[0];
    const names = main.payouts.map(payout => table.players[payout.id].name).join('、');
    const action = main.payouts.length > 1 ? '平分' : '赢得';
    ui['board-note'].textContent = names + action + (table.result.pots.length > 1 ? '主池' : '底池')
      + ' · ' + table.result.hands[main.payouts[0].id].name;
  } else if (table.revealed) {
    ui['board-note'].textContent = '全下摊牌，发完公共牌';
  } else if (table.board.length && !me.folded) {
    const hand = Poker.bestHand([...me.cards, ...table.board]);
    ui['board-note'].textContent = '你的当前牌型 · ' + hand.name;
  } else {
    ui['board-note'].textContent = table.board.length ? '公共牌' : '翻牌后公开三张公共牌';
  }
  ui.seats.replaceChildren(...table.players.map(player => renderSeat(player, winningCards, winners)));
}

function renderSeat(player, winningCards, winners) {
  const id = player.id;
  const seat = element('div', 'seat seat-' + positions[id]);
  if (table.actor === id) seat.classList.add('active');
  if (winners.has(id)) seat.classList.add('winner');
  if (player.folded || !player.cards.length) seat.classList.add('dim');

  const hand = element('div', 'hand');
  if (!player.folded || id === 0) {
    const visible = id === 0 || table.revealed;
    hand.append(...player.cards.map(card => cardElement(card, { back: !visible, best: winningCards.has(card.id) })));
  }

  const plate = element('div', 'plate');
  const avatar = element('span', 'avatar', avatars[id]);
  avatar.setAttribute('aria-hidden', 'true');
  const identity = element('div');
  identity.append(element('strong', 'seat-name', player.name), element('span', 'seat-stack', format(player.stack)));
  const markers = element('div', 'seat-markers');
  for (const [matches, label, description] of [
    [id === table.button, 'D', '庄家'],
    [id === table.sbSeat, 'SB', '小盲'],
    [id === table.bbSeat, 'BB', '大盲'],
  ]) {
    if (!matches) continue;
    const mark = element('span', label === 'D' ? 'dealer' : '', label);
    mark.title = description;
    mark.setAttribute('aria-label', description);
    markers.append(mark);
  }
  plate.append(avatar, identity, markers);

  const handName = table.result?.hands[id]?.name;
  let status = player.last;
  if (!player.cards.length) status = '出局';
  else if (winners.has(id)) status = (handName ? handName + ' · ' : '') + '+' + format(winners.get(id));
  else if (handName) status = handName;
  else if (table.actor === id) status = id === 0 ? '轮到你' : '思考中';
  else if (!table.result && !player.folded && player.stack === 0) status = '全下';
  const action = element('span', 'seat-action', status || '　');
  if (!status) action.style.visibility = 'hidden';
  seat.append(hand, plate, action);
  return seat;
}

function renderHistory() {
  const history = ui.history;
  const count = history.children.length;
  const stick = history.scrollHeight - history.scrollTop - history.clientHeight < 20;
  for (const entry of table.history.slice(count)) {
    const item = element('li', entry.type);
    item.append(element('b', '', entry.label), element('span', '', entry.text));
    history.append(item);
  }
  if (stick) history.scrollTop = history.scrollHeight;
  ui['history-hand'].textContent = '第 ' + table.handNumber + ' 手';
}

function renderActions() {
  const finished = table.phase === 'finished';
  const legal = table.legal(0);
  const me = table.players[0];
  ui.next.hidden = !finished;
  ui.next.firstChild.nodeValue = table.matchOver && finished ? '再开一桌 ' : '下一手 ';
  for (const action of [ui.fold, ui.call, ui.raise]) action.hidden = finished;
  ui.fold.disabled = !legal;
  ui.call.disabled = !legal;
  ui.raise.disabled = !legal?.canShove;
  ui['turn-light'].classList.toggle('on', !!legal);
  if (!legal?.canRaise) sizingOpen = false;
  ui.sizing.hidden = !sizingOpen;
  ui.raise.setAttribute('aria-expanded', String(sizingOpen));
  ui.raise.setAttribute('aria-controls', 'sizing');

  let status;
  let hint;
  if (finished) {
    status = table.matchOver ? (me.stack === 0 ? '本场结束 · 你的筹码已用完' : '本场结束 · 你赢下全桌') : '本手结束';
    if (table.result.pots.length > 1) {
      hint = '主池 ' + format(table.result.pots[0].amount) + ' · '
        + table.result.pots.slice(1).map((pot, index) => '边池 ' + (index + 1) + '：' + format(pot.amount)).join(' · ');
    } else {
      hint = table.result.uncontested !== undefined ? '其余玩家弃牌，结算完成' : '已按最强五张牌结算';
    }
  } else if (legal) {
    status = '轮到你行动';
    hint = legal.canCheck ? '可以过牌' : '还需 ' + format(legal.toCall) + ' 筹码跟注';
    if (legal.canRaise) hint += ' · 最少' + (legal.isOpening ? '下注 ' : '加注至 ') + format(legal.min);
    else if (legal.canShove) hint += ' · 可短码全下';
  } else if (table.actor !== null) {
    status = table.players[table.actor].name + '正在行动';
    hint = me.folded ? '你已弃牌，可以继续观看本手' : '等待对手决定';
  } else {
    status = table.revealed ? '正在发完公共牌' : '即将发出' + Poker.streets[table.street + 1];
    hint = table.revealed ? '已无后续下注' : '本轮下注完成';
  }
  ui['turn-status'].textContent = status;
  ui['action-hint'].textContent = hint;
  ui.call.textContent = legal?.canCheck ? '过牌'
    : legal?.call ? (legal.call === me.stack ? '全下跟注 ' : '跟注 ') + format(legal.call) : '跟注';
  ui.raise.firstChild.nodeValue = legal?.canShove && !legal.canRaise
    ? '全下 ' + format(me.stack) + ' ' : (legal?.isOpening ? '下注 ' : '加注 ');
  ui.raise.lastElementChild.hidden = !!legal?.canShove && !legal.canRaise;
}

function render() {
  const winners = new Map();
  for (const pot of table.result?.pots ?? []) {
    for (const { id, amount } of pot.payouts) winners.set(id, (winners.get(id) ?? 0) + amount);
  }
  const highlight = table.result?.pots[0].payouts[0].id;
  const winningCards = new Set(table.result?.hands[highlight]?.cards.map(card => card.id) ?? []);
  renderBoard(winningCards, winners);
  renderActions();
  renderHistory();

  ui.bankroll.textContent = format(table.players[0].stack);
  const delta = balance - 1000;
  ui.net.textContent = (delta > 0 ? '+' : '') + format(delta);
  ui.net.classList.toggle('positive', delta > 0);
  ui.net.classList.toggle('negative', delta < 0);
  ui['win-count'].textContent = wins;
}

function paused() {
  return ui.rules.open || ui.reset.open;
}

function schedule() {
  clearTimeout(timer);
  if (paused() || table.actor === 0 || table.phase === 'finished') return;
  const delay = table.phase === 'deal' ? (table.revealed ? 710 : 470) : 630;
  timer = setTimeout(() => {
    if (table.phase === 'deal') {
      table.dealNext();
    } else {
      const move = Poker.computerMove(table.computerView());
      table.act(move.action, move.amount);
    }
    refresh();
  }, reducedMotion.matches ? 90 : delay);
}

function refresh() {
  if (table.phase === 'finished') {
    const winner = table.result.pots.some(pot => pot.payouts.some(payout => payout.id === 0));
    if (winner) wins += 1;
    balance = table.players[0].stack;
  }
  render();
  schedule();
}

function deal() {
  sizingOpen = false;
  lastBoard = new Set();
  ui.history.replaceChildren();
  table.startHand();
  refresh();
}

function newTable() {
  table = new Poker.Table();
  wins = 0;
  balance = 1000;
  deal();
}

function play(action, amount) {
  if (paused() || !table.act(action, amount, 0)) return;
  sizingOpen = false;
  refresh();
}

function setAmount(value) {
  ui.amount.value = value;
  ui.slider.value = value;
  updateAmount();
}

function updateAmount() {
  const legal = table.legal(0);
  if (!legal?.canRaise) return;
  const amount = ui.amount.valueAsNumber;
  ui.commit.disabled = !Number.isInteger(amount) || amount < legal.min || amount > legal.max;
  ui.commit.textContent = amount === legal.max ? '确认全下' : legal.isOpening ? '确认下注' : '确认加注';
}

function toggleSizing() {
  const legal = table.legal(0);
  if (!legal?.canShove) return;
  if (!legal.canRaise) {
    play('shove');
    return;
  }
  sizingOpen = !sizingOpen;
  ui.sizing.hidden = !sizingOpen;
  ui.raise.setAttribute('aria-expanded', String(sizingOpen));
  if (!sizingOpen) return;
  ui['size-label'].textContent = legal.isOpening ? '下注额' : '加注至';
  for (const control of [ui.amount, ui.slider]) {
    control.min = legal.min;
    control.max = legal.max;
  }
  setAmount(legal.min);
  ui.amount.focus();
}

function commitRaise() {
  if (!ui.commit.disabled) play('raise', ui.amount.valueAsNumber);
}

ui.fold.addEventListener('click', () => play('fold'));
ui.call.addEventListener('click', () => play(table.legal(0)?.canCheck ? 'check' : 'call'));
ui.raise.addEventListener('click', toggleSizing);
ui.next.addEventListener('click', () => table.matchOver ? newTable() : deal());
ui.commit.addEventListener('click', commitRaise);
ui.slider.addEventListener('input', () => setAmount(ui.slider.value));
ui.amount.addEventListener('input', () => {
  ui.slider.value = ui.amount.value;
  updateAmount();
});
ui.amount.addEventListener('keydown', event => {
  if (event.key === 'Enter') commitRaise();
  if (event.key === 'Escape') {
    toggleSizing();
    ui.raise.focus();
  }
});
ui.presets.addEventListener('click', event => {
  const button = event.target.closest('[data-size]');
  const legal = table.legal(0);
  if (!button || !legal?.canRaise) return;
  const paid = table.players[0].street;
  const afterCall = table.pot + legal.toCall;
  const sizes = {
    min: legal.min,
    half: paid + legal.toCall + Math.round(afterCall / 2),
    pot: paid + legal.toCall + afterCall,
    max: legal.max,
  };
  setAmount(Math.min(legal.max, Math.max(legal.min, sizes[button.dataset.size])));
});

function ruleSection(id) {
  ui['rule-scroll'].scrollTop = byId(id).offsetTop - ui['rule-scroll'].offsetTop - 12;
}

function openRules(id) {
  ui.rules.showModal();
  schedule();
  if (id) ruleSection(id);
  else ui['rule-scroll'].scrollTop = 0;
}

byId('open-rules').addEventListener('click', () => openRules());
byId('open-rankings').addEventListener('click', () => openRules('rankings'));
ui.rules.querySelector('.rule-nav').addEventListener('click', event => {
  const id = event.target.dataset.section;
  if (id) ruleSection(id);
});
ui.rules.addEventListener('close', schedule);
byId('open-reset').addEventListener('click', () => {
  ui.reset.returnValue = '';
  ui.reset.showModal();
  schedule();
});
ui.reset.addEventListener('close', () => {
  if (ui.reset.returnValue === 'reset') newTable();
  else schedule();
});

newTable();
