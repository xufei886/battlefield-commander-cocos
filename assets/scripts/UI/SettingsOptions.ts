import { _decorator, Button, Component, Label, Slider } from 'cc';
import { DisplayPrefs } from '../Core/DisplayPrefs';
import { GameAudioManager } from '../Core/GameAudioManager';
import { GameSaveStore } from '../Core/GameSaveStore';
import { SceneName } from '../Core/GameTypes';
import { SceneLoader } from '../Core/SceneLoader';
import { newTutorial } from '../Core/TutorialProgress';
import { SettingsPanelController } from './SettingsPanelController';

const { ccclass, property } = _decorator;
@ccclass('SettingsOptions')
export class SettingsOptions extends Component {
    @property(Slider) music: Slider | null = null;
    @property(Slider) effects: Slider | null = null;
    @property(Button) mute: Button | null = null;
    @property(Button) quality: Button | null = null;
    @property(Button) replay: Button | null = null;
    @property(Label) muteText: Label | null = null;
    @property(Label) qualityText: Label | null = null;

    protected onEnable(): void {
        this.music?.node.on('slide', this.musicChanged, this);
        this.effects?.node.on('slide', this.effectsChanged, this);
        this.mute?.node.on(Button.EventType.CLICK, this.toggleMute, this);
        this.quality?.node.on(Button.EventType.CLICK, this.toggleQuality, this);
        this.replay?.node.on(Button.EventType.CLICK, this.restart, this);
        this.refresh();
    }
    protected onDisable(): void {
        this.music?.node?.off('slide', this.musicChanged, this);
        this.effects?.node?.off('slide', this.effectsChanged, this);
        this.mute?.node?.off(Button.EventType.CLICK, this.toggleMute, this);
        this.quality?.node?.off(Button.EventType.CLICK, this.toggleQuality, this);
        this.replay?.node?.off(Button.EventType.CLICK, this.restart, this);
    }
    private musicChanged(): void { GameAudioManager.instance?.setMusicVolume(this.music!.progress); }
    private effectsChanged(): void {
        GameAudioManager.instance?.setSfxVolume(this.effects!.progress);
    }
    private toggleMute(): void { GameAudioManager.instance?.toggleMuted(); this.refresh(); }
    private toggleQuality(): void { DisplayPrefs.simple = !DisplayPrefs.simple; this.refresh(); }
    private restart(): void {
        this.getComponent(SettingsPanelController)?.forfeitCurrentBattle();
        GameSaveStore.load().tutorial = newTutorial();
        GameSaveStore.save();
        SceneLoader.load(SceneName.Upgrade);
    }
    private refresh(): void {
        const audio = GameAudioManager.instance;
        if (this.music && audio) this.music.progress = audio.musicVolume;
        if (this.effects && audio) this.effects.progress = audio.sfxVolume;
        if (this.muteText) this.muteText.string = audio?.muted ? '静音：开' : '静音：关';
        if (this.qualityText) this.qualityText.string = DisplayPrefs.simple ? '表现：精简' : '表现：标准';
    }
}
