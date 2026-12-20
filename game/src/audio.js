// Procedural WebAudio: engine hum tied to throttle, wind, scoop spray,
// water-drop rush, fire crackle near fronts, success chime, warning beep.
// No audio files. Starts on first user gesture; M toggles mute.
export class AudioEngine {
  constructor() { this.ctx = null; this.muted = false; }
  ensure() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const ctx = this.ctx = new AC();
    this.master = ctx.createGain(); this.master.gain.value = 0.5;
    this.master.connect(ctx.destination);
    // Engine: two detuned saws through a lowpass.
    this.engineGain = ctx.createGain(); this.engineGain.gain.value = 0.0;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 620;
    this.osc1 = ctx.createOscillator(); this.osc1.type = 'sawtooth';
    this.osc2 = ctx.createOscillator(); this.osc2.type = 'square';
    this.osc1.connect(lp); this.osc2.connect(lp); lp.connect(this.engineGain);
    this.engineGain.connect(this.master);
    this.osc1.start(); this.osc2.start();
    // Wind / spray / crackle share one looping noise buffer, three gains.
    const len = ctx.sampleRate * 2;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    const mk = (type, freq) => {
      const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true;
      const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq;
      const g = ctx.createGain(); g.gain.value = 0;
      src.connect(f); f.connect(g); g.connect(this.master); src.start();
      return g;
    };
    this.windGain = mk('bandpass', 900);
    this.sprayGain = mk('highpass', 2400);
    this.fireGain = mk('lowpass', 480);
  }
  update({ throttle, speed, scooping, dropping, fireNear, running }) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const on = running && !this.muted;
    const base = 52 + throttle * 74;
    this.osc1.frequency.setTargetAtTime(base, t, 0.08);
    this.osc2.frequency.setTargetAtTime(base * 1.5 + 3, t, 0.08);
    this.engineGain.gain.setTargetAtTime(on ? 0.05 + throttle * 0.075 : 0, t, 0.1);
    this.windGain.gain.setTargetAtTime(on ? Math.min(0.14, speed / 700) : 0, t, 0.15);
    this.sprayGain.gain.setTargetAtTime(on && (scooping || dropping) ? 0.16 : 0, t, 0.06);
    this.fireGain.gain.setTargetAtTime(on ? fireNear * 0.2 : 0, t, 0.2);
  }
  blip(freq = 880, dur = 0.14, type = 'sine', gain = 0.16) {
    if (!this.ctx || this.muted) return;
    const ctx = this.ctx, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.value = freq;
    g.gain.setValueAtTime(gain, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
    o.connect(g); g.connect(this.master); o.start(); o.stop(ctx.currentTime + dur);
  }
  chime() { this.blip(784, 0.18); setTimeout(() => this.blip(1175, 0.26), 130); }
  warn() { this.blip(220, 0.16, 'square', 0.07); }
  thud() { this.blip(70, 0.3, 'sine', 0.3); }
  toggleMute() { this.muted = !this.muted; return this.muted; }
}
