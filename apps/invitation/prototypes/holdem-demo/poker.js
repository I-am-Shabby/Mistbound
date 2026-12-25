(function (root) {
  'use strict';

  const suits = ['♠', '♥', '♣', '♦'];
  const rankNames = { 14: 'A', 13: 'K', 12: 'Q', 11: 'J' };
  const handNames = ['高牌', '一对', '两对', '三条', '顺子', '同花', '葫芦', '四条', '同花顺', '皇家同花顺'];
  const streets = ['翻前', '翻牌', '转牌', '河牌'];
  const names = ['你', '阿岚', '林舟', '顾北'];
  const styles = ['player', 'tight', 'loose', 'bold'];

  function deck() {
    return suits.flatMap((suit, color) => Array.from({ length: 13 }, (_, index) => ({
      suit,
      red: color % 2 === 1,
      rank: index + 2,
      id: color * 13 + index,
    })));
  }

  function shuffle(cards, random) {
    for (let index = cards.length - 1; index > 0; index -= 1) {
      const swap = Math.floor(random() * (index + 1));
      [cards[index], cards[swap]] = [cards[swap], cards[index]];
    }
    return cards;
  }

  function rankText(rank) {
    return rankNames[rank] ?? String(rank);
  }

  function compare(first, second) {
    for (let index = 0; index < first.score.length; index += 1) {
      const difference = first.score[index] - second.score[index];
      if (difference) return difference;
    }
    return 0;
  }

  function evaluateFive(cards) {
    const ranks = cards.map(card => card.rank).sort((a, b) => b - a);
    const distinct = [...new Set(ranks)];
    const groups = distinct.map(rank => ({ rank, count: ranks.filter(value => value === rank).length }))
      .sort((a, b) => b.count - a.count || b.rank - a.rank);
    const [first, second] = groups;
    const flush = cards.every(card => card.suit === cards[0].suit);
    const wheel = distinct.join(',') === '14,5,4,3,2';
    const straight = distinct.length === 5 && (wheel || ranks[0] - ranks[4] === 4);
    const high = wheel ? 5 : ranks[0];

    if (straight && flush) return [high === 14 ? 9 : 8, high];
    if (first.count === 4) return [7, first.rank, second.rank];
    if (first.count === 3 && second.count === 2) return [6, first.rank, second.rank];
    if (flush) return [5, ...ranks];
    if (straight) return [4, high];
    if (first.count === 3) return [3, first.rank, ...groups.slice(1).map(group => group.rank)];
    if (first.count === 2 && second.count === 2) return [2, first.rank, second.rank, groups[2].rank];
    if (first.count === 2) return [1, first.rank, ...groups.slice(1).map(group => group.rank)];
    return [0, ...ranks];
  }

  function bestHand(cards) {
    if (cards.length < 5) return null;
    let best = null;
    function visit(start, chosen) {
      if (chosen.length === 5) {
        const candidate = { score: evaluateFive(chosen), cards: [...chosen] };
        if (!best || compare(candidate, best) > 0) best = candidate;
        return;
      }
      for (let index = start; index <= cards.length - (5 - chosen.length); index += 1) {
        chosen.push(cards[index]);
        visit(index + 1, chosen);
        chosen.pop();
      }
    }
    visit(0, []);
    return { ...best, name: handNames[best.score[0]] };
  }

  function clockwise(after, seats) {
    return Array.from({ length: seats }, (_, index) => (after + index + 1) % seats);
  }

  function splitPots(players, hands, button) {
    const position = clockwise(button, players.length);
    const levels = [...new Set(players.map(player => player.paid))].filter(Boolean).sort((a, b) => a - b);
    const pots = [];
    let previous = 0;
    for (const level of levels) {
      const contributors = players.filter(player => player.paid >= level);
      const eligible = position.filter(id => contributors.includes(players[id]) && !players[id].folded);
      const amount = (level - previous) * contributors.length;
      previous = level;

      // Folded chips count toward the pot. Only live hands can win it.
      const lastPot = pots.at(-1);
      if (lastPot && lastPot.eligible.join(',') === eligible.join(',')) {
        lastPot.amount += amount;
      } else {
        pots.push({ amount, eligible });
      }
    }

    return pots.map(pot => {
      let winners = [];
      for (const id of pot.eligible) {
        const strength = winners.length ? compare(hands[id], hands[winners[0]]) : 1;
        if (strength > 0) winners = [id];
        else if (strength === 0) winners.push(id);
      }
      const share = Math.floor(pot.amount / winners.length);
      const remainder = pot.amount % winners.length;
      return { ...pot, payouts: winners.map((id, index) => ({ id, amount: share + Number(index < remainder) })) };
    });
  }

  class Table {
    constructor({ random = Math.random, stacks = names.map(() => 1000) } = {}) {
      this.random = random;
      this.players = names.map((name, id) => ({ id, name, style: styles[id], stack: stacks[id], cards: [] }));
      this.smallBlind = 10;
      this.bigBlind = 20;
      this.button = 1;
      this.bbSeat = null;
      this.handNumber = 0;
      this.phase = 'ready';
    }

    get live() {
      return this.players.filter(player => player.cards.length && !player.folded);
    }

    get pot() {
      return this.players.reduce((total, player) => total + player.paid, 0);
    }

    get matchOver() {
      return this.players[0].stack === 0 || this.players.filter(player => player.stack > 0).length < 2;
    }

    log(label, text, type = 'action') {
      this.history.push({ label, text, type });
    }

    startHand() {
      if (!['ready', 'finished'].includes(this.phase) || this.matchOver) return false;
      const funded = this.players.filter(player => player.stack > 0);
      const nextFunded = seat => clockwise(seat, this.players.length).find(id => this.players[id].stack > 0);
      if (this.bbSeat === null) {
        if (!this.players[this.button].stack) this.button = nextFunded(this.button);
        this.sbSeat = funded.length === 2 ? this.button : nextFunded(this.button);
        this.bbSeat = nextFunded(this.sbSeat);
      } else {
        const previousBig = this.bbSeat;
        this.bbSeat = nextFunded(previousBig);
        if (funded.length === 2) {
          this.button = nextFunded(this.bbSeat);
          this.sbSeat = this.button;
        } else {
          // A blind or button can land on the seat of an eliminated player.
          this.button = this.sbSeat;
          this.sbSeat = previousBig;
        }
      }
      this.handNumber += 1;
      this.board = [];
      this.burned = [];
      this.deck = shuffle(deck(), this.random);
      this.history = [];
      this.result = null;
      this.street = 0;
      this.currentBet = this.bigBlind;
      this.lastRaise = this.bigBlind;
      this.phase = 'betting';
      this.revealed = false;
      this.actor = null;
      for (const player of this.players) {
        Object.assign(player, { cards: [], folded: false, paid: 0, street: 0, actedAt: null, last: '' });
      }
      const order = clockwise(this.button, this.players.length).filter(id => this.players[id].stack > 0);
      for (let card = 0; card < 2; card += 1) {
        for (const id of order) this.players[id].cards.push(this.deck.pop());
      }
      this.log(streets[0], '发放底牌', 'street');
      if (this.players[this.sbSeat].stack) this.postBlind(this.sbSeat, this.smallBlind, '小盲');
      else this.log('小盲', '本手小盲轮到空座');
      this.postBlind(this.bbSeat, this.bigBlind, '大盲');
      this.continueAfter(this.bbSeat);
      return true;
    }

    pay(player, amount) {
      player.stack -= amount;
      player.street += amount;
      player.paid += amount;
    }

    postBlind(id, blind, type) {
      const player = this.players[id];
      const amount = Math.min(player.stack, blind);
      this.pay(player, amount);
      player.last = player.stack === 0 ? type + '全下' : type;
      this.log(player.name, player.last + ' ' + amount);
    }

    targetFor(player) {
      const others = this.live.filter(opponent => opponent !== player);
      // A lone player with chips only owes the wager actually made by live opponents.
      return others.some(opponent => opponent.stack > 0)
        ? this.currentBet
        : Math.max(0, ...others.map(opponent => opponent.street));
    }

    legal(id = this.actor) {
      if (id === null || id !== this.actor || this.phase !== 'betting') return null;
      const player = this.players[id];
      const toCall = Math.max(0, this.targetFor(player) - player.street);
      const max = player.street + player.stack;
      const min = this.currentBet + this.lastRaise;
      const reopened = player.actedAt === null || this.currentBet - player.actedAt >= this.lastRaise;
      const opponentCanCall = this.live.some(opponent => opponent !== player && opponent.stack > 0);
      const canIncrease = reopened && opponentCanCall && max > this.currentBet;
      return {
        toCall,
        call: Math.min(toCall, player.stack),
        canCheck: toCall === 0,
        canRaise: canIncrease && max >= min,
        canShove: canIncrease,
        min,
        max,
        isOpening: this.currentBet === 0,
      };
    }

    act(action, amount, id = this.actor) {
      const legal = this.legal(id);
      if (!legal) return false;
      const player = this.players[id];
      if (action === 'fold') {
        player.folded = true;
        player.last = '弃牌';
      } else if (action === 'check' && legal.canCheck) {
        player.last = '过牌';
      } else if (action === 'call' && legal.call > 0) {
        this.pay(player, legal.call);
        player.last = (player.stack === 0 ? '全下跟注 ' : '跟注 ') + legal.call;
      } else if (
        (action === 'raise' && legal.canRaise && Number.isInteger(amount) && amount >= legal.min && amount <= legal.max)
        || (action === 'shove' && legal.canShove)
      ) {
        const total = action === 'shove' ? legal.max : amount;
        const increase = total - this.currentBet;
        const verb = legal.isOpening ? '下注 ' : '加注至 ';
        this.pay(player, total - player.street);
        if (increase >= this.lastRaise) this.lastRaise = increase;
        this.currentBet = total;
        player.last = (player.stack === 0 ? '全下至 ' : verb) + total;
      } else {
        return false;
      }
      player.actedAt = this.currentBet;
      this.log(player.name, player.last, action === 'raise' || action === 'shove' ? 'bet' : 'action');
      this.continueAfter(id);
      return true;
    }

    continueAfter(id) {
      const live = this.live;
      const playing = live.filter(player => player.stack > 0);
      const order = clockwise(id, this.players.length);
      const needsAction = player => playing.includes(player) && (
        player.street < this.targetFor(player) || (playing.length > 1 && player.actedAt === null)
      );
      const next = live.length > 1 ? order.find(seat => needsAction(this.players[seat])) : undefined;
      this.actor = next ?? null;
      if (this.actor !== null) return;
      this.refundUncalled();
      if (live.length === 1) {
        this.finish(live[0].id);
      } else if (this.street === 3) {
        this.finish();
      } else {
        this.revealed = playing.length < 2;
        this.phase = 'deal';
      }
    }

    refundUncalled() {
      const [highest, next] = [...this.players].sort((a, b) => b.street - a.street);
      const refund = highest.street - next.street;
      if (refund === 0) return;
      this.pay(highest, -refund);
      this.log(highest.name, '退回未跟注筹码 ' + refund, 'refund');
    }

    dealNext() {
      if (this.phase !== 'deal') return false;
      this.street += 1;
      this.burned.push(this.deck.pop());
      const count = this.street === 1 ? 3 : 1;
      const drawn = Array.from({ length: count }, () => this.deck.pop());
      this.board.push(...drawn);
      this.currentBet = 0;
      this.lastRaise = this.bigBlind;
      for (const player of this.players) {
        player.street = 0;
        player.actedAt = null;
        player.last = '';
      }
      this.log(streets[this.street], drawn.map(card => rankText(card.rank) + card.suit).join('　'), 'street');
      this.phase = 'betting';
      this.continueAfter(this.button);
      return true;
    }

    finish(uncontested) {
      const total = this.pot;
      const hands = {};
      let pots;
      if (uncontested !== undefined) {
        pots = [{ amount: total, eligible: [uncontested], payouts: [{ id: uncontested, amount: total }] }];
      } else {
        this.revealed = true;
        for (const player of this.live) hands[player.id] = bestHand([...this.board, ...player.cards]);
        pots = splitPots(this.players, hands, this.button);
      }
      for (const [index, pot] of pots.entries()) {
        for (const payout of pot.payouts) this.players[payout.id].stack += payout.amount;
        const winners = pot.payouts.map(payout => this.players[payout.id].name + ' +' + payout.amount);
        const label = index === 0 ? (pots.length > 1 ? '主池' : '底池') : '边池 ' + index;
        this.log(label, winners.join(' · '), 'result');
      }
      this.result = { total, hands, pots, uncontested };
      for (const player of this.players) {
        player.paid = 0;
        player.street = 0;
      }
      this.phase = 'finished';
    }

    computerView() {
      const player = this.players[this.actor];
      return {
        cards: player.cards,
        style: player.style,
        streetPaid: player.street,
        board: this.board,
        pot: this.pot,
        opponents: this.live.length - 1,
        legal: this.legal(),
      };
    }
  }

  function computerMove(view, random = Math.random) {
    const { cards, board, legal, style, streetPaid, pot, opponents } = view;
    const [high, low] = cards.map(card => card.rank).sort((a, b) => b - a);
    let strength;
    if (board.length === 0) {
      strength = high === low ? 0.52 + high * 0.032 :
        0.12 + high * 0.021 + low * 0.015 + (cards[0].suit === cards[1].suit ? 0.075 : 0)
        + (high - low <= 2 ? 0.045 : 0);
    } else {
      const hand = bestHand([...cards, ...board]);
      strength = [0.19, 0.50, 0.66, 0.76, 0.84, 0.90, 0.94, 0.97, 0.99, 1][hand.score[0]];
      if (hand.score[0] > 0 && cards.every(card => !hand.score.slice(1, 2).includes(card.rank))) {
        if (hand.score[0] <= 3) strength -= 0.20;
      }
      if (hand.score[0] === 0) strength += (high - 8) * 0.018;
      if (board.length < 5 && suits.some(suit => [...board, ...cards].filter(card => card.suit === suit).length === 4)) {
        strength += 0.11;
      }
    }
    strength -= (opponents - 1) * 0.043;
    const aggression = { tight: -0.055, loose: 0.02, bold: 0.09 }[style];
    const roll = random();
    const pressure = legal.call / Math.max(pot + legal.call, 1);
    const invest = legal.call / Math.max(legal.max - streetPaid, 1);
    const value = strength + aggression + (roll - 0.5) * 0.18;
    if (legal.canShove && value > 0.91 && roll > 0.77) return { action: 'shove' };
    if (legal.canRaise && (value > 0.66 || (style === 'bold' && roll < 0.065 && pressure < 0.18))) {
      const size = streetPaid + legal.call + Math.round((pot + legal.call) * (0.40 + roll * 0.32) / 5) * 5;
      return { action: 'raise', amount: Math.min(legal.max, Math.max(legal.min, size)) };
    }
    if (legal.canCheck) return { action: 'check' };
    const threshold = 0.27 + pressure * 0.58 + invest * 0.22;
    if (value >= threshold) return { action: 'call' };
    return { action: 'fold' };
  }

  const poker = { Table, deck, shuffle, rankText, handNames, streets, bestHand, compare, splitPots, computerMove };
  if (typeof module === 'object' && module.exports) module.exports = poker;
  else root.Poker = poker;
})(globalThis);
