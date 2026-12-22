import Phaser from 'phaser';
import { UI_COLORS, UI_FONTS } from '../theme.js';

/**
 * Reusable vertical keyboard + mouse navigable menu list.
 * Supports:
 * - UP / DOWN and W / S navigation
 * - ENTER / SPACE activation
 * - Pointer hover syncing with keyboard selection
 * - Disabled items (skipped during keyboard nav)
 */
export class MenuList
{
    constructor (scene, x, y, items, options = {})
    {
        this.scene = scene;
        this.x = x;
        this.y = y;
        this.items = items;
        this.options = {
            width: options.width ?? 280,
            rowHeight: options.rowHeight ?? 42,
            gap: options.gap ?? 6,
            align: options.align ?? 'left',
            fontSize: options.fontSize ?? '15px',
            letterSpacing: options.letterSpacing ?? 3,
            activeBarColor: options.activeBarColor ?? UI_COLORS.amberBright,
            bindKeyboard: options.bindKeyboard ?? true
        };

        this.container = scene.add.container(x, y);
        this.rows = [];
        this.selectedIndex = this.findFirstEnabledIndex();
        this.hoveredIndex = -1;
        this.enabled = true;

        this.build();

        if (this.options.bindKeyboard)
        {
            this.attachKeyboard();
        }
    }

    findFirstEnabledIndex ()
    {
        const idx = this.items.findIndex((it) => !it.disabled);
        return idx >= 0 ? idx : 0;
    }

    build ()
    {
        const { width, rowHeight, gap, align, fontSize, letterSpacing } = this.options;
        const isCenter = align === 'center';

        this.items.forEach((item, index) =>
        {
            const rowY = index * (rowHeight + gap);
            const rx = isCenter ? -width / 2 : 0;

            const bg = this.scene.add.rectangle(rx, rowY, width, rowHeight, 0x161a24, 0.52)
                .setOrigin(0, 0)
                .setStrokeStyle(1, 0x353c4d, 0.8);

            const bar = this.scene.add.rectangle(rx + 1, rowY + 1, 3, rowHeight - 2, this.options.activeBarColor, 0)
                .setOrigin(0, 0);

            const textX = isCenter ? 0 : 18;
            const textOriginX = isCenter ? 0.5 : 0;

            const label = this.scene.add.text(textX, rowY + rowHeight / 2, item.label.toUpperCase(), {
                fontFamily: UI_FONTS.ui,
                fontSize,
                fontStyle: item.primary ? 'bold' : 'normal',
                color: item.disabled ? '#7d818c' : '#d6d1c6',
                letterSpacing
            }).setOrigin(textOriginX, 0.5);

            const sub = item.sublabel
                ? this.scene.add.text(isCenter ? width / 2 - 12 : width - 12, rowY + rowHeight / 2, item.sublabel, {
                    fontFamily: UI_FONTS.mono,
                    fontSize: '9.5px',
                    color: item.disabled ? '#6f737d' : '#a8a399',
                    letterSpacing: 1
                }).setOrigin(1, 0.5)
                : null;

            const chevron = !isCenter && !item.disabled && !item.sublabel
                ? this.scene.add.text(width - 14, rowY + rowHeight / 2, '›', {
                    fontFamily: UI_FONTS.ui,
                    fontSize: '18px',
                    color: '#e0b068'
                }).setOrigin(1, 0.5).setAlpha(0)
                : null;

            const hit = this.scene.add.zone(rx, rowY, width, rowHeight)
                .setOrigin(0, 0)
                .setInteractive({ useHandCursor: !item.disabled });

            hit.on(Phaser.Input.Events.GAMEOBJECT_POINTER_OVER, () =>
            {
                if (!this.enabled || item.disabled) return;
                this.hoveredIndex = index;
                this.select(index);
            });

            hit.on(Phaser.Input.Events.GAMEOBJECT_POINTER_OUT, () =>
            {
                if (this.hoveredIndex === index)
                {
                    this.hoveredIndex = -1;
                    this.refresh();
                }
            });

            hit.on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, () =>
            {
                if (!this.enabled || item.disabled) return;
                this.select(index);
                this.confirm();
            });

            const children = [ bg, bar, label ];
            if (sub) children.push(sub);
            if (chevron) children.push(chevron);
            children.push(hit);
            this.container.add(children);
            this.rows.push({ item, bg, bar, label, sub, chevron, hit });
        });

        this.refresh();
    }

    refresh ()
    {
        this.rows.forEach((row, index) =>
        {
            const selected = index === this.selectedIndex && !row.item.disabled;
            const hovered = index === this.hoveredIndex && !row.item.disabled;

            if (row.item.disabled)
            {
                row.bg.setFillStyle(0x10131a, 0.42);
                row.bg.setStrokeStyle(1, 0x2b303c, 0.65);
                row.bar.setAlpha(0);
                row.label.setColor('#7c808b');
                row.label.setAlpha(0.72);
                if (row.sub)
                {
                    row.sub.setColor('#737782');
                    row.sub.setAlpha(0.75);
                }
                if (row.chevron) row.chevron.setAlpha(0);
            }
            else if (selected || hovered)
            {
                row.bg.setFillStyle(hovered ? 0x2c3242 : 0x252b38, 0.94);
                row.bg.setStrokeStyle(1, this.options.activeBarColor, 0.92);
                row.bar.setAlpha(1);
                row.label.setColor('#f7f4ec');
                row.label.setAlpha(1);
                if (row.sub)
                {
                    row.sub.setColor(UI_COLORS.css.textAmber);
                    row.sub.setAlpha(1);
                }
                if (row.chevron) row.chevron.setAlpha(0.95);
            }
            else
            {
                row.bg.setFillStyle(0x151923, 0.56);
                row.bg.setStrokeStyle(1, 0x394154, 0.82);
                row.bar.setAlpha(0);
                row.label.setColor('#d4cfc4');
                row.label.setAlpha(1);
                if (row.sub)
                {
                    row.sub.setColor('#a7a296');
                    row.sub.setAlpha(1);
                }
                if (row.chevron) row.chevron.setAlpha(0);
            }
        });
    }

    select (index)
    {
        if (index < 0 || index >= this.rows.length) return;
        if (this.rows[index].item.disabled) return;
        this.selectedIndex = index;
        this.refresh();
    }

    move (delta)
    {
        if (!this.enabled || this.rows.length === 0) return;
        let next = this.selectedIndex;
        for (let step = 0; step < this.rows.length; step++)
        {
            next = (next + delta + this.rows.length) % this.rows.length;
            if (!this.rows[next].item.disabled)
            {
                this.selectedIndex = next;
                this.refresh();
                return;
            }
        }
    }

    confirm ()
    {
        if (!this.enabled) return;
        const row = this.rows[this.selectedIndex];
        if (!row || row.item.disabled) return;
        row.item.onSelect?.();
    }

    setEnabled (flag)
    {
        this.enabled = flag;
    }

    setItemDisabled (index, disabled)
    {
        if (!this.rows[index]) return;
        this.rows[index].item.disabled = disabled;
        if (disabled && this.selectedIndex === index)
        {
            this.selectedIndex = this.findFirstEnabledIndex();
        }
        this.refresh();
    }

    attachKeyboard ()
    {
        const kb = this.scene.input.keyboard;
        if (!kb) return;

        this.onKeyDown = (event) =>
        {
            if (!this.enabled) return;
            if (event.code === 'ArrowUp' || event.code === 'KeyW')
            {
                event.preventDefault();
                this.move(-1);
            }
            else if (event.code === 'ArrowDown' || event.code === 'KeyS')
            {
                event.preventDefault();
                this.move(1);
            }
            else if (event.code === 'Enter' || event.code === 'Space')
            {
                event.preventDefault();
                this.confirm();
            }
        };

        kb.on('keydown', this.onKeyDown);
    }

    setDepth (depth)
    {
        this.container.setDepth(depth);
        return this;
    }

    destroy ()
    {
        if (this.onKeyDown && this.scene.input?.keyboard)
        {
            this.scene.input.keyboard.off('keydown', this.onKeyDown);
            this.onKeyDown = null;
        }
        this.container.destroy();
    }
}
