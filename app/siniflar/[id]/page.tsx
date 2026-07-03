import Link from "next/link";
import { notFound } from "next/navigation";
import { requireClassViewAccess } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { requireClassAttendanceAccess } from "@/lib/auth";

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

export default async function ClassDetailPage({
  params,
}: ClassDetailPageProps) {
  const { id } = await params;
  await requireClassAttendanceAccess(id);

  const currentUser = await requireClassViewAccess(id);

  const isTeacher = currentUser.role === "teacher";
  const canSeeFinance = currentUser.role === "admin" || currentUser.role === "finance";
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

  return (
    <main className="min-h-screen bg-slate-100 p-6 text-slate-900 md:p-10">
      <div className="mx-auto max-w-7xl">
        <header className="mb-8 flex flex-col gap-5 rounded-2xl bg-white p-6 shadow-sm md:flex-row md:items-center md:justify-between">
          <div>
            <Link
              href="/siniflar"
              className="text-sm font-semibold text-blue-600 hover:underline"
            >
              ← Sınıflara dön
            </Link>

            <p className="mt-5 text-sm font-bold tracking-widest text-violet-600">
              SINIF DETAYI
            </p>

            <h1 className="mt-2 text-3xl font-bold">{classRoom.name}</h1>

            <p className="mt-2 text-slate-500">
              {classRoom.academic_year} · {classRoom.meeting_day}{" "}
              {classRoom.start_time.slice(0, 5)}–
              {classRoom.end_time.slice(0, 5)}
            </p>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row">
            {canTakeAttendance && (
              <Link
                href={`/siniflar/${classRoom.id}/yoklama`}
                className="rounded-xl bg-violet-600 px-5 py-3 text-center font-semibold text-white transition hover:bg-violet-700"
              >
                Yoklama Al
              </Link>
            )}

            {!isTeacher && (
              <>
                <Link
                  href={`/ogrenciler?classId=${classRoom.id}`}
                  className="rounded-xl border border-slate-200 px-5 py-3 text-center font-semibold text-slate-700 transition hover:bg-slate-50"
                >
                  Tüm Öğrenciler
                </Link>

                <Link
                  href={`/ogrenciler?classId=${classRoom.id}&onlyOutstanding=1`}
                  className="rounded-xl bg-red-50 px-5 py-3 text-center font-semibold text-red-700 transition hover:bg-red-100"
                >
                  Açık Aidatlar
                </Link>
              </>
            )}
          </div>
        </header>

        {databaseError && (
          <div className="mb-6 rounded-xl border border-red-200 bg-red-50 p-4 text-red-800">
            <p className="font-bold">Sınıf verilerinin bir kısmı alınamadı.</p>
            <p className="mt-1 text-sm">
              VS Code terminalindeki hata mesajını kontrol et.
            </p>
          </div>
        )}

        {canSeeFinance ? (
          <section className="mb-8 grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
            <article className="rounded-2xl bg-white p-5 shadow-sm">
              <p className="text-sm font-medium text-slate-500">
                Aktif Öğrenci
              </p>

              <p className="mt-3 text-3xl font-bold">{studentRows.length}</p>

              <p className="mt-2 text-sm text-slate-400">
                Bu sınıfa kayıtlı öğrenciler
              </p>
            </article>

            <article className="rounded-2xl bg-white p-5 shadow-sm">
              <p className="text-sm font-medium text-slate-500">
                {formatMonthLabel(currentMonth)} Beklenen
              </p>

              <p className="mt-3 text-3xl font-bold text-blue-700">
                {formatEuro(totalExpectedAmount)}
              </p>

              <p className="mt-2 text-sm text-slate-400">
                Öğrencilerin aylık aidat toplamı
              </p>
            </article>

            <article className="rounded-2xl bg-white p-5 shadow-sm">
              <p className="text-sm font-medium text-slate-500">
                Bu Ay Tahsil Edilen
              </p>

              <p className="mt-3 text-3xl font-bold text-green-700">
                {formatEuro(totalPaidAmount)}
              </p>

              <p className="mt-2 text-sm text-slate-400">
                Aidatı tamamlanan öğrenci: {paidStudentCount}
              </p>
            </article>

            <article className="rounded-2xl bg-white p-5 shadow-sm">
              <p className="text-sm font-medium text-slate-500">
                Açık Aidat
              </p>

              <p className="mt-3 text-3xl font-bold text-red-700">
                {formatEuro(totalOutstandingAmount)}
              </p>

              <p className="mt-2 text-sm text-slate-400">
                Açık veya kısmi ödeme: {openStudentCount}
              </p>
            </article>
          </section>
        ) : (
          <section className="mb-8 grid gap-5 sm:grid-cols-2">
            <article className="rounded-2xl bg-white p-5 shadow-sm">
              <p className="text-sm font-medium text-slate-500">
                Aktif Öğrenci
              </p>

              <p className="mt-3 text-3xl font-bold">{studentRows.length}</p>

              <p className="mt-2 text-sm text-slate-400">
                Bu sınıfa kayıtlı öğrenciler
              </p>
            </article>

            <article className="rounded-2xl bg-white p-5 shadow-sm">
              <p className="text-sm font-medium text-slate-500">
                Yoklama İşlemi
              </p>

              <p className="mt-3 text-xl font-bold text-violet-700">
                Hazır
              </p>

              <p className="mt-2 text-sm text-slate-400">
                Bu sınıf için yoklama alabilir ve güncelleyebilirsin.
              </p>
            </article>
          </section>
        )}

        <section className="mb-8 grid gap-5 lg:grid-cols-2">
          <article className="rounded-2xl bg-white p-6 shadow-sm">
            <p className="text-sm font-bold tracking-widest text-violet-600">
              SINIF PROGRAMI
            </p>

            <h2 className="mt-2 text-2xl font-bold">Ders Bilgileri</h2>

            <div className="mt-5 space-y-4">
              <div>
                <p className="text-sm text-slate-500">Ders Zamanı</p>

                <p className="mt-1 font-bold">
                  {classRoom.meeting_day} {classRoom.start_time.slice(0, 5)}–
                  {classRoom.end_time.slice(0, 5)}
                </p>
              </div>

              {classRoom.room && (
                <div>
                  <p className="text-sm text-slate-500">Derslik</p>

                  <p className="mt-1 font-bold">{classRoom.room}</p>
                </div>
              )}

              {classRoom.notes && (
                <div>
                  <p className="text-sm text-slate-500">Not</p>

                  <p className="mt-1 whitespace-pre-wrap text-slate-700">
                    {classRoom.notes}
                  </p>
                </div>
              )}
            </div>
          </article>

          <article className="rounded-2xl bg-white p-6 shadow-sm">
            <p className="text-sm font-bold tracking-widest text-emerald-600">
              ÖĞRETMENLER
            </p>

            <h2 className="mt-2 text-2xl font-bold">Görev Dağılımı</h2>

            <div className="mt-5 space-y-5">
              <div>
                <p className="text-sm text-slate-500">
                  Sorumlu / Temel Dini Bilgiler
                </p>

                <p className="mt-1 font-bold">
                  {responsibleTeachers.length > 0
                    ? responsibleTeachers.join(", ")
                    : "Henüz atanmamış"}
                </p>
              </div>

              <div>
                <p className="text-sm text-slate-500">Kur’an Öğretmeni</p>

                <p className="mt-1 font-bold">
                  {quranTeachers.length > 0
                    ? quranTeachers.join(", ")
                    : "Henüz atanmamış"}
                </p>
              </div>
            </div>
          </article>
        </section>

        <section className="rounded-2xl bg-white p-6 shadow-sm">
          <div className="mb-6">
            <p className="text-sm font-bold tracking-widest text-blue-600">
              ÖĞRENCİ LİSTESİ
            </p>

            <h2 className="mt-2 text-2xl font-bold">
              {classRoom.name} Öğrencileri
            </h2>

            <p className="mt-2 text-sm text-slate-500">
              {isTeacher
                ? "Sınıfta kayıtlı öğrenciler. Öğrenci finans ve veli bilgileri öğretmen ekranında gösterilmez."
                : `${formatMonthLabel(
                    currentMonth
                  )} aidat durumuyla birlikte gösterilir.`}
            </p>
          </div>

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
                        className="border-b border-slate-100 last:border-0"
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
                      <td
                        colSpan={3}
                        className="py-10 text-center text-slate-500"
                      >
                        Bu sınıfa henüz öğrenci atanmamış.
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
                        className="border-b border-slate-100 last:border-0"
                      >
                        <td className="py-4 font-semibold">
                          {row.student.first_name} {row.student.last_name}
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
                      <td
                        colSpan={7}
                        className="py-10 text-center text-slate-500"
                      >
                        Bu sınıfa henüz öğrenci atanmamış.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            )}
          </div>
        </section>
      </div>
    </main>
  );
}