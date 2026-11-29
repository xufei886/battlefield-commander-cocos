import { _decorator, Button, Component, director, Label } from 'cc';
import { GameSaveStore } from '../Core/GameSaveStore';
import { SceneName } from '../Core/GameTypes';
import { newTutorial, recordTutorial, TUTORIAL_EVENT, TutorialEvent } from '../Core/TutorialProgress';

const { ccclass, property } = _decorator;

@ccclass('TutorialGuide')
export class TutorialGuide extends Component {
    @property(Label) hint: Label | null = null;
    @property(Button) action: Button | null = null;
    @property(Label) actionText: Label | null = null;

    private battleHint = '拖动地图找到己方基地，点基地打开出兵面板。';
    private resultVisible = false;

    protected onEnable(): void {
        this.action?.node.on(Button.EventType.CLICK, this.toggle, this);
        director.on(TUTORIAL_EVENT, this.onAction, this);
        if (this.node.scene.name === SceneName.Upgrade) this.remember('shop');
        this.render();
    }

    protected onDisable(): void {
        if (this.action?.node?.isValid) this.action.node.off(Button.EventType.CLICK, this.toggle, this);
        director.off(TUTORIAL_EVENT, this.onAction, this);
    }

    private remember(event: TutorialEvent): void {
        const state = GameSaveStore.load().tutorial;
        recordTutorial(state, event);
        GameSaveStore.save();
    }

    private onAction(event: TutorialEvent | 'cancel', reward = 0): void {
        if (this.node.scene.name !== SceneName.BattleEasy || GameSaveStore.load().tutorial.status !== 'active') return;
        if (event !== 'cancel') this.remember(event);
        const seen = GameSaveStore.load().tutorial.seen;
        switch (event) {
            case 'panel': this.battleHint = '拖动兵种滑条调整人数，至少选一名，再点确认。'; break;
            case 'dispatch': this.battleHint = seen.capture ? '点己方基地，让选中的部队回防。' : '点敌方或中立目标进攻。先试试中立资源点。'; break;
            case 'order': this.battleHint = '部队已出发。攻下资源点可提高本局金币奖励。'; break;
            case 'capture': this.battleHint = '已占领资源点！持有资源可提高结算倍率。点己方基地选兵，再点己方基地回防。'; break;
            case 'rally': this.battleHint = '部队已收到回防指令。攻下所有敌方基地可获胜。'; break;
            case 'cancel': this.battleHint = '点己方基地可重新选兵。'; break;
            case 'result':
                this.resultVisible = true;
                this.battleHint = reward > 0 ? '金币已入账。返回主页，进入建筑升级使用奖励。' : '撤退没有副本奖励。返回主页可查看建筑升级。';
                break;
        }
        this.render();
    }

    private toggle(): void {
        const save = GameSaveStore.load();
        if (this.resultVisible) {
            this.resultVisible = false;
            this.node.active = false;
            return;
        }
        if (save.tutorial.status === 'active') save.tutorial.status = 'skipped';
        else save.tutorial = newTutorial();
        GameSaveStore.save();
        this.render();
    }

    private render(): void {
        if (!this.hint || !this.action || !this.actionText) return;
        const state = GameSaveStore.load().tutorial;
        const scene = this.node.scene.name;
        const active = state.status === 'active' || this.resultVisible;
        this.hint.node.active = active;
        this.action.node.active = active || scene === SceneName.MainMenu;
        this.actionText.string = this.resultVisible ? '知道了' : active ? '跳过教程' : '重开教程';
        if (scene === SceneName.MainMenu) {
            this.hint.string = state.seen.shop ? '进入低级副本，试试选兵和占领资源点。' : '先点「建筑升级」，查看金币和兵营属性。';
        } else if (scene === SceneName.Upgrade) {
            this.hint.string = '金币用于升级。兵营加快补兵，总部增加生命，生产处积攒金币。通过设置返回主页。';
        } else {
            this.hint.string = this.battleHint;
        }
    }
}
