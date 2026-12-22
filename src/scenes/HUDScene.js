import Phaser from 'phaser';
import { COLORS } from '../config/constants.js';

export class HUDScene extends Phaser.Scene
{
    constructor ()
    {
        super('HUDScene');
    }

    create ()
    {
        const { width, height } = this.scale;
        this.thoughtTimer = null;

        // Top-left panel: Stress & Battery
        this.add.rectangle(16, 16, 260, 88, 0x090b12, 0.78)
            .setOrigin(0)
            .setRounded(8)
            .setStrokeStyle(1, 0x2c3244, 0.9);

        this.add.text(28, 26, 'STRESS', {
            fontFamily: 'system-ui, sans-serif',
            fontSize: '11px',
            fontStyle: 'bold',
            color: '#c9a6a6',
            letterSpacing: 1.5
        });

        this.stressPct = this.add.text(262, 26, '12%', {
            fontFamily: 'system-ui, sans-serif',
            fontSize: '11px',
            fontStyle: 'bold',
            color: '#ece9e2'
        }).setOrigin(1, 0);

        this.add.rectangle(28, 44, 234, 10, 0x1e212e, 1).setOrigin(0).setRounded(4);
        this.stressBar = this.add.rectangle(28, 44, 234, 10, COLORS.stressAmber, 1).setOrigin(0).setRounded(4);

        this.add.text(28, 64, 'BATTERY', {
            fontFamily: 'system-ui, sans-serif',
            fontSize: '11px',
            fontStyle: 'bold',
            color: '#9ad6c8',
            letterSpacing: 1.5
        });

        this.batteryPct = this.add.text(262, 64, '100%', {
            fontFamily: 'system-ui, sans-serif',
            fontSize: '11px',
            fontStyle: 'bold',
            color: '#ece9e2'
        }).setOrigin(1, 0);

        this.add.rectangle(28, 82, 234, 10, 0x1e212e, 1).setOrigin(0).setRounded(4);
        this.batteryBar = this.add.rectangle(28, 82, 234, 10, COLORS.batteryTeal, 1).setOrigin(0).setRounded(4);

        // Top-right panel: Time, Zone, Gate compass
        this.add.rectangle(width - 16, 16, 250, 88, 0x090b12, 0.78)
            .setOrigin(1, 0)
            .setRounded(8)
            .setStrokeStyle(1, 0x2c3244, 0.9);

        this.clockText = this.add.text(width - 252, 26, '11:42 PM', {
            fontFamily: 'system-ui, sans-serif',
            fontSize: '15px',
            fontStyle: 'bold',
            color: '#fff2dc'
        });

        this.zoneBadge = this.add.text(width - 28, 28, 'LIT SAFE ZONE', {
            fontFamily: 'system-ui, sans-serif',
            fontSize: '10px',
            fontStyle: 'bold',
            color: '#7dffb8',
            letterSpacing: 1
        }).setOrigin(1, 0);

        this.torchStatus = this.add.text(width - 252, 54, 'TORCH [F]: ON', {
            fontFamily: 'system-ui, sans-serif',
            fontSize: '11px',
            color: '#ffe0a3'
        });

        this.muteStatus = this.add.text(width - 28, 54, '[M] AUDIO ON', {
            fontFamily: 'system-ui, sans-serif',
            fontSize: '10px',
            color: '#8f96ad'
        }).setOrigin(1, 0);

        this.goalText = this.add.text(width - 252, 76, 'HOME GATE: 120m', {
            fontFamily: 'system-ui, sans-serif',
            fontSize: '12px',
            fontStyle: 'bold',
            color: '#7dffb8'
        });

        // Rotating compass dial + unambiguous shafted arrow pointing toward the Apartment Gate (0 rad = right)
        const compassRing = this.add.graphics().setPosition(width - 42, 82);
        compassRing.lineStyle(1.5, COLORS.gateGreen, 0.55);
        compassRing.strokeCircle(0, 0, 12);

        this.compassArrow = this.add.graphics().setPosition(width - 42, 82);
        this.compassArrow.lineStyle(2.5, COLORS.gateGreen, 1);
        this.compassArrow.lineBetween(-7, 0, 5, 0);
        this.compassArrow.fillStyle(COLORS.gateGreen, 1);
        this.compassArrow.fillTriangle(2, -5, 10, 0, 2, 5);
        this.compassArrow.setRotation(-0.62);

        // Thought caption banner (positioned cleanly above control bar with generous padding)
        this.thoughtBg = this.add.rectangle(width / 2, height - 62, 740, 50, 0x080b13, 0.88)
            .setRounded(8)
            .setStrokeStyle(1, 0x444e69, 0.85)
            .setAlpha(0);

        this.thoughtText = this.add.text(width / 2, height - 62, '', {
            fontFamily: 'Georgia, serif',
            fontSize: '15px',
            fontStyle: 'italic',
            color: '#f2eee4',
            align: 'center',
            padding: { x: 10, y: 6 },
            wordWrap: { width: 700 }
        }).setOrigin(0.5).setAlpha(0);

        // Subtle control reminder pill (bottom-center, zero overlap with thoughts)
        this.add.text(width / 2, height - 16, 'WASD / Arrows Move   •   Shift Hurry   •   Mouse Aim   •   Click / F Toggle Torch   •   M Mute', {
            fontFamily: 'system-ui, sans-serif',
            fontSize: '11px',
            color: '#9aa2b8'
        }).setOrigin(0.5, 1);

        // Subscribe to GameScene events with SHUTDOWN cleanup
        const gameScene = this.scene.get('GameScene');

        const onHudUpdate = (data) =>
        {
            const s = Phaser.Math.Clamp(data.stress, 0, 100);
            const b = Phaser.Math.Clamp(data.battery, 0, 100);

            this.stressPct.setText(`${Math.round(s)}%`);
            this.stressBar.scaleX = s / 100;
            this.stressBar.setFillStyle(s >= 70 ? COLORS.dangerRed : s >= 40 ? COLORS.stressAmber : 0x67b89c);

            this.batteryPct.setText(`${Math.round(b)}%`);
            this.batteryBar.scaleX = b / 100;
            this.batteryBar.setFillStyle(b <= 22 ? COLORS.dangerRed : COLORS.batteryTeal);

            // Advance displayed minute gently (1 min per ~20s played)
            const extraMins = Math.floor(data.elapsedSec / 20);
            const totalMins = 42 + extraMins;
            const hour = totalMins >= 60 ? 12 : 11;
            const min = totalMins % 60;
            const suffix = hour === 12 ? 'AM' : 'PM';
            this.clockText.setText(`${hour}:${String(min).padStart(2, '0')} ${suffix}`);

            this.zoneBadge.setText(data.zoneLabel);
            this.zoneBadge.setColor(
                data.inSafeLight ? '#7dffb8' : data.zoneLabel === 'POWER CUT' ? '#ff6b6b' : '#e0aa79'
            );

            this.torchStatus.setText(
                data.battery <= 0 ? 'TORCH: DEAD' : `TORCH [F]: ${data.flashlightOn ? 'ON' : 'OFF'}`
            );
            this.torchStatus.setColor(
                data.battery <= 0 ? '#ff6b6b' : data.flashlightOn ? '#ffe0a3' : '#7c8299'
            );

            this.muteStatus.setText(data.muted ? '[M] MUTED' : '[M] AUDIO ON');
            this.goalText.setText(`HOME GATE: ${data.distanceMeters}m`);
            this.compassArrow.setRotation(data.gateAngle);
        };

        const onThought = ({ text, duration }) =>
        {
            if (this.thoughtTimer)
            {
                this.thoughtTimer.remove(false);
            }
            this.thoughtText.setText(`“${text}”`);
            this.tweens.killTweensOf([ this.thoughtBg, this.thoughtText ]);
            this.tweens.add({
                targets: [ this.thoughtBg, this.thoughtText ],
                alpha: 1,
                duration: 260
            });
            this.thoughtTimer = this.time.delayedCall(duration, () =>
            {
                this.tweens.add({
                    targets: [ this.thoughtBg, this.thoughtText ],
                    alpha: 0,
                    duration: 500
                });
            });
        };

        const onMuteChanged = (muted) =>
        {
            this.muteStatus.setText(muted ? '[M] MUTED' : '[M] AUDIO ON');
        };

        gameScene.events.on('hud-update', onHudUpdate);
        gameScene.events.on('thought', onThought);
        gameScene.events.on('mute-changed', onMuteChanged);

        this.events.once(Phaser.Scenes.Events.SHUTDOWN, () =>
        {
            gameScene.events.off('hud-update', onHudUpdate);
            gameScene.events.off('thought', onThought);
            gameScene.events.off('mute-changed', onMuteChanged);
        });
    }
}
