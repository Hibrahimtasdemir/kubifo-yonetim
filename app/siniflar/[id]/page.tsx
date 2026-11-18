import Link from "next/link";
import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { requireClassViewAccess } from "@/lib/auth";
import { getActivePortalRole } from "@/lib/active-portal-view";
import { hasPermission } from "@/lib/permissions";
import { supabaseAdmin } from "@/lib/supabase/admin";
import PageHeader from "@/components/ui/PageHeader";
import StatCard from "@/components/ui/StatCard";
import SectionCard from "@/components/ui/SectionCard";
import EmptyState from "@/components/ui/EmptyState";
import ToastNotification from "@/components/ui/ToastNotification";
import TeacherClassEducationHub from "@/components/education/TeacherClassEducationHub";
import TeacherClassStudentFocusList from "@/components/education/TeacherClassStudentFocusList";
import { getClassEducationHubSummary } from "@/lib/education/class-hub-summary";

type ClassRoom = {
  id: string;
  name: string;
  academic_year: string;
  meeting_day: string;
  start_time: string;
  end_time: string;
  room: string | null;
  notes: string | null;
};

type Enrollment = {
  student_id: string;
  monthly_fee: number;
  start_date: string;
  courses: {
    name: string;
  } | null;
};

type Student = {
  id: string;
  first_name: string;
  last_name: string;
};

type Payment = {
  student_id: string | null;
  amount: number;
};

type Teacher = {
  id: string;
  display_name: string;
};

type Assignment = {
  class_id: string;
  teacher_id: string;
  assignment_role: "responsible_tdb" | "quran_teacher";
};

type FeeStatus = "paid" | "partial" | "unpaid";

type StudentFeeRow = {
  student: Student;
  courseName: string;
  monthlyFee: number;
  paidAmount: number;
  outstandingAmount: number;
  feeStatus: FeeStatus;
};

type ClassDetailPageProps = {
  params: Promise<{
    id: string;
  }>;
  searchParams: Promise<{
    success?: string;
  }>;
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

function feeStatusLabel(status: FeeStatus, isGerman: boolean) {
  if (status === "paid") {
    return isGerman ? "Bezahlt" : "Ödendi";
  }

  if (status === "partial") {
    return isGerman ? "Teilweise bezahlt" : "Kısmi ödeme";
  }

  return isGerman ? "Offen" : "Açık";
}

function feeStatusClass(status: FeeStatus) {
  if (status === "paid") {
    return "border border-emerald-200 bg-emerald-50 text-emerald-700";
  }

  if (status === "partial") {
    return "border border-amber-200 bg-amber-50 text-amber-700";
  }

  return "border border-red-200 bg-red-50 text-red-700";
}

function formatTeacherList(teachers: string[], isGerman: boolean) {
  return teachers.length > 0
    ? teachers.join(", ")
    : isGerman
      ? "Noch nicht zugewiesen"
      : "Henüz atanmamış";
}

function getClassDetailSuccessMessage(
  success: string | undefined,
  isGerman: boolean,
) {
  const messages: Record<string, string> = {
    "teacher-assigned": isGerman
      ? "Lehrkraft wurde der Klasse erfolgreich zugewiesen."
      : "Öğretmen sınıfa başarıyla atandı.",
    "class-updated": isGerman
      ? "Klassendaten wurden erfolgreich aktualisiert."
      : "Sınıf bilgileri başarıyla güncellendi.",
    "class-restored": isGerman
      ? "Klasse wurde wieder aktiviert."
      : "Sınıf yeniden aktifleştirildi.",
  };

  return success ? messages[success] : null;
}

export default async function ClassDetailPage({
  params,
  searchParams,
}: ClassDetailPageProps) {
  const tFinalAudit = await getTranslations("FinalI18nAudit5");
  const { id } = await params;
  const [currentUser, locale] = await Promise.all([
    requireClassViewAccess(id),
    getLocale(),
  ]);
  const { success } = await searchParams;
  const isGerman = locale === "de";
  const successMessage = getClassDetailSuccessMessage(success, isGerman);
  const viewRole = await getActivePortalRole(currentUser);
  const isAdmin = viewRole === "admin";
  const isTeacher = viewRole === "teacher";
  const canSeeFinance =
    viewRole === "admin" || viewRole === "finance";
  const canTakeAttendance =
    viewRole === "admin" || viewRole === "teacher";
  const canAccessQuranTracking =
    viewRole === "admin" || viewRole === "teacher";
  const canViewResources = hasPermission(
    viewRole,
    "education.resources.view",
  );
  const canViewCampaigns =
    hasPermission(viewRole, "education.campaigns.viewAll") ||
    hasPermission(viewRole, "education.campaigns.viewAssigned");
  const canViewCalendar =
    hasPermission(viewRole, "education.calendar.viewAll") ||
    hasPermission(viewRole, "education.calendar.viewAssigned");

  const quranTrackingUi =
    locale === "de"
      ? {
          open: "Auswendiglernen öffnen",
          overview: "Auswendiglernen & Koran – Übersicht",
          studentDescription:
            "Für Anwesenheit sowie Auswendiglern- und Koranfortschritt sichtbar.",
        }
      : {
          open: "Ezber Takibini Aç",
          overview: "Ezber & Kur’an Özeti",
          studentDescription:
            "Yoklama ile ezber ve Kur’an gelişimi için görüntülenir.",
        };

  const currentMonth = getCurrentMonthStart();

  const paymentsQuery = isTeacher
    ? supabaseAdmin
        .from("payments")
        .select("student_id, amount")
        .eq("id", EMPTY_UUID)
    : supabaseAdmin
        .from("payments")
        .select("student_id, amount")
        .eq("payment_type", "course_fee")
        .eq("status", "posted")
        .eq("for_month", currentMonth);

  const [
    classResponse,
    enrollmentsResponse,
    studentsResponse,
    paymentsResponse,
    teachersResponse,
    assignmentsResponse,
  ] = await Promise.all([
    supabaseAdmin
      .from("classes")
      .select(
        "id, name, academic_year, meeting_day, start_time, end_time, room, notes",
      )
      .eq("id", id)
      .eq("is_active", true)
      .maybeSingle(),

    supabaseAdmin
      .from("enrollments")
      .select("student_id, monthly_fee, start_date, courses(name)")
      .eq("class_id", id)
      .eq("is_active", true),

    supabaseAdmin
      .from("students")
      .select("id, first_name, last_name")
      .eq("is_active", true)
      .order("last_name")
      .order("first_name"),

    paymentsQuery,

    supabaseAdmin
      .from("teachers")
      .select("id, display_name")
      .eq("is_active", true)
      .order("display_name"),

    supabaseAdmin
      .from("class_teacher_assignments")
      .select("class_id, teacher_id, assignment_role")
      .eq("class_id", id)
      .eq("is_active", true),
  ]);

  if (classResponse.error || !classResponse.data) {
    notFound();
  }

  const classRoom = classResponse.data as ClassRoom;

  const databaseError =
    enrollmentsResponse.error ||
    studentsResponse.error ||
    paymentsResponse.error ||
    teachersResponse.error ||
    assignmentsResponse.error;

  if (databaseError) {
    console.error("[Sınıf detay sayfası hatası]", {
      enrollmentsError: enrollmentsResponse.error,
      studentsError: studentsResponse.error,
      paymentsError: paymentsResponse.error,
      teachersError: teachersResponse.error,
      assignmentsError: assignmentsResponse.error,
    });
  }

  const enrollments =
    (enrollmentsResponse.data ?? []) as unknown as Enrollment[];
  const students = (studentsResponse.data ?? []) as Student[];
  const payments = (paymentsResponse.data ?? []) as Payment[];
  const teachers = (teachersResponse.data ?? []) as Teacher[];
  const assignments = (assignmentsResponse.data ?? []) as Assignment[];

  const canViewCurriculum =
    isAdmin ||
    (isTeacher &&
      Boolean(currentUser.teacherId) &&
      assignments.some(
        (assignment) =>
          assignment.teacher_id === currentUser.teacherId &&
          assignment.assignment_role === "responsible_tdb",
      ));
  const canViewYearEndReport =
  isAdmin ||
  (isTeacher &&
    Boolean(currentUser.teacherId) &&
    assignments.some(
      (assignment) =>
        assignment.teacher_id === currentUser.teacherId,
    ));
  const studentById = new Map(
    students.map((student) => [student.id, student]),
  );

  const paymentAmountByStudentId = new Map<string, number>();

  payments.forEach((payment) => {
    if (!payment.student_id) {
      return;
    }

    const previousAmount =
      paymentAmountByStudentId.get(payment.student_id) ?? 0;

    paymentAmountByStudentId.set(
      payment.student_id,
      previousAmount + Number(payment.amount),
    );
  });

  const teacherById = new Map(
    teachers.map((teacher) => [teacher.id, teacher.display_name]),
  );

  const responsibleTeachers = Array.from(
    new Set(
      assignments
        .filter(
          (assignment) => assignment.assignment_role === "responsible_tdb",
        )
        .map((assignment) => teacherById.get(assignment.teacher_id))
        .filter(Boolean) as string[],
    ),
  );

  const quranTeachers = Array.from(
    new Set(
      assignments
        .filter(
          (assignment) => assignment.assignment_role === "quran_teacher",
        )
        .map((assignment) => teacherById.get(assignment.teacher_id))
        .filter(Boolean) as string[],
    ),
  );

  const studentRows: StudentFeeRow[] = enrollments
    .flatMap((enrollment) => {
      const student = studentById.get(enrollment.student_id);

      if (!student) {
        return [];
      }

      const monthlyFee = Number(enrollment.monthly_fee);
      const paidAmount =
        paymentAmountByStudentId.get(enrollment.student_id) ?? 0;
      const outstandingAmount = Math.max(monthlyFee - paidAmount, 0);

      let feeStatus: FeeStatus = "unpaid";

      if (paidAmount >= monthlyFee && monthlyFee > 0) {
        feeStatus = "paid";
      } else if (paidAmount > 0) {
        feeStatus = "partial";
      }

      return [
        {
          student,
          courseName:
            enrollment.courses?.name ??
            (isGerman ? "Keine Kursangabe" : "Kurs bilgisi yok"),
          monthlyFee,
          paidAmount,
          outstandingAmount,
          feeStatus,
        },
      ];
    })
    .sort((first, second) =>
      `${first.student.last_name} ${first.student.first_name}`.localeCompare(
        `${second.student.last_name} ${second.student.first_name}`,
        "tr-TR",
      ),
    );

  const totalExpectedAmount = studentRows.reduce(
    (total, row) => total + row.monthlyFee,
    0,
  );
  const totalPaidAmount = studentRows.reduce(
    (total, row) => total + row.paidAmount,
    0,
  );
  const totalOutstandingAmount = studentRows.reduce(
    (total, row) => total + row.outstandingAmount,
    0,
  );
  const paidStudentCount = studentRows.filter(
    (row) => row.feeStatus === "paid",
  ).length;
  const openStudentCount = studentRows.filter(
    (row) => row.feeStatus !== "paid",
  ).length;

  const educationHubSummary =
    isAdmin || isTeacher
      ? await getClassEducationHubSummary({
          classId: classRoom.id,
          studentIds: studentRows.map((row) => row.student.id),
        })
      : null;

  const summaryCards: SummaryCard[] = canSeeFinance
    ? [
        {
          title: isGerman ? "AKTIVE SCHÜLER" : "AKTİF ÖĞRENCİ",
          value: studentRows.length.toString(),
          description: isGerman
            ? "Aktive Schüler dieser Klasse"
            : "Bu sınıfa kayıtlı aktif öğrenciler",
          tone: "brand",
        },
        {
          title: isGerman ? "ERWARTETE BEITRÄGE" : "BEKLENEN AİDAT",
          value: formatEuro(totalExpectedAmount),
          description: isGerman
            ? `${formatMonthLabel(currentMonth, locale)} gesamt`
            : `${formatMonthLabel(currentMonth, locale)} dönemi toplamı`,
          tone: "blue",
        },
        {
          title: isGerman ? "EINGEGANGEN" : "TAHSİL EDİLEN",
          value: formatEuro(totalPaidAmount),
          description: isGerman
            ? `Vollständig bezahlt: ${paidStudentCount}`
            : `Aidatı tamamlanan öğrenci: ${paidStudentCount}`,
          tone: "emerald",
        },
        {
          title: isGerman ? "OFFENE BEITRÄGE" : "AÇIK AİDAT",
          value: formatEuro(totalOutstandingAmount),
          description: isGerman
            ? `Offen oder teilweise bezahlt: ${openStudentCount}`
            : `Açık veya kısmi ödeme: ${openStudentCount}`,
          tone: totalOutstandingAmount > 0 ? "red" : "emerald",
        },
      ]
    : [
        {
          title: isGerman ? "AKTIVE SCHÜLER" : "AKTİF ÖĞRENCİ",
          value: studentRows.length.toString(),
          description: isGerman
            ? "Aktive Schüler dieser Klasse"
            : "Bu sınıfa kayıtlı aktif öğrenciler",
          tone: "brand",
        },
        {
          title: isGerman ? "ANWESENHEIT" : "YOKLAMA İŞLEMİ",
          value: canTakeAttendance
            ? isGerman
              ? "Bereit"
              : "Hazır"
            : isGerman
              ? "Gesperrt"
              : "Kapalı",
          description: canTakeAttendance
            ? isGerman
              ? "Für diese Klasse kannst du Anwesenheit erfassen und aktualisieren."
              : "Bu sınıf için yoklama alabilir ve güncelleyebilirsin."
            : isGerman
              ? "Du hast für diese Klasse keine Berechtigung zur Anwesenheitserfassung."
              : "Bu sınıf için yoklama yetkin bulunmuyor.",
          tone: canTakeAttendance ? "brand" : "slate",
        },
      ];

  const primaryActionClassName =
    "inline-flex min-h-12 items-center justify-center rounded-xl bg-gradient-to-r from-[#264253] to-[#31596f] px-5 py-2 text-center text-sm font-black text-white shadow-sm shadow-[#264253]/20 transition hover:from-[#1d3542] hover:to-[#264253] hover:shadow-md focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#264253]/20";
  const secondaryActionClassName =
    "inline-flex min-h-12 items-center justify-center rounded-xl border border-slate-300 bg-white px-4 py-2 text-center text-sm font-black text-slate-700 shadow-sm transition hover:border-slate-400 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#264253]/15";
  const brandSoftActionClassName =
    "inline-flex min-h-12 items-center justify-center rounded-xl border border-[#264253]/25 bg-[#edf4f7] px-4 py-2 text-center text-sm font-black text-[#264253] shadow-sm transition hover:border-[#264253]/40 hover:bg-[#dfecef] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#264253]/15";

  const renderSummaryCards = () => (
    <section
      className={`grid gap-4 sm:grid-cols-2 ${
        canSeeFinance ? "xl:grid-cols-4" : "xl:grid-cols-2"
      }`}
    >
      {summaryCards.map((card) => (
        <StatCard
          key={card.title}
          title={card.title}
          value={card.value}
          description={card.description}
          tone={card.tone}
        />
      ))}
    </section>
  );

  return (
    <main className="min-h-screen overflow-x-clip bg-transparent p-4 text-slate-900 sm:p-6 md:p-8">
      <div className="mx-auto max-w-[1320px]">
        <PageHeader
  className="!overflow-visible z-40"
  eyebrow={isGerman ? "KLASSENDETAILS" : "SINIF DETAYI"}
          title={classRoom.name}
          description={`${classRoom.academic_year} · ${formatMeetingDay(
            classRoom.meeting_day,
            isGerman,
          )} ${classRoom.start_time.slice(0, 5)}–${classRoom.end_time.slice(
            0,
            5,
          )}`}
          actions={
  <div className="grid w-full min-w-0 gap-2 sm:grid-cols-2 lg:flex lg:w-auto lg:flex-wrap lg:justify-end">
    {!isTeacher && (
      <Link
        href={`/ogrenciler?classId=${classRoom.id}`}
        className={secondaryActionClassName}
      >
        {isGerman ? "Alle Schüler" : "Tüm Öğrenciler"}
      </Link>
    )}

    {isAdmin && (
      <Link
        href={`/siniflar/${classRoom.id}/duzenle`}
        className={brandSoftActionClassName}
      >
        {isGerman ? "Bearbeiten" : "Düzenle"}
      </Link>
    )}

    {canTakeAttendance && (
      <Link
        href={`/siniflar/${classRoom.id}/yoklama`}
        className={primaryActionClassName}
      >
        {isGerman ? "Anwesenheit" : "Yoklama Al"}
      </Link>
    )}

    {!isTeacher && (
      <div className="flex min-w-0 flex-col gap-2 sm:flex-row sm:items-start">
        {isAdmin && (
          <Link
            href={`/siniflar/${classRoom.id}/arsiv`}
            className="inline-flex h-12 shrink-0 items-center justify-center rounded-xl border border-amber-200 bg-amber-50 px-5 text-center text-sm font-black text-amber-700 transition hover:bg-amber-100 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-amber-500/20"
          >
            {isGerman ? "Klasse archivieren" : "Sınıfı Arşive Al"}
          </Link>
        )}

        <details className="relative z-40 min-w-0 shrink-0">
          <summary
            className={`${secondaryActionClassName} w-full cursor-pointer list-none sm:w-auto`}
          >
            {isGerman ? "Weitere Aktionen" : "Diğer İşlemler"}
          </summary>

          <div className="mt-2 rounded-2xl border border-slate-300 bg-white p-3 shadow-xl lg:absolute lg:right-0 lg:z-50 lg:w-64">
            {isAdmin && (
              <Link
                href={`/siniflar/${classRoom.id}/ogretmen-ata`}
                className="block rounded-xl px-4 py-3 text-sm font-black text-[#264253] transition hover:bg-[#edf4f7] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#264253]/15"
              >
                {isGerman ? "Lehrkraft zuweisen" : "Öğretmen Ata"}
              </Link>
            )}

            <Link
              href={`/ogrenciler?classId=${classRoom.id}&onlyOutstanding=1`}
              className="mt-1 block rounded-xl px-4 py-3 text-sm font-bold text-red-700 transition hover:bg-red-50 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-red-500/15"
            >
              {isGerman
                ? "Offene Beiträge anzeigen"
                : "Açık Aidatları Gör"}
            </Link>
          </div>
        </details>
      </div>
    )}
  </div>
}
        />

        {successMessage && (
          <ToastNotification
            key={success}
            type="success"
            title={successMessage}
            description={
              success === "teacher-assigned"
                ? isGerman
                  ? "Die neue Zuweisung ist jetzt im Bereich Aufgabenverteilung sichtbar."
                  : "Görev dağılımı bölümünde yeni atamayı görebilirsin."
                : success === "class-updated"
                  ? isGerman
                    ? "Programm, Raum und Stammdaten der Klasse wurden aktualisiert."
                    : "Sınıfın program, derslik ve temel bilgileri güncellendi."
                  : success === "class-restored"
                    ? isGerman
                      ? "Die Klasse wurde wieder aktiviert. Schüler- und Lehrkraftzuweisungen können erneut angepasst werden."
                      : "Sınıf yeniden aktif programa alındı. Öğrenci ve öğretmen atamalarını yeniden düzenleyebilirsin."
                    : undefined
            }
          />
        )}

        {databaseError && (
          <div
            role="alert"
            className="mb-6 rounded-2xl border border-red-300 bg-red-50 p-4 text-red-800 shadow-sm"
          >
            <p className="font-bold">
              {isGerman
                ? "Ein Teil der Klassendaten konnte nicht geladen werden."
                : "Sınıf verilerinin bir kısmı alınamadı."}
            </p>
            <p className="mt-1 text-sm leading-6">
              {isGerman
                ? "Bitte prüfe die Fehlermeldung im VS-Code-Terminal."
                : "VS Code terminalindeki hata mesajını kontrol et."}
            </p>
          </div>
        )}

        {!isAdmin && !isTeacher && (
          <div className="mb-8">{renderSummaryCards()}</div>
        )}

        {(isAdmin || isTeacher) && (
          <TeacherClassEducationHub
            locale={locale === "de" ? "de" : "tr"}
            className={classRoom.name}
            classId={classRoom.id}
            canTakeAttendance={canTakeAttendance}
            canViewDiaries={isTeacher}
            canViewCurriculum={canViewCurriculum}
            canAccessQuranTracking={canAccessQuranTracking}
            canViewResources={canViewResources}
            canViewCampaigns={canViewCampaigns}
            canViewCalendar={canViewCalendar}
            summary={
              educationHubSummary ?? {
                nextLesson: {
                  date: null,
                  weekNumber: null,
                  theme: null,
                },
                curriculum: {
                  currentWeekNumber: null,
                  totalWeeks: 0,
                  completedWeeks: 0,
                  preparationStatus: null,
                },
                pendingDiaryReviewCount: 0,
                weeklyAssessment: {
                  status: "no_week",
                  weekId: null,
                  weekNumber: null,
                  studentCount: 0,
                  assessedCount: 0,
                  totalCount: 0,
                  completionPercentage: 0,
                },
                attentionStudentCount: 0,
                attentionStudents: [],
              }
            }
          />
        )}

        <section className="mb-8 grid items-stretch gap-6 xl:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)]">
          <SectionCard
            eyebrow={isGerman ? "KLASSENPROGRAMM" : "SINIF PROGRAMI"}
            title={isGerman ? "Unterrichtsdaten" : "Ders Bilgileri"}
            description={
              isGerman
                ? "Wochenplan, Raum und Bildungsjahr der Klasse."
                : "Sınıfın haftalık programı, dersliği ve akademik dönem bilgileri."
            }
          >
            <dl className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-2xl border border-slate-300 bg-slate-50 p-4">
                <dt className="text-xs font-black tracking-[0.12em] text-slate-500">
                  {isGerman ? "UNTERRICHTSZEIT" : "DERS ZAMANI"}
                </dt>
                <dd className="mt-2 break-words font-bold text-slate-900">
                  {formatMeetingDay(classRoom.meeting_day, isGerman)}{" "}
                  {classRoom.start_time.slice(0, 5)}–
                  {classRoom.end_time.slice(0, 5)}
                </dd>
              </div>

              <div className="rounded-2xl border border-slate-300 bg-slate-50 p-4">
                <dt className="text-xs font-black tracking-[0.12em] text-slate-500">
                  {isGerman ? "BILDUNGSJAHR" : "AKADEMİK YIL"}
                </dt>
                <dd className="mt-2 break-words font-bold text-slate-900">
                  {classRoom.academic_year}
                </dd>
              </div>

              <div className="rounded-2xl border border-slate-300 bg-slate-50 p-4 sm:col-span-2">
                <dt className="text-xs font-black tracking-[0.12em] text-slate-500">
                  {isGerman ? "RAUM" : "DERSLİK"}
                </dt>
                <dd className="mt-2 break-words font-bold text-slate-900">
                  {classRoom.room ??
                    (isGerman ? "Nicht angegeben" : "Belirtilmemiş")}
                </dd>
              </div>

              {classRoom.notes && (
                <div className="rounded-2xl border border-blue-300 bg-blue-50 p-4 sm:col-span-2">
                  <dt className="text-xs font-black tracking-[0.12em] text-blue-700">
                    {isGerman ? "KLASSENNOTIZ" : "SINIF NOTU"}
                  </dt>
                  <dd className="mt-2 whitespace-pre-wrap break-words text-sm leading-7 text-blue-950">
                    {classRoom.notes}
                  </dd>
                </div>
              )}
            </dl>
          </SectionCard>

          <SectionCard
            eyebrow={tFinalAudit("classDetail.teachersEyebrow")}
            title={isGerman ? "Aufgabenverteilung" : "Görev Dağılımı"}
            description={
              isGerman
                ? "Verantwortliche Lehrkräfte und Aufgaben in dieser Klasse."
                : "Sınıfın eğitim sorumluları ve öğretmen görevleri."
            }
            actions={
              isAdmin ? (
                <Link
                  href={`/siniflar/${classRoom.id}/ogretmen-ata`}
                  className={brandSoftActionClassName}
                >
                  {isGerman ? "Lehrkraft zuweisen" : "Öğretmen Ata"}
                </Link>
              ) : null
            }
          >
            <div className="grid gap-4">
              <article className="rounded-2xl border border-[#264253]/25 bg-[#edf4f7] p-4">
                <p className="text-xs font-black tracking-[0.12em] text-[#31596f]">
                  {isGerman
                    ? "VERANTWORTLICH / RELIGIÖSE GRUNDKENNTNISSE"
                    : "SORUMLU / TEMEL DİNİ BİLGİLER"}
                </p>
                <p className="mt-2 break-words font-bold leading-6 text-slate-950">
                  {formatTeacherList(responsibleTeachers, isGerman)}
                </p>
              </article>

              <article className="rounded-2xl border border-emerald-300 bg-emerald-50 p-4">
                <p className="text-xs font-black tracking-[0.12em] text-emerald-700">
                  {isGerman ? "KORANLEHRKRAFT" : "KUR’AN ÖĞRETMENİ"}
                </p>
                <p className="mt-2 break-words font-bold leading-6 text-emerald-950">
                  {formatTeacherList(quranTeachers, isGerman)}
                </p>
              </article>
            </div>
          </SectionCard>
        </section>

        {canViewCurriculum && (
          <SectionCard
            eyebrow={isGerman ? "JAHRESPLAN" : "YILLIK PLAN"}
            title={
              isGerman
                ? "Lehrplan und Fortschritt der Klasse"
                : "Sınıf Müfredatı ve İlerleme"
            }
            description={
              isGerman
                ? "Den Wochenplan zu Glaubenslehre, Sira, Ethik und Gottesdienstlehre verfolgen, abgeschlossene Wochen markieren und den verbleibenden Lehrplan einsehen."
                : "İtikat, Siyer, Ahlak ve İbadet başlıklarından oluşan haftalık planı takip et; tamamlanan haftaları işaretle ve kalan müfredatı gör."
            }
            className="mb-8"
            actions={
              <Link
                href={`/siniflar/${classRoom.id}/mufredat`}
                className={brandSoftActionClassName}
              >
                {isGerman ? "Jahresplan öffnen" : "Yıllık Planı Aç"}
              </Link>
            }
          >
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {(isGerman
                ? ["Glaubenslehre", "Sira", "Ethik", "Gottesdienstlehre"]
                : ["İtikat", "Siyer", "Ahlak", "İbadet"]
              ).map((subject) => (
                <div
                  key={subject}
                  className="rounded-2xl border border-emerald-300 bg-emerald-50 p-4"
                >
                  <p className="text-xs font-black tracking-[0.12em] text-emerald-700">
                    {isGerman ? "HAUPTTHEMENBEREICH" : "ANA DERS ALANI"}
                  </p>
                  <p className="mt-2 font-black text-emerald-950">
                    {subject}
                  </p>
                </div>
              ))}
            </div>
          </SectionCard>
        )}
{canViewYearEndReport && (
  <SectionCard
    eyebrow={isGerman ? "BERICHTE" : "RAPORLAMA"}
    title={
      isGerman
        ? "Jahresbericht der Klasse"
        : "Sınıf Yıl Sonu Raporu"
    }
    description={
      isGerman
        ? "Lehrplanfortschritt, behandelte Themen und Anwesenheit des gesamten Bildungsjahres in einem Bericht zusammenfassen."
        : "Eğitim yılı boyunca müfredat ilerlemesini, işlenen konuları ve yoklama durumunu tek raporda görüntüle."
    }
    className="mb-8"
    actions={
      <Link
        href={`/siniflar/${classRoom.id}/yil-sonu-raporu`}
        className={brandSoftActionClassName}
      >
        {isGerman
          ? "Jahresbericht öffnen"
          : "Yıl Sonu Raporunu Aç"}
      </Link>
    }
  >
    <div className="grid gap-3 sm:grid-cols-3">
      <div className="rounded-2xl border border-[#264253]/20 bg-[#edf4f7] p-4">
        <p className="text-xs font-black tracking-[0.12em] text-[#31596f]">
          {isGerman ? "LEHRPLAN" : "MÜFREDAT"}
        </p>
        <p className="mt-2 text-sm font-bold leading-6 text-slate-700">
          {isGerman
            ? "Abgeschlossene Wochen und behandelte Inhalte."
            : "Tamamlanan haftalar ve işlenen içerikler."}
        </p>
      </div>

      <div className="rounded-2xl border border-blue-200 bg-blue-50 p-4">
        <p className="text-xs font-black tracking-[0.12em] text-blue-700">
          {isGerman ? "ANWESENHEIT" : "YOKLAMA"}
        </p>
        <p className="mt-2 text-sm font-bold leading-6 text-blue-950">
          {isGerman
            ? "Anwesenheit, Verspätung und Fehlzeiten."
            : "Katılım, geç kalma ve devamsızlık özeti."}
        </p>
      </div>

      <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4">
        <p className="text-xs font-black tracking-[0.12em] text-emerald-700">
          {isGerman ? "SCHÜLER" : "ÖĞRENCİLER"}
        </p>
        <p className="mt-2 text-sm font-bold leading-6 text-emerald-950">
          {isGerman
            ? "Anwesenheitsübersicht je Schüler."
            : "Öğrenci bazlı dönem katılım özeti."}
        </p>
      </div>
    </div>
  </SectionCard>
)}
        <SectionCard
          eyebrow={locale === "de" ? "SCHÜLERLISTE" : "ÖĞRENCİ LİSTESİ"}
          title={
            locale === "de"
              ? `Schüler · ${classRoom.name}`
              : `${classRoom.name} Öğrencileri`
          }
          description={
            isTeacher
              ? locale === "de"
                ? "Schüler der Klasse mit direktem Zugang zu Entwicklungspass und Koran-Fortschritt. Finanz- und Kontaktdaten bleiben ausgeblendet."
                : "Sınıftaki öğrenciler; gelişim pasaportu ve Ezber & Kur’an takibine doğrudan erişimle gösterilir. Finans ve veli bilgileri gizli kalır."
              : isGerman
                ? `${formatMonthLabel(
                    currentMonth,
                    locale,
                  )} wird zusammen mit dem Beitragsstatus angezeigt.`
                : `${formatMonthLabel(
                    currentMonth,
                    locale,
                  )} aidat durumuyla birlikte gösterilir.`
          }
          actions={
            canTakeAttendance ? (
              <Link
                href={`/siniflar/${classRoom.id}/yoklama`}
                className={primaryActionClassName}
              >
                {locale === "de" ? "Anwesenheit" : "Yoklama Al"}
              </Link>
            ) : null
          }
        >
          {studentRows.length > 0 ? (
            isTeacher ? (
              <TeacherClassStudentFocusList
                locale={locale === "de" ? "de" : "tr"}
                students={studentRows.map((row) => ({
                  id: row.student.id,
                  firstName: row.student.first_name,
                  lastName: row.student.last_name,
                  programName: row.courseName,
                }))}
              />
            ) : (
              <>
                <div className="grid gap-4 lg:hidden">
                  {studentRows.map((row) => (
                    <article
                      key={row.student.id}
                      className="rounded-2xl border border-slate-300 bg-white p-4 shadow-sm"
                    >
                      <div className="flex min-w-0 flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                        <div className="min-w-0">
                          <Link
                            href={`/ogrenciler/${row.student.id}`}
                            className="break-words text-lg font-black text-[#264253] transition hover:underline"
                          >
                            {row.student.first_name} {row.student.last_name}
                          </Link>
                          <p className="mt-1 break-words text-sm text-slate-500">
                            {row.courseName}
                          </p>
                        </div>

                        <span
                          className={`inline-flex w-fit shrink-0 rounded-full px-3 py-1 text-xs font-bold ${feeStatusClass(
                            row.feeStatus,
                          )}`}
                        >
                          {feeStatusLabel(row.feeStatus, isGerman)}
                        </span>
                      </div>

                      <dl className="mt-4 grid grid-cols-2 gap-3">
                        <div className="rounded-xl border border-slate-300 bg-slate-50 p-3">
                          <dt className="text-xs text-slate-500">
                            {isGerman ? "Monatlicher Beitrag" : "Aylık Aidat"}
                          </dt>
                          <dd className="mt-1 font-black text-slate-900">
                            {formatEuro(row.monthlyFee)}
                          </dd>
                        </div>

                        <div className="rounded-xl border border-emerald-300 bg-emerald-50 p-3">
                          <dt className="text-xs text-emerald-700">
                            {isGerman
                              ? "Diesen Monat bezahlt"
                              : "Bu Ay Ödenen"}
                          </dt>
                          <dd className="mt-1 font-black text-emerald-800">
                            {formatEuro(row.paidAmount)}
                          </dd>
                        </div>

                        <div className="col-span-2 rounded-xl border border-red-300 bg-red-50 p-3">
                          <dt className="text-xs text-red-700">
                            {isGerman ? "Offener Betrag" : "Açık Tutar"}
                          </dt>
                          <dd className="mt-1 font-black text-red-800">
                            {formatEuro(row.outstandingAmount)}
                          </dd>
                        </div>
                      </dl>

                      <div
                        className={`mt-4 grid gap-2 ${
                          canAccessQuranTracking ? "sm:grid-cols-2" : ""
                        }`}
                      >
                        <Link
                          href={`/ogrenciler/${row.student.id}`}
                          className={brandSoftActionClassName}
                        >
                          {isGerman ? "Schülerdetails" : "Öğrenci Detayı"}
                        </Link>

                        {canAccessQuranTracking && (
                          <Link
                            href={`/ogrenciler/${row.student.id}/ezber-kuran`}
                            className="inline-flex min-h-12 w-full items-center justify-center rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-3 text-center text-sm font-black text-emerald-700 transition hover:bg-emerald-100 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-emerald-500/15"
                          >
                            {quranTrackingUi.open}
                          </Link>
                        )}
                      </div>
                    </article>
                  ))}
                </div>

                <div className="hidden overflow-x-auto rounded-2xl border border-slate-300 bg-white lg:block">
                  <table className="w-full min-w-[1000px] border-collapse text-left">
                    <thead className="bg-slate-50">
                      <tr className="border-b border-slate-300 text-sm text-slate-500">
                        <th className="px-4 py-3 font-bold">
                          {isGerman ? "Schüler" : "Öğrenci"}
                        </th>
                        <th className="px-4 py-3 font-bold">
                          {isGerman ? "Bildungsprogramm" : "Eğitim Programı"}
                        </th>
                        <th className="px-4 py-3 font-bold">
                          {isGerman ? "Monatlicher Beitrag" : "Aylık Aidat"}
                        </th>
                        <th className="px-4 py-3 font-bold">
                          {isGerman ? "Diesen Monat bezahlt" : "Bu Ay Ödenen"}
                        </th>
                        <th className="px-4 py-3 font-bold">
                          {isGerman ? "Offener Betrag" : "Açık Tutar"}
                        </th>
                        <th className="px-4 py-3 font-bold">
                          {isGerman ? "Status" : "Durum"}
                        </th>
                        <th className="px-4 py-3 font-bold">
                          {isGerman ? "Aktion" : "İşlem"}
                        </th>
                      </tr>
                    </thead>

                    <tbody>
                      {studentRows.map((row) => (
                        <tr
                          key={row.student.id}
                          className="border-b border-slate-200 transition hover:bg-[#edf4f7]/60 last:border-0"
                        >
                          <td className="px-4 py-4 font-semibold">
                            <Link
                              href={`/ogrenciler/${row.student.id}`}
                              className="font-black text-[#264253] transition hover:underline"
                            >
                              {row.student.first_name} {row.student.last_name}
                            </Link>
                          </td>
                          <td className="px-4 py-4 text-slate-600">
                            {row.courseName}
                          </td>
                          <td className="px-4 py-4 font-bold">
                            {formatEuro(row.monthlyFee)}
                          </td>
                          <td className="px-4 py-4 font-semibold text-emerald-700">
                            {formatEuro(row.paidAmount)}
                          </td>
                          <td className="px-4 py-4 font-semibold text-red-700">
                            {formatEuro(row.outstandingAmount)}
                          </td>
                          <td className="px-4 py-4">
                            <span
                              className={`rounded-full px-3 py-1 text-xs font-bold ${feeStatusClass(
                                row.feeStatus,
                              )}`}
                            >
                              {feeStatusLabel(row.feeStatus, isGerman)}
                            </span>
                          </td>
                          <td className="px-4 py-4">
                            <div className="flex flex-col items-start gap-2">
                              <Link
                                href={`/ogrenciler/${row.student.id}`}
                                className="font-black text-[#264253] hover:underline"
                              >
                                {isGerman ? "Details" : "Detay"}
                              </Link>
                              {canAccessQuranTracking && (
                                <Link
                                  href={`/ogrenciler/${row.student.id}/ezber-kuran`}
                                  className="font-bold text-emerald-700 hover:underline"
                                >
                                  {quranTrackingUi.open}
                                </Link>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )
          ) : (
            <EmptyState
              title={isGerman ? "Keine Schüler gefunden" : "Öğrenci bulunamadı"}
              description={
                isGerman
                  ? "Dieser Klasse wurde noch kein aktiver Schüler zugewiesen."
                  : "Bu sınıfa henüz aktif öğrenci atanmamış."
              }
              action={
                !isTeacher ? (
                  <Link
                    href={`/ogrenciler?classId=${classRoom.id}`}
                    className={secondaryActionClassName}
                  >
                    {isGerman ? "Zur Schülerliste" : "Öğrenci Listesine Git"}
                  </Link>
                ) : undefined
              }
            />
          )}
        </SectionCard>

        {(isAdmin || isTeacher) && (
          <SectionCard
            eyebrow={
              canSeeFinance
                ? isGerman
                  ? "KLASSENFINANZEN"
                  : "SINIF FİNANSI"
                : isGerman
                  ? "KLASSENÜBERSICHT"
                  : "SINIF ÖZETİ"
            }
            title={
              canSeeFinance
                ? isGerman
                  ? "Monatliche Finanzübersicht"
                  : "Aylık Finansal Özet"
                : isGerman
                  ? "Operative Klassenübersicht"
                  : "Operasyonel Sınıf Özeti"
            }
            description={
              canSeeFinance
                ? isGerman
                  ? `${formatMonthLabel(currentMonth, locale)}: Schülerzahl, erwartete Beiträge, Zahlungseingänge und offene Beträge.`
                  : `${formatMonthLabel(currentMonth, locale)} dönemi öğrenci sayısı, beklenen aidat, tahsilat ve açık tutar görünümü.`
                : isGerman
                  ? "Aktive Schüler und Anwesenheitsbereitschaft dieser Klasse auf einen Blick."
                  : "Bu sınıfın aktif öğrenci ve yoklama durumunu tek bakışta gör."
            }
            className="mt-8"
          >
            {renderSummaryCards()}
          </SectionCard>
        )}

        <div className="mt-8 flex justify-end">
          <Link
            href="/siniflar"
            className={`${secondaryActionClassName} w-full sm:w-auto`}
          >
            {isGerman ? "Zur Klassenliste" : "Sınıf Listesine Dön"}
          </Link>
        </div>
      </div>
    </main>
  );
}
