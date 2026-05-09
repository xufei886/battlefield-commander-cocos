import { _decorator, Enum, Node } from 'cc';
import { OwnerType } from '../Core/GameTypes';
const { ccclass, property } = _decorator;

@ccclass('OwnerVisualBinding')
export class OwnerVisualBinding {
    @property({ type: Enum(OwnerType) })
    owner: OwnerType = OwnerType.Neutral;

    @property(Node)
    visualRoot: Node | null = null;
}
