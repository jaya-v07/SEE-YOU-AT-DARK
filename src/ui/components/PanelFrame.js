import { UI_COLORS } from '../theme.js';

/**
 * Draws a sharp, matte charcoal architectural panel with a 1px hairline border
 * and optional subtle L-bracket corner ticks. Zero rounded cards, zero neon glow.
 */
export function createPanelFrame (scene, x, y, width, height, options = {})
{
    const {
        originX = 0,
        originY = 0,
        fillColor = UI_COLORS.panelBg,
        fillAlpha = 0.86,
        borderColor = UI_COLORS.borderIdle,
        borderAlpha = 0.95,
        lineWidth = 1,
        cornerTicks = true,
        tickLength = 8,
        tickColor = UI_COLORS.borderFocus,
        tickAlpha = 0.7
    } = options;

    const left = x - width * originX;
    const top = y - height * originY;

    const gfx = scene.add.graphics();
    gfx.fillStyle(fillColor, fillAlpha);
    gfx.fillRect(left, top, width, height);

    gfx.lineStyle(lineWidth, borderColor, borderAlpha);
    gfx.strokeRect(left, top, width, height);

    if (cornerTicks && tickLength > 0)
    {
        const t = Math.min(tickLength, Math.floor(width / 4), Math.floor(height / 4));
        gfx.lineStyle(1, tickColor, tickAlpha);
        // Top-left
        gfx.lineBetween(left, top + t, left, top);
        gfx.lineBetween(left, top, left + t, top);
        // Top-right
        gfx.lineBetween(left + width - t, top, left + width, top);
        gfx.lineBetween(left + width, top, left + width, top + t);
        // Bottom-left
        gfx.lineBetween(left, top + height - t, left, top + height);
        gfx.lineBetween(left, top + height, left + t, top + height);
        // Bottom-right
        gfx.lineBetween(left + width - t, top + height, left + width, top + height);
        gfx.lineBetween(left + width, top + height - t, left + width, top + height);
    }

    return gfx;
}
