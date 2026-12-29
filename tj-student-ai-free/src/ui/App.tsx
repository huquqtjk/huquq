import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { C, type Ctx } from './ctx';
import { Ic, Overlay, toast } from './kit';
import { LANGS, setLang, T } from '../i18n';
import { defSettings, delDoc, delFile, emptyProfile, getKV, getLogos, listDocs, listFiles, putDoc, putFile, setKV, uid } from '../db';
import type { Doc, LibFile, Profile, Settings } from '../types';
import { importFile, ImportError } from '../engine/import';
import { dims } from '../export/blocks';
import { aiState, onAI } from '../engine/ai';
import { typeOf } from '../engine/templates';
import { Home, CreateList, More, About } from './Home';
import { CreateForm } from './Create';
import { Editor } from './Editor';
import { Assistant } from './Assistant';
import { Library, Analyze } from './Library';
import { ProfilePage, SettingsPage } from './Settings';
const read = () => location.hash.replace(/^#\/?/, '') || 'home';
export function App({ onReady }: { onReady: () => void }) {
  const [route, setRoute] = useState(read()); const [ok, setOk] = useState(false); const [on, setOn] = useState(navigator.onLine);
  const [docs, sDocs] = useState<Doc[]>([]), [files, sFiles] = useState<LibFile[]>([]), [profile, sProf] = useState<Profile>(emptyProfile), [settings, sSet] = useState<Settings>(defSettings), [logos, sLogos] = useState<Record<string, string>>({}); const [, tick] = useState(aiState());
  const reload = useCallback(async () => { const [d, f, p, s, l] = await Promise.all([listDocs(), listFiles(), getKV('profile', emptyProfile), getKV('settings', defSettings), getLogos()]); setLang(s.lang); sDocs(d); sFiles(f); sProf({ ...emptyProfile, ...p }); sSet({ ...defSettings, ...s }); sLogos(l); }, []);
  useEffect(() => { reload().then(() => { setOk(true); onReady(); }).catch(() => { setOk(true); onReady(); setTimeout(() => toast(T('Пойгоҳи маълумот дастрас нест. Реҷаи хусусии браузерро хомӯш кунед.', 'База данных недоступна. Отключите приватный режим браузера.', 'Storage is unavailable. Turn off private browsing.'), true), 300); });
    const h = () => { setRoute(read()); scrollTo(0, 0); }; const n = () => setOn(navigator.onLine); addEventListener('hashchange', h); addEventListener('online', n); addEventListener('offline', n); const u = onAI(s => tick(s)); return () => { removeEventListener('hashchange', h); removeEventListener('online', n); removeEventListener('offline', n); u(); }; }, []);
  useEffect(() => { const m = matchMedia('(prefers-color-scheme:dark)'); const f = () => { document.documentElement.dataset.theme = settings.theme === 'auto' ? (m.matches ? 'dark' : 'light') : settings.theme; }; f(); m.addEventListener('change', f); return () => m.removeEventListener('change', f); }, [settings.theme]);
  useEffect(() => { document.documentElement.style.setProperty('--fs', String(settings.fs || 1)); }, [settings.fs]);
  const ctx: Ctx = useMemo(() => ({ docs, files, profile, settings, logos, reload,
    saveDoc: async d => { try { await putDoc(d); sDocs(o => [d, ...o.filter(x => x.id !== d.id)].sort((a, b) => b.updated - a.updated)); void navigator.storage?.persist?.(); } catch { toast(T('Нигоҳ дошта нашуд: ҷой дар дастгоҳ кам аст', 'Не сохранено: мало места на устройстве', 'Not saved: the device is low on space'), true); throw new Error('save'); } },
    removeDoc: async id => { await delDoc(id); sDocs(o => o.filter(x => x.id !== id)); },
    addFiles: async fs => { const out: LibFile[] = []; for (const f of fs) { try { const r = await importFile(f); await putFile(r); out.push(r); sFiles(o => [r, ...o]); if (r.fixedFont) toast(T('Ҳарфҳои кӯҳнаи Times New Roman Tj ба ҳарфҳои дурусти тоҷикӣ гардонида шуданд', 'Старая кодировка Times New Roman Tj преобразована', 'Old Times New Roman Tj letters were converted')); } catch (e) { const c = e instanceof ImportError ? e.code : 'bad'; toast(`${f.name}: ` + ({ type: T('танҳо PDF, DOCX ва TXT қабул мешавад', 'поддерживаются только PDF, DOCX и TXT', 'only PDF, DOCX and TXT are supported'), empty: T('дар файл матн нест', 'в файле нет текста', 'the file has no text'), scan: T('ин PDF сканшуда аст: дар он матн нест, танҳо расм. Версияи матнии онро ворид кунед', 'это скан: в PDF нет текста, только изображения. Загрузите текстовую версию', 'this PDF is a scan: it has images, not text. Load a text version'), bad: T('файл кушода нашуд, шояд вайрон бошад', 'файл не открылся, возможно, он повреждён', 'the file could not be opened; it may be damaged'), big: T('файл аз 80 MB калонтар аст', 'файл больше 80 МБ', 'the file is larger than 80 MB'), pass: T('PDF бо парол баста шудааст', 'PDF защищён паролем', 'the PDF is password-protected') } as const)[c], true); } } return out; },
    addText: async (name, text) => { const f: LibFile = { id: uid(), name, ext: 'txt', size: new Blob([text]).size, text, pages: 0, added: Date.now() }; await putFile(f); sFiles(o => [f, ...o]); return f; },
    removeFile: async id => { await delFile(id); sFiles(o => o.filter(x => x.id !== id)); }, setProfile: async p => { await setKV('profile', p); sProf(p); }, setSettings: async s => { setLang(s.lang); await setKV('settings', s); sSet(s); },
    setLogo: async (inst, f) => { const l = { ...logos }; if (f) { const u = await new Promise<string>((r, j) => { const x = new FileReader(); x.onload = () => r(String(x.result)); x.onerror = j; x.readAsDataURL(f); }); l[inst] = (await dims(u)).url; } else delete l[inst]; await setKV('logos', l); sLogos(l); } }), [docs, files, profile, settings, logos]);
  if (!ok) return null;
  const [a, b] = route.split('/'); const doc = a === 'doc' ? docs.find(d => d.id === b) : undefined;
  const titles: Record<string, string> = { home: 'TJ STUDENT AI FREE', create: b ? typeOf(b).name[settings.lang] : T('Сохтани мавод', 'Создать материал', 'Create'), ai: 'AI Assistant', lib: T('Китобхона', 'Библиотека', 'Library'), scan: T('Таҳлили файл', 'Анализ файла', 'File analysis'), profile: T('Профил', 'Профиль', 'Profile'), settings: T('Танзимот', 'Настройки', 'Settings'), about: T('Дар бораи барнома', 'О приложении', 'About'), more: T('Бештар', 'Ещё', 'More'), doc: doc ? typeOf(doc.type).name[settings.lang] : T('Ҳуҷҷат', 'Документ', 'Document') };
  const nav: [string, string, string, string][] = [['home', 'home', T('Асосӣ', 'Главная', 'Home'), ''], ['create', 'plus', T('Сохтан', 'Создать', 'Create'), ''], ['ai', 'ai', 'AI', ''], ['lib', 'lib', T('Китобхона', 'Библиотека', 'Library'), ''], ['more', 'more', T('Бештар', 'Ещё', 'More'), 'narrow'], ['scan', 'scan', T('Таҳлили файл', 'Анализ файла', 'File analysis'), 'wide'], ['create/pres', 'slides', T('Презентатсия', 'Презентация', 'Presentation'), 'wide'], ['profile', 'user', T('Профил', 'Профиль', 'Profile'), 'wide'], ['settings', 'gear', T('Танзимот', 'Настройки', 'Settings'), 'wide'], ['about', 'info', T('Дар бораи барнома', 'О приложении', 'About'), 'wide']];
  const cur = (k: string) => k === route || (k === a && !(route === 'create/pres' && k === 'create')) || (k === 'home' && a === 'doc') || (k === 'more' && ['scan', 'profile', 'settings', 'about'].includes(a));
  const top = ['home', 'create', 'ai', 'lib', 'more'].includes(route);
  return <C.Provider value={ctx}><div className="app" key={settings.lang}>
    <header className="top">{top ? <img src="./icons/icon-192.png" alt="" /> : <button className="ib" aria-label={T('Бозгашт', 'Назад', 'Back')} onClick={() => history.length > 1 ? history.back() : (location.hash = '#/home')}><Ic n="back" /></button>}<h1>{titles[a] || titles.home}</h1><span className="net">{on ? T('Онлайн', 'Онлайн', 'Online') : T('Оффлайн', 'Офлайн', 'Offline')}</span></header>
    <main className="main">{a === 'create' ? (b ? <CreateForm key={b} type={b} /> : <CreateList />) : a === 'doc' ? (doc ? <Editor key={b} doc={doc} /> : <p>{T('Ҳуҷҷат ёфт нашуд.', 'Документ не найден.', 'Document not found.')}</p>) : a === 'ai' ? <Assistant /> : a === 'lib' ? <Library /> : a === 'scan' ? <Analyze id={b} /> : a === 'profile' ? <ProfilePage /> : a === 'settings' ? <SettingsPage /> : a === 'about' ? <About /> : a === 'more' ? <More /> : <Home />}</main>
    <nav className="nav" aria-label={T('Саҳифаҳо', 'Разделы', 'Sections')}>{nav.map(([k, i, t, c]) => <a key={k} href={'#/' + k} className={c + (cur(k) ? ' on' : '')} aria-current={cur(k) ? 'page' : undefined}><Ic n={i} />{t}</a>)}</nav></div><Overlay /></C.Provider>;
}
export { LANGS };
