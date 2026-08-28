import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import {
  getTeacherAssignedClassIds,
  requireAnyRole,
} from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";
import PageHeader from "@/components/ui/PageHeader";
import StatCard from "@/components/ui/StatCard";
import SectionCard from "@/components/ui/SectionCard";
import EmptyState from "@/components/ui/EmptyState";

type ClassRoom = {
  id: string;
  name: string;
  meeting_day: string;
  start_time: string;
  end_time: string;
};

type Enrollment = {
  class_id: string | null;
  student_id: string;
};

type Student = {
  id: string;
  first_name: string;
  last_name: string;
};

type AttendanceStatus = "present" | "absent" | "excused" | "late";

type AttendanceRecord = {
  class_id: string;
  student_id: string;
  attendance_date: string;
  status: AttendanceStatus;
  note: string | null;
};

type AttendanceFilter =
  | "all"
  | "non_present"
  | "absent"
  | "excused"
  | "late";

type AttendanceOverviewProps = {
  searchParams: Promise<{
    date?: string;
    status?: string;
  }>;
};

type ClassAttendanceSummary = {
  classRoom: ClassRoom;
  expectedStudentCount: number;
  recordedStudentCount: number;
  absentCount: number;
  excusedCount: number;
  lateCount: number;
  isComplete: boolean;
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

const EMPTY_UUID = "00000000-0000-0000-0000-000000000000";

function getTodayDate() {
  const parts = new Intl.DateTimeFormat("en-GB", {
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

function isValidDate(value: string | undefined): value is string {
  return (
    typeof value === "string" &&
    /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(value)
  );
}

function isAttendanceFilter(
  value: string | undefined
): value is AttendanceFilter {
  return (
    value === "all" ||
    value === "non_present" ||
    value === "absent" ||
    value === "excused" ||
    value === "late"
  );
}

function formatDate(dateValue: string, isGerman: boolean) {
  return new Intl.DateTimeFormat(isGerman ? "de-DE" : "tr-TR", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  }).format(new Date(`${dateValue}T12:00:00`));
}

function formatMeetingDay(value: string, isGerman: boolean) {
  if (!isGerman) {
    return value;
  }

  const labels: Record<string, string> = {
    Pazartesi: "Montag",
    Salı: "Dienstag",
    Çarşamba: "Mittwoch",
    Perşembe: "Donnerstag",
    Cuma: "Freitag",
    Cumartesi: "Samstag",
    Pazar: "Sonntag",
    "Hafta içi": "Werktags",
  };

  return labels[value] ?? value;
}

function statusLabel(status: AttendanceStatus, isGerman: boolean) {
  const labels: Record<AttendanceStatus, string> = {
    present: isGerman ? "Anwesend" : "Geldi",
    absent: isGerman ? "Abwesend" : "Gelmedi",
    excused: isGerman ? "Entschuldigt" : "İzinli",
    late: isGerman ? "Verspätet" : "Geç geldi",
  };

  return labels[status];
}

function statusClass(status: AttendanceStatus) {
  const classes: Record<AttendanceStatus, string> = {
    present: "bg-green-100 text-green-700",
    absent: "bg-red-100 text-red-700",
    excused: "bg-amber-100 text-amber-700",
    late: "bg-violet-100 text-violet-700",
  };

  return classes[status];
}

function filterLabel(filter: AttendanceFilter, isGerman: boolean) {
  const labels: Record<AttendanceFilter, string> = {
    all: isGerman ? "Alle Anwesenheitseinträge" : "Tüm yoklama kayıtları",
    non_present: isGerman
      ? "Abwesende / entschuldigte Schüler"
      : "Gelmedi / İzinli öğrenciler",
    absent: isGerman ? "Abwesend" : "Gelmedi",
    excused: isGerman ? "Entschuldigt" : "İzinli",
    late: isGerman ? "Verspätet" : "Geç geldi",
  };

  return labels[filter];
}

export default async function AttendanceOverviewPage({
  searchParams,
}: AttendanceOverviewProps) {
  const [tAudit, locale] = await Promise.all([
    getTranslations("FinalI18nAudit2"),
    getLocale(),
  ]);
  const isGerman = locale === "de";
  const currentUser = await requireAnyRole("admin", "teacher");
  const isTeacher = currentUser.role === "teacher";

  const assignedClassIds = isTeacher
    ? await getTeacherAssignedClassIds(currentUser)
    : [];

  const classIdsForQuery = isTeacher
    ? assignedClassIds.length > 0
      ? assignedClassIds
      : [EMPTY_UUID]
    : null;

  const searchParamsValue = await searchParams;
  const todayDate = getTodayDate();

  const selectedDate: string = isValidDate(searchParamsValue.date)
    ? searchParamsValue.date
    : todayDate;

  const selectedStatus: AttendanceFilter = isAttendanceFilter(
    searchParamsValue.status
  )
    ? searchParamsValue.status
    : "non_present";

  const hasActiveFilter =
    selectedDate !== todayDate || selectedStatus !== "non_present";

  const classesQuery = supabaseAdmin
    .from("classes")
    .select("id, name, meeting_day, start_time, end_time")
    .eq("is_active", true)
    .order("name");

  const enrollmentsQuery = supabaseAdmin
    .from("enrollments")
    .select("class_id, student_id")
    .eq("is_active", true);

  const attendanceQuery = supabaseAdmin
    .from("attendance_records")
    .select("class_id, student_id, attendance_date, status, note")
    .eq("attendance_date", selectedDate);

  if (classIdsForQuery) {
    classesQuery.in("id", classIdsForQuery);
    enrollmentsQuery.in("class_id", classIdsForQuery);
    attendanceQuery.in("class_id", classIdsForQuery);
  }

  const [
    classesResponse,
    enrollmentsResponse,
    studentsResponse,
    attendanceResponse,
  ] = await Promise.all([
    classesQuery,
    enrollmentsQuery,
    supabaseAdmin
      .from("students")
      .select("id, first_name, last_name")
      .eq("is_active", true)
      .order("last_name")
      .order("first_name"),
    attendanceQuery,
  ]);

  const databaseError =
    classesResponse.error ||
    enrollmentsResponse.error ||
    studentsResponse.error ||
    attendanceResponse.error;

  if (databaseError) {
    console.error("[Genel yoklama havuzu hatası]", {
      classesError: classesResponse.error,
      enrollmentsError: enrollmentsResponse.error,
      studentsError: studentsResponse.error,
      attendanceError: attendanceResponse.error,
    });
  }

  const classes = (classesResponse.data ?? []) as ClassRoom[];
  const enrollments = (enrollmentsResponse.data ?? []) as Enrollment[];
  const students = (studentsResponse.data ?? []) as Student[];
  const attendanceRecords =
    (attendanceResponse.data ?? []) as AttendanceRecord[];

  const classById = new Map(
    classes.map((classRoom) => [classRoom.id, classRoom])
  );

  const studentById = new Map(
    students.map((student) => [student.id, student])
  );

  const activeStudentIds = new Set(students.map((student) => student.id));

  const validEnrollments = enrollments.filter(
    (
      enrollment
    ): enrollment is Enrollment & {
      class_id: string;
    } => {
      const classId = enrollment.class_id;

      if (!classId) {
        return false;
      }

      return (
        activeStudentIds.has(enrollment.student_id) &&
        classById.has(classId)
      );
    }
  );

  const studentIdsByClassId = new Map<string, Set<string>>();

  validEnrollments.forEach((enrollment) => {
    const currentStudentIds =
      studentIdsByClassId.get(enrollment.class_id) ?? new Set<string>();

    currentStudentIds.add(enrollment.student_id);

    studentIdsByClassId.set(enrollment.class_id, currentStudentIds);
  });

  const validAttendanceRecords = attendanceRecords.filter(
    (record) =>
      classById.has(record.class_id) && studentById.has(record.student_id)
  );

  const attendanceStudentIdsByClassId = new Map<string, Set<string>>();

  validAttendanceRecords.forEach((record) => {
    const currentStudentIds =
      attendanceStudentIdsByClassId.get(record.class_id) ??
      new Set<string>();

    currentStudentIds.add(record.student_id);

    attendanceStudentIdsByClassId.set(record.class_id, currentStudentIds);
  });

  const classSummaries: ClassAttendanceSummary[] = classes.map(
    (classRoom) => {
      const expectedStudentCount =
        studentIdsByClassId.get(classRoom.id)?.size ?? 0;

      const recordedStudentCount =
        attendanceStudentIdsByClassId.get(classRoom.id)?.size ?? 0;

      const classRecords = validAttendanceRecords.filter(
        (record) => record.class_id === classRoom.id
      );

      const absentCount = classRecords.filter(
        (record) => record.status === "absent"
      ).length;

      const excusedCount = classRecords.filter(
        (record) => record.status === "excused"
      ).length;

      const lateCount = classRecords.filter(
        (record) => record.status === "late"
      ).length;

      return {
        classRoom,
        expectedStudentCount,
        recordedStudentCount,
        absentCount,
        excusedCount,
        lateCount,
        isComplete:
          expectedStudentCount > 0 &&
          recordedStudentCount >= expectedStudentCount,
      };
    }
  );

  const completedClassCount = classSummaries.filter(
    (summary) => summary.isComplete
  ).length;

  const pendingClassCount = classSummaries.filter(
    (summary) =>
      summary.expectedStudentCount > 0 && !summary.isComplete
  ).length;

  const absentCount = validAttendanceRecords.filter(
    (record) => record.status === "absent"
  ).length;

  const excusedCount = validAttendanceRecords.filter(
    (record) => record.status === "excused"
  ).length;

  const lateCount = validAttendanceRecords.filter(
    (record) => record.status === "late"
  ).length;

  const poolRows = validAttendanceRecords
    .filter((record) => {
      if (selectedStatus === "all") {
        return true;
      }

      if (selectedStatus === "non_present") {
        return record.status === "absent" || record.status === "excused";
      }

      return record.status === selectedStatus;
    })
    .flatMap((record) => {
      const student = studentById.get(record.student_id);
      const classRoom = classById.get(record.class_id);

      if (!student || !classRoom) {
        return [];
      }

      return [
        {
          record,
          student,
          classRoom,
        },
      ];
    })
    .sort((first, second) => {
      const classComparison = first.classRoom.name.localeCompare(
        second.classRoom.name,
        "tr-TR"
      );

      if (classComparison !== 0) {
        return classComparison;
      }

      return `${first.student.last_name} ${first.student.first_name}`.localeCompare(
        `${second.student.last_name} ${second.student.first_name}`,
        "tr-TR"
      );
    });

  const attendanceSummaryCards: SummaryCard[] = [
    {
      title: isGerman ? "ABGESCHLOSSENE KLASSEN" : "TAMAMLANAN SINIF",
      value: completedClassCount.toString(),
      description: isGerman
        ? "Klassen mit vollständiger Anwesenheitserfassung"
        : "Tüm öğrencileri için kayıt girilmiş sınıflar",
      tone: "emerald",
    },
    {
      title: isGerman ? "AUSSTEHENDE KLASSEN" : "BEKLEYEN SINIF",
      value: pendingClassCount.toString(),
      description: isGerman
        ? "Klassen mit noch unvollständiger Anwesenheit"
        : "Henüz yoklaması tamamlanmamış sınıflar",
      tone: pendingClassCount > 0 ? "amber" : "emerald",
    },
    {
      title: isGerman ? "ABWESENDE SCHÜLER" : "GELMEYEN ÖĞRENCİ",
      value: absentCount.toString(),
      description: isGerman
        ? "Am ausgewählten Tag als abwesend markierte Schüler"
        : "Seçili tarihte “Gelmedi” işaretlenen öğrenciler",
      tone: absentCount > 0 ? "red" : "emerald",
    },
    {
      title: isGerman ? "ENTSCHULDIGT / VERSPÄTET" : "İZİNLİ / GEÇ GELEN",
      value: (excusedCount + lateCount).toString(),
      description: isGerman
        ? `Entschuldigt: ${excusedCount} · Verspätet: ${lateCount}`
        : `İzinli: ${excusedCount} · Geç gelen: ${lateCount}`,
      tone: excusedCount + lateCount > 0 ? "violet" : "slate",
    },
  ];

  return (
    <main className="min-h-screen overflow-x-clip bg-slate-100 p-4 text-slate-900 sm:p-6 md:p-8">
      <div className="mx-auto max-w-[1500px]">
        <PageHeader
          eyebrow={
            isTeacher
              ? isGerman
                ? "ANWESENHEIT MEINER KLASSEN"
                : "SINIF YOKLAMA TAKİBİ"
              : isGerman
                ? "ZENTRALE ANWESENHEIT"
                : "GENEL YOKLAMA HAVUZU"
          }
          title={
            isTeacher
              ? isGerman
                ? "Meine Anwesenheitsübersicht"
                : "Yoklama Özetim"
              : isGerman
                ? "Tägliche Anwesenheitsübersicht"
                : "Günlük Yoklama Özeti"
          }
          description={
            isTeacher
              ? isGerman
                ? "Anwesenheit und Erfassungsstatus deiner zugewiesenen Klassen verfolgen."
                : "Yalnızca görevli olduğun sınıflardaki yoklama kayıtlarını ve tamamlanma durumunu takip et."
              : isGerman
                ? "Anwesenheit aller Klassen, abwesende Schüler und noch offene Erfassungen zentral verfolgen."
                : "Tüm sınıflardaki yoklama kayıtlarını, gelmeyen öğrencileri ve yoklama bekleyen sınıfları tek ekrandan takip et."
          }
          actions={
            <div className="w-full rounded-2xl border border-violet-100 bg-violet-50 p-4 text-violet-900 sm:w-auto">
              <p className="text-xs font-black tracking-widest">
                {isGerman ? "AUSGEWÄHLTES DATUM" : "SEÇİLİ TARİH"}
              </p>

              <p className="mt-1 text-lg font-black">
                {formatDate(selectedDate, isGerman)}
              </p>
            </div>
          }
        />

        {databaseError && (
          <div className="mb-6 rounded-xl border border-red-200 bg-red-50 p-4 text-red-800">
            <p className="font-bold">
              {isGerman ? "Ein Teil der Anwesenheitsdaten konnte nicht geladen werden." : "Yoklama verilerinin bir kısmı alınamadı."}
            </p>

            <p className="mt-1 text-sm">
              {isGerman ? "Bitte prüfe die Fehlermeldung im VS-Code-Terminal." : "VS Code terminalindeki hata mesajını kontrol et."}
            </p>
          </div>
        )}

        <section className="mb-8 grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
          {attendanceSummaryCards.map((card) => (
            <StatCard
              key={card.title}
              title={card.title}
              value={card.value}
              description={card.description}
              tone={card.tone}
            />
          ))}
        </section>

        <SectionCard
          className="mb-8"
          eyebrow={tAudit("attendance.filtersEyebrow")}
          title={isGerman ? "Anwesenheitseinträge filtern" : "Yoklama Kayıtlarını Filtrele"}
          description={isGerman ? "Die täglichen Einträge nach Datum und Anwesenheitsstatus filtern." : "Tarih ve yoklama durumuna göre günlük kayıt havuzunu daralt."}
        >
          <form
            action="/yoklama"
            className="rounded-3xl border border-slate-200 bg-slate-50 p-4"
          >
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-[minmax(180px,0.8fr)_minmax(260px,1fr)_auto_auto] xl:items-end">
              <div className="min-w-0">
                <label
                  htmlFor="date"
                  className="mb-2 block text-sm font-black tracking-wide text-slate-700"
                >
                  {isGerman ? "Anwesenheitsdatum" : "Yoklama tarihi"}
                </label>

                <input
                  id="date"
                  name="date"
                  type="date"
                  defaultValue={selectedDate}
                  className="h-11 w-full min-w-0 rounded-xl border border-slate-200 bg-white px-3 text-sm outline-none transition focus:border-violet-500 focus:ring-2 focus:ring-violet-100"
                />
              </div>

              <div className="min-w-0">
                <label
                  htmlFor="status"
                  className="mb-2 block text-sm font-black tracking-wide text-slate-700"
                >
                  {isGerman ? "Anzuzeigende Einträge" : "Gösterilecek kayıtlar"}
                </label>

                <select
                  id="status"
                  name="status"
                  defaultValue={selectedStatus}
                  className="h-11 w-full min-w-0 rounded-xl border border-slate-200 bg-white px-3 text-sm outline-none transition focus:border-violet-500 focus:ring-2 focus:ring-violet-100"
                >
                  <option value="non_present">
                    {isGerman ? "Abwesende / entschuldigte Schüler" : "Gelmedi / İzinli öğrenciler"}
                  </option>
                  <option value="absent">{isGerman ? "Nur Abwesende" : "Sadece gelmeyenler"}</option>
                  <option value="excused">{isGerman ? "Nur Entschuldigte" : "Sadece izinliler"}</option>
                  <option value="late">{tAudit("attendance.lateOnly")}</option>
                  <option value="all">{tAudit("attendance.allRecords")}</option>
                </select>
              </div>

              <button
                type="submit"
                className="inline-flex h-11 items-center justify-center rounded-xl bg-violet-600 px-5 text-sm font-bold text-white transition hover:bg-violet-700"
              >
                {isGerman ? "Anzeigen" : "Göster"}
              </button>

              <Link
                href="/yoklama"
                className="inline-flex h-11 items-center justify-center rounded-xl border border-slate-200 bg-white px-5 text-sm font-bold text-slate-700 transition hover:bg-slate-100"
              >
                {isGerman ? "Zu heute" : "Bugüne Dön"}
              </Link>
            </div>

            {hasActiveFilter && (
              <p className="mt-3 text-sm font-semibold text-slate-500">
                {isGerman ? "Aktiver Filter" : "Aktif filtre"}: {formatDate(selectedDate, isGerman)} ·{" "}
                {filterLabel(selectedStatus, isGerman)}
              </p>
            )}
          </form>
        </SectionCard>

        <SectionCard
          className="mb-8"
          eyebrow={isGerman ? "ANWESENHEITSEINTRÄGE" : "YOKLAMA HAVUZU"}
          title={filterLabel(selectedStatus, isGerman)}
          description={
            isGerman
              ? `${formatDate(selectedDate, isGerman)}: ${poolRows.length} Einträge werden angezeigt.`
              : `${formatDate(selectedDate, isGerman)} tarihi için toplam ${poolRows.length} kayıt gösteriliyor.`
          }
        >
          {poolRows.length > 0 ? (
            <>
              <div className="grid gap-3 md:hidden">
                {poolRows.map(({ record, student, classRoom }) => (
                  <article
                    key={`${record.class_id}-${record.student_id}`}
                    className="min-w-0 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
                  >
                    <div className="flex min-w-0 items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="break-words text-base font-black text-slate-950">
                          {student.first_name} {student.last_name}
                        </p>

                        <p className="mt-1 break-words text-sm font-semibold text-slate-600">
                          {classRoom.name}
                        </p>

                        <p className="mt-1 text-xs text-slate-500">
                          {formatMeetingDay(classRoom.meeting_day, isGerman)} ·{" "}
                          {classRoom.start_time.slice(0, 5)}–
                          {classRoom.end_time.slice(0, 5)}
                        </p>
                      </div>

                      <span
                        className={`shrink-0 rounded-full px-3 py-1 text-xs font-bold ${statusClass(
                          record.status
                        )}`}
                      >
                        {statusLabel(record.status, isGerman)}
                      </span>
                    </div>

                    <div className="mt-4 rounded-xl bg-slate-50 p-3">
                      <p className="text-[11px] font-black tracking-[0.12em] text-slate-400">
                        NOT
                      </p>

                      <p className="mt-1 break-words text-sm leading-6 text-slate-600">
                        {record.note ?? "—"}
                      </p>
                    </div>

                    <div className="mt-4 grid gap-2">
                      {!isTeacher && (
                        <Link
                          href={`/ogrenciler/${student.id}`}
                          className="inline-flex min-h-11 items-center justify-center rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 text-center text-sm font-bold text-blue-700 transition hover:bg-blue-100"
                        >
                          {isGerman ? "Schülerdetails" : "Öğrenci Detayı"}
                        </Link>
                      )}

                      <Link
                        href={`/siniflar/${classRoom.id}/yoklama?date=${selectedDate}`}
                        className="inline-flex min-h-11 items-center justify-center rounded-xl bg-violet-600 px-4 py-3 text-center text-sm font-bold text-white transition hover:bg-violet-700"
                      >
                        {isGerman ? "Anwesenheit bearbeiten" : "Yoklamayı Düzenle"}
                      </Link>
                    </div>
                  </article>
                ))}
              </div>

              <div className="hidden overflow-x-auto md:block">
                <table className="w-full min-w-[950px] border-collapse text-left">
                  <thead>
                    <tr className="border-b border-slate-200 text-sm text-slate-500">
                      <th className="pb-3 font-semibold">{isGerman ? "Klasse" : "Sınıf"}</th>
                      <th className="pb-3 font-semibold">{isGerman ? "Schüler" : "Öğrenci"}</th>
                      <th className="pb-3 font-semibold">{isGerman ? "Status" : "Durum"}</th>
                      <th className="pb-3 font-semibold">{isGerman ? "Notiz" : "Not"}</th>
                      <th className="pb-3 font-semibold">{isGerman ? "Aktion" : "İşlem"}</th>
                    </tr>
                  </thead>

                  <tbody>
                    {poolRows.map(({ record, student, classRoom }) => (
                      <tr
                        key={`${record.class_id}-${record.student_id}`}
                        className="border-b border-slate-100 transition hover:bg-slate-50 last:border-0"
                      >
                        <td className="py-4">
                          <p className="font-semibold">{classRoom.name}</p>

                          <p className="mt-1 text-xs text-slate-500">
                            {formatMeetingDay(classRoom.meeting_day, isGerman)} ·{" "}
                            {classRoom.start_time.slice(0, 5)}–
                            {classRoom.end_time.slice(0, 5)}
                          </p>
                        </td>

                        <td className="py-4 font-semibold">
                          {student.first_name} {student.last_name}
                        </td>

                        <td className="py-4">
                          <span
                            className={`rounded-full px-3 py-1 text-xs font-bold ${statusClass(
                              record.status
                            )}`}
                          >
                            {statusLabel(record.status, isGerman)}
                          </span>
                        </td>

                        <td className="py-4 text-slate-600">
                          {record.note ?? "—"}
                        </td>

                        <td className="py-4">
                          <div className="flex flex-col gap-2">
                            {!isTeacher && (
                              <Link
                                href={`/ogrenciler/${student.id}`}
                                className="font-semibold text-blue-600 hover:underline"
                              >
                                {isGerman ? "Schülerdetails" : "Öğrenci Detayı"}
                              </Link>
                            )}

                            <Link
                              href={`/siniflar/${classRoom.id}/yoklama?date=${selectedDate}`}
                              className="text-sm font-semibold text-violet-700 hover:underline"
                            >
                              {isGerman ? "Anwesenheit bearbeiten" : "Yoklamayı Düzenle"}
                            </Link>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          ) : (
            <EmptyState
              title={isGerman ? "Keine Anwesenheitseinträge gefunden" : "Yoklama kaydı bulunamadı"}
              description={isGerman ? "Für diesen Filter wurden keine Anwesenheitseinträge gefunden. Wähle ein anderes Datum oder einen anderen Status." : "Bu filtre için yoklama kaydı bulunamadı. Farklı bir tarih veya durum seçerek tekrar deneyebilirsin."}
              action={
                hasActiveFilter ? (
                  <Link
                    href="/yoklama"
                    className="inline-flex rounded-xl border border-slate-200 bg-white px-5 py-3 font-bold text-slate-700 transition hover:bg-slate-100"
                  >
                    {isGerman ? "Zu heute" : "Bugüne Dön"}
                  </Link>
                ) : null
              }
            />
          )}
        </SectionCard>

        <SectionCard
          eyebrow={isGerman ? "KLASSENSTATUS" : "SINIF DURUMU"}
          title={isGerman ? "Vollständigkeit der Anwesenheit" : "Yoklama Tamamlanma Kontrolü"}
          description={isGerman ? "Die Anzahl aktiver Schüler wird je Klasse mit den erfassten Anwesenheitseinträgen verglichen." : "Her sınıfın aktif öğrenci sayısı ile kaydedilmiş yoklama sayısı karşılaştırılır."}
        >
          {classSummaries.length > 0 ? (
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {classSummaries.map((summary) => {
                const hasStudents = summary.expectedStudentCount > 0;

                const statusText = !hasStudents
                  ? isGerman
                    ? "Keine Schüler"
                    : "Öğrenci yok"
                  : summary.isComplete
                    ? isGerman
                      ? "Anwesenheit vollständig"
                      : "Yoklama tamamlandı"
                    : isGerman
                      ? "Anwesenheit ausstehend"
                      : "Yoklama bekliyor";

                const statusStyle = !hasStudents
                  ? "bg-slate-100 text-slate-700"
                  : summary.isComplete
                    ? "bg-green-100 text-green-700"
                    : "bg-amber-100 text-amber-700";

                return (
                  <article
                    key={summary.classRoom.id}
                    className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm transition duration-200 hover:-translate-y-0.5 hover:shadow-md"
                  >
                    <div className="flex min-w-0 flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                      <div>
                        <h3 className="text-lg font-bold">
                          {summary.classRoom.name}
                        </h3>

                        <p className="mt-1 text-sm text-slate-500">
                          {formatMeetingDay(summary.classRoom.meeting_day, isGerman)} ·{" "}
                          {summary.classRoom.start_time.slice(0, 5)}–
                          {summary.classRoom.end_time.slice(0, 5)}
                        </p>
                      </div>

                      <span
                        className={`rounded-full px-3 py-1 text-xs font-bold ${statusStyle}`}
                      >
                        {statusText}
                      </span>
                    </div>

                    <div className="mt-5 grid grid-cols-2 gap-3 text-sm">
                      <div className="rounded-xl bg-slate-50 p-3">
                        <p className="text-slate-500">{isGerman ? "Schüler" : "Öğrenci"}</p>
                        <p className="mt-1 text-lg font-bold">
                          {summary.expectedStudentCount}
                        </p>
                      </div>

                      <div className="rounded-xl bg-slate-50 p-3">
                        <p className="text-slate-500">{isGerman ? "Erfasst" : "Kaydedilen"}</p>
                        <p className="mt-1 text-lg font-bold">
                          {summary.recordedStudentCount}
                        </p>
                      </div>
                    </div>

                    <p className="mt-4 text-sm text-slate-600">
                      {isGerman ? "Abwesend" : "Gelmedi"}: {summary.absentCount} ·{" "}
                      {isGerman ? "Entschuldigt" : "İzinli"}: {summary.excusedCount} ·{" "}
                      {isGerman ? "Verspätet" : "Geç"}: {summary.lateCount}
                    </p>

                    <Link
                      href={`/siniflar/${summary.classRoom.id}/yoklama?date=${selectedDate}`}
                      className="mt-5 inline-flex h-11 w-full items-center justify-center rounded-xl border border-violet-200 bg-violet-50 px-4 text-center text-sm font-bold text-violet-700 transition hover:bg-violet-100"
                    >
                      {isGerman ? "Zur Anwesenheit" : "Yoklamaya Git"}
                    </Link>
                  </article>
                );
              })}
            </div>
          ) : (
            <EmptyState
              title={isGerman ? "Keine Klasse gefunden" : "Sınıf bulunamadı"}
              description={isGerman ? "Für die Anwesenheitskontrolle wurde keine aktive Klasse gefunden." : "Yoklama kontrolü için aktif sınıf bulunamadı."}
            />
          )}
        </SectionCard>
      </div>
    </main>
  );
}