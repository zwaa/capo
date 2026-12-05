// Family AI. The rival families use it every week; the autoplay script uses it for the
// Russo side too. It builds ranked job lists in the same format the player
// does, and only targets what its people could know about.

import { chance } from './rng';
import { blankJob } from './setup';
import type { FamilyId, GameState, JobKind, Person, Posture } from './types';
import {
  JOBS,
  active,
  allBlocks,
  branchesOf,
  blockCentre,
  blockFree,
  carPrice,
  isHome,
  crewSize,
  dist,
  gunPrice,
  hoodPrice,
  members,
  foesOf,
  isRival,
  owned,
  price,
  protectedBy,
  rackets,
  runner,
  targets,
  gunHands,
  hottestRacket,
  blockId,
  blockBuildings,
  building,
  holder,
  moodOf,
  person,
  WEEKS,
  travel,
  GROUNDS,
} from './util';

/** How often a family that's at odds leans on one of the other side's doors, per month. */
export const LEAN_CHANCE = 0.6;
/** At most this many of the other side's doors leaned on in a month. */
export const LEANS_PER_MONTH = 2;
/** A provoked family planning at a week's end leans on a door with this chance over the month (weekly plans lean on one at a time). */
const PROVOKED_LEAN = 0.95;

/** How angry (see Family.provoked) a family must be before it takes buildings by force. */
export const TAKEOVER_ANGER = 2;

/** Pay off the beat on a racket's block from this heat; stop paying once it's below the other line; at most this many blocks. */
const BEAT_FROM = 25;
const BEAT_STOP = 10;
const MAX_BEATS = 2;

/** Spend on goodwill (a generous stance) only with this much in hand; charity with this much. */
/** When provoked but not at war, Calloway sends someone to rough up our collector with this chance a month. */
const ROUGH_CHANCE = 0.2;
const GENEROUS_FROM = 3000;
const CHARITY_FROM = 2000;

/** How many more hands a person's list wants than their crew has. */
export const gapOf = (s: GameState, p: Person) =>
  p.jobs.reduce((n, j) => n + (JOBS[j.kind].ongoing ? 1 : j.kind === 'takeover' ? 4 : 2), 0) - crewSize(s, p);
/** Whoever in the family is shortest of hands for the jobs on their list (null if nobody is). */
export function shortest(s: GameState, f: FamilyId): Person | null {
  const short = members(s, f)
    .filter((p) => p.status === 'active')
    .sort((a, b) => gapOf(s, b) - gapOf(s, a))[0];
  return short && gapOf(s, short) > 0 ? short : null;
}
/** Recruiting jobs out at once, at most. */
const MAX_RECRUITING = 2;

export function planFamily(s: GameState, f: FamilyId): void {
  const fam = s.families[f];
  const foes = foesOf(f);
  // A rival turns on us once it has noticed us; our side (on autopilot) once any rival has.
  const aggressive = isRival(f) ? fam.notice : foes.some((x) => s.families[x].notice);
  const rival = isRival(f);
  const id = () => `j${s.nextId++}`;
  // Planning again at a week's end: monthly odds become weekly ones, so four weeks add up to the old month.
  const weekly = !!s.run?.paused;
  const odds = (p: number) => (weekly ? 1 - Math.pow(1 - p, 1 / WEEKS) : p);

  // An old order on a door the other side now holds on a truce block would break the truce: drop it.
  const breaksTruce = (target: string | null) => {
    const b = building(s, target);
    return !!b && !!s.truce && blockId(b) === s.truce.block && foes.includes(b.protectedBy!);
  };
  for (const p of members(s, f))
    p.jobs = p.jobs.filter((j) => !j.done && (!j.target || targets(s, f, j.kind).some((t) => t.id === j.target)) && !breaksTruce(j.target));

  const ensure = (kind: JobKind, want: boolean) => {
    const r = runner(s, f, JOBS[kind].branch);
    const has = r.jobs.some((j) => j.kind === kind);
    if (want && !has) r.jobs.push(blankJob(id(), kind));
    if (!want && has) r.jobs = r.jobs.filter((j) => j.kind !== kind);
  };
  const bars = rackets(s, f, 'speakeasy').length;
  const stills = rackets(s, f, 'still').length;
  ensure('collect', protectedBy(s, f).length > 0);
  ensure('runSpeak', bars > 0);
  ensure('runGamble', rackets(s, f, 'gambling').length > 0);
  ensure('distill', stills > 0);
  ensure('supply', stills > 0 && bars > 0 && fam.cars > 0);
  ensure('payoff', Math.max(fam.heat, hottestRacket(s, f)) > 25 && fam.cash > 400);

  // The beat: pay off the cops on the block of our hottest racket; drop it once the block has cooled.
  const police = runner(s, f, 'police');
  police.jobs = police.jobs.filter((j) => j.kind !== 'beat' || (s.blockHeat[j.target!] ?? 0) >= BEAT_STOP);
  const hotSpot = [...new Set(rackets(s, f).map((b) => blockId(b)))].sort((a, b) => (s.blockHeat[b] ?? 0) - (s.blockHeat[a] ?? 0))[0];
  const beats = police.jobs.filter((j) => j.kind === 'beat');
  if (
    hotSpot &&
    (s.blockHeat[hotSpot] ?? 0) >= BEAT_FROM &&
    fam.cash > 600 &&
    beats.length < MAX_BEATS &&
    !beats.some((j) => j.target === hotSpot)
  )
    police.jobs.push(blankJob(id(), 'beat', hotSpot));

  const oneOff = (kind: JobKind, target: string | null, posture: Posture = 'firm', max = 1) => {
    const r = runner(s, f, JOBS[kind].branch);
    if (r.jobs.filter((j) => j.kind === kind && !JOBS[kind].ongoing).length >= max || r.jobs.some((j) => j.target === target && target))
      return;
    r.jobs.push(blankJob(id(), kind, target, posture));
  };
  const home = runner(s, f, 'protection');
  const near = <T extends { x: number; y: number }>(xs: T[], from: Person = home) =>
    xs.sort((a, b) => travel(s, a, from) - travel(s, b, from));

  // Fear and goodwill. A stance on every block we hold: generous where we're rich and unloved,
  // iron fist where a hothead runs protection and the block doesn't fear us yet, firm otherwise.
  const ours = (id: string) => blockBuildings(s, id).filter((b) => holder(b) === f).length;
  for (const bid of allBlocks(s)) {
    const n = ours(bid);
    const m = moodOf(s, f, bid);
    if (!n) delete fam.stances[bid];
    else if (fam.cash > GENEROUS_FROM && n >= 3 && m.goodwill < 30) fam.stances[bid] = 'generous';
    else if (home.traits.includes('hothead') && m.fear < 30) fam.stances[bid] = 'ironfist';
    else delete fam.stances[bid];
  }
  // Charity where we hold the most and are liked the least.
  const cold = allBlocks(s)
    .filter((bid) => ours(bid) >= 2 && moodOf(s, f, bid).goodwill < 10)
    .sort((a, b) => ours(b) - ours(a))[0];
  if (cold && fam.cash > CHARITY_FROM) oneOff('charity', cold);
  // Protection: sign up the nearest free shop; once at war, muscle in on theirs.
  // Before the war, a rival keeps to its own end of the city: nearer its HQ than our boss's room.
  const hqAt = owned(s, f)[0] ?? home;
  const ourBoss = person(s, s.families.player.bossId)!;
  const inReach = (b: { x: number; y: number }) =>
    aggressive || !rival || travel(s, b, hqAt) <= travel(s, b, { x: ourBoss.homeX, y: ourBoss.homeY });
  const free = near(s.buildings.filter((b) => !isHome(b) && b.owner === null && b.protectedBy === null && inReach(b)));
  // An established outfit expands at its own pace: Calloway plans new sign-ups once a month, not every week.
  const expand = !(weekly && rival);
  if (expand)
    for (const b of free.slice(0, 2))
      if (travel(s, b, home) <= 7) oneOff('signup', b.id, home.traits.includes('hothead') ? 'loud' : 'firm', 2);
  // Homes come a block at a time: the nearest block with the most doors that pay nobody.
  const blocks = allBlocks(s)
    .map((id) => ({ id, at: blockCentre(s, id), n: blockFree(s, id).filter(isHome).length }))
    .filter((x) => x.n >= 2 && inReach(x.at) && travel(s, x.at, home) <= 6)
    .sort((a, b) => travel(s, a.at, home) - a.n - (travel(s, b.at, home) - b.n));
  if (expand && blocks[0] && crewSize(s, home) >= 2) oneOff('block', blocks[0].id, 'firm');
  // Once at odds, now and then lean on one of theirs: pressure, not shooting.
  if (aggressive) {
    const r = runner(s, f, 'protection');
    const truce = (b: { x: number; y: number }) => !!s.truce && blockId(b) === s.truce.block;
    for (const b of near(foes.flatMap((x) => protectedBy(s, x)).filter((x) => !truce(x))).slice(0, weekly ? 1 : LEANS_PER_MONTH)) {
      if (
        (weekly ? chance(s, odds(fam.provoked > 0 ? PROVOKED_LEAN : LEAN_CHANCE)) : fam.provoked > 0 || chance(s, LEAN_CHANCE)) &&
        !r.jobs.some((j) => j.target === b.id)
      )
        r.jobs.push(blankJob(id(), 'signup', b.id, 'firm'));
    }
  }

  // Property: buy when there's money; take by force once at war.
  const acq = runner(s, f, 'acquisitions');
  // An established outfit buys slowly; the newcomer buys whenever it can.
  const cap = rival ? (fam.notice ? 8 : 5) : 99;
  const margin = rival ? 800 : 250;
  const forSale = near(
    s.buildings.filter((b) => b.owner === null && !foes.includes(b.protectedBy!) && inReach(b) && fam.cash > price(b, f) + margin),
    acq,
  );
  if (forSale[0] && owned(s, f).length < cap && (f === 'player' || chance(s, odds(0.25)))) oneOff('buy', forSale[0].id);
  // Real violence only while provoked: after we hurt his people or took or wrecked his property.
  if (fam.provoked >= TAKEOVER_ANGER && rival && fam.cash > 1200 && chance(s, odds(0.35))) {
    const prize = near(
      foes.flatMap((x) => owned(s, x)).filter((x) => !s.truce || blockId(x) !== s.truce.block),
      acq,
    )[0];
    if (prize) oneOff('takeover', prize.id, 'loud');
  }
  const bare = owned(s, f).find((b) => !b.racket);
  if (bare && fam.cash > 450 && (f === 'player' || chance(s, odds(0.4)))) oneOff('fitout', bare.id);
  const hq = owned(s, f)[0];
  if (hq && !hq.telephone && fam.cash > 900) oneOff('phone', hq.id);

  // Enforcement: guard the best place if the enemy is close; settle grudges.
  const enf = runner(s, f, 'enforcement');
  const enemies = foes.flatMap((x) => active(s, x));
  const prized = owned(s, f)
    .filter((b) => b.racket)
    .sort((a, b) => Math.min(...enemies.map((p) => dist(p, a)), 99) - Math.min(...enemies.map((p) => dist(p, b)), 99))[0];
  if (aggressive && prized && !enf.jobs.some((j) => j.kind === 'guard')) enf.jobs.push(blankJob(id(), 'guard', prized.id));
  if (fam.grudge) {
    const victim = targets(s, f, 'hit').find((x) => foes.includes(person(s, x.id)?.family as FamilyId));
    if (victim) oneOff('hit', victim.id, 'loud');
    // One hit settles a grudge, however often we plan.
    fam.grudge = false;
  } else if (rival && fam.provoked >= 1 && chance(s, odds(ROUGH_CHANCE))) {
    // Provoked but not at war: beat the man who runs their collections, as a message.
    const collector = runner(s, 'player', 'protection');
    if (collector.status === 'active' && targets(s, f, 'rough').some((x) => x.id === collector.id)) oneOff('rough', collector.id);
  }

  // Supplies: arm everyone and keep a car.
  const buy = (what: 'gun' | 'car') => {
    const cost = what === 'gun' ? gunPrice(s, f) : carPrice(s, f);
    fam.cash -= cost;
    fam.ledger.push({ label: what === 'gun' ? 'A pistol' : 'A car', amount: -cost });
    if (what === 'gun') fam.guns++;
    else fam.cars++;
  };
  if (fam.cars < 1 && fam.cash > carPrice(s, f) + 600) buy('car');
  while (fam.guns < gunHands(s, f) && fam.cash > gunPrice(s, f) + 300) buy('gun');
  // Men: short of hands and able to pay, send someone to the nearest recruiting grounds (two at once if badly short).
  const recruiter = runner(s, f, 'enforcement');
  const out = recruiter.jobs.filter((j) => j.kind === 'recruit').length;
  const gap = members(s, f)
    .filter((p) => p.status === 'active')
    .reduce((n, p) => n + Math.max(0, gapOf(s, p)), 0);
  const want = gap <= 0 || fam.cash < hoodPrice(s, f) + 250 ? 0 : Math.min(MAX_RECRUITING, Math.ceil(gap / 6));
  const grounds = near(
    s.places.filter((c) => GROUNDS[c.kind] && !recruiter.jobs.some((j) => j.target === c.id)),
    recruiter,
  );
  for (let i = 0; i < want - out && grounds[i]; i++) recruiter.jobs.unshift(blankJob(id(), 'recruit', grounds[i].id));

  // Standing orders for idle hoods: whoever runs Protection drums up business; everyone else watches the turf.
  // The dial jobs only where they help a fight we're in: on a block where we're going after their doors,
  // frighten it if it doesn't fear us yet, and sour their name if it likes them.
  const contested = [
    ...new Set(
      members(s, f)
        .flatMap((p) => p.jobs)
        .filter((j) => j.kind === 'signup' && !j.done && foes.includes(building(s, j.target)?.protectedBy as FamilyId))
        .map((j) => blockId(building(s, j.target)!)),
    ),
  ];
  const scare = contested.find((bid) => moodOf(s, f, bid).fear < 30);
  if (scare) oneOff('intimidate', scare);
  const sour = contested.find((bid) => foes.some((x) => moodOf(s, x, bid).goodwill >= 15));
  if (sour) oneOff('badmouth', sour);

  for (const p of members(s, f)) p.idle = branchesOf(s, p).includes('protection') ? 'canvass' : 'patrol';

  // Recruiting first (one man for a few days, or a short-handed family never grows), then ongoing work, then one-off jobs.
  const rank = (k: JobKind) => (k === 'recruit' ? 0 : JOBS[k].ongoing ? 1 : 2);
  for (const p of members(s, f)) p.jobs.sort((a, b) => rank(a.kind) - rank(b.kind));
  if (weekly) return;
  fam.grudge = false;
  fam.provoked = Math.max(0, fam.provoked - 1);
}
