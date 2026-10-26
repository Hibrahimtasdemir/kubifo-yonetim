import { getActivePortalRole } from "@/lib/active-portal-view";
import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { redirect } from "next/navigation";
import { requireAnyRole } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";
import PageHeader from "@/components/ui/PageHeader";
import StatCard from "@/components/ui/StatCard";
import SectionCard from "@/components/ui/SectionCard";
import EmptyState from "@/components/ui/EmptyState";
import ToastNotification from "@/components/ui/ToastNotification";
import StatusPill from "@/components/ui/StatusPill";

type StudentRow = {
  id: string;
};

type EnrollmentRow = {
  student_id: string;
  class_id: string | null;
  monthly_fee: number;
};

type PaymentRow = {
  student_id: string | null;
  amount: number;
};

type ClassRoom = {
  id: string;
  name: string;
  academic_year: string;
  meeting_day: string;
  start_time: string;
  end_time: string;
  room: string | null;
};

type Teacher = {
  id: string;
  display_name: string;
};

type ClassTeacherAssignment = {
  class_id: string;
  teacher_id: string;
  assignment_role: "responsible_tdb" | "quran_teacher";
};

type ClassSummary = {
  studentCount: number;
  expectedAmount: number;
  paidAmount: number;
  outstandingAmount: number;
  completedCount: number;
  partialCount: number;
  unpaidCount: number;
};

type SummaryCardTone =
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
  tone: SummaryCardTone;
};

type ClassesPageProps = {
  searchParams: Promise<{
    success?: string;
    error?: string;
  }>;
};

const EMPTY_UUID = "00000000-0000-0000-0000-000000000000";

function formatEuro(amount: number) {
  return new Intl.NumberFormat("de-DE", {
    style: "currency",
    currency: "EUR",
  }).format(amount);
}

function getCurrentMonthStart() {
  const today = new Date();
  const year = today.getFullYear();
  const month = String(today.getMonth() + 1).padStart(2, "0");

  return `${year}-${month}-01`;
}

function formatMonthLabel(dateValue: string, locale: string) {
  const [year, month] = dateValue.split("-");

  return new Intl.DateTimeFormat(locale === "de" ? "de-DE" : "tr-TR", {
    month: "long",
    year: "numeric",
  }).format(new Date(Number(year), Number(month) - 1, 1));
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

function formatTeacherList(teachers: string[]) {
  return teachers.join(", ");
}

function createEmptyClassSummary(): ClassSummary {
  return {
    studentCount: 0,
    expectedAmount: 0,
    paidAmount: 0,
    outstandingAmount: 0,
    completedCount: 0,
    partialCount: 0,
    unpaidCount: 0,
  };
}

function getClassSuccessMessage(
  success: string | undefined,
  isGerman: boolean,
) {
  const messages: Record<string, string> = {
    "class-created": isGerman
      ? "Neue Klasse wurde erfolgreich erstellt."
      : "Yeni sınıf başarıyla oluşturuldu.",
    "class-updated": isGerman
      ? "Klassendaten wurden erfolgreich aktualisiert."
      : "Sınıf bilgileri başarıyla güncellendi.",
    "class-archived": isGerman
      ? "Klasse wurde erfolgreich archiviert."
      : "Sınıf başarıyla arşive alındı.",
    "class-restored": isGerman
      ? "Klasse wurde wieder aktiviert."
      : "Sınıf yeniden aktif hâle getirildi.",
    "class-deleted": isGerman
      ? "Klasse wurde endgültig gelöscht."
      : "Sınıf kalıcı olarak silindi.",
  };

  return success ? messages[success] ?? null : null;
}

function getClassErrorMessage(
  error: string | undefined,
  isGerman: boolean,
) {
  const messages: Record<string, string> = {
    "class-not-found": isGerman
      ? "Klasse wurde nicht gefunden."
      : "Sınıf bulunamadı.",
    "class-create-failed": isGerman
      ? "Klasse konnte nicht erstellt werden. Bitte versuche es erneut."
      : "Sınıf oluşturulamadı. Lütfen tekrar dene.",
    "class-update-failed": isGerman
      ? "Klasse konnte nicht aktualisiert werden. Bitte versuche es erneut."
      : "Sınıf güncellenemedi. Lütfen tekrar dene.",
    "class-archive-failed": isGerman
      ? "Klasse konnte nicht archiviert werden. Bitte versuche es erneut."
      : "Sınıf arşive alınamadı. Lütfen tekrar dene.",
  };

  return error
    ? messages[error] ??
        (isGerman
          ? "Beim Vorgang ist ein Fehler aufgetreten."
          : "İşlem sırasında bir hata oluştu.")
    : null;
}

export default async function ClassesPage({
  searchParams,
}: ClassesPageProps) {
  const [tAudit, locale] = await Promise.all([
    getTranslations("FinalI18nAudit3"),
    getLocale(),
  ]);
  const isGerman = locale === "de";
  const currentUser = await requireAnyRole("admin", "finance", "teacher");

  const { success, error } = await searchParams;
  const successMessage = getClassSuccessMessage(success, isGerman);
  const errorMessage = getClassErrorMessage(error, isGerman);
  const activeRole = await getActivePortalRole(currentUser);
  const isTeacher = activeRole === "teacher";
  const isAdmin = activeRole === "admin";
  const currentMonth = getCurrentMonthStart();

  let assignedClassIds: string[] = [];

  if (isTeacher) {
    if (!currentUser.teacherId) {
      redirect("/yetkisiz");
    }

    const { data: ownAssignments, error: ownAssignmentsError } =
      await supabaseAdmin
        .from("class_teacher_assignments")
        .select("class_id")
        .eq("teacher_id", currentUser.teacherId)
        .eq("is_active", true);

    if (ownAssignmentsError) {
      console.error("[Öğretmen sınıf atamaları alınamadı]", {
        message: ownAssignmentsError.message,
        code: ownAssignmentsError.code,
      });

      redirect("/yetkisiz");
    }

    assignedClassIds = (ownAssignments ?? []).map(
      (assignment) => assignment.class_id,
    );
  }

  const classIdsForQuery = isTeacher
    ? assignedClassIds.length > 0
      ? assignedClassIds
      : [EMPTY_UUID]
    : null;

  const studentsQuery = supabaseAdmin
    .from("students")
    .select("id")
    .eq("is_active", true);

  const enrollmentsQuery = supabaseAdmin
    .from("enrollments")
    .select("student_id, class_id, monthly_fee")
    .eq("is_active", true);

  const paymentsQuery = supabaseAdmin
    .from("payments")
    .select("student_id, amount");

  const classesQuery = supabaseAdmin
    .from("classes")
    .select("id, name, academic_year, meeting_day, start_time, end_time, room")
    .eq("is_active", true)
    .order("name");

  const teachersQuery = supabaseAdmin
    .from("teachers")
    .select("id, display_name")
    .eq("is_active", true)
    .order("display_name");

  const assignmentsQuery = supabaseAdmin
    .from("class_teacher_assignments")
    .select("class_id, teacher_id, assignment_role")
    .eq("is_active", true);

  if (classIdsForQuery) {
    enrollmentsQuery.in("class_id", classIdsForQuery);
    classesQuery.in("id", classIdsForQuery);
    assignmentsQuery.in("class_id", classIdsForQuery);
  }

  if (isTeacher) {
    paymentsQuery.eq("id", EMPTY_UUID);
  } else {
    paymentsQuery
      .eq("payment_type", "course_fee")
      .eq("status", "posted")
      .eq("for_month", currentMonth);
  }

  const [
    studentsResponse,
    enrollmentsResponse,
    paymentsResponse,
    classesResponse,
    teachersResponse,
    assignmentsResponse,
  ] = await Promise.all([
    studentsQuery,
    enrollmentsQuery,
    paymentsQuery,
    classesQuery,
    teachersQuery,
    assignmentsQuery,
  ]);

  const databaseError =
    studentsResponse.error ||
    enrollmentsResponse.error ||
    paymentsResponse.error ||
    classesResponse.error ||
    teachersResponse.error ||
    assignmentsResponse.error;

  if (databaseError) {
    console.error("[Sınıflar sayfası veritabanı hatası]", {
      studentsError: studentsResponse.error,
      enrollmentsError: enrollmentsResponse.error,
      paymentsError: paymentsResponse.error,
      classesError: classesResponse.error,
      teachersError: teachersResponse.error,
      assignmentsError: assignmentsResponse.error,
    });
  }

  const students = (studentsResponse.data ?? []) as StudentRow[];
  const enrollments = (enrollmentsResponse.data ?? []) as EnrollmentRow[];
  const payments = (paymentsResponse.data ?? []) as PaymentRow[];
  const classes = (classesResponse.data ?? []) as ClassRoom[];
  const teachers = (teachersResponse.data ?? []) as Teacher[];
  const assignments =
    (assignmentsResponse.data ?? []) as ClassTeacherAssignment[];

  const activeStudentIds = new Set(students.map((student) => student.id));
  const paymentAmountByStudentId = new Map<string, number>();

  payments.forEach((payment) => {
    if (!payment.student_id) {
      return;
    }

    const previousAmount = paymentAmountByStudentId.get(payment.student_id) ?? 0;
    paymentAmountByStudentId.set(
      payment.student_id,
      previousAmount + Number(payment.amount),
    );
  });

  const summaryByClassId = new Map<string, ClassSummary>();

  classes.forEach((classRoom) => {
    summaryByClassId.set(classRoom.id, createEmptyClassSummary());
  });

  enrollments.forEach((enrollment) => {
    if (!enrollment.class_id || !activeStudentIds.has(enrollment.student_id)) {
      return;
    }

    const summary =
      summaryByClassId.get(enrollment.class_id) ?? createEmptyClassSummary();
    const monthlyFee = Number(enrollment.monthly_fee);
    const paidAmount = paymentAmountByStudentId.get(enrollment.student_id) ?? 0;
    const outstandingAmount = Math.max(monthlyFee - paidAmount, 0);

    summary.studentCount += 1;
    summary.expectedAmount += monthlyFee;
    summary.paidAmount += paidAmount;
    summary.outstandingAmount += outstandingAmount;

    if (!isTeacher) {
      if (paidAmount >= monthlyFee && monthlyFee > 0) {
        summary.completedCount += 1;
      } else if (paidAmount > 0) {
        summary.partialCount += 1;
      } else {
        summary.unpaidCount += 1;
      }
    }

    summaryByClassId.set(enrollment.class_id, summary);
  });

  const teacherById = new Map(
    teachers.map((teacher) => [teacher.id, teacher.display_name]),
  );

  const teacherInfoByClassId = new Map<
    string,
    {
      responsibleTeachers: string[];
      quranTeachers: string[];
    }
  >();

  assignments.forEach((assignment) => {
    const teacherName = teacherById.get(assignment.teacher_id);

    if (!teacherName) {
      return;
    }

    const currentInfo = teacherInfoByClassId.get(assignment.class_id) ?? {
      responsibleTeachers: [],
      quranTeachers: [],
    };

    if (assignment.assignment_role === "responsible_tdb") {
      currentInfo.responsibleTeachers.push(teacherName);
    }

    if (assignment.assignment_role === "quran_teacher") {
      currentInfo.quranTeachers.push(teacherName);
    }

    teacherInfoByClassId.set(assignment.class_id, currentInfo);
  });

  const totalStudents = Array.from(summaryByClassId.values()).reduce(
    (total, summary) => total + summary.studentCount,
    0,
  );

  const totalExpectedAmount = Array.from(summaryByClassId.values()).reduce(
    (total, summary) => total + summary.expectedAmount,
    0,
  );

  const totalOutstandingAmount = Array.from(summaryByClassId.values()).reduce(
    (total, summary) => total + summary.outstandingAmount,
    0,
  );

  const classSummaryCards: SummaryCard[] = [
    {
      title: isTeacher
        ? isGerman
          ? "ZUGEWIESENE KLASSEN"
          : "GÖREVLİ SINIF"
        : isGerman
          ? "AKTIVE KLASSEN"
          : "AKTİF SINIF",
      value: classes.length.toString(),
      description: isTeacher
        ? isGerman
          ? "Dir zugewiesene aktive Klassen"
          : "Size atanmış aktif sınıflar"
        : isGerman
          ? "Klassen im Samstagsprogramm"
          : "Cumartesi programındaki sınıflar",
      tone: "brand",
    },
    {
      title: isGerman ? "SCHÜLER GESAMT" : "TOPLAM ÖĞRENCİ",
      value: totalStudents.toString(),
      description: isTeacher
        ? isGerman
          ? "Schüler in deinen zugewiesenen Klassen"
          : "Görevli olduğunuz sınıflardaki öğrenciler"
        : isGerman
          ? "Aktive Schüler mit Klassenzuweisung"
          : "Sınıfa atanmış aktif öğrenciler",
      tone: "blue",
    },
  ];

  if (!isTeacher) {
    classSummaryCards.push(
      {
        title: isGerman
          ? "ERWARTETE BEITRÄGE DIESEN MONAT"
          : "BU AY BEKLENEN AİDAT",
        value: formatEuro(totalExpectedAmount),
        description: isGerman
          ? `${formatMonthLabel(currentMonth, locale)} gesamt`
          : `${formatMonthLabel(currentMonth, locale)} toplamı`,
        tone: "emerald",
      },
      {
        title: isGerman
          ? "OFFENE BEITRÄGE DIESEN MONAT"
          : "BU AY AÇIK AİDAT",
        value: formatEuro(totalOutstandingAmount),
        description: isGerman
          ? "Teilweise oder noch nicht gezahlte Beiträge"
          : "Kısmi ve hiç ödenmeyen aidatlar",
        tone: totalOutstandingAmount > 0 ? "red" : "emerald",
      },
    );
  }

  const primaryActionClassName =
    "inline-flex min-h-12 items-center justify-center rounded-xl bg-gradient-to-r from-[#264253] to-[#31596f] px-4 py-2 text-center text-sm font-black text-white shadow-sm shadow-[#264253]/20 transition hover:from-[#1d3542] hover:to-[#264253] hover:shadow-md focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#264253]/20";
  const secondaryActionClassName =
    "inline-flex min-h-12 items-center justify-center rounded-xl border border-slate-300 bg-white px-4 py-2 text-center text-sm font-black text-slate-700 shadow-sm transition hover:border-slate-400 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#264253]/15";
  const brandSoftActionClassName =
    "inline-flex min-h-12 items-center justify-center rounded-xl border border-[#264253]/25 bg-[#edf4f7] px-4 py-2 text-center text-sm font-black text-[#264253] shadow-sm transition hover:border-[#264253]/40 hover:bg-[#dfecef] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#264253]/15";

  return (
    <main className="min-h-screen overflow-x-clip bg-transparent p-4 text-slate-900 sm:p-6 md:p-8">
      <div className="mx-auto max-w-[1320px]">
        <PageHeader
          eyebrow={tAudit("classes.managementEyebrow")}
          title={
            isTeacher
              ? isGerman
                ? "Meine Klassen"
                : "Sınıflarım"
              : isGerman
                ? "Klassen"
                : "Sınıflar"
          }
          description={
            isTeacher
              ? isGerman
                ? "Du kannst deine zugewiesenen Klassen, Unterrichtsabläufe und Anwesenheit zentral verwalten."
                : "Görevli olduğun sınıfları, eğitim akışını ve yoklama işlemlerini tek merkezden yönet."
              : isGerman
                ? "Klassen, Lehrkräfte und Bildungsabläufe des Samstagsprogramms zentral verwalten."
                : "Sınıfları, öğretmenleri ve Cumartesi eğitim programını tek merkezden yönet."
          }
          actions={
            !isTeacher ? (
              <div className="grid w-full gap-2 sm:flex sm:w-auto sm:flex-wrap sm:justify-end">
                {isAdmin && (
                  <Link href="/siniflar/yeni" className={primaryActionClassName}>
                    {isGerman ? "+ Neue Klasse" : "+ Yeni Sınıf Ekle"}
                  </Link>
                )}

                {isAdmin && (
                  <Link href="/siniflar/arsiv" className={secondaryActionClassName}>
                    {isGerman ? "Archivierte Klassen" : "Arşivlenmiş Sınıflar"}
                  </Link>
                )}

                <Link href="/ogrenciler" className={brandSoftActionClassName}>
                  {isGerman ? "Zur Schülerliste" : "Öğrenci Listesine Git"}
                </Link>
              </div>
            ) : null
          }
        />

        {successMessage && (
          <ToastNotification
            key={success}
            type="success"
            title={successMessage}
            description={
              success === "class-created"
                ? isGerman
                  ? "Du kannst jetzt in den Klassendetails Lehrkräfte zuweisen."
                  : "Şimdi sınıf detayından öğretmen ataması yapabilirsin."
                : success === "class-archived"
                  ? isGerman
                    ? "Die Klasse wurde aus dem aktiven Programm entfernt; verknüpfte Einträge wurden entsprechend deiner Auswahl angepasst."
                    : "Sınıf aktif programdan kaldırıldı ve bağlı kayıtlar seçimine göre düzenlendi."
                  : success === "class-restored"
                    ? isGerman
                      ? "Die Klasse wurde wieder dem aktiven Programm hinzugefügt."
                      : "Sınıf yeniden aktif programa eklendi."
                    : undefined
            }
          />
        )}

        {errorMessage && (
          <ToastNotification
            type="error"
            title={
              isGerman
                ? "Vorgang konnte nicht abgeschlossen werden."
                : "İşlem tamamlanamadı."
            }
            description={errorMessage}
          />
        )}

        {databaseError && (
          <div className="mb-6 rounded-2xl border border-red-300 bg-red-50 p-4 text-red-800 shadow-sm">
            <p className="font-bold">
              {isGerman
                ? "Klassendaten konnten nicht geladen werden."
                : "Sınıf verileri alınamadı."}
            </p>
            <p className="mt-1 text-sm">
              {isGerman
                ? "Bitte prüfe die Fehlermeldung im VS-Code-Terminal."
                : "VS Code terminalindeki hata mesajını kontrol et."}
            </p>
          </div>
        )}

        <SectionCard
          eyebrow={tAudit("classes.saturdayProgramEyebrow")}
          title={
            isTeacher
              ? isGerman
                ? "Meine zugewiesenen Klassen"
                : "Görevli Olduğum Sınıflar"
              : isGerman
                ? "Aktive Klassen"
                : "Aktif Sınıflar"
          }
          description={
            isTeacher
              ? isGerman
                ? "Öffne eine Klasse, um Unterricht, Anwesenheit und Lernfortschritt direkt zu verwalten."
                : "Bir sınıfı açarak eğitim akışını, yoklamayı ve öğrenci gelişimini doğrudan yönet."
              : isGerman
                ? "Öffne eine Klasse, um Lehrkräfte, Unterrichtsabläufe, Schüler und weitere Bildungsprozesse zu verwalten."
                : "Bir sınıfı açarak öğretmenleri, ders akışını, öğrencileri ve diğer eğitim süreçlerini yönet."
          }
        >
          <div className="grid items-stretch gap-5 md:grid-cols-2 xl:grid-cols-3">
            {classes.length > 0 ? (
              classes.map((classRoom) => {
                const summary =
                  summaryByClassId.get(classRoom.id) ?? createEmptyClassSummary();
                const teacherInfo = teacherInfoByClassId.get(classRoom.id) ?? {
                  responsibleTeachers: [],
                  quranTeachers: [],
                };
                const responsibleTeachers = Array.from(
                  new Set(teacherInfo.responsibleTeachers),
                );
                const quranTeachers = Array.from(
                  new Set(teacherInfo.quranTeachers),
                );

                return (
                  <article
                    key={classRoom.id}
                    className="flex h-full min-w-0 flex-col rounded-3xl border border-slate-300 bg-white p-5 shadow-sm transition duration-200 hover:-translate-y-0.5 hover:border-slate-400 hover:shadow-md motion-reduce:transform-none motion-reduce:transition-none"
                  >
                    <div className="flex min-w-0 flex-col gap-3 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
                      <div className="min-w-0">
                        <p className="text-[11px] font-extrabold tracking-[0.12em] text-[#31596f] sm:text-xs">
                          {classRoom.academic_year}
                        </p>
                        <h3 className="mt-2 break-words text-xl font-black text-slate-950">
                          {classRoom.name}
                        </h3>
                      </div>

                      <StatusPill tone="info" className="self-start text-sm sm:shrink-0">
                        {summary.studentCount} {isGerman ? "Schüler" : "öğrenci"}
                      </StatusPill>
                    </div>

                    <div className="mt-5 space-y-4 text-sm">
                      <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                        <p className="text-slate-500">
                          {isGerman ? "Unterrichtszeit" : "Ders Zamanı"}
                        </p>
                        <p className="mt-1 font-black text-slate-900">
                          {formatMeetingDay(classRoom.meeting_day, isGerman)}{" "}
                          {classRoom.start_time.slice(0, 5)}–{classRoom.end_time.slice(0, 5)}
                        </p>
                        {classRoom.room && (
                          <p className="mt-1 text-xs font-semibold text-slate-500">
                            {isGerman ? "Raum" : "Derslik"}: {classRoom.room}
                          </p>
                        )}
                      </div>

                      <div>
                        <p className="text-slate-500">
                          {isGerman
                            ? "Verantwortlich / Religiöse Grundkenntnisse"
                            : "Sorumlu / Temel Dini Bilgiler"}
                        </p>
                        {responsibleTeachers.length > 0 ? (
                          <p className="mt-1 font-bold text-slate-900">
                            {formatTeacherList(responsibleTeachers)}
                          </p>
                        ) : (
                          <div className="mt-2">
                            <StatusPill tone="warning">
                              {isGerman ? "Nicht zugewiesen" : "Atanmamış"}
                            </StatusPill>
                          </div>
                        )}
                      </div>

                      <div>
                        <p className="text-slate-500">
                          {isGerman ? "Koranlehrkraft" : "Kur’an Öğretmeni"}
                        </p>
                        {quranTeachers.length > 0 ? (
                          <p className="mt-1 font-bold text-slate-900">
                            {formatTeacherList(quranTeachers)}
                          </p>
                        ) : (
                          <div className="mt-2">
                            <StatusPill tone="warning">
                              {isGerman ? "Nicht zugewiesen" : "Atanmamış"}
                            </StatusPill>
                          </div>
                        )}
                      </div>

                      {!isTeacher && (
                        <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                          <p className="text-[11px] font-extrabold tracking-[0.12em] text-slate-500 sm:text-xs">
                            {isGerman ? "BEITRAGSSTATUS" : "AİDAT DURUMU"}
                          </p>

                          <div className="mt-3 grid grid-cols-2 gap-3">
                            <div>
                              <p className="text-xs text-slate-500">
                                {isGerman ? "Erwartet" : "Beklenen"}
                              </p>
                              <p className="mt-1 font-black text-slate-900">
                                {formatEuro(summary.expectedAmount)}
                              </p>
                            </div>

                            <div>
                              <p className="text-xs text-slate-500">
                                {isGerman ? "Offen" : "Açık"}
                              </p>
                              <p
                                className={`mt-1 font-black ${
                                  summary.outstandingAmount > 0
                                    ? "text-red-700"
                                    : "text-emerald-700"
                                }`}
                              >
                                {formatEuro(summary.outstandingAmount)}
                              </p>
                            </div>
                          </div>

                          <div className="mt-4 flex flex-wrap gap-2">
                            <StatusPill tone="success">
                              {isGerman ? "Bezahlt" : "Tamamlandı"}: {summary.completedCount}
                            </StatusPill>
                            <StatusPill tone="warning">
                              {isGerman ? "Teilweise" : "Kısmi"}: {summary.partialCount}
                            </StatusPill>
                            <StatusPill tone="danger">
                              {isGerman ? "Offen" : "Açık"}: {summary.unpaidCount}
                            </StatusPill>
                          </div>
                        </div>
                      )}
                    </div>

                    <div className="mt-auto pt-6">
                      {isTeacher ? (
                        <div className="grid gap-3 sm:grid-cols-2">
                          <Link
                            href={`/siniflar/${classRoom.id}`}
                            className={brandSoftActionClassName}
                          >
                            {isGerman ? "Klassendetails" : "Sınıf Detayı"}
                          </Link>
                          <Link
                            href={`/siniflar/${classRoom.id}/yoklama`}
                            className={primaryActionClassName}
                          >
                            {isGerman ? "Anwesenheit erfassen" : "Yoklama Al"}
                          </Link>
                        </div>
                      ) : (
                        <div className="space-y-3">
                          <Link
                            href={`/siniflar/${classRoom.id}`}
                            className={`${primaryActionClassName} w-full`}
                          >
                            {isGerman ? "Klassendetails →" : "Sınıf Detayı →"}
                          </Link>

                          <div className="grid gap-3 sm:grid-cols-2">
                            <Link
                              href={`/ogrenciler?classId=${classRoom.id}`}
                              className={secondaryActionClassName}
                            >
                              {isGerman ? "Schüler anzeigen" : "Öğrencileri Gör"}
                            </Link>
                            <Link
                              href={`/ogrenciler?classId=${classRoom.id}&onlyOutstanding=1`}
                              className="inline-flex min-h-12 items-center justify-center rounded-xl border border-red-300 bg-red-50 px-4 py-2 text-center text-sm font-bold text-red-700 shadow-sm transition hover:bg-red-100 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-red-500/20"
                            >
                              {isGerman ? "Offene Beiträge anzeigen" : "Açık Aidatları Gör"}
                            </Link>
                          </div>
                        </div>
                      )}
                    </div>
                  </article>
                );
              })
            ) : (
              <div className="col-span-full">
                <EmptyState
                  title={
                    isTeacher
                      ? isGerman
                        ? "Keine zugewiesene Klasse gefunden"
                        : "Atanmış sınıf bulunamadı"
                      : isGerman
                        ? "Keine aktive Klasse gefunden"
                        : "Aktif sınıf bulunamadı"
                  }
                  description={
                    isTeacher
                      ? isGerman
                        ? "Dir ist noch keine aktive Klasse zugewiesen. Die Zuordnung muss durch die Verwaltung erfolgen."
                        : "Henüz sana atanmış aktif bir sınıf bulunmuyor. Yönetici tarafından sınıf ve öğretmen rolü bağlantısı yapılmalıdır."
                      : isGerman
                        ? "Es gibt noch keine aktive Klasse. Lege die erste Klasse an, um das Bildungsprogramm vorzubereiten."
                        : "Henüz aktif bir sınıf bulunmuyor. İlk sınıfı oluşturarak eğitim programını hazırlayabilirsin."
                  }
                  action={
                    !isTeacher && isAdmin ? (
                      <Link href="/siniflar/yeni" className={primaryActionClassName}>
                        {isGerman ? "+ Neue Klasse" : "+ Yeni Sınıf Ekle"}
                      </Link>
                    ) : undefined
                  }
                />
              </div>
            )}
          </div>
        </SectionCard>

        <SectionCard
          eyebrow={isTeacher ? (isGerman ? "KLASSENÜBERSICHT" : "SINIF ÖZETİ") : isGerman ? "PROGRAMMÜBERSICHT" : "SINIF ÖZETİ"}
          title={
            isTeacher
              ? isGerman
                ? "Übersicht deines Aufgabenbereichs"
                : "Görev Alanı Özeti"
              : isGerman
                ? "Programm- und Finanzübersicht"
                : "Program ve Finans Özeti"
          }
          description={
            isTeacher
              ? isGerman
                ? "Kompakte Kennzahlen zu deinen zugewiesenen Klassen und Schülern."
                : "Görevli olduğun sınıflar ve öğrenciler için kompakt genel görünüm."
              : isGerman
                ? `${formatMonthLabel(currentMonth, locale)}: aktive Klassen, Schüler und Beitragslage im Überblick.`
                : `${formatMonthLabel(currentMonth, locale)} için aktif sınıflar, öğrenciler ve aidat durumunun genel özeti.`
          }
          className="mt-8"
        >
          <div
            className={`grid gap-5 sm:grid-cols-2 ${
              isTeacher ? "xl:grid-cols-2" : "xl:grid-cols-4"
            }`}
          >
            {classSummaryCards.map((card) => (
              <StatCard
                key={card.title}
                title={card.title}
                value={card.value}
                description={card.description}
                tone={card.tone}
              />
            ))}
          </div>
        </SectionCard>
      </div>
    </main>
  );
}
