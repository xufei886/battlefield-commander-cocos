import { UnitGrid } from './UnitGrid';
import { BattleRound } from '../Core/BattleRound';
import { _decorator, Component, director, Enum, Label, Node, Vec3 } from 'cc';
import { OwnerType, UnitType } from '../Core/GameTypes';
import { UNIT_CONFIG } from '../Core/GameConfig';
import { BattleEvents } from './BattleEvents';
import { BattleTargetActor } from './BattleTargetActor';
import { OwnerVisualBinding } from './OwnerVisualBinding';

const { ccclass, property } = _decorator;

const tempMoveDir = new Vec3();
const tempSeparation = new Vec3();
const tempNextPos = new Vec3();
const tempDelta = new Vec3();
const maxCollisionRadius = Math.max(...Object.values(UNIT_CONFIG).map(config => config.radius));

@ccclass('UnitActor')
export class UnitActor extends Component {
    sourceBaseId = '';
    private grid: UnitGrid<UnitActor> | null = null;
    private round: BattleRound | null = null;

    @property({ type: Enum(UnitType) })
    unitType: UnitType = UnitType.Infantry;

    @property({ type: Enum(OwnerType) })
    owner: OwnerType = OwnerType.Player;

    @property
    maxHp = 100;

    @property
    currentHp = 100;

    @property
    attack = 10;

    @property
    attackInterval = 0.5;

    @property
    attackRange = 30;

    @property
    moveSpeed = 120;

    @property
    collisionRadius = 12;

    @property({ tooltip: '是否启用软体积碰撞。开启后单位会自动避让附近单位，避免完全重叠。' })
    enableSoftCollision = true;

    @property({ tooltip: '体积碰撞的额外检测倍率。1.0 表示半径刚好相切，1.15 会更早开始避让。' })
    avoidanceRadiusMultiplier = 1.15;

    @property({ tooltip: '避让力度。越大越不容易堆叠，但过大会抖。推荐 0.8~1.4。' })
    avoidanceStrength = 1.0;

    @property({ tooltip: '没有目标时是否也轻微散开，避免出生后堆成一坨。' })
    separateWhenIdle = true;

    @property({ tooltip: '是否启用攻击范围内自动停下打敌方单位。' })
    autoAttackUnitsInRange = true;

    @property({ tooltip: '自动索敌范围倍率。1 表示只在自身攻击范围内索敌。' })
    autoAttackRangeMultiplier = 1.0;

    @property(Label)
    countLabel: Label | null = null;

    @property(Node)
    hpFill: Node | null = null;

    @property(Node)
    selectionRing: Node | null = null;

    @property([OwnerVisualBinding])
    ownerVisuals: OwnerVisualBinding[] = [];

    private target: BattleTargetActor | null = null;
    private moveDestination: Vec3 | null = null;
    private idleFrame = 0;
    private idleElapsed = 0;
    private attackTimer = 0;
    private alive = true;

    protected onLoad(): void {
        this.applyDefaultStatsIfNeeded();
        this.refreshView();
    }

    protected onEnable(): void {
        this.indexPosition();
    }

    protected onDisable(): void {
        this.unregisterActiveUnit();
    }

    protected onDestroy(): void {
        this.unregisterActiveUnit();
    }

    protected update(deltaTime: number): void {
        if (!this.alive || !this.round?.running) return;

        this.attackTimer += deltaTime;

        // 最高优先级：攻击范围内有敌方单位时，立刻停下攻击，不再边走边打。
        // 这样队伍行军时遇敌会自然停战，打完再继续执行原目标。
        if (this.autoAttackUnitsInRange) {
            const nearbyEnemy = this.findNearestHostileUnitInAttackRange();
            if (nearbyEnemy) {
                this.attackUnitAndStop(nearbyEnemy);
                return;
            }
        }

        // 原本的攻击建筑/资源点目标。
        if (this.target) {
            if (!this.target.isAlive() || !this.target.canBeTargetedBy(this.owner)) {
                this.clearTarget();
            } else {
                const position = this.node.position;
                const targetPosition = this.node.parent!.inverseTransformPoint(new Vec3(), this.target.getAttackWorldPosition());
                const distance = Vec3.distance(position, targetPosition);

                // 到达攻击范围内：停下攻击目标，不再移动。
                if (distance <= this.attackRange) {
                    this.attackBattleTargetAndStop();
                    return;
                }

                this.moveToward(targetPosition, deltaTime);
                return;
            }
        }

        // 没有攻击目标，但有回防/集结目的地：继续移动到该点。
        if (this.moveDestination) {
            const distance = Vec3.distance(this.node.position, this.moveDestination);
            const arriveDistance = Math.max(18, this.collisionRadius * 2.0);
            if (distance <= arriveDistance) {
                this.moveDestination = null;
                if (this.selectionRing) this.selectionRing.active = false;
            } else {
                this.moveToward(this.moveDestination, deltaTime);
                return;
            }
        }

        // 没有目标时也轻微散开，解决出生点堆叠。
        if (this.enableSoftCollision && this.separateWhenIdle) {
            this.idleElapsed += deltaTime;
            this.idleFrame = (this.idleFrame + 1) % 3;
            if (this.idleFrame === 0) {
                this.resolveIdleSeparation(this.idleElapsed);
                this.idleElapsed = 0;
            }
        }
    }

    initialize(owner: OwnerType, type: UnitType, statMultiplier: number, sourceBaseId: string,
               grid: UnitGrid<UnitActor>, round: BattleRound, spawnSerial: number): void {
        this.owner = owner;
        this.unitType = type;
        const cfg = UNIT_CONFIG[type];
        this.maxHp = Math.round(cfg.maxHp * statMultiplier);
        this.currentHp = this.maxHp;
        this.attack = Math.round(cfg.attack * statMultiplier);
        this.attackInterval = cfg.attackInterval;
        this.attackRange = cfg.attackRange;
        this.moveSpeed = cfg.moveSpeed;
        this.collisionRadius = cfg.radius;
        this.alive = true;
        this.attackTimer = this.attackInterval;

        this.sourceBaseId = sourceBaseId;
        this.grid = grid;
        this.idleFrame = spawnSerial % 3;
        this.round = round;
        this.indexPosition();
        this.refreshView();
    }

    setTarget(target: BattleTargetActor | null): void {
        this.target = target;
        if (target) {
            this.moveDestination = null;
        }
        if (this.selectionRing) this.selectionRing.active = !!target || !!this.moveDestination;
    }

    /** 移动到指定世界坐标，用于回防/集结到己方基地。 */
    setMoveDestination(worldPosition: Vec3 | null): void {
        this.target = null;
        this.moveDestination = worldPosition ? this.node.parent!.inverseTransformPoint(new Vec3(), worldPosition) : null;
        if (this.selectionRing) this.selectionRing.active = !!this.moveDestination;
    }

    clearTarget(): void {
        this.target = null;
        if (this.selectionRing) this.selectionRing.active = !!this.moveDestination;
    }

    isAlive(): boolean {
        return this.alive && this.currentHp > 0 && this.node?.isValid && this.node.activeInHierarchy;
    }

    takeDamage(amount: number, attacker?: OwnerType): void {
        if (!this.alive || !this.round?.running) return;
        if (attacker === OwnerType.Player && this.owner !== attacker) this.round.stats.hit(amount, this.currentHp);
        this.currentHp = Math.max(0, this.currentHp - Math.max(0, amount));
        if (this.currentHp <= 0) {
            this.die();
        } else {
            this.refreshView();
        }
    }

    retire(): void { this.die(); }

    private die(): void {
        if (!this.alive || !this.round?.running) return;

        this.alive = false;
        this.unregisterActiveUnit();
        this.node.active = false;
        director.emit(BattleEvents.UnitDead, this);
        this.node.destroy();
    }

    private unregisterActiveUnit(): void {
        this.grid?.remove(this);
    }

    private indexPosition(): void {
        const pos = this.node.position;
        this.grid?.update(this, pos.x, pos.y);
    }

    private attackUnitAndStop(enemy: UnitActor): void {
        if (!enemy.isAlive()) return;

        // 站桩攻击：不执行移动。
        if (this.attackTimer >= this.attackInterval) {
            this.attackTimer = 0;
            enemy.takeDamage(this.attack, this.owner);
        }
    }

    private attackBattleTargetAndStop(): void {
        if (!this.target) return;

        // 站桩攻击：不执行移动。
        if (this.attackTimer >= this.attackInterval) {
            this.attackTimer = 0;
            this.target.takeDamage(this.attack, this.owner);
        }
    }

    private moveToward(targetPosition: Vec3, deltaTime: number): void {
        const position = this.node.position;

        Vec3.subtract(tempMoveDir, targetPosition, position);
        tempMoveDir.z = 0;
        if (tempMoveDir.lengthSqr() <= 0.01) return;
        tempMoveDir.normalize();

        if (this.enableSoftCollision) {
            this.calculateSeparationVector(tempSeparation);
            if (tempSeparation.lengthSqr() > 0.0001) {
                tempSeparation.normalize();
                tempSeparation.multiplyScalar(this.avoidanceStrength);
                tempMoveDir.add(tempSeparation);
                tempMoveDir.normalize();
            }
        }

        Vec3.multiplyScalar(tempNextPos, tempMoveDir, this.moveSpeed * deltaTime);
        tempNextPos.add(position);
        this.node.setPosition(tempNextPos);
        this.indexPosition();
    }

    private resolveIdleSeparation(deltaTime: number): void {
        this.calculateSeparationVector(tempSeparation);
        if (tempSeparation.lengthSqr() <= 0.0001) return;

        tempSeparation.normalize();
        const position = this.node.position;
        const pushDistance = this.moveSpeed * 0.35 * this.avoidanceStrength * deltaTime;
        tempSeparation.multiplyScalar(pushDistance);
        tempSeparation.add(position);
        this.node.setPosition(tempSeparation);
        this.indexPosition();
    }

    private calculateSeparationVector(out: Vec3): Vec3 {
        out.set(0, 0, 0);

        const position = this.node.position;
        const radius = Math.max(1, (this.collisionRadius + maxCollisionRadius) * this.avoidanceRadiusMultiplier);
        const activeUnits = this.grid!.near(position.x, position.y, radius);

        for (const other of activeUnits) {
            if (other === this || !other.isAlive()) continue;

            const otherPosition = other.node.position;
            Vec3.subtract(tempDelta, position, otherPosition);
            tempDelta.z = 0;

            let distSq = tempDelta.lengthSqr();
            const minDistance = Math.max(1, (this.collisionRadius + other.collisionRadius) * this.avoidanceRadiusMultiplier);
            const minDistanceSq = minDistance * minDistance;

            if (distSq >= minDistanceSq) continue;

            if (distSq < 0.0001) {
                // 两个单位完全重叠时给一个稳定方向，避免 NaN 和原地抖。
                const sign = this.node.uuid > other.node.uuid ? 1 : -1;
                tempDelta.set(sign, 0.35 * sign, 0);
                distSq = tempDelta.lengthSqr();
            }

            const dist = Math.sqrt(distSq);
            const strength = (minDistance - dist) / minDistance;
            tempDelta.multiplyScalar(strength / Math.max(0.001, dist));
            out.add(tempDelta);
        }

        return out;
    }

    private findNearestHostileUnitInAttackRange(): UnitActor | null {
        let best: UnitActor | null = null;
        let bestDistSq = Number.POSITIVE_INFINITY;

        const position = this.node.position;
        const radius = Math.max(1, this.attackRange * this.autoAttackRangeMultiplier + maxCollisionRadius);
        const activeUnits = this.grid!.near(position.x, position.y, radius);

        for (const other of activeUnits) {
            if (other === this || !other.isAlive()) continue;
            if (!this.isHostileUnit(other)) continue;

            const effectiveRange = Math.max(1, this.attackRange * this.autoAttackRangeMultiplier + other.collisionRadius);
            const otherPosition = other.node.position;
            const dx = otherPosition.x - position.x;
            const dy = otherPosition.y - position.y;
            const distSq = dx * dx + dy * dy;

            if (distSq <= effectiveRange * effectiveRange && distSq < bestDistSq) {
                bestDistSq = distSq;
                best = other;
            }
        }

        return best;
    }

    private isHostileUnit(other: UnitActor): boolean {
        if (this.owner === OwnerType.Neutral || other.owner === OwnerType.Neutral) {
            return false;
        }
        return this.owner !== other.owner;
    }

    private applyDefaultStatsIfNeeded(): void {
        const cfg = UNIT_CONFIG[this.unitType];
        if (this.maxHp <= 0) this.maxHp = cfg.maxHp;
        if (this.currentHp <= 0) this.currentHp = this.maxHp;
        if (this.attack <= 0) this.attack = cfg.attack;
        if (this.attackInterval <= 0) this.attackInterval = cfg.attackInterval;
        if (this.attackRange <= 0) this.attackRange = cfg.attackRange;
        if (this.moveSpeed <= 0) this.moveSpeed = cfg.moveSpeed;
        if (this.collisionRadius <= 0) this.collisionRadius = cfg.radius;
    }

    private refreshView(): void {
        for (const binding of this.ownerVisuals) {
            if (binding.visualRoot) binding.visualRoot.active = binding.owner === this.owner;
        }

        if (this.hpFill) {
            const ratio = this.maxHp <= 0 ? 0 : Math.max(0, Math.min(1, this.currentHp / this.maxHp));
            this.hpFill.setScale(ratio, 1, 1);
        }
    }
}
