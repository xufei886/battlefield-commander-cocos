import { BattleDifficulty } from './GameTypes';

/**
 * Runtime-only battle launch parameters.
 *
 * Important:
 * - If MainMenuController explicitly calls setDifficulty(), BattleScene uses that value once.
 * - If you directly load BattleScene_Easy / BattleScene_Medium / BattleScene_Hard, leave this null,
 *   and BattleSceneController will use its Inspector Debug Difficulty.
 *
 * This fixes the old issue where selectedDifficulty defaulted to Easy forever,
 * causing Medium/Hard scenes to still reward as Easy.
 */
export class BattleRuntimeData {
    static selectedDifficulty: BattleDifficulty | null = null;

    static setDifficulty(difficulty: BattleDifficulty): void {
        this.selectedDifficulty = difficulty;
    }

    static consumeDifficulty(defaultDifficulty: BattleDifficulty): BattleDifficulty {
        const value = this.selectedDifficulty ?? defaultDifficulty;
        this.selectedDifficulty = null;
        return value;
    }

    static clear(): void {
        this.selectedDifficulty = null;
    }
}
