import Link from "next/link";
import { notFound } from "next/navigation";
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
  const currentUser = await requireClassViewAccess(id);
  const { success } = await searchParams;
  const successMessage = getClassDetailSuccessMessage(success);
const isAdmin = currentUser.role === "admin";

  const isTeacher = currentUser.role === "teacher";
  const canSeeFinance =
    currentUser.role === "admin" || currentUser.role === "finance";
  const canTakeAttendance =
    currentUser.role === "admin" || currentUser.role === "teacher";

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
    <main className="min-h-screen bg-slate-100 p-6 text-slate-900 md:p-10">
     
      <div className="mx-auto max-w-[1500px]">
        <PageHeader
          eyebrow="SINIF DETAYI"
          title={classRoom.name}
          description={`${classRoom.academic_year} · ${
            classRoom.meeting_day
          } ${classRoom.start_time.slice(0, 5)}–${classRoom.end_time.slice(
            0,
            5
          )}`}
          actions={
  <div className="flex flex-wrap justify-end gap-2">
    {canTakeAttendance && (
      <Link
        href={`/siniflar/${classRoom.id}/yoklama`}
        className="inline-flex h-11 items-center justify-center rounded-xl bg-violet-600 px-4 text-sm font-bold text-white transition hover:bg-violet-700"
      >
        Yoklama Al
      </Link>
    )}

    {isAdmin && (
      <Link
        href={`/siniflar/${classRoom.id}/ogretmen-ata`}
        className="inline-flex h-11 items-center justify-center rounded-xl bg-emerald-600 px-4 text-sm font-bold text-white transition hover:bg-emerald-700"
      >
        + Öğretmen Ata
      </Link>
    )}

    {!isTeacher && (
      <>
        <Link
          href={`/ogrenciler?classId=${classRoom.id}`}
          className="inline-flex h-11 items-center justify-center rounded-xl bg-sky-600 px-4 text-sm font-bold text-white transition hover:bg-sky-700"
        >
          Tüm Öğrenciler
        </Link>

        <Link
          href={`/ogrenciler?classId=${classRoom.id}&onlyOutstanding=1`}
          className="inline-flex h-11 items-center justify-center rounded-xl bg-red-50 px-4 text-sm font-bold text-red-700 transition hover:bg-red-100"
        >
          Açık Aidatlar
        </Link>
        {isAdmin && (
  <Link
    href={`/siniflar/${classRoom.id}/arsivle`}
    className="inline-flex h-11 items-center justify-center rounded-xl bg-amber-500 px-4 text-sm font-bold text-white transition hover:bg-amber-600"
  >
    Arşive Al
  </Link>
)}
        {isAdmin && (
  <Link
    href={`/siniflar/${classRoom.id}/duzenle`}
    className="inline-flex h-11 items-center justify-center rounded-xl bg-blue-600 px-4 text-sm font-bold text-white transition hover:bg-blue-700"
  >
    Düzenle
  </Link>
)}
      </>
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
          <div className="mb-6 rounded-xl border border-red-200 bg-red-50 p-4 text-red-800">
            <p className="font-bold">Sınıf verilerinin bir kısmı alınamadı.</p>
            <p className="mt-1 text-sm">
              VS Code terminalindeki hata mesajını kontrol et.
            </p>
          </div>
        )}

        <section
          className={`mb-8 grid gap-5 sm:grid-cols-2 ${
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

        <section className="mb-8 grid gap-6 lg:grid-cols-2">
          <SectionCard eyebrow="SINIF PROGRAMI" title="Ders Bilgileri">
            <div className="space-y-4">
              <div>
                <p className="text-sm text-slate-500">Ders Zamanı</p>

                <p className="mt-1 font-bold">
                  {classRoom.meeting_day} {classRoom.start_time.slice(0, 5)}–
                  {classRoom.end_time.slice(0, 5)}
                </p>
              </div>

              <div>
                <p className="text-sm text-slate-500">Akademik Yıl</p>

                <p className="mt-1 font-bold">{classRoom.academic_year}</p>
              </div>

              <div>
                <p className="text-sm text-slate-500">Derslik</p>

                <p className="mt-1 font-bold">
                  {classRoom.room ?? "Belirtilmemiş"}
                </p>
              </div>

              {classRoom.notes && (
                <div>
                  <p className="text-sm text-slate-500">Not</p>

                  <p className="mt-1 whitespace-pre-wrap leading-7 text-slate-700">
                    {classRoom.notes}
                  </p>
                </div>
              )}
            </div>
          </SectionCard>

          <SectionCard eyebrow="ÖĞRETMENLER" title="Görev Dağılımı">
            <div className="space-y-5">
              <div>
                <p className="text-sm text-slate-500">
                  Sorumlu / Temel Dini Bilgiler
                </p>

                <p className="mt-1 font-bold">
                  {formatTeacherList(responsibleTeachers)}
                </p>
              </div>

              <div>
                <p className="text-sm text-slate-500">Kur’an Öğretmeni</p>

                <p className="mt-1 font-bold">
                  {formatTeacherList(quranTeachers)}
                </p>
              </div>
            </div>
          </SectionCard>
        </section>

        <SectionCard
          eyebrow="ÖĞRENCİ LİSTESİ"
          title={`${classRoom.name} Öğrencileri`}
          description={
            isTeacher
              ? "Sınıfta kayıtlı öğrenciler. Öğrenci finans ve veli bilgileri öğretmen ekranında gösterilmez."
              : `${formatMonthLabel(
                  currentMonth
                )} aidat durumuyla birlikte gösterilir.`
          }
          actions={
            canTakeAttendance ? (
              <Link
                href={`/siniflar/${classRoom.id}/yoklama`}
                className="inline-flex h-11 items-center justify-center rounded-xl bg-violet-600 px-4 text-sm font-bold text-white transition hover:bg-violet-700"
              >
                Yoklama Al
              </Link>
            ) : null
          }
        >
          <div className="overflow-x-auto">
            {isTeacher ? (
              <table className="w-full min-w-[650px] border-collapse text-left">
                <thead>
                  <tr className="border-b border-slate-200 text-sm text-slate-500">
                    <th className="pb-3 font-semibold">No</th>
                    <th className="pb-3 font-semibold">Öğrenci</th>
                    <th className="pb-3 font-semibold">İşlem</th>
                  </tr>
                </thead>

                <tbody>
                  {studentRows.length > 0 ? (
                    studentRows.map((row, index) => (
                      <tr
                        key={row.student.id}
                        className="border-b border-slate-100 transition hover:bg-slate-50 last:border-0"
                      >
                        <td className="py-4 text-slate-500">{index + 1}</td>

                        <td className="py-4 font-semibold">
                          {row.student.first_name} {row.student.last_name}
                        </td>

                        <td className="py-4">
                          <Link
                            href={`/siniflar/${classRoom.id}/yoklama`}
                            className="font-semibold text-violet-700 hover:underline"
                          >
                            Yoklamaya Git
                          </Link>
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={3} className="py-8">
                        <EmptyState
                          title="Öğrenci bulunamadı"
                          description="Bu sınıfa henüz aktif öğrenci atanmamış."
                        />
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            ) : (
              <table className="w-full min-w-[1000px] border-collapse text-left">
                <thead>
                  <tr className="border-b border-slate-200 text-sm text-slate-500">
                    <th className="pb-3 font-semibold">Öğrenci</th>
                    <th className="pb-3 font-semibold">Kurs</th>
                    <th className="pb-3 font-semibold">Aylık Aidat</th>
                    <th className="pb-3 font-semibold">Bu Ay Ödenen</th>
                    <th className="pb-3 font-semibold">Açık Tutar</th>
                    <th className="pb-3 font-semibold">Durum</th>
                    <th className="pb-3 font-semibold">İşlem</th>
                  </tr>
                </thead>

                <tbody>
                  {studentRows.length > 0 ? (
                    studentRows.map((row) => (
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
                              row.feeStatus
                            )}`}
                          >
                            {feeStatusLabel(row.feeStatus)}
                          </span>
                        </td>

                        <td className="py-4">
                          <Link
                            href={`/ogrenciler/${row.student.id}`}
                            className="font-semibold text-blue-600 hover:underline"
                          >
                            Detay
                          </Link>
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={7} className="py-8">
                        <EmptyState
                          title="Öğrenci bulunamadı"
                          description="Bu sınıfa henüz aktif öğrenci atanmamış."
                          action={
                            <Link
                              href={`/ogrenciler?classId=${classRoom.id}`}
                              className="inline-flex rounded-xl border border-slate-200 bg-white px-5 py-3 font-bold text-slate-700 transition hover:bg-slate-100"
                            >
                              Öğrenci Listesine Git
                            </Link>
                          }
                        />
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            )}
          </div>
        </SectionCard>
      </div>
    </main>
  );
}