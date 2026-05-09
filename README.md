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

1. 使用 **Cocos Creator 3.8.8** 打开项目。
2. 打开 `MainMenuScene`。
3. 确认构建场景列表中包含：

```text
MainMenuScene
UpgradeScene
BattleScene_Easy
BattleScene_Medium
BattleScene_Hard