import { _decorator, Button, Component, Node } from 'cc';
import { SettingsPanelController } from './SettingsPanelController';

const { ccclass, property } = _decorator;

@ccclass('OpenSettingsButton')
export class OpenSettingsButton extends Component {
    @property(SettingsPanelController)
    settingsPanel: SettingsPanelController | null = null;

    @property(Node)
    settingsPanelNode: Node | null = null;

    private button: Button | null = null;

    protected onLoad(): void {
        this.button = this.getComponent(Button);
        const node = this.button?.node;
        if (!node || !node.isValid) {
            console.warn('[OpenSettingsButton] 当前节点没有 Button 组件：', this.node.name);
            return;
        }

        node.on(Button.EventType.CLICK, this.openSettings, this);
    }

    protected onDestroy(): void {
        const node = this.button?.node;
        if (!node || !node.isValid) {
            return;
        }

        node.off(Button.EventType.CLICK, this.openSettings, this);
    }

    private openSettings(): void {
        if (this.settingsPanel && this.settingsPanel.node && this.settingsPanel.node.isValid) {
            this.settingsPanel.show();
            return;
        }

        if (this.settingsPanelNode && this.settingsPanelNode.isValid) {
            this.settingsPanelNode.active = true;
            return;
        }

        console.warn('[OpenSettingsButton] 没有绑定 SettingsPanel 或 SettingsPanelNode：', this.node.name);
    }
}
