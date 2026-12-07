/* Player-view ("arcade") screen: a behind-the-batter / behind-the-bowler pitch view with animated characters.
   The match engine decides every result. This view adds the skill part (batting timing, bowling accuracy) and the animation.
   World coordinates (metres): x = across the pitch (+ = off side for a right-hander), z = along the pitch, 0 = batter's stumps, 20.12 = bowler's stumps. */
(function (root) {
  const W = 480, H = 660, F = 560, HY = 235, PL = 20.12, SLOW = 0.55;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t;
  const SPEED = { f: 21, m: 17, s: 12.5 };
  const IDEAL = { good: 6, yorker: 1.6, bouncer: 9.5, slower: 6, flighted: 5.2, flat: 6.5, googly: 6 };
  const DNAME = { good: 'Good length', yorker: 'Yorker', bouncer: 'Bouncer', slower: 'Slower ball', flighted: 'Flighted', flat: 'Flat & quick', googly: 'Googly' };
  const region = d => { d = d * 180 / Math.PI; return d < -55 ? 'square leg' : d < -25 ? 'midwicket' : d < -8 ? 'mid-on' : d <= 8 ? 'straight' : d <= 25 ? 'mid-off' : d <= 55 ? 'cover' : 'point'; };
  const timingName = q => q >= 0.85 ? 'Perfect timing!' : q >= 0.55 ? 'Good timing' : q >= 0.3 ? 'Mistimed' : 'Missed it';

  /* bowling choices: speed (by bowler type), length and line presets */
  const SPEEDS = { f: [['Slow-medium', 0.86], ['Fast-medium', 0.95], ['Fast', 1.04], ['Express', 1.12]], m: [['Slow', 0.88], ['Medium', 0.96], ['Brisk', 1.04], ['Quick', 1.1]], s: [['Loopy', 0.86], ['Normal', 1], ['Quick', 1.08], ['Darted', 1.15]] };
  const LENGTHS = [['Yorker', 1.6], ['Full', 3.4], ['Good', 6], ['Short', 8], ['Bouncer', 9.5]];
  const LINES = [['Wide left', -1.2], ['Left stump', -0.55], ['Middle', 0], ['Right stump', 0.55], ['Wide right', 1.2]];
  /* named strokes: pressing the key (or button) sets direction + shot and swings at once, so the timing is the key press */
  const STROKES = [
    ['a', 'Defend', 0, 'defend'], ['s', 'Straight drive', 0, 'attack'], ['d', 'Cover drive', 35, 'attack'], ['f', 'Square cut', 65, 'attack'],
    ['q', 'Pull', -45, 'big'], ['w', 'Flick', -30, 'rotate'], ['e', 'Sweep', -62, 'attack'], ['r', 'Hook', -72, 'big'],
    ['x', 'Lofted straight', 0, 'big'], ['c', 'Lofted cover', 38, 'big'], ['z', 'Push for a single', 15, 'rotate'], ['v', 'Late cut', 78, 'rotate']
  ];
  function create(box) {
    box.innerHTML = '<div style="display:flex;justify-content:center"><canvas width="' + W + '" height="' + H + '" style="width:100%;max-width:440px;border-radius:12px;background:#0c1711;touch-action:none"></canvas></div><div class="arc-ctl" style="margin-top:8px"></div>';
    const cv = box.querySelector('canvas'), ctx = cv.getContext('2d'), ctl = box.querySelector('.arc-ctl');
    const crowd = []; for (let i = 0; i < 420; i++) crowd.push([Math.random() * W, HY - 8 - Math.random() * 112, ['#e5e7eb', '#f59e0b', '#38bdf8', '#ef4444', '#a3e635', '#c084fc'][i % 6]]);
    const S = { view: 'bat', batter: { name: '', color: '#2563eb' }, bowler: { name: '', color: '#f59e0b', type: 'f' }, field: [], hud: { l1: '', l2: '', chips: [] }, ready: false,
      mode: 'idle', dir: 0, shot: 'attack', target: { x: 0, z: 6 }, delivery: 'good', t0: 0, d: null, swing: null, post: null, banner: null, tbanner: 0, meter: null, resolve: null, bowlStart: 0, lastEv: null, ringOn: false };
    let raf = 0, dead = false;
    const now = () => performance.now() / 1000;
    const tnow = () => S.rp ? S.rp.game0 + (now() - S.rp.wall0) * S.rp.rate : now();

    /* ---------- projection ---------- */
    const cam = () => S.view === 'bat' ? { z: -4.6, y: 2.3 } : { z: PL + 8, y: 2.7 };
    function P(x, y, z) {
      const c = cam(), d = S.view === 'bat' ? z - c.z : c.z - z; if (d < 0.5) return null;
      const k = F / d; return { x: W / 2 + (S.view === 'bat' ? x : -x) * k, y: HY + (c.y - y) * k, k, d };
    }

    /* ---------- characters (back view, stylised) ---------- */
    function limb(a, b, w, col) { ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.lineWidth = w; ctx.lineCap = 'round'; ctx.strokeStyle = col; ctx.stroke(); }
    /* opt: pads (batter), mirror (left-hander), trim (kit stripe colour), num (shirt number), crouch (keeper), umpire */
    function figure(px, py, k, pose, col, skin, away, opt) {
      opt = opt || {}; const big = k > 55, lean = pose.lean || 0;
      ctx.save(); if (opt.mirror) { ctx.translate(px, 0); ctx.scale(-1, 1); ctx.translate(-px, 0); }
      ctx.beginPath(); ctx.ellipse(px, py + 0.02 * k, 0.4 * k, 0.09 * k, 0, 0, 7); ctx.fillStyle = 'rgba(0,0,0,.28)'; ctx.fill();                 // shadow
      const crouch = opt.crouch ? 0.42 : 0, hipY = py - (0.88 - crouch) * k, hip = [px + lean * k * 0.3, hipY], sh = [px + lean * k + (opt.crouch ? 0 : 0), py - (1.45 - crouch * 1.5) * k], hw = 0.13 * k, sw = 0.23 * k;
      const ph = pose.legPhase || 0, lift = i => Math.max(0, i * Math.sin(ph)) * 0.28 * k + (pose.jump || 0) * k;
      const pants = opt.umpire ? '#1f2937' : '#f3f4f6', trim = opt.trim || '#ffffff';
      // legs (knee bend for the keeper)
      [-1, 1].forEach(sd => { const f = [px + sd * 0.16 * k, py - lift(sd)], h = [hip[0] + sd * hw, hip[1]], kn = [(h[0] + f[0]) / 2 + sd * (opt.crouch ? 0.22 : 0.02) * k, (h[1] + f[1]) / 2 - (opt.crouch ? 0.05 : 0) * k];
        limb(h, kn, 0.18 * k, pants); limb(kn, f, 0.16 * k, pants);
        if (opt.pads) { limb([kn[0], kn[1] - 0.05 * k], [f[0], f[1] - 0.03 * k], 0.23 * k, '#fafafa'); if (big) { ctx.strokeStyle = '#9ca3af'; ctx.lineWidth = 1; [0.35, 0.65].forEach(t => { const y = lerp(kn[1], f[1], t); ctx.beginPath(); ctx.moveTo(f[0] - 0.1 * k, y); ctx.lineTo(f[0] + 0.1 * k, y); ctx.stroke(); }); } }
        ctx.fillStyle = '#111827'; ctx.fillRect(f[0] - 0.09 * k, f[1] - 0.03 * k, 0.18 * k, 0.07 * k); ctx.fillStyle = '#e5e7eb'; ctx.fillRect(f[0] - 0.09 * k, f[1] + 0.03 * k, 0.18 * k, 0.015 * k); });
      // torso (tapered shirt with side trim)
      ctx.beginPath(); ctx.moveTo(sh[0] - sw, sh[1]); ctx.lineTo(sh[0] + sw, sh[1]); ctx.lineTo(hip[0] + hw * 1.25, hip[1]); ctx.lineTo(hip[0] - hw * 1.25, hip[1]); ctx.closePath(); ctx.fillStyle = col; ctx.fill();
      if (big) { ctx.lineWidth = 0.025 * k; ctx.strokeStyle = trim; ctx.beginPath(); ctx.moveTo(sh[0] - sw * 0.92, sh[1]); ctx.lineTo(hip[0] - hw * 1.2, hip[1]); ctx.moveTo(sh[0] + sw * 0.92, sh[1]); ctx.lineTo(hip[0] + hw * 1.2, hip[1]); ctx.stroke(); ctx.fillStyle = trim; ctx.fillRect(sh[0] - sw, sh[1], sw * 2, 0.04 * k); }
      if (big && away && opt.num != null) { ctx.fillStyle = trim; ctx.font = 'bold ' + Math.round(0.26 * k) + 'px system-ui'; ctx.textAlign = 'center'; ctx.fillText(String(opt.num), (sh[0] + hip[0]) / 2, sh[1] + 0.3 * k); }
      // arms (sleeves + gloves/hands)
      const glove = opt.pads || opt.crouch;
      const arm = (s0, a, L) => { const o = [s0[0] + Math.sin(a) * L * k, s0[1] + Math.cos(a) * L * k]; limb(s0, o, 0.14 * k, col); limb([lerp(s0[0], o[0], 0.55), lerp(s0[1], o[1], 0.55)], o, 0.1 * k, skin); ctx.beginPath(); ctx.arc(o[0], o[1], (glove ? 0.09 : 0.065) * k, 0, 7); ctx.fillStyle = glove ? '#f8fafc' : skin; ctx.fill(); if (glove && big) { ctx.lineWidth = 1; ctx.strokeStyle = '#6b7280'; ctx.stroke(); } return o; };
      const sl = [sh[0] - sw, sh[1] + 0.03 * k], sr = [sh[0] + sw, sh[1] + 0.03 * k];
      arm(sl, pose.aL || 0, 0.58); const hr = arm(sr, pose.aR || 0, 0.58);
      if (pose.bat != null) { const bl = 0.95, dx = Math.sin(pose.bat), dy = Math.cos(pose.bat), e = [hr[0] + dx * bl * k, hr[1] + dy * bl * k]; limb(hr, [hr[0] + dx * 0.32 * k, hr[1] + dy * 0.32 * k], 0.07 * k, '#5b3a1e'); limb([hr[0] + dx * 0.3 * k, hr[1] + dy * 0.3 * k], e, 0.12 * k, '#dcc08a'); if (big) limb([hr[0] + dx * 0.34 * k, hr[1] + dy * 0.34 * k], [hr[0] + dx * 0.8 * k, hr[1] + dy * 0.8 * k], 0.03 * k, '#f1e3bd'); }
      if (pose.ball) { ctx.beginPath(); ctx.arc(hr[0], hr[1] - 0.06 * k, 0.05 * k, 0, 7); ctx.fillStyle = '#e11d48'; ctx.fill(); }
      // head, helmet / cap / hat
      const hd = [sh[0] + (opt.crouch ? 0.05 * k : 0), sh[1] - 0.2 * k]; ctx.beginPath(); ctx.arc(hd[0], hd[1], 0.12 * k, 0, 7); ctx.fillStyle = skin; ctx.fill();
      if (opt.umpire) { ctx.fillStyle = '#f8fafc'; ctx.fillRect(hd[0] - 0.19 * k, hd[1] - 0.08 * k, 0.38 * k, 0.04 * k); ctx.beginPath(); ctx.arc(hd[0], hd[1] - 0.07 * k, 0.12 * k, Math.PI, 0); ctx.fill(); }
      else { ctx.beginPath(); ctx.arc(hd[0], hd[1] - 0.01 * k, 0.138 * k, Math.PI, 0); ctx.fillStyle = pose.helmet ? '#1e3a8a' : col; ctx.fill(); if (!pose.helmet && !opt.crouch) { ctx.fillRect(hd[0] - 0.14 * k, hd[1] - 0.015 * k, 0.28 * k, 0.025 * k); } }
      if (pose.helmet) { ctx.fillStyle = '#9ca3af'; ctx.fillRect(hd[0] - 0.125 * k, hd[1] + 0.005 * k, 0.25 * k, 0.03 * k); if (!away && big) { ctx.strokeStyle = '#d1d5db'; ctx.lineWidth = 1; for (let g = -2; g <= 2; g++) { ctx.beginPath(); ctx.moveTo(hd[0] + g * 0.05 * k, hd[1]); ctx.lineTo(hd[0] + g * 0.05 * k, hd[1] + 0.12 * k); ctx.stroke(); } } }
      if (!away) { ctx.fillStyle = '#111'; ctx.fillRect(hd[0] - 0.05 * k, hd[1] - 0.02 * k, 0.025 * k, 0.025 * k); ctx.fillRect(hd[0] + 0.025 * k, hd[1] - 0.02 * k, 0.025 * k, 0.025 * k); }
      ctx.restore();
    }
    const ease = t => t * t * (3 - 2 * t);

    /* bowler pose over the run-up/delivery timeline u in 0..1 (release at u = 0.9) */
    function bowlerPose(u) {
      const p = { helmet: false, ball: u < 0.92, legPhase: u < 0.85 ? u * 6 * Math.PI * 2 : 0, aL: 0, aR: 0, lean: 0 };
      if (u < 0.7) { const s = Math.sin(p.legPhase); p.aL = 0.45 * s; p.aR = -0.45 * s; }
      else if (u < 0.86) { const t = (u - 0.7) / 0.16; p.aL = lerp(0.3, 1.3, ease(t)); p.aR = lerp(-0.3, Math.PI * 0.95, ease(t)); p.lean = -0.05 * t; p.jump = 0.12 * Math.sin(t * Math.PI); }
      else { const t = clamp((u - 0.86) / 0.14, 0, 1); p.aR = lerp(Math.PI * 0.95, Math.PI * 1.85, ease(t)); p.aL = lerp(1.3, -0.5, ease(t)); p.lean = 0.2 * t; p.jump = 0.04 * (1 - t); }
      return p;
    }
    /* batter pose: stance, backlift, swing (s = swing progress 0..1 or null) */
    function batterPose(t) {
      const p = { helmet: true, aL: 0.45, aR: 0.25, bat: 0.1 + 0.05 * Math.sin(t * 2.2), lean: 0 };
      const sw = S.swing;
      if (sw) {
        const s = clamp((t - sw.t0) / sw.dur, 0, 1), dirn = clamp(S.dir / 80, -1, 1), e = ease(s);
        const start = -1.9 + 0.5 * dirn, end = sw.lift ? 2.5 : 1.3 + 0.9 * dirn;
        p.bat = lerp(start, end, e); p.aR = p.bat * 0.5 + 0.3; p.aL = p.bat * 0.5 + 0.3; p.lean = 0.12 * Math.sin(s * Math.PI) * (dirn || 0.4);
        if (sw.miss && s > 0.6) { p.lean *= 1.6; }
      } else if ((S.mode === 'bat' || S.mode === 'batwait' || S.rp) && S.ballInFlight) { p.bat = -0.7; p.aR = 0.7; p.aL = 0.7; }  // backlift while the ball is coming
      return p;
    }

    /* ---------- scene drawing ---------- */
    function ground() {
      const g = ctx.createLinearGradient(0, 0, 0, HY); g.addColorStop(0, '#12263f'); g.addColorStop(1, '#2a4a6b'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, HY);
      ctx.fillStyle = '#1f2937'; ctx.fillRect(0, HY - 124, W, 124);                                          // stands
      crowd.forEach(c => { ctx.fillStyle = c[2]; ctx.fillRect(c[0], c[1], 3, 3); });
      ctx.fillStyle = 'rgba(255,255,255,.07)'; for (let i = 0; i < 4; i++) ctx.fillRect(0, HY - 120 + i * 30, W, 2);
      ctx.fillStyle = '#facc15'; ctx.fillRect(0, HY - 6, W, 6);                                                // boundary board
      const zs = []; for (let z = -4; z <= 70; z += 4) zs.push(z); let prev = H;
      const zf = S.view === 'bat' ? zs : zs.map(z => PL - z).reverse();
      zf.slice().sort((a, b) => a - b);
      for (let i = 0; i < 20; i++) { const za = S.view === 'bat' ? -4.4 + i * 4 : PL + 4.4 - i * 4, zb = S.view === 'bat' ? za + 4 : za - 4; const a = P(0, 0, za), b = P(0, 0, zb); const ya = a ? a.y : H, yb = b ? b.y : HY; ctx.fillStyle = i % 2 ? '#1f6b3a' : '#26803f'; ctx.fillRect(0, Math.min(ya, yb), W, Math.abs(ya - yb) + 1); }
      ctx.fillStyle = '#26803f'; ctx.fillRect(0, HY, W, 3);
    }
    function pitch() {
      const corners = [[-1.525, -2.2], [1.525, -2.2], [1.525, PL + 2.2], [-1.525, PL + 2.2]].map(c => P(c[0], 0, c[1] * (S.view === 'bat' ? 1 : 1))).filter(Boolean);
      const a = P(-1.525, 0, S.view === 'bat' ? -2.2 : PL + 2.2), b = P(1.525, 0, S.view === 'bat' ? -2.2 : PL + 2.2), c = P(1.525, 0, S.view === 'bat' ? PL + 2.2 : -2.2), d = P(-1.525, 0, S.view === 'bat' ? PL + 2.2 : -2.2);
      if (!a || !b || !c || !d) return;
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.lineTo(c.x, c.y); ctx.lineTo(d.x, d.y); ctx.closePath(); ctx.fillStyle = '#c8ae78'; ctx.fill();
      const line = (z, hw, w) => { const p1 = P(-hw, 0, z), p2 = P(hw, 0, z); if (p1 && p2) { ctx.beginPath(); ctx.moveTo(p1.x, p1.y); ctx.lineTo(p2.x, p2.y); ctx.lineWidth = w * p1.k / 120; ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.stroke(); } };
      line(0, 1.32, 2.5); line(1.22, 1.32, 2.5); line(PL, 1.32, 2.5); line(PL - 1.22, 1.32, 2.5);
      const side = (x, z0, z1) => { const p1 = P(x, 0, z0), p2 = P(x, 0, z1); if (p1 && p2) { ctx.beginPath(); ctx.moveTo(p1.x, p1.y); ctx.lineTo(p2.x, p2.y); ctx.lineWidth = 2.2 * p1.k / 120; ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.stroke(); } };
      [-1.32, 1.32].forEach(x => { side(x, 1.22, 0); side(x, PL - 1.22, PL); });
    }
    function stumps(z, hit) {
      const base = P(0, 0, z); if (!base) return; const k = base.k;
      [-0.114, 0, 0.114].forEach((dx, i) => { const p = P(dx, 0, z), t = P(dx, 0.71, z); if (!p || !t) return; const off = hit ? (i - 1) * hit * 9 * k / 120 : 0;
        ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(t.x + off, t.y - (hit ? 14 * k / 120 : 0)); ctx.lineWidth = Math.max(1.5, 0.045 * k); ctx.strokeStyle = '#f5f0dc'; ctx.stroke(); });
      if (!hit) { const l = P(-0.114, 0.73, z), r = P(0.114, 0.73, z); if (l && r) { ctx.beginPath(); ctx.moveTo(l.x, l.y); ctx.lineTo(r.x, r.y); ctx.lineWidth = Math.max(1.5, 0.03 * k); ctx.strokeStyle = '#facc15'; ctx.stroke(); } }
    }

    /* ---------- ball ---------- */
    function ballWorld(t) {
      const d = S.d; if (!d) return null; const tau = t - d.tRel;
      if (tau < 0) return null;
      if (tau < d.tB) { const u = tau / d.tB; return { x: lerp(d.rel.x, d.xB, u), y: d.rel.y * (1 - u) * (1 - u), z: lerp(d.rel.z, d.zB, u) }; }
      if (tau <= d.tHit) { const u = (tau - d.tB) / (d.tHit - d.tB); return { x: lerp(d.xB, d.xHit, u), y: d.hitH * u * (2 - u), z: lerp(d.zB, 1.0, u) }; }
      const po = S.post; if (po && po.kind === 'hit') {
        const u = clamp((tau - d.tHit) / po.T, 0, 1.05), e = 1 - Math.pow(1 - clamp(u, 0, 1), 1.8);
        const dist = po.dist * e; let y = po.hmax > 0.6 ? po.hmax * 4 * clamp(u, 0, 1) * (1 - clamp(u, 0, 1)) + d.hitH * (1 - u) : 0.12 + 0.1 * Math.abs(Math.sin(u * 14)) * (1 - u);
        return { x: d.xHit + Math.sin(po.dir) * dist * (S.lh ? -1 : 1), y: Math.max(0, y), z: 1.0 + Math.cos(po.dir) * dist, ended: u >= 1 };
      }
      const u = (tau - d.tHit) / 0.6; // passes the bat: into the keeper / stumps / pad
      if (po && po.kind === 'bowled') return { x: lerp(d.xHit, 0, clamp(u, 0, 1)), y: lerp(d.hitH, 0.35, clamp(u, 0, 1)), z: lerp(1.0, -0.1, clamp(u, 0, 1)), ended: u >= 1 };
      if (po && po.kind === 'pad') return { x: d.xHit, y: lerp(d.hitH, 0, clamp(u, 0, 1)), z: lerp(1.0, 0.7, clamp(u * 0.5, 0, 1)), ended: u >= 1 };
      return { x: d.xHit * 1.2, y: lerp(d.hitH, 0.5, clamp(u, 0, 1)), z: lerp(1.0, -3.5, clamp(u, 0, 1)), ended: u >= 1 };
    }
    function drawBall(t) {
      const b = ballWorld(t); if (!b) return; const p = P(b.x, b.y, b.z), sh = P(b.x, 0, b.z); if (!p) return;
      if (sh && b.y > 0.05) { ctx.beginPath(); ctx.ellipse(sh.x, sh.y, 0.1 * sh.k, 0.035 * sh.k, 0, 0, 7); ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.fill(); }
      const r = Math.max(2.5, 0.07 * p.k); ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, 7); ctx.fillStyle = '#e11d48'; ctx.fill(); ctx.lineWidth = 1; ctx.strokeStyle = '#fff'; ctx.stroke();
      return b;
    }

    /* ---------- overlay HUD ---------- */
    function radar() {
      const cx = 62, cy = 68, R = 50; ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, R, 0, 7); ctx.fillStyle = 'rgba(8,18,12,.72)'; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(255,255,255,.7)'; ctx.stroke();
      ctx.beginPath(); ctx.arc(cx, cy, R * 0.55, 0, 7); ctx.setLineDash([3, 3]); ctx.strokeStyle = 'rgba(255,255,255,.3)'; ctx.stroke(); ctx.setLineDash([]);
      ctx.fillStyle = '#c8ae78'; ctx.fillRect(cx - 3, cy - 10, 6, 20);
      S.field.forEach(f => { ctx.beginPath(); ctx.arc(cx + f[0] * R * 0.93, cy + f[1] * R * 0.93, 3, 0, 7); ctx.fillStyle = '#fbbf24'; ctx.fill(); });
      if (S.mode === 'bat' || S.mode === 'batwait') { const a = S.dir * Math.PI / 180; ctx.beginPath(); ctx.moveTo(cx, cy + 6); ctx.lineTo(cx + Math.sin(a) * (S.lh ? -1 : 1) * R * 0.95, cy + 6 - Math.cos(a) * R * 0.95); ctx.lineWidth = 2; ctx.strokeStyle = S.shot === 'big' ? '#ef4444' : '#22d3ee'; ctx.stroke(); }
      ctx.restore();
    }
    function hud() {
      ctx.fillStyle = 'rgba(8,18,12,.78)'; ctx.fillRect(W / 2 - 70, 0, 200, 54); ctx.fillStyle = '#fff'; ctx.font = 'bold 20px system-ui,sans-serif'; ctx.textAlign = 'center'; ctx.fillText(S.hud.l1, W / 2 + 30, 25);
      ctx.font = '11.5px system-ui,sans-serif'; ctx.fillStyle = '#cbd5e1'; ctx.fillText(S.hud.l2, W / 2 + 30, 44);
      S.hud.chips.slice(-6).forEach((c, i) => { const x = W / 2 - 52 + i * 33; ctx.beginPath(); ctx.arc(x + 14, 68, 11, 0, 7); ctx.fillStyle = c === 'W' ? '#ef4444' : c === '4' || c === '6' ? '#f59e0b' : '#334155'; ctx.fill(); ctx.fillStyle = '#fff'; ctx.font = 'bold 11px system-ui'; ctx.fillText(c, x + 14, 72); });
      // bowler / batter cards
      ctx.fillStyle = 'rgba(8,18,12,.78)'; ctx.fillRect(W - 128, 0, 128, 52); ctx.textAlign = 'left'; ctx.fillStyle = '#fff'; ctx.font = 'bold 13px system-ui'; ctx.fillText(S.bowler.name.slice(0, 16), W - 120, 21);
      ctx.fillStyle = '#93c5fd'; ctx.font = '11px system-ui'; ctx.fillText({ f: 'Fast bowler', m: 'Medium pacer', s: 'Spinner' }[S.bowler.type] || '', W - 120, 38);
      ctx.textAlign = 'center';
    }
    function banner(t) {
      if (!S.banner || S.rp) return; const age = t - S.tbanner; if (age < 0) return;
      const a = clamp(1 - Math.max(0, age - 1.4) / 0.5, 0, 1); ctx.globalAlpha = a; ctx.textAlign = 'center';
      ctx.font = 'bold 54px system-ui,sans-serif'; ctx.lineWidth = 7; ctx.strokeStyle = 'rgba(0,0,0,.7)'; ctx.strokeText(S.banner.big, W / 2, 330); ctx.fillStyle = S.banner.color; ctx.fillText(S.banner.big, W / 2, 330);
      ctx.font = 'bold 20px system-ui,sans-serif'; ctx.lineWidth = 4; ctx.strokeText(S.banner.small, W / 2, 365); ctx.fillStyle = '#fff'; ctx.fillText(S.banner.small, W / 2, 365); ctx.globalAlpha = 1;
    }

    /* ---------- main draw ---------- */
    function frame() {
      if (dead || !box.isConnected) { dead = true; return; }
      const t = tnow(); ctx.clearRect(0, 0, W, H); ground(); pitch();
      const bat = S.view === 'bat', farZ = bat ? PL : 0;
      // far stumps then far figure
      stumps(bat ? PL : 0, null);
      let bowlerU = null;
      if (S.d) { const tr = t - S.bowlStart; bowlerU = clamp(tr / S.d.runDur, 0, 1.4); }
      // bowler position: runs in from behind his stumps to the crease
      const bowlerPos = u => { const z = bat ? lerp(PL + 9, PL - 1.0, clamp(u / 0.9, 0, 1)) : lerp(PL + 4.5 * 0 + 3.8, PL - 1.0, clamp(u / 0.9, 0, 1)); return { x: bat ? 0.6 : 0.6, z }; };
      const bowlerFig = () => {
        const u = bowlerU == null ? (S.mode === 'bowl' ? 0 : 0) : bowlerU, bp = bowlerPos(clamp(u, 0, 1));
        let z = bp.z; if (!bat) z = lerp(PL + 4.0, PL - 1.0, clamp(u / 0.9, 0, 1));
        const pr = P(bp.x, 0, z); if (!pr) return;
        const pose = bowlerPose(S.d || S.mode === 'bowlwait' ? clamp(u, 0, 1) : 0.0);
        if (!S.d) { pose.ball = true; pose.legPhase = 0; }
        figure(pr.x, pr.y, pr.k, pose, S.bowler.color, '#e0ac82', bat ? false : true, { trim: '#ffffff', num: 7 });
      };
      const batterFig = () => {
        const pr = P(S.lh ? 0.42 : -0.42, 0, 1.0); if (!pr) return;
        figure(pr.x, pr.y, pr.k, batterPose(t), S.batter.color, '#c58c66', bat ? true : false, { pads: true, mirror: !!S.lh, trim: '#fbbf24', num: S.batter.num != null ? S.batter.num : 18 });
      };
      const sHit = S.stumpHit && S.d && t >= S.d.tRel + S.d.tHit ? 1 : null;
      // fielders spread around the ground (from the radar positions), keeper and umpire
      S.field.map(f => ({ x: f[0] * 62, z: 10 - f[1] * 62 })).filter(f => f.z > 3 || !bat).sort((a, b) => bat ? b.z - a.z : a.z - b.z).forEach(f => { const pr = P(f.x, 0, f.z); if (pr && pr.k * 1.8 < 140) figure(pr.x, pr.y, pr.k, { legPhase: 0 }, S.fieldColor || '#f59e0b', '#d9a47a', bat ? false : true, { trim: '#fff' }); });
      if (bat) { const u = P(2.3, 0, PL + 0.8); if (u) figure(u.x, u.y, u.k, { legPhase: 0 }, '#f1f5f9', '#d9a47a', false, { umpire: true }); }
      else { const kp = P(0.1, 0, -1.9); if (kp) figure(kp.x, kp.y, kp.k, { legPhase: 0, aL: 0.5, aR: -0.5, helmet: false }, S.bowler.color, '#d9a47a', false, { crouch: true, trim: '#fff' });
        const u = P(2.6, 0, 0.6); if (u) figure(u.x, u.y, u.k, { legPhase: 0 }, '#f1f5f9', '#d9a47a', false, { umpire: true }); }
      if (bat) { bowlerFig(); stumps(0, sHit); batterFig(); }
      else { batterFig(); stumps(0, sHit); stumps(PL, null); bowlerFig(); }
      // target marker (bowling) / landing area
      if (!bat && (S.mode === 'bowl' || S.mode === 'bowlwait')) {
        const p = P(S.target.x, 0, S.target.z); if (p) { ctx.beginPath(); ctx.ellipse(p.x, p.y, 0.35 * p.k, 0.12 * p.k, 0, 0, 7); ctx.lineWidth = 2.5; ctx.strokeStyle = '#fde047'; ctx.stroke(); ctx.beginPath(); ctx.ellipse(p.x, p.y, 0.1 * p.k, 0.035 * p.k, 0, 0, 7); ctx.fillStyle = '#fde047'; ctx.fill(); }
      }
      // ball + timing ring
      S.ballInFlight = false;
      const b = S.d ? ballWorld(t) : null;
      if (b && !b.ended) S.ballInFlight = true;
      if (S.d && S.mode !== 'idle') {
        if (bat && S.ringOn && !S.rp && b && b.z > 1.0 && !S.post) { const c = P(0.05, 0.65, 1.0), r = 14 + (b.z - 1.0) * c.k * 0.07; ctx.beginPath(); ctx.arc(c.x, c.y, r, 0, 7); ctx.lineWidth = 3; ctx.strokeStyle = r < 26 ? '#4ade80' : 'rgba(255,255,255,.75)'; ctx.stroke(); }
      }
      if (S.d) drawBall(t);
      // end of the shot animation
      if (S.post && S.post.done && b && b.ended && !S.post.fin) { S.post.fin = true; setTimeout(() => { const r = S.post && S.post.resolve; if (r) { S.post.resolve = null; r(); } }, 450); }
      // bowling accuracy meter
      if (S.meter) {
        const m = S.meter, p = ((t - m.t0) / m.dur), pos = clamp(p, 0, 1);
        const x0 = 90, wd = W - 180, y = H - 36; ctx.fillStyle = 'rgba(8,18,12,.8)'; ctx.fillRect(x0 - 6, y - 12, wd + 12, 30);
        ctx.fillStyle = '#7f1d1d'; ctx.fillRect(x0, y - 6, wd, 18); ctx.fillStyle = '#a16207'; ctx.fillRect(x0 + wd * 0.3, y - 6, wd * 0.4, 18); ctx.fillStyle = '#15803d'; ctx.fillRect(x0 + wd * 0.42, y - 6, wd * 0.16, 18);
        ctx.fillStyle = '#fff'; ctx.fillRect(x0 + wd * pos - 2, y - 11, 4, 28); ctx.font = '11px system-ui'; ctx.fillStyle = '#e5e7eb'; ctx.fillText('RELEASE: stop the marker in the green', W / 2, y - 16);
        if (p >= 1 && !m.done) { m.done = true; m.cb(0.25); }
      }
      radar(); hud(); banner(t);
      if (S.waitNote) { ctx.font = 'bold 22px system-ui'; ctx.fillStyle = 'rgba(255,255,255,.9)'; ctx.fillText(S.waitNote, W / 2, 520); }
      raf = requestAnimationFrame(frame);
    }

    /* ---------- controls ---------- */
    const key = e => {
      if (dead || !box.isConnected) return document.removeEventListener('keydown', key);
      if (/INPUT|SELECT|TEXTAREA/.test((e.target.tagName || ''))) return;
      if (S.mode === 'bat') {
        if (e.key === 'ArrowLeft') { S.dir = clamp(S.dir - 6, -80, 80); sync(); e.preventDefault(); }
        if (e.key === 'ArrowRight') { S.dir = clamp(S.dir + 6, -80, 80); sync(); e.preventDefault(); }
        if (e.key === '1') setShot('defend'); if (e.key === '2') setShot('rotate'); if (e.key === '3') setShot('attack'); if (e.key === '4') setShot('big');
        if (e.key === ' ') { e.preventDefault(); swing(); }
        const st = !e.ctrlKey && !e.metaKey && !e.altKey && STROKES.find(x => x[0] === (e.key || '').toLowerCase());
        if (st) { e.preventDefault(); playStroke(st); }
      } else if (S.mode === 'bowl') {
        if (e.key === 'ArrowLeft') { S.target.x = clamp(S.target.x - 0.1, -1.4, 1.4); e.preventDefault(); }
        if (e.key === 'ArrowRight') { S.target.x = clamp(S.target.x + 0.1, -1.4, 1.4); e.preventDefault(); }
        if (e.key === 'ArrowUp') { S.target.z = clamp(S.target.z + 0.4, 1, 12); e.preventDefault(); }
        if (e.key === 'ArrowDown') { S.target.z = clamp(S.target.z - 0.4, 1, 12); e.preventDefault(); }
        if (/^[1-4]$/.test(e.key)) { const sps = SPEEDS[S.bowlNeed.bowler.type] || SPEEDS.f, i = +e.key - 1; if (sps[i]) { S.spdI = i; S.spd = sps[i][1]; const b = ctl.querySelector('[data-spd="' + i + '"]'); if (b) ctl.querySelectorAll('[data-spd]').forEach(x => x.classList.toggle('pri', x === b)); } }
        if (e.key === ' ') { e.preventDefault(); startBowl(); }
      } else if (S.mode === 'bowlwait' && e.key === ' ') { e.preventDefault(); releaseNow(); }
    };
    document.addEventListener('keydown', key);
    cv.addEventListener('pointerdown', e => {
      const r = cv.getBoundingClientRect(), x = (e.clientX - r.left) * W / r.width, y = (e.clientY - r.top) * H / r.height;
      if (S.mode === 'bowl') {   // tap the pitch to aim
        for (let z = 1; z <= 12; z += 0.2) { const p = P(0, 0, z); if (p && Math.abs(p.y - y) < 3) { S.target.z = z; break; } }
        const p = P(0, 0, S.target.z); if (p) S.target.x = clamp((S.view === 'bat' ? 1 : -1) * (x - W / 2) / p.k, -1.4, 1.4);
      } else if (S.mode === 'bat') swing(); else if (S.mode === 'bowlwait') releaseNow();
    });
    function sync() { const s = ctl.querySelector('#adir'); if (s) s.value = S.dir; }
    function playStroke(st) { S.dir = st[2]; sync(); setShot(st[3]); swing(); }
    function setShot(k) { S.shot = k; ctl.querySelectorAll('[data-shot]').forEach(b => b.classList.toggle('pri', b.dataset.shot === k)); }
    function batControls() {
      ctl.innerHTML = `<div class="row" style="justify-content:center"><span class="mut small">Direction</span><span class="small">◀ leg</span><input id="adir" type="range" min="-80" max="80" value="${S.dir}" style="width:200px"><span class="small">off ▶</span></div>
        <div class="row" style="justify-content:center;margin-top:6px">${[['defend', 'Defend'], ['rotate', 'Push'], ['attack', 'Drive'], ['big', 'Loft']].map(([k, n]) => `<button data-shot="${k}" class="${k === S.shot ? 'pri' : ''}">${n}</button>`).join('')}<button class="pri" id="aswing" style="min-width:110px">SWING (space)</button></div>
        <div class="row" style="justify-content:center;margin-top:6px;gap:4px">${STROKES.map(x => `<button data-stroke="${x[0]}" style="padding:4px 8px;font-size:12px"><b>${x[0].toUpperCase()}</b> ${x[1]}</button>`).join('')}</div>
        <div class="mut small" style="text-align:center;margin-top:4px">Press a stroke key (or button) just as the ring around the bat shrinks to green: it sets the direction and plays the shot at once. Or steer with the arrow keys, choose 1-4, then Space / tap to swing.</div>`;
      ctl.querySelectorAll('[data-stroke]').forEach(b => b.onclick = () => playStroke(STROKES.find(x => x[0] === b.dataset.stroke)));
      ctl.querySelector('#adir').oninput = e => { S.dir = +e.target.value; };
      ctl.querySelectorAll('[data-shot]').forEach(b => b.onclick = () => setShot(b.dataset.shot));
      ctl.querySelector('#aswing').onclick = () => swing();
    }
    function bowlControls(opts) {
      const sps = SPEEDS[S.bowlNeed && S.bowlNeed.bowler.type] || SPEEDS.f; if (S.spdI == null || S.spdI >= sps.length) S.spdI = 1; S.spd = sps[S.spdI][1];
      const btn = (a, v, on, lbl) => `<button ${a}="${v}" class="${on ? 'pri' : ''}" style="padding:4px 8px;font-size:12px">${lbl}</button>`;
      ctl.innerHTML = `<div class="row" style="justify-content:center;gap:4px"><span class="mut small">Variation</span>${opts.map(k => btn('data-del', k, k === S.delivery, DNAME[k] || k)).join('')}</div>
        <div class="row" style="justify-content:center;margin-top:4px;gap:4px"><span class="mut small">Speed (1-4)</span>${sps.map((x, i) => btn('data-spd', i, i === S.spdI, (i + 1) + ' ' + x[0])).join('')}</div>
        <div class="row" style="justify-content:center;margin-top:4px;gap:4px"><span class="mut small">Length</span>${LENGTHS.map(x => btn('data-len', x[1], Math.abs(S.target.z - x[1]) < 0.6, x[0])).join('')}</div>
        <div class="row" style="justify-content:center;margin-top:4px;gap:4px"><span class="mut small">Line</span>${LINES.map(x => btn('data-line', x[1], Math.abs(S.target.x - x[1]) < 0.3, x[0])).join('')}</div>
        <div class="row" style="justify-content:center;margin-top:6px"><button class="pri" id="abowl" style="min-width:140px">BOWL (space)</button></div>
        <div class="mut small" style="text-align:center;margin-top:4px">Choose the variation, speed, length and line (or drag the yellow marker / arrow keys), press BOWL, then stop the marker in the green zone at release. Faster balls take more wickets but are harder to keep straight.</div>`;
      const mark = (sel, on) => ctl.querySelectorAll(sel).forEach(x => x.classList.toggle('pri', on(x)));
      S.refreshBowl = () => { mark('[data-len]', x => Math.abs(S.target.z - +x.dataset.len) < 0.6); mark('[data-line]', x => Math.abs(S.target.x - +x.dataset.line) < 0.3); };
      ctl.querySelectorAll('[data-spd]').forEach(b => b.onclick = () => { S.spdI = +b.dataset.spd; S.spd = sps[S.spdI][1]; mark('[data-spd]', x => x === b); });
      ctl.querySelectorAll('[data-len]').forEach(b => b.onclick = () => { S.target.z = +b.dataset.len; S.refreshBowl(); });
      ctl.querySelectorAll('[data-line]').forEach(b => b.onclick = () => { S.target.x = +b.dataset.line; S.refreshBowl(); });
      ctl.querySelectorAll('[data-del]').forEach(b => b.onclick = () => { S.delivery = b.dataset.del; S.target.z = IDEAL[S.delivery] || 6; ctl.querySelectorAll('[data-del]').forEach(x => x.classList.toggle('pri', x === b)); S.refreshBowl(); });
      ctl.querySelector('#abowl').onclick = () => startBowl();
    }

    /* ---------- delivery planning ---------- */
    function plan(type, del, tx, tz, accJitter) {
      const sp = (SPEED[type] || 17) * (S.spd || 1) * (del === 'slower' ? 0.78 : del === 'yorker' ? 1.08 : del === 'bouncer' ? 1.04 : 1);
      const rel = { x: 0.35, y: 2.15, z: PL - 1.0 }, zB = 1.2 + tz, xB = tx + (Math.random() - 0.5) * accJitter, spin = type === 's' ? (Math.random() < 0.5 ? -0.3 : 0.3) : 0.06 * (Math.random() - 0.5);
      const hitH = clamp(lerp(0.12, 1.5, (tz - 1) / 9), 0.1, 1.6), tB = (rel.z - zB) / sp, tHit = tB + (zB - 1.0) / (sp * 0.8);
      return { rel, zB, xB, xHit: clamp(xB * 0.55 + spin, -0.5, 0.6), hitH, tB, tHit, tRel: 0, runDur: type === 's' ? 1.1 : 1.5 };
    }
    const hitWindow = d => d.tRel + d.tHit;   // time at which the ball reaches the bat

    /* ---------- batting: AI bowler runs in, user times the shot ---------- */
    function bat(need, hud) {
      return new Promise(res => {
        S.view = 'bat'; S.mode = 'bat'; S.batter = { name: need.batter.name, color: hud.batColor }; S.bowler = { name: need.bowler.name, color: hud.bowlColor, type: need.bowler.type }; S.lh = !!hud.lh; S.rp = null;
        S.fieldColor = hud.bowlColor; S.field = hud.field; S.hud = hud.hud; S.post = null; S.swing = null; S.stumpHit = null; S.banner = null; S.ringOn = true; S.waitNote = '';
        const r = Math.random(), len = need.bowlerType === 's' ? 4.5 + Math.random() * 2.5 : r < 0.08 ? 1.6 : r < 0.2 ? 9 : r < 0.35 ? 3.2 : 5.5 + Math.random() * 1.5;
        const delK = len < 2 ? 'yorker' : len > 8 ? 'bouncer' : 'good';
        const d = plan(need.bowlerType, delK, (Math.random() - 0.5) * 1.3, len, 0.3); S.d = d; S.bowlStart = now() + 0.5; d.tRel = S.bowlStart + d.runDur * 0.9 - 0 + 0; S.lastDel = delK;
        let done = false; const hitT = () => hitWindow(d);
        const finish = (swung, tq) => { if (done) return; done = true; S.mode = 'batwait'; ctl.innerHTML = ''; res({ swung, tq, dir: S.dir * Math.PI / 180, lift: S.shot === 'big', shot: swung ? S.shot : 'defend', delivery: delK, len, pressDt: swung ? S.swing.dt : 0 }); };
        S.swingFn = () => {
          const t = now(); if (done || t < S.bowlStart + 0.2) return;
          const dt = t - hitT(), a = Math.abs(dt), tq = a < 0.07 ? 1 : a < 0.14 ? 0.8 : a < 0.22 ? 0.55 : a < 0.32 ? 0.3 : 0.1;
          S.swing = { t0: t, dur: 0.24, lift: S.shot === 'big', dt, miss: tq < 0.3 };
          finish(true, tq);
        };
        S.autoLeave = setInterval(() => { if (!done && now() > hitT() + 0.28) { clearInterval(S.autoLeave); finish(false, 0.5); } else if (done) clearInterval(S.autoLeave); }, 50);
        batControls();
      });
    }
    function swing() { if (S.mode === 'bat' && S.swingFn) S.swingFn(); }

    /* ---------- bowling: user aims + releases, AI batter reacts ---------- */
    function bowl(need, hud) {
      return new Promise(res => {
        S.view = 'bowl'; S.mode = 'bowl'; S.lh = !!hud.lh; S.rp = null; S.batter = { name: need.batter.name, color: hud.batColor }; S.bowler = { name: need.bowler.name, color: hud.bowlColor, type: need.bowler.type };
        S.fieldColor = hud.bowlColor; S.field = hud.field; S.hud = hud.hud; S.post = null; S.swing = null; S.stumpHit = null; S.banner = null; S.d = null; S.ringOn = false; S.meter = null; S.waitNote = '';
        const opts = need.options.filter(k => k !== 'bouncer' || need.bouncers < 2); S.delivery = opts.indexOf(S.delivery) >= 0 ? S.delivery : opts[0]; S.target = { x: S.target.x || 0, z: IDEAL[S.delivery] || 6 };
        S.bowlResolve = res; S.bowlNeed = need; S.bowlOpts = opts; bowlControls(opts);
      });
    }
    function startBowl() {
      if (S.mode !== 'bowl') return; const need = S.bowlNeed; S.mode = 'bowlwait'; ctl.innerHTML = '<div class="mut small" style="text-align:center">Run up… press SPACE / tap to release at the right moment.</div>';
      const d = plan(need.bowler.type, S.delivery, S.target.x, S.target.z, 0); d.tRel = 0; S.d = d; d.runDur = need.bowler.type === 's' ? 1.5 : 2.0; S.bowlStart = now(); d.tRel = 9e9; S.planned = d;
      S.meter = { t0: now() + d.runDur * 0.3, dur: d.runDur * 0.7, cb: q => releaseWith(q) };
    }
    function releaseNow() { if (S.mode !== 'bowlwait' || !S.meter || S.meter.done) return; S.meter.done = true; const m = S.meter, p = clamp((now() - m.t0) / m.dur, 0, 1), q = clamp(1 - Math.abs(p - 0.5) / 0.5, 0, 1); releaseWith(q); }
    function releaseWith(meterQ) {
      if (S.mode !== 'bowlwait') return; S.mode = 'bowlbusy'; S.meter = null; ctl.innerHTML = '';
      const need = S.bowlNeed, del = S.delivery, lenMatch = 1 - Math.min(1, Math.abs(S.target.z - (IDEAL[del] || 6)) / 3), lineQ = 1 - Math.min(1, Math.abs(S.target.x) / 1.1);
      const acc = clamp(0.55 * meterQ + 0.25 * lenMatch + 0.2 * lineQ, 0, 1);
      const d = plan(need.bowler.type, del, S.target.x, S.target.z, (1 - acc) * 1.6); S.d = d;
      // keep the run-up in step: release when the bowler's arm comes over (u = 0.9)
      const elapsed = now() - S.bowlStart; d.runDur = Math.max(0.5, elapsed / 0.9); d.tRel = S.bowlStart + elapsed; S.planned = null;
      S.resolve = null; const out = { delivery: del, acc, meterQ, len: S.target.z, line: S.target.x, speed: S.spd || 1 };
      S.bowlResolve(out); S.bowlResolve = null;
    }

    /* ---------- result animation (both modes) ---------- */
    function result(ev, hudAfter) {
      return new Promise(res => {
        const d = S.d; if (!d) return res();
        const out = ev.wicket ? ev.outText || '' : '', extra = ev.extra;
        let kind = 'hit', dir = typeof ev.dir === 'number' ? ev.dir : (Math.random() - 0.5) * 1.2;
        const swung = !!S.swing, runs = ev.runs - (extra === 'w' || extra === 'nb' ? 1 : 0);
        const bowledT = ev.wicket && /^b |^lbw|hit wicket/i.test(out) && !/^c |^st |run out/i.test(out), lbw = ev.wicket && /^lbw/i.test(out);
        if (S.view === 'bowl') { S.swing = { t0: d.tRel + d.tHit - 0.13, dur: 0.24, lift: !!ev.boundary && ev.boundary === 6, dt: 0, miss: false }; dir = (Math.random() - 0.5) * 1.3; S.dir = dir * 180 / Math.PI; if (ev.boundary === 6) S.swing.lift = true; }
        if (extra === 'w') { kind = 'pass'; d.xHit = (Math.random() < 0.5 ? -1 : 1) * (1.1 + Math.random() * 0.4); S.swing = null; }
        else if (lbw) { kind = 'pad'; d.xHit = -0.1; d.hitH = 0.4; }
        else if (bowledT || (ev.wicket && /^st /i.test(out))) { kind = 'bowled'; d.xHit = clamp(d.xHit, -0.12, 0.12); d.hitH = Math.min(d.hitH, 0.42); if (S.view === 'bat' && S.swing && !bowledT) S.swing = null; }
        else if (!swung && S.view === 'bat') kind = 'pass';
        else if (S.view === 'bat' && S.swing && S.swing.miss && !ev.runs && !ev.wicket) kind = 'pass';
        if (kind === 'hit' && S.view === 'bat' && S.swing) { S.swing.t0 = Math.min(S.swing.t0, d.tRel + d.tHit - 0.12); if (S.swing.miss && (runs > 0 || ev.wicket)) { S.swing.miss = false; } S.swing.t0 = d.tRel + d.tHit - 0.12; }
        const caught = ev.wicket && /^c /i.test(out) || ev.drop;
        const dist = ev.boundary ? 72 : caught ? 28 : runs >= 3 ? 48 : runs === 2 ? 34 : runs === 1 ? 22 : 7;
        const hmax = ev.boundary === 6 ? 17 : caught ? 9 : (S.swing && S.swing.lift) ? 5 : 0;
        ev.dir = dir;
        S.post = { kind, dir, dist, hmax, T: ev.boundary === 6 ? 1.7 : ev.boundary ? 1.3 : caught ? 1.5 : 1.1, done: true, resolve: res, fin: false };
        if (kind === 'bowled') S.stumpHit = 1;
        const tag = kind === 'hit' ? ' ' + region(dir) : '';
        const big = ev.wicket ? 'OUT!' : ev.boundary === 6 ? 'SIX!' : ev.boundary === 4 ? 'FOUR!' : extra === 'w' ? 'WIDE' : extra === 'nb' ? 'NO BALL' : runs > 0 ? runs + (runs > 1 ? ' RUNS' : ' RUN') : 'DOT BALL';
        const small = ev.wicket ? out : (S.view === 'bat' && swung ? timingName(S.lastTq != null ? S.lastTq : 0.5) : '') + (kind === 'hit' ? ' · ' + region(dir) : '');
        S.banner = { big, small, color: ev.wicket ? '#ef4444' : ev.boundary ? '#fbbf24' : '#e5e7eb' }; S.tbanner = now() + (d.tRel + d.tHit - now()) + 0.15;
        if (kind === 'pass' || kind === 'bowled' || kind === 'pad') { S.post.T = 0.6; }
        // safety net: never get stuck if the browser throttles animation frames
        setTimeout(() => { if (S.post && S.post.resolve === res) { S.post.resolve = null; res(); } }, Math.max(2500, (d.tRel + d.tHit - now() + 3.2) * 1000));
      });
    }
    /* slow-motion replay from the opposite camera, then Continue */
    function offerReplay() {
      return new Promise(res => {
        const stopRp = () => { if (S.rp) { clearTimeout(S.rp.timer); S.rp = null; } if (S.rv) { S.view = S.rv; S.rv = null; } };
        const show = () => { ctl.innerHTML = '<div class="row" style="justify-content:center"><button id="rp">▶ Replay (slow-mo, other angle)</button><button class="pri" id="rc">Continue</button></div>'; ctl.querySelector('#rp').onclick = replay; ctl.querySelector('#rc').onclick = () => { stopRp(); ctl.innerHTML = ''; res(); }; };
        const replay = () => {
          if (!S.d) return; stopRp(); S.rv = S.view; S.view = S.view === 'bat' ? 'bowl' : 'bat';
          const g0 = S.bowlStart - 0.4, rate = 0.5, T = (S.d.tRel + S.d.tHit + ((S.post && S.post.T) || 1) + 0.8 - g0) / rate;
          S.rp = { wall0: now(), game0: g0, rate, timer: setTimeout(() => { stopRp(); show(); }, T * 1000) }; ctl.innerHTML = '<div class="mut small" style="text-align:center">REPLAY (slow motion)…</div>';
        };
        show();
      });
    }
    function setTq(q) { S.lastTq = q; }
    function idle(h) { S.mode = 'idle'; S.d = null; S.post = null; S.swing = null; S.banner = null; S.stumpHit = null; S.meter = null; S.ringOn = false; ctl.innerHTML = ''; if (h) { S.hud = h.hud; S.field = h.field; S.batter = h.batter; S.bowler = h.bowler; } }
    function note(t) { S.waitNote = t || ''; }
    function destroy() { dead = true; cancelAnimationFrame(raf); clearInterval(S.autoLeave); document.removeEventListener('keydown', key); }
    raf = requestAnimationFrame(frame);
    return { bat, bowl, result, idle, note, destroy, setTq, offerReplay, state: S };
  }
  root.CricketArcade = { create, region, timingName };
})(typeof window !== 'undefined' ? window : globalThis);
