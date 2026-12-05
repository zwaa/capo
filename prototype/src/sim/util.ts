import type {
  Branch,
  Building,
  FamilyId,
  GameState,
  Hood,
  IdleOrder,
  Job,
  JobKind,
  Person,
  SpecialistKind,
  Mood,
  Stance,
  Figure,
  FigureRole,
  Place,
  PlaceKind,
} from './types';

export const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];
/** A month is four weeks: you give orders each week, and the books settle at month end. */
export const WEEK = 7;
export const WEEKS = 4;
export const DAYS = WEEK * WEEKS;

// ---------------------------------------------------------------- time: how long things take
// Every number that sets how long a job takes is here, plus each job's base days (`work` in JOBS below).
// Target: a one-off job should mostly be done inside the week it's ordered (DESIGN §7.5).
// Measure after changing any of them: `npm run jobtime` (see docs/TUNING.md).

/** Hours in a day: the smallest step. Crews move hour by hour; work is counted in days. */
export const HOURS = 24;
/** Streets an hour: on foot, by car, and by a car a mechanic looks after. */
export const WALK = 1;
export const DRIVE = 2;
export const DRIVE_TUNED = 3;
/** A job's work days: its base (`work` in JOBS), less a day for every SKILL_STEP points of the squad's key stat above 5 (more below)... */
export const SKILL_STEP = 2;
/** ...plus these: a quiet approach takes longer, a loud one less; off our turf nobody knows us; a hot block is wary; a cautious runner dawdles on risky work. */
export const QUIET_DAYS = 1;
export const LOUD_DAYS = -1;
export const OFF_TURF_DAYS = 2;
export const HOT_DAYS = 1;
export const CAUTIOUS_DAYS = 2;
/** Door to door on a block: base days at each home and each shop (then adjusted as above). */
export const HOME_DOOR_DAYS = 1;
export const SHOP_DOOR_DAYS = 3;
/** A runner with new orders: a day to find someone on the street, plus the walk to them. */
export const RUNNER_DAYS = 1;
/** One-off jobs should mostly finish within this many days of being ordered (the report's target). */
export const JOB_TARGET_DAYS = WEEK;

/** How many streets an hour a squad covers. */
export const pace = (s: GameState, f: FamilyId, car: boolean) => (car ? (has(s, f, 'mechanic') ? DRIVE_TUNED : DRIVE) : WALK);
/** Days (fractional) a walk or a drive takes. */
export const travelDays = (s: GameState, f: FamilyId, a: { x: number; y: number }, b: { x: number; y: number }, car = false) =>
  travel(s, a, b) / (pace(s, f, car) * HOURS);
export const LT_CAP = 6;
export const MAX_BRANCHES = 3;

export function monthName(m: number): string {
  return `${MONTHS[m % 12]} ${1927 + Math.floor(m / 12)}`;
}

/** Which week of the month we're giving orders for (0-based): the weeks already played this month. */
export const weekOf = (s: GameState): number => (s.run ? s.run.weeksDone : 0);
/** Weeks since the game began, counting this one from 1. */
export const weekNo = (s: GameState): number => s.month * WEEKS + weekOf(s) + 1;
/** "the week of March 8, 1927". */
export function weekName(s: GameState): string {
  return `the week of ${MONTHS[s.month % 12]} ${weekOf(s) * WEEK + 1}, ${1927 + Math.floor(s.month / 12)}`;
}
/** "Week of March 8": the k-th week (1-based) of a month. */
export function weekDate(month: number, k: number): string {
  return `Week of ${MONTHS[month % 12]} ${(k - 1) * WEEK + 1}`;
}
/** Orders can change: before a month starts, or at a week's end. */
export const atOrders = (s: GameState): boolean => !s.run || s.run.paused;

/** Street names by map row (setup.ts uses the same list for addresses). */
export const STREET_NAMES = [
  'Kessler Street',
  'Canal Street',
  'Orchard Avenue',
  'Foundry Row',
  'Larkin Street',
  'Mercer Avenue',
  'Tallow Lane',
  'Dock Road',
];
/** The cross streets, by block column, west to east: a block is "Canal Street at Hale". */
export const CROSS_STREETS = ['Hale', 'Bishop', 'Wexford', 'Garnet', 'Sutter', 'Pike', 'Quarry', 'Lowell'];
/** A ward is this many blocks a side; the city is a few wards. */
export const WARD_BLOCKS = 3;
const WARD_NAMES = ['First', 'Second', 'Third', 'Fourth', 'Fifth', 'Sixth', 'Seventh', 'Eighth', 'Ninth'];

/** Every family, the player's first; the rivals are run by the family AI. */
export const FAMILIES: FamilyId[] = ['player', 'rival', 'hollis'];
export const RIVALS: FamilyId[] = ['rival', 'hollis'];
export const isRival = (f: FamilyId | null | undefined) => !!f && f !== 'player';
/** Who a family is at odds with: we're at odds with every rival; each rival with us. The rivals keep out of each other's way, for now. */
export const foesOf = (f: FamilyId): FamilyId[] => (f === 'player' ? RIVALS : ['player']);
/** What our people call an outfit: its boss's surname. */
export const outfit = (s: GameState, f: FamilyId) => s.families[f].short;
export const dist = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);

// ---------------------------------------------------------------- the river

/**
 * The river runs along the road between the north and south wards, west to the middle of the city,
 * jogs south down the middle road for a block, and runs on east a block lower. Two bridges cross it.
 * (Fixed for now; it could be drawn afresh each game later.)
 */
const RIVER_WEST_ROW = 9;
const RIVER_EAST_ROW = 12;
const RIVER_COL = 12;
export const BRIDGES: { x: number; y: number; name: string }[] = [
  { x: 8, y: RIVER_WEST_ROW, name: 'the Wexford Street bridge' },
  { x: 16, y: RIVER_EAST_ROW, name: 'the Pike Street bridge' },
];
export const isBridge = (x: number, y: number) => BRIDGES.some((b) => b.x === x && b.y === y);
/** River tiles, bridges included. */
export const isRiver = (x: number, y: number) =>
  (y === RIVER_WEST_ROW && x <= RIVER_COL) ||
  (x === RIVER_COL && y >= RIVER_WEST_ROW && y <= RIVER_EAST_ROW) ||
  (y === RIVER_EAST_ROW && x >= RIVER_COL);
/** Which side of the river a dry tile is on. */
export const southBank = (x: number, y: number) => (x < RIVER_COL ? y > RIVER_WEST_ROW : y > RIVER_EAST_ROW);
const passable = (x: number, y: number) => !isRiver(x, y) || isBridge(x, y);

/** Days on foot from everywhere to one spot, by the shortest way round (over a bridge if need be). Cached: the city's shape doesn't change. */
const fields = new Map<string, Int16Array>();
function field(s: GameState, to: { x: number; y: number }): Int16Array {
  const key = `${s.width}x${s.height}:${to.x},${to.y}`;
  const hit = fields.get(key);
  if (hit) return hit;
  const W = s.width;
  const f = new Int16Array(W * s.height).fill(-1);
  const q = [to.y * W + to.x];
  f[q[0]] = 0;
  for (let i = 0; i < q.length; i++) {
    const x = q[i] % W;
    const y = Math.floor(q[i] / W);
    for (const [nx, ny] of [
      [x + 1, y],
      [x - 1, y],
      [x, y + 1],
      [x, y - 1],
    ]) {
      if (nx < 0 || ny < 0 || nx >= W || ny >= s.height || f[ny * W + nx] >= 0 || !passable(nx, ny)) continue;
      f[ny * W + nx] = f[q[i]] + 1;
      q.push(ny * W + nx);
    }
  }
  fields.set(key, f);
  return f;
}
/** How far apart two places are on foot: the way round, over a bridge if the river's between them. */
export function travel(s: GameState, a: { x: number; y: number }, b: { x: number; y: number }): number {
  const d = field(s, b)[a.y * s.width + a.x];
  return d >= 0 ? d : dist(a, b);
}
/** One step from a towards b along the shortest way (across first, then up or down, as people did before the river). */
export function stepTo(s: GameState, a: { x: number; y: number }, b: { x: number; y: number }): { x: number; y: number } {
  if (a.x === b.x && a.y === b.y) return a;
  const f = field(s, b);
  const here = f[a.y * s.width + a.x];
  const sx = Math.sign(b.x - a.x);
  const sy = Math.sign(b.y - a.y);
  const tries = [
    { x: a.x + sx, y: a.y },
    { x: a.x, y: a.y + sy },
    { x: a.x + 1, y: a.y },
    { x: a.x - 1, y: a.y },
    { x: a.x, y: a.y + 1 },
    { x: a.x, y: a.y - 1 },
  ].filter((p) => (p.x !== a.x || p.y !== a.y) && p.x >= 0 && p.y >= 0 && p.x < s.width && p.y < s.height);
  if (here > 0) for (const p of tries) if (f[p.y * s.width + p.x] === here - 1) return p;
  // Somewhere the paths don't reach (shouldn't happen): straight there, as before.
  return sx ? { x: a.x + sx, y: a.y } : { x: a.x, y: a.y + sy };
}

/** Recruiting grounds: who turns up there. */
export const GROUNDS: Partial<Record<PlaceKind, { who: string }>> = {
  docks: { who: 'dockhands: muscle' },
  gym: { who: 'fighters: muscle and nerve' },
  church: { who: 'parish boys: loyal, and they can talk' },
  railyard: { who: 'drivers and brakemen: nerve' },
  courthouse: { who: 'men out of the cells: seasoned, and known to the police' },
};
export const place = (s: GameState, id: string | null) => (id ? s.places.find((c) => c.id === id) : undefined);

/** The civic place of a kind nearest a spot (or the first, with no spot). */
export function placeOf(s: GameState, kind: PlaceKind, near?: { x: number; y: number }): Place | undefined {
  const xs = s.places.filter((p) => p.kind === kind);
  return near ? xs.sort((a, b) => travel(s, a, near) - travel(s, b, near))[0] : xs[0];
}
/** Whether a spot is within reach of a civic place of a kind. */
export const nearPlace = (s: GameState, kind: PlaceKind, at: { x: number; y: number }, reach: number) =>
  s.places.some((p) => p.kind === kind && travel(s, p, at) <= reach);

export const building = (s: GameState, id: string | null) => (id ? s.buildings.find((b) => b.id === id) : undefined);
export const person = (s: GameState, id: string | null) => (id ? s.people.find((p) => p.id === id) : undefined);
export const bossOf = (s: GameState, f: FamilyId) => person(s, s.families[f].bossId)!;

/** Everyone still in the family (including wounded and jailed). */
export const members = (s: GameState, f: FamilyId) =>
  s.people.filter((p) => p.family === f && p.status !== 'dead' && p.status !== 'defected');
export const active = (s: GameState, f: FamilyId) => s.people.filter((p) => p.family === f && p.status === 'active');
export const lieutenants = (s: GameState, f: FamilyId) => members(s, f).filter((p) => p.role === 'lt');

export const owned = (s: GameState, f: FamilyId) => s.buildings.filter((b) => b.owner === f);
export const protectedBy = (s: GameState, f: FamilyId) => s.buildings.filter((b) => b.protectedBy === f && b.owner === null);
export const rackets = (s: GameState, f: FamilyId, r?: string) => owned(s, f).filter((b) => b.racket && (!r || b.racket === r));
export const isHome = (b: Building) => b.kind === 'home';
/** Protected shops (not homes). */
export const protectedShops = (s: GameState, f: FamilyId) => protectedBy(s, f).filter((b) => !isHome(b));
export const protectedHomes = (s: GameState, f: FamilyId) => protectedBy(s, f).filter(isHome);
/** A collector gets round five shops a week, or ten homes (they pay less and sit close together). */
export const HOME_STOP = 0.5;
export const stopsOf = (bs: Building[]) => bs.reduce((n, b) => n + (isHome(b) ? HOME_STOP : 1), 0);

// ---------------------------------------------------------------- standing orders for idle hoods

export const IDLE_ORDERS: Record<IdleOrder, { label: string; doing: string; hint: string }> = {
  rest: { label: 'Rest', doing: 'resting', hint: 'Idle hoods stay home.' },
  patrol: {
    label: 'Watch our turf',
    doing: 'watching our turf',
    hint: 'Idle hoods walk the beat and pile in when anything we hold nearby is hit, nearly as good as guards.',
  },
  canvass: {
    label: 'Drum up business',
    doing: 'drumming up business',
    hint: 'Idle hoods quietly sign up homes next to our turf that pay nobody, one door at a time. No rough stuff: a no is a no until next month. Shops still need a proper sign-up.',
  },
};
/** How far from where they work patrolling hoods will run to a fight, and how well they do when they get there. */
export const PATROL_REACH = 4;
export const PATROL_FORCE = 0.8;

/** A person's hoods with nothing to do right now: fit, and on no job that's running. */
export function idleHoods(s: GameState, p: Person): Hood[] {
  const busy = new Set(p.jobs.filter((j) => !j.done && !j.stalled).flatMap((j) => j.squad));
  return ready(s, p).filter((h) => !busy.has(h.id));
}

// ---------------------------------------------------------------- blocks

// The ward is a grid of city blocks between the roads (roads run every 4 tiles
// across and every 3 down). A block is a target in its own right: "sign up the
// Canal Street block" sends a crew door to door.

export const BLOCK_W = 4;
export const BLOCK_H = 3;
export const blockId = (at: { x: number; y: number }) => `blk${Math.floor(at.x / BLOCK_W)}-${Math.floor(at.y / BLOCK_H)}`;
export const isBlockId = (id: string | null): id is string => !!id && /^blk\d+-\d+$/.test(id);
export function blockXY(id: string): { bx: number; by: number } {
  const [bx, by] = id.slice(3).split('-').map(Number);
  return { bx, by };
}
/** Every building (shops and homes) on a block. */
export const blockBuildings = (s: GameState, id: string) => s.buildings.filter((b) => blockId(b) === id);
export function blockName(s: GameState, id: string): string {
  const { bx, by } = blockXY(id);
  return `the ${STREET_NAMES[by % STREET_NAMES.length]} block at ${CROSS_STREETS[bx % CROSS_STREETS.length]}`;
}
/** Which ward a place or tile is in, by number (0 is the First Ward, counting across then down). */
export function wardOf(s: GameState, at: { x: number; y: number }): number {
  const across = Math.ceil(Math.ceil(s.width / BLOCK_W) / WARD_BLOCKS);
  return Math.floor(Math.floor(at.y / BLOCK_H) / WARD_BLOCKS) * across + Math.floor(Math.floor(at.x / BLOCK_W) / WARD_BLOCKS);
}
export const wardName = (n: number) => `the ${WARD_NAMES[n] ?? `${n + 1}th`} Ward`;
/** The middle of a block's lots, for drawing and travel. */
export function blockCentre(s: GameState, id: string): { x: number; y: number } {
  const bs = blockBuildings(s, id);
  if (!bs.length) return { x: 0, y: 0 };
  const xs = bs.map((b) => b.x);
  const ys = bs.map((b) => b.y);
  return { x: Math.round((Math.min(...xs) + Math.max(...xs)) / 2), y: Math.round((Math.min(...ys) + Math.max(...ys)) / 2) };
}
/** Buildings on a block that pay nobody. */
export const blockFree = (s: GameState, id: string) => blockBuildings(s, id).filter((b) => !b.owner && !b.protectedBy);
/** ...and that haven't turned us away this month: what a block sign-up works through. */
export const blockOpen = (s: GameState, id: string) => blockFree(s, id).filter((b) => !b.refused);
export function allBlocks(s: GameState): string[] {
  return [...new Set(s.buildings.map((b) => blockId(b)))].sort();
}
/** Blocks that share a street with this one (no diagonals). */
export function nextBlocks(s: GameState, id: string): string[] {
  const { bx, by } = blockXY(id);
  const all = allBlocks(s);
  return [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ]
    .map(([dx, dy]) => `blk${bx + dx}-${by + dy}`)
    .filter((n) => all.includes(n));
}

// Heat. Block heat is police on the beat: shared by everyone with business on the block, whoever
// started it. HQ heat (Family.heat) is what's about the family rather than a place.
/** Jobs on a block at least this hot take a day longer: patrols on every corner. */
export const SLOW_HEAT = 40;
/** Each month a block cools this much, and passes this share of any difference to the blocks around it. */
export const BLOCK_COOL = 3;
export const HEAT_SPREAD = 0.1;
/** A racket is raided on any given day with chance (block heat) / RAID_ODDS (halved with the captain paid). */
export const RAID_ODDS = 2500;
/** Above this HQ heat, a raid on HQ becomes possible: daily chance (HQ heat - line) / HQ_RAID_ODDS, once a month at most. */
export const HQ_RAID_FROM = 40;
export const HQ_RAID_ODDS = 2000;
/** An HQ raid seizes this share of the cash in hand, up to a cap. */
export const HQ_SEIZE = 0.25;
export const HQ_SEIZE_MAX = 1500;
// Fear and goodwill: two dials per block per family, 0-100 each.
/**
 * How someone feels about a family. Given a building (or the spot it stands on): the people there.
 * Given a block id (or an empty spot): the block, as the average of its doors.
 */
export function moodOf(s: GameState, f: FamilyId, at: { x: number; y: number } | string): Mood {
  if (typeof at === 'string') return blockMood(s, f, at);
  const b = 'feel' in at ? (at as Building) : s.buildings.find((x) => x.x === at.x && x.y === at.y);
  return b ? b.feel[f] : blockMood(s, f, blockId(at));
}
/** A block's mood: the average of how its doors feel. */
export function blockMood(s: GameState, f: FamilyId, id: string): Mood {
  const bs = blockBuildings(s, id);
  if (!bs.length) return { fear: 0, goodwill: 0 };
  const avg = (k: keyof Mood) => Math.round(bs.reduce((n, b) => n + b.feel[f][k], 0) / bs.length);
  return { fear: avg('fear'), goodwill: avg('goodwill') };
}
/** How far a change of feeling reaches: one person (and a little their neighbours), a block, or the whole ward (strongest where it happened). */
export type Spread = 'one' | 'block' | 'ward';
/** Neighbours on the block feel this share of what happens to one door; the rest of the ward this share of what makes the papers. */
export const SPILL = 0.5;
export const WARD_SHARE = 0.3;
/** A family's grip on a block, 0-1: fear and goodwill together. */
export const grip = (s: GameState, f: FamilyId, at: { x: number; y: number } | string): number => {
  const m = moodOf(s, f, at);
  return (m.fear + m.goodwill) / 200;
};
/** Our grip adds this much (at most) to sign-up odds; the holder's grip takes this much off ours when we lean on their door. */
export const GRIP_PULL = 0.3;
export const GRIP_HOLD = 0.3;
/** A dial at least this high counts: a feared or liked block keeps paying a month longer when nobody collects, each. */
export const LOYAL_MOOD = 40;
/** Months a door goes uncollected before it may stop paying: two, plus one each if the block fears or likes its holder. */
export function patience(s: GameState, f: FamilyId, b: Building): number {
  const m = moodOf(s, f, b);
  return (2 + (m.fear >= LOYAL_MOOD ? 1 : 0) + (m.goodwill >= LOYAL_MOOD ? 1 : 0)) * WEEKS;
}
/** Each month fear fades by this much, goodwill by this much, and goodwill by one for every HEAT_SOURS of block heat. */
export const FEAR_FADE = 2;
export const GOODWILL_FADE = 1;
export const HEAT_SOURS = 20;
/** Liked blocks (goodwill at least LIKED_MOOD) send recruits: one liked block adds a hood to the hiring hall, two make them better. */
export const LIKED_MOOD = 40;
/** The three jobs: what they cost and how far they move the dials. */
export const CHARITY_COST = 150;
export const CHARITY_GOODWILL = 12;
export const INTIMIDATE_FEAR = 12;
export const BADMOUTH = 10;
/** Stances on our own blocks, applied at month end. Generous costs this much per place we hold on the block. */
export const GENEROUS_COST = 10;
export const STANCES: Record<Stance, { label: string; hint: string }> = {
  generous: {
    label: 'Generous',
    hint: '$10 a month for each place we hold here: a loan forgiven, a doctor paid. Goodwill grows; fear fades a little.',
  },
  firm: { label: 'Firm', hint: 'Business as usual: fear holds steady.' },
  ironfist: { label: 'Iron fist', hint: 'Make examples. Fear grows, goodwill falls, and the block warms up.' },
};
/** Paying off the beat on a block: a weekly envelope (less with Charm), and how much it cools the block and those around it. */
export const BEAT_COST = 25;
export const BEAT_MIN = 12;
export const BEAT_COOL = 10;
export const BEAT_AROUND = 3;
/** Whether a family has the beat on this block paid off (a live job for it, not stalled). */
export function beatPaid(s: GameState, f: FamilyId, id: string): boolean {
  return members(s, f).some((p) => p.jobs.some((j) => j.kind === 'beat' && j.target === id && !j.done && !j.stalled));
}
/** Heat on the block around a spot. */
export const heatAt = (s: GameState, at: { x: number; y: number }): number => s.blockHeat[blockId(at)] ?? 0;
/** The hottest block where a family holds anything (owned or paying it). */
export function hottestHeld(s: GameState, f: FamilyId): number {
  return Math.max(0, ...s.buildings.filter((b) => holder(b) === f).map((b) => heatAt(s, b)));
}
/** The hottest block where a family has rackets (what makes paying the captain worth it). */
export function hottestRacket(s: GameState, f: FamilyId): number {
  return Math.max(0, ...s.buildings.filter((b) => b.owner === f && b.racket).map((b) => heatAt(s, b)));
}

export const cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
export const first = (p: Person) => p.name.split(' ')[0];
export const label = (p: Person) => `${first(p)} "${p.nickname}" ${p.name.split(' ').slice(1).join(' ')}`;

// ---------------------------------------------------------------- branches

export const BRANCHES: { id: Branch; area: string; label: string; stat: 'muscle' | 'brains' | 'charm'; blurb: string }[] = [
  { id: 'protection', area: 'Muscle', label: 'Protection', stat: 'muscle', blurb: 'Sign up shops and collect from them' },
  { id: 'enforcement', area: 'Muscle', label: 'Enforcement', stat: 'muscle', blurb: 'Find men, guard what we have, hit back, hit first' },
  { id: 'acquisitions', area: 'Property', label: 'Acquisitions', stat: 'brains', blurb: 'Buy buildings, or take them' },
  { id: 'fronts', area: 'Property', label: 'Fronts', stat: 'brains', blurb: 'Fit out back rooms, put in telephones' },
  { id: 'speakeasies', area: 'Vice', label: 'Speakeasies', stat: 'charm', blurb: 'Run the bars' },
  { id: 'gambling', area: 'Vice', label: 'Gambling', stat: 'brains', blurb: 'Run the dens and the numbers' },
  { id: 'bootlegging', area: 'Vice', label: 'Bootlegging', stat: 'brains', blurb: 'Run the stills and the supply run to the bars' },
  { id: 'police', area: 'Fixing', label: 'The Police', stat: 'charm', blurb: 'Keep the precinct captain sweet' },
];
export const branchInfo = (b: Branch) => BRANCHES.find((x) => x.id === b)!;

// ---------------------------------------------------------------- jobs

export type TargetRule =
  | 'none'
  | 'signup'
  | 'block'
  | 'guard'
  | 'person'
  | 'wreck'
  | 'buy'
  | 'takeover'
  | 'fitout'
  | 'phone'
  | 'beat'
  | 'area'
  | 'foeArea'
  | 'ground';

export interface JobInfo {
  branch: Branch;
  label: string;
  verb: string;
  target: TargetRule;
  ongoing: boolean;
  car: boolean;
  work: number;
  risky: boolean;
  /** The stat that matters most: the squad picker sends whoever is best at it. */
  stat: 'muscle' | 'brains' | 'nerve' | 'charm';
  hint: string;
}

export const JOBS: Record<JobKind, JobInfo> = {
  recruit: {
    branch: 'enforcement',
    label: 'Recruit',
    verb: 'Looking for men at',
    target: 'ground',
    ongoing: false,
    car: false,
    work: 3,
    risky: false,
    stat: 'charm',
    hint: 'One hood asks around a recruiting ground for a few days, then you meet a few men (two as a rule) and take on any of them, or nobody. Where you look shapes who turns up; a block that likes us sends more, and better.',
  },
  collect: {
    branch: 'protection',
    label: 'Collect protection',
    verb: 'Collecting',
    target: 'none',
    ongoing: true,
    car: false,
    work: 0,
    risky: false,
    stat: 'muscle',
    hint: 'One pair of hands per five shops. Shops nobody collects from stop paying.',
  },
  signup: {
    branch: 'protection',
    label: 'Sign up a shop',
    verb: 'Signing up',
    target: 'signup',
    ongoing: false,
    car: false,
    work: 4,
    risky: false,
    stat: 'charm',
    hint: 'One pair of hands (two if Calloway already protects it: then it is a matter of pressure, and fists if his men are about).',
  },
  block: {
    branch: 'protection',
    label: 'Sign up a block',
    verb: 'Signing up',
    target: 'block',
    ongoing: false,
    car: false,
    work: 2,
    risky: false,
    stat: 'charm',
    hint: 'Two pairs of hands go door to door: every home and shop on the block that pays nobody. Homes sign up fast and pay a little.',
  },
  guard: {
    branch: 'enforcement',
    label: 'Guard a place',
    verb: 'Guarding',
    target: 'guard',
    ongoing: true,
    car: false,
    work: 0,
    risky: false,
    stat: 'muscle',
    hint: 'Two hoods. Makes it much harder to take.',
  },
  warn: {
    branch: 'enforcement',
    label: 'Warn someone',
    verb: 'Warning',
    target: 'person',
    ongoing: false,
    car: false,
    work: 1,
    risky: false,
    stat: 'muscle',
    hint: 'One hood pays a visit and breaks a window. Most people get the message.',
  },
  rough: {
    branch: 'enforcement',
    label: 'Rough someone up',
    verb: 'Roughing up',
    target: 'person',
    ongoing: false,
    car: false,
    work: 2,
    risky: true,
    stat: 'muscle',
    hint: 'Two hoods. Laid up for a month, and they remember it. Who they are sets the heat.',
  },
  hit: {
    branch: 'enforcement',
    label: 'Hit someone',
    verb: 'Hitting',
    target: 'person',
    ongoing: false,
    car: true,
    work: 2,
    risky: true,
    stat: 'nerve',
    hint: 'Three hoods and a car. Very loud. For some people, very, very loud.',
  },
  wreck: {
    branch: 'enforcement',
    label: 'Wreck a racket',
    verb: 'Wrecking',
    target: 'wreck',
    ongoing: false,
    car: false,
    work: 2,
    risky: true,
    stat: 'muscle',
    hint: 'Three hoods. Smash a Calloway back room.',
  },
  buy: {
    branch: 'acquisitions',
    label: 'Buy a building',
    verb: 'Buying',
    target: 'buy',
    ongoing: false,
    car: false,
    work: 3,
    risky: false,
    stat: 'brains',
    hint: 'One hood and the price. Cheaper if we already protect it.',
  },
  takeover: {
    branch: 'acquisitions',
    label: 'Take over a building',
    verb: 'Taking over',
    target: 'takeover',
    ongoing: false,
    car: true,
    work: 3,
    risky: true,
    stat: 'muscle',
    hint: 'Four hoods and a car. Take a Calloway building by force.',
  },
  fitout: {
    branch: 'fronts',
    label: 'Fit out a back room',
    verb: 'Fitting out',
    target: 'fitout',
    ongoing: false,
    car: false,
    work: 4,
    risky: false,
    stat: 'brains',
    hint: 'One pair of hands and $300. The front decides what kind.',
  },
  phone: {
    branch: 'fronts',
    label: 'Put in a telephone',
    verb: 'Wiring',
    target: 'phone',
    ongoing: false,
    car: false,
    work: 2,
    risky: false,
    stat: 'brains',
    hint: 'One hood and $150. Whoever works from here gets orders at once.',
  },
  runSpeak: {
    branch: 'speakeasies',
    label: 'Run the speakeasies',
    verb: 'Running bars',
    target: 'none',
    ongoing: true,
    car: false,
    work: 0,
    risky: false,
    stat: 'charm',
    hint: 'One hood per bar. Each bar pours 4 cases a week.',
  },
  runGamble: {
    branch: 'gambling',
    label: 'Run the gambling',
    verb: 'Running dens',
    target: 'none',
    ongoing: true,
    car: false,
    work: 0,
    risky: false,
    stat: 'brains',
    hint: 'One hood per den.',
  },
  distill: {
    branch: 'bootlegging',
    label: 'Run the stills',
    verb: 'Distilling',
    target: 'none',
    ongoing: true,
    car: false,
    work: 0,
    risky: false,
    stat: 'brains',
    hint: 'One hood per still. Each makes 6 cases a week.',
  },
  supply: {
    branch: 'bootlegging',
    label: 'Supply run',
    verb: 'Supplying',
    target: 'none',
    ongoing: true,
    car: true,
    work: 0,
    risky: false,
    stat: 'nerve',
    hint: 'One hood and a truck. Without it, bars buy liquor on the open market.',
  },
  payoff: {
    branch: 'police',
    label: 'Pay the captain',
    verb: 'Paying off',
    target: 'none',
    ongoing: true,
    car: false,
    work: 0,
    risky: false,
    stat: 'charm',
    hint: 'About $50 a week (less with Charm). Halves raids and cools heat.',
  },
  beat: {
    branch: 'police',
    label: 'Pay off the beat',
    verb: 'Paying off the beat on',
    target: 'beat',
    ongoing: true,
    car: false,
    work: 0,
    risky: false,
    stat: 'charm',
    hint: 'About $20 a week (less with Charm). The cops on that block look the other way: it cools fast, the blocks around it a little, and raids there are halved.',
  },
  charity: {
    branch: 'protection',
    label: 'Charity',
    verb: 'Handing out charity on',
    target: 'area',
    ongoing: false,
    car: false,
    work: 2,
    risky: false,
    stat: 'charm',
    hint: 'One hood and $150: coal for the stoves, a turkey at the church. Goodwill on that block.',
  },
  intimidate: {
    branch: 'enforcement',
    label: 'Intimidation',
    verb: 'Putting the fear into',
    target: 'area',
    ongoing: false,
    car: false,
    work: 2,
    risky: false,
    stat: 'muscle',
    hint: 'Two hoods walk the block and break a window or two. Fear on that block, a little less goodwill, a little heat.',
  },
  badmouth: {
    branch: 'protection',
    label: 'Bad-mouth them',
    verb: 'Spreading talk on',
    target: 'foeArea',
    ongoing: false,
    car: false,
    work: 3,
    risky: false,
    stat: 'charm',
    hint: 'One hood in the bars and barbershops, telling everyone what the other lot are really like. Sours their goodwill on that block.',
  },
};

export const jobsForBranch = (b: Branch) => (Object.keys(JOBS) as JobKind[]).filter((k) => JOBS[k].branch === b);

/** Valid targets for a job kind, from family f's point of view. */
export function targets(s: GameState, f: FamilyId, kind: JobKind): { id: string; label: string }[] {
  const foes = foesOf(f);
  const theirGoodwill = (id: string) => Math.max(...foes.map((x) => moodOf(s, x, id).goodwill));
  const bl = (b: Building, extra = '') => ({ id: b.id, label: `${b.name}${extra}` });
  switch (JOBS[kind].target) {
    case 'signup':
      return s.buildings
        .filter((b) => b.owner === null && b.protectedBy !== f)
        .map((b) => bl(b, b.protectedBy ? ` (${outfit(s, b.protectedBy)} pays)` : ''));
    case 'block':
      return allBlocks(s)
        .map((id) => ({ id, free: blockFree(s, id) }))
        .filter((x) => x.free.length)
        .map((x) => ({ id: x.id, label: `${cap(blockName(s, x.id))} (${x.free.length} pay nobody)` }));
    case 'guard':
      return s.buildings.filter((b) => !isHome(b) && (b.owner === f || (b.protectedBy === f && b.owner === null))).map((b) => bl(b));
    case 'person':
      return people(s, f).map((x) => ({ id: x.id, label: x.label }));
    case 'wreck':
      return s.buildings.filter((b) => !!b.owner && foes.includes(b.owner) && b.racket).map((b) => bl(b, ` (the ${b.racket})`));
    case 'buy':
      return s.buildings
        .filter((b) => !isHome(b) && b.owner === null && !foes.includes(b.protectedBy!))
        .map((b) => bl(b, ` ($${price(b, f)})`));
    case 'takeover':
      return s.buildings.filter((b) => !!b.owner && foes.includes(b.owner)).map((b) => bl(b));
    case 'fitout':
      return s.buildings.filter((b) => b.owner === f && !b.racket).map((b) => bl(b, ` (${b.suits})`));
    case 'phone':
      return s.buildings.filter((b) => b.owner === f && !b.telephone).map((b) => bl(b));
    case 'beat':
      return allBlocks(s).map((id) => ({ id, label: `${cap(blockName(s, id))} (heat ${s.blockHeat[id] ?? 0})` }));
    case 'ground':
      return s.places.filter((c) => GROUNDS[c.kind]).map((c) => ({ id: c.id, label: `${cap(c.name)} (${GROUNDS[c.kind]!.who})` }));
    case 'area':
      return allBlocks(s).map((id) => {
        const m = moodOf(s, f, id);
        return { id, label: `${cap(blockName(s, id))} (fear ${m.fear}, goodwill ${m.goodwill})` };
      });
    case 'foeArea':
      return allBlocks(s)
        .filter((id) => theirGoodwill(id) > 0)
        .map((id) => ({ id, label: `${cap(blockName(s, id))} (their goodwill ${theirGoodwill(id)})` }));
    default:
      return [];
  }
}

export function price(b: Building, f: FamilyId): number {
  const base = 400 + b.protection * 8;
  return b.protectedBy === f ? Math.round(base * 0.75) : base;
}

/** Fog of war: can the player see this person? */
export function visible(s: GameState, p: Person): boolean {
  if (p.family === 'player') return true;
  if (p.status !== 'active') return false;
  return seenTile(s, p.x, p.y);
}

export function seenTile(s: GameState, x: number, y: number): boolean {
  const t = { x, y };
  if (s.buildings.some((b) => (b.owner === 'player' || b.protectedBy === 'player') && dist(b, t) <= 2)) return true;
  return active(s, 'player').some((p) => dist(p, t) <= 2);
}

// ---------------------------------------------------------------- turf

/** The family that holds a building, whether it owns it or just protects it. */
export const holder = (b: Building): FamilyId | null => b.owner ?? b.protectedBy;

/** How close (in lots) a building must be to count as next to someone's turf. */
export const TURF_REACH = 2;

/**
 * Is this spot next to a family's turf: within reach of a building it owns or
 * protects, or of the boss's own front door? Expanding off your turf is harder.
 */
export function onTurf(s: GameState, f: FamilyId, at: { x: number; y: number }, exceptId?: string): boolean {
  if (s.buildings.some((b) => b.id !== exceptId && holder(b) === f && dist(b, at) <= TURF_REACH)) return true;
  const boss = bossOf(s, f);
  return dist({ x: boss.homeX, y: boss.homeY }, at) <= TURF_REACH;
}

/**
 * Whose turf a map tile is on, for drawing: whoever holds the building there.
 * Every lot is a shop or a home now, so turf is exactly what pays or belongs to
 * a family, plus the boss's own front door. (Reach for sign-ups is wider: onTurf.)
 */
export function turfAt(s: GameState, x: number, y: number): FamilyId | null {
  const here = s.buildings.find((b) => b.x === x && b.y === y);
  if (here && holder(here)) return holder(here);
  const boss = bossOf(s, 'player');
  return boss.homeX === x && boss.homeY === y ? 'player' : null;
}

/** Who runs a branch, and which branches a person runs. */
export const runner = (s: GameState, f: FamilyId, b: Branch) => person(s, s.families[f].branches[b])!;
export const branchesOf = (s: GameState, p: Person) =>
  BRANCHES.filter((b) => s.families[p.family].branches[b.id] === p.id).map((b) => b.id);

// ---------------------------------------------------------------- prices

export const SPECIALISTS: Record<SpecialistKind, { name: string; title: string; retainer: number; hint: string }> = {
  recruiter: {
    name: 'Benny Albrecht',
    title: 'Recruiter',
    retainer: 30,
    hint: 'More, and better, hoods looking for work, at $60 instead of $100',
  },
  armourer: { name: 'Ziggy Novak', title: 'Armourer', retainer: 40, hint: 'Guns cost $25 instead of $40; crews hit harder' },
  mechanic: { name: 'Lena Sorensen', title: 'Mechanic', retainer: 30, hint: 'Cars cost $180 instead of $300; faster, and half the tails' },
  consigliere: {
    name: 'Aurelio Ferro',
    title: 'Consigliere',
    retainer: 40,
    hint: 'Reads the month for you: trends, forecasts, a read on Calloway, and options. A worrier, and not always right',
  },
  lawyer: { name: 'J. Whitcombe Pruitt', title: 'Lawyer', retainer: 50, hint: 'Arrests stick half as often; time inside is shorter' },
};

export const has = (s: GameState, f: FamilyId, k: SpecialistKind) => s.families[f].specialists.includes(k);
export const hoodPrice = (s: GameState, f: FamilyId) => (has(s, f, 'recruiter') ? 60 : 100);
export const gunPrice = (s: GameState, f: FamilyId) => (has(s, f, 'armourer') ? 25 : 40);
export const carPrice = (s: GameState, f: FamilyId) => (has(s, f, 'mechanic') ? 180 : 300);

/** Weekly: a hood's pay packet, a lieutenant's starting cut and a jailed lieutenant's lawyer. */
export const WAGE = 8;
export const LT_CUT = 25;
export const LAWYER_FEES = 25;
/** Cases a week. */
export const LIQUOR_PER_BAR = 4;
export const STILL_OUTPUT = 6;
export const MARKET_LIQUOR = 15;
export const WHOLESALE_LIQUOR = 8;
export const FITOUT_COST = 300;
export const PHONE_COST = 150;
export const REWARD_COST = 300;
/** Experience a hood needs before they can be made a lieutenant. */
export const PROMOTE_XP = 5;
/** A back room's takings, a week. */
export const INCOME: Record<string, number> = { speakeasy: 150, gambling: 115 };
/** What an owned building makes from its legitimate front each month. */
/** A front's honest takings, a week. */
export const LEGIT_TRADE = 12;
/** The precinct captain's weekly envelope: less with Charm, never below the floor. */
export const CAPTAIN_COST = 65;
export const CAPTAIN_MIN = 40;
/** Rough monthly worth of a still's liquor, for the Wealth map only (the map works in months). */
const STILL_WORTH = 250;

/**
 * How rich a place is, roughly: what it would bring in if properly run. Indicative only:
 * the Wealth map shows it as a glow, never as a number, so it gives nothing away about
 * Calloway's books that the street wouldn't.
 */
export function wealth(b: Building): number {
  if (b.racket === 'still') return STILL_WORTH;
  if (b.racket) return INCOME[b.racket] * WEEKS;
  return (b.protection + (b.owner ? LEGIT_TRADE : 0)) * WEEKS;
}

// ---------------------------------------------------------------- hoods

export const hood = (s: GameState, id: string | null) => (id ? s.hoods.find((h) => h.id === id) : undefined);
/** A person's crew: everyone still on the books (wounded and jailed included). */
export const crewOf = (s: GameState, p: Person) => s.hoods.filter((h) => h.under === p.id && h.status !== 'dead');
/** The part of a crew that can work this month. */
export const ready = (s: GameState, p: Person) => s.hoods.filter((h) => h.under === p.id && h.status === 'active');
export const crewSize = (s: GameState, p: Person) => ready(s, p).length;
export const hoodFirst = (h: Hood) => h.name.split(' ')[0];
export const hoodLabel = (h: Hood) => (h.nickname ? `${hoodFirst(h)} "${h.nickname}" ${h.name.split(' ').slice(1).join(' ')}` : h.name);

/** Hoods on the payroll (wages). */
export function totalHoods(s: GameState, f: FamilyId): number {
  return s.hoods.filter((h) => h.family === f && h.status !== 'dead').length;
}

/**
 * Everyone who needs a pistol: the hoods and the lieutenants, who go along on
 * the jobs they run. (The boss carries his own.)
 */
export function gunHands(s: GameState, f: FamilyId): number {
  return totalHoods(s, f) + lieutenants(s, f).length;
}

/** Who is on a job, by first name: "Vito, Carlo and Nico". */
export function squadNames(s: GameState, j: Job): string {
  const names = j.squad.map((id) => {
    const h = hood(s, id);
    if (h) return hoodFirst(h);
    const p = person(s, id);
    return p ? first(p) : '?';
  });
  if (names.length < 2) return names.join('');
  return `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
}

export function jobTitle(s: GameState, j: Job): string {
  const info = JOBS[j.kind];
  if (!j.target) return info.label;
  if (isBlockId(j.target)) return `${info.verb} ${blockName(s, j.target)}`;
  return `${info.verb} ${targetName(s, j.target)}`;
}

/** What to call a target: a building, a family member, a hood, an official, or a shop's owner. */
export function targetName(s: GameState, id: string): string {
  const p = person(s, id);
  if (p) return label(p);
  const h = hood(s, id);
  if (h) return hoodLabel(h);
  if (id.startsWith('fig:')) return figure(s, id.slice(4) as FigureRole)?.name ?? '?';
  if (id.startsWith('own:')) return `the owner of ${building(s, id.slice(4))?.name ?? '?'}`;
  return building(s, id)?.name ?? s.places.find((c) => c.id === id)?.name ?? '?';
}

export const figure = (s: GameState, role: FigureRole): Figure | undefined => s.figures.find((x) => x.role === role);
/** An official or the reporter, if they're about (not laid up, not dead). */
export const about = (s: GameState, role: FigureRole): Figure | undefined => {
  const x = figure(s, role);
  return x?.status === 'active' ? x : undefined;
};

export type Who = 'rival' | 'rivalHood' | 'ownLt' | 'ownHood' | 'figure' | 'owner';
/** Everyone a family could warn, rough up or hit, by the same rules for both: the other side's people (those in sight, for us), their hoods (where their boss is in sight), the officials and the press, the owners behind the shops, and our own lieutenants and hoods. */
export function people(s: GameState, f: FamilyId): { id: string; label: string; who: Who }[] {
  const foes = foesOf(f);
  const seen = (p: Person | undefined) => !!p && (f !== 'player' || visible(s, p));
  const out: { id: string; label: string; who: Who }[] = [];
  // The other side's people: those in sight, and those who've moved against us (we know who they are, and where they drink).
  const known = (p: Person) => seen(p) || (s.memory[`trouble:${p.id}`] ?? 0) > 0;
  for (const p of foes.flatMap((x) => active(s, x))) if (known(p)) out.push({ id: p.id, label: label(p), who: 'rival' });
  for (const h of s.hoods.filter((x) => foes.includes(x.family) && x.status === 'active'))
    if (seen(person(s, h.under))) out.push({ id: h.id, label: `${hoodLabel(h)} (${first(person(s, h.under)!)}'s crew)`, who: 'rivalHood' });
  for (const x of s.figures.filter((y) => y.status === 'active')) out.push({ id: `fig:${x.role}`, label: x.name, who: 'figure' });
  for (const b of s.buildings.filter((y) => !isHome(y) && !y.owner))
    out.push({ id: `own:${b.id}`, label: `The owner of ${b.name}`, who: 'owner' });
  for (const p of active(s, f)) if (p.role === 'lt') out.push({ id: p.id, label: `${label(p)} (ours)`, who: 'ownLt' });
  for (const h of s.hoods.filter((x) => x.family === f && x.status === 'active'))
    out.push({ id: h.id, label: `${hoodLabel(h)} (ours)`, who: 'ownHood' });
  return out;
}
/** Who a target is, from a family's side (or null if they're no target at all). */
export function whoIs(s: GameState, f: FamilyId, id: string): Who | null {
  if (id.startsWith('fig:')) return 'figure';
  if (id.startsWith('own:')) return 'owner';
  const p = person(s, id);
  if (p) return p.family === f ? (p.role === 'lt' ? 'ownLt' : null) : 'rival';
  const h = hood(s, id);
  if (h) return h.family === f ? 'ownHood' : 'rivalHood';
  return null;
}
