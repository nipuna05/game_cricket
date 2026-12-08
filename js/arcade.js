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
    ['x', 'Lofted straight', 0, 'big'], ['c', 'Lofted cover', 38, 'big'], ['z', 'Push for a single', 15, 'rotate'], ['v', 'Late cut', 78, 'rotate'], ['t', 'Reverse sweep', 66, 'attack']
  ];
  function create(box) {
    box.innerHTML = '<div style="display:flex;justify-content:center"><canvas width="' + W + '" height="' + H + '" style="width:100%;max-width:440px;border-radius:12px;background:#0c1711;touch-action:none"></canvas></div><div class="arc-ctl" style="margin-top:8px"></div>';
    const cv = box.querySelector('canvas'), ctx = cv.getContext('2d'), ctl = box.querySelector('.arc-ctl');
    /* 3D: a WebGL canvas sits under the 2D canvas, which then only draws the overlays (HUD, timing ring, aim marker, banners). Falls back to the 2D scene if WebGL is missing. */
    let R3 = null; try { R3 = root.Arcade3D && !/[?&]flat=1/.test(root.location ? root.location.search + root.location.hash : '') ? root.Arcade3D.create({ W, H, F, HY }) : null; } catch (e) { R3 = null; }
    if (R3) { const holder = cv.parentNode; holder.style.position = 'relative'; holder.style.width = '100%'; holder.style.maxWidth = '440px'; holder.style.margin = '0 auto'; holder.style.display = 'block'; holder.insertBefore(R3.canvas, cv); cv.style.position = 'absolute'; cv.style.left = '0'; cv.style.top = '0'; cv.style.background = 'transparent'; cv.style.maxWidth = 'none'; }
    const D2 = !R3;
    /* full screen: the whole play area (stage + controls) goes full screen and the stage is sized to fit the screen height */
    const fsBtn = document.createElement('button'); fsBtn.type = 'button'; fsBtn.textContent = '⛶ Full screen'; fsBtn.className = 'btn ghost'; fsBtn.style.cssText = 'display:block;margin:6px auto 0;font-size:12px;padding:5px 12px';
    box.insertBefore(fsBtn, box.firstChild);
    const fsEl = () => document.fullscreenElement || document.webkitFullscreenElement;
    function fitFs() {
      const on = fsEl() === box, holder = cv.parentNode, cs = [cv].concat(R3 ? [R3.canvas] : []);
      box.style.background = on ? '#0b1410' : ''; box.style.overflow = on ? 'auto' : ''; box.style.padding = on ? '8px' : '';
      const mw = on ? Math.max(240, Math.min(innerWidth - 16, (innerHeight - 190) * W / H)) : 440;
      if (R3) holder.style.maxWidth = mw + 'px'; else holder.style.maxWidth = '';
      cs.forEach(c => { c.style.maxWidth = (R3 && c === cv) ? 'none' : mw + 'px'; });
      fsBtn.textContent = on ? '✕ Exit full screen' : '⛶ Full screen';
    }
    fsBtn.onclick = () => { try { if (fsEl()) (document.exitFullscreen || document.webkitExitFullscreen).call(document); else (box.requestFullscreen || box.webkitRequestFullscreen).call(box); } catch (e) { } };
    const povBtn = document.createElement('button'); povBtn.type = 'button'; povBtn.className = 'btn ghost'; povBtn.style.cssText = fsBtn.style.cssText; povBtn.style.display = R3 ? 'inline-block' : 'none';
    const povTxt = () => { povBtn.textContent = S.pov ? '👁 Back to bowler view' : '👁 Batter view (bowling)'; }; povBtn.textContent = '👁 Batter view (bowling)';
    povBtn.onclick = () => { S.pov = !S.pov; povTxt(); };
    const muteBtn = document.createElement('button'); muteBtn.type = 'button'; muteBtn.className = 'btn ghost'; muteBtn.style.cssText = fsBtn.style.cssText;
    const muteTxt = () => { muteBtn.textContent = root.CricketSound && root.CricketSound.muted ? '🔇 Sound off' : '🔊 Sound on'; }; muteTxt(); muteBtn.style.display = root.CricketSound ? 'inline-block' : 'none';
    muteBtn.onclick = () => { if (root.CricketSound) { root.CricketSound.setMuted(!root.CricketSound.muted); muteTxt(); } };
    fsBtn.style.display = 'inline-block'; fsBtn.style.margin = '6px 4px 0'; povBtn.style.margin = '6px 4px 0'; const bar = document.createElement('div'); bar.style.textAlign = 'center'; box.insertBefore(bar, box.firstChild); bar.appendChild(fsBtn); bar.appendChild(povBtn); bar.appendChild(muteBtn); muteBtn.style.margin = '6px 4px 0';
    if (!(box.requestFullscreen || box.webkitRequestFullscreen)) fsBtn.style.display = 'none';
    document.addEventListener('fullscreenchange', fitFs); document.addEventListener('webkitfullscreenchange', fitFs); root.addEventListener('resize', fitFs);
    const crowd = []; for (let i = 0; i < 420; i++) crowd.push([Math.random() * W, HY - 8 - Math.random() * 112, ['#e5e7eb', '#f59e0b', '#38bdf8', '#ef4444', '#a3e635', '#c084fc'][i % 6]]);
    const S = { view: 'bat', batter: { name: '', color: '#2563eb' }, bowler: { name: '', color: '#f59e0b', type: 'f' }, field: [], hud: { l1: '', l2: '', chips: [] }, ready: false,
      mode: 'idle', dir: 0, shot: 'attack', target: { x: 0, z: 6 }, delivery: 'good', t0: 0, d: null, swing: null, post: null, banner: null, tbanner: 0, meter: null, resolve: null, bowlStart: 0, lastEv: null, ringOn: false };
    let raf = 0, dead = false;
    const now = () => performance.now() / 1000;
    const tnow = () => S.rp ? S.rp.game0 + (now() - S.rp.wall0) * S.rp.rate : now();

    /* ---------- projection ---------- */
    const FV = () => S.view === 'bat' ? F * 0.78 : F;
    const cam = () => S.view === 'bat' ? { z: -7.4, y: 3.6 } : { z: PL + 10.5, y: 4.4 };
    function P(x, y, z) {
      const c = cam(), d = S.view === 'bat' ? z - c.z : c.z - z; if (d < 0.5) return null;
      const k = FV() / d; return { x: W / 2 + (S.view === 'bat' ? x : -x) * k, y: HY + (c.y - y) * k, k, d };
    }

    /* ---------- characters (back view, stylised) ---------- */
    function limb(a, b, w, col) { ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.lineWidth = w; ctx.lineCap = 'round'; ctx.strokeStyle = col; ctx.stroke(); }
    /* ---------- realistic back/front figure ---------- */
    const hexRgb = h => { const m = /^#?([0-9a-f]{6})$/i.exec(h || ''); if (!m) return null; const n = parseInt(m[1], 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
    const mix = (h, a) => { const c = hexRgb(h); if (!c) return h; const t = a < 0 ? 0 : 255, q = Math.abs(a); return 'rgb(' + c.map(v => Math.round(v + (t - v) * q)).join(',') + ')'; };
    const SKINS = ['#f1c9a5', '#e0ac82', '#c58c66', '#a8714c', '#7b4b2e', '#5a3420'], HAIRS = ['#15110e', '#241a12', '#3b2a1c', '#6b4a2b', '#111'];
    /* a stable look for each player, from the name: skin tone, hair, beard, build, glasses */
    function lookOf(name) {
      let h = 7; for (const c of String(name || 'x')) h = (h * 31 + c.charCodeAt(0)) >>> 0;
      return { skin: SKINS[h % 5], hair: HAIRS[(h >> 3) % HAIRS.length], beard: ((h >> 6) % 4) === 0, build: 0.94 + ((h >> 9) % 7) * 0.02, shades: ((h >> 12) % 5) === 0, bald: ((h >> 15) % 14) === 0 };
    }
    function taper(a, b, w0, w1, col) {
      const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L;
      ctx.beginPath(); ctx.moveTo(a[0] + nx * w0 / 2, a[1] + ny * w0 / 2); ctx.lineTo(b[0] + nx * w1 / 2, b[1] + ny * w1 / 2); ctx.lineTo(b[0] - nx * w1 / 2, b[1] - ny * w1 / 2); ctx.lineTo(a[0] - nx * w0 / 2, a[1] - ny * w0 / 2); ctx.closePath(); ctx.fillStyle = col; ctx.fill();
      ctx.beginPath(); ctx.arc(b[0], b[1], w1 / 2, 0, 7); ctx.fill();
    }
    /* opt: pads (batter), mirror (left-hander), trim (kit stripe colour), num (shirt number), name (back of shirt), crouch (keeper), umpire, look (lookOf) */
    function figure(px, py, k, pose, col, skin, away, opt) {
      if (!D2) return;
      opt = opt || {}; const lk = opt.look || {}; skin = lk.skin || skin; const hair = lk.hair || '#1b1b1b', bd = lk.build || 1;
      const big = k > 55, med = k > 26, lean = pose.lean || 0, trim = opt.trim || '#ffffff', umpire = !!opt.umpire;
      ctx.save(); if (opt.mirror) { ctx.translate(px, 0); ctx.scale(-1, 1); ctx.translate(-px, 0); }
      const sg = ctx.createRadialGradient(px + 0.1 * k, py, 0.02 * k, px + 0.1 * k, py, 0.55 * k); sg.addColorStop(0, 'rgba(0,0,0,.42)'); sg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.save(); ctx.translate(0, py); ctx.scale(1, 0.2); ctx.translate(0, -py); ctx.beginPath(); ctx.arc(px + 0.1 * k, py, 0.55 * k, 0, 7); ctx.fillStyle = sg; ctx.fill(); ctx.restore();   // soft ground shadow
      const crouch = opt.crouch ? 0.42 : 0, hipY = py - (0.88 - crouch) * k, hip = [px + lean * k * 0.3, hipY], sh = [px + lean * k, py - (1.45 - crouch * 1.5) * k], hw = 0.13 * k * bd, sw = 0.235 * k * bd;
      const ph = pose.legPhase || 0, lift = i => Math.max(0, i * Math.sin(ph)) * 0.28 * k + (pose.jump || 0) * k;
      const pants = umpire ? '#222a38' : (opt.whites === false ? mix(col, -0.2) : '#eef0f3');
      /* legs: tapered trousers, pads, boots */
      [-1, 1].forEach(sd => {
        const f = [px + sd * 0.16 * k, py - lift(sd)], h = [hip[0] + sd * hw, hip[1]], kn = [(h[0] + f[0]) / 2 + sd * (opt.crouch ? 0.22 : 0.02) * k, (h[1] + f[1]) / 2 - (opt.crouch ? 0.05 : 0) * k];
        taper(h, kn, 0.22 * k * bd, 0.17 * k, pants); taper(kn, f, 0.17 * k, 0.12 * k, pants);
        if (med) { ctx.strokeStyle = 'rgba(0,0,0,.12)'; ctx.lineWidth = Math.max(1, 0.012 * k); ctx.beginPath(); ctx.moveTo(h[0], h[1]); ctx.lineTo(kn[0], kn[1]); ctx.lineTo(f[0], f[1]); ctx.stroke(); }
        if (opt.pads) {
          const top = [kn[0], kn[1] - 0.06 * k], bot = [f[0], f[1] - 0.03 * k]; taper(top, bot, 0.25 * k, 0.2 * k, '#f8fafc'); ctx.fillStyle = '#e2e8f0'; ctx.beginPath(); ctx.ellipse(kn[0], kn[1] - 0.04 * k, 0.12 * k, 0.07 * k, 0, 0, 7); ctx.fill();
          if (big) { ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 1.2; [0.3, 0.55, 0.8].forEach(t => { const y = lerp(top[1], bot[1], t), x = lerp(top[0], bot[0], t); ctx.beginPath(); ctx.moveTo(x - 0.11 * k, y); ctx.lineTo(x + 0.11 * k, y); ctx.stroke(); ctx.fillStyle = '#475569'; ctx.fillRect(x - 0.02 * k, y - 0.015 * k, 0.04 * k, 0.03 * k); }); ctx.beginPath(); ctx.moveTo(top[0] - 0.05 * k, top[1]); ctx.lineTo(bot[0] - 0.05 * k, bot[1]); ctx.strokeStyle = 'rgba(148,163,184,.8)'; ctx.stroke(); }
        }
        ctx.fillStyle = '#0f172a'; ctx.beginPath(); ctx.moveTo(f[0] - 0.09 * k, f[1] - 0.05 * k); ctx.lineTo(f[0] + 0.09 * k, f[1] - 0.05 * k); ctx.quadraticCurveTo(f[0] + 0.13 * k, f[1] + 0.01 * k, f[0] + 0.1 * k, f[1] + 0.045 * k); ctx.lineTo(f[0] - 0.1 * k, f[1] + 0.045 * k); ctx.quadraticCurveTo(f[0] - 0.13 * k, f[1] + 0.01 * k, f[0] - 0.09 * k, f[1] - 0.05 * k); ctx.fill();
        ctx.fillStyle = '#f1f5f9'; ctx.fillRect(f[0] - 0.1 * k, f[1] + 0.03 * k, 0.2 * k, 0.018 * k); if (big) { ctx.fillStyle = '#facc15'; ctx.fillRect(f[0] - 0.05 * k, f[1] - 0.04 * k, 0.1 * k, 0.012 * k); }
      });
      /* torso: shaped shoulders, shaded shirt, collar, trim, back name and number */
      const body = () => { ctx.beginPath(); ctx.moveTo(sh[0] - sw, sh[1] + 0.05 * k); ctx.quadraticCurveTo(sh[0] - sw * 0.9, sh[1] - 0.03 * k, sh[0] - sw * 0.3, sh[1] - 0.04 * k); ctx.lineTo(sh[0] + sw * 0.3, sh[1] - 0.04 * k); ctx.quadraticCurveTo(sh[0] + sw * 0.9, sh[1] - 0.03 * k, sh[0] + sw, sh[1] + 0.05 * k); ctx.lineTo(hip[0] + hw * 1.3, hip[1] + 0.02 * k); ctx.lineTo(hip[0] - hw * 1.3, hip[1] + 0.02 * k); ctx.closePath(); };
      body(); const tg = ctx.createLinearGradient(sh[0] - sw, 0, sh[0] + sw, 0); tg.addColorStop(0, mix(col, 0.16)); tg.addColorStop(0.55, col); tg.addColorStop(1, mix(col, -0.28)); ctx.fillStyle = tg; ctx.fill();
      if (med) { ctx.save(); body(); ctx.clip(); ctx.strokeStyle = 'rgba(0,0,0,.14)'; ctx.lineWidth = Math.max(1, 0.012 * k); [-0.35, 0.3].forEach(o => { ctx.beginPath(); ctx.moveTo(sh[0] + o * sw, sh[1] + 0.12 * k); ctx.quadraticCurveTo(sh[0] + o * sw * 1.2, (sh[1] + hip[1]) / 2, hip[0] + o * hw, hip[1]); ctx.stroke(); }); ctx.restore(); }
      if (big && !umpire) { ctx.fillStyle = trim; ctx.fillRect(sh[0] - hw * 1.3, hip[1] - 0.03 * k, hw * 2.6, 0.035 * k); ctx.strokeStyle = trim; ctx.lineWidth = 0.025 * k; ctx.beginPath(); ctx.moveTo(sh[0] - sw * 0.93, sh[1] + 0.06 * k); ctx.lineTo(hip[0] - hw * 1.25, hip[1]); ctx.moveTo(sh[0] + sw * 0.93, sh[1] + 0.06 * k); ctx.lineTo(hip[0] + hw * 1.25, hip[1]); ctx.stroke(); }
      if (umpire && med) { ctx.fillStyle = '#e5e7eb'; ctx.fillRect(sh[0] - sw, sh[1] + 0.03 * k, sw * 2, 0.03 * k); }
      if (big && away && opt.num != null && !umpire) {
        ctx.save(); const cx = (sh[0] + hip[0]) / 2; if (opt.mirror) { ctx.translate(cx, 0); ctx.scale(-1, 1); ctx.translate(-cx, 0); }
        ctx.textAlign = 'center'; ctx.fillStyle = trim; if (opt.name) { const nm = String(opt.name).split(' ').pop().toUpperCase().slice(0, 12); ctx.font = 'bold 10px system-ui'; const wd = ctx.measureText(nm).width || 1, fs = Math.min(0.09 * k, 10 * (sw * 1.15) / wd); ctx.font = 'bold ' + Math.max(5, Math.round(fs * 10) / 10) + 'px system-ui'; ctx.fillText(nm, cx, sh[1] + 0.19 * k); }
        ctx.font = 'bold ' + Math.round(0.27 * k) + 'px system-ui'; ctx.fillText(String(opt.num), cx, sh[1] + 0.45 * k); ctx.restore();
      }
      /* arms: sleeve, forearm, glove or hand */
      const glove = opt.pads || opt.crouch;
      const arm = (s0, a, L) => {
        const el = [s0[0] + Math.sin(a) * L * 0.5 * k, s0[1] + Math.cos(a) * L * 0.5 * k], o = [s0[0] + Math.sin(a * 0.9 + 0.1) * L * k, s0[1] + Math.cos(a * 0.9 + 0.1) * L * k];
        taper(el, o, 0.1 * k, 0.075 * k, skin); taper(s0, el, 0.17 * k, 0.13 * k, umpire ? '#e5e7eb' : col);
        if (glove) { ctx.fillStyle = '#f8fafc'; ctx.beginPath(); ctx.ellipse(o[0], o[1], 0.1 * k, 0.085 * k, 0, 0, 7); ctx.fill(); if (big) { ctx.strokeStyle = '#64748b'; ctx.lineWidth = 1; ctx.stroke(); ctx.fillStyle = '#334155'; ctx.fillRect(o[0] - 0.07 * k, o[1] - 0.02 * k, 0.14 * k, 0.025 * k); } }
        else { ctx.fillStyle = skin; ctx.beginPath(); ctx.arc(o[0], o[1], 0.06 * k, 0, 7); ctx.fill(); }
        return o;
      };
      const sl = [sh[0] - sw * 0.92, sh[1] + 0.06 * k], sr = [sh[0] + sw * 0.92, sh[1] + 0.06 * k];
      /* with a bat both hands grip the handle (top hand = left for a right-hander) and the elbows bend to reach it */
      let hr, H2 = null;
      if (pose.bat != null) {
        const bt = pose.bat, dx0 = Math.sin(bt), dy0 = Math.cos(bt), up = clamp((Math.abs(bt) - 0.3) / 1.8, 0, 1);
        const H1 = [sh[0] + Math.sin(bt * 0.6) * 0.3 * k, sh[1] + (pose.low ? 0.78 : lerp(0.58, 0.12, up)) * k]; H2 = [H1[0] - dx0 * 0.11 * k, H1[1] - dy0 * 0.11 * k];
        const ik = (s0, h) => {
          const Ln = 0.31 * k, ex = h[0] - s0[0], ey = h[1] - s0[1], d = Math.hypot(ex, ey) || 1, cl = Math.min(d, 1.96 * Ln), ux = ex / d, uy = ey / d, hx = s0[0] + ux * cl, hy = s0[1] + uy * cl, hh = Math.sqrt(Math.max(0, Ln * Ln - (cl / 2) * (cl / 2)));
          const n1 = [-uy, ux], n2 = [uy, -ux], left = s0 === sl, pick = left ? (n1[0] < n2[0] ? n1 : n2) : (n1[0] > n2[0] ? n1 : n2), el = [s0[0] + ux * cl / 2 + pick[0] * hh, s0[1] + uy * cl / 2 + pick[1] * hh];
          taper(s0, el, 0.17 * k, 0.13 * k, umpire ? '#e5e7eb' : col); taper(el, [hx, hy], 0.1 * k, 0.075 * k, skin);
        };
        ik(sl, H2); ik(sr, H1); hr = H1;
      } else { arm(sl, pose.aL || 0, 0.58); hr = arm(sr, pose.aR || 0, 0.58); }
      if (pose.bat != null) {
        const dx = Math.sin(pose.bat), dy = Math.cos(pose.bat), at = d => [hr[0] + dx * d * k, hr[1] + dy * d * k], nx = -dy, ny = dx;
        taper(H2 || hr, at(0.3), 0.06 * k, 0.055 * k, '#1f2937'); if (big) { ctx.strokeStyle = '#475569'; ctx.lineWidth = 1; for (let g = 0.04; g < 0.28; g += 0.05) { const q = at(g); ctx.beginPath(); ctx.moveTo(q[0] + nx * 0.03 * k, q[1] + ny * 0.03 * k); ctx.lineTo(q[0] - nx * 0.03 * k, q[1] - ny * 0.03 * k); ctx.stroke(); } }
        const a = at(0.3), m = at(0.58), e = at(0.95), w1 = 0.07 * k, w2 = 0.135 * k;
        ctx.beginPath(); ctx.moveTo(a[0] + nx * w1 / 2, a[1] + ny * w1 / 2); ctx.lineTo(m[0] + nx * w2 / 2, m[1] + ny * w2 / 2); ctx.lineTo(e[0] + nx * w2 / 2, e[1] + ny * w2 / 2); ctx.lineTo(e[0] - nx * w2 / 2, e[1] - ny * w2 / 2); ctx.lineTo(m[0] - nx * w2 / 2, m[1] - ny * w2 / 2); ctx.lineTo(a[0] - nx * w1 / 2, a[1] - ny * w1 / 2); ctx.closePath();
        const bg = ctx.createLinearGradient(m[0] + nx * w2 / 2, m[1] + ny * w2 / 2, m[0] - nx * w2 / 2, m[1] - ny * w2 / 2); bg.addColorStop(0, '#f2dcab'); bg.addColorStop(0.5, '#e3c58d'); bg.addColorStop(1, '#b8924f'); ctx.fillStyle = bg; ctx.fill();
        if (big) { ctx.strokeStyle = '#8a6a35'; ctx.lineWidth = 1; ctx.stroke(); const s1 = at(0.66); ctx.fillStyle = col; ctx.fillRect(s1[0] - 0.03 * k, s1[1] - 0.03 * k, 0.06 * k, 0.07 * k); }
        [H2 || hr, hr].forEach(g => { ctx.fillStyle = '#f8fafc'; ctx.beginPath(); ctx.ellipse(g[0], g[1], 0.085 * k, 0.07 * k, 0, 0, 7); ctx.fill(); if (big) { ctx.strokeStyle = '#64748b'; ctx.lineWidth = 1; ctx.stroke(); ctx.fillStyle = '#334155'; ctx.fillRect(g[0] - 0.06 * k, g[1] - 0.012 * k, 0.12 * k, 0.02 * k); } });   // gloves wrap the handle
      }
      if (pose.ball) { ctx.beginPath(); ctx.arc(hr[0], hr[1] - 0.06 * k, 0.05 * k, 0, 7); ctx.fillStyle = '#e11d48'; ctx.fill(); if (big) { ctx.strokeStyle = '#fff'; ctx.lineWidth = 1; ctx.stroke(); } }
      /* neck, head, face, hair, headgear */
      const hd = [sh[0] + (opt.crouch ? 0.05 * k : 0), sh[1] - 0.22 * k], hr2 = 0.115 * k;
      taper([hd[0], hd[1] + 0.05 * k], [sh[0], sh[1] - 0.02 * k], 0.12 * k, 0.15 * k, mix(skin, -0.08));
      ctx.fillStyle = skin; ctx.beginPath(); ctx.ellipse(hd[0], hd[1], hr2 * 0.92, hr2 * 1.12, 0, 0, 7); ctx.fill();
      if (big) { ctx.fillStyle = mix(skin, -0.12); [-1, 1].forEach(s2 => { ctx.beginPath(); ctx.ellipse(hd[0] + s2 * hr2 * 0.95, hd[1] + 0.01 * k, 0.02 * k, 0.035 * k, 0, 0, 7); ctx.fill(); }); }
      const hasHelmet = !!pose.helmet, hasCap = !hasHelmet && !umpire && !opt.crouch;
      if (away && !lk.bald && !hasHelmet) { ctx.fillStyle = hair; ctx.beginPath(); ctx.ellipse(hd[0], hd[1] + 0.01 * k, hr2 * 0.95, hr2 * 1.08, 0, Math.PI * 0.05, Math.PI * 0.95, true); ctx.fill(); }
      if (!away) {
        if (lk.beard && big) { ctx.fillStyle = hair; ctx.beginPath(); ctx.ellipse(hd[0], hd[1] + hr2 * 0.55, hr2 * 0.78, hr2 * 0.55, 0, 0, Math.PI); ctx.fill(); ctx.fillStyle = mix(skin, -0.25); ctx.fillRect(hd[0] - hr2 * 0.25, hd[1] + hr2 * 0.55, hr2 * 0.5, hr2 * 0.07); }
        if (big) {
          if (lk.shades) { ctx.fillStyle = '#0b0f17'; ctx.fillRect(hd[0] - hr2 * 0.78, hd[1] - hr2 * 0.2, hr2 * 0.68, hr2 * 0.34); ctx.fillRect(hd[0] + hr2 * 0.1, hd[1] - hr2 * 0.2, hr2 * 0.68, hr2 * 0.34); ctx.fillRect(hd[0] - hr2 * 0.1, hd[1] - hr2 * 0.1, hr2 * 0.2, hr2 * 0.07); }
          else { ctx.fillStyle = '#f8fafc'; [-1, 1].forEach(s2 => { ctx.beginPath(); ctx.ellipse(hd[0] + s2 * hr2 * 0.38, hd[1] - hr2 * 0.05, hr2 * 0.17, hr2 * 0.1, 0, 0, 7); ctx.fill(); }); ctx.fillStyle = '#111'; [-1, 1].forEach(s2 => { ctx.beginPath(); ctx.arc(hd[0] + s2 * hr2 * 0.38, hd[1] - hr2 * 0.05, hr2 * 0.07, 0, 7); ctx.fill(); }); ctx.strokeStyle = hair; ctx.lineWidth = Math.max(1, 0.012 * k); [-1, 1].forEach(s2 => { ctx.beginPath(); ctx.moveTo(hd[0] + s2 * hr2 * 0.2, hd[1] - hr2 * 0.27); ctx.lineTo(hd[0] + s2 * hr2 * 0.6, hd[1] - hr2 * 0.3); ctx.stroke(); }); }
          ctx.strokeStyle = mix(skin, -0.3); ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(hd[0], hd[1] - hr2 * 0.05); ctx.lineTo(hd[0] - 0.01 * k, hd[1] + hr2 * 0.3); ctx.stroke(); ctx.beginPath(); ctx.moveTo(hd[0] - hr2 * 0.25, hd[1] + hr2 * 0.6); ctx.lineTo(hd[0] + hr2 * 0.25, hd[1] + hr2 * 0.6); ctx.stroke();
        } else { ctx.fillStyle = '#111'; ctx.fillRect(hd[0] - 0.05 * k, hd[1] - 0.02 * k, 0.025 * k, 0.025 * k); ctx.fillRect(hd[0] + 0.025 * k, hd[1] - 0.02 * k, 0.025 * k, 0.025 * k); }
      }
      if (hasHelmet) {
        const hg = ctx.createLinearGradient(hd[0] - hr2, 0, hd[0] + hr2, 0); hg.addColorStop(0, mix('#1e3a8a', 0.25)); hg.addColorStop(1, mix('#1e3a8a', -0.3));
        ctx.fillStyle = hg; ctx.beginPath(); ctx.ellipse(hd[0], hd[1] - 0.015 * k, hr2 * 1.12, hr2 * 1.1, 0, Math.PI, 0); ctx.lineTo(hd[0] + hr2 * 1.12, hd[1] + 0.03 * k); ctx.lineTo(hd[0] - hr2 * 1.12, hd[1] + 0.03 * k); ctx.closePath(); ctx.fill();
        ctx.fillStyle = trim; ctx.fillRect(hd[0] - hr2 * 1.1, hd[1] - 0.045 * k, hr2 * 2.2, 0.018 * k);
        if (away) { ctx.fillStyle = '#0f172a'; ctx.fillRect(hd[0] - hr2 * 0.9, hd[1] + 0.03 * k, hr2 * 1.8, 0.05 * k); ctx.strokeStyle = '#475569'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(hd[0] - hr2 * 0.75, hd[1] + 0.08 * k); ctx.lineTo(hd[0] - hr2 * 0.5, hd[1] + 0.16 * k); ctx.moveTo(hd[0] + hr2 * 0.75, hd[1] + 0.08 * k); ctx.lineTo(hd[0] + hr2 * 0.5, hd[1] + 0.16 * k); ctx.stroke(); }
        else if (big) { ctx.fillStyle = '#0f172a'; ctx.fillRect(hd[0] - hr2 * 1.1, hd[1] - 0.04 * k, hr2 * 2.2, 0.025 * k); ctx.strokeStyle = '#d1d5db'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(hd[0] - hr2 * 0.95, hd[1] - 0.01 * k); ctx.lineTo(hd[0] - hr2 * 0.95, hd[1] + hr2 * 0.9); ctx.lineTo(hd[0] + hr2 * 0.95, hd[1] + hr2 * 0.9); ctx.lineTo(hd[0] + hr2 * 0.95, hd[1] - 0.01 * k); for (let g = -2; g <= 2; g++) { ctx.moveTo(hd[0] + g * hr2 * 0.4, hd[1]); ctx.lineTo(hd[0] + g * hr2 * 0.4, hd[1] + hr2 * 0.9); } for (let g = 1; g <= 2; g++) { ctx.moveTo(hd[0] - hr2 * 0.95, hd[1] + g * hr2 * 0.3); ctx.lineTo(hd[0] + hr2 * 0.95, hd[1] + g * hr2 * 0.3); } ctx.stroke(); }
      } else if (umpire) {
        ctx.fillStyle = '#f8fafc'; ctx.beginPath(); ctx.ellipse(hd[0], hd[1] - 0.05 * k, hr2 * 1.5, 0.04 * k, 0, 0, 7); ctx.fill(); ctx.beginPath(); ctx.ellipse(hd[0], hd[1] - 0.07 * k, hr2 * 0.95, hr2 * 0.8, 0, Math.PI, 0); ctx.fill(); ctx.fillStyle = '#cbd5e1'; ctx.fillRect(hd[0] - hr2, hd[1] - 0.07 * k, hr2 * 2, 0.012 * k);
      } else if (hasCap) {
        const cg = ctx.createLinearGradient(hd[0] - hr2, 0, hd[0] + hr2, 0); cg.addColorStop(0, mix(col, 0.15)); cg.addColorStop(1, mix(col, -0.3)); ctx.fillStyle = cg; ctx.beginPath(); ctx.ellipse(hd[0], hd[1] - 0.02 * k, hr2 * 1.05, hr2 * 1.05, 0, Math.PI, 0); ctx.lineTo(hd[0] + hr2 * 1.05, hd[1] - 0.005 * k); ctx.lineTo(hd[0] - hr2 * 1.05, hd[1] - 0.005 * k); ctx.closePath(); ctx.fill();
        if (!away) { ctx.fillStyle = mix(col, -0.35); ctx.beginPath(); ctx.ellipse(hd[0], hd[1] - 0.005 * k, hr2 * 1.12, 0.035 * k, 0, 0, Math.PI); ctx.fill(); } else if (big) { ctx.fillStyle = mix(col, -0.3); ctx.fillRect(hd[0] - 0.02 * k, hd[1] - hr2 * 0.7, 0.04 * k, 0.04 * k); }
      } else if (opt.crouch) { ctx.fillStyle = hair; ctx.beginPath(); ctx.ellipse(hd[0], hd[1] - 0.02 * k, hr2 * 0.98, hr2 * 0.95, 0, Math.PI, 0); ctx.fill(); }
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
      if (S.react && S.react.out && t - S.react.t0 > 0.25) { p.bat = 0.5; p.aL = 0.3; p.aR = 0.3; p.lean = 0.12; return p; }   // out: bat lowered, head down
      const sw = S.swing;
      if (sw) {
        const s = clamp((t - sw.t0) / sw.dur, 0, 1), dirn = clamp(S.dir / 80, -1, 1), e = ease(s);
        const leg = dirn < -0.12, mg = Math.abs(dirn); let start = leg ? 1.9 - 0.4 * mg : -1.9 + 0.5 * dirn; let end = sw.lift ? (leg ? -2.6 : 2.5) : leg ? -(1.2 + 1.0 * mg) : 1.3 + 0.9 * dirn;   // leg-side shots sweep across the body the other way
        if (S.stroke === 't' && S.shot !== 'defend') { start = -1.0; end = 1.55; p.low = true; p.lean = 0.16; }
        if (S.shot === 'defend') { start = -0.55; end = 0.08 + 0.25 * dirn; p.lean = 0.1; }
        p.bat = lerp(start, end, e); p.aR = p.bat * 0.5 + 0.3; p.aL = p.bat * 0.5 + 0.3; p.lean = 0.12 * Math.sin(s * Math.PI) * (dirn || 0.4);
        if (sw.miss && s > 0.6) { p.lean *= 1.6; }
      } else if ((S.mode === 'bat' || S.mode === 'batwait' || S.rp) && S.ballInFlight) { p.bat = -0.7; p.aR = 0.7; p.aL = 0.7; }  // backlift while the ball is coming
      return p;
    }

    /* ---------- scene drawing ---------- */
    /* stadium backdrop (sky, floodlights, tiered stands with a crowd, ad boards) is drawn once into an offscreen layer */
    let bgc = null;
    function buildBg() {
      const c = document.createElement('canvas'); c.width = W; c.height = HY; const g = c.getContext('2d');
      let sd = 12345; const rnd = () => (sd = (sd * 1664525 + 1013904223) >>> 0) / 4294967296;
      const sk = g.createLinearGradient(0, 0, 0, HY); sk.addColorStop(0, '#080f24'); sk.addColorStop(0.45, '#173561'); sk.addColorStop(0.8, '#4d6491'); sk.addColorStop(1, '#d98f6c'); g.fillStyle = sk; g.fillRect(0, 0, W, HY);
      for (let i = 0; i < 45; i++) { g.fillStyle = 'rgba(255,255,255,' + (0.2 + rnd() * 0.5).toFixed(2) + ')'; g.fillRect(rnd() * W, rnd() * 80, 1.3, 1.3); }
      // floodlight towers
      [46, W - 46].forEach(x => {
        g.fillStyle = '#232a38'; g.fillRect(x - 2.5, 26, 5, HY - 150);
        const gl = g.createRadialGradient(x, 24, 4, x, 24, 95); gl.addColorStop(0, 'rgba(255,246,205,.55)'); gl.addColorStop(1, 'rgba(255,246,205,0)'); g.fillStyle = gl; g.fillRect(x - 100, 0, 200, 130);
        g.fillStyle = '#1b212d'; g.fillRect(x - 24, 10, 48, 30);
        for (let a = 0; a < 3; a++) for (let b = 0; b < 6; b++) { g.fillStyle = '#fff7d6'; g.beginPath(); g.arc(x - 20 + b * 8, 17 + a * 9, 2.4, 0, 7); g.fill(); }
      });
      // stands
      const st = g.createLinearGradient(0, HY - 128, 0, HY); st.addColorStop(0, '#3b455a'); st.addColorStop(1, '#131925'); g.fillStyle = st; g.fillRect(0, HY - 128, W, 128);
      g.fillStyle = '#0c111a'; g.fillRect(0, HY - 133, W, 6); g.fillStyle = 'rgba(255,255,255,.1)'; g.fillRect(0, HY - 127, W, 1);
      const shirts = ['#e5e7eb', '#f59e0b', '#38bdf8', '#ef4444', '#a3e635', '#c084fc', '#fb7185', '#2563eb'], skins = ['#e0ac82', '#c58c66', '#8d5a3b', '#f1c9a5'];
      for (let row = 0; row < 6; row++) {
        const y = HY - 122 + row * 17; g.fillStyle = 'rgba(0,0,0,.3)'; g.fillRect(0, y + 14, W, 3); g.fillStyle = 'rgba(255,255,255,.05)'; g.fillRect(0, y + 13, W, 1);
        for (let x = (row % 2) * 4; x < W; x += 7) {
          if (rnd() < 0.87) { g.fillStyle = shirts[(rnd() * shirts.length) | 0]; g.fillRect(x, y + 6, 5, 8); g.fillStyle = skins[(rnd() * skins.length) | 0]; g.beginPath(); g.arc(x + 2.5, y + 4, 2.4, 0, 7); g.fill(); }
          else { g.fillStyle = '#1d3a8a'; g.fillRect(x, y + 9, 5, 5); }
        }
      }
      // ad boards and rope
      const ads = ['#c026d3', '#0ea5e9', '#f97316', '#16a34a', '#e11d48', '#eab308'];
      for (let x = 0, i = 0; x < W; x += 44, i++) { g.fillStyle = ads[i % ads.length]; g.fillRect(x, HY - 14, 44, 12); g.fillStyle = 'rgba(255,255,255,.85)'; g.fillRect(x + 6, HY - 10, 18, 3); g.fillRect(x + 6, HY - 6, 28, 2); g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(x, HY - 14, 1, 12); }
      g.fillStyle = '#e5e7eb'; g.fillRect(0, HY - 2, W, 2);
      return c;
    }
    function ground() {
      if (!D2) return;
      if (!bgc) bgc = buildBg(); ctx.drawImage(bgc, 0, 0);
      for (let i = 0; i < 7; i++) { ctx.fillStyle = 'rgba(255,255,255,' + (0.35 + Math.random() * 0.5).toFixed(2) + ')'; ctx.fillRect(Math.random() * W, HY - 120 + Math.random() * 100, 2, 2); }   // camera flashes
      for (let i = 0; i < 20; i++) { const za = S.view === 'bat' ? -4.4 + i * 4 : PL + 4.4 - i * 4, zb = S.view === 'bat' ? za + 4 : za - 4; const a = P(0, 0, za), b = P(0, 0, zb); const ya = a ? a.y : H, yb = b ? b.y : HY; ctx.fillStyle = i % 2 ? '#1c6636' : '#2a8a45'; ctx.fillRect(0, Math.min(ya, yb), W, Math.abs(ya - yb) + 1); }
      ctx.fillStyle = '#26803f'; ctx.fillRect(0, HY, W, 2);
      const hz = ctx.createLinearGradient(0, HY, 0, HY + 150); hz.addColorStop(0, 'rgba(200,225,205,.30)'); hz.addColorStop(1, 'rgba(200,225,205,0)'); ctx.fillStyle = hz; ctx.fillRect(0, HY, W, 150);   // haze at the far boundary
      const sh = ctx.createLinearGradient(0, HY + 150, 0, H); sh.addColorStop(0, 'rgba(0,0,0,0)'); sh.addColorStop(1, 'rgba(0,0,0,.28)'); ctx.fillStyle = sh; ctx.fillRect(0, HY + 150, W, H - HY - 150);
    }
    function pitch() {
      if (!D2) return;
      const corners = [[-1.525, -2.2], [1.525, -2.2], [1.525, PL + 2.2], [-1.525, PL + 2.2]].map(c => P(c[0], 0, c[1] * (S.view === 'bat' ? 1 : 1))).filter(Boolean);
      const a = P(-1.525, 0, S.view === 'bat' ? -2.2 : PL + 2.2), b = P(1.525, 0, S.view === 'bat' ? -2.2 : PL + 2.2), c = P(1.525, 0, S.view === 'bat' ? PL + 2.2 : -2.2), d = P(-1.525, 0, S.view === 'bat' ? PL + 2.2 : -2.2);
      if (!a || !b || !c || !d) return;
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.lineTo(c.x, c.y); ctx.lineTo(d.x, d.y); ctx.closePath(); const pg = ctx.createLinearGradient(0, Math.min(a.y, c.y), 0, Math.max(a.y, c.y)); pg.addColorStop(0, '#bda26a'); pg.addColorStop(0.5, '#d2b985'); pg.addColorStop(1, '#c4aa72'); ctx.fillStyle = pg; ctx.fill(); ctx.lineWidth = 1.5; ctx.strokeStyle = 'rgba(70,52,24,.35)'; ctx.stroke();
      [[1.4, 0.55], [PL - 1.4, 0.55], [2.6, 0.35], [PL - 2.6, 0.35]].forEach(w => { const q = P(0, 0, w[0]); if (q) { ctx.beginPath(); ctx.ellipse(q.x, q.y, w[1] * 1.2 * q.k, 0.5 * q.k * 0.3, 0, 0, 7); ctx.fillStyle = 'rgba(96,74,40,.22)'; ctx.fill(); } });   // worn patches at the creases
      for (let i = 0; i < 9; i++) { const zz = 2 + (i * 2.07) % 16, xx = Math.sin(i * 12.9) * 0.55, q = P(xx, 0, zz), q2 = P(xx + 0.25, 0, zz + 0.4); if (q && q2) { ctx.beginPath(); ctx.moveTo(q.x, q.y); ctx.lineTo(q2.x, q2.y); ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(80,60,30,.28)'; ctx.stroke(); } }   // hairline cracks
      const line = (z, hw, w) => { const p1 = P(-hw, 0, z), p2 = P(hw, 0, z); if (p1 && p2) { ctx.beginPath(); ctx.moveTo(p1.x, p1.y); ctx.lineTo(p2.x, p2.y); ctx.lineWidth = w * p1.k / 120; ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.stroke(); } };
      line(0, 1.32, 2.5); line(1.22, 1.32, 2.5); line(PL, 1.32, 2.5); line(PL - 1.22, 1.32, 2.5);
      const side = (x, z0, z1) => { const p1 = P(x, 0, z0), p2 = P(x, 0, z1); if (p1 && p2) { ctx.beginPath(); ctx.moveTo(p1.x, p1.y); ctx.lineTo(p2.x, p2.y); ctx.lineWidth = 2.2 * p1.k / 120; ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.stroke(); } };
      [-1.32, 1.32].forEach(x => { side(x, 1.22, 0); side(x, PL - 1.22, PL); });
    }
    function stumps(z, hit) {
      if (!D2) return;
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
      const b = ballWorld(t); if (!b) return; if (!D2) return b; const p = P(b.x, b.y, b.z), sh = P(b.x, 0, b.z); if (!p) return;
      if (sh && b.y > 0.05) { ctx.beginPath(); ctx.ellipse(sh.x, sh.y, 0.1 * sh.k, 0.035 * sh.k, 0, 0, 7); ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.fill(); }
      const r = Math.max(2.5, 0.07 * p.k);
      if (!S.trail || S.trailD !== S.d) { S.trail = []; S.trailD = S.d; }
      if (!b.ended) { S.trail.push([p.x, p.y, r]); if (S.trail.length > 9) S.trail.shift(); }
      S.trail.forEach((q, i) => { ctx.beginPath(); ctx.arc(q[0], q[1], q[2] * (0.35 + 0.6 * i / S.trail.length), 0, 7); ctx.fillStyle = 'rgba(255,90,110,' + (0.04 + 0.2 * i / S.trail.length).toFixed(2) + ')'; ctx.fill(); });
      const gl = ctx.createRadialGradient(p.x, p.y, r * 0.5, p.x, p.y, r * 3); gl.addColorStop(0, 'rgba(255,120,140,.45)'); gl.addColorStop(1, 'rgba(255,120,140,0)'); ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(p.x, p.y, r * 3, 0, 7); ctx.fill();
      const bg2 = ctx.createRadialGradient(p.x - r * 0.35, p.y - r * 0.35, r * 0.1, p.x, p.y, r); bg2.addColorStop(0, '#ff7a90'); bg2.addColorStop(1, '#a30d2b'); ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, 7); ctx.fillStyle = bg2; ctx.fill();
      ctx.beginPath(); ctx.arc(p.x, p.y, r, Math.PI * 0.15, Math.PI * 0.85); ctx.lineWidth = Math.max(1, r * 0.22); ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.stroke();   // seam
      return b;
    }

    /* bounce dust and bat-contact flash, derived from the clock so slow-motion replays show them too */
    function effects(t) {
      const d = S.d; if (!d) return; const tb = t - (d.tRel + d.tB), th = t - (d.tRel + d.tHit);
      if (tb > 0 && tb < 0.5) { const q = P(d.xB, 0, d.zB); if (q) { const u = tb / 0.5; for (let i = 0; i < 5; i++) { const a = i * 1.3 + 0.4; ctx.beginPath(); ctx.arc(q.x + Math.cos(a) * u * 0.32 * q.k, q.y - u * 0.18 * q.k - Math.abs(Math.sin(a)) * u * 0.12 * q.k, (0.05 + 0.1 * u) * q.k, 0, 7); ctx.fillStyle = 'rgba(214,190,140,' + (0.45 * (1 - u)).toFixed(2) + ')'; ctx.fill(); } } }
      if (S.post && S.post.kind === 'hit' && th > 0 && th < 0.2) { const q = P(d.xHit, d.hitH, 1.0); if (q) { const u = th / 0.2; ctx.save(); ctx.translate(q.x, q.y); ctx.globalAlpha = 1 - u; ctx.strokeStyle = '#fff6c2'; ctx.lineWidth = 2; for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5, r0 = (0.06 + 0.1 * u) * q.k, r1 = r0 + (0.09 + 0.12 * u) * q.k; ctx.beginPath(); ctx.moveTo(Math.cos(a) * r0, Math.sin(a) * r0); ctx.lineTo(Math.cos(a) * r1, Math.sin(a) * r1); ctx.stroke(); } ctx.restore(); } }
    }

    /* ---------- ball cam: broadcast-style follow camera for what happens after the shot ----------
       Everything is computed from the match clock (u = seconds since bat/ball contact), so slow-motion replays show it too. */
    const CC = { x: 0, z: PL / 2 }, ROPE = 70, BOWLER_AT = [0.9, PL - 3];
    function setupCam(d, po, runs, caught, ev, out, tc) {
      const lhS = S.lh ? -1 : 1, A = [d.xHit, 1.0], boundary = !!ev.boundary;
      let E = [d.xHit + Math.sin(po.dir) * po.dist * lhS, 1 + Math.cos(po.dir) * po.dist];
      const vx = E[0] - CC.x, vz = E[1] - CC.z, vl = Math.hypot(vx, vz) || 1;
      if (boundary) E = [CC.x + vx / vl * (ROPE + 2), CC.z + vz / vl * (ROPE + 2)];
      else if (vl > ROPE - 4) E = [CC.x + vx / vl * (ROPE - 4), CC.z + vz / vl * (ROPE - 4)];
      const fl = S.field.map(f => fxz(f));
      let ch = 0, bd = 1e9; fl.forEach((f, i) => { const dd = Math.hypot(f.x - E[0], f.z - E[1]); if (dd < bd) { bd = dd; ch = i; } });
      const P0 = [fl[ch].x, fl[ch].z], Tf = po.T;
      const Pt = boundary ? [E[0] - vx / vl * 1.5, E[1] - vz / vl * 1.5] : E, dist = Math.hypot(Pt[0] - P0[0], Pt[1] - P0[1]);
      const tA = caught ? Math.max(0.4, Tf - 0.12) : boundary ? Math.max(dist / 8, Tf) + 0.4 : Math.max(dist / 8, Tf * 0.95);
      const ro = ev.wicket && /^run out/i.test(out);
      const thr = ro || runs % 2 === 0 && runs > 0 ? [0.1, 0.4] : runs % 2 === 1 ? [0.3, PL - 0.4] : BOWLER_AT;
      const tP = tA + 0.32, tT = clamp(Math.hypot(thr[0] - Pt[0], thr[1] - Pt[1]) / 21, 0.45, 1.5), tR = tP + tT;
      let T;
      if (caught) T = Tf + 2.4; else if (boundary) T = tA + 1.6; else T = Math.max(tR, 0.45 + 1.2 * runs) + 1.3;
      T = Math.min(T, 6.8);
      const tSig = ev.wicket ? (ro ? tR + 0.3 : Tf + 0.5) : ev.boundary ? Tf * 0.8 : null;
      S.cam = { tc, t0: tc + 0.28, T: T - 0.28, A, E, Tf, hmax: po.hmax, caught, boundary, runs, ro, out: !!ev.wicket, ch, P0, Pt, tA, tP, tT, tR, thr, fl, tSig, six: ev.boundary === 6 };
    }
    function camState(C, u) {
      const e = v => 1 - Math.pow(1 - clamp(v, 0, 1), 1.8), A = C.A, E = C.E;
      const chp = uu => { const v = clamp(uu / C.tA, 0, 1), w = 1 - (1 - v) * (1 - v); return [lerp(C.P0[0], C.Pt[0], w), lerp(C.P0[1], C.Pt[1], w)]; };
      let ball;
      if (u <= C.Tf) { const v = clamp(u / C.Tf, 0, 1); ball = { x: lerp(A[0], E[0], e(v)), z: lerp(A[1], E[1], e(v)), h: C.hmax > 0.6 ? C.hmax * 4 * v * (1 - v) + 0.2 : 0.12 + 0.15 * Math.abs(Math.sin(v * 14)) * (1 - v) }; }
      else if (C.caught) { const p = chp(u); ball = { x: p[0], z: p[1], h: 1.3 }; }
      else if (C.boundary) ball = { x: E[0], z: E[1], h: 0 };
      else if (u < C.tA) ball = { x: E[0], z: E[1], h: 0.1 };
      else if (u < C.tP) { const p = chp(u); ball = { x: p[0], z: p[1], h: 0.7 }; }
      else if (u < C.tR) { const v = (u - C.tP) / C.tT; ball = { x: lerp(C.Pt[0], C.thr[0], v), z: lerp(C.Pt[1], C.thr[1], v), h: 0.9 + 1.1 * Math.sin(Math.PI * v) }; }
      else ball = { x: C.thr[0], z: C.thr[1], h: 0.7 };
      const fp = (i, uu) => {
        if (i === C.ch) return chp(uu);
        const f = C.fl[i], b = uu <= C.Tf ? (() => { const v = clamp(uu / C.Tf, 0, 1); return [lerp(C.A[0], C.E[0], e(v)), lerp(C.A[1], C.E[1], e(v))]; })() : C.E, k = 0.1 * ease(clamp(uu / 1.5, 0, 1)), cel = C.caught ? ease(clamp((uu - C.Tf) / 1.1, 0, 1)) * 0.8 : 0, cp = chp(uu);
        return [f.x + (b[0] - f.x) * k + (cp[0] - f.x) * cel, f.z + (b[1] - f.z) * k + (cp[1] - f.z) * cel];
      };
      return { ball, chp, fp };
    }
    function drawCam(t) {
      const C = S.cam, u = t - C.tc, st = camState(C, u), zb = C.boundary ? 1.35 : 1.7, zoom = lerp(1.0, zb, ease(clamp((u - 0.28) / 0.7, 0, 1)));
      const sc = 3.0 * zoom, kf = 15 + 6.5 * zoom, YS = 0.66;
      const tg = uu => { const s = camState(C, Math.max(0.28, uu)).ball; return [s.x, s.z]; }, a = tg(u), b = tg(u - 0.25), c2 = tg(u - 0.5), cx0 = (a[0] + b[0] + c2[0]) / 3, cz0 = (a[1] + b[1] + c2[1]) / 3;
      const toS = (x, z) => [W / 2 + (x - cx0) * sc, H * 0.5 - (z - cz0) * sc * YS];
      ctx.globalAlpha = clamp((u - 0.28) / 0.15, 0, 1); ctx.fillStyle = '#0b111a'; ctx.fillRect(0, 0, W, H);
      const gc = toS(CC.x, CC.z), ring = (r, w, col, dash) => { ctx.beginPath(); ctx.ellipse(gc[0], gc[1], r * sc, r * sc * YS, 0, 0, 7); ctx.lineWidth = w; ctx.strokeStyle = col; if (dash) ctx.setLineDash(dash); ctx.stroke(); ctx.setLineDash([]); };
      const ads = ['#c026d3', '#0ea5e9', '#f97316', '#16a34a', '#e11d48', '#eab308'];
      for (let i = 0; i < 36; i++) { ctx.beginPath(); ctx.ellipse(gc[0], gc[1], (ROPE + 2.2) * sc, (ROPE + 2.2) * sc * YS, 0, i * Math.PI / 18, (i + 1) * Math.PI / 18 + 0.01); ctx.lineWidth = 3 * sc * YS; ctx.strokeStyle = ads[i % 6]; ctx.stroke(); }
      for (let i = 14; i >= 1; i--) { ctx.beginPath(); ctx.ellipse(gc[0], gc[1], ROPE * sc * i / 14, ROPE * sc * YS * i / 14, 0, 0, 7); ctx.fillStyle = i % 2 ? '#25813f' : '#2c8d48'; ctx.fill(); }
      ring(ROPE, 3, '#f1f5f9'); ring(27.4, 1.5, 'rgba(255,255,255,.5)', [6, 6]);
      const pq = [[-1.52, 0], [1.52, 0], [1.52, PL], [-1.52, PL]].map(p => toS(p[0], p[1])); ctx.beginPath(); pq.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.closePath(); ctx.fillStyle = '#cdb27c'; ctx.fill();
      [[0, 1.22], [PL, PL - 1.22]].forEach(z => { const l = toS(-1.4, z[1]), r = toS(1.4, z[1]); ctx.beginPath(); ctx.moveTo(l[0], l[1]); ctx.lineTo(r[0], r[1]); ctx.lineWidth = 1.3; ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.stroke(); });
      const stump = (z, hit) => { const p = toS(0, z); ctx.fillStyle = '#f5f0dc'; [-1, 0, 1].forEach(i => ctx.fillRect(p[0] + i * 3.2 - 1, p[1] - 14, 2, 14)); if (hit > 0) { ctx.fillStyle = '#facc15'; [-1, 1].forEach(s => { ctx.beginPath(); ctx.arc(p[0] + s * (6 + hit * 26), p[1] - 16 - Math.sin(hit * 3.1) * 22, 2.2, 0, 7); ctx.fill(); }); } else { ctx.fillStyle = '#facc15'; ctx.fillRect(p[0] - 5, p[1] - 15, 10, 2); } };
      /* batters (run between the wickets), fielders, keeper, bowler, umpires: all drawn as the same characters, sorted by depth */
      const items = [], N = C.fl.length, hitK = C.ro && u >= C.tR ? clamp((u - C.tR) / 0.8, 0, 1) : -1;
      const runPh = u * 13;
      C.fl.forEach((f, i) => {
        const p = st.fp(i, u), q = st.fp(i, u - 0.08), mv = Math.hypot(p[0] - q[0], p[1] - q[1]) / 0.08, ph = runPh + i, ps = { legPhase: 0 };
        if (mv > 0.8) { ps.legPhase = ph; ps.aL = 0.55 * Math.sin(ph); ps.aR = -0.55 * Math.sin(ph); }
        const chaser = i === C.ch;
        if (chaser && C.caught && u >= C.tA) { ps.aL = -2.6; ps.aR = 2.6; ps.jump = 0.08 * Math.abs(Math.sin((u - C.tA) * 9)); }
        else if (chaser && !C.caught && !C.boundary && u >= C.tA && u < C.tP) { ps.lean = 0.18; ps.aL = 0.25; ps.aR = 0.25; }
        else if (chaser && !C.caught && !C.boundary && u >= C.tP - 0.1 && u < C.tP + 0.3) { const v = clamp((u - C.tP + 0.1) / 0.4, 0, 1); ps.aR = lerp(-1.1, 2.7, ease(v)); ps.aL = -0.6; ps.lean = 0.1 * v; }
        else if (C.caught && u > C.Tf + 0.3) { ps.aL = -2.6; ps.aR = 2.6; ps.jump = 0.14 * Math.abs(Math.sin(u * 9 + i)); ps.legPhase = 0; }
        else if (C.boundary && u >= C.tA) { ps.aL = -0.7; ps.aR = 0.7; ps.lean = 0.04; ps.legPhase = 0; }
        const s = toS(p[0], p[1]), dzs = p[1] - q[1];
        items.push({ y: s[1], f: () => figure(s[0], s[1], kf, ps, S.fieldColor || '#f59e0b', '#d9a47a', dzs > 0.02, { trim: '#fff', num: 10 + i, look: lookOf('f' + i + (S.bowler.name || '')) }) });
      });
      /* keeper and bowler */
      const kp = toS(0.1, -2.2), kps = { legPhase: 0 }; if (C.out && u > C.Tf + 0.4 && !C.ro) { kps.aL = -2.6; kps.aR = 2.6; kps.jump = 0.12 * Math.abs(Math.sin(u * 9)); } else if (u >= C.tR && !C.caught && !C.boundary && C.thr[1] < 5) { kps.aL = -0.9; kps.aR = 0.9; }
      items.push({ y: kp[1], f: () => figure(kp[0], kp[1], kf, kps, S.fieldColor || '#f59e0b', '#d9a47a', false, { crouch: !(kps.aL < -1), trim: '#fff', num: 1, look: lookOf('keeper' + (S.bowler.name || '')) }) });
      const bw = toS(BOWLER_AT[0], BOWLER_AT[1] + 0.2), bps = { legPhase: 0, aL: 0.15, aR: -0.15 }; if (C.out && u > C.Tf * 0.6) { bps.aL = -2.7; bps.aR = 2.7; bps.jump = 0.14 * Math.abs(Math.sin(u * 9)); } else if (C.boundary && u > C.Tf * 0.6) { bps.aL = -0.7; bps.aR = 0.7; bps.lean = 0.06; }
      items.push({ y: bw[1], f: () => figure(bw[0], bw[1], kf, bps, S.bowler.color || '#f59e0b', '#e0ac82', false, { trim: '#fff', num: 7, look: lookOf(S.bowler.name) }) });
      /* umpires: finger up for a wicket, wave for four, both arms for six */
      const up = (x, z, sq) => { const s = toS(x, z), ps = { legPhase: 0 }; if (C.tSig != null && u >= C.tSig) { if (C.out) { if (!sq) { ps.aR = Math.PI * 0.97; ps.aL = 0.05; } } else if (C.six) { ps.aL = -Math.PI * 0.95; ps.aR = Math.PI * 0.95; } else { ps.aR = 1.45 + Math.sin((u - C.tSig) * 11) * 0.5; ps.aL = 0.05; } } else if (C.caught === false && C.boundary === false && C.runs === 0 && !C.out && u > C.Tf) { /* dead ball: nothing */ }
        items.push({ y: s[1], f: () => figure(s[0], s[1], kf, ps, '#f1f5f9', '#d9a47a', false, { umpire: true }) }); };
      up(1.8, PL + 1.2, false); up(-32, 2, true);
      /* batters */
      const ends = [0, PL], comp = clamp(Math.floor((u - 0.45) / 1.2), 0, C.runs), part = comp < C.runs && u > 0.45 ? clamp(((u - 0.45) - comp * 1.2) / 1.0, 0, 1) : 0;
      [0, 1].forEach(j => {
        const e1 = (comp + j) % 2, z0 = ends[e1], z1 = ends[1 - e1], z = lerp(z0, z1, ease(part)), x = (j ? 0.5 : -0.45) + (j ? 0.3 : 0), s = toS(x, z), running = part > 0 && part < 1;
        const dismissed = C.ro && j === 0 && u >= C.tR; const ps = { helmet: true, legPhase: running ? runPh + j : 0, bat: running ? 0.9 : 0.35, aL: running ? 0.5 * Math.sin(runPh) : 0.3, aR: running ? -0.5 * Math.sin(runPh) : 0.3, lean: dismissed ? 0.12 : running ? 0.08 : 0 };
        items.push({ y: s[1], f: () => figure(s[0], s[1], kf, ps, S.batter.color || '#2563eb', '#c58c66', running ? (z1 > z0) : j === 0, { pads: true, trim: '#fbbf24', num: j ? 7 : (S.batter.num != null ? S.batter.num : 18), name: j ? '' : S.batter.name, look: lookOf(j ? 'nonstriker' + S.batter.name : S.batter.name) }) });
      });
      items.sort((p, q) => p.y - q.y);
      stump(0, hitK >= 0 ? hitK : 0); stump(PL, 0);
      /* ball shadow below the figures, ball above */
      const bs = toS(st.ball.x, st.ball.z), bsh = bs[1], r = Math.max(3, sc * 0.2 + 2);
      ctx.beginPath(); ctx.ellipse(bs[0], bsh, r * 1.1, r * 0.5, 0, 0, 7); ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.fill();
      items.forEach(it => it.f());
      const by = bsh - st.ball.h * sc * 0.9;
      for (let i = 1; i <= 5; i++) { const q = camState(C, u - i * 0.04).ball, qs = toS(q.x, q.z); ctx.beginPath(); ctx.arc(qs[0], qs[1] - q.h * sc * 0.9, r * (1 - i * 0.12), 0, 7); ctx.fillStyle = 'rgba(255,90,110,' + (0.28 - i * 0.045).toFixed(2) + ')'; ctx.fill(); }
      const bg2 = ctx.createRadialGradient(bs[0] - r * 0.3, by - r * 0.3, 1, bs[0], by, r); bg2.addColorStop(0, '#ff7a90'); bg2.addColorStop(1, '#a30d2b'); ctx.beginPath(); ctx.arc(bs[0], by, r, 0, 7); ctx.fillStyle = bg2; ctx.fill(); ctx.lineWidth = 1; ctx.strokeStyle = '#fff'; ctx.stroke();
      ctx.globalAlpha = 1;
      ctx.fillStyle = 'rgba(8,18,12,.7)'; ctx.fillRect(W - 112, H - 30, 108, 22); ctx.fillStyle = '#e5e7eb'; ctx.font = 'bold 11px system-ui'; ctx.textAlign = 'center'; ctx.fillText('BALL CAM', W - 58, H - 15);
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
      ctx.fillStyle = 'rgba(8,18,12,.78)'; ctx.fillRect(W - 128, 0, 128, 58); ctx.textAlign = 'left'; ctx.fillStyle = '#fff'; ctx.font = 'bold 13px system-ui'; ctx.fillText(S.bowler.name.slice(0, 16), W - 120, 21);
      ctx.fillStyle = '#93c5fd'; ctx.font = '11px system-ui'; ctx.fillText(({ f: 'Fast', m: 'Medium', s: 'Spin' }[S.bowler.type] || '') + (S.blh ? ' · LEFT-ARM' : ' · right-arm'), W - 120, 38);
      ctx.fillStyle = S.lh ? '#fbbf24' : '#94a3b8'; ctx.fillText(S.lh ? 'Batter: LEFT-HAND' : 'Batter: right-hand', W - 120, 51);
      ctx.textAlign = 'center';
    }
    function banner(t) {
      if (!S.banner || S.rp) return; const age = t - S.tbanner; if (age < 0) return;
      const a = clamp(1 - Math.max(0, age - 1.4) / 0.5, 0, 1); ctx.globalAlpha = a; ctx.textAlign = 'center';
      ctx.font = 'bold 54px system-ui,sans-serif'; ctx.lineWidth = 7; ctx.strokeStyle = 'rgba(0,0,0,.7)'; ctx.strokeText(S.banner.big, W / 2, 330); ctx.fillStyle = S.banner.color; ctx.fillText(S.banner.big, W / 2, 330);
      ctx.font = 'bold 20px system-ui,sans-serif'; ctx.lineWidth = 4; ctx.strokeText(S.banner.small, W / 2, 365); ctx.fillStyle = '#fff'; ctx.fillText(S.banner.small, W / 2, 365); ctx.globalAlpha = 1;
    }


        /* ---------- third umpire: TV signal, check screen and the red / green lights ---------- */
    function roundRect(x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
    function reviewPanel(t) {
      const R = S.review; if (!R) return; const u = t - R.t0; if (u < 0 || u > R.T) return;
      const x = 22, y = 96, w = W - 44, h = 318, phase = u < 0.6 ? 0 : u < R.T - 1.3 ? 1 : 2, p = clamp((u - 0.6) / (R.T - 1.9), 0, 1);
      ctx.save(); ctx.globalAlpha = clamp(u / 0.2, 0, 1) * clamp((R.T - u) / 0.25, 0, 1);
      roundRect(x, y, w, h, 14); ctx.fillStyle = 'rgba(5,10,20,.93)'; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = '#38bdf8'; ctx.stroke();
      ctx.fillStyle = '#e5e7eb'; ctx.font = 'bold 15px system-ui'; ctx.textAlign = 'left'; ctx.fillText(R.drs ? 'DRS REVIEW' : 'THIRD UMPIRE', x + 16, y + 28);
      ctx.fillStyle = Math.floor(u * 2) % 2 ? '#ef4444' : '#7f1d1d'; ctx.beginPath(); ctx.arc(x + 136, y + 23, 5, 0, 7); ctx.fill(); ctx.fillStyle = '#94a3b8'; ctx.font = '11px system-ui'; ctx.fillText('TV REPLAY', x + 146, y + 27);
      /* the two lights: red = out, green = not out */
      const lit = phase === 2, lx = x + w - 84, ly = y + 24;
      if (R.kind !== 'boundary') [['#ef4444', 'OUT', true], ['#22c55e', 'NOT OUT', false]].forEach((l, i) => { const on = lit && l[2] === R.out, cx = lx + i * 44; if (on) { const gl = ctx.createRadialGradient(cx, ly, 3, cx, ly, 30); gl.addColorStop(0, l[0]); gl.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = gl; ctx.fillRect(cx - 32, ly - 32, 64, 64); } ctx.beginPath(); ctx.arc(cx, ly, 11, 0, 7); ctx.fillStyle = on ? l[0] : 'rgba(255,255,255,.08)'; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = on ? '#fff' : '#334155'; ctx.stroke(); });
      /* the replay picture */
      const gx = x + 14, gy = y + 48, gw = w - 28, gh = 168; ctx.fillStyle = '#0f2a1c'; ctx.fillRect(gx, gy, gw, gh); ctx.strokeStyle = 'rgba(255,255,255,.12)'; ctx.lineWidth = 1; for (let i = 1; i < 6; i++) { ctx.beginPath(); ctx.moveTo(gx, gy + i * gh / 6); ctx.lineTo(gx + gw, gy + i * gh / 6); ctx.stroke(); }
      const cx0 = gx + gw / 2, line = gy + gh * 0.55;
      const crease = () => { ctx.strokeStyle = '#f8fafc'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(gx + 20, line); ctx.lineTo(gx + gw - 20, line); ctx.stroke(); ctx.fillStyle = '#f5f0dc'; [-1, 0, 1].forEach(i => ctx.fillRect(cx0 + i * 9 - 2, line + 4, 4, 26)); };
      const frame = Math.round(lerp(18, 47, clamp(p * 1.1, 0, 1)));
      if (R.kind === 'ro' || R.kind === 'st') {
        crease();
        const reach = lerp(-70, R.kind === 'ro' ? 26 : 22, ease(p));           // the bat / foot slides towards the line but stays short of it (out)
        const bx = cx0 - 60 + (R.kind === 'st' ? 20 : 0);
        if (R.kind === 'ro') { ctx.fillStyle = '#d3b383'; ctx.fillRect(bx - 4, line - 8 - reach + 40 - 40, 8, 40); ctx.fillStyle = '#1e3a8a'; ctx.beginPath(); ctx.arc(bx, line - 14 - reach + 0, 9, 0, 7); ctx.fill(); }
        else { ctx.fillStyle = '#e5e7eb'; ctx.beginPath(); ctx.ellipse(bx, line - 6 - reach * 0.4, 16, 6, 0, 0, 7); ctx.fill(); ctx.fillStyle = '#d97706'; ctx.beginPath(); ctx.arc(cx0 + 4, line + 6 - (1 - ease(p)) * 4, 8, 0, 7); ctx.fill(); }
        if (R.kind === 'ro') { const bt = clamp((p - 0.15) / 0.5, 0, 1); ctx.fillStyle = '#e11d48'; ctx.beginPath(); ctx.arc(lerp(cx0 + 90, cx0, bt), lerp(gy + 18, line + 14, bt), 5, 0, 7); ctx.fill(); }
        if (p > 0.72) { ctx.fillStyle = '#facc15'; [-1, 1].forEach(s2 => { ctx.beginPath(); ctx.arc(cx0 + s2 * (7 + (p - 0.72) * 70), line + 2 - Math.sin((p - 0.72) * 9) * 14, 3, 0, 7); ctx.fill(); }); }
        ctx.fillStyle = '#cbd5e1'; ctx.font = '13px system-ui'; ctx.textAlign = 'left'; ctx.fillText(R.kind === 'ro' ? 'Bat short of the crease line at the moment the bails come off' : 'Foot raised behind the line when the bails are removed', gx + 10, gy + gh - 8);
      } else if (R.kind === 'lbw') {
        ctx.strokeStyle = '#bda26a'; ctx.lineWidth = 14; ctx.beginPath(); ctx.moveTo(gx + 20, gy + gh - 28); ctx.lineTo(gx + gw - 20, gy + gh - 28); ctx.stroke();
        const sx = gx + gw - 46, top = gy + gh - 28 - 60; ctx.fillStyle = '#f5f0dc'; [-1, 0, 1].forEach(i => ctx.fillRect(sx + i * 8 - 1.5, top, 3, 60));
        ctx.fillStyle = 'rgba(34,197,94,.22)'; ctx.fillRect(sx - 14, top - 4, 28, 64);
        const bp = clamp(p * 1.15, 0, 1), px0 = gx + 30, bounceX = gx + gw * 0.55, hitY = gy + gh - 28 - 28;
        ctx.setLineDash([5, 4]); ctx.strokeStyle = '#fb7185'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(px0, gy + 24); ctx.quadraticCurveTo((px0 + bounceX) / 2, gy + 30, bounceX, gy + gh - 28); ctx.quadraticCurveTo((bounceX + sx) / 2, gy + gh - 70, sx, hitY); ctx.stroke(); ctx.setLineDash([]);
        const bx2 = lerp(px0, sx, bp), by2 = bp < 0.6 ? lerp(gy + 24, gy + gh - 28, Math.pow(bp / 0.6, 1.6)) : lerp(gy + gh - 28, hitY, (bp - 0.6) / 0.4) - Math.sin((bp - 0.6) / 0.4 * Math.PI) * 14;
        ctx.fillStyle = '#e11d48'; ctx.beginPath(); ctx.arc(bx2, by2, 6, 0, 7); ctx.fill();
        [['PITCHING', 'in line', 0.45], ['IMPACT', 'in line', 0.75], ['WICKETS', 'hitting', 0.95]].forEach((c, i) => { const on = p >= c[2], cw = (gw - 12) / 3, cx2 = gx + i * (cw + 6); roundRect(cx2, gy + gh + 8, cw, 34, 8); ctx.fillStyle = on ? 'rgba(34,197,94,.22)' : 'rgba(255,255,255,.06)'; ctx.fill(); ctx.strokeStyle = on ? '#22c55e' : '#334155'; ctx.lineWidth = 1.5; ctx.stroke(); ctx.textAlign = 'center'; ctx.fillStyle = on ? '#86efac' : '#94a3b8'; ctx.font = 'bold 12px system-ui'; ctx.fillText((on ? '✔ ' : '') + c[0], cx2 + cw / 2, gy + gh + 22); ctx.font = '11px system-ui'; ctx.fillText(c[1], cx2 + cw / 2, gy + gh + 36); });
      } else if (R.kind === 'edge') {   // UltraEdge: a spike in the sound as the ball passes the bat means a touch
        const base = gy + gh * 0.55; ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 2; ctx.beginPath();
        for (let i = 0; i <= 90; i++) { const xx = gx + 10 + i * (gw - 20) / 90, tt = i / 90, pass = Math.abs(tt - 0.55), spike = R.out && pass < 0.03 ? (1 - pass / 0.03) * 52 : 0, nz = (Math.sin(i * 7.3) + Math.sin(i * 2.1)) * 2.2; if (tt > clamp(p, 0, 1)) break; ctx.lineTo(xx, base - nz - spike); } ctx.stroke();
        ctx.strokeStyle = 'rgba(255,255,255,.25)'; ctx.setLineDash([4, 4]); ctx.beginPath(); ctx.moveTo(gx + 10 + (gw - 20) * 0.55, gy + 8); ctx.lineTo(gx + 10 + (gw - 20) * 0.55, gy + gh - 8); ctx.stroke(); ctx.setLineDash([]);
        ctx.fillStyle = '#cbd5e1'; ctx.font = '13px system-ui'; ctx.textAlign = 'left'; ctx.fillText('ULTRAEDGE: does the ball touch the bat?', gx + 10, gy + 20); ctx.font = 'bold 14px system-ui'; ctx.fillStyle = R.out && p > 0.6 ? '#ef4444' : p > 0.6 ? '#22c55e' : '#94a3b8'; ctx.fillText(R.out ? (p > 0.6 ? 'Spike: the ball touched the bat' : 'Listening…') : (p > 0.6 ? 'No spike: no touch' : 'Listening…'), gx + 10, gy + gh - 10);
      } else if (R.kind === 'catch') {   // was the catch clean? ball in the hands before it touches the grass
        ctx.fillStyle = '#16341f'; ctx.fillRect(gx, gy + gh - 34, gw, 34); ctx.strokeStyle = 'rgba(255,255,255,.25)'; ctx.beginPath(); ctx.moveTo(gx, gy + gh - 34); ctx.lineTo(gx + gw, gy + gh - 34); ctx.stroke();
        const hx = gx + gw / 2, by0 = gy + gh - 34 - lerp(70, 22, ease(p)); ctx.fillStyle = '#d9a47a'; [-1, 1].forEach(s2 => { ctx.beginPath(); ctx.ellipse(hx + s2 * 26, by0 + 16, 12, 22, s2 * 0.35, 0, 7); ctx.fill(); }); ctx.fillStyle = '#e11d48'; ctx.beginPath(); ctx.arc(hx, by0 + 6 + (p > 0.5 ? 6 : 0), 8, 0, 7); ctx.fill();
        ctx.fillStyle = '#cbd5e1'; ctx.font = '13px system-ui'; ctx.textAlign = 'left'; ctx.fillText('Clean catch? Ball under control before it hits the ground', gx + 8, gy + 20);
      } else if (R.kind === 'boundary') {   // did the ball touch the rope / land inside?
        const ry = gy + gh * 0.5; ctx.strokeStyle = '#f8fafc'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(gx + 10, ry); ctx.lineTo(gx + gw - 10, ry); ctx.stroke(); ctx.fillStyle = 'rgba(37,129,63,.5)'; ctx.fillRect(gx, ry + 3, gw, gh - (ry - gy) - 3);
        const bx3 = lerp(gx + 30, gx + gw - 40, ease(clamp(p * 1.2, 0, 1))), by3 = R.six ? ry - 12 - Math.sin(clamp(p * 1.2, 0, 1) * Math.PI) * 50 : ry + 28 - Math.sin(clamp(p * 1.2, 0, 1) * Math.PI) * 8 * 0 + (p > 0.8 ? 0 : 0);
        ctx.fillStyle = '#e11d48'; ctx.beginPath(); ctx.arc(bx3, R.six ? by3 : ry + 22 - ease(clamp((p - 0.4) / 0.5, 0, 1)) * 0, 7, 0, 7); ctx.fill();
        ctx.fillStyle = '#cbd5e1'; ctx.font = '13px system-ui'; ctx.textAlign = 'left'; ctx.fillText(R.six ? 'Ball cleared the rope on the full: SIX' : 'Ball crossed the rope along the ground: FOUR', gx + 8, gy + 20);
      } else { crease(); }
      /* caption and verdict */
      ctx.textAlign = 'center';
      if (phase === 0) { ctx.fillStyle = '#e5e7eb'; ctx.font = 'bold 20px system-ui'; ctx.fillText(R.drs ? 'Player review requested' : 'Referred to the third umpire', x + w / 2, y + 282); }
      else if (phase === 1) { ctx.fillStyle = '#fbbf24'; ctx.font = 'bold 22px system-ui'; ctx.fillText('CHECKING' + '.'.repeat(1 + Math.floor(u * 3) % 3), x + w / 2, y + 272); ctx.fillStyle = '#94a3b8'; ctx.font = '12px system-ui'; ctx.fillText('Frame ' + frame + ' / 47 · slow-motion', x + w / 2, y + 292); ctx.fillStyle = '#334155'; ctx.fillRect(x + 40, y + 300, w - 80, 5); ctx.fillStyle = '#38bdf8'; ctx.fillRect(x + 40, y + 300, (w - 80) * p, 5); }
      else { ctx.fillStyle = R.kind === 'boundary' || !R.out ? '#22c55e' : '#ef4444'; ctx.font = 'bold 40px system-ui'; ctx.fillText(R.kind === 'boundary' ? (R.six ? 'SIX CONFIRMED' : 'FOUR CONFIRMED') : R.out ? 'OUT' : (R.drs ? 'NOT OUT: OVERTURNED' : 'NOT OUT'), x + w / 2, y + 296); }
      ctx.restore();
    }
    function freeHitTag(t) {
      if (!S.freeHit || S.react || !(S.mode === 'bat' || S.mode === 'bowl' || S.mode === 'bowlwait' || S.mode === 'batwait')) return;
      const pulse = 0.75 + 0.25 * Math.sin(t * 7); ctx.save(); ctx.globalAlpha = pulse; roundRect(W / 2 - 62, 82, 124, 30, 15); ctx.fillStyle = '#f97316'; ctx.fill(); ctx.fillStyle = '#fff'; ctx.font = 'bold 16px system-ui'; ctx.textAlign = 'center'; ctx.fillText('FREE HIT', W / 2, 103); ctx.restore();
    }

    /* ---------- 3D scene description (drawn by js/arcade3d.js when WebGL is available) ---------- */
    function batPose3(t, role) {
      const sgn = S.lh ? -1 : 1, psi = clamp(S.dir, -80, 80) * Math.PI / 180 * sgn, sw = S.swing;
      if (S.react && S.react.out && t - S.react.t0 > 0.25) return { bat: { th: 0.4, psi: 0, hy: 0.8, reach: 0.12 }, lean: 0.1, dejected: true };
      if (sw) {
        const s = clamp((t - sw.t0) / sw.dur, 0, 1), e = ease(s), low = S.stroke === 't';
        const th0 = low ? -1.1 : -2.0, th1 = S.shot === 'defend' ? 0.35 : sw.lift ? 2.7 : 1.5;
        const th = S.shot === 'defend' ? lerp(-0.7, 0.3, e) : lerp(th0, th1, e);
        return { bat: { th, psi: S.shot === 'defend' ? 0 : psi, hy: low ? 0.62 : undefined }, lean: 0.12 * Math.sin(s * Math.PI) + (low ? 0.2 : 0) };
      }
      if ((S.mode === 'bat' || S.mode === 'batwait' || S.rp) && S.ballInFlight) return { bat: { th: -1.5, psi: 0 }, lean: 0.03 };
      return { bat: { th: -0.28 + 0.03 * Math.sin(t * 2.2), psi: 0, hy: 0.74, reach: -0.03 }, crouch: 0.12, lean: 0.1 + (S.fw ? 0.1 * S.fw.z : 0) };   // stance: bat held out behind the feet where the camera sees it
    }
    /* radar position -> metres from the batter's stumps. Close-in fielders are compressed so slips, short leg and silly point stand a few metres away, not 8 m out. */
    function fxz(f) {
      const vx = f[0], vy = f[1] - 0.16, r = Math.hypot(vx, vy), sc = r < 0.5 ? 0.25 + 0.75 * Math.pow(r / 0.5, 1.3) : 1;
      return { x: vx * 62 * sc, z: 0.08 - vy * 62 * sc };
    }
    function render3(t) {
      let acts = []; const bat = S.view === 'bat', RX = S.react, ru = RX ? t - RX.t0 : -1, appeal = !!(RX && RX.out && ru > 0.15), signalAt = RX && RX.signalAt != null ? RX.signalAt : RX && RX.lbw ? 1.0 : 0.3;
      const up3 = Math.PI * 0.85, jmp = i => 0.16 * Math.abs(Math.sin(ru * 9 + i));
      const hf = (x, z) => Math.atan2(x, 10 - z);   // face the middle of the pitch
      const fp = i => appeal ? { aL: -up3, aR: up3, jump: jmp(i) } : (RX && RX.boundary && ru > 0.4 ? { aL: -0.7, aR: 0.7, lean: 0.04 } : {});
      S.field.forEach((f, i) => { const q = fxz(f), x = q.x, z = q.z; if (!(z > -5 || !bat)) return; acts.push({ key: 'f' + i, role: 'field', x, z, yaw: hf(x, z), pose: fp(i), col: S.fieldColor || '#f59e0b', trim: '#fff', num: 10 + i, name: '', look: lookOf('f' + i + (S.bowler.name || '')) }); });
      /* umpires */
      const RV = S.review, fhOn = !RX && S.freeHit && (S.mode === 'bat' || S.mode === 'bowl' || S.mode === 'bowlwait' || S.mode === 'batwait');
      const ump = (key, x, z, yaw) => { let ps = {}; if (RV && t >= RV.t0 - 0.5 && t < RV.t0 + RV.T) ps = { sag: true, aL: 1.45, aR: 1.45 }; else if (fhOn) ps = { aR: Math.PI * 0.9 + Math.sin(t * 9) * 0.45, aL: 0.05 }; else if (RX && ru >= signalAt) { if (RX.out) ps = { aR: Math.PI * 0.97, aL: 0.05 }; else if (RX.bye) ps = { aR: Math.PI * 0.97, aL: 0.05 }; else if (RX.lb) ps = { sag: true, aR: 0.45, aL: 0.05, lean: 0.3 }; else if (RX.wide) ps = { aL: -1.5, aR: 1.5 }; else if (RX.nb) ps = { aR: 1.5, aL: 0.05 }; else if (RX.boundary === 6) ps = { aL: -Math.PI * 0.95, aR: Math.PI * 0.95 }; else if (RX.boundary === 4) ps = { aR: 1.45 + Math.sin(ru * 11) * 0.5, aL: 0.05 }; } acts.push({ key, role: 'ump', x, z, yaw, pose: ps, col: '#f1f5f9', look: lookOf(key) }); };
      const fl = S.endFlip || 1, bsx = (S.blh ? -0.6 : 0.6) * fl, sgn = bsx < 0 ? -1 : 1;
      if (bat) { ump('u1', sgn * 2.4, PL - 0.1, Math.PI); acts.push({ key: 'keeper', role: 'keeper', x: (S.lh ? -1 : 1) * 0.5, z: -1.9, yaw: 0, pose: appeal ? { aL: -up3, aR: up3, jump: jmp(0) } : { crouch: true }, col: S.bowler.color, trim: '#fff', num: 1, look: lookOf('keeper' + (S.bowler.name || '')) }); } else { ump('u1', 2.6, 0.6, 0); acts.push({ key: 'keeper', role: 'keeper', x: 0.1, z: -1.9, yaw: 0, pose: appeal ? { aL: -up3, aR: up3, jump: jmp(0) } : { crouch: true }, col: S.bowler.color, trim: '#fff', num: 1, look: lookOf('keeper' + (S.bowler.name || '')) }); }
      /* bowler */
      const u = S.d ? clamp((t - S.bowlStart) / S.d.runDur, 0, 1.4) : 0, uc = clamp(u, 0, 1), bz = bat ? lerp(PL + 9, PL - 1.0, clamp(u / 0.9, 0, 1)) : lerp(PL + 4.0, PL - 1.0, clamp(u / 0.9, 0, 1));
      const bp = bowlerPose(S.d || S.mode === 'bowlwait' ? uc : 0), bps = { legPhase: bp.legPhase, aL: bp.aL, aR: -bp.aR, jump: bp.jump || 0, lean: bp.lean || 0, ball: !!bp.ball, sag: true };
      if (!S.d) { bps.ball = true; bps.legPhase = 0; }
      if (appeal && ru > 0.2) { bps.ball = false; bps.legPhase = 0; bps.sag = false; bps.aL = -up3; bps.aR = up3; bps.jump = jmp(1); bps.lean = 0; } else if (RX && RX.boundary && ru > 0.3) { bps.ball = false; bps.legPhase = 0; bps.sag = false; bps.aL = -0.7; bps.aR = 0.7; bps.lean = 0.06; }
      if (S.blh) { const q = bps.aL; bps.aL = -bps.aR; bps.aR = -q; }
      acts.push({ key: 'bowler', role: 'bowler', x: bsx, z: bz, yaw: Math.PI, pose: bps, col: S.bowler.color, trim: '#fff', num: 7, name: S.bowler.name, look: lookOf(S.bowler.name) });
      /* batter + non-striker */
      const fwp = S.view === 'bat' && S.fw ? fwPos(t) : { x: 0, z: 0 }, bx = (S.lh ? 0.42 : -0.42) + fwp.x * 0.45 * (S.lh ? -1 : 1);
      acts.push({ key: 'batter', role: 'bat', x: bx, z: 1.0 + fwp.z * 0.55, yaw: S.lh ? Math.PI / 2 : -Math.PI / 2, headYaw: 0, pose: batPose3(t), col: S.batter.color, trim: '#fbbf24', num: S.batter.num != null ? S.batter.num : 18, name: S.batter.name, look: lookOf(S.batter.name) });
      acts.push({ key: 'ns', role: 'bat', x: -sgn * 1.9, z: PL - 0.1, yaw: Math.PI, pose: { bat: { th: 0.3, psi: 0, hy: 0.85 } }, col: S.batter.color, trim: '#fbbf24', num: 7, name: '', look: lookOf('ns' + S.batter.name) });
      const b = S.d ? ballWorld(t) : null; let tr = [];
      if (b) { S.t3 = S.t3 || []; if (S.t3d !== S.d) { S.t3 = []; S.t3d = S.d; } if (!b.ended) { S.t3.unshift({ x: b.x, y: b.y, z: b.z }); if (S.t3.length > 8) S.t3.pop(); } tr = S.t3.slice(1); }
      S.ballInFlight = false; if (b && !b.ended) S.ballInFlight = true;
      if (S.pov) acts = acts.filter(a => a.key !== 'batter');
      R3.render({ view: S.pov ? 'eye' : S.view, eyeX: S.lh ? 0.3 : -0.3, t, actors: acts, ball: b, trail: tr, stumpHit: S.stumpHit && S.d && t >= S.d.tRel + S.d.tHit ? clamp((t - S.d.tRel - S.d.tHit) * 1.2, 0, 3) : null });
      return b;
    }
    function renderCam3(t) {
      const C = S.cam, u = t - C.tc, st = camState(C, u), zb = C.boundary ? 1.35 : 1.7, zoom = lerp(1.0, zb, ease(clamp((u - 0.28) / 0.7, 0, 1)));
      const tg = uu => { const s = camState(C, Math.max(0.28, uu)).ball; return [s.x, s.z]; }, a = tg(u), b = tg(u - 0.25), c2 = tg(u - 0.5);
      const cx0 = (a[0] + b[0] + c2[0]) / 3, cz0 = (a[1] + b[1] + c2[1]) / 3, acts = [], up3 = Math.PI * 0.85;
      const yawOf = (dx, dz) => Math.atan2(-dx, dz);
      C.fl.forEach((f, i) => {
        const p = st.fp(i, u), q = st.fp(i, u - 0.08), mv = Math.hypot(p[0] - q[0], p[1] - q[1]) / 0.08, ph = u * 13 + i, ps = {}, chaser = i === C.ch;
        if (mv > 0.8) { ps.legPhase = ph; ps.aL = 0.55 * Math.sin(ph); ps.aR = -0.55 * Math.sin(ph); ps.sag = true; }
        if (chaser && C.caught && u >= C.tA) { ps.legPhase = 0; ps.sag = false; ps.aL = -up3; ps.aR = up3; ps.jump = 0.08 * Math.abs(Math.sin((u - C.tA) * 9)); }
        else if (chaser && !C.caught && !C.boundary && u >= C.tA && u < C.tP) { ps.legPhase = 0; ps.lean = 0.3; ps.aL = 0.25; ps.aR = 0.25; ps.sag = true; }
        else if (chaser && !C.caught && !C.boundary && u >= C.tP - 0.1 && u < C.tP + 0.3) { const v = clamp((u - C.tP + 0.1) / 0.4, 0, 1); ps.legPhase = 0; ps.sag = true; ps.aR = lerp(-1.1, 2.7, ease(v)); ps.aL = -0.6; ps.lean = 0.1 * v; }
        else if (C.caught && u > C.Tf + 0.3) { ps.legPhase = 0; ps.sag = false; ps.aL = -up3; ps.aR = up3; ps.jump = 0.14 * Math.abs(Math.sin(u * 9 + i)); }
        else if (C.boundary && u >= C.tA) { ps.legPhase = 0; ps.sag = false; ps.aL = -0.7; ps.aR = 0.7; ps.lean = 0.04; }
        const yaw = mv > 0.8 ? yawOf(p[0] - q[0], p[1] - q[1]) : yawOf(st.ball.x - p[0], st.ball.z - p[1]);
        acts.push({ key: 'f' + i, role: 'field', x: p[0], z: p[1], yaw, pose: ps, col: S.fieldColor || '#f59e0b', trim: '#fff', num: 10 + i, name: '', look: lookOf('f' + i + (S.bowler.name || '')) });
      });
      const kps = C.out && u > C.Tf + 0.4 && !C.ro ? { aL: -up3, aR: up3, jump: 0.12 * Math.abs(Math.sin(u * 9)) } : { crouch: !(u >= C.tR && !C.caught && !C.boundary && C.thr[1] < 5) };
      acts.push({ key: 'keeper', role: 'keeper', x: 0.1, z: -2.2, yaw: 0, pose: kps, col: S.fieldColor || '#f59e0b', trim: '#fff', num: 1, look: lookOf('keeper' + (S.bowler.name || '')) });
      const bps = C.out && u > C.Tf * 0.6 ? { aL: -up3, aR: up3, jump: 0.14 * Math.abs(Math.sin(u * 9)) } : C.boundary && u > C.Tf * 0.6 ? { aL: -0.7, aR: 0.7, lean: 0.06 } : { aL: 0.15, aR: -0.15 };
      if (S.blh) { const q = bps.aL; bps.aL = -(bps.aR||0); bps.aR = -q; }
      acts.push({ key: 'bowler', role: 'bowler', x: S.blh ? -BOWLER_AT[0] : BOWLER_AT[0], z: BOWLER_AT[1] + 0.2, yaw: Math.PI, pose: bps, col: S.bowler.color, trim: '#fff', num: 7, name: S.bowler.name, look: lookOf(S.bowler.name) });
      const upm = (key, x, z, sq) => { const ps = {}; if (C.tSig != null && u >= C.tSig) { if (C.out) { if (!sq) { ps.aR = Math.PI * 0.97; ps.aL = 0.05; } } else if (C.six) { ps.aL = -Math.PI * 0.95; ps.aR = Math.PI * 0.95; } else { ps.aR = 1.45 + Math.sin((u - C.tSig) * 11) * 0.5; ps.aL = 0.05; } } acts.push({ key, role: 'ump', x, z, yaw: yawOf(-x, 10 - z), pose: ps, col: '#f1f5f9', look: lookOf(key) }); };
      upm('u1', 1.8, PL + 1.2, false); upm('u2', -32, 2, true);
      const ends = [0, PL], comp = clamp(Math.floor((u - 0.45) / 1.2), 0, C.runs), part = comp < C.runs && u > 0.45 ? clamp(((u - 0.45) - comp * 1.2) / 1.0, 0, 1) : 0;
      [0, 1].forEach(j => {
        const e1 = (comp + j) % 2, z0 = ends[e1], z1 = ends[1 - e1], z = lerp(z0, z1, ease(part)), x = (j ? 0.8 : -0.45), running = part > 0 && part < 1, dismissed = C.ro && j === 0 && u >= C.tR;
        const ps = { bat: { th: running ? 0.7 : 0.3, psi: 0, hy: 0.85 }, legPhase: running ? u * 13 + j : 0, lean: dismissed ? 0.12 : running ? 0.15 : 0 };
        acts.push({ key: j ? 'ns' : 'batter', role: 'bat', x, z, yaw: running ? (z1 > z0 ? 0 : Math.PI) : (j === 0 ? (S.lh ? Math.PI / 2 : -Math.PI / 2) : Math.PI), pose: ps, col: S.batter.color, trim: '#fbbf24', num: j ? 7 : (S.batter.num != null ? S.batter.num : 18), name: j ? '' : S.batter.name, look: lookOf(j ? 'ns' + S.batter.name : S.batter.name) });
      });
      const trl = []; for (let i = 1; i <= 6; i++) { const q = camState(C, u - i * 0.05).ball; trl.push({ x: q.x, y: q.h, z: q.z }); }
      R3.render({ view: 'cam', t, actors: acts, ball: { x: st.ball.x, y: st.ball.h, z: st.ball.z }, trail: trl, cam: { x: lerp(cx0, 0, 0.12), z: lerp(cz0, 10, 0.12), dist: lerp(34, C.boundary ? 30 : 20, ease(clamp((u - 0.28) / 0.7, 0, 1))), height: lerp(22, C.boundary ? 20 : 12, ease(clamp((u - 0.28) / 0.7, 0, 1))) }, stumpHit: C.ro && u >= C.tR ? clamp((u - C.tR) * 1.2, 0, 3) : null });
    }

    /* ---------- main draw ---------- */
    function frame() {
      const rv = S.view; if (S.pov && rv === 'bowl' && R3) S.view = 'bat';
      try { frame0(); } finally { S.view = rv; }
    }
    /* sound effects, driven by the same clock as the animation (not played in slow-motion replays) */
    function sfx(t) {
      const SN = root.CricketSound; if (!SN || SN.muted || S.rp) return; const d = S.d; if (!d) return;
      if (S._sd !== d) { S._sd = d; S._sf = {}; S._sb = null; } const f = S._sf, tr = d.tRel;
      if (!f.rel && t >= tr) { f.rel = 1; SN.whoosh(); }
      if (!f.b && t >= tr + d.tB) { f.b = 1; SN.bounce(); }
      if (!f.h && t >= tr + d.tHit) {
        const p = S.post; if (p || t > tr + d.tHit + 0.3) {
          f.h = 1; const k = p ? p.kind : 'pass';
          if (k === 'hit') SN.bat(Math.max(0.3, Math.min(1, (p.dist || 20) / 60))); else if (k === 'bowled') SN.stumps(); else if (k === 'pad') SN.pad(); else SN.glove();
          if (S.react && S.react.out) { SN.appeal(); setTimeout(() => SN.finger(), 700); }
        }
      }
      if (S.review && !f.rv && t >= S.review.t0) { f.rv = 1; SN.beep(); }
      if (S.banner && S._sb !== S.banner && S.tbanner != null && t >= S.tbanner - 0.1 && f.h) {
        S._sb = S.banner; const b = S.banner.big || '';
        if (b === 'SIX!') SN.crowd(3); else if (b === 'FOUR!') SN.crowd(2); else if (b === 'OUT!') SN.crowd(3);
        else if (b === 'OUT') { SN.verdictOut(); SN.crowd(2); } else if (b === 'NOT OUT') SN.verdictNotOut(); else if (/RUN/.test(b)) SN.clap();
      }
    }
    function frame0() {
      if (dead || !box.isConnected) { dead = true; return; }
      const t = tnow(); sfx(t); ctx.clearRect(0, 0, W, H); ctx.save();
      if (S.banner && !S.rp && S.banner.big && /^(OUT!|SIX!|FOUR!)$/.test(S.banner.big)) { const ag = t - S.tbanner; if (ag > 0 && ag < 0.35) { const m = (1 - ag / 0.35) * (S.banner.big === 'OUT!' ? 7 : 4); ctx.translate((Math.random() - 0.5) * m, (Math.random() - 0.5) * m); } }   // screen shake
      if (S.cam && t >= S.cam.t0 && t < S.cam.t0 + S.cam.T) {   // ball cam: follow the ball, the fielders, the throw
        if (R3) renderCam3(t); else drawCam(t); ctx.restore();
        if (!S.vg) { S.vg = ctx.createRadialGradient(W / 2, H * 0.45, H * 0.28, W / 2, H * 0.45, H * 0.78); S.vg.addColorStop(0, 'rgba(0,0,0,0)'); S.vg.addColorStop(1, 'rgba(0,0,0,.38)'); }
        ctx.fillStyle = S.vg; ctx.fillRect(0, 0, W, H); hud(); banner(t); raf = requestAnimationFrame(frame); return;
      }
      if (R3) render3(t);
      ground(); pitch();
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
        if (appeal && ru > 0.2) { pose.ball = false; pose.legPhase = 0; pose.aL = -Math.PI * 0.85; pose.aR = Math.PI * 0.85; pose.jump = 0.16 * Math.abs(Math.sin(ru * 9)); pose.lean = 0; } else if (RX && RX.boundary && ru > 0.3) { pose.ball = false; pose.legPhase = 0; pose.aL = -0.7; pose.aR = 0.7; pose.lean = 0.06; }
        figure(pr.x, pr.y, pr.k, pose, S.bowler.color, '#e0ac82', bat ? false : true, { trim: '#ffffff', num: 7, name: S.bowler.name, look: lookOf(S.bowler.name) });
      };
      const batterFig = () => {
        const pr = P(S.lh ? 0.42 : -0.42, 0, 1.0); if (!pr) return;
        figure(pr.x, pr.y, pr.k, batterPose(t), S.batter.color, '#c58c66', bat ? true : false, { pads: true, mirror: !!S.lh, trim: '#fbbf24', num: S.batter.num != null ? S.batter.num : 18, name: S.batter.name, look: lookOf(S.batter.name) });
      };
      const sHit = S.stumpHit && S.d && t >= S.d.tRel + S.d.tHit ? 1 : null;
      /* reactions: appeal and celebration for a wicket, the umpire's signal, dejection after a boundary */
      const RX = S.react, ru = RX ? t - RX.t0 : -1, appeal = !!(RX && RX.out && ru > 0.15), signalAt = RX && RX.signalAt != null ? RX.signalAt : RX && RX.lbw ? 1.0 : 0.3;
      const umpPose = () => { if (!RX || ru < signalAt) return { legPhase: 0 }; if (RX.out) return { legPhase: 0, aR: Math.PI * 0.97, aL: 0.05 }; if (RX.wide) return { legPhase: 0, aL: -1.5, aR: 1.5 }; if (RX.nb) return { legPhase: 0, aR: 1.5, aL: 0.05 }; if (RX.boundary === 6) return { legPhase: 0, aL: -Math.PI * 0.95, aR: Math.PI * 0.95 }; if (RX.boundary === 4) return { legPhase: 0, aR: 1.45 + Math.sin(ru * 11) * 0.5, aL: 0.05 }; return { legPhase: 0 }; };
      const fldPose = i => appeal ? { legPhase: 0, jump: 0.16 * Math.abs(Math.sin(ru * 9 + i)), aL: -Math.PI * 0.85, aR: Math.PI * 0.85 } : (RX && RX.boundary && ru > 0.4 ? { legPhase: 0, aL: -0.7, aR: 0.7, lean: 0.04 } : { legPhase: 0 });
      // fielders spread around the ground (from the radar positions), keeper and umpire
      S.field.map((f, i) => Object.assign(fxz(f), { i })).filter(f => f.z > 3 || !bat).sort((a, b) => bat ? b.z - a.z : a.z - b.z).forEach(f => { const pr = P(f.x, 0, f.z); if (pr && pr.k * 1.8 < 140) figure(pr.x, pr.y, pr.k, fldPose(f.i), S.fieldColor || '#f59e0b', '#d9a47a', bat ? false : true, { trim: '#fff', num: 10 + f.i, look: lookOf('f' + f.i + (S.bowler.name || '')) }); });
      if (bat) { const u = P(2.3, 0, PL + 0.8); if (u) figure(u.x, u.y, u.k, umpPose(), '#f1f5f9', '#d9a47a', false, { umpire: true }); }
      else { const kp = P(0.1, 0, -1.9); if (kp) figure(kp.x, kp.y, kp.k, appeal ? { legPhase: 0, aL: -Math.PI * 0.85, aR: Math.PI * 0.85, jump: 0.12 * Math.abs(Math.sin(ru * 9)) } : { legPhase: 0, aL: 0.5, aR: -0.5, helmet: false }, S.bowler.color, '#d9a47a', false, { crouch: !appeal, trim: '#fff' });
        const u = P(2.6, 0, 0.6); if (u) figure(u.x, u.y, u.k, umpPose(), '#f1f5f9', '#d9a47a', false, { umpire: true }); }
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
      if (S.d) { drawBall(t); effects(t); }
      // end of the shot animation
      if (S.post && S.post.done && b && b.ended && !S.post.fin && (!S.cam || t >= S.cam.t0 + S.cam.T) && (!S.review || t >= S.review.t0 + S.review.T)) { S.post.fin = true; setTimeout(() => { const r = S.post && S.post.resolve; if (r) { S.post.resolve = null; r(); } }, 450); }
      // bowling accuracy meter
      if (S.meter) {
        const m = S.meter, p = ((t - m.t0) / m.dur), pos = clamp(p, 0, 1);
        const x0 = 90, wd = W - 180, y = H - 36; ctx.fillStyle = 'rgba(8,18,12,.8)'; ctx.fillRect(x0 - 6, y - 12, wd + 12, 30);
        ctx.fillStyle = '#7f1d1d'; ctx.fillRect(x0, y - 6, wd, 18); ctx.fillStyle = '#a16207'; ctx.fillRect(x0 + wd * 0.3, y - 6, wd * 0.4, 18); ctx.fillStyle = '#15803d'; ctx.fillRect(x0 + wd * 0.42, y - 6, wd * 0.16, 18);
        ctx.fillStyle = '#fff'; ctx.fillRect(x0 + wd * pos - 2, y - 11, 4, 28); ctx.font = '11px system-ui'; ctx.fillStyle = '#e5e7eb'; ctx.fillText('RELEASE: stop the marker in the green', W / 2, y - 16);
        if (p >= 1 && !m.done) { m.done = true; m.cb(0.25); }
      }
      ctx.restore();
      if (!S.vg) { S.vg = ctx.createRadialGradient(W / 2, H * 0.45, H * 0.28, W / 2, H * 0.45, H * 0.78); S.vg.addColorStop(0, 'rgba(0,0,0,0)'); S.vg.addColorStop(1, 'rgba(0,0,0,.38)'); }
      ctx.fillStyle = S.vg; ctx.fillRect(0, 0, W, H);
      radar(); hud(); banner(t); freeHitTag(t); reviewPanel(t);
      if (S.waitNote) { ctx.font = 'bold 22px system-ui'; ctx.fillStyle = 'rgba(255,255,255,.9)'; ctx.fillText(S.waitNote, W / 2, 520); }
      raf = requestAnimationFrame(frame);
    }

    /* ---------- controls ---------- */
    const key = e => {
      if (dead || !box.isConnected) return document.removeEventListener('keydown', key);
      if (/INPUT|SELECT|TEXTAREA/.test((e.target.tagName || ''))) return;
      if (S.mode === 'bat') {
        /* arrow keys move the batter (screen left/right, forward, back); hold Shift with left/right to steer the shot direction instead */
        if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
          e.preventDefault(); const r = e.key === 'ArrowRight';
          if (e.shiftKey) { S.dir = clamp(S.dir + (r ? 6 : -6), -80, 80); sync(); } else stepTo((r ? 1 : -1) * (S.lh ? -1 : 1), 0);
        }
        if (e.key === 'ArrowUp') { e.preventDefault(); stepTo(0, 1); }
        if (e.key === 'ArrowDown') { e.preventDefault(); stepTo(0, -1); }
        { const k = (e.key || '').toLowerCase(); if (k === 'l') { stepTo(1, 0); } else if (k === 'j') { stepTo(-1, 0); } else if (k === 'i') { stepTo(0, 1); } else if (k === 'k') { stepTo(0, -1); } else if (k === 'u') { stepTo(0, 0, true); } }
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
    function playStroke(st) { S.stroke = st[0]; S.dir = st[2]; sync(); setShot(st[3]); swing(); }
    function setShot(k) { S.shot = k; ctl.querySelectorAll('[data-shot]').forEach(b => b.classList.toggle('pri', b.dataset.shot === k)); }
    function batControls() {
      ctl.innerHTML = `<div class="row" style="justify-content:center"><span class="mut small">Direction</span><span class="small">◀ leg</span><input id="adir" type="range" min="-80" max="80" value="${S.dir}" style="width:200px"><span class="small">off ▶</span></div>
        <div class="row" style="justify-content:center;margin-top:6px">${[['defend', 'Defend'], ['rotate', 'Push'], ['attack', 'Drive'], ['big', 'Loft']].map(([k, n]) => `<button data-shot="${k}" class="${k === S.shot ? 'pri' : ''}">${n}</button>`).join('')}<button class="pri" id="aswing" style="min-width:110px">SWING (space)</button></div>
        <div class="row" style="justify-content:center;margin-top:6px;gap:4px">${STROKES.map(x => `<button data-stroke="${x[0]}" style="padding:4px 8px;font-size:12px"><b>${x[0].toUpperCase()}</b> ${x[1]}</button>`).join('')}</div>
        <div class="row" style="justify-content:center;margin-top:6px;gap:4px"><span class="mut small">Footwork</span><button data-fw="f" style="padding:4px 8px;font-size:12px"><b>▲ / I</b> Forward</button><button data-fw="b" style="padding:4px 8px;font-size:12px"><b>▼ / K</b> Back</button><button data-fw="l" style="padding:4px 8px;font-size:12px"><b>J</b> To leg</button><button data-fw="o" style="padding:4px 8px;font-size:12px"><b>L</b> Across to off</button><button data-fw="c" style="padding:4px 8px;font-size:12px"><b>U</b> Reset</button></div>
        <div class="mut small" style="text-align:center;margin-top:4px">Move your feet BEFORE you play with the arrow keys (▲ forward, ▼ back, ◀ ▶ sideways; Shift+◀ ▶ steers the shot): step forward to full balls, back to short balls, and go across to reach a wide delivery (a ball wide of reach is left as a wide). Press a stroke key (or button) just as the ring around the bat shrinks to green: it sets the direction and plays the shot at once. Or steer with Shift+arrows or the slider, choose 1-4, then Space / tap to swing.</div>`;
      ctl.querySelectorAll('[data-stroke]').forEach(b => b.onclick = () => playStroke(STROKES.find(x => x[0] === b.dataset.stroke)));
      ctl.querySelectorAll('[data-fw]').forEach(b => b.onclick = () => { const v = b.dataset.fw; if (v === 'o') stepTo(1, 0); else if (v === 'l') stepTo(-1, 0); else if (v === 'f') stepTo(0, 1); else if (v === 'b') stepTo(0, -1); else stepTo(0, 0, true); });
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
        <div class="mut small" style="text-align:center;margin-top:4px">Choose the variation, speed, length and line (or drag the yellow marker / arrow keys), press BOWL, then stop the marker in the green zone at release. Faster balls take more wickets but are harder to keep straight. A ball that pitches outside the edges of the pitch (the yellow marker beyond the pitch lines) is a no-ball.</div>`;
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
        S.freeHit = !!need.freeHit; S.review = null; S.cam = null; S.react = null; S.stroke = null; S.view = 'bat'; S.mode = 'bat'; S.blh = !!hud.blh; S.batter = { name: need.batter.name, color: hud.batColor }; S.bowler = { name: need.bowler.name, color: hud.bowlColor, type: need.bowler.type }; S.lh = !!hud.lh; S.rp = null;
        S.fieldColor = hud.bowlColor; S.field = hud.field; S.hud = hud.hud; if (R3 && R3.setPitch) R3.setPitch(hud.pitch || 'balanced'); S.endFlip = (parseInt(String((hud.hud && hud.hud.l2) || '0'), 10) || 0) % 2 ? -1 : 1; S.post = null; S.swing = null; S.stumpHit = null; S.banner = null; S.ringOn = true; S.waitNote = ''; S.fw = { x: 0, z: 0, px: 0, pz: 0, t0: -9 };
        const r = Math.random(), len = need.bowlerType === 's' ? 4.5 + Math.random() * 2.5 : r < 0.08 ? 1.6 : r < 0.2 ? 9 : r < 0.35 ? 3.2 : 5.5 + Math.random() * 1.5;
        const delK = len < 2 ? 'yorker' : len > 8 ? 'bouncer' : 'good';
        const d = plan(need.bowlerType, delK, (Math.random() - 0.5) * 1.3, len, 0.3); S.d = d; S.bowlStart = now() + 0.5; d.tRel = S.bowlStart + d.runDur * 0.9 - 0 + 0; S.lastDel = delK;
        /* about one ball in seven is wide outside off: the batter has to move across to reach it */
        const offS = S.lh ? -1 : 1; let wideLine = false; if (Math.random() < 0.14 && delK === 'good') { wideLine = true; d.xHit = offS * (1.15 + Math.random() * 0.3); d.xB = offS * 1.3; }   // wide of the bat but still pitched on the pitch (off the pitch would be a no-ball)
        let done = false; const hitT = () => hitWindow(d);
        const finish = (swung, tq) => { if (done) return; done = true; S.mode = 'batwait'; ctl.innerHTML = '';
          /* footwork: reaching the line and getting the right foot to the length decide how well the ball is met */
          const fw = S.fw || { x: 0, z: 0 }, b = d.xHit * offS, reach = Math.abs(b - 0.45 * fw.x), cover = reach > 0.75 ? 0.35 : reach > 0.55 ? 0.8 : 1;
          const lenK = len < 3.6 ? 'full' : len > 7.2 ? 'short' : 'good', dep = lenK === 'good' ? (fw.z === 0 ? 1 : 0.95) : lenK === 'full' ? (fw.z > 0 ? 1.05 : fw.z < 0 ? 0.6 : 0.85) : (fw.z < 0 ? 1.05 : fw.z > 0 ? 0.6 : 0.85);
          if (swung) { tq = clamp(tq * cover * dep, 0.05, 1); if (S.swing && cover < 1 && tq < 0.3) S.swing.miss = true; }
          const wideBall = wideLine && !(swung && tq >= 0.3);
          res({ wideBall, swung, tq, dir: S.dir * Math.PI / 180, lift: S.shot === 'big', shot: swung ? S.shot : 'defend', delivery: delK, len, pressDt: swung ? S.swing.dt : 0 }); };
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
    /* footwork: the batter shifts across (x: +1 towards off, -1 towards leg) or forward / back (z); not allowed once the shot is played */
    function stepTo(dx, dz, reset) {
      if (S.mode !== 'bat' || !S.fw) return; const t = now(), f = S.fw, cur = fwPos(t); f.px = cur.x; f.pz = cur.z;
      if (reset) { f.x = 0; f.z = 0; } else { if (dx) f.x = clamp(dx === f.x ? 0 : dx, -1, 1); if (dz) f.z = clamp(dz === f.z ? 0 : dz, -1, 1); }
      f.t0 = t; if (root.CricketSound) root.CricketSound.run();
    }
    function fwPos(t) { const f = S.fw; if (!f) return { x: 0, z: 0 }; const u = clamp((t - f.t0) / 0.3, 0, 1), e = u * u * (3 - 2 * u); return { x: lerp(f.px, f.x, e), z: lerp(f.pz, f.z, e) }; }
    function swing() { if (S.mode === 'bat' && S.swingFn) S.swingFn(); }

    /* ---------- bowling: user aims + releases, AI batter reacts ---------- */
    function bowl(need, hud) {
      return new Promise(res => {
        S.freeHit = !!need.freeHit; S.review = null; S.cam = null; S.react = null; S.view = 'bowl'; S.mode = 'bowl'; S.blh = !!hud.blh; S.lh = !!hud.lh; S.rp = null; S.batter = { name: need.batter.name, color: hud.batColor }; S.bowler = { name: need.bowler.name, color: hud.bowlColor, type: need.bowler.type };
        S.fieldColor = hud.bowlColor; S.field = hud.field; S.hud = hud.hud; if (R3 && R3.setPitch) R3.setPitch(hud.pitch || 'balanced'); S.endFlip = (parseInt(String((hud.hud && hud.hud.l2) || '0'), 10) || 0) % 2 ? -1 : 1; S.post = null; S.swing = null; S.stumpHit = null; S.banner = null; S.d = null; S.ringOn = false; S.meter = null; S.waitNote = '';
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
      S.resolve = null; const out = { delivery: del, acc, meterQ, len: S.target.z, line: S.target.x, speed: S.spd || 1, offPitch: Math.abs(d.xB) > 1.525 };   // pitching off the pitch is a no-ball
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
        S.react = { t0: d.tRel + d.tHit, out: !!ev.wicket, kind, boundary: ev.boundary || 0, wide: extra === 'w', nb: extra === 'nb', bye: extra === 'b', lb: extra === 'lb', lbw: !!lbw, freeHit: !!S.freeHit };
        S.cam = null; if (kind === 'hit') setupCam(d, S.post, runs, !!caught, ev, out, d.tRel + d.tHit);
        S.review = null;
        /* the third umpire is only called for a catch that needs checking or a boundary check (DRS is requested by the user, see offerReplay) */
        const rkind = ev.wicket && /^c /i.test(out) && Math.random() < 0.3 ? 'catch' : !ev.wicket && ev.boundary && Math.random() < 0.15 ? 'boundary' : null;
        if (rkind) { const t0 = S.cam ? S.cam.t0 + S.cam.T : d.tRel + d.tHit + 1.0; S.review = { t0, T: 3.8, kind: rkind, out: !!ev.wicket, six: ev.boundary === 6 }; if (ev.wicket) S.react.signalAt = t0 + 3.8 - S.react.t0; }
        if (kind === 'bowled') S.stumpHit = 1;
        const tag = kind === 'hit' ? ' ' + region(dir) : '';
        const big = ev.wicket ? 'OUT!' : ev.boundary === 6 ? 'SIX!' : ev.boundary === 4 ? 'FOUR!' : extra === 'w' ? 'WIDE' : extra === 'nb' ? 'NO BALL' : extra === 'b' ? 'BYE' : extra === 'lb' ? 'LEG BYE' : runs > 0 ? runs + (runs > 1 ? ' RUNS' : ' RUN') : 'DOT BALL';
        const small = ev.wicket ? out : (S.view === 'bat' && swung ? timingName(S.lastTq != null ? S.lastTq : 0.5) : '') + (kind === 'hit' ? ' · ' + region(dir) : '');
        S.banner = { big, small, color: ev.wicket ? '#ef4444' : ev.boundary ? '#fbbf24' : '#e5e7eb' }; S.tbanner = S.review ? S.review.t0 + S.review.T : now() + (d.tRel + d.tHit - now()) + 0.15;
        if (kind === 'pass' || kind === 'bowled' || kind === 'pad') { S.post.T = 0.6; }
        // safety net: never get stuck if the browser throttles animation frames
        setTimeout(() => { if (S.post && S.post.resolve === res) { S.post.resolve = null; res(); } }, Math.max(2500, (d.tRel + d.tHit - now() + 3.2) * 1000));
      });
    }
    /* slow-motion replay from the opposite camera, then Continue */
    function offerReplay(drs) {
      return new Promise(res => {
        const stopRp = () => { if (S.rp) { clearTimeout(S.rp.timer); S.rp = null; } if (S.rv) { S.view = S.rv; S.rv = null; } };
        let show = () => { ctl.innerHTML = '<div class="row" style="justify-content:center"><button id="rp">▶ Replay (slow-mo, other angle)</button><button class="pri" id="rc">Continue</button></div>'; ctl.querySelector('#rp').onclick = replay; ctl.querySelector('#rc').onclick = () => { stopRp(); ctl.innerHTML = ''; res(); }; };
        const replay = () => {
          if (!S.d) return; stopRp(); S.rv = S.view; S.view = S.view === 'bat' ? 'bowl' : 'bat';
          const g0 = S.bowlStart - 0.4, rate = 0.5, T = (S.d.tRel + S.d.tHit + ((S.post && S.post.T) || 1) + 0.8 - g0) / rate;
          S.rp = { wall0: now(), game0: g0, rate, timer: setTimeout(() => { stopRp(); show(); }, T * 1000) }; ctl.innerHTML = '<div class="mut small" style="text-align:center">REPLAY (slow motion)…</div>';
        };
        const origShow = show;
        const showAll = () => {
          origShow();
          if (drs && !drs.used) {
            const b = document.createElement('button'); b.id = 'rd'; b.textContent = '★ Review this decision, DRS (' + drs.left + ' left)'; b.className = 'pri'; b.style.marginLeft = '6px'; ctl.querySelector('.row').insertBefore(b, ctl.querySelector('#rp')); const hint = document.createElement('div'); hint.className = 'mut small'; hint.style.cssText = 'text-align:center;margin-top:6px'; hint.textContent = 'You were given out. Ask the third umpire to check: if the decision is wrong the batter stays in; if it is right you lose a review.'; ctl.appendChild(hint);
            b.onclick = () => {
              drs.used = true; const r = drs.go(); if (!r) { showAll(); return; }
              ctl.innerHTML = '<div class="mut small" style="text-align:center">DRS review: checking with the third umpire…</div>';
              const t0 = now() + 0.15; S.review = { t0, T: 4.4, kind: drs.kind === 'ct' ? 'edge' : drs.kind, out: !r.overturned, drs: true }; drs.result = r;
              setTimeout(() => {
                if (r.overturned) { S.react = null; S.banner = { big: 'NOT OUT', small: 'Decision overturned · ' + r.left + ' review' + (r.left === 1 ? '' : 's') + ' left', color: '#22c55e' }; S.tbanner = now(); S.post = null; S.swing = null; S.stumpHit = null; }
                else { S.banner = { big: 'OUT', small: 'Decision stands · ' + r.left + ' review' + (r.left === 1 ? '' : 's') + ' left', color: '#ef4444' }; S.tbanner = now(); }
                S.review = null; showAll();
              }, 4600);
            };
          }
        };
        show = showAll;
        showAll();
      });
    }
    function setTq(q) { S.lastTq = q; }
    function idle(h) { S.mode = 'idle'; S.d = null; S.post = null; S.swing = null; S.banner = null; S.stumpHit = null; S.meter = null; S.ringOn = false; ctl.innerHTML = ''; if (h) { S.hud = h.hud; S.field = h.field; S.batter = h.batter; S.bowler = h.bowler; } }
    function note(t) { S.waitNote = t || ''; }
    function destroy() { dead = true; cancelAnimationFrame(raf); clearInterval(S.autoLeave); document.removeEventListener('keydown', key); document.removeEventListener('fullscreenchange', fitFs); document.removeEventListener('webkitfullscreenchange', fitFs); root.removeEventListener('resize', fitFs); try { if (fsEl() === box) (document.exitFullscreen || document.webkitExitFullscreen).call(document); } catch (e) { } if (R3) R3.dispose(); }
    raf = requestAnimationFrame(frame);
    return { bat, bowl, result, idle, note, destroy, setTq, offerReplay, state: S, r3: R3 };
  }
  root.CricketArcade = { create, region, timingName };
})(typeof window !== 'undefined' ? window : globalThis);
