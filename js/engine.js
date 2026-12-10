/* Cricket match engine: ball-by-ball simulation following the Laws / standard playing conditions.
   Works in the browser and in Node (for tests). */
(function (root) {
  const FORMATS0 = {
    T10:  { key: 'T10',  name: 'T10',  overs: 10, maxBowler: 2,  pp: 3,  par: 10,  wk: 0.046, leagueOnly: true },
    T20:  { key: 'T20',  name: 'T20',  overs: 20, maxBowler: 4,  pp: 6,  par: 8.2, wk: 0.029 },
    ODI:  { key: 'ODI',  name: 'ODI',  overs: 50, maxBowler: 10, pp: 10, par: 5.8, wk: 0.0145 },
    SIX:  { key: 'SIX',  name: 'Sixes (6-a-side)', overs: 5, maxBowler: 1, pp: 0, par: 11, wk: 0.05, size: 6 },
    CLUB: { key: 'CLUB', name: 'Club (30 overs)', overs: 30, maxBowler: 6, pp: 0, par: 5.2, wk: 0.040, club: true },
    TEST: { key: 'TEST', name: 'Test (5 days)', overs: null, test: true, dayOvers: 90, days: 5, wk: 0.0120 },
    TEST4: { key: 'TEST4', name: "4-day match (first-class / Women's Test)", overs: null, test: true, dayOvers: 90, days: 4, wk: 0.0130 }
  };
  /* Custom limited-overs format: key "X<n>" = n overs a side (2-50). Rules scale like the ICC conditions: 20% of the overs per bowler, powerplay ~30%. */
  function customDef(n) {
    const lerp = (a, b, t) => a + (b - a) * Math.max(0, Math.min(1, t));
    return { key: 'X' + n, name: n + '-over match', overs: n, custom: true, maxBowler: Math.ceil(n / 5), pp: n <= 10 ? Math.ceil(n * 0.3) : Math.round(lerp(6, 10, (n - 20) / 30)), par: n <= 10 ? 10 : n <= 20 ? lerp(10, 8.2, (n - 10) / 10) : lerp(8.2, 5.8, (n - 20) / 30), wk: n <= 20 ? 0.046 : lerp(0.046, 0.030, (n - 20) / 30) };
  }
  const FORMATS = new Proxy(FORMATS0, { get(t, k) { if (typeof k === 'string' && !(k in t) && /^X\d+$/.test(k)) { const n = +k.slice(1); if (n >= 1 && n <= 50) t[k] = customDef(n); } return t[k]; } });
  const customKey = (n, min) => { n = Math.max(min || 2, Math.min(50, Math.round(+n) || 20)); return 'X' + n; };
  /* skill factor q in 0..1 (1 = perfect timing / pinpoint accuracy) -> multipliers on wicket probability and run weights */
  function skillMods(q, role) {
    if (role === 'bat') return q >= 0.85 ? { wk: 0.65, w4: 1.3, w6: 1.4, w0: 0.75 } : q >= 0.55 ? { wk: 0.95 } : q >= 0.3 ? { wk: 1.3, w4: 0.7, w6: 0.5, w0: 1.3 } : { wk: 2.0, w4: 0.4, w6: 0.2, w0: 1.6 };
    return q >= 0.75 ? { wk: 1.35, w4: 0.75, w6: 0.7, w0: 1.15, wide: 0.5 } : q >= 0.4 ? {} : { wk: 0.7, w4: 1.35, w6: 1.3, w0: 0.8, wide: 2.2, nb: 2 };
  }
  const PITCHES = { balanced: 'Balanced', flat: 'Flat (batting)', green: 'Green (seam)', dusty: 'Dusty (spin)' };
  /* Manual-control tables (multipliers on wicket probability and run weights) */
  /* field plans: out = fielders outside the 30-yard circle (of the 9 in the field); restrictions below cap this */
  const FIELDS = {
    attacking: { name: 'Attacking', out: 2, desc: 'slips and close catchers, wickets more likely, boundaries leak', wk: 1.22, w4: 1.12, w1: 0.9, w2: 0.9, w0: 1.05 },
    slips: { name: 'Slips & gully', out: 2, desc: 'three slips and a gully, for the edge', wk: 1.2, w4: 1.15, w1: 0.92, w0: 1.05 },
    ring: { name: 'Infield ring', out: 2, desc: 'saves the single, keeps the batter quiet', wk: 1.05, w4: 1.06, w1: 0.78, w2: 0.95, w0: 1.12 },
    balanced: { name: 'Balanced', out: 2, desc: 'standard field' },
    offside: { name: 'Off-side heavy', out: 3, desc: 'packed off side, bowl wide of off', wk: 1.04, w4: 0.95, w1: 0.95, w0: 1.08 },
    legside: { name: 'Leg-side trap', out: 3, desc: 'leg-side catchers, for the bouncer plan', wk: 1.06, w4: 0.97, w1: 0.97, w0: 1.05 },
    spin3: { name: 'Spin field (long-on/off)', out: 3, desc: 'spinners: long-on, long-off and deep mid-wicket', wk: 1.03, w4: 0.95, w6: 0.97, w1: 0.98, w0: 1.04 },
    norm3: { name: 'Standard field', out: 3, desc: 'standard three on the rope: third man, deep square, long-on', w4: 0.96, w1: 1.02 },
    defensive: { name: 'Defensive', out: 4, desc: 'protects the boundary a little', wk: 0.88, w4: 0.8, w6: 0.95, w1: 0.95, w0: 1.1 },
    pace4: { name: 'Pace field', out: 4, desc: 'pace: third man, fine leg, deep square, long-on', wk: 0.94, w4: 0.84, w6: 0.95, w1: 1.04, w0: 1.04 },
    spin4: { name: 'Spin field (deep cover)', out: 4, desc: 'spin: long-off, long-on, deep mid-wicket, deep cover', wk: 0.95, w4: 0.84, w6: 0.9, w1: 1.04, w0: 1.0 },
    boundary: { name: 'Boundary saving', out: 5, desc: 'five on the rope, death overs', wk: 0.92, w4: 0.72, w6: 0.88, w1: 1.15, w2: 1.15, w0: 0.9 },
    death5: { name: 'Death field', out: 5, desc: 'yorker field: fine leg, third man, deep square, long-on, deep cover', wk: 0.94, w4: 0.78, w6: 0.85, w1: 1.12, w2: 1.1, w0: 0.95 },
    std5: { name: 'Spread field', out: 5, desc: 'five out, balanced around the ground', wk: 0.93, w4: 0.8, w6: 0.92, w1: 1.1, w2: 1.08, w0: 0.95 },
    /* limited-overs extras (not offered in Tests): defensive, short-area catching and mixed fields */
    sweep: { lim: 1, name: 'Defensive: sweepers', out: 5, desc: 'sweeper cover and deep midwicket, long-on and long-off, third man: take the boundary away', wk: 0.93, w4: 0.78, w6: 0.92, w1: 1.12, w2: 1.1, w0: 0.95 },
    prot6: { lim: 1, name: 'Defensive: protect the six', out: 5, desc: 'five fielders deep all round the ground: no sixes, give the singles', wk: 0.94, w4: 0.9, w6: 0.6, w1: 1.05, w0: 1.0 },
    nosgl: { lim: 1, name: 'Defensive: no singles', out: 1, desc: 'everyone close in a tight ring: save the single, the boundary is open', wk: 1.0, w4: 1.12, w1: 0.72, w2: 0.9, w0: 1.15 },
    catch1: { lim: 1, name: 'Short area: close catchers', out: 1, desc: 'two slips, gully, silly point and short leg: attack for the edge', wk: 1.22, w4: 1.14, w1: 0.92, w0: 1.06 },
    shsp: { lim: 1, name: 'Short area: spin attack', out: 2, desc: 'slip, silly point, short leg and bat-pad for the spinner', wk: 1.14, w4: 1.06, w1: 0.9, w0: 1.1 },
    shpc: { lim: 1, name: 'Short area: pace attack', out: 1, desc: 'slips, leg slip and short leg, for the new ball or the bouncer', wk: 1.2, w4: 1.12, w1: 0.92, w0: 1.05 },
    mixoff: { lim: 1, name: 'Mixed: off ring, leg catchers', out: 1, desc: 'off side in a ring, leg slip and short leg for the leg-side hit', wk: 1.1, w4: 1.02, w1: 0.9, w0: 1.1 },
    mixleg: { lim: 1, name: 'Mixed: leg deep, off catchers', out: 3, desc: 'leg side on the rope, slips and gully on the off side', wk: 1.08, w4: 0.95, w6: 0.95, w1: 1.02 },
    /* Test-match fields (only offered in Tests): close catchers, few men on the rope */
    tnew:  { test: 1, name: 'Test: new ball', out: 0, desc: 'three slips and a gully, mid-off and mid-on up, for the new ball', wk: 1.16, w4: 1.08, w1: 0.92, w0: 1.06 },
    tset:  { test: 1, name: 'Test: old ball (pace)', out: 0, desc: 'slip and gully, point and cover, mid-off, mid-on and the leg side, all inside 15 yards', wk: 1.02, w4: 1.0 },
    tspin: { test: 1, name: 'Test: spin (close catchers)', out: 0, desc: 'slip, silly point, short leg and bat-pad, the rest inside 15 yards', wk: 1.1, w4: 1.02, w1: 0.9, w0: 1.1 },
    tleg:  { test: 1, name: 'Test: leg trap (short ball)', out: 0, desc: 'leg slip, short leg, backward square and deep square for the bouncer plan', wk: 1.08, w4: 0.97, w1: 0.95, w0: 1.06 },
    tatt:  { test: 1, name: 'Test: all-out attack', out: 0, desc: 'slips, gully, silly point and short leg: chase the last wickets', wk: 1.24, w4: 1.15, w6: 1.1, w1: 0.88, w0: 1.04 },
    tdef:  { test: 1, name: 'Test: defensive (five on the rope)', out: 5, desc: 'deep fielders all round: wear the batter down, concede singles', wk: 0.86, w4: 0.75, w6: 0.92, w1: 1.15, w2: 1.1, w0: 1.08 }
  };
  const DELIVERIES = {
    good:    { name: 'Good length', types: 'fms' },
    yorker:  { name: 'Yorker', types: 'fm', wk: 1.25, w4: 0.9, w6: 0.55, w0: 1.15, nb: 2.5, wide: 1.4 },
    bouncer: { name: 'Bouncer', types: 'fm', wk: 1.12, w4: 1.1, w6: 1.25, w0: 1.05, wide: 1.5 },
    slower:  { name: 'Slower ball', types: 'fm', wk: 1.1, w4: 0.95, w6: 1.1, w0: 1.05 },
    flighted:{ name: 'Flighted', types: 's', wk: 1.15, w4: 1.05, w6: 1.25, w0: 0.95 },
    flat:    { name: 'Flat & quick', types: 's', wk: 1.05, w4: 0.88, w6: 0.8, w0: 1.1 },
    googly:  { name: 'Variation / googly', types: 's', wk: 1.12, w4: 1.05, w6: 1.05, wide: 1.5 }
  };
  const SHOTS = {
    defend: { name: 'Defend', i: 0.07, t: 0.03, wk: 0.8, w1: 0.8, w0: 1.35 },
    rotate: { name: 'Rotate strike', i: 0.36, t: 0.10, w1: 1.5, w2: 1.25, w0: 0.65, wk: 0.95 },
    attack: { name: 'Attack', i: 0.72, t: 0.28 },
    big:    { name: 'Big hit', i: 1.0, t: 0.5, wk: 1.2 }
  };
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  function mulberry(seed) { let a = seed >>> 0; const f = function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; f.get = () => a; f.set = v => { a = v | 0; }; return f; }   // the state can be saved, so a paused match carries on exactly where it stopped
  const isKeeper = p => p.role === 'WK' || !!p.keeper;
  const isBowler = p => p.type !== '' && p.bowl >= 45;
  /* how many closing overs the bowling side plans: 6 in 50-over games, 4 in T20 and shorter */
  const deathN = f => f && f.overs >= 40 ? 6 : 4;
  const overStr = b => Math.floor(b / 6) + (b % 6 ? '.' + (b % 6) : '');

  /* ---------- XI rules ---------- */
  function validateXI(xi, fmtKey) {
    const f = FORMATS[fmtKey], errs = [];
    const N = f.size || 11;
    if (xi.length !== N) errs.push('Select exactly ' + N + ' players (' + xi.length + ' selected).');
    if (!xi.some(isKeeper)) errs.push('You need a wicket-keeper in the ' + (f.size ? 'side' : 'XI') + '.');
    const bw = xi.filter(isBowler);
    if (f.size) return errs;   // sixes: everyone except the keeper bowls one over
    if (xi.length === 11) {
      if (f.test) { if (bw.length < 4) errs.push('Test XI needs at least 4 genuine bowlers (' + bw.length + ').'); }
      else {
        if (bw.length < 5) errs.push('Need at least 5 bowling options (' + bw.length + ') so no bowler exceeds ' + f.maxBowler + ' overs.');
        if (bw.length * f.maxBowler < f.overs) errs.push('Bowling quota too low: ' + bw.length + ' bowlers x ' + f.maxBowler + ' = ' + bw.length * f.maxBowler + ' of ' + f.overs + ' overs.');
      }
    }
    return errs;
  }
  function overall(p) { return p.role === 'WK' ? p.bat + 4 : p.role === 'BWL' ? p.bowl : p.role === 'AR' ? (p.bat + p.bowl) / 2 + 8 : p.bat; }
  /* balanced XI by quality: best keeper, the best specialist bowlers, then the best remaining batters / all-rounders; always 5+ bowling options */
  function autoPickXI(pool, fmtKey) {
    const f = FORMATS[fmtKey], used = new Set(), xi = [];
    if (f.size) {   // sixes: the best keeper plus the best all-round players
      const k = pool.filter(isKeeper).sort((a, b) => b.bat - a.bat)[0];
      const sc6 = p => p.bat * 0.55 + p.bowl * 0.45 + (p.role === 'AR' ? 8 : 0), srt = a => a.sort((x, y) => sc6(y) - sc6(x));
      const rest = srt(pool.filter(p => p !== k && !isKeeper(p))).concat(srt(pool.filter(p => p !== k && isKeeper(p))));   // a second keeper would not bowl, so non-keepers first
      return orderXI((k ? [k] : []).concat(rest).slice(0, f.size));
    }
    const take = p => { if (p && !used.has(p.id) && xi.length < 11) { used.add(p.id); xi.push(p); return true; } return false; };
    const by = (arr, fn) => arr.slice().sort((a, b) => fn(b) - fn(a));
    const left = () => pool.filter(p => !used.has(p.id));
    const bowlScore = p => p.bowl + (p.role === 'AR' ? p.bat * 0.1 : 0), batScore = p => p.bat + (p.role === 'AR' ? p.bowl * 0.1 : 0);
    take(by(pool.filter(isKeeper), p => p.bat + (p.role === 'WK' ? 5 : 0))[0]);
    by(left().filter(p => p.role === 'BWL'), bowlScore).slice(0, 3).forEach(take);                       // three frontline bowlers
    by(left().filter(p => p.role === 'BAT'), p => p.bat).slice(0, 4).forEach(take);                       // four best pure batters
    by(left().filter(p => p.role === 'AR'), batScore).slice(0, 2).forEach(take);                          // two best all-rounders
    by(left().filter(p => p.role !== 'WK' && p.role !== 'BWL'), batScore).slice(0, Math.max(0, 10 - xi.length)).forEach(take);   // fill if short
    const nb = f.test ? 4 : 5;
    while (xi.length < 11 && left().some(isBowler)) take(by(left().filter(isBowler), bowlScore)[0]);       // 4th specialist / best bowler left
    by(left(), overall).forEach(take);
    // guarantee enough bowling options: swap the weakest non-bowling batter for the next best bowler
    while (xi.filter(isBowler).length < nb && left().some(isBowler)) {
      const weak = by(xi.filter(p => !isBowler(p) && p.role !== 'WK'), p => -p.bat)[0]; if (!weak) break;
      xi.splice(xi.indexOf(weak), 1); used.delete(weak.id); take(by(left().filter(isBowler), bowlScore)[0]);
    }
    return orderXI(xi);
  }
  /* batting order by quality: best batters first (a keeper or all-rounder can open), specialist bowlers last */
  function orderXI(xi) {
    const by = (arr, fn) => arr.slice().sort((a, b) => fn(b) - fn(a));
    return by(xi.filter(p => p.role !== 'BWL'), p => p.bat + (p.role === 'AR' ? -2 : 0)).concat(by(xi.filter(p => p.role === 'BWL'), p => p.bat));
  }
  function posName(i) { return ['Opener', 'Opener', '#3', '#4', '#5', '#6', '#7', '#8', 'Tail', 'Tail', 'Tail'][i] || ''; }

  /* ---------- Innings ---------- */
  class Innings {
    constructor(m, bi, o) {
      o = o || {};
      this.m = m; this.bi = bi; this.team = m.teams[bi];
      this.order = o.order || m.xi[bi].slice();
      this.fielders = m.xi[1 - bi];
      this.keeper = this.fielders.find(p => p.role === 'WK') || this.fielders.find(p => p.keeper) || this.fielders[0];
      this.runs = 0; this.wkts = 0; this.balls = 0; this.ballsInOver = 0; this.legalInOver = 0;
      this.extras = { w: 0, nb: 0, b: 0, lb: 0, pen: 0 };
      this.bat = {}; this.order.forEach(p => { this.bat[p.id] = { p, runs: 0, balls: 0, f4: 0, s6: 0, out: null, state: 'dnb' }; });
      this.striker = this.order[0].id; this.non = this.order[1].id; this.next = 2;
      this.bat[this.striker].state = 'in'; this.bat[this.non].state = 'in';
      this.bowl = {}; this.lastBowler = null; this.cur = null; this.fow = [];
      this.freeHit = false; this.overBalls = []; this.overRuns = 0;
      this.maxBalls = o.maxBalls || null; this.maxWkts = o.maxWkts || 10;
      this.target = o.target || null; this.done = false; this.declared = false;
      this.superOver = !!o.superOver; this.chasing = !!o.chasing; this.label = o.label || '';
      this.boundaries = 0;
    }
  }

  /* ---------- Match ---------- */
  class Match {
    constructor(o) {
      this.format = o.format; this.fmt = FORMATS[o.format];
      this.teams = [o.teamA, o.teamB];           // {id,name,color}
      if (FORMATS[o.format] && FORMATS[o.format].size) {   // sixes: every player bowls except the keeper, so give non-bowlers a part-timer's bowling
        const fx = xi => { let kept = false; return xi.map(p => isKeeper(p) && !kept && (kept = true) ? Object.assign({}, p, { bowl: 0, type: '' }) : Object.assign({}, p, { bowl: Math.max(p.bowl, 46), type: p.type || 'm' })); };
        const ca = o.capA && o.xiA.indexOf(o.capA), cb = o.capB && o.xiB.indexOf(o.capB);
        o.xiA = fx(o.xiA); o.xiB = fx(o.xiB); if (ca >= 0 && o.capA) o.capA = o.xiA[ca]; if (cb >= 0 && o.capB) o.capB = o.xiB[cb];
      }
      this.xi = [o.xiA, o.xiB]; this.captain = [o.capA || o.xiA[0], o.capB || o.xiB[0]];
      this.pitch = o.pitch || 'balanced';
      this.practice = o.practice || null; this.reviewsInit = o.reviews != null ? o.reviews : (FORMATS[o.format] && FORMATS[o.format].test ? 3 : 2); this.control = o.control || null; this.focus = o.focus || null; this.opening = o.opening || null; this.death = o.death ? [o.death, null] : null;   // opening[0] / [1]: [over1 bowler id, over2 bowler id] for the side fielding that is team 0 / 1
      this.impact = !!o.impact && Array.isArray(o.bench); this.bench = this.impact ? o.bench.map(b => b.slice()) : null; this.impactAsk = !!o.impactAsk; this.impactUsed = [null, null]; this._impactDone = false;   // Impact Player: franchise T20, one swap per team at the innings break
      this.overSet = null; this.women = !!o.women;
      this.rng = mulberry(o.seed != null ? o.seed : Math.floor(Math.random() * 4294967296));
      this.innings = []; this.cur = null; this.totalBalls = 0;
      this.finished = false; this.result = null; this.followOn = false; this.log = [];
      this.tossWinner = null; this.tossDecision = null; this.soRound = 0; this.mainInnings = 0;
      this.wkMult = (this.fmt.test ? 0.55 + 0.9 * this.rng() : 0.85 + 0.3 * this.rng()) * (this.pitch === 'flat' ? 0.85 : this.pitch === 'green' ? 1.1 : 1);
      /* match-day form swing for each side; volatile teams (e.g. Sri Lanka) swing much more, so they can beat anyone or lose to anyone */
      this.swing = [o.teamA, o.teamB].map(t => (this.rng() - 0.5) * (t && t.volatile ? 24 : 12));
      this.hot = [o.teamA, o.teamB].map(t => !!(t && t.volatile) && this.rng() < 0.10);   // a 'hot day' for a volatile side: capable of a record chase
      /* weather: some days lose overs to rain / bad light (about one Test in three has any; at most ~70 overs in the match) */
      this.rainByDay = []; this.dayCuts = []; this.rainLost = 0;
      if (this.fmt.test) {
        let budget = 70;
        for (let d = 0; d < this.fmt.days; d++) { let ov = 0; if (budget > 0 && this.rng() < 0.12) { ov = Math.min(budget, 6 + Math.floor(Math.pow(this.rng(), 1.5) * 40)); budget -= ov; } this.rainByDay.push(ov); this.rainLost += ov * 6; }
        let c = 0; for (let d = 0; d < this.fmt.days; d++) { c += this.fmt.dayOvers * 6 - this.rainByDay[d] * 6; this.dayCuts.push(c); }   // cumulative balls at the end of each day
      }
      this.daySnaps = [];
      this.stats = { catches: {}, stumpings: {}, runouts: {} };
    }
    r() { return this.rng(); }
    doToss(callerIdx, call) {
      const flip = this.r() < 0.5 ? 'heads' : 'tails';
      this.tossWinner = flip === call ? callerIdx : 1 - callerIdx;
      this.tossFlip = flip; return this.tossWinner;
    }
    chooseAI(idx) {  // AI decision on winning the toss
      const f = this.fmt;
      if (f.test) return (this.pitch === 'dusty' || this.r() < 0.25) ? 'bat' : (this.pitch === 'flat' ? 'bat' : 'bowl');
      return this.pitch === 'dusty' ? 'bat' : (this.r() < 0.7 ? 'bowl' : 'bat');
    }
    start(decision) {
      this.tossDecision = decision;
      const batIdx = decision === 'bat' ? this.tossWinner : 1 - this.tossWinner;
      this.firstBat = batIdx;
      this.newInnings(batIdx);
      this.say(this.teams[this.tossWinner].name + ' won the toss and chose to ' + decision + '.');
    }
    say(t) { this.log.push(t); }
    /* a paused match: everything needed to rebuild it exactly (players are stored once and referenced) */
    snapshot() {
      const P = {}, isP = v => v && typeof v === 'object' && typeof v.id === 'string' && typeof v.bat === 'number' && typeof v.bowl === 'number' && 'role' in v;
      const rep = (k, v) => {
        if (k === 'm' || k === 'fmt' || k === 'rng' || k === 'cur' && v && typeof v === 'object' || k === 'team' || k === 'fielders') return undefined;
        if (typeof v === 'function') return undefined;
        if (isP(v)) { if (!P[v.id]) P[v.id] = JSON.parse(JSON.stringify(v, (kk, vv) => kk === 'm' ? undefined : vv)); return { $p: v.id }; }
        return v;
      };
      const cur = this.innings.indexOf(this.cur), json = JSON.stringify(this, rep);
      return { v: 1, json, P, rng: this.rng.get(), cur };
    }
    static restore(snap) {
      const objs = {}, d = JSON.parse(snap.json, (k, v) => v && typeof v === 'object' && '$p' in v ? (objs[v.$p] || (objs[v.$p] = snap.P[v.$p])) : v);
      const m = Object.create(Match.prototype); Object.assign(m, d); m.fmt = FORMATS[m.format]; m.rng = mulberry(0); m.rng.set(snap.rng);
      m.innings.forEach(inn => { Object.setPrototypeOf(inn, Innings.prototype); inn.m = m; inn.team = m.teams[inn.bi]; inn.fielders = m.xi[1 - inn.bi]; });
      m.cur = m.innings[snap.cur] || null; return m;
    }
    /* Impact Player: once per team, at the innings break, swap one player for one of the named substitutes (who can bat and bowl). Returns an error text or null. */
    impactSub(side, outId, inId) {
      const inn = this.cur; if (!this.impact) return 'Impact Player is not in use in this match.';
      if (this.impactUsed[side]) return 'The Impact Player has already been used.';
      if (!inn || inn.index !== 1 || inn.balls !== 0 || inn.superOver) return 'The Impact Player can only come on at the innings break.';
      const xi = this.xi[side], oi = xi.findIndex(p => p.id === outId), bi = this.bench[side].findIndex(p => p.id === inId); if (oi < 0 || bi < 0) return 'Not a valid swap.';
      const sub = this.bench[side][bi], out = xi[oi], trial = xi.map((p, i) => i === oi ? sub : p), errs = validateXI(trial, this.format); if (errs.length) return errs[0];
      if (inn.bi === side) { const k = inn.order.findIndex(p => p.id === outId); if (k < 0 || inn.bat[outId].state !== 'dnb') return 'That batter is already at the crease.'; inn.order[k] = sub; delete inn.bat[outId]; inn.bat[sub.id] = { p: sub, runs: 0, balls: 0, f4: 0, s6: 0, out: null, state: 'dnb' }; }
      xi[oi] = sub; this.bench[side].splice(bi, 1);
      if (this.captain[side] && this.captain[side].id === outId) this.captain[side] = xi[0];
      if (inn.bi !== side) inn.keeper = inn.keeper0 = inn.fielders.find(p => p.role === 'WK') || inn.fielders.find(p => p.keeper) || inn.fielders[0];
      this.impactUsed[side] = { out, in: sub }; this.say('Impact Player: ' + sub.name + ' replaces ' + out.name + ' for ' + this.teams[side].name + '.'); return null;
    }
    /* the computer's side picks the substitute that helps most: a bowler when it is about to field, a batter when it is about to chase */
    aiImpact(side) {
      const inn = this.cur, xi = this.xi[side], bat = inn.bi === side; let best = null, gain = 5;
      this.bench[side].forEach(sub => xi.forEach(out => {
        if (bat && inn.bat[out.id] && inn.bat[out.id].state !== 'dnb') return;
        const g = bat ? sub.bat - out.bat : sub.bowl - out.bowl; if (g <= gain) return;
        if (!bat && (out.role === 'BWL' || out.role === 'AR' && out.bowl >= 60 || out.role === 'WK')) return;
        if (bat && (out.role === 'WK' || out.role === 'BAT' && out.bat >= 60)) return;
        if (!validateXI(xi.map(p => p === out ? sub : p), this.format).length) { gain = g; best = [out, sub]; }
      }));
      if (best) this.impactSub(side, best[0].id, best[1].id);
    }
    needsImpact() { const inn = this.cur; return !!(this.impact && this.impactAsk && inn && inn.index === 1 && inn.balls === 0 && !inn.superOver && !this.impactUsed[0] && !this._impactAsked && !this.finished && (this._impactAsked = true)); }
    newInnings(bi, extra) {
      const f = this.fmt;
      const o = Object.assign({}, extra || {});
      if (!f.test && !o.superOver) o.maxBalls = f.overs * 6;
      if (f.size) o.maxWkts = f.size - 1;   // sixes: all out when five have gone
      if (o.superOver) { o.maxBalls = 6; o.maxWkts = 2; }
      const inn = new Innings(this, bi, o);
      inn.index = this.innings.length; this.reviewsLeft = this.reviewsInit != null ? this.reviewsInit : 2;   // DRS reviews for the user's batting side, per innings
      this.innings.push(inn); this.cur = inn; return inn;
    }
    teamTotal(ti) { return this.innings.filter(i => i.bi === ti && !i.superOver).reduce((s, i) => s + i.runs, 0); }
    ballsLeftTest() { return this.fmt.dayOvers * 6 * this.fmt.days - this.rainLost - this.totalBalls; }
    day() { for (let d = 0; d < this.dayCuts.length; d++) if (this.totalBalls < this.dayCuts[d]) return d + 1; return this.fmt.days; }
    /* totals so far (both sides' runs, wickets) for the day-by-day report */
    snap() { return { runs: this.teamTotal(0) + this.teamTotal(1), wkts: this.innings.reduce((s, i) => s + i.wkts, 0), bat: this.cur ? this.teams[this.cur.bi].name + ' ' + this.cur.runs + '/' + this.cur.wkts : '' }; }
    /* one row per day played: overs bowled, overs lost to rain, runs and wickets */
    dayReport() {
      if (!this.fmt.test) return [];
      const rows = [], cur = this.day(), now = this.snap(); let prev = { runs: 0, wkts: 0 }, start = 0;
      for (let d = 0; d < this.fmt.days; d++) {
        if (d + 1 > cur) break;
        const end = this.dayCuts[d], snap = this.daySnaps[d] || (d + 1 === cur ? now : null); if (!snap) break;
        const balls = Math.max(0, Math.min(this.totalBalls, end) - start);
        rows.push({ day: d + 1, overs: overStr(balls), lost: this.rainByDay[d], runs: snap.runs - prev.runs, wkts: snap.wkts - prev.wkts, score: snap.bat, live: d + 1 === cur && !this.daySnaps[d] });
        prev = snap; start = end;
      }
      return rows;
    }

    /* effective ratings */
    batEff(inn, b) {
      const eye = Math.min(1, b.balls / (this.fmt.test ? 30 : 12));
      let v = b.p.bat - (this.fmt.test ? 8 : this.fmt.key === 'ODI' ? 5 : 3) * (1 - eye) + this.swing[inn.bi] + (this.fmt.test ? 0 : this.fmt.key === "ODI" ? 3 : this.fmt.key === "T20" ? 0 : 9);   // re-centres scoring now that AI XIs carry a full bowling attack
      if (inn.target && !this.fmt.test && !inn.superOver) {   // chasing pressure: a required rate far above par drags the batters down
        const bl = Math.max(1, inn.maxBalls - inn.balls), rrr = (inn.target - inn.runs) / bl * 6;
        let pr = clamp((rrr - this.fmt.par * 1.15) * (this.fmt.key === 'ODI' ? 5 : 3.2), 0, this.fmt.key === 'ODI' ? 22 : 16);
        if (this.teams[inn.bi].volatile) pr *= this.hot[inn.bi] ? 0 : 0.5;
        v -= pr;
      }
      if (inn.target && this.teams[inn.bi].volatile) v += 1 + (this.hot[inn.bi] ? 9 : 0);   // fearless chasers; on a hot day they can chase anything
      if (this.pitch === 'flat') v += 3; if (this.pitch === 'green') v -= 2;
      if (this.fmt.club) v = 55 + (v - 55) * 0.7;
      return v;
    }
    /* a batter or keeper the user chose to bowl: plays as a part-timer for this match (bowling 38 at least, medium pace unless they already have a style) */
    bq(p) { const a = this.bowlAs && this.bowlAs[p.id]; return a ? Math.max(p.bowl, a.bowl) : p.bowl; }
    tp(p) { const a = this.bowlAs && this.bowlAs[p.id]; return p.type || (a ? a.type : ''); }
    bowlEff(inn, p) {
      let v = this.bq(p) + this.swing[1 - inn.bi], o = Math.floor(inn.balls / 6);
      if (this.fmt.test) v += (inn.index >= 2 ? 3 : 0);
      const day = this.fmt.test ? this.day() : 1;
      if (this.tp(p) === 'f') {
        if (this.pitch === 'green') v += 5; if (this.pitch === 'dusty') v -= 4; if (this.pitch === 'flat') v -= 3;
        if (o < (this.fmt.test ? 20 : 6)) v += 3;
        if (this.fmt.test && (this.totalBalls / 6) % 80 < 12 && this.totalBalls > 480) v += 3;  // new ball after 80 overs
      } else if (this.tp(p) === 's') {
        if (this.pitch === 'dusty') v += 6; if (this.pitch === 'green') v -= 3; if (this.pitch === 'flat') v -= 3;
        if (this.fmt.test) v += (day - 1) * 1.6;
      if (this.fmt.test) v += (day - 1) * 1.2;
      } else { if (this.pitch === 'flat') v -= 2; if (this.pitch === 'green') v += 2; }
      if (this.fmt.club) v = 55 + (v - 55) * 0.7;
      return v;
    }
    intent(inn) {
      const f = this.fmt; const over = Math.floor(inn.balls / 6);
      if (f.test) {
        let i = 0.07 + (this.day() >= 4 ? 0.02 : 0);
        if (inn.index === 3 && inn.target) {
          const need = inn.target - inn.runs, bl = this.ballsLeftTest();
          const rrr = need / Math.max(6, bl) * 6;
          if (rrr > 4.2 || (rrr > 3.4 && inn.wkts >= 5)) i = 0.04;           // shut up shop, play for the draw
          else if (rrr < 3.6 || bl < 400) i = 0.30;
          else i = 0.2;
        }
        if (inn.index >= 2 && inn.lead > 250) i += 0.1;       // quick runs before a declaration
        return i;
      }
      const left = f.overs - over; let i;
      switch (f.key) {
        case 'T10': i = over < 3 ? 0.85 : left <= 2 ? 1 : 0.8; break;
        case 'SIX': i = over < 4 ? 0.9 : 1; break;
        case 'T20': i = over < 6 ? 0.72 : left <= 4 ? 0.95 : 0.55; break;
        case 'ODI': i = over < 10 ? 0.5 : left <= 10 ? 0.78 : 0.32; break;
        default:    i = over < 6 ? 0.55 : left <= 5 ? 0.85 : 0.42;
      }
      if (inn.superOver) i = 1;
      else if (inn.target) {
        const bl = Math.max(1, inn.maxBalls - inn.balls), need = inn.target - inn.runs;
        const rrr = need / bl * 6;
        i += clamp((rrr - f.par) / 12, -0.12, 0.35);
      }
      if (inn.wkts >= 6 && !(inn.target && inn.maxBalls - inn.balls < 30)) i -= 0.08;
      if (inn.freeHit) i += 0.2;
      return clamp(i, 0.06, 1);
    }

    /* choose next bowler obeying max overs + no consecutive overs */
    /* Tests: bowlers bowl spells from one end, the two ends alternating each over. Pace spells run up to about 10 overs, spinners go longer (up to about 20); a bowler leaking runs is taken off early. */
    chooseBowler(inn) {
      const f = this.fmt; if (!f.test || inn.superOver) return this.chooseBowler0(inn);
      const over = Math.floor(inn.balls / 6), end = over % 2, sp = inn._spell || (inn._spell = [null, null]), h = sp[end];
      if (h) {
        const p = inn.fielders.find(q => q.id === h.id), bw = inn.bowl[h.id], leaking = bw && bw.balls >= 18 && bw.runs / (bw.balls / 6) > 5.2 + (p && p.type === 's' ? 0.5 : 0);
        if (p && p.id !== inn.lastBowler && h.n < h.max && !leaking) { h.n++; return p; }
      }
      /* no wicket for a long time: break the rhythm with a part-timer for a couple of overs (auto bowling) */
      const lw = inn._lw && inn._lw.w === inn.wkts ? inn._lw : (inn._lw = { w: inn.wkts, over }), drought = over - lw.over;
      if (drought >= 22 && over - (inn._ptAt != null ? inn._ptAt : -99) >= 18) {
        const part = inn.fielders.filter(q => q.type !== '' && q.bowl >= 25 && q.role !== 'BWL' && q.bowl < 75 && q.id !== inn.lastBowler && !(h && q.id === h.id));
        if (part.length) {
          part.sort((x, y) => y.bowl - x.bowl); const q = part[Math.floor(this.r() * Math.min(2, part.length))];
          inn._ptAt = over; sp[end] = { id: q.id, n: 1, max: 2 + Math.floor(this.r() * 2) }; return q;
        }
      }
      inn._ex = h ? h.id : null;
      const b = this.chooseBowler0(inn); inn._ex = null;
      const mx = b.type === 's' ? 12 + Math.floor(this.r() * 9) : b.type === 'm' ? 6 + Math.floor(this.r() * 4) : 6 + Math.floor(this.r() * 5);
      sp[end] = { id: b.id, n: 1, max: mx };
      return b;
    }
    /* who may bowl at all: anyone with a bowling type rated 25+; a side with only 4 (or fewer) real bowlers may also use its token bowlers (15+) for a couple of overs */
    canBowl(inn, p) { if (p.type === '') return false; if (p.bowl >= 25) return true; if (this.fmt.test || inn.superOver || p.bowl < 15) return false; return inn.fielders.filter(q => isBowler(q) && !(q.role !== 'BWL' && q.bowl < 75)).length <= 4; }
    chooseBowler0(inn) {
      const f = this.fmt, over = Math.floor(inn.balls / 6);
      const squad = inn.fielders.filter(p => this.canBowl(inn, p));
      let cand = squad.filter(p => p.id !== inn.lastBowler && (f.test || (inn.bowl[p.id] ? inn.bowl[p.id].balls : 0) < f.maxBowler * 6));
      if (!f.test && !inn.superOver) { const ok = this.bowlerOptions(inn).filter(o => o.ok).map(o => o.p); if (ok.length) cand = ok; }   // plan the whole innings: nobody over their quota, no consecutive overs, enough overs left to finish
      if (inn.superOver) cand = inn.fielders.filter(isBowler).sort((a, b) => b.bowl - a.bowl).slice(0, 1);
      if (inn._ex != null && cand.some(p => p.id !== inn._ex)) cand = cand.filter(p => p.id !== inn._ex);
      if (!cand.length) cand = squad.filter(p => p.id !== inn.lastBowler);
      if (!cand.length) cand = inn.fielders.filter(p => p.id !== inn.lastBowler);
      /* the user's plan for the closing overs always wins; and the overs before it never use up a planned bowler's quota or put him on just before his slot */
      const dpl = !f.test && !inn.superOver && this.death ? this.death[inn.fielders === this.xi[0] ? 0 : 1] : null;
      if (dpl && dpl.some(Boolean)) {
        const N = deathN(f), sl = Math.floor(inn.balls / 6) - (f.overs - N), bowledB = q => (inn.bowl[q.id] ? inn.bowl[q.id].balls : 0) / 6;
        if (sl < N) {
          const from = Math.max(0, sl), nextId = dpl[from], keep = cand.filter(q => {
            const need = dpl.slice(from).filter(x => x === q.id).length - (sl >= 0 && dpl[sl] === q.id ? 1 : 0);
            return !(need > 0 && (f.maxBowler - bowledB(q) - 1 < need || (sl < 0 && nextId === q.id && sl === -1)));
          });
          if (sl < 0 && keep.length) cand = keep; else if (sl >= 0) { const fd = dpl[sl]; if (fd) { const q = squad.find(x => x.id === fd && x.id !== inn.lastBowler && bowledB(x) < f.maxBowler); if (q) return q; } }
        }
      }
      const dpid = this.deathPick(inn); if (dpid) { const forcedD = cand.find(p => p.id === dpid) || (this.bowlerOptions(inn, true).find(o => o.p.id === dpid && o.ok) || {}).p; if (forcedD) return forcedD; }   // the user's plan for the last 4 overs
      const oid = this.openingFor(inn);
      if (!inn.superOver && over < 2 && oid && oid[over]) { const forced = cand.find(p => p.id === oid[over]); if (forced) return forced; }
      const frontline = inn.fielders.filter(p => isBowler(p)).sort((a, b) => b.bowl - a.bowl).slice(0, 2).map(p => p.id);
      /* pressure overs: the last 4 overs of a chase that is still alive (or the last 3 of an innings) are for the best specialists, never part-timers, whatever their form */
      let crit = false;
      if (!f.test && !inn.superOver && f.overs - over <= 4) {
        if (inn.target) { const need = inn.target - inn.runs, rrr = need / Math.max(1, inn.maxBalls - inn.balls) * 6; crit = need > 0 && rrr >= 5.5 && rrr <= 18; }
        else crit = f.overs - over <= 3;
      }
      /* threat: the batting side is ahead of the game (chase cruising, or first innings scoring fast) -> bring the main bowlers on now */
      let threat = false;
      if (!f.test && !inn.superOver && over >= f.pp) {
        const bl = inn.maxBalls - inn.balls;
        if (inn.target) { const need = inn.target - inn.runs; threat = need > 0 && need / Math.max(1, bl) * 6 <= f.par * 0.85 && bl >= 24; }
        else threat = inn.balls >= 30 && inn.runs / inn.balls * 6 >= f.par * 1.25;
      }
      const partTimer = p => p.role !== 'BWL' && p.bowl < 75;
      // part-timers only fill the overs the main bowlers' quotas cannot cover (e.g. 4 mains x 4 = 16 -> 4 part-time overs), and bowl them in the middle overs
      const mains = inn.fielders.filter(p => isBowler(p) && !partTimer(p)).length;
      const ptAllowed = f.test ? 99 : Math.max(f.overs >= 40 && !inn.superOver ? (mains <= 4 ? 14 : 10) : 0, f.overs - mains * f.maxBowler);   // ODI: a few part-time overs are fine, they let the main bowlers be kept for the end
      let ptUsed = 0; Object.values(inn.bowl).forEach(b => { if (partTimer(b.p)) ptUsed += b.balls / 6; });
      const dscore = q => q.bowl + (q.death ? 20 : 0) + (q.type === 'f' ? 12 : q.type === 's' ? -8 : 0);   // who is kept for the last overs: pace / yorker bowlers first
      const frontline3 = inn.fielders.filter(isBowler).sort((a, b) => dscore(b) - dscore(a)).slice(0, 3).map(p => p.id);
      /* the 'save for the death' penalties only apply while another main bowler is free; never hand the overs to part-timers instead */
      const altMain = cand.some(p => !partTimer(p) && !p.death && !frontline3.includes(p.id));
      /* break the batters' rhythm: after an expensive over (or two) a part-timer bowls an over or two, then the main bowlers come back. Not in the powerplay or the last 4 overs. */
      if (!f.test && !inn.superOver && over >= f.pp && f.overs - over > 4 && over - (inn._rbAt != null ? inn._rbAt : -9) >= 5) {
        /* situation: the last over(s) went for runs, or a batter is set and going fast (a change of pace can bring a mishit). Not worth it once the tail is in. */
        const bt = inn.bat[inn.striker], bn = inn.bat[inn.non];
        const setFast = q => q && q.balls >= 14 && q.runs >= 22 && q.runs / q.balls >= 1.35;
        const hot = inn.wkts <= 6 && ((inn._prev1 || 0) >= 14 || (inn._prev1 || 0) + (inn._prev2 || 0) >= 23 || ((setFast(bt) || setFast(bn)) && (inn._prev1 || 0) >= 8));
        if (hot) {
          const ptOv = q => (inn.bowl[q.id] ? inn.bowl[q.id].balls : 0) / 6;
          const pts = cand.filter(p => partTimer(p) && p.bowl >= 30 && ptOv(p) < 2 && ptUsed < 5).sort((a, b) => b.bowl - a.bowl);
          if (pts.length) { inn._rbAt = over; inn._rbOver = over; const pk = pts[Math.floor(this.r() * Math.min(2, pts.length))]; inn._rbBowler = pk.id; return pk; }
        }
      }
      /* ODI bowling plan inputs */
      const odiPlan = !f.test && !inn.superOver && f.overs >= 40 && over >= f.pp;
      const fewMains = true;   // every side: the main bowlers do not all bowl their full 10 before the death, part-timers share the middle
      let holdUntil = 40, breakMode = false, mains4 = [], pace2 = [];
      if (odiPlan) {
        const bl = inn.maxBalls - inn.balls, need = inn.target ? inn.target - inn.runs : 0, rrr = inn.target ? need / Math.max(1, bl) * 6 : 0;
        const tight = inn.target && need > 0 && Math.abs(rrr - f.par) <= 1.3 && inn.wkts <= 7;
        holdUntil = tight ? f.overs - 5 : f.overs - 10;
        const lastF = inn.fow.length ? inn.fow[inn.fow.length - 1].runs : 0, stand = inn.runs - lastF, sinceW = inn._wkBalls && inn._wkBalls.length ? inn.balls - inn._wkBalls[inn._wkBalls.length - 1] : inn.balls;
        breakMode = inn.wkts >= 7 || stand >= 100 || (sinceW >= 108 && stand >= 60);
        const mm = inn.fielders.filter(q => isBowler(q) && !partTimer(q)).sort((a, b) => dscore(b) - dscore(a));
        mains4 = mm.slice(0, 4).map(q => q.id);
        pace2 = mm.filter(q => q.type === 'f').slice(0, 2).map(q => q.id);
      }
      let best = null, bs = -1e9;
      cand.forEach(p => {
        const bb = inn.bowl[p.id] ? inn.bowl[p.id].balls : 0;
        let s = this.bowlEff(inn, p) + (this.r() - 0.5) * 8;
        // current form: a bowler going for runs is rested for another bowler, one taking wickets / bowling economically is trusted
        const bw = inn.bowl[p.id];
        if (bw && bw.balls >= 6) {
          const econ = bw.runs / (bw.balls / 6), par = f.test ? 3.2 : f.par * 0.95;
          const fm = clamp((par - econ) * 2.6 + bw.wkts * 3.5, -16, 9);
          s += partTimer(p) || fm > 0 ? fm : fm * 0.15;      // a main bowler is backed after a bad spell, a part-timer is not
          if (bw.lastOver >= (f.test ? 9 : 13)) s -= partTimer(p) ? 7 : 0;     // just got hit for a big over
        }
        const left = f.test ? 99 : f.overs - over;
        if (!f.test) {
          const quota = f.maxBowler - bb / 6;
          if (quota <= 1 && left > 6) s -= 12;               // do not burn the last over too early
          if (left <= 4 && p.type === 'f') s += 6;           // death overs: pace
          if (left <= 3 && p.type === 's') s -= 8;           // spinners are not death bowlers
          if (left <= 4) s += clamp((p.bowl - 62) * 0.35, -4, 10) + (quota >= 1 ? 3 : 0);   // pressure overs: best bowlers with overs left
          else if (over >= f.pp && frontline.includes(p.id) && quota <= 2 && left > 5) s -= 5;  // hold the two best back for the death
          if (over < f.pp && p.type === 'f') s += 4;
          if (over >= f.pp && over < f.overs - 5 && p.type === 's') s += 4;
        } else { s -= Math.max(0, bb / 6 - 14) * 1.5; if (p.bowl < 55) s -= 25; }
        if (p.role === 'BWL' || p.bowl >= 60) s += 0; else s -= 6;
        if (!f.test && !crit && partTimer(p)) { if (ptUsed >= ptAllowed) s -= 60; else if (over < f.pp || f.overs - over <= 4) s -= 12; else if (threat) s -= 10; }
        if (threat && !crit && !partTimer(p)) s += clamp((p.bowl - 60) * 0.25, -3, 6);
        if (p.death && !f.test) {   // death specialist: little early, a lot at the end
          const lf2 = f.overs - over, endPhase = lf2 <= (f.overs >= 40 ? 10 : 4), oversDone = bb / 6;
          if (!endPhase && !crit && altMain) s -= oversDone >= (f.overs >= 40 ? 3 : 1) + (threat ? 1 : 0) ? 40 : (over < f.pp ? 20 : 8);
          else s += 14;
        }
        // save the best bowlers' last overs for the finish: part-timers and the 4th/5th bowlers fill the middle
        if (!f.test && !crit) { const q2 = f.maxBowler - bb / 6, lf = f.overs - over; if (altMain && lf > (f.overs >= 40 ? 8 : 4) && frontline3.includes(p.id) && q2 <= (f.overs >= 40 ? 2 : 1)) s -= 30; }
        /* ODI plan: the lead main bowler gets 7 overs before the death, the other three main bowlers are kept (about 5 each) for after over 40 -- or until the last 5 overs when the game is tight.
           When the batting side is collapsing or a partnership will not break, the two main pace bowlers carry on up to 9 overs each. */
        /* a side with only 4 (or fewer) real bowlers shares the middle overs with its part-timers so the main bowlers still have overs for the finish */
        if (odiPlan && !crit && p.bowl < 25) { if (bb / 6 >= 2) s -= 80; else if (over < holdUntil && !breakMode && ptUsed < ptAllowed) s += 52; }
        if (odiPlan && !crit && fewMains && partTimer(p) && over < holdUntil && ptUsed < ptAllowed && bb / 6 < 3 && !breakMode) s += 34;
        if (odiPlan && !crit && !partTimer(p)) {
          const od = bb / 6, isPace2 = pace2.includes(p.id);
          if (breakMode && isPace2) { s += od < 9 ? 22 : -40; }
          else if (over < holdUntil) { const cap = p.type === 's' && !fewMains ? 99 : pace2.includes(p.id) ? 8 : mains4.includes(p.id) ? 6 : 99; const cap2 = fewMains ? Math.min(cap, 8) : cap; if (od >= cap2) s -= 80; }   // spinners may finish their 10 in the middle; the two main pacemen get 8 before the death and keep 2 for the end
        }
        /* T20 and shorter: the two best bowlers still have an over in hand until the last 5 overs (they never finish their quota early) */
        if (!f.test && !inn.superOver && f.overs < 40 && f.overs >= 10 && !crit && over < f.overs - 5 && frontline.includes(p.id) && bb / 6 >= f.maxBowler - 1) s -= 80;
        if (crit) s = this.bowlEff(inn, p) + (this.r() - 0.5) * 3 + clamp((p.bowl - 60) * 0.6, -12, 14) - (partTimer(p) ? 30 : 0) + (p.death ? 8 : 0) + (left <= 3 ? (p.type === 'f' ? 5 : p.type === 's' ? -9 : 0) : 0);   // last 3 overs: pace and yorkers, not spin
        if (s > bs) { bs = s; best = p; }
      });
      return best;
    }

    /* one delivery; returns event object */
    step(ctl) {
      ctl = ctl || {};
      if (this.finished) return null;
      const f = this.fmt, inn = this.cur;
      if (this.impact && !this._impactDone && inn.index === 1 && inn.balls === 0 && !inn.superOver) { this._impactDone = true; [0, 1].forEach(sd => { if (!(this.impactAsk && sd === 0) && !this.impactUsed[sd]) this.aiImpact(sd); }); }
      if (inn.legalInOver === 0 && !inn.cur) {
        const pi = this.pendingInput();
        if (pi && pi.type === 'over' && !ctl.auto) return { kind: 'need', need: pi };
        this.beginOver(inn, null, null);
      }
      const bwl = inn.bowl[inn.cur], bp = bwl.p, st = inn.bat[inn.striker], sp = st.p;
      const clockNote = inn._note || null; inn._note = null;
      const ev = { kind: 'ball', stopClock: clockNote, inn: inn.index, bowler: bp.name, batter: sp.name, runs: 0, text: '', wicket: false, extra: null, boundary: 0, over: overStr(inn.balls), legal: true };

      const rr = this.r.bind(this);
      // manual choices only apply to the user's team; opposition settings come from the AI
      let del = null, shot = null;
      if (this.control && !inn.superOver) {
        if (this.userFielding(inn) && this.control.bowl && ctl.delivery && DELIVERIES[ctl.delivery] && DELIVERIES[ctl.delivery].types.indexOf(this.tp(bp)) >= 0) del = ctl.delivery;
        if (this.userBatting(inn) && this.control.bat && ctl.shot && SHOTS[ctl.shot]) shot = ctl.shot;
      }
      /* individual-player mode: the user's player supplies shot/delivery choice plus a skill factor (timing for batting, accuracy for bowling) */
      let tm = {};
      if (this.focus && !inn.superOver) {
        const fo = this.focus;
        if (fo.bat && inn.bi === 0 && (fo.all || sp.id === fo.id)) { if (ctl.shot && SHOTS[ctl.shot]) shot = ctl.shot; if (typeof ctl.tq === 'number') tm = skillMods(ctl.tq, 'bat'); }
        if (fo.bowl && inn.bi === 1 && (fo.all || bp.id === fo.id)) { if (ctl.delivery && DELIVERIES[ctl.delivery] && DELIVERIES[ctl.delivery].types.indexOf(this.tp(bp)) >= 0) del = ctl.delivery; if (typeof ctl.acc === 'number') tm = skillMods(ctl.acc, 'bowl');
          /* the bowler's chosen pace, line and length: pace takes wickets but strays; wide of the stumps is safe to leave, the middle is hittable */
          tm = Object.assign({}, tm); const mu = (k, v) => { tm[k] = (tm[k] || 1) * v; };
          if (typeof ctl.speed === 'number') { const d = ctl.speed - 1; mu('wk', 1 + d * 1.1); mu('w6', 1 - d * 0.4); mu('w4', 1 + d * 0.7); mu('wide', 1 + Math.max(0, d) * 4); mu('nb', 1 + Math.max(0, d) * 3); }
          if (typeof ctl.line === 'number') { const a = Math.abs(ctl.line); if (a < 0.3) { mu('wk', 1.08); mu('w4', 1.06); mu('w1', 1.05); } else if (a <= 0.9) { mu('wk', 1.1); mu('w0', 1.1); mu('w4', 0.95); } else { mu('wide', 2.2); mu('w0', 1.2); mu('wk', 0.8); mu('w4', 0.85); } }
        }
      }
      const fld = FIELDS[inn.field || 'balanced'], dl = del ? DELIVERIES[del] : {}, sh = shot ? SHOTS[shot] : {};
      const fm = k => inn.fieldAuto ? 1 + ((fld[k] || 1) - 1) * 0.4 : (fld[k] || 1);   // auto-changed fields only nudge the odds
      const mod = k => fm(k) * (dl[k] || 1) * (sh[k] || 1) * (tm[k] || 1);
      let forceNb = false;
      if (del === 'bouncer' && !f.test) { inn.bouncers = (inn.bouncers || 0) + 1; if (inn.bouncers > 2) forceNb = true; }
      if (ctl && ctl.noBall) forceNb = true;                                     // ball pitched off the pitch: no-ball
      const contact = !!(ctl && ctl.swung && typeof ctl.tq === 'number' && ctl.tq >= 0.3);   // the batter hit it: it cannot be a bye or leg-bye   // max 2 short balls per over
      let pWide = (f.test ? 0.014 : 0.026) * (dl.wide || 1) * (tm.wide || 1), pNb = (this.tp(bp) === 'f' ? 0.009 : 0.004) * (dl.nb || 1) * (tm.nb || 1);
      if (this.fmt.club) { pWide *= 1.6; pNb *= 1.6; }
      const roll = forceNb ? pWide + pNb / 2 : ctl && ctl.wideBall ? 0 : rr();   // wideBall: the user left a ball wide of reach
      let runs = 0, extraKind = null, legal = true, wicket = null, byeRuns = 0;
      const q = (this.batEff(inn, st) - this.bowlEff(inn, bp)) / 100;
      const intent = shot ? (f.test ? sh.t : sh.i) : this.intent(inn);

      if (roll < pWide) {
        extraKind = 'w'; legal = false; runs = 1 + (rr() < 0.07 ? 4 : 0) - (0);
        if (rr() < 0.03 && !inn.freeHit) { // stumped off a wide
          if (this.tp(bp) === 's') wicket = { kind: 'st', by: inn.keeper }; }
      } else if (roll < pWide + pNb) {
        extraKind = 'nb'; legal = false; runs = 1;
      } else if (roll < pWide + pNb + 0.012 && !contact) {
        extraKind = rr() < 0.5 ? 'b' : 'lb'; byeRuns = rr() < 0.85 ? 1 : (rr() < 0.7 ? 2 : 4);
      }

      const faced = extraKind !== 'w';   // ball counted against batter (not for wides)
      let batRuns = 0;
      if (!extraKind || extraKind === 'nb') {
        // run / wicket outcome off the bat
        const rbOn = !f.test && inn._rbBowler === bp.id && inn._rbOver != null && Math.floor(inn.balls / 6) - inn._rbOver <= 1;   // batters out of rhythm against the change: mishits
        const tailK = !f.test && sp.bat < 30 ? 0.72 : 1;   // specialist bowlers at the end dig in rather than swing, so the tail lasts a bit longer
        const pw0 = tailK * (rbOn ? 1.3 : 1) * f.wk * this.wkMult * (0.7 + 0.75 * intent) * Math.exp(-2.1 * q) * (1 + 0.9 * Math.max(0, 1 - st.balls / 12));
        /* collapses feed on themselves in the model (new batters, tail); real sides steady after a clutch of wickets, so the chance eases when several fell recently */
        const recent = (inn._wkBalls || []).filter(x => inn.balls - x < 18).length;
        const brake = f.test ? 1 : recent >= 4 ? 0.5 : recent === 3 ? 0.68 : recent === 2 ? 0.86 : 1;
        let pw = clamp(pw0 * brake * mod('wk'), 0.003, f.test ? 0.14 : 0.11);
        if (inn.freeHit || extraKind === 'nb') pw = 0;
        if (rr() < pw) {
          // choose dismissal
          const t = this.tp(bp), x = rr();
          let kind;
          if (t === 's') kind = x < 0.46 ? 'ct' : x < 0.66 ? 'b' : x < 0.82 ? 'lbw' : 'st';
          else kind = x < 0.60 ? 'ct' : x < 0.80 ? 'b' : 'lbw';
          if (kind === 'ct' && rr() < 0.045) { kind = 'drop'; }
          if (kind === 'drop') { batRuns = rr() < 0.6 ? 1 : 0; ev.drop = true; }
          else wicket = { kind, by: kind === 'ct' ? this.pickFielder(inn, bp) : kind === 'st' ? inn.keeper : null };
        }
        if (!wicket && !ev.drop) {
          const w = this.runWeights(intent, q, inn, mod);
          batRuns = this.pick(w, [0, 1, 2, 3, 4, 6]);
          // run-out chance on running deliveries
          if (!wicket && batRuns >= 1 && batRuns <= 3 && rr() < 0.010 + 0.004 * intent) {
            wicket = { kind: 'ro', by: this.pickFielder(inn, null), who: rr() < 0.5 ? 'striker' : 'non' };
            batRuns = batRuns - 1 > 0 ? batRuns - 1 : 0;
          }
        }
      }
      // apply
      let total = runs + batRuns + byeRuns;
      if (extraKind === 'w') { inn.extras.w += runs; bwl.runs += runs; bwl.w += runs; }
      else if (extraKind === 'nb') { inn.extras.nb += 1; bwl.runs += 1 + batRuns; bwl.nb++; inn.bat[inn.striker].runs += batRuns; }
      else if (extraKind === 'b' || extraKind === 'lb') { inn.extras[extraKind] += byeRuns; }
      else { bwl.runs += batRuns; }
      if (!extraKind) st.runs += batRuns;
      if (extraKind === 'nb' && batRuns === 0) { /* nothing */ }
      if (faced) st.balls++;
      if (batRuns === 4) { st.f4++; ev.boundary = 4; inn.boundaries++; }
      if (batRuns === 6) { st.s6++; ev.boundary = 6; inn.boundaries++; }
      inn.runs += total; inn.overRuns += (extraKind === 'b' || extraKind === 'lb') ? 0 : total - 0;
      if (legal) { inn.balls++; bwl.balls++; inn.legalInOver++; this.totalBalls++; }
      ev.runs = total; ev.extra = extraKind; ev.legal = legal;
      // free hit logic
      const wasFH = inn.freeHit;
      if (!f.test) { if (extraKind === 'nb') inn.freeHit = true; else if (legal) inn.freeHit = false; }
      // strike rotation by runs run
      const runsRun = extraKind === 'w' ? Math.max(0, runs - 1) : (batRuns >= 1 && batRuns !== 4 && batRuns !== 6 ? batRuns : 0) + byeRuns;
      let swap = (runsRun % 2 === 1);

      if (wicket) {
        let outId = inn.striker;
        if (wicket.kind === 'ro' && wicket.who === 'non') outId = inn.non;
        if (wasFH && wicket.kind !== 'ro') { wicket = null; }
        else this.dismiss(inn, outId, wicket, bwl, ev);
      }
      if (wicket && ev.wicket) {
        // new batter takes the vacated end, crossing already accounted for in runs
        if (this.unlimited(inn)) { const rb = inn.bat[ev.outId]; rb.state = 'in'; rb.out = null; rb.outs = (rb.outs || 0) + 1; }   // practice: the batter carries on after a dismissal
        else if (inn.wkts < inn.maxWkts && inn.next < inn.order.length) {
          if (!f.test && !inn.superOver) {   // tactics: promote the best of the next three when the finish or an early collapse needs it
          const ov = Math.floor(inn.balls / 6), late = f.overs - ov <= 5, early = ov < f.pp && inn.wkts <= 2;
          if ((late || early) && inn.next + 1 < inn.order.length) {
            const win = inn.order.slice(inn.next, inn.next + 3), bestB = win.reduce((a, p) => (p.bat + (late && p.role === 'BWL' ? -8 : 0) > a.bat + (late && a.role === 'BWL' ? -8 : 0) ? p : a), win[0]);
            const k = inn.order.indexOf(bestB); if (k > inn.next) { inn.order.splice(k, 1); inn.order.splice(inn.next, 0, bestB); }
          }
        }
        const nb = inn.order[inn.next++]; inn.bat[nb.id].state = 'in'; ev.newBatterId = nb.id;
          if (ev.outId === inn.striker) inn.striker = nb.id; else inn.non = nb.id;
        } else { inn.done = true; }
        // runs completed before run-out: crossing
        if (wicket.kind === 'ro' && swap) { const t = inn.striker; inn.striker = inn.non; inn.non = t; }
        swap = false;
      }
      if (swap) { const t = inn.striker; inn.striker = inn.non; inn.non = t; }

      ev.text = this.describe(ev, inn, bp, sp, wicket, extraKind, batRuns, byeRuns);
      inn.overBalls.push(ev.wicket ? 'W' : extraKind === 'w' ? 'Wd' : extraKind === 'nb' ? 'Nb' + (batRuns || '') : extraKind ? (byeRuns + extraKind) : String(batRuns));
      ev.score = inn.runs + '/' + inn.wkts;

      // over completed
      let overDone = false;
      if (inn.legalInOver === 6) {
        overDone = true;
        const t = inn.striker; inn.striker = inn.non; inn.non = t;
        if (inn.overRuns === 0 && inn.overBalls.every(b => b === '0' || b === 'W')) bwl.maidens++;
        if (inn.bowl[inn.cur]) inn.bowl[inn.cur].lastOver = inn.overRuns; inn.lastBowler = inn.cur; inn.cur = null; inn.legalInOver = 0;
        ev.overEnd = true; ev.overSummary = 'End of over ' + Math.floor(inn.balls / 6) + ': ' + inn.runs + '/' + inn.wkts;
      }
      // end-of-innings checks
      this.checkEnd(inn, ev, overDone);
      return ev;
    }
    pick(w, vals) { let s = 0; for (const x of w) s += x; let r = this.r() * s; for (let i = 0; i < w.length; i++) { r -= w[i]; if (r <= 0) return vals[i]; } return vals[0]; }
    runWeights(i, q, inn, mod) {
      const t = this.fmt.test;
      let w0 = 0.50 - 0.34 * i + (t ? 0.22 : 0), w1 = 0.30 - 0.02 * i, w2 = 0.075 + 0.015 * i, w3 = 0.008;
      let w4 = 0.040 + 0.135 * i, w6 = 0.006 + 0.125 * i;
      w4 *= Math.exp(1.6 * q) * (t ? 0.75 : 1); w6 *= Math.exp(2.4 * q) * (t ? 0.6 : 1); w0 *= Math.exp(-1.3 * q);
      if (this.fmt.key === 'ODI') { w4 *= 0.62; w6 *= 0.5; w0 *= 1.1; }   // 50-over cricket: fewer boundaries, more rotation than T20
      if (this.fmt.club) { w0 *= 1.1; w4 *= 0.85; w6 *= 0.7; }
      if (this.women) { w4 *= 0.88; w6 *= 0.5; w0 *= 1.05; }
      if (mod) { w0 *= mod('w0'); w1 *= mod('w1'); w2 *= mod('w2'); w4 *= mod('w4'); w6 *= mod('w6'); }
      return [w0, w1, w2, w3, w4, w6];
    }
    pickFielder(inn, bowler) {
      const pool = inn.fielders.filter(p => !bowler || p.id !== bowler.id);
      if (this.r() < 0.22) return inn.keeper;
      return pool[Math.floor(this.r() * pool.length)];
    }
    dismiss(inn, outId, w, bwl, ev) {
      const b = inn.bat[outId]; b.state = 'out'; inn.wkts++; (inn._wkBalls || (inn._wkBalls = [])).push(inn.balls);
      const bn = bwl.p.name, fn = w.by ? w.by.name : '';
      b.outKind = w.kind; b.bowlerId = bwl.p.id; b.fielderId = w.by ? w.by.id : null;
      if (w.kind === 'ct') { b.out = (w.by.id === bwl.p.id ? 'c & b ' + bn : 'c ' + fn + ' b ' + bn); bwl.wkts++; this.stats.catches[w.by.id] = (this.stats.catches[w.by.id] || 0) + 1; }
      else if (w.kind === 'b') { b.out = 'b ' + bn; bwl.wkts++; }
      else if (w.kind === 'lbw') { b.out = 'lbw b ' + bn; bwl.wkts++; }
      else if (w.kind === 'st') { b.out = 'st †' + fn + ' b ' + bn; bwl.wkts++; this.stats.stumpings[w.by.id] = (this.stats.stumpings[w.by.id] || 0) + 1; }
      else if (w.kind === 'ro') { b.out = 'run out (' + fn + ')'; this.stats.runouts[w.by.id] = (this.stats.runouts[w.by.id] || 0) + 1; }
      ev.wicket = true; ev.outId = outId; ev.outName = b.p.name; ev.outText = b.out; ev.outKind = w.kind;
      inn.fow.push({ n: inn.wkts, runs: inn.runs, name: b.p.name, over: overStr(inn.balls) });
      b.outScore = b.runs;
    }
    describe(ev, inn, bp, sp, wicket, ek, br, byes) {
      const base = bp.name + ' to ' + sp.name + ', ';
      if (ev.wicket) return base + 'OUT! ' + ev.outName + ' ' + ev.outText + ' (' + inn.bat[ev.outId].runs + ').';
      if (ev.drop) return base + 'catch DROPPED! ' + (br ? br + ' run.' : 'no run.');
      if (ek === 'w') return base + 'wide, ' + (ev.runs > 1 ? ev.runs + ' runs.' : '1 run.');
      if (ek === 'nb') return base + 'NO BALL' + (br ? ', ' + br + ' off the bat + 1.' : ', 1 run.') + (this.fmt.test ? '' : ' FREE HIT next!');
      if (ek === 'b' || ek === 'lb') return base + byes + (ek === 'b' ? ' bye' : ' leg bye') + (byes > 1 ? 's.' : '.');
      if (br === 6) return base + 'SIX! ' + pickOne(this, ['Smashed over the ropes', 'Cleared the boundary', 'Massive hit', 'Into the stands']) + '.';
      if (br === 4) return base + 'FOUR! ' + pickOne(this, ['Pierces the gap', 'Cracked through the covers', 'Timed to perfection', 'Races away to the fence']) + '.';
      if (br === 0) return base + 'no run.';
      return base + br + (br > 1 ? ' runs.' : ' run.');
    }

    /* DRS: the user's batting side may review an lbw / caught / stumped decision. Upheld = the review is lost; overturned = the wicket is taken back. */
    review(ev) {
      const inn = this.cur; if (!ev || !ev.wicket || !inn || this.reviewsLeft <= 0 || this.finished || inn.done || ev.inningsEnd) return null;
      const p = { lbw: 0.34, ct: 0.22, st: 0.12 }[ev.outKind]; if (p == null) return null;
      const overturned = this.r() < p;
      if (overturned) this.undoWicket(inn, ev); else this.reviewsLeft--;
      return { overturned, left: this.reviewsLeft };
    }
    /* the batting side swaps the batter who has just walked in (no balls faced yet) for another one still to bat; returns an error message or null */
    swapIncoming(ev, newId) {
      const inn = this.cur, oldId = ev && ev.newBatterId; if (!inn || !oldId) return 'No new batter to change.';
      if (newId === oldId) return null;
      const o = inn.bat[oldId], n = inn.bat[newId]; if (!o || !n) return 'Unknown batter.';
      if (o.state !== 'in' || o.balls > 0) return 'The new batter has already faced a ball.';
      if (n.state !== 'dnb') return 'That batter is not available.';
      const io = inn.order.findIndex(p => p.id === oldId), jn = inn.order.findIndex(p => p.id === newId); if (io < 0 || jn < inn.next) return 'That batter is not available.';
      const t = inn.order[io]; inn.order[io] = inn.order[jn]; inn.order[jn] = t;
      o.state = 'dnb'; n.state = 'in';
      if (inn.striker === oldId) inn.striker = newId; else if (inn.non === oldId) inn.non = newId;
      ev.newBatterId = newId; return null;
    }
    undoWicket(inn, ev) {
      const b = inn.bat[ev.outId]; if (!b) return;
      if (b.bowlerId && inn.bowl[b.bowlerId] && ev.outKind !== 'ro') inn.bowl[b.bowlerId].wkts--;
      if (ev.outKind === 'ct' && b.fielderId && this.stats.catches[b.fielderId]) this.stats.catches[b.fielderId]--;
      if (ev.outKind === 'st' && b.fielderId && this.stats.stumpings[b.fielderId]) this.stats.stumpings[b.fielderId]--;
      b.state = 'in'; b.out = null; b.outKind = null; b.bowlerId = null; b.fielderId = null; inn.wkts--; inn.fow.pop();
      if (ev.newBatterId && inn.bat[ev.newBatterId]) { inn.bat[ev.newBatterId].state = 'dnb'; inn.next--; if (inn.striker === ev.newBatterId) inn.striker = ev.outId; else if (inn.non === ev.newBatterId) inn.non = ev.outId; }
      const wi = inn.overBalls.lastIndexOf('W'); if (wi >= 0) inn.overBalls[wi] = '0';
      inn.done = false;
    }
    /* practice match with unlimited wickets: the user's batting innings only ends on overs (or the target) */
    unlimited(inn) { return !!(this.practice && this.practice.unlimited && inn.bi === 0 && !inn.superOver); }
    checkEnd(inn, ev, overDone) {
      const f = this.fmt; let end = false, why = '';
      if ((inn.wkts >= inn.maxWkts && !this.unlimited(inn)) || inn.done) { end = true; why = 'all out'; }
      else if (inn.target && inn.runs >= inn.target) { end = true; why = 'target'; }
      else if (inn.maxBalls && inn.balls >= inn.maxBalls) { end = true; why = 'overs'; }
      if (f.test && !end) {
        if (this.ballsLeftTest() <= 0) { end = true; why = 'time'; }
        else if (overDone && this.aiDeclare(inn)) { end = true; why = 'declared'; inn.declared = true; }
        const dc = this.daySnaps.length;
        if (overDone && !end && dc < this.fmt.days - 1 && this.totalBalls >= this.dayCuts[dc]) {   // the day's overs are up: stumps at the end of this over
          this.daySnaps[dc] = this.snap(); const lost = this.rainByDay[dc], nxt = this.rainByDay[dc + 1];
          ev.stumps = 'Stumps, Day ' + (dc + 1) + ': ' + this.teams[inn.bi].name + ' ' + inn.runs + '/' + inn.wkts + (lost ? '. Rain and bad light cost ' + lost + ' overs today' : '') + (nxt ? '. Rain is forecast for Day ' + (dc + 2) : '') + '.';
        }
      }
      if (end) { inn.done = true; inn.endWhy = why; if (inn.cur) { inn.lastBowler = inn.cur; inn.cur = null; } this.afterInnings(inn, ev, why); }
    }
    /* A declaration only makes sense when the side has enough runs to defend AND enough time left to bowl the opposition out. (teamTotal already includes this innings.) */
    aiDeclare(inn) {
      const idx = inn.index; if (idx > 2 || inn.wkts >= 9) return false;
      const rem = this.ballsLeftTest(), lead = this.teamTotal(inn.bi) - this.teamTotal(1 - inn.bi);
      inn.lead = lead; const x = this.r();
      if (idx === 0) return inn.runs >= 550 && rem >= 1500 && rem < 2400 && x < 0.12 + (inn.runs - 550) / 500;           // massive first-innings total, plenty of time left
      if (idx === 1) return lead >= 300 && rem >= 1000 && rem < 1700 && x < 0.2;                                              // a big first-innings lead
      if (idx === 2) {
        if (rem < 480 || lead < 250) return false;       // under 80 overs left (not enough time to bowl them out) or too few runs to defend
        const rrr = 6 * lead / rem;                      // rate the opposition would need to chase it down
        return rrr >= 4.0 && rrr <= 8 && x < 0.30;
      }
      return false;
    }
    finish(winner, text) { this.finished = true; this.winner = winner; this.result = text; this.say(text); }
    afterInnings(inn, ev, why) {
      const f = this.fmt, nm = i => this.teams[i].name;
      ev.inningsEnd = nm(inn.bi) + ' ' + inn.runs + ((inn.wkts >= 10 || inn.wkts >= inn.maxWkts) && !this.unlimited(inn) ? ' all out' : '/' + inn.wkts) + (inn.declared ? ' declared' : '');
      if (f.test) return this.afterTest(inn, ev, why);
      const bi = inn.bi, oi = 1 - bi;
      if (inn.superOver) {
        if (inn.index % 2 === 0) { const t = this.newInnings(oi, { superOver: true, target: inn.runs + 1, order: this.soOrder(oi), chasing: true }); this.cur.soFor = oi; }
        else { // super over decided
          const first = this.innings[inn.index - 1];
          if (inn.runs > first.runs) this.finish(bi, nm(bi) + ' won the Super Over (' + inn.runs + '/' + inn.wkts + ' v ' + first.runs + '/' + first.wkts + ')');
          else if (inn.runs < first.runs) this.finish(first.bi, nm(first.bi) + ' won the Super Over (' + first.runs + '/' + first.wkts + ' v ' + inn.runs + '/' + inn.wkts + ')');
          else if (this.soRound < 2) this.startSuperOver(true);
          else { const b0 = this.boundaryCount(0), b1 = this.boundaryCount(1); if (b0 !== b1) { const w = b0 > b1 ? 0 : 1; this.finish(w, nm(w) + ' won on boundary count (' + Math.max(b0, b1) + ' v ' + Math.min(b0, b1) + ')'); } else this.finish(null, 'Match tied'); }
        }
        return;
      }
      if (inn.index === 0) { this.newInnings(oi, { target: inn.runs + 1, chasing: true }); this.mainInnings = 1; return; }
      // chase finished
      const first = this.innings[0];
      if (inn.runs >= inn.target) { this.finish(bi, nm(bi) + ' won by ' + (inn.maxWkts - inn.wkts) + ' wicket' + (inn.maxWkts - inn.wkts === 1 ? '' : 's') + ' (' + (inn.maxBalls - inn.balls) + ' balls remaining)'); }
      else if (inn.runs === inn.target - 1) { this.say('Scores level! Super Over to decide it.'); this.startSuperOver(false); }
      else this.finish(oi, nm(oi) + ' won by ' + (inn.target - 1 - inn.runs) + ' runs');
    }
    soOrder(ti) { return this.xi[ti].slice().sort((a, b) => b.bat - a.bat).slice(0, 3); }
    boundaryCount(ti) { return this.innings.filter(i => i.bi === ti && !i.superOver).reduce((s, i) => s + i.boundaries, 0); }
    startSuperOver(again) {
      this.soRound++;
      // team that batted second in the main match bats first in the super over
      const firstBat = this.innings[1].bi;
      const bi = again ? (this.soRound % 2 === 0 ? 1 - firstBat : firstBat) : firstBat;
      this.newInnings(bi, { superOver: true, order: this.soOrder(bi), label: 'Super Over' });
    }
    afterTest(inn, ev, why) {
      const nm = i => this.teams[i].name, idx = inn.index, bi = inn.bi, oi = 1 - bi;
      const T = i => this.teamTotal(i);
      if (why === 'time' || this.ballsLeftTest() <= 0) {
        // time up: check if chase succeeded at the last ball
        if (idx === 3 && inn.runs >= inn.target) return this.finish(bi, nm(bi) + ' won by ' + (inn.maxWkts - inn.wkts) + ' wickets');
        const wl = Math.round(this.rainLost / 6);
        return this.finish(null, 'Match drawn' + (wl >= 5 ? ' (' + wl + ' overs lost to rain and bad light)' : ''));
      }
      if (idx === 0) return void this.newInnings(oi);
      if (idx === 1) {
        const lead = T(0) - T(1);
        const leader = lead >= 0 ? 0 : 1, trailer = 1 - leader, diff = Math.abs(lead);
        const base = this.firstBat; // innings 0 team
        if (diff >= 200 && this.r() < (diff >= 300 ? 0.55 : 0.25)) { this.followOn = true; this.say(nm(leader) + ' enforce the follow-on.'); return void this.newInnings(trailer, { label: 'Follow-on' }); }
        return void this.newInnings(base);
      }
      if (idx === 2) {
        if (T(bi) < T(oi)) return this.finish(oi, nm(oi) + ' won by an innings and ' + (T(oi) - T(bi)) + ' runs');
        return void this.newInnings(oi, { target: T(bi) - T(oi) + 1, chasing: true });
      }
      // idx 3: chase over
      if (inn.runs >= inn.target) return this.finish(bi, nm(bi) + ' won by ' + (inn.maxWkts - inn.wkts) + ' wicket' + (inn.maxWkts - inn.wkts === 1 ? '' : 's'));
      if (inn.runs === inn.target - 1) return this.finish(null, 'Match tied');
      return this.finish(oi, nm(oi) + ' won by ' + (inn.target - 1 - inn.runs) + ' runs');
    }
    /* ---- individual-player mode ----
       Returns what the user's player must do now ({type:'bat'} or {type:'bowl'}), or null if the ball can be simulated. */
    focusNeed() {
      const fo = this.focus; if (!fo || this.finished) return null;
      const inn = this.cur; if (inn.superOver) return null;
      if (inn.legalInOver === 0 && !inn.cur) this.beginOver(inn, null, null);
      if (fo.bat && inn.bi === 0 && (fo.all || inn.bat[inn.striker].p.id === fo.id)) { const bp = inn.bowl[inn.cur].p; return { type: 'bat', freeHit: !!inn.freeHit, bowlerName: bp.name, bowlerType: this.tp(bp), batter: inn.bat[inn.striker].p, non: inn.bat[inn.non].p, bowler: bp, field: inn.field || 'balanced' }; }
      if (fo.bowl && inn.bi === 1 && (fo.all || inn.cur === fo.id)) { const bp = inn.bowl[inn.cur].p; return { type: 'bowl', freeHit: !!inn.freeHit, bowler: bp, batter: inn.bat[inn.striker].p, non: inn.bat[inn.non].p, options: this.deliveryOptions(this.tp(bp)), bouncers: inn.bouncers || 0, field: inn.field || 'balanced' }; }
      return null;
    }
    /* ---- manual control helpers ---- */
    userFielding(inn) { return !!this.control && inn.bi === 1; }
    userBatting(inn) { return !!this.control && inn.bi === 0; }
    inPP(inn) { const f = this.fmt; return !f.test && !inn.superOver && f.pp > 0 && Math.floor(inn.balls / 6) < f.pp; }
    /* fielding restrictions: 2 outside the circle in the powerplay; ODI overs 11-40 max 4; otherwise max 5; Tests unrestricted */
    maxOutside(inn) {
      const f = this.fmt; if (f.test) return 9;
      if (this.inPP(inn)) return 2;
      const over = Math.floor(inn.balls / 6);
      return f.overs >= 40 && over < f.overs - 10 ? 4 : 5;
    }
    allowedFields(inn) { const mx = this.maxOutside(inn), tst = !!this.fmt.test; return Object.keys(FIELDS).filter(k => FIELDS[k].out <= mx && (tst || !FIELDS[k].test) && (!tst || !FIELDS[k].lim)); }
    fieldWhy(inn, k) { const mx = this.maxOutside(inn); return FIELDS[k].out > mx ? FIELDS[k].out + ' outside the circle, max ' + mx + (this.inPP(inn) ? ' in the powerplay' : ' in this phase') : ''; }
    /* start of an innings where the user's side fields: ask once for the opening bowlers (auto mode); manual bowling already picks each over */
    needsOpeners(inn) {
      if (!inn || inn.fielders !== this.xi[0] || inn.superOver || inn.balls !== 0 || inn.cur || inn.legalInOver !== 0 || inn._openAsked) return false;
      inn._openAsked = true; return true;
    }
    /* at the start of an over: did the fielding restriction just ease for the user's side? returns {from, to} once, else null */
    restrictionLifted(inn) {
      if (!inn || inn.fielders !== this.xi[0] || inn.superOver || this.fmt.test || inn.cur || inn.legalInOver !== 0) return null;
      const mx = this.maxOutside(inn), prev = inn._pm; inn._pm = mx;
      return prev != null && mx > prev ? { from: prev, to: mx } : null;
    }
    /* change the field between balls (user fielding); returns an error message or null */
    setField(k) {
      const inn = this.cur; if (!inn || !FIELDS[k]) return 'Unknown field.';
      if (this.allowedFields(inn).indexOf(k) < 0) return 'Not allowed now: ' + this.fieldWhy(inn, k) + '.';
      inn.field = k; inn.fieldAuto = false; if (inn.fielders === this.xi[0]) this.userField = k; return null;
    }
    /* The field changes with the play (auto mode and the AI side): bowler type, new ball / old ball, set batter or new batter, phase of the innings, the chase. A user who picks the field themselves keeps it. */
    aiField(inn) {
      if (this.control && this.control.field && this.userField && inn.fielders === this.xi[0] && this.allowedFields(inn).indexOf(this.userField) >= 0) return this.userField;
      const al = this.allowedFields(inn), ok = k => al.indexOf(k) >= 0, pick = (...c) => c.find(ok) || 'balanced';
      const f = this.fmt, bw = inn.cur != null && inn.bowl[inn.cur] ? inn.bowl[inn.cur].p : null, spin = bw && this.tp(bw) === 's', over = Math.floor(inn.balls / 6), alt = over % 2;
      const st = inn.bat[inn.striker], setB = st && st.balls >= (f.test ? 40 : 18) && st.runs >= (f.test ? 30 : 15), newB = !st || st.balls < (f.test ? 12 : 6), tail = inn.next >= 8, wk = inn.wkts || 0;
      if (f.test) {
        const ballOld = (this.totalBalls / 6) % 80, newBall = inn.balls < 90 || (ballOld < 12 && this.totalBalls > 480), lead = inn.target ? inn.target - inn.runs : null;
        if (tail && !spin) return pick('tleg', 'tatt', 'tnew');
        if (tail) return pick('tatt', 'tspin');
        if (inn.target && lead != null && lead <= 120 && wk < 10 && this.day && this.day() >= 4) return pick('tatt', 'tnew');      // chasing late: need wickets
        if (spin) return setB ? pick(over % 6 === 0 ? 'tdef' : 'tspin', 'tspin') : pick(newB ? 'tatt' : 'tspin', 'tspin');
        if (newBall) return pick(newB ? 'tnew' : alt ? 'tnew' : 'tset', 'tnew');
        if (setB) return pick(over % 6 === 0 ? 'tdef' : 'tset', 'tset');   // mostly inside 15 yards; the deep defensive field only now and then
        return pick(alt ? 'tleg' : 'tset', 'tset');
      }
      const left = f.overs - over, pp = this.inPP(inn), rrr = inn.target && !inn.superOver ? (inn.target - inn.runs) / Math.max(1, (f.overs * 6 - inn.balls) / 6) : 0;
      if (pp) return spin ? pick(newB ? 'shsp' : 'ring', 'ring', 'attacking') : pick(newB ? 'catch1' : alt ? 'shpc' : 'ring', newB ? 'slips' : 'attacking', 'attacking', 'balanced');
      if (left <= 4) return rrr > 11 && wk < 8 ? pick('attacking', 'death5') : pick(alt ? 'death5' : over % 3 === 0 ? 'prot6' : 'boundary', 'std5', 'pace4');
      if (spin) return setB ? pick(alt ? 'sweep' : 'spin4', 'spin4', 'spin3') : pick(newB ? 'shsp' : alt ? 'spin3' : 'ring', 'spin3', 'balanced');
      if (tail) return pick('attacking', 'pace4', 'norm3');
      if (setB) return pick(alt ? 'pace4' : over % 3 === 0 ? 'nosgl' : 'defensive', 'defensive', 'norm3', 'balanced');
      if (rrr > 9.5 && wk < 7) return pick('attacking', 'slips', 'norm3');
      return newB ? pick(alt ? 'catch1' : 'slips', 'slips', 'attacking', 'norm3') : pick(alt ? (over % 4 === 1 ? 'mixoff' : 'offside') : (over % 4 === 2 ? 'mixleg' : 'norm3'), 'legside', 'balanced');
    }
    deliveryOptions(type) { return Object.keys(DELIVERIES).filter(k => DELIVERIES[k].types.indexOf(type) >= 0); }
    /* all = the user's own list: every fielder can be chosen, even a batter or the keeper (the computer only uses real bowlers and part-timers) */
    bowlerOptions(inn, all) {
      const f = this.fmt, pool = all ? inn.fielders.slice() : inn.fielders.filter(p => this.canBowl(inn, p));
      const bowled = p => (inn.bowl[p.id] ? inn.bowl[p.id].balls : 0);
      const over = Math.floor(inn.balls / 6), rem = f.test || inn.superOver ? 0 : f.overs - over - 1;   // overs still to bowl after this one
      const left = p => f.maxBowler - bowled(p) / 6;
      return pool.map(p => {
        let why = '';
        if (p.id === inn.lastBowler) why = 'bowled the previous over';
        else if (!f.test && bowled(p) >= f.maxBowler * 6) why = 'has bowled the maximum ' + f.maxBowler + ' overs';
        else if (rem > 0) {
          // can the remaining overs still be filled with no bowler on twice in a row and nobody over the limit?
          const hi = Math.ceil(rem / 2), lo = Math.floor(rem / 2);
          const cap = pool.reduce((t, q) => t + Math.min(left(q) - (q === p ? 1 : 0), q === p ? lo : hi), 0);
          if (cap < rem) why = 'choosing them now would leave too few legal overs to finish the innings';
        }
        const b = inn.bowl[p.id];
        return { p, ov: overStr(bowled(p)), wkts: b ? b.wkts : 0, runs: b ? b.runs : 0, ok: !why, why };
      });
    }
    pendingInput() {
      if (this.finished || !this.control) return null;
      const inn = this.cur; if (inn.superOver) return null;
      if (this.userFielding(inn)) {
        if (inn.legalInOver === 0 && !inn.cur && (this.control.bowl || this.control.field)) return { type: 'over', over: Math.floor(inn.balls / 6) + 1, bowl: !!this.control.bowl, field: !!this.control.field, options: this.bowlerOptions(inn, true), fields: this.allowedFields(inn), pp: this.inPP(inn), maxOut: this.maxOutside(inn), curField: inn.field || 'balanced', planned: this.deathPick(inn), keeper: (() => { const rk = inn.keeper0 || inn.keeper; return rk ? { id: rk.id, name: rk.name, exp: inn.fielders.filter(q => q.id !== rk.id && isKeeper(q)).map(q => q.id) } : null; })() };
        if (this.control.bowl && inn.cur) return { type: 'delivery', options: this.deliveryOptions(this.tp(inn.bowl[inn.cur].p)), bouncers: inn.bouncers || 0 };
        return null;
      }
      if (this.userBatting(inn) && this.control.bat) return { type: 'shot' };
      return null;
    }
    /* the fielding side's chosen bowlers for the last 4 overs (limited-overs only): returns the planned bowler id for the over about to be bowled, or null */
    /* once, when the 15th of 20 overs is finished (5 to go): ask the user's bowling side which bowlers should bowl the last 4 overs */
    needsDeathPlan(inn) {
      const f = this.fmt; if (!inn || inn.fielders !== this.xi[0] || inn.superOver || f.test || !f.overs || f.overs < 6 || inn.index !== 1 || inn.cur || inn.legalInOver !== 0 || inn._dAsked) return false;   // second innings only
      if (Math.floor(inn.balls / 6) !== f.overs - deathN(f) - 1 || inn.balls === 0) return false; inn._dAsked = true; return true;
    }
    deathSlot(inn) { const f = this.fmt; if (f.test || inn.superOver || !f.overs || f.overs < 6) return -1; const N = deathN(f), i = Math.floor(inn.balls / 6) - (f.overs - N); return i >= 0 && i < N ? i : -1; }
    deathPick(inn) { const i = this.deathSlot(inn); if (i < 0 || !this.death) return null; const pl = this.death[inn.fielders === this.xi[0] ? 0 : 1]; return pl && pl[i] ? pl[i] : null; }
    openingFor(inn) { return this.opening ? this.opening[inn.fielders === this.xi[0] ? 0 : 1] : null; }
    beginOver(inn, bowlerId, field, keeperId) {
      const bw = bowlerId ? inn.fielders.find(p => p.id === bowlerId) : this.chooseBowler(inn);
      if (bowlerId && !this.canBowl(inn, bw)) { this.bowlAs = this.bowlAs || {}; if (!this.bowlAs[bw.id]) this.bowlAs[bw.id] = { bowl: 38, type: bw.type || 'm' }; }
      inn.cur = bw.id; inn.bouncers = 0;
      /* the keeper bowls: another fielder takes the gloves for that over, then the real keeper goes back behind the stumps */
      { const rk = inn.keeper0 || (inn.keeper0 = inn.keeper); if (rk && rk.id === bw.id) { const sub = (keeperId && inn.fielders.find(q => q.id === keeperId && q.id !== bw.id)) || inn.fielders.filter(q => q.id !== bw.id).sort((a, b) => (isKeeper(b) ? 1 : 0) - (isKeeper(a) ? 1 : 0) || a.bowl - b.bowl)[0]; inn.keeper = sub; this.say(sub.name + ' takes the gloves while ' + bw.name + ' bowls this over.'); } else inn.keeper = rk; }
      if (!inn.bowl[bw.id]) inn.bowl[bw.id] = { p: bw, balls: 0, runs: 0, wkts: 0, maidens: 0, w: 0, nb: 0 };
      inn._prev2 = inn._prev1; inn._prev1 = inn.overRuns || 0; inn.overRuns = 0; inn.overBalls = [];
      /* stop clock (limited-overs): the fielding side must start the next over within 60 seconds; two warnings, then 5 penalty runs for every further breach */
      if (!this.fmt.test && !inn.superOver && this.fmt.overs >= 6 && inn.balls > 0 && this.r() < 0.03) {
        inn._clock = (inn._clock || 0) + 1; const fld = this.teams[1 - inn.bi].name, bat = this.teams[inn.bi].name;
        if (inn._clock <= 2) inn._note = 'Stop clock: ' + fld + ' warned for taking too long to start the over (' + inn._clock + ' of 2 warnings)';
        else { inn.runs += 5; inn.extras.pen = (inn.extras.pen || 0) + 5; inn._note = 'Stop clock: 5 penalty runs to ' + bat + ' (' + fld + ' were slow again)'; }
      }
      const usr = !!(field && this.allowedFields(inn).indexOf(field) >= 0);
      inn.field = usr ? field : this.aiField(inn);
      inn.fieldAuto = !usr && !(this.control && this.control.field && this.userField && inn.fielders === this.xi[0] && inn.field === this.userField);
    }
    /* user's choice for the coming over: {bowlerId, field}; returns an error message or null */
    setOver(o) {
      const inn = this.cur;
      if (o.bowlerId) { const opt = this.bowlerOptions(inn, true).find(x => x.p.id === o.bowlerId); if (!opt) return 'Not a valid bowler.'; if (!opt.ok) return opt.p.name + ' ' + opt.why + '.';
        if (!this.canBowl(inn, opt.p)) { this.bowlAs = this.bowlAs || {}; if (!this.bowlAs[opt.p.id]) this.bowlAs[opt.p.id] = { bowl: 38, type: opt.p.type || 'm' }; } }
      if (o.bowlerId) { const rk = inn.keeper0 || inn.keeper; if (rk && rk.id === o.bowlerId && !o.keeperId && !inn.fielders.some(q => q.id !== rk.id && isKeeper(q))) return 'Pick who keeps wicket while ' + rk.name + ' bowls.'; }
      if (o.field && this.allowedFields(inn).indexOf(o.field) < 0) return 'That field is not allowed now: ' + this.fieldWhy(inn, o.field) + '.';
      this.beginOver(inn, o.bowlerId || null, o.field || null, o.keeperId || null); return null;
    }
    playAll() { let g = 0; while (!this.finished && g++ < 200000) this.step({ auto: true }); return this; }
    // one over (or until innings/match change)
    playOver() { const n = this.cur.index; let evs = []; while (!this.finished) { const e = this.step(); evs.push(e); if (e.overEnd || e.inningsEnd) break; } return evs; }
  }
  function pickOne(m, a) { return a[Math.floor(m.r() * a.length)]; }

  const api = { customKey, FIELDS, DELIVERIES, SHOTS, FORMATS, PITCHES, Match, validateXI, autoPickXI, orderXI, posName, overStr, isBowler, deathN, overall, mulberry, restoreMatch: snap => Match.restore(snap) };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.CricketEngine = api;
})(typeof window !== 'undefined' ? window : globalThis);
