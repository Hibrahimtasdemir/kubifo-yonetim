import Image from "next/image";
import Link from "next/link";
import {
  getLocale,
  getTranslations,
} from "next-intl/server";
import { notFound } from "next/navigation";
import { requireAnyRole } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { kubifo } from "@/lib/kubifo";
import PrintStudentRegistrationButton from "@/components/PrintStudentRegistrationButton";
import PageHeader from "@/components/ui/PageHeader";
import StatusPill from "@/components/ui/StatusPill";

type Student = {
  id: string;
  first_name: string;
  last_name: string;
  birth_date: string | null;
  created_at: string;
};

type Enrollment = {
  monthly_fee: number | string;
  start_date: string;
  courses: {
    name: string;
  } | null;
  classes: {
    name: string;
    meeting_day: string;
    start_time: string;
    end_time: string;
  } | null;
};

type GuardianLink = {
  relationship: string;
  guardians: {
    first_name: string;
    last_name: string;
    phone: string;
    email: string | null;
    street_address: string | null;
    postal_code: string | null;
    city: string | null;
  } | null;
};

type RegistrationDetails = {
  school_name: string | null;
  school_grade: string | null;
  registration_fee: number | string;
  annual_material_fee: number | string;
  gdpr_consent: boolean;
  gdpr_consent_date: string | null;
  registration_date: string;
};

type CourseSelection = {
  position: number;
  courses: {
    name: string;
  } | null;
};

type StudentRegistrationFormPageProps = {
  params: Promise<{
    id: string;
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

function getIntlLocale(locale: string) {
  return locale === "de"
    ? "de-DE"
    : "tr-TR";
}

function formatDate(
  dateValue: string | null | undefined,
  locale: string,
  unspecifiedLabel: string
) {
  if (!dateValue) {
    return unspecifiedLabel;
  }

  const datePart = dateValue.slice(0, 10);

  const date = new Date(
    `${datePart}T12:00:00`
  );

  if (Number.isNaN(date.getTime())) {
    return unspecifiedLabel;
  }

  return new Intl.DateTimeFormat(locale, {
    day: "2-digit",
    month: "long",
    year: "numeric",
  }).format(date);
}

function formatEuro(
  amount:
    | number
    | string
    | null
    | undefined,
  locale: string
) {
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency: "EUR",
  }).format(toNumber(amount));
}

function translateWeekday(
  value: string,
  labels: Record<string, string>
) {
  const normalized = value
    .trim()
    .toLocaleLowerCase("tr-TR");

  const aliases: Record<string, string> = {
    pazartesi: "monday",
    monday: "monday",
    montag: "monday",
    salı: "tuesday",
    sali: "tuesday",
    tuesday: "tuesday",
    dienstag: "tuesday",
    çarşamba: "wednesday",
    carsamba: "wednesday",
    wednesday: "wednesday",
    mittwoch: "wednesday",
    perşembe: "thursday",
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

  const canonical =
    aliases[normalized];

  return canonical
    ? labels[canonical]
    : value;
}

function formatClassTime(
  classRoom: Enrollment["classes"],
  weekdayLabels: Record<string, string>,
  unspecifiedLabel: string
) {
  if (!classRoom) {
    return unspecifiedLabel;
  }

  const meetingDay = translateWeekday(
    classRoom.meeting_day,
    weekdayLabels
  );

  return `${meetingDay} ${classRoom.start_time.slice(
    0,
    5
  )}–${classRoom.end_time.slice(0, 5)}`;
}

function valueOrDash(
  value: string | null | undefined
) {
  return value?.trim() || "—";
}

function getRelationshipLabel(
  relationship: string,
  labels: Record<string, string>
) {
  return (
    labels[relationship] ??
    relationship
  );
}

export default async function StudentRegistrationFormPage({
  params,
}: StudentRegistrationFormPageProps) {
  const [, locale, t] =
    await Promise.all([
      requireAnyRole(
        "admin",
        "finance"
      ),
      getLocale(),
      getTranslations(
        "Students.registrationForm"
      ),
    ]);

  const { id } = await params;

  const [
    studentResponse,
    enrollmentResponse,
    guardianResponse,
    registrationDetailsResponse,
    courseSelectionsResponse,
  ] = await Promise.all([
    supabaseAdmin
      .from("students")
      .select(
        "id, first_name, last_name, birth_date, created_at"
      )
      .eq("id", id)
      .maybeSingle(),

    supabaseAdmin
      .from("enrollments")
      .select(
        "monthly_fee, start_date, courses(name), classes(name, meeting_day, start_time, end_time)"
      )
      .eq("student_id", id)
      .eq("is_active", true)
      .order("start_date", {
        ascending: false,
      })
      .limit(1)
      .maybeSingle(),

    supabaseAdmin
      .from("student_guardians")
      .select(
        "relationship, guardians(first_name, last_name, phone, email, street_address, postal_code, city)"
      )
      .eq("student_id", id)
      .eq("is_primary", true)
      .maybeSingle(),

    supabaseAdmin
      .from(
        "student_registration_details"
      )
      .select(
        "school_name, school_grade, registration_fee, annual_material_fee, gdpr_consent, gdpr_consent_date, registration_date"
      )
      .eq("student_id", id)
      .maybeSingle(),

    supabaseAdmin
      .from(
        "student_course_selections"
      )
      .select(
        "position, courses(name)"
      )
      .eq("student_id", id)
      .order("position"),
  ]);

  if (studentResponse.error) {
    console.error(
      "[Kayıt formu öğrenci bilgisi alınamadı]",
      studentResponse.error
    );
  }

  if (
    studentResponse.error ||
    !studentResponse.data
  ) {
    notFound();
  }

  const relatedDataError =
    enrollmentResponse.error ||
    guardianResponse.error ||
    registrationDetailsResponse.error ||
    courseSelectionsResponse.error;

  if (relatedDataError) {
    console.error(
      "[Kayıt formu verileri alınamadı]",
      {
        enrollmentError:
          enrollmentResponse.error,
        guardianError:
          guardianResponse.error,
        registrationDetailsError:
          registrationDetailsResponse.error,
        courseSelectionsError:
          courseSelectionsResponse.error,
      }
    );
  }

  const student =
    studentResponse.data as Student;

  const enrollment =
    enrollmentResponse.data as unknown as
      | Enrollment
      | null;

  const guardianLink =
    guardianResponse.data as unknown as
      | GuardianLink
      | null;

  const registrationDetails =
    registrationDetailsResponse.data as
      | RegistrationDetails
      | null;

  const courseSelections =
    (courseSelectionsResponse.data ??
      []) as unknown as CourseSelection[];

  const guardian =
    guardianLink?.guardians;

  const studentFullName =
    `${student.first_name} ${student.last_name}`.trim();

  const registrationDate =
    registrationDetails?.registration_date ??
    enrollment?.start_date ??
    student.created_at;

  const selectedCourseNames =
    courseSelections
      .map(
        (selection) =>
          selection.courses?.name?.trim() ??
          ""
      )
      .filter(Boolean);

  const uniqueCourseNames = Array.from(
    new Set(selectedCourseNames)
  );

  const monthlyFee = toNumber(
    enrollment?.monthly_fee
  );

  const registrationFee = toNumber(
    registrationDetails?.registration_fee
  );

  const materialFee = toNumber(
    registrationDetails?.annual_material_fee
  );

  const initialTotal =
    monthlyFee +
    registrationFee +
    materialFee;

  const missingInformation = [
    !student.birth_date
      ? t(
          "missingInformation.birthDate"
        )
      : null,
    !guardian
      ? t(
          "missingInformation.primaryGuardian"
        )
      : null,
    !enrollment
      ? t(
          "missingInformation.activeEnrollment"
        )
      : null,
    !registrationDetails
      ? t(
          "missingInformation.registrationDetails"
        )
      : null,
    guardian &&
    (!guardian.street_address ||
      !guardian.postal_code ||
      !guardian.city)
      ? t(
          "missingInformation.guardianAddress"
        )
      : null,
  ].filter(
    (item): item is string =>
      Boolean(item)
  );

  const intlLocale =
    getIntlLocale(locale);

  const missingInformationText =
    new Intl.ListFormat(intlLocale, {
      style: "long",
      type: "conjunction",
    }).format(missingInformation);

  const relationshipLabels = {
    mother: t(
      "relationships.mother"
    ),
    father: t(
      "relationships.father"
    ),
    parent: t(
      "relationships.parent"
    ),
    guardian: t(
      "relationships.guardian"
    ),
    other: t(
      "relationships.other"
    ),
  };

  const weekdayLabels = {
    monday: t("weekdays.monday"),
    tuesday: t("weekdays.tuesday"),
    wednesday: t(
      "weekdays.wednesday"
    ),
    thursday: t(
      "weekdays.thursday"
    ),
    friday: t("weekdays.friday"),
    saturday: t(
      "weekdays.saturday"
    ),
    sunday: t("weekdays.sunday"),
  };

  return (
    <main className="print-page min-h-screen bg-slate-100 p-4 text-slate-900 sm:p-6 md:p-10">
      <div className="mx-auto max-w-5xl">
        <div className="no-print">
          <PageHeader
            eyebrow={t(
              "header.eyebrow"
            )}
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
                  {t(
                    "actions.backToProfile"
                  )}
                </Link>

                <PrintStudentRegistrationButton />
              </>
            }
          />
        </div>

        {relatedDataError && (
          <div
            role="alert"
            className="no-print mb-6 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-amber-900"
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

        {missingInformation.length >
          0 && (
          <div className="no-print mb-6 rounded-2xl border border-amber-200 bg-amber-50 p-5 text-amber-950">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <p className="font-black">
                  {t(
                    "missingInformation.title"
                  )}
                </p>

                <p className="mt-1 text-sm">
                  {t(
                    "missingInformation.description"
                  )}
                </p>
              </div>

              <StatusPill tone="warning">
                {t(
                  "missingInformation.badge",
                  {
                    count:
                      missingInformation.length,
                  }
                )}
              </StatusPill>
            </div>

            <p className="mt-3 text-sm leading-6">
              {missingInformationText}
            </p>
          </div>
        )}

        <section className="print-document student-registration-document overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
          <div className="registration-top border-b border-slate-200 bg-slate-50 p-5 sm:p-6 md:p-8">
            <div className="flex flex-col gap-6 sm:flex-row sm:items-start sm:justify-between">
              <div className="flex items-start gap-4">
                <Image
                  src="/kubifo-logo.jpg"
                  alt={t("document.logoAlt")}
                  width={72}
                  height={72}
                  priority
                  className="h-16 w-16 shrink-0 rounded-2xl object-contain"
                />

                <div>
                  <p className="text-xs font-black tracking-[0.18em] text-slate-500">
                    {kubifo.shortName.toUpperCase()}
                  </p>

                  <h2 className="mt-1 text-xl font-black tracking-tight text-slate-900">
                    {kubifo.legalName}
                  </h2>

                  <p className="mt-2 text-sm leading-6 text-slate-500">
                    {kubifo.addressLine1}
                    <br />
                    {kubifo.addressLine2}
                  </p>

                  <p className="mt-1 text-sm text-slate-500">
                    {kubifo.email} ·{" "}
                    {kubifo.website}
                  </p>
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:min-w-56 sm:text-right">
                <p className="text-xs font-black tracking-widest text-slate-500">
                  {t(
                    "document.registrationDateLabel"
                  )}
                </p>

                <p className="mt-2 text-lg font-black text-slate-900">
                  {formatDate(
                    registrationDate,
                    intlLocale,
                    t(
                      "fallbacks.unspecified"
                    )
                  )}
                </p>

                <p className="mt-3 text-xs font-semibold text-slate-500">
                  {t(
                    "document.studentNumberLabel"
                  )}
                </p>

                <p className="mt-1 break-all font-mono text-xs text-slate-700">
                  {student.id}
                </p>
              </div>
            </div>
          </div>

          <div className="p-5 sm:p-6 md:p-8">
            <section className="registration-section border-b border-slate-200 pb-5">
              <p className="text-sm font-black tracking-widest text-blue-600">
                {t(
                  "document.formEyebrow"
                )}
              </p>

              <h1 className="mt-2 text-3xl font-black tracking-tight text-slate-950">
                {studentFullName}
              </h1>

              <p className="mt-2 text-sm leading-6 text-slate-500">
                {t(
                  "document.introduction"
                )}
              </p>
            </section>

            <section className="registration-section mt-5 grid gap-5 sm:grid-cols-2">
              <div className="rounded-2xl border border-slate-200 p-5">
                <p className="text-sm font-black tracking-widest text-slate-500">
                  {t(
                    "studentSection.title"
                  )}
                </p>

                <dl className="mt-4 grid gap-4 sm:grid-cols-2">
                  <div>
                    <dt className="text-sm text-slate-500">
                      {t(
                        "studentSection.fullName"
                      )}
                    </dt>

                    <dd className="mt-1 font-bold">
                      {studentFullName}
                    </dd>
                  </div>

                  <div>
                    <dt className="text-sm text-slate-500">
                      {t(
                        "studentSection.birthDate"
                      )}
                    </dt>

                    <dd className="mt-1 font-bold">
                      {formatDate(
                        student.birth_date,
                        intlLocale,
                        t(
                          "fallbacks.unspecified"
                        )
                      )}
                    </dd>
                  </div>

                  <div>
                    <dt className="text-sm text-slate-500">
                      {t(
                        "studentSection.school"
                      )}
                    </dt>

                    <dd className="mt-1 font-bold">
                      {valueOrDash(
                        registrationDetails?.school_name
                      )}
                    </dd>
                  </div>

                  <div>
                    <dt className="text-sm text-slate-500">
                      {t(
                        "studentSection.schoolGrade"
                      )}
                    </dt>

                    <dd className="mt-1 font-bold">
                      {valueOrDash(
                        registrationDetails?.school_grade
                      )}
                    </dd>
                  </div>
                </dl>
              </div>

              <div className="rounded-2xl border border-slate-200 p-5">
                <div className="flex items-center justify-between gap-3">
                  <p className="text-sm font-black tracking-widest text-slate-500">
                    {t(
                      "guardianSection.title"
                    )}
                  </p>

                  {guardianLink && (
                    <StatusPill tone="neutral">
                      {getRelationshipLabel(
                        guardianLink.relationship,
                        relationshipLabels
                      )}
                    </StatusPill>
                  )}
                </div>

                {guardian ? (
                  <dl className="mt-4 grid gap-4 sm:grid-cols-2">
                    <div>
                      <dt className="text-sm text-slate-500">
                        {t(
                          "guardianSection.fullName"
                        )}
                      </dt>

                      <dd className="mt-1 font-bold">
                        {guardian.first_name}{" "}
                        {guardian.last_name}
                      </dd>
                    </div>

                    <div>
                      <dt className="text-sm text-slate-500">
                        {t(
                          "guardianSection.phone"
                        )}
                      </dt>

                      <dd className="mt-1 font-bold">
                        {valueOrDash(
                          guardian.phone
                        )}
                      </dd>
                    </div>

                    <div className="sm:col-span-2">
                      <dt className="text-sm text-slate-500">
                        {t(
                          "guardianSection.address"
                        )}
                      </dt>

                      <dd className="mt-1 font-bold">
                        {valueOrDash(
                          guardian.street_address
                        )}
                        <br />
                        {valueOrDash(
                          guardian.postal_code
                        )}{" "}
                        {valueOrDash(
                          guardian.city
                        )}
                      </dd>
                    </div>

                    <div className="sm:col-span-2">
                      <dt className="text-sm text-slate-500">
                        {t(
                          "guardianSection.email"
                        )}
                      </dt>

                      <dd className="mt-1 break-all font-bold">
                        {valueOrDash(
                          guardian.email
                        )}
                      </dd>
                    </div>
                  </dl>
                ) : (
                  <p className="mt-4 text-sm text-slate-500">
                    {t(
                      "guardianSection.notFound"
                    )}
                  </p>
                )}
              </div>
            </section>

            <section className="registration-section mt-5 rounded-2xl border border-slate-200 p-5">
              <p className="text-sm font-black tracking-widest text-slate-500">
                {t(
                  "educationSection.title"
                )}
              </p>

              <div className="mt-4 grid gap-4 sm:grid-cols-3">
                <div>
                  <p className="text-sm text-slate-500">
                    {t(
                      "educationSection.program"
                    )}
                  </p>

                  <p className="mt-1 font-bold">
                    {enrollment?.courses?.name ??
                      t(
                        "educationSection.defaultProgram"
                      )}
                  </p>
                </div>

                <div>
                  <p className="text-sm text-slate-500">
                    {t(
                      "educationSection.className"
                    )}
                  </p>

                  <p className="mt-1 font-bold">
                    {enrollment?.classes?.name ??
                      t(
                        "fallbacks.unspecified"
                      )}
                  </p>
                </div>

                <div>
                  <p className="text-sm text-slate-500">
                    {t(
                      "educationSection.classTime"
                    )}
                  </p>

                  <p className="mt-1 font-bold">
                    {formatClassTime(
                      enrollment?.classes ??
                        null,
                      weekdayLabels,
                      t(
                        "fallbacks.unspecified"
                      )
                    )}
                  </p>
                </div>
              </div>

              {uniqueCourseNames.length >
                0 && (
                <div className="mt-5 border-t border-slate-200 pt-4">
                  <p className="text-sm text-slate-500">
                    {t(
                      "educationSection.selectedAreas"
                    )}
                  </p>

                  <div className="mt-3 flex flex-wrap gap-2">
                    {uniqueCourseNames.map(
                      (courseName) => (
                        <span
                          key={courseName}
                          className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-sm font-semibold text-slate-700"
                        >
                          {courseName}
                        </span>
                      )
                    )}
                  </div>
                </div>
              )}
            </section>

            <section className="registration-section mt-5 rounded-2xl border border-slate-200 p-5">
              <p className="text-sm font-black tracking-widest text-slate-500">
                {t("feesSection.title")}
              </p>

              <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <div className="rounded-xl bg-slate-50 p-4">
                  <p className="text-sm text-slate-500">
                    {t(
                      "feesSection.monthlyFee"
                    )}
                  </p>

                  <p className="mt-1 text-lg font-black text-slate-900">
                    {formatEuro(
                      monthlyFee,
                      intlLocale
                    )}
                  </p>
                </div>

                <div className="rounded-xl bg-slate-50 p-4">
                  <p className="text-sm text-slate-500">
                    {t(
                      "feesSection.registrationFee"
                    )}
                  </p>

                  <p className="mt-1 text-lg font-black text-slate-900">
                    {formatEuro(
                      registrationFee,
                      intlLocale
                    )}
                  </p>
                </div>

                <div className="rounded-xl bg-slate-50 p-4">
                  <p className="text-sm text-slate-500">
                    {t(
                      "feesSection.materialFee"
                    )}
                  </p>

                  <p className="mt-1 text-lg font-black text-slate-900">
                    {formatEuro(
                      materialFee,
                      intlLocale
                    )}
                  </p>
                </div>

                <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4">
                  <p className="text-sm font-bold text-emerald-700">
                    {t(
                      "feesSection.initialTotal"
                    )}
                  </p>

                  <p className="mt-1 text-xl font-black text-emerald-700">
                    {formatEuro(
                      initialTotal,
                      intlLocale
                    )}
                  </p>
                </div>
              </div>

              <p className="mt-3 text-xs leading-5 text-slate-500">
                {t(
                  "feesSection.description"
                )}
              </p>
            </section>

            <section className="registration-section mt-5 rounded-2xl border border-blue-200 bg-blue-50 p-5 text-sm leading-6 text-blue-950">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="font-black">
                  {t("privacySection.title")}
                </p>

                <StatusPill
                  tone={
                    registrationDetails?.gdpr_consent
                      ? "success"
                      : "warning"
                  }
                >
                  {registrationDetails?.gdpr_consent
                    ? t(
                        "privacySection.consentRecorded"
                      )
                    : t(
                        "privacySection.consentMissing"
                      )}
                </StatusPill>
              </div>

              <p className="mt-3">
                {t(
                  "privacySection.description"
                )}
              </p>

              <p className="mt-3 font-semibold">
                {t(
                  "privacySection.consentDate"
                )}
                :{" "}
                {registrationDetails?.gdpr_consent
                  ? formatDate(
                      registrationDetails.gdpr_consent_date,
                      intlLocale,
                      t(
                        "fallbacks.unspecified"
                      )
                    )
                  : t(
                      "fallbacks.unspecified"
                    )}
              </p>
            </section>

            <section className="registration-section mt-5 rounded-2xl border border-slate-200 p-5">
              <p className="text-sm font-black tracking-widest text-slate-500">
                {t("sepaSection.title")}
              </p>

              <p className="mt-2 text-sm leading-6 text-slate-600">
                {t(
                  "sepaSection.description"
                )}
              </p>

              <div className="mt-5 grid gap-5 sm:grid-cols-2">
                <div>
                  <p className="text-sm text-slate-500">
                    {t(
                      "sepaSection.bankName"
                    )}
                  </p>
                  <div className="mt-7 border-b border-slate-500" />
                </div>

                <div>
                  <p className="text-sm text-slate-500">
                    {t(
                      "sepaSection.accountHolder"
                    )}
                  </p>
                  <div className="mt-7 border-b border-slate-500" />
                </div>

                <div>
                  <p className="text-sm text-slate-500">
                    {t("sepaSection.iban")}
                  </p>
                  <div className="mt-7 border-b border-slate-500" />
                </div>

                <div>
                  <p className="text-sm text-slate-500">
                    {t("sepaSection.bic")}
                  </p>
                  <div className="mt-7 border-b border-slate-500" />
                </div>

                <div>
                  <p className="text-sm text-slate-500">
                    {t(
                      "sepaSection.mandateReference"
                    )}
                  </p>
                  <div className="mt-7 border-b border-slate-500" />
                </div>

                <div>
                  <p className="text-sm text-slate-500">
                    {t(
                      "sepaSection.creditorId"
                    )}
                  </p>
                  <div className="mt-7 border-b border-slate-500" />
                </div>
              </div>

              <p className="mt-5 text-xs leading-5 text-slate-500">
                {t("sepaSection.note")}
              </p>
            </section>

            <section className="registration-signature-section mt-8 border-t border-slate-300 pt-8">
              <div className="grid gap-10 sm:grid-cols-2">
                <div>
                  <div className="registration-signature-line" />

                  <p className="mt-3 text-sm font-semibold text-slate-700">
                    {t(
                      "signatureSection.guardian"
                    )}
                  </p>
                </div>

                <div>
                  <div className="registration-signature-line" />

                  <p className="mt-3 text-sm font-semibold text-slate-700">
                    {t(
                      "signatureSection.kubifo"
                    )}
                  </p>
                </div>
              </div>
            </section>

            <footer className="registration-footer mt-8 border-t border-slate-300 pt-4 text-center text-xs text-slate-500">
              <p className="font-semibold">
                {kubifo.registerInfo}
              </p>

              <p className="mt-2">
                {t("footer.generated")}
              </p>
            </footer>
          </div>
        </section>
      </div>
    </main>
  );
}