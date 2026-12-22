export const WORLD_WIDTH = 2400;
export const WORLD_HEIGHT = 1800;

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

    buildingWall: 0x232a3c,
    buildingRoof: 0x313a52,
    buildingTrim: 0x556280,
    shutterMetal: 0x434a5c,

    lampWarm: 0xffc07a,
    lampDim: 0xe39b56,
    lampTube: 0xd4ecff,
    atmCyan: 0x6be8fa,
    gateGreen: 0x6dffb0,
    phoneTorch: 0xfff3d4,
    autoHeadlight: 0xffe896,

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
    playerWalkSpeed: 185,
    playerHurrySpeed: 255,
    playerRadius: 15,

    flashlightRadius: 430,
    flashlightInnerDeg: 24,
    flashlightOuterDeg: 54,
    flashlightIntensity: 1.65,

    batteryDrainOn: 0.85,     // % per second when torch ON (~2 mins full charge)
    batteryDrainIdle: 0.04,   // % per second phone standby
    batteryPickupAmount: 40,
    batteryLowThreshold: 22,

    stressRiseDarkOff: 5.8,   // % per second in darkness with torch OFF
    stressRiseDarkOn: 1.2,    // % per second in darkness with torch ON
    stressRiseHurryBonus: 1.4,// extra %/s while hurrying in dark
    stressRiseNearShadow: 15.0,
    stressRecoverLamp: 14.0,  // % per second inside a lit safe zone
    stressRecoverSafeGate: 22.0,
    shadowBaseSpeed: 84,
    shadowStunFactor: 0.15,   // slowdown while beam hits shadow
    shadowFlashlightRange: 330,
    shadowFlashlightHalfAngleRad: 0.44
};

export const THOUGHTS = {
    start: '11:42 PM. Last metro left. Just get to the apartment gate.',
    fork: 'Main Road is lit but longer. The Shortcut Gali is faster… and pitch black.',
    chaiEncounter: 'The chai stall shutter is down. Did that streetlight just die?',
    footsteps: 'Keep moving. Don’t look back—or check with the torch.',
    autoEncounter: 'An auto slowed down beside the footpath. Keep heading north.',
    galiEncounter: 'Something clanged shut in the lane. Move fast toward the exit.',
    atmSafe: 'The ATM light feels safer. Catch your breath for a second.',
    batteryFound: 'Spare powerbank left on the ledge. +38% battery.',
    batteryLow: 'Phone battery is low. Turn off the torch [F] under streetlights.',
    batteryDead: 'Torch died. Only the dim screen glow is left. Find the lights!',
    finalBlackout: 'Power cut on the last block! The apartment gate is just ahead—run!',
    parkChoice: 'Park edge is open but dim. Service lane is narrower and shadowed.',
    highStress: 'Heart pounding. Step into a streetlight to steady your breathing.'
};
