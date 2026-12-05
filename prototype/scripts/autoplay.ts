// Headless balance check: an AI plays the Russo side over many seeds.
// Usage: npm run sim -- [games]   (CAPO_RANDOM=1 answers cards at random,
// CAPO_NOLESSONS=1 plays without the tutorial lessons)
import { gapOf, planFamily, shortest } from '../src/sim/ai';
import {
  addJob,
  answer,
  HIRE_MARGIN,
  assignBranch,
  bossAction,
  canAct,
  createGame,
  endMonth,
  startMonth,
  startWeek,
  stepDay,
  stepHour,
  transferHoods,
  score,
  WIN_SCORE,
  DRAW_SCORE,
} from '../src/sim/engine';
import { currentLesson } from '../src/sim/lessons';
import { rand } from '../src/sim/rng';
import type { Branch, GameState } from '../src/sim/types';
import { PROMOTE_XP, bossOf, members, crewSize, lieutenants, owned, protectedBy, rackets, runner, totalHoods } from '../src/sim/util';

const PLAN: Branch[][] = [
  ['protection', 'enforcement'],
  ['speakeasies', 'gambling', 'bootlegging'],
  ['police', 'acquisitions', 'fronts'],
];

function manage(s: GameState): void {
  const fam = s.families.player;
  for (const c of [...s.candidates]) bossAction(s, { kind: 'enlist', pool: c });
  // Promote the most capable hood who has earned it, up to three lieutenants.
  if (lieutenants(s, 'player').length < 3) {
    const best = s.hoods
      .filter((h) => h.family === 'player' && h.status === 'active' && h.xp >= PROMOTE_XP)
      .sort((a, b) => b.muscle + b.brains + b.nerve + b.charm - (a.muscle + a.brains + a.nerve + a.charm))[0];
    if (best && crewSize(s, bossOf(s, 'player')) >= 3) bossAction(s, { kind: 'promote', hood: best.id });
  }
  lieutenants(s, 'player').forEach((l, i) => {
    // Someone inside or laid up can't run anything: the boss covers.
    for (const b of PLAN[i] ?? []) assignBranch(s, 'player', b, l.status === 'active' ? l.id : fam.bossId);
  });
  for (const k of ['recruiter', 'armourer', 'lawyer'] as const) {
    if (fam.cash > 1500 && canAct(s, { kind: 'specialist', which: k }) === null) bossAction(s, { kind: 'specialist', which: k });
  }
  for (const l of lieutenants(s, 'player')) {
    if (l.demand && canAct(s, { kind: 'grant', lt: l.id }) === null) bossAction(s, { kind: 'grant', lt: l.id });
  }
  planFamily(s, 'player');
  // Do what the police lesson asks, once: pay the captain for a month (planning drops it again if HQ stays cool).
  const lesson = currentLesson(s);
  if (lesson?.id === 'specialists' && fam.cash > 500 && canAct(s, { kind: 'specialist', which: 'recruiter' }) === null)
    bossAction(s, { kind: 'specialist', which: 'recruiter' });
  if (lesson?.id === 'fixing' && fam.cash > 400) {
    const r = runner(s, 'player', 'police');
    if (!r.jobs.some((j) => j.kind === 'payoff')) addJob(s, r.id, 'payoff', null);
  }
  // Spread the boss's hoods to lieutenants who need them.
  const boss = bossOf(s, 'player');
  for (const l of lieutenants(s, 'player').filter((x) => x.status === 'active')) {
    const want = l.jobs.length * 2 - crewSize(s, l);
    const spare = crewSize(s, boss) - 1;
    if (want > 0 && spare > 0) transferHoods(s, boss.id, l.id, Math.min(want, spare));
  }
  // Then move spare hands from any crew with room to whoever is shortest (new men join whoever found them).
  for (let i = 0; i < 20; i++) {
    const short = shortest(s, 'player');
    const donor = members(s, 'player')
      .filter((p) => p.status === 'active' && p !== short && gapOf(s, p) < 0 && crewSize(s, p) > 0)
      .sort((a, b) => gapOf(s, a) - gapOf(s, b))[0];
    if (!short || !donor) break;
    transferHoods(s, donor.id, short.id, 1);
  }
}

/** How many more hands the family's lists want than its crews have, all told. */
const familyGap = (s: GameState) =>
  members(s, 'player')
    .filter((p) => p.status === 'active')
    .reduce((n, p) => n + gapOf(s, p), 0);

/** Play a seeded game on autopilot. `onHour`, if given, sees the game after every hour played (for reports such as jobtime). */
export function autoplay(seed: number, verbose = false, random = false, lessons = true, onHour?: (s: GameState) => void): GameState {
  const s = createGame(seed, undefined, lessons);
  const pick = { rng: seed ^ 0x5eed };
  const prefs = [
    'leash',
    'lean',
    'bribe',
    'steady',
    'help',
    'stand',
    'accept',
    'lose',
    'guard',
    'lawyer',
    'sergeant',
    'fall',
    'smooth',
    'families',
    'promise',
    'drink',
    'more',
    'split',
    'carry',
    'pay',
    'buy',
  ];
  for (let guard = 0; guard < 30 && !s.over; guard++) {
    manage(s);
    startMonth(s);
    for (;;) {
      const r = onHour ? stepHour(s) : stepDay(s);
      onHour?.(s);
      if (r === 'done') break;
      if (r === 'week') {
        manage(s);
        startWeek(s);
      }
      if (r === 'card') {
        const c = s.run!.queue[0];
        const opts = c.options.filter((o) => !o.disabled && o.id !== 'replan');
        // Prefer the usual answers, but stop paying envelopes once they get greedy (they rise every time).
        const dear = (x: { id: string; label: string }) =>
          ['bribe', 'drink'].includes(x.id) && Number(/\$(\d+)/.exec(x.label)?.[1] ?? 0) > 300;
        // Men looking for work: hire as the rival does, only while someone is short of hands and with money to spare.
        const short = c.kind === 'recruits' && familyGap(s) > 0;
        const affordable = (x: { label: string }) => Number(/\$(\d+)/.exec(x.label)?.[1] ?? 0) + HIRE_MARGIN <= s.families.player.cash;
        const o = random
          ? opts[Math.floor(rand(pick) * opts.length)]
          : c.kind === 'recruits'
            ? (opts.find((x) => short && x.id.startsWith('take:') && affordable(x)) ?? opts.find((x) => x.id === 'none')!)
            : (opts.find((x) => prefs.includes(x.id) && !dear(x)) ?? opts.find((x) => !dear(x)) ?? opts[0]);
        answer(s, c.id, o.id);
      }
    }
    endMonth(s);
    if (verbose) {
      const p = s.families.player;
      const r = s.families.rival;
      console.log(
        `${String(s.month).padStart(2)} us $${p.cash} heat ${p.heat} own ${owned(s, 'player').length} prot ${protectedBy(s, 'player').length} rackets ${rackets(s, 'player').length} hoods ${totalHoods(s, 'player')} lts ${lieutenants(s, 'player').length} lesson ${s.lessons.index} | them $${r.cash} own ${owned(s, 'rival').length} prot ${protectedBy(s, 'rival').length} notice ${r.notice}`,
      );
      for (const n of s.news.slice(0, 2)) console.log('     *', n.headline);
    }
  }
  return s;
}

if (process.env.CAPO_AUTOPLAY) {
  const games = Number(process.argv.find((a) => /^\d+$/.test(a)) ?? 200);
  const tally = { win: 0, loss: 0, draw: 0, none: 0 };
  let lessonsDone = 0;
  const scores: number[] = [];
  for (let i = 1; i <= games; i++) {
    const s = autoplay(i, games === 1, !!process.env.CAPO_RANDOM, !process.env.CAPO_NOLESSONS);
    tally[s.over?.result ?? 'none']++;
    lessonsDone += s.lessons.index;
    // Games that ended early (a rival wiped out, or debts) aren't judged on the score.
    if (s.month >= s.lastMonth) scores.push(Math.round(score(s, 'player')));
    if (games === 1) console.log(s.over);
  }
  console.log(tally, { avgLessonsDone: (lessonsDone / games).toFixed(1) });
  if (process.argv.includes('--scores')) {
    // The score lines sit at the autopilot's 30th (draw) and 70th (win) percentiles: see docs/TUNING.md.
    scores.sort((a, b) => a - b);
    const pct = (p: number) => scores[Math.floor((p / 100) * (scores.length - 1))];
    console.log({ judged: scores.length, p30: pct(30), p70: pct(70), DRAW_SCORE, WIN_SCORE });
  }
}
