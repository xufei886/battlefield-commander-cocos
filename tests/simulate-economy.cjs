// Income scenarios. Only timeout duration comes from the actual game clock.
require('./source-runtime.cjs');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { settlement } = require('../assets/scripts/Core/BattleEconomy');
const { RESOURCE_MULTIPLIER, DIFFICULTY_TIME_LIMIT } = require('../assets/scripts/Core/GameConfig');

for (const [d, map] of ['Easy','Medium','Hard'].entries()) {
    const scene = JSON.parse(readFileSync(join(__dirname,'../assets/Scene/BattleScene_' + map + '.scene')));
    const maxHolding = scene.filter(x => 'resourceType' in x)
        .reduce((sum,p) => sum + (p.multiplierOverride || RESOURCE_MULTIPLIER[p.resourceType]),0);
    const limit = DIFFICULTY_TIME_LIMIT[d];
    const cases = [
        ['rush loss','Defeat',12,0,0,0], ['idle loss','Defeat',300,0,0,0],
        ['active loss','Defeat',180,800,1,.15], ['upper-bound loss','Defeat',300,2000,2,maxHolding],
        ['victory','Victory',limit/2,0,0,0], ['timeout','Timeout',limit,0,0,maxHolding],
        ['withdraw','Forfeit',12,2000,2,maxHolding],
    ];
    for (const [name,result,seconds,damage,captures,holding] of cases) {
        const reward = settlement(d,result,holding,seconds,damage,captures);
        console.log(map,name,seconds+'s',reward.total+' gold',(60*reward.total/seconds).toFixed(1)+' gold/min');
    }
}
