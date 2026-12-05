# Tuning job time

How long things take will keep changing as the game matures. This page says where the numbers are, how
to measure them, and what to check after changing them.

## The target

Turns are weekly, so **a one-off job should mostly be done inside the week it's ordered** (DESIGN §7.5).
Watching should look right too: at Slow, a crew walks at a believable pace on screen.

## The knobs

All in `prototype/src/sim/util.ts`, in the section headed **time: how long things take**, except the
playback speeds.

| What | Where | Now |
|---|---|---|
| Base work days for each job | `work` in the `JOBS` table | recruit 3, sign-up 4, intimidate 2… |
| Hours in a day (the smallest step) | `HOURS` | 24 |
| Streets an hour on foot, by car, by a mechanic's car | `WALK`, `DRIVE`, `DRIVE_TUNED` | 1, 2, 3 |
| A day off per this many points of the squad's key stat above 5 | `SKILL_STEP` | 2 |
| Quiet / loud approach | `QUIET_DAYS`, `LOUD_DAYS` | +1, −1 |
| Off our turf; a hot block; a cautious runner on risky work | `OFF_TURF_DAYS`, `HOT_DAYS`, `CAUTIOUS_DAYS` | +2, +1, +2 |
| Door to door on a block: each home, each shop | `HOME_DOOR_DAYS`, `SHOP_DOOR_DAYS` | 1, 3 |
| A runner finding someone with new orders | `RUNNER_DAYS` (plus the walk) | 1 |
| The report's target | `JOB_TARGET_DAYS` | 7 |
| Playback: milliseconds an hour takes at Slow, Normal, Fast | `SPEEDS` in `src/ui/main.ts` | 800, 150, 50 |

The formulas that use them are `workDays()`, `doorDays()` and `adjustDays()` in `engine.ts`. Add a new
modifier there as a named constant in the same util section, not as a bare number.

## Measuring

```
npm run jobtime            # our jobs over 30 seeded autopilot games
npm run jobtime -- 100     # more games
npm run jobtime -- --all   # every family
```

Per kind of job it prints how many finished and how many never did, then the average days spent
**waiting** (on the list before a squad is free), **walking** and **working**, the **total**, the 90th
percentile, and the share **in time** (within `JOB_TARGET_DAYS`). Jobs finishing in time less than half
the time are flagged as slow. Look at which column is big before turning a knob: a long wait means too
few hands or too many orders, not a slow job.

## After changing a knob

1. `npm run jobtime` before and after.
2. `npm run sim -- 300`: faster jobs mean more done in a month, which shifts the result. If the shift is
   only in how much everyone gets done, move `WIN_SCORE` and `DRAW_SCORE` (in `engine.ts`) to the new
   30th and 70th percentiles of the autopilot's year-end score, which `npm run sim -- 300 --scores`
   prints, and say so in the commit.
3. Watch a week at Slow in the browser if pace or `SPEEDS` changed.
4. Note the change in DESIGN's decisions log if it changes the design, not just a number.
