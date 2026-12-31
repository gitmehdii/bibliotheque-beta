import {au, tone, noise, thud, AMB, ambience} from './sons.js';
import {cherche, parIsbn, isbnOk, editions, vignette, charge, couv, garde, oublie, dos, camera, coupe, lisCode, decoupe} from './livres.js';

const $ = i => document.getElementById(i), app = $('app');
const still = matchMedia('(prefers-reduced-motion:reduce)').matches;
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const ease = x => x < .5 ? 4 * x ** 3 : 1 - (-2 * x + 2) ** 3 / 2;
const esc = s => s.replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));
const norm = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const tmp = (w, h) => Object.assign(document.createElement('canvas'), {width: Math.max(1, Math.round(w)), height: Math.max(1, Math.round(h))});
const img = src => new Promise((ok, ko) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ko(new Error(src)); i.src = src });

// une serie d'images webp rangee dans un seul fichier
const serie = async n => Promise.all((await (await fetch(`./img/${n}.json`)).json()).map(b => { const u = URL.createObjectURL(new Blob([Uint8Array.from(atob(b), c => c.charCodeAt(0))], {type: 'image/webp'})); return img(u).finally(() => URL.revokeObjectURL(u)) }));

// ---------------------------------------------------------------- images preparees
const D = await (await fetch('./sprites.json')).json();
const PX = D.px, SHX = D.shx, CT = D.ct, ST = D.st, BK = D.bk, SP = D.sp, FD = D.fond; // px par metre
const A = {}; await Promise.all(D.atlas.map(async n => A[n] = await img(`./img/${n}.webp`)));
const fonds = {}; const MASK = A.masque, LUM = A.lumiere;
// la carte de lumiere devient un voile d'ombre pose sur les objets
const VEIL = tmp(LUM.width, LUM.height); { const x = VEIL.getContext('2d'); x.drawImage(LUM, 0, 0); const d = x.getImageData(0, 0, VEIL.width, VEIL.height); for (let i = 0; i < d.data.length; i += 4) { const l = d.data[i] * .4 + d.data[i + 1] * .45 + d.data[i + 2] * .15; d.data[i] = 22; d.data[i + 1] = 21; d.data[i + 2] = 32; d.data[i + 3] = 255 - l } x.putImageData(d, 0, 0) }
const SPC = .314, LIM = .296, YF = -.2095;
const PAGES = {'Dracula': 432, 'Frankenstein': 288, 'Germinal': 592, 'Emma': 512, 'Moby Dick': 720, 'Candide': 176, 'Nana': 480, 'Carmen': 128, 'Jane Eyre': 608, 'Bel-Ami': 416, 'Madame Bovary': 464, "L'Odyssée": 448, 'Hamlet': 224, 'Cyrano': 336, 'Peter Pan': 240, 'Persuasion': 304, 'Hurlevent': 448, 'Walden': 384, 'Don Quichotte': 960, 'Les Misérables': 1248, 'Anna Karénine': 864, 'Dorian Gray': 272, 'Croc-Blanc': 272, 'Alice': 192, 'Le Rouge et le Noir': 576, 'Guerre et Paix': 1440};
const TOUS = BK.map((b, k) => ({k, t: b.t, a: b.a, r: b.r, pg: b.pg || PAGES[b.t] || Math.round(b.w * 1000) * 16})), NOUV = 250;
const VIDE = BK.map((b, k) => ({...b, k})), BLANK = VIDE.filter(b => b.v === 1), POCHE = VIDE.filter(b => b.v === 2);

// ---------------------------------------------------------------- styles au choix
const WOODS = [['chene', 'Chêne', '#a06a3c'], ['noyer', 'Noyer', '#4b2d1e'], ['blanc', 'Blanc', '#d9d0c0']];
const WALLS = [['Craie', '#fff8ec'], ['Sauge', '#b9c4a4'], ['Terracotta', '#d99a7a'], ['Bleu gris', '#8fa3b3'], ['Vieux rose', '#e0b9ae'], ['Nuit', '#4d5b73']];
const TINT = ['#7a2226', '#24405a', '#2f5746', '#b0702c', '#4b3059', '#26262b', '#a8452f', '#54798a', '#d2a13e', '#cbbca2', '#c08a86', '#7f8850', '#5a3a26', '#8d9a92'];
const OBJ = {vase: ['Eucalyptus', .094], bougie: ['Bougie', .058], lierre: ['Lierre', .13], chandelier: ['Chandelier', .068], tasse: ['Tasse', .112], horloge: ['Réveil', .116]};
const TOP = {bougie: 1, tasse: 1, horloge: 1};
const WORLDS = {rue: 'Ruelle du soir', foret: 'Cabane en forêt'}, WK = Object.keys(WORLDS), NP = D.stages;
const lum = c => [1, 3, 5].reduce((s, j, i) => s + parseInt(c.substr(j, 2), 16) * [.3, .59, .11][i], 0), inkOf = c => lum(c) > 125 ? '#2b1a12' : '#e8c987';

// ---------------------------------------------------------------- etat
const EX = {wood: 0, wall: 0, sound: 'pluie', cur: 0, log: [], cabs: [[
  [3, -.28, 1], [3, -.24, 14], [3, -.2, 24], [3, -.17, 19], [3, -.08, 'vase'], [3, .07, 11, 'face'], [3, .17, 6], [3, .2, 2], [3, .24, 18],
  [2, -.21, 0, 'face'], [2, -.1, 3], [2, -.07, 8], [2, .07, 22, 'pile', 1], [2, .07, 12, 'pile', 1], [2, .07, 'bougie', 0, 1], [2, .2, 4], [2, .24, 17], [2, .27, 16],
  [1, -.29, 9], [1, -.27, 5], [1, -.17, 41, 'monde'], [1, .01, 10, 'face'], [1, .22, 'lierre'],
  [0, -.28, 28], [0, -.24, 29], [0, -.06, 23, 'monde', 0, 117], [0, .12, 'chandelier']
].map(([sh, x, k, pose, stk, p], i) => typeof k === 'string' ? {id: i + 1, o: k, sh, x, ...(stk && {stk})} : {id: i + 1, k, sh, x, pose: pose || 'dos', ...(stk && {stk}), p: p ?? TOUS[k].pg})]};
const NEUF = {v: 1, wood: 0, wall: 0, sound: 'pluie', min: 25, cur: 0, log: [], cabs: [[{id: 1, o: 'vase', sh: 3, x: .18}, {id: 2, o: 'lierre', sh: 1, x: .2}, {id: 3, o: 'chandelier', sh: 0, x: .02}]]};
const KEY = 'bibliotheque-beta-1'; let S, demo = false, plein = false;
const pret = o => Object.defineProperty(o, 'items', {get() { return this.cabs[this.cur] }, set(v) { this.cabs[this.cur] = v }}); // le meuble affiche
{ let o; try { o = JSON.parse(localStorage.getItem(KEY)) } catch {} S = pret(o?.cabs?.length ? {...structuredClone(NEUF), ...o, cur: Math.min(o.cur || 0, o.cabs.length - 1)} : structuredClone(NEUF)) }
const save = () => { if (demo) return; try { localStorage.setItem(KEY, JSON.stringify(S)); plein = false } catch { if (!plein) toast('Impossible d\'enregistrer : le navigateur bloque la mémoire du site'); plein = true } };
const tous = () => S.cabs.flat(), livres = () => tous().filter(i => !i.o);
const teinte = t => TINT[[...t].reduce((n, c) => n + c.charCodeAt(0), 0) % TINT.length];
const info = it => it.k != null ? {...TOUS[it.k], p: it.p, c: it.c} : {t: it.t, a: it.a, pg: it.pg, p: it.p, c: it.c, cv: it.cv};
const vraie = it => it.cv && !it.c;
const blankOf = it => { const w = it.k != null ? BK[it.k].w : .02 + it.pg / 26000; return BLANK.reduce((a, b) => Math.abs(b.w - w) < Math.abs(a.w - w) ? b : a) };
const pocheOf = it => { const w = .005 + it.pg / 15500; return POCHE.reduce((a, b) => Math.abs(b.w - w) < Math.abs(a.w - w) ? b : a) };
const bkOf = it => vraie(it) ? pocheOf(it) : it.c ? blankOf(it) : BK[it.k]; // couleur choisie : reliure vierge teintee
const worldOf = it => it.w || (it.k === 41 ? 'rue' : it.k === 23 ? 'foret' : WK[(it.k ?? it.id) % 2]);
const frac = it => clamp(it.p / info(it).pg), fini = it => frac(it) >= 1;
// le decor (2 images) est pose d'emblee, puis les pieces arrivent, plus vite au debut du livre
const PIECES = {rue: ['Les maisons du fond', 'Les hautes façades', 'La maison de briques', 'La maison claire', 'Les fenêtres éclairées', 'La librairie', 'L\'arche et l\'escalier', 'Les lanternes', 'Les cageots et les pots', 'La guirlande lumineuse', 'Le lierre', 'Le chat noir'],
  foret: ['Les arbres du fond', 'Les grands troncs', 'La cabane en rondins', 'La cheminée', 'La porte et les fenêtres', 'Le ponton', 'Les fougères', 'Les champignons', 'Le feuillage', 'Les lanternes', 'Le chat noir']};
const BASE = 2, EXP = .6, nb = it => PIECES[worldOf(it)].length, etape = (it, f) => f >= 1 ? nb(it) : nb(it) * clamp(f) ** EXP, nPart = (it, f = frac(it)) => BASE + Math.floor(etape(it, f) + 1e-6), pieces = it => nPart(it) - BASE;
const pageDe = (it, k) => Math.ceil((k / nb(it)) ** (1 / EXP) * info(it).pg - 1e-6), pl = (n, m = 'pièce') => `${n} ${m}${n > 1 ? 's' : ''}`; // page ou arrive la piece k

// ---------------------------------------------------------------- rangement
const widthOf = it => it.o ? OBJ[it.o][1] : it.pose === 'monde' ? .178 + bkOf(it).w : it.pose === 'dos' ? bkOf(it).w + .0012 : it.pose === 'face' ? .154 : bkOf(it).h + .006;
const thick = it => it.o ? (TOP[it.o] ? .1 : 1) : bkOf(it).w + .0006;
const flat = it => it.pose === 'pile' || (it.o && it.stk);
function units(sh) { const u = new Map(); for (const it of S.items) if (it.sh === sh) { const k = it.stk ? 's' + it.stk : it.id, a = u.get(k); a ? a.its.push(it) : u.set(k, {its: [it]}) } return [...u.values()].map(a => { a.w = Math.max(...a.its.map(widthOf)); a.x = a.its[0].x; return a }) }
const used = sh => units(sh).reduce((s, u) => s + u.w, 0), room4 = (sh, w) => used(sh) + w <= LIM * 2;
const pileOf = it => it.stk ? S.items.filter(o => o.sh === it.sh && o.stk === it.stk) : [it], pileH = p => p.reduce((s, o) => s + thick(o), 0);
function settle(sh) { // aucun chevauchement, en bougeant le moins possible
  const u = units(sh).sort((a, b) => a.x - b.x); let e = -LIM;
  for (const a of u) { a.x = Math.max(a.x, e + a.w / 2); e = a.x + a.w / 2 }
  e = LIM; for (const a of u.toReversed()) { a.x = Math.min(a.x, e - a.w / 2); e = a.x - a.w / 2 }
  for (const a of u) for (const i of a.its) i.x = a.x;
}
function goal(it) { let z = it.sh * SPC, x = it.x; if (it.stk) { for (const o of pileOf(it)) { if (o === it) break; z += thick(o) } } if (it.pose === 'pile') x += ((it.id * 7) % 5 - 2) * .0025; return [x, z] }
const pos = new Map();
function sync(jump) { for (const [id] of pos) if (!S.items.some(i => i.id === id)) pos.delete(id); for (const s of new Set(S.items.filter(i => i.stk).map(i => i.stk))) { const m = S.items.filter(i => i.stk === s); if (m.length < 2) m.forEach(i => { delete i.stk }) } for (let s = 0; s < 4; s++) settle(s); for (const it of S.items) if (jump || !pos.has(it.id)) { const [x, z] = goal(it); pos.set(it.id, {x, z}) } wake() }

// ---------------------------------------------------------------- dessin de l'etagere
const cv = $('c'), g = cv.getContext('2d'); let W, H, dpr, s, X0, Y0, bgC, shC, obC, tpC, bgKey;
function size() {
  W = app.clientWidth; H = app.clientHeight; dpr = Math.min(devicePixelRatio || 1, 2.5); const top = 88, bot = 88;
  s = Math.max(Math.min(W / .70, (H - top - bot) / 1.33), W / .92); X0 = W / 2; Y0 = top + (H - top - bot - 1.33 * s) / 2 + 1.272 * s;
  for (const c of [cv]) { c.width = W * dpr; c.height = H * dpr } [bgC, shC, obC, tpC] = [0, 0, 0, 0].map(() => tmp(W * dpr, H * dpr)); bgKey = ''; wake(); near.size();
}
const sx = x => (X0 + x * s) * dpr, sy = v => (Y0 - v * s) * dpr;
function drawFond(c, im) { const k = s * dpr; c.drawImage(im, sx(-FD.w / 2), sy(FD.vt), FD.w * k, (FD.vt - FD.vb) * k) }
async function paintBg() {
  const wd = WOODS[S.wood][0], im = fonds[wd] ??= await img(`./img/fond_${wd}.webp`), key = [S.wood, S.wall, W, H, dpr].join(); if (key === bgKey) return; bgKey = key;
  const c = bgC.getContext('2d'), t = tpC.getContext('2d'), k = s * dpr, y0 = sy(FD.vt), y1 = sy(FD.vb); c.setTransform(1, 0, 0, 1, 0, 0); drawFond(c, im);
  if (y0 > 0) c.drawImage(im, 0, 0, im.width, 3, sx(-FD.w / 2), 0, FD.w * k, y0 + 1); if (y1 < bgC.height) c.drawImage(im, 0, im.height - 3, im.width, 3, sx(-FD.w / 2), y1 - 1, FD.w * k, bgC.height - y1 + 2);
  t.globalCompositeOperation = 'source-over'; t.fillStyle = WALLS[S.wall][1]; t.fillRect(0, 0, tpC.width, tpC.height); t.globalCompositeOperation = 'destination-out'; drawFond(t, MASK); t.globalCompositeOperation = 'source-over';
  c.globalCompositeOperation = 'multiply'; c.drawImage(tpC, 0, 0); c.globalCompositeOperation = 'source-over'; t.clearRect(0, 0, tpC.width, tpC.height);
  $('top').style.color = lum(WALLS[S.wall][1]) < 185 ? '#fff6e6' : '#33241a'; wake();
}
const nameOf = it => it.o || (it.pose === 'monde' ? `${worldOf(it)}_${nPart(it)}` : ({dos: 'd', face: 'f', pile: 'c'}[it.pose] + (vraie(it) ? pocheOf(it).k : it.c ? blankOf(it).k : it.k)));
const serif = n => `400 ${n}px 'Libre Caslon Text',Georgia,serif`;
function fit(x, t, max, n) { x.font = serif(n); const m = x.measureText(t).width; if (m > max) x.font = serif(n * max / m); return Math.min(m, max) }
// livre a vraie couverture : livre blanc photographie, couverture et dos assorti multiplies dessus
function habille(it) {
  const e = couv(it.cv), i = info(it), n = nameOf(it), q = SP[n], key = [n, it.cv, !!e, i.t, i.a].join('|'); let c = tinted.get(key); if (c) return c; if (!e) attends(it.cv);
  c = tmp(q.w, q.h); const x = c.getContext('2d'), b = pocheOf(it), src = () => x.drawImage(A[q.a], q.x, q.y, q.w, q.h, 0, 0, q.w, q.h); src(); x.globalCompositeOperation = 'multiply'; x.imageSmoothingQuality = 'high';
  if (!e) { x.fillStyle = teinte(i.t); x.fillRect(0, it.pose === 'dos' ? q.h - b.h * CT * PX - 4 : 0, q.w, q.h) }
  else if (it.pose === 'face') { const w = e.im.naturalWidth || e.im.width, h = e.im.naturalHeight || e.im.height, k = w / h, W0 = q.w - 1, H0 = q.h - 1, z = W0 / H0; let sw = w, sh = h; if (k > z * 1.12) sw = h * z * 1.12; if (k < z * .88) sh = w / (z * .88); x.drawImage(e.im, (w - sw) / 2, (h - sh) / 2, sw, sh, 0, 0, q.w, q.h) }
  else if (it.pose === 'dos') { const L = b.h * CT * PX, y = -q.oy - YF * ST * PX - L, t = dos(e, i.t, i.a, L * 2, q.w * 2); x.save(); x.translate(q.w, y); x.rotate(Math.PI / 2); x.drawImage(t, 0, 0, L + 3, q.w); x.restore() }
  else { const E = b.w * CT * PX, y = -q.oy - YF * ST * PX - E, t = dos(e, i.t, i.a, q.w * 2, E * 2); x.drawImage(t, 0, 0, q.w * .1, E * .3, 0, 0, q.w, y); x.drawImage(t, 0, y, q.w, E + 3) }
  x.globalCompositeOperation = 'destination-in'; src(); if (tinted.size > 240) tinted.clear(); tinted.set(key, c); return c;
}
const essais = new Map(); // couvertures a telecharger, sans insister
function attends(k) { const n = essais.get(k) || 0; if (n > 2 || n < 0) return; essais.set(k, -1); charge(k).then(e => { if (e?.absente) { for (const i of livres()) if (i.cv === k) { delete i.cv; i.c ||= teinte(i.t) } sync(); save(); return } essais.set(k, e ? 0 : n + 1); if (e) { delete th[k]; wake() } else if (n < 2) setTimeout(wake, 8000 * (n + 1)) }) }
// livre a reliure choisie : image vierge, teinte, titre ecrit par-dessus
const tinted = new Map();
function custom(it) {
  const b = blankOf(it), i = info(it), q = SP[nameOf(it)], key = [nameOf(it), it.c, i.t].join(); let c = tinted.get(key); if (c) return c;
  c = tmp(q.w, q.h); const x = c.getContext('2d'); const src = () => x.drawImage(A[q.a], q.x, q.y, q.w, q.h, 0, 0, q.w, q.h); src(); x.globalCompositeOperation = 'multiply'; x.fillStyle = it.c;
  const P = (u, v) => [u * PX - q.ox, -v * PX - q.oy]; let r; const an = .12;
  if (it.pose === 'dos') r = [P(-b.w / 2, b.h * CT + YF * ST), P(b.w / 2, YF * ST)];
  if (it.pose === 'pile') r = [P(-b.h / 2, b.w * CT + YF * ST), P(b.h / 2, YF * ST)];
  if (it.pose === 'face') { const y0 = -.135 - Math.cos(an) * b.w / 2, z0 = Math.sin(an) * b.w / 2; r = [P(-.0735, (z0 + b.h * Math.cos(an)) * CT + (y0 + b.h * Math.sin(an)) * ST), P(.0735, z0 * CT + y0 * ST)] }
  if (it.pose === 'pile') x.fillRect(0, 0, q.w, q.h); else { x.fillRect(0, r[0][1], q.w, q.h); for (const u of [r[0][0] - 2, r[1][0] - 3]) x.fillRect(u, 0, 5, r[0][1]) }
  x.globalCompositeOperation = 'destination-in'; src(); x.globalCompositeOperation = 'source-over';
  const ink = inkOf(it.c), w = r[1][0] - r[0][0], h = r[1][1] - r[0][1]; x.translate((r[0][0] + r[1][0]) / 2, (r[0][1] + r[1][1]) / 2); x.fillStyle = x.strokeStyle = ink; x.textAlign = 'center'; x.textBaseline = 'middle'; x.globalAlpha = .92;
  if (it.pose === 'face') {
    x.lineWidth = 2; x.strokeRect(-w * .43, -h / 2 + w * .07, w * .86, h - w * .14); x.lineWidth = 1; x.strokeRect(-w * .405, -h / 2 + w * .095, w * .81, h - w * .19); const ln = ['']; for (const p of i.t.split(' ')) (ln.at(-1) + ' ' + p).length > 12 && ln.at(-1) ? ln.push(p) : ln[ln.length - 1] = (ln.at(-1) + ' ' + p).trim();
    ln.forEach((l, j) => { fit(x, l, w * .7, w * .125); x.fillText(l, 0, -h * .1 + (j - (ln.length - 1) / 2) * w * .15) }); fit(x, i.a || '', w * .66, w * .07); x.fillText(i.a || '', 0, h * .34); x.save(); x.translate(0, h * .19); x.rotate(Math.PI / 4); x.strokeRect(-6, -6, 12, 12); x.restore()
  } else { const L = it.pose === 'dos' ? h : w, E = it.pose === 'dos' ? w : h; if (it.pose === 'dos') x.rotate(Math.PI / 2); for (const u of [.045, .058, .94, .953]) x.fillRect(-L / 2 + L * u, -E * .47, 1.4, E * .94); fit(x, i.t, L * .56, E * .46); x.fillText(i.t, -L * .1, 1); const a = (i.a || '').split(' ').at(-1); if (a) { fit(x, a, L * .2, E * .3); x.fillText(a, L * .325, 1) } }
  if (tinted.size > 80) tinted.clear(); tinted.set(key, c); return c;
}
const moitie = it => { const b = bkOf(it).w, w = widthOf(it); return [(w - .176) / 2, (b - w) / 2] }; // decalages du monde et de son livre
function blit(c, it, x, z, k = 1) {
  if (it.pose === 'monde' && !it.seul) { const [m, b] = moitie(it); blit(c, {...it, pose: 'dos'}, x + b * k, z, k); return blit(c, {...it, seul: 1}, x + m * k, z, k) }
  const q = SP[nameOf(it)], r = s * dpr / PX * k, u = sx(x) + q.ox * r, v = sy(z * CT) + q.oy * r; !it.o && it.pose !== 'monde' && (it.c || it.cv) ? c.drawImage(it.c ? custom(it) : habille(it), u, v, q.w * r, q.h * r) : c.drawImage(A[q.a], q.x, q.y, q.w, q.h, u, v, q.w * r, q.h * r);
  if (it.pose === 'monde') { const m = s * dpr * k; c.fillStyle = '#2a1a0e'; c.textAlign = 'center'; c.textBaseline = 'middle'; fit(c, info(it).t, .05 * m, .0066 * m); c.fillText(info(it).t, sx(x), sy(z * CT) - (.0095 * CT - .2291 * ST) * m) }
  if (it.pose === 'dos' && it.p > 0 && it.p < info(it).pg) { const m = s * dpr * k; c.fillStyle = '#a3322a'; c.fillRect(sx(x) - .0022 * m, sy(z * CT) - YF * ST * m - .004 * m, .0044 * m, .022 * m) }
}
function shade(c, it, x, z, al = 1) { if (it.pose === 'monde' && !it.seul) { const [m, b] = moitie(it); shade(c, {...it, pose: 'dos'}, x + b, z, al); return shade(c, {...it, seul: 1}, x + m, z, al) } const q = SP[nameOf(it).replace(/_\d+$/, '')]?.s || SP[nameOf(it)].s; if (!q) return; const r = s * dpr / SHX; c.globalAlpha = al; c.drawImage(A[q.a], q.x, q.y, q.w, q.h, sx(x) + q.ox * r, sy(z * CT) + q.oy * r, q.w * r, q.h * r); c.globalAlpha = 1 }
let raf = 0, lift = 0, busy = false; const wake = () => { if (!raf) raf = requestAnimationFrame(frame) };
function frame() {
  raf = 0; if (!s) return; let mv = 0;
  for (const it of S.items) { const p = pos.get(it.id); if (dr?.mv && dr.it === it) continue; const [x, z] = goal(it), k = still ? 1 : .24; p.x += (x - p.x) * k; p.z += (z - p.z) * k; if (Math.abs(x - p.x) + Math.abs(z - p.z) > .0004) mv = 1; else { p.x = x; p.z = z } }
  draw(); if (mv || dr?.mv) wake();
}
function draw() {
  const h = dr?.mv ? dr.it : null, L = S.items.filter(i => i !== h).sort((a, b) => a.sh - b.sh || goal(a)[1] - goal(b)[1] || a.x - b.x);
  const a = shC.getContext('2d'); a.globalCompositeOperation = 'source-over'; a.fillStyle = '#fff'; a.fillRect(0, 0, shC.width, shC.height); a.globalCompositeOperation = 'darken';
  for (const it of L) { const p = pos.get(it.id); a.save(); a.beginPath(); a.rect(sx(-.3), sy(((it.sh + 1) * SPC - .022) * CT - .0327), .6 * s * dpr, (SPC * CT) * s * dpr); a.clip(); shade(a, it, p.x, p.z); a.restore() }
  const o = obC.getContext('2d'); o.globalCompositeOperation = 'source-over'; o.clearRect(0, 0, obC.width, obC.height); for (const it of L) { const p = pos.get(it.id); o.save(); if (it.sh < 3) { o.beginPath(); o.rect(0, sy(((it.sh + 1) * SPC - .022) * CT - .235 * ST), obC.width, obC.height); if (Math.abs(p.z - goal(it)[1]) < .02) o.clip() } blit(o, it, p.x, p.z); o.restore() }
  o.globalCompositeOperation = 'source-atop'; drawFond(o, VEIL); o.globalCompositeOperation = 'source-over';
  g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(bgC, 0, 0); g.globalCompositeOperation = 'multiply'; g.drawImage(shC, 0, 0); g.globalCompositeOperation = 'source-over'; g.drawImage(obC, 0, 0);
  if (h) { const p = pos.get(h.id); g.save(); g.shadowColor = '#0009'; g.shadowBlur = 26 * dpr; g.shadowOffsetY = 14 * dpr; g.shadowOffsetX = 8 * dpr; blit(g, h, p.x, p.z, 1.06); g.restore() }
}

// ---------------------------------------------------------------- monde vu de pres
const near = (() => {
  const c = $('n'), x = c.getContext('2d'), st = {}, ob = {}; let k, n = 0, fr = [], it, gh = 0, t0 = 0, view = 0, want = 0, idle = 0, on = 0, r = 0, orb = 0, rq = 0;
  const loadS = w => st[w] ??= serie(`${w}_s`);
  const loadO = w => ob[w] ??= serie(`${w}_o`);
  const box = im => { const q = Math.max(c.width / im.width, c.height / im.height), w = im.width * q, h = im.height * q; return [(c.width - w) / 2, (c.height - h) * .47, w, h] };
  function plaque(P, b) { const [a, d, , e] = P.map(([u, v]) => [b[0] + u * b[2], b[1] + v * b[3]]), t = info(it).t, w = 1000, h = 153; x.save(); x.transform((d[0] - a[0]) / w, (d[1] - a[1]) / w, (e[0] - a[0]) / h, (e[1] - a[1]) / h, a[0], a[1]); x.textAlign = 'center'; x.textBaseline = 'middle'; fit(x, t, 800, 100); x.fillStyle = '#f3d79a66'; x.fillText(t, w / 2, h / 2 + 5); x.fillStyle = '#2a1a0e'; x.fillText(t, w / 2, h / 2 + 1); x.restore() }
  let acc; // image cumulee des pieces deja posees
  function base() { acc = tmp(fr[0].width, fr[0].height); const a = acc.getContext('2d'); a.drawImage(fr[0], 0, 0); for (let i = 1; i <= n; i++) a.drawImage(fr[i], 0, 0) }
  function paint(ts) {
    r = 0; if (!on || !fr.length) return; const w = worldOf(it);
    if (orb) { if (ts - idle > 1500 && !still) want = Math.sin((ts - idle - 1500) / 1500) * .62; view += (want - view) * .12; const F = D.orbit[w], i = clamp(Math.round((view + 1) / 2 * (F.length - 1)), 0, F.length - 1), im = orb[i], b = box(im); x.drawImage(im, ...b); plaque(F[i], b); if (!still || Math.abs(want - view) > .002) loop(); return }
    const b = box(acc); x.globalAlpha = 1; x.drawImage(acc, ...b);
    if (rq > n) { t0 ||= ts; const d = clamp((ts - t0) / (still ? 1 : 520)), e = 1 - (1 - d) ** 3; x.globalAlpha = clamp(d * 2.2); x.drawImage(fr[n + 1], b[0], b[1] - (1 - e) * b[3] * .035, b[2], b[3]); x.globalAlpha = 1; if (d >= 1) { n++; acc.getContext('2d').drawImage(fr[n], 0, 0); t0 = 0; thud(); count(); arrive(it, n) } loop() } else if (gh > .02 && fr[n + 1]) { x.globalAlpha = gh * .6; x.drawImage(fr[n + 1], ...b); x.globalAlpha = 1 }
    plaque(D.plate[w], b);
  }
  const loop = () => { if (!r) r = requestAnimationFrame(paint) };
  return {
    size() { c.width = W * dpr; c.height = H * dpr; loop() },
    async open(i, f) { it = i; gh = 0; orb = 0; const F = await loadS(worldOf(i)); if (it !== i) return; fr = F; n = rq = nPart(i, f); t0 = 0; base(); on = 1; app.classList.add('near'); zoom(i); loop() },
    set(f, g) { const k = nPart(it, f); gh = g && k < NP[worldOf(it)] ? etape(it, f) + BASE - k : 0; if (k < n) { n = rq = k; t0 = 0; base() } rq = k; loop() }, get n() { return n },
    async look(i) { const w = worldOf(i); const f = await loadO(w); if (it !== i || !on) return; view = want = 0; idle = performance.now() - 700; orb = f; loop() },
    turn(d) { if (orb) { want = clamp(want - d, -1, 1); idle = performance.now() + 2500; $('hint').style.opacity = 0; loop() } }, rest() { if (orb) { want = Math.round((want + 1) * 4) / 4 - 1; loop() } }, get orb() { return !!orb },
    close() { on = 0; it = null; orb = 0; app.classList.remove('near'); cv.style.transform = '' }
  };
})();
function zoom(it) { const p = pos.get(it.id); if (!p) return; const x = X0 + (p.x + (it.pose === 'monde' ? moitie(it)[0] : 0)) * s, y = Y0 - (p.z + .13) * s, k = W * .67 / (.172 * s); cv.style.transformOrigin = `${x}px ${y}px`; cv.style.transform = `translate(${W / 2 - x}px,${H * .47 - y}px) scale(${k})` }

// ---------------------------------------------------------------- interface
let view = 'home', sel = null, tab = 'bois', ses = null, endP = 0;
const byId = id => S.items.find(i => i.id === id), mmss = t => `${String(t / 60 | 0).padStart(2, '0')}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
function toast(t) { $('toast').textContent = t; $('toast').classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => $('toast').classList.remove('on'), 2600) }
const PAGE = {deco: () => deco(), add: () => add(), fiche: () => fiche(), dive: () => dive(), world: () => world(), choose: () => choose(), prep: () => prep(), journal: () => journal(), mondes: () => mondes(), livre: () => livre(), couvs: () => couvs(), cam: () => cam(), end: () => end(), read: () => paintRead()};
function go(v, id) {
  coupe(); view = v; sel = id ?? null; app.dataset.view = v; $('home').hidden = v !== 'home'; $('home').classList.remove('dim'); $('sheet').hidden = v === 'home' || v === 'read'; $('sheet').classList.toggle('low', v === 'dive'); $('read').hidden = v !== 'read'; $('hint').hidden = true;
  if (!['read', 'dive', 'end'].includes(v)) near.close();
  app.scrollTop = 0; entete();
  PAGE[v]?.(); if (v !== 'home' && v !== 'read') { $('sheet').scrollTop = 0; $('sheet').focus({preventScroll: true}) }
}
function entete() {
  const B = livres(), n = B.filter(i => i.pose === 'monde' && frac(i) >= 1).length, s = n > 1 ? 's' : '', N = S.cabs.length;
  $('su').textContent = !B.length ? 'Ton étagère est prête' : `${B.length} livre${B.length > 1 ? 's' : ''}${n ? `, ${n} monde${s} construit${s}` : ''}`; $('vide').hidden = view !== 'home' || B.length > 0; $('ex').hidden = !demo;
  $('cab').hidden = N < 2 || view !== 'home'; $('cn').textContent = `Meuble ${S.cur + 1} sur ${N}`; $('jo').hidden = view !== 'home' || demo;
}
function meuble(i) { if (i < 0 || i >= S.cabs.length || i === S.cur) return; S.cur = i; sync(1); save(); entete() }
const ouest = id => S.cabs.findIndex(c => c.some(i => i.id === id)), va = id => { const c = ouest(id); if (c >= 0) meuble(c) };
const head = (t, u = '', im = '') => `<div class="hd">${im && `<img alt="" src="${im}">`}<div><h2>${t}</h2>${u ? `<p>${u}</p>` : ''}</div><button class="x" data-a="close" aria-label="Fermer"><svg viewBox="0 0 20 20"><path d="M4 4l12 12M16 4L4 16"/></svg></button></div>`;
const swatch = (a, i, on, c, n) => `<button class="sw" data-a="${a}" data-i="${i}" aria-pressed="${on}"><i style="background:${c}"></i>${n}</button>`;
function cut(im, q, w, h, cover) { const c = tmp(w, h), k = (cover ? Math.max : Math.min)(w / q.w, h / q.h); c.getContext('2d').drawImage(im, q.x, q.y, q.w, q.h, (w - q.w * k) / 2, (h - q.h * k) / 2, q.w * k, q.h * k); return c.toDataURL('image/webp', .9) }
const th = {}, thumb = n => th[n] ??= cut(A[SP[n].a], SP[n], 200, 200, 0), carte = (w, n = NP[w]) => th[`w${w}${n}`] ??= (() => { const q = SP[`${w}_${n}`]; return cut(A[q.a], {x: q.x + q.w * .03, y: q.y + q.h * .03, w: q.w * .94, h: q.h * .94}, 330, 440, 1) })();
const coverUrl = b => { if (b.cv && !b.c) { const e = couv(b.cv); if (e) return e.url; if (b.cv.startsWith('ol:')) return vignette(b.cv); b = {...b, c: teinte(b.t)} } if (b.k == null && !b.c) b = {...b, c: teinte(b.t)}; const it = {k: b.k, c: b.c, t: b.t, a: b.a, pg: b.pg, pose: 'face'}, n = nameOf(it), q = SP[n], key = n + (b.c || '') + b.t; return th[key] ??= b.c ? cut(custom(it), {x: 0, y: q.h * .05, w: q.w, h: q.h * .95}, 160, 240, 1) : cut(A[q.a], {...q, y: q.y + q.h * .05, h: q.h * .95}, 160, 240, 1) };
function deco() {
  $('sheet').innerHTML = head('Décorer') + `<div class="tabs" role="group" aria-label="Que changer">${[['bois', 'Bois'], ['mur', 'Mur'], ['objets', 'Objets']].map(([k, n]) => `<button data-a="tab" data-i="${k}" aria-pressed="${tab === k}">${n}</button>`).join('')}</div><div class="row">` +
    (tab === 'mur' ? WALLS.map((w, i) => swatch('wall', i, S.wall === i, w[1], w[0])).join('') : tab === 'bois' ? WOODS.map((w, i) => swatch('wood', i, S.wood === i, `linear-gradient(170deg,${w[2]},color-mix(in srgb,${w[2]},#000 28%))`, w[1])).join('') : Object.keys(OBJ).map(k => `<button class="sw" data-a="obj" data-i="${k}"><img alt="" src="${thumb(k)}">${OBJ[k][0]}</button>`).join('')) +
    `</div><p class="tip">${tab === 'objets' ? 'Touche un objet pour le poser, puis fais-le glisser où tu veux.' : 'Fais glisser un livre ou un objet pour le changer de place.'}</p>`;
}
const li = (b, a, i, r) => `<li><button data-a="${a}" data-i="${esc(String(i))}"><img alt="" src="${coverUrl(b)}"><span><b>${esc(b.t)}</b>${esc([b.a, b.pg && b.pg + ' pages'].filter(Boolean).join(', '))}</span><em>${r}</em></button></li>`;
const LOUPE = '<svg viewBox="0 0 20 20"><circle cx="9" cy="9" r="5.5"/><path d="M13 13l4 4"/></svg>'; let R = [], req, qt, dernier = '';
function add() {
  $('sheet').innerHTML = head('Ajouter un livre') + `<label class="find">${LOUPE}<input id="q" type="search" enterkeyhint="search" placeholder="Titre ou auteur" aria-label="Titre ou auteur" autocomplete="off" autocorrect="off"></label><div class="b"><button class="s" data-a="scan">Code-barres</button><button class="s" data-a="photo">Photo de couverture</button></div><p class="tip" id="st" role="status"></p><ul id="res"></ul><p class="tip">Titres et couvertures : <a href="https://openlibrary.org" target="_blank" rel="noopener">Open Library</a></p>`;
  $('q').value = dernier; $('q').oninput = e => { dernier = e.target.value; clearTimeout(qt); qt = setTimeout(() => lance(dernier), 450) }; $('q').onkeydown = e => { if (e.key === 'Enter') { clearTimeout(qt); lance(dernier); e.target.blur() } }; if (dernier) lance(dernier);
}
const deja = b => livres().some(i => b.ol && i.ol === b.ol);
const lr = (b, i) => li(b, deja(b) ? 'have' : 'put', i, deja(b) ? 'Déjà là' : 'Ajouter');
const amain = q => `<li><button data-a="mine" data-i="${esc(q)}"><span><b>Créer « ${esc(q)} »</b>Si ton livre n'est pas dans la liste</span><em>Créer</em></button></li>`;
async function lance(q) {
  q = q.trim(); req?.abort(); if (q.length < 2) { R = []; $('res').innerHTML = ''; $('st').textContent = ''; return } const c = req = new AbortController(), n = q.replace(/[\s-]/g, '').toUpperCase(); $('st').textContent = 'Recherche en cours';
  try { const l = isbnOk(n) ? [await parIsbn(n)].filter(Boolean) : await cherche(q, c.signal); if (c.signal.aborted || !$('res') || view !== 'add') return; R = l; $('st').textContent = l.length ? '' : 'Aucun livre trouvé'; $('res').innerHTML = l.map(lr).join('') + (isbnOk(n) ? '' : amain(q)); repare() }
  catch { if (c.signal.aborted || !$('res')) return; $('st').textContent = navigator.onLine ? 'Open Library ne répond pas. Réessaie dans un instant.' : 'Pas de connexion internet.'; $('res').innerHTML = isbnOk(n) ? '' : amain(q) }
}
function repare() { for (const m of $('sheet').querySelectorAll('li img[src^="http"]')) m.onerror = () => { m.onerror = null; const b = R[m.closest('button').dataset.i]; if (b) m.src = coverUrl({...b, cv: ''}) } }
const neuf = b => ({id: nid(), t: b.t, a: b.a || '', pg: b.pg || NOUV, ...(b.pg ? {} : {pgx: 1}), ...(b.ol && {ol: b.ol}), ...(b.cv ? {cv: b.cv} : {c: teinte(b.t)}), pose: 'dos', p: 0, le: Date.now()});
function pose1(b) { const it = neuf(b); if (!place(it)) return; dernier = ''; R = []; navigator.storage?.persist?.().catch(() => {}); go('home'); toast(`${b.t} est sur ton étagère`) }

// appareil photo : code-barres, ou couverture cadree
let cible = null, mode = 'code'; // livre dont on change la couverture
function ouvreCam(m, id) { mode = m; cible = id ?? null; go('cam', id) }
async function cam() {
  const code = mode === 'code';
  $('sheet').innerHTML = head(code ? 'Code-barres' : 'Photo de couverture', code ? 'Vise le code au dos du livre' : 'Remplis le cadre avec la couverture') + `<div class="vf ${mode}"><video id="v" playsinline muted></video><i></i></div><p class="tip" id="st" role="status"></p>` +
    (code ? `<form class="find" id="fi"><input id="is" inputmode="numeric" placeholder="Ou tape le numéro ISBN" aria-label="Numéro ISBN" autocomplete="off"><button class="s">Chercher</button></form>` : `<div class="b"><label class="s bt">Choisir une image<input id="fl" type="file" accept="image/*" hidden></label><button data-a="clic" id="sh" disabled>Prendre la photo</button></div>`);
  if (code) $('fi').onsubmit = e => { e.preventDefault(); const n = $('is').value.replace(/[\s-]/g, '').toUpperCase(); isbnOk(n) ? trouve(n) : $('st').textContent = 'Ce numéro n\'est pas un ISBN valide' };
  else $('fl').onchange = async e => { const f = e.target.files[0]; if (!f) return; try { const m = await createImageBitmap(f), k = Math.min(m.width / 2, m.height / 3); recu(decoupe(m, m.width, m.height, [(1 - 2 * k / m.width) / 2, (1 - 3 * k / m.height) / 2, 2 * k / m.width, 3 * k / m.height])) } catch { toast('Impossible de lire cette image') } };
  const v = $('v'); try { await camera(v) } catch (e) { if (v.isConnected) { v.parentNode.classList.add('off'); $('st').textContent = e.name === 'NotAllowedError' ? 'L\'appareil photo est bloqué. Autorise-le dans les réglages du navigateur.' : 'Appareil photo indisponible ici.' } return }
  if (!code) { if ($('sh')) $('sh').disabled = false; return } try { const n = await lisCode(v); if (n && v.isConnected) { tone(1200, .12, .06); navigator.vibrate?.(60); trouve(n) } } catch { if (v.isConnected) $('st').textContent = 'Le lecteur de code n\'a pas pu démarrer. Tape le numéro.' }
}
async function trouve(n) { coupe(); $('sheet').innerHTML = head('Code-barres', 'Numéro ' + n) + '<p class="tip" id="st" role="status">Recherche en cours</p><ul id="res"></ul>'; const u = $('res'); try { const b = await parIsbn(n); if (!u.isConnected) return; R = b ? [b] : []; $('st').textContent = b ? '' : 'Ce livre n\'est pas chez Open Library.'; u.innerHTML = b ? lr(b, 0) : ''; if (b) repare(); else u.insertAdjacentHTML('afterend', '<div class="b"><button class="s" data-a="add">Chercher par titre</button><button data-a="photo">Photo de couverture</button></div>') } catch { if (u.isConnected) { $('st').textContent = 'La recherche a échoué. Vérifie ta connexion.'; u.insertAdjacentHTML('afterend', `<div class="b"><button data-a="isbn" data-i="${n}">Réessayer</button></div>`) } } }
async function recu(c) { coupe(); try { const k = await garde(c); await charge(k); const it = cible != null && byId(cible); if (it) { couvre(it, k); go('fiche', it.id) } else { brouillon = {t: '', a: '', pg: 0, cv: k}; go('livre') } } catch { toast('La photo n\'a pas pu être enregistrée') } }
function couvre(it, k) { const old = it.cv; if (!refit(it, () => { it.cv = k; delete it.c })) return false; if (old && old !== k && old.startsWith('ph:') && !livres().some(i => i.cv === old)) oublie(old); return true }

// titre, auteur, pages : corriger ou creer
let brouillon = null;
function livre() {
  const it = sel != null ? byId(sel) : null, b = it ? info(it) : brouillon, ch = (id, n, v, x = '') => `<label class="ch">${n}<input id="${id}" value="${esc(String(v ?? ''))}" ${x}></label>`;
  $('sheet').innerHTML = head(it ? 'Modifier le livre' : 'Ton livre', '', coverUrl(b)) + `<form id="fm">${ch('ft', 'Titre', b.t, 'required maxlength="140" autocomplete="off"')}${ch('fa', 'Auteur', b.a, 'maxlength="100" autocomplete="off"')}<div class="du">${ch('fg', 'Nombre de pages', b.pg || '', 'inputmode="numeric" pattern="[0-9]{1,5}"')}${ch('fp', 'Page où tu en es', it ? b.p : 0, 'inputmode="numeric" pattern="[0-9]{1,5}"')}</div><div class="b">${it ? `<button type="button" class="s" data-a="couvs" data-i="${it.id}">Couverture</button>` : ''}<button>Enregistrer</button></div></form>`;
  $('fm').onsubmit = e => { e.preventDefault(); const t = $('ft').value.trim(), a = $('fa').value.trim(), g = clamp(parseInt($('fg').value) || 0, 0, 20000), p = parseInt($('fp').value) || 0; if (!t) return;
    if (it) { if (!refit(it, () => { if (it.k != null) return; it.t = t; it.a = a; it.pg = g || NOUV; g ? delete it.pgx : it.pgx = 1; if (p >= it.pg && it.p < it.pg) it.fin = Date.now(); it.p = clamp(p, 0, it.pg) })) return; save(); go('fiche', it.id) } else { const n = {...brouillon, t, a, pg: g}; const x = neuf(n); x.p = clamp(p, 0, x.pg); if (place(x)) { brouillon = null; dernier = ''; go('home'); toast(`${t} est sur ton étagère`) } } };
}
async function couvs() {
  const it = byId(sel); $('sheet').innerHTML = head('Choisir la couverture', esc(info(it).t)) + `<div class="b"><button class="s" data-a="photo" data-i="${it.id}">Prendre une photo</button></div><p class="tip" id="st" role="status">${it.ol ? 'Recherche des autres éditions' : ''}</p><div class="gr" id="gr"></div>`; if (!it.ol) return; const u = $('gr');
  try { const l = await editions(it.ol); if (!u.isConnected) return; $('st').textContent = l.length ? 'Touche celle qui ressemble à ton livre' : 'Pas d\'autre couverture trouvée'; u.innerHTML = l.map(e => `<button data-a="cv" data-i="${esc(e.cv)}" aria-pressed="${it.cv === e.cv}" aria-label="Couverture de ${esc(e.t)}"><img alt="" loading="lazy" src="${vignette(e.cv)}"></button>`).join(''); for (const m of u.querySelectorAll('img')) m.onerror = () => m.parentNode.remove() } catch { if (u.isConnected) $('st').textContent = 'Open Library ne répond pas. Réessaie dans un instant.' }
}
const rank = i => frac(i) >= 1 ? 2 : i.p ? 0 : 1, state = b => !b.p ? 'Commencer' : b.p < b.pg ? `Page ${b.p}` : 'Relire';
function choose() { const l = livres().sort((a, b) => rank(a) - rank(b) || (b.vu || b.le || 0) - (a.vu || a.le || 0)).slice(0, 8); $('sheet').innerHTML = head(l.length ? 'Que lis-tu ?' : 'Ajoute d\'abord un livre') + (l.length ? `<ul>${l.map(i => li(info(i), 'start', i.id, state(info(i)))).join('')}</ul><p class="tip">Tu peux aussi toucher n'importe quel livre de l'étagère.</p>` : '<div class="b"><button data-a="add">Ajouter un livre</button></div>') }
const worldRow = (it, a) => `<div class="mo">${WK.map(k => `<button data-a="${a}" data-i="${k}" aria-pressed="${worldOf(it) === k}"><img alt="" src="${carte(k)}"><b>${WORLDS[k]}</b></button>`).join('')}</div>`;
const avance = it => `<div class="pt" role="img" aria-label="${pieces(it)} pièces sur ${nb(it)}">${PIECES[worldOf(it)].map((_, i) => `<i class="${i < pieces(it) ? 'on' : ''}"></i>`).join('')}</div>`;
function fiche() {
  const it = byId(sel); if (it.o) { $('sheet').innerHTML = head(OBJ[it.o][0]) + `<div class="b"><button class="s" data-a="del">Retirer de l'étagère</button></div>`; return }
  const b = info(it), pc = Math.round(frac(it) * 100);
  $('sheet').innerHTML = head(esc(b.t), esc([b.a, (it.pgx ? 'environ ' : '') + b.pg + ' pages'].filter(Boolean).join(', ')), coverUrl(b)) + `<div class="pr"><i style="width:${pc}%"></i></div><p class="tip l">${pc >= 100 ? 'Terminé' : b.p ? `Page ${b.p}, ${pc} % du livre` : 'Pas encore commencé'}</p>` +
    `<div class="b m">${it.k == null ? `<button class="s" data-a="livre" data-i="${it.id}">Modifier</button>` : ''}${pc < 100 ? '<button class="s" data-a="lu">Déjà lu</button>' : ''}</div><h3>Sur l'étagère</h3><div class="tabs">${[['monde', 'Monde'], ['dos', 'Dos'], ['face', 'Face'], ['pile', 'Couché']].map(([k, n]) => `<button data-a="pose" data-i="${k}" aria-pressed="${it.pose === k}">${n}</button>`).join('')}</div>` +
    (it.pose === 'monde' ? `<h3>Son monde miniature : ${pl(pieces(it))} sur ${nb(it)}</h3>${worldRow(it, 'setw')}` : `<h3>Couleur de la reliure</h3><div class="cols">${TINT.map(c => `<button data-a="col" data-i="${c}" aria-label="Couleur ${c}" aria-pressed="${it.c === c}" style="background:${c}"></button>`).join('')}</div>${it.c && (it.k != null || it.cv) ? `<p class="tip l"><button class="s" data-a="col" data-i="">Remettre la couverture d'origine</button></p>` : ''}`) +
    `${S.cabs.length > 1 ? '<p class="tip l"><button class="s" data-a="autre">Mettre dans le meuble suivant</button></p>' : ''}<div class="b"><button class="s" data-a="del">Retirer</button><button data-a="start" data-i="${it.id}">Lire</button></div>`;
}
let gagne = null; // pieces posees par la seance qui vient de finir
function dive() {
  const it = byId(sel), b = info(it), a = pieces(it), n = nb(it), f = a === n, L = PIECES[worldOf(it)], g = gagne; gagne = null;
  $('sheet').innerHTML = head(g?.length ? (f ? 'Ton monde est terminé' : 'Ton monde a grandi') : WORLDS[worldOf(it)], g?.length ? `${pl(g.length)} en plus : ${esc(g.length > 3 ? g.slice(0, 2).join(', ') + ` et ${g.length - 2} autres` : g.join(', '))}` : `Le monde de ${esc(b.t)}`) + avance(it) +
    `<p class="tip l">${f ? 'Fais glisser le doigt sur l\'image pour regarder dedans.' : `${pl(a)} sur ${n}. Prochaine : <b>${L[a]}</b>, page ${pageDe(it, a + 1)}`}</p><div class="b"><button class="s" data-a="edit" data-i="${it.id}">Modifier</button>${f ? `<button data-a="replay" data-i="${it.id}">Revoir</button>` : `<button data-a="start" data-i="${it.id}">Continuer à lire</button>`}</div>`;
  near.open(it).then(() => { if (f && nPart(it) === near.n) near.look(it) });
}
function mondes() {
  const l = livres().filter(i => i.pose === 'monde' || (i.p > 0 && i.vu)).sort((a, b) => (b.vu || 0) - (a.vu || 0));
  $('sheet').innerHTML = head('Mes mondes', l.length ? 'Un monde par livre, construit page après page' : '') + (l.length ? `<div class="mo">${l.map(i => `<button data-a="ouvre" data-i="${i.id}"><img alt="" src="${carte(worldOf(i), nPart(i))}"><b>${esc(info(i).t)}</b><span>${fini(i) ? 'Terminé' : `${pieces(i)} sur ${nb(i)} pièces`}</span></button>`).join('')}</div>` : `${suite('rue')}<p class="ex">Chaque livre que tu lis construit son propre petit monde. Il grandit à chaque séance, et reste sur l'étagère à côté du livre.</p><div class="b"><button data-a="${livres().length ? 'choose' : 'add'}">${livres().length ? 'Commencer à lire' : 'Ajouter un livre'}</button></div>`);
}
const suite = w => `<div class="su" role="img" aria-label="Le monde au début, au milieu et à la fin du livre">${[[2, 'Page 1'], [BASE + 6, 'Au milieu'], [NP[w], 'À la fin']].map(([n, t]) => `<figure><img alt="" src="${carte(w, n)}"><figcaption>${t}</figcaption></figure>`).join('')}</div>`;
const DUREE = [15, 25, 45, 60, 0];
function prep() {
  const it = byId(sel), b = info(it), a = pieces(it), en = b.p > 0 && b.p < b.pg, w = worldOf(it);
  $('sheet').innerHTML = head(esc(b.t), en ? `Tu reprends à la page ${b.p}` : 'Ta lecture va construire un monde') +
    (en ? `<div class="su du2"><figure><img alt="" src="${carte(w, nPart(it))}"><figcaption>Maintenant</figcaption></figure><figure><img alt="" src="${carte(w)}"><figcaption>À la fin du livre</figcaption></figure></div>${avance(it)}<p class="tip l">Prochaine pièce : <b>${PIECES[w][a]}</b>, page ${pageDe(it, a + 1)}</p>`
      : `${worldRow(it, 'pickw')}<p class="ex">Choisis-le. Il se construit pièce par pièce au fil des pages, puis reste sur l'étagère à côté du livre.</p><p class="tip l"><button class="s lien" data-a="apercu">Voir comment il se construit</button></p>`) +
    `<h3>Durée de la séance</h3><div class="tabs">${DUREE.map(m => `<button data-a="min" data-i="${m}" aria-pressed="${S.min === m}">${m ? m + ' min' : 'Libre'}</button>`).join('')}</div><div class="b"><button data-a="begin" data-i="${it.id}">Commencer à lire</button></div>`;
}
let annT; function arrive(it, n) { // une piece vient d'etre posee
  if (view !== 'read' || !ses || n <= BASE) return; $('an').innerHTML = `<span>${ses.tl != null ? `Pièce ${n - BASE} sur ${nb(it)}` : 'Nouvelle pièce'}</span><b>${PIECES[worldOf(it)][n - BASE - 1]}</b>`; $('an').classList.add('on'); clearTimeout(annT); annT = setTimeout(() => $('an').classList.remove('on'), ses.tl != null ? 1500 : 6000); if (ses.tl == null) [659, 988].forEach((f, i) => tone(f, 1.6, .035, 'sine', i * .16));
}
const jour = t => { const d = new Date(t); d.setHours(12, 0, 0, 0); return Math.round(d / 864e5) }, duree = m => m < 60 ? `${m} min` : `${m / 60 | 0} h ${String(m % 60).padStart(2, '0')}`;
function journal() {
  const L = S.log, J = new Set(L.map(l => jour(l.d))), h = jour(Date.now()); let n = 0, k = J.has(h) ? h : h - 1; while (J.has(k)) { n++; k-- } const w = (new Date().getDay() + 6) % 7, sem = L.filter(l => jour(l.d) >= h - w), som = (l, c) => l.reduce((a, b) => a + b[c], 0), F = livres().filter(i => frac(i) >= 1).length;
  $('sheet').innerHTML = head('Journal de lecture') + `<div class="sem" role="img" aria-label="${new Set(sem.map(l => jour(l.d))).size} jours de lecture cette semaine">${['L', 'M', 'M', 'J', 'V', 'S', 'D'].map((d, i) => `<span class="${J.has(h - w + i) ? 'on' : ''}${i === w ? ' auj' : ''}">${d}</span>`).join('')}</div><dl>${[[duree(som(sem, 'm')), 'cette semaine'], [n, n > 1 ? 'jours de suite' : 'jour de suite'], [som(L, 'p'), 'pages lues'], [F, F > 1 ? 'livres finis' : 'livre fini']].map(([a, b]) => `<div><dt>${b}</dt><dd>${a}</dd></div>`).join('')}</dl>` +
    (L.length ? `<h3>Dernières séances</h3><ul class="lg">${L.slice(-8).reverse().map(l => `<li><b>${esc(l.t)}</b><span>${new Date(l.d).toLocaleDateString('fr-FR', {weekday: 'short', day: 'numeric', month: 'short'})}, ${duree(l.m)}, ${l.p} page${l.p > 1 ? 's' : ''}</span></li>`).join('')}</ul>` : '<p class="tip">Tes séances de lecture apparaîtront ici.</p>');
}
function paintRead() { const it = byId(ses.id); $('rt').textContent = info(it).t; $('ra').innerHTML = Object.keys(AMB).map(k => `<button data-a="amb" data-i="${k}" aria-pressed="${S.sound === k}">${AMB[k][0]}</button>`).join(''); $('read').classList.toggle('fast', ses.tl != null); $('an').classList.remove('on'); $('sp').textContent = ses.tl != null ? 'Fermer' : 'Terminer'; $('pp').hidden = ses.tl != null; $('pp').textContent = ses.run ? 'Pause' : 'Reprendre'; $('tm').textContent = mmss(aff()); count() }
function count() {
  if (!ses || view !== 'read') return; const it = byId(ses.id), N = nb(it), f = liveP(), e = etape(it, f), k = Math.floor(e + 1e-6); $('pb').hidden = ses.tl != null;
  if (ses.tl != null) { $('rn').textContent = ses.ap ? 'Voilà ce que ta lecture va construire' : 'Construit page après page'; return }
  if (k >= N) { $('rn').textContent = 'Toutes les pièces sont là'; $('pb').hidden = true; return } const r = Math.max(1, Math.ceil(pageDe(it, k + 1) - f * info(it).pg));
  $('rn').innerHTML = `Prochaine pièce : <b>${PIECES[worldOf(it)][k]}</b><br>dans environ ${pl(r, 'page')}`; $('pb').firstChild.style.width = clamp(1 - r / Math.max(1, pageDe(it, k + 1) - (k ? pageDe(it, k) : 0))) * 100 + '%';
}
// le temps suit l'horloge : il reste juste si le telephone se verrouille ou si la page se ferme
const MAXI = 4 * 3600, ecoule = () => Math.min(ses.total || MAXI, (ses.acc + (ses.run ? Date.now() - ses.t0 : 0)) / 1000), aff = () => ses.total ? Math.ceil(ses.total - ecoule()) : ecoule();
const allure = () => { const l = S.log.filter(x => x.m > 2).slice(-10), m = l.reduce((a, b) => a + b.m, 0); return m ? clamp(l.reduce((a, b) => a + b.p, 0) / m, .2, 4) : .8 }; // pages par minute
const note = () => { S.ses = ses && ses.tl == null ? {...ses} : null; save() };
let verrou; const eveil = async on => { try { if (on && !verrou && navigator.wakeLock) { verrou = await navigator.wakeLock.request('screen'); verrou.addEventListener('release', () => { verrou = null }); if (!ses) eveil(0) } else if (!on) { const v = verrou; verrou = null; await v?.release() } } catch {} };
const TL = 14, liveP = () => { const it = byId(ses.id), b = info(it), f = it.p >= b.pg ? 0 : it.p / b.pg; return ses.tl != null ? ses.from + (1 - ses.from) * clamp(ses.tl / TL) : clamp(f + ecoule() / 60 * allure() / b.pg) };
let finP = 0, finM = 0;
function end() { const it = byId(ses.id), b = info(it), deb = b.p >= b.pg ? 0 : b.p; finM = Math.max(1, Math.round(ecoule() / 60)); endP = Math.min(b.pg, deb + Math.max(1, Math.round(finM * allure()))); $('sheet').innerHTML = head('Belle séance', `${duree(finM)} avec ${esc(b.t)}`) + `<h3><label for="ep">Tu es à quelle page ?</label></h3><div class="step"><button class="s" data-a="pg" data-i="-1" aria-label="Une page de moins">−</button><input id="ep" inputmode="numeric" value="${endP}" autocomplete="off"><button class="s" data-a="pg" data-i="1" aria-label="Une page de plus">+</button></div><p class="tip">sur ${it.pgx ? 'environ ' : ''}${b.pg}, tu avais commencé à la page ${deb}</p><div class="b"><button class="s" data-a="fin">J'ai fini le livre</button><button data-a="ok">Enregistrer</button></div>`; $('ep').onfocus = e => e.target.select(); $('ep').oninput = e => { endP = clamp(parseInt(e.target.value) || 0, 0, b.pg) } }

const rang = (it, sh) => it.o ? 0 : S.items.some(i => i.sh === sh && !i.o) && used(sh) < .42 ? 0 : 1; // les livres se rangent d'abord a cote des autres
function place(it) {
  const w = widthOf(it), sh = [3, 2, 1, 0].filter(i => room4(i, w)).sort((a, b) => rang(it, a) - rang(it, b) || used(a) - used(b))[0];
  if (sh == null) { const o = S.cabs.findIndex((c, i) => { const m = S.cur; S.cur = i; const ok = [0, 1, 2, 3].some(n => room4(n, w)); S.cur = m; return ok && i > S.cur }); if (o >= 0) S.cur = o; else { S.cabs.push([]); S.cur = S.cabs.length - 1; setTimeout(() => toast('Étagère pleine : un nouveau meuble est arrivé'), 2700) } sync(1); return place(it) }
  const u = units(sh).sort((a, b) => a.x - b.x); let best = [-1, 0], e = -LIM; if (!it.o) { let g = -LIM; for (const a of [...u, {x: LIM, w: 0}]) { if (a.x - a.w / 2 - g >= w - 1e-6) { best = [9, g + w / 2]; break } g = a.x + a.w / 2 } } for (const a of [...u, {x: LIM, w: 0}]) { const d = a.x - a.w / 2 - e; if (d > best[0]) best = [d, e + d / 2]; e = a.x + a.w / 2 }
  it.sh = sh; it.x = best[1]; S.items.push(it); pos.set(it.id, {x: it.x, z: sh * SPC + .16}); sync(); setTimeout(thud, still ? 0 : 280); save(); return true;
}
function installe(it) { // le monde prend place a cote du livre, dans un autre meuble s'il le faut
  if (it.pose === 'monde') return true; const pose = () => { it.pose = 'monde'; delete it.stk }, w = {...it, pose: 'monde'}; if (used(it.sh) - (it.stk ? 0 : widthOf(it)) + widthOf(w) <= LIM * 2 || [0, 1, 2, 3].some(i => room4(i, widthOf(w)))) return refit(it, pose);
  S.items = S.items.filter(i => i !== it); pose(); return place(it);
}
function repare2() { // etageres enregistrees avant que le livre reste a cote de son monde
  const m = S.cur; for (let c = 0, n = S.cabs.length; c < n; c++) { S.cur = c; for (let h = 0; h < 4; h++) while (used(h) > LIM * 2 + 1e-6) { const it = S.items.filter(i => i.sh === h).at(-1); S.items = S.items.filter(i => i !== it); delete it.stk; const w = widthOf(it), t = [3, 2, 1, 0].find(i => room4(i, w)); if (t != null) { it.sh = t; S.items.push(it) } else { it.sh = 3; const k = S.cabs.findIndex((x, i) => i > c && i >= n && [3, 2, 1, 0].some(j => { S.cur = i; const ok = room4(j, w); S.cur = c; if (ok) it.sh = j; return ok })); k >= 0 ? S.cabs[k].push(it) : S.cabs.push([it]) } } } S.cur = m;
}
const nid = () => Math.max(0, ...tous().map(i => i.id)) + 1, keep = f => { const y = $('sheet').scrollTop; f(); $('sheet').scrollTop = y };
function refit(it, change) { // change la pose ou la taille d'un livre en lui trouvant une place
  const old = structuredClone(S.items), from = it.sh; change(); if (used(it.sh) > LIM * 2) { it.sh = -1; const w = widthOf(it), to = [0, 1, 2, 3].filter(i => room4(i, w)).sort((a, b) => Math.abs(a - from) - Math.abs(b - from))[0]; if (to == null) { S.items = old; sync(); toast('Pas assez de place : retire ou couche quelques livres'); return false } it.sh = to; toast('Déplacé là où il y a de la place') } sync(); save(); return true;
}
const act = {
  close() { if (view === 'end') return act.ok(); if (view === 'livre' && sel == null && brouillon?.cv) { oublie(brouillon.cv); brouillon = null } go(['couvs', 'livre'].includes(view) && sel != null ? 'fiche' : 'home', ['couvs', 'livre'].includes(view) ? sel : null) }, journal() { go('journal') }, mondes() { go('mondes') }, ouvre(i) { va(+i); const it = byId(+i); if (it.pose !== 'monde' && !installe(it)) return; go('dive', it.id) },
  async apercu() { const id = sel; await act.begin(id, 0); if (!ses) return; ses.from = 0; ses.tl = 0; ses.ap = 1; paintRead() }, cab(i) { meuble(S.cur + +i) }, livre(i) { go('livre', +i) }, couvs(i) { go('couvs', +i) },
  exemple() { demo = true; S = pret(structuredClone(EX)); sync(1); paintBg(); go('home') }, quitte() { location.reload() }, isbn(n) { trouve(n) },
  lu() { const it = byId(sel); it.p = info(it).pg; it.fin = Date.now(); save(); wake(); entete(); keep(fiche) }, min(i) { S.min = +i; save(); keep(prep) },
  cv(k) { const it = byId(sel); if (couvre(it, k)) go('fiche', it.id) }, async clic() { const v = $('v'); if (!v?.videoWidth) return; const q = v.getBoundingClientRect(), z = Math.max(q.width / v.videoWidth, q.height / v.videoHeight), h = q.height * .92, w = h * 2 / 3; tone(900, .08, .05); await recu(decoupe(v, v.videoWidth, v.videoHeight, [.5 - w / z / v.videoWidth / 2, .5 - h / z / v.videoHeight / 2, w / z / v.videoWidth, h / z / v.videoHeight])) },
  autre() { const it = byId(sel), n = (S.cur + 1) % S.cabs.length, m = S.cur; S.items = S.items.filter(i => i !== it); delete it.stk; S.cur = n; const ok = [0, 1, 2, 3].some(s => room4(s, widthOf(it))); if (!ok) { S.cur = m; S.items.push(it); it.sh = clamp(it.sh, 0, 3); sync(1); toast('Le meuble suivant est plein'); return } sync(1); place(it); go('home') }, deco() { go('deco') }, add() { go('add') }, choose() { go('choose') },
  tab(i) { tab = i; deco() }, wall(i) { S.wall = +i; paintBg(); keep(deco); save() }, wood(i) { S.wood = +i; paintBg(); keep(deco); save() },
  obj(i) { if (place({id: nid(), o: i})) toast(`${OBJ[i][0]} : fais glisser pour déplacer`) }, have() { toast('Ce livre est déjà sur ton étagère') },
  put(i) { pose1(R[i]) }, mine(t) { brouillon = {t, a: '', pg: 0}; go('livre') }, scan() { ouvreCam('code') }, photo(i) { ouvreCam('photo', i ? +i : null) },
  pose(i) { const it = byId(sel); if (it.pose === i) return; refit(it, () => { it.pose = i; delete it.stk }); keep(fiche) }, setw(i) { byId(sel).w = i; wake(); keep(fiche); save() }, pickw(i) { byId(sel).w = i; wake(); keep(prep); save() },
  col(i) { const it = byId(sel); refit(it, () => { if (i) it.c = i; else delete it.c }); keep(fiche) },
  del() { const it = byId(sel), n = it.o ? OBJ[it.o][0] : info(it).t; S.items = S.items.filter(i => i !== it); if (it.cv?.startsWith('ph:') && !livres().some(i => i.cv === it.cv)) oublie(it.cv); if (!S.items.length && S.cabs.length > 1) { S.cabs.splice(S.cur, 1); S.cur = Math.max(0, S.cur - 1); sync(1) } sync(); save(); go('home'); toast(`${n} : retiré de l'étagère`) },
  edit(i) { go('fiche', +i) }, start(i) { va(+i); go('prep', +i) },
  async begin(i, from) { const it = byId(+i); if (!it) return go('home'); ses = {id: it.id, acc: 0, t0: Date.now(), total: (S.min ?? 25) * 60, run: true}; if (from == null) { note(); eveil(1) } go('read'); ambience(S.sound); noise(.3, .06, 2400); await near.open(it, from ?? liveP()); count() },
  async replay(i) { await act.begin(i, 0); if (!ses) return; ses.from = 0; ses.tl = 0; ses.run = true; paintRead() },
  amb(i) { S.sound = i; ambience(ses.run && i); paintRead(); save() }, pause() { if (ses.run) ses.acc += Date.now() - ses.t0; ses.t0 = Date.now(); ses.run = !ses.run; note(); eveil(ses.run); ambience(ses.run && S.sound); paintRead() },
  stop() { if (ses.tl != null) { ambience(); const id = ses.id, ap = ses.ap; ses = null; return go(ap ? 'prep' : 'dive', id) } if (ses.run) ses.acc += Date.now() - ses.t0; ses.run = false; note(); eveil(0); ambience(); [523, 659, 784].forEach((f, i) => tone(f, 1.4, .05, 'sine', i * .14)); navigator.vibrate?.([80, 60, 80]); go('end') },
  done(p) {
    const it = byId(ses.id), b = info(it), relu = b.p >= b.pg, deb = relu ? 0 : b.p, vu = deb / b.pg, av = relu ? nb(it) : pieces(it); if (p >= b.pg) { [523, 659, 784, 1047].forEach((f, i) => tone(f, 1.8, .05, 'sine', i * .15)); it.fin = Date.now() }
    S.log.push({d: Date.now(), id: it.id, t: b.t, m: finM, p: Math.max(0, p - deb)}); it.vu = Date.now(); if (!relu) it.p = p; ses = null; S.ses = null; installe(it); save(); wake(); gagne = PIECES[worldOf(it)].slice(av, pieces(it)); go('dive', it.id); if (!relu && nPart(it) > nPart(it, vu)) near.open(it, vu).then(() => { near.set(frac(it)); if (frac(it) >= 1) setTimeout(() => { if (view === 'dive' && sel === it.id) near.look(it) }, 1500) })
  },
  pg(i) { endP = clamp(endP + +i, 0, info(byId(ses.id)).pg); $('ep').value = endP }, fin() { act.done(info(byId(ses.id)).pg) }, ok() { act.done(endP) }
};
document.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b) { au(); act[b.dataset.a](b.dataset.i) } });
addEventListener('keydown', e => { if (e.key === 'Escape' && view !== 'home' && view !== 'read') act.close() });
let last = 0; setInterval(() => { const n = performance.now(), dt = Math.min(1.5, (n - last) / 1000); last = n; if (!ses || view !== 'read' || !ses.run) return; if (ses.tl != null) { if (near.n < nPart(byId(ses.id), liveP()) - 1) return; ses.tl += dt; near.set(liveP()); count(); if (ses.tl > TL + 1.1) act.stop(); return } $('tm').textContent = mmss(aff()); near.set(liveP(), 1); count(); if (ecoule() >= (ses.total || MAXI)) act.stop() }, 250);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && ses?.run && ses.tl == null) eveil(1) });

// ---------------------------------------------------------------- doigt : toucher et deplacer
let dr = null; const loc = e => { const r = cv.getBoundingClientRect(), a = app.getBoundingClientRect(); return [e.clientX - a.left, e.clientY - a.top] };
const boxOf = it => { const p = pos.get(it.id), q = SP[nameOf(it)], r = s / PX; const m = it.pose === 'monde' ? moitie(it)[0] : 0; return [X0 + (p.x + m) * s + q.ox * r - 2 * m * s, Y0 - p.z * CT * s + q.oy * r, q.w * r + 2 * m * s, q.h * r] };
function hit(x, y) { let b, d = 14; for (const it of S.items) { const [u, v, w, h] = boxOf(it), hh = it.o === 'lierre' ? Math.min(h, .16 * s) : h, dx = Math.max(u - x, 0, x - u - w), dy = Math.max(v - y, 0, y - v - hh), q = dx + dy + (w > 60 ? .5 : 0); if (q < d) { d = q; b = it } } return b }
cv.addEventListener('pointerdown', e => { if (dr || !['home', 'deco', 'fiche'].includes(view)) return; const [x, y] = loc(e), it = hit(x, y); cv.setPointerCapture(e.pointerId); const p = it && pos.get(it.id); dr = {id: e.pointerId, x, y, it, ox: it && x - (X0 + p.x * s), oy: it && y - (Y0 - p.z * CT * s)} });
cv.addEventListener('pointermove', e => {
  if (!dr || e.pointerId !== dr.id || !dr.it) return; const [x, y] = loc(e); if (!dr.mv) { if (Math.hypot(x - dr.x, y - dr.y) < 8) return; au(); dr.mv = 1; dr.base = structuredClone(S.items); if (view === 'home') $('home').classList.add('dim') }
  const it = dr.it, p = pos.get(it.id); p.x = clamp((x - dr.ox - X0) / s, -.36, .36); p.z = (Y0 - (y - dr.oy)) / s / CT + .012;
  for (const b of dr.base) { const o = byId(b.id); o.x = b.x; o.sh = b.sh; b.stk ? o.stk = b.stk : delete o.stk } it.sh = -1; delete it.stk; const sh = clamp(Math.round((p.z - .02) / SPC), 0, 3), can = it.pose === 'pile' || TOP[it.o];
  const t = can && S.items.find(o => o !== it && o.sh === sh && o.pose === 'pile' && Math.abs(o.x - p.x) < .1), pl = t && pileOf(t), top = pl?.at(-1);
  if (t && pileH(pl) + (it.o ? 0 : thick(it)) < (pl.some(o => o.o) || it.o ? .19 : .24) && !(it.o && top.o)) { t.stk ||= t.id; it.stk = t.stk; it.sh = sh; it.x = t.x; const L = S.items.filter(o => o !== it), j = top.o ? L.indexOf(top) : L.lastIndexOf(top) + 1; L.splice(j, 0, it); S.items = L; dr.ok = 1 }
  else if (room4(sh, widthOf(it))) { it.sh = sh; it.x = p.x; dr.ok = 1 } else { const b = dr.base.find(b => b.id === it.id); it.sh = b.sh; it.x = b.x; if (b.stk) it.stk = b.stk; dr.ok = 0 }
  for (let i = 0; i < 4; i++) settle(i); wake();
});
const up = e => { if (!dr || e.pointerId !== dr.id) return; const d = dr; dr = null; $('home').classList.remove('dim'); if (d.mv) { sync(); save(); thud(); if (!d.ok) toast('Cette étagère est pleine'); if (view === 'fiche') go('home'); return } if (!d.it) { const [x, y] = loc(e); if (view !== 'home') go('home'); else if (Math.abs(x - d.x) > 60 && Math.abs(x - d.x) > 2 * Math.abs(y - d.y)) meuble(S.cur + (x < d.x ? 1 : -1)); return } if (e.type === 'pointercancel') return; d.it.pose === 'monde' ? go('dive', d.it.id) : go('fiche', d.it.id) };
cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
{ const n = $('n'); let q = null; n.addEventListener('pointerdown', e => { q = e.clientX; n.setPointerCapture(e.pointerId) }); n.addEventListener('pointermove', e => { if (q == null) return; near.turn((e.clientX - q) / W * 2.4); q = e.clientX }); for (const t of ['pointerup', 'pointercancel']) n.addEventListener(t, () => { q = null; near.rest() }) }

try { await Promise.race([Promise.all([document.fonts.load("400 40px 'Libre Caslon Text'", 'éà'), document.fonts.load('600 16px Figtree')]), new Promise(r => setTimeout(r, 2500))]) } catch {}
repare2(); sync(1); size(); new ResizeObserver(() => { if (app.clientWidth !== W || app.clientHeight !== H) { size(); paintBg() } }).observe(app);
await paintBg(); if (S.ses && byId(S.ses.id)) { ses = {...S.ses}; if (!ses.run || ecoule() >= (ses.total || MAXI)) { if (ses.run) { ses.acc = (ses.total || MAXI) * 1000; ses.run = false } go(ses.total && ecoule() >= ses.total || !ses.total && ecoule() >= MAXI ? 'end' : 'read') } else { go('read'); eveil(1) } if (view === 'read') near.open(byId(ses.id), liveP()).then(count) } else go('home'); requestAnimationFrame(() => document.body.classList.add('ready'));
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('./sw.js').catch(() => {});
window.maquette = {get S() { return S }, near, go, act, boxOf, nPart, pieces, get ses() { return ses }, get view() { return view }};
