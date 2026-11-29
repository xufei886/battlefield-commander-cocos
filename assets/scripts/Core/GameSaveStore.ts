import { sys } from 'cc';
import { BuildingType } from './GameTypes';
import { accrueProduction, getGoldWorkshopStats } from './GameConfig';

import { LessonRun, migrateTutorial, newTutorial, TutorialProgress } from './TutorialProgress';

interface SaveData {
    tutorial: TutorialProgress;
    trainingPaid: boolean;
    gold: number;
    buildingLevels: Record<string, number>;
    productionStorage: number;
    lastProductionAtMs: number;
}

const SAVE_KEY = 'battle_commander_editor_first_save_v1';

function defaultSave(): SaveData {
    return {
        tutorial: newTutorial(),
        trainingPaid: false,
        gold: 1200,
        buildingLevels: {
            [BuildingType.InfantryCamp]: 1,
            [BuildingType.ArcherCamp]: 1,
            [BuildingType.HeavyCamp]: 1,
            [BuildingType.CavalryCamp]: 1,
            [BuildingType.Headquarters]: 1,
            [BuildingType.GoldWorkshop]: 1,
        },
        productionStorage: 0,
        lastProductionAtMs: Date.now(),
    };
}

export class GameSaveStore {
    private static data: SaveData | null = null;

    static load(): SaveData {
        if (this.data) {
            this.syncProductionStorage();
            return this.data;
        }

        const raw = sys.localStorage.getItem(SAVE_KEY);
        if (!raw) {
            this.data = defaultSave();
            this.save();
            return this.data;
        }

        try {
            const parsed = JSON.parse(raw) as SaveData;
            this.data = {
                ...defaultSave(),
                ...parsed,
                tutorial: migrateTutorial(parsed.tutorial),
                buildingLevels: {
                    ...defaultSave().buildingLevels,
                    ...(parsed.buildingLevels || {}),
                },
            };
        } catch (error) {
            console.warn('[GameSaveStore] save damaged, reset.', error);
            this.data = defaultSave();
        }

        this.syncProductionStorage();
        this.save();
        return this.data;
    }

    static save(): void {
        if (!this.data) return;
        sys.localStorage.setItem(SAVE_KEY, JSON.stringify(this.data));
    }

    static reset(): void {
        this.data = defaultSave();
        this.save();
    }

    static finishTraining(run: LessonRun, gold: number): boolean {
        const save = this.load();
        if (run.next !== undefined || save.tutorial.status !== 'active' || !save.tutorial.collected || !save.tutorial.upgraded) return false;
        const pay = !save.trainingPaid;
        save.tutorial.status = 'complete';
        if (pay) save.gold += gold;
        save.trainingPaid = true;
        this.save();
        return pay;
    }

    static getGold(): number {
        return Math.floor(this.load().gold);
    }

    static addGold(amount: number): void {
        const save = this.load();
        save.gold += Math.max(0, amount);
        this.save();
    }

    static trySpendGold(amount: number): boolean {
        const save = this.load();
        const cost = Math.max(0, Math.floor(amount));
        if (save.gold < cost) return false;
        save.gold -= cost;
        this.save();
        return true;
    }

    static getBuildingLevel(type: BuildingType): number {
        return this.load().buildingLevels[String(type)] || 1;
    }

    static addBuildingLevel(type: BuildingType, amount = 1): void {
        const save = this.load();
        const key = String(type);
        save.buildingLevels[key] = Math.max(1, (save.buildingLevels[key] || 1) + amount);
        if (amount > 0 && save.tutorial.status === 'active') save.tutorial.upgraded = true;
        this.save();
    }

    static syncProductionStorage(): void {
        const save = this.data || this.load();
        const now = Date.now();
        const deltaSeconds = Math.max(0, (now - (save.lastProductionAtMs || now)) / 1000);
        const level = save.buildingLevels[String(BuildingType.GoldWorkshop)] || 1;
        const stats = getGoldWorkshopStats(level);
        save.productionStorage = accrueProduction(save.productionStorage || 0, deltaSeconds, stats);
        save.lastProductionAtMs = Math.max(save.lastProductionAtMs || now, now);
    }

    static getProductionStorage(): number {
        return this.load().productionStorage;
    }

    static collectProductionStorage(): number {
        const save = this.load();
        this.syncProductionStorage();
        const collected = Math.floor(save.productionStorage);
        if (collected <= 0) {
            this.save();
            return 0;
        }
        save.productionStorage -= collected;
        save.gold += collected;
        if (save.tutorial.status === 'active') save.tutorial.collected = true;
        this.save();
        return collected;
    }
}
