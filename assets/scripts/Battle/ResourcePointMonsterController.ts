import { _decorator, Component, instantiate, Node, Prefab, randomRange } from 'cc';
import { OwnerType } from '../Core/GameTypes';
import { MonsterActor } from './MonsterActor';
import { ResourcePointActor } from './ResourcePointActor';

const { ccclass, property } = _decorator;

@ccclass('ResourcePointMonsterController')
export class ResourcePointMonsterController extends Component {
    @property(Prefab)
    monsterPrefab: Prefab | null = null;

    @property(Node)
    monsterRoot: Node | null = null;

    @property
    monsterCount = 6;

    @property
    monsterHp = 60;

    @property
    spawnRadius = 150;

    @property
    occupyWhenAllDead = true;

    private monsters: MonsterActor[] = [];
    private resourcePoint: ResourcePointActor | null = null;
    private spawnedOnce = false;

    protected start(): void {
        this.resourcePoint = this.getComponent(ResourcePointActor);

        if (!this.resourcePoint) {
            console.warn('[ResourcePointMonsterController] 当前节点没有 ResourcePointActor：', this.node.name);
            return;
        }

        if (this.resourcePoint.round?.running && this.resourcePoint.owner === OwnerType.Neutral) {
            this.spawnMonsters();
        }
    }

    hasAliveMonsters(): boolean {
        return this.monsters.some(monster => monster && monster.isAlive());
    }

    applyDamageToMonster(amount: number, attackerOwner: OwnerType): boolean {
        if (!this.resourcePoint?.round?.running) return false;
        const monster = this.monsters.find(item => item && item.isAlive());

        if (!monster) {
            return false;
        }

        if (attackerOwner === OwnerType.Player) this.resourcePoint.round.stats.hit(amount, monster.currentHp);
        monster.takeDamage(amount);

        if (!this.hasAliveMonsters() && this.occupyWhenAllDead && this.resourcePoint) {
            this.clearMonsters();
            this.resourcePoint.occupy(attackerOwner);
        }

        return true;
    }

    clearMonsters(): void {
        for (const monster of this.monsters) {
            if (monster && monster.node && monster.node.isValid) {
                monster.node.destroy();
            }
        }
        this.monsters.length = 0;
    }

    private spawnMonsters(): void {
        if (this.spawnedOnce) return;
        this.spawnedOnce = true;

        if (!this.monsterPrefab) {
            console.warn('[ResourcePointMonsterController] 没有绑定野怪 Prefab：', this.node.name);
            return;
        }

        const root = this.monsterRoot || this.node;

        for (let i = 0; i < this.monsterCount; i++) {
            const monsterNode = instantiate(this.monsterPrefab);
            root.addChild(monsterNode);

            const angle = (Math.PI * 2 * i) / Math.max(1, this.monsterCount);
            const radius = this.spawnRadius + randomRange(-20, 20);
            monsterNode.setPosition(
                Math.cos(angle) * radius,
                Math.sin(angle) * radius,
                0,
            );

            const monster = monsterNode.getComponent(MonsterActor);
            if (!monster) {
                console.warn('[ResourcePointMonsterController] 野怪 Prefab 根节点没有 MonsterActor：', monsterNode.name);
                monsterNode.destroy();
                continue;
            }

            monster.initialize(this.monsterHp);
            this.monsters.push(monster);
        }
    }
}
