import { openPanel, closePanel } from './PanelMotion';
import { SceneLoader } from '../Core/SceneLoader';
import { _decorator, Button, Component, game, Node, sys } from 'cc';

const { ccclass, property } = _decorator;

@ccclass('SettingsPanelController')
export class SettingsPanelController extends Component {
    @property(Button)
    closeButton: Button | null = null;

    @property(Button)
    backMenuButton: Button | null = null;

    @property(Button)
    exitGameButton: Button | null = null;

    @property(Button)
    endBattleButton: Button | null = null;

    @property
    mainMenuSceneName = 'MainMenuScene';

    @property(Node)
    battleOnlyRoot: Node | null = null;

    private endBattleCallback: (() => void) | null = null;
    private eventsBound = false;

    protected onLoad(): void {
        this.bindEventsOnce();
        // 重要：不要在 onLoad 里自动 hide。
        // 如果 SettingsPanel 默认 inactive，第一次 show() 会触发 onLoad；此时再 hide 会导致“点设置但打不开”。
        // 请在编辑器里把 SettingsPanel 默认取消启用。
    }

    protected onEnable(): void {
        this.bindEventsOnce();
    }

    protected onDestroy(): void {
        this.safeOff(this.closeButton, this.closeAnimated);
        this.safeOff(this.backMenuButton, this.backToMainMenu);
        this.safeOff(this.exitGameButton, this.exitGameSafely);
        this.safeOff(this.endBattleButton, this.endBattle);
        this.eventsBound = false;
    }

    show(): void {
        if (this.node && this.node.isValid) {
            if (this.node.parent) this.node.setSiblingIndex(this.node.parent.children.length - 1);
            this.node.active = true;
            openPanel(this.node);
        }
    }

    private closeAnimated(): void { closePanel(this.node, () => this.hide()); }

    forfeitCurrentBattle(): void { this.endBattleCallback?.(); }

    hide(): void {
        if (this.node && this.node.isValid) {
            this.node.active = false;
        }
    }

    /**
     * 兼容 BattleSceneController 调用：settingsPanel.setBattleMode(true, callback)
     */
    setBattleMode(enabled: boolean, onEndBattle?: () => void): void {
        this.endBattleCallback = onEndBattle ?? null;

        if (this.endBattleButton?.node?.isValid) {
            this.endBattleButton.node.active = enabled;
        }

        if (this.battleOnlyRoot?.isValid) {
            this.battleOnlyRoot.active = enabled;
        }
    }

    private bindEventsOnce(): void {
        if (this.eventsBound) return;
        this.safeOn(this.closeButton, this.closeAnimated);
        this.safeOn(this.backMenuButton, this.backToMainMenu);
        this.safeOn(this.exitGameButton, this.exitGameSafely);
        this.safeOn(this.endBattleButton, this.endBattle);
        this.eventsBound = true;
    }

    private backToMainMenu(): void {
        this.endBattleCallback?.();
        SceneLoader.load(this.mainMenuSceneName || 'MainMenuScene');
    }

    private endBattle(): void {
        if (this.endBattleCallback) {
            this.hide();
            this.endBattleCallback();
            return;
        }

        this.backToMainMenu();
    }

    private exitGameSafely(): void {
        if (this.endBattleCallback) {
            this.endBattle();
            return;
        }
        if (sys.platform === sys.Platform.WECHAT_GAME) {
            const wxObj = (globalThis as any).wx;
            if (wxObj?.exitMiniProgram) {
                wxObj.exitMiniProgram();
                return;
            }
        }

        const ttObj = (globalThis as any).tt;
        if (ttObj?.exitMiniProgram) {
            ttObj.exitMiniProgram();
            return;
        }

        if (sys.isNative) {
            game.end();
            return;
        }

        console.log('[SettingsPanelController] 编辑器/浏览器预览环境不执行真正退出，只关闭设置面板。');
        this.hide();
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
}
