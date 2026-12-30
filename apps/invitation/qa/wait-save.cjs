// 点击和首屏初始化都可能正在等待同源写锁。排在其后再做断言，不靠固定延时。
module.exports = (page) => page.evaluate(() => window.Save.exclusive(() => {}));
