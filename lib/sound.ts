// Premium rich click sound, synthesized with the Web Audio API.
// No audio file needed. Safe to call from any click handler; it no-ops
// when audio is unavailable. Must be called from a user gesture (a click)
// so the AudioContext is allowed to start.

let ctx: AudioContext | null = null;

function getCtx(): AudioContext | null {
  try {
    if (!ctx) {
      const AC =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    }
    if (ctx.state === "suspended") void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}

export function playClick() {
  const audio = getCtx();
  if (!audio) return;
  try {
    const t = audio.currentTime;

    // Warm body: a triangle tone that rises a little, like a soft marimba tap.
    const body = audio.createOscillator();
    const bodyGain = audio.createGain();
    body.type = "triangle";
    body.frequency.setValueAtTime(620, t);
    body.frequency.exponentialRampToValueAtTime(880, t + 0.06);
    bodyGain.gain.setValueAtTime(0.0001, t);
    bodyGain.gain.exponentialRampToValueAtTime(0.22, t + 0.008);
    bodyGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
    body.connect(bodyGain);
    bodyGain.connect(audio.destination);
    body.start(t);
    body.stop(t + 0.25);

    // Sparkle: a quiet high sine that gives it a premium shimmer.
    const shine = audio.createOscillator();
    const shineGain = audio.createGain();
    shine.type = "sine";
    shine.frequency.setValueAtTime(1760, t);
    shineGain.gain.setValueAtTime(0.0001, t);
    shineGain.gain.exponentialRampToValueAtTime(0.07, t + 0.01);
    shineGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.3);
    shine.connect(shineGain);
    shineGain.connect(audio.destination);
    shine.start(t);
    shine.stop(t + 0.32);
  } catch {
    // Audio failed; the tap still works, just silently.
  }
}
