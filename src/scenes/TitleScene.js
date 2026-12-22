import Phaser from 'phaser';
import { COLORS } from '../config/constants.js';

export class TitleScene extends Phaser.Scene
{
    constructor ()
    {
        super('TitleScene');
    }

    create ()
    {
        const { width, height } = this.scale;
        this.cameras.main.setBackgroundColor(COLORS.bgNight);

        // Moody streetlamp background illustration
        const bg = this.add.graphics();
        bg.fillLinearGradient(0, 0, 0, height, [
            0x060811,
            { color: 0x0d1222, offset: 0.6 },
            0x14161e
        ]);
        bg.fillRect(0, 0, width, height);

        // Distant silhouette skyline
        bg.fillStyle(0x0b0d14, 1);
        const blocks = [
            [ 0, 390, 120, 250 ], [ 110, 340, 95, 300 ], [ 195, 420, 130, 220 ],
            [ 340, 360, 150, 280 ], [ 560, 330, 120, 310 ], [ 690, 410, 160, 230 ],
            [ 830, 300, 194, 340 ]
        ];
        blocks.forEach(([ x, y, w, h ]) => bg.fillRect(x, y, w, h));

        // Tiny glowing apartment windows
        bg.fillStyle(0xffcb80, 0.25);
        [
            [ 36, 430 ], [ 68, 455 ], [ 142, 390 ], [ 370, 415 ],
            [ 420, 445 ], [ 595, 380 ], [ 635, 445 ], [ 890, 360 ], [ 940, 410 ]
        ].forEach(([ wx, wy ]) => bg.fillRect(wx, wy, 10, 14));

        // Warm streetlight glow softly behind title (doesn't wash out body copy)
        if (this.renderer.type === Phaser.WEBGL)
        {
            const glow = this.add.pointlight(width * 0.5, height * 0.19, COLORS.lampWarm, 260, 0.18, 0.08);
            this.tweens.add({
                targets: glow,
                intensity: 0.12,
                duration: 2400,
                yoyo: true,
                repeat: -1,
                ease: 'Sine.easeInOut'
            });
            this.cameras.main.filters.external.addVignette(0.5, 0.5, 0.78, 0.36);
        }
        else
        {
            this.add.circle(width * 0.5, height * 0.19, 140, COLORS.lampWarm, 0.07);
        }

        // Title typography
        this.add.text(width / 2, height * 0.26, 'SEE YOU AT DARK', {
            fontFamily: 'Georgia, serif',
            fontSize: '52px',
            fontStyle: 'bold',
            color: '#f5f1e8',
            letterSpacing: 8,
            shadow: { offsetX: 0, offsetY: 3, color: '#000000', blur: 10, fill: true }
        }).setOrigin(0.5);

        this.add.text(width / 2, height * 0.38, '11:42 PM  •  THE LAST MILE HOME', {
            fontFamily: 'system-ui, sans-serif',
            fontSize: '15px',
            fontStyle: 'bold',
            color: '#f2c794',
            letterSpacing: 4,
            shadow: { offsetX: 0, offsetY: 2, color: '#000000', blur: 8, fill: true }
        }).setOrigin(0.5);

        this.add.text(
            width / 2,
            height * 0.50,
            'The last metro has left. Walk from the station to your apartment gate.\n' +
            'Stay under working streetlights, ration your phone battery, and choose your route.',
            {
                fontFamily: 'system-ui, sans-serif',
                fontSize: '16px',
                color: '#d1d5e3',
                align: 'center',
                lineSpacing: 8,
                shadow: { offsetX: 0, offsetY: 2, color: '#000000', blur: 6, fill: true }
            }
        ).setOrigin(0.5);

        // Start button
        const btnBg = this.add.rectangle(width / 2, height * 0.65, 240, 52, 0x1e2538, 0.92)
            .setRounded(10)
            .setStrokeStyle(2, COLORS.lampWarm, 0.9)
            .setInteractive({ useHandCursor: true });

        const btnText = this.add.text(width / 2, height * 0.65, 'START WALK', {
            fontFamily: 'system-ui, sans-serif',
            fontSize: '18px',
            fontStyle: 'bold',
            color: '#fff2dc',
            letterSpacing: 3
        }).setOrigin(0.5);

        const startGame = () =>
        {
            this.scene.start('GameScene');
        };

        btnBg.on(Phaser.Input.Events.GAMEOBJECT_POINTER_OVER, () =>
        {
            btnBg.setFillStyle(0x2c344c, 1);
            btnText.setColor('#ffffff');
        });

        btnBg.on(Phaser.Input.Events.GAMEOBJECT_POINTER_OUT, () =>
        {
            btnBg.setFillStyle(0x1e2538, 0.92);
            btnText.setColor('#fff2dc');
        });

        btnBg.on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, startGame);

        this.input.keyboard.once(Phaser.Input.Keyboard.Events.KEY_DOWN + 'ENTER', startGame);
        this.input.keyboard.once(Phaser.Input.Keyboard.Events.KEY_DOWN + 'SPACE', startGame);

        // Compact control legend
        this.add.text(
            width / 2,
            height * 0.82,
            'WASD / Arrows: Move    •    Shift: Hurry    •    Mouse: Aim Torch    •    Click / F: Toggle Torch    •    M: Mute',
            {
                fontFamily: 'system-ui, sans-serif',
                fontSize: '13px',
                color: '#adb5cb'
            }
        ).setOrigin(0.5);

        this.add.text(width / 2, height * 0.91, 'A psychological thriller about urban safety after hours', {
            fontFamily: 'system-ui, sans-serif',
            fontSize: '12px',
            color: '#8890a8'
        }).setOrigin(0.5);

        this.cameras.main.fadeIn(450, 6, 7, 12);
    }
}
