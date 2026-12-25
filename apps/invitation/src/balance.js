// 统一数值配置：体力、委托、解锁与长期成长都从这里读取，便于独立调平。
(function (window) {
  'use strict';
  const Balance = {
    // 仅用于正式常规基础桌。参数是行为概率/跟注容差，不是目标胜率。
    opponents: {
      earlyDays: 3,
      early: { stand16: 0.82, misdirect: 0.08, caution: 0.036 },
      later: { stand16: 0.56, misdirect: 0.18, caution: 0.022 },
      hints: {
        bj: '庄家硬 16 可能停牌，其余不足 17 必补，软 17 停牌。',
        bac: '普通客多半说出自己的判断，也可能反着说。口风不代表暗牌。',
        tx: '普通客面对小注，边缘牌也可能弃牌。合法诈唬不能叫穿。',
      },
    },
    energy: {
      daily: 10,
      regular: 1,
      focused: 2,
      commission: 2,
      trial: 1,
    },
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
      skyPortHands: 10,
      cashboxHands: 6,
      cashboxPeople: 2,
      lightsRegular: 34,
      lightsPort: 10,
      lightsSky: 10,
      lightsSpecials: 2,
      ownTableRegular: 58,
      ownTableVisits: 3,
    },
    milestoneCoins: {
      cashbox: 6,
      seat: 10,
      signed: 16,
      lights: 24,
      table: 32,
    },
    growth: {
      move: [12, 22, 36],
      skill: [14, 26, 42],
      characters: 32,
      rotation: 55,
    },
  };
  window.Balance = Balance;
})(window);
