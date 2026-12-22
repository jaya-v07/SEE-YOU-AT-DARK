# Implementation Plan — SEE YOU AT DARK

Build order following vertical, testable slices:

1. **Bootstrap & Config**: Update `package.json` (`type: module`, Vite scripts), add `vite.config.js`, `index.html`, `src/style.css`, `src/config/constants.js`, `src/main.js`, and initial `TitleScene`.
2. **Core Playable World**: Add `TextureFactory.js`, `MapData.js`, and `GameScene.js` with working top-down city map, player movement, camera follow, and Arcade Physics collisions.
3. **Lighting & Flashlight**: Enable Phaser 4 LightsManager (`maxLights: 28`), `addConeLight` flashlight aiming toward pointer, streetlamps, safe zones, camera vignette & stress color matrix (with Canvas fallback).
4. **Systems & HUD**: Launch parallel `HUDScene` for Stress/Battery meters, flashlight toggle state, clock, gate compass, and thought captions; add battery pickups and stress recovery under lamps.
5. **Encounters & Route Choices**: Wire the three environmental encounters (Chai Tapri flickering lamp + footsteps; Main Road stalled auto-rickshaw / Shortcut Gali closing gate + shadow stalker; Final Block blackout + pursuit) and route tracking.
6. **Audio, Endings & Restart**: Add procedural Web Audio `AudioSystem.js`, `EndingScene.js` (Home Safe & Panic endings with run summary), and clean restart verifying no leaked listeners.
7. **Browser Verification**: Run `npm run build` and test the live game in the browser (title, movement, collisions, flashlight, encounters, endings, restart, console errors).
