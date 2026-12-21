# GitHub 仓库上线与保护配置

本文件是仓库上线清单。代码仓库无法单独替组织开启分支保护、Pages 或安全公告；以下设置需要在 GitHub 上执行一次。

## 1. 创建公开仓库

推荐创建组织仓库，而不是个人仓库，避免项目长期绑定单个账号。仓库名可以使用 `starseed-circuit` 或你们确定的项目名。

首次推送本地仓库：

```powershell
git remote add origin https://github.com/<OWNER>/<REPO>.git
git push -u origin main
```

## 2. 保护 `main`

至少启用以下规则：

- 要求 Pull Request 才能合并；
- 至少 1 名审核者批准；
- 新提交后自动撤销旧批准（dismiss stale reviews）；
- 要求最后推送者以外的维护者批准（require approval of most recent push）；
- 要求所有对话解决；
- 要求分支在合并前与 `main` 保持最新；
- 要求状态检查：
  - `quality`
  - `module-boundaries`
- 禁止强制推送；
- 禁止删除分支；
- 合并方式只启用 Squash Merge，并自动删除分支；
- 规则应用到管理员，避免维护者绕过流程。

也可以在有 `gh` CLI 并完成 `gh auth login` 后运行：

```powershell
pwsh ./scripts/configure-github.ps1 -Owner <OWNER> -Repo <REPO>
```

脚本会调用 GitHub API 设置分支保护并尝试启用 GitHub Pages 的 Actions 构建模式。执行前仍应先在网页上确认仓库设置。

## 3. GitHub Actions

- Settings → Actions → General → Workflow permissions：选择 **Read repository contents permission**。
- 发布工作流自身声明了标签发布所需的 `contents: write`，无需给所有工作流开放写权限。
- Fork 的 PR 默认不能读取仓库 Secrets；不要为了 CI 把敏感密钥暴露给 `pull_request_target`。

## 4. GitHub Pages

- Settings → Pages → Build and deployment → Source 选择 **GitHub Actions**。
- 合并到 `main` 后，`.github/workflows/deploy-pages.yml` 会构建并发布。
- Vite 使用相对 `base: './'`，可适配项目页子路径。
- 首次部署后把 Pages 地址写入 README 和仓库 About。

## 5. 安全与协作功能

建议开启：

- Private vulnerability reporting；
- Dependabot alerts 与 security updates；
- Secret scanning 与 push protection（公开仓库通常可用）；
- Discussions（可选，用于玩法讨论）；
- Wiki 保持关闭，文档统一放进 `docs/`，避免出现第二套过期文档。

## 6. CODEOWNERS

确定 GitHub 用户名或团队后，创建 `.github/CODEOWNERS`，例如：

```text
*                         @owner/maintainers
/packages/contracts/      @owner/maintainers
/packages/feature-*/      @owner/gameplay-reviewers
/apps/game/               @owner/frontend-reviewers
/.github/                 @owner/maintainers
/.github/workflows/       @owner/release-reviewers
```

CODEOWNERS 只有在分支保护开启 `Require review from Code Owners` 后才有效。团队不存在时不要让文件默默失效，先创建团队再启用该规则。

## 7. 首轮上线验收

- [ ] 匿名用户能打开仓库和 License；
- [ ] 外部贡献者能 fork、push 分支并创建 PR；
- [ ] 直接 push `main` 被拒绝；
- [ ] 新 PR 自动运行 `quality` 与 `module-boundaries`；
- [ ] 未通过检查无法合并；
- [ ] 合并后自动部署 Pages，游戏可玩；
- [ ] 推送 `v0.1.0` 标签后生成 Draft Release；
- [ ] 安全报告入口可用；
- [ ] README 中的仓库地址和 Pages 地址已补充。
