// 统一重建随机角色图层与全部剧情立绘。原始线稿保存在 ../assets/originals。
require('./build_layers.cjs').buildLayers();
require('./refine_portraits.cjs');
