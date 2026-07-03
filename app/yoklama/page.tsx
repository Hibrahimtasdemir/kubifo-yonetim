import Link from "next/link";
import { requireAnyRole } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";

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

function getToday() {
  return new Date().toISOString().slice(0, 10);
}

function isValidDate(value: string | undefined): value is string {
  return Boolean(value && /^\d{4}-\d{2}-\d{2}$/.test(value));
}

function isAttendanceFilter(value: string | undefined): value is AttendanceFilter {
  return [
    "all",
    "non_present",
    "absent",
    "excused",
    "late",
  ].includes(value ?? "");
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
  await requireAnyRole("admin");

  const { date, status } = await searchParams;

  const selectedDate = isValidDate(date) ? date : getToday();

  const selectedStatus: AttendanceFilter = isAttendanceFilter(status)
    ? status
    : "non_present";

  const [
    classesResponse,
    enrollmentsResponse,
    studentsResponse,
    attendanceResponse,
  ] = await Promise.all([
    supabaseAdmin
      .from("classes")
      .select("id, name, meeting_day, start_time, end_time")
      .eq("is_active", true)
      .order("name"),

    supabaseAdmin
      .from("enrollments")
      .select("class_id, student_id")
      .eq("is_active", true),

    supabaseAdmin
      .from("students")
      .select("id, first_name, last_name")
      .eq("is_active", true)
      .order("last_name")
      .order("first_name"),

    supabaseAdmin
      .from("attendance_records")
      .select("class_id, student_id, attendance_date, status, note")
      .eq("attendance_date", selectedDate),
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
    } =>
      Boolean(enrollment.class_id) &&
      activeStudentIds.has(enrollment.student_id) &&
      classById.has(enrollment.class_id)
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
      classById.has(record.class_id) &&
      studentById.has(record.student_id)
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

  return (
    <main className="min-h-screen bg-slate-100 p-6 text-slate-900 md:p-10">
      <div className="mx-auto max-w-7xl">
        <header className="mb-8 flex flex-col gap-5 rounded-2xl bg-white p-6 shadow-sm md:flex-row md:items-center md:justify-between">
          <div>
            <Link
              href="/"
              className="text-sm font-semibold text-blue-600 hover:underline"
            >
              ← Dashboard’a dön
            </Link>

            <p className="mt-5 text-sm font-bold tracking-widest text-violet-600">
              GENEL YOKLAMA HAVUZU
            </p>

            <h1 className="mt-2 text-3xl font-bold">
              Günlük Yoklama Özeti
            </h1>

            <p className="mt-2 text-slate-500">
              Tüm sınıflardaki yoklama kayıtlarını, gelmeyen öğrencileri ve
              yoklama bekleyen sınıfları tek ekrandan takip et.
            </p>
          </div>

          <div className="rounded-2xl bg-violet-50 p-4 text-violet-900">
            <p className="text-xs font-bold tracking-widest">
              SEÇİLİ TARİH
            </p>

            <p className="mt-1 text-lg font-bold">
              {formatDate(selectedDate)}
            </p>
          </div>
        </header>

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
          <article className="rounded-2xl bg-white p-5 shadow-sm">
            <p className="text-sm font-medium text-slate-500">
              Yoklaması Tamamlanan Sınıf
            </p>

            <p className="mt-3 text-3xl font-bold text-green-700">
              {completedClassCount}
            </p>

            <p className="mt-2 text-sm text-slate-400">
              Tüm öğrencileri için kayıt girilmiş sınıflar
            </p>
          </article>

          <article className="rounded-2xl bg-white p-5 shadow-sm">
            <p className="text-sm font-medium text-slate-500">
              Yoklama Bekleyen Sınıf
            </p>

            <p className="mt-3 text-3xl font-bold text-amber-700">
              {pendingClassCount}
            </p>

            <p className="mt-2 text-sm text-slate-400">
              Henüz yoklaması tamamlanmamış sınıflar
            </p>
          </article>

          <article className="rounded-2xl bg-white p-5 shadow-sm">
            <p className="text-sm font-medium text-slate-500">
              Gelmeyen Öğrenci
            </p>

            <p className="mt-3 text-3xl font-bold text-red-700">
              {absentCount}
            </p>

            <p className="mt-2 text-sm text-slate-400">
              Bugün “Gelmedi” işaretlenen öğrenciler
            </p>
          </article>

          <article className="rounded-2xl bg-white p-5 shadow-sm">
            <p className="text-sm font-medium text-slate-500">
              İzinli / Geç Gelen
            </p>

            <p className="mt-3 text-3xl font-bold text-violet-700">
              {excusedCount + lateCount}
            </p>

            <p className="mt-2 text-sm text-slate-400">
              İzinli: {excusedCount} · Geç gelen: {lateCount}
            </p>
          </article>
        </section>

        <section className="mb-8 rounded-2xl bg-white p-6 shadow-sm">
          <div className="mb-5">
            <p className="text-sm font-bold tracking-widest text-blue-600">
              FİLTRELER
            </p>

            <h2 className="mt-1 text-2xl font-bold">
              Yoklama Kayıtlarını Filtrele
            </h2>
          </div>

          <form
            action="/yoklama"
            className="flex flex-wrap items-end gap-3"
          >
            <div className="min-w-60">
              <label
                htmlFor="date"
                className="mb-2 block text-sm font-semibold text-slate-700"
              >
                Yoklama Tarihi
              </label>

              <input
                id="date"
                name="date"
                type="date"
                defaultValue={selectedDate}
                className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-violet-500"
              />
            </div>

            <div className="min-w-60">
              <label
                htmlFor="status"
                className="mb-2 block text-sm font-semibold text-slate-700"
              >
                Gösterilecek Kayıtlar
              </label>

              <select
                id="status"
                name="status"
                defaultValue={selectedStatus}
                className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-violet-500"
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
              className="rounded-xl bg-violet-600 px-5 py-3 font-semibold text-white transition hover:bg-violet-700"
            >
              Göster
            </button>

            {(date || status) && (
              <Link
                href="/yoklama"
                className="rounded-xl border border-slate-200 px-5 py-3 text-center font-semibold text-slate-700 hover:bg-slate-50"
              >
                Bugüne Dön
              </Link>
            )}
          </form>
        </section>

        <section className="mb-8 rounded-2xl bg-white p-6 shadow-sm">
          <div className="mb-6">
            <p className="text-sm font-bold tracking-widest text-red-600">
              YOKLAMA HAVUZU
            </p>

            <h2 className="mt-1 text-2xl font-bold">
              {filterLabel(selectedStatus)}
            </h2>

            <p className="mt-2 text-sm text-slate-500">
              {formatDate(selectedDate)} tarihi için toplam {poolRows.length}{" "}
              kayıt gösteriliyor.
            </p>
          </div>

          <div className="overflow-x-auto">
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
                {poolRows.length > 0 ? (
                  poolRows.map(({ record, student, classRoom }) => (
                    <tr
                      key={`${record.class_id}-${record.student_id}`}
                      className="border-b border-slate-100 last:border-0"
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
                          <Link
                            href={`/ogrenciler/${student.id}`}
                            className="font-semibold text-blue-600 hover:underline"
                          >
                            Öğrenci Detayı
                          </Link>

                          <Link
                            href={`/siniflar/${classRoom.id}/yoklama?date=${selectedDate}`}
                            className="text-sm font-semibold text-violet-700 hover:underline"
                          >
                            Yoklamayı Düzenle
                          </Link>
                        </div>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td
                      colSpan={5}
                      className="py-10 text-center text-slate-500"
                    >
                      Bu filtre için yoklama kaydı bulunamadı.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>

        <section className="rounded-2xl bg-white p-6 shadow-sm">
          <div className="mb-6">
            <p className="text-sm font-bold tracking-widest text-amber-600">
              SINIF DURUMU
            </p>

            <h2 className="mt-1 text-2xl font-bold">
              Yoklama Tamamlanma Kontrolü
            </h2>

            <p className="mt-2 text-sm text-slate-500">
              Her sınıfın aktif öğrenci sayısı ile kaydedilmiş yoklama sayısı
              karşılaştırılır.
            </p>
          </div>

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
                  className="rounded-2xl border border-slate-200 p-5"
                >
                  <div className="flex items-start justify-between gap-3">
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
                    className="mt-5 block rounded-xl border border-violet-200 bg-violet-50 px-4 py-3 text-center text-sm font-semibold text-violet-700 transition hover:bg-violet-100"
                  >
                    Yoklamaya Git
                  </Link>
                </article>
              );
            })}
          </div>
        </section>
      </div>
    </main>
  );
}