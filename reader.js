/* PawPixl WuWa Reader: the page. Reads one Resonator's screenshots (wuwa-scan.js), lets the player check and fix every
   value, and saves a PawPixl WuWa roster file (wuwa-roster-core.js writes it, so it is exactly the format My Roster imports).
   Nothing is sent anywhere: there is no network call in this file. */
(function () {
'use strict';
const RC = window.PPWuwaRoster, SC = window.PPWuwaScan, DB = window.PPReaderDB, X = RC.index(DB);
const $ = id => document.getElementById(id), esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
const KIND = { overview: 'Overview', stats: 'Stat list', weapon: 'Weapon', echo: 'Echo', forte: 'Forte', chain: 'Resonance Chain', unknown: 'Not recognised' };
let FILES = [], RES = null, DOC = RC.blank(), DONE = [], URLS = [];
const MY_ROSTER = 'https://pawpixl.com/wuwa/roster', NEED = ['overview', 'weapon', 'echo', 'forte', 'chain'];
const freeUrls = () => { URLS.forEach(u => { try { URL.revokeObjectURL(u); } catch (e) {} }); URLS = []; };
$('ver').textContent = 'database ' + (DB.version || '');

/* ---- step 1: the pictures ---- */
function addFiles(list) { const out = { type: [], big: [], many: [], same: [] }; [...list].forEach(f => { const n = f.name || 'picture';
    if (!/^image\/(png|jpeg|webp)$/.test(f.type)) out.type.push(n); else if (!(f.size > 0 && f.size < 30e6)) out.big.push(n); else if (FILES.some(x => x.name === f.name && x.size === f.size)) out.same.push(n); else if (FILES.length >= 12) out.many.push(n); else FILES.push(f); });
  thumbs(); const L = []; if (out.type.length) L.push('Not a PNG, JPEG or WebP picture, left out: ' + out.type.join(', ') + '.'); if (out.big.length) L.push('Empty or larger than 30 MB, left out: ' + out.big.join(', ') + '.'); if (out.same.length) L.push('Already added: ' + out.same.join(', ') + '.'); if (out.many.length) L.push('Only 12 pictures at a time, left out: ' + out.many.join(', ') + '.');
  $('status').textContent = L.join(' '); }
function thumbs(kinds) { freeUrls(); const seen = {}; $('thumbs').innerHTML = FILES.map((f, i) => { const k = kinds && kinds[i], dup = k && k !== 'stats' && k !== 'unknown' && seen[k]; if (k) seen[k] = 1; const u = URL.createObjectURL(f); URLS.push(u); return '<figure' + (k === 'unknown' ? ' class="bad"' : dup ? ' class="dup"' : '') + '><img alt="' + esc(k ? KIND[k] + ' screenshot' : 'Screenshot ' + (i + 1)) + '" src="' + u + '"><figcaption>' + (k ? '<b>' + esc(KIND[k]) + '</b>' : '') + esc(f.name.slice(0, 22)) + '</figcaption></figure>'; }).join(''); $('read').disabled = !FILES.length; $('clear').hidden = !FILES.length; }
$('drop').onclick = () => $('files').click(); $('drop').onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); $('files').click(); } };
$('files').onchange = e => { addFiles(e.target.files); e.target.value = ''; };
['dragover', 'dragenter'].forEach(t => $('drop').addEventListener(t, e => { e.preventDefault(); $('drop').classList.add('on'); }));
['dragleave', 'drop'].forEach(t => $('drop').addEventListener(t, e => { e.preventDefault(); $('drop').classList.remove('on'); if (t === 'drop') addFiles(e.dataTransfer.files); }));
const release = () => { try { SC.stop(); } catch (e) {} };
window.addEventListener('pagehide', () => { FILES = []; RES = null; freeUrls(); release(); });
$('clear').onclick = () => { FILES = []; RES = null; release(); thumbs(); $('review').hidden = true; $('review').innerHTML = ''; $('status').textContent = ''; };
$('read').onclick = async () => { $('read').disabled = true; $('review').hidden = true; let n = 0; const say = (name, pass) => { if (pass === 'raw') n++; $('status').textContent = 'Reading picture ' + n + ' of ' + FILES.length + '…'; };
  try { RES = await SC.read(FILES, DB, say); thumbs(RES.pages.map(p => p.kind)); if (!RES.pages.some(p => p.kind !== 'unknown')) { RES = null; $('status').textContent = 'None of these look like Wuthering Waves Resonator screens. Open “Which screenshots do I take?” above and try again.'; } else { $('status').textContent = 'Done. Check everything below before you save.'; review(); } }
  catch (e) { $('status').textContent = 'The pictures could not be read: ' + (e && e.message || 'unknown error') + ' Close other tabs and try again.'; }
  $('read').disabled = false; };

/* ---- step 2: check and fix ---- */
const opt = (v, t, sel) => '<option value="' + esc(v) + '"' + (String(v) === String(sel) ? ' selected' : '') + '>' + esc(t) + '</option>';
const pick = (id, label, opts, ask) => '<label' + (ask ? ' class="ask"' : '') + '><span>' + esc(label) + '</span><select id="' + id + '">' + opts + '</select></label>';
const numIn = (id, label, v, step, ask) => '<label' + (ask ? ' class="ask"' : '') + '><span>' + esc(label) + '</span><input type="number" id="' + id + '" min="0" step="' + (step || 1) + '" value="' + (v == null ? '' : v) + '"></label>';
const levels = (lv, asc) => { const O = []; RC.ASC_CAP.forEach((cap, a) => { const lo = a ? RC.ASC_CAP[a - 1] : 1; for (let l = lo; l <= cap; l++) O.push([l + ':' + a, 'Lv ' + l + ' / ' + cap]); }); const cur = lv == null ? '' : lv + ':' + (asc == null ? RC.ASC_CAP.findIndex(c => lv <= c) : asc); return opt('', 'Choose', cur) + O.map(o => opt(o[0], o[1], cur)).join(''); };
const SUMK = [['hp', 'HP'], ['attack', 'ATK'], ['def', 'DEF'], ['energy_regen', 'Energy Regen %'], ['crit_rate', 'Crit. Rate %'], ['crit_damage', 'Crit. DMG %']];
function review() { const r = RES, el = $('review'), R = r.resonator ? X.R[r.resonator] : null, W = r.weapon || {}, E = r.echo || { sets: [], sum: {} }, has = k => r.pages.some(p => p.kind === k);
  const wl = DB.weapons.filter(w => !R || w.wt === R.wt).sort((a, b) => b.r - a.r || a.n.localeCompare(b.n)), bad = r.pages.filter(p => p.kind === 'unknown');
  const sets = [0, 1].map(i => E.sets[i] || { id: '', n: null });
  el.innerHTML = '<h2><span class="n">2</span>Check what was read</h2><p class="muted">A gold box means it could not be read for sure. Fix anything that is wrong: what you see here is what gets saved.</p>'
    + (() => { const kinds = r.pages.map(p => p.kind), miss = NEED.filter(k => !kinds.includes(k)), dup = NEED.filter(k => kinds.filter(x => x === k).length > 1), L = []; if (miss.length) L.push('Missing: ' + miss.map(k => KIND[k]).join(', ') + '. Those parts are left empty. You can fill them in by hand below, or press Start over and add the missing screenshots.'); if (dup.length) L.push('More than one ' + dup.map(k => KIND[k]).join(', ') + ' screenshot. Add one Resonator at a time: only the first of each is used.'); if (!kinds.includes('stats')) L.push('No full stat list. It is optional: with it, PawPixl can check its own sums against the numbers your game shows.'); return L.length ? '<div class="warn" id="warn">' + L.map(x => '<p>' + esc(x) + '</p>').join('') + '</div>' : ''; })()
    + (r.notes.length || bad.length ? '<div class="notes">' + r.notes.map(n => '<p>' + esc(n) + '</p>').join('') + (bad.length ? '<p>Not recognised and left out: ' + bad.map(p => esc(p.name)).join(', ') + '.</p>' : '') + '</div>' : '')
    + '<h3>Resonator</h3><div class="grid">' + pick('r-id', 'Resonator', opt('', 'Choose', r.resonator || '') + DB.resonators.slice().sort((a, b) => a.n.localeCompare(b.n)).map(x => opt(x.id, x.n, r.resonator || '')).join(''), !r.resonator)
    + pick('r-lv', 'Level', levels(r.lv, r.asc), r.lv == null || r.asc == null) + pick('r-chain', 'Resonance Chain', opt('', 'Not sure, leave out', r.chain == null ? '' : r.chain) + [0, 1, 2, 3, 4, 5, 6].map(n => opt(n, 'S' + n, r.chain == null ? '' : r.chain)).join(''), true)
    + pick('r-nodes', 'Stat nodes lit on the Forte screen', opt('', 'Not sure, leave out', r.nodes == null ? '' : r.nodes) + [0, 1, 2, 3, 4, 5, 6, 7, 8].map(n => opt(n, n + ' of 8', r.nodes == null ? '' : r.nodes)).join(''), false) + '</div><p class="muted">Stat nodes are the eight small round nodes above Normal Attack, Resonance Skill, Resonance Liberation and Intro Skill. Count the bright ones.</p>'
    + '<h3>Forte levels</h3><div class="grid">' + RC.FORTE.map(k => pick('f-' + k, RC.FORTE_N[k], opt('', 'Leave out', r.forte[k] == null ? '' : r.forte[k]) + [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(n => opt(n, 'Level ' + n, r.forte[k] == null ? '' : r.forte[k])).join(''), has('forte') && r.forte[k] == null)).join('') + '</div>'
    + '<h3>Weapon</h3><div class="grid">' + pick('w-id', 'Weapon', opt('', 'Leave out', W.id || '') + wl.map(w => opt(w.id, w.n + ' (' + w.r + '★)', W.id || '')).join(''), has('weapon') && !W.id) + pick('w-lv', 'Level', levels(W.lv, W.asc), has('weapon') && (W.lv == null || W.asc == null)) + pick('w-rank', 'Rank', [1, 2, 3, 4, 5].map(n => opt(n, 'Rank ' + n, W.rank || 1)).join(''), has('weapon') && !W.rank) + '</div>'
    + '<h3>Echoes: Sonata sets</h3><div class="grid">' + sets.map((s, i) => pick('s-id' + i, 'Set ' + (i + 1), opt('', 'None', s.id) + DB.sonata.slice().sort((a, b) => a.n.localeCompare(b.n)).map(x => opt(x.id, x.n, s.id)).join(''), false) + pick('s-n' + i, 'Pieces worn', opt('', 'Choose', s.n == null ? '' : s.n) + [1, 2, 3, 5].map(n => opt(n, n + (n === 1 ? ' piece' : ' pieces'), s.n == null ? '' : s.n)).join(''), !!s.id && s.n == null)).join('') + '</div>'
    + '<h3>Echoes: totals from the Echo screen</h3><p class="muted">The numbers in the top-left box of the Echo screen. The single Echoes are not read: that screen only shows their totals.</p><div class="grid">' + SUMK.map(([k, t]) => numIn('e-' + k, t, E.sum[k], /%/.test(t) ? 0.1 : 1, has('echo') && E.sum[k] == null)).join('') + '</div>'
    + '<div class="row"><button class="btn go" id="add">Add to my roster file</button><span id="addmsg" class="muted" role="status" aria-live="polite"></span></div>';
  el.hidden = false; $('add').onclick = add; $('r-id').onchange = () => { RES.resonator = $('r-id').value || null; keep(); review(); };
  el.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
/* what is on the form goes back into RES, so changing the Resonator (which redraws the weapon list) keeps the rest */
function keep() { const v = id => ($(id) || {}).value, n = id => { const x = v(id); return x === '' || x == null ? null : +x; }, lv = id => { const x = v(id); return x ? x.split(':').map(Number) : [null, null]; };
  const [l, a] = lv('r-lv'); RES.lv = l; RES.asc = a; RES.chain = n('r-chain'); RES.nodes = n('r-nodes'); RC.FORTE.forEach(k => { const x = n('f-' + k); if (x == null) delete RES.forte[k]; else RES.forte[k] = x; });
  const [wl, wa] = lv('w-lv'); RES.weapon = { id: v('w-id') || null, lv: wl, asc: wa, rank: n('w-rank') || 1 };
  RES.echo = { sets: [0, 1].map(i => ({ id: v('s-id' + i) || '', n: n('s-n' + i) })).filter(s => s.id), sum: {}, levels: (RES.echo || {}).levels || [] }; SUMK.forEach(([k]) => { const x = n('e-' + k); if (x != null) RES.echo.sum[k] = x; }); }
function add() { keep(); const r = RES, msg = $('addmsg'); if (!r.resonator) { msg.textContent = 'Choose the Resonator first.'; return; } if (r.lv == null) { msg.textContent = 'Choose the level first.'; return; }
  if (r.echo.sets.some(s => s.n == null)) { msg.textContent = 'Choose how many pieces of each Sonata set are worn.'; return; }
  const R = X.R[r.resonator], rec = { own: 'own', lv: r.lv, asc: r.asc, src: { kind: 'pawpixl-wuwa-reader', at: new Date().toISOString() } }; if (r.chain != null) rec.chain = r.chain; if (r.nodes != null) rec.nodes = { stat: r.nodes }; if (Object.keys(r.forte).length) rec.forte = Object.assign({}, r.forte);
  if (r.weapon && r.weapon.id && r.weapon.lv != null) { if (X.W[r.weapon.id].wt !== R.wt) { msg.textContent = R.n + ' cannot use that weapon type. Choose another weapon or leave it out.'; return; } const uid = 'wr-' + r.resonator; DOC.weapons = DOC.weapons.filter(w => w.uid !== uid); DOC.weapons.push({ uid, id: r.weapon.id, lv: r.weapon.lv, asc: r.weapon.asc, rank: r.weapon.rank, src: { kind: 'pawpixl-wuwa-reader' } }); rec.weapon = uid; }
  /* the game's own stat list, so the Build Lab can check its sums against it */
  { const p = {}; (RC.PANEL || ['hp', 'attack', 'def', 'crit_rate', 'crit_damage', 'energy_regen']).forEach(k => { const s = (r.shown || {})[k]; if (s && s.v != null && isFinite(s.v)) p[k] = s.v; }); if (Object.keys(p).length) rec.panel = p; }
  if (Object.keys(r.echo.sum).length || r.echo.sets.length) rec.echoSum = { stats: r.echo.sum, sets: r.echo.sets };
  const again = DONE.includes(r.resonator); DOC.resonators[r.resonator] = rec; DOC = RC.clean(DOC, X); if (!again) DONE.push(r.resonator);
  FILES = []; RES = null; thumbs(); $('review').hidden = true; $('status').textContent = R.n + (again ? ' was already in your roster file and has been replaced with this reading.' : ' is in your roster file.') + ' Add another Resonator, or save the file.'; $('done').hidden = true; filebox(); }

/* ---- step 3: the file ---- */
function filebox() { const el = $('filebox'); el.hidden = !DONE.length; if (!DONE.length) return;
  el.innerHTML = '<h2><span class="n">3</span>Save your roster file</h2><div class="list">' + DONE.map(id => { const r = DOC.resonators[id], w = r.weapon ? DOC.weapons.find(x => x.uid === r.weapon) : null; return '<div><span><b>' + esc(X.R[id].n) + '</b> <small>Lv ' + r.lv + (r.chain != null ? ' · S' + r.chain : '') + (w ? ' · ' + esc(X.W[w.id].n) : '') + '</small></span><button class="btn" data-rm="' + esc(id) + '">Remove</button></div>'; }).join('') + '</div>'
    + '<div class="row"><button class="btn go" id="save">Save roster file</button><span class="muted">Then open pawpixl.com, go to My Companion → My Roster, and choose Import.</span></div><p id="savemsg" class="okmsg" role="status" aria-live="polite"></p>';
  el.querySelectorAll('[data-rm]').forEach(b => b.onclick = () => { const id = b.dataset.rm; delete DOC.resonators[id]; DOC.weapons = DOC.weapons.filter(w => w.uid !== 'wr-' + id); DONE = DONE.filter(x => x !== id); filebox(); });
  $('save').onclick = () => { const text = RC.toFile(DOC, X), name = 'pawpixl-wuwa-roster-' + new Date().toISOString().slice(0, 10) + '.json';
    /* the file is read back with the same reader My Roster uses, before it is offered */
    let chk = null; try { chk = RC.readFile(text, X); } catch (e) {} const n = chk && chk.ok && chk.doc ? Object.keys(chk.doc.resonators || {}).length : 0;
    if (!chk || !chk.ok || n !== DONE.length) { $('savemsg').className = 'muted'; $('savemsg').textContent = 'The file did not pass its own check, so it was not saved' + (chk && chk.why ? ': ' + chk.why : '.') + ' Remove the last Resonator and add it again.'; return; }
    const u = URL.createObjectURL(new Blob([text], { type: 'application/json' })), a = document.createElement('a'); a.href = u; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 4000);
    const d = $('done'); d.innerHTML = '<h2>Saved: ' + esc(name) + '</h2><p>' + DONE.length + (DONE.length === 1 ? ' Resonator is' : ' Resonators are') + ' in the file. It is in your downloads folder (on a phone: the Files or Downloads app).</p><h3>Now import it on PawPixl</h3><ol><li>Open <a href="' + MY_ROSTER + '" target="_blank" rel="noopener">My Roster on pawpixl.com</a>.</li><li>Press <b>Import</b> and choose the file you just saved.</li><li>Tick what to add, then confirm. Nothing changes before you confirm, and you can undo it.</li></ol><div class="row"><a class="btn go" href="' + MY_ROSTER + '" target="_blank" rel="noopener">Open My Roster</a><button class="btn" id="wipe">Clear everything from this page</button></div><p class="muted">The file stays on your device. This page keeps nothing after you close it.</p>';
    d.hidden = false; d.focus(); d.scrollIntoView({ behavior: 'smooth', block: 'start' });
    $('wipe').onclick = () => { FILES = []; RES = null; DOC = RC.blank(); DONE = []; release(); thumbs(); ['review', 'filebox', 'done'].forEach(k => { $(k).hidden = true; $(k).innerHTML = ''; }); $('status').textContent = 'Cleared.'; window.scrollTo(0, 0); }; }; }
window.PPReader = { doc: () => DOC, result: () => RES };
})();
