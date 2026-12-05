import { describe, expect, it } from 'vitest';
import { autoplay } from '../scripts/autoplay';
import { planFamily } from '../src/sim/ai';
import {
  addHeat,
  answer,
  addJob,
  addMood,
  desk,
  setStance,
  settleMood,
  signupOdds,
  allocate,
  coolBlocks,
  assignBranch,
  bossAction,
  canAct,
  changePlans,
  createGame,
  draftJob,
  endMonth,
  fireHood,
  forecast,
  hireHood,
  recruits,
  moveHood,
  moveJob,
  needFor,
  ordersFor,
  purchase,
  reach,
  startMonth,
  startWeek,
  stepDay,
} from '../src/sim/engine';
import { brief } from '../src/sim/brief';
import { LESSONS, advanceLessons } from '../src/sim/lessons';
import { POOL, blankJob, isLot } from '../src/sim/setup';
import type { GameState } from '../src/sim/types';
import {
  BRANCHES,
  LT_CAP,
  PROMOTE_XP,
  blockBuildings,
  blockId,
  bossOf,
  branchesOf,
  crewOf,
  crewSize,
  dist,
  gunHands,
  totalHoods,
  lieutenants,
  people,
  visible,
  onTurf,
  targets,
  turfAt,
  BLOCK_COOL,
  SLOW_HEAT,
  allBlocks,
  heatAt,
  nextBlocks,
  moodOf,
  CHARITY_GOODWILL,
  FEAR_FADE,
  DAYS,
  WEEK,
  WEEKS,
  LEGIT_TRADE,
  atOrders,
  holder,
  isHome,
  travel,
  stepTo,
  isRiver,
  isBridge,
  wardOf,
  patience,
  OFF_TURF_DAYS,
} from '../src/sim/util';

/** One day, carrying straight on at a week's end (orders unchanged). */
function step(s: GameState) {
  const r = stepDay(s);
  if (r === 'week') startWeek(s);
  return r;
}

/** Meet a few men at the docks, as a finished recruiting job would. */
function meetMen(s: GameState) {
  const docks = s.places.find((c) => c.kind === 'docks')!;
  s.market = recruits(s, 'player', docks, 9);
  return s.market;
}

/** Take Sal on (as the first lesson would) and promote him. */
function salAsLieutenant(s: GameState) {
  s.candidates.push(0);
  bossAction(s, { kind: 'enlist', pool: 0 });
  const sal = s.hoods.find((h) => h.name === 'Sal Benedetto')!;
  bossAction(s, { kind: 'promote', hood: sal.id });
  return lieutenants(s, 'player')[0];
}

describe('determinism', () => {
  it('same seed and same choices give the same game', () => {
    for (const seed of [1, 7, 42]) expect(JSON.stringify(autoplay(seed))).toBe(JSON.stringify(autoplay(seed)));
  });
  it('different seeds give different cities and different men to meet', () => {
    const at = (n: number) =>
      createGame(n)
        .buildings.map((b) => `${b.x},${b.y}`)
        .join();
    expect(at(1)).not.toBe(at(2));
    const men = (n: number) =>
      meetMen(createGame(n))
        .map((h) => h.name)
        .join();
    expect(men(1)).not.toBe(men(2));
  });
});

describe('starting from nothing', () => {
  it('starts with the boss, two named cousins, no lieutenants and no property', () => {
    const s = createGame(3);
    const boss = bossOf(s, 'player');
    expect(crewOf(s, boss).map((h) => h.name)).toEqual(['Vito Russo', 'Carlo Russo']);
    expect(lieutenants(s, 'player')).toHaveLength(0);
    expect(s.buildings.some((b) => b.owner === 'player' || b.protectedBy === 'player')).toBe(false);
    for (const b of BRANCHES) expect(s.families.player.branches[b.id]).toBe(boss.id);
  });
  it('the first lesson seeds a collect job and a sign-up', () => {
    const s = createGame(3);
    expect(bossOf(s, 'player').jobs.map((j) => j.kind)).toEqual(['collect', 'signup']);
  });
});

describe('jobs and squads', () => {
  it('hands out hands from the top of the list down', () => {
    const s = createGame(4);
    const boss = bossOf(s, 'player');
    // Doors that pay nobody (and aren't already on the list): one pair of hands each.
    const free = targets(s, 'player', 'signup')
      .map((t) => t.id)
      .filter((id) => !s.buildings.find((b) => b.id === id)!.protectedBy && !boss.jobs.some((j) => j.target === id));
    addJob(s, boss.id, 'signup', free[1]);
    addJob(s, boss.id, 'signup', free[2]);
    addJob(s, boss.id, 'signup', free[3]);
    allocate(s, 'player');
    // Two cousins plus the boss himself: three sign-ups run, the fourth stalls.
    const ups = boss.jobs.filter((j) => j.kind === 'signup');
    expect(ups.slice(0, 3).every((j) => j.hoods === 1)).toBe(true);
    expect(ups[3].stalled).toBeTruthy();
    for (let i = 0; i < 4; i++) moveJob(s, boss.id, ups[3].id, -1);
    expect(boss.jobs[0].id).toBe(ups[3].id);
    expect(boss.jobs[0].hoods).toBe(1);
  });
  it('each job takes whoever suits it best', () => {
    const s = createGame(4);
    const boss = bossOf(s, 'player');
    // Sign-ups run on charm: Carlo (6) talks better than the boss (5) or Vito (3).
    const top = boss.jobs.find((j) => j.kind === 'signup')!;
    const carlo = s.hoods.find((h) => h.name === 'Carlo Russo')!;
    expect(top.squad).toEqual([carlo.id]);
  });
  it('being in debt stalls only the jobs that cost money', () => {
    const s = createGame(4);
    const boss = bossOf(s, 'player');
    const shop = targets(s, 'player', 'signup')[0];
    s.buildings.find((b) => b.id === shop.id)!.protectedBy = 'player';
    s.families.player.cash = -200;
    addJob(s, boss.id, 'buy', targets(s, 'player', 'buy')[0].id);
    allocate(s, 'player');
    const collect = boss.jobs.find((j) => j.kind === 'collect')!;
    const buy = boss.jobs.find((j) => j.kind === 'buy')!;
    expect(collect.stalled).toBeNull();
    expect(collect.hoods).toBe(1);
    expect(buy.stalled).toMatch(/Needs \$/);
  });
  it('jobs needing a car stall without one', () => {
    const s = createGame(5);
    s.families.player.cash = 5000;
    const boss = bossOf(s, 'player');
    const victim = targets(s, 'player', 'takeover')[0];
    for (const h of [...meetMen(s)]) hireHood(s, 'player', h.id);
    const j = addJob(s, boss.id, 'takeover', victim.id)!;
    expect(j.stalled).toBe('No car');
    purchase(s, 'player', 'car');
    expect(j.stalled).toBeNull();
    expect(j.squad).toHaveLength(4);
  });
});

describe('orders from the map', () => {
  it('offers the orders that fit a target, to whoever runs the branch', () => {
    const s = createGame(13);
    const free = s.buildings.find((b) => !b.owner && !b.protectedBy)!;
    const kinds = ordersFor(s, free.id).map((o) => o.kind);
    expect(kinds).toContain('signup');
    expect(kinds).toContain('buy');
    expect(kinds).not.toContain('takeover');
    for (const o of ordersFor(s, free.id)) expect(o.runner).toBe(bossOf(s, 'player').id);
    const theirs = s.buildings.find((b) => b.owner === 'rival')!;
    expect(ordersFor(s, theirs.id).map((o) => o.kind)).toContain('takeover');
  });
  it('shows an order as queued once it is on a list', () => {
    const s = createGame(13);
    const free = s.buildings.find((b) => !b.owner && !b.protectedBy && !bossOf(s, 'player').jobs.some((j) => j.target === b.id))!;
    const buy = ordersFor(s, free.id).find((o) => o.kind === 'buy')!;
    expect(buy.queued).toBeNull();
    const j = addJob(s, buy.runner, 'buy', free.id)!;
    expect(ordersFor(s, free.id).find((o) => o.kind === 'buy')!.queued).toEqual({ person: buy.runner, job: j.id });
  });
});

describe('turf', () => {
  it('starts at the boss’s door and grows with every shop held', () => {
    const s = createGame(14);
    const boss = bossOf(s, 'player');
    expect(onTurf(s, 'player', { x: boss.homeX, y: boss.homeY })).toBe(true);
    expect(turfAt(s, boss.homeX, boss.homeY)).toBe('player');
    const far = s.buildings.filter((b) => !b.owner && !b.protectedBy).sort((a, b) => b.x - a.x)[0];
    expect(onTurf(s, 'player', far, far.id)).toBe(false);
    far.protectedBy = 'player';
    const next = { x: far.x, y: far.y + (far.y % 3 === 1 ? 1 : -1) };
    expect(onTurf(s, 'player', next)).toBe(true);
  });
  it('draws turf only on what a family holds, not the lots next to it', () => {
    const s = createGame(14);
    const free = s.buildings.filter((b) => !b.owner && !b.protectedBy && b.x > 4);
    const ours = free[0];
    ours.protectedBy = 'player';
    expect(turfAt(s, ours.x, ours.y)).toBe('player');
    const next = free.find((b) => dist(b, ours) === 1)!;
    expect(turfAt(s, next.x, next.y)).toBeNull();
  });
  it('makes sign-ups off our turf take longer', () => {
    const s = createGame(14);
    const boss = bossOf(s, 'player');
    const far = s.buildings.filter((b) => !b.owner && !b.protectedBy).sort((a, b) => b.x - a.x)[0];
    boss.jobs = [];
    addJob(s, boss.id, 'signup', far.id);
    startMonth(s);
    const offTurf = boss.jobs[0].days;
    s.run = null;
    far.protectedBy = null;
    s.buildings.find((b) => b.id !== far.id && !b.owner && dist(b, far) <= 2)!.protectedBy = 'player';
    startMonth(s);
    expect(offTurf - boss.jobs[0].days).toBe(OFF_TURF_DAYS);
  });
});

describe('homes and blocks', () => {
  it('fills every lot that is not a shop with a home, and homes are not for sale', () => {
    const s = createGame(14);
    let lots = 0;
    for (let y = 0; y < s.height; y++) for (let x = 0; x < s.width; x++) if (isLot(x, y)) lots++;
    // The civic places take some lots; homes and shops fill the rest.
    expect(s.buildings.length + s.places.length).toBe(lots);
    const homes = s.buildings.filter((b) => b.kind === 'home');
    expect(homes.length).toBeGreaterThan(10);
    expect(homes.every((b) => b.protection < 50)).toBe(true);
    const buyable = new Set(targets(s, 'player', 'buy').map((t) => t.id));
    expect(homes.some((b) => buyable.has(b.id))).toBe(false);
    // Calloway already collects on his own doorstep.
    expect(homes.some((b) => b.protectedBy === 'rival')).toBe(true);
  });
  it('records what each place paid at month end, and nothing for doors nobody collected', () => {
    const s = createGame(14);
    s.lessons.on = false; // the first lesson would put the collect job back
    const boss = bossOf(s, 'player');
    boss.jobs = [];
    const free = s.buildings.filter((b) => b.kind === 'shop' && !b.owner && !b.protectedBy);
    const [paid, front] = free;
    paid.protectedBy = 'player';
    front.owner = 'player';
    addJob(s, boss.id, 'collect', null);
    startMonth(s);
    let n = 0;
    while (step(s) !== 'done' && n++ < 200) if (s.run!.queue.length) s.run!.queue = [];
    endMonth(s);
    // Collected every week of the month: four weeks' protection, four weeks' honest trade.
    expect(paid.took).toBe(paid.protection * WEEKS);
    expect(front.took).toBe(LEGIT_TRADE * WEEKS);
    // Same door, nobody collecting next month: it pays nothing.
    boss.jobs = [];
    startMonth(s);
    n = 0;
    while (step(s) !== 'done' && n++ < 200) if (s.run!.queue.length) s.run!.queue = [];
    endMonth(s);
    expect(paid.protectedBy).toBe('player');
    expect(paid.took).toBe(0);
    expect(s.buildings.filter((b) => !b.owner && !b.protectedBy).every((b) => b.took === 0)).toBe(true);
  });
  it('a pair of hands collects from ten homes, or five shops', () => {
    const s = createGame(14);
    const boss = bossOf(s, 'player');
    boss.jobs = [];
    const collect = addJob(s, boss.id, 'collect', null)!;
    const free = s.buildings.filter((b) => !b.owner && !b.protectedBy);
    for (const b of free.filter((b) => b.kind === 'home').slice(0, 10)) b.protectedBy = 'player';
    expect(needFor(s, 'player', collect, boss)).toBe(1);
    for (const b of free.filter((b) => b.kind === 'shop').slice(0, 5)) b.protectedBy = 'player';
    expect(needFor(s, 'player', collect, boss)).toBe(2);
  });
  it('offers to sign up the block around any building', () => {
    const s = createGame(14);
    const boss = bossOf(s, 'player');
    const blk = blockId({ x: boss.homeX, y: boss.homeY });
    expect(ordersFor(s, blk).map((o) => o.kind)).toEqual(['block', 'beat', 'charity', 'intimidate']);
  });
  it('a block sign-up goes door to door through the block', () => {
    const s = createGame(14);
    const boss = bossOf(s, 'player');
    const blk = blockId({ x: boss.homeX, y: boss.homeY });
    boss.jobs = [];
    addJob(s, boss.id, 'block', blk, 'loud');
    startMonth(s);
    let n = 0;
    while (step(s) !== 'done' && n++ < 200) if (s.run!.queue.length) s.run!.queue = [];
    const ours = blockBuildings(s, blk).filter((b) => b.protectedBy === 'player');
    expect(ours.length).toBeGreaterThanOrEqual(3);
  });
});

describe('managing the crew', () => {
  it('a demoted lieutenant goes back to the street, and his branches and crew come home', () => {
    const s = createGame(14);
    const sal = salAsLieutenant(s);
    assignBranch(s, 'player', 'protection', sal.id);
    const cousin = crewOf(s, bossOf(s, 'player'))[0];
    moveHood(s, cousin.id, sal.id);
    s.families.player.actions = 2;
    bossAction(s, { kind: 'demote', lt: sal.id });
    expect(lieutenants(s, 'player')).toHaveLength(0);
    const boss = bossOf(s, 'player');
    expect(s.families.player.branches.protection).toBe(boss.id);
    expect(boss.jobs.some((j) => j.kind === 'collect')).toBe(true);
    const back = s.hoods.find((h) => h.name === 'Sal Benedetto')!;
    expect(back.under).toBe(boss.id);
    expect(back.xp).toBe(PROMOTE_XP);
    expect(back.loyalty).toBeLessThan(sal.loyalty);
    expect(cousin.under).toBe(boss.id);
  });
  it('lets a hood go; one with loose lips talks', () => {
    const s = createGame(14);
    const h = crewOf(s, bossOf(s, 'player'))[0];
    h.traits = ['looselips'];
    const heat = s.families.player.heat;
    expect(fireHood(s, 'player', h.id)).toBeNull();
    expect(s.hoods.includes(h)).toBe(false);
    expect(s.families.player.heat).toBeGreaterThan(heat);
  });
  it('hands freed by a finished job pick up the next one waiting', () => {
    const s = createGame(14);
    const boss = bossOf(s, 'player');
    boss.jobs = [];
    const near = s.buildings
      .filter((b) => b.kind === 'home' && !b.owner && !b.protectedBy)
      .sort((a, b) => dist(a, { x: boss.homeX, y: boss.homeY }) - dist(b, { x: boss.homeX, y: boss.homeY }));
    // Three hands, four one-hand jobs: the last waits for someone to finish.
    const jobs = near.slice(0, 4).map((b) => addJob(s, boss.id, 'signup', b.id, 'loud')!);
    const last = jobs[3];
    expect(last.stalled).toBeTruthy();
    const plan = forecast(s, boss).jobs[last.id];
    expect(plan.start).toBeGreaterThan(1);
    startMonth(s);
    let n = 0;
    while (step(s) !== 'done' && n++ < 200) if (s.run!.queue.length) s.run!.queue = [];
    expect(last.done || last.progress > 0).toBe(true);
  });
});

describe('standing orders for idle hoods', () => {
  it('idle hoods on patrol pile in when someone leans on a door nearby: fists, nobody dies', () => {
    const s = createGame(14, undefined, false);
    const boss = bossOf(s, 'player');
    boss.jobs = [];
    boss.idle = 'patrol';
    const home = { x: boss.homeX, y: boss.homeY };
    const shop = s.buildings.filter((b) => !b.owner && !b.protectedBy && dist(b, home) <= 2)[0];
    shop.protectedBy = 'player';
    const dutch = s.people.find((p) => p.id === 'dutch')!;
    dutch.jobs = [blankJob('jx', 'signup', shop.id, 'loud')];
    // Dutch starts round the corner, so he leans on the door in the first week, before Calloway plans again.
    dutch.x = dutch.homeX = shop.x;
    dutch.y = dutch.homeY = shop.y + (shop.y % 3 === 1 ? 1 : -1);
    s.families.rival.notice = true;
    allocate(s, 'rival');
    startMonth(s);
    let fightCards = 0;
    let n = 0;
    while (step(s) !== 'done' && n++ < 200) {
      fightCards += s.run!.queue.filter((c) => c.kind === 'fight').length;
      s.run!.queue = [];
    }
    expect(s.run!.log.some((l) => /scuffle|saw off/.test(l.text) && l.text.includes(shop.name))).toBe(true);
    expect(fightCards).toBe(0);
    expect(s.hoods.filter((h) => h.status === 'dead')).toHaveLength(0);
    expect(s.people.filter((p) => p.status === 'dead')).toHaveLength(0);
  });
  it('drumming up business signs up homes next to our turf, and leaves nothing on the list', () => {
    const s = createGame(14, undefined, false);
    const boss = bossOf(s, 'player');
    boss.jobs = [];
    boss.idle = 'canvass';
    startMonth(s);
    let n = 0;
    while (step(s) !== 'done' && n++ < 200) if (s.run!.queue.length) s.run!.queue = [];
    const ours = s.buildings.filter((b) => b.protectedBy === 'player');
    expect(ours.length).toBeGreaterThan(0);
    expect(ours.every((b) => b.kind === 'home')).toBe(true);
    endMonth(s);
    expect(boss.jobs.some((j) => j.auto)).toBe(false);
  });
});

describe('local heat', () => {
  const playMonth = (s: GameState) => {
    startMonth(s);
    let n = 0;
    while (step(s) !== 'done' && n++ < 200) if (s.run!.queue.length) s.run!.queue = [];
    endMonth(s);
  };
  it('heat from a place lands on its block, shared, and leaves HQ alone', () => {
    const s = createGame(14);
    const b = s.buildings.find((x) => x.owner === 'rival')!;
    const hq = s.families.player.heat;
    addHeat(s, 'player', 10, 'Gunfire', b);
    expect(heatAt(s, b)).toBe(10);
    expect(s.families.player.heat).toBe(hq);
    const far = s.buildings.find((x) => blockId(x) !== blockId(b))!;
    expect(heatAt(s, far)).toBe(0);
    expect(s.blockHeatLog.at(-1)).toMatchObject({ label: 'Gunfire', amount: 10, family: 'player' });
  });
  it('spreads a little to the blocks next door, then every block cools', () => {
    const s = createGame(14);
    const id = allBlocks(s)[4];
    s.blockHeat[id] = 50;
    coolBlocks(s);
    expect(s.blockHeat[id]).toBe(50 - BLOCK_COOL);
    for (const n of nextBlocks(s, id)) expect(s.blockHeat[n]).toBe(5 - BLOCK_COOL);
  });
  it('jobs on a hot block take a day longer', () => {
    const s = createGame(14);
    s.lessons.on = false;
    const boss = bossOf(s, 'player');
    boss.jobs = [];
    const b = s.buildings.find((x) => x.kind === 'shop' && !x.owner && !x.protectedBy)!;
    const j = addJob(s, boss.id, 'signup', b.id)!;
    const before = forecast(s, boss).jobs[j.id].end!;
    s.blockHeat[blockId(b)] = SLOW_HEAT;
    expect(forecast(s, boss).jobs[j.id].end).toBe(before + 1);
  });
  it('paying off the beat costs an envelope a month and cools that block, and a little around it', () => {
    const s = createGame(14);
    s.lessons.on = false;
    const boss = bossOf(s, 'player');
    boss.jobs = [];
    const id = blockId({ x: boss.homeX, y: boss.homeY });
    s.blockHeat[id] = 40;
    for (const n of nextBlocks(s, id)) s.blockHeat[n] = 20;
    expect(ordersFor(s, id).some((o) => o.kind === 'beat')).toBe(true);
    addJob(s, boss.id, 'beat', id);
    playMonth(s);
    expect(s.families.player.ledger.some((l) => l.label.startsWith('The beat on') && l.amount < 0)).toBe(true);
    expect(s.blockHeatLog).toContainEqual({ block: id, label: 'Beat cops paid to look the other way', amount: -10, family: 'player' });
    for (const n of nextBlocks(s, id))
      expect(s.blockHeatLog.some((l) => l.block === n && l.label === 'Beat cops next door paid off')).toBe(true);
  });
  it('a hot HQ gets raided: cash seized; a cool one does not', () => {
    const hot = createGame(14);
    hot.lessons.on = false;
    let raided = false;
    for (let m = 0; m < 4 && !raided; m++) {
      hot.families.player.heat = 100;
      hot.families.player.cash = 1000;
      playMonth(hot);
      raided = hot.families.player.ledger.some((l) => l.label === 'Cash seized in the raid on HQ');
    }
    expect(raided).toBe(true);
    const cool = createGame(14);
    cool.lessons.on = false;
    for (let m = 0; m < 4; m++) {
      cool.families.player.heat = 0;
      playMonth(cool);
      expect(cool.families.player.ledger.some((l) => l.label === 'Cash seized in the raid on HQ')).toBe(false);
    }
  });
});

describe('fear and goodwill', () => {
  const playMonth = (s: GameState) => {
    startMonth(s);
    let n = 0;
    while (step(s) !== 'done' && n++ < 200) if (s.run!.queue.length) s.run!.queue = [];
    endMonth(s);
  };
  const freeShop = (s: GameState) => s.buildings.find((x) => x.kind === 'shop' && !x.owner && !x.protectedBy)!;
  it('a block that fears or likes us is easier to sign up', () => {
    const s = createGame(14);
    const boss = bossOf(s, 'player');
    boss.jobs = [];
    const b = freeShop(s);
    const j = addJob(s, boss.id, 'signup', b.id)!;
    const cold = signupOdds(s, 'player', j, b);
    addMood(s, 'player', b, 'goodwill', 50, 'test');
    expect(signupOdds(s, 'player', j, b)).toBeGreaterThan(cold);
    expect(s.moodLog.at(-1)).toMatchObject({ family: 'player', dial: 'goodwill', amount: 50, label: 'test' });
  });
  it('a feared door keeps paying a month longer when nobody collects', () => {
    const s = createGame(14);
    s.lessons.on = false;
    bossOf(s, 'player').jobs = [];
    const b = freeShop(s);
    b.protectedBy = 'player';
    // Nearly two months uncollected: an ordinary door may give up within the month; a frightened one waits another
    // month, so it can't, whatever the dice say.
    b.uncollected = 2 * WEEKS - 1;
    addMood(s, 'player', b, 'fear', 60, 'test');
    expect(patience(s, 'player', b)).toBe(3 * WEEKS);
    playMonth(s);
    expect(b.protectedBy).toBe('player');
    expect(b.uncollected).toBe(3 * WEEKS - 1);
  });
  it('stances: generous costs money and builds goodwill; iron fist builds fear and heat; firm holds fear', () => {
    const s = createGame(14);
    const freeHere = (x: { owner: unknown; protectedBy: unknown }) => !x.owner && !x.protectedBy;
    const first = s.buildings.find((x) => freeHere(x) && x.x < 4)!;
    const [a, b, c] = s.buildings.filter((x) => freeHere(x) && blockId(x) === blockId(first));
    const blocks = [...new Set([a, b, c].map((x) => blockId(x)))];
    expect(blocks.length).toBe(1);
    const id = blocks[0];
    a.protectedBy = 'player';
    s.families.player.cash = 500;
    setStance(s, 'player', id, 'generous');
    settleMood(s);
    expect(s.families.player.cash).toBe(490);
    expect(moodOf(s, 'player', id).goodwill).toBe(5 - 1);
    setStance(s, 'player', id, 'ironfist');
    settleMood(s);
    expect(moodOf(s, 'player', id).fear).toBe(5 - FEAR_FADE);
    expect(s.blockHeat[id]).toBe(2);
    setStance(s, 'player', id, 'firm');
    const fear = moodOf(s, 'player', id).fear;
    settleMood(s);
    expect(moodOf(s, 'player', id).fear).toBe(fear);
    // Stances only stick where we hold something.
    setStance(s, 'player', 'blk2-2', 'ironfist');
    expect(s.families.player.stances['blk2-2']).toBeUndefined();
  });
  it('charity costs $150 and buys goodwill on the block', () => {
    const s = createGame(14);
    s.lessons.on = false;
    const boss = bossOf(s, 'player');
    boss.jobs = [];
    const id = blockId({ x: boss.homeX, y: boss.homeY });
    s.families.player.cash = 1000;
    addJob(s, boss.id, 'charity', id);
    playMonth(s);
    expect(s.families.player.ledger.some((l) => l.label.startsWith('Charity on') && l.amount === -150)).toBe(true);
    expect(s.moodLog.some((l) => l.block === id && l.dial === 'goodwill' && l.amount === CHARITY_GOODWILL)).toBe(true);
  });
  it('heat sours goodwill, and liked blocks send recruits', () => {
    const s = createGame(14);
    const id = blockId({ x: bossOf(s, 'player').homeX, y: bossOf(s, 'player').homeY });
    addMood(s, 'player', id, 'goodwill', 50, 'test');
    s.blockHeat[id] = 60;
    settleMood(s);
    expect(moodOf(s, 'player', id).goodwill).toBe(50 - 1 - 3);
    // A plain talker at the gym meets two men; once the gym's block likes us, three.
    const gym = s.places.find((c) => c.kind === 'gym')!;
    expect(recruits(s, 'player', gym, 5)).toHaveLength(2);
    addMood(s, 'player', blockId(gym), 'goodwill', 50, 'test');
    expect(recruits(s, 'player', gym, 5)).toHaveLength(3);
  });
});

describe('the desk', () => {
  it('lists hot blocks we do business on, a warm HQ, uncollected doors and idle back rooms, worst first', () => {
    const s = createGame(14);
    const [a, b] = s.buildings.filter((x) => x.kind === 'shop' && !x.owner && !x.protectedBy);
    a.protectedBy = 'player';
    a.uncollected = 1;
    b.owner = 'player';
    b.racket = 'speakeasy';
    // Only the front's honest trade came in: nobody ran the back room.
    b.took = LEGIT_TRADE * WEEKS;
    s.blockHeat[blockId(a)] = 45;
    s.families.player.heat = 60;
    const d = desk(s, []);
    expect(d.map((n) => n.kind)).toEqual(expect.arrayContaining(['hq', 'heat', 'slipping', 'short']));
    expect(d[0]).toMatchObject({ kind: 'hq', level: 'alarm' });
    expect(d.find((n) => n.kind === 'heat')!.at).not.toBeNull();
    // Hot blocks where we hold nothing aren't our business.
    const quiet = createGame(14);
    quiet.blockHeat[blockId(quiet.buildings.find((x) => x.owner === 'rival')!)] = 80;
    expect(desk(quiet, []).filter((n) => n.kind === 'heat')).toEqual([]);
  });
  it('fills at month end and stays through planning', () => {
    const s = createGame(14);
    s.lessons.on = false;
    s.families.player.heat = 100;
    startMonth(s);
    let n = 0;
    while (step(s) !== 'done' && n++ < 200) if (s.run!.queue.length) s.run!.queue = [];
    endMonth(s);
    expect(s.notices.some((x) => x.kind === 'hq')).toBe(true);
    startMonth(s);
    expect(s.notices.some((x) => x.kind === 'hq')).toBe(true);
  });
});

describe('the briefing', () => {
  it('gives everyone the numbers against last month, and no advice without a consigliere', () => {
    const s = createGame(14);
    s.lessons.on = false;
    for (let m = 0; m < 2; m++) {
      startMonth(s);
      let n = 0;
      while (step(s) !== 'done' && n++ < 200) if (s.run!.queue.length) s.run!.queue = [];
      endMonth(s);
    }
    expect(s.briefing!.facts[0]).toMatch(/^Net for the month: .*\(last month /);
    expect(s.briefing!.advice).toEqual([]);
    expect(s.history.length).toBe(2);
  });
  it('a consigliere forecasts doors about to go quiet and reads where Calloway has been working', () => {
    const s = createGame(14);
    s.families.player.specialists.push('consigliere');
    const b = s.buildings.find((x) => x.kind === 'shop' && !x.owner && !x.protectedBy)!;
    b.protectedBy = 'player';
    // A month without a visit: one more and it may stop paying.
    b.uncollected = WEEKS;
    const moved = { kind: 'rival' as const, level: 'alarm' as const, title: 'x', text: 'x', at: { x: b.x, y: b.y } };
    brief(s, [moved]);
    const second = brief(s, [moved]);
    expect(second.advice.some((a) => a.text.includes('could go quiet') && a.confidence === 'Likely')).toBe(true);
    expect(second.advice.some((a) => a.text.includes('two months running'))).toBe(true);
    // Options, never orders: every line he gives is his view, and the facts stay facts.
    expect(second.facts.length).toBeGreaterThan(0);
  });
});

describe('cards', () => {
  it('a tip-off offers to guard the place, warn the owner, change plans or let him come', () => {
    const s = createGame(14);
    s.lessons.on = false;
    s.families.rival.notice = true;
    const ours = s.buildings.find((x) => x.kind === 'shop' && !x.owner && !x.protectedBy)!;
    ours.protectedBy = 'player';
    const dutch = s.people.find((x) => x.family === 'rival' && x.role === 'lt')!;
    const j = blankJob('jtip', 'signup', ours.id);
    dutch.jobs.unshift(j);
    startMonth(s);
    s.run!.scheduled = [{ day: 1, kind: 'tip', ref: j.id }];
    let c = null;
    for (let n = 0; n < 5 && !c; n++) {
      stepDay(s);
      c = s.run!.queue.find((x) => x.kind === 'tipoff') ?? null;
      if (!c) s.run!.queue = [];
    }
    expect(c).not.toBeNull();
    expect(c!.options.map((o) => o.id)).toEqual(['guard', 'warn', 'replan', 'carry']);
    answer(s, c!.id, 'warn');
    expect(s.run!.warned).toContain(ours.id);
  });
  const raise = (s: GameState, kind: 'cop' | 'grudge') => {
    startMonth(s);
    s.run!.scheduled = [{ day: 1, kind, ref: null }];
    s.run!.queue = [];
    stepDay(s);
    return s.run!.queue.find((x) => x.kind === kind) ?? null;
  };
  it('the patrolman remembers the envelope and asks for more; Ferro has a line only if we hired him', () => {
    const s = createGame(14);
    s.lessons.on = false;
    s.buildings.find((x) => x.kind === 'shop' && !x.owner && !x.protectedBy)!.protectedBy = 'player';
    s.families.player.cash = 2000;
    s.memory['patrolman.paid'] = 2;
    const c = raise(s, 'cop')!;
    expect(c.title).toBe(
      `${s.figures
        .find((x) => x.role === 'patrolman')!
        .name.split(' ')
        .at(-1)} is back`,
    );
    expect(c.options[0].label).toBe('Slip him $300');
    expect(c.advice).toBeUndefined();
    const hired = createGame(14);
    hired.lessons.on = false;
    hired.buildings.find((x) => x.kind === 'shop' && !x.owner && !x.protectedBy)!.protectedBy = 'player';
    hired.families.player.specialists.push('consigliere');
    expect(raise(hired, 'cop')!.advice).toBeTruthy();
  });
  it('a roughed-up shopkeeper remembers, and a hood we bailed out takes the fall', () => {
    const s = createGame(14);
    s.lessons.on = false;
    const b = s.buildings.find((x) => x.kind === 'shop' && !x.owner && !x.protectedBy)!;
    b.protectedBy = 'player';
    s.memory[`grudge:${b.id}`] = 0;
    s.month = 3;
    const g = raise(s, 'grudge')!;
    expect(g.options.map((o) => o.id)).toEqual(['smooth', 'again', 'ignore']);
    answer(s, g.id, 'ignore');
    expect(s.memory[`grudge:${b.id}`]).toBeUndefined();
    // The fall guy.
    const boss = bossOf(s, 'player');
    const h = s.hoods.find((x) => x.family === 'player')!;
    h.owes = true;
    boss.status = 'jailed';
    s.run!.queue.push({
      id: 99,
      kind: 'arrest',
      day: 1,
      title: 'x',
      text: 'x',
      options: [{ id: 'fall', label: 'x', hint: 'x' }],
      ctx: { p: boss.id, h: h.id },
      focus: null,
    });
    answer(s, 99, 'fall');
    expect(boss.status).toBe('active');
    expect(h.status).toBe('jailed');
    expect(h.owes).toBe(false);
  });
  it("a truce keeps both sides off each other's doors on that block", () => {
    const s = createGame(14);
    s.families.rival.notice = true;
    s.families.rival.provoked = 2;
    const theirs = s.buildings.find((x) => x.protectedBy === 'rival' && !x.owner)!;
    const mine = s.buildings.find((x) => blockId(x) === blockId(theirs) && !x.owner && !x.protectedBy);
    if (mine) mine.protectedBy = 'player';
    s.truce = { block: blockId(theirs), until: s.month + 3 };
    planFamily(s, 'rival');
    planFamily(s, 'player');
    const onTruce = s.people.flatMap((x) => x.jobs).filter((x) => x.kind === 'signup' && [theirs.id, mine?.id].includes(x.target ?? ''));
    expect(onTruce).toEqual([]);
  });
});

describe('anyone can be a target', () => {
  const playMonth = (s: GameState) => {
    startMonth(s);
    let n = 0;
    while (step(s) !== 'done' && n++ < 200) if (s.run!.queue.length) s.run!.queue = [];
    endMonth(s);
  };
  it('lists the officials and press, the shop owners, our own people and the rival people in sight', () => {
    const s = createGame(14);
    const all = people(s, 'player');
    const kinds = new Set(all.map((x) => x.who));
    expect([...kinds]).toEqual(expect.arrayContaining(['figure', 'owner', 'ownHood']));
    expect(all.filter((x) => x.who === 'figure').map((x) => x.id)).toEqual(['fig:patrolman', 'fig:beatcop', 'fig:captain', 'fig:reporter']);
    // Fog of war: rival people out of sight aren't on our list.
    expect(
      all.filter((x) => x.who === 'rival').every((x) => visible(s, s.people.find((y) => y.id === x.id)!) || s.memory[`trouble:${x.id}`]),
    ).toBe(true);
    // ...except someone who has moved against us: we know who they are.
    const dutch = s.people.find((x) => x.family === 'rival' && x.role === 'lt' && !visible(s, x));
    if (dutch) {
      s.memory[`trouble:${dutch.id}`] = 1;
      expect(people(s, 'player').some((x) => x.id === dutch.id)).toBe(true);
    }
    // Every level can be ordered against anyone on the list, by whoever runs Enforcement.
    expect(ordersFor(s, 'fig:captain').map((o) => o.kind)).toEqual(['warn', 'rough', 'hit']);
  });
  it('beating the patrolman lays him up, closes police ranks on our blocks, and he remembers', () => {
    const s = createGame(14);
    s.lessons.on = false;
    const boss = bossOf(s, 'player');
    boss.jobs = [];
    const mine = s.buildings.find((x) => x.kind === 'shop' && !x.owner && !x.protectedBy)!;
    mine.protectedBy = 'player';
    addJob(s, boss.id, 'rough', 'fig:patrolman');
    playMonth(s);
    expect(s.memory['hurt:fig:patrolman']).toBeGreaterThanOrEqual(1);
    const cop = s.figures.find((x) => x.role === 'patrolman')!;
    if (s.memory['hurt:fig:patrolman'] === 2) {
      expect(cop.status).toBe('wounded');
      expect(s.memory['patrolman.beaten']).toBe(1);
      expect(s.blockHeatLog.length + Object.keys(s.blockHeat).length).toBeGreaterThan(0);
    }
  });
  it('turning on one of our own shakes the other lieutenants; a dead official is replaced by someone new', () => {
    const s = createGame(14);
    s.lessons.on = false;
    s.families.player.cars = 1;
    s.families.player.cash = 2000;
    const boss = bossOf(s, 'player');
    boss.jobs = [];
    for (const h of s.hoods.filter((x) => x.family === 'player')) h.xp = PROMOTE_XP;
    const [a, b] = s.hoods.filter((x) => x.family === 'player');
    s.families.player.actions = 5;
    bossAction(s, { kind: 'promote', hood: a.id });
    bossAction(s, { kind: 'promote', hood: b.id });
    const [lt1, lt2] = lieutenants(s, 'player');
    for (let i = 0; i < 3; i++) hireHood(s, 'player', meetMen(s)[0].id);
    const before = lt2.loyalty;
    s.run = null;
    addJob(s, boss.id, 'warn', lt1.id);
    playMonth(s);
    expect(s.memory[`hurt:${lt1.id}`]).toBe(1);
    expect(lt2.loyalty).toBeLessThan(before + 1);
    // Killing the captain: a new one next month, and the old memories go with the old man.
    const old = s.figures.find((x) => x.role === 'captain')!.name;
    s.memory['captain.hostile'] = 99;
    s.figures.find((x) => x.role === 'captain')!.status = 'dead';
    playMonth(s);
    const now = s.figures.find((x) => x.role === 'captain')!;
    expect(now.status).toBe('active');
    expect(now.name).not.toBe(old);
    expect(s.memory['captain.hostile']).toBeUndefined();
  });
});

describe('feelings live in people', () => {
  it('one person feels it most, their neighbours a little, and the block is the average', () => {
    const s = createGame(14);
    const [a, b] = s.buildings.filter((x) => blockId(x) === blockId(s.buildings[0]));
    addMood(s, 'player', a, 'goodwill', 20, 'test');
    expect(a.feel.player.goodwill).toBe(20);
    expect(b.feel.player.goodwill).toBe(10);
    const doors = s.buildings.filter((x) => blockId(x) === blockId(a));
    const avg = Math.round(doors.reduce((n, x) => n + x.feel.player.goodwill, 0) / doors.length);
    expect(moodOf(s, 'player', blockId(a)).goodwill).toBe(avg);
  });
  it('what makes the papers reaches the whole ward, and the block where it happened most', () => {
    const s = createGame(14);
    const here = s.buildings[0];
    const far = s.buildings.find((x) => blockId(x) !== blockId(here))!;
    addMood(s, 'player', here, 'fear', 10, 'test', 'ward');
    expect(here.feel.player.fear).toBe(10);
    expect(far.feel.player.fear).toBe(3);
  });
  it('one man can hold out on a block that fears us', () => {
    const s = createGame(14);
    const boss = bossOf(s, 'player');
    boss.jobs = [];
    const [a, b] = s.buildings.filter(
      (x) =>
        x.kind === 'shop' &&
        !x.owner &&
        !x.protectedBy &&
        blockId(x) === blockId(s.buildings.find((y) => y.kind === 'shop' && !y.owner && !y.protectedBy)!),
    );
    if (!b) return;
    addMood(s, 'player', blockId(a), 'fear', 60, 'test');
    a.feel.player.fear = 0;
    const ja = addJob(s, boss.id, 'signup', a.id)!;
    const jb = addJob(s, boss.id, 'signup', b.id)!;
    expect(signupOdds(s, 'player', jb, b)).toBeGreaterThan(signupOdds(s, 'player', ja, a));
  });
});

describe('a slow burn', () => {
  it('Calloway only reaches for takeovers after real violence against him', () => {
    const s = createGame(14);
    const ours = s.buildings.find((b) => !b.owner && !b.protectedBy && b.kind === 'shop')!;
    ours.owner = 'player';
    s.families.rival.notice = true;
    s.families.rival.cash = 9000;
    s.month = 8;
    const takeovers = () =>
      s.people
        .filter((p) => p.family === 'rival')
        .flatMap((p) => p.jobs)
        .filter((j) => j.kind === 'takeover').length;
    for (let i = 0; i < 20; i++) planFamily(s, 'rival');
    expect(takeovers()).toBe(0);
    for (let i = 0; i < 20 && !takeovers(); i++) {
      s.families.rival.provoked = 3;
      planFamily(s, 'rival');
    }
    expect(takeovers()).toBeGreaterThan(0);
  });
});

describe('two rival families', () => {
  it('Calloway holds the Second Ward and Hollis the Fourth, each with an outfit', () => {
    const s = createGame(5);
    for (const [f, ward] of [
      ['rival', 1],
      ['hollis', 3],
    ] as const) {
      const hq = s.buildings.find((b) => b.owner === f && b.telephone)!;
      expect(wardOf(s, hq)).toBe(ward);
      expect(s.buildings.filter((b) => holder(b) === f).length).toBeGreaterThan(6);
      expect(lieutenants(s, f).length).toBeGreaterThanOrEqual(2);
      expect(s.hoods.filter((h) => h.family === f).length).toBeGreaterThan(4);
    }
    // Homes on a rival's doorstep pay that rival, not the other one.
    for (const b of s.buildings.filter((x) => x.kind === 'home' && x.protectedBy))
      expect(s.buildings.some((x) => !isHome(x) && holder(x) === b.protectedBy && dist(x, b) <= 1)).toBe(true);
  });
  it('Hollis notices us once we work his doorstep, and Calloway does not', () => {
    const s = createGame(5, undefined, false);
    const his = s.buildings.filter((b) => holder(b) === 'hollis');
    const near = s.buildings.filter((b) => !holder(b) && his.some((x) => dist(x, b) <= 2)).slice(0, 3);
    expect(near).toHaveLength(3);
    advanceLessons(s);
    expect(s.families.hollis.notice).toBe(false);
    for (const b of near) b.protectedBy = 'player';
    advanceLessons(s);
    expect(s.families.hollis.notice).toBe(true);
    expect(s.families.rival.notice).toBe(false);
  });
  it('leaning on a Hollis door angers Hollis, not Calloway', () => {
    const s = createGame(6, undefined, false);
    const door = s.buildings.find((b) => b.kind === 'shop' && b.protectedBy === 'hollis' && !b.owner)!;
    const boss = bossOf(s, 'player');
    // Move the boss in next door so the sign-up starts at once.
    boss.homeX = boss.x = door.x;
    boss.homeY = boss.y = door.y;
    addJob(s, boss.id, 'signup', door.id);
    startMonth(s);
    let n = 0;
    while (!s.families.hollis.notice && step(s) !== 'done' && n++ < 200) if (s.run!.queue.length) s.run!.queue = [];
    expect(s.families.hollis.notice).toBe(true);
    expect(s.families.rival.notice).toBe(false);
    expect(s.families.rival.provoked).toBe(0);
  });
});

describe('the river and the civic places', () => {
  it('the river can only be crossed at a bridge', () => {
    const s = createGame(5);
    // Straight across the water is two steps; round by the Wexford Street bridge it is six.
    expect(dist({ x: 6, y: 8 }, { x: 6, y: 10 })).toBe(2);
    expect(travel(s, { x: 6, y: 8 }, { x: 6, y: 10 })).toBe(6);
    // A walk from the boss's room to the far side never sets foot in the water.
    let at = { x: 6, y: 5 };
    const to = { x: 18, y: 15 };
    for (let i = 0; i < 60 && (at.x !== to.x || at.y !== to.y); i++) {
      at = stepTo(s, at, to);
      expect(isRiver(at.x, at.y) && !isBridge(at.x, at.y)).toBe(false);
    }
    expect(at).toEqual(to);
  });
  it('civic places stand on their own lots, and the captain and the reporter are found at theirs', () => {
    const s = createGame(5);
    expect(s.places.length).toBeGreaterThanOrEqual(10);
    for (const c of s.places) {
      expect(isLot(c.x, c.y)).toBe(true);
      expect(s.buildings.some((b) => b.x === c.x && b.y === c.y)).toBe(false);
    }
    expect(s.places.filter((c) => c.kind === 'station')).toHaveLength(4);
    const hq = s.places.find((c) => c.kind === 'precinct')!;
    const hit = (role: string) => people(s, 'player').find((x) => x.id === `fig:${role}`)!;
    expect(hit('captain')).toBeTruthy();
    const job = addJob(s, bossOf(s, 'player').id, 'warn', 'fig:captain');
    expect(job).toBeTruthy();
    startMonth(s);
    let n = 0;
    // The boss walks to Police Headquarters to have his word with the captain.
    while (step(s) !== 'done' && n++ < 60) {
      if (s.run!.queue.length) s.run!.queue = [];
      const j = bossOf(s, 'player').jobs.find((x) => x.kind === 'warn');
      if (!j || j.done || (j.x === hq.x && j.y === hq.y)) break;
    }
    const j = bossOf(s, 'player').jobs.find((x) => x.kind === 'warn');
    expect(!j || j.done || (j.x === hq.x && j.y === hq.y)).toBe(true);
  });
});

describe('guns', () => {
  it('lieutenants need pistols too, not just their hoods', () => {
    const s = createGame(14);
    const before = gunHands(s, 'player');
    expect(before).toBe(totalHoods(s, 'player'));
    salAsLieutenant(s);
    // Sal was a hood and is now a lieutenant: he still needs his pistol.
    expect(gunHands(s, 'player')).toBe(before + 1);
    expect(totalHoods(s, 'player')).toBe(before);
  });
});

describe('recruiting', () => {
  it('nobody walks in: a game starts with nobody waiting to be hired', () => {
    expect(createGame(12).market).toEqual([]);
  });
  it('a recruiting job ends with men to meet; the one taken on joins the crew of whoever went looking', () => {
    const s = createGame(12, undefined, false);
    s.families.player.cash = 1000;
    const boss = bossOf(s, 'player');
    boss.jobs = [];
    const docks = s.places.find((c) => c.kind === 'docks')!;
    expect(addJob(s, boss.id, 'recruit', docks.id)).toBeTruthy();
    startMonth(s);
    let n = 0;
    let met = null;
    while (!met && n++ < 60) {
      const r = step(s);
      met = s.run!.queue.find((c) => c.kind === 'recruits') ?? null;
      if (!met && s.run!.queue.length) s.run!.queue = [];
      if (r === 'done') break;
    }
    expect(met).toBeTruthy();
    expect(s.market.length).toBeGreaterThanOrEqual(1);
    // Dockhands are strong.
    expect(s.market.filter((h) => !POOL.some((x) => x.name === h.name)).every((h) => h.muscle >= 4)).toBe(true);
    const pickd = s.market[0];
    answer(s, met!.id, `take:${pickd.id}`);
    expect(crewOf(s, boss).some((h) => h.id === pickd.id)).toBe(true);
    // The rest are still waiting, on a fresh card; "That's all" sends them home.
    expect(s.market.some((h) => h.id === pickd.id)).toBe(false);
    const again = s.run!.queue.find((c) => c.kind === 'recruits' && c.id !== met!.id);
    expect(again?.options.filter((o) => o.id.startsWith('take:'))).toHaveLength(s.market.length);
    answer(s, again!.id, 'none');
    expect(s.market).toEqual([]);
  });
  it('men met together have different names and nicknames', () => {
    for (let seed = 1; seed <= 40; seed++) {
      const s = createGame(seed);
      const docks = s.places.find((c) => c.kind === 'docks')!;
      addMood(s, 'player', blockId(docks), 'goodwill', 60, 'test');
      const men = recruits(s, 'player', docks, 9);
      const nicks = men.map((h) => h.nickname).filter(Boolean);
      expect(new Set(men.map((h) => h.name)).size).toBe(men.length);
      expect(new Set(nicks).size).toBe(nicks.length);
    }
  });
  it('a rival short of hands recruits by the same rules', () => {
    const s = createGame(12);
    const before = s.hoods.filter((h) => h.family === 'hollis').length;
    const otto = s.people.find((p) => p.id === 'otto')!;
    // Give Hollis's protection man far more work than his crew can do.
    for (const b of s.buildings.filter((x) => !x.owner && !x.protectedBy && x.kind === 'shop').slice(0, 6))
      otto.jobs.push(blankJob(`t${b.id}`, 'signup', b.id));
    planFamily(s, 'hollis');
    expect(s.people.filter((p) => p.family === 'hollis').some((p) => p.jobs.some((j) => j.kind === 'recruit'))).toBe(true);
    startMonth(s);
    let n = 0;
    while (step(s) !== 'done' && n++ < 200) if (s.run!.queue.length) s.run!.queue = [];
    expect(s.hoods.filter((h) => h.family === 'hollis').length).toBeGreaterThan(before);
  });
});

describe('promotion and branches', () => {
  it('only hoods with enough experience can be promoted', () => {
    const s = createGame(6);
    const vito = s.hoods.find((h) => h.name === 'Vito Russo')!;
    expect(canAct(s, { kind: 'promote', hood: vito.id })).toMatch(/experience/);
    vito.xp = PROMOTE_XP;
    expect(canAct(s, { kind: 'promote', hood: vito.id })).toBeNull();
  });
  it('a promoted hood becomes a lieutenant with the same stats and traits', () => {
    const s = createGame(6);
    const sal = salAsLieutenant(s);
    expect(sal.name).toBe('Sal Benedetto');
    expect(sal.muscle).toBe(7);
    expect(sal.traits).toEqual(['hothead', 'greedy']);
    expect(s.hoods.some((h) => h.name === 'Sal Benedetto')).toBe(false);
    expect(s.families.player.actions).toBe(1);
  });
  it('handing a branch over moves its jobs, and hoods can follow', () => {
    const s = createGame(6);
    const sal = salAsLieutenant(s);
    assignBranch(s, 'player', 'protection', sal.id);
    expect(sal.jobs.map((j) => j.kind)).toEqual(['collect', 'signup']);
    expect(bossOf(s, 'player').jobs).toHaveLength(0);
    moveHood(s, s.hoods.find((h) => h.name === 'Vito Russo')!.id, sal.id);
    expect(crewSize(s, sal)).toBe(1);
  });
  it('a lieutenant runs at most three branches', () => {
    const s = createGame(6);
    const sal = salAsLieutenant(s);
    for (const b of ['protection', 'enforcement', 'fronts', 'police'] as const) assignBranch(s, 'player', b, sal.id);
    expect(branchesOf(s, sal)).toHaveLength(3);
  });
  it('caps the family at six lieutenants', () => {
    const s = createGame(8);
    s.families.player.cash = 99999;
    for (let i = 0; i < 8; i++) {
      hireHood(s, 'player', meetMen(s)[0].id);
      const h = s.hoods.filter((x) => x.family === 'player').at(-1)!;
      h.xp = PROMOTE_XP;
      s.families.player.actions = 5;
      bossAction(s, { kind: 'promote', hood: h.id });
    }
    expect(lieutenants(s, 'player').length).toBe(LT_CAP);
  });
});

describe('change of plans', () => {
  it('the boss changes at once; lieutenants by telephone or runner', () => {
    const s = createGame(9);
    startMonth(s);
    expect(reach(s, bossOf(s, 'player').id).kind).toBe('now');
    const boss = bossOf(s, 'player');
    changePlans(s, { [boss.id]: [draftJob(s, 'collect', null)] });
    expect(boss.jobs.map((j) => j.kind)).toEqual(['collect']);
    expect(s.families.player.actionDebt).toBe(1);
    expect(s.stats.changes).toBe(1);
  });
});

describe('a full year', () => {
  it('always ends, with consistent state', () => {
    for (let seed = 1; seed <= 40; seed++) {
      const s = autoplay(seed, false, seed % 2 === 0, seed % 3 !== 0);
      expect(s.over, `seed ${seed}`).not.toBeNull();
      for (const b of s.buildings) {
        if (b.racket) expect(b.owner).not.toBeNull();
        if (b.owner) expect(b.protectedBy).toBeNull();
      }
      for (const p of s.people) expect(p.loyalty).toBeGreaterThanOrEqual(0);
      for (const h of s.hoods) {
        expect(h.status).not.toBe('dead');
        const boss = s.people.find((p) => p.id === h.under);
        expect(boss, `${h.name} works for someone`).toBeDefined();
        expect(boss!.family).toBe(h.family);
      }
      expect(lieutenants(s, 'player').length).toBeLessThanOrEqual(LT_CAP);
      expect(s.lessons.index).toBeLessThanOrEqual(LESSONS.length);
    }
  });
  it('hoods gain experience by working', () => {
    const s = autoplay(3);
    const veterans = s.hoods.filter((h) => h.family === 'player' && h.xp >= PROMOTE_XP);
    expect(veterans.length + lieutenants(s, 'player').length).toBeGreaterThan(0);
  });
  it('stops for orders at the end of each week, and only then can orders change', () => {
    const s = createGame(11);
    startMonth(s);
    const stops: number[] = [];
    let n = 0;
    for (let r = stepDay(s); r !== 'done' && n++ < 200; r = stepDay(s)) {
      if (s.run!.queue.length) s.run!.queue = [];
      if (r === 'week') {
        stops.push(s.run!.day);
        expect(atOrders(s)).toBe(true);
        expect(stepDay(s)).toBe('week');
        startWeek(s);
        expect(atOrders(s)).toBe(false);
      }
    }
    expect(stops).toEqual([WEEK, 2 * WEEK, 3 * WEEK]);
    expect(s.run!.day).toBe(DAYS);
  });

  it('pays out every week: protection in, wages out, and the ledger marks where each week ends', () => {
    const s = createGame(14, undefined, false);
    const boss = bossOf(s, 'player');
    boss.jobs = [];
    const shop = s.buildings.find((b) => b.kind === 'shop' && !b.owner && !b.protectedBy)!;
    shop.protectedBy = 'player';
    addJob(s, boss.id, 'collect', null);
    const cash = s.families.player.cash;
    startMonth(s);
    let r = stepDay(s);
    for (let n = 0; r !== 'week' && n < 50; n++) {
      s.run!.queue = [];
      r = stepDay(s);
    }
    const fam = s.families.player;
    expect(fam.weekEnds).toEqual([fam.ledger.length]);
    expect(fam.ledger.some((l) => l.label.startsWith('Protection') && l.amount === shop.protection)).toBe(true);
    expect(fam.ledger.some((l) => l.label.startsWith('Wages'))).toBe(true);
    expect(fam.cash - cash).toBe(fam.ledger.reduce((n, l) => n + l.amount, 0));
    // The month's total for the Income map waits for the month's end.
    expect(shop.took).toBe(0);
    expect(shop.tally).toBe(shop.protection);
  });

  it('a job under way keeps its progress across a week', () => {
    const s = createGame(12);
    const boss = bossOf(s, 'player');
    const far = s.buildings.filter((b) => !b.owner && !b.protectedBy).sort((a, b) => dist(b, boss) - dist(a, boss))[0];
    addJob(s, boss.id, 'signup', far.id);
    const j = boss.jobs.find((x) => x.kind === 'signup')!;
    startMonth(s);
    let r = stepDay(s);
    for (let n = 0; r !== 'week' && n < 50; n++) {
      s.run!.queue = [];
      r = stepDay(s);
    }
    expect(r).toBe('week');
    const at = { x: j.x, y: j.y, days: j.days, progress: j.progress };
    expect(at.x !== boss.homeX || at.y !== boss.homeY || j.done).toBe(true);
    startWeek(s);
    if (!j.done) expect({ x: j.x, y: j.y, days: j.days, progress: j.progress }).toEqual(at);
  });

  it('runs a month day by day to the end', () => {
    const s = createGame(11);
    startMonth(s);
    let n = 0;
    while (step(s) !== 'done' && n++ < 200) if (s.run!.queue.length) s.run!.queue = [];
    expect(s.run!.day).toBe(DAYS);
  });
});
