# CAPO — Game Design Document

*v0.2 · working draft · crime management in one city, age by age, starting with Prohibition*

---

## 1. Pitch

It's 1927. Booze is illegal, everyone wants it, and the city is up for grabs.

You run a crime family from the first speakeasy to Repeal in December 1933. Each turn you give orders to your **lieutenants** and meet the people who matter. Then you **watch the month play out** across the city and step in when something goes wrong, which it will, because your lieutenants have their own ideas.

A run of **Prohibition** is **3–5 hours** in a **procedurally generated city** against **2–3 rival families**. You win the age by wiping out the opposition, by owning city hall, by getting out clean, or by surviving to Repeal with the strongest legacy.

**The long game:** Prohibition is the first of several **ages** (§14). You play **the family**, not one boss, and a family can go on through the lean years after Repeal, the war and beyond: crime over a century in one city. Each age changes the rules and sets its own goals. A run can be one age or many.

**Single-player.** **Inspiration:** the crime-management genre of the late 90s, with its orders phase followed by a watch phase. We keep that core and rebuild the parts that frustrated players: micromanagement, opaque systems, passive AI and a won game that still needs hours of cleanup.

---

## 2. Pillars (in priority order)

When pillars conflict, the higher one wins.

1. **People.** Your gang is a cast, not a set of units. Lieutenants have personalities, loyalties and ambitions, and the person you trust most is the most dangerous.
2. **Orders, then watch.** You plan, commit and then watch the plan go wrong, and you make a few sharp calls as it does.
3. **The economy.** Rackets, fronts and dirty money that needs cleaning. Money should feel scarce, and spending it should be an interesting choice.
4. **Politics and the law (medium depth).** Cops, judges and aldermen on the payroll, elections you can buy, and a federal task force that comes for whoever gets too big.

## 3. Design rules (fixing the 1998 problems)

| Problem | Rule |
|---|---|
| **Micromanagement** | You command **lieutenants, not hoods**. You give each lieutenant a goal, and they choose the hoods and tactics. Taking direct control is possible but costly (see §5.3). |
| **Opaque systems** | **Every number explains itself.** Hover any value to see its causes, e.g. `Heat 47 (+8 shootout on Dock St, +4 Capt. Doyle unpaid, −3 bribed reporter)`. Each betrayal has a readable trail of warning signs you could have seen. |
| **Passive AI** | Rivals play by **the same rules**: the same fog, the same orders, and lieutenants who can also turn on them. They scheme, form alliances and plant moles. |
| **Snowballing** | **Winning gets harder.** Federal heat grows with your share of the city, ambitious lieutenants want what you've built, and rivals team up against the leader (§9). |

---

## 4. Structure of a run

- **Span:** the Prohibition age runs January 1927 to December 1933 (Repeal), a **hard end to the age**. The run can stop there or carry on into the next age (§14).
- **Turn length:** **one week** while you work the street. A month was too much to plan at street level: a sign-up, a guard and a counter-move all happen inside one turn, so you set them up blind. Each week you read a weekly edition, give orders and watch seven days. **Money is weekly; the slow things are monthly.** Collections, back-room takings, wages, cuts, retainers and envelopes settle at each week's end, so every turn shows what it earned (collectors did weekly rounds, and hoods drew a weekly pay packet). Mood, the cooling of heat, patience, experience and recovery move at month end: they're slow dials, and a month-end reckoning suits them. Unexpected events can still interrupt a week for a **Change of Plans** (§5.5). **Turns lengthen as the family grows:** monthly once lieutenants hold whole wards, quarterly once you run the city, with the layers of command below you (§5.7) handling the time in between. (Changed from monthly turns, 2026-12-03.)
- **Fixed historical events** give each run its shape. These are fictionalised and contain no real people:
  - **Oct 1929: the Crash.** Legit businesses lose value, desperate people make good recruits, and gambling and loansharking boom.
  - **1931: a federal tax case** against a big-name boss sets precedent, and unexplained wealth becomes a serious risk from then on.
  - **1932–33: Repeal approaches.** Booze margins slide each month. Families still relying on liquor in 1933 are in trouble.
- **The city:** about 12–16 wards, procedurally generated each run. Each run gets a new layout, new businesses, new officials and new rival leaders.
- **A Prohibition run starts from the bottom.** The boss, two or three hoods, a few hundred dollars and no lieutenants. The rival families are already established. It follows the same arc: a hustler working one street, then a small outfit, then a family, then a contender for the city. The boss's origin (§6.6) changes what you start with, not where you start. **You can also start in a later age** (§14) with a family that fits it.

## 5. The turn loop

### 5.1 The Morning Edition (report, about 30s)
The month opens with a newspaper front page in a wry, pulpy voice:
- **Headlines** about what happened, written with a slant (the press may be on someone's payroll).
- **The Ledger:** income, expenses, dirty and clean cash, all fully itemised.
- **The Wire:** intel reports from informants, each with a confidence rating: *Rumour / Likely / Confirmed*.
- **Trouble at Home:** lieutenant demands, grudges and warning signs.

### 5.2 Orders: the business and who runs it (planning, about 1–2 min)
The family's work is split into four **areas**, and each area into **branches**. There are nine branches in all, more than you'll ever have lieutenants:

| Area | Branches | Becomes relevant |
|---|---|---|
| **Muscle** | **Protection** (signing up shops, collecting) · **Enforcement** (guarding, hits, retaliation) | From day one |
| **Property** | **Acquisitions** (buying or taking over buildings) · **Fronts** (fitting out back rooms, telephones, the legit trade) | As soon as there's cash to spend |
| **Vice** | **Speakeasies** · **Gambling** (dens and the numbers) · **Bootlegging** (stills, and the supply run from still to bar) | Once you own a building with a back room |
| **Fixing** | **The Police** (beat cops, captains) · **City Hall** (judges, aldermen, elections) | Once heat starts to matter |

**Who runs what.** Every branch is run by **the boss** or by **a lieutenant**. A lieutenant can take **one to three branches**, from any areas: a whole area, part of one, or an odd mix that suits them (Rosa on Speakeasies and City Hall, because both run on Charm). Branches nobody has been given stay with the boss.
- **One crew, shared.** A lieutenant's hoods are split across the jobs in all their branches, in your priority order. Giving one person three branches makes each of them thinner. Spreading branches across more people costs more lieutenants (and more ambition).
- **Stats fit branches.** Muscle helps Protection and Enforcement, Brains helps Property, Bootlegging and Gambling, and Charm helps Speakeasies and Fixing. A good fit makes jobs faster and safer.

**Jobs and priorities.** Each branch has a short list of **standing jobs**, and each runner (the boss or a lieutenant) ranks all the jobs across their branches in one list. For example, Sal running Protection and Enforcement: *1. Collect from our 6 shops · 2. Guard the café · 3. Sign up Novak's Bakery · 4. Lean on Calloway's newsstand.*
- **Some jobs take a target** (a shop, a building, a rival, an official). **Some are ongoing** (collect, guard, run the speakeasies).
- **Hoods are the capacity.** Each job says how many hoods it needs (and sometimes guns, cars or liquor; §7.3). The runner's crew is handed out from the top of the list down. Jobs at the bottom that get nobody wait, and the orders screen shows that before you commit ("Guard the café: nobody left").
- **Standing orders for idle hoods.** Each runner sets what their idle hoods do when nothing on the list needs them: **rest**, **watch our turf** (they pile in, nearly as well as guards, when anything the family holds near their base is hit) or **drum up business** (they quietly sign up homes next to our turf that pay nobody, one door at a time; a no is a no until next month, and shops still need a proper sign-up). It saves ordering guard jobs everywhere. Rivals use the same orders.
- **Hands move on.** When a squad finishes a one-off job mid-month, its hands pick up the next job on the list that is still waiting, so a long list keeps a crew busy all month. The orders screen shows roughly which days each job takes and when hands will be idle.
- **Posture** (*Quiet / Firm / Loud*) is set per branch, with an override per job. It sets how much violence and heat the job may cause.
- **Jobs carry over.** Ongoing jobs keep running every month. One-off jobs (sign up X, buy Y, hit Z) drop off when they're done. A quiet month is a glance and "Begin the month".
- **Personality reinterprets the list.** A *Hothead* running Muscle adds jobs you didn't ask for, like leaning on a Calloway shopkeeper. A *Greedy* one running Vice skims the take. A *Cautious* one sends fewer hoods to risky jobs. Stats matter too: Muscle helps the Muscle area, Brains helps Property and Fixing, and Charm helps Vice and Fixing.

**The boss in person.** At the start of every run the boss runs every branch personally:
- The boss is **on the map** with a small crew, and does jobs **exactly as ordered**, with no personality drift.
- But the boss's crew is **shared across every branch the boss still runs**, so capacity is tight.
- And the boss on the street is **exposed**. Fights and raids can catch the boss (§6.5).

**Specialists** (§6.4) sit alongside the branches. Lieutenants run **activities**; specialists look after **resources** (hoods, guns, cars, liquor, money, legal cover) for the whole family.

**Handing a branch to a lieutenant** hands over its jobs and the hoods you give them, and frees the boss's crew for the rest. You gain capacity and lose control. You can run any branch yourself for as long as you like. Later, a busy branch can be **split between two lieutenants by territory**, e.g. Protection (west side) and Protection (docks).

**Blocks: where a lieutenant's power lies.** Branches say what a lieutenant *does*; **blocks** (§7.1) say where their **power base** is. The two are separate: Sal can run Enforcement and hold the docks.
- **You grant blocks** in a boss meeting. Lieutenants also **ask for** blocks (as a demand, §6.3) and **propose swaps** with each other for you to approve, usually for blocks whose bonuses suit their jobs.
- **Bonuses go to whoever holds the block.** A block with a garage makes a natural bootlegger's base; one full of shops suits a collector. So you **specialise lieutenants by their territory**, and their territory makes them stronger, not you.
- **You set each lieutenant's cut** of their blocks' take, one rate per lieutenant. Higher keeps them loyal; lower keeps money in the family.
- **The boss can hold only a few blocks** properly. The rest drift unless granted, which pushes you to delegate.

**Boss actions:** a limited number of meetings per month (more as the family grows):
- Bribe or pay off an official · negotiate with a rival (truce, territory, a joint hit, a betrayal) · back an election candidate · promote, discipline or reward a lieutenant · hand branches to lieutenants · hire a lieutenant or a specialist

**Standing orders:** directives carry over unless you change them, so a quiet month needs only a few clicks.

### 5.3 Going over their head (the hybrid)
You can give a **direct order** to a single hood, for example "Vinnie, take out the witness." It always gets done exactly as ordered, but:
- That lieutenant loses **Authority** over their crew, and
- Their **Loyalty** falls, more sharply if they're *Proud* or *Old-world*.

Direct orders are a scalpel. Use them too often and your lieutenants start asking why they need you.

**The cost grows with the family.** While the family is small you can reach down freely. Once there are layers of command (§5.7), reaching past a capo to his lieutenants, or further down, costs more the further you reach. Editing the job list a capo wrote for his own people counts as going over his head.

### 5.4 The Month (watch phase, about 60–90s)
The city map plays out the month at speed: cars moving, deliveries, collections and flare-ups. The game **pauses on 2–5 react cards** per month, each a short decision about something going wrong:

> *Your driver spots a tail on the Kessler Street run.*
> **[Lose them]** risk crashing the truck · **[Lead them to the warehouse]** ambush, very loud · **[Dump the load]** lose $1,200, stay clean

Card sources include lieutenant personality clashes, rival moves, police raids, informant tip-offs and random city events. The number of cards is capped so the phase stays snappy. Once the family has layers of command (§5.7), most cards **come up the chain** from a capo.

**Disputes over protection are pressure, not shooting.** Muscling in on a door that pays another family means leaning on the owner, who weighs your crew against how well the other family holds the place (their turf, whether they collect). If their guards or patrolling hoods are about, it comes to fists first: bruises and a few days in hospital, a little heat, nobody dies. Guns come out over property, back rooms and people: takeovers, wrecks and hits.

**Rivals escalate slowly.** Once a rival notices you, they lean on your doors now and then. Each door you take from them adds to their anger, and real violence against their people or property makes them furious; only an angry rival reaches for takeovers and counter-attacks. Anger fades over quiet months.

**Violence** resolves automatically from numbers, weapons, Muscle and Nerve, surprise and position. Big fights produce **one decisive react card** (*push / retreat / take a hostage / call in reinforcements*) before resolving. Results feed straight into casualties, arrests, heat and headlines.

### 5.5 Change of Plans (mid-month re-planning)
React cards cover small decisions. Sometimes something happens that a single choice can't fix: a lieutenant is arrested, a rival hits your brewery, the Task Force raids a front, an informant reports a rival meeting tomorrow night. Those **big events stop the month** and open a **Change of Plans**:

- The rest of the month pauses, with the event shown on the map.
- You can **re-rank jobs, add a job or change posture** in any area for the rest of the month, and use a **boss action** if you have one left.
- **The message has to reach them.** It's 1929, not 2029:
  - Lieutenants at a front **with a telephone** get the new orders straight away.
  - Lieutenants out on the street are reached **by runner** and switch over a few days later, so the old plan keeps running until then.
  - Lieutenants **lying low** or in hiding can't be reached at all this month.
  - Areas the **boss runs in person** change straight away, wherever the boss is.
  - Telephones are an upgrade you buy for fronts, and lines can be **tapped** by the Task Force or a bent operator.
- **Limits:** at most **1–2 Changes of Plans per month**. Each one uses up a boss action from *next* month, because emergencies cost you time you'd have spent elsewhere.
- **Personality still matters.** A *Hothead* ordered to stand down may not, and a *Cautious* lieutenant ordered to retaliate may stall.
- **Rivals can re-plan too,** under the same rules. A rival who reacts fast to your hit is one with telephones and loyal lieutenants.

The point: monthly turns give the game its pace, but the plan is never locked in. The player responds to events, and how quickly they can respond depends on how well the family is organised.

### 5.6 Fallout (automatic)
Loyalty, Ambition, Heat, Federal Attention and official relationships update, the AI families commit their next orders, and the next newspaper is written.

### 5.7 Scaling up: layers of command
A street outfit and a city-wide family can't be run the same way, so **layers of command grow with you**:
- **Promote a lieutenant to capo** and the lieutenants you give them become *their* lieutenants. There's no fixed number of layers.
- **The top layer gets the same ranked job lists,** just with bigger jobs ("Hold the docks ward", "Run the gambling uptown").
- **The capo writes the job lists for the people under him,** in his own style: a *Hothead* adds hits, a *Cautious* one plays it safe. You can look at them any time.
- **Reports are honest.** You always see the true state of the family. The challenge is acting on it through people with their own ideas, not finding out what's going on.
- **Cards come up the chain** (§5.4): in a quarterly turn, a capo asks how to handle something, and if you don't answer, he acts on his own.

**Patches: coarse jobs for a lieutenant's turf.** Keeping each block happy, converting its doors and defending it against rivals is too much to order job by job once you hold more than a street. So a lieutenant can be given a **patch** (a set of blocks, usually the ones they hold) with one **stance**:
- **Grow:** collect, then sign up the doors that pay nobody, then lean on rival doors next to the patch.
- **Hold:** collect, guard what's hit, keep goodwill up where it's slipping, answer rival pressure on the patch.
- **Milk:** collect hard and let fear do the work. More money now, goodwill slides.

Each week the lieutenant turns the stance into ordinary jobs for their own crew (the same jobs you could order), in their own style, and the orders screen shows what they chose. Anything you order by hand goes on top. Rivals run patches the same way. A patch is the first rung of §5.7: the boss gives bigger jobs, and the people below fill in the detail.

---

## 6. People

### 6.1 Lieutenants (0–6, hard cap 6)
The core of the game. You start with none. **Lieutenants are promoted from your own hoods** (§6.2), never hired from outside, usually to take branches of the business off the boss's hands (§5.2). **They can be demoted** in a meeting: their branches and crew come back to the boss, and they go back to being a hood, with a long memory (a big loyalty hit). The hood keeps their name, stats and traits, and picks up a street nickname if they didn't have one. Four areas plus territory splits keep the cap at six. Each one has:
- **Stats:** Muscle · Brains · Nerve · Charm
- **2–3 traits:** e.g. *Hothead, Greedy, Old-world, Family Man, Loose Lips, Ambitious, Cautious, Ladies' Man, Teetotaller, Butcher*
- **Loyalty** (hidden, but you can estimate it from signs and informants)
- **Ambition** (visible as a meter, though the threshold for acting on it is hidden)
- **Authority:** how well their crew obeys them

### 6.2 Hoods
Every hood is a person: **a name** (often a nickname), **the same four stats** as a lieutenant, up to two traits, loyalty, a line of history, and **experience**. They work in **crews**, one per boss or lieutenant, and you move them between crews between months.
- **Jobs pick their squad.** Each job takes the free hands best suited to it: the best talker on a sign-up, the toughest on a takeover, the steadiest nerve on a hit or a supply run. The squad's stats decide how fast and how well the job goes, and how a fight turns out.
- **Hoods grow.** A month's work, or a job done well, is experience, and good work sometimes raises the stat that was used. With enough experience a hood is **lieutenant material** and can be promoted in a meeting.
- **Hoods get hurt by name.** Fights wound, jail or kill specific people, and the newspaper names them. A hood in a cell can be bailed out, or left to sit (and maybe talk).
- **Letting go:** a hood can be let go between months. One with loose lips talks on the way out.
- **Recruiting is a job, not a shop.** There is no hiring hall. A hood or lieutenant goes to a **recruiting ground** (§7.5: the docks, the boxing gym, the church, the rail yard, the courthouse steps as men come out of the cells) and spends a few days asking around. **The ground shapes who turns up:** dockhands and gym men bring muscle, the parish brings loyal men, the rail yard brings drivers, men fresh out of court bring experience and heat. **The block shapes how many:** goodwill there sends more, and better; fear sends fewer and shiftier. **The recruiter's charm** helps, and a recruiter specialist (§6.4) is the best at it. The job ends with **a card of a few named men** (two as a rule; one where the block fears us, up to four where it likes us and the recruiter can talk), met in person: take on any of them for a signing envelope each, or nobody. They join the crew of whoever went looking. Now and then a notable is among them, already lieutenant material. **Rivals recruit the same way,** so two outfits can be working the same docks. (Replaced the monthly hiring hall, 2026-12-05.)

You care about them through their lieutenant and can step in directly via §5.3.

### 6.3 Ambition and betrayal
Power you give a lieutenant (turf, crew size, money, prestige) raises their **Ambition**. That's the trade-off: the most capable lieutenant is the most dangerous.
- **Demands** come first: a bigger cut, a block or a ward of their own, a promotion, a hit on a rival lieutenant.
- If demands go unmet, Ambition turns into **plotting**: skimming, splitting off with their crew and turf, **flipping to the feds**, or a **coup** against you.
- There are **warning signs** before every betrayal (new car, missed meetings, seen with rival people). Informants inside your own family can confirm them.
- **A defector takes the blocks that fear him.** Residents feel the fear of the man who comes round, but goodwill builds up in the family's name (§7.1). When a lieutenant goes, his **feared** blocks go with him and his **liked** ones stay with you. The lieutenant who rules by fear is the one to watch.

### 6.4 Specialists
Lieutenants run **activities** with crews of hoods. **Specialists** look after the family's **resources**: each one keeps one kind of thing supplied, cheap and in good condition for **the whole family**. They have no crew and no turf, and they **don't count toward the six-lieutenant cap**.

Each specialist has a **standing service** that applies everywhere, and can take **one job a month on request**:

| Specialist | Resource | Standing service | Job on request |
|---|---|---|---|
| **Recruiter** | Hoods | A steady supply of new hoods, cheaper and better than whoever's hanging round the pool hall | Find someone specific: a safecracker, a marksman, a future lieutenant |
| **Armourer** | Guns | Buys guns cheaper and keeps them working: stronger in fights, fewer jams | Equip one job specially: a tommy gun for a hit (very loud) or something quiet |
| **Mechanic** | Cars and trucks | Cheaper, faster, better-hidden vehicles: fewer tails on supply runs, faster runners | Armour a car, or make one disappear after a job |
| **Brewmaster** | Liquor | Stills make more, and better: better bars, nobody goes blind | Fix a bad batch before it makes the papers |
| **Accountant** | Money | Laundering capacity and a better rate; lower tax-case risk | Audit a lieutenant's books (exposes skimming); clean up before an inspection |
| **Lawyer** | Legal cover | Bail, shorter sentences, fewer arrests that stick | Defend someone at trial; get a witness's statement "lost" |
| **Doctor** | Health | Wounded people recover faster and die less often. Nobody goes to a hospital, so there are no police reports | Patch up someone important mid-month |
| **Newsman** | Reputation | Softer headlines: violence adds less heat, and the Morning Edition takes your side | Plant a story about a rival |
| **Consigliere** | Judgement | A monthly briefing in his own voice: trends, forecasts, a read on the rival, and options (never orders). He can be wrong, and his temperament colours the advice | Look into one question in depth (a lieutenant's loyalty, a rival's plans) |

**Advice never takes agency away.** The desk (the month's notices) only states facts and consequences: what happened, where, and what it means. Interpretation comes from a person, the consigliere, who has a temperament and can be wrong. Without one you get the facts and the numbers, and spotting the pattern is your job.

**Later: hiring any specialist is a choice of person, not a purchase, and only the boss can do it.** Instead of one fixed recruiter, armourer, lawyer or consigliere, a few candidates come through for each post, and the boss meets them in person before taking one on:
- **Only the boss hires.** Specialists answer to the family, not to a lieutenant, so lieutenants can't take one on, and the interview is a **boss job**: an evening at a café or a back room somewhere on the map, which takes the boss's own days and puts him on the street (where he can be seen, or hit). A busy month leaves no time to interview; a quiet one is a chance to staff up.
- **Temperament** colours the work. A consigliere's advice: *cautious* (overstates danger, careful options first), *ambitious* (always sees an opening), *old-world* (prefers respect to fear), *cynical* (assumes the worst of your own people). The same idea for the rest: a flashy armourer gets better guns but talks about it; a cautious lawyer wins fewer cases but never gets you in deeper.
- **Skill** sets how good the service is (a consigliere's forecasts and reads on the rival, a recruiter's hoods, a mechanic's cars). A cheap one is worse; a good one costs more.
- **History and ties:** each has a past (a disbarred lawyer, a retired bookmaker, an old family friend, a gunsmith the army let go) and maybe a tie to the rival or the police, which can surface later as a betrayal or a favour.
- **Trust builds:** good work raises their standing and what they'll do on request; repeated failures make them careless. Fire one, and they know where the bodies are buried.
- **The interview shows a sample:** how a consigliere would read *this* month, what a recruiter would bring in, the price an armourer would quote. The choice is felt, not read off a stat sheet.

Driving isn't a specialism: every hood drives, and how well is part of their stats.

**Nothing is locked without a specialist.** You can always hire hoods off the street, buy guns and cars on the open market, or launder through a crooked bank. It costs more, the quality is worse, or it draws more heat. A specialist makes that resource cheaper, better or safer.

**Hiring:** one of each kind at a time, through a boss meeting, with a monthly retainer. Better specialists cost more, and some can only be had by poaching them from a rival.

**The catch:** specialists know everything about their part of the business. A lawyer or an accountant who turns is the most dangerous witness there is; the 1931 tax case (§4) is built on exactly that. They have loyalty and a price like anyone else, rivals try to buy them, and the Task Force (§8.5) goes after them first.

### 6.5 The Boss and succession
**The boss is a character on the map,** but **you play the family**, through boss after boss. The boss can be shot, arrested, convicted, indicted for tax evasion, or simply grow old.
- When the boss falls, **succession** happens: **blood first.** Family members (a son, a nephew, a cousin) have a claim, but a strong capo or lieutenant with enough Authority, Loyalty and backing can push past them. **That may be the one who arranged it.**
- The run continues with the new boss's traits, and loyalties reshuffle. Some lieutenants won't accept the new boss and leave.
- **People age.** Over a long run lieutenants grow old, retire and die, and their children can join the family.
- **Game over** only if no viable successor exists or the family collapses.

### 6.6 Creating your boss
Your family starts as a **blank slate**: no archetype, no fixed playstyle. Instead you build the **boss**:
- **Name, nickname and portrait.**
- **One origin** (where they came from), which sets starting stats, a head start in one area, and someone ready to become your first lieutenant:

| Origin | Start with |
|---|---|
| **Off the Boat** | Respect in immigrant wards and a loyal old-country friend ready to hire, but a weak hand with cops and city hall. |
| **The Trenches** | A war veteran: a tougher starting crew and an army buddy ready to hire for Muscle. Violence draws less loyalty loss and more heat. |
| **Bent Badge** | A former cop: police contacts on the payroll from day one, but other families distrust you. |
| **The Docks** | A union man: control of the waterfront and smuggling routes, and a union boss who expects favours. |
| **Back Office** | A bookkeeper who climbed the ranks: cheaper laundering and an accountant, but a thin crew. |

- **Two traits** chosen from a list, each with an **upside and a downside**, e.g. *Silver Tongue* (better deals, rivals expect you to bluff), *Iron Fist* (crews obey, ambitious lieutenants resent you), *Family Man* (high loyalty, family can be targeted), *Showman* (press loves you, more Federal Attention), *Paranoid* (spots moles early, loyal lieutenants feel the suspicion).

**This ties into succession:** when a lieutenant takes over (§6.5), *their* traits become the boss's traits. The family's character shifts with whoever is in charge.

### 6.7 Everyone is a character
In the spirit of character-driven strategy games (Crusader Kings is the touchstone), **the people are the game**. Not just lieutenants: hoods, specialists, the rival's men, shopkeepers, beat cops, captains, reporters, judges and the widow on the fourth floor are all **someone**, and the stories come out of who they are and what they remember.
- **Traits that drive behaviour,** not just numbers: a greedy captain asks for more, a proud shopkeeper won't be leaned on twice, a loose-lipped hood talks in a cell, an old-world rival honours a sit-down, a hothead doesn't.
- **Opinions with reasons.** Everyone has a view of the boss (and of each other) built from what happened: *"bailed me out (+15)"*, *"leaned on my brother (−20)"*, *"passed me over for promotion (−10)"*. Opinions decide loyalty, favours, betrayals and who talks. They fade, slowly.
- **Memory.** Characters remember what you did to them and bring it back: the patrolman you paid asks again, and for more; the hood you bailed out takes the fall for you one day; the shopkeeper you roughed up has a cousin at the precinct. Cards come from these memories as much as from the map.
- **Relationships between them,** not only with you: cousins, old partners, grudges, debts. Leaning on one man can sour his whole street; promoting one hood can put his rival's nose out of joint. A rival lieutenant with a grudge against his boss is a door you can open.
- **Agendas of their own.** Lieutenants want branches, buildings and respect; captains want envelopes and quiet; reporters want a story; rivals' men want to rise. They act on them, in the same order system and on the same cards as the player, never by hidden rules.
- **Shown, not tallied:** a character's card shows their traits, their opinion of you and why, and the one or two memories that matter. The newspaper and the cards tell their stories in their names.

### 6.8 A new cast every run
**Who you meet changes every run.** The ward, its streets and its systems are familiar; the people are not.
- **Generated, not fixed.** The rival boss and his lieutenants, the captain, the beat cops, the reporter, the shopkeepers, the notable hoods asking for work and the specialists who come through are drawn from pools of names, origins, traits and agendas, so Calloway's role might go to a patient old don one run and a jumpy young bootlegger the next.
- **Archetypes keep it readable** (§10): each rival is an archetype plus randomised traits and lieutenants, so you learn *kinds* of people, not a script.
- **Hand-written notables, shuffled in:** a pool of authored characters (like Sal, Rosa and Mickey now) with their own stories and hooks, of which each run uses a few, in different roles and places. You might never meet the same three twice.
- **Consistent within a run:** once met, a character stays themselves for the run, keeps their memories and comes back. Across runs, nothing carries over except what you've learned (and, in the roguelite layer, what the run unlocked).
- **Seeded:** the cast comes from the run's seed like everything else, so a shared seed is a shared cast.


### 6.9 Anyone can be a target
Since everyone is someone (§6.7), anyone can be leaned on: Calloway's men and Big Jim himself, his hoods, the patrolman, the beat cop, the captain, the reporter, the owner behind any shop, and your own lieutenants and hoods.
- **Three levels:** **warn** (a visit and a broken window: mostly fear, little heat), **rough up** (a beating: laid up for a month, and they remember it), **hit** (they're gone, and it's very loud). Each step costs more heat, more goodwill and a bigger story.
- **Who they are sets the price.** Roughing up a shopkeeper is business; roughing up a patrolman makes the police close ranks on all your blocks; touching the captain or the reporter makes the front page and brings a crackdown. A dead official is replaced, and the new one knows why the job came open.
- **Reactions run through memory and opinion:** the victim remembers (grudges, fear, a reporter with a cane), their circle reacts (Calloway's anger and his own hits, the police closing ranks), and your own people watch how you treat them: lean on a lieutenant and every other lieutenant's loyalty slips, because it could be them. Warning a plotter can scare him straight; it can also be the last straw.
- **Finding the people who matter:** a list of everyone you know, with the troublemakers at the top and the reason beside each (the patrolman whose envelope keeps rising, the owner with a grudge, the Calloway lieutenant who took your doors, the lieutenant who's been grumbling). Each has the three levels on it, as orders like any other.
- Rivals can do the same to your people, by the same rules.

---

## 7. The economy

### 7.1 Wards and businesses
**Protection and property are different things.**
- **Protection:** shops on your streets pay you every month to be left alone. You don't own them. Muscle signs them up and collects. Shops nobody collects from start to drift, and a rival can sign them up.
- **Homes pay too.** Every lot that isn't a business is a home (tenements, rowhouses, boarding houses), and homes pay a little protection ($10–30 a month against a shop's $100–200). They can't be bought or fitted out. They sign up easily and quietly (little heat), and a collector gets round ten homes in the time it takes to do five shops. Homes are what make turf feel like turf: a block whose doors all fly your flag is yours.
- **Blocks are targets.** The ward is laid out in city blocks between the roads. Click any building and the menu also offers **Sign up the whole block**: one job, two pairs of hands, going door to door through every home and shop on the block that pays nobody. A quiet crew takes no for an answer until next month; a firm or loud one leans (a little heat per door). Doors that already pay a rival still need a sign-up of their own, and a fight.
- **Blocks have two dials: fear and goodwill.** They're separate, so more play styles work: a feared, resented block (*iron fist*) pays reliably but tips off the police and rivals the moment you slip; a liked, unafraid one (*neighbourhood favourite*) hides your people, warns you of rival crews and sends recruits, but pays late. **Respected** (feared and liked) is the hardest to reach and hold. Fear belongs to the lieutenant who holds the block; goodwill builds up in the family's name (§6.3).
- **Working the dials:** set a **stance** on your own blocks (e.g. *Generous*, *Firm*, *Iron fist*) that nudges them each month, and use one-off **jobs** (charity, intimidation) against a rival's blocks to loosen their hold. A block held for months is hard to crack, but never a wall.
- **In the prototype** the dials are per family (fear moving with a lieutenant comes with the lieutenants-and-blocks work). They move with how you sign up (quiet builds goodwill, firm and loud build fear), leaning, gunfire, heat (which wears goodwill down), a slow fade, stances and three jobs: **Charity**, **Intimidation** and **Bad-mouth them** (sours a rival's goodwill). They act on sign-ups and fights over doors (your grip helps you take doors; the holder's grip defends them), how long doors keep paying when nobody collects, raids and HQ raids (goodwill means nobody talks), tip-offs about rival crews, and recruiting (liked blocks send more, and better, men).
- **Fear and goodwill live in people, and a block's mood is the sum of them** (in the prototype for shopkeepers and households; officials and hoods have memories and loyalty, and get feelings later). Each shopkeeper, tenant, official and hood holds their own fear and goodwill toward each family (part of their opinion, §6.7), and a block's dials are the aggregate of the people on it. An action reaches as far as its scale: roughing up one shopkeeper moves him a lot and his neighbours a little; a block sign-up moves the block; charity on a street moves everyone on it; a shooting in the papers moves the whole ward, more where it happened. So one man can hold out on a block that fears you (and be the one to organise the others), a block can be won door by door, and the people who matter (§6.9) carry their own feelings with them when they move, die or change sides.
- **Property:** buildings you own, bought or taken over. Only property can hold a back room (Vice), a telephone, or launder money (Fixing). Owned buildings don't pay protection, but they can turn a small legit profit.

Each ward has 4–8 businesses. A building has a **front** (barber, laundry, cigar shop, garage, club) and a **back room** slot:
- **Speakeasy** · **gambling den** · **numbers bank** · **still / brewery** · **warehouse** · **"hotel"** (a brothel in all but name; see §13.1)

**Rackets:** protection · bootlegging (produce → transport → sell) · gambling · numbers · loansharking · and later, unions, construction and legit holdings.

### 7.5 The city's shape
The city isn't a flat grid of shops.
- **A river** runs through it, with **docks** along its banks. **Bridges** are the only way across, so travel goes by road and over the bridges: a rival across the water is further away than he looks, a bridge is worth watching, and a crew that has to cross is slower. (Travel is by path, not straight-line distance.)
- **Civic buildings** are fixed places that can't be bought, signed up or fitted out, and each does something:
  - **Central precinct:** the captain's office; the captain's envelope is paid here. **Station houses**, one per ward: the beat cops work out of them, and raids on a ward set out from its station, so rackets near a station are raided more and heat costs more nearby.
  - **Courthouse:** bail, the lawyer's work, and a recruiting ground as men come out of the cells.
  - **City Hall:** the alderman; fixing and permits (light in the prototype).
  - **The newspaper** (the Evening Ledger): where the reporter works.
  - **Church:** charity counts for more on its block; a recruiting ground for loyal men.
  - **Hospital:** the wounded mend faster.
  - **Docks, boxing gym, rail yard:** recruiting grounds. Liquor lands at the docks and the rail yard.
- Civic places are where named figures (§6.9) are found, so they're where you warn, rough up or pay them.
- **Getting about.** Turns are weekly, so **a one-off job should mostly be done inside the week it's ordered**: walking somewhere and doing the work. **Time passes hour by hour**: a crew walks a street an hour (across a ward in hours, across town in a day or so), a car twice as fast and a mechanic's three times. A job's length is mostly its **work**, counted in days. The day's business (events falling due, raids, crews drumming up work) happens as each day begins. **Watching:** at Slow a crew walks at a believable pace on screen and a week takes a little over two minutes; Normal and Fast compress it. The river still matters: a bridge out of the way adds hours.

### 7.2 Dirty and clean money
- Most income is **dirty**. Bribes and hood wages can be paid with dirty cash, but businesses, campaign donations and going legit need **clean** cash.
- **Laundering** goes through owned fronts, each with a capacity per month. Without an **accountant** (§6.4) it's slow and leaves a paper trail.
- **Unexplained wealth** (clean net worth well above legitimate income) builds **tax-case risk**, which rises sharply after 1931.

### 7.3 Resources and inventory
Some resources are **counted**, because they move around and can be lost. Others are **levels**, because they're about quality, not quantity.

| Counted (stock you can lose) | Levels (quality of service) |
|---|---|
| **Hoods** (people, each named) · **Guns** (pistols, shotguns, tommy guns) · **Cars and trucks** · **Liquor** (cases) · **Cash** (dirty and clean) | **Legal cover** (lawyer) · **Health** (doctor) · **Reputation** (newsman) |

- **Jobs use stock.** A hit needs guns and a car. A supply run needs a truck and the liquor in it. A job that's short of what it needs stalls or goes in worse equipped.
- **Stock can be lost.** Raids seize liquor and guns, a crashed truck loses the load, and a lost fight loses guns. Rivals can hijack a supply run.
- **Specialists produce and maintain it** (§6.4). Without them you buy on the open market (§6.4).
- **Where it's kept matters.** Stock sits in owned buildings (§7.1), so a raid on the warehouse is a raid on the arsenal.

### 7.4 The Repeal curve
Bootlegging margins stay high until 1931, then fall every month. Legit holdings and diversified rackets keep their value. The economy shifts under you, and families that don't diversify lose ground. **After Repeal every family shrinks.** It's both a challenge and a choice: it hits everyone, and getting out of liquor early softens it, at a cost while the money is still good.

---

## 8. Law and politics (medium depth)

### 8.1 Heat
- **Block heat** (local): from violence, raids and witnesses on that block. It **spreads a little** to neighbouring blocks each month. A hot block gets **more raids** on its rackets, **slower jobs** (patrols), **more arrests** of hoods working it, and **less goodwill** (tenants don't want cops on the stairs).
- **Block heat is shared.** It is police on the beat, not a mark against one family: whoever started it, everyone with business on that block pays. Shooting up a rival's streets heats his rackets too, and his violence on your blocks heats yours.
- **Family heat lands on the HQ.** Heat that's about the family rather than a place (loose talk, the papers tying shootings to you, owning too much of the ward, a patrolman's complaint) builds up at the boss's headquarters, so the big danger is a raid on HQ: cash seized and whoever is at home arrested. **HQ only moves by losing it** (raided or taken): a real blow, not a way to shed heat. (The prototype has the HQ raid but not losing HQ.)
- **Federal Attention** (global): from your **share of the city** plus headline-making violence. See §9.

### 8.2 Officials
Beat cops · precinct captains · judges · the District Attorney · aldermen · the Police Chief · the Mayor. Each has:
- A **price** and a **disposition** (*Bent, Pragmatic, Straight, Crusader*)
- A monthly **payroll** cost if bought. Miss a payment or embarrass them and they turn on you.
- A **memory**: they hold grudges and they remember favours.

### 8.3 Arrests and trials
Arrested people go to trial. The outcome depends on the judge, the DA, evidence and **witnesses**, and witnesses can be paid, scared or made to disappear, each with heat consequences. Convicted lieutenants who face long sentences may **talk**.

### 8.4 Elections (every 2 years: 1928, 1930, 1932)
- Races: **Mayor, DA, and aldermen** by ward.
- You can **back a candidate** (clean cash), **get out the vote** (lieutenants on Charm), **intimidate** (heat), or **stuff ballot boxes** (risky, with high federal attention).
- Rivals do the same. Elections are major turning points in a run.

### 8.5 The Task Force
When one family pulls clearly ahead, an incorruptible federal agent and their squad arrive to **target the leading family**: wiretaps, raids, turning your people. You can slow them down but not buy them.

---

## 9. Anti-snowball brakes
1. **Federal Attention scales with your share** of the city, not just your size. The leader always has it worst.
2. **Internal ambition:** every block or ward you hand out makes a lieutenant stronger (its bonuses are theirs, §5.2), and stronger lieutenants want more. A feared lieutenant who defects takes his blocks with him (§6.3).
3. **Rival coalitions:** AI families **team up against the leader**: truces with each other, joint hits, tip-offs to the cops about your operations.

Together these should keep the last third of a run tense, not a cleanup.

---

## 10. Rival families

- **2–3 rivals per run**, each built from a **fixed archetype plus randomised traits** (leaders, quirks, starting turf):

| Archetype | Plays like |
|---|---|
| **The Old Don** | Patient and political. Owns judges, avoids headlines, and strikes once and decisively. |
| **The Bootlegger** | Fast, violent expansion. Rich in the early game, struggles toward Repeal. |
| **The Machine** | A political organisation first and a gang second. Owns cops and aldermen and fights through the law. |
| **The Syndicate** | Money people. Strong at laundering and legit business, and buys muscle as needed. |

- Rivals use the **same order system** as the player: same fog of war, same informants, and their own lieutenants with ambition. **A coup in a rival family is an opportunity for you.**
- **Diplomacy:** truces, territory deals, joint hits, betrayals. Any rival can break a deal, and the archetype decides how likely they are to.
- **Grievances** give a rival reason to come after you: **taken blocks**, **insults** (hits, wrecked back rooms, beaten collectors) and **broken deals**. The rules are looser than a grand strategy game's war rules: the underworld's code is a set of guidelines. Breaking it costs some reputation, but when everyone goes after one family the hit is small, so piling on the leader is easy to justify.

---

## 11. Intel and fog of war
- You only see what **your people** see. Unexplored wards and rival operations stay dark.
- **Informants** (bent cops, bartenders, newsboys, a disgruntled rival hood) report on rival plans with a **confidence rating**.
- **Moles work both ways.** Rivals can plant one in your family, and you can plant one in theirs.
- Fog keeps the AI fair: it never cheats, it just has better informants than you sometimes.

---

## 12. Winning and losing

**Each age sets its own goals** (§14), and meeting them shapes the next age. These are Prohibition's:

| Outcome | Condition |
|---|---|
| **Elimination** | Every rival family destroyed or absorbed. |
| **Own the City** | Hold the **Mayor + Police Chief + DA + a majority of aldermen** at the same time for 6 consecutive months. |
| **Go Legit** | Reach a clean net-worth threshold with low Federal Attention, then **retire**. You can end the run early on your own terms with a bonus to your legacy score. |
| **Repeal** (Dec 1933) | If nobody has won, the game ends and scores **Legacy**: clean wealth, territory, officials owned, family survival, and the boss alive and free. |
| **Defeat** | The family collapses (no turf and no money), or the boss falls with no viable successor. This ends the whole run, in any age. |

---

## 13. Tone and presentation
- **Pulpy and wry.** Period slang, nicknames ("Two-Tone" Benny, Mickey "the Accountant"), caricatured hoods, and front pages with dark humour.
- The newspaper is the game's narrator. It summarises what happened, with whatever slant the press is being paid for.
- Clarity comes first: the map and every number must be readable at a glance. Mood comes second.

### 13.1 Hays Code presentation
The violence and vice are **in the game**: people die, rackets include brothels and gambling, and bodies end up in the river. What changes is **what the camera shows**. We present it the way a 1934 studio picture would:
- **Violence happens off-screen or in silhouette.** On the map: muzzle flashes behind a window, a car speeding away, a hat left on the pavement. No blood, no gore, no lingering on bodies. The newspaper and the ledger tell you the cost.
- **Cut away at the moment of impact.** React cards and events use the movie grammar of the era: a door closes, a shadow on a wall, a jump to the next morning's headline.
- **Vice is implied, never shown.** A "hotel" with a lot of late-night callers and a "hostess" on the books. The ledger is honest about where the money comes from, and the art and text stay suggestive and period-polite.
- **Language is period-clean.** Slang and threats, no modern profanity. "You'll be sleeping with the fishes" fits; swearing doesn't.
- **Wry nod to the Code:** the Code said crime must not pay. The newspapers (and the Task Force) agree, and the moralising headlines are part of the joke. The game itself lets you decide whether crime pays.

### 13.2 Art direction
- **Isometric city, 3D under a fixed camera.** A diorama-style isometric map of the city, made of 3D models seen from a fixed isometric angle (lighting, day and night, zoom and turns come almost free): brownstones, docks, rail yards, city hall. Wards are readable as districts, and fronts show their back-room trade through small details (a lookout on the corner, a truck at night).
- **The look: pre-rendered '90s isometric by day, noir by night.** A busy daytime diorama of small, detailed brick buildings, awnings, pavements, crowds and traffic in muted, realistic colours, the look of that era's city and management games rebuilt our own way (nothing from the original *Gangsters*). At night the palette drains toward noir: lit windows, streetlamps, headlights, and the Hays Code staging in the dark.
- **One continuous zoom, from the pavement to the desk.** Fixed angle, smooth zoom, and 90° turns to see behind tall buildings:
  1. **Street:** individual hoods, cars, doorways and people on the pavement. Scenes such as a collection, a tail, a raid or a meeting play out here, staged Hays Code style (§13.1).
  2. **Ward:** blocks, fronts, patrols and crews as small groups. The default view in the watch phase.
  3. **High over the city:** the whole city from far above (headcanon: a plane overhead), or a finer-scale paper map; the engine spike decides which reads better.
  4. **The desk:** keep zooming and the 3D city flattens and fades into the boss's city map on his desk, lined up exactly, with no cut. It has a paper look and modern clarity (paper texture and period type, clean icons and fills), and the map modes are its overlays.
- **Plan on the desk, watch in the city.** Orders, map modes, the desk of notices and the people list live on the desk map; the 3D city is where the month plays out and where you spot clues. Ordering from the city still works. One desk level for now; a regional map can come with later ages.
- **Map modes** (the prototype has Turf, Wealth, Income and Reach) switch the map between turf, **fear and goodwill**, **heat**, **who holds what** (by lieutenant, and the rival's where known) and **income** per block. The normal map carries light hints: dim streetlamps where it's hot, lit windows where you're liked.
- **Fog of war applies at every zoom level.** At street level you see only what your people see. Zooming into a ward with no informants shows dark windows and empty streets. Seeing more of the city is something you earn, and the zoom makes that visible.
- **Street-level details are clues.** A new car outside a lieutenant's house, a rival's truck making deliveries to "your" speakeasy, a stranger watching your front. The player who looks closely can spot betrayals before an informant reports them.
- **Art cost warning:** street level is the biggest art expense in the game. Keep it **modular**: a kit of building fronts, interiors-through-windows, vehicles and character sprites recombined procedurally, plus a small set of animated, staged scenes. Don't plan bespoke art per location. **Sources, with no artist yet:** bought modular kits restyled with our own palette, materials and post-processing; buildings assembled procedurally in code; an artist commissioned later for key art, the Steam capsule, the portrait kit and a style guide. Not AI-generated art.
- **Day and night.** The watch phase shows the month passing with lighting shifts. Most business happens after dark.
- **Character portraits** for everyone who matters (§6.7), **generated from a kit of parts**: layered faces, hair, hats, scars, clothes and ages drawn once by an artist and combined per character, aging over the run. Caricatured, pulp-illustration style to match the tone.
- **People on the streets:** thousands, just from filling the city with buildings. Most are **cheap shells** (a name, a home, a job, a few numbers), **promoted to full characters** (traits, opinions, memories) the moment they matter; the ambient crowd draws from them, its density and mood set by the street's wealth, heat and the hour.
- **Sound:** 1920s jazz, blues and dance-band recordings in the public domain, on the office gramophone or radio, plus a few original cues for tension and the newspaper. Check each recording's rights.
- **UI** in a period paper style (ledgers, telegrams, newspaper pages, dossiers) that stays clean and readable.

---

## 14. Ages (the long game)

*This replaces the roguelite layer (deeds, legacy points, the Counts ladder), dropped on 2026-11-21. Replay comes from the procedural city, its rivals and the ages, not from unlocks.*

**You play the family over the ages.** Prohibition is the first age. A family can carry on through the ages after it, with everything it has: its name and history, its turf and buildings, its people (who age, retire and have children who join) and a city that changes around it.

- **Each age changes the rules.** Prohibition is the boom. After Repeal everything gets harder and the family shrinks (§7.4). Then the war brings new chances (the black market, rationing), and so on. New rackets appear as old ones die, and neighbourhoods rise and decline.
- **Each age sets goals** (own city hall, go legit, control the docks). Meeting them shapes how the next age starts.
- **Start in any age** (1927, 1945, 1970...) with a family that fits it, or play straight through.
- **Variable length.** One age is a 3–5 hour run. A full campaign is much longer, so saving and resuming matter.
- **Turns lengthen as you grow** (§4), and layers of command (§5.7) keep a city-wide family manageable.

### 14.1 Every age ends with a front page
Every age, and every run, won or lost, ends with a **final front page**: an obituary, a trial verdict, a society-page retirement or a gangland "where are they now." The ending is something to remember (and screenshot).

**Scope:** the prototype stays on Prohibition in one ward. Ideas for later ages only shape what we build now if they're cheap.

---

## 15. Engineering notes
- **Orders are data.** The player and AI families submit the same order format, so the AI plays by the same rules.
- **Deterministic resolution** from a seeded RNG, so the same orders and seed always give the same month. That makes bugs reproducible, balance testing possible and seeds shareable.
- **Platform and engine:** PC on Steam first. The engine is chosen by a **spike** (plan: [SPIKE-engine.md](SPIKE-engine.md)): TypeScript + Babylon.js (keeping the sim and an HTML UI, in a desktop wrapper), Godot 4 and Unity each build the same slice (a few procedural '90s-style blocks from a bought kit, day to night, the four zoom levels down to the desk map, quarter turns, thousands of people as shells with a few promoted, one paper screen, a Steam build), judged on the look, scale and speed, working speed for the designer and Claude, and UI and shipping. The TypeScript simulation is the biggest asset whichever engine wins. Notes: [IDEAS-engine-and-art.md](IDEAS-engine-and-art.md).

---

## 16. Tutorial: learning the business
**The first run, with lessons switched on: "The Nephew."** It's January 1927. Uncle Aldo has been sent to Joliet and the police seized his café. You have $300, two cousins who can handle themselves, and his old street. The run starts from nothing like every other run (§4), and each lesson starts when you reach it. Each one ends with the option to **hire a lieutenant to take that area over**:

1. **Muscle.** The boss and the cousins, Vito and Carlo, sign up shops on one street and collect each month. *Teaches:* jobs, squads, ranking priorities, posture, the watch phase, react cards. *Ends:* once four shops are paying, Sal Benedetto, an experienced hood, comes asking for work. Take him on, **promote** him (or a cousin, once they've earned it) and hand over Protection. *Teaches:* hoods, promotion, delegation, branches and personality.
2. **Property.** With protection money coming in, buy your first building, maybe Aldo's old café back. Add a telephone. *Teaches:* property vs protection, and telephones (which matter in step 4).
3. **Vice.** Fit out a back room and open a speakeasy, then set up a still to supply it. *Teaches:* rackets, the supply chain, raids. *Ends:* once you have two rackets, give the Vice branches to a lieutenant, either a new hire or one with room for another branch.
4. **Trouble.** Calloway notices you. A hit on one of your shops triggers your first **Change of Plans**, and the telephone you bought decides how fast you can respond. *Teaches:* fights, Change of Plans, the Wire.
5. **Fixing.** Heat brings your first raid and an arrest. Pay off the precinct captain. *Ends:* hand The Police to whoever has the Charm for it.
6. **Specialists.** Your arrested man needs a **lawyer**: your first specialist. Soon after, the cash piling up needs an **accountant**. *Teaches:* family-wide services, and the risk of people who know too much.
7. **Ambition.** Your Muscle lieutenant, now running half your income, makes their first demand. *Teaches:* demands, loyalty signs, betrayal.

After that the lessons switch off, and the run carries on in the same city. Lessons trigger on progress, not on the calendar, so a player can go as fast or as slow as they like and skip any of them.

---

## 17. Vertical slice (the first prototype)
*v1 and v2 are built and playable (see `prototype/README.md`). Playtesting led to the areas-and-jobs model (§5.2) and starting from nothing (§4, §16). v2 rebuilds the slice around them:*
- **v2:** one ward, one established rival, **twelve months** (all of 1927), starting with the boss and two hoods. Four areas split into nine branches, with lieutenants taking one to three branches each, ranked job lists, hoods as capacity, the boss on the map, protection separate from property, counted guns, cars and liquor, and the tutorial lessons. Fixing is kept light (the precinct captain). Four specialists: recruiter, armourer, mechanic and lawyer. Change of Plans, react cards, heat, the Wire and the Morning Edition carry over from v1.

- **v3 (scale):** built in three steps. **Weekly turns** (seven days, four weeks to the month, money settled weekly and the slow dials monthly, a weekly edition and weekly telegrams), then **a bigger city** (four wards, two or three rival families, map pan and zoom; first with Calloway alone in the Second Ward, then a second family), then **a city with shape and recruiting** (a river with bridges and docks, travel by path, civic buildings and a station house per ward, §7.5; recruiting as a job at recruiting grounds instead of the hiring hall, §6.2), then **patches** (§5.7). Six months, January to June 1927. Test: does a week feel plannable, and does running several wards through lieutenants feel like running a family rather than a street?

*v1 scope:*
**Goal: prove the core loop is fun before building anything else.**
- **One ward, one rival family (the Bootlegger), three lieutenants each side, six months** (Jan–Jun 1927).
- **In:** lieutenant orders (goal + posture), personality deviations, the watch phase with react cards, Change of Plans with telephones and runners, heat with itemised causes, a simple economy (protection + three rackets), ambition, demands and betrayal, the AI rival using the same order system, fog of war on rival lieutenants, the Morning Edition.
- **Out:** politics, elections, trials, laundering, boss vulnerability and succession, the roguelite layer, isometric art (boxes on a grid).
- **Test questions:** Is it fun when lieutenants go off-script? Do Change of Plans moments create tension? Does the newspaper make you care what happened?

---

## 18. Open questions

1. **The ages after Prohibition.** Which ages, how long each one is, and what each one's goals are (§14).
2. **Final origin and trait list** (§6.6).
3. **Change of Plans tuning** (§5.5). Is 1–2 per month right? Which events trigger one?
4. **Job lists.** How many jobs per area before it feels like micromanagement? Can hoods be lent between areas mid-month?
5. **Specialist roster.** Which specialists are in the full game, and can a specialist ever become a lieutenant (or the reverse)?
6. **Boss attention.** Is a shared crew enough of a limit on the boss running everything, or does the boss also need limited attention per month?
7. **Engine for the full game.** TypeScript + Babylon.js, Godot 4 or Unity: decided by the spike (§15). Does the high zoom level read better as 3D from above or as a finer paper map?
8. **Lieutenant cap with layers of command.** Is the cap of six per boss, per capo, or for the whole family once there are capos (§5.7)?
9. **Heat does a lot.** Block heat drives raids, job speed, arrests and goodwill (§8.1). Does that read clearly, or does it need trimming?
10. **Capos acting alone.** When a card comes up the chain and you don't answer, what does each kind of capo do (§5.7)?
11. **Zoom on a city map.** Map modes colour whole blocks so they read from far out, and show each place's figure only when there's room (the prototype decides by tile size, as real zoom would). How far out does a city map go: wards, then districts? Real zoom and pan wait until the map is bigger than one ward.
12. **Hiring specialists in person.** How many candidates per post, how often they come through, how long a boss's interview takes, and when a fired specialist becomes a risk (§6.4)?
13. **How deep do characters go?** Which people get full opinions and memories (lieutenants and officials surely; every shopkeeper?), and how is that shown without drowning the player (§6.7)? How many authored notables does a run need for the cast to feel new (§6.8)?
14. **Fear and goodwill in people.** How many individuals does a block hold (each door, or a few voices: the landlord, the shopkeepers, the priest)? How far does each kind of action reach, and how fast do feelings spread between neighbours (§7.1)?
15. **How long is a week?** Is seven days enough to see a plan play out, or do most jobs now span turns? Does the weekly edition have enough to say, or should quiet weeks skip it?
16. **Patches.** Is one stance per patch enough, or do players want a mix (Hold the docks, Grow uptown)? How much should a lieutenant's personality bend the stance?

The grilling notes behind §5.2, §5.7, §7.1, §8.1 and §14 are in [IDEAS-grand-strategy.md](IDEAS-grand-strategy.md).

---

## Appendix A: decisions log (grilling sessions, 2026-11-19 and 2026-11-21)

| Topic | Decision |
|---|---|
| Setting | Prohibition era, with modern design. |
| Core pillars | People > Orders/Watch > Economy > Politics |
| Platform | Design doc first, then a browser prototype of the core loop; final engine decided later |
| Opponents | Single-player vs AI rivals. **No multiplayer.** |
| Player family | Blank slate: choose the boss's origin + traits at the start |
| Content | Violence and vice stay in; shown Hays Code style (implied, off-screen, cutaways) |
| Art | Isometric city, pulp-illustration portraits, period-paper UI |
| Politics | Medium depth (elections, officials, trials), paid for by fewer rivals |
| Run length | Variable. One age (Prohibition) is 3–5 hours in a procedurally generated city; a campaign can run on through later ages, towards a century in one city |
| Command model | Hybrid: lieutenants by default, costly direct orders |
| Watch phase | Fast map simulation + 2–5 react cards per month |
| Turn length | ~~Monthly while small; quarterly once you run the city~~ Weekly while you work the street, monthly once lieutenants hold wards, quarterly once you run the city (2026-12-03: a month was too long to plan at street level). Money settles weekly, with prices restated per week; mood, heat cooling, patience and other slow dials settle monthly (2026-12-03: with monthly books, three turns in four showed no money) |
| Mid-month response | Change of Plans: big events pause the month for re-issuing orders; speed depends on telephones and runners |
| Boss creation | One origin + two traits |
| Meta-progression | Dropped (2026-11-21). No roguelite layer: replay comes from the city, rivals and ages. Every ending is still a front page |
| Zoom | City → ward → street, with fog of war at every level |
| Lieutenant cap | 6 |
| Tutorial | First run with lessons switched on ("The Nephew"): learn each area in turn, hiring a lieutenant for each |
| Run start | A Prohibition run starts from the bottom: the boss, two or three hoods, no lieutenants. Origins change what you start with. You can also start in any later age with a family that fits it |
| Orders | Four areas split into nine branches. Each branch is run by the boss or a lieutenant; a lieutenant takes 1–3 branches with one shared crew. Ranked standing jobs, optional targets, hoods as capacity |
| Protection disputes | Pressure, not shooting: leaning on another family's door is a contest of nerve with the owner, with fists if their men are about. Guns only over property, back rooms and people. Rivals escalate slowly: anger builds as you take their doors or hurt their people, and only an angry rival attempts takeovers (2026-11-23) |
| Map modes (prototype) | A switcher over the map (also the M key): Turf, Wealth, Income and Reach (where sign-ups come easy, next to our turf or Calloway's). Both colour whole city blocks from a stepped scale, so they still read when the map is a city, with each held place outlined in its family's colour (solid if owned, dashed if it pays protection) so ownership stays visible. Wealth: how rich each block is, whoever holds it, with no numbers (we don't see Calloway's books). Income: ours only, what our places in each block took last month, with the total, and red where something came up short. Up close each of our places shows its own figure, and clicking a block lists its books with the reasons. Fear and goodwill, and heat, get modes when those systems exist (2026-11-27) |
| Idle orders | Each runner gives idle hoods a standing order: rest, watch our turf (defend nearby holdings at 80% of a guard) or drum up business (quiet sign-ups of nearby homes only). Same for rivals (2026-11-22) |
| Crew management | Lieutenants can be demoted (a meeting; big loyalty hit). Hoods can be let go between months. Hands freed mid-month pick up the next waiting job, and the orders screen shows each job's rough days (2026-11-22) |
| Hoods and promotion | Every hood is named, with stats, traits, history and experience. Jobs pick the best-suited squad; hoods grow, get hurt by name, and the experienced can be promoted. Lieutenants only come from promotion; new hoods come from recruiting jobs at the docks, gym, church, rail yard and courthouse |
| Specialists | One per resource: recruiter (hoods), armourer (guns), mechanic (cars), brewmaster (liquor), accountant (money), lawyer (legal cover), doctor (health), newsman (reputation). No crew, outside the lieutenant cap, and dangerous if they turn. Never required: without one you pay more or get worse |
| Resources | Mixed: hoods, guns, cars, liquor and cash are counted stock; legal cover, health and reputation are levels |
| Protection vs property | Separate: protection is shops (and homes) that pay you; property is buildings you own, which can hold back rooms and telephones |
| Homes and blocks | Every non-business lot is a home that pays a little protection. Blocks are order targets: one job signs up a whole block door to door. Free-form region selection (dragging out an area) is left for later |
| Next step | Vertical slice v2: rebuild the prototype around areas, jobs and starting from nothing (§17) |
| Anti-snowball | Federal attention by share + internal ambition + rival coalitions |
| Clock | Repeal (Dec 1933) is a hard end to the Prohibition age; the run can stop there or play on |
| Boss | Character on the map + succession system. You play the family, not the boss: blood first, but a strong capo can push past. People age |
| Tone | Pulpy and wry |
| Intel | Fog of war + informants with confidence ratings + moles both ways |
| Rivals | 2–3, archetype + random traits |
| Violence | Auto-resolve + one decisive react card |
| City | Procedural fictional city |
| Win conditions | Each age sets goals that shape the next. Prohibition's: Elimination · Own the City · Go Legit · Legacy score at Repeal |
| Ages | The family plays on through ages that change the rules: Prohibition's boom, the lean years after Repeal, the war's black market... Start in any age. Repeal's shrink is both a challenge and a choice |
| Blocks as power bases | Blocks aren't provinces; they're where a lieutenant's power lies. Granted by the boss; lieutenants ask for and swap them. Block bonuses go to the holder, so lieutenants specialise by territory. One cut rate per lieutenant. The boss holds only a few |
| Fear and goodwill | Two separate dials per block. Fear belongs to the lieutenant, goodwill to the family; a defector takes his feared blocks. Respected is the hardest corner. Stances on our blocks, jobs (charity, intimidation) against theirs |
| Heat | Local to blocks and spreads a little: more raids, slower jobs, more arrests, less goodwill. Family heat lands on the HQ, which only moves by losing it |
| Heat ownership | Block heat is shared by everyone with business on the block, whoever caused it: it's police on the beat. Family heat becomes HQ heat (talk, papers, ward share, complaints), and high HQ heat risks a raid on HQ. The prototype adds a Heat map mode and dim streetlamps where it's hot (2026-11-27) |
| Fear and goodwill (prototype) | Per family for now. Effects: sign-ups and door fights, paying and drifting, hiding (raids) and warnings (tip-offs), recruits. Tools: a stance per block (Generous, Firm, Iron fist) and three jobs (Charity, Intimidation, Bad-mouth them). A Mood map mode shows our standing (2026-11-27) |
| Heat jobs | The captain handles HQ heat and halves raids everywhere. **Pay off the beat** (Police) is a monthly envelope for the cops on one block: it cools that block fast and the blocks around it a little, and halves raids there. Rivals use it on their hottest racket's block (2026-11-27) |
| Consolidation for 0.2.0 | Lessons now introduce fear and goodwill, the Mood map, the desk, local and HQ heat, the beat and the consigliere; the police lesson ends on the captain or the beat. Win line lowered from 7,000 to 6,500 so fewer games end as draws (2026-11-27) |
| Characters and casting | Everyone is a character (Crusader Kings-style): traits that drive behaviour, opinions of the boss and each other with reasons, memories that come back as cards, relationships, and agendas acted on through the same order system. Who you meet changes every run: the rival boss, his lieutenants, officials, shopkeepers, notables and specialists are generated from pools (archetypes plus traits), with a few authored notables shuffled in; consistent within a run, seeded (§6.7, §6.8) (2026-11-27) |
| Cards from the situation | Cards come from what's happening, not a timer: a buy-out offer from a squeezed shop near our turf, bail when the police are about, a Calloway man selling out only if one is disloyal or loose-lipped, a favour asked by a block that likes us, a petition on a block that fears and resents us, a reporter when HQ is warm, the beat cop wanting more, and a sit-down (a truce over one contested block; breaking it is war). Alarm cards have answers that fit: a tip-off offers to guard the place (nearest crew, by reach), warn the owner (he holds out better) or let him come; an arrest offers the lawyer or the desk sergeant; a bad night offers to look after the families. Change of Plans stays for anything bigger. Several texts per card. Buy-outs are now 80% of the price, not 60%: at 60% one random card decided games (2026-11-27) |
| Fear and goodwill in people | Rework the dials down to individuals (shopkeepers, tenants, officials, hoods), with a block's mood as their aggregate. Actions reach as far as their scale: one person and a little their neighbours, a block, a street, or the whole ward for what makes the papers. Built for every building's people; one door can hold out on a block that fears us, and sign-ups, door fights and patience read the person while raids, tip-offs, recruits and the map read the block (2026-12-02) |
| Anyone can be a target | Three levels (warn, rough up, hit) against anyone: Calloway's people and hoods, officials and the press, shop owners, and our own lieutenants and hoods. Who they are sets the price (a patrolman beaten makes the police close ranks; a captain or reporter touched is a crackdown). Reactions through memory and opinion: victims remember, their circle reacts, our own people's loyalty slips when we turn on one of them. A list of people who matter, troublemakers first, with the reason for each; rivals who've moved against us stay on it out of sight. Officials and the reporter are named per run. Calloway roughs up our collector when provoked (§6.9) (2026-11-28) |
| Memory on cards (prototype) | A first slice of §6.7: people remember. Kearney's envelope rises $50 each time he's paid, and he's harder to scare after complaining. The reporter, Walt Emery, costs more each time and won't scare once hurt. A hood we bailed out owes us and can take the fall when someone important is arrested. A shopkeeper we roughed up can surface two months on with a grudge: make it right, remind him (he may be cowed), or let him talk. The consigliere adds his line to the big cards (2026-11-27) |
| Engine and art direction | PC on Steam first; the designer and Claude, no artist yet. 3D models under a fixed isometric camera; pre-rendered '90s isometric by day, noir by night. Bought kits restyled, procedural buildings, an artist later for key art and the portrait kit. One continuous zoom from street to ward to high over the city to the boss's map on his desk (paper look, modern clarity); plan on the desk, watch in the city. Thousands of people as shells, promoted when they matter. Public-domain period records. Engine chosen by a spike of Babylon.js, Godot and Unity (§13.2, §15) (2026-12-02) |
| Consolidation for 0.3.0 | Lessons now introduce the people list, warning, roughing up and hitting, the sit-down, and the consigliere's view; a grumbling lieutenant can be warned. Score lines moved to 3,800 (draw) and 6,000 (win), from 4,000 and 6,500, so wins and losses come out even. The autopilot hitting back at Calloway's troublemakers was tried and dropped: it provoked him into takeovers (2026-12-02) |
| Hiring specialists (later) | Every specialist is a person chosen from a few candidates, met by the boss in person: only the boss hires, and the interview is a boss job that takes his days and puts him on the street. Temperament, skill, history and ties, trust over time, and a sample of their work in the interview (2026-11-27) |
| Advice and the consigliere | Notices state facts and consequences, never instructions. A monthly briefing compares the month with the last (takings, places held, HQ heat, Calloway's holdings). A consigliere (a specialist) adds trends, forecasts, a read on Calloway and options, in his voice and with his bias (the prototype's is cautious); he reads only what we can see, so he can be wrong (2026-11-27) |
| Notices (the desk) | What last month left to deal with, built at month end: things that happened to us (Calloway took or leaned on a door, broke windows on or bad-mouthed us on our blocks, signed up a shop next to our turf; a door stopped paying; raids, an HQ raid) and what the ward's state says (HQ heat near the raid line, hot blocks we do business on, doors not collected, back rooms nobody ran). Worst first. Shown in the Morning Edition, kept on the orders screen with Show (switches to the map mode that explains it) and dismiss, and marked on the map (2026-11-27) |
| Layers of command | Grow with the family: promoted capos get lieutenants of their own. Same job lists, bigger jobs; capos write their people's lists. Honest reports. Reach down freely while small, at a rising cost later. Cards come up the chain |
| Map modes | Turf, fear and goodwill, heat, who holds what, income. Light hints on the normal map |
| Scale of the prototype (v3) | Four wards (about 36 blocks, 180 places) with two or three rival families, each with a home ward; weekly turns over six months (24 weeks of four to the month); map pan and zoom. The one-ward city was too small to show the game (2026-12-03) |
| Patches (coarse jobs) | A lieutenant can be given a patch of blocks with a stance (Grow, Hold, Milk) and turns it into ordinary jobs each week; hand-ordered jobs go on top. Chosen over a better block panel first, because it scales to a bigger city; a block panel may follow (2026-12-03) |
| Second rival family (v3) | Ned Hollis's gang, smaller and newer, in the Fourth Ward. In this step each rival is at odds only with the player, not with the other rival: they race for free doors but don't fight each other. Hollis notices you once you hold three places on his doorstep, or by the third month. Calloway keeps the sit-down and truce. Losses went from 84 to 110 in 300 games before retuning the score lines (2026-12-04) |
| Recruiting (prototype) | A Recruit job at a recruiting ground, run by any hood or lieutenant, ends with a card of a few named men (two as a rule, one to four), any of whom can be taken on; the ground shapes their stats, the block's mood how many and how good, charm and a recruiter help. Replaces the monthly hiring hall, because buying from a list wasn't involved enough. Rivals recruit the same way (2026-12-05) |
| The city's shape | A river with bridges as real chokepoints (travel by path over the bridges) and docks; civic buildings (central precinct and a station house per ward, courthouse, City Hall, the newspaper, church, hospital, docks, gym, rail yard) that can't be bought or protected and each do something. The four-ward grid wasn't interesting enough (2026-12-05) |
| Job time | Weekly turns want one-off jobs done inside the week they're ordered. At one street a day, a recruiting trip took six days or more and sign-ups ten, so most orders spilled into the next turn. Faster walking alone would make crews zip across the map, so time is finer instead: the day is played hour by hour, a crew walks a street an hour, and a week takes longer to watch at Slow (2026-12-05) |
| Rival grievances | Taken blocks, insults and broken deals. Looser than grand-strategy war rules: ganging up on one family costs little reputation |
