import { TrainingMission } from './TrainingMission';
import { settlement, RESOURCE_CAP, TRAINING_GOLD } from '../Core/BattleEconomy';
import { UnitGrid } from './UnitGrid';
import { BattleRound, BattleResult, RESULT_TITLE } from '../Core/BattleRound';
import { _decorator, Button, Component, director, Enum, instantiate, Label, Node, Prefab, randomRange, Vec3 } from 'cc';
import { BattleDifficulty, BuildingType, OwnerType, PLAYER_OWNER, UnitType } from '../Core/GameTypes';
import { DIFFICULTY_AI_BONUS, DIFFICULTY_TIME_LIMIT, formatTime, getHeadquartersStats, getUnitProductionStats, UNIT_CONFIG } from '../Core/GameConfig';
import { GameSaveStore } from '../Core/GameSaveStore';
import { BattleRuntimeData } from '../Core/BattleRuntimeData';
import { SettingsPanelController } from '../UI/SettingsPanelController';
import { BaseActor } from './BaseActor';
import { BattleEvents } from './BattleEvents';
import { BattleTargetActor } from './BattleTargetActor';
import { ResourcePointActor } from './ResourcePointActor';
import { UnitActor } from './UnitActor';
import { UnitPrefabBinding } from './PrefabBindings';
import { UnitSelectionSlotView } from './UnitSelectionSlotView';
import { BattleResultPanelController } from './BattleResultPanelController';

import { TUTORIAL_EVENT } from '../Core/TutorialProgress';

const { ccclass, property } = _decorator;

interface ProducerRuntime {
    base: BaseActor;
    type: UnitType;
    originalOwner: OwnerType;
    owner: OwnerType;
    elapsed: number;
    cap: number;
    interval: number;
    batch: number;
}

@ccclass('BattleSceneController')
export class BattleSceneController extends Component {
    @property({ type: Enum(BattleDifficulty) })
    debugDifficulty: BattleDifficulty = BattleDifficulty.Easy;

    @property(Label)
    battleTitleLabel: Label | null = null;

    @property(Label)
    statusLineLabel: Label | null = null;

    @property(Label)
    targetHintLabel: Label | null = null;

    @property(Button)
    settingsButton: Button | null = null;

    @property(SettingsPanelController)
    settingsPanel: SettingsPanelController | null = null;

    @property(BattleResultPanelController)
    resultPanel: BattleResultPanelController | null = null;

    @property(Node)
    attackPanelRoot: Node | null = null;

    @property(Button)
    confirmAttackButton: Button | null = null;

    @property(Button)
    cancelAttackButton: Button | null = null;

    @property([UnitSelectionSlotView])
    selectionSlots: UnitSelectionSlotView[] = [];

    @property(Node)
    unitsRoot: Node | null = null;

    @property([BaseActor])
    bases: BaseActor[] = [];

    @property([ResourcePointActor])
    resourcePoints: ResourcePointActor[] = [];

    @property([UnitPrefabBinding])
    unitPrefabs: UnitPrefabBinding[] = [];

    @property
    initialPlayerSpawnEachType = 8;

    @property
    initialAiSpawnEachType = 5;

    @property
    aiThinkInterval = 8;

    @property
    maxUnitsSafetyLimit = 500;

    @property(TrainingMission) training: TrainingMission | null = null;
    @property(Button) cancelOrderButton: Button | null = null;

    @property(Button) retargetButton: Button | null = null;
    @property(Node) orderMarker: Node | null = null;
    private lastSquad: UnitActor[] = [];

    private difficulty: BattleDifficulty = BattleDifficulty.Easy;
    private elapsed = 0;
    private readonly round = new BattleRound();
    private producers: ProducerRuntime[] = [];
    private readonly grid = new UnitGrid<UnitActor>();
    private nextProducer = 0;
    private spawnSerial = 0;
    private readonly populations = new Map<string, number>();
    private allUnits: UnitActor[] = [];
    private selectedBase: BaseActor | null = null;
    private pendingSquad: UnitActor[] = [];
    private awaitingTarget = false;
    private readonly disbandAt = new Map<OwnerType, number>();
    private aiThinkTimer = 0;

    protected onLoad(): void {
        this.difficulty = BattleRuntimeData.consumeDifficulty(this.debugDifficulty);

        this.safeOn(this.retargetButton, this.retarget);
        this.safeOn(this.cancelOrderButton, this.closeAttackPanel);
        this.safeOn(this.settingsButton, this.openSettings);
        this.safeOn(this.confirmAttackButton, this.confirmAttackSelection);
        this.safeOn(this.cancelAttackButton, this.closeAttackPanel);

        director.on('battle/slide', this.updateSelectionHint, this);
        director.on(BattleEvents.TargetTapped, this.onTargetTapped, this);
        director.on(BattleEvents.TargetOwnerChanged, this.onTargetOwnerChanged, this);
        director.on(BattleEvents.UnitDead, this.onUnitDead, this);

        // 兼容战斗设置面板：如果面板未绑定，不影响士兵生成；如果已绑定，注入“结束本局”回调。
        this.settingsPanel?.setBattleMode(true, () => this.finishBattle(BattleResult.Forfeit));

        this.setAttackPanelVisible(false);
        this.setTargetHint(false);
        this.resultPanel?.hide();

        for (const actor of [...this.bases, ...this.resourcePoints]) actor.round = this.round;
        for (const base of this.bases) base.bindDefense(this.grid, this.unitsRoot);
        this.round.start();
        this.applyPlayerHeadquartersStats();
        this.prepareProducers();
        this.spawnInitialUnits();
        this.refreshHud();
    }

    protected onDestroy(): void {
        this.round.exit();
        this.settingsPanel?.setBattleMode(false);
        this.safeOff(this.retargetButton, this.retarget);
        this.safeOff(this.cancelOrderButton, this.closeAttackPanel);
        this.safeOff(this.settingsButton, this.openSettings);
        this.safeOff(this.confirmAttackButton, this.confirmAttackSelection);
        this.safeOff(this.cancelAttackButton, this.closeAttackPanel);

        director.off('battle/slide', this.updateSelectionHint, this);
        director.off(BattleEvents.TargetTapped, this.onTargetTapped, this);
        director.off(BattleEvents.TargetOwnerChanged, this.onTargetOwnerChanged, this);
        director.off(BattleEvents.UnitDead, this.onUnitDead, this);
    }

    protected update(deltaTime: number): void {
        if (!this.round.running) return;
        this.elapsed += deltaTime;
        this.round.stats.seconds = this.elapsed;
        for (const [owner, expiry] of this.disbandAt) {
            if (this.elapsed < expiry) continue;
            this.disbandAt.delete(owner);
            for (const unit of this.allUnits.filter(unit => unit.owner === owner)) unit.retire();
        }
        this.checkEndConditions();
        if (!this.round.running) return;

        this.runProduction(deltaTime);
        this.runAi(deltaTime);
        if (Math.ceil(this.elapsed) !== Math.ceil(this.elapsed - deltaTime)) this.refreshHud();
    }

    private safeOn(button: Button | null, handler: () => void): void {
        const node = button?.node;
        if (!node || !node.isValid) return;
        node.on(Button.EventType.CLICK, handler, this);
    }

    private safeOff(button: Button | null, handler: () => void): void {
        const node = button?.node;
        if (!node || !node.isValid) return;
        node.off(Button.EventType.CLICK, handler, this);
    }

    private applyPlayerHeadquartersStats(): void {
        const stats = getHeadquartersStats(GameSaveStore.getBuildingLevel(BuildingType.Headquarters));
        for (const base of this.bases) {
            if (base.owner !== PLAYER_OWNER) continue;
            base.maxHp = stats.maxHp;
            base.currentHp = stats.maxHp;
            base.attack = stats.attack;
            base.attackRange = stats.attackRange;
        }
    }

    private prepareProducers(): void {
        this.producers = [];
        for (const base of this.bases) {
            if (!base) continue;
            for (const type of [UnitType.Infantry, UnitType.Archer, UnitType.Heavy, UnitType.Cavalry]) {
                const producer = { base, type, originalOwner: base.owner, owner: base.owner,
                    elapsed: 0, interval: 0, cap: 0, batch: 0 };
                this.configureProducer(producer);
                this.producers.push(producer);
            }
        }
    }

    private configureProducer(p: ProducerRuntime): void {
        p.owner = p.base.owner;
        p.elapsed = 0;
        const player = p.owner === PLAYER_OWNER;
        const stats = getUnitProductionStats(p.type, player ? this.getPlayerCampLevel(p.type) : 1);
        const speed = player && p.originalOwner !== PLAYER_OWNER ? 0.6 : 1;
        p.interval = stats.interval * (player ? 1 : this.getAiProductionSlowFactor(p.type)) / speed;
        p.cap = stats.cap;
        p.batch = stats.batch;
    }

    private populationKey(baseId: string, owner: OwnerType, type: UnitType): string {
        return baseId + '/' + owner + '/' + type;
    }

    private spawnInitialUnits(): void {
        for (const base of this.bases) {
            if (!base || base.owner === OwnerType.Neutral) continue;
            const count = base.owner === PLAYER_OWNER ? this.initialPlayerSpawnEachType : this.initialAiSpawnEachType;
            for (const type of [UnitType.Infantry, UnitType.Archer, UnitType.Heavy, UnitType.Cavalry]) {
                for (let i = 0; i < count; i++) {
                    this.spawnUnit(base, base.owner, type);
                }
            }
        }
    }

    private runProduction(deltaTime: number): void {
        // Keep one batch ready at saturation. Resume after the last served lane.
        for (const p of this.producers) {
            if (p.base.owner !== p.owner) this.configureProducer(p);
            if (p.owner !== OwnerType.Neutral) p.elapsed = Math.min(p.interval, p.elapsed + deltaTime);
        }
        const start = this.nextProducer;
        for (let offset = 0; offset < this.producers.length; offset++) {
            const reserved = this.training && !this.training.raidLaunched ? this.training.raidSize : 0;
            const free = this.maxUnitsSafetyLimit - reserved - this.allUnits.length;
            if (free <= 0) break;
            const index = (start + offset) % this.producers.length;
            const p = this.producers[index];
            if (this.training && p.owner !== PLAYER_OWNER) continue;
            if (p.owner === OwnerType.Neutral || !p.base.isAlive() || p.elapsed < p.interval) continue;
            const key = this.populationKey(p.base.actorId || p.base.node.uuid, p.owner, p.type);
            const count = this.populations.get(key) || 0;
            const batch = Math.min(p.batch, p.cap - count, free);
            if (batch <= 0) continue;
            p.elapsed = 0;
            for (let i = 0; i < batch; i++) this.spawnUnit(p.base, p.owner, p.type);
            this.nextProducer = (index + 1) % this.producers.length;
        }
    }

    private runAi(deltaTime: number): void {
        if (this.training) return;
        this.aiThinkTimer += deltaTime;
        if (this.aiThinkTimer < this.aiThinkInterval) return;
        this.aiThinkTimer = 0;

        const aiOwners = this.getAliveAiOwners();
        for (const owner of aiOwners) {
            const target = this.chooseAiTarget(owner);
            if (!target) continue;
            const squad = this.allUnits.filter(unit => unit.isAlive() && unit.owner === owner).slice(0, 18);
            for (const unit of squad) {
                unit.setTarget(target);
            }
        }
    }

    private chooseAiTarget(owner: OwnerType): BattleTargetActor | null {
        const candidates: BattleTargetActor[] = [];
        if (this.difficulty === BattleDifficulty.Easy) {
            candidates.push(...this.resourcePoints.filter(point => point && point.canBeTargetedBy(owner)));
        } else if (this.difficulty === BattleDifficulty.Normal) {
            candidates.push(...this.resourcePoints.filter(point => point && point.canBeTargetedBy(owner)));
            candidates.push(...this.bases.filter(base => base && base.canBeTargetedBy(owner)));
        } else {
            candidates.push(...this.bases.filter(base => base && base.canBeTargetedBy(owner)));
            const playerBase = this.bases.find(base => base && base.owner === PLAYER_OWNER);
            if (playerBase) candidates.push(playerBase, playerBase);
        }

        if (candidates.length === 0) return null;
        return candidates[Math.floor(randomRange(0, candidates.length))];
    }

    private spawnUnit(base: BaseActor, owner: OwnerType, type: UnitType): UnitActor | null {
        if (this.allUnits.length >= this.maxUnitsSafetyLimit) return null;
        const prefab = this.getUnitPrefab(type);
        if (!prefab || !this.unitsRoot) return null;

        const unitNode = instantiate(prefab);
        this.unitsRoot.addChild(unitNode);

        const spawnIndex = Math.floor(randomRange(0, Math.max(1, base.spawnPoints.length)));
        const spawn = base.getSpawnPoint(spawnIndex) || base.node;
        const pos = this.unitsRoot.inverseTransformPoint(new Vec3(), spawn.worldPosition);
        unitNode.setPosition(pos.x + randomRange(-16, 16), pos.y + randomRange(-16, 16), pos.z);

        const unit = unitNode.getComponent(UnitActor);
        if (!unit) {
            console.error('[BattleSceneController] Unit Prefab root must have UnitActor component.');
            unitNode.destroy();
            return null;
        }

        const statMultiplier = owner === PLAYER_OWNER ? 1 : DIFFICULTY_AI_BONUS[this.difficulty];
        const sourceId = base.actorId || base.node.uuid;
        unit.initialize(owner, type, statMultiplier, sourceId, this.grid, this.round, this.spawnSerial++);
        const key = this.populationKey(sourceId, owner, type);
        this.populations.set(key, (this.populations.get(key) || 0) + 1);
        this.allUnits.push(unit);
        return unit;
    }

    private getUnitPrefab(type: UnitType): Prefab | null {
        const binding = this.unitPrefabs.find(item => item.unitType === type);
        return binding?.prefab || null;
    }

    private onTargetTapped(target: BattleTargetActor): void {
        if (!this.round.running) return;

        if (this.awaitingTarget) {
            this.issueAttackOrder(target);
            return;
        }

        const base = target as BaseActor;
        if (base && this.bases.includes(base) && base.owner === PLAYER_OWNER) {
            this.openAttackPanel(base);
        }
    }

    private openAttackPanel(base: BaseActor): void {
        if (this.training && !this.training.canSelect) return;
        this.selectedBase = base;
        this.markTarget(base);
        for (const slot of this.selectionSlots) {
            slot.setAliveCount(this.countUnits(PLAYER_OWNER, slot.unitType));
        }
        this.setAttackPanelVisible(true);
        director.emit(TUTORIAL_EVENT, 'panel');
        this.updateSelectionHint();
    }

    private confirmAttackSelection(): void {
        if (!this.round.running || this.selectedBase?.owner !== PLAYER_OWNER) return;

        if (this.training && !this.training.canConfirm) return;
        this.pendingSquad = [];
        const baseWorld = this.selectedBase.node.worldPosition;
        for (const slot of this.selectionSlots) {
            const count = slot.getSelectedCount();
            if (count <= 0) continue;
            const units = this.allUnits
                .filter(unit => unit.isAlive() && unit.owner === PLAYER_OWNER && unit.unitType === slot.unitType)
                .sort((a, b) => Vec3.distance(a.node.worldPosition, baseWorld) - Vec3.distance(b.node.worldPosition, baseWorld))
                .slice(0, count);
            this.pendingSquad.push(...units);
        }

        if (!this.pendingSquad.length) {
            this.setTargetHint(true, '至少选择一名士兵');
            return;
        }
        this.setAttackPanelVisible(false);
        this.awaitingTarget = true;
        this.setTargetHint(this.awaitingTarget);
        director.emit(TUTORIAL_EVENT, this.awaitingTarget ? 'dispatch' : 'cancel');
    }

    private issueAttackOrder(target: BattleTargetActor): void {
        if (!this.round.running || !this.awaitingTarget) return;
        this.pendingSquad = this.pendingSquad.filter(unit => unit.isAlive());
        if (!this.pendingSquad.length) {
            this.closeAttackPanel();
            return;
        }

        const order = target.owner === PLAYER_OWNER ? 'rally' :
            this.resourcePoints.includes(target as ResourcePointActor) ? 'resourceOrder' : 'enemyOrder';
        if (this.training && !this.training.allows(order)) {
            this.setTargetHint(true, '请选择训练提示标出的目标，也可取消重新选兵');
            return;
        }
        const friendlyBase = target.node.getComponent(BaseActor);
        if (friendlyBase && friendlyBase.owner === PLAYER_OWNER) {
            this.lastSquad = this.pendingSquad;
            this.markTarget(target);
            const rallyWorld = friendlyBase.getRallyWorldPosition();
            for (const unit of this.pendingSquad) {
                if (unit.isAlive()) unit.setMoveDestination(rallyWorld);
            }
            director.emit(TUTORIAL_EVENT, 'rally');
            this.pendingSquad = [];
            this.awaitingTarget = false;
            this.setTargetHint(true, '回防指令已送达 · 点基地可重新调度');
            return;
        }

        if (!target.canBeTargetedBy(PLAYER_OWNER)) {
            this.setTargetHint(true, '不能攻击自己的目标；可点击己方基地回防，或点击敌方/中立目标进攻');
            return;
        }

        this.lastSquad = this.pendingSquad;
        this.markTarget(target);
        for (const unit of this.pendingSquad) {
            if (unit.isAlive()) unit.setTarget(target);
        }
        director.emit(TUTORIAL_EVENT, order);
        this.pendingSquad = [];
        this.awaitingTarget = false;
        this.setTargetHint(true, '进攻指令已送达 · 点基地可重新调度');
    }

    private markTarget(target: BattleTargetActor): void {
        const marker = this.orderMarker;
        if (!marker?.parent) return;
        const point = marker.parent.inverseTransformPoint(new Vec3(), target.node.worldPosition);
        marker.setPosition(point.x, point.y + 70, point.z);
        marker.active = true;
    }

    private retarget(): void {
        if (!this.round.running || this.training) return;
        this.pendingSquad = this.lastSquad.filter(unit => unit.isAlive());
        this.lastSquad = this.pendingSquad;
        this.awaitingTarget = this.pendingSquad.length > 0;
        this.setTargetHint(true, this.awaitingTarget ? '重新选择目标 · ' + this.pendingSquad.length + ' 人' : '原部队已阵亡，请从基地重新选兵');
    }

    private closeAttackPanel(): void {
        director.emit(TUTORIAL_EVENT, 'cancel');
        if (this.orderMarker) this.orderMarker.active = false;
        this.selectedBase = null;
        this.pendingSquad = [];
        this.awaitingTarget = false;
        this.setAttackPanelVisible(false);
        this.setTargetHint(false);
    }

    private onTargetOwnerChanged(target: BattleTargetActor): void {
        if (!this.round.running) return;
        if (this.resourcePoints.includes(target as ResourcePointActor) && target.owner === PLAYER_OWNER) {
            this.round.stats.resources.add(target.node.uuid);
            if (this.training?.lesson.next === 'capture' && !this.training.raidLaunched) {
                const home = this.bases.find(base => base.owner === PLAYER_OWNER);
                const fort = this.bases.find(base => base.owner !== PLAYER_OWNER);
                if (home && fort) {
                    this.training.raidLaunched = true;
                    for (let i = 0; i < this.training.raidSize; i++) {
                        this.spawnUnit(fort, fort.owner, i % 4)?.setTarget(home);
                    }
                }
            }
            director.emit(TUTORIAL_EVENT, 'capture');
            if (!this.awaitingTarget) this.setTargetHint(true, '资源点已占领 · 本局结算倍率提高');
        }
        if (this.bases.includes(target as BaseActor)) {
            if (target.owner === PLAYER_OWNER) this.round.stats.bases.add(target.node.uuid);
            for (const owner of new Set(this.allUnits.map(unit => unit.owner))) {
                if (this.bases.some(b => b.owner === owner)) this.disbandAt.delete(owner);
                else if (!this.disbandAt.has(owner)) this.disbandAt.set(owner, this.elapsed + 30);
            }
            for (const p of this.producers) {
                if (p.base === target) this.configureProducer(p);
            }
            if (target === this.selectedBase && target.owner !== PLAYER_OWNER) this.closeAttackPanel();
            this.checkEndConditions();
        }
        this.refreshHud();
    }

    private onUnitDead(unit: UnitActor): void {
        const index = this.allUnits.indexOf(unit);
        if (index < 0) return;
        this.allUnits.splice(index, 1);
        const key = this.populationKey(unit.sourceBaseId, unit.owner, unit.unitType);
        this.populations.set(key, Math.max(0, (this.populations.get(key) || 0) - 1));
        this.refreshHud();
    }

    private refreshHud(): void {
        if (!this.round.running) return;

        const timeLimit = DIFFICULTY_TIME_LIMIT[this.difficulty];
        if (this.battleTitleLabel) this.battleTitleLabel.string = '战斗中';
        if (this.statusLineLabel) {
            const playerAlive = this.allUnits.filter(unit => unit.isAlive() && unit.owner === PLAYER_OWNER).length;
            const multiplier = Math.min(RESOURCE_CAP[this.difficulty], this.getPlayerResourceMultiplier());
            this.statusLineLabel.string = `时间 ${formatTime(timeLimit - this.elapsed)}  存活士兵 ${playerAlive}  资源倍率 +${multiplier.toFixed(2)}`;
        }
    }

    private checkEndConditions(): void {
        const timeLimit = DIFFICULTY_TIME_LIMIT[this.difficulty];
        const playerHasBase = this.bases.some(base => base && base.owner === PLAYER_OWNER && base.isAlive());
        const enemyHasBase = this.bases.some(base => base && base.owner !== OwnerType.Neutral && base.owner !== PLAYER_OWNER && base.isAlive());

        if (!playerHasBase) {
            this.finishBattle(BattleResult.Defeat);
            return;
        }

        if (!enemyHasBase) {
            this.finishBattle(BattleResult.Victory);
            return;
        }

        if (this.elapsed >= timeLimit) {
            this.finishBattle(BattleResult.Timeout);
        }
    }

    private finishBattle(result: BattleResult): void {
        if (!this.round.settle()) return;
        this.awaitingTarget = false;
        if (this.orderMarker) this.orderMarker.active = false;
        const stats = this.round.stats;
        const reward = settlement(this.difficulty, result, this.getPlayerResourceMultiplier(),
            stats.seconds, stats.damage, stats.captures);
        if (this.training) {
            reward.base = result === BattleResult.Victory && this.training.finish() ? TRAINING_GOLD : 0;
            reward.bonus = reward.multiplier = 0;
            reward.total = reward.base;
        } else if (reward.total > 0) GameSaveStore.addGold(reward.total);
        this.settingsPanel?.hide();
        if (this.battleTitleLabel) this.battleTitleLabel.string = RESULT_TITLE[result];
        this.setAttackPanelVisible(false);
        this.setTargetHint(false);

        director.emit(TUTORIAL_EVENT, 'result', result);
        if (this.resultPanel) {
            this.resultPanel.show(result, reward, stats, !!this.training);
        } else {
            console.warn('[BattleSceneController] 没有绑定 Result Panel，无法显示结算面板。');
        }
    }

    private getPlayerResourceMultiplier(): number {
        return this.resourcePoints
            .filter(point => point && point.owner === PLAYER_OWNER)
            .reduce((sum, point) => sum + point.getMultiplier(), 0);
    }

    private countUnits(owner: OwnerType, type?: UnitType): number {
        return this.allUnits.filter(unit => unit.isAlive() && unit.owner === owner && (type === undefined || unit.unitType === type)).length;
    }

    private getAliveAiOwners(): OwnerType[] {
        const set: OwnerType[] = [];
        for (const base of this.bases) {
            if (!base || base.owner === OwnerType.Neutral || base.owner === PLAYER_OWNER) continue;
            if (!set.includes(base.owner)) set.push(base.owner);
        }
        return set;
    }

    private getPlayerCampLevel(type: UnitType): number {
        switch (type) {
            case UnitType.Infantry: return GameSaveStore.getBuildingLevel(BuildingType.InfantryCamp);
            case UnitType.Archer: return GameSaveStore.getBuildingLevel(BuildingType.ArcherCamp);
            case UnitType.Heavy: return GameSaveStore.getBuildingLevel(BuildingType.HeavyCamp);
            case UnitType.Cavalry: return GameSaveStore.getBuildingLevel(BuildingType.CavalryCamp);
            default: return 1;
        }
    }

    private getAiProductionSlowFactor(type: UnitType): number {
        const playerBaseInterval = UNIT_CONFIG[type].baseProductionInterval;
        const aiBaseInterval = type === UnitType.Infantry ? 1.2 : type === UnitType.Archer ? 1.4 : type === UnitType.Heavy ? 1.8 : 2.0;
        const difficultyBoost = this.difficulty === BattleDifficulty.Hard ? 0.85 : this.difficulty === BattleDifficulty.Normal ? 0.95 : 1;
        return (aiBaseInterval / playerBaseInterval) * difficultyBoost;
    }

    private setAttackPanelVisible(visible: boolean): void {
        if (this.attackPanelRoot) this.attackPanelRoot.active = visible;
    }

    private updateSelectionHint(): void {
        if (!this.attackPanelRoot?.active) return;
        const total = this.selectionSlots.reduce((sum, slot) => sum + slot.getSelectedCount(), 0);
        this.setTargetHint(true, '已选 ' + (this.selectedBase?.actorId || '基地') + ' · ' + total + ' 人，确认后点目标');
    }

    private setTargetHint(visible: boolean, text = '请选择目标：AI 基地、资源点，或己方基地回防'): void {
        if (this.retargetButton) this.retargetButton.node.active = this.round.running && !this.training &&
            !this.awaitingTarget && !this.attackPanelRoot?.active && this.lastSquad.length > 0;
        if (this.cancelOrderButton) this.cancelOrderButton.node.active = visible && this.awaitingTarget;
        if (!this.targetHintLabel) return;
        this.targetHintLabel.node.active = visible;
        this.targetHintLabel.string = text;
    }

    private openSettings(): void {
        if (this.round.running) this.settingsPanel?.show();
    }
}
