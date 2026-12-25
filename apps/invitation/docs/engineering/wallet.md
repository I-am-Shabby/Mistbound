# 钱包 / 断点恢复集成说明

## 加载顺序

在 `economy.js` 之后、`game.js` / `app.js` 之前加载：

```html
<link rel="stylesheet" href="styles/wallet.css" />
<script src="src/economy.js"></script>
<script src="src/wallet.js"></script>
<script src="src/save.js"></script>
```

离线构建自动读取 `index.html` 中的样式和脚本顺序。

## Save 接口

兼容原主键：`invitation.pve.1`。QA 继续直接读取这个键即可。

```js
const key = 'invitation.pve.1';
const loaded = Save.load(localStorage, key, Game.init);
let s = loaded.state;
if (loaded.status.recovered) {
  notify('检测到上次中断，已恢复到最近稳定检查点。');
}
```

所有会改变游戏状态的点击建议用原子事务包裹：

```js
Save.begin(localStorage, key, s, 'ui:' + actionId);
try {
  // 原来的状态修改逻辑
  Wallet.sync(s, '牌厅操作');
  Save.commit(localStorage, key, s, 'ui:' + actionId);
} catch (err) {
  // 不 commit；下次加载会回到 begin 前保存的稳定检查点
  throw err;
}
```

建议稳定检查点时机：首次载入后、每个完整 UI 动作成功后、每次合法 `Game.play` 后、`Game.advance` 完成结算后、剧情选择/委托步骤/购买/存取筹码后。不要在动作执行到一半时直接覆盖主键。

## Wallet 接口

```js
Wallet.ensure(s); // 旧档补钱包字段
Wallet.sync(s, '常规牌局结算'); // 根据 chips/reserve 差额写近期流水
Wallet.summary(s); // {available,reserve,total,minimum,...}
Wallet.render(s); // 返回筹码盒 HTML
Wallet.action(s, 'deposit:5'); // 大厅存 5 枚
Wallet.action(s, 'withdraw:5'); // 大厅取 5 枚
Wallet.action(s, 'refill'); // 从留存本金凑足 5 枚门票
```

牌局中 `Wallet.render(s)` 仍可打开查看，但所有 `Wallet.action` 会拒绝转账。

## app.js 最小接入片段

标题映射加入：

```js
wallet: '筹码盒';
```

顶部 HUD 的筹码数字建议改为可点击：

```js
${btn('wallet', icon('chip') + s.chips, 'wallet-button')}
```

`content()` 中加入：

```js
case 'wallet': return Wallet.render(s);
```

点击代理加入：

```js
if (d.wallet !== undefined) {
  msg = Wallet.action(s, d.wallet);
  keep = true;
}
```

所有经济变化后统一：

```js
Wallet.sync(s, '牌厅结算');
```

启动恢复：

```js
const loaded = Save.load(localStorage, key, Game.init);
s = loaded.state;
const recoveryNotice = loaded.status.recovered;
```

第一次 render 后：

```js
if (recoveryNotice) notify('上次操作未完整保存，已恢复到最近稳定牌局检查点。');
```

## 回本规则

`economy.js` 已实现：

- 当 `chips + reserve < 5` 时出现免费回本委托；
- 不消耗体力；
- 完成练习后把可用筹码补到 5 枚，例如身上剩 2 枚时补 3 枚；
- 同一营业日最多一次，通过 `econ.recoveryUsedDay` 防刷；
- 次日如果再次低于 5 枚，会重新开放；
- 如果留存本金足够凑到 5，优先从钱匣取回，不生成免费筹码；
- 牌局进行中不能办理钱包转账或回本。

## CSS 类

主要外观类都在 `wallet.css`：`.chipcase`、`.case-lid`、`.case-trays`、`.chip-stack.available`、`.chip-stack.reserve`、`.case-actions`、`.case-ledger`、`.wallet-recovery`、`.chipcase.locked`。

钱包视觉采用深木、黄铜、双筹码托盘语义，不是普通信息卡。
