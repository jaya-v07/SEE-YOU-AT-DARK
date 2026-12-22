import Phaser from 'phaser';
import { UI_COLORS, UI_FONTS, UI_DEPTH, UI_SPACE } from '../ui/theme.js';
import { DialogueBox } from '../ui/components/DialogueBox.js';
import { SmartphoneOverlay } from '../ui/components/SmartphoneOverlay.js';
import { PauseOverlay } from '../ui/components/PauseOverlay.js';
import { SettingsOverlay } from '../ui/components/SettingsOverlay.js';

/**
 * Minimalist Survival Horror HUD + Overlay Coordinator.
 * Replaces chunky rounded cards with open-air hairline corner anchors so
 * the night street stays completely legible. Hosts:
 *   - DialogueBox (ambient thoughts + keyboard-navigable choices)
 *   - SmartphoneOverlay (TAB — Map, Messages, SOS, Battery)
 *   - PauseOverlay (ESC / P — Resume, Settings, Restart, Main Menu)
 *   - SettingsOverlay (reusable modal synced with SaveStore & GameScene)
 */
export class HUDScene extends Phaser.Scene
{
    constructor ()
    {
        super('HUDScene');
    }

    create ()
    {
        const { width, height } = this.scale;
        const mx = UI_SPACE.marginX;
        const my = UI_SPACE.marginY;

        this.isPaused = false;
        this.gameScene = this.scene.get('GameScene');

        // ---- TOP-LEFT: Objective, Zone, Stress Indicator ----
        const leftGfx = this.add.graphics().setDepth(UI_DEPTH.hud - 1);
        leftGfx.fillStyle(0x07090e, 0.56);
        leftGfx.fillRect(mx, my - 4, 322, 72);
        leftGfx.lineStyle(2, UI_COLORS.borderFocus, 0.72);
        leftGfx.lineBetween(mx, my - 4, mx, my + 68);

        this.objectiveText = this.add.text(mx + 12, my + 1, 'REACH APARTMENT GATE  ·  120m', {
            fontFamily: UI_FONTS.mono,
            fontSize: '11.5px',
            color: '#f2eee5',
            letterSpacing: 1.2
        }).setDepth(UI_DEPTH.hud);

        // Minimalist rotating direction needle beside objective
        this.compassNeedle = this.add.graphics()
            .setPosition(mx + 12 + this.objectiveText.width + 18, my + 8)
            .setDepth(UI_DEPTH.hud);
        this.compassNeedle.lineStyle(1.5, UI_COLORS.safeBright, 0.95);
        this.compassNeedle.lineBetween(-5, 0, 5, 0);
        this.compassNeedle.fillStyle(UI_COLORS.safeBright, 0.98);
        this.compassNeedle.fillTriangle(2, -3.5, 8, 0, 2, 3.5);
        this.compassNeedle.setRotation(-0.62);

        this.zoneText = this.add.text(mx + 12, my + 19, 'LIT SAFE ZONE', {
            fontFamily: UI_FONTS.mono,
            fontSize: '9.5px',
            color: UI_COLORS.css.textSafe,
            letterSpacing: 1.4
        }).setDepth(UI_DEPTH.hud);

        // Compact horizontal stress meter (CALM / UNEASY / PANICKED, no percentage)
        this.targetStress = 12;
        this.displayStress = 12;
        this.stressState = 'CALM';
        this.stressPulsePhase = 0;

        this.stressDot = this.add.circle(mx + 16, my + 43, 3.2, UI_COLORS.stressCalm, 0.95)
            .setDepth(UI_DEPTH.hud);

        this.stressStateText = this.add.text(mx + 25, my + 37, 'CALM', {
            fontFamily: UI_FONTS.mono,
            fontSize: '9.5px',
            fontStyle: 'bold',
            color: UI_COLORS.css.textSafe,
            letterSpacing: 1.6
        }).setDepth(UI_DEPTH.hud);

        const barW = 168;
        const barH = 6;
        const barX = mx + 12;
        const barY = my + 53;
        this.stressBarWidth = barW;

        this.add.text(barX + barW, my + 37, 'STRESS', {
            fontFamily: UI_FONTS.mono,
            fontSize: '8.5px',
            color: '#9b968c',
            letterSpacing: 1.4
        }).setOrigin(1, 0).setDepth(UI_DEPTH.hud);

        this.add.rectangle(barX, barY, barW, barH, UI_COLORS.trackBg, 0.95)
            .setOrigin(0, 0)
            .setStrokeStyle(1, 0x3b4254, 0.92)
            .setDepth(UI_DEPTH.hud);

        this.stressBar = this.add.rectangle(barX + 1, barY + 1, barW - 2, barH - 2, UI_COLORS.stressCalm, 0.95)
            .setOrigin(0, 0)
            .setDepth(UI_DEPTH.hud);

        // Subtle threshold ticks at 40% (UNEASY) and 70% (PANICKED)
        const tickGfx = this.add.graphics().setDepth(UI_DEPTH.hud + 1);
        tickGfx.lineStyle(1, 0x0b0d12, 0.8);
        tickGfx.lineBetween(barX + barW * 0.4, barY, barX + barW * 0.4, barY + barH);
        tickGfx.lineBetween(barX + barW * 0.7, barY, barX + barW * 0.7, barY + barH);

        // Precompute RGB color objects for smooth animated transitions
        this.stressColorCalm = Phaser.Display.Color.IntegerToColor(UI_COLORS.stressCalm);
        this.stressColorUneasy = Phaser.Display.Color.IntegerToColor(UI_COLORS.stressUneasy);
        this.stressColorPanicked = Phaser.Display.Color.IntegerToColor(UI_COLORS.stressPanicked);
        this.applyStressVisuals(this.displayStress);

        // ---- TOP-RIGHT: Time, Gate Lock Timer, Phone Battery, Torch/Audio Status ----
        const rightX = width - mx;
        const rightGfx = this.add.graphics().setDepth(UI_DEPTH.hud - 1);
        rightGfx.fillStyle(0x07090e, 0.56);
        rightGfx.fillRect(rightX - 216, my - 4, 216, 72);
        rightGfx.lineStyle(2, UI_COLORS.borderFocus, 0.72);
        rightGfx.lineBetween(rightX, my - 4, rightX, my + 68);

        this.clockText = this.add.text(rightX - 12, my + 1, '11:42 PM', {
            fontFamily: UI_FONTS.mono,
            fontSize: '13.5px',
            color: '#f2eee5',
            letterSpacing: 1.2
        }).setOrigin(1, 0).setDepth(UI_DEPTH.hud);

        this.lockTimerText = this.add.text(rightX - 204, my + 4, 'LOCK 4:00', {
            fontFamily: UI_FONTS.mono,
            fontSize: '9.5px',
            color: '#b8bdd0',
            letterSpacing: 1.0
        }).setOrigin(0, 0).setDepth(UI_DEPTH.hud);

        // Segmented battery icon (5 segments) + numeric %
        this.batteryPctText = this.add.text(rightX - 52, my + 24, '100%', {
            fontFamily: UI_FONTS.mono,
            fontSize: '9.5px',
            color: '#cbc6bc',
            letterSpacing: 1
        }).setOrigin(1, 0).setDepth(UI_DEPTH.hud);

        const batX = rightX - 46;
        const batY = my + 25;
        const batGfx = this.add.graphics().setDepth(UI_DEPTH.hud);
        batGfx.lineStyle(1, 0x8f97aa, 0.95);
        batGfx.strokeRect(batX, batY, 31, 10);
        batGfx.fillStyle(0x8f97aa, 0.95);
        batGfx.fillRect(batX + 31, batY + 3, 2, 4);

        this.batterySegments = [];
        for (let i = 0; i < 5; i++)
        {
            const seg = this.add.rectangle(batX + 2 + i * 5.6, batY + 2, 4.4, 6, 0xf2eee5, 0.94)
                .setOrigin(0, 0)
                .setDepth(UI_DEPTH.hud);
            this.batterySegments.push(seg);
        }

        this.statusText = this.add.text(rightX - 12, my + 45, 'TORCH ON  ·  AUDIO ON', {
            fontFamily: UI_FONTS.mono,
            fontSize: '9px',
            color: UI_COLORS.css.textAmber,
            letterSpacing: 1.1
        }).setOrigin(1, 0).setDepth(UI_DEPTH.hud);

        // ---- BOTTOM-CENTER: Readable Control Hints Strip ----
        const hintBar = this.add.graphics().setDepth(UI_DEPTH.prompt - 1);
        hintBar.fillStyle(0x07090e, 0.66);
        hintBar.fillRect(0, height - 30, width, 30);
        hintBar.lineStyle(1, 0x2a303e, 0.72);
        hintBar.lineBetween(0, height - 30, width, height - 30);

        this.promptText = this.add.text(
            width / 2,
            height - 15,
            '[WASD / ARROWS] MOVE   ·   [SHIFT] HURRY   ·   [F / CLICK] TORCH   ·   [TAB] PHONE   ·   [M] MUTE   ·   [ESC] PAUSE',
            {
                fontFamily: UI_FONTS.mono,
                fontSize: '9.5px',
                color: '#c9c6bd',
                letterSpacing: 1.0
            }
        ).setOrigin(0.5, 0.5).setDepth(UI_DEPTH.prompt);

        // ---- OVERLAY COMPONENTS ----
        this.dialogue = new DialogueBox(this, {
            onChoiceModeChange: () => this.emitModalState()
        });

        this.phone = new SmartphoneOverlay(this, {
            onToggle: (isOpen) =>
            {
                if (isOpen)
                {
                    this.gameScene.audio?.unlock();
                    this.gameScene.audio?.playPhoneBuzz(0.32, 0.75);
                }
                else
                {
                    this.gameScene.audio?.playUiClick();
                }
                this.emitModalState();
            },
            onEmergencyPing: (contact) =>
            {
                this.gameScene.events.emit('emergency-ping', contact);
            }
        });

        this.settingsOverlay = new SettingsOverlay(this, {
            onChange: (settings) =>
            {
                this.gameScene.events.emit('settings-changed', settings);
            },
            onClose: () =>
            {
                if (this.pauseOverlay.isOpen)
                {
                    this.pauseOverlay.setMenuEnabled(true);
                }
                this.emitModalState();
            }
        });

        this.pauseOverlay = new PauseOverlay(this, {
            onResume: () => this.setPaused(false),
            onSettings: () =>
            {
                this.pauseOverlay.setMenuEnabled(false);
                this.settingsOverlay.open();
            },
            onRestart: () =>
            {
                this.setPaused(false);
                this.gameScene.suppressHudStop = true;
                this.gameScene.scene.restart({ resumeCheckpoint: false });
            },
            onMainMenu: () =>
            {
                this.setPaused(false);
                this.gameScene.scene.start('TitleScene');
            }
        });

        // ---- KEYBOARD HOOKS FOR PHONE & PAUSE ----
        this.onKeyDown = (event) =>
        {
            if (this.settingsOverlay.isOpen || this.dialogue.inChoiceMode)
            {
                return;
            }

            if (event.code === 'Tab')
            {
                event.preventDefault();
                if (!this.isPaused)
                {
                    this.phone.toggle();
                }
            }
            else if (event.code === 'Escape' || event.code === 'KeyP')
            {
                event.preventDefault();
                if (this.phone.isOpen)
                {
                    this.phone.close();
                }
                else
                {
                    this.setPaused(!this.isPaused);
                }
            }
        };
        this.input.keyboard.on('keydown', this.onKeyDown);

        // ---- SUBSCRIBE TO GAMESCENE EVENTS ----
        const onHudUpdate = (data) =>
        {
            const s = Phaser.Math.Clamp(data.stress, 0, 100);
            const b = Phaser.Math.Clamp(data.battery, 0, 100);

            // Objective + compass
            this.objectiveText.setText(`REACH APARTMENT GATE  ·  ${data.distanceMeters}m`);
            this.compassNeedle.x = mx + 12 + this.objectiveText.width + 18;
            this.compassNeedle.setRotation(data.gateAngle);

            // Zone
            this.zoneText.setText(data.zoneLabel);
            this.zoneText.setColor(
                data.inSafeLight || data.zoneLabel === 'POPULATED BAZAAR' ? UI_COLORS.css.textSafe
                    : data.zoneLabel === 'POWER CUT' ? UI_COLORS.css.textDanger
                        : UI_COLORS.css.textAmber
            );

            // Stress target (animated smoothly in update())
            this.targetStress = s;

            // Time & Gate Lock countdown
            const extraMins = Math.floor(data.elapsedSec / 25);
            const totalMins = 42 + extraMins;
            const hour = totalMins >= 60 ? 12 : 11;
            const min = totalMins % 60;
            this.clockText.setText(`${hour}:${String(min).padStart(2, '0')} ${hour === 12 ? 'AM' : 'PM'}`);

            const rem = Math.max(0, Math.round(data.timeRemaining ?? 240));
            const remM = Math.floor(rem / 60);
            const remS = rem % 60;
            this.lockTimerText.setText(`LOCK ${remM}:${String(remS).padStart(2, '0')}`);
            this.lockTimerText.setColor(
                rem <= 20 ? UI_COLORS.css.textDanger
                    : rem <= 60 ? UI_COLORS.css.textAmber
                        : '#b8bdd0'
            );

            // Segmented battery
            this.batteryPctText.setText(`${Math.round(b)}%`);
            const activeSegs = Math.ceil((b / 100) * 5);
            const batColor = b <= 20 ? UI_COLORS.dangerBright : b <= 40 ? UI_COLORS.amberBright : UI_COLORS.offWhite;
            this.batterySegments.forEach((seg, idx) =>
            {
                seg.setFillStyle(batColor, idx < activeSegs && b > 0 ? 0.92 : 0.14);
            });

            // Torch & audio status
            const torchLabel = data.battery <= 0 ? 'TORCH DEAD' : data.flashlightOn ? 'TORCH ON' : 'TORCH OFF';
            const audioLabel = data.muted ? 'MUTED' : 'AUDIO ON';
            this.statusText.setText(`${torchLabel}  ·  ${audioLabel}`);
            this.statusText.setColor(
                data.battery <= 0 ? UI_COLORS.css.textDanger
                    : data.flashlightOn ? UI_COLORS.css.textAmber
                        : UI_COLORS.css.textSecondary
            );

            // Forward live state to smartphone
            this.phone.updateState({
                playerX: data.playerX,
                playerY: data.playerY,
                aimAngle: data.aimAngle,
                battery: b,
                elapsedSec: data.elapsedSec,
                zoneLabel: data.zoneLabel,
                encountersCount: data.encountersCount,
                blackout: data.blackout,
                distanceMeters: data.distanceMeters
            });
        };

        const onThought = ({ text, duration }) =>
        {
            this.dialogue.showThought(text, duration);
        };

        const onDialogue = (payload) =>
        {
            this.dialogue.showDialogue(payload);
        };

        const onMuteChanged = () =>
        {
            // Next hud-update tick refreshes full status label smoothly
        };

        this.gameScene.events.on('hud-update', onHudUpdate);
        this.gameScene.events.on('thought', onThought);
        this.gameScene.events.on('dialogue', onDialogue);
        this.gameScene.events.on('mute-changed', onMuteChanged);

        this.events.once(Phaser.Scenes.Events.SHUTDOWN, () =>
        {
            this.input.keyboard?.off('keydown', this.onKeyDown);
            this.gameScene.events.off('hud-update', onHudUpdate);
            this.gameScene.events.off('thought', onThought);
            this.gameScene.events.off('dialogue', onDialogue);
            this.gameScene.events.off('mute-changed', onMuteChanged);
            this.dialogue?.destroy();
            this.phone?.destroy();
            this.pauseOverlay?.destroy();
            this.settingsOverlay?.destroy();
        });
    }

    getStressState (value)
    {
        if (value >= 70) return 'PANICKED';
        if (value >= 40) return 'UNEASY';
        return 'CALM';
    }

    getStressColorInt (value)
    {
        if (value <= 40)
        {
            const t = Phaser.Math.Clamp(value / 40, 0, 1) * 0.45;
            const c = Phaser.Display.Color.Interpolate.ColorWithColor(
                this.stressColorCalm, this.stressColorUneasy, 1, t
            );
            return Phaser.Display.Color.GetColor(c.r, c.g, c.b);
        }
        if (value <= 70)
        {
            const t = Phaser.Math.Clamp((value - 40) / 30, 0, 1);
            const c = Phaser.Display.Color.Interpolate.ColorWithColor(
                this.stressColorCalm, this.stressColorUneasy, 1, 0.45 + t * 0.55
            );
            return Phaser.Display.Color.GetColor(c.r, c.g, c.b);
        }
        const t = Phaser.Math.Clamp((value - 70) / 25, 0, 1);
        const c = Phaser.Display.Color.Interpolate.ColorWithColor(
            this.stressColorUneasy, this.stressColorPanicked, 1, t
        );
        return Phaser.Display.Color.GetColor(c.r, c.g, c.b);
    }

    applyStressVisuals (value)
    {
        if (!this.stressBar || !this.stressStateText || !this.stressDot) return;

        const norm = Phaser.Math.Clamp(value / 100, 0, 1);
        // Keep a tiny visible sliver even at 0 so the bar reads as active/healthy
        this.stressBar.scaleX = Math.max(0.06, norm);

        const fillInt = this.getStressColorInt(value);
        this.stressBar.setFillStyle(fillInt, 0.95);
        this.stressDot.setFillStyle(fillInt, 0.95);

        const nextState = this.getStressState(value);
        if (nextState !== this.stressState)
        {
            this.stressState = nextState;
            this.stressStateText.setText(nextState);
            this.stressStateText.setColor(
                nextState === 'PANICKED'
                    ? UI_COLORS.css.textDanger
                    : nextState === 'UNEASY'
                        ? UI_COLORS.css.textAmber
                        : UI_COLORS.css.textSafe
            );
            // Subtle crisp emphasis pulse when state changes
            this.tweens.add({
                targets: this.stressStateText,
                alpha: { from: 0.45, to: 1 },
                duration: 280,
                ease: 'Sine.easeOut'
            });
        }
    }

    update (time, delta)
    {
        if (!this.stressBar) return;
        const dt = Math.min(delta / 1000, 0.05);
        const smooth = 1 - Math.exp(-7 * dt);
        this.displayStress += (this.targetStress - this.displayStress) * smooth;
        if (Math.abs(this.targetStress - this.displayStress) < 0.05)
        {
            this.displayStress = this.targetStress;
        }
        this.applyStressVisuals(this.displayStress);

        if (this.stressState === 'PANICKED' && !this.isPaused)
        {
            this.stressPulsePhase += dt * 7.5;
            const pulse = 0.62 + 0.38 * Math.sin(this.stressPulsePhase);
            this.stressDot.setAlpha(pulse);
            this.stressBar.setAlpha(0.75 + 0.25 * pulse);
        }
        else
        {
            this.stressPulsePhase = 0;
            this.stressDot.setAlpha(0.95);
            this.stressBar.setAlpha(0.95);
        }
    }

    setPaused (paused)
    {
        this.isPaused = paused;
        if (paused)
        {
            this.pauseOverlay.open();
        }
        else
        {
            this.settingsOverlay.close();
            this.pauseOverlay.close();
        }
        this.emitModalState();
    }

    emitModalState ()
    {
        const blocked = this.isPaused || this.phone.isOpen || this.settingsOverlay.isOpen || this.dialogue.inChoiceMode;
        this.gameScene.events.emit('ui-modal-state', {
            paused: this.isPaused || this.settingsOverlay.isOpen || this.dialogue.inChoiceMode,
            blocked
        });
    }
}
