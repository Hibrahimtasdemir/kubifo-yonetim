import MultiRoleFields from "@/components/users/MultiRoleFields";
import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { requireAnyRole } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { createManagedUser } from "./actions";
import FormDraftKeeper from "@/components/forms/FormDraftKeeper";

type Teacher = {
  id: string;
  display_name: string;
};

type Guardian = {
  id: string;
  first_name: string;
  last_name: string;
  email: string | null;
  phone: string;
};

type Student = { id: string; first_name: string; last_name: string };

type NewManagedUserPageProps = {
  searchParams: Promise<{
    error?: string;
  }>;
};

export default async function NewManagedUserPage({
  searchParams,
}: NewManagedUserPageProps) {
  await requireAnyRole("admin");
  const t = await getTranslations("ManagedUsers");
  const locale = await getLocale();

  const { error: formError } = await searchParams;

  const [teachersResponse, guardiansResponse, studentsResponse, studentLinksResponse] = await Promise.all([
    supabaseAdmin
      .from("teachers")
      .select("id, display_name")
      .eq("is_active", true)
      .order("display_name"),
    supabaseAdmin
      .from("guardians")
      .select("id, first_name, last_name, email, phone")
      .order("last_name")
      .order("first_name"),
    supabaseAdmin.from("students").select("id, first_name, last_name").eq("is_active", true).order("last_name").order("first_name"),
    supabaseAdmin.from("student_accounts").select("student_id"),
  ]);

  if (teachersResponse.error || guardiansResponse.error || studentsResponse.error || studentLinksResponse.error) {
    console.error("[Yeni kullanıcı bağlantı listeleri hatası]", {
      studentsError: studentsResponse.error,
      studentLinksError: studentLinksResponse.error,
      teachersError: teachersResponse.error,
      guardiansError: guardiansResponse.error,
    });
  }

  const teachers = (teachersResponse.data ?? []) as Teacher[];
  const guardians = (guardiansResponse.data ?? []) as Guardian[];
  if (studentsResponse.error || studentLinksResponse.error) {
    throw new Error("Öğrenci bağlantıları yüklenemedi. Form güvenli şekilde kapatıldı.");
  }
  const linkedStudentIds = new Set((studentLinksResponse.data ?? []).map((row) => row.student_id));
  const students = ((studentsResponse.data ?? []) as Student[]).filter((student) => !linkedStudentIds.has(student.id));

  return (
    <main className="min-h-screen bg-slate-100 p-6 text-slate-900 md:p-10">
      <div className="mx-auto max-w-3xl">
        <header className="mb-8 rounded-3xl bg-white p-6 shadow-sm">
          <Link
            href="/kullanicilar"
            className="text-sm font-semibold text-blue-600 hover:underline"
          >
            {t("common.backToUsers")}
          </Link>

          <p className="mt-5 text-sm font-bold tracking-widest text-violet-600">
            {t("common.systemManagement")}
          </p>

          <h1 className="mt-2 text-3xl font-bold">{t("new.title")}</h1>

          <p className="mt-2 text-slate-500">
            {t("new.description")}
          </p>
        </header>

        {formError && (
          <div className="mb-6 rounded-xl border border-red-200 bg-red-50 p-4 text-red-800">
            <p className="font-bold">{t("new.createFailed")}</p>
            <p className="mt-1 text-sm">{formError}</p>
          </div>
        )}

        <form
          action={createManagedUser}
          className="rounded-3xl bg-white p-6 shadow-sm md:p-8"
        >
          <FormDraftKeeper hasError={Boolean(formError)} />
          <div className="grid gap-5 md:grid-cols-2">
            <div className="md:col-span-2">
              <label
                htmlFor="fullName"
                className="mb-2 block text-sm font-bold text-slate-700"
              >
                {t("fields.fullName")}
              </label>

              <input
                id="fullName"
                name="fullName"
                required
                placeholder={t("placeholders.fullName")}
                className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none transition focus:border-violet-500"
              />
            </div>

            <div>
              <label
                htmlFor="email"
                className="mb-2 block text-sm font-bold text-slate-700"
              >
                {t("fields.email")}
              </label>

              <input
                id="email"
                name="email"
                type="email"
                required
                autoComplete="off"
                placeholder="ornek@mail.de"
                className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none transition focus:border-violet-500"
              />
            </div>

            <div>
              <label
                htmlFor="password"
                className="mb-2 block text-sm font-bold text-slate-700"
              >
                {t("fields.initialPassword")}
              </label>

              <input
                id="password"
                name="password"
                type="password"
                required
                minLength={8}
                autoComplete="new-password"
                placeholder={t("placeholders.minimumPassword")}
                className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none transition focus:border-violet-500"
              />
            </div>

            <MultiRoleFields defaultRoles={["teacher"]} defaultPrimary="teacher" isGerman={locale === "de"} />

            <div>
              <label
                htmlFor="teacherId"
                className="mb-2 block text-sm font-bold text-slate-700"
              >
                {t("fields.linkedTeacher")}
              </label>

              <select
                id="teacherId"
                name="teacherId"
                defaultValue=""
                className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 outline-none transition focus:border-violet-500"
              >
                <option value="">{t("placeholders.noTeacher")}</option>

                {teachers.map((teacher) => (
                  <option key={teacher.id} value={teacher.id}>
                    {teacher.display_name}
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-2">
              <label
                htmlFor="guardianId"
                className="mb-2 block text-sm font-bold text-slate-700"
              >
                {t("fields.linkedGuardian")}
              </label>

              <select
                id="guardianId"
                name="guardianId"
                defaultValue=""
                className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 outline-none transition focus:border-violet-500"
              >
                <option value="">{t("placeholders.noGuardian")}</option>

                {guardians.map((guardian) => {
                  const contact =
                    guardian.email?.trim() || guardian.phone;

                  return (
                    <option key={guardian.id} value={guardian.id}>
                      {guardian.first_name} {guardian.last_name}
                      {contact ? ` · ${contact}` : ""}
                    </option>
                  );
                })}
              </select>

              <p className="mt-2 text-xs leading-5 text-slate-500">
                {t("new.guardianRequired")}
              </p>
            </div>

            <div className="md:col-span-2">
              <label htmlFor="studentId" className="mb-2 block text-sm font-bold text-slate-700">
                {locale === "de" ? "Verknüpfte Schülerin / verknüpfter Schüler" : "Bağlı öğrenci"}
              </label>
              <select id="studentId" name="studentId" defaultValue={""}
                className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 outline-none transition focus:border-violet-500">
                <option value="">{locale === "de" ? "Schüler/in auswählen" : "Öğrenci seçin"}</option>
                {students.map((student) => (
                  <option key={student.id} value={student.id}>
                    {student.first_name} {student.last_name}
                  </option>
                ))}
              </select>
              <p className="mt-2 text-xs leading-5 text-slate-500">
                {locale === "de"
                  ? "Nur aktive, noch nicht mit einem anderen Konto verknüpfte Schüler/innen sind auswählbar."
                  : "Yalnızca aktif ve başka hesaba bağlı olmayan öğrenciler seçilebilir."}
              </p>
            </div>
          </div>

          <div className="mt-6 rounded-2xl bg-violet-50 p-5">
            <label className="flex cursor-pointer items-start gap-3">
              <input
                name="isActive"
                type="checkbox"
                defaultChecked
                className="mt-1 h-4 w-4 accent-violet-600"
              />

              <span>
                <span className="block font-bold text-violet-900">
                  {t("fields.accountActive")}
                </span>

                <span className="mt-1 block text-sm leading-6 text-violet-800">
                  {t("new.inactiveHint")}
                </span>
              </span>
            </label>
          </div>

          <div className="mt-8 flex flex-col-reverse gap-3 border-t border-slate-200 pt-6 sm:flex-row sm:justify-end">
            <Link
              href="/kullanicilar"
              className="rounded-xl border border-slate-200 px-5 py-3 text-center font-bold text-slate-700 transition hover:bg-slate-50"
            >
              {t("common.cancel")}
            </Link>

            <button
              type="submit"
              className="rounded-xl bg-violet-600 px-5 py-3 font-bold text-white transition hover:bg-violet-700"
            >
              {t("new.submit")}
            </button>
          </div>
        </form>
      </div>
    </main>
  );
}