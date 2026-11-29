import { BattleResult } from './BattleRound';
import type { BattleDifficulty } from './GameTypes';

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
