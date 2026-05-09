import { _decorator, Enum, Prefab } from 'cc';
import { UnitType } from '../Core/GameTypes';
const { ccclass, property } = _decorator;

@ccclass('UnitPrefabBinding')
export class UnitPrefabBinding {
    @property({ type: Enum(UnitType) })
    unitType: UnitType = UnitType.Infantry;

    @property(Prefab)
    prefab: Prefab | null = null;
}
