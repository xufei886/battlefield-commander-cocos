import { DisplayPrefs } from '../Core/DisplayPrefs';
import { Tween, tween, Vec3 } from 'cc';
import { _decorator, Button, Component, Enum } from 'cc';
import { GameAudioManager } from '../Core/GameAudioManager';

const { ccclass, property } = _decorator;

export enum ButtonSoundType {
    Click = 0,
    Confirm = 1,
    Cancel = 2,
    PanelOpen = 3,
}

Enum(ButtonSoundType);

@ccclass('ButtonSound')
export class ButtonSound extends Component {
    @property({ type: Enum(ButtonSoundType) })
    soundType: ButtonSoundType = ButtonSoundType.Click;

    private button: Button | null = null;

    private readonly restScale = new Vec3();

    protected onLoad(): void {
        this.restScale.set(this.node.scale);
        this.button = this.getComponent(Button);
        const node = this.button?.node;
        if (!node || !node.isValid) return;
        node.on(Button.EventType.CLICK, this.play, this);
    }

    protected onDestroy(): void {
        const node = this.button?.node;
        if (!node || !node.isValid) return;
        node.off(Button.EventType.CLICK, this.play, this);
    }

    private play(): void {
        if (!DisplayPrefs.simple && this.button?.transition !== Button.Transition.SCALE) {
            Tween.stopAllByTarget(this.node);
            this.node.setScale(this.restScale.clone().multiplyScalar(0.95));
            tween(this.node).to(0.11, { scale: this.restScale.clone() }).start();
        }
        const audio = GameAudioManager.instance;
        if (!audio) return;

        switch (this.soundType) {
            case ButtonSoundType.Confirm:
                audio.playConfirm();
                break;
            case ButtonSoundType.Cancel:
                audio.playCancel();
                break;
            case ButtonSoundType.PanelOpen:
                audio.playPanelOpen();
                break;
            case ButtonSoundType.Click:
            default:
                audio.playClick();
                break;
        }
    }
}
