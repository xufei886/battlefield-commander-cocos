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

    protected onLoad(): void {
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
