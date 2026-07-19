import Link from "next/link";
import {
  getLocale,
  getTranslations,
} from "next-intl/server";
import { notFound } from "next/navigation";
import { requireAnyRole } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { deactivateStudent } from "./actions";
import DeactivateStudentSubmitButton from "@/components/DeactivateStudentSubmitButton";
import PageHeader from "@/components/ui/PageHeader";
import SectionCard from "@/components/ui/SectionCard";
import EmptyState from "@/components/ui/EmptyState";
import StatusPill from "@/components/ui/StatusPill";

type Student = {
  id: string;
  first_name: string;
  last_name: string;
  is_active: boolean;
  created_at: string;
  inactive_at: string | null;
  inactive_reason: string | null;
};

type ActiveEnrollment = {
  id: string;
  start_date: string;
  monthly_fee: number | string;
  courses: {
    name: string;
  } | null;
  classes: {
    name: string;
  } | null;
};

type DeactivateStudentPageProps = {
  params: Promise<{
    id: string;
  }>;
  searchParams: Promise<{
    error?: string;
  }>;
};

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

function getIntlLocale(locale: string) {
  return locale === "de"
    ? "de-DE"
    : "tr-TR";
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

function formatEuro(
  amount: number | string,
  locale: string
) {
  const numberValue = Number(amount ?? 0);

  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency: "EUR",
  }).format(
    Number.isFinite(numberValue)
      ? numberValue
      : 0
  );
}

function laterDate(
  firstDate: string,
  secondDate?: string
) {
  if (!secondDate) {
    return firstDate;
  }

  return firstDate > secondDate
    ? firstDate
    : secondDate;
}

export default async function DeactivateStudentPage({
  params,
  searchParams,
}: DeactivateStudentPageProps) {
  const [, locale, t, actions] =
    await Promise.all([
      requireAnyRole("admin"),
      getLocale(),
      getTranslations(
        "Students.deactivate"
      ),
      getTranslations("Actions"),
    ]);

  const { id } = await params;

  const { error: formError } =
    await searchParams;

  const [
    studentResponse,
    enrollmentResponse,
  ] = await Promise.all([
    supabaseAdmin
      .from("students")
      .select(
        "id, first_name, last_name, is_active, created_at, inactive_at, inactive_reason"
      )
      .eq("id", id)
      .maybeSingle(),

    supabaseAdmin
      .from("enrollments")
      .select(
        "id, start_date, monthly_fee, courses(name), classes(name)"
      )
      .eq("student_id", id)
      .eq("is_active", true)
      .order("start_date", {
        ascending: false,
      })
      .limit(2),
  ]);

  if (studentResponse.error) {
    console.error(
      "[Pasife alma öğrencisi alınamadı]",
      studentResponse.error
    );
  }

  if (
    studentResponse.error ||
    !studentResponse.data
  ) {
    notFound();
  }

  if (enrollmentResponse.error) {
    console.error(
      "[Pasife alma aktif eğitim kaydı alınamadı]",
      enrollmentResponse.error
    );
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

  const hasMultipleActiveEnrollments =
    activeEnrollments.length > 1;

  const studentFullName =
    `${student.first_name} ${student.last_name}`.trim();

  const today = getTodayInBerlin();

  const minimumInactiveDate = laterDate(
    student.created_at.slice(0, 10),
    enrollment?.start_date
  );

  const canSubmit =
    !enrollmentResponse.error &&
    !hasMultipleActiveEnrollments;

  const intlLocale =
    getIntlLocale(locale);

  if (!student.is_active) {
    return (
      <main className="min-h-screen bg-slate-100 p-4 text-slate-900 sm:p-6 md:p-10">
        <div className="mx-auto max-w-3xl">
          <PageHeader
            eyebrow={t(
              "alreadyInactive.headerEyebrow"
            )}
            title={studentFullName}
            description={t(
              "alreadyInactive.headerDescription"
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
              "alreadyInactive.eyebrow"
            )}
            title={t(
              "alreadyInactive.title"
            )}
            description={t(
              "alreadyInactive.description"
            )}
            actions={
              <StatusPill tone="warning">
                {t(
                  "alreadyInactive.badge"
                )}
              </StatusPill>
            }
          >
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                <p className="text-xs font-black tracking-wider text-slate-500">
                  {t(
                    "alreadyInactive.inactiveDateLabel"
                  )}
                </p>

                <p className="mt-2 font-bold">
                  {formatDate(
                    student.inactive_at,
                    intlLocale,
                    t("fallbacks.unspecified")
                  )}
                </p>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                <p className="text-xs font-black tracking-wider text-slate-500">
                  {t(
                    "alreadyInactive.reasonLabel"
                  )}
                </p>

                <p className="mt-2 font-bold">
                  {student.inactive_reason ||
                    t(
                      "fallbacks.unspecified"
                    )}
                </p>
              </div>
            </div>
          </SectionCard>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-slate-100 p-4 text-slate-900 sm:p-6 md:p-10">
      <div className="mx-auto max-w-3xl">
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
              className="rounded-xl border border-slate-200 bg-white px-5 py-3 text-center font-bold text-slate-700 transition hover:bg-slate-50"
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
              {t("errors.formTitle")}
            </p>

            <p className="mt-1 text-sm">
              {formError}
            </p>
          </div>
        )}

        {enrollmentResponse.error && (
          <div
            role="alert"
            className="mb-6 rounded-2xl border border-red-200 bg-red-50 p-4 text-red-800"
          >
            <p className="font-bold">
              {t(
                "errors.enrollmentCheckTitle"
              )}
            </p>

            <p className="mt-1 text-sm">
              {t(
                "errors.enrollmentCheckDescription"
              )}
            </p>
          </div>
        )}

        {hasMultipleActiveEnrollments && (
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

        <SectionCard
          className="mb-6"
          eyebrow={t("summary.eyebrow")}
          title={studentFullName}
          description={t(
            "summary.description"
          )}
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
              <p className="text-xs font-black tracking-wider text-slate-500">
                {t(
                  "summary.studentStatusLabel"
                )}
              </p>

              <div className="mt-2">
                <StatusPill tone="success">
                  {t(
                    "summary.activeStatus"
                  )}
                </StatusPill>
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
              <p className="text-xs font-black tracking-wider text-slate-500">
                {t(
                  "summary.activeEnrollmentLabel"
                )}
              </p>

              <p className="mt-2 font-bold">
                {enrollment
                  ? enrollment.courses?.name ??
                    t(
                      "fallbacks.programMissing"
                    )
                  : t(
                      "fallbacks.noActiveEnrollment"
                    )}
              </p>

              {enrollment?.classes?.name && (
                <p className="mt-1 text-sm text-slate-500">
                  {enrollment.classes.name}
                </p>
              )}
            </div>

            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
              <p className="text-xs font-black tracking-wider text-slate-500">
                {t(
                  "summary.startDateLabel"
                )}
              </p>

              <p className="mt-2 font-bold">
                {enrollment
                  ? formatDate(
                      enrollment.start_date,
                      intlLocale,
                      t(
                        "fallbacks.unspecified"
                      )
                    )
                  : "—"}
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
              <p className="text-xs font-black tracking-wider text-slate-500">
                {t(
                  "summary.monthlyFeeLabel"
                )}
              </p>

              <p className="mt-2 font-bold text-emerald-700">
                {enrollment
                  ? formatEuro(
                      enrollment.monthly_fee,
                      intlLocale
                    )
                  : "—"}
              </p>
            </div>
          </div>
        </SectionCard>

        {canSubmit ? (
          <SectionCard
            eyebrow={t(
              "confirmation.eyebrow"
            )}
            title={t(
              "confirmation.title"
            )}
            description={t(
              "confirmation.description"
            )}
          >
            <form action={deactivateStudent}>
              <input
                type="hidden"
                name="studentId"
                value={student.id}
              />

              <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5 text-sm leading-6 text-amber-900">
                <p className="font-black">
                  {t(
                    "confirmation.warningTitle"
                  )}
                </p>

                <p className="mt-2">
                  {t(
                    "confirmation.warningDescription"
                  )}
                </p>
              </div>

              <div className="mt-6">
                <label
                  htmlFor="inactiveDate"
                  className="mb-2 block text-sm font-bold text-slate-800"
                >
                  {t(
                    "fields.inactiveDate"
                  )}{" "}
                  *
                </label>

                <input
                  id="inactiveDate"
                  name="inactiveDate"
                  type="date"
                  required
                  min={minimumInactiveDate}
                  max={today}
                  defaultValue={today}
                  className="h-12 w-full rounded-xl border border-slate-200 bg-white px-4 outline-none transition focus:border-red-500 focus:ring-2 focus:ring-red-100"
                />

                <p className="mt-2 text-xs leading-5 text-slate-500">
                  {t(
                    "fields.inactiveDateHelp"
                  )}
                </p>
              </div>

              <div className="mt-5">
                <label
                  htmlFor="reason"
                  className="mb-2 block text-sm font-bold text-slate-800"
                >
                  {t("fields.reason")} *
                </label>

                <textarea
                  id="reason"
                  name="reason"
                  required
                  minLength={10}
                  maxLength={500}
                  rows={5}
                  placeholder={t(
                    "fields.reasonPlaceholder"
                  )}
                  className="w-full resize-y rounded-xl border border-slate-200 bg-white px-4 py-3 outline-none transition focus:border-red-500 focus:ring-2 focus:ring-red-100"
                />

                <p className="mt-2 text-xs leading-5 text-slate-500">
                  {t(
                    "fields.reasonHelp"
                  )}
                </p>
              </div>

              <label className="mt-6 flex cursor-pointer items-start gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-4">
                <input
                  type="checkbox"
                  name="confirmDeactivation"
                  value="yes"
                  required
                  className="mt-1 h-4 w-4 rounded border-slate-300 text-red-600 focus:ring-red-500"
                />

                <span>
                  <span className="block font-bold text-slate-900">
                    {t(
                      "confirmation.checkboxTitle"
                    )}
                  </span>

                  <span className="mt-1 block text-sm leading-6 text-slate-600">
                    {t(
                      "confirmation.checkboxDescription"
                    )}
                  </span>
                </span>
              </label>

              <div className="mt-8 flex flex-col-reverse gap-3 border-t border-slate-200 pt-6 sm:flex-row sm:justify-end">
                <Link
                  href={`/ogrenciler/${student.id}`}
                  className="inline-flex min-h-12 items-center justify-center rounded-xl border border-slate-200 bg-white px-5 py-3 text-center font-bold text-slate-700 transition hover:bg-slate-50"
                >
                  {actions("cancel")}
                </Link>

                <DeactivateStudentSubmitButton />
              </div>
            </form>
          </SectionCard>
        ) : (
          <SectionCard
            eyebrow={t(
              "blocked.eyebrow"
            )}
            title={t("blocked.title")}
            description={t(
              "blocked.description"
            )}
          >
            <EmptyState
              title={t(
                "blocked.emptyTitle"
              )}
              description={t(
                "blocked.emptyDescription"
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
        )}
      </div>
    </main>
  );
}