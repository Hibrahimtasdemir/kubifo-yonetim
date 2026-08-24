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

function ProgressBox({
  title,
  value,
  detail,
  progress,
}: {
  title: string;
  value: string;
  detail: string;
  progress: number;
}) {
  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-[10px] font-black uppercase tracking-[0.06em] text-slate-500">
            {title}
          </p>
          <p className="mt-1 text-sm font-black text-slate-950">
            {value}
          </p>
        </div>

        <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-black text-violet-700">
          {progress}%
        </span>
      </div>

      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-200">
        <div
          className="h-full rounded-full bg-violet-600"
          style={{ width: `${progress}%` }}
        />
      </div>

      <p className="mt-2 text-[11px] font-semibold leading-5 text-slate-500">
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
        />
        <ProgressBox
          title={t.quran}
          value={`${progress.quran.completedStageCount}/${progress.quran.totalStageCount}`}
          detail={`${progress.quran.completedStageCount} ${t.stage}`}
          progress={quranPercentage}
        />
        <ProgressBox
          title={t.tajweed}
          value={`${progress.tajweed.completedCount}/${progress.tajweed.totalCount}`}
          detail={`${progress.tajweed.completedCount} ${t.topic} · ${progress.tajweed.learningCount} ${t.learning}`}
          progress={tajweedPercentage}
        />
      </div>

      <div className="mt-2 rounded-xl border border-sky-100 bg-sky-50 p-3">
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