import { mapGesture } from './BattleWorldCameraController';
import { _decorator, Component, director, Enum, EventTouch, Label, Node, Vec2, Vec3 } from 'cc';
import { OwnerType } from '../Core/GameTypes';
import { BattleEvents } from './BattleEvents';
import { OwnerVisualBinding } from './OwnerVisualBinding';

import { BattleRound } from '../Core/BattleRound';

const { ccclass, property } = _decorator;

@ccclass('BattleTargetActor')
export class BattleTargetActor extends Component {
    round: BattleRound | null = null;

    @property
    actorId = '';

    @property({ type: Enum(OwnerType) })
    owner: OwnerType = OwnerType.Neutral;

    @property
    maxHp = 600;

    @property
    currentHp = 600;

    @property
    captureHpAfterOccupied = 300;

    @property(Label)
    nameLabel: Label | null = null;

    @property(Label)
    hpLabel: Label | null = null;

    @property(Node)
    hpFill: Node | null = null;

    @property(Node)
    attackPoint: Node | null = null;

    @property([OwnerVisualBinding])
    ownerVisuals: OwnerVisualBinding[] = [];

    private dragged = false;

    protected onLoad(): void {
        this.node.on(Node.EventType.TOUCH_START, this.onTouchStart, this);
        this.node.on(Node.EventType.TOUCH_MOVE, this.onTouchMove, this);
        this.node.on(Node.EventType.TOUCH_END, this.onTapped, this);
        if (this.currentHp <= 0) this.currentHp = this.maxHp;
        this.refreshView();
    }

    protected onDestroy(): void {
        if (!this.node?.isValid) return;
        this.node.off(Node.EventType.TOUCH_START, this.onTouchStart, this);
        this.node.off(Node.EventType.TOUCH_MOVE, this.onTouchMove, this);
        this.node.off(Node.EventType.TOUCH_END, this.onTapped, this);
    }

    getWorldPosition(): Vec3 {
        return this.node.worldPosition.clone();
    }

    getAttackWorldPosition(): Vec3 {
        return this.attackPoint ? this.attackPoint.worldPosition.clone() : this.node.worldPosition.clone();
    }

    isAlive(): boolean {
        return this.currentHp > 0;
    }

    isOwnedBy(owner: OwnerType): boolean {
        return this.owner === owner;
    }

    canBeTargetedBy(attackerOwner: OwnerType): boolean {
        return this.owner !== attackerOwner;
    }

    takeDamage(amount: number, attackerOwner: OwnerType): void {
        if (!this.round?.running || amount <= 0) return;
        if (!this.canBeTargetedBy(attackerOwner)) return;

        if (attackerOwner === OwnerType.Player) this.round.stats.hit(amount, this.currentHp);
        this.currentHp = Math.max(0, this.currentHp - amount);
        this.refreshView();

        if (this.currentHp <= 0) {
            this.onDefeated(attackerOwner);
        }
    }

    occupy(newOwner: OwnerType): void {
        if (!this.round?.running) return;
        this.owner = newOwner;
        this.currentHp = Math.max(1, this.captureHpAfterOccupied);
        this.refreshView();
        director.emit(BattleEvents.TargetOwnerChanged, this);
    }

    protected onDefeated(attackerOwner: OwnerType): void {
        this.occupy(attackerOwner);
    }

    protected refreshView(): void {
        for (const binding of this.ownerVisuals) {
            if (binding.visualRoot) binding.visualRoot.active = binding.owner === this.owner;
        }

        if (this.hpLabel) {
            this.hpLabel.string = `${Math.ceil(this.currentHp)}/${this.maxHp}`;
        }

        if (this.hpFill) {
            const ratio = this.maxHp <= 0 ? 0 : Math.max(0, Math.min(1, this.currentHp / this.maxHp));
            this.hpFill.setScale(ratio, 1, 1);
        }
    }

    private onTouchStart(event: EventTouch): void {
        this.dragged = event.getAllTouches().length > 1;
    }

    private onTouchMove(event: EventTouch): void {
        this.dragged ||= event.getAllTouches().length > 1 ||
            Vec2.distance(event.getUILocation(), event.getUIStartLocation()) > 12;
    }

    private onTapped(event: EventTouch): void {
        if ((event.touch && mapGesture.has(event.touch)) || this.dragged || !this.round?.running) return;
        director.emit(BattleEvents.TargetTapped, this);
    }
}
