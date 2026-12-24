import MultiRoleFields from "@/components/users/MultiRoleFields";
import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { requireAnyRole } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { updateManagedUser } from "./actions";
import FormDraftKeeper from "@/components/forms/FormDraftKeeper";

type UserProfile = {
  id: string;
  full_name: string;
  role: string;
  teacher_id: string | null;
  guardian_id: string | null;
  is_active: boolean;
  created_at: string;
};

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

type EditManagedUserPageProps = {
  params: Promise<{
    id: string;
  }>;
  searchParams: Promise<{
    success?: string;
    error?: string;
  }>;
};

const manageableRoles = ["admin", "finance", "teacher", "guardian", "student"] as const;

type ManageableRole = (typeof manageableRoles)[number];

function getSafeRole(value: string): ManageableRole {
  return manageableRoles.includes(value as ManageableRole)
    ? (value as ManageableRole)
    : "teacher";
}

function formatDate(
  dateValue: string | null | undefined,
  locale: string,
  neverSignedInLabel: string,
  unknownLabel: string
) {
  if (!dateValue) {
    return neverSignedInLabel;
  }

  const date = new Date(dateValue);

  if (Number.isNaN(date.getTime())) {
    return unknownLabel;
  }

  return new Intl.DateTimeFormat(locale, {
    day: "2-digit",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

export default async function EditManagedUserPage({
  params,
  searchParams,
}: EditManagedUserPageProps) {
  await requireAnyRole("admin");
  const t = await getTranslations("ManagedUsers");
  const locale = await getLocale();

  const { id } = await params;
  const { success, error: formError } = await searchParams;

  const [
    profileResponse,
    teachersResponse,
    guardiansResponse,
    authUserResponse,
    roleRowsResponse,
    studentsResponse,
    studentLinksResponse,
    ownStudentLinkResponse,
  ] = await Promise.all([
      supabaseAdmin
        .from("user_profiles")
        .select("id, full_name, role, teacher_id, guardian_id, is_active, created_at")
        .eq("id", id)
        .maybeSingle(),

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

      supabaseAdmin.auth.admin.getUserById(id),
      supabaseAdmin.from("user_roles").select("role").eq("user_id", id),
      supabaseAdmin.from("students").select("id, first_name, last_name").eq("is_active", true).order("last_name").order("first_name"),
      supabaseAdmin.from("student_accounts").select("student_id"),
      supabaseAdmin.from("student_accounts").select("student_id").eq("user_id", id).maybeSingle(),
    ]);

  if (profileResponse.error || !profileResponse.data) {
    notFound();
  }

  const profile = profileResponse.data as UserProfile;
  if (studentsResponse.error || studentLinksResponse.error || ownStudentLinkResponse.error) {
    throw new Error("Öğrenci bağlantıları yüklenemedi. Form güvenli şekilde kapatıldı.");
  }
  const currentStudentId = ownStudentLinkResponse.data?.student_id ?? "";
  const linkedStudentIds = new Set((studentLinksResponse.data ?? [])
    .filter((row) => row.student_id !== currentStudentId).map((row) => row.student_id));
  const students = ((studentsResponse.data ?? []) as Student[]).filter((student) => !linkedStudentIds.has(student.id));
  const teachers = (teachersResponse.data ?? []) as Teacher[];
  const guardians = (guardiansResponse.data ?? []) as Guardian[];
  const authUser = authUserResponse.data?.user;

  const role = getSafeRole(profile.role);
  if (roleRowsResponse.error) {
    console.error("[Kullanıcı rolleri alınamadı]", roleRowsResponse.error);
    throw new Error("Kullanıcı rol bilgileri yüklenemedi.");
  }
  const assignedRoles = Array.from(new Set([role, ...(roleRowsResponse.data ?? []).map((row) => getSafeRole(row.role))]))
    .filter((value): value is ManageableRole => manageableRoles.includes(value)) as ManageableRole[];
  const email = authUser?.email ?? t("edit.emailNotFound");
  const lastSignInAt = authUser?.last_sign_in_at ?? null;

  const teachersError =
    teachersResponse.error ||
    guardiansResponse.error ||
    authUserResponse.error;

  if (teachersError) {
    console.error("[Kullanıcı düzenleme sayfası veri hatası]", {
      teachersError: teachersResponse.error,
      guardiansError: guardiansResponse.error,
      authUserError: authUserResponse.error,
    });
  }

  return (
    <main className="min-h-screen bg-slate-100 p-6 text-slate-900 md:p-10">
      <div className="mx-auto max-w-4xl">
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

          <h1 className="mt-2 text-3xl font-bold">{t("edit.title")}</h1>

          <p className="mt-2 text-slate-500">
            {t("edit.description")}
          </p>
        </header>

        {success === "1" && (
          <div className="mb-6 rounded-xl border border-green-200 bg-green-50 p-4 text-green-800">
            <p className="font-bold">{t("edit.updated")}</p>
            <p className="mt-1 text-sm">
              {t("edit.updatedHint")}
            </p>
          </div>
        )}

        {formError && (
          <div className="mb-6 rounded-xl border border-red-200 bg-red-50 p-4 text-red-800">
            <p className="font-bold">{t("edit.updateFailed")}</p>
            <p className="mt-1 text-sm">{formError}</p>
          </div>
        )}

        {teachersError && (
          <div className="mb-6 rounded-xl border border-amber-200 bg-amber-50 p-4 text-amber-800">
            <p className="font-bold">
              {t("edit.partialDataError")}
            </p>
            <p className="mt-1 text-sm">
              {t("edit.partialDataHint")}
            </p>
          </div>
        )}

        <section className="mb-6 grid gap-5 sm:grid-cols-3">
          <article className="rounded-2xl bg-white p-5 shadow-sm">
            <p className="text-sm font-medium text-slate-500">
              {t("fields.email")}
            </p>

            <p className="mt-2 break-words font-bold text-slate-800">
              {email}
            </p>
          </article>

          <article className="rounded-2xl bg-white p-5 shadow-sm">
            <p className="text-sm font-medium text-slate-500">{t("edit.currentRole")}</p>

            <p className="mt-2 font-bold text-violet-700">
              {role === "student" ? (locale === "de" ? "Schüler/in" : "Öğrenci") : t(`roles.${role}`)}
            </p>
          </article>

          <article className="rounded-2xl bg-white p-5 shadow-sm">
            <p className="text-sm font-medium text-slate-500">{t("edit.lastSignIn")}</p>

            <p className="mt-2 font-bold text-slate-800">
              {formatDate(
                lastSignInAt,
                locale,
                t("edit.neverSignedIn"),
                t("edit.unknown")
              )}
            </p>
          </article>
        </section>

        <form
          action={updateManagedUser}
          className="rounded-3xl bg-white p-6 shadow-sm md:p-8"
        >
          <FormDraftKeeper hasError={Boolean(formError)} />
          <input type="hidden" name="userId" value={profile.id} />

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
                defaultValue={profile.full_name}
                className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none transition focus:border-violet-500"
              />
            </div>

            <MultiRoleFields defaultRoles={assignedRoles} defaultPrimary={role} isGerman={locale === "de"} />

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
                defaultValue={profile.teacher_id ?? ""}
                className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 outline-none transition focus:border-violet-500"
              >
                <option value="">{t("placeholders.noTeacher")}</option>

                {teachers.map((teacher) => (
                  <option key={teacher.id} value={teacher.id}>
                    {teacher.display_name}
                  </option>
                ))}
              </select>

              <p className="mt-2 text-xs leading-5 text-slate-500">
                {t("edit.teacherRequired")}
              </p>
            </div>

            <div>
              <label
                htmlFor="guardianId"
                className="mb-2 block text-sm font-bold text-slate-700"
              >
                {t("fields.linkedGuardian")}
              </label>

              <select
                id="guardianId"
                name="guardianId"
                defaultValue={profile.guardian_id ?? ""}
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
                {t("edit.guardianRequired")}
              </p>
            </div>

            <div className="md:col-span-2">
              <label
                htmlFor="newPassword"
                className="mb-2 block text-sm font-bold text-slate-700"
              >
                {t("fields.newPassword")}
              </label>

              <input
                id="newPassword"
                name="newPassword"
                type="password"
                minLength={8}
                autoComplete="new-password"
                placeholder={t("placeholders.passwordUnchanged")}
                className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none transition focus:border-violet-500"
              />

              <p className="mt-2 text-xs leading-5 text-slate-500">
                {t("edit.passwordHint")}
              </p>
            </div>

            <div className="md:col-span-2">
              <label htmlFor="studentId" className="mb-2 block text-sm font-bold text-slate-700">
                {locale === "de" ? "Verknüpfte Schülerin / verknüpfter Schüler" : "Bağlı öğrenci"}
              </label>
              <select id="studentId" name="studentId" defaultValue={currentStudentId}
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
                defaultChecked={profile.is_active}
                className="mt-1 h-4 w-4 accent-violet-600"
              />

              <span>
                <span className="block font-bold text-violet-900">
                  {t("fields.accountActive")}
                </span>

                <span className="mt-1 block text-sm leading-6 text-violet-800">
                  {t("edit.inactiveHint")}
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
              {t("edit.submit")}
            </button>
          </div>
        </form>
      </div>
    </main>
  );
}