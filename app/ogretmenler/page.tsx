import Link from "next/link";
import { requireAnyRole } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { restoreTeacher } from "./actions";

type Teacher = {
  id: string;
  display_name: string;
  is_active: boolean;
  inactive_at: string | null;
  inactive_reason: string | null;
};

type ClassRoom = {
  id: string;
  name: string;
  meeting_day: string;
  start_time: string;
  end_time: string;
};

type Assignment = {
  class_id: string;
  teacher_id: string;
  assignment_role: "responsible_tdb" | "quran_teacher";
};

type Enrollment = {
  student_id: string;
  class_id: string | null;
};

type Student = {
  id: string;
};

type AssignedClass = {
  id: string;
  name: string;
  meeting_day: string;
  start_time: string;
  end_time: string;
  roles: string[];
  studentCount: number;
};

type TeachersPageProps = {
  searchParams: Promise<{
    success?: string;
    error?: string;
  }>;
};

function roleLabel(role: Assignment["assignment_role"]) {
  if (role === "responsible_tdb") {
    return "Sorumlu / Temel Dini Bilgiler";
  }

  return "Kur’an Öğretmeni";
}

function formatDate(dateValue: string | null) {
  if (!dateValue) {
    return "Belirtilmemiş";
  }

  const date = new Date(`${dateValue}T12:00:00`);

  if (Number.isNaN(date.getTime())) {
    return "Belirtilmemiş";
  }

  return new Intl.DateTimeFormat("tr-TR", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  }).format(date);
}

function getSuccessMessage(success?: string) {
  const messages: Record<string, string> = {
    "teacher-deactivated":
      "Öğretmen pasife alındı. Aktif sınıf görevleri ve sistem erişimi kapatıldı.",
    "teacher-restored":
      "Öğretmen yeniden aktif hâle getirildi. Sınıf görevi ve kullanıcı erişimi ayrıca tanımlanmalıdır.",
  };

  return success ? messages[success] : null;
}

export default async function TeachersPage({
  searchParams,
}: TeachersPageProps) {
  await requireAnyRole("admin");

  const { success, error: formError } = await searchParams;

  const [
    teachersResponse,
    classesResponse,
    assignmentsResponse,
    enrollmentsResponse,
    studentsResponse,
  ] = await Promise.all([
    supabaseAdmin
      .from("teachers")
      .select(
        "id, display_name, is_active, inactive_at, inactive_reason"
      )
      .order("display_name"),

    supabaseAdmin
      .from("classes")
      .select("id, name, meeting_day, start_time, end_time")
      .eq("is_active", true)
      .order("name"),

    supabaseAdmin
      .from("class_teacher_assignments")
      .select("class_id, teacher_id, assignment_role")
      .eq("is_active", true),

    supabaseAdmin
      .from("enrollments")
      .select("student_id, class_id")
      .eq("is_active", true),

    supabaseAdmin
      .from("students")
      .select("id")
      .eq("is_active", true),
  ]);

  const databaseError =
    teachersResponse.error ||
    classesResponse.error ||
    assignmentsResponse.error ||
    enrollmentsResponse.error ||
    studentsResponse.error;

  if (databaseError) {
    console.error("[Öğretmenler sayfası hatası]", {
      teachersError: teachersResponse.error,
      classesError: classesResponse.error,
      assignmentsError: assignmentsResponse.error,
      enrollmentsError: enrollmentsResponse.error,
      studentsError: studentsResponse.error,
    });
  }

  const teachers = (teachersResponse.data ?? []) as Teacher[];
  const activeTeachers = teachers.filter((teacher) => teacher.is_active);
  const inactiveTeachers = teachers.filter((teacher) => !teacher.is_active);

  const classes = (classesResponse.data ?? []) as ClassRoom[];
  const assignments = (assignmentsResponse.data ?? []) as Assignment[];
  const enrollments = (enrollmentsResponse.data ?? []) as Enrollment[];
  const students = (studentsResponse.data ?? []) as Student[];

  const activeStudentIds = new Set(students.map((student) => student.id));

  const classById = new Map(
    classes.map((classRoom) => [classRoom.id, classRoom])
  );

  const studentIdsByClassId = new Map<string, Set<string>>();

  enrollments.forEach((enrollment) => {
    if (!enrollment.class_id || !activeStudentIds.has(enrollment.student_id)) {
      return;
    }

    const currentStudentIds =
      studentIdsByClassId.get(enrollment.class_id) ?? new Set<string>();

    currentStudentIds.add(enrollment.student_id);

    studentIdsByClassId.set(enrollment.class_id, currentStudentIds);
  });

  const assignmentsByTeacherId = new Map<string, Assignment[]>();

  assignments.forEach((assignment) => {
    const currentAssignments =
      assignmentsByTeacherId.get(assignment.teacher_id) ?? [];

    currentAssignments.push(assignment);

    assignmentsByTeacherId.set(assignment.teacher_id, currentAssignments);
  });

  const teacherCards = activeTeachers.map((teacher) => {
    const teacherAssignments =
      assignmentsByTeacherId.get(teacher.id) ?? [];

    const uniqueClassIds = Array.from(
      new Set(teacherAssignments.map((assignment) => assignment.class_id))
    );

    const assignedClasses: AssignedClass[] = [];

    uniqueClassIds.forEach((classId) => {
      const classRoom = classById.get(classId);

      if (!classRoom) {
        return;
      }

      const roles = teacherAssignments
        .filter((assignment) => assignment.class_id === classId)
        .map((assignment) => roleLabel(assignment.assignment_role));

      assignedClasses.push({
        ...classRoom,
        roles: Array.from(new Set(roles)),
        studentCount: studentIdsByClassId.get(classId)?.size ?? 0,
      });
    });

    const studentIds = new Set<string>();

    uniqueClassIds.forEach((classId) => {
      const classStudentIds = studentIdsByClassId.get(classId) ?? new Set();

      classStudentIds.forEach((studentId) => studentIds.add(studentId));
    });

    const roles = Array.from(
      new Set(
        teacherAssignments.map((assignment) =>
          roleLabel(assignment.assignment_role)
        )
      )
    );

    return {
      ...teacher,
      roles,
      assignedClasses,
      classCount: assignedClasses.length,
      studentCount: studentIds.size,
    };
  });

  const successMessage = getSuccessMessage(success);

  return (
    <main className="min-h-screen bg-slate-100 p-6 text-slate-900 md:p-10">
      <div className="mx-auto max-w-7xl">
        <header className="mb-8 flex flex-col gap-5 rounded-2xl bg-white p-6 shadow-sm md:flex-row md:items-center md:justify-between">
          <div>
            <Link
              href="/"
              className="text-sm font-semibold text-blue-600 hover:underline"
            >
              ← Ana sayfaya dön
            </Link>

            <p className="mt-5 text-sm font-bold tracking-widest text-blue-600">
              ÖĞRETMEN YÖNETİMİ
            </p>

            <h1 className="mt-2 text-3xl font-bold">Öğretmenler</h1>

            <p className="mt-2 text-slate-500">
              Öğretmenlerin sınıf görevlerini, öğrenci sayılarını ve arşiv
              durumlarını tek ekrandan takip et.
            </p>
          </div>

          <Link
            href="/ogrenciler"
            className="rounded-xl bg-blue-600 px-5 py-3 text-center font-semibold text-white transition hover:bg-blue-700"
          >
            Öğrenci Listesine Git
          </Link>
        </header>

        {successMessage && (
          <div className="mb-6 rounded-xl border border-green-200 bg-green-50 p-4 text-green-800">
            <p className="font-bold">{successMessage}</p>
          </div>
        )}

        {formError && (
          <div className="mb-6 rounded-xl border border-red-200 bg-red-50 p-4 text-red-800">
            <p className="font-bold">İşlem tamamlanamadı.</p>
            <p className="mt-1 text-sm">{formError}</p>
          </div>
        )}

        {databaseError && (
          <div className="mb-6 rounded-xl border border-red-200 bg-red-50 p-4 text-red-800">
            <p className="font-bold">Öğretmen verileri alınamadı.</p>

            <p className="mt-1 text-sm">
              VS Code terminalindeki hata mesajını kontrol et.
            </p>
          </div>
        )}

        <section className="mb-8 grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
          <article className="rounded-2xl bg-white p-5 shadow-sm">
            <p className="text-sm font-medium text-slate-500">
              Aktif Öğretmen
            </p>

            <p className="mt-3 text-3xl font-bold">{activeTeachers.length}</p>

            <p className="mt-2 text-sm text-slate-400">
              Sistemde görevli öğretmenler
            </p>
          </article>

          <article className="rounded-2xl bg-white p-5 shadow-sm">
            <p className="text-sm font-medium text-slate-500">
              Toplam Sınıf Ataması
            </p>

            <p className="mt-3 text-3xl font-bold">{assignments.length}</p>

            <p className="mt-2 text-sm text-slate-400">
              Sorumlu ve Kur’an öğretmeni görevleri
            </p>
          </article>

          <article className="rounded-2xl bg-white p-5 shadow-sm">
            <p className="text-sm font-medium text-slate-500">
              Arşivdeki Öğretmen
            </p>

            <p className="mt-3 text-3xl font-bold">{inactiveTeachers.length}</p>

            <p className="mt-2 text-sm text-slate-400">
              Geçmiş kaydı korunan öğretmenler
            </p>
          </article>
        </section>

        <section className="rounded-2xl bg-white p-6 shadow-sm">
          <div className="mb-6">
            <p className="text-sm font-bold tracking-widest text-blue-600">
              GÖREV DAĞILIMI
            </p>

            <h2 className="mt-1 text-2xl font-bold">
              Aktif Öğretmenler
            </h2>

            <p className="mt-2 text-sm text-slate-500">
              Öğretmen kartından sınıftaki öğrencileri görüntüleyebilir veya
              öğretmenin görevini güvenli biçimde sonlandırabilirsin.
            </p>
          </div>

          {teacherCards.length > 0 ? (
            <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
              {teacherCards.map((teacher) => (
                <article
                  key={teacher.id}
                  className="rounded-2xl border border-slate-200 p-5 transition hover:border-emerald-300 hover:shadow-sm"
                >
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <h3 className="text-xl font-bold">
                        {teacher.display_name}
                      </h3>

                      <div className="mt-3 flex flex-wrap gap-2">
                        {teacher.roles.length > 0 ? (
                          teacher.roles.map((role) => (
                            <span
                              key={role}
                              className="rounded-full bg-violet-100 px-3 py-1 text-xs font-bold text-violet-700"
                            >
                              {role}
                            </span>
                          ))
                        ) : (
                          <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold text-slate-600">
                            Henüz sınıf ataması yok
                          </span>
                        )}
                      </div>
                    </div>

                    <span className="rounded-full bg-emerald-100 px-3 py-1 text-sm font-bold text-emerald-700">
                      {teacher.studentCount} öğrenci
                    </span>
                  </div>

                  <div className="mt-5 rounded-xl bg-slate-50 p-4">
                    <div className="flex items-center justify-between">
                      <p className="text-xs font-bold tracking-widest text-slate-500">
                        GÖREV YAPTIĞI SINIFLAR
                      </p>

                      <span className="text-xs font-semibold text-slate-500">
                        {teacher.classCount} sınıf
                      </span>
                    </div>

                    <div className="mt-3 space-y-3">
                      {teacher.assignedClasses.length > 0 ? (
                        teacher.assignedClasses.map((classRoom) => (
                          <div
                            key={classRoom.id}
                            className="border-b border-slate-200 pb-3 last:border-0 last:pb-0"
                          >
                            <p className="font-semibold">{classRoom.name}</p>

                            <p className="mt-1 text-xs text-slate-500">
                              {classRoom.roles.join(" · ")}
                            </p>

                            <p className="mt-1 text-xs text-slate-500">
                              {classRoom.meeting_day}{" "}
                              {classRoom.start_time.slice(0, 5)}–
                              {classRoom.end_time.slice(0, 5)} ·{" "}
                              {classRoom.studentCount} öğrenci
                            </p>
                          </div>
                        ))
                      ) : (
                        <p className="text-sm text-slate-500">
                          Bu öğretmene henüz sınıf ataması yapılmadı.
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="mt-5 grid gap-3">
                    <Link
                      href={`/ogrenciler?teacherId=${teacher.id}`}
                      className="rounded-xl bg-slate-800 px-4 py-3 text-center text-sm font-semibold text-white transition hover:bg-slate-900"
                    >
                      Bu Öğretmenin Öğrencilerini Gör
                    </Link>

                    <Link
                      href={`/ogretmenler/${teacher.id}/pasife-al`}
                      className="rounded-xl bg-red-600 px-4 py-3 text-center text-sm font-semibold text-white transition hover:bg-red-700"
                    >
                      Öğretmeni Pasife Al
                    </Link>
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-10 text-center text-slate-500">
              Aktif öğretmen bulunmuyor.
            </div>
          )}
        </section>

        <section className="mt-8 rounded-2xl bg-white p-6 shadow-sm">
          <div className="mb-6">
            <p className="text-sm font-bold tracking-widest text-amber-600">
              ÖĞRETMEN ARŞİVİ
            </p>

            <h2 className="mt-1 text-2xl font-bold">
              Pasif Öğretmenler
            </h2>

            <p className="mt-2 text-sm text-slate-500">
              Geçmiş görevleri korunur. Yeniden aktif hâle getirilen öğretmene
              sınıf görevi ve kullanıcı erişimi ayrıca tanımlanmalıdır.
            </p>
          </div>

          {inactiveTeachers.length > 0 ? (
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {inactiveTeachers.map((teacher) => (
                <article
                  key={teacher.id}
                  className="rounded-2xl border border-amber-200 bg-amber-50 p-5"
                >
                  <p className="text-xl font-bold">{teacher.display_name}</p>

                  <p className="mt-4 text-sm text-amber-900">
                    Ayrılma tarihi:{" "}
                    <span className="font-bold">
                      {formatDate(teacher.inactive_at)}
                    </span>
                  </p>

                  <p className="mt-2 text-sm leading-6 text-amber-950">
                    <span className="font-bold">Neden: </span>
                    {teacher.inactive_reason || "Belirtilmemiş"}
                  </p>

                  <form action={restoreTeacher} className="mt-5">
                    <input type="hidden" name="teacherId" value={teacher.id} />

                    <button
                      type="submit"
                      className="w-full rounded-xl bg-emerald-600 px-4 py-3 text-sm font-bold text-white transition hover:bg-emerald-700"
                    >
                      Yeniden Aktifleştir
                    </button>
                  </form>
                </article>
              ))}
            </div>
          ) : (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-8 text-center text-slate-500">
              Arşivlenmiş öğretmen bulunmuyor.
            </div>
          )}
        </section>
      </div>
    </main>
  );
}