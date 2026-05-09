import { _decorator, Button, Component, Label, Node } from 'cc';
import { SceneLoader } from '../Core/SceneLoader';
import { SceneName } from '../Core/GameTypes';

const { ccclass, property } = _decorator;

@ccclass('BattleResultPanelController')
export class BattleResultPanelController extends Component {
    @property(Label)
    resultLabel: Label | null = null;

    @property(Label)
    rewardLabel: Label | null = null;

    @property(Button)
    backMenuButton: Button | null = null;

    private eventBound = false;
    private returning = false;

    protected onLoad(): void {
        this.bindEventsOnce();
        // 注意：不要在这里 hide()。
        // ResultPanel 推荐在编辑器里默认取消启用；战斗结束 show() 时再显示。
    }

    protected onEnable(): void {
        this.bindEventsOnce();
    }

    protected onDisable(): void {
        // 不在 onDisable 里解绑，避免面板反复显示时按钮失效。
        // 统一在 onDestroy 安全解绑。
    }

    protected onDestroy(): void {
        this.safeOff(this.backMenuButton, this.onBackMenuClicked);
        this.eventBound = false;
        this.returning = false;
    }

    show(isWin: boolean, rewardGold: number, isTimeout: boolean): void {
        if (!this.node || !this.node.isValid) {
            return;
        }

        this.node.active = true;
        this.node.setSiblingIndex(this.node.parent ? this.node.parent.children.length - 1 : this.node.getSiblingIndex());
        this.bindEventsOnce();

        if (this.resultLabel) {
            this.resultLabel.string = isTimeout ? '时间结束' : (isWin ? '胜利' : '失败');
        }

        if (this.rewardLabel) {
            this.rewardLabel.string = `获得金币：${Math.floor(rewardGold)}`;
        }
    }

    hide(): void {
        if (this.node && this.node.isValid) {
            this.node.active = false;
        }
    }

    private bindEventsOnce(): void {
        if (this.eventBound) {
            return;
        }

        this.safeOn(this.backMenuButton, this.onBackMenuClicked);
        this.eventBound = true;
    }

    private onBackMenuClicked(): void {
        if (this.returning) {
            return;
        }

        this.returning = true;
        SceneLoader.load(SceneName.MainMenu);
    }

    private safeOn(button: Button | null, handler: () => void): void {
        const node: Node | null | undefined = button?.node;
        if (!node || !node.isValid) {
            return;
        }

        node.on(Button.EventType.CLICK, handler, this);
    }

    private safeOff(button: Button | null, handler: () => void): void {
        const node: Node | null | undefined = button?.node;
        if (!node || !node.isValid) {
            return;
        }

        node.off(Button.EventType.CLICK, handler, this);
    }
}
