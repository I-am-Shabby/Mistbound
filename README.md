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

[大厅页面和像素插图](apps/arcade/)不依赖第三方服务。[打包脚本](scripts/build-arcade.mjs)将六个游戏分别放进 `dist/` 下的独立子目录，GitHub Pages 只发布 `dist/`。`pnpm dev` 仍然单独启动《星芽回路》。

## 老对手的邀约

[直接试玩](https://i-am-shabby.github.io/Mistbound/invitation/) · [工程目录](apps/invitation/) · [玩法与剧情归档](apps/invitation/docs/design/README.md)

在港湾与天幕两座牌厅之间，读懂对手的手法，攒下筹码，赴一场没有冠军的约局。单人 PvE，支持桌面与手机。运行 `npm --prefix apps/invitation run verify` 生成可离线游玩的单文件。

[![港湾牌厅](apps/invitation/docs/media/packed-lobby.jpg)](https://i-am-shabby.github.io/Mistbound/invitation/)

## 星芽回路 · Starseed Circuit

[试玩原型](https://i-am-shabby.github.io/Mistbound/starseed/) · [工程目录](apps/game/)

以下说明介绍星芽回路与仓库的模块化开发流程。

一个可运行、可测试、可长期协作的开源独立游戏仓库骨架。当前版本是一个小型 2D 纵切：收集星芽、躲避巡逻体、在失联前达到目标分数。

> 当前题材与玩法只是用于验证架构的参考实现，可以在不推翻仓库结构的前提下替换。

[![CI](../../actions/workflows/ci.yml/badge.svg)](../../actions/workflows/ci.yml)

## 这个仓库解决什么问题

- **公网多人协作**：任何人可以 fork、在独立分支 commit/push，并通过 Pull Request 提交改动；`main` 始终保持可发布状态。
- **局部更新不互相拖累**：每个玩法能力是独立 workspace 包，只依赖稳定契约，不直接依赖其他功能包。
- **功能可独立启用/停用**：通过 feature flag 组合模块，更新失败时可以只回退或关闭单个功能。
- **长期维护**：内置 CI、模块边界检查、测试、发布流程、治理规则和安全策略。
- **浏览器即玩**：Phaser 负责渲染，DOM 负责 HUD 和菜单，模拟规则与渲染彻底分离。

## 快速开始

要求：Node.js 24+、pnpm 11+。

```powershell
pnpm install --frozen-lockfile
pnpm dev
```

打开终端显示的本地地址即可游玩。完整检查：

```powershell
pnpm check
```

### 操作

- 移动：`WASD` 或方向键
- 冲刺：`Space` 或 `Shift`
- 重开：`R`
- 触屏设备：使用页面下方的方向键与冲刺键

### 功能开关示例

临时关闭冲刺模块，验证其他模块仍可独立运行：

```powershell
$env:VITE_ENABLE_DASH = 'false'
pnpm dev
```

也可以在开发地址后追加 `?dash=0`。

## 架构一览

```text
apps/game/                 Phaser 场景、DOM HUD、功能组合入口
packages/contracts/        稳定接口、配置与事件类型
packages/simulation/       固定步长循环、状态容器、事件总线
packages/feature-movement/ 移动模块
packages/feature-dash/     冲刺模块（可选）
packages/feature-motes/    星芽与计分模块
packages/feature-hazards/  巡逻体与伤害模块
```

依赖方向：

```text
apps/game ──> feature-* ──> contracts
    │
    └───────> simulation ──> contracts
```

规则：

1. `feature-*` 的源码只能依赖 `@open-indie/contracts`，不得依赖其他功能包或 `@open-indie/simulation`。
2. 功能之间只通过内核事件或明确的状态契约协作，不读取其他功能的私有 slice。
3. Phaser 场景只读取模拟快照并提交输入，不保存玩法规则。
4. 改变共享契约必须说明兼容性、迁移策略和受影响测试。
5. 每个功能包拥有自己的测试；CI 会检查模块边界。

详见 [架构说明](docs/architecture.md) 和 [新增功能模块](docs/adding-a-feature.md)。

## 协作方式

公开仓库采用 **Fork + 分支 + Pull Request** 模式：

1. Fork 仓库并创建短生命周期分支。
2. 尽量只修改一个功能包；提交小而完整的改动。
3. 本地运行 `pnpm check`。
4. 提交 PR，由维护者审核并合并到 `main`。

这样可以允许公网贡献者提交改动，同时避免多人直接 push 同一个分支造成覆盖或不可用版本。详见 [CONTRIBUTING.md](CONTRIBUTING.md) 与 [GOVERNANCE.md](GOVERNANCE.md)。

## 常用命令

| 命令                | 用途                    |
| ------------------- | ----------------------- |
| `pnpm dev`          | 启动游戏开发服务器      |
| `pnpm build`        | 构建可部署的静态站点    |
| `pnpm preview`      | 本地预览构建产物        |
| `pnpm test`         | 运行全部 Vitest 测试    |
| `pnpm test:watch`   | 监听模式运行测试        |
| `pnpm typecheck`    | TypeScript 严格类型检查 |
| `pnpm lint`         | ESLint 检查             |
| `pnpm boundaries`   | 检查功能模块依赖边界    |
| `pnpm format:check` | 检查格式                |
| `pnpm check`        | 运行全部质量门槛并构建  |

## 仓库上线与维护

- 发布流程：[docs/release-process.md](docs/release-process.md)
- GitHub 分支保护与 Pages 配置：[docs/github-setup.md](docs/github-setup.md)
- 安全报告：[SECURITY.md](SECURITY.md)
- 社区行为准则：[CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md)
- 变更记录：[CHANGELOG.md](CHANGELOG.md)

## 许可证

本项目默认采用 [MIT License](LICENSE)。如果项目需要专利授权或更明确的贡献者专利条款，可在首次公开发布前改为 Apache-2.0，并同步更新本段与 `package.json`。
