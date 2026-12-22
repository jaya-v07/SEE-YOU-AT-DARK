import Phaser from 'phaser';
import { WORLD_WIDTH, WORLD_HEIGHT } from '../../config/constants.js';
import { ROADS, BUILDINGS, STREETLAMPS, GOAL_ZONE } from '../../systems/MapData.js';
import { UI_COLORS, UI_FONTS, UI_DEPTH } from '../theme.js';
import { createPanelFrame } from './PanelFrame.js';

const TABS = [ 'MAP', 'MESSAGES', 'SOS' ];

const CONTACTS = [
    { name: '112  EMERGENCY', detail: 'National Response', status: 'DIRECT LINE', stressRelief: 6 },
    { name: '1091  HELPLINE', detail: 'Women Safety Cell', status: '24×7 ACTIVE', stressRelief: 6 },
    { name: 'MAA', detail: 'Last call 10:58 PM', status: 'HOME', stressRelief: 10 },
    { name: 'GATE GUARD', detail: 'Sharma ji · B-Block', status: 'INTERCOM', stressRelief: 4 }
];

/**
 * Diegetic smartphone overlay toggled with TAB.
 * Anchored on the right edge so the street remains partially visible.
 * Includes live MapData navigation map, contextual SMS messages,
 * Emergency contacts (SOS), signal bars, and battery indicator.
 */
export class SmartphoneOverlay
{
    constructor (scene, options = {})
    {
        this.scene = scene;
        this.onToggle = options.onToggle ?? (() => {});
        this.onEmergencyPing = options.onEmergencyPing ?? (() => {});

        this.isOpen = false;
        this.activeTab = 0; // 0: MAP, 1: MESSAGES, 2: SOS
        this.selectedContact = 0;
        this.lastContactMsg = '';
        this.container = null;
        this.bodyContainer = null;
        this.playerMarker = null;
        this.clockLabel = null;
        this.batteryLabel = null;
        this.batteryBars = [];
        this.signalBars = [];
        this.tabButtons = [];

        this.state = {
            playerX: 260,
            playerY: 1560,
            aimAngle: -Math.PI / 2,
            battery: 100,
            elapsedSec: 0,
            zoneLabel: 'LIT SAFE ZONE',
            encountersCount: 0,
            blackout: false,
            distanceMeters: 120
        };

        this.pingCooldown = 0;
        this.onKeyDown = null;
    }

    updateState (data)
    {
        if (!data) return;
        this.state = { ...this.state, ...data };
        if (this.isOpen)
        {
            this.refreshHeader();
            if (this.activeTab === 0)
            {
                this.refreshMapMarker();
            }
        }
    }

    toggle ()
    {
        if (this.isOpen) this.close();
        else this.open();
    }

    open ()
    {
        if (this.isOpen) return;
        this.isOpen = true;

        const { width, height } = this.scene.scale;
        this.phoneW = Math.min(286, Math.round(width * 0.30));
        this.phoneH = Math.min(476, height - 92);
        this.phoneX = width - this.phoneW - 22;
        this.phoneY = Math.round((height - this.phoneH) / 2);

        this.container = this.scene.add.container(0, 0).setDepth(UI_DEPTH.phone);

        // Very light scrim so the world behind remains legible
        const scrim = this.scene.add.rectangle(0, 0, width, height, UI_COLORS.overlayScrim, 0.34)
            .setOrigin(0, 0)
            .setInteractive();
        scrim.on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, (pointer) =>
        {
            const inside = pointer.x >= this.phoneX && pointer.x <= this.phoneX + this.phoneW &&
                pointer.y >= this.phoneY && pointer.y <= this.phoneY + this.phoneH;
            if (!inside) this.close();
        });
        this.container.add(scrim);

        // Matte charcoal handset frame (sharp corners)
        const frame = createPanelFrame(this.scene, this.phoneX, this.phoneY, this.phoneW, this.phoneH, {
            fillColor: 0x090a0d,
            fillAlpha: 0.96,
            borderColor: UI_COLORS.borderFocus,
            tickColor: UI_COLORS.offWhite,
            tickLength: 10
        });
        this.container.add(frame);

        // Inner screen recessed border
        const screenX = this.phoneX + 10;
        const screenY = this.phoneY + 14;
        const screenW = this.phoneW - 20;
        const screenH = this.phoneH - 28;
        this.screenRect = { x: screenX, y: screenY, w: screenW, h: screenH };

        const screenBg = this.scene.add.rectangle(screenX, screenY, screenW, screenH, 0x0c0e13, 1)
            .setOrigin(0, 0)
            .setStrokeStyle(1, UI_COLORS.divider, 1);
        this.container.add(screenBg);

        // Top status bar: clock | signal | battery
        this.clockLabel = this.scene.add.text(screenX + 10, screenY + 9, '11:42', {
            fontFamily: UI_FONTS.mono,
            fontSize: '10px',
            color: UI_COLORS.css.textPrimary
        });
        this.container.add(this.clockLabel);

        // Signal bars (4 vertical bars)
        this.signalBars = [];
        for (let i = 0; i < 4; i++)
        {
            const barH = 4 + i * 2;
            const bx = screenX + screenW - 76 + i * 4;
            const by = screenY + 19 - barH;
            const bar = this.scene.add.rectangle(bx, by, 2.5, barH, UI_COLORS.offWhite, 0.85)
                .setOrigin(0, 0);
            this.signalBars.push(bar);
            this.container.add(bar);
        }

        // Battery % + 4 micro-segments
        this.batteryLabel = this.scene.add.text(screenX + screenW - 36, screenY + 9, '100%', {
            fontFamily: UI_FONTS.mono,
            fontSize: '9px',
            color: UI_COLORS.css.textSecondary
        }).setOrigin(1, 0);
        this.container.add(this.batteryLabel);

        this.batteryBars = [];
        const batOutline = this.scene.add.graphics();
        batOutline.lineStyle(1, UI_COLORS.borderFocus, 0.9);
        batOutline.strokeRect(screenX + screenW - 32, screenY + 10, 22, 9);
        batOutline.fillStyle(UI_COLORS.borderFocus, 0.9);
        batOutline.fillRect(screenX + screenW - 10, screenY + 12.5, 2, 4);
        this.container.add(batOutline);

        for (let i = 0; i < 4; i++)
        {
            const seg = this.scene.add.rectangle(
                screenX + screenW - 30 + i * 4.6,
                screenY + 12,
                3.6,
                5,
                UI_COLORS.offWhite,
                1
            ).setOrigin(0, 0);
            this.batteryBars.push(seg);
            this.container.add(seg);
        }

        // Header divider
        const topLine = this.scene.add.graphics();
        topLine.lineStyle(1, UI_COLORS.divider, 1);
        topLine.lineBetween(screenX, screenY + 28, screenX + screenW, screenY + 28);
        this.container.add(topLine);

        // Tab strip (MAP | MESSAGES | SOS)
        this.tabButtons = [];
        const tabW = screenW / TABS.length;
        TABS.forEach((label, idx) =>
        {
            const tx = screenX + idx * tabW;
            const ty = screenY + 29;
            const bg = this.scene.add.rectangle(tx, ty, tabW, 28, UI_COLORS.rowHover, 0).setOrigin(0, 0);
            const underline = this.scene.add.rectangle(tx + 8, ty + 27, tabW - 16, 1.5, UI_COLORS.amberBright, 0).setOrigin(0, 0);
            const txt = this.scene.add.text(tx + tabW / 2, ty + 14, label, {
                fontFamily: UI_FONTS.mono,
                fontSize: '9px',
                color: UI_COLORS.css.textMuted,
                letterSpacing: 1.2
            }).setOrigin(0.5);

            const hit = this.scene.add.zone(tx, ty, tabW, 28)
                .setOrigin(0, 0)
                .setInteractive({ useHandCursor: true });
            hit.on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, () =>
            {
                this.activeTab = idx;
                this.renderTab();
            });

            this.container.add([ bg, underline, txt, hit ]);
            this.tabButtons.push({ bg, underline, txt });
        });

        const tabLine = this.scene.add.graphics();
        tabLine.lineStyle(1, UI_COLORS.divider, 1);
        tabLine.lineBetween(screenX, screenY + 57, screenX + screenW, screenY + 57);
        this.container.add(tabLine);

        // Body container for active tab content
        this.bodyContainer = this.scene.add.container(0, 0);
        this.container.add(this.bodyContainer);

        // Bottom hint bar inside phone
        const botLine = this.scene.add.graphics();
        botLine.lineStyle(1, UI_COLORS.divider, 1);
        botLine.lineBetween(screenX, screenY + screenH - 24, screenX + screenW, screenY + screenH - 24);
        this.container.add(botLine);

        this.container.add(this.scene.add.text(
            screenX + screenW / 2,
            screenY + screenH - 12,
            '←→ / 1-3 TABS  ·  TAB CLOSE',
            {
                fontFamily: UI_FONTS.mono,
                fontSize: '8px',
                color: UI_COLORS.css.textMuted,
                letterSpacing: 0.8
            }
        ).setOrigin(0.5));

        this.refreshHeader();
        this.renderTab();
        this.attachKeyboard();
        this.onToggle(true);
    }

    refreshHeader ()
    {
        if (!this.isOpen) return;

        const extraMins = Math.floor((this.state.elapsedSec || 0) / 25);
        const totalMins = 42 + extraMins;
        const hour = totalMins >= 60 ? 12 : 11;
        const min = totalMins % 60;
        this.clockLabel?.setText(`${hour}:${String(min).padStart(2, '0')}`);

        const b = Phaser.Math.Clamp(this.state.battery ?? 100, 0, 100);
        this.batteryLabel?.setText(`${Math.round(b)}%`);
        const filledCount = Math.ceil((b / 100) * 4);
        const batColor = b <= 20 ? UI_COLORS.dangerBright : b <= 40 ? UI_COLORS.amberBright : UI_COLORS.offWhite;
        this.batteryBars.forEach((seg, idx) =>
        {
            seg.setFillStyle(batColor, idx < filledCount && b > 0 ? 0.95 : 0.14);
        });

        // Weak signal in gali / blackout
        const weak = this.state.blackout || this.state.zoneLabel === 'POWER CUT';
        const dim = this.state.zoneLabel === 'SHORTCUT GALI';
        const barsActive = weak ? 1 : dim ? 2 : 4;
        this.signalBars.forEach((bar, idx) =>
        {
            bar.setFillStyle(weak ? UI_COLORS.dangerBright : UI_COLORS.offWhite, idx < barsActive ? 0.85 : 0.18);
        });
    }

    renderTab ()
    {
        if (!this.isOpen || !this.bodyContainer) return;
        this.bodyContainer.removeAll(true);
        this.playerMarker = null;

        this.tabButtons.forEach((tb, idx) =>
        {
            const active = idx === this.activeTab;
            tb.bg.setFillStyle(UI_COLORS.rowHover, active ? 0.65 : 0);
            tb.underline.setAlpha(active ? 1 : 0);
            tb.txt.setColor(active ? UI_COLORS.css.textPrimary : UI_COLORS.css.textMuted);
        });

        if (this.activeTab === 0) this.renderMapTab();
        else if (this.activeTab === 1) this.renderMessagesTab();
        else this.renderSosTab();
    }

    renderMapTab ()
    {
        const { x, y, w, h } = this.screenRect;
        const bodyTop = y + 66;
        const mapW = w - 20;
        const mapH = Math.min(240, h - 160);
        const mapX = x + 10;
        const mapY = bodyTop + 14;

        this.mapBox = { x: mapX, y: mapY, w: mapW, h: mapH };

        this.bodyContainer.add(this.scene.add.text(mapX, bodyTop, 'SECTOR 14 · NIGHT ROUTE', {
            fontFamily: UI_FONTS.mono,
            fontSize: '8.5px',
            color: UI_COLORS.css.textMuted,
            letterSpacing: 1
        }));

        const gfx = this.scene.add.graphics();
        // Map base
        gfx.fillStyle(0x090b0f, 1);
        gfx.fillRect(mapX, mapY, mapW, mapH);
        gfx.lineStyle(1, UI_COLORS.borderIdle, 0.9);
        gfx.strokeRect(mapX, mapY, mapW, mapH);

        const sx = mapW / WORLD_WIDTH;
        const sy = mapH / WORLD_HEIGHT;

        // Draw roads & alleys
        for (const r of ROADS)
        {
            const color = r.kind === 'asphalt' ? 0x242833
                : r.kind === 'market' ? 0x333749
                    : r.kind === 'gali' ? 0x171920
                        : r.kind === 'grass' ? 0x16211c
                            : 0x20242e;
            gfx.fillStyle(color, 1);
            gfx.fillRect(mapX + r.x * sx, mapY + r.y * sy, Math.max(1, r.w * sx), Math.max(1, r.h * sy));
        }

        // Draw buildings subtly
        for (const b of BUILDINGS)
        {
            gfx.fillStyle(0x101218, 0.9);
            gfx.fillRect(mapX + b.x * sx, mapY + b.y * sy, Math.max(1, b.w * sx), Math.max(1, b.h * sy));
        }

        // Draw working safe streetlights as subtle amber dots
        for (const l of STREETLAMPS)
        {
            if (l.safe)
            {
                gfx.fillStyle(UI_COLORS.amber, 0.55);
                gfx.fillCircle(mapX + l.x * sx, mapY + l.y * sy, 1.8);
            }
        }

        // Home gate marker
        const gx = mapX + GOAL_ZONE.x * sx;
        const gy = mapY + GOAL_ZONE.y * sy;
        gfx.lineStyle(1.5, UI_COLORS.safeBright, 0.95);
        gfx.strokeRect(gx - 5, gy - 5, 10, 10);
        gfx.fillStyle(UI_COLORS.safeBright, 0.85);
        gfx.fillCircle(gx, gy, 2.2);

        this.bodyContainer.add(gfx);

        // Player directional marker
        this.playerMarker = this.scene.add.graphics();
        this.bodyContainer.add(this.playerMarker);
        this.refreshMapMarker();

        // Compact legend & live telemetry below map
        const infoY = mapY + mapH + 14;
        this.bodyContainer.add(this.scene.add.text(mapX, infoY, `DIST TO GATE`, {
            fontFamily: UI_FONTS.mono,
            fontSize: '8.5px',
            color: UI_COLORS.css.textMuted,
            letterSpacing: 1
        }));
        this.bodyContainer.add(this.scene.add.text(mapX + mapW, infoY, `${this.state.distanceMeters ?? 0} m`, {
            fontFamily: UI_FONTS.mono,
            fontSize: '11px',
            color: UI_COLORS.css.textSafe
        }).setOrigin(1, 0));

        this.bodyContainer.add(this.scene.add.text(mapX, infoY + 22, 'ZONE', {
            fontFamily: UI_FONTS.mono,
            fontSize: '8.5px',
            color: UI_COLORS.css.textMuted,
            letterSpacing: 1
        }));
        this.bodyContainer.add(this.scene.add.text(mapX + mapW, infoY + 22, this.state.zoneLabel || 'DIM STREET', {
            fontFamily: UI_FONTS.mono,
            fontSize: '9px',
            color: this.state.blackout ? UI_COLORS.css.textDanger : UI_COLORS.css.textAmber
        }).setOrigin(1, 0));

        this.bodyContainer.add(this.scene.add.text(mapX, infoY + 46, '■ GATE   ● LIT ZONE   ▲ YOU', {
            fontFamily: UI_FONTS.mono,
            fontSize: '8px',
            color: UI_COLORS.css.textMuted,
            letterSpacing: 0.6
        }));
    }

    refreshMapMarker ()
    {
        if (!this.playerMarker || !this.mapBox) return;
        const { x, y, w, h } = this.mapBox;
        const px = x + (this.state.playerX / WORLD_WIDTH) * w;
        const py = y + (this.state.playerY / WORLD_HEIGHT) * h;

        this.playerMarker.clear();
        this.playerMarker.setPosition(px, py);
        this.playerMarker.setRotation(this.state.aimAngle ?? -Math.PI / 2);
        this.playerMarker.fillStyle(UI_COLORS.offWhite, 1);
        this.playerMarker.fillTriangle(6, 0, -4, -3.5, -4, 3.5);
    }

    renderMessagesTab ()
    {
        const { x, y, w } = this.screenRect;
        const startX = x + 12;
        const maxW = w - 24;
        let curY = y + 68;

        const messages = [
            { sender: 'MAA', time: '11:38', text: 'Call once you exit the metro. Take the lit road.' },
            { sender: 'ANANYA', time: '11:41', text: 'Gate watchman is awake. Left the porch light on.' }
        ];

        if ((this.state.encountersCount || 0) >= 1)
        {
            messages.push({ sender: 'MAA', time: '11:44', text: 'Are you near the chai stall? Signal broke.' });
        }
        if ((this.state.battery ?? 100) <= 25)
        {
            messages.push({ sender: 'SYSTEM', time: 'NOW', text: 'Battery low. Torch drains faster in dark.', warn: true });
        }
        if (this.state.blackout)
        {
            messages.push({ sender: 'BESCOM', time: 'NOW', text: 'Grid fault reported in Sector 14.', danger: true });
        }

        messages.slice(-5).forEach((m) =>
        {
            const borderColor = m.danger ? UI_COLORS.danger : m.warn ? UI_COLORS.amber : UI_COLORS.borderIdle;
            const bg = this.scene.add.rectangle(startX, curY, maxW, 60, 0x11141a, 0.95)
                .setOrigin(0, 0)
                .setStrokeStyle(1, borderColor, 0.85);
            this.bodyContainer.add(bg);

            const senderColor = m.danger ? UI_COLORS.css.textDanger : m.warn ? UI_COLORS.css.textAmber : UI_COLORS.css.textPrimary;
            this.bodyContainer.add(this.scene.add.text(startX + 9, curY + 7, m.sender, {
                fontFamily: UI_FONTS.mono,
                fontSize: '8.5px',
                color: senderColor,
                letterSpacing: 1
            }));
            this.bodyContainer.add(this.scene.add.text(startX + maxW - 9, curY + 7, m.time, {
                fontFamily: UI_FONTS.mono,
                fontSize: '8px',
                color: UI_COLORS.css.textMuted
            }).setOrigin(1, 0));
            this.bodyContainer.add(this.scene.add.text(startX + 9, curY + 23, m.text, {
                fontFamily: UI_FONTS.ui,
                fontSize: '10.5px',
                color: UI_COLORS.css.textSecondary,
                wordWrap: { width: maxW - 18 },
                lineSpacing: 3
            }));

            curY += 68;
        });
    }

    renderSosTab ()
    {
        const { x, y, w, h } = this.screenRect;
        const startX = x + 12;
        const maxW = w - 24;
        let curY = y + 68;

        this.bodyContainer.add(this.scene.add.text(startX, curY, 'EMERGENCY CONTACTS', {
            fontFamily: UI_FONTS.mono,
            fontSize: '8.5px',
            color: UI_COLORS.css.textDanger,
            letterSpacing: 1.2
        }));
        curY += 18;

        CONTACTS.forEach((c, idx) =>
        {
            const active = idx === this.selectedContact;
            const bg = this.scene.add.rectangle(startX, curY, maxW, 56, active ? 0x1a1517 : 0x111318, 0.96)
                .setOrigin(0, 0)
                .setStrokeStyle(1, active ? UI_COLORS.dangerBright : UI_COLORS.borderIdle, 0.9);
            const bar = this.scene.add.rectangle(startX, curY + 8, 2, 40, UI_COLORS.dangerBright, active ? 1 : 0)
                .setOrigin(0, 0);

            const hit = this.scene.add.zone(startX, curY, maxW, 56)
                .setOrigin(0, 0)
                .setInteractive({ useHandCursor: true });

            hit.on(Phaser.Input.Events.GAMEOBJECT_POINTER_OVER, () =>
            {
                this.selectedContact = idx;
                this.renderTab();
            });
            hit.on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, () =>
            {
                this.selectedContact = idx;
                this.triggerContact(c);
            });

            this.bodyContainer.add([ bg, bar, hit ]);
            this.bodyContainer.add(this.scene.add.text(startX + 12, curY + 11, c.name, {
                fontFamily: UI_FONTS.mono,
                fontSize: '10.5px',
                color: active ? UI_COLORS.css.textPrimary : UI_COLORS.css.textSecondary,
                letterSpacing: 1
            }));
            this.bodyContainer.add(this.scene.add.text(startX + 12, curY + 30, c.detail, {
                fontFamily: UI_FONTS.ui,
                fontSize: '9.5px',
                color: UI_COLORS.css.textMuted
            }));
            this.bodyContainer.add(this.scene.add.text(startX + maxW - 10, curY + 13, c.status, {
                fontFamily: UI_FONTS.mono,
                fontSize: '7.5px',
                color: active ? UI_COLORS.css.textDanger : UI_COLORS.css.textMuted
            }).setOrigin(1, 0));

            curY += 64;
        });

        const statusMsg = this.lastContactMsg || 'ENTER / CLICK TO PING CONTACT';
        this.bodyContainer.add(this.scene.add.text(startX + maxW / 2, y + h - 50, statusMsg, {
            fontFamily: UI_FONTS.mono,
            fontSize: '8.5px',
            color: this.lastContactMsg ? UI_COLORS.css.textAmber : UI_COLORS.css.textMuted,
            align: 'center',
            wordWrap: { width: maxW - 8 }
        }).setOrigin(0.5));
    }

    triggerContact (contact)
    {
        if (this.state.battery <= 0)
        {
            this.lastContactMsg = 'BATTERY DEAD · CANNOT PLACE CALL';
        }
        else if (this.state.blackout)
        {
            this.lastContactMsg = `WEAK SIGNAL · SMS QUEUED TO ${contact.name.split(' ')[0]}`;
        }
        else
        {
            this.lastContactMsg = `LOCATION PING SENT · ${contact.name.split(' ')[0]}`;
            this.onEmergencyPing(contact);
        }
        this.renderTab();
    }

    attachKeyboard ()
    {
        const kb = this.scene.input.keyboard;
        if (!kb) return;

        this.onKeyDown = (event) =>
        {
            if (!this.isOpen) return;

            if (event.code === 'Tab' || event.code === 'Escape')
            {
                event.preventDefault();
                event.stopPropagation();
                this.close();
            }
            else if (event.code === 'ArrowLeft' || event.code === 'KeyQ')
            {
                event.preventDefault();
                this.activeTab = (this.activeTab - 1 + TABS.length) % TABS.length;
                this.renderTab();
            }
            else if (event.code === 'ArrowRight' || event.code === 'KeyE')
            {
                event.preventDefault();
                this.activeTab = (this.activeTab + 1) % TABS.length;
                this.renderTab();
            }
            else if (event.code === 'Digit1')
            {
                this.activeTab = 0;
                this.renderTab();
            }
            else if (event.code === 'Digit2')
            {
                this.activeTab = 1;
                this.renderTab();
            }
            else if (event.code === 'Digit3')
            {
                this.activeTab = 2;
                this.renderTab();
            }
            else if (this.activeTab === 2 && (event.code === 'ArrowUp' || event.code === 'KeyW'))
            {
                event.preventDefault();
                this.selectedContact = (this.selectedContact - 1 + CONTACTS.length) % CONTACTS.length;
                this.renderTab();
            }
            else if (this.activeTab === 2 && (event.code === 'ArrowDown' || event.code === 'KeyS'))
            {
                event.preventDefault();
                this.selectedContact = (this.selectedContact + 1) % CONTACTS.length;
                this.renderTab();
            }
            else if (this.activeTab === 2 && (event.code === 'Enter' || event.code === 'Space'))
            {
                event.preventDefault();
                this.triggerContact(CONTACTS[this.selectedContact]);
            }
        };

        kb.on('keydown', this.onKeyDown);
    }

    close ()
    {
        if (!this.isOpen) return;
        this.isOpen = false;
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
        this.bodyContainer = null;
        this.playerMarker = null;
        this.onToggle(false);
    }

    destroy ()
    {
        this.close();
    }
}
