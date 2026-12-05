/** 'rival' is Calloway's outfit; 'hollis' is the second rival family. */
export type FamilyId = 'player' | 'rival' | 'hollis';
export type Racket = 'speakeasy' | 'gambling' | 'still';
export type Posture = 'quiet' | 'firm' | 'loud';
export type Trait = 'hothead' | 'greedy' | 'cautious' | 'ambitious' | 'oldworld' | 'loyal' | 'looselips';
export type Status = 'active' | 'wounded' | 'jailed' | 'dead' | 'defected';

/** The branches of the business in this slice (City Hall comes later). */
export type Branch = 'protection' | 'enforcement' | 'acquisitions' | 'fronts' | 'speakeasies' | 'gambling' | 'bootlegging' | 'police';

export type JobKind =
  | 'recruit'
  | 'collect'
  | 'signup'
  | 'block'
  | 'guard'
  | 'hit'
  | 'wreck'
  | 'buy'
  | 'takeover'
  | 'fitout'
  | 'phone'
  | 'runSpeak'
  | 'runGamble'
  | 'distill'
  | 'supply'
  | 'payoff'
  | 'beat'
  | 'charity'
  | 'intimidate'
  | 'badmouth'
  | 'warn'
  | 'rough';

/** What a person's idle hoods do when nothing on the list needs them. */
export type IdleOrder = 'rest' | 'patrol' | 'canvass';

export type SpecialistKind = 'recruiter' | 'armourer' | 'mechanic' | 'lawyer' | 'consigliere';

/**
 * A standing job. The plan part (kind, target, posture) persists month to
 * month; the rest is worked out when a month starts.
 */
export interface Job {
  id: string;
  kind: JobKind;
  target: string | null;
  posture: Posture;
  // --- this month
  need: number;
  /** Hands on the job this month (squad size). */
  hoods: number;
  /** Who is on it: hood ids, plus the runner's own id if they went themselves. */
  squad: string[];
  car: boolean;
  /** Why it isn't running, if it isn't. */
  stalled: string | null;
  progress: number;
  days: number;
  done: boolean;
  /** Where the squad is (one-off jobs travel to their target). */
  x: number;
  y: number;
  checked: boolean;
  /** Made up by a standing order (drumming up business), not ordered by hand. Gone at month end. */
  auto?: boolean;
}

export interface Building {
  id: string;
  /** A shop can be bought and fitted out; a home (tenement, rowhouses) only pays protection. */
  kind: 'shop' | 'home';
  name: string;
  front: string;
  suits: Racket;
  x: number;
  y: number;
  /** Monthly protection money while someone protects (and collects from) it. */
  protection: number;
  protectedBy: FamilyId | null;
  owner: FamilyId | null;
  racket: Racket | null;
  telephone: boolean;
  raided: boolean;
  /** Weeks in a row nobody collected. Shops stop paying after a while. */
  uncollected: number;
  /** What it brought its holder last month, before costs and skims (for the Income map). */
  took: number;
  /** What it has brought in so far this month: becomes `took` at month end. */
  tally: number;
  /** Turned away a block sign-up this month (quietly): the crew moves on until next month. */
  refused: boolean;
  /** How the people here (the shopkeeper, or the household) feel about each family. A block's mood is the average of its doors. */
  feel: Record<FamilyId, Mood>;
}

export interface Demand {
  kind: 'raise' | 'building';
  amount: number;
  buildingId: string | null;
  text: string;
  age: number;
}

export interface Person {
  id: string;
  name: string;
  nickname: string;
  family: FamilyId;
  role: 'boss' | 'lt';
  muscle: number;
  brains: number;
  nerve: number;
  charm: number;
  traits: Trait[];
  loyalty: number;
  ambition: number;
  authority: number;
  cut: number;
  status: Status;
  recover: number;
  x: number;
  y: number;
  /** Where they work from. */
  homeX: number;
  homeY: number;
  /** Ranked standing jobs across all the branches this person runs. */
  jobs: Job[];
  /** New job list on its way by runner during a Change of Plans. */
  pending: { jobs: Job[]; arriveDay: number } | null;
  demand: Demand | null;
  ownBuilding: string | null;
  /** Standing order for idle hoods. */
  idle: IdleOrder;
  plotting: boolean;
  wins: number;
}

/** A named hood. Works for one person (boss or lieutenant); can be promoted. */
export interface Hood {
  id: string;
  name: string;
  nickname: string;
  family: FamilyId;
  /** The person whose crew they're in. */
  under: string;
  muscle: number;
  brains: number;
  nerve: number;
  charm: number;
  /** None, one or two. Carried over if they're promoted. */
  traits: Trait[];
  loyalty: number;
  /** Experience: a month's work or a job well done. Enough of it earns a promotion. */
  xp: number;
  status: 'active' | 'wounded' | 'jailed' | 'dead';
  recover: number;
  /** Short line about where they came from. */
  bio: string;
  /** Owes the boss (bailed out): will take the fall for someone once. */
  owes?: boolean;
}

/** A civic place. The precinct holds the captain; each ward has a station house the beat works out of. */
export type PlaceKind =
  | 'precinct'
  | 'station'
  | 'courthouse'
  | 'cityhall'
  | 'newspaper'
  | 'church'
  | 'hospital'
  | 'docks'
  | 'gym'
  | 'railyard';

export interface Place {
  id: string;
  kind: PlaceKind;
  name: string;
  x: number;
  y: number;
}

export interface Line {
  label: string;
  amount: number;
}

export interface Family {
  id: FamilyId;
  name: string;
  /** What people call the outfit: its boss's surname ("Calloway"). */
  short: string;
  bossId: string;
  cash: number;
  /** Our stance on each block we hold (by block id): it nudges fear and goodwill there each month. Missing means Firm. */
  stances: Record<string, Stance>;
  /** HQ heat: what's about the family rather than a place (talk, the papers, complaints). High HQ heat risks a raid on HQ. */
  heat: number;
  heatLog: Line[];
  /** This month's books so far, oldest first. */
  ledger: Line[];
  /** Where each week's books end in the ledger (an index into it), one per week settled this month. */
  weekEnds: number[];
  actions: number;
  actionDebt: number;
  /** Who runs each branch (person id). */
  branches: Record<Branch, string>;
  guns: number;
  cars: number;
  liquor: number;
  specialists: SpecialistKind[];
  /** Captain paid this month (a staffed payoff job). */
  captain: boolean;
  grudge: boolean;
  /** Months left of real anger: after we hurt their people or took or wrecked their property. Only then do they reach for takeovers. */
  provoked: number;
  /** Rivals only: has this family noticed you yet? */
  notice: boolean;
}

export interface CardOption {
  id: string;
  label: string;
  hint: string;
  disabled?: boolean;
}

export type CardKind =
  | 'hothead'
  | 'shopkeeper'
  | 'fight'
  | 'cop'
  | 'tail'
  | 'emergency'
  | 'betrayal'
  | 'offer'
  | 'bail'
  | 'snitch'
  | 'tipoff'
  | 'arrest'
  | 'badnight'
  | 'favour'
  | 'petition'
  | 'reporter'
  | 'beatcop'
  | 'sitdown'
  | 'grudge'
  | 'recruits';

export interface Card {
  id: number;
  kind: CardKind;
  day: number;
  title: string;
  text: string;
  options: CardOption[];
  ctx: Record<string, string | number>;
  focus: { x: number; y: number } | null;
  /** The consigliere's line, if we have one: his read, never the answer. */
  advice?: string;
}

export interface ScheduledEvent {
  day: number;
  kind:
    | 'cop'
    | 'tail'
    | 'tip'
    | 'defect'
    | 'offer'
    | 'bail'
    | 'snitch'
    | 'favour'
    | 'petition'
    | 'reporter'
    | 'beatcop'
    | 'sitdown'
    | 'grudge';
  ref: string | null;
}

export interface MonthRun {
  day: number;
  /** Hours of the current day already played (0 to HOURS). */
  hour: number;
  /** Weeks of this month already played. */
  weeksDone: number;
  /** Stopped at a week's end, waiting for orders. */
  paused: boolean;
  queue: Card[];
  scheduled: ScheduledEvent[];
  changesLeft: number;
  rivalChangesLeft: number;
  nextCardId: number;
  log: { day: number; text: string; family: FamilyId | null }[];
  news: NewsItem[];
  /** Families whose HQ was raided this month (once a month at most). */
  hqRaided: FamilyId[];
  /** Things that happened to us this month that go on the desk at month end. */
  notices: Notice[];
  /** Places and people we warned after a tip-off: they hold out better this month. */
  warned: string[];
}

export interface NewsItem {
  headline: string;
  body: string;
  weight: number;
}

export interface WireItem {
  confidence: 'Rumour' | 'Likely' | 'Confirmed';
  text: string;
}

export interface GameOver {
  result: 'win' | 'loss' | 'draw';
  headline: string;
  text: string;
}

export interface Stats {
  fights: number;
  changes: number;
  demandsSeen: number;
  raids: number;
}

/** Something on the boss's desk: what happened last month that needs a decision, and where. */
export interface Notice {
  kind: 'heat' | 'hq' | 'rival' | 'stopped' | 'slipping' | 'raid' | 'short';
  /** alarm: something lost or about to be; warn: act soon; info: worth knowing. */
  level: 'alarm' | 'warn' | 'info';
  title: string;
  text: string;
  /** Where on the map, if anywhere. */
  at: { x: number; y: number } | null;
}

/** The officials and the press: named people outside the families, one of each, replaced if they die. */
export type FigureRole = 'patrolman' | 'beatcop' | 'captain' | 'reporter';
export interface Figure {
  role: FigureRole;
  name: string;
  status: 'active' | 'wounded' | 'dead';
  recover: number;
}

/** A month in numbers, kept for comparisons and trends. */
export interface MonthSummary {
  month: number;
  net: number;
  income: number;
  holds: number;
  rivalHolds: number;
  hq: number;
  /** What our places on each block took (by block id). */
  took: Record<string, number>;
  /** Block heat at month end (by block id). */
  heat: Record<string, number>;
  /** Blocks where Calloway moved against us this month (from the desk). */
  rivalMoves: string[];
}

/** The month's briefing: the numbers for everyone, and the consigliere's reading of them if we have one. */
export interface Briefing {
  facts: string[];
  advice: { text: string; confidence: 'Likely' | 'Rumour' | null }[];
}

/** How a block feels about a family. */
export interface Mood {
  fear: number;
  goodwill: number;
}
/** What we do on a block we hold, month in, month out. */
export type Stance = 'generous' | 'firm' | 'ironfist';

export interface GameState {
  seed: number;
  rng: number;
  month: number;
  lastMonth: number;
  width: number;
  height: number;
  buildings: Building[];
  people: Person[];
  hoods: Hood[];
  /** This month's hiring hall: hoods looking for work. */
  /** Men just met on a recruiting job, waiting for the boss's answer (cleared once it's given). */
  market: Hood[];
  families: Record<FamilyId, Family>;
  news: NewsItem[];
  wire: WireItem[];
  run: MonthRun | null;
  over: GameOver | null;
  nextId: number;
  /** Candidate lieutenants waiting to be hired (indexes into the hiring pool). */
  candidates: number[];
  lessons: { on: boolean; index: number };
  stats: Stats;
  /**
   * What people remember about us, as counters and months: "patrolman.paid" (envelopes taken),
   * "patrolman.scared", "patrolman.complained", "patrolman.beaten", "patrolman.quiet" (no visits before this
   * month), "reporter.paid", "reporter.burned", "captain.hostile" (won't take money before this month),
   * "trouble:<person id>" (moves against us), "hurt:<target id>" (worst we did: 1 warned, 2 roughed up) and
   * "grudge:<building id>" (the month we roughed its owner up). Cards read these to come back different.
   */
  memory: Record<string, number>;
  /** The patrolman, the beat cop, the captain and the reporter (target ids "fig:<role>"). */
  figures: Figure[];
  /** Civic places: fixed lots nobody can buy, sign up or fit out, each with its own use. */
  places: Place[];
  /** A truce with Calloway over one block, until the start of a month: neither side leans on the other's doors there. */
  truce: { block: string; until: number } | null;
  /** The boss's desk: what last month left to deal with (rebuilt at each month end). */
  notices: Notice[];
  /** Last month's briefing (null before the first month ends), and the last few months in numbers. */
  briefing: Briefing | null;
  history: MonthSummary[];
  /** Why fear and goodwill moved since the month began (cleared when the next month starts). */
  moodLog: { block: string; family: FamilyId; dial: 'fear' | 'goodwill'; label: string; amount: number }[];
  /** Heat on each city block, by block id: police on the beat, shared by everyone with business there. */
  blockHeat: Record<string, number>;
  /** Why each block's heat moved since the month began (cleared when the next month starts). */
  blockHeatLog: { block: string; label: string; amount: number; family: FamilyId | null }[];
}
