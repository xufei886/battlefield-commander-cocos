import { openPanel } from '../UI/PanelMotion';
import { BattleStats } from '../Core/BattleStats';
import { RewardBreakdown } from '../Core/BattleEconomy';
import { formatTime } from '../Core/GameConfig';
import { _decorator, Button, Component, Label, Node } from 'cc';
import { SceneLoader } from '../Core/SceneLoader';
import { SceneName } from '../Core/GameTypes';

import { BattleResult, RESULT_TITLE } from '../Core/BattleRound';

const { ccclass, property } = _decorator;

@ccclass('BattleResultPanelController')
export class BattleResultPanelController extends Component {
    @property(Label)
    resultLabel: Label | null = null;

    @property(Label)
    rewardLabel: Label | null = null;

    @property(Button)
    backMenuButton: Button | null = null;

    @property(Label) details: Label | null = null;

    private eventBound = false;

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
    }

    show(result: BattleResult, reward: RewardBreakdown, stats: BattleStats, training = false): void {
        if (!this.node || !this.node.isValid) {
            return;
        }

        this.node.active = true;
        openPanel(this.node);
        this.node.setSiblingIndex(this.node.parent ? this.node.parent.children.length - 1 : this.node.getSiblingIndex());
        this.bindEventsOnce();

        if (this.resultLabel) {
            this.resultLabel.string = RESULT_TITLE[result];
        }

        if (this.details) this.details.string = [
            '作战时间 ' + formatTime(stats.seconds),
            '基础金币 ' + reward.base + '    资源加成 +' + reward.bonus + '（' + Math.round(reward.multiplier * 100) + '%）',
            '占领资源点 ' + stats.resources.size + '    占领基地 ' + stats.bases.size,
        ].join('\n') + (training && result === BattleResult.Victory ? '\n返回主页，用金币继续建设基地。' : '');
        if (this.rewardLabel) {
            this.rewardLabel.string = result === BattleResult.Forfeit ? '主动撤退 · 无副本奖励' : '获得金币 +' + reward.total;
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
