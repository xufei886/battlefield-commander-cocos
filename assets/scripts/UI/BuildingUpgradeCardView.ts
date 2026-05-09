import { _decorator, Button, Component, Label } from 'cc';
const { ccclass, property } = _decorator;

@ccclass('BuildingUpgradeCardView')
export class BuildingUpgradeCardView extends Component {
    @property(Label)
    titleLabel: Label | null = null;

    @property(Label)
    levelLabel: Label | null = null;

    @property(Label)
    costLabel: Label | null = null;

    @property(Label)
    detailLabel: Label | null = null;

    @property(Button)
    upgradeButton: Button | null = null;

    setView(title: string, level: number, cost: number, detail: string, canUpgrade: boolean): void {
        if (this.titleLabel) this.titleLabel.string = title;
        if (this.levelLabel) this.levelLabel.string = `等级：${level}`;
        if (this.costLabel) this.costLabel.string = `升级金币：${cost}`;
        if (this.detailLabel) this.detailLabel.string = detail;
        if (this.upgradeButton) this.upgradeButton.interactable = canUpgrade;
    }
}
