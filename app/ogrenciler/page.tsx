import Link from "next/link";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { requireAnyRole } from "@/lib/auth";

type StudentRow = {
  id: string;
  first_name: string;
  last_name: string;
  is_active: boolean;
};

type EnrollmentRow = {
  student_id: string;
  class_id: string | null;
  monthly_fee: number;
  is_active: boolean;
  courses: {
    name: string;
  } | null;
  classes: {
    name: string;
  } | null;
};

type PaymentRow = {
  student_id: string | null;
  payment_type: string;
  status: string;
  amount: number;
  for_month: string | null;
};

type GuardianLinkRow = {
  student_id: string;
  is_primary: boolean;
  guardians: {
    first_name: string;
    last_name: string;
  } | null;
};

type ClassRoom = {
  id: string;
  name: string;
};

type Teacher = {
  id: string;
  display_name: string;
};

type ClassTeacherAssignment = {
  class_id: string;
  teacher_id: string;
  assignment_role: string;
  is_active: boolean;
};

type StudentsPageProps = {
  searchParams: Promise<{
    success?: string;
    classId?: string;
    teacherId?: string;
    onlyOutstanding?: string;
    q?: string;
  }>;
};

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

function feeStatusStyle(status: "paid" | "partial" | "unpaid") {
  if (status === "paid") {
    return "bg-green-100 text-green-700";
  }

  if (status === "partial") {
    return "bg-amber-100 text-amber-700";
  }

  return "bg-red-100 text-red-700";
}

function feeStatusLabel(status: "paid" | "partial" | "unpaid") {
  if (status === "paid") {
    return "Ödendi";
  }

  if (status === "partial") {
    return "Kısmi ödeme";
  }

  return "Açık";
}

export default async function StudentsPage({
  searchParams,
}: StudentsPageProps) {
  await requireAnyRole("admin", "finance");

  const { success, classId, teacherId, onlyOutstanding, q } =
    await searchParams;
  const searchQuery = q?.trim().toLocaleLowerCase("tr-TR") ?? "";
  const selectedClassId = classId ?? "";
  const selectedTeacherId = teacherId ?? "";
  const showOnlyOutstanding = onlyOutstanding === "1";
  const currentMonth = getCurrentMonthStart();

  const [
    studentsResponse,
    enrollmentsResponse,
    paymentsResponse,
    guardiansResponse,
    classesResponse,
    teachersResponse,
    assignmentsResponse,
  ] = await Promise.all([
    supabaseAdmin
      .from("students")
      .select("id, first_name, last_name, is_active")
      .eq("is_active", true)
      .order("last_name"),

    supabaseAdmin
      .from("enrollments")
      .select(
        "student_id, class_id, monthly_fee, is_active, courses(name), classes(name)"
      )
      .eq("is_active", true),

    supabaseAdmin
      .from("payments")
      .select("student_id, payment_type, status, amount, for_month")
      .eq("payment_type", "course_fee")
      .eq("status", "posted")
      .eq("for_month", currentMonth),

    supabaseAdmin
      .from("student_guardians")
      .select("student_id, is_primary, guardians(first_name, last_name)")
      .eq("is_primary", true),

    supabaseAdmin
      .from("classes")
      .select("id, name")
      .eq("is_active", true)
      .order("name"),

    supabaseAdmin
      .from("teachers")
      .select("id, display_name")
      .eq("is_active", true)
      .order("display_name"),

    supabaseAdmin
      .from("class_teacher_assignments")
      .select("class_id, teacher_id, assignment_role, is_active")
      .eq("is_active", true),
  ]);

  const databaseError =
    studentsResponse.error ||
    enrollmentsResponse.error ||
    paymentsResponse.error ||
    guardiansResponse.error ||
    classesResponse.error ||
    teachersResponse.error ||
    assignmentsResponse.error;

  if (databaseError) {
    console.error("[Öğrenci listesi veritabanı hatası]", {
      studentsError: studentsResponse.error,
      enrollmentsError: enrollmentsResponse.error,
      paymentsError: paymentsResponse.error,
      guardiansError: guardiansResponse.error,
      classesError: classesResponse.error,
      teachersError: teachersResponse.error,
      assignmentsError: assignmentsResponse.error,
    });
  }

  const studentRows = (studentsResponse.data ?? []) as StudentRow[];

  const enrollmentRows =
    (enrollmentsResponse.data ?? []) as unknown as EnrollmentRow[];

  const paymentRows = (paymentsResponse.data ?? []) as PaymentRow[];

  const guardianRows =
    (guardiansResponse.data ?? []) as unknown as GuardianLinkRow[];

  const classes = (classesResponse.data ?? []) as ClassRoom[];

  const teachers = (teachersResponse.data ?? []) as Teacher[];

  const assignments =
    (assignmentsResponse.data ?? []) as ClassTeacherAssignment[];

  const enrollmentByStudentId = new Map(
    enrollmentRows.map((enrollment) => [
      enrollment.student_id,
      enrollment,
    ])
  );

  const guardianByStudentId = new Map(
    guardianRows.map((guardian) => [guardian.student_id, guardian])
  );

  const paymentAmountByStudentId = new Map<string, number>();

  paymentRows.forEach((payment) => {
    if (!payment.student_id) {
      return;
    }

    const currentAmount =
      paymentAmountByStudentId.get(payment.student_id) ?? 0;

    paymentAmountByStudentId.set(
      payment.student_id,
      currentAmount + Number(payment.amount)
    );
  });

  const classIdsForSelectedTeacher = new Set(
    assignments
      .filter((assignment) => assignment.teacher_id === selectedTeacherId)
      .map((assignment) => assignment.class_id)
  );

  const students = studentRows.map((student) => {
    const enrollment = enrollmentByStudentId.get(student.id);
    const guardian = guardianByStudentId.get(student.id);

    const monthlyFee = enrollment?.monthly_fee ?? 0;
    const paidAmount = paymentAmountByStudentId.get(student.id) ?? 0;
    const outstandingAmount = Math.max(monthlyFee - paidAmount, 0);

    let feeStatus: "paid" | "partial" | "unpaid" = "unpaid";

    if (paidAmount >= monthlyFee && monthlyFee > 0) {
      feeStatus = "paid";
    } else if (paidAmount > 0) {
      feeStatus = "partial";
    }

    return {
      ...student,
      classId: enrollment?.class_id ?? "",
      className: enrollment?.classes?.name ?? "Sınıf atanmamış",
      courseName: enrollment?.courses?.name ?? "Kurs bilgisi yok",
      monthlyFee,
      paidAmount,
      outstandingAmount,
      feeStatus,
      guardianName: guardian?.guardians
        ? `${guardian.guardians.first_name} ${guardian.guardians.last_name}`
        : "Veli bilgisi yok",
    };
  });

  const filteredStudents = students.filter((student) => {
  const matchesClass =
    !selectedClassId || student.classId === selectedClassId;

  const matchesTeacher =
    !selectedTeacherId ||
    (student.classId &&
      classIdsForSelectedTeacher.has(student.classId));

  const matchesOutstanding =
    !showOnlyOutstanding || student.outstandingAmount > 0;

  const searchableText = [
    student.first_name,
    student.last_name,
    student.guardianName,
    student.className,
  ]
    .join(" ")
    .toLocaleLowerCase("tr-TR");

  const matchesSearch =
    !searchQuery || searchableText.includes(searchQuery);

  return (
    matchesClass &&
    matchesTeacher &&
    matchesOutstanding &&
    matchesSearch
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

            <p className="mt-5 text-sm font-bold tracking-widest text-blue-600">
              ÖĞRENCİ YÖNETİMİ
            </p>

            <h1 className="mt-2 text-3xl font-bold">Öğrenciler</h1>

            <p className="mt-2 text-slate-500">
              Sınıf, öğretmen, kurs ve {formatMonthLabel(currentMonth)} aidat
              durumuna göre öğrenci takibi.
            </p>
          </div>

          <Link
            href="/ogrenciler/yeni"
            className="rounded-xl bg-blue-600 px-5 py-3 font-semibold text-white transition hover:bg-blue-700"
          >
            + Yeni Öğrenci Ekle
          </Link>
        </header>

        {success === "1" && (
          <div className="mb-6 rounded-xl border border-green-200 bg-green-50 p-4 text-green-800">
            <p className="font-bold">Öğrenci kaydı başarıyla oluşturuldu.</p>
            <p className="mt-1 text-sm">
              Öğrenci, veli, kurs ve sınıf kaydı veritabanına eklendi.
            </p>
          </div>
        )}

        {databaseError && (
          <div className="mb-6 rounded-xl border border-red-200 bg-red-50 p-4 text-red-800">
            <p className="font-bold">
              Öğrenci kayıtları veritabanından alınamadı.
            </p>

            <p className="mt-1 text-sm">
              VS Code terminalindeki hata mesajını kontrol et.
            </p>
          </div>
        )}

        <section className="rounded-2xl bg-white p-6 shadow-sm">
          <div className="mb-6">
            <div>
              <h2 className="text-2xl font-bold">Kayıtlı Öğrenciler</h2>

              <p className="mt-1 text-sm text-slate-500">
                {selectedClassId || selectedTeacherId || showOnlyOutstanding
                  ? `Filtreye uygun ${filteredStudents.length} aktif öğrenci gösteriliyor.`
                  : `Toplam ${filteredStudents.length} aktif öğrenci gösteriliyor.`}
              </p>
            </div>

     <form
  action="/ogrenciler"
  className="mt-5 flex flex-wrap items-end gap-3"
>
              <div className="min-w-60">
  <label
    htmlFor="q"
    className="mb-2 block text-sm font-semibold text-slate-700"
  >
    Öğrenci veya veli ara
  </label>

  <input
    id="q"
    name="q"
    type="search"
    defaultValue={q ?? ""}
    placeholder="Örn. Ali Sami veya Yılmaz"
    className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-blue-500"
  />
</div>
              <div className="min-w-60">
                <label
                  htmlFor="classId"
                  className="mb-2 block text-sm font-semibold text-slate-700"
                >
                  Sınıfa göre filtrele
                </label>

                <select
                  id="classId"
                  name="classId"
                  defaultValue={selectedClassId}
                  className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-blue-500"
                >
                  <option value="">Tüm sınıflar</option>

                  {classes.map((classRoom) => (
                    <option key={classRoom.id} value={classRoom.id}>
                      {classRoom.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="min-w-60">
                <label
                  htmlFor="teacherId"
                  className="mb-2 block text-sm font-semibold text-slate-700"
                >
                  Öğretmene göre filtrele
                </label>

                <select
                  id="teacherId"
                  name="teacherId"
                  defaultValue={selectedTeacherId}
                  className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-blue-500"
                >
                  <option value="">Tüm öğretmenler</option>

                  {teachers.map((teacher) => (
                    <option key={teacher.id} value={teacher.id}>
                      {teacher.display_name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="min-w-60">
                <label
                  htmlFor="onlyOutstanding"
                  className="mb-2 block text-sm font-semibold text-slate-700"
                >
                  Aidat durumu
                </label>

                <select
                  id="onlyOutstanding"
                  name="onlyOutstanding"
                  defaultValue={showOnlyOutstanding ? "1" : ""}
                  className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-blue-500"
                >
                  <option value="">Tüm öğrenciler</option>
                  <option value="1">Sadece açık / kısmi aidatlar</option>
                </select>
              </div>

             <button
  type="submit"
  className="rounded-xl bg-slate-800 px-5 py-3 font-semibold text-white transition hover:bg-slate-900"
>
  Filtrele
</button>

              {(selectedClassId ||
  selectedTeacherId ||
  showOnlyOutstanding ||
  searchQuery) && (
        <Link
  href="/ogrenciler"
  className="rounded-xl border border-slate-200 px-5 py-3 text-center font-semibold text-slate-700 hover:bg-slate-50"
>
  Temizle
</Link>
              )}
            </form>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[1200px] border-collapse text-left">
              <thead>
                <tr className="border-b border-slate-200 text-sm text-slate-500">
                  <th className="pb-3 font-semibold">Öğrenci</th>
                  <th className="pb-3 font-semibold">Veli</th>
                  <th className="pb-3 font-semibold">Sınıf</th>
                  <th className="pb-3 font-semibold">Kurs</th>
                  <th className="pb-3 font-semibold">Aylık Aidat</th>
                  <th className="pb-3 font-semibold">
                    Bu Ay Aidat Durumu
                  </th>
                  <th className="pb-3 font-semibold">Kayıt Durumu</th>
                  <th className="pb-3 font-semibold">İşlem</th>
                </tr>
              </thead>

              <tbody>
                {filteredStudents.length > 0 ? (
                  filteredStudents.map((student) => (
                    <tr
                      key={student.id}
                      className="border-b border-slate-100 last:border-0"
                    >
                      <td className="py-4 font-semibold">
                        {student.first_name} {student.last_name}
                      </td>

                      <td className="py-4 text-slate-600">
                        {student.guardianName}
                      </td>

                      <td className="py-4">
                        <span
                          className={`rounded-full px-3 py-1 text-xs font-bold ${
                            student.classId
                              ? "bg-violet-100 text-violet-700"
                              : "bg-amber-100 text-amber-700"
                          }`}
                        >
                          {student.className}
                        </span>
                      </td>

                      <td className="py-4 text-slate-600">
                        {student.courseName}
                      </td>

                      <td className="py-4 font-bold">
                        {formatEuro(student.monthlyFee)}
                      </td>

                      <td className="py-4">
                        <span
                          className={`rounded-full px-3 py-1 text-xs font-bold ${feeStatusStyle(
                            student.feeStatus
                          )}`}
                        >
                          {feeStatusLabel(student.feeStatus)}
                        </span>

                        <p className="mt-2 text-xs text-slate-500">
                          Ödenen: {formatEuro(student.paidAmount)}
                        </p>

                        {student.outstandingAmount > 0 && (
                          <p className="mt-1 text-xs font-semibold text-red-600">
                            Açık: {formatEuro(student.outstandingAmount)}
                          </p>
                        )}
                      </td>

                      <td className="py-4">
                        <span className="rounded-full bg-green-100 px-3 py-1 text-xs font-bold text-green-700">
                          Aktif
                        </span>
                      </td>

                      <td className="py-4">
                        <Link
                          href={`/ogrenciler/${student.id}`}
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
                      colSpan={8}
                      className="py-10 text-center text-slate-500"
                    >
                      Bu filtreye uygun öğrenci bulunamadı.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </main>
  );
}