"use client";
import { createContext, useCallback, useContext, useEffect, useState } from "react";

export type Lang = "tg" | "ru" | "en";

const dict = {
  tg: {
    app: "ФАКУЛТЕТИ ЭЛЕКТРОНИИ ҲУҚУҚШИНОСӢ", faculty_short: "Факултети ҳуқуқшиносии ДМТ",
    home: "Асосӣ", dashboard: "Саҳифаи ман", faculty: "Факултет", departments: "Кафедраҳо", teachers: "Омӯзгорон",
    courses: "Курсҳои 1–4", subjects: "Фанҳо", schedule: "Ҷадвали дарсҳо", library: "Китобхонаи электронӣ",
    audio: "Китобхонаи аудиоӣ", legislation: "Маркази қонунгузорӣ", practice: "Лабораторияи ҳуқуқӣ",
    simulator: "Симулятори мақомот", languages: "Академияи забонҳо", ai: "TJ LAW AI", exams: "Имтиҳон ва тест",
    documents: "Таҳияи ҳуҷҷатҳо", assignments: "Супоришҳо", b_home: "Асосӣ", b_schedule: "Ҷадвал", b_library: "Китобхона", b_ai: "AI", research: "Маркази илмӣ", career: "Касбомӯзӣ ва кор", profile: "Профил",
    notifications: "Огоҳиномаҳо", admin: "Идоракунӣ", news: "Ахбор", login: "Воридшавӣ", logout: "Баромад",
    register: "Сабти ном", search: "Ҷустуҷӯ", save: "Нигоҳ доштан", cancel: "Бекор кардан", create: "Илова кардан",
    edit: "Таҳрир", delete: "Нест кардан", loading: "Бор шуда истодааст…", empty: "Ҳоло маълумот нест",
    more: "Муфассал", back: "Бозгашт", today_lesson: "Дарси имрӯза", study: "Таҳсил", resources: "Захираҳо",
    practice_group: "Амалия", system: "Система", theme: "Мавзӯи ранг", language: "Забон",
    origin_official: "Манбаи расмӣ", origin_verified: "Тасдиқшуда", origin_pending: "Интизори тасдиқ", origin_demo: "DEMO",
    offline: "Шумо офлайн ҳастед — маводи қаблан кушодашуда дастрас аст.", install: "Насб кардан",
  },
  ru: {
    app: "ЭЛЕКТРОННЫЙ ЮРИДИЧЕСКИЙ ФАКУЛЬТЕТ", faculty_short: "Юридический факультет ТНУ",
    home: "Главная", dashboard: "Моя страница", faculty: "Факультет", departments: "Кафедры", teachers: "Преподаватели",
    courses: "Курсы 1–4", subjects: "Дисциплины", schedule: "Расписание", library: "Электронная библиотека",
    audio: "Аудиобиблиотека", legislation: "Законодательство", practice: "Правовая лаборатория",
    simulator: "Симулятор органов", languages: "Академия языков", ai: "TJ LAW AI", exams: "Экзамены и тесты",
    documents: "Подготовка документов", assignments: "Задания", b_home: "Главная", b_schedule: "Расписание", b_library: "Библиотека", b_ai: "AI", research: "Научный центр", career: "Карьера", profile: "Профиль",
    notifications: "Уведомления", admin: "Администрирование", news: "Новости", login: "Вход", logout: "Выход",
    register: "Регистрация", search: "Поиск", save: "Сохранить", cancel: "Отмена", create: "Добавить",
    edit: "Изменить", delete: "Удалить", loading: "Загрузка…", empty: "Пока нет данных",
    more: "Подробнее", back: "Назад", today_lesson: "Урок дня", study: "Учёба", resources: "Ресурсы",
    practice_group: "Практика", system: "Система", theme: "Тема", language: "Язык",
    origin_official: "Официальный источник", origin_verified: "Проверено", origin_pending: "Ожидает проверки", origin_demo: "DEMO",
    offline: "Вы офлайн — доступны ранее открытые материалы.", install: "Установить",
  },
  en: {
    app: "ELECTRONIC FACULTY OF LAW", faculty_short: "TNU Faculty of Law",
    home: "Home", dashboard: "My page", faculty: "Faculty", departments: "Departments", teachers: "Teachers",
    courses: "Years 1–4", subjects: "Subjects", schedule: "Timetable", library: "E-library",
    audio: "Audio library", legislation: "Legal database", practice: "Legal lab",
    simulator: "Agency simulator", languages: "Language academy", ai: "TJ LAW AI", exams: "Exams & tests",
    documents: "Document centre", assignments: "Assignments", b_home: "Home", b_schedule: "Timetable", b_library: "Library", b_ai: "AI", research: "Research", career: "Career", profile: "Profile",
    notifications: "Notifications", admin: "Admin", news: "News", login: "Sign in", logout: "Sign out",
    register: "Register", search: "Search", save: "Save", cancel: "Cancel", create: "Add",
    edit: "Edit", delete: "Delete", loading: "Loading…", empty: "No data yet",
    more: "Details", back: "Back", today_lesson: "Today's lesson", study: "Study", resources: "Resources",
    practice_group: "Practice", system: "System", theme: "Theme", language: "Language",
    origin_official: "Official source", origin_verified: "Verified", origin_pending: "Pending verification", origin_demo: "DEMO",
    offline: "You are offline — previously opened materials are available.", install: "Install",
  },
};

export type DictKey = keyof typeof dict.tg;

const Ctx = createContext<{ lang: Lang; setLang: (l: Lang) => void; t: (k: DictKey) => string }>({
  lang: "tg", setLang: () => {}, t: (k) => dict.tg[k],
});

export function I18nProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<Lang>("tg");
  useEffect(() => {
    const saved = (typeof window !== "undefined" && localStorage.getItem("tjlaw.lang")) as Lang | null;
    if (saved && saved in dict) setLangState(saved);
  }, []);
  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);
  const setLang = useCallback((l: Lang) => {
    setLangState(l);
    try { localStorage.setItem("tjlaw.lang", l); } catch { /* браузер иҷозат намедиҳад */ }
  }, []);
  const t = useCallback((k: DictKey) => dict[lang][k] ?? dict.tg[k], [lang]);
  return <Ctx.Provider value={{ lang, setLang, t }}>{children}</Ctx.Provider>;
}

export const useI18n = () => useContext(Ctx);

/** Номи объект дар забони интихобшуда (агар тарҷума бошад). */
export function localName(obj: { name?: string; title?: string; name_ru?: string; name_en?: string; title_ru?: string; title_en?: string }, lang: Lang) {
  const base = obj.name ?? obj.title ?? "";
  if (lang === "ru") return obj.name_ru || obj.title_ru || base;
  if (lang === "en") return obj.name_en || obj.title_en || base;
  return base;
}
