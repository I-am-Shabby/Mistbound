// 统一数值配置：体力、委托、解锁与长期成长都从这里读取，便于独立调平。
(function (window) {
  'use strict';
  const Balance = {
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
