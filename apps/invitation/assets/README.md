# 人物与场景资源

本目录收录《老对手的邀约》项目内的 SVG 原稿、分层立绘和场景，随仓库[许可证](../../../LICENSE)发布。预览图片为本项目运行截图。游戏不从外部站点拉取美术文件。

- `originals/`：11 人初始立绘，供提取图层与重建立绘，禁止用打包成品反向覆盖。
- `portraits/`：剧情立绘；`portraits/seated/`：独立坐姿 SVG，含可复用的造型组合。坐姿图不由站姿脚本生成。
- `scenes/`：两厅背景、桌面与前后景装饰。引用入口在 `styles/style.css`。
- `character-art-manifest.json`：人物名单、画布与比例信息。构建按名单配对两套立绘。
- `../src/art/`：随机访客图层和身份种子；与发牌随机数独立。

在本应用目录运行 `npm run art`，会重写 `npc-art.js` 的生成区、人物清单和剧情立绘。运行 `npm run verify` 检查图层引用和离线构建。`node scripts/extract_portraits.cjs` 只把成品导出到忽略的 `qa/shots/extracted/` 供比对。
