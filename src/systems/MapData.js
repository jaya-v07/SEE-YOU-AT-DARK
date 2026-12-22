import { WORLD_WIDTH, WORLD_HEIGHT, COLORS } from '../config/constants.js';

/**
 * Extended top-down Indian city neighborhood ("Chapter 01: The Last Mile")
 * World: 3400 x 2100
 *
 * Three primary routes from the 3-Way Junction (Chai Tapri):
 *   1. SHORTCUT GALI (North)     — shortest, darkest, narrow alleys + powerbank alcove
 *   2. COMMERCIAL STREET (Center)— medium, populated crowd + shops + passing traffic
 *   3. MAIN ROAD (South-East)    — longest, widest, best lit + ATM 24x7 safe zone
 *
 * Optional mid-route cross-street connects Commercial Street East -> Main Road.
 * All routes converge at Upper Crossing / East Boulevard -> Final Apartment Gate.
 */

export const SPAWN_POINT = { x: 260, y: 1840 };
export const GOAL_ZONE = { x: 3120, y: 230, w: 220, h: 160 };

export const ROADS = [
    // Metro Exit Plaza (bottom-left)
    { x: 80, y: 1660, w: 460, h: 360, kind: 'footpath' },
    // South approach leading north to 3-Way Junction
    { x: 140, y: 1320, w: 280, h: 340, kind: 'asphalt' },
    // 3-Way Junction Plaza (Route Choice Hub)
    { x: 140, y: 1180, w: 720, h: 220, kind: 'asphalt' },

    // ---- ROUTE 1: MAIN ROAD (South → East → North → Gate) ----
    { x: 620, y: 1400, w: 240, h: 160, kind: 'asphalt' },     // Connector down from junction
    { x: 620, y: 1560, w: 2560, h: 220, kind: 'asphalt' },    // Lower East Avenue (wide, lit)
    { x: 1780, y: 1780, w: 260, h: 80, kind: 'footpath' },    // 24x7 ATM alcove
    { x: 2920, y: 380, w: 260, h: 1180, kind: 'asphalt' },    // East Boulevard North

    // ---- ROUTE 2: COMMERCIAL STREET (Center Bazaar → Upper Crossing) ----
    { x: 640, y: 840, w: 220, h: 340, kind: 'market' },       // West Bazaar approach
    { x: 640, y: 800, w: 1000, h: 40, kind: 'footpath' },     // Bazaar North sidewalk
    { x: 860, y: 840, w: 1020, h: 200, kind: 'market' },      // Market Bazaar Strip
    { x: 860, y: 1040, w: 1020, h: 40, kind: 'footpath' },    // Bazaar South sidewalk
    { x: 1640, y: 640, w: 240, h: 200, kind: 'market' },      // Commercial North Connector
    // Optional cross-street linking Commercial Street East -> Main Road
    { x: 1880, y: 880, w: 1040, h: 130, kind: 'asphalt' },

    // ---- ROUTE 3: SHORTCUT GALI (North → East → Upper Crossing) ----
    { x: 220, y: 460, w: 130, h: 720, kind: 'gali' },         // Narrow West Gali North
    { x: 350, y: 740, w: 190, h: 110, kind: 'gali' },         // Dead-end powerbank alcove
    { x: 220, y: 460, w: 1420, h: 120, kind: 'gali' },        // Narrow North Gali East
    { x: 920, y: 380, w: 160, h: 80, kind: 'gali' },          // Breather pocket alcove

    // ---- UPPER CROSSING & PARK / SERVICE LANE SPLIT ----
    { x: 1640, y: 380, w: 320, h: 260, kind: 'asphalt' },     // Upper Crossing
    { x: 1760, y: 120, w: 120, h: 260, kind: 'footpath' },    // Park Edge connector
    { x: 1880, y: 120, w: 1040, h: 140, kind: 'footpath' },   // Park Edge Path (North)
    { x: 1960, y: 260, w: 640, h: 260, kind: 'grass' },       // Park lawn (visual behind wall)
    { x: 1960, y: 520, w: 960, h: 120, kind: 'gali' },        // Service Lane (South)

    // Final Apartment Gate Courtyard
    { x: 2920, y: 120, w: 400, h: 260, kind: 'footpath' }
];

// Solid colliding walls & buildings (exact complement of ROADS inside 3400x2100)
export const BUILDINGS = [
    // Perimeter compound walls
    { x: 0, y: 0, w: 3400, h: 120, label: '' },
    { x: 0, y: 2020, w: 3400, h: 80, label: '' },
    { x: 0, y: 120, w: 80, h: 1900, label: '' },
    { x: 3320, y: 120, w: 80, h: 1900, label: '' },

    // Left of Metro approach
    { x: 80, y: 120, w: 140, h: 1200, label: 'OLD TENEMENT' },
    { x: 80, y: 1320, w: 60, h: 340, label: '' },

    // Between Metro plaza and Main Road
    { x: 420, y: 1400, w: 120, h: 260, label: 'SHUTTERED\nSTALLS' },
    { x: 540, y: 1400, w: 80, h: 380, label: '' },
    { x: 540, y: 1780, w: 1240, h: 240, label: 'METRO YARD' },
    { x: 1780, y: 1860, w: 260, h: 160, label: 'ATM WALL' },
    { x: 2040, y: 1780, w: 1280, h: 240, label: 'BUS TERMINAL\n(CLOSED)' },

    // Inner block between Shortcut Gali and West Bazaar
    { x: 350, y: 850, w: 290, h: 330, label: 'CHAI TAPRI &\nCLOSED SHOPS' },
    { x: 350, y: 580, w: 190, h: 160, label: 'OLD GODOWN' },
    { x: 540, y: 580, w: 1100, h: 220, label: 'SHREE APTS &\nMEDICAL ROW' },
    { x: 540, y: 800, w: 100, h: 50, label: '' },

    // Inner blocks between Commercial Street and Main Road
    { x: 860, y: 1080, w: 1020, h: 480, label: 'GANDHI MARKET\nCOMPLEX' },
    { x: 1880, y: 1010, w: 1040, h: 550, label: 'RESIDENTIAL\nCOLONY (LOCKED)' },
    { x: 1880, y: 640, w: 1040, h: 240, label: 'GATED COLONY\n(LOCKED)' },

    // North blocks above Shortcut Gali
    { x: 220, y: 120, w: 700, h: 340, label: 'METRO DEPOT' },
    { x: 920, y: 120, w: 160, h: 260, label: 'SUBSTATION' },
    { x: 1080, y: 120, w: 560, h: 340, label: 'RAILWAY YARD' },
    { x: 1640, y: 120, w: 120, h: 260, label: '' },

    // Park & Clinic between Park Edge and Service Lane
    { x: 1880, y: 260, w: 80, h: 120, label: '' },
    { x: 1960, y: 260, w: 640, h: 260, label: 'NEIGHBORHOOD\nPARK (CLOSED)' },
    { x: 2600, y: 260, w: 320, h: 260, label: 'CLINIC /\nSHUTTERED' },

    // East wall beside East Boulevard North
    { x: 3180, y: 380, w: 140, h: 1400, label: 'BUS DEPOT' },

    // Watchman booth beside apartment gate
    { x: 2945, y: 155, w: 72, h: 66, label: 'GUARD' }
];

// Decorative shopfronts placed along Commercial Street & Main Road (visuals dynamically reflect open/closed)
export const SHOPFRONTS = [
    { id: 'shop_kirana', x: 1120, y: 800, w: 120, h: 22, label: 'GUPTA KIRANA' },
    { id: 'shop_medical', x: 1420, y: 800, w: 130, h: 22, label: 'SHARMA MEDICAL' },
    { id: 'shop_bakery', x: 1260, y: 1058, w: 125, h: 22, label: 'NIGHT BAKERY' },
    { id: 'shop_tea', x: 1580, y: 1560, w: 120, h: 22, label: 'CHAI CORNER' }
];

// World signage (unlit emissive style so navigation always reads cleanly)
export const SIGNS = [
    { x: 260, y: 1950, text: 'METRO EXIT', color: '#a9d5ff' },
    { x: 285, y: 1152, text: '↑ GALI (SHORTCUT)', color: '#c4b8ab' },
    { x: 750, y: 1152, text: '↑ COMMERCIAL STREET', color: '#a8e6cf' },
    { x: 740, y: 1428, text: 'MAIN ROAD (LIT) ↓→', color: '#ffd59a' },
    { x: 445, y: 795, text: 'DEAD END', color: '#a9918b' },
    { x: 1000, y: 412, text: 'SHELTER ALCOVE', color: '#b4bccf' },
    { x: 1350, y: 940, text: 'MARKET BAZAAR →', color: '#d0f0c0' },
    { x: 2400, y: 945, text: '← BAZAAR  |  MAIN ROAD →', color: '#ffd59a' },
    { x: 1910, y: 1815, text: 'ATM 24×7', color: '#5be3f5' },
    { x: 3050, y: 1220, text: 'EAST BLVD ↑', color: '#ffd59a' },
    { x: 1825, y: 205, text: 'PARK EDGE →', color: '#9ed9b6' },
    { x: 2130, y: 580, text: 'SERVICE LANE →', color: '#c4b8ab' },
    { x: 3120, y: 155, text: 'APARTMENT GATE  [HOME]', color: '#7dffb8' }
];

// Streetlamps & light sources (keep count under maxLights: 44 including torch, glow, headlights)
// armAngle (radians): direction from pole base toward the lamp head (0 = pole on left, head pointing right)
export const STREETLAMPS = [
    // Metro Exit
    { id: 'metro_1', x: 260, y: 1810, radius: 225, color: COLORS.lampTube, intensity: 1.9, safe: true, state: 'on', kind: 'tube', armAngle: 0 },
    { id: 'metro_2', x: 280, y: 1500, radius: 185, color: COLORS.lampWarm, intensity: 1.55, safe: true, state: 'on', kind: 'sodium', armAngle: Math.PI },

    // 3-Way Junction (encounter target: chai malfunction)
    { id: 'chai_lamp', x: 450, y: 1290, radius: 220, color: COLORS.lampWarm, intensity: 1.8, safe: true, state: 'on', kind: 'sodium', armAngle: -Math.PI / 2, encounterTarget: 'chai' },

    // Route 1: Main Road (longer, widest, well lit)
    { id: 'main_1', x: 740, y: 1670, radius: 215, color: COLORS.lampWarm, intensity: 1.7, safe: true, state: 'on', kind: 'sodium', armAngle: Math.PI / 2 },
    { id: 'main_2', x: 1180, y: 1660, radius: 205, color: COLORS.lampWarm, intensity: 1.6, safe: true, state: 'on', kind: 'sodium', armAngle: -Math.PI / 2 },
    { id: 'main_3', x: 1560, y: 1665, radius: 180, color: COLORS.lampDim, intensity: 1.35, safe: true, state: 'flicker', kind: 'sodium', armAngle: Math.PI / 2, encounterTarget: 'alt_flicker' },
    { id: 'atm_light', x: 1910, y: 1805, radius: 230, color: COLORS.atmCyan, intensity: 2.0, safe: true, state: 'on', kind: 'atm', armAngle: -Math.PI / 2 },
    { id: 'main_4', x: 2340, y: 1665, radius: 210, color: COLORS.lampWarm, intensity: 1.65, safe: true, state: 'on', kind: 'sodium', armAngle: -Math.PI / 2 },
    { id: 'main_5', x: 2760, y: 1670, radius: 215, color: COLORS.lampWarm, intensity: 1.65, safe: true, state: 'on', kind: 'sodium', armAngle: Math.PI / 2 },
    { id: 'east_1', x: 3050, y: 1320, radius: 210, color: COLORS.lampWarm, intensity: 1.6, safe: true, state: 'on', kind: 'sodium', armAngle: Math.PI },
    { id: 'east_2', x: 3050, y: 950, radius: 200, color: COLORS.lampWarm, intensity: 1.55, safe: true, state: 'on', kind: 'sodium', armAngle: Math.PI },

    // Route 2: Commercial Street (brighter shop tubes mixed with flickering bulbs)
    { id: 'comm_1', x: 750, y: 1020, radius: 200, color: COLORS.lampTube, intensity: 1.6, safe: true, state: 'on', kind: 'tube', armAngle: Math.PI },
    { id: 'comm_2', x: 1160, y: 930, radius: 200, color: COLORS.shopWarm, intensity: 1.55, safe: true, state: 'on', kind: 'tube', armAngle: Math.PI / 2 },
    { id: 'comm_3', x: 1490, y: 930, radius: 185, color: COLORS.lampTube, intensity: 1.4, safe: true, state: 'flicker', kind: 'tube', armAngle: -Math.PI / 2, encounterTarget: 'alt_flicker' },
    { id: 'comm_4', x: 1760, y: 740, radius: 180, color: COLORS.lampWarm, intensity: 1.45, safe: true, state: 'on', kind: 'sodium', armAngle: 0 },
    { id: 'cross_mid', x: 2400, y: 945, radius: 160, color: COLORS.lampDim, intensity: 1.2, safe: true, state: 'flicker', kind: 'sodium', armAngle: Math.PI / 2 },

    // Route 3: Shortcut Gali (mostly dark, sparse eerie bulbs)
    { id: 'gali_dead', x: 285, y: 800, radius: 120, color: COLORS.lampDim, intensity: 0.75, safe: false, state: 'flicker', kind: 'gali', armAngle: 0 },
    { id: 'gali_mid', x: 640, y: 520, radius: 120, color: COLORS.lampDim, intensity: 0.65, safe: false, state: 'flicker', kind: 'gali', armAngle: Math.PI / 2 },
    { id: 'gali_alcove', x: 1000, y: 425, radius: 135, color: COLORS.lampWarm, intensity: 0.95, safe: true, state: 'flicker', kind: 'gali', armAngle: Math.PI / 2 },
    { id: 'gali_end', x: 1390, y: 520, radius: 120, color: COLORS.lampDim, intensity: 0.7, safe: false, state: 'flicker', kind: 'gali', armAngle: -Math.PI / 2 },

    // Upper Crossing
    { id: 'cross_1', x: 1790, y: 510, radius: 185, color: COLORS.lampWarm, intensity: 1.45, safe: true, state: 'on', kind: 'sodium', armAngle: Math.PI },

    // Park Edge & Service Lane
    { id: 'park_1', x: 2240, y: 190, radius: 170, color: COLORS.lampTube, intensity: 1.25, safe: true, state: 'flicker', kind: 'tube', armAngle: Math.PI / 2 },
    { id: 'park_2', x: 2660, y: 190, radius: 165, color: COLORS.lampTube, intensity: 1.2, safe: true, state: 'on', kind: 'tube', armAngle: Math.PI / 2 },
    { id: 'service_1', x: 2420, y: 580, radius: 125, color: COLORS.lampDim, intensity: 0.75, safe: false, state: 'flicker', kind: 'gali', armAngle: -Math.PI / 2 },

    // Final stretch (Encounter: blackout/brownout target)
    { id: 'final_1', x: 3050, y: 620, radius: 195, color: COLORS.lampWarm, intensity: 1.5, safe: true, state: 'on', kind: 'sodium', armAngle: Math.PI, encounterTarget: 'blackout' },
    { id: 'final_2', x: 3050, y: 410, radius: 180, color: COLORS.lampWarm, intensity: 1.45, safe: true, state: 'on', kind: 'sodium', armAngle: Math.PI, encounterTarget: 'blackout' },

    // Home Apartment Gate (always bright green/warm safe beacon!)
    { id: 'gate_beacon', x: 3120, y: 230, radius: 270, color: COLORS.gateGreen, intensity: 2.2, safe: true, state: 'on', kind: 'gate', armAngle: 0 }
];

// Core powerbank pickups (plus 1 extra randomized bonus pickup placed by RunDirector)
export const PICKUPS = [
    { id: 'pb_gali', x: 470, y: 795, label: 'Powerbank (Gali Alcove)' },
    { id: 'pb_atm', x: 1965, y: 1825, label: 'Powerbank (ATM Ledge)' },
    { id: 'pb_park', x: 2480, y: 190, label: 'Powerbank (Park Bench)' }
];

// Candidate safe spots for randomized extra powerbank per run
export const BONUS_PICKUP_SPOTS = [
    { x: 1000, y: 415, label: 'Powerbank (Substation Alcove)' },
    { x: 1460, y: 1055, label: 'Powerbank (Bakery Ledge)' },
    { x: 2380, y: 945, label: 'Powerbank (Cross-Street Step)' },
    { x: 2740, y: 1620, label: 'Powerbank (Bus Stop Bench)' }
];

// Candidate safe spots for the friendly assistance NPC (chosen per run)
export const ASSIST_SPOTS = [
    { x: 750, y: 1090, role: 'Chai Vendor', greeting: 'Still packing the stall, beta. Want me to walk you to the corner?' },
    { x: 1900, y: 1740, role: 'ATM Security Guard', greeting: 'Late night. You can stand under the light here or I’ll alert Sharma ji ahead.' },
    { x: 1790, y: 465, role: 'Night Watchman', greeting: 'Power’s been dipping near the park. Need a quick torch check or company?' },
    { x: 2990, y: 1010, role: 'Auto Stand Driver', greeting: 'Waiting on a fare. Everything quiet ahead—want me to shine my headlight down the block?' }
];

// Parked vehicles for environmental realism (small solid props)
export const PROPS = [
    { x: 440, y: 1740, key: 'auto_rickshaw', angle: -18, w: 68, h: 42 },
    { x: 245, y: 970, key: 'scooter', angle: 88, w: 20, h: 40 },
    { x: 1690, y: 575, key: 'scooter', angle: 12, w: 42, h: 22 },
    { x: 2850, y: 1605, key: 'scooter', angle: -8, w: 42, h: 22 },
    { x: 1010, y: 820, key: 'scooter', angle: 4, w: 42, h: 22 }
];

// Trigger zones for routes, choices, and encounters
export const TRIGGER_ZONES = {
    forkNote: { x: 140, y: 1310, w: 300, h: 110 },
    encounterChai: { x: 220, y: 1185, w: 500, h: 115 },

    // Route detection
    routeMain: { x: 620, y: 1480, w: 300, h: 300 },
    routeCommercial: { x: 640, y: 920, w: 220, h: 240 },
    routeGali: { x: 220, y: 920, w: 130, h: 240 },
    routeCross: { x: 2080, y: 880, w: 260, h: 130 },
    routePark: { x: 1920, y: 120, w: 260, h: 140 },
    routeService: { x: 1980, y: 520, w: 260, h: 120 },

    // Encounter zones
    encounterAutoMain: { x: 1180, y: 1560, w: 260, h: 220 },
    encounterTrafficCross: { x: 2220, y: 880, w: 240, h: 130 },
    encounterCrowd: { x: 960, y: 840, w: 240, h: 200 },
    encounterShopComm: { x: 1340, y: 800, w: 220, h: 240 },
    encounterShopMain: { x: 1520, y: 1560, w: 220, h: 220 },
    encounterGali: { x: 220, y: 610, w: 130, h: 190 },
    encounterUpper: { x: 1640, y: 380, w: 320, h: 260 },
    encounterBlackout: { x: 2820, y: 420, w: 360, h: 250 },

    atmNote: { x: 1780, y: 1640, w: 260, h: 190 }
};

export const WORLD_BOUNDS = { width: WORLD_WIDTH, height: WORLD_HEIGHT };
