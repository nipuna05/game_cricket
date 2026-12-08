/* 3D renderer for the Player game (Three.js, js/vendor/three.min.js).
   It only DRAWS: arcade.js keeps all the game logic (timing, bowling, ball flight) and hands a description of the scene to render() every frame.
   World coordinates are the game's: x = across the pitch (+ = off side for a right-hander), z = along the pitch, 0 = batter's stumps.
   They are mapped to Three.js with x -> -x so that characters are correctly handed (a right-hander's right hand is on the off side). */
(function (root) {
  const PL = 20.12, ROPE = 70, CX = 0, CZ = PL / 2;

  function create(o) {
    const T = root.THREE; if (!T) return null;
    const W = o.W, H = o.H, F = o.F, HY = o.HY;
    let renderer;
    try { renderer = new T.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' }); } catch (e) { return null; }
    if (!renderer || !renderer.getContext()) return null;
    renderer.setPixelRatio(Math.min(2, root.devicePixelRatio || 1)); renderer.setSize(W, H, false); renderer.setClearColor(0x0b1224, 1);
    const lowEnd = (root.navigator && root.navigator.hardwareConcurrency || 4) <= 4;
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap;
    const canvas = renderer.domElement; canvas.style.width = '100%'; canvas.style.maxWidth = '440px'; canvas.style.borderRadius = '12px'; canvas.style.display = 'block';
    const scene = new T.Scene(), camera = new T.PerspectiveCamera(60, W / H, 0.1, 600); scene.fog = new T.Fog(0x2a3550, 140, 330);
    const V = (x, y, z) => new T.Vector3(x, y, z), Y = V(0, 1, 0), lerp = (a, b, t) => a + (b - a) * t, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
    const tx = x => -x;   // game x -> three x

    /* ---------- textures ---------- */
    const canvasTex = (w, h, fn, rep) => { const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); if (rep) { t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(rep[0], rep[1]); } t.anisotropy = 4; return t; };
    let sd = 99; const rnd = () => (sd = (sd * 1664525 + 1013904223) >>> 0) / 4294967296;
    const skyTex = canvasTex(8, 256, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#070d20'); gr.addColorStop(0.5, '#16315a'); gr.addColorStop(0.82, '#4d6491'); gr.addColorStop(1, '#d98f6c'); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
    const grassTex = canvasTex(1024, 1024, (g, w, h) => { const R = w / 2; for (let i = 26; i >= 0; i--) { g.beginPath(); g.arc(R, R, R * (i + 1) / 27, 0, 7); g.fillStyle = i % 2 ? '#25813f' : '#2e9249'; g.fill(); } for (let i = 0; i < 9000; i++) { g.fillStyle = 'rgba(' + (rnd() < 0.5 ? '0,40,10' : '120,200,120') + ',' + (0.05 + rnd() * 0.08).toFixed(2) + ')'; g.fillRect(rnd() * w, rnd() * h, 2, 2); } });
    const crowdTex = canvasTex(2048, 256, (g, w, h) => { g.fillStyle = '#1b2233'; g.fillRect(0, 0, w, h); const sh = ['#e5e7eb', '#f59e0b', '#38bdf8', '#ef4444', '#a3e635', '#c084fc', '#fb7185', '#2563eb'], sk = ['#e0ac82', '#c58c66', '#8d5a3b', '#f1c9a5']; for (let row = 0; row < 14; row++) { const y = 10 + row * 17; g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(0, y + 14, w, 3); for (let x = (row % 2) * 5; x < w; x += 10) { if (rnd() < 0.9) { g.fillStyle = sh[(rnd() * sh.length) | 0]; g.fillRect(x, y + 6, 7, 9); g.fillStyle = sk[(rnd() * sk.length) | 0]; g.beginPath(); g.arc(x + 3.5, y + 4, 3.1, 0, 7); g.fill(); } } } }, [6, 1]);
    const adTex = canvasTex(1024, 64, (g, w, h) => { const ads = ['#c026d3', '#0ea5e9', '#f97316', '#16a34a', '#e11d48', '#eab308']; for (let i = 0; i < 16; i++) { g.fillStyle = ads[i % 6]; g.fillRect(i * 64, 0, 64, h); g.fillStyle = 'rgba(255,255,255,.9)'; g.fillRect(i * 64 + 8, 16, 30, 8); g.fillRect(i * 64 + 8, 32, 46, 6); g.fillStyle = 'rgba(0,0,0,.3)'; g.fillRect(i * 64, 0, 2, h); } }, [4, 1]);
    /* the pitch surface changes with the pitch type: balanced (brown), flat (hard and pale), green (grass cover, seam), dusty (dry, cracked, worn) */
    const PITCH_LOOK = {
      balanced: { c: ['#a58c58', '#bfa674', '#a98f5c'], crack: 9, wear: 'rgba(96,74,40,.1)', grass: 0 },
      flat: { c: ['#b39a66', '#cdb685', '#b39a66'], crack: 3, wear: 'rgba(110,86,50,.07)', grass: 0 },
      green: { c: ['#86a34e', '#a6bf68', '#86a34e'], crack: 2, wear: 'rgba(120,110,60,.18)', grass: 1 },
      dusty: { c: ['#c9b387', '#dac9a0', '#c4ad80'], crack: 26, wear: 'rgba(120,92,55,.2)', grass: 0 }
    };
    const pitchTexCache = {};
    function pitchTexFor(type) {
      const k = PITCH_LOOK[type] ? type : 'balanced'; if (pitchTexCache[k]) return pitchTexCache[k]; const L = PITCH_LOOK[k];
      return pitchTexCache[k] = canvasTex(256, 1024, (g, w, h) => {
        const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, L.c[0]); gr.addColorStop(0.5, L.c[1]); gr.addColorStop(1, L.c[2]); g.fillStyle = gr; g.fillRect(0, 0, w, h);
        [0.12, 0.88].forEach(py => { g.fillStyle = L.wear; g.beginPath(); g.ellipse(w / 2, h * py, 46, 52, 0, 0, 7); g.fill(); });
        for (let n = 0; n < 400; n++) { g.fillStyle = 'rgba(90,70,35,' + (0.04 + rnd() * 0.06).toFixed(2) + ')'; g.fillRect(rnd() * w, rnd() * h, 2 + rnd() * 6, 1); }
        if (L.grass) { for (let n = 0; n < 1400; n++) { const gx = rnd() * w, gy = rnd() * h; g.strokeStyle = rnd() < 0.5 ? 'rgba(60,110,40,.35)' : 'rgba(150,185,90,.3)'; g.beginPath(); g.moveTo(gx, gy); g.lineTo(gx + (rnd() - 0.5) * 3, gy - 4 - rnd() * 6); g.stroke(); } g.fillStyle = 'rgba(150,120,70,.16)'; g.fillRect(w * 0.3, h * 0.04, w * 0.4, h * 0.14); g.fillRect(w * 0.3, h * 0.82, w * 0.4, h * 0.14); }
        g.strokeStyle = k === 'dusty' ? 'rgba(70,50,25,.5)' : 'rgba(80,60,30,.3)'; g.lineWidth = k === 'dusty' ? 1.5 : 1;
        for (let n = 0; n < L.crack; n++) { g.beginPath(); const x0 = 30 + rnd() * 190, y0 = 100 + rnd() * 800; g.moveTo(x0, y0); g.lineTo(x0 + 18 * (rnd() - 0.5), y0 + 30 + rnd() * 70); if (k === 'dusty' && rnd() < 0.5) g.lineTo(x0 + 26 * (rnd() - 0.5), y0 + 80 + rnd() * 70); g.stroke(); }
        g.lineWidth = 1;
      });
    }
    const blobTex = canvasTex(64, 64, (g, w, h) => { const gr = g.createRadialGradient(32, 32, 2, 32, 32, 30); gr.addColorStop(0, 'rgba(0,0,0,.55)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
    const glowTex = canvasTex(64, 64, (g, w, h) => { const gr = g.createRadialGradient(32, 32, 2, 32, 32, 31); gr.addColorStop(0, 'rgba(255,248,215,.95)'); gr.addColorStop(0.3, 'rgba(255,244,200,.35)'); gr.addColorStop(1, 'rgba(255,244,200,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
    const ballTex = canvasTex(128, 64, (g, w, h) => { g.fillStyle = '#c4112f'; g.fillRect(0, 0, w, h); g.fillStyle = '#ff7a90'; g.fillRect(0, 0, w, 20); g.strokeStyle = '#fff'; g.lineWidth = 3; g.beginPath(); g.moveTo(0, h / 2); g.lineTo(w, h / 2); g.stroke(); g.setLineDash([4, 3]); g.lineWidth = 1.5; g.beginPath(); g.moveTo(0, h / 2 - 5); g.lineTo(w, h / 2 - 5); g.moveTo(0, h / 2 + 5); g.lineTo(w, h / 2 + 5); g.stroke(); });

    /* ---------- lights, sky, ground, stadium ---------- */
    scene.add(new T.HemisphereLight(0xcfe0ff, 0x2f7a43, 0.78)); const sun = new T.DirectionalLight(0xfff0d0, 0.7); sun.position.set(-22, 46, -6 + CZ); sun.target.position.set(0, 0, CZ); scene.add(sun, sun.target);
    sun.castShadow = true; sun.shadow.mapSize.set(lowEnd ? 1024 : 2048, lowEnd ? 1024 : 2048); Object.assign(sun.shadow.camera, { left: -17, right: 17, top: 21, bottom: -21, near: 5, far: 120 }); sun.shadow.bias = -0.0006; sun.shadow.radius = 2;   // real shadows over the pitch and the close fielders scene.add(new T.AmbientLight(0xffffff, 0.12));
    const sky = new T.Mesh(new T.SphereGeometry(420, 24, 16), new T.MeshBasicMaterial({ map: skyTex, side: T.BackSide, fog: false })); scene.add(sky);
    const ground = new T.Mesh(new T.CircleGeometry(130, 64), new T.MeshLambertMaterial({ map: grassTex })); ground.rotation.x = -Math.PI / 2; ground.position.set(CX, 0, CZ); ground.receiveShadow = true; scene.add(ground);
    const rope = new T.Mesh(new T.TorusGeometry(ROPE, 0.12, 6, 96), new T.MeshBasicMaterial({ color: 0xf1f5f9 })); rope.rotation.x = Math.PI / 2; rope.position.set(CX, 0.1, CZ); scene.add(rope);
    const circle = new T.Mesh(new T.RingGeometry(27.3, 27.6, 96), new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.35 })); circle.rotation.x = -Math.PI / 2; circle.position.set(CX, 0.02, CZ); scene.add(circle);
    const boards = new T.Mesh(new T.CylinderGeometry(72.5, 72.5, 1.2, 96, 1, true), new T.MeshBasicMaterial({ map: adTex, side: T.BackSide, color: 0xc8c8c8 })); boards.position.set(CX, 0.6, CZ); scene.add(boards);
    const stands = new T.Mesh(new T.CylinderGeometry(112, 76, 34, 96, 1, true), new T.MeshBasicMaterial({ map: crowdTex, side: T.BackSide, color: 0x80869a })); stands.position.set(CX, 17, CZ); scene.add(stands);
    const roof = new T.Mesh(new T.RingGeometry(108, 124, 96), new T.MeshBasicMaterial({ color: 0x0c111a, side: T.DoubleSide })); roof.rotation.x = -Math.PI / 2; roof.position.set(CX, 36, CZ); scene.add(roof);
    for (let i = 0; i < 4; i++) { const a = Math.PI / 4 + i * Math.PI / 2, x = CX + Math.cos(a) * 104, z = CZ + Math.sin(a) * 104; const pole = new T.Mesh(new T.CylinderGeometry(0.7, 1.1, 60, 8), new T.MeshLambertMaterial({ color: 0x242b39 })); pole.position.set(x, 30, z); scene.add(pole); const head = new T.Mesh(new T.BoxGeometry(14, 7, 2), new T.MeshBasicMaterial({ color: 0xfff7d6, fog: false })); head.position.set(x, 62, z); head.lookAt(CX, 20, CZ); scene.add(head); const sp = new T.Sprite(new T.SpriteMaterial({ map: glowTex, blending: T.AdditiveBlending, depthWrite: false, fog: false })); sp.scale.set(70, 70, 1); sp.position.set(x, 62, z); scene.add(sp); }
    const pitch = new T.Mesh(new T.PlaneGeometry(3.05, PL + 4.4), new T.MeshLambertMaterial({ map: pitchTexFor('balanced') })); pitch.rotation.x = -Math.PI / 2; pitch.position.set(0, 0.01, PL / 2); pitch.receiveShadow = true; scene.add(pitch);
    const lineMat = new T.MeshBasicMaterial({ color: 0xffffff });
    /* creases: bowling crease (short, 2.64 m, through the stumps), popping crease (long, 7.32 m, 1.22 m in front), return creases (2.44 m from the bowling crease, beyond the popping crease) */
    [[0, 1.22, 1], [PL, PL - 1.22, -1]].forEach(zz => {
      const ln = (w, d, x, z) => { const b = new T.Mesh(new T.PlaneGeometry(w, d), lineMat); b.rotation.x = -Math.PI / 2; b.position.set(x, 0.025, z); scene.add(b); };
      ln(2.64, 0.07, 0, zz[0]); ln(7.32, 0.07, 0, zz[1]);
      [-1.32, 1.32].forEach(x => ln(0.07, 2.44, x, zz[0] + zz[2] * 1.22));
    });
    /* stumps and bails */
    const stumpGeo = new T.CylinderGeometry(0.019, 0.019, 0.71, 8), stumpMat = new T.MeshLambertMaterial({ color: 0xf5f0dc }), bailGeo = new T.CylinderGeometry(0.01, 0.01, 0.11, 6), bailMat = new T.MeshLambertMaterial({ color: 0xfacc15 });
    const sets = [0, PL].map(z => { const g = new T.Group(), st = [], bl = []; [-0.114, 0, 0.114].forEach(x => { const m = new T.Mesh(stumpGeo, stumpMat); m.castShadow = true; m.position.set(x, 0.355, 0); g.add(m); st.push(m); }); [-0.057, 0.057].forEach(x => { const m = new T.Mesh(bailGeo, bailMat); m.rotation.z = Math.PI / 2; m.position.set(x, 0.72, 0); g.add(m); bl.push(m); }); g.position.set(0, 0, z); scene.add(g); return { g, st, bl }; });
    /* sight screens behind both ends, camera flashes twinkling in the stands, and dust where the ball pitches */
    [-1, 1].forEach(sgn => {
      const sg = new T.Group(), fr = new T.Mesh(new T.BoxGeometry(15, 10.4, 0.5), new T.MeshLambertMaterial({ color: 0x1f2937 })), bd = new T.Mesh(new T.BoxGeometry(14, 9.4, 0.62), new T.MeshLambertMaterial({ color: 0xffffff, emissive: 0xaab4c4 }));
      fr.position.y = 5.4; bd.position.y = 5.4; sg.add(fr, bd); [-6.6, 6.6].forEach(x => { const lg = new T.Mesh(new T.BoxGeometry(0.4, 1, 0.4), new T.MeshLambertMaterial({ color: 0x374151 })); lg.position.set(x, 0.5, 0); sg.add(lg); });
      sg.position.set(CX, 0, CZ + sgn * 65.5); scene.add(sg);
    });
    const SPK = 240, spkGeo = new T.BufferGeometry(), spkPos = new Float32Array(SPK * 3);
    const spkPlace = i => { const a = rnd() * Math.PI * 2, h = 4 + rnd() * 26, rr = 76 + 36 * h / 34 - 1.5; spkPos[i * 3] = CX + Math.cos(a) * rr; spkPos[i * 3 + 1] = h; spkPos[i * 3 + 2] = CZ + Math.sin(a) * rr; };
    for (let i = 0; i < SPK; i++) spkPlace(i);
    spkGeo.setAttribute('position', new T.BufferAttribute(spkPos, 3));
    const sparks = new T.Points(spkGeo, new T.PointsMaterial({ size: 2.6, map: glowTex, transparent: true, depthWrite: false, blending: T.AdditiveBlending, color: 0xfff6d8, fog: false, opacity: 0.85 })); scene.add(sparks);
    const dust = []; for (let i = 0; i < 18; i++) { const sp = new T.Sprite(new T.SpriteMaterial({ map: glowTex, color: 0xcbb68a, transparent: true, depthWrite: false, opacity: 0 })); sp.visible = false; sp.userData = { age: 9, vx: 0, vy: 0, vz: 0 }; scene.add(sp); dust.push(sp); }
    let cheer = 0, lastBd = null, lastBallY = null, lastNow = (root.performance || Date).now();
    function puff(x, z, n, big) { let k = 0; dust.forEach(sp => { if (k >= n || sp.userData.age < 1) return; k++; sp.userData = { age: 0, vx: (rnd() - 0.5) * 1.6, vy: 0.5 + rnd() * 1.1, vz: (rnd() - 0.5) * 1.6 }; sp.position.set(x, 0.1, z); sp.scale.setScalar(big ? 0.9 : 0.5); sp.visible = true; }); }
    /* ball + trail + blob shadow */
    const ballMesh = new T.Mesh(new T.SphereGeometry(0.075, 14, 10), new T.MeshLambertMaterial({ map: ballTex })); ballMesh.visible = false; scene.add(ballMesh);
    const ballShadow = new T.Mesh(new T.PlaneGeometry(0.6, 0.6), new T.MeshBasicMaterial({ map: blobTex, transparent: true, depthWrite: false })); ballShadow.rotation.x = -Math.PI / 2; scene.add(ballShadow);
    const trail = []; for (let i = 0; i < 8; i++) { const m = new T.Mesh(new T.SphereGeometry(0.06, 6, 5), new T.MeshBasicMaterial({ color: 0xff5a6e, transparent: true, opacity: 0.2, depthWrite: false })); m.visible = false; scene.add(m); trail.push(m); }

    /* ---------- characters ---------- */
    const shared = { cyl: new T.CylinderGeometry(0.62, 1, 1, 16), cyl1: new T.CylinderGeometry(1, 1, 1, 16), box: new T.BoxGeometry(1, 1, 1), sph: new T.SphereGeometry(1, 20, 14), hemi: new T.SphereGeometry(1, 20, 10, 0, Math.PI * 2, 0, Math.PI * 0.56), plane: new T.PlaneGeometry(1, 1) };
    const lam = c => new T.MeshLambertMaterial({ color: c });
    const _x = V(0, 0, 0), _y = V(0, 0, 0), _z = V(0, 0, 0), _m = new T.Matrix4();
    function setBasis(mesh, pos, x, y, z) { mesh.matrixAutoUpdate = false; _m.makeBasis(x, y, z); _m.setPosition(pos); mesh.matrix.copy(_m); mesh.matrixWorldNeedsUpdate = true; }
    /* a limb from point a to b, radius r (thickness scale), slightly tapered by geometry */
    function seg(mesh, a, b, rx, rz) { _y.copy(b).sub(a); const L = _y.length() || 1e-4; _y.normalize(); _x.copy(Math.abs(_y.y) > 0.95 ? V(1, 0, 0) : V(0, 1, 0)).cross(_y).normalize(); _z.copy(_y).cross(_x).normalize(); setBasis(mesh, _m2.copy(a).add(b).multiplyScalar(0.5), _x.clone().multiplyScalar(rx), _y.clone().multiplyScalar(L), _z.clone().multiplyScalar(rz == null ? rx : rz)); }
    const _m2 = V(0, 0, 0);
    function ik2(A, B, L1, L2, pole) {
      const d = B.clone().sub(A); let dist = d.length(); const dir = d.clone().normalize(), maxd = L1 + L2 - 0.002; if (dist > maxd) { dist = maxd; B = A.clone().add(dir.clone().multiplyScalar(maxd)); }
      const a = (L1 * L1 - L2 * L2 + dist * dist) / (2 * Math.max(dist, 0.001)), h = Math.sqrt(Math.max(L1 * L1 - a * a, 0));
      const pv = pole.clone().sub(dir.clone().multiplyScalar(pole.dot(dir))); if (pv.lengthSq() < 1e-6) pv.set(0, 0, 1); pv.normalize();
      return { mid: A.clone().add(dir.clone().multiplyScalar(a)).add(pv.multiplyScalar(h)), end: B };
    }
    const shirtNumTex = {};
    function numTex(name, num, trim) { const k = name + '|' + num + '|' + trim; if (shirtNumTex[k]) return shirtNumTex[k]; const t = canvasTex(128, 128, (g, w, h) => { g.clearRect(0, 0, w, h); g.fillStyle = trim; g.textAlign = 'center'; const nm = String(name || '').split(' ').pop().toUpperCase().slice(0, 12); if (nm) { g.font = 'bold 14px system-ui'; const wd = g.measureText(nm).width || 1; g.font = 'bold ' + Math.min(18, 14 * 112 / wd) + 'px system-ui'; g.fillText(nm, w / 2, 24); } g.font = 'bold 74px system-ui'; g.fillText(String(num), w / 2, 100); }); return (shirtNumTex[k] = t); }

    function makeFigure() {
      const g = new T.Group(), P = {}, M = {};
      ['shirt', 'sleeve', 'pants', 'skin', 'hair', 'shoe', 'pad', 'glove', 'helmet', 'cap', 'wood', 'grip', 'trim', 'dark', 'white'].forEach(k => M[k] = lam(0xffffff));
      M.shoe.color.set(0x0f172a); M.pad.color.set(0xf8fafc); M.glove.color.set(0xf8fafc); M.helmet.color.set(0x1e3a8a); M.wood.color.set(0xf0d9a5); M.wood.emissive = new T.Color(0x3a2a10); M.grip.color.set(0x1f2937); M.dark.color.set(0x0b0f17); M.white.color.set(0xf4f6f8); M.pants.color.set(0xeef0f3);
      const mk = (geo, mat) => { const m = new T.Mesh(geo, mat); m.castShadow = true; g.add(m); return m; };
      P.torso = mk(shared.cyl, M.shirt); P.pelvis = mk(shared.cyl1, M.pants); P.neck = mk(shared.cyl1, M.skin); P.collar = mk(shared.cyl1, M.trim); P.belt = mk(shared.cyl1, M.dark);
      ['L', 'R'].forEach(k => { P['th' + k] = mk(shared.cyl, M.pants); P['sh' + k] = mk(shared.cyl, M.pants); P['pad' + k] = mk(shared.box, M.pad); P['foot' + k] = mk(shared.box, M.shoe); P['ua' + k] = mk(shared.cyl, M.sleeve); P['fa' + k] = mk(shared.cyl, M.skin); P['hand' + k] = mk(shared.sph, M.skin); P['kn' + k] = mk(shared.sph, M.pad); });
      /* head group: face features at +z */
      const head = new T.Group(); g.add(head); P.head = head;
      const hs = new T.Mesh(shared.sph, M.skin); hs.castShadow = true; hs.scale.set(0.098, 0.118, 0.105); head.add(hs); P.hs = hs;
      const eyeMat = lam(0xf8fafc), pupil = lam(0x0b0b0b);
      [-1, 1].forEach(s => { const e = new T.Mesh(shared.sph, eyeMat); e.scale.set(0.017, 0.011, 0.008); e.position.set(s * 0.038, 0.012, 0.098); head.add(e); const p = new T.Mesh(shared.sph, pupil); p.scale.set(0.008, 0.008, 0.005); p.position.set(s * 0.038, 0.012, 0.104); head.add(p); const br = new T.Mesh(shared.box, M.hair); br.scale.set(0.034, 0.006, 0.006); br.position.set(s * 0.04, 0.04, 0.098); head.add(br); const ear = new T.Mesh(shared.sph, M.skin); ear.scale.set(0.012, 0.025, 0.018); ear.position.set(s * 0.097, 0, 0); head.add(ear); });
      const nose = new T.Mesh(shared.sph, M.skin); nose.scale.set(0.014, 0.022, 0.016); nose.position.set(0, -0.012, 0.108); head.add(nose);
      const mouth = new T.Mesh(shared.box, lam(0x7a3b30)); mouth.scale.set(0.034, 0.005, 0.005); mouth.position.set(0, -0.058, 0.098); head.add(mouth);
      P.beard = new T.Mesh(shared.hemi, M.hair); P.beard.scale.set(0.088, 0.075, 0.09); P.beard.rotation.x = Math.PI; P.beard.position.set(0, -0.025, 0.01); head.add(P.beard);
      P.shades = new T.Mesh(shared.box, M.dark); P.shades.scale.set(0.1, 0.022, 0.012); P.shades.position.set(0, 0.012, 0.103); head.add(P.shades);
      P.hair = new T.Mesh(shared.hemi, M.hair); P.hair.scale.set(0.108, 0.122, 0.112); P.hair.position.y = 0.006; P.hair.rotation.x = -0.25; head.add(P.hair);
      P.cap = new T.Mesh(shared.hemi, M.cap); P.cap.scale.set(0.116, 0.12, 0.12); P.cap.position.y = 0.012; head.add(P.cap);
      P.brim = new T.Mesh(shared.box, M.cap); P.brim.scale.set(0.15, 0.008, 0.075); P.brim.position.set(0, 0.034, 0.12); P.brim.rotation.x = 0.2; head.add(P.brim);
      P.helmet = new T.Mesh(shared.hemi, M.helmet); P.helmet.scale.set(0.125, 0.128, 0.13); P.helmet.position.y = 0.012; head.add(P.helmet);
      P.guard = new T.Mesh(shared.box, M.helmet); P.guard.scale.set(0.2, 0.07, 0.05); P.guard.position.set(0, -0.045, -0.085); head.add(P.guard);
      P.peak = new T.Mesh(shared.box, M.helmet); P.peak.scale.set(0.16, 0.008, 0.06); P.peak.position.set(0, 0.045, 0.125); head.add(P.peak);
      P.grille = new T.Group(); const gm = lam(0xcbd2dc); for (let i = -2; i <= 2; i++) { const b = new T.Mesh(shared.box, gm); b.scale.set(0.004, 0.09, 0.004); b.position.set(i * 0.03, -0.045, 0.128); P.grille.add(b); } [-0.02, -0.06, -0.09].forEach(yy => { const b = new T.Mesh(shared.box, gm); b.scale.set(0.15, 0.004, 0.004); b.position.set(0, yy, 0.128); P.grille.add(b); }); head.add(P.grille);
      P.hat = new T.Group(); { const t1 = new T.Mesh(shared.cyl1, M.white); t1.scale.set(0.17, 0.008, 0.17); t1.position.y = 0.05; P.hat.add(t1); const t2 = new T.Mesh(shared.hemi, M.white); t2.scale.set(0.115, 0.1, 0.115); t2.position.y = 0.05; P.hat.add(t2); } head.add(P.hat);
      /* back of shirt: name and number */
      P.num = new T.Mesh(shared.plane, new T.MeshBasicMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide })); g.add(P.num);
      /* bat */
      const bat = new T.Group(); P.bat = bat; g.add(bat); P.handle = new T.Mesh(shared.cyl1, M.grip); P.blade = new T.Mesh(shared.box, M.wood); P.shoulder = new T.Mesh(shared.box, M.wood); P.handle.castShadow = P.blade.castShadow = P.shoulder.castShadow = true; bat.add(P.handle, P.blade, P.shoulder); bat.matrixAutoUpdate = false;
      P.hballMesh = new T.Mesh(new T.SphereGeometry(0.06, 10, 8), new T.MeshLambertMaterial({ map: ballTex })); g.add(P.hballMesh);
      P.shadow = new T.Mesh(shared.plane, new T.MeshBasicMaterial({ map: blobTex, transparent: true, depthWrite: false, opacity: 0.55 })); P.shadow.rotation.x = -Math.PI / 2; P.shadow.scale.set(1.5, 1.5, 1); g.add(P.shadow);
      g.userData = { P, M, sig: '' }; scene.add(g); return g;
    }

    function dress(g, a) {
      const U = g.userData, M = U.M, P = U.P, lk = a.look || {}, sig = [a.col, a.trim, a.role, lk.skin, lk.hair, lk.beard, lk.shades, lk.bald, a.num, a.name].join('|'); if (U.sig === sig) return; U.sig = sig;
      const role = a.role, ump = role === 'ump', bat = role === 'bat', keep = role === 'keeper';
      M.shirt.color.set(ump ? 0xe5e7eb : a.col || '#2563eb'); M.sleeve.color.set(ump ? 0xe5e7eb : a.col || '#2563eb'); M.pants.color.set(ump ? 0x222a38 : 0xeef0f3); M.skin.color.set(lk.skin || a.skin || '#c58c66'); M.hair.color.set(lk.hair || '#1b1b1b'); M.cap.color.set(a.col || '#f59e0b'); M.trim.color.set(ump ? 0x9ca3af : a.trim || '#ffffff');
      P.beard.visible = !!lk.beard; P.shades.visible = !!lk.shades; P.hair.visible = !lk.bald && !bat && !ump; P.cap.visible = !bat && !ump && !keep; P.brim.visible = P.cap.visible; P.helmet.visible = bat; P.guard.visible = bat; P.peak.visible = bat; P.grille.visible = bat; P.hat.visible = ump; P.bat.visible = bat;
      P.hair.visible = !lk.bald && !bat && !ump; if (keep) P.hair.visible = !lk.bald;
      ['L', 'R'].forEach(k => { P['pad' + k].visible = bat || keep; P['kn' + k].visible = bat || keep; });
      M.glove.color.set(0xf8fafc);
      P.num.visible = !ump && a.num != null; if (P.num.visible) { P.num.material.map = numTex(a.name, a.num, a.trim || '#ffffff'); P.num.material.needsUpdate = true; }
      ['L', 'R'].forEach(k => { P['ua' + k].material = ump ? M.shirt : M.sleeve; P['fa' + k].material = ump ? M.shirt : M.skin; });
    }

    function apply(g, a, t) {
      const U = g.userData, P = U.P, ps = a.pose || {}, role = a.role, bat = role === 'bat', keep = role === 'keeper', build = (a.look && a.look.build) || 1;
      dress(g, a); g.visible = true;
      const yaw = a.yaw || 0, f = V(Math.sin(yaw), 0, Math.cos(yaw)), r = V(-Math.cos(yaw), 0, Math.sin(yaw)), up = V(0, 1, 0), root = V(tx(a.x), 0, a.z);
      const crouch = ps.crouch === true ? 0.26 : (ps.crouch || 0), lean = (ps.lean || 0) * 1.4 + crouch * 1.2 + (bat ? 0.1 : 0), jump = (ps.jump || 0);
      const hipC = root.clone().add(V(0, 0.93 - crouch + jump, 0)).add(f.clone().multiplyScalar(lean * 0.12 + (crouch ? 0.05 : 0)));
      const upT = V(0, Math.cos(lean), 0).add(f.clone().multiplyScalar(Math.sin(lean))).normalize(), neck = hipC.clone().add(upT.clone().multiplyScalar(0.56));
      const shc = neck.clone().sub(upT.clone().multiplyScalar(0.05)), sw = 0.2 * build, SL = shc.clone().sub(r.clone().multiplyScalar(sw)), SR = shc.clone().add(r.clone().multiplyScalar(sw));
      const headPos = neck.clone().add(upT.clone().multiplyScalar(0.18)).add(f.clone().multiplyScalar(0.02));
      /* torso, pelvis, neck */
      const zT = f.clone().sub(upT.clone().multiplyScalar(f.dot(upT))).normalize();
      setBasis(P.torso, hipC.clone().add(neck).multiplyScalar(0.5).add(upT.clone().multiplyScalar(0.02)), r.clone().multiplyScalar(0.235 * build), neck.clone().sub(hipC), zT.clone().multiplyScalar(0.15 * build));
      setBasis(P.pelvis, hipC.clone().sub(V(0, 0.04, 0)), r.clone().multiplyScalar(0.165 * build), V(0, 0.2, 0), f.clone().multiplyScalar(0.12));
      seg(P.neck, neck.clone().sub(upT.clone().multiplyScalar(0.02)), headPos.clone().sub(upT.clone().multiplyScalar(0.06)), 0.045);
      P.head.position.copy(headPos); P.head.rotation.set(0, (a.headYaw != null ? a.headYaw : yaw) - 0, 0); P.head.rotation.y = (a.headYaw != null ? a.headYaw : yaw); P.head.rotation.x = -lean * 0.4 + (ps.dejected ? 0.4 : 0);
      setBasis(P.collar, neck.clone().sub(upT.clone().multiplyScalar(0.015)), r.clone().multiplyScalar(0.082), upT.clone().multiplyScalar(0.03), zT.clone().multiplyScalar(0.07));
      setBasis(P.belt, hipC.clone().add(upT.clone().multiplyScalar(0.07)), r.clone().multiplyScalar(0.172 * build), upT.clone().multiplyScalar(0.04), zT.clone().multiplyScalar(0.128 * build));
      /* legs */
      const run = ps.legPhase || 0, amp = run ? 0.38 : 0, stance = a.stance || (bat ? (ps.crouch ? 0.15 : 0.22) : keep ? 0.2 : 0.14);
      const feet = {};
      ['L', 'R'].forEach(k => {
        const s = k === 'L' ? -1 : 1, H = hipC.clone().add(r.clone().multiplyScalar(s * 0.09 * build)), ph = run + (s > 0 ? 0 : Math.PI);
        const foot = root.clone().add(r.clone().multiplyScalar(s * stance)).add(f.clone().multiplyScalar(run ? Math.sin(ph) * amp : (bat ? (s < 0 ? 0.0 : -0.1) : 0))); foot.y = 0.07 + (run ? Math.max(0, Math.cos(ph)) * 0.2 : 0) + (jump > 0.03 ? jump * 0.8 : 0);
        const ik = ik2(H, foot, 0.44, 0.44, f.clone().add(V(0, 0.05, 0))); feet[k] = ik;
        seg(P['th' + k], H, ik.mid, 0.085 * build); seg(P['sh' + k], ik.mid, ik.end, 0.065 * build);
        const padOn = P['pad' + k].visible; if (padOn) { seg(P['pad' + k], ik.mid.clone().add(V(0, 0.04, 0)), ik.end.clone().add(V(0, 0.03, 0)), 0.115, 0.07); setBasis(P['kn' + k], ik.mid, r.clone().multiplyScalar(0.075), V(0, 0.07, 0), f.clone().multiplyScalar(0.09)); }
        setBasis(P['foot' + k], ik.end.clone().add(f.clone().multiplyScalar(0.07)).sub(V(0, 0.045, 0)), r.clone().multiplyScalar(0.05), V(0, 0.05, 0), f.clone().multiplyScalar(0.13));
      });
      /* arms */
      const hands = {};
      let batInfo = null;
      if (ps.bat) {
        const b = ps.bat, D = V(-Math.sin(b.psi), 0, Math.cos(b.psi)).normalize(), th = b.th, bd = D.clone().multiplyScalar(Math.sin(th)).add(V(0, -Math.cos(th), 0)).normalize();
        const hy = b.hy != null ? b.hy : lerp(0.95, 1.4, clamp((Math.abs(th) - 0.3) / 1.8, 0, 1));
        const G = root.clone().add(V(0, hy, 0)).add(D.clone().multiplyScalar(b.reach != null ? b.reach : 0.26 * Math.sin(th * 0.5))).add(f.clone().multiplyScalar(0.12)).add(r.clone().multiplyScalar(0.04));
        hands.R = G; hands.L = G.clone().sub(bd.clone().multiplyScalar(0.11)); batInfo = { G, top: hands.L, bd, th, D };
      }
      ['L', 'R'].forEach(k => {
        const s = k === 'L' ? -1 : 1, S = k === 'L' ? SL : SR; let hand = hands[k];
        if (!hand) {
          const a0 = k === 'L' ? ps.aL || 0 : ps.aR || 0, sag = ps.sag || run;
          const dir = (sag ? f.clone().multiplyScalar(Math.sin(a0)) : r.clone().multiplyScalar(Math.sin(a0) + s * 0.1)).add(V(0, -Math.cos(a0), 0)); hand = S.clone().add(dir.normalize().multiplyScalar(0.56));
          if (keep && !ps.aL) hand = S.clone().add(f.clone().multiplyScalar(0.28)).add(V(0, -0.34, 0)).add(r.clone().multiplyScalar(s * 0.04));
        }
        const ik = ik2(S, hand, 0.3, 0.28, V(0, -0.7, 0).add(r.clone().multiplyScalar(s * 0.45)).sub(f.clone().multiplyScalar(0.35)));
        seg(P['ua' + k], S, ik.mid, 0.052 * build); seg(P['fa' + k], ik.mid, ik.end, 0.04);
        const gl = bat || keep; setBasis(P['hand' + k], ik.end, V(1, 0, 0).multiplyScalar(gl ? 0.062 : 0.046), V(0, gl ? 0.052 : 0.046, 0), V(0, 0, gl ? 0.06 : 0.046)); P['hand' + k].material = gl ? U.M.glove : U.M.skin; hands['p' + k] = ik.end;
      });
      /* bat mesh from the hands along the swing direction */
      if (batInfo) {
        const { top, bd, D: SD } = batInfo, xa0 = bd.clone().cross(SD), xa = (xa0.lengthSq() < 0.02 ? V(1, 0, 0).cross(bd) : xa0).normalize(), za = xa.clone().cross(bd).normalize(), origin = hands.pR.clone().add(hands.pL).multiplyScalar(0.5);
        const hand0 = origin.clone().sub(bd.clone().multiplyScalar(0.1)), hEnd = hand0.clone().add(bd.clone().multiplyScalar(0.34)), bEnd = hEnd.clone().add(bd.clone().multiplyScalar(0.58));
        P.bat.visible = true; P.bat.matrix.identity(); P.bat.matrixAutoUpdate = false;
        seg(P.handle, hand0, hEnd, 0.02); setBasis(P.blade, hEnd.clone().add(bd.clone().multiplyScalar(0.35)), xa.clone().multiplyScalar(0.14), bd.clone().multiplyScalar(0.58), za.clone().multiplyScalar(0.034));
        setBasis(P.shoulder, hEnd.clone().add(bd.clone().multiplyScalar(0.04)), xa.clone().multiplyScalar(0.11), bd.clone().multiplyScalar(0.12), za.clone().multiplyScalar(0.028));
        U.batTip = bEnd;
      } else if (bat) P.bat.visible = false;
      /* ball in the bowler's hand until release */
      P.hballMesh.visible = !!ps.ball && !!hands.pR; if (P.hballMesh.visible) P.hballMesh.position.copy(hands.pR).add(V(0, 0.07, 0));
      /* shirt number on the back */
      if (P.num.visible) { const back = hipC.clone().add(neck).multiplyScalar(0.5).sub(zT.clone().multiplyScalar(0.158 * build)).add(upT.clone().multiplyScalar(0.08)); setBasis(P.num, back, r.clone().multiplyScalar(0.34), upT.clone().multiplyScalar(0.34), zT.clone().multiplyScalar(-1)); }
      P.shadow.position.set(root.x, 0.03, root.z); P.shadow.visible = true;
    }

    const figs = {};
    function figureFor(key) { return figs[key] || (figs[key] = makeFigure()); }

    /* ---------- per-frame render ---------- */
    function setProj(cx, cy, Fx) { const n = 0.1, l = -n * cx / Fx, rr = n * (W - cx) / Fx, tp = n * cy / Fx, bt = -n * (H - cy) / Fx; camera.projectionMatrix.makePerspective(l, rr, tp, bt, n, 600); camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert(); }
    function render(info) {
      const view = info.view;
      Object.values(figs).forEach(g => { g.visible = false; });
      (info.actors || []).forEach(a => apply(figureFor(a.key), a, info.t));
      /* stumps (bowled: they fly) */
      sets.forEach((s, i) => { const hit = i === 0 ? info.stumpHit : null; s.st.forEach((m, j) => { if (hit != null) { m.position.set((j - 1) * 0.114 + (j - 1) * hit * 0.5, 0.355 - hit * 0.12 + Math.sin(hit * 3) * 0.1, -hit * (0.5 + j * 0.2)); m.rotation.set(hit * (1.5 + j), 0, (j - 1) * hit * 1.2); } else { m.position.set((j - 1) * 0.114, 0.355, 0); m.rotation.set(0, 0, 0); } }); s.bl.forEach((m, j) => { if (hit != null) { m.position.set((j ? 1 : -1) * (0.057 + hit * 0.7), 0.72 + Math.sin(Math.min(hit, 1) * 3.1) * 0.9, -hit * 1.4); m.rotation.set(hit * 6, 0, hit * 5); } else { m.position.set((j ? 1 : -1) * 0.057, 0.72, 0); m.rotation.set(0, 0, Math.PI / 2); } }); });
      if (info.stumpHit != null && !(render._sh > 0)) puff(0, 0, 9, true); render._sh = info.stumpHit == null ? 0 : info.stumpHit + 0.001;
      /* ball */
      const b = info.ball; ballMesh.visible = !!b; ballShadow.visible = !!b;
      if (b) { ballMesh.position.set(tx(b.x), Math.max(0.08, b.y), b.z); ballMesh.rotation.x += 0.4; ballShadow.position.set(tx(b.x), 0.04, b.z); const s = 1 + b.y * 0.5; ballShadow.scale.set(s, s, 1); }
      if (b) { const bd2 = Math.hypot(tx(b.x) - CX, b.z - CZ); if (lastBd != null && lastBd < ROPE && bd2 >= ROPE) cheer = 1; lastBd = bd2; } else lastBd = null;
      if (b) { if (lastBallY != null && lastBallY > 0.2 && b.y <= 0.13 && Math.abs(b.z - PL / 2) < PL / 2 + 1.5 && Math.abs(b.x) < 2) puff(tx(b.x), b.z, 7, false); lastBallY = b.y; } else lastBallY = null;
      { const nw = (root.performance || Date).now(), dt = Math.min(0.1, (nw - lastNow) / 1000); lastNow = nw;
        dust.forEach(sp => { const u = sp.userData; if (u.age >= 1) { sp.visible = false; return; } u.age += dt * 1.6; sp.position.x += u.vx * dt; sp.position.y += u.vy * dt; sp.position.z += u.vz * dt; sp.scale.setScalar(sp.scale.x + dt * 1.4); sp.material.opacity = Math.max(0, 0.5 * (1 - u.age)); });
        cheer = Math.max(0, cheer - dt * 0.6);
        for (let i = 0; i < 7 + Math.round(cheer * 60); i++) spkPlace((Math.random() * SPK) | 0); spkGeo.attributes.position.needsUpdate = true;
        sparks.material.size = 2.6 + cheer * 2.6; sparks.material.opacity = 0.85 + cheer * 0.15;
        stands.material.color.setRGB(0.5 + cheer * 0.35, 0.52 + cheer * 0.33, 0.6 + cheer * 0.25);
        rope.material.color.setRGB(0.95, 0.96 + 0 * cheer, 0.98 - cheer * 0.5); }
      (info.trail || []).forEach((q, i) => { if (!trail[i]) return; trail[i].visible = !!q; if (q) { trail[i].position.set(tx(q.x), Math.max(0.08, q.y), q.z); trail[i].scale.setScalar(0.9 - i * 0.08); trail[i].material.opacity = 0.32 - i * 0.035; } });
      for (let i = (info.trail || []).length; i < trail.length; i++) trail[i].visible = false;
      /* camera */
      if (view === 'cam') {
        const c = info.cam, tgt = V(tx(c.x), 0.6, c.z), dist = c.dist || 16, hgt = c.height || 9;
        camera.position.set(tgt.x + (c.ox || 0), tgt.y + hgt, tgt.z - dist); camera.lookAt(tgt); setProj(W / 2, H * 0.5, 560);
      } else if (view === 'eye') {
        camera.position.set(tx(info.eyeX || 0), 1.7, 0.6); camera.rotation.set(0.03, Math.PI, 0); camera.updateMatrixWorld(); setProj(W / 2, HY + 40, F * 2.1);
      } else {
        const c = view === 'bat' ? { z: -7.4, y: 3.6 } : { z: PL + 10.5, y: 4.4 };
        camera.position.set(0, c.y, c.z); camera.rotation.set(0, view === 'bat' ? Math.PI : 0, 0); camera.updateMatrixWorld(); setProj(W / 2, HY, view === 'bat' ? F * 0.78 : F);
      }
      camera.updateMatrixWorld();
      sky.position.copy(camera.position);
      renderer.render(scene, camera);
    }
    function dispose() { try { renderer.dispose(); } catch (e) { } }
    let curPitch = 'balanced';
    function setPitch(type) { if (type === curPitch) return; curPitch = type; pitch.material.map = pitchTexFor(type); pitch.material.needsUpdate = true; }
    return { canvas, render, dispose, scene, camera, figs, setPitch };
  }
  root.Arcade3D = { create };
})(typeof window !== 'undefined' ? window : this);
