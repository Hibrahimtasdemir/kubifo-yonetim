import Link from "next/link";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { requireAnyRole } from "@/lib/auth";
import PageHeader from "@/components/ui/PageHeader";
import StatCard from "@/components/ui/StatCard";
import SectionCard from "@/components/ui/SectionCard";
import EmptyState from "@/components/ui/EmptyState";
import ToastNotification from "@/components/ui/ToastNotification";
import StatusPill from "@/components/ui/StatusPill";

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

type FeeStatus = "paid" | "partial" | "unpaid";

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

function feeStatusTone(status: FeeStatus) {
  if (status === "paid") {
    return "success" as const;
  }

  if (status === "partial") {
    return "warning" as const;
  }

  return "danger" as const;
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

function studentStatusTone(isActive: boolean) {
  return isActive
    ? ("success" as const)
    : ("neutral" as const);
}

function studentStatusLabel(isActive: boolean) {
  return isActive ? "Aktif" : "Pasif";
}

function getStudentListSuccessMessage(success?: string) {
  const messages: Record<string, string> = {
    "1": "Öğrenci kaydı başarıyla oluşturuldu.",
    "student-created": "Öğrenci kaydı başarıyla oluşturuldu.",
    "student-deleted": "Öğrenci kaydı tamamen silindi.",
    "student-archived": "Öğrenci arşive alındı.",
  };

  return success ? messages[success] ?? null : null;
}

export default async function StudentsPage({
  searchParams,
}: StudentsPageProps) {
  await requireAnyRole("admin", "finance");

  const { success, classId, teacherId, onlyOutstanding, q } =
    await searchParams;

  const successMessage = getStudentListSuccessMessage(success);
  const searchQuery =
    q?.trim().toLocaleLowerCase("tr-TR") ?? "";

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
      .select(
        "student_id, payment_type, status, amount, for_month"
      )
      .eq("payment_type", "course_fee")
      .eq("status", "posted")
      .eq("for_month", currentMonth),

    supabaseAdmin
      .from("student_guardians")
      .select(
        "student_id, is_primary, guardians(first_name, last_name)"
      )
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
      .select(
        "class_id, teacher_id, assignment_role, is_active"
      )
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

  const studentRows =
    (studentsResponse.data ?? []) as StudentRow[];

  const enrollmentRows =
    (enrollmentsResponse.data ?? []) as unknown as EnrollmentRow[];

  const paymentRows =
    (paymentsResponse.data ?? []) as PaymentRow[];

  const guardianRows =
    (guardiansResponse.data ?? []) as unknown as GuardianLinkRow[];

  const classes =
    (classesResponse.data ?? []) as ClassRoom[];

  const teachers =
    (teachersResponse.data ?? []) as Teacher[];

  const assignments =
    (assignmentsResponse.data ?? []) as ClassTeacherAssignment[];

  const enrollmentByStudentId = new Map(
    enrollmentRows.map((enrollment) => [
      enrollment.student_id,
      enrollment,
    ])
  );

  const guardianByStudentId = new Map(
    guardianRows.map((guardian) => [
      guardian.student_id,
      guardian,
    ])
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
      .filter(
        (assignment) =>
          assignment.teacher_id === selectedTeacherId
      )
      .map((assignment) => assignment.class_id)
  );

  const students = studentRows.map((student) => {
    const enrollment = enrollmentByStudentId.get(student.id);
    const guardian = guardianByStudentId.get(student.id);

    const monthlyFee = enrollment?.monthly_fee ?? 0;
    const paidAmount =
      paymentAmountByStudentId.get(student.id) ?? 0;

    const outstandingAmount = Math.max(
      monthlyFee - paidAmount,
      0
    );

    let feeStatus: FeeStatus = "unpaid";

    if (paidAmount >= monthlyFee && monthlyFee > 0) {
      feeStatus = "paid";
    } else if (paidAmount > 0) {
      feeStatus = "partial";
    }

    return {
      ...student,
      classId: enrollment?.class_id ?? "",
      className:
        enrollment?.classes?.name ?? "Sınıf atanmamış",
      programName:
        enrollment?.courses?.name ??
        "Eğitim programı bilgisi yok",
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
      !selectedClassId ||
      student.classId === selectedClassId;

    const matchesTeacher =
      !selectedTeacherId ||
      (student.classId &&
        classIdsForSelectedTeacher.has(student.classId));

    const matchesOutstanding =
      !showOnlyOutstanding ||
      student.outstandingAmount > 0;

    const searchableText = [
      student.first_name,
      student.last_name,
      student.guardianName,
      student.className,
      student.programName,
    ]
      .join(" ")
      .toLocaleLowerCase("tr-TR");

    const matchesSearch =
      !searchQuery ||
      searchableText.includes(searchQuery);

    return (
      matchesClass &&
      matchesTeacher &&
      matchesOutstanding &&
      matchesSearch
    );
  });

  const hasActiveFilter = Boolean(
    selectedClassId ||
      selectedTeacherId ||
      showOnlyOutstanding ||
      searchQuery
  );

  const studentsWithOutstanding = students.filter(
    (student) => student.outstandingAmount > 0
  );

  const totalOutstandingAmount =
    studentsWithOutstanding.reduce(
      (total, student) =>
        total + student.outstandingAmount,
      0
    );

  const studentsWithoutClassCount = students.filter(
    (student) => !student.classId
  ).length;

  const studentSummaryCards = [
    {
      title: "AKTİF ÖĞRENCİ",
      value: students.length.toString(),
      description: "Sistemde kayıtlı aktif öğrenciler",
      tone: "brand",
    },
    {
      title: "GÖSTERİLEN",
      value: filteredStudents.length.toString(),
      description: hasActiveFilter
        ? "Filtreye uygun öğrenci sayısı"
        : "Listelenen aktif öğrenci sayısı",
      tone: "blue",
    },
    {
      title: "AÇIK AİDAT",
      value: formatEuro(totalOutstandingAmount),
      description: `${formatMonthLabel(
        currentMonth
      )} dönemi açık tutar`,
      tone: "red",
    },
    {
      title: "SINIFSIZ ÖĞRENCİ",
      value: studentsWithoutClassCount.toString(),
      description:
        "Aktif olup sınıfa bağlanmamış öğrenciler",
      tone:
        studentsWithoutClassCount > 0
          ? "amber"
          : "emerald",
    },
  ] as const;

  return (
    <main className="min-h-screen bg-slate-100 p-6 text-slate-900 md:p-10">
      <div className="mx-auto max-w-[1500px]">
        <PageHeader
          eyebrow="ÖĞRENCİ YÖNETİMİ"
          title="Öğrenciler"
          description={`Sınıf, öğretmen, eğitim programı ve ${formatMonthLabel(
            currentMonth
          )} aidat durumuna göre öğrenci takibi.`}
          actions={
            <Link
              href="/ogrenciler/yeni"
              className="inline-flex h-12 items-center justify-center rounded-xl bg-blue-600 px-5 text-sm font-bold text-white transition hover:bg-blue-700"
            >
              + Yeni Öğrenci Ekle
            </Link>
          }
        />

        <section className="mb-8 grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
          {studentSummaryCards.map((card) => (
            <StatCard
              key={card.title}
              title={card.title}
              value={card.value}
              description={card.description}
              tone={card.tone}
            />
          ))}
        </section>

        {successMessage && (
          <ToastNotification
            type="success"
            title={successMessage}
            description={
              success === "1" ||
              success === "student-created"
                ? "Öğrenci, veli, eğitim programı ve sınıf kaydı veritabanına eklendi."
                : undefined
            }
          />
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

        <SectionCard
          eyebrow="ÖĞRENCİ LİSTESİ"
          title="Kayıtlı Öğrenciler"
          description={
            hasActiveFilter
              ? `Filtreye uygun ${filteredStudents.length} aktif öğrenci gösteriliyor.`
              : `Toplam ${filteredStudents.length} aktif öğrenci gösteriliyor.`
          }
        >
          <form
            action="/ogrenciler"
            className="mb-6 rounded-3xl border border-slate-200 bg-slate-50 p-4"
          >
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-[minmax(220px,1.3fr)_minmax(145px,0.75fr)_minmax(165px,0.85fr)_minmax(190px,0.95fr)_auto_auto] xl:items-end">
              <div className="min-w-0">
                <label
                  htmlFor="q"
                  className="mb-2 block text-sm font-black tracking-wide text-slate-700"
                >
                  Öğrenci veya veli ara
                </label>

                <input
                  id="q"
                  name="q"
                  type="search"
                  defaultValue={q ?? ""}
                  placeholder="Örn. Ali Sami"
                  className="h-11 w-full min-w-0 rounded-xl border border-slate-200 bg-white px-3 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                />
              </div>

              <div className="min-w-0">
                <label
                  htmlFor="classId"
                  className="mb-2 block text-sm font-black tracking-wide text-slate-700"
                >
                  Sınıf
                </label>

                <select
                  id="classId"
                  name="classId"
                  defaultValue={selectedClassId}
                  className="h-11 w-full min-w-0 rounded-xl border border-slate-200 bg-white px-3 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                >
                  <option value="">Tüm sınıflar</option>

                  {classes.map((classRoom) => (
                    <option
                      key={classRoom.id}
                      value={classRoom.id}
                    >
                      {classRoom.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="min-w-0">
                <label
                  htmlFor="teacherId"
                  className="mb-2 block text-sm font-black tracking-wide text-slate-700"
                >
                  Öğretmen
                </label>

                <select
                  id="teacherId"
                  name="teacherId"
                  defaultValue={selectedTeacherId}
                  className="h-11 w-full min-w-0 rounded-xl border border-slate-200 bg-white px-3 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                >
                  <option value="">
                    Tüm öğretmenler
                  </option>

                  {teachers.map((teacher) => (
                    <option
                      key={teacher.id}
                      value={teacher.id}
                    >
                      {teacher.display_name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="min-w-0">
                <label
                  htmlFor="onlyOutstanding"
                  className="mb-2 block text-sm font-black tracking-wide text-slate-700"
                >
                  Aidat durumu
                </label>

                <select
                  id="onlyOutstanding"
                  name="onlyOutstanding"
                  defaultValue={
                    showOnlyOutstanding ? "1" : ""
                  }
                  className="h-11 w-full min-w-0 rounded-xl border border-slate-200 bg-white px-3 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                >
                  <option value="">
                    Tüm öğrenciler
                  </option>

                  <option value="1">
                    Sadece açık / kısmi aidatlar
                  </option>
                </select>
              </div>

              <button
                type="submit"
                className="inline-flex h-11 items-center justify-center rounded-xl bg-slate-800 px-5 text-sm font-bold text-white transition hover:bg-slate-900"
              >
                Filtrele
              </button>

              <Link
                href="/ogrenciler"
                className="inline-flex h-11 items-center justify-center rounded-xl border border-slate-200 bg-white px-5 text-sm font-bold text-slate-700 transition hover:bg-slate-100"
              >
                Temizle
              </Link>
            </div>
          </form>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[1250px] border-collapse text-left">
              <thead>
                <tr className="border-b border-slate-200 text-sm text-slate-500">
                  <th className="pb-3 font-semibold">
                    Öğrenci
                  </th>

                  <th className="pb-3 font-semibold">
                    Veli
                  </th>

                  <th className="pb-3 font-semibold">
                    Sınıf
                  </th>

                  <th className="pb-3 font-semibold">
                    Eğitim Programı
                  </th>

                  <th className="pb-3 font-semibold">
                    Aylık Aidat
                  </th>

                  <th className="pb-3 font-semibold">
                    Bu Ay Aidat Durumu
                  </th>

                  <th className="pb-3 font-semibold">
                    Kayıt Durumu
                  </th>

                  <th className="pb-3 font-semibold">
                    İşlem
                  </th>
                </tr>
              </thead>

              <tbody>
                {filteredStudents.length > 0 ? (
                  filteredStudents.map((student) => (
                    <tr
                      key={student.id}
                      className="border-b border-slate-100 transition hover:bg-slate-50 last:border-0"
                    >
                      <td className="py-4 font-semibold">
                        <Link
                          href={`/ogrenciler/${student.id}`}
                          className="text-slate-900 transition hover:text-blue-600 hover:underline"
                        >
                          {student.first_name}{" "}
                          {student.last_name}
                        </Link>
                      </td>

                      <td className="py-4 text-slate-600">
                        {student.guardianName}
                      </td>

                      <td className="py-4">
                        <StatusPill
                          tone={
                            student.classId
                              ? "violet"
                              : "warning"
                          }
                        >
                          {student.className}
                        </StatusPill>
                      </td>

                      <td className="py-4 text-slate-600">
                        {student.programName}
                      </td>

                      <td className="py-4 font-bold">
                        {formatEuro(student.monthlyFee)}
                      </td>

                      <td className="py-4">
                        <StatusPill
                          tone={feeStatusTone(
                            student.feeStatus
                          )}
                        >
                          {feeStatusLabel(
                            student.feeStatus
                          )}
                        </StatusPill>

                        <p className="mt-2 text-xs text-slate-500">
                          Ödenen:{" "}
                          {formatEuro(student.paidAmount)}
                        </p>

                        {student.outstandingAmount > 0 && (
                          <p className="mt-1 text-xs font-semibold text-red-600">
                            Açık:{" "}
                            {formatEuro(
                              student.outstandingAmount
                            )}
                          </p>
                        )}
                      </td>

                      <td className="py-4">
                        <StatusPill
                          tone={studentStatusTone(
                            student.is_active
                          )}
                        >
                          {studentStatusLabel(
                            student.is_active
                          )}
                        </StatusPill>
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
                    <td colSpan={8} className="py-8">
                      <EmptyState
                        title="Öğrenci bulunamadı"
                        description={
                          hasActiveFilter
                            ? "Seçili filtrelere uygun aktif öğrenci bulunamadı. Filtreleri temizleyerek tüm öğrencileri tekrar görüntüleyebilirsin."
                            : "Henüz aktif öğrenci kaydı bulunmuyor. İlk öğrenci kaydını oluşturarak başlayabilirsin."
                        }
                        action={
                          hasActiveFilter ? (
                            <Link
                              href="/ogrenciler"
                              className="inline-flex rounded-xl border border-slate-200 bg-white px-5 py-3 font-bold text-slate-700 transition hover:bg-slate-100"
                            >
                              Filtreleri Temizle
                            </Link>
                          ) : (
                            <Link
                              href="/ogrenciler/yeni"
                              className="inline-flex rounded-xl bg-blue-600 px-5 py-3 font-bold text-white transition hover:bg-blue-700"
                            >
                              + Yeni Öğrenci Ekle
                            </Link>
                          )
                        }
                      />
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </SectionCard>
      </div>
    </main>
  );
}