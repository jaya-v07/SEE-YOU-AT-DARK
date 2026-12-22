import Phaser from 'phaser';
import { COLORS } from '../config/constants.js';

export class EndingScene extends Phaser.Scene
{
    constructor ()
    {
        super('EndingScene');
    }

    init (data)
    {
        this.summary = data || {
            outcome: 'safe',
            primaryRoute: 'Main Road (Lit Avenue)',
            secondaryRoute: 'Park Edge',
            encounters: 0,
            peakStress: 0,
            batteryLeft: 100,
            elapsedSec: 0
        };
    }

    create ()
    {
        const { width, height } = this.scale;
        const isSafe = this.summary.outcome === 'safe';

        this.cameras.main.setBackgroundColor(isSafe ? '#08120e' : '#120709');
        this.cameras.main.fadeIn(500, isSafe ? 8 : 20, isSafe ? 18 : 6, isSafe ? 14 : 8);

        if (this.renderer.type === Phaser.WEBGL)
        {
            this.add.pointlight(
                width / 2,
                height * 0.16,
                isSafe ? COLORS.gateGreen : COLORS.dangerRed,
                280,
                0.15,
                0.1
            );
            this.cameras.main.filters.external.addVignette(0.5, 0.5, 0.76, 0.36);
        }

        const heading = isSafe ? 'YOU MADE IT HOME' : 'OVERWHELMED';
        const sub = isSafe
            ? 'The watchman latches the apartment gate behind you. Your hands are still shaking, but the porch light is warm.'
            : 'Your heart rate spiked too high in the dark. You froze on the kerb and had to call for help.';

        this.add.text(width / 2, height * 0.20, heading, {
            fontFamily: 'Georgia, serif',
            fontSize: '50px',
            fontStyle: 'bold',
            color: isSafe ? '#a7ffd0' : '#ff9494',
            letterSpacing: 5
        }).setOrigin(0.5);

        this.add.text(width / 2, height * 0.31, sub, {
            fontFamily: 'system-ui, sans-serif',
            fontSize: '16px',
            color: '#c6cad6',
            align: 'center',
            wordWrap: { width: 680 },
            lineSpacing: 6
        }).setOrigin(0.5);

        // Summary card
        this.add.rectangle(width / 2, height * 0.55, 520, 196, 0x0b0e16, 0.85)
            .setRounded(10)
            .setStrokeStyle(1, isSafe ? 0x3b7a5d : 0x7a3b42, 0.85);

        const mins = Math.floor(this.summary.elapsedSec / 60);
        const secs = this.summary.elapsedSec % 60;
        const rows = [
            [ 'ROUTE TAKEN', `${this.summary.primaryRoute}` ],
            [ 'UPPER STRETCH', `${this.summary.secondaryRoute}` ],
            [ 'ENCOUNTERS FACED', `${this.summary.encounters} / 3` ],
            [ 'PEAK STRESS', `${this.summary.peakStress}%` ],
            [ 'BATTERY REMAINING', `${this.summary.batteryLeft}%` ],
            [ 'TIME TO GATE', `${mins}m ${String(secs).padStart(2, '0')}s` ]
        ];

        rows.forEach(([ label, val ], idx) =>
        {
            const y = height * 0.43 + idx * 27;
            this.add.text(width / 2 - 220, y, label, {
                fontFamily: 'system-ui, sans-serif',
                fontSize: '12px',
                fontStyle: 'bold',
                color: '#8890a8',
                letterSpacing: 1
            });
            this.add.text(width / 2 + 220, y, val, {
                fontFamily: 'system-ui, sans-serif',
                fontSize: '13px',
                fontStyle: 'bold',
                color: COLORS.textPrimary
            }).setOrigin(1, 0);
        });

        // Buttons
        const restartBtn = this.makeButton(width / 2 - 115, height * 0.80, 'PLAY AGAIN', isSafe ? COLORS.gateGreen : COLORS.dangerRed, () =>
        {
            this.scene.start('GameScene');
        });

        this.makeButton(width / 2 + 115, height * 0.80, 'TITLE SCREEN', 0x6f7894, () =>
        {
            this.scene.start('TitleScene');
        });

        this.input.keyboard.once(Phaser.Input.Keyboard.Events.KEY_DOWN + 'ENTER', () =>
        {
            this.scene.start('GameScene');
        });
        this.input.keyboard.once(Phaser.Input.Keyboard.Events.KEY_DOWN + 'SPACE', () =>
        {
            this.scene.start('GameScene');
        });

        // Subtle pulse on primary button
        this.tweens.add({
            targets: restartBtn.bg,
            alpha: 0.82,
            duration: 1200,
            yoyo: true,
            repeat: -1
        });

        this.add.text(width / 2, height * 0.91, 'Press ENTER or SPACE to walk again', {
            fontFamily: 'system-ui, sans-serif',
            fontSize: '12px',
            color: '#6b728a'
        }).setOrigin(0.5);
    }

    makeButton (x, y, label, strokeColor, onClick)
    {
        const bg = this.add.rectangle(x, y, 200, 46, 0x171c2b, 0.94)
            .setRounded(8)
            .setStrokeStyle(2, strokeColor, 0.9)
            .setInteractive({ useHandCursor: true });

        const txt = this.add.text(x, y, label, {
            fontFamily: 'system-ui, sans-serif',
            fontSize: '14px',
            fontStyle: 'bold',
            color: '#f4f1ea',
            letterSpacing: 2
        }).setOrigin(0.5);

        bg.on(Phaser.Input.Events.GAMEOBJECT_POINTER_OVER, () =>
        {
            bg.setFillStyle(0x252d44, 1);
            txt.setColor('#ffffff');
        });
        bg.on(Phaser.Input.Events.GAMEOBJECT_POINTER_OUT, () =>
        {
            bg.setFillStyle(0x171c2b, 0.94);
            txt.setColor('#f4f1ea');
        });
        bg.on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, onClick);

        return { bg, txt };
    }
}
