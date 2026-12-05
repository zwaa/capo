// The ward at night. Plain grid for the vertical slice (isometric comes later),
// but it should already read like a city after dark:
//  - Roads are dark asphalt with lane markings; blocks are pavement with kerbs.
//  - Shops have a lit shopfront; every other lot on a block is a home (tenements, rowhouses).
//  - Turf is tinted ground in the family colour, outlined at its edge.
//    A solid border means the family owns the building; a flag means it pays them protection
//    (homes pay too, and fly a smaller flag).
//  - A block picked for orders, or with a block sign-up on it, is framed with a dashed line.
//  - Map modes put one question on the map at a time: Turf (who holds what), Wealth (where the
//    money is, as a glow), Income (what each of our places paid last month) and Reach (where
//    sign-ups come easy).
//  - The streets are alive while the week plays: hoods walk the roads as small figures in hats (a
//    squad in a loose file, a collector door to door, guards pacing), with passers-by and cars as
//    scenery. All drawn from the game state; nothing here changes the game.
//  - Who holds what is public knowledge. Fog of war (a light hatch) only hides people:
//    rival lieutenants, crews out on jobs and guards.

import { isLot } from '../sim/setup';
import type { Building, FamilyId, GameState, Mood, Notice, Person, Place, PlaceKind } from '../sim/types';
import {
  LEGIT_TRADE,
  SLOW_HEAT,
  allBlocks,
  blockBuildings,
  moodOf,
  onTurf,
  wealth,
  BLOCK_H,
  BLOCK_W,
  JOBS,
  PATROL_REACH,
  blockCentre,
  blockXY,
  building,
  dist,
  holder,
  idleHoods,
  isBlockId,
  person,
  protectedBy,
  seenTile,
  turfAt,
  visible,
  RIVALS,
  isBridge,
  isRiver,
  WARD_BLOCKS,
  wardName,
  wardOf,
} from '../sim/util';

const C = {
  night: '#0b0e12',
  road: '#101318',
  roadLine: 'rgba(214, 200, 160, 0.28)',
  pavement: '#2a2f37',
  kerb: '#4a505a',
  brick: '#3b2d29',
  roof: '#251c19',
  homeWindow: 'rgba(240, 200, 120, 0.45)',
  shop: '#46505f',
  shopSign: '#8b93a0',
  glass: 'rgba(240, 200, 120, 0.55)',
  lamp: '#e3a23b',
  ourFill: '#6a4a1a',
  ourTurf: 'rgba(227, 162, 59, 0.16)',
  steel: '#5f9fb8',
  theirFill: '#244d60',
  theirTurf: 'rgba(95, 159, 184, 0.18)',
  plum: '#b48ab0',
  water: '#1b3f5c',
  ripple: 'rgba(170, 205, 230, 0.32)',
  rail: '#6b6f76',
  stone: '#55524c',
  stoneLight: '#7a756c',
  wood: '#4a3b2c',
  plumFill: '#4a2d48',
  plumTurf: 'rgba(180, 138, 176, 0.18)',
  ink: '#e6e1d6',
  dim: '#8d95a1',
  blood: '#c4473a',
  fog: 'rgba(5, 7, 10, 0.3)',
  hatch: 'rgba(160, 170, 185, 0.16)',
};

/** The sign over a civic building's door, close up. */
const PLACE_SIGN: Record<PlaceKind, string> = {
  precinct: 'POLICE HQ',
  station: 'STATION',
  courthouse: 'COURT',
  cityhall: 'CITY HALL',
  newspaper: 'LEDGER',
  church: 'CHURCH',
  hospital: 'HOSPITAL',
  docks: 'DOCKS',
  gym: 'GYM',
  railyard: 'RAIL YARD',
};

const famColour = (f: FamilyId) => (f === 'player' ? C.lamp : f === 'hollis' ? C.plum : C.steel);
const famTurf = (f: FamilyId) => (f === 'player' ? C.ourTurf : f === 'hollis' ? C.plumTurf : C.theirTurf);
const famFill = (f: FamilyId) => (f === 'player' ? C.ourFill : f === 'hollis' ? C.plumFill : C.theirFill);

export type MapMode = 'turf' | 'wealth' | 'income' | 'heat' | 'mood' | 'reach';

/** The map modes, in switcher order, with what each one's legend says. */
export const MAP_MODES: { id: MapMode; label: string; key: string }[] = [
  {
    id: 'turf',
    label: 'Turf',
    key: 'Click a shop or home for orders, for it or its whole block · Tinted ground: turf · Border: owned · Flag: pays protection · Hatched: out of sight · S speakeasy · G gambling · D still · ■ telephone',
  },
  {
    id: 'wealth',
    label: 'Wealth',
    key: 'How rich each block is, whoever holds it: back rooms count most, homes least',
  },
  {
    id: 'income',
    label: 'Income',
    key: 'What our places in each block took last month · Red: came up short (nobody collected, nobody ran the back room, or raided) · Grey "new": nothing due yet · Click a block for its books',
  },
  {
    id: 'heat',
    label: 'Heat',
    key: 'Police on each block, whoever brought them: hot blocks mean raids on rackets there, and from 40 every job there takes a day longer · HQ: heat about the family itself · Click a block for why',
  },
  {
    id: 'mood',
    label: 'Mood',
    key: "How each block feels about us: fear and goodwill, 30 or more counts · Close up: our numbers, and the strongest rival's in its colour · Click a block for both, its history and our stance",
  },
  {
    id: 'reach',
    label: 'Reach',
    key: "Lit: next to our turf, where sign-ups are easier and quicker · Blue or plum: next to Calloway's or Hollis's · Dark and hatched: out of our sight",
  },
];

/** How notices are marked: worst first. */
export const NOTICE_COLOUR: Record<Notice['level'], string> = { alarm: '#c4473a', warn: '#d9a95a', info: '#5f9fb8' };
const NOTICE_RANK: Record<Notice['level'], number> = { alarm: 0, warn: 1, info: 2 };

/** A stepped colour scale: a block takes the colour of the highest step its total reaches. */
export interface Step {
  from: number;
  label: string;
  colour: string;
}
const step = (scale: Step[], n: number): Step => [...scale].reverse().find((x) => n >= x.from) ?? scale[0];

/** How rich a block is, all of it, whoever holds it (a block of homes alone stays in the bottom step). */
export const WEALTH_SCALE: Step[] = [
  { from: 0, label: 'Poor', colour: 'rgb(32, 38, 46)' },
  { from: 250, label: 'Getting by', colour: 'rgb(38, 66, 50)' },
  { from: 500, label: 'Comfortable', colour: 'rgb(46, 96, 58)' },
  { from: 800, label: 'Well off', colour: 'rgb(74, 138, 74)' },
  { from: 1200, label: 'Rich', colour: 'rgb(132, 184, 96)' },
];
/** Police on a block. Its "Hot" step starts where jobs slow down. */
export const HEAT_SCALE: Step[] = [
  { from: 0, label: 'Quiet', colour: 'rgb(30, 36, 44)' },
  { from: 10, label: 'Watched', colour: 'rgb(78, 52, 42)' },
  { from: 25, label: 'Warm', colour: 'rgb(122, 58, 42)' },
  { from: SLOW_HEAT, label: 'Hot: jobs slower', colour: 'rgb(170, 66, 46)' },
  { from: 65, label: 'Crawling with cops', colour: 'rgb(222, 86, 56)' },
];
/** How a block feels about us: the four corners of fear and goodwill, and "known" in between. */
export const MOOD_SCALE: Step[] = [
  { from: 0, label: 'Strangers', colour: 'rgb(28, 32, 40)' },
  { from: 1, label: 'Known', colour: 'rgb(58, 64, 76)' },
  { from: 2, label: 'Liked', colour: 'rgb(50, 112, 78)' },
  { from: 3, label: 'Feared', colour: 'rgb(116, 50, 92)' },
  { from: 4, label: 'Respected', colour: 'rgb(196, 150, 62)' },
];
/** A dial at least this high counts on the Mood map. */
export const MOOD_COUNTS = 30;
export function moodStep(m: Mood): Step {
  const fear = m.fear >= MOOD_COUNTS;
  const liked = m.goodwill >= MOOD_COUNTS;
  return MOOD_SCALE[fear && liked ? 4 : fear ? 3 : liked ? 2 : Math.max(m.fear, m.goodwill) >= 10 ? 1 : 0];
}
/** What our places in a block took last month. */
export const INCOME_SCALE: Step[] = [
  { from: 0, label: '$0', colour: 'rgb(92, 36, 30)' },
  { from: 1, label: 'Under $200', colour: 'rgb(70, 52, 24)' },
  { from: 200, label: '$200+', colour: 'rgb(112, 78, 26)' },
  { from: 500, label: '$500+', colour: 'rgb(166, 112, 34)' },
  { from: 1000, label: '$1,000+', colour: 'rgb(227, 162, 59)' },
];
/** Blocks where we hold nothing, and blocks where all we hold was signed up this month. */
const INCOME_NONE = 'rgb(20, 24, 30)';
const INCOME_NEW = 'rgb(44, 49, 58)';

/** Tiles at least this many pixels wide have room for each place's own figure on the Income map. */
const DETAIL_TILE = 40;

/**
 * Why one of ours brought in less than it should have last month, or null if it did its job.
 * Owned places always make their legit trade, so a bar or den that made only that wasn't run.
 */
export function shortfall(b: Building): string | null {
  if (!b.owner) return b.uncollected > 0 ? 'nobody went round to collect' : null;
  if (b.raided) return 'shut by a raid';
  if ((b.racket === 'speakeasy' || b.racket === 'gambling') && b.took <= LEGIT_TRADE) return 'back room shut: nobody ran it';
  return null;
}

/** How one of our places reads on the Income map, and in the block's breakdown. */
export function incomeLabel(b: Building): { text: string; kind: 'paid' | 'short' | 'new' | 'still' } {
  if (shortfall(b)) return { text: `$${b.took}`, kind: 'short' };
  if (b.racket === 'still' && b.took <= LEGIT_TRADE) return { text: b.took ? `$${b.took}` : 'still', kind: 'still' };
  if (!b.took) return { text: 'new', kind: 'new' };
  return { text: `$${b.took}`, kind: 'paid' };
}

interface Pos {
  x: number;
  y: number;
}

/** A cheap, stable pseudo-random number in [0, 1) for scenery: the same index gives the same passer-by every frame. */
const hash = (i: number) => {
  const x = Math.sin(i * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
};
/** Roads run along every third row and every fourth column of the grid (see setup.ts). */
const ROAD_ROW = 3;
const ROAD_COL = 4;
/** Scenery, per hundred tiles of map: people out walking, and cars. */
const WALKERS_PER_100 = 7;
const CARS_PER_100 = 2.5;
/** Tiles a second: a stroll, and a car in no hurry. */
const STROLL = 0.22;
const DRIVE = 1.1;
/** Zoom limits, as multiples of the whole-city fit; a fresh map opens with tiles at least this big where it can. */
const MAX_ZOOM = 5;
const OPEN_TILE = 28;
/** A press that moves further than this (CSS pixels) is a drag, not a click. */
const DRAG_SLOP = 5;

export class WardMap {
  private ctx: CanvasRenderingContext2D;
  private tile = 40;
  /** Road routes for the figures walking about, by their ends. */
  private paths = new Map<string, Pos[]>();
  private ox = 0;
  private oy = 0;
  /** The view: how far in (1 fits the whole city) and which tile sits at the middle of it. */
  private zoom = 0;
  private cx = 0;
  private cy = 0;
  private fit = 40;
  /** Pointers held down on the map, for dragging and pinching. */
  private held = new Map<number, { x: number; y: number }>();
  private dragged = false;
  private pinch = 0;
  private prev = new Map<string, Pos>();
  private animStart = 0;
  private animDur = 1;
  private pulse: { at: Pos; until: number } | null = null;
  private flashes: { at: Pos; t: number }[] = [];
  /** Passers-by and traffic stay home when the reader asks for less motion. */
  private still = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  raf = 0;
  showOrders = true;
  private clearTop = 0;
  private clearBottom = 18;
  /** Notices to mark on the map (the UI passes the ones still on the desk, between months). */
  notices: Notice[] = [];
  mode: MapMode = 'turf';
  state: GameState | null = null;
  onHover: (b: Building | null, p: Person | null, px: number, py: number, place?: Place | null) => void = () => {};
  /** A click or tap on the map (b and p are null for an empty spot). */
  onPick: (b: Building | null, p: Person | null, px: number, py: number, place?: Place | null) => void = () => {};
  /** The tile picked for orders, outlined on the map. */
  selected: Pos | null = null;
  /** The block around it, framed. */
  selectedBlock: string | null = null;

  constructor(private canvas: HTMLCanvasElement) {
    this.ctx = canvas.getContext('2d')!;
    new ResizeObserver(() => this.resize()).observe(canvas);
    canvas.addEventListener('mousemove', (e) => {
      const h = this.hit(e);
      if (h) this.onHover(h.b, h.p, h.px, h.py, h.place);
    });
    canvas.addEventListener('mouseleave', () => this.onHover(null, null, 0, 0));
    // A click (or a tap, on touch screens) picks what's there; a drag pans instead.
    canvas.addEventListener('click', (e) => {
      if (this.dragged) return;
      const h = this.hit(e);
      if (h) this.onPick(h.b, h.p, h.px, h.py, h.place);
    });
    canvas.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault();
        const r = canvas.getBoundingClientRect();
        this.zoomAt(Math.exp(-e.deltaY * 0.0015), e.clientX - r.left, e.clientY - r.top);
      },
      { passive: false },
    );
    canvas.addEventListener('pointerdown', (e) => {
      this.held.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (this.held.size === 1) this.dragged = false;
      this.pinch = this.spread();
    });
    canvas.addEventListener('pointermove', (e) => {
      const was = this.held.get(e.pointerId);
      if (!was) return;
      const dx = e.clientX - was.x;
      const dy = e.clientY - was.y;
      if (!this.dragged && Math.hypot(dx, dy) < DRAG_SLOP) return;
      if (!this.dragged) canvas.setPointerCapture(e.pointerId);
      this.dragged = true;
      this.held.set(e.pointerId, { x: e.clientX, y: e.clientY });
      // Two fingers: pinch to zoom about their middle, and pan with them.
      const n = this.held.size;
      if (n === 2) {
        const now = this.spread();
        const r = canvas.getBoundingClientRect();
        const mid = [...this.held.values()].reduce((m, p) => ({ x: m.x + p.x / 2, y: m.y + p.y / 2 }), { x: 0, y: 0 });
        if (this.pinch) this.zoomAt(now / this.pinch, mid.x - r.left, mid.y - r.top);
        this.pinch = now;
      }
      this.panBy(dx / n, dy / n);
    });
    const release = (e: PointerEvent) => {
      this.held.delete(e.pointerId);
      this.pinch = this.spread();
    };
    canvas.addEventListener('pointerup', release);
    canvas.addEventListener('pointercancel', release);
    this.loop = this.loop.bind(this);
    this.raf = requestAnimationFrame(this.loop);
  }

  /** Remember where everyone is before a day ticks, so moves can glide. */
  beginStep(durationMs: number): void {
    if (!this.state) return;
    this.prev.clear();
    for (const p of this.state.people) {
      this.prev.set(p.id, { x: p.x, y: p.y });
      for (const j of p.jobs) this.prev.set(j.id, { x: j.x, y: j.y });
    }
    this.animStart = performance.now();
    // Glide for the whole step: hour after hour, a walk reads as one walk.
    this.animDur = Math.max(1, durationMs);
  }

  focus(at: Pos | null): void {
    this.pulse = at ? { at, until: performance.now() + 4000 } : null;
    if (at) this.show(at);
  }

  flash(at: Pos): void {
    this.flashes.push({ at, t: performance.now() });
  }

  private resize(): void {
    const r = this.canvas.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    this.canvas.width = Math.max(1, Math.round(r.width * dpr));
    this.canvas.height = Math.max(1, Math.round(r.height * dpr));
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.layout();
  }

  /** The space the city is drawn in: the canvas less the overlays above and below. */
  private viewport(): { x: number; y: number; w: number; h: number } {
    const r = this.canvas.getBoundingClientRect();
    const pad = 20;
    // Keep the city clear of the mode switcher above and the legend below, however much they wrap.
    const top = Math.max(pad, this.clearTop + 6);
    const bottom = Math.max(pad, this.clearBottom + 6);
    return { x: pad, y: top, w: Math.max(1, r.width - pad * 2), h: Math.max(1, r.height - top - bottom) };
  }

  /** Work out the tile size and offsets from the zoom and the centre, keeping the city on screen. */
  private layout(): void {
    const s = this.state;
    if (!s) return;
    const v = this.viewport();
    this.fit = Math.max(4, Math.min(v.w / s.width, v.h / s.height));
    if (!this.zoom) {
      // First look: the whole city if it's legible, else in close on the boss's room.
      this.zoom = Math.min(MAX_ZOOM, Math.max(1, OPEN_TILE / this.fit));
      const boss = s.people.find((p) => p.id === s.families.player.bossId);
      this.cx = boss ? boss.homeX + 0.5 : s.width / 2;
      this.cy = boss ? boss.homeY + 0.5 : s.height / 2;
    }
    this.tile = Math.max(4, Math.round(this.fit * this.zoom));
    const T = this.tile;
    // Along each axis: centre the city if it fits, otherwise don't let it slide off.
    const clamp = (c: number, size: number, room: number) =>
      size * T <= room ? size / 2 : Math.min(size - room / 2 / T, Math.max(room / 2 / T, c));
    this.cx = clamp(this.cx, s.width, v.w);
    this.cy = clamp(this.cy, s.height, v.h);
    this.ox = Math.round(v.x + v.w / 2 - this.cx * T);
    this.oy = Math.round(v.y + v.h / 2 - this.cy * T);
  }

  /** Zoom by a factor, keeping the point under (px, py) where it is. */
  zoomAt(factor: number, px?: number, py?: number): void {
    if (!this.state) return;
    const v = this.viewport();
    const x = px ?? v.x + v.w / 2;
    const y = py ?? v.y + v.h / 2;
    const before = { x: (x - this.ox) / this.tile, y: (y - this.oy) / this.tile };
    this.zoom = Math.min(MAX_ZOOM, Math.max(1, (this.zoom || 1) * factor));
    this.layout();
    this.cx += before.x - (x - this.ox) / this.tile;
    this.cy += before.y - (y - this.oy) / this.tile;
    this.layout();
  }

  /** Back out to the whole city. */
  zoomFit(): void {
    this.zoom = 1;
    this.layout();
  }

  private panBy(dx: number, dy: number): void {
    this.cx -= dx / this.tile;
    this.cy -= dy / this.tile;
    this.layout();
  }

  /** Bring a place into view (when zoomed in and it's off screen). */
  show(at: Pos): void {
    const v = this.viewport();
    const X = this.ox + (at.x + 0.5) * this.tile;
    const Y = this.oy + (at.y + 0.5) * this.tile;
    if (X > v.x && X < v.x + v.w && Y > v.y && Y < v.y + v.h) return;
    this.cx = at.x + 0.5;
    this.cy = at.y + 0.5;
    this.layout();
  }

  /** How far apart two held pointers are (0 with fewer than two). */
  private spread(): number {
    const ps = [...this.held.values()];
    return ps.length === 2 ? Math.hypot(ps[0].x - ps[1].x, ps[0].y - ps[1].y) : 0;
  }

  /** Space the overlays take at the top and bottom of the map, in CSS pixels: the ward is fitted between them. */
  keepClear(top: number, bottom: number): void {
    if (top === this.clearTop && bottom === this.clearBottom) return;
    this.clearTop = top;
    this.clearBottom = bottom;
    this.resize();
  }

  setState(s: GameState): void {
    const first = this.state !== s;
    this.state = s;
    if (first) {
      // A new game opens on the new boss.
      this.zoom = 0;
      this.resize();
    }
  }

  /** What's under the pointer: a building and/or a visible person, in canvas pixels. */
  private hit(e: MouseEvent): { b: Building | null; p: Person | null; px: number; py: number; place: Place | null } | null {
    const s = this.state;
    if (!s) return null;
    const r = this.canvas.getBoundingClientRect();
    const px = e.clientX - r.left;
    const py = e.clientY - r.top;
    const tx = Math.floor((px - this.ox) / this.tile);
    const ty = Math.floor((py - this.oy) / this.tile);
    const b = s.buildings.find((b) => b.x === tx && b.y === ty) ?? null;
    const p = s.people.find((p) => p.status === 'active' && p.x === tx && p.y === ty && visible(s, p)) ?? null;
    const place = s.places.find((c) => c.x === tx && c.y === ty) ?? null;
    return { b, p, px, py, place };
  }

  private loop(now: number): void {
    this.draw(now);
    this.raf = requestAnimationFrame(this.loop);
  }

  private px(p: Pos): Pos {
    return { x: this.ox + (p.x + 0.5) * this.tile, y: this.oy + (p.y + 0.5) * this.tile };
  }

  private glide(id: string, to: Pos, now: number): Pos {
    const from = this.prev.get(id) ?? to;
    const k = Math.min(1, (now - this.animStart) / this.animDur);
    const e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
    return { x: from.x + (to.x - from.x) * e, y: from.y + (to.y - from.y) * e };
  }

  /** How far through today's step we are, eased (1 once it's done or between days). */
  private progress(now: number): number {
    const k = Math.min(1, Math.max(0, (now - this.animStart) / this.animDur));
    return k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
  }

  /** Where a figure stands for a map tile: on the pavement in front of a lot, or on the road itself. */
  private kerbside(p: Pos): Pos {
    if (!isLot(p.x, p.y)) return { x: p.x, y: p.y };
    const up = p.y % ROAD_ROW === 1;
    return { x: p.x, y: up ? p.y - 0.62 : p.y + 0.62 };
  }

  /** A walk from a to b that keeps to the streets: out to the road, along the roads (over a bridge if need be), back in. */
  private route(a: Pos, b: Pos): Pos[] {
    const ea = this.onRoad(a);
    const eb = this.onRoad(b);
    return [a, ea, ...this.roadPath(ea, eb), eb, b];
  }

  /** The road tile a point steps out onto: the road above or below its lot, whichever is nearer and dry. */
  private onRoad(p: Pos): Pos {
    const s = this.state!;
    const x = Math.min(s.width - 1, Math.max(0, Math.round(p.x)));
    const y = Math.round(p.y);
    const dry = (yy: number) => yy >= 0 && yy < s.height && (!isRiver(x, yy) || isBridge(x, yy));
    if (!isLot(x, Math.min(s.height - 1, Math.max(0, y))) && dry(y)) return { x, y };
    const up = Math.floor(p.y / ROAD_ROW) * ROAD_ROW;
    const down = up + ROAD_ROW;
    const order = p.y - up <= down - p.y ? [up, down] : [down, up];
    const r = order.find(dry) ?? up;
    return { x, y: r };
  }

  /** The corners of the shortest way along the roads between two road tiles (cached: the streets don't move). */
  private roadPath(a: Pos, b: Pos): Pos[] {
    const key = `${a.x},${a.y}>${b.x},${b.y}`;
    const hit = this.paths.get(key);
    if (hit) return hit;
    const s = this.state!;
    const W = s.width;
    const ok = (x: number, y: number) => x >= 0 && y >= 0 && x < W && y < s.height && !isLot(x, y) && (!isRiver(x, y) || isBridge(x, y));
    const from = new Int16Array(W * s.height).fill(-1);
    const start = a.y * W + a.x;
    const goal = b.y * W + b.x;
    from[start] = start;
    const q = [start];
    for (let i = 0; i < q.length && from[goal] < 0; i++) {
      const x = q[i] % W;
      const y = Math.floor(q[i] / W);
      for (const [nx, ny] of [
        [x + 1, y],
        [x - 1, y],
        [x, y + 1],
        [x, y - 1],
      ]) {
        if (!ok(nx, ny) || from[ny * W + nx] >= 0) continue;
        from[ny * W + nx] = q[i];
        q.push(ny * W + nx);
      }
    }
    const tiles: Pos[] = [];
    if (from[goal] >= 0) for (let c = goal; c !== start; c = from[c]) tiles.unshift({ x: c % W, y: Math.floor(c / W) });
    // Keep only the corners.
    const pts = tiles.filter((t, i) => {
      const p = i ? tiles[i - 1] : a;
      const n = tiles[i + 1];
      return !n || n.x - t.x !== t.x - p.x || n.y - t.y !== t.y - p.y;
    });
    if (this.paths.size > 5000) this.paths.clear();
    this.paths.set(key, pts);
    return pts;
  }

  /** The point k of the way along a walk (0 to 1), and whether there's any walk at all. */
  private along(pts: Pos[], k: number): { at: Pos; len: number } {
    let len = 0;
    for (let i = 1; i < pts.length; i++) len += Math.abs(pts[i].x - pts[i - 1].x) + Math.abs(pts[i].y - pts[i - 1].y);
    let left = len * Math.min(1, Math.max(0, k));
    for (let i = 1; i < pts.length; i++) {
      const d = Math.abs(pts[i].x - pts[i - 1].x) + Math.abs(pts[i].y - pts[i - 1].y);
      if (left <= d && d > 0) {
        const f = left / d;
        return { at: { x: pts[i - 1].x + (pts[i].x - pts[i - 1].x) * f, y: pts[i - 1].y + (pts[i].y - pts[i - 1].y) * f }, len };
      }
      left -= d;
    }
    return { at: pts[pts.length - 1], len };
  }

  /** A small figure in a hat, legs going if they're walking. Faceless and in silhouette, as the period would have it. */
  private walker(x: number, y: number, colour: string, phase: number, moving: boolean, hat = true): void {
    const g = this.ctx;
    const T = this.tile;
    if (T < 18) {
      g.fillStyle = colour;
      g.beginPath();
      g.arc(x, y, Math.max(1.5, T * 0.07), 0, Math.PI * 2);
      g.fill();
      return;
    }
    const h = T * 0.3;
    const swing = moving ? Math.sin(phase) * h * 0.16 : 0;
    const hip = y - h * 0.34;
    g.strokeStyle = colour;
    g.fillStyle = colour;
    g.lineCap = 'round';
    g.lineWidth = Math.max(1.2, T * 0.04);
    g.beginPath();
    g.moveTo(x, hip);
    g.lineTo(x + swing, y);
    g.moveTo(x, hip);
    g.lineTo(x - swing, y);
    g.stroke();
    // Coat: a narrow trapezoid from shoulders to hip.
    g.beginPath();
    g.moveTo(x - h * 0.12, y - h * 0.74);
    g.lineTo(x + h * 0.12, y - h * 0.74);
    g.lineTo(x + h * 0.15, hip + h * 0.04);
    g.lineTo(x - h * 0.15, hip + h * 0.04);
    g.closePath();
    g.fill();
    g.beginPath();
    g.arc(x, y - h * 0.86, h * 0.11, 0, Math.PI * 2);
    g.fill();
    if (hat) {
      g.fillRect(x - h * 0.17, y - h * 0.95, h * 0.34, h * 0.04);
      g.fillRect(x - h * 0.09, y - h * 1.06, h * 0.18, h * 0.12);
    }
    g.lineCap = 'butt';
  }

  /** People out walking and cars on the roads: scenery only, nothing in the game depends on it. */
  private drawStreetLife(now: number): void {
    const s = this.state!;
    if (this.still) return;
    const g = this.ctx;
    const T = this.tile;
    const t = now / 1000;
    const rows: number[] = [];
    for (let y = 0; y < s.height; y += ROAD_ROW) rows.push(y);
    const cols: number[] = [];
    for (let x = 0; x < s.width; x += ROAD_COL) cols.push(x);
    // Each road, in the stretches the river leaves dry (a bridge carries its road over).
    const wet = (x: number, y: number) => isRiver(x, y) && !isBridge(x, y);
    const lines: { across: boolean; at: number; from: number; len: number }[] = [];
    const stretches = (across: boolean, at: number, n: number) => {
      let from = -1;
      for (let i = 0; i <= n; i++) {
        const dry = i < n && !wet(across ? i : at, across ? at : i);
        if (dry && from < 0) from = i;
        if (!dry && from >= 0) {
          if (i - from >= 3) lines.push({ across, at, from, len: i - from });
          from = -1;
        }
      }
    };
    for (const y of rows) stretches(true, y, s.width);
    for (const x of cols) stretches(false, x, s.height);
    const area = (s.width * s.height) / 100;
    const walkers = Math.round(area * WALKERS_PER_100);
    for (let i = 0; i < walkers; i++) {
      const line = lines[Math.floor(hash(i) * lines.length)];
      const speed = STROLL * (0.6 + hash(i + 0.5) * 0.8);
      // Up and down their own stretch of pavement, turning back at the ends.
      const span = 3 + hash(i + 0.7) * 5;
      const start = line.from + hash(i + 0.3) * Math.max(1, line.len - span);
      const k = (t * speed) / span + hash(i + 0.9) * 2;
      const back = Math.floor(k) % 2 === 1;
      const along = start + (back ? 1 - (k % 1) : k % 1) * span - 0.5;
      const side = (hash(i + 0.2) < 0.5 ? -1 : 1) * 0.36;
      const pos = line.across ? { x: along, y: line.at + side } : { x: line.at + side, y: along };
      const c = this.px(pos);
      this.walker(c.x, c.y + T * 0.12, 'rgba(141, 149, 161, 0.45)', t * 7 + i, true, hash(i + 0.4) < 0.6);
    }
    const cars = Math.round(area * CARS_PER_100);
    for (let i = 0; i < cars; i++) {
      const line = lines[Math.floor(hash(i + 100) * lines.length)];
      const dir = hash(i + 100.5) < 0.5 ? 1 : -1;
      const span = line.len + 2;
      let along = (hash(i + 100.3) * span + t * DRIVE * (0.7 + hash(i + 100.8) * 0.6)) % span;
      if (dir < 0) along = span - along;
      along += line.from - 1.5;
      // Cars turn off before the water.
      const end = line.from + line.len;
      const wetAt = (k: number) =>
        k >= 0 && k < (line.across ? s.width : s.height) && wet(line.across ? k : line.at, line.across ? line.at : k);
      if ((along < line.from - 0.4 && wetAt(line.from - 1)) || (along > end - 0.6 && wetAt(end))) continue;
      // Keep to the right: the lane depends on the direction of travel.
      const lane = dir * (line.across ? 0.17 : -0.17);
      const c = this.px(line.across ? { x: along, y: line.at + lane } : { x: line.at + lane, y: along });
      const L = T * 0.46;
      const W = T * 0.22;
      g.save();
      g.translate(c.x, c.y);
      if (!line.across) g.rotate(Math.PI / 2);
      if (dir < 0) g.rotate(Math.PI);
      g.fillStyle = '#3a424e';
      g.fillRect(-L / 2, -W / 2, L, W);
      g.fillStyle = '#4f5966';
      g.fillRect(-L * 0.12, -W / 2 + 1, L * 0.3, W - 2);
      g.fillStyle = 'rgba(240, 214, 150, 0.85)';
      g.fillRect(L / 2 - 2, -W / 2 + 1, 2, 2);
      g.fillRect(L / 2 - 2, W / 2 - 3, 2, 2);
      g.fillStyle = 'rgba(196, 71, 58, 0.7)';
      g.fillRect(-L / 2, -W / 2 + 1, 1.5, 2);
      g.fillRect(-L / 2, W / 2 - 3, 1.5, 2);
      g.restore();
    }
  }

  private draw(now: number): void {
    const s = this.state;
    const g = this.ctx;
    const r = this.canvas.getBoundingClientRect();
    g.fillStyle = C.night;
    g.fillRect(0, 0, r.width, r.height);
    if (!s) return;
    const T = this.tile;
    const at = (x: number, y: number) => ({ X: this.ox + x * T, Y: this.oy + y * T });
    const inMap = (x: number, y: number) => x >= 0 && y >= 0 && x < s.width && y < s.height;
    const shops = new Map(s.buildings.map((b) => [`${b.x},${b.y}`, b]));
    const civic = new Set(s.places.map((c) => `${c.x},${c.y}`));

    // Roads and pavements.
    for (let y = 0; y < s.height; y++) {
      for (let x = 0; x < s.width; x++) {
        const { X, Y } = at(x, y);
        g.fillStyle = isLot(x, y) ? C.pavement : isRiver(x, y) && !isBridge(x, y) ? C.water : C.road;
        g.fillRect(X, Y, T, T);
      }
    }
    this.drawRiver();
    // Lane markings down the middle of each road, not across junctions.
    g.save();
    g.strokeStyle = C.roadLine;
    g.lineWidth = Math.max(1, T * 0.035);
    g.setLineDash([T * 0.22, T * 0.2]);
    for (let y = 0; y < s.height; y++) {
      for (let x = 0; x < s.width; x++) {
        if (isLot(x, y) || (isRiver(x, y) && !isBridge(x, y))) continue;
        const { X, Y } = at(x, y);
        // A bridge carries the cross street over the water.
        const rowRoad = y % 3 === 0 && !isBridge(x, y);
        const colRoad = x % 4 === 0;
        if (rowRoad && !colRoad) {
          g.beginPath();
          g.moveTo(X, Y + T / 2);
          g.lineTo(X + T, Y + T / 2);
          g.stroke();
        } else if (colRoad && !rowRoad) {
          g.beginPath();
          g.moveTo(X + T / 2, Y);
          g.lineTo(X + T / 2, Y + T);
          g.stroke();
        }
      }
    }
    g.restore();
    // Kerbs where a block meets the road.
    g.strokeStyle = C.kerb;
    g.lineWidth = Math.max(1.5, T * 0.04);
    for (let y = 0; y < s.height; y++) {
      for (let x = 0; x < s.width; x++) {
        if (!isLot(x, y)) continue;
        const { X, Y } = at(x, y);
        this.edges(x, y, (nx, ny) => inMap(nx, ny) && !isLot(nx, ny), X, Y, 0);
      }
    }

    // Turf: tinted ground, outlined where it ends (the Turf mode only; the others colour the ground their own way).
    for (let y = 0; y < s.height && this.mode === 'turf'; y++) {
      for (let x = 0; x < s.width; x++) {
        if (!isLot(x, y)) continue;
        const f = turfAt(s, x, y);
        if (!f) continue;
        const { X, Y } = at(x, y);
        g.fillStyle = famTurf(f);
        g.fillRect(X, Y, T, T);
        g.strokeStyle = famColour(f);
        g.lineWidth = Math.max(1.5, T * 0.04);
        this.edges(x, y, (nx, ny) => !inMap(nx, ny) || !isLot(nx, ny) || turfAt(s, nx, ny) !== f, X, Y, g.lineWidth / 2);
      }
    }

    // Streetlamps at the junctions.
    for (let y = 0; y < s.height; y += 3) {
      for (let x = 0; x < s.width; x += 4) {
        if (isRiver(x, y)) continue;
        const c = this.px({ x, y });
        // Lamps burn low next to a hot block: a light hint of heat on the ordinary map.
        const near = [-1, 0].flatMap((dx) => [-1, 0].map((dy) => s.blockHeat[`blk${x / BLOCK_W + dx}-${y / BLOCK_H + dy}`] ?? 0));
        const dim = 1 - Math.min(0.85, Math.max(...near) / 80);
        const glow = g.createRadialGradient(c.x, c.y, 0, c.x, c.y, T * 1.1);
        glow.addColorStop(0, `rgba(227,162,59,${(0.16 * dim).toFixed(3)})`);
        glow.addColorStop(1, 'rgba(227,162,59,0)');
        g.fillStyle = glow;
        g.fillRect(c.x - T * 1.1, c.y - T * 1.1, T * 2.2, T * 2.2);
        g.fillStyle = dim < 0.6 ? C.dim : C.lamp;
        g.beginPath();
        g.arc(c.x, c.y, Math.max(1.5, T * 0.04), 0, Math.PI * 2);
        g.fill();
      }
    }

    // Ward names, painted on the road at each ward's north-west corner.
    if (T >= 14) {
      g.save();
      g.font = `600 ${Math.max(9, Math.round(T * 0.28))}px Oswald, 'Arial Narrow', sans-serif`;
      g.textAlign = 'left';
      g.textBaseline = 'middle';
      g.fillStyle = 'rgba(214, 200, 160, 0.42)';
      for (let wy = 0; wy * WARD_BLOCKS * BLOCK_H < s.height; wy++)
        for (let wx = 0; wx * WARD_BLOCKS * BLOCK_W < s.width; wx++) {
          const x = wx * WARD_BLOCKS * BLOCK_W;
          const y = wy * WARD_BLOCKS * BLOCK_H;
          const { X, Y } = at(x, y);
          g.fillText(
            wardName(wardOf(s, { x: x + 1, y: y + 1 }))
              .replace(/^the /, '')
              .toUpperCase(),
            X + T * 1.15,
            Y + T * 0.3,
          );
        }
      g.restore();
    }

    // Homes on every lot that isn't a shop; then the shops.
    const boss = person(s, s.families.player.bossId);
    const bossAt = (x: number, y: number) => !!boss && boss.homeX === x && boss.homeY === y;
    for (let y = 0; y < s.height; y++) {
      for (let x = 0; x < s.width; x++) {
        if (isLot(x, y) && !shops.has(`${x},${y}`) && !civic.has(`${x},${y}`)) this.drawHome(x, y, bossAt(x, y), null);
      }
    }
    for (const b of s.buildings) {
      if (b.kind === 'home') this.drawHome(b.x, b.y, bossAt(b.x, b.y), b.protectedBy);
      else this.drawShop(b, now);
    }
    for (const c of s.places) this.drawPlace(c);

    if (this.mode === 'reach') this.drawReach();
    if (this.mode === 'income') this.drawIncome();
    if (this.mode === 'wealth') this.drawWealth();
    if (this.mode === 'heat') this.drawHeat();
    if (this.mode === 'mood') this.drawMood();

    if (this.mode === 'turf') this.drawStreetLife(now);

    // Orders: dashed lines from each of our people to their one-off jobs.
    if (this.showOrders && !s.run) {
      g.save();
      g.setLineDash([4, 5]);
      g.lineWidth = 1.5;
      for (const p of s.people.filter((p) => p.family === 'player' && p.status === 'active')) {
        for (const j of p.jobs) {
          if (JOBS[j.kind].ongoing && j.kind !== 'guard') continue;
          const t = isBlockId(j.target) ? blockCentre(s, j.target) : (building(s, j.target) ?? person(s, j.target));
          if (!t) continue;
          if (isBlockId(j.target)) this.frameBlock(j.target, j.stalled ? 'rgba(141,149,161,0.5)' : 'rgba(227,162,59,0.6)', 0);
          const a = this.px({ x: p.homeX, y: p.homeY });
          const b = this.px(t);
          g.strokeStyle =
            j.kind === 'hit' || j.kind === 'takeover' || j.kind === 'wreck'
              ? C.blood
              : j.stalled
                ? 'rgba(141,149,161,0.5)'
                : 'rgba(227,162,59,0.85)';
          g.beginPath();
          g.moveTo(a.x, a.y);
          g.lineTo(b.x, b.y);
          g.stroke();
        }
      }
      g.restore();
    }

    // Fog of war: a light hatch over what our people can't see. It hides people, not buildings.
    // The block-coloured modes leave it off: it would make one block look like two shades.
    const blocky = this.mode === 'wealth' || this.mode === 'income' || this.mode === 'heat' || this.mode === 'mood';
    g.save();
    g.lineWidth = 1;
    for (let y = 0; y < s.height && !blocky; y++) {
      for (let x = 0; x < s.width; x++) {
        if (seenTile(s, x, y)) continue;
        const { X, Y } = at(x, y);
        g.fillStyle = C.fog;
        g.fillRect(X, Y, T, T);
        g.save();
        g.beginPath();
        g.rect(X, Y, T, T);
        g.clip();
        g.strokeStyle = C.hatch;
        g.beginPath();
        const step = Math.max(5, T / 6);
        for (let d = -T; d < T; d += step) {
          g.moveTo(X + d, Y + T);
          g.lineTo(X + d + T, Y);
        }
        g.stroke();
        g.restore();
      }
    }
    g.restore();

    // Crews out on jobs this month (the rivals' only where we can see them).
    if (s.run) {
      for (const p of s.people) {
        if (p.status !== 'active') continue;
        for (const j of p.jobs) {
          if (j.done || j.stalled || !j.hoods) continue;
          if (JOBS[j.kind].ongoing && j.kind !== 'guard') continue;
          if (p.family !== 'player' && !seenTile(s, j.x, j.y)) continue;
          // The squad walks the streets in a loose file from yesterday's spot to today's; a guard paces.
          const from = this.kerbside(this.prev.get(j.id) ?? { x: j.x, y: j.y });
          const path = this.route(from, this.kerbside({ x: j.x, y: j.y }));
          const k = this.progress(now);
          const n = Math.min(4, j.hoods);
          for (let i = 0; i < n; i++) {
            const ki = Math.min(1, Math.max(0, k * 1.3 - i * 0.1));
            const { at, len } = this.along(path, ki);
            const moving = len > 0.05 && ki > 0 && ki < 1;
            const pace = !moving && j.kind === 'guard' ? Math.sin(now / 900 + i * 1.7) * 0.3 : 0;
            const c = this.px({ x: at.x + pace + (i - (n - 1) / 2) * 0.16, y: at.y });
            this.walker(c.x, c.y + T * 0.15, famColour(p.family), now / 110 + i * 1.3, moving || pace !== 0);
          }
        }
      }
      // Collectors make their round: each hood on a collect job calls at one paying door a day.
      for (const p of s.people) {
        if (p.status !== 'active') continue;
        const col = p.jobs.find((j) => j.kind === 'collect' && j.hoods && !j.stalled);
        if (!col) continue;
        const doors = protectedBy(s, p.family).sort((a, b) => a.id.localeCompare(b.id));
        if (!doors.length) continue;
        const n = Math.min(4, col.hoods);
        const k = this.progress(now);
        for (let i = 0; i < n; i++) {
          const door = (d: number) => doors[(d + i * Math.ceil(doors.length / n)) % doors.length];
          const today = door(s.run.day);
          if (p.family !== 'player' && !seenTile(s, today.x, today.y)) continue;
          const { at, len } = this.along(this.route(this.kerbside(door(Math.max(0, s.run.day - 1))), this.kerbside(today)), k);
          const c = this.px(at);
          this.walker(c.x, c.y + T * 0.15, famColour(p.family), now / 110 + i, len > 0.05 && k < 1);
        }
      }
    }

    // Idle hoods walking the beat: a ring each, moving between what we hold nearby day by day.
    if (s.run) {
      for (const p of s.people) {
        if (p.status !== 'active' || p.idle !== 'patrol') continue;
        const beat = s.buildings
          .filter((b) => holder(b) === p.family && dist(b, { x: p.homeX, y: p.homeY }) <= PATROL_REACH)
          .sort((a, b) => a.id.localeCompare(b.id));
        if (!beat.length) continue;
        const k = this.progress(now);
        idleHoods(s, p).forEach((h, i) => {
          const stop = (d: number) => beat[(d + i * 3) % beat.length];
          const at = stop(s.run!.day);
          if (p.family !== 'player' && !seenTile(s, at.x, at.y)) return;
          const walk = this.along(this.route(this.kerbside(stop(Math.max(0, s.run!.day - 1))), this.kerbside(at)), k);
          const c = this.px({ x: walk.at.x + 0.2 - i * 0.12, y: walk.at.y });
          // Off-duty hands on the beat: a little paler than a squad on a job.
          g.globalAlpha = 0.75;
          this.walker(c.x, c.y + T * 0.15, famColour(p.family), now / 120 + i * 2.1, walk.len > 0.05 && k < 1);
          g.globalAlpha = 1;
        });
      }
    }

    // People (the rivals' only where our people can see them).
    const placed = new Map<string, number>();
    for (const p of s.people) {
      if (p.status !== 'active' || !visible(s, p)) continue;
      const pos = this.glide(p.id, p, now);
      const key = `${p.x},${p.y}`;
      const n = placed.get(key) ?? 0;
      placed.set(key, n + 1);
      const c = this.px(pos);
      const ang = n * 2.1 + 0.6;
      const off = n === 0 ? 0 : T * 0.22;
      const cx = c.x + Math.cos(ang) * off;
      const cy = c.y + Math.sin(ang) * off - T * 0.08;
      const rad = Math.max(6, T * (p.role === 'boss' ? 0.2 : 0.16));
      g.fillStyle = famColour(p.family);
      g.strokeStyle = C.night;
      g.lineWidth = 2;
      g.beginPath();
      g.arc(cx, cy, rad, 0, Math.PI * 2);
      g.fill();
      g.stroke();
      if (p.role === 'boss') {
        g.strokeStyle = famColour(p.family);
        g.lineWidth = 1.5;
        g.beginPath();
        g.arc(cx, cy, rad + 3, 0, Math.PI * 2);
        g.stroke();
      }
      g.fillStyle = C.night;
      g.font = `700 ${Math.round(rad * 1.05)}px Oswald, 'Arial Narrow', sans-serif`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(p.name[0], cx, cy + 0.5);
    }

    // The block picked for orders, then the tile: dashed frames.
    this.drawNotices();
    if (this.selectedBlock) this.frameBlock(this.selectedBlock, 'rgba(230,225,214,0.55)', -(now / 90) % 9);
    if (this.selected) {
      g.save();
      g.strokeStyle = C.ink;
      g.lineWidth = 2;
      g.setLineDash([5, 4]);
      g.lineDashOffset = -(now / 60) % 9;
      g.strokeRect(this.ox + this.selected.x * T + 1, this.oy + this.selected.y * T + 1, T - 2, T - 2);
      g.restore();
    }

    if (this.pulse && now < this.pulse.until) {
      const c = this.px(this.pulse.at);
      const ph = (now / 900) % 1;
      g.strokeStyle = `rgba(227,162,59,${1 - ph})`;
      g.lineWidth = 2;
      g.beginPath();
      g.arc(c.x, c.y, T * (0.4 + ph * 0.6), 0, Math.PI * 2);
      g.stroke();
    }

    // Hays Code violence: a flash behind the windows, nothing more.
    this.flashes = this.flashes.filter((f) => now - f.t < 1400);
    for (const f of this.flashes) {
      const t = (now - f.t) / 1400;
      if (Math.floor(t * 12) % 2 !== 0 || t > 0.6) continue;
      const c = this.px(f.at);
      const glow = g.createRadialGradient(c.x, c.y, 0, c.x, c.y, T * 0.9);
      glow.addColorStop(0, 'rgba(255,236,190,0.9)');
      glow.addColorStop(1, 'rgba(255,200,120,0)');
      g.fillStyle = glow;
      g.fillRect(c.x - T, c.y - T, T * 2, T * 2);
    }
  }

  /** Reach: lit where we're next to our own turf, in a rival's colour where they are, dim elsewhere. */
  private drawReach(): void {
    const s = this.state!;
    const g = this.ctx;
    const T = this.tile;
    for (let y = 0; y < s.height; y++) {
      for (let x = 0; x < s.width; x++) {
        if (!isLot(x, y)) continue;
        const at = { x, y };
        const X = this.ox + x * T;
        const Y = this.oy + y * T;
        const ours = onTurf(s, 'player', at);
        const theirs = RIVALS.find((f) => onTurf(s, f, at));
        g.fillStyle = ours
          ? 'rgba(227, 162, 59, 0.28)'
          : theirs === 'hollis'
            ? 'rgba(180, 138, 176, 0.26)'
            : theirs
              ? 'rgba(95, 159, 184, 0.26)'
              : 'rgba(5, 7, 10, 0.45)';
        g.fillRect(X, Y, T, T);
        if (ours) {
          g.strokeStyle = C.lamp;
          g.lineWidth = Math.max(1.5, T * 0.04);
          this.edges(x, y, (nx, ny) => !isLot(nx, ny) || !onTurf(s, 'player', { x: nx, y: ny }), X, Y, g.lineWidth / 2);
        }
      }
    }
  }

  /** Wealth: each city block in one solid colour, by how rich it is. No numbers. */
  private drawWealth(): void {
    const s = this.state!;
    for (const id of allBlocks(s)) {
      const worth = blockBuildings(s, id).reduce((n, b) => n + wealth(b), 0);
      this.fillBlock(id, step(WEALTH_SCALE, worth).colour);
    }
  }

  /**
   * Income: each block by what our places in it took last month, with the total. Nobody else's books.
   * Up close (tiles big enough for text) each of our places gets its own figure too, and the block
   * total moves to the street above it; from far out, only the blocks.
   */
  private drawIncome(): void {
    const s = this.state!;
    const g = this.ctx;
    const T = this.tile;
    const close = T >= DETAIL_TILE;
    const font = (k: number, min: number) => `700 ${Math.max(min, Math.round(T * k))}px Oswald, 'Arial Narrow', sans-serif`;
    const text = (str: string, x: number, y: number, colour: string) => {
      g.lineWidth = 3;
      g.strokeStyle = C.night;
      g.strokeText(str, x, y);
      g.fillStyle = colour;
      g.fillText(str, x, y);
    };
    g.save();
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    for (const id of allBlocks(s)) {
      const ours = blockBuildings(s, id).filter((b) => holder(b) === 'player');
      const took = ours.reduce((n, b) => n + b.took, 0);
      const short = ours.filter((b) => shortfall(b)).length;
      // Only new places here: nothing was due yet, so it isn't a $0 block.
      const fresh = ours.length > 0 && ours.every((b) => incomeLabel(b).kind === 'new');
      const r = this.fillBlock(id, !ours.length ? INCOME_NONE : fresh ? INCOME_NEW : step(INCOME_SCALE, took).colour);
      if (!ours.length) continue;
      if (short) {
        g.strokeStyle = C.blood;
        g.lineWidth = 2;
        g.strokeRect(r.x + 1, r.y + 1, r.w - 2, r.h - 2);
      }
      const total = fresh ? 'new' : `$${took}`;
      if (close) {
        // The block total sits in the street above, so the places' own figures have the block.
        g.font = font(0.3, 11);
        text(`${total}${short ? ` · ${short} short` : ''}`, r.x + r.w / 2, r.y - T * 0.5, short ? '#ff9b8f' : fresh ? C.dim : C.ink);
        g.font = font(0.24, 10);
        for (const b of ours) {
          const c = this.px(b);
          const l = incomeLabel(b);
          text(l.text, c.x, c.y, l.kind === 'short' ? '#ff9b8f' : l.kind === 'paid' ? C.lamp : C.dim);
        }
      } else {
        const cx = r.x + r.w / 2;
        const cy = r.y + r.h / 2;
        g.font = font(0.4, 11);
        text(total, cx, cy - (short ? T * 0.14 : 0), fresh ? C.dim : C.ink);
        if (short) {
          g.font = font(0.24, 9);
          text(`${short} came up short`, cx, cy + T * 0.26, '#ff9b8f');
        }
      }
    }
    g.restore();
  }

  /** Heat: each block by how hot it is, with the number when there's room; and HQ heat at the boss's door. */
  private drawHeat(): void {
    const s = this.state!;
    const g = this.ctx;
    const T = this.tile;
    g.save();
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.lineWidth = 3;
    g.strokeStyle = C.night;
    for (const id of allBlocks(s)) {
      const h = s.blockHeat[id] ?? 0;
      const r = this.fillBlock(id, step(HEAT_SCALE, h).colour);
      if (!h || T < DETAIL_TILE) continue;
      g.font = `700 ${Math.round(T * 0.4)}px Oswald, 'Arial Narrow', sans-serif`;
      g.strokeText(String(h), r.x + r.w / 2, r.y + r.h / 2);
      g.fillStyle = C.ink;
      g.fillText(String(h), r.x + r.w / 2, r.y + r.h / 2);
    }
    // HQ heat sits on the boss's own door.
    const boss = person(s, s.families.player.bossId);
    if (boss) {
      const c = this.px({ x: boss.homeX, y: boss.homeY });
      const text = `HQ ${s.families.player.heat}`;
      g.font = `700 ${Math.max(9, Math.round(T * 0.24))}px Oswald, 'Arial Narrow', sans-serif`;
      const w = g.measureText(text).width + 8;
      const hgt = Math.max(12, T * 0.32);
      g.fillStyle = step(HEAT_SCALE, s.families.player.heat).colour;
      g.fillRect(c.x - w / 2, c.y + T * 0.18, w, hgt);
      g.strokeStyle = C.lamp;
      g.lineWidth = 1;
      g.strokeRect(c.x - w / 2 + 0.5, c.y + T * 0.18 + 0.5, w - 1, hgt - 1);
      g.fillStyle = C.ink;
      g.fillText(text, c.x, c.y + T * 0.18 + hgt / 2);
    }
    g.restore();
  }

  /** Mood: each block by how it feels about us; close up, our fear and goodwill, and Calloway's beneath. */
  private drawMood(): void {
    const s = this.state!;
    const g = this.ctx;
    const T = this.tile;
    g.save();
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.lineWidth = 3;
    g.strokeStyle = C.night;
    const text = (str: string, x: number, y: number, colour: string) => {
      g.strokeText(str, x, y);
      g.fillStyle = colour;
      g.fillText(str, x, y);
    };
    for (const id of allBlocks(s)) {
      const us = moodOf(s, 'player', id);
      const r = this.fillBlock(id, moodStep(us).colour);
      if (T < DETAIL_TILE) continue;
      // Up close, each door's own feeling: a small marker in its corner.
      for (const b of blockBuildings(s, id)) {
        const m = Math.max(4, T * 0.16);
        const x = this.ox + b.x * T + T - m - T * 0.08;
        const y = this.oy + b.y * T + T * 0.08;
        g.fillStyle = moodStep(b.feel.player).colour;
        g.fillRect(x, y, m, m);
        g.strokeStyle = 'rgba(230, 225, 214, 0.7)';
        g.lineWidth = 1;
        g.strokeRect(x + 0.5, y + 0.5, m - 1, m - 1);
      }
      g.lineWidth = 3;
      g.strokeStyle = C.night;
      // Close up, the rival that matters most on the block: the one it feels most strongly about.
      const rival = [...RIVALS].sort((a, c) => {
        const m = (f: FamilyId) => moodOf(s, f, id).fear + moodOf(s, f, id).goodwill;
        return m(c) - m(a);
      })[0];
      const them = moodOf(s, rival, id);
      g.font = `700 ${Math.round(T * 0.3)}px Oswald, 'Arial Narrow', sans-serif`;
      if (us.fear || us.goodwill) text(`Fear ${us.fear} · Goodwill ${us.goodwill}`, r.x + r.w / 2, r.y + r.h / 2 - T * 0.12, C.ink);
      if (them.fear || them.goodwill) {
        g.font = `700 ${Math.round(T * 0.22)}px Oswald, 'Arial Narrow', sans-serif`;
        text(`${s.families[rival].short}: ${them.fear} · ${them.goodwill}`, r.x + r.w / 2, r.y + r.h / 2 + T * 0.24, famColour(rival));
      }
    }
    g.restore();
  }

  /** A marker in the corner of each place with something on the desk: red for alarms, amber for warnings, blue for news. */
  private drawNotices(): void {
    const g = this.ctx;
    const T = this.tile;
    const worst = new Map<string, Notice>();
    for (const n of this.notices) {
      if (!n.at) continue;
      const k = `${n.at.x},${n.at.y}`;
      const was = worst.get(k);
      if (!was || NOTICE_RANK[n.level] < NOTICE_RANK[was.level]) worst.set(k, n);
    }
    g.save();
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    for (const n of worst.values()) {
      const x = this.ox + n.at!.x * T + T * 0.2;
      const y = this.oy + n.at!.y * T + T * 0.2;
      const r = Math.max(6, T * 0.15);
      g.fillStyle = NOTICE_COLOUR[n.level];
      g.strokeStyle = C.night;
      g.lineWidth = 2;
      g.beginPath();
      g.arc(x, y, r, 0, Math.PI * 2);
      g.fill();
      g.stroke();
      g.fillStyle = C.night;
      g.font = `700 ${Math.round(r * 1.4)}px Oswald, 'Arial Narrow', sans-serif`;
      g.fillText('!', x, y + 0.5);
    }
    g.restore();
  }

  /** Paint a block's lots in one solid colour; returns the rectangle it covered. */
  private fillBlock(id: string, colour: string): { x: number; y: number; w: number; h: number } {
    const s = this.state!;
    const T = this.tile;
    const { bx, by } = blockXY(id);
    const x0 = bx * BLOCK_W + 1;
    const y0 = by * BLOCK_H + 1;
    const r = {
      x: this.ox + x0 * T,
      y: this.oy + y0 * T,
      w: (Math.min(s.width, (bx + 1) * BLOCK_W) - x0) * T,
      h: (Math.min(s.height, (by + 1) * BLOCK_H) - y0) * T,
    };
    this.ctx.fillStyle = colour;
    this.ctx.fillRect(r.x, r.y, r.w, r.h);
    this.outlineHoldings(id);
    return r;
  }

  /** Over a block colour: who holds each place, as an outline in their colour (solid if owned, thin if it pays them). */
  private outlineHoldings(id: string): void {
    const s = this.state!;
    const g = this.ctx;
    const T = this.tile;
    g.save();
    for (const b of blockBuildings(s, id)) {
      const f = holder(b);
      if (!f) continue;
      const owns = !!b.owner;
      const w = owns ? Math.max(2, T * 0.06) : Math.max(1, T * 0.03);
      const inset = T * (owns ? 0.1 : 0.14);
      g.strokeStyle = famColour(f);
      g.lineWidth = w;
      g.setLineDash(owns ? [] : [Math.max(3, T * 0.08), Math.max(2, T * 0.05)]);
      g.strokeRect(this.ox + b.x * T + inset, this.oy + b.y * T + inset, T - inset * 2, T - inset * 2);
    }
    g.restore();
  }

  /** A dashed frame round a whole city block, just outside its kerbs. */
  private frameBlock(id: string, colour: string, dashOffset: number): void {
    const s = this.state!;
    const g = this.ctx;
    const T = this.tile;
    const { bx, by } = blockXY(id);
    const x0 = bx * BLOCK_W + 1;
    const y0 = by * BLOCK_H + 1;
    const x1 = Math.min(s.width, (bx + 1) * BLOCK_W);
    const y1 = Math.min(s.height, (by + 1) * BLOCK_H);
    const pad = Math.max(2, T * 0.12);
    g.save();
    g.strokeStyle = colour;
    g.lineWidth = 2;
    g.setLineDash([7, 5]);
    g.lineDashOffset = dashOffset;
    g.strokeRect(this.ox + x0 * T - pad, this.oy + y0 * T - pad, (x1 - x0) * T + pad * 2, (y1 - y0) * T + pad * 2);
    g.restore();
  }

  /** A flag on a building's corner, in the colour of whoever it pays (smaller for homes). */
  private drawFlag(X: number, Y: number, m: number, f: FamilyId, size: number): void {
    const g = this.ctx;
    const T = this.tile;
    const pole = X + T - m - Math.max(2, T * 0.04);
    const top = Y + m - T * 0.06;
    g.strokeStyle = C.ink;
    g.lineWidth = 1;
    g.beginPath();
    g.moveTo(pole, top);
    g.lineTo(pole, top + T * 0.3 * size);
    g.stroke();
    g.fillStyle = famColour(f);
    g.beginPath();
    g.moveTo(pole, top);
    g.lineTo(pole - T * 0.2 * size, top + T * 0.07 * size);
    g.lineTo(pole, top + T * 0.14 * size);
    g.closePath();
    g.fill();
  }

  /** Stroke the sides of tile (x, y) whose neighbour matches `edge`, inset by `inset` pixels. */
  private edges(x: number, y: number, edge: (nx: number, ny: number) => boolean, X: number, Y: number, inset: number): void {
    const g = this.ctx;
    const T = this.tile;
    const i = inset;
    g.beginPath();
    if (edge(x, y - 1)) {
      g.moveTo(X, Y + i);
      g.lineTo(X + T, Y + i);
    }
    if (edge(x, y + 1)) {
      g.moveTo(X, Y + T - i);
      g.lineTo(X + T, Y + T - i);
    }
    if (edge(x - 1, y)) {
      g.moveTo(X + i, Y);
      g.lineTo(X + i, Y + T);
    }
    if (edge(x + 1, y)) {
      g.moveTo(X + T - i, Y);
      g.lineTo(X + T - i, Y + T);
    }
    g.stroke();
  }

  /** A home: brick tenement or rowhouse, a few windows lit. The boss's rented room has a light on. */
  /** Ripples on the water, and railings on the bridges. */
  private drawRiver(): void {
    const s = this.state!;
    const g = this.ctx;
    const T = this.tile;
    g.save();
    g.lineWidth = Math.max(1, T * 0.03);
    for (let y = 0; y < s.height; y++)
      for (let x = 0; x < s.width; x++) {
        if (!isRiver(x, y)) continue;
        const X = this.ox + x * T;
        const Y = this.oy + y * T;
        if (isBridge(x, y)) {
          // Railings either side of the roadway.
          g.fillStyle = C.rail;
          g.fillRect(X + T * 0.04, Y, Math.max(1.5, T * 0.07), T);
          g.fillRect(X + T * 0.89, Y, Math.max(1.5, T * 0.07), T);
          continue;
        }
        g.strokeStyle = C.ripple;
        for (let i = 0; i < 2; i++) {
          const yy = Y + T * (0.32 + i * 0.36);
          const off = ((x * 7 + y * 3 + i * 5) % 10) / 10;
          g.beginPath();
          g.moveTo(X + T * (0.1 + off * 0.3), yy);
          g.lineTo(X + T * (0.4 + off * 0.3), yy);
          g.stroke();
        }
      }
    g.restore();
  }

  /** A civic building: grey stone with a name over the door; the docks in timber. */
  private drawPlace(c: Place): void {
    const g = this.ctx;
    const T = this.tile;
    const X = this.ox + c.x * T;
    const Y = this.oy + c.y * T;
    const m = T * 0.08;
    const w = T - 2 * m;
    const docks = c.kind === 'docks' || c.kind === 'railyard';
    g.fillStyle = docks ? C.wood : C.stone;
    g.fillRect(X + m, Y + m, w, w);
    if (docks) {
      // Planks, or rails.
      g.strokeStyle = 'rgba(0, 0, 0, 0.35)';
      g.lineWidth = 1;
      for (let i = 1; i < 4; i++) {
        g.beginPath();
        if (c.kind === 'docks') {
          g.moveTo(X + m, Y + m + (w * i) / 4);
          g.lineTo(X + m + w, Y + m + (w * i) / 4);
        } else {
          g.moveTo(X + m + (w * i) / 4, Y + m);
          g.lineTo(X + m + (w * i) / 4, Y + m + w);
        }
        g.stroke();
      }
    } else {
      // A pediment and columns: the look of a public building.
      g.fillStyle = C.stoneLight;
      g.beginPath();
      g.moveTo(X + m, Y + m + w * 0.3);
      g.lineTo(X + T / 2, Y + m + w * 0.06);
      g.lineTo(X + m + w, Y + m + w * 0.3);
      g.closePath();
      g.fill();
      for (let i = 0; i < 4; i++) g.fillRect(X + m + w * (0.14 + i * 0.22), Y + m + w * 0.38, Math.max(1.5, w * 0.08), w * 0.48);
      if (c.kind === 'church') {
        g.fillRect(X + T / 2 - T * 0.02, Y + m - T * 0.06, T * 0.04, T * 0.16);
        g.fillRect(X + T / 2 - T * 0.06, Y + m - T * 0.02, T * 0.12, T * 0.04);
      }
    }
    if (T >= 26) {
      g.save();
      g.font = `600 ${Math.max(8, Math.round(T * 0.2))}px Oswald, 'Arial Narrow', sans-serif`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillStyle = C.night;
      g.fillRect(X + m, Y + T - m - T * 0.24, w, T * 0.24);
      g.fillStyle = C.ink;
      g.fillText(PLACE_SIGN[c.kind], X + T / 2, Y + T - m - T * 0.12);
      g.restore();
    }
  }

  private drawHome(x: number, y: number, bossHome: boolean, pays: FamilyId | null): void {
    const g = this.ctx;
    const T = this.tile;
    const X = this.ox + x * T;
    const Y = this.oy + y * T;
    const seed = (x * 73856093) ^ (y * 19349663);
    const rnd = (k: number) => (((seed * (k + 7) * 2654435761) >>> 0) % 1000) / 1000;
    const m = T * (0.12 + rnd(1) * 0.06);
    const w = T - 2 * m;
    g.fillStyle = C.brick;
    g.fillRect(X + m, Y + m, w, w);
    g.fillStyle = C.roof;
    g.fillRect(X + m, Y + m, w, w * 0.28);
    // Windows: two rows of three, some lit.
    const ws = Math.max(2, T * 0.07);
    for (let i = 0; i < 6; i++) {
      // More windows lit where the block likes us: a light hint of goodwill on the ordinary map.
      const warm = this.state ? moodOf(this.state, 'player', { x, y }).goodwill / 150 : 0;
      const lit = bossHome ? i === 4 || rnd(i + 3) < 0.35 + warm : rnd(i + 3) < 0.3 + warm;
      g.fillStyle = lit ? C.homeWindow : 'rgba(0,0,0,0.35)';
      g.fillRect(X + m + w * (0.18 + (i % 3) * 0.28), Y + m + w * (0.42 + Math.floor(i / 3) * 0.26), ws, ws);
    }
    if (bossHome) {
      g.strokeStyle = C.lamp;
      g.lineWidth = 1.5;
      g.strokeRect(X + m + 0.5, Y + m + 0.5, w - 1, w - 1);
    }
    if (pays) this.drawFlag(X, Y, m, pays, 0.75);
  }

  /** A shop: a lit shopfront and sign. Solid border = owned; flag = pays protection. */
  private drawShop(b: Building, now: number): void {
    const g = this.ctx;
    const T = this.tile;
    const X = this.ox + b.x * T;
    const Y = this.oy + b.y * T;
    const m = Math.max(3, T * 0.1);
    const w = T - 2 * m;
    const f = holder(b);
    g.fillStyle = b.owner ? famFill(b.owner) : C.shop;
    g.fillRect(X + m, Y + m, w, w);
    // Sign board across the top, shop window across the bottom.
    g.fillStyle = b.owner ? famColour(b.owner) : C.shopSign;
    g.fillRect(X + m + w * 0.1, Y + m + w * 0.1, w * 0.8, Math.max(2, w * 0.12));
    const seed = [...b.id].reduce((n, ch) => n * 31 + ch.charCodeAt(0), 7);
    const flicker = b.racket && Math.sin(now / 700 + seed) > 0.96 ? 0.35 : 1;
    const glassH = w * 0.32;
    g.fillStyle = b.raided ? 'rgba(80,80,80,0.6)' : b.racket ? `rgba(240,200,120,${0.8 * flicker})` : C.glass;
    g.fillRect(X + m + w * 0.1, Y + m + w * 0.58, w * 0.8, glassH);
    g.fillStyle = 'rgba(0,0,0,0.45)';
    g.fillRect(X + m + w * 0.47, Y + m + w * 0.58, Math.max(1, w * 0.06), glassH);

    if (b.owner) {
      g.strokeStyle = famColour(b.owner);
      g.lineWidth = Math.max(2, T * 0.05);
      g.strokeRect(X + m, Y + m, w, w);
    } else {
      g.strokeStyle = 'rgba(0,0,0,0.5)';
      g.lineWidth = 1;
      g.strokeRect(X + m + 0.5, Y + m + 0.5, w - 1, w - 1);
    }
    // A flag on the corner for whoever this shop pays (or belongs to).
    if (f) this.drawFlag(X, Y, m, f, 1);

    const label = b.racket === 'speakeasy' ? 'S' : b.racket === 'gambling' ? 'G' : b.racket === 'still' ? 'D' : '';
    if (label) {
      g.fillStyle = b.raided ? C.dim : C.ink;
      g.font = `700 ${Math.round(T * 0.26)}px Oswald, 'Arial Narrow', sans-serif`;
      g.textAlign = 'left';
      g.textBaseline = 'middle';
      g.strokeStyle = C.night;
      g.lineWidth = 3;
      g.strokeText(label, X + m + w * 0.12, Y + m + w * 0.4);
      g.fillText(label, X + m + w * 0.12, Y + m + w * 0.4);
    }
    if (b.telephone) {
      g.fillStyle = C.ink;
      const sz = Math.max(3, T * 0.08);
      g.fillRect(X + T - m - sz - w * 0.12, Y + m + w * 0.34, sz, sz);
    }
    if (b.raided) {
      g.strokeStyle = C.blood;
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(X + m, Y + m);
      g.lineTo(X + T - m, Y + T - m);
      g.stroke();
    }
  }
}
