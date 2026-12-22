import Phaser from 'phaser';
import { UI_COLORS, UI_FONTS } from '../ui/theme.js';
import { hasCheckpoint, clearCheckpoint, loadSettings } from '../ui/SaveStore.js';
import { getAudioSystem } from '../systems/AudioSystem.js';
import { MenuList } from '../ui/components/MenuList.js';
import { SettingsOverlay } from '../ui/components/SettingsOverlay.js';

export class TitleScene extends Phaser.Scene
{
    constructor ()
    {
        super('TitleScene');
    }

    create ()
    {
        const { width, height } = this.scale;
        this.cameras.main.setBackgroundColor('#121621');

        this.buildAtmosphericBackground(width, height);

        const marginX = Math.max(48, Math.round(width * 0.085));

        // Eyebrow timestamp
        this.add.text(marginX, height * 0.20, '11:42 PM  ·  LAST MILE HOME', {
            fontFamily: UI_FONTS.mono,
            fontSize: '11.5px',
            color: '#e5b56c',
            letterSpacing: 3
        });

        // Main Title: SEE YOU AT DARK
        this.add.text(marginX, height * 0.245, 'SEE YOU\nAT DARK', {
            fontFamily: UI_FONTS.display,
            fontSize: Math.min(60, Math.round(width * 0.058)) + 'px',
            color: '#f5f1e8',
            lineSpacing: 6,
            letterSpacing: 7,
            shadow: { offsetX: 0, offsetY: 4, color: '#05070c', blur: 18, fill: true }
        });

        // Minimal hairline divider rule
        const rule = this.add.graphics();
        rule.lineStyle(2, 0xdca85c, 0.95);
        rule.lineBetween(marginX, height * 0.488, marginX + 70, height * 0.488);
        rule.lineStyle(1, 0x566075, 0.85);
        rule.lineBetween(marginX + 70, height * 0.488, marginX + 300, height * 0.488);

        // Restrained premise line
        this.add.text(
            marginX,
            height * 0.518,
            'The last metro left. Walk home under failing streetlights.',
            {
                fontFamily: UI_FONTS.ui,
                fontSize: '14.5px',
                color: '#d0cbc1',
                letterSpacing: 0.4,
                shadow: { offsetX: 0, offsetY: 2, color: '#06080d', blur: 8, fill: true }
            }
        );

        // Menu items
        const canContinue = hasCheckpoint();
        const savedSettings = loadSettings();
        this.audio = getAudioSystem();
        this.audio.setVolume(savedSettings.volume ?? 0.75);
        this.audio.setMuted(Boolean(savedSettings.muted));
        this.audio.setMode('title');

        this.unlockOnGesture = () =>
        {
            this.audio?.unlock();
        };
        this.input.on(Phaser.Input.Events.POINTER_DOWN, this.unlockOnGesture);
        this.input.keyboard?.on('keydown', this.unlockOnGesture);

        this.settingsOverlay = new SettingsOverlay(this, {
            onChange: (nextSettings) =>
            {
                this.audio?.unlock();
                this.audio?.setVolume(nextSettings.volume ?? 0.75);
                this.audio?.setMuted(Boolean(nextSettings.muted));
            },
            onClose: () =>
            {
                if (this.menu) this.menu.setEnabled(true);
            }
        });

        this.menu = new MenuList(
            this,
            marginX,
            height * 0.588,
            [
                {
                    label: 'New Game',
                    primary: true,
                    onSelect: () =>
                    {
                        clearCheckpoint();
                        this.startWalk(false);
                    }
                },
                {
                    label: 'Continue',
                    disabled: !canContinue,
                    sublabel: canContinue ? 'SAVED' : 'NO SAVE',
                    onSelect: () => this.startWalk(true)
                },
                {
                    label: 'Settings',
                    onSelect: () =>
                    {
                        this.menu.setEnabled(false);
                        this.settingsOverlay.open();
                    }
                }
            ],
            {
                width: 274,
                rowHeight: 42,
                gap: 8,
                align: 'left',
                fontSize: '14px',
                letterSpacing: 3.5
            }
        );

        // Footer hints with readable contrast
        this.add.text(
            marginX,
            height - 34,
            '↑↓ / WS NAVIGATE   ·   ENTER SELECT',
            {
                fontFamily: UI_FONTS.mono,
                fontSize: '10.5px',
                color: '#aba69c',
                letterSpacing: 1.5
            }
        );

        this.add.text(
            width - marginX,
            height - 34,
            'URBAN NIGHT  ·  PSYCHOLOGICAL HORROR',
            {
                fontFamily: UI_FONTS.mono,
                fontSize: '10.5px',
                color: '#918e86',
                letterSpacing: 1.5
            }
        ).setOrigin(1, 0);

        this.cameras.main.fadeIn(480, 12, 15, 22);

        this.events.once(Phaser.Scenes.Events.SHUTDOWN, () =>
        {
            this.input.off(Phaser.Input.Events.POINTER_DOWN, this.unlockOnGesture);
            this.input.keyboard?.off('keydown', this.unlockOnGesture);
            this.menu?.destroy();
            this.settingsOverlay?.destroy();
        });
    }

    startWalk (resumeCheckpoint)
    {
        this.audio?.unlock();
        this.audio?.playUiClick();
        this.menu?.setEnabled(false);
        this.cameras.main.fadeOut(380, 8, 9, 12);
        this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () =>
        {
            this.scene.start('GameScene', { resumeCheckpoint });
        });
    }

    buildAtmosphericBackground (width, height)
    {
        const bg = this.add.graphics();

        // Layered twilight slate-charcoal night sky (visible silhouettes, still moody)
        bg.fillStyle(0x131722, 1);
        bg.fillRect(0, 0, width, height);

        bg.fillStyle(0x1a2030, 0.9);
        bg.fillRect(0, height * 0.28, width, height * 0.72);

        bg.fillStyle(0x232b3e, 0.78);
        bg.fillRect(0, height * 0.48, width, height * 0.52);

        // Soft feathered radial glow texture (no hard circle edges)
        if (!this.textures.exists('title_radial_glow'))
        {
            const size = 256;
            const canvas = this.textures.createCanvas('title_radial_glow', size, size);
            const ctx = canvas.getContext();
            const grad = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
            grad.addColorStop(0, 'rgba(232, 180, 102, 0.9)');
            grad.addColorStop(0.32, 'rgba(218, 158, 78, 0.36)');
            grad.addColorStop(0.68, 'rgba(181, 131, 62, 0.08)');
            grad.addColorStop(1, 'rgba(181, 131, 62, 0)');
            ctx.fillStyle = grad;
            ctx.fillRect(0, 0, size, size);
            canvas.refresh();
        }

        // Subtle warm sodium dusk glow near the streetlamp horizon (feathered)
        this.add.image(width * 0.73, height * 0.62, 'title_radial_glow')
            .setDisplaySize(width * 0.62, width * 0.62)
            .setAlpha(0.24)
            .setBlendMode(Phaser.BlendModes.ADD);

        // Faint distant moonlit haze band
        bg.fillStyle(0x2f3952, 0.22);
        bg.fillRect(0, height * 0.55, width, height * 0.11);

        // Overhead Indian urban utility wires
        bg.lineStyle(1.2, 0x3b455c, 0.85);
        bg.beginPath();
        bg.moveTo(0, height * 0.14);
        bg.lineTo(width * 0.35, height * 0.19);
        bg.lineTo(width * 0.72, height * 0.15);
        bg.lineTo(width, height * 0.21);
        bg.strokePath();

        bg.lineStyle(1, 0x2f374b, 0.78);
        bg.beginPath();
        bg.moveTo(0, height * 0.168);
        bg.lineTo(width * 0.42, height * 0.222);
        bg.lineTo(width * 0.8, height * 0.178);
        bg.lineTo(width, height * 0.242);
        bg.strokePath();

        // Distant tenement / apartment skyline silhouette with subtle rim outlines
        const skyline = [
            [ 0.00, 0.70, 0.11, 0.30, 0x10141e ],
            [ 0.10, 0.62, 0.08, 0.38, 0x121722 ],
            [ 0.18, 0.73, 0.14, 0.27, 0x0f131c ],
            [ 0.33, 0.67, 0.11, 0.33, 0x111621 ],
            [ 0.46, 0.71, 0.10, 0.29, 0x0f131c ],
            [ 0.56, 0.51, 0.12, 0.49, 0x131826 ],
            [ 0.67, 0.59, 0.09, 0.41, 0x10141f ],
            [ 0.75, 0.40, 0.13, 0.60, 0x141a28 ],
            [ 0.87, 0.49, 0.14, 0.51, 0x111623 ]
        ];
        skyline.forEach(([ rx, ry, rw, rh, col ]) =>
        {
            const bx = rx * width;
            const by = ry * height;
            const bw = rw * width + 2;
            const bh = rh * height + 2;
            bg.fillStyle(col, 1);
            bg.fillRect(bx, by, bw, bh);
            bg.lineStyle(1, 0x333c52, 0.62);
            bg.lineBetween(bx, by, bx + bw, by);
            bg.lineBetween(bx, by, bx, by + bh);
        });

        // Subtle rooftop water tank silhouettes
        bg.fillStyle(0x0d1018, 1);
        bg.fillRect(width * 0.59, height * 0.48, width * 0.032, height * 0.034);
        bg.fillRect(width * 0.79, height * 0.37, width * 0.036, height * 0.034);
        bg.lineStyle(1, 0x38425a, 0.55);
        bg.strokeRect(width * 0.59, height * 0.48, width * 0.032, height * 0.034);
        bg.strokeRect(width * 0.79, height * 0.37, width * 0.036, height * 0.034);

        // Warm inhabited apartment windows
        const windows = [
            [ 0.125, 0.68, 0.48 ],
            [ 0.585, 0.57, 0.56 ], [ 0.615, 0.62, 0.40 ], [ 0.64, 0.68, 0.52 ],
            [ 0.78, 0.47, 0.60 ], [ 0.815, 0.53, 0.45 ], [ 0.83, 0.65, 0.54 ],
            [ 0.90, 0.57, 0.46 ], [ 0.935, 0.63, 0.38 ], [ 0.505, 0.76, 0.40 ]
        ];
        windows.forEach(([ wx, wy, wa ]) =>
        {
            bg.fillStyle(0xe0ac60, wa);
            bg.fillRect(wx * width, wy * height, 8, 12);
        });

        // Right-side solitary streetlight pole + layered warm sodium light cone
        const lampX = width * 0.73;
        const lampTopY = height * 0.33;

        const pole = this.add.graphics();
        pole.lineStyle(3.5, 0x3a4254, 1);
        pole.lineBetween(lampX, height, lampX, lampTopY);
        pole.lineBetween(lampX, lampTopY, lampX - 30, lampTopY);

        const coneOuter = this.add.graphics();
        coneOuter.fillStyle(0xdca452, 0.11);
        coneOuter.fillTriangle(
            lampX - 30, lampTopY + 3,
            lampX - 185, height,
            lampX + 125, height
        );

        const coneInner = this.add.graphics();
        coneInner.fillStyle(0xeec078, 0.13);
        coneInner.fillTriangle(
            lampX - 30, lampTopY + 3,
            lampX - 105, height,
            lampX + 45, height
        );

        // Soft feathered bulb halo + bulb core
        const bulbHalo = this.add.image(lampX - 30, lampTopY + 3, 'title_radial_glow')
            .setDisplaySize(96, 96)
            .setAlpha(0.55)
            .setBlendMode(Phaser.BlendModes.ADD);
        const bulb = this.add.circle(lampX - 30, lampTopY + 3, 4.5, 0xf2c983, 0.96);

        // Slow, unsettling lamp flicker
        this.tweens.add({
            targets: [ coneOuter, coneInner, bulbHalo, bulb ],
            alpha: 0.62,
            duration: 2100,
            yoyo: true,
            repeat: -1,
            ease: 'Sine.easeInOut'
        });

        // Foreground wet-road asphalt with subtle lit pool & lane dashes
        bg.fillStyle(0x161a24, 0.95);
        bg.fillRect(0, height * 0.85, width, height * 0.15);
        bg.lineStyle(1, 0x3c4559, 0.72);
        bg.lineBetween(0, height * 0.85, width, height * 0.85);

        bg.fillStyle(0x525d75, 0.35);
        for (let rx = 24; rx < width; rx += 92)
        {
            bg.fillRect(rx, height * 0.915, 42, 2);
        }

        this.add.image(lampX - 30, height * 0.895, 'title_radial_glow')
            .setDisplaySize(360, 74)
            .setAlpha(0.38)
            .setBlendMode(Phaser.BlendModes.ADD);

        // Atmospheric drifting dust / night mist particles
        for (let i = 0; i < 24; i++)
        {
            const speck = this.add.rectangle(
                Math.random() * width,
                Math.random() * height * 0.84,
                1.8,
                1.8,
                0xe3dccd,
                0.14 + Math.random() * 0.12
            );
            this.tweens.add({
                targets: speck,
                x: speck.x + 28 + Math.random() * 40,
                y: speck.y + 10 + Math.random() * 18,
                alpha: 0.04,
                duration: 4200 + Math.random() * 3500,
                repeat: -1,
                yoyo: true,
                ease: 'Sine.easeInOut'
            });
        }
    }
}
