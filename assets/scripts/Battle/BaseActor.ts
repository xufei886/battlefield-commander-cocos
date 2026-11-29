import { _decorator, Node, randomRange, Vec3 } from 'cc';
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

    private damagedTimer = 0;

    protected update(deltaTime: number): void {
        if (!this.round?.running || this.currentHp <= 0 || this.currentHp >= this.maxHp) return;

        this.damagedTimer += deltaTime;
        if (this.damagedTimer < this.regenDelay) return;

        this.currentHp = Math.min(this.maxHp, this.currentHp + this.maxHp * this.regenPercentPerSecond * deltaTime);
        this.refreshView();
    }

    takeDamage(amount: number, attackerOwner: OwnerType): void {
        this.damagedTimer = 0;
        super.takeDamage(amount, attackerOwner);
    }

    getSpawnPoint(index: number): Node | null {
        if (this.spawnPoints.length === 0) return null;
        return this.spawnPoints[index % this.spawnPoints.length];
    }

    getSpawnWorldPosition(index: number, jitter = 16): Vec3 {
        const spawnPoint = this.getSpawnPoint(index);

        if (spawnPoint) {
            const world = spawnPoint.worldPosition.clone();
            world.x += randomRange(-jitter, jitter);
            world.y += randomRange(-jitter, jitter);
            return world;
        }

        const fallback = this.node.worldPosition.clone();
        fallback.x += randomRange(-48, 48);
        fallback.y += randomRange(-48, 48);
        return fallback;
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
