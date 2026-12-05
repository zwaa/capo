import './style.css';
import {
  DRAW_SCORE,
  WIN_SCORE,
  addJob,
  setStance,
  answer,
  ordersFor,
  assignBranch,
  bossAction,
  canAct,
  fireHood,
  forecast,
  changePlans,
  createGame,
  draftJob,
  endMonth,
  moveJob,
  priceOf,
  purchase,
  reach,
  removeJob,
  score,
  setPosture,
  startMonth,
  startWeek,
  stepHour,
  moveHood,
} from '../sim/engine';
import type { BossAction, JobPlan, Purchase } from '../sim/engine';
import { LESSONS, advanceLessons, currentLesson } from '../sim/lessons';
import { POOL, streetOf } from '../sim/setup';
import type {
  Branch,
  Building,
  Card,
  FamilyId,
  GameState,
  Hood,
  IdleOrder,
  Job,
  JobKind,
  Person,
  Posture,
  Notice,
  SpecialistKind,
  Stance,
  Mood,
  FigureRole,
  Place,
} from '../sim/types';
import {
  BRANCHES,
  WEEK,
  HOURS,
  DAYS,
  WEEKS,
  weekName,
  wardName,
  wardOf,
  weekDate,
  weekNo,
  atOrders,
  IDLE_ORDERS,
  idleHoods,
  blockBuildings,
  blockId,
  blockName,
  building,
  cap,
  isHome,
  PROMOTE_XP,
  WAGE,
  crewOf,
  crewSize,
  has,
  hoodFirst,
  hoodLabel,
  holder,
  onTurf,
  squadNames,
  JOBS,
  LT_CAP,
  MAX_BRANCHES,
  REWARD_COST,
  SPECIALISTS,
  bossOf,
  branchesOf,
  first,
  jobTitle,
  jobsForBranch,
  label,
  lieutenants,
  members,
  monthName,
  owned,
  person,
  price,
  protectedBy,
  rackets,
  targets,
  totalHoods,
  gunHands,
  visible,
  HQ_RAID_FROM,
  allBlocks,
  SLOW_HEAT,
  heatAt,
  STANCES,
  moodOf,
  people,
  hood,
  type Who,
  RIVALS,
  isRival,
  outfit,
  GROUNDS,
  travel,
  LIKED_MOOD,
} from '../sim/util';
import { HEAT_SCALE, INCOME_SCALE, MAP_MODES, MOOD_SCALE, WEALTH_SCALE, WardMap, incomeLabel, moodStep, shortfall } from './map';
import type { Step } from './map';
import type { MapMode } from './map';

// ---------------------------------------------------------------- state

type Phase = 'paper' | 'orders' | 'watch' | 'plans' | 'over';
const SAVE_KEY = 'capo-slice-v21';
/**
 * Milliseconds an hour takes to play, by speed. A crew walks a street an hour, so at Slow they walk at a believable
 * pace (a week in a little over two minutes); Normal plays a week in about 25s and Fast in about 8s.
 */
const SPEEDS = [0, 800, 150, 50];

interface Hot {
  data?: { save?: string; phase?: Phase };
  snapshot?: (fn: () => unknown) => void;
  ready?: (fn: (d: Hot['data']) => void) => void;
}
const hot = (window as unknown as { claude?: { hot?: Hot } }).claude?.hot;

let s: GameState;
let phase: Phase = 'paper';
let speed = 2;
let timer = 0;
let note = '';
/** Whose branches are open for changing (a person id), if anyone's. */
let editing: string | null = null;
/** A hood about to be let go: the button asks once more. */
let firing: string | null = null;
/** The job each person's "add a job" row is building. */
const adding: Record<string, { kind: JobKind | ''; target: string }> = {};
/** Draft job lists during a Change of Plans. */
let plans: Record<string, Job[]> = {};

const app = document.getElementById('app')!;
app.innerHTML = `
  <header class="bar" id="bar"></header>
  <div id="overlay"></div>
  <div class="main">
    <div class="mapwrap">
      <canvas id="map" aria-label="Map of the city: drag to move, scroll or pinch to zoom"></canvas>
      <div class="tip" id="tip" hidden></div>
      <div class="pick" id="pick" role="dialog" aria-label="Orders for this spot" hidden></div>
      <div class="modes" id="modes" role="group" aria-label="Map mode"></div>
      <div class="zoom" role="group" aria-label="Zoom">
        <button data-zoom="in" title="Zoom in (or scroll, or pinch)" aria-label="Zoom in">+</button>
        <button data-zoom="out" title="Zoom out" aria-label="Zoom out">−</button>
        <button data-zoom="fit" title="The whole city">City</button>
      </div>
      <div class="legend">
        <span><i style="background:#e3a23b"></i>Russo</span>
        <span><i style="background:#5f9fb8"></i>Calloway</span>
        <span><i style="background:#b48ab0"></i>Hollis</span>
        <span class="key" id="map-key"></span>
      </div>
    </div>
    <aside class="side" id="side"></aside>
  </div>
`;
/** Phones show paperwork as ordinary pages, not as a layer that scrolls on its own. */
const narrow = window.matchMedia('(max-width: 860px)');
let shownOverlay = '';
const bar = document.getElementById('bar')!;
const side = document.getElementById('side')!;
const overlay = document.getElementById('overlay')!;
const modesEl = document.getElementById('modes')!;
const keyEl = document.getElementById('map-key')!;
const MODE_KEY = 'capo-map-mode';

/** Switch the map mode, and remember it on this browser (a convenience: it's fine if storage is off). */
function setMode(m: MapMode): void {
  map.mode = m;
  try {
    localStorage.setItem(MODE_KEY, m);
  } catch {
    // Storage blocked: the mode just won't be remembered.
  }
  renderModes();
}

const tip = document.getElementById('tip')!;
const pickEl = document.getElementById('pick')!;
/** What's picked on the map (for the orders menu), and where the click was. */
let picked: { b: Building | null; p: Person | null; px: number; py: number; place?: Place | null } | null = null;
const map = new WardMap(document.getElementById('map') as HTMLCanvasElement);
try {
  const m = localStorage.getItem(MODE_KEY);
  if (MAP_MODES.some((x) => x.id === m)) map.mode = m as MapMode;
} catch {
  // Storage blocked: start on Turf.
}

// ---------------------------------------------------------------- helpers

const esc = (t: string | number) =>
  String(t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
const md = (t: string) => esc(t).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>');
const money = (n: number) => `${n < 0 ? '−' : ''}$${Math.abs(Math.round(n)).toLocaleString('en-US')}`;
const signed = (n: number) => (n > 0 ? `+${n}` : n < 0 ? `−${Math.abs(n)}` : '0');
const TRAIT: Record<string, string> = {
  hothead: 'Hothead',
  greedy: 'Greedy',
  cautious: 'Cautious',
  ambitious: 'Ambitious',
  oldworld: 'Old-world',
  loyal: 'Loyal',
  looselips: 'Loose lips',
};
const POSTURES: Posture[] = ['quiet', 'firm', 'loud'];

function mood(p: Person): { text: string; cls: string } {
  if (p.role === 'boss') return { text: 'The boss', cls: 'ok' };
  if (p.loyalty >= 70) return { text: 'Solid', cls: 'ok' };
  if (p.loyalty >= 45) return { text: 'Content', cls: '' };
  if (p.loyalty >= 30) return { text: 'Grumbling', cls: 'warn' };
  return { text: 'Restless', cls: 'warn' };
}

function statusOf(p: Person): string {
  return p.status === 'active'
    ? ''
    : p.status === 'wounded'
      ? 'In hospital'
      : p.status === 'jailed'
        ? 'In a cell'
        : p.status === 'dead'
          ? 'Dead'
          : 'Gone over';
}

function save(): void {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(s));
  } catch {
    /* storage unavailable: the game still runs */
  }
}

function load(): GameState | null {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const g = JSON.parse(raw) as GameState;
    return g.run || g.over ? null : g;
  } catch {
    return null;
  }
}

function newGame(lessons = true): void {
  stop();
  closePick();
  s = createGame((Math.random() * 2 ** 31) | 0, undefined, lessons);
  phase = 'paper';
  note = '';
  save();
  render();
  window.scrollTo({ top: 0 });
}

// ---------------------------------------------------------------- top bar

function renderBar(): void {
  const p = s.families.player;
  const cash = p.ledger
    .map(
      (l) =>
        `<div class="row"><span>${esc(l.label)}</span><em class="${l.amount < 0 ? 'neg' : ''}">${l.amount ? money(l.amount) : '·'}</em></div>`,
    )
    .join('');
  // The blocks we do business on, hottest first.
  const hotBlocks = allBlocks(s)
    .filter((id) => blockBuildings(s, id).some((b) => holder(b) === 'player'))
    .map((id) => ({ id, h: s.blockHeat[id] ?? 0 }))
    .filter((x) => x.h > 0)
    .sort((a, b) => b.h - a.h)
    .slice(0, 4);
  const hot = hotBlocks[0];
  const heat = p.heatLog
    .map((l) => `<div class="row"><span>${esc(l.label)}</span><em class="${l.amount > 0 ? 'neg' : ''}">${signed(l.amount)}</em></div>`)
    .join('');
  bar.innerHTML = `
    <div class="logo">Capo<small>Vertical slice · v2</small></div>
    <div class="stat"><b>${esc(monthName(s.month))}</b><span>Week ${weekNo(s)} of ${(s.lastMonth + 1) * WEEKS}</span></div>
    <div class="stat explain" tabindex="0"><b>${money(p.cash)}</b><span>Cash</span>
      <div class="why"><h4>${s.run ? 'This month so far' : 'Last month'}</h4>${cash || '<p>No money has moved yet.</p>'}</div></div>
    <div class="stat explain" tabindex="0"><b>${p.heat}${hot ? ` · ${hot.h}` : ''}</b><span>HQ heat${hot ? ' · hottest block' : ''}</span>
      <div class="heatbar"><i style="width:${p.heat}%"></i></div>
      <div class="why"><h4>Why HQ heat is ${p.heat}</h4>${heat || '<p>Nothing new this month.</p>'}
      <p style="margin-top:8px">HQ heat is about the family itself: loose talk, the papers, complaints. Above ${HQ_RAID_FROM} the police may raid HQ.</p>
      <h4 style="margin-top:10px">On our streets</h4>${
        hotBlocks.length
          ? hotBlocks
              .map(
                (x) =>
                  `<div class="row"><span>${esc(cap(blockName(s, x.id)))}</span><em class="${x.h >= SLOW_HEAT ? 'neg' : ''}">${x.h}</em></div>`,
              )
              .join('')
          : '<p>Quiet everywhere we do business.</p>'
      }
      <p style="margin-top:8px">Heat on a block brings raids on rackets there, and from ${SLOW_HEAT} slows every job there. See the Heat map.</p></div></div>
    <div class="stat explain" tabindex="0"><b>${owned(s, 'player').length} · ${protectedBy(s, 'player').length}</b><span>Owned · Paying</span>
      <div class="why"><h4>Your piece of the ward</h4><p>${owned(s, 'player').length} buildings owned, ${rackets(s, 'player').length} with a racket, ${protectedBy(s, 'player').length} shops paying protection.</p>
      ${RIVALS.map((f) => `<p style="margin-top:6px">${outfit(s, f)}: ${owned(s, f).length} owned, ${rackets(s, f).length} rackets, ${protectedBy(s, f).length} paying.</p>`).join('')}
      <p style="margin-top:6px">Score so far: ${Math.round(score(s, 'player')).toLocaleString('en-US')} (a win needs ${WIN_SCORE.toLocaleString('en-US')}).</p></div></div>
    <div class="stat"><b>${p.actions}</b><span>Meetings</span></div>
    <div class="spacer"></div>
    <button class="ghost" data-act="new">New game</button>
  `;
}

// ---------------------------------------------------------------- job lists

function jobStatus(j: Job, scope: string, plan?: JobPlan): { text: string; cls: string } {
  if (scope === 'plans') return { text: JOBS[j.kind].ongoing ? 'Ongoing' : 'One-off', cls: '' };
  // Waiting for hands: the plan says when someone frees up to take it.
  if (j.stalled && plan?.start && !JOBS[j.kind].ongoing) return { text: `Waits for free hands: ${when(plan)}`, cls: 'warn' };
  if (j.stalled && /hands|Nobody free/.test(j.stalled) && !JOBS[j.kind].ongoing) return { text: `${j.stalled}: not this week`, cls: 'bad' };
  if (j.stalled) return { text: j.stalled, cls: 'bad' };
  if (j.need === 0) return { text: JOBS[j.kind].ongoing ? 'Nothing to do yet' : 'Ready', cls: 'idle' };
  const car = j.car ? ' · car' : '';
  const who = squadNames(s, j);
  if (j.hoods < j.need) return { text: `${who}: ${j.hoods} of ${j.need} hands, only partly done${car}`, cls: 'warn' };
  const days = plan?.start && !JOBS[j.kind].ongoing ? ` · ${when(plan)}` : JOBS[j.kind].ongoing ? ' · every day' : '';
  return { text: `${who}${car}${days}`, cls: 'ok' };
}

/** "done this week", "about 2 weeks", "waits for hands until next week". Counted from now. */
function when(plan: JobPlan): string {
  const { start, end } = plan;
  if (!start || !end) return '';
  if (start > WEEK) return 'waits for hands until next week';
  if (end <= WEEK) return start === 1 ? `done this week (about ${end} day${end === 1 ? '' : 's'})` : `days ${start}-${end}, done this week`;
  return `about ${Math.ceil(end / WEEK)} weeks`;
}

/** A line under the list: how much of the month this crew's plan fills. */
function planSummary(p: Person, freeFrom: number[]): string {
  if (!freeFrom.length) return '';
  const idle = freeFrom.filter((d) => d < WEEK - 1);
  if (!idle.length) return '<p class="plan-sum">Every pair of hands is busy all week.</p>';
  const from = Math.min(...idle);
  const n = idle.length;
  const when = from ? `idle from about day ${from + 1}` : 'with nothing to do';
  if (p.idle !== 'rest')
    return `<p class="plan-sum">${n} of ${freeFrom.length} hands ${when}: they'll be ${IDLE_ORDERS[p.idle].doing}.</p>`;
  return `<p class="plan-sum idle">${n} of ${freeFrom.length} hands ${when}. Add jobs below, or give them a standing order.</p>`;
}

// ---------------------------------------------------------------- hoods

function statLine(h: { muscle: number; brains: number; nerve: number; charm: number }): string {
  const best = Math.max(h.muscle, h.brains, h.nerve, h.charm);
  const one = (k: string, v: number) => `<span class="${v === best ? 'top' : ''}" title="${k}">${k[0]}${v}</span>`;
  return `<span class="hstats">${one('Muscle', h.muscle)}${one('Brains', h.brains)}${one('Nerve', h.nerve)}${one('Charm', h.charm)}</span>`;
}

function xpPips(h: Hood): string {
  if (h.xp >= PROMOTE_XP) return '<span class="chip ok">Lieutenant material</span>';
  return `<span class="pips" title="Experience ${h.xp} of ${PROMOTE_XP} to be promoted">${'●'.repeat(h.xp)}${'○'.repeat(PROMOTE_XP - h.xp)}</span>`;
}

function hoodStatus(h: Hood): string {
  return h.status === 'wounded'
    ? '<span class="chip warn">In hospital</span>'
    : h.status === 'jailed'
      ? '<span class="chip warn">In a cell</span>'
      : '';
}

/** One hood in a crew: stats, experience, whose crew, and a promotion when earned. */
function hoodRow(h: Hood): string {
  const people = members(s, 'player');
  const opts = people
    .map(
      (p) =>
        `<option value="${p.id}" ${h.under === p.id ? 'selected' : ''}>${esc(p.role === 'boss' ? `${first(p)}'s crew (you)` : `${first(p)}'s crew`)}</option>`,
    )
    .join('');
  const promote = h.xp >= PROMOTE_XP ? actButton({ kind: 'promote', hood: h.id }, 'Promote (1 meeting)') : '';
  const fire = !atOrders(s)
    ? ''
    : `<button class="small ${firing === h.id ? 'danger' : ''}" data-fire="${h.id}" title="They leave the family. A loose-lipped one talks.">${firing === h.id ? `Let ${esc(hoodFirst(h))} go?` : 'Let go'}</button>`;
  return `<div class="hood ${h.status === 'active' ? '' : 'out'}" title="${esc(h.bio)}">
    <div class="hn"><b>${esc(hoodLabel(h))}</b>
      <small>${statLine(h)}${h.traits.map((t) => ` · ${TRAIT[t]}`).join('')}</small></div>
    <div class="hx">${hoodStatus(h)}${xpPips(h)}</div>
    <div class="hc">${people.length > 1 ? `<select data-movehood="${h.id}" aria-label="Whose crew ${esc(hoodFirst(h))} is in">${opts}</select>` : ''}${promote}${fire}</div>
  </div>`;
}

function jobList(p: Person, jobs: Job[], scope: 'orders' | 'plans'): string {
  const live = jobs.filter((j) => !j.done);
  const fc = scope === 'orders' ? forecast(s, p) : null;
  const rows = live
    .map((j, i) => {
      const plan = fc?.jobs[j.id];
      const st = jobStatus(j, scope, plan);
      const bar =
        plan?.start && plan.end
          ? `<i class="when" style="left:${(Math.min(WEEK, plan.start - 1) / WEEK) * 100}%;width:${(Math.max(0, Math.min(WEEK, plan.end) - plan.start + 1) * 100) / WEEK}%" aria-hidden="true"></i>`
          : '';
      return `<div class="job ${st.cls}">${bar}
        <span class="rank">${i + 1}</span>
        <div class="jt"><b>${esc(jobTitle(s, j))}</b><small>${esc(st.text)}</small></div>
        <div class="jbtns">
          <span class="mini" role="group" aria-label="Posture">${POSTURES.map((q) => `<button data-jposture="${q}" data-p="${p.id}" data-j="${j.id}" data-scope="${scope}" aria-pressed="${j.posture === q}" title="${q[0].toUpperCase() + q.slice(1)}">${q[0].toUpperCase()}</button>`).join('')}</span>
          <button class="ic" data-act="up" data-p="${p.id}" data-j="${j.id}" data-scope="${scope}" aria-label="Move up" ${i === 0 ? 'disabled' : ''}>↑</button>
          <button class="ic" data-act="down" data-p="${p.id}" data-j="${j.id}" data-scope="${scope}" aria-label="Move down" ${i === live.length - 1 ? 'disabled' : ''}>↓</button>
          <button class="ic" data-act="del" data-p="${p.id}" data-j="${j.id}" data-scope="${scope}" aria-label="Remove">✕</button>
        </div>
      </div>`;
    })
    .join('');
  return `<div class="jobs">${rows || '<p class="hint">No jobs. Add one below.</p>'}</div>${fc && live.length ? planSummary(p, fc.freeFrom) : ''}${addRow(p, scope)}`;
}

function addRow(p: Person, scope: string): string {
  const key = `${scope}:${p.id}`;
  const a = (adding[key] ??= { kind: '', target: '' });
  const mine = branchesOf(s, p);
  if (!mine.length) return '<p class="hint">Click their branches above to give them some, and they can take jobs.</p>';
  const kinds = mine
    .map((b) => {
      const info = BRANCHES.find((x) => x.id === b)!;
      return `<optgroup label="${esc(info.label)}">${jobsForBranch(b)
        .map((k) => `<option value="${k}" ${a.kind === k ? 'selected' : ''}>${esc(JOBS[k].label)}</option>`)
        .join('')}</optgroup>`;
    })
    .join('');
  const needsTarget = a.kind && JOBS[a.kind].target !== 'none';
  const ts = needsTarget ? targets(s, 'player', a.kind as JobKind) : [];
  const tsel = needsTarget
    ? `<select data-add="target" data-key="${key}" aria-label="Target">${ts.length ? '' : '<option value="">No valid target</option>'}${ts.map((t) => `<option value="${t.id}" ${a.target === t.id ? 'selected' : ''}>${esc(t.label)}</option>`).join('')}</select>`
    : '';
  const hint = a.kind ? `<small class="hint">${esc(JOBS[a.kind].hint)}</small>` : '';
  return `<div class="addjob">
    <select data-add="kind" data-key="${key}" aria-label="Add a job"><option value="">Add a job…</option>${kinds}</select>
    ${tsel}
    <button class="small" data-act="add" data-p="${p.id}" data-scope="${scope}" ${!a.kind || (needsTarget && !ts.length) ? 'disabled' : ''}>Add</button>
    ${hint}
  </div>`;
}

// ---------------------------------------------------------------- orders panel

function actButton(a: BossAction, text: string, extra = ''): string {
  const why = canAct(s, a);
  return `<button class="small" ${extra} data-boss='${esc(JSON.stringify(a))}' ${why ? `disabled title="${esc(why)}"` : ''}>${esc(text)}</button>`;
}

function personCard(p: Person, inRow = false): string {
  const m = mood(p);
  const st = statusOf(p);
  const boss = bossOf(s, 'player');
  const branches = branchesOf(s, p)
    .map((b) => `<span class="chip ok">${esc(BRANCHES.find((x) => x.id === b)!.label)}</span>`)
    .join('');
  const demand = p.demand
    ? `<div class="demand"><span>${esc(first(p))} ${esc(p.demand.text)}.${p.demand.age ? ` Waiting ${p.demand.age} month${p.demand.age > 1 ? 's' : ''}.` : ''}</span>${actButton({ kind: 'grant', lt: p.id }, 'Grant it (1 meeting)')}</div>`
    : '';
  const crew = crewOf(s, p);
  const hoods = `<div class="crew"><h4 class="sub">${esc(p.role === 'boss' ? 'Your crew' : `${first(p)}'s crew`)} (${crew.length})</h4>
    ${crew.map(hoodRow).join('') || `<p class="hint">${p.role === 'boss' ? 'Nobody. Send someone to recruit: see Finding men below.' : `Nobody yet. Move hoods across from ${esc(first(boss))}'s crew.`}</p>`}
  </div>`;
  return `<div class="lt ${p.status === 'active' ? '' : 'out'} ${p.role === 'boss' ? 'boss' : ''}">
    ${
      inRow
        ? ''
        : `<div class="lt-head"><span class="lt-name">${esc(p.name.split(' ')[0])} <q>${esc(p.nickname)}</q> ${esc(p.name.split(' ').slice(1).join(' '))}</span>
      <span class="chip ${st ? 'warn' : m.cls}" ${p.role === 'lt' ? 'title="Loyalty is hidden. This is how they seem."' : ''}>${st || m.text}</span></div>`
    }
    ${p.traits.length ? `<div class="chips">${p.traits.map((t) => `<span class="chip">${TRAIT[t]}</span>`).join('')}</div>` : ''}
    <div class="stats"><span>Muscle <b>${p.muscle}</b></span><span>Brains <b>${p.brains}</b></span><span>Nerve <b>${p.nerve}</b></span><span>Charm <b>${p.charm}</b></span></div>
    ${p.role === 'lt' ? `<div class="meter"><span>Ambition</span><div><i style="width:${p.ambition}%"></i></div></div>` : ''}
    ${p.role === 'lt' ? `<div class="lt-acts">${actButton({ kind: 'demote', lt: p.id }, 'Demote (1 meeting)', `title="Back to the street: branches and crew come to you. He won't like it."`)}</div>` : ''}
    <button class="resp" data-act="branches" data-p="${p.id}" aria-expanded="${editing === p.id}">
      <span class="chips">${branches || '<span class="hint">No branches yet</span>'}</span>
      <span class="resp-edit">${editing === p.id ? 'Done' : 'Change'}</span>
    </button>
    ${editing === p.id ? branchEditor(p) : ''}
    ${idleControl(p)}
    ${demand}
    ${jobList(p, p.jobs, 'orders')}
    ${hoods}
  </div>`;
}

/** The standing order for this person's idle hoods. */
function idleControl(p: Person): string {
  const orders = Object.keys(IDLE_ORDERS) as IdleOrder[];
  return `<div class="idle-order"><span>When idle</span><span class="seg" role="group" aria-label="What ${esc(first(p))}'s idle hoods do">${orders
    .map(
      (o) =>
        `<button data-idle="${p.id}|${o}" aria-pressed="${p.idle === o}" title="${esc(IDLE_ORDERS[o].hint)}">${esc(IDLE_ORDERS[o].label)}</button>`,
    )
    .join('')}</span></div>`;
}

function lessonCard(): string {
  if (!s.lessons.on) return '';
  const l = currentLesson(s);
  if (!l)
    return `<section class="lesson"><h3>Lessons</h3><p class="hint">All ${LESSONS.length} lessons done. The rest of the season is yours.</p></section>`;
  if (lessonFolded)
    return `<section class="lesson folded"><div class="lesson-head"><h3>Lesson ${s.lessons.index + 1}: ${esc(l.title)}</h3><button class="link" data-act="lesson-fold">Show</button></div><p class="goal">Goal: ${esc(l.goal)}</p></section>`;
  return `<section class="lesson">
    <div class="lesson-head"><h3>Lesson ${s.lessons.index + 1} of ${LESSONS.length}</h3><span><button class="link" data-act="lesson-fold">Hide</button> · <button class="link" data-act="lessons-off">Turn lessons off</button></span></div>
    <h2>${esc(l.title)}</h2>
    <p>${md(l.body)}</p>
    <p class="goal">Goal: ${esc(l.goal)}</p>
  </section>`;
}

function candidates(): string {
  if (!s.candidates.length) return '';
  return `<section><h3>Asking for work</h3>${s.candidates
    .map((i) => {
      const r = POOL[i];
      return `<div class="lt candidate"><div class="lt-head"><span class="lt-name">${esc(r.name.split(' ')[0])} <q>${esc(r.nickname)}</q> ${esc(r.name.split(' ').slice(1).join(' '))}</span></div>
        <div class="chips">${r.traits.map((t) => `<span class="chip">${TRAIT[t]}</span>`).join('')}</div>
        <div class="stats"><span>Muscle <b>${r.s[0]}</b></span><span>Brains <b>${r.s[1]}</b></span><span>Nerve <b>${r.s[2]}</b></span><span>Charm <b>${r.s[3]}</b></span></div>
        <p class="hint">${esc(r.pitch)} Experienced: ready to be promoted.</p>
        ${actButton({ kind: 'enlist', pool: i }, 'Take them on (free)')}</div>`;
    })
    .join('')}</section>`;
}

/**
 * Who runs what, opened from a person's branches. On the boss's card every
 * branch can go to anyone; on a lieutenant's, each branch is theirs or not.
 */
function branchEditor(p: Person): string {
  const fam = s.families.player;
  const people = members(s, 'player');
  const areas = [...new Set(BRANCHES.map((b) => b.area))];
  const mineCount = branchesOf(s, p).length;
  const control = (b: (typeof BRANCHES)[number]): string => {
    if (p.role === 'lt') {
      const theirs = fam.branches[b.id] === p.id;
      const full = !theirs && mineCount >= MAX_BRANCHES;
      const now = person(s, fam.branches[b.id])!;
      return `<button class="small" data-branch-give="${p.id}|${b.id}" ${full ? `disabled title="${esc(first(p))} already runs ${MAX_BRANCHES}"` : ''}>${
        theirs ? 'Take it back' : `Give to ${esc(first(p))}${now.role === 'lt' ? ` (from ${esc(first(now))})` : ''}`
      }</button>`;
    }
    const opts = people
      .map((x) => {
        const full = x.role === 'lt' && branchesOf(s, x).length >= MAX_BRANCHES && fam.branches[b.id] !== x.id;
        const tag = x.role === 'boss' ? ' (you)' : full ? ' (full)' : x.status !== 'active' ? ` (${statusOf(x).toLowerCase()})` : '';
        return `<option value="${x.id}" ${fam.branches[b.id] === x.id ? 'selected' : ''} ${full ? 'disabled' : ''}>${esc(first(x))}${tag}</option>`;
      })
      .join('');
    return `<select data-branch="${b.id}" aria-label="Who runs ${esc(b.label)}">${opts}</select>`;
  };
  const runsIt = (b: (typeof BRANCHES)[number]) => fam.branches[b.id] === p.id;
  return `<div class="resp-panel">
    <p class="hint">${
      p.role === 'boss'
        ? 'Every branch is run by you or a lieutenant (up to ' + MAX_BRANCHES + ' each). Its jobs move with it.'
        : `${esc(first(p))} can run up to ${MAX_BRANCHES} branches. Their jobs move with them, and stats that suit a branch work its jobs faster and safer.`
    }</p>
    ${note ? `<p class="hint" style="color:var(--lamp)">${esc(note)}</p>` : ''}
    <div class="branches">${areas
      .map(
        (area) =>
          `<div class="area"><h4>${esc(area)}</h4>${BRANCHES.filter((b) => b.area === area)
            .map((b) => {
              return `<div class="branch ${runsIt(b) ? 'mine' : ''}"><span><b>${esc(b.label)}</b><small>${esc(b.blurb)}. Suits ${b.stat}.</small></span>${control(b)}</div>`;
            })
            .join('')}</div>`,
      )
      .join('')}</div>
  </div>`;
}

/** Finding men: the recruiting grounds, who turns up at each, and how the block there feels about us. */
function findingMen(): string {
  const hoods = totalHoods(s, 'player');
  const boss = bossOf(s, 'player');
  const out = members(s, 'player').flatMap((m) => m.jobs.filter((j) => j.kind === 'recruit' && !j.done).map((j) => j.target));
  const rows = s.places
    .filter((c) => GROUNDS[c.kind])
    .sort((a, b) => travel(s, a, { x: boss.homeX, y: boss.homeY }) - travel(s, b, { x: boss.homeX, y: boss.homeY }))
    .map((c) => {
      const m = moodOf(s, 'player', blockId(c));
      const feel =
        m.goodwill >= LIKED_MOOD ? 'likes us: more men, and better' : m.fear >= 30 && m.goodwill < 10 ? 'fears us: fewer men' : 'neutral';
      const walk = travel(s, c, { x: boss.homeX, y: boss.homeY });
      return `<div class="supply"><span><b>${esc(cap(c.name))}</b><small>${esc(GROUNDS[c.kind]!.who)} · ${walk === 1 ? "an hour's" : `${walk} hours'`} walk · the block ${esc(feel)}</small></span>${
        out.includes(c.id) ? '<span class="chip ok">Someone is there</span>' : ''
      }</div>`;
    })
    .join('');
  return `<section>
    <h3>Finding men</h3>
    <p class="hint">Nobody walks in off the street. Give someone a <b>Recruit</b> job (Enforcement), or click a ground on the map: after a few days asking around you meet a few men (two as a rule) and take on any of them${
      has(s, 'player', 'recruiter') ? ' (your recruiter brings one more, and better)' : ''
    }. ${hoods} on the books, ${money(WAGE)} a week each.</p>
    ${rows}
  </section>`;
}

/** Guns, cars and liquor: what the family has, and buying more. */
function goods(): string {
  const fam = s.families.player;
  const hoods = totalHoods(s, 'player');
  const row = (what: Purchase, name: string, have: string) =>
    `<div class="supply"><span><b>${esc(name)}</b><small>${esc(have)}</small></span><button class="small" data-buy="${what}" ${fam.cash < priceOf(s, what) ? 'disabled title="Not enough cash"' : ''}>Buy (${money(priceOf(s, what))})</button></div>`;
  return `<section>
    <h3>Supplies</h3>
    ${row('gun', 'Pistols', `${fam.guns} for ${armedOf(hoods)}${fam.guns < gunHands(s, 'player') ? ': some go in bare-handed' : ': everyone is armed'}.`)}
    ${row('car', 'Cars', `${fam.cars} in the garage. Hits, takeovers and supply runs need one each.`)}
    <div class="supply"><span><b>Liquor</b><small>${fam.liquor} cases. Bars pour 4 a week each; stills make 6.</small></span></div>
  </section>`;
}

/** "5 hoods and 2 lieutenants": who the pistols have to go round. */
function armedOf(hoods: number): string {
  const lts = lieutenants(s, 'player').length;
  return `${hoods} hood${hoods === 1 ? '' : 's'}${lts ? ` and ${lts} lieutenant${lts === 1 ? '' : 's'}` : ''}`;
}

function meetings(): string {
  const fam = s.families.player;
  const lts = lieutenants(s, 'player').filter((l) => l.status === 'active');
  const spec = (k: SpecialistKind) => {
    const info = SPECIALISTS[k];
    const hired = fam.specialists.includes(k);
    return `<div class="meeting"><span><b>${esc(info.title)}</b>${hired ? ` · ${esc(info.name)}` : ''}<small>${esc(info.hint)}. ${money(info.retainer)} a week.</small></span>
      ${hired ? '<span class="chip ok">Hired</span>' : actButton({ kind: 'specialist', which: k }, 'Hire')}</div>`;
  };
  const ready = s.hoods.filter((h) => h.family === 'player' && h.xp >= PROMOTE_XP).length;
  return `<section>
    <h3>Meetings: ${fam.actions} left this month</h3>
    ${note ? `<p class="hint" style="color:var(--lamp)">${esc(note)}</p>` : ''}
    <div class="meeting"><span><b>Promote a lieutenant</b><small>${lieutenants(s, 'player').length} of ${LT_CAP}. Lieutenants come from your own hoods: anyone with ${PROMOTE_XP} experience can be promoted from their row in a crew. ${ready ? `${ready} ready now.` : 'Nobody is ready yet.'}</small></span></div>
    <h4 class="sub">Specialists</h4>
    ${(['consigliere', 'recruiter', 'armourer', 'mechanic', 'lawyer'] as SpecialistKind[]).map(spec).join('')}
    ${lts.length ? `<div class="meeting"><span><b>An envelope</b><small>Loyalty up. ${money(REWARD_COST)}.</small></span><select id="reward-lt" aria-label="Who gets the envelope">${lts.map((l) => `<option value="${l.id}">${esc(first(l))}</option>`).join('')}</select>${actButton({ kind: 'reward', lt: lts[0].id }, 'Give', 'data-pickreward="1"')}</div>` : ''}
  </section>`;
}

// ---------------------------------------------------------------- the orders screen: tabs

type Tab = 'desk' | 'ledger' | 'family' | 'streets' | 'business' | 'rivals';
const TABS: { id: Tab; label: string }[] = [
  { id: 'desk', label: 'Desk' },
  { id: 'ledger', label: 'Ledger' },
  { id: 'family', label: 'Family' },
  { id: 'streets', label: 'Streets' },
  { id: 'business', label: 'Business' },
  { id: 'rivals', label: 'Rivals' },
];
const TAB_KEY = 'capo-tab';
/** The open tab, remembered on this browser (a convenience: fine if storage is off). */
let tab: Tab = (() => {
  try {
    const v = localStorage.getItem(TAB_KEY);
    return TABS.some((x) => x.id === v) ? (v as Tab) : 'family';
  } catch {
    return 'family';
  }
})();
function setTab(v: Tab): void {
  tab = v;
  try {
    localStorage.setItem(TAB_KEY, v);
  } catch {
    // Storage blocked: the tab just won't be remembered.
  }
  render();
}
/** People whose cards are open (the rest show one line). */
const openCards = new Set<string>();
/** Whether the lesson card is folded away. */
let lessonFolded = false;

/** What needs attention on a tab, as a small count (0: nothing). */
function tabBadge(id: Tab): number {
  if (id === 'desk') return onDesk().length + lieutenants(s, 'player').filter((l) => l.demand).length;
  if (id === 'family') {
    const ours = members(s, 'player');
    const stalled = ours.flatMap((p) => p.jobs).filter((j) => !j.done && j.stalled).length;
    return stalled + ours.filter((p) => p.demand).length + s.candidates.length;
  }
  if (id === 'streets') return people(s, 'player').filter((x) => standing(x).score > 0).length;
  if (id === 'business') return s.families.player.actions;
  return 0;
}

function renderOrders(): string {
  const tabs = TABS.map((x) => {
    const n = tabBadge(x.id);
    return `<button role="tab" data-tab="${x.id}" aria-selected="${tab === x.id}">${esc(x.label)}${n ? `<i class="badge ${x.id === 'business' ? 'soft' : ''}">${n}</i>` : ''}</button>`;
  }).join('');
  return `
    ${lessonCard()}
    <nav class="tabs" role="tablist" aria-label="Orders">${tabs}</nav>
    <div class="tab-body" role="tabpanel">${tabBody()}</div>
    <section class="begin"><button class="primary" data-act="begin">Begin the week</button></section>`;
}

function tabBody(): string {
  switch (tab) {
    case 'desk':
      return deskPanel();
    case 'ledger':
      return ledgerPanel();
    case 'family': {
      const ours = members(s, 'player');
      return `${candidates()}
        <section><div class="tab-head"><h2>Orders for ${esc(weekName(s))}</h2></div>
          <p class="hint">Each person works down their own list, top first. Click someone to see and change their jobs.</p>
          <div class="rows">${ours.map((p) => personRow(p, ours.length === 1)).join('')}</div></section>
        ${findingMen()}`;
    }
    case 'streets':
      return peoplePanel();
    case 'business':
      return `${meetings()}${goods()}`;
    case 'rivals': {
      return RIVALS.map((f) => {
        const fam = s.families[f];
        return `<section>
      <h3>${esc(fam.name)}</h3>
      <p class="hint">Run by ${esc(bossOf(s, f).name)}. ${owned(s, f).length} buildings, ${protectedBy(s, f).length} shops paying. ${fam.notice ? 'He knows who you are.' : "He hasn't noticed you yet."} You only see his people near your shops and crews.</p>
      ${members(s, f)
        .map(
          (p) =>
            `<div class="stats"><span style="color:var(--${f === 'hollis' ? 'plum' : 'steel'})">${esc(label(p))}</span><span>${p.status === 'active' ? (visible(s, p) ? 'in sight' : 'whereabouts unknown') : statusOf(p).toLowerCase()}</span></div>`,
        )
        .join('')}
    </section>`;
      }).join('');
    }
  }
}

/** Short names for branches on a one-line card. */
const BRANCH_SHORT: Record<Branch, string> = {
  protection: 'Prot',
  enforcement: 'Enf',
  acquisitions: 'Acq',
  fronts: 'Fronts',
  speakeasies: 'Bars',
  gambling: 'Gamb',
  bootlegging: 'Boot',
  police: 'Police',
};

/** One line per person: who they are, what they run, how busy, and anything wrong. Click to open. */
function personRow(p: Person, alwaysOpen: boolean): string {
  const open = alwaysOpen || openCards.has(p.id);
  const plan = p.status === 'active' ? forecast(s, p) : null;
  const hands = plan?.freeFrom.length ?? 0;
  const idle = plan ? plan.freeFrom.filter((d) => d < WEEK - 1).length : 0;
  const busy = plan && hands ? Math.round((plan.freeFrom.reduce((n, d) => n + Math.min(WEEK, d), 0) / (hands * WEEK)) * 100) : 0;
  const jobs = p.jobs.filter((j) => !j.done);
  const stalled = jobs.filter((j) => j.stalled).length;
  const st = statusOf(p);
  const seems = mood(p);
  const chips = [
    st
      ? `<span class="chip warn">${esc(st)}</span>`
      : `<span class="chip ${seems.cls}" ${p.role === 'lt' ? 'title="Loyalty is hidden. This is how they seem."' : ''}>${esc(seems.text)}</span>`,
    stalled ? `<span class="chip warn">${stalled} stalled</span>` : '',
    p.demand ? '<span class="chip warn">Wants something</span>' : '',
    idle && !st
      ? `<span class="chip ${p.idle === 'rest' ? 'idle' : ''}">${idle} idle${p.idle === 'rest' ? '' : `: ${esc(IDLE_ORDERS[p.idle].label.toLowerCase())}`}</span>`
      : '',
  ].join('');
  const mine = branchesOf(s, p);
  const runs = mine.length === BRANCHES.length ? 'Runs every branch' : mine.map((b) => BRANCH_SHORT[b]).join(' · ');
  const row = `<button class="lt-row" data-open="${p.id}" aria-expanded="${open}" ${alwaysOpen ? 'disabled' : ''}>
      <span class="who-name"><b>${esc(first(p))}${p.nickname ? ` <q>${esc(p.nickname)}</q>` : ''}${open ? ` ${esc(p.name.split(' ').slice(1).join(' '))}` : ''}</b><small>${esc(runs || 'No branches')}</small></span>
      <span class="busy" title="About ${busy}% of the month's hands are spoken for"><i style="width:${busy}%"></i></span>
      <span class="row-facts"><small>${jobs.length} job${jobs.length === 1 ? '' : 's'}</small>${chips}</span>
    </button>`;
  return `<div class="person ${open ? 'open' : ''}">${row}${open ? personCard(p, true) : ''}</div>`;
}

// ---------------------------------------------------------------- watch panel

/** The day, the time and how far through the month we are. */
function clock(): string {
  const run = s.run!;
  const h = run.hour % 24;
  const time = h === 0 ? 'midnight' : h === 12 ? 'noon' : `${h % 12} ${h < 12 ? 'am' : 'pm'}`;
  const done = (Math.max(0, run.day - 1) + run.hour / HOURS) / DAYS;
  return `<div class="clock"><b>Day ${run.day}</b><span class="hint">${time}, ${esc(monthName(s.month))}</span></div>
      <div class="days"><i style="width:${Math.min(100, done * 100)}%"></i></div>`;
}

function renderWatch(): string {
  const run = s.run!;
  return `
    <section>
      <div id="clock">${clock()}</div>
      <div class="speed" role="group" aria-label="Speed">${['Pause', 'Slow', 'Normal', 'Fast'].map((t, i) => `<button class="small" data-speed="${i}" aria-pressed="${speed === i}">${t}</button>`).join('')}</div>
      <p class="hint">Changes of Plans left: ${run.changesLeft}. Big events stop the clock.</p>
    </section>
    <section><h3>Out on the street</h3>${members(s, 'player')
      .map((p) => {
        const jobs = p.jobs
          .map((j) => {
            const info = JOBS[j.kind];
            const pct = info.ongoing ? (j.stalled || !j.hoods ? 0 : 100) : Math.min(100, (j.progress / Math.max(1, j.days * HOURS)) * 100);
            const st = j.done
              ? 'Done'
              : j.stalled
                ? j.stalled
                : info.ongoing
                  ? j.hoods
                    ? 'Every day'
                    : 'Nothing to do'
                  : j.progress
                    ? `Day ${Math.ceil(j.progress / HOURS)} of ${j.days}`
                    : 'On the way';
            return `<div class="wjob ${j.stalled ? 'bad' : ''}"><span>${esc(jobTitle(s, j))}</span><small>${esc(st)}</small><div class="bar"><i style="width:${pct}%"></i></div></div>`;
          })
          .join('');
        const idle = p.status === 'active' ? idleHoods(s, p) : [];
        const loafing = idle.length
          ? `<span class="hint">${esc(idle.map(hoodFirst).join(', '))}: ${p.idle === 'rest' ? 'nothing to do' : IDLE_ORDERS[p.idle].doing}</span>`
          : '';
        return `<div class="lt ${p.status === 'active' ? '' : 'out'}"><div class="lt-head"><span class="lt-name">${esc(first(p))}</span><span class="chip">${statusOf(p) || `crew ${crewSize(s, p)} + 1`}</span></div>${p.pending ? `<span class="hint">Runner arrives day ${p.pending.arriveDay}</span>` : ''}${jobs || '<span class="hint">No jobs</span>'}${loafing}</div>`;
      })
      .join('')}</section>
    <section><h3>The word</h3><div class="ticker">${
      run.log
        .slice()
        .reverse()
        .filter((e) => !isRival(e.family) || /took|driven|hit|raid|gone over|muscled|new orders|wrecked|taken in/i.test(e.text))
        .slice(0, 14)
        .map(
          (e) =>
            `<p class="${e.family ?? 'none'}"><span>d${e.day}</span>${esc(isRival(e.family) ? `${outfit(s, e.family!)}: ${e.text}` : e.text)}</p>`,
        )
        .join('') || '<p class="none"><span></span>Quiet so far.</p>'
    }</div></section>`;
}

// ---------------------------------------------------------------- overlays

const KIND: Record<Card['kind'], string> = {
  hothead: 'Telegram',
  shopkeeper: 'From the street',
  fight: 'Trouble',
  cop: 'From the street',
  tail: 'Telephone call',
  emergency: 'Urgent',
  betrayal: 'A private word',
  offer: 'A business proposition',
  bail: 'Telephone call',
  snitch: 'A private word',
  tipoff: 'Word on the street',
  arrest: 'Telephone call',
  badnight: 'Urgent',
  favour: 'From the street',
  petition: 'From the street',
  reporter: 'A visitor',
  beatcop: 'A private word',
  sitdown: 'A message',
  grudge: 'From the street',
  recruits: 'Men looking for work',
};

function renderCard(c: Card): string {
  const alarm = c.kind === 'fight' || c.kind === 'emergency' || c.kind === 'tipoff' || c.kind === 'arrest' || c.kind === 'badnight';
  return `<div class="paper telegram" role="dialog" aria-modal="true" aria-labelledby="card-title">
    <div class="kind ${alarm ? 'alarm' : ''}"><span>${KIND[c.kind]}</span><span>Day ${c.day}, ${esc(monthName(s.month))}</span></div>
    <h2 id="card-title">${esc(c.title)}</h2>
    <p>${esc(c.text)}</p>
    ${c.advice ? `<p class="counsel"><b>${esc(SPECIALISTS.consigliere.name.split(' ').at(-1)!)}:</b> ${esc(c.advice)}</p>` : ''}
    <div class="opts">${c.options.map((o) => `<button class="opt" data-card="${c.id}" data-opt="${o.id}" ${o.disabled ? 'disabled' : ''}><b>${esc(o.label)}</b><small>${esc(o.hint)}</small></button>`).join('')}</div>
  </div>`;
}

function renderEdition(): string {
  const [lead, ...rest] = s.news;
  const count = (n: number, one: string, many: string): string => (n ? `${n} ${n === 1 ? one : many}` : '');
  const waiting = [
    count(onDesk().length, 'telegram', 'telegrams'),
    count(s.wire.length, 'rumour', 'rumours'),
    count(lieutenants(s, 'player').filter((l) => l.demand).length, 'request from the family', 'requests from the family'),
  ].filter(Boolean);
  const onDeskLine = waiting.length
    ? `${waiting.slice(0, -1).join(', ')}${waiting.length > 1 ? ' and ' : ''}${waiting.at(-1)} on your desk. `
    : '';
  return `<div class="paper edition" role="dialog" aria-modal="true" aria-labelledby="ed-title">
    <div class="masthead">
      <div class="dateline"><span>Vol. XLI · No. ${weekNo(s) + 111}</span><span>Two cents</span></div>
      <h1 id="ed-title">The Morning Edition</h1>
      <div class="dateline"><span>${esc(weekName(s).replace('the week of ', 'Week of '))}</span><span>All the news the captain allows</span></div>
    </div>
    <div class="stories">
      ${lead ? `<article class="story lead"><h2>${esc(lead.headline)}</h2><p>${esc(lead.body)}</p></article>` : ''}
      ${rest
        .slice(0, 5)
        .map((n) => `<article class="story"><h2>${esc(n.headline)}</h2><p>${esc(n.body)}</p></article>`)
        .join('')}
    </div>
    <p class="edition-foot">${onDeskLine}${s.run ? `The books close at the end of ${esc(monthName(s.month))}.` : `The ledger is made up for ${esc(monthName(Math.max(0, s.month - 1)))}.`}</p>
    <button class="primary go" data-act="to-work">To work</button>
  </div>`;
}

function renderPlans(): string {
  const people = members(s, 'player').filter((p) => p.status === 'active');
  return `<div class="paper plans" role="dialog" aria-modal="true" aria-labelledby="plans-title">
    <h2 id="plans-title">Change of Plans</h2>
    <p class="hint">Re-rank, add or drop jobs for the rest of the month. Your own list changes at once. A lieutenant at a building with a telephone hears now; anyone else waits for a runner, and keeps working the old list until it arrives.</p>
    <div class="grid">${people
      .map((p) => {
        const r = reach(s, p.id);
        return `<div class="lt"><div class="lt-head"><span class="lt-name">${esc(label(p))}</span></div>
          <span class="reach ${r.kind}">${esc(r.text)}</span>
          ${r.kind !== 'unavailable' ? jobList(p, plans[p.id] ?? p.jobs, 'plans') : ''}</div>`;
      })
      .join('')}</div>
    <div class="row"><button class="small" data-act="plans-cancel">Never mind</button><button class="primary" data-act="plans-go">Send the orders</button></div>
  </div>`;
}

function renderOver(): string {
  const o = s.over!;
  const verdict =
    o.result === 'win'
      ? 'A family to be reckoned with'
      : o.result === 'draw'
        ? 'A small outfit, still standing'
        : 'Back to the rented room';
  return `<div class="paper over" role="dialog" aria-modal="true" aria-labelledby="over-title">
    <div class="masthead"><div class="dateline"><span>Final edition</span><span>${esc(monthName(Math.min(s.month, s.lastMonth)))}</span></div></div>
    <h1 id="over-title">${esc(o.headline)}</h1>
    <p>${esc(o.text)}</p>
    <p class="verdict">${verdict}</p>
    <p class="hint" style="color:var(--paper-dim)">Score ${Math.round(score(s, 'player')).toLocaleString('en-US')}. A draw needs ${DRAW_SCORE.toLocaleString('en-US')}, a win ${WIN_SCORE.toLocaleString('en-US')}.</p>
    <div class="row center"><button class="primary" data-act="new">Play again with lessons</button><button class="small" data-act="new-nolessons">Without lessons</button></div>
  </div>`;
}

function renderOverlay(): void {
  let html = '';
  if (phase === 'over' && s.over) html = renderOver();
  else if (phase === 'paper') html = renderEdition();
  else if (phase === 'plans') html = renderPlans();
  else if (phase === 'watch' && s.run?.queue.length) {
    const c = s.run.queue[0];
    html = renderCard(c);
    map.focus(c.focus);
  }
  const keep = overlay.querySelector('.overlay')?.scrollTop ?? 0;
  overlay.innerHTML = html ? `<div class="overlay">${html}</div>` : '';
  // Full pages (the newspaper, Change of Plans, the final edition) replace the game view on phones.
  app.classList.toggle('screen', phase === 'paper' || phase === 'plans' || (phase === 'over' && !!s.over));
  const key = html ? `${phase}:${s.run?.queue[0]?.id ?? ''}` : '';
  const fresh = key !== shownOverlay;
  shownOverlay = key;
  const o = overlay.querySelector('.overlay');
  if (o && phase === 'plans') o.scrollTop = keep;
  else overlay.querySelector<HTMLButtonElement>('.opt:not(:disabled), .primary')?.focus({ preventScroll: true });
  // On a phone, bring anything new into view at the top of the page.
  if (html && fresh && narrow.matches) window.scrollTo({ top: 0 });
}

/** The map-mode switcher, and a legend that says what the current mode shows. */
function renderModes(): void {
  modesEl.innerHTML = MAP_MODES.map(
    (m) => `<button data-mode="${m.id}" aria-pressed="${map.mode === m.id}" title="${esc(m.key)}">${esc(m.label)}</button>`,
  ).join('');
  const mode = MAP_MODES.find((m) => m.id === map.mode)!;
  let key = mode.key;
  if (map.mode === 'income') {
    const ours = s.buildings.filter((b) => holder(b) === 'player');
    const took = ours.reduce((n, b) => n + b.took, 0);
    const short = ours.filter((b) => shortfall(b)).length;
    key = `Last month our places took ${money(took)}${short ? ` · ${short} came up short` : ''} (before wages and cuts) · ${key}`;
  }
  if (map.mode === 'wealth' || map.mode === 'income' || map.mode === 'heat' || map.mode === 'mood')
    key += ' · Outlines: who holds each place (solid: owns it, dashed: pays them)';
  const scale = (steps: Step[]) =>
    `<span class="scale">${steps.map((x) => `<span><i style="background:${x.colour}"></i>${esc(x.label)}</span>`).join('')}</span>`;
  keyEl.innerHTML =
    (map.mode === 'wealth'
      ? scale(WEALTH_SCALE)
      : map.mode === 'income'
        ? scale(INCOME_SCALE)
        : map.mode === 'heat'
          ? scale(HEAT_SCALE)
          : map.mode === 'mood'
            ? scale(MOOD_SCALE)
            : '') + `<span>${esc(key)}</span>`;
  const legend = keyEl.parentElement!;
  // Measured only while the map is on screen (on a phone the newspaper hides it, and everything measures zero).
  if (legend.offsetParent) map.keepClear(modesEl.offsetTop + modesEl.offsetHeight, legend.offsetHeight + 12);
}

function render(): void {
  map.setState(s);
  renderModes();
  map.showOrders = phase === 'orders';
  map.notices = phase === 'orders' || phase === 'paper' ? onDesk() : [];
  renderBar();
  side.innerHTML = phase === 'watch' || phase === 'plans' ? renderWatch() : renderOrders();
  renderOverlay();
  // The map menu follows the game: refreshed between months, gone when paperwork covers the map.
  if (picked && (phase === 'orders' || phase === 'watch')) renderPick();
  else if (picked) closePick();
}

// ---------------------------------------------------------------- the clock

function stop(): void {
  window.clearTimeout(timer);
  timer = 0;
}

function schedule(): void {
  stop();
  if (phase !== 'watch' || !speed || s.run?.queue.length) return;
  timer = window.setTimeout(tick, SPEEDS[speed]);
}

function tick(): void {
  timer = 0;
  if (phase !== 'watch') return;
  map.beginStep(SPEEDS[speed] || 600);
  const day = s.run?.day;
  const logged = s.run?.log.length;
  const r = stepHour(s);
  if (r === 'week') {
    phase = 'paper';
    note = '';
    save();
    render();
    return;
  }
  if (r === 'done') {
    endMonth(s);
    phase = s.over ? 'over' : 'paper';
    note = '';
    try {
      if (s.over) localStorage.removeItem(SAVE_KEY);
      else save();
    } catch {
      /* ignore */
    }
    render();
    return;
  }
  // Most hours only move people: redraw the clock and leave the panels be, unless the day turned or something happened.
  const clockEl = document.getElementById('clock');
  if (r === 'continue' && clockEl && s.run?.day === day && s.run?.log.length === logged) clockEl.innerHTML = clock();
  else render();
  schedule();
}

// ---------------------------------------------------------------- input

function draft(pid: string): Job[] {
  const p = person(s, pid)!;
  return (plans[pid] ??= p.jobs.filter((j) => !j.done).map((j) => ({ ...j })));
}

function onChange(e: Event): void {
  const el = e.target as HTMLSelectElement;
  const d = el.dataset;
  if (d.branch) {
    note = assignBranch(s, 'player', d.branch as Branch, el.value) ?? '';
    advanceLessons(s);
    return render();
  }
  if (d.movehood) {
    moveHood(s, d.movehood, el.value);
    advanceLessons(s);
    return render();
  }
  if (d.add && d.key) {
    const a = (adding[d.key] ??= { kind: '', target: '' });
    if (d.add === 'kind') {
      a.kind = el.value as JobKind | '';
      a.target = a.kind && JOBS[a.kind].target !== 'none' ? (targets(s, 'player', a.kind)[0]?.id ?? '') : '';
    } else a.target = el.value;
    render();
  }
}
app.addEventListener('change', onChange);
overlay.addEventListener('change', onChange);

document.addEventListener('click', (e) => {
  const el = (e.target as HTMLElement).closest<HTMLButtonElement>('button');
  if (!el || el.disabled) return;
  const d = el.dataset;
  const scope = d.scope ?? 'orders';

  // Orders given from the map menu.
  if (d.pickAdd) {
    const [runner, kind, target] = d.pickAdd.split('|');
    note = addJob(s, runner, kind as JobKind, target) ? '' : 'That order could not be given.';
    advanceLessons(s);
    save();
    return render();
  }
  if (d.pickDel) {
    const [who, job] = d.pickDel.split('|');
    removeJob(s, who, job);
    save();
    return render();
  }
  if (d.act === 'pick-close') return closePick();
  if (d.mode) return setMode(d.mode as MapMode);
  if (d.noteShow) return showNotice(Number(d.noteShow));
  if (d.noteHide) {
    dismissed.add(`${weekNo(s)}:${d.noteHide}`);
    return render();
  }
  if (d.tab) return setTab(d.tab as Tab);
  if (d.open) {
    if (openCards.has(d.open)) openCards.delete(d.open);
    else openCards.add(d.open);
    return render();
  }
  if (d.act === 'lesson-fold') {
    lessonFolded = !lessonFolded;
    return render();
  }
  if (d.act === 'people-all') {
    peopleAll = !peopleAll;
    return render();
  }
  if (d.act === 'desk-all') {
    deskAll = !deskAll;
    return render();
  }
  if (d.stance) {
    const [id, stance] = d.stance.split('|');
    setStance(s, 'player', id, stance as Stance);
    save();
    return render();
  }
  if (d.fire) {
    if (firing !== d.fire) {
      firing = d.fire;
      return render();
    }
    firing = null;
    note = fireHood(s, 'player', d.fire) ?? '';
    save();
    return render();
  }
  if (firing && !d.fire) firing = null;
  if (d.idle) {
    const [who, order] = d.idle.split('|');
    const p = person(s, who);
    if (p && p.family === 'player') p.idle = order as IdleOrder;
    save();
    return render();
  }
  if (d.act === 'branches' && d.p) {
    editing = editing === d.p ? null : d.p;
    note = '';
    return render();
  }
  if (d.branchGive) {
    const [who, branch] = d.branchGive.split('|');
    const theirs = s.families.player.branches[branch as Branch] === who;
    note = assignBranch(s, 'player', branch as Branch, theirs ? s.families.player.bossId : who) ?? '';
    advanceLessons(s);
    save();
    return render();
  }

  if (d.jposture && d.p && d.j) {
    if (scope === 'plans') {
      const j = draft(d.p).find((x) => x.id === d.j);
      if (j) j.posture = d.jposture as Posture;
    } else setPosture(s, d.p, d.j, d.jposture as Posture);
    return render();
  }

  if (d.boss) {
    let a = JSON.parse(d.boss) as BossAction;
    if (d.pickreward) a = { kind: 'reward', lt: (document.getElementById('reward-lt') as HTMLSelectElement).value };
    note = bossAction(s, a);
    save();
    return render();
  }

  if (d.zoom) {
    if (d.zoom === 'fit') map.zoomFit();
    else map.zoomAt(d.zoom === 'in' ? 1.5 : 1 / 1.5);
    return;
  }

  if (d.buy) {
    note = purchase(s, 'player', d.buy as Purchase) ?? '';
    return render();
  }

  if (d.speed) {
    speed = Number(d.speed);
    render();
    return schedule();
  }

  if (d.card && d.opt) {
    const c = s.run?.queue.find((x) => x.id === Number(d.card));
    if (!answer(s, Number(d.card), d.opt)) return;
    if (c?.kind === 'fight' && !['back', 'give'].includes(d.opt) && c.focus) map.flash(c.focus);
    map.focus(null);
    if (d.opt === 'replan') {
      plans = {};
      phase = 'plans';
    }
    render();
    return schedule();
  }

  switch (d.act) {
    case 'up':
    case 'down': {
      if (scope === 'plans') {
        const list = draft(d.p!);
        const i = list.findIndex((j) => j.id === d.j);
        const k = i + (d.act === 'up' ? -1 : 1);
        if (i >= 0 && k >= 0 && k < list.length) [list[i], list[k]] = [list[k], list[i]];
      } else moveJob(s, d.p!, d.j!, d.act === 'up' ? -1 : 1);
      return render();
    }
    case 'del':
      if (scope === 'plans') plans[d.p!] = draft(d.p!).filter((j) => j.id !== d.j);
      else removeJob(s, d.p!, d.j!);
      return render();
    case 'add': {
      const key = `${scope}:${d.p}`;
      const a = adding[key];
      if (!a?.kind) return;
      const target = JOBS[a.kind].target === 'none' ? null : a.target || null;
      if (scope === 'plans') {
        const list = draft(d.p!);
        if (!list.some((j) => j.kind === a.kind && j.target === target)) list.push(draftJob(s, a.kind, target));
      } else note = addJob(s, d.p!, a.kind, target) ? '' : 'That job is already on the list.';
      adding[key] = { kind: '', target: '' };
      return render();
    }
    case 'new':
      return newGame(true);
    case 'new-nolessons':
      return newGame(false);
    case 'lessons-off':
      s.lessons.on = false;
      advanceLessons(s);
      return render();
    case 'to-work':
      phase = 'orders';
      render();
      return window.scrollTo({ top: 0 });
    case 'begin':
      if (s.run?.paused) startWeek(s);
      else startMonth(s);
      phase = 'watch';
      if (!speed) speed = 2;
      render();
      if (window.matchMedia('(max-width: 860px)').matches) window.scrollTo({ top: 0, behavior: 'smooth' });
      return schedule();
    case 'plans-cancel':
      phase = 'watch';
      render();
      return schedule();
    case 'plans-go': {
      const changed: Record<string, Job[]> = {};
      for (const [id, list] of Object.entries(plans)) {
        const p = person(s, id);
        const before = p?.jobs
          .filter((j) => !j.done)
          .map((j) => `${j.id}:${j.posture}`)
          .join();
        if (p && before !== list.map((j) => `${j.id}:${j.posture}`).join()) changed[id] = list;
      }
      if (Object.keys(changed).length) changePlans(s, changed);
      phase = 'watch';
      render();
      return schedule();
    }
  }
});

document.addEventListener('pointerdown', (e) => {
  const t = e.target as HTMLElement;
  if (!t.closest('canvas')) tip.hidden = true;
  if (picked && !t.closest('canvas, #pick')) closePick();
});

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && picked) return closePick();
  // M cycles the map modes (not while typing in a field).
  if ((e.key === 'm' || e.key === 'M') && !(e.target as HTMLElement).closest('select, input, textarea')) {
    const i = MAP_MODES.findIndex((m) => m.id === map.mode);
    setMode(MAP_MODES[(i + 1) % MAP_MODES.length].id);
    return;
  }
  if (e.code !== 'Space' || phase !== 'watch' || s.run?.queue.length) return;
  if ((e.target as HTMLElement).closest('select, button, input')) return;
  e.preventDefault();
  speed = speed ? 0 : 2;
  render();
  schedule();
});

/** A civic place's name, ward and use, for the hover card and the orders menu. */
function placeInfo(c: Place): string {
  const ground = GROUNDS[c.kind];
  return `<b>${esc(cap(c.name))}</b>${esc(wardName(wardOf(s, c)))}<br>${esc(placeUse(c))}${
    ground ? `<br><span class="turf near">Recruiting ground: ${esc(ground.who)}</span>` : ''
  }`;
}

/** What a civic place is for, on hover. */
function placeUse(c: Place): string {
  const fig = (role: FigureRole) => s.figures.find((x) => x.role === role)?.name ?? 'nobody just now';
  switch (c.kind) {
    case 'precinct':
      return `${fig('captain')}'s office. His envelope keeps raids down across the city.`;
    case 'station':
      return 'The beat works out of here. Rackets within three streets of a station house are raided half as often again.';
    case 'courthouse':
      return 'Trials and bail. Men walk out of here looking for work; taking one on adds a little heat.';
    case 'cityhall':
      return 'The aldermen. Nothing to do here yet.';
    case 'newspaper':
      return `${fig('reporter')} works here.`;
    case 'church':
      return 'Charity on blocks within four streets goes through the church: half as much goodwill again. The parish sends loyal men.';
    case 'hospital':
      return 'Crews whose lieutenant lives within six streets can be back on their feet in a week, not a month.';
    case 'docks':
      return 'Liquor and dockhands. Strong backs looking for work.';
    case 'gym':
      return 'Fighters between bouts, and boys who want to be.';
    case 'railyard':
      return 'Drivers and brakemen: steady hands and steady nerve.';
    default:
      return 'Nothing to do here yet.';
  }
}

map.onHover = (b: Building | null, p: Person | null, px: number, py: number, place?: Place | null) => {
  if ((!b && !p && !place) || picked) {
    tip.hidden = true;
    return;
  }
  tip.innerHTML = place && !p ? placeInfo(place) : describe(b, p);
  tip.hidden = false;
  const wrap = tip.parentElement!.getBoundingClientRect();
  tip.style.left = `${Math.max(4, Math.min(px + 14, wrap.width - 250))}px`;
  tip.style.top = `${Math.max(4, Math.min(py + 14, wrap.height - 150))}px`;
};

// ---------------------------------------------------------------- orders from the map

const ORDER_VERB: Partial<Record<JobKind, string>> = {
  signup: 'Sign them up for protection',
  beat: 'Pay off the beat cops here',
  charity: 'Charity on this block',
  intimidate: 'Put the fear into this block',
  badmouth: 'Bad-mouth the rivals here',
  recruit: 'Recruit here',
  block: 'Sign up the whole block',
  guard: 'Guard it',
  warn: 'Warn them',
  rough: 'Rough them up',
  hit: 'Hit them',
  wreck: 'Wreck the back room',
  buy: 'Buy it',
  takeover: 'Take it over',
  fitout: 'Fit out a back room',
  phone: 'Put in a telephone',
};

/** The same three orders, against the owner behind a shop rather than the shop. */
const OWNER_VERB: Partial<Record<JobKind, string>> = { warn: 'Warn the owner', rough: 'Rough up the owner', hit: 'Hit the owner' };

function closePick(): void {
  picked = null;
  map.selected = null;
  map.selectedBlock = null;
  pickEl.hidden = true;
}

/** Info about what was clicked, plus the orders that make sense there (between months only). */
function renderPick(): void {
  if (!picked) return;
  const { b, p, px, py, place } = picked;
  const info = place && !b && !p ? placeInfo(place) : describe(b, p);
  let html = `<button class="ic close" data-act="pick-close" aria-label="Close">✕</button><div class="pick-info">${info}</div>`;
  const blk = b ? blockId(b) : null;
  if (phase === 'orders') {
    // The place, the owner behind it (a shop), and whoever was clicked (anyone but the boss).
    const ids = [b?.id, b && !isHome(b) ? `own:${b.id}` : undefined, p && p.role !== 'boss' ? p.id : undefined, place?.id].filter(
      (x): x is string => !!x,
    );
    const orders = ids.flatMap((id) => ordersFor(s, id));
    html += orders.length ? orderRows(orders) : '<p class="hint">Nothing to order here right now.</p>';
  } else if (phase === 'watch') {
    html += '<p class="hint">Orders are given between months. Use a Change of Plans if something comes up.</p>';
  }
  // The block around it: who it pays, and (between months) the order to sign up the lot.
  if (blk) {
    const bo = phase === 'orders' ? ordersFor(s, blk) : [];
    html += `<div class="pick-block"><div class="pick-info"><b>${esc(cap(blockName(s, blk)))}</b>${blockSummary(blk)}</div>${bo.length ? orderRows(bo) : ''}</div>`;
  }
  pickEl.innerHTML = html;
  pickEl.hidden = false;
  // Keep it inside the map, next to the click.
  const wrap = pickEl.parentElement!.getBoundingClientRect();
  const w = pickEl.offsetWidth;
  const h = pickEl.offsetHeight;
  pickEl.style.left = `${Math.max(4, Math.min(px + 14, wrap.width - w - 4))}px`;
  pickEl.style.top = `${Math.max(4, Math.min(py + 14, wrap.height - h - 4))}px`;
}

/** Who a block pays: "6 homes, 2 shops · 3 ours, 1 Calloway's, 4 pay nobody". */
function blockSummary(id: string): string {
  const bs = blockBuildings(s, id);
  const homes = bs.filter(isHome).length;
  const n = (f: FamilyId | null) => bs.filter((b) => holder(b) === f).length;
  const parts = [
    n('player') && `${n('player')} ours`,
    ...RIVALS.map((f) => n(f) && `${n(f)} ${outfit(s, f)}'s`),
    n(null) && `${n(null)} pay nobody`,
  ].filter(Boolean);
  const free = bs.filter((b) => !holder(b)).reduce((t, b) => t + b.protection, 0);
  return `${homes} homes, ${bs.length - homes} shops<br>${parts.join(' · ')}${free ? `<br>Up for grabs: ${money(free)} a week` : ''}${
    map.mode === 'income' ? blockBooks(bs) : map.mode === 'heat' ? blockHeatWhy(id) : map.mode === 'mood' ? blockMoodWhy(id) : ''
  }${stanceControl(id)}`;
}

/** Our stance on a block we hold something on: what we do there month in, month out. */
function stanceControl(id: string): string {
  if (!blockBuildings(s, id).some((b) => holder(b) === 'player')) return '';
  const now = s.families.player.stances[id] ?? 'firm';
  const buttons = (Object.keys(STANCES) as Stance[])
    .map(
      (k) =>
        `<button data-stance="${id}|${k}" aria-pressed="${now === k}" title="${esc(STANCES[k].hint)}">${esc(STANCES[k].label)}</button>`,
    )
    .join('');
  return `<div class="stance"><span>Stance here</span><span class="seg" role="group" aria-label="Our stance on this block">${buttons}</span><small>${esc(STANCES[now].hint)}</small></div>`;
}

/** On the Mood map: how a block feels about each family, and what moved it since last month began. */
function blockMoodWhy(id: string): string {
  const us = moodOf(s, 'player', id);
  const rows = s.moodLog
    .filter((l) => l.block === id)
    .map(
      (l) =>
        `<div class="books-row"><span>${esc(l.label)}<small>${l.family === 'player' ? 'Our' : `${outfit(s, l.family)}'s`} ${l.dial}</small></span><em>${signed(l.amount)}</em></div>`,
    );
  const doors = blockBuildings(s, id)
    .map(
      (b) =>
        `<div class="books-row"><span>${esc(b.name)}<small>${esc(cap(feeling(b.feel.player)))}${RIVALS.filter(
          (f) => b.feel[f].fear || b.feel[f].goodwill,
        )
          .map((f) => `; ${outfit(s, f)} ${b.feel[f].fear}/${b.feel[f].goodwill}`)
          .join(
            '',
          )}</small></span><em><i class="pip" style="background:${moodStep(b.feel.player).colour}"></i>${b.feel.player.fear}/${b.feel.player.goodwill}</em></div>`,
    )
    .join('');
  return `<div class="books"><b>Us: fear ${us.fear}, goodwill ${us.goodwill} (${esc(moodStep(us).label.toLowerCase())})</b><small>${RIVALS.map((f) => `${outfit(s, f)}: fear ${moodOf(s, f, id).fear}, goodwill ${moodOf(s, f, id).goodwill}. `).join('')}The block is the average of its doors.</small><h4 class="sub">Door by door (fear/goodwill)</h4>${doors}<h4 class="sub">This month</h4>${rows.join('') || '<small>Nothing new.</small>'}</div>`;
}

/** On the Heat map: how hot a block is, and what moved it since last month began. */
function blockHeatWhy(id: string): string {
  const h = s.blockHeat[id] ?? 0;
  const who = (f: FamilyId | null) => (f === 'player' ? 'us' : f ? outfit(s, f) : '');
  const rows = s.blockHeatLog
    .filter((l) => l.block === id)
    .map(
      (l) =>
        `<div class="books-row ${l.amount > 0 ? 'short' : ''}"><span>${esc(l.label)}${who(l.family) ? `<small>${esc(who(l.family))}</small>` : ''}</span><em>${signed(l.amount)}</em></div>`,
    );
  const effect =
    h >= SLOW_HEAT ? 'Jobs here take a day longer; rackets here risk raids.' : h ? 'Rackets here risk raids.' : 'No police to speak of.';
  return `<div class="books"><b>Heat ${h}</b><small>${effect}</small>${rows.join('') || '<small>Nothing new.</small>'}</div>`;
}

/** How one person feels about us, in words. */
function feeling(m: Mood): string {
  const step = moodStep(m).label;
  return step === 'Strangers'
    ? "doesn't know us"
    : step === 'Known'
      ? 'knows us'
      : step === 'Liked'
        ? 'likes us'
        : step === 'Feared'
          ? 'fears us'
          : 'respects us';
}

/** Lines for the tooltip: police on the block, and how the people here and the block feel about us. */
function heatLine(b: Building): string {
  const h = heatAt(s, b);
  const m = b.feel.player;
  const blk = moodOf(s, 'player', blockId(b));
  const who = isHome(b) ? 'The household' : 'The owner';
  return `${h ? `Block heat ${h}${h >= SLOW_HEAT ? ': jobs here slower' : ''}<br>` : ''}${
    m.fear || m.goodwill ? `${who}: ${feeling(m)} (fear ${m.fear}, goodwill ${m.goodwill})<br>` : ''
  }${blk.fear || blk.goodwill ? `The block: ${moodStep(blk).label.toLowerCase()} (fear ${blk.fear}, goodwill ${blk.goodwill})<br>` : ''}`;
}

/** On the Income map: what each of our places in a block took last month, and why any came up short. */
function blockBooks(bs: Building[]): string {
  const ours = bs.filter((b) => holder(b) === 'player').sort((a, b) => b.took - a.took);
  if (!ours.length) return '';
  const rows = ours.map((b) => {
    const l = incomeLabel(b);
    const why = shortfall(b) ?? (l.kind === 'new' ? 'new: nothing due yet' : l.kind === 'still' ? 'makes liquor for the bars' : '');
    return `<div class="books-row ${l.kind}"><span>${esc(b.name)}${why ? `<small>${esc(why)}</small>` : ''}</span><em>${esc(l.text === 'new' || l.text === 'still' ? '·' : l.text)}</em></div>`;
  });
  return `<div class="books"><b>Last month</b>${rows.join('')}</div>`;
}

/** The order buttons in the map menu. */
function orderRows(orders: ReturnType<typeof ordersFor>): string {
  return `<div class="pick-orders">${orders
    .map((o) => {
      const runner = person(s, o.runner)!;
      const who = runner.role === 'boss' ? 'you' : first(runner);
      const branch = BRANCHES.find((x) => x.id === JOBS[o.kind].branch)!.label;
      const target = building(s, o.target) ?? null;
      const extra = o.kind === 'buy' && target ? ` (${money(price(target, 'player'))})` : '';
      const title = (o.target.startsWith('own:') ? OWNER_VERB[o.kind] : undefined) ?? ORDER_VERB[o.kind] ?? JOBS[o.kind].label;
      if (o.queued) {
        const q = person(s, o.queued.person)!;
        const qj = q.jobs.find((j) => j.id === o.queued!.job);
        return `<div class="po queued"><span><b>${esc(title)}</b><small>On ${esc(q.role === 'boss' ? 'your' : `${first(q)}'s`)} list${qj?.stalled ? `: ${esc(qj.stalled)}` : ''}</small></span>
              <button class="small" data-pick-del="${q.id}|${o.queued.job}">Cancel</button></div>`;
      }
      return `<div class="po"><span><b>${esc(title)}${esc(extra)}</b><small>${esc(branch)}, by ${esc(who)}.<span class="po-hint"> ${esc(JOBS[o.kind].hint)}</span></small></span>
            <button class="small" data-pick-add="${o.runner}|${o.kind}|${o.target}">Order</button></div>`;
    })
    .join('')}</div>`;
}

map.onPick = (b: Building | null, p: Person | null, px: number, py: number, place?: Place | null) => {
  if (!b && !p && !place) return closePick();
  tip.hidden = true;
  picked = { b, p, px, py, place };
  map.selected = b ?? p;
  map.selectedBlock = b ? blockId(b) : null;
  renderPick();
};

/** The details shown on hover and at the top of the orders menu. */
// ---------------------------------------------------------------- people who matter

/** Show everyone we know, not just the ones who matter right now. */
let peopleAll = false;
const PEOPLE_SHOWN = 6;
const LEVELS: [JobKind, string][] = [
  ['warn', 'Warn'],
  ['rough', 'Rough up'],
  ['hit', 'Hit'],
];
const WHO_HEAD: Record<Who, string> = {
  rival: 'The other outfits',
  rivalHood: 'The other outfits',
  figure: 'The police and the press',
  owner: 'Shopkeepers',
  ownLt: 'Our own',
  ownHood: 'Our own',
};

/** Why someone matters to us, and how much (0: not right now). */
function standing(x: { id: string; who: Who }): { why: string; score: number } {
  const m = (k: string) => s.memory[k] ?? 0;
  const hurt = ['', ' We warned them once.', ' We had them beaten.'][Math.min(2, m(`hurt:${x.id}`))];
  switch (x.who) {
    case 'rival': {
      const p = person(s, x.id)!;
      const n = m(`trouble:${x.id}`);
      if (n) return { why: `Moved against our doors ${n === 1 ? 'once' : `${n} times`}.${hurt}`, score: 3 * n };
      return {
        why: `${p.role === 'boss' ? `Runs ${s.families[p.family].name.replace(/^The /, 'the ')}` : `One of ${outfit(s, p.family)}'s lieutenants`}.${hurt}`,
        score: p.role === 'boss' ? 1 : 0,
      };
    }
    case 'rivalHood':
      return { why: `In ${first(person(s, hood(s, x.id)!.under)!)}'s crew (${outfit(s, hood(s, x.id)!.family)}).${hurt}`, score: 0 };
    case 'figure': {
      const role = x.id.slice(4);
      if (role === 'patrolman') {
        const paid = m('patrolman.paid');
        if (m('patrolman.beaten')) return { why: 'We had him beaten. He remembers.', score: 3 };
        if (m('patrolman.complained')) return { why: 'Complained to the captain about us.', score: 3 };
        if (paid)
          return { why: `Taken ${paid} envelope${paid === 1 ? '' : 's'}. The next one is $${200 + 50 * paid}.`, score: paid >= 2 ? 3 : 1 };
        return { why: 'Walks our hottest beat.', score: 0 };
      }
      if (role === 'captain')
        return m('captain.hostile') > s.month
          ? { why: "Won't take our money, for now.", score: 3 }
          : { why: 'Runs the precinct. Takes envelopes, at a price.', score: 0 };
      if (role === 'reporter') {
        if (m('reporter.burned')) return { why: 'Has a grudge against us, and a newspaper.', score: 3 };
        if (m('reporter.paid')) return { why: `Takes our money and keeps asking questions.`, score: 2 };
        return { why: 'Crime reporter at the Evening Ledger.', score: s.families.player.heat >= 15 ? 1 : 0 };
      }
      return { why: 'Walks the beat we pay for.', score: 0 };
    }
    case 'owner': {
      const b = building(s, x.id.slice(4))!;
      const pays = b.protectedBy === 'player' ? 'Pays us' : b.protectedBy ? `Pays ${outfit(s, b.protectedBy)}` : 'Pays nobody';
      const feels = b.feel.player.fear || b.feel.player.goodwill ? ` ${cap(feeling(b.feel.player))}.` : '';
      if (`grudge:${b.id}` in s.memory) return { why: `${pays}, and holds a grudge.${feels}${hurt}`, score: 3 };
      return { why: `${pays}.${feels}${hurt}`, score: 0 };
    }
    case 'ownLt': {
      const p = person(s, x.id)!;
      const talk = s.wire.some((w) => w.text.includes(first(p)));
      const seems = p.loyalty < 30 ? 'Restless' : p.loyalty < 45 ? 'Grumbling' : '';
      if (talk || seems)
        return { why: `${[seems, talk ? 'talked about on the Wire' : ''].filter(Boolean).join('; ')}.${hurt}`, score: 2 + (talk ? 1 : 0) };
      return { why: `Runs ${branchesOf(s, p).length} branch${branchesOf(s, p).length === 1 ? '' : 'es'} for us.${hurt}`, score: 0 };
    }
    case 'ownHood': {
      const h = hood(s, x.id)!;
      return h.traits.includes('looselips')
        ? { why: `Loose lips.${hurt}`, score: 1 }
        : { why: `In ${first(person(s, h.under)!)}'s crew.${hurt}`, score: 0 };
    }
  }
}

/** The three levels as buttons, or the one already ordered (click to cancel). */
function levelButtons(id: string): string {
  const os = ordersFor(s, id);
  return LEVELS.map(([kind, word]) => {
    const o = os.find((x) => x.kind === kind);
    if (!o) return '';
    if (o.queued)
      return `<button class="small on" data-pick-del="${o.queued.person}|${o.queued.job}" title="On ${esc(first(person(s, o.queued.person)!))}'s list: click to cancel">${word} ✓</button>`;
    const by = person(s, o.runner)!;
    return `<button class="small" data-pick-add="${o.runner}|${kind}|${id}" title="${esc(`${JOBS[kind].hint} By ${by.role === 'boss' ? 'you' : first(by)}.`)}">${word}</button>`;
  }).join('');
}

/** Everyone we know, the ones who matter first, each with why and the three levels. */
function peoplePanel(): string {
  const all = people(s, 'player').map((x) => ({ ...x, ...standing(x) }));
  const matter = all.filter((x) => x.score > 0).sort((a, b) => b.score - a.score);
  const row = (x: (typeof all)[number]) =>
    `<div class="who"><span><b>${esc(x.label)}</b><small>${esc(x.why)}</small></span><span class="who-acts">${levelButtons(x.id)}</span></div>`;
  let body: string;
  if (peopleAll) {
    const heads = [...new Set(Object.values(WHO_HEAD))];
    body = heads
      .map((h) => {
        const xs = all.filter((x) => WHO_HEAD[x.who] === h).sort((a, b) => b.score - a.score);
        return xs.length ? `<h4 class="sub">${esc(h)}</h4>${xs.map(row).join('')}` : '';
      })
      .join('');
  } else body = matter.slice(0, PEOPLE_SHOWN).map(row).join('') || '<p class="hint">Nobody is giving us trouble. Yet.</p>';
  return `<section class="people"><h3>People who matter</h3><p class="hint">Anyone can be warned, roughed up or hit. Who they are sets the price.</p>${body}<button class="link" data-act="people-all">${
    peopleAll ? 'Show only those who matter' : `Show everyone we know (${all.length})`
  }</button></section>`;
}

// ---------------------------------------------------------------- the desk

/** Notices dismissed this session (by month and index): they leave the desk and the map. */
const dismissed = new Set<string>();
/** Show every notice on the desk, not just the first few. */
let deskAll = false;
/** How many notices the desk shows before "show all". */
const DESK_SHOWN = 6;
const LEVEL_WORD: Record<Notice['level'], string> = { alarm: 'Urgent', warn: 'Soon', info: 'Note' };
/** Which map mode shows a notice best. */
const NOTICE_MODE: Record<Notice['kind'], MapMode> = {
  heat: 'heat',
  hq: 'heat',
  raid: 'heat',
  stopped: 'income',
  slipping: 'income',
  short: 'income',
  rival: 'turf',
};

/** The notices still on the desk, with their index in s.notices. */
function onDesk(): (Notice & { i: number })[] {
  return s.notices.map((n, i) => ({ ...n, i })).filter((n) => !dismissed.has(`${weekNo(s)}:${n.i}`));
}

/** Show a notice: switch to the map mode that explains it, and pulse the place. */
function showNotice(i: number): void {
  const n = s.notices[i];
  if (!n) return;
  setMode(NOTICE_MODE[n.kind]);
  if (n.at) map.focus(n.at);
  if (narrow.matches) window.scrollTo({ top: 0, behavior: 'smooth' });
  render();
}

/** A notice as a telegram slip: who it's from, what happened, and Show and dismiss. */
function noticeRow(n: Notice & { i: number }): string {
  return `<div class="telegram-slip ${n.level}">
    <div class="slip-head"><span>Telegram</span><span>${LEVEL_WORD[n.level]}</span></div>
    <b>${esc(n.title)}</b><p>${esc(n.text)}</p>
    <div class="slip-acts">${n.at ? `<button class="small" data-note-show="${n.i}">Show on map</button>` : ''}<button class="small" data-note-hide="${n.i}" title="Done with it">File it</button></div>
  </div>`;
}

/** The consigliere's lines, with how sure he is. */
function adviceRows(): string {
  const b = s.briefing;
  if (!b?.advice.length) return '';
  const who = SPECIALISTS.consigliere.name.split(' ').at(-1);
  return `<div class="advice"><h4>${esc(who!)} says</h4>${b.advice
    .map((a) => `<p>${a.confidence ? `<em>${a.confidence}</em>` : ''}${esc(a.text)}</p>`)
    .join('')}</div>`;
}

/** The Desk tab: telegrams (the month's notices), the consigliere's note, word from the street, and demands. */
function deskPanel(): string {
  const all = onDesk();
  const shown = deskAll ? all : all.slice(0, DESK_SHOWN);
  const demands = lieutenants(s, 'player').filter((l) => l.demand);
  const telegrams = all.length
    ? shown.map((n) => noticeRow(n)).join('') +
      (all.length > DESK_SHOWN
        ? `<button class="link" data-act="desk-all">${deskAll ? 'Show fewer' : `Show all ${all.length}`}</button>`
        : '')
    : `<p class="hint">${s.notices.length ? 'All filed.' : 'No telegrams yet. They come at the end of each week.'}</p>`;
  const wire = s.wire.length
    ? s.wire.map((w) => `<p class="rumour"><em>${w.confidence}</em>${esc(w.text)}</p>`).join('')
    : '<p class="hint">Your informants heard nothing worth repeating.</p>';
  const home = demands.length
    ? demands.map((l) => `<p class="rumour"><b>${esc(label(l))}</b> ${esc(l.demand!.text)}.</p>`).join('')
    : '<p class="hint">Nobody is asking for anything. Yet.</p>';
  return `<section class="desk"><h3>Telegrams${all.length ? ` (${all.length})` : ''}</h3>${adviceRows()}${telegrams}</section>
    <section><h3>Word from the street</h3>${wire}</section>
    <section><h3>Trouble at home</h3>${home}</section>`;
}

/** The Ledger tab: last month's books, the month in numbers, and the last few months side by side. */
function ledgerPanel(): string {
  const p = s.families.player;
  // The ledger holds the month so far (or, before a month starts, all of last month); weekEnds marks each week's last line.
  const month = s.run ? s.month : Math.max(0, s.month - 1);
  const weeks = p.weekEnds.map((end, i) => ({ k: i + 1, lines: p.ledger.slice(p.weekEnds[i - 1] ?? 0, end) }));
  const last = weeks.at(-1);
  const lines = last?.lines ?? [];
  const ins = lines.filter((l) => l.amount > 0);
  const outs = lines.filter((l) => l.amount < 0);
  const notes = lines.filter((l) => !l.amount);
  const sum = (xs: { amount: number }[]) => xs.reduce((n, x) => n + x.amount, 0);
  const row = (l: { label: string; amount: number }) =>
    `<tr><td>${esc(l.label)}</td><td class="num">${l.amount > 0 ? money(l.amount) : ''}</td><td class="num">${l.amount < 0 ? money(-l.amount) : ''}</td></tr>`;
  const monthNet = sum(p.ledger.slice(0, p.weekEnds.at(-1) ?? 0));
  const book = last
    ? `<table class="book">
        <thead><tr><th>${esc(weekDate(month, last.k))}</th><th class="num">In</th><th class="num">Out</th></tr></thead>
        <tbody>${ins.map(row).join('')}${outs.map(row).join('')}</tbody>
        <tfoot>
          <tr><td>Totals</td><td class="num">${money(sum(ins))}</td><td class="num">${money(-sum(outs))}</td></tr>
          <tr class="net"><td>Net for the week</td><td class="num" colspan="2">${money(sum(lines))}</td></tr>
          <tr><td>${last.k === WEEKS ? `Net for ${esc(monthName(month))}` : `${esc(monthName(month))} so far`}</td><td class="num" colspan="2">${money(monthNet)}</td></tr>
          <tr><td>Cash in hand</td><td class="num" colspan="2">${money(p.cash)}</td></tr>
        </tfoot>
      </table>${notes.length ? `<div class="book-notes">${notes.map((l) => `<p>${esc(l.label)}</p>`).join('')}</div>` : ''}`
    : `<p class="hint">${money(p.cash)} in an envelope, two cousins and two pistols. A rented room on ${esc(streetOf({ y: bossOf(s, 'player').homeY }))}. The books start at the end of the first week.</p>`;
  const weekly =
    weeks.length > 1
      ? `<table class="book">
        <thead><tr><th>${esc(monthName(month))}</th><th class="num">In</th><th class="num">Out</th><th class="num">Net</th></tr></thead>
        <tbody>${weeks
          .map((w) => {
            const i = sum(w.lines.filter((l) => l.amount > 0));
            const o = sum(w.lines.filter((l) => l.amount < 0));
            return `<tr><td>${esc(weekDate(month, w.k))}</td><td class="num">${money(i)}</td><td class="num">${money(-o)}</td><td class="num">${money(i + o)}</td></tr>`;
          })
          .join('')}</tbody>
      </table>`
      : '';
  const facts = s.briefing ? `<div class="book-notes">${s.briefing.facts.map((f) => `<p>${esc(f)}</p>`).join('')}</div>` : '';
  const months = s.history;
  const trend = months.length
    ? `<table class="book">
        <thead><tr><th>Month</th><th class="num">Net</th><th class="num">In</th><th class="num">Held</th><th class="num">HQ heat</th></tr></thead>
        <tbody>${months
          .map(
            (m) =>
              `<tr><td>${esc(monthName(m.month))}</td><td class="num">${money(m.net)}</td><td class="num">${money(m.income)}</td><td class="num">${m.holds}</td><td class="num">${m.hq}</td></tr>`,
          )
          .join('')}</tbody>
      </table>`
    : '';
  const heat = p.heatLog.length
    ? `<table class="book"><thead><tr><th>HQ heat</th><th class="num">Change</th></tr></thead><tbody>${p.heatLog
        .map((l) => `<tr><td>${esc(l.label)}</td><td class="num">${signed(l.amount)}</td></tr>`)
        .join('')}</tbody></table>`
    : '';
  return `<section class="ledger-book"><h3>The ledger</h3>${book}</section>
    ${weekly ? `<section class="ledger-book"><h3>Week by week</h3>${weekly}</section>` : ''}
    ${facts ? `<section class="ledger-book"><h3>The month in numbers</h3>${facts}</section>` : ''}
    ${trend ? `<section class="ledger-book"><h3>Month by month</h3>${trend}</section>` : ''}
    ${heat ? `<section class="ledger-book"><h3>Heat</h3>${heat}</section>` : ''}`;
}

/** Notices about a place, for its tooltip. */
function noticesAt(b: Building): string {
  const here = onDesk().filter((n) => n.at && n.at.x === b.x && n.at.y === b.y);
  return here.map((n) => `<span class="turf far">${esc(n.title)}</span>`).join('');
}

function describe(b: Building | null, p: Person | null): string {
  let html = '';
  if (p) {
    const top = p.jobs.find((j) => !j.done && !j.stalled && j.hoods);
    html += `<b>${esc(label(p))}</b>${esc(s.families[p.family].name.replace(/^The /, ''))} · crew ${p.family === 'player' ? crewSize(s, p) : 'unknown'}${top && p.family === 'player' ? `<br>${esc(jobTitle(s, top))}` : ''}`;
  }
  if (b && isHome(b)) {
    const pays =
      b.protectedBy === 'player' ? 'Pays us protection' : b.protectedBy ? `Pays ${outfit(s, b.protectedBy)} protection` : 'Pays nobody';
    html += `${html ? '<hr style="border:0;border-top:1px solid #bbb;margin:6px 0">' : ''}<b>${esc(b.name)}</b>${esc(b.front)}, ${esc(streetOf(b))}, ${esc(wardName(wardOf(s, b)))}<br>${pays}<br>Protection: ${money(b.protection)} a week<br>${heatLine(b)}`;
    if (holder(b) !== 'player') {
      html += onTurf(s, 'player', b, b.id)
        ? '<span class="turf near">Next to our turf: easier to sign up</span>'
        : '<span class="turf far">Off our turf: harder and slower to sign up</span>';
    }
  } else if (b) {
    const who =
      b.owner === 'player'
        ? 'Ours'
        : b.owner
          ? `${outfit(s, b.owner)}'s`
          : b.protectedBy === 'player'
            ? 'Pays us protection'
            : b.protectedBy
              ? `Pays ${outfit(s, b.protectedBy)} protection`
              : 'Independent';
    html += `${html ? '<hr style="border:0;border-top:1px solid #bbb;margin:6px 0">' : ''}<b>${esc(b.name)}</b>${esc(streetOf(b))}<br>${who}<br>
      ${b.racket ? `Back room: ${b.racket}${b.raided ? ' (shut by a raid)' : ''}` : `Could hold a ${b.suits}`}<br>
      ${b.owner ? '' : `Protection: ${money(b.protection)} a week<br>`}${!b.owner && !isRival(b.protectedBy) ? `To buy: ${money(price(b, 'player'))}<br>` : ''}${b.telephone ? 'Telephone line<br>' : ''}${heatLine(b)}`;
    if (holder(b) !== 'player') {
      html += onTurf(s, 'player', b, b.id)
        ? '<span class="turf near">Next to our turf: easier to sign up</span>'
        : '<span class="turf far">Off our turf: harder and slower to sign up</span>';
    }
  }
  if (b) html += noticesAt(b);
  return html;
}

// ---------------------------------------------------------------- boot

function start(data?: Hot['data']): void {
  let restored: GameState | null = null;
  try {
    restored = data?.save ? (JSON.parse(data.save) as GameState) : null;
  } catch {
    restored = null;
  }
  s = restored ?? load() ?? createGame((Math.random() * 2 ** 31) | 0);
  phase = restored && data?.phase ? data.phase : s.over ? 'over' : s.run && !s.run.paused ? 'watch' : 'paper';
  if (phase === 'plans') phase = 'watch';
  if (phase === 'watch') speed = 0;
  render();
}

hot?.snapshot?.(() => ({ save: JSON.stringify(s), phase }));
if (hot?.ready) hot.ready(start);
else start(hot?.data);
