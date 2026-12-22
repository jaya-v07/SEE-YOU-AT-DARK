import Phaser from 'phaser';
import { UI_COLORS, UI_FONTS } from '../ui/theme.js';
import { clearCheckpoint } from '../ui/SaveStore.js';
import { getAudioSystem } from '../systems/AudioSystem.js';
import { createPanelFrame } from '../ui/components/PanelFrame.js';
import { MenuList } from '../ui/components/MenuList.js';

function getOutcomeMeta (outcome)
{
    switch (outcome)
    {
        case 'escorted':
            return {
                badge: 'ENDING · ESCORTED HOME',
                heading: 'SAFE & LOOKED OUT FOR',
                sub: 'Someone along the way kept watch until your gate clicked shut. You catch your breath under the green porch bulb.',
                accentColor: UI_COLORS.safeBright,
                accentCss: UI_COLORS.css.textSafe,
                isSafe: true
            };
        case 'safe_steady':
        case 'safe':
            return {
                badge: 'ENDING · SAFE & STEADY',
                heading: 'YOU MADE IT HOME',
                sub: 'The watchman latches the gate behind you with time to spare. Your hands are steady and the stairwell light is still on.',
                accentColor: UI_COLORS.safeBright,
                accentCss: UI_COLORS.css.textSafe,
                isSafe: true
            };
        case 'safe_shaken':
            return {
                badge: 'ENDING · HOME BY A THREAD',
                heading: 'INSIDE AT LAST',
                sub: 'You slip through the gate breathless, heart still racing from the dark stretch behind you. You lock the bolt twice.',
                accentColor: UI_COLORS.amberBright,
                accentCss: UI_COLORS.css.textAmber,
                isSafe: true
            };
        case 'late_arrival':
            return {
                badge: 'ENDING · LOCKED OUT',
                heading: 'PAST CLOSING TIME',
                sub: 'The main gate latched before you reached it. Safe beneath the corner lamp, you call Sharma ji and Maa to buzz you inside.',
                accentColor: UI_COLORS.amberBright,
                accentCss: UI_COLORS.css.textAmber,
                isSafe: false
            };
        case 'panic':
        default:
            return {
                badge: 'ENDING · OVERWHELMED',
                heading: 'STOPPED FOR HELP',
                sub: 'Your breathing gave out in the dark. You stepped beneath an awning, dialed 112 and Maa, and waited for someone to come get you.',
                accentColor: UI_COLORS.dangerBright,
                accentCss: UI_COLORS.css.textDanger,
                isSafe: false
            };
    }
}

function buildNarrativeRecap (s)
{
    const routesText = (s.routesExplored?.length ? s.routesExplored : [ s.primaryRoute || 'Main Road' ]).join(' → ');
    const mins = Math.floor(s.elapsedSec / 60);
    const secs = s.elapsedSec % 60;
    const parts = [ `You took ${routesText} across the neighborhood in ${mins}m ${String(secs).padStart(2, '0')}s.` ];

    if (s.assisted)
    {
        parts.push('Stopping for help softened the final block and steadied the walk home.');
    }
    else if (s.batteryLeft <= 15)
    {
        parts.push('Your phone nearly died along the way, forcing you to lean on sparse streetlights.');
    }
    else if (s.peakStress >= 75)
    {
        parts.push('Several tense moments pushed your nerves close to the limit.');
    }
    else
    {
        parts.push('Measured pacing and smart stops kept your nerves calm under the night lights.');
    }

    if (s.encountersLog?.length > 0)
    {
        parts.push(`Encounters faced: ${s.encountersLog.slice(0, 4).join(', ')}.`);
    }
    return parts.join(' ');
}

export class EndingScene extends Phaser.Scene
{
    constructor ()
    {
        super('EndingScene');
    }

    init (data)
    {
        this.summary = {
            outcome: 'safe_steady',
            primaryRoute: 'Main Road (Lit Avenue)',
            secondaryRoute: 'Park Edge',
            routesExplored: [ 'Main Road', 'Park Edge' ],
            decisionsMade: [],
            encountersLog: [],
            encounters: 0,
            peakStress: 0,
            finalStress: 0,
            batteryLeft: 100,
            elapsedSec: 0,
            timeRemaining: 0,
            assisted: false,
            runTag: 'RUN #1',
            ...(data || {})
        };
    }

    create ()
    {
        const { width, height } = this.scale;
        const meta = getOutcomeMeta(this.summary.outcome);

        clearCheckpoint();
        getAudioSystem().setMode('ending');

        this.cameras.main.setBackgroundColor(UI_COLORS.css.bgHex);
        this.cameras.main.fadeIn(500, 8, 9, 12);

        if (this.renderer.type === Phaser.WEBGL)
        {
            this.cameras.main.filters.external.addVignette(0.5, 0.5, 0.78, 0.42, 0x050608);
        }

        // Header
        this.add.text(width / 2, 42, `${meta.badge}   ·   ${this.summary.runTag || ''}`, {
            fontFamily: UI_FONTS.mono,
            fontSize: '10px',
            color: meta.accentCss,
            letterSpacing: 2.2
        }).setOrigin(0.5);

        this.add.text(width / 2, 78, meta.heading, {
            fontFamily: UI_FONTS.display,
            fontSize: Math.min(36, Math.round(width * 0.038)) + 'px',
            color: UI_COLORS.css.textPrimary,
            letterSpacing: 4
        }).setOrigin(0.5);

        this.add.text(width / 2, 118, meta.sub, {
            fontFamily: UI_FONTS.ui,
            fontSize: '13px',
            color: UI_COLORS.css.textSecondary,
            align: 'center',
            wordWrap: { width: Math.min(680, width - 80) }
        }).setOrigin(0.5);

        // Two-column results panel
        const cardW = Math.min(760, width - 64);
        const cardH = 304;
        const cardLeft = (width - cardW) / 2;
        const cardTop = 152;

        createPanelFrame(this, cardLeft, cardTop, cardW, cardH, {
            fillColor: UI_COLORS.panelBg,
            fillAlpha: 0.93,
            borderColor: UI_COLORS.borderIdle,
            tickColor: meta.accentColor,
            tickLength: 10
        });

        const colSplitX = cardLeft + Math.round(cardW * 0.48);
        const div = this.add.graphics();
        div.lineStyle(1, UI_COLORS.divider, 1);
        div.lineBetween(colSplitX, cardTop + 20, colSplitX, cardTop + 218);
        div.lineBetween(cardLeft + 24, cardTop + 224, cardLeft + cardW - 24, cardTop + 224);

        // LEFT COLUMN: Core journey telemetry
        const mins = Math.floor(this.summary.elapsedSec / 60);
        const secs = this.summary.elapsedSec % 60;
        const remMins = Math.floor((this.summary.timeRemaining ?? 0) / 60);
        const remSecs = (this.summary.timeRemaining ?? 0) % 60;
        const routesVal = (this.summary.routesExplored?.length ? this.summary.routesExplored : [ this.summary.primaryRoute ])
            .join(', ');

        const rows = [
            [ 'TIME TAKEN', `${mins}m ${String(secs).padStart(2, '0')}s` ],
            [ 'GATE CLOCK LEFT', `${remMins}m ${String(remSecs).padStart(2, '0')}s` ],
            [ 'PHONE BATTERY', `${this.summary.batteryLeft}%` ],
            [ 'PEAK STRESS', `${this.summary.peakStress}%` ],
            [ 'ENCOUNTERS', `${this.summary.encounters}` ]
        ];

        rows.forEach(([ label, val ], idx) =>
        {
            const y = cardTop + 24 + idx * 28;
            this.add.text(cardLeft + 24, y, label, {
                fontFamily: UI_FONTS.mono,
                fontSize: '9.5px',
                color: UI_COLORS.css.textMuted,
                letterSpacing: 1.4
            });
            this.add.text(colSplitX - 20, y, val, {
                fontFamily: UI_FONTS.mono,
                fontSize: '11px',
                color: UI_COLORS.css.textPrimary
            }).setOrigin(1, 0);
        });

        this.add.text(cardLeft + 24, cardTop + 166, 'ROUTES EXPLORED', {
            fontFamily: UI_FONTS.mono,
            fontSize: '9px',
            color: meta.accentCss,
            letterSpacing: 1.3
        });
        this.add.text(cardLeft + 24, cardTop + 183, routesVal, {
            fontFamily: UI_FONTS.ui,
            fontSize: '11.5px',
            color: UI_COLORS.css.textPrimary,
            wordWrap: { width: colSplitX - cardLeft - 44 }
        });

        // RIGHT COLUMN: Decisions made
        this.add.text(colSplitX + 20, cardTop + 22, 'DECISIONS MADE', {
            fontFamily: UI_FONTS.mono,
            fontSize: '9.5px',
            color: meta.accentCss,
            letterSpacing: 1.4
        });

        const decisions = Array.isArray(this.summary.decisionsMade) ? this.summary.decisionsMade : [];
        if (decisions.length === 0)
        {
            this.add.text(colSplitX + 20, cardTop + 48, 'Moved quietly without stopping at decision points.', {
                fontFamily: UI_FONTS.ui,
                fontSize: '11.5px',
                color: UI_COLORS.css.textMuted,
                wordWrap: { width: cardLeft + cardW - colSplitX - 40 }
            });
        }
        else
        {
            decisions.slice(0, 5).forEach((d, idx) =>
            {
                const dy = cardTop + 44 + idx * 34;
                this.add.text(colSplitX + 20, dy, `• ${d.title}: ${d.choice}`, {
                    fontFamily: UI_FONTS.ui,
                    fontSize: '11px',
                    color: UI_COLORS.css.textPrimary,
                    wordWrap: { width: cardLeft + cardW - colSplitX - 40 }
                });
                if (d.effect)
                {
                    this.add.text(colSplitX + 30, dy + 15, d.effect, {
                        fontFamily: UI_FONTS.mono,
                        fontSize: '8.5px',
                        color: UI_COLORS.css.textMuted
                    });
                }
            });
        }

        // BOTTOM BAND: Dynamic Narrative Recap
        this.add.text(cardLeft + 24, cardTop + 236, 'NARRATIVE RECAP', {
            fontFamily: UI_FONTS.mono,
            fontSize: '9px',
            color: meta.accentCss,
            letterSpacing: 1.4
        });
        this.add.text(cardLeft + 24, cardTop + 253, buildNarrativeRecap(this.summary), {
            fontFamily: UI_FONTS.display,
            fontStyle: 'italic',
            fontSize: '12.5px',
            color: UI_COLORS.css.textSecondary,
            lineSpacing: 3,
            wordWrap: { width: cardW - 48 }
        });

        // Play Again & Return to Main Menu
        this.menu = new MenuList(
            this,
            width / 2,
            cardTop + cardH + 22,
            [
                {
                    label: 'Play Again',
                    primary: true,
                    onSelect: () => this.scene.start('GameScene', { resumeCheckpoint: false })
                },
                {
                    label: 'Return to Main Menu',
                    onSelect: () => this.scene.start('TitleScene')
                }
            ],
            {
                width: 280,
                rowHeight: 38,
                gap: 6,
                align: 'center',
                fontSize: '12.5px',
                letterSpacing: 3,
                activeBarColor: meta.accentColor
            }
        );

        this.add.text(width / 2, height - 22, '↑↓ / WS NAVIGATE   ·   ENTER SELECT', {
            fontFamily: UI_FONTS.mono,
            fontSize: '9.5px',
            color: UI_COLORS.css.textMuted,
            letterSpacing: 1.4
        }).setOrigin(0.5);

        this.events.once(Phaser.Scenes.Events.SHUTDOWN, () =>
        {
            this.menu?.destroy();
        });
    }
}
