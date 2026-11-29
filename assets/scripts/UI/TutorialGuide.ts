import { _decorator, Button, Component, director, Label, Node, Vec3 } from 'cc';
import { GameSaveStore } from '../Core/GameSaveStore';
import { SceneName } from '../Core/GameTypes';
import { SceneLoader } from '../Core/SceneLoader';
import { newTutorial, TUTORIAL_EVENT } from '../Core/TutorialProgress';
const { ccclass, property } = _decorator;

@ccclass('TutorialGuide')
export class TutorialGuide extends Component {
    @property(Label) hint: Label | null = null;
    @property(Button) action: Button | null = null;
    @property(Label) actionText: Label | null = null;
    @property(Button) enterLesson: Button | null = null;

    @property(Node) cue: Node | null = null;
    @property(Node) upgradeEntry: Node | null = null;
    @property(Node) collectTarget: Node | null = null;
    @property([Button]) upgrades: Button[] = [];
    private state = newTutorial();
    private readonly cuePosition = new Vec3();

    protected lateUpdate(): void {
        if (!this.cue) return;
        const state = this.state;
        let target = this.enterLesson?.node;
        if (!state.collected || !state.upgraded) {
            target = this.upgradeEntry || (!state.collected ? this.collectTarget :
                this.upgrades.find(button => button.interactable)?.node);
        }
        this.cue.active = state.status === 'active' && !!target?.activeInHierarchy;
        if (this.cue.active && target) {
            this.cuePosition.set(target.worldPosition);
            this.cuePosition.y += 42;
            this.cue.setWorldPosition(this.cuePosition);
        }
    }

    protected onEnable(): void {
        this.action?.node.on(Button.EventType.CLICK, this.toggle, this);
        this.enterLesson?.node.on(Button.EventType.CLICK, this.enter, this);
        director.on(TUTORIAL_EVENT, this.render, this);
        this.render();
    }
    protected onDisable(): void {
        this.action?.node?.off(Button.EventType.CLICK, this.toggle, this);
        this.enterLesson?.node?.off(Button.EventType.CLICK, this.enter, this);
        director.off(TUTORIAL_EVENT, this.render, this);
    }
    private enter(): void {
        const state = GameSaveStore.load().tutorial;
        SceneLoader.load(state.collected && state.upgraded ? SceneName.Tutorial : SceneName.Upgrade);
    }
    private toggle(): void {
        const save = GameSaveStore.load();
        if (save.tutorial.status === 'active') save.tutorial.status = 'skipped';
        else save.tutorial = newTutorial();
        GameSaveStore.save();
        if (this.node.scene.name === SceneName.Tutorial) SceneLoader.load(SceneName.MainMenu);
        else this.render();
    }
    private render(event?: string): void {
        if (event && !['upgrade', 'collect', 'result'].includes(event)) return;
        const scene = this.node.scene.name;
        const state = GameSaveStore.load().tutorial;
        this.state = state;
        const active = state.status === 'active';
        if (this.enterLesson) this.enterLesson.node.active = active && (state.collected && state.upgraded);
        if (this.action) this.action.node.active = active || scene === SceneName.MainMenu;
        if (this.actionText) this.actionText.string = active ? '跳过教程' : '重开教程';
        if (!this.hint || scene === SceneName.Tutorial) return;
        this.hint.node.active = active;
        this.hint.string = scene === SceneName.MainMenu
            ? (state.upgraded && state.collected ? '3/14  准备就绪，进入教学副本。' : '1/14  升级兵营，出征占地，再用奖励建设基地。点建筑升级开始。')
            : !state.collected ? '2/14  领取生产处的金币，每两秒至少积累一枚。'
            : !state.upgraded ? '2/14  点击可负担的建筑升级，兵营提升生产能力。' : '3/14  经营训练完成，点击进入教学副本。';
    }
}
