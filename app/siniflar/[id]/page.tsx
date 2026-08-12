import Link from "next/link";
import { notFound } from "next/navigation";
import { getLocale } from "next-intl/server";
import { requireClassViewAccess } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";
import PageHeader from "@/components/ui/PageHeader";
import StatCard from "@/components/ui/StatCard";
import SectionCard from "@/components/ui/SectionCard";
import EmptyState from "@/components/ui/EmptyState";
import ToastNotification from "@/components/ui/ToastNotification";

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

function formatMonthLabel(dateValue: string) {
  const [year, month] = dateValue.split("-");

  return new Intl.DateTimeFormat("tr-TR", {
    month: "long",
    year: "numeric",
  }).format(new Date(Number(year), Number(month) - 1, 1));
}

function feeStatusLabel(status: FeeStatus) {
  if (status === "paid") {
    return "Ödendi";
  }

  if (status === "partial") {
    return "Kısmi ödeme";
  }

  return "Açık";
}

function feeStatusClass(status: FeeStatus) {
  if (status === "paid") {
    return "bg-green-100 text-green-700";
  }

  if (status === "partial") {
    return "bg-amber-100 text-amber-700";
  }

  return "bg-red-100 text-red-700";
}

function formatTeacherList(teachers: string[]) {
  return teachers.length > 0 ? teachers.join(", ") : "Henüz atanmamış";
}
function getClassDetailSuccessMessage(success?: string) {
  const messages: Record<string, string> = {
    "teacher-assigned": "Öğretmen sınıfa başarıyla atandı.",
    "class-updated": "Sınıf bilgileri başarıyla güncellendi.",
    "class-restored": "Sınıf yeniden aktifleştirildi.",
  };

  return success ? messages[success] : null;
}

export default async function ClassDetailPage({
  params,
  searchParams,
}: ClassDetailPageProps) {
  const { id } = await params;
  const [currentUser, locale] = await Promise.all([
    requireClassViewAccess(id),
    getLocale(),
  ]);
  const { success } = await searchParams;
  const successMessage = getClassDetailSuccessMessage(success);
  const isAdmin = currentUser.role === "admin";

  const isTeacher = currentUser.role === "teacher";
  const canSeeFinance =
    currentUser.role === "admin" || currentUser.role === "finance";
  const canTakeAttendance =
    currentUser.role === "admin" || currentUser.role === "teacher";
  const canAccessQuranTracking =
    currentUser.role === "admin" || currentUser.role === "teacher";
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
        "id, name, academic_year, meeting_day, start_time, end_time, room, notes"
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

  const studentById = new Map(
    students.map((student) => [student.id, student])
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
      previousAmount + Number(payment.amount)
    );
  });

  const teacherById = new Map(
    teachers.map((teacher) => [teacher.id, teacher.display_name])
  );

  const responsibleTeachers = Array.from(
    new Set(
      assignments
        .filter(
          (assignment) => assignment.assignment_role === "responsible_tdb"
        )
        .map((assignment) => teacherById.get(assignment.teacher_id))
        .filter(Boolean) as string[]
    )
  );

  const quranTeachers = Array.from(
    new Set(
      assignments
        .filter(
          (assignment) => assignment.assignment_role === "quran_teacher"
        )
        .map((assignment) => teacherById.get(assignment.teacher_id))
        .filter(Boolean) as string[]
    )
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
          courseName: enrollment.courses?.name ?? "Kurs bilgisi yok",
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
        "tr-TR"
      )
    );

  const totalExpectedAmount = studentRows.reduce(
    (total, row) => total + row.monthlyFee,
    0
  );

  const totalPaidAmount = studentRows.reduce(
    (total, row) => total + row.paidAmount,
    0
  );

  const totalOutstandingAmount = studentRows.reduce(
    (total, row) => total + row.outstandingAmount,
    0
  );

  const paidStudentCount = studentRows.filter(
    (row) => row.feeStatus === "paid"
  ).length;

  const openStudentCount = studentRows.filter(
    (row) => row.feeStatus !== "paid"
  ).length;

  const summaryCards: SummaryCard[] = canSeeFinance
    ? [
        {
          title: "AKTİF ÖĞRENCİ",
          value: studentRows.length.toString(),
          description: "Bu sınıfa kayıtlı aktif öğrenciler",
          tone: "brand",
        },
        {
          title: "BEKLENEN AİDAT",
          value: formatEuro(totalExpectedAmount),
          description: `${formatMonthLabel(currentMonth)} dönemi toplamı`,
          tone: "blue",
        },
        {
          title: "TAHSİL EDİLEN",
          value: formatEuro(totalPaidAmount),
          description: `Aidatı tamamlanan öğrenci: ${paidStudentCount}`,
          tone: "emerald",
        },
        {
          title: "AÇIK AİDAT",
          value: formatEuro(totalOutstandingAmount),
          description: `Açık veya kısmi ödeme: ${openStudentCount}`,
          tone: totalOutstandingAmount > 0 ? "red" : "emerald",
        },
      ]
    : [
        {
          title: "AKTİF ÖĞRENCİ",
          value: studentRows.length.toString(),
          description: "Bu sınıfa kayıtlı aktif öğrenciler",
          tone: "brand",
        },
        {
          title: "YOKLAMA İŞLEMİ",
          value: canTakeAttendance ? "Hazır" : "Kapalı",
          description: canTakeAttendance
            ? "Bu sınıf için yoklama alabilir ve güncelleyebilirsin."
            : "Bu sınıf için yoklama yetkin bulunmuyor.",
          tone: canTakeAttendance ? "violet" : "slate",
        },
      ];

  return (
    <main className="min-h-screen overflow-x-clip bg-slate-100 p-4 text-slate-900 sm:p-6 md:p-8 lg:p-10">
      <div className="mx-auto max-w-[1500px]">
        <PageHeader
          eyebrow="SINIF DETAYI"
          title={classRoom.name}
          description={`${classRoom.academic_year} · ${
            classRoom.meeting_day
          } ${classRoom.start_time.slice(0, 5)}–${classRoom.end_time.slice(
            0,
            5,
          )}`}
          actions={
            <div className="grid w-full min-w-0 gap-2 sm:grid-cols-2 lg:flex lg:w-auto lg:flex-wrap lg:justify-end">
              {canTakeAttendance && (
                <Link
                  href={`/siniflar/${classRoom.id}/yoklama`}
                  className="inline-flex min-h-11 items-center justify-center rounded-xl bg-violet-600 px-4 py-3 text-center text-sm font-bold text-white transition hover:bg-violet-700"
                >
                  Yoklama Al
                </Link>
              )}

              {canViewCurriculum && (
                <Link
                  href={`/siniflar/${classRoom.id}/mufredat`}
                  className="inline-flex min-h-11 items-center justify-center rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-center text-sm font-bold text-emerald-700 transition hover:bg-emerald-100"
                >
                  Yıllık Plan
                </Link>
              )}

              {canAccessQuranTracking && (
                <Link
                  href={`/siniflar/${classRoom.id}/ezber-kuran`}
                  className="inline-flex min-h-11 items-center justify-center rounded-xl border border-teal-200 bg-teal-50 px-4 py-3 text-center text-sm font-bold text-teal-700 transition hover:bg-teal-100"
                >
                  {quranTrackingUi.overview}
                </Link>
              )}

              {!isTeacher && (
                <Link
                  href={`/ogrenciler?classId=${classRoom.id}`}
                  className="inline-flex min-h-11 items-center justify-center rounded-xl border border-sky-200 bg-sky-50 px-4 py-3 text-center text-sm font-bold text-sky-700 transition hover:bg-sky-100"
                >
                  Tüm Öğrenciler
                </Link>
              )}

              {isAdmin && (
                <Link
                  href={`/siniflar/${classRoom.id}/duzenle`}
                  className="inline-flex min-h-11 items-center justify-center rounded-xl bg-blue-600 px-4 py-3 text-center text-sm font-bold text-white transition hover:bg-blue-700"
                >
                  Düzenle
                </Link>
              )}

              {!isTeacher && (
                <details className="relative min-w-0">
                  <summary className="inline-flex min-h-11 w-full cursor-pointer list-none items-center justify-center rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-bold text-slate-700 transition hover:bg-slate-50 lg:w-auto">
                    Diğer İşlemler
                  </summary>

                  <div className="mt-2 rounded-2xl border border-slate-200 bg-white p-3 shadow-lg lg:w-64">
                    {isAdmin && (
                      <Link
                        href={`/siniflar/${classRoom.id}/ogretmen-ata`}
                        className="block rounded-xl px-4 py-3 text-sm font-bold text-emerald-700 transition hover:bg-emerald-50"
                      >
                        Öğretmen Ata
                      </Link>
                    )}

                    <Link
                      href={`/ogrenciler?classId=${classRoom.id}&onlyOutstanding=1`}
                      className="mt-1 block rounded-xl px-4 py-3 text-sm font-bold text-red-700 transition hover:bg-red-50"
                    >
                      Açık Aidatları Gör
                    </Link>

                    {isAdmin && (
                      <Link
                        href={`/siniflar/${classRoom.id}/arsivle`}
                        className="mt-1 block rounded-xl px-4 py-3 text-sm font-bold text-amber-700 transition hover:bg-amber-50"
                      >
                        Sınıfı Arşive Al
                      </Link>
                    )}
                  </div>
                </details>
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
                ? "Görev dağılımı bölümünde yeni atamayı görebilirsin."
                : success === "class-updated"
                  ? "Sınıfın program, derslik ve temel bilgileri güncellendi."
                  : success === "class-restored"
                    ? "Sınıf yeniden aktif programa alındı. Öğrenci ve öğretmen atamalarını yeniden düzenleyebilirsin."
                    : undefined
            }
          />
        )}

        {databaseError && (
          <div
            role="alert"
            className="mb-6 rounded-2xl border border-red-200 bg-red-50 p-4 text-red-800"
          >
            <p className="font-bold">Sınıf verilerinin bir kısmı alınamadı.</p>
            <p className="mt-1 text-sm leading-6">
              VS Code terminalindeki hata mesajını kontrol et.
            </p>
          </div>
        )}

        <section
          className={`mb-8 grid gap-4 sm:grid-cols-2 ${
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

        <section className="mb-8 grid gap-6 xl:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)]">
          <SectionCard
            eyebrow="SINIF PROGRAMI"
            title="Ders Bilgileri"
            description="Sınıfın haftalık programı, dersliği ve akademik dönem bilgileri."
          >
            <dl className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                <dt className="text-xs font-black tracking-[0.12em] text-slate-400">
                  DERS ZAMANI
                </dt>
                <dd className="mt-2 break-words font-bold text-slate-900">
                  {classRoom.meeting_day} {classRoom.start_time.slice(0, 5)}–
                  {classRoom.end_time.slice(0, 5)}
                </dd>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                <dt className="text-xs font-black tracking-[0.12em] text-slate-400">
                  AKADEMİK YIL
                </dt>
                <dd className="mt-2 break-words font-bold text-slate-900">
                  {classRoom.academic_year}
                </dd>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 sm:col-span-2">
                <dt className="text-xs font-black tracking-[0.12em] text-slate-400">
                  DERSLİK
                </dt>
                <dd className="mt-2 break-words font-bold text-slate-900">
                  {classRoom.room ?? "Belirtilmemiş"}
                </dd>
              </div>

              {classRoom.notes && (
                <div className="rounded-2xl border border-blue-200 bg-blue-50 p-4 sm:col-span-2">
                  <dt className="text-xs font-black tracking-[0.12em] text-blue-700">
                    SINIF NOTU
                  </dt>
                  <dd className="mt-2 whitespace-pre-wrap break-words text-sm leading-7 text-blue-950">
                    {classRoom.notes}
                  </dd>
                </div>
              )}
            </dl>
          </SectionCard>

          <SectionCard
            eyebrow="ÖĞRETMENLER"
            title="Görev Dağılımı"
            description="Sınıfın eğitim sorumluları ve öğretmen görevleri."
            actions={
              isAdmin ? (
                <Link
                  href={`/siniflar/${classRoom.id}/ogretmen-ata`}
                  className="inline-flex min-h-11 items-center justify-center rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-bold text-emerald-700 transition hover:bg-emerald-100"
                >
                  Öğretmen Ata
                </Link>
              ) : null
            }
          >
            <div className="grid gap-4">
              <article className="rounded-2xl border border-violet-200 bg-violet-50 p-4">
                <p className="text-xs font-black tracking-[0.12em] text-violet-700">
                  SORUMLU / TEMEL DİNİ BİLGİLER
                </p>
                <p className="mt-2 break-words font-bold leading-6 text-violet-950">
                  {formatTeacherList(responsibleTeachers)}
                </p>
              </article>

              <article className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4">
                <p className="text-xs font-black tracking-[0.12em] text-emerald-700">
                  KUR’AN ÖĞRETMENİ
                </p>
                <p className="mt-2 break-words font-bold leading-6 text-emerald-950">
                  {formatTeacherList(quranTeachers)}
                </p>
              </article>
            </div>
          </SectionCard>
        </section>

        {canViewCurriculum && (
          <SectionCard
            eyebrow="YILLIK PLAN"
            title="Sınıf Müfredatı ve İlerleme"
            description="İtikat, Siyer, Ahlak ve İbadet başlıklarından oluşan haftalık planı takip et; tamamlanan haftaları işaretle ve kalan müfredatı gör."
            className="mb-8"
            actions={
              <Link
                href={`/siniflar/${classRoom.id}/mufredat`}
                className="inline-flex min-h-11 items-center justify-center rounded-xl bg-emerald-600 px-5 py-3 text-sm font-bold text-white transition hover:bg-emerald-700"
              >
                Yıllık Planı Aç
              </Link>
            }
          >
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {["İtikat", "Siyer", "Ahlak", "İbadet"].map((subject) => (
                <div
                  key={subject}
                  className="rounded-2xl border border-emerald-100 bg-emerald-50 p-4"
                >
                  <p className="text-xs font-black tracking-[0.12em] text-emerald-700">
                    ANA DERS ALANI
                  </p>
                  <p className="mt-2 font-black text-emerald-950">
                    {subject}
                  </p>
                </div>
              ))}
            </div>
          </SectionCard>
        )}

        <SectionCard
          eyebrow="ÖĞRENCİ LİSTESİ"
          title={`${classRoom.name} Öğrencileri`}
          description={
            isTeacher
              ? "Sınıfta kayıtlı öğrenciler. Öğrenci finans ve veli bilgileri öğretmen ekranında gösterilmez."
              : `${formatMonthLabel(
                  currentMonth,
                )} aidat durumuyla birlikte gösterilir.`
          }
          actions={
            canTakeAttendance ? (
              <Link
                href={`/siniflar/${classRoom.id}/yoklama`}
                className="inline-flex min-h-11 items-center justify-center rounded-xl bg-violet-600 px-4 py-3 text-sm font-bold text-white transition hover:bg-violet-700"
              >
                Yoklama Al
              </Link>
            ) : null
          }
        >
          {studentRows.length > 0 ? (
            isTeacher ? (
              <>
                <div className="grid gap-3 md:hidden">
                  {studentRows.map((row, index) => (
                    <article
                      key={row.student.id}
                      className="rounded-2xl border border-slate-200 bg-white p-4"
                    >
                      <div className="flex min-w-0 items-start gap-3">
                        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-violet-100 text-sm font-black text-violet-700">
                          {index + 1}
                        </span>

                        <div className="min-w-0 flex-1">
                          <p className="break-words font-black text-slate-950">
                            {row.student.first_name} {row.student.last_name}
                          </p>
                          <p className="mt-1 text-xs leading-5 text-slate-500">
                            {quranTrackingUi.studentDescription}
                          </p>
                        </div>
                      </div>

                      <div className="mt-4 grid gap-2 sm:grid-cols-2">
                        <Link
                          href={`/siniflar/${classRoom.id}/yoklama`}
                          className="inline-flex min-h-11 w-full items-center justify-center rounded-xl border border-violet-200 bg-violet-50 px-4 py-3 text-center text-sm font-bold text-violet-700 transition hover:bg-violet-100"
                        >
                          Yoklamaya Git
                        </Link>

                        <Link
                          href={`/ogrenciler/${row.student.id}/ezber-kuran`}
                          className="inline-flex min-h-11 w-full items-center justify-center rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-center text-sm font-bold text-emerald-700 transition hover:bg-emerald-100"
                        >
                          {quranTrackingUi.open}
                        </Link>
                      </div>
                    </article>
                  ))}
                </div>

                <div className="hidden overflow-x-auto md:block">
                  <table className="w-full min-w-[650px] border-collapse text-left">
                    <thead>
                      <tr className="border-b border-slate-200 text-sm text-slate-500">
                        <th className="pb-3 font-semibold">No</th>
                        <th className="pb-3 font-semibold">Öğrenci</th>
                        <th className="pb-3 font-semibold">İşlem</th>
                      </tr>
                    </thead>

                    <tbody>
                      {studentRows.map((row, index) => (
                        <tr
                          key={row.student.id}
                          className="border-b border-slate-100 transition hover:bg-slate-50 last:border-0"
                        >
                          <td className="py-4 text-slate-500">{index + 1}</td>
                          <td className="py-4 font-semibold">
                            {row.student.first_name} {row.student.last_name}
                          </td>
                          <td className="py-4">
                            <div className="flex flex-wrap gap-x-4 gap-y-2">
                              <Link
                                href={`/siniflar/${classRoom.id}/yoklama`}
                                className="font-semibold text-violet-700 hover:underline"
                              >
                                Yoklamaya Git
                              </Link>
                              <Link
                                href={`/ogrenciler/${row.student.id}/ezber-kuran`}
                                className="font-semibold text-emerald-700 hover:underline"
                              >
                                {quranTrackingUi.open}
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
              <>
                <div className="grid gap-4 lg:hidden">
                  {studentRows.map((row) => (
                    <article
                      key={row.student.id}
                      className="rounded-2xl border border-slate-200 bg-white p-4"
                    >
                      <div className="flex min-w-0 flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                        <div className="min-w-0">
                          <Link
                            href={`/ogrenciler/${row.student.id}`}
                            className="break-words text-lg font-black text-slate-950 transition hover:text-blue-700 hover:underline"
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
                          {feeStatusLabel(row.feeStatus)}
                        </span>
                      </div>

                      <dl className="mt-4 grid grid-cols-2 gap-3">
                        <div className="rounded-xl bg-slate-50 p-3">
                          <dt className="text-xs text-slate-500">
                            Aylık Aidat
                          </dt>
                          <dd className="mt-1 font-black text-slate-900">
                            {formatEuro(row.monthlyFee)}
                          </dd>
                        </div>

                        <div className="rounded-xl bg-emerald-50 p-3">
                          <dt className="text-xs text-emerald-700">
                            Bu Ay Ödenen
                          </dt>
                          <dd className="mt-1 font-black text-emerald-800">
                            {formatEuro(row.paidAmount)}
                          </dd>
                        </div>

                        <div className="col-span-2 rounded-xl bg-red-50 p-3">
                          <dt className="text-xs text-red-700">Açık Tutar</dt>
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
                          className="inline-flex min-h-11 w-full items-center justify-center rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 text-center text-sm font-bold text-blue-700 transition hover:bg-blue-100"
                        >
                          Öğrenci Detayı
                        </Link>

                        {canAccessQuranTracking && (
                          <Link
                            href={`/ogrenciler/${row.student.id}/ezber-kuran`}
                            className="inline-flex min-h-11 w-full items-center justify-center rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-center text-sm font-bold text-emerald-700 transition hover:bg-emerald-100"
                          >
                            {quranTrackingUi.open}
                          </Link>
                        )}
                      </div>
                    </article>
                  ))}
                </div>

                <div className="hidden overflow-x-auto lg:block">
                  <table className="w-full min-w-[1000px] border-collapse text-left">
                    <thead>
                      <tr className="border-b border-slate-200 text-sm text-slate-500">
                        <th className="pb-3 font-semibold">Öğrenci</th>
                        <th className="pb-3 font-semibold">Eğitim Programı</th>
                        <th className="pb-3 font-semibold">Aylık Aidat</th>
                        <th className="pb-3 font-semibold">Bu Ay Ödenen</th>
                        <th className="pb-3 font-semibold">Açık Tutar</th>
                        <th className="pb-3 font-semibold">Durum</th>
                        <th className="pb-3 font-semibold">İşlem</th>
                      </tr>
                    </thead>

                    <tbody>
                      {studentRows.map((row) => (
                        <tr
                          key={row.student.id}
                          className="border-b border-slate-100 transition hover:bg-slate-50 last:border-0"
                        >
                          <td className="py-4 font-semibold">
                            <Link
                              href={`/ogrenciler/${row.student.id}`}
                              className="text-slate-900 transition hover:text-blue-600 hover:underline"
                            >
                              {row.student.first_name} {row.student.last_name}
                            </Link>
                          </td>
                          <td className="py-4 text-slate-600">
                            {row.courseName}
                          </td>
                          <td className="py-4 font-bold">
                            {formatEuro(row.monthlyFee)}
                          </td>
                          <td className="py-4 font-semibold text-green-700">
                            {formatEuro(row.paidAmount)}
                          </td>
                          <td className="py-4 font-semibold text-red-700">
                            {formatEuro(row.outstandingAmount)}
                          </td>
                          <td className="py-4">
                            <span
                              className={`rounded-full px-3 py-1 text-xs font-bold ${feeStatusClass(
                                row.feeStatus,
                              )}`}
                            >
                              {feeStatusLabel(row.feeStatus)}
                            </span>
                          </td>
                          <td className="py-4">
                            <div className="flex flex-col items-start gap-2">
                              <Link
                                href={`/ogrenciler/${row.student.id}`}
                                className="font-semibold text-blue-600 hover:underline"
                              >
                                Detay
                              </Link>
                              {canAccessQuranTracking && (
                                <Link
                                  href={`/ogrenciler/${row.student.id}/ezber-kuran`}
                                  className="font-semibold text-emerald-700 hover:underline"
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
              title="Öğrenci bulunamadı"
              description="Bu sınıfa henüz aktif öğrenci atanmamış."
              action={
                !isTeacher ? (
                  <Link
                    href={`/ogrenciler?classId=${classRoom.id}`}
                    className="inline-flex min-h-11 items-center justify-center rounded-xl border border-slate-200 bg-white px-5 py-3 font-bold text-slate-700 transition hover:bg-slate-100"
                  >
                    Öğrenci Listesine Git
                  </Link>
                ) : undefined
              }
            />
          )}
        </SectionCard>

        <div className="mt-8 flex justify-end">
          <Link
            href="/siniflar"
            className="inline-flex min-h-11 w-full items-center justify-center rounded-xl bg-slate-800 px-5 py-3 text-sm font-bold text-white transition hover:bg-slate-900 sm:w-auto"
          >
            Sınıf Listesine Dön
          </Link>
        </div>
      </div>
    </main>
  );
}