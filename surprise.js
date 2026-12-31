// ---------------------------------------------------------------- livre surprise : offrir un livre emballe, le deballer
// tout tient dans le lien (apres le #, donc jamais envoye a un serveur)
import {cherche, charge} from './livres.js';
import {au, noise, tone} from './sons.js';

const KRAFT = '#b98a5a', $ = i => document.getElementById(i);
const net = (s, n) => typeof s === 'string' ? s.replace(/\s+/g, ' ').trim().slice(0, n) : '';
const code = o => btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(o)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
function valide(o) { // un lien peut venir de n'importe qui : on ne garde que ce qu'on attend
  const t = net(o?.t, 140); if (!t) return null; const pg = Number.isFinite(o.pg) ? Math.max(0, Math.min(20000, Math.round(o.pg))) : 0;
  return {n: net(o.n, 40), f: net(o.f, 30), i: (Array.isArray(o.i) ? o.i : []).map(x => net(x, 60)).filter(Boolean).slice(0, 3), t, a: net(o.a, 100), pg, ...(/^ol:\d+$/.test(o.cv) && {cv: o.cv}), ...(/^\/works\/\w+$/.test(o.ol) && {ol: o.ol})};
}
export function decode(h) { const m = /^#cadeau=([\w-]+)$/.exec(h); if (!m) return h.startsWith('#cadeau') ? null : undefined; try { return valide(JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(m[1].replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0))))) } catch { return null } }

// ---------------------------------------------------------------- papier kraft et ficelle dessines
const alea = n => () => (n = n * 16807 % 2147483647) / 2147483647;
function papier(c) {
  const x = c.getContext('2d'), w = c.width, h = c.height, r = alea(7), u = w / 300; let l = x.createLinearGradient(0, 0, w, h); l.addColorStop(0, '#cda478'); l.addColorStop(.5, '#bd8f5f'); l.addColorStop(1, '#a87a4b'); x.fillStyle = l; x.fillRect(0, 0, w, h);
  for (let i = 0; i < 2600; i++) { x.strokeStyle = r() < .5 ? `rgba(80,48,20,${r() * .13})` : `rgba(255,232,200,${r() * .13})`; x.lineWidth = u * (.4 + r() * .7); const a = r() * w, b = r() * h, k = (4 + r() * 16) * u, t = (r() - .5) * .5; x.beginPath(); x.moveTo(a, b); x.lineTo(a + k * Math.sin(t), b + k * Math.cos(t)); x.stroke() }
  const pli = (a, b, c1, d, o) => { for (const [e, col] of [[0, `rgba(60,34,12,${o})`], [1.4 * u, `rgba(255,240,214,${o * .9})`]]) { x.strokeStyle = col; x.lineWidth = 1.3 * u; x.beginPath(); x.moveTo(a, b + e); x.lineTo(c1, d + e); x.stroke() } };
  for (const [y0, y1] of [[0, 34 * u], [h, h - 34 * u]]) { x.fillStyle = y0 ? 'rgba(40,20,5,.13)' : 'rgba(255,244,224,.13)'; x.beginPath(); x.moveTo(0, y0); x.lineTo(w, y0); x.lineTo(w - 36 * u, y1); x.lineTo(36 * u, y1); x.fill(); pli(36 * u, y1, w - 36 * u, y1, .3); pli(0, y0, 36 * u, y1, .25); pli(w, y0, w - 36 * u, y1, .25) }
  for (let i = 0; i < 7; i++) { const a = r() * w, b = (.15 + r() * .7) * h; pli(a, b, a + (r() - .5) * 120 * u, b + (r() - .5) * 60 * u, .09) }
  l = x.createLinearGradient(0, 0, w, 0); l.addColorStop(0, 'rgba(40,20,5,.35)'); l.addColorStop(.05, 'rgba(40,20,5,0)'); l.addColorStop(.95, 'rgba(40,20,5,0)'); l.addColorStop(1, 'rgba(40,20,5,.3)'); x.fillStyle = l; x.fillRect(0, 0, w, h);
}
function ficelle(c) {
  const x = c.getContext('2d'), w = c.width, h = c.height, u = w / 300, X = w / 2, Y = h * .3; x.lineCap = 'round';
  const P = new Path2D(`M${X} 0V${h}M0 ${Y}H${w}`), N = new Path2D(); for (const [q, p] of [[-1, 1], [1, .94]]) { N.moveTo(X, Y); N.bezierCurveTo(X + q * 34 * u, Y - 62 * u * p, X + q * 104 * u, Y - 40 * u, X, Y); N.moveTo(X, Y); N.quadraticCurveTo(X + q * 14 * u, Y + 34 * u, X + q * 40 * u * p, Y + 58 * u) }
  for (const p of [P, N]) { x.save(); x.shadowColor = 'rgba(40,18,4,.6)'; x.shadowBlur = 5 * u; x.shadowOffsetY = 3 * u; x.strokeStyle = '#d9c39c'; x.lineWidth = 4.6 * u; x.stroke(p); x.restore(); x.setLineDash([1.1 * u, 2.3 * u]); x.lineCap = 'butt'; x.strokeStyle = 'rgba(112,78,40,.38)'; x.lineWidth = 4.2 * u; x.stroke(p); x.setLineDash([]); x.lineCap = 'round'; x.strokeStyle = 'rgba(255,248,228,.5)'; x.lineWidth = 1.2 * u; x.stroke(p) }
  x.fillStyle = '#d9c39c'; x.beginPath(); x.ellipse(X, Y, 8 * u, 6.5 * u, 0, 0, 7); x.fill(); x.strokeStyle = 'rgba(112,78,40,.6)'; x.lineWidth = u; x.stroke();
}

export function installe({app, etat, sel, go, act, PAGE, head, li, esc, norm, livres, info, coverUrl, neuf, place, byId, retire, toast, save, still}) {
  const box = document.createElement('section'); box.id = 'cadeau'; app.insertBefore(box, $('toast'));
  let G = null, R = [], qt, req, choix = null, envoi = null; // G : cadeau ouvert {g, it, essai, nu}
  const eti = l => l.length ? `<ul class="eti">${l.map(i => `<li>${esc(i)}</li>`).join('')}</ul>` : '';
  const secours = (u, L) => { for (const m of u.querySelectorAll('li img[src^="http"]')) m.onerror = () => { m.onerror = null; const b = L[m.closest('button').dataset.i]; if (b) m.src = coverUrl({...b, cv: ''}) } };

  // ---- choisir le livre
  PAGE.offrir = () => {
    const l = livres().slice().sort((a, b) => (b.fin || b.le || 0) - (a.fin || a.le || 0)).slice(0, 30);
    $('sheet').innerHTML = head('Offrir un livre surprise', 'Ton ami le recevra emballé, avec trois indices.') + `<label class="find"><input id="oq" type="search" enterkeyhint="search" placeholder="Chercher un livre à offrir" aria-label="Chercher un livre à offrir" autocomplete="off" autocorrect="off"></label><p class="tip" id="os" role="status"></p><ul id="or"></ul>` + (l.length ? `<div id="om"><h3>Ou dans ta bibliothèque</h3><ul>${l.map(i => li(info(i), 'emballe', i.id, 'Emballer')).join('')}</ul></div>` : '');
    const q = $('oq'); q.oninput = () => { clearTimeout(qt); qt = setTimeout(() => lance(q.value), 450) }; q.onkeydown = e => { if (e.key === 'Enter') { clearTimeout(qt); lance(q.value); q.blur() } };
  };
  async function lance(q) {
    req?.abort(); q = q.trim(); const u = $('or'), s = $('os'); if (!u) return; if ($('om')) $('om').hidden = q.length > 1; if (q.length < 2) { u.innerHTML = s.textContent = ''; return }
    const c = req = new AbortController(); s.textContent = 'Recherche en cours';
    try { const l = await cherche(q, c.signal); if (c.signal.aborted || !u.isConnected) return; R = l; s.textContent = l.length ? '' : 'Aucun livre trouvé'; u.innerHTML = l.map((b, i) => li(b, 'emballeR', i, 'Emballer')).join(''); secours(u, l) } catch { if (!c.signal.aborted && u.isConnected) { u.innerHTML = ''; s.textContent = navigator.onLine ? 'Open Library ne répond pas. Réessaie dans un instant.' : 'Pas de connexion internet.' } }
  }
  const prend = b => { choix = {t: b.t, a: b.a || '', pg: b.pg || 0, cv: b.cv, ol: b.ol}; envoi = null; go('emballe') };
  act.offrir = () => go('offrir'); act.emballe = i => { const it = byId(+i) || livres().find(o => o.id === +i); if (it) prend({...info(it), ol: it.ol, pg: it.pgx ? 0 : info(it).pg}) }; act.emballeR = i => prend(R[i]);

  // ---- ecrire les indices
  PAGE.emballe = () => {
    if (!choix) return go('offrir'); const v = envoi?.i || [], ex = ['Un lieu, par exemple une île', 'Une ambiance, par exemple à lire la nuit', 'Pourquoi ce livre lui plaira'];
    $('sheet').innerHTML = head('Trois indices', 'Sans dire le titre de ' + esc(choix.t), coverUrl(choix)) + `<form id="ef">${ex.map((p, i) => `<label class="ch">Indice ${i + 1}<input id="e${i}" value="${esc(v[i] || '')}" placeholder="${p}" maxlength="60" required autocomplete="off"></label>`).join('')}<label class="ch">Ton prénom<input id="en" value="${esc(etat().nom || '')}" maxlength="30" required autocomplete="given-name"></label><div class="b"><button>Emballer</button></div></form>`;
    const im = $('sheet').querySelector('.hd>img'); if (im) im.onerror = () => { im.onerror = null; im.src = coverUrl({...choix, cv: ''}) };
    $('ef').onsubmit = e => {
      e.preventDefault(); const i = [0, 1, 2].map(k => net($('e' + k).value, 60)), f = net($('en').value, 30); if (!f || i.some(x => !x)) return toast('Remplis les trois indices et ton prénom');
      const t = norm(choix.t); if (t.length > 3 && i.some(x => norm(x).includes(t))) return toast('Un des indices contient le titre');
      etat().nom = f; save(); envoi = valide({...choix, n: crypto.randomUUID().slice(0, 8), f, i}); noise(.35, .07, 1800); go('envoi');
    };
  };

  // ---- envoyer le lien
  const lien = () => location.origin + location.pathname + '#cadeau=' + code(envoi);
  PAGE.envoi = () => {
    if (!envoi) return go('offrir'); $('sheet').innerHTML = head('C\'est emballé', 'Il ne reste qu\'à l\'envoyer.') + `<div class="env"><canvas width="312" height="468"></canvas>${eti(envoi.i)}</div><div class="b"><button class="s" data-a="copieC">Copier le lien</button><button data-a="envoieC">Envoyer</button></div><p class="tip"><button data-a="essaiC">Voir ce que ton ami recevra</button></p>`;
    const c = $('sheet').querySelector('canvas'); papier(c); ficelle(c);
  };
  act.copieC = async () => { try { await navigator.clipboard.writeText(lien()); toast('Lien copié') } catch { prompt('Copie ce lien', lien()) } };
  act.envoieC = async () => { if (!navigator.share) return act.copieC(); try { await navigator.share({text: 'Je t\'ai emballé un livre. Lis les indices, puis déchire le papier.', url: lien()}) } catch (e) { if (e.name !== 'AbortError') act.copieC() } };
  act.essaiC = () => { G = {g: envoi, essai: true}; go('cadeau') };

  // ---- deballer
  const CX = 14, CY = 21; let vu, pa, der, son = 0, coin = 0;
  PAGE.cadeau = () => {
    if (!G) return go('home'); const {g} = G; G.nu = false; vu = new Set(); der = null;
    box.innerHTML = `<div><h2 id="gt" tabindex="-1">${g.f ? esc(g.f) + ' t\'a emballé un livre' : 'Un livre emballé pour toi'}</h2><p class="su" id="gs">Lis les indices, puis déchire le papier</p></div><div id="ob"><div id="bx"><img alt="" draggable="false"><canvas class="pa"></canvas><canvas class="fi"></canvas></div>${eti(g.i)}</div><div class="b" id="gb"><button class="s" data-a="plusTard">${G.essai ? 'Retour' : 'Plus tard'}</button><button data-a="dechire">Tout déchirer</button></div>`;
    const b = $('bx'), k = Math.min(devicePixelRatio || 1, 2), w = Math.round(b.clientWidth * k), h = Math.round(b.clientHeight * k); pa = b.querySelector('.pa'); for (const c of b.querySelectorAll('canvas')) { c.width = w; c.height = h } papier(pa); ficelle(b.querySelector('.fi'));
    const im = b.querySelector('img'), nue = () => { im.onerror = null; im.src = coverUrl({...g, cv: ''}) }, moi = G; im.onload = () => b.classList.add('pr'); 
    if (g.cv) { im.onerror = nue; Promise.race([charge(g.cv).catch(() => null), new Promise(r => setTimeout(r, 6000))]).then(e => { if (G !== moi || !im.isConnected) return; e?.url ? im.src = e.url : nue() }) } else nue();
    b.onpointerdown = e => { if (G.nu) return; au(); b.setPointerCapture(e.pointerId); der = ou(e) }; b.onpointermove = e => { if (!der || G.nu) return; const p = ou(e); if (Math.hypot(p[0] - der[0], p[1] - der[1]) < 7) return; dechire(der, p); der = p }; b.onpointerup = b.onpointercancel = () => { der = null };
    setTimeout(() => $('gt')?.focus({preventScroll: true}), 0);
  };
  const ou = e => { const r = $('bx').getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top] };
  function trait(x, a, b, l, j) { // bande aux bords irreguliers
    const d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, u = [(b[0] - a[0]) / d, (b[1] - a[1]) / d], n = Math.max(3, Math.ceil(d / 6)), P = [], Q = []; for (let i = 0; i <= n; i++) { const t = -l * .35 + (d + l * .7) * i / n, e = l / 2 * (i === 0 || i === n ? .55 : 1); P.push([a[0] + u[0] * t - u[1] * (e + j[i % j.length]), a[1] + u[1] * t + u[0] * (e + j[i % j.length])]); Q.unshift([a[0] + u[0] * t + u[1] * (e + j[(i + 5) % j.length]), a[1] + u[1] * t - u[0] * (e + j[(i + 5) % j.length])]) }
    x.beginPath(); [...P, ...Q].forEach((p, i) => i ? x.lineTo(...p) : x.moveTo(...p)); x.closePath(); x.fill();
  }
  function dechire(a, b, muet) {
    const e = $('bx'), W = e.clientWidth, H = e.clientHeight, x = pa.getContext('2d'), l = W * .25, j = Array.from({length: 11}, () => (Math.random() - .5) * W * .05); x.setTransform(pa.width / W, 0, 0, pa.height / H, 0, 0);
    e.querySelector('.fi').classList.add('t'); x.globalCompositeOperation = 'source-atop'; x.fillStyle = '#efdfc6'; trait(x, a, b, l + W * .035, j.map(v => v * 1.3)); x.globalCompositeOperation = 'destination-out'; trait(x, a, b, l, j);
    const d = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.ceil(d / 8)); for (let i = 0; i <= n; i++) { const p = [a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n]; for (let u = 0; u < CX; u++) for (let v = 0; v < CY; v++) if (Math.hypot((u + .5) * W / CX - p[0], (v + .5) * H / CY - p[1]) < l / 2) vu.add(u * CY + v) }
    const t = performance.now(); if (t - son > 90) { son = t; noise(.12, .09, 2200 + Math.random() * 1800); if (!muet) navigator.vibrate?.(8) } if (!still && t - coin > 60) { coin = t; const m = document.createElement('i'), z = W * (.06 + Math.random() * .1); m.className = 'mc'; m.style.cssText = `left:${b[0] - z / 2}px;top:${b[1] - z / 2}px;width:${z}px;height:${z * .8}px;--dx:${(Math.random() - .5) * 160}px;--r:${(Math.random() - .5) * 700}deg`; e.append(m); m.onanimationend = () => m.remove() }
    if (vu.size > CX * CY * .55) devoile();
  }
  function devoile() {
    if (G.nu) return; G.nu = true; der = null; const {g} = G; $('bx').classList.add('nu'); $('bx').querySelector('.fi').classList.add('t'); $('bx').querySelector('img').alt = 'Couverture de ' + g.t; [523, 659, 784, 1047].forEach((f, i) => tone(f, 1.5, .05, 'sine', .15 + i * .12)); navigator.vibrate?.([30, 40, 60]);
    $('gt').textContent = g.t; $('gs').textContent = [g.a, g.f && `choisi par ${g.f}`].filter(Boolean).join(', '); $('gb').innerHTML = G.essai ? '<button class="s" data-a="plusTard">Retour</button><button data-a="envoieC">Envoyer</button>' : '<button data-a="rangeC">Ranger sur mon étagère</button>';
  }
  act.dechire = () => {
    if (!G || G.nu) return; if (still) return devoile(); const e = $('bx'), W = e.clientWidth, H = e.clientHeight, moi = G, P = [[-.05, .1], [1.05, .22], [-.05, .4], [1.05, .55], [-.05, .74], [1.05, .9]], t0 = performance.now(), pt = q => { const i = Math.min(P.length - 2, q | 0), k = q - i; return [(P[i][0] + (P[i + 1][0] - P[i][0]) * k) * W, (P[i][1] + (P[i + 1][1] - P[i][1]) * k) * H] }; let a = pt(0);
    const pas = t => { if (G !== moi || G.nu || !e.isConnected) return; const q = Math.min(P.length - 1, Math.max(0, t - t0) / 260), b = pt(q); if (Math.hypot(b[0] - a[0], b[1] - a[1]) > 5) { dechire(a, b, 1); a = b } q >= P.length - 1 ? devoile() : requestAnimationFrame(pas) }; requestAnimationFrame(pas);
  };
  const quitteLien = () => { if (location.hash.startsWith('#cadeau')) history.replaceState(null, '', location.pathname + location.search) };
  const pose = g => place({...neuf({t: g.f ? 'De ' + g.f : 'Surprise', a: '', pg: 0}), c: KRAFT, pose: 'face', sur: g}); // attend, emballe, sur l'etagere
  function plusTard() { const {g, it, essai} = G; if (G.nu && !essai) return act.rangeC(); G = null; if (essai) return go('envoi'); quitteLien(); if (!it) pose(g); go('home'); if (!it) toast('Il t\'attend, emballé, sur ton étagère') }
  act.plusTard = plusTard;
  act.rangeC = () => {
    const {g, it} = G; G = null; quitteLien(); if (it) retire(it); const S = etat(); if (g.n) S.recus = [...(S.recus || []), g.n].slice(-200);
    const d = livres().find(i => g.ol ? i.ol === g.ol : i.t === g.t && (i.a || '') === g.a); if (d) { save(); go('home'); return toast(`${g.t} était déjà sur ton étagère`) }
    const n = neuf(g); n.pose = 'face'; if (g.f) n.de = g.f; place(n); save(); go('home'); toast(`${g.t} est sur ton étagère`);
  };
  const ferme = act.close; act.close = () => app.dataset.view === 'cadeau' ? plusTard() : app.dataset.view === 'envoi' || app.dataset.view === 'offrir' ? go('home') : app.dataset.view === 'emballe' ? go('offrir') : ferme();
  const fiche = PAGE.fiche; PAGE.fiche = () => { const it = byId(sel()); if (!it?.sur) return fiche(); G = {g: it.sur, it}; go('cadeau') };

  // ---- arrivee par un lien
  function arrive(occupe) {
    const g = decode(location.hash); if (g === undefined) return; if (!g) { quitteLien(); return toast('Ce lien est incomplet. Demande à ton ami de le renvoyer.') }
    if (g.n && etat().recus?.includes(g.n)) { quitteLien(); return toast('Tu as déjà déballé ce livre') }
    const it = etat().cabs.flat().find(i => i.sur && i.sur.n === g.n); if (occupe) { quitteLien(); if (!it) pose(g); return toast('Un livre surprise t\'attend sur ton étagère') }
    G = {g, it}; go('cadeau');
  }
  return arrive;
}
