// How long jobs take, order to done, on autopilot: the measuring stick for the
// time knobs in src/sim/util.ts (see docs/TUNING.md).
//
// Usage: npm run jobtime -- [games] [--all]
//   games  seeded games to play (default 30)
//   --all  every family, not just ours

import { autoplay } from './autoplay';
import { HOURS, JOBS, JOB_TARGET_DAYS } from '../src/sim/util';
import type { FamilyId, GameState, JobKind } from '../src/sim/types';

interface Trip {
  kind: JobKind;
  family: FamilyId;
  /** Hours into the game when it was first on a list, when a squad took it, when work began, when it was done. */
  ordered: number;
  sent?: number;
  arrived?: number;
  done?: number;
}

export function measure(games: number): Trip[] {
  const trips: Trip[] = [];
  for (let seed = 1; seed <= games; seed++) {
    const seen = new Map<string, Trip>();
    let hour = 0;
    let last = '';
    autoplay(seed, false, false, true, (s: GameState) => {
      const run = s.run;
      if (!run) return;
      // Count hours played, not calls: a card stops the clock without an hour passing.
      const now = `${s.month}:${run.day}:${run.hour}`;
      if (now !== last) hour++;
      last = now;
      for (const p of s.people)
        for (const j of p.jobs) {
          if (JOBS[j.kind].ongoing) continue;
          let t = seen.get(j.id);
          if (!t) seen.set(j.id, (t = { kind: j.kind, family: p.family, ordered: hour }));
          if (t.sent === undefined && j.hoods) t.sent = hour;
          if (t.arrived === undefined && t.sent !== undefined && j.progress > 0) t.arrived = Math.max(t.sent, hour - 1);
          if (t.done === undefined && j.done) t.done = hour;
        }
    });
    trips.push(...seen.values());
  }
  return trips;
}

const days = (h: number) => (h / HOURS).toFixed(1).padStart(5);

function report(trips: Trip[], all: boolean): void {
  const groups = new Map<string, Trip[]>();
  for (const t of trips) {
    const k = all ? `${t.family.padEnd(7)} ${t.kind}` : t.kind;
    groups.set(k, [...(groups.get(k) ?? []), t]);
  }
  const target = JOB_TARGET_DAYS * HOURS;
  console.log(`Days from order to done, on autopilot. Target: most done within ${JOB_TARGET_DAYS} days.\n`);
  console.log(`${'job'.padEnd(all ? 20 : 12)}  done  open   wait  walk  work  total   p90  in time`);
  const rows = [...groups.entries()].map(([k, ts]) => {
    const done = ts.filter((t) => t.done !== undefined && t.sent !== undefined && t.arrived !== undefined);
    const avg = (f: (t: Trip) => number) => (done.length ? done.reduce((n, t) => n + f(t), 0) / done.length : 0);
    const totals = done.map((t) => t.done! - t.ordered).sort((a, b) => a - b);
    const inTime = done.length ? totals.filter((h) => h <= target).length / done.length : 0;
    return {
      k,
      done,
      open: ts.length - done.length,
      avg,
      total: avg((t) => t.done! - t.ordered),
      p90: totals[Math.floor(totals.length * 0.9)] ?? 0,
      inTime,
    };
  });
  for (const r of rows.filter((x) => x.done.length).sort((a, b) => b.total - a.total)) {
    console.log(
      `${r.k.padEnd(all ? 20 : 12)} ${String(r.done.length).padStart(5)} ${String(r.open).padStart(5)}  ${days(r.avg((t) => t.sent! - t.ordered))} ${days(r.avg((t) => t.arrived! - t.sent!))} ${days(r.avg((t) => t.done! - t.arrived!))} ${days(r.total)}  ${days(r.p90)}  ${`${Math.round(r.inTime * 100)}%`.padStart(4)} ${r.inTime >= 0.5 ? '' : '  <- slow'}`,
    );
  }
  console.log(
    '\nwait: on the list before a squad is free · walk: getting there · work: on the spot · open: never finished (often a target that went to someone else)',
  );
}

if (process.env.CAPO_JOBTIME) {
  const games = Number(process.argv.find((a) => /^\d+$/.test(a)) ?? 30);
  report(measure(games), process.argv.includes('--all'));
}
