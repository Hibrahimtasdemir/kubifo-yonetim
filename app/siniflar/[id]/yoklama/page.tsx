import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { requireClassAttendanceAccess } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { saveClassAttendance } from "./actions";
import PageHeader from "@/components/ui/PageHeader";
import StatCard from "@/components/ui/StatCard";
import SectionCard from "@/components/ui/SectionCard";
import EmptyState from "@/components/ui/EmptyState";
import ToastNotification from "@/components/ui/ToastNotification";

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

function statusLabel(
  status: AttendanceRecord["status"],
  isGerman: boolean,
) {
  const labels: Record<AttendanceRecord["status"], string> = {
    present: isGerman ? "Anwesend" : "Geldi",
    absent: isGerman ? "Abwesend" : "Gelmedi",
    excused: isGerman ? "Entschuldigt" : "İzinli",
    late: isGerman ? "Verspätet" : "Geç geldi",
  };

  return labels[status];
}

function statusClass(status: AttendanceRecord["status"]) {
  const classes: Record<AttendanceRecord["status"], string> = {
    present: "bg-green-100 text-green-700",
    absent: "bg-red-100 text-red-700",
    excused: "bg-amber-100 text-amber-700",
    late: "bg-violet-100 text-violet-700",
  };

  return classes[status];
}

export default async function ClassAttendancePage({
  params,
  searchParams,
}: ClassAttendancePageProps) {
  const tAudit = await getTranslations("FinalI18nAudit3");
  const { id } = await params;
  const [currentUser, locale] = await Promise.all([
    requireClassAttendanceAccess(id),
    getLocale(),
  ]);
  const isGerman = locale === "de";
  const searchParamsValue = await searchParams;
  const canOpenStudentProfile = currentUser.role === "admin";

  const selectedDate: string = isValidDate(searchParamsValue.date)
    ? searchParamsValue.date
    : getTodayDate();

  const success = searchParamsValue.success;
  const formError = searchParamsValue.error;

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

  const classStudents = enrollments.flatMap((enrollment) => {
    const student = studentById.get(enrollment.student_id);

    return student ? [student] : [];
  });

  const sortedStudents = [...classStudents].sort((first, second) =>
    `${first.last_name} ${first.first_name}`.localeCompare(
      `${second.last_name} ${second.first_name}`,
      "tr-TR"
    )
  );

  const savedAttendanceCount = attendanceRecords.length;

  const presentCount = attendanceRecords.filter(
    (record) => record.status === "present"
  ).length;

  const absentCount = attendanceRecords.filter(
    (record) => record.status === "absent"
  ).length;

  const excusedOrLateCount = attendanceRecords.filter(
    (record) => record.status === "excused" || record.status === "late"
  ).length;

  const missingRecordCount = Math.max(
    sortedStudents.length - savedAttendanceCount,
    0
  );

  return (
    <main className="min-h-screen bg-slate-100 p-6 text-slate-900 md:p-10">
      <div className="mx-auto max-w-[1200px]">
        <PageHeader
          eyebrow={tAudit("classAttendance.managementEyebrow")}
          title={classRoom.name}
          description={
            isGerman
              ? `${formatMeetingDay(classRoom.meeting_day, isGerman)} · ${classRoom.start_time.slice(0, 5)}–${classRoom.end_time.slice(0, 5)} Anwesenheit der Klasse.`
              : `${formatMeetingDay(classRoom.meeting_day, isGerman)} · ${classRoom.start_time.slice(0, 5)}–${classRoom.end_time.slice(0, 5)} sınıf yoklaması.`
          }
          actions={
            <div className="rounded-2xl border border-violet-100 bg-violet-50 p-4 text-violet-900">
              <p className="text-xs font-black tracking-widest">
                {isGerman ? "ANWESENHEITSDATUM" : "YOKLAMA TARİHİ"}
              </p>

              <p className="mt-1 text-lg font-black">
                {formatDate(selectedDate, isGerman)}
              </p>
            </div>
          }
        />

        {success === "1" && (
          <ToastNotification
            type="success"
            title={isGerman ? "Anwesenheit wurde erfolgreich gespeichert." : "Yoklama başarıyla kaydedildi."}
            description={isGerman ? "Bei erneutem Speichern für dasselbe Datum wird die bestehende Anwesenheit aktualisiert." : "Aynı tarih için yeniden kayıt yapıldığında mevcut yoklama güncellenir."}
          />
        )}

        {formError && (
          <div className="mb-6 rounded-xl border border-red-200 bg-red-50 p-4 text-red-800">
            <p className="font-bold">{isGerman ? "Anwesenheit konnte nicht gespeichert werden." : "Yoklama kaydedilemedi."}</p>
            <p className="mt-1 text-sm">{formError}</p>
          </div>
        )}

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
          <StatCard
            title={isGerman ? "SCHÜLER DER KLASSE" : "SINIF ÖĞRENCİSİ"}
            value={sortedStudents.length.toString()}
            description={isGerman ? "Aktiv dieser Klasse zugewiesene Schüler" : "Bu sınıfa aktif olarak atanmış öğrenciler"}
            tone="brand"
          />

          <StatCard
            title={isGerman ? "ERFASSTE ANWESENHEIT" : "KAYITLI YOKLAMA"}
            value={savedAttendanceCount.toString()}
            description={isGerman ? `${formatDate(selectedDate, isGerman)}: gespeicherte Einträge` : `${formatDate(selectedDate, isGerman)} için kaydedilen kayıt`}
            tone={missingRecordCount > 0 ? "amber" : "emerald"}
          />

          <StatCard
            title={isGerman ? "ANWESEND / ABWESEND" : "GELEN / GELMEYEN"}
            value={`${presentCount} / ${absentCount}`}
            description={isGerman ? "Als anwesend bzw. abwesend markierte Schüler" : "Geldi ve gelmedi olarak işaretlenen öğrenciler"}
            tone={absentCount > 0 ? "red" : "emerald"}
          />

          <StatCard
            title={isGerman ? "ENTSCHULDIGT / VERSPÄTET" : "İZİNLİ / GEÇ"}
            value={excusedOrLateCount.toString()}
            description={isGerman ? "Als entschuldigt oder verspätet markierte Schüler" : "İzinli veya geç geldi olarak işaretlenenler"}
            tone={excusedOrLateCount > 0 ? "violet" : "slate"}
          />
        </section>

        <form action={saveClassAttendance}>
          <input type="hidden" name="classId" value={classRoom.id} />

          <SectionCard
            eyebrow="SINIF YOKLAMASI"
            title={isGerman ? "Anwesenheitsstatus der Schüler" : "Öğrenci Katılım Durumu"}
            description={isGerman ? "Standardmäßig sind alle Schüler als anwesend markiert. Du musst nur abweichende Fälle ändern." : "Varsayılan olarak tüm öğrenciler “Geldi” seçilidir. Sadece farklı durumu olan öğrencileri değiştirmen yeterli."}
            actions={
              <div className="w-full min-w-[220px]">
                <label
                  htmlFor="attendanceDate"
                  className="mb-2 block text-sm font-black tracking-wide text-slate-700"
                >
                  {isGerman ? "Anwesenheitsdatum" : "Yoklama tarihi"}
                </label>

                <input
                  id="attendanceDate"
                  name="attendanceDate"
                  type="date"
                  defaultValue={selectedDate}
                  className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm outline-none transition focus:border-violet-500 focus:ring-2 focus:ring-violet-100"
                />
              </div>
            }
          >
            {sortedStudents.length > 0 ? (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[900px] border-collapse text-left">
                  <thead>
                    <tr className="border-b border-slate-200 text-sm text-slate-500">
                      <th className="pb-3 font-semibold">{isGerman ? "Schüler" : "Öğrenci"}</th>
                      <th className="pb-3 font-semibold">{isGerman ? "Status" : "Durum"}</th>
                      <th className="pb-3 font-semibold">{isGerman ? "Notiz" : "Not"}</th>
                    </tr>
                  </thead>

                  <tbody>
                    {sortedStudents.map((student, index) => {
                      const previousAttendance = attendanceByStudentId.get(
                        student.id
                      );

                      const status =
                        previousAttendance?.status ?? "present";

                      return (
                        <tr
                          key={student.id}
                          className="border-b border-slate-100 transition hover:bg-slate-50 last:border-0"
                        >
                          <td className="py-4">
                            <span className="mr-3 inline-flex h-7 w-7 items-center justify-center rounded-full bg-slate-100 text-xs font-bold text-slate-600">
                              {index + 1}
                            </span>

                            {canOpenStudentProfile ? (
                              <Link
                                href={`/ogrenciler/${student.id}`}
                                className="font-semibold text-slate-900 transition hover:text-blue-600 hover:underline"
                              >
                                {student.first_name} {student.last_name}
                              </Link>
                            ) : (
                              <span className="font-semibold text-slate-900">
                                {student.first_name} {student.last_name}
                              </span>
                            )}
                          </td>

                          <td className="py-4">
                            <select
                              name={`status_${student.id}`}
                              defaultValue={status}
                              className={`min-w-36 rounded-xl border border-slate-200 px-3 py-2 text-sm font-semibold outline-none transition focus:border-violet-500 focus:ring-2 focus:ring-violet-100 ${statusClass(
                                status
                              )}`}
                            >
                              <option value="present">
                                {statusLabel("present", isGerman)}
                              </option>
                              <option value="absent">
                                {statusLabel("absent", isGerman)}
                              </option>
                              <option value="excused">
                                {statusLabel("excused", isGerman)}
                              </option>
                              <option value="late">
                                {statusLabel("late", isGerman)}
                              </option>
                            </select>
                          </td>

                          <td className="py-4">
                            <input
                              name={`note_${student.id}`}
                              type="text"
                              defaultValue={previousAttendance?.note ?? ""}
                              placeholder={tAudit("classAttendance.notePlaceholder")}
                              className="w-full min-w-72 rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none transition focus:border-violet-500 focus:ring-2 focus:ring-violet-100"
                            />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              <EmptyState
                title={isGerman ? "Keine Schüler gefunden" : "Öğrenci bulunamadı"}
                description={isGerman ? "Da dieser Klasse noch keine aktiven Schüler zugewiesen sind, kann keine Anwesenheit erfasst werden." : "Bu sınıfa henüz aktif öğrenci atanmadığı için yoklama alınamaz."}
                action={
                  <Link
                    href={`/siniflar/${classRoom.id}`}
                    className="inline-flex rounded-xl border border-slate-200 bg-white px-5 py-3 font-bold text-slate-700 transition hover:bg-slate-100"
                  >
                    {isGerman ? "Zurück zu den Klassendetails" : "Sınıf Detayına Dön"}
                  </Link>
                }
              />
            )}

            <div className="mt-8 flex flex-col-reverse gap-3 border-t border-slate-200 pt-6 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-sm text-slate-500">
                {savedAttendanceCount > 0
                  ? isGerman
                    ? `Für ${savedAttendanceCount} Schüler gibt es für dieses Datum bereits gespeicherte Anwesenheitseinträge.`
                    : `${savedAttendanceCount} öğrencinin bu tarih için daha önce kaydedilmiş yoklaması var.`
                  : isGerman
                    ? "Für dieses Datum gibt es noch keine Anwesenheitseinträge."
                    : "Bu tarih için henüz yoklama kaydı yok."}
              </p>

              <div className="flex flex-col gap-3 sm:flex-row">
                <Link
                  href={`/siniflar/${classRoom.id}`}
                  className="inline-flex h-11 items-center justify-center rounded-xl border border-slate-200 bg-white px-5 text-sm font-bold text-slate-700 transition hover:bg-slate-100"
                >
                  {isGerman ? "Abbrechen" : "Vazgeç"}
                </Link>

                <button
                  type="submit"
                  disabled={sortedStudents.length === 0}
                  className="inline-flex h-11 items-center justify-center rounded-xl bg-violet-600 px-5 text-sm font-bold text-white transition hover:bg-violet-700 disabled:cursor-not-allowed disabled:bg-slate-300"
                >
                  {isGerman ? "Anwesenheit speichern" : "Yoklamayı Kaydet"}
                </button>
              </div>
            </div>
          </SectionCard>
        </form>
      </div>
    </main>
  );
}