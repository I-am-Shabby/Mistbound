# 老对手的邀约

**1230.02 · 千术与偷师** · [在线试玩](https://i-am-shabby.github.io/Mistbound/invitation/) · [版本说明与离线运行](docs/release/1230.02.md)

第一次打开，从《没有点燃的蜡烛》开始。空椅给你 60 枚筹码，陪你打第一手 21 点。每晚只有 **6 点体力**。想多攒一点本钱，就去接委托；想弄清那张牌的来历，先学会观察。结局之后还可以回到牌桌。

直接打开本目录的 index.html，或按版本说明生成离线单文件。旧存档默认续玩原来的故事。想换到新版，先保留书签，再选「新游戏」。

## 向十位牌客偷师

学会换牌后，和特殊牌客打完一手正式局。离桌去「熟人录」请教，答对后再掷骰说服。学会的手艺可以在「成长」里装备，到 5 枚或 10 枚桌试招。详见[千术与偷师](docs/design/1230.02-千术与偷师.md)。

## 在牌桌上追查生日牌

再碰见雾手时，留意他收牌的动作。错过了也没关系，第三晚起，见过他三次就可以找黑蜡对照旧牌。领生日牌还需要把观察升到二级。

到了地狱赌场，去委托簿看下一条线索。21 点留意庄家的起手牌，百家乐听听对手的口风，德州记住谁先开注。你可以当场识破对手，也可以在收牌时回看这一手。**核对不另扣体力或筹码。** 先离桌，下次打同一类牌还能再查。找到的线索会留在手记里。最后一手无论输赢，怎么回答都由你决定。

## 旧版与资料

**20261229 测试版** · [六个入口与离线用法](docs/release/20261229.md) · [中文游戏文案规范](docs/design/chinese-game-writing/SKILL.md) · [文案取样索引](docs/design/chinese-game-writing/references/study.md)

六入口版是早期独立试玩，进度与正式牌局分开保存。以下为港湾版旧档说明。

[玩法与主线剧情（含剧透）](docs/design/core/老对手的邀约_完整玩法与主线剧情.md) · [设计归档](docs/design/README.md) · [发布与回滚](docs/release/README.md)

![第一晚的港湾牌厅](docs/media/packed-lobby.jpg)

从港湾牌厅带着 **60 枚筹码**开局。点一张桌子，先看对手的习惯、可能出现的手法和最大亏损，再决定是否入座。每晚有 **10 点体力**，普通桌用 1 点，重点场次用 2 点。三种牌都能遇到老熟人：21 点要留意点片，百家乐要权衡哪一侧的消息可信，德州扑克要分清下注诈唬与违规手法。

筹码不足时，点右上角的筹码盒取出留存，或在委托簿做免费回本练习。跟随手记前往天幕，完成陈遇的三手邀约，输、赢、和都能继续游戏。只使用虚拟筹码。进度保存在当前浏览器，在线版和本地文件不共享存档。

[牌桌截图](docs/media/packed-play.jpg) · [手机截图](docs/media/packed-mobile.jpg)

右上角菜单可以继续游戏、保存进度、加载存档或开始新游戏。重开前自动保留一次离席记录，另有三个独立书签。详见[开场、首夜委托与存读档](docs/design/沉浸叙事与存档.md)。

## 本地试玩与开发

打开本目录的 [index.html](index.html) 就能在本地启动。若只想带走一个文件，在仓库根目录用 Node.js 24+ 运行：

```sh
npm --prefix apps/invitation run verify
```

测试通过后，打开 `apps/invitation/dist/index.html`。打包和规则测试无需安装第三方依赖。浏览器验收与仓库级检查见[发布说明](docs/release/README.md)。

## 代码地图

| 想修改的内容                       | 入口                                                                                       |
| ---------------------------------- | ------------------------------------------------------------------------------------------ |
| 发牌、NPC 决策、手法与结算         | [cards.js](src/cards.js)                                                                   |
| 两厅桌位、牌局生命周期、跨系统协调 | [game.js](src/game.js)                                                                     |
| 体力、解锁、委托、长期成长         | [balance.js](src/balance.js)、[economy.js](src/economy.js)                                 |
| 主线、复战约定、人物关系           | [story.js](src/story.js)、[bonds.js](src/bonds.js)                                         |
| 钱匣与断点恢复                     | [wallet.js](src/wallet.js)、[save.js](src/save.js)、[接入说明](docs/engineering/wallet.md) |
| 画面、交互和响应式样式             | [src/ui](src/ui/)、[styles](styles/)                                                       |
| 人物生成、立绘原稿、坐姿与场景     | [src/art](src/art/)、[assets](assets/)、[美术说明](assets/README.md)                       |
| 构建、规则回归、浏览器验收         | [scripts](scripts/)、[tests](tests/)、[qa](qa/)                                            |
| 早期独立德州原型（不参与正式构建） | [prototypes/holdem-demo](prototypes/holdem-demo/)                                          |

游戏在独立页面运行，不依赖星芽回路的 Phaser 场景或模拟内核。`index.html` 定义浏览器加载顺序；调整模块时同步检查源码入口和离线包，不直接修改 `dist`。
