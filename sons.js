// ---------------------------------------------------------------- sons
let ac, bed; export const au = () => { try { ac ??= new AudioContext(); ac.resume() } catch {} };
export function tone(f, d, v, type = 'sine', at = 0, to = f, out) { if (!ac) return; const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + at; o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(to, t + d); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(v, t + .012); g.gain.exponentialRampToValueAtTime(.0001, t + d); o.connect(g).connect(out || ac.destination); o.start(t); o.stop(t + d) }
let nb; function noiseBuf() { if (nb) return nb; nb = ac.createBuffer(1, ac.sampleRate * 7, ac.sampleRate); const c = nb.getChannelData(0); for (let i = 0; i < c.length; i++) c[i] = Math.random() * 2 - 1; return nb }
export function noise(d, v, f, out, type = 'lowpass') { if (!ac) return; const s = ac.createBufferSource(), q = ac.createBiquadFilter(), g = ac.createGain(), t = ac.currentTime; s.buffer = noiseBuf(); q.type = type; q.frequency.value = f; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0001, t + d); s.connect(q).connect(g).connect(out || ac.destination); s.start(t, Math.random() * 5, d) }
export const thud = () => { noise(.09, .35, 700); tone(150, .15, .2, 'sine', 0, 70) };
export const jouer = b => { if (!ac) return; const s = ac.createBufferSource(); s.buffer = b; s.connect(ac.destination); s.start(); return s }; // video
export const AMB = {
  pluie: ['Pluie', '#a9c6ff', o => { layer(o, 'highpass', 900, .05); layer(o, 'lowpass', 420, .12) }, o => Math.random() < .5 && tone(R2(1400, 3200), .05, .012, 'sine', 0, 900, o)],
  feu: ['Feu de bois', '#ffb070', o => { layer(o, 'lowpass', 170, .5); layer(o, 'bandpass', 700, .02) }, o => { if (Math.random() < .55) noise(R2(.01, .05), R2(.08, .4), R2(1200, 4200), o, 'bandpass') }],
  foret: ['Forêt', '#d4f0a0', o => { layer(o, 'bandpass', 520, .1, .13) }, o => { if (Math.random() < .07) { const f = R2(2300, 4200), n = 2 + Math.random() * 4 | 0; for (let i = 0; i < n; i++) tone(f * R2(.92, 1.08), .09, .035, 'sine', i * .13, f * 1.25, o) } }],
  cafe: ['Café', '#ffc98a', o => { layer(o, 'bandpass', 380, .16, .9); layer(o, 'bandpass', 760, .05, 1.7) }, o => { if (Math.random() < .05) tone(R2(2600, 4100), .22, .02, 'triangle', 0, 2500, o) }]
};
const R2 = (a, b) => a + (b - a) * Math.random();
function layer(o, type, f, v, lfo) { const s = ac.createBufferSource(), q = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = noiseBuf(); s.loop = true; q.type = type; q.frequency.value = f; g.gain.value = v; s.connect(q).connect(g).connect(o); s.start(); o.src.push(s); if (lfo) { const l = ac.createOscillator(), a = ac.createGain(); l.frequency.value = lfo; a.gain.value = v * .5; l.connect(a).connect(g.gain); l.start(); o.src.push(l) } }
export function ambience(k) { if (bed) { const b = bed; bed = 0; clearInterval(b.tm); b.gain.setTargetAtTime(0, ac.currentTime, .25); setTimeout(() => b.src.forEach(s => s.stop()), 1500) } if (!k || !ac) return; const g = ac.createGain(); g.src = []; g.gain.value = 0; g.gain.setTargetAtTime(1, ac.currentTime, .6); g.connect(ac.destination); AMB[k][2](g); g.tm = setInterval(() => AMB[k][3](g), 110); bed = g }

