# 已知问题与验收缺口

- 云实例没有 Cocos Creator 3.8.8 可执行程序。本轮已使用同版本引擎类型声明。Creator 导入、场景反序列化后的 Inspector、Web Mobile 构建、浏览器试玩与手机帧率仍待实测。
- AudioRoot Prefab 只在 MainMenuScene 配置了实例和音源覆盖。单独预览升级或战斗场景可能无音乐。完整音频回归从主页启动，并覆盖首次触摸后的浏览器播放许可。
- 地图保留现有场景节点式基地与资源点。野怪继续充当据点守卫。V0.6 未增加地形阻挡、寻路和主动野怪 AI。密集单位在同一网格仍可能互相扫描，应在高级图满员时记录帧时间。
- V0.7 教学时长目标为 3–5 分钟。源码测试验证操作顺序和解锁条件。新手实际完成时间、提示与战场遮挡、双指缩放和满员帧时间需在 Creator 和手机上测量。
- 失败收益已同时受时长和实际贡献限制。模拟采用明确的时长与贡献样本，真实对局收益分布待试玩采样。
- 正式构建清单为根目录 buildConfig_web-mobile.json，入口 MainMenuScene，包含六个场景。图形编辑器的本地构建任务需要导入这份配置。云端未运行引擎构建。

## 五个外部 SpriteFrame 核对

逐项读取官方 cocos-engine 标签 3.8.8（提交 411f98df047c25902f93440d4b22925c2fb65461）中 editor/assets/default_ui 的 PNG 元数据，核对父 UUID 和 f9941 SpriteFrame 子资源。工程保留这些引用。见 [官方资源目录](https://github.com/cocos/cocos-engine/tree/411f98df047c25902f93440d4b22925c2fb65461/editor/assets/default_ui)。

|父 UUID|官方文件名|
|---|---|
|20835ba4-6145-4fbc-a58a-051ce700aa3e|default_btn_normal.png.meta|
|544e49d6-3f05-4fa8-9a9e-091f98fc2ce8|default_btn_pressed.png.meta|
|951249e0-9f16-456d-8b85-a6ca954da16b|default_btn_disabled.png.meta|
|f12a23c4-b924-4322-a260-3d982428f1e8|default_radio_button_off.png.meta|
|28765e2f-040a-4c65-8e8c-f9d0bb79d863|default_scrollbar_bg.png.meta|
