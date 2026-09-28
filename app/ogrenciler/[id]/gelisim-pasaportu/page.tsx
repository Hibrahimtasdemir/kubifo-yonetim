import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { requireStudentEducationOverviewAccess } from "@/lib/auth";
import {
  getStudentDevelopmentPassport,
  type PassportAttendanceStatus,
} from "@/lib/student-development/passport";
import PageHeader from "@/components/ui/PageHeader";
import SectionCard from "@/components/ui/SectionCard";
import StatCard from "@/components/ui/StatCard";
import StatusPill from "@/components/ui/StatusPill";

type Props = {
  params: Promise<{ id: string }>;
};

type Locale = "tr" | "de";

const copy = {
  tr: {
    title: "Gelişim Pasaportu",
    description:
      "Müfredat, ezber, Elif-Bâ & Kur’an, Tecvid ve yoklama gelişimini tek ekranda takip et.",
    back: "Öğrenciye Dön",
    class: "Sınıf",
    active: "Aktif",
    inactive: "Pasif",
    curriculum: "Müfredat",
    memorization: "Ezber",
    quran: "Elif-Bâ & Kur’an",
    tajweed: "Tecvid",
    attendance: "Yoklama",
    completed: "Tamamlandı",
    learning: "Çalışılıyor",
    total: "Toplam",
    achieved: "Kazanıldı",
    developing: "Gelişiyor",
    reviewNeeded: "Tekrar Gerekli",
    noCurriculum: "Aktif müfredat bulunamadı.",
    noData: "Henüz kayıt yok.",
    readingLevel: "Okuma seviyesi",
    currentPosition: "Güncel konum",
    lastReading: "Son okuma",
    juz: "Cüz",
    page: "Sayfa",
    surah: "Sure",
    attendanceRate: "Katılım oranı",
    recentAttendance: "Son yoklamalar",
    nextTargetsEyebrow: "SIRADAKİ ADIM",
    nextTargetsTitle: "Sıradaki Hedefler",
    nextTargetsDescription:
      "Öğrencinin mevcut ilerlemesine göre devam edilecek ilk konu ve çalışmalar.",
    attentionEyebrow: "ÖĞRETMEN TAKİBİ",
    attentionTitle: "Dikkat Merkezi",
    attentionDescription:
      "Tekrar, devam eden çalışma ve yoklama verilerinden hızlı takip özeti.",
    noTarget: "Bu alandaki çalışmalar tamamlandı.",
    targetLearning: "Devam ediyor",
    targetNext: "Sıradaki",
    curriculumReview: "Tekrar gereken kazanım",
    activeMemorization: "Devam eden ezber",
    activeTajweed: "Devam eden tecvid",
    recentAbsence: "Son 12 kayıtta devamsız",
    recentExcused: "Son 12 kayıtta mazeretli",
    allClear: "Şu anda öne çıkan takip maddesi yok.",
    openQuran: "Ezber & Kur’an Detayı",
    openClass: "Sınıfı Aç",
    statuses: {
      present: "Geldi",
      absent: "Gelmedi",
      excused: "Mazeretli",
      late: "Geç Geldi",
    },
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
      "Lehrplan, Auswendiglernen, Elif-Bâ & Koran, Tadschwid und Anwesenheit in einer Ansicht verfolgen.",
    back: "Zum Schüler",
    class: "Klasse",
    active: "Aktiv",
    inactive: "Inaktiv",
    curriculum: "Lehrplan",
    memorization: "Auswendiglernen",
    quran: "Elif-Bâ & Koran",
    tajweed: "Tadschwid",
    attendance: "Anwesenheit",
    completed: "Abgeschlossen",
    learning: "In Arbeit",
    total: "Gesamt",
    achieved: "Erreicht",
    developing: "In Entwicklung",
    reviewNeeded: "Wiederholung nötig",
    noCurriculum: "Kein aktiver Lehrplan vorhanden.",
    noData: "Noch keine Einträge.",
    readingLevel: "Leseniveau",
    currentPosition: "Aktuelle Position",
    lastReading: "Letzte Lesung",
    juz: "Dschuz",
    page: "Seite",
    surah: "Sure",
    attendanceRate: "Teilnahmequote",
    recentAttendance: "Letzte Anwesenheiten",
    nextTargetsEyebrow: "NÄCHSTER SCHRITT",
    nextTargetsTitle: "Nächste Ziele",
    nextTargetsDescription:
      "Die nächsten Themen und Aufgaben auf Basis des aktuellen Lernstands.",
    attentionEyebrow: "LEHRER-FOKUS",
    attentionTitle: "Aufmerksamkeitszentrum",
    attentionDescription:
      "Kompakte Übersicht zu Wiederholung, laufenden Aufgaben und Anwesenheit.",
    noTarget: "Die Aufgaben in diesem Bereich sind abgeschlossen.",
    targetLearning: "Läuft",
    targetNext: "Als Nächstes",
    curriculumReview: "Lernziele mit Wiederholungsbedarf",
    activeMemorization: "Laufende Auswendiglernaufgabe",
    activeTajweed: "Laufendes Tadschwid-Thema",
    recentAbsence: "Abwesenheiten in den letzten 12 Einträgen",
    recentExcused: "Entschuldigte Fehlzeiten in den letzten 12 Einträgen",
    allClear: "Derzeit gibt es keinen hervorgehobenen Nachverfolgungspunkt.",
    openQuran: "Auswendiglernen & Koran öffnen",
    openClass: "Klasse öffnen",
    statuses: {
      present: "Anwesend",
      absent: "Abwesend",
      excused: "Entschuldigt",
      late: "Verspätet",
    },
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
  if (!value) {
    return "—";
  }

  return new Intl.DateTimeFormat(
    locale === "de" ? "de-DE" : "tr-TR",
    {
      dateStyle: "medium",
      timeZone: "Europe/Berlin",
    },
  ).format(new Date(`${value.slice(0, 10)}T12:00:00`));
}

function attendanceTone(status: PassportAttendanceStatus) {
  if (status === "present") return "success" as const;
  if (status === "absent") return "danger" as const;
  if (status === "excused") return "warning" as const;
  return "violet" as const;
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
        className="mt-2 h-2 overflow-hidden rounded-full bg-slate-200"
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

export default async function StudentDevelopmentPassportPage({
  params,
}: Props) {
  const { id } = await params;
  const [localeValue, auditT] = await Promise.all([
    getLocale(),
    getTranslations("FinalI18nAudit8.studentDevelopment"),
  ]);
  const locale = (localeValue === "de" ? "de" : "tr") as Locale;
  const t = {
    ...copy[locale],
    eyebrow: auditT("eyebrow"),
  };

  await requireStudentEducationOverviewAccess(id);

  const passport = await getStudentDevelopmentPassport(id);

  if (!passport) {
    notFound();
  }

  const fullName =
    `${passport.student.firstName} ${passport.student.lastName}`.trim();

  const readingLevelLabel = passport.quran.readingLevel
    ? t.readingLevels[passport.quran.readingLevel]
    : "—";

  return (
    <main className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
      <PageHeader
        eyebrow={t.eyebrow}
        title={`${fullName} · ${t.title}`}
        description={t.description}
        actions={
          <Link
            href={`/ogrenciler/${id}`}
            className="inline-flex min-h-11 items-center justify-center rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-black text-slate-700 transition hover:bg-slate-50"
          >
            ← {t.back}
          </Link>
        }
      />

      <section className="mb-6 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          title={t.class}
          value={passport.student.className ?? "—"}
          description={
            passport.student.isActive ? t.active : t.inactive
          }
          tone="brand"
        />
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
          description={`${passport.memorization.learning} ${t.learning.toLocaleLowerCase()}`}
          tone="emerald"
        />
        <StatCard
          title={t.attendance}
          value={`${passport.attendance.attendanceRate}%`}
          description={`${passport.attendance.total} ${t.total.toLocaleLowerCase()}`}
          tone="violet"
        />
      </section>

      <div className="grid gap-6 xl:grid-cols-2">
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
            label={t.curriculum}
          />

          <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4">
              <p className="text-xs font-black tracking-wide text-emerald-700">
                {t.achieved}
              </p>
              <p className="mt-2 text-2xl font-black text-emerald-950">
                {passport.curriculum.assessments.achieved}
              </p>
            </div>

            <div className="rounded-xl border border-sky-200 bg-sky-50 p-4">
              <p className="text-xs font-black tracking-wide text-sky-700">
                {t.developing}
              </p>
              <p className="mt-2 text-2xl font-black text-sky-950">
                {passport.curriculum.assessments.developing}
              </p>
            </div>

            <div className="rounded-xl border border-amber-200 bg-amber-50 p-4">
              <p className="text-xs font-black tracking-wide text-amber-700">
                {t.reviewNeeded}
              </p>
              <p className="mt-2 text-2xl font-black text-amber-950">
                {passport.curriculum.assessments.reviewNeeded}
              </p>
            </div>
          </div>

          {passport.student.classId && (
            <div className="mt-5">
              <Link
                href={`/siniflar/${passport.student.classId}`}
                className="inline-flex min-h-10 items-center justify-center rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-black text-slate-700 transition hover:bg-slate-50"
              >
                {t.openClass} →
              </Link>
            </div>
          )}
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
              <p className="text-xs font-black tracking-wide text-emerald-700">
                {t.completed}
              </p>
              <p className="mt-2 text-2xl font-black text-emerald-950">
                {passport.memorization.memorized}
              </p>
            </div>

            <div className="rounded-xl border border-amber-200 bg-amber-50 p-4">
              <p className="text-xs font-black tracking-wide text-amber-700">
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

          <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="rounded-xl border border-sky-200 bg-sky-50 p-4">
              <p className="text-xs font-black tracking-wide text-sky-700">
                {t.readingLevel}
              </p>
              <p className="mt-2 text-sm font-black text-sky-950">
                {readingLevelLabel}
              </p>
            </div>

            <div className="rounded-xl border border-violet-200 bg-violet-50 p-4">
              <p className="text-xs font-black tracking-wide text-violet-700">
                {t.currentPosition}
              </p>
              <p className="mt-2 text-sm font-black text-violet-950">
                {passport.quran.currentJuz
                  ? `${t.juz} ${passport.quran.currentJuz}`
                  : "—"}
                {passport.quran.currentPage
                  ? ` · ${t.page} ${passport.quran.currentPage}`
                  : ""}
              </p>
              {passport.quran.currentSurah && (
                <p className="mt-1 text-xs font-bold text-violet-700">
                  {t.surah}: {passport.quran.currentSurah}
                </p>
              )}
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
              <p className="text-xs font-black tracking-wide text-slate-500">
                {t.lastReading}
              </p>
              <p className="mt-2 text-sm font-black text-slate-950">
                {formatDate(
                  passport.quran.lastReadingDate,
                  locale,
                )}
              </p>
            </div>
          </div>

          <div className="mt-5">
            <Link
              href={`/ogrenciler/${id}/ezber-kuran`}
              className="inline-flex min-h-10 items-center justify-center rounded-xl bg-[#264253] px-4 py-2 text-sm font-black text-white transition hover:bg-[#1f3644]"
            >
              {t.openQuran} →
            </Link>
          </div>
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
              <p className="text-xs font-black tracking-wide text-emerald-700">
                {t.completed}
              </p>
              <p className="mt-2 text-2xl font-black text-emerald-950">
                {passport.tajweed.completed}
              </p>
            </div>

            <div className="rounded-xl border border-amber-200 bg-amber-50 p-4">
              <p className="text-xs font-black tracking-wide text-amber-700">
                {t.learning}
              </p>
              <p className="mt-2 text-2xl font-black text-amber-950">
                {passport.tajweed.learning}
              </p>
            </div>
          </div>
        </SectionCard>
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-2">
        <SectionCard
          eyebrow={t.nextTargetsEyebrow}
          title={t.nextTargetsTitle}
          description={t.nextTargetsDescription}
        >
          <div className="grid gap-3">
            {[
              {
                label: t.memorization,
                target: passport.nextTargets.memorization,
                href: `/ogrenciler/${id}/ezber-kuran?tab=memorization`,
                tone: "emerald",
              },
              {
                label: t.quran,
                target: passport.nextTargets.quran,
                href: `/ogrenciler/${id}/ezber-kuran?tab=quran`,
                tone: "sky",
              },
              {
                label: t.tajweed,
                target: passport.nextTargets.tajweed,
                href: `/ogrenciler/${id}/ezber-kuran?tab=tajweed`,
                tone: "amber",
              },
            ].map((item) => {
              const title = item.target
                ? locale === "de"
                  ? item.target.titleDe
                  : item.target.titleTr
                : null;

              const toneClasses = {
                emerald:
                  "border-emerald-200 bg-emerald-50 text-emerald-950",
                sky: "border-sky-200 bg-sky-50 text-sky-950",
                amber:
                  "border-amber-200 bg-amber-50 text-amber-950",
              } as const;

              return (
                <Link
                  key={item.label}
                  href={item.href}
                  className={`block rounded-2xl border p-4 transition hover:shadow-sm ${
                    toneClasses[item.tone as keyof typeof toneClasses]
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-xs font-black tracking-[0.08em] opacity-65">
                        {item.label}
                      </p>
                      <p className="mt-1 font-black leading-6">
                        {title ?? t.noTarget}
                      </p>
                    </div>

                    {item.target && (
                      <span className="shrink-0 rounded-full bg-white/70 px-3 py-1 text-[11px] font-black">
                        {item.target.state === "learning"
                          ? t.targetLearning
                          : t.targetNext}
                      </span>
                    )}
                  </div>
                </Link>
              );
            })}
          </div>
        </SectionCard>

        <SectionCard
          eyebrow={t.attentionEyebrow}
          title={t.attentionTitle}
          description={t.attentionDescription}
        >
          {passport.curriculum.assessments.reviewNeeded > 0 ||
          passport.memorization.learning > 0 ||
          passport.tajweed.learning > 0 ||
          passport.attendance.absent > 0 ||
          passport.attendance.excused > 0 ? (
            <div className="grid gap-3">
              {passport.curriculum.assessments.reviewNeeded > 0 && (
                <div className="flex items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-amber-950">
                  <span className="text-sm font-black">
                    {t.curriculumReview}
                  </span>
                  <span className="text-lg font-black">
                    {passport.curriculum.assessments.reviewNeeded}
                  </span>
                </div>
              )}

              {passport.memorization.learning > 0 && (
                <div className="flex items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-emerald-950">
                  <span className="text-sm font-black">
                    {t.activeMemorization}
                  </span>
                  <span className="text-lg font-black">
                    {passport.memorization.learning}
                  </span>
                </div>
              )}

              {passport.tajweed.learning > 0 && (
                <div className="flex items-center justify-between gap-3 rounded-xl border border-sky-200 bg-sky-50 p-4 text-sky-950">
                  <span className="text-sm font-black">
                    {t.activeTajweed}
                  </span>
                  <span className="text-lg font-black">
                    {passport.tajweed.learning}
                  </span>
                </div>
              )}

              {passport.attendance.absent > 0 && (
                <div className="flex items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-red-950">
                  <span className="text-sm font-black">
                    {t.recentAbsence}
                  </span>
                  <span className="text-lg font-black">
                    {passport.attendance.absent}
                  </span>
                </div>
              )}

              {passport.attendance.excused > 0 && (
                <div className="flex items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-amber-950">
                  <span className="text-sm font-black">
                    {t.recentExcused}
                  </span>
                  <span className="text-lg font-black">
                    {passport.attendance.excused}
                  </span>
                </div>
              )}
            </div>
          ) : (
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm font-bold text-emerald-900">
              {t.allClear}
            </div>
          )}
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
            {t.noData}
          </p>
        ) : (
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {passport.attendance.recent.map((record) => (
              <div
                key={`${record.date}-${record.status}`}
                className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3"
              >
                <span className="text-sm font-bold text-slate-700">
                  {formatDate(record.date, locale)}
                </span>

                <StatusPill tone={attendanceTone(record.status)}>
                  {t.statuses[record.status]}
                </StatusPill>
              </div>
            ))}
          </div>
        )}
      </SectionCard>
    </main>
  );
}