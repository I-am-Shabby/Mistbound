> 本文保留《星芽回路》原有技术说明，路径相对于[独立归档工程](../apps/game/)。牌厅开发见 [Mira 指南](mira.md)。

# 架构说明

## 设计目标

1. 玩法规则与 Phaser 渲染解耦，便于测试、回放和替换表现层。
2. 功能模块之间不建立源码级依赖，允许独立开发、测试、启用、回退。
3. 共享契约保持小而有版本，任何破坏性变更都能被明确识别。
4. 每个模块都拥有明确的数据所有权，避免多个功能同时修改同一状态字段。
5. 浏览器点击即可运行，不依赖后端或玩家账号。

## 依赖图

```text
┌──────────────────────────────┐
│ apps/game                    │
│ Phaser 场景 · DOM HUD · 组合 │
└───────┬───────────────┬──────┘
        │               │
        ▼               ▼
┌────────────────┐  ┌────────────────────┐
│ feature-*      │  │ simulation         │
│ 独立玩法能力   │  │ 循环 · 状态 · 事件 │
└───────┬────────┘  └─────────┬──────────┘
        │                     │
        └──────────┬──────────┘
                   ▼
          ┌────────────────┐
          │ contracts      │
          │ 类型与接口契约 │
          └────────────────┘
```

- `contracts` 不依赖任何业务包。
- `simulation` 只依赖 `contracts`，不知道具体有哪些功能模块。
- `feature-*` 源码只依赖 `contracts`；测试可以把 `simulation` 作为开发依赖进行组合验证。
- `apps/game` 是唯一知道“当前版本启用了哪些功能”的组合根（composition root）。

`pnpm boundaries` 会在 CI 中阻止功能包之间的越界导入。

## 运行模型

### 模拟层

`GameSimulation` 负责：

- 固定步长推进，避免不同刷新率改变玩法结果；
- 保存可序列化的 `SimulationState`；
- 按 `order` 排序并调用功能模块生命周期；
- 提供 `addScore`、`damagePlayer` 等受控变更入口；
- 发布领域事件，例如 `mote:collected`、`hazard:hit`、`game:over`。

状态各部分的拥有者：

| 状态                         | 拥有者                                       |
| ---------------------------- | -------------------------------------------- |
| `elapsed`, `status`, `score` | `simulation`                                 |
| `player.position/health`     | `movement` / `dash` / `hazards` 通过契约协作 |
| `motes`                      | `feature-motes`                              |
| `hazards`                    | `feature-hazards`                            |
| 功能私有 slice               | 对应 `feature-*`                             |

> 当前纵切为了保持代码紧凑，允许模块通过 `FeatureContext` 修改约定的公共字段；新增功能时应优先调用受控 helper，并避免写入不属于自己的列表或私有 slice。

### 渲染层

`GameScene` 每个渲染帧只做三件事：

1. 采集输入；
2. 推进模拟；
3. 根据模拟快照重绘图形，并通知 DOM HUD。

它不计算得分、碰撞、伤害或胜负，也不把 Phaser 对象写回模拟状态。

### 输入层

输入设备统一转换为：

```ts
interface InputFrame {
  moveX: number;
  moveY: number;
  dashPressed: boolean;
  restartPressed: boolean;
}
```

键盘、触屏和未来手柄只负责产生 `InputFrame`，玩法模块不直接读取浏览器事件。

## 功能模块生命周期

每个模块实现 `GameFeature`：

```ts
interface GameFeature {
  id: string;
  displayName: string;
  order: number;
  initialize(context: FeatureContext): void;
  onInput?(context: FeatureContext, input: InputFrame): void;
  fixedUpdate(context: FeatureContext, deltaSeconds: number): void;
}
```

约定：

- `id` 全局唯一，使用 kebab-case。
- `order` 使用间隔编号（10、20、30…），方便未来插入新模块。
- `initialize` 每次重开时都会执行，应清空并重新创建该模块拥有的状态。
- `onInput` 只消费离散输入（例如按键触发），连续方向在 `fixedUpdate` 中处理。
- `fixedUpdate` 必须是确定性的：相同状态、输入、RNG 和步长应得到相同结果。
- 模块不保存跨局可变单例状态；每次重开都应从 `initialize` 建立干净状态。

## 事件与兼容性

事件是模块间通知的首选方式，例如：

```ts
' mote:collected' -> { moteId, x, y, score, value }
'hazard:hit'     -> { hazardId, x, y, health }
'game:over'      -> { result: 'won' | 'lost', score, elapsed }
```

规则：

- 已有事件字段不重命名、不改语义，只能以可选字段扩展。
- 删除或破坏性修改事件时，提升 `CONTRACT_VERSION` 并记录迁移说明。
- 事件监听器不能依赖固定调用顺序来完成玩法规则；需要顺序时放入 `fixedUpdate` 并明确 `order`。

## 为什么局部更新不影响其他功能

例如只更新冲刺：

1. 只修改 `packages/feature-dash` 和对应测试；
2. `pnpm vitest run packages/feature-dash` 独立验证；
3. `pnpm check` 验证组合后移动、收集、伤害和胜负并未回归；
4. 如果上线后发现问题，可通过 `?dash=0` 或环境变量立即关闭冲刺；
5. 必要时只回滚冲刺模块的提交，不影响其他功能包。

共享契约的变更成本更高，这是有意设计：它迫使贡献者先说明影响范围和兼容策略。

## 当前纵切的边界

已实现：

- 固定步长模拟循环；
- 移动、冲刺、星芽收集、巡逻体伤害；
- 胜利、失败、重开；
- DOM HUD 与触屏控制；
- 模块边界检查与自动化测试。

暂未实现：

- 持久化存档与迁移；
- 联机同步；
- 资源包版本管理；
- 回放与录像；
- 内容编辑工具。

这些能力需要在进入正式内容生产前单独设计，不应直接塞进现有功能包。
