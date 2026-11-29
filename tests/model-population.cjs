// Reproducible broad-phase workload model. Counts candidates, independent of
// host timing. Dense battle is the worst case, even with a spatial index.
require('./source-runtime.cjs');
const assert = require('node:assert/strict');
const { UnitGrid } = require('../assets/scripts/Battle/UnitGrid');
const { getUnitProductionStats } = require('../assets/scripts/Core/GameConfig');
const scene = require('node:fs').readFileSync(require('node:path').join(__dirname,'../assets/Scene/BattleScene_Hard.scene'),'utf8');
const config = JSON.parse(scene).find(obj => obj.unitPrefabs);
const n = config.maxUnitsSafetyLimit;
const theoretical = config.bases.length * [0,1,2,3].reduce((sum,t) => sum + getUnitProductionStats(t,1).cap,0);
console.log('Hard: level-1 slots', theoretical, 'active limit', n);
for (const spacing of [85,5]) {
    const grid = new UnitGrid();
    const points = Array.from({length:n},(_,i) => [i%25*spacing, Math.floor(i/25)*spacing]);
    points.forEach(([x,y],i) => grid.update(i,x,y));
    let tested = 0;
    for (const [x,y] of points) {
        const candidates = new Set(grid.near(x,y,198));
        tested += candidates.size;
        // Check the broad phase keeps every unit actually in range.
        points.forEach(([u,v],i) => {
            if ((u-x)**2+(v-y)**2 <= 198**2) assert.ok(candidates.has(i));
        });
    }
    console.log('spacing',spacing,'candidate visits',tested,'all-pairs',n*n);
}
