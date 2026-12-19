'use strict';
/* EXAM MASTER – базаи маълумоти доимӣ (IndexedDB), ҳисобҳо, такрори фосилавӣ, нусхаи эҳтиётӣ */
const DB = {
  stores: ['kv', 'users', 'subjects', 'topics', 'questions', 'attempts', 'progress', 'snapshots'], db: null, mem: null,
  async open() {
    try {
      this.db = await new Promise((res, rej) => {
        const r = indexedDB.open('exam-master-mhhi', 1);
        r.onupgradeneeded = () => this.stores.forEach(s => { if (!r.result.objectStoreNames.contains(s)) r.result.createObjectStore(s, { keyPath: 'id' }); });
        r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); r.onblocked = () => rej(new Error('blocked'));
      });
      this.db.onversionchange = () => this.db.close();
    } catch (e) { this.mem = {}; this.stores.forEach(s => this.mem[s] = new Map()); }   // ҳолати махфӣ: танҳо дар хотира
  },
  tx(stores, mode, fn) {
    return new Promise((res, rej) => { const t = this.db.transaction(stores, mode); let out; t.oncomplete = () => res(out); t.onerror = t.onabort = () => rej(t.error); out = fn(t); });
  },
  async all(s) {
    if (this.mem) return [...this.mem[s].values()];
    return new Promise((res, rej) => { const r = this.db.transaction(s).objectStore(s).getAll(); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
  },
  async put(s, rows) {
    rows = [].concat(rows); if (!rows.length) return;
    if (this.mem) return rows.forEach(r => this.mem[s].set(r.id, r));
    await this.tx([s], 'readwrite', t => { const o = t.objectStore(s); rows.forEach(r => o.put(r)); });
  },
  async del(s, ids) {
    ids = [].concat(ids); if (this.mem) return ids.forEach(i => this.mem[s].delete(i));
    await this.tx([s], 'readwrite', t => { const o = t.objectStore(s); ids.forEach(i => o.delete(i)); });
  }
};

const S = { kv: {}, users: [], subjects: [], topics: [], sections: [], q: new Map(), attempts: [], prog: new Map(), user: null };
const setKV = (id, v) => { S.kv[id] = v; return DB.put('kv', { id, v }); };
const isAdmin = () => S.user && S.user.role === 'admin';
const PREF = { lang: 'tj', theme: 'auto', shuffle: false, perQ: 60 };
const pref = k => (S.user && S.user.prefs && S.user.prefs[k]) ?? S.kv['pref:' + k] ?? PREF[k];
async function setPref(k, v) { if (S.user) { S.user.prefs = { ...S.user.prefs, [k]: v }; await DB.put('users', S.user); } await setKV('pref:' + k, v); }

async function boot() {
  await DB.open();
  (await DB.all('kv')).forEach(r => S.kv[r.id] = r.v);
  S.users = await DB.all('users'); S.subjects = await DB.all('subjects'); S.topics = await DB.all('topics');
  (await DB.all('questions')).forEach(q => S.q.set(q.id, q));
  await seedPacks();
  S.sections = S.kv.sections || [];
  const u = S.users.find(x => x.id === S.kv.session); if (u) await enter(u);
  try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist().then(p => S.persisted = p); } catch (e) { /* ихтиёрӣ */ }
}
/** Бастаҳои саволҳо: саволҳои нав илова мешаванд, пешрафт ва таҳрири Admin нигоҳ дошта мешавад, чизе нест намешавад */
async function seedPacks() {
  for (const p of window.EM_PACKS || []) {
    if ((S.kv['pack:' + p.id] || 0) >= p.ver) continue;
    const subs = [], tops = [], qs = [];
    if (!S.subjects.some(s => s.id === p.subject.id)) { const s = { ...p.subject, created: Date.now(), src: 'original' }; S.subjects.push(s); subs.push(s); }
    p.topics.forEach((t, i) => { const id = p.subject.id + ':' + t.id; if (!S.topics.some(x => x.id === id)) { const r = { id, sid: p.subject.id, sec: p.subject.id + ':' + t.sec, name: t.name, nameRu: t.nameRu, ord: i }; S.topics.push(r); tops.push(r); } });
    const sec = (S.kv.sections || []).filter(x => x.sid !== p.subject.id).concat((p.sections || []).map(x => ({ id: p.subject.id + ':' + x.id, sid: p.subject.id, name: x.name, nameRu: x.nameRu })));
    p.questions.forEach(x => {
      const id = `${p.id}:${x.n}`, old = S.q.get(id); if (old && (old.edited || old.del)) return;
      const r = { id, sid: p.subject.id, tid: p.subject.id + ':' + x.t, n: x.n, q: x.q, o: x.o, a: x.a ?? null, src: 'original', pack: p.id, upd: 0 };
      ['orig', 'flag', 'note', 'noteRu', 'exp'].forEach(k => { if (x[k]) r[k] = x[k]; }); if (x.dup) r.dup = p.id + ':' + x.dup;
      if (old && old.checked) { r.checked = true; delete r.flag; }
      S.q.set(id, r); qs.push(r);
    });
    await DB.put('subjects', subs); await DB.put('topics', tops); await DB.put('questions', qs); await setKV('sections', sec); await setKV('pack:' + p.id, p.ver);
  }
}

/* ── Ҳисобҳо ── */
const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
async function hashPw(pw, salt) {
  const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(pw), 'PBKDF2', false, ['deriveBits']);
  return hex(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: new TextEncoder().encode(salt), iterations: 120000 }, k, 256));
}
const newSalt = () => hex(crypto.getRandomValues(new Uint8Array(16)));
const newCode = () => [...crypto.getRandomValues(new Uint8Array(8))].map(x => x % 10).join('').replace(/(\d{4})/, '$1-');
async function setPassword(u, pw) {
  if (!pw) { delete u.salt; delete u.hash; delete u.rhash; await DB.put('users', u); return null; }
  const code = newCode(); u.salt = newSalt(); u.hash = await hashPw(pw, u.salt); u.rhash = await hashPw(code, u.salt); await DB.put('users', u); return code;
}
async function createUser(name, pw) {
  const u = { id: uid('u'), name, role: S.users.length ? 'student' : 'admin', created: Date.now(), prefs: { lang: LANG } };
  S.users.push(u); const code = await setPassword(u, pw); return { u, code };
}
async function enter(u) {
  S.user = u; LANG = pref('lang');
  S.attempts = (await DB.all('attempts')).filter(a => a.uid === u.id).sort((a, b) => a.at - b.at);
  S.prog = new Map((await DB.all('progress')).filter(p => p.uid === u.id).map(p => [p.qid, p]));
  await setKV('session', u.id); autoSnapshot();
}
async function leave() { S.user = null; S.attempts = []; S.prog = new Map(); await setKV('session', null); }
async function deleteUser(id) {
  const at = (await DB.all('attempts')).filter(a => a.uid === id).map(a => a.id), pr = (await DB.all('progress')).filter(a => a.uid === id).map(a => a.id);
  await DB.del('attempts', at); await DB.del('progress', pr); await DB.del('users', id); await DB.del('kv', 'run:' + id); S.users = S.users.filter(u => u.id !== id);
}

/* ── Саволҳо ── */
const live = () => [...S.q.values()].filter(q => !q.del);
const ready = q => !q.del && q.a !== null && q.a !== undefined && q.o.length > 1;
const inScope = (sid, tid) => live().filter(q => (!sid || q.sid === sid) && (!tid || q.tid === tid || (S.topics.find(t => t.id === q.tid) || {}).sec === tid));
const topicsOf = sid => S.topics.filter(t => t.sid === sid).sort((a, b) => (a.ord ?? 999) - (b.ord ?? 999));
const topicName = id => nm(S.topics.find(t => t.id === id)) || _('Бе мавзӯъ', 'Без темы');
const subjName = id => nm(S.subjects.find(t => t.id === id)) || _('Фани нестшуда', 'Удалённый предмет');
/** Саволҳои такрорӣ (dup) дар як имтиҳон танҳо як бор меоянд */
function uniquePool(list) { const seen = new Set(); return list.filter(q => { const k = q.dup || q.id; if (seen.has(k)) return false; seen.add(k); return true; }); }
const pickExam = (sid, tid, n) => uniquePool(shuffle(inScope(sid, tid).filter(ready))).slice(0, n);
const examSize = (sid, tid) => uniquePool(inScope(sid, tid).filter(ready)).length;
async function saveQ(q) { q.upd = Date.now(); if (q.pack) q.edited = true; S.q.set(q.id, q); await DB.put('questions', q); }

/* ── Такрори фосилавӣ: сатҳ 0…6, фосила аз 10 дақиқа то 90 рӯз ── */
const STEP = [10 * MIN, DAY, 3 * DAY, 7 * DAY, 16 * DAY, 35 * DAY, 90 * DAY], MASTER = 3;
const P = id => S.prog.get(id);
function grade(qid, ok, at = Date.now()) {
  const p = P(qid) || { id: S.user.id + '|' + qid, uid: S.user.id, qid, seen: 0, ok: 0, bad: 0, streak: 0, lvl: 0 };
  const first = !p.seen; p.seen++; p.last = at;
  if (ok) { p.ok++; p.streak++; p.lvl = Math.min(6, first ? 2 : p.lvl + 1); } else { p.bad++; p.streak = 0; p.lvl = 0; p.lastBad = at; }
  p.due = at + STEP[p.lvl]; S.prog.set(qid, p); return p;
}
const saveProg = ids => DB.put('progress', ids.map(P).filter(Boolean));
const isMaster = p => !!p && p.lvl >= MASTER;
const isWrong = p => !!p && p.bad > 0 && p.lvl < MASTER;
const isHard = p => !!p && p.lvl < MASTER && (p.bad >= 2 || (p.seen >= 2 && p.bad / p.seen >= 0.4));
const isDue = p => !!p && p.seen > 0 && p.due <= Date.now();
const isLearning = p => !!p && p.seen > 0 && p.lvl < MASTER;
const groups = sid => { const g = { wrong: [], hard: [], learning: [], master: [], due: [], fresh: [] }; for (const q of inScope(sid).filter(ready)) { const p = P(q.id); if (isWrong(p)) g.wrong.push(q); if (isHard(p)) g.hard.push(q); if (isLearning(p)) g.learning.push(q); if (isMaster(p)) g.master.push(q); if (isDue(p)) g.due.push(q); if (!p || !p.seen) g.fresh.push(q); } return g; };
/** Навбати такрор: хато → душвор → саволҳое, ки вақташон расидааст */
function reviewQueue(sid) {
  const g = groups(sid), rank = q => { const p = P(q.id); return (isWrong(p) ? 0 : isHard(p) ? 1 : 2) * 1e14 + p.due; };
  return [...new Set([...g.wrong, ...g.hard, ...g.due])].sort((a, b) => rank(a) - rank(b));
}
const WEIGHT = [0.1, 0.35, 0.7, 1, 1, 1, 1];
function readiness(sid, tid) { const l = inScope(sid, tid).filter(ready); return l.length ? Math.round(l.reduce((s, q) => s + (P(q.id) ? WEIGHT[P(q.id).lvl] : 0), 0) / l.length * 100) : 0; }

/* ── Баҳогузорӣ: системаи 100-балла ── */
const GRADES = [[95, 'A'], [90, 'A−'], [85, 'B+'], [80, 'B'], [75, 'B−'], [70, 'C+'], [65, 'C'], [60, 'C−'], [55, 'D+'], [50, 'D'], [45, 'FX'], [0, 'F']];
const letter = p => GRADES.find(g => p >= g[0])[1];
const word = p => p >= 90 ? _('Аъло', 'Отлично') : p >= 75 ? _('Хуб', 'Хорошо') : p >= 50 ? _('Қаноатбахш', 'Удовлетворительно') : _('Ғайриқаноатбахш', 'Неудовлетворительно');
const tone = p => p >= 75 ? 'good' : p >= 50 ? 'mid' : 'bad';
const exams = () => S.attempts.filter(a => a.mode === 'exam' || a.mode === 'final');
const modeName = m => ({ exam: _('Имтиҳон', 'Экзамен'), final: _('Санҷиши ниҳоӣ', 'Итоговая проверка'), study: _('Омӯзиш', 'Обучение'), review: _('Такрор', 'Повторение') }[m]);

function topicStats(sid) {
  return topicsOf(sid).map(t => {
    const l = inScope(sid, t.id).filter(ready); let ok = 0, all = 0, m = 0, w = 0;
    l.forEach(q => { const p = P(q.id); if (p) { ok += p.ok; all += p.ok + p.bad; if (isMaster(p)) m++; if (isWrong(p)) w++; } });
    return { t, total: l.length, answered: all, acc: all ? ok / all * 100 : null, master: m, wrong: w, ready: readiness(sid, t.id) };
  });
}

/* ── Нусхаи эҳтиётӣ ── */
const ownQ = () => [...S.q.values()].filter(q => !q.pack || q.edited || q.del || q.checked);
async function makeBackup(allUsers) {
  const keep = x => allUsers || x.uid === S.user.id;
  return { app: 'EXAM MASTER: Механизмҳои ҳимояи ҳуқуқи инсон', kind: 'backup', ver: 1, at: Date.now(), users: allUsers ? S.users : [S.user], subjects: S.subjects, topics: S.topics, sections: S.sections, questions: ownQ(), attempts: (await DB.all('attempts')).filter(keep), progress: (await DB.all('progress')).filter(keep) };
}
/** Барқароркунӣ: маълумот якҷоя мешавад, натиҷаҳои мавҷуда нест намешаванд */
async function restoreBackup(b) {
  if (!b || b.app !== 'EXAM MASTER: Механизмҳои ҳимояи ҳуқуқи инсон' || b.kind !== 'backup' || !Array.isArray(b.users)) throw new Error(_('Ин файл нусхаи эҳтиётии «EXAM MASTER: Механизмҳои ҳимояи ҳуқуқи инсон» нест', 'Это не резервная копия «EXAM MASTER: Механизмы защиты прав человека»'));
  const map = {}, nu = [];
  b.users.forEach(u => { const same = S.users.find(x => x.id === u.id) || S.users.find(x => x.name.trim().toLowerCase() === u.name.trim().toLowerCase()); if (same) map[u.id] = same.id; else { map[u.id] = u.id; const r = { ...u, role: S.users.length ? (u.role === 'admin' && !S.users.some(x => x.role === 'admin') ? 'admin' : 'student') : u.role }; S.users.push(r); nu.push(r); } });
  if (S.users.length && !S.users.some(u => u.role === 'admin')) { S.users[0].role = 'admin'; nu.push(S.users[0]); }
  const add = (cur, rows) => rows.filter(r => !cur.some(x => x.id === r.id));
  const s = add(S.subjects, b.subjects || []), t = add(S.topics, b.topics || []); S.subjects.push(...s); S.topics.push(...t);
  const sec = (S.kv.sections || []).concat(add(S.kv.sections || [], b.sections || [])); S.sections = sec;
  const q = (b.questions || []).filter(x => !S.q.has(x.id) || (S.q.get(x.id).upd || 0) < (x.upd || 0) || x.del || x.checked); q.forEach(x => S.q.set(x.id, x));
  const at = (b.attempts || []).map(a => ({ ...a, uid: map[a.uid] || a.uid }));
  const have = new Map((await DB.all('progress')).map(p => [p.id, p]));
  const pr = (b.progress || []).map(p => { const u = map[p.uid] || p.uid; return { ...p, uid: u, id: u + '|' + p.qid }; }).filter(p => !have.has(p.id) || (have.get(p.id).last || 0) < (p.last || 0));
  await DB.put('users', nu); await DB.put('subjects', s); await DB.put('topics', t); await setKV('sections', sec); await DB.put('questions', q); await DB.put('attempts', at); await DB.put('progress', pr);
  if (S.user) await enter(S.user);
  return { users: nu.length, questions: q.length, attempts: at.length, progress: pr.length };
}
/** Ҳар рӯз як нусхаи худкор дар худи дастгоҳ; 5 нусхаи охирин */
async function autoSnapshot() {
  try {
    const day = isoDay(); if (S.kv.snapDay === day || !S.users.length) return; const b = await makeBackup(true); if (!b.attempts.length && !b.progress.length && !b.questions.length) return;
    await DB.put('snapshots', { id: day, at: Date.now(), data: b }); await setKV('snapDay', day);
    const old = (await DB.all('snapshots')).map(x => x.id).sort().slice(0, -5); if (old.length) await DB.del('snapshots', old);
  } catch (e) { console.warn('snapshot', e); }
}
