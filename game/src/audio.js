// All of the game's sound is synthesised here with WebAudio: no audio files, no network.

export function createAudio() {
  let ctx = null;
  let master = null;
  let noiseBuffer = null;
  let muted = false;

  function ensure() {
    if (!ctx) {
      const Ctor = window.AudioContext || window.webkitAudioContext;
      if (!Ctor) return null;
      ctx = new Ctor();
      master = ctx.createGain();
      master.gain.value = 0.5;
      master.connect(ctx.destination);
      const length = Math.floor(ctx.sampleRate * 0.7);
      noiseBuffer = ctx.createBuffer(1, length, ctx.sampleRate);
      const data = noiseBuffer.getChannelData(0);
      for (let i = 0; i < length; i += 1) data[i] = Math.random() * 2 - 1;
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  function envelope(node, peak, attack, decay) {
    const now = ctx.currentTime;
    node.gain.cancelScheduledValues(now);
    node.gain.setValueAtTime(0.0001, now);
    node.gain.linearRampToValueAtTime(peak, now + attack);
    node.gain.exponentialRampToValueAtTime(0.0001, now + attack + decay);
  }

  function tone({ freq = 440, dur = 0.2, type = 'sine', gain = 0.2, slide = 0, delay = 0 }) {
    if (!ensure() || muted) return;
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = type;
    const now = ctx.currentTime + delay;
    osc.frequency.setValueAtTime(freq, now);
    if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), now + dur);
    amp.gain.setValueAtTime(0.0001, now);
    amp.gain.linearRampToValueAtTime(gain, now + 0.012);
    amp.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(amp).connect(master);
    osc.start(now);
    osc.stop(now + dur + 0.05);
  }

  function noise({ dur = 0.16, gain = 0.22, freq = 900, q = 1.1, type = 'bandpass', sweep = 0, delay = 0 }) {
    if (!ensure() || muted) return;
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.setValueAtTime(freq, ctx.currentTime + delay);
    if (sweep) filter.frequency.exponentialRampToValueAtTime(Math.max(60, freq + sweep), ctx.currentTime + delay + dur);
    filter.Q.value = q;
    const amp = ctx.createGain();
    envelope(amp, gain, 0.006, dur);
    src.connect(filter).connect(amp).connect(master);
    src.start(ctx.currentTime + delay);
    src.stop(ctx.currentTime + delay + dur + 0.2);
  }

  return {
    ensure,
    toggleMute() {
      muted = !muted;
      return muted;
    },
    get muted() {
      return muted;
    },
    breakBlock() {
      noise({ dur: 0.2, gain: 0.3, freq: 780, q: 0.8, sweep: -420 });
      tone({ freq: 168, dur: 0.13, type: 'triangle', gain: 0.14, slide: -70 });
    },
    placeBlock() {
      noise({ dur: 0.09, gain: 0.16, freq: 1500, q: 1.4, sweep: -700 });
      tone({ freq: 232, dur: 0.11, type: 'sine', gain: 0.16, slide: 60 });
    },
    jump() {
      tone({ freq: 330, dur: 0.14, type: 'triangle', gain: 0.1, slide: 190 });
    },
    flip() {
      noise({ dur: 0.55, gain: 0.2, freq: 240, q: 0.7, type: 'lowpass', sweep: 900 });
      tone({ freq: 520, dur: 0.5, type: 'sine', gain: 0.16, slide: -400 });
      tone({ freq: 260, dur: 0.6, type: 'triangle', gain: 0.09, slide: 300, delay: 0.06 });
    },
    collect() {
      [880, 1174, 1568].forEach((freq, i) => tone({
        freq, dur: 0.24, type: 'sine', gain: 0.13, delay: i * 0.075,
      }));
      noise({ dur: 0.35, gain: 0.08, freq: 3200, q: 2, delay: 0.02 });
    },
    hurt() {
      tone({ freq: 132, dur: 0.3, type: 'sawtooth', gain: 0.16, slide: -60 });
      noise({ dur: 0.2, gain: 0.14, freq: 420, q: 0.6 });
    },
    win() {
      [523, 659, 784, 1046].forEach((freq, i) => tone({
        freq, dur: 0.5, type: 'triangle', gain: 0.14, delay: i * 0.14,
      }));
    },
    lose() {
      [392, 330, 262, 196].forEach((freq, i) => tone({
        freq, dur: 0.45, type: 'sine', gain: 0.13, delay: i * 0.15,
      }));
    },
    deny() {
      tone({ freq: 148, dur: 0.09, type: 'square', gain: 0.07 });
    },
  };
}
