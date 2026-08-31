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
import DeleteStudentActionButton from "@/components/DeleteStudentActionButton";
import {
  archiveStudentInstead,
  deleteStudentPermanently,
} from "./actions";

type Student = {
  id: string;
  first_name: string;
  last_name: string;
  is_active: boolean;
  inactive_at: string | null;
  inactive_reason: string | null;
};

type DeleteStudentPageProps = {
  params: Promise<{
    id: string;
  }>;
  searchParams: Promise<{
    error?: string;
  }>;
};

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

export default async function DeleteStudentPage({
  params,
  searchParams,
}: DeleteStudentPageProps) {
  const [, locale, t, actions] =
    await Promise.all([
      requireAnyRole("admin"),
      getLocale(),
      getTranslations("Students.delete"),
      getTranslations("Actions"),
    ]);

  const { id } = await params;

  const { error: formError } =
    await searchParams;

  const [
    studentResponse,
    paymentsResponse,
    attendanceResponse,
    enrollmentsResponse,
    guardianLinksResponse,
    registrationDetailsResponse,
    courseSelectionsResponse,
    sepaMandatesResponse,
    learningAssessmentsResponse,
    memorizationProgressResponse,
    quranStageProgressResponse,
    quranReadingProfilesResponse,
    quranReadingLogsResponse,
    tajweedProgressResponse,
    familyCampaignProgressResponse,
  ] = await Promise.all([
    supabaseAdmin
      .from("students")
      .select(
        "id, first_name, last_name, is_active, inactive_at, inactive_reason"
      )
      .eq("id", id)
      .maybeSingle(),

    supabaseAdmin
      .from("payments")
      .select("id", {
        count: "exact",
        head: true,
      })
      .eq("student_id", id),

    supabaseAdmin
      .from("attendance_records")
      .select("id", {
        count: "exact",
        head: true,
      })
      .eq("student_id", id),

    supabaseAdmin
      .from("enrollments")
      .select("id", {
        count: "exact",
        head: true,
      })
      .eq("student_id", id),

    supabaseAdmin
      .from("student_guardians")
      .select("student_id", {
        count: "exact",
        head: true,
      })
      .eq("student_id", id),

    supabaseAdmin
      .from(
        "student_registration_details"
      )
      .select("student_id", {
        count: "exact",
        head: true,
      })
      .eq("student_id", id),

    supabaseAdmin
      .from(
        "student_course_selections"
      )
      .select("student_id", {
        count: "exact",
        head: true,
      })
      .eq("student_id", id),

    supabaseAdmin
      .from("student_sepa_mandates")
      .select("id", {
        count: "exact",
        head: true,
      })
      .eq("student_id", id),

    supabaseAdmin
      .from(
        "student_curriculum_assessments"
      )
      .select("id", {
        count: "exact",
        head: true,
      })
      .eq("student_id", id),

    supabaseAdmin
      .from(
        "student_memorization_progress"
      )
      .select("id", {
        count: "exact",
        head: true,
      })
      .eq("student_id", id),

    supabaseAdmin
      .from(
        "student_quran_stage_progress"
      )
      .select("id", {
        count: "exact",
        head: true,
      })
      .eq("student_id", id),

    supabaseAdmin
      .from(
        "student_quran_reading_profiles"
      )
      .select("id", {
        count: "exact",
        head: true,
      })
      .eq("student_id", id),

    supabaseAdmin
      .from(
        "student_quran_reading_logs"
      )
      .select("id", {
        count: "exact",
        head: true,
      })
      .eq("student_id", id),

    supabaseAdmin
      .from(
        "student_tajweed_progress"
      )
      .select("id", {
        count: "exact",
        head: true,
      })
      .eq("student_id", id),

    supabaseAdmin
      .from(
        "student_family_campaign_task_progress"
      )
      .select("id", {
        count: "exact",
        head: true,
      })
      .eq("student_id", id),
  ]);

  if (studentResponse.error) {
    console.error(
      "[Öğrenci silme sayfası öğrenci hatası]",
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

  const databaseError =
    paymentsResponse.error ||
    attendanceResponse.error ||
    enrollmentsResponse.error ||
    guardianLinksResponse.error ||
    registrationDetailsResponse.error ||
    courseSelectionsResponse.error ||
    sepaMandatesResponse.error ||
    learningAssessmentsResponse.error ||
    memorizationProgressResponse.error ||
    quranStageProgressResponse.error ||
    quranReadingProfilesResponse.error ||
    quranReadingLogsResponse.error ||
    tajweedProgressResponse.error ||
    familyCampaignProgressResponse.error;

  if (databaseError) {
    console.error(
      "[Öğrenci silme sayfası bağlı kayıt hatası]",
      {
        paymentsError:
          paymentsResponse.error,
        attendanceError:
          attendanceResponse.error,
        enrollmentsError:
          enrollmentsResponse.error,
        guardianLinksError:
          guardianLinksResponse.error,
        registrationDetailsError:
          registrationDetailsResponse.error,
        courseSelectionsError:
          courseSelectionsResponse.error,
        sepaMandatesError:
          sepaMandatesResponse.error,
        learningAssessmentsError:
          learningAssessmentsResponse.error,
        memorizationProgressError:
          memorizationProgressResponse.error,
        quranStageProgressError:
          quranStageProgressResponse.error,
        quranReadingProfilesError:
          quranReadingProfilesResponse.error,
        quranReadingLogsError:
          quranReadingLogsResponse.error,
        tajweedProgressError:
          tajweedProgressResponse.error,
        familyCampaignProgressError:
          familyCampaignProgressResponse.error,
      }
    );
  }

  const paymentCount =
    paymentsResponse.count ?? 0;

  const attendanceCount =
    attendanceResponse.count ?? 0;

  const enrollmentCount =
    enrollmentsResponse.count ?? 0;

  const guardianLinkCount =
    guardianLinksResponse.count ?? 0;

  const registrationDetailCount =
    registrationDetailsResponse.count ?? 0;

  const courseSelectionCount =
    courseSelectionsResponse.count ?? 0;

  const sepaMandateCount =
    sepaMandatesResponse.count ?? 0;

  const protectedEducationCount =
    (learningAssessmentsResponse.count ?? 0) +
    (memorizationProgressResponse.count ?? 0) +
    (quranStageProgressResponse.count ?? 0) +
    (quranReadingProfilesResponse.count ?? 0) +
    (quranReadingLogsResponse.count ?? 0) +
    (tajweedProgressResponse.count ?? 0) +
    (familyCampaignProgressResponse.count ?? 0);

  const additionalProtectedHistoryCount =
    sepaMandateCount +
    protectedEducationCount;

  const removableRelationCount =
    enrollmentCount +
    guardianLinkCount +
    registrationDetailCount +
    courseSelectionCount;

  const otherRelationCount =
    guardianLinkCount +
    registrationDetailCount +
    courseSelectionCount;

  const hasProtectedHistory =
    paymentCount > 0 ||
    attendanceCount > 0 ||
    additionalProtectedHistoryCount > 0;

  const canDeletePermanently =
    !databaseError &&
    !hasProtectedHistory;

  const studentName =
    `${student.first_name} ${student.last_name}`.trim();

  const intlLocale =
    getIntlLocale(locale);

  return (
    <main className="min-h-screen bg-slate-100 p-4 text-slate-900 sm:p-6 md:p-10">
      <div className="mx-auto max-w-5xl">
        <PageHeader
          eyebrow={t("header.eyebrow")}
          title={studentName}
          description={t(
            "header.description"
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
              {t("errors.formTitle")}
            </p>

            <p className="mt-1 text-sm">
              {formError}
            </p>
          </div>
        )}

        {databaseError && (
          <div
            role="alert"
            className="mb-6 rounded-2xl border border-red-200 bg-red-50 p-5 text-red-900"
          >
            <p className="font-black">
              {t(
                "errors.databaseTitle"
              )}
            </p>

            <p className="mt-2 text-sm leading-6">
              {t(
                "errors.databaseDescription"
              )}
            </p>
          </div>
        )}

        <section className="mb-8 grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            title={t(
              "summary.payments.title"
            )}
            value={paymentCount.toString()}
            description={t(
              "summary.payments.description"
            )}
            tone={
              paymentCount > 0
                ? "red"
                : "emerald"
            }
          />

          <StatCard
            title={t(
              "summary.attendance.title"
            )}
            value={attendanceCount.toString()}
            description={t(
              "summary.attendance.description"
            )}
            tone={
              attendanceCount > 0
                ? "red"
                : "emerald"
            }
          />

          <StatCard
            title={t(
              "summary.enrollments.title"
            )}
            value={enrollmentCount.toString()}
            description={t(
              "summary.enrollments.description"
            )}
            tone={
              enrollmentCount > 0
                ? "amber"
                : "slate"
            }
          />

          <StatCard
            title={t(
              "summary.otherRelations.title"
            )}
            value={otherRelationCount.toString()}
            description={t(
              "summary.otherRelations.description"
            )}
            tone={
              removableRelationCount > 0
                ? "amber"
                : "slate"
            }
          />
        </section>

        {databaseError ? (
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
        ) : canDeletePermanently ? (
          <SectionCard
            eyebrow={t(
              "permanentDelete.eyebrow"
            )}
            title={t(
              "permanentDelete.title"
            )}
            description={t(
              "permanentDelete.description"
            )}
            actions={
              <StatusPill tone="danger">
                {t(
                  "permanentDelete.badge"
                )}
              </StatusPill>
            }
          >
            <div className="rounded-2xl border-2 border-red-200 bg-red-50 p-5 text-red-900">
              <p className="font-black">
                {t(
                  "permanentDelete.warningTitle"
                )}
              </p>

              <p className="mt-2 text-sm leading-6">
                {t(
                  "permanentDelete.warningDescription",
                  {
                    count:
                      removableRelationCount,
                  }
                )}
              </p>
            </div>

            <form
              action={
                deleteStudentPermanently
              }
              className="mt-6 space-y-5"
            >
              <input
                type="hidden"
                name="studentId"
                value={student.id}
              />

              <label className="flex cursor-pointer items-start gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-4">
                <input
                  type="checkbox"
                  name="confirmDelete"
                  value="yes"
                  required
                  className="mt-1 h-4 w-4 rounded border-slate-300 text-red-600 focus:ring-red-500"
                />

                <span>
                  <span className="block font-bold text-slate-900">
                    {t(
                      "permanentDelete.checkboxTitle"
                    )}
                  </span>

                  <span className="mt-1 block text-sm leading-6 text-slate-600">
                    {t(
                      "permanentDelete.checkboxDescription",
                      {
                        name: studentName,
                      }
                    )}
                  </span>
                </span>
              </label>

              <div>
                <label
                  htmlFor="deleteConfirmationText"
                  className="mb-2 block text-sm font-bold text-slate-800"
                >
                  {t(
                    "permanentDelete.confirmationLabel",
                    {
                      word: t(
                        "permanentDelete.confirmationWord"
                      ),
                    }
                  )}{" "}
                  *
                </label>

                <input
                  id="deleteConfirmationText"
                  name="deleteConfirmationText"
                  required
                  autoComplete="off"
                  placeholder={t(
                    "permanentDelete.confirmationWord"
                  )}
                  className="h-12 w-full rounded-xl border border-slate-200 bg-white px-4 uppercase outline-none transition focus:border-red-500 focus:ring-2 focus:ring-red-100"
                />
              </div>

              <div className="flex flex-col-reverse gap-3 border-t border-slate-200 pt-6 sm:flex-row sm:justify-end">
                <Link
                  href={`/ogrenciler/${student.id}`}
                  className="inline-flex min-h-12 items-center justify-center rounded-xl border border-slate-200 bg-white px-5 py-3 text-sm font-bold text-slate-700 transition hover:bg-slate-50"
                >
                  {actions("cancel")}
                </Link>

                <DeleteStudentActionButton mode="delete" />
              </div>
            </form>
          </SectionCard>
        ) : student.is_active ? (
          <SectionCard
            eyebrow={t(
              "archiveInstead.eyebrow"
            )}
            title={t(
              "archiveInstead.title"
            )}
            description={t(
              "archiveInstead.description"
            )}
            actions={
              <StatusPill tone="warning">
                {t(
                  "archiveInstead.badge"
                )}
              </StatusPill>
            }
          >
            <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5 text-amber-950">
              <p className="font-black">
                {t(
                  "archiveInstead.whyTitle"
                )}
              </p>

              <p className="mt-2 text-sm leading-6">
                {t(
                  "archiveInstead.whyDescription"
                )}
              </p>
            </div>

            <form
              action={archiveStudentInstead}
              className="mt-6 space-y-5"
            >
              <input
                type="hidden"
                name="studentId"
                value={student.id}
              />

              <div>
                <label
                  htmlFor="inactiveReason"
                  className="mb-2 block text-sm font-bold text-slate-800"
                >
                  {t(
                    "archiveInstead.reasonLabel"
                  )}{" "}
                  *
                </label>

                <textarea
                  id="inactiveReason"
                  name="inactiveReason"
                  rows={5}
                  required
                  minLength={10}
                  maxLength={500}
                  defaultValue={t(
                    "archiveInstead.defaultReason"
                  )}
                  className="w-full resize-y rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none transition focus:border-amber-500 focus:ring-2 focus:ring-amber-100"
                />

                <p className="mt-2 text-xs text-slate-500">
                  {t(
                    "archiveInstead.reasonHelp"
                  )}
                </p>
              </div>

              <label className="flex cursor-pointer items-start gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-4">
                <input
                  type="checkbox"
                  name="confirmArchive"
                  value="yes"
                  required
                  className="mt-1 h-4 w-4 rounded border-slate-300 text-amber-600 focus:ring-amber-500"
                />

                <span>
                  <span className="block font-bold text-slate-900">
                    {t(
                      "archiveInstead.checkboxTitle"
                    )}
                  </span>

                  <span className="mt-1 block text-sm leading-6 text-slate-600">
                    {t(
                      "archiveInstead.checkboxDescription"
                    )}
                  </span>
                </span>
              </label>

              <div className="flex flex-col-reverse gap-3 border-t border-slate-200 pt-6 sm:flex-row sm:justify-end">
                <Link
                  href={`/ogrenciler/${student.id}`}
                  className="inline-flex min-h-12 items-center justify-center rounded-xl border border-slate-200 bg-white px-5 py-3 text-sm font-bold text-slate-700 transition hover:bg-slate-50"
                >
                  {actions("cancel")}
                </Link>

                <DeleteStudentActionButton mode="archive" />
              </div>
            </form>
          </SectionCard>
        ) : (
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
                    t(
                      "fallbacks.unspecified"
                    )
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
        )}
      </div>
    </main>
  );
}