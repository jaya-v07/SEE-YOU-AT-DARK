import { UI_COLORS, UI_FONTS, UI_DEPTH } from '../theme.js';
import { createPanelFrame } from './PanelFrame.js';
import { MenuList } from './MenuList.js';

/**
 * Minimalist charcoal Pause Menu overlay.
 * Keeps the paused street dimly visible behind it.
 * Options: Resume, Settings, Restart, Main Menu.
 */
export class PauseOverlay
{
    constructor (scene, callbacks = {})
    {
        this.scene = scene;
        this.onResume = callbacks.onResume ?? (() => {});
        this.onSettings = callbacks.onSettings ?? (() => {});
        this.onRestart = callbacks.onRestart ?? (() => {});
        this.onMainMenu = callbacks.onMainMenu ?? (() => {});

        this.isOpen = false;
        this.container = null;
        this.menu = null;
    }

    open ()
    {
        if (this.isOpen) return;
        this.isOpen = true;

        const { width, height } = this.scene.scale;
        const panelW = Math.min(340, width - 48);
        const panelH = 300;
        const left = (width - panelW) / 2;
        const top = (height - panelH) / 2;

        this.container = this.scene.add.container(0, 0).setDepth(UI_DEPTH.pause);

        const scrim = this.scene.add.rectangle(0, 0, width, height, UI_COLORS.overlayScrim, 0.58)
            .setOrigin(0, 0)
            .setInteractive();
        this.container.add(scrim);

        const frame = createPanelFrame(this.scene, left, top, panelW, panelH, {
            fillColor: UI_COLORS.panelBg,
            fillAlpha: 0.94,
            borderColor: UI_COLORS.borderFocus,
            tickColor: UI_COLORS.offWhite,
            tickLength: 10
        });
        this.container.add(frame);

        this.container.add(this.scene.add.text(width / 2, top + 36, 'PAUSED', {
            fontFamily: UI_FONTS.display,
            fontSize: '22px',
            color: UI_COLORS.css.textPrimary,
            letterSpacing: 6
        }).setOrigin(0.5));

        const div = this.scene.add.graphics();
        div.lineStyle(1, UI_COLORS.divider, 1);
        div.lineBetween(left + 32, top + 64, left + panelW - 32, top + 64);
        this.container.add(div);

        this.menu = new MenuList(
            this.scene,
            width / 2,
            top + 84,
            [
                { label: 'Resume', primary: true, onSelect: () => this.onResume() },
                { label: 'Settings', onSelect: () => this.onSettings() },
                { label: 'Restart', onSelect: () => this.onRestart() },
                { label: 'Main Menu', onSelect: () => this.onMainMenu() }
            ],
            {
                width: panelW - 64,
                rowHeight: 38,
                gap: 6,
                align: 'center',
                fontSize: '13px',
                letterSpacing: 3
            }
        );
        this.container.add(this.menu.container);
    }

    setMenuEnabled (enabled)
    {
        this.menu?.setEnabled(enabled);
    }

    close ()
    {
        if (!this.isOpen) return;
        this.isOpen = false;
        this.menu?.destroy();
        this.menu = null;
        if (this.container)
        {
            this.container.destroy();
            this.container = null;
        }
    }

    destroy ()
    {
        this.close();
    }
}
