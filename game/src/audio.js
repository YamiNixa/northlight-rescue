// Northlight Rescue — tiny synthesised sound. No samples, no network.
// The engine is two detuned saws through a low-pass; events are short
// sine blips. Everything stays silent until the player first interacts.

export function createAudio() {
  let ctx = null, engineOsc = null, engineOsc2 = null, engineGain = null, filter = null;

  function ensure() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return true; }
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      filter = ctx.createBiquadFilter();
      filter.type = 'lowpass'; filter.frequency.value = 420;
      engineGain = ctx.createGain(); engineGain.gain.value = 0;
      engineOsc = ctx.createOscillator(); engineOsc.type = 'sawtooth'; engineOsc.frequency.value = 55;
      engineOsc2 = ctx.createOscillator(); engineOsc2.type = 'square'; engineOsc2.frequency.value = 28;
      engineOsc.connect(filter); engineOsc2.connect(filter);
      filter.connect(engineGain); engineGain.connect(ctx.destination);
      engineOsc.start(); engineOsc2.start();
      return true;
    } catch { return false; }
  }

  function blip(freq, dur, type = 'sine', vol = 0.12, slideTo = null) {
    if (!ensure()) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator(), g = ctx.createGain();
    osc.type = type; osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(g); g.connect(ctx.destination);
    osc.start(t); osc.stop(t + dur + 0.02);
  }

  return {
    unlock() { ensure(); },
    engine(throttle, speed, running) {
      if (!ctx || !engineOsc) return;
      const t = ctx.currentTime;
      const rpm = running ? 42 + throttle * 88 + speed * 0.25 : 0;
      engineOsc.frequency.setTargetAtTime(Math.max(30, rpm), t, 0.08);
      engineOsc2.frequency.setTargetAtTime(Math.max(16, rpm / 2), t, 0.08);
      filter.frequency.setTargetAtTime(300 + throttle * 900, t, 0.1);
      engineGain.gain.setTargetAtTime(running ? 0.028 + throttle * 0.05 : 0, t, 0.12);
    },
    ring() { blip(880, 0.22, 'sine', 0.14); setTimeout(() => blip(1318, 0.3, 'sine', 0.12), 90); },
    drop() { blip(620, 0.35, 'sine', 0.1, 240); },
    good() { blip(660, 0.18, 'triangle', 0.14); setTimeout(() => blip(990, 0.28, 'triangle', 0.14), 110); },
    thud() { blip(90, 0.3, 'sine', 0.22, 45); },
    alarm() { blip(1180, 0.14, 'square', 0.05); },
  };
}
