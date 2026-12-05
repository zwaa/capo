# Capo: vertical slice (v2)

The playable prototype of [Capo](../docs/DESIGN.md), scoped as in §17 of the design doc:
four wards (36 blocks, about 216 places), two rival families (the established Calloway Outfit in the Second Ward, and Ned Hollis's smaller gang in the Fourth), and **January to June 1927, a week at a time, starting from nothing**.

v1 (three lieutenants, one order each) taught us that one order a month is too limiting and that the
tutorial should build the family up from scratch. v2 is rebuilt around that.

## What's in it

- **Start from nothing.** The boss, two cousins (Vito and Carlo), two pistols, $300 and a rented room. No lieutenants, no property.
- **Named hoods.** Every hood has a name, often a nickname, four stats, up to two traits, a line of history and experience. Each job takes the free hands best suited to it, and the squad's stats decide how it goes. Hoods grow with work, get wounded, jailed or killed by name, and the newspaper names them.
- **Lieutenants are promoted, not hired,** and can be demoted. Nobody walks in off the street: a **Recruit** job sends someone to a recruiting ground (the docks, the gym, the church, the rail yard, the courthouse steps) to meet a few named men, and you take on any of them. The ground shapes who turns up; a block that likes you sends more, and better. Hoods can be let go.
- **Branches and job lists.** Eight branches in four areas (Muscle, Property, Vice, Fixing), each run by the boss or a lieutenant (up to three each). Every person ranks the jobs across their branches in one list; hands are the capacity, and the orders screen shows roughly which days each job takes. Idle hoods follow a standing order: rest, watch our turf, or drum up business.
- **Orders from the map.** Click a shop, a home, a block or a person for the orders that make sense there; each goes on the list of whoever runs that branch.
- **The orders screen has tabs:** Desk (telegrams, word from the street, trouble at home), Ledger (last week's books, the month week by week, the month in numbers, month by month), Family (a one-line card per person, opened to edit their jobs and crew; Finding men: the recruiting grounds, how far each is and how its block feels about you), Streets (people who matter), Business (meetings and supplies) and Rivals. Badges show what needs you; Begin the month stays pinned.
- **Protection, homes and blocks.** Shops pay protection, homes pay a little, and one job signs up a whole block door to door. Doors nobody collects from stop paying. Taking a door from Calloway is a contest of pressure, with fists if his men are about; he escalates slowly, as anger builds.
- **Property and vice.** Owned buildings hold a back room (speakeasy, gambling den or still) and a telephone. Hoods, pistols (lieutenants need them too), cars and liquor are counted.
- **Local heat.** Heat sits on the block where things happen, shared by everyone with business there: raids on rackets, slower jobs, arrests. HQ heat is about the family itself, and too much brings a raid on HQ. The captain cools HQ; paying off the beat cools one block.
- **Fear and goodwill live in people.** Every shopkeeper and household feels fear and goodwill toward each family; a block's mood is the average of its doors. How you sign up, lean, fight and give moves them, from one person to the whole ward. A stance on each of your blocks (Generous, Firm, Iron fist) and three jobs (Charity, Intimidation, Bad-mouth them) work them. They decide how easy doors are to take and hold, how long they keep paying, whether anyone talks to the police, tip-offs and recruits.
- **Map modes:** Turf, Wealth, Income, Heat, Mood and Reach (M cycles them), colouring whole blocks with holdings outlined, and more detail up close.
- **Anyone can be a target.** Warn, rough up or hit anyone: Calloway's people, the patrolman, the beat cop, the captain, the reporter (all named afresh each run), any shop's owner, and your own people. Who they are sets the price, and everyone round them reacts. **People who matter** lists the troublemakers first, with why.
- **Weekly turns.** Each turn is a week: read the paper, give orders, watch seven days. Jobs keep their progress from week to week. Money settles every week (prices are per week: a shop pays $25 to $50, a hood draws $8); mood, the cooling of heat and patience settle at the end of each four-week month. Twenty-four weeks in all.
- **A city of four wards.** The First to Fourth Wards, two by two, each three blocks a side. You start in the middle of the First; Calloway is established around his warehouse in the Second, next door, and Hollis runs numbers out of a laundry in the Fourth. Each rival fights you, not the other; Hollis keeps to himself until you work his doorstep. Calloway is blue on the map, Hollis plum.
- **A river and civic buildings.** The river runs between the north and south wards with a jog at the middle; it can only be crossed at the Wexford Street and Pike Street bridges, so a crew across the water takes the long way round. Civic buildings stand on their own lots and can't be bought or signed up: Police Headquarters (the captain), a station house in each ward (rackets near one are raided more), the courthouse, City Hall, the Evening Ledger (the reporter), St. Brendan's (charity nearby goes further), Mercy Hospital (crews living nearby mend in a week), the docks, a gym and the rail yard. Hover one to see what it does. Blocks are named by street and cross street ("the Canal Street block at Hale"). Drag the map to move it, scroll or pinch to zoom; City backs out to the whole map.
- **Living streets.** While a week plays, hoods walk the roads as small figures: squads in a loose file, collectors door to door, guards pacing, patrols on their beat, Calloway's crews where you can see them. Passers-by and cars are scenery. Time passes hour by hour and a crew walks a street an hour, so a walk across a ward takes hours and a job's length is mostly its work. Slow speed (a little over two minutes a week) shows them walking at a believable pace.
- **Paper, telegrams, ledger.** The Morning Edition carries only the news. Each week's notices (facts, never instructions) arrive as telegrams on the desk and on the map, and the numbers live in the ledger. A **consigliere** reads it for you, and adds his view to the big decisions.
- **Cards from the situation.** Decisions come from what's happening: a squeezed shopkeeper's offer, a favour asked by a block that likes you, a petition on one that resents you, a reporter, the beat cop wanting more, a sit-down with Calloway (a truce over a block). Alarms have answers that fit (guard it, warn the owner, the lawyer, the families). People remember: the patrolman's envelope rises, a hood you bailed out takes the fall, a shopkeeper you roughed up comes back.
- **Specialists:** consigliere, recruiter, armourer, mechanic and lawyer. Nothing is locked without one.
- **Lessons** (switch off any time): work the street, hand it to Sal, buy a building, open a back room, Calloway notices, fix the police, hire a specialist, ambition. Lessons finish on progress, not on the calendar, and three of them bring an experienced hood asking for work, ready to promote.
- **Also:** the watch phase with telegram decisions, Change of Plans (your own list changes at once; lieutenants hear by telephone or wait for a runner), the Morning Edition and the Wire, fog of war, ambition, demands and betrayal, and a rival AI that uses the same job lists and rules.

**How the year is judged:** on what you built (buildings, rackets and paying shops and homes, plus some of your cash), not on beating the rivals outright. A draw needs 12,250 points and a win 14,500. Driving both rivals out of the city entirely wins at once.

Not in the slice: City Hall and elections, laundering, the doctor, brewmaster, accountant and newsman, boss succession, the roguelite layer, and isometric art.

## Running it

```sh
npm install        # also turns on the repo's git hooks
npm run dev        # play at http://localhost:5173
npm run check      # typecheck, lint, format check and tests: must pass before a commit
npm run lint:fix   # fix lint problems that can be fixed automatically
npm run format     # format everything with Prettier
npm test           # simulation tests
npm run sim -- 300 # headless balance check: an AI plays the Russo side over 300 seeds
npm run artifact   # single-file build for publishing (dist/capo.html)
```

## Layout

- `src/sim/` is the deterministic simulation, with no DOM. The same seed and the same choices always give the same game.
  - `engine.ts` covers the orders API, hand and car allocation, the day loop, fights, Change of Plans and month-end settlement.
  - `ai.ts` builds job lists for a family (each rival every week, though they plan new sign-ups only once a month; the autoplay script uses it for the Russos too).
  - `lessons.ts` holds the tutorial. `setup.ts` builds the ward and the hiring pool. `util.ts` holds branches, jobs, prices and targeting rules.
- `src/ui/` is the browser front end: `map.ts` (the ward at night) and `main.ts` (panels, telegrams, the Morning Edition).
- `scripts/autoplay.ts` is the headless balance runner.

## Balance snapshot

From `npm run sim -- 300`. The Russo side is played by a simple autopilot that takes on whoever the lessons offer, promotes its most capable hood, hands out branches and answers telegrams. It never really plans:

| Russo player                | Win | Draw | Loss |
| --------------------------- | --- | ---- | ---- |
| Autopilot, sensible answers | 2%  | 22%  | 76%  |
| Autopilot, random answers   | 4%  | 33%  | 63%  |

The autopilot is weak, so these numbers say little about a human. The thresholds need tuning from real play.
