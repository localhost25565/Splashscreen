// Sound: tiny synthesized effects + a calm generative "aquarium" music loop (Web Audio, no asset files).
// Browsers only allow audio after a tap, so everything wakes up on the first user gesture.
const KEY = "splashscreen.sound";

type Pref = { music: boolean; sfx: boolean; musicVol: number; sfxVol: number };
const DEFAULTS: Pref = { music: true, sfx: true, musicVol: 1, sfxVol: 1 };
function loadPref(): Pref {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? "{}") ?? {};
    // saved values can be anything (an old or edited save): keep only the right types, volumes within 0..1
    const vol = (x: unknown, d: number) => (typeof x === "number" && Number.isFinite(x) ? Math.min(1, Math.max(0, x)) : d);
    return {
      music: typeof v.music === "boolean" ? v.music : DEFAULTS.music,
      sfx: typeof v.sfx === "boolean" ? v.sfx : DEFAULTS.sfx,
      musicVol: vol(v.musicVol, DEFAULTS.musicVol),
      sfxVol: vol(v.sfxVol, DEFAULTS.sfxVol),
    };
  } catch {
    return { ...DEFAULTS };
  }
}

class AudioEngine {
  private ctx: AudioContext | null = null;
  private master!: GainNode;
  private musicBus!: GainNode;
  private sfxBus!: GainNode;
  private noise!: AudioBuffer;
  private pref = loadPref();
  private timer = 0;
  private nextBar = 0;
  private bar = 0;
  private last = new Map<string, number>();
  /** last time the "is it really playing?" check ran (performance.now ms) */
  private checkedAt = 0;

  get muted() {
    return !this.pref.music && !this.pref.sfx;
  }

  /** Create / resume the audio context (call from a user gesture). */
  unlock() {
    if (this.ctx?.state === "closed") this.rebuild();
    if (!this.ctx) {
      const AC = window.AudioContext ?? (window as any).webkitAudioContext;
      if (!AC) return;
      const ctx = (this.ctx = new AC());
      this.master = ctx.createGain();
      this.master.gain.value = 0.9;
      const comp = ctx.createDynamicsCompressor();
      this.master.connect(comp).connect(ctx.destination);
      this.musicBus = ctx.createGain();
      this.sfxBus = ctx.createGain();
      this.musicBus.connect(this.master);
      this.sfxBus.connect(this.master);
      this.applyPref();
      const n = (this.noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate));
      const d = n.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      this.nextBar = ctx.currentTime + 0.2;
      this.timer = window.setInterval(() => this.schedule(), 400);
      // the browser or OS can pause the audio (phone call, lock screen, another app's sound, a backgrounded tab).
      // Try to get it back straight away; on phones that may need the next tap, which calls unlock() again.
      ctx.onstatechange = () => {
        if (this.ctx === ctx && ctx.state !== "running" && ctx.state !== "closed" && !document.hidden) void ctx.resume().catch(() => {});
      };
    }
    // "suspended", or iOS's "interrupted": both need resuming (only "suspended" used to be handled, so sound could stay gone)
    if (this.ctx.state !== "running") void this.ctx.resume().catch(() => {});
    this.checkStuck();
  }

  /**
   * iOS sometimes reports a resumed context as "running" while its clock stands still and nothing plays.
   * After a tap, check the clock moved; if not, throw the context away and build a fresh one.
   */
  private checkStuck() {
    const now = performance.now();
    if (!this.ctx || now - this.checkedAt < 3000) return;
    this.checkedAt = now;
    const ctx = this.ctx, t = ctx.currentTime;
    setTimeout(() => {
      if (this.ctx !== ctx || document.hidden) return;
      if (ctx.state === "running" && ctx.currentTime === t) {
        this.rebuild();
        this.unlock();
      }
    }, 500);
  }

  /** drop the audio context (a new one is made on the next unlock) */
  private rebuild() {
    clearInterval(this.timer);
    this.amb = null;
    this.ambOn = { filter: false, bubbler: false };
    const old = this.ctx;
    this.ctx = null;
    if (old) {
      old.onstatechange = null;
      if (old.state !== "closed") void old.close().catch(() => {});
    }
  }

  /** Pause everything while the tab is hidden. */
  setActive(on: boolean) {
    if (!this.ctx) return;
    if (on) void this.ctx.resume().catch(() => {});
    else void this.ctx.suspend().catch(() => {});
  }

  /** Toggle all sound; returns true when sound is now ON. */
  toggle(): boolean {
    const on = this.muted;
    this.pref.music = on;
    this.pref.sfx = on;
    this.setPref({});
    return on;
  }

  /** current settings (copy) */
  get settings(): Readonly<Pref> {
    return { ...this.pref };
  }

  /** change music / sound-effect settings (on/off and 0..1 volume), save and apply them */
  setPref(p: Partial<Pref>) {
    Object.assign(this.pref, p);
    try {
      localStorage.setItem(KEY, JSON.stringify(this.pref));
    } catch {
      /* storage full / blocked: the setting still applies for this visit */
    }
    this.applyPref();
  }

  private applyPref() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.musicBus.gain.setTargetAtTime(this.pref.music ? 0.16 * this.pref.musicVol : 0, t, 0.3);
    this.sfxBus.gain.setTargetAtTime(this.pref.sfx ? 0.5 * this.pref.sfxVol : 0, t, 0.05);
  }

  // ------------------------------------------------------------ music
  // A slow, soft chord pad (Cmaj7 → Am7 → Fmaj7 → G6) with sparse pentatonic plinks on top.
  private static CHORDS = [
    [48, 55, 59, 64],
    [45, 52, 60, 64],
    [41, 48, 57, 64],
    [43, 50, 59, 64],
  ];
  private static SCALE = [72, 74, 76, 79, 81, 84];
  private static BAR = 8; // seconds per chord

  private schedule() {
    const ctx = this.ctx!;
    if (ctx.state !== "running") return;
    // after a pause the clock may have moved on: start from now instead of cramming in every missed bar at once
    if (this.nextBar < ctx.currentTime) this.nextBar = ctx.currentTime + 0.1;
    if (!this.pref.music) {
      this.nextBar = Math.max(this.nextBar, ctx.currentTime + 0.2);
      return;
    }
    while (this.nextBar < ctx.currentTime + 1.2) {
      const chord = AudioEngine.CHORDS[this.bar % AudioEngine.CHORDS.length];
      for (const n of chord) this.pad(n, this.nextBar, AudioEngine.BAR + 1.5);
      const plinks = 2 + Math.floor(Math.random() * 3);
      for (let i = 0; i < plinks; i++) {
        const when = this.nextBar + 0.5 + Math.random() * (AudioEngine.BAR - 1.5);
        const note = AudioEngine.SCALE[Math.floor(Math.random() * AudioEngine.SCALE.length)];
        this.plink(note, when);
      }
      this.nextBar += AudioEngine.BAR;
      this.bar++;
    }
  }

  private static hz = (m: number) => 440 * Math.pow(2, (m - 69) / 12);

  private pad(note: number, t: number, dur: number) {
    const ctx = this.ctx!;
    const g = ctx.createGain();
    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.value = 900;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.16, t + 2.5);
    g.gain.linearRampToValueAtTime(0.0001, t + dur);
    g.connect(lp).connect(this.musicBus);
    for (const det of [-5, 5]) {
      const o = ctx.createOscillator();
      o.type = "triangle";
      o.frequency.value = AudioEngine.hz(note);
      o.detune.value = det;
      o.connect(g);
      o.start(t);
      o.stop(t + dur + 0.1);
    }
  }

  private plink(note: number, t: number) {
    const ctx = this.ctx!;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = "sine";
    o.frequency.value = AudioEngine.hz(note);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.22, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 2.2);
    o.connect(g).connect(this.musicBus);
    o.start(t);
    o.stop(t + 2.3);
  }

  // ------------------------------------------------------------ effects
  /** set while the home tank is simulated off screen (Pet Store open): its sound effects stay silent */
  hushed = false;

  private ok(name: string, gap: number) {
    if (this.hushed || !this.ctx || !this.pref.sfx || this.ctx.state !== "running") return false;
    const now = performance.now();
    if (now - (this.last.get(name) ?? 0) < gap) return false;
    this.last.set(name, now);
    return true;
  }

  private tone(freq: number, dur: number, opts: { type?: OscillatorType; vol?: number; slideTo?: number; delay?: number } = {}) {
    const ctx = this.ctx!;
    const t = ctx.currentTime + (opts.delay ?? 0);
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = opts.type ?? "sine";
    o.frequency.setValueAtTime(freq, t);
    if (opts.slideTo) o.frequency.exponentialRampToValueAtTime(opts.slideTo, t + dur);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(opts.vol ?? 0.4, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(this.sfxBus);
    o.start(t);
    o.stop(t + dur + 0.05);
  }

  private hiss(dur: number, freq: number, vol: number, delay = 0, sweepTo?: number) {
    const ctx = this.ctx!;
    const t = ctx.currentTime + delay;
    const s = ctx.createBufferSource();
    s.buffer = this.noise;
    const f = ctx.createBiquadFilter();
    f.type = "bandpass";
    f.frequency.setValueAtTime(freq, t);
    if (sweepTo) f.frequency.exponentialRampToValueAtTime(sweepTo, t + dur);
    f.Q.value = 1.2;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f).connect(g).connect(this.sfxBus);
    s.start(t);
    s.stop(t + dur + 0.05);
  }

  /**
   * A bubble: a sine that chirps upward the way a rising bubble rings (the bigger, the lower), with a faint octave above it
   * for the glassy part and a quick soft attack so it never clicks.
   */
  private bloop(freq: number, delay: number, vol: number, dur = 0.09) {
    const ctx = this.ctx!;
    const t = ctx.currentTime + delay;
    for (const [mul, v] of [[1, 1], [2, 0.22]] as const) {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = "sine";
      o.frequency.setValueAtTime(freq * mul, t);
      o.frequency.exponentialRampToValueAtTime(freq * mul * 2.3, t + dur);
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(vol * v, t + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur * 1.6);
      o.connect(g).connect(this.sfxBus);
      o.start(t);
      o.stop(t + dur * 1.6 + 0.05);
    }
  }

  /** a ring spreading over water: a soft tone that wobbles in pitch and loudness as it fades, like a ripple's slow beat */
  private ring(freq: number, delay: number, vol: number, dur = 1.1) {
    const ctx = this.ctx!;
    const t = ctx.currentTime + delay;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = "sine";
    o.frequency.setValueAtTime(freq * 1.06, t);
    o.frequency.exponentialRampToValueAtTime(freq, t + dur * 0.5);
    const lfo = ctx.createOscillator(), lfoG = ctx.createGain(), wob = ctx.createGain();
    lfo.frequency.value = 6.5;
    lfoG.gain.value = 0.45; // the loudness wobbles by this much around its middle
    wob.gain.value = 0.55;
    lfo.connect(lfoG).connect(wob.gain);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.03);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(wob).connect(g).connect(this.sfxBus);
    o.start(t);
    lfo.start(t);
    o.stop(t + dur + 0.05);
    lfo.stop(t + dur + 0.05);
  }

  /** water moving: noise through a low-pass whose cutoff sweeps (up = filling and splashing, down = draining), fading out */
  private wash(dur: number, from: number, to: number, vol: number, delay = 0) {
    const ctx = this.ctx!;
    const t = ctx.currentTime + delay;
    const s = ctx.createBufferSource();
    s.buffer = this.noise;
    const f = ctx.createBiquadFilter();
    f.type = "lowpass";
    f.Q.value = 2.5;
    f.frequency.setValueAtTime(from, t);
    f.frequency.exponentialRampToValueAtTime(to, t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + dur * 0.3);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f).connect(g).connect(this.sfxBus);
    s.start(t);
    s.stop(t + dur + 0.05);
  }

  // ------------------------------------------------------------ ambience (a low hum from the filter, a soft burble from the bubbler)
  private amb: { filter: GainNode; bubbler: GainNode; lfo: GainNode } | null = null;
  private ambOn = { filter: false, bubbler: false };

  private buildAmbience() {
    const ctx = this.ctx!;
    const loop = (freq: number, type: BiquadFilterType, q: number) => {
      const s = ctx.createBufferSource();
      s.buffer = this.noise;
      s.loop = true;
      const f = ctx.createBiquadFilter();
      f.type = type;
      f.frequency.value = freq;
      f.Q.value = q;
      s.connect(f);
      s.start();
      return f;
    };
    // filter: a steady low motor hum plus a whisper of water movement
    const filter = ctx.createGain();
    filter.gain.value = 0;
    filter.connect(this.sfxBus);
    const hum = ctx.createOscillator();
    hum.type = "sine";
    hum.frequency.value = 62;
    const humG = ctx.createGain();
    humG.gain.value = 0.05;
    hum.connect(humG).connect(filter);
    hum.start();
    loop(380, "lowpass", 0.7).connect(filter);
    // bubbler: a bubbly band of noise whose loudness wobbles, so it burbles
    const bubbler = ctx.createGain();
    bubbler.gain.value = 0;
    bubbler.connect(this.sfxBus);
    const wob = ctx.createGain();
    wob.gain.value = 0.6;
    loop(1400, "bandpass", 0.9).connect(wob).connect(bubbler);
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 5.5;
    const lfoG = ctx.createGain();
    lfoG.gain.value = 0.35;
    lfo.connect(lfoG).connect(wob.gain);
    lfo.start();
    this.amb = { filter, bubbler, lfo: lfoG };
  }

  /** switch the equipment sounds on or off (call every frame; it only acts on a change) */
  setAmbience(filter: boolean, bubbler: boolean) {
    if (!this.ctx || this.ctx.state === "closed") return;
    if (filter === this.ambOn.filter && bubbler === this.ambOn.bubbler && (this.amb || (!filter && !bubbler))) return;
    if (!this.amb) this.buildAmbience();
    const t = this.ctx.currentTime;
    this.amb!.filter.gain.setTargetAtTime(filter ? 0.06 : 0, t, 0.6);
    this.amb!.bubbler.gain.setTargetAtTime(bubbler ? 0.035 : 0, t, 0.6);
    this.ambOn = { filter, bubbler };
  }

  /** UI tap */
  click() {
    if (!this.ok("click", 40)) return;
    const k = 0.94 + Math.random() * 0.12; // never exactly the same twice
    this.tone(660 * k, 0.07, { type: "triangle", vol: 0.25, slideTo: 880 * k });
  }
  /** soft bubble pop */
  bubble() {
    if (!this.ok("bubble", 70)) return;
    const f = 500 + Math.random() * 500;
    this.tone(f, 0.12, { vol: 0.28, slideTo: f * 1.8 });
  }
  /** food hitting the water */
  plop() {
    if (!this.ok("plop", 60)) return;
    this.tone(320, 0.14, { vol: 0.4, slideTo: 120 });
    this.hiss(0.1, 2500, 0.15);
  }
  /** a bubble pops at the surface: very quiet, bigger bubbles sound lower */
  pop(r = 0.05) {
    if (!this.ok("pop", 120)) return;
    const f = 900 + Math.random() * 500 - r * 3000;
    this.tone(Math.max(380, f), 0.05, { vol: 0.07, slideTo: Math.max(380, f) * 1.5 });
  }
  /** sponge scrub (rate limited) */
  scrub() {
    if (this.ok("scrub", 140)) this.hiss(0.14, 1800 + Math.random() * 800, 0.22);
  }
  /** earning money */
  coin() {
    if (!this.ok("coin", 80)) return;
    const k = 0.97 + Math.random() * 0.08;
    this.tone(1319 * k, 0.09, { type: "triangle", vol: 0.16 });
    this.tone(1976 * k, 0.32, { type: "sine", vol: 0.12, delay: 0.05 });
  }
  /** a purchase went through */
  buy() {
    if (!this.ok("buy", 100)) return;
    [523, 659, 784, 1047].forEach((f, i) => this.tone(f, 0.22, { type: "triangle", vol: 0.28, delay: i * 0.07 }));
  }
  /** something went wrong / not allowed */
  nope() {
    if (!this.ok("nope", 200)) return;
    this.tone(220, 0.16, { type: "sawtooth", vol: 0.16, slideTo: 150 });
  }
  /** fish boost whoosh */
  whoosh() {
    if (!this.ok("whoosh", 300)) return;
    this.hiss(0.5, 700, 0.3);
    this.tone(200, 0.4, { vol: 0.12, slideTo: 500 });
  }
  /**
   * wallpaper mode begins: a soft plunge and a swell of water, ripple rings spreading out, then a run of bubbles rising in
   * pitch (a pentatonic climb, so the burble is musical) and two bright bubbles at the top
   */
  wallEnter() {
    if (!this.ok("wall", 600)) return;
    this.wash(0.85, 400, 3800, 0.3); // the water swelling and splashing
    this.tone(120, 0.5, { vol: 0.24, slideTo: 62 }); // the soft thump of it
    [330, 440, 587].forEach((f, i) => this.ring(f, 0.1 + i * 0.16, 0.12, 1.2)); // rings spreading
    const climb = [523, 587, 659, 784, 880, 1047, 1175, 1319]; // C major pentatonic, going up
    climb.forEach((f, i) => this.bloop(f * (0.97 + Math.random() * 0.06), 0.28 + i * 0.075 + Math.random() * 0.025, 0.1 + i * 0.008, 0.07 + Math.random() * 0.03));
    this.bloop(1568, 0.95, 0.12, 0.1);
    this.bloop(2093, 1.05, 0.09, 0.08);
  }
  /** wallpaper mode ends: bubbles step back down, the water drains with a glug and rings settle with one last big bubble */
  wallExit() {
    if (!this.ok("wall", 600)) return;
    const down = [1319, 1047, 880, 784, 659, 523];
    down.forEach((f, i) => this.bloop(f * (0.97 + Math.random() * 0.06), i * 0.07 + Math.random() * 0.02, 0.1, 0.07 + Math.random() * 0.03));
    this.wash(0.7, 3200, 280, 0.26, 0.2); // draining away
    this.tone(260, 0.35, { vol: 0.14, slideTo: 110, delay: 0.25 }); // the glug
    this.ring(392, 0.35, 0.1, 1.1);
    this.ring(262, 0.5, 0.1, 1.2);
    this.bloop(330, 0.62, 0.17, 0.13); // one last big, low bubble
  }
  /** a new fish comes home */
  welcome() {
    if (!this.ok("welcome", 500)) return;
    [392, 494, 587, 784].forEach((f, i) => this.tone(f, 0.4, { vol: 0.3, delay: i * 0.11 }));
  }
  /** a notification toast */
  notify() {
    if (this.ok("notify", 300)) this.tone(740, 0.18, { vol: 0.2, slideTo: 620 });
  }
  /** a store delivery arrived */
  delivery() {
    if (!this.ok("delivery", 1000)) return;
    this.tone(330, 0.12, { type: "triangle", vol: 0.25 });
    this.tone(440, 0.2, { type: "triangle", vol: 0.25, delay: 0.12 });
  }
}

export const sound = new AudioEngine();

/** Wire up first-tap unlock, tab visibility, and a tap sound on every button. */
export function initSound() {
  const wake = () => sound.unlock();
  window.addEventListener("pointerdown", wake, { capture: true });
  window.addEventListener("keydown", wake, { capture: true });
  document.addEventListener("visibilitychange", () => sound.setActive(!document.hidden));
  document.addEventListener("click", (e) => {
    const b = (e.target as HTMLElement | null)?.closest?.("button");
    if (b) sound.click();
  });
}
