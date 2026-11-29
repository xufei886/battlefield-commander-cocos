import { openPanel } from './PanelMotion';
import { director } from 'cc';
import { TUTORIAL_EVENT } from '../Core/TutorialProgress';
import { _decorator, Button, Component, Enum, Label } from 'cc';
import { BuildingType, buildingTypeName, SceneName, unitTypeName } from '../Core/GameTypes';
import { buildingToUnitType, getGoldWorkshopStats, getHeadquartersStats, getUnitProductionStats, getUpgradeCost } from '../Core/GameConfig';
import { GameSaveStore } from '../Core/GameSaveStore';
import { SceneLoader } from '../Core/SceneLoader';
import { SettingsPanelController } from './SettingsPanelController';
import { BuildingUpgradeCardView } from './BuildingUpgradeCardView';

const { ccclass, property } = _decorator;

@ccclass('BuildingCardBinding')
export class BuildingCardBinding {
    @property({ type: Enum(BuildingType) })
    buildingType: BuildingType = BuildingType.InfantryCamp;

    @property(BuildingUpgradeCardView)
    card: BuildingUpgradeCardView | null = null;
}

@ccclass('UpgradeSceneController')
export class UpgradeSceneController extends Component {
    @property(Label) changeLabel: Label | null = null;

    @property(Label)
    goldLabel: Label | null = null;

    @property(Label)
    productionStorageLabel: Label | null = null;

    @property(Button)
    collectGoldButton: Button | null = null;

    /**
     * Deprecated for the current demo flow.
     * UpgradeScene now returns to main menu through SettingsPanel -> BtnBackMenu.
     * Leave this empty in Inspector.
     */
    @property(Button)
    backButton: Button | null = null;

    /**
     * Deprecated for the current demo flow.
     * BtnSettings should use OpenSettingsButton instead of UpgradeSceneController.
     * Leave this empty in Inspector.
     */
    @property(Button)
    settingsButton: Button | null = null;

    /**
     * Deprecated for the current demo flow.
     * SettingsPanel is controlled by OpenSettingsButton + SettingsPanelController.
     * Leave this empty in Inspector.
     */
    @property(SettingsPanelController)
    settingsPanel: SettingsPanelController | null = null;

    @property([BuildingCardBinding])
    buildingCards: BuildingCardBinding[] = [];

    protected onLoad(): void {
        // Only UpgradeScene business logic is handled here.
        // Back/settings buttons are intentionally not bound here to avoid conflicts
        // with OpenSettingsButton and SettingsPanelController on mobile preview.
        this.safeOn(this.collectGoldButton, this.collectProductionGold);

        for (const binding of this.buildingCards) {
            const upgradeButton = binding.card?.upgradeButton;
            const node = upgradeButton?.node;

            if (!node || !node.isValid) {
                continue;
            }

            node.on(Button.EventType.CLICK, () => {
                this.tryUpgrade(binding.buildingType);
            }, this);
        }

        this.refreshAll();
    }

    protected start(): void {
        this.schedule(this.refreshProductionStorageOnly, 0.5);
    }

    protected onDestroy(): void {
        this.safeOff(this.collectGoldButton, this.collectProductionGold);

        for (const binding of this.buildingCards) {
            const upgradeButton = binding.card?.upgradeButton;
            const node = upgradeButton?.node;

            if (!node || !node.isValid) {
                continue;
            }

            node.targetOff(this);
        }
    }

    private safeOn(button: Button | null, handler: () => void): void {
        const node = button?.node;
        if (!node || !node.isValid) {
            return;
        }

        node.on(Button.EventType.CLICK, handler, this);
    }

    private safeOff(button: Button | null, handler: () => void): void {
        const node = button?.node;
        if (!node || !node.isValid) {
            return;
        }

        node.off(Button.EventType.CLICK, handler, this);
    }

    private refreshAll(): void {
        GameSaveStore.load();

        if (this.goldLabel) {
            this.goldLabel.string = `金币：${GameSaveStore.getGold()}`;
        }

        this.refreshProductionStorageOnly();

        for (const binding of this.buildingCards) {
            if (!binding.card) {
                continue;
            }

            const type = binding.buildingType;
            const level = GameSaveStore.getBuildingLevel(type);
            const cost = getUpgradeCost(type, level);
            const detail = this.getBuildingDetail(type, level);

            binding.card.setView(
                buildingTypeName(type),
                level,
                cost,
                detail,
                GameSaveStore.getGold() >= cost,
            );
        }
    }

    private refreshProductionStorageOnly(): void {
        const storage = GameSaveStore.getProductionStorage();
        const level = GameSaveStore.getBuildingLevel(BuildingType.GoldWorkshop);
        const stats = getGoldWorkshopStats(level);

        if (this.productionStorageLabel) {
            this.productionStorageLabel.string = `生产处储存：${Math.floor(storage)}/${stats.storageCap}（${stats.goldPerSecond.toFixed(1)}金币/秒）`;
        }

        if (this.collectGoldButton) {
            this.collectGoldButton.interactable = storage >= 1;
        }
    }

    private getBuildingDetail(type: BuildingType, level: number): string {
        const unitType = buildingToUnitType(type);

        if (unitType !== null) {
            const stats = getUnitProductionStats(unitType, level);
            return `${unitTypeName(unitType)}：${stats.batch}个/${stats.interval.toFixed(2)}秒，上限${stats.cap}，约${stats.perSecond.toFixed(2)}个/秒`;
        }

        if (type === BuildingType.Headquarters) {
            const stats = getHeadquartersStats(level);
            return `基地血量${stats.maxHp}，攻击${stats.attack}，射程${stats.attackRange}`;
        }

        const stats = getGoldWorkshopStats(level);
        return `自动产金币：${stats.goldPerSecond.toFixed(1)}/秒，储存上限${stats.storageCap}`;
    }

    private tryUpgrade(type: BuildingType): void {
        const level = GameSaveStore.getBuildingLevel(type);
        const cost = getUpgradeCost(type, level);

        if (!GameSaveStore.trySpendGold(cost)) {
            this.refreshAll();
            return;
        }

        GameSaveStore.addBuildingLevel(type, 1);
        this.showChange(buildingTypeName(type) + ' 升至 ' + (level + 1) + ' 级 · −' + cost + ' 金');
        director.emit(TUTORIAL_EVENT, 'upgrade');
        this.refreshAll();
    }

    private hideChange = (): void => {
        if (this.changeLabel) this.changeLabel.node.active = false;
    };

    private showChange(text: string): void {
        if (!this.changeLabel) return;
        this.changeLabel.string = text;
        this.changeLabel.node.active = true;
        openPanel(this.changeLabel.node);
        this.unschedule(this.hideChange);
        this.scheduleOnce(this.hideChange, 1.6);
    }

    private collectProductionGold(): void {
        const collected = GameSaveStore.collectProductionStorage();
        if (collected > 0) {
            this.showChange('领取 +' + collected + ' 金币');
            director.emit(TUTORIAL_EVENT, 'collect');
        }
        this.refreshAll();
    }

    /** Kept only for compatibility with old Inspector references. */
    private backToMain(): void {
        SceneLoader.load(SceneName.MainMenu);
    }

    /** Kept only for compatibility with old Inspector references. */
    private openSettings(): void {
        this.settingsPanel?.show();
    }
}
