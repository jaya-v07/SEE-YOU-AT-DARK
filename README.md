# SEE YOU AT DARK

A 2D top-down psychological horror game about women's safety in Indian cities at night. Walk home from the last metro at 11:42 PM to your apartment gate while rationing your phone torch battery, managing rising stress, choosing your route, and surviving environmental encounters.

Built with **Phaser 4**, **Vite**, and procedural **Web Audio API** (no external assets required).

## Prerequisites

- [Node.js](https://nodejs.org/) (v18+ recommended)
- `npm` (included with Node.js)

## Setup & Installation

```bash
cd after-dark
npm install
```

## Running the Game

Start the local development server:

```bash
npm run dev
```

Open the URL printed in the terminal (by default `http://127.0.0.1:5173`).

## Other Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start the Vite dev server with hot reload |
| `npm run build` | Build the production bundle into `dist/` |
| `npm run preview` | Preview the production build locally |

## Controls

| Action | Input |
| --- | --- |
| Move | `WASD` or Arrow Keys |
| Hurry (faster, raises stress) | Hold `Shift` |
| Aim Torch | Mouse Pointer |
| Toggle Torch On / Off | `F` or Left Click |
| Mute / Unmute Audio | `M` |
| Start / Restart | `Enter`, `Space`, or click button |

## Project Structure

```text
after-dark/
├── index.html
├── package.json
├── vite.config.js
├── SPEC.md
├── tasks/
│   └── plan.md
└── src/
    ├── main.js              # Phaser 4 game configuration & entry point
    ├── style.css            # Base layout styling
    ├── config/
    │   └── constants.js     # Palette, tuning parameters, thought captions
    ├── systems/
    │   ├── AudioSystem.js   # Procedural Web Audio synthesizer
    │   ├── TextureFactory.js# Procedural surface & sprite textures
    │   └── MapData.js       # Neighborhood layout, lights & encounter zones
    └── scenes/
        ├── TitleScene.js    # Landing screen & controls legend
        ├── GameScene.js     # Core gameplay, lighting, physics & encounters
        ├── HUDScene.js      # Stress, battery, clock, compass & captions
        └── EndingScene.js   # Safe arrival / panic endings & run summary
```
