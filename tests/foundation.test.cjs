const test = require('node:test');
const assert = require('node:assert/strict');
const { cc, store } = require('./source-runtime.cjs');
const { GameSaveStore: Save } = require('../assets/scripts/Core/GameSaveStore');
const { battleReward } = require('../assets/scripts/Core/BattleEconomy');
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
                assert.equal(battleReward(d,outcome,resource),
                    Math.floor(rewards[i]*(1+Math.min(caps[d],Math.max(0,resource))*factor)));
            }
        }
        assert.equal(battleReward(d,'Forfeit',999),0);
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

for (const [result,title,reward] of [['Victory','胜利',1200],['Defeat','失败',150],['Timeout','时间结束',450],['Forfeit','主动撤退',0]]) {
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
        c.resultPanel.show(result,reward);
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
    const easy = guide('BattleScene_Easy');
    c.selectionSlots = [{unitType:0,setAliveCount() {},getSelectedCount() { return 1; }}];
    c.onTargetTapped(c.bases[0]);
    assert.match(easy.hint.string,/滑条/);
    c.confirmAttackSelection();
    assert.match(easy.hint.string,/中立/);
    c.onTargetTapped(c.resourcePoints[0]);
    c.resourcePoints[0].occupy(1);
    assert.match(easy.hint.string,/倍率/);
    c.onTargetTapped(c.bases[0]); c.confirmAttackSelection(); c.onTargetTapped(c.bases[0]);
    assert.match(easy.hint.string,/回防指令/);
    for (const b of c.bases.slice(1)) b.occupy(1);
    assert.match(easy.hint.string,/金币已入账/);
    Save.data = null;
    assert.equal(Save.load().tutorial.status,'complete');
    easy.onDisable();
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
