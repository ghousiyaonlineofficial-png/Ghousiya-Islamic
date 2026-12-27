export type WebAlertToneKind = "announcement" | "message";

let sharedCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!sharedCtx) {
    sharedCtx = new Ctx();
  }
  return sharedCtx;
}

/**
 * Plays a short melodic chime via the Web Audio API (no external audio files needed).
 * Fails silently if browser autoplay blocks audio prior to user gesture.
 */
export function playAlertTone(kind: WebAlertToneKind): void {
  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    if (ctx.state === "suspended") {
      void ctx.resume().catch(() => {});
    }

    const now = ctx.currentTime;
    const notes = kind === "announcement" ? [523.25, 659.25, 783.99] : [587.33, 880.0];
    const spacing = kind === "announcement" ? 0.14 : 0.12;
    const duration = kind === "announcement" ? 0.45 : 0.28;

    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, now + idx * spacing);

      gain.gain.setValueAtTime(0.0001, now + idx * spacing);
      gain.gain.exponentialRampToValueAtTime(0.16, now + idx * spacing + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * spacing + duration);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * spacing);
      osc.stop(now + idx * spacing + duration + 0.02);
    });
  } catch {
    // Ignore audio errors on restricted devices/browsers
  }
}
