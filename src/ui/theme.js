/**
 * Centralized UI design tokens for SEE YOU AT DARK.
 * Aesthetic: Cinematic psychological horror — matte charcoal, off-white type,
 * muted danger red, subtle amber warnings, sharp architectural hairlines.
 * Gameplay lighting colors remain untouched in src/config/constants.js.
 */

export const UI_COLORS = {
    // Surfaces (hex numbers for Phaser graphics / rectangles)
    voidBg: 0x08090c,
    panelBg: 0x0d0f14,
    panelElevated: 0x13161d,
    trackBg: 0x1b1e26,
    rowHover: 0x181b22,
    overlayScrim: 0x050608,

    // Hairlines & borders
    borderIdle: 0x2c303a,
    borderFocus: 0x6f737d,
    borderActive: 0xe6e1d6,
    divider: 0x22262f,

    // Semantic accents (desaturated, restrained)
    danger: 0x9e3838,
    dangerBright: 0xc24f4f,
    amber: 0xb5833e,
    amberBright: 0xd4a462,
    safe: 0x527362,
    safeBright: 0x739c87,
    offWhite: 0xe8e3d9,

    // Muted stress meter states
    stressCalm: 0x628c74,
    stressUneasy: 0xc4944e,
    stressPanicked: 0xb85252,

    // CSS string tokens for Phaser Text
    css: {
        bgHex: '#08090c',
        textPrimary: '#e8e3d9',
        textSecondary: '#b2ada3',
        textMuted: '#8a857c',
        textDanger: '#d47070',
        textAmber: '#deb06c',
        textSafe: '#8bc0a3',
        textOff: '#6d6b66'
    }
};

export const UI_FONTS = {
    display: 'Georgia, "Times New Roman", serif',
    ui: 'system-ui, -apple-system, "Segoe UI", BlinkMacSystemFont, sans-serif',
    mono: 'ui-monospace, "SFMono-Regular", Menlo, Monaco, Consolas, monospace'
};

export const UI_DEPTH = {
    hud: 10,
    prompt: 20,
    dialogue: 40,
    phone: 60,
    pause: 80,
    settings: 100
};

export const UI_SPACE = {
    marginX: 24,
    marginY: 20,
    padSm: 10,
    padMd: 16,
    padLg: 24
};
