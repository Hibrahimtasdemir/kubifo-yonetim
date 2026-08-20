import Link from "next/link";

type AppLocale = "tr" | "de";

type Props = {
  locale: AppLocale;
  teacherName: string;
  classCount: number;
  studentCount: number;
  completedAttendanceCount: number;
  totalClassCount: number;
  followUpCount: number;
  unreadAnnouncementCount: number;
  attendanceDate: string;
};

const copy = {
  tr: {
    eyebrow: "ÖĞRETMEN PORTALI",
    title: "Bugün neye odaklanmalısın?",
    greeting: "Merhaba",
    description:
      "Ders günü için en önemli işleri, duyuruları ve takip gerektiren başlıkları tek yerde gör.",
    metrics: {
      classes: "Sınıflarım",
      students: "Öğrencilerim",
      attendance: "Yoklama",
      announcements: "Okunmamış duyuru",
    },
    attendanceComplete: "tamamlandı",
    attentionClear: "Şu an ek takip gerektiren başlık yok.",
    attention:
      "{count} başlık takip gerektiriyor. Önce haftalık öncelikleri kontrol et.",
    actions: {
      attendance: "Yoklamaya Git",
      announcements: "Duyuruları Aç",
      classes: "Sınıflarım",
    },
  },
  de: {
    eyebrow: "LEHRKRAFT-PORTAL",
    title: "Worauf solltest du dich heute konzentrieren?",
    greeting: "Hallo",
    description:
      "Sieh die wichtigsten Aufgaben, Mitteilungen und offenen Punkte für den Unterrichtstag an einem Ort.",
    metrics: {
      classes: "Meine Klassen",
      students: "Meine Schüler",
      attendance: "Anwesenheit",
      announcements: "Ungelesene Mitteilungen",
    },
    attendanceComplete: "abgeschlossen",
    attentionClear: "Zurzeit gibt es keine offenen Punkte.",
    attention:
      "{count} Punkte brauchen Aufmerksamkeit. Prüfe zuerst die Wochenprioritäten.",
    actions: {
      attendance: "Zur Anwesenheit",
      announcements: "Mitteilungen öffnen",
      classes: "Meine Klassen",
    },
  },
} as const;

function interpolate(template: string, count: number) {
  return template.replace("{count}", String(count));
}

export default function TeacherPortalCommandCenter({
  locale,
  teacherName,
  classCount,
  studentCount,
  completedAttendanceCount,
  totalClassCount,
  followUpCount,
  unreadAnnouncementCount,
  attendanceDate,
}: Props) {
  const t = copy[locale];
  const displayName = teacherName.trim() || (locale === "de" ? "Lehrkraft" : "Öğretmen");

  return (
    <section className="mb-6 overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
      <div className="border-b border-slate-200 bg-gradient-to-br from-[#14283a] via-[#1d3148] to-[#3d1376] p-5 text-white sm:p-6">
        <p className="text-xs font-black tracking-[0.16em] text-violet-200">
          {t.eyebrow}
        </p>

        <div className="mt-3 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div className="min-w-0">
            <h2 className="text-2xl font-black sm:text-3xl">
              {t.greeting}, {displayName}
            </h2>
            <p className="mt-2 max-w-3xl text-sm font-semibold leading-6 text-slate-300">
              {t.description}
            </p>
          </div>

          <div
            className={[
              "rounded-2xl border px-4 py-3 text-sm font-black",
              followUpCount > 0
                ? "border-amber-300/30 bg-amber-300/10 text-amber-100"
                : "border-emerald-300/30 bg-emerald-300/10 text-emerald-100",
            ].join(" ")}
          >
            {followUpCount > 0
              ? interpolate(t.attention, followUpCount)
              : t.attentionClear}
          </div>
        </div>
      </div>

      <div className="p-4 sm:p-5">
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <div className="rounded-2xl border border-violet-100 bg-violet-50 p-4">
            <p className="text-xs font-black tracking-[0.08em] text-violet-600">
              {t.metrics.classes}
            </p>
            <p className="mt-2 text-3xl font-black text-violet-950">
              {classCount}
            </p>
          </div>

          <div className="rounded-2xl border border-sky-100 bg-sky-50 p-4">
            <p className="text-xs font-black tracking-[0.08em] text-sky-600">
              {t.metrics.students}
            </p>
            <p className="mt-2 text-3xl font-black text-sky-950">
              {studentCount}
            </p>
          </div>

          <div className="rounded-2xl border border-emerald-100 bg-emerald-50 p-4">
            <p className="text-xs font-black tracking-[0.08em] text-emerald-600">
              {t.metrics.attendance}
            </p>
            <p className="mt-2 text-3xl font-black text-emerald-950">
              {completedAttendanceCount}/{totalClassCount}
            </p>
            <p className="mt-1 text-xs font-bold text-emerald-700">
              {t.attendanceComplete}
            </p>
          </div>

          <div
            className={[
              "rounded-2xl border p-4",
              unreadAnnouncementCount > 0
                ? "border-rose-100 bg-rose-50"
                : "border-slate-200 bg-slate-50",
            ].join(" ")}
          >
            <p
              className={[
                "text-xs font-black tracking-[0.08em]",
                unreadAnnouncementCount > 0
                  ? "text-rose-600"
                  : "text-slate-500",
              ].join(" ")}
            >
              {t.metrics.announcements}
            </p>
            <p
              className={[
                "mt-2 text-3xl font-black",
                unreadAnnouncementCount > 0
                  ? "text-rose-950"
                  : "text-slate-800",
              ].join(" ")}
            >
              {unreadAnnouncementCount}
            </p>
          </div>
        </div>

        <div className="mt-4 grid gap-2 sm:grid-cols-3">
          <Link
            href={`/yoklama?date=${attendanceDate}`}
            className="inline-flex min-h-11 items-center justify-center rounded-xl bg-violet-600 px-4 text-sm font-black text-white transition hover:bg-violet-700"
          >
            {t.actions.attendance}
          </Link>

          <Link
            href="/duyurular"
            className="inline-flex min-h-11 items-center justify-center rounded-xl border border-rose-200 bg-rose-50 px-4 text-sm font-black text-rose-700 transition hover:bg-rose-100"
          >
            {t.actions.announcements}
          </Link>

          <Link
            href="/siniflar"
            className="inline-flex min-h-11 items-center justify-center rounded-xl border border-[#264253]/20 bg-[#edf4f7] px-4 text-sm font-black text-[#264253] transition hover:bg-[#dfecef]"
          >
            {t.actions.classes}
          </Link>
        </div>
      </div>
    </section>
  );
}