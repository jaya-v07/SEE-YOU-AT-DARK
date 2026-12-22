export const WORLD_WIDTH = 3400;
export const WORLD_HEIGHT = 2100;

export const GAME_WIDTH = 1024;
export const GAME_HEIGHT = 640;

export const COLORS = {
    bgNight: '#06070c',
    ambientDark: 0x5c6884,
    ambientBlackout: 0x23293a,

    asphalt: 0x2f3545,
    asphaltLine: 0x858fa6,
    galiConcrete: 0x252a38,
    footpath: 0x485063,
    footpathEdge: 0x67718a,
    parkGrass: 0x203a2d,
    marketTile: 0x3b3d4a,

    buildingWall: 0x232a3c,
    buildingRoof: 0x313a52,
    buildingTrim: 0x556280,
    shutterMetal: 0x434a5c,

    lampWarm: 0xffc07a,
    lampDim: 0xe39b56,
    lampTube: 0xd4ecff,
    shopWarm: 0xffd28f,
    atmCyan: 0x6be8fa,
    gateGreen: 0x6dffb0,
    phoneTorch: 0xfff3d4,
    autoHeadlight: 0xffe896,
    npcFriendly: 0x76d7c4,

    playerCloth: 0xd97373,
    playerDupatta: 0xf2b591,
    playerSkin: 0x8d5b42,
    playerHair: 0x120f14,

    shadowColor: 0x07080d,
    dangerRed: 0xe64848,
    stressAmber: 0xffa94d,
    batteryTeal: 0x5cd6b8,
    textPrimary: '#ece9e2',
    textMuted: '#b8bdd0'
};

export const TUNING = {
    playerWalkSpeed: 128,
    playerHurrySpeed: 185,
    playerRadius: 15,

    chapterTimeLimitSec: 240, // 4m 00s until apartment main gate locks

    flashlightRadius: 430,
    flashlightInnerDeg: 24,
    flashlightOuterDeg: 54,
    flashlightIntensity: 1.65,

    batteryDrainOn: 0.58,     // % per second when torch ON (~2.8 min full charge)
    batteryDrainIdle: 0.03,   // % per second phone standby
    batteryPickupAmount: 35,
    batteryLowThreshold: 22,

    stressRiseDarkOff: 3.8,   // % per second in darkness with torch OFF
    stressRiseDarkOn: 0.75,   // % per second in darkness with torch ON
    stressRiseHurryBonus: 0.9,// extra %/s while hurrying in dark
    stressRiseNearShadow: 12.0,
    stressRecoverLamp: 14.0,  // % per second inside a lit safe zone
    stressRecoverSafeGate: 22.0,
    stressRecoverCrowd: 7.5,  // slight calming near populated street
    shadowBaseSpeed: 74,
    shadowStunFactor: 0.15,   // slowdown while beam hits shadow
    shadowFlashlightRange: 330,
    shadowFlashlightHalfAngleRad: 0.44
};

export const THOUGHTS = {
    start: '11:42 PM. Gate locks in 4:00. Pick a route and reach home safely.',
    fork: 'Three ways home: Gali is shortest but dark. Commercial Street is busier. Main Road is longest and best lit.',
    chaiEncounter: 'The chai stall shutter rattled down. That streetlight is failing…',
    footsteps: 'Keep moving. Don’t look back—or slow it with the torch.',
    autoEncounter: 'Headlights approaching the intersection. Wait on the footpath or slip past.',
    scooterEncounter: 'A late delivery scooter is weaving down the lane. Stay clear of the beam.',
    galiEncounter: 'Something clanged shut in the lane. Move fast toward the exit.',
    atmSafe: 'The 24×7 ATM glow feels safer. Catch your breath for a second.',
    crowdSafe: 'Still people heading home on the bazaar strip. Feels less lonely here.',
    shopOpen: 'A shop shutter is still half-up—warm tube light spilling onto the street.',
    shopClosed: 'The kirana shutter is down tonight. Only a dull padlock bulb left.',
    assistSafe: 'A familiar face under the streetlight. Help is right here if you pause.',
    batteryFound: 'Spare powerbank left on the ledge. +35% battery.',
    batteryLow: 'Phone battery is low. Turn off the torch [F] under streetlights.',
    batteryDead: 'Torch died. Only the dim screen glow is left. Find the lights!',
    finalBlackout: 'Power cut on the last block! The apartment gate is just ahead—go!',
    finalBrownout: 'Voltage dipping—lamps are sputtering. Keep your eyes on the green gate beacon!',
    parkChoice: 'Park Edge is open but dim. Service Lane is narrower and shadowed.',
    highStress: 'Heart pounding. Step into a streetlight or crowd to steady your breathing.',
    timeWarning: 'Less than a minute until the main gate locks!',
    timeCritical: 'Twenty seconds left! Hurry to the gate!'
};
