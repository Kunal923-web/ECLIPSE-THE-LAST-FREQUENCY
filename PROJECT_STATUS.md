# ECLIPSE: THE LAST FREQUENCY — Project Architecture & Development Checklist

## Architecture Overview
- `src/game/types.ts` — Core typed interfaces for world, missions, investigation, NPCs, vehicles, stealth, settings, and persistence.
- `src/data/worldData.ts` — Vantara City 7-district layout, deterministic `groundHeightAt(x, z)` terrain model, 30 world secrets, 2 frequency puzzles, 3 protagonist outfits, and default settings.
- `src/data/narrativeData.ts` — 5-chapter story framework, 12 main missions, 15 optional side missions, 8 significant NPCs, 3 factions (MNEMOS Directorate, Echo Collective, Vantara Civic Guard), branching dialogues, clue definitions, memory reconstructions, and 3 substantially different endings.
- `src/game/logic/simulation.ts` & `simulation.test.ts` — Pure decoupled physics collision/vaulting, vehicle kinematics, stealth detection, clue-connection verification, frequency puzzle math, and mission progression state machine (verified via `node:test`).
- `src/game/engine/` — Modular Three.js 3D engine:
  - `textures.ts` — 100% procedural Canvas2D PBR textures & bump maps (zero external 404 assets).
  - `models.ts` — Composite 3–12 part procedural 3D models (articulated protagonist with 3 outfits, 8 NPCs, 3 distinct enemy archetypes, 3 drivable vehicles + civilian traffic, terminals, memory echo caches, hiding alcoves).
  - `worldBuilder.ts` — 7 distinct regions of Vantara City, MNEMOS Relay Spire landmark, roads, Vantara River, instanced lamps/trees, and highland forest perimeter.
  - `audio.ts` — Procedural Web Audio API adaptive soundtrack, regional ambience, rain noise, vehicle motor, footsteps, and combat/discovery SFX.
  - `saveSystem.ts` — IndexedDB persistence (autosave + 3 manual slots) with graceful `localStorage` fallback.
  - `GameEngine.ts` — Stable WebGL renderer with `RoomEnvironment` PBR IBL, software-WebGL `afterDraw()` pacing, day/night/weather cycle, camera wall pull-in, player/vehicle/NPC/enemy simulation, and throttled HUD snapshots.
- `src/components/` — Cinematic UI & Game Shell (`TitleScreen`, `CinematicOverlay`, `GameHUD`, `DialogueModal`, `JournalModal`, `WorldMapModal`, `PuzzleModal`, `PauseSettingsModal`, `EndingModal`).

## Implemented Feature Checklist
- [x] Main Menu over live 3D Vantara City camera flyover + Continue / New Game / Settings
- [x] Opening Cinematic introducing MNEMOS & The Eclipse with Skip control
- [x] Playable 3rd-person protagonist (walk, sprint, jump with coyote/buffering, crouch, parkour vaulting, gait-synced limb animation, 3 live outfits)
- [x] All 7 explorable Vantara City regions (Central, Old Quarter, Industrial, Residential, Research Sector, Outer Wilderness, Underground Network)
- [x] Continuous Day/Night Cycle & Weather Transitions (clear, overcast, rain, eclipse storm)
- [x] Drivable Civilian Vehicles (3 parked EVs + autonomous traffic cruisers) with entry/exit, boost, speedometer, and non-graphic hull integrity
- [x] Stealth & Action systems (crouch noise/visibility reduction, acoustic hiding alcoves, Acoustic Pulse Disruptor `[F]` with hitstop & stun, 3 distinct enemy archetypes with windup telegraphs)
- [x] 8 Significant NPCs with patrol routes, faction identities, and branching moral dialogues
- [x] Complete Chapter 1 playable narrative arc (4 main missions, 6 playable side missions, 2 frequency calibration puzzles, Investigation Board clue linking & memory reconstruction, 30 collectible world secrets, and 3 playable endings)
- [x] Interactive World Map (`M`) with zoom, pan, region discovery, mission markers, custom waypoints, and fast travel
- [x] IndexedDB Save/Load system (Autosave + 3 manual slots) surviving browser reload
- [x] Adaptive Web Audio API music, ambience, and SFX with 4 independent volume sliders
- [x] Graphics presets (Low/Medium/High/Ultra), resolution scale, shadows toggle, key remapping, and accessibility options
