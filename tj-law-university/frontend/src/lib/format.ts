import type { Lang } from "./i18n";

export const WEEKDAYS: Record<Lang, string[]> = {
  tg: ["Душанбе", "Сешанбе", "Чоршанбе", "Панҷшанбе", "Ҷумъа", "Шанбе", "Якшанбе"],
  ru: ["Понедельник", "Вторник", "Среда", "Четверг", "Пятница", "Суббота", "Воскресенье"],
  en: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"],
};

export const MONTHS_TG = ["январ", "феврал", "март", "апрел", "май", "июн", "июл", "август", "сентябр", "октябр", "ноябр", "декабр"];

export function fmtDate(iso: string | null | undefined, lang: Lang = "tg") {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  if (lang === "tg") return `${d.getDate()} ${MONTHS_TG[d.getMonth()]}и ${d.getFullYear()}`;
  return d.toLocaleDateString(lang === "ru" ? "ru-RU" : "en-GB", { day: "numeric", month: "long", year: "numeric" });
}

export function fmtDateTime(iso: string | null | undefined, lang: Lang = "tg") {
  if (!iso) return "—";
  const d = new Date(iso);
  const hm = `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
  return `${fmtDate(iso, lang)}, ${hm}`;
}

export const hhmm = (t: string) => (t || "").slice(0, 5);

export function fmtDuration(sec: number | null | undefined) {
  if (!sec && sec !== 0) return "—";
  const s = Math.max(0, Math.floor(sec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = s % 60;
  return h ? `${h}:${String(m).padStart(2, "0")}:${String(r).padStart(2, "0")}` : `${m}:${String(r).padStart(2, "0")}`;
}

/** Санаи маҳаллӣ дар шакли YYYY-MM-DD (бе табдил ба UTC). */
export function localISODate(d = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export const PARITY_LABEL: Record<string, string> = { all: "", numerator: "сурат", denominator: "махраҷ" };

export const ROLE_LABEL: Record<string, string> = {
  super_admin: "Super Admin", faculty_admin: "Администратори факултет", dean: "Декан", vice_dean: "Муовини декан",
  head_of_department: "Мудири кафедра", teacher: "Омӯзгор", librarian: "Китобдор", student: "Донишҷӯ", guest: "Меҳмон",
};
