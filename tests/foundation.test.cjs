const test = require('node:test');
const assert = require('node:assert/strict');
const { cc, store } = require('./source-runtime.cjs');
const { GameSaveStore: Save } = require('../assets/scripts/Core/GameSaveStore');
const { settlement } = require('../assets/scripts/Core/BattleEconomy');
const { getGoldWorkshopStats, getUpgradeCost } = require('../assets/scripts/Core/GameConfig');
const { UnitGrid } = require('../assets/scripts/Battle/UnitGrid');
const { BaseActor } = require('../assets/scripts/Battle/BaseActor');
const { UnitActor } = require('../assets/scripts/Battle/UnitActor');
const { ResourcePointActor } = require('../assets/scripts/Battle/ResourcePointActor');
const { BattleSceneController } = require('../assets/scripts/Battle/BattleSceneController');
const { BattleResultPanelController } = require('../assets/scripts/Battle/BattleResultPanelController');
const { SettingsPanelController } = require('../assets/scripts/UI/SettingsPanelController');
const { TutorialGuide } = require('../assets/scripts/UI/TutorialGuide');
const { TUTORIAL_EVENT } = require('../assets/scripts/Core/TutorialProgress');
const { Node, Vec3, Button, Component, director } = cc;

const key = 'battle_commander_editor_first_save_v1';
test.beforeEach(() => { director.handlers = []; store.clear(); Save.data = null; });

function battle(initial = 0) {
    const c = new BattleSceneController();
    c.unitsRoot = new Node();
    c.bases = [1,2,3].map((owner,i) => {
        const base = new BaseActor();
        base.owner = owner;
        base.actorId = 'base' + i;
        base.node.setPosition(500*i,0,0);
        const spawn = new Node();
        base.node.addChild(spawn);
        spawn.setPosition(30,0,0);
        base.spawnPoints = [spawn];
        return base;
    });
    const world = new Node();
    for (const base of c.bases) world.addChild(base.node);
    world.addChild(c.unitsRoot);
    c.unitPrefabs = [0,1,2,3].map(unitType => ({ unitType, prefab: () => new UnitActor().node }));
    c.initialPlayerSpawnEachType = initial;
    c.initialAiSpawnEachType = initial;
    c.settingsPanel = new SettingsPanelController();
    c.resultPanel = new BattleResultPanelController();
    c.resultPanel.rewardLabel = new Component();
    c.resultPanel.resultLabel = new Component();
    c.resultPanel.backMenuButton = new Button();
    c.resourcePoints = [new ResourcePointActor()];
    c.onLoad();
    return c;
}

test('three difficulty tables, resource caps, factors, flooring and zero forfeit', () => {
    const bases = [[1200,150,450], [2400,300,850], [4200,500,1500]];
    const caps = [.8,1.2,1.8];
    for (const [d, rewards] of bases.entries()) {
        for (const [i,outcome] of ['Victory','Defeat','Timeout'].entries()) {
            const factor = [1,.35,.60][i];
            for (const resource of [-1,0,.45,3]) {
                assert.equal(settlement(d,outcome,resource,300,2000,2).total,
                    Math.floor(rewards[i]*(1+Math.min(caps[d],Math.max(0,resource))*factor)));
            }
        }
        assert.equal(settlement(d,'Forfeit',999,999,999,9).total,0);
    }
});

test('old save accrues offline, preserves over-cap currency and collects fractions once', t => {
    let now = 30000;
    t.mock.method(Date,'now',() => now);
    const old = { gold: 1234, buildingLevels: { 0: 4, 5: 1 }, productionStorage: 5.25, lastProductionAtMs: 10000 };
    store.set(key,JSON.stringify(old));
    assert.equal(Save.getProductionStorage(),15.25);
    assert.equal(Save.collectProductionStorage(),15);
    assert.equal(Save.collectProductionStorage(),0);
    assert.equal(Save.getGold(),1249);
    assert.equal(Save.getProductionStorage(),.25);
    assert.equal(Save.getBuildingLevel(0),4);
    assert.equal(Save.load().tutorial.status,'active');
    now += 2000000;
    assert.equal(Save.getProductionStorage(),400);
    store.set(key,JSON.stringify({ ...old, productionStorage:498.5 }));
    Save.data = null;
    assert.equal(Save.collectProductionStorage(),498);
    assert.equal(Save.getProductionStorage(),.5);
    assert.deepEqual(getGoldWorkshopStats(2),{ goldPerSecond:.6, storageCap:550 });
    assert.equal(getUpgradeCost(4,2),800);
});

for (const [result,title,reward] of [['Victory','胜利',1200],['Defeat','失败',0],['Timeout','时间结束',450],['Forfeit','主动撤退',0]]) {
    test(result + ' through battle callbacks, repeated settlement and frozen actors', () => {
        const c = battle(1);
        if (result === 'Victory') for (const b of c.bases.slice(1)) b.occupy(1);
        if (result === 'Defeat') c.bases[0].occupy(2);
        if (result === 'Timeout') {
            c.update(479);
            assert.equal(c.round.phase,'running');
            c.update(1);
        }
        if (result === 'Forfeit') c.settingsPanel.endBattle();
        assert.equal(c.resultPanel.resultLabel.string,title);
        assert.equal(c.resultPanel.node.active,true);
        const count = c.allUnits.length;
        const unit = c.allUnits[0];
        const before = unit.node.position.clone();
        unit.setTarget(c.bases[1]);
        const hp = c.bases[1].currentHp;
        const owner = c.resourcePoints[0].owner;
        c.update(1000);
        unit.update(2);
        c.bases[1].takeDamage(100,7);
        c.resourcePoints[0].occupy(7);
        assert.deepEqual(unit.node.position,before);
        assert.equal(c.bases[1].currentHp,hp);
        assert.equal(c.resourcePoints[0].owner,owner);
        c.settingsPanel.endBattle();
        c.resultPanel.show(result,{base:reward,bonus:0,total:reward,multiplier:0},c.round.stats);
        assert.equal(Save.getGold(),1200+reward);
        assert.equal(c.allUnits.length,count);
        c.onDestroy();
        assert.equal(c.round.phase,'exiting');
        assert.equal(director.handlers.length,0);
    });
}

test('base caps, spawn point, captured production, death and reconquest', () => {
    const c = battle(1);
    const [home, fort] = c.bases;
    assert.equal(c.allUnits[4].node.position.x,530);
    fort.occupy(1);
    const byFort = (owner,type) => c.allUnits.filter(u => u.sourceBaseId === fort.actorId && u.owner === owner && u.unitType === type);
    const atHome = () => c.allUnits.filter(u => u.sourceBaseId === home.actorId && u.unitType === 0);
    c.runProduction(1);
    assert.equal(atHome().length,2);
    assert.equal(byFort(1,0).length,0);
    c.runProduction(2/3 + .001);
    assert.equal(byFort(1,0).length,1);
    assert.equal(byFort(2,0).length,1);
    byFort(2,0)[0].takeDamage(9999);
    assert.equal(byFort(2,0).length,0);
    for (let i=0;i<100;i++) c.runProduction(2);
    assert.equal(atHome().length,50);
    assert.equal(byFort(1,0).length,50);
    fort.occupy(2);
    c.runProduction(2);
    assert.equal(byFort(2,0).length,1);
    assert.equal(byFort(1,0).length,50);
});

test('saturated production rotates freed slots across every ready base/type', () => {
    const c = battle();
    c.maxUnitsSafetyLimit = 1;
    const turns = new Set();
    for (let i=0;i<12;i++) {
        c.runProduction(10);
        assert.equal(c.allUnits.length,1);
        const u = c.allUnits[0];
        turns.add(u.sourceBaseId + '/' + u.unitType);
        u.takeDamage(9999);
    }
    assert.equal(turns.size,12);
});

test('spatial index covers negative cells, updates membership and isolates scenes', () => {
    const grid = new UnitGrid(10);
    grid.update('a',-11,-1);
    grid.update('b',9,0);
    grid.update('c',10,0);
    assert.deepEqual([...grid.near(0,0,10)].sort(),['b','c']);
    grid.update('a',0,0);
    grid.update('a',1,0);
    grid.remove('b');
    assert.deepEqual([...grid.near(0,0,1)],['a']);
    assert.deepEqual([...new UnitGrid().near(0,0,100)],[]);
});

test('pan and zoom preserve rally, speed, separation range and attack choice', () => {
    for (const scale of [.5,1,1.8]) {
        const c = battle();
        const world = c.unitsRoot.parent;
        const u = c.spawnUnit(c.bases[0],1,0);
        const foe = c.spawnUnit(c.bases[1],2,0);
        const pos = (unit,x) => { unit.node.setPosition(x,0,0); unit.indexPosition(); };
        pos(u,0); pos(foe,200);
        u.setMoveDestination(c.bases[1].getRallyWorldPosition());
        world.scale = scale;
        world.setPosition(88,-57,0);
        u.update(.5);
        assert.equal(u.node.position.x,60);
        assert.equal(u.moveDestination.x,530);
        pos(foe,90);
        assert.equal(u.findNearestHostileUnitInAttackRange(),foe);
        assert.equal(u.calculateSeparationVector(new Vec3()).lengthSqr(),0);
        pos(foe,68);
        assert.ok(u.calculateSeparationVector(new Vec3()).lengthSqr()>0);
        u.update(.5);
        assert.equal(u.node.position.x,60);
        assert.equal(foe.currentHp,90);
        foe.onDisable();
        assert.equal(u.findNearestHostileUnitInAttackRange(),null);
        foe.onEnable();
        assert.equal(u.findNearestHostileUnitInAttackRange(),foe);
        c.onDestroy();
    }
});

test('settings return and first result activation coalesce navigation; load failure can retry', () => {
    const c = battle();
    const calls = [];
    director.loadScene = (name,cb) => { calls.push(cb); return true; };
    c.settingsPanel.backToMainMenu();
    c.resultPanel.onLoad(); c.resultPanel.onEnable();
    const button = c.resultPanel.backMenuButton.node;
    assert.equal(button.handlers.length,1);
    button.emit('click');
    assert.equal(calls.length,1);
    assert.equal(Save.getGold(),1200);
    calls[0](new Error('simulated load failure'));
    button.emit('click');
    assert.equal(calls.length,2);
    calls[1](null);
    c.resultPanel.onDestroy();
    assert.equal(button.handlers.length,0);
    c.onDestroy();
});

test('tutorial receives gameplay actions, persists, skips and reopens', () => {
    function guide(scene) {
        const view = new TutorialGuide();
        view.node.scene = {name:scene};
        view.action = new Button(); view.actionText = new Component(); view.hint = new Component();
        view.onEnable();
        return view;
    }
    const home = guide('MainMenuScene');
    assert.match(home.hint.string,/建筑升级/);
    home.action.node.emit('click');
    assert.equal(Save.load().tutorial.status,'skipped');
    Save.data = null;
    home.action.node.emit('click');
    assert.equal(Save.load().tutorial.status,'active');
    home.onDisable();
    const shop = guide('UpgradeScene');
    assert.match(shop.hint.string,/金币/);
    shop.onDisable();
    const c = battle(1);
    const { TrainingMission } = require('../assets/scripts/Battle/TrainingMission');
    const { UnitSelectionSlotView } = require('../assets/scripts/Battle/UnitSelectionSlotView');
    const mission = new TrainingMission();
    c.training = mission;
    mission.instruction = new Component();
    mission.onEnable();
    const slot = new UnitSelectionSlotView();
    slot.unitType = 0;
    c.selectionSlots = [slot];
    Save.load().productionStorage = 2;
    Save.collectProductionStorage();
    const { UpgradeSceneController } = require('../assets/scripts/UI/UpgradeSceneController');
    const shopController = new UpgradeSceneController();
    shopController.tryUpgrade(0);
    c.onTargetTapped(c.bases[0]);
    assert.equal(c.selectedBase,null);
    director.emit(TUTORIAL_EVENT,'pan'); director.emit(TUTORIAL_EVENT,'zoom');
    c.onTargetTapped(c.bases[0]);
    c.confirmAttackSelection();
    assert.equal(c.awaitingTarget,false);
    slot.onSlide();
    c.confirmAttackSelection();
    c.onTargetTapped(c.bases[1]); // wrong target must leave the squad ready
    assert.equal(c.awaitingTarget,true);
    c.onTargetTapped(c.resourcePoints[0]);
    c.resourcePoints[0].takeDamage(999,1);
    assert.match(mission.instruction.string,/敌军来袭/);
    assert.ok(c.allUnits.some(u => u.owner !== 1 && u.target === c.bases[0]));
    c.onTargetTapped(c.bases[0]); c.confirmAttackSelection(); c.onTargetTapped(c.bases[0]);
    c.onTargetTapped(c.bases[0]); c.confirmAttackSelection(); c.onTargetTapped(c.bases[1]);
    const goldBefore = Save.getGold();
    for (const base of c.bases.slice(1)) base.takeDamage(9999,1);
    assert.equal(Save.getGold(),goldBefore+200);
    Save.data = null;
    assert.equal(Save.load().tutorial.status,'complete');
    assert.equal(Save.load().trainingPaid,true);
    mission.onDisable();
    assert.equal(director.handlers.filter(h => h.type === TUTORIAL_EVENT).length,0);
});

test('ground input uses both current touches, clamps zoom and pan to map extents', () => {
    const { BattleWorldCameraController } = require('../assets/scripts/Battle/BattleWorldCameraController');
    cc.Vec2 = { distance:(a,b) => Math.hypot(a.x-b.x,a.y-b.y) };
    const camera = new BattleWorldCameraController();
    camera.autoReadSizes = false;
    camera.worldRoot = new Node();
    camera.worldRoot.scale = { x:1,y:1 };
    camera.worldRoot.setScale = function(x,y) { this.scale = { x,y }; };
    const move = distance => camera.onTouchMove({
        getAllTouches: () => [{getUILocation:() => ({x:0,y:0})},{getUILocation:() => ({x:distance,y:0})}],
    });
    move(100); move(400);
    assert.equal(camera.worldRoot.scale.x,1.8);
    move(20);
    assert.equal(camera.worldRoot.scale.x,.65);
    camera.onTouchEnd();
    camera.onTouchMove({getAllTouches:() => [{}],getUIDelta:() => ({x:9999,y:9999})});
    assert.equal(camera.worldRoot.position.x,275);
    assert.equal(camera.worldRoot.position.y,0);
});

test('guard damage and capture stop at settlement; missing settings leaves production active', () => {
    const { ResourcePointMonsterController } = require('../assets/scripts/Battle/ResourcePointMonsterController');
    const { MonsterActor } = require('../assets/scripts/Battle/MonsterActor');
    const c = battle();
    const point = c.resourcePoints[0];
    const guard = new MonsterActor();
    guard.initialize(20);
    const guards = new ResourcePointMonsterController();
    guards.resourcePoint = point;
    guards.monsters = [guard];
    point.getComponent = () => guards;
    point.takeDamage(10,1);
    assert.equal(guard.currentHp,10);
    c.settingsPanel.endBattle();
    point.takeDamage(10,1);
    guards.applyDamageToMonster(10,1);
    assert.equal(guard.currentHp,10);
    assert.equal(point.owner,0);
    c.onDestroy();
    const fresh = new BattleSceneController();
    fresh.unitsRoot = new Node();
    fresh.unitPrefabs = c.unitPrefabs;
    fresh.bases = c.bases;
    fresh.onLoad();
    const initial = fresh.allUnits.length;
    assert.ok(initial > 0);
    fresh.update(2);
    assert.ok(fresh.allUnits.length > initial);
    fresh.onDestroy();
});

test('headquarters defends in map units while running and ceases fire on retreat', () => {
    const c = battle();
    const foe = c.spawnUnit(c.bases[1],2,0);
    foe.node.setPosition(170,0,0);
    foe.indexPosition();
    c.unitsRoot.parent.scale = 1.8;
    c.bases[0].update(1);
    assert.equal(foe.currentHp,80);
    c.settingsPanel.endBattle();
    c.bases[0].update(10);
    assert.equal(foe.currentHp,80);
});

test('AudioRoot deduplicates scene instances and retains active music owner', () => {
    const { GameAudioManager } = require('../assets/scripts/Core/GameAudioManager');
    const { AudioSceneMusic } = require('../assets/scripts/Core/AudioSceneMusic');
    const roots = [];
    director.addPersistRootNode = node => roots.push(node);
    const music = { stop() {}, play() { this.plays = (this.plays || 0) + 1; } };
    const owner = new GameAudioManager();
    owner.musicSource = music;
    owner.mainMenuBgm = {};
    owner.battleBgm = {};
    owner.onLoad();
    const other = new GameAudioManager();
    other.onLoad();
    assert.equal(other.node.isValid,false);
    other.onDestroy();
    const scene = new AudioSceneMusic();
    scene.musicType = 2;
    scene.start();
    assert.equal(music.clip,owner.battleBgm);
    assert.equal(roots.length,1);
    owner.onDestroy();
    assert.equal(GameAudioManager.instance,null);
});

test('player and AI attack clocks survive repeated orders, target switches and rally', () => {
    const c = battle();
    for (const owner of [1,2]) {
        const u = c.spawnUnit(c.bases[owner-1],owner,0);
        u.autoAttackUnitsInRange = false;
        const targets = [new BaseActor(),new BaseActor()];
        for (const target of targets) {
            target.owner = 0; target.round = c.round;
            target.node.setPosition(u.node.position);
        }
        const hp = targets[0].currentHp;
        u.setTarget(targets[0]); u.update(0);
        assert.equal(targets[0].currentHp,hp-u.attack);
        for (let i=0;i<8;i++) {
            u.setTarget(targets[i%2]); u.update(0);
        }
        u.setMoveDestination(u.node.worldPosition);
        u.setTarget(targets[1]); u.update(u.attackInterval-.01);
        assert.equal(targets[1].currentHp,hp);
        u.update(.011); assert.equal(targets[1].currentHp,hp-u.attack);
    }
});

test('loss payout limits quick defeats even at maximum contribution; waiting earns at most 10% base', () => {
    for (const [difficulty,base] of [150,300,500].entries()) {
        const calc = (seconds,damage,captures) => settlement(difficulty,'Defeat',0,seconds,damage,captures).base;
        assert.equal(calc(0,99999,99),0);
        assert.equal(calc(12,99999,99),Math.floor(.04*base));
        assert.equal(calc(900,0,0),Math.floor(.10*base));
        assert.ok(calc(300,500,1)>calc(300,0,0));
        assert.equal(calc(300,2000,2),base);
    }
    const c = battle(1);
    const enemy = c.allUnits.find(u => u.owner===2);
    enemy.takeDamage(enemy.currentHp+99,1);
    assert.equal(c.round.stats.damage,100);
    c.resourcePoints[0].takeDamage(1000,1);
    c.resourcePoints[0].occupy(2); c.resourcePoints[0].occupy(1);
    assert.equal(c.round.stats.resources.size,1);
    assert.equal(c.round.stats.damage,700);
});

test('old tutorial migration, interruption, forfeit and replay never fabricate progress or gold', () => {
    const { newTutorial } = require('../assets/scripts/Core/TutorialProgress');
    const { TrainingMission } = require('../assets/scripts/Battle/TrainingMission');
    store.set(key,JSON.stringify({gold:56,tutorial:{status:'complete',seen:{result:true}}}));
    assert.equal(Save.load().tutorial.status,'skipped');
    Save.load().tutorial = newTutorial(); Save.save();
    assert.equal(Save.finishTraining(new TrainingMission().lesson,200),false);
    Save.load().tutorial.collected = true; Save.load().tutorial.upgraded = true;
    const c = battle();
    c.training = new TrainingMission();
    for (const step of ['pan','zoom','panel','slide','dispatch','resourceOrder','capture','rally','enemyOrder']) c.training.lesson.accept(step);
    c.settingsPanel.endBattle();
    assert.equal(Save.load().tutorial.status,'active');
    assert.equal(Save.getGold(),56);
    assert.equal(new TrainingMission().lesson.next,'pan');
    assert.equal(Save.finishTraining(c.training.lesson,200),false);
    c.training.lesson.accept('victory');
    assert.equal(Save.finishTraining(c.training.lesson,200),true);
    Save.data = null;
    Save.load().tutorial = {...newTutorial(), collected:true,upgraded:true};
    assert.equal(Save.finishTraining(c.training.lesson,200),false);
    assert.equal(Save.getGold(),256);
});

test('eliminated AI units release slots after 30 seconds, recapture cancels disbandment', () => {
    const c = battle(1);
    const fort = c.bases[1];
    fort.occupy(1); c.update(29);
    assert.ok(c.allUnits.some(u => u.owner===2));
    fort.occupy(2); c.update(2);
    assert.ok(c.allUnits.some(u => u.owner===2));
    fort.occupy(3); c.update(30);
    assert.ok(!c.allUnits.some(u => u.owner===2));
    assert.ok(c.allUnits.length<=500);
});

test('zero selection stays editable, cancel discards pending command, retarget reuses only survivors', () => {
    const c = battle(1); let count = 0;
    c.attackPanelRoot = new Node();
    c.selectionSlots = [{unitType:0,setAliveCount(){},getSelectedCount(){return count;}}];
    c.onTargetTapped(c.bases[0]); c.confirmAttackSelection();
    assert.equal(c.awaitingTarget,false); assert.equal(c.attackPanelRoot.active,true);
    count=1; c.confirmAttackSelection(); c.closeAttackPanel();
    assert.equal(c.pendingSquad.length,0);
    c.onTargetTapped(c.bases[0]); c.confirmAttackSelection(); c.onTargetTapped(c.bases[1]);
    const chosen=c.lastSquad[0]; c.retarget(); c.onTargetTapped(c.bases[2]);
    assert.equal(chosen.target,c.bases[2]);
    chosen.takeDamage(9999); c.retarget();
    assert.equal(c.awaitingTarget,false);
});

test('minimap converts chart clicks to camera coordinates and prioritizes a threatened friendly base', () => {
    const { BattleMapHud } = require('../assets/scripts/Battle/BattleMapHud');
    const { BattleWorldCameraController } = require('../assets/scripts/Battle/BattleWorldCameraController');
    const hud = new BattleMapHud(), rig = new BattleWorldCameraController();
    hud.cameraRig = rig; rig.worldRoot = new Node(); rig.worldRoot.scale = {x:1};
    rig.mapWidth=2000; rig.mapHeight=1500; rig.viewportWidth=750; rig.viewportHeight=1334;
    const rects=[];
    const transform={width:200,height:150,convertToNodeSpaceAR:v => v};
    hud.chart={node:{getComponent:() => transform}, clear(){},fill(){},stroke(){},rect(...r){rects.push(r);}};
    cc.Color=class { static WHITE='white'; };
    hud.navigate({getUILocation:() => ({x:40,y:10})});
    assert.equal(rig.worldRoot.position.x,-400);
    assert.equal(rig.worldRoot.position.y,-83);
    assert.deepEqual(rects[0],[-100,-75,200,150]);
    assert.equal(rects[1][2],75);
    const fort=new BaseActor(); fort.owner=1;
    hud.bases=[fort]; hud.alert=new Button();
    hud.warn(fort); hud.refresh(.2); assert.equal(hud.alert.node.active,true);
    fort.owner=2; hud.refresh(.2); assert.equal(hud.alert.node.active,false);
});

test('settings restore music, effects, mute and quality; returning to upgrade preserves the playing track', () => {
    const { SettingsOptions }=require('../assets/scripts/UI/SettingsOptions');
    const { GameAudioManager }=require('../assets/scripts/Core/GameAudioManager');
    const { DisplayPrefs }=require('../assets/scripts/Core/DisplayPrefs');
    director.addPersistRootNode=()=>{};
    const audio=new GameAudioManager();
    audio.musicSource={playing:false,plays:0,play(){this.playing=true;this.plays++;},stop(){this.playing=false;},pause(){this.playing=false;}};
    audio.mainMenuBgm={}; audio.battleBgm={}; audio.onLoad();
    const settings=new SettingsOptions();
    settings.music=new Component();settings.effects=new Component();settings.mute=new Button();settings.quality=new Button();
    settings.onEnable();
    settings.music.progress=.28;settings.music.node.emit('slide');
    settings.effects.progress=.43;settings.effects.node.emit('slide');
    settings.mute.node.emit('click');
    assert.equal(store.get('bc_audio_muted'),'1');
    assert.equal(store.get('bc_music_volume'),'0.28');
    assert.equal(store.get('bc_sfx_volume'),'0.43');
    settings.quality.node.emit('click');assert.equal(store.get('bc_simple_effects'),'1');
    settings.mute.node.emit('click');audio.playMainMenuMusic();audio.playUpgradeMusic();
    assert.equal(audio.musicSource.plays,1);
    audio.playBattleMusic();audio.playMainMenuMusic();assert.equal(audio.musicSource.plays,3);
    settings.onDisable();assert.equal(settings.music.node.handlers.length,0);
    DisplayPrefs.reduced=undefined;assert.equal(DisplayPrefs.simple,true);
    audio.onDestroy();
});

test('serialized training layout supports guard capture, scripted raid, rally and victory under actor updates', () => {
    const { readFileSync } = require('node:fs');
    const data = JSON.parse(readFileSync(require('node:path').join(__dirname,'../assets/Scene/TutorialScene.scene')));
    const record = data.find(x => x.unitPrefabs);
    const get = ref => data[ref.__id__];
    const { TrainingMission } = require('../assets/scripts/Battle/TrainingMission');
    const { ResourcePointMonsterController } = require('../assets/scripts/Battle/ResourcePointMonsterController');
    const { MonsterActor } = require('../assets/scripts/Battle/MonsterActor');
    const c = new BattleSceneController();
    const world = new Node();
    c.unitsRoot = new Node(); world.addChild(c.unitsRoot);
    c.training = new TrainingMission(); c.training.onEnable();
    const place = (actor, props) => {
        const loc = get(props.node)._lpos;
        actor.node.setPosition(loc.x,loc.y,0);
        world.addChild(actor.node);
        for (const key of ['actorId','owner','currentHp','maxHp','captureHpAfterOccupied'])
            actor[key] = props[key];
        return actor;
    };
    c.bases = record.bases.map(ref => {
        const props = get(ref), base = place(new BaseActor(),props);
        base.spawnPoints = props.spawnPoints.map(r => {
            const loc=get(r)._lpos, spawn=new Node();
            spawn.setPosition(loc.x,loc.y,0);base.node.addChild(spawn);return spawn;
        });
        return base;
    });
    const resource = place(new ResourcePointActor(),get(record.resourcePoints[0]));
    c.resourcePoints = [resource];
    const guards = new ResourcePointMonsterController();
    const guardConfig = data.find(x => x.monsterPrefab);
    guards.resourcePoint = resource;
    guards.monsters = Array.from({length:guardConfig.monsterCount},() => {
        const guard = new MonsterActor(); guard.initialize(guardConfig.monsterHp);return guard;
    });
    resource.getComponent = () => guards;
    for (const key of ['initialAiSpawnEachType','initialPlayerSpawnEachType','maxUnitsSafetyLimit']) c[key]=record[key];
    c.unitPrefabs = record.unitPrefabs.map(r => ({unitType:get(r).unitType,prefab:() => new UnitActor().node}));
    c.selectionSlots = [0,1,2,3].map(unitType => ({
        unitType, alive:0, setAliveCount(n){ this.alive=n; }, getSelectedCount(){ return this.alive; },
    }));
    c.resultPanel = new BattleResultPanelController();
    c.resultPanel.resultLabel = new Component();
    Save.load().tutorial.collected = Save.load().tutorial.upgraded = true;
    c.onLoad();
    assert.equal(c.allUnits.length,12);
    const [home,fort] = c.bases;
    const dt=1/30;
    function advance(seconds,until) {
        for (let i=0;i<seconds/dt && !until();i++) {
            c.update(dt);
            for (const u of c.allUnits.slice()) u.update(dt);
            for (const base of c.bases) base.update(dt);
            assert.ok(c.allUnits.length<=48);
        }
        assert.ok(until(),'expected training condition within '+seconds+' simulated seconds');
    }
    director.emit(TUTORIAL_EVENT,'pan'); director.emit(TUTORIAL_EVENT,'zoom');
    c.onTargetTapped(home); director.emit(TUTORIAL_EVENT,'slide');
    c.confirmAttackSelection(); c.onTargetTapped(resource);
    advance(90,() => resource.owner===1);
    assert.equal(guards.monsters.length,0);
    assert.equal(c.allUnits.filter(u => u.owner!==1).length,4);
    c.onTargetTapped(home);c.confirmAttackSelection();c.onTargetTapped(home);
    c.onTargetTapped(home);c.confirmAttackSelection();c.onTargetTapped(fort);
    advance(180,() => !c.round.running);
    assert.equal(c.resultPanel.resultLabel.string,'胜利');
    assert.equal(Save.getGold(),1400);
    c.training.onDisable();c.onDestroy();
});
