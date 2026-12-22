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

    // ---- STREETLIGHT PROCEDURAL TEXTURES ----

    // Soft feathered ground light pool (tinted dynamically per lamp color)
    if (!scene.textures.exists('lamp_pool_soft'))
    {
        const size = 256;
        const c = size / 2;
        const canvas = scene.textures.createCanvas('lamp_pool_soft', size, size);
        const ctx = canvas.getContext();
        const grad = ctx.createRadialGradient(c, c, 2, c, c, c);
        grad.addColorStop(0.0, 'rgba(255,255,255,1.0)');
        grad.addColorStop(0.14, 'rgba(255,250,238,0.82)');
        grad.addColorStop(0.32, 'rgba(255,244,220,0.42)');
        grad.addColorStop(0.58, 'rgba(255,236,205,0.16)');
        grad.addColorStop(0.82, 'rgba(255,230,190,0.05)');
        grad.addColorStop(1.0, 'rgba(255,228,185,0.0)');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, size, size);
        canvas.refresh();
    }

    // Elongated soft pool for twin-tube fluorescent & ATM canopy lamps
    if (!scene.textures.exists('lamp_pool_rect'))
    {
        const w = 256;
        const h = 192;
        const canvas = scene.textures.createCanvas('lamp_pool_rect', w, h);
        const ctx = canvas.getContext();
        ctx.save();
        ctx.translate(w / 2, h / 2);
        ctx.scale(1.0, h / w);
        const r = w / 2;
        const grad = ctx.createRadialGradient(0, 0, 4, 0, 0, r);
        grad.addColorStop(0.0, 'rgba(255,255,255,0.98)');
        grad.addColorStop(0.20, 'rgba(248,252,255,0.72)');
        grad.addColorStop(0.42, 'rgba(238,248,255,0.34)');
        grad.addColorStop(0.72, 'rgba(228,242,255,0.10)');
        grad.addColorStop(1.0, 'rgba(228,242,255,0.0)');
        ctx.fillStyle = grad;
        ctx.fillRect(-r, -r, w, w);
        ctx.restore();
        canvas.refresh();
    }

    // Tight incandescent/LED bloom flare with delicate 4-point lens diffraction
    if (!scene.textures.exists('lamp_halo_bloom'))
    {
        const size = 128;
        const c = size / 2;
        const canvas = scene.textures.createCanvas('lamp_halo_bloom', size, size);
        const ctx = canvas.getContext();

        const grad = ctx.createRadialGradient(c, c, 1, c, c, c);
        grad.addColorStop(0.0, 'rgba(255,255,255,1.0)');
        grad.addColorStop(0.10, 'rgba(255,255,255,0.85)');
        grad.addColorStop(0.24, 'rgba(255,248,236,0.40)');
        grad.addColorStop(0.48, 'rgba(255,240,215,0.12)');
        grad.addColorStop(1.0, 'rgba(255,240,215,0.0)');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, size, size);

        // Subtle horizontal & vertical optical streaks
        const drawStreak = (angle) =>
        {
            ctx.save();
            ctx.translate(c, c);
            ctx.rotate(angle);
            const sg = ctx.createLinearGradient(-46, 0, 46, 0);
            sg.addColorStop(0.0, 'rgba(255,255,255,0)');
            sg.addColorStop(0.38, 'rgba(255,255,255,0.18)');
            sg.addColorStop(0.5, 'rgba(255,255,255,0.42)');
            sg.addColorStop(0.62, 'rgba(255,255,255,0.18)');
            sg.addColorStop(1.0, 'rgba(255,255,255,0)');
            ctx.fillStyle = sg;
            ctx.fillRect(-46, -1.3, 92, 2.6);
            ctx.restore();
        };
        drawStreak(0);
        drawStreak(Math.PI / 2);
        canvas.refresh();
    }

    // Tiny soft winged moth/gnat sprite
    if (!scene.textures.exists('lamp_moth'))
    {
        const canvas = scene.textures.createCanvas('lamp_moth', 12, 12);
        const ctx = canvas.getContext();
        ctx.fillStyle = 'rgba(255, 246, 224, 0.85)';
        ctx.beginPath();
        ctx.ellipse(4.5, 6, 2.6, 1.4, -0.4, 0, Math.PI * 2);
        ctx.ellipse(7.5, 6, 2.6, 1.4, 0.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(255, 255, 240, 1)';
        ctx.beginPath();
        ctx.arc(6, 6, 1.1, 0, Math.PI * 2);
        ctx.fill();
        canvas.refresh();
    }

    // Fixture 1: Standard curved-arm sodium cobrahead (head center right at cx, cy; base at -X)
    if (!scene.textures.exists('lamp_fixture_sodium'))
    {
        const size = 96;
        const cx = size / 2;
        const cy = size / 2;
        const canvas = scene.textures.createCanvas('lamp_fixture_sodium', size, size);
        const ctx = canvas.getContext();

        // Soft cast drop shadow
        ctx.strokeStyle = 'rgba(0, 0, 0, 0.34)';
        ctx.lineWidth = 6;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(cx - 26, cy + 4);
        ctx.lineTo(cx + 2, cy + 4);
        ctx.stroke();
        ctx.fillStyle = 'rgba(0, 0, 0, 0.30)';
        ctx.beginPath();
        ctx.ellipse(cx + 1, cy + 4.5, 13, 8, 0, 0, Math.PI * 2);
        ctx.fill();

        // Octagonal concrete/steel base plate + mounting bolts
        ctx.fillStyle = '#303642';
        ctx.beginPath();
        ctx.arc(cx - 26, cy, 8, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#5a6375';
        ctx.lineWidth = 1.4;
        ctx.stroke();

        ctx.fillStyle = '#6f798e';
        for (const [ bx, by ] of [ [ -4.5, -4.5 ], [ 4.5, -4.5 ], [ -4.5, 4.5 ], [ 4.5, 4.5 ] ])
        {
            ctx.beginPath();
            ctx.arc(cx - 26 + bx, cy + by, 1.1, 0, Math.PI * 2);
            ctx.fill();
        }

        // Tapered galvanized cantilever arm
        const armGrad = ctx.createLinearGradient(0, cy - 3, 0, cy + 3);
        armGrad.addColorStop(0, '#7c869c');
        armGrad.addColorStop(0.5, '#586073');
        armGrad.addColorStop(1, '#313744');
        ctx.strokeStyle = armGrad;
        ctx.lineWidth = 5;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(cx - 26, cy);
        ctx.lineTo(cx - 8, cy);
        ctx.stroke();

        // Pole top cap
        ctx.fillStyle = '#4c5466';
        ctx.beginPath();
        ctx.arc(cx - 26, cy, 4.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#8b96ad';
        ctx.beginPath();
        ctx.arc(cx - 27, cy - 1, 1.6, 0, Math.PI * 2);
        ctx.fill();

        // Neck collar
        ctx.fillStyle = '#3c4352';
        ctx.fillRect(cx - 13, cy - 3.6, 6, 7.2);

        // Die-cast cobrahead hood body
        const hoodGrad = ctx.createLinearGradient(cx - 10, cy - 8, cx + 12, cy + 8);
        hoodGrad.addColorStop(0, '#6e788d');
        hoodGrad.addColorStop(0.5, '#4b5364');
        hoodGrad.addColorStop(1, '#2d323e');
        ctx.fillStyle = hoodGrad;
        ctx.beginPath();
        ctx.moveTo(cx - 10, cy - 5.5);
        ctx.quadraticCurveTo(cx + 2, cy - 9.5, cx + 12, cy - 5.2);
        ctx.quadraticCurveTo(cx + 14.5, cy, cx + 12, cy + 5.2);
        ctx.quadraticCurveTo(cx + 2, cy + 9.5, cx - 10, cy + 5.5);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#8590a8';
        ctx.lineWidth = 1;
        ctx.stroke();

        // Cooling fins across rear hood
        ctx.strokeStyle = 'rgba(20, 24, 34, 0.72)';
        ctx.lineWidth = 1.1;
        for (const fx of [ -6.5, -3.5, -0.5 ])
        {
            ctx.beginPath();
            ctx.moveTo(cx + fx, cy - 4.8);
            ctx.lineTo(cx + fx, cy + 4.8);
            ctx.stroke();
        }

        // Recessed glass lens frame
        ctx.fillStyle = '#1c2028';
        ctx.beginPath();
        ctx.ellipse(cx + 2.5, cy, 6.2, 4.4, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#9aa5bc';
        ctx.lineWidth = 0.8;
        ctx.stroke();

        canvas.refresh();
    }

    // Fixture 2: Twin-tube fluorescent luminaire (Metro / Commercial Street)
    if (!scene.textures.exists('lamp_fixture_tube'))
    {
        const size = 96;
        const cx = size / 2;
        const cy = size / 2;
        const canvas = scene.textures.createCanvas('lamp_fixture_tube', size, size);
        const ctx = canvas.getContext();

        // Cast shadow
        ctx.fillStyle = 'rgba(0, 0, 0, 0.30)';
        ctx.beginPath();
        ctx.roundRect(cx - 7, cy - 12, 16, 28, 4);
        ctx.fill();
        ctx.strokeStyle = 'rgba(0, 0, 0, 0.28)';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(cx - 26, cy + 3.5);
        ctx.lineTo(cx - 4, cy + 3.5);
        ctx.stroke();

        // Concrete utility base + bolts
        ctx.fillStyle = '#3b4252';
        ctx.fillRect(cx - 32, cy - 6, 12, 12);
        ctx.strokeStyle = '#6a7489';
        ctx.lineWidth = 1.1;
        ctx.strokeRect(cx - 32, cy - 6, 12, 12);

        // Twin bracket arms
        ctx.strokeStyle = '#687287';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(cx - 24, cy - 3);
        ctx.lineTo(cx - 4, cy - 3);
        ctx.moveTo(cx - 24, cy + 3);
        ctx.lineTo(cx - 4, cy + 3);
        ctx.stroke();

        // Pole cap
        ctx.fillStyle = '#7e889e';
        ctx.beginPath();
        ctx.arc(cx - 26, cy, 4.2, 0, Math.PI * 2);
        ctx.fill();

        // Trough reflector housing (oriented perpendicular to arm)
        const hGrad = ctx.createLinearGradient(cx - 8, cy, cx + 8, cy);
        hGrad.addColorStop(0, '#444c5e');
        hGrad.addColorStop(0.5, '#7e8aa3');
        hGrad.addColorStop(1, '#394152');
        ctx.fillStyle = hGrad;
        ctx.beginPath();
        ctx.roundRect(cx - 6.5, cy - 15, 13, 30, 3);
        ctx.fill();
        ctx.strokeStyle = '#9aa6bf';
        ctx.lineWidth = 0.9;
        ctx.stroke();

        // Inner frosted bay
        ctx.fillStyle = '#202633';
        ctx.beginPath();
        ctx.roundRect(cx - 4.2, cy - 12.2, 8.4, 24.4, 2);
        ctx.fill();

        canvas.refresh();
    }

    // Fixture 3: Rusty gali wall-bracketed dome bulb
    if (!scene.textures.exists('lamp_fixture_gali'))
    {
        const size = 72;
        const cx = size / 2;
        const cy = size / 2;
        const canvas = scene.textures.createCanvas('lamp_fixture_gali', size, size);
        const ctx = canvas.getContext();

        // Shadow
        ctx.fillStyle = 'rgba(0, 0, 0, 0.36)';
        ctx.beginPath();
        ctx.arc(cx + 1.5, cy + 3.5, 9, 0, Math.PI * 2);
        ctx.fill();

        // Wall mounting plate
        ctx.fillStyle = '#3a302d';
        ctx.fillRect(cx - 21, cy - 5, 5, 10);
        ctx.strokeStyle = '#5c4b44';
        ctx.lineWidth = 1;
        ctx.strokeRect(cx - 21, cy - 5, 5, 10);

        // Crooked thin rusted pipe bracket
        ctx.strokeStyle = '#5b4840';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(cx - 18, cy);
        ctx.lineTo(cx - 2, cy);
        ctx.stroke();

        // Enameled shade dome with subtle rust rim
        const dGrad = ctx.createRadialGradient(cx - 2, cy - 2, 1, cx, cy, 9);
        dGrad.addColorStop(0, '#5a5f69');
        dGrad.addColorStop(0.68, '#363a42');
        dGrad.addColorStop(1, '#4f372d');
        ctx.fillStyle = dGrad;
        ctx.beginPath();
        ctx.arc(cx, cy, 8.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#755447';
        ctx.lineWidth = 1.2;
        ctx.stroke();

        // Dark socket core
        ctx.fillStyle = '#1b1d24';
        ctx.beginPath();
        ctx.arc(cx, cy, 3.6, 0, Math.PI * 2);
        ctx.fill();

        canvas.refresh();
    }

    // Fixture 4: Sleek ATM 24x7 backlit canopy luminaire
    if (!scene.textures.exists('lamp_fixture_atm'))
    {
        const size = 80;
        const cx = size / 2;
        const cy = size / 2;
        const canvas = scene.textures.createCanvas('lamp_fixture_atm', size, size);
        const ctx = canvas.getContext();

        // Shadow
        ctx.fillStyle = 'rgba(0, 0, 0, 0.30)';
        ctx.beginPath();
        ctx.roundRect(cx - 9, cy - 17, 18, 38, 4);
        ctx.fill();

        // Brushed aluminum wall canopy bracket
        ctx.fillStyle = '#2d404f';
        ctx.fillRect(cx - 22, cy - 14, 14, 28);
        ctx.strokeStyle = '#5f87a0';
        ctx.lineWidth = 1.1;
        ctx.strokeRect(cx - 22, cy - 14, 14, 28);

        // Sleek bezel housing
        const aGrad = ctx.createLinearGradient(cx - 8, cy, cx + 8, cy);
        aGrad.addColorStop(0, '#3a4e5e');
        aGrad.addColorStop(0.5, '#7294ab');
        aGrad.addColorStop(1, '#2b3b47');
        ctx.fillStyle = aGrad;
        ctx.beginPath();
        ctx.roundRect(cx - 7, cy - 18, 14, 36, 3.5);
        ctx.fill();
        ctx.strokeStyle = '#9ccbe0';
        ctx.lineWidth = 1;
        ctx.stroke();

        // Inner LED bay
        ctx.fillStyle = '#15252e';
        ctx.beginPath();
        ctx.roundRect(cx - 4, cy - 14, 8, 28, 2);
        ctx.fill();

        canvas.refresh();
    }

    // Fixture 5: Ornate Apartment Gate security beacon pillar
    if (!scene.textures.exists('lamp_fixture_gate'))
    {
        const size = 80;
        const cx = size / 2;
        const cy = size / 2;
        const canvas = scene.textures.createCanvas('lamp_fixture_gate', size, size);
        const ctx = canvas.getContext();

        // Shadow
        ctx.fillStyle = 'rgba(0, 0, 0, 0.36)';
        ctx.beginPath();
        ctx.arc(cx + 1, cy + 3, 14, 0, Math.PI * 2);
        ctx.fill();

        // Octagonal masonry cap ring
        ctx.fillStyle = '#24352f';
        ctx.beginPath();
        ctx.arc(cx, cy, 13.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#4e7565';
        ctx.lineWidth = 1.6;
        ctx.stroke();

        // Inner protective iron bezel
        ctx.fillStyle = '#1a2722';
        ctx.beginPath();
        ctx.arc(cx, cy, 9.5, 0, Math.PI * 2);
        ctx.fill();

        // Cage crossbars
        ctx.strokeStyle = '#709e8b';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(cx - 9.5, cy);
        ctx.lineTo(cx + 9.5, cy);
        ctx.moveTo(cx, cy - 9.5);
        ctx.lineTo(cx, cy + 9.5);
        ctx.stroke();

        // Outer rim highlight
        ctx.strokeStyle = '#9fe3c3';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(cx, cy, 10, 0, Math.PI * 2);
        ctx.stroke();

        canvas.refresh();
    }
}
