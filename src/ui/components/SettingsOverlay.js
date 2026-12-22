import Phaser from 'phaser';
import { UI_COLORS, UI_FONTS, UI_DEPTH } from '../theme.js';
import { loadSettings, saveSettings } from '../SaveStore.js';
import { createPanelFrame } from './PanelFrame.js';

const VIGNETTE_LABELS = [ 'LOW', 'STANDARD', 'HEAVY' ];

/**
 * Reusable matte-charcoal Settings overlay shared by TitleScene and PauseOverlay.
 * Supports keyboard navigation (UP/DOWN/W/S, LEFT/RIGHT/A/D, ENTER/SPACE, ESC)
 * and full mouse interaction. Persists directly via SaveStore.
 */
export class SettingsOverlay
{
    constructor (scene, options = {})
    {
        this.scene = scene;
        this.onChange = options.onChange ?? (() => {});
        this.onClose = options.onClose ?? (() => {});
        this.settings = loadSettings();
        this.isOpen = false;
        this.selectedIndex = 0;
        this.rows = [];
        this.container = null;
        this.onKeyDown = null;
    }

    open ()
    {
        if (this.isOpen) return;
        this.isOpen = true;
        this.settings = loadSettings();
        this.selectedIndex = 0;

        const { width, height } = this.scene.scale;
        const panelW = Math.min(460, width - 48);
        const panelH = Math.min(390, height - 48);
        const left = (width - panelW) / 2;
        const top = (height - panelH) / 2;

        this.container = this.scene.add.container(0, 0).setDepth(UI_DEPTH.settings);

        // Dark scrim keeping world dimly visible
        const scrim = this.scene.add.rectangle(0, 0, width, height, UI_COLORS.overlayScrim, 0.72)
            .setOrigin(0, 0)
            .setInteractive();
        this.container.add(scrim);

        // Sharp charcoal panel frame
        const frame = createPanelFrame(this.scene, left, top, panelW, panelH, {
            fillColor: UI_COLORS.panelBg,
            fillAlpha: 0.96,
            borderColor: UI_COLORS.borderFocus,
            tickColor: UI_COLORS.amberBright,
            tickLength: 10
        });
        this.container.add(frame);

        // Header
        this.container.add(this.scene.add.text(left + 26, top + 24, 'SETTINGS', {
            fontFamily: UI_FONTS.display,
            fontSize: '20px',
            color: UI_COLORS.css.textPrimary,
            letterSpacing: 4
        }));

        this.container.add(this.scene.add.text(left + panelW - 26, top + 29, 'ESC  CLOSE', {
            fontFamily: UI_FONTS.mono,
            fontSize: '10px',
            color: UI_COLORS.css.textMuted,
            letterSpacing: 1
        }).setOrigin(1, 0));

        const divider = this.scene.add.graphics();
        divider.lineStyle(1, UI_COLORS.divider, 1);
        divider.lineBetween(left + 26, top + 58, left + panelW - 26, top + 58);
        this.container.add(divider);

        // Setting definitions
        const defs = [
            {
                key: 'muted',
                label: 'AUDIO',
                getValue: () => (this.settings.muted ? 'MUTED' : 'ON'),
                adjust: () => this.updateSetting({ muted: !this.settings.muted })
            },
            {
                key: 'volume',
                label: 'VOLUME',
                getValue: () => `${Math.round(this.settings.volume * 100)}%`,
                adjust: (dir) =>
                {
                    const step = dir === 0 ? 0.1 : dir * 0.1;
                    let next = Math.round((this.settings.volume + step) * 10) / 10;
                    if (dir === 0 && next > 1) next = 0;
                    next = Phaser.Math.Clamp(next, 0, 1);
                    this.updateSetting({ volume: next, muted: next === 0 });
                }
            },
            {
                key: 'screenShake',
                label: 'CAMERA SHAKE',
                getValue: () => (this.settings.screenShake ? 'ON' : 'OFF'),
                adjust: () => this.updateSetting({ screenShake: !this.settings.screenShake })
            },
            {
                key: 'vignetteLevel',
                label: 'VIGNETTE',
                getValue: () => VIGNETTE_LABELS[this.settings.vignetteLevel],
                adjust: (dir) =>
                {
                    const delta = dir === 0 ? 1 : dir;
                    const next = (this.settings.vignetteLevel + delta + 3) % 3;
                    this.updateSetting({ vignetteLevel: next });
                }
            },
            {
                key: 'back',
                label: 'BACK',
                getValue: () => '',
                adjust: () => this.close()
            }
        ];

        this.rows = [];
        const startY = top + 78;
        const rowH = 42;
        const rowGap = 6;
        const innerW = panelW - 52;

        defs.forEach((def, idx) =>
        {
            const ry = startY + idx * (rowH + rowGap);
            const rx = left + 26;

            const bg = this.scene.add.rectangle(rx, ry, innerW, rowH, UI_COLORS.rowHover, 0)
                .setOrigin(0, 0);
            const bar = this.scene.add.rectangle(rx, ry + 8, 2, rowH - 16, UI_COLORS.amberBright, 0)
                .setOrigin(0, 0);

            const label = this.scene.add.text(rx + 14, ry + rowH / 2, def.label, {
                fontFamily: UI_FONTS.ui,
                fontSize: '13px',
                color: UI_COLORS.css.textSecondary,
                letterSpacing: 2.5
            }).setOrigin(0, 0.5);

            const value = this.scene.add.text(rx + innerW - 14, ry + rowH / 2, def.getValue(), {
                fontFamily: UI_FONTS.mono,
                fontSize: '12px',
                color: UI_COLORS.css.textPrimary,
                letterSpacing: 1
            }).setOrigin(1, 0.5);

            const hit = this.scene.add.zone(rx, ry, innerW, rowH)
                .setOrigin(0, 0)
                .setInteractive({ useHandCursor: true });

            hit.on(Phaser.Input.Events.GAMEOBJECT_POINTER_OVER, () =>
            {
                this.selectedIndex = idx;
                this.refresh();
            });

            hit.on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, (pointer) =>
            {
                this.selectedIndex = idx;
                const localX = pointer.x - rx;
                const dir = def.key === 'volume' || def.key === 'vignetteLevel'
                    ? (localX < innerW * 0.72 ? 0 : 1)
                    : 0;
                def.adjust(dir);
                this.refresh();
            });

            this.container.add([ bg, bar, label, value, hit ]);
            this.rows.push({ def, bg, bar, label, value });
        });

        // Subtle controls reference footer
        const footerDivider = this.scene.add.graphics();
        footerDivider.lineStyle(1, UI_COLORS.divider, 1);
        footerDivider.lineBetween(left + 26, top + panelH - 58, left + panelW - 26, top + panelH - 58);
        this.container.add(footerDivider);

        this.container.add(this.scene.add.text(
            width / 2,
            top + panelH - 32,
            'WASD/ARROWS MOVE  ·  SHIFT HURRY  ·  F/CLICK TORCH  ·  TAB PHONE  ·  ESC PAUSE',
            {
                fontFamily: UI_FONTS.mono,
                fontSize: '9px',
                color: UI_COLORS.css.textMuted,
                align: 'center'
            }
        ).setOrigin(0.5));

        this.refresh();
        this.attachKeyboard();
    }

    updateSetting (partial)
    {
        this.settings = saveSettings(partial);
        this.onChange(this.settings);
    }

    refresh ()
    {
        this.rows.forEach((row, idx) =>
        {
            const active = idx === this.selectedIndex;
            row.bg.setFillStyle(UI_COLORS.rowHover, active ? 0.9 : 0);
            row.bar.setAlpha(active ? 1 : 0);
            row.label.setColor(active ? UI_COLORS.css.textPrimary : UI_COLORS.css.textSecondary);
            const rawVal = row.def.getValue();
            if (rawVal)
            {
                row.value.setText(active ? `< ${rawVal} >` : rawVal);
                row.value.setColor(active ? UI_COLORS.css.textAmber : UI_COLORS.css.textSecondary);
            }
        });
    }

    attachKeyboard ()
    {
        const kb = this.scene.input.keyboard;
        if (!kb) return;

        this.onKeyDown = (event) =>
        {
            if (!this.isOpen) return;
            event.stopPropagation();

            if (event.code === 'Escape')
            {
                event.preventDefault();
                this.close();
            }
            else if (event.code === 'ArrowUp' || event.code === 'KeyW')
            {
                event.preventDefault();
                this.selectedIndex = (this.selectedIndex - 1 + this.rows.length) % this.rows.length;
                this.refresh();
            }
            else if (event.code === 'ArrowDown' || event.code === 'KeyS')
            {
                event.preventDefault();
                this.selectedIndex = (this.selectedIndex + 1) % this.rows.length;
                this.refresh();
            }
            else if (event.code === 'ArrowLeft' || event.code === 'KeyA')
            {
                event.preventDefault();
                this.rows[this.selectedIndex]?.def.adjust(-1);
                this.refresh();
            }
            else if (event.code === 'ArrowRight' || event.code === 'KeyD')
            {
                event.preventDefault();
                this.rows[this.selectedIndex]?.def.adjust(1);
                this.refresh();
            }
            else if (event.code === 'Enter' || event.code === 'Space')
            {
                event.preventDefault();
                this.rows[this.selectedIndex]?.def.adjust(0);
                this.refresh();
            }
        };

        kb.on('keydown', this.onKeyDown);
    }

    close ()
    {
        if (!this.isOpen) return;
        this.isOpen = false;
        if (this.onKeyDown && this.scene.input?.keyboard)
        {
            this.scene.input.keyboard.off('keydown', this.onKeyDown);
            this.onKeyDown = null;
        }
        if (this.container)
        {
            this.container.destroy();
            this.container = null;
        }
        this.rows = [];
        this.onClose();
    }

    destroy ()
    {
        this.close();
    }
}
