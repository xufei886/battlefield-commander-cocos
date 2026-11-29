// Scenario durations below are balance assumptions; timeout uses the game clock.
// Asset data limits the attainable bonus for each map.
require('./source-runtime.cjs');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { battleReward, RESOURCE_CAP } = require('../assets/scripts/Core/BattleEconomy');
const { RESOURCE_MULTIPLIER, DIFFICULTY_TIME_LIMIT } = require('../assets/scripts/Core/GameConfig');

const rate = (reward, minutes) => (reward/minutes).toFixed(1);
for (const [d, map] of ['Easy','Medium','Hard'].entries()) {
    const scene = JSON.parse(readFileSync(join(__dirname,'../assets/Scene/BattleScene_' + map + '.scene')));
    const points = scene.filter(x => 'resourceType' in x);
    const holdings = points.reduce((sum,p) => sum + (p.multiplierOverride || RESOURCE_MULTIPLIER[p.resourceType]),0);
    const limit = DIFFICULTY_TIME_LIMIT[d]/60;
    const winMinutes = limit/2;
    const defeatMinutes = limit/4;
    const win = battleReward(d,'Victory',0);
    const lowDefeat = battleReward(d,'Defeat',0);
    const highDefeat = battleReward(d,'Defeat',holdings);
    const breakevenSeconds = 60*highDefeat/(win/winMinutes);
    console.log(map, {
        effectiveMaxBonus:Math.min(holdings,RESOURCE_CAP[d]),
        victoryGoldPerMinuteAtHalfLimit:rate(win,winMinutes),
        defeatGoldPerMinuteAtQuarterLimit:[rate(lowDefeat,defeatMinutes),rate(highDefeat,defeatMinutes)],
        timeoutGoldPerMinute:[rate(battleReward(d,'Timeout',0),limit),rate(battleReward(d,'Timeout',holdings),limit)],
        maxBonusDefeatBreakevenSeconds:breakevenSeconds.toFixed(1),
        repeatForfeit100:Array.from({length:100},() => battleReward(d,'Forfeit',holdings)).reduce((a,b) => a+b,0),
    });
}
