import Link from "next/link";
import {
  getLocale,
  getTranslations,
} from "next-intl/server";
import { notFound } from "next/navigation";
import { requireAnyRole } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";
import PageHeader from "@/components/ui/PageHeader";
import SectionCard from "@/components/ui/SectionCard";
import StatCard from "@/components/ui/StatCard";
import EmptyState from "@/components/ui/EmptyState";
import StatusPill from "@/components/ui/StatusPill";
import UpdateStudentClassCourseButton from "@/components/UpdateStudentClassCourseButton";
import { updateStudentClassCourse } from "./actions";
import { formatEuro as formatEuroAmount } from "@/lib/format/euro";
import FormDraftKeeper from "@/components/forms/FormDraftKeeper";

type Student = {
  id: string;
  first_name: string;
  last_name: string;
  is_active: boolean;
};

type EducationProgram = {
  id: string;
  name: string;
  default_monthly_fee:
    | number
    | string
    | null;
};

type ClassRoom = {
  id: string;
  name: string;
  academic_year: string;
  meeting_day: string;
  start_time: string;
  end_time: string;
};

type ActiveEnrollment = {
  id: string;
  course_id: string;
  class_id: string;
  monthly_fee: number | string;
  start_date: string;
  end_date: string | null;
  is_active: boolean;
  courses: {
    name: string;
  } | null;
  classes: {
    name: string;
    academic_year: string;
    meeting_day: string;
    start_time: string;
    end_time: string;
  } | null;
};

type StudentClassCoursePageProps = {
  params: Promise<{
    id: string;
  }>;
  searchParams: Promise<{
    error?: string;
  }>;
};

function toNumber(
  value:
    | number
    | string
    | null
    | undefined
) {
  const numberValue = Number(value ?? 0);

  return Number.isFinite(numberValue)
    ? numberValue
    : 0;
}

function getNumberLocale(locale: string) {
  return locale === "de"
    ? "de-DE"
    : "tr-TR";
}

function formatEuro(amount: number | string) {
  return formatEuroAmount(toNumber(amount));
}

function formatDate(
  dateValue: string | null,
  locale: string,
  unspecifiedLabel: string
) {
  if (!dateValue) {
    return unspecifiedLabel;
  }

  return new Intl.DateTimeFormat(locale, {
    day: "2-digit",
    month: "long",
    year: "numeric",
  }).format(
    new Date(
      `${dateValue.slice(0, 10)}T12:00:00`
    )
  );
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

function normalizeDay(value: string) {
  return value
    .trim()
    .toLocaleLowerCase("tr-TR")
    .replaceAll("ı", "i")
    .replaceAll("ş", "s")
    .replaceAll("ç", "c")
    .replaceAll("ğ", "g")
    .replaceAll("ü", "u")
    .replaceAll("ö", "o");
}

function translateMeetingDay(
  value: string,
  labels: Record<string, string>
) {
  const aliases: Record<
    string,
    keyof typeof labels
  > = {
    pazartesi: "monday",
    monday: "monday",
    montag: "monday",
    sali: "tuesday",
    tuesday: "tuesday",
    dienstag: "tuesday",
    carsamba: "wednesday",
    wednesday: "wednesday",
    mittwoch: "wednesday",
    persembe: "thursday",
    thursday: "thursday",
    donnerstag: "thursday",
    cuma: "friday",
    friday: "friday",
    freitag: "friday",
    cumartesi: "saturday",
    saturday: "saturday",
    samstag: "saturday",
    pazar: "sunday",
    sunday: "sunday",
    sonntag: "sunday",
  };

  const key = aliases[normalizeDay(value)];

  return key ? labels[key] : value;
}

function classScheduleLabel(
  classRoom:
    | ClassRoom
    | ActiveEnrollment["classes"]
    | null,
  weekdayLabels: Record<string, string>,
  unspecifiedLabel: string
) {
  if (!classRoom) {
    return unspecifiedLabel;
  }

  return `${translateMeetingDay(
    classRoom.meeting_day,
    weekdayLabels
  )} ${classRoom.start_time.slice(
    0,
    5
  )}–${classRoom.end_time.slice(0, 5)}`;
}

export default async function StudentClassCoursePage({
  params,
  searchParams,
}: StudentClassCoursePageProps) {
  const [
    ,
    locale,
    t,
    actions,
    common,
  ] = await Promise.all([
    requireAnyRole("admin"),
    getLocale(),
    getTranslations(
      "Students.classCourse"
    ),
    getTranslations("Actions"),
    getTranslations("Common"),
  ]);

  const { id } = await params;

  const { error: formError } =
    await searchParams;

  const [
    studentResponse,
    enrollmentResponse,
    programResponse,
    classesResponse,
  ] = await Promise.all([
    supabaseAdmin
      .from("students")
      .select(
        "id, first_name, last_name, is_active"
      )
      .eq("id", id)
      .maybeSingle(),

    supabaseAdmin
      .from("enrollments")
      .select(
        "id, course_id, class_id, monthly_fee, start_date, end_date, is_active, courses(name), classes(name, academic_year, meeting_day, start_time, end_time)"
      )
      .eq("student_id", id)
      .eq("is_active", true)
      .order("start_date", {
        ascending: false,
      })
      .limit(2),

    supabaseAdmin
      .from("courses")
      .select(
        "id, name, default_monthly_fee"
      )
      .eq("is_active", true)
      .order("name")
      .limit(2),

    supabaseAdmin
      .from("classes")
      .select(
        "id, name, academic_year, meeting_day, start_time, end_time"
      )
      .eq("is_active", true)
      .order("name"),
  ]);

  if (studentResponse.error) {
    console.error(
      "[Öğrenci sınıf yönetimi öğrencisi alınamadı]",
      studentResponse.error
    );
  }

  if (
    studentResponse.error ||
    !studentResponse.data
  ) {
    notFound();
  }

  const student =
    studentResponse.data as Student;

  const activeEnrollments =
    (enrollmentResponse.data ??
      []) as unknown as ActiveEnrollment[];

  const enrollment =
    activeEnrollments.length === 1
      ? activeEnrollments[0]
      : null;

  const activePrograms =
    (programResponse.data ??
      []) as EducationProgram[];

  const activeProgram =
    activePrograms.length === 1
      ? activePrograms[0]
      : null;

  const classes =
    (classesResponse.data ??
      []) as ClassRoom[];

  const databaseError =
    enrollmentResponse.error ||
    programResponse.error ||
    classesResponse.error;

  if (databaseError) {
    console.error(
      "[Öğrenci eğitim kaydı sayfası hatası]",
      {
        enrollmentError:
          enrollmentResponse.error,
        programError:
          programResponse.error,
        classesError:
          classesResponse.error,
      }
    );
  }

  const enrollmentConfigurationError =
    !enrollmentResponse.error &&
    activeEnrollments.length > 1;

  const programConfigurationError =
    !programResponse.error &&
    activePrograms.length !== 1;

  const studentFullName =
    `${student.first_name} ${student.last_name}`.trim();

  const displayedMonthlyFee =
    enrollment
      ? toNumber(enrollment.monthly_fee)
      : toNumber(
          activeProgram?.default_monthly_fee ??
            30
        );

  const canSubmit =
    student.is_active &&
    !databaseError &&
    !enrollmentConfigurationError &&
    Boolean(activeProgram) &&
    classes.length > 0;

  const numberLocale =
    getNumberLocale(locale);

  const weekdayLabels = {
    monday: t("weekdays.monday"),
    tuesday: t("weekdays.tuesday"),
    wednesday: t("weekdays.wednesday"),
    thursday: t("weekdays.thursday"),
    friday: t("weekdays.friday"),
    saturday: t("weekdays.saturday"),
    sunday: t("weekdays.sunday"),
  };

  const unspecifiedLabel =
    common("unspecified");

  return (
    <main className="min-h-screen bg-slate-100 p-4 text-slate-900 sm:p-6 md:p-10">
      <div className="mx-auto max-w-5xl">
        <PageHeader
          eyebrow={t("header.eyebrow")}
          title={t("header.title")}
          description={t(
            "header.description",
            {
              name: studentFullName,
            }
          )}
          actions={
            <Link
              href={`/ogrenciler/${student.id}`}
              className="inline-flex min-h-11 items-center justify-center rounded-xl border border-slate-200 bg-white px-5 py-3 text-sm font-bold text-slate-700 transition hover:bg-slate-50"
            >
              {t("actions.backToProfile")}
            </Link>
          }
        />

        {formError && (
          <div
            role="alert"
            className="mb-6 rounded-2xl border border-red-200 bg-red-50 p-4 text-red-800"
          >
            <p className="font-bold">
              {t("errors.updateTitle")}
            </p>

            <p className="mt-1 text-sm">
              {formError}
            </p>
          </div>
        )}

        {databaseError && (
          <div
            role="alert"
            className="mb-6 rounded-2xl border border-red-200 bg-red-50 p-4 text-red-800"
          >
            <p className="font-bold">
              {t("errors.databaseTitle")}
            </p>

            <p className="mt-1 text-sm">
              {t(
                "errors.databaseDescription"
              )}
            </p>
          </div>
        )}

        {enrollmentConfigurationError && (
          <div
            role="alert"
            className="mb-6 rounded-2xl border border-red-200 bg-red-50 p-5 text-red-900"
          >
            <p className="font-black">
              {t(
                "errors.multipleEnrollmentsTitle"
              )}
            </p>

            <p className="mt-2 text-sm leading-6">
              {t(
                "errors.multipleEnrollmentsDescription"
              )}
            </p>
          </div>
        )}

        {programConfigurationError && (
          <div className="mb-6 rounded-2xl border border-amber-200 bg-amber-50 p-5 text-amber-900">
            <p className="font-black">
              {t(
                "errors.programConfigurationTitle"
              )}
            </p>

            <p className="mt-2 text-sm leading-6">
              {t(
                "errors.programConfigurationDescription",
                {
                  count:
                    activePrograms.length,
                }
              )}
            </p>
          </div>
        )}

        <section className="mb-8 grid gap-5 md:grid-cols-3">
          <StatCard
            title={t("summary.student.title")}
            value={studentFullName}
            description={
              student.is_active
                ? t(
                    "summary.student.active"
                  )
                : t(
                    "summary.student.inactive"
                  )
            }
            tone={
              student.is_active
                ? "brand"
                : "slate"
            }
          />

          <StatCard
            title={t(
              "summary.currentClass.title"
            )}
            value={
              enrollment?.classes?.name ??
              common("none")
            }
            description={
              enrollment
                ? t(
                    "summary.currentClass.startDate",
                    {
                      date: formatDate(
                        enrollment.start_date,
                        numberLocale,
                        unspecifiedLabel
                      ),
                    }
                  )
                : t(
                    "summary.currentClass.none"
                  )
            }
            tone={
              enrollment
                ? "blue"
                : "amber"
            }
          />

          <StatCard
            title={t(
              "summary.monthlyFee.title"
            )}
            value={formatEuro(
              displayedMonthlyFee
            )}
            description={t(
              "summary.monthlyFee.description"
            )}
            tone="emerald"
          />
        </section>

        {!student.is_active ? (
          <SectionCard
            eyebrow={t(
              "inactiveStudent.eyebrow"
            )}
            title={t(
              "inactiveStudent.title"
            )}
            description={t(
              "inactiveStudent.description"
            )}
            actions={
              <StatusPill tone="warning">
                {t(
                  "inactiveStudent.badge"
                )}
              </StatusPill>
            }
          >
            <EmptyState
              title={t(
                "inactiveStudent.emptyTitle"
              )}
              description={t(
                "inactiveStudent.emptyDescription"
              )}
              action={
                <Link
                  href={`/ogrenciler/${student.id}`}
                  className="inline-flex rounded-xl bg-slate-800 px-5 py-3 font-bold text-white transition hover:bg-slate-900"
                >
                  {t(
                    "actions.goToProfile"
                  )}
                </Link>
              }
            />
          </SectionCard>
        ) : (
          <>
            <SectionCard
              className="mb-8"
              eyebrow={t(
                "currentEnrollment.eyebrow"
              )}
              title={t(
                "currentEnrollment.title"
              )}
              description={t(
                "currentEnrollment.description"
              )}
              actions={
                <StatusPill
                  tone={
                    enrollment
                      ? "success"
                      : "warning"
                  }
                >
                  {enrollment
                    ? t(
                        "currentEnrollment.activeBadge"
                      )
                    : t(
                        "currentEnrollment.inactiveBadge"
                      )}
                </StatusPill>
              }
            >
              {enrollment ? (
                <div className="grid gap-4 md:grid-cols-2">
                  <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                    <p className="text-xs font-black tracking-widest text-slate-500">
                      {t(
                        "currentEnrollment.programLabel"
                      )}
                    </p>

                    <p className="mt-2 font-bold">
                      {enrollment.courses
                        ?.name ??
                        activeProgram?.name ??
                        t(
                          "fallbacks.programMissing"
                        )}
                    </p>
                  </div>

                  <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                    <p className="text-xs font-black tracking-widest text-slate-500">
                      {t(
                        "currentEnrollment.classLabel"
                      )}
                    </p>

                    <p className="mt-2 font-bold">
                      {enrollment.classes
                        ?.name ??
                        t(
                          "fallbacks.classMissing"
                        )}
                    </p>

                    {enrollment.classes
                      ?.academic_year && (
                      <p className="mt-1 text-sm text-slate-500">
                        {
                          enrollment.classes
                            .academic_year
                        }
                      </p>
                    )}
                  </div>

                  <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                    <p className="text-xs font-black tracking-widest text-slate-500">
                      {t(
                        "currentEnrollment.scheduleLabel"
                      )}
                    </p>

                    <p className="mt-2 font-bold">
                      {classScheduleLabel(
                        enrollment.classes,
                        weekdayLabels,
                        unspecifiedLabel
                      )}
                    </p>
                  </div>

                  <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                    <p className="text-xs font-black tracking-widest text-slate-500">
                      {t(
                        "currentEnrollment.startLabel"
                      )}
                    </p>

                    <p className="mt-2 font-bold">
                      {formatDate(
                        enrollment.start_date,
                        numberLocale,
                        unspecifiedLabel
                      )}
                    </p>
                  </div>

                  <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 md:col-span-2">
                    <p className="text-xs font-black tracking-widest text-emerald-700">
                      {t(
                        "currentEnrollment.monthlyFeeLabel"
                      )}
                    </p>

                    <p className="mt-2 text-xl font-black text-emerald-700">
                      {formatEuro(
                        enrollment.monthly_fee
                      )}
                    </p>
                  </div>
                </div>
              ) : (
                <EmptyState
                  title={t(
                    "currentEnrollment.emptyTitle"
                  )}
                  description={t(
                    "currentEnrollment.emptyDescription"
                  )}
                />
              )}
            </SectionCard>

            <SectionCard
              eyebrow={t(
                "management.eyebrow"
              )}
              title={
                enrollment
                  ? t(
                      "management.changeTitle"
                    )
                  : t(
                      "management.createTitle"
                    )
              }
              description={
                enrollment
                  ? t(
                      "management.changeDescription"
                    )
                  : t(
                      "management.createDescription"
                    )
              }
            >
              {activeProgram &&
              classes.length > 0 &&
              !enrollmentConfigurationError ? (
                <form
                  action={
                    updateStudentClassCourse
                  }
                  className="space-y-6"
                >
                  <FormDraftKeeper hasError={Boolean(formError)} />
                  <input
                    type="hidden"
                    name="studentId"
                    value={student.id}
                  />

                  <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-5">
                    <p className="text-xs font-black tracking-widest text-emerald-700">
                      {t(
                        "management.programLabel"
                      )}
                    </p>

                    <p className="mt-2 text-lg font-black text-emerald-950">
                      {activeProgram.name}
                    </p>

                    <p className="mt-2 text-sm leading-6 text-emerald-800">
                      {t(
                        "management.programDescription"
                      )}
                    </p>
                  </div>

                  <div className="grid gap-5 md:grid-cols-2">
                    <div>
                      <label
                        htmlFor="classId"
                        className="mb-2 block text-sm font-black text-slate-700"
                      >
                        {t(
                          "fields.class"
                        )}{" "}
                        *
                      </label>

                      <select
                        id="classId"
                        name="classId"
                        required
                        defaultValue={
                          enrollment?.class_id ??
                          ""
                        }
                        className="h-12 w-full rounded-xl border border-slate-200 bg-white px-4 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                      >
                        <option
                          value=""
                          disabled
                        >
                          {t(
                            "fields.classPlaceholder"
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
                              {classRoom.name} ·{" "}
                              {classScheduleLabel(
                                classRoom,
                                weekdayLabels,
                                unspecifiedLabel
                              )}
                            </option>
                          )
                        )}
                      </select>

                      {enrollment && (
                        <p className="mt-2 text-xs leading-5 text-slate-500">
                          {t(
                            "fields.sameClassHelp"
                          )}
                        </p>
                      )}
                    </div>

                    <div>
                      <label
                        htmlFor="enrollmentStartDate"
                        className="mb-2 block text-sm font-black text-slate-700"
                      >
                        {t(
                          "fields.startDate"
                        )}{" "}
                        *
                      </label>

                      <input
                        id="enrollmentStartDate"
                        name="enrollmentStartDate"
                        type="date"
                        required
                        min={
                          enrollment?.start_date
                        }
                        max={getTodayInBerlin()}
                        defaultValue={
                          getTodayInBerlin()
                        }
                        className="h-12 w-full rounded-xl border border-slate-200 bg-white px-4 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                      />

                      <p className="mt-2 text-xs leading-5 text-slate-500">
                        {t(
                          "fields.startDateHelp"
                        )}
                      </p>
                    </div>
                  </div>

                  <div className="grid gap-4 md:grid-cols-3">
                    <div className="rounded-2xl bg-slate-50 p-4">
                      <p className="text-xs font-black tracking-widest text-slate-500">
                        {t(
                          "included.monthlyFeeTitle"
                        )}
                      </p>

                      <p className="mt-2 text-xl font-black">
                        {formatEuro(
                          activeProgram.default_monthly_fee ??
                            30
                        )}
                      </p>
                    </div>

                    <div className="rounded-2xl bg-slate-50 p-4">
                      <p className="text-xs font-black tracking-widest text-slate-500">
                        {t(
                          "included.quranTitle"
                        )}
                      </p>

                      <p className="mt-2 font-bold">
                        {t(
                          "included.inProgram"
                        )}
                      </p>
                    </div>

                    <div className="rounded-2xl bg-slate-50 p-4">
                      <p className="text-xs font-black tracking-widest text-slate-500">
                        {t(
                          "included.religiousKnowledgeTitle"
                        )}
                      </p>

                      <p className="mt-2 font-bold">
                        {t(
                          "included.inProgram"
                        )}
                      </p>
                    </div>
                  </div>

                  <div className="rounded-2xl border border-blue-100 bg-blue-50 p-4 text-sm leading-6 text-blue-900">
                    <p className="font-bold">
                      {t(
                        "historyNotice.title"
                      )}
                    </p>

                    <p className="mt-1">
                      {t(
                        "historyNotice.description"
                      )}
                    </p>
                  </div>

                  <div className="flex flex-col-reverse gap-3 border-t border-slate-200 pt-6 sm:flex-row sm:justify-end">
                    <Link
                      href={`/ogrenciler/${student.id}`}
                      className="inline-flex min-h-11 items-center justify-center rounded-xl border border-slate-200 bg-white px-5 py-3 text-sm font-bold text-slate-700 transition hover:bg-slate-50"
                    >
                      {actions("cancel")}
                    </Link>

                    <UpdateStudentClassCourseButton
                      hasExistingEnrollment={
                        Boolean(enrollment)
                      }
                      disabled={!canSubmit}
                    />
                  </div>
                </form>
              ) : (
                <EmptyState
                  title={t(
                    "emptyConfiguration.title"
                  )}
                  description={
                    activeProgram
                      ? t(
                          "emptyConfiguration.noClassDescription"
                        )
                      : t(
                          "emptyConfiguration.noProgramDescription"
                        )
                  }
                  action={
                    <Link
                      href="/siniflar/yeni"
                      className="inline-flex rounded-xl bg-violet-600 px-5 py-3 font-bold text-white transition hover:bg-violet-700"
                    >
                      {t(
                        "actions.addNewClass"
                      )}
                    </Link>
                  }
                />
              )}
            </SectionCard>
          </>
        )}
      </div>
    </main>
  );
}