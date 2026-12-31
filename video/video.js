// ---------------------------------------------------------------- video de l'etagere qui se remplit
// Tout est ici et entre les reperes « video » de app.js, index.html et sw.js : facile a retirer.
export const L = 1080, HT = 1920, IPS = 30;

// bruits de livres poses, fabriques sur place (aucune musique, donc aucun droit)
export function bande(poses, duree, sr = 48000) {
  const b = new AudioBuffer({length: Math.ceil(duree * sr), sampleRate: sr, numberOfChannels: 1}), d = b.getChannelData(0); let f = 0;
  for (let i = 0; i < d.length; i++) { f += .02 * ((Math.random() * 2 - 1) - f); d[i] = f * .035 }
  poses.forEach((t, j) => { const i0 = Math.round(t * sr), q = .9 + ((j * 37) % 11) / 45; let v = 0; for (let i = 0; i < sr * .28 && i0 + i < d.length; i++) { const u = i / sr; v += .11 * ((Math.random() * 2 - 1) - v); d[i0 + i] += Math.sin(6.283 * (95 * q * u + .45 * (1 - Math.exp(-u * 40)))) * Math.exp(-u * 24) * .42 + v * Math.exp(-u * 60) * 1.3 } });
  const n = sr * .3; for (let i = 0; i < n && i < d.length; i++) d[d.length - 1 - i] *= i / n; for (let i = 0; i < d.length; i++) d[i] = Math.tanh(d[i]); return b;
}
const souffle = () => new Promise(r => { const c = new MessageChannel(); c.port1.onmessage = () => { c.port1.close(); r() }; c.port2.postMessage(0) });

async function encode(codec, mux, cv, dessine, duree, son, avance, stop) { // image par image, sans dependre de la vitesse du telephone
  const {Muxer, ArrayBufferTarget} = await import('./mp4-muxer.js'), conf = {codec, width: L, height: HT, bitrate: 9e6, framerate: IPS};
  if (!(await VideoEncoder.isConfigSupported(conf)).supported) throw new Error('codec');
  const ac = {codec: 'mp4a.40.2', sampleRate: son.sampleRate, numberOfChannels: 1, bitrate: 128e3}; let audio = false; try { audio = !!window.AudioEncoder && (await AudioEncoder.isConfigSupported(ac)).supported } catch {}
  const target = new ArrayBufferTarget(), m = new Muxer({target, video: {codec: mux, width: L, height: HT, frameRate: IPS}, ...(audio && {audio: {codec: 'aac', sampleRate: son.sampleRate, numberOfChannels: 1}}), fastStart: 'in-memory'});
  let rate; const ve = new VideoEncoder({output: (c, i) => m.addVideoChunk(c, i), error: e => { rate = e }}); let ae; ve.configure(conf);
  try {
    if (audio) {
      ae = new AudioEncoder({output: (c, i) => m.addAudioChunk(c, i), error: e => { rate = e }}); ae.configure(ac); const d = son.getChannelData(0);
      for (let i = 0; i < d.length; i += 4800) { const p = d.slice(i, i + 4800), a = new AudioData({format: 'f32-planar', sampleRate: son.sampleRate, numberOfFrames: p.length, numberOfChannels: 1, timestamp: Math.round(i / son.sampleRate * 1e6), data: p}); ae.encode(a); a.close() } await ae.flush();
    }
    const n = Math.round(duree * IPS);
    for (let i = 0; i < n; i++) {
      if (stop()) throw new Error('arret'); if (rate) throw rate; dessine(i / IPS); const f = new VideoFrame(cv, {timestamp: Math.round(i / IPS * 1e6), duration: Math.round(1e6 / IPS)}); ve.encode(f, {keyFrame: i % 60 === 0}); f.close();
      avance((i + 1) / n); await souffle(); while (ve.encodeQueueSize > 4 && !rate) await new Promise(r => setTimeout(r, 8));
    }
    await ve.flush(); if (rate) throw rate; m.finalize(); return new Blob([target.buffer], {type: 'video/mp4'});
  } finally { for (const e of [ve, ae]) try { if (e && e.state !== 'closed') e.close() } catch {} }
}
async function enregistre(type, cv, dessine, duree, son, avance, stop) { // secours : filme en temps reel
  const ac = new AudioContext(); await ac.resume().catch(() => {}); const dst = ac.createMediaStreamDestination(), src = ac.createBufferSource(); src.buffer = son; src.connect(dst); dessine(0);
  const st = cv.captureStream(IPS); st.addTrack(dst.stream.getAudioTracks()[0]); const r = new MediaRecorder(st, {mimeType: type, videoBitsPerSecond: 9e6}), p = []; r.ondataavailable = e => e.data.size && p.push(e.data);
  try { const fini = new Promise((ok, ko) => { r.onstop = ok; r.onerror = e => ko(e.error || new Error('enregistrement')) }); r.start(); src.start(); const t0 = performance.now();
    await new Promise((ok, ko) => { const f = () => { if (stop()) return ko(new Error('arret')); const t = (performance.now() - t0) / 1000; dessine(Math.min(t, duree)); avance(Math.min(1, t / duree)); t < duree ? requestAnimationFrame(f) : ok() }; f() }); r.stop(); await fini; const b = new Blob(p, {type: type.split(';')[0]}); b.rare = !/avc|h264/i.test(r.mimeType); return b;
  } finally { if (r.state !== 'inactive') r.stop(); st.getTracks().forEach(t => t.stop()); ac.close() }
}
// H.264 d'abord (accepte partout), puis l'enregistreur du navigateur
export async function fabrique(...a) {
  const essais = [], stop = a[5];
  if (window.VideoEncoder) for (const c of ['avc1.640028', 'avc1.4d0028', 'avc1.420028']) essais.push(() => encode(c, 'avc', ...a));
  if (window.MediaRecorder) for (const t of ['video/mp4;codecs=avc1.640028,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm']) if (MediaRecorder.isTypeSupported(t)) essais.push(() => enregistre(t, ...a));
  let err = new Error('indisponible'); for (const f of essais) { try { const b = await f(); if (b.size > 1000) return b } catch (e) { err = e; if (stop()) throw e; console.warn('video', e) } } throw err;
}
