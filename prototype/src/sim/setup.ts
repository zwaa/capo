import { chance, int, pick, shuffle } from './rng';
import type { RngHolder } from './rng';
import type { Branch, Building, FamilyId, GameState, Hood, Job, JobKind, Person, Place, PlaceKind, Posture, Racket, Trait } from './types';
import { BLOCK_H, BLOCK_W, BRANCHES, LIKED_MOOD, LT_CUT, STREET_NAMES, WARD_BLOCKS, allBlocks, dist, moodOf } from './util';

/** Four wards, two by two, each three blocks a side: roads every 4 tiles across and every 3 down. */
export const WIDTH = 24;
export const HEIGHT = 18;
/** Shops are this share of the lots; the rest are homes. */
const SHOP_SHARE = 0.4;
/** Calloway's established outfit: shops and homes paying him around his HQ at the start. */
const RIVAL_SHOPS = 10;
/** Hollis's smaller, newer outfit in the Fourth Ward. */
const HOLLIS_SHOPS = 6;

/** The civic places and where they stand (the nearest lot to each spot). City Hall and the courts sit by the river at the middle. */
const PLACES: { kind: PlaceKind; name: string; at: [number, number] }[] = [
  { kind: 'cityhall', name: 'City Hall', at: [10, 7] },
  { kind: 'courthouse', name: 'the County Courthouse', at: [13, 7] },
  { kind: 'precinct', name: 'Police Headquarters', at: [14, 10] },
  { kind: 'newspaper', name: 'the Evening Ledger building', at: [10, 4] },
  { kind: 'station', name: 'the First Ward station house', at: [3, 7] },
  { kind: 'station', name: 'the Second Ward station house', at: [21, 7] },
  { kind: 'station', name: 'the Third Ward station house', at: [3, 14] },
  { kind: 'station', name: 'the Fourth Ward station house', at: [21, 16] },
  { kind: 'church', name: "St. Brendan's", at: [6, 13] },
  { kind: 'hospital', name: 'Mercy Hospital', at: [17, 10] },
  { kind: 'docks', name: 'the West Docks', at: [2, 10] },
  { kind: 'docks', name: 'the East Docks', at: [22, 11] },
  { kind: 'gym', name: "Kid Delaney's Gym", at: [14, 16] },
  { kind: 'railyard', name: 'the Lowell Street rail yard', at: [23, 4] },
];

export const STREETS = STREET_NAMES;

const FRONTS: { front: string; suits: Racket }[] = [
  { front: 'Café', suits: 'speakeasy' },
  { front: 'Bakery', suits: 'speakeasy' },
  { front: 'Drugstore', suits: 'speakeasy' },
  { front: 'Dance Hall', suits: 'speakeasy' },
  { front: 'Florist', suits: 'speakeasy' },
  { front: 'Social Club', suits: 'speakeasy' },
  { front: 'Barber Shop', suits: 'gambling' },
  { front: 'Cigar Store', suits: 'gambling' },
  { front: 'Pool Hall', suits: 'gambling' },
  { front: 'Newsstand', suits: 'gambling' },
  { front: 'Tailor', suits: 'gambling' },
  { front: 'Bowling Alley', suits: 'gambling' },
  { front: 'Laundry', suits: 'still' },
  { front: 'Garage', suits: 'still' },
  { front: 'Funeral Parlor', suits: 'still' },
  { front: 'Warehouse', suits: 'still' },
  { front: 'Ice House', suits: 'still' },
  { front: 'Hardware Store', suits: 'gambling' },
  { front: 'Diner', suits: 'speakeasy' },
  { front: 'Cooperage', suits: 'still' },
];

const HOMES = ['Tenement', 'Rowhouses', 'Boarding House', 'Walk-up', 'Tenement'];

/** Nobody feels anything about anybody yet. */
const calm = () => ({ player: { fear: 0, goodwill: 0 }, rival: { fear: 0, goodwill: 0 }, hollis: { fear: 0, goodwill: 0 } });

/** Surnames for the police, and names for the Evening Ledger's crime reporter: a new set each run. */
export const OFFICIAL_NAMES = [
  'Kearney',
  'Dunne',
  'Hollis',
  'Sullivan',
  'Brady',
  'Moran',
  'Keogh',
  'Garrity',
  'Feeney',
  'Halloran',
  'Quill',
  'Mulcahy',
];
export const REPORTERS = ['Walt Emery', 'Harriet Vance', 'Leo Marsh', 'Nell Corrigan', 'Arthur Penn', 'Dot Whitlock'];

const SURNAMES = [
  'Novak',
  'Rosa',
  'Fenwick',
  'Albrecht',
  'Costa',
  'Kaminski',
  'Lindqvist',
  'Moretti',
  'Okafor',
  'Pruitt',
  'Quinlan',
  'Sorensen',
  'Tedesco',
  'Vance',
  'Weiss',
  'Zielinski',
  'Brandt',
  'Healy',
  'Ivanov',
  'Murphy',
];

// ---------------------------------------------------------------- hood names

const FIRST = [
  'Tony',
  'Vinnie',
  'Joey',
  'Paulie',
  'Sammy',
  'Mo',
  'Izzy',
  'Patsy',
  'Augie',
  'Dom',
  'Gus',
  'Hymie',
  'Rocco',
  'Sid',
  'Carmine',
  'Mae',
  'Dot',
  'Lil',
  'Kitty',
  'Red',
  'Mikey',
  'Charlie',
  'Willie',
  'Jack',
  'Danny',
  'Abe',
  'Nate',
  'Ruby',
  'Pearl',
  'Stan',
  'Walt',
  'Otto',
  'Pete',
  'Al',
  'Bruno',
  'Enzo',
  'Harry',
  'Max',
  'Rose',
  'Nell',
  'Jimmy',
  'Phil',
  'Lenny',
  'Marty',
  'Sol',
];
const LAST = [
  'Caruso',
  'Lombardi',
  'Esposito',
  'Kelly',
  'Gallagher',
  'Rourke',
  'Shapiro',
  'Goldberg',
  'Nowak',
  'Petrov',
  'Rizzo',
  'Ferraro',
  'Donnelly',
  'Sweeney',
  'Abramowitz',
  'Mancini',
  'Greco',
  'Levine',
  'Hart',
  'Boyle',
  'Murray',
  'Szabo',
  'Horvat',
  'Dunn',
  'Costello',
  'Fiore',
  'Brennan',
  'Walsh',
  'Katz',
  'Lindgren',
  'Bauer',
  'Vitale',
  'Romano',
  'Feeney',
  'Klein',
  'Sokol',
];
export const NICKS = [
  'Two Times',
  'the Ear',
  'Shoes',
  'Lefty',
  'Specs',
  'Bananas',
  'Ice',
  'the Kid',
  'Moon',
  'Dimes',
  'the Barber',
  'Spats',
  'Sugar',
  'Mumbles',
  'Feathers',
  'the Mule',
  'Cheese',
  'Pockets',
  'Sunday',
  'Peanuts',
  'the Priest',
  'Gloves',
  'Socks',
  'Whispers',
  'Blue',
  'Tick-Tock',
  'Fingers',
  'the Hat',
  'Lucky',
  'Doc',
];
const BIOS = [
  'Drove a milk wagon until the horse died.',
  "Did two years upstate. Won't say what for.",
  'Ex-prizefighter. Lost more than he won, but never quietly.',
  'Ran numbers for a candy store at fourteen.',
  'Back from France with a medal and no job.',
  'Tended bar down at the docks for six years.',
  "A cousin of somebody's cousin. Everyone is, round here.",
  'Fired from the railroad for "too much initiative".',
  'Knows every alley between Kessler Street and the river.',
  'Can talk a shopkeeper into anything, including trouble.',
  'Quiet. Too quiet, the others say.',
  'Kept books for a bookie who is no longer with us.',
  'Used to deliver ice. Still has the shoulders for it.',
  'Ran a crap game in a church basement. The priest took a cut.',
  'Left the police force "by mutual agreement".',
  'Played piano in a dance hall until the dance hall burned.',
];
const HOOD_TRAITS: Trait[] = ['hothead', 'greedy', 'cautious', 'ambitious', 'oldworld', 'loyal', 'looselips'];

/** A fresh hood off the street. Quality goes up with a recruiter. */
export function makeHood(h: RngHolder, id: string, family: FamilyId, under: string, quality = 0): Hood {
  const st = [int(h, 2, 5), int(h, 2, 5), int(h, 2, 5), int(h, 2, 5)].map((v) => Math.min(9, v + quality));
  // Everyone is good at something.
  const k = int(h, 0, 3);
  st[k] = Math.min(9, st[k] + int(h, 1, 3));
  return {
    id,
    name: `${pick(h, FIRST)} ${pick(h, LAST)}`,
    nickname: chance(h, 0.45) ? pick(h, NICKS) : '',
    family,
    under,
    muscle: st[0],
    brains: st[1],
    nerve: st[2],
    charm: st[3],
    traits: chance(h, 0.45) ? [pick(h, HOOD_TRAITS)] : [],
    loyalty: int(h, 45, 70),
    xp: int(h, 0, 1),
    status: 'active',
    recover: 0,
    bio: pick(h, BIOS),
  };
}

/**
 * Notable hoods: experienced, strong-willed, lieutenant material. The first
 * three turn up through the lessons; the rest can appear in the hiring hall.
 */
export const POOL: { name: string; nickname: string; s: [number, number, number, number]; traits: Trait[]; pitch: string }[] = [
  {
    name: 'Sal Benedetto',
    nickname: 'the Torch',
    s: [7, 3, 8, 3],
    traits: ['hothead', 'greedy'],
    pitch: 'Ran collections for your uncle. Good with his hands. Too good, some say.',
  },
  {
    name: 'Rosa Marchetti',
    nickname: 'Velvet',
    s: [4, 6, 6, 8],
    traits: ['ambitious', 'oldworld'],
    pitch: 'Ran the bar at the Orchard Avenue social club for ten years. Knows everyone, remembers everything.',
  },
  {
    name: 'Mickey Doyle',
    nickname: 'Ledger',
    s: [4, 8, 4, 6],
    traits: ['cautious', 'loyal'],
    pitch: 'An ex-clerk at the precinct house. Knows which captain takes what.',
  },
  { name: 'Lou Fenwick', nickname: 'the Ox', s: [8, 2, 6, 3], traits: ['loyal'], pitch: 'Strong, steady, not much for conversation.' },
  {
    name: 'Tommy Quinlan',
    nickname: 'Silk',
    s: [3, 6, 5, 8],
    traits: ['greedy', 'ambitious'],
    pitch: 'Could sell a stove in July. Watch your wallet.',
  },
  {
    name: 'Ada Kaminski',
    nickname: 'Ledgers',
    s: [3, 9, 4, 5],
    traits: ['cautious'],
    pitch: 'Ran the numbers for the Polish club. Never wrote anything down.',
  },
  {
    name: 'Joe Tedesco',
    nickname: 'Matches',
    s: [6, 4, 8, 3],
    traits: ['hothead', 'looselips'],
    pitch: 'Fearless. Also talks in his sleep, and when awake.',
  },
  {
    name: 'Irving Weiss',
    nickname: 'the Professor',
    s: [2, 8, 4, 7],
    traits: ['oldworld', 'loyal'],
    pitch: 'A former schoolteacher with debts and a gift for figures.',
  },
];

export function notableHood(i: number, id: string, family: FamilyId, under: string): Hood {
  const r = POOL[i];
  return {
    id,
    name: r.name,
    nickname: r.nickname,
    family,
    under,
    muscle: r.s[0],
    brains: r.s[1],
    nerve: r.s[2],
    charm: r.s[3],
    traits: [...r.traits],
    loyalty: 60,
    xp: 5,
    status: 'active',
    recover: 0,
    bio: r.pitch,
  };
}

export const isLot = (x: number, y: number) => x % 4 !== 0 && y % 3 !== 0;
export const streetOf = (b: { y: number }) => STREETS[Math.floor(b.y / BLOCK_H) % STREETS.length];

export function blankJob(id: string, kind: JobKind, target: string | null = null, posture: Posture = 'firm'): Job {
  return {
    id,
    kind,
    target,
    posture,
    need: 0,
    hoods: 0,
    squad: [],
    car: false,
    stalled: null,
    progress: 0,
    days: 0,
    done: false,
    x: 0,
    y: 0,
    checked: false,
  };
}

export function makePerson(
  id: string,
  family: FamilyId,
  role: 'boss' | 'lt',
  name: string,
  nickname: string,
  s: [number, number, number, number],
  traits: Trait[],
  at: { x: number; y: number },
): Person {
  return {
    id,
    name,
    nickname,
    family,
    role,
    muscle: s[0],
    brains: s[1],
    nerve: s[2],
    charm: s[3],
    traits,
    loyalty: role === 'boss' ? 100 : 60,
    ambition: role === 'boss' ? 0 : 25,
    authority: 60,
    cut: role === 'boss' ? 0 : LT_CUT,
    status: 'active',
    recover: 0,
    x: at.x,
    y: at.y,
    homeX: at.x,
    homeY: at.y,
    jobs: [],
    pending: null,
    demand: null,
    ownBuilding: null,
    idle: 'rest',
    plotting: false,
    wins: 0,
  };
}

/** Three hoods looking for work this month (four with a recruiter, and better). */
export function freshMarket(s: GameState): void {
  const good = s.families.player.specialists.includes('recruiter');
  // Blocks that like us send their sons: one liked block, one more hood; two, better ones.
  const liked = allBlocks(s).filter((id) => moodOf(s, 'player', id).goodwill >= LIKED_MOOD).length;
  const n = (good ? 4 : 3) + (liked >= 1 ? 1 : 0);
  const bonus = (good ? 1 : 0) + (liked >= 2 ? 1 : 0);
  s.market = [];
  for (let i = 0; i < n; i++) s.market.push(makeHood(s, `h${s.nextId++}`, 'player', '', bonus));
  // Now and then a notable turns up (when lessons aren't handing them out).
  if (!s.lessons.on && chance(s, 0.2)) {
    const free = POOL.map((_, i) => i).filter(
      (i) => !s.hoods.some((h) => h.name === POOL[i].name) && !s.people.some((p) => p.name === POOL[i].name),
    );
    if (free.length) s.market.push(notableHood(pick(s, free), `h${s.nextId++}`, 'player', ''));
  }
}

const allTo = (id: string) => Object.fromEntries(BRANCHES.map((b) => [b.id, id])) as Record<Branch, string>;

export function newGame(seed: number, bossName = 'Nico Russo'): GameState {
  const h = { rng: seed | 0 };
  let nextId = 1;
  const lots: { x: number; y: number }[] = [];
  for (let y = 0; y < HEIGHT; y++) for (let x = 0; x < WIDTH; x++) if (isLot(x, y)) lots.push({ x, y });
  // The civic places take their lots first; nobody can buy or sign them up.
  const places: Place[] = PLACES.map((c, i) => {
    const spot = { x: c.at[0], y: c.at[1] };
    const lot = [...lots].sort((a, b) => dist(a, spot) - dist(b, spot) || a.x - b.x || a.y - b.y)[0];
    lots.splice(lots.indexOf(lot), 1);
    return { id: `c${i}`, kind: c.kind, name: c.name, x: lot.x, y: lot.y };
  });
  shuffle(h, lots);
  const fronts = shuffle(h, [...FRONTS]);
  const names = shuffle(h, [...SURNAMES]);

  // Names and fronts come round again in a big city: pair them so no two shops share both.
  const shops = Math.round(lots.length * SHOP_SHARE);
  const front = (i: number) => fronts[i % fronts.length];
  const owner = (i: number) => names[(i + Math.floor(i / fronts.length)) % names.length];
  const buildings: Building[] = lots.slice(0, shops).map((p, i) => ({
    id: `b${i}`,
    kind: 'shop' as const,
    name: `${owner(i)}'s ${front(i).front}`,
    front: front(i).front,
    suits: front(i).suits,
    x: p.x,
    y: p.y,
    protection: int(h, 5, 10) * 5,
    protectedBy: null,
    owner: null,
    racket: null,
    telephone: false,
    raided: false,
    uncollected: 0,
    took: 0,
    tally: 0,
    refused: false,
    feel: calm(),
  }));

  // The boss starts in a rented room in the middle of the First Ward (north-west); Calloway's
  // outfit is established around his warehouse in the Second (north-east), next door.
  const ward = (wx: number, wy: number) => ({
    x: Math.round((wx + 0.5) * WARD_BLOCKS * BLOCK_W),
    y: Math.round((wy + 0.5) * WARD_BLOCKS * BLOCK_H),
  });
  const free = lots.slice(shops).sort((a, b) => dist(a, ward(0, 0)) - dist(b, ward(0, 0)) || a.x - b.x || a.y - b.y);
  const home = free[0];
  const east = [...buildings].sort((a, b) => dist(a, ward(1, 0)) - dist(b, ward(1, 0)) || a.id.localeCompare(b.id));
  const hq = east[0];
  Object.assign(hq, { name: 'Calloway Freight', front: 'Warehouse', suits: 'still', owner: 'rival', racket: 'still', telephone: true });
  const bar = east.find((b) => b !== hq && b.suits === 'speakeasy') ?? east[1];
  Object.assign(bar, { owner: 'rival', racket: 'speakeasy', telephone: true });
  const den = east.find((b) => b !== hq && b !== bar && b.suits === 'gambling') ?? east[2];
  Object.assign(den, { owner: 'rival', racket: 'gambling' });
  for (const b of east.filter((b) => !b.owner).slice(0, RIVAL_SHOPS)) b.protectedBy = 'rival';
  // Ned Hollis runs numbers out of a laundry in the Fourth (south-east): smaller and newer than Calloway, and smoother.
  const south = buildings
    .filter((b) => !b.owner && !b.protectedBy)
    .sort((a, b) => dist(a, ward(1, 1)) - dist(b, ward(1, 1)) || a.id.localeCompare(b.id));
  const lhq = south.find((b) => b.suits === 'gambling') ?? south[0];
  Object.assign(lhq, { name: 'Hollis Laundry', front: 'Laundry', suits: 'gambling', owner: 'hollis', racket: 'gambling', telephone: true });
  const lbar = south.find((b) => b !== lhq && b.suits === 'speakeasy') ?? south[1];
  Object.assign(lbar, { owner: 'hollis', racket: 'speakeasy' });
  for (const b of south.filter((b) => !b.owner).slice(0, HOLLIS_SHOPS)) b.protectedBy = 'hollis';

  // Every other lot is a home: tenements and rowhouses. They pay a little protection each,
  // and the rivals already collect from the ones on their doorsteps.
  const held = buildings.filter((b) => b.owner || b.protectedBy);
  const doorstep = (p: { x: number; y: number }) => {
    const by = held.find((b) => dist(b, p) <= 1);
    return by ? (by.owner ?? by.protectedBy) : null;
  };
  free.forEach((p, i) => {
    const front = pick(h, HOMES);
    buildings.push({
      id: `r${i}`,
      kind: 'home',
      name: `${front} at ${int(h, 2, 60) * 2} ${streetOf(p)}`,
      front,
      suits: 'speakeasy',
      x: p.x,
      y: p.y,
      protection: int(h, 1, 3) * 2 + 1,
      protectedBy: p !== home ? doorstep(p) : null,
      owner: null,
      racket: null,
      telephone: false,
      raided: false,
      uncollected: 0,
      took: 0,
      tally: 0,
      refused: false,
      feel: calm(),
    });
  });

  const boss = makePerson('boss', 'player', 'boss', bossName, 'the Nephew', [5, 5, 5, 5], [], home);
  const rboss = makePerson('calloway', 'rival', 'boss', 'Jim Calloway', 'Big Jim', [6, 6, 6, 5], ['oldworld'], hq);
  const dutch = makePerson('dutch', 'rival', 'lt', 'Dutch Brennan', 'Knuckles', [8, 3, 7, 2], ['hothead'], hq);
  const eddie = makePerson('eddie', 'rival', 'lt', 'Eddie Malloy', 'Ten Cents', [4, 6, 4, 6], ['greedy', 'looselips'], bar);
  const frankie = makePerson('frankie', 'rival', 'lt', 'Frankie Kowalski', 'Chops', [6, 5, 5, 4], ['ambitious'], den);
  const hollis = makePerson('hollis', 'hollis', 'boss', 'Ned Hollis', 'the Deacon', [4, 7, 5, 7], ['cautious'], lhq);
  const otto = makePerson('otto', 'hollis', 'lt', 'Otto Brandt', 'the Ox', [8, 3, 6, 3], [], lhq);
  const mae = makePerson('mae', 'hollis', 'lt', 'Mae Dunning', 'Ledger', [3, 7, 4, 6], ['ambitious'], lbar);
  for (const p of [dutch, eddie, frankie, otto, mae]) {
    p.loyalty = 55;
    p.ambition = 35;
  }

  // Your two cousins. They've done a bit of work for Aldo.
  const vito: Hood = {
    id: `h${nextId++}`,
    name: 'Vito Russo',
    nickname: 'Shoes',
    family: 'player',
    under: 'boss',
    muscle: 6,
    brains: 3,
    nerve: 5,
    charm: 3,
    traits: ['hothead'],
    loyalty: 75,
    xp: 2,
    status: 'active',
    recover: 0,
    bio: 'Your cousin. Shined shoes outside the courthouse; knows every cop by his feet.',
  };
  const carlo: Hood = {
    id: `h${nextId++}`,
    name: 'Carlo Russo',
    nickname: '',
    family: 'player',
    under: 'boss',
    muscle: 3,
    brains: 5,
    nerve: 4,
    charm: 6,
    traits: ['loyal'],
    loyalty: 80,
    xp: 2,
    status: 'active',
    recover: 0,
    bio: 'Your other cousin. Sold insurance, the legal kind, until nobody bought it.',
  };
  // Calloway's men: an established outfit with seasoned crews.
  const hoods: Hood[] = [vito, carlo];
  for (const [under, n] of [
    ['calloway', 2],
    ['dutch', 4],
    ['eddie', 3],
    ['frankie', 3],
    ['hollis', 1],
    ['otto', 3],
    ['mae', 2],
  ] as const) {
    const fam = under === 'hollis' || under === 'otto' || under === 'mae' ? 'hollis' : 'rival';
    for (let i = 0; i < n; i++) {
      const x = makeHood(h, `h${nextId++}`, fam, under, under === 'dutch' || under === 'otto' ? 1 : 0);
      x.xp = int(h, 1, 3);
      hoods.push(x);
    }
  }

  const rivalBranches = allTo('calloway');
  rivalBranches.protection = 'dutch';
  rivalBranches.enforcement = 'dutch';
  rivalBranches.speakeasies = 'eddie';
  rivalBranches.gambling = 'eddie';
  rivalBranches.bootlegging = 'eddie';
  rivalBranches.acquisitions = 'frankie';
  rivalBranches.fronts = 'frankie';
  const hollisBranches = allTo('hollis');
  hollisBranches.protection = 'otto';
  hollisBranches.enforcement = 'otto';
  hollisBranches.acquisitions = 'mae';
  hollisBranches.fronts = 'mae';
  hollisBranches.speakeasies = 'mae';

  const state: GameState = {
    seed,
    rng: h.rng,
    month: 0,
    lastMonth: 5,
    width: WIDTH,
    height: HEIGHT,
    buildings,
    people: [boss, rboss, dutch, eddie, frankie, hollis, otto, mae],
    hoods,
    market: [],
    families: {
      player: {
        id: 'player',
        name: 'The Russo Family',
        short: 'Russo',
        bossId: 'boss',
        cash: 300,
        heat: 0,
        heatLog: [],
        stances: {},
        ledger: [],
        weekEnds: [],
        actions: 2,
        actionDebt: 0,
        branches: allTo('boss'),
        guns: 2,
        cars: 0,
        liquor: 0,
        specialists: [],
        captain: false,
        grudge: false,
        provoked: 0,
        notice: false,
      },
      rival: {
        id: 'rival',
        name: 'The Calloway Outfit',
        short: 'Calloway',
        bossId: 'calloway',
        cash: 1500,
        heat: 15,
        heatLog: [],
        stances: {},
        ledger: [],
        weekEnds: [],
        actions: 2,
        actionDebt: 0,
        branches: rivalBranches,
        guns: 14,
        cars: 2,
        liquor: 20,
        specialists: ['armourer'],
        captain: false,
        grudge: false,
        provoked: 0,
        notice: false,
      },
      hollis: {
        id: 'hollis',
        name: 'The Hollis Gang',
        short: 'Hollis',
        bossId: 'hollis',
        cash: 1000,
        heat: 10,
        heatLog: [],
        stances: {},
        ledger: [],
        weekEnds: [],
        actions: 2,
        actionDebt: 0,
        branches: hollisBranches,
        guns: 8,
        cars: 1,
        liquor: 10,
        specialists: [],
        captain: false,
        grudge: false,
        provoked: 0,
        notice: false,
      },
    },
    news: [
      {
        headline: 'ALDO RUSSO GETS FIVE YEARS; CAFÉ SEIZED',
        body:
          'Café owner Aldo Russo was sentenced yesterday on charges the court described as "too numerous to read aloud before lunch." ' +
          `Police padlocked the café. His nephew, ${bossName}, was seen leaving with his cousins Vito and Carlo, a suitcase and, witnesses say, "a look."`,
        weight: 10,
      },
      {
        headline: 'CALLOWAY: "THE WARD IS QUIET, AND I LIKE IT QUIET"',
        body: 'Freight man Jim Calloway, whose trucks are rarely inspected, told reporters the east end has "never been more orderly." The west end, he added, "is nobody\'s problem."',
        weight: 6,
      },
      {
        headline: 'DEACON HOLLIS OPENS SECOND LAUNDRY',
        body: 'Ned Hollis, whose Fourth Ward laundry is said to do "a remarkable trade in shirts with numbers on the collar," opened a second shop this week. Asked about the competition, he said he prays for them.',
        weight: 5,
      },
    ],
    wire: [],
    run: null,
    over: null,
    nextId,
    candidates: [],
    lessons: { on: true, index: 0 },
    blockHeat: {},
    blockHeatLog: [],
    notices: [],
    truce: null,
    memory: {},
    figures: [
      { role: 'patrolman', name: `Patrolman ${pick(h, OFFICIAL_NAMES)}`, status: 'active', recover: 0 },
      { role: 'beatcop', name: `Officer ${pick(h, OFFICIAL_NAMES)}`, status: 'active', recover: 0 },
      { role: 'captain', name: `Captain ${pick(h, OFFICIAL_NAMES)}`, status: 'active', recover: 0 },
      { role: 'reporter', name: pick(h, REPORTERS), status: 'active', recover: 0 },
    ],
    briefing: null,
    places,
    history: [],
    moodLog: [],
    stats: { fights: 0, changes: 0, demandsSeen: 0, raids: 0 },
  };
  return state;
}
