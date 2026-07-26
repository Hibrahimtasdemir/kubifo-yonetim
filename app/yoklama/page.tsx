import Link from "next/link";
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

function formatDate(dateValue: string) {
  return new Intl.DateTimeFormat("tr-TR", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  }).format(new Date(`${dateValue}T12:00:00`));
}

function statusLabel(status: AttendanceStatus) {
  const labels: Record<AttendanceStatus, string> = {
    present: "Geldi",
    absent: "Gelmedi",
    excused: "İzinli",
    late: "Geç geldi",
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

function filterLabel(filter: AttendanceFilter) {
  const labels: Record<AttendanceFilter, string> = {
    all: "Tüm yoklama kayıtları",
    non_present: "Gelmedi / İzinli öğrenciler",
    absent: "Gelmedi",
    excused: "İzinli",
    late: "Geç geldi",
  };

  return labels[filter];
}

export default async function AttendanceOverviewPage({
  searchParams,
}: AttendanceOverviewProps) {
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
      title: "TAMAMLANAN SINIF",
      value: completedClassCount.toString(),
      description: "Tüm öğrencileri için kayıt girilmiş sınıflar",
      tone: "emerald",
    },
    {
      title: "BEKLEYEN SINIF",
      value: pendingClassCount.toString(),
      description: "Henüz yoklaması tamamlanmamış sınıflar",
      tone: pendingClassCount > 0 ? "amber" : "emerald",
    },
    {
      title: "GELMEYEN ÖĞRENCİ",
      value: absentCount.toString(),
      description: "Seçili tarihte “Gelmedi” işaretlenen öğrenciler",
      tone: absentCount > 0 ? "red" : "emerald",
    },
    {
      title: "İZİNLİ / GEÇ GELEN",
      value: (excusedCount + lateCount).toString(),
      description: `İzinli: ${excusedCount} · Geç gelen: ${lateCount}`,
      tone: excusedCount + lateCount > 0 ? "violet" : "slate",
    },
  ];

  return (
    <main className="min-h-screen overflow-x-clip bg-slate-100 p-4 text-slate-900 sm:p-6 md:p-8">
      <div className="mx-auto max-w-[1500px]">
        <PageHeader
          eyebrow={
            isTeacher
              ? "SINIF YOKLAMA TAKİBİ"
              : "GENEL YOKLAMA HAVUZU"
          }
          title={isTeacher ? "Yoklama Özetim" : "Günlük Yoklama Özeti"}
          description={
            isTeacher
              ? "Yalnızca görevli olduğun sınıflardaki yoklama kayıtlarını ve tamamlanma durumunu takip et."
              : "Tüm sınıflardaki yoklama kayıtlarını, gelmeyen öğrencileri ve yoklama bekleyen sınıfları tek ekrandan takip et."
          }
          actions={
            <div className="w-full rounded-2xl border border-violet-100 bg-violet-50 p-4 text-violet-900 sm:w-auto">
              <p className="text-xs font-black tracking-widest">
                SEÇİLİ TARİH
              </p>

              <p className="mt-1 text-lg font-black">
                {formatDate(selectedDate)}
              </p>
            </div>
          }
        />

        {databaseError && (
          <div className="mb-6 rounded-xl border border-red-200 bg-red-50 p-4 text-red-800">
            <p className="font-bold">
              Yoklama verilerinin bir kısmı alınamadı.
            </p>

            <p className="mt-1 text-sm">
              VS Code terminalindeki hata mesajını kontrol et.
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
          eyebrow="FİLTRELER"
          title="Yoklama Kayıtlarını Filtrele"
          description="Tarih ve yoklama durumuna göre günlük kayıt havuzunu daralt."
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
                  Yoklama tarihi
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
                  Gösterilecek kayıtlar
                </label>

                <select
                  id="status"
                  name="status"
                  defaultValue={selectedStatus}
                  className="h-11 w-full min-w-0 rounded-xl border border-slate-200 bg-white px-3 text-sm outline-none transition focus:border-violet-500 focus:ring-2 focus:ring-violet-100"
                >
                  <option value="non_present">
                    Gelmedi / İzinli öğrenciler
                  </option>
                  <option value="absent">Sadece gelmeyenler</option>
                  <option value="excused">Sadece izinliler</option>
                  <option value="late">Sadece geç gelenler</option>
                  <option value="all">Tüm yoklama kayıtları</option>
                </select>
              </div>

              <button
                type="submit"
                className="inline-flex h-11 items-center justify-center rounded-xl bg-violet-600 px-5 text-sm font-bold text-white transition hover:bg-violet-700"
              >
                Göster
              </button>

              <Link
                href="/yoklama"
                className="inline-flex h-11 items-center justify-center rounded-xl border border-slate-200 bg-white px-5 text-sm font-bold text-slate-700 transition hover:bg-slate-100"
              >
                Bugüne Dön
              </Link>
            </div>

            {hasActiveFilter && (
              <p className="mt-3 text-sm font-semibold text-slate-500">
                Aktif filtre: {formatDate(selectedDate)} ·{" "}
                {filterLabel(selectedStatus)}
              </p>
            )}
          </form>
        </SectionCard>

        <SectionCard
          className="mb-8"
          eyebrow="YOKLAMA HAVUZU"
          title={filterLabel(selectedStatus)}
          description={`${formatDate(selectedDate)} tarihi için toplam ${
            poolRows.length
          } kayıt gösteriliyor.`}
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
                          {classRoom.meeting_day} ·{" "}
                          {classRoom.start_time.slice(0, 5)}–
                          {classRoom.end_time.slice(0, 5)}
                        </p>
                      </div>

                      <span
                        className={`shrink-0 rounded-full px-3 py-1 text-xs font-bold ${statusClass(
                          record.status
                        )}`}
                      >
                        {statusLabel(record.status)}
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
                          Öğrenci Detayı
                        </Link>
                      )}

                      <Link
                        href={`/siniflar/${classRoom.id}/yoklama?date=${selectedDate}`}
                        className="inline-flex min-h-11 items-center justify-center rounded-xl bg-violet-600 px-4 py-3 text-center text-sm font-bold text-white transition hover:bg-violet-700"
                      >
                        Yoklamayı Düzenle
                      </Link>
                    </div>
                  </article>
                ))}
              </div>

              <div className="hidden overflow-x-auto md:block">
                <table className="w-full min-w-[950px] border-collapse text-left">
                  <thead>
                    <tr className="border-b border-slate-200 text-sm text-slate-500">
                      <th className="pb-3 font-semibold">Sınıf</th>
                      <th className="pb-3 font-semibold">Öğrenci</th>
                      <th className="pb-3 font-semibold">Durum</th>
                      <th className="pb-3 font-semibold">Not</th>
                      <th className="pb-3 font-semibold">İşlem</th>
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
                            {classRoom.meeting_day} ·{" "}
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
                            {statusLabel(record.status)}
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
                                Öğrenci Detayı
                              </Link>
                            )}

                            <Link
                              href={`/siniflar/${classRoom.id}/yoklama?date=${selectedDate}`}
                              className="text-sm font-semibold text-violet-700 hover:underline"
                            >
                              Yoklamayı Düzenle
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
              title="Yoklama kaydı bulunamadı"
              description="Bu filtre için yoklama kaydı bulunamadı. Farklı bir tarih veya durum seçerek tekrar deneyebilirsin."
              action={
                hasActiveFilter ? (
                  <Link
                    href="/yoklama"
                    className="inline-flex rounded-xl border border-slate-200 bg-white px-5 py-3 font-bold text-slate-700 transition hover:bg-slate-100"
                  >
                    Bugüne Dön
                  </Link>
                ) : null
              }
            />
          )}
        </SectionCard>

        <SectionCard
          eyebrow="SINIF DURUMU"
          title="Yoklama Tamamlanma Kontrolü"
          description="Her sınıfın aktif öğrenci sayısı ile kaydedilmiş yoklama sayısı karşılaştırılır."
        >
          {classSummaries.length > 0 ? (
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {classSummaries.map((summary) => {
                const hasStudents = summary.expectedStudentCount > 0;

                const statusText = !hasStudents
                  ? "Öğrenci yok"
                  : summary.isComplete
                    ? "Yoklama tamamlandı"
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
                          {summary.classRoom.meeting_day} ·{" "}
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
                        <p className="text-slate-500">Öğrenci</p>
                        <p className="mt-1 text-lg font-bold">
                          {summary.expectedStudentCount}
                        </p>
                      </div>

                      <div className="rounded-xl bg-slate-50 p-3">
                        <p className="text-slate-500">Kaydedilen</p>
                        <p className="mt-1 text-lg font-bold">
                          {summary.recordedStudentCount}
                        </p>
                      </div>
                    </div>

                    <p className="mt-4 text-sm text-slate-600">
                      Gelmedi: {summary.absentCount} · İzinli:{" "}
                      {summary.excusedCount} · Geç: {summary.lateCount}
                    </p>

                    <Link
                      href={`/siniflar/${summary.classRoom.id}/yoklama?date=${selectedDate}`}
                      className="mt-5 inline-flex h-11 w-full items-center justify-center rounded-xl border border-violet-200 bg-violet-50 px-4 text-center text-sm font-bold text-violet-700 transition hover:bg-violet-100"
                    >
                      Yoklamaya Git
                    </Link>
                  </article>
                );
              })}
            </div>
          ) : (
            <EmptyState
              title="Sınıf bulunamadı"
              description="Yoklama kontrolü için aktif sınıf bulunamadı."
            />
          )}
        </SectionCard>
      </div>
    </main>
  );
}