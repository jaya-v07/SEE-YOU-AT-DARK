import Phaser from 'phaser';
import { UI_COLORS, UI_FONTS, UI_DEPTH } from '../theme.js';
import { createPanelFrame } from './PanelFrame.js';

/**
 * Cinematic bottom-anchored dialogue & choice box.
 * Handles both:
 *   1. Ambient internal thoughts / narration (auto-fades after duration)
 *   2. Interactive player choices with full keyboard navigation
 *      (UP/DOWN/W/S, 1-3 quick keys, ENTER/SPACE to confirm)
 */
export class DialogueBox
{
    constructor (scene, options = {})
    {
        this.scene = scene;
        this.onChoiceModeChange = options.onChoiceModeChange ?? (() => {});

        this.container = null;
        this.choiceRows = [];
        this.choices = [];
        this.selectedIndex = 0;
        this.inChoiceMode = false;
        this.fadeTimer = null;
        this.onKeyDown = null;
    }

    showThought (text, duration = 3800)
    {
        // Don't interrupt an active player choice prompt
        if (this.inChoiceMode) return;
        this.clearVisual();

        const { width, height } = this.scene.scale;
        const boxW = Math.min(720, width - 64);
        const boxH = 48;
        const left = (width - boxW) / 2;
        const top = height - 88;

        this.container = this.scene.add.container(0, 0).setDepth(UI_DEPTH.dialogue).setAlpha(0);

        const bg = this.scene.add.rectangle(left, top, boxW, boxH, UI_COLORS.panelBg, 0.78)
            .setOrigin(0, 0)
            .setStrokeStyle(1, UI_COLORS.borderFocus, 0.78);
        const accent = this.scene.add.rectangle(left, top + 10, 2.5, boxH - 20, UI_COLORS.amberBright, 0.9)
            .setOrigin(0, 0);

        const copy = this.scene.add.text(width / 2, top + boxH / 2, `“${text}”`, {
            fontFamily: UI_FONTS.display,
            fontSize: '13.5px',
            fontStyle: 'italic',
            color: '#f2eee5',
            align: 'center',
            wordWrap: { width: boxW - 44 }
        }).setOrigin(0.5);

        this.container.add([ bg, accent, copy ]);

        this.scene.tweens.add({
            targets: this.container,
            alpha: 1,
            duration: 240
        });

        this.fadeTimer = this.scene.time.delayedCall(duration, () =>
        {
            if (!this.container || this.inChoiceMode) return;
            const target = this.container;
            this.scene.tweens.add({
                targets: target,
                alpha: 0,
                duration: 420,
                onComplete: () =>
                {
                    if (this.container === target)
                    {
                        this.clearVisual();
                    }
                }
            });
        });
    }

    /**
     * Shows a cinematic dialogue box with keyboard-navigable choices.
     * @param {{ speaker?: string, text: string, choices: Array<{ label: string, onSelect?: Function }> }} payload
     */
    showDialogue (payload)
    {
        if (!payload || !payload.text) return;
        this.clearVisual();

        this.inChoiceMode = Array.isArray(payload.choices) && payload.choices.length > 0;
        this.choices = this.inChoiceMode ? payload.choices : [];
        this.selectedIndex = 0;

        const { width, height } = this.scene.scale;
        const boxW = Math.min(680, width - 64);
        const padX = 18;
        const innerW = boxW - padX * 2;
        const rowH = 28;
        const rowGap = 5;
        const left = (width - boxW) / 2;

        this.container = this.scene.add.container(0, 0).setDepth(UI_DEPTH.dialogue);

        // Pre-measure prompt copy height so panel stays as compact as possible
        const copyText = this.scene.add.text(0, 0, payload.text, {
            fontFamily: UI_FONTS.display,
            fontSize: '13.5px',
            color: '#f2eee5',
            wordWrap: { width: innerW },
            lineSpacing: 3
        });
        const copyH = Math.ceil(copyText.height);
        const headerH = 26;
        const dividerGap = 7;
        const choiceBlockH = this.inChoiceMode
            ? dividerGap + this.choices.length * rowH + Math.max(0, this.choices.length - 1) * rowGap
            : 0;
        const boxH = headerH + copyH + 10 + choiceBlockH + 10;
        const top = height - boxH - 36;

        // Translucent charcoal frame preserving street visibility behind it
        const frame = createPanelFrame(this.scene, left, top, boxW, boxH, {
            fillColor: 0x0b0e14,
            fillAlpha: 0.74,
            borderColor: 0x525b6e,
            borderAlpha: 0.88,
            tickColor: UI_COLORS.amberBright,
            tickLength: 8
        });
        this.container.add(frame);

        // Compact header row: speaker on left, clear keyboard hint on right
        const speaker = (payload.speaker || 'INNER VOICE').toUpperCase();
        this.container.add(this.scene.add.text(left + padX, top + 10, speaker, {
            fontFamily: UI_FONTS.mono,
            fontSize: '9.5px',
            fontStyle: 'bold',
            color: '#e5b56c',
            letterSpacing: 2
        }));

        if (this.inChoiceMode)
        {
            this.container.add(this.scene.add.text(
                left + boxW - padX,
                top + 10,
                `↑↓ / WS   ·   1–${this.choices.length}   ·   ENTER`,
                {
                    fontFamily: UI_FONTS.mono,
                    fontSize: '8.5px',
                    color: '#bab5aa',
                    letterSpacing: 1
                }
            ).setOrigin(1, 0));
        }

        // Dialogue copy positioned tightly under header
        copyText.setPosition(left + padX, top + headerH);
        this.container.add(copyText);

        // Compact, high-contrast keyboard-navigable choices
        this.choiceRows = [];
        if (this.inChoiceMode)
        {
            const divY = top + headerH + copyH + 7;
            const div = this.scene.add.graphics();
            div.lineStyle(1, 0x353c4d, 0.8);
            div.lineBetween(left + padX, divY, left + boxW - padX, divY);
            this.container.add(div);

            const startY = divY + 7;

            this.choices.forEach((choice, idx) =>
            {
                const ry = startY + idx * (rowH + rowGap);
                const rx = left + padX;

                const bg = this.scene.add.rectangle(rx, ry, innerW, rowH, 0x11141c, 0.48)
                    .setOrigin(0, 0)
                    .setStrokeStyle(1, 0x313847, 0.72);
                const bar = this.scene.add.rectangle(rx + 1, ry + 1, 3, rowH - 2, UI_COLORS.amberBright, 0)
                    .setOrigin(0, 0);

                const arrow = this.scene.add.text(rx + 11, ry + rowH / 2, '▸', {
                    fontFamily: UI_FONTS.mono,
                    fontSize: '12px',
                    color: '#e5b56c'
                }).setOrigin(0, 0.5).setAlpha(0);

                const keyBadgeBg = this.scene.add.rectangle(rx + 26, ry + rowH / 2, 18, 17, 0x1d222e, 0.9)
                    .setOrigin(0, 0.5)
                    .setStrokeStyle(1, 0x454e63, 0.85);
                const keyBadgeTxt = this.scene.add.text(rx + 35, ry + rowH / 2, `${idx + 1}`, {
                    fontFamily: UI_FONTS.mono,
                    fontSize: '9.5px',
                    fontStyle: 'bold',
                    color: '#a8a399'
                }).setOrigin(0.5);

                const txt = this.scene.add.text(rx + 54, ry + rowH / 2, choice.label, {
                    fontFamily: UI_FONTS.ui,
                    fontSize: '12.5px',
                    color: '#c2bdb3',
                    letterSpacing: 0.3
                }).setOrigin(0, 0.5);

                const hintTxt = choice.hint
                    ? this.scene.add.text(rx + innerW - 10, ry + rowH / 2, choice.hint, {
                        fontFamily: UI_FONTS.mono,
                        fontSize: '9px',
                        color: '#9c968a',
                        letterSpacing: 0.6
                    }).setOrigin(1, 0.5)
                    : null;

                const hit = this.scene.add.zone(rx, ry, innerW, rowH)
                    .setOrigin(0, 0)
                    .setInteractive({ useHandCursor: true });

                hit.on(Phaser.Input.Events.GAMEOBJECT_POINTER_OVER, () =>
                {
                    this.selectedIndex = idx;
                    this.refreshChoices();
                });
                hit.on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, () =>
                {
                    this.selectedIndex = idx;
                    this.confirmChoice();
                });

                const items = hintTxt
                    ? [ bg, bar, arrow, keyBadgeBg, keyBadgeTxt, txt, hintTxt, hit ]
                    : [ bg, bar, arrow, keyBadgeBg, keyBadgeTxt, txt, hit ];
                this.container.add(items);
                this.choiceRows.push({ bg, bar, arrow, keyBadgeBg, keyBadgeTxt, txt, hintTxt });
            });

            this.refreshChoices();
            this.attachKeyboard();
            this.onChoiceModeChange(true);
        }
    }

    refreshChoices ()
    {
        this.choiceRows.forEach((row, idx) =>
        {
            const active = idx === this.selectedIndex;
            row.bg.setFillStyle(active ? 0x2c2418 : 0x11141c, active ? 0.9 : 0.46);
            row.bg.setStrokeStyle(1, active ? 0xe0b068 : 0x313847, active ? 0.96 : 0.72);
            row.bar.setAlpha(active ? 1 : 0);
            row.arrow.setAlpha(active ? 1 : 0);
            row.keyBadgeBg.setFillStyle(active ? 0x45351e : 0x1b202b, 0.95);
            row.keyBadgeBg.setStrokeStyle(1, active ? 0xe5b56c : 0x454e63, active ? 0.95 : 0.8);
            row.keyBadgeTxt.setColor(active ? '#f5d293' : '#a8a399');
            row.txt.setColor(active ? '#f8f5ee' : '#c0bbb0');
            row.txt.setFontStyle(active ? 'bold' : 'normal');
            if (row.hintTxt)
            {
                row.hintTxt.setColor(active ? '#e5b56c' : '#8f8a80');
            }
        });
    }

    confirmChoice ()
    {
        if (!this.inChoiceMode) return;
        const chosen = this.choices[this.selectedIndex];
        this.closeDialogue();
        chosen?.onSelect?.(this.selectedIndex);
    }

    attachKeyboard ()
    {
        const kb = this.scene.input.keyboard;
        if (!kb) return;

        this.onKeyDown = (event) =>
        {
            if (!this.inChoiceMode) return;
            event.stopPropagation();

            if (event.code === 'ArrowUp' || event.code === 'KeyW')
            {
                event.preventDefault();
                this.selectedIndex = (this.selectedIndex - 1 + this.choices.length) % this.choices.length;
                this.refreshChoices();
            }
            else if (event.code === 'ArrowDown' || event.code === 'KeyS')
            {
                event.preventDefault();
                this.selectedIndex = (this.selectedIndex + 1) % this.choices.length;
                this.refreshChoices();
            }
            else if (event.code === 'Enter' || event.code === 'Space')
            {
                event.preventDefault();
                this.confirmChoice();
            }
            else if (event.code === 'Digit1' || event.code === 'Digit2' || event.code === 'Digit3')
            {
                const num = parseInt(event.code.replace('Digit', ''), 10) - 1;
                if (num >= 0 && num < this.choices.length)
                {
                    event.preventDefault();
                    this.selectedIndex = num;
                    this.confirmChoice();
                }
            }
        };

        kb.on('keydown', this.onKeyDown);
    }

    closeDialogue ()
    {
        const wasChoice = this.inChoiceMode;
        this.clearVisual();
        if (wasChoice)
        {
            this.onChoiceModeChange(false);
        }
    }

    clearVisual ()
    {
        if (this.fadeTimer)
        {
            this.fadeTimer.remove(false);
            this.fadeTimer = null;
        }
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
        this.choiceRows = [];
        this.choices = [];
        this.inChoiceMode = false;
    }

    destroy ()
    {
        this.clearVisual();
    }
}
