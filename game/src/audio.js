export function createAudio() {
  let actx = null;
  let windNode = null;
  let pluckTimer = null;
  let started = false;

  function ensure() {
    if (actx) return actx;
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return null;
    actx = new Ctx();
    return actx;
  }

  const PENTA = [261.63, 293.66, 329.63, 392.00, 440.00, 523.25];

  function pluck(freq, when, dur) {
    if (!actx) return;
    const osc = actx.createOscillator();
    const gain = actx.createGain();
    osc.type = 'triangle';
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.0001, when);
    gain.gain.exponentialRampToValueAtTime(0.12, when + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, when + dur);
    osc.connect(gain).connect(actx.destination);
    osc.start(when);
    osc.stop(when + dur + 0.05);
  }

  function noiseBurst(dur, freq, vol) {
    if (!actx) return;
    const bufSize = actx.sampleRate * dur;
    const buf = actx.createBuffer(1, bufSize, actx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < bufSize; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / bufSize);
    const src = actx.createBufferSource();
    src.buffer = buf;
    const filter = actx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = freq || 800;
    filter.Q.value = 1.2;
    const gain = actx.createGain();
    gain.gain.value = vol || 0.15;
    src.connect(filter).connect(gain).connect(actx.destination);
    src.start();
  }

  function start() {
    try {
      const a = ensure();
      if (!a || started) { if (a && a.state === 'suspended') a.resume(); return; }
      started = true;
      if (a.state === 'suspended') a.resume();
      // wind
      const bufSize = a.sampleRate * 2;
      const buf = a.createBuffer(1, bufSize, a.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < bufSize; i++) data[i] = Math.random() * 2 - 1;
      const src = a.createBufferSource();
      src.buffer = buf;
      src.loop = true;
      const filter = a.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 600;
      const gain = a.createGain();
      gain.gain.value = 0.05;
      src.connect(filter).connect(gain).connect(a.destination);
      src.start();
      windNode = src;
      // pluck timer
      pluckTimer = setInterval(() => {
        try {
          if (!actx) return;
          const f = PENTA[Math.floor(Math.random() * PENTA.length)];
          pluck(f, actx.currentTime, 1.2);
        } catch (e) {}
      }, 2200);
    } catch (e) {}
  }

  function break_() {
    try { ensure(); if (!actx) return; noiseBurst(0.12, 1200, 0.18); } catch (e) {}
  }
  function place() {
    try { ensure(); if (!actx) return; pluck(180, actx.currentTime, 0.12); } catch (e) {}
  }
  function pickup() {
    try {
      ensure(); if (!actx) return;
      const t = actx.currentTime;
      pluck(523.25, t, 0.18);
      pluck(659.25, t + 0.1, 0.18);
      pluck(783.99, t + 0.2, 0.22);
    } catch (e) {}
  }
  function flip() {
    try {
      ensure(); if (!actx) return;
      const t = actx.currentTime;
      const osc = actx.createOscillator();
      const gain = actx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(200, t);
      osc.frequency.exponentialRampToValueAtTime(900, t + 0.5);
      gain.gain.setValueAtTime(0.12, t);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.55);
      osc.connect(gain).connect(actx.destination);
      osc.start(t);
      osc.stop(t + 0.6);
    } catch (e) {}
  }
  function win() {
    try {
      ensure(); if (!actx) return;
      const t = actx.currentTime;
      const run = [261.63, 329.63, 392.00, 523.25, 659.25, 783.99];
      run.forEach((f, i) => pluck(f, t + i * 0.12, 0.3));
    } catch (e) {}
  }
  function lose() {
    try {
      ensure(); if (!actx) return;
      const t = actx.currentTime;
      const osc = actx.createOscillator();
      const gain = actx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(300, t);
      osc.frequency.exponentialRampToValueAtTime(80, t + 0.9);
      gain.gain.setValueAtTime(0.15, t);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 1.0);
      osc.connect(gain).connect(actx.destination);
      osc.start(t);
      osc.stop(t + 1.05);
    } catch (e) {}
  }

  return { start, break_: break_, place, pickup, flip, win, lose };
}