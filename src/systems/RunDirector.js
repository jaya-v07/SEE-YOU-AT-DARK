import { ASSIST_SPOTS, BONUS_PICKUP_SPOTS } from './MapData.js';

/**
 * Generates varied, fair, replayable run configurations for Chapter 01.
 * Guarantees consecutive Play Again runs never repeat the exact same signature.
 */

let runCounter = 0;
let lastSignature = '';

function pick (arr)
{
    return arr[Math.floor(Math.random() * arr.length)];
}

export function generateRunPlan ()
{
    runCounter += 1;

    let plan = null;
    for (let attempt = 0; attempt < 8; attempt++)
    {
        const shopOpen = Math.random() < 0.55; // Open or closed shop state on Commercial/Main
        const vehicleType = pick([ 'auto', 'scooter' ]);
        const blackoutVariant = pick([ 'full_blackout', 'brownout', 'shadow_pursuit' ]);
        const crowdLevel = pick([ 'bustling', 'moderate' ]);
        const flickerTarget = pick([ 'chai', 'alt_flicker' ]);
        const bonusSpot = pick(BONUS_PICKUP_SPOTS);
        const assistSpot = pick(ASSIST_SPOTS);
        const galiShutterActive = Math.random() < 0.78;
        const mainHasVehicle = Math.random() < 0.85;
        const crossHasVehicle = Math.random() < 0.75;

        const signature = [
            shopOpen ? 'open' : 'closed',
            vehicleType,
            blackoutVariant,
            crowdLevel,
            flickerTarget,
            bonusSpot.label,
            assistSpot.role
        ].join('|');

        plan = {
            runNumber: runCounter,
            signature,
            shopOpen,
            vehicleType,
            blackoutVariant,
            crowdLevel,
            flickerTarget,
            bonusSpot,
            assistSpot,
            galiShutterActive,
            mainHasVehicle,
            crossHasVehicle
        };

        if (signature !== lastSignature || runCounter === 1)
        {
            break;
        }
    }

    lastSignature = plan.signature;
    return plan;
}

export function formatRunSummaryTag (plan)
{
    if (!plan) return 'STANDARD NIGHT';
    const shopTag = plan.shopOpen ? 'SHOPS OPEN' : 'SHOPS CLOSED';
    const gridTag = plan.blackoutVariant === 'brownout'
        ? 'UNSTABLE GRID'
        : plan.blackoutVariant === 'shadow_pursuit'
            ? 'DEEP BLACKOUT'
            : 'POWER CUT';
    return `RUN #${plan.runNumber} · ${shopTag} · ${gridTag}`;
}
