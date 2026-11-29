import { BattleStats } from './BattleStats';
export enum BattleResult {
    Victory = 'Victory',
    Defeat = 'Defeat',
    Timeout = 'Timeout',
    Forfeit = 'Forfeit',
}

export const RESULT_TITLE: Record<BattleResult, string> = {
    Victory: '胜利', Defeat: '失败', Timeout: '时间结束', Forfeit: '主动撤退',
};

export class BattleRound {
    readonly stats = new BattleStats();
    phase: 'preparing' | 'running' | 'settled' | 'exiting' = 'preparing';

    get running(): boolean { return this.phase === 'running'; }

    start(): void {
        if (this.phase === 'preparing') this.phase = 'running';
    }

    settle(): boolean {
        if (!this.running) return false;
        this.phase = 'settled';
        return true;
    }

    exit(): void { this.phase = 'exiting'; }
}
