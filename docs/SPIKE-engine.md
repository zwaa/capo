# Engine spike: plan

**Question:** which engine should the full game be built in: **TypeScript + Babylon.js**, **Godot 4** or
**Unity**? Background and the art direction it has to serve: [DESIGN.md](DESIGN.md) §13.2 and §15, and
[IDEAS-engine-and-art.md](IDEAS-engine-and-art.md).

**Method:** each engine builds the **same small slice**, from the **same inputs**, to the **same
checklist**, then we compare them on four things: the look, scale and speed, working speed, and UI and
shipping. Everything built in the spike is throwaway; only the scorecard and what we learned are kept.

## 1. The slice

The same in every engine:

1. **A ward from the real game.** Three by two blocks, read from a snapshot exported by the TypeScript
   simulation (§3): every building in its place, with its kind, holder, racket, heat and the feelings of
   its people.
2. **Procedural '90s buildings.** Each building assembled by rules from a bought modular kit: floors,
   a front (shop or home), windows, an awning, a sign, a door. Variety from the snapshot (a café front, a
   tenement), consistent style. Restyled with our own palette, materials and post-processing.
3. **Day to night.** A full cycle in about a minute: the warm daytime diorama draining to noir, with lit
   windows (more where the people like us), streetlamps and car headlights.
4. **The camera.** Fixed isometric angle, smooth zoom, 90° turns, and the **four zoom levels**: street,
   ward, high over the city, and the boss's paper map on his desk, with the 3D city flattening and fading
   into the paper as you pull back.
5. **The desk map.** Paper look, modern clarity: territory fills, pins for crews, one map mode overlay
   (heat), drawn from the same snapshot and lined up with the 3D city.
6. **Crowds.** 3,000 ambient people (cheap shells: walk, idle, enter a door) plus 200 **promoted**
   characters you can click for a name card; cars on the streets.
7. **A month replayed.** Play back an event stream from the sim (§3): a crew walks to a door and signs it
   up, a fight happens off screen (muzzle flashes behind a window, a car speeding away), a raid shuts a
   speakeasy. Proves the city can show the sim's month.
8. **One paper screen.** The Morning Edition (masthead, stories, the ledger) at the quality of the
   prototype's HTML version: period type, crisp text, scrolling, readable on a laptop.
9. **A Steam build.** A Windows build that runs through Steam (using Valve's test app, Spacewar, so no fee
   is needed yet) with a save file, one achievement, and a Mac build if the engine makes it easy.

## 2. Shared inputs (phase 0, before any engine)

- **The asset kit.** One modular low-poly urban kit, bought once and used in all three engines. It must
  ship as glTF or FBX, have a licence that allows use in a commercial game in any engine, and include
  building parts (walls, windows, doors, awnings, roofs), street props (lamps, hydrants, signs) and a few
  period-ish cars and people (or we use simple stand-ins for people). **You buy it**; I'll draw up a short
  list of candidates for you to pick from.
- **The building rules.** A small, engine-neutral spec (JSON) for assembling a building from kit parts:
  floor count from the building, front from its kind, window and awning variants, sign text. Written once,
  read by all three.
- **The snapshot exporter.** A script in `prototype/scripts/` that plays a seeded game to month 6 and
  writes `ward.json` (buildings, blocks, holders, heat, feelings, people with positions) and `month.json`
  (the month's events with days and places). The engines read these; none of them needs the real sim to
  pass the slice.
- **The paper screen content.** That month's newspaper, exported as JSON from the same game.
- **A reference machine.** One ordinary laptop (integrated graphics) that every build is timed on. Yours,
  probably.

## 3. The simulation question

The engine has to run the real simulation eventually. Each engine gets one extra task: **run the actual
TypeScript sim inside it**, start a game and play a month headless, and report the result. That shows the
real cost of choosing it:

| Engine | How the sim would run | What the task measures |
|---|---|---|
| Babylon.js | As it is: the same TypeScript, imported directly | Nothing to port; checks the desktop wrapper (Electron or Tauri) |
| Godot 4 | An embedded JavaScript runtime (a GDExtension), or a C# port | Whether embedding works and how fast; or, from a port of one module, an estimate for porting it all |
| Unity | An embedded JavaScript engine (e.g. Jint or ClearScript), or a C# port | As for Godot |

A port means two copies of the rules to keep in step (or a full rewrite and new tests), so this task
matters as much as the look.

## 4. Order and timebox

Each phase is a few working sessions. Babylon goes first because it's closest to what exists; it also
sets the bar the others must beat.

| Phase | What | Timebox | Where |
|---|---|---|---|
| 0 | Shared inputs: kit chosen and bought, building rules, snapshot exporter, newspaper export | 2 days | Here |
| 1 | Babylon.js slice, items 1–9, plus the sim task | 4 days | Here (Steam build on your machine) |
| 2 | Godot 4 slice, items 1–9, plus the sim task | 5 days | Mostly here (headless Godot); the editor on your machine |
| 3 | Unity slice, items 1–9, plus the sim task | 5 days | Your machine (Unity can't run in this container) |
| 4 | Scorecard, decision, write-up in DESIGN.md | 1 day | Here |

If an engine is clearly out after two days (it can't hold the look, or can't run 3,000 people), we stop
it early and say why.

## 5. The scorecard

Scored 1–5 per item, per engine, with notes and evidence (screenshots, numbers, times).

**The look** (side-by-side screenshots at each zoom level, day and night, judged by you)

- The '90s daytime diorama: does it read as that style, with our kit restyled?
- Night: does it turn noir convincingly?
- The zoom into the desk map: smooth, lined up, legible?

**Scale and speed** (measured on the reference machine)

- Frame rate at ward zoom with 3,000 people and 200 promoted: target 60 fps, floor 30 fps.
- Frame rate at the high zoom with the whole slice visible: target 60, floor 30.
- Load time, memory, and build size.
- Extrapolated to a full city (about 10 times the slice): does it still fit?

**Working speed** (logged during each phase)

- Time to do the same five change requests in each engine, near the end of its phase:
  1. Add a new building front (a barber's) to the rules.
  2. Add a second map-mode overlay (fear and goodwill) to the desk map.
  3. Make night darker and the windows warmer.
  4. Show a new sim event in the city (a charity delivery on a block).
  5. Change the newspaper's layout (two stories side by side).
- The edit-to-see loop: how long from a code change to seeing it.
- Tests: can the sim's tests still run as they do now, in CI?
- How much of the work Claude could do without your hands in an editor.

**UI and shipping**

- The paper screen: type quality, layout effort, how it compares with HTML.
- Steam: the build, the overlay, a save, an achievement; the Mac build.
- The sim task (§3): it runs, or the port estimate.
- Licence and business terms.

**Weighting:** the look and the sim question are decisive; a clear loss on either rules an engine out.
The rest decides between the survivors.

## 6. What I need from you

- **Pick and buy the asset kit** from the short list I'll prepare in phase 0.
- **Your laptop as the reference machine:** run each build and the timings.
- **Install Godot 4 and Unity** on that machine for phases 2 and 3. Unity's phase runs there, with Claude
  Code on your machine or this session connected to it.
- **A Steam account** to run builds with Valve's Spacewar test app. A Steamworks partner account (with its
  fee) isn't needed until we choose the engine.
- **Your judgement on the look**, from the side-by-side screenshots.

## 7. Where the code lives

- Each engine in its own throwaway branch: `feature/spike-babylon`, `feature/spike-godot`,
  `feature/spike-unity`, each with its code under `spikes/<engine>/`. They are never merged into `develop`.
- Shared inputs (the exporter, the building rules, the kit list) on `feature/spike-inputs`, merged into
  `develop` since the exporter is useful whatever happens.
- The scorecard and the decision go into this file and DESIGN.md (§15, open question 7, the decisions
  log).
