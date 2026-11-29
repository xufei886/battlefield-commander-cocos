import { _decorator, Enum } from 'cc';
import { OwnerType, ResourceType } from '../Core/GameTypes';
import { RESOURCE_MULTIPLIER } from '../Core/GameConfig';
import { BattleTargetActor } from './BattleTargetActor';
import { ResourcePointMonsterController } from './ResourcePointMonsterController';

const { ccclass, property } = _decorator;

@ccclass('ResourcePointActor')
export class ResourcePointActor extends BattleTargetActor {
    @property({ type: Enum(ResourceType) })
    resourceType: ResourceType = ResourceType.Plain;

    @property
    multiplierOverride = 0;

    getMultiplier(): number {
        return this.multiplierOverride > 0 ? this.multiplierOverride : RESOURCE_MULTIPLIER[this.resourceType];
    }

    canBeTargetedBy(attackerOwner: OwnerType): boolean {
        // 中立、AI 占领、玩家占领都可以被不同阵营重新攻打。
        return this.owner !== attackerOwner;
    }

    takeDamage(amount: number, attackerOwner: OwnerType): void {
        if (!this.round?.running || amount <= 0) return;
        if (!this.canBeTargetedBy(attackerOwner)) return;

        const monsterController = this.getComponent(ResourcePointMonsterController);
        if (monsterController && monsterController.hasAliveMonsters()) {
            monsterController.applyDamageToMonster(amount, attackerOwner);
            return;
        }

        super.takeDamage(amount, attackerOwner);
    }

    protected onDefeated(attackerOwner: OwnerType): void {
        // 不隐藏、不销毁资源点。改为换阵营，资源倍率实时归属新拥有者。
        this.getComponent(ResourcePointMonsterController)?.clearMonsters();
        this.occupy(attackerOwner);
    }
}
