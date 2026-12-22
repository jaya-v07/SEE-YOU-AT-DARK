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
    SHOPFRONTS,
    SIGNS,
    STREETLAMPS,
    PICKUPS,
    PROPS,
    TRIGGER_ZONES
} from '../systems/MapData.js';
import { generateRunPlan, formatRunSummaryTag } from '../systems/RunDirector.js';
import { getAudioSystem } from '../systems/AudioSystem.js';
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

        // Fresh randomized run plan on every new start / Play Again
        this.runPlan = resume?.runPlan ?? generateRunPlan();

        // Reset all per-run gameplay state cleanly in init()
        this.battery = resume?.battery ?? 100;
        this.stress = resume?.stress ?? 10;
        this.peakStress = resume?.peakStress ?? this.stress;
        this.flashlightOn = true;
        this.lowBatteryWarned = false;
        this.deadBatteryWarned = false;
        this.highStressWarned = false;
        this.timeWarned60 = false;
        this.timeWarned20 = false;
        this.elapsedSec = resume?.elapsedSec ?? 0;
        this.timePenaltySec = resume?.timePenaltySec ?? 0;
        this.gameEnded = false;

        this.aimAngle = -Math.PI / 2;
        this.pointerMoved = false;
        this.lastPointerPos = null;
        this.moveVelX = 0;
        this.moveVelY = 0;

        this.primaryRoute = resume?.primaryRoute ?? 'Uncommitted';
        this.secondaryRoute = resume?.secondaryRoute ?? 'Standard';
        this.routesExplored = Array.isArray(resume?.routesExplored) ? [ ...resume.routesExplored ] : [];
        this.decisionsMade = Array.isArray(resume?.decisionsMade) ? [ ...resume.decisionsMade ] : [];
        this.encountersLog = Array.isArray(resume?.encountersLog) ? [ ...resume.encountersLog ] : [];

        // Cross-encounter choice flags
        this.assisted = Boolean(resume?.assisted);
        this.conservedTorch = Boolean(resume?.conservedTorch);
        this.shopVisited = Boolean(resume?.shopVisited);
        this.crowdSteadied = false;

        this.encountersTriggered = new Set();
        this.notesShown = new Set();

        this.isWebGL = false;
        this.lamps = [];
        this.shadows = [];
        this.crowdActors = [];
        this.helperActor = null;
        this.helperLight = null;
        this.shopLights = [];
        this.vignette = null;
        this.colorMatrix = null;
        this.ambientColorHex = COLORS.ambientDark;
        this.blackoutActive = false;

        this.autoState = { active: false, phase: 'idle', sprite: null, light: null, timer: 0 };
        this.crossVehicle = { active: false, sprite: null, light: null, dir: -1, speed: 120 };
        this.galiBarrier = null;
        this.hudEmitTimer = 0;
        this.flickerTimer = 0;
    }

    create ()
    {
        this.isWebGL = this.renderer.type === Phaser.WEBGL;
        buildProceduralTextures(this);

        this.audio = getAudioSystem();
        this.audio.unlock();
        this.audio.setVolume(this.settings.volume ?? 0.75);
        this.audio.setMuted(Boolean(this.settings.muted));
        this.audio.setMode('game');

        this.physics.world.setBounds(0, 0, WORLD_WIDTH, WORLD_HEIGHT);

        if (this.isWebGL)
        {
            this.lights.enable().setAmbientColor(COLORS.ambientDark);
        }

        // Build layers
        this.buildMap();
        this.buildShopfronts();
        this.buildLamps();
        this.buildPickups();
        this.buildCrowd();
        this.buildAssistNpc();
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
            this.audio?.playPhoneBuzz(0.75, 1.15);
            this.audio?.playPickup();
        };

        this.events.on('ui-modal-state', onModalState);
        this.events.on('settings-changed', onSettingsChanged);
        this.events.on('emergency-ping', onEmergencyPing);

        this.saveCurrentCheckpoint();

        this.scene.launch('HUDScene');
        this.scene.bringToTop('HUDScene');

        this.time.delayedCall(250, () =>
        {
            if (!this.gameEnded)
            {
                this.showThought(THOUGHTS.start, 4500);
            }
        });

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
                this.audio.setMode('ending');
                this.audio = null;
            }
            if (!this.suppressHudStop && this.scene.isActive('HUDScene'))
            {
                this.scene.stop('HUDScene');
            }
            this.suppressHudStop = false;
        });
    }

    buildMap ()
    {
        const base = this.add.rectangle(0, 0, WORLD_WIDTH, WORLD_HEIGHT, 0x1a1f2c).setOrigin(0);
        if (this.isWebGL) base.setLighting(true);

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
            else if (r.kind === 'market')
            {
                obj = this.add.tileSprite(r.x, r.y, r.w, r.h, 'tile_market').setOrigin(0);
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

        // Road lane markings & crosswalks
        const markings = this.add.graphics().setDepth(2);
        markings.lineStyle(3, COLORS.asphaltLine, 0.44);
        // Main Road Lower East Avenue
        for (let x = 660; x < 3120; x += 68)
        {
            markings.lineBetween(x, 1670, x + 32, 1670);
        }
        // East Boulevard North
        for (let y = 410; y < 1560; y += 68)
        {
            markings.lineBetween(3050, y, 3050, y + 32);
        }
        // Cross-street center dashes
        for (let x = 1920; x < 2880; x += 64)
        {
            markings.lineBetween(x, 945, x + 28, 945);
        }
        // Market Bazaar subtle centerline
        markings.lineStyle(2, 0xd9c7a3, 0.3);
        for (let x = 900; x < 1840; x += 56)
        {
            markings.lineBetween(x, 940, x + 24, 940);
        }

        // Zebra crossings at 3-Way Junction & East Cross-Street
        markings.fillStyle(0xd9d6ce, 0.3);
        for (let i = 0; i < 6; i++)
        {
            markings.fillRect(670 + i * 24, 1410, 12, 42);
            markings.fillRect(670 + i * 24, 1140, 12, 36);
        }
        for (let i = 0; i < 5; i++)
        {
            markings.fillRect(2880, 895 + i * 22, 36, 12);
        }
        if (this.isWebGL) markings.setLighting(true);

        // Static walls & buildings
        this.walls = this.physics.add.staticGroup();

        for (const b of BUILDINGS)
        {
            const wall = this.add.rectangle(b.x + b.w / 2, b.y + b.h / 2, b.w, b.h, COLORS.buildingWall)
                .setStrokeStyle(3, COLORS.buildingTrim, 0.9)
                .setDepth(6);
            if (this.isWebGL) wall.setLighting(true);
            this.walls.add(wall);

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

        // Parked vehicles
        for (const p of PROPS)
        {
            const img = this.add.image(p.x, p.y, p.key).setAngle(p.angle).setDepth(5);
            if (this.isWebGL) img.setLighting(true);

            const bodyRect = this.add.rectangle(p.x, p.y, p.w, p.h, 0x000000, 0).setDepth(4);
            this.walls.add(bodyRect);
        }

        // World signage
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

    buildShopfronts ()
    {
        const isOpen = this.runPlan.shopOpen;
        SHOPFRONTS.forEach((shop, idx) =>
        {
            // Keep maxLights budget low: light up the two focal encounter shops when open
            const awningColor = isOpen ? 0xd99b43 : COLORS.shutterMetal;
            const awning = this.add.rectangle(
                shop.x + shop.w / 2,
                shop.y + shop.h / 2,
                shop.w,
                shop.h,
                awningColor,
                isOpen ? 0.92 : 0.85
            ).setStrokeStyle(2, isOpen ? 0xffe4ad : 0x262b38, 0.9).setDepth(8);
            if (this.isWebGL) awning.setLighting(true);

            const statusTag = isOpen ? 'OPEN' : 'CLOSED';
            this.add.text(
                shop.x + shop.w / 2,
                shop.y + shop.h / 2,
                `${shop.label} · ${statusTag}`,
                {
                    fontFamily: 'system-ui, sans-serif',
                    fontSize: '9px',
                    fontStyle: 'bold',
                    color: isOpen ? '#1d1408' : '#b2b8c8'
                }
            ).setOrigin(0.5).setDepth(9);

            if (isOpen && this.isWebGL && (idx === 1 || idx === 3))
            {
                const sl = this.lights.addLight(
                    shop.x + shop.w / 2,
                    shop.y + shop.h / 2 + 28,
                    195,
                    COLORS.shopWarm,
                    1.35,
                    105
                );
                this.shopLights.push(sl);
            }
            else if (isOpen && !this.isWebGL)
            {
                this.add.circle(shop.x + shop.w / 2, shop.y + shop.h / 2 + 22, 65, COLORS.shopWarm, 0.14).setDepth(8);
            }
        });
    }

    buildLamps ()
    {
        const fixtureKeys = {
            sodium: 'lamp_fixture_sodium',
            tube: 'lamp_fixture_tube',
            gali: 'lamp_fixture_gali',
            atm: 'lamp_fixture_atm',
            gate: 'lamp_fixture_gate'
        };

        for (const cfg of STREETLAMPS)
        {
            const kind = cfg.kind ?? 'sodium';
            const armAngle = cfg.armAngle ?? 0;
            const fixtureKey = fixtureKeys[kind] ?? 'lamp_fixture_sodium';
            const isRectPool = kind === 'tube' || kind === 'atm';

            // 1. Soft feathered ground light pool (under player/props, over roads/markings)
            const poolScale = isRectPool ? cfg.radius * 1.45 : cfg.radius * 1.55;
            const basePoolAlpha = kind === 'gali' ? 0.24 : kind === 'gate' ? 0.42 : kind === 'atm' ? 0.38 : 0.32;
            const groundPool = this.add.image(cfg.x, cfg.y, isRectPool ? 'lamp_pool_rect' : 'lamp_pool_soft')
                .setDisplaySize(poolScale, isRectPool ? poolScale * 0.78 : poolScale)
                .setRotation(isRectPool ? armAngle : 0)
                .setTint(cfg.color)
                .setAlpha(cfg.state === 'off' ? 0 : basePoolAlpha)
                .setBlendMode(Phaser.BlendModes.ADD)
                .setDepth(3.4);

            // Subtle wider warm penumbra spill for atmospheric depth
            const basePenumbraAlpha = kind === 'gali' ? 0.10 : kind === 'gate' ? 0.20 : 0.14;
            const groundPenumbra = this.add.image(cfg.x, cfg.y, 'lamp_pool_soft')
                .setDisplaySize(cfg.radius * 2.15, cfg.radius * 2.15)
                .setTint(cfg.color)
                .setAlpha(cfg.state === 'off' ? 0 : basePenumbraAlpha)
                .setBlendMode(Phaser.BlendModes.ADD)
                .setDepth(3.2);

            // 2. Detailed top-down fixture sprite pivoted at bulb center (cfg.x, cfg.y)
            const fixture = this.add.image(cfg.x, cfg.y, fixtureKey)
                .setRotation(armAngle)
                .setDepth(11.1);
            if (this.isWebGL) fixture.setLighting(true);

            // 3. Glowing bulb glass diffuser + hot inner filament/LED core
            let bulb;
            let bulbCore;
            if (kind === 'tube')
            {
                bulb = this.add.rectangle(cfg.x, cfg.y, 5.5, 21, cfg.color, 0.95)
                    .setRotation(armAngle)
                    .setDepth(11.4);
                bulbCore = this.add.rectangle(cfg.x, cfg.y, 2.2, 18, 0xffffff, 0.92)
                    .setRotation(armAngle)
                    .setDepth(11.5);
            }
            else if (kind === 'atm')
            {
                bulb = this.add.rectangle(cfg.x, cfg.y, 6, 25, cfg.color, 0.96)
                    .setRotation(armAngle)
                    .setDepth(11.4);
                bulbCore = this.add.rectangle(cfg.x, cfg.y, 2.5, 22, 0xffffff, 0.95)
                    .setRotation(armAngle)
                    .setDepth(11.5);
            }
            else if (kind === 'gate')
            {
                bulb = this.add.circle(cfg.x, cfg.y, 8.2, cfg.color, 0.96).setDepth(11.4);
                bulbCore = this.add.circle(cfg.x, cfg.y, 4.0, 0xf2fff8, 0.95).setDepth(11.5);
            }
            else if (kind === 'gali')
            {
                bulb = this.add.circle(cfg.x, cfg.y, 3.6, cfg.color, 0.95).setDepth(11.4);
                bulbCore = this.add.circle(cfg.x, cfg.y, 1.7, 0xfff8e6, 0.94).setDepth(11.5);
            }
            else
            {
                // Cobrahead sodium lens slightly forward along cantilever arm
                const lx = cfg.x + Math.cos(armAngle) * 2.5;
                const ly = cfg.y + Math.sin(armAngle) * 2.5;
                bulb = this.add.ellipse(lx, ly, 10.5, 6.8, cfg.color, 0.96)
                    .setRotation(armAngle)
                    .setDepth(11.4);
                bulbCore = this.add.ellipse(lx, ly, 5.2, 3.2, 0xfff7e2, 0.96)
                    .setRotation(armAngle)
                    .setDepth(11.5);
            }

            // 4. Overhead tight bloom flare with delicate optical diffraction streaks
            const bloomSize = kind === 'gate' ? 92 : kind === 'atm' ? 84 : kind === 'gali' ? 46 : 72;
            const baseBloomAlpha = kind === 'gali' ? 0.34 : kind === 'gate' ? 0.62 : kind === 'atm' ? 0.56 : 0.48;
            const bloom = this.add.image(cfg.x, cfg.y, 'lamp_halo_bloom')
                .setDisplaySize(bloomSize, bloomSize)
                .setTint(cfg.color)
                .setAlpha(cfg.state === 'off' ? 0 : baseBloomAlpha)
                .setBlendMode(Phaser.BlendModes.ADD)
                .setDepth(12.2);

            // 5. WebGL dynamic light (keeps exact maxLights budget) or Canvas fallback
            let light = null;
            let halo = null;

            if (this.isWebGL)
            {
                light = this.lights.addLight(cfg.x, cfg.y, cfg.radius * 1.15, cfg.color, cfg.intensity * 1.12, 110);
                halo = this.add.pointlight(cfg.x, cfg.y, cfg.color, cfg.radius * 0.24, 0.055, 0.16).setDepth(12.0);
            }
            else
            {
                halo = this.add.image(cfg.x, cfg.y, 'lamp_pool_soft')
                    .setDisplaySize(cfg.radius * 1.1, cfg.radius * 1.1)
                    .setTint(cfg.color)
                    .setAlpha(0.14)
                    .setBlendMode(Phaser.BlendModes.ADD)
                    .setDepth(12.0);
            }

            // 6. Subtle orbiting night moths/insects around active warm & tube lamps
            const moths = [];
            if (cfg.state !== 'off' && kind !== 'atm' && kind !== 'gate' && Math.random() < 0.7)
            {
                const mothCount = kind === 'gali' ? 1 : 2;
                for (let i = 0; i < mothCount; i++)
                {
                    const spr = this.add.image(cfg.x, cfg.y, 'lamp_moth')
                        .setScale(0.6 + Math.random() * 0.35)
                        .setAlpha(0.55 + Math.random() * 0.3)
                        .setBlendMode(Phaser.BlendModes.ADD)
                        .setDepth(12.4);
                    moths.push({
                        sprite: spr,
                        radiusX: 12 + Math.random() * 14,
                        radiusY: 9 + Math.random() * 12,
                        speed: (1.5 + Math.random() * 1.4) * (Math.random() < 0.5 ? 1 : -1),
                        angle: Math.random() * Math.PI * 2,
                        wobble: 2 + Math.random() * 3
                    });
                }
            }

            const phase = Math.random() * Math.PI * 2;
            const isOff = cfg.state === 'off';
            if (isOff)
            {
                bulb.setFillStyle(0x23252d, 1);
                bulbCore.setVisible(false);
                if (light) light.setVisible(false);
                if (halo) halo.setVisible(false);
            }

            this.lamps.push({
                ...cfg,
                kind,
                armAngle,
                active: !isOff,
                baseIntensity: cfg.intensity,
                basePoolAlpha,
                basePenumbraAlpha,
                baseBloomAlpha,
                basePoolW: poolScale,
                basePoolH: isRectPool ? poolScale * 0.78 : poolScale,
                pole: fixture,
                fixture,
                bulb,
                bulbCore,
                groundPool,
                groundPenumbra,
                bloom,
                light,
                halo,
                moths,
                phase
            });
        }
    }

    setLampExtinguished (lamp, withFlash = true)
    {
        if (!lamp) return;
        lamp.active = false;

        if (lamp.light) lamp.light.setVisible(false);
        if (lamp.halo) lamp.halo.setVisible(false);
        lamp.groundPool?.setVisible(false);
        lamp.groundPenumbra?.setVisible(false);
        for (const m of lamp.moths ?? [])
        {
            m.sprite.setVisible(false);
        }

        if (withFlash && lamp.bloom)
        {
            // Brief electric-arc pop followed by hot filament ember fade-out
            lamp.bloom.setVisible(true);
            lamp.bloom.setTint(0xffe7b8);
            lamp.bloom.setAlpha(0.95);
            lamp.bloom.setScale(lamp.bloom.scaleX * 1.45, lamp.bloom.scaleY * 1.45);
            this.tweens.add({
                targets: lamp.bloom,
                alpha: 0,
                duration: 280,
                ease: 'Quad.easeOut',
                onComplete: () => lamp.bloom.setVisible(false)
            });

            if (lamp.bulbCore)
            {
                lamp.bulbCore.setFillStyle(0xff8a3d, 0.85);
                this.tweens.add({
                    targets: lamp.bulbCore,
                    alpha: 0,
                    duration: 520,
                    ease: 'Cubic.easeOut',
                    onComplete: () => lamp.bulbCore.setVisible(false)
                });
            }
        }
        else
        {
            lamp.bloom?.setVisible(false);
            lamp.bulbCore?.setVisible(false);
        }

        lamp.bulb?.setFillStyle(0x23252d, 1);
        lamp.bulb?.setAlpha(1);
    }

    buildPickups ()
    {
        this.pickups = this.physics.add.staticGroup();

        const allPickups = [ ...PICKUPS ];
        if (this.runPlan.bonusSpot)
        {
            allPickups.push({
                id: 'pb_bonus',
                x: this.runPlan.bonusSpot.x,
                y: this.runPlan.bonusSpot.y,
                label: this.runPlan.bonusSpot.label
            });
        }

        for (const p of allPickups)
        {
            const sprite = this.pickups.create(p.x, p.y, 'powerbank').setDepth(9);
            if (this.isWebGL) sprite.setLighting(true);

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
        }
    }

    buildCrowd ()
    {
        // Commercial Street gentle non-blocking pedestrians
        const count = this.runPlan.crowdLevel === 'bustling' ? 7 : 4;
        for (let i = 0; i < count; i++)
        {
            const startX = 930 + i * 125;
            const laneY = i % 2 === 0 ? 824 : 1054;
            const sprite = this.add.sprite(startX, laneY, 'npc_pedestrian').setDepth(12).setAlpha(0.9);
            if (this.isWebGL) sprite.setLighting(true);
            const dir = i % 2 === 0 ? 1 : -1;
            const speed = 38 + (i % 3) * 14;
            sprite.setRotation(dir > 0 ? 0 : Math.PI);
            this.crowdActors.push({
                sprite,
                minX: 885,
                maxX: 1840,
                dir,
                speed
            });
        }
    }

    buildAssistNpc ()
    {
        const spot = this.runPlan.assistSpot;
        if (!spot) return;

        const npc = this.add.sprite(spot.x, spot.y, 'npc_helper').setDepth(12);
        if (this.isWebGL) npc.setLighting(true);
        const tag = this.add.text(spot.x, spot.y - 28, spot.role.toUpperCase(), {
            fontFamily: 'system-ui, sans-serif',
            fontSize: '9px',
            fontStyle: 'bold',
            color: '#76d7c4',
            backgroundColor: 'rgba(8,10,18,0.8)',
            padding: { x: 5, y: 2 }
        }).setOrigin(0.5).setDepth(16);

        const halo = this.isWebGL
            ? this.lights.addLight(spot.x, spot.y, 125, COLORS.npcFriendly, 0.9, 95)
            : this.add.circle(spot.x, spot.y, 34, COLORS.npcFriendly, 0.16).setDepth(8);

        this.helperActor = { sprite: npc, tag, halo, spot };
        this.helperLight = this.isWebGL ? halo : null;
    }

    buildGoal ()
    {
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
        const vKey = this.runPlan.vehicleType === 'scooter' ? 'scooter' : 'auto_rickshaw';

        // Main Road approaching vehicle
        const auto = this.add.sprite(2400, 1650, vKey).setDepth(13).setAngle(180).setVisible(false);
        if (this.isWebGL) auto.setLighting(true);
        this.autoState.sprite = auto;

        if (this.isWebGL)
        {
            this.autoState.light = this.lights.addConeLight(
                auto.x, auto.y, 260, COLORS.autoHeadlight, 2.1,
                Math.PI, Phaser.Math.DegToRad(24), Phaser.Math.DegToRad(56)
            );
            this.autoState.light.setVisible(false);
        }

        // Cross-Street passing vehicle
        const crossSpr = this.add.sprite(2850, 945, vKey === 'scooter' ? 'auto_rickshaw' : 'scooter')
            .setDepth(13).setAngle(180).setVisible(false);
        if (this.isWebGL) crossSpr.setLighting(true);
        this.crossVehicle.sprite = crossSpr;

        if (this.isWebGL)
        {
            this.crossVehicle.light = this.lights.addConeLight(
                crossSpr.x, crossSpr.y, 220, COLORS.autoHeadlight, 1.85,
                Math.PI, Phaser.Math.DegToRad(22), Phaser.Math.DegToRad(50)
            );
            this.crossVehicle.light.setVisible(false);
        }

        // Temporary iron shutter prop for Shortcut Gali encounter
        this.galiBarrier = this.add.rectangle(285, 860, 124, 14, 0x484e5e, 1)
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
            this.playerGlow = this.lights.addLight(
                this.player.x,
                this.player.y,
                105,
                0xbcd0f0,
                0.16,
                95
            );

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

            this.vignette = this.cameras.main.filters.external.addVignette(0.5, 0.5, 0.78, 0.26, 0x05070e);
            this.colorMatrix = this.cameras.main.filters.external.addColorMatrix();
        }
        else
        {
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

        const canvas = this.game?.canvas;
        if (canvas)
        {
            if (!canvas.hasAttribute('tabindex'))
            {
                canvas.setAttribute('tabindex', '0');
            }
            canvas.focus({ preventScroll: true });
        }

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
            this.audio?.playFlashlightClick(false);
            this.showThought(THOUGHTS.batteryDead, 2600);
            return;
        }
        this.flashlightOn = !this.flashlightOn;
        this.audio?.playFlashlightClick(this.flashlightOn);
    }

    recordRoute (label)
    {
        if (!this.routesExplored.includes(label))
        {
            this.routesExplored.push(label);
        }
    }

    recordDecision (title, choice, effect)
    {
        this.decisionsMade.push({ title, choice, effect });
    }

    recordEncounter (label)
    {
        if (!this.encountersLog.includes(label))
        {
            this.encountersLog.push(label);
        }
    }

    applyTimeCost (seconds)
    {
        this.timePenaltySec += seconds;
        this.saveCurrentCheckpoint();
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

        let outcome = 'safe_steady';
        if (this.assisted)
        {
            outcome = 'escorted';
        }
        else if (this.stress >= 60 || this.peakStress >= 80 || this.battery <= 10)
        {
            outcome = 'safe_shaken';
        }
        this.finishRun(outcome);
    }

    finishRun (outcome)
    {
        this.gameEnded = true;
        const isSafe = outcome === 'escorted' || outcome === 'safe_steady' || outcome === 'safe_shaken';
        this.cameras.main.fadeOut(
            650,
            isSafe ? 12 : outcome === 'late_arrival' ? 20 : 30,
            isSafe ? 20 : outcome === 'late_arrival' ? 16 : 6,
            isSafe ? 16 : outcome === 'late_arrival' ? 12 : 8
        );
        this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () =>
        {
            const totalTimeSec = Math.round(this.elapsedSec + this.timePenaltySec);
            const timeRemaining = Math.max(0, Math.round(TUNING.chapterTimeLimitSec - totalTimeSec));
            const routes = this.routesExplored.length > 0
                ? this.routesExplored
                : [ this.primaryRoute !== 'Uncommitted' ? this.primaryRoute : 'Metro Exit Approach' ];

            const summary = {
                outcome,
                primaryRoute: this.primaryRoute,
                secondaryRoute: this.secondaryRoute,
                routesExplored: routes,
                decisionsMade: this.decisionsMade,
                encountersLog: this.encountersLog,
                encounters: this.encountersLog.length,
                peakStress: Math.round(this.peakStress),
                finalStress: Math.round(this.stress),
                batteryLeft: Math.round(this.battery),
                elapsedSec: totalTimeSec,
                timeRemaining,
                assisted: this.assisted,
                runTag: formatRunSummaryTag(this.runPlan),
                shopOpen: this.runPlan.shopOpen,
                blackoutVariant: this.runPlan.blackoutVariant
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

    isPlayerNearCrowd ()
    {
        for (const c of this.crowdActors)
        {
            if (Phaser.Math.Distance.Between(this.player.x, this.player.y, c.sprite.x, c.sprite.y) < 120)
            {
                return true;
            }
        }
        return false;
    }

    getTimeRemaining ()
    {
        return Math.max(0, TUNING.chapterTimeLimitSec - this.elapsedSec - this.timePenaltySec);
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
            timePenaltySec: Math.round(this.timePenaltySec),
            primaryRoute: this.primaryRoute,
            secondaryRoute: this.secondaryRoute,
            routesExplored: this.routesExplored,
            decisionsMade: this.decisionsMade,
            encountersLog: this.encountersLog,
            assisted: this.assisted,
            conservedTorch: this.conservedTorch,
            shopVisited: this.shopVisited,
            runPlan: this.runPlan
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

        // Check curfew countdown
        const timeRemaining = this.getTimeRemaining();
        if (timeRemaining <= 60 && !this.timeWarned60)
        {
            this.timeWarned60 = true;
            this.audio?.playPhoneBuzz(0.45, 0.85);
            this.showThought(THOUGHTS.timeWarning, 3400);
        }
        if (timeRemaining <= 20 && !this.timeWarned20)
        {
            this.timeWarned20 = true;
            this.audio?.playPhoneBuzz(0.7, 1.05);
            this.showThought(THOUGHTS.timeCritical, 3400);
        }
        if (timeRemaining <= 0)
        {
            this.audio?.playSting(0.8);
            this.finishRun('late_arrival');
            return;
        }

        // 1. Movement
        const left = Boolean(this.cursors.left?.isDown || this.keys.A?.isDown);
        const right = Boolean(this.cursors.right?.isDown || this.keys.D?.isDown);
        const up = Boolean(this.cursors.up?.isDown || this.keys.W?.isDown);
        const down = Boolean(this.cursors.down?.isDown || this.keys.S?.isDown);
        const hurrying = Boolean(this.keys.SHIFT?.isDown || this.cursors.shift?.isDown);

        const dirX = (right ? 1 : 0) - (left ? 1 : 0);
        const dirY = (down ? 1 : 0) - (up ? 1 : 0);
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

        const blend = 1 - Math.exp(-22 * dt);
        this.moveVelX += (targetVx - this.moveVelX) * blend;
        this.moveVelY += (targetVy - this.moveVelY) * blend;
        if (!isMoving && Math.hypot(this.moveVelX, this.moveVelY) < 1.5)
        {
            this.moveVelX = 0;
            this.moveVelY = 0;
        }

        this.player.setVelocity(this.moveVelX, this.moveVelY);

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
            this.audio?.playPhoneBuzz(0.55, 0.9);
            this.showThought(THOUGHTS.batteryLow, 3800);
        }
        if (this.battery <= 0 && this.flashlightOn)
        {
            this.flashlightOn = false;
            this.deadBatteryWarned = true;
            this.audio?.playFlashlightClick(false);
            this.showThought(THOUGHTS.batteryDead, 3800);
        }

        // 3. Lamps flickering, breathing, moth orbits & track nearest active lamp for electrical buzz
        this.flickerTimer += dt;
        const camView = this.cameras.main.worldView;
        let nearestLamp = null;
        for (const l of this.lamps)
        {
            let flickerOn = true;
            if (l.active)
            {
                let mult = 1;
                if (l.state === 'flicker')
                {
                    if (l.kind === 'tube')
                    {
                        // Crisp fluorescent ballast stutter drops
                        const s = Math.sin(this.flickerTimer * 14 + l.phase) * Math.sin(this.flickerTimer * 37 + l.phase * 1.7);
                        flickerOn = s > -0.48;
                        mult = flickerOn ? (0.86 + Math.abs(s) * 0.2) : 0.16;
                    }
                    else if (l.kind === 'gali')
                    {
                        // Erratic sputtering filament bulb in narrow lane
                        const s = Math.sin(this.flickerTimer * 11 + l.phase) * Math.cos(this.flickerTimer * 29 + l.phase * 2.3);
                        flickerOn = s > -0.42;
                        mult = flickerOn ? (0.72 + Math.abs(s) * 0.38) : 0.08;
                    }
                    else
                    {
                        // Worn sodium voltage dip hum
                        const wave = Math.sin(this.flickerTimer * 9 + l.phase) * Math.sin(this.flickerTimer * 23 + l.phase * 2);
                        flickerOn = wave > -0.58;
                        mult = flickerOn ? (0.78 + Math.abs(wave) * 0.30) : 0.14;
                    }
                }
                else if (l.kind === 'gate')
                {
                    // Gentle welcoming safe-beacon breathing pulse
                    mult = 0.90 + Math.sin(this.flickerTimer * 2.2 + l.phase) * 0.12;
                }
                else if (l.kind === 'atm')
                {
                    // Subtle steady LED shimmer
                    mult = 0.97 + Math.sin(this.flickerTimer * 5.5 + l.phase) * 0.03;
                }
                else
                {
                    // Faint living electrical hum on steady sodium lamps
                    mult = 0.96 + Math.sin(this.flickerTimer * 3.1 + l.phase) * 0.04;
                }

                if (l.light) l.light.setIntensity(l.baseIntensity * mult);
                if (l.halo) l.halo.setAlpha(flickerOn ? (0.55 + mult * 0.45) : 0.18);
                if (l.groundPool) l.groundPool.setAlpha(l.basePoolAlpha * mult);
                if (l.groundPenumbra) l.groundPenumbra.setAlpha(l.basePenumbraAlpha * mult);
                if (l.bloom) l.bloom.setAlpha(l.baseBloomAlpha * mult);
                l.bulb.setAlpha(flickerOn ? Math.min(1, 0.72 + mult * 0.28) : 0.24);
                if (l.bulbCore) l.bulbCore.setAlpha(flickerOn ? Math.min(1, 0.65 + mult * 0.35) : 0.08);

                // Animate orbiting moths only when lamp is on-screen
                if (l.moths?.length && camView.contains(l.x, l.y))
                {
                    for (const m of l.moths)
                    {
                        m.angle += m.speed * dt;
                        const w = Math.sin(this.flickerTimer * 4.5 + m.angle * 2) * m.wobble;
                        m.sprite.setPosition(
                            l.x + Math.cos(m.angle) * (m.radiusX + w),
                            l.y + Math.sin(m.angle * 1.15) * (m.radiusY + w * 0.6)
                        );
                        m.sprite.setRotation(m.angle + Math.PI / 2);
                        m.sprite.setAlpha(flickerOn ? 0.68 : 0.16);
                    }
                }

                const dist = Phaser.Math.Distance.Between(this.player.x, this.player.y, l.x, l.y);
                if (!nearestLamp || dist < nearestLamp.distance)
                {
                    nearestLamp = {
                        distance: dist,
                        radius: l.radius,
                        isFlicker: l.state === 'flicker',
                        isActive: l.active,
                        isAtm: l.id === 'atm_light',
                        flickerOn
                    };
                }
            }
        }

        // 4. Flashlight & phone glow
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

        // 5. Dynamic actors & encounters
        this.updateCrowd(dt);
        this.checkZonesAndEncounters();
        this.updateAutoEncounter(dt);
        this.updateCrossVehicle(dt);
        const nearestShadowDist = this.updateShadows(dt);

        // 6. Stress system
        const inSafeLight = this.isPlayerInSafeLight();
        const nearCrowd = this.isPlayerNearCrowd();
        let stressDelta = 0;

        if (inSafeLight)
        {
            stressDelta -= TUNING.stressRecoverLamp;
        }
        else if (nearCrowd)
        {
            stressDelta -= TUNING.stressRecoverCrowd;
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

        // 7. Camera stress feedback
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
        const zoneLabel = this.getZoneLabel(inSafeLight, nearCrowd);
        this.audio?.update(dt, {
            isMoving,
            isHurrying: hurrying && isMoving,
            stress: this.stress,
            inSafeLight,
            nearCrowd,
            zoneLabel,
            blackoutActive: this.blackoutActive,
            nearestShadowDist,
            nearestLamp,
            paused: this.uiPaused
        });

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
                elapsedSec: this.elapsedSec + this.timePenaltySec,
                timeRemaining,
                distanceMeters: Math.max(0, Math.round(distPx / 18)),
                gateAngle,
                zoneLabel,
                route: this.primaryRoute,
                encountersCount: this.encountersLog.length,
                muted: this.audio?.muted ?? false,
                playerX: this.player.x,
                playerY: this.player.y,
                aimAngle: this.aimAngle,
                blackout: this.blackoutActive,
                assisted: this.assisted
            });
        }
    }

    updateCrowd (dt)
    {
        for (const c of this.crowdActors)
        {
            c.sprite.x += c.dir * c.speed * dt;
            if (c.sprite.x >= c.maxX)
            {
                c.dir = -1;
                c.sprite.setRotation(Math.PI);
            }
            else if (c.sprite.x <= c.minX)
            {
                c.dir = 1;
                c.sprite.setRotation(0);
            }
        }
    }

    getZoneLabel (inSafeLight, nearCrowd)
    {
        if (inSafeLight) return 'LIT SAFE ZONE';
        if (nearCrowd) return 'POPULATED BAZAAR';
        if (this.blackoutActive) return 'POWER CUT';
        if (this.player.x < 1640 && this.player.y < 1180 && this.player.x < 560) return 'SHORTCUT GALI';
        if (this.player.x >= 640 && this.player.x <= 1900 && this.player.y >= 800 && this.player.y <= 1100) return 'COMMERCIAL STREET';
        if (this.player.y < 640 && this.player.x > 1920 && this.player.x < 2920) return 'PARK / SERVICE LANE';
        if (this.player.x > 1880 && this.player.x < 2920 && this.player.y > 880 && this.player.y < 1020) return 'CROSS-STREET';
        return 'DIM STREET';
    }

    checkZonesAndEncounters ()
    {
        const { x, y } = this.player;

        // 1. Three-Way Route Choice Dialogue
        if (!this.notesShown.has('fork') && this.inZone(x, y, TRIGGER_ZONES.forkNote))
        {
            this.notesShown.add('fork');
            this.events.emit('dialogue', {
                speaker: 'ROUTE CHOICE',
                text: THOUGHTS.fork,
                choices: [
                    {
                        label: 'Take Main Road (South-East)',
                        hint: 'LIT · LONGEST',
                        onSelect: () =>
                        {
                            this.recordDecision('Junction Choice', 'Planned Main Road', 'Steady & well lit');
                            this.stress = Math.max(0, this.stress - 4);
                            this.showThought('Head right and south toward the lit avenue lights.', 3400);
                        }
                    },
                    {
                        label: 'Walk Commercial Street (Center)',
                        hint: 'PEOPLE · TRAFFIC',
                        onSelect: () =>
                        {
                            this.recordDecision('Junction Choice', 'Planned Commercial Street', 'Crowd & shops');
                            this.showThought('Cut up right past the chai stall into Market Bazaar.', 3400);
                        }
                    },
                    {
                        label: 'Risk Shortcut Gali (North)',
                        hint: 'DARK · SHORTEST',
                        onSelect: () =>
                        {
                            this.recordDecision('Junction Choice', 'Planned Shortcut Gali', 'Saves time · high tension');
                            this.stress = Math.min(100, this.stress + 5);
                            this.showThought('Straight north into the narrow lane. Keep your torch steady.', 3400);
                        }
                    }
                ]
            });
            this.saveCurrentCheckpoint();
        }

        // ATM Safe Zone Note
        if (!this.notesShown.has('atm') && this.inZone(x, y, TRIGGER_ZONES.atmNote))
        {
            this.notesShown.add('atm');
            this.showThought(THOUGHTS.atmSafe, 3600);
        }

        // Track actual routes explored
        if (this.inZone(x, y, TRIGGER_ZONES.routeMain))
        {
            if (this.primaryRoute === 'Uncommitted') this.primaryRoute = 'Main Road (Lit Avenue)';
            this.recordRoute('Main Road');
        }
        if (this.inZone(x, y, TRIGGER_ZONES.routeCommercial))
        {
            if (this.primaryRoute === 'Uncommitted') this.primaryRoute = 'Commercial Street';
            this.recordRoute('Commercial Street');
        }
        if (this.inZone(x, y, TRIGGER_ZONES.routeGali))
        {
            if (this.primaryRoute === 'Uncommitted') this.primaryRoute = 'Shortcut Gali';
            this.recordRoute('Shortcut Gali');
        }
        if (this.inZone(x, y, TRIGGER_ZONES.routeCross))
        {
            this.recordRoute('Cross-Street');
        }
        if (this.inZone(x, y, TRIGGER_ZONES.routePark))
        {
            if (this.secondaryRoute === 'Standard') this.secondaryRoute = 'Park Edge';
            this.recordRoute('Park Edge');
            if (!this.notesShown.has('park'))
            {
                this.notesShown.add('park');
                this.showThought(THOUGHTS.parkChoice, 3400);
            }
        }
        if (this.inZone(x, y, TRIGGER_ZONES.routeService))
        {
            if (this.secondaryRoute === 'Standard') this.secondaryRoute = 'Service Lane';
            this.recordRoute('Service Lane');
            if (!this.notesShown.has('service'))
            {
                this.notesShown.add('service');
                this.showThought(THOUGHTS.parkChoice, 3400);
            }
        }

        // ---- ENCOUNTER: Chai Tapri / Streetlight Malfunction ----
        if (!this.encountersTriggered.has('chai') && this.inZone(x, y, TRIGGER_ZONES.encounterChai))
        {
            this.encountersTriggered.add('chai');
            this.recordEncounter('Streetlight Malfunction');
            this.triggerLampMalfunctionEncounter();
        }

        // ---- ENCOUNTER: Approaching Vehicle (Main Road) ----
        if (
            this.runPlan.mainHasVehicle &&
            !this.encountersTriggered.has('auto_main') &&
            this.inZone(x, y, TRIGGER_ZONES.encounterAutoMain)
        )
        {
            this.encountersTriggered.add('auto_main');
            this.recordEncounter(this.runPlan.vehicleType === 'scooter' ? 'Delivery Scooter' : 'Approaching Auto');
            this.triggerMainVehicleEncounter();
        }

        // ---- ENCOUNTER: Cross-Street Traffic ----
        if (
            this.runPlan.crossHasVehicle &&
            !this.encountersTriggered.has('traffic_cross') &&
            this.inZone(x, y, TRIGGER_ZONES.encounterTrafficCross)
        )
        {
            this.encountersTriggered.add('traffic_cross');
            this.recordEncounter('Intersection Traffic');
            this.triggerCrossTrafficEncounter();
        }

        // ---- ENCOUNTER: Crowded Bazaar Street ----
        if (!this.encountersTriggered.has('crowd') && this.inZone(x, y, TRIGGER_ZONES.encounterCrowd))
        {
            this.encountersTriggered.add('crowd');
            this.recordEncounter('Crowded Bazaar');
            this.triggerCrowdEncounter();
        }

        // ---- ENCOUNTER: Open or Closed Shop (Commercial or Main) ----
        if (
            !this.encountersTriggered.has('shop') &&
            (this.inZone(x, y, TRIGGER_ZONES.encounterShopComm) || this.inZone(x, y, TRIGGER_ZONES.encounterShopMain))
        )
        {
            this.encountersTriggered.add('shop');
            this.recordEncounter(this.runPlan.shopOpen ? 'Open Shop' : 'Closed Shop');
            this.triggerShopEncounter();
        }

        // ---- ENCOUNTER: Seek Assistance NPC (randomized safe spot) ----
        if (
            this.helperActor &&
            !this.encountersTriggered.has('assist') &&
            Phaser.Math.Distance.Between(x, y, this.helperActor.spot.x, this.helperActor.spot.y) < 115
        )
        {
            this.encountersTriggered.add('assist');
            this.recordEncounter(`Assistance (${this.helperActor.spot.role})`);
            this.triggerAssistEncounter();
        }

        // ---- ENCOUNTER: Shortcut Gali Shutter & Shadow ----
        if (!this.encountersTriggered.has('gali') && this.inZone(x, y, TRIGGER_ZONES.encounterGali))
        {
            this.encountersTriggered.add('gali');
            this.recordEncounter('Gali Shutter & Shadow');
            this.triggerGaliEncounter();
        }

        // ---- ENCOUNTER: Final Block Blackout / Brownout ----
        if (!this.encountersTriggered.has('blackout') && this.inZone(x, y, TRIGGER_ZONES.encounterBlackout))
        {
            this.encountersTriggered.add('blackout');
            this.recordEncounter(this.runPlan.blackoutVariant === 'brownout' ? 'Voltage Brownout' : 'Final Block Blackout');
            this.triggerBlackoutEncounter();
        }
    }

    triggerLampMalfunctionEncounter ()
    {
        this.showThought(THOUGHTS.chaiEncounter, 3200);
        this.audio?.playSting(0.8);
        this.safeShake(260, 0.007);
        this.stress = Math.min(100, this.stress + 12);

        const targetLamp = this.lamps.find((l) => l.encounterTarget === 'chai');
        if (targetLamp)
        {
            targetLamp.state = 'flicker';
            this.time.delayedCall(750, () =>
            {
                if (this.gameEnded) return;
                this.setLampExtinguished(targetLamp, true);
                this.audio?.playLampPop();
            });
        }

        this.time.delayedCall(900, () =>
        {
            if (this.gameEnded) return;
            this.events.emit('dialogue', {
                speaker: 'STREETLIGHT OUT',
                text: 'The corner lamp just snapped dark. Footsteps echo behind you near the metro road.',
                choices: [
                    {
                        label: 'Switch torch off & pause in shadow',
                        hint: '-10s LOCK · +BATTERY · -STRESS',
                        onSelect: () =>
                        {
                            this.flashlightOn = false;
                            this.conservedTorch = true;
                            this.applyTimeCost(10);
                            this.battery = Math.min(100, this.battery + 8);
                            this.stress = Math.max(0, this.stress - 8);
                            this.recordDecision('Lamp Failure', 'Paused & saved battery', '+10s, +8% bat, -8% stress');
                            this.showThought('You wait until the echo fades. Phone battery spared.', 3000);
                        }
                    },
                    {
                        label: 'Keep torch bright & move ahead',
                        hint: '-8% BATTERY · FASTER',
                        onSelect: () =>
                        {
                            this.flashlightOn = true;
                            this.battery = Math.max(0, this.battery - 8);
                            this.stress = Math.min(100, this.stress + 6);
                            this.recordDecision('Lamp Failure', 'Pushed ahead with torch', '-8% bat, +6% stress');
                            this.spawnShadow(280, 1520, 72, 9);
                            this.showThought(THOUGHTS.footsteps, 3200);
                        }
                    }
                ]
            });
        });
    }

    triggerMainVehicleEncounter ()
    {
        const isScooter = this.runPlan.vehicleType === 'scooter';
        this.showThought(isScooter ? THOUGHTS.scooterEncounter : THOUGHTS.autoEncounter, 3200);
        this.audio?.playSting(0.65);
        this.audio?.playMotorcyclePass({ close: true, panFrom: 0.85, panTo: -0.85, durationSec: 10.5 });

        this.autoState.active = true;
        this.autoState.phase = 'approach';
        this.autoState.timer = 0;
        const auto = this.autoState.sprite;
        auto.setPosition(2240, 1650).setAngle(180).setVisible(true);
        if (this.autoState.light) this.autoState.light.setVisible(true);

        this.events.emit('dialogue', {
            speaker: isScooter ? 'DELIVERY SCOOTER' : 'INTERSECTION AUTO',
            text: isScooter
                ? 'A bright headlamp sweeps toward the crossing from the east lane.'
                : 'An auto-rickshaw slows along the kerb, headlights cutting across the road.',
            choices: [
                {
                    label: 'Step onto footpath & let it pass',
                    hint: '-12s LOCK · -STRESS',
                    onSelect: () =>
                    {
                        this.applyTimeCost(12);
                        this.stress = Math.max(0, this.stress - 10);
                        this.recordDecision('Approaching Vehicle', 'Waited on footpath', '+12s, -10% stress');
                        this.showThought('It rolls right past without stopping. Smart to wait.', 3000);
                    }
                },
                {
                    label: 'Cross briskly ahead of the beam',
                    hint: 'FAST · +12% STRESS',
                    onSelect: () =>
                    {
                        this.stress = Math.min(100, this.stress + 12);
                        this.recordDecision('Approaching Vehicle', 'Crossed briskly', '+12% stress');
                        this.safeShake(160, 0.004);
                        this.showThought('Heart leaps as the horn blares—but you’re clear.', 3000);
                    }
                }
            ]
        });
    }

    updateAutoEncounter (dt)
    {
        if (!this.autoState.active) return;
        const auto = this.autoState.sprite;
        this.autoState.timer += dt;

        if (this.autoState.phase === 'approach')
        {
            auto.x -= 145 * dt;
            if (auto.x <= this.player.x + 170 || auto.x <= 1220)
            {
                this.autoState.phase = 'stall';
                this.autoState.timer = 0;
            }
        }
        else if (this.autoState.phase === 'stall')
        {
            auto.x -= 18 * dt;
            const d = Phaser.Math.Distance.Between(this.player.x, this.player.y, auto.x, auto.y);
            if (d < 200)
            {
                this.stress = Math.min(100, this.stress + 5 * dt);
            }
            if (this.autoState.timer >= 2.8)
            {
                this.autoState.phase = 'leave';
            }
        }
        else if (this.autoState.phase === 'leave')
        {
            auto.x -= 225 * dt;
            if (auto.x < 680)
            {
                this.autoState.active = false;
                auto.setVisible(false);
                if (this.autoState.light) this.autoState.light.setVisible(false);
            }
        }

        if (this.autoState.light)
        {
            this.autoState.light.setPosition(auto.x - 40, auto.y);
            this.autoState.light.setConeRotation(Math.PI);
        }
    }

    triggerCrossTrafficEncounter ()
    {
        this.showThought('Headlights cutting through the cross-street lane. Keep to the edge.', 3400);
        this.audio?.playMotorcyclePass({ close: true, panFrom: 0.9, panTo: -0.9, durationSec: 9.0 });
        this.crossVehicle.active = true;
        this.crossVehicle.sprite.setPosition(2860, 945).setAngle(180).setVisible(true);
        if (this.crossVehicle.light) this.crossVehicle.light.setVisible(true);
    }

    updateCrossVehicle (dt)
    {
        if (!this.crossVehicle.active) return;
        const spr = this.crossVehicle.sprite;
        spr.x -= 165 * dt;
        if (this.crossVehicle.light)
        {
            this.crossVehicle.light.setPosition(spr.x - 32, spr.y);
            this.crossVehicle.light.setConeRotation(Math.PI);
        }
        if (spr.x < 1920)
        {
            this.crossVehicle.active = false;
            spr.setVisible(false);
            if (this.crossVehicle.light) this.crossVehicle.light.setVisible(false);
        }
    }

    triggerCrowdEncounter ()
    {
        this.showThought(THOUGHTS.crowdSafe, 3200);
        this.events.emit('dialogue', {
            speaker: 'CROWDED BAZAAR',
            text: 'Shoppers and late office-goers are still walking this stretch of Market Bazaar.',
            choices: [
                {
                    label: 'Walk steadily with the crowd',
                    hint: '-10s LOCK · -16% STRESS',
                    onSelect: () =>
                    {
                        this.applyTimeCost(10);
                        this.stress = Math.max(0, this.stress - 16);
                        this.crowdSteadied = true;
                        this.recordDecision('Crowded Bazaar', 'Walked with crowd', '+10s, -16% stress');
                        this.showThought('Easy breathing. Familiar voices drown out the quiet.', 3000);
                    }
                },
                {
                    label: 'Weave fast along the kerb',
                    hint: 'FAST · +7% STRESS',
                    onSelect: () =>
                    {
                        this.stress = Math.min(100, this.stress + 7);
                        this.recordDecision('Crowded Bazaar', 'Weaved fast along kerb', '+7% stress');
                        this.showThought('You save precious seconds slipping past the stalls.', 2800);
                    }
                }
            ]
        });
    }

    triggerShopEncounter ()
    {
        this.shopVisited = true;
        if (this.runPlan.shopOpen)
        {
            this.showThought(THOUGHTS.shopOpen, 3200);
            this.events.emit('dialogue', {
                speaker: 'OPEN SHOP',
                text: 'A bright tube light glows behind a half-open shutter. The owner offers a socket near the counter.',
                choices: [
                    {
                        label: 'Stop briefly to charge phone',
                        hint: '-16s LOCK · +25% BAT · -14% STRESS',
                        onSelect: () =>
                        {
                            this.applyTimeCost(16);
                            this.battery = Math.min(100, this.battery + 25);
                            this.stress = Math.max(0, this.stress - 14);
                            this.audio?.playPickup();
                            this.recordDecision('Open Shop', 'Charged phone briefly', '+16s, +25% bat, -14% stress');
                            this.showThought('Charge jumped back up. Feeling much steadier.', 3000);
                        }
                    },
                    {
                        label: 'Wave thanks & keep moving',
                        hint: '+6% BAT · -5% STRESS',
                        onSelect: () =>
                        {
                            this.battery = Math.min(100, this.battery + 6);
                            this.stress = Math.max(0, this.stress - 5);
                            this.recordDecision('Open Shop', 'Kept walking', '+6% bat, -5% stress');
                            this.showThought('The warm glow still gives a quiet burst of comfort.', 2800);
                        }
                    }
                ]
            });
        }
        else
        {
            this.showThought(THOUGHTS.shopClosed, 3200);
            this.events.emit('dialogue', {
                speaker: 'CLOSED SHOP',
                text: 'Shutters are padlocked down for the night. A small ledge sits beside the dark doorway.',
                choices: [
                    {
                        label: 'Check ledge under the awning',
                        hint: '-8s LOCK · +14% BAT',
                        onSelect: () =>
                        {
                            this.applyTimeCost(8);
                            this.battery = Math.min(100, this.battery + 14);
                            this.audio?.playPickup();
                            this.recordDecision('Closed Shop', 'Found spare charge on ledge', '+8s, +14% bat');
                            this.showThought('Someone left a working USB power pack tucked here.', 3000);
                        }
                    },
                    {
                        label: 'Stay under the road lights & go',
                        hint: 'FAST · NO DELAY',
                        onSelect: () =>
                        {
                            this.recordDecision('Closed Shop', 'Passed straight by', 'Saved time');
                            this.showThought('No time to linger by locked doors.', 2600);
                        }
                    }
                ]
            });
        }
    }

    triggerAssistEncounter ()
    {
        const role = this.helperActor.spot.role;
        this.showThought(THOUGHTS.assistSafe, 3000);
        this.events.emit('dialogue', {
            speaker: role.toUpperCase(),
            text: this.helperActor.spot.greeting,
            choices: [
                {
                    label: 'Ask them to call ahead / watch the block',
                    hint: '-14s LOCK · -20% STRESS · SAFER',
                    onSelect: () =>
                    {
                        this.assisted = true;
                        this.applyTimeCost(14);
                        this.stress = Math.max(0, this.stress - 20);
                        this.audio?.playSafeChime();
                        this.recordDecision(`Met ${role}`, 'Accepted assistance', '+14s, -20% stress, softened blackout');
                        this.showThought(`${role} radios ahead toward your apartment gate. Relief washes over you.`, 3600);
                    }
                },
                {
                    label: 'Politely check directions & hurry on',
                    hint: '-4s LOCK · -6% STRESS',
                    onSelect: () =>
                    {
                        this.applyTimeCost(4);
                        this.stress = Math.max(0, this.stress - 6);
                        this.recordDecision(`Met ${role}`, 'Quick check & hurried on', '+4s, -6% stress');
                        this.showThought('Knowing someone is nearby takes the edge off.', 3000);
                    }
                }
            ]
        });
    }

    triggerGaliEncounter ()
    {
        this.showThought(THOUGHTS.galiEncounter, 3800);
        this.audio?.playLampPop();
        this.audio?.playSting(1.0);
        this.audio?.playDogsBark({ gainMult: 0.48, pan: -0.55, close: true });
        this.safeShake(380, 0.01);
        this.stress = Math.min(100, this.stress + 18);

        if (this.runPlan.galiShutterActive && this.galiBarrier)
        {
            this.galiBarrier.setVisible(true);
            this.galiBarrier.body.enable = true;
            this.time.delayedCall(2200, () =>
            {
                if (this.galiBarrier && !this.gameEnded)
                {
                    this.galiBarrier.setVisible(false);
                    this.galiBarrier.body.enable = false;
                }
            });
        }

        const speed = this.assisted ? 74 : 92;
        this.spawnShadow(285, 815, speed, 13);
    }

    triggerBlackoutEncounter ()
    {
        const variant = this.assisted ? 'brownout' : this.runPlan.blackoutVariant;
        this.blackoutActive = variant !== 'brownout';

        this.showThought(variant === 'brownout' ? THOUGHTS.finalBrownout : THOUGHTS.finalBlackout, 4200);
        this.audio?.playLampPop();
        this.audio?.playSting(variant === 'brownout' ? 0.75 : 1.1);
        this.audio?.playPhoneBuzz(0.85, 1.0);
        if (variant !== 'brownout')
        {
            this.audio?.playDogsBark({ gainMult: 0.40, pan: 0.65, close: false });
        }
        this.safeShake(variant === 'brownout' ? 240 : 440, variant === 'brownout' ? 0.006 : 0.011);
        this.stress = Math.min(100, this.stress + (variant === 'brownout' ? 10 : 18));

        if (this.isWebGL)
        {
            this.lights.setAmbientColor(variant === 'brownout' ? 0x3b4459 : COLORS.ambientBlackout);
        }

        for (const l of this.lamps)
        {
            if (l.encounterTarget === 'blackout')
            {
                if (variant === 'brownout')
                {
                    l.state = 'flicker';
                }
                else
                {
                    this.setLampExtinguished(l, true);
                }
            }
        }

        // Shadow spawns on full blackout / shadow pursuit (much gentler if assisted)
        if (variant !== 'brownout')
        {
            const speed = variant === 'shadow_pursuit' ? 98 : 84;
            this.spawnShadow(2980, 720, speed, 22);
        }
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
                this.stress = Math.min(100, this.stress + 20 * dt);
                this.cameras.main.shake(120, 0.007);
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
