import { _decorator, AudioClip, AudioSource, Component, director, game, sys } from 'cc';

const { ccclass, property } = _decorator;

@ccclass('GameAudioManager')
export class GameAudioManager extends Component {
    static instance: GameAudioManager | null = null;

    @property(AudioSource)
    musicSource: AudioSource | null = null;

    @property(AudioSource)
    sfxSource: AudioSource | null = null;

    @property(AudioClip)
    mainMenuBgm: AudioClip | null = null;

    @property(AudioClip)
    upgradeBgm: AudioClip | null = null;

    @property(AudioClip)
    battleBgm: AudioClip | null = null;

    @property(AudioClip)
    uiClick: AudioClip | null = null;

    @property(AudioClip)
    uiConfirm: AudioClip | null = null;

    @property(AudioClip)
    uiCancel: AudioClip | null = null;

    @property(AudioClip)
    panelOpen: AudioClip | null = null;

    @property(AudioClip)
    upgradeSuccess: AudioClip | null = null;

    @property(AudioClip)
    upgradeFail: AudioClip | null = null;

    @property(AudioClip)
    collectGold: AudioClip | null = null;

    @property(AudioClip)
    unitSpawn: AudioClip | null = null;

    @property(AudioClip)
    unitAttackMelee: AudioClip | null = null;

    @property(AudioClip)
    unitAttackRanged: AudioClip | null = null;

    @property(AudioClip)
    unitDeath: AudioClip | null = null;

    @property(AudioClip)
    baseCaptured: AudioClip | null = null;

    @property(AudioClip)
    resourceCaptured: AudioClip | null = null;

    @property(AudioClip)
    battleWin: AudioClip | null = null;

    @property(AudioClip)
    battleLose: AudioClip | null = null;

    @property({ range: [0, 1, 0.01], slide: true })
    masterVolume = 1;

    @property({ range: [0, 1, 0.01], slide: true })
    musicVolume = 0.55;

    @property({ range: [0, 1, 0.01], slide: true })
    sfxVolume = 0.85;

    @property
    muted = false;

    private lastSfxTimes: Map<string, number> = new Map<string, number>();

    protected onLoad(): void {
        if (GameAudioManager.instance && GameAudioManager.instance !== this) {
            this.node.destroy();
            return;
        }

        GameAudioManager.instance = this;
        director.addPersistRootNode(this.node);
        this.loadPrefs();
        this.applyVolumes();
    }

    protected onDestroy(): void {
        if (GameAudioManager.instance === this) {
            GameAudioManager.instance = null;
        }
    }

    playMainMenuMusic(): void {
        this.playMusic(this.mainMenuBgm);
    }

    playUpgradeMusic(): void {
        this.playMusic(this.mainMenuBgm || this.upgradeBgm);
    }

    playBattleMusic(): void {
        this.playMusic(this.battleBgm || this.mainMenuBgm);
    }

    stopMusic(): void {
        this.musicSource?.stop();
    }

    playMusic(clip: AudioClip | null): void {
        if (!this.musicSource || !clip) {
            return;
        }

        if (this.musicSource.clip === clip) {
            if (!this.muted && !this.musicSource.playing) {
                this.musicSource.play();
            }
            return;
        }

        this.musicSource.stop();
        this.musicSource.clip = clip;
        this.musicSource.loop = true;
        this.musicSource.volume = this.muted ? 0 : this.masterVolume * this.musicVolume;

        if (!this.muted) {
            this.musicSource.play();
        }
    }

    playSfx(clip: AudioClip | null, volumeScale = 1): void {
        if (!this.sfxSource || !clip || this.muted) {
            return;
        }

        const volume = this.masterVolume * this.sfxVolume * volumeScale;
        this.sfxSource.playOneShot(clip, volume);
    }

    playSfxThrottled(key: string, clip: AudioClip | null, intervalSeconds = 0.12, volumeScale = 1): void {
        const now = game.totalTime / 1000;
        const last = this.lastSfxTimes.get(key) ?? -9999;

        if (now - last < intervalSeconds) {
            return;
        }

        this.lastSfxTimes.set(key, now);
        this.playSfx(clip, volumeScale);
    }

    playClick(): void { this.playSfx(this.uiClick); }
    playConfirm(): void { this.playSfx(this.uiConfirm || this.uiClick); }
    playCancel(): void { this.playSfx(this.uiCancel || this.uiClick); }
    playPanelOpen(): void { this.playSfx(this.panelOpen || this.uiClick); }
    playUpgradeSuccess(): void { this.playSfx(this.upgradeSuccess || this.uiConfirm); }
    playUpgradeFail(): void { this.playSfx(this.upgradeFail || this.uiCancel); }
    playCollectGold(): void { this.playSfx(this.collectGold || this.uiConfirm); }
    playUnitSpawn(): void { this.playSfxThrottled('unit_spawn', this.unitSpawn, 0.08, 0.45); }
    playUnitAttackMelee(): void { this.playSfxThrottled('unit_attack_melee', this.unitAttackMelee, 0.16, 0.4); }
    playUnitAttackRanged(): void { this.playSfxThrottled('unit_attack_ranged', this.unitAttackRanged, 0.16, 0.4); }
    playUnitDeath(): void { this.playSfxThrottled('unit_death', this.unitDeath, 0.08, 0.45); }
    playBaseCaptured(): void { this.playSfx(this.baseCaptured || this.uiConfirm); }
    playResourceCaptured(): void { this.playSfx(this.resourceCaptured || this.uiConfirm); }
    playBattleWin(): void { this.playSfx(this.battleWin || this.uiConfirm); }
    playBattleLose(): void { this.playSfx(this.battleLose || this.uiCancel); }

    setMuted(value: boolean): void {
        this.muted = value;
        this.savePrefs();
        this.applyVolumes();

        if (this.muted) {
            this.musicSource?.pause();
        } else if (this.musicSource?.clip) {
            this.musicSource.play();
        }
    }

    toggleMuted(): void {
        this.setMuted(!this.muted);
    }

    setMusicVolume(value: number): void {
        this.musicVolume = Math.max(0, Math.min(1, value));
        this.savePrefs();
        this.applyVolumes();
    }

    setSfxVolume(value: number): void {
        this.sfxVolume = Math.max(0, Math.min(1, value));
        this.savePrefs();
        this.applyVolumes();
    }

    private applyVolumes(): void {
        if (this.musicSource) {
            this.musicSource.volume = this.muted ? 0 : this.masterVolume * this.musicVolume;
        }

        if (this.sfxSource) {
            this.sfxSource.volume = this.muted ? 0 : this.masterVolume * this.sfxVolume;
        }
    }

    private loadPrefs(): void {
        const muted = sys.localStorage.getItem('bc_audio_muted');
        const music = sys.localStorage.getItem('bc_music_volume');
        const sfx = sys.localStorage.getItem('bc_sfx_volume');

        this.muted = muted === '1';

        if (music !== null) {
            const value = Number(music);
            if (!Number.isNaN(value)) {
                this.musicVolume = Math.max(0, Math.min(1, value));
            }
        }

        if (sfx !== null) {
            const value = Number(sfx);
            if (!Number.isNaN(value)) {
                this.sfxVolume = Math.max(0, Math.min(1, value));
            }
        }
    }

    private savePrefs(): void {
        sys.localStorage.setItem('bc_audio_muted', this.muted ? '1' : '0');
        sys.localStorage.setItem('bc_music_volume', String(this.musicVolume));
        sys.localStorage.setItem('bc_sfx_volume', String(this.sfxVolume));
    }
}
