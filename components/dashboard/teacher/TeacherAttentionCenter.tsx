import Link from "next/link";
import { getTranslations } from "next-intl/server";
import AttentionGlow from "@/components/ui/AttentionGlow";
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
    description:
      "Bugün dikkat etmen gereken yoklama, değerlendirme ve öğrenci takiplerini burada gör.",
    all: "Tümünü Gör",

    clearTitle: "Bugün için bekleyen iş yok",
    clearDescription:
      "Yoklama, değerlendirme, Kur’an veya duyuru tarafında şu anda ek takip gerekmiyor.",

    countSingle: "iş",
    countMultiple: "iş",

    kinds: {
      announcement: "Bildirim",
      attendance: "Yoklama",
      assessment: "Değerlendirme",
      review: "Tekrar",
      quran: "Kur’an",
    },
  },

  de: {
    title: "Prioritäten",
    description:
      "Hier siehst du Anwesenheit, Bewertungen und Schüleraufgaben, die heute deine Aufmerksamkeit benötigen.",
    all: "Alle anzeigen",

    clearTitle: "Keine offenen Aufgaben",
    clearDescription:
      "Bei Anwesenheit, Bewertung, Koran und Mitteilungen ist derzeit keine zusätzliche Aktion nötig.",

    countSingle: "Aufgabe",
    countMultiple: "Aufgaben",

    kinds: {
      announcement: "Mitteilung",
      attendance: "Anwesenheit",
      assessment: "Bewertung",
      review: "Wiederholung",
      quran: "Koran",
    },
  },
} as const;

const severity = {
  info: {
    icon: "i",
    iconClass:
      "bg-blue-50 text-blue-700 ring-blue-100",
    borderClass: "border-blue-200",
    hoverClass:
      "hover:border-blue-300 hover:bg-blue-50/50",
    badgeClass: "bg-blue-50 text-blue-700",
  },

  warning: {
    icon: "!",
    iconClass:
      "bg-amber-50 text-amber-700 ring-amber-100",
    borderClass: "border-amber-200",
    hoverClass:
      "hover:border-amber-300 hover:bg-amber-50/50",
    badgeClass: "bg-amber-50 text-amber-800",
  },

  danger: {
    icon: "!",
    iconClass:
      "bg-rose-50 text-rose-700 ring-rose-100",
    borderClass: "border-rose-200",
    hoverClass:
      "hover:border-rose-300 hover:bg-rose-50/50",
    badgeClass: "bg-rose-50 text-rose-800",
  },
} as const;

function sortItems(items: TeacherAttentionItem[]) {
  const weight = {
    danger: 0,
    warning: 1,
    info: 2,
  } as const;

  return [...items].sort((a, b) => {
    const severityDiff =
      weight[a.severity] - weight[b.severity];

    return severityDiff !== 0
      ? severityDiff
      : b.count - a.count;
  });
}

export default async function TeacherAttentionCenter({
  locale,
  items,
}: Props) {
  const auditT = await getTranslations(
    "FinalI18nAudit10.teacherAttention",
  );

  const t = {
    ...copy[locale],
    eyebrow: auditT("eyebrow"),
  };

  const sorted = sortItems(items);

  const totalCount = sorted.reduce(
    (sum, item) => sum + Math.max(item.count, 1),
    0,
  );

  const hasItems = sorted.length > 0;

  return (
    <section
  className={`relative isolate overflow-hidden rounded-[28px] border-2 bg-white transition duration-300 ${
    hasItems
      ? "border-amber-300 shadow-[0_18px_44px_-22px_rgba(245,158,11,0.42)] ring-1 ring-amber-200/70"
      : "border-emerald-200 shadow-[0_12px_32px_-24px_rgba(16,185,129,0.28)]"
  }`}
>
  <AttentionGlow
    tone={hasItems ? "warning" : "success"}
    active={hasItems}
  />
      <div
        aria-hidden="true"
        className={`absolute inset-x-0 top-0 h-1.5 ${
          hasItems
            ? "bg-gradient-to-r from-amber-400 via-orange-400 to-amber-300"
            : "bg-gradient-to-r from-emerald-400 via-teal-400 to-emerald-300"
        }`}
      />

      <div className="border-b border-slate-200 bg-gradient-to-r from-slate-50 via-white to-[#f5f8fa] px-6 pb-5 pt-7 sm:px-7">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-3">
              <p className="text-[13px] font-black uppercase tracking-[0.14em] text-[#264253]">
                {t.eyebrow}
              </p>

              {hasItems && (
                <span className="inline-flex min-h-8 items-center rounded-full bg-amber-100 px-3 text-[12px] font-black text-amber-900">
                  {totalCount}{" "}
                  {totalCount === 1
                    ? t.countSingle
                    : t.countMultiple}
                </span>
              )}
            </div>

            <h2 className="mt-2 text-2xl font-black tracking-tight text-slate-950">
              {t.title}
            </h2>

            <p className="mt-2 max-w-2xl text-[15px] font-medium leading-6 text-slate-500">
              {t.description}
            </p>
          </div>

          <Link
            href="/bildirimler"
            className="inline-flex min-h-11 shrink-0 items-center justify-center rounded-xl bg-[#264253] px-5 text-[14px] font-black text-white shadow-[0_8px_18px_rgba(38,66,83,0.20)] transition hover:bg-[#1b3140] hover:shadow-[0_10px_22px_rgba(38,66,83,0.25)]"
          >
            {t.all}
          </Link>
        </div>
      </div>

      <div className="p-5 sm:p-6">
        {!hasItems ? (
          <div className="rounded-[20px] border border-emerald-200 bg-emerald-50/80 p-5">
            <div className="flex items-start gap-4">
              <span
                aria-hidden="true"
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-white text-lg font-black text-emerald-700 shadow-sm ring-1 ring-emerald-100"
              >
                ✓
              </span>

              <div className="min-w-0">
                <p className="text-[16px] font-black text-emerald-950">
                  {t.clearTitle}
                </p>

                <p className="mt-1.5 text-[14px] font-medium leading-6 text-emerald-800">
                  {t.clearDescription}
                </p>
              </div>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            {sorted.slice(0, 4).map((item) => {
              const tone = severity[item.severity];
              const kindLabel = t.kinds[item.kind];

              return (
                <Link
                  key={item.id}
                  href={item.href}
                  prefetch={false}
                  className={`group flex min-w-0 items-center gap-4 rounded-[20px] border bg-white p-4 shadow-[0_4px_12px_rgba(15,23,42,0.025)] transition ${tone.borderClass} ${tone.hoverClass}`}
                >
                  <span
                    aria-hidden="true"
                    className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-[15px] font-black ring-1 ${tone.iconClass}`}
                  >
                    {tone.icon}
                  </span>

                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-center gap-2">
                      <span
                        className={`inline-flex min-h-7 items-center rounded-full px-2.5 text-[11px] font-black uppercase tracking-[0.07em] ${tone.badgeClass}`}
                      >
                        {kindLabel}
                      </span>

                      {item.count > 1 && (
                        <span className="inline-flex min-h-7 items-center rounded-full bg-slate-100 px-2.5 text-[11px] font-black text-slate-600">
                          {item.count}
                        </span>
                      )}
                    </span>

                    <span className="mt-2 block text-[15px] font-black leading-5 text-slate-950">
                      {item.title}
                    </span>

                    <span className="mt-1 block text-[14px] font-medium leading-6 text-slate-500">
                      {item.className ? (
                        <>
                          <span className="font-bold text-slate-700">
                            {item.className}
                          </span>
                          {" · "}
                          {item.description}
                        </>
                      ) : (
                        item.description
                      )}
                    </span>
                  </span>

                  <span
                    aria-hidden="true"
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-2xl font-black text-slate-400 transition group-hover:translate-x-0.5 group-hover:bg-white group-hover:text-[#264253]"
                  >
                    ›
                  </span>
                </Link>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}