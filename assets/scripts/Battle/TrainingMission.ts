import { _decorator, Component, director, Label, Node, Vec3 } from 'cc';
import { LessonRun, TUTORIAL_EVENT } from '../Core/TutorialProgress';
import { GameSaveStore } from '../Core/GameSaveStore';
import { TRAINING_GOLD } from '../Core/BattleEconomy';

const { ccclass, property } = _decorator;
const instructions = [
    '单指左右拖动地图；若已看全图，可先点缩放。',
    '双指张开或捏合，改变地图比例。',
    '点箭头标出的己方基地，打开出兵面板。',
    '拖动任一兵种滑条，保留至少一名士兵。',
    '点确认，进入目标选择。',
    '点击中立资源点，派兵攻击守卫。',
    '消灭守卫，占领资源点。可再次从基地派兵增援。',
    '领地已易主，资源可增加正式副本收益。敌军来袭！从基地选兵，再点己方基地回防。',
    '从己方基地选兵，这次点击敌方基地进攻。',
    '攻陷敌方基地取得教学胜利，可继续增援。',
];

@ccclass('TrainingMission')
export class TrainingMission extends Component {
    @property(Label) instruction: Label | null = null;
    @property(Node) guideRoot: Node | null = null;
    @property(Node) arrow: Node | null = null;
    @property([Node]) targets: Node[] = [];
    @property({ min: 1, max: 8 }) raidSize = 4;
    raidLaunched = false;
    readonly lesson = new LessonRun();
    private readonly pos = new Vec3();

    protected onEnable(): void {
        director.on(TUTORIAL_EVENT, this.observe, this);
        this.render();
    }
    protected onDisable(): void { director.off(TUTORIAL_EVENT, this.observe, this); }

    private observe(action: string): void {
        if (action === 'result') {
            if (this.guideRoot) this.guideRoot.active = false;
            if (this.arrow) this.arrow.active = false;
            this.enabled = false;
            return;
        }
        if (action !== 'victory' && this.lesson.accept(action)) this.render();
    }
    private render(): void {
        if (this.instruction) this.instruction.string =
            '训练 ' + (this.lesson.number + 3) + '/14  ' + (instructions[this.lesson.number - 1] || '返回主页，使用奖励升级。');
    }
    protected lateUpdate(): void {
        const target = this.targets[this.lesson.number - 1];
        if (!this.arrow) return;
        this.arrow.active = !!target?.activeInHierarchy;
        if (this.arrow.active) {
            this.pos.set(target.worldPosition);
            this.pos.y += 55;
            this.arrow.setWorldPosition(this.pos);
        }
    }
    get canSelect(): boolean { return this.lesson.number >= 3; }
    get canConfirm(): boolean { return this.lesson.number >= 5; }
    allows(order: 'resourceOrder' | 'rally' | 'enemyOrder'): boolean {
        return this.lesson.next === order || (order === 'resourceOrder' && this.lesson.next === 'capture')
            || (order === 'enemyOrder' && this.lesson.next === 'victory');
    }
    finish(): boolean {
        if (!this.lesson.accept('victory')) return false;
        if (this.instruction) this.instruction.string = '14/14  教学胜利！返回主页继续升级。';
        return GameSaveStore.finishTraining(this.lesson, TRAINING_GOLD);
    }
}
