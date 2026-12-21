let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let sfx: GainNode | null = null;
let muted = false;

function ensure() {
  if (ctx) return ctx;
  const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  ctx = new AC({ latencyHint: "interactive" });
  master = ctx.createGain();
  sfx = ctx.createGain();
  sfx.gain.value = 0.7;
  master.gain.value = muted ? 0 : 0.85;
  sfx.connect(master);
  master.connect(ctx.destination);
  return ctx;
}

let visHooked = false;

export function unlockAudio() {
  const ac = ensure();
  if (ac.state === "suspended") void ac.resume();
  if (visHooked) return;
  visHooked = true;
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible" && ctx?.state === "suspended") {
      void ctx.resume();
    }
  });
}

export function setMuted(next: boolean) {
  muted = next;
  if (master && ctx) {
    master.gain.setTargetAtTime(next ? 0 : 0.85, ctx.currentTime, 0.03);
  }
}

export function isMuted() {
  return muted;
}

function beep(freq: number, dur: number, type: OscillatorType, gain = 0.12, when = 0) {
  const ac = ensure();
  if (!sfx) return;
  const t = ac.currentTime + when;
  const osc = ac.createOscillator();
  const g = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(g);
  g.connect(sfx);
  osc.start(t);
  osc.stop(t + dur + 0.02);
  osc.onended = () => {
    osc.disconnect();
    g.disconnect();
  };
}

export function playCollect() {
  beep(523.25, 0.09, "triangle", 0.1, 0);
  beep(783.99, 0.14, "sine", 0.08, 0.06);
}

export function playWin() {
  beep(392, 0.16, "triangle", 0.1, 0);
  beep(523.25, 0.16, "triangle", 0.1, 0.12);
  beep(659.25, 0.18, "triangle", 0.1, 0.24);
  beep(783.99, 0.32, "sine", 0.09, 0.38);
}

export function playBump(strength = 1) {
  const ac = ensure();
  if (!sfx) return;
  const t = ac.currentTime;
  const osc = ac.createOscillator();
  const g = ac.createGain();
  osc.type = "sine";
  osc.frequency.setValueAtTime(90 + strength * 20, t);
  osc.frequency.exponentialRampToValueAtTime(48, t + 0.09);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(0.16 * Math.min(1, strength), t + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.11);
  osc.connect(g);
  g.connect(sfx);
  osc.start(t);
  osc.stop(t + 0.12);
}

export function playFoot() {
  const ac = ensure();
  if (!sfx) return;
  const t = ac.currentTime;
  const osc = ac.createOscillator();
  const g = ac.createGain();
  const rate = 0.9 + Math.random() * 0.25;
  osc.type = "triangle";
  osc.frequency.setValueAtTime(140 * rate, t);
  osc.frequency.exponentialRampToValueAtTime(70 * rate, t + 0.06);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(0.045, t + 0.006);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.07);
  osc.connect(g);
  g.connect(sfx);
  osc.start(t);
  osc.stop(t + 0.08);
}

export function playClick() {
  beep(660, 0.05, "sine", 0.05);
}

export function playBlast() {
  beep(880, 0.05, "square", 0.045);
  beep(1320, 0.08, "sine", 0.04, 0.04);
}

export function playShield() {
  beep(392, 0.16, "sine", 0.07);
  beep(523.25, 0.2, "triangle", 0.05, 0.06);
}

export function playDash() {
  beep(240, 0.07, "triangle", 0.05);
  beep(480, 0.09, "sine", 0.04, 0.04);
}

export function playCatch() {
  beep(150, 0.22, "sawtooth", 0.06);
  beep(80, 0.32, "sine", 0.08, 0.1);
}

export function playHurt() {
  beep(220, 0.1, "triangle", 0.055);
  beep(164, 0.14, "sine", 0.045, 0.05);
}

export function playStun() {
  beep(320, 0.06, "square", 0.05);
  beep(180, 0.12, "triangle", 0.045, 0.05);
}

