import Link from "next/link";
import SectionCard from "@/components/ui/SectionCard";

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
    eyebrow: "TAKİP MERKEZİ",
    title: "Dikkat gerektirenler",
    description:
      "Bugün tamamlaman veya kontrol etmen gereken işleri öncelik sırasıyla gör.",
    clearTitle: "Her şey yolunda",
    clearDescription:
      "Şu anda bekleyen değerlendirme, yoklama, Kur’an kontrolü veya okunmamış duyuru bulunmuyor.",
    open: "Aç",
    kinds: {
      announcement: "Duyuru",
      attendance: "Yoklama",
      assessment: "Değerlendirme",
      review: "Tekrar",
      quran: "Kur’an",
    },
  },
  de: {
    eyebrow: "AUFGABENZENTRALE",
    title: "Aufmerksamkeit erforderlich",
    description:
      "Sieh die Aufgaben, die du heute erledigen oder prüfen solltest, nach Priorität.",
    clearTitle: "Alles erledigt",
    clearDescription:
      "Zurzeit gibt es keine offenen Bewertungen, Anwesenheiten, Koran-Kontrollen oder ungelesenen Mitteilungen.",
    open: "Öffnen",
    kinds: {
      announcement: "Mitteilung",
      attendance: "Anwesenheit",
      assessment: "Bewertung",
      review: "Wiederholung",
      quran: "Koran",
    },
  },
} as const;

const severityClasses = {
  info: {
    wrapper: "border-sky-200 bg-sky-50",
    badge: "bg-sky-100 text-sky-800",
    title: "text-sky-950",
    button:
      "border-sky-200 bg-white text-sky-700 hover:bg-sky-100",
  },
  warning: {
    wrapper: "border-amber-200 bg-amber-50",
    badge: "bg-amber-100 text-amber-800",
    title: "text-amber-950",
    button:
      "border-amber-200 bg-white text-amber-700 hover:bg-amber-100",
  },
  danger: {
    wrapper: "border-rose-200 bg-rose-50",
    badge: "bg-rose-100 text-rose-800",
    title: "text-rose-950",
    button:
      "border-rose-200 bg-white text-rose-700 hover:bg-rose-100",
  },
} as const;

function sortAttentionItems(
  items: TeacherAttentionItem[],
) {
  const weight = {
    danger: 0,
    warning: 1,
    info: 2,
  } as const;

  return [...items].sort((first, second) => {
    const severityDiff =
      weight[first.severity] - weight[second.severity];

    if (severityDiff !== 0) {
      return severityDiff;
    }

    return second.count - first.count;
  });
}

export default function TeacherAttentionCenter({
  locale,
  items,
}: Props) {
  const t = copy[locale];
  const sortedItems = sortAttentionItems(items);

  return (
    <SectionCard
      className="mb-6"
      eyebrow={t.eyebrow}
      title={t.title}
      description={t.description}
    >
      {sortedItems.length === 0 ? (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-5">
          <div className="flex items-start gap-3">
            <span
              aria-hidden="true"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-lg font-black text-emerald-700"
            >
              ✓
            </span>

            <div>
              <h3 className="font-black text-emerald-950">
                {t.clearTitle}
              </h3>
              <p className="mt-1 text-sm font-semibold leading-6 text-emerald-800">
                {t.clearDescription}
              </p>
            </div>
          </div>
        </div>
      ) : (
        <div className="grid gap-3 lg:grid-cols-2">
          {sortedItems.map((item) => {
            const classes =
              severityClasses[item.severity];

            return (
              <article
                key={item.id}
                className={`rounded-2xl border p-4 ${classes.wrapper}`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`rounded-full px-2.5 py-1 text-[11px] font-black tracking-[0.08em] ${classes.badge}`}
                      >
                        {t.kinds[item.kind]}
                      </span>

                      {item.className && (
                        <span className="text-xs font-black text-slate-500">
                          {item.className}
                        </span>
                      )}
                    </div>

                    <h3
                      className={`mt-3 text-base font-black leading-6 ${classes.title}`}
                    >
                      {item.title}
                    </h3>

                    <p className="mt-1 text-sm font-semibold leading-6 text-slate-600">
                      {item.description}
                    </p>
                  </div>

                  <span className="flex h-10 min-w-10 shrink-0 items-center justify-center rounded-xl bg-white/80 px-3 text-lg font-black text-slate-800 shadow-sm">
                    {item.count}
                  </span>
                </div>

                <div className="mt-4 flex justify-end border-t border-black/5 pt-3">
                  <Link
                    href={item.href}
                    prefetch={false}
                    className={`inline-flex min-h-10 items-center justify-center rounded-xl border px-4 text-sm font-black transition ${classes.button}`}
                  >
                    {t.open}
                    <span
                      aria-hidden="true"
                      className="ml-2"
                    >
                      →
                    </span>
                  </Link>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </SectionCard>
  );
}