/* Synthesised game sounds (Web Audio, no audio files): bat, ball, stumps, crowd, umpire. Starts on the first tap/key; mute is remembered. */
(function (root) {
  let ac = null, master = null, noiseBuf = null, crowdGain = null, muted = false;
  try { muted = root.localStorage && root.localStorage.getItem('cm_mute') === '1'; } catch (e) { }
  function ctx() {
    if (ac) return ac;
    const AC = root.AudioContext || root.webkitAudioContext; if (!AC) return null;
    try {
      ac = new AC(); master = ac.createGain(); master.gain.value = muted ? 0 : 0.8; master.connect(ac.destination);
      const n = ac.sampleRate * 2; noiseBuf = ac.createBuffer(1, n, ac.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    } catch (e) { ac = null; }
    return ac;
  }
  function unlock() { const a = ctx(); if (a && a.state === 'suspended') a.resume(); }
  ['pointerdown', 'keydown', 'touchstart'].forEach(ev => root.addEventListener && root.addEventListener(ev, unlock, { passive: true }));
  const ok = () => { const a = ctx(); return a && a.state !== 'closed' && !muted ? a : null; };
  /* a burst of filtered noise */
  function noise(o) {
    const a = ok(); if (!a) return; const t0 = a.currentTime + (o.at || 0), s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain();
    s.buffer = noiseBuf; s.loop = true; f.type = o.type || 'bandpass'; f.frequency.setValueAtTime(o.f0 || 1000, t0); if (o.f1) f.frequency.exponentialRampToValueAtTime(o.f1, t0 + o.dur); f.Q.value = o.q || 1;
    g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(o.vol || 0.3, t0 + (o.att || 0.005)); g.gain.exponentialRampToValueAtTime(0.0001, t0 + o.dur);
    s.connect(f); f.connect(g); g.connect(master); s.start(t0, Math.random()); s.stop(t0 + o.dur + 0.05);
  }
  function tone(o) {
    const a = ok(); if (!a) return; const t0 = a.currentTime + (o.at || 0), os = a.createOscillator(), g = a.createGain();
    os.type = o.type || 'sine'; os.frequency.setValueAtTime(o.f0, t0); if (o.f1) os.frequency.exponentialRampToValueAtTime(o.f1, t0 + o.dur);
    g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(o.vol || 0.2, t0 + (o.att || 0.005)); g.gain.exponentialRampToValueAtTime(0.0001, t0 + o.dur);
    os.connect(g); g.connect(master); os.start(t0); os.stop(t0 + o.dur + 0.05);
  }
  const S = {
    unlock,
    get muted() { return muted; },
    setMuted(v) { muted = !!v; try { root.localStorage.setItem('cm_mute', muted ? '1' : '0'); } catch (e) { } if (master) master.gain.value = muted ? 0 : 0.8; if (!muted) unlock(); },
    whoosh() { noise({ f0: 500, f1: 1800, q: 0.7, dur: 0.35, vol: 0.12, att: 0.15 }); },                       // bowler's delivery
    bounce() { tone({ f0: 150, f1: 70, dur: 0.1, vol: 0.28, type: 'sine' }); noise({ f0: 900, q: 1, dur: 0.06, vol: 0.08 }); },
    bat(p) { p = p == null ? 0.6 : p; tone({ f0: 1150, f1: 380, dur: 0.07, vol: 0.2 + 0.25 * p, type: 'triangle' }); noise({ f0: 2400, q: 0.8, dur: 0.07, vol: 0.2 + 0.3 * p }); tone({ f0: 180, f1: 90, dur: 0.12, vol: 0.2 * p + 0.1 }); },   // crack of the bat
    edge() { noise({ f0: 3200, q: 1.5, dur: 0.05, vol: 0.2 }); tone({ f0: 900, f1: 600, dur: 0.05, vol: 0.12, type: 'square' }); },
    glove() { noise({ f0: 380, q: 0.7, dur: 0.1, vol: 0.34 }); tone({ f0: 120, f1: 70, dur: 0.1, vol: 0.2 }); },    // ball into the keeper's gloves
    pad() { noise({ f0: 260, q: 0.6, dur: 0.1, vol: 0.28 }); tone({ f0: 140, f1: 80, dur: 0.09, vol: 0.18 }); },
    stumps() { noise({ f0: 1800, q: 1.2, dur: 0.18, vol: 0.28 }); [0, 0.03, 0.07].forEach((d, i) => tone({ at: d, f0: 1500 - i * 220, f1: 800, dur: 0.14, vol: 0.12, type: 'triangle' })); tone({ f0: 160, f1: 70, dur: 0.15, vol: 0.3 }); },
    /* crowd: filtered noise swell; level 1 = polite clap, 2 = four, 3 = six / wicket roar */
    crowd(level) { level = level || 2; const d = 0.9 + level * 0.8; noise({ type: 'bandpass', f0: 500 + level * 120, f1: 800 + level * 200, q: 0.4, dur: d, vol: 0.1 + level * 0.07, att: 0.25 }); noise({ type: 'bandpass', f0: 1400, q: 0.5, dur: d * 0.8, vol: 0.04 + level * 0.03, att: 0.3, at: 0.1 }); if (level >= 3) tone({ f0: 330, f1: 420, dur: 0.6, vol: 0.03, type: 'sawtooth', att: 0.2 }); },
    clap() { for (let i = 0; i < 9; i++) noise({ at: i * 0.11 + Math.random() * 0.04, f0: 1800 + Math.random() * 800, q: 1, dur: 0.05, vol: 0.06 }); },
    appeal() { tone({ f0: 520, f1: 780, dur: 0.35, vol: 0.06, type: 'sawtooth', att: 0.05 }); noise({ f0: 1200, q: 0.8, dur: 0.4, vol: 0.12, att: 0.1 }); },      // "howzat"
    finger() { tone({ f0: 880, dur: 0.12, vol: 0.12, type: 'sine' }); },                                              // umpire raises the finger
    beep() { tone({ f0: 1000, dur: 0.1, vol: 0.12, type: 'square' }); tone({ at: 0.16, f0: 1000, dur: 0.1, vol: 0.12, type: 'square' }); },   // third umpire
    verdictOut() { tone({ f0: 300, f1: 200, dur: 0.5, vol: 0.18, type: 'sawtooth' }); },
    verdictNotOut() { tone({ f0: 520, dur: 0.15, vol: 0.14 }); tone({ at: 0.15, f0: 780, dur: 0.3, vol: 0.14 }); },
    run() { noise({ f0: 700, q: 0.8, dur: 0.12, vol: 0.1 }); }
  };
  root.CricketSound = S;
})(typeof window !== 'undefined' ? window : globalThis);
