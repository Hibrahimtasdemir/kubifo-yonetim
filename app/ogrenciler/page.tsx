import Link from "next/link";
import { supabaseAdmin } from "@/lib/supabase/admin";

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
  }>;
};

function formatEuro(amount: number) {
  return new Intl.NumberFormat("de-DE", {
    style: "currency",
    currency: "EUR",
  }).format(amount);
}

export default async function StudentsPage({
  searchParams,
}: StudentsPageProps) {
  const { success, classId, teacherId } = await searchParams;

  const selectedClassId = classId ?? "";
  const selectedTeacherId = teacherId ?? "";

  const [
    studentsResponse,
    enrollmentsResponse,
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
    guardiansResponse.error ||
    classesResponse.error ||
    teachersResponse.error ||
    assignmentsResponse.error;

  if (databaseError) {
    console.error(
      "[Öğrenci listesi veritabanı hatası]",
      JSON.stringify(
        {
          studentsError: studentsResponse.error,
          enrollmentsError: enrollmentsResponse.error,
          guardiansError: guardiansResponse.error,
          classesError: classesResponse.error,
          teachersError: teachersResponse.error,
          assignmentsError: assignmentsResponse.error,
        },
        null,
        2
      )
    );
  }

  const studentRows = (studentsResponse.data ?? []) as StudentRow[];

  const enrollmentRows =
    (enrollmentsResponse.data ?? []) as unknown as EnrollmentRow[];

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

  const classIdsForSelectedTeacher = new Set(
    assignments
      .filter((assignment) => assignment.teacher_id === selectedTeacherId)
      .map((assignment) => assignment.class_id)
  );

  const students = studentRows.map((student) => {
    const enrollment = enrollmentByStudentId.get(student.id);
    const guardian = guardianByStudentId.get(student.id);

    return {
      ...student,
      classId: enrollment?.class_id ?? "",
      className: enrollment?.classes?.name ?? "Sınıf atanmamış",
      courseName: enrollment?.courses?.name ?? "Kurs bilgisi yok",
      monthlyFee: enrollment?.monthly_fee ?? 0,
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

    return matchesClass && matchesTeacher;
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
              Öğrencileri sınıf, öğretmen, veli, kurs ve aidat bilgileriyle
              birlikte buradan takip edebilirsin.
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
          <div className="mb-6 flex flex-col gap-5 xl:flex-row xl:items-end xl:justify-between">
            <div>
              <h2 className="text-2xl font-bold">Kayıtlı Öğrenciler</h2>

              <p className="mt-1 text-sm text-slate-500">
                {selectedClassId || selectedTeacherId
                  ? `Filtreye uygun ${filteredStudents.length} aktif öğrenci gösteriliyor.`
                  : `Toplam ${filteredStudents.length} aktif öğrenci gösteriliyor.`}
              </p>
            </div>

            <form
              action="/ogrenciler"
              className="grid gap-3 sm:grid-cols-2 xl:flex xl:items-end"
            >
              <div className="min-w-64">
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

              <div className="min-w-64">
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

              <button
                type="submit"
                className="rounded-xl bg-slate-800 px-5 py-3 font-semibold text-white transition hover:bg-slate-900"
              >
                Filtrele
              </button>

              {(selectedClassId || selectedTeacherId) && (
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
            <table className="w-full min-w-[1050px] border-collapse text-left">
              <thead>
                <tr className="border-b border-slate-200 text-sm text-slate-500">
                  <th className="pb-3 font-semibold">Öğrenci</th>
                  <th className="pb-3 font-semibold">Veli</th>
                  <th className="pb-3 font-semibold">Sınıf</th>
                  <th className="pb-3 font-semibold">Kurs</th>
                  <th className="pb-3 font-semibold">Aylık Aidat</th>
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
                      colSpan={7}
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