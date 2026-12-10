/* UI for Cricket Manager */
(function () {
  const E = CricketEngine, D = CricketData, S = CricketStore;
  const $ = s => document.querySelector(s), view = $('#view');
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const f1 = (x, d) => x == null || !isFinite(x) ? '-' : x.toFixed(d == null ? 2 : d);
  S.load();
  let timer = null;

  /* ---------- teams ---------- */
  const CATS = { MEN: "Men's international", WOMEN: "Women's international", FRANCHISE: 'Franchise leagues', WFRANCHISE: "Women's franchise leagues", CLUB: 'Club cricket' };
  const CATFMT = { MEN: ['T20', 'ODI', 'TEST', 'CLUB', 'SIX'], WOMEN: ['T20', 'ODI', 'TEST4', 'SIX'], FRANCHISE: ['T20', 'SIX'], WFRANCHISE: ['T20', 'SIX'], CLUB: ['CLUB', 'TEST4', 'T20', 'SIX'] };
  const XN = k => (E.FORMATS[k] && E.FORMATS[k].size) || 11;   // players in a side for this format (6 for Sixes)
  let BASE = null;
  const baseTeams = () => BASE || (BASE = CricketData2.buildAll());
  function allTeams() {
    const c = S.get().custom;
    const list = baseTeams().map(t => { const extra = c.players.filter(p => p.nation === t.id); return extra.length ? Object.assign({}, t, { players: t.players.concat(extra) }) : t; });
    Object.values(c.nations).forEach(x => list.push({ id: x.id, name: x.name, color: x.color, custom: true, cat: x.cat || 'CLUB', group: 'My teams' + (x.kind ? ' · ' + x.kind : ''), women: x.cat === 'WOMEN' || x.cat === 'WFRANCHISE', players: c.players.filter(p => p.nation === x.id) }));
    return list;
  }
  function nations() { const o = {}; allTeams().forEach(t => o[t.id] = t); return o; }
  function teamList() {
    const l = allTeams();
    return l.concat([
      { id: 'DREAM', name: "Dream XI (all men's internationals)", color: '#a855f7', cat: 'MEN', group: 'Dream teams', players: l.filter(t => t.cat === 'MEN' && !t.assoc).flatMap(t => t.players) },
      { id: 'DREAM_W', name: "Dream XI (all women's internationals)", color: '#a855f7', cat: 'WOMEN', women: true, group: 'Dream teams', players: l.filter(t => t.cat === 'WOMEN').flatMap(t => t.players) }]);
  }
  const teamOptions = (cat, sel, only, fmt) => {
    const noAssoc = /^TEST/.test(fmt || '');   // associate nations do not play Tests
    const g = {}; teamList().filter(t => t.cat === cat && (!only || only(t)) && !(noAssoc && t.assoc)).forEach(t => (g[t.group] = g[t.group] || []).push(t));
    return Object.entries(g).map(([k, v]) => `<optgroup label="${esc(k)}">${v.map(t => `<option value="${t.id}" ${t.id === sel ? 'selected' : ''}>${esc(t.name)}</option>`).join('')}</optgroup>`).join('');
  };
  const catOptions = sel => Object.entries(CATS).map(([k, v]) => `<option value="${k}" ${k === sel ? 'selected' : ''}>${v}</option>`).join('');
  const teamById = id => teamList().find(t => t.id === id);
  /* player pools: a senior side can also draw on its generated A team (domestic level) and Under-19 team. pool = { S: senior, A: A team, U: under-19 } */
  const POOLS = { S: 'Senior squad', A: 'A team', U: 'Under-19' };
  const depthPlayers = (team, k) => (team && !team.gen ? (teamList().find(t => t.id === team.id + '_' + k) || { players: [] }).players : []);
  const hasDepth = team => !!team && !team.gen && depthPlayers(team, 'A').length > 0;
  function withPool(team, pool) {
    if (!team || team.gen || !hasDepth(team)) return team;
    const pl = (pool.S === false ? [] : team.players).concat(pool.A ? depthPlayers(team, 'A') : [], pool.U ? depthPlayers(team, 'U19') : []);
    const seenP = new Set();   // a real A-team player can also be a senior player: list each person once
    return Object.assign({}, team, { players: pl.filter(p => !seenP.has(p.id) && seenP.add(p.id)) });
  }
  const poolBoxes = (pool, team) => !hasDepth(team) ? '' : `<div class="row small" style="margin-top:6px"><b>Player pool for ${esc(team.name)}:</b> ${Object.entries(POOLS).map(([k, v]) => `<label style="color:var(--txt)"><input type="checkbox" class="pbx" data-pk="${k}" ${pool[k] !== false && (k === 'S' || pool[k]) ? 'checked' : ''}> ${v}</label>`).join(' ')}<span class="mut">Most A team and Under-19 players are generated (made-up names); teams listed as \"real squad\" use Cricinfo squads.</span></div>`;
  const poolRead = pool => { document.querySelectorAll('.pbx').forEach(b => { pool[b.dataset.pk] = b.checked; }); return pool; };
  const teamLite = t => ({ id: t.id, name: t.name, color: t.color, volatile: !!t.volatile });
  const ctlPrefs = () => { const st = S.get(); st.prefs = st.prefs || {}; st.prefs.control = Object.assign({ bat: false, bowl: false, field: false }, st.prefs.control); return st.prefs.control; };
  const ctlActive = () => { const c = ctlPrefs(); return c.bat || c.bowl || c.field ? Object.assign({}, c) : null; };
  const rating = p => p.role === 'BWL' ? p.bowl : p.role === 'AR' ? Math.round((p.bat + p.bowl) / 2) : p.bat;
  const typeName = { f: 'Fast', m: 'Medium', s: 'Spin', '': '' };
  function savedXI(team, fmt) {
    const ids = S.get().xi[team.id + ':' + fmt]; if (!ids) return [];
    return ids.map(id => team.players.find(p => p.id === id)).filter(Boolean);
  }
  function saveXI(team, fmt, xi) { S.get().xi[team.id + ':' + fmt] = xi.map(p => p.id); S.save(); }
  function aiXI(team, fmt) { return E.autoPickXI(team.players, fmt); }
  /* the real captains (Test / ODI / T20 where they differ), in order of preference; the first one in the XI is the default captain. The user can still pick anyone. Franchise and club teams use the top of the order. */
  const CAPTAINS = {
    IND: { t: ['Shubman Gill'], o: ['Shubman Gill', 'Rohit Sharma'], x: ['Suryakumar Yadav', 'Shubman Gill'] },
    AUS: { t: ['Pat Cummins', 'Steve Smith'], o: ['Mitchell Marsh', 'Pat Cummins'], x: ['Mitchell Marsh', 'Pat Cummins'] },
    ENG: { t: ['Ben Stokes'], o: ['Harry Brook', 'Jos Buttler'], x: ['Harry Brook', 'Jos Buttler'] },
    RSA: { t: ['Temba Bavuma'], o: ['Temba Bavuma'], x: ['Aiden Markram', 'Temba Bavuma'] },
    NZL: { t: ['Tom Latham', 'Kane Williamson'], o: ['Mitchell Santner', 'Tom Latham'], x: ['Mitchell Santner', 'Kane Williamson'] },
    PAK: { t: ['Shan Masood'], o: ['Mohammad Rizwan'], x: ['Salman Ali Agha', 'Babar Azam'] },
    SL: { t: ['Dhananjaya de Silva'], o: ['Charith Asalanka'], x: ['Charith Asalanka'] },
    WI: { t: ['Roston Chase'], o: ['Shai Hope'], x: ['Shai Hope', 'Rovman Powell'] },
    BAN: { t: ['Najmul Hossain Shanto'], o: ['Mehidy Hasan Miraz', 'Najmul Hossain Shanto'], x: ['Litton Das'] },
    AFG: { t: ['Hashmatullah Shahidi'], o: ['Hashmatullah Shahidi'], x: ['Rashid Khan'] },
    IRE: { t: ['Paul Stirling'], o: ['Paul Stirling', 'Andy Balbirnie'], x: ['Paul Stirling', 'Andy Balbirnie'] },
    ZIM: { t: ['Craig Ervine'], o: ['Craig Ervine', 'Sikandar Raza'], x: ['Sikandar Raza', 'Craig Ervine'] },
    NED: { o: ['Scott Edwards'], x: ['Scott Edwards'] },
    SCO: { o: ['Richie Berrington'], x: ['Richie Berrington'] },
    USA: { o: ['Monank Patel'], x: ['Monank Patel'] },
    NEP: { o: ['Rohit Paudel'], x: ['Rohit Paudel'] },
    UAE: { o: ['Muhammad Waseem'], x: ['Muhammad Waseem'] },
    NAM: { o: ['Gerhard Erasmus'], x: ['Gerhard Erasmus'] },
    OMA: { o: ['Jatinder Singh'], x: ['Jatinder Singh'] },
    CAN: { o: ['Saad bin Zafar'], x: ['Saad bin Zafar'] },
    PNG: { o: ['Assad Vala'], x: ['Assad Vala'] },
    W_INDW: { a: ['Harmanpreet Kaur'] }, W_AUSW: { a: ['Alyssa Healy', 'Tahlia McGrath'] }, W_ENGW: { a: ['Heather Knight', 'Nat Sciver-Brunt'] },
    W_RSAW: { a: ['Laura Wolvaardt'] }, W_NZLW: { a: ['Sophie Devine', 'Amelia Kerr'] }, W_PAKW: { a: ['Fatima Sana'] }, W_SLW: { a: ['Chamari Athapaththu'] },
    W_WIW: { a: ['Hayley Matthews'] }, W_BANW: { a: ['Nigar Sultana'] }, W_IREW: { a: ['Gaby Lewis'] }
  };
  function defaultCaptain(team, xi, fmt) {
    const c = team && CAPTAINS[team.id], k = String(fmt || '').toUpperCase(), key = /TEST|4/.test(k) && !/T4/.test(k) ? 't' : /ODI|50/.test(k) ? 'o' : 'x';
    const names = c ? (c[key] || c.a || c.x || []) : [], norm = s => String(s || '').toLowerCase().replace(/[^a-z]/g, '');
    for (const n of names) { const p = xi.find(q => norm(q.name) === norm(n)); if (p) return p; }
    return xi[0] || null;
  }
  /* every format key that exists or has records (includes custom-overs formats like X15) */
  function fmtKeys() {
    const ks = new Set(Object.keys(E.FORMATS).filter(k => !/^X\d+$/.test(k))), add = C => Object.values(C.players || {}).forEach(p => Object.keys(p.f).forEach(k => ks.add(k)));
    add(S.get()); S.get().tournaments.forEach(add); return [...ks];
  }
  /* format tabs: All formats, T20, ODI, Test, ... (data-ft = format key) */
  const fmtTabs = cur => `<div class="tabs"><button class="${cur === 'ALL' ? 'on' : ''}" data-ft="ALL">All formats</button>${fmtKeys().map(k => `<button class="${k === cur ? 'on' : ''}" data-ft="${k}">${esc(E.FORMATS[k] ? E.FORMATS[k].name : k)}</button>`).join('')}</div>`;
  const fmtOpts = (sel, list) => (list || Object.keys(E.FORMATS)).map(k => `<option value="${k}" ${k === sel ? 'selected' : ''}>${k === 'CUSTOM' ? 'Custom overs…' : k === 'PRACTICE' ? 'Practice match (custom overs)' : E.FORMATS[k].name}</option>`).join('');

  /* ---------- router ---------- */
  /* the team ratings table (also used on the Records tab) */
  function ratingsCard(selId) {
    const cat = (rankings.cat = rankings.cat || 'MEN'), l = teamList().filter(t => t.cat === cat && t.id !== 'DREAM' && t.id !== 'DREAM_W' && !t.gen), base = id => { const t = teamById(id); return t ? baseRating(t) : 1500; };
    return `<div class="card"><h2>Team ratings</h2><div class="small mut">Start from the strength of each squad and move after every match you play or simulate (Elo style). Tournaments such as the qualifier round seed teams from this table.</div>
      <div class="row" style="margin-top:6px"><select id="${selId}">${['MEN', 'WOMEN', 'FRANCHISE', 'WFRANCHISE', 'CLUB'].map(k => `<option value="${k}" ${k === cat ? 'selected' : ''}>${esc(CATS[k])}</option>`).join('')}</select></div>
      <table style="margin-top:8px"><tr><th>#</th><th class="l">Team</th><th>Rating</th><th>Since start</th></tr>${l.slice().sort((a, b) => ratingOf(b.id) - ratingOf(a.id)).map((t, i) => { const d = Math.round(ratingOf(t.id) - base(t.id)); return `<tr><td>${i + 1}</td><td class="l">${esc(t.name)}</td><td><b>${Math.round(ratingOf(t.id))}</b></td><td class="${d > 0 ? 'ok' : d < 0 ? 'err' : 'mut'}">${d > 0 ? '+' : ''}${d}</td></tr>`; }).join('')}</table></div>`;
  }
  /* player ratings: the game rating, moved by results across the career and every tournament (batting: average and strike rate; bowling: average and economy), more weight as innings pile up */
  function playerRanks(cat, fmt) {
    const sums = {}; ['ALL'].concat(S.get().tournaments.map(t => t.id)).forEach(sc => S.aggregate(fmt || 'ALL', sc).forEach(a => { const x = sums[a.id] || (sums[a.id] = { inn: 0, no: 0, runs: 0, balls: 0, bb: 0, br: 0, w: 0 }); ['inn', 'no', 'runs', 'balls', 'bb', 'br', 'w'].forEach(k => x[k] += a[k] || 0); }));
    const seen = new Map(); teamList().filter(t => t.cat === cat && t.id.indexOf('DREAM') !== 0 && !t.gen && !t.custom).forEach(t => t.players.forEach(p => { if (!seen.has(p.id)) seen.set(p.id, { p, team: t }); }));
    const clampv = (v, a, b) => Math.max(a, Math.min(b, v));
    return [...seen.values()].map(({ p, team }) => {
      const x = sums[p.id] || { inn: 0, no: 0, runs: 0, balls: 0, bb: 0, br: 0, w: 0 }, outs = x.inn - x.no, avg = outs > 0 ? x.runs / outs : x.inn ? x.runs : null, sr = x.balls ? x.runs / x.balls * 100 : null;
      const wb = Math.min(1, x.inn / 12), bat = Math.round(p.bat * 10 + (avg == null ? 0 : clampv((avg - 35) * 2.5 + ((sr || 90) - 90) * 0.6, -70, 90) * wb));
      const wo = Math.min(1, x.bb / 120), bavg = x.w ? x.br / x.w : null, econ = x.bb ? x.br / (x.bb / 6) : null, bowl = Math.round(p.bowl * 10 + (econ == null ? 0 : clampv(((bavg == null ? 40 : bavg) < 60 ? (32 - (bavg == null ? 40 : bavg)) * 2.5 : -70) + (6.2 - econ) * 20, -70, 90) * wo));
      return { p, team, bat, bowl, ar: p.role === 'AR' ? Math.round((bat + bowl) / 2) : 0, bbase: p.bat * 10, wbase: p.bowl * 10, abase: p.role === 'AR' ? Math.round((p.bat + p.bowl) * 5) : 0 };
    });
  }
  function playerRankCard(tabId) {
    const cat = rankings.cat || 'MEN', kind = (playerRankCard.kind = playerRankCard.kind || 'bat'), rows = playerRanks(cat, RC.fmt);
    const key = kind === 'bat' ? 'bat' : kind === 'bowl' ? 'bowl' : 'ar', base = kind === 'bat' ? 'bbase' : kind === 'bowl' ? 'wbase' : 'abase';
    const list = rows.filter(x => kind === 'bat' ? x.p.role !== 'BWL' || x.p.bat >= 45 : kind === 'bowl' ? x.p.role !== 'BAT' && x.p.role !== 'WK' && x.p.bowl >= 40 : x.p.role === 'AR').sort((a, b) => b[key] - a[key]).slice(0, 25);
    return `<div class="card" id="${tabId}"><h2>Player rankings</h2><div class="small mut">${esc(CATS[cat])} · ${RC.fmt === 'ALL' ? 'all formats' : E.FORMATS[RC.fmt].name}. Start from each player's game rating and move with real results in this game (career and every tournament).</div>
      <div class="tabs" style="margin-top:6px">${[['bat', 'Batting'], ['bowl', 'Bowling'], ['ar', 'All-rounders']].map(([k, n]) => `<button class="${k === kind ? 'on' : ''}" data-prk="${k}">${n}</button>`).join('')}</div>
      <table><tr><th>#</th><th class="l">Player</th><th>Rating</th><th>Since start</th></tr>${list.map((x, i) => { const d = x[key] - x[base]; return `<tr><td>${i + 1}</td><td class="l">${esc(x.p.name)} <span class="mut small">${esc(x.team.name)}</span></td><td><b>${x[key]}</b></td><td class="${d > 0 ? 'ok' : d < 0 ? 'err' : 'mut'}">${d > 0 ? '+' : ''}${d}</td></tr>`; }).join('')}</table></div>`;
  }
  function rankings() {
    view.innerHTML = `<h1>Ratings &amp; rankings</h1><div class="card"><b>Player rankings by format</b>${fmtTabs(RC.fmt)}</div>${ratingsCard('rk')}${playerRankCard('prk')}`;
    view.querySelectorAll('[data-ft]').forEach(b => b.onclick = () => { RC.fmt = b.dataset.ft; rankings(); });
    $('#rk').onchange = e => { rankings.cat = e.target.value; rankings(); };
    view.querySelectorAll('[data-prk]').forEach(b => b.onclick = () => { playerRankCard.kind = b.dataset.prk; rankings(); });
  }
  const pages = { home, world, play, arcade, tournaments, players, records, manage, builder, rankings, resume: resumeGame };
  function route() {
    clearInterval(timer); timer = null;
    const p = (location.hash || '#home').slice(1).split('/')[0];
    document.querySelectorAll('#nav a').forEach(a => a.classList.toggle('on', a.dataset.p === p));
    (pages[p] || home)();
    if ((p === 'home' || p === 'play' || p === 'tournaments' && !(location.hash.split('/')[1])) && (S.get().paused || []).length) injectPaused();
    window.scrollTo(0, 0);
  }
  window.addEventListener('hashchange', route);
  /* paused games: save a match in progress, play something else, and carry on later */
  function injectPaused() {
    const list = S.get().paused || []; if (!list.length || !view.firstElementChild) return;
    view.insertAdjacentHTML('afterbegin', `<div class="card" id="pausedcard" style="border-color:#facc15"><h2>⏸ Paused games</h2>${list.map(r => `<div class="prow"><span class="nm"><b>${esc(r.title)}</b> <span class="mut small">${esc(r.tag || '')} · paused ${new Date(r.date).toLocaleString()}</span></span><button class="sm pri" data-rsm="${r.id}">Resume</button><button class="sm dng" data-rdel="${r.id}">Discard</button></div>`).join('')}</div>`);
    view.querySelectorAll('[data-rsm]').forEach(b => b.onclick = () => { location.hash = '#resume/' + b.dataset.rsm; });
    view.querySelectorAll('[data-rdel]').forEach(b => b.onclick = () => { if (!confirm('Discard this paused game? It cannot be resumed afterwards.')) return; S.get().paused = S.get().paused.filter(x => x.id !== b.dataset.rdel); S.save(); route(); });
  }
  function resumeGame() {
    const id = location.hash.split('/')[1], rec = (S.get().paused || []).find(x => x.id === id);
    if (!rec) { location.hash = '#home'; return; }
    const cx = rec.ctx, teams = cx.teams.map(teamById);
    if (!teams[0] || !teams[1]) { alert('One of the teams in this paused game no longer exists, so it cannot be resumed.'); return; }
    let m; try { m = E.restoreMatch(rec.snap); } catch (e) { alert('This paused game could not be restored.'); return; }
    const o = { format: cx.format, teams, tag: cx.tag, back: cx.back, tournament: cx.tournament, women: cx.women, pausedId: rec.id, fix: cx.fix };
    if (cx.fix) { const T = S.tournament(cx.fix.tid), f = T && T.fixtures[cx.fix.idx]; if (!f || f.res) { alert('That tournament match has already been played or the tournament was deleted.'); S.get().paused = S.get().paused.filter(x => x.id !== rec.id); S.save(); location.hash = '#home'; return; } o.onDone = fixtureDone(T, f, cx.fix.meFirst, cx.fix.oppId); o.after = { label: 'Back to tournament', fn: () => { location.hash = '#tournaments/' + T.id; route(); } }; }
    if (cx.kind === 'arcade') { o.practice = cx.practice ? m.practice || { unlimited: false, mode: 'both' } : null; arcadeLive(m, o, cx.focus, true); return; }
    view.innerHTML = `<h1>${esc(teams[0].name)} v ${esc(teams[1].name)} · ${E.FORMATS[cx.format].name} <span class="tag">resumed</span></h1><div id="mx"></div>`;
    live(m, o);
  }
  function fixtureDone(T, f, meFirst, oppId) {
    return m => {
      const ids = [T.me, oppId], w = m.winner == null ? null : ids[m.winner], me = sideOf(m, 0), op = sideOf(m, 1);
      f.res = { winner: w, text: (w ? tname(w) + ' won' : m.result.indexOf('drawn') >= 0 ? 'Drawn' : 'Tied') + ' · ' + m.result, a: meFirst ? me : op, b: meFirst ? op : me, mid: T.matches && T.matches[0] ? T.matches[0].id : null };
      advance(T); syncCompanion(T); S.save();
    };
  }

  /* ---------- home ---------- */
  function home() {
    const st = S.get();
    view.innerHTML = `<h1>Welcome to Cricket Manager</h1>
    <p class="mut">Two games in one: run the whole team, or step into one player's boots. Both use the same players, rules and records.</p>
    <div class="grid g2">
      <div class="card"><h2>🏟 Game 1: Team Manager</h2>
        <p>Pick the XI and batting order, call the toss and run the whole match ball by ball. Choose to simulate everything, or take manual control of batting, bowling and fielding.</p>
        <ul class="small"><li><b>Play Match</b>: any category (men's, women's, franchise, club) and format, including custom overs.</li>
        <li><b>Tournaments</b>: leagues, World Cups, knockouts and series, each with its own records.</li></ul>
        <div class="row"><a href="#play"><button class="pri">Play a match</button></a><a href="#tournaments"><button>Tournaments</button></a></div></div>
      <div class="card"><h2>🏏 Game 2: Play as a Player</h2>
        <p>Choose one player and play his innings and his overs yourself, with a behind-the-batter view, animated characters, timing-based batting, aimed bowling and slow-motion replays. The rest of the match is simulated.</p>
        <ul class="small"><li>Time your shot as the ring closes; aim and release your deliveries.</li><li>Works in every format including Tests.</li></ul>
        <div class="row"><a href="#arcade"><button class="pri">Play as a player</button></a></div></div>
    </div>
    <div class="grid g2">
      <div class="card"><h2>Shared records &amp; data</h2>
        <p><b>Records</b>: every ball in either game updates career stats, team records and scorecards, saved in your browser. <b>Players</b>: click a player for records per format and tournament. <b>Teams &amp; Data</b>: add any other team or player.</p>
        <p class="mut">${Object.keys(st.players).length} players have stats · ${st.matches.length} matches saved.</p>
        <div class="row"><a href="#players"><button>Players</button></a><a href="#records"><button>Records</button></a><a href="#manage"><button>Teams &amp; Data</button></a><a href="#builder"><button>Team builder</button></a><a href="#rankings"><button>Team &amp; player rankings</button></a></div></div>
      <div class="card"><h2>Rules enforced</h2><table class="small">
        <tr><th class="l">Format</th><th>Overs</th><th>Max/bowler</th><th>Powerplay</th></tr>
        <tr><td>T10 (leagues only)</td><td>10</td><td>2</td><td>3 overs</td></tr>
        <tr><td>T20</td><td>20</td><td>4</td><td>6 overs</td></tr>
        <tr><td>ODI</td><td>50</td><td>10</td><td>10 overs</td></tr>
        <tr><td>Club</td><td>30</td><td>6</td><td>none</td></tr>
        <tr><td>Test</td><td>5 days x 90</td><td>no limit</td><td>-</td></tr></table>
        <ul class="small"><li>XI must be exactly 11 with a wicket-keeper and enough bowlers to cover the overs.</li>
        <li>6 legal balls per over; wides and no-balls add a run and are re-bowled; free hit after a no-ball (limited overs); a bowler cannot bowl consecutive overs.</li>
        <li>Dismissals: bowled, caught, lbw, stumped, run out. Free hit: only run out.</li>
        <li>Tied limited-overs matches go to a Super Over (then boundary count).</li>
        <li>Test: 2 innings each, follow-on at 200+ lead, declarations, new ball, day stumps, draws and ties. Time can be lost to weather.</li></ul></div>
    </div>`;
  }

  /* ---------- XI picker ---------- */
  function picker(el, o) {
    // o: {team, fmt, title, startLabel, onStart}
    const st = { ids: savedXI(o.team, o.fmt).map(p => p.id), cap: null, role: 'ALL', q: '', open: [null, null], death: [null, null, null, null, null, null] };
    function compHtml(sel) { const c = r => sel.filter(p => p.role === r).length; return sel.length ? `<div class="small mut" style="margin-top:6px">Mix: ${c('WK')} WK · ${c('BAT')} BAT · ${c('AR')} AR · ${c('BWL')} BWL (ideal 1 WK, 4-5 BAT, 2-3 AR, 2-4 BWL). Order: openers, #3-#4, all-rounder, keeper, bowlers.</div>` : ''; }
    function openHtml(sel) { const bw = sel.filter(E.isBowler); if (bw.length < 2) return ''; const opt = i => `<select data-open="${i}"><option value="">Auto</option>${bw.map(p => `<option value="${p.id}" ${st.open[i] === p.id ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}</select>`; return `<div class="row small" style="margin-top:6px"><span>Bowls 1st over:</span>${opt(0)}<span>2nd over:</span>${opt(1)}<span class="mut">(rest are balanced automatically; best bowlers are saved for the last overs)</span></div>`; }
    /* the bowlers for the last 4 overs (limited-overs formats) */
    function deathHtml(sel) {
      const f = E.FORMATS[o.fmt], bw = sel.filter(E.isBowler); if (!f || f.test || !f.overs || f.overs < 6 || bw.length < 2) return '';
      const N = E.deathN(f), opt = i => `<select data-death="${i}"><option value="">Auto</option>${bw.map(p => `<option value="${p.id}" ${st.death[i] === p.id ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}</select>`;
      return `<div class="row small" style="margin-top:6px">${Array.from({ length: N }, (_, i) => i).map(i => `<span>Over ${f.overs - N + 1 + i}:</span>${opt(i)}`).join('')}<span class="mut">(your bowlers for the last ${N} overs; Auto = the game saves the best for the finish. A bowler cannot bowl two overs in a row or beyond their quota.)</span></div>`;
    }
    function xi() { return st.ids.map(id => o.team.players.find(p => p.id === id)).filter(Boolean); }
    function draw() {
      const sel = xi(), errs = E.validateXI(sel, o.fmt);
      if (!st.cap || !st.ids.includes(st.cap)) { const dc = defaultCaptain(o.team, sel, o.fmt); st.cap = dc ? dc.id : st.ids[0] || null; }
      const dcap = defaultCaptain(o.team, o.team.players, o.fmt);
      const pool = o.team.players.filter(p => (st.role === 'ALL' || p.role === st.role) && p.name.toLowerCase().includes(st.q.toLowerCase()))
        .sort((a, b) => rating(b) - rating(a));
      el.innerHTML = `<div class="grid g2">
        <div class="card"><h2>Squad: ${esc(o.team.name)} <span class="mut small">(${o.team.players.length})</span></h2>
          <div class="row"><input id="pq" placeholder="Search" value="${esc(st.q)}">
            <select id="pr">${['ALL', 'BAT', 'WK', 'AR', 'BWL'].map(r => `<option ${r === st.role ? 'selected' : ''}>${r}</option>`).join('')}</select></div>
          <div class="list" style="margin-top:8px">${pool.map(p => `<div class="prow ${st.ids.includes(p.id) ? 'sel' : ''}" data-add="${p.id}" style="cursor:pointer">
            <span class="nm">${esc(p.name)}${dcap && dcap.id === p.id ? ' <b class="ok" title="Default captain">(C)</b>' : ''}${o.team.id === 'DREAM' ? ' <span class="mut small">' + esc(p.nation) + '</span>' : ''}</span><span class="tag ${p.role}">${p.role}</span>
            <span class="rt">Bat ${p.bat} · Bowl ${p.bowl}${p.type ? ' ' + typeName[p.type] : ''}</span></div>`).join('')}</div></div>
        <div class="card"><h2>${esc(o.title)} <span class="mut small">${sel.length}/${XN(o.fmt)}</span></h2>
          <div class="list">${sel.map((p, i) => `<div class="prow"><span style="width:64px" class="mut small">${i + 1} ${E.posName(i)}</span>
            <span class="nm">${esc(p.name)}${st.cap === p.id ? ' <b class="ok">(C)</b>' : ''}${p.role === 'WK' || p.keeper ? ' †' : ''}</span><span class="tag ${p.role}">${p.role}${p.keeper && p.role !== 'WK' ? '/WK' : ''}</span>
            <button class="sm" data-up="${i}">▲</button><button class="sm" data-dn="${i}">▼</button><button class="sm" data-cap="${p.id}">C</button><button class="sm dng" data-rm="${p.id}">✕</button></div>`).join('') || '<div class="prow mut">Click players on the left to add them. Order = batting order.</div>'}</div>
          ${compHtml(sel)}${openHtml(sel)}
          ${errs.map(e => `<div class="err">⚠ ${esc(e)}</div>`).join('')}${!errs.length ? '<div class="ok">✔ XI is valid for ' + E.FORMATS[o.fmt].name + '</div>' : ''}
          <div class="row" style="margin-top:10px"><button id="auto">Auto-pick best XI</button><button id="clr">Clear</button>
            <button class="pri" id="go" ${errs.length ? 'disabled' : ''}>${esc(o.startLabel || 'Start match')}</button></div>
          <h3>Who controls your team in the match?</h3><div class="small mut">Untick = the simulation plays that part automatically.</div>
          <div class="row" style="margin-top:4px">${[['bat', 'Batting: choose shot intent every ball'], ['bowl', 'Bowling: choose bowler each over + delivery every ball'], ['field', 'Fielding: choose field setting each over']].map(([k, t]) => `<label style="color:var(--txt)"><input type="checkbox" data-ctl="${k}" ${ctlPrefs()[k] ? 'checked' : ''}> ${t}</label>`).join('')}</div></div></div>`;
      el.querySelectorAll('[data-open]').forEach(c => c.onchange = () => { st.open[+c.dataset.open] = c.value || null; if (st.open[0] && st.open[0] === st.open[1]) st.open[1] = null; draw(); });
      el.querySelectorAll('[data-death]').forEach(c => c.onchange = () => { st.death[+c.dataset.death] = c.value || null; for (let a = 0; a < 6; a++) for (let b = a + 1; b < 6; b++) if (st.death[a] && st.death[a] === st.death[b] && Math.abs(a - b) === 1) st.death[b] = null; draw(); });
      el.querySelectorAll('[data-ctl]').forEach(c => c.onchange = () => { ctlPrefs()[c.dataset.ctl] = c.checked; S.save(); });
      el.querySelector('#pq').oninput = e => { st.q = e.target.value; const pos = e.target.selectionStart; draw(); const i = el.querySelector('#pq'); i.focus(); i.setSelectionRange(pos, pos); };
      el.querySelector('#pr').onchange = e => { st.role = e.target.value; draw(); };
      el.querySelector('#auto').onclick = () => { st.ids = aiXI(o.team, o.fmt).map(p => p.id); draw(); };
      el.querySelector('#clr').onclick = () => { st.ids = []; draw(); };
      el.querySelector('#go').onclick = () => { const x = xi(); saveXI(o.team, o.fmt, x); const ids = x.map(p => p.id), op = st.open.map(i => ids.includes(i) ? i : null); const dth = st.death.map(i => ids.includes(i) ? i : null); o.onStart(x, o.team.players.find(p => p.id === st.cap) || x[0], op[0] || op[1] ? op : null, dth.some(Boolean) ? dth : null); };
      el.querySelectorAll('[data-add]').forEach(d => d.onclick = () => { const id = d.dataset.add; if (!st.ids.includes(id) && st.ids.length < XN(o.fmt)) { st.ids.push(id); draw(); } });
      el.querySelectorAll('[data-rm]').forEach(d => d.onclick = () => { st.ids = st.ids.filter(i => i !== d.dataset.rm); draw(); });
      el.querySelectorAll('[data-cap]').forEach(d => d.onclick = () => { st.cap = d.dataset.cap; draw(); });
      el.querySelectorAll('[data-up]').forEach(d => d.onclick = () => { const i = +d.dataset.up; if (i > 0) { [st.ids[i - 1], st.ids[i]] = [st.ids[i], st.ids[i - 1]]; draw(); } });
      el.querySelectorAll('[data-dn]').forEach(d => d.onclick = () => { const i = +d.dataset.dn; if (i < st.ids.length - 1) { [st.ids[i + 1], st.ids[i]] = [st.ids[i], st.ids[i + 1]]; draw(); } });
    }
    draw();
  }


  /* ---------- play as one player (behind-the-batter view) ---------- */
  /* known left-handed batters (everyone else is shown right-handed: the data has no batting-hand field) */
  const LEFTIES = new Set(['rishabh pant', 'yashasvi jaiswal', 'ravindra jadeja', 'travis head', 'david warner', 'usman khawaja', 'quinton de kock', 'ben stokes', 'sam curran', 'shakib al hasan', 'sai sudharsan', 'tilak varma', 'shivam dube', 'axar patel', 'ishan kishan', 'alex carey', 'ben duckett', 'fakhar zaman', 'nicholas pooran', 'david miller', 'rachin ravindra', 'mitchell santner', 'tamim iqbal', 'kuldeep yadav', 'shaheen afridi', 'devdutt padikkal', 'nitish rana']);
  CricketData2.LEFT_BATTERS.forEach(n => LEFTIES.add(n.toLowerCase()));
  'rinku singh,washington sundar,abhishek sharma,venkatesh iyer,arshdeep singh,mitchell starc,ashton agar,moeen ali,david willey,tony de zorzi,ryan rickelton,marco jansen,shimron hetmyer,sunil narine,kyle mayers,akeal hosein,devon conway,trent boult,tom latham,mark chapman,kusal perera,charith asalanka,kamindu mendis,dunith wellalage,chamika karunaratne,george dockrell,mohammad nawaz,saud shakeel,saim ayub,mohammad amir,khushdil shah,shan masood,sharjeel khan,jake weatherald,najmul hossain shanto,imam-ul-haq,evin lewis,chris gayle,matthew wade,eoin morgan,alastair cook,dawid malan,soumya sarkar,hazratullah zazai,najibullah zadran,sean williams,shikhar dhawan,gautam gambhir,nitish rana,sourav ganguly,brian lara,adam gilchrist,matthew hayden,kumar sangakkara,sanath jayasuriya,graeme smith'.split(',').forEach(n => LEFTIES.add(n));
  const isLeft = p => LEFTIES.has(String(p.name || '').toLowerCase());
  /* left-ARM bowlers (a left-hand batter does not always bowl left-arm: Stokes, Moeen, Head, Warner, Khawaja, Carey bowl right-arm or not at all) */
  const LARM = new Set('mitchell starc,ravindra jadeja,axar patel,kuldeep yadav,mitchell santner,trent boult,shaheen shah afridi,shaheen afridi,sam curran,david willey,marco jansen,mohammad nawaz,mohammad amir,keshav maharaj,akeal hosein,dunith wellalage,kamindu mendis,arshdeep singh,khaleel ahmed,t natarajan,mustafizur rahman,nasum ahmed,shakib al hasan,fazalhaq farooqi,reece topley,jason behrendorff,ashton agar,tabraiz shamsi,george dockrell,chamika karunaratne,sophie ecclestone,sophie molineux,jess jonassen,radha yadav,rajeshwari gayakwad,nashra sandhu,linsey smith,tara norris,lauren cheatle,sophie day'.split(','));
  const isLeftArm = p => LARM.has(String(p.name || '').toLowerCase());
  const AS = { xiIds: null, xiKey: '', open: null, death: null, ov: 15, cat: 'MEN', fmt: 'T20', pitch: 'balanced', me: 'IND', opp: 'AUS', pid: null };
  function arcade() {
    const inCat = teamList().filter(t => t.cat === AS.cat);
    if (!inCat.some(t => t.id === AS.me)) AS.me = inCat[0].id;
    if (!inCat.some(t => t.id === AS.opp) || AS.opp === AS.me) AS.opp = (inCat.find(t => t.id !== AS.me) || inCat[0]).id;
    const fl = CATFMT[AS.cat].concat('CUSTOM', 'PRACTICE'); if (fl.indexOf(AS.fmt) < 0) AS.fmt = fl[0];
    if (/^TEST/.test(AS.fmt)) { const isA = id => (teamList().find(t => t.id === id) || {}).assoc; if (isA(AS.me)) AS.me = 'IND'; if (isA(AS.opp)) AS.opp = 'AUS'; }
    const me = teamById(AS.me), pls = me.players.slice().sort((a, b) => rating(b) - rating(a)); if (!pls.some(p => p.id === AS.pid)) AS.pid = pls[0].id;
    view.innerHTML = `<h1>Play as a player</h1><div class="card"><p class="mut">Pick one player, or the whole team, and play the innings and the overs yourself, from a behind-the-batter view with animated characters. Time your shots to score, aim and release your deliveries to take wickets. Every other ball is simulated.</p>
      <div class="row"><div><label>Category</label><select id="ac">${catOptions(AS.cat)}</select></div>
      <div><label>Format</label><select id="af">${fmtOpts(AS.fmt, fl)}</select></div>
      ${AS.fmt === 'CUSTOM' || AS.fmt === 'PRACTICE' ? `<div><label>Overs (${AS.fmt === 'PRACTICE' ? 1 : 2}-50)</label><input id="aov" type="number" min="${AS.fmt === 'PRACTICE' ? 1 : 2}" max="50" value="${AS.ov}" style="width:80px"></div>` : ''}
      ${AS.fmt === 'PRACTICE' ? `<div><label>Practise</label><select id="apm"><option value="both" ${AS.pm === 'both' || !AS.pm ? 'selected' : ''}>Batting and bowling</option><option value="bat" ${AS.pm === 'bat' ? 'selected' : ''}>Batting only</option><option value="bowl" ${AS.pm === 'bowl' ? 'selected' : ''}>Bowling only</option></select></div><div><label>Wickets</label><select id="apw"><option value="normal" ${AS.pw !== 'unl' ? 'selected' : ''}>Normal (10)</option><option value="unl" ${AS.pw === 'unl' ? 'selected' : ''}>Unlimited (keep batting)</option></select></div>` : ''}
      <div><label>Pitch</label><select id="ap">${Object.entries(E.PITCHES).map(([k, v]) => `<option value="${k}" ${k === AS.pitch ? 'selected' : ''}>${v}</option>`).join('')}</select></div>
      <div><label>Your team</label><select id="am">${teamOptions(AS.cat, AS.me, null, AS.fmt)}</select></div>
      <div><label>Opponent</label><select id="ao">${teamOptions(AS.cat, AS.opp, null, AS.fmt)}</select></div>
      <div><label>Play as</label><select id="amode"><option value="one" ${AS.mode !== 'team' ? 'selected' : ''}>One player</option><option value="team" ${AS.mode === 'team' ? 'selected' : ''}>Whole team (every batter and every over)</option></select></div>
      ${AS.mode === 'team' ? '' : `<div><label>Your player</label><select id="apl">${pls.map(p => `<option value="${p.id}" ${p.id === AS.pid ? 'selected' : ''}>${esc(p.name)} (${p.role} ${p.bat}/${p.bowl})</option>`).join('')}</select></div>`}
      <div style="align-self:end"><button id="axp">Choose XI, order &amp; bowlers</button> <span id="axs" class="small mut"></span></div>
      <button class="pri" id="ago">Start</button></div><div id="aerr" class="err"></div><div id="axi"></div>
      <p class="small mut">Controls: batting: stroke keys play a named shot at once (A defend, S straight drive, D cover drive, F square cut, Q pull, W flick, E sweep, R hook, X lofted straight, C lofted cover, Z push, V late cut, T reverse sweep), arrow keys move the batter (up = forward, down = back, left/right = sideways, so you can reach a wide ball), Shift+left/right or the slider set the direction, 1-4 choose Defend/Push/Drive/Loft, Space (or tap) swings. Bowling: choose the delivery, aim the marker, Space to run in, Space again to release in the green zone.</p></div>`;
    const re = () => { AS.cat = $('#ac').value; AS.fmt = $('#af').value; if ($('#aov')) AS.ov = +E.customKey($('#aov').value, AS.fmt === 'PRACTICE' ? 1 : 2).slice(1); if ($('#apm')) { AS.pm = $('#apm').value; AS.pw = $('#apw').value; } AS.pitch = $('#ap').value; AS.me = $('#am').value; AS.opp = $('#ao').value; AS.mode = $('#amode').value; if ($('#apl')) AS.pid = $('#apl').value; arcade(); };
    ['#ac', '#af', '#ap', '#am', '#ao', '#amode'].concat($('#apl') ? ['#apl'] : []).concat($('#aov') ? ['#aov'] : []).concat($('#apm') ? ['#apm', '#apw'] : []).forEach(x => $(x).onchange = re);
    const xiKeyNow = () => { const f = AS.fmt === 'CUSTOM' || AS.fmt === 'PRACTICE' ? E.customKey(AS.ov, AS.fmt === 'PRACTICE' ? 1 : 2) : AS.fmt; return AS.me + '|' + f; };
    const xiNote = () => { $('#axs').textContent = AS.xiIds && AS.xiKey === xiKeyNow() ? '✔ using your chosen XI (' + AS.xiIds.length + ' players' + (AS.open ? ', opening bowlers set' : '') + '' + ')' : 'auto XI'; }; xiNote();
    $('#axp').onclick = () => {
      const f = AS.fmt === 'CUSTOM' || AS.fmt === 'PRACTICE' ? E.customKey(AS.ov, AS.fmt === 'PRACTICE' ? 1 : 2) : AS.fmt;
      if (me.players.length < XN(f)) return $('#aerr').textContent = 'This team needs at least ' + XN(f) + ' players.';
      $('#aerr').textContent = '';
      picker($('#axi'), { team: me, fmt: f, title: 'Your XI (batting order)', startLabel: 'Use this XI', onStart: (xi, cap, opening, death) => { AS.xiIds = xi.map(p => p.id); AS.xiKey = xiKeyNow(); AS.open = opening || null; AS.death = death || null; $('#axi').innerHTML = ''; xiNote(); } });
      $('#axi').scrollIntoView({ behavior: 'smooth' });
    };
    $('#ago').onclick = () => {
      const prac = AS.fmt === 'PRACTICE', FK = AS.fmt === 'CUSTOM' || prac ? E.customKey(AS.ov, prac ? 1 : 2) : AS.fmt, opp = teamById(AS.opp), team = AS.mode === 'team', focus = team ? { id: null, name: me.name + ' (whole team)', role: 'BAT', all: true } : me.players.find(p => p.id === AS.pid);
      const custom = AS.xiIds && AS.xiKey === xiKeyNow() ? AS.xiIds.map(id => me.players.find(p => p.id === id)).filter(Boolean) : null;
      let xi = custom && custom.length === XN(FK) ? custom : aiXI(me, FK);
      if (custom && custom.length === XN(FK) && !team && !xi.some(p => p.id === focus.id)) return $('#aerr').textContent = 'Your chosen XI must include ' + focus.name + ' (the player you are playing as).';
      if (!team && !xi.some(p => p.id === focus.id)) {
        const cand = xi.slice().sort((a, b) => rating(a) - rating(b)); let ok = null;
        for (const c of cand) { const t = xi.map(p => p === c ? focus : p); if (!E.validateXI(t, FK).length) { ok = t; break; } }
        if (!ok) return $('#aerr').textContent = 'Could not fit this player into a valid XI for this format.';
        xi = ok;
      }
      if (!(custom && custom.length === XN(FK))) xi.sort((a, b) => (b.bat - (b.role === 'BWL' ? 30 : 0)) - (a.bat - (a.role === 'BWL' ? 30 : 0)));
      const oxi = aiXI(opp, FK);
      const m = new E.Match(Object.assign({ format: FK, teamA: teamLite(me), teamB: teamLite(opp), xiA: xi, xiB: oxi, capA: defaultCaptain(me, xi, FK), capB: defaultCaptain(opp, oxi, FK), pitch: AS.pitch, women: !!me.women, focus: { id: focus.id, all: team, bat: !prac || AS.pm !== 'bowl', bowl: !prac || AS.pm !== 'bat' }, practice: prac ? { unlimited: AS.pw === 'unl', mode: AS.pm || 'both' } : null, opening: custom && AS.open ? [AS.open, null] : null, death: custom && AS.death ? AS.death : null }, impactOpts([me, opp], [xi, oxi], FK, !prac)));
      arcadeLive(m, { format: FK, practice: prac, tag: (prac ? 'Practice · ' : team ? 'Team mode · ' : 'Player mode · ') + focus.name, back: '#arcade', teams: [me, opp] }, focus);
    };
  }
  function arcadeLive(m, o, focus, resumed) {
    const me = o.teams[0], sleep = ms => new Promise(r => setTimeout(r, ms));
    view.innerHTML = `<h1>${esc(focus.name)} · ${esc(me.name)} v ${esc(o.teams[1].name)} · ${E.FORMATS[o.format].name}</h1>
      <div class="grid g2"><div class="card"><div id="ar"></div></div>
      <div><div class="card" id="bd"></div><div class="card"><h2>Ground</h2><div id="gr"></div></div><div class="card"><h2>Commentary</h2><div class="comm" id="cm"></div><div class="row" style="margin-top:8px"><button id="sk">Auto-finish match</button><button id="sv" title="Save this match as it is, play something else, and resume it later">💾 Pause &amp; save game</button></div></div></div></div><div id="mx"></div>`;
    const A = CricketArcade.create($('#ar')); window.__arc = A; const G = CricketGround.create($('#gr')); G.setSpeed(2);
    const comm = []; let stopped = false;
    const pm = m.practice && m.practice.mode;
    if (!resumed) {
        const w = m.doToss(0, 'heads'); const d = pm === 'bat' ? (w === 0 ? 'bat' : 'bowl') : pm === 'bowl' ? (w === 0 ? 'bowl' : 'bat') : w === 0 ? (focus.role === 'BWL' ? 'bowl' : 'bat') : m.chooseAI(1);
    comm.push({ t: pm ? 'Practice match: you ' + (pm === 'bat' ? 'bat first' : pm === 'bowl' ? 'bowl first' : 'play both innings') + (m.practice.unlimited ? ', wickets unlimited.' : '.') : (w === 0 ? 'You won the toss and chose to ' : o.teams[1].name + ' won the toss and chose to ') + d + '.', c: 'o' }); m.start(d);
    } else comm.push({ t: 'Game resumed.', c: 'o' });
    const snap = need => {
      const inn = m.cur, f = m.fmt, st = inn.bat[inn.striker].p, bw = inn.bowl[inn.cur || inn.lastBowler] ? inn.bowl[inn.cur || inn.lastBowler].p : { name: '', type: 'f' };
      let l2 = E.overStr(inn.balls) + (f.overs ? '/' + f.overs : '') + ' ov';
      if (inn.target && !m.finished) l2 += ' · need ' + (inn.target - inn.runs) + (f.test ? '' : ' off ' + (inn.maxBalls - inn.balls));
      let fp = (CricketGround.FIELDS[inn.field || 'balanced'] || CricketGround.FIELDS.balanced).slice();
      if (f.size && fp.length > f.size - 2) { const n = f.size - 2, all = fp; fp = Array.from({ length: n }, (_, i) => all[Math.floor((i + 0.5) * all.length / n)]); }   // sixes: only four fielders, spread round the ground
      return { hud: { l1: inn.runs + '/' + inn.wkts, l2, chips: inn.overBalls.slice() }, field: fp, batColor: m.teams[inn.bi].color, bowlColor: m.teams[1 - inn.bi].color, batter: { name: st.name, color: m.teams[inn.bi].color }, lh: isLeft(st), blh: isLeftArm(bw), pitch: m.pitch, bowler: { name: bw.name, type: bw.type, color: m.teams[1 - inn.bi].color } };
    };
    const paint = () => {
      const inn = m.cur, t = m.teams[inn.bi], sb = inn.bat[inn.striker], pb = inn.bat[focus.id] || null, fb = inn.bowl[focus.id] || null;
      $('#bd').innerHTML = `<div class="sb"><div><div class="sub">${esc(t.name)} · Innings ${inn.index + 1}</div><div class="big">${inn.runs}/${inn.wkts} <span class="sub" style="font-size:16px">(${E.overStr(inn.balls)}${m.fmt.overs ? '/' + m.fmt.overs : ''} ov)</span></div></div>
        <div style="text-align:right" class="small">${inn.target ? 'Target ' + inn.target : ''}<br>${focus.all ? esc(sb.p.name) + ': ' + sb.runs + ' (' + sb.balls + ')' + (inn.cur && inn.bowl[inn.cur] ? ' · bowling ' + esc(inn.bowl[inn.cur].p.name) : '') : esc(focus.name) + ': ' + (m.cur.bi === 0 && pb ? pb.runs + ' (' + pb.balls + ')' : '')} ${!focus.all && fb ? ' · bowling ' + E.overStr(fb.balls) + '-' + fb.maidens + '-' + fb.runs + '-' + fb.wkts : ''}</div></div>`;
      $('#cm').innerHTML = comm.slice(-40).reverse().map(c => `<div class="${c.c}">${esc(c.t)}</div>`).join('');
    };
    const push = ev => { if (!ev) return; if (ev.stopClock) comm.push({ t: '⏱ ' + ev.stopClock, c: 'o' }); if (ev.kind === 'ball') comm.push({ t: ev.over + ' ' + ev.text, c: ev.wicket ? 'w' : ev.boundary ? 'b' : '' }); if (ev.overEnd) comm.push({ t: ev.overSummary, c: 'o' }); if (ev.inningsEnd) comm.push({ t: 'Innings ended: ' + ev.inningsEnd, c: 'o' }); };
    $('#sv').onclick = () => {
      if (m.finished) return; stopped = true; try { A.destroy(); } catch (e) { }
      const st = S.get(); st.paused = st.paused || []; const id = o.pausedId || ('p' + Date.now().toString(36)), inn = m.cur;
      const rec = { id, date: new Date().toISOString(), title: '🎮 ' + focus.name + ' · ' + o.teams[0].name + ' v ' + o.teams[1].name + ' · ' + E.FORMATS[o.format].name + ' · ' + m.teams[inn.bi].name + ' ' + inn.runs + '/' + inn.wkts + ' (' + E.overStr(inn.balls) + ' ov)', tag: o.tag || '', snap: m.snapshot(),
        ctx: { kind: 'arcade', format: o.format, teams: o.teams.map(t => t.id), tag: o.tag, back: o.back, tournament: o.tournament, women: !!o.women, fix: o.fix || null, practice: !!o.practice, focus: { id: focus.id, name: focus.name, role: focus.role, all: !!focus.all } } };
      st.paused = st.paused.filter(x => x.id !== id); st.paused.unshift(rec); st.paused = st.paused.slice(0, 8); S.save();
      if (S.saveError) alert('The game could not be saved (browser storage problem). Use Save backup in the top bar.');
      location.hash = '#home';
    };
    $('#sk').onclick = () => { stopped = true; A.destroy(); let g = 0; while (!m.finished && g++ < 200000) push(m.step({ auto: true })); finish(m, o); };
    (async () => {
      let guard = 0;
      while (!m.finished && !stopped && $('#ar') && guard++ < 100000) {
        if (m.needsImpact()) { await askImpact(m, focus.id); if (stopped || !$('#ar')) return; }
        if (m.needsDeathPlan(m.cur)) { await askDeathPlan(m); if (stopped || !$('#ar')) return; }
        let need = m.focusNeed();
        if (!need) {
          A.idle(snap()); A.note('Simulating…');
          let g = 0; while (!m.finished && g++ < 5000) { push(m.step({ auto: true })); need = m.focusNeed(); if (need) break; }
          G.setState(m); paint(); if (m.finished) break; A.note(''); await sleep(350); if (stopped || !$('#ar')) return;
        }
        if (!need) continue;
        G.setState(m); paint(); A.note('');
        const hudO = snap(need); let ev;
        if (need.type === 'bat') {
          const inp = await A.bat(need, hudO); if (stopped || m.finished || !$('#ar')) return;
          A.setTq(inp.tq); ev = m.step({ shot: inp.shot, tq: inp.tq, wideBall: !!inp.wideBall, swung: !!inp.swung }); ev.dir = inp.dir;
          comm.push({ t: inp.swung ? CricketArcade.timingName(inp.tq) + ' · ' + CricketArcade.region(inp.dir) : 'Left the ball', c: 'o' });
        } else {
          const inp = await A.bowl(need, hudO); if (stopped || m.finished || !$('#ar')) return;
          ev = m.step({ delivery: inp.delivery, acc: inp.acc, speed: inp.speed, line: inp.line, len: inp.len, noBall: !!inp.offPitch });
          comm.push({ t: 'Accuracy ' + Math.round(inp.acc * 100) + '%', c: 'o' });
        }
        const done = A.result(ev); push(ev); G.play(isLeft(ev.batterP || need.batter) ? Object.assign({}, ev, { dir: typeof ev.dir === 'number' ? -ev.dir : undefined }) : ev, () => G.setState(m)); paint();
        await done; if (stopped || !$('#ar')) return;
        if (ev.wicket || ev.boundary) {
          /* DRS: when the user's batter is given out lbw / caught / stumped the user may ask for a review (a limited number per innings) */
          const drs = need.type === 'bat' && ev.wicket && ['lbw', 'ct', 'st'].indexOf(ev.outKind) >= 0 && m.reviewsLeft > 0 && !ev.inningsEnd && !m.finished ? { left: m.reviewsLeft, kind: ev.outKind, go: () => m.review(ev) } : null;
          await A.offerReplay(drs); if (stopped || !$('#ar')) return;
          if (need.type === 'bat' && ev.wicket && ev.newBatterId && !ev.inningsEnd && !m.finished && nextBatOn(m)) { await askNextBatter(m, ev); if (stopped || !$('#ar')) return; G.setState(m); paint(); }
          if (drs && drs.result) { comm.push({ t: drs.result.overturned ? 'DRS review: decision overturned, ' + ev.outName + ' is NOT OUT.' : 'DRS review: decision stands, ' + ev.outName + ' is out.', c: drs.result.overturned ? 'b' : 'w' }); G.setState(m); paint(); }
        }
        if (m.finished) break;
      }
      if (stopped || !$('#ar')) return;
      A.idle(); paint(); setTimeout(() => finish(m, o), 600);
    })();
  }


  /* ---------- world events: real competitions as one-click tournaments + a dated news snapshot ---------- */
  const MEN12 = ['IND', 'AUS', 'ENG', 'RSA', 'NZL', 'PAK', 'SL', 'WI', 'BAN', 'AFG', 'IRE', 'ZIM'];
  const PRESETS = () => {
    const ids = (cat, lg) => teamList().filter(t => t.cat === cat && (!lg || t.league === lg)).map(t => t.id);
    const lg = (cat, code, name, fmt) => ({ title: name, note: ids(cat, code).length + ' teams · league + play-offs · ' + fmt, name, cat, type: 'league', format: fmt, teams: ids(cat, code) });
    return [
      { title: "ICC Men's Cricket World Cup 2027 (ODI)", note: 'all 14 real teams (incl. USA, Scotland, Netherlands, Oman) · 2 groups, semi-finals, final', name: "ICC Men's Cricket World Cup 2027", cat: 'MEN', type: 'groups', format: 'ODI', teams: ['RSA', 'ZIM', 'IND', 'AUS', 'ENG', 'NZL', 'PAK', 'SL', 'BAN', 'AFG', 'WI', 'IRE', 'USA', 'SCO', 'NED', 'OMA'] },
      { title: "ICC Men's T20 World Cup", note: '20 teams: 12 Test nations + 8 associates · 2 groups, semi-finals, final', name: "ICC Men's T20 World Cup", cat: 'MEN', type: 'groups', format: 'T20', teams: MEN12.concat(['NED', 'SCO', 'USA', 'NEP', 'UAE', 'NAM', 'OMA', 'CAN']) },
      { title: 'ICC Champions Trophy (ODI)', note: '8 teams (the 2025 field) · groups, semi-finals, final', name: 'ICC Champions Trophy', cat: 'MEN', type: 'groups', format: 'ODI', teams: ['AFG', 'AUS', 'BAN', 'ENG', 'IND', 'NZL', 'PAK', 'RSA'] },
      { title: 'ICC World Test Championship 2025-27', note: 'the 9 WTC nations · round-robin league of Tests + play-offs (long: use "simulate all")', name: 'ICC World Test Championship 2025-27', cat: 'MEN', type: 'league', format: 'TEST', teams: ['IND', 'AUS', 'ENG', 'RSA', 'NZL', 'PAK', 'SL', 'WI', 'BAN'] },
      { title: "ICC Women's T20 World Cup", note: 'all 10 women\'s nations in the game · 2 groups, semi-finals, final', name: "ICC Women's T20 World Cup", cat: 'WOMEN', type: 'groups', format: 'T20', teams: ids('WOMEN') },
      { title: "ICC Women's Cricket World Cup (ODI)", note: 'all 10 women\'s nations in the game · 2 groups, semi-finals, final', name: "ICC Women's Cricket World Cup", cat: 'WOMEN', type: 'groups', format: 'ODI', teams: ids('WOMEN') },
      lg('FRANCHISE', 'IPL', 'Indian Premier League', 'T20'), lg('FRANCHISE', 'BBL', 'Big Bash League', 'T20'), lg('FRANCHISE', 'PSL', 'Pakistan Super League', 'T20'), lg('FRANCHISE', 'SA20', 'SA20', 'T20'),
      lg('FRANCHISE', 'ILT20', 'ILT20 (UAE)', 'T20'), lg('FRANCHISE', 'HUN', 'The Hundred (men, as T20)', 'T20'),
      lg('WFRANCHISE', 'WPL', "Women's Premier League", 'T20'), lg('WFRANCHISE', 'WBBL', "Women's Big Bash League", 'T20'), lg('WFRANCHISE', 'HUNW', 'The Hundred (women, as T20)', 'T20'),
      { title: 'Sri Lanka Major League (30 overs)', note: '13 real clubs · league + play-offs', name: 'Sri Lanka Major League', cat: 'CLUB', type: 'league', format: 'CLUB', teams: ids('CLUB') }
    ].map(x => Object.assign(x, { teams: x.teams.filter(id => teamById(id)) }));
  };
  function world() {
    const pre = PRESETS();
    const L = (u, t) => `<a href="${u}" target="_blank" rel="noopener">${esc(t)}</a>`;
    view.innerHTML = `<h1>World events</h1><div class="mut small">Snapshot taken 7 Dec 2026 from public web sources (links below). Live numbers may differ: check the sources for the latest.</div>
      <div class="grid g2" style="margin-top:10px">
      <div class="card"><h2>Recent results</h2><ul class="small">
        <li><b>Men's T20 World Cup 2026</b>: India beat New Zealand by 96 runs in the final (Ahmedabad, 8 Mar 2026), the first team to defend the title and win it three times. ${L('https://www.aljazeera.com/sports/2026/3/8/t20-world-cup-final-india-defeat-new-zealand-by-96-runs-for-third-title', 'Al Jazeera')}</li>
        <li><b>Sri Lanka in England 2026</b>: England won the ODI series 2-1 and the T20I series 3-0. ${L('https://www.cricinfo.com/series/sri-lanka-in-england-2026-1496567', 'Cricinfo')}</li></ul></div>
      <div class="card"><h2>ICC team rankings (men, early Dec 2026)</h2><table class="small"><tr><th class="l">Format</th><th class="l">Top of the table (rating)</th></tr>
        <tr><td class="l">Test</td><td class="l">South Africa 125 · Australia 122 · New Zealand 106 · India 105</td></tr>
        <tr><td class="l">ODI</td><td class="l">India 116 · New Zealand 107 · South Africa 106 · Pakistan 104</td></tr>
        <tr><td class="l">T20I</td><td class="l">England 269 · India 267 · Australia 260</td></tr></table>
        <div class="small mut">${L('https://www.cricinfo.com/rankings/icc-team-ranking', 'Cricinfo rankings')} · ${L('https://en.wikipedia.org/wiki/ICC_Men%27s_T20I_Team_Rankings', 'Wikipedia T20I')}. Only the top places were available. The game's team strengths were nudged slightly towards these.</div></div>
      <div class="card"><h2>World Test Championship 2025-27</h2><p class="small">South Africa and Australia lead the table, with New Zealand, India and England chasing (sources differ on exact points). Win 12, tie 6, draw 4. ${L('https://www.cricinfo.com/series/icc-world-test-championship-2025-2027-1472510/points-table-standings', 'Cricinfo table')}</p></div>
      <div class="card"><h2>Men's Cricket World Cup 2027</h2><p class="small">2 Oct to 21 Nov 2027 in South Africa, Zimbabwe and Namibia, 14 teams. Through: South Africa and Zimbabwe (hosts); Afghanistan, Australia, Bangladesh, England, India, New Zealand, Pakistan, Sri Lanka (rankings); West Indies, Ireland, USA, Scotland, Netherlands, Oman. Four places remain via the Qualifier Playoff. ${L('https://en.wikipedia.org/wiki/2027_Cricket_World_Cup_qualification', 'Wikipedia')}</p></div></div>
      <h2 style="margin-top:14px">Play the real competitions</h2><div class="mut small">Opens the tournament setup pre-filled. Pick the team you play as (or none to simulate everything) and create it. Records are kept separately per tournament.</div>
      <div class="grid g2" style="margin-top:8px">${pre.map((x, i) => `<div class="card"><div class="sb"><div><b>${esc(x.title)}</b><div class="mut small">${esc(x.note)}</div></div><button class="pri" data-pre="${i}">Set up</button></div></div>`).join('')}</div>`;
    view.querySelectorAll('[data-pre]').forEach(b => b.onclick = () => {
      const x = pre[+b.dataset.pre]; Object.assign(TS, { name: x.name, cat: x.cat, type: x.type, format: x.format, teams: x.teams.slice(), me: '', squad: null }); location.hash = '#tournaments/new';
    });
  }

  /* ---------- play page ---------- */
  const PS = { ov: 15, cat: 'MEN', fmt: 'T20', pitch: 'balanced', me: 'IND', opp: 'AUS', pool: { S: true, A: false, U: false } };
  function play() {
    const inCat = teamList().filter(t => t.cat === PS.cat);
    if (!inCat.some(t => t.id === PS.me)) PS.me = inCat[0].id;
    if (!inCat.some(t => t.id === PS.opp) || PS.opp === PS.me) PS.opp = (inCat.find(t => t.id !== PS.me) || inCat[0]).id;
    if (PS.fmt !== 'CUSTOM' && CATFMT[PS.cat].indexOf(PS.fmt) < 0) PS.fmt = CATFMT[PS.cat][0];
    if (/^TEST/.test(PS.fmt)) { const isA = id => (teamList().find(t => t.id === id) || {}).assoc; if (isA(PS.me)) PS.me = 'IND'; if (isA(PS.opp)) PS.opp = 'AUS'; }
    view.innerHTML = `<h1>Play a match</h1><div class="card"><div class="row">
      <div><label>Category</label><select id="ct">${catOptions(PS.cat)}</select></div>
      <div><label>Format</label><select id="fm">${fmtOpts(PS.fmt, CATFMT[PS.cat].concat('CUSTOM'))}</select></div>
      ${PS.fmt === 'CUSTOM' ? `<div><label>Overs per side (2-50)</label><input id="ov" type="number" min="2" max="50" value="${PS.ov}" style="width:80px"></div>` : ''}
      <div><label>Pitch</label><select id="pt">${Object.entries(E.PITCHES).map(([k, v]) => `<option value="${k}" ${k === PS.pitch ? 'selected' : ''}>${v}</option>`).join('')}</select></div>
      <div><label>Your team</label><select id="me">${teamOptions(PS.cat, PS.me, null, PS.fmt)}</select></div>
      <div><label>Opponent</label><select id="op">${teamOptions(PS.cat, PS.opp, null, PS.fmt)}</select></div>
      <span class="mut small">T10 is available in Tournaments. Custom overs works for any limited-overs game (not Tests).</span></div>${poolBoxes(PS.pool, teamById(PS.me))}</div><div id="pk"></div>`;
    const re = () => { PS.cat = $('#ct').value; PS.fmt = $('#fm').value; if ($('#ov')) PS.ov = +E.customKey($('#ov').value).slice(1); PS.pitch = $('#pt').value; if (PS.me !== $('#me').value) PS.pool = { S: true, A: false, U: false }; else poolRead(PS.pool); PS.me = $('#me').value; PS.opp = $('#op').value; play(); };
    document.querySelectorAll('.pbx').forEach(b => b.onchange = () => { poolRead(PS.pool); if (!PS.pool.S && !PS.pool.A && !PS.pool.U) { PS.pool.S = true; } play(); });
    ['#ct', '#fm', '#pt', '#me', '#op'].concat($('#ov') ? ['#ov'] : []).forEach(s => $(s).onchange = re);
    const FK = PS.fmt === 'CUSTOM' ? E.customKey(PS.ov) : PS.fmt;
    const me0 = teamById(PS.me), opp = teamById(PS.opp), me = withPool(me0, PS.pool);
    if (me0.id === opp.id) { $('#pk').innerHTML = '<div class="card err">Choose two different teams.</div>'; return; }
    if (me.players.length < XN(FK) || opp.players.length < XN(FK)) { $('#pk').innerHTML = '<div class="card err">Both teams need at least ' + XN(FK) + ' players (add players in Teams &amp; Data).</div>'; return; }
    picker($('#pk'), { team: me, fmt: FK, title: 'Your XI (batting order)' + (PS.pool.A || PS.pool.U ? ' · pool: ' + me.players.length + ' players' : ''), onStart: (xi, cap, opening, death) => {
      const oxi = aiXI(opp, FK);
      openMatch({ opening, death, format: FK, pitch: PS.pitch, women: !!me.women, teams: [me, opp], xis: [xi, oxi], caps: [cap, defaultCaptain(opp, oxi, FK)], tag: 'Friendly', back: '#play' });
    } });
  }

  /* ---------- live match ---------- */
  /* Impact Player (franchise T20): each side names 5 substitutes; once per team, at the innings break, one of them can replace a player */
  const impactOn = (A, B, fmt) => fmt === 'T20' && [A, B].every(t => t && (t.cat === 'FRANCHISE' || t.cat === 'WFRANCHISE'));
  function benchOf(team, xi) {
    const ids = new Set(xi.map(p => p.id)), rest = team.players.filter(p => !ids.has(p.id)), out = [], add = p => { if (p && !out.includes(p) && out.length < 5) out.push(p); };
    rest.slice().sort((a, b) => b.bowl - a.bowl).slice(0, 2).forEach(add); rest.filter(p => p.role !== 'BWL').sort((a, b) => b.bat - a.bat).slice(0, 2).forEach(add);
    rest.filter(p => p.role === 'AR').sort((a, b) => b.bat + b.bowl - a.bat - a.bowl).slice(0, 1).forEach(add); rest.slice().sort((a, b) => rating(b) - rating(a)).forEach(add); return out;
  }
  const impactOpts = (teams, xis, fmt, ask) => impactOn(teams[0], teams[1], fmt) ? { impact: true, impactAsk: !!ask, bench: [benchOf(teams[0], xis[0]), benchOf(teams[1], xis[1])] } : {};
  function askImpact(m, protectId) {
    return new Promise(res => {
      const inn = m.cur, batting = inn.bi === 0, bench = m.bench[0]; if (!bench.length) return res();
      const outs = m.xi[0].filter(p => p.id !== protectId && !(batting && inn.bat[p.id] && inn.bat[p.id].state !== 'dnb'));
      const wrap = document.createElement('div'); wrap.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.6);z-index:50;display:flex;align-items:center;justify-content:center;padding:12px';
      wrap.innerHTML = `<div class="card" style="max-width:560px;width:100%;max-height:90vh;overflow:auto"><h2>⚡ Impact Player</h2>
        <div class="small mut" style="margin-bottom:8px">Innings break. Once in the match you may swap one player for a named substitute, who can bat and bowl. ${batting ? 'You are about to bat: only players yet to bat can go.' : 'You are about to bowl.'}</div>
        <div class="row"><div><label>Player going off</label><select id="imo">${outs.map(p => `<option value="${p.id}">${esc(p.name)} (${p.role} · Bat ${p.bat} · Bowl ${p.bowl})</option>`).join('')}</select></div>
        <div><label>Impact Player coming on</label><select id="imi">${bench.map(p => `<option value="${p.id}">${esc(p.name)} (${p.role} · Bat ${p.bat} · Bowl ${p.bowl})</option>`).join('')}</select></div></div>
        <div class="row" style="margin-top:10px"><button class="pri" id="imgo">Swap</button><button id="imno">No swap</button><span id="imerr" class="err"></span></div></div>`;
      document.body.appendChild(wrap);
      wrap.querySelector('#imno').onclick = () => { wrap.remove(); res(); };
      wrap.querySelector('#imgo').onclick = () => { const e = m.impactSub(0, wrap.querySelector('#imo').value, wrap.querySelector('#imi').value); if (e) return wrap.querySelector('#imerr').textContent = e; wrap.remove(); res(true); };
    });
  }
  function openMatch(o) {
    const m = new E.Match(Object.assign({ format: o.format, teamA: teamLite(o.teams[0]), teamB: teamLite(o.teams[1]), xiA: o.xis[0], xiB: o.xis[1], capA: o.caps[0], capB: o.caps[1], pitch: o.pitch, control: ctlActive(), women: !!o.women, opening: o.opening ? [o.opening, null] : null, death: o.death || null }, impactOpts(o.teams, o.xis, o.format, true)));
    const me = o.teams[0];
    view.innerHTML = `<h1>${esc(me.name)} v ${esc(o.teams[1].name)} · ${E.FORMATS[o.format].name}</h1>
      <div class="card" id="toss"><h2>Toss</h2><p>Pitch: <b>${E.PITCHES[o.pitch]}</b>. Call the coin toss:</p>
      <div class="row"><button class="pri" data-c="heads">Heads</button><button class="pri" data-c="tails">Tails</button></div></div><div id="mx"></div>`;
    view.querySelectorAll('[data-c]').forEach(b => b.onclick = () => {
      const w = m.doToss(0, b.dataset.c);
      if (w === 0) {
        $('#toss').innerHTML = `<h2>Toss</h2><p>It landed <b>${m.tossFlip}</b>. You won the toss! Choose:</p><div class="row"><button class="pri" data-d="bat">Bat first</button><button class="pri" data-d="bowl">Bowl first</button></div>`;
        view.querySelectorAll('[data-d]').forEach(x => x.onclick = () => begin(x.dataset.d));
      } else { const d = m.chooseAI(1); $('#toss').innerHTML = `<h2>Toss</h2><p>It landed <b>${m.tossFlip}</b>. ${esc(o.teams[1].name)} won the toss and chose to <b>${d}</b>.</p><button class="pri" id="cont">Continue</button>`; $('#cont').onclick = () => begin(d); }
    });
    function begin(d) { m.start(d); $('#toss').remove(); live(m, o); }
  }

  function live(m, o) {
    const mx = $('#mx'); let speed = 900, auto = false, comm = [];
    const T = o.tournament && S.tournament(o.tournament), catName = T ? T.name : 'Career', scope = T ? T.id : 'ALL';
    const careerOf = p => { const a = S.statsFor(p.id, m.format, scope); return a ? `${a.runs} runs, avg ${f1(a.avg, 1)}${a.w ? ', ' + a.w + ' wkts' : ''}` : 'debut'; };
    mx.innerHTML = `<div class="card" id="board"></div>
      <div class="card"><div class="sb"><h2 style="margin:0">Ground view</h2><label style="margin:0"><input type="checkbox" id="gv" checked> Show ground</label></div><div id="gr" style="margin-top:8px"></div></div>
      <div class="card"><div class="row" id="ctl"></div><div id="fpl" style="margin-top:8px"></div><div id="act"></div></div>
      <div class="grid g2"><div class="card"><h2>Batting</h2><div id="bt"></div></div><div class="card"><h2>Commentary</h2><div class="comm" id="cm"></div></div></div>`;
    $('#ctl').innerHTML = `<button id="b1">Sim ball</button><button id="b2">Sim over</button><button class="pri" id="ba">▶ Auto</button><button id="bp">⏸ Pause</button>
      <select id="sp"><option value="1800">Slow</option><option value="900" selected>Normal</option><option value="220">Fast</option></select>
      <button id="bi">Auto-finish innings</button><button id="bm">Auto-finish match</button><button id="bsv" title="Save this match as it is, play something else, and resume it later">💾 Pause &amp; save game</button>`;
    const G = CricketGround.create($('#gr')); let animating = 0, showG = true, aSpeed = 2;
    $('#gv').onchange = e => { showG = e.target.checked; $('#gr').style.display = showG ? '' : 'none'; };
    let lift = null, liftResume = false, openAsk = false;
    function checkLift() {
      if (m.finished || m.pendingInput()) return false;
      if (m.needsOpeners(m.cur)) { liftResume = auto; stop(); openAsk = true; paint(); return true; }
      if (m.needsImpact()) { const wasAuto = auto; stop(); askImpact(m).then(() => { paint(); if (wasAuto) start(); }); return true; }
      if (m.needsDeathPlan(m.cur)) { const wasAuto = auto; stop(); askDeathPlan(m).then(() => { paint(); if (wasAuto) start(); }); return true; }
      const r = m.restrictionLifted(m.cur); if (!r) return false;
      liftResume = auto; stop(); lift = r; paint(); return true;
    }
    function openGate() {
      if (m.finished || m.pendingInput()) return false;
      if (m.needsImpact()) { askImpact(m).then(() => { paint(); }); return true; }
      if (m.needsDeathPlan(m.cur)) { askDeathPlan(m).then(() => { paint(); }); return true; }
      if (!m.needsOpeners(m.cur)) return false; liftResume = false; openAsk = true; paint(); return true;
    }
    function fieldBar() {
      const inn = m.cur, box = $('#fpl'); if (!box) return;
      if (!inn || m.finished || inn.fielders !== m.xi[0]) { box.innerHTML = '<span class="small mut">Field plan: you choose it while your team is fielding.</span>'; return; }
      const FN = E.FIELDS, al = m.allowedFields(inn);
      const bwl = inn.fielders.filter(E.isBowler).sort((a, b) => b.bowl - a.bowl), op = (m.opening && m.opening[0]) || [null, null];
      const osel = i => `<select id="op${i}"><option value="">Auto</option>${bwl.map(p => `<option value="${p.id}" ${op[i] === p.id ? 'selected' : ''}>${esc(p.name)} (${typeName[p.type] || ''} ${p.bowl})</option>`).join('')}</select>`;
      box.innerHTML = (openAsk ? `<div class="card" style="border:1px solid #38bdf8;margin:0 0 8px"><b>🎯 Your team is bowling. Choose the opening bowlers.</b><div class="row" style="margin-top:6px"><span>1st over:</span>${osel(0)}<span>2nd over:</span>${osel(1)}<button class="pri" id="opgo">Start bowling${liftResume ? ' (auto)' : ''}</button><span id="operr" class="err"></span></div><div class="small mut">Leave Auto and the simulation picks them. After that the bowling is balanced automatically. You will be asked for the last 4 overs after the 15th over (5 to go). Tick 'Bowling: choose bowler each over' on the XI screen to pick every over yourself.</div></div>` : '') + (lift ? `<div class="card" style="border:1px solid #f59e0b;margin:0 0 8px"><b>🔓 Field restrictions eased.</b> You can now keep up to ${lift.to} fielders outside the circle (was ${lift.from}). Choose your field below, then continue.<div class="row" style="margin-top:6px"><button class="pri" id="fpgo">Continue${liftResume ? ' (auto)' : ''}</button></div></div>` : '') + `<div class="row"><b>Your field plan:</b><select id="fpsel">${Object.keys(FN).map(k => `<option value="${k}" ${k === inn.field ? 'selected' : ''} ${al.indexOf(k) < 0 ? 'disabled' : ''}>${FN[k].name} (${FN[k].out} outside)</option>`).join('')}</select><span class="small mut"><b>Positions:</b> ${esc(CricketGround.posNames(inn.field || 'balanced').join(', '))}, keeper, bowler. ${esc(FN[inn.field || 'balanced'].desc || 'standard field')} · max ${m.maxOutside(inn)} outside the circle now${m.fmt.test ? '' : m.inPP(inn) ? ' (powerplay)' : ''}. Works in auto mode too.</span><span id="fperr" class="err"></span></div>`;
      if ($('#opgo')) $('#opgo').onclick = () => { const a = $('#op0').value || null, b = $('#op1').value || null; if (a && a === b) return $('#operr').textContent = 'Pick two different bowlers.'; m.opening = m.opening || [null, null]; m.opening[0] = a || b ? [a, b] : null;
        const res = liftResume; openAsk = false; liftResume = false; paint(); if (res) start(); };
      if ($('#fpgo')) $('#fpgo').onclick = () => { const res = liftResume; lift = null; liftResume = false; paint(); if (res) start(); };
      $('#fpsel').onchange = e => { const er = m.setField(e.target.value); if (er) $('#fperr').textContent = er; else { G.setState(m); fieldBar(); } };
    }
    function paint() {
      fieldBar();
      const inn = m.cur, t = m.teams[inn.bi], tb = m.teams[1 - inn.bi], f = m.fmt;
      const ov = E.overStr(inn.balls), st = inn.bat[inn.striker], ns = inn.bat[inn.non];
      let info = '';
      if (inn.target && !m.finished) {
        const need = inn.target - inn.runs;
        if (f.test) info = `Target ${inn.target} · need ${need} · ${(m.ballsLeftTest() / 6) | 0} overs left in match`;
        else { const bl = inn.maxBalls - inn.balls; info = `Target ${inn.target} · need ${need} off ${bl} balls · RRR ${f1(need / Math.max(1, bl) * 6)}`; }
      } else if (f.test) { const lead = m.teamTotal(inn.bi) - m.teamTotal(1 - inn.bi); info = inn.index === 0 ? '' : (lead >= 0 ? 'Lead by ' + lead : 'Trail by ' + -lead); }
      const crr = inn.balls ? inn.runs / inn.balls * 6 : 0;
      const bw = inn.bowl[inn.cur || inn.lastBowler];
      $('#board').innerHTML = `<div class="sb"><div><div class="sub">${esc(t.name)} ${inn.superOver ? '· SUPER OVER' : inn.label ? '· ' + inn.label : ''} · Innings ${inn.index + 1}</div>
        <div class="big">${inn.runs}/${inn.wkts} <span class="sub" style="font-size:16px">(${ov}${f.overs ? '/' + f.overs : ''} ov)</span></div></div>
        <div style="text-align:right"><div class="sub">CRR ${f1(crr)} · Extras ${inn.extras.w + inn.extras.nb + inn.extras.b + inn.extras.lb + (inn.extras.pen || 0)}${inn.freeHit ? ' · <b class="ok">FREE HIT</b>' : ''}${inn.field ? ' · Field: ' + E.FIELDS[inn.field].name : ''}</div>
        <div>${esc(info)}</div>${f.test ? `<div class="sub">Day ${m.day()}${m.rainByDay && m.rainByDay[m.day() - 1] ? ' · 🌧️ ' + m.rainByDay[m.day() - 1] + ' overs lost today' : ''} · ${m.teams[0].name} ${m.teamTotal(0)} / ${m.teams[1].name} ${m.teamTotal(1)}</div>` : ''}
        ${f.pp && Math.floor(inn.balls / 6) < f.pp && !inn.superOver ? '<div class="ok small">Powerplay</div>' : ''}</div></div>
        <div class="chips" style="margin-top:8px">${inn.overBalls.map(b => `<span class="chip ${b === 'W' ? 'W' : b === '4' ? 'c4' : b === '6' ? 'c6' : /w|N|b/i.test(b) ? 'x' : ''}">${esc(b)}</span>`).join('')}</div>`;
      $('#bt').innerHTML = `<table><tr><th>Batter</th><th>R</th><th>B</th><th>4s</th><th>6s</th><th>SR</th><th class="l">${esc(catName)} · ${m.format} record</th></tr>
        ${[st, ns].map((b, i) => `<tr><td>${esc(b.p.name)}${m.captain && m.captain.some(c => c && c.id === b.p.id) ? ' (c)' : ''}${i === 0 ? ' *' : ''}</td><td>${b.runs}</td><td>${b.balls}</td><td>${b.f4}</td><td>${b.s6}</td><td>${b.balls ? f1(b.runs / b.balls * 100, 0) : '-'}</td><td class="l mut small">${careerOf(b.p)}</td></tr>`).join('')}</table>
        ${bw ? `<div class="sub" style="margin-top:8px">Bowler: <b>${esc(bw.p.name)}</b> ${E.overStr(bw.balls)}-${bw.maidens}-${bw.runs}-${bw.wkts} <span class="small">(${esc(catName)} ${m.format}: ${careerOf(bw.p)})</span></div>` : ''}
        <div class="sub small" style="margin-top:6px">Next in: ${inn.order.slice(inn.next, inn.next + 3).map(p => esc(p.name)).join(', ') || '-'}</div>`;
      $('#cm').innerHTML = comm.slice(-60).reverse().map(c => `<div class="${c.c}">${esc(c.t)}</div>`).join('');
      if (!animating) G.setState(m);
      renderAct();
      const dis = m.finished;
      ['b1', 'b2', 'ba', 'bi', 'bm'].forEach(i => $('#' + i).disabled = dis);
    }
    function push(ev) {
      if (!ev) return;
      if (ev.stopClock) comm.push({ t: '⏱ ' + ev.stopClock, c: 'o' }); if (ev.kind === 'ball') comm.push({ t: ev.over + ' ' + ev.text, c: ev.wicket ? 'w' : ev.boundary ? 'b' : '' });
      if (ev.overEnd) comm.push({ t: ev.overSummary, c: 'o' });
      if (ev.inningsEnd) comm.push({ t: 'Innings ended: ' + ev.inningsEnd, c: 'o' });
      if (ev.stumps) { comm.push({ t: ev.stumps, c: 'o' }); stop(); }
    }
    function stop() { auto = false; clearInterval(timer); timer = null; }
    function renderAct() {
      const box = $('#act'); if (!box) return;
      const pend = m.finished ? null : m.pendingInput(), inn = m.cur;
      if (!pend) { box.innerHTML = m.control && !m.finished ? '<div class="mut small" style="margin-top:8px">Your team is playing automatically this ball.</div>' : ''; return; }
      const FN = E.FIELDS, DN = E.DELIVERIES, SN = E.SHOTS;
      if (pend.type === 'over') {
        box.innerHTML = `<h3>Over ${pend.over}: your call as captain</h3>
          ${pend.bowl ? `<table><tr><th class="l">Pick bowler</th><th>Type</th><th>O</th><th>R</th><th>W</th><th>Rating</th><th></th></tr>${pend.options.slice().sort((x, y) => (E.isBowler(y.p) ? 1 : 0) - (E.isBowler(x.p) ? 1 : 0) || y.p.bowl - x.p.bowl).map(o => `<tr class="${o.ok ? '' : 'mut'}"><td class="l"><label style="color:inherit;margin:0"><input type="radio" name="bw" value="${o.p.id}" ${o.ok ? '' : 'disabled'} ${pend.planned === o.p.id && o.ok ? 'checked' : ''}> ${esc(o.p.name)}${pend.planned === o.p.id ? ' <b class="ok">★ your plan for this over</b>' : ''}</label></td><td>${typeName[o.p.type] || 'part-time'}${o.p.role === 'WK' || o.p.keeper ? ' (keeper)' : ''}</td><td>${o.ov}</td><td>${o.runs}</td><td>${o.wkts}</td><td>${o.p.bowl}</td><td class="l small">${o.ok ? '' : esc(o.why)}</td></tr>`).join('')}</table>` : '<div class="mut small">Bowler chosen automatically.</div>'}
          ${pend.field ? `<h3>Field plan <span class="mut small">(max ${pend.maxOut} outside the circle ${pend.pp ? '- powerplay' : 'now'}${m.fmt.test ? '' : ''})</span></h3><div class="list">${Object.keys(FN).map(k => { const ok = pend.fields.indexOf(k) >= 0; return `<label class="prow ${ok ? '' : 'mut'}" style="margin:0"><input type="radio" name="fl" value="${k}" ${k === pend.curField && ok || (!pend.fields.includes(pend.curField) && k === 'balanced') ? 'checked' : ''} ${ok ? '' : 'disabled'}> <b>${FN[k].name}</b> <span class="small mut">${FN[k].out} out · ${esc(FN[k].desc)}${ok ? '' : ' · not allowed here'}</span></label>`; }).join('')}</div>` : ''}
          ${pend.bowl && pend.keeper ? `<div id="kp" style="display:none;margin-top:8px"><label>🧤 ${esc(pend.keeper.name)} is the keeper. Who keeps wicket while they bowl?</label><select id="kps">${pend.keeper.exp.length ? '' : '<option value="">- choose a keeper -</option>'}${inn.fielders.filter(q => q.id !== pend.keeper.id).sort((a, b) => (pend.keeper.exp.includes(b.id) ? 1 : 0) - (pend.keeper.exp.includes(a.id) ? 1 : 0)).map(q => `<option value="${q.id}">${esc(q.name)}${pend.keeper.exp.includes(q.id) ? ' (has kept before)' : ''}</option>`).join('')}</select></div>` : ''}
          <div class="row" style="margin-top:8px"><button class="pri" id="ov-ok">Confirm over</button><span id="ov-err" class="err"></span></div>`;
        const kpUpd = () => { const b = box.querySelector('[name=bw]:checked'), kp = $('#kp'); if (kp) kp.style.display = b && pend.keeper && b.value === pend.keeper.id ? '' : 'none'; };
        box.querySelectorAll('[name=bw]').forEach(r => r.onchange = kpUpd); kpUpd();
        $('#ov-ok').onclick = () => {
          const bw = box.querySelector('[name=bw]:checked'), fl = box.querySelector('[name=fl]:checked');
          if (pend.bowl && !bw) return $('#ov-err').textContent = 'Choose a bowler.';
          const kps = $('#kps'), err = m.setOver({ bowlerId: bw ? bw.value : null, field: fl ? fl.value : null, keeperId: kps && bw && pend.keeper && bw.value === pend.keeper.id && kps.value ? kps.value : null });
          if (err) return $('#ov-err').textContent = err;
          comm.push({ t: 'Over ' + pend.over + ': ' + (inn.bowl[inn.cur].p.name) + ' to bowl, ' + FN[inn.field].name + ' field.', c: 'o' }); paint();
        };
      } else if (pend.type === 'delivery') {
        const bp = inn.bowl[inn.cur].p;
        box.innerHTML = `<h3>${esc(bp.name)} to bowl: choose the delivery <span class="mut small">(${FN[inn.field].name} field${!m.fmt.test ? ' · short balls this over: ' + pend.bouncers + '/2' : ''})</span></h3>
          <div class="row">${pend.options.map(k => `<button data-d="${k}" ${k === 'bouncer' && !m.fmt.test && pend.bouncers >= 2 ? 'disabled title="Max 2 short balls per over"' : ''}>${DN[k].name}</button>`).join('')}<button id="ao">Auto rest of over</button></div>
          <div class="row small" style="margin-top:8px"><span>Field plan:</span><select id="fsel">${Object.keys(FN).map(k => `<option value="${k}" ${k === inn.field ? 'selected' : ''} ${m.allowedFields(inn).indexOf(k) < 0 ? 'disabled' : ''}>${FN[k].name} (${FN[k].out} out)</option>`).join('')}</select><span id="ferr" class="err"></span><span class="mut">max ${m.maxOutside(inn)} outside the circle now</span></div>`;
        $('#fsel').onchange = e => { const er = m.setField(e.target.value); if (er) { $('#ferr').textContent = er; } else { paint(); } };
        box.querySelectorAll('[data-d]').forEach(b => b.onclick = () => ball({ delivery: b.dataset.d }));
        $('#ao').onclick = () => $('#b2').onclick();
      } else if (pend.type === 'shot') {
        const st = inn.bat[inn.striker];
        box.innerHTML = `<h3>${esc(st.p.name)} (${st.runs} off ${st.balls}): choose your shot intent <span class="mut small">(field: ${FN[inn.field || 'balanced'].name})</span></h3>
          <div class="row">${Object.keys(SN).map(k => `<button data-s="${k}" ${k === 'big' ? 'class="pri"' : ''}>${SN[k].name}</button>`).join('')}<button id="ao">Auto rest of over</button></div>
          <div class="small mut">Defend = safe but slow. Rotate = singles and twos. Attack = boundaries with some risk. Big hit = maximum risk and reward.</div>`;
        box.querySelectorAll('[data-s]').forEach(b => b.onclick = () => ball({ shot: b.dataset.s }));
        $('#ao').onclick = () => $('#b2').onclick();
      }
    }
    function afterStep() { paint(); if (m.finished) { stop(); setTimeout(() => finish(m, o), animating ? 2200 : 400); } }
    function ball(ctl) { if (lift || openAsk) return; if (checkLift()) return; const idx = m.cur.index; const ev = m.step(ctl || { auto: true }); if (ev && ev.kind === 'need') { stop(); paint(); return; } push(ev); const askNB = !!(ev && ev.wicket && ev.newBatterId && !ev.inningsEnd && !m.finished && m.cur && m.cur.bi === 0 && nextBatOn(m)); if (askNB) { const wasAuto = auto; stop(); askNextBatter(m, ev).then(() => { paint(); if (wasAuto) start(); }); }
      if (showG && ev && ev.kind === 'ball') { const tok = ++animating; G.setSpeed(aSpeed); G.play(ev, () => { if (tok === animating) { animating = 0; G.setState(m); } }); } if (m.cur.index !== idx && !m.finished) { comm.push({ t: '— Innings break —', c: 'o' }); if (m.fmt.test === false) stop(); } afterStep(); }
    $('#b1').onclick = () => { stop(); ball(); };
    $('#b2').onclick = () => { stop(); animating = 0; G.skip(); if (m.finished || lift || openAsk || checkLift()) return; const idx = m.cur.index; let g = 0; while (!m.finished && g++ < 40) { const e = m.step({ auto: true }); push(e); if (e.overEnd || m.cur.index !== idx) break; } afterStep(); };
    $('#bsv').onclick = () => {
      if (m.finished) return; stop(); animating = 0;
      const st = S.get(); st.paused = st.paused || [];
      if (!o.fix && o.tournament) { alert('This match belongs to a tournament and can only be paused from the tournament page flow.'); }
      const id = o.pausedId || ('p' + Date.now().toString(36)), inn = m.cur, score = m.teams[inn.bi].name + ' ' + inn.runs + '/' + inn.wkts + ' (' + E.overStr(inn.balls) + ' ov)';
      const rec = { id, date: new Date().toISOString(), title: o.teams[0].name + ' v ' + o.teams[1].name + ' · ' + E.FORMATS[o.format].name + ' · ' + score, tag: o.tag || '', snap: m.snapshot(), ctx: { format: o.format, teams: o.teams.map(t => t.id), tag: o.tag, back: o.back, tournament: o.tournament, women: !!o.women, fix: o.fix || null } };
      st.paused = st.paused.filter(x => x.id !== id); st.paused.unshift(rec); st.paused = st.paused.slice(0, 8); S.save();
      if (S.saveError) { alert('The game could not be saved (browser storage problem). Use Save backup in the top bar.'); return; }
      location.hash = '#home';
    };
    $('#bi').onclick = () => { stop(); animating = 0; G.skip(); if (lift || openAsk) return; const idx = m.cur.index; let g = 0; while (!m.finished && m.cur.index === idx && g++ < 20000) { if (openGate()) return; push(m.step({ auto: true })); } afterStep(); };
    $('#bm').onclick = () => { stop(); animating = 0; G.skip(); if (lift || openAsk) return; let g = 0; while (!m.finished && g++ < 200000) { if (openGate()) return; push(m.step({ auto: true })); } afterStep(); };
    $('#sp').onchange = e => { speed = +e.target.value; aSpeed = speed >= 1800 ? 1 : speed >= 900 ? 2 : 8; if (auto) { stop(); start(); } };
    function start() { if (lift || openAsk) { liftResume = true; fieldBar(); return; } auto = true; clearInterval(timer); timer = setInterval(() => { if (m.finished || !auto) return stop(); if (m.pendingInput()) { stop(); paint(); return; } ball({ auto: true }); }, speed); }
    $('#ba').onclick = start; $('#bp').onclick = stop;
    comm.push({ t: m.log[0], c: 'o' }); paint();
  }

  function cardHTML(card) {
    return card.map((c, i) => `<h3>${esc(c.team)} ${c.so ? '(Super Over)' : c.label ? '(' + esc(c.label) + ')' : ''} ${c.runs}/${c.wkts}${c.declared ? ' dec' : ''} (${E.overStr(c.balls)} ov)</h3>
      <table><tr><th>Batter</th><th class="l">Dismissal</th><th>R</th><th>B</th><th>4s</th><th>6s</th><th>SR</th></tr>
      ${c.bat.map(b => `<tr><td>${esc(b.n)}</td><td class="l mut">${esc(b.o)}</td><td><b>${b.r}</b></td><td>${b.b}</td><td>${b.f}</td><td>${b.s}</td><td>${b.b ? f1(b.r / b.b * 100, 1) : '-'}</td></tr>`).join('')}
      <tr><td>Extras</td><td class="l mut">w ${c.extras.w}, nb ${c.extras.nb}, b ${c.extras.b}, lb ${c.extras.lb}${c.extras.pen ? ', pen ' + c.extras.pen : ''}</td><td><b>${c.extras.w + c.extras.nb + c.extras.b + c.extras.lb + (c.extras.pen || 0)}</b></td><td colspan="4"></td></tr></table>
      ${c.imp && c.imp.length ? `<div class="small ok">⚡ Impact Player: ${c.imp.map(esc).join('; ')}</div>` : ''}
      ${c.dnb.length ? `<div class="small mut">Did not bat: ${c.dnb.map(esc).join(', ')}</div>` : ''}
      <div class="small mut">Fall of wickets: ${c.fow.map(w => `${w.n}-${w.runs} (${esc(w.name)}, ${w.over})`).join(', ') || '-'}</div>
      <table style="margin-top:6px"><tr><th>Bowler</th><th>O</th><th>M</th><th>R</th><th>W</th><th>Econ</th></tr>
      ${c.bowl.map(b => `<tr><td>${esc(b.n)}</td><td>${E.overStr(b.b)}</td><td>${b.m}</td><td>${b.r}</td><td><b>${b.w}</b></td><td>${b.b ? f1(b.r / (b.b / 6)) : '-'}</td></tr>`).join('')}</table>`).join('');
  }

  const AWI = { potm: '🏅', pos: '🏆', mbat: '🏏', sbat: '🏏', mbowl: '🎯', sbowl: '🎯', mfld: '🧤', sfld: '🧤', m6: '💥', s6: '💥', m4: '4️⃣', s4: '4️⃣' };
  /* one-glance summary of the match: a row per innings with the score, rate, boundaries, top batter and best bowler */
  function summaryHTML(card, m) {
    if (!card || !card.length) return '';
    const sn = n => { const p = String(n || '').trim().split(/\s+/); return p.length > 1 ? p.slice(1).join(' ') : p[0] || ''; };
    const rows = card.map((c, i) => {
      const tb = c.bat.slice().sort((a, b) => b.r - a.r || a.b - b.b)[0], bb = c.bowl.slice().sort((a, b) => b.w - a.w || a.r - b.r)[0];
      const ex = c.extras.w + c.extras.nb + c.extras.b + c.extras.lb + (c.extras.pen || 0), f4 = c.bat.reduce((s, b) => s + b.f, 0), s6 = c.bat.reduce((s, b) => s + b.s, 0);
      return `<tr><td class="l"><b>${esc(c.team)}</b>${c.so ? ' <span class="mut small">(Super Over)</span>' : c.label ? ' <span class="mut small">(' + esc(c.label) + ')</span>' : m.fmt.test ? ' <span class="mut small">(inns ' + (card.filter((x, j) => j <= i && x.team === c.team).length) + ')</span>' : ''}</td>
        <td><b>${c.runs}/${c.wkts}${c.declared ? ' d' : ''}</b></td><td>${E.overStr(c.balls)}</td><td>${c.balls ? f1(c.runs / (c.balls / 6)) : '-'}</td><td>${f4}/${s6}</td><td>${ex}</td>
        <td class="l">${tb ? esc(sn(tb.n)) + ' <b>' + tb.r + '</b>' + (tb.o === 'not out' ? '*' : '') + ' (' + tb.b + ')' : '-'}</td><td class="l">${bb ? esc(sn(bb.n)) + ' <b>' + bb.w + '/' + bb.r + '</b>' : '-'}</td></tr>`;
    }).join('');
    const tot = [0, 1].map(i => m.teamTotal(i)), runs = card.reduce((s, c) => s + c.runs, 0), balls = card.reduce((s, c) => s + c.balls, 0), wk = card.reduce((s, c) => s + c.wkts, 0);
    return `<div class="card"><h2>Match summary</h2><div style="font-weight:600;margin-bottom:6px">${esc(m.teams[0].name)} ${tot[0]} · ${esc(m.teams[1].name)} ${tot[1]}</div>
      <div style="overflow-x:auto"><table><tr><th class="l">Innings</th><th>Score</th><th>Overs</th><th>RR</th><th>4s/6s</th><th>Extras</th><th class="l">Top batter</th><th class="l">Best bowler</th></tr>${rows}
      <tr><td class="l mut">Match total</td><td><b>${runs}/${wk}</b></td><td>${E.overStr(balls)}</td><td>${balls ? f1(runs / (balls / 6)) : '-'}</td><td colspan="4"></td></tr></table></div>
      <div class="small mut" style="margin-top:6px">${esc(m.result || '')}</div></div>`;
  }
  function dayHTML(m) {
    const rows = m.dayReport(); if (!rows.length) return '';
    const rain = rows.some(r => r.lost);
    return `<div class="card"><h2>Day by day</h2><table class="tbl" style="width:100%"><thead><tr><th style="text-align:left">Day</th><th>Overs bowled</th><th>Runs</th><th>Wkts</th><th style="text-align:left">Weather</th></tr></thead><tbody>${rows.map(r => `<tr><td style="text-align:left"><b>Day ${r.day}</b>${r.live && !m.finished ? ' <span class="mut small">(today)</span>' : ''}</td><td>${r.overs}</td><td>${r.runs}</td><td>${r.wkts}</td><td style="text-align:left">${r.lost ? '🌧️ <b>' + r.lost + ' overs lost</b> to rain / bad light' : '<span class="mut">☀️ full day</span>'}</td></tr>`).join('')}</tbody></table>${rain ? `<div class="small mut" style="margin-top:6px">Total lost to weather so far: ${rows.reduce((s, r) => s + r.lost, 0)} overs.</div>` : ''}</div>`;
  }
  /* after a wicket in the user's innings: show who comes in next and let the user send in someone else from the team */
  function askNextBatter(m, ev) {
    return new Promise(res => {
      const inn = m.cur, nb = inn && inn.bat[ev.newBatterId]; if (!inn || !nb || nb.state !== 'in' || nb.balls > 0) return res();
      const rest = inn.order.slice(inn.next - 1).filter(p => inn.bat[p.id].state === 'dnb' || p.id === ev.newBatterId);
      const wrap = document.createElement('div'); wrap.id = 'nbmodal'; wrap.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.6);z-index:50;display:flex;align-items:center;justify-content:center;padding:12px';
      wrap.innerHTML = `<div class="card" style="max-width:520px;width:100%;max-height:90vh;overflow:auto"><h2>Wicket! ${esc(ev.outName || (inn.bat[ev.outId] && inn.bat[ev.outId].p.name) || '')} is out</h2>
        <div>Next batter in: <b>${esc(nb.p.name)}</b> <span class="mut small">(${nb.p.role} · bat ${nb.p.bat})</span></div>
        <div class="small mut" style="margin:6px 0">Send in someone else from your team if you want (a night-watchman, a hitter, an all-rounder):</div>
        <div class="list">${rest.map((p, i) => `<label class="prow" style="margin:0;cursor:pointer"><input type="radio" name="nbp" value="${p.id}" ${p.id === ev.newBatterId ? 'checked' : ''}> <span class="nm">${esc(p.name)}${i === 0 ? ' <span class="mut small">(next in order)</span>' : ''}</span><span class="tag ${p.role}">${p.role}</span><span class="rt">Bat ${p.bat}${p.bowl >= 40 ? ' · Bowl ' + p.bowl : ''}</span></label>`).join('')}</div>
        <label style="color:var(--txt);margin-top:8px;display:block"><input type="checkbox" id="nbask" checked> Ask me after every wicket <span class="mut small">(unticking stops it for this innings only)</span></label>
        <div class="row" style="margin-top:8px"><button class="pri" id="nbgo">Send in</button><span id="nberr" class="err"></span></div></div>`;
      document.body.appendChild(wrap);
      wrap.querySelector('#nbgo').onclick = () => {
        const v = (wrap.querySelector('input[name="nbp"]:checked') || {}).value, er = v ? m.swapIncoming(ev, v) : null; if (er) return wrap.querySelector('#nberr').textContent = er;
        if (!wrap.querySelector('#nbask').checked) { m.noAskBat = m.noAskBat || {}; m.noAskBat[m.cur.index] = true; } wrap.remove(); res(true);
      };
    });
  }
  /* after the 15th over: the bowling side picks who bowls overs 17-20 (any bowler within their quota, never two overs in a row) */
  function askDeathPlan(m) {
    return new Promise(res => {
      const inn = m.cur, f = m.fmt, N = E.deathN(f), first = f.overs - N + 1, opts = m.bowlerOptions ? inn.fielders.slice() : [];
      if (!inn || !opts.length) return res();
      const used = p => (inn.bowl[p.id] ? inn.bowl[p.id].balls : 0), cur = (m.death && m.death[0]) || [];
      const sel = i => `<select data-dp="${i}"><option value="">Auto</option>${opts.slice().sort((a, b) => b.bowl - a.bowl).map(p => { const left = f.maxBowler - used(p) / 6; return `<option value="${p.id}" ${cur[i] === p.id ? 'selected' : ''} ${left < 1 ? 'disabled' : ''}>${esc(p.name)} (${E.isBowler(p) ? (typeName[p.type] || '') + ' ' + p.bowl : p.role === 'WK' ? 'keeper, part-time' : 'part-time'}, ${E.overStr(used(p))} ov bowled${left < 1 ? ', quota used' : ''})</option>`; }).join('')}</select>`;
      const wrap = document.createElement('div'); wrap.id = 'dpmodal'; wrap.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.6);z-index:50;display:flex;align-items:center;justify-content:center;padding:12px';
      wrap.innerHTML = `<div class="card" style="max-width:560px;width:100%;max-height:90vh;overflow:auto"><h2>🎯 ${f.overs - N - 1} overs done: plan the last ${N} overs</h2>
        <div class="small mut" style="margin-bottom:6px">${esc(m.teams[inn.bi].name)} ${inn.runs}/${inn.wkts} after ${E.overStr(inn.balls)} overs. Choose who bowls overs ${first} to ${f.overs}. Over ${f.overs - N} is picked automatically. Auto = the game chooses. A bowler cannot bowl two overs in a row or beyond their quota; a plan that breaks this is skipped.</div>
        ${Array.from({ length: N }, (_, i) => i).map(i => `<div class="row" style="margin-top:4px"><span style="width:70px"><b>Over ${first + i}</b></span>${sel(i)}</div>`).join('')}
        <div class="row" style="margin-top:10px"><button class="pri" id="dpgo">Confirm</button><button id="dpauto">All auto</button><span id="dperr" class="err"></span></div></div>`;
      document.body.appendChild(wrap);
      /* a bowler can only be picked for as many of these overs as they have left; once used up (or next to the same bowler) they cannot be picked for another slot */
      const sels = [...wrap.querySelectorAll('[data-dp]')], leftOv = p => Math.floor(f.maxBowler - used(p) / 6 + 1e-9);
      const refresh = () => sels.forEach((sl, i) => [...sl.options].forEach(op => {
        if (!op.value) return; const p = opts.find(q => q.id === op.value); if (!p) return;
        const others = sels.filter((x, j) => j !== i && x.value === op.value).length, adj = [sels[i - 1], sels[i + 1]].some(x => x && x.value === op.value);
        op.disabled = sl.value !== op.value && (leftOv(p) - others < 1 || adj);
        op.textContent = op.textContent.replace(/ · \d+ left$/, '') + ' · ' + Math.max(0, leftOv(p) - others - (sl.value === op.value ? 1 : 0)) + ' left';
      }));
      sels.forEach(sl => sl.onchange = refresh); refresh();
      const done = v => { m.death = m.death || [null, null]; m.death[0] = v && v.some(Boolean) ? v : null; wrap.remove(); res(true); };
      wrap.querySelector('#dpauto').onclick = () => done(null);
      wrap.querySelector('#dpgo').onclick = () => { const v = [...wrap.querySelectorAll('[data-dp]')].map(x => x.value || null); for (let i = 0; i < N - 1; i++) if (v[i] && v[i] === v[i + 1]) return wrap.querySelector('#dperr').textContent = 'A bowler cannot bowl two overs in a row.'; const over = opts.find(p => v.filter(x => x === p.id).length > leftOv(p)); if (over) return wrap.querySelector('#dperr').textContent = over.name + ' does not have that many overs left.'; done(v); };
    });
  }
  /* 'Ask me after every wicket' is switched off for one innings only: it is remembered on the match, never for later matches or the whole game */
  const nextBatOn = m => !(m && m.cur && m.noAskBat && m.noAskBat[m.cur.index]);
  function awardsHTML(list, title) {
    if (!list || !list.length) return '';
    return `<div class="card"><h2>${esc(title || 'Match awards')}</h2><div class="list">${list.map(a => `<div class="prow"><span class="nm">${AWI[a.k] || '🏅'} <b>${esc(S.AWARDS[a.k])}</b></span><span>${esc(a.name)} <span class="mut small">${esc(a.team || a.nation || '')}</span></span><span class="rt">${esc(a.d || '')}</span></div>`).join('')}</div></div>`;
  }
  function finish(m, o) {
    if (!m._saved) { m._saved = true; if (!o.practice) S.recordMatch(m, o.tag, o.tournament); if (o.onDone) o.onDone(m); if (o.pausedId) { S.get().paused = (S.get().paused || []).filter(x => x.id !== o.pausedId); S.save(); } }
    const card = S.cardOf(m);
    if (!$('#mx')) return;   // user navigated away; result is already saved
    $('#mx').innerHTML = `<div class="banner">${esc(m.result)}</div>${o.practice ? '<p class="small mut" style="text-align:center">Practice match: not saved to records.</p>' : ''}
      ${summaryHTML(card, m)}
      ${awardsHTML(S.matchAwards(m))}
      ${m.fmt.test ? dayHTML(m) : ''}
      <div class="card"><h2>Scorecard</h2>${cardHTML(card)}</div>
      <div class="row">${o.after ? `<button class="pri" id="aft">${esc(o.after.label)}</button>` : ''}<a href="${o.back || '#home'}"><button>${o.after ? 'Leave' : 'Play another'}</button></a><a href="#records"><button>View records</button></a></div>`;
    if (o.after) $('#aft').onclick = o.after.fn;
  }

  /* ---------- tournaments (each keeps its own records) ---------- */
  const TT = { league: 'League (round robin + play-offs)', groups: 'World Cup style (2 groups + semi-finals + final)', super6: 'Super 6 (13+ teams: 4 groups, top 3 go to two Super 6 groups, then semi-finals + final)', super8: 'Super 8 (12+ teams: 4 groups, top 2 go to two Super 8 groups of 4, then semi-finals + final)', qual8: 'Qualifier round for the final 8 (10+ teams: the top 6 by rating qualify directly, the rest play a qualifier round for the last 2 places, then the final 8 play each other once, the top 4 go to the semi-finals, then the final)', knockout: 'Knockout (single elimination)', series: 'Bilateral series / Championship (2 teams)' };
  const tfmt = (type, cat) => ['T10'].concat(CATFMT[cat]).filter(k => !(E.FORMATS[k].test && (type === 'groups' || type === 'super6' || type === 'super8' || type === 'qual8' || type === 'knockout'))).concat('CUSTOM');
  const TS = { comp: false, pool: { S: true, A: false, U: false }, squad: null, ov: 15, name: '', cat: 'MEN', type: 'league', format: 'T20', teams: null, me: '', n: 3, career: false };
  const stageName = s => ({ L: 'League', S6: 'Super 6', S8: 'Super 8', SF: 'Semi-final', F: 'Final', QF: 'Quarter-final', F8: 'Final 8' }[s] || s);
  const tname = id => (teamById(id) || { name: id }).name;
  /* team ratings (Elo style): start from the strength of the playing squad, then move after every recorded match; used to seed tournaments and shown on #rankings */
  const teamStr = t => { const v = t.players.map(p => p.role === 'BWL' ? p.bowl : p.role === 'AR' ? (p.bat + p.bowl) / 2 + 8 : p.bat).sort((x, y) => y - x).slice(0, 11); return v.length ? v.reduce((x, y) => x + y, 0) / v.length : 0; };
  const baseRating = t => Math.round(1500 + (teamStr(t) - 70) * 30);
  const ratingOf = id => { const e = S.get().elo || {}; if (e[id] != null) return e[id]; const t = teamById(id); return t ? baseRating(t) : 1500; };
  function eloUpdate(m) {
    if (!m || m.winner === undefined || !m.teams || m.teams.length < 2) return; const st = S.get(); st.elo = st.elo || {};
    const a = m.teams[0].id, b = m.teams[1].id; if (!a || !b || a === b) return; const ra = ratingOf(a), rb = ratingOf(b), sa = m.winner == null ? 0.5 : m.winner === 0 ? 1 : 0, ea = 1 / (1 + Math.pow(10, (rb - ra) / 400));
    st.elo[a] = Math.round((ra + 24 * (sa - ea)) * 10) / 10; st.elo[b] = Math.round((rb + 24 * ((1 - sa) - (1 - ea))) * 10) / 10; S.save();
  }
  { const rm = S.recordMatch; S.recordMatch = function (m) { const x = rm.apply(this, arguments); try { eloUpdate(m); } catch (e) { } return x; }; }
  function tournaments() {
    const sub = (location.hash.split('/')[1] || '');
    if (sub === 'new') return tourSetup();
    const T = sub && S.tournament(sub);
    if (T) return tourView(T);
    tourList();
  }
  function tourList() {
    const list = S.get().tournaments;
    view.innerHTML = `<h1>Tournaments</h1><p class="mut">Create any competition (league, World Cup, knockout cup, Test championship or a bilateral series) with the teams you choose. Each tournament keeps its own player stats, team records and scorecards.</p>
      <div class="row" style="margin-bottom:12px"><a href="#tournaments/new"><button class="pri">+ Create tournament</button></a></div>
      ${list.map(T => `<div class="card"><div class="sb"><div><h2>${esc(T.name)}</h2><div class="mut small">${esc(CATS[T.cat || 'MEN'])} · ${esc(TT[T.type])} · ${E.FORMATS[T.format].name} · ${T.teamIds.length} teams · ${T.fixtures.filter(f => f.res).length}/${T.fixtures.length} matches played</div>
        ${T.champion ? `<div class="ok">🏆 Champion: ${esc(tname(T.champion))}</div>` : T.done ? '<div class="ok">Completed</div>' : ''}</div>
        <div class="row"><a href="#tournaments/${T.id}"><button class="pri">Open</button></a><button data-rec="${T.id}">Records</button></div></div></div>`).reverse().join('') || '<div class="card mut">No tournaments yet.</div>'}`;
    view.querySelectorAll('[data-rec]').forEach(b => b.onclick = () => { RC.scope = b.dataset.rec; location.hash = '#records'; });
  }
  /* squad rules per tournament: ICC events 15, Test/WTC up to 18, franchise leagues 15-25, club 11-16, other 12-25 */
  function squadRule(o) {
    const nm = (o.name || '').toLowerCase(), f = E.FORMATS[o.format] || {};
    if (f.size) return { min: f.size, max: 12, label: 'Sixes squad: ' + f.size + ' to 12 players' };
    if (o.cat === 'FRANCHISE' || o.cat === 'WFRANCHISE') return { min: 15, max: 25, label: 'franchise squad: 15 to 25 players' };
    if (o.cat === 'CLUB') return { min: 11, max: 16, label: 'club squad: 11 to 16 players' };
    if (/world cup|champions trophy|world championship|asia cup/.test(nm) && !f.test) return { min: 15, max: 15, label: 'ICC event squad: exactly 15 players' };
    if (f.test) return { min: 13, max: 18, label: 'Test squad: 13 to 18 players' };
    return { min: 12, max: 25, label: 'squad: 12 to 25 players' };
  }
  function squadErrors(team, ids, rule, fmt) {
    const pl = withPool(team, { S: true, A: true, U: true }).players.filter(p => ids.includes(p.id)), errs = [];
    if (pl.length < rule.min || pl.length > rule.max) errs.push('Select ' + (rule.min === rule.max ? 'exactly ' + rule.min : rule.min + ' to ' + rule.max) + ' players (' + pl.length + ' selected).');
    else { const e = E.validateXI(E.autoPickXI(pl, fmt), fmt); if (e.length) errs.push('The squad cannot field a valid XI: ' + e[0]); }
    return errs;
  }
  const autoSquad = (team, rule, fmt) => {
    const first = E.autoPickXI(team.players, fmt), ids = first.map(p => p.id);
    team.players.slice().sort((a, b) => rating(b) - rating(a)).forEach(p => { if (ids.length < rule.max && !ids.includes(p.id)) ids.push(p.id); });
    return ids;
  };
  function tourSetup() {
    const teams = teamList().filter(t => t.players.length >= 11 && t.cat === TS.cat);
    if (!TS.teams) TS.teams = teams.filter(t => t.id.indexOf('DREAM') !== 0).slice(0, 8).map(t => t.id);
    TS.teams = TS.teams.filter(id => teams.some(t => t.id === id));
    const fl = tfmt(TS.type, TS.cat); if (fl.indexOf(TS.format) < 0) TS.format = fl.indexOf('T20') >= 0 ? 'T20' : fl[0];
    if (TS.me && !teams.some(t => t.id === TS.me)) TS.me = '';
    const need = TS.type === 'series' ? 'exactly 2 teams' : TS.type === 'groups' ? 'at least 6 teams' : TS.type === 'super6' ? 'at least 13 teams' : TS.type === 'super8' ? 'at least 12 teams' : TS.type === 'qual8' ? 'at least 10 teams' : TS.type === 'league' ? 'at least 3 teams' : 'at least 2 teams';
    const groups = {}; teams.forEach(t => (groups[t.group] = groups[t.group] || []).push(t));
    view.innerHTML = `<h1>Create a tournament</h1><div class="card"><div class="row">
      <div><label>Name</label><input id="tn" value="${esc(TS.name)}" placeholder="e.g. World Cup 2027"></div>
      <div><label>Category</label><select id="tcat">${catOptions(TS.cat)}</select></div>
      <div><label>Type</label><select id="tt">${Object.entries(TT).map(([k, v]) => `<option value="${k}" ${k === TS.type ? 'selected' : ''}>${v}</option>`).join('')}</select></div>
      <div><label>Format</label><select id="tf">${fmtOpts(TS.format, fl)}</select></div>
      ${TS.format === 'CUSTOM' ? `<div><label>Overs per side (2-50)</label><input id="tov" type="number" min="2" max="50" value="${TS.ov}" style="width:80px"></div>` : ''}
      ${TS.type === 'series' ? `<div><label>Matches (odd)</label><input id="tm" type="number" min="1" max="9" step="2" value="${TS.n}"></div>` : ''}
      <div><label>You play as</label><select id="tme"><option value="">Nobody (simulate everything)</option>${teamOptions(TS.cat, TS.me, t => TS.teams.includes(t.id))}</select></div></div>
      <h3>Teams in the tournament (${need})</h3><div class="row"><button class="sm" id="sa">Select all in category</button><button class="sm" id="sn">Clear</button>
        ${Object.keys(groups).length > 1 ? Object.keys(groups).map((g, i) => `<button class="sm" data-grp="${i}">Only ${esc(g)}</button>`).join('') : ''}</div>
      ${Object.entries(groups).map(([g, ts]) => `<h3 class="mut">${esc(g)}</h3><div class="row">${ts.map(t => `<label style="color:var(--txt)"><input type="checkbox" class="tc" value="${t.id}" ${TS.teams.includes(t.id) ? 'checked' : ''}> ${esc(t.name)}</label>`).join('')}</div>`).join('')}
      <p class="mut small">Teams only play inside their category. Custom teams you add in Teams &amp; Data appear here. Test/4-day matches are available in leagues and series; draws give 1 point each.</p>
      ${(() => {
        if (!TS.me) return '';
        const mt = teamById(TS.me), fm = TS.format === 'CUSTOM' ? E.customKey(TS.ov) : TS.format, rule = squadRule({ name: TS.name, cat: TS.cat, format: fm });
        if (!mt || !E.FORMATS[fm]) return '';
        if (!TS.squad) TS.squad = autoSquad(withPool(mt, TS.pool), rule, fm);
        const pool = withPool(mt, TS.pool).players.slice().sort((a, b) => rating(b) - rating(a));
        return `${poolBoxes(TS.pool, mt)}<h3>Your squad: ${esc(mt.name)} <span class="mut small">(${esc(rule.label)})</span></h3>
          <div class="row"><span id="sqc" class="${TS.squad.length >= rule.min && TS.squad.length <= rule.max ? 'ok' : 'err'}">${TS.squad.length} selected</span><button class="sm" id="sqa">Auto-pick best ${rule.max}</button><button class="sm" id="sqx">Clear</button>
          <span class="mut small">${pool.length} players available. You pick your XI from this squad for every match.</span></div>
          <div class="list" style="max-height:260px;overflow:auto;margin-top:6px">${pool.map(p => `<label class="prow" style="color:var(--txt);cursor:pointer"><span class="nm"><input type="checkbox" class="sqp" value="${p.id}" ${TS.squad.includes(p.id) ? 'checked' : ''}> ${esc(p.name)}${p.keeper && p.role !== 'WK' ? ' (keeps)' : ''}${p.pool ? ' <span class="mut small">(' + (p.pool === 'A' ? 'A team' : 'U19') + ')</span>' : ''}</span><span class="tag ${p.role}">${p.role}</span><span class="mut small">${p.bat}/${p.bowl}</span></label>`).join('')}</div>`;
      })()}
      ${(() => { const ok = compOk(); return ok ? `<label style="color:var(--txt);display:block;margin:6px 0"><input type="checkbox" id="tcomp" ${TS.comp ? 'checked' : ''}> Also run the A-team matches alongside (each main match is played together with the same match between the A teams, e.g. India A v Australia A; same format, auto-played, with its own table and records)</label>` : ''; })()}
      <label style="color:var(--txt)"><input type="checkbox" id="tcar" ${TS.career ? 'checked' : ''}> Also count these matches in the main career player/team records (off = kept only in this tournament)</label>
      <div style="margin-top:10px"><button class="pri" id="tgo">Create tournament</button> <a href="#tournaments"><button>Cancel</button></a></div><div id="te" class="err"></div></div>`;
    const keep = () => { TS.name = $('#tn').value; TS.type = $('#tt').value; TS.me = $('#tme').value; TS.format = $('#tf').value; if ($('#tov')) TS.ov = +E.customKey($('#tov').value).slice(1); TS.me = $('#tme').value; if ($('#tm')) TS.n = +$('#tm').value || 3; TS.career = $('#tcar').checked; TS.comp = !!($('#tcomp') && $('#tcomp').checked); TS.teams = [...document.querySelectorAll('.tc:checked')].map(x => x.value); };
    $('#tt').onchange = () => { keep(); tourSetup(); }; $('#tcar').onchange = keep; if ($('#tcomp')) $('#tcomp').onchange = keep;
    $('#tcat').onchange = () => { keep(); TS.cat = $('#tcat').value; TS.teams = null; TS.me = ''; TS.squad = null; tourSetup(); };
    view.querySelectorAll('[data-grp]').forEach(b => b.onclick = () => { keep(); TS.teams = (Object.values(groups)[+b.dataset.grp]).map(t => t.id); tourSetup(); });
    $('#tn').onchange = keep; $('#tme').onchange = () => { keep(); TS.squad = null; TS.pool = { S: true, A: false, U: false }; tourSetup(); };
    document.querySelectorAll('.pbx').forEach(b => b.onchange = () => { keep(); poolRead(TS.pool); const ids = new Set(withPool(teamById(TS.me), TS.pool).players.map(p => p.id)); TS.squad = null; tourSetup(); });
    const sqKeep = () => { TS.squad = [...document.querySelectorAll('.sqp:checked')].map(x => x.value); const c = $('#sqc'); if (c) c.textContent = TS.squad.length + ' selected'; };
    document.querySelectorAll('.sqp').forEach(c => c.onchange = sqKeep);
    if ($('#sqa')) { $('#sqa').onclick = () => { keep(); TS.squad = null; tourSetup(); }; $('#sqx').onclick = () => { keep(); TS.squad = []; tourSetup(); }; }
    $('#tf').onchange = () => { keep(); TS.squad = null; tourSetup(); }; if ($('#tov')) $('#tov').onchange = () => { keep(); TS.squad = null; };
    document.querySelectorAll('.tc').forEach(c => c.onchange = keep);
    $('#sa').onclick = () => { keep(); TS.teams = teams.filter(t => t.id.indexOf('DREAM') !== 0 && !t.gen).map(t => t.id); tourSetup(); };
    $('#sn').onclick = () => { keep(); TS.teams = []; tourSetup(); };
    $('#tgo').onclick = () => {
      keep(); const n = TS.teams.length, err = m => $('#te').textContent = m;
      if (!TS.name.trim()) return err('Give the tournament a name.');
      if (TS.type === 'series' && n !== 2) return err('A series needs exactly 2 teams.');
      if (TS.type === 'groups' && n < 6) return err('World Cup style needs at least 6 teams.');
      if (TS.type === 'super8' && n < 12) return err('Super 8 needs at least 12 teams (4 groups, top 2 of each go through).');
      if (TS.type === 'qual8' && n < 10) return err('The qualifier round needs at least 10 teams (6 qualify directly by rating, at least 4 play the qualifier round).');
      if (TS.type === 'super6' && n < 13) return err('Super 6 needs more than 12 teams (4 groups, top 3 of each go through).');
      if (TS.type === 'league' && n < 3) return err('A league needs at least 3 teams.');
      if (n < 2) return err('Pick at least 2 teams.');
      if (/^TEST/.test(TS.format) && TS.teams.some(id => (teamById(id) || {}).assoc)) return err('Associate nations, A teams and Under-19 teams do not play Tests: untick them (or pick a limited-overs format).');
      if (TS.me && !TS.teams.includes(TS.me)) return err('"You play as" team must be in the tournament.');
      const fmK = TS.format === 'CUSTOM' ? E.customKey(TS.ov) : TS.format;
      if (TS.me) { const se = squadErrors(teamById(TS.me), TS.squad || [], squadRule({ name: TS.name, cat: TS.cat, format: fmK }), fmK); if (se.length) return err(se[0]); }
      const T = Object.assign(S.cont(), { id: 'T' + Date.now(), cat: TS.cat, n: TS.n, career: TS.career, name: TS.name.trim(), type: TS.type, format: TS.format === 'CUSTOM' ? E.customKey(TS.ov) : TS.format, teamIds: TS.teams.slice(), me: TS.me || null, squad: TS.me ? TS.squad.slice() : null, fixtures: [], champion: null, done: false, created: Date.now(), pending: [], groups: null });
      buildFixtures(T);
      S.get().tournaments.push(T);
      if (TS.comp && compOk()) {   // companion A-team tournament, same format and type, played in step with this one
        const C = Object.assign(S.cont(), { id: T.id + 'A', cat: T.cat, n: T.n, career: false, name: T.name + ' · A teams', type: T.type, format: T.format, teamIds: T.teamIds.map(id => id + '_A'), me: null, squad: null, fixtures: [], champion: null, done: false, created: Date.now(), pending: [], groups: null, parent: T.id });
        buildFixtures(C); T.companion = C.id; S.get().tournaments.push(C);
      }
      S.save(); TS.name = ''; TS.teams = null; TS.squad = null; TS.comp = false; location.hash = '#tournaments/' + T.id;
    };
  }
  function rr(ids, group) {
    const arr = ids.slice(), fx = []; if (arr.length % 2) arr.push(null);
    const n = arr.length;
    for (let r = 0; r < n - 1; r++) { for (let i = 0; i < n / 2; i++) { const a = arr[i], b = arr[n - 1 - i]; if (a && b) fx.push({ a, b, stage: 'L', group: group || null, res: null }); } arr.splice(1, 0, arr.pop()); }
    return fx;
  }
  const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const roundName = n => n === 2 ? 'F' : n === 4 ? 'SF' : n === 8 ? 'QF' : 'R' + n;
  function koRound(T, ids) {   // pair a round; odd teams get byes handled by caller
    const p = []; for (let i = 0; i + 1 < ids.length; i += 2) p.push({ a: ids[i], b: ids[i + 1], stage: roundName(ids.length), res: null }); return p;
  }
  /* the A-team companion is offered for series and leagues of national sides that all have an A team */
  function compOk() {
    if (!(TS.cat === 'MEN' || TS.cat === 'WOMEN') || !(TS.type === 'series' || TS.type === 'league') || !TS.teams || TS.teams.length < 2) return false;
    const ids = new Set(teamList().map(t => t.id));
    return TS.teams.every(id => ids.has(id + '_A') && !(teamById(id) || {}).gen);
  }
  /* play the companion's matches in step with the main tournament: one A-team match for every main match, and the rest once the main event is over */
  function syncCompanion(T) {
    if (!T.companion) return; const C = S.get().tournaments.find(x => x.id === T.companion); if (!C || C.done) return;
    const played = x => x.fixtures.filter(f => f.res).length; let g = 0;
    while ((played(C) < played(T) || T.done) && g++ < 400) { const n = C.fixtures.find(f => !f.res); if (!n) break; simFixture(C, n); advance(C); }
    S.save();
  }
  function buildFixtures(T) {
    if (T.type === 'league') T.fixtures = rr(T.teamIds);
    else if (T.type === 'groups') { const s = shuffle(T.teamIds); T.groups = { A: [], B: [] }; s.forEach((id, i) => T.groups[i % 2 ? 'B' : 'A'].push(id)); T.fixtures = rr(T.groups.A, 'A').concat(rr(T.groups.B, 'B')); }
    else if (T.type === 'qual8') {   // the top 6 by rating qualify directly; everyone else plays the qualifier round (2 groups, snake-seeded by rating, group winners take the last 2 places)
      const sorted = T.teamIds.slice().sort((x, y) => ratingOf(y) - ratingOf(x)); T.direct = sorted.slice(0, 6); T.ratings = {}; sorted.forEach(id => T.ratings[id] = Math.round(ratingOf(id)));
      T.groups = { A: [], B: [] }; sorted.slice(6).forEach((id, i) => T.groups[[0, 1, 1, 0][i % 4] ? 'B' : 'A'].push(id)); T.fixtures = rr(T.groups.A, 'A').concat(rr(T.groups.B, 'B'));
    }
    else if (T.type === 'super6' || T.type === 'super8') { const s = shuffle(T.teamIds); T.groups = { A: [], B: [], C: [], D: [] }; const K = ['A', 'B', 'C', 'D']; s.forEach((id, i) => T.groups[K[i % 4]].push(id)); T.fixtures = [].concat(...K.map(k => rr(T.groups[k], k))); }
    else if (T.type === 'knockout') {
      const s = shuffle(T.teamIds); let p = 1; while (p < s.length) p *= 2;
      const byes = p - s.length; T.pending = s.slice(0, byes);
      const rest = s.slice(byes); T.fixtures = rest.length ? koRound(T, rest).map(f => Object.assign(f, { stage: 'R' + p })) : []; if (!T.fixtures.length) advance(T);
    } else { const [a, b] = T.teamIds; T.fixtures = []; for (let i = 0; i < (T.n || 3); i++) T.fixtures.push(i % 2 ? { a: b, b: a, stage: 'Match ' + (i + 1), res: null } : { a, b, stage: 'Match ' + (i + 1), res: null }); }
  }
  function standings(T, ids, group, stage) {
    const t = {};
    ids.forEach(id => t[id] = { id, p: 0, w: 0, l: 0, d: 0, pts: 0, rf: 0, bf: 0, ra: 0, ba: 0 });
    T.fixtures.filter(f => f.stage === (stage || 'L') && f.res && (!group || f.group === group)).forEach(f => {
      const r = f.res, A = t[f.a], B = t[f.b]; A.p++; B.p++;
      if (r.winner === f.a) { A.w++; A.pts += 2; B.l++; } else if (r.winner === f.b) { B.w++; B.pts += 2; A.l++; } else { A.d++; B.d++; A.pts++; B.pts++; }
      A.rf += r.a.runs; A.bf += r.a.balls; A.ra += r.b.runs; A.ba += r.b.balls; B.rf += r.b.runs; B.bf += r.b.balls; B.ra += r.a.runs; B.ba += r.a.balls;
    });
    Object.values(t).forEach(x => x.nrr = (x.bf ? x.rf / (x.bf / 6) : 0) - (x.ba ? x.ra / (x.ba / 6) : 0));
    return Object.values(t).sort((a, b) => b.pts - a.pts || b.w - a.w || b.nrr - a.nrr);
  }
  function advance(T) {
    const fx = T.fixtures, done = s => fx.filter(f => f.stage === s);
    if (fx.some(f => !f.res)) return;
    const win = f => f.res.winner || f.a;
    if (T.type === 'series') {
      const w = {}; fx.forEach(f => { if (f.res.winner) w[f.res.winner] = (w[f.res.winner] || 0) + 1; });
      const [a, b] = T.teamIds, wa = w[a] || 0, wb = w[b] || 0;
      T.champion = wa === wb ? null : wa > wb ? a : b; T.done = true; T.summary = tname(a) + ' ' + wa + ' - ' + wb + ' ' + tname(b); return;
    }
    if (T.type === 'knockout') {
      const last = fx.length ? fx[fx.length - 1].stage : null;
      const lastRound = fx.filter(f => f.stage === last);
      const winners = (last && fx.length ? lastRound.map(win) : []).concat(T.pending || []); T.pending = [];
      if (winners.length === 1) { T.champion = winners[0]; T.done = true; return; }
      const next = koRound(T, winners); next.forEach(f => f.stage = roundName(winners.length)); fx.push(...next); return;
    }
    if (T.type === 'qual8') {
      if (done('F').length) { T.champion = win(done('F')[0]); T.done = true; return; }
      if (done('SF').length === 2) { const [a, b] = done('SF'); fx.push({ a: win(a), b: win(b), stage: 'F', res: null }); return; }
      if (done('QF').length === 4) { const q = done('QF').map(win); fx.push({ a: q[0], b: q[1], stage: 'SF', res: null }, { a: q[2], b: q[3], stage: 'SF', res: null }); return; }   // tournaments started before the Final 8 round was added
      if (done('F8').length) { const t4 = standings(T, T.final8, 'Z', 'F8').slice(0, 4).map(x => x.id); fx.push({ a: t4[0], b: t4[3], stage: 'SF', res: null }, { a: t4[1], b: t4[2], stage: 'SF', res: null }); return; }
      // the qualifier groups are finished: the final 8 (6 direct + the 2 group winners) play each other once, and the top 4 go through
      const A = standings(T, T.groups.A, 'A')[0].id, B = standings(T, T.groups.B, 'B')[0].id, qs = [A, B].sort((x, y) => (T.ratings[y] || 0) - (T.ratings[x] || 0));
      T.final8 = T.direct.concat(qs);
      rr(T.final8, 'Z').forEach(f => { f.stage = 'F8'; fx.push(f); }); return;
    }
    if (T.type === 'super6' || T.type === 'super8') {
      const SS = T.type === 'super6' ? 'S6' : 'S8', topN = T.type === 'super6' ? 3 : 2;
      if (done('F').length) { T.champion = win(done('F')[0]); T.done = true; return; }
      if (done('SF').length === 2) { const [a, b] = done('SF'); fx.push({ a: win(a), b: win(b), stage: 'F', res: null }); return; }
      if (done(SS).length) {
        const X = standings(T, T.super6.X, 'X', SS).map(x => x.id), Y = standings(T, T.super6.Y, 'Y', SS).map(x => x.id);
        fx.push({ a: X[0], b: Y[1], stage: 'SF', res: null }, { a: Y[0], b: X[1], stage: 'SF', res: null }); return;
      }
      const topK = k => standings(T, T.groups[k], k).slice(0, topN).map(x => x.id);
      T.super6 = { X: topK('A').concat(topK('B')), Y: topK('C').concat(topK('D')) };
      ['X', 'Y'].forEach(k => rr(T.super6[k], k).forEach(f => { f.stage = SS; fx.push(f); })); return;
    }
    // league / groups: play-offs
    if (done('F').length) { T.champion = win(done('F')[0]); T.done = true; return; }
    if (done('SF').length === 2) { const [a, b] = done('SF'); fx.push({ a: win(a), b: win(b), stage: 'F', res: null }); return; }
    if (T.type === 'league') {
      const tb = standings(T, T.teamIds).map(x => x.id);
      if (tb.length >= 4) fx.push({ a: tb[0], b: tb[3], stage: 'SF', res: null }, { a: tb[1], b: tb[2], stage: 'SF', res: null });
      else fx.push({ a: tb[0], b: tb[1], stage: 'F', res: null });
    } else {
      const A = standings(T, T.groups.A, 'A').map(x => x.id), B = standings(T, T.groups.B, 'B').map(x => x.id);
      fx.push({ a: A[0], b: B[1], stage: 'SF', res: null }, { a: B[0], b: A[1], stage: 'SF', res: null });
    }
  }
  /* the saved scorecard of a played fixture (found by id; older fixtures by teams and stage) */
  function fxMatch(T, f) {
    const ms = T.matches || []; if (f.res && f.res.mid) { const x = ms.find(m => m.id === f.res.mid); if (x) return x; }
    const A = tname(f.a), B = tname(f.b), st = stageName(f.stage); return ms.slice().reverse().find(m => m.teams.includes(A) && m.teams.includes(B) && String(m.tag).includes(st)) || null;
  }
  function tourView(T) {
    if (T.done && !T.awards) { S.grantSeries(T); S.save(); }
    const next = T.fixtures.find(f => !f.res), mine = next && T.me && (next.a === T.me || next.b === T.me);
    const test = E.FORMATS[T.format].test;
    const table = (title, ids, group, stage) => `<div class="card"><h2>${title}</h2><table><tr><th>#</th><th class="l">Team</th><th>P</th><th>W</th><th>L</th>${test ? '<th>D</th>' : '<th>NRR</th>'}<th>Pts</th></tr>
      ${standings(T, ids, group, stage).map((x, i) => `<tr class="${x.id === T.me ? 'me' : ''}"><td>${i + 1}</td><td class="l">${esc(tname(x.id))}</td><td>${x.p}</td><td>${x.w}</td><td>${x.l}</td>${test ? '<td>' + x.d + '</td>' : '<td>' + (x.nrr >= 0 ? '+' : '') + f1(x.nrr) + '</td>'}<td><b>${x.pts}</b></td></tr>`).join('')}</table></div>`;
    const tables = T.type === 'league' ? table('Points table', T.teamIds) : T.type === 'groups' ? table('Group A', T.groups.A, 'A') + table('Group B', T.groups.B, 'B') : T.type === 'qual8' ? `<div class="card"><h2>Qualified directly (top 6 by rating)</h2><table><tr><th>#</th><th class="l">Team</th><th>Rating</th></tr>${(T.direct || []).map((id, i) => `<tr class="${id === T.me ? 'me' : ''}"><td>${i + 1}</td><td class="l">${esc(tname(id))}</td><td>${(T.ratings || {})[id] || ''}</td></tr>`).join('')}</table><div class="small mut" style="margin-top:6px">The winners of the two qualifier groups take the last 2 of the final 8. The final 8 then play each other once and the top 4 go to the semi-finals.${T.final8 ? ' Final 8: ' + T.final8.map(id => esc(tname(id))).join(', ') + '.' : ''}</div></div>` + (T.final8 ? table('Final 8 round (top 4 go to the semi-finals)', T.final8, 'Z', 'F8') : '') + table('Qualifier round · group A', T.groups.A, 'A') + table('Qualifier round · group B', T.groups.B, 'B') : T.type === 'super6' || T.type === 'super8' ? (T.super6 ? ['X', 'Y'].map(k => table((T.type === 'super6' ? 'Super 6' : 'Super 8') + ' · Group ' + k, T.super6[k], k, T.type === 'super6' ? 'S6' : 'S8')).join('') : '') + ['A', 'B', 'C', 'D'].map(k => table('Group ' + k, T.groups[k], k)).join('') : '';
    view.innerHTML = `<h1>${esc(T.name)} <span class="tag">${E.FORMATS[T.format].name}</span></h1><div class="mut small">${esc(TT[T.type])} · Records of this tournament are stored separately${T.career ? ' (also counted in career records)' : ''}.${T.companion ? ' A-team companion: <a href="#tournaments/' + T.companion + '">open it</a> (played in step with this one).' : ''}${T.parent ? ' Played alongside <a href="#tournaments/' + T.parent + '">' + esc((S.tournament(T.parent) || {}).name || 'the main tournament') + '</a>.' : ''}</div>
      ${T.done ? `<div class="banner">${T.champion ? '🏆 ' + esc(tname(T.champion)) + (T.type === 'series' ? ' win the series (' + esc(T.summary) + ')' : ' are the champions!') : 'Series drawn (' + esc(T.summary) + ')'}</div>` : ''}
      ${T.done && T.awards && T.awards.length ? awardsHTML(T.awards, 'Tournament awards') : ''}
      <div class="card"><div class="row">${next ? `<span>Next: <b>${esc(tname(next.a))} v ${esc(tname(next.b))}</b> <span class="tag">${esc(stageName(next.stage))}${next.group ? ' · Group ' + next.group : ''}</span></span>
        <button class="pri" id="ln">${mine ? 'Play my match' : 'Sim this match'}</button>${mine ? '<button id="lpl">Play as a player</button>' : ''}${T.me ? '<button id="lme">Sim to my next match</button>' : ''}<button id="lall">Sim all remaining</button>` : ''}
        <button id="lrec">Records</button><a href="#tournaments"><button>All tournaments</button></a><button class="dng" id="ldel">Delete</button></div></div>
      <div class="grid g2"><div>${tables || '<div class="card"><h2>Format</h2><div class="mut">' + esc(TT[T.type]) + '</div></div>'}</div>
      <div class="card"><h2>Fixtures &amp; results</h2><div class="list" style="max-height:460px">${T.fixtures.map(f => `<div class="prow ${T.me && (f.a === T.me || f.b === T.me) ? 'hl' : ''}"><span class="tag">${esc(stageName(f.stage))}${f.group ? ' ' + f.group : ''}</span><span class="nm">${esc(tname(f.a))} v ${esc(tname(f.b))}</span><span class="small ${f.res ? '' : 'mut'}">${f.res ? esc(f.res.text) : 'pending'}</span>${f.res && fxMatch(T, f) ? `<button class="sm" data-fx="${T.fixtures.indexOf(f)}">Scorecard</button>` : ''}</div>`).join('')}</div><div id="fxcard"></div></div></div>`;
    view.querySelectorAll('[data-fx]').forEach(b => b.onclick = () => { const f = T.fixtures[+b.dataset.fx], mm = fxMatch(T, f); if (!mm) return; const box = $('#fxcard'); box.innerHTML = `<div class="card" style="margin-top:10px"><div class="sb"><h2>${esc(tname(f.a))} v ${esc(tname(f.b))} · ${esc(stageName(f.stage))}</h2><button class="sm" id="fxx">Close</button></div><div class="banner">${esc(mm.result)}</div>${cardHTML(mm.card)}${mm.aw && awardsHTML ? awardsHTML(mm.aw, 'Match awards') : ''}</div>`; $('#fxx').onclick = () => { box.innerHTML = ''; }; box.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); });
    $('#lrec').onclick = () => { RC.scope = T.id; location.hash = '#records'; };
    $('#ldel').onclick = () => { if (confirm('Delete this tournament' + (T.companion ? ' and its A-team companion' : '') + ' and their records?')) { S.get().tournaments = S.get().tournaments.filter(x => x.id !== T.id && x.id !== T.companion); S.save(); location.hash = '#tournaments'; } };
    if (!next) return;
    const simOne = f => { simFixture(T, f); advance(T); syncCompanion(T); S.save(); };
    if (mine) $('#lpl').onclick = () => playAsPlayer(T, next);
    $('#ln').onclick = () => mine ? playMine(T, next) : (simOne(next), tourView(T));
    if (T.me) $('#lme').onclick = () => { let g = 0; while (g++ < 800) { const n = T.fixtures.find(f => !f.res); if (!n || n.a === T.me || n.b === T.me) break; simOne(n); } tourView(T); };
    $('#lall').onclick = () => { let g = 0; while (g++ < 800) { const n = T.fixtures.find(f => !f.res); if (!n) break; simOne(n); } tourView(T); };
  }
  function sideOf(m, idx) {
    const inns = m.innings.filter(x => !x.superOver && x.bi === idx);
    if (m.fmt.test) return { runs: inns.reduce((s, i) => s + i.runs, 0), balls: inns.reduce((s, i) => s + i.balls, 0) };
    const q = m.fmt.overs * 6, inn = inns[0]; return { runs: inn.runs, balls: inn.wkts >= 10 ? q : inn.balls };
  }
  function runMatchAuto(T, f) {
    const A = teamById(f.a), B = teamById(f.b), fmt = T.format;
    const sqOf = t => t.id === T.me && T.squad && T.squad.length ? Object.assign({}, t, { players: withPool(t, { S: true, A: true, U: true }).players.filter(p => T.squad.includes(p.id)) }) : t;
    const xiFor = t => { const tt = sqOf(t), s = savedXI(tt, fmt); return t.id === T.me && s.length === XN(fmt) && !E.validateXI(s, fmt).length && s.every(p => tt.players.some(q => q.id === p.id)) ? s : aiXI(tt, fmt); };
    const xa = xiFor(A), xb = xiFor(B), m = new E.Match(Object.assign({ format: fmt, teamA: teamLite(A), teamB: teamLite(B), xiA: xa, xiB: xb, pitch: ['balanced', 'flat', 'green', 'dusty'][Math.floor(Math.random() * 4)], women: !!A.women }, impactOpts([A, B], [xa, xb], fmt, false)));
    m.doToss(0, Math.random() < 0.5 ? 'heads' : 'tails'); m.start(m.chooseAI(m.tossWinner)); m.playAll(); return m;
  }
  function simFixture(T, f) {
    const m = runMatchAuto(T, f); S.recordMatch(m, T.name + ' · ' + stageName(f.stage), T.id); const mid0 = T.matches && T.matches[0] ? T.matches[0].id : null;
    const w = m.winner == null ? null : [f.a, f.b][m.winner];
    f.res = { winner: w, text: (w ? tname(w) + ' won' : m.result.indexOf('drawn') >= 0 ? 'Drawn' : 'Tied') + ' · ' + m.result, a: sideOf(m, 0), b: sideOf(m, 1), mid: mid0 }; S.save();
  }
  /* the Player game inside a tournament: pick one of your players (or the whole team) and play his innings and overs yourself; the rest is simulated and the result counts for the tournament */
  function playAsPlayer(T, f) {
    const meT = teamById(T.me), oppId = f.a === T.me ? f.b : f.a, opp = teamById(oppId), meFirst = f.a === T.me, FK = T.format;
    const sqT = T.squad && T.squad.length ? Object.assign({}, meT, { players: withPool(meT, { S: true, A: true, U: true }).players.filter(p => T.squad.includes(p.id)) }) : meT;
    view.innerHTML = `<h1>${esc(meT.name)} v ${esc(opp.name)} <span class="tag">${esc(stageName(f.stage))}</span> <span class="tag">Play as a player</span></h1>
      <div class="card"><div class="row"><div><label>Play as</label><select id="ppl"><option value="ALL">Whole team (you control every batter and bowler)</option>${sqT.players.slice().sort((a, b) => rating(b) - rating(a)).map(p => `<option value="${p.id}">${esc(p.name)} · ${p.role} · Bat ${p.bat} · Bowl ${p.bowl}</option>`).join('')}</select></div>
      <button class="pri" id="ppgo">Start</button><a href="#tournaments/${T.id}"><button>Back</button></a></div><div id="pperr" class="err"></div></div>`;
    $('#ppgo').onclick = () => {
      const all = $('#ppl').value === 'ALL', focus = all ? { id: null, name: meT.name + ' (whole team)', role: 'BAT', all: true } : sqT.players.find(p => p.id === $('#ppl').value);
      let xi = aiXI(sqT, FK);
      if (!all && !xi.some(p => p.id === focus.id)) { const cand = xi.slice().sort((a, b) => rating(a) - rating(b)); let ok = null; for (const cc of cand) { const t = xi.map(p => p === cc ? focus : p); if (!E.validateXI(t, FK).length) { ok = t; break; } } if (!ok) return $('#pperr').textContent = 'Could not fit this player into a valid XI.'; xi = ok; }
      const oxi = aiXI(opp, FK), m = new E.Match(Object.assign({ format: FK, teamA: teamLite(meT), teamB: teamLite(opp), xiA: xi, xiB: oxi, capA: defaultCaptain(meT, xi, FK), capB: defaultCaptain(opp, oxi, FK), pitch: ['balanced', 'flat', 'green', 'dusty'][Math.floor(Math.random() * 4)], women: !!meT.women, focus: { id: focus.id, all, bat: true, bowl: true } }, impactOpts([meT, opp], [xi, oxi], FK, true)));
      arcadeLive(m, { format: FK, practice: null, tag: T.name + ' · ' + stageName(f.stage), tournament: T.id, back: '#tournaments/' + T.id, teams: [meT, opp], fix: { tid: T.id, idx: T.fixtures.indexOf(f), meFirst, oppId },
        onDone: mm => {
          const ids = [T.me, oppId], w = mm.winner == null ? null : ids[mm.winner], me = sideOf(mm, 0), op = sideOf(mm, 1);
          f.res = { winner: w, text: (w ? tname(w) + ' won' : mm.result.indexOf('drawn') >= 0 ? 'Drawn' : 'Tied') + ' · ' + mm.result, a: meFirst ? me : op, b: meFirst ? op : me, mid: T.matches && T.matches[0] ? T.matches[0].id : null };
          advance(T); syncCompanion(T); S.save();
        }, after: { label: 'Back to tournament', fn: () => { location.hash = '#tournaments/' + T.id; route(); } } }, focus);
    };
  }
  function playMine(T, f) {
    const meT = teamById(T.me), oppId = f.a === T.me ? f.b : f.a, opp = teamById(oppId), meFirst = f.a === T.me;
    view.innerHTML = `<h1>${esc(meT.name)} v ${esc(opp.name)} <span class="tag">${esc(stageName(f.stage))}</span></h1><div id="pk"></div>`;
    const sqT = T.squad && T.squad.length ? Object.assign({}, meT, { players: withPool(meT, { S: true, A: true, U: true }).players.filter(p => T.squad.includes(p.id)) }) : meT;
    picker($('#pk'), { team: sqT, fmt: T.format, title: 'Your XI (from your tournament squad of ' + sqT.players.length + ')', onStart: (xi, cap, opening, death) => {
      const oxi = aiXI(opp, T.format);
      openMatch({ opening, death, format: T.format, women: !!meT.women, pitch: ['balanced', 'flat', 'green', 'dusty'][Math.floor(Math.random() * 4)], teams: [meT, opp], xis: [xi, oxi], caps: [cap, defaultCaptain(opp, oxi, T.format)], tag: T.name + ' · ' + stageName(f.stage), tournament: T.id, back: '#tournaments/' + T.id,
        fix: { tid: T.id, idx: T.fixtures.indexOf(f), meFirst, oppId }, onDone: fixtureDone(T, f, meFirst, oppId), after: { label: 'Back to tournament', fn: () => { location.hash = '#tournaments/' + T.id; route(); } } });
    } });
  }

  /* ---------- players ---------- */
  const PL = { cat: 'ALL', scope: 'EVERY', fmt: 'ALL', nation: 'ALL', role: 'ALL', q: '', sort: 'rating', view: 'stats', style: 'ALL', arm: 'ALL', hand: 'ALL' };
  /* short style codes as on scorecards: lhb/rhb = batting hand; rf/lf fast, rm/lm medium, rs/ls spin (right-arm / left-arm) */
  const roleTag = p => `<span class="tag ${p.role}" ${p.keeper && p.role !== 'WK' ? 'title="Also keeps wicket"' : ''}>${p.role}${p.keeper && p.role !== 'WK' ? '/WK' : ''}</span>`;
  const bType = p => p.type || 'm';                 // everyone has a bowling style: players who do not bowl are listed as part-time right-arm medium
  const realBowler = p => !!p.type && p.bowl >= 25;
  const styleName = p => (isLeftArm(p) ? 'left-arm ' : 'right-arm ') + typeName[bType(p)].toLowerCase() + (realBowler(p) ? '' : ' (part-time)');
  const styleTag = p => `<span class="mut small" title="${isLeft(p) ? 'Left-hand bat' : 'Right-hand bat'}, ${styleName(p)}"><b>${isLeft(p) ? 'lhb' : 'rhb'}</b> · <b${realBowler(p) ? '' : ' style="font-weight:400;font-style:italic"'}>${(isLeftArm(p) ? 'l' : 'r') + bType(p)}</b></span>`;
  function players() {
    const ns = allTeams().filter(t => PL.cat === 'ALL' || t.cat === PL.cat), agg = {}; S.aggregate(PL.fmt, PL.scope).forEach(a => agg[a.id] = a);
    if (PL.nation !== 'ALL' && !ns.some(t => t.id === PL.nation)) PL.nation = 'ALL';
    const seen = new Set();
    let list = ns.filter(t => PL.nation === 'ALL' || t.id === PL.nation).flatMap(n => n.players).filter(p => !seen.has(p.id) && seen.add(p.id)).filter(p => (PL.style === 'ALL' || (realBowler(p) && p.type === PL.style)) && (PL.arm === 'ALL' || (realBowler(p) && (isLeftArm(p) ? 'L' : 'R') === PL.arm)) && (PL.hand === 'ALL' || (isLeft(p) ? 'L' : 'R') === PL.hand)).filter(p => (PL.role === 'ALL' || p.role === PL.role || PL.role === 'BAT' || (PL.role === 'BWL' && p.role === 'AR')) && p.name.toLowerCase().includes(PL.q.toLowerCase()));
    const ag = p => agg[p.id] || {};   // stats view: most runs (most wickets for bowlers) first, then rating; ratings view: best rating first
    list.sort((a, b) => PL.sort === 'name' ? a.name.localeCompare(b.name) : PL.view === 'ratings' ? (PL.role === 'BWL' ? b.bowl - a.bowl : PL.role === 'BAT' ? b.bat - a.bat : rating(b) - rating(a)) || b.bat - a.bat : PL.role === 'BWL' ? (ag(b).w || 0) - (ag(a).w || 0) || b.bowl - a.bowl : (ag(b).runs || 0) - (ag(a).runs || 0) || (PL.role === 'BAT' ? b.bat - a.bat : rating(b) - rating(a)));
    view.innerHTML = `<h1>Players &amp; records</h1><div id="prof"></div><div class="card"><div class="tabs"><button class="${PL.view === 'stats' ? 'on' : ''}" data-pv="stats">📊 Stats</button><button class="${PL.view === 'ratings' ? 'on' : ''}" data-pv="ratings">⭐ Ratings</button></div>${PL.view === 'stats' ? fmtTabs(PL.fmt) : ''}<div class="row">
      <input id="q" placeholder="Search" value="${esc(PL.q)}">
      <select id="pc"><option value="ALL">All categories</option>${catOptions(PL.cat)}</select>
      <select id="n"><option value="ALL">All teams</option>${ns.map(n => `<option value="${n.id}" ${n.id === PL.nation ? 'selected' : ''}>${esc(n.name)}</option>`).join('')}</select>
      <select id="r">${['ALL', 'BAT', 'WK', 'AR', 'BWL'].map(r => `<option ${r === PL.role ? 'selected' : ''}>${r}</option>`).join('')}</select>
      ${PL.view === 'stats' ? `<select id="f" title="Match type"><option value="ALL">All match types</option>${fmtKeys().map(k => `<option value="${k}" ${k === PL.fmt ? 'selected' : ''}>${E.FORMATS[k] ? E.FORMATS[k].name : k}</option>`).join('')}</select>` : ''}
      <select id="bs" title="Bowling style"><option value="ALL">Any bowling style</option>${[['f', 'Fast'], ['m', 'Medium'], ['s', 'Spin']].map(x => `<option value="${x[0]}" ${PL.style === x[0] ? 'selected' : ''}>${x[1]} bowlers</option>`).join('')}</select>
      <select id="ba" title="Bowling arm"><option value="ALL">Any bowling arm</option><option value="L" ${PL.arm === 'L' ? 'selected' : ''}>Left-arm bowlers</option><option value="R" ${PL.arm === 'R' ? 'selected' : ''}>Right-arm bowlers</option></select>
      <select id="bh" title="Batting hand"><option value="ALL">Any batting hand</option><option value="L" ${PL.hand === 'L' ? 'selected' : ''}>Left-hand batters</option><option value="R" ${PL.hand === 'R' ? 'selected' : ''}>Right-hand batters</option></select>
      ${PL.view === 'stats' ? scopeSelect(PL.scope, 'sc', true) + '<span class="mut small">Stats come from matches played in this game.</span>' : '<span class="mut small">Ratings are out of 100 (game ratings, not official).</span>'}</div>
      <div class="small mut" style="margin-top:8px"><b>Key:</b> <b>rhb</b> right-hand bat · <b>lhb</b> left-hand bat · <b>rf</b> right-arm fast · <b>lf</b> left-arm fast · <b>rm</b> right-arm medium · <b>lm</b> left-arm medium · <b>rs</b> right-arm spin · <b>ls</b> left-arm spin. <i>Italic</i> = part-time (not a regular bowler). Bat rating and Bowl rating are out of 100; a dash means the player does not bowl.</div>${(() => { const any = PL.view === 'ratings' || Object.values(agg).some(a => a.m > 0); if (any) return ''; const all = S.aggregate('ALL', PL.scope).some(a => a.m > 0); return `<div class="small" style="margin-top:8px;color:#e8b04a">${all && PL.fmt !== 'ALL' ? 'No ' + esc(E.FORMATS[PL.fmt] ? E.FORMATS[PL.fmt].name : PL.fmt) + ' matches here. Set the format to "All formats" to see the runs.' : 'No player stats recorded for this selection yet.'}</div>`; })()}</div>
      <div class="card">${PL.view === 'ratings' ? `<table><tr><th>#</th><th>Player</th><th>Nat</th><th>Role</th><th title="Batting rating out of 100">Bat rating</th><th title="Bowling rating out of 100. A dash means the player does not bowl">Bowl rating</th><th title="Overall rating for the player's role">Overall</th><th>Batting hand</th><th>Bowling style</th></tr>
      ${list.slice(0, 300).map((p, i) => `<tr><td>${i + 1}</td><td><a href="#players" data-pid="${p.id}">${esc(p.name)}</a></td><td>${esc(p.nation)}</td><td>${roleTag(p)}</td><td><b>${p.bat}</b></td><td>${p.bowl < 10 ? '<span class="mut" title="Does not bowl">-</span>' : '<b>' + p.bowl + '</b>'}</td><td><b>${rating(p)}</b></td><td>${isLeft(p) ? 'Left hand' : 'Right hand'}</td><td>${styleName(p)}</td></tr>`).join('')}` : `<table><tr><th>Player</th><th>Nat</th><th>Role</th><th title="Matches played">Mat</th><th title="Innings batted">Inn</th><th>Runs</th><th>Avg</th><th>SR</th><th>HS</th><th>100/50</th><th>Wkts</th><th>BBI</th><th>Econ</th><th>Ct</th></tr>
      ${list.slice(0, 300).map(p => { const a = agg[p.id] || {}; return `<tr><td><a href="#players" data-pid="${p.id}">${esc(p.name)}</a> ${styleTag(p)}</td><td>${esc(p.nation)}</td><td>${roleTag(p)}</td>
        <td>${a.m || 0}</td><td>${a.inn || 0}</td><td>${a.runs || 0}</td><td>${f1(a.avg)}</td><td>${f1(a.sr, 1)}</td><td>${a.inn ? a.hs + (a.hsNo ? '*' : '') : '-'}</td><td>${a.hun || 0}/${a.fif || 0}</td><td>${a.w || 0}</td><td>${a.w ? a.bbW + '/' + a.bbR : '-'}</td><td>${f1(a.econ)}</td><td>${(a.c || 0) + (a.st || 0)}</td></tr>`; }).join('')}`}</table></div>`;
    const bind = (id, k) => $(id).onchange = e => { PL[k] = e.target.value; players(); };
    view.querySelectorAll('[data-pid]').forEach(a => a.onclick = e => { e.preventDefault(); profile(allTeams().flatMap(n => n.players).find(p => p.id === a.dataset.pid)); });
    view.querySelectorAll('[data-pv]').forEach(b => b.onclick = () => { PL.view = b.dataset.pv; players(); }); bind('#pc', 'cat'); bind('#n', 'nation'); bind('#r', 'role'); view.querySelectorAll('[data-ft]').forEach(b => b.onclick = () => { PL.fmt = b.dataset.ft; players(); }); if ($('#f')) bind('#f', 'fmt'); bind('#bs', 'style'); bind('#ba', 'arm'); bind('#bh', 'hand'); if ($('#sc')) $('#sc').onchange = e => { PL.scope = e.target.value; PL.fmt = 'ALL'; players(); };
    $('#q').oninput = e => { PL.q = e.target.value; const p = e.target.selectionStart; players(); const i = $('#q'); i.focus(); i.setSelectionRange(p, p); };
  }

  function profAwards(p) {
    const aw = S.awardsFor(p.id); if (!aw.length) return '<div class="small mut">No awards yet. Win Player of the Match or a tournament award to see it here.</div>';
    const cnt = {}; aw.forEach(a => cnt[a.k] = (cnt[a.k] || 0) + 1);
    return `<h3>Awards (${aw.length})</h3><div class="row" style="gap:6px;flex-wrap:wrap">${Object.keys(S.AWARDS).filter(k => cnt[k]).map(k => `<span class="tag" title="${esc(S.AWARDS[k])}">${AWI[k] || '🏅'} ${esc(S.AWARDS[k])} × ${cnt[k]}</span>`).join('')}</div>
      <details style="margin-top:6px"><summary class="small mut">Award history</summary><div class="list" style="max-height:220px">${aw.slice(0, 60).map(a => `<div class="prow small"><span class="nm">${AWI[a.k] || '🏅'} ${esc(S.AWARDS[a.k])}</span><span class="mut">${esc(a.tag)} · ${esc(a.fmt)}</span><span class="rt">${esc(a.d || '')}</span></div>`).join('')}</div></details>`;
  }
  function profile(p) {
    const cats = S.categories(p.id);
    $('#prof').innerHTML = `<div class="card"><div class="sb"><h2>${esc(p.name)} <span class="tag ${p.role}">${p.role}</span> <span class="mut small">${esc(p.nation)} · ${isLeft(p) ? 'Left-hand' : 'Right-hand'} bat · Bat rating ${p.bat} · Bowl rating ${p.bowl} · ${styleName(p)}${p.role === 'WK' || p.keeper ? ' · keeper' : ''}</span></h2><button class="sm" id="pclose">Close</button></div>
      ${profAwards(p)}
      <p class="mut small">Records by category: your main career (friendly matches) and each tournament are kept separately.</p>
      <table><tr><th class="l">Category</th><th>M</th><th>Inn</th><th>Runs</th><th>HS</th><th>Avg</th><th>SR</th><th>100/50</th><th>Wkts</th><th>BBI</th><th>Bowl avg</th><th>Econ</th><th>5W</th><th>Ct/St</th></tr>
      ${cats.map(c => { const a = c.a; return `<tr><td class="l">${esc(c.label)}</td><td>${a.m}</td><td>${a.inn}</td><td>${a.runs}</td><td>${a.inn ? a.hs + (a.hsNo ? '*' : '') : '-'}</td><td>${f1(a.avg)}</td><td>${f1(a.sr, 1)}</td><td>${a.hun}/${a.fif}</td><td>${a.w}</td><td>${a.w ? a.bbW + '/' + a.bbR : '-'}</td><td>${f1(a.bavg)}</td><td>${f1(a.econ)}</td><td>${a.five}</td><td>${a.c}/${a.st}</td></tr>`; }).join('') || '<tr><td class="l mut" colspan="14">No matches played yet.</td></tr>'}</table></div>`;
    $('#pclose').onclick = () => $('#prof').innerHTML = '';
    $('#prof').scrollIntoView();
  }

  /* ---------- records ---------- */
  const RC = { fmt: 'ALL', scope: 'EVERY' };
  function scopeSelect(cur, id, every) { return `<select id="${id}">${every ? `<option value="EVERY" ${cur === 'EVERY' ? 'selected' : ''}>All matches (friendlies + every tournament)</option>` : ''}<option value="ALL" ${cur === 'ALL' ? 'selected' : ''}>Main career records (friendlies)</option>${S.get().tournaments.map(t => `<option value="${t.id}" ${t.id === cur ? 'selected' : ''}>🏆 ${esc(t.name)}</option>`).join('')}</select>`; }
  function records() {
    if (RC.scope !== 'ALL' && RC.scope !== 'EVERY' && !S.tournament(RC.scope)) RC.scope = 'EVERY';
    const agg = S.aggregate(RC.fmt, RC.scope), cs = RC.scope === 'EVERY' ? [S.get()].concat(S.get().tournaments.filter(t => !t.career)) : [S.containerOf(RC.scope)];   // 'EVERY' = friendlies + every tournament kept separate
    const st = { teams: {}, matches: [].concat(...cs.map(c => c.matches || [])).sort((a, b) => (b.date || 0) > (a.date || 0) ? 1 : -1) };
    const top = (arr, key, n, filt, dir) => arr.filter(filt || (a => true)).sort((a, b) => dir === 'asc' ? a[key] - b[key] : b[key] - a[key]).slice(0, n || 8);
    const board = (title, rows, cols) => `<div class="card"><h2>${title}</h2><table><tr><th>Player</th>${cols.map(c => `<th>${c[0]}</th>`).join('')}</tr>
      ${rows.map(r => `<tr><td>${esc(r.name)} <span class="mut small">${esc(r.nation)}</span></td>${cols.map(c => `<td>${c[1](r)}</td>`).join('')}</tr>`).join('') || '<tr><td class="mut">No data yet</td></tr>'}</table></div>`;
    const tm = []; cs.forEach(C => Object.keys(C.teams || {}).forEach(id => { const t = C.teams[id]; Object.keys(t.f).forEach(f => { if (RC.fmt === 'ALL' || f === RC.fmt) { const r = t.f[f]; let x = tm.find(y => y.id === id); if (!x) tm.push(x = { id, name: t.name, p: 0, w: 0, l: 0, t: 0, d: 0, hi: 0, lo: null }); x.p += r.p; x.w += r.w; x.l += r.l; x.t += r.t; x.d += r.d; x.hi = Math.max(x.hi, r.hi); if (r.lo != null && (x.lo == null || r.lo < x.lo)) x.lo = r.lo; } }); }));
    tm.sort((a, b) => b.w - a.w);
    view.innerHTML = `<h1>Records</h1><div class="row" style="margin-bottom:8px"><label style="margin:0">Competition</label>${scopeSelect(RC.scope, 'rsc', true)}</div><div class="tabs">${['ALL'].concat(fmtKeys()).map(f => `<button class="${f === RC.fmt ? 'on' : ''}" data-f="${f}">${f === 'ALL' ? 'All formats' : E.FORMATS[f].name}</button>`).join('')}</div>
      <div class="grid g2">
      ${board('Most runs', top(agg, 'runs', 8, a => a.runs > 0), [['Inn', r => r.inn], ['Runs', r => '<b>' + r.runs + '</b>'], ['Avg', r => f1(r.avg)], ['SR', r => f1(r.sr, 1)]])}
      ${board('Highest scores', top(agg, 'hs', 8, a => a.hs > 0), [['HS', r => '<b>' + r.hs + (r.hsNo ? '*' : '') + '</b>']])}
      ${board('Most wickets', top(agg, 'w', 8, a => a.w > 0), [['Inn', r => r.bi], ['Wkts', r => '<b>' + r.w + '</b>'], ['Avg', r => f1(r.bavg)], ['Econ', r => f1(r.econ)]])}
      ${board('Best bowling (innings)', agg.filter(a => a.bbW > 0).sort((a, b) => b.bbW - a.bbW || a.bbR - b.bbR).slice(0, 8), [['BBI', r => '<b>' + r.bbW + '/' + r.bbR + '</b>']])}
      ${board('Best batting average (min 5 inn)', top(agg, 'avg', 8, a => a.inn >= 5 && a.avg != null), [['Avg', r => '<b>' + f1(r.avg) + '</b>'], ['Runs', r => r.runs]])}
      ${board('Best strike rate (min 100 balls)', top(agg, 'sr', 8, a => a.balls >= 100), [['SR', r => '<b>' + f1(r.sr, 1) + '</b>'], ['Runs', r => r.runs]])}
      ${board('Most sixes', top(agg, 's6', 8, a => a.s6 > 0), [['6s', r => '<b>' + r.s6 + '</b>'], ['4s', r => r.f4]])}
      ${board('Most centuries / fifties', agg.filter(a => a.hun + a.fif > 0).sort((a, b) => b.hun - a.hun || b.fif - a.fif).slice(0, 8), [['100s', r => '<b>' + r.hun + '</b>'], ['50s', r => r.fif]])}
      ${board('Best economy (min 60 balls)', top(agg, 'econ', 8, a => a.bb >= 60 && a.econ != null, 'asc'), [['Econ', r => '<b>' + f1(r.econ) + '</b>'], ['Wkts', r => r.w]])}
      ${board('Most dismissals/catches', top(agg.map(a => Object.assign({}, a, { fld: a.c + a.st + a.ro })), 'fld', 8, a => a.fld > 0), [['Ct', r => r.c], ['St', r => r.st], ['RO', r => r.ro]])}
      </div>
      <div class="card"><h2>Team records</h2><table><tr><th>Team</th><th>P</th><th>W</th><th>L</th><th>T</th><th>D</th><th>Win %</th><th>Highest</th><th>Lowest (all out)</th></tr>
      ${tm.map(t => `<tr><td>${esc(t.name)}</td><td>${t.p}</td><td>${t.w}</td><td>${t.l}</td><td>${t.t}</td><td>${t.d}</td><td>${t.p ? Math.round(t.w / t.p * 100) + '%' : '-'}</td><td>${t.hi}</td><td>${t.lo == null ? '-' : t.lo}</td></tr>`).join('') || '<tr><td class="mut">No matches yet</td></tr>'}</table></div>
      ${ratingsCard('rkc')}${playerRankCard('prkc')}
      <div class="card"><h2>Player records (everyone who has played)</h2><input id="rpq" placeholder="Search a player or team" value="${esc(RC.pq || '')}" style="width:100%;max-width:320px">
      <div class="list" style="max-height:420px;margin-top:8px"><table><tr><th class="l">Player</th><th>Inn</th><th>Runs</th><th>HS</th><th>Avg</th><th>SR</th><th>100/50</th><th>Wkts</th><th>BBI</th><th>Econ</th></tr>
      ${agg.filter(a => (a.inn > 0 || a.w > 0 || a.bb > 0) && (!RC.pq || (a.name + ' ' + a.nation).toLowerCase().includes(RC.pq.toLowerCase()))).sort((a, b) => b.runs - a.runs || b.w - a.w).slice(0, 80).map(a => `<tr><td class="l">${esc(a.name)} <span class="mut small">${esc(a.nation)}</span></td><td>${a.inn}</td><td><b>${a.runs}</b></td><td>${a.hs}${a.hsNo ? '*' : ''}</td><td>${a.avg == null ? '-' : f1(a.avg)}</td><td>${a.balls ? f1(a.sr, 1) : '-'}</td><td>${a.hun}/${a.fif}</td><td>${a.w}</td><td>${a.bbW ? a.bbW + '/' + a.bbR : '-'}</td><td>${a.econ == null ? '-' : f1(a.econ)}</td></tr>`).join('') || '<tr><td class="mut">No player records yet. Play or simulate a match.</td></tr>'}</table></div></div>
      <h2>Match history</h2>${st.matches.filter(m => RC.fmt === 'ALL' || m.format === RC.fmt).slice(0, 40).map(m => `<details><summary><span class="tag">${m.format}</span> <b>${esc(m.teams[0])} v ${esc(m.teams[1])}</b> · ${esc(m.result)} ${m.tag ? '<span class="tag">' + esc(m.tag) + '</span>' : ''} <span class="mut small">${new Date(m.date).toLocaleString()}</span></summary><div>${cardHTML(m.card)}</div></details>`).join('') || '<div class="mut">Play a match to see scorecards here.</div>'}`;
    view.querySelectorAll('[data-f]').forEach(b => b.onclick = () => { RC.fmt = b.dataset.f; records(); });
    $('#rsc').onchange = e => { RC.scope = e.target.value; records(); };
    $('#rkc').onchange = e => { rankings.cat = e.target.value; records(); };
    view.querySelectorAll('[data-prk]').forEach(b => b.onclick = () => { playerRankCard.kind = b.dataset.prk; records(); });
    $('#rpq').oninput = e => { RC.pq = e.target.value; const pos = e.target.selectionStart; records(); const el = $('#rpq'); el.focus(); el.setSelectionRange(pos, pos); };
  }

  /* ---------- team builder: make any kind of side from the whole player pool ---------- */
  const BD = { name: '', kind: 'Emerging team', cat: 'MEN', color: '#22c55e', picked: [], q: '', fc: 'ALL', ft: '', role: '', min: 0, lim: 120 };
  const KINDS = ['Emerging team', 'Rising Stars', 'A team', 'Invitational XI', 'All-star XI', 'Club side', 'Other'];
  function builder() {
    const st = S.get(), seen = new Map();
    teamList().filter(t => t.id.indexOf('DREAM') !== 0 && !t.custom).forEach(t => t.players.forEach(p => { if (!seen.has(p.id)) seen.set(p.id, { p, team: t }); }));
    const all = [...seen.values()];
    const byId = id => (seen.get(id) || {}).p;
    const pickedP = BD.picked.map(byId).filter(Boolean);
    const q = BD.q.trim().toLowerCase();
    const list = all.filter(x => (BD.fc === 'ALL' || x.team.cat === BD.fc) && (!BD.ft || x.team.id === BD.ft) && (!BD.role || x.p.role === BD.role) && rating(x.p) >= BD.min && (!q || x.p.name.toLowerCase().includes(q) || x.team.name.toLowerCase().includes(q)))
      .sort((a, b) => rating(b.p) - rating(a.p));
    const teamsIn = teamList().filter(t => t.id.indexOf('DREAM') !== 0 && !t.custom && (BD.fc === 'ALL' || t.cat === BD.fc));
    const cnt = r => pickedP.filter(p => p.role === r).length, keepers = pickedP.filter(p => p.role === 'WK' || p.keeper).length, bowlers = pickedP.filter(p => p.role === 'BWL' || p.role === 'AR' || p.bowl >= 45).length;
    const ok = pickedP.length >= 11 && keepers >= 1 && bowlers >= 5;
    view.innerHTML = `<h1>Team builder</h1><p class="mut small">The manager's job: choose the kind of team, then pick its players from the full pool (${all.length} players across every category). The finished team appears under "My teams" in Play Match, the Player game and Tournaments. Players are copied, so their stats in this team are tracked separately.</p>
    <div class="grid g2"><div class="card"><h2>1 · The team</h2><div class="row">
        <div><label>Name</label><input id="bn" value="${esc(BD.name)}" placeholder="e.g. India Emerging"></div>
        <div><label>Kind</label><select id="bk">${KINDS.map(k => `<option ${k === BD.kind ? 'selected' : ''}>${k}</option>`).join('')}</select></div>
        <div><label>Appears under</label><select id="bc">${catOptions(BD.cat)}</select></div>
        <div><label>Colour</label><input id="bcol" type="color" value="${BD.color}"></div></div>
      <h2 style="margin-top:12px">3 · Your players (${pickedP.length}) <span class="${ok ? 'ok' : 'err'} small">${ok ? 'ready' : 'needs 11+ players, a keeper and 5 bowlers'}</span></h2>
      <div class="small mut">${cnt('BAT')} batters · ${cnt('WK')} keepers · ${cnt('AR')} all-rounders · ${cnt('BWL')} bowlers</div>
      <div class="list" style="max-height:300px;overflow:auto;margin-top:6px">${pickedP.map((p, i) => `<div class="prow"><span class="nm">${i + 1}. ${esc(p.name)}</span><span class="tag ${p.role}">${p.role}</span><span class="mut small">${p.bat}/${p.bowl}</span><button class="sm dng" data-bx="${p.id}">x</button></div>`).join('') || '<div class="mut">Nobody yet: add players from the list on the right.</div>'}</div>
      <div class="row" style="margin-top:8px"><button class="pri" id="bsave">Save team</button><button id="bclr">Clear players</button></div><div id="be" class="err"></div></div>
    <div class="card"><h2>2 · The player pool</h2><div class="row">
        <div><label>Search</label><input id="bq" value="${esc(BD.q)}" placeholder="name or team"></div>
        <div><label>Category</label><select id="bfc"><option value="ALL">All categories</option>${Object.entries(CATS).map(([k, v]) => `<option value="${k}" ${k === BD.fc ? 'selected' : ''}>${esc(v)}</option>`).join('')}</select></div>
        <div><label>Team</label><select id="bft"><option value="">Any team</option>${teamsIn.map(t => `<option value="${t.id}" ${t.id === BD.ft ? 'selected' : ''}>${esc(t.name)}</option>`).join('')}</select></div>
        <div><label>Role</label><select id="bro"><option value="">Any</option>${['BAT', 'WK', 'AR', 'BWL'].map(x => `<option ${x === BD.role ? 'selected' : ''}>${x}</option>`).join('')}</select></div>
        <div><label>Min rating</label><input id="bmin" type="number" min="0" max="95" value="${BD.min}" style="width:70px"></div></div>
      <div class="small mut" style="margin:6px 0">${list.length} match. <button class="sm" id="btop">Add the top 11 shown</button> Showing the best ${Math.min(list.length, BD.lim)}.</div>
      <div class="list" style="max-height:480px;overflow:auto">${list.slice(0, BD.lim).map(x => `<label class="prow" style="color:var(--txt);cursor:pointer"><span class="nm"><input type="checkbox" class="bp" value="${x.p.id}" ${BD.picked.includes(x.p.id) ? 'checked' : ''}> ${esc(x.p.name)} <span class="mut small">${esc(x.team.name)}</span></span><span class="tag ${x.p.role}">${x.p.role}</span><span class="mut small">${x.p.bat}/${x.p.bowl}</span></label>`).join('')}</div>
      ${list.length > BD.lim ? '<button class="sm" id="bmore">Show 120 more</button>' : ''}</div></div>
    <div class="card"><h2>My built teams</h2>${Object.values(st.custom.nations).filter(n => n.kind).map(n => `<div class="prow"><span class="nm">${esc(n.name)} <span class="mut small">${esc(n.kind)} · ${st.custom.players.filter(p => p.nation === n.id).length} players</span></span><button class="sm dng" data-dn="${n.id}">Delete</button></div>`).join('') || '<div class="mut">None yet.</div>'}</div>`;
    const keep = () => { BD.name = $('#bn').value; BD.kind = $('#bk').value; BD.cat = $('#bc').value; BD.color = $('#bcol').value; };
    $('#bn').onchange = $('#bk').onchange = $('#bc').onchange = $('#bcol').onchange = keep;
    const refilter = () => { keep(); BD.q = $('#bq').value; BD.fc = $('#bfc').value; BD.ft = $('#bft').value; BD.role = $('#bro').value; BD.min = +$('#bmin').value || 0; BD.lim = 120; builder(); };
    ['#bq', '#bfc', '#bro', '#bmin'].forEach(x => $(x).onchange = refilter);
    $('#bfc').onchange = () => { $('#bft').value = ''; refilter(); }; $('#bft').onchange = refilter;
    if ($('#bmore')) $('#bmore').onclick = () => { keep(); BD.lim += 120; builder(); };
    view.querySelectorAll('.bp').forEach(c => c.onchange = () => { keep(); BD.picked = c.checked ? BD.picked.concat(c.value) : BD.picked.filter(x => x !== c.value); builder(); });
    view.querySelectorAll('[data-bx]').forEach(b => b.onclick = () => { keep(); BD.picked = BD.picked.filter(x => x !== b.dataset.bx); builder(); });
    $('#btop').onclick = () => { keep(); list.slice(0, 11).forEach(x => { if (!BD.picked.includes(x.p.id)) BD.picked.push(x.p.id); }); builder(); };
    $('#bclr').onclick = () => { keep(); BD.picked = []; builder(); };
    view.querySelectorAll('[data-dn]').forEach(b => b.onclick = () => { delete st.custom.nations[b.dataset.dn]; st.custom.players = st.custom.players.filter(p => p.nation !== b.dataset.dn); S.save(); builder(); });
    $('#bsave').onclick = () => {
      keep(); const err = m => $('#be').textContent = m;
      if (!BD.name.trim()) return err('Give the team a name.');
      if (!ok) return err('A team needs at least 11 players, a wicket-keeper and 5 bowlers or all-rounders.');
      let n = 1, code; do { code = 'B' + (Date.now() % 100000 + n++).toString(36).toUpperCase(); } while (nations()[code]);
      st.custom.nations[code] = { id: code, name: BD.name.trim(), color: BD.color, cat: BD.cat, kind: BD.kind };
      pickedP.forEach(p => st.custom.players.push({ id: 'C_' + code + '_' + p.id, name: p.name, nation: code, role: p.role, bat: p.bat, bowl: p.bowl, type: p.type || '', keeper: !!p.keeper, left: p.left }));
      S.save(); Object.assign(BD, { name: '', picked: [] }); builder();
    };
  }

  /* ---------- manage ---------- */
  function manage() {
    const st = S.get(), ns = Object.values(nations());
    view.innerHTML = `<h1>Teams &amp; data</h1><div class="grid g2">
      <div class="card" style="grid-column:1/-1"><h2>Team builder</h2><p class="small mut">Build an Emerging, Rising Stars, A, invitational or club side by picking players from every team in the game (all countries, franchises, clubs, A teams and Under-19s).</p><a href="#builder"><button class="pri">Open the team builder</button></a></div>
      <div class="card"><h2>Add a team or nation</h2><div class="row"><div><label>Name</label><input id="nn" placeholder="e.g. Nepal"></div><div><label>Code (3-4 letters)</label><input id="nc" size="5" maxlength="4" placeholder="NEP"></div><div><label>Category</label><select id="ncat">${catOptions('CLUB')}</select></div><div><label>Colour</label><input id="ncol" type="color" value="#3b82f6"></div><button class="pri" id="na">Add nation</button></div><div id="ne" class="err"></div>
        <p class="mut small">A team needs at least 11 players (with a keeper and 5 bowlers) before it can play.</p></div>
      <div class="card"><h2>Add a player</h2><div class="row"><div><label>Nation</label><select id="pn">${Object.entries(CATS).map(([k, v]) => `<optgroup label="${esc(v)}">${ns.filter(n => n.cat === k).map(n => `<option value="${n.id}">${esc(n.name)}</option>`).join('')}</optgroup>`).join('')}</select></div>
        <div><label>Name</label><input id="pname"></div><div><label>Role</label><select id="pro"><option>BAT</option><option>WK</option><option>AR</option><option>BWL</option></select></div>
        <div><label>Bat (0-100)</label><input id="pb" type="number" value="60" min="0" max="100"></div><div><label>Bowl (0-100)</label><input id="pbo" type="number" value="0" min="0" max="100"></div>
        <div><label>Bowling type</label><select id="pty"><option value="">None</option><option value="f">Fast</option><option value="m">Medium</option><option value="s">Spin</option></select></div><button class="pri" id="pa">Add player</button></div><div id="pe" class="err"></div></div></div>
      <div class="card"><h2>Custom players</h2>${st.custom.players.map(p => `<div class="prow"><span class="nm">${esc(p.name)} <span class="mut small">${esc(p.nation)} · ${p.role} · ${p.bat}/${p.bowl}</span></span><button class="sm dng" data-dp="${p.id}">Delete</button></div>`).join('') || '<div class="mut">None yet.</div>'}
        <h3>Custom nations</h3>${Object.values(st.custom.nations).map(n => `<div class="prow"><span class="nm">${esc(n.name)} (${esc(n.id)})</span><button class="sm dng" data-dn="${n.id}">Delete</button></div>`).join('') || '<div class="mut">None yet.</div>'}</div>
      <div class="card"><h2>Save data</h2><div class="row"><button id="ex">Export JSON</button><button id="im">Import JSON</button><button class="dng" id="rs">Reset ALL data</button></div><textarea id="ta" style="width:100%;height:80px;margin-top:8px;background:#0c1711;color:var(--txt);border:1px solid var(--line)" placeholder="Export/import text appears here"></textarea></div>`;
    $('#na').onclick = () => {
      const name = $('#nn').value.trim(), id = $('#nc').value.trim().toUpperCase();
      if (!name || !id) return $('#ne').textContent = 'Enter a name and code.';
      if (nations()[id] || id === 'DREAM') return $('#ne').textContent = 'That code is already used.';
      st.custom.nations[id] = { id, name, color: $('#ncol').value, cat: $('#ncat').value }; S.save(); manage();
    };
    $('#pa').onclick = () => {
      const name = $('#pname').value.trim(); if (!name) return $('#pe').textContent = 'Enter a name.';
      const role = $('#pro').value, type = $('#pty').value, bowl = +$('#pbo').value || 0;
      if ((role === 'BWL' || role === 'AR' || bowl >= 45) && !type) return $('#pe').textContent = 'Choose a bowling type for bowlers.';
      const nat = $('#pn').value, id = 'C_' + nat + '_' + Date.now();
      st.custom.players.push({ id, name, nation: nat, role, bat: Math.min(100, +$('#pb').value || 0), bowl, type }); S.save(); manage();
    };
    view.querySelectorAll('[data-dp]').forEach(b => b.onclick = () => { st.custom.players = st.custom.players.filter(p => p.id !== b.dataset.dp); S.save(); manage(); });
    view.querySelectorAll('[data-dn]').forEach(b => b.onclick = () => { delete st.custom.nations[b.dataset.dn]; st.custom.players = st.custom.players.filter(p => p.nation !== b.dataset.dn); S.save(); manage(); });
    $('#ex').onclick = () => $('#ta').value = S.exportJSON();
    $('#im').onclick = () => { try { S.importJSON($('#ta').value); manage(); } catch (e) { alert('Invalid JSON'); } };
    $('#rs').onclick = () => { if (confirm('Delete all stats, matches, leagues and custom teams?')) { S.reset(); manage(); } };
  }

  /* ---------- saving: automatic in this browser + a backup file you can download and load again ---------- */
  function backupUI() {
    const top = document.querySelector('.top'); if (!top || $('#bk')) return;
    const box = document.createElement('div'); box.id = 'bk'; box.style.cssText = 'margin-left:auto;display:flex;gap:6px;align-items:center;flex-wrap:wrap';
    box.innerHTML = '<button class="sm" id="bkp" title="Switch user or play as a guest"></button><span id="bks" class="small mut"></span><button class="sm" id="bkd" title="Download all your data as one file">💾 Save backup</button><button class="sm" id="bkl" title="Load a backup file (replaces the current data)">📂 Load backup</button><input type="file" id="bkf" accept=".json,application/json" hidden>';
    top.appendChild(box);
    const warn = document.createElement('div'); warn.id = 'bkw'; warn.style.cssText = 'display:none;background:#7f1d1d;color:#fff;padding:8px 14px;text-align:center;font-size:13px'; warn.innerHTML = '⚠ The browser could not save your data (storage full or blocked). <button class="sm" id="bkw2">Download a backup now</button>'; top.after(warn);
    const ago = t => { if (!t) return null; const d = Date.now() - t, m = Math.round(d / 60000); return m < 1 ? 'just now' : m < 60 ? m + ' min ago' : m < 1440 ? Math.round(m / 60) + ' h ago' : Math.round(m / 1440) + ' days ago'; };
    const pi = S.profileInfo(); $('#bkp').innerHTML = (pi.guest ? '👤 Guest' : '👤 ' + esc(pi.name)) + ' ▾';
    const status = () => { const i = S.storageInfo(), pi = S.profileInfo(), has = (S.get().matches || []).length || S.get().tournaments.length, el = $('#bks'); if (!el) return; el.innerHTML = pi.guest ? '<span style="color:#facc15">Guest: nothing is saved. Use Save backup to keep it.</span>' : 'Auto-saved in this browser · ' + (i.bytes / 1048576).toFixed(1) + ' MB · backup file: ' + (i.backup ? '<span class="ok">' + ago(i.backup) + '</span>' : has ? '<span style="color:#facc15">none yet</span>' : 'none'); };
    const download = () => {
      const blob = new Blob([S.exportJSON()], { type: 'application/json' }), a = document.createElement('a'), d = new Date(), p = n => String(n).padStart(2, '0');
      a.href = URL.createObjectURL(blob); a.download = 'cricket-manager-save-' + d.getFullYear() + p(d.getMonth() + 1) + p(d.getDate()) + '-' + p(d.getHours()) + p(d.getMinutes()) + '.json'; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
      S.markBackup(); status();
    };
    $('#bkd').onclick = download; $('#bkw2').onclick = download;
    $('#bkl').onclick = () => $('#bkf').click();
    $('#bkf').onchange = e => {
      const f = e.target.files[0]; if (!f) return; const rd = new FileReader();
      rd.onload = () => { try { const d = JSON.parse(rd.result); if (!d || typeof d !== 'object' || !d.players) throw 0; if (!confirm('Load "' + f.name + '"? This replaces everything currently saved in this browser (records, tournaments, custom teams).')) return; S.importJSON(rd.result); S.markBackup(); alert('Backup loaded.'); location.reload(); } catch (x) { alert('That file is not a Cricket Manager backup.'); } };
      rd.readAsText(f); e.target.value = '';
    };
    S.onSaveError = () => { warn.style.display = 'block'; };
    if (S.saveError) warn.style.display = 'block';
    try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist(); } catch (x) { }   // ask the browser not to clear the data
    status(); setInterval(status, 30000);
    /* users: each has their own saved data in this browser; a guest keeps nothing */
    function profileModal(force) {
      const info = S.profileInfo(), wrap = document.createElement('div'); wrap.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.7);z-index:80;display:flex;align-items:center;justify-content:center;padding:12px';
      wrap.innerHTML = `<div class="card" style="max-width:480px;width:100%;max-height:90vh;overflow:auto"><h2>${force ? 'Welcome to Cricket Manager' : 'Switch user'}</h2>
        <div class="small mut" style="margin-bottom:8px">Play as a <b>user</b> and your records, tournaments and teams are saved under that name in this browser. Play as a <b>guest</b> and nothing is saved when you close or refresh the page (you can still download a backup file).</div>
        ${info.list.map(p => `<div class="prow"><span class="nm"><b>${esc(p.name)}</b>${!info.guest && p.id === info.active ? ' <span class="ok small">(current)</span>' : ''}</span><button class="sm pri" data-u="${p.id}">${!info.guest && p.id === info.active ? 'Continue' : 'Play as ' + esc(p.name)}</button><button class="sm dng" data-del="${p.id}">Delete</button></div>`).join('') || '<div class="mut small">No users yet.</div>'}
        <div class="row" style="margin-top:10px"><input id="pnew" placeholder="New user name" maxlength="24" style="flex:1"><button class="pri" id="pmk">Create user</button></div>
        <div class="row" style="margin-top:8px"><button id="pgu">Play as guest (nothing saved)</button>${force ? '' : '<button id="pcl">Close</button>'}</div></div>`;
      document.body.appendChild(wrap);
      const go = () => location.reload();
      wrap.querySelectorAll('[data-u]').forEach(b => b.onclick = () => { S.switchTo(b.dataset.u); go(); });
      wrap.querySelectorAll('[data-del]').forEach(b => b.onclick = () => { const p = info.list.find(x => x.id === b.dataset.del); if (confirm('Delete user "' + p.name + '" and ALL their saved data in this browser? (Download a backup first if unsure.)')) { S.deleteUser(p.id); wrap.remove(); if (p.id === info.active && !info.guest) { S.switchTo('guest'); go(); } else profileModal(force); } });
      wrap.querySelector('#pmk').onclick = () => { const n = wrap.querySelector('#pnew').value.trim(); if (!n) return wrap.querySelector('#pnew').focus(); S.createUser(n); go(); };
      wrap.querySelector('#pgu').onclick = () => { S.switchTo('guest'); go(); };
      const cl = wrap.querySelector('#pcl'); if (cl) cl.onclick = () => wrap.remove();
    }
    $('#bkp').onclick = () => profileModal(false);
    if (pi.firstRun) profileModal(true);
  }
  backupUI();
  route();
})();
