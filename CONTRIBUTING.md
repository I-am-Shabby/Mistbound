# 贡献指南

感谢你愿意参与这个项目。我们的目标不是一次提交很多代码，而是让每一次改动都容易理解、验证、合并和回退。

## 开始之前

- 小型修复可以直接开 Issue 或 PR。
- 新功能、共享契约变更、存档格式变更，请先开 Issue 对齐范围和验收标准。
- 安全漏洞不要公开提交 Issue，请阅读 [SECURITY.md](SECURITY.md)。

## 开发流程

1. Fork 仓库。
2. 从最新的 `main` 创建分支，命名建议：
   - `feat/feature-id-short-description`
   - `fix/area-short-description`
   - `docs/short-description`
3. 安装依赖：`pnpm install --frozen-lockfile`
4. 只修改与目标相关的模块。
5. 补充或更新测试。
6. 运行：`pnpm check`
7. 提交 PR，填写动机、实现方式、测试证据和兼容性影响。

> 公网贡献者不会直接向 `main` push。请把改动 push 到自己的 fork 分支，通过 Pull Request 合并。维护者也不绕过必需检查，紧急回滚同样遵循可审计流程。

## 提交信息

使用 Conventional Commits：

```text
feat(feature-dash): shorten cooldown after collecting a mote
fix(feature-hazards): keep patrol speed stable on high refresh displays
docs(governance): clarify reviewer responsibilities
refactor(contracts): add optional event metadata
```

## 模块边界

当前各游戏独立构建，不跨游戏引用源码。牌厅协作见 [Mira 指南](docs/mira.md)。下列功能包约定仅适用于[星芽独立归档](apps/game/)，主仓库的 `pnpm boundaries` 检查牌厅资源与大厅路由。

- 修改单个玩法时，优先只改 `packages/feature-*`。
- 功能包源码只允许依赖 `@open-indie/contracts`。
- 不要从一个功能包导入另一个功能包。
- 不要把 Phaser 对象、DOM 节点或渲染状态放进模拟层。
- 新增跨模块能力时，先修改契约并补充契约级测试。
- 通过事件协作；事件名称和 payload 一旦发布应保持兼容。

运行边界检查：

```powershell
pnpm boundaries
```

## 测试要求

- 修复 bug：至少一个回归测试。
- 新玩法：功能包内测试 + 至少一个与模拟内核的组合测试。
- 共享契约：覆盖旧行为、新行为和非法输入。
- 视觉或交互变化：在 PR 中附截图或录屏。
- 涉及随机性时，测试必须注入固定 RNG 或固定 seed。

## PR 审核标准

审核者会重点检查：

- 范围和描述是否一致，是否混入无关重构；
- 是否破坏模块边界或共享契约；
- 是否有足够的自动化测试；
- 是否影响存档兼容、性能、移动端或无障碍体验；
- 是否引入不允许的素材、密钥或第三方许可证。

PR 至少需要一名维护者批准，并通过全部必需检查。重大变更可能需要两名审核者。

## 素材与第三方内容

提交图片、音频、字体、模型或代码时，请同时说明：

- 来源与作者；
- 许可证；
- 是否允许修改和商用；
- 如果需要署名，署名写在哪里。

不要提交来源不明的素材、付费素材副本或生成内容的未授权仿制品。

## 行为准则

参与本项目即表示同意遵守 [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md)。
