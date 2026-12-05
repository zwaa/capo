// The month engine (v2). Each person runs a ranked list of jobs across the
// branches they hold. Hoods and cars are handed out from the top of each list.
// A month runs day by day; any day can raise a Card the player must answer.

import { planFamily, shortest } from './ai';
import { brief } from './brief';
import { advanceLessons } from './lessons';
import { chance, int, pick, rand } from './rng';
import { NICKS, OFFICIAL_NAMES, POOL, REPORTERS, blankJob, makeHood, makePerson, newGame, notableHood, streetOf } from './setup';
import type {
  Place,
  PlaceKind,
  Trait,
  Branch,
  Building,
  Card,
  CardOption,
  FamilyId,
  GameState,
  Hood,
  Job,
  JobKind,
  Person,
  Posture,
  ScheduledEvent,
  SpecialistKind,
  Stance,
  Notice,
  Figure,
  FigureRole,
} from './types';
import {
  BRANCHES,
  DAYS,
  WEEK,
  HOURS,
  pace,
  travelDays,
  SKILL_STEP,
  QUIET_DAYS,
  LOUD_DAYS,
  OFF_TURF_DAYS,
  HOT_DAYS,
  CAUTIOUS_DAYS,
  HOME_DOOR_DAYS,
  SHOP_DOOR_DAYS,
  RUNNER_DAYS,
  WEEKS,
  CAPTAIN_MIN,
  CAPTAIN_COST,
  LAWYER_FEES,
  atOrders,
  FITOUT_COST,
  INCOME,
  LEGIT_TRADE,
  PROMOTE_XP,
  onTurf,
  crewOf,
  crewSize,
  hood,
  hoodFirst,
  hoodLabel,
  ready,
  squadNames,
  JOBS,
  LIQUOR_PER_BAR,
  LT_CAP,
  MARKET_LIQUOR,
  MAX_BRANCHES,
  PHONE_COST,
  REWARD_COST,
  SPECIALISTS,
  STILL_OUTPUT,
  WAGE,
  WHOLESALE_LIQUOR,
  active,
  bossOf,
  branchesOf,
  building,
  carPrice,
  dist,
  first,
  gunPrice,
  has,
  hoodPrice,
  jobTitle,
  label,
  lieutenants,
  members,
  monthName,
  FAMILIES,
  RIVALS,
  nearPlace,
  place,
  placeOf,
  LIKED_MOOD,
  stepTo,
  travel,
  foesOf,
  isRival,
  outfit,
  owned,
  person,
  price,
  protectedBy,
  protectedHomes,
  protectedShops,
  rackets,
  targets,
  totalHoods,
  gunHands,
  holder,
  TURF_REACH,
  idleHoods,
  PATROL_FORCE,
  PATROL_REACH,
  blockFree,
  blockName,
  blockOpen,
  blockCentre,
  isBlockId,
  isHome,
  stopsOf,
  BLOCK_COOL,
  HEAT_SPREAD,
  HQ_RAID_FROM,
  HQ_RAID_ODDS,
  HQ_SEIZE,
  HQ_SEIZE_MAX,
  RAID_ODDS,
  SLOW_HEAT,
  allBlocks,
  blockId,
  heatAt,
  hottestHeld,
  cap,
  type Spread,
  SPILL,
  WARD_SHARE,
  about,
  figure,
  targetName,
  whoIs,
  BADMOUTH,
  CHARITY_COST,
  CHARITY_GOODWILL,
  FEAR_FADE,
  GENEROUS_COST,
  GOODWILL_FADE,
  GRIP_HOLD,
  GRIP_PULL,
  HEAT_SOURS,
  INTIMIDATE_FEAR,
  patience,
  blockBuildings,
  grip,
  moodOf,
  BEAT_AROUND,
  BEAT_COOL,
  BEAT_COST,
  BEAT_MIN,
  beatPaid,
  nextBlocks,
  type Who,
} from './util';

// ---------------------------------------------------------------- small helpers

const HEAT: Record<Posture, number> = { quiet: 1, firm: 4, loud: 9 };
/** Sign-up odds next to (or away from) our turf (the extra days a job takes off it are OFF_TURF_DAYS in util). */
export const TURF_BONUS = 0.15;
/** Past its patience, an uncollected door gives up with this chance each week. */
const DROP_ODDS = 0.16;
/** What a lieutenant asks for when they want a bigger cut, a week. */
const RAISE = 10;
/** Tenants say yes more easily than shopkeepers. */
export const HOME_EASE = 0.15;
const FORCE: Record<Posture, number> = { quiet: 0.8, firm: 1, loud: 1.3 };

function log(s: GameState, text: string, family: FamilyId | null): void {
  s.run?.log.push({ day: s.run.day, text, family });
}
function story(s: GameState, headline: string, body: string, weight: number): void {
  s.run?.news.push({ headline, body, weight });
}
/**
 * Heat from something a family did. With a place, it lands on that block (shared by everyone with
 * business there); without one, it's about the family and lands on HQ.
 */
export function addHeat(s: GameState, f: FamilyId, n: number, why: string, at?: { x: number; y: number }): void {
  if (at) return addBlockHeat(s, blockId(at), n, why, f);
  const fam = s.families[f];
  const before = fam.heat;
  fam.heat = Math.max(0, Math.min(100, fam.heat + n));
  if (fam.heat !== before) fam.heatLog.push({ label: why, amount: fam.heat - before });
}
export function addBlockHeat(s: GameState, id: string, n: number, why: string, f: FamilyId | null): void {
  const before = s.blockHeat[id] ?? 0;
  const after = Math.max(0, Math.min(100, before + n));
  if (after === before) return;
  s.blockHeat[id] = after;
  s.blockHeatLog.push({ block: id, label: why, amount: after - before, family: f });
}
/** Put something on our desk for month end. Only what happens to us, or that we'd hear about. */
function notice(
  s: GameState,
  kind: Notice['kind'],
  level: Notice['level'],
  title: string,
  text: string,
  at: { x: number; y: number } | null,
): void {
  s.run?.notices.push({ kind, level, title, text, at: at ? { x: at.x, y: at.y } : null });
}

/**
 * Move how people feel about a family, with the reason (for the block's history). Given a building, it's
 * that one person, and their neighbours a little; given a block id, everyone on it; with reach 'ward', the
 * whole ward feels a share of it, and the block where it happened all of it.
 */
export function addMood(
  s: GameState,
  f: FamilyId,
  at: { x: number; y: number } | string,
  dial: 'fear' | 'goodwill',
  n: number,
  why: string,
  reach?: Spread,
): void {
  const one = typeof at === 'string' ? undefined : 'feel' in at ? (at as Building) : s.buildings.find((x) => x.x === at.x && x.y === at.y);
  const id = typeof at === 'string' ? at : blockId(at);
  const scope: Spread = reach ?? (one ? 'one' : 'block');
  const move = (b: Building, k: number) => {
    const before = b.feel[f][dial];
    b.feel[f][dial] = Math.max(0, Math.min(100, before + k));
    return b.feel[f][dial] - before;
  };
  let felt = 0;
  if (scope === 'one' && one) {
    felt = move(one, n);
    const near = Math.round(n * SPILL);
    if (near) for (const b of blockBuildings(s, id)) if (b !== one) move(b, near);
  } else {
    for (const b of blockBuildings(s, id)) felt = move(b, n) || felt;
    if (scope === 'ward') {
      const far = Math.round(n * WARD_SHARE);
      if (far) for (const b of s.buildings) if (blockId(b) !== id) move(b, far);
    }
  }
  if (felt) s.moodLog.push({ block: id, family: f, dial, label: scope === 'ward' ? `${why} (the whole ward heard)` : why, amount: felt });
}
/** Set a family's stance on a block it holds something on (Firm is the default). */
export function setStance(s: GameState, f: FamilyId, id: string, stance: Stance): void {
  if (!blockBuildings(s, id).some((b) => holder(b) === f)) return;
  if (stance === 'firm') delete s.families[f].stances[id];
  else s.families[f].stances[id] = stance;
}
export function spend(s: GameState, f: FamilyId, n: number, why: string): void {
  if (!n) return;
  s.families[f].cash -= n;
  s.families[f].ledger.push({ label: why, amount: -n });
}
function earn(s: GameState, f: FamilyId, n: number, why: string): void {
  if (!n) return;
  s.families[f].cash += n;
  s.families[f].ledger.push({ label: why, amount: n });
}
function card(s: GameState, c: Omit<Card, 'id' | 'day'>): void {
  const run = s.run!;
  const advice = has(s, 'player', 'consigliere') ? counsel(s, c) : undefined;
  run.queue.push({ ...c, id: run.nextCardId++, day: run.day, ...(advice ? { advice } : {}) });
}
const remember = (s: GameState, key: string, n = 1) => (s.memory[key] = (s.memory[key] ?? 0) + n);
const recall = (s: GameState, key: string) => s.memory[key] ?? 0;

/**
 * Ferro's line on a big card: his read in his voice, careful first (he's a worrier), never the answer.
 * He sees only what the card shows.
 */
function counsel(s: GameState, c: Omit<Card, 'id' | 'day'>): string | undefined {
  const cash = s.families.player.cash;
  const can = (id: string) => c.options.some((o) => o.id === id && !o.disabled);
  switch (c.kind) {
    case 'tipoff':
      return can('guard') && /at once|telephone/.test(c.options[0].hint)
        ? "It's close and it's cheap. Send them."
        : 'Whoever we send will get there late. Warn the owner, and let him do the holding.';
    case 'arrest':
      return can('fall')
        ? 'Let the boy take it. He offered, and we need the other one.'
        : can('lawyer')
          ? "That's what we pay the lawyer for."
          : 'Get him out before he starts talking.';
    case 'badnight':
      return can('families')
        ? "Look after the families. Everyone's watching how we treat our own."
        : "We can't afford flowers this month. People will notice that too.";
    case 'offer':
      return Number(c.ctx.cost) < cash / 2
        ? 'Fair price. Buildings outlast protection.'
        : "We can't spare that this month. Pass, and don't feel bad about it.";
    case 'favour':
      return "Cheap goodwill. Take it while it's offered.";
    case 'petition':
      return 'Turkeys are cheaper than headlines. Breaking heads makes headlines.';
    case 'reporter':
      return recall(s, 'reporter.burned')
        ? "He has a grudge now. Pay him or leave him; just don't touch him again."
        : 'Pay him. Men who lean on reporters end up in the paper.';
    case 'beatcop':
      return 'Pay him. A cop who sulks is a cop who watches.';
    case 'sitdown':
      return 'Take the truce. Three quiet months are worth more than one door.';
    case 'grudge':
      return 'Make it right. A man with a cousin at the precinct is worth a hundred dollars of peace.';
    case 'cop':
      return recall(s, 'patrolman.paid') >= 2
        ? "He's learned we pay. Every envelope makes the next one fatter."
        : "Pay him once. A patrolman's cheaper than a captain.";
    default:
      return undefined;
  }
}
const newId = (s: GameState) => `j${s.nextId++}`;
/** "Signing up Albrecht's Café" -> "signing up Albrecht's Café": lowercase the verb, not the names. */
const lowerFirst = (t: string) => t.charAt(0).toLowerCase() + t.slice(1);
const runnerOf = (s: GameState, job: Job) => s.people.find((p) => p.jobs.includes(job));

/** Anyone who can be on a job: a hood, or the runner themselves. */
type Worker = { id: string; muscle: number; brains: number; nerve: number; charm: number };
const statOf = (w: Worker, kind: JobKind) => w[JOBS[kind].stat];
const workers = (s: GameState, ids: string[]): Worker[] =>
  ids.map((id) => hood(s, id) ?? person(s, id)).filter((w): w is Hood | Person => !!w);
/** The squad's best man at this kind of work sets the pace. */
function squadStat(s: GameState, j: Job, stat?: 'muscle' | 'brains' | 'nerve' | 'charm'): number {
  const ws = workers(s, j.squad);
  if (!ws.length) return 5;
  return Math.max(...ws.map((w) => (stat ? w[stat] : statOf(w, j.kind))));
}
const doormen = (n: number): Worker[] =>
  Array.from({ length: n }, (_, i) => ({ id: `door${i}`, muscle: 5, brains: 5, nerve: 5, charm: 5 }));

function gunFactor(s: GameState, f: FamilyId): number {
  const armed = Math.min(1, s.families[f].guns / Math.max(1, gunHands(s, f)));
  return (0.55 + 0.45 * armed) * (has(s, f, 'armourer') ? 1.15 : 1);
}
/** Fighting strength of a team: every man counts, by his own muscle. */
function force(s: GameState, f: FamilyId, team: Worker[], leader: Person | null, posture: Posture): number {
  const nerve = leader?.nerve ?? 5;
  return team.reduce((n, w) => n + (1 + w.muscle / 10), 0) * FORCE[posture] * gunFactor(s, f) + nerve * 0.25;
}

/** A job done well: everyone on it learns something. */
function seasoned(s: GameState, j: Job, stat?: 'muscle' | 'brains' | 'nerve' | 'charm'): void {
  for (const id of j.squad) {
    const h = hood(s, id);
    if (!h || h.status !== 'active') continue;
    h.xp++;
    const st = stat ?? JOBS[j.kind].stat;
    if (h[st] < 9 && chance(s, 0.3)) {
      h[st]++;
      if (h.family === 'player') log(s, `${hoodFirst(h)} is getting good at this (${st} ${h[st]}).`, 'player');
    }
    if (h.xp === PROMOTE_XP && h.family === 'player') log(s, `${hoodLabel(h)} has earned some respect: lieutenant material now.`, 'player');
  }
}

// ---------------------------------------------------------------- orders API (between months)

/** An order the player could give about one target (a building or a rival), e.g. from the map. */
export interface TargetOrder {
  kind: JobKind;
  target: string;
  /** Who would carry it out: whoever runs that job's branch. */
  runner: string;
  /** If it's already on someone's list: who, and which job. */
  queued: { person: string; job: string } | null;
}

/** Every order that makes sense about this target right now, in job-table order. */
export function ordersFor(s: GameState, targetId: string): TargetOrder[] {
  const out: TargetOrder[] = [];
  for (const kind of Object.keys(JOBS) as JobKind[]) {
    if (JOBS[kind].target === 'none') continue;
    if (!targets(s, 'player', kind).some((t) => t.id === targetId)) continue;
    let queued: TargetOrder['queued'] = null;
    for (const p of members(s, 'player')) {
      const j = p.jobs.find((x) => x.kind === kind && x.target === targetId && !x.done);
      if (j) queued = { person: p.id, job: j.id };
    }
    out.push({ kind, target: targetId, runner: s.families.player.branches[JOBS[kind].branch], queued });
  }
  return out;
}

export function addJob(s: GameState, personId: string, kind: JobKind, target: string | null, posture: Posture = 'firm'): Job | null {
  const p = person(s, personId);
  if (!p || p.family !== 'player') return null;
  if (!branchesOf(s, p).includes(JOBS[kind].branch)) return null;
  if (JOBS[kind].target === 'none' && p.jobs.some((j) => j.kind === kind)) return null;
  if (p.jobs.some((j) => j.kind === kind && j.target === target)) return null;
  const j = blankJob(newId(s), kind, target, posture);
  p.jobs.push(j);
  allocate(s, 'player');
  return j;
}

export function removeJob(s: GameState, personId: string, jobId: string): void {
  const p = person(s, personId);
  if (!p) return;
  p.jobs = p.jobs.filter((j) => j.id !== jobId);
  allocate(s, p.family);
}

export function moveJob(s: GameState, personId: string, jobId: string, dir: -1 | 1): void {
  const p = person(s, personId);
  if (!p) return;
  const i = p.jobs.findIndex((j) => j.id === jobId);
  const k = i + dir;
  if (i < 0 || k < 0 || k >= p.jobs.length) return;
  [p.jobs[i], p.jobs[k]] = [p.jobs[k], p.jobs[i]];
  allocate(s, p.family);
}

export function setPosture(s: GameState, personId: string, jobId: string, posture: Posture): void {
  const j = person(s, personId)?.jobs.find((x) => x.id === jobId);
  if (j) j.posture = posture;
}

export function canAssign(s: GameState, f: FamilyId, b: Branch, personId: string): string | null {
  const p = person(s, personId);
  if (!p || p.family !== f) return 'Not one of ours.';
  if (p.role === 'boss') return null;
  const has = branchesOf(s, p);
  if (has.includes(b)) return null;
  if (has.length >= MAX_BRANCHES) return `${first(p)} already runs ${MAX_BRANCHES} branches.`;
  return null;
}

/** Hand a branch (and its jobs) to someone. */
export function assignBranch(s: GameState, f: FamilyId, b: Branch, personId: string): string | null {
  const why = canAssign(s, f, b, personId);
  if (why) return why;
  const fam = s.families[f];
  const from = person(s, fam.branches[b]);
  const to = person(s, personId)!;
  if (from === to) return null;
  fam.branches[b] = to.id;
  if (from) {
    const moving = from.jobs.filter((j) => JOBS[j.kind].branch === b);
    from.jobs = from.jobs.filter((j) => JOBS[j.kind].branch !== b);
    to.jobs.push(...moving);
  }
  allocate(s, f);
  return null;
}

/** Move one hood into someone else's crew (between months only). */
export function moveHood(s: GameState, hoodId: string, toId: string): void {
  const h = hood(s, hoodId);
  const p = person(s, toId);
  if (!h || !p || h.family !== p.family || !atOrders(s) || p.status === 'dead' || p.status === 'defected') return;
  h.under = p.id;
  allocate(s, p.family);
}

/** Move up to n working hoods from one crew to another. */
export function transferHoods(s: GameState, fromId: string, toId: string, n = 1): void {
  const a = person(s, fromId);
  if (!a) return;
  for (const h of ready(s, a).slice(0, n)) moveHood(s, h.id, toId);
}

// ---------------------------------------------------------------- recruiting

/** A recruiter whose charm reaches this brings one more man to meet. */
/** Men met on a recruiting trip: this many to start, at most this many. */
const RECRUIT_BASE = 2;
const RECRUIT_MOST = 4;
const RECRUIT_CHARM = 6;
/** A block that fears us this much and likes us this little sends fewer men, and shiftier. */
const RECRUIT_FEARED = 30;
const RECRUIT_SOUR = 10;
/** Chance (with lessons off) that one of the men met is a notable: lieutenant material. */
const RECRUIT_NOTABLE = 0.2;
/** Heat for taking on a man the police know. */
const KNOWN_HEAT = 4;

/** How each ground shapes the men who turn up there. */
const GROUND_MEN: Partial<Record<PlaceKind, (h: Hood) => void>> = {
  docks: (h) => (h.muscle = Math.min(9, h.muscle + 2)),
  gym: (h) => {
    h.muscle = Math.min(9, h.muscle + 1);
    h.nerve = Math.min(9, h.nerve + 1);
  },
  church: (h) => {
    h.loyalty = Math.min(95, h.loyalty + 15);
    h.charm = Math.min(9, h.charm + 1);
    if (!h.traits.includes('loyal')) h.traits = (['loyal'] as Trait[]).concat(h.traits).slice(0, 2);
  },
  railyard: (h) => (h.nerve = Math.min(9, h.nerve + 2)),
  courthouse: (h) => {
    h.xp += 2;
    h.muscle = Math.min(9, h.muscle + 1);
    h.nerve = Math.min(9, h.nerve + 1);
  },
};

/**
 * Who turns up when someone works a recruiting ground: two men as a rule, one to four. The ground shapes them;
 * a block that likes us sends more and better, one that fears and dislikes us fewer and shiftier;
 * a charming recruiter and a recruiter specialist each bring one more.
 */
export function recruits(s: GameState, f: FamilyId, ground: Place, charm: number): Hood[] {
  const m = moodOf(s, f, blockId(ground));
  const liked = m.goodwill >= LIKED_MOOD;
  const sour = m.fear >= RECRUIT_FEARED && m.goodwill < RECRUIT_SOUR;
  const good = has(s, f, 'recruiter');
  const n = Math.max(
    1,
    Math.min(RECRUIT_MOST, RECRUIT_BASE + (liked ? 1 : 0) + (charm >= RECRUIT_CHARM ? 1 : 0) + (good ? 1 : 0) - (sour ? 1 : 0)),
  );
  const men: Hood[] = [];
  // Two Dimes on one card reads as a bug: names and nicknames already in town are passed over.
  const known = [...s.hoods, ...s.people];
  const taken = (h: Hood) =>
    [...known, ...men].some(
      (x) => x.name === h.name || (h.nickname && x.nickname === h.nickname) || x.name.split(' ')[1] === h.name.split(' ')[1],
    );
  for (let i = 0; i < n; i++) {
    let h = makeHood(s, `h${s.nextId++}`, f, '', (good ? 1 : 0) + (liked ? 1 : 0));
    for (let tries = 0; tries < 6 && taken(h); tries++) h = makeHood(s, h.id, f, '', (good ? 1 : 0) + (liked ? 1 : 0));
    GROUND_MEN[ground.kind]?.(h);
    if (sour) h.loyalty = Math.max(20, h.loyalty - 10);
    men.push(h);
  }
  // Now and then someone with a reputation is among them (the lessons hand those out while they're on).
  if (f === 'player' && !s.lessons.on && chance(s, RECRUIT_NOTABLE)) {
    const free = POOL.map((_, i) => i).filter(
      (i) => !s.hoods.some((h) => h.name === POOL[i].name) && !s.people.some((p) => p.name === POOL[i].name),
    );
    if (free.length) men[men.length - 1] = notableHood(pick(s, free), `h${s.nextId++}`, f, '');
  }
  return men.sort((a, b) => hoodWorth(b) - hoodWorth(a));
}
const hoodWorth = (h: Hood) => h.muscle + h.brains + h.nerve + h.charm + h.xp;

/** The recruiting job is done: meet the men. We choose on a card; a rival takes on whoever it can afford, best first, while someone is short of hands. */
function meet(s: GameState, p: Person, ground: Place, charm: number): void {
  const f = p.family;
  const men = recruits(s, f, ground, charm);
  if (f !== 'player') {
    for (const h of men) {
      // Only while someone is short of hands: wages are weekly, forever.
      const short = shortest(s, f);
      if (!short || s.families[f].cash < hoodCost(s, h) + HIRE_MARGIN) continue;
      spend(s, f, hoodCost(s, h), `Took on ${h.name}`);
      h.under = short.id;
      s.hoods.push(h);
      log(s, `${first(p)} took on ${h.name} at ${ground.name}.`, f);
    }
    allocate(s, f);
    return;
  }
  s.market = men;
  menCard(s, p, ground, true);
}

/** The men met at a ground, on a card: take on any of them, one at a time (the card comes back with the rest), or nobody more. */
function menCard(s: GameState, p: Person, ground: Place, first_: boolean): void {
  const men = s.market;
  const known = ground.kind === 'courthouse';
  const who = p.role === 'boss' ? 'your' : `${first(p)}'s`;
  card(s, {
    kind: 'recruits',
    title: first_ ? `${men.length === 1 ? 'One man' : `${men.length} men`} at ${ground.name}` : `Anyone else from ${ground.name}?`,
    text: first_
      ? `${first(p)} asked around ${ground.name} and found ${men.length === 1 ? 'one man' : `${men.length} men`} worth meeting. Take on any of them: each joins ${who} crew${known ? '. The police know these men: heat +' + KNOWN_HEAT + ' each' : ''}.`
      : `${men.length === 1 ? 'One is' : `${men.length} are`} still waiting.`,
    options: [
      ...men.map((h) => ({
        id: `take:${h.id}`,
        label: `Take on ${hoodLabel(h)} ($${hoodCost(s, h)})`,
        hint: `Muscle ${h.muscle}, brains ${h.brains}, nerve ${h.nerve}, charm ${h.charm}${h.traits.length ? ` · ${h.traits.join(', ')}` : ''}. ${h.bio}`,
        disabled: s.families.player.cash < hoodCost(s, h),
      })),
      { id: 'none', label: first_ ? 'Nobody' : "That's all", hint: 'Send the rest home. Ask again another week.' },
    ],
    ctx: { p: p.id, ground: ground.id },
    focus: ground,
  });
}
/** A rival takes a man on only with this much to spare. */
export const HIRE_MARGIN = 250;

/** What a hood off the market costs. Notables cost more. */
export function hoodCost(s: GameState, h: Hood): number {
  return POOL.some((p) => p.name === h.name) ? 200 : hoodPrice(s, h.family);
}

/**
 * Take on a hood. The player picks from the hiring hall; the AI takes
 * whoever walks in. New hoods join the given person's crew (the boss by default).
 */
export function hireHood(s: GameState, f: FamilyId, marketId?: string, toId?: string): string | null {
  const fam = s.families[f];
  const to = person(s, toId ?? fam.bossId);
  if (!to || to.family !== f) return 'Nobody to take them on.';
  let h: Hood | undefined;
  if (f === 'player') {
    h = s.market.find((x) => x.id === marketId);
    if (!h) return 'They found other work.';
  } else h = makeHood(s, `h${s.nextId++}`, f, to.id, has(s, f, 'recruiter') ? 1 : 0);
  const cost = hoodCost(s, h);
  if (fam.cash < cost) return 'Not enough cash.';
  spend(s, f, cost, `Took on ${h.name}`);
  h.family = f;
  h.under = to.id;
  s.hoods.push(h);
  s.market = s.market.filter((x) => x !== h);
  allocate(s, f);
  return null;
}

export type Purchase = 'gun' | 'car';

export function priceOf(s: GameState, what: Purchase): number {
  return what === 'gun' ? gunPrice(s, 'player') : carPrice(s, 'player');
}

export function purchase(s: GameState, f: FamilyId, what: Purchase): string | null {
  const fam = s.families[f];
  const cost = what === 'gun' ? gunPrice(s, f) : carPrice(s, f);
  if (fam.cash < cost) return 'Not enough cash.';
  if (what === 'gun') {
    fam.guns++;
    spend(s, f, cost, has(s, f, 'armourer') ? 'A pistol from the armourer' : 'A pistol, no questions asked');
  } else {
    fam.cars++;
    spend(s, f, cost, has(s, f, 'mechanic') ? 'A car from the mechanic' : 'A used sedan');
  }
  allocate(s, f);
  return null;
}

export type BossAction =
  | { kind: 'promote'; hood: string }
  | { kind: 'enlist'; pool: number }
  | { kind: 'specialist'; which: SpecialistKind }
  | { kind: 'grant'; lt: string }
  | { kind: 'reward'; lt: string }
  | { kind: 'demote'; lt: string };

/** What a lieutenant thinks of being sent back to the street. */
export const DEMOTE_LOYALTY = 25;

export function canAct(s: GameState, a: BossAction): string | null {
  const fam = s.families.player;
  if (!atOrders(s) || s.over) return 'Not now.';
  // Taking on someone who came asking is free; everything else is a meeting.
  if (a.kind === 'enlist') return s.candidates.includes(a.pool) ? null : 'Not available.';
  if (fam.actions <= 0) return 'No meetings left this month.';
  switch (a.kind) {
    case 'promote': {
      const h = hood(s, a.hood);
      if (!h || h.family !== 'player') return 'Not one of ours.';
      if (h.status !== 'active') return 'Not while they are laid up or inside.';
      if (h.xp < PROMOTE_XP) return `Needs more experience (${h.xp} of ${PROMOTE_XP}).`;
      if (lieutenants(s, 'player').length >= LT_CAP) return 'Six lieutenants is the limit.';
      return null;
    }
    case 'specialist':
      if (fam.specialists.includes(a.which)) return 'Already on the payroll.';
      return fam.cash >= SPECIALISTS[a.which].retainer ? null : 'Not enough cash for the first month.';
    case 'grant': {
      const l = person(s, a.lt);
      if (!l?.demand) return 'Nothing to grant.';
      if (l.demand.kind === 'building' && building(s, l.demand.buildingId)?.owner !== 'player') return 'That building is no longer ours.';
      return null;
    }
    case 'reward':
      return fam.cash >= REWARD_COST ? null : 'Not enough cash.';
    case 'demote': {
      const l = person(s, a.lt);
      return l && l.family === 'player' && l.role === 'lt' && l.status !== 'dead' && l.status !== 'defected'
        ? null
        : 'Not one of our lieutenants.';
    }
  }
}

export function bossAction(s: GameState, a: BossAction): string {
  const why = canAct(s, a);
  if (why) return why;
  const fam = s.families.player;
  switch (a.kind) {
    case 'enlist': {
      s.candidates = s.candidates.filter((c) => c !== a.pool);
      const h = notableHood(a.pool, `h${s.nextId++}`, 'player', fam.bossId);
      s.hoods.push(h);
      allocate(s, 'player');
      advanceLessons(s);
      return `${hoodLabel(h)} is in your crew now.`;
    }
    case 'promote': {
      fam.actions--;
      const h = hood(s, a.hood)!;
      const boss = bossOf(s, 'player');
      // Everybody who gets made gets a name on the street.
      const nick =
        h.nickname ||
        pick(
          s,
          NICKS.filter((n) => !s.people.some((p) => p.nickname === n)),
        );
      const l = makePerson(`lt${s.nextId++}`, 'player', 'lt', h.name, nick, [h.muscle, h.brains, h.nerve, h.charm], [...h.traits], {
        x: boss.homeX,
        y: boss.homeY,
      });
      l.loyalty = Math.min(100, h.loyalty + 5);
      l.ambition = 20 + (h.traits.includes('ambitious') ? 15 : 0);
      s.people.push(l);
      s.hoods = s.hoods.filter((x) => x !== h);
      allocate(s, 'player');
      advanceLessons(s);
      return `${label(l)} is a lieutenant now. Give them a branch or two, and some hoods of their own.`;
    }
    case 'specialist': {
      fam.actions--;
      fam.specialists.push(a.which);
      spend(s, 'player', SPECIALISTS[a.which].retainer, `${SPECIALISTS[a.which].title}'s first retainer`);
      advanceLessons(s);
      return `${SPECIALISTS[a.which].name} is now the family's ${SPECIALISTS[a.which].title.toLowerCase()}.`;
    }
    case 'grant': {
      fam.actions--;
      const l = person(s, a.lt)!;
      const d = l.demand!;
      if (d.kind === 'raise') l.cut += d.amount;
      else l.ownBuilding = d.buildingId;
      l.loyalty = Math.min(100, l.loyalty + (d.kind === 'raise' ? 15 : 20));
      l.ambition = Math.max(0, l.ambition - 10);
      l.demand = null;
      if (l.loyalty >= 35) l.plotting = false;
      advanceLessons(s);
      return `${first(l)} got what they asked for. For now.`;
    }
    case 'reward': {
      fam.actions--;
      const l = person(s, a.lt)!;
      spend(s, 'player', REWARD_COST, `Envelope for ${first(l)}`);
      l.loyalty = Math.min(100, l.loyalty + 10);
      return `${first(l)} pockets the envelope with a nod.`;
    }
    case 'demote': {
      fam.actions--;
      demote(s, person(s, a.lt)!);
      advanceLessons(s);
      return 'Done. Nobody at the table looks at him.';
    }
  }
}

/**
 * Send a lieutenant back to the street: his branches (and their jobs) and his
 * crew come back to the boss, and he becomes a hood in the boss's crew, with
 * the experience to be made again one day. He won't forget it.
 */
export function demote(s: GameState, l: Person): Hood {
  const fam = s.families[l.family];
  for (const b of branchesOf(s, l)) assignBranch(s, l.family, b, fam.bossId);
  for (const h of crewOf(s, l)) h.under = fam.bossId;
  const h: Hood = {
    id: `h${s.nextId++}`,
    name: l.name,
    nickname: l.nickname,
    family: l.family,
    under: fam.bossId,
    muscle: l.muscle,
    brains: l.brains,
    nerve: l.nerve,
    charm: l.charm,
    traits: [...l.traits],
    loyalty: Math.max(0, l.loyalty - DEMOTE_LOYALTY),
    xp: PROMOTE_XP,
    status: l.status === 'wounded' || l.status === 'jailed' ? l.status : 'active',
    recover: l.recover,
    bio: `Ran ${l.nickname ? `things as "${l.nickname}"` : 'a crew'} until the boss took it back. Hasn't forgotten.`,
  };
  s.people = s.people.filter((p) => p !== l);
  s.hoods.push(h);
  allocate(s, l.family);
  return h;
}

/** Let a hood go, between months. One with loose lips talks on the way out. */
export function fireHood(s: GameState, f: FamilyId, id: string): string | null {
  if (!atOrders(s)) return 'Not in the middle of a week.';
  const h = hood(s, id);
  if (!h || h.family !== f) return 'Not one of ours.';
  s.hoods = s.hoods.filter((x) => x !== h);
  if (h.traits.includes('looselips')) addHeat(s, f, FIRED_TALK, `${h.name}, let go, is telling everyone why`);
  allocate(s, f);
  return null;
}
export const FIRED_TALK = 4;

// ---------------------------------------------------------------- allocation

export function needFor(s: GameState, f: FamilyId, j: Job, p: Person): number {
  const k = j.kind;
  let n: number;
  switch (k) {
    case 'collect':
      n = Math.ceil(stopsOf(protectedBy(s, f)) / 5);
      break;
    case 'signup':
      n = building(s, j.target)?.protectedBy && building(s, j.target)?.protectedBy !== f ? 2 : 1;
      break;
    case 'block':
      n = 2;
      break;
    case 'recruit':
    case 'charity':
    case 'badmouth':
    case 'warn':
      n = 1;
      break;
    case 'rough':
      n = 2;
      break;
    case 'intimidate':
      n = 2;
      break;
    case 'guard':
      n = 2;
      break;
    case 'hit':
    case 'wreck':
      n = 3;
      break;
    case 'takeover':
      n = 4;
      break;
    case 'buy':
    case 'fitout':
    case 'phone':
      n = 1;
      break;
    case 'runSpeak':
      n = rackets(s, f, 'speakeasy').length;
      break;
    case 'runGamble':
      n = rackets(s, f, 'gambling').length;
      break;
    case 'distill':
      n = rackets(s, f, 'still').length;
      break;
    case 'supply':
      n = rackets(s, f, 'still').length && rackets(s, f, 'speakeasy').length ? 1 : 0;
      break;
    case 'payoff':
    case 'beat':
      n = 0;
      break;
  }
  if (JOBS[k].risky && p.traits.includes('cautious')) n = Math.max(1, n - 1);
  return n;
}

/**
 * Hand out hoods (per person) and cars (per family) from the top of each list
 * down. Each job takes the free hands best suited to it: the best talker on a
 * sign-up, the toughest on a takeover.
 */
export function allocate(s: GameState, f: FamilyId): void {
  let cars = s.families[f].cars;
  const runners = members(s, f).sort((a, b) => (a.role === 'boss' ? -1 : b.role === 'boss' ? 1 : 0));
  for (const p of runners) {
    // The runner works too: a crew of two is three pairs of hands.
    const pool: Worker[] = p.status === 'active' ? [...ready(s, p), p] : [];
    let left = pool.length;
    for (const j of p.jobs) {
      if (j.done) continue;
      j.need = needFor(s, f, j, p);
      j.hoods = 0;
      j.squad = [];
      j.car = false;
      j.stalled = null;
      if (p.status !== 'active') {
        j.stalled = p.status === 'wounded' ? `${first(p)} is laid up` : `${first(p)} is inside`;
        continue;
      }
      if (j.target && !targets(s, f, j.kind).some((t) => t.id === j.target)) {
        j.stalled = 'Target no longer valid';
        continue;
      }
      if (j.kind === 'payoff' && f === 'player' && (!about(s, 'captain') || recall(s, 'captain.hostile') > s.month)) {
        j.stalled = about(s, 'captain') ? `${figureName(s, 'captain')} won't take our money` : 'No captain to pay';
        continue;
      }
      if (j.need === 0) continue;
      const cost =
        j.kind === 'buy'
          ? price(building(s, j.target)!, f)
          : j.kind === 'fitout'
            ? FITOUT_COST
            : j.kind === 'phone'
              ? PHONE_COST
              : j.kind === 'charity'
                ? CHARITY_COST
                : 0;
      // Only jobs that cost money wait for it: collecting must never stall on debt.
      if (cost > 0 && cost > s.families[f].cash) {
        j.stalled = `Needs $${cost} (we have $${Math.max(0, Math.round(s.families[f].cash))})`;
        continue;
      }
      if (JOBS[j.kind].car) {
        if (cars <= 0) {
          j.stalled = 'No car';
          continue;
        }
      }
      const h = Math.min(j.need, left);
      if (!JOBS[j.kind].ongoing && h < j.need) {
        j.stalled = left ? `Needs ${j.need} hands, only ${left} free` : 'Nobody free';
        continue;
      }
      if (h === 0) {
        j.stalled = 'Nobody free';
        continue;
      }
      // Best suited first; the runner only goes if nobody better is free.
      pool.sort((a, b) => statOf(b, j.kind) - statOf(a, j.kind) || (a.id === p.id ? 1 : b.id === p.id ? -1 : 0));
      j.squad = pool.splice(0, h).map((w) => w.id);
      j.hoods = h;
      left -= h;
      if (JOBS[j.kind].car) {
        j.car = true;
        cars--;
      }
    }
  }
}

// ---------------------------------------------------------------- month start

export function startMonth(s: GameState): void {
  if (s.run || s.over) return;
  for (const b of s.buildings) {
    b.raided = false;
    b.refused = false;
  }
  for (const f of FAMILIES) {
    s.families[f].ledger = [];
    s.families[f].weekEnds = [];
    s.families[f].heatLog = [];
  }
  s.blockHeatLog = [];
  s.moodLog = [];
  s.run = {
    day: 0,
    hour: 0,
    weeksDone: 0,
    paused: false,
    queue: [],
    scheduled: [],
    changesLeft: 2,
    rivalChangesLeft: 2,
    nextCardId: 1,
    log: [],
    news: [],
    hqRaided: [],
    notices: [],
    warned: [],
  };
  for (const f of FAMILIES) {
    allocate(s, f);
    const fam = s.families[f];
    const payer = members(s, f).find((p) => p.jobs.some((j) => j.kind === 'payoff' && !j.stalled));
    fam.captain = !!payer;
  }
  for (const p of s.people) {
    p.wins = 0;
    p.x = p.homeX;
    p.y = p.homeY;
    for (const j of p.jobs) prepare(s, p, j);
  }
  schedule(s);
}

function prepare(s: GameState, p: Person, j: Job): void {
  j.progress = 0;
  j.checked = false;
  j.x = p.homeX;
  j.y = p.homeY;
  const info = JOBS[j.kind];
  if (info.ongoing) {
    const t = building(s, j.target);
    if (t) {
      j.x = t.x;
      j.y = t.y;
    }
    j.days = 0;
    return;
  }
  j.days = workDays(s, p, j);
}

/** Days a one-off job takes once its squad is there (for a block: at the next door). */
function workDays(s: GameState, p: Person, j: Job): number {
  const info = JOBS[j.kind];
  if (j.kind === 'block') {
    const door = nextDoor(s, j);
    return door ? doorDays(s, p, j, door) : 1;
  }
  // Working off your own turf takes longer: nobody knows you there.
  const t = building(s, j.target);
  const away = (j.kind === 'signup' || j.kind === 'takeover') && !!t && !onTurf(s, p.family, t, t.id);
  const hot = !!j.target && heatAt(s, targetPos(s, j)) >= SLOW_HEAT;
  return adjustDays(s, j, info.work, away, hot) + (info.risky && p.traits.includes('cautious') ? CAUTIOUS_DAYS : 0);
}

/** A base number of work days, adjusted for the squad's skill, the approach, being off our turf and a hot block (the knobs are in util). */
function adjustDays(s: GameState, j: Job, base: number, away: boolean, hot: boolean): number {
  const posture = j.posture === 'quiet' ? QUIET_DAYS : j.posture === 'loud' ? LOUD_DAYS : 0;
  return Math.max(1, base - Math.floor((squadStat(s, j) - 5) / SKILL_STEP) + posture + (away ? OFF_TURF_DAYS : 0) + (hot ? HOT_DAYS : 0));
}

export interface JobPlan {
  /** Day the squad sets out, or null if it won't this month. */
  start: number | null;
  /** Day it should be done (may run past the month). */
  end: number | null;
}

/**
 * A rough plan of a person's month, for the orders screen: hands go to jobs top
 * down, and hands freed by a finished job pick up the next one waiting (as they
 * do in the month itself). Ongoing jobs hold their hands all month. Travel and
 * work days are estimates; cards and fights will change things.
 */
export function forecast(s: GameState, p: Person): { jobs: Record<string, JobPlan>; freeFrom: number[] } {
  const hands = p.status === 'active' ? ready(s, p).length + 1 : 0;
  const free: number[] = Array.from({ length: hands }, () => 0);
  const jobs: Record<string, JobPlan> = {};
  for (const j of p.jobs) {
    if (j.done) continue;
    const none = { start: null, end: null };
    // Stalls that more hands won't fix (money, a car, the target) stay stalled.
    if (j.stalled && !/hands|Nobody free/.test(j.stalled)) {
      jobs[j.id] = none;
      continue;
    }
    if (JOBS[j.kind].ongoing) {
      let n = j.need;
      for (let i = 0; i < free.length && n > 0; i++) {
        if (free[i] === 0) {
          free[i] = DAYS + 1;
          n--;
        }
      }
      jobs[j.id] = j.need && n < j.need ? { start: 1, end: DAYS } : none;
      continue;
    }
    if (!j.need || j.need > hands) {
      jobs[j.id] = none;
      continue;
    }
    const order = free.map((d, i) => ({ d, i })).sort((a, b) => a.d - b.d);
    const crew = order.slice(0, j.need);
    const begin = crew[crew.length - 1].d;
    if (begin >= DAYS) {
      jobs[j.id] = none;
      continue;
    }
    let length: number;
    const home = { x: p.homeX, y: p.homeY };
    if (isBlockId(j.target)) {
      // Door to door, nearest first.
      let at = home;
      length = 0;
      const doors = blockOpen(s, j.target);
      while (doors.length) {
        doors.sort((a, b) => travel(s, a, at) - travel(s, b, at));
        const d = doors.shift()!;
        length += travelDays(s, p.family, d, at, JOBS[j.kind].car) + doorDays(s, p, j, d);
        at = d;
      }
      length = Math.max(1, Math.ceil(length));
    } else {
      length = Math.ceil(travelDays(s, p.family, home, targetPos(s, j), JOBS[j.kind].car) + workDays(s, p, j));
    }
    const end = begin + length;
    for (const c of crew) free[c.i] = end;
    jobs[j.id] = { start: begin + 1, end };
  }
  return { jobs, freeFrom: free };
}

function schedule(s: GameState): void {
  const run = s.run!;
  const pf = s.families.player;
  const add = (kind: ScheduledEvent['kind'], ref: string | null = null, from = 3, to = 27) =>
    run.scheduled.push({ day: int(s, from, to), kind, ref });
  // The patrolman comes when HQ is hot or one of our blocks is: whichever is worse.
  const beat = Math.max(pf.heat, hottestHeld(s, 'player'));
  const cop = about(s, 'patrolman');
  if (cop && recall(s, 'patrolman.quiet') <= s.month && beat >= 15 && chance(s, 0.25 + beat / 150)) add('cop');
  const supply = members(s, 'player')
    .flatMap((p) => p.jobs)
    .find((j) => j.kind === 'supply' && j.hoods);
  if (supply && chance(s, has(s, 'player', 'mechanic') ? 0.25 : 0.5)) add('tail');
  if (s.month > 0) {
    // Cards come from the situation, not a timer: each needs something on the street to prompt it.
    const ours = allBlocks(s).filter((id) => blockBuildings(s, id).some((b) => holder(b) === 'player'));
    if (squeezed(s).length && chance(s, OFFER_CHANCE)) add('offer');
    if (s.hoods.some((h) => h.family === 'player' && h.status === 'active') && chance(s, 0.1 + hottestHeld(s, 'player') / 200)) add('bail');
    if (s.families.rival.notice && talkers(s).length && chance(s, 0.35)) add('snitch');
    if (ours.some((id) => moodOf(s, 'player', id).goodwill >= LIKED_ASKS) && chance(s, 0.4)) add('favour');
    if (ours.some((id) => resentful(s, id)) && chance(s, 0.5)) add('petition');
    if (about(s, 'reporter') && pf.heat >= REPORTER_HEAT && chance(s, 0.4)) add('reporter');
    if (
      about(s, 'beatcop') &&
      recall(s, 'beatcop.quiet') <= s.month &&
      members(s, 'player').some((p) => p.jobs.some((j) => j.kind === 'beat' && !j.stalled)) &&
      chance(s, 0.3)
    )
      add('beatcop');
    if (s.families.rival.notice && !s.truce && contestedBlock(s) && chance(s, 0.3)) add('sitdown');
    if (grudges(s).length && chance(s, GRUDGE_CHANCE)) add('grudge');
  }
  for (const p of s.people) if (p.plotting && p.status === 'active') add('defect', p.id, 6, 22);
  // Informants: rival moves against us get tipped off a few days early.
  for (const r of RIVALS.flatMap((f) => active(s, f))) {
    for (const j of r.jobs) {
      if (JOBS[j.kind].ongoing || j.stalled || !targetsPlayer(s, j)) continue;
      const eta = Math.ceil(travelDays(s, r.family, r, targetPos(s, j), j.car) + j.days);
      // A block that likes us talks: the more goodwill, the likelier the warning.
      const talk = moodOf(s, 'player', blockId(targetPos(s, j))).goodwill / 200;
      if (eta > 3 && chance(s, 0.4 + talk + (r.traits.includes('looselips') ? 0.3 : 0)))
        run.scheduled.push({ day: Math.max(1, eta - 3), kind: 'tip', ref: j.id });
    }
  }
}

function targetsPlayer(s: GameState, j: Job): boolean {
  const b = building(s, j.target) ?? building(s, j.target?.startsWith('own:') ? j.target.slice(4) : null);
  if (b) return b.owner === 'player' || b.protectedBy === 'player';
  if (hood(s, j.target)?.family === 'player') return true;
  return person(s, j.target)?.family === 'player';
}

function targetPos(s: GameState, j: Job): { x: number; y: number } {
  const t = j.target ?? '';
  if (t.startsWith('fig:')) return figurePos(s, t.slice(4) as FigureRole);
  if (t.startsWith('own:')) return building(s, t.slice(4)) ?? { x: j.x, y: j.y };
  if (isBlockId(j.target)) return (j.kind === 'block' && nextDoor(s, j)) || blockCentre(s, j.target);
  const h = hood(s, j.target);
  if (h) return person(s, h.under) ?? { x: j.x, y: j.y };
  return building(s, j.target) ?? person(s, j.target) ?? place(s, j.target) ?? { x: j.x, y: j.y };
}

/** The nearest door on a block job's block still worth knocking on. */
function nextDoor(s: GameState, j: Job): Building | null {
  if (!isBlockId(j.target)) return null;
  const at = { x: j.x, y: j.y };
  return blockOpen(s, j.target).sort((a, b) => dist(a, at) - dist(b, at) || a.id.localeCompare(b.id))[0] ?? null;
}

/** Days at one door of a block job: a home is a quick chat, a shop takes longer. */
function doorDays(s: GameState, p: Person, j: Job, b: Building): number {
  return adjustDays(s, j, isHome(b) ? HOME_DOOR_DAYS : SHOP_DOOR_DAYS, !onTurf(s, p.family, b, b.id), heatAt(s, b) >= SLOW_HEAT);
}

/** The chance a shopkeeper (or a tenant) says yes. */
export function signupOdds(s: GameState, f: FamilyId, j: Job, b: Building): number {
  return Math.max(
    0.15,
    Math.min(
      0.95,
      0.4 +
        squadStat(s, j, 'charm') * 0.04 +
        squadStat(s, j, 'muscle') * 0.02 +
        (j.posture === 'quiet' ? -0.1 : j.posture === 'loud' ? 0.15 : 0) +
        // Shopkeepers next to our turf have seen what happens to the ones who say no.
        (onTurf(s, f, b, b.id) ? TURF_BONUS : -TURF_BONUS) +
        (isHome(b) ? HOME_EASE : 0) +
        // A block that fears or likes us is easier to sign up.
        grip(s, f, b) * GRIP_PULL,
    ),
  );
}

// ---------------------------------------------------------------- the day loop

export type StepResult = 'card' | 'continue' | 'week' | 'done';

/** Play on to the end of the day (or until a card, the week's end or the month's end). */
export function stepDay(s: GameState): StepResult {
  for (;;) {
    const r = stepHour(s);
    if (r !== 'continue' || !s.run || s.run.hour >= HOURS) return r;
  }
}

/** One hour: crews walk and work. The day's business (events, raids, drumming up) happens as each day begins. */
export function stepHour(s: GameState): StepResult {
  const run = s.run;
  if (!run) return 'done';
  if (run.queue.length) return 'card';
  if (run.day >= DAYS && run.hour >= HOURS) return 'done';
  if (run.paused) return 'week';
  if (run.day === 0 || run.hour >= HOURS) {
    if (run.day > 0 && run.day % WEEK === 0 && run.weeksDone < run.day / WEEK) {
      endWeek(s);
      return 'week';
    }
    run.hour = 0;
    beginDay(s, ++run.day);
    if (run.queue.length) return 'card';
  }
  run.hour++;

  for (const p of s.people) {
    if (p.status !== 'active') continue;
    let lead: Job | null = null;
    for (const j of p.jobs) {
      if (j.done || j.stalled || JOBS[j.kind].ongoing || !j.hoods) continue;
      // A job picked up mid-month is sized for the squad it actually got.
      if (!j.checked && !j.progress) j.days = workDays(s, p, j);
      personality(s, p, j);
      const t = targetPos(s, j);
      for (let i = 0; i < pace(s, p.family, j.car) && (j.x !== t.x || j.y !== t.y); i++) {
        const next = stepTo(s, j, t);
        j.x = next.x;
        j.y = next.y;
      }
      if (!lead) lead = j;
      // Progress is counted in hours on the spot; the work takes its days.
      if (j.x === t.x && j.y === t.y) {
        j.progress++;
        if (j.progress >= j.days * HOURS) {
          complete(s, p, j);
          // The squad is free: hand them on to whatever on the list is still waiting.
          if (j.done) allocate(s, p.family);
        }
      }
      if (run.queue.length) break;
    }
    // The runner goes along with their most important job, or goes home.
    const goal = lead && !lead.done ? { x: lead.x, y: lead.y } : { x: p.homeX, y: p.homeY };
    for (let i = 0; i < pace(s, p.family, !!lead?.car) && (p.x !== goal.x || p.y !== goal.y); i++) {
      const next = stepTo(s, p, goal);
      p.x = next.x;
      p.y = next.y;
    }
    if (run.queue.length) break;
  }

  if (run.queue.length) return 'card';
  return run.day >= DAYS && run.hour >= HOURS ? 'done' : 'continue';
}

/** The business of a new day: runners arriving with orders, events falling due, raids, and idle crews drumming up work. */
function beginDay(s: GameState, d: number): void {
  const run = s.run!;
  for (const p of s.people) {
    if (p.pending && p.pending.arriveDay <= d) {
      const jobs = p.pending.jobs;
      p.pending = null;
      if (p.status === 'active') applyJobs(s, p, jobs, 'runner');
    }
  }
  for (const ev of run.scheduled.filter((e) => e.day === d)) fire(s, ev);
  raids(s);
  for (const f of FAMILIES) hqRaid(s, f);
  for (const p of s.people) if (p.status === 'active') drumUp(s, p);
}

/**
 * A crew told to drum up business puts an idle hand on the nearest door next
 * to our turf that pays nobody: a quiet sign-up at the bottom of the list, so
 * it never takes hands from real orders.
 */
function drumUp(s: GameState, p: Person): void {
  if (p.idle !== 'canvass' || p.jobs.some((j) => j.auto && !j.done)) return;
  if (!idleHoods(s, p).length) return;
  const home = { x: p.homeX, y: p.homeY };
  const queued = new Set(s.people.flatMap((x) => x.jobs.filter((j) => !j.done).map((j) => j.target)));
  const door = s.buildings
    .filter((b) => isHome(b) && !b.owner && !b.protectedBy && !b.refused && !queued.has(b.id) && onTurf(s, p.family, b, b.id))
    .sort((a, b) => dist(a, home) - dist(b, home) || a.id.localeCompare(b.id))[0];
  if (!door) return;
  const j = blankJob(newId(s), 'signup', door.id, 'quiet');
  j.auto = true;
  p.jobs.push(j);
  allocate(s, p.family);
  if (!j.hoods) {
    p.jobs = p.jobs.filter((x) => x !== j);
    return;
  }
  prepare(s, p, j);
  j.x = p.x;
  j.y = p.y;
}

function personality(s: GameState, p: Person, j: Job): void {
  if (j.checked) return;
  j.checked = true;
  if (
    p.traits.includes('hothead') &&
    j.posture !== 'loud' &&
    ['signup', 'hit', 'wreck', 'takeover'].includes(j.kind) &&
    chance(s, 0.6 - p.authority / 200)
  ) {
    if (p.family === 'player') {
      card(s, {
        kind: 'hothead',
        title: `${first(p)} wants to make an example`,
        text: `${label(p)} sends word about the ${lowerFirst(jobTitle(s, j))} job: "Quiet don't work in this neighbourhood, boss. Let me do this my way." Everyone knows what his way is.`,
        options: [
          { id: 'leash', label: 'Let him off the leash', hint: 'Posture becomes Loud: faster, stronger, much more heat' },
          { id: 'rein', label: 'Rein him in', hint: `${first(p)} loses face with his crew (Authority −8) and resents it` },
        ],
        ctx: { p: p.id, job: j.id },
        focus: targetPos(s, j),
      });
    } else {
      j.posture = 'loud';
      j.days = Math.max(1, j.days - 1);
    }
  }
}

/** Rackets within this walk of a station house are raided this many times as often. */
const STATION_REACH = 3;
const STATION_RAIDS = 1.5;

function raids(s: GameState): void {
  for (const b of s.buildings) {
    if (!b.owner || !b.racket || b.raided) continue;
    const fam = s.families[b.owner];
    const paid = (fam.captain ? 0.5 : 1) * (beatPaid(s, b.owner, blockId(b)) ? 0.5 : 1);
    // Residents who like the family don't talk to the police.
    const quiet = 1 - moodOf(s, b.owner, blockId(b)).goodwill / 200;
    // Raids set out from the ward's station house: a racket round the corner from one is easy pickings.
    const station = nearPlace(s, 'station', b, STATION_REACH) ? STATION_RAIDS : 1;
    if (!chance(s, (heatAt(s, b) / RAID_ODDS) * paid * quiet * station)) continue;
    b.raided = true;
    s.stats.raids += b.owner === 'player' ? 1 : 0;
    addHeat(s, b.owner, -5, `Raid on ${b.name} let off steam`, b);
    if (b.racket !== 'gambling' && fam.liquor) {
      const lost = Math.ceil(fam.liquor * 0.3);
      fam.liquor -= lost;
      log(s, `${lost} cases of liquor seized at ${b.name}.`, b.owner);
    }
    const mine = b.owner === 'player';
    if (mine)
      notice(
        s,
        'raid',
        'alarm',
        `Police raided ${b.name}`,
        `The ${b.racket} is shut for the month. The block's heat was ${heatAt(s, b)}.`,
        b,
      );
    log(s, `Police raid ${b.name}. The ${b.racket} is shut for the month.`, b.owner);
    story(
      s,
      `DRY AGENTS RAID ${b.front.toUpperCase()} ON ${streetOf(b).toUpperCase()}`,
      `Officers smashed ${b.racket === 'still' ? 'a copper still' : b.racket === 'gambling' ? 'a roulette wheel' : 'forty bottles of "cough syrup"'} at ${b.name}. The proprietor expressed shock that any of it was there.`,
      mine ? 6 : 3,
    );
    const there = active(s, b.owner).find((p) => p.x === b.x && p.y === b.y);
    if (there && chance(s, has(s, b.owner, 'lawyer') ? 0.2 : 0.4)) {
      arrest(s, there);
      if (mine) arrested(s, there, b);
      else rivalRespond(s, b.owner);
    }
  }
}

/** A raid on HQ when HQ heat runs high: cash seized, one of the boss's own crew picked up. */
function hqRaid(s: GameState, f: FamilyId): void {
  const fam = s.families[f];
  const run = s.run!;
  if (fam.heat < HQ_RAID_FROM || run.hqRaided.includes(f)) return;
  const hq = bossOf(s, f);
  const quiet = 1 - moodOf(s, f, blockId({ x: hq.homeX, y: hq.homeY })).goodwill / 200;
  if (!chance(s, ((fam.heat - HQ_RAID_FROM) / HQ_RAID_ODDS) * (fam.captain ? 0.5 : 1) * quiet)) return;
  run.hqRaided.push(f);
  const boss = bossOf(s, f);
  const seized = Math.min(HQ_SEIZE_MAX, Math.max(0, Math.round(fam.cash * HQ_SEIZE)));
  spend(s, f, seized, 'Cash seized in the raid on HQ');
  const was = fam.heat;
  addHeat(s, f, -15, 'Raid on HQ let off steam');
  const home = crewOf(s, boss).filter((h) => h.status === 'active');
  const nabbed = home.length ? pick(s, home) : null;
  if (nabbed) {
    nabbed.status = 'jailed';
    nabbed.recover = has(s, f, 'lawyer') ? 1 : 2;
    allocate(s, f);
  }
  const what = `${seized ? `$${seized} seized` : 'Nothing worth seizing'}${nabbed ? `, ${nabbed.name} taken in` : ''}`;
  log(s, `Police raid ${f === 'player' ? 'our HQ' : `${first(boss)}'s HQ`}. ${what}.`, f);
  story(
    s,
    `POLICE RAID ${f === 'player' ? 'RUSSO' : 'CALLOWAY'} HOME`,
    `Detectives spent the morning at the residence of ${boss.name}, leaving with ${seized ? 'a strongbox' : 'nothing but a parking ticket'}. ${boss.name} described the visit as "a social call."`,
    f === 'player' ? 8 : 5,
  );
  if (f === 'player') {
    emergency(s, 'Police at the door', `The police raided HQ. ${what}.`, { x: boss.homeX, y: boss.homeY });
    notice(s, 'hq', 'alarm', 'Police raided HQ', `${what}. HQ heat had reached ${was}.`, {
      x: boss.homeX,
      y: boss.homeY,
    });
  }
}

function arrest(s: GameState, p: Person): void {
  p.status = 'jailed';
  p.recover = has(s, p.family, 'lawyer') ? 1 : 2;
  log(s, `${label(p)} was taken in.`, p.family);
  allocate(s, p.family);
}

// ---------------------------------------------------------------- scheduled events

function fire(s: GameState, ev: ScheduledEvent): void {
  const pf = s.families.player;
  switch (ev.kind) {
    case 'cop': {
      // He walks the hottest beat we do business on.
      const cop = about(s, 'patrolman');
      if (!cop) return;
      const ours = s.buildings.filter((x) => !isHome(x) && (x.owner === 'player' || x.protectedBy === 'player'));
      const top = Math.max(0, ...ours.map((x) => heatAt(s, x)));
      const b = pick(
        s,
        ours.filter((x) => heatAt(s, x) === top),
      );
      if (!b) return;
      card(s, {
        kind: 'cop',
        title: recall(s, 'patrolman.paid') ? `${surname(cop)} is back` : 'A patrolman is asking questions',
        text: recall(s, 'patrolman.paid')
          ? pick(s, [
              `${cop.name} is back at ${b.name}. Last time's envelope must be spent: he's pricing new shoes.`,
              `${surname(cop)} stopped by ${b.name} and mentioned, to nobody in particular, that the cost of living is something terrible.`,
            ])
          : recall(s, 'patrolman.complained')
            ? `${cop.name} is at ${b.name} again, with his notebook and a new friend from the precinct. He remembers you.`
            : pick(s, [
                `${cop.name} has been in ${b.name} three times this week and hasn't bought a thing. He's writing in a little notebook.`,
                `${cop.name} has taken to standing outside ${b.name} at closing time, rocking on his heels and counting who comes out.`,
                `${cop.name} asked the owner of ${b.name} who his friends are. Then he asked again, slower.`,
                `${cop.name} has been asking the kids on ${streetOf(b)} who pays for their sodas.`,
              ]),
        options: [
          {
            id: 'bribe',
            label: `Slip him $${copPrice(s)}`,
            hint: recall(s, 'patrolman.paid') ? 'Heat −6. He got more expensive' : 'Heat −6',
            disabled: pf.cash < copPrice(s),
          },
          {
            id: 'lean',
            label: 'Lean on him',
            hint: recall(s, 'patrolman.complained')
              ? 'Last time he went to the captain'
              : 'He might back off. He might complain to the captain.',
          },
          { id: 'ignore', label: 'Ignore him', hint: 'He might be nobody. He might be the start of a raid.' },
        ],
        ctx: { b: b.id },
        focus: b,
      });
      return;
    }
    case 'tail': {
      const still = rackets(s, 'player', 'still')[0];
      if (!still) return;
      card(s, {
        kind: 'tail',
        title: 'Your driver spots a tail',
        text: `A black sedan has been two cars behind the supply truck since it left ${still.name}.`,
        options: [
          { id: 'lose', label: 'Lose them', hint: 'Probably fine. Might crash the truck.' },
          { id: 'ambush', label: 'Lead them into an alley', hint: 'Whoever they are, they will regret it. Very loud.' },
          { id: 'dump', label: 'Dump the load', hint: 'Lose 20 cases, stay clean' },
        ],
        ctx: { b: still.id },
        focus: still,
      });
      return;
    }
    case 'grudge': {
      const b = pick(s, grudges(s));
      if (!b) return;
      card(s, {
        kind: 'grudge',
        title: `The owner of ${b.name} remembers`,
        text: pick(s, [
          `The owner of ${b.name}, the one your people roughed up, has a cousin at the precinct. The cousin has been asking about you.`,
          `The owner of ${b.name} still pays, but he's been telling anyone who'll listen what your boys did to him. Lately that includes a man from the Ledger.`,
          `The owner of ${b.name} has had his window fixed and his nerve back. He says next time he'll call the police, and he says it loudly.`,
        ]),
        options: [
          {
            id: 'smooth',
            label: `Make it right ($${PROMISE_COST})`,
            hint: 'An apology with an envelope: goodwill on the block, and it ends here',
            disabled: pf.cash < PROMISE_COST,
          },
          { id: 'again', label: 'Remind him', hint: 'More fear, more heat, and he remembers that too' },
          { id: 'ignore', label: 'Let him talk', hint: 'His cousin talks too: HQ heat' },
        ],
        ctx: { b: b.id },
        focus: b,
      });
      return;
    }
    case 'favour': {
      const id = allBlocks(s)
        .filter((x) => blockBuildings(s, x).some((b) => holder(b) === 'player') && moodOf(s, 'player', x).goodwill >= LIKED_ASKS)
        .sort((a, b) => moodOf(s, 'player', b).goodwill - moodOf(s, 'player', a).goodwill)[0];
      if (!id) return;
      const home = pick(s, blockBuildings(s, id));
      const street = streetOf(home);
      const asks = [
        `A widow at ${home.name} is three weeks behind on the rent, and the landlord has the bailiffs coming Thursday. The neighbours say you look after your own.`,
        `A mother on ${street} came by with her hat in her hands: her boy owes $40 to a card game that isn't yours, and they've stopped asking nicely.`,
        `The grocer on ${street} says the ice company cut him off over one late payment. His stock is spoiling on the shelves.`,
        `The super at ${home.name} says the coal man won't deliver to the building any more. There are children on the fourth floor.`,
      ];
      card(s, {
        kind: 'favour',
        title: `A favour asked on ${street}`,
        text: pick(s, asks),
        options: [
          { id: 'help', label: `Pay it ($${FAVOUR_COST})`, hint: 'Goodwill on the block', disabled: pf.cash < FAVOUR_COST },
          { id: 'word', label: 'Have a word with someone', hint: 'Fixed for free: more fear than gratitude, and a little heat' },
          { id: 'ignore', label: 'Not our business', hint: 'The block remembers who it asked' },
        ],
        ctx: { block: id, b: home.id },
        focus: home,
      });
      return;
    }
    case 'petition': {
      const id = allBlocks(s).find((x) => blockBuildings(s, x).some((b) => holder(b) === 'player') && resentful(s, x));
      if (!id) return;
      card(s, {
        kind: 'petition',
        title: `Talk of a petition on ${streetOf(blockCentre(s, id))}`,
        text: pick(s, [
          `Shopkeepers on ${blockName(s, id)} have been meeting in the back of St. Casimir's. Someone has been taking minutes.`,
          `A barber on ${blockName(s, id)} is collecting signatures. He says it's about the streetlamps. It is not about the streetlamps.`,
          `The shopkeepers on ${blockName(s, id)} have hired a lawyer between them. They pay us, and they hate it.`,
        ]),
        options: [
          { id: 'break', label: 'Break it up', hint: 'They stay afraid. More fear, less goodwill, and heat on the block' },
          {
            id: 'promise',
            label: `Send a turkey and a promise ($${PROMISE_COST})`,
            hint: 'Goodwill, a little less fear',
            disabled: pf.cash < PROMISE_COST,
          },
          { id: 'let', label: 'Let them talk', hint: 'Maybe they lose their nerve. Maybe they go to the papers' },
        ],
        ctx: { block: id },
        focus: blockCentre(s, id),
      });
      return;
    }
    case 'reporter': {
      const hq = bossOf(s, 'player');
      const reporter = figureName(s, 'reporter');
      card(s, {
        kind: 'reporter',
        title: recall(s, 'reporter.paid') || recall(s, 'reporter.burned') ? `${reporter} again` : 'A reporter is asking questions',
        text: recall(s, 'reporter.burned')
          ? `${reporter} of the Evening Ledger is back on their feet, with a cane and a grudge. They have been to the courthouse twice this week.`
          : recall(s, 'reporter.paid')
            ? `${reporter} of the Evening Ledger enjoyed your hospitality last time, and has a new story and the same thirst.`
            : pick(s, [
                `${reporter} of the Evening Ledger has been asking about the Russo family: who pays whom, and who drives the black sedan.`,
                `${reporter} of the Evening Ledger, notebook and very clean shoes, has been buying drinks for your cousins, and listening more than drinking.`,
                `${reporter}, the Ledger's crime reporter, has your name in a notebook, and the name of your café, and wants a quote. They'll print one either way.`,
              ]),
        options: [
          {
            id: 'drink',
            label: `A drink and an envelope ($${reporterPrice(s)})`,
            hint: recall(s, 'reporter.paid')
              ? 'The story softens: HQ heat down. He costs more each time'
              : 'The story softens: HQ heat down',
            disabled: pf.cash < reporterPrice(s),
          },
          { id: 'scare', label: 'Have someone lean on him', hint: "Usually works. When it doesn't, it makes the front page" },
          { id: 'ignore', label: 'Let him write', hint: 'A story runs: HQ heat up a little' },
        ],
        ctx: {},
        focus: { x: hq.homeX, y: hq.homeY },
      });
      return;
    }
    case 'beatcop': {
      const j = members(s, 'player')
        .flatMap((p) => p.jobs)
        .find((x) => x.kind === 'beat' && !x.stalled && x.target);
      if (!j) return;
      const id = j.target!;
      card(s, {
        kind: 'beatcop',
        title: 'The beat cop wants more',
        text: pick(s, [
          `${figureName(s, 'beatcop')}, who walks ${blockName(s, id)}, says the envelope is light. His sergeant has been asking where he eats lunch.`,
          `The cop on ${blockName(s, id)} has a new baby and a new opinion about what looking the other way is worth.`,
        ]),
        options: [
          {
            id: 'more',
            label: `Fatten it this once ($${BEAT_MORE})`,
            hint: 'He keeps looking the other way',
            disabled: pf.cash < BEAT_MORE,
          },
          { id: 'refuse', label: "A deal's a deal", hint: 'He makes a point of noticing things for a while: heat on the block' },
        ],
        ctx: { block: id },
        focus: blockCentre(s, id),
      });
      return;
    }
    case 'sitdown': {
      const id = contestedBlock(s);
      if (!id) return;
      card(s, {
        kind: 'sitdown',
        title: 'Calloway wants a sit-down',
        text: `A message from Big Jim: he'd like to sit down about ${blockName(s, id)} before somebody gets hurt. Neutral ground, the back room of a church hall, no guns.`,
        options: [
          {
            id: 'split',
            label: `Agree to split it (${TRUCE_MONTHS} months)`,
            hint: "Each keeps what he holds there; neither leans on the other's doors. Breaking it is war",
          },
          { id: 'demand', label: 'Tell him to pull out of it', hint: 'He might give up a door there. He might take it badly' },
          { id: 'refuse', label: 'No deal', hint: 'He takes it badly' },
        ],
        ctx: { block: id },
        focus: blockCentre(s, id),
      });
      return;
    }
    case 'offer': {
      const b = pick(s, squeezed(s));
      if (!b) return;
      const cost = Math.round(price(b, 'player') * OFFER_PRICE);
      card(s, {
        kind: 'offer',
        title: 'A shopkeeper in trouble',
        text: pick(s, [
          `The owner of ${b.name} is behind on his loans to some very impatient people. He'll sign the place over for $${cost} if you square his debts.`,
          `${b.name} is going under: the bank wants its money by Friday. The owner would rather sell to you for $${cost} than to the bank for nothing.`,
          `The owner of ${b.name} wants out of the city: his wife's people have a farm upstate. $${cost} and the keys are yours.`,
        ]),
        options: [
          { id: 'buy', label: `Buy him out ($${cost})`, hint: 'The building is ours, quietly', disabled: pf.cash < cost },
          { id: 'pass', label: 'Pass', hint: 'Someone else might not' },
        ],
        ctx: { b: b.id, cost },
        focus: b,
      });
      return;
    }
    case 'bail': {
      const h = pick(
        s,
        s.hoods.filter((x) => x.family === 'player' && x.status === 'active'),
      );
      const p = h && person(s, h.under);
      if (!h || !p) return;
      h.status = 'jailed';
      h.recover = 1;
      allocate(s, 'player');
      card(s, {
        kind: 'bail',
        title: `${hoodLabel(h)} is in the tank`,
        text: `${hoodFirst(h)}, from ${p.role === 'boss' ? 'your own' : `${first(p)}'s`} crew, ${pick(s, [
          "broke a bottle over a sailor's head at a dance hall",
          'was picked up for driving a borrowed car into a fruit stand',
          'took a swing at a patrolman who asked him to move along',
          'was found asleep in a bank lobby. Nobody can explain it, least of all him',
        ])}. ${hoodFirst(h)} is in a cell and scared, and scared people talk.`,
        options: [
          {
            id: 'pay',
            label: 'Pay the bail ($150)',
            hint: `${hoodFirst(h)} is back on the job tomorrow, and remembers who looked after them`,
            disabled: pf.cash < 150,
          },
          { id: 'leave', label: 'Let them sit', hint: 'Out of action for the month. Loyalty down. They might say something: heat +5.' },
        ],
        ctx: { p: p.id, h: h.id },
        focus: p,
      });
      return;
    }
    case 'snitch': {
      const r = talkers(s).find((x) => x.jobs.some((j) => !JOBS[j.kind].ongoing && !j.done && !j.stalled));
      if (!r) return;
      card(s, {
        kind: 'snitch',
        title: 'A Calloway man wants to sell',
        text: `A driver for the Calloway Outfit says he knows what ${label(r)} is up to this month. He wants $150 and a promise you never saw him.`,
        options: [
          { id: 'buy', label: 'Pay him ($150)', hint: 'Learn their plan. You can change yours.', disabled: pf.cash < 150 },
          { id: 'pass', label: 'Send him away', hint: 'Could be a trap anyway' },
        ],
        ctx: { p: r.id },
        focus: null,
      });
      return;
    }
    case 'tip': {
      const j = s.people.flatMap((p) => p.jobs).find((x) => x.id === ev.ref);
      const r = j && runnerOf(s, j);
      if (!j || !r || j.done || j.stalled || r.status !== 'active') return;
      tipoff(s, r, j);
      return;
    }
    case 'defect': {
      const p = person(s, ev.ref);
      if (!p || p.status !== 'active' || !p.plotting) return;
      if (p.family === 'player') defect(s, p);
      else if (lieutenants(s, 'player').length < LT_CAP && p.role === 'lt') {
        card(s, {
          kind: 'betrayal',
          title: `${first(p)} wants to talk`,
          text: `${label(p)} of ${s.families[p.family].name.replace(/^The /, 'the ')} is tired of ${first(bossOf(s, p.family))}'s scraps. They'll come over with their crew. Rats bite the hand that feeds them, of course.`,
          options: [
            { id: 'accept', label: 'Welcome them in', hint: 'Gain the lieutenant and their crew' },
            { id: 'refuse', label: 'Send them back', hint: 'Nothing changes' },
          ],
          ctx: { p: p.id },
          focus: p,
        });
      }
      return;
    }
  }
}

function defect(s: GameState, p: Person): void {
  const from = p.family;
  // Ours go over to the nearest rival; theirs come to us.
  const to = from === 'player' ? [...RIVALS].sort((a, b) => dist(bossOf(s, a), p) - dist(bossOf(s, b), p))[0] : 'player';
  // Shops pay whoever collects: a defecting collector takes half of them.
  const collects = p.jobs.some((j) => j.kind === 'collect' && j.hoods);
  const shops = collects ? protectedBy(s, from).filter((_, i) => i % 2 === 0) : [];
  for (const b of shops) b.protectedBy = to;
  const fam = s.families[from];
  for (const b of branchesOf(s, p)) assignBranch(s, from, b, fam.bossId);
  p.jobs = [];
  p.family = to;
  p.plotting = false;
  p.loyalty = 55;
  p.demand = null;
  p.ownBuilding = null;
  const dest = bossOf(s, to);
  p.homeX = dest.homeX;
  p.homeY = dest.homeY;
  // Their crew goes with them.
  const crew = crewOf(s, p);
  for (const h of crew) h.family = to;
  const men = crew.length === 1 ? `${hoodFirst(crew[0])}` : crew.length ? `${crew.length} of their crew` : 'nobody';
  const what = shops.length ? ` and ${shops.length} shops that used to pay us` : '';
  log(s, `${label(p)} has gone over to ${s.families[to].name}, taking ${men}${what}.`, from);
  story(
    s,
    `${p.nickname.toUpperCase()} CHANGES TEAMS`,
    `Associates of ${p.name} say the ${p.nickname} "just wanted a fresh start." The fresh start includes ${crew.length} men${what}.`,
    8,
  );
  if (from === 'player') {
    const who = crew.map(hoodFirst);
    emergency(
      s,
      `${first(p)} has betrayed you`,
      `${label(p)} walked out to ${s.families[to].name.replace(/^The /, 'the ')}${who.length ? ` with ${who.join(', ')}` : ''}${what}. Their branches are back on your desk.`,
      p,
    );
    for (const m of lieutenants(s, 'player')) m.loyalty = Math.max(0, m.loyalty - 5);
  }
  allocate(s, from);
  allocate(s, to);
}

// ---------------------------------------------------------------- completing jobs

function complete(s: GameState, p: Person, j: Job): void {
  const f = p.family;
  const fam = s.families[f];
  const b = building(s, j.target);
  const name = first(p);
  j.done = true;
  switch (j.kind) {
    case 'recruit': {
      const ground = place(s, j.target);
      if (ground) meet(s, p, ground, squadStat(s, j, 'charm'));
      return;
    }
    case 'signup': {
      if (!b || b.owner || b.protectedBy === f) return;
      if (b.protectedBy) return lean(s, p, j, b);
      if (chance(s, signupOdds(s, f, j, b))) {
        seasoned(s, j, squadStat(s, j, 'charm') >= squadStat(s, j, 'muscle') ? 'charm' : 'muscle');
        return signUp(s, b, p, j.posture, j);
      }
      if (j.auto) {
        b.refused = true;
        return log(s, `${b.name} turned ${squadNames(s, j) || name} away.`, f);
      }
      if (f === 'player') {
        card(s, {
          kind: 'shopkeeper',
          title: 'The shopkeeper says no',
          text: `The ${isHome(b) ? 'landlord' : 'owner'} of ${b.name} told ${squadNames(s, j) || name} he's "already got insurance, thank you." He says it with a shaking voice.`,
          options: [
            { id: 'lean', label: 'Lean on him', hint: 'He sees sense. Heat +8.' },
            { id: 'sweeten', label: 'Sweeten it ($100)', hint: 'He sees sense, quietly.', disabled: fam.cash < 100 },
            { id: 'walk', label: 'Walk away', hint: 'Try again next month' },
          ],
          ctx: { p: p.id, b: b.id },
          focus: b,
        });
      } else if (j.posture !== 'quiet') {
        addHeat(s, f, 8, `Shopkeeper beaten at ${b.name}`, b);
        roughed(s, f, b);
        signUp(s, b, p, 'quiet');
      }
      return;
    }
    case 'block':
      return knock(s, p, j);
    case 'charity': {
      const id = j.target!;
      if (fam.cash < CHARITY_COST) return log(s, `${name} couldn't raise the $${CHARITY_COST} for charity.`, f);
      spend(s, f, CHARITY_COST, `Charity on ${blockName(s, id)}`);
      // Handed out through the church, charity goes further: the priest vouches for it.
      const church = nearPlace(s, 'church', blockCentre(s, id), CHURCH_REACH);
      addMood(
        s,
        f,
        id,
        'goodwill',
        Math.round(CHARITY_GOODWILL * (church ? CHURCH_CHARITY : 1)),
        church ? 'Charity through the church' : 'Charity: coal for the stoves',
      );
      seasoned(s, j);
      log(s, `${squadNames(s, j) || name} handed out coal and turkeys on ${blockName(s, id)}.`, f);
      if (f === 'player')
        story(
          s,
          `MYSTERY BENEFACTOR WARMS ${streetOf(blockCentre(s, id)).toUpperCase()}`,
          'Families report deliveries of coal "from a friend." The friend did not leave a card. He did not need to.',
          3,
        );
      return;
    }
    case 'intimidate': {
      const id = j.target!;
      addMood(s, f, id, 'fear', INTIMIDATE_FEAR, 'Intimidation: windows broken');
      addMood(s, f, id, 'goodwill', -4, 'Intimidation: windows broken');
      addHeat(s, f, 4, `Windows broken on ${blockName(s, id)}`, blockCentre(s, id));
      seasoned(s, j);
      log(s, `${squadNames(s, j) || name} put the fear into ${blockName(s, id)}.`, f);
      if (isRival(f) && blockBuildings(s, id).some((b) => holder(b) === 'player'))
        notice(
          s,
          'rival',
          'warn',
          `${outfit(s, f)}'s men broke windows on ${blockName(s, id)}`,
          `The block fears him more now (fear ${moodOf(s, f, id).fear}).`,
          blockCentre(s, id),
        );
      return;
    }
    case 'badmouth': {
      const id = j.target!;
      // The talk is about whoever we're at odds with on that block: the one holding the most there.
      const foe = [...foesOf(f)].sort(
        (a, c) => blockBuildings(s, id).filter((x) => holder(x) === c).length - blockBuildings(s, id).filter((x) => holder(x) === a).length,
      )[0];
      addMood(s, foe, id, 'goodwill', -BADMOUTH, `Talk going round about ${s.families[foe].name}`);
      seasoned(s, j);
      log(s, `${squadNames(s, j) || name} spread some talk about ${s.families[foe].name} on ${blockName(s, id)}.`, f);
      if (foe === 'player')
        notice(
          s,
          'rival',
          'warn',
          `Talk going round about us on ${blockName(s, id)}`,
          `${outfit(s, f)}'s people are souring our name there. Our goodwill is down to ${moodOf(s, 'player', id).goodwill}.`,
          blockCentre(s, id),
        );
      return;
    }
    case 'buy': {
      if (!b || b.owner) return;
      const cost = price(b, f);
      if (fam.cash < cost) return log(s, `${name} couldn't raise the $${cost} for ${b.name}.`, f);
      spend(s, f, cost, `Bought ${b.name}`);
      b.owner = f;
      b.protectedBy = null;
      p.wins++;
      seasoned(s, j);
      log(s, `${name} bought ${b.name}.`, f);
      if (f === 'player')
        story(
          s,
          `${b.name.toUpperCase()} CHANGES HANDS`,
          `${b.name} on ${streetOf(b)} has been sold to "a local businessman." The old owner is said to be delighted, and to be moving to Florida.`,
          4,
        );
      advanceLessons(s);
      return;
    }
    case 'fitout': {
      if (!b || b.owner !== f || b.racket) return;
      if (fam.cash < FITOUT_COST) return log(s, `${name} couldn't afford to fit out ${b.name}.`, f);
      spend(s, f, FITOUT_COST, `Back room fitted at ${b.name}`);
      b.racket = b.suits;
      p.wins++;
      seasoned(s, j);
      log(s, `${squadNames(s, j) || name} opened a ${b.racket} in the back of ${b.name}.`, f);
      if (f === 'player')
        story(
          s,
          `${b.front.toUpperCase()} DOES BRISK LATE TRADE`,
          `${b.name} on ${streetOf(b)} reports unusual demand for its services after 10 p.m.`,
          3,
        );
      allocate(s, f);
      advanceLessons(s);
      return;
    }
    case 'phone': {
      if (!b || b.owner !== f || b.telephone) return;
      if (fam.cash < PHONE_COST) return log(s, `${name} couldn't pay for the line at ${b.name}.`, f);
      spend(s, f, PHONE_COST, `Telephone at ${b.name}`);
      b.telephone = true;
      log(s, `A telephone line now runs into ${b.name}.`, f);
      return;
    }
    case 'hit': {
      // A hit on the other family's people is a fight with their crew; on anyone else, it's a job.
      const t = person(s, j.target);
      if (t && t.family !== f) return t.status === 'active' ? fightFor(s, p, j, t) : log(s, `${name}'s target went to ground.`, f);
      return strike(s, p, j);
    }
    case 'warn':
    case 'rough':
      return strike(s, p, j);
    case 'wreck':
    case 'takeover':
      if (b && b.owner && b.owner !== f) return fightFor(s, p, j, b);
      return;
    default:
      return;
  }
}

/**
 * One door on a block job. Quiet crews take no for an answer (until next month);
 * firm or loud ones lean. Then on to the next door, until the block pays.
 */
function knock(s: GameState, p: Person, j: Job): void {
  const f = p.family;
  const b = nextDoor(s, j);
  const block = j.target!;
  if (b) {
    if (chance(s, signupOdds(s, f, j, b))) {
      seasoned(s, j, squadStat(s, j, 'charm') >= squadStat(s, j, 'muscle') ? 'charm' : 'muscle');
      signUp(s, b, p, j.posture, j);
    } else if (j.posture === 'quiet') {
      b.refused = true;
      log(s, `${b.name} turned ${squadNames(s, j) || first(p)} away. They'll try again next month.`, f);
    } else {
      addHeat(s, f, isHome(b) ? 2 : 8, `${isHome(b) ? 'Tenants' : 'Shopkeeper'} leaned on at ${b.name}`, b);
      roughed(s, f, b);
      signUp(s, b, p, 'quiet', j);
    }
  }
  const next = nextDoor(s, j);
  if (next) {
    j.done = false;
    j.progress = 0;
    j.days = doorDays(s, p, j, next);
  } else if (blockFree(s, block).length) {
    j.done = false;
    j.progress = 0;
    j.stalled = 'The rest of the block said no this month';
  } else {
    log(s, `Every door on ${blockName(s, block)} that was anybody's to sign now pays someone.`, f);
    advanceLessons(s);
  }
}

/** Someone got roughed up: the block fears us more and likes us less. */
function roughed(s: GameState, f: FamilyId, b: Building): void {
  addMood(s, f, b, 'fear', 4, `${b.name}: someone got hurt`);
  addMood(s, f, b, 'goodwill', -3, `${b.name}: someone got hurt`);
}

function signUp(s: GameState, b: Building, p: Person, posture: Posture, j?: Job): void {
  const f = p.family;
  b.protectedBy = f;
  b.uncollected = 0;
  p.wins++;
  // Tenants don't make the papers the way a shopkeeper does.
  const heat = isHome(b) ? Math.floor(HEAT[posture] / 4) : HEAT[posture];
  if (heat) addHeat(s, f, heat, `${b.name} "persuaded" (${posture})`, b);
  // Asking nicely builds goodwill; leaning builds fear (and loud costs goodwill). Homes count for half.
  const k = isHome(b) ? 0.5 : 1;
  if (posture === 'quiet') addMood(s, f, b, 'goodwill', Math.ceil(2 * k), `${b.name} signed up politely`);
  else addMood(s, f, b, 'fear', Math.ceil((posture === 'loud' ? 4 : 2) * k), `${b.name} signed up (${posture})`);
  if (posture === 'loud') addMood(s, f, b, 'goodwill', -Math.ceil(2 * k), `${b.name} signed up (loud)`);
  log(s, `${(j && squadNames(s, j)) || first(p)} signed up ${b.name}. It pays $${b.protection} a week.`, f);
  if (isRival(f) && !isHome(b) && onTurf(s, 'player', b, b.id))
    notice(s, 'rival', 'info', `${outfit(s, f)} signed up ${b.name}`, 'It is right next to our turf.', b);
  allocate(s, f);
  advanceLessons(s);
}

// ---------------------------------------------------------------- fights

interface FightCtx {
  [k: string]: string | number;
}

/** Idle hoods on patrol near a building, by whose crew they're in. */
function patrolsNear(s: GameState, b: Building): { p: Person; hoods: Hood[] }[] {
  const f = b.owner ?? b.protectedBy;
  if (!f) return [];
  return active(s, f)
    .filter((p) => p.idle === 'patrol' && dist({ x: p.homeX, y: p.homeY }, b) <= PATROL_REACH)
    .map((p) => ({ p, hoods: idleHoods(s, p) }))
    .filter((w) => w.hoods.length);
}

function guardsAt(s: GameState, b: Building): { p: Person; j: Job }[] {
  const f = b.owner ?? b.protectedBy;
  if (!f) return [];
  return active(s, f).flatMap((p) => p.jobs.filter((j) => j.kind === 'guard' && j.target === b.id && j.hoods).map((j) => ({ p, j })));
}

const onlyHoods = (s: GameState, ids: string[]) => ids.filter((id) => hood(s, id));

/** Who's on the other side of a fight: whoever holds the place, or the target's own family. */
const defenderOf = (s: GameState, af: FamilyId, target: Building | Person | undefined): FamilyId =>
  (target && ('front' in target ? (target.owner ?? target.protectedBy) : target.family)) || foesOf(af)[0];

function fightFor(s: GameState, att: Person, j: Job, target: Building | Person): void {
  const af = att.family;
  const df = defenderOf(s, af, target);
  const isBuilding = 'front' in target;
  let D: number;
  let defenders: Person[] = [];
  let dsquad: string[] = [];
  if (isBuilding) {
    const g = guardsAt(s, target);
    const watch = patrolsNear(s, target);
    defenders = g.map((x) => x.p);
    dsquad = [...g.flatMap((x) => onlyHoods(s, x.j.squad)), ...watch.flatMap((w) => w.hoods.map((h) => h.id))];
    D =
      force(s, df, doormen(target.owner ? 3 : 1), null, 'firm') +
      g.reduce((n, x) => n + force(s, df, workers(s, x.j.squad), x.p, 'firm') * 1.2, 0) +
      watch.reduce((n, w) => n + force(s, df, w.hoods, w.p, 'firm') * PATROL_FORCE, 0);
  } else {
    // A hit: whoever is with the target at the time, about half his crew.
    defenders = [target];
    const crew = ready(s, target);
    dsquad = crew.slice(0, Math.ceil(crew.length / 2)).map((h) => h.id);
    D = force(s, df, [target, ...workers(s, dsquad)], target, 'firm');
  }
  const A = force(s, af, workers(s, j.squad), att, j.posture) * (isBuilding ? 1 : 1.15);
  const ctx: FightCtx = {
    att: att.id,
    job: j.id,
    target: target.id,
    a: A,
    d: D,
    defs: defenders.map((x) => x.id).join(','),
    squad: onlyHoods(s, j.squad).join(','),
    dsquad: dsquad.join(','),
    posture: j.posture,
    kind: j.kind,
    hoods: j.hoods,
    df,
  };
  const playerInvolved =
    af === 'player' || (isBuilding ? target.owner === 'player' || target.protectedBy === 'player' : target.family === 'player');
  if (playerInvolved && (defenders.length || dsquad.length || af === 'player')) fightCard(s, ctx, target);
  else resolveFight(s, ctx, 0);
}

const names = (s: GameState, csv: string | number) =>
  String(csv)
    .split(',')
    .map((id) => hood(s, id))
    .filter((h): h is Hood => !!h)
    .map(hoodFirst);

function fightCard(s: GameState, ctx: FightCtx, where: { x: number; y: number }): void {
  const att = person(s, String(ctx.att))!;
  const attacking = att.family === 'player';
  const defs = String(ctx.defs)
    .split(',')
    .filter(Boolean)
    .map((id) => person(s, id)!);
  const odds = Math.round((Number(ctx.a) / (Number(ctx.a) + Number(ctx.d))) * 100);
  const ours = attacking ? odds : 100 - odds;
  const b = building(s, String(ctx.target));
  const place = b ? b.name : streetOf(where);
  let options: CardOption[];
  if (attacking) {
    options = [
      { id: 'push', label: 'Push in', hint: 'Better odds, more bodies on both sides' },
      { id: 'steady', label: 'Play it as it lies', hint: `About ${ours}% in our favour` },
      { id: 'back', label: 'Pull back', hint: 'Live to fight another day' },
    ];
  } else {
    const helper = helperFor(s, where, defs);
    options = [
      { id: 'stand', label: 'Stand and fight', hint: `About ${ours}% in our favour, a little better dug in` },
      {
        id: 'help',
        label: helper ? `Call ${first(helper)} by telephone` : 'Call for help',
        hint: helper ? `${first(helper)} is by a telephone and close enough to come` : 'Nobody close enough by a telephone',
        disabled: !helper,
      },
      { id: 'give', label: b ? 'Give it up' : 'Scatter', hint: b ? 'Lose it, keep the men' : 'Run for it, lose some pride' },
    ];
    if (helper) ctx.helper = helper.id;
  }
  const ourMen = names(s, attacking ? ctx.squad : ctx.dsquad);
  const theirs = attacking ? (defs.length ? defs.map(label).join(' and ') : 'a couple of hired men on the door') : label(att);
  const list = (xs: string[]) => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`);
  card(s, {
    kind: 'fight',
    title: attacking ? `${first(att)} is about to hit ${place}` : `${label(att)} is coming for ${place}`,
    text: attacking
      ? `${list(ourMen) || first(att)} ${ourMen.length > 1 ? 'are' : 'is'} outside ${place}. ${theirs} inside. Once it starts it can't be stopped.`
      : `Cars pull up outside ${place}: ${theirs}, with ${Number(ctx.hoods) || 'a few'} men. Ours inside: ${list([...defs.map(first), ...ourMen]) || 'just the shopkeeper'}.`,
    options,
    ctx,
    focus: where,
  });
}

function helperFor(s: GameState, where: { x: number; y: number }, exclude: Person[]): Person | undefined {
  return active(s, 'player')
    .filter((p) => !exclude.includes(p) && crewSize(s, p) > 0 && dist(p, where) <= 4)
    .filter((p) => s.buildings.some((b) => b.telephone && b.owner === 'player' && b.x === p.x && b.y === p.y))
    .sort((a, b) => dist(a, where) - dist(b, where))[0];
}

/** What happened to one man. Hays Code: the paper reports it; nobody sees it. */
function casualty(s: GameState, h: Hood, posture: Posture): string {
  const r = rand(s);
  const dead = posture === 'loud' ? 0.4 : posture === 'firm' ? 0.3 : 0.2;
  const fam = s.families[h.family];
  if (r < dead) {
    h.status = 'dead';
    fam.guns = Math.max(0, fam.guns - 1);
    return `${h.name} (found in the river)`;
  }
  if (r < dead + 0.45 || (has(s, h.family, 'lawyer') && chance(s, 0.5))) {
    h.status = 'wounded';
    h.recover = 1;
    return `${h.name} (in hospital, "fell down some stairs")`;
  }
  h.status = 'jailed';
  h.recover = has(s, h.family, 'lawyer') ? 1 : 2;
  fam.guns = Math.max(0, fam.guns - 1);
  return `${h.name} (arrested at the scene)`;
}

/** Gunfire also puts this fraction (one in N) of its noise on the HQ of the family that started it. */
const PAPERS_SHARE = 3;

function resolveFight(s: GameState, ctx: FightCtx, mod: number): void {
  const att = person(s, String(ctx.att))!;
  const af = att.family;
  const job = att.jobs.find((x) => x.id === ctx.job);
  const b = building(s, String(ctx.target));
  const target = b ? null : person(s, String(ctx.target))!;
  // Read before the fight changes hands: the defenders' family.
  const df = (ctx.df as FamilyId) || defenderOf(s, af, b ?? target ?? undefined);
  const defs = String(ctx.defs)
    .split(',')
    .filter(Boolean)
    .map((id) => person(s, id)!)
    .filter((d) => d.status === 'active');
  const posture = String(ctx.posture) as Posture;
  const A = Number(ctx.a);
  const D = Number(ctx.d) * (s.run?.warned.includes(String(ctx.target)) ? WARNED_DEFENCE : 1);
  const win = rand(s) < Math.max(0.05, Math.min(0.95, A / (A + D) + mod));
  const place = b ? b.name : streetOf(att);
  if (af === 'player' || df === 'player') s.stats.fights++;

  // Gunfire heats the block for everyone there, and the papers tie it to the family that started it.
  const spot = b ?? target ?? att;
  breakTruce(s, af, spot);
  const noise = posture === 'loud' ? 18 : posture === 'firm' ? 10 : 5;
  addHeat(s, af, noise + (defs.length ? 4 : 0), `Gunfire at ${place}`, spot);
  addHeat(s, af, Math.ceil(noise / PAPERS_SHARE), `Papers tie the gunfire at ${place} to the family`);
  // Shooting frightens the block and nobody thanks you for it.
  addMood(s, af, spot, 'fear', 5, `Gunfire at ${place}`, 'ward');
  addMood(s, af, spot, 'goodwill', -5, `Gunfire at ${place}`, 'ward');
  if (defs.length) addMood(s, df, spot, 'goodwill', -2, `Gunfire at ${place}`, 'block');

  // Named hoods lost on each side: the losers lose more.
  const side = (csv: string | number) =>
    String(csv)
      .split(',')
      .map((id) => hood(s, id))
      .filter((h): h is Hood => !!h && h.status === 'active');
  const ourSide = side(ctx.squad);
  const theirSide = side(ctx.dsquad);
  const fates: { h: Hood; text: string }[] = [];
  const lose = (pool: Hood[], n: number) => {
    for (const h of shuffleCopy(s, pool).slice(0, n)) fates.push({ h, text: casualty(s, h, posture) });
  };
  if (win) {
    lose(theirSide, int(s, 1, posture === 'loud' ? 3 : 2));
    lose(ourSide, int(s, 0, 1));
  } else {
    lose(ourSide, int(s, 1, posture === 'loud' ? 3 : 2));
    lose(theirSide, int(s, 0, 1));
  }

  // The bosses and lieutenants who were there.
  const hurt: Person[] = [];
  const losers = win ? defs : [att];
  for (const l of losers) {
    const r = rand(s);
    const kill = l.role === 'boss' ? 0 : posture === 'loud' ? 0.15 : 0.08;
    if (target && l === target && win) {
      if (l.role !== 'boss' && r < (posture === 'loud' ? 0.6 : 0.45)) kill_(s, l);
      else wound(s, l);
      hurt.push(l);
    } else if (r < kill) {
      kill_(s, l);
      hurt.push(l);
    } else if (r < kill + 0.22) {
      wound(s, l);
      hurt.push(l);
    }
  }
  if (posture === 'loud' && chance(s, heatAt(s, spot) / 220)) {
    const nab = pick(
      s,
      [att, ...defs].filter((p) => p.status === 'active'),
    );
    if (nab && !(has(s, nab.family, 'lawyer') && chance(s, 0.5))) {
      arrest(s, nab);
      hurt.push(nab);
    }
  }

  if (job) {
    // The winners come away harder and wiser.
    if (win) seasoned(s, job, 'muscle');
    job.done = true;
  }
  if (!win) for (const h of theirSide) if (h.status === 'active') h.xp++;

  if (b) {
    if (win) {
      att.wins++;
      if (ctx.kind === 'wreck') {
        log(s, `${first(att)}'s crew wrecked the ${b.racket} at ${b.name}.`, af);
        if (df === 'player')
          notice(
            s,
            'rival',
            'alarm',
            `${outfit(s, af)} wrecked ${b.name}`,
            `His crew smashed the ${b.racket}. The building is still ours; the back room is empty.`,
            b,
          );
        b.racket = null;
      } else if (ctx.kind === 'takeover') {
        b.owner = af;
        b.protectedBy = null;
        log(s, `${first(att)} took ${b.name} from ${s.families[df].name}.`, af);
        if (df === 'player')
          notice(s, 'rival', 'alarm', `${outfit(s, af)} took ${b.name}`, 'He took the building by force. It is his now.', b);
      } else {
        b.protectedBy = af;
        b.uncollected = 0;
        log(s, `${first(att)} muscled in on ${b.name}. It pays us now.`, af);
        if (df === 'player')
          notice(s, 'rival', 'alarm', `${outfit(s, af)} took ${b.name}`, `His men muscled in. It pays ${outfit(s, af)} now.`, b);
      }
    } else log(s, `${first(att)} was driven off from ${b.name}.`, af);
  } else if (target) {
    log(s, win ? `${first(att)}'s hit on ${first(target)} went through.` : `${first(target)} saw ${first(att)} coming.`, af);
    if (win) att.wins++;
  }

  const told = [
    ...hurt.map(
      (l) =>
        `${l.name} (${l.status === 'dead' ? 'found in the river' : l.status === 'jailed' ? 'arrested at the scene' : 'in hospital, "fell down some stairs"'})`,
    ),
    ...fates.map((x) => x.text),
  ].join('; ');
  story(
    s,
    pick(s, ['SHOTS RING OUT ON ', 'NIGHT OF TERROR ON ', 'GANGLAND FLARE-UP ON ']) + streetOf(b ?? att).toUpperCase(),
    `Residents of ${streetOf(b ?? att)} report "a sound like a dozen typewriters" near ${place} at around 2 a.m. ` +
      (told ? `Police later confirmed: ${told}. ` : 'No bodies were found, which police called "a pleasant change." ') +
      `${figureName(s, 'captain')} assured the public that crime does not pay.`,
    7,
  );
  for (const x of fates) log(s, `${x.text.replace(/ \(/, ': ').replace(/\)$/, '')}.`, x.h.family);

  for (const f of FAMILIES) allocate(s, f);

  const ours = hurt.filter((l) => l.family === 'player');
  const ourHoods = fates.filter((x) => x.h.family === 'player');
  const lost = b && win && df === 'player';
  if (ours.length || lost || ourHoods.some((x) => x.h.status !== 'wounded')) {
    const what = [
      lost ? `we lost ${b!.name}` : '',
      ...ours.map((l) => `${label(l)} is ${l.status === 'dead' ? 'dead' : l.status === 'jailed' ? 'in a cell' : 'in hospital'}`),
      ...ourHoods.map(
        (x) => `${hoodLabel(x.h)} is ${x.h.status === 'dead' ? 'dead' : x.h.status === 'jailed' ? 'in a cell' : 'in hospital'}`,
      ),
    ]
      .filter(Boolean)
      .join('; ');
    badNight(s, `${what[0].toUpperCase()}${what.slice(1)}.`, b ?? att);
  }
  if (hurt.some((l) => l.family === 'player' && l.status === 'dead') || ourHoods.some((x) => x.h.status === 'dead'))
    s.families.player.grudge = true;
  // Every rival that bled or lost the place turns on us.
  for (const r of RIVALS) {
    const theyBled = hurt.some((l) => l.family === r) || fates.some((x) => x.h.family === r);
    if (!theyBled && !(b && win && df === r)) continue;
    if (hurt.some((l) => l.family === r && l.status === 'dead') || fates.some((x) => x.h.family === r && x.h.status === 'dead'))
      s.families[r].grudge = true;
    s.families[r].notice = true;
    s.families[r].provoked = Math.max(s.families[r].provoked, PROVOKED_MONTHS);
    rivalRespond(s, r, b ?? undefined);
  }
}

// ---------------------------------------------------------------- leaning on someone else's door

/** How many months a family stays angry enough for takeovers after real violence against it. */
export const PROVOKED_MONTHS = 3;
/** Anger caps here, so it fades within a few quiet months. */
export const PROVOKED_MAX = 4;
/** How much harder a door is to lean on when its family collects from it, and holds the doors around it. */
const HELD_BONUS = 0.05;
/** Heat from leaning on a door that pays someone else, by posture. Nobody gets shot. */
const LEAN_HEAT: Record<Posture, number> = { quiet: 1, firm: 3, loud: 6 };

/** Fists, not guns: what a team brings to a scuffle. */
const brawn = (team: Worker[]) => team.reduce((n, w) => n + 1 + w.muscle / 10, 0);

/** Put a couple of the losing side in hospital for a few days. Nobody dies over a door. */
function bruise(s: GameState, team: Hood[], n: number): string[] {
  return shuffleCopy(s, team)
    .slice(0, n)
    .map((h) => {
      h.status = 'wounded';
      h.recover = 1;
      return hoodFirst(h);
    });
}

/**
 * Muscling in on a door that already pays the other family. It's pressure,
 * not a shooting war: the crew leans on the owner, who weighs them against the
 * family he pays now (is it their turf, have they been collecting?). If that
 * family's guards or patrolling hoods are about, it comes to fists first.
 */
function lean(s: GameState, p: Person, j: Job, b: Building): void {
  const f = p.family;
  const df = b.protectedBy!;
  const who = squadNames(s, j) || first(p);
  const ours = workers(s, j.squad);
  const theirHoods = [
    ...guardsAt(s, b).flatMap((g) => g.j.squad.map((id) => hood(s, id)).filter((h): h is Hood => !!h)),
    ...patrolsNear(s, b).flatMap((w) => w.hoods),
  ];
  addHeat(s, f, LEAN_HEAT[j.posture], `Leaning on ${b.name} (${j.posture})`, b);
  addMood(s, f, b, 'fear', 2, `Leaning on ${b.name}`);
  breakTruce(s, f, b);
  let edge = 0;
  if (theirHoods.length) {
    const won = chance(s, brawn(ours) / (brawn(ours) + brawn(theirHoods) * 1.1));
    const ourHoods = j.squad.map((id) => hood(s, id)).filter((h): h is Hood => !!h);
    const hurt = won ? bruise(s, theirHoods, int(s, 0, 1)) : bruise(s, ourHoods, int(s, 1, 2));
    const sore = hurt.length ? ` ${hurt.join(' and ')} ${hurt.length > 1 ? 'are' : 'is'} nursing bruises.` : '';
    if (f === 'player' || df === 'player') s.stats.fights++;
    log(
      s,
      won
        ? `${who} saw off ${s.families[df].name}'s men outside ${b.name}.${sore}`
        : `${who} got the worst of a scuffle outside ${b.name}.${sore}`,
      null,
    );
    story(
      s,
      `FISTICUFFS ON ${streetOf(b).toUpperCase()}`,
      `Two groups of "business associates" disagreed outside ${b.name}. Nobody pressed charges. Nobody ever does.`,
      3,
    );
    allocate(s, df);
    allocate(s, f);
    if (!won) return;
    edge = 0.1;
  }
  const held =
    (b.uncollected === 0 ? HELD_BONUS : -HELD_BONUS) +
    (s.buildings.some((x) => x.id !== b.id && holder(x) === df && dist(x, b) <= TURF_REACH) ? HELD_BONUS : 0);
  // The holder's grip on the block defends the door: a block held for months is hard (not impossible) to crack.
  const warned = s.run?.warned.includes(b.id) ? WARNED : 0;
  const odds = Math.max(0.1, Math.min(0.85, signupOdds(s, f, j, b) - 0.15 - held - warned - grip(s, df, b) * GRIP_HOLD + edge));
  if (chance(s, odds)) {
    b.protectedBy = f;
    b.uncollected = 0;
    p.wins++;
    seasoned(s, j, squadStat(s, j, 'charm') >= squadStat(s, j, 'muscle') ? 'charm' : 'muscle');
    log(s, `${b.name} now pays ${s.families[f].name}, not ${s.families[df].name}. ${who} made the case.`, null);
    if (df === 'player') {
      notice(
        s,
        'rival',
        'alarm',
        `${outfit(s, f)} took ${b.name}`,
        `${who} leaned on the owner and he switched. It pays ${outfit(s, f)} now.`,
        b,
      );
      remember(s, `trouble:${p.id}`);
    }
    // Taking his paying customers adds up: one is a grumble, a few close together and he reaches for worse.
    if (f === 'player') s.families[df].provoked = Math.min(PROVOKED_MAX, s.families[df].provoked + 1);
    allocate(s, f);
    allocate(s, df);
    advanceLessons(s);
  } else {
    log(s, `The owner of ${b.name} is more afraid of ${s.families[df].name} than of ${who}. For now.`, null);
    if (df === 'player') {
      notice(s, 'rival', 'warn', `${outfit(s, f)} leaned on ${b.name}`, 'The owner stuck with us this time.', b);
      remember(s, `trouble:${p.id}`);
    }
  }
  if (f === 'player') s.families[df].notice = true;
}

function shuffleCopy<T>(s: GameState, xs: T[]): T[] {
  const a = [...xs];
  for (let i = a.length - 1; i > 0; i--) {
    const k = Math.floor(rand(s) * (i + 1));
    [a[i], a[k]] = [a[k], a[i]];
  }
  return a;
}

function kill_(s: GameState, p: Person): void {
  p.status = 'dead';
  const fam = s.families[p.family];
  for (const b of branchesOf(s, p)) assignBranch(s, p.family, b, fam.bossId);
  for (const m of members(s, p.family)) if (m.role === 'lt') m.loyalty = Math.max(0, m.loyalty - 3);
  // The crew drifts back to the boss.
  for (const h of crewOf(s, p)) h.under = fam.bossId;
}

function wound(s: GameState, p: Person): void {
  p.status = 'wounded';
  p.recover = 1;
  allocate(s, p.family);
}

// ---------------------------------------------------------------- the cards' helpers

/** A tip-off with real answers: send the nearest crew to guard it, warn the owner, or let him come. */
function tipoff(s: GameState, r: Person, j: Job): void {
  const b = building(s, j.target);
  const target = b ? null : person(s, j.target);
  const at = targetPos(s, j);
  const left = s.run!.changesLeft;
  const helper = active(s, 'player')
    .filter((p) => crewSize(s, p) >= 1 && reach(s, p.id).kind !== 'unavailable')
    .sort((a, c) => dist(a, at) - dist(c, at))[0];
  const how = helper ? reach(s, helper.id) : null;
  card(s, {
    kind: 'tipoff',
    title: `${outfit(s, r.family)} is coming for ${b ? b.name : target ? first(target) : 'us'}`,
    text: `${pick(s, ['A bartender on', 'A shoeshine boy on', 'The newsstand man on'])} ${streetOf(r)} says ${label(r)} is ${lowerFirst(jobTitle(s, j))}, maybe in three days. [Likely]`,
    options: [
      {
        id: 'guard',
        label: helper ? `Send ${first(helper)} to guard it` : 'Send someone to guard it',
        hint: !b
          ? 'Only a place can be guarded'
          : !helper || !how
            ? 'Nobody free to send'
            : how.kind === 'now'
              ? 'You go yourself, at once'
              : how.kind === 'phone'
                ? 'By telephone: they set off now'
                : `A runner reaches them in ${how.days} days: they may be too late`,
        disabled: !b || !helper,
      },
      {
        id: 'warn',
        label: b ? 'Warn the owner' : `Warn ${target ? first(target) : 'him'}`,
        hint: b ? 'He holds out better when they lean on him' : 'Harder to catch off guard',
      },
      {
        id: 'replan',
        label: 'Change of Plans',
        hint: left > 0 ? `Re-rank or add jobs now (${left} left; costs a meeting next month)` : 'No more changes this month',
        disabled: left <= 0,
      },
      { id: 'carry', label: 'Let him come', hint: 'The plan stands' },
    ],
    ctx: { b: b?.id ?? '', p: helper?.id ?? '', t: target?.id ?? '' },
    focus: at,
  });
}

/** One of ours picked up in a raid: the lawyer, the desk sergeant, or leave him. */
function arrested(s: GameState, p: Person, b: Building): void {
  const lawyer = has(s, 'player', 'lawyer');
  const debtor = s.hoods.find((h) => h.family === 'player' && h.owes && h.status === 'active');
  card(s, {
    kind: 'arrest',
    title: `${first(p)} has been arrested`,
    text: `${label(p)} was picked up in the raid on ${b.name}. Their jobs stop until they're out.${
      debtor ? ` ${hoodFirst(debtor)}, who you bailed out once, says he'll swear it was all his.` : ''
    }`,
    options: [
      ...(debtor
        ? [
            {
              id: 'fall',
              label: `Let ${hoodFirst(debtor)} take the fall`,
              hint: `${first(p)} walks; ${hoodFirst(debtor)} does two months. The debt is paid`,
            },
          ]
        : []),
      ...(lawyer ? [{ id: 'lawyer', label: `Send ${SPECIALISTS.lawyer.name}`, hint: 'Out by morning, no questions' }] : []),
      {
        id: 'sergeant',
        label: `Pay the desk sergeant ($${SERGEANT_COST})`,
        hint: 'Out by morning; HQ heat up a little',
        disabled: s.families.player.cash < SERGEANT_COST,
      },
      { id: 'replan', label: 'Change of Plans', hint: 'Work round him', disabled: s.run!.changesLeft <= 0 },
      { id: 'carry', label: 'Leave him to it', hint: 'Back next month' },
    ],
    ctx: { p: p.id, h: debtor?.id ?? '' },
    focus: b,
  });
}

/** After a fight that cost us: look after the families, hit back, or carry on. */
function badNight(s: GameState, text: string, at: { x: number; y: number }): void {
  const left = s.run!.changesLeft;
  card(s, {
    kind: 'badnight',
    title: 'Bad night',
    text,
    options: [
      {
        id: 'families',
        label: `Look after the families ($${FAMILIES_COST})`,
        hint: 'Loyalty up across the crew, and the block notices',
        disabled: s.families.player.cash < FAMILIES_COST,
      },
      {
        id: 'replan',
        label: 'Hit back: Change of Plans',
        hint: left > 0 ? `Re-rank or add jobs now (${left} left; costs a meeting next month)` : 'No more changes this month',
        disabled: left <= 0,
      },
      { id: 'carry', label: 'Carry on', hint: 'The plan stands' },
    ],
    ctx: { x: at.x, y: at.y },
    focus: at,
  });
}

// ---------------------------------------------------------------- warning, roughing up and hitting people

/** Heat where it happens for a warning, a beating and a killing, by who it's done to. */
const STRIKE_HEAT: Record<Who, [number, number, number]> = {
  rival: [3, 8, 18],
  rivalHood: [2, 6, 14],
  ownLt: [0, 3, 10],
  ownHood: [0, 2, 8],
  figure: [4, 15, 35],
  owner: [3, 8, 15],
};
/** Odds a beating or a killing comes off, against someone without a crew round them. */
const ROUGH_ODDS = 0.85;
const HIT_ODDS = 0.8;
/** How much each level shakes the loyalty of our other lieutenants when we turn on one of our own. */
const CLOSE_TO_HOME = [0, 2, 5, 10];

/** Warn, rough up or hit someone. Who they are sets the price, and everyone round them reacts. */
function strike(s: GameState, p: Person, j: Job): void {
  const f = p.family;
  const level = j.kind === 'warn' ? 1 : j.kind === 'rough' ? 2 : 3;
  const id = j.target!;
  const who = whoIs(s, f, id);
  const name = targetName(s, id);
  const by = squadNames(s, j) || first(p);
  const at = targetPos(s, j);
  if (!who) return log(s, `${by} couldn't find ${name}.`, f);
  const ours = j.squad.map((x) => hood(s, x)).filter((h): h is Hood => !!h);
  // Beatings and killings can go wrong: the target's crew fights back, or they slip away.
  if (level >= 2) {
    const t = who === 'rival' ? person(s, id)! : null;
    const ok = t
      ? chance(s, brawn(workers(s, j.squad)) / (brawn(workers(s, j.squad)) + brawn([t, ...ready(s, t)]) * 0.8))
      : chance(s, level === 3 ? HIT_ODDS : ROUGH_ODDS);
    if (!ok) {
      const hurt = bruise(s, ours, 1);
      addHeat(s, f, Math.ceil(STRIKE_HEAT[who][level - 1] / 2), `A botched job on ${name}`, at);
      s.memory[`hurt:${id}`] = Math.max(recall(s, `hurt:${id}`), 1);
      log(s, `${by} went after ${name} and came away with nothing${hurt.length ? `; ${hurt.join(' and ')} got hurt` : ''}.`, f);
      return;
    }
  }
  const verb = ['', 'Warned', 'Roughed up', 'Hit'][level];
  addHeat(s, f, STRIKE_HEAT[who][level - 1], `${verb} ${name}`, at);
  s.memory[`hurt:${id}`] = Math.max(recall(s, `hurt:${id}`), Math.min(level, 2));
  seasoned(s, j);
  switch (who) {
    case 'rival': {
      const t = person(s, id)!;
      const them = s.families[t.family];
      them.notice = true;
      them.provoked = Math.min(PROVOKED_MAX, them.provoked + level);
      if (level === 2) wound(s, t);
      if (level === 3) {
        kill_(s, t);
        them.grudge = true;
      }
      addMood(s, f, at, 'fear', 2 * level, `${verb} ${name}`, level === 3 ? 'ward' : 'block');
      log(s, `${by} ${['', 'had a word with', 'beat', 'killed'][level]} ${name}.`, f);
      break;
    }
    case 'rivalHood': {
      const h = hood(s, id)!;
      const them = s.families[h.family];
      them.notice = true;
      them.provoked = Math.min(PROVOKED_MAX, them.provoked + level - 1);
      if (level === 1) h.loyalty = Math.max(0, h.loyalty - 10);
      if (level === 2) {
        h.status = 'wounded';
        h.recover = 1;
      }
      if (level === 3) {
        h.status = 'dead';
        them.grudge = true;
      }
      log(s, `${by} ${['', 'warned off', 'beat', 'killed'][level]} ${name}.`, f);
      break;
    }
    case 'ownLt': {
      const t = person(s, id)!;
      if (level === 1) {
        t.loyalty = Math.max(0, t.loyalty - 10);
        // A plotter warned may lose his nerve. Or it may be the last straw.
        if (t.plotting && chance(s, 0.6)) t.plotting = false;
      }
      if (level === 2) {
        wound(s, t);
        t.loyalty = Math.max(0, t.loyalty - 25);
        t.plotting = false;
      }
      if (level === 3) {
        kill_(s, t);
        addHeat(s, f, 6, `Papers ask what happened to ${name}`);
      }
      for (const m of lieutenants(s, f)) if (m !== t) m.loyalty = Math.max(0, m.loyalty - CLOSE_TO_HOME[level]);
      log(s, `${by} ${['', 'had a word with', 'beat', 'killed'][level]} ${name}. The others noticed.`, f);
      break;
    }
    case 'ownHood': {
      const h = hood(s, id)!;
      const mates = s.hoods.filter((x) => x !== h && x.under === h.under && x.status !== 'dead');
      if (level === 1) {
        h.loyalty = Math.max(0, h.loyalty - 10);
        if (h.traits.includes('looselips') && chance(s, 0.5)) h.traits = h.traits.filter((x) => x !== 'looselips');
      }
      if (level === 2) {
        h.status = 'wounded';
        h.recover = 1;
        h.loyalty = Math.max(0, h.loyalty - 20);
      }
      if (level === 3) h.status = 'dead';
      for (const m of mates) m.loyalty = Math.max(0, m.loyalty - [0, 0, 3, 8][level]);
      for (const m of lieutenants(s, f)) m.loyalty = Math.max(0, m.loyalty - [0, 0, 0, 3][level]);
      log(s, `${by} ${['', 'had a word with', 'beat', 'killed'][level]} ${name}. The crew noticed.`, f);
      break;
    }
    case 'figure': {
      const x = figure(s, id.slice(4) as FigureRole)!;
      strikeFigure(s, f, x, level);
      break;
    }
    case 'owner': {
      const b = building(s, id.slice(4))!;
      if (level === 1) {
        addMood(s, f, b, 'fear', 5, `${name} warned`);
        addMood(s, f, b, 'goodwill', -2, `${name} warned`);
        if (chance(s, 0.5)) delete s.memory[`grudge:${b.id}`];
      }
      if (level === 2) {
        roughed(s, f, b);
        addMood(s, f, b, 'fear', 4, `${name} beaten`);
        if (holder(b) === f) s.memory[`grudge:${b.id}`] = s.month;
      }
      if (level === 3) {
        addMood(s, f, b, 'fear', 15, `${name} killed`, 'block');
        addMood(s, f, b, 'goodwill', -15, `${name} killed`, 'block');
        delete s.memory[`grudge:${b.id}`];
        if (b.protectedBy && b.protectedBy !== f) b.protectedBy = null;
        story(
          s,
          `SHOPKEEPER FOUND IN RIVER`,
          `The owner of ${b.name} on ${streetOf(b)} was pulled from the river on Thursday. Police have no suspects. The street has several, and is keeping quiet about all of them.`,
          7,
        );
      }
      log(s, `${by} ${['', 'had a word with', 'beat', 'killed'][level]} ${name}.`, f);
      break;
    }
  }
  for (const f of FAMILIES) allocate(s, f);
}

/** Heat on every block a family does business on: the police closing ranks. */
function closeRanks(s: GameState, f: FamilyId, n: number, why: string): void {
  for (const id of allBlocks(s)) if (blockBuildings(s, id).some((b) => holder(b) === f)) addBlockHeat(s, id, n, why, f);
}

/** Touching the police or the press: they remember, and the whole force (or the whole paper) reacts. */
function strikeFigure(s: GameState, f: FamilyId, x: Figure, level: number): void {
  const role = x.role;
  const by = f === 'player' ? 'our people' : `${outfit(s, f)}'s people`;
  if (level === 1) {
    if (role === 'patrolman' || role === 'beatcop') {
      s.memory[`${role}.quiet`] = s.month + 2;
      remember(s, `${role}.scared`);
      addHeat(s, f, 4, `${x.name} warned off`);
    } else if (role === 'captain') {
      s.memory['captain.hostile'] = s.month + 2;
      addHeat(s, f, 10, `${x.name} insulted`);
    } else if (chance(s, 0.5)) addHeat(s, f, -3, `${x.name} dropped the story`);
    else {
      remember(s, 'reporter.burned');
      addHeat(s, f, 8, `${x.name} warned, and wrote about it`);
      story(s, 'LEDGER REPORTER THREATENED', `"I was told to mind my own business," writes our correspondent. "This is my business."`, 6);
    }
    log(s, `${by} had a word with ${x.name}.`, f);
    return;
  }
  if (level === 2) {
    x.status = 'wounded';
    x.recover = 2;
    if (role === 'patrolman') {
      remember(s, 'patrolman.beaten');
      addHeat(s, f, 10, `${x.name} beaten: the force takes it personally`);
      closeRanks(s, f, 5, 'Police closing ranks');
    } else if (role === 'beatcop') {
      addHeat(s, f, 6, `${x.name} beaten`);
      closeRanks(s, f, 3, 'Police closing ranks');
    } else if (role === 'captain') {
      s.memory['captain.hostile'] = s.month + 4;
      addHeat(s, f, 25, `${x.name} beaten`);
      closeRanks(s, f, 8, 'A crackdown');
    } else {
      remember(s, 'reporter.burned');
      addHeat(s, f, 12, `${x.name} beaten`);
      story(
        s,
        'LEDGER REPORTER TAKES A FALL',
        `Our correspondent was found at the foot of a flight of stairs on Tuesday evening. ${x.name} is resting, and writing.`,
        8,
      );
    }
    log(s, `${by} beat ${x.name}. They'll be laid up a while, and the department knows who to thank.`, f);
    return;
  }
  x.status = 'dead';
  const [hq, blocks] = role === 'captain' ? [50, 20] : role === 'patrolman' ? [30, 15] : role === 'beatcop' ? [20, 10] : [40, 10];
  addHeat(s, f, hq, `${x.name} killed`);
  closeRanks(s, f, blocks, 'A crackdown');
  story(
    s,
    role === 'reporter' ? 'LEDGER REPORTER FOUND DEAD' : `${x.name.toUpperCase()} FOUND IN RIVER`,
    role === 'reporter'
      ? `${x.name} of this newspaper was found in an alley off the waterfront. The Ledger will not be silenced, and will name names.`
      : `${x.name} did not report for duty on Monday and was found on Wednesday. The Commissioner promises "every resource." For once, he may mean it.`,
    10,
  );
  log(s, `${by} killed ${x.name}. The city will not let this go.`, f);
}

/** A dead official or reporter is replaced next month, by someone who knows why the job came open. */
function replaceFigure(s: GameState, x: Figure): void {
  const taken = new Set(s.figures.map((y) => surname(y)));
  if (x.role === 'reporter')
    x.name = pick(
      s,
      REPORTERS.filter((n) => n !== x.name),
    );
  else {
    const title = x.role === 'patrolman' ? 'Patrolman' : x.role === 'beatcop' ? 'Officer' : 'Captain';
    x.name = `${title} ${pick(
      s,
      OFFICIAL_NAMES.filter((n) => !taken.has(n)),
    )}`;
  }
  x.status = 'active';
  x.recover = 0;
  for (const k of Object.keys(s.memory)) if (k.startsWith(`${x.role}.`)) delete s.memory[k];
  s.memory[`${x.role}.wary`] = 1;
  s.run?.news.push({
    headline: `NEW FACE AT THE ${x.role === 'reporter' ? 'LEDGER' : 'PRECINCT'}`,
    body: `${x.name} takes up the post, and says they know exactly why it came open.`,
    weight: 4,
  });
}

/** Where the officials and the press can be found. */
function figurePos(s: GameState, role: FigureRole): { x: number; y: number } {
  const at = (kind: PlaceKind) => placeOf(s, kind) ?? { x: Math.floor(s.width / 2), y: Math.floor(s.height / 2) };
  if (role === 'captain') return at('precinct');
  if (role === 'reporter') return at('newspaper');
  const ours = allBlocks(s).filter((id) => blockBuildings(s, id).some((b) => holder(b) === 'player'));
  const beat = members(s, 'player')
    .flatMap((m) => m.jobs)
    .find((x) => x.kind === 'beat' && x.target)?.target;
  const id = role === 'beatcop' && beat ? beat : ours.sort((a, b) => (s.blockHeat[b] ?? 0) - (s.blockHeat[a] ?? 0))[0];
  return id ? blockCentre(s, id) : { x: Math.floor(s.width / 2), y: Math.floor(s.height / 2) };
}
const surname = (x: Figure) => x.name.split(' ').at(-1)!;
const figureName = (s: GameState, role: FigureRole) => figure(s, role)?.name ?? 'the police';

/** What the patrolman and the reporter cost: more every time they've been paid. */
const copPrice = (s: GameState) => 200 + 50 * recall(s, 'patrolman.paid');
const reporterPrice = (s: GameState) => DRINK_COST + 75 * recall(s, 'reporter.paid');
/** Places whose owners we roughed up a while ago and who still pay us: where a grudge can surface. */
function grudges(s: GameState): Building[] {
  return Object.entries(s.memory)
    .filter(([k, m]) => k.startsWith('grudge:') && s.month - m >= GRUDGE_AFTER)
    .map(([k]) => building(s, k.slice('grudge:'.length)))
    .filter((b): b is Building => !!b && holder(b) === 'player');
}

/** Shops near us in money trouble: the ones a buy-out offer can come from. */
function squeezed(s: GameState): Building[] {
  return s.buildings.filter(
    (b) => !isHome(b) && !b.owner && !isRival(b.protectedBy) && (b.protectedBy === 'player' || onTurf(s, 'player', b, b.id)),
  );
}
/** Calloway's people who might sell him out: the disloyal and the loose-lipped. */
function talkers(s: GameState): Person[] {
  return active(s, 'rival').filter((r) => r.role === 'lt' && (r.loyalty < 50 || r.traits.includes('looselips')));
}
/** A block that fears us and doesn't like us: where shopkeepers start organising. */
function resentful(s: GameState, id: string): boolean {
  const m = moodOf(s, 'player', id);
  return m.fear >= RESENT_FEAR && m.goodwill < RESENT_GOODWILL;
}
/** The block where we and Calloway both hold the most: what a sit-down would be about. */
function contestedBlock(s: GameState): string | null {
  const n = (id: string, f: FamilyId) => blockBuildings(s, id).filter((b) => holder(b) === f).length;
  return (
    allBlocks(s)
      .filter((id) => n(id, 'player') >= 2 && n(id, 'rival') >= 2)
      .sort((a, b) => n(b, 'player') + n(b, 'rival') - (n(a, 'player') + n(a, 'rival')))[0] ?? null
  );
}
/** Leaning on or attacking the other side on a truce block breaks the truce: that's war. */
function breakTruce(s: GameState, f: FamilyId, at: { x: number; y: number }): void {
  if (!s.truce || blockId(at) !== s.truce.block || f === 'hollis') return;
  const block = s.truce.block;
  s.truce = null;
  if (f === 'player') {
    s.families.rival.provoked = PROVOKED_MAX;
    notice(s, 'rival', 'alarm', `We broke the truce on ${blockName(s, block)}`, 'Calloway will take it as war.', blockCentre(s, block));
  } else notice(s, 'rival', 'alarm', `Calloway broke the truce on ${blockName(s, block)}`, 'The deal is off.', blockCentre(s, block));
  log(s, `The truce on ${blockName(s, block)} is broken.`, null);
}

// ---------------------------------------------------------------- Change of Plans

function emergency(s: GameState, title: string, text: string, where: { x: number; y: number }): void {
  const left = s.run!.changesLeft;
  card(s, {
    kind: 'emergency',
    title,
    text,
    options: [
      {
        id: 'replan',
        label: 'Change of Plans',
        hint: left > 0 ? `Re-rank or add jobs now (${left} left; costs a meeting next month)` : 'No more changes this month',
        disabled: left <= 0,
      },
      { id: 'carry', label: 'Carry on', hint: 'The plan stands' },
    ],
    ctx: {},
    focus: where,
  });
}

export interface Reach {
  kind: 'now' | 'phone' | 'runner' | 'unavailable';
  days: number;
  text: string;
}

export function reach(s: GameState, id: string): Reach {
  const p = person(s, id);
  if (!p || p.status !== 'active') return { kind: 'unavailable', days: 0, text: p?.status === 'jailed' ? 'In a cell' : 'Laid up' };
  if (p.role === 'boss') return { kind: 'now', days: 0, text: 'Your own jobs: changes happen at once' };
  const phone = s.buildings.find((b) => b.telephone && b.owner === p.family && b.x === p.x && b.y === p.y);
  if (phone) return { kind: 'phone', days: 0, text: `At ${phone.name}, which has a telephone: orders arrive now` };
  const boss = bossOf(s, p.family);
  const days = RUNNER_DAYS + Math.ceil(travelDays(s, p.family, p, boss));
  return { kind: 'runner', days, text: `Out on the street: a runner reaches them in ${days} days` };
}

/** Replace a person's job list mid-month, keeping progress on jobs that stay. */
function applyJobs(s: GameState, p: Person, jobs: Job[], how: 'now' | 'phone' | 'runner'): void {
  if (p.traits.includes('hothead') && jobs.length < p.jobs.length && chance(s, 0.3)) {
    log(s, `${first(p)} got the message${how === 'runner' ? ' from the runner' : ''} and ignored it.`, p.family);
    return;
  }
  const old = new Map(p.jobs.map((j) => [j.id, j]));
  p.jobs = jobs.map((j) => {
    const prev = old.get(j.id);
    if (prev) return Object.assign(prev, { posture: j.posture });
    const fresh = { ...j };
    prepare(s, p, fresh);
    fresh.x = p.x;
    fresh.y = p.y;
    return fresh;
  });
  allocate(s, p.family);
  if (p.role !== 'boss')
    log(s, `${first(p)} has new orders (${how === 'phone' ? 'by telephone' : how === 'runner' ? 'by runner' : 'in person'}).`, p.family);
}

/** A blank job the UI can add to a draft list during a Change of Plans. */
export function draftJob(s: GameState, kind: JobKind, target: string | null, posture: Posture = 'firm'): Job {
  return blankJob(newId(s), kind, target, posture);
}

export function changePlans(s: GameState, drafts: Record<string, Job[]>): void {
  const run = s.run;
  if (!run || run.changesLeft <= 0) return;
  run.changesLeft--;
  s.stats.changes++;
  s.families.player.actionDebt++;
  for (const [id, jobs] of Object.entries(drafts)) {
    const p = person(s, id);
    if (!p || p.family !== 'player') continue;
    const r = reach(s, id);
    if (r.kind === 'now' || r.kind === 'phone') applyJobs(s, p, jobs, r.kind);
    else if (r.kind === 'runner') {
      p.pending = { jobs, arriveDay: run.day + r.days };
      log(s, `A runner is on the way to ${first(p)} (day ${run.day + r.days}).`, 'player');
    }
  }
  advanceLessons(s);
}

/** A rival's own Change of Plans: send someone to retake or retaliate. (The rivals share two a month.) */
function rivalRespond(s: GameState, f: FamilyId, b?: Building): void {
  const run = s.run;
  if (!run || run.rivalChangesLeft <= 0 || !s.families[f].notice) return;
  const cands = active(s, f)
    .filter((p) => crewSize(s, p) >= 2)
    .map((p) => ({ p, r: reach(s, p.id) }))
    .filter((c) => c.r.kind !== 'unavailable')
    .sort((a, b2) => a.r.days - b2.r.days || crewSize(s, b2.p) - crewSize(s, a.p));
  const c = cands[0];
  if (!c) return;
  const tgt =
    b && (b.owner === 'player' || b.protectedBy === 'player')
      ? b
      : s.buildings.filter((x) => x.protectedBy === 'player' && !x.owner).sort((x, y) => dist(x, c.p) - dist(y, c.p))[0];
  if (!tgt) return;
  run.rivalChangesLeft--;
  const kind: JobKind = tgt.owner === 'player' ? 'takeover' : 'signup';
  const job = blankJob(newId(s), kind, tgt.id, 'loud');
  const jobs = [job, ...c.p.jobs];
  if (c.r.kind === 'runner') c.p.pending = { jobs, arriveDay: run.day + c.r.days };
  else applyJobs(s, c.p, jobs, c.r.kind as 'now' | 'phone');
}

// ---------------------------------------------------------------- weeks

/** The paper for the week just gone: its biggest stories, or a quiet week. */
function edition(s: GameState): void {
  s.news = [...s.run!.news].sort((a, b) => b.weight - a.weight).slice(0, 6);
  if (!s.news.length)
    s.news = [
      {
        headline: 'QUIET WEEK IN THE WARD',
        body: 'Police report "nothing of note." Several shopkeepers report the same, a little too quickly.',
        weight: 1,
      },
    ];
}

/** The wounded whose crew lives near the hospital may be back on their feet at a week's end, not the month's. */
function mend(s: GameState): void {
  const near = (at: { x: number; y: number }) => nearPlace(s, 'hospital', at, HOSPITAL_REACH);
  for (const p of s.people)
    if (p.status === 'wounded' && near({ x: p.homeX, y: p.homeY }) && chance(s, HOSPITAL_MEND)) {
      p.status = 'active';
      p.recover = 0;
      log(s, `${first(p)} is out of Mercy early.`, p.family);
    }
  for (const h of s.hoods) {
    const boss = person(s, h.under);
    if (h.status === 'wounded' && boss && near({ x: boss.homeX, y: boss.homeY }) && chance(s, HOSPITAL_MEND)) {
      h.status = 'active';
      h.recover = 0;
    }
  }
}

/** A week's end inside the month: the paper and the desk, then orders. The books wait for the month's end. */
function endWeek(s: GameState): void {
  const run = s.run!;
  run.weeksDone = run.day / WEEK;
  run.paused = true;
  for (const f of FAMILIES) settleWeek(s, f);
  mend(s);
  for (const p of s.people) p.jobs = p.jobs.filter((j) => !j.done);
  for (const f of RIVALS) planFamily(s, f);
  wire(s);
  s.notices = desk(s, run.notices);
  edition(s);
  run.notices = [];
  run.news = [];
  for (const f of FAMILIES) allocate(s, f);
  advanceLessons(s);
}

/** Back to the street after a week's orders. Jobs already under way keep their progress; new ones set out from where their runner is. */
export function startWeek(s: GameState): void {
  const run = s.run;
  if (!run || !run.paused || s.over) return;
  run.paused = false;
  for (const p of s.people)
    for (const j of p.jobs) {
      if (!JOBS[j.kind].ongoing && (j.days || j.progress || j.checked)) continue;
      prepare(s, p, j);
      if (!JOBS[j.kind].ongoing) {
        j.x = p.x;
        j.y = p.y;
      }
    }
  for (const f of FAMILIES) allocate(s, f);
}

// ---------------------------------------------------------------- answering cards

export function answer(s: GameState, cardId: number, optionId: string): Card | null {
  const run = s.run;
  if (!run) return null;
  const i = run.queue.findIndex((c) => c.id === cardId);
  if (i < 0) return null;
  const c = run.queue[i];
  const opt = c.options.find((o) => o.id === optionId);
  if (!opt || opt.disabled) return null;
  run.queue.splice(i, 1);
  const p = person(s, String(c.ctx.p ?? ''));
  const b = building(s, String(c.ctx.b ?? ''));

  switch (c.kind) {
    case 'hothead': {
      const j = p?.jobs.find((x) => x.id === c.ctx.job);
      if (!p || !j) break;
      if (optionId === 'leash') {
        j.posture = 'loud';
        j.days = Math.max(1, j.days - 1);
        log(s, `${first(p)} is off the leash.`, 'player');
      } else {
        p.authority = Math.max(0, p.authority - 8);
        p.loyalty = Math.max(0, p.loyalty - 6);
        log(s, `${first(p)} grumbles and does it quietly.`, 'player');
      }
      break;
    }
    case 'shopkeeper': {
      if (!p || !b) break;
      if (optionId === 'lean') {
        addHeat(s, 'player', 8, `Shopkeeper roughed up at ${b.name}`, b);
        roughed(s, 'player', b);
        s.memory[`grudge:${b.id}`] = s.month;
        signUp(s, b, p, 'quiet');
      } else if (optionId === 'sweeten') {
        spend(s, 'player', 100, `Sweetener for ${b.name}`);
        signUp(s, b, p, 'quiet');
      } else log(s, `${first(p)} walked away from ${b.name}.`, 'player');
      break;
    }
    case 'cop': {
      if (optionId === 'bribe') {
        spend(s, 'player', copPrice(s), figureName(s, 'patrolman'));
        addHeat(s, 'player', -6, `${figureName(s, 'patrolman')} paid off`);
        remember(s, 'patrolman.paid');
      } else if (optionId === 'lean') {
        // He's slower to scare the second time.
        if (chance(s, recall(s, 'patrolman.complained') ? 0.3 : 0.5)) {
          addHeat(s, 'player', -3, `${figureName(s, 'patrolman')} scared off`);
          remember(s, 'patrolman.scared');
        } else {
          addHeat(s, 'player', 12, `${figureName(s, 'patrolman')} complained to the captain`);
          remember(s, 'patrolman.complained');
        }
      } else if (b && b.owner === 'player' && b.racket && chance(s, 0.4)) {
        b.raided = true;
        addHeat(s, 'player', 4, `${figureName(s, 'patrolman')}'s raid on ${b.name}`, b);
        log(s, `${figureName(s, 'patrolman')} came back with friends. ${b.name} is shut.`, 'player');
      }
      break;
    }
    case 'tail': {
      const fam = s.families.player;
      if (optionId === 'lose') {
        if (chance(s, 0.35)) {
          const lost = Math.min(fam.liquor, 20);
          fam.liquor -= lost;
          fam.cars = Math.max(0, fam.cars - 1);
          log(s, `The truck wrapped itself round a lamppost: ${lost} cases and a car gone.`, 'player');
          story(s, 'TRUCK SPILLS "MAPLE SYRUP" ON DOCK ROAD', 'Witnesses say the syrup smelled strongly of rye.', 4);
          allocate(s, 'player');
        } else log(s, 'The driver lost the tail in the rail yards.', 'player');
      } else if (optionId === 'ambush') {
        addHeat(s, 'player', 15, 'Ambush in an alley', b ?? undefined);
        const tail = pick(
          s,
          s.hoods.filter((x) => isRival(x.family) && x.status === 'active'),
        );
        if (tail) tail.status = 'dead';
        const boss = tail && person(s, tail.under);
        log(
          s,
          tail
            ? `The tail was ${tail.name}, one of ${boss ? first(boss) : 'Calloway'}'s men. Was.`
            : 'The tail will not be following anyone again.',
          'player',
        );
        story(s, 'CAR FOUND ABANDONED IN ALLEY', 'Police are looking for its owner. They expect to be looking for some time.', 5);
      } else fam.liquor = Math.max(0, fam.liquor - 20);
      break;
    }
    case 'grudge': {
      if (!b) break;
      if (optionId === 'smooth') {
        spend(s, 'player', PROMISE_COST, `Making it right with ${b.name}`);
        addMood(s, 'player', b, 'goodwill', 6, `Made it right with ${b.name}`);
        delete s.memory[`grudge:${b.id}`];
        log(s, `The owner of ${b.name} took the envelope and the apology.`, 'player');
      } else if (optionId === 'again') {
        roughed(s, 'player', b);
        addHeat(s, 'player', 6, `${b.name}'s owner reminded`, b);
        if (chance(s, COWED)) delete s.memory[`grudge:${b.id}`];
        else s.memory[`grudge:${b.id}`] = s.month;
      } else {
        addHeat(s, 'player', 5, `${b.name}'s owner talking to the police`);
        delete s.memory[`grudge:${b.id}`];
      }
      break;
    }
    case 'tipoff': {
      if (optionId === 'guard' && p && b) {
        const r = reach(s, p.id);
        const jobs = [...p.jobs.filter((x) => !x.done), blankJob(newId(s), 'guard', b.id)];
        if (r.kind === 'now' || r.kind === 'phone') applyJobs(s, p, jobs, r.kind);
        else if (r.kind === 'runner') {
          p.pending = { jobs, arriveDay: run.day + r.days };
          log(s, `A runner is on the way to ${first(p)} (day ${run.day + r.days}).`, 'player');
        }
      } else if (optionId === 'warn') {
        const who = String(c.ctx.t ?? '') || b?.id;
        if (who) run.warned.push(who);
        if (b) addMood(s, 'player', b, 'goodwill', 2, `${b.name} warned in time`);
        log(s, `Word went to ${b ? `the owner of ${b.name}` : 'our man'}.`, 'player');
      }
      break;
    }
    case 'arrest': {
      if (!p || p.status !== 'jailed') break;
      const debtor = hood(s, String(c.ctx.h ?? ''));
      if (optionId === 'fall' && debtor) {
        debtor.status = 'jailed';
        debtor.recover = 2;
        debtor.owes = false;
        debtor.loyalty = Math.min(100, debtor.loyalty + 10);
        p.status = 'active';
        p.recover = 0;
        allocate(s, 'player');
        log(s, `${hoodFirst(debtor)} swore it was all his. ${first(p)} walked out.`, 'player');
      } else if (optionId === 'lawyer' || optionId === 'sergeant') {
        if (optionId === 'sergeant') {
          spend(s, 'player', SERGEANT_COST, `The desk sergeant, for ${first(p)}`);
          addHeat(s, 'player', 3, 'A desk sergeant paid');
        }
        p.status = 'active';
        p.recover = 0;
        allocate(s, 'player');
        log(s, `${first(p)} is out by morning.`, 'player');
      }
      break;
    }
    case 'badnight': {
      if (optionId !== 'families') break;
      spend(s, 'player', FAMILIES_COST, 'Looking after the families');
      for (const l of lieutenants(s, 'player')) l.loyalty = Math.min(100, l.loyalty + 4);
      for (const h of s.hoods.filter((x) => x.family === 'player' && x.status !== 'dead')) h.loyalty = Math.min(100, h.loyalty + 5);
      const at = { x: Number(c.ctx.x), y: Number(c.ctx.y) };
      addMood(s, 'player', at, 'goodwill', 4, 'The family looked after its own', 'block');
      log(s, 'Flowers, doctors and envelopes went round. People noticed.', 'player');
      break;
    }
    case 'favour': {
      const id = String(c.ctx.block);
      const who = b ?? id;
      if (optionId === 'help') {
        spend(s, 'player', FAVOUR_COST, `A favour on ${blockName(s, id)}`);
        addMood(s, 'player', who, 'goodwill', 12, 'A favour, paid for');
      } else if (optionId === 'word') {
        addMood(s, 'player', who, 'fear', 4, 'A favour, by a word with someone');
        addMood(s, 'player', who, 'goodwill', 8, 'A favour, by a word with someone');
        addHeat(s, 'player', 2, `A word with someone on ${blockName(s, id)}`, blockCentre(s, id));
      } else addMood(s, 'player', who, 'goodwill', -6, 'Asked for help, and got none');
      break;
    }
    case 'petition': {
      const id = String(c.ctx.block);
      if (optionId === 'break') {
        addMood(s, 'player', id, 'fear', 6, 'A meeting broken up');
        addMood(s, 'player', id, 'goodwill', -6, 'A meeting broken up');
        addHeat(s, 'player', 6, `A meeting broken up on ${blockName(s, id)}`, blockCentre(s, id));
      } else if (optionId === 'promise') {
        spend(s, 'player', PROMISE_COST, `Turkeys and promises on ${blockName(s, id)}`);
        addMood(s, 'player', id, 'goodwill', 10, 'Turkeys and promises');
        addMood(s, 'player', id, 'fear', -4, 'Turkeys and promises');
      } else if (chance(s, 0.5)) {
        addHeat(s, 'player', 6, 'Shopkeepers went to the papers');
        story(
          s,
          `SHOPKEEPERS SAY "ENOUGH"`,
          `Merchants on ${streetOf(blockCentre(s, id))} have signed a letter to the Mayor about "certain visitors." The Mayor's office says it will look into it, which it says about everything.`,
          6,
        );
      } else {
        addMood(s, 'player', id, 'fear', 2, 'The petition fizzled');
        log(s, `The talk on ${blockName(s, id)} fizzled out.`, 'player');
      }
      break;
    }
    case 'reporter': {
      if (optionId === 'drink') {
        spend(s, 'player', reporterPrice(s), `${figureName(s, 'reporter')}, refreshed`);
        addHeat(s, 'player', -6, 'The Ledger softened its story');
        remember(s, 'reporter.paid');
      } else if (optionId === 'scare') {
        // A man who's been hurt once doesn't scare.
        if (!recall(s, 'reporter.burned') && chance(s, 0.6)) addHeat(s, 'player', -4, 'The Ledger dropped the story');
        else {
          remember(s, 'reporter.burned');
          addHeat(s, 'player', 10, 'A reporter leaned on, and it made the front page');
          story(
            s,
            'LEDGER MAN TAKES A FALL',
            'Our correspondent took a tumble down a flight of stairs on Tuesday evening. He is resting, and he is writing.',
            8,
          );
        }
      } else {
        addHeat(s, 'player', 4, 'The Ledger ran its story');
        story(
          s,
          'WHO RUNS THE WEST SIDE?',
          'Residents speak, off the record, of a new family on the west side and an old one that does not like it.',
          5,
        );
      }
      break;
    }
    case 'beatcop': {
      const id = String(c.ctx.block);
      if (optionId === 'more') spend(s, 'player', BEAT_MORE, `More for the beat on ${blockName(s, id)}`);
      else addBlockHeat(s, id, 8, 'A beat cop with a point to make', 'player');
      break;
    }
    case 'sitdown': {
      const id = String(c.ctx.block);
      const rival = s.families.rival;
      if (optionId === 'split') {
        s.truce = { block: id, until: s.month + TRUCE_MONTHS };
        rival.provoked = 0;
        log(s, `A truce on ${blockName(s, id)}: each side keeps what it holds there.`, 'player');
        story(
          s,
          'PEACE IN OUR TIME, SAYS FREIGHT MAN',
          'Jim Calloway says he and "certain business neighbours" have reached an understanding. Nobody would say what was understood.',
          5,
        );
      } else if (optionId === 'demand') {
        const door = blockBuildings(s, id).find((x) => x.protectedBy === 'rival' && !x.owner);
        if (door && chance(s, 0.25 + Math.max(0, grip(s, 'player', id) - grip(s, 'rival', id)))) {
          door.protectedBy = 'player';
          door.uncollected = 0;
          log(s, `Calloway gave up ${door.name} to keep the peace.`, 'player');
          allocate(s, 'player');
          allocate(s, 'rival');
        } else {
          rival.provoked = Math.min(PROVOKED_MAX, rival.provoked + 1);
          log(s, 'Calloway walked out of the sit-down.', 'player');
        }
      } else rival.provoked = Math.min(PROVOKED_MAX, rival.provoked + 1);
      break;
    }
    case 'offer': {
      if (optionId === 'buy' && b && !b.owner) {
        spend(s, 'player', Number(c.ctx.cost), `Bought out ${b.name}`);
        b.owner = 'player';
        b.protectedBy = null;
        log(s, `${b.name} signed over to the family.`, 'player');
        allocate(s, 'player');
        advanceLessons(s);
      }
      break;
    }
    case 'recruits': {
      const id = optionId.startsWith('take:') ? optionId.slice(5) : null;
      const ground = place(s, String(c.ctx.ground ?? ''));
      const h = id ? s.market.find((x) => x.id === id) : undefined;
      const known = ground?.kind === 'courthouse';
      if (h && p && !hireHood(s, 'player', h.id, p.id)) {
        log(s, `${hoodLabel(h)} is with us now.`, 'player');
        if (known) addHeat(s, 'player', KNOWN_HEAT, `Took on ${h.name}, whom the police know`);
        // The rest are still waiting: ask about them too.
        if (s.market.length && ground) menCard(s, p, ground, false);
        else s.market = [];
      } else s.market = [];
      break;
    }
    case 'bail': {
      const h = hood(s, String(c.ctx.h ?? ''));
      if (!p || !h) break;
      if (optionId === 'pay') {
        spend(s, 'player', 150, `Bail for ${h.name}`);
        h.status = 'active';
        h.recover = 0;
        h.loyalty = Math.min(100, h.loyalty + 10);
        h.owes = true;
        if (p.role === 'lt') p.authority = Math.min(100, p.authority + 3);
        log(s, `${hoodFirst(h)} is out, and grateful.`, 'player');
      } else {
        h.loyalty = Math.max(0, h.loyalty - 20);
        addHeat(s, 'player', 5, `${h.name} talking in a cell`);
        log(s, `${hoodFirst(h)} sits out the month in a cell.`, 'player');
      }
      allocate(s, 'player');
      break;
    }
    case 'snitch': {
      if (optionId !== 'buy' || !p) break;
      spend(s, 'player', 150, 'A Calloway driver');
      const j = p.jobs.find((x) => !JOBS[x.kind].ongoing && !x.done && !x.stalled);
      emergency(
        s,
        'What the driver said',
        `${label(p)} is ${j ? lowerFirst(jobTitle(s, j)) : 'sitting tight'}. [Confirmed]`,
        j ? targetPos(s, j) : p,
      );
      break;
    }
    case 'fight': {
      const att = person(s, String(c.ctx.att));
      const attacking = att?.family === 'player';
      if (attacking) {
        if (optionId === 'back') {
          const j = att!.jobs.find((x) => x.id === c.ctx.job);
          if (j) j.done = true;
          log(s, 'Our crew pulled back.', 'player');
          break;
        }
        resolveFight(s, c.ctx, optionId === 'push' ? 0.12 : 0);
      } else {
        if (optionId === 'give') {
          if (b && att) {
            if (c.ctx.kind === 'takeover') b.owner = att.family;
            else if (c.ctx.kind === 'wreck') b.racket = null;
            else b.protectedBy = att.family;
            log(s, `We gave up ${b.name} without a fight.`, 'player');
          } else log(s, 'Our people scattered.', 'player');
          const j = att?.jobs.find((x) => x.id === c.ctx.job);
          if (j) j.done = true;
          allocate(s, 'player');
          break;
        }
        let mod = -0.08;
        if (optionId === 'help') {
          const h = person(s, String(c.ctx.helper));
          if (h) {
            const theirs = ready(s, h);
            c.ctx.d = Number(c.ctx.d) + force(s, 'player', [h, ...theirs], h, 'firm');
            c.ctx.defs = `${c.ctx.defs},${h.id}`.replace(/^,/, '');
            c.ctx.dsquad = [String(c.ctx.dsquad), ...theirs.map((x) => x.id)].filter(Boolean).join(',');
            mod = -0.05;
          }
        }
        resolveFight(s, c.ctx, mod);
      }
      break;
    }
    case 'betrayal': {
      if (!p) break;
      if (optionId === 'accept') {
        defect(s, p);
        story(
          s,
          'CALLOWAY OUTFIT "UNAFFECTED" BY DEPARTURE',
          `Big Jim Calloway says ${p.name} "was never really one of us." He then broke a chair.`,
          6,
        );
      } else {
        p.plotting = false;
        log(s, `We sent ${first(p)} back.`, 'player');
      }
      break;
    }
    case 'emergency':
      break;
  }
  return c;
}

// ---------------------------------------------------------------- month end

export function endMonth(s: GameState): void {
  const run = s.run;
  if (!run || run.queue.length || run.day < DAYS) return;
  for (const f of FAMILIES) {
    settleWeek(s, f);
    settleMonth(s, f);
  }
  for (const b of s.buildings) {
    b.took = b.tally;
    b.tally = 0;
  }
  coolBlocks(s);
  settleMood(s);
  people(s);
  // A month on the job is a month of experience; the laid-up mend.
  const worked = new Set(s.people.flatMap((p) => p.jobs.filter((j) => !j.stalled && j.hoods).flatMap((j) => j.squad)));
  for (const h of s.hoods) {
    if (h.status === 'wounded' || h.status === 'jailed') {
      if (--h.recover <= 0) h.status = 'active';
    } else if (h.status === 'active' && worked.has(h.id)) {
      h.xp++;
      if (h.xp === PROMOTE_XP && h.family === 'player')
        s.run!.news.push({
          headline: `WHO IS ${h.name.toUpperCase()}?`,
          body: `Shopkeepers on the west side say a new face has been "very persuasive" lately. ${hoodFirst(h)} declined to comment, persuasively.`,
          weight: 2,
        });
    }
  }
  s.hoods = s.hoods.filter((h) => h.status !== 'dead');
  for (const x of s.figures) {
    if (x.status === 'wounded' && --x.recover <= 0) x.status = 'active';
    else if (x.status === 'dead') replaceFigure(s, x);
  }
  for (const p of s.people) {
    p.jobs = p.jobs.filter((j) => !j.done && !j.auto);
    p.pending = null;
    p.x = p.homeX;
    p.y = p.homeY;
  }
  for (const f of RIVALS) planFamily(s, f);
  wire(s);
  s.notices = desk(s, run.notices);
  s.briefing = brief(s, run.notices);
  edition(s);
  s.run = null;
  checkOver(s);
  s.month++;
  if (s.truce && s.month >= s.truce.until) s.truce = null;
  for (const f of FAMILIES) {
    const fam = s.families[f];
    fam.actions = Math.max(0, 2 + (lieutenants(s, f).length >= 3 ? 1 : 0) - fam.actionDebt);
    fam.actionDebt = 0;
    allocate(s, f);
  }
  advanceLessons(s);
}

function jobOf(s: GameState, f: FamilyId, kind: JobKind): { p: Person; j: Job } | null {
  for (const p of members(s, f)) for (const j of p.jobs) if (j.kind === kind) return { p, j };
  return null;
}

function skim(s: GameState, f: FamilyId, p: Person | undefined, income: number, where: string): void {
  if (!p || !p.traits.includes('greedy') || p.role === 'boss' || !income || !chance(s, 0.6)) return;
  spend(s, f, Math.round(income * 0.15), `${where}: takings came up short`);
}

/** The week's money: collections, takings and the pay packets. Heat and the slower things wait for the month. */
function settleWeek(s: GameState, f: FamilyId): void {
  const fam = s.families[f];

  // Protection: the collectors get round as many doors as they can (five shops,
  // or ten homes, a pair of hands), best payers first.
  const shops = protectedBy(s, f).sort((a, b) => b.protection - a.protection);
  const col = jobOf(s, f, 'collect');
  let room = col && !col.j.stalled ? col.j.hoods * 5 : 0;
  let take = 0;
  let got = 0;
  shops.forEach((b) => {
    const cost = stopsOf([b]);
    if (room >= cost) {
      room -= cost;
      take += b.protection;
      b.tally += b.protection;
      got++;
      b.uncollected = 0;
    } else {
      b.uncollected++;
      if (b.uncollected >= patience(s, f, b) && chance(s, DROP_ODDS)) {
        const weeks = b.uncollected;
        b.protectedBy = null;
        b.uncollected = 0;
        log(s, `${b.name} stopped paying. Nobody had been round in weeks.`, f);
        if (f === 'player')
          notice(s, 'stopped', 'alarm', `${b.name} stopped paying`, `Nobody had been round for ${weeks} weeks. It pays nobody now.`, b);
      }
    }
  });
  if (take) earn(s, f, take, `Protection from ${got} of ${shops.length} shops and homes`);
  skim(s, f, col?.p, take, 'Protection');
  if (shops.length > got) fam.ledger.push({ label: `${shops.length - got} not collected (short of hoods)`, amount: 0 });

  // Stills, then bars, then the dens.
  const dist_ = jobOf(s, f, 'distill');
  const stills = rackets(s, f, 'still').filter((b) => !b.raided);
  const making = dist_ && !dist_.j.stalled ? Math.min(stills.length, dist_.j.hoods) : 0;
  if (making) {
    fam.liquor += making * STILL_OUTPUT;
    fam.ledger.push({ label: `${making * STILL_OUTPUT} cases distilled`, amount: 0 });
  }
  const bars = rackets(s, f, 'speakeasy').filter((b) => !b.raided);
  const run_ = jobOf(s, f, 'runSpeak');
  const open = run_ && !run_.j.stalled ? Math.min(bars.length, run_.j.hoods) : 0;
  if (open) {
    let need = open * LIQUOR_PER_BAR;
    const sup = jobOf(s, f, 'supply');
    if (sup && sup.j.hoods && sup.j.car) {
      const used = Math.min(fam.liquor, need);
      fam.liquor -= used;
      need -= used;
    }
    if (need) spend(s, f, need * MARKET_LIQUOR, `${need} cases bought on the open market`);
    let inc = 0;
    for (const b of bars.slice(0, open)) {
      const got = ownCut(s, f, b, INCOME.speakeasy);
      b.tally += got;
      inc += got;
    }
    earn(s, f, inc, `${open} speakeas${open === 1 ? 'y' : 'ies'}`);
    skim(s, f, run_!.p, inc, 'Speakeasies');
  }
  if (bars.length > open) fam.ledger.push({ label: `${bars.length - open} bar(s) shut: nobody to run them`, amount: 0 });
  const dens = rackets(s, f, 'gambling').filter((b) => !b.raided);
  const gam = jobOf(s, f, 'runGamble');
  const dealing = gam && !gam.j.stalled ? Math.min(dens.length, gam.j.hoods) : 0;
  if (dealing) {
    let inc = 0;
    for (const b of dens.slice(0, dealing)) {
      const got = ownCut(s, f, b, INCOME.gambling);
      b.tally += got;
      inc += got;
    }
    earn(s, f, inc, `${dealing} gambling den${dealing === 1 ? '' : 's'}`);
    skim(s, f, gam!.p, inc, 'Gambling');
  }
  for (const b of owned(s, f).filter((b) => b.raided)) fam.ledger.push({ label: `${b.name}: shut by a raid`, amount: 0 });
  if (fam.liquor > 40) {
    const sell = fam.liquor - 40;
    fam.liquor = 40;
    earn(s, f, sell * WHOLESALE_LIQUOR, `${sell} spare cases sold to other bars`);
  }
  for (const b of owned(s, f)) b.tally += LEGIT_TRADE;
  const fronts = owned(s, f).length;
  if (fronts) earn(s, f, fronts * LEGIT_TRADE, `Legit trade at ${fronts} front${fronts === 1 ? '' : 's'}`);

  // Costs.
  const pay = jobOf(s, f, 'payoff');
  if (fam.captain && pay) spend(s, f, Math.max(CAPTAIN_MIN, CAPTAIN_COST - pay.p.charm * 3), figureName(s, 'captain'));
  for (const p of members(s, f))
    for (const j of p.jobs.filter((x) => x.kind === 'beat' && x.target && !x.stalled))
      spend(s, f, Math.max(BEAT_MIN, BEAT_COST - p.charm), `The beat on ${blockName(s, j.target!)}`);
  const crew = totalHoods(s, f);
  if (crew) spend(s, f, crew * WAGE, `Wages for ${crew} hoods`);
  for (const l of lieutenants(s, f))
    spend(s, f, l.status === 'jailed' ? LAWYER_FEES : l.cut, l.status === 'jailed' ? `Lawyer's fees for ${first(l)}` : `${first(l)}'s cut`);
  for (const k of fam.specialists) spend(s, f, SPECIALISTS[k].retainer, `${SPECIALISTS[k].title}'s retainer`);
  fam.weekEnds.push(fam.ledger.length);
}

/** The month's slow reckoning: what the envelopes bought, and what the papers forgot. */
function settleMonth(s: GameState, f: FamilyId): void {
  const fam = s.families[f];
  for (const p of members(s, f))
    for (const j of p.jobs.filter((x) => x.kind === 'beat' && x.target && !x.stalled)) {
      const id = j.target!;
      addBlockHeat(s, id, -BEAT_COOL, `Beat cops paid to look the other way`, f);
      for (const n of nextBlocks(s, id)) addBlockHeat(s, n, -BEAT_AROUND, `Beat cops next door paid off`, f);
    }
  addHeat(s, f, -6, 'The newspapers moved on');
  if (fam.captain) addHeat(s, f, -5, 'Captain looking the other way');
  const share = (owned(s, f).length + protectedBy(s, f).length) / s.buildings.length;
  if (share > 0.4) addHeat(s, f, Math.round((share - 0.4) * 40), 'Papers asking who runs the ward');
}

/** Month end: heat spreads a little to the blocks around a hot one, then every block cools. */
export function coolBlocks(s: GameState): void {
  const was = { ...s.blockHeat };
  for (const id of allBlocks(s)) {
    const h = was[id] ?? 0;
    for (const n of nextBlocks(s, id)) {
      const gain = Math.floor((h - (was[n] ?? 0)) * HEAT_SPREAD);
      if (gain > 0) addBlockHeat(s, n, gain, `Heat spilling over from ${blockName(s, id)}`, null);
    }
  }
  for (const id of allBlocks(s)) addBlockHeat(s, id, -BLOCK_COOL, 'Quiet nights', null);
}

// The cards: what things cost, and when the situational ones come up.
/** A warned owner's odds of switching drop this much; a warned place or man fights this much harder. */
const WARNED = 0.15;
const WARNED_DEFENCE = 1.3;
const SERGEANT_COST = 200;
const FAMILIES_COST = 150;
const FAVOUR_COST = 60;
const PROMISE_COST = 100;
const DRINK_COST = 150;
const BEAT_MORE = 50;
const TRUCE_MONTHS = 3;
/** A block that likes us at least this much asks favours; one that fears us this much and likes us less than that organises. */
const LIKED_ASKS = 20;
const RESENT_FEAR = 40;
const RESENT_GOODWILL = 15;
/** How often a squeezed shopkeeper offers us his building (buy-outs are cheap, so this moves the score a lot). */
const OFFER_CHANCE = 0.5;
/** ...and at this share of the usual price: a bargain, but not a windfall. */
const OFFER_PRICE = 0.8;
/** Charity on a block within this walk of a church raises goodwill this many times as much. */
const CHURCH_REACH = 4;
const CHURCH_CHARITY = 1.5;
/** The wounded whose crew lives within this walk of the hospital have this chance a week of coming back early. */
const HOSPITAL_REACH = 6;
const HOSPITAL_MEND = 0.5;
/** A roughed-up shopkeeper's grudge can surface this many months later. */
const GRUDGE_AFTER = 2;
/** ...with this chance a month; and a second reminder ends it this often (he's cowed). */
const GRUDGE_CHANCE = 0.25;
const COWED = 0.5;
/** HQ heat that brings a reporter round. */
const REPORTER_HEAT = 15;

/** Warn about HQ heat this far below the raid line. */
const HQ_WARNING = 10;
const LEVELS: Notice['level'][] = ['alarm', 'warn', 'info'];
/** At most this many notices on the desk, worst first. */
const DESK_SIZE = 20;

/**
 * The boss's desk for the coming month: what happened to us, then what the state of the ward says needs
 * attention (hot blocks and HQ, doors that missed a collection, back rooms nobody ran).
 */
export function desk(s: GameState, happened: Notice[]): Notice[] {
  const out = [...happened];
  const fam = s.families.player;
  const boss = bossOf(s, 'player');
  const hq = { x: boss.homeX, y: boss.homeY };
  if (fam.heat >= HQ_RAID_FROM)
    out.push({
      kind: 'hq',
      level: 'alarm',
      title: `HQ heat is ${fam.heat}`,
      text: `Above ${HQ_RAID_FROM} the police may raid HQ: cash seized, someone taken in.`,
      at: hq,
    });
  else if (fam.heat >= HQ_RAID_FROM - HQ_WARNING)
    out.push({
      kind: 'hq',
      level: 'warn',
      title: `HQ heat is ${fam.heat}`,
      text: `Above ${HQ_RAID_FROM} the police may raid HQ.`,
      at: hq,
    });
  for (const id of allBlocks(s)) {
    const ours = blockBuildings(s, id).filter((b) => holder(b) === 'player');
    if (!ours.length) continue;
    const h = s.blockHeat[id] ?? 0;
    if (h >= SLOW_HEAT)
      out.push({
        kind: 'heat',
        level: 'warn',
        title: `${cap(blockName(s, id))} is hot (${h})`,
        text: beatPaid(s, 'player', id)
          ? 'Jobs there take a day longer; rackets there risk raids. The beat there is paid.'
          : 'Jobs there take a day longer; rackets there risk raids.',
        at: blockCentre(s, id),
      });
    const missed = ours.filter((b) => !b.owner && b.uncollected > 0);
    if (missed.length)
      out.push({
        kind: 'slipping',
        level: 'warn',
        title: `${missed.length === 1 ? missed[0].name : `${missed.length} doors on ${blockName(s, id)}`} not collected`,
        text: 'Doors stop paying after a month or two without a visit.',
        at: missed.length === 1 ? missed[0] : blockCentre(s, id),
      });
  }
  if (s.truce)
    out.push({
      kind: 'rival',
      level: 'info',
      title: `Truce with Calloway on ${blockName(s, s.truce.block)}`,
      text: `Neither side leans on the other's doors there until ${monthName(s.truce.until)}. Breaking it is war.`,
      at: blockCentre(s, s.truce.block),
    });
  for (const b of owned(s, 'player')) {
    if ((b.racket === 'speakeasy' || b.racket === 'gambling') && !b.raided && b.took <= LEGIT_TRADE * WEEKS)
      out.push({
        kind: 'short',
        level: 'warn',
        title: `${b.name}: the back room sat shut`,
        text: `Nobody ran the ${b.racket} last month, so it made only its legit trade.`,
        at: { x: b.x, y: b.y },
      });
  }
  return out.sort((a, b) => LEVELS.indexOf(a.level) - LEVELS.indexOf(b.level)).slice(0, DESK_SIZE);
}

/** Month end for fear and goodwill: stances on our blocks, then fear fades, goodwill fades and heat sours it. */
export function settleMood(s: GameState): void {
  for (const f of FAMILIES) {
    const fam = s.families[f];
    for (const [id, stance] of Object.entries(fam.stances)) {
      const held = blockBuildings(s, id).filter((b) => holder(b) === f).length;
      if (!held) {
        delete fam.stances[id];
        continue;
      }
      if (stance === 'generous') {
        spend(s, f, held * GENEROUS_COST, `Generosity on ${blockName(s, id)}`);
        addMood(s, f, id, 'goodwill', 5, 'Generous: loans forgiven, a doctor paid');
        addMood(s, f, id, 'fear', -1, 'Generous: loans forgiven, a doctor paid');
      } else if (stance === 'ironfist') {
        addMood(s, f, id, 'fear', 5, 'Iron fist: examples made');
        addMood(s, f, id, 'goodwill', -3, 'Iron fist: examples made');
        addBlockHeat(s, id, 2, 'Iron fist: examples made', f);
      }
    }
  }
  for (const id of allBlocks(s)) {
    const sour = Math.floor((s.blockHeat[id] ?? 0) / HEAT_SOURS);
    for (const f of FAMILIES) {
      // On a block we hold, the Firm stance (the default) keeps fear where it is; anywhere else it fades without reminders.
      const firm = blockBuildings(s, id).some((b) => holder(b) === f) && !s.families[f].stances[id];
      if (!firm) addMood(s, f, id, 'fear', -FEAR_FADE, 'Memories fade', 'block');
      addMood(s, f, id, 'goodwill', -GOODWILL_FADE, 'Memories fade', 'block');
      if (sour) addMood(s, f, id, 'goodwill', -sour, "Police on the stairs: nobody's grateful", 'block');
    }
  }
}

/** A lieutenant given a building of their own keeps half its takings. */
function ownCut(s: GameState, f: FamilyId, b: Building, inc: number): number {
  const keeper = lieutenants(s, f).find((l) => l.ownBuilding === b.id);
  if (!keeper) return inc;
  s.families[f].ledger.push({ label: `${first(keeper)} kept half of ${b.name}`, amount: 0 });
  return Math.round(inc / 2);
}

function people(s: GameState): void {
  for (const p of s.people) {
    if (p.status === 'dead' || p.status === 'defected') continue;
    if (p.status === 'wounded' || p.status === 'jailed') {
      if (--p.recover <= 0) {
        if (p.status === 'jailed')
          story(s, `${p.name.toUpperCase()} RELEASED`, 'Charges were dropped after the key witness "remembered nothing."', 3);
        p.status = 'active';
      }
      continue;
    }
    if (p.role === 'boss') continue;
    const fam = s.families[p.family];
    const branches = branchesOf(s, p).length;
    p.ambition = Math.min(100, p.ambition + branches * 2 + p.wins * 3 + (p.traits.includes('ambitious') ? 4 : 0));
    const soft = p.traits.includes('loyal') ? 0.5 : 1;
    if (p.demand) {
      p.demand.age++;
      p.loyalty = Math.max(0, p.loyalty - Math.round(8 * soft));
      if (isRival(p.family) && chance(s, 0.5)) {
        if (p.demand.kind === 'raise') p.cut += p.demand.amount;
        p.loyalty += 15;
        p.demand = null;
      }
    }
    if (fam.cash < 0) p.loyalty = Math.max(0, p.loyalty - Math.round(5 * soft));
    if (p.wins) p.loyalty = Math.min(100, p.loyalty + 2);
    if (!p.demand && p.ambition >= 50 && chance(s, 0.5)) {
      const want = owned(s, p.family).find((b) => b.racket && !lieutenants(s, p.family).some((l) => l.ownBuilding === b.id));
      p.demand = want
        ? {
            kind: 'building',
            amount: 0,
            buildingId: want.id,
            text: `wants ${want.name} as their own: they'd keep half of what it makes`,
            age: 0,
          }
        : { kind: 'raise', amount: RAISE, buildingId: null, text: `wants a bigger cut: +$${RAISE} a week`, age: 0 };
      if (p.family === 'player') s.stats.demandsSeen++;
    }
    p.plotting = (p.loyalty < 30 && p.ambition > 50) || (!!p.demand && p.demand.age >= 3 && p.loyalty < 40) || p.loyalty < 15;
  }
}

function wire(s: GameState): void {
  const w: GameState['wire'] = [];
  for (const f of RIVALS.filter((x) => s.families[x].notice)) {
    for (const r of active(s, f)) {
      for (const j of r.jobs) {
        if (JOBS[j.kind].ongoing || !targetsPlayer(s, j)) continue;
        if (!chance(s, 0.45 + (r.traits.includes('looselips') ? 0.3 : 0))) continue;
        const b = building(s, j.target);
        if (b && chance(s, 0.5)) w.push({ confidence: 'Rumour', text: `${outfit(s, f)}'s people are looking at shops on ${streetOf(b)}.` });
        else w.push({ confidence: 'Likely', text: `${label(r)} is planning: ${lowerFirst(jobTitle(s, j))}.` });
      }
    }
  }
  for (const l of lieutenants(s, 'player')) {
    if (l.status !== 'active') continue;
    if (l.plotting && chance(s, 0.75))
      w.push({
        confidence: 'Likely',
        text: `${first(l)} was seen having coffee with ${pick(
          s,
          RIVALS.map((x) => outfit(s, x)),
        )}'s people. Twice.`,
      });
    else if (l.loyalty < 45 && chance(s, 0.5))
      w.push({ confidence: 'Rumour', text: `${first(l)} has been complaining about the boss to the crew.` });
    if (l.traits.includes('greedy') && chance(s, 0.3))
      w.push({ confidence: 'Rumour', text: `${first(l)} turned up in a new Packard. On what we pay?` });
  }
  const rp = RIVALS.flatMap((f) => active(s, f)).find((l) => l.plotting);
  if (rp && chance(s, 0.6)) w.push({ confidence: 'Rumour', text: `${first(rp)} isn't happy over at ${outfit(s, rp.family)}'s.` });
  s.wire = w;
}

export function score(s: GameState, f: FamilyId): number {
  return (
    owned(s, f).length * 600 +
    rackets(s, f).length * 500 +
    protectedShops(s, f).length * 250 +
    protectedHomes(s, f).length * 60 +
    Math.max(0, s.families[f].cash) / 2
  );
}

function checkOver(s: GameState): void {
  const p = s.families.player;
  const when = monthName(s.month);
  const rivalLeft = RIVALS.reduce((n, f) => n + owned(s, f).length + protectedBy(s, f).length, 0);
  if (rivalLeft === 0) {
    s.over = {
      result: 'win',
      headline: 'RIVAL OUTFITS FINISHED',
      text: `By ${when} neither Calloway nor Hollis had anything left in the city. Big Jim was last seen boarding a train to Florida. The city belongs to ${bossOf(s, 'player').name}.`,
    };
  } else if (p.cash < -1000) {
    s.over = {
      result: 'loss',
      headline: 'RUSSO NEPHEW SKIPS TOWN',
      text: `By ${when} the debts were bigger than the family. ${bossOf(s, 'player').name} was last seen leaving town owing money to everyone.`,
    };
  } else if (s.month >= s.lastMonth) {
    // The first six months are about becoming a family: judged on what you built.
    const us = score(s, 'player');
    const tally = `${owned(s, 'player').length} buildings, ${rackets(s, 'player').length} rackets and ${protectedShops(s, 'player').length} shops and ${protectedHomes(s, 'player').length} homes paying protection (${RIVALS.map((f) => `${outfit(s, f)}: ${owned(s, f).length}, ${rackets(s, f).length}, ${protectedShops(s, f).length} and ${protectedHomes(s, f).length}`).join('; ')})`;
    s.over =
      us >= WIN_SCORE
        ? {
            result: 'win',
            headline: 'RUSSO NAME RISES IN THE WARD',
            text: `Six months ago the Nephew had $300 and two cousins. Now: ${tally}. Calloway has started locking his door at night.`,
          }
        : us >= DRAW_SCORE
          ? {
              result: 'draw',
              headline: 'NEPHEW STILL STANDING',
              text: `Six months ago the Nephew had $300 and two cousins. Now: ${tally}. A small outfit, but a real one.`,
            }
          : {
              result: 'loss',
              headline: "CALLOWAY'S WARD, STILL",
              text: `Six months on: ${tally}. The Nephew is a nuisance, not a rival. Aldo will hear about this in Joliet.`,
            };
  }
}

export const WIN_SCORE = 14500;
export const DRAW_SCORE = 12250;

// ---------------------------------------------------------------- new game

/** A rival's standing on its own blocks at the start. */
const RIVAL_FEAR = 30;
const RIVAL_GOODWILL = 20;

export function createGame(seed: number, boss?: string, lessons = true): GameState {
  const s = newGame(seed, boss);
  s.lessons.on = lessons;
  // Calloway's blocks have been his for years: they know him, and some of them even like him.
  for (const f of RIVALS)
    for (const id of allBlocks(s))
      if (blockBuildings(s, id).some((b) => holder(b) === f))
        for (const b of blockBuildings(s, id)) b.feel[f] = { fear: RIVAL_FEAR, goodwill: RIVAL_GOODWILL };
  for (const f of RIVALS) {
    planFamily(s, f);
    allocate(s, f);
  }
  allocate(s, 'player');
  advanceLessons(s);
  // The first lesson seeds the boss's opening jobs: give them their squads.
  allocate(s, 'player');
  return s;
}

export { BRANCHES };
