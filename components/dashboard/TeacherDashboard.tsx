import Link from "next/link";
import { getLocale } from "next-intl/server";
import type { AppUser } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";
import PageHeader from "@/components/ui/PageHeader";
import StatCard from "@/components/ui/StatCard";
import SectionCard from "@/components/ui/SectionCard";
import EmptyState from "@/components/ui/EmptyState";
import StatusPill from "@/components/ui/StatusPill";

type AppLocale = "tr" | "de";

type ClassRoom = {
  id: string;
  name: string;
  academic_year: string;
  meeting_day: string;
  start_time: string;
  end_time: string;
};

type EnrollmentRow = {
  class_id: string | null;
  student_id: string;
};

type StudentRow = {
  id: string;
};

type AttendanceRecord = {
  class_id: string;
  student_id: string;
  status: "present" | "absent" | "excused" | "late";
};

type TeacherAssignmentRow = {
  class_id: string;
};

type StatCardTone =
  | "slate"
  | "brand"
  | "blue"
  | "emerald"
  | "red"
  | "amber"
  | "violet";

type SummaryCard = {
  title: string;
  value: string;
  description: string;
  tone: StatCardTone;
};

const copyByLocale = {
  tr: {
    eyebrow: "ÖĞRETMEN PANELİ",
    dashboardTitle: "Öğretmen Dashboard'u",
    description:
      "Sınıflarını, öğrencilerini ve bu haftanın yoklama durumunu tek ekrandan takip et.",
    attendanceAction: "Yoklamaya Git",
    classesAction: "Sınıflarım",
    stats: {
      classes: "GÖREVLİ SINIF",
      classesDescription: "Aktif öğretmen ataması bulunan sınıflar",
      students: "ÖĞRENCİLERİM",
      studentsDescription: "Görevli olduğun sınıflardaki aktif öğrenciler",
      completed: "TAMAMLANAN YOKLAMA",
      completedDescription: "Bu haftanın yoklaması tamamlanan sınıflar",
      attention: "DİKKAT GEREKTİREN",
      attentionDescription: "Gelmedi, izinli veya geç gelen öğrenciler",
    },
    quickEyebrow: "HIZLI ERİŞİM",
    quickTitle: "Ders günü işlemleri",
    quickDescription:
      "Sınıf, öğrenci ve yoklama işlemlerine doğrudan ulaş.",
    actions: {
      classes: "Sınıflarım",
      classesDescription: "Atandığın sınıfları ve öğrenci sayılarını gör.",
      students: "Öğrencilerim",
      studentsDescription: "Sadece kendi sınıflarındaki öğrencileri listele.",
      attendance: "Yoklama",
      attendanceDescription: "Bu haftanın yoklamasını al veya güncelle.",
    },
    attendanceEyebrow: "BU HAFTANIN YOKLAMASI",
    attendanceTitle: "Sınıf bazında yoklama durumu",
    attendanceDescription:
      "Her sınıfın aktif öğrenci sayısı ile kaydedilen yoklama kayıtları karşılaştırılır.",
    noAssignmentTitle: "Henüz atanmış sınıf bulunmuyor",
    noAssignmentDescription:
      "Öğretmen hesabın aktif; ancak sana atanmış bir sınıf bulunmuyor. Yönetici sınıf atamasını tamamladığında burada görünecek.",
    profileMissingTitle: "Öğretmen profili bağlantısı eksik",
    profileMissingDescription:
      "Bu kullanıcı hesabı bir öğretmen kaydıyla eşleştirilmeden sınıf ve yoklama verileri gösterilemez.",
    databaseErrorTitle: "Öğretmen dashboard verileri alınamadı.",
    databaseErrorDescription:
      "Sayfayı yenile. Sorun devam ederse terminal veya Vercel loglarını kontrol et.",
    classDetail: "Sınıf Detayı",
    curriculum: "Yıllık Plan",
    takeAttendance: "Yoklama Al",
    studentCount: "Öğrenci",
    recordedCount: "Kayıt",
    complete: "Tamamlandı",
    pending: "Bekliyor",
    noStudents: "Öğrenci yok",
    present: "Geldi",
    absent: "Gelmedi",
    excused: "İzinli",
    late: "Geç",
  },
  de: {
    eyebrow: "LEHRKRAFT-DASHBOARD",
    dashboardTitle: "Lehrkraft-Dashboard",
    description:
      "Behalte deine Klassen, Schüler und den Anwesenheitsstatus dieser Woche auf einer Seite im Blick.",
    attendanceAction: "Zur Anwesenheit",
    classesAction: "Meine Klassen",
    stats: {
      classes: "ZUGEWIESENE KLASSEN",
      classesDescription: "Klassen mit aktiver Lehrkraftzuweisung",
      students: "MEINE SCHÜLER",
      studentsDescription: "Aktive Schüler in deinen Klassen",
      completed: "ABGESCHLOSSENE ANWESENHEIT",
      completedDescription: "Klassen mit vollständiger Erfassung in dieser Woche",
      attention: "AUFMERKSAMKEIT NÖTIG",
      attentionDescription: "Fehlende, entschuldigte oder verspätete Schüler",
    },
    quickEyebrow: "SCHNELLZUGRIFF",
    quickTitle: "Vorgänge am Unterrichtstag",
    quickDescription:
      "Öffne Klassen, Schüler und Anwesenheit direkt.",
    actions: {
      classes: "Meine Klassen",
      classesDescription: "Zugewiesene Klassen und Schülerzahlen ansehen.",
      students: "Meine Schüler",
      studentsDescription: "Nur Schüler aus deinen Klassen anzeigen.",
      attendance: "Anwesenheit",
      attendanceDescription: "Anwesenheit dieser Woche erfassen oder aktualisieren.",
    },
    attendanceEyebrow: "ANWESENHEIT DIESER WOCHE",
    attendanceTitle: "Anwesenheitsstatus nach Klasse",
    attendanceDescription:
      "Aktive Schüler und gespeicherte Anwesenheitseinträge werden je Klasse verglichen.",
    noAssignmentTitle: "Noch keine Klasse zugewiesen",
    noAssignmentDescription:
      "Dein Lehrkraftkonto ist aktiv, aber derzeit ist dir keine Klasse zugewiesen. Nach der Zuweisung erscheint sie hier.",
    profileMissingTitle: "Verknüpfung zum Lehrkraftprofil fehlt",
    profileMissingDescription:
      "Klassen- und Anwesenheitsdaten können erst angezeigt werden, wenn dieses Benutzerkonto mit einer Lehrkraft verknüpft ist.",
    databaseErrorTitle: "Die Dashboard-Daten der Lehrkraft konnten nicht geladen werden.",
    databaseErrorDescription:
      "Lade die Seite neu. Wenn das Problem bleibt, prüfe die Terminal- oder Vercel-Logs.",
    classDetail: "Klassendetails",
    curriculum: "Jahreslehrplan",
    takeAttendance: "Anwesenheit erfassen",
    studentCount: "Schüler",
    recordedCount: "Einträge",
    complete: "Abgeschlossen",
    pending: "Offen",
    noStudents: "Keine Schüler",
    present: "Anwesend",
    absent: "Fehlt",
    excused: "Entschuldigt",
    late: "Verspätet",
  },
} as const;

function getAppLocale(locale: string): AppLocale {
  return locale === "de" ? "de" : "tr";
}

function getTodayInBerlin() {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Berlin",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());

  const year = parts.find((part) => part.type === "year")?.value;
  const month = parts.find((part) => part.type === "month")?.value;
  const day = parts.find((part) => part.type === "day")?.value;

  return `${year}-${month}-${day}`;
}

function getAttendanceReferenceDate(today: string) {
  const date = new Date(`${today}T12:00:00Z`);
  const dayOfWeek = date.getUTCDay();
  const dayDifference = dayOfWeek === 0 ? -1 : 6 - dayOfWeek;

  date.setUTCDate(date.getUTCDate() + dayDifference);

  return date.toISOString().slice(0, 10);
}

function formatDate(value: string, locale: AppLocale) {
  return new Intl.DateTimeFormat(locale === "de" ? "de-DE" : "tr-TR", {
    dateStyle: "long",
  }).format(new Date(`${value}T12:00:00`));
}

function formatTime(value: string) {
  return value.slice(0, 5);
}

function QuickLink({
  href,
  title,
  description,
  tone,
}: {
  href: string;
  title: string;
  description: string;
  tone: "blue" | "violet" | "brand";
}) {
  const classes = {
    blue: "border-blue-200 bg-blue-50 text-blue-900 hover:bg-blue-100",
    violet:
      "border-violet-200 bg-violet-50 text-violet-900 hover:bg-violet-100",
    brand:
      "border-[#264253]/20 bg-[#edf4f7] text-[#264253] hover:bg-[#dfecef]",
  };

  return (
    <Link
      href={href}
      className={`group min-w-0 rounded-2xl border p-4 transition duration-200 hover:-translate-y-0.5 hover:shadow-md motion-reduce:transform-none motion-reduce:transition-none ${classes[tone]}`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-black">{title}</p>
          <p className="mt-1 text-xs leading-5 opacity-80">{description}</p>
        </div>
        <span
          aria-hidden="true"
          className="shrink-0 font-black opacity-40 transition group-hover:translate-x-0.5 group-hover:opacity-100"
        >
          →
        </span>
      </div>
    </Link>
  );
}

function EmptyTeacherDashboard({
  locale,
  reason,
}: {
  locale: AppLocale;
  reason: "profile" | "assignment";
}) {
  const copy = copyByLocale[locale];

  return (
    <main className="min-h-screen overflow-x-clip bg-slate-100 p-4 text-slate-900 sm:p-6 md:p-8">
      <div className="mx-auto max-w-[1440px]">
        <PageHeader
          className="mb-6"
          eyebrow={copy.eyebrow}
          title={copy.dashboardTitle}
          description={copy.description}
          actions={
            <Link
              href="/siniflar"
              className="inline-flex min-h-11 items-center justify-center rounded-xl bg-[#264253] px-5 py-3 text-sm font-bold text-white transition hover:bg-[#1d3441]"
            >
              {copy.classesAction}
            </Link>
          }
        />

        <SectionCard>
          <EmptyState
            title={
              reason === "profile"
                ? copy.profileMissingTitle
                : copy.noAssignmentTitle
            }
            description={
              reason === "profile"
                ? copy.profileMissingDescription
                : copy.noAssignmentDescription
            }
          />
        </SectionCard>
      </div>
    </main>
  );
}

export default async function TeacherDashboard({
  currentUser,
}: {
  currentUser: AppUser;
}) {
  const locale = getAppLocale(await getLocale());
  const copy = copyByLocale[locale];

  if (!currentUser.teacherId) {
    return (
      <EmptyTeacherDashboard
        locale={locale}
        reason="profile"
      />
    );
  }

  const assignmentsResponse = await supabaseAdmin
    .from("class_teacher_assignments")
    .select("class_id")
    .eq("teacher_id", currentUser.teacherId)
    .eq("is_active", true);

  const assignments =
    (assignmentsResponse.data ?? []) as TeacherAssignmentRow[];
  const assignedClassIds = Array.from(
    new Set(assignments.map((assignment) => assignment.class_id))
  );

  if (assignedClassIds.length === 0) {
    return (
      <EmptyTeacherDashboard
        locale={locale}
        reason="assignment"
      />
    );
  }

  const today = getTodayInBerlin();
  const attendanceDate = getAttendanceReferenceDate(today);

  const [classesResponse, enrollmentsResponse, attendanceResponse] =
    await Promise.all([
      supabaseAdmin
        .from("classes")
        .select(
          "id, name, academic_year, meeting_day, start_time, end_time"
        )
        .in("id", assignedClassIds)
        .eq("is_active", true)
        .order("name"),
      supabaseAdmin
        .from("enrollments")
        .select("class_id, student_id")
        .in("class_id", assignedClassIds)
        .eq("is_active", true),
      supabaseAdmin
        .from("attendance_records")
        .select("class_id, student_id, status")
        .in("class_id", assignedClassIds)
        .eq("attendance_date", attendanceDate),
    ]);

  const enrollments =
    (enrollmentsResponse.data ?? []) as EnrollmentRow[];
  const studentIds = Array.from(
    new Set(enrollments.map((enrollment) => enrollment.student_id))
  );

  const studentsResponse =
    studentIds.length > 0
      ? await supabaseAdmin
          .from("students")
          .select("id")
          .in("id", studentIds)
          .eq("is_active", true)
      : { data: [] as StudentRow[], error: null };

  const databaseError =
    assignmentsResponse.error ||
    classesResponse.error ||
    enrollmentsResponse.error ||
    attendanceResponse.error ||
    studentsResponse.error;

  if (databaseError) {
    console.error("[Teacher dashboard database error]", {
      assignmentsError: assignmentsResponse.error,
      classesError: classesResponse.error,
      enrollmentsError: enrollmentsResponse.error,
      attendanceError: attendanceResponse.error,
      studentsError: studentsResponse.error,
    });
  }

  const classes = (classesResponse.data ?? []) as ClassRoom[];
  const students = (studentsResponse.data ?? []) as StudentRow[];
  const attendanceRecords =
    (attendanceResponse.data ?? []) as AttendanceRecord[];
  const activeStudentIds = new Set(students.map((student) => student.id));
  const studentIdsByClassId = new Map<string, Set<string>>();

  enrollments.forEach((enrollment) => {
    if (!enrollment.class_id || !activeStudentIds.has(enrollment.student_id)) {
      return;
    }

    const currentIds =
      studentIdsByClassId.get(enrollment.class_id) ?? new Set<string>();
    currentIds.add(enrollment.student_id);
    studentIdsByClassId.set(enrollment.class_id, currentIds);
  });

  const validAttendanceRecords = attendanceRecords.filter(
    (record) =>
      activeStudentIds.has(record.student_id) &&
      assignedClassIds.includes(record.class_id)
  );

  const classAttendanceRows = classes.map((classRoom) => {
    const expectedStudentIds =
      studentIdsByClassId.get(classRoom.id) ?? new Set<string>();
    const classRecords = validAttendanceRecords.filter(
      (record) =>
        record.class_id === classRoom.id &&
        expectedStudentIds.has(record.student_id)
    );
    const recordedCount = new Set(
      classRecords.map((record) => record.student_id)
    ).size;
    const expectedCount = expectedStudentIds.size;

    return {
      classRoom,
      expectedCount,
      recordedCount,
      presentCount: classRecords.filter((record) => record.status === "present")
        .length,
      absentCount: classRecords.filter((record) => record.status === "absent")
        .length,
      excusedCount: classRecords.filter(
        (record) => record.status === "excused"
      ).length,
      lateCount: classRecords.filter((record) => record.status === "late")
        .length,
      isComplete: expectedCount > 0 && recordedCount >= expectedCount,
    };
  });

  const totalStudentCount = new Set(
    Array.from(studentIdsByClassId.values()).flatMap((ids) => Array.from(ids))
  ).size;
  const completedClassCount = classAttendanceRows.filter(
    (row) => row.isComplete
  ).length;
  const attentionCount = validAttendanceRecords.filter(
    (record) => record.status !== "present"
  ).length;

  const summaryCards: SummaryCard[] = [
    {
      title: copy.stats.classes,
      value: classes.length.toString(),
      description: copy.stats.classesDescription,
      tone: "violet",
    },
    {
      title: copy.stats.students,
      value: totalStudentCount.toString(),
      description: copy.stats.studentsDescription,
      tone: "blue",
    },
    {
      title: copy.stats.completed,
      value: `${completedClassCount}/${classes.length}`,
      description: copy.stats.completedDescription,
      tone: completedClassCount === classes.length ? "emerald" : "amber",
    },
    {
      title: copy.stats.attention,
      value: attentionCount.toString(),
      description: copy.stats.attentionDescription,
      tone: attentionCount > 0 ? "red" : "emerald",
    },
  ];

  return (
    <main className="min-h-screen overflow-x-clip bg-slate-100 p-4 text-slate-900 sm:p-6 md:p-8">
      <div className="mx-auto max-w-[1440px]">
        <PageHeader
          className="mb-6"
          eyebrow={copy.eyebrow}
          title={copy.dashboardTitle}
          description={copy.description}
          actions={
            <>
              <Link
                href={`/yoklama?date=${attendanceDate}`}
                className="inline-flex min-h-11 items-center justify-center rounded-xl bg-violet-600 px-5 py-3 text-sm font-bold text-white transition hover:bg-violet-700"
              >
                {copy.attendanceAction}
              </Link>
              <Link
                href="/siniflar"
                className="inline-flex min-h-11 items-center justify-center rounded-xl border border-[#264253]/20 bg-[#edf4f7] px-5 py-3 text-sm font-bold text-[#264253] transition hover:bg-[#dfecef]"
              >
                {copy.classesAction}
              </Link>
            </>
          }
        />

        {databaseError && (
          <div
            role="alert"
            className="mb-6 rounded-2xl border border-red-200 bg-red-50 p-4 text-red-800"
          >
            <p className="font-bold">{copy.databaseErrorTitle}</p>
            <p className="mt-1 text-sm leading-6">
              {copy.databaseErrorDescription}
            </p>
          </div>
        )}

        <section className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {summaryCards.map((card) => (
            <StatCard
              key={card.title}
              title={card.title}
              value={card.value}
              description={card.description}
              tone={card.tone}
              className="min-w-0 p-5"
            />
          ))}
        </section>

        <SectionCard
          className="mb-6"
          eyebrow={copy.quickEyebrow}
          title={copy.quickTitle}
          description={copy.quickDescription}
        >
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            <QuickLink
              href="/siniflar"
              title={copy.actions.classes}
              description={copy.actions.classesDescription}
              tone="violet"
            />
            <QuickLink
              href="/ogrenciler"
              title={copy.actions.students}
              description={copy.actions.studentsDescription}
              tone="blue"
            />
            <QuickLink
              href={`/yoklama?date=${attendanceDate}`}
              title={copy.actions.attendance}
              description={copy.actions.attendanceDescription}
              tone="brand"
            />
          </div>
        </SectionCard>

        <SectionCard
          eyebrow={copy.attendanceEyebrow}
          title={copy.attendanceTitle}
          description={`${copy.attendanceDescription} · ${formatDate(
            attendanceDate,
            locale
          )}`}
        >
          {classAttendanceRows.length > 0 ? (
            <div className="grid gap-4 lg:grid-cols-2">
              {classAttendanceRows.map((row) => {
                const hasStudents = row.expectedCount > 0;
                const statusLabel = !hasStudents
                  ? copy.noStudents
                  : row.isComplete
                    ? copy.complete
                    : copy.pending;
                const statusTone = !hasStudents
                  ? "neutral"
                  : row.isComplete
                    ? "success"
                    : "warning";

                return (
                  <article
                    key={row.classRoom.id}
                    className="min-w-0 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-xs font-black tracking-[0.14em] text-violet-600">
                          {row.classRoom.academic_year}
                        </p>
                        <h3 className="mt-1 truncate text-lg font-black text-slate-950">
                          {row.classRoom.name}
                        </h3>
                        <p className="mt-1 text-sm text-slate-500">
                          {row.classRoom.meeting_day} · {formatTime(row.classRoom.start_time)}–
                          {formatTime(row.classRoom.end_time)}
                        </p>
                      </div>
                      <StatusPill tone={statusTone}>{statusLabel}</StatusPill>
                    </div>

                    <div className="mt-4 grid grid-cols-3 gap-2">
                      <div className="rounded-xl bg-slate-50 p-3">
                        <p className="text-xs text-slate-500">
                          {copy.studentCount}
                        </p>
                        <p className="mt-1 text-lg font-black">
                          {row.expectedCount}
                        </p>
                      </div>
                      <div className="rounded-xl bg-slate-50 p-3">
                        <p className="text-xs text-slate-500">
                          {copy.recordedCount}
                        </p>
                        <p className="mt-1 text-lg font-black">
                          {row.recordedCount}
                        </p>
                      </div>
                      <div className="rounded-xl bg-red-50 p-3">
                        <p className="text-xs text-red-600">{copy.absent}</p>
                        <p className="mt-1 text-lg font-black text-red-700">
                          {row.absentCount}
                        </p>
                      </div>
                    </div>

                    <div className="mt-3 flex flex-wrap gap-2 text-xs font-bold">
                      <span className="rounded-full bg-emerald-50 px-3 py-1 text-emerald-700">
                        {copy.present}: {row.presentCount}
                      </span>
                      <span className="rounded-full bg-amber-50 px-3 py-1 text-amber-700">
                        {copy.excused}: {row.excusedCount}
                      </span>
                      <span className="rounded-full bg-violet-50 px-3 py-1 text-violet-700">
                        {copy.late}: {row.lateCount}
                      </span>
                    </div>

                    <div className="mt-4 grid gap-2 sm:grid-cols-3">
                      <Link
                        href={`/siniflar/${row.classRoom.id}`}
                        className="inline-flex min-h-10 items-center justify-center rounded-xl border border-slate-200 bg-white px-3 text-center text-sm font-bold text-slate-700 transition hover:bg-slate-50"
                      >
                        {copy.classDetail}
                      </Link>
                      <Link
                        href={`/siniflar/${row.classRoom.id}/mufredat`}
                        className="inline-flex min-h-10 items-center justify-center rounded-xl border border-[#264253]/20 bg-[#edf4f7] px-3 text-center text-sm font-bold text-[#264253] transition hover:bg-[#dfecef]"
                      >
                        {copy.curriculum}
                      </Link>
                      <Link
                        href={`/siniflar/${row.classRoom.id}/yoklama?date=${attendanceDate}`}
                        className="inline-flex min-h-10 items-center justify-center rounded-xl bg-violet-600 px-3 text-center text-sm font-bold text-white transition hover:bg-violet-700"
                      >
                        {copy.takeAttendance}
                      </Link>
                    </div>
                  </article>
                );
              })}
            </div>
          ) : (
            <EmptyState
              title={copy.noAssignmentTitle}
              description={copy.noAssignmentDescription}
            />
          )}
        </SectionCard>
      </div>
    </main>
  );
}