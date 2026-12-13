"use client";
import Link from "next/link";

import Icon, { type IconName } from "@/components/Icon";
import { Badge, OriginBadge } from "@/components/ui";
import { asset, listOf, type Paginated } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { type DictKey, useI18n } from "@/lib/i18n";
import { useApi } from "@/lib/useApi";

const MODULES: { href: string; key: DictKey; icon: IconName; text: string }[] = [
  { href: "/faculty", key: "faculty", icon: "building", text: "Таърих, роҳбарият, кафедраҳо, ихтисосҳо ва ахбор." },
  { href: "/courses", key: "courses", icon: "graduation", text: "Нақшаи таълимӣ, фанҳо ва мавзӯъҳо аз курси якум то хатм." },
  { href: "/schedule", key: "schedule", icon: "calendar", text: "Ҷадвали расмии 2026–2027: рӯзона, ҳафтаина ва моҳона." },
  { href: "/library", key: "library", icon: "bookOpen", text: "Китобҳои дарсӣ, монографияҳо, кодексҳо — бо PDF Reader." },
  { href: "/audio", key: "audio", icon: "headphones", text: "Аудиолексияҳо, шарҳи моддаҳо ва подкастҳо." },
  { href: "/legislation", key: "legislation", icon: "scale", text: "Конститутсия, кодексҳо ва қонунҳо бо ҷустуҷӯи модда." },
  { href: "/practice", key: "practice", icon: "gavel", text: "Масъалаҳои ҳуқуқӣ аз осон то касбӣ бо ҷавоби намунавӣ." },
  { href: "/simulator", key: "simulator", icon: "shield", text: "Прокуратура, суд, адвокатура ва тафтишот — машқи шартӣ." },
  { href: "/languages", key: "languages", icon: "globe", text: "Англисӣ, русӣ, олмонӣ ва арабӣ — аз сифр то C1/C2." },
  { href: "/ai", key: "ai", icon: "sparkles", text: "Ёвари интеллектуалӣ, ки танҳо ба манбаъҳои тасдиқшуда такя мекунад." },
  { href: "/exams", key: "exams", icon: "clipboard", text: "Тестҳо, имтиҳонҳо, таймер ва таҳлили хатогиҳо." },
  { href: "/documents", key: "documents", icon: "file", text: "Шаблонҳои таълимии ариза, даъво, шартнома — DOCX ва PDF." },
];

type Overview = {
  faculty: { name: string; founded_year: number | null; university: string; origin: "official"; source_url: string; source_title: string };
  departments: { id: number; name: string; slug: string }[];
  specialties: { id: number }[];
  leadership: { title: string; person_name: string }[];
};

export default function Home() {
  const { t } = useI18n();
  const { user } = useAuth();
  const facs = useApi<Paginated<{ id: number }>>("/api/v1/faculty/faculties/");
  const fid = listOf(facs.data)[0]?.id;
  const ov = useApi<Overview>(fid ? `/api/v1/faculty/faculties/${fid}/overview/` : null);
  const dean = ov.data?.leadership.find((l) => l.title.startsWith("Декан"));

  return (
    <div className="stack" style={{ gap: 24 }}>
      <section className="hero">
        <div className="hero-grid">
          <div>
            <div className="tag">TJ LAW UNIVERSITY</div>
            <h1>{t("app")}</h1>
            <div className="divider" />
            <p>
              Низоми ягонаи электронии Факултети ҳуқуқшиносии Донишгоҳи миллии Тоҷикистон: таълим, китобхона,
              қонунгузорӣ, имтиҳонҳо, таҳқиқоти илмӣ ва рушди касбии ҳуқуқшинос — дар як платформа.
            </p>
            <div className="row" style={{ marginTop: 18 }}>
              {user ? (
                <Link href="/dashboard" className="btn gold">Ба саҳифаи ман <Icon name="chevronRight" size={16} /></Link>
              ) : (
                <>
                  <Link href="/login" className="btn gold">{t("login")}</Link>
                  <Link href="/register" className="btn secondary">{t("register")}</Link>
                </>
              )}
              <Link href="/schedule" className="btn ghost" style={{ color: "#fff" }}><Icon name="calendar" size={16} /> {t("schedule")}</Link>
            </div>
          </div>
          <img className="hero-logo" src={asset("/logo.png")} alt="Нишони Факултети ҳуқуқшиносии ДМТ" />
        </div>
      </section>

      {ov.data ? (
        <section className="grid grid-4">
          <div className="card stat"><span className="label">Соли таъсис</span><span className="value">{ov.data.faculty.founded_year ?? "—"}</span>
            <OriginBadge origin={ov.data.faculty.origin} url={ov.data.faculty.source_url} source={ov.data.faculty.source_title} /></div>
          <div className="card stat"><span className="label">Кафедраҳо</span><span className="value">{ov.data.departments.length}</span></div>
          <div className="card stat"><span className="label">Ихтисосҳо</span><span className="value">{ov.data.specialties.length}</span></div>
          <div className="card stat"><span className="label">Декани факултет</span><span className="value" style={{ fontSize: "1.15rem" }}>{dean?.person_name || "—"}</span></div>
        </section>
      ) : null}

      <section>
        <div className="row between mb">
          <h2 style={{ margin: 0 }}>Модулҳои платформа</h2>
          <Badge tone="gold">PWA · офлайн</Badge>
        </div>
        <div className="grid grid-auto">
          {MODULES.map((m) => (
            <Link key={m.href} href={m.href} className="card module-card">
              <span className="module-icon"><Icon name={m.icon} /></span>
              <strong style={{ fontFamily: "var(--font-serif)", fontSize: "1.05rem" }}>{t(m.key)}</strong>
              <span className="muted small">{m.text}</span>
            </Link>
          ))}
        </div>
      </section>

      {ov.data?.departments.length ? (
        <section className="card">
          <div className="card-title row between"><h3>{t("departments")}</h3><Link href="/faculty">{t("more")} →</Link></div>
          <div className="chips">
            {ov.data.departments.map((d) => <Link key={d.id} className="chip" href={`/faculty/departments/${d.slug}`}>{d.name}</Link>)}
          </div>
        </section>
      ) : null}
    </div>
  );
}
