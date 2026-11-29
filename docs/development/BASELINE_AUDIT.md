# 接管基线

远端 HEAD 指向 master 的 8c9f5f4d2a3b4c106c66265db7ba0d21c34a922a。接管时云工作区分支 work 与其同一提交。package.json 固定 Creator 3.8.8，无项目 npm 脚本。assets/Scene 有五个场景和设置相关 Prefab，assets/scripts 分 Core、UI、Battle，assets/art 含地图图像、兵种与野怪 Prefab，assets/audio 含音轨及 AudioRoot。settings/v2/packages 存项目与引擎设置，docs/screenshots 存截图。builder.json 只有版本字段。

|场景|实际配置与入口|
|---|---|
|MainMenuScene|四个按钮加载 UpgradeScene、BattleScene_Easy、BattleScene_Medium、BattleScene_Hard。Inspector 场景名生效。|
|UpgradeScene|六张建筑卡、生产处领取按钮，设置面板负责回主页。|
|BattleScene_Easy|2000×1500，3 基地、3 资源点，8 分钟，AI 优先选择资源点。|
|BattleScene_Medium|4000×2000，4 基地、5 资源点，18 分钟，AI 选择资源点及基地。|
|BattleScene_Hard|7500×3500，8 基地、8 资源点，28 分钟，AI 攻基地并额外加权玩家基地。|

三张战斗场景 Inspector 难度依次为 0、1、2。场景控制器各有四个 UnitPrefabBinding，连接 Unit_Infantry/Archer/Heavy/Cavalry，四个滑条，结果面板及 UnitRoot。基地和资源点直接序列化为场景节点，非独立 Prefab。每座基地有四个出生点。资源点同节点的守卫控制器绑定预制野怪和生成父节点，低级每点 6 只、中级 8–10 只、高级 12–15 只。最后一只死亡时易主。领地圈跟随目标与阵营色，不参与寻路。基地归零换主并恢复 300 HP，可反复争夺。基地有攻击属性，基线仅实现回血。野怪作为守卫吸收伤害，无主动寻敌行为。

GameSaveStore 使用 battle_commander_editor_first_save_v1，字段 gold、buildingLevels、productionStorage、lastProductionAtMs。新档 1200 金，六类建筑初始一级。升级价为 ceil(base × 2.4^(等级−1) / 100) × 100，总部 base=300，其余 200。总部每级 +120 HP、+5 攻击，每五级 +10 射程。四营逐级增人口，1–10 级缩短间隔，11 级起增加批量。生产处原本每秒 1+0.2×(等级−1)，容量 500+200×(等级−1)，按时间戳补离线收益。

战斗累加 update 的 dt。失去最后一座基地失败，敌方失去全部基地胜利，其余到时超时。基线胜/负基础收益 1500/500、2500/800、4000/1200。超时取两者平均再乘无上限资源加成。设置的结束回调走超时路径。finished 仅拦截主控制器，单位仍会行动。结果面板首次激活绑定一次按钮。设置按钮与面板字段即使在 JSON 为 null，场景末尾仍有 TargetOverrideInfo 连接 Prefab 实例。

每座基地有计时器，却按阵营统计人口；易主重置全部生产器。全局保护 500 仅在一轮生产开始检查。玩家初始每型 8，AI 每型 5。AI 每 8 秒最多派 18 个单位。单位优先停步攻击范围内最近敌兵，其次攻击指定建筑，最后向回防点移动。索敌和软碰撞各扫描静态单位数组。地图拖动、双指缩放改变 WorldRoot；基线使用世界坐标移动、比较距离和保存回防点。缩放与平移会影响数值和已发出的回防指令。

AudioRoot 的 GameAudioManager 在 onLoad 去重并持久化，onDestroy 只清理自身单例；AudioSceneMusic 在 start 切换音乐，ButtonSound 绑定点击。提供音效方法不代表所有游戏事件已经接入。升级界面原来逐帧刷新并写入生产存档。基线无教程状态、独立教学副本、地形寻路或自动化测试。以上来自脚本和序列化资源，未执行基线引擎试玩。
