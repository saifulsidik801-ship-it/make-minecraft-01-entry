// audio.js — procedural WebAudio sound effects for Sakura Hollow.
// No audio files are shipped: every sound is synthesised from oscillators
// and filtered noise, so the game stays a handful of kilobytes. All methods
// are safe to call before the audio context exists (headless / muted runs
// simply do nothing), and the first user gesture unlocks the context.

export function createAudio() {
  let ctx = null;
  let master = null;
  let muted = false;
  let windNodes = null;

  function ensure() {
    if (ctx) return ctx;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.55;
      master.connect(ctx.destination);
    } catch (e) {
      ctx = null;
    }
    return ctx;
  }

  function resume() {
    const c = ensure();
    if (c && c.state === 'suspended') c.resume().catch(() => {});
    startWind();
    return c;
  }

  function tone(freq, dur, type = 'sine', vol = 0.2, slideTo = null, delay = 0) {
    const c = ensure();
    if (!c || muted) return;
    const t0 = c.currentTime + delay;
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo !== null) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(vol, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g);
    g.connect(master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  function noise(dur, vol = 0.2, filterFreq = 1200, type = 'lowpass', delay = 0) {
    const c = ensure();
    if (!c || muted) return;
    const t0 = c.currentTime + delay;
    const len = Math.max(1, Math.floor(c.sampleRate * dur));
    const buf = c.createBuffer(1, len, c.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const src = c.createBufferSource();
    src.buffer = buf;
    const filt = c.createBiquadFilter();
    filt.type = type;
    filt.frequency.value = filterFreq;
    const g = c.createGain();
    g.gain.setValueAtTime(vol, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filt);
    filt.connect(g);
    g.connect(master);
    src.start(t0);
    src.stop(t0 + dur + 0.02);
  }

  // Soft grass footstep: a short low thump, alternating pitch so steps
  // never sound identical.
  let stepAlt = false;
  function footstep() {
    stepAlt = !stepAlt;
    noise(0.07, 0.10, stepAlt ? 420 : 340, 'lowpass');
    tone(stepAlt ? 95 : 82, 0.06, 'sine', 0.05, 55);
  }

  function breakBlock() {
    noise(0.16, 0.28, 900, 'bandpass');
    noise(0.1, 0.16, 300, 'lowpass', 0.02);
    tone(180, 0.09, 'triangle', 0.08, 70);
  }

  function placeBlock() {
    tone(220, 0.07, 'triangle', 0.16, 170);
    noise(0.05, 0.1, 1400, 'highpass');
    tone(330, 0.06, 'sine', 0.07, 260, 0.03);
  }

  // Crystal pickup: a bright rising arpeggio, the game's happiest sound.
  function pickup() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((f, i) => tone(f, 0.34, 'sine', 0.16, null, i * 0.055));
    tone(2093, 0.4, 'sine', 0.05, null, 0.22);
    noise(0.25, 0.05, 6000, 'highpass', 0.05);
  }

  // Gravity flip: a rising whoosh that sweeps up, then a soft landing chime.
  function flip() {
    noise(0.5, 0.22, 2400, 'bandpass');
    tone(160, 0.5, 'sine', 0.16, 720);
    tone(880, 0.35, 'sine', 0.08, 1320, 0.42);
  }

  // Distant wind chime, used when a crystal is near or a flip completes.
  function chime() {
    tone(1567.98, 0.9, 'sine', 0.07);
    tone(2093, 0.8, 'sine', 0.05, null, 0.08);
    tone(2637, 0.7, 'sine', 0.04, null, 0.16);
  }

  function denied() {
    tone(140, 0.12, 'square', 0.07, 110);
  }

  function win() {
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98];
    notes.forEach((f, i) => tone(f, 0.5, 'sine', 0.14, null, i * 0.09));
  }

  // A very quiet looping wind bed: filtered noise that breathes slowly.
  function startWind() {
    const c = ensure();
    if (!c || muted || windNodes) return;
    try {
      const len = c.sampleRate * 2;
      const buf = c.createBuffer(1, len, c.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      const src = c.createBufferSource();
      src.buffer = buf;
      src.loop = true;
      const filt = c.createBiquadFilter();
      filt.type = 'lowpass';
      filt.frequency.value = 320;
      const g = c.createGain();
      g.gain.value = 0.035;
      const lfo = c.createOscillator();
      lfo.frequency.value = 0.09;
      const lfoGain = c.createGain();
      lfoGain.gain.value = 0.02;
      lfo.connect(lfoGain);
      lfoGain.connect(g.gain);
      src.connect(filt);
      filt.connect(g);
      g.connect(master);
      src.start();
      lfo.start();
      windNodes = { src, lfo };
    } catch (e) {
      windNodes = null;
    }
  }

  function setMuted(m) {
    muted = !!m;
    if (master) master.gain.value = muted ? 0 : 0.55;
  }

  function setVolume(v) {
    if (master) master.gain.value = muted ? 0 : Math.max(0, Math.min(1, v));
  }

  function isMuted() {
    return muted;
  }

  return {
    resume, footstep, breakBlock, placeBlock, pickup, flip, chime,
    denied, win, setMuted, setVolume, isMuted,
  };
}
