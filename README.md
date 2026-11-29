# 战地指挥官 Battlefield Commander

一款基于 **Cocos Creator 3.8.8 + TypeScript** 开发的竖屏即时战略小游戏 Demo。

玩家通过副本外建筑升级强化兵种生产与基地属性，在副本内调配兵力、进攻 AI 基地、占领资源点并获得金币奖励，形成“经营升级 → 副本战斗 → 结算收益 → 强化建筑”的核心循环。

---

## 项目截图

### 主界面
![主界面](docs/screenshots/main_menu.png)

### 建筑升级界面
![升级界面](docs/screenshots/upgrade_scene.png)

### 战斗界面
![战斗界面](docs/screenshots/battle_scene_easy.png)

### 结算界面
![结算界面](docs/screenshots/result_panel.png)

---

## 技术栈

- Cocos Creator 3.8.8
- TypeScript
- Prefab
- AudioSource
- 本地数据存储
- 移动端触控适配

---

## 核心功能

- 完成主界面、建筑升级、低/中/高三档副本战斗、资源点占领、AI 出兵、战斗结算与音效系统。
- 使用 TypeScript 实现单位生产、兵种调度、目标攻击、己方基地回防、AI 自动决策、资源倍率结算等核心玩法逻辑。
- 采用 Editor-First 开发方式，通过 Scene 手动搭建 UI，并使用 Prefab 管理单位、建筑、资源点与野怪。
- 实现地图拖拽缩放、单位软碰撞避让、遇敌停下攻击、BGM 切换等移动端体验优化。
- 使用本地存储保存金币、建筑等级和生产处收益。

---

## 运行方式

1. 使用 **Cocos Creator 3.8.8** 打开项目，从 `MainMenuScene` 预览。
2. 首次体验先进入建筑升级，领取生产处金币并完成一次有效升级，再进入教学副本。正式低、中、高级副本可从主页独立进入。
3. Web Mobile 构建使用仓库根目录的 `buildConfig_web-mobile.json`。该配置包含主页、升级、教学和三张正式地图，启动场景为主页。在安装了 Creator 的机器上，可从项目根目录运行：

   ```bash
   "$CREATOR" --project "$PWD" --build "configPath=$PWD/buildConfig_web-mobile.json"
   ```

   `CREATOR` 指向 3.8.8 编辑器可执行文件。图形界面构建时应导入该配置，并核对启动场景。

源码测试、数值模拟、资源检查和真机验收步骤见 [开发测试矩阵](docs/development/TEST_MATRIX.md)。
