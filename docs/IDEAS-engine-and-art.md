# Engine and art: grilling notes

Answers from the engine-and-art grilling session (2026-12-02), idea by idea. The decisions are folded into
[DESIGN.md](DESIGN.md) (§13.2 art direction, §15 engineering notes, the decisions log and the open
questions); this file keeps the reasoning.

A style board drawn for the session sketches one street corner in six styles:
<https://claude.ai/artifact/7aMdBHgNb4WfnBvV2w5n9V> (private to the owner unless shared).

## Who, where, how

- **PC on Steam first.** Mouse and keyboard. Mac and Linux if the engine makes them cheap; consoles and
  tablets later, if at all.
- **The team is the designer and Claude; no artist yet.** Art has to be something a small team can buy,
  generate in code, or commission once and reuse.
- **3D models under a fixed isometric camera**, not hand-drawn sprites: lighting, day and night, zoom and
  quarter turns come almost free, and a modular kit recombines cheaply.

## The look

- **Pre-rendered '90s isometric** leads: a busy daytime diorama of small, detailed brick buildings,
  awnings, pavements, crowds and traffic, in muted, realistic colours. The look of that era's city and
  management games, rebuilt our own way with our own models; not the art of any one game (and nothing from
  the original *Gangsters*).
- **Nights turn noir.** A full day and night cycle: days are the warm, busy diorama; at night the palette
  drains toward noir, with lit windows, streetlamps and headlights. Crime and the Hays Code staging
  (shadows on blinds, muzzle flashes) live in the dark.
- Other styles considered: pulp illustration, film noir throughout, Art Deco poster, painterly realism,
  clean-line comic. Noir survives as the night palette.

## Where the art comes from

- **Bought modular kits, restyled** with our own palette, materials and post-processing, so the game
  doesn't look like everyone else's use of the same kit.
- **Procedural, in code:** buildings assembled from rules (floors, fronts, signs, windows, awnings), as the
  prototype already does with boxes. Unlimited variety, consistent, cheap.
- **An artist, later,** for what sells the game: key art, the Steam capsule, the portrait kit, a style
  guide. Commissioned once the look is proven.
- Not chosen: AI-generated art (consistency, disclosure and player reception).

## Faces

- **Portraits generated from a kit of parts:** layered faces, hair, hats, scars, clothes and ages, drawn
  once by an artist and combined per character, aging over the run. Thousands of distinct faces from one
  commission; fits "everyone is a character" (§6.7).

## People on the streets

- The city will hold thousands of people just from its buildings. **Most are cheap shells** (a name, a
  home, a job, a few numbers) and are **promoted to full characters** (traits, opinions, memories) the
  moment they matter: their shop is signed up, they're targeted, they ask a favour, they're caught in a
  fight, they're hired. The ambient crowd on the street draws from them, with density and mood from the
  street's wealth, heat and the hour.

## The camera and the map on the desk

- **Fixed angle, smooth zoom, 90° turns.** Classic isometric readability; quarter turns to see behind
  tall buildings.
- **One continuous zoom from the pavement to the desk:**
  1. **Street:** hoods, cars, doorways; staged scenes.
  2. **Ward:** blocks, fronts, crews.
  3. **High over the city:** headcanon is a plane overhead, but it could equally be a finer-scale paper
     map. The spike decides which reads better.
  4. **The desk:** the boss's city map on his desk. Zooming out, the 3D city flattens and fades into the
     paper, lined up exactly; no cut.
- **The desk map has a paper look and modern clarity:** paper texture and period type, but clean icons
  and fills for territory, people and state, so it stays readable. The map modes are its overlays.
- **Plan on the desk, watch in the city.** Orders, the map modes, the desk of notices and the people list
  live on the desk map; the 3D city is where the month plays out and where you spot clues. Ordering from
  the city still works.
- One desk level for now (the city). A regional map above it can come with later ages.

## Sound

- **Period recordings plus a little original music:** 1920s jazz, blues and dance-band records that have
  entered the public domain, played on the office gramophone or radio, plus a few original cues for
  tension and the newspaper. Check each recording's rights.

## The engine: decided by a spike

The simulation is TypeScript (deterministic, tested, about 4,000 lines); that's the biggest asset whatever
the engine. Three candidates build the same small slice:

- **TypeScript + Babylon.js** (keeps the sim and an HTML UI; a desktop wrapper for Steam),
- **Godot 4** (the sim ported to C# or GDScript for the test),
- **Unity** (the sim ported to C#).

**The slice:** two or three blocks of procedural, '90s-style buildings from a bought kit; day to night
with lit windows; the four zoom levels down to the desk map; quarter turns; a crowd of thousands of
shells with a few promoted characters; one ledger or newspaper screen; a Steam build.

**What decides it:**

- **The look:** the style holds up at every zoom, day and night.
- **Scale and speed:** thousands of people and a whole city, smooth on an ordinary laptop.
- **Working speed:** how fast the designer and Claude build and change things, sim and tests included.
- **UI and shipping:** the paper screens look right; it packages for Steam (saves, achievements, Mac).
