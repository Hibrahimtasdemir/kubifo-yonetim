import Link from "next/link";
import {
  getLocale,
  getTranslations,
} from "next-intl/server";
import { notFound } from "next/navigation";
import { requireAnyRole } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { updateStudentRegistration } from "./actions";
import UpdateStudentRegistrationButton from "@/components/UpdateStudentRegistrationButton";
import PageHeader from "@/components/ui/PageHeader";
import SectionCard from "@/components/ui/SectionCard";
import EmptyState from "@/components/ui/EmptyState";
import StatusPill from "@/components/ui/StatusPill";

type Student = {
  id: string;
  first_name: string;
  last_name: string;
  birth_date: string | null;
  notes: string | null;
  is_active: boolean;
};

type Enrollment = {
  id: string;
  course_id: string;
  class_id: string | null;
  monthly_fee: number | string;
  start_date: string;
};

type GuardianLink = {
  guardian_id: string;
  guardians: {
    first_name: string;
    last_name: string;
    phone: string;
    email: string | null;
  } | null;
};

type Course = {
  id: string;
  name: string;
  default_monthly_fee: number | string;
};

type ClassRoom = {
  id: string;
  name: string;
  meeting_day: string;
  start_time: string;
  end_time: string;
};

type EditStudentPageProps = {
  params: Promise<{
    id: string;
  }>;
  searchParams: Promise<{
    error?: string;
  }>;
};

function toNumber(
  value: number | string | null | undefined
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

function formatEuro(
  amount: number | string,
  locale: string
) {
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency: "EUR",
  }).format(toNumber(amount));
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

function classTimeLabel(
  classRoom: ClassRoom,
  weekdayLabels: Record<string, string>
) {
  return `${translateMeetingDay(
    classRoom.meeting_day,
    weekdayLabels
  )} ${classRoom.start_time.slice(
    0,
    5
  )}–${classRoom.end_time.slice(0, 5)}`;
}

export default async function EditStudentPage({
  params,
  searchParams,
}: EditStudentPageProps) {
  const [, locale, t, actions] =
    await Promise.all([
      requireAnyRole("admin"),
      getLocale(),
      getTranslations("Students.edit"),
      getTranslations("Actions"),
    ]);

  const { id } = await params;

  const { error: formError } =
    await searchParams;

  const [
    studentResponse,
    activeEnrollmentResponse,
    latestEnrollmentResponse,
    guardianResponse,
    coursesResponse,
    classesResponse,
  ] = await Promise.all([
    supabaseAdmin
      .from("students")
      .select(
        "id, first_name, last_name, birth_date, notes, is_active"
      )
      .eq("id", id)
      .maybeSingle(),

    supabaseAdmin
      .from("enrollments")
      .select(
        "id, course_id, class_id, monthly_fee, start_date"
      )
      .eq("student_id", id)
      .eq("is_active", true)
      .order("start_date", {
        ascending: false,
      })
      .limit(1)
      .maybeSingle(),

    supabaseAdmin
      .from("enrollments")
      .select(
        "id, course_id, class_id, monthly_fee, start_date"
      )
      .eq("student_id", id)
      .order("start_date", {
        ascending: false,
      })
      .limit(1)
      .maybeSingle(),

    supabaseAdmin
      .from("student_guardians")
      .select(
        "guardian_id, guardians(first_name, last_name, phone, email)"
      )
      .eq("student_id", id)
      .eq("is_primary", true)
      .maybeSingle(),

    supabaseAdmin
      .from("courses")
      .select(
        "id, name, default_monthly_fee"
      )
      .eq("is_active", true)
      .order("name"),

    supabaseAdmin
      .from("classes")
      .select(
        "id, name, meeting_day, start_time, end_time"
      )
      .eq("is_active", true)
      .order("name"),
  ]);

  if (studentResponse.error) {
    console.error(
      "[Öğrenci düzenleme verisi alınamadı]",
      studentResponse.error
    );
  }

  if (!studentResponse.data) {
    notFound();
  }

  const relatedDataError =
    activeEnrollmentResponse.error ||
    latestEnrollmentResponse.error ||
    guardianResponse.error ||
    coursesResponse.error ||
    classesResponse.error;

  if (relatedDataError) {
    console.error(
      "[Öğrenci düzenleme ilişkili verileri alınamadı]",
      {
        activeEnrollmentError:
          activeEnrollmentResponse.error,
        latestEnrollmentError:
          latestEnrollmentResponse.error,
        guardianError:
          guardianResponse.error,
        coursesError:
          coursesResponse.error,
        classesError:
          classesResponse.error,
      }
    );
  }

  const student =
    studentResponse.data as Student;

  const activeEnrollment =
    activeEnrollmentResponse.data as unknown as
      | Enrollment
      | null;

  const latestEnrollment =
    latestEnrollmentResponse.data as unknown as
      | Enrollment
      | null;

  const enrollmentForForm =
    activeEnrollment ?? latestEnrollment;

  const guardianLink =
    guardianResponse.data as unknown as
      | GuardianLink
      | null;

  const guardian =
    guardianLink?.guardians;

  const courses =
    (coursesResponse.data ?? []) as Course[];

  const classes =
    (classesResponse.data ??
      []) as ClassRoom[];

  const hasActiveEnrollment =
    Boolean(activeEnrollment);

  const missingReferenceData =
    courses.length === 0 ||
    classes.length === 0;

  const studentFullName =
    `${student.first_name} ${student.last_name}`.trim();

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

  if (!guardianLink || !guardian) {
    return (
      <main className="min-h-screen bg-slate-100 p-4 text-slate-900 sm:p-6 md:p-10">
        <div className="mx-auto max-w-4xl">
          <PageHeader
            eyebrow={t("header.eyebrow")}
            title={studentFullName}
            description={t(
              "missingGuardian.headerDescription"
            )}
            actions={
              <Link
                href={`/ogrenciler/${student.id}`}
                className="rounded-xl border border-slate-200 bg-white px-5 py-3 text-center font-bold text-slate-700 transition hover:bg-slate-50"
              >
                {t("actions.backToProfile")}
              </Link>
            }
          />

          <SectionCard
            eyebrow={t(
              "missingGuardian.eyebrow"
            )}
            title={t(
              "missingGuardian.title"
            )}
            description={t(
              "missingGuardian.description"
            )}
          >
            <EmptyState
              title={t(
                "missingGuardian.emptyTitle"
              )}
              description={t(
                "missingGuardian.emptyDescription"
              )}
              action={
                <Link
                  href={`/ogrenciler/${student.id}`}
                  className="inline-flex rounded-xl bg-slate-800 px-5 py-3 font-bold text-white transition hover:bg-slate-900"
                >
                  {t(
                    "actions.backToProfile"
                  )}
                </Link>
              }
            />
          </SectionCard>
        </div>
      </main>
    );
  }

  if (!student.is_active) {
    return (
      <main className="min-h-screen bg-slate-100 p-4 text-slate-900 sm:p-6 md:p-10">
        <div className="mx-auto max-w-4xl">
          <PageHeader
            eyebrow={t("header.eyebrow")}
            title={studentFullName}
            description={t(
              "inactiveStudent.headerDescription"
            )}
            actions={
              <Link
                href={`/ogrenciler/${student.id}`}
                className="rounded-xl border border-slate-200 bg-white px-5 py-3 text-center font-bold text-slate-700 transition hover:bg-slate-50"
              >
                {t("actions.backToProfile")}
              </Link>
            }
          />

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
            <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5 text-amber-900">
              <p className="font-bold">
                {t(
                  "inactiveStudent.noticeTitle"
                )}
              </p>

              <p className="mt-2 text-sm leading-6">
                {t(
                  "inactiveStudent.noticeDescription"
                )}
              </p>
            </div>
          </SectionCard>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-slate-100 p-4 text-slate-900 sm:p-6 md:p-10">
      <div className="mx-auto max-w-5xl">
        <PageHeader
          eyebrow={t("header.eyebrow")}
          title={studentFullName}
          description={t(
            "header.description"
          )}
          actions={
            <>
              <Link
                href={`/ogrenciler/${student.id}`}
                className="rounded-xl border border-slate-200 bg-white px-5 py-3 text-center font-bold text-slate-700 transition hover:bg-slate-50"
              >
                {t("actions.backToProfile")}
              </Link>

              <Link
                href={`/ogrenciler/${student.id}/kayit-formu`}
                className="rounded-xl border border-violet-200 bg-violet-50 px-5 py-3 text-center font-bold text-violet-700 transition hover:bg-violet-100"
              >
                {t("actions.registrationForm")}
              </Link>
            </>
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

        {relatedDataError && (
          <div
            role="alert"
            className="mb-6 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-amber-900"
          >
            <p className="font-bold">
              {t(
                "errors.relatedDataTitle"
              )}
            </p>

            <p className="mt-1 text-sm">
              {t(
                "errors.relatedDataDescription"
              )}
            </p>
          </div>
        )}

        {!hasActiveEnrollment && (
          <div className="mb-6 rounded-2xl border border-amber-200 bg-amber-50 p-5 text-amber-900">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <p className="font-black">
                  {t(
                    "enrollmentNotice.title"
                  )}
                </p>

                <p className="mt-2 text-sm leading-6">
                  {t(
                    "enrollmentNotice.description"
                  )}
                </p>
              </div>

              <StatusPill tone="warning">
                {t(
                  "enrollmentNotice.badge"
                )}
              </StatusPill>
            </div>
          </div>
        )}

        {missingReferenceData && (
          <div
            role="alert"
            className="mb-6 rounded-2xl border border-red-200 bg-red-50 p-5 text-red-900"
          >
            <p className="font-black">
              {t(
                "referenceDataError.title"
              )}
            </p>

            <p className="mt-2 text-sm leading-6">
              {t(
                "referenceDataError.description"
              )}
            </p>
          </div>
        )}

        <form
          action={updateStudentRegistration}
        >
          <input
            type="hidden"
            name="studentId"
            value={student.id}
          />

          <input
            type="hidden"
            name="guardianId"
            value={guardianLink.guardian_id}
          />

          {hasActiveEnrollment && (
            <input
              type="hidden"
              name="enrollmentStartDate"
              value={
                activeEnrollment?.start_date ??
                ""
              }
            />
          )}

          <div className="space-y-6">
            <SectionCard
              eyebrow={t("steps.student.eyebrow")}
              title={t("steps.student.title")}
              description={t(
                "steps.student.description"
              )}
            >
              <div className="grid gap-5 md:grid-cols-2">
                <div>
                  <label
                    htmlFor="studentFirstName"
                    className="mb-2 block text-sm font-bold text-slate-800"
                  >
                    {t(
                      "fields.studentFirstName"
                    )}{" "}
                    *
                  </label>

                  <input
                    id="studentFirstName"
                    name="studentFirstName"
                    required
                    maxLength={100}
                    autoComplete="given-name"
                    defaultValue={
                      student.first_name
                    }
                    className="h-12 w-full rounded-xl border border-slate-200 bg-white px-4 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                  />
                </div>

                <div>
                  <label
                    htmlFor="studentLastName"
                    className="mb-2 block text-sm font-bold text-slate-800"
                  >
                    {t(
                      "fields.studentLastName"
                    )}{" "}
                    *
                  </label>

                  <input
                    id="studentLastName"
                    name="studentLastName"
                    required
                    maxLength={100}
                    autoComplete="family-name"
                    defaultValue={
                      student.last_name
                    }
                    className="h-12 w-full rounded-xl border border-slate-200 bg-white px-4 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                  />
                </div>

                <div>
                  <label
                    htmlFor="birthDate"
                    className="mb-2 block text-sm font-bold text-slate-800"
                  >
                    {t("fields.birthDate")}
                  </label>

                  <input
                    id="birthDate"
                    name="birthDate"
                    type="date"
                    max={getTodayInBerlin()}
                    defaultValue={
                      student.birth_date ?? ""
                    }
                    className="h-12 w-full rounded-xl border border-slate-200 bg-white px-4 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                  />
                </div>
              </div>
            </SectionCard>

            <SectionCard
              eyebrow={t(
                "steps.education.eyebrow"
              )}
              title={t(
                "steps.education.title"
              )}
              description={t(
                "steps.education.description"
              )}
              actions={
                <StatusPill
                  tone={
                    hasActiveEnrollment
                      ? "success"
                      : "warning"
                  }
                >
                  {hasActiveEnrollment
                    ? t(
                        "steps.education.updateBadge"
                      )
                    : t(
                        "steps.education.createBadge"
                      )}
                </StatusPill>
              }
            >
              {!hasActiveEnrollment && (
                <div className="mb-5 max-w-sm">
                  <label
                    htmlFor="enrollmentStartDate"
                    className="mb-2 block text-sm font-bold text-slate-800"
                  >
                    {t(
                      "fields.enrollmentStartDate"
                    )}{" "}
                    *
                  </label>

                  <input
                    id="enrollmentStartDate"
                    name="enrollmentStartDate"
                    type="date"
                    required
                    defaultValue={
                      getTodayInBerlin()
                    }
                    className="h-12 w-full rounded-xl border border-slate-200 bg-white px-4 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                  />
                </div>
              )}

              <div className="grid gap-5 md:grid-cols-2">
                <div>
                  <label
                    htmlFor="courseId"
                    className="mb-2 block text-sm font-bold text-slate-800"
                  >
                    {t("fields.course")} *
                  </label>

                  <select
                    id="courseId"
                    name="courseId"
                    required
                    disabled={
                      courses.length === 0
                    }
                    defaultValue={
                      enrollmentForForm?.course_id ??
                      ""
                    }
                    className="h-12 w-full rounded-xl border border-slate-200 bg-white px-4 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100 disabled:cursor-not-allowed disabled:bg-slate-100"
                  >
                    <option value="" disabled>
                      {courses.length > 0
                        ? t(
                            "select.coursePlaceholder"
                          )
                        : t(
                            "select.noActiveCourse"
                          )}
                    </option>

                    {courses.map((course) => (
                      <option
                        key={course.id}
                        value={course.id}
                      >
                        {t(
                          "select.courseOption",
                          {
                            name: course.name,
                            amount:
                              formatEuro(
                                course.default_monthly_fee,
                                numberLocale
                              ),
                          }
                        )}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="classId"
                    className="mb-2 block text-sm font-bold text-slate-800"
                  >
                    {t("fields.class")} *
                  </label>

                  <select
                    id="classId"
                    name="classId"
                    required
                    disabled={
                      classes.length === 0
                    }
                    defaultValue={
                      enrollmentForForm?.class_id ??
                      ""
                    }
                    className="h-12 w-full rounded-xl border border-slate-200 bg-white px-4 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100 disabled:cursor-not-allowed disabled:bg-slate-100"
                  >
                    <option value="" disabled>
                      {classes.length > 0
                        ? t(
                            "select.classPlaceholder"
                          )
                        : t(
                            "select.noActiveClass"
                          )}
                    </option>

                    {classes.map(
                      (classRoom) => (
                        <option
                          key={classRoom.id}
                          value={classRoom.id}
                        >
                          {classRoom.name} —{" "}
                          {classTimeLabel(
                            classRoom,
                            weekdayLabels
                          )}
                        </option>
                      )
                    )}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="monthlyFee"
                    className="mb-2 block text-sm font-bold text-slate-800"
                  >
                    {t("fields.monthlyFee")} *
                  </label>

                  <input
                    id="monthlyFee"
                    name="monthlyFee"
                    type="number"
                    inputMode="decimal"
                    min="0"
                    step="0.01"
                    required
                    defaultValue={
                      enrollmentForForm?.monthly_fee ??
                      ""
                    }
                    placeholder={t(
                      "placeholders.monthlyFee"
                    )}
                    className="h-12 w-full rounded-xl border border-slate-200 bg-white px-4 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                  />

                  <p className="mt-2 text-xs leading-5 text-slate-500">
                    {t(
                      "help.monthlyFee"
                    )}
                  </p>
                </div>
              </div>
            </SectionCard>

            <SectionCard
              eyebrow={t(
                "steps.guardian.eyebrow"
              )}
              title={t(
                "steps.guardian.title"
              )}
              description={t(
                "steps.guardian.description"
              )}
            >
              <div className="grid gap-5 md:grid-cols-2">
                <div>
                  <label
                    htmlFor="guardianFirstName"
                    className="mb-2 block text-sm font-bold text-slate-800"
                  >
                    {t(
                      "fields.guardianFirstName"
                    )}{" "}
                    *
                  </label>

                  <input
                    id="guardianFirstName"
                    name="guardianFirstName"
                    required
                    maxLength={100}
                    autoComplete="given-name"
                    defaultValue={
                      guardian.first_name
                    }
                    className="h-12 w-full rounded-xl border border-slate-200 bg-white px-4 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                  />
                </div>

                <div>
                  <label
                    htmlFor="guardianLastName"
                    className="mb-2 block text-sm font-bold text-slate-800"
                  >
                    {t(
                      "fields.guardianLastName"
                    )}{" "}
                    *
                  </label>

                  <input
                    id="guardianLastName"
                    name="guardianLastName"
                    required
                    maxLength={100}
                    autoComplete="family-name"
                    defaultValue={
                      guardian.last_name
                    }
                    className="h-12 w-full rounded-xl border border-slate-200 bg-white px-4 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                  />
                </div>

                <div>
                  <label
                    htmlFor="guardianPhone"
                    className="mb-2 block text-sm font-bold text-slate-800"
                  >
                    {t(
                      "fields.guardianPhone"
                    )}{" "}
                    *
                  </label>

                  <input
                    id="guardianPhone"
                    name="guardianPhone"
                    type="tel"
                    required
                    maxLength={40}
                    autoComplete="tel"
                    defaultValue={
                      guardian.phone
                    }
                    className="h-12 w-full rounded-xl border border-slate-200 bg-white px-4 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                  />
                </div>

                <div>
                  <label
                    htmlFor="guardianEmail"
                    className="mb-2 block text-sm font-bold text-slate-800"
                  >
                    {t(
                      "fields.guardianEmail"
                    )}
                  </label>

                  <input
                    id="guardianEmail"
                    name="guardianEmail"
                    type="email"
                    maxLength={254}
                    autoComplete="email"
                    defaultValue={
                      guardian.email ?? ""
                    }
                    className="h-12 w-full rounded-xl border border-slate-200 bg-white px-4 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                  />
                </div>
              </div>
            </SectionCard>

            <SectionCard
              eyebrow={t(
                "steps.notes.eyebrow"
              )}
              title={t("steps.notes.title")}
              description={t(
                "steps.notes.description"
              )}
            >
              <textarea
                id="studentNotes"
                name="studentNotes"
                rows={5}
                maxLength={2000}
                defaultValue={
                  student.notes ?? ""
                }
                placeholder={t(
                  "placeholders.notes"
                )}
                className="w-full resize-y rounded-xl border border-slate-200 bg-white px-4 py-3 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
              />

              <p className="mt-2 text-xs text-slate-500">
                {t("help.notesLimit")}
              </p>
            </SectionCard>
          </div>

          <div className="mt-8 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
            <Link
              href={`/ogrenciler/${student.id}`}
              className="inline-flex min-h-12 items-center justify-center rounded-xl border border-slate-200 bg-white px-5 py-3 text-center font-bold text-slate-700 transition hover:bg-slate-50"
            >
              {actions("cancel")}
            </Link>

            <UpdateStudentRegistrationButton
              disabled={missingReferenceData}
            />
          </div>
        </form>
      </div>
    </main>
  );
}