// One grid per battlefield. Coordinates are relative to UnitRoot.
export class UnitGrid<T> {
    private readonly buckets = new Map<string, Set<T>>();
    private readonly membership = new Map<T, string>();

    constructor(private readonly cellSize = 96) {}

    update(item: T, x: number, y: number): void {
        const key = Math.floor(x / this.cellSize) + ',' + Math.floor(y / this.cellSize);
        if (this.membership.get(item) === key) return;
        this.remove(item);
        let bucket = this.buckets.get(key);
        if (!bucket) this.buckets.set(key, bucket = new Set<T>());
        bucket.add(item);
        this.membership.set(item, key);
    }

    remove(item: T): void {
        const key = this.membership.get(item);
        if (key === undefined) return;
        const bucket = this.buckets.get(key)!;
        bucket.delete(item);
        if (!bucket.size) this.buckets.delete(key);
        this.membership.delete(item);
    }

    *near(x: number, y: number, radius: number): IterableIterator<T> {
        const minX = Math.floor((x - radius) / this.cellSize);
        const maxX = Math.floor((x + radius) / this.cellSize);
        const minY = Math.floor((y - radius) / this.cellSize);
        const maxY = Math.floor((y + radius) / this.cellSize);
        for (let row = minY; row <= maxY; row++) {
            for (let col = minX; col <= maxX; col++) {
                const bucket = this.buckets.get(col + ',' + row);
                if (bucket) yield* bucket;
            }
        }
    }
}
