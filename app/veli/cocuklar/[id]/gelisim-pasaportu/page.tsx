import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { notFound, redirect } from "next/navigation";
import { requireAnyRole } from "@/lib/auth";
import { guardianOwnsStudent } from "@/lib/guardian/access";
import { getStudentDevelopmentPassport } from "@/lib/student-development/passport";
import PageHeader from "@/components/ui/PageHeader";
import SectionCard from "@/components/ui/SectionCard";
import StatCard from "@/components/ui/StatCard";
import StatusPill from "@/components/ui/StatusPill";

type Props = {
  params: Promise<{ id: string }>;
};

type Locale = "tr" | "de";

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const copy = {
  tr: {
    title: "Gelişim Pasaportu",
    description:
      "Çocuğunun eğitim gelişimini sade ve salt okunur bir görünümde takip et.",
    back: "Çocuk Detayına Dön",
    curriculum: "Müfredat",
    memorization: "Ezber",
    quran: "Elif-Bâ & Kur’an",
    tajweed: "Tecvid",
    attendance: "Yoklama",
    completed: "Tamamlandı",
    learning: "Çalışılıyor",
    annualProgress: "Yıllık ilerleme",
    noCurriculum: "Henüz aktif müfredat bulunmuyor.",
    readingLevel: "Okuma seviyesi",
    currentPosition: "Güncel konum",
    lastReading: "Son okuma",
    juz: "Cüz",
    page: "Sayfa",
    surah: "Sure",
    attendanceRate: "Katılım oranı",
    recentAttendance: "Son yoklamalar",
    noAttendance: "Henüz yoklama kaydı bulunmuyor.",
    present: "Geldi",
    absent: "Gelmedi",
    excused: "Mazeretli",
    late: "Geç Geldi",
    readingLevels: {
      letter_by_letter: "Harf harf",
      syllabic: "Heceleyerek",
      slow_accurate: "Yavaş ve doğru",
      fluent: "Akıcı",
      basic_tajweed: "Temel tecvid",
      fluent_tajweed: "Akıcı tecvidli",
    },
  },
  de: {
    title: "Entwicklungspass",
    description:
      "Verfolge die Lernentwicklung deines Kindes in einer einfachen, schreibgeschützten Ansicht.",
    back: "Zurück zum Kind",
    curriculum: "Lehrplan",
    memorization: "Auswendiglernen",
    quran: "Elif-Bâ & Koran",
    tajweed: "Tadschwid",
    attendance: "Anwesenheit",
    completed: "Abgeschlossen",
    learning: "In Arbeit",
    annualProgress: "Jahresfortschritt",
    noCurriculum: "Noch kein aktiver Lehrplan vorhanden.",
    readingLevel: "Leseniveau",
    currentPosition: "Aktuelle Position",
    lastReading: "Letzte Lesung",
    juz: "Dschuz",
    page: "Seite",
    surah: "Sure",
    attendanceRate: "Teilnahmequote",
    recentAttendance: "Letzte Anwesenheiten",
    noAttendance: "Noch keine Anwesenheitsdaten vorhanden.",
    present: "Anwesend",
    absent: "Abwesend",
    excused: "Entschuldigt",
    late: "Verspätet",
    readingLevels: {
      letter_by_letter: "Buchstabe für Buchstabe",
      syllabic: "Silbenweise",
      slow_accurate: "Langsam und korrekt",
      fluent: "Flüssig",
      basic_tajweed: "Grund-Tadschwid",
      fluent_tajweed: "Flüssig mit Tadschwid",
    },
  },
} as const;

function formatDate(value: string | null, locale: Locale) {
  if (!value) return "—";

  return new Intl.DateTimeFormat(locale === "de" ? "de-DE" : "tr-TR", {
    dateStyle: "medium",
    timeZone: "Europe/Berlin",
  }).format(new Date(`${value.slice(0, 10)}T12:00:00`));
}

function ProgressBar({
  value,
  label,
}: {
  value: number;
  label: string;
}) {
  return (
    <div className="mt-4">
      <div className="flex items-center justify-between gap-3 text-xs font-black text-slate-500">
        <span>{label}</span>
        <span>{value}%</span>
      </div>
      <div
        className="mt-2 h-2.5 overflow-hidden rounded-full bg-slate-200"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={value}
      >
        <div
          className="h-full rounded-full bg-emerald-500"
          style={{ width: `${value}%` }}
        />
      </div>
    </div>
  );
}

export default async function ParentDevelopmentPassportPage({
  params,
}: Props) {
  const [{ id }, currentUser, localeValue, auditT] = await Promise.all([
    params,
    requireAnyRole("guardian"),
    getLocale(),
    getTranslations("FinalI18nAudit9.parentDevelopment"),
  ]);

  if (!UUID_PATTERN.test(id)) {
    notFound();
  }

  const ownsStudent = await guardianOwnsStudent(currentUser, id);

  if (!ownsStudent) {
    redirect("/yetkisiz");
  }

  const passport = await getStudentDevelopmentPassport(id);

  if (!passport) {
    notFound();
  }

  const locale = (localeValue === "de" ? "de" : "tr") as Locale;
  const t = {
    ...copy[locale],
    eyebrow: auditT("eyebrow"),
  };
  const fullName =
    `${passport.student.firstName} ${passport.student.lastName}`.trim();

  const readingLevel = passport.quran.readingLevel
    ? t.readingLevels[passport.quran.readingLevel]
    : "—";

  const attendanceStatus = {
    present: { label: t.present, tone: "success" as const },
    absent: { label: t.absent, tone: "danger" as const },
    excused: { label: t.excused, tone: "warning" as const },
    late: { label: t.late, tone: "violet" as const },
  };

  return (
    <main className="min-h-screen overflow-x-clip bg-slate-100 p-4 text-slate-900 sm:p-6 md:p-8">
      <div className="mx-auto max-w-[1200px]">
        <PageHeader
          className="mb-6"
          eyebrow={t.eyebrow}
          title={`${fullName} · ${t.title}`}
          description={t.description}
          actions={
            <Link
              href={`/veli/cocuklar/${id}`}
              className="inline-flex min-h-11 items-center justify-center rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-black text-slate-700 transition hover:bg-slate-50"
            >
              ← {t.back}
            </Link>
          }
        />

        <section className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard
            title={t.curriculum}
            value={
              passport.curriculum.totalWeeks > 0
                ? `${passport.curriculum.completedWeeks}/${passport.curriculum.totalWeeks}`
                : "—"
            }
            description={
              passport.curriculum.programTitle ?? t.noCurriculum
            }
            tone="blue"
          />
          <StatCard
            title={t.memorization}
            value={`${passport.memorization.memorized}/${passport.memorization.totalCatalog}`}
            description={`${passport.memorization.learning} ${locale === "de" ? t.learning : t.learning.toLocaleLowerCase("tr-TR")}`}
            tone="emerald"
          />
          <StatCard
            title={t.tajweed}
            value={`${passport.tajweed.completed}/${passport.tajweed.totalTopics}`}
            description={`${passport.tajweed.learning} ${locale === "de" ? t.learning : t.learning.toLocaleLowerCase("tr-TR")}`}
            tone="amber"
          />
          <StatCard
            title={t.attendance}
            value={`${passport.attendance.attendanceRate}%`}
            description={`${passport.attendance.total} ${
              locale === "de"
                ? passport.attendance.total === 1
                  ? "Eintrag"
                  : "Einträge"
                : "kayıt"
            }`}
            tone="violet"
          />
        </section>

        <div className="grid gap-6 lg:grid-cols-2">
          <SectionCard
            eyebrow={t.curriculum.toUpperCase()}
            title={passport.curriculum.programTitle ?? t.curriculum}
            description={
              passport.curriculum.totalWeeks > 0
                ? `${passport.curriculum.completedWeeks}/${passport.curriculum.totalWeeks} ${t.completed.toLocaleLowerCase()}`
                : t.noCurriculum
            }
          >
            <ProgressBar
              value={passport.curriculum.progressPercentage}
              label={t.annualProgress}
            />
          </SectionCard>

          <SectionCard
            eyebrow={t.memorization.toUpperCase()}
            title={t.memorization}
            description={`${passport.memorization.memorized}/${passport.memorization.totalCatalog} ${t.completed.toLocaleLowerCase()}`}
          >
            <ProgressBar
              value={passport.memorization.progressPercentage}
              label={t.memorization}
            />

            <div className="mt-5 grid grid-cols-2 gap-3">
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4">
                <p className="text-xs font-black text-emerald-700">
                  {t.completed}
                </p>
                <p className="mt-2 text-2xl font-black text-emerald-950">
                  {passport.memorization.memorized}
                </p>
              </div>
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-4">
                <p className="text-xs font-black text-amber-700">
                  {t.learning}
                </p>
                <p className="mt-2 text-2xl font-black text-amber-950">
                  {passport.memorization.learning}
                </p>
              </div>
            </div>
          </SectionCard>

          <SectionCard
            eyebrow={t.quran.toUpperCase()}
            title={t.quran}
            description={`${passport.quran.completedStages}/${passport.quran.totalStages} ${t.completed.toLocaleLowerCase()}`}
          >
            <ProgressBar
              value={passport.quran.progressPercentage}
              label={t.quran}
            />

            <dl className="mt-5 grid gap-3 sm:grid-cols-3">
              <div className="rounded-xl border border-sky-200 bg-sky-50 p-4">
                <dt className="text-xs font-black text-sky-700">
                  {t.readingLevel}
                </dt>
                <dd className="mt-2 text-sm font-black text-sky-950">
                  {readingLevel}
                </dd>
              </div>

              <div className="rounded-xl border border-violet-200 bg-violet-50 p-4">
                <dt className="text-xs font-black text-violet-700">
                  {t.currentPosition}
                </dt>
                <dd className="mt-2 text-sm font-black text-violet-950">
                  {passport.quran.currentJuz
                    ? `${t.juz} ${passport.quran.currentJuz}`
                    : "—"}
                  {passport.quran.currentPage
                    ? ` · ${t.page} ${passport.quran.currentPage}`
                    : ""}
                </dd>
                {passport.quran.currentSurah && (
                  <dd className="mt-1 text-xs font-bold text-violet-700">
                    {t.surah}: {passport.quran.currentSurah}
                  </dd>
                )}
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                <dt className="text-xs font-black text-slate-500">
                  {t.lastReading}
                </dt>
                <dd className="mt-2 text-sm font-black text-slate-950">
                  {formatDate(passport.quran.lastReadingDate, locale)}
                </dd>
              </div>
            </dl>
          </SectionCard>

          <SectionCard
            eyebrow={t.tajweed.toUpperCase()}
            title={t.tajweed}
            description={`${passport.tajweed.completed}/${passport.tajweed.totalTopics} ${t.completed.toLocaleLowerCase()}`}
          >
            <ProgressBar
              value={passport.tajweed.progressPercentage}
              label={t.tajweed}
            />

            <div className="mt-5 grid grid-cols-2 gap-3">
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4">
                <p className="text-xs font-black text-emerald-700">
                  {t.completed}
                </p>
                <p className="mt-2 text-2xl font-black text-emerald-950">
                  {passport.tajweed.completed}
                </p>
              </div>
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-4">
                <p className="text-xs font-black text-amber-700">
                  {t.learning}
                </p>
                <p className="mt-2 text-2xl font-black text-amber-950">
                  {passport.tajweed.learning}
                </p>
              </div>
            </div>
          </SectionCard>
        </div>

        <SectionCard
          className="mt-6"
          eyebrow={t.attendance.toUpperCase()}
          title={t.recentAttendance}
          description={`${t.attendanceRate}: ${passport.attendance.attendanceRate}%`}
        >
          {passport.attendance.recent.length === 0 ? (
            <p className="text-sm font-semibold text-slate-500">
              {t.noAttendance}
            </p>
          ) : (
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {passport.attendance.recent.map((record) => {
                const status = attendanceStatus[record.status];

                return (
                  <div
                    key={`${record.date}-${record.status}`}
                    className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3"
                  >
                    <span className="text-sm font-bold text-slate-700">
                      {formatDate(record.date, locale)}
                    </span>
                    <StatusPill tone={status.tone}>
                      {status.label}
                    </StatusPill>
                  </div>
                );
              })}
            </div>
          )}
        </SectionCard>
      </div>
    </main>
  );
}