# Neon 2048

[在线试玩](https://i-am-shabby.github.io/Mistbound/2048/)。保留原版 Phaser 3.80.1，打包时把引擎和许可文件一并复制到站点，无需从 CDN 加载。

## 操作

电脑用方向键或 `W` `A` `S` `D`，手机在棋盘上滑动。同一方向碰到相同数字时可以合并。每次有效操作后会生成一个新方块。

## 本地查看

在仓库根目录运行 `pnpm install --frozen-lockfile`、`pnpm build` 和 `pnpm preview`，打开预览地址下的 `/2048/`。单独运行逻辑测试：`node --test apps/2048/logic.test.js`。
