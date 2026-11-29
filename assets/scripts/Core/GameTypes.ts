import { ccenum } from 'cc';

export enum SceneName {
    MainMenu = 'MainMenuScene',
    Upgrade = 'UpgradeScene',
    Tutorial = 'TutorialScene',

    // Legacy single battle scene name. Keep this so old references do not break.
    Battle = 'BattleScene',

    // Separate editor-first battle scenes.
    BattleEasy = 'BattleScene_Easy',
    BattleMedium = 'BattleScene_Medium',
    BattleHard = 'BattleScene_Hard',
}

export enum UnitType {
    Infantry = 0,
    Archer = 1,
    Heavy = 2,
    Cavalry = 3,
}
ccenum(UnitType);

export enum BuildingType {
    InfantryCamp = 0,
    ArcherCamp = 1,
    HeavyCamp = 2,
    CavalryCamp = 3,
    Headquarters = 4,
    GoldWorkshop = 5,
}
ccenum(BuildingType);

export enum BattleDifficulty {
    Easy = 0,
    Normal = 1,
    Hard = 2,
}
ccenum(BattleDifficulty);

export enum OwnerType {
    Neutral = 0,
    Player = 1,
    EnemyBlue = 2,
    EnemyPurple = 3,
    EnemyOrange = 4,
    EnemyGreen = 5,
    EnemyYellow = 6,
    EnemyCyan = 7,
    EnemyPink = 8,
}
ccenum(OwnerType);

export enum ResourceType {
    Plain = 0,
    Forest = 1,
    Snow = 2,
    Mine = 3,
    Desert = 4,
}
ccenum(ResourceType);

export const PLAYER_OWNER = OwnerType.Player;

export function isEnemyOwner(owner: OwnerType): boolean {
    return owner !== OwnerType.Neutral && owner !== OwnerType.Player;
}

export function isAttackableBy(targetOwner: OwnerType, attackerOwner: OwnerType): boolean {
    return targetOwner !== attackerOwner;
}

export function unitTypeName(type: UnitType): string {
    switch (type) {
        case UnitType.Infantry: return '步兵';
        case UnitType.Archer: return '弓兵';
        case UnitType.Heavy: return '重兵';
        case UnitType.Cavalry: return '骑兵';
        default: return '未知兵种';
    }
}

export function buildingTypeName(type: BuildingType): string {
    switch (type) {
        case BuildingType.InfantryCamp: return '步兵营';
        case BuildingType.ArcherCamp: return '弓兵营';
        case BuildingType.HeavyCamp: return '重兵营';
        case BuildingType.CavalryCamp: return '骑兵营';
        case BuildingType.Headquarters: return '大本营';
        case BuildingType.GoldWorkshop: return '生产处';
        default: return '未知建筑';
    }
}
