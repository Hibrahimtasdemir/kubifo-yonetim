import Link from "next/link";
import { requireAnyRole } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";
import PageHeader from "@/components/ui/PageHeader";
import StatCard from "@/components/ui/StatCard";
import SectionCard from "@/components/ui/SectionCard";
import EmptyState from "@/components/ui/EmptyState";

type Student = {
  id: string;
  first_name: string;
  last_name: string;
  is_active: boolean;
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

type Enrollment = {
  student_id: string;
  class_id: string | null;
  monthly_fee: number | string;
};

type Assignment = {
  class_id: string;
  teacher_id: string;
  assignment_role: "responsible_tdb" | "quran_teacher";
};

type ClassRow = {
  classRoom: ClassRoom;
  studentCount: number;
  teacherCount: number;
  expectedMonthlyFee: number;
  hasResponsibleTeacher: boolean;
  hasQuranTeacher: boolean;
};

type StatCardTone =
  | "slate"
  | "brand"
  | "blue"
  | "emerald"
  | "red"
  | "amber"
  | "violet";

function toNumber(value: number | string | null | undefined) {
  const numberValue = Number(value ?? 0);

  return Number.isFinite(numberValue) ? numberValue : 0;
}

function formatEuro(amount: number) {
  return new Intl.NumberFormat("de-DE", {
    style: "currency",
    currency: "EUR",
  }).format(amount);
}

function formatTimeRange(startTime: string, endTime: string) {
  return `${startTime.slice(0, 5)}–${endTime.slice(0, 5)}`;
}

function getCurrentAcademicYear() {
  const today = new Date();
  const currentYear = today.getFullYear();
  const month = today.getMonth() + 1;

  if (month >= 8) {
    return `${currentYear}/${currentYear + 1}`;
  }

  return `${currentYear - 1}/${currentYear}`;
}

function getNextAcademicYear(currentAcademicYear: string) {
  const [firstYearText] = currentAcademicYear.split("/");
  const firstYear = Number(firstYearText);

  if (!Number.isFinite(firstYear)) {
    return "";
  }

  return `${firstYear + 1}/${firstYear + 2}`;
}

function statusBadgeClass(hasProblem: boolean) {
  return hasProblem
    ? "bg-amber-100 text-amber-800"
    : "bg-emerald-100 text-emerald-800";
}

export default async function TermManagementPage() {
  await requireAnyRole("admin");

  const [
    studentsResponse,
    classesResponse,
    teachersResponse,
    enrollmentsResponse,
    assignmentsResponse,
  ] = await Promise.all([
    supabaseAdmin
      .from("students")
      .select("id, first_name, last_name, is_active"),

    supabaseAdmin
      .from("classes")
      .select(
        "id, name, academic_year, meeting_day, start_time, end_time, room"
      )
      .eq("is_active", true)
      .order("academic_year", { ascending: false })
      .order("name"),

    supabaseAdmin
      .from("teachers")
      .select("id, display_name")
      .eq("is_active", true)
      .order("display_name"),

    supabaseAdmin
      .from("enrollments")
      .select("student_id, class_id, monthly_fee")
      .eq("is_active", true),

    supabaseAdmin
      .from("class_teacher_assignments")
      .select("class_id, teacher_id, assignment_role")
      .eq("is_active", true),
  ]);

  const databaseError =
    studentsResponse.error ||
    classesResponse.error ||
    teachersResponse.error ||
    enrollmentsResponse.error ||
    assignmentsResponse.error;

  if (databaseError) {
    console.error("[Dönem yönetimi sayfası hatası]", {
      studentsError: studentsResponse.error,
      classesError: classesResponse.error,
      teachersError: teachersResponse.error,
      enrollmentsError: enrollmentsResponse.error,
      assignmentsError: assignmentsResponse.error,
    });
  }

  const students = (studentsResponse.data ?? []) as Student[];
  const classes = (classesResponse.data ?? []) as ClassRoom[];
  const teachers = (teachersResponse.data ?? []) as Teacher[];
  const enrollments = (enrollmentsResponse.data ?? []) as Enrollment[];
  const assignments = (assignmentsResponse.data ?? []) as Assignment[];

  const activeStudents = students.filter((student) => student.is_active);
  const activeStudentIds = new Set(
    activeStudents.map((student) => student.id)
  );

  const activeEnrollments = enrollments.filter((enrollment) =>
    activeStudentIds.has(enrollment.student_id)
  );

  const studentIdsWithClass = new Set(
    activeEnrollments
      .filter((enrollment) => enrollment.class_id)
      .map((enrollment) => enrollment.student_id)
  );

  const studentsWithoutClass = activeStudents.filter(
    (student) => !studentIdsWithClass.has(student.id)
  );

  const assignmentsByTeacherId = new Map<string, Assignment[]>();

  assignments.forEach((assignment) => {
    const currentAssignments =
      assignmentsByTeacherId.get(assignment.teacher_id) ?? [];

    currentAssignments.push(assignment);

    assignmentsByTeacherId.set(assignment.teacher_id, currentAssignments);
  });

  const teachersWithoutAssignment = teachers.filter(
    (teacher) => (assignmentsByTeacherId.get(teacher.id) ?? []).length === 0
  );

  const enrollmentsByClassId = new Map<string, Enrollment[]>();

  activeEnrollments.forEach((enrollment) => {
    if (!enrollment.class_id) {
      return;
    }

    const currentEnrollments =
      enrollmentsByClassId.get(enrollment.class_id) ?? [];

    currentEnrollments.push(enrollment);

    enrollmentsByClassId.set(enrollment.class_id, currentEnrollments);
  });

  const assignmentsByClassId = new Map<string, Assignment[]>();

  assignments.forEach((assignment) => {
    const currentAssignments =
      assignmentsByClassId.get(assignment.class_id) ?? [];

    currentAssignments.push(assignment);

    assignmentsByClassId.set(assignment.class_id, currentAssignments);
  });

  const classRows: ClassRow[] = classes
    .map((classRoom) => {
      const classEnrollments = enrollmentsByClassId.get(classRoom.id) ?? [];
      const classAssignments = assignmentsByClassId.get(classRoom.id) ?? [];
      const uniqueTeacherIds = new Set(
        classAssignments.map((assignment) => assignment.teacher_id)
      );

      const expectedMonthlyFee = classEnrollments.reduce(
        (total, enrollment) => total + toNumber(enrollment.monthly_fee),
        0
      );

      return {
        classRoom,
        studentCount: classEnrollments.length,
        teacherCount: uniqueTeacherIds.size,
        expectedMonthlyFee,
        hasResponsibleTeacher: classAssignments.some(
          (assignment) => assignment.assignment_role === "responsible_tdb"
        ),
        hasQuranTeacher: classAssignments.some(
          (assignment) => assignment.assignment_role === "quran_teacher"
        ),
      };
    })
    .sort((first, second) => {
      if (first.studentCount !== second.studentCount) {
        return second.studentCount - first.studentCount;
      }

      return first.classRoom.name.localeCompare(
        second.classRoom.name,
        "tr-TR"
      );
    });

  const classesWithoutStudents = classRows.filter(
    (row) => row.studentCount === 0
  );


  const classesWithMissingRole = classRows.filter(
    (row) => !row.hasResponsibleTeacher || !row.hasQuranTeacher
  );

  const totalExpectedMonthlyFee = classRows.reduce(
    (total, row) => total + row.expectedMonthlyFee,
    0
  );

  const currentAcademicYear = getCurrentAcademicYear();
  const nextAcademicYear = getNextAcademicYear(currentAcademicYear);

  const summaryCards: {
    title: string;
    value: string;
    description: string;
    tone: StatCardTone;
  }[] = [
    {
      title: "AKTİF ÖĞRENCİ",
      value: activeStudents.length.toString(),
      description: "Yeni dönem planlamasında dikkate alınacak öğrenciler",
      tone: "brand",
    },
    {
      title: "AKTİF SINIF",
      value: classes.length.toString(),
      description: "Mevcut aktif sınıf yapısı",
      tone: "blue",
    },
    {
      title: "AKTİF ÖĞRETMEN",
      value: teachers.length.toString(),
      description: "Yeni dönem için görev verilebilecek öğretmenler",
      tone: "violet",
    },
    {
      title: "AYLIK AİDAT BEKLENTİSİ",
      value: formatEuro(totalExpectedMonthlyFee),
      description: "Aktif kayıtların toplam aylık aidat beklentisi",
      tone: "emerald",
    },
  ];

  const riskCards: {
    title: string;
    value: string;
    description: string;
    tone: StatCardTone;
  }[] = [
    {
      title: "SINIFSIZ ÖĞRENCİ",
      value: studentsWithoutClass.length.toString(),
      description: "Aktif ama sınıf/kurs kaydı olmayan öğrenciler",
      tone: studentsWithoutClass.length > 0 ? "red" : "emerald",
    },
    {
      title: "GÖREVSİZ ÖĞRETMEN",
      value: teachersWithoutAssignment.length.toString(),
      description: "Aktif ama sınıf görevi bulunmayan öğretmenler",
      tone: teachersWithoutAssignment.length > 0 ? "amber" : "emerald",
    },
    {
      title: "ÖĞRENCİSİZ SINIF",
      value: classesWithoutStudents.length.toString(),
      description: "Aktif ama öğrencisi olmayan sınıflar",
      tone: classesWithoutStudents.length > 0 ? "amber" : "emerald",
    },
    {
      title: "EKSİK GÖREV TANIMI",
      value: classesWithMissingRole.length.toString(),
      description: "Sorumlu veya Kur’an öğretmeni eksik sınıflar",
      tone: classesWithMissingRole.length > 0 ? "red" : "emerald",
    },
  ];

  return (
    <main className="min-h-screen bg-slate-100 p-6 text-slate-900 md:p-10">
      <div className="mx-auto max-w-[1500px]">
        <PageHeader
          eyebrow="DÖNEM YÖNETİMİ"
          title="Dönem Sonu / Yeni Dönem Hazırlığı"
          description={`Mevcut dönem: ${currentAcademicYear}. Yeni dönem hedefi: ${
            nextAcademicYear || "belirlenecek"
          }. Öğrenci, sınıf ve öğretmen hazırlığını tek ekrandan kontrol et.`}
          actions={
            <div className="flex flex-wrap justify-end gap-2">
              <Link
                href="/siniflar/yeni"
                className="inline-flex h-11 items-center justify-center rounded-xl bg-violet-600 px-4 text-sm font-bold text-white transition hover:bg-violet-700"
              >
                + Yeni Sınıf
              </Link>

              <Link
                href="/ogretmenler/yeni"
                className="inline-flex h-11 items-center justify-center rounded-xl bg-emerald-600 px-4 text-sm font-bold text-white transition hover:bg-emerald-700"
              >
                + Yeni Öğretmen
              </Link>

              <Link
                href="/ogrenciler"
                className="inline-flex h-11 items-center justify-center rounded-xl bg-sky-600 px-4 text-sm font-bold text-white transition hover:bg-sky-700"
              >
                Öğrencileri Yönet
              </Link>
            </div>
          }
        />

        {databaseError && (
          <div className="mb-6 rounded-xl border border-red-200 bg-red-50 p-4 text-red-800">
            <p className="font-bold">Dönem verileri alınamadı.</p>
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

        <section className="mb-8 grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
          {riskCards.map((card) => (
            <StatCard
              key={card.title}
              title={card.title}
              value={card.value}
              description={card.description}
              tone={card.tone}
            />
          ))}
        </section>

        <section className="mb-8 grid gap-6 lg:grid-cols-3">
          <SectionCard
            eyebrow="HIZLI AKIŞ"
            title="Yeni Dönem Kurulumu"
            description="Yeni dönem için temel hazırlıkları buradan başlat."
          >
            <div className="space-y-3">
              <Link
                href="/siniflar/yeni"
                className="flex items-center justify-between rounded-2xl border border-violet-100 bg-violet-50 p-4 font-bold text-violet-800 transition hover:bg-violet-100"
              >
                <span>Yeni sınıf oluştur</span>
                <span>→</span>
              </Link>

              <Link
                href="/ogretmenler/yeni"
                className="flex items-center justify-between rounded-2xl border border-emerald-100 bg-emerald-50 p-4 font-bold text-emerald-800 transition hover:bg-emerald-100"
              >
                <span>Yeni öğretmen oluştur</span>
                <span>→</span>
              </Link>

              <Link
                href="/siniflar"
                className="flex items-center justify-between rounded-2xl border border-sky-100 bg-sky-50 p-4 font-bold text-sky-800 transition hover:bg-sky-100"
              >
                <span>Sınıflara öğretmen ata</span>
                <span>→</span>
              </Link>
            </div>
          </SectionCard>

          <SectionCard
            eyebrow="ÖĞRENCİ HAZIRLIĞI"
            title="Sınıfsız Öğrenciler"
            description="Aktif olduğu hâlde sınıf/kurs kaydı olmayan öğrenciler."
          >
            {studentsWithoutClass.length > 0 ? (
              <div className="space-y-3">
                {studentsWithoutClass.slice(0, 8).map((student) => (
                  <Link
                    key={student.id}
                    href={`/ogrenciler/${student.id}/sinif-kurs`}
                    className="flex items-center justify-between rounded-2xl border border-red-100 bg-red-50 p-4 font-bold text-red-800 transition hover:bg-red-100"
                  >
                    <span>
                      {student.first_name} {student.last_name}
                    </span>
                    <span>Sınıf ata →</span>
                  </Link>
                ))}

                {studentsWithoutClass.length > 8 && (
                  <p className="text-sm font-semibold text-slate-500">
                    +{studentsWithoutClass.length - 8} öğrenci daha var.
                  </p>
                )}
              </div>
            ) : (
              <EmptyState
                title="Sınıfsız öğrenci yok"
                description="Tüm aktif öğrencilerin sınıf/kurs kaydı bulunuyor."
              />
            )}
          </SectionCard>

          <SectionCard
            eyebrow="ÖĞRETMEN HAZIRLIĞI"
            title="Görevsiz Öğretmenler"
            description="Aktif olduğu hâlde sınıf görevi olmayan öğretmenler."
          >
            {teachersWithoutAssignment.length > 0 ? (
              <div className="space-y-3">
                {teachersWithoutAssignment.slice(0, 8).map((teacher) => (
                  <Link
                    key={teacher.id}
                    href="/siniflar"
                    className="flex items-center justify-between rounded-2xl border border-amber-100 bg-amber-50 p-4 font-bold text-amber-800 transition hover:bg-amber-100"
                  >
                    <span>{teacher.display_name}</span>
                    <span>Sınıf seç →</span>
                  </Link>
                ))}

                {teachersWithoutAssignment.length > 8 && (
                  <p className="text-sm font-semibold text-slate-500">
                    +{teachersWithoutAssignment.length - 8} öğretmen daha var.
                  </p>
                )}
              </div>
            ) : (
              <EmptyState
                title="Görevsiz öğretmen yok"
                description="Tüm aktif öğretmenlerin en az bir sınıf görevi bulunuyor."
              />
            )}
          </SectionCard>
        </section>

        <SectionCard
          eyebrow="SINIF BAZLI KONTROL"
          title="Dönem Sınıf Hazırlığı"
          description="Her sınıfın öğrenci sayısı, öğretmen görevi ve aylık aidat beklentisi."
        >
          {classRows.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[1100px] border-collapse text-left">
                <thead>
                  <tr className="border-b border-slate-200 text-sm text-slate-500">
                    <th className="pb-3 font-semibold">Sınıf</th>
                    <th className="pb-3 font-semibold">Akademik Yıl</th>
                    <th className="pb-3 font-semibold">Program</th>
                    <th className="pb-3 font-semibold">Öğrenci</th>
                    <th className="pb-3 font-semibold">Öğretmen</th>
                    <th className="pb-3 font-semibold">Görev Durumu</th>
                    <th className="pb-3 font-semibold">Aylık Beklenen</th>
                    <th className="pb-3 font-semibold">İşlem</th>
                  </tr>
                </thead>

                <tbody>
                  {classRows.map((row) => {
                    const hasMissingRole =
                      !row.hasResponsibleTeacher || !row.hasQuranTeacher;

                    return (
                      <tr
                        key={row.classRoom.id}
                        className="border-b border-slate-100 transition hover:bg-slate-50 last:border-0"
                      >
                        <td className="py-4 font-bold">
                          <Link
                            href={`/siniflar/${row.classRoom.id}`}
                            className="text-slate-900 transition hover:text-blue-600 hover:underline"
                          >
                            {row.classRoom.name}
                          </Link>

                          {row.classRoom.room && (
                            <p className="mt-1 text-xs text-slate-500">
                              {row.classRoom.room}
                            </p>
                          )}
                        </td>

                        <td className="py-4 text-slate-600">
                          {row.classRoom.academic_year}
                        </td>

                        <td className="py-4 text-slate-600">
                          {row.classRoom.meeting_day}{" "}
                          {formatTimeRange(
                            row.classRoom.start_time,
                            row.classRoom.end_time
                          )}
                        </td>

                        <td className="py-4 font-bold">
                          {row.studentCount}
                        </td>

                        <td className="py-4 font-bold">
                          {row.teacherCount}
                        </td>

                        <td className="py-4">
                          <div className="flex flex-wrap gap-2">
                            <span
                              className={`rounded-full px-3 py-1 text-xs font-bold ${statusBadgeClass(
                                !row.hasResponsibleTeacher
                              )}`}
                            >
                              TDB{" "}
                              {row.hasResponsibleTeacher ? "var" : "eksik"}
                            </span>

                            <span
                              className={`rounded-full px-3 py-1 text-xs font-bold ${statusBadgeClass(
                                !row.hasQuranTeacher
                              )}`}
                            >
                              Kur’an{" "}
                              {row.hasQuranTeacher ? "var" : "eksik"}
                            </span>
                          </div>
                        </td>

                        <td className="py-4 font-bold text-emerald-700">
                          {formatEuro(row.expectedMonthlyFee)}
                        </td>

                        <td className="py-4">
                          <div className="flex flex-col gap-2">
                            <Link
                              href={`/siniflar/${row.classRoom.id}`}
                              className="text-sm font-bold text-blue-600 hover:underline"
                            >
                              Detay
                            </Link>

                            {hasMissingRole && (
                              <Link
                                href={`/siniflar/${row.classRoom.id}/ogretmen-ata`}
                                className="text-sm font-bold text-emerald-700 hover:underline"
                              >
                                Öğretmen Ata
                              </Link>
                            )}

                            <Link
                              href={`/ogrenciler?classId=${row.classRoom.id}`}
                              className="text-sm font-bold text-sky-700 hover:underline"
                            >
                              Öğrenciler
                            </Link>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <EmptyState
              title="Aktif sınıf bulunamadı"
              description="Yeni dönem planlaması için önce aktif sınıf oluşturmalısın."
              action={
                <Link
                  href="/siniflar/yeni"
                  className="inline-flex rounded-xl bg-violet-600 px-5 py-3 font-bold text-white transition hover:bg-violet-700"
                >
                  + Yeni Sınıf Oluştur
                </Link>
              }
            />
          )}
        </SectionCard>
      </div>
    </main>
  );
}