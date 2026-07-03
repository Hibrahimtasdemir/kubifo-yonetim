import Link from "next/link";
import { notFound } from "next/navigation";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { saveClassAttendance } from "./actions";

type ClassRoom = {
  id: string;
  name: string;
  meeting_day: string;
  start_time: string;
  end_time: string;
};

type Enrollment = {
  student_id: string;
};

type Student = {
  id: string;
  first_name: string;
  last_name: string;
};

type AttendanceRecord = {
  student_id: string;
  status: "present" | "absent" | "excused" | "late";
  note: string | null;
};

type ClassAttendancePageProps = {
  params: Promise<{
    id: string;
  }>;
  searchParams: Promise<{
    date?: string;
    success?: string;
    error?: string;
  }>;
};

function getToday() {
  return new Date().toISOString().slice(0, 10);
}

function isValidDate(value: string | undefined) {
  return Boolean(value && /^\d{4}-\d{2}-\d{2}$/.test(value));
}

function formatDate(dateValue: string) {
  return new Intl.DateTimeFormat("tr-TR", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  }).format(new Date(`${dateValue}T12:00:00`));
}

function statusLabel(status: AttendanceRecord["status"]) {
  const labels: Record<AttendanceRecord["status"], string> = {
    present: "Geldi",
    absent: "Gelmedi",
    excused: "İzinli",
    late: "Geç geldi",
  };

  return labels[status];
}

export default async function ClassAttendancePage({
  params,
  searchParams,
}: ClassAttendancePageProps) {
  const { id } = await params;
  const { date, success, error: formError } = await searchParams;

  const selectedDate = isValidDate(date) ? date : getToday();

  const [
    classResponse,
    enrollmentsResponse,
    studentsResponse,
    attendanceResponse,
  ] = await Promise.all([
    supabaseAdmin
      .from("classes")
      .select("id, name, meeting_day, start_time, end_time")
      .eq("id", id)
      .eq("is_active", true)
      .maybeSingle(),

    supabaseAdmin
      .from("enrollments")
      .select("student_id")
      .eq("class_id", id)
      .eq("is_active", true),

    supabaseAdmin
      .from("students")
      .select("id, first_name, last_name")
      .eq("is_active", true)
      .order("last_name")
      .order("first_name"),

    supabaseAdmin
      .from("attendance_records")
      .select("student_id, status, note")
      .eq("class_id", id)
      .eq("attendance_date", selectedDate),
  ]);

  if (classResponse.error || !classResponse.data) {
    notFound();
  }

  const classRoom = classResponse.data as ClassRoom;

  const databaseError =
    enrollmentsResponse.error ||
    studentsResponse.error ||
    attendanceResponse.error;

  if (databaseError) {
    console.error("[Yoklama sayfası veritabanı hatası]", {
      enrollmentsError: enrollmentsResponse.error,
      studentsError: studentsResponse.error,
      attendanceError: attendanceResponse.error,
    });
  }

  const enrollments = (enrollmentsResponse.data ?? []) as Enrollment[];
  const students = (studentsResponse.data ?? []) as Student[];
  const attendanceRecords =
    (attendanceResponse.data ?? []) as AttendanceRecord[];

  const studentById = new Map(
    students.map((student) => [student.id, student])
  );

  const attendanceByStudentId = new Map(
    attendanceRecords.map((record) => [record.student_id, record])
  );

  const classStudents = enrollments
    .map((enrollment) => studentById.get(enrollment.student_id))
    .filter(Boolean) as Student[];

  const sortedStudents = [...classStudents].sort((first, second) =>
    `${first.last_name} ${first.first_name}`.localeCompare(
      `${second.last_name} ${second.first_name}`,
      "tr-TR"
    )
  );

  const savedAttendanceCount = attendanceRecords.length;

  return (
    <main className="min-h-screen bg-slate-100 p-6 text-slate-900 md:p-10">
      <div className="mx-auto max-w-6xl">
        <header className="mb-8 flex flex-col gap-5 rounded-2xl bg-white p-6 shadow-sm md:flex-row md:items-center md:justify-between">
          <div>
            <Link
              href={`/siniflar/${classRoom.id}`}
              className="text-sm font-semibold text-blue-600 hover:underline"
            >
              ← Sınıf detayına dön
            </Link>

            <p className="mt-5 text-sm font-bold tracking-widest text-violet-600">
              YOKLAMA YÖNETİMİ
            </p>

            <h1 className="mt-2 text-3xl font-bold">
              {classRoom.name}
            </h1>

            <p className="mt-2 text-slate-500">
              {classRoom.meeting_day} ·{" "}
              {classRoom.start_time.slice(0, 5)}–
              {classRoom.end_time.slice(0, 5)}
            </p>
          </div>

          <div className="rounded-2xl bg-violet-50 p-4 text-violet-900">
            <p className="text-xs font-bold tracking-widest">
              YOKLAMA TARİHİ
            </p>

            <p className="mt-1 text-lg font-bold">
              {formatDate(selectedDate)}
            </p>
          </div>
        </header>

        {success === "1" && (
          <div className="mb-6 rounded-xl border border-green-200 bg-green-50 p-4 text-green-800">
            <p className="font-bold">Yoklama başarıyla kaydedildi.</p>

            <p className="mt-1 text-sm">
              Aynı tarih için tekrar kayıt yaparsan mevcut yoklama
              güncellenecektir.
            </p>
          </div>
        )}

        {formError && (
          <div className="mb-6 rounded-xl border border-red-200 bg-red-50 p-4 text-red-800">
            <p className="font-bold">Yoklama kaydedilemedi.</p>
            <p className="mt-1 text-sm">{formError}</p>
          </div>
        )}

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

        <form
          action={saveClassAttendance}
          className="rounded-2xl bg-white p-6 shadow-sm md:p-8"
        >
          <input type="hidden" name="classId" value={classRoom.id} />

          <div className="flex flex-col gap-5 border-b border-slate-200 pb-6 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <p className="text-sm font-bold tracking-widest text-blue-600">
                SINIF YOKLAMASI
              </p>

              <h2 className="mt-2 text-2xl font-bold">
                Öğrenci Katılım Durumu
              </h2>

              <p className="mt-2 text-sm text-slate-500">
                Varsayılan olarak tüm öğrenciler “Geldi” seçilidir. Sadece
                farklı durumu olan öğrencileri değiştirmen yeterli.
              </p>
            </div>

            <div className="w-full max-w-xs">
              <label
                htmlFor="attendanceDate"
                className="mb-2 block text-sm font-semibold text-slate-700"
              >
                Yoklama Tarihi
              </label>

              <input
                id="attendanceDate"
                name="attendanceDate"
                type="date"
                defaultValue={selectedDate}
                className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-violet-500"
              />
            </div>
          </div>

          <div className="mt-6 overflow-x-auto">
            <table className="w-full min-w-[900px] border-collapse text-left">
              <thead>
                <tr className="border-b border-slate-200 text-sm text-slate-500">
                  <th className="pb-3 font-semibold">Öğrenci</th>
                  <th className="pb-3 font-semibold">Durum</th>
                  <th className="pb-3 font-semibold">Not</th>
                </tr>
              </thead>

              <tbody>
                {sortedStudents.length > 0 ? (
                  sortedStudents.map((student, index) => {
                    const previousAttendance = attendanceByStudentId.get(
                      student.id
                    );

                    const status = previousAttendance?.status ?? "present";

                    return (
                      <tr
                        key={student.id}
                        className="border-b border-slate-100 last:border-0"
                      >
                        <td className="py-4">
                          <span className="mr-3 inline-flex h-7 w-7 items-center justify-center rounded-full bg-slate-100 text-xs font-bold text-slate-600">
                            {index + 1}
                          </span>

                          <span className="font-semibold">
                            {student.first_name} {student.last_name}
                          </span>
                        </td>

                        <td className="py-4">
                          <select
                            name={`status_${student.id}`}
                            defaultValue={status}
                            className="min-w-36 rounded-xl border border-slate-200 px-3 py-2 text-sm font-semibold outline-none focus:border-violet-500"
                          >
                            <option value="present">
                              {statusLabel("present")}
                            </option>
                            <option value="absent">
                              {statusLabel("absent")}
                            </option>
                            <option value="excused">
                              {statusLabel("excused")}
                            </option>
                            <option value="late">
                              {statusLabel("late")}
                            </option>
                          </select>
                        </td>

                        <td className="py-4">
                          <input
                            name={`note_${student.id}`}
                            type="text"
                            defaultValue={previousAttendance?.note ?? ""}
                            placeholder="Örn. Veli önceden haber verdi"
                            className="w-full min-w-72 rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-violet-500"
                          />
                        </td>
                      </tr>
                    );
                  })
                ) : (
                  <tr>
                    <td
                      colSpan={3}
                      className="py-10 text-center text-slate-500"
                    >
                      Bu sınıfa henüz öğrenci atanmadı.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          <div className="mt-8 flex flex-col-reverse gap-3 border-t border-slate-200 pt-6 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-slate-500">
              {savedAttendanceCount > 0
                ? `${savedAttendanceCount} öğrencinin bu tarih için daha önce kaydedilmiş yoklaması var.`
                : "Bu tarih için henüz yoklama kaydı yok."}
            </p>

            <div className="flex flex-col gap-3 sm:flex-row">
              <Link
                href={`/siniflar/${classRoom.id}`}
                className="rounded-xl border border-slate-200 px-5 py-3 text-center font-semibold text-slate-700 hover:bg-slate-50"
              >
                Vazgeç
              </Link>

              <button
                type="submit"
                className="rounded-xl bg-violet-600 px-5 py-3 font-semibold text-white transition hover:bg-violet-700"
              >
                Yoklamayı Kaydet
              </button>
            </div>
          </div>
        </form>
      </div>
    </main>
  );
}