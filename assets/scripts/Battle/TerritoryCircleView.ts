import { tween, Tween } from 'cc';
import { DisplayPrefs } from '../Core/DisplayPrefs';
import { _decorator, Color, Component, Node, Sprite, UITransform } from 'cc';
import { OwnerType } from '../Core/GameTypes';
import { BattleTargetActor } from './BattleTargetActor';

const { ccclass, property } = _decorator;

@ccclass('TerritoryCircleView')
export class TerritoryCircleView extends Component {
    @property(Node)
    targetNode: Node | null = null;

    @property(Sprite)
    circleSprite: Sprite | null = null;

    @property
    radius = 200;

    @property
    followTarget = true;

    private targetActor: BattleTargetActor | null = null;
    private lastOwner: OwnerType | null = null;

    protected start(): void {
        if (this.targetNode) {
            this.targetActor = this.targetNode.getComponent(BattleTargetActor);
        }

        const transform = this.node.getComponent(UITransform);
        if (transform) {
            const diameter = this.radius * 2;
            transform.setContentSize(diameter, diameter);
        }

        if (!this.circleSprite) {
            this.circleSprite = this.getComponent(Sprite);
        }

        this.updatePosition();
        this.refreshColor(true);
    }

    protected update(): void {
        this.updatePosition();
        this.refreshColor(false);
    }

    private updatePosition(): void {
        if (!this.followTarget || !this.targetNode) return;
        this.node.setWorldPosition(this.targetNode.worldPosition);
    }

    private refreshColor(force: boolean): void {
        if (!this.circleSprite || !this.targetActor) return;

        if (!force && this.lastOwner === this.targetActor.owner) return;

        this.lastOwner = this.targetActor.owner;
        const color = this.getOwnerColor(this.targetActor.owner);
        Tween.stopAllByTarget(this.circleSprite);
        if (force || DisplayPrefs.simple) this.circleSprite.color = color;
        else {
            this.circleSprite.color = new Color(color.r, color.g, color.b, 205);
            tween(this.circleSprite).to(0.45, { color }).start();
        }
    }

    private getOwnerColor(owner: OwnerType): Color {
        switch (owner) {
            case OwnerType.Player:
                return new Color(255, 55, 55, 80);
            case OwnerType.EnemyBlue:
                return new Color(45, 130, 255, 80);
            case OwnerType.EnemyPurple:
                return new Color(155, 80, 255, 80);
            case OwnerType.EnemyOrange:
                return new Color(255, 150, 40, 80);
            case OwnerType.EnemyGreen:
                return new Color(60, 210, 110, 80);
            case OwnerType.EnemyYellow:
                return new Color(255, 220, 60, 80);
            case OwnerType.EnemyCyan:
                return new Color(45, 220, 220, 80);
            case OwnerType.EnemyPink:
                return new Color(255, 100, 190, 80);
            case OwnerType.Neutral:
            default:
                return new Color(150, 150, 150, 65);
        }
    }
}
