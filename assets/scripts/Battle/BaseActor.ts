import { director } from 'cc';
import { BattleEvents } from './BattleEvents';
import type { UnitGrid } from './UnitGrid';
import type { UnitActor } from './UnitActor';
import { _decorator, Node, Vec3 } from 'cc';
import { OwnerType } from '../Core/GameTypes';
import { BattleTargetActor } from './BattleTargetActor';

const { ccclass, property } = _decorator;

@ccclass('BaseActor')
export class BaseActor extends BattleTargetActor {
    @property
    attack = 0;

    @property
    attackRange = 0;

    @property
    regenDelay = 5;

    @property
    regenPercentPerSecond = 0.015;

    /** 单位出生点。每个基地都建议手动放 Spawn_0~Spawn_3 并拖进来。 */
    @property([Node])
    spawnPoints: Node[] = [];

    /**
     * 回防/集结点。玩家点己方基地或已占领基地时，部队会移动到这里。
     * 不绑也能用：会自动回退到 attackPoint、Spawn_0 或基地中心。
     */
    @property(Node)
    rallyPoint: Node | null = null;

    @property({ tooltip: '基地自动防守的攻击间隔（秒）' })
    attackInterval = 1;

    private attackTimer = 0;
    private nextAlert = 0;
    private damagedTimer = 0;
    private grid: UnitGrid<UnitActor> | null = null;
    private unitsRoot: Node | null = null;
    private readonly mapPosition = new Vec3();

    bindDefense(grid: UnitGrid<UnitActor>, unitsRoot: Node | null): void {
        this.grid = grid;
        this.unitsRoot = unitsRoot;
    }

    private defend(deltaTime: number): void {
        if (!this.grid || !this.unitsRoot || this.attack <= 0 || this.attackRange <= 0) return;
        this.attackTimer += deltaTime;
        if (this.attackTimer < Math.max(0.1, this.attackInterval)) return;
        this.attackTimer = 0;
        const center = this.unitsRoot.inverseTransformPoint(this.mapPosition, this.node.worldPosition);
        let target: UnitActor | null = null;
        let nearest = this.attackRange * this.attackRange;
        for (const unit of this.grid.near(center.x, center.y, this.attackRange)) {
            if (!unit.isAlive() || unit.owner === this.owner) continue;
            const pos = unit.node.position;
            const distance = (pos.x - center.x) ** 2 + (pos.y - center.y) ** 2;
            if (distance <= nearest) {
                nearest = distance;
                target = unit;
            }
        }
        target?.takeDamage(this.attack, this.owner);
    }

    protected update(deltaTime: number): void {
        if (!this.round?.running || this.currentHp <= 0) return;
        this.defend(deltaTime);
        if (this.currentHp >= this.maxHp) return;

        this.damagedTimer += deltaTime;
        if (this.damagedTimer < this.regenDelay) return;

        this.currentHp = Math.min(this.maxHp, this.currentHp + this.maxHp * this.regenPercentPerSecond * deltaTime);
        this.refreshView();
    }

    takeDamage(amount: number, attackerOwner: OwnerType): void {
        if (this.round?.running && amount > 0 && this.owner === OwnerType.Player &&
            attackerOwner !== this.owner && this.round.stats.seconds >= this.nextAlert) {
            this.nextAlert = this.round.stats.seconds + 2;
            director.emit(BattleEvents.BaseUnderAttack, this);
        }
        this.damagedTimer = 0;
        super.takeDamage(amount, attackerOwner);
    }

    getSpawnPoint(index: number): Node | null {
        if (this.spawnPoints.length === 0) return null;
        return this.spawnPoints[index % this.spawnPoints.length];
    }

    getRallyWorldPosition(): Vec3 {
        if (this.rallyPoint) return this.rallyPoint.worldPosition.clone();
        if (this.attackPoint) return this.attackPoint.worldPosition.clone();
        if (this.spawnPoints.length > 0 && this.spawnPoints[0]) return this.spawnPoints[0].worldPosition.clone();
        return this.node.worldPosition.clone();
    }

    protected onDefeated(attackerOwner: OwnerType): void {
        // 不销毁基地。改为换阵营，允许玩家和 AI 反复争夺。
        this.occupy(attackerOwner);
    }
}
