export function createAudio() {
  let ctx = null, started = false, windGain = null;
  function ensure() {
    if (ctx) return;
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    // wind noise
    const bufferSize = 2 * ctx.sampleRate;
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) data[i] = (Math.random() * 2 - 1) * 0.3;
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    noise.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 400;
    windGain = ctx.createGain();
    windGain.gain.value = 0.08;
    noise.connect(filter).connect(windGain).connect(ctx.destination);
    noise.start();
    // chime interval
    setInterval(() => {
      if (!ctx || ctx.state !== 'running') return;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.frequency.value = 523 + Math.random() * 400;
      osc.type = 'sine';
      g.gain.value = 0.02;
      osc.connect(g).connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.6);
      g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.6);
    }, 2500);
  }
  return {
    start() { ensure(); if (ctx && ctx.state === 'suspended') ctx.resume(); started = true; },
    setGravity(sign) { if (windGain) windGain.gain.value = 0.06 + (sign > 0 ? 0.02 : 0.05); },
  };
}