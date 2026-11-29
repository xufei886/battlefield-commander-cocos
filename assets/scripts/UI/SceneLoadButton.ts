import { SceneLoader } from '../Core/SceneLoader';
import { _decorator, Button, Component, director } from 'cc';

const { ccclass, property } = _decorator;

@ccclass('SceneLoadButton')
export class SceneLoadButton extends Component {
    @property
    sceneName = '';

    private button: Button | null = null;

    protected onLoad(): void {
        this.button = this.getComponent(Button);
        const node = this.button?.node;
        if (!node || !node.isValid) {
            console.warn('[SceneLoadButton] 当前节点没有 Button 组件：', this.node.name);
            return;
        }
        node.on(Button.EventType.CLICK, this.loadScene, this);
    }

    protected onDestroy(): void {
        const node = this.button?.node;
        if (!node || !node.isValid) return;
        node.off(Button.EventType.CLICK, this.loadScene, this);
    }

    private loadScene(): void {
        if (!this.sceneName) {
            console.warn('[SceneLoadButton] sceneName 为空：', this.node.name);
            return;
        }
        SceneLoader.load(this.sceneName);
    }
}
