// All sound is synthesised: no files, no fetches. Short noise bursts for stone and ash, low
// triangle drones for the gate and the flip, and a small bell figure when a crystal is taken.

export function createAudio() {
  let context = null;
  let master = null;
  let noiseBuffer = null;
  let silent = false;

  function wake() {
    if (context === null) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return null;
      context = new Ctx();
      master = context.createGain();
      master.gain.value = 0.46;
      master.connect(context.destination);

      const frames = Math.floor(context.sampleRate * 0.6);
      noiseBuffer = context.createBuffer(1, frames, context.sampleRate);
      const channel = noiseBuffer.getChannelData(0);
      for (let i = 0; i < frames; i += 1) channel[i] = Math.random() * 2 - 1;
    }
    if (context.state === 'suspended') context.resume();
    return context;
  }

  function beep({ hz = 440, length = 0.2, wave = 'sine', loud = 0.2, glide = 0, after = 0 }) {
    if (!wake() || silent) return;
    const t0 = context.currentTime + after;
    const osc = context.createOscillator();
    const amp = context.createGain();
    osc.type = wave;
    osc.frequency.setValueAtTime(hz, t0);
    if (glide !== 0) osc.frequency.exponentialRampToValueAtTime(Math.max(28, hz + glide), t0 + length);
    amp.gain.setValueAtTime(0.0001, t0);
    amp.gain.linearRampToValueAtTime(loud, t0 + 0.014);
    amp.gain.exponentialRampToValueAtTime(0.0001, t0 + length);
    osc.connect(amp).connect(master);
    osc.start(t0);
    osc.stop(t0 + length + 0.06);
  }

  function grit({ length = 0.16, loud = 0.22, hz = 900, q = 1.0, band = 'bandpass', drift = 0, after = 0 }) {
    if (!wake() || silent) return;
    const t0 = context.currentTime + after;
    const source = context.createBufferSource();
    source.buffer = noiseBuffer;
    const filter = context.createBiquadFilter();
    filter.type = band;
    filter.frequency.setValueAtTime(hz, t0);
    if (drift !== 0) filter.frequency.exponentialRampToValueAtTime(Math.max(60, hz + drift), t0 + length);
    filter.Q.value = q;
    const amp = context.createGain();
    amp.gain.setValueAtTime(0.0001, t0);
    amp.gain.linearRampToValueAtTime(loud, t0 + 0.007);
    amp.gain.exponentialRampToValueAtTime(0.0001, t0 + length);
    source.connect(filter).connect(amp).connect(master);
    source.start(t0);
    source.stop(t0 + length + 0.2);
  }

  return {
    ensure: wake,
    get muted() {
      return silent;
    },
    toggleMute() {
      silent = !silent;
      return silent;
    },
    breakBlock() {
      grit({ length: 0.18, loud: 0.28, hz: 740, q: 0.8, drift: -380 });
      beep({ hz: 132, length: 0.11, wave: 'triangle', loud: 0.12, glide: -46 });
    },
    placeBlock() {
      grit({ length: 0.08, loud: 0.15, hz: 1350, q: 1.3, drift: -620 });
      beep({ hz: 196, length: 0.1, wave: 'sine', loud: 0.14, glide: 46 });
    },
    jump() {
      beep({ hz: 246, length: 0.14, wave: 'triangle', loud: 0.09, glide: 168 });
    },
    flip() {
      grit({ length: 0.6, loud: 0.2, hz: 200, q: 0.6, band: 'lowpass', drift: 880 });
      beep({ hz: 392, length: 0.55, wave: 'sine', loud: 0.15, glide: -300 });
      beep({ hz: 98, length: 0.7, wave: 'triangle', loud: 0.1, glide: 220, after: 0.05 });
    },
    collect() {
      for (const [i, hz] of [784, 1046, 1396].entries()) {
        beep({ hz, length: 0.26, wave: 'sine', loud: 0.12, after: i * 0.08 });
      }
      grit({ length: 0.4, loud: 0.07, hz: 3000, q: 1.8, after: 0.02 });
    },
    hurt() {
      beep({ hz: 116, length: 0.3, wave: 'sawtooth', loud: 0.14, glide: -52 });
      grit({ length: 0.22, loud: 0.13, hz: 400, q: 0.6 });
    },
    win() {
      for (const [i, hz] of [523, 698, 880, 1046, 1396].entries()) {
        beep({ hz, length: 0.55, wave: 'triangle', loud: 0.12, after: i * 0.13 });
      }
      grit({ length: 1.2, loud: 0.05, hz: 2200, q: 1.2, after: 0.3 });
    },
    lose() {
      for (const [i, hz] of [330, 262, 208, 156].entries()) {
        beep({ hz, length: 0.5, wave: 'sine', loud: 0.12, after: i * 0.16 });
      }
    },
    deny() {
      beep({ hz: 119, length: 0.09, wave: 'square', loud: 0.06 });
    },
  };
}
