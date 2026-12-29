# Mistbound · 独立游戏合集

**[进入游戏大厅](https://i-am-shabby.github.io/Mistbound/)** · 点击封面或用方向键选择，按 Enter 进入。用浏览器返回键换游戏。

[![Mistbound 游戏大厅](docs/arcade.png)](https://i-am-shabby.github.io/Mistbound/)

| 游戏                                                                | 玩法                     | 工程                           |
| ------------------------------------------------------------------- | ------------------------ | ------------------------------ |
| [梦尘水培站](https://i-am-shabby.github.io/Mistbound/idle/)         | 挂机增量，经营水培舱     | [idle](apps/idle/)             |
| [余火钟塔](https://i-am-shabby.github.io/Mistbound/ember/)          | 横版动作，连斩闯关       | [ember](apps/ember/)           |
| [青河镖局](https://i-am-shabby.github.io/Mistbound/qinghe/)         | 回合制肉鸽，组队押镖     | [qinghe](apps/qinghe/)         |
| [老对手的邀约](https://i-am-shabby.github.io/Mistbound/invitation/) | 策略卡牌，港湾牌局       | [invitation](apps/invitation/) |
| [星芽回路](https://i-am-shabby.github.io/Mistbound/starseed/)       | 收集星芽，躲避巡逻体     | [game](apps/game/)             |
| [Neon 2048](https://i-am-shabby.github.io/Mistbound/2048/)          | 数字合成，键盘或滑动操作 | [2048](apps/2048/)             |

### 本地预览整个合集

使用 Node.js 24+ 和 pnpm 11.25.0，在仓库根目录运行：

```sh
pnpm install --frozen-lockfile
pnpm build
pnpm preview
```

[大厅页面和像素插图](apps/arcade/)不依赖第三方服务。[打包脚本](scripts/build-arcade.mjs)将六个游戏分别放进 `dist/` 下的独立子目录，GitHub Pages 只发布 `dist/`。`pnpm dev` 单独启动《老对手的邀约》。

## 老对手的邀约

[直接试玩](https://i-am-shabby.github.io/Mistbound/invitation/) · [工程目录](apps/invitation/) · [玩法与剧情归档](apps/invitation/docs/design/README.md)

在港湾与天幕两座牌厅之间，读懂对手的手法，攒下筹码，赴一场没有冠军的约局。单人 PvE，支持桌面与手机。运行 `npm --prefix apps/invitation run verify` 生成可离线游玩的单文件。

[![港湾牌厅](apps/invitation/docs/media/packed-lobby.jpg)](https://i-am-shabby.github.io/Mistbound/invitation/)

## 星芽回路 · Starseed Circuit

[试玩原型](https://i-am-shabby.github.io/Mistbound/starseed/) · [工程目录与归档说明](apps/game/) · [原版开发文档](https://github.com/I-am-Shabby/Mistbound/blob/7e165b34ae384ddab0a3b6226354b6f890c15640/README.md#星芽回路--starseed-circuit)

独立工程已归档。大厅按原路径发布冻结版本；完整克隆可离线读取归档对象，浅克隆首次构建需要从 GitHub 获取固定版本。只开发牌厅无需下载星芽归档。

## 牌厅协作

参见 [Mira 开工指南](docs/mira.md) 和 [项目规则](AGENTS.md)。在仓库根目录运行 `node scripts/mira-check.mjs` 做只读预检。

## 仓库上线与维护

- 发布流程：[docs/release-process.md](docs/release-process.md)
- GitHub 分支保护与 Pages 配置：[docs/github-setup.md](docs/github-setup.md)
- 安全报告：[SECURITY.md](SECURITY.md)
- 社区行为准则：[CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md)
- 变更记录：[CHANGELOG.md](CHANGELOG.md)

## 许可证

本项目默认采用 [MIT License](LICENSE)。如果项目需要专利授权或更明确的贡献者专利条款，可在首次公开发布前改为 Apache-2.0，并同步更新本段与 `package.json`。
