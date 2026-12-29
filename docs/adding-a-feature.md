> 本文保留《星芽回路》原有技术说明，路径相对于[独立归档工程](../apps/game/)。牌厅开发见 [Mira 指南](mira.md)。

# 新增或更新一个功能模块

本指南以新增 `feature-shield` 为例。目标：贡献者只修改自己的模块，就能完成开发、测试和启停。

## 1. 先确认边界

在 Issue 中写清楚：

- 功能负责什么状态；
- 需要读取哪些已有状态；
- 需要发布或监听哪些事件；
- 是否改变共享契约；
- 关闭该模块后游戏是否仍可运行；
- 是否需要新配置项。

如果答案需要直接导入另一个 `feature-*`，说明边界还不清晰，应先调整设计。

## 2. 创建包

```text
packages/feature-shield/
  package.json
  src/
    index.ts
    shield.ts
    shield.test.ts
```

`package.json`：

```json
{
  "name": "@open-indie/feature-shield",
  "version": "0.1.0",
  "private": true,
  "type": "module",
  "exports": {
    ".": "./src/index.ts"
  },
  "dependencies": {
    "@open-indie/contracts": "workspace:*"
  },
  "devDependencies": {
    "@open-indie/simulation": "workspace:*"
  }
}
```

## 3. 暴露稳定入口

`src/index.ts` 只导出工厂函数、模块 ID 和必要的公开类型：

```ts
export { createShieldFeature, SHIELD_FEATURE_ID } from './shield';
export type { ShieldState } from './shield';
```

不要把内部辅助函数全部暴露成公共 API。

## 4. 实现功能

`createShieldFeature()` 返回 `GameFeature`：

- 在 `initialize` 中重置私有 slice；
- 在 `onInput` 中处理离散动作；
- 在 `fixedUpdate` 中执行确定性规则；
- 通过 `context.events` 通知结果；
- 不读取另一个功能包的私有状态。

## 5. 添加测试

至少覆盖：

1. 初始化后的默认状态；
2. 主路径；
3. 边界条件；
4. 关闭或缺少其他可选模块时仍可工作；
5. 使用固定 RNG 的确定性场景。

例如：

```powershell
pnpm vitest run packages/feature-shield
```

## 6. 在组合根启用

只在 `apps/game/src/features.ts` 中注册模块：

```ts
const features = [createMovementFeature(), createMotesFeature(), createHazardsFeature()];

if (flags.shield) {
  features.push(createShieldFeature());
}
```

同时：

- 在 `apps/game/src/main.ts` 或 `hud.ts` 中增加必要的展示；
- 在 `apps/game/package.json` 中添加 `"@open-indie/feature-shield": "workspace:*"`，并重新运行 `pnpm install` 更新锁文件；
- 在 `README.md` 的架构图与功能开关中说明；
- 增加一个可关闭该模块的开关，除非它属于不可缺失的核心模块。

## 7. 验证完整仓库

```powershell
pnpm check
```

## 更新已有模块的检查清单

- [ ] 只改动目标模块及其测试，没有顺手重构其他包；
- [ ] 没有改变已发布的事件名称或字段语义；
- [ ] 重开后状态能完全重置；
- [ ] 固定步长下结果稳定；
- [ ] 关闭该模块后其余玩法仍能运行；
- [ ] 更新了文档、功能开关或迁移说明；
- [ ] 截图/录屏证明视觉变化符合预期。

## 什么时候需要改共享契约

只有以下情况才修改 `packages/contracts`：

- 多个模块确实需要同一个新状态或事件；
- 新功能无法通过现有 `FeatureContext` 合理完成；
- 组合根需要新的标准生命周期。

修改前请先开设计 Issue，并说明旧版本行为和迁移方式。不要为了方便，把某个功能专属字段塞进全局契约。
