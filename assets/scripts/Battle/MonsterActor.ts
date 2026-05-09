import { _decorator, Component, Label } from 'cc';
import { OwnerType } from '../Core/GameTypes';

const { ccclass, property } = _decorator;

@ccclass('MonsterActor')
export class MonsterActor extends Component {
    @property
    maxHp = 60;

    @property
    currentHp = 60;

    @property(Label)
    hpLabel: Label | null = null;

    owner: OwnerType = OwnerType.Neutral;

    private dead = false;

    protected onLoad(): void {
        if (this.currentHp <= 0) {
            this.currentHp = this.maxHp;
        }
        this.refreshView();
    }

    initialize(maxHp: number): void {
        this.maxHp = Math.max(1, Math.floor(maxHp));
        this.currentHp = this.maxHp;
        this.dead = false;
        this.node.active = true;
        this.refreshView();
    }

    isAlive(): boolean {
        return !this.dead && this.currentHp > 0 && this.node.isValid && this.node.activeInHierarchy;
    }

    takeDamage(amount: number): boolean {
        if (this.dead) return false;

        this.currentHp = Math.max(0, this.currentHp - Math.max(0, amount));
        this.refreshView();

        if (this.currentHp <= 0) {
            this.dead = true;
            this.node.active = false;
            return true;
        }

        return false;
    }

    private refreshView(): void {
        if (this.hpLabel) {
            this.hpLabel.string = `${Math.ceil(this.currentHp)}/${this.maxHp}`;
        }
    }
}
