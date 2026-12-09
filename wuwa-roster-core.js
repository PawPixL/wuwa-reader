/* PawPixl: My WuWa Roster, data rules and file format (no page code here, so it can be tested on its own).
   Format "pawpixl-wuwa-roster", version 1. Separate from the editorial guide format and from every Genshin format.
   IDs are the approved WuWa database IDs (Arikatsu-based slugs, e.g. "lily", "rover-spectro"). Names are never used to match.
   Rules come from the published WuWa database (resonators, weapons, echoes, sonata, echo-rules). Where our data has no rule
   (substat value ranges), values are kept as entered and flagged. Nothing here calculates damage. */
(function (root, f) { const api = f(); if (typeof module === 'object' && module.exports) module.exports = api; else root.PPWuwaRoster = api; })(this, function () {
'use strict';
const FORMAT = 'pawpixl-wuwa-roster', VERSION = 1, GAME = 'wuwa';
const ASC_CAP = [20, 40, 50, 60, 70, 80, 90];            /* level cap at ascension 0..6 */
const NODE_COLS = ['na', 'skill', 'lib', 'intro'];
const FORTE = ['basic', 'skill', 'forte', 'liberation', 'intro'];
const FORTE_N = { basic: 'Basic Attack', skill: 'Resonance Skill', forte: 'Forte Circuit', liberation: 'Resonance Liberation', intro: 'Intro Skill' };
const OWN = ['own', 'not', 'unk'];
const SUBS = ['hp', 'hp_percent', 'attack', 'attack_percent', 'def', 'def_percent', 'crit_rate', 'crit_damage', 'energy_regen',
  'basic_attack_damage_bonus', 'heavy_attack_damage_bonus', 'resonance_skill_damage_bonus', 'resonance_liberation_damage_bonus'];
const PANEL = ['hp', 'attack', 'def', 'crit_rate', 'crit_damage', 'energy_regen'];
const LABEL = { hp: 'HP', hp_percent: 'HP%', attack: 'ATK', attack_percent: 'ATK%', def: 'DEF', def_percent: 'DEF%', crit_rate: 'Crit. Rate', crit_damage: 'Crit. DMG',
  energy_regen: 'Energy Regen', healing_bonus: 'Healing Bonus', basic_attack_damage_bonus: 'Basic Attack DMG Bonus', heavy_attack_damage_bonus: 'Heavy Attack DMG Bonus',
  resonance_skill_damage_bonus: 'Resonance Skill DMG Bonus', resonance_liberation_damage_bonus: 'Resonance Liberation DMG Bonus',
  aero_damage_bonus: 'Aero DMG Bonus', electro_damage_bonus: 'Electro DMG Bonus', fusion_damage_bonus: 'Fusion DMG Bonus', glacio_damage_bonus: 'Glacio DMG Bonus',
  havoc_damage_bonus: 'Havoc DMG Bonus', spectro_damage_bonus: 'Spectro DMG Bonus' };
const ESUM = ['hp', 'attack', 'def', 'energy_regen', 'crit_rate', 'crit_damage', 'healing_bonus', 'basic_attack_damage_bonus', 'heavy_attack_damage_bonus', 'resonance_skill_damage_bonus', 'resonance_liberation_damage_bonus',
  'aero_damage_bonus', 'electro_damage_bonus', 'fusion_damage_bonus', 'glacio_damage_bonus', 'havoc_damage_bonus', 'spectro_damage_bonus'];
const ECHO_MAX_LV = { 2: 10, 3: 15, 4: 20, 5: 25 };
const ECHO_SUB_SLOTS = { 2: 2, 3: 3, 4: 4, 5: 5 };
const MAX_ECHO_COST = 12, MAX_ECHOES = 5;
const ROVER = /^rover-/;
const isObj = x => !!x && typeof x === 'object' && !Array.isArray(x);
const int = (v, lo, hi, d) => { v = Math.round(Number(v)); return Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d; };
const num = v => { v = Number(v); return Number.isFinite(v) ? v : null; };
const uid = p => (p || 'x') + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const now = () => new Date().toISOString();

function blank() { return { format: FORMAT, version: VERSION, game: GAME, updated: '', resonators: {}, weapons: [], echoes: [], builds: [], teams: [] }; }

/* the database bundle the rules need: maps by id. db = { resonators:[], weapons:[], echoes:[], sonata:[], rules:{mainStats:{cost1:[],..}} } */
function index(db) {
  const m = L => Object.fromEntries((L || []).map(x => [x.id, x]));
  return { R: m(db.resonators), W: m(db.weapons), E: m(db.echoes), S: m(db.sonata), main: (db.rules && db.rules.mainStats) || {} };
}
const roverShared = id => ROVER.test(id);

/* ---------- cleaning: every record is brought to its allowed shape; anything else is dropped ---------- */
function cleanRes(id, r, X) {
  const R = X.R[id]; if (!R || !isObj(r)) return null;
  const o = {};
  if (OWN.includes(r.own)) o.own = r.own;
  if (r.fav) o.fav = true; if (r.wish) o.wish = true;
  if (r.lv != null) { o.lv = int(r.lv, 1, 90, 1); }
  if (r.asc != null) o.asc = int(r.asc, 0, 6, 0);
  if (o.lv != null && o.asc == null) o.asc = ASC_CAP.findIndex(c => o.lv <= c);
  if (o.lv != null && o.asc != null && o.lv > ASC_CAP[o.asc]) o.asc = ASC_CAP.findIndex(c => o.lv <= c);
  if (o.lv != null && o.asc != null && o.asc > 0 && o.lv < ASC_CAP[o.asc - 1]) o.asc = ASC_CAP.findIndex(c => o.lv <= c);
  if (r.chain != null) o.chain = int(r.chain, 0, 6, 0);
  if (isObj(r.forte)) { const f = {}; FORTE.forEach(k => { if (r.forte[k] != null) f[k] = int(r.forte[k], 1, 10, 1); }); if (Object.keys(f).length) o.forte = f; }
  if (isObj(r.nodes)) { const n = {}; if (r.nodes.inherent != null) n.inherent = int(r.nodes.inherent, 0, 2, 0); if (r.nodes.stat != null) n.stat = int(r.nodes.stat, 0, 8, 0);
    /* stat nodes chosen column by column (as the Build Lab does): only when all four are given; the count is their sum, and a count that disagrees wins */
    if (isObj(r.nodes.cols) && NODE_COLS.every(k => [0, 1, 2].includes(+r.nodes.cols[k]) && r.nodes.cols[k] !== '' && r.nodes.cols[k] != null)) { const c = {}; NODE_COLS.forEach(k => { c[k] = +r.nodes.cols[k]; }); const sum = NODE_COLS.reduce((a, k) => a + c[k], 0); if (n.stat == null || n.stat === sum) { n.cols = c; n.stat = sum; } }
    if (Object.keys(n).length) o.nodes = n; }
  if (typeof r.weapon === 'string' && r.weapon) o.weapon = r.weapon;
  if (Array.isArray(r.echoes)) { const e = r.echoes.filter(x => typeof x === 'string' && x).slice(0, MAX_ECHOES); if (e.length) o.echoes = e; }
  if (typeof r.mainEcho === 'string' && r.mainEcho) o.mainEcho = r.mainEcho;
  if (isObj(r.panel)) { const p = {}; PANEL.forEach(k => { const v = num(r.panel[k]); if (v != null && v >= 0) p[k] = v; }); if (Object.keys(p).length) o.panel = p; }
  /* what the five Echoes add together, as the game's own Echo screen totals them (from the PawPixl WuWa Reader, or typed).
     Used only when the Echoes themselves are not saved one by one. sets: the Sonata sets worn and how many pieces. */
  if (isObj(r.echoSum)) { const st = isObj(r.echoSum.stats) ? r.echoSum.stats : {}, sm = {}; ESUM.forEach(k => { const v = num(st[k]); if (v != null && v >= 0 && v < 1e6) sm[k] = Math.round(v * 100) / 100; });
    const sets = (Array.isArray(r.echoSum.sets) ? r.echoSum.sets : []).filter(x => isObj(x) && X.S[x.id]).slice(0, 3).map(x => ({ id: x.id, n: int(x.n, 1, 5, 2) }));
    if (Object.keys(sm).length || sets.length) o.echoSum = Object.assign({ stats: sm }, sets.length ? { sets } : {}); }
  if (typeof r.note === 'string' && r.note.trim()) o.note = r.note.trim().slice(0, 300);
  if (isObj(r.src) && typeof r.src.kind === 'string') o.src = { kind: String(r.src.kind).slice(0, 40), at: String(r.src.at || '').slice(0, 30) };
  if (r.at) o.at = Number(r.at) || 0;
  return o;
}
function cleanWeapon(w, X) {
  if (!isObj(w) || !X.W[w.id]) return null;
  const lv = int(w.lv == null ? 1 : w.lv, 1, 90, 1); let asc = w.asc == null ? ASC_CAP.findIndex(c => lv <= c) : int(w.asc, 0, 6, 0);
  if (lv > ASC_CAP[asc]) asc = ASC_CAP.findIndex(c => lv <= c);
  const o = { uid: typeof w.uid === 'string' && w.uid ? w.uid.slice(0, 40) : uid('w'), id: w.id, lv, asc, rank: int(w.rank == null ? 1 : w.rank, 1, 5, 1) };
  if (w.planned) o.planned = true;
  if (isObj(w.src) && w.src.kind) o.src = { kind: String(w.src.kind).slice(0, 40), at: String(w.src.at || '').slice(0, 30) };
  return o;
}
function cleanEcho(e, X) {
  if (!isObj(e) || !X.E[e.id]) return null;
  const D = X.E[e.id], rar = int(e.rarity == null ? 5 : e.rarity, 2, 5, 5);
  const o = { uid: typeof e.uid === 'string' && e.uid ? e.uid.slice(0, 40) : uid('e'), id: e.id, cost: D.cost, rarity: rar, lv: int(e.lv == null ? 0 : e.lv, 0, ECHO_MAX_LV[rar], 0) };
  if (e.set && (D.sets || []).includes(e.set)) o.set = e.set;
  if (isObj(e.main) && (X.main['cost' + D.cost] || []).includes(e.main.stat)) { o.main = { stat: e.main.stat }; const v = num(e.main.value); if (v != null) o.main.value = v; }
  if (Array.isArray(e.subs)) { const seen = new Set(); o.subs = e.subs.filter(s => isObj(s) && SUBS.includes(s.stat) && !seen.has(s.stat) && seen.add(s.stat)).slice(0, ECHO_SUB_SLOTS[rar]).map(s => { const x = { stat: s.stat }; const v = num(s.value); if (v != null) x.value = v; return x; }); if (!o.subs.length) delete o.subs; }
  if (e.planned) o.planned = true;
  if (isObj(e.src) && e.src.kind) o.src = { kind: String(e.src.kind).slice(0, 40), at: String(e.src.at || '').slice(0, 30) };
  return o;
}
function cleanTeam(t, X) {
  if (!isObj(t) || !Array.isArray(t.members)) return null;
  const m = t.members.filter(id => X.R[id]); if (m.length !== 3 || new Set(m.map(id => roverShared(id) ? 'rover' : id)).size !== 3) return null;
  const o = { uid: typeof t.uid === 'string' && t.uid ? t.uid.slice(0, 40) : uid('t'), name: String(t.name || '').trim().slice(0, 60) || 'My team', members: m };
  if (t.fav) o.fav = true; if (typeof t.notes === 'string' && t.notes.trim()) o.notes = t.notes.trim().slice(0, 500);
  if (typeof t.from === 'string' && /^guide:[a-z0-9-]{1,60}:[a-z0-9-]{1,60}$/.test(t.from)) o.from = t.from;
  return o;
}
function cleanBuild(b, X) {
  if (!isObj(b) || !X.R[b.resonator]) return null;
  const o = { uid: typeof b.uid === 'string' && b.uid ? b.uid.slice(0, 40) : uid('b'), resonator: b.resonator, name: String(b.name || '').trim().slice(0, 60) || 'Build plan' };
  if (typeof b.from === 'string' && /^guide:[a-z0-9-]{1,60}:[a-z0-9-]{1,60}$/.test(b.from)) o.from = b.from;
  if (typeof b.weapon === 'string' && X.W[b.weapon]) o.weapon = b.weapon;
  if (Array.isArray(b.sonata)) o.sonata = b.sonata.filter(s => X.S[s]).slice(0, 2);
  if (typeof b.mainEcho === 'string' && X.E[b.mainEcho]) o.mainEcho = b.mainEcho;
  if (typeof b.notes === 'string' && b.notes.trim()) o.notes = b.notes.trim().slice(0, 500);
  return o;
}

/* the whole roster: cleaned, references checked (a weapon or Echo is equipped by at most one Resonator, types match, cost fits) */
function clean(doc, X) {
  const out = blank(); if (!isObj(doc)) return out;
  out.updated = String(doc.updated || '');
  (Array.isArray(doc.weapons) ? doc.weapons : []).forEach(w => { const c = cleanWeapon(w, X); if (c && !out.weapons.some(x => x.uid === c.uid)) out.weapons.push(c); });
  (Array.isArray(doc.echoes) ? doc.echoes : []).forEach(e => { const c = cleanEcho(e, X); if (c && !out.echoes.some(x => x.uid === c.uid)) out.echoes.push(c); });
  const R = isObj(doc.resonators) ? doc.resonators : {};
  Object.keys(R).forEach(id => { const c = cleanRes(id, R[id], X); if (c && Object.keys(c).length) out.resonators[id] = c; });
  /* equipment references */
  const usedW = new Set(), usedE = new Set();
  Object.keys(out.resonators).sort().forEach(id => {
    const r = out.resonators[id], RD = X.R[id];
    if (r.weapon) { const w = out.weapons.find(x => x.uid === r.weapon); if (!w || usedW.has(w.uid) || (X.W[w.id] || {}).wt !== RD.wt) delete r.weapon; else usedW.add(w.uid); }
    if (r.echoes) { let cost = 0; r.echoes = r.echoes.filter(u => { const e = out.echoes.find(x => x.uid === u); if (!e || usedE.has(u) || cost + e.cost > MAX_ECHO_COST) return false; cost += e.cost; usedE.add(u); return true; }); if (!r.echoes.length) delete r.echoes; }
    if (r.mainEcho && !(r.echoes || []).includes(r.mainEcho)) delete r.mainEcho;
  });
  /* Rover: ownership and level are shared across its attributes */
  const rov = Object.keys(out.resonators).filter(roverShared);
  if (rov.length) { const src = rov.map(id => out.resonators[id]).sort((a, b) => (b.at || 0) - (a.at || 0))[0];
    rov.forEach(id => { const r = out.resonators[id]; if (src.own) r.own = src.own; if (src.lv != null) { r.lv = src.lv; r.asc = src.asc; } }); }
  (Array.isArray(doc.builds) ? doc.builds : []).forEach(b => { const c = cleanBuild(b, X); if (c && !out.builds.some(x => x.uid === c.uid)) out.builds.push(c); });
  (Array.isArray(doc.teams) ? doc.teams : []).forEach(t => { const c = cleanTeam(t, X); if (c && !out.teams.some(x => x.uid === c.uid)) out.teams.push(c); });
  return out;
}

/* problems the editor shows next to a field (the cleaner already refuses impossible values; these explain why) */
function checkEcho(e, X) {
  const P = [], D = X.E[e.id]; if (!D) return ['Unknown Echo'];
  if (e.main && !(X.main['cost' + D.cost] || []).includes(e.main.stat)) P.push(LABEL[e.main.stat] + ' can’t be the main stat of a ' + D.cost + '-cost Echo.');
  if (e.set && !(D.sets || []).includes(e.set)) P.push('This Echo can’t roll that Sonata set.');
  if (e.lv > ECHO_MAX_LV[e.rarity]) P.push('A ' + e.rarity + '★ Echo levels to ' + ECHO_MAX_LV[e.rarity] + ' at most.');
  if ((e.subs || []).length > ECHO_SUB_SLOTS[e.rarity]) P.push('A ' + e.rarity + '★ Echo has ' + ECHO_SUB_SLOTS[e.rarity] + ' substats at most.');
  return P;
}
function checkLoadout(r, doc, X, id) {
  const P = [], RD = X.R[id];
  if (r.weapon) { const w = doc.weapons.find(x => x.uid === r.weapon); if (w && (X.W[w.id] || {}).wt !== RD.wt) P.push((X.W[w.id] || {}).n + ' is a ' + (X.W[w.id] || {}).wt + '; ' + RD.n + ' uses ' + RD.wt + '.'); }
  const E = (r.echoes || []).map(u => doc.echoes.find(x => x.uid === u)).filter(Boolean), cost = E.reduce((a, e) => a + e.cost, 0);
  if (E.length > MAX_ECHOES) P.push('At most 5 Echoes.'); if (cost > MAX_ECHO_COST) P.push('Echo cost ' + cost + ' is over 12.');
  return P;
}
/* who has this weapon or Echo equipped (an item is equipped by at most one Resonator) */
const holder = (doc, kind, u) => Object.keys(doc.resonators).find(id => kind === 'w' ? doc.resonators[id].weapon === u : (doc.resonators[id].echoes || []).includes(u)) || null;
/* active Sonata bonuses from the equipped Echoes (counting different Echoes, as the game does) */
function sonataActive(r, doc, X) {
  const E = (r.echoes || []).map(u => doc.echoes.find(x => x.uid === u)).filter(Boolean), by = {};
  E.forEach(e => { if (!e.set) return; by[e.set] = by[e.set] || new Set(); by[e.set].add(e.id); });
  return Object.keys(by).map(s => ({ set: s, n: by[s].size, pieces: ((X.S[s] || {}).pc || [2, 5]).filter(p => by[s].size >= p) })).filter(x => x.pieces.length);
}

/* ---------- file: export and import ---------- */
function toFile(doc, X) { const c = clean(doc, X); c.updated = now(); return JSON.stringify(c, null, 1); }
/* reads a file's text; says what it is, or why it can't be used. Never throws. */
function readFile(text, X) {
  if (typeof text !== 'string' || text.length > 5e6) return { ok: false, why: 'That file is too large to be a roster file.' };
  if (/^\s*(<|MZ|#!|%PDF)/.test(text)) return { ok: false, why: 'That isn’t a JSON file.' };
  let j; try { j = JSON.parse(text); } catch (e) { return { ok: false, why: 'That file isn’t valid JSON.' }; }
  if (!isObj(j)) return { ok: false, why: 'That file doesn’t hold a roster.' };
  if (j.format === 'GOOD' || j.source === 'Genshin Optimizer' || (j.game && j.game !== GAME) || (isObj(j.characters) && !j.resonators)) return { ok: false, why: 'That is a Genshin file. My WuWa Roster only reads Wuthering Waves files.' };
  if (j.format !== FORMAT) return { ok: false, why: 'This isn’t a PawPixl WuWa roster file. Other formats get their own import option as they are tested.' };
  if (!(j.version >= 1 && j.version <= VERSION)) return { ok: false, why: 'This roster file is from a newer version of PawPixl. Reload the page and try again.' };
  const unknown = { resonators: Object.keys(isObj(j.resonators) ? j.resonators : {}).filter(id => !X.R[id]), weapons: (j.weapons || []).filter(w => !isObj(w) || !X.W[w.id]).length, echoes: (j.echoes || []).filter(e => !isObj(e) || !X.E[e.id]).length };
  return { ok: true, kind: 'pawpixl', doc: clean(j, X), unknown };
}

/* ---------- import plan: nothing changes until the player confirms ----------
   For each incoming record: "add" (not in the roster), "same", or "change" (with the fields that differ).
   A Resonator missing from the file is never treated as unowned and is never removed. Equipment is matched by its uid
   only, never by equal stats, so two identical-looking Echoes stay two Echoes. */
function plan(cur, inc) {
  const P = { resonators: [], weapons: [], echoes: [], builds: [], teams: [] }, eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const strip = r => { const o = Object.assign({}, r); delete o.at; delete o.src; return o; };
  Object.keys(inc.resonators).forEach(id => { const a = cur.resonators[id], b = inc.resonators[id];
    if (!a) P.resonators.push({ id, act: 'add', to: b }); else if (eq(strip(a), strip(b))) P.resonators.push({ id, act: 'same' });
    else P.resonators.push({ id, act: 'change', fields: [...new Set(Object.keys(strip(a)).concat(Object.keys(strip(b))))].filter(k => !eq(a[k], b[k])), from: a, to: b }); });
  ['weapons', 'echoes', 'builds', 'teams'].forEach(k => inc[k].forEach(x => { const a = cur[k].find(y => y.uid === x.uid);
    P[k].push(!a ? { uid: x.uid, act: 'add', to: x } : eq(strip(a), strip(x)) ? { uid: x.uid, act: 'same' } : { uid: x.uid, act: 'change', from: a, to: x }); }));
  return P;
}
/* applies the chosen parts of a plan. choice: "add" (only new records), "update" (new + changed), "replace" (the file's records win
   everywhere they exist; records only in the roster are kept). sel: optional set of keys "resonators:<id>" / "<kind>:<uid>" to apply. */
function apply(cur, inc, choice, sel, X) {
  const out = JSON.parse(JSON.stringify(cur)), P = plan(cur, inc), ok = (k, act) => act !== 'same' && (choice !== 'add' || act === 'add') && (!sel || sel.has(k));
  P.resonators.forEach(p => { if (ok('resonators:' + p.id, p.act)) out.resonators[p.id] = Object.assign({}, choice === 'replace' ? {} : out.resonators[p.id] || {}, inc.resonators[p.id], { at: Date.now() }); });
  ['weapons', 'echoes', 'builds', 'teams'].forEach(k => P[k].forEach(p => { if (!ok(k + ':' + p.uid, p.act)) return; const x = inc[k].find(y => y.uid === p.uid), i = out[k].findIndex(y => y.uid === p.uid); if (i >= 0) out[k][i] = x; else out[k].push(x); }));
  return clean(out, X);
}

/* ---------- read interface for future tools (Build Lab / Team Lab read these; nothing here calculates) ---------- */
function readResonator(doc, id, X) {
  const r = doc.resonators[id]; if (!r) return null; const RD = X.R[id] || {};
  const w = r.weapon ? doc.weapons.find(x => x.uid === r.weapon) : null;
  return { id, name: RD.n, attribute: RD.el, weaponType: RD.wt, rarity: RD.r, owned: r.own === 'own', level: r.lv == null ? null : r.lv, ascension: r.asc == null ? null : r.asc,
    resonanceChain: r.chain == null ? null : r.chain, forte: Object.assign({}, r.forte || {}), nodes: Object.assign({}, r.nodes || {}),
    weapon: w ? { id: w.id, level: w.lv, ascension: w.asc, rank: w.rank } : null,
    echoes: (r.echoes || []).map(u => doc.echoes.find(x => x.uid === u)).filter(Boolean).map(e => ({ id: e.id, cost: e.cost, rarity: e.rarity, level: e.lv, set: e.set || null, main: e.main || null, subs: e.subs || [], isMain: r.mainEcho === e.uid })),
    sonata: sonataActive(r, doc, X), panel: Object.assign({}, r.panel || {}), source: r.src ? r.src.kind : 'manual' };
}
const readTeams = doc => doc.teams.map(t => ({ name: t.name, members: t.members.slice(), favorite: !!t.fav, from: t.from || null }));

return { FORMAT, VERSION, GAME, ASC_CAP, FORTE, FORTE_N, OWN, SUBS, PANEL, ESUM, LABEL, ECHO_MAX_LV, ECHO_SUB_SLOTS, MAX_ECHO_COST, MAX_ECHOES,
  blank, index, clean, cleanRes, cleanWeapon, cleanEcho, cleanTeam, cleanBuild, checkEcho, checkLoadout, holder, sonataActive, NODE_COLS, toFile, readFile, plan, apply, readResonator, readTeams, uid, roverShared };
});
