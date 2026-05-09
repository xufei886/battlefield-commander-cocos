import { _decorator, Component, Enum } from 'cc';
import { GameAudioManager } from './GameAudioManager';

const { ccclass, property } = _decorator;

export enum AudioSceneMusicType {
    MainMenu = 0,
    Upgrade = 1,
    Battle = 2,
    None = 3,
}

Enum(AudioSceneMusicType);

@ccclass('AudioSceneMusic')
export class AudioSceneMusic extends Component {
    @property({ type: Enum(AudioSceneMusicType) })
    musicType: AudioSceneMusicType = AudioSceneMusicType.MainMenu;

    protected start(): void {
        const manager = GameAudioManager.instance;

        if (!manager) {
            console.warn('[AudioSceneMusic] 没找到 GameAudioManager，请确认 MainMenuScene 里有 AudioRoot 且已挂 GameAudioManager。');
            return;
        }

        switch (this.musicType) {
            case AudioSceneMusicType.MainMenu:
                manager.playMainMenuMusic();
                break;
            case AudioSceneMusicType.Upgrade:
                manager.playUpgradeMusic();
                break;
            case AudioSceneMusicType.Battle:
                manager.playBattleMusic();
                break;
            case AudioSceneMusicType.None:
                manager.stopMusic();
                break;
        }
    }
}
