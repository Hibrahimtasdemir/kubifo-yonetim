import Link from "next/link";
import { requirePermission } from "@/lib/auth";
import { hasPermission } from "@/lib/permissions";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { restoreTeacher } from "./actions";
import PageHeader from "@/components/ui/PageHeader";
import StatCard from "@/components/ui/StatCard";
import SectionCard from "@/components/ui/SectionCard";
import EmptyState from "@/components/ui/EmptyState";
import ToastNotification from "@/components/ui/ToastNotification";
import StatusPill from "@/components/ui/StatusPill";

type Teacher = {
  id: string;
  display_name: string;
  phone: string | null;
  email: string | null;
  start_date: string | null;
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

type SummaryCard = {
  title: string;
  value: string;
  description: string;
  tone:
    | "slate"
    | "brand"
    | "blue"
    | "emerald"
    | "red"
    | "amber"
    | "violet";
};

function roleLabel(role: Assignment["assignment_role"]) {
  return role === "responsible_tdb"
    ? "Sorumlu / Temel Dini Bilgiler"
    : "Kur’an Öğretmeni";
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
    "teacher-created":
      "Öğretmen başarıyla oluşturuldu. Şimdi sınıf detayından görev ataması yapabilirsin.",
    "teacher-updated":
      "Öğretmen bilgileri başarıyla güncellendi.",
    "teacher-deactivated":
      "Öğretmen pasife alındı. Aktif sınıf görevleri ve sistem erişimi kapatıldı.",
    "teacher-restored":
      "Öğretmen yeniden aktif hâle getirildi. Sınıf görevi ve kullanıcı erişimi ayrıca tanımlanmalıdır.",
    "teacher-deleted":
      "Öğretmen tamamen silindi.",
  };

  return success ? messages[success] ?? null : null;
}

export default async function TeachersPage({
  searchParams,
}: TeachersPageProps) {
  const currentUser = await requirePermission(
    "education.teachers.view"
  );
  const canManageTeachers = hasPermission(
    currentUser.role,
    "education.teachers.manage"
  );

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
        "id, display_name, phone, email, start_date, is_active, inactive_at, inactive_reason"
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

    return {
      ...teacher,
      roles: Array.from(
        new Set(
          teacherAssignments.map((assignment) =>
            roleLabel(assignment.assignment_role)
          )
        )
      ),
      assignedClasses,
      classCount: assignedClasses.length,
      studentCount: studentIds.size,
    };
  });

  const assignedTeacherCount = teacherCards.filter(
    (teacher) => teacher.classCount > 0
  ).length;
  const unassignedTeacherCount = teacherCards.filter(
    (teacher) => teacher.classCount === 0
  ).length;

  const summaryCards: SummaryCard[] = [
    {
      title: "AKTİF ÖĞRETMEN",
      value: activeTeachers.length.toString(),
      description: "Sistemde görevli öğretmenler",
      tone: "brand",
    },
    {
      title: "SINIF ATAMASI",
      value: assignments.length.toString(),
      description: "Sorumlu ve Kur’an öğretmeni görevleri",
      tone: "violet",
    },
    {
      title: "GÖREVLİ ÖĞRETMEN",
      value: assignedTeacherCount.toString(),
      description: "En az bir aktif sınıf görevi bulunanlar",
      tone: "emerald",
    },
    {
      title: canManageTeachers
        ? "ARŞİVDEKİ ÖĞRETMEN"
        : "ATAMASIZ ÖĞRETMEN",
      value: canManageTeachers
        ? inactiveTeachers.length.toString()
        : unassignedTeacherCount.toString(),
      description: canManageTeachers
        ? "Geçmiş kaydı korunan öğretmenler"
        : "Henüz aktif sınıf görevi olmayanlar",
      tone: canManageTeachers ? "slate" : "amber",
    },
  ];

  const successMessage = getSuccessMessage(success);

  return (
    <main className="min-h-screen bg-slate-100 p-4 text-slate-900 sm:p-6 md:p-10">
      <div className="mx-auto max-w-[1500px]">
        <PageHeader
          eyebrow="ÖĞRETMENLER"
          title="Öğretmen Ekibi"
          description={
            canManageTeachers
              ? "Öğretmenlerin profil bilgilerini, sınıf görevlerini, öğrenci sayılarını ve arşiv durumlarını tek ekrandan yönet."
              : "Öğretmen ekibini, görev alanlarını ve sorumlu oldukları sınıfları görüntüle."
          }
          actions={
            canManageTeachers ? (
              <div className="flex flex-wrap justify-end gap-2">
                <Link
                  href="/ogretmenler/yeni"
                  className="inline-flex min-h-11 items-center justify-center rounded-xl bg-emerald-600 px-4 py-3 text-sm font-bold text-white transition hover:bg-emerald-700"
                >
                  + Yeni Öğretmen Ekle
                </Link>

                <Link
                  href="/siniflar"
                  className="inline-flex min-h-11 items-center justify-center rounded-xl border border-violet-200 bg-violet-50 px-4 py-3 text-sm font-bold text-violet-700 transition hover:bg-violet-100"
                >
                  Sınıflara Git
                </Link>
              </div>
            ) : (
              <StatusPill tone="info">Salt okunur</StatusPill>
            )
          }
        />

        {canManageTeachers && successMessage && (
          <ToastNotification type="success" title={successMessage} />
        )}

        {canManageTeachers && formError && (
          <ToastNotification
            type="error"
            title="İşlem tamamlanamadı."
            description={formError}
          />
        )}

        {databaseError && (
          <div className="mb-6 rounded-xl border border-red-200 bg-red-50 p-4 text-red-800">
            <p className="font-bold">Öğretmen verileri alınamadı.</p>
            <p className="mt-1 text-sm">
              VS Code terminalindeki hata mesajını kontrol et.
            </p>
          </div>
        )}

        <section className="mb-8 grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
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

        <SectionCard
          eyebrow="GÖREV DAĞILIMI"
          title="Aktif Öğretmenler"
          description={`Aktif ${activeTeachers.length} öğretmenden ${assignedTeacherCount} tanesinde sınıf görevi bulunuyor.`}
        >
          {teacherCards.length > 0 ? (
            <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
              {teacherCards.map((teacher) => (
                <article
                  key={teacher.id}
                  className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm transition duration-200 motion-reduce:transition-none md:hover:-translate-y-0.5 md:hover:shadow-md"
                >
                  <div className="flex items-start justify-between gap-4">
                    <div className="min-w-0">
                      <h3 className="break-words text-xl font-black text-slate-950">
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
                          <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-bold text-amber-700">
                            Henüz sınıf ataması yok
                          </span>
                        )}
                      </div>
                    </div>

                    <span className="shrink-0 rounded-full bg-emerald-100 px-3 py-1 text-sm font-bold text-emerald-700">
                      {teacher.studentCount} öğrenci
                    </span>
                  </div>

                  <div className="mt-5 grid gap-2 rounded-2xl border border-slate-200 bg-slate-50 p-4 text-sm">
                    <p className="text-xs font-black tracking-widest text-slate-500">
                      İLETİŞİM
                    </p>

                    <p className="text-slate-700">
                      <span className="font-bold">Telefon: </span>
                      {teacher.phone || "Belirtilmemiş"}
                    </p>

                    <p className="break-all text-slate-700">
                      <span className="font-bold">E-posta: </span>
                      {teacher.email || "Belirtilmemiş"}
                    </p>

                    <p className="text-slate-700">
                      <span className="font-bold">Başlangıç: </span>
                      {formatDate(teacher.start_date)}
                    </p>
                  </div>

                  <div className="mt-5 rounded-2xl bg-slate-50 p-4">
                    <div className="flex items-center justify-between gap-3">
                      <p className="text-xs font-black tracking-widest text-slate-500">
                        GÖREV YAPTIĞI SINIFLAR
                      </p>

                      <span className="rounded-full bg-white px-3 py-1 text-xs font-bold text-slate-600">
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
                            {canManageTeachers ? (
                              <Link
                                href={`/siniflar/${classRoom.id}`}
                                className="font-bold text-slate-900 transition hover:text-violet-700 hover:underline"
                              >
                                {classRoom.name}
                              </Link>
                            ) : (
                              <p className="font-bold text-slate-900">
                                {classRoom.name}
                              </p>
                            )}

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

                  {canManageTeachers && (
                    <div className="mt-5 grid gap-3 sm:grid-cols-2">
                      <Link
                        href={`/ogretmenler/${teacher.id}/duzenle`}
                        className="inline-flex min-h-11 items-center justify-center rounded-xl bg-blue-600 px-4 py-3 text-center text-sm font-bold text-white transition hover:bg-blue-700"
                      >
                        Bilgileri Düzenle
                      </Link>

                      <Link
                        href={`/ogrenciler?teacherId=${teacher.id}`}
                        className="inline-flex min-h-11 items-center justify-center rounded-xl bg-slate-800 px-4 py-3 text-center text-sm font-bold text-white transition hover:bg-slate-900"
                      >
                        Öğrencilerini Gör
                      </Link>

                      <Link
                        href={`/ogretmenler/${teacher.id}/pasife-al`}
                        className="inline-flex min-h-11 items-center justify-center rounded-xl bg-red-600 px-4 py-3 text-center text-sm font-bold text-white transition hover:bg-red-700"
                      >
                        Pasife Al
                      </Link>

                      <Link
                        href={`/ogretmenler/${teacher.id}/sil`}
                        className="inline-flex min-h-11 items-center justify-center rounded-xl bg-rose-700 px-4 py-3 text-center text-sm font-bold text-white transition hover:bg-rose-800"
                      >
                        Sil / Kontrol Et
                      </Link>
                    </div>
                  )}
                </article>
              ))}
            </div>
          ) : (
            <EmptyState
              title="Aktif öğretmen bulunamadı"
              description="Sistemde aktif öğretmen kaydı bulunmuyor."
            />
          )}
        </SectionCard>

        {canManageTeachers && (
          <SectionCard
            className="mt-8"
            eyebrow="ÖĞRETMEN ARŞİVİ"
            title="Pasif Öğretmenler"
            description="Geçmiş görevleri korunur. Yeniden aktif hâle getirilen öğretmene sınıf görevi ve kullanıcı erişimi ayrıca tanımlanmalıdır."
          >
            {inactiveTeachers.length > 0 ? (
              <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                {inactiveTeachers.map((teacher) => (
                  <article
                    key={teacher.id}
                    className="rounded-3xl border border-amber-200 bg-amber-50 p-5 shadow-sm"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="break-words text-xl font-black text-amber-950">
                          {teacher.display_name}
                        </p>

                        <p className="mt-2 text-sm text-amber-900">
                          Ayrılma tarihi:{" "}
                          <span className="font-bold">
                            {formatDate(teacher.inactive_at)}
                          </span>
                        </p>
                      </div>

                      <span className="shrink-0 rounded-full bg-white/70 px-3 py-1 text-xs font-bold text-amber-800">
                        Pasif
                      </span>
                    </div>

                    <div className="mt-4 space-y-2 text-sm text-amber-950">
                      <p>
                        <span className="font-bold">Başlangıç: </span>
                        {formatDate(teacher.start_date)}
                      </p>

                      <p>
                        <span className="font-bold">Telefon: </span>
                        {teacher.phone || "Belirtilmemiş"}
                      </p>

                      <p className="break-all">
                        <span className="font-bold">E-posta: </span>
                        {teacher.email || "Belirtilmemiş"}
                      </p>

                      <p className="leading-6">
                        <span className="font-bold">Neden: </span>
                        {teacher.inactive_reason || "Belirtilmemiş"}
                      </p>
                    </div>

                    <div className="mt-5 grid gap-3 sm:grid-cols-2">
                      <Link
                        href={`/ogretmenler/${teacher.id}/duzenle`}
                        className="inline-flex min-h-11 items-center justify-center rounded-xl border border-blue-200 bg-white px-4 py-3 text-center text-sm font-bold text-blue-700 transition hover:bg-blue-50"
                      >
                        Bilgileri Düzenle
                      </Link>

                      <form action={restoreTeacher}>
                        <input
                          type="hidden"
                          name="teacherId"
                          value={teacher.id}
                        />

                        <button
                          type="submit"
                          className="inline-flex min-h-11 w-full items-center justify-center rounded-xl bg-emerald-600 px-4 py-3 text-sm font-bold text-white transition hover:bg-emerald-700"
                        >
                          Yeniden Aktifleştir
                        </button>
                      </form>
                    </div>
                  </article>
                ))}
              </div>
            ) : (
              <EmptyState
                title="Arşivlenmiş öğretmen bulunmuyor"
                description="Pasife alınmış öğretmen kaydı bulunmuyor."
              />
            )}
          </SectionCard>
        )}
      </div>
    </main>
  );
}