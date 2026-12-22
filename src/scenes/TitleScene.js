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

        // Right-side solitary streetlight pole + feathered volumetric sodium beam
        const lampX = width * 0.73;
        const lampTopY = height * 0.33;
        const headX = lampX - 44;
        const headY = lampTopY + 12;

        // Smooth feathered volumetric beam texture (replaces hard flat triangles)
        if (!this.textures.exists('title_lamp_beam'))
        {
            const bw = 380;
            const bh = 460;
            const canvas = this.textures.createCanvas('title_lamp_beam', bw, bh);
            const ctx = canvas.getContext();

            // Draw many soft overlapping horizontal slices for smooth feathered edges
            const steps = 115;
            for (let i = 0; i < steps; i++)
            {
                const t = i / (steps - 1);
                const y = t * bh;
                const sliceH = bh / steps + 1.5;
                const halfW = 10 + t * (bw * 0.46);
                const hGrad = ctx.createLinearGradient(bw / 2 - halfW, y, bw / 2 + halfW, y);
                const edgeA = Math.pow(1 - t, 1.35) * 0.30 + 0.025 * (1 - t * 0.4);
                hGrad.addColorStop(0.0, 'rgba(255, 200, 112, 0)');
                hGrad.addColorStop(0.22, `rgba(245, 186, 98, ${(edgeA * 0.35).toFixed(4)})`);
                hGrad.addColorStop(0.5, `rgba(255, 218, 146, ${edgeA.toFixed(4)})`);
                hGrad.addColorStop(0.78, `rgba(245, 186, 98, ${(edgeA * 0.35).toFixed(4)})`);
                hGrad.addColorStop(1.0, 'rgba(255, 200, 112, 0)');
                ctx.fillStyle = hGrad;
                ctx.fillRect(bw / 2 - halfW, y, halfW * 2, sliceH);
            }

            // Soft tight inner shaft right under the lens
            ctx.globalCompositeOperation = 'lighter';
            const coreGrad = ctx.createRadialGradient(bw / 2, 6, 2, bw / 2, 110, 130);
            coreGrad.addColorStop(0.0, 'rgba(255, 236, 185, 0.32)');
            coreGrad.addColorStop(0.45, 'rgba(246, 194, 112, 0.09)');
            coreGrad.addColorStop(1.0, 'rgba(246, 194, 112, 0)');
            ctx.fillStyle = coreGrad;
            ctx.fillRect(0, 0, bw, 250);
            ctx.globalCompositeOperation = 'source-over';
            canvas.refresh();
        }

        const beamHeight = height - headY;
        const beamSprite = this.add.image(headX, headY, 'title_lamp_beam')
            .setOrigin(0.5, 0)
            .setDisplaySize(370, beamHeight)
            .setAlpha(0.92)
            .setBlendMode(Phaser.BlendModes.ADD);

        // Detailed tapered steel pole, curved gooseneck arm & cobrahead hood
        const pole = this.add.graphics();

        // Feeder wire drooping gracefully from overhead utility line to the pole top
        pole.lineStyle(1.1, 0x2f374a, 0.85);
        pole.beginPath();
        pole.moveTo(lampX + 120, height * 0.168);
        pole.lineTo(lampX + 60, height * 0.255);
        pole.lineTo(lampX + 3, lampTopY + 18);
        pole.strokePath();

        // Tapered pole shaft
        pole.fillStyle(0x283040, 1);
        pole.fillPoints([
            { x: lampX - 6.5, y: height },
            { x: lampX + 6.5, y: height },
            { x: lampX + 3.4, y: lampTopY + 26 },
            { x: lampX - 3.4, y: lampTopY + 26 }
        ], true);
        // Subtle warm rim highlight on left (lit) side of pole
        pole.lineStyle(1.2, 0x5c667c, 0.78);
        pole.lineBetween(lampX - 5.8, height, lampX - 3.1, lampTopY + 26);

        // Base flange & inspection service hatch
        pole.fillStyle(0x1f2532, 1);
        pole.fillRect(lampX - 11, height * 0.84, 22, height * 0.02);
        pole.lineStyle(1, 0x4b556b, 0.8);
        pole.strokeRect(lampX - 11, height * 0.84, 22, height * 0.02);
        pole.fillStyle(0x323b4d, 1);
        pole.fillRect(lampX - 2.5, height * 0.71, 5, 18);

        // Curved gooseneck cantilever arm
        const curve = new Phaser.Curves.QuadraticBezier(
            new Phaser.Math.Vector2(lampX, lampTopY + 30),
            new Phaser.Math.Vector2(lampX - 2, lampTopY - 2),
            new Phaser.Math.Vector2(headX + 8, headY - 5)
        );
        const pts = curve.getPoints(16);
        pole.lineStyle(4.5, 0x353e50, 1);
        pole.strokePoints(pts);
        pole.lineStyle(1.2, 0x67728a, 0.75);
        pole.strokePoints(pts.map((p) => new Phaser.Math.Vector2(p.x - 1.2, p.y - 1.2)));

        // Subtle diagonal support gusset brace
        pole.lineStyle(1.6, 0x424c61, 0.9);
        pole.lineBetween(lampX - 2, lampTopY + 46, lampX - 24, lampTopY + 13);

        // Sculpted die-cast cobrahead lamp hood
        pole.fillStyle(0x2a3140, 1);
        pole.fillRoundedRect(headX - 18, headY - 12, 34, 12, 5);
        pole.fillStyle(0x4b556b, 0.95);
        pole.fillRoundedRect(headX - 16, headY - 12, 30, 5, 3);
        pole.lineStyle(1, 0x737f99, 0.7);
        pole.strokeRoundedRect(headX - 18, headY - 12, 34, 12, 5);

        // Inner warm lens bay glow + hot filament core
        const lensGlow = this.add.ellipse(headX - 2, headY + 0.5, 22, 6, 0xf2bf6d, 0.95);
        const bulbCore = this.add.ellipse(headX - 2, headY + 1, 11, 3.2, 0xfff8e6, 0.98);

        // Soft feathered bulb halo (multi-layered bloom)
        const bulbHaloOuter = this.add.image(headX - 2, headY + 1, 'title_radial_glow')
            .setDisplaySize(165, 165)
            .setAlpha(0.46)
            .setBlendMode(Phaser.BlendModes.ADD);
        const bulbHaloInner = this.add.image(headX - 2, headY + 1, 'title_radial_glow')
            .setDisplaySize(72, 72)
            .setAlpha(0.68)
            .setBlendMode(Phaser.BlendModes.ADD);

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

        const roadPool = this.add.image(headX, height * 0.895, 'title_radial_glow')
            .setDisplaySize(410, 82)
            .setAlpha(0.44)
            .setBlendMode(Phaser.BlendModes.ADD);

        // Subtle orbiting moths drawn to the warm sodium lamp
        this.titleMoths = [];
        for (let i = 0; i < 4; i++)
        {
            const m = this.add.circle(headX, headY + 26, 1.4, 0xfff0d1, 0.55)
                .setBlendMode(Phaser.BlendModes.ADD);
            this.titleMoths.push({
                sprite: m,
                cx: headX - 2,
                cy: headY + 24 + i * 8,
                rx: 18 + i * 9,
                ry: 7 + i * 3,
                speed: (1.2 + i * 0.35) * (i % 2 === 0 ? 1 : -1),
                angle: Math.random() * Math.PI * 2
            });
        }

        // Save refs for organic sodium flicker in update()
        this.titleLampRefs = {
            beamSprite,
            lensGlow,
            bulbCore,
            bulbHaloOuter,
            bulbHaloInner,
            roadPool
        };
        this.titleFlickerTime = 0;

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

    update (time, delta)
    {
        if (!this.titleLampRefs) return;
        const dt = Math.min(delta / 1000, 0.05);
        this.titleFlickerTime += dt;
        const t = this.titleFlickerTime;

        // Organic slow warm hum with rare subtle electrical sputter dips
        const breathe = 0.88 + Math.sin(t * 2.1) * 0.08 + Math.sin(t * 5.7) * 0.04;
        const dipWave = Math.sin(t * 11.3) * Math.sin(t * 27.1);
        const stutter = dipWave > 0.86 ? 0.56 : 1.0;
        const mult = breathe * stutter;

        const r = this.titleLampRefs;
        r.beamSprite.setAlpha(0.90 * mult);
        r.lensGlow.setAlpha(0.95 * mult);
        r.bulbCore.setAlpha(0.98 * mult);
        r.bulbHaloOuter.setAlpha(0.46 * mult);
        r.bulbHaloInner.setAlpha(0.68 * mult);
        r.roadPool.setAlpha(0.44 * mult);

        for (const m of this.titleMoths)
        {
            m.angle += m.speed * dt;
            m.sprite.setPosition(
                m.cx + Math.cos(m.angle) * m.rx,
                m.cy + Math.sin(m.angle * 1.4) * m.ry
            );
            m.sprite.setAlpha(0.35 + 0.30 * mult);
        }
    }
}
