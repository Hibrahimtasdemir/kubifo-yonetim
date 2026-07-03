import Link from "next/link";
import { redirect } from "next/navigation";
import { requireAnyRole } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";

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

function formatTeacherList(teachers: string[]) {
  return teachers.length > 0 ? teachers.join(", ") : "Henüz atanmamış";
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

export default async function ClassesPage() {
  const currentUser = await requireAnyRole("admin", "finance", "teacher");

  const isTeacher = currentUser.role === "teacher";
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
      (assignment) => assignment.class_id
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
    .select(
      "id, name, academic_year, meeting_day, start_time, end_time, room"
    )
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

    const previousAmount =
      paymentAmountByStudentId.get(payment.student_id) ?? 0;

    paymentAmountByStudentId.set(
      payment.student_id,
      previousAmount + Number(payment.amount)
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
    const paidAmount =
      paymentAmountByStudentId.get(enrollment.student_id) ?? 0;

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
    teachers.map((teacher) => [teacher.id, teacher.display_name])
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
    0
  );

  const totalExpectedAmount = Array.from(summaryByClassId.values()).reduce(
    (total, summary) => total + summary.expectedAmount,
    0
  );

  const totalOutstandingAmount = Array.from(summaryByClassId.values()).reduce(
    (total, summary) => total + summary.outstandingAmount,
    0
  );

  return (
    <main className="min-h-screen bg-slate-100 p-6 text-slate-900 md:p-10">
      <div className="mx-auto max-w-7xl">
        <header className="mb-8 flex flex-col gap-5 rounded-2xl bg-white p-6 shadow-sm md:flex-row md:items-center md:justify-between">
          <div>
            {!isTeacher && (
              <Link
                href="/"
                className="text-sm font-semibold text-blue-600 hover:underline"
              >
                ← Dashboard’a dön
              </Link>
            )}

            <p className="mt-5 text-sm font-bold tracking-widest text-blue-600">
              SINIF YÖNETİMİ
            </p>

            <h1 className="mt-2 text-3xl font-bold">
              {isTeacher ? "Sınıflarım" : "Sınıflar"}
            </h1>

            <p className="mt-2 text-slate-500">
              {isTeacher
                ? "Yalnızca görevli olduğun sınıfları ve yoklama işlemlerini takip edebilirsin."
                : "Sınıf, öğretmen, öğrenci sayısı ve aidat durumunu tek ekrandan takip et."}
            </p>
          </div>

          {!isTeacher && (
            <Link
              href="/ogrenciler"
              className="rounded-xl bg-blue-600 px-5 py-3 text-center font-semibold text-white transition hover:bg-blue-700"
            >
              Öğrenci Listesine Git
            </Link>
          )}
        </header>

        {databaseError && (
          <div className="mb-6 rounded-xl border border-red-200 bg-red-50 p-4 text-red-800">
            <p className="font-bold">Sınıf verileri alınamadı.</p>
            <p className="mt-1 text-sm">
              VS Code terminalindeki hata mesajını kontrol et.
            </p>
          </div>
        )}

        <section
          className={`mb-8 grid gap-5 sm:grid-cols-2 ${
            isTeacher ? "xl:grid-cols-2" : "xl:grid-cols-4"
          }`}
        >
          <article className="rounded-2xl bg-white p-5 shadow-sm">
            <p className="text-sm font-medium text-slate-500">
              {isTeacher ? "Görevli Olduğum Sınıf" : "Aktif Sınıf"}
            </p>

            <p className="mt-3 text-3xl font-bold">{classes.length}</p>

            <p className="mt-2 text-sm text-slate-400">
              {isTeacher
                ? "Size atanmış aktif sınıflar"
                : "Cumartesi programındaki sınıflar"}
            </p>
          </article>

          <article className="rounded-2xl bg-white p-5 shadow-sm">
            <p className="text-sm font-medium text-slate-500">
              Toplam Öğrenci
            </p>

            <p className="mt-3 text-3xl font-bold">{totalStudents}</p>

            <p className="mt-2 text-sm text-slate-400">
              {isTeacher
                ? "Görevli olduğunuz sınıflardaki öğrenciler"
                : "Sınıfa atanmış aktif öğrenciler"}
            </p>
          </article>

          {!isTeacher && (
            <>
              <article className="rounded-2xl bg-white p-5 shadow-sm">
                <p className="text-sm font-medium text-slate-500">
                  Bu Ay Beklenen Aidat
                </p>

                <p className="mt-3 text-3xl font-bold">
                  {formatEuro(totalExpectedAmount)}
                </p>

                <p className="mt-2 text-sm text-slate-400">
                  {formatMonthLabel(currentMonth)} toplamı
                </p>
              </article>

              <article className="rounded-2xl bg-white p-5 shadow-sm">
                <p className="text-sm font-medium text-slate-500">
                  Bu Ay Açık Aidat
                </p>

                <p className="mt-3 text-3xl font-bold text-red-700">
                  {formatEuro(totalOutstandingAmount)}
                </p>

                <p className="mt-2 text-sm text-slate-400">
                  Kısmi ve hiç ödenmeyen aidatlar
                </p>
              </article>
            </>
          )}
        </section>

        <section className="rounded-2xl bg-white p-6 shadow-sm">
          <div className="mb-6">
            <p className="text-sm font-bold tracking-widest text-blue-600">
              CUMARTESİ PROGRAMI
            </p>

            <h2 className="mt-1 text-2xl font-bold">
              {isTeacher
                ? "Görevli Olduğum Sınıflar"
                : `${formatMonthLabel(currentMonth)} Sınıf Durumu`}
            </h2>

            <p className="mt-2 text-sm text-slate-500">
              {isTeacher
                ? "Sınıf detayına girerek yoklama alabilir ve önceki yoklamaları kontrol edebilirsin."
                : "Her kartta sınıf sorumluları, öğrenci sayısı ve aidat özeti bulunur."}
            </p>
          </div>

          <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
            {classes.length > 0 ? (
              classes.map((classRoom) => {
                const summary =
                  summaryByClassId.get(classRoom.id) ??
                  createEmptyClassSummary();

                const teacherInfo = teacherInfoByClassId.get(classRoom.id) ?? {
                  responsibleTeachers: [],
                  quranTeachers: [],
                };

                const responsibleTeachers = Array.from(
                  new Set(teacherInfo.responsibleTeachers)
                );

                const quranTeachers = Array.from(
                  new Set(teacherInfo.quranTeachers)
                );

                return (
                  <article
                    key={classRoom.id}
                    className="rounded-2xl border border-slate-200 p-5"
                  >
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <p className="text-xs font-bold tracking-widest text-violet-600">
                          {classRoom.academic_year}
                        </p>

                        <h3 className="mt-2 text-xl font-bold">
                          {classRoom.name}
                        </h3>
                      </div>

                      <span className="rounded-full bg-blue-100 px-3 py-1 text-sm font-bold text-blue-700">
                        {summary.studentCount} öğrenci
                      </span>
                    </div>

                    <div className="mt-5 space-y-4 text-sm">
                      <div>
                        <p className="text-slate-500">Ders Zamanı</p>

                        <p className="mt-1 font-semibold">
                          {classRoom.meeting_day}{" "}
                          {classRoom.start_time.slice(0, 5)}–
                          {classRoom.end_time.slice(0, 5)}
                        </p>
                      </div>

                      <div>
                        <p className="text-slate-500">
                          Sorumlu / Temel Dini Bilgiler
                        </p>

                        <p className="mt-1 font-semibold">
                          {formatTeacherList(responsibleTeachers)}
                        </p>
                      </div>

                      <div>
                        <p className="text-slate-500">Kur’an Öğretmeni</p>

                        <p className="mt-1 font-semibold">
                          {formatTeacherList(quranTeachers)}
                        </p>
                      </div>

                      {!isTeacher && (
                        <div className="rounded-xl bg-slate-50 p-4">
                          <p className="text-xs font-bold tracking-widest text-slate-500">
                            AİDAT DURUMU
                          </p>

                          <div className="mt-3 grid grid-cols-2 gap-3">
                            <div>
                              <p className="text-xs text-slate-500">
                                Beklenen
                              </p>

                              <p className="mt-1 font-bold">
                                {formatEuro(summary.expectedAmount)}
                              </p>
                            </div>

                            <div>
                              <p className="text-xs text-slate-500">Açık</p>

                              <p className="mt-1 font-bold text-red-600">
                                {formatEuro(summary.outstandingAmount)}
                              </p>
                            </div>
                          </div>

                          <p className="mt-3 text-xs text-slate-600">
                            Tamamlandı: {summary.completedCount} · Kısmi:{" "}
                            {summary.partialCount} · Açık:{" "}
                            {summary.unpaidCount}
                          </p>
                        </div>
                      )}
                    </div>

                    {isTeacher ? (
                      <div className="mt-6 grid gap-3 sm:grid-cols-2">
                        <Link
                          href={`/siniflar/${classRoom.id}`}
                          className="rounded-xl border border-violet-200 bg-violet-50 px-4 py-3 text-center text-sm font-semibold text-violet-700 transition hover:bg-violet-100"
                        >
                          Sınıf Detayı
                        </Link>

                        <Link
                          href={`/siniflar/${classRoom.id}/yoklama`}
                          className="rounded-xl bg-violet-600 px-4 py-3 text-center text-sm font-semibold text-white transition hover:bg-violet-700"
                        >
                          Yoklama Al
                        </Link>
                      </div>
                    ) : (
                      <div className="mt-6 space-y-3">
                        <Link
                          href={`/siniflar/${classRoom.id}`}
                          className="block rounded-xl bg-violet-600 px-4 py-3 text-center text-sm font-semibold text-white transition hover:bg-violet-700"
                        >
                          Sınıf Detayı →
                        </Link>

                        <div className="grid gap-3 sm:grid-cols-2">
                          <Link
                            href={`/ogrenciler?classId=${classRoom.id}`}
                            className="rounded-xl border border-slate-200 px-4 py-3 text-center text-sm font-semibold text-slate-700 hover:bg-slate-50"
                          >
                            Öğrencileri Gör
                          </Link>

                          <Link
                            href={`/ogrenciler?classId=${classRoom.id}&onlyOutstanding=1`}
                            className="rounded-xl bg-red-50 px-4 py-3 text-center text-sm font-semibold text-red-700 hover:bg-red-100"
                          >
                            Açık Aidatları Gör
                          </Link>
                        </div>
                      </div>
                    )}
                  </article>
                );
              })
            ) : (
              <div className="col-span-full rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-10 text-center text-slate-500">
                {isTeacher
                  ? "Henüz size atanmış aktif bir sınıf bulunmuyor."
                  : "Henüz aktif bir sınıf bulunmuyor."}
              </div>
            )}
          </div>
        </section>
      </div>
    </main>
  );
}