// Captures count distinct locations captured during this round, including ones later lost.
export class BattleStats {
    seconds = 0;
    damage = 0;
    readonly resources = new Set<string>();
    readonly bases = new Set<string>();

    hit(amount: number, remainingHp: number): void {
        this.damage += Math.max(0, Math.min(amount, remainingHp));
    }

    get captures(): number { return this.resources.size + this.bases.size; }
}
