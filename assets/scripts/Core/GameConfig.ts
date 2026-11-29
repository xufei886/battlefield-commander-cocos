import { BattleResult } from './BattleRound';
import { BattleDifficulty, BuildingType, ResourceType, UnitType } from './GameTypes';

export interface UnitBaseConfig {
    maxHp: number;
    attack: number;
    attackInterval: number;
    attackRange: number;
    moveSpeed: number;
    radius: number;
    initialCap: number;
    baseProductionInterval: number;
    minProductionInterval: number;
    capGainPerLevel: number;
}

export interface UnitProductionStats {
    cap: number;
    interval: number;
    batch: number;
    perSecond: number;
}

export interface HeadquartersStats {
    maxHp: number;
    attack: number;
    attackRange: number;
}

export interface GoldWorkshopStats {
    goldPerSecond: number;
    storageCap: number;
}

export const UNIT_CONFIG: Record<UnitType, UnitBaseConfig> = {
    [UnitType.Infantry]: {
        maxHp: 100,
        attack: 10,
        attackInterval: 0.5,
        attackRange: 30,
        moveSpeed: 120,
        radius: 12,
        initialCap: 50,
        baseProductionInterval: 1.0,
        minProductionInterval: 0.3,
        capGainPerLevel: 8,
    },
    [UnitType.Archer]: {
        maxHp: 70,
        attack: 20,
        attackInterval: 0.6,
        attackRange: 180,
        moveSpeed: 100,
        radius: 10,
        initialCap: 35,
        baseProductionInterval: 1.2,
        minProductionInterval: 0.35,
        capGainPerLevel: 6,
    },
    [UnitType.Heavy]: {
        maxHp: 250,
        attack: 10,
        attackInterval: 0.65,
        attackRange: 35,
        moveSpeed: 55,
        radius: 18,
        initialCap: 25,
        baseProductionInterval: 1.5,
        minProductionInterval: 0.45,
        capGainPerLevel: 5,
    },
    [UnitType.Cavalry]: {
        maxHp: 150,
        attack: 35,
        attackInterval: 0.55,
        attackRange: 55,
        moveSpeed: 180,
        radius: 14,
        initialCap: 20,
        baseProductionInterval: 1.8,
        minProductionInterval: 1.2,
        capGainPerLevel: 4,
    },
};

export const RESOURCE_MULTIPLIER: Record<ResourceType, number> = {
    [ResourceType.Plain]: 0.15,
    [ResourceType.Forest]: 0.25,
    [ResourceType.Snow]: 0.35,
    [ResourceType.Mine]: 0.45,
    [ResourceType.Desert]: 0.60,
};

export const DIFFICULTY_TIME_LIMIT: Record<BattleDifficulty, number> = {
    [BattleDifficulty.Easy]: 8 * 60,
    [BattleDifficulty.Normal]: 18 * 60,
    [BattleDifficulty.Hard]: 28 * 60,
};

export const DIFFICULTY_AI_BONUS: Record<BattleDifficulty, number> = {
    [BattleDifficulty.Easy]: 1,
    [BattleDifficulty.Normal]: 1.1,
    [BattleDifficulty.Hard]: 1.25,
};

export const RESOURCE_CAP = [0.8, 1.2, 1.8] as const;
const REWARDS: Record<BattleResult, readonly number[]> = {
    Victory: [1200, 2400, 4200], Defeat: [150, 300, 500],
    Timeout: [450, 850, 1500], Forfeit: [0, 0, 0],
};
const RESULT_FACTOR = { Victory: 1, Defeat: 0.35, Timeout: 0.6, Forfeit: 0 };

export function battleReward(difficulty: BattleDifficulty, result: BattleResult, resources: number): number {
    if (result === BattleResult.Forfeit) return 0;
    const bonus = Math.min(RESOURCE_CAP[difficulty], Math.max(0, resources));
    return Math.floor(REWARDS[result][difficulty] * (1 + bonus * RESULT_FACTOR[result]));
}

export function getUnitProductionStats(type: UnitType, level: number): UnitProductionStats {
    const cfg = UNIT_CONFIG[type];
    const lv = Math.max(1, Math.floor(level));
    const cap = cfg.initialCap + cfg.capGainPerLevel * (lv - 1);

    let interval: number;
    if (lv <= 10) {
        const step = (cfg.baseProductionInterval - cfg.minProductionInterval) / 9;
        interval = Math.max(cfg.minProductionInterval, cfg.baseProductionInterval - step * (lv - 1));
    } else {
        interval = cfg.minProductionInterval;
    }

    const batch = lv <= 10 ? 1 : lv - 9;
    return {
        cap,
        interval,
        batch,
        perSecond: batch / interval,
    };
}

export function getHeadquartersStats(level: number): HeadquartersStats {
    const lv = Math.max(1, Math.floor(level));
    return {
        maxHp: 800 + (lv - 1) * 120,
        attack: 20 + (lv - 1) * 5,
        attackRange: 180 + Math.floor((lv - 1) / 5) * 10,
    };
}

export function getGoldWorkshopStats(level: number): GoldWorkshopStats {
    const lv = Math.max(1, Math.floor(level));
    return {
        goldPerSecond: 0.5 + 0.1 * (lv - 1),
        storageCap: 400 + 150 * (lv - 1),
    };
}

export function getUpgradeCost(type: BuildingType, currentLevel: number): number {
    const baseCost = type === BuildingType.Headquarters ? 300 : 200;
    const raw = baseCost * Math.pow(2.4, Math.max(1, currentLevel) - 1);
    return Math.ceil(raw / 100) * 100;
}

export function buildingToUnitType(type: BuildingType): UnitType | null {
    switch (type) {
        case BuildingType.InfantryCamp: return UnitType.Infantry;
        case BuildingType.ArcherCamp: return UnitType.Archer;
        case BuildingType.HeavyCamp: return UnitType.Heavy;
        case BuildingType.CavalryCamp: return UnitType.Cavalry;
        default: return null;
    }
}

export function formatTime(seconds: number): string {
    const s = Math.max(0, Math.ceil(seconds));
    const mm = Math.floor(s / 60).toString().padStart(2, '0');
    const ss = (s % 60).toString().padStart(2, '0');
    return `${mm}:${ss}`;
}
