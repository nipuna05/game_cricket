/* Persistent records (localStorage).
   Root container = main career records (friendly matches). Every tournament owns its own container {players, teams, matches}
   saved in its own localStorage entry, so competition records are kept separately from the career records. */
(function (root) {
  const KEY = 'cricket_game_v1';
  let S = null;
  const cont = () => ({ players: {}, teams: {}, matches: [] });
  const blank = () => Object.assign(cont(), { xi: {}, custom: { nations: {}, players: [] }, tournaments: [] });
  const TK = 'cricket_game_v1_t_';
  function load() {
    try { S = JSON.parse(localStorage.getItem(KEY)) || blank(); } catch (e) { S = blank(); }
    S = Object.assign(blank(), S); delete S.league;
    // each tournament lives in its own storage entry, separate from the main career records
    S.tournaments = (S.tIndex || []).map(id => { try { return JSON.parse(localStorage.getItem(TK + id)); } catch (e) { return null; } }).filter(Boolean);
    return S;
  }
  function save() {
    try {
      const ts = S.tournaments, main = Object.assign({}, S, { tournaments: undefined, tIndex: ts.map(t => t.id) });
      ts.forEach(t => localStorage.setItem(TK + t.id, JSON.stringify(t)));
      for (let i = localStorage.length - 1; i >= 0; i--) { const k = localStorage.key(i); if (k && k.indexOf(TK) === 0 && !ts.some(t => TK + t.id === k)) localStorage.removeItem(k); }
      localStorage.setItem(KEY, JSON.stringify(main));
    } catch (e) { console.warn('save failed', e); }
  }
  const get = () => S || load();
  function reset() { (S || load()).tournaments = []; S = blank(); save(); }
  function exportJSON() { return JSON.stringify(get()); }
  function importJSON(t) { const d = JSON.parse(t); S = Object.assign(blank(), d); S.tournaments = d.tournaments || []; save(); }
  const tournament = id => get().tournaments.find(t => t.id === id);
  const containerOf = id => !id || id === 'ALL' ? get() : tournament(id);

  const emptyBat = () => ({ m: 0, inn: 0, no: 0, runs: 0, balls: 0, hs: 0, hsNo: false, f4: 0, s6: 0, fif: 0, hun: 0, duck: 0 });
  const emptyBowl = () => ({ inn: 0, balls: 0, runs: 0, w: 0, bbW: 0, bbR: 0, five: 0, maid: 0 });
  function rec(C, pid, name, nation, fmt) {
    if (!C.players[pid]) C.players[pid] = { name, nation, f: {} };
    const p = C.players[pid];
    if (!p.f[fmt]) p.f[fmt] = { bat: emptyBat(), bowl: emptyBowl(), c: 0, st: 0, ro: 0 };
    return p.f[fmt];
  }
  function trec(C, tid, name, fmt) {
    if (!C.teams[tid]) C.teams[tid] = { name, f: {} };
    const t = C.teams[tid];
    if (!t.f[fmt]) t.f[fmt] = { p: 0, w: 0, l: 0, t: 0, d: 0, hi: 0, lo: null };
    return t.f[fmt];
  }
  const findPlayer = (m, id) => m.xi[0].concat(m.xi[1]).find(p => p.id === id);

  function addToContainer(C, m, tag, card) {
    const fmt = m.format, played = new Set();
    m.innings.forEach(inn => {
      Object.values(inn.bat).forEach(b => {
        const r = rec(C, b.p.id, b.p.name, b.p.nation, fmt);
        if (!played.has(b.p.id) && !inn.superOver) { played.add(b.p.id); r.bat.m++; }
        if (inn.superOver || b.state === 'dnb') return;
        const x = r.bat; x.inn++; x.runs += b.runs; x.balls += b.balls; x.f4 += b.f4; x.s6 += b.s6;
        if (b.state !== 'out') x.no++;
        if (b.runs > x.hs || (b.runs === x.hs && b.state !== 'out' && !x.hsNo)) { x.hs = b.runs; x.hsNo = b.state !== 'out'; }
        if (b.runs >= 100) x.hun++; else if (b.runs >= 50) x.fif++;
        if (b.runs === 0 && b.state === 'out') x.duck++;
      });
      Object.values(inn.bowl).forEach(b => {
        if (inn.superOver) return;
        const x = rec(C, b.p.id, b.p.name, b.p.nation, fmt).bowl;
        x.inn++; x.balls += b.balls; x.runs += b.runs; x.w += b.wkts; x.maid += b.maidens;
        if (b.wkts >= 5) x.five++;
        if (b.wkts > x.bbW || (b.wkts === x.bbW && b.wkts > 0 && b.runs < x.bbR)) { x.bbW = b.wkts; x.bbR = b.runs; }
      });
    });
    [0, 1].forEach(i => m.xi[i].forEach(p => { const r = rec(C, p.id, p.name, p.nation, fmt); if (!played.has(p.id)) { played.add(p.id); r.bat.m++; } }));
    const addF = (map, key) => Object.keys(map).forEach(id => { const p = findPlayer(m, id); if (p) rec(C, id, p.name, p.nation, fmt)[key] += map[id]; });
    addF(m.stats.catches, 'c'); addF(m.stats.stumpings, 'st'); addF(m.stats.runouts, 'ro');
    [0, 1].forEach(i => {
      const t = m.teams[i], r = trec(C, t.id, t.name, fmt); r.p++;
      if (m.winner == null) { if (m.result.indexOf('drawn') >= 0) r.d++; else r.t++; } else if (m.winner === i) r.w++; else r.l++;
      m.innings.filter(x => x.bi === i && !x.superOver).forEach(x => {
        if (x.runs > r.hi) r.hi = x.runs;
        if (x.wkts >= 10 && (r.lo === null || x.runs < r.lo)) r.lo = x.runs;
      });
    });
    C.matches.unshift({ id: Date.now() + Math.random(), date: new Date().toISOString(), format: fmt, teams: m.teams.map(t => t.name), result: m.result, tag: tag || '', card });
    if (C.matches.length > (C === S ? 150 : 80)) C.matches.length = C === S ? 150 : 80;
  }

  /* Tournament matches go to that tournament's own records (separate storage). They only count in the main career records if the tournament opted in. */
  function recordMatch(m, tag, tournamentId) {
    const card = cardOf(m);
    const T = tournamentId && tournament(tournamentId);
    if (T) addToContainer(T, m, tag, card);                 // tournament's own records
    if (!T || T.career) addToContainer(get(), m, tag, card); // main career records: friendlies, or tournaments that opt in
    save();
  }
  function cardOf(m) {
    return m.innings.map(inn => ({
      team: m.teams[inn.bi].name, runs: inn.runs, wkts: inn.wkts, balls: inn.balls, extras: inn.extras, declared: inn.declared, so: inn.superOver, label: inn.label,
      bat: inn.order.map(p => inn.bat[p.id]).filter(b => b.state !== 'dnb').map(b => ({ n: b.p.name, r: b.runs, b: b.balls, f: b.f4, s: b.s6, o: b.out || 'not out' })),
      dnb: inn.order.map(p => inn.bat[p.id]).filter(b => b.state === 'dnb').map(b => b.p.name),
      bowl: Object.values(inn.bowl).map(b => ({ n: b.p.name, b: b.balls, m: b.maidens, r: b.runs, w: b.wkts })),
      fow: inn.fow
    }));
  }

  const avg = (r, o) => o > 0 ? (r / o) : null;
  /* aggregate one player's record over the given formats */
  function makeAgg(pid, p, fs) {
    const a = { id: pid, name: p.name, nation: p.nation, m: 0, inn: 0, no: 0, runs: 0, balls: 0, hs: 0, hsNo: false, f4: 0, s6: 0, fif: 0, hun: 0, duck: 0, bi: 0, bb: 0, br: 0, w: 0, bbW: 0, bbR: 0, five: 0, c: 0, st: 0, ro: 0 };
    fs.forEach(f => {
      const r = p.f[f]; if (!r) return;
      a.m += r.bat.m; a.inn += r.bat.inn; a.no += r.bat.no; a.runs += r.bat.runs; a.balls += r.bat.balls; a.f4 += r.bat.f4; a.s6 += r.bat.s6;
      a.fif += r.bat.fif; a.hun += r.bat.hun; a.duck += r.bat.duck;
      if (r.bat.hs > a.hs) { a.hs = r.bat.hs; a.hsNo = r.bat.hsNo; }
      a.bi += r.bowl.inn; a.bb += r.bowl.balls; a.br += r.bowl.runs; a.w += r.bowl.w; a.five += r.bowl.five;
      if (r.bowl.bbW > a.bbW || (r.bowl.bbW === a.bbW && r.bowl.bbW > 0 && r.bowl.bbR < a.bbR)) { a.bbW = r.bowl.bbW; a.bbR = r.bowl.bbR; }
      a.c += r.c; a.st += r.st; a.ro += r.ro;
    });
    a.avg = avg(a.runs, a.inn - a.no); a.sr = a.balls ? a.runs / a.balls * 100 : null;
    a.bavg = a.w ? a.br / a.w : null; a.econ = a.bb ? a.br / (a.bb / 6) : null; a.bsr = a.w ? a.bb / a.w : null;
    return a;
  }
  /* career aggregates for a container ("ALL" = main career records) and format filter */
  function aggregate(fmtFilter, scopeId) {
    const C = containerOf(scopeId) || get();
    return Object.keys(C.players).map(pid => {
      const p = C.players[pid];
      return makeAgg(pid, p, fmtFilter && fmtFilter !== 'ALL' ? [fmtFilter] : Object.keys(p.f));
    });
  }
  /* one player's record in a category (format within main career records or within a tournament); null if none */
  function statsFor(pid, fmt, scopeId) {
    const C = containerOf(scopeId); const p = C && C.players[pid];
    return p && p.f[fmt] ? makeAgg(pid, p, [fmt]) : null;
  }
  /* every category the player has records in: [{label, scope, fmt, a}] */
  function categories(pid) {
    const out = [], add = (label, C, scope) => {
      const p = C.players[pid]; if (!p) return;
      const fs = Object.keys(p.f); if (fs.length > 1) out.push({ label: label + ' · All formats', scope, fmt: 'ALL', a: makeAgg(pid, p, fs) });
      fs.forEach(f => out.push({ label: label + ' · ' + f, scope, fmt: f, a: makeAgg(pid, p, [f]) }));
    };
    add('Career', get(), 'ALL');
    get().tournaments.forEach(t => add(t.name, t, t.id));
    return out;
  }
  const api = { load, save, get, reset, recordMatch, aggregate, statsFor, categories, cardOf, exportJSON, importJSON, tournament, containerOf, cont };
  root.CricketStore = api;
})(typeof window !== 'undefined' ? window : globalThis);
