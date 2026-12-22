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

    // Player top-down silhouette (facing right = angle 0)
    if (!scene.textures.exists('player'))
    {
        const g = scene.make.graphics({ add: false });
        // Drop shadow
        g.fillStyle(0x000000, 0.45);
        g.fillEllipse(24, 28, 30, 22);
        // Shoulders / kurta
        g.fillStyle(COLORS.playerCloth, 1);
        g.fillRoundedRect(12, 10, 20, 28, 9);
        // Dupatta scarf flowing slightly behind
        g.fillStyle(COLORS.playerDupatta, 0.95);
        g.fillRoundedRect(6, 12, 11, 24, 5);
        // Backpack
        g.fillStyle(0x283244, 1);
        g.fillRoundedRect(7, 15, 8, 18, 3);
        // Head
        g.fillStyle(COLORS.playerSkin, 1);
        g.fillCircle(26, 24, 8);
        // Hair
        g.fillStyle(COLORS.playerHair, 1);
        g.fillCircle(22, 24, 8);
        // Hand holding phone forward
        g.fillStyle(COLORS.playerSkin, 1);
        g.fillCircle(35, 31, 3.2);
        g.fillStyle(0xddeeff, 1);
        g.fillRect(36, 29, 4, 6);
        g.generateTexture('player', 48, 48);
        g.destroy();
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
}
