import { WORLD_WIDTH, WORLD_HEIGHT, COLORS } from '../config/constants.js';

/**
 * Top-down Indian city neighborhood ("The Last Mile Home")
 * World: 2400 x 1800
 *
 * Layout overview (y grows DOWN):
 *
 *   [ Apartment Block ]   [ PARK EDGE (dim) ]   [ HOME GATE (2120, 220) ]
 *          |                       |                        ^
 *          |               [ Service Lane ]                 | (Final Blackout Stretch)
 *          |                       |                        |
 *   [ SHORTCUT GALI ] --- [ Upper Crossing ] -------- [ Main Road North ]
 *          ^                       ^                        ^
 *          |  (risky, dark,        |                        | (safer, lit, longer,
 *          |   battery pickup)     |                        |  ATM + Auto encounter)
 *          |                       |                        |
 *   [ Chai Tapri & Fork ] ----------------------------------+
 *          ^
 *          |
 *   [ METRO EXIT START (260, 1580) ]
 */

export const SPAWN_POINT = { x: 260, y: 1560 };
export const GOAL_ZONE = { x: 2110, y: 230, w: 220, h: 170 };

export const ROADS = [
    // Metro Exit Plaza (bottom-left)
    { x: 80, y: 1380, w: 460, h: 360, kind: 'footpath' },
    // South road leading up to Chai Tapri junction
    { x: 140, y: 1120, w: 280, h: 300, kind: 'asphalt' },
    // Junction plaza (Route Choice 1)
    { x: 140, y: 1000, w: 520, h: 200, kind: 'asphalt' },

    // ---- MAIN ROAD (East → North → Final Block) ----
    { x: 560, y: 1200, w: 1620, h: 220, kind: 'asphalt' },  // Lower East Avenue
    { x: 1920, y: 360, w: 260, h: 1060, kind: 'asphalt' },  // East Main Road going North
    // Connector from Junction to Lower East Avenue
    { x: 460, y: 1120, w: 200, h: 300, kind: 'asphalt' },

    // ---- SHORTCUT GALI (North → East → Upper Crossing) ----
    { x: 220, y: 480, w: 120, h: 560, kind: 'gali' },       // Narrow West Gali North
    { x: 220, y: 460, w: 720, h: 110, kind: 'gali' },       // Narrow North Gali East
    // Dead-end alcove with spare powerbank
    { x: 340, y: 720, w: 180, h: 100, kind: 'gali' },

    // ---- CENTRAL PARK & UPPER CROSSING (Route Choice 2) ----
    { x: 880, y: 380, w: 280, h: 280, kind: 'asphalt' },    // Upper Crossing
    { x: 1120, y: 200, w: 540, h: 340, kind: 'grass' },     // Neighborhood Park
    // Park Edge path (north of park)
    { x: 1040, y: 170, w: 940, h: 100, kind: 'footpath' },
    // Service Lane (south of park, narrow & shadowed)
    { x: 1120, y: 540, w: 840, h: 110, kind: 'gali' },

    // Final Apartment Gate Courtyard
    { x: 1920, y: 130, w: 400, h: 260, kind: 'footpath' }
];

// Solid colliding walls & buildings
export const BUILDINGS = [
    // Perimeter boundary buildings / compound walls
    { x: 0, y: 0, w: 2400, h: 130, label: '' },
    { x: 0, y: 1740, w: 2400, h: 60, label: '' },
    { x: 0, y: 130, w: 80, h: 1610, label: '' },
    { x: 2320, y: 130, w: 80, h: 1610, label: '' },

    // Left of Metro approach
    { x: 80, y: 130, w: 140, h: 990, label: 'OLD TENEMENT' },
    { x: 80, y: 1120, w: 60, h: 260, label: '' },

    // Between Metro plaza and Main Road connector
    { x: 540, y: 1420, w: 1780, h: 320, label: 'COMMERCIAL BLOCK' },

    // Block framing Shortcut Gali (West & South inside the loop)
    { x: 340, y: 820, w: 520, h: 180, label: 'CHAI TAPRI /\nCLOSED SHOPS' },
    { x: 660, y: 1000, w: 1260, h: 200, label: 'RESIDENTIAL COMPLEX' },
    { x: 520, y: 570, w: 360, h: 250, label: 'SHREE APTS' },
    { x: 340, y: 570, w: 180, h: 150, label: 'GODOWN' },

    // North-west block above Shortcut Gali
    { x: 220, y: 130, w: 660, h: 330, label: 'METRO DEPOT' },
    { x: 880, y: 130, w: 160, h: 250, label: 'TRANSFORMER' },

    // Park center trees/kiosk obstacle (leaves Park Edge north & Service Lane south)
    { x: 1160, y: 270, w: 460, h: 270, label: 'NEIGHBORHOOD\nPARK (CLOSED)' },
    { x: 1660, y: 270, w: 260, h: 270, label: 'CLINIC /\nSHUTTERED' },

    // South-east inner block between Service Lane and Lower East Avenue
    { x: 880, y: 650, w: 1040, h: 350, label: 'GATED COLONY\n(LOCKED)' },

    // East wall beside Main Road north
    { x: 2180, y: 390, w: 140, h: 1030, label: 'BUS DEPOT' },

    // Tiny watchman booth beside apartment gate (visual + solid)
    { x: 1940, y: 160, w: 72, h: 66, label: 'GUARD' }
];

// Decorative non-colliding landmarks & world signage
export const SIGNS = [
    { x: 260, y: 1660, text: 'METRO EXIT  •  11:42 PM', color: '#a9d5ff' },
    { x: 280, y: 1015, text: '↑ GALI (SHORTCUT)', color: '#c4b8ab' },
    { x: 560, y: 1175, text: 'MAIN ROAD (LIT) →', color: '#ffd59a' },
    { x: 430, y: 765, text: 'DEAD END', color: '#a9918b' },
    { x: 1380, y: 1385, text: 'ATM 24×7', color: '#5be3f5' },
    { x: 2050, y: 980, text: 'MAIN ROAD ↑', color: '#ffd59a' },
    { x: 1095, y: 220, text: 'PARK EDGE →', color: '#9ed9b6' },
    { x: 1095, y: 590, text: 'SERVICE LANE →', color: '#c4b8ab' },
    { x: 2120, y: 155, text: 'APARTMENT GATE  [HOME]', color: '#7dffb8' }
];

// Streetlamps & light sources
// safe: reduces stress when standing nearby
export const STREETLAMPS = [
    // Metro Exit (tube light)
    { id: 'metro_1', x: 260, y: 1520, radius: 220, color: COLORS.lampTube, intensity: 1.9, safe: true, state: 'on' },
    { id: 'metro_2', x: 280, y: 1300, radius: 185, color: COLORS.lampWarm, intensity: 1.6, safe: true, state: 'on' },

    // Chai Tapri corner (Encounter 1 kills this lamp!)
    { id: 'chai_lamp', x: 380, y: 1080, radius: 210, color: COLORS.lampWarm, intensity: 1.8, safe: true, state: 'on', encounterTarget: 'chai' },

    // Main Road — longer, better lit avenue
    { id: 'main_1', x: 740, y: 1290, radius: 205, color: COLORS.lampWarm, intensity: 1.65, safe: true, state: 'on' },
    { id: 'main_2', x: 1080, y: 1310, radius: 170, color: COLORS.lampDim, intensity: 1.25, safe: true, state: 'flicker' },
    { id: 'atm_light', x: 1380, y: 1390, radius: 220, color: COLORS.atmCyan, intensity: 2.0, safe: true, state: 'on' },
    { id: 'main_3', x: 1720, y: 1310, radius: 200, color: COLORS.lampWarm, intensity: 1.6, safe: true, state: 'on' },
    { id: 'main_4', x: 2050, y: 1260, radius: 205, color: COLORS.lampWarm, intensity: 1.6, safe: true, state: 'on' },
    { id: 'main_5', x: 2040, y: 920, radius: 180, color: COLORS.lampDim, intensity: 1.35, safe: true, state: 'flicker' },

    // Shortcut Gali — mostly dead, eerie flickering single bulb
    { id: 'gali_dead', x: 280, y: 690, radius: 120, color: COLORS.lampDim, intensity: 0.75, safe: false, state: 'flicker' },
    { id: 'gali_turn', x: 640, y: 515, radius: 125, color: COLORS.lampDim, intensity: 0.65, safe: false, state: 'flicker' },

    // Upper Crossing
    { id: 'cross_1', x: 960, y: 460, radius: 175, color: COLORS.lampWarm, intensity: 1.4, safe: true, state: 'on' },

    // Park Edge & Service Lane
    { id: 'park_1', x: 1390, y: 215, radius: 165, color: COLORS.lampTube, intensity: 1.2, safe: true, state: 'flicker' },
    { id: 'service_1', x: 1500, y: 595, radius: 120, color: COLORS.lampDim, intensity: 0.7, safe: false, state: 'flicker' },

    // Final stretch (Encounter 3 causes blackout here!)
    { id: 'final_1', x: 2050, y: 620, radius: 190, color: COLORS.lampWarm, intensity: 1.5, safe: true, state: 'on', encounterTarget: 'blackout' },
    { id: 'final_2', x: 2050, y: 400, radius: 175, color: COLORS.lampWarm, intensity: 1.45, safe: true, state: 'on', encounterTarget: 'blackout' },

    // Home Apartment Gate (always bright green/warm safe beacon!)
    { id: 'gate_beacon', x: 2120, y: 225, radius: 265, color: COLORS.gateGreen, intensity: 2.2, safe: true, state: 'on' }
];

// Spare battery / powerbank pickups
export const PICKUPS = [
    { id: 'pb_gali', x: 455, y: 765, label: 'Powerbank (Gali Alcove)' },
    { id: 'pb_atm', x: 1470, y: 1390, label: 'Powerbank (ATM Ledge)' },
    { id: 'pb_park', x: 1650, y: 215, label: 'Powerbank (Park Bench)' }
];

// Parked vehicles for environmental realism (small solid props)
export const PROPS = [
    { x: 440, y: 1460, key: 'auto_rickshaw', angle: -18, w: 68, h: 42 },
    { x: 242, y: 890, key: 'scooter', angle: 88, w: 20, h: 40 },
    { x: 860, y: 535, key: 'scooter', angle: 12, w: 42, h: 22 },
    { x: 1860, y: 1245, key: 'scooter', angle: -8, w: 42, h: 22 }
];

// Trigger zones for the 3 environmental encounters & route tracking
export const TRIGGER_ZONES = {
    encounterChai: { x: 220, y: 1020, w: 290, h: 110 },
    encounterAuto: { x: 1020, y: 1210, w: 260, h: 200 },
    encounterGali: { x: 220, y: 580, w: 120, h: 190 },
    encounterBlackout: { x: 1830, y: 420, w: 350, h: 260 },
    routeMain: { x: 640, y: 1200, w: 340, h: 220 },
    routeGali: { x: 220, y: 840, w: 120, h: 170 },
    routePark: { x: 1160, y: 170, w: 260, h: 100 },
    routeService: { x: 1180, y: 540, w: 260, h: 110 },
    atmNote: { x: 1280, y: 1240, w: 220, h: 175 },
    forkNote: { x: 180, y: 1140, w: 240, h: 120 }
};

export const WORLD_BOUNDS = { width: WORLD_WIDTH, height: WORLD_HEIGHT };
