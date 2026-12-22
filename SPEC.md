# Spec: SEE YOU AT DARK — V1

## Objective
A playable, single-level 2D top-down psychological horror game about women's safety in Indian cities at night. The player walks home from a Metro station at 11:42 PM to her apartment gate while managing flashlight battery, rising stress, route choices, and three environmental encounters.

## Tech Stack
- Phaser `^4.3.0` (Phaser 4 APIs only; WebGL primary with Canvas fallback guards)
- JavaScript ES modules (`"type": "module"`)
- Vite `^8.4.5`
- HTML / CSS + procedural Web Audio API (no external assets)

## Commands
- Dev: `npm run dev`
- Build: `npm run build`
- Preview: `npm run preview`

## Project Structure
```
after-dark/
├── index.html
├── vite.config.js
├── SPEC.md
├── tasks/plan.md
└── src/
    ├── main.js
    ├── style.css
    ├── config/constants.js
    ├── systems/
    │   ├── AudioSystem.js
    │   ├── TextureFactory.js
    │   └── MapData.js
    └── scenes/
        ├── TitleScene.js
        ├── GameScene.js
        ├── HUDScene.js
        └── EndingScene.js
```

## Phaser 4 Rules
- Use `import Phaser from 'phaser'`
- Dynamic lighting via `this.lights.enable()`, `addLight()`, `addConeLight()`, and `obj.setLighting(true)` (never v3 `Light2D` / `setPipeline`)
- Camera filters via `camera.filters.external.addVignette()` / `addColorMatrix()` (never `postFX`)
- Guard all WebGL-only calls (`this.renderer.type === Phaser.WEBGL`)
- Use event constants (`Phaser.Input.Events`, `Phaser.Input.Keyboard.Events`, `Phaser.Scenes.Events`)
- Clean up cross-scene / global listeners on `Phaser.Scenes.Events.SHUTDOWN`
- Parallel HUD Scene launched via `this.scene.launch('HUDScene')`
- Destroy game on `import.meta.hot.dispose`

## Boundaries
- **Always**: Keep build passing, use Phaser 4 APIs only, verify in browser after major milestones, clean up listeners on shutdown.
- **Ask first**: Adding new npm dependencies or external asset downloads.
- **Never**: Add backend, auth, external APIs, or Phaser 3 deprecated APIs.

## Success Criteria
1. Game boots cleanly into a 1024x640 (responsive FIT) window with zero console errors.
2. Smooth 8-directional WASD/Arrow movement with `Shift` hurry option and solid wall/building collisions.
3. Top-down Indian city neighborhood map (`2400x1800`) with Metro exit, closed chai stall, Main Road, Shortcut Gali, ATM kiosk, park edge, and Apartment Gate.
4. Working Phaser 4 cone flashlight aimed at pointer, toggleable with `F` or Click, with streetlamps and ambient darkness (plus Canvas fallback).
5. Three distinct environmental encounters with visual, camera, stress, and audio feedback.
6. Stress (0–100%) and Battery (0–100%) systems with powerbank pickups and safe-zone lamp recovery.
7. Clear physical route choice (Main Road vs Shortcut Gali) tracked to the ending screen.
8. Reachable Safe Arrival and Panic Collapse endings with stats and clean one-click / keypress restart.

## Out of Scope (Deferred)
- Multiple levels or save/load persistence
- External sprite/audio art pipelines
- Voice acting, dialogue trees, or NPC combat
- Mobile virtual joystick controls
