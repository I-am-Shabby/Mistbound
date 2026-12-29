# 星芽回路 · 独立工程归档

[原址试玩](https://i-am-shabby.github.io/Mistbound/starseed/) · [完整源码](https://github.com/I-am-Shabby/Mistbound/tree/archive/starseed-source-v1) · [源码 ZIP](https://github.com/I-am-Shabby/Mistbound/archive/refs/tags/archive/starseed-source-v1.zip) · [冻结网页](https://github.com/I-am-Shabby/Mistbound/tree/archive/starseed-web-v1)

本目录保留原来的工程链接，不再是开发包。游戏已从主开发树移出，不删历史、不迁移玩家数据，也不改变大厅地址、封面、相对资源路径或 URL 参数。

| 归档                         | 固定提交                                   | 用途                                                                                       |
| ---------------------------- | ------------------------------------------ | ------------------------------------------------------------------------------------------ |
| `archive/starseed-source-v1` | `76ad5577eb3a1eb1b844cff5c0c8f5cc8e4864be` | 加入其他游戏前的完整独立仓库，包含原说明、六个包、测试、构建配置、锁文件和许可证。         |
| `archive/starseed-web-v1`    | `9ff744e04eccc00779cade3cf31f13df1107b982` | 原始网页构建，未注入大厅图标。站点组装时按固定提交读取 HTML、JS、CSS，沿用大厅的图标注入。 |

源码与迁出前的[合集快照](https://github.com/I-am-Shabby/Mistbound/tree/7e165b34ae384ddab0a3b6226354b6f890c15640/apps/game)对比，`apps/game`、`packages`、类型与测试配置、模块检查脚本均无差异。历史文件的 `main` 深链接随源码迁出而改变；查看旧文件请使用该固定快照。

## 独立恢复

在其他目录解压源码 ZIP，或按以下方式获取，不要把工程拷回合集。使用 Node.js 24+ 和 pnpm 11.25.0：

```sh
git clone --branch archive/starseed-source-v1 --single-branch https://github.com/I-am-Shabby/Mistbound.git Starseed
cd Starseed
pnpm install --frozen-lockfile
pnpm check
pnpm dev
```

历史版本开发文档：[架构](../../docs/architecture.md) · [功能模块](../../docs/adding-a-feature.md)。如需二次开发，在上面的独立目录新建分支，保留两个归档标签。

## 站点维护

[组装脚本](../../scripts/build-arcade.mjs)把[固定网页快照](../../scripts/starseed-archive.mjs)还原至 `dist/starseed/`。完整克隆通常已有此对象；浅克隆缺少它时首次构建需要 Git 和 GitHub 访问权限。无法取得固定对象时构建失败，不能用空白页覆盖线上游戏。只测试牌厅不依赖该对象。
