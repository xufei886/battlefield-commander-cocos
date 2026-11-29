import { BattleResult } from './BattleRound';
import type { BattleDifficulty } from './GameTypes';

export const RESOURCE_CAP = [0.8, 1.2, 1.8] as const;
const REWARDS: Record<BattleResult, readonly number[]> = {
    Victory: [1200, 2400, 4200], Defeat: [150, 300, 500],
    Timeout: [450, 850, 1500], Forfeit: [0, 0, 0],
};
const RESULT_FACTOR = { Victory: 1, Defeat: 0.35, Timeout: 0.6, Forfeit: 0 };

export interface RewardBreakdown { base: number; bonus: number; total: number; multiplier: number; }
export const TRAINING_GOLD = 200;
const DEFEAT = { fullSeconds: 300, fullDamage: 2000, fullCaptures: 2, waiting: 0.10, damage: 0.65, captures: 0.25 };

export function settlement(difficulty: BattleDifficulty, result: BattleResult, resources: number,
    seconds: number, damage: number, captures: number): RewardBreakdown {
    const multiplier = Math.max(0, Math.min(resources, RESOURCE_CAP[difficulty])) * RESULT_FACTOR[result];
    let base = REWARDS[result][difficulty];
    if (result === BattleResult.Defeat) {
        const activity = DEFEAT.waiting + DEFEAT.damage * Math.min(1, Math.max(0, damage)/DEFEAT.fullDamage)
            + DEFEAT.captures * Math.min(1, Math.max(0, captures)/DEFEAT.fullCaptures);
        base = Math.floor(base * activity * Math.min(1, Math.max(0, seconds)/DEFEAT.fullSeconds));
    }
    const total = Math.floor(base * (1 + multiplier));
    return { base, bonus: total - base, total, multiplier };
}
