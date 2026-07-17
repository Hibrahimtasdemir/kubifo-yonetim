import Link from "next/link";
import {
  getLocale,
  getTranslations,
} from "next-intl/server";
import { requireAnyRole } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";
import SubmitButton from "@/components/ui/SubmitButton";
import { createStudentRegistration } from "./actions";

type ClassRoom = {
  id: string;
  name: string;
  meeting_day: string;
  start_time: string;
  end_time: string;
};

type NewStudentPageProps = {
  searchParams: Promise<{
    error?: string;
  }>;
};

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

  const key =
    aliases[normalizeDay(value)];

  return key ? labels[key] : value;
}

export default async function NewStudentPage({
  searchParams,
}: NewStudentPageProps) {
  const [, locale, t, actions] =
    await Promise.all([
      requireAnyRole("admin"),
      getLocale(),
      getTranslations("Students.new"),
      getTranslations("Actions"),
    ]);

  const { error: formError } =
    await searchParams;

  const {
    data,
    error: classesError,
  } = await supabaseAdmin
    .from("classes")
    .select(
      "id, name, meeting_day, start_time, end_time"
    )
    .eq("is_active", true)
    .order("name");

  if (classesError) {
    console.error(
      "[Yeni öğrenci formu sınıf verisi hatası]",
      {
        code: classesError.code,
        message: classesError.message,
        details: classesError.details,
        hint: classesError.hint,
      }
    );
  }

  const classes =
    (data ?? []) as ClassRoom[];

  const today =
    getTodayInBerlin();

  const numberLocale =
    getNumberLocale(locale);

  const weekdayLabels = {
    monday: t("weekdays.monday"),
    tuesday: t("weekdays.tuesday"),
    wednesday: t(
      "weekdays.wednesday"
    ),
    thursday: t("weekdays.thursday"),
    friday: t("weekdays.friday"),
    saturday: t("weekdays.saturday"),
    sunday: t("weekdays.sunday"),
  };

  return (
    <main className="min-h-screen bg-slate-100 p-6 text-slate-900 md:p-10">
      <div className="mx-auto max-w-5xl">
        <header className="mb-8 rounded-3xl bg-white p-6 shadow-sm">
          <Link
            href="/ogrenciler"
            className="text-sm font-semibold text-blue-600 hover:underline"
          >
            ← {t("header.backToList")}
          </Link>

          <p className="mt-5 text-sm font-bold tracking-widest text-violet-600">
            {t("header.eyebrow")}
          </p>

          <h1 className="mt-2 text-3xl font-bold">
            {t("header.title")}
          </h1>

          <p className="mt-2 max-w-3xl text-slate-500">
            {t("header.description")}
          </p>
        </header>

        {formError && (
          <div
            role="alert"
            className="mb-6 rounded-xl border border-red-200 bg-red-50 p-4 text-red-800"
          >
            <p className="font-bold">
              {t("errors.registrationTitle")}
            </p>

            <p className="mt-1 text-sm">
              {formError}
            </p>
          </div>
        )}

        {classesError && (
          <div
            role="alert"
            className="mb-6 rounded-xl border border-red-200 bg-red-50 p-4 text-red-800"
          >
            {t("errors.classes")}
          </div>
        )}

        <form
          action={createStudentRegistration}
          className="rounded-3xl bg-white p-6 shadow-sm md:p-8"
        >
          <section>
            <div>
              <p className="text-sm font-bold tracking-widest text-violet-600">
                {t("studentSection.eyebrow")}
              </p>

              <h2 className="mt-2 text-2xl font-bold">
                {t("studentSection.title")}
              </h2>
            </div>

            <div className="mt-6 grid gap-5 md:grid-cols-2">
              <div>
                <label
                  htmlFor="studentFirstName"
                  className="mb-2 block text-sm font-semibold"
                >
                  {t(
                    "fields.studentFirstName.label"
                  )}{" "}
                  *
                </label>

                <input
                  id="studentFirstName"
                  name="studentFirstName"
                  required
                  placeholder={t(
                    "fields.studentFirstName.placeholder"
                  )}
                  className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none transition focus:border-violet-500"
                />
              </div>

              <div>
                <label
                  htmlFor="studentLastName"
                  className="mb-2 block text-sm font-semibold"
                >
                  {t(
                    "fields.studentLastName.label"
                  )}{" "}
                  *
                </label>

                <input
                  id="studentLastName"
                  name="studentLastName"
                  required
                  placeholder={t(
                    "fields.studentLastName.placeholder"
                  )}
                  className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none transition focus:border-violet-500"
                />
              </div>

              <div>
                <label
                  htmlFor="birthDate"
                  className="mb-2 block text-sm font-semibold"
                >
                  {t(
                    "fields.birthDate.label"
                  )}
                </label>

                <input
                  id="birthDate"
                  name="birthDate"
                  type="date"
                  className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none transition focus:border-violet-500"
                />
              </div>

              <div>
                <label
                  htmlFor="schoolName"
                  className="mb-2 block text-sm font-semibold"
                >
                  {t(
                    "fields.schoolName.label"
                  )}
                </label>

                <input
                  id="schoolName"
                  name="schoolName"
                  placeholder={t(
                    "fields.schoolName.placeholder"
                  )}
                  className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none transition focus:border-violet-500"
                />
              </div>

              <div>
                <label
                  htmlFor="schoolGrade"
                  className="mb-2 block text-sm font-semibold"
                >
                  {t(
                    "fields.schoolGrade.label"
                  )}
                </label>

                <input
                  id="schoolGrade"
                  name="schoolGrade"
                  placeholder={t(
                    "fields.schoolGrade.placeholder"
                  )}
                  className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none transition focus:border-violet-500"
                />
              </div>

              <div>
                <label
                  htmlFor="registrationDate"
                  className="mb-2 block text-sm font-semibold"
                >
                  {t(
                    "fields.registrationDate.label"
                  )}{" "}
                  *
                </label>

                <input
                  id="registrationDate"
                  name="registrationDate"
                  type="date"
                  required
                  defaultValue={today}
                  className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none transition focus:border-violet-500"
                />
              </div>
            </div>
          </section>

          <div className="my-9 border-t border-slate-200" />

          <section>
            <div>
              <p className="text-sm font-bold tracking-widest text-blue-600">
                {t("guardianSection.eyebrow")}
              </p>

              <h2 className="mt-2 text-2xl font-bold">
                {t("guardianSection.title")}
              </h2>
            </div>

            <div className="mt-6 grid gap-5 md:grid-cols-2">
              <div>
                <label
                  htmlFor="guardianFirstName"
                  className="mb-2 block text-sm font-semibold"
                >
                  {t(
                    "fields.guardianFirstName.label"
                  )}{" "}
                  *
                </label>

                <input
                  id="guardianFirstName"
                  name="guardianFirstName"
                  required
                  placeholder={t(
                    "fields.guardianFirstName.placeholder"
                  )}
                  className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none transition focus:border-blue-500"
                />
              </div>

              <div>
                <label
                  htmlFor="guardianLastName"
                  className="mb-2 block text-sm font-semibold"
                >
                  {t(
                    "fields.guardianLastName.label"
                  )}{" "}
                  *
                </label>

                <input
                  id="guardianLastName"
                  name="guardianLastName"
                  required
                  placeholder={t(
                    "fields.guardianLastName.placeholder"
                  )}
                  className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none transition focus:border-blue-500"
                />
              </div>

              <div className="md:col-span-2">
                <label
                  htmlFor="guardianStreetAddress"
                  className="mb-2 block text-sm font-semibold"
                >
                  {t(
                    "fields.guardianStreetAddress.label"
                  )}{" "}
                  *
                </label>

                <input
                  id="guardianStreetAddress"
                  name="guardianStreetAddress"
                  required
                  placeholder={t(
                    "fields.guardianStreetAddress.placeholder"
                  )}
                  className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none transition focus:border-blue-500"
                />
              </div>

              <div>
                <label
                  htmlFor="guardianPostalCode"
                  className="mb-2 block text-sm font-semibold"
                >
                  {t(
                    "fields.guardianPostalCode.label"
                  )}{" "}
                  *
                </label>

                <input
                  id="guardianPostalCode"
                  name="guardianPostalCode"
                  required
                  placeholder={t(
                    "fields.guardianPostalCode.placeholder"
                  )}
                  className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none transition focus:border-blue-500"
                />
              </div>

              <div>
                <label
                  htmlFor="guardianCity"
                  className="mb-2 block text-sm font-semibold"
                >
                  {t(
                    "fields.guardianCity.label"
                  )}{" "}
                  *
                </label>

                <input
                  id="guardianCity"
                  name="guardianCity"
                  required
                  placeholder={t(
                    "fields.guardianCity.placeholder"
                  )}
                  className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none transition focus:border-blue-500"
                />
              </div>

              <div>
                <label
                  htmlFor="guardianPhone"
                  className="mb-2 block text-sm font-semibold"
                >
                  {t(
                    "fields.guardianPhone.label"
                  )}{" "}
                  *
                </label>

                <input
                  id="guardianPhone"
                  name="guardianPhone"
                  type="tel"
                  required
                  placeholder={t(
                    "fields.guardianPhone.placeholder"
                  )}
                  className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none transition focus:border-blue-500"
                />
              </div>

              <div>
                <label
                  htmlFor="guardianEmail"
                  className="mb-2 block text-sm font-semibold"
                >
                  {t(
                    "fields.guardianEmail.label"
                  )}
                </label>

                <input
                  id="guardianEmail"
                  name="guardianEmail"
                  type="email"
                  placeholder={t(
                    "fields.guardianEmail.placeholder"
                  )}
                  className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none transition focus:border-blue-500"
                />
              </div>
            </div>
          </section>

          <div className="my-9 border-t border-slate-200" />

          <section>
            <div>
              <p className="text-sm font-bold tracking-widest text-emerald-600">
                {t("educationSection.eyebrow")}
              </p>

              <h2 className="mt-2 text-2xl font-bold">
                {t("educationSection.title")}
              </h2>

              <p className="mt-2 text-sm leading-6 text-slate-500">
                {t(
                  "educationSection.description"
                )}
              </p>
            </div>

            <div className="mt-6">
              <label
                htmlFor="classId"
                className="mb-2 block text-sm font-semibold"
              >
                {t(
                  "fields.classId.label"
                )}{" "}
                *
              </label>

              <select
                id="classId"
                name="classId"
                required
                defaultValue=""
                className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 outline-none transition focus:border-emerald-500"
              >
                <option
                  value=""
                  disabled
                >
                  {t(
                    "fields.classId.placeholder"
                  )}
                </option>

                {classes.map(
                  (classRoom) => (
                    <option
                      key={classRoom.id}
                      value={classRoom.id}
                    >
                      {classRoom.name} ·{" "}
                      {translateMeetingDay(
                        classRoom.meeting_day,
                        weekdayLabels
                      )}{" "}
                      {classRoom.start_time.slice(
                        0,
                        5
                      )}
                      –
                      {classRoom.end_time.slice(
                        0,
                        5
                      )}
                    </option>
                  )
                )}
              </select>

              {classes.length === 0 &&
                !classesError && (
                  <p className="mt-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm font-semibold text-amber-800">
                    {t(
                      "educationSection.noClasses"
                    )}
                  </p>
                )}
            </div>

            <div className="mt-6 grid gap-4 md:grid-cols-3">
              <article className="rounded-2xl border border-emerald-200 bg-emerald-50 p-5">
                <p className="text-sm font-bold text-emerald-700">
                  {t(
                    "fees.monthly.title"
                  )}
                </p>

                <p className="mt-2 text-2xl font-black text-emerald-950">
                  {formatEuro(
                    30,
                    numberLocale
                  )}
                </p>

                <p className="mt-2 text-sm leading-6 text-emerald-800">
                  {t(
                    "fees.monthly.description"
                  )}
                </p>
              </article>

              <article className="rounded-2xl border border-violet-200 bg-violet-50 p-5">
                <p className="text-sm font-bold text-violet-700">
                  {t(
                    "fees.registration.title"
                  )}
                </p>

                <p className="mt-2 text-2xl font-black text-violet-950">
                  {formatEuro(
                    30,
                    numberLocale
                  )}
                </p>

                <p className="mt-2 text-sm leading-6 text-violet-800">
                  {t(
                    "fees.registration.description"
                  )}
                </p>
              </article>

              <article className="rounded-2xl border border-amber-200 bg-amber-50 p-5">
                <p className="text-sm font-bold text-amber-700">
                  {t(
                    "fees.material.title"
                  )}
                </p>

                <p className="mt-2 text-2xl font-black text-amber-950">
                  {formatEuro(
                    20,
                    numberLocale
                  )}
                </p>

                <p className="mt-2 text-sm leading-6 text-amber-800">
                  {t(
                    "fees.material.description"
                  )}
                </p>
              </article>
            </div>

            <div className="mt-5 rounded-2xl border border-slate-200 bg-slate-50 p-5">
              <p className="font-bold text-slate-800">
                {t("fees.total.title", {
                  amount: formatEuro(
                    80,
                    numberLocale
                  ),
                })}
              </p>

              <p className="mt-2 text-sm leading-6 text-slate-600">
                {t(
                  "fees.total.description",
                  {
                    monthly: formatEuro(
                      30,
                      numberLocale
                    ),
                    registration:
                      formatEuro(
                        30,
                        numberLocale
                      ),
                    material: formatEuro(
                      20,
                      numberLocale
                    ),
                  }
                )}
              </p>
            </div>
          </section>

          <div className="my-9 border-t border-slate-200" />

          <section>
            <p className="text-sm font-bold tracking-widest text-amber-600">
              {t("consentSection.eyebrow")}
            </p>

            <h2 className="mt-2 text-2xl font-bold">
              {t("consentSection.title")}
            </h2>

            <div className="mt-6 rounded-2xl bg-slate-50 p-5">
              <label className="flex cursor-pointer items-start gap-3">
                <input
                  id="gdprConsent"
                  name="gdprConsent"
                  type="checkbox"
                  required
                  className="mt-1 h-4 w-4 accent-violet-600"
                />

                <span>
                  <span className="font-bold text-slate-800">
                    {t(
                      "consentSection.consentTitle"
                    )}{" "}
                    *
                  </span>

                  <span className="mt-1 block text-sm leading-6 text-slate-600">
                    {t(
                      "consentSection.consentDescription"
                    )}
                  </span>
                </span>
              </label>
            </div>

            <div className="mt-6">
              <label
                htmlFor="studentNotes"
                className="mb-2 block text-sm font-semibold"
              >
                {t(
                  "fields.studentNotes.label"
                )}
              </label>

              <textarea
                id="studentNotes"
                name="studentNotes"
                rows={4}
                placeholder={t(
                  "fields.studentNotes.placeholder"
                )}
                className="w-full resize-y rounded-xl border border-slate-200 px-4 py-3 outline-none transition focus:border-violet-500"
              />
            </div>
          </section>

          <div className="mt-8 flex flex-col-reverse gap-3 border-t border-slate-200 pt-6 sm:flex-row sm:justify-end">
            <Link
              href="/ogrenciler"
              className="rounded-xl border border-slate-200 px-5 py-3 text-center font-bold text-slate-700 transition hover:bg-slate-50"
            >
              {actions("cancel")}
            </Link>

            <SubmitButton
              variant="violet"
              pendingText={t(
                "form.pending"
              )}
              disabled={
                classes.length === 0
              }
            >
              {t("form.submit")}
            </SubmitButton>
          </div>
        </form>
      </div>
    </main>
  );
}