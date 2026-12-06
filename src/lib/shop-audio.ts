let audioContext: AudioContext | null = null;
function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const Ctor = window.AudioContext || (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  audioContext ??= new Ctor();
  return audioContext;
}
export function unlockShopSound() {
  try { const ctx=getAudioContext(); if(ctx?.state==="suspended") void ctx.resume().catch(()=>{}); } catch {}
}
export async function playShopSound() {
  try {
    const ctx=getAudioContext(); if(!ctx)return;
    if(ctx.state==="suspended") await ctx.resume();
    const now=ctx.currentTime,osc=ctx.createOscillator(),gain=ctx.createGain();
    osc.type="sine"; osc.frequency.setValueAtTime(740,now); osc.frequency.setValueAtTime(988,now+.11);
    gain.gain.setValueAtTime(.0001,now); gain.gain.exponentialRampToValueAtTime(.19,now+.025);
    gain.gain.setValueAtTime(.14,now+.12); gain.gain.exponentialRampToValueAtTime(.0001,now+.32);
    osc.connect(gain); gain.connect(ctx.destination); osc.start(now); osc.stop(now+.34);
  } catch {}
}
