import Link from "next/link";
import { redirect } from "next/navigation";
import {
  getLocale,
  getTranslations,
} from "next-intl/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import {
  getTeacherAssignedClassIds,
  requireAnyRole,
} from "@/lib/auth";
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

type TeacherEnrollmentRow = {
  student_id: string;
  class_id: string | null;
  courses: {
    name: string;
  } | null;
};

type TeacherStudentRow = StudentRow & {
  classId: string;
  className: string;
  programName: string;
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

type FeeStatus =
  | "paid"
  | "partial"
  | "unpaid";

type StudentsPageProps = {
  searchParams: Promise<{
    success?: string;
    classId?: string;
    teacherId?: string;
    onlyOutstanding?: string;
    q?: string;
  }>;
};

const EMPTY_UUID = "00000000-0000-0000-0000-000000000000";

function getNumberLocale(locale: string) {
  return locale === "de"
    ? "de-DE"
    : "tr-TR";
}

function formatEuro(
  amount: number,
  locale: string
) {
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency: "EUR",
  }).format(amount);
}

function getTodayInBerlin() {
  const parts = new Intl.DateTimeFormat(
    "en-CA",
    {
      timeZone: "Europe/Berlin",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }
  ).formatToParts(new Date());

  const year = parts.find(
    (part) => part.type === "year"
  )?.value;

  const month = parts.find(
    (part) => part.type === "month"
  )?.value;

  const day = parts.find(
    (part) => part.type === "day"
  )?.value;

  return `${year}-${month}-${day}`;
}

function getCurrentMonthStart() {
  const [year, month] =
    getTodayInBerlin().split("-");

  return `${year}-${month}-01`;
}

function formatMonthLabel(
  dateValue: string,
  locale: string
) {
  const [year, month] =
    dateValue.split("-");

  return new Intl.DateTimeFormat(locale, {
    month: "long",
    year: "numeric",
  }).format(
    new Date(
      Number(year),
      Number(month) - 1,
      1
    )
  );
}

function normalizeSearchText(
  value: string
) {
  return value
    .normalize("NFKD")
    .replace(/\p{Diacritic}/gu, "")
    .replaceAll("ı", "i")
    .replaceAll("İ", "i")
    .toLocaleLowerCase("tr-TR");
}

function feeStatusTone(
  status: FeeStatus
) {
  if (status === "paid") {
    return "success" as const;
  }

  if (status === "partial") {
    return "warning" as const;
  }

  return "danger" as const;
}

function studentStatusTone(
  isActive: boolean
) {
  return isActive
    ? ("success" as const)
    : ("neutral" as const);
}

export default async function StudentsPage({
  searchParams,
}: StudentsPageProps) {
  const [
    currentUser,
    locale,
    t,
    common,
    actions,
    status,
  ] = await Promise.all([
    requireAnyRole("admin", "finance", "teacher"),
    getLocale(),
    getTranslations(
      "Students.list"
    ),
    getTranslations("Common"),
    getTranslations("Actions"),
    getTranslations("Status"),
  ]);

  const {
    success,
    classId,
    teacherId,
    onlyOutstanding,
    q,
  } = await searchParams;

  if (currentUser.role === "teacher") {
    if (!currentUser.teacherId) {
      redirect("/yetkisiz");
    }

    const assignedClassIds = await getTeacherAssignedClassIds(currentUser);
    const safeClassIds =
      assignedClassIds.length > 0 ? assignedClassIds : [EMPTY_UUID];

    const selectedOwnClassId =
      classId && assignedClassIds.includes(classId) ? classId : "";

    const [classesResponse, enrollmentsResponse] = await Promise.all([
      supabaseAdmin
        .from("classes")
        .select("id, name")
        .eq("is_active", true)
        .in("id", safeClassIds)
        .order("name"),
      supabaseAdmin
        .from("enrollments")
        .select("student_id, class_id, courses(name)")
        .eq("is_active", true)
        .in("class_id", safeClassIds),
    ]);

    const teacherEnrollments =
      (enrollmentsResponse.data ?? []) as unknown as TeacherEnrollmentRow[];

    const studentIds = Array.from(
      new Set(teacherEnrollments.map((enrollment) => enrollment.student_id))
    );

    const studentsResponse = await supabaseAdmin
      .from("students")
      .select("id, first_name, last_name, is_active")
      .eq("is_active", true)
      .in("id", studentIds.length > 0 ? studentIds : [EMPTY_UUID])
      .order("last_name")
      .order("first_name");

    const teacherDatabaseError =
      classesResponse.error ||
      enrollmentsResponse.error ||
      studentsResponse.error;

    if (teacherDatabaseError) {
      console.error("[Öğretmen öğrenci listesi veritabanı hatası]", {
        classesError: classesResponse.error,
        enrollmentsError: enrollmentsResponse.error,
        studentsError: studentsResponse.error,
      });
    }

    const ownClasses = (classesResponse.data ?? []) as ClassRoom[];
    const ownStudents = (studentsResponse.data ?? []) as StudentRow[];

    const classById = new Map(
      ownClasses.map((classRoom) => [classRoom.id, classRoom.name])
    );

    const enrollmentByStudentId = new Map(
      teacherEnrollments.map((enrollment) => [
        enrollment.student_id,
        enrollment,
      ])
    );

    const teacherStudents: TeacherStudentRow[] = ownStudents
      .flatMap((student) => {
        const enrollment = enrollmentByStudentId.get(student.id);

        if (!enrollment?.class_id) {
          return [];
        }

        return [
          {
            ...student,
            classId: enrollment.class_id,
            className:
              classById.get(enrollment.class_id) ??
              (locale === "de" ? "Klasse nicht gefunden" : "Sınıf bulunamadı"),
            programName:
              enrollment.courses?.name ??
              (locale === "de"
                ? "Kein Bildungsprogramm angegeben"
                : "Eğitim programı belirtilmemiş"),
          },
        ];
      })
      .sort((first, second) =>
        `${first.last_name} ${first.first_name}`.localeCompare(
          `${second.last_name} ${second.first_name}`,
          locale === "de" ? "de-DE" : "tr-TR"
        )
      );

    const teacherSearchQuery = normalizeSearchText(q?.trim() ?? "");

    const filteredTeacherStudents = teacherStudents.filter((student) => {
      const matchesClass =
        !selectedOwnClassId || student.classId === selectedOwnClassId;

      const searchableText = normalizeSearchText(
        [
          student.first_name,
          student.last_name,
          student.className,
          student.programName,
        ].join(" ")
      );

      const matchesSearch =
        !teacherSearchQuery || searchableText.includes(teacherSearchQuery);

      return matchesClass && matchesSearch;
    });

    const teacherHasActiveFilter = Boolean(
      selectedOwnClassId || teacherSearchQuery
    );

    const copy =
      locale === "de"
        ? {
            eyebrow: "BILDUNGSVERWALTUNG",
            title: "Meine Schüler",
            description:
              "Es werden nur aktive Schüler aus deinen zugewiesenen Klassen angezeigt. Finanz- und Kontaktdaten sind nicht sichtbar.",
            attendance: "Zur Anwesenheit",
            assignedClasses: "ZUGEWIESENE KLASSEN",
            assignedClassesDescription: "Aktive Klassen in deinem Aufgabenbereich",
            ownStudents: "MEINE SCHÜLER",
            ownStudentsDescription: "Aktive Schüler in deinen Klassen",
            displayed: "ANGEZEIGT",
            displayedDescription: teacherHasActiveFilter
              ? "Schüler, die den Filtern entsprechen"
              : "Alle Schüler in deinem Aufgabenbereich",
            sectionEyebrow: "SCHÜLERLISTE",
            sectionTitle: "Schüler meiner Klassen",
            sectionDescription: `${filteredTeacherStudents.length} Schüler werden angezeigt.`,
            classAction: "Klasse öffnen",
            emptyTitle: "Keine Schüler gefunden",
            emptyDescription: teacherHasActiveFilter
              ? "Für die gewählten Filter wurden keine Schüler gefunden."
              : "In deinen zugewiesenen Klassen befinden sich derzeit keine aktiven Schüler.",
          }
        : {
            eyebrow: "EĞİTİM YÖNETİMİ",
            title: "Öğrencilerim",
            description:
              "Yalnızca görevli olduğun sınıflardaki aktif öğrenciler gösterilir. Finans ve iletişim bilgileri bu ekranda yer almaz.",
            attendance: "Yoklamaya Git",
            assignedClasses: "GÖREVLİ SINIF",
            assignedClassesDescription: "Sorumlu olduğun aktif sınıflar",
            ownStudents: "ÖĞRENCİLERİM",
            ownStudentsDescription: "Görevli olduğun sınıflardaki aktif öğrenciler",
            displayed: "GÖSTERİLEN",
            displayedDescription: teacherHasActiveFilter
              ? "Filtrelere uyan öğrenci sayısı"
              : "Yetki kapsamındaki tüm öğrenciler",
            sectionEyebrow: "ÖĞRENCİ LİSTESİ",
            sectionTitle: "Sınıflarımdaki Öğrenciler",
            sectionDescription: `${filteredTeacherStudents.length} öğrenci gösteriliyor.`,
            classAction: "Sınıfı Aç",
            emptyTitle: "Öğrenci bulunamadı",
            emptyDescription: teacherHasActiveFilter
              ? "Seçili filtrelere uygun öğrenci bulunamadı."
              : "Görevli olduğun sınıflarda henüz aktif öğrenci bulunmuyor.",
          };

    return (
      <main className="min-h-screen overflow-x-clip bg-slate-100 p-4 text-slate-900 sm:p-6 md:p-8">
        <div className="mx-auto max-w-[1500px]">
          <PageHeader
            eyebrow={copy.eyebrow}
            title={copy.title}
            description={copy.description}
            actions={
              <Link
                href="/yoklama"
                className="inline-flex h-12 items-center justify-center rounded-xl bg-violet-600 px-5 text-sm font-bold text-white transition hover:bg-violet-700"
              >
                {copy.attendance}
              </Link>
            }
          />

          {teacherDatabaseError && (
            <div className="mb-6 rounded-xl border border-red-200 bg-red-50 p-4 text-red-800">
              <p className="font-bold">
                {locale === "de"
                  ? "Die Schülerdaten konnten nicht geladen werden."
                  : "Öğrenci verileri alınamadı."}
              </p>
            </div>
          )}

          <section className="mb-8 grid gap-5 sm:grid-cols-3">
            <StatCard
              title={copy.assignedClasses}
              value={ownClasses.length.toString()}
              description={copy.assignedClassesDescription}
              tone="violet"
            />

            <StatCard
              title={copy.ownStudents}
              value={teacherStudents.length.toString()}
              description={copy.ownStudentsDescription}
              tone="brand"
            />

            <StatCard
              title={copy.displayed}
              value={filteredTeacherStudents.length.toString()}
              description={copy.displayedDescription}
              tone="blue"
            />
          </section>

          <SectionCard
            eyebrow={copy.sectionEyebrow}
            title={copy.sectionTitle}
            description={copy.sectionDescription}
          >
            <form
              action="/ogrenciler"
              className="mb-6 rounded-3xl border border-slate-200 bg-slate-50 p-4"
            >
              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-[minmax(240px,1.3fr)_minmax(200px,0.8fr)_auto_auto] xl:items-end">
                <div className="min-w-0">
                  <label
                    htmlFor="q"
                    className="mb-2 block text-sm font-black tracking-wide text-slate-700"
                  >
                    {t("filters.searchLabel")}
                  </label>

                  <input
                    id="q"
                    name="q"
                    type="search"
                    defaultValue={q ?? ""}
                    placeholder={t("filters.searchPlaceholder")}
                    className="h-11 w-full min-w-0 rounded-xl border border-slate-200 bg-white px-3 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                  />
                </div>

                <div className="min-w-0">
                  <label
                    htmlFor="classId"
                    className="mb-2 block text-sm font-black tracking-wide text-slate-700"
                  >
                    {t("filters.classLabel")}
                  </label>

                  <select
                    id="classId"
                    name="classId"
                    defaultValue={selectedOwnClassId}
                    className="h-11 w-full min-w-0 rounded-xl border border-slate-200 bg-white px-3 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                  >
                    <option value="">{t("filters.allClasses")}</option>

                    {ownClasses.map((classRoom) => (
                      <option key={classRoom.id} value={classRoom.id}>
                        {classRoom.name}
                      </option>
                    ))}
                  </select>
                </div>

                <button
                  type="submit"
                  className="inline-flex h-11 items-center justify-center rounded-xl bg-slate-800 px-5 text-sm font-bold text-white transition hover:bg-slate-900"
                >
                  {actions("filter")}
                </button>

                <Link
                  href="/ogrenciler"
                  className="inline-flex h-11 items-center justify-center rounded-xl border border-slate-200 bg-white px-5 text-sm font-bold text-slate-700 transition hover:bg-slate-100"
                >
                  {actions("clear")}
                </Link>
              </div>
            </form>

            {filteredTeacherStudents.length > 0 ? (
              <>
                <div className="grid gap-3 md:hidden">
                  {filteredTeacherStudents.map((student) => (
                    <article
                      key={student.id}
                      className="min-w-0 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
                    >
                      <div className="flex min-w-0 flex-col gap-3">
                        <div className="min-w-0">
                          <p className="break-words text-base font-black text-slate-950">
                            {student.first_name} {student.last_name}
                          </p>

                          <div className="mt-2">
                            <StatusPill tone="violet">
                              {student.className}
                            </StatusPill>
                          </div>
                        </div>

                        <div className="rounded-xl bg-slate-50 p-3">
                          <p className="text-[11px] font-black tracking-[0.12em] text-slate-400">
                            {t("table.educationProgram")}
                          </p>

                          <p className="mt-1 break-words text-sm font-semibold leading-6 text-slate-700">
                            {student.programName}
                          </p>
                        </div>

                        <Link
                          href={`/siniflar/${student.classId}`}
                          className="inline-flex min-h-11 w-full items-center justify-center rounded-xl border border-violet-200 bg-violet-50 px-4 py-3 text-center text-sm font-bold text-violet-700 transition hover:bg-violet-100"
                        >
                          {copy.classAction}
                        </Link>
                      </div>
                    </article>
                  ))}
                </div>

                <div className="hidden overflow-x-auto md:block">
                  <table className="w-full min-w-[800px] border-collapse text-left">
                    <thead>
                      <tr className="border-b border-slate-200 text-sm text-slate-500">
                        <th className="pb-3 font-semibold">{t("table.student")}</th>
                        <th className="pb-3 font-semibold">{t("table.class")}</th>
                        <th className="pb-3 font-semibold">
                          {t("table.educationProgram")}
                        </th>
                        <th className="pb-3 font-semibold">{common("action")}</th>
                      </tr>
                    </thead>

                    <tbody>
                      {filteredTeacherStudents.map((student) => (
                        <tr
                          key={student.id}
                          className="border-b border-slate-100 transition hover:bg-slate-50 last:border-0"
                        >
                          <td className="py-4 font-semibold text-slate-900">
                            {student.first_name} {student.last_name}
                          </td>

                          <td className="py-4">
                            <StatusPill tone="violet">
                              {student.className}
                            </StatusPill>
                          </td>

                          <td className="py-4 text-slate-600">
                            {student.programName}
                          </td>

                          <td className="py-4">
                            <Link
                              href={`/siniflar/${student.classId}`}
                              className="font-semibold text-violet-700 hover:underline"
                            >
                              {copy.classAction}
                            </Link>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            ) : (
              <EmptyState
                title={copy.emptyTitle}
                description={copy.emptyDescription}
                action={
                  teacherHasActiveFilter ? (
                    <Link
                      href="/ogrenciler"
                      className="inline-flex rounded-xl border border-slate-200 bg-white px-5 py-3 font-bold text-slate-700 transition hover:bg-slate-100"
                    >
                      {actions("clearFilters")}
                    </Link>
                  ) : (
                    <Link
                      href="/siniflar"
                      className="inline-flex rounded-xl bg-violet-600 px-5 py-3 font-bold text-white transition hover:bg-violet-700"
                    >
                      {locale === "de" ? "Meine Klassen" : "Sınıflarım"}
                    </Link>
                  )
                }
              />
            )}
          </SectionCard>
        </div>
      </main>
    );
  }

  const numberLocale =
    getNumberLocale(locale);

  const currentMonth =
    getCurrentMonthStart();

  const currentMonthLabel =
    formatMonthLabel(
      currentMonth,
      numberLocale
    );

  const successMessages: Record<
    string,
    string
  > = {
    "1": t("toast.createdTitle"),
    "student-created": t(
      "toast.createdTitle"
    ),
    "student-deleted": t(
      "toast.deletedTitle"
    ),
    "student-archived": t(
      "toast.archivedTitle"
    ),
  };

  const successMessage = success
    ? successMessages[success] ?? null
    : null;

  const searchQuery =
    normalizeSearchText(q?.trim() ?? "");

  const selectedClassId =
    classId ?? "";

  const selectedTeacherId =
    teacherId ?? "";

  const showOnlyOutstanding =
    onlyOutstanding === "1";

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
      .select(
        "id, first_name, last_name, is_active"
      )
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
      .eq(
        "payment_type",
        "course_fee"
      )
      .eq("status", "posted")
      .eq(
        "for_month",
        currentMonth
      ),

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
      .from(
        "class_teacher_assignments"
      )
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
    console.error(
      "[Öğrenci listesi veritabanı hatası]",
      {
        studentsError:
          studentsResponse.error,
        enrollmentsError:
          enrollmentsResponse.error,
        paymentsError:
          paymentsResponse.error,
        guardiansError:
          guardiansResponse.error,
        classesError:
          classesResponse.error,
        teachersError:
          teachersResponse.error,
        assignmentsError:
          assignmentsResponse.error,
      }
    );
  }

  const studentRows =
    (studentsResponse.data ??
      []) as StudentRow[];

  const enrollmentRows =
    (enrollmentsResponse.data ??
      []) as unknown as EnrollmentRow[];

  const paymentRows =
    (paymentsResponse.data ??
      []) as PaymentRow[];

  const guardianRows =
    (guardiansResponse.data ??
      []) as unknown as GuardianLinkRow[];

  const classes =
    (classesResponse.data ??
      []) as ClassRoom[];

  const teachers =
    (teachersResponse.data ??
      []) as Teacher[];

  const assignments =
    (assignmentsResponse.data ??
      []) as ClassTeacherAssignment[];

  const enrollmentByStudentId =
    new Map(
      enrollmentRows.map(
        (enrollment) => [
          enrollment.student_id,
          enrollment,
        ]
      )
    );

  const guardianByStudentId =
    new Map(
      guardianRows.map(
        (guardian) => [
          guardian.student_id,
          guardian,
        ]
      )
    );

  const paymentAmountByStudentId =
    new Map<string, number>();

  paymentRows.forEach((payment) => {
    if (!payment.student_id) {
      return;
    }

    const currentAmount =
      paymentAmountByStudentId.get(
        payment.student_id
      ) ?? 0;

    paymentAmountByStudentId.set(
      payment.student_id,
      currentAmount +
        Number(payment.amount)
    );
  });

  const classIdsForSelectedTeacher =
    new Set(
      assignments
        .filter(
          (assignment) =>
            assignment.teacher_id ===
            selectedTeacherId
        )
        .map(
          (assignment) =>
            assignment.class_id
        )
    );

  const students = studentRows.map(
    (student) => {
      const enrollment =
        enrollmentByStudentId.get(
          student.id
        );

      const guardian =
        guardianByStudentId.get(
          student.id
        );

      const monthlyFee =
        enrollment?.monthly_fee ?? 0;

      const paidAmount =
        paymentAmountByStudentId.get(
          student.id
        ) ?? 0;

      const outstandingAmount =
        Math.max(
          monthlyFee - paidAmount,
          0
        );

      let feeStatus: FeeStatus =
        "unpaid";

      if (
        paidAmount >= monthlyFee &&
        monthlyFee > 0
      ) {
        feeStatus = "paid";
      } else if (paidAmount > 0) {
        feeStatus = "partial";
      }

      return {
        ...student,
        classId:
          enrollment?.class_id ?? "",
        className:
          enrollment?.classes?.name ??
          t(
            "fallbacks.classUnassigned"
          ),
        programName:
          enrollment?.courses?.name ??
          t(
            "fallbacks.programMissing"
          ),
        monthlyFee,
        paidAmount,
        outstandingAmount,
        feeStatus,
        guardianName:
          guardian?.guardians
            ? `${guardian.guardians.first_name} ${guardian.guardians.last_name}`
            : t(
                "fallbacks.guardianMissing"
              ),
      };
    }
  );

  const filteredStudents =
    students.filter((student) => {
      const matchesClass =
        !selectedClassId ||
        student.classId ===
          selectedClassId;

      const matchesTeacher =
        !selectedTeacherId ||
        (student.classId &&
          classIdsForSelectedTeacher.has(
            student.classId
          ));

      const matchesOutstanding =
        !showOnlyOutstanding ||
        student.outstandingAmount > 0;

      const searchableText =
        normalizeSearchText(
          [
            student.first_name,
            student.last_name,
            student.guardianName,
            student.className,
            student.programName,
          ].join(" ")
        );

      const matchesSearch =
        !searchQuery ||
        searchableText.includes(
          searchQuery
        );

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

  const studentsWithOutstanding =
    students.filter(
      (student) =>
        student.outstandingAmount > 0
    );

  const totalOutstandingAmount =
    studentsWithOutstanding.reduce(
      (total, student) =>
        total +
        student.outstandingAmount,
      0
    );

  const studentsWithoutClassCount =
    students.filter(
      (student) =>
        !student.classId
    ).length;

  const feeStatusLabels: Record<
    FeeStatus,
    string
  > = {
    paid: status("paid"),
    partial: status(
      "partialPayment"
    ),
    unpaid: status("outstanding"),
  };

  const studentSummaryCards = [
    {
      title: t(
        "summary.activeStudents.title"
      ),
      value:
        students.length.toString(),
      description: t(
        "summary.activeStudents.description"
      ),
      tone: "brand",
    },
    {
      title: t(
        "summary.displayed.title"
      ),
      value:
        filteredStudents.length.toString(),
      description: hasActiveFilter
        ? t(
            "summary.displayed.filteredDescription"
          )
        : t(
            "summary.displayed.defaultDescription"
          ),
      tone: "blue",
    },
    {
      title: t(
        "summary.outstanding.title"
      ),
      value: formatEuro(
        totalOutstandingAmount,
        numberLocale
      ),
      description: t(
        "summary.outstanding.description",
        {
          month:
            currentMonthLabel,
        }
      ),
      tone: "red",
    },
    {
      title: t(
        "summary.withoutClass.title"
      ),
      value:
        studentsWithoutClassCount.toString(),
      description: t(
        "summary.withoutClass.description"
      ),
      tone:
        studentsWithoutClassCount > 0
          ? "amber"
          : "emerald",
    },
  ] as const;

  return (
    <main className="min-h-screen overflow-x-clip bg-slate-100 p-4 text-slate-900 sm:p-6 md:p-8">
      <div className="mx-auto max-w-[1500px]">
        <PageHeader
          eyebrow={t(
            "header.eyebrow"
          )}
          title={t("header.title")}
          description={t(
            "header.description",
            {
              month:
                currentMonthLabel,
            }
          )}
          actions={
            <Link
              href="/ogrenciler/yeni"
              className="inline-flex h-12 items-center justify-center rounded-xl bg-blue-600 px-5 text-sm font-bold text-white transition hover:bg-blue-700"
            >
              {actions(
                "addNewStudent"
              )}
            </Link>
          }
        />

        <section className="mb-8 grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
          {studentSummaryCards.map(
            (card) => (
              <StatCard
                key={card.title}
                title={card.title}
                value={card.value}
                description={
                  card.description
                }
                tone={card.tone}
              />
            )
          )}
        </section>

        {successMessage && (
          <ToastNotification
            type="success"
            title={successMessage}
            description={
              success === "1" ||
              success ===
                "student-created"
                ? t(
                    "toast.createdDescription"
                  )
                : undefined
            }
          />
        )}

        {databaseError && (
          <div className="mb-6 rounded-xl border border-red-200 bg-red-50 p-4 text-red-800">
            <p className="font-bold">
              {t(
                "databaseError.title"
              )}
            </p>

            <p className="mt-1 text-sm">
              {t(
                "databaseError.description"
              )}
            </p>
          </div>
        )}

        <SectionCard
          eyebrow={t(
            "section.eyebrow"
          )}
          title={t("section.title")}
          description={
            hasActiveFilter
              ? t(
                  "section.filteredDescription",
                  {
                    count:
                      filteredStudents.length,
                  }
                )
              : t(
                  "section.defaultDescription",
                  {
                    count:
                      filteredStudents.length,
                  }
                )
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
                  {t(
                    "filters.searchLabel"
                  )}
                </label>

                <input
                  id="q"
                  name="q"
                  type="search"
                  defaultValue={q ?? ""}
                  placeholder={t(
                    "filters.searchPlaceholder"
                  )}
                  className="h-11 w-full min-w-0 rounded-xl border border-slate-200 bg-white px-3 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                />
              </div>

              <div className="min-w-0">
                <label
                  htmlFor="classId"
                  className="mb-2 block text-sm font-black tracking-wide text-slate-700"
                >
                  {t(
                    "filters.classLabel"
                  )}
                </label>

                <select
                  id="classId"
                  name="classId"
                  defaultValue={
                    selectedClassId
                  }
                  className="h-11 w-full min-w-0 rounded-xl border border-slate-200 bg-white px-3 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                >
                  <option value="">
                    {t(
                      "filters.allClasses"
                    )}
                  </option>

                  {classes.map(
                    (classRoom) => (
                      <option
                        key={
                          classRoom.id
                        }
                        value={
                          classRoom.id
                        }
                      >
                        {
                          classRoom.name
                        }
                      </option>
                    )
                  )}
                </select>
              </div>

              <div className="min-w-0">
                <label
                  htmlFor="teacherId"
                  className="mb-2 block text-sm font-black tracking-wide text-slate-700"
                >
                  {t(
                    "filters.teacherLabel"
                  )}
                </label>

                <select
                  id="teacherId"
                  name="teacherId"
                  defaultValue={
                    selectedTeacherId
                  }
                  className="h-11 w-full min-w-0 rounded-xl border border-slate-200 bg-white px-3 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                >
                  <option value="">
                    {t(
                      "filters.allTeachers"
                    )}
                  </option>

                  {teachers.map(
                    (teacher) => (
                      <option
                        key={
                          teacher.id
                        }
                        value={
                          teacher.id
                        }
                      >
                        {
                          teacher.display_name
                        }
                      </option>
                    )
                  )}
                </select>
              </div>

              <div className="min-w-0">
                <label
                  htmlFor="onlyOutstanding"
                  className="mb-2 block text-sm font-black tracking-wide text-slate-700"
                >
                  {t(
                    "filters.feeStatusLabel"
                  )}
                </label>

                <select
                  id="onlyOutstanding"
                  name="onlyOutstanding"
                  defaultValue={
                    showOnlyOutstanding
                      ? "1"
                      : ""
                  }
                  className="h-11 w-full min-w-0 rounded-xl border border-slate-200 bg-white px-3 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                >
                  <option value="">
                    {t(
                      "filters.allStudents"
                    )}
                  </option>

                  <option value="1">
                    {t(
                      "filters.onlyOutstanding"
                    )}
                  </option>
                </select>
              </div>

              <button
                type="submit"
                className="inline-flex h-11 items-center justify-center rounded-xl bg-slate-800 px-5 text-sm font-bold text-white transition hover:bg-slate-900"
              >
                {actions("filter")}
              </button>

              <Link
                href="/ogrenciler"
                className="inline-flex h-11 items-center justify-center rounded-xl border border-slate-200 bg-white px-5 text-sm font-bold text-slate-700 transition hover:bg-slate-100"
              >
                {actions("clear")}
              </Link>
            </div>
          </form>

          {filteredStudents.length > 0 ? (
            <>
              <div className="grid gap-3 md:hidden">
                {filteredStudents.map((student) => (
                  <article
                    key={student.id}
                    className="min-w-0 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
                  >
                    <div className="flex min-w-0 items-start justify-between gap-3">
                      <div className="min-w-0">
                        <Link
                          href={`/ogrenciler/${student.id}`}
                          className="break-words text-base font-black text-slate-950 transition hover:text-blue-600"
                        >
                          {student.first_name} {student.last_name}
                        </Link>

                        <p className="mt-1 break-words text-sm text-slate-500">
                          {student.guardianName}
                        </p>
                      </div>

                      <StatusPill
                        tone={studentStatusTone(student.is_active)}
                        className="shrink-0"
                      >
                        {student.is_active
                          ? status("active")
                          : status("inactive")}
                      </StatusPill>
                    </div>

                    <div className="mt-4 grid gap-3">
                      <div className="rounded-xl bg-slate-50 p-3">
                        <div className="flex min-w-0 flex-wrap items-center gap-2">
                          <StatusPill
                            tone={student.classId ? "violet" : "warning"}
                          >
                            {student.className}
                          </StatusPill>
                        </div>

                        <p className="mt-2 break-words text-sm leading-6 text-slate-600">
                          {student.programName}
                        </p>
                      </div>

                      <div className="grid grid-cols-2 gap-3">
                        <div className="min-w-0 rounded-xl bg-blue-50 p-3">
                          <p className="text-[11px] font-black tracking-[0.12em] text-blue-700">
                            {t("table.monthlyFee")}
                          </p>

                          <p className="mt-1 break-words text-base font-black tabular-nums text-blue-900">
                            {formatEuro(student.monthlyFee, numberLocale)}
                          </p>
                        </div>

                        <div className="min-w-0 rounded-xl bg-slate-50 p-3">
                          <p className="text-[11px] font-black tracking-[0.12em] text-slate-500">
                            {t("table.currentMonthFeeStatus")}
                          </p>

                          <div className="mt-1">
                            <StatusPill tone={feeStatusTone(student.feeStatus)}>
                              {feeStatusLabels[student.feeStatus]}
                            </StatusPill>
                          </div>
                        </div>
                      </div>

                      <div className="rounded-xl border border-slate-200 bg-white p-3">
                        <p className="text-xs text-slate-500">
                          {t("table.paidAmount", {
                            amount: formatEuro(
                              student.paidAmount,
                              numberLocale
                            ),
                          })}
                        </p>

                        {student.outstandingAmount > 0 && (
                          <p className="mt-1 text-xs font-semibold text-red-600">
                            {t("table.outstandingAmount", {
                              amount: formatEuro(
                                student.outstandingAmount,
                                numberLocale
                              ),
                            })}
                          </p>
                        )}
                      </div>
                    </div>

                    <Link
                      href={`/ogrenciler/${student.id}`}
                      className="mt-4 inline-flex min-h-11 w-full items-center justify-center rounded-xl bg-blue-600 px-4 py-3 text-center text-sm font-bold text-white transition hover:bg-blue-700"
                    >
                      {actions("details")}
                    </Link>
                  </article>
                ))}
              </div>

              <div className="hidden overflow-x-auto md:block">
                <table className="w-full min-w-[1250px] border-collapse text-left">
                  <thead>
                    <tr className="border-b border-slate-200 text-sm text-slate-500">
                      <th className="pb-3 font-semibold">
                        {t("table.student")}
                      </th>

                      <th className="pb-3 font-semibold">
                        {t("table.guardian")}
                      </th>

                      <th className="pb-3 font-semibold">
                        {t("table.class")}
                      </th>

                      <th className="pb-3 font-semibold">
                        {t("table.educationProgram")}
                      </th>

                      <th className="pb-3 font-semibold">
                        {t("table.monthlyFee")}
                      </th>

                      <th className="pb-3 font-semibold">
                        {t("table.currentMonthFeeStatus")}
                      </th>

                      <th className="pb-3 font-semibold">
                        {t("table.registrationStatus")}
                      </th>

                      <th className="pb-3 font-semibold">
                        {common("action")}
                      </th>
                    </tr>
                  </thead>

                  <tbody>
                    {filteredStudents.map((student) => (
                      <tr
                        key={student.id}
                        className="border-b border-slate-100 transition hover:bg-slate-50 last:border-0"
                      >
                        <td className="py-4 font-semibold">
                          <Link
                            href={`/ogrenciler/${student.id}`}
                            className="text-slate-900 transition hover:text-blue-600 hover:underline"
                          >
                            {student.first_name} {student.last_name}
                          </Link>
                        </td>

                        <td className="py-4 text-slate-600">
                          {student.guardianName}
                        </td>

                        <td className="py-4">
                          <StatusPill
                            tone={student.classId ? "violet" : "warning"}
                          >
                            {student.className}
                          </StatusPill>
                        </td>

                        <td className="py-4 text-slate-600">
                          {student.programName}
                        </td>

                        <td className="py-4 font-bold">
                          {formatEuro(student.monthlyFee, numberLocale)}
                        </td>

                        <td className="py-4">
                          <StatusPill tone={feeStatusTone(student.feeStatus)}>
                            {feeStatusLabels[student.feeStatus]}
                          </StatusPill>

                          <p className="mt-2 text-xs text-slate-500">
                            {t("table.paidAmount", {
                              amount: formatEuro(
                                student.paidAmount,
                                numberLocale
                              ),
                            })}
                          </p>

                          {student.outstandingAmount > 0 && (
                            <p className="mt-1 text-xs font-semibold text-red-600">
                              {t("table.outstandingAmount", {
                                amount: formatEuro(
                                  student.outstandingAmount,
                                  numberLocale
                                ),
                              })}
                            </p>
                          )}
                        </td>

                        <td className="py-4">
                          <StatusPill
                            tone={studentStatusTone(student.is_active)}
                          >
                            {student.is_active
                              ? status("active")
                              : status("inactive")}
                          </StatusPill>
                        </td>

                        <td className="py-4">
                          <Link
                            href={`/ogrenciler/${student.id}`}
                            className="font-semibold text-blue-600 hover:underline"
                          >
                            {actions("details")}
                          </Link>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          ) : (
            <EmptyState
              title={t("empty.title")}
              description={
                hasActiveFilter
                  ? t("empty.filteredDescription")
                  : t("empty.defaultDescription")
              }
              action={
                hasActiveFilter ? (
                  <Link
                    href="/ogrenciler"
                    className="inline-flex rounded-xl border border-slate-200 bg-white px-5 py-3 font-bold text-slate-700 transition hover:bg-slate-100"
                  >
                    {actions("clearFilters")}
                  </Link>
                ) : (
                  <Link
                    href="/ogrenciler/yeni"
                    className="inline-flex rounded-xl bg-blue-600 px-5 py-3 font-bold text-white transition hover:bg-blue-700"
                  >
                    {actions("addNewStudent")}
                  </Link>
                )
              }
            />
          )}
        </SectionCard>
      </div>
    </main>
  );
}