/* Нигоҳдории маълумот дар дастгоҳ (бе интернет):
   localStorage — танзимот, пешрафт, ихтироот (матн);
   IndexedDB — аксҳо ва расмҳо. Агар IndexedDB дастрас набошад, аксҳо дар хотираи муваққатӣ мемонанд. */
'use strict';
window.Store = (function () {
  const KEY = 'tia:v1';
  const def = () => ({
    lang: 'tg', theme: 'dark', fs: 16, name: '',
    lessons: {}, lq: {}, exams: {}, favs: [], builds: {}, notes: [], inv: [],
    act: {}, calcN: 0, simN: 0, codeSeen: {}, plan: {}, myResults: {},
  });
  let st = def();
  let lsOk = true;
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) st = Object.assign(def(), JSON.parse(raw));
  } catch (e) { lsOk = false; }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); return true; } catch (e) { lsOk = false; return false; } };
  const today = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  const touch = () => { const t = today(); st.act[t] = (st.act[t] || 0) + 1; save(); };

  /* IndexedDB барои аксҳо */
  let dbp = null; const mem = new Map();
  function idb() {
    if (dbp) return dbp;
    dbp = new Promise((res) => {
      try {
        const r = indexedDB.open('tia-media', 1);
        r.onupgradeneeded = () => r.result.createObjectStore('m');
        r.onsuccess = () => res(r.result);
        r.onerror = () => res(null);
      } catch (e) { res(null); }
    });
    return dbp;
  }
  async function put(k, v) {
    const db = await idb();
    if (!db) { mem.set(k, v); return false; }
    return new Promise((res) => { try { const tx = db.transaction('m', 'readwrite'); tx.objectStore('m').put(v, k); tx.oncomplete = () => res(true); tx.onerror = () => { mem.set(k, v); res(false); }; } catch (e) { mem.set(k, v); res(false); } });
  }
  async function get(k) {
    const db = await idb();
    if (!db) return mem.get(k) || null;
    return new Promise((res) => { try { const r = db.transaction('m').objectStore('m').get(k); r.onsuccess = () => res(r.result || mem.get(k) || null); r.onerror = () => res(mem.get(k) || null); } catch (e) { res(mem.get(k) || null); } });
  }
  async function del(k) {
    mem.delete(k);
    const db = await idb(); if (!db) return;
    return new Promise((res) => { try { const tx = db.transaction('m', 'readwrite'); tx.objectStore('m').delete(k); tx.oncomplete = () => res(); tx.onerror = () => res(); } catch (e) { res(); } });
  }
  async function keys(prefix) {
    const db = await idb();
    if (!db) return [...mem.keys()].filter((k) => k.startsWith(prefix));
    return new Promise((res) => { try { const r = db.transaction('m').objectStore('m').getAllKeys(); r.onsuccess = () => res((r.result || []).filter((k) => String(k).startsWith(prefix))); r.onerror = () => res([]); } catch (e) { res([]); } });
  }
  async function clearAll() {
    mem.clear();
    const db = await idb(); if (!db) return;
    return new Promise((res) => { try { const tx = db.transaction('m', 'readwrite'); tx.objectStore('m').clear(); tx.oncomplete = () => res(); tx.onerror = () => res(); } catch (e) { res(); } });
  }

  /* Фишурдани акс то 1280 px (JPEG) — барои сарфаи ҷой */
  function compress(file, max = 1280, q = 0.78) {
    return new Promise((res, rej) => {
      const fr = new FileReader();
      fr.onload = () => {
        const img = new Image();
        img.onload = () => {
          const k = Math.min(1, max / Math.max(img.width, img.height));
          const c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
          c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
          res(c.toDataURL('image/jpeg', q));
        };
        img.onerror = rej; img.src = fr.result;
      };
      fr.onerror = rej; fr.readAsDataURL(file);
    });
  }

  return {
    get s() { return st; }, save, touch, today, lsOk: () => lsOk,
    reset() { st = def(); save(); return clearAll(); },
    replace(obj) { st = Object.assign(def(), obj); save(); },
    media: { put, get, del, keys, clearAll, idbOk: async () => !!(await idb()) },
    compress,
  };
})();
