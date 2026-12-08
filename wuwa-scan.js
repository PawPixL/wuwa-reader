/* PawPixl: WuWa screenshot reader (used by My WuWa Roster's "Import from screenshots").
   The player chooses their own in-game screenshots; everything is read in this browser. No picture leaves the device,
   nothing touches the game, and no Kuro login is involved. The text is read with Tesseract (vendor/ocr, Apache-2.0),
   loaded only when the player starts an import.
   Screens it understands: Overview, the stat list, Weapon, Echo, Forte, Resonance Chain. It matches names against the
   published WuWa database only, never guesses a name, and returns what it could not read as "not found" so the review
   screen can ask. Nothing here changes the roster: the page shows the result and the player confirms. */
(function (root, f) { const api = f(); if (typeof module === 'object' && module.exports) module.exports = api; else root.PPWuwaScan = api; })(this, function () {
'use strict';
const root = typeof window !== 'undefined' ? window : globalThis;
const CAPS = [20, 40, 50, 60, 70, 80, 90];
const FORTE = ['basic', 'skill', 'forte', 'liberation', 'intro'];
const STATS = [['HP', 'hp'], ['ATK', 'attack'], ['DEF', 'def'], ['Energy Regen', 'energy_regen'], ['Crit. Rate', 'crit_rate'], ['Crit. DMG', 'crit_damage'], ['Healing Bonus', 'healing_bonus'],
  ['Basic Attack DMG Bonus', 'basic_attack_damage_bonus'], ['Heavy Attack DMG Bonus', 'heavy_attack_damage_bonus'], ['Resonance Skill DMG Bonus', 'resonance_skill_damage_bonus'], ['Resonance Liberation DMG Bonus', 'resonance_liberation_damage_bonus'],
  ['Glacio DMG Bonus', 'glacio_damage_bonus'], ['Fusion DMG Bonus', 'fusion_damage_bonus'], ['Electro DMG Bonus', 'electro_damage_bonus'], ['Aero DMG Bonus', 'aero_damage_bonus'], ['Spectro DMG Bonus', 'spectro_damage_bonus'], ['Havoc DMG Bonus', 'havoc_damage_bonus']];

/* ---------- reading text (pure: tested on real screenshots) ---------- */
/* letters the game font makes the reader confuse are folded together before any comparison */
const key = s => String(s || '').toLowerCase().replace(/[il1|!]/g, 'i').replace(/[o0]/g, 'o').replace(/[^a-z0-9]/g, '');
function lev(a, b) { const m = a.length, n = b.length; if (!m) return n; if (!n) return m; let p = Array.from({ length: n + 1 }, (_, i) => i); for (let i = 1; i <= m; i++) { const c = [i]; for (let j = 1; j <= n; j++) c[j] = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); p = c; } return p[n]; }
/* the one database name a piece of text is, or null. Exact (after folding) wins; otherwise one clear near-match. */
function nameOf(text, list) { const k = key(text); if (k.length < 3) return null; const ex = list.filter(x => key(x.n) === k); if (ex.length === 1) return ex[0];
  const near = list.map(x => ({ x, d: lev(k, key(x.n)), L: key(x.n).length })).filter(o => o.L >= 4 && o.d <= (o.L >= 9 ? 2 : 1)).sort((a, b) => a.d - b.d); return near.length && (near.length === 1 || near[0].d < near[1].d) ? near[0].x : null; }
/* a name that sits inside a longer line ("Xp Electro", "Rank 1 Plenilune Radiance") */
function nameIn(text, list) { const W = String(text || '').split(/\s+/).filter(Boolean); for (let n = Math.min(6, W.length); n >= 1; n--) for (let i = 0; i + n <= W.length; i++) { const x = nameOf(W.slice(i, i + n).join(' '), list); if (x && key(x.n).length >= Math.min(4, key(W.slice(i, i + n).join(' ')).length)) return x; } return null; }
const numOf = t => { const m = /(\d[\d,]*(?:\.\d+)?)\s*(%?)/.exec(String(t || '').replace(/[oO](?=\d)|(?<=\d)[oO]/g, '0')); return m ? { v: parseFloat(m[1].replace(/,/g, '')), pct: !!m[2] } : null; };
const cy = l => (l.b[1] + l.b[3]) / 2, cx = l => (l.b[0] + l.b[2]) / 2, hgt = l => l.b[3] - l.b[1];
/* "label ........ value" rows: a stat name with the number on the same line of the screen, to its right */
function rows(lines) { const out = {}; STATS.slice().sort((a, b) => b[0].length - a[0].length).forEach(([label, k]) => { if (out[k]) return; const nW = label.split(' ').length, L = lines.filter(l => { const t = key(l.t), w = key(label), tail = key(l.t.trim().split(/\s+/).slice(-nW).join(' ')); /* a row starts with the stat's little icon, which reads as a stray letter or two */ return t === w || (tail === w && l.t.trim().split(/\s+/).length <= nW + 1) || (w.length > 3 && t.endsWith(w) && t.length <= w.length + 3) || (w.length > 6 && lev(t, w) <= 1); }); for (const l of L) {
      /* the same text line may already hold the number ("ATK 500") */
      const R0 = lines.filter(x => x !== l && x.b[0] >= l.b[2] - 4 && Math.abs(cy(x) - cy(l)) <= Math.max(hgt(l), hgt(x)) * 0.6 && /\d/.test(x.t)).sort((a, b) => a.b[0] - b.b[0]); if (!R0.length) continue;
      /* only what follows on from the first number without a wide gap (an Echo's +25 level far to the right is not part of the row) */
      const R = [R0[0]]; for (const x of R0.slice(1)) { const last = R[R.length - 1]; if (x.b[0] - last.b[2] <= Math.max(hgt(last), hgt(x)) * 3) R.push(x); else break; }
      const m = /^\D{0,2}(\d[\d,]*(?:\.\d+)?)\s*(%?)(?:\s*\+\s*(\d[\d,]*(?:\.\d+)?))?/.exec(R.map(x => x.t).join(' ').replace(/,/g, '')); if (!m) continue; out[k] = { v: parseFloat(m[1]), pct: !!m[2] }; if (m[3] && !m[2]) { out[k].base = parseFloat(m[1]); out[k].bonus = parseFloat(m[3]); out[k].v = out[k].base + out[k].bonus; } break; } }); return out; }
const levelOf = lines => { for (const l of lines) { const m = /[LlIi1][vy][.,:]?\s*(\d{1,2})\s*(?:\/\s*(\d{2}))?/.exec(l.t); if (m && +m[1] >= 1 && +m[1] <= 90) return { lv: +m[1], cap: m[2] && CAPS.includes(+m[2]) ? +m[2] : null }; } return null; };
/* ascension from 'Lv. 70/70': the number after the slash is the cap. Without it, a level that is not itself a cap (or is 90) still tells; 20, 40 ... 80 alone do not, and stay unknown */
const ascOf = v => v.cap ? CAPS.indexOf(v.cap) : v.lv >= 90 ? 6 : CAPS.includes(v.lv) ? null : CAPS.findIndex(c => v.lv <= c);
/* which screen a picture is */
function kind(lines) { const T = ' ' + lines.map(l => l.t).join(' | ') + ' ', has = re => re.test(T);
  if (has(/Forte Circu/i) && has(/Resonance/i) && (has(/Intro Skill|Outro Skill|Tune Break/i))) return 'forte';
  if (has(/Sonata Effect|Echo Skill/i) || (has(/COST/) && has(/\d+\s*\/\s*12/))) return 'echo';
  if (has(/Rank\s*[1-5]\b/) && has(/Switch|Upgrade|Lv/i)) return 'weapon';
  if (has(/DMG Bonus/i) || has(/Max STA|Tune Break Boost/i) || has(/\d+\s*\+\s*\d+/)) return 'stats';
  if (has(/Combat Role|Overview|Ascend|Max level reached/i)) return 'overview';
  if (has(/Chain/i)) return 'chain';
  return 'unknown'; }
function overview(lines, DB) { const o = {}; const els = ['Glacio', 'Fusion', 'Electro', 'Aero', 'Spectro', 'Havoc'], el = els.find(e => lines.some(l => new RegExp('\\b' + e + '\\b', 'i').test(l.t)));
  const named = DB.resonators.filter(r => !/^Rover/.test(r.n)); let r = null; for (const l of lines) { r = nameOf(l.t, named) || (l.t.split(/\s+/).length <= 3 ? nameIn(l.t, named) : null); if (r) break; }
  if (!r && lines.some(l => key(l.t) === 'rover') && el) r = DB.resonators.find(x => /^Rover/.test(x.n) && x.el === el) || null;
  if (r) o.resonator = r.id; const lv = levelOf(lines); if (lv) { o.lv = lv.lv; o.asc = ascOf(lv); } o.shown = rows(lines); return o; }
function weapon(lines, DB) { const o = {}; let w = null; for (const l of lines) { if (/rank\s*\d/i.test(l.t)) continue; w = nameOf(l.t, DB.weapons); if (w) break; } if (!w) for (const l of lines) { if (/rank\s*\d|increas|casting|target/i.test(l.t) || l.t.split(/\s+/).length > 5) continue; w = nameIn(l.t, DB.weapons.filter(x => key(x.n).length >= 6)); if (w) break; }
  if (w) o.id = w.id; const lv = levelOf(lines); if (lv) { o.lv = lv.lv; o.asc = ascOf(lv); } const m = /Rank\s*([1-5])\b/.exec(lines.map(l => l.t).join(' | ')); if (m) o.rank = +m[1]; return o; }
function echo(lines, DB) { const o = { sets: [], levels: [], sum: {} }; const T = lines.map(l => l.t).join(' | ');
  lines.forEach(l => { const s = nameIn(l.t.replace(/\(.*$/, ''), DB.sonata); if (!s) return; const m = /\(\s*(\d)\s*\/\s*(\d)\s*\)/.exec(l.t) || (() => { const R = lines.filter(x => x !== l && Math.abs(cy(x) - cy(l)) <= hgt(l) && x.b[0] > l.b[0]).map(x => /\(?\s*(\d)\s*\/\s*(\d)\s*\)?/.exec(x.t)).filter(Boolean); return R[0]; })(); const n = m ? Math.max(+m[1], +m[2]) : null; const had = o.sets.find(x => x.id === s.id); if (had) { if (n && (!had.n || n > had.n)) had.n = n; } else o.sets.push({ id: s.id, n }); });
  const cm = /(\d{1,2})\s*\/\s*12\b/.exec(T); if (cm) o.cost = +cm[1];
  /* each Echo's level sits beside its icon. Both reading passes see them, so readings are grouped by place; a place the passes disagree on is left out */
  { const L = lines.map(l => { const m = /^\D{0,3}\+\s?(\d{1,2})\s*$/.exec(l.t); return m && +m[1] <= 25 ? { n: +m[1], x: cx(l), y: cy(l) } : null; }).filter(Boolean), G = []; L.forEach(v => { const g = G.find(q => Math.hypot(q.x - v.x, q.y - v.y) < 60); if (g) { if (g.n !== v.n) g.n = null; } else G.push(v); }); o.levels = G.sort((a, b) => a.y - b.y).map(g => g.n).slice(0, 5); }
  const R = rows(lines); Object.keys(R).forEach(k => { o.sum[k] = R[k].v; }); return o; }
/* the five Forte levels sit in five columns, always in this order: Normal Attack, Resonance Skill, Forte Circuit, Resonance Liberation, Intro Skill */
function forte(lines) { const o = {}, W = Math.max.apply(null, lines.map(l => l.b[2]).concat([1]));
  const lv = lines.map(l => { const m = /^\D{0,3}[.,]?\s*(\d{1,2})(?:\s*\/\s*1\s*[0oO])?\s*$/.exec(l.t.replace(/^[A-Za-z1Il|]{1,2}[.,]/, '.')); return m && +m[1] >= 1 && +m[1] <= 10 && /[.,vV]|\/\s*1/.test(l.t) ? { n: +m[1], x: cx(l), y: cy(l) } : null; }).filter(Boolean);
  /* one reading per column: two passes can both see the same number */
  const cols = []; lv.sort((a, b) => a.x - b.x).forEach(v => { const c = cols.find(q => Math.abs(q.x - v.x) < W * 0.06); if (c) { if (c.n !== v.n) c.clash = true; } else cols.push(Object.assign({}, v)); });
  const lab = [['basic', /Normal|Attack/i], ['skill', /^Skill$|Resonance$/i], ['forte', /Forte/i], ['liberation', /Liberation/i], ['intro', /Intro/i]];
  if (cols.length === 5 && !cols.some(c => c.clash)) FORTE.forEach((k, i) => { o[k] = cols[i].n; });
  else { /* fewer than five were readable: keep only the ones that sit over a label we can name */
    const anchors = {}; lines.forEach(l => { if (/Forte Circu/i.test(l.t)) anchors.forte = cx(l); else if (/Liberation/i.test(l.t)) anchors.liberation = cx(l); else if (/Intro Skill/i.test(l.t)) anchors.intro = cx(l); else if (/Normal/i.test(l.t)) anchors.basic = cx(l); else if (/^\W*Skill\W*$/i.test(l.t)) anchors.skill = cx(l); });
    Object.keys(anchors).forEach(k => { const c = cols.filter(q => !q.clash && Math.abs(q.x - anchors[k]) < W * 0.07).sort((a, b) => Math.abs(a.x - anchors[k]) - Math.abs(b.x - anchors[k]))[0]; if (c) o[k] = c.n; }); }
  return o; }
/* several pictures of one Resonator -> one result, with a note for everything that was not found */
function combine(pages, DB) { const out = { resonator: null, lv: null, asc: null, forte: {}, weapon: null, echo: null, chain: null, shown: {}, pages: [], notes: [] };
  const used = {}; pages.forEach(p => { const k = kind(p.lines); out.pages.push({ name: p.name, kind: k });
    /* one Resonator at a time: only the first picture of each screen counts (more than one stat list is fine) */
    if (k !== 'stats' && k !== 'unknown') { if (used[k]) return; used[k] = 1; }
    if (k === 'overview') { const o = overview(p.lines, DB); if (o.resonator) out.resonator = o.resonator; if (o.lv) { out.lv = o.lv; out.asc = o.asc; } Object.assign(out.shown, o.shown); }
    else if (k === 'stats') Object.assign(out.shown, rows(p.lines));
    else if (k === 'weapon') out.weapon = weapon(p.lines, DB);
    else if (k === 'echo') out.echo = echo(p.lines, DB);
    else if (k === 'forte') out.forte = forte(p.lines);
    else if (k === 'chain') { if (p.chain != null) out.chain = p.chain; } });
  if (!out.resonator) out.notes.push('The Resonator’s name was not found. Add the Overview screenshot, or choose the Resonator yourself.');
  if (out.lv == null) out.notes.push('The level was not found.');
  if (out.weapon && !out.weapon.id) out.notes.push('The weapon’s name could not be matched.');
  { const R = out.resonator && DB.resonators.find(x => x.id === out.resonator), W = out.weapon && out.weapon.id && DB.weapons.find(x => x.id === out.weapon.id);
    if (R && W && R.wt && W.wt && R.wt !== W.wt) { out.notes.push('The weapon read, ' + W.n + ', is a ' + W.wt + ' and ' + R.n + ' uses a ' + R.wt + '. Choose the weapon yourself.'); out.weapon = { id: null }; } }
  const miss = FORTE.filter(k => out.forte[k] == null); if (out.pages.some(p => p.kind === 'forte') && miss.length) out.notes.push('Some Forte levels could not be read: ' + miss.join(', ') + '.');
  return out; }

/* ---------- the browser side: load the reader, prepare each picture, read it ---------- */
let WORKER = null;
const here = () => { const s = (typeof document !== 'undefined' && document.querySelector('script[src*="wuwa-scan.js"]')) || null; return s ? new URL('.', s.src).href : '/'; };
function script(src) { return new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = () => rej(new Error('The reader could not be loaded.')); document.head.appendChild(s); }); }
async function engine() { if (WORKER) return WORKER; const base = here() + 'vendor/ocr/'; if (!root.Tesseract) await script(base + 'tesseract.min.js');
  WORKER = (async () => { const w = await root.Tesseract.createWorker('eng', 1, { workerPath: base + 'worker.min.js', corePath: base, langPath: base, gzip: true, workerBlobURL: false }); await w.setParameters({ tessedit_pageseg_mode: '11' }); return w; })(); WORKER.catch(() => { WORKER = null; }); return WORKER; }
/* a picture, sized for reading. mode 'white' keeps only near-white pixels (the game's bright labels over bright scenery) */
function canvasOf(img, mode, cut) { const w0 = img.naturalWidth || img.width, h0 = img.naturalHeight || img.height, k = w0 > 2400 ? 2400 / w0 : w0 < 1100 ? 1.6 : 1, c = document.createElement('canvas'); c.width = Math.round(w0 * k); c.height = Math.round(h0 * k); const x = c.getContext('2d', { willReadFrequently: true }); x.imageSmoothingQuality = 'high'; x.drawImage(img, 0, 0, c.width, c.height);
  if (mode === 'white') { const d = x.getImageData(0, 0, c.width, c.height), p = d.data; for (let i = 0; i < p.length; i += 4) { const v = Math.min(p[i], p[i + 1], p[i + 2]) >= (cut || 215) ? 0 : 255; p[i] = p[i + 1] = p[i + 2] = v; } x.putImageData(d, 0, 0); } return c; }
/* lit Resonance Chain nodes are pale gold; unlit ones are silver. Counts the separate gold stars, 0 to 6. A best guess: the review screen asks the player to confirm it. */
function chainCount(img) { const W = 480, k = W / (img.naturalWidth || img.width), H = Math.round((img.naturalHeight || img.height) * k), c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(img, 0, 0, W, H); const p = x.getImageData(0, 0, W, H).data, on = new Uint8Array(W * H);
  for (let i = 0; i < W * H; i++) { const r = p[i * 4], g = p[i * 4 + 1], b = p[i * 4 + 2]; on[i] = r > 238 && g > 220 && b > 110 && b < 222 && r - b >= 33 && g - b >= 18 ? 1 : 0; }
  const seen = new Uint8Array(W * H), min = Math.max(12, Math.round(W * H * 0.00015)), B = []; for (let i = 0; i < W * H; i++) { if (!on[i] || seen[i]) continue; let size = 0, sx = 0, sy = 0; const st = [i]; seen[i] = 1; while (st.length) { const q = st.pop(); size++; const qx = q % W, qy = (q / W) | 0; sx += qx; sy += qy; for (let dy = -5; dy <= 5; dy++) for (let dx = -5; dx <= 5; dx++) { const nx = qx + dx, ny = qy + dy; if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue; const j = ny * W + nx; if (on[j] && !seen[j]) { seen[j] = 1; st.push(j); } } } if (size >= min) B.push({ n: size, x: sx / size, y: sy / size }); }
  /* a star's glow can break into two pieces: pieces closer than a star's width are one node */
  const N = []; B.sort((a, b) => b.n - a.n).forEach(q => { if (!N.some(m => Math.hypot(m.x - q.x, m.y - q.y) < W * 0.055)) N.push(q); }); return Math.min(6, N.length); }
const lineList = (r, pass, k) => { const L = []; (r.data.blocks || []).forEach(b => b.paragraphs.forEach(p => p.lines.forEach(l => { const t = l.text.trim(); if (t && l.confidence > 25) L.push({ t, c: Math.round(l.confidence), b: [l.bbox.x0 / k, l.bbox.y0 / k, l.bbox.x1 / k, l.bbox.y1 / k], pass }); }))); return L; };
async function readOne(file, say) { const url = URL.createObjectURL(file); try { const img = new Image(); await new Promise((res, rej) => { img.onload = res; img.onerror = () => rej(new Error('That file is not a picture.')); img.src = url; }); const w = await engine(); let lines = [];
    for (const mode of ['raw', 'white']) { const c = canvasOf(img, mode), k = c.width / (img.naturalWidth || img.width); if (say) say(file.name, mode); const r = await w.recognize(c, {}, { blocks: true }); lines = lines.concat(lineList(r, mode, k)); }
    /* Forte levels sit over bright scenery: when a column is still unread, two more passes at other brightness cuts usually find it */
    if (kind(lines) === 'forte' && FORTE.some(k => forte(lines)[k] == null)) for (const cut of [235, 195]) { const c = canvasOf(img, 'white', cut), k = c.width / (img.naturalWidth || img.width); if (say) say(file.name, 'white ' + cut); const r = await w.recognize(c, {}, { blocks: true }); lines = lines.concat(lineList(r, 'x' + cut, k)); if (!FORTE.some(q => forte(lines)[q] == null)) break; }
    const page = { name: file.name, lines }; if (kind(lines) === 'chain') page.chain = chainCount(img); return page; } finally { URL.revokeObjectURL(url); } }
/* files: the pictures the player chose. DB: { resonators, weapons, sonata } from the published WuWa database. */
async function read(files, DB, say) { const pages = []; for (const f of files) { try { pages.push(await readOne(f, say)); } catch (e) { if (/reader could not be loaded/i.test(e && e.message)) throw e; pages.push({ name: f.name, lines: [] }); } } return combine(pages, DB); }
async function stop() { if (WORKER) { try { (await WORKER).terminate(); } catch (e) {} WORKER = null; } }
return { read, stop, _one: readOne, combine, kind, overview, weapon, echo, forte, rows, nameOf, nameIn, chainCount, CAPS, FORTE };
});
