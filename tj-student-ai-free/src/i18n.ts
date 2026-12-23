import type { Lang, Tri } from './types';
let cur: Lang = 0;
export const setLang = (l: Lang) => { cur = l; document.documentElement.lang = ['tg', 'ru', 'en'][l]; };
export const getLang = () => cur;
export const T = (tg: string, ru: string, en: string) => [tg, ru, en][cur];
export const tr = (t: Tri) => t[cur];
export const LANGS: Tri = ['Тоҷикӣ', 'Русский', 'English'];
