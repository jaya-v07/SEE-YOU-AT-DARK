import { COLORS } from '../config/constants.js';

export function buildProceduralTextures (scene)
{
    // Ground tile (asphalt subtle grain)
    if (!scene.textures.exists('tile_asphalt'))
    {
        const g = scene.make.graphics({ add: false });
        g.fillStyle(COLORS.asphalt, 1);
        g.fillRect(0, 0, 128, 128);
        for (let i = 0; i < 160; i++)
        {
            const x = (i * 47) % 128;
            const y = (i * 83) % 128;
            const shade = i % 3 === 0 ? 0x3b4254 : i % 3 === 1 ? 0x242936 : 0x454d63;
            g.fillStyle(shade, 0.55);
            g.fillRect(x, y, 2, 2);
        }
        g.generateTexture('tile_asphalt', 128, 128);
        g.destroy();
    }

    // Concrete gali tile
    if (!scene.textures.exists('tile_gali'))
    {
        const g = scene.make.graphics({ add: false });
        g.fillStyle(COLORS.galiConcrete, 1);
        g.fillRect(0, 0, 96, 96);
        g.lineStyle(1, 0x3b4256, 0.7);
        g.strokeRect(0, 0, 96, 48);
        g.strokeRect(0, 48, 96, 48);
        for (let i = 0; i < 90; i++)
        {
            g.fillStyle(i % 2 === 0 ? 0x1b1f2b : 0x363d52, 0.5);
            g.fillRect((i * 29) % 96, (i * 53) % 96, 2, 2);
        }
        g.generateTexture('tile_gali', 96, 96);
        g.destroy();
    }

    // Building rooftop texture
    if (!scene.textures.exists('tile_roof'))
    {
        const g = scene.make.graphics({ add: false });
        g.fillStyle(COLORS.buildingRoof, 1);
        g.fillRect(0, 0, 64, 64);
        g.lineStyle(1, 0x46516e, 0.7);
        g.strokeRect(0, 0, 64, 64);
        g.fillStyle(0x262d40, 0.6);
        g.fillRect(6, 6, 18, 14);
        g.fillRect(36, 38, 16, 14);
        g.generateTexture('tile_roof', 64, 64);
        g.destroy();
    }

    // Park grass tile
    if (!scene.textures.exists('tile_grass'))
    {
        const g = scene.make.graphics({ add: false });
        g.fillStyle(COLORS.parkGrass, 1);
        g.fillRect(0, 0, 64, 64);
        for (let i = 0; i < 54; i++)
        {
            g.fillStyle(i % 2 === 0 ? 0x2b4d3c : 0x172920, 0.85);
            g.fillRect((i * 19) % 64, (i * 37) % 64, 3, 2);
        }
        g.generateTexture('tile_grass', 64, 64);
        g.destroy();
    }

    // Helper to convert 0xRRGGBB integer to CSS hex string
    const hex = (num) => `#${num.toString(16).padStart(6, '0')}`;

    // Draw one frame of top-down player sprite (facing right = angle 0)
    const drawPlayerFrame = (ctx, ox, stride, sway) =>
    {
        const cx = ox + 24;
        const cy = 24;

        // Ground drop shadow
        ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
        ctx.beginPath();
        ctx.ellipse(cx, cy + 4, 15, 11, 0, 0, Math.PI * 2);
        ctx.fill();

        // Boots / feet alternating for walking animation
        const leftFootX = cx + 1 + stride;
        const rightFootX = cx + 1 - stride;
        ctx.fillStyle = '#1b1d24';
        ctx.beginPath();
        ctx.ellipse(leftFootX, cy - 8, 5.2, 3.3, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.ellipse(rightFootX, cy + 8, 5.2, 3.3, 0, 0, Math.PI * 2);
        ctx.fill();

        // Flowing dupatta scarf behind shoulders (sways subtly with stride)
        ctx.fillStyle = hex(COLORS.playerDupatta);
        ctx.globalAlpha = 0.95;
        ctx.beginPath();
        ctx.roundRect(ox + 6 - Math.abs(sway) * 0.5, cy - 12 + sway * 0.6, 11, 24, 5);
        ctx.fill();
        ctx.globalAlpha = 1;

        // Backpack
        ctx.fillStyle = '#283244';
        ctx.beginPath();
        ctx.roundRect(ox + 7, cy - 9 + sway * 0.25, 8, 18, 3);
        ctx.fill();

        // Shoulders / kurta (subtle twist with walking stride)
        ctx.fillStyle = hex(COLORS.playerCloth);
        ctx.beginPath();
        ctx.roundRect(ox + 12, cy - 14 + sway * 0.2, 20, 28, 9);
        ctx.fill();

        // Left arm (subtle counter-swing)
        ctx.fillStyle = hex(COLORS.playerCloth);
        ctx.beginPath();
        ctx.roundRect(ox + 20 - stride * 0.6, cy - 15, 10, 5.5, 2.5);
        ctx.fill();
        ctx.fillStyle = hex(COLORS.playerSkin);
        ctx.beginPath();
        ctx.arc(ox + 30 - stride * 0.6, cy - 12.2, 2.8, 0, Math.PI * 2);
        ctx.fill();

        // Right arm & hand holding phone forward (steady torch aim)
        ctx.fillStyle = hex(COLORS.playerCloth);
        ctx.beginPath();
        ctx.roundRect(ox + 22 + stride * 0.15, cy + 6.5, 12, 5.5, 2.5);
        ctx.fill();
        ctx.fillStyle = hex(COLORS.playerSkin);
        ctx.beginPath();
        ctx.arc(ox + 35, cy + 7.5, 3.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ddeeff';
        ctx.fillRect(ox + 36, cy + 5.5, 4, 6);

        // Head
        ctx.fillStyle = hex(COLORS.playerSkin);
        ctx.beginPath();
        ctx.arc(ox + 26, cy, 8, 0, Math.PI * 2);
        ctx.fill();

        // Hair
        ctx.fillStyle = hex(COLORS.playerHair);
        ctx.beginPath();
        ctx.arc(ox + 22, cy, 8, 0, Math.PI * 2);
        ctx.fill();
    };

    // 4-frame top-down walking spritesheet (192 x 48, frames 0..3)
    if (!scene.textures.exists('player_sheet'))
    {
        const frameW = 48;
        const frameH = 48;
        const canvas = scene.textures.createCanvas('player_sheet', frameW * 4, frameH);
        const ctx = canvas.getContext();
        ctx.clearRect(0, 0, frameW * 4, frameH);

        // [stridePx, swayPx]
        const poses = [
            [ 0, 0 ],      // 0: idle / neutral
            [ 5, -1.6 ],   // 1: left stride forward
            [ 0, 0.4 ],    // 2: passing neutral
            [ -5, 1.6 ]    // 3: right stride forward
        ];

        poses.forEach(([ stride, sway ], idx) =>
        {
            drawPlayerFrame(ctx, idx * frameW, stride, sway);
            canvas.add(idx, 0, idx * frameW, 0, frameW, frameH);
        });
        canvas.refresh();
    }

    // Legacy single-frame 'player' texture kept for safety
    if (!scene.textures.exists('player'))
    {
        const canvas = scene.textures.createCanvas('player', 48, 48);
        const ctx = canvas.getContext();
        drawPlayerFrame(ctx, 0, 0, 0);
        canvas.refresh();
    }

    // Shadow figure (stalking silhouette)
    if (!scene.textures.exists('shadow_figure'))
    {
        const g = scene.make.graphics({ add: false });
        g.fillStyle(0x020306, 0.78);
        g.fillCircle(28, 28, 22);
        g.fillStyle(0x0a0b12, 0.95);
        g.fillRoundedRect(13, 12, 30, 32, 13);
        g.fillStyle(0x040408, 1);
        g.fillCircle(28, 28, 12);
        // Faint eerie eyes
        g.fillStyle(0xd9a299, 0.8);
        g.fillCircle(33, 24, 1.8);
        g.fillCircle(33, 32, 1.8);
        g.generateTexture('shadow_figure', 56, 56);
        g.destroy();
    }

    // Powerbank pickup
    if (!scene.textures.exists('powerbank'))
    {
        const g = scene.make.graphics({ add: false });
        g.fillStyle(0x16242b, 1);
        g.fillRoundedRect(4, 6, 20, 16, 4);
        g.lineStyle(2, COLORS.batteryTeal, 1);
        g.strokeRoundedRect(4, 6, 20, 16, 4);
        g.fillStyle(COLORS.batteryTeal, 1);
        g.fillRect(8, 11, 10, 6);
        g.fillRect(24, 11, 2, 6);
        g.generateTexture('powerbank', 28, 28);
        g.destroy();
    }

    // Auto-rickshaw top-down (facing right = angle 0)
    if (!scene.textures.exists('auto_rickshaw'))
    {
        const g = scene.make.graphics({ add: false });
        // Shadow
        g.fillStyle(0x000000, 0.5);
        g.fillRoundedRect(4, 10, 88, 52, 14);
        // Yellow canopy rear & front
        g.fillStyle(0xc89d28, 1);
        g.fillRoundedRect(6, 8, 82, 48, 14);
        // Green lower body sides
        g.fillStyle(0x1f5c3a, 1);
        g.fillRoundedRect(8, 12, 78, 40, 10);
        // Yellow roof top
        g.fillStyle(0xdab032, 1);
        g.fillRoundedRect(14, 16, 60, 32, 8);
        // Windshield
        g.fillStyle(0x1b2938, 0.9);
        g.fillRoundedRect(70, 16, 10, 32, 3);
        // Headlight lens
        g.fillStyle(0xfff1a8, 1);
        g.fillCircle(88, 32, 5);
        g.generateTexture('auto_rickshaw', 96, 64);
        g.destroy();
    }

    // Parked scooter / bike
    if (!scene.textures.exists('scooter'))
    {
        const g = scene.make.graphics({ add: false });
        g.fillStyle(0x000000, 0.45);
        g.fillRoundedRect(4, 8, 46, 18, 6);
        g.fillStyle(0x4b5568, 1);
        g.fillRoundedRect(6, 6, 40, 16, 7);
        g.fillStyle(0x1c202a, 1);
        g.fillRoundedRect(14, 9, 20, 10, 4);
        g.fillStyle(0x8892a6, 1);
        g.fillRect(36, 4, 3, 20);
        g.generateTexture('scooter', 54, 28);
        g.destroy();
    }

    // Soft radial mask texture (for Canvas darkness fallback or light halo)
    if (!scene.textures.exists('radial_glow'))
    {
        const size = 256;
        const canvas = scene.textures.createCanvas('radial_glow', size, size);
        const ctx = canvas.getContext();
        const grad = ctx.createRadialGradient(size / 2, size / 2, 6, size / 2, size / 2, size / 2);
        grad.addColorStop(0, 'rgba(255,255,255,1)');
        grad.addColorStop(0.4, 'rgba(255,255,255,0.45)');
        grad.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, size, size);
        canvas.refresh();
    }

    // Soft flashlight cone texture (Canvas fallback)
    if (!scene.textures.exists('cone_fallback'))
    {
        const w = 360;
        const h = 260;
        const canvas = scene.textures.createCanvas('cone_fallback', w, h);
        const ctx = canvas.getContext();
        const grad = ctx.createRadialGradient(16, h / 2, 8, 16, h / 2, w - 16);
        grad.addColorStop(0, 'rgba(255,244,204,0.85)');
        grad.addColorStop(0.55, 'rgba(255,232,175,0.35)');
        grad.addColorStop(1, 'rgba(255,232,175,0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(16, h / 2);
        ctx.arc(16, h / 2, w - 16, -0.42, 0.42);
        ctx.closePath();
        ctx.fill();
        canvas.refresh();
    }

    // Market / commercial street paving tile
    if (!scene.textures.exists('tile_market'))
    {
        const g = scene.make.graphics({ add: false });
        g.fillStyle(COLORS.marketTile, 1);
        g.fillRect(0, 0, 96, 96);
        g.lineStyle(1, 0x52576b, 0.45);
        g.strokeRect(0, 0, 48, 48);
        g.strokeRect(48, 0, 48, 48);
        g.strokeRect(0, 48, 48, 48);
        g.strokeRect(48, 48, 48, 48);
        for (let i = 0; i < 64; i++)
        {
            g.fillStyle(i % 2 === 0 ? 0x2f3240 : 0x4b4f61, 0.42);
            g.fillRect((i * 31) % 96, (i * 59) % 96, 2, 2);
        }
        g.generateTexture('tile_market', 96, 96);
        g.destroy();
    }

    // Neutral pedestrian silhouette (Commercial Street crowd)
    if (!scene.textures.exists('npc_pedestrian'))
    {
        const g = scene.make.graphics({ add: false });
        g.fillStyle(0x000000, 0.42);
        g.fillEllipse(20, 23, 24, 18);
        g.fillStyle(0x637085, 1);
        g.fillRoundedRect(10, 8, 18, 24, 8);
        g.fillStyle(0x9a6d54, 1);
        g.fillCircle(21, 20, 6.5);
        g.fillStyle(0x1a1c22, 1);
        g.fillCircle(18, 20, 6.5);
        g.generateTexture('npc_pedestrian', 40, 40);
        g.destroy();
    }

    // Helpful NPC silhouette (Guard / Shopkeeper / Vendor)
    if (!scene.textures.exists('npc_helper'))
    {
        const g = scene.make.graphics({ add: false });
        g.fillStyle(0x000000, 0.45);
        g.fillEllipse(22, 25, 28, 20);
        g.fillStyle(0x3f8f7f, 1);
        g.fillRoundedRect(11, 8, 20, 28, 9);
        g.fillStyle(0xb07c5a, 1);
        g.fillCircle(23, 22, 7.2);
        g.fillStyle(0x1f262d, 1);
        g.fillCircle(20, 22, 7);
        g.lineStyle(2, COLORS.npcFriendly, 0.9);
        g.strokeCircle(22, 22, 16);
        g.generateTexture('npc_helper', 44, 44);
        g.destroy();
    }
}
