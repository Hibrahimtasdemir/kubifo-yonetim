import Link from "next/link";
import { getTranslations } from "next-intl/server";

export type TeacherAttentionItem = {
  id: string;
  kind:
    | "announcement"
    | "attendance"
    | "assessment"
    | "review"
    | "quran";
  title: string;
  description: string;
  href: string;
  count: number;
  severity: "info" | "warning" | "danger";
  className?: string | null;
};

type Props = {
  locale: "tr" | "de";
  items: TeacherAttentionItem[];
};

const copy = {
  tr: {
    title: "Öncelikli işler",
    all: "Tümünü Gör",
    clearTitle: "Bugün için bekleyen iş yok",
    clearDescription:
      "Yoklama, değerlendirme, Kur’an veya duyuru tarafında şu anda ek takip gerekmiyor.",
  },
  de: {
    title: "Prioritäten",
    all: "Alle anzeigen",
    clearTitle: "Keine offenen Aufgaben",
    clearDescription:
      "Bei Anwesenheit, Bewertung, Koran und Mitteilungen ist derzeit keine zusätzliche Aktion nötig.",
  },
} as const;

const severity = {
  info: { icon: "i", iconClass: "bg-sky-50 text-sky-600" },
  warning: { icon: "!", iconClass: "bg-amber-50 text-amber-600" },
  danger: { icon: "!", iconClass: "bg-rose-50 text-rose-600" },
} as const;

function sortItems(items: TeacherAttentionItem[]) {
  const weight = { danger: 0, warning: 1, info: 2 } as const;

  return [...items].sort((a, b) => {
    const severityDiff = weight[a.severity] - weight[b.severity];
    return severityDiff !== 0 ? severityDiff : b.count - a.count;
  });
}

export default async function TeacherAttentionCenter({ locale, items }: Props) {
  const auditT = await getTranslations("FinalI18nAudit10.teacherAttention");
  const t = {
    ...copy[locale],
    eyebrow: auditT("eyebrow"),
  };
  const sorted = sortItems(items);

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-[18px]">
      <div className="mb-3 flex items-start justify-between gap-3">
        <div>
          <p className="text-[10px] font-black uppercase tracking-[0.1em] text-violet-600">
            {t.eyebrow}
          </p>
          <h2 className="mt-1 text-lg font-black text-slate-950">
            {t.title}
          </h2>
        </div>

        <Link
          href="/bildirimler"
          className="inline-flex min-h-10 items-center justify-center rounded-xl border border-slate-200 bg-white px-3 text-xs font-black text-[#264253] transition hover:bg-slate-50"
        >
          {t.all}
        </Link>
      </div>

      {sorted.length === 0 ? (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4">
          <p className="font-black text-emerald-950">{t.clearTitle}</p>
          <p className="mt-1 text-sm font-semibold leading-6 text-emerald-800">
            {t.clearDescription}
          </p>
        </div>
      ) : (
        <div className="space-y-2">
          {sorted.slice(0, 4).map((item) => {
            const tone = severity[item.severity];

            return (
              <Link
                key={item.id}
                href={item.href}
                prefetch={false}
                className="group flex min-w-0 items-center gap-3 rounded-xl border border-slate-200 bg-white p-3 transition hover:border-violet-200 hover:bg-violet-50/30"
              >
                <span
                  aria-hidden="true"
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-sm font-black ${tone.iconClass}`}
                >
                  {tone.icon}
                </span>

                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-center gap-2">
                    <span className="truncate text-sm font-black text-slate-900">
                      {item.title}
                    </span>
                    {item.count > 1 && (
                      <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-black text-slate-600">
                        {item.count}
                      </span>
                    )}
                  </span>
                  <span className="mt-0.5 block truncate text-xs font-semibold text-slate-500">
                    {item.className
                      ? `${item.className} · ${item.description}`
                      : item.description}
                  </span>
                </span>

                <span aria-hidden="true" className="text-xl font-black text-slate-400 transition group-hover:translate-x-0.5 group-hover:text-violet-600">
                  ›
                </span>
              </Link>
            );
          })}
        </div>
      )}
    </section>
  );
}