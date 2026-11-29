import { TUTORIAL_EVENT } from '../Core/TutorialProgress';
import { _decorator, Component, director, Enum, Label, Slider } from 'cc';
import { UnitType, unitTypeName } from '../Core/GameTypes';
const { ccclass, property } = _decorator;

@ccclass('UnitSelectionSlotView')
export class UnitSelectionSlotView extends Component {
    @property({ type: Enum(UnitType) })
    unitType: UnitType = UnitType.Infantry;

    @property(Label)
    titleLabel: Label | null = null;

    @property(Label)
    countLabel: Label | null = null;

    @property(Slider)
    slider: Slider | null = null;

    private aliveCount = 0;

    protected onLoad(): void {
        if (this.slider) {
            this.slider.node.on('slide', this.onSlide, this);
        }
        if (this.titleLabel) this.titleLabel.string = unitTypeName(this.unitType);
    }

    protected onDestroy(): void {
        if (this.slider?.node?.isValid) {
            this.slider.node.off('slide', this.onSlide, this);
        }
    }

    setAliveCount(count: number): void {
        this.aliveCount = Math.max(0, Math.floor(count));
        if (this.slider) {
            this.slider.progress = this.aliveCount > 0 ? 1 : 0;
            this.slider.enabled = this.aliveCount > 0;
        }
        this.refreshCountLabel();
    }

    getSelectedCount(): number {
        if (!this.slider) return this.aliveCount;
        return Math.round(this.aliveCount * this.slider.progress);
    }

    private onSlide(): void {
        this.refreshCountLabel();
        director.emit('battle/slide');
        director.emit(TUTORIAL_EVENT, 'slide');
    }

    private refreshCountLabel(): void {
        if (this.countLabel) this.countLabel.string = `${this.getSelectedCount()}/${this.aliveCount}`;
    }
}
