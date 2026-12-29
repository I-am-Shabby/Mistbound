# 验证与发布

所有命令从仓库根目录执行。使用 Node.js 24+，仓库检查使用根 `package.json` 指定的 pnpm 版本。

```sh
npm --prefix apps/invitation run verify
pnpm install --frozen-lockfile
pnpm check
```

第一条命令单独跑牌厅测试并从源码生成 `apps/invitation/dist/index.html`。后两条覆盖整个合集的仓库级检查。生成物、测试截图、日志与本地临时文件不入库。

## 浏览器检查

确保 Node 能解析 Playwright 且已安装 Chrome；浏览器检查独立于发布构建。在有 Playwright 的环境运行 `npm --prefix apps/invitation run qa`。若需临时安装，可用独立工具目录，不改工作区依赖锁：

```powershell
npm install --prefix work/browser-tools --no-save playwright
$env:NODE_PATH = (Resolve-Path work/browser-tools/node_modules).Path
npm --prefix apps/invitation run qa
```

检查桌面、手机横竖屏、两厅、主线结局、熟人录和刷新恢复；对照源码与单文件的坐姿立绘。截图保存在 `apps/invitation/qa/shots/`，角色预览见 `qa/character-art/preview.html`。

## GitHub Pages

通过 PR 合并到 `main`。现有 [Pages 工作流](../../../../.github/workflows/deploy-pages.yml) 组装大厅和各游戏，对星芽回路使用冻结归档，验证牌厅并只将其单文件复制到发布目录的 `invitation/`。原站根路径保持不变。发布后打开[试玩页](https://i-am-shabby.github.io/Mistbound/invitation/)，完成一手、刷新并检查筹码和记录。仓库文档、测试和原始画稿不进入 Pages 发布目录。

## 兼容与回滚

游戏使用独立本地存档 `invitation.pve.1` 与外观种子 `invitation.seated-art.1`。文件路径更换或浏览器来源变化可能导致本地版读不到旧进度。无需清除玩家数据。若需要撤回，提交回退合并提交的 PR，通过检查后重新发布；仅要下架牌厅时移除工作流中的牌厅复制步骤并更新试玩入口。
