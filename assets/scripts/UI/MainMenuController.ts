import { SceneLoader } from '../Core/SceneLoader';
import { _decorator, Button, Component, director } from 'cc';
import { SettingsPanelController } from './SettingsPanelController';

const { ccclass, property } = _decorator;

@ccclass('MainMenuController')
export class MainMenuController extends Component {
    @property(Button)
    upgradeButton: Button | null = null;

    @property(Button)
    easyBattleButton: Button | null = null;

    @property(Button)
    normalBattleButton: Button | null = null;

    @property(Button)
    hardBattleButton: Button | null = null;

    @property(Button)
    settingsButton: Button | null = null;

    @property(SettingsPanelController)
    settingsPanel: SettingsPanelController | null = null;

    @property
    upgradeSceneName = 'UpgradeScene';

    @property
    easyBattleSceneName = 'BattleScene_Easy';

    @property
    normalBattleSceneName = 'BattleScene_Medium';

    @property
    hardBattleSceneName = 'BattleScene_Hard';

    protected onLoad(): void {
        this.safeOn(this.upgradeButton, this.onUpgradeClicked);
        this.safeOn(this.easyBattleButton, this.onEasyBattleClicked);
        this.safeOn(this.normalBattleButton, this.onNormalBattleClicked);
        this.safeOn(this.hardBattleButton, this.onHardBattleClicked);
        this.safeOn(this.settingsButton, this.onSettingsClicked);

        this.settingsPanel?.hide();
    }

    protected onDestroy(): void {
        this.safeOff(this.upgradeButton, this.onUpgradeClicked);
        this.safeOff(this.easyBattleButton, this.onEasyBattleClicked);
        this.safeOff(this.normalBattleButton, this.onNormalBattleClicked);
        this.safeOff(this.hardBattleButton, this.onHardBattleClicked);
        this.safeOff(this.settingsButton, this.onSettingsClicked);
    }

    private safeOn(button: Button | null, handler: () => void): void {
        const node = button?.node;
        if (!node || !node.isValid) return;
        node.on(Button.EventType.CLICK, handler, this);
    }

    private safeOff(button: Button | null, handler: () => void): void {
        const node = button?.node;
        if (!node || !node.isValid) return;
        node.off(Button.EventType.CLICK, handler, this);
    }

    private loadScene(sceneName: string): void {
        if (!sceneName) {
            console.warn('[MainMenuController] 场景名为空，无法跳转。');
            return;
        }
        SceneLoader.load(sceneName);
    }

    private onUpgradeClicked(): void {
        this.loadScene(this.upgradeSceneName);
    }

    private onEasyBattleClicked(): void {
        this.loadScene(this.easyBattleSceneName);
    }

    private onNormalBattleClicked(): void {
        this.loadScene(this.normalBattleSceneName);
    }

    private onHardBattleClicked(): void {
        this.loadScene(this.hardBattleSceneName);
    }

    private onSettingsClicked(): void {
        this.settingsPanel?.show();
    }
}
