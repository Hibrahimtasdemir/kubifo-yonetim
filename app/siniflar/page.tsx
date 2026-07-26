import Link from "next/link";
import { redirect } from "next/navigation";
import { requireAnyRole } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";
import PageHeader from "@/components/ui/PageHeader";
import StatCard from "@/components/ui/StatCard";
import SectionCard from "@/components/ui/SectionCard";
import EmptyState from "@/components/ui/EmptyState";
import ToastNotification from "@/components/ui/ToastNotification";
import StatusPill from "@/components/ui/StatusPill";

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

type SummaryCardTone =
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
  tone: SummaryCardTone;
};

type ClassesPageProps = {
  searchParams: Promise<{
    success?: string;
    error?: string;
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

function formatTeacherList(teachers: string[]) {
  return teachers.join(", ");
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

function getClassSuccessMessage(success?: string) {
  const messages: Record<string, string> = {
    "class-created": "Yeni sınıf başarıyla oluşturuldu.",
    "class-updated": "Sınıf bilgileri başarıyla güncellendi.",
    "class-archived": "Sınıf başarıyla arşive alındı.",
    "class-restored": "Sınıf yeniden aktif hâle getirildi.",
    "class-deleted": "Sınıf kalıcı olarak silindi.",
  };

  return success ? messages[success] ?? null : null;
}

function getClassErrorMessage(error?: string) {
  const messages: Record<string, string> = {
    "class-not-found": "Sınıf bulunamadı.",
    "class-create-failed":
      "Sınıf oluşturulamadı. Lütfen tekrar dene.",
    "class-update-failed":
      "Sınıf güncellenemedi. Lütfen tekrar dene.",
    "class-archive-failed":
      "Sınıf arşive alınamadı. Lütfen tekrar dene.",
  };

  return error
    ? messages[error] ?? "İşlem sırasında bir hata oluştu."
    : null;
}

export default async function ClassesPage({
  searchParams,
}: ClassesPageProps) {
  const currentUser = await requireAnyRole(
    "admin",
    "finance",
    "teacher"
  );

  const { success, error } = await searchParams;

  const successMessage = getClassSuccessMessage(success);
  const errorMessage = getClassErrorMessage(error);

  const isTeacher = currentUser.role === "teacher";
  const isAdmin = currentUser.role === "admin";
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

  const enrollments =
    (enrollmentsResponse.data ?? []) as EnrollmentRow[];

  const payments = (paymentsResponse.data ?? []) as PaymentRow[];

  const classes = (classesResponse.data ?? []) as ClassRoom[];

  const teachers = (teachersResponse.data ?? []) as Teacher[];

  const assignments =
    (assignmentsResponse.data ?? []) as ClassTeacherAssignment[];

  const activeStudentIds = new Set(
    students.map((student) => student.id)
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

  const summaryByClassId = new Map<string, ClassSummary>();

  classes.forEach((classRoom) => {
    summaryByClassId.set(
      classRoom.id,
      createEmptyClassSummary()
    );
  });

  enrollments.forEach((enrollment) => {
    if (
      !enrollment.class_id ||
      !activeStudentIds.has(enrollment.student_id)
    ) {
      return;
    }

    const summary =
      summaryByClassId.get(enrollment.class_id) ??
      createEmptyClassSummary();

    const monthlyFee = Number(enrollment.monthly_fee);

    const paidAmount =
      paymentAmountByStudentId.get(enrollment.student_id) ?? 0;

    const outstandingAmount = Math.max(
      monthlyFee - paidAmount,
      0
    );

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
    teachers.map((teacher) => [
      teacher.id,
      teacher.display_name,
    ])
  );

  const teacherInfoByClassId = new Map<
    string,
    {
      responsibleTeachers: string[];
      quranTeachers: string[];
    }
  >();

  assignments.forEach((assignment) => {
    const teacherName = teacherById.get(
      assignment.teacher_id
    );

    if (!teacherName) {
      return;
    }

    const currentInfo =
      teacherInfoByClassId.get(assignment.class_id) ?? {
        responsibleTeachers: [],
        quranTeachers: [],
      };

    if (
      assignment.assignment_role === "responsible_tdb"
    ) {
      currentInfo.responsibleTeachers.push(teacherName);
    }

    if (
      assignment.assignment_role === "quran_teacher"
    ) {
      currentInfo.quranTeachers.push(teacherName);
    }

    teacherInfoByClassId.set(
      assignment.class_id,
      currentInfo
    );
  });

  const totalStudents = Array.from(
    summaryByClassId.values()
  ).reduce(
    (total, summary) => total + summary.studentCount,
    0
  );

  const totalExpectedAmount = Array.from(
    summaryByClassId.values()
  ).reduce(
    (total, summary) => total + summary.expectedAmount,
    0
  );

  const totalOutstandingAmount = Array.from(
    summaryByClassId.values()
  ).reduce(
    (total, summary) => total + summary.outstandingAmount,
    0
  );

  const classSummaryCards: SummaryCard[] = [
    {
      title: isTeacher ? "GÖREVLİ SINIF" : "AKTİF SINIF",
      value: classes.length.toString(),
      description: isTeacher
        ? "Size atanmış aktif sınıflar"
        : "Cumartesi programındaki sınıflar",
      tone: "brand",
    },
    {
      title: "TOPLAM ÖĞRENCİ",
      value: totalStudents.toString(),
      description: isTeacher
        ? "Görevli olduğunuz sınıflardaki öğrenciler"
        : "Sınıfa atanmış aktif öğrenciler",
      tone: "blue",
    },
  ];

  if (!isTeacher) {
    classSummaryCards.push(
      {
        title: "BU AY BEKLENEN AİDAT",
        value: formatEuro(totalExpectedAmount),
        description: `${formatMonthLabel(currentMonth)} toplamı`,
        tone: "emerald",
      },
      {
        title: "BU AY AÇIK AİDAT",
        value: formatEuro(totalOutstandingAmount),
        description: "Kısmi ve hiç ödenmeyen aidatlar",
        tone:
          totalOutstandingAmount > 0 ? "red" : "emerald",
      }
    );
  }

  return (
    <main className="min-h-screen overflow-x-clip bg-slate-100 p-4 text-slate-900 sm:p-6 md:p-8">
      <div className="mx-auto max-w-[1500px]">
        <PageHeader
          eyebrow="SINIF YÖNETİMİ"
          title={isTeacher ? "Sınıflarım" : "Sınıflar"}
          description={
            isTeacher
              ? "Yalnızca görevli olduğun sınıfları ve yoklama işlemlerini takip edebilirsin."
              : "Sınıf, öğretmen, öğrenci sayısı ve aidat durumunu tek ekrandan takip et."
          }
          actions={
            !isTeacher ? (
              <div className="grid w-full gap-2 sm:flex sm:w-auto sm:flex-wrap sm:justify-end">
                {isAdmin && (
                  <Link
                    href="/siniflar/yeni"
                    className="inline-flex h-11 items-center justify-center rounded-xl bg-violet-600 px-4 text-sm font-bold text-white transition hover:bg-violet-700"
                  >
                    + Yeni Sınıf Ekle
                  </Link>
                )}

                {isAdmin && (
                  <Link
                    href="/siniflar/arsiv"
                    className="inline-flex h-11 items-center justify-center rounded-xl border border-amber-200 bg-amber-50 px-4 text-sm font-bold text-amber-700 transition hover:bg-amber-100"
                  >
                    Arşivlenmiş Sınıflar
                  </Link>
                )}

                <Link
                  href="/ogrenciler"
                  className="inline-flex h-11 items-center justify-center rounded-xl bg-blue-600 px-4 text-sm font-bold text-white transition hover:bg-blue-700"
                >
                  Öğrenci Listesine Git
                </Link>
              </div>
            ) : null
          }
        />

        {successMessage && (
          <ToastNotification
            key={success}
            type="success"
            title={successMessage}
            description={
              success === "class-created"
                ? "Şimdi sınıf detayından öğretmen ataması yapabilirsin."
                : success === "class-archived"
                  ? "Sınıf aktif programdan kaldırıldı ve bağlı kayıtlar seçimine göre düzenlendi."
                  : success === "class-restored"
                    ? "Sınıf yeniden aktif programa eklendi."
                    : undefined
            }
          />
        )}

        {errorMessage && (
          <ToastNotification
            type="error"
            title="İşlem tamamlanamadı."
            description={errorMessage}
          />
        )}

        {databaseError && (
          <div className="mb-6 rounded-xl border border-red-200 bg-red-50 p-4 text-red-800">
            <p className="font-bold">
              Sınıf verileri alınamadı.
            </p>

            <p className="mt-1 text-sm">
              VS Code terminalindeki hata mesajını kontrol et.
            </p>
          </div>
        )}

        <section
          className={`mb-8 grid gap-5 sm:grid-cols-2 ${
            isTeacher
              ? "xl:grid-cols-2"
              : "xl:grid-cols-4"
          }`}
        >
          {classSummaryCards.map((card) => (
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
          eyebrow="CUMARTESİ PROGRAMI"
          title={
            isTeacher
              ? "Görevli Olduğum Sınıflar"
              : `${formatMonthLabel(
                  currentMonth
                )} Sınıf Durumu`
          }
          description={
            isTeacher
              ? "Sınıf detayına girerek yoklama alabilir ve önceki yoklamaları kontrol edebilirsin."
              : "Her kartta sınıf sorumluları, öğrenci sayısı ve aidat özeti bulunur."
          }
        >
          <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
            {classes.length > 0 ? (
              classes.map((classRoom) => {
                const summary =
                  summaryByClassId.get(classRoom.id) ??
                  createEmptyClassSummary();

                const teacherInfo =
                  teacherInfoByClassId.get(classRoom.id) ?? {
                    responsibleTeachers: [],
                    quranTeachers: [],
                  };

                const responsibleTeachers = Array.from(
                  new Set(
                    teacherInfo.responsibleTeachers
                  )
                );

                const quranTeachers = Array.from(
                  new Set(teacherInfo.quranTeachers)
                );

                return (
                  <article
                    key={classRoom.id}
                    className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm transition duration-200 hover:-translate-y-0.5 hover:shadow-md motion-reduce:transform-none motion-reduce:transition-none"
                  >
                    <div className="flex min-w-0 flex-col gap-3 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
                      <div>
                        <p className="text-xs font-bold tracking-widest text-violet-600">
                          {classRoom.academic_year}
                        </p>

                        <h3 className="mt-2 text-xl font-bold">
                          {classRoom.name}
                        </h3>
                      </div>

                      <StatusPill
                        tone="info"
                        className="self-start text-sm sm:shrink-0"
                      >
                        {summary.studentCount} öğrenci
                      </StatusPill>
                    </div>

                    <div className="mt-5 space-y-4 text-sm">
                      <div>
                        <p className="text-slate-500">
                          Ders Zamanı
                        </p>

                        <p className="mt-1 font-semibold">
                          {classRoom.meeting_day}{" "}
                          {classRoom.start_time.slice(0, 5)}
                          –
                          {classRoom.end_time.slice(0, 5)}
                        </p>

                        {classRoom.room && (
                          <p className="mt-1 text-xs text-slate-500">
                            Derslik: {classRoom.room}
                          </p>
                        )}
                      </div>

                      <div>
                        <p className="text-slate-500">
                          Sorumlu / Temel Dini Bilgiler
                        </p>

                        {responsibleTeachers.length > 0 ? (
                          <p className="mt-1 font-semibold">
                            {formatTeacherList(
                              responsibleTeachers
                            )}
                          </p>
                        ) : (
                          <div className="mt-2">
                            <StatusPill tone="warning">
                              Atanmamış
                            </StatusPill>
                          </div>
                        )}
                      </div>

                      <div>
                        <p className="text-slate-500">
                          Kur’an Öğretmeni
                        </p>

                        {quranTeachers.length > 0 ? (
                          <p className="mt-1 font-semibold">
                            {formatTeacherList(
                              quranTeachers
                            )}
                          </p>
                        ) : (
                          <div className="mt-2">
                            <StatusPill tone="warning">
                              Atanmamış
                            </StatusPill>
                          </div>
                        )}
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
                                {formatEuro(
                                  summary.expectedAmount
                                )}
                              </p>
                            </div>

                            <div>
                              <p className="text-xs text-slate-500">
                                Açık
                              </p>

                              <p
                                className={`mt-1 font-bold ${
                                  summary.outstandingAmount > 0
                                    ? "text-red-600"
                                    : "text-emerald-700"
                                }`}
                              >
                                {formatEuro(
                                  summary.outstandingAmount
                                )}
                              </p>
                            </div>
                          </div>

                          <div className="mt-4 flex flex-wrap gap-2">
                            <StatusPill tone="success">
                              Tamamlandı:{" "}
                              {summary.completedCount}
                            </StatusPill>

                            <StatusPill tone="warning">
                              Kısmi: {summary.partialCount}
                            </StatusPill>

                            <StatusPill tone="danger">
                              Açık: {summary.unpaidCount}
                            </StatusPill>
                          </div>
                        </div>
                      )}
                    </div>

                    {isTeacher ? (
                      <div className="mt-6 grid gap-3 sm:grid-cols-2">
                        <Link
                          href={`/siniflar/${classRoom.id}`}
                          className="inline-flex h-11 items-center justify-center rounded-xl border border-violet-200 bg-violet-50 px-4 text-center text-sm font-bold text-violet-700 transition hover:bg-violet-100"
                        >
                          Sınıf Detayı
                        </Link>

                        <Link
                          href={`/siniflar/${classRoom.id}/yoklama`}
                          className="inline-flex h-11 items-center justify-center rounded-xl bg-violet-600 px-4 text-center text-sm font-bold text-white transition hover:bg-violet-700"
                        >
                          Yoklama Al
                        </Link>
                      </div>
                    ) : (
                      <div className="mt-6 space-y-3">
                        <Link
                          href={`/siniflar/${classRoom.id}`}
                          className="inline-flex h-11 w-full items-center justify-center rounded-xl bg-violet-600 px-4 text-center text-sm font-bold text-white transition hover:bg-violet-700"
                        >
                          Sınıf Detayı →
                        </Link>

                        <div className="grid gap-3 sm:grid-cols-2">
                          <Link
                            href={`/ogrenciler?classId=${classRoom.id}`}
                            className="inline-flex h-11 items-center justify-center rounded-xl border border-slate-200 bg-white px-4 text-center text-sm font-bold text-slate-700 transition hover:bg-slate-50"
                          >
                            Öğrencileri Gör
                          </Link>

                          <Link
                            href={`/ogrenciler?classId=${classRoom.id}&onlyOutstanding=1`}
                            className="inline-flex h-11 items-center justify-center rounded-xl bg-red-50 px-4 text-center text-sm font-bold text-red-700 transition hover:bg-red-100"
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
              <div className="col-span-full">
                <EmptyState
                  title={
                    isTeacher
                      ? "Atanmış sınıf bulunamadı"
                      : "Aktif sınıf bulunamadı"
                  }
                  description={
                    isTeacher
                      ? "Henüz sana atanmış aktif bir sınıf bulunmuyor. Yönetici tarafından sınıf ve öğretmen rolü bağlantısı yapılmalıdır."
                      : "Henüz aktif bir sınıf bulunmuyor. İlk sınıfı oluşturarak eğitim programını hazırlayabilirsin."
                  }
                  action={
                    !isTeacher && isAdmin ? (
                      <Link
                        href="/siniflar/yeni"
                        className="inline-flex rounded-xl bg-violet-600 px-5 py-3 font-bold text-white transition hover:bg-violet-700"
                      >
                        + Yeni Sınıf Ekle
                      </Link>
                    ) : undefined
                  }
                />
              </div>
            )}
          </div>
        </SectionCard>
      </div>
    </main>
  );
}