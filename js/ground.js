/* Visual 2D ground: batters, bowler, keeper and fielders, with a ball-by-ball animation.
   Purely visual: the engine decides every result; this view shows it.
   Coordinates are normalised: (0,0) = centre of the square, ground radius = 1, +x = off side for a right-hander (screen right), -y = towards the bowler's end. */
(function (root) {
  const W = 560, H = 600, CX = W / 2, CY = H / 2 + 10, RX = 250, RY = 262;
  const S = (x, y) => [CX + x * RX, CY + y * RY];                    // normalised -> canvas
  const surname = n => { const p = String(n || '').trim().split(/\s+/); return p.length > 1 ? p[p.length - 1] : p[0] || ''; };

  /* fielding positions [x, y] by field setting (8 fielders + 1 extra = 9 outfield/inner slots, keeper and bowler are placed separately) */
  const FIELDS = {
    attacking: [[0.14, 0.22], [0.3, 0.18], [0.34, 0.14], [0.4, -0.2], [0.2, -0.4], [-0.3, -0.35], [-0.4, 0.1], [0.6, 0.75], [-0.85, -0.45]],
    slips: [[0.14, 0.22], [0.24, 0.2], [0.34, 0.14], [0.44, 0.04], [0.4, -0.2], [-0.3, -0.35], [-0.4, 0.1], [0.6, 0.75], [-0.6, 0.75]],
    ring: [[0.3, 0.18], [0.4, -0.2], [0.2, -0.4], [0, -0.45], [-0.3, -0.35], [-0.4, 0.1], [-0.28, 0.3], [0.9, 0.2], [-0.85, -0.45]],
    balanced: [[0.3, 0.18], [0.4, -0.2], [0.2, -0.4], [-0.3, -0.35], [-0.4, 0.1], [-0.28, 0.3], [0, -0.45], [-0.45, -0.85], [0.85, -0.3]],
    offside: [[0.3, 0.18], [0.4, -0.2], [0.2, -0.4], [0.34, 0.14], [0.45, 0], [-0.4, 0.1], [0.9, 0.2], [0.85, -0.3], [0.45, -0.85]],
    legside: [[0.3, 0.18], [-0.3, -0.35], [-0.4, 0.1], [-0.28, 0.3], [0, -0.45], [0.3, 0.18], [-0.85, -0.45], [-0.9, 0.15], [-0.6, 0.75]],
    spin3: [[0.3, 0.18], [0.4, -0.2], [0.2, -0.4], [-0.3, -0.35], [-0.4, 0.1], [0, -0.45], [-0.45, -0.85], [0.45, -0.85], [-0.85, -0.45]],
    norm3: [[0.3, 0.18], [0.4, -0.2], [0.2, -0.4], [-0.3, -0.35], [-0.4, 0.1], [-0.28, 0.3], [0.6, 0.75], [-0.9, 0.15], [-0.45, -0.85]],
    defensive: [[0.3, 0.18], [0.4, -0.2], [0.2, -0.4], [-0.3, -0.35], [-0.4, 0.1], [0.6, 0.75], [0.85, -0.3], [-0.45, -0.85], [-0.85, -0.45]],
    pace4: [[0.3, 0.18], [0.4, -0.2], [0, -0.45], [-0.3, -0.35], [-0.28, 0.3], [0.6, 0.75], [-0.6, 0.75], [-0.9, 0.15], [-0.45, -0.85]],
    spin4: [[0.3, 0.18], [0.4, -0.2], [0.2, -0.4], [-0.3, -0.35], [-0.4, 0.1], [0.45, -0.85], [-0.45, -0.85], [-0.85, -0.45], [0.85, -0.3]],
    boundary: [[0.3, 0.18], [0.4, -0.2], [-0.3, -0.35], [-0.4, 0.1], [0.6, 0.75], [0.85, -0.3], [0.45, -0.85], [-0.45, -0.85], [-0.85, -0.45]],
    death5: [[0.4, -0.2], [-0.3, -0.35], [0, -0.45], [-0.28, 0.3], [-0.6, 0.75], [0.6, 0.75], [-0.9, 0.15], [-0.45, -0.85], [0.85, -0.3]],
    std5: [[0.3, 0.18], [0.2, -0.4], [-0.3, -0.35], [-0.4, 0.1], [0.6, 0.75], [0.9, 0.2], [0.45, -0.85], [-0.85, -0.45], [-0.6, 0.75]],
    tnew: [[0.1, 0.22], [0.17, 0.21], [0.24, 0.19], [0.31, 0.15], [0.3, -0.1], [0.17, -0.28], [-0.17, -0.28], [-0.3, 0.12], [-0.2, -0.05]],
    tset: [[0.1, 0.22], [0.24, 0.19], [0.32, 0.1], [0.3, -0.1], [0.17, -0.28], [-0.17, -0.28], [-0.3, -0.1], [-0.32, 0.1], [-0.22, 0.3]],
    tspin: [[0.1, 0.22], [0.1, 0.08], [-0.09, 0.11], [-0.06, 0.07], [0.2, 0.0], [0.17, -0.28], [-0.17, -0.28], [-0.3, -0.05], [-0.34, 0.14]],
    tleg: [[0.1, 0.22], [-0.1, 0.22], [-0.1, 0.11], [-0.26, 0.12], [-0.3, -0.1], [-0.17, -0.28], [0.17, -0.28], [0.3, -0.1], [-0.2, 0.3]],
    tatt: [[0.1, 0.22], [0.17, 0.21], [0.24, 0.19], [-0.1, 0.11], [0.1, 0.08], [0.22, 0.0], [0.17, -0.28], [-0.17, -0.28], [0.31, 0.15]],
    sweep: [[0.85, -0.3], [-0.85, -0.45], [0.45, -0.85], [-0.45, -0.85], [0.6, 0.75], [0.4, -0.2], [0.2, -0.4], [-0.3, -0.35], [-0.4, 0.1]],
    prot6: [[0.45, -0.85], [-0.45, -0.85], [0.9, 0.2], [-0.9, 0.15], [0.85, -0.3], [0.2, -0.4], [-0.3, -0.35], [0.4, -0.2], [-0.4, 0.1]],
    nosgl: [[0.3, 0.18], [0.4, -0.2], [0.2, -0.4], [0, -0.45], [-0.3, -0.35], [-0.4, 0.1], [-0.28, 0.3], [0.28, 0.3], [0.15, 0.0]],
    catch1: [[0.14, 0.22], [0.24, 0.2], [0.34, 0.14], [0.12, 0.06], [0.3, -0.1], [0.2, -0.4], [-0.2, -0.35], [-0.12, 0.11], [-0.6, 0.75]],
    shsp: [[0.16, 0.22], [0.12, 0.06], [-0.1, 0.12], [-0.07, 0.08], [0.26, 0.0], [0.2, -0.4], [-0.3, -0.2], [-0.45, -0.85], [0.45, -0.85]],
    shpc: [[0.14, 0.22], [0.24, 0.2], [-0.14, 0.22], [-0.12, 0.11], [0.3, -0.1], [0.2, -0.4], [-0.2, -0.4], [-0.34, 0.12], [0.6, 0.75]],
    mixoff: [[0.14, 0.22], [-0.12, 0.11], [-0.14, 0.22], [0.3, 0.18], [0.4, -0.2], [0.2, -0.4], [0.45, 0.0], [-0.3, -0.35], [-0.9, 0.15]],
    mixleg: [[0.14, 0.22], [0.24, 0.2], [0.34, 0.14], [0.12, 0.06], [-0.85, -0.45], [-0.9, 0.15], [-0.45, -0.85], [0.2, -0.4], [0.4, -0.2]],
    tdef: [[0.14, 0.22], [0.5, 0.02], [0.4, -0.22], [0.2, -0.4], [0.85, -0.3], [0.45, -0.85], [-0.45, -0.85], [-0.85, -0.45], [-0.9, 0.15]]
  };
  /* cricket names for the fielding positions of a plan (right-hand batter: off side is to the right), worked out from where each fielder stands */
  function posNames(key) {
    const pos = FIELDS[key] || FIELDS.balanced;
    const info = pos.map(p => { const l = p[0], f = 0.16 - p[1]; return { l, f, r: Math.hypot(l, f), a: Math.atan2(l, f) * 180 / Math.PI }; });   // f > 0 = towards the bowler, a: +90 = square on the off side
    const names = info.map(x => {
      const A = Math.abs(x.a), off = x.l >= 0, l = Math.abs(x.l), f = x.f;
      if (off && x.r <= 0.55 && f < -0.02 && l <= 0.3) return 'slip';                      // behind the keeper's gloves on the off side
      if (off && x.r <= 0.55 && f < 0.04 && l > 0.28) return 'gully';
      if (!off && x.r <= 0.4 && f < -0.02) return l < 0.2 ? 'leg slip' : 'fine leg';
      if (x.r <= 0.2) {                                        // close in
        if (off) return f < -0.02 ? (l <= 0.27 ? 'slip' : 'gully') : f < 0.1 ? (l < 0.2 ? 'silly point' : 'point') : (l < 0.22 ? 'silly mid-off' : 'short cover');
        return f < -0.02 ? 'leg slip' : f < 0.1 ? (l < 0.08 ? 'bat-pad' : 'short leg') : (l < 0.2 ? 'silly mid-on' : 'short midwicket');
      }
      if (x.r > 0.5) {                                         // deep
        if (A > 105) return off ? 'third man' : (A > 150 ? 'fine leg' : 'deep backward square');
        if (A > 70) return off ? 'deep point' : 'deep square leg';
        if (A > 38) return off ? 'deep cover' : 'deep midwicket';
        return off ? 'long-off' : 'long-on';
      }
      if (A > 135) return off ? 'gully' : 'fine leg';           // mid distance
      if (A > 100) return off ? 'gully' : 'backward square leg';
      if (A > 70) return off ? 'point' : 'square leg';
      if (A > 38) return off ? 'cover' : 'midwicket';
      return off ? 'mid-off' : 'mid-on';
    });
    const sl = info.map((x, i) => ({ i, x })).filter(o => names[o.i] === 'slip').sort((a, b) => a.x.l - b.x.l);
    sl.forEach((o, k) => { names[o.i] = (['1st', '2nd', '3rd', '4th'][k] || '') + ' slip'; });
    return names.map(n => n.trim());
  }
  const hash = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return () => { h ^= h << 13; h ^= h >>> 17; h ^= h << 5; return ((h >>> 0) % 100000) / 100000; }; };

  function create(box) {
    box.innerHTML = '<canvas width="' + W + '" height="' + H + '" style="width:100%;max-width:520px;display:block;margin:0 auto;border-radius:10px;background:#0c1711"></canvas>' +
      '<div class="small mut" id="gnote" style="text-align:center;margin-top:4px"></div>';
    const cv = box.querySelector('canvas'), ctx = cv.getContext('2d'), note = box.querySelector('#gnote');
    const st = { field: 'balanced', fielders: [], keeper: null, bowler: null, striker: null, non: null, flash: null, anim: null, bColor: '#38bdf8', fColor: '#f59e0b', over: '', speed: 1, hand: 1 };
    let raf = 0, onDone = null;

    /* pitch ends in canvas coords */
    const bowlEnd = () => S(0, -0.16), batEnd = () => S(0, 0.16);

    function setState(m) {
      const inn = m.cur; if (!inn) return;
      const fx = m.xi[1 - inn.bi], keeper = fx.find(p => p.role === 'WK') || fx.find(p => p.keeper) || fx[0];
      const bwId = inn.cur || inn.lastBowler, bwP = bwId ? inn.bowl[bwId].p : null;
      const rest = fx.filter(p => p !== keeper && (!bwP || p.id !== bwP.id));
      st.field = inn.field || 'balanced'; st.keeper = keeper; st.bowler = bwP;
      const pos = FIELDS[st.field] || FIELDS.balanced;
      const pnames = posNames(st.field);
      const fi = i => rest.length < 9 ? Math.floor((i + 0.5) * pos.length / rest.length) : i % pos.length;   // few fielders (sixes): spread them round the ground
      st.fielders = rest.slice(0, 9).map((p, i) => ({ pn: pnames[fi(i)], p, x: pos[fi(i)][0], y: pos[fi(i)][1], hx: pos[fi(i)][0], hy: pos[fi(i)][1] }));
      st.striker = inn.bat[inn.striker] && inn.bat[inn.striker].p; st.non = inn.bat[inn.non] && inn.bat[inn.non].p;
      st.bColor = m.teams[inn.bi].color || '#38bdf8'; st.fColor = m.teams[1 - inn.bi].color || '#f59e0b';
      st.over = 'Field: ' + (st.field[0].toUpperCase() + st.field.slice(1));
      if (!st.anim) draw();
    }

    function person(x, y, color, label, opts) {
      opts = opts || {};
      ctx.beginPath(); ctx.arc(x, y, opts.r || 7, 0, 7); ctx.fillStyle = color; ctx.fill();
      ctx.lineWidth = opts.ring ? 2.5 : 1.2; ctx.strokeStyle = opts.ring ? '#fff' : 'rgba(0,0,0,.55)'; ctx.stroke();
      if (label) { ctx.font = (opts.bold ? 'bold ' : '') + '10.5px system-ui,sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = 'rgba(255,255,255,.88)'; ctx.fillText(label, x, y + (opts.below === false ? -11 : 19)); }
    }

    function drawGround() {
      ctx.clearRect(0, 0, W, H);
      // outfield with mowing stripes
      ctx.save(); ctx.beginPath(); ctx.ellipse(CX, CY, RX, RY, 0, 0, 7); ctx.clip();
      for (let i = 0; i < 12; i++) { ctx.fillStyle = i % 2 ? '#1f6b3a' : '#24793f'; ctx.fillRect(0, i * H / 12, W, H / 12 + 1); }
      { const gr = ctx.createRadialGradient(CX, CY, RY * 0.2, CX, CY, RX); gr.addColorStop(0, 'rgba(255,255,255,.07)'); gr.addColorStop(1, 'rgba(0,0,0,.28)'); ctx.fillStyle = gr; ctx.fillRect(0, 0, W, H); }
      ctx.restore();
      for (let i = 0; i < 260; i++) { const a = i * 2.399963, rr = 1.04 + ((i * 7) % 13) / 90, x = CX + Math.cos(a) * RX * rr, y = CY + Math.sin(a) * RY * rr; if (x < 2 || x > W - 2 || y < 2 || y > H - 2) continue; ctx.fillStyle = 'hsl(' + ((i * 47) % 360) + ',55%,' + (38 + (i % 4) * 7) + '%)'; ctx.fillRect(x - 2, y - 2, 4, 4); }
      ctx.beginPath(); ctx.ellipse(CX, CY, RX, RY, 0, 0, 7); ctx.lineWidth = 4; ctx.strokeStyle = '#f4f4f0'; ctx.stroke();       // boundary rope
      ctx.beginPath(); ctx.ellipse(CX, CY, RX * 0.55, RY * 0.55, 0, 0, 7); ctx.setLineDash([6, 6]); ctx.lineWidth = 1.2; ctx.strokeStyle = 'rgba(255,255,255,.45)'; ctx.stroke(); ctx.setLineDash([]); // 30-yard circle
      // pitch
      const [px, py] = S(0, 0); ctx.fillStyle = '#c9b27c'; ctx.fillRect(px - 17, py - 0.2 * RY - 8, 34, 0.4 * RY + 16);
      ctx.strokeStyle = 'rgba(255,255,255,.7)'; ctx.lineWidth = 1.5;
      [bowlEnd(), batEnd()].forEach(([x, y], i) => { ctx.beginPath(); ctx.moveTo(x - 17, y + (i ? 11 : -11)); ctx.lineTo(x + 17, y + (i ? 11 : -11)); ctx.stroke(); });
      // stumps
      [bowlEnd(), batEnd()].forEach(([x, y], i) => { ctx.fillStyle = st.flash && st.flash.stumps && i === 1 ? '#ef4444' : '#f5f0dc'; for (let k = -1; k <= 1; k++) ctx.fillRect(x + k * 4 - 1, y + (i ? 14 : -18), 2, 5); });
    }

    function draw(extra) {
      drawGround();
      const keeperPos = S(0, 0.34);
      st.fielders.forEach(f => { const [x, y] = f.cx != null ? [f.cx, f.cy] : S(f.x, f.y); person(x, y, st.fColor, surname(f.p.name)); if (f.pn) { ctx.font = '8.5px system-ui,sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = '#fcd34d'; ctx.fillText(f.pn, x, y + 29); } });
      if (st.keeper) person(keeperPos[0], keeperPos[1], st.fColor, surname(st.keeper.name) + ' (wk)', { r: 7 });
      const a = st.anim, bw = bowlEnd(), bt = batEnd();
      // bowler
      if (st.bowler) { const bp = a && a.bowlerPos ? a.bowlerPos : [bw[0] + 18, bw[1] - 34]; person(bp[0], bp[1], st.fColor, surname(st.bowler.name), { bold: true, ring: true, r: 8 }); }
      // batters
      const sx = a && a.strikerPos ? a.strikerPos : [bt[0] - 12, bt[1] + 4], nx = a && a.nonPos ? a.nonPos : [bw[0] + 12, bw[1] - 2];
      if (st.striker) person(sx[0], sx[1], st.bColor, surname(st.striker.name), { bold: true, ring: true, r: 8 });
      if (st.non) person(nx[0], nx[1], st.bColor, surname(st.non.name), { r: 7, below: false });
      // ball
      if (a && a.ball) {
        const [x, y, h] = a.ball;
        if (h > 0) { ctx.beginPath(); ctx.ellipse(x, y, 4, 2, 0, 0, 7); ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.fill(); }
        ctx.beginPath(); ctx.arc(x, y - h, 4.5, 0, 7); ctx.fillStyle = '#e11d48'; ctx.fill(); ctx.lineWidth = 1; ctx.strokeStyle = '#fff'; ctx.stroke();
      }
      if (st.flash) { ctx.font = 'bold 44px system-ui,sans-serif'; ctx.textAlign = 'center'; ctx.lineWidth = 6; ctx.strokeStyle = 'rgba(0,0,0,.6)'; ctx.strokeText(st.flash.text, CX, CY - 60); ctx.fillStyle = st.flash.color; ctx.fillText(st.flash.text, CX, CY - 60); }
    }

    const lerp = (a, b, t) => a + (b - a) * t, ease = t => t * t * (3 - 2 * t);
    const ptOn = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t)];

    /* choose where the ball goes: a gap for scoring shots, a fielder for dots/catches */
    function target(ev, rnd) {
      const nearest = (x, y) => Math.min.apply(null, st.fielders.map(f => Math.hypot(f.x - x, f.y - y)));
      const dist = ev.boundary ? 1.03 : ev.runs >= 3 ? 0.85 : ev.runs === 2 ? 0.7 : ev.runs === 1 ? 0.5 : 0.28;
      let best = null, bs = -1;
      if (typeof ev.dir === 'number') best = [Math.sin(ev.dir) * dist, -Math.cos(ev.dir) * dist];
      else      for (let i = 0; i < 9; i++) {
        const ang = rnd() * Math.PI * 2, x = Math.sin(ang) * dist, y = -Math.cos(ang) * dist * (Math.abs(ang) > 0 ? 1 : 1);
        const sc = nearest(x, y) + rnd() * 0.15;
        if (sc > bs) { bs = sc; best = [x, y]; }
      }
      if (ev.wicket && /^c /.test(ev.outText || '') || /caught/i.test(ev.outText || '')) { const f = st.fielders[Math.floor(rnd() * st.fielders.length)]; if (f) best = [f.x, f.y]; }
      else if (!ev.boundary && !ev.runs) { const f = st.fielders.slice().sort((a, b) => Math.hypot(a.x - best[0], a.y - best[1]) - Math.hypot(b.x - best[0], b.y - best[1]))[0]; if (f && Math.hypot(f.x, f.y) < 0.75) best = [f.x * 0.85, f.y * 0.85]; }
      return best;
    }

    /* animate one delivery from an engine 'ball' event */
    function play(ev, done) {
      cancelAnimationFrame(raf); onDone = done || null;
      const rnd = hash(ev.over + ev.batter + ev.bowler + ev.runs), bw = bowlEnd(), bt = batEnd(), out = ev.wicket ? (ev.outText || '') : '';
      const bowledType = /^b |^lbw|^hit wicket/i.test(out) && !/^c |^st |run out/i.test(out);
      const isWide = ev.extra === 'wd' || ev.extra === 'w' || /^wide/i.test(String(ev.extra));
      const tgt = isWide ? [(rnd() < 0.5 ? -1 : 1) * 0.25, 0.55] : bowledType ? [0, 0.17] : target(ev, rnd);
      const T = S(tgt[0], tgt[1]);
      const hit = !isWide && !bowledType && !/^lbw/i.test(out);
      const caught = ev.wicket && /^c /.test(out), runOut = ev.wicket && /run out/i.test(out);
      const runsRun = ev.extra ? 0 : ev.runs, swap = runsRun % 2 === 1;
      const t0 = performance.now(), D = { run: 420, pitch: 330, hit: ev.boundary ? 650 : 500, run2: 450 };
      const total = (D.run + D.pitch + (hit ? D.hit : 120) + (runsRun && !ev.boundary ? D.run2 : 250)) / st.speed;
      st.anim = { ball: null }; st.flash = null;
      const label = ev.wicket ? 'OUT!' : ev.boundary === 6 || ev.runs === 6 ? 'SIX!' : ev.boundary ? 'FOUR!' : isWide ? 'WIDE' : ev.extra === 'nb' ? 'NO BALL' : '';
      const color = ev.wicket ? '#ef4444' : ev.boundary ? '#fbbf24' : '#e5e7eb';
      const six = ev.boundary === 6 || ev.runs === 6;
      (function frame(now) {
        const e = (now - t0) * st.speed, a = st.anim;
        if (e < D.run) {                                  // bowler runs in
          const t = e / D.run; a.bowlerPos = ptOn([bw[0] + 18, bw[1] - 34], [bw[0] + 8, bw[1] + 4], ease(t)); a.ball = null;
          a.ball = [a.bowlerPos[0] - 3, a.bowlerPos[1] + 2, 6];
        } else if (e < D.run + D.pitch) {                 // ball to the batter
          const t = (e - D.run) / D.pitch; a.bowlerPos = [bw[0] + 8, bw[1] + 4];
          const p = ptOn([bw[0] + 8, bw[1] + 4], isWide ? T : bt, t); a.ball = [p[0], p[1], Math.sin(t * Math.PI) * 14 * (1 - Math.abs(t - 0.7))];
        } else if (hit && e < D.run + D.pitch + D.hit) { // shot
          const t = (e - D.run - D.pitch) / D.hit; a.bowlerPos = [bw[0] + 8, bw[1] + 4];
          const p = ptOn(bt, T, ease(t)); a.ball = [p[0], p[1], six || (caught && !bowledType) ? Math.sin(t * Math.PI) * (six ? 70 : 44) : 0];
          if (caught && t > 0.9) { const f = st.fielders.reduce((b, f2) => { const q = S(f2.x, f2.y); return Math.hypot(q[0] - T[0], q[1] - T[1]) < b.d ? { f: f2, d: Math.hypot(q[0] - T[0], q[1] - T[1]) } : b; }, { f: null, d: 1e9 }).f; if (f) { f.cx = T[0]; f.cy = T[1]; } }
          if (t > 0.97 && !st.flash && label) st.flash = { text: label, color, stumps: false };
        } else {
          const el = e - D.run - D.pitch - (hit ? D.hit : 0);
          a.bowlerPos = [bw[0] + 8, bw[1] + 4];
          if (!hit) {                                      // clean bowled / lbw / wide: ball ends at stumps or keeper
            const t = Math.min(1, el / 150); const p = ptOn(isWide ? T : bt, S(0, 0.34), t); a.ball = [p[0], p[1], 0];
            if (bowledType) st.flash = { text: 'BOWLED!', color: '#ef4444', stumps: true };
            else if (label) st.flash = { text: label, color, stumps: false };
          } else if (runsRun && !ev.boundary) {           // running between the wickets + fielding + return throw
            const t = Math.min(1, el / D.run2);
            if (swap || runsRun >= 2) { a.strikerPos = ptOn([bt[0] - 12, bt[1] + 4], [bw[0] + 12, bw[1]], Math.min(1, t * runsRun)); a.nonPos = ptOn([bw[0] + 12, bw[1] - 2], [bt[0] - 12, bt[1] + 4], Math.min(1, t * runsRun)); }
            const p = ptOn(T, S(0, 0.34), ease(t)); a.ball = [p[0], p[1], 0];
            if (!st.flash && label) st.flash = { text: runsRun + (runsRun > 1 ? ' runs' : ' run'), color: '#e5e7eb' };
          } else if (ev.boundary) { a.ball = [T[0], T[1], 0]; if (!st.flash) st.flash = { text: label, color }; }
          else { a.ball = [T[0], T[1], 0]; if (runOut || ev.wicket) st.flash = { text: 'OUT!', color: '#ef4444', stumps: runOut }; else if (!st.flash && !ev.runs && !isWide) st.flash = { text: 'dot', color: '#9ca3af' }; }
        }
        draw();
        if (e < total * st.speed) raf = requestAnimationFrame(frame); else finish();
      })(t0);
      function finish() { st.anim = null; st.fielders.forEach(f => { delete f.cx; delete f.cy; }); st.flash = null; draw(); if (onDone) { const d = onDone; onDone = null; d(); } }
      note.textContent = ev.text || '';
      clearTimeout(play.tm); play.tm = setTimeout(() => { if (st.anim) skip(); }, total + 600);   // safety net if animation frames are throttled (background tab)
    }
    function skip() { cancelAnimationFrame(raf); st.anim = null; st.fielders.forEach(f => { delete f.cx; delete f.cy; }); st.flash = null; draw(); if (onDone) { const d = onDone; onDone = null; d(); } }
    return { setState, play, skip, setSpeed: v => { st.speed = v; }, draw };
  }
  root.CricketGround = { create, FIELDS, posNames };
})(typeof window !== 'undefined' ? window : globalThis);
