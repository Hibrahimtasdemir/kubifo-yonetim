import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { requireClassAttendanceAccess } from "@/lib/auth";
import {
  getLatestLessonDate,
  getLessonDateIssue,
  shiftIsoDate,
  type LessonDateIssue,
} from "@/lib/calendar/lesson-days";
import { getLessonBlockingBreaks } from "@/lib/calendar/school-breaks";
import { getTodayInBerlin } from "@/lib/format/berlin-month";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { saveClassAttendance } from "./actions";
import PageHeader from "@/components/ui/PageHeader";
import StatCard from "@/components/ui/StatCard";
import SectionCard from "@/components/ui/SectionCard";
import EmptyState from "@/components/ui/EmptyState";
import ToastNotification from "@/components/ui/ToastNotification";
import FormDraftKeeper from "@/components/forms/FormDraftKeeper";
import AttendanceDateField from "@/components/attendance/AttendanceDateField";
import AttendanceStatusSelect from "@/components/attendance/AttendanceStatusSelect";
import SubmitButton from "@/components/ui/SubmitButton";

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

// Yaz tatilinden sonra da son dersi bulabilecek kadar geriye bakılır.
const LAST_LESSON_LOOKBACK_DAYS = 60;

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

function lessonDateIssueText(
  issue: LessonDateIssue,
  date: string,
  meetingDay: string,
  isGerman: boolean,
) {
  if (issue === "break") {
    return isGerman
      ? `Der ${date} liegt in den Ferien.`
      : `${date} tatile denk geliyor.`;
  }

  if (issue === "weekday") {
    return isGerman
      ? `Der ${date} ist kein regulärer Unterrichtstag dieser Klasse. Unterrichtstag: ${meetingDay}.`
      : `${date} bu sınıfın normal ders günü değil. Ders günü: ${meetingDay}.`;
  }

  return isGerman
    ? `Der ${date} liegt in der Zukunft.`
    : `${date} henüz gelmedi.`;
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

  const today = getTodayInBerlin();
  const requestedDate = isValidDate(searchParamsValue.date)
    ? searchParamsValue.date
    : null;
  const lookbackStart = shiftIsoDate(today, -LAST_LESSON_LOOKBACK_DAYS);

  const success = searchParamsValue.success;
  const formError = searchParamsValue.error;

  const [classResponse, schoolBreaks] = await Promise.all([
    supabaseAdmin
      .from("classes")
      .select("id, name, meeting_day, start_time, end_time")
      .eq("id", id)
      .eq("is_active", true)
      .maybeSingle(),

    getLessonBlockingBreaks(
      requestedDate && requestedDate < lookbackStart
        ? requestedDate
        : lookbackStart,
      requestedDate && requestedDate > today ? requestedDate : today,
    ),
  ]);

  if (classResponse.error || !classResponse.data) {
    notFound();
  }

  const classRoom = classResponse.data as ClassRoom;

  const latestLessonDate = getLatestLessonDate({
    meetingDay: classRoom.meeting_day,
    today,
    schoolBreaks,
    lookbackDays: LAST_LESSON_LOOKBACK_DAYS,
  });

  // Tarih seçilmeden açılınca bugün değil, son ders günü gelir.
  const selectedDate = requestedDate ?? latestLessonDate ?? today;
  const lessonDateIssue = getLessonDateIssue({
    meetingDay: classRoom.meeting_day,
    isoDate: selectedDate,
    today,
    schoolBreaks,
  });

  const [
    enrollmentsResponse,
    studentsResponse,
    attendanceResponse,
  ] = await Promise.all([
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
    students.map((student) => [student.id, student]),
  );

  const attendanceByStudentId = new Map(
    attendanceRecords.map((record) => [record.student_id, record]),
  );

  const classStudents = enrollments.flatMap((enrollment) => {
    const student = studentById.get(enrollment.student_id);
    return student ? [student] : [];
  });

  const sortedStudents = [...classStudents].sort((first, second) =>
    `${first.last_name} ${first.first_name}`.localeCompare(
      `${second.last_name} ${second.first_name}`,
      "tr-TR",
    ),
  );

  const savedAttendanceCount = attendanceRecords.length;
  // Kayıtlı bir yoklama düzeltilirken onay yeniden istenmez.
  const needsDateConfirmation =
    lessonDateIssue !== null &&
    savedAttendanceCount === 0 &&
    sortedStudents.length > 0;

  const statusOptions = (
    ["present", "absent", "excused", "late"] as const
  ).map((value) => ({
    value,
    label: statusLabel(value, isGerman),
  }));

  // Tarih veya kayıtlı yoklama değişince form yeni değerlerle baştan kurulur.
  const formKey = JSON.stringify([
    selectedDate,
    sortedStudents.map((student) => {
      const record = attendanceByStudentId.get(student.id);
      return [student.id, record?.status, record?.note];
    }),
  ]);

  const presentCount = attendanceRecords.filter(
    (record) => record.status === "present",
  ).length;

  const absentCount = attendanceRecords.filter(
    (record) => record.status === "absent",
  ).length;

  const excusedOrLateCount = attendanceRecords.filter(
    (record) => record.status === "excused" || record.status === "late",
  ).length;

  const missingRecordCount = Math.max(
    sortedStudents.length - savedAttendanceCount,
    0,
  );

  const secondaryActionClassName =
    "inline-flex min-h-11 items-center justify-center rounded-xl border border-slate-300 bg-white px-5 py-2 text-center text-sm font-black text-slate-700 shadow-sm transition hover:border-slate-400 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#264253]/15";

  return (
    <main className="min-h-screen overflow-x-clip bg-transparent p-4 text-slate-900 sm:p-6 md:p-8">
      <div className="mx-auto max-w-[1320px]">
        <PageHeader
          eyebrow={tAudit("classAttendance.managementEyebrow")}
          title={classRoom.name}
          description={
            isGerman
              ? `${formatMeetingDay(classRoom.meeting_day, isGerman)} · ${classRoom.start_time.slice(0, 5)}–${classRoom.end_time.slice(0, 5)} Anwesenheit der Klasse.`
              : `${formatMeetingDay(classRoom.meeting_day, isGerman)} · ${classRoom.start_time.slice(0, 5)}–${classRoom.end_time.slice(0, 5)} sınıf yoklaması.`
          }
          actions={
            <div className="min-w-[220px] rounded-2xl border border-[#264253]/25 bg-[#edf4f7] p-4 text-[#264253] shadow-sm">
              <p className="text-[11px] font-extrabold tracking-[0.12em]">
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
            title={
              isGerman
                ? "Anwesenheit wurde erfolgreich gespeichert."
                : "Yoklama başarıyla kaydedildi."
            }
            description={
              isGerman
                ? "Bei erneutem Speichern für dasselbe Datum wird die bestehende Anwesenheit aktualisiert."
                : "Aynı tarih için yeniden kayıt yapıldığında mevcut yoklama güncellenir."
            }
          />
        )}

        {formError && (
          <div className="mb-6 rounded-2xl border border-red-300 bg-red-50 p-4 text-red-800 shadow-sm">
            <p className="font-bold">
              {isGerman
                ? "Anwesenheit konnte nicht gespeichert werden."
                : "Yoklama kaydedilemedi."}
            </p>
            <p className="mt-1 text-sm">{formError}</p>
          </div>
        )}

        {databaseError && (
          <div className="mb-6 rounded-2xl border border-red-300 bg-red-50 p-4 text-red-800 shadow-sm">
            <p className="font-bold">
              {isGerman
                ? "Ein Teil der Anwesenheitsdaten konnte nicht geladen werden."
                : "Yoklama verilerinin bir kısmı alınamadı."}
            </p>
            <p className="mt-1 text-sm">
              {isGerman
                ? "Bitte prüfe die Fehlermeldung im VS-Code-Terminal."
                : "VS Code terminalindeki hata mesajını kontrol et."}
            </p>
          </div>
        )}

        {lessonDateIssue && (
          <div
            role="status"
            className="mb-6 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-amber-900 shadow-sm"
          >
            <p className="font-black">
              {isGerman ? "Bitte Datum prüfen" : "Tarihi kontrol et"}
            </p>
            <p className="mt-1 text-sm leading-6">
              {lessonDateIssueText(
                lessonDateIssue,
                formatDate(selectedDate, isGerman),
                formatMeetingDay(classRoom.meeting_day, isGerman),
                isGerman,
              )}
            </p>
            {latestLessonDate && latestLessonDate !== selectedDate && (
              <Link
                href={`/siniflar/${classRoom.id}/yoklama?date=${latestLessonDate}`}
                className={`mt-3 ${secondaryActionClassName}`}
              >
                {isGerman
                  ? `Zum letzten Unterricht (${formatDate(latestLessonDate, isGerman)})`
                  : `Son derse git (${formatDate(latestLessonDate, isGerman)})`}
              </Link>
            )}
          </div>
        )}

        <section className="mb-8 grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            title={isGerman ? "SCHÜLER DER KLASSE" : "SINIF ÖĞRENCİSİ"}
            value={sortedStudents.length.toString()}
            description={
              isGerman
                ? "Aktiv dieser Klasse zugewiesene Schüler"
                : "Bu sınıfa aktif olarak atanmış öğrenciler"
            }
            tone="brand"
          />
          <StatCard
            title={isGerman ? "ERFASSTE ANWESENHEIT" : "KAYITLI YOKLAMA"}
            value={savedAttendanceCount.toString()}
            description={
              isGerman
                ? `${formatDate(selectedDate, isGerman)}: gespeicherte Einträge`
                : `${formatDate(selectedDate, isGerman)} için kaydedilen kayıt`
            }
            tone={missingRecordCount > 0 ? "amber" : "emerald"}
          />
          <StatCard
            title={isGerman ? "ANWESEND / ABWESEND" : "GELEN / GELMEYEN"}
            value={`${presentCount} / ${absentCount}`}
            description={
              isGerman
                ? "Als anwesend bzw. abwesend markierte Schüler"
                : "Geldi ve gelmedi olarak işaretlenen öğrenciler"
            }
            tone={absentCount > 0 ? "red" : "emerald"}
          />
          <StatCard
            title={isGerman ? "ENTSCHULDIGT / VERSPÄTET" : "İZİNLİ / GEÇ"}
            value={excusedOrLateCount.toString()}
            description={
              isGerman
                ? "Als entschuldigt oder verspätet markierte Schüler"
                : "İzinli veya geç geldi olarak işaretlenenler"
            }
            tone={excusedOrLateCount > 0 ? "violet" : "slate"}
          />
        </section>

        <form key={formKey} action={saveClassAttendance}>
          <FormDraftKeeper hasError={Boolean(formError)} />
          <input type="hidden" name="classId" value={classRoom.id} />

          <SectionCard
            eyebrow={isGerman ? "KLASSENANWESENHEIT" : "SINIF YOKLAMASI"}
            title={
              isGerman
                ? "Anwesenheitsstatus der Schüler"
                : "Öğrenci Katılım Durumu"
            }
            description={
              isGerman
                ? "Standardmäßig sind alle Schüler als anwesend markiert. Du musst nur abweichende Fälle ändern."
                : "Varsayılan olarak tüm öğrenciler “Geldi” seçilidir. Sadece farklı durumu olan öğrencileri değiştirmen yeterli."
            }
            actions={
              <AttendanceDateField
                loadedDate={selectedDate}
                isGerman={isGerman}
              />
            }
          >
            {sortedStudents.length > 0 ? (
              <div className="kubifo-card-table-shell overflow-x-auto rounded-2xl border border-slate-300 bg-white">
                <table className="kubifo-card-table w-full min-w-[900px] border-collapse text-left">
                  <thead className="bg-slate-50">
                    <tr className="border-b border-slate-300 text-sm text-slate-500">
                      <th className="px-4 py-3 font-bold">
                        {isGerman ? "Schüler" : "Öğrenci"}
                      </th>
                      <th className="px-4 py-3 font-bold">
                        {isGerman ? "Status" : "Durum"}
                      </th>
                      <th className="px-4 py-3 font-bold">
                        {isGerman ? "Notiz" : "Not"}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {sortedStudents.map((student, index) => {
                      const previousAttendance = attendanceByStudentId.get(
                        student.id,
                      );
                      const attendanceStatus =
                        previousAttendance?.status ?? "present";
                      const studentFullName =
                        `${student.first_name} ${student.last_name}`.trim();

                      return (
                        <tr
                          key={student.id}
                          className="border-b border-slate-200 transition hover:bg-[#edf4f7]/60 last:border-0"
                        >
                          <td data-card="title" className="px-4 py-4">
                            <span className="mr-3 inline-flex h-8 w-8 items-center justify-center rounded-full border border-slate-300 bg-slate-50 text-xs font-black text-slate-600">
                              {index + 1}
                            </span>
                            {canOpenStudentProfile ? (
                              <Link
                                href={`/ogrenciler/${student.id}`}
                                className="font-black text-[#264253] transition hover:underline"
                              >
                                {studentFullName}
                              </Link>
                            ) : (
                              <span className="font-bold text-slate-900">
                                {studentFullName}
                              </span>
                            )}
                          </td>
                          <td
                            data-label={isGerman ? "Status" : "Durum"}
                            data-card="field"
                            className="px-4 py-4"
                          >
                            <AttendanceStatusSelect
                              name={`status_${student.id}`}
                              label={`${studentFullName} ${
                                isGerman ? "Status" : "durumu"
                              }`}
                              defaultStatus={attendanceStatus}
                              options={statusOptions}
                            />
                          </td>
                          <td
                            data-label={isGerman ? "Notiz" : "Not"}
                            data-card="field"
                            className="px-4 py-4"
                          >
                            <input
                              name={`note_${student.id}`}
                              type="text"
                              defaultValue={previousAttendance?.note ?? ""}
                              placeholder={tAudit(
                                "classAttendance.notePlaceholder",
                              )}
                              aria-label={`${studentFullName} ${
                                isGerman ? "Notiz" : "notu"
                              }`}
                              className="h-12 w-full min-w-72 rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 shadow-sm outline-none transition hover:border-slate-400 focus:border-[#264253] focus:ring-4 focus:ring-[#264253]/10"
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
                description={
                  isGerman
                    ? "Da dieser Klasse noch keine aktiven Schüler zugewiesen sind, kann keine Anwesenheit erfasst werden."
                    : "Bu sınıfa henüz aktif öğrenci atanmadığı için yoklama alınamaz."
                }
                action={
                  <Link
                    href={`/siniflar/${classRoom.id}`}
                    className={secondaryActionClassName}
                  >
                    {isGerman
                      ? "Zurück zu den Klassendetails"
                      : "Sınıf Detayına Dön"}
                  </Link>
                }
              />
            )}

            {needsDateConfirmation && (
              <label className="mt-6 flex cursor-pointer items-start gap-3 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm font-bold leading-6 text-amber-900">
                <input
                  type="checkbox"
                  name="confirmLessonDate"
                  value="yes"
                  required
                  className="mt-1 h-4 w-4 shrink-0"
                />
                <span>
                  {isGerman
                    ? `Das Datum ${formatDate(selectedDate, isGerman)} stimmt. Anwesenheit trotzdem speichern.`
                    : `${formatDate(selectedDate, isGerman)} tarihi doğru. Yoklamayı yine de kaydet.`}
                </span>
              </label>
            )}

            <div className="mt-8 flex flex-col-reverse gap-4 border-t border-slate-300 pt-6 sm:flex-row sm:items-center sm:justify-between">
              <p className="max-w-2xl text-sm leading-6 text-slate-500">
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
                  className={secondaryActionClassName}
                >
                  {isGerman ? "Abbrechen" : "Vazgeç"}
                </Link>
                <SubmitButton
                  // Kayıtlı yoklama okunamadıysa "Geldi" varsayılanı eski
                  // kaydın üzerine yazılmasın.
                  disabled={
                    sortedStudents.length === 0 || Boolean(databaseError)
                  }
                  pendingText={
                    isGerman ? "Wird gespeichert..." : "Kaydediliyor..."
                  }
                >
                  {isGerman ? "Anwesenheit speichern" : "Yoklamayı Kaydet"}
                </SubmitButton>
              </div>
            </div>
          </SectionCard>
        </form>
      </div>
    </main>
  );
}
