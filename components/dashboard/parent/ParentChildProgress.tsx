import type {
  ParentDashboardEducationProgress,
  ParentQuranReadingLevel,
} from "@/lib/dashboard/parentDashboardData";

type AppLocale = "tr" | "de";

const copy = {
  tr: {
    title: "Eğitim gelişimi",
    summary: "Ezber, ElifBâ/Kur’an ve tecvid özeti",
    memorization: "Ezber",
    memorized: "tamamlandı",
    learning: "çalışılıyor",
    quran: "ElifBâ & Kur’an",
    stage: "aşama tamamlandı",
    tajweed: "Tecvid",
    topic: "konu tamamlandı",
    currentPosition: "Güncel okuma",
    juz: "Cüz",
    page: "Sayfa",
    lastReading: "Son kontrol",
    noReadingPosition: "Henüz Kur’an okuma konumu kaydedilmedi.",
    notAvailable:
      "Eğitim gelişim özeti şu anda alınamıyor.",
    levels: {
      letter_by_letter: "Harf harf",
      syllabic: "Heceleyerek",
      slow_accurate: "Yavaş ve doğru",
      fluent: "Akıcı",
      basic_tajweed: "Temel tecvid",
      fluent_tajweed: "Akıcı tecvidli",
    },
  },
  de: {
    title: "Lernfortschritt",
    summary: "Auswendiglernen, ElifBâ/Koran und Tadschwīd",
    memorization: "Auswendiglernen",
    memorized: "abgeschlossen",
    learning: "in Arbeit",
    quran: "ElifBâ & Koran",
    stage: "Stufen abgeschlossen",
    tajweed: "Tadschwīd",
    topic: "Themen abgeschlossen",
    currentPosition: "Aktueller Lesestand",
    juz: "Dschuz",
    page: "Seite",
    lastReading: "Letzte Kontrolle",
    noReadingPosition:
      "Noch kein aktueller Koran-Lesestand erfasst.",
    notAvailable:
      "Der Lernfortschritt kann derzeit nicht geladen werden.",
    levels: {
      letter_by_letter: "Buchstabe für Buchstabe",
      syllabic: "Silbenweise",
      slow_accurate: "Langsam und korrekt",
      fluent: "Flüssig",
      basic_tajweed: "Grundlegendes Tadschwīd",
      fluent_tajweed: "Flüssig mit Tadschwīd",
    },
  },
} as const;

function percentage(completed: number, total: number) {
  if (total <= 0) return 0;

  return Math.min(
    100,
    Math.max(0, Math.round((completed / total) * 100)),
  );
}

function formatDate(
  value: string | null,
  locale: AppLocale,
) {
  if (!value) return null;

  return new Intl.DateTimeFormat(
    locale === "de" ? "de-DE" : "tr-TR",
    {
      dateStyle: "medium",
      timeZone: "Europe/Berlin",
    },
  ).format(new Date(`${value.slice(0, 10)}T12:00:00`));
}

type ProgressTone =
  | "violet"
  | "sky"
  | "emerald";

function ProgressBox({
  title,
  value,
  detail,
  progress,
  tone,
}: {
  title: string;
  value: string;
  detail: string;
  progress: number;
  tone: ProgressTone;
}) {
  const tones = {
    violet: {
      box:
        "border-violet-200 bg-gradient-to-br from-white to-violet-50/90",
      label: "text-violet-700",
      value: "text-violet-950",
      badge:
        "border-violet-200 bg-violet-50 text-violet-700",
      bar:
        "bg-gradient-to-r from-violet-500 to-indigo-500",
      glow: "bg-violet-400/15",
    },

    sky: {
      box:
        "border-sky-200 bg-gradient-to-br from-white to-sky-50/90",
      label: "text-sky-700",
      value: "text-sky-950",
      badge:
        "border-sky-200 bg-sky-50 text-sky-700",
      bar:
        "bg-gradient-to-r from-sky-500 to-blue-500",
      glow: "bg-sky-400/15",
    },

    emerald: {
      box:
        "border-emerald-200 bg-gradient-to-br from-white to-emerald-50/90",
      label: "text-emerald-700",
      value: "text-emerald-950",
      badge:
        "border-emerald-200 bg-emerald-50 text-emerald-700",
      bar:
        "bg-gradient-to-r from-emerald-500 to-teal-500",
      glow: "bg-emerald-400/15",
    },
  } as const;

  const current = tones[tone];

  return (
    <div
      className={`group/progress relative overflow-hidden rounded-2xl border p-4 shadow-[0_14px_34px_-28px_rgba(15,23,42,0.45)] transition duration-300 hover:-translate-y-0.5 hover:shadow-[0_20px_38px_-26px_rgba(15,23,42,0.42)] motion-reduce:transform-none motion-reduce:transition-none ${current.box}`}
    >
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute -right-8 -top-10 h-24 w-24 rounded-full ${current.glow} opacity-0 blur-2xl transition duration-300 group-hover/progress:opacity-100`}
      />

      <div className="relative z-10 flex items-start justify-between gap-3">
        <div>
          <p
            className={`text-[11px] font-black uppercase tracking-[0.1em] ${current.label}`}
          >
            {title}
          </p>

          <p
            className={`mt-2 text-2xl font-black leading-none ${current.value}`}
          >
            {value}
          </p>
        </div>

        <span
          className={`rounded-full border px-2.5 py-1 text-[11px] font-black ${current.badge}`}
        >
          {progress}%
        </span>
      </div>

      <div className="relative z-10 mt-4 h-2 overflow-hidden rounded-full bg-slate-200/80">
        <div
          className={`h-full rounded-full transition-[width] duration-500 ${current.bar}`}
          style={{ width: `${progress}%` }}
        />
      </div>

      <p className="relative z-10 mt-3 text-xs font-semibold leading-5 text-slate-500">
        {detail}
      </p>
    </div>
  );
}

function readingLevelLabel(
  level: ParentQuranReadingLevel | null,
  locale: AppLocale,
) {
  return level ? copy[locale].levels[level] : null;
}

export default function ParentChildProgress({
  locale,
  progress,
  compact = false,
}: {
  locale: AppLocale;
  progress: ParentDashboardEducationProgress | null;
  compact?: boolean;
}) {
  const t = copy[locale];

  if (!progress) {
    return (
      <div className="mt-4 rounded-xl border border-dashed border-amber-200 bg-amber-50 p-3">
        <p className="text-xs font-bold text-amber-900">
          {t.notAvailable}
        </p>
      </div>
    );
  }

  const memorizationPercentage = percentage(
    progress.memorization.memorizedCount,
    progress.memorization.totalCount,
  );
  const quranPercentage = percentage(
    progress.quran.completedStageCount,
    progress.quran.totalStageCount,
  );
  const tajweedPercentage = percentage(
    progress.tajweed.completedCount,
    progress.tajweed.totalCount,
  );

  const lastReadingLabel = formatDate(
    progress.quran.lastReadingDate,
    locale,
  );
  const levelLabel = readingLevelLabel(
    progress.quran.readingLevel,
    locale,
  );

  const currentReadingParts = [
    progress.quran.currentSurah,
    progress.quran.currentJuz
      ? `${t.juz} ${progress.quran.currentJuz}`
      : null,
    progress.quran.currentPage
      ? `${t.page} ${progress.quran.currentPage}`
      : null,
    levelLabel,
  ].filter((value): value is string => Boolean(value));

  const content = (
    <>
      <div className="grid gap-2 sm:grid-cols-3">
        <ProgressBox
          title={t.memorization}
          value={`${progress.memorization.memorizedCount}/${progress.memorization.totalCount}`}
          detail={`${progress.memorization.memorizedCount} ${t.memorized} · ${progress.memorization.learningCount} ${t.learning}`}
          progress={memorizationPercentage}
           tone="violet"
        />
        <ProgressBox
          title={t.quran}
          value={`${progress.quran.completedStageCount}/${progress.quran.totalStageCount}`}
          detail={`${progress.quran.completedStageCount} ${t.stage}`}
          progress={quranPercentage}
          tone="sky"
        />
        <ProgressBox
          title={t.tajweed}
          value={`${progress.tajweed.completedCount}/${progress.tajweed.totalCount}`}
          detail={`${progress.tajweed.completedCount} ${t.topic} · ${progress.tajweed.learningCount} ${t.learning}`}
          progress={tajweedPercentage}
          tone="emerald"
        />
        </div>

      <div className="mt-3 rounded-2xl border border-sky-200 bg-gradient-to-r from-[#edf4f7] via-sky-50 to-violet-50/60 p-4 shadow-[0_12px_30px_-26px_rgba(14,116,144,0.35)]">
        <p className="text-[10px] font-black uppercase tracking-[0.06em] text-sky-700">
          {t.currentPosition}
        </p>

        {currentReadingParts.length > 0 ? (
          <>
            <p className="mt-1 text-xs font-black leading-5 text-sky-950">
              {currentReadingParts.join(" · ")}
            </p>
            {lastReadingLabel && (
              <p className="mt-1 text-[11px] font-semibold text-sky-700">
                {t.lastReading}: {lastReadingLabel}
              </p>
            )}
          </>
        ) : (
          <p className="mt-1 text-xs font-semibold text-sky-900">
            {t.noReadingPosition}
          </p>
        )}
      </div>
    </>
  );

  if (compact) {
    return (
      <details className="group mt-4 rounded-xl border border-slate-200 bg-slate-50/70">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-3 py-3">
          <span>
            <span className="block text-xs font-black text-slate-900">
              {t.title}
            </span>
            <span className="mt-0.5 block text-[11px] font-semibold text-slate-500">
              {t.summary}
            </span>
          </span>
          <span
            aria-hidden="true"
            className="text-sm font-black text-slate-400 transition group-open:rotate-180"
          >
            ▼
          </span>
        </summary>
        <div className="border-t border-slate-200 p-3">
          {content}
        </div>
      </details>
    );
  }

  return (
    <section className="mt-5 border-t border-slate-200 pt-5">
      <h3 className="text-base font-black text-slate-950">
        {t.title}
      </h3>
      <p className="mt-1 text-sm font-medium leading-6 text-slate-500">
        {t.summary}
      </p>
      <div className="mt-4">{content}</div>
    </section>
  );
}