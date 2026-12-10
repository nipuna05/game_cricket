/* Persistent records (localStorage).
   Root container = main career records (friendly matches). Every tournament owns its own container {players, teams, matches}
   saved in its own localStorage entry, so competition records are kept separately from the career records. */
(function (root) {
  /* profiles: each user has their own saved data in this browser; a guest keeps nothing (memory only) */
  const PK = 'cricket_profiles', AK = 'cricket_active', LEGACY = 'cricket_game_v1';
  let KEY = LEGACY, TK = LEGACY + '_t_', guest = false, firstRun = false, S = null, profId = 'main';
  const lsGet = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  const profiles = () => { try { return JSON.parse(lsGet(PK)) || []; } catch (e) { return []; } };
  const saveProfiles = l => { try { localStorage.setItem(PK, JSON.stringify(l)); } catch (e) { } };
  function useProfile(id) { guest = id === 'guest'; profId = id; if (guest) { KEY = 'cricket_guest_tmp'; } else { KEY = id === 'main' ? LEGACY : 'cricket_u_' + id; } TK = KEY + '_t_'; S = null; }
  function initProfile() {
    let list = profiles(), act = lsGet(AK), sg = null; try { sg = sessionStorage.getItem('cricket_guest'); } catch (e) { }
    if (sg) return useProfile('guest');
    if (!list.length && lsGet(LEGACY)) { list = [{ id: 'main', name: 'Me' }]; saveProfiles(list); act = 'main'; }   // data saved before profiles existed becomes the first user
    if (act && list.some(p => p.id === act)) return useProfile(act);
    if (list.length) return useProfile(list[0].id);
    firstRun = true; useProfile('guest');
  }
  initProfile();
  const cont = () => ({ players: {}, teams: {}, matches: [] });
  const blank = () => Object.assign(cont(), { xi: {}, custom: { nations: {}, players: [] }, tournaments: [], paused: [] });
  function load() {
    try { S = JSON.parse(localStorage.getItem(KEY)) || blank(); } catch (e) { S = blank(); }
    S = Object.assign(blank(), S); delete S.league;
    // each tournament lives in its own storage entry, separate from the main career records
    S.tournaments = (S.tIndex || []).map(id => { try { return JSON.parse(localStorage.getItem(TK + id)); } catch (e) { return null; } }).filter(Boolean);
    return S;
  }
  function save() {
    if (guest) return true;   // a guest's data lives in memory only
    try {
      const ts = S.tournaments, main = Object.assign({}, S, { tournaments: undefined, tIndex: ts.map(t => t.id) });
      ts.forEach(t => localStorage.setItem(TK + t.id, JSON.stringify(t)));
      for (let i = localStorage.length - 1; i >= 0; i--) { const k = localStorage.key(i); if (k && k.indexOf(TK) === 0 && !ts.some(t => TK + t.id === k)) localStorage.removeItem(k); }
      localStorage.setItem(KEY, JSON.stringify(main));
      localStorage.setItem(KEY + '_saved', String(Date.now())); api.saveError = null; return true;
    } catch (e) { console.warn('save failed', e); api.saveError = e; if (api.onSaveError) try { api.onSaveError(e); } catch (x) { } return false; }
  }
  /* roughly how much of the browser's storage the game uses (characters x 2 bytes) */
  function storageInfo() { let n = 0; try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k && k.indexOf(KEY) === 0) n += (k.length + (localStorage.getItem(k) || '').length) * 2; } } catch (e) { } return { bytes: n, saved: +(localStorage.getItem(KEY + '_saved') || 0), backup: +(localStorage.getItem(KEY + '_backup') || 0) }; }
  function markBackup() { try { localStorage.setItem(KEY + '_backup', String(Date.now())); } catch (e) { } }
  const get = () => S || load();
  const profileInfo = () => ({ list: profiles(), active: profId, guest, firstRun, name: guest ? 'Guest' : (profiles().find(p => p.id === profId) || { name: 'Me' }).name });
  function switchTo(id) { if (id === 'guest') { try { sessionStorage.setItem('cricket_guest', '1'); } catch (e) { } } else { try { sessionStorage.removeItem('cricket_guest'); localStorage.setItem(AK, id); } catch (e) { } } }
  function createUser(name) { const list = profiles(), id = 'u' + Date.now().toString(36); list.push({ id, name: String(name || 'Player').trim().slice(0, 24) || 'Player' }); saveProfiles(list); switchTo(id); return id; }
  function deleteUser(id) {
    const list = profiles().filter(p => p.id !== id); saveProfiles(list); const k = id === 'main' ? LEGACY : 'cricket_u_' + id, t = k + '_t_';
    try { for (let i = localStorage.length - 1; i >= 0; i--) { const x = localStorage.key(i); if (x && (x === k || x.indexOf(k + '_') === 0)) localStorage.removeItem(x); } } catch (e) { }
    try { if (lsGet(AK) === id) localStorage.removeItem(AK); } catch (e) { }
  }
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

  function addToContainer(C, m, tag, card, aw) {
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
    C.matches.unshift({ id: Date.now() + Math.random(), date: new Date().toISOString(), format: fmt, teams: m.teams.map(t => t.name), result: m.result, tag: tag || '', card, aw: aw || null });
    if (C.matches.length > (C === S ? 150 : 80)) C.matches.length = C === S ? 150 : 80;
  }

  /* Tournament matches go to that tournament's own records (separate storage). They only count in the main career records if the tournament opted in. */
  function recordMatch(m, tag, tournamentId) {
    const card = cardOf(m), aw = matchAwards(m);
    const T = tournamentId && tournament(tournamentId);
    if (T) addToContainer(T, m, tag, card, aw);                 // tournament's own records
    if (!T || T.career) addToContainer(get(), m, tag, card, aw); // main career records: friendlies, or tournaments that opt in
    giveAwards(T || get(), aw, m.format, tag);                  // awards are kept once, in the container the match belongs to
    save();
  }

  /* ---------- awards ---------- */
  const AWARDS = { potm: 'Player of the Match', mbat: 'Best Batter of the Match', mbowl: 'Best Bowler of the Match', mfld: 'Best Fielder of the Match', m6: 'Most Sixes in a Match', m4: 'Most Fours in a Match',
    pos: 'Player of the Series', sbat: 'Best Batter of the Series', sbowl: 'Best Bowler of the Series', sfld: 'Best Fielder of the Series', s6: 'Most Sixes in the Series', s4: 'Most Fours in the Series' };
  function matchAwards(m) {
    const f = m.fmt || {}, par = f.par || 3.2, P = {};
    const teamIdx = id => m.xi[0].some(p => p.id === id) ? 0 : 1;
    const get = (p, ti) => P[p.id] || (P[p.id] = { id: p.id, name: p.name, nation: p.nation, team: m.teams[ti].name, ti, runs: 0, balls: 0, f4: 0, s6: 0, w: 0, br: 0, bb: 0, fld: 0 });
    m.innings.forEach(inn => {
      if (inn.superOver) return;
      Object.values(inn.bat).forEach(b => { if (b.state === 'dnb') return; const x = get(b.p, inn.bi); x.runs += b.runs; x.balls += b.balls; x.f4 += b.f4; x.s6 += b.s6; });
      Object.values(inn.bowl).forEach(b => { const x = get(b.p, 1 - inn.bi); x.w += b.wkts; x.br += b.runs; x.bb += b.balls; });
    });
    const st = m.stats || {};
    ['catches', 'stumpings', 'runouts'].forEach(k => Object.keys(st[k] || {}).forEach(id => { const p = findPlayer(m, id); if (p) get(p, teamIdx(id)).fld += st[k][id]; }));
    const L = Object.values(P); if (!L.length) return null;
    L.forEach(x => {
      const ov = x.bb / 6;
      x.pts = x.runs + x.s6 * 1.5 + x.f4 * 0.5 + (x.balls >= 12 ? Math.max(-6, Math.min(10, (x.runs / x.balls * 100 - 100) * 0.06 * Math.min(1, x.balls / 30))) : 0)
        + x.w * 22 + (ov >= 1.5 ? Math.max(-10, Math.min(14, (par * ov - x.br) * 0.5)) : 0) + x.fld * 9 + (m.winner === x.ti ? 12 : 0);
    });
    const top = (arr, score) => arr.slice().sort((a, b) => score(b) - score(a))[0];
    const mk = (k, x, d) => x ? { k, id: x.id, name: x.name, nation: x.nation, team: x.team, d } : null;
    const bt = top(L.filter(x => x.balls > 0), x => x.runs * 1000 - x.balls);
    const bwl = top(L.filter(x => x.bb > 0), x => x.w * 1000 - x.br);
    const fl = top(L.filter(x => x.fld > 0), x => x.fld * 1000 + x.pts);
    // most sixes / fours: needs at least 2, and players who tie share the award
    const most = (key, min) => { const mx = Math.max.apply(null, L.map(x => x[key])); return mx >= min ? L.filter(x => x[key] === mx) : []; };
    const s6 = most('s6', 2), s4 = most('f4', 2);
    const pm = top(L, x => x.pts);
    const desc = x => [x.balls ? x.runs + ' (' + x.balls + ')' : '', x.bb ? x.w + '/' + x.br : '', x.fld ? x.fld + ' dismissal' + (x.fld > 1 ? 's' : '') : ''].filter(Boolean).join(' · ');
    return [mk('potm', pm, desc(pm)), bt && mk('mbat', bt, bt.runs + ' (' + bt.balls + ')' + (bt.s6 ? ', ' + bt.s6 + ' sixes' : '')), bwl && mk('mbowl', bwl, bwl.w + '/' + bwl.br + ' in ' + overStrS(bwl.bb) + ' ov'),
      fl && mk('mfld', fl, fl.fld + ' dismissal' + (fl.fld > 1 ? 's' : ''))].concat(s6.map(x => mk('m6', x, x.s6 + ' sixes' + (s6.length > 1 ? ' (shared)' : ''))), s4.map(x => mk('m4', x, x.f4 + ' fours' + (s4.length > 1 ? ' (shared)' : '')))).filter(Boolean);
  }
  const overStrS = b => Math.floor(b / 6) + (b % 6 ? '.' + (b % 6) : '');
  /* store each award on the player's own record (C.players[id].aw) */
  function giveAwards(C, list, fmt, tag) {
    if (!list) return;
    const date = new Date().toISOString();
    list.forEach(a => {
      const p = C.players[a.id] || (C.players[a.id] = { name: a.name, nation: a.nation, f: {} });
      (p.aw = p.aw || []).push({ k: a.k, tag: tag || '', fmt, d: a.d, date });
      if (p.aw.length > 400) p.aw.shift();
    });
  }
  /* end-of-tournament awards from the tournament's own records; granted once */
  function seriesAwards(T) {
    const rows = Object.keys(T.players).map(pid => { const a = makeAgg(pid, T.players[pid], Object.keys(T.players[pid].f)); a.pts = a.runs + a.s6 * 1.5 + a.f4 * 0.5 + a.w * 22 + (a.c * 8 + (a.st + a.ro) * 10); return a; }).filter(a => a.m > 0);
    if (!rows.length) return [];
    const top = (arr, sc) => arr.slice().sort((x, y) => sc(y) - sc(x))[0];
    const mk = (k, a, d) => a ? { k, id: a.id, name: a.name, nation: a.nation, d } : null;
    const bt = top(rows.filter(a => a.runs > 0), a => a.runs * 1000 + (a.sr || 0)), bw = top(rows.filter(a => a.w > 0), a => a.w * 1000 - (a.econ || 0));
    const fl = top(rows.filter(a => a.c + a.st + a.ro > 0), a => (a.c + a.st + a.ro) * 1000 + a.pts), s6 = top(rows.filter(a => a.s6 > 0), a => a.s6 * 1000 + a.runs), s4 = top(rows.filter(a => a.f4 > 0), a => a.f4 * 1000 + a.runs);
    const ps = top(rows, a => a.pts);
    return [mk('pos', ps, ps.runs + ' runs, ' + ps.w + ' wkts, ' + (ps.c + ps.st + ps.ro) + ' dismissals'), bt && mk('sbat', bt, bt.runs + ' runs, avg ' + (bt.avg == null ? '-' : bt.avg.toFixed(1)) + ', SR ' + (bt.sr ? bt.sr.toFixed(1) : '-')),
      bw && mk('sbowl', bw, bw.w + ' wkts, econ ' + (bw.econ ? bw.econ.toFixed(2) : '-')), fl && mk('sfld', fl, (fl.c + fl.st + fl.ro) + ' dismissals'), s6 && mk('s6', s6, s6.s6 + ' sixes'), s4 && mk('s4', s4, s4.f4 + ' fours')].filter(Boolean);
  }
  function grantSeries(T) {
    if (!T || T.awards) return T && T.awards;
    T.awards = seriesAwards(T); giveAwards(T, T.awards, T.format, T.name + ' (series)');
    return T.awards;
  }
  /* every award a player has won across career and tournament records */
  function awardsFor(pid) {
    const out = [], add = C => { const p = C.players[pid]; if (p && p.aw) p.aw.forEach(a => out.push(a)); };
    add(get()); get().tournaments.forEach(add);
    return out.sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  }
  function cardOf(m) {
    return m.innings.map(inn => { const cb = m.captain && m.captain[inn.bi], cf = m.captain && m.captain[1 - inn.bi], nm = (p, c) => p.name + (p.role === 'WK' ? ' †' : '') + (c && c.id === p.id ? ' (c)' : ''); return ({
      team: m.teams[inn.bi].name, runs: inn.runs, wkts: inn.wkts, balls: inn.balls, extras: inn.extras, declared: inn.declared, so: inn.superOver, label: inn.label,
      bat: inn.order.map(p => inn.bat[p.id]).filter(b => b.state !== 'dnb').map(b => ({ n: nm(b.p, cb), r: b.runs, b: b.balls, f: b.f4, s: b.s6, o: b.out || 'not out' })),
      dnb: inn.order.map(p => inn.bat[p.id]).filter(b => b.state === 'dnb').map(b => nm(b.p, cb)),
      bowl: Object.values(inn.bowl).map(b => ({ n: nm(b.p, cf), b: b.balls, m: b.maidens, r: b.runs, w: b.wkts })),
      fow: inn.fow, imp: (inn.index === 1 && m.impactUsed ? m.impactUsed.map((u, i) => u ? u.in.name + ' replaced ' + u.out.name + ' (' + m.teams[i].name + ')' : null).filter(Boolean) : [])
    }); });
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
  /* every match together: main career records plus each tournament that is kept separate (tournaments that feed the career are already inside it) */
  function aggregateEvery(fmtFilter) {
    const cs = [get()].concat(get().tournaments.filter(t => !t.career)), map = {};
    cs.forEach(C => Object.keys(C.players).forEach(pid => {
      const p = C.players[pid], a = makeAgg(pid, p, fmtFilter && fmtFilter !== 'ALL' ? [fmtFilter] : Object.keys(p.f)), t = map[pid];
      if (!t) { map[pid] = a; return; }
      ['m', 'inn', 'no', 'runs', 'balls', 'f4', 's6', 'fif', 'hun', 'duck', 'bi', 'bb', 'br', 'w', 'five', 'c', 'st', 'ro'].forEach(k => t[k] += a[k]);
      if (a.hs > t.hs) { t.hs = a.hs; t.hsNo = a.hsNo; }
      if (a.bbW > t.bbW || (a.bbW === t.bbW && a.bbW > 0 && a.bbR < t.bbR)) { t.bbW = a.bbW; t.bbR = a.bbR; }
      t.avg = avg(t.runs, t.inn - t.no); t.sr = t.balls ? t.runs / t.balls * 100 : null; t.bavg = t.w ? t.br / t.w : null; t.econ = t.bb ? t.br / (t.bb / 6) : null; t.bsr = t.w ? t.bb / t.w : null;
    }));
    return Object.keys(map).map(k => map[k]);
  }
  function aggregate(fmtFilter, scopeId) {
    if (scopeId === 'EVERY') return aggregateEvery(fmtFilter);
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
  const api = { AWARDS, matchAwards, grantSeries, awardsFor, load, save, get, reset, recordMatch, aggregate, statsFor, categories, cardOf, exportJSON, importJSON, profileInfo, switchTo, createUser, deleteUser, storageInfo, markBackup, tournament, containerOf, cont };
  root.CricketStore = api;
})(typeof window !== 'undefined' ? window : globalThis);
