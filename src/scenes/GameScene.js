import Phaser from 'phaser';
import {
    WORLD_WIDTH,
    WORLD_HEIGHT,
    COLORS,
    TUNING,
    THOUGHTS
} from '../config/constants.js';
import { buildProceduralTextures } from '../systems/TextureFactory.js';
import {
    SPAWN_POINT,
    GOAL_ZONE,
    ROADS,
    BUILDINGS,
    SIGNS,
    STREETLAMPS,
    PICKUPS,
    PROPS,
    TRIGGER_ZONES
} from '../systems/MapData.js';
import { AudioSystem } from '../systems/AudioSystem.js';
import { loadSettings, loadCheckpoint, saveCheckpoint } from '../ui/SaveStore.js';

export class GameScene extends Phaser.Scene
{
    constructor ()
    {
        super('GameScene');
    }

    init (data)
    {
        const resume = data?.resumeCheckpoint ? loadCheckpoint() : null;
        this.checkpoint = resume;
        this.settings = loadSettings();
        this.uiPaused = false;
        this.uiBlocked = false;

        // Reset per-run state in init() so restarts are always clean
        this.battery = resume?.battery ?? 100;
        this.stress = resume?.stress ?? 12;
        this.peakStress = resume?.peakStress ?? this.stress;
        this.flashlightOn = true;
        this.lowBatteryWarned = false;
        this.deadBatteryWarned = false;
        this.highStressWarned = false;
        this.elapsedSec = resume?.elapsedSec ?? 0;
        this.gameEnded = false;

        this.aimAngle = -Math.PI / 2;
        this.pointerMoved = false;
        this.lastPointerPos = null;
        this.moveVelX = 0;
        this.moveVelY = 0;

        this.primaryRoute = resume?.primaryRoute ?? 'Uncommitted';
        this.secondaryRoute = resume?.secondaryRoute ?? 'Standard';
        this.encountersTriggered = new Set();
        this.notesShown = new Set();

        this.isWebGL = false;
        this.lamps = [];
        this.shadows = [];
        this.vignette = null;
        this.colorMatrix = null;
        this.ambientColorHex = COLORS.ambientDark;
        this.blackoutActive = false;

        this.autoState = { active: false, phase: 'idle', sprite: null, light: null, halo: null, timer: 0 };
        this.galiBarrier = null;
        this.hudEmitTimer = 0;
        this.flickerTimer = 0;
        this.walkBobPhase = 0;
    }

    create ()
    {
        this.isWebGL = this.renderer.type === Phaser.WEBGL;
        buildProceduralTextures(this);

        this.audio = new AudioSystem();
        this.audio.unlock();
        this.audio.setVolume(this.settings.volume ?? 0.75);
        this.audio.setMuted(Boolean(this.settings.muted));

        // Physics & Camera bounds
        this.physics.world.setBounds(0, 0, WORLD_WIDTH, WORLD_HEIGHT);

        if (this.isWebGL)
        {
            this.lights.enable().setAmbientColor(COLORS.ambientDark);
        }

        // Build layers
        this.buildMap();
        this.buildLamps();
        this.buildPickups();
        this.buildGoal();
        this.buildPlayer();
        this.buildEncountersActors();
        this.buildLightingOrFallback();
        this.setupCamera();
        this.setupInput();

        // Listen to UI overlay events from HUDScene
        const onModalState = ({ paused, blocked }) =>
        {
            this.uiPaused = Boolean(paused);
            this.uiBlocked = Boolean(blocked);
            this.resetInputKeys();
            if (this.uiPaused && this.player?.body)
            {
                this.moveVelX = 0;
                this.moveVelY = 0;
                this.player.setVelocity(0, 0);
                this.player.anims?.play('player_idle', true);
                this.saveCurrentCheckpoint();
            }
        };
        const onSettingsChanged = (nextSettings) =>
        {
            this.settings = nextSettings;
            if (this.audio)
            {
                this.audio.setVolume(nextSettings.volume ?? 0.75);
                this.audio.setMuted(Boolean(nextSettings.muted));
            }
        };
        const onEmergencyPing = (contact) =>
        {
            const relief = contact?.stressRelief ?? 5;
            this.stress = Math.max(0, this.stress - relief);
            this.audio?.playPickup();
        };

        this.events.on('ui-modal-state', onModalState);
        this.events.on('settings-changed', onSettingsChanged);
        this.events.on('emergency-ping', onEmergencyPing);

        // Save initial checkpoint so Continue is available
        this.saveCurrentCheckpoint();

        // Launch parallel HUD Scene cleanly
        if (!this.scene.isActive('HUDScene'))
        {
            this.scene.launch('HUDScene');
        }

        // Opening thought
        this.time.delayedCall(250, () =>
        {
            if (!this.gameEnded)
            {
                this.showThought(THOUGHTS.start, 4500);
            }
        });

        // Clean up external resources & parallel HUD on SHUTDOWN
        this.events.once(Phaser.Scenes.Events.SHUTDOWN, () =>
        {
            this.events.off('ui-modal-state', onModalState);
            this.events.off('settings-changed', onSettingsChanged);
            this.events.off('emergency-ping', onEmergencyPing);
            if (this.onWindowBlur)
            {
                window.removeEventListener('blur', this.onWindowBlur);
                this.onWindowBlur = null;
            }
            if (this.onVisibilityChange)
            {
                document.removeEventListener('visibilitychange', this.onVisibilityChange);
                this.onVisibilityChange = null;
            }
            if (this.onTorchKeyDown)
            {
                this.input.keyboard?.off('keydown-F', this.onTorchKeyDown);
                this.onTorchKeyDown = null;
            }
            if (this.onMuteKeyDown)
            {
                this.input.keyboard?.off('keydown-M', this.onMuteKeyDown);
                this.onMuteKeyDown = null;
            }
            this.resetInputKeys();
            if (this.audio)
            {
                this.audio.destroy();
                this.audio = null;
            }
            if (this.scene.isActive('HUDScene'))
            {
                this.scene.stop('HUDScene');
            }
        });
    }

    buildMap ()
    {
        // Dark base ground
        const base = this.add.rectangle(0, 0, WORLD_WIDTH, WORLD_HEIGHT, 0x1a1f2c).setOrigin(0);
        if (this.isWebGL) base.setLighting(true);

        // Roads, footpaths, gali concrete, park grass
        for (const r of ROADS)
        {
            let obj;
            if (r.kind === 'asphalt')
            {
                obj = this.add.tileSprite(r.x, r.y, r.w, r.h, 'tile_asphalt').setOrigin(0);
            }
            else if (r.kind === 'gali')
            {
                obj = this.add.tileSprite(r.x, r.y, r.w, r.h, 'tile_gali').setOrigin(0);
            }
            else if (r.kind === 'grass')
            {
                obj = this.add.tileSprite(r.x, r.y, r.w, r.h, 'tile_grass').setOrigin(0);
            }
            else
            {
                obj = this.add.rectangle(r.x, r.y, r.w, r.h, COLORS.footpath).setOrigin(0)
                    .setStrokeStyle(2, COLORS.footpathEdge, 0.7);
            }
            obj.setDepth(1);
            if (this.isWebGL) obj.setLighting(true);
        }

        // Subtle dashed road lane markings for Indian avenue feel
        const markings = this.add.graphics().setDepth(2);
        markings.lineStyle(3, COLORS.asphaltLine, 0.45);
        for (let x = 600; x < 2100; x += 68)
        {
            markings.lineBetween(x, 1310, x + 32, 1310);
        }
        for (let y = 410; y < 1310; y += 68)
        {
            markings.lineBetween(2050, y, 2050, y + 32);
        }
        // Zebra crossing at main fork
        markings.fillStyle(0xd9d6ce, 0.3);
        for (let i = 0; i < 6; i++)
        {
            markings.fillRect(500 + i * 22, 1140, 12, 46);
        }
        // Subtle chalk-like route arrows at fork (below MAIN ROAD sign to avoid crowding)
        markings.lineStyle(2, 0xe8c48e, 0.34);
        markings.lineBetween(560, 1228, 625, 1228);
        markings.lineBetween(615, 1220, 625, 1228);
        markings.lineBetween(615, 1236, 625, 1228);
        if (this.isWebGL) markings.setLighting(true);

        // Static walls & buildings group
        this.walls = this.physics.add.staticGroup();

        for (const b of BUILDINGS)
        {
            const wall = this.add.rectangle(b.x + b.w / 2, b.y + b.h / 2, b.w, b.h, COLORS.buildingWall)
                .setStrokeStyle(3, COLORS.buildingTrim, 0.9)
                .setDepth(6);
            if (this.isWebGL) wall.setLighting(true);
            this.walls.add(wall);

            // Inner roof texture for visual depth
            if (b.w >= 70 && b.h >= 70)
            {
                const roof = this.add.tileSprite(b.x + 8, b.y + 8, b.w - 16, b.h - 16, 'tile_roof')
                    .setOrigin(0)
                    .setDepth(7)
                    .setAlpha(0.88);
                if (this.isWebGL) roof.setLighting(true);
            }

            if (b.label)
            {
                const lbl = this.add.text(b.x + b.w / 2, b.y + b.h / 2, b.label, {
                    fontFamily: 'system-ui, sans-serif',
                    fontSize: '13px',
                    fontStyle: 'bold',
                    color: '#a3adc7',
                    align: 'center'
                }).setOrigin(0.5).setDepth(8);
                if (this.isWebGL) lbl.setLighting(true);
            }
        }

        // Environmental props (parked auto & scooters)
        for (const p of PROPS)
        {
            const img = this.add.image(p.x, p.y, p.key).setAngle(p.angle).setDepth(5);
            if (this.isWebGL) img.setLighting(true);

            const bodyRect = this.add.rectangle(p.x, p.y, p.w, p.h, 0x000000, 0).setDepth(4);
            this.walls.add(bodyRect);
        }

        // World signage (subtle unlit emissive glow so navigation stays readable)
        for (const s of SIGNS)
        {
            this.add.text(s.x, s.y, s.text, {
                fontFamily: 'system-ui, sans-serif',
                fontSize: '12px',
                fontStyle: 'bold',
                color: s.color,
                backgroundColor: 'rgba(8,10,18,0.82)',
                padding: { x: 7, y: 4 }
            }).setOrigin(0.5).setDepth(16).setAlpha(0.96);
        }
    }

    buildLamps ()
    {
        for (const cfg of STREETLAMPS)
        {
            const pole = this.add.circle(cfg.x, cfg.y, 6, 0x5c6270).setDepth(10);
            const bulb = this.add.circle(cfg.x, cfg.y, 4, cfg.color, 1).setDepth(11);

            let light = null;
            let halo = null;

            if (this.isWebGL)
            {
                light = this.lights.addLight(cfg.x, cfg.y, cfg.radius * 1.15, cfg.color, cfg.intensity * 1.15, 110);
                halo = this.add.pointlight(cfg.x, cfg.y, cfg.color, cfg.radius * 0.32, 0.09, 0.14).setDepth(12);
            }
            else
            {
                halo = this.add.circle(cfg.x, cfg.y, cfg.radius * 0.55, cfg.color, 0.14).setDepth(12);
            }

            this.lamps.push({
                ...cfg,
                active: cfg.state !== 'off',
                baseIntensity: cfg.intensity,
                pole,
                bulb,
                light,
                halo,
                phase: Math.random() * Math.PI * 2
            });
        }
    }

    buildPickups ()
    {
        this.pickups = this.physics.add.staticGroup();

        for (const p of PICKUPS)
        {
            const sprite = this.add.sprite(p.x, p.y, 'powerbank').setDepth(9);
            if (this.isWebGL) sprite.setLighting(true);

            // Subtle pulsing aura so players notice spare battery pickups
            const aura = this.isWebGL
                ? this.add.pointlight(p.x, p.y, COLORS.batteryTeal, 46, 0.36, 0.12).setDepth(8)
                : this.add.circle(p.x, p.y, 20, COLORS.batteryTeal, 0.22).setDepth(8);

            sprite.setData('aura', aura);
            sprite.setData('label', p.label);

            this.tweens.add({
                targets: sprite,
                y: p.y - 4,
                duration: 1200,
                yoyo: true,
                repeat: -1,
                ease: 'Sine.easeInOut'
            });

            this.pickups.add(sprite);
        }
    }

    buildGoal ()
    {
        // Glowing safe apartment entrance mat
        const mat = this.add.rectangle(GOAL_ZONE.x, GOAL_ZONE.y, GOAL_ZONE.w, GOAL_ZONE.h, 0x1e4d3b, 0.32)
            .setStrokeStyle(3, COLORS.gateGreen, 0.85)
            .setDepth(3);

        this.tweens.add({
            targets: mat,
            alpha: 0.55,
            duration: 1400,
            yoyo: true,
            repeat: -1,
            ease: 'Sine.easeInOut'
        });

        this.goalZone = this.add.zone(GOAL_ZONE.x, GOAL_ZONE.y, GOAL_ZONE.w - 30, GOAL_ZONE.h - 30);
        this.physics.add.existing(this.goalZone, true);
    }

    buildPlayer ()
    {
        const startX = this.checkpoint?.x ?? SPAWN_POINT.x;
        const startY = this.checkpoint?.y ?? SPAWN_POINT.y;

        // Register walking animations once from procedural 4-frame spritesheet
        if (!this.anims.exists('player_idle'))
        {
            this.anims.create({
                key: 'player_idle',
                frames: [ { key: 'player_sheet', frame: 0 } ],
                frameRate: 1,
                repeat: 0
            });
        }
        if (!this.anims.exists('player_walk'))
        {
            this.anims.create({
                key: 'player_walk',
                frames: [
                    { key: 'player_sheet', frame: 1 },
                    { key: 'player_sheet', frame: 2 },
                    { key: 'player_sheet', frame: 3 },
                    { key: 'player_sheet', frame: 0 }
                ],
                frameRate: 8,
                repeat: -1
            });
        }
        if (!this.anims.exists('player_hurry'))
        {
            this.anims.create({
                key: 'player_hurry',
                frames: [
                    { key: 'player_sheet', frame: 1 },
                    { key: 'player_sheet', frame: 2 },
                    { key: 'player_sheet', frame: 3 },
                    { key: 'player_sheet', frame: 0 }
                ],
                frameRate: 13,
                repeat: -1
            });
        }

        this.player = this.physics.add.sprite(startX, startY, 'player_sheet', 0);
        this.player.setDepth(14);
        this.player.setCollideWorldBounds(true);
        this.player.body.setCircle(TUNING.playerRadius, 9, 9);
        this.player.setRotation(this.aimAngle);
        this.player.play('player_idle');
        if (this.isWebGL) this.player.setLighting(true);

        this.physics.add.collider(this.player, this.walls);
        this.physics.add.overlap(this.player, this.pickups, this.onCollectPickup, null, this);
        this.physics.add.overlap(this.player, this.goalZone, this.onReachGoal, null, this);
    }

    buildEncountersActors ()
    {
        // Auto-rickshaw for Main Road Encounter 2 (starts parked out of sight south-east)
        const auto = this.add.sprite(1980, 1320, 'auto_rickshaw').setDepth(13).setAngle(180).setVisible(false);
        if (this.isWebGL) auto.setLighting(true);
        this.autoState.sprite = auto;

        if (this.isWebGL)
        {
            this.autoState.light = this.lights.addConeLight(
                auto.x, auto.y, 260, COLORS.autoHeadlight, 2.2,
                Math.PI, Phaser.Math.DegToRad(26), Phaser.Math.DegToRad(58)
            );
            this.autoState.light.setVisible(false);
        }

        // Temporary iron shutter/gate prop for Shortcut Gali Encounter 2
        this.galiBarrier = this.add.rectangle(280, 815, 114, 14, 0x484e5e, 1)
            .setStrokeStyle(2, 0x20232b)
            .setDepth(12)
            .setVisible(false);
        if (this.isWebGL) this.galiBarrier.setLighting(true);
        this.physics.add.existing(this.galiBarrier, true);
        this.galiBarrier.body.enable = false;
        this.physics.add.collider(this.player, this.galiBarrier);
    }

    buildLightingOrFallback ()
    {
        if (this.isWebGL)
        {
            // Very soft close phone-screen rim glow around player (no harsh white hotspot)
            this.playerGlow = this.lights.addLight(
                this.player.x,
                this.player.y,
                105,
                0xbcd0f0,
                0.16,
                95
            );

            // Phaser 4 ConeLight flashlight (elevated z for smooth, non-clipped beam falloff)
            this.flashlight = this.lights.addConeLight(
                this.player.x,
                this.player.y,
                TUNING.flashlightRadius,
                COLORS.phoneTorch,
                TUNING.flashlightIntensity,
                this.aimAngle,
                Phaser.Math.DegToRad(TUNING.flashlightInnerDeg),
                Phaser.Math.DegToRad(TUNING.flashlightOuterDeg),
                125
            );

            // Subtle vignette & stress color-grading filters on main camera
            this.vignette = this.cameras.main.filters.external.addVignette(0.5, 0.5, 0.78, 0.26, 0x05070e);
            this.colorMatrix = this.cameras.main.filters.external.addColorMatrix();
        }
        else
        {
            // Graceful Canvas fallback: translucent dark overlay + soft cone sprite
            this.canvasDarkness = this.add.rectangle(0, 0, WORLD_WIDTH, WORLD_HEIGHT, 0x04060d, 0.62)
                .setOrigin(0)
                .setDepth(18);
            this.canvasCone = this.add.image(this.player.x, this.player.y, 'cone_fallback')
                .setOrigin(0.05, 0.5)
                .setDepth(19)
                .setAlpha(0.32);
        }
    }

    setupCamera ()
    {
        const cam = this.cameras.main;
        cam.setBounds(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
        cam.startFollow(this.player, false, 0.12, 0.12);
        cam.fadeIn(500, 6, 7, 12);
    }

    resetInputKeys ()
    {
        if (this.input?.keyboard)
        {
            this.input.keyboard.resetKeys();
        }
    }

    setupInput ()
    {
        const { KeyCodes } = Phaser.Input.Keyboard;
        this.cursors = this.input.keyboard.createCursorKeys();
        this.keys = this.input.keyboard.addKeys({
            W: KeyCodes.W,
            A: KeyCodes.A,
            S: KeyCodes.S,
            D: KeyCodes.D,
            F: KeyCodes.F,
            M: KeyCodes.M,
            SHIFT: KeyCodes.SHIFT
        });

        // Direct keydown handlers so instant taps (F / M) never get missed between frames
        this.onTorchKeyDown = (event) =>
        {
            if (event?.repeat || this.gameEnded || this.uiBlocked || this.uiPaused) return;
            this.audio?.unlock();
            this.toggleFlashlight();
        };
        this.onMuteKeyDown = (event) =>
        {
            if (event?.repeat || this.gameEnded || this.uiBlocked || this.uiPaused) return;
            this.audio?.unlock();
            const muted = this.audio?.toggleMute() ?? false;
            this.events.emit('mute-changed', muted);
        };
        this.input.keyboard.on('keydown-F', this.onTorchKeyDown);
        this.input.keyboard.on('keydown-M', this.onMuteKeyDown);

        // Ensure canvas can hold keyboard focus right away when entering gameplay
        const canvas = this.game?.canvas;
        if (canvas)
        {
            if (!canvas.hasAttribute('tabindex'))
            {
                canvas.setAttribute('tabindex', '0');
            }
            canvas.focus({ preventScroll: true });
        }

        // Prevent stuck keys if tab loses focus or switches modals
        this.onWindowBlur = () => this.resetInputKeys();
        this.onVisibilityChange = () =>
        {
            if (document.hidden) this.resetInputKeys();
        };
        window.addEventListener('blur', this.onWindowBlur);
        document.addEventListener('visibilitychange', this.onVisibilityChange);

        this.input.on(Phaser.Input.Events.POINTER_MOVE, (pointer) =>
        {
            if (!this.lastPointerPos)
            {
                this.lastPointerPos = { x: pointer.x, y: pointer.y };
                return;
            }
            if (Math.hypot(pointer.x - this.lastPointerPos.x, pointer.y - this.lastPointerPos.y) > 2)
            {
                this.pointerMoved = true;
                this.lastPointerPos.x = pointer.x;
                this.lastPointerPos.y = pointer.y;
            }
        });

        this.input.on(Phaser.Input.Events.POINTER_DOWN, (pointer) =>
        {
            if (this.game?.canvas)
            {
                this.game.canvas.focus({ preventScroll: true });
            }
            if (this.gameEnded || this.uiBlocked) return;
            this.audio?.unlock();
            if (pointer.button === 0)
            {
                this.toggleFlashlight();
            }
        });
    }

    toggleFlashlight ()
    {
        if (this.battery <= 0.1)
        {
            this.flashlightOn = false;
            this.audio?.playClick();
            this.showThought(THOUGHTS.batteryDead, 2600);
            return;
        }
        this.flashlightOn = !this.flashlightOn;
        this.audio?.playClick();
    }

    spawnShadow (x, y, speed = TUNING.shadowBaseSpeed, lingerSec = 18)
    {
        const sprite = this.add.sprite(x, y, 'shadow_figure').setDepth(13).setAlpha(0);
        this.tweens.add({
            targets: sprite,
            alpha: 0.92,
            duration: 500
        });
        this.shadows.push({
            sprite,
            speed,
            remaining: lingerSec,
            stunned: false
        });
        return sprite;
    }

    onCollectPickup (player, pickup)
    {
        if (!pickup.active) return;
        const aura = pickup.getData('aura');
        if (aura) aura.destroy();
        pickup.disableBody(true, true);

        this.battery = Math.min(100, this.battery + TUNING.batteryPickupAmount);
        this.deadBatteryWarned = false;
        if (this.battery > TUNING.batteryLowThreshold) this.lowBatteryWarned = false;
        this.stress = Math.max(0, this.stress - 8);

        this.audio?.playPickup();
        this.showThought(THOUGHTS.batteryFound, 2800);
    }

    onReachGoal ()
    {
        if (this.gameEnded) return;
        this.gameEnded = true;
        this.player.setVelocity(0, 0);
        this.audio?.playSafeChime();

        this.finishRun('safe');
    }

    finishRun (outcome)
    {
        this.gameEnded = true;
        this.cameras.main.fadeOut(650, outcome === 'safe' ? 12 : 30, outcome === 'safe' ? 20 : 6, outcome === 'safe' ? 16 : 8);
        this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () =>
        {
            const summary = {
                outcome,
                primaryRoute: this.primaryRoute,
                secondaryRoute: this.secondaryRoute,
                encounters: this.encountersTriggered.size,
                peakStress: Math.round(this.peakStress),
                batteryLeft: Math.round(this.battery),
                elapsedSec: Math.round(this.elapsedSec)
            };
            this.scene.start('EndingScene', summary);
        });
    }

    showThought (text, duration = 3600)
    {
        this.events.emit('thought', { text, duration });
    }

    inZone (x, y, z)
    {
        return x >= z.x && x <= z.x + z.w && y >= z.y && y <= z.y + z.h;
    }

    isPlayerInSafeLight ()
    {
        for (const l of this.lamps)
        {
            if (!l.active || !l.safe) continue;
            const d = Phaser.Math.Distance.Between(this.player.x, this.player.y, l.x, l.y);
            if (d <= l.radius * 0.72)
            {
                return true;
            }
        }
        return false;
    }

    saveCurrentCheckpoint ()
    {
        if (this.gameEnded || !this.player) return;
        saveCheckpoint({
            x: Math.round(this.player.x),
            y: Math.round(this.player.y),
            battery: Math.round(this.battery),
            stress: Math.round(this.stress),
            peakStress: Math.round(this.peakStress),
            elapsedSec: Math.round(this.elapsedSec),
            primaryRoute: this.primaryRoute,
            secondaryRoute: this.secondaryRoute
        });
    }

    safeShake (duration, intensity)
    {
        if (this.settings?.screenShake === false) return;
        this.cameras.main.shake(duration, intensity);
    }

    update (time, delta)
    {
        if (this.gameEnded) return;
        if (this.uiPaused)
        {
            this.player?.setVelocity(0, 0);
            return;
        }

        const dt = Math.min(delta / 1000, 0.05);
        this.elapsedSec += dt;

        // 1. Movement (continuous WASD + Arrow keys, normalized diagonals, smooth accel/decel)
        const left = Boolean(this.cursors.left?.isDown || this.keys.A?.isDown);
        const right = Boolean(this.cursors.right?.isDown || this.keys.D?.isDown);
        const up = Boolean(this.cursors.up?.isDown || this.keys.W?.isDown);
        const down = Boolean(this.cursors.down?.isDown || this.keys.S?.isDown);
        const hurrying = Boolean(this.keys.SHIFT?.isDown || this.cursors.shift?.isDown);

        let dirX = (right ? 1 : 0) - (left ? 1 : 0);
        let dirY = (down ? 1 : 0) - (up ? 1 : 0);
        const isMoving = dirX !== 0 || dirY !== 0;

        let targetVx = 0;
        let targetVy = 0;

        if (isMoving)
        {
            const len = Math.hypot(dirX, dirY);
            const speed = hurrying ? TUNING.playerHurrySpeed : TUNING.playerWalkSpeed;
            targetVx = (dirX / len) * speed;
            targetVy = (dirY / len) * speed;

            if (!this.pointerMoved)
            {
                const desiredAngle = Math.atan2(targetVy, targetVx);
                this.aimAngle = Phaser.Math.Angle.RotateTo(this.aimAngle, desiredAngle, 14 * dt);
            }
        }

        // Smooth frame-rate-independent velocity blend (responsive, never floaty)
        const blend = 1 - Math.exp(-22 * dt);
        this.moveVelX += (targetVx - this.moveVelX) * blend;
        this.moveVelY += (targetVy - this.moveVelY) * blend;
        if (!isMoving && Math.hypot(this.moveVelX, this.moveVelY) < 1.5)
        {
            this.moveVelX = 0;
            this.moveVelY = 0;
        }

        this.player.setVelocity(this.moveVelX, this.moveVelY);

        // Aim toward mouse cursor when pointer has actively moved
        if (this.pointerMoved)
        {
            const wp = this.cameras.main.getWorldPoint(
                this.input.activePointer.x,
                this.input.activePointer.y
            );
            const pointerAngle = Math.atan2(wp.y - this.player.y, wp.x - this.player.x);
            this.aimAngle = Phaser.Math.Angle.RotateTo(this.aimAngle, pointerAngle, 20 * dt);
        }

        this.player.setRotation(this.aimAngle);

        // Play directional walking animation (fixed scale keeps Arcade circle collider rock-solid)
        const targetAnim = isMoving ? (hurrying ? 'player_hurry' : 'player_walk') : 'player_idle';
        if (this.player.anims.currentAnim?.key !== targetAnim)
        {
            this.player.play(targetAnim, true);
        }

        // 2. Battery drain
        const drain = this.flashlightOn ? TUNING.batteryDrainOn : TUNING.batteryDrainIdle;
        this.battery = Math.max(0, this.battery - drain * dt);

        if (this.battery <= TUNING.batteryLowThreshold && !this.lowBatteryWarned && this.battery > 0)
        {
            this.lowBatteryWarned = true;
            this.showThought(THOUGHTS.batteryLow, 3800);
        }
        if (this.battery <= 0 && this.flashlightOn)
        {
            this.flashlightOn = false;
            this.deadBatteryWarned = true;
            this.audio?.playClick();
            this.showThought(THOUGHTS.batteryDead, 3800);
        }

        // 3. Lamps flickering
        this.flickerTimer += dt;
        for (const l of this.lamps)
        {
            if (!l.active) continue;
            if (l.state === 'flicker')
            {
                const wave = Math.sin(this.flickerTimer * 9 + l.phase) * Math.sin(this.flickerTimer * 23 + l.phase * 2);
                const on = wave > -0.58;
                const mult = on ? (0.75 + Math.abs(wave) * 0.35) : 0.12;
                if (l.light) l.light.setIntensity(l.baseIntensity * mult);
                if (l.halo) l.halo.setAlpha(on ? 1 : 0.2);
                l.bulb.setAlpha(on ? 1 : 0.25);
            }
        }

        // 4. Flashlight & phone glow update
        const lowBatFlicker = this.battery < TUNING.batteryLowThreshold
            ? (Math.sin(this.flickerTimer * 32) > -0.45 ? 0.72 : 0.18)
            : 1;

        if (this.isWebGL)
        {
            this.playerGlow.setPosition(this.player.x, this.player.y);
            this.playerGlow.setIntensity(this.battery > 0 ? 0.16 : 0.1);

            const torchVisible = this.flashlightOn && this.battery > 0;
            this.flashlight.setVisible(torchVisible);
            if (torchVisible)
            {
                const offsetX = Math.cos(this.aimAngle) * 14;
                const offsetY = Math.sin(this.aimAngle) * 14;
                this.flashlight.setPosition(this.player.x + offsetX, this.player.y + offsetY);
                this.flashlight.setConeRotation(this.aimAngle);
                this.flashlight.setIntensity(TUNING.flashlightIntensity * lowBatFlicker);
                const radiusScale = 0.72 + (this.battery / 100) * 0.28;
                this.flashlight.setRadius(TUNING.flashlightRadius * radiusScale);
            }
        }
        else if (this.canvasCone)
        {
            this.canvasCone.setVisible(this.flashlightOn && this.battery > 0);
            this.canvasCone.setPosition(this.player.x, this.player.y);
            this.canvasCone.setRotation(this.aimAngle);
            this.canvasCone.setAlpha(0.32 * lowBatFlicker);
        }

        // 5. Encounters & route choices
        this.checkZonesAndEncounters(dt);
        this.updateAutoEncounter(dt);
        const nearestShadowDist = this.updateShadows(dt);

        // 6. Stress system
        const inSafeLight = this.isPlayerInSafeLight();
        let stressDelta = 0;

        if (inSafeLight)
        {
            stressDelta -= TUNING.stressRecoverLamp;
        }
        else
        {
            stressDelta += this.flashlightOn ? TUNING.stressRiseDarkOn : TUNING.stressRiseDarkOff;
            if (isMoving && hurrying)
            {
                stressDelta += TUNING.stressRiseHurryBonus;
            }
        }

        if (nearestShadowDist < 220)
        {
            const proximity = 1 - Math.max(0, nearestShadowDist) / 220;
            stressDelta += TUNING.stressRiseNearShadow * proximity;
        }

        this.stress = Phaser.Math.Clamp(this.stress + stressDelta * dt, 0, 100);
        if (this.stress > this.peakStress) this.peakStress = this.stress;

        if (this.stress >= 72 && !this.highStressWarned)
        {
            this.highStressWarned = true;
            this.showThought(THOUGHTS.highStress, 3400);
        }
        else if (this.stress < 45)
        {
            this.highStressWarned = false;
        }

        if (this.stress >= 100)
        {
            this.audio?.playSting(1.2);
            this.finishRun('panic');
            return;
        }

        // 7. Camera stress feedback (vignette + subtle color desaturation + micro shake)
        const sNorm = this.stress / 100;
        if (this.vignette)
        {
            const vLevel = this.settings?.vignetteLevel ?? 1;
            const vMult = vLevel === 0 ? 0.55 : vLevel === 2 ? 1.25 : 1.0;
            const pulse = sNorm > 0.45 ? Math.sin(this.flickerTimer * (3 + sNorm * 6)) * 0.08 : 0;
            this.vignette.strength = Phaser.Math.Clamp((0.22 + sNorm * 0.56 + pulse) * vMult, 0.14, 0.92);
            this.vignette.radius = Phaser.Math.Clamp(0.80 - sNorm * 0.24, 0.48, 0.82);
        }
        if (this.colorMatrix)
        {
            this.colorMatrix.colorMatrix.reset();
            if (sNorm > 0.35)
            {
                this.colorMatrix.colorMatrix.saturate(-(sNorm - 0.35) * 0.85, false);
            }
        }

        // 8. Audio update
        this.audio?.update(dt, { isMoving, isHurrying: hurrying && isMoving, stress: this.stress });

        // 9. Emit HUD state (~15 Hz)
        this.hudEmitTimer -= dt;
        if (this.hudEmitTimer <= 0)
        {
            this.hudEmitTimer = 0.065;
            const distPx = Phaser.Math.Distance.Between(this.player.x, this.player.y, GOAL_ZONE.x, GOAL_ZONE.y);
            const gateAngle = Math.atan2(GOAL_ZONE.y - this.player.y, GOAL_ZONE.x - this.player.x);
            this.events.emit('hud-update', {
                stress: this.stress,
                battery: this.battery,
                flashlightOn: this.flashlightOn,
                inSafeLight,
                elapsedSec: this.elapsedSec,
                distanceMeters: Math.max(0, Math.round(distPx / 18)),
                gateAngle,
                zoneLabel: this.getZoneLabel(inSafeLight),
                route: this.primaryRoute,
                encountersCount: this.encountersTriggered.size,
                muted: this.audio?.muted ?? false,
                playerX: this.player.x,
                playerY: this.player.y,
                aimAngle: this.aimAngle,
                blackout: this.blackoutActive
            });
        }
    }

    getZoneLabel (inSafeLight)
    {
        if (inSafeLight) return 'LIT SAFE ZONE';
        if (this.blackoutActive) return 'POWER CUT';
        if (this.player.x < 900 && this.player.y < 1000) return 'SHORTCUT GALI';
        if (this.player.y < 640 && this.player.x > 1100 && this.player.x < 1900) return 'PARK / SERVICE LANE';
        return 'DIM STREET';
    }

    checkZonesAndEncounters ()
    {
        const { x, y } = this.player;

        // Route choice interactive dialogue
        if (!this.notesShown.has('fork') && this.inZone(x, y, TRIGGER_ZONES.forkNote))
        {
            this.notesShown.add('fork');
            this.events.emit('dialogue', {
                speaker: 'ROUTE CHOICE',
                text: THOUGHTS.fork,
                choices: [
                    {
                        label: 'Take Main Road (East — Lit, longer)',
                        onSelect: () => this.showThought('Stay under the avenue lights. Watch the ATM corner.', 3200)
                    },
                    {
                        label: 'Cut through Shortcut Gali (North — Dark, faster)',
                        onSelect: () => this.showThought('Keep the torch steady. Listen closely in the lane.', 3200)
                    }
                ]
            });
            this.saveCurrentCheckpoint();
        }

        if (!this.notesShown.has('atm') && this.inZone(x, y, TRIGGER_ZONES.atmNote))
        {
            this.notesShown.add('atm');
            this.showThought(THOUGHTS.atmSafe, 3600);
        }

        // Track route commitment
        if (this.primaryRoute === 'Uncommitted')
        {
            if (this.inZone(x, y, TRIGGER_ZONES.routeMain))
            {
                this.primaryRoute = 'Main Road (Lit Avenue)';
            }
            else if (this.inZone(x, y, TRIGGER_ZONES.routeGali))
            {
                this.primaryRoute = 'Shortcut Gali (Dark Alley)';
            }
        }

        if (this.secondaryRoute === 'Standard')
        {
            if (this.inZone(x, y, TRIGGER_ZONES.routePark))
            {
                this.secondaryRoute = 'Park Edge';
                this.showThought(THOUGHTS.parkChoice, 3400);
            }
            else if (this.inZone(x, y, TRIGGER_ZONES.routeService))
            {
                this.secondaryRoute = 'Service Lane';
                this.showThought(THOUGHTS.parkChoice, 3400);
            }
        }

        // ---- ENCOUNTER 1: Chai Tapri Flickering Lamp + Footsteps ----
        if (!this.encountersTriggered.has('chai') && this.inZone(x, y, TRIGGER_ZONES.encounterChai))
        {
            this.encountersTriggered.add('chai');
            this.triggerChaiEncounter();
        }

        // ---- ENCOUNTER 2A: Main Road Auto-Rickshaw Slowing Down ----
        if (!this.encountersTriggered.has('branch') && this.inZone(x, y, TRIGGER_ZONES.encounterAuto))
        {
            this.encountersTriggered.add('branch');
            this.triggerAutoEncounter();
        }

        // ---- ENCOUNTER 2B: Shortcut Gali Closing Shutter + Shadow Stalker ----
        if (!this.encountersTriggered.has('branch') && this.inZone(x, y, TRIGGER_ZONES.encounterGali))
        {
            this.encountersTriggered.add('branch');
            this.triggerGaliEncounter();
        }

        // ---- ENCOUNTER 3: Final Block Blackout & Shadow Pursuit ----
        if (!this.encountersTriggered.has('blackout') && this.inZone(x, y, TRIGGER_ZONES.encounterBlackout))
        {
            this.encountersTriggered.add('blackout');
            this.triggerBlackoutEncounter();
        }
    }

    triggerChaiEncounter ()
    {
        this.showThought(THOUGHTS.chaiEncounter, 3800);
        this.audio?.playSting(0.85);
        this.safeShake(320, 0.008);
        this.stress = Math.min(100, this.stress + 16);

        const targetLamp = this.lamps.find((l) => l.encounterTarget === 'chai');
        if (targetLamp)
        {
            targetLamp.state = 'flicker';
            this.time.delayedCall(900, () =>
            {
                if (this.gameEnded) return;
                targetLamp.active = false;
                if (targetLamp.light) targetLamp.light.setVisible(false);
                if (targetLamp.halo) targetLamp.halo.setVisible(false);
                targetLamp.bulb.setFillStyle(0x23252d, 1);
                this.audio?.playLampPop();
                this.spawnShadow(280, 1285, 76, 11);
                this.showThought(THOUGHTS.footsteps, 3500);
            });
        }
    }

    triggerAutoEncounter ()
    {
        this.showThought(THOUGHTS.autoEncounter, 4000);
        this.audio?.playSting(0.75);
        this.stress = Math.min(100, this.stress + 14);

        this.autoState.active = true;
        this.autoState.phase = 'approach';
        this.autoState.timer = 0;
        const auto = this.autoState.sprite;
        auto.setPosition(1680, 1285).setAngle(180).setVisible(true);
        if (this.autoState.light) this.autoState.light.setVisible(true);
    }

    updateAutoEncounter (dt)
    {
        if (!this.autoState.active) return;
        const auto = this.autoState.sprite;
        this.autoState.timer += dt;

        if (this.autoState.phase === 'approach')
        {
            auto.x -= 130 * dt;
            if (auto.x <= this.player.x + 160 || auto.x <= 1120)
            {
                this.autoState.phase = 'stall';
                this.autoState.timer = 0;
                this.cameras.main.shake(180, 0.004);
            }
        }
        else if (this.autoState.phase === 'stall')
        {
            // Slightly creeps forward while idling next to player
            auto.x -= 14 * dt;
            const d = Phaser.Math.Distance.Between(this.player.x, this.player.y, auto.x, auto.y);
            if (d < 240)
            {
                this.stress = Math.min(100, this.stress + 7 * dt);
            }
            if (this.autoState.timer >= 3.2)
            {
                this.autoState.phase = 'leave';
            }
        }
        else if (this.autoState.phase === 'leave')
        {
            auto.x -= 210 * dt;
            if (auto.x < 680)
            {
                this.autoState.active = false;
                auto.setVisible(false);
                if (this.autoState.light) this.autoState.light.setVisible(false);
            }
        }

        if (this.autoState.light)
        {
            this.autoState.light.setPosition(auto.x - 42, auto.y);
            this.autoState.light.setConeRotation(Math.PI);
        }
    }

    triggerGaliEncounter ()
    {
        this.showThought(THOUGHTS.galiEncounter, 4000);
        this.audio?.playLampPop();
        this.audio?.playSting(1.0);
        this.safeShake(420, 0.011);
        this.stress = Math.min(100, this.stress + 22);

        // Briefly clang a rolling gate shut behind player in the narrow lane
        if (this.galiBarrier)
        {
            this.galiBarrier.setVisible(true);
            this.galiBarrier.body.enable = true;
            this.time.delayedCall(2600, () =>
            {
                if (this.galiBarrier && !this.gameEnded)
                {
                    this.galiBarrier.setVisible(false);
                    this.galiBarrier.body.enable = false;
                }
            });
        }

        // Spawn a closer stalking shadow inside the dark gali
        this.spawnShadow(280, 775, 98, 15);
    }

    triggerBlackoutEncounter ()
    {
        this.blackoutActive = true;
        this.showThought(THOUGHTS.finalBlackout, 4200);
        this.audio?.playLampPop();
        this.audio?.playSting(1.1);
        this.safeShake(480, 0.012);
        this.stress = Math.min(100, this.stress + 20);

        if (this.isWebGL)
        {
            this.lights.setAmbientColor(COLORS.ambientBlackout);
        }

        for (const l of this.lamps)
        {
            if (l.encounterTarget === 'blackout')
            {
                l.active = false;
                if (l.light) l.light.setVisible(false);
                if (l.halo) l.halo.setVisible(false);
                l.bulb.setFillStyle(0x20222b, 1);
            }
        }

        // Spawn final shadow emerging from the lane behind player
        this.spawnShadow(1880, 560, 102, 24);
    }

    updateShadows (dt)
    {
        let nearest = Infinity;

        for (let i = this.shadows.length - 1; i >= 0; i--)
        {
            const s = this.shadows[i];
            s.remaining -= dt;

            const dx = this.player.x - s.sprite.x;
            const dy = this.player.y - s.sprite.y;
            const dist = Math.hypot(dx, dy);
            if (dist < nearest) nearest = dist;

            // Check if player's flashlight cone is shining on the shadow
            let hitByTorch = false;
            if (this.flashlightOn && this.battery > 0 && dist < TUNING.shadowFlashlightRange)
            {
                const angleToShadow = Math.atan2(s.sprite.y - this.player.y, s.sprite.x - this.player.x);
                const diff = Math.abs(Phaser.Math.Angle.Wrap(angleToShadow - this.aimAngle));
                if (diff < TUNING.shadowFlashlightHalfAngleRad)
                {
                    hitByTorch = true;
                }
            }

            const speed = hitByTorch ? s.speed * TUNING.shadowStunFactor : s.speed;
            if (dist > 28)
            {
                s.sprite.x += (dx / dist) * speed * dt;
                s.sprite.y += (dy / dist) * speed * dt;
                s.sprite.setRotation(Math.atan2(dy, dx));
            }
            else
            {
                this.stress = Math.min(100, this.stress + 24 * dt);
                this.cameras.main.shake(120, 0.008);
            }

            if (s.remaining <= 0)
            {
                const spr = s.sprite;
                this.tweens.add({
                    targets: spr,
                    alpha: 0,
                    duration: 500,
                    onComplete: () => spr.destroy()
                });
                this.shadows.splice(i, 1);
            }
        }

        return nearest;
    }
}
