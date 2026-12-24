import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { requireAnyRole } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";
import SubmitButton from "@/components/ui/SubmitButton";
import { createStudentPayment } from "./actions";
import FormDraftKeeper from "@/components/forms/FormDraftKeeper";

type Student = {
  id: string;
  first_name: string;
  last_name: string;
  is_active: boolean;
};

type NewPaymentPageProps = {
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

export default async function NewPaymentPage({
  params,
  searchParams,
}: NewPaymentPageProps) {
  const [, t] = await Promise.all([
    requireAnyRole("admin", "finance"),
    getTranslations(
      "Students.paymentNew"
    ),
  ]);

  const { id } = await params;

  const { error: formError } =
    await searchParams;

  const { data, error } =
    await supabaseAdmin
      .from("students")
      .select(
        "id, first_name, last_name, is_active"
      )
      .eq("id", id)
      .maybeSingle();

  if (error || !data) {
    notFound();
  }

  const student = data as Student;

  const studentFullName =
    `${student.first_name} ${student.last_name}`.trim();

  const today = getTodayInBerlin();

  if (!student.is_active) {
    return (
      <main className="min-h-screen bg-slate-100 p-6 text-slate-900 md:p-10">
        <div className="mx-auto max-w-3xl">
          <header className="rounded-2xl bg-white p-6 shadow-sm">
            <Link
              href={`/ogrenciler/${student.id}`}
              className="text-sm font-semibold text-blue-600 hover:underline"
            >
              ← {t("actions.backToDetail")}
            </Link>

            <p className="mt-5 text-sm font-bold tracking-widest text-amber-700">
              {t(
                "inactiveStudent.eyebrow"
              )}
            </p>

            <h1 className="mt-2 text-3xl font-bold">
              {t(
                "inactiveStudent.title"
              )}
            </h1>

            <p className="mt-3 text-slate-600">
              {t.rich(
                "inactiveStudent.description",
                {
                  name: studentFullName,
                  strong: (chunks) => (
                    <span className="font-semibold">
                      {chunks}
                    </span>
                  ),
                }
              )}
            </p>

            <div className="mt-6 flex flex-col gap-3 sm:flex-row">
              <Link
                href={`/ogrenciler/${student.id}`}
                className="rounded-xl bg-[#264253] px-5 py-3 text-center font-semibold text-white transition hover:bg-[#1b3140]"
              >
                {t(
                  "actions.backToDetail"
                )}
              </Link>

              <Link
                href="/ogrenciler"
                className="rounded-xl border border-slate-200 px-5 py-3 text-center font-semibold text-slate-700 transition hover:bg-slate-50"
              >
                {t(
                  "actions.goToStudentList"
                )}
              </Link>
            </div>
          </header>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-slate-100 p-6 text-slate-900 md:p-10">
      <div className="mx-auto max-w-4xl">
        <header className="mb-8 rounded-2xl bg-white p-6 shadow-sm">
          <Link
            href={`/ogrenciler/${student.id}`}
            className="text-sm font-semibold text-blue-600 hover:underline"
          >
            ← {t("actions.backToDetail")}
          </Link>

          <p className="mt-5 text-sm font-bold tracking-widest text-blue-600">
            {t("header.eyebrow")}
          </p>

          <h1 className="mt-2 text-3xl font-bold">
            {t("header.title")}
          </h1>

          <p className="mt-2 text-slate-500">
            {t("header.studentLabel")}:{" "}
            <span className="font-semibold text-slate-700">
              {studentFullName}
            </span>
          </p>
        </header>

        {formError && (
          <div
            role="alert"
            className="mb-6 rounded-xl border border-red-200 bg-red-50 p-4 text-red-800"
          >
            <p className="font-bold">
              {t("errors.formTitle")}
            </p>

            <p className="mt-1 text-sm">
              {formError}
            </p>
          </div>
        )}

        <form
          action={createStudentPayment}
          className="rounded-2xl bg-white p-6 shadow-sm md:p-8"
        >
          <FormDraftKeeper hasError={Boolean(formError)} />
          <input
            type="hidden"
            name="studentId"
            value={student.id}
          />

          <section>
            <h2 className="text-xl font-bold">
              {t("form.title")}
            </h2>

            <p className="mt-1 text-sm text-slate-500">
              {t("form.description")}
            </p>

            <div className="mt-6 grid gap-5 md:grid-cols-2">
              <div>
                <label
                  htmlFor="paymentType"
                  className="mb-2 block text-sm font-semibold"
                >
                  {t(
                    "form.paymentTypeLabel"
                  )}{" "}
                  *
                </label>

                <select
                  id="paymentType"
                  name="paymentType"
                  required
                  defaultValue="course_fee"
                  className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-blue-500"
                >
                  <option value="course_fee">
                    {t(
                      "form.paymentTypes.courseFee"
                    )}
                  </option>

                  <option value="membership_fee">
                    {t(
                      "form.paymentTypes.membershipFee"
                    )}
                  </option>

                  <option value="donation">
                    {t(
                      "form.paymentTypes.donation"
                    )}
                  </option>

                  <option value="other">
                    {t(
                      "form.paymentTypes.other"
                    )}
                  </option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="paymentMethod"
                  className="mb-2 block text-sm font-semibold"
                >
                  {t(
                    "form.paymentMethodLabel"
                  )}{" "}
                  *
                </label>

                <select
                  id="paymentMethod"
                  name="paymentMethod"
                  required
                  defaultValue="cash"
                  className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-blue-500"
                >
                  <option value="cash">
                    {t(
                      "form.paymentMethods.cash"
                    )}
                  </option>

                  <option value="manual_bank">
                    {t(
                      "form.paymentMethods.manualBank"
                    )}
                  </option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="amount"
                  className="mb-2 block text-sm font-semibold"
                >
                  {t("form.amountLabel")} *
                </label>

                <input
                  id="amount"
                  name="amount"
                  type="number"
                  min="0.01"
                  step="0.01"
                  required
                  placeholder={t(
                    "form.amountPlaceholder"
                  )}
                  className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <label
                  htmlFor="paymentDate"
                  className="mb-2 block text-sm font-semibold"
                >
                  {t(
                    "form.paymentDateLabel"
                  )}{" "}
                  *
                </label>

                <input
                  id="paymentDate"
                  name="paymentDate"
                  type="date"
                  required
                  defaultValue={today}
                  className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <label
                  htmlFor="forMonth"
                  className="mb-2 block text-sm font-semibold"
                >
                  {t("form.forMonthLabel")}
                </label>

                <input
                  id="forMonth"
                  name="forMonth"
                  type="month"
                  className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-blue-500"
                />

                <p className="mt-2 text-xs text-slate-500">
                  {t("form.forMonthHelp")}
                </p>
              </div>
            </div>
          </section>

          <div className="my-8 border-t border-slate-200" />

          <section>
            <label
              htmlFor="note"
              className="mb-2 block text-sm font-semibold"
            >
              {t("form.noteLabel")}
            </label>

            <textarea
              id="note"
              name="note"
              rows={4}
              placeholder={t(
                "form.notePlaceholder"
              )}
              className="w-full resize-none rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-blue-500"
            />
          </section>

          <div className="mt-8 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
            <Link
              href={`/ogrenciler/${student.id}`}
              className="rounded-xl border border-slate-200 px-5 py-3 text-center font-semibold text-slate-700 hover:bg-slate-50"
            >
              {t("actions.cancel")}
            </Link>

            <SubmitButton
              variant="primary"
              pendingText={t(
                "submit.pending"
              )}
            >
              {t("submit.label")}
            </SubmitButton>
          </div>
        </form>
      </div>
    </main>
  );
}