import Phaser from 'phaser';
import { UI_COLORS, UI_FONTS } from '../ui/theme.js';
import { clearCheckpoint } from '../ui/SaveStore.js';
import { createPanelFrame } from '../ui/components/PanelFrame.js';
import { MenuList } from '../ui/components/MenuList.js';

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

        // Clear checkpoint on run completion
        clearCheckpoint();

        this.cameras.main.setBackgroundColor(UI_COLORS.css.bgHex);
        this.cameras.main.fadeIn(500, 8, 9, 12);

        if (this.renderer.type === Phaser.WEBGL)
        {
            this.cameras.main.filters.external.addVignette(0.5, 0.5, 0.78, 0.42, 0x050608);
        }

        const accentColor = isSafe ? UI_COLORS.safeBright : UI_COLORS.dangerBright;
        const accentCss = isSafe ? UI_COLORS.css.textSafe : UI_COLORS.css.textDanger;
        const heading = isSafe ? 'YOU MADE IT HOME' : 'OVERWHELMED';
        const sub = isSafe
            ? 'The watchman latches the gate behind you. The porch light is still on.'
            : 'Your breathing gave out in the dark. You froze on the kerb and called for help.';

        this.add.text(width / 2, height * 0.16, isSafe ? 'RUN COMPLETE' : 'RUN ENDED', {
            fontFamily: UI_FONTS.mono,
            fontSize: '10px',
            color: accentCss,
            letterSpacing: 3
        }).setOrigin(0.5);

        this.add.text(width / 2, height * 0.23, heading, {
            fontFamily: UI_FONTS.display,
            fontSize: Math.min(44, Math.round(width * 0.044)) + 'px',
            color: UI_COLORS.css.textPrimary,
            letterSpacing: 6
        }).setOrigin(0.5);

        this.add.text(width / 2, height * 0.32, sub, {
            fontFamily: UI_FONTS.ui,
            fontSize: '14px',
            color: UI_COLORS.css.textSecondary,
            align: 'center',
            wordWrap: { width: Math.min(600, width - 80) }
        }).setOrigin(0.5);

        // Summary panel (sharp charcoal hairline frame)
        const cardW = Math.min(500, width - 64);
        const cardH = 196;
        const cardLeft = (width - cardW) / 2;
        const cardTop = height * 0.39;

        createPanelFrame(this, cardLeft, cardTop, cardW, cardH, {
            fillColor: UI_COLORS.panelBg,
            fillAlpha: 0.92,
            borderColor: UI_COLORS.borderIdle,
            tickColor: accentColor,
            tickLength: 10
        });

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
            const y = cardTop + 20 + idx * 27;
            this.add.text(cardLeft + 26, y, label, {
                fontFamily: UI_FONTS.mono,
                fontSize: '10px',
                color: UI_COLORS.css.textMuted,
                letterSpacing: 1.5
            });
            this.add.text(cardLeft + cardW - 26, y, val, {
                fontFamily: UI_FONTS.mono,
                fontSize: '11px',
                color: UI_COLORS.css.textPrimary
            }).setOrigin(1, 0);
        });

        this.menu = new MenuList(
            this,
            width / 2,
            cardTop + cardH + 28,
            [
                {
                    label: 'Play Again',
                    primary: true,
                    onSelect: () => this.scene.start('GameScene', { resumeCheckpoint: false })
                },
                {
                    label: 'Main Menu',
                    onSelect: () => this.scene.start('TitleScene')
                }
            ],
            {
                width: 240,
                rowHeight: 38,
                gap: 6,
                align: 'center',
                fontSize: '13px',
                letterSpacing: 3,
                activeBarColor: accentColor
            }
        );

        this.add.text(width / 2, height - 28, '↑↓ / WS NAVIGATE   ·   ENTER SELECT', {
            fontFamily: UI_FONTS.mono,
            fontSize: '10px',
            color: UI_COLORS.css.textMuted,
            letterSpacing: 1.5
        }).setOrigin(0.5);

        this.events.once(Phaser.Scenes.Events.SHUTDOWN, () =>
        {
            this.menu?.destroy();
        });
    }
}
