// ---------------------------------------------------------------- vrais livres : recherche, couvertures, dos assorti
const OL = 'https://openlibrary.org', CO = 'https://covers.openlibrary.org/b/id/';
const tmp = (w, h) => Object.assign(document.createElement('canvas'), {width: Math.max(1, Math.round(w)), height: Math.max(1, Math.round(h))});
const FIELDS = 'key,title,author_name,cover_i,number_of_pages_median,editions,editions.key,editions.title,editions.cover_i';
const getJ = async (u, signal) => { const t = AbortSignal.timeout(15000), r = await fetch(u, {signal: signal ? AbortSignal.any([signal, t]) : t}); if (r.status === 404) return null; if (!r.ok) throw new Error('reponse ' + r.status); return r.json() };
const clean = t => String(t || '').replace(/\s+/g, ' ').trim().slice(0, 140);
export const vignette = cv => cv?.startsWith('ol:') ? `${CO}${cv.slice(3)}-M.jpg` : '';

export async function cherche(q, signal) {
  const j = await getJ(`${OL}/search.json?q=${encodeURIComponent(q)}&limit=12&lang=fr&fields=${FIELDS}`, signal);
  return (j?.docs || []).map(d => { const e = d.editions?.docs?.[0], c = e?.cover_i > 0 ? e.cover_i : d.cover_i; return {ol: d.key, t: clean(e?.title || d.title), a: clean(d.author_name?.[0]), pg: d.number_of_pages_median || 0, cv: c > 0 ? 'ol:' + c : ''} }).filter(b => b.t);
}
export const isbnOk = s => /^97[89]\d{10}$/.test(s) ? [...s].reduce((n, c, i) => n + c * (i % 2 ? 3 : 1), 0) % 10 === 0 : /^\d{9}[\dX]$/.test(s) && [...s].reduce((n, c, i) => n + (c === 'X' ? 10 : +c) * (10 - i), 0) % 11 === 0;
export async function parIsbn(n) { // l'edition exacte d'abord, puis l'auteur par la recherche
  const [e, s] = await Promise.allSettled([getJ(`${OL}/isbn/${n}.json`), cherche('isbn:' + n)]); if (e.status === 'rejected' && s.status === 'rejected') throw e.reason;
  const b = e.value, r = s.value?.[0]; if (!b && !r) return null; const c = b?.covers?.find(x => x > 0);
  return {ol: b?.works?.[0]?.key || r?.ol, t: clean(b?.title || r?.t), a: r?.a || '', pg: b?.number_of_pages || r?.pg || 0, cv: c ? 'ol:' + c : r?.cv || ''};
}
export async function editions(ol) { // autres couvertures du meme livre, editions francaises d'abord
  const j = await getJ(`${OL}${ol}/editions.json?limit=200`), seen = new Set(), l = [];
  for (const e of j?.entries || []) { const c = e.covers?.find(x => x > 0); if (!c || seen.has(c)) continue; seen.add(c); l.push({cv: 'ol:' + c, t: clean(e.title), pg: e.number_of_pages || 0, fr: e.languages?.some(x => x.key === '/languages/fre') ? 1 : 0}) }
  return l.sort((a, b) => b.fr - a.fr).slice(0, 24);
}

// ---------------------------------------------------------------- images gardees sur le telephone
let dbp; const base = () => dbp ??= new Promise((ok, ko) => { const r = indexedDB.open('bibliotheque', 1); r.onupgradeneeded = () => r.result.createObjectStore('img'); r.onsuccess = () => ok(r.result); r.onerror = () => ko(r.error) });
const tx = async (m, f) => { const d = await base(); return new Promise((ok, ko) => { const t = d.transaction('img', m), r = f(t.objectStore('img')); t.oncomplete = () => ok(r.result); t.onerror = t.onabort = () => ko(t.error) }) };
const put = (k, b) => tx('readwrite', s => s.put(b, k)), get = k => tx('readonly', s => s.get(k));
export const oublie = k => { mem.delete(k); return tx('readwrite', s => s.delete(k)).catch(() => {}) };
const bmp = src => new Promise((ok, ko) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ko(new Error('image')); i.src = src });
async function reduit(im, W = 460) { const w = im.naturalWidth || im.width, h = im.naturalHeight || im.height, k = Math.min(1, W / w), c = tmp(w * k, h * k); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); return new Promise((ok, ko) => c.toBlob(b => b ? ok(b) : ko(new Error('image')), 'image/webp', .88)) }

const mem = new Map(); export const couv = k => { const c = mem.get(k); return c?.im ? c : null };
export async function charge(k) { // memoire, puis telephone, puis Open Library
  if (!k) return null; const h = mem.get(k); if (h) return h.p; const e = {im: null}; mem.set(k, e);
  return e.p = (async () => {
    let b = await get(k).catch(() => null);
    if (!b && k.startsWith('ol:')) {
      const u = `${CO}${k.slice(3)}-L.jpg?default=false`;
      try { const r = await fetch(u, {signal: AbortSignal.timeout(20000)}); if (!r.ok) throw new Error(r.status === 404 ? 'absente' : 'panne'); const o = URL.createObjectURL(await r.blob()); try { b = await reduit(await bmp(o)) } finally { URL.revokeObjectURL(o) } await put(k, b).catch(() => {}) }
      catch (x) { if (x.message === 'absente') { mem.delete(k); return {absente: 1} } try { e.im = await bmp(u); e.url = u; e.libre = false; return e } catch { mem.delete(k); return null } } // image affichable mais pas enregistrable
    }
    if (!b) { mem.delete(k); return null } e.url = URL.createObjectURL(b); e.im = await bmp(e.url); e.libre = true; return e;
  })();
}
export async function garde(im) { const k = 'ph:' + crypto.randomUUID(); await put(k, await reduit(im)); return k }

// ---------------------------------------------------------------- dos assorti : prolonge le bord gauche de la couverture
const lum = c => c[0] * .299 + c[1] * .587 + c[2] * .114, rgb = c => `rgb(${c.map(Math.round).join()})`;
function encre(e) { // une couleur de la couverture qui se lit bien sur le dos
  if (e.ink) return e.ink; try {
    const c = tmp(40, 60), x = c.getContext('2d', {willReadFrequently: true}); x.drawImage(e.im, 0, 0, 40, 60); const d = x.getImageData(0, 0, 40, 60).data, bg = [0, 0, 0], m = new Map(); let n = 0;
    for (let i = 0; i < d.length; i += 4) { const p = [d[i], d[i + 1], d[i + 2]], u = i / 4 % 40; if (u > 0 && u < 4) { p.forEach((v, j) => bg[j] += v); n++ } const k = p.map(v => v >> 5).join(), q = m.get(k) || [0, 0, 0, 0]; p.forEach((v, j) => q[j] += v); q[3]++; m.set(k, q) }
    const B = lum(bg.map(v => v / n)); let best = 0; for (const q of m.values()) { if (q[3] < 14) continue; const p = q.slice(0, 3).map(v => v / q[3]), dl = Math.abs(lum(p) - B); if (dl < 105) continue; const s = dl + .35 * (Math.max(...p) - Math.min(...p)) + 40 * Math.min(q[3] / 2400, .2); if (s > best) { best = s; e.ink = rgb(p) } }
    e.ink ??= B < 135 ? '#f3efe6' : '#1f1a17';
  } catch { e.ink = '#fff'; e.halo = 1 } return e.ink;
}
export function dos(e, t, a, L, E) { // couche : le haut du livre est a gauche
  const c = tmp(L, E), x = c.getContext('2d'), w = e.im.naturalWidth || e.im.width, h = e.im.naturalHeight || e.im.height, s = tmp(1, 10), y = s.getContext('2d'); y.imageSmoothingQuality = 'high'; y.drawImage(e.im, w * .015, 0, w * .055, h, 0, 0, 1, 10);
  x.save(); x.setTransform(0, 1, 1, 0, 0, 0); x.drawImage(s, 0, .5, 1, 9, 0, 0, E, L); x.restore();
  x.fillStyle = encre(e); if (e.halo) { x.shadowColor = '#000c'; x.shadowBlur = E * .12 } x.textBaseline = 'middle';
  t = t.split(/\s*[:(]\s*/)[0] || t; const n = [...t].reduce((q, l) => q + l.charCodeAt(0), 0), up = n % 3 && t.length < 24, F = z => up ? `700 ${z}px Figtree,sans-serif` : `400 ${z}px 'Libre Caslon Text',Georgia,serif`; if (up) t = t.toUpperCase();
  let ls = [t]; if (t.length > 26 && E > L * .1) { const m = t.split(' '), k = Math.ceil(m.length / 2); ls = [m.slice(0, k).join(' '), m.slice(k).join(' ')].filter(Boolean) }
  let z = E * (ls.length > 1 ? .33 : .52); x.font = F(z); const wd = Math.max(...ls.map(l => x.measureText(l).width)); if (wd > L * .6) z *= L * .6 / wd; x.font = F(z); ls.forEach((l, i) => x.fillText(l, L * .055, E * .52 + (i - (ls.length - 1) / 2) * z * 1.12));
  const nm = (a || '').split(' ').at(-1).toUpperCase(); if (nm) { let q = Math.min(E * .3, L * .04); x.font = `600 ${q}px Figtree,sans-serif`; const v = x.measureText(nm).width; if (v > L * .24) x.font = `600 ${q * L * .24 / v}px Figtree,sans-serif`; x.textAlign = 'right'; x.fillText(nm, L * .945, E * .52) } return c;
}

// ---------------------------------------------------------------- appareil photo
let flux; export function coupe() { flux?.getTracks().forEach(t => t.stop()); flux = null }
export async function camera(v) { coupe(); const f = await navigator.mediaDevices.getUserMedia({video: {facingMode: {ideal: 'environment'}, width: {ideal: 1920}, height: {ideal: 1080}}, audio: false}); if (!v.isConnected) { f.getTracks().forEach(t => t.stop()); throw new Error('ferme') } flux = f; v.srcObject = f; await v.play(); return f }
let lect; async function lecteur() { // celui du navigateur s'il existe, sinon zxing (libre, licence MIT)
  try { if ('BarcodeDetector' in window && (await BarcodeDetector.getSupportedFormats()).includes('ean_13')) { const d = new BarcodeDetector({formats: ['ean_13']}); return async c => (await d.detect(c)).map(r => r.rawValue) } } catch {}
  if (!window.ZXingWASM) await new Promise((ok, ko) => { const s = document.createElement('script'); s.src = './scan/zxing.js'; s.onload = ok; s.onerror = () => ko(new Error('lecteur')); document.head.append(s) });
  ZXingWASM.prepareZXingModule({overrides: {locateFile: p => new URL('./scan/' + p, document.baseURI).href}});
  return async c => (await ZXingWASM.readBarcodes(c.getContext('2d').getImageData(0, 0, c.width, c.height), {formats: ['EAN13'], tryHarder: true, maxNumberOfSymbols: 2})).map(r => r.text);
}
export async function lisCode(v) { // rend l'ISBN lu, ou rien si on ferme
  const l = await (lect ??= lecteur().catch(e => { lect = 0; throw e }));
  while (v.isConnected && flux) { if (v.videoWidth) { const k = Math.min(1, 1100 / v.videoWidth), c = tmp(v.videoWidth * k, v.videoHeight * k); c.getContext('2d', {willReadFrequently: true}).drawImage(v, 0, 0, c.width, c.height); const r = (await l(c).catch(() => [])).find(isbnOk); if (r) return r } await new Promise(r => setTimeout(r, 180)) }
}
export function decoupe(im, w, h, box) { const c = tmp(480, 720); c.getContext('2d').drawImage(im, box[0] * w, box[1] * h, box[2] * w, box[3] * h, 0, 0, 480, 720); return c }
