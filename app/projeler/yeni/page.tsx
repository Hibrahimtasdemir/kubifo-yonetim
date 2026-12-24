import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { requirePermission } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";
import PageHeader from "@/components/ui/PageHeader";
import SectionCard from "@/components/ui/SectionCard";
import SubmitButton from "@/components/ui/SubmitButton";
import { createProject } from "./actions";
import FormDraftKeeper from "@/components/forms/FormDraftKeeper";

type Props = {
  searchParams: Promise<{
    error?: string;
  }>;
};

type UserOption = {
  id: string;
  full_name: string;
  role: string;
};

type MemberOption = {
  id: string;
  first_name: string;
  last_name: string;
  member_number: string | null;
};

export default async function NewProjectPage({
  searchParams,
}: Props) {
  const [currentUser, locale, t, query] = await Promise.all([
    requirePermission("association.projects.create"),
    getLocale(),
    getTranslations("ProjectsCreatePage"),
    searchParams,
  ]);

  void currentUser;
  void locale;

  const [usersResponse, membersResponse] = await Promise.all([
    supabaseAdmin
      .from("user_profiles")
      .select("id, full_name, role")
      .eq("is_active", true)
      .in("role", ["admin", "finance", "teacher"])
      .order("full_name"),

    supabaseAdmin
      .from("association_members")
      .select("id, first_name, last_name, member_number")
      .eq("status", "active")
      .is("deleted_at", null)
      .order("last_name")
      .order("first_name"),
  ]);

  const users = (usersResponse.data ?? []) as UserOption[];
  const members = (membersResponse.data ??
    []) as MemberOption[];

  const errorMessage =
    query.error === "validation"
      ? t("errors.validation")
      : query.error === "save"
        ? t("errors.save")
        : null;

  return (
    <main className="min-h-screen bg-slate-100 p-4 text-slate-900 sm:p-6 md:p-8">
      <div className="mx-auto max-w-5xl">
        <PageHeader
          eyebrow={t("eyebrow")}
          title={t("title")}
          description={t("description")}
          actions={
            <Link
              href="/projeler"
              className="inline-flex min-h-11 items-center justify-center rounded-xl border border-slate-200 bg-white px-5 py-3 text-sm font-bold text-slate-700 transition hover:bg-slate-50"
            >
              {t("back")}
            </Link>
          }
        />

        {errorMessage && (
          <div
            role="alert"
            className="mb-6 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm font-semibold text-rose-800"
          >
            {errorMessage}
          </div>
        )}

        <SectionCard
          eyebrow={t("formEyebrow")}
          title={t("formTitle")}
          description={t("formDescription")}
        >
          <form action={createProject} className="space-y-6">
            <FormDraftKeeper hasError={Boolean(errorMessage)} />
            <div className="grid gap-5 md:grid-cols-2">
              <label className="block md:col-span-2">
                <span className="text-sm font-black text-slate-700">
                  {t("titleLabel")}
                </span>
                <input
                  name="title"
                  required
                  maxLength={180}
                  placeholder={t("titlePlaceholder")}
                  className="mt-2 min-h-11 w-full rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold outline-none transition focus:border-[#264253] focus:ring-4 focus:ring-slate-100"
                />
              </label>

              <label className="block">
                <span className="text-sm font-black text-slate-700">
                  {t("typeLabel")}
                </span>
                <input
                  name="projectType"
                  placeholder={t("typePlaceholder")}
                  className="mt-2 min-h-11 w-full rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold outline-none transition focus:border-[#264253] focus:ring-4 focus:ring-slate-100"
                />
              </label>

              <label className="block">
                <span className="text-sm font-black text-slate-700">
                  {t("leadLabel")}
                </span>
                <select
                  name="lead"
                  defaultValue=""
                  className="mt-2 min-h-11 w-full rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold outline-none transition focus:border-[#264253] focus:ring-4 focus:ring-slate-100"
                >
                  <option value="">
                    {t("leadPlaceholder")}
                  </option>

                  <optgroup label={t("usersGroup")}>
                    {users.map((user) => (
                      <option
                        key={user.id}
                        value={`user:${user.id}`}
                      >
                        {user.full_name || t("unnamedUser")}
                      </option>
                    ))}
                  </optgroup>

                  <optgroup label={t("membersGroup")}>
                    {members.map((member) => (
                      <option
                        key={member.id}
                        value={`member:${member.id}`}
                      >
                        {member.first_name} {member.last_name}
                        {member.member_number
                          ? ` · ${member.member_number}`
                          : ""}
                      </option>
                    ))}
                  </optgroup>
                </select>
              </label>

              <label className="block md:col-span-2">
                <span className="text-sm font-black text-slate-700">
                  {t("shortDescriptionLabel")}
                </span>
                <textarea
                  name="shortDescription"
                  rows={3}
                  placeholder={t("shortDescriptionPlaceholder")}
                  className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold outline-none transition focus:border-[#264253] focus:ring-4 focus:ring-slate-100"
                />
              </label>

              <label className="block">
                <span className="text-sm font-black text-slate-700">
                  {t("startDateLabel")}
                </span>
                <input
                  name="startDate"
                  type="date"
                  className="mt-2 min-h-11 w-full rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold outline-none transition focus:border-[#264253] focus:ring-4 focus:ring-slate-100"
                />
              </label>

              <label className="block">
                <span className="text-sm font-black text-slate-700">
                  {t("endDateLabel")}
                </span>
                <input
                  name="endDate"
                  type="date"
                  className="mt-2 min-h-11 w-full rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold outline-none transition focus:border-[#264253] focus:ring-4 focus:ring-slate-100"
                />
              </label>

              <label className="block">
                <span className="text-sm font-black text-slate-700">
                  {t("targetGroupLabel")}
                </span>
                <input
                  name="targetGroup"
                  placeholder={t("targetGroupPlaceholder")}
                  className="mt-2 min-h-11 w-full rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold outline-none transition focus:border-[#264253] focus:ring-4 focus:ring-slate-100"
                />
              </label>

              <label className="block">
                <span className="text-sm font-black text-slate-700">
                  {t("locationLabel")}
                </span>
                <input
                  name="location"
                  placeholder={t("locationPlaceholder")}
                  className="mt-2 min-h-11 w-full rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold outline-none transition focus:border-[#264253] focus:ring-4 focus:ring-slate-100"
                />
              </label>

              <label className="block md:col-span-2">
                <span className="text-sm font-black text-slate-700">
                  {t("partnersLabel")}
                </span>
                <input
                  name="partnerOrganizations"
                  placeholder={t("partnersPlaceholder")}
                  className="mt-2 min-h-11 w-full rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold outline-none transition focus:border-[#264253] focus:ring-4 focus:ring-slate-100"
                />
              </label>

              <label className="block md:col-span-2">
                <span className="text-sm font-black text-slate-700">
                  {t("descriptionLabel")}
                </span>
                <textarea
                  name="description"
                  rows={6}
                  placeholder={t("descriptionPlaceholder")}
                  className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold outline-none transition focus:border-[#264253] focus:ring-4 focus:ring-slate-100"
                />
              </label>

              <label className="block md:col-span-2">
                <span className="text-sm font-black text-slate-700">
                  {t("objectivesLabel")}
                </span>
                <textarea
                  name="objectives"
                  rows={5}
                  placeholder={t("objectivesPlaceholder")}
                  className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold outline-none transition focus:border-[#264253] focus:ring-4 focus:ring-slate-100"
                />
              </label>
              <div className="md:col-span-2 rounded-3xl border border-sky-200 bg-sky-50/60 p-5">
  <div>
    <p className="text-xs font-black uppercase tracking-[0.14em] text-sky-800">
      {t("germanContentEyebrow")}
    </p>
    <h3 className="mt-2 text-xl font-black text-slate-950">
      {t("germanContentTitle")}
    </h3>
    <p className="mt-2 text-sm font-semibold leading-6 text-slate-600">
      {t("germanContentDescription")}
    </p>
  </div>

  <div className="mt-5 grid gap-5 md:grid-cols-2">
    <label className="block md:col-span-2">
      <span className="text-sm font-black text-slate-700">
        {t("titleDeLabel")}
      </span>
      <input
        name="titleDe"
        maxLength={180}
        placeholder={t("titleDePlaceholder")}
        className="mt-2 min-h-11 w-full rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold outline-none transition focus:border-[#264253] focus:ring-4 focus:ring-slate-100"
      />
    </label>

    <label className="block">
      <span className="text-sm font-black text-slate-700">
        {t("typeDeLabel")}
      </span>
      <input
        name="projectTypeDe"
        placeholder={t("typeDePlaceholder")}
        className="mt-2 min-h-11 w-full rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold outline-none transition focus:border-[#264253] focus:ring-4 focus:ring-slate-100"
      />
    </label>

    <label className="block">
      <span className="text-sm font-black text-slate-700">
        {t("targetGroupDeLabel")}
      </span>
      <input
        name="targetGroupDe"
        placeholder={t("targetGroupDePlaceholder")}
        className="mt-2 min-h-11 w-full rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold outline-none transition focus:border-[#264253] focus:ring-4 focus:ring-slate-100"
      />
    </label>

    <label className="block">
      <span className="text-sm font-black text-slate-700">
        {t("locationDeLabel")}
      </span>
      <input
        name="locationDe"
        placeholder={t("locationDePlaceholder")}
        className="mt-2 min-h-11 w-full rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold outline-none transition focus:border-[#264253] focus:ring-4 focus:ring-slate-100"
      />
    </label>

    <label className="block">
      <span className="text-sm font-black text-slate-700">
        {t("partnersDeLabel")}
      </span>
      <input
        name="partnerOrganizationsDe"
        placeholder={t("partnersDePlaceholder")}
        className="mt-2 min-h-11 w-full rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold outline-none transition focus:border-[#264253] focus:ring-4 focus:ring-slate-100"
      />
    </label>

    <label className="block md:col-span-2">
      <span className="text-sm font-black text-slate-700">
        {t("shortDescriptionDeLabel")}
      </span>
      <textarea
        name="shortDescriptionDe"
        rows={3}
        placeholder={t("shortDescriptionDePlaceholder")}
        className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold outline-none transition focus:border-[#264253] focus:ring-4 focus:ring-slate-100"
      />
    </label>

    <label className="block md:col-span-2">
      <span className="text-sm font-black text-slate-700">
        {t("descriptionDeLabel")}
      </span>
      <textarea
        name="descriptionDe"
        rows={6}
        placeholder={t("descriptionDePlaceholder")}
        className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold outline-none transition focus:border-[#264253] focus:ring-4 focus:ring-slate-100"
      />
    </label>

    <label className="block md:col-span-2">
      <span className="text-sm font-black text-slate-700">
        {t("objectivesDeLabel")}
      </span>
      <textarea
        name="objectivesDe"
        rows={5}
        placeholder={t("objectivesDePlaceholder")}
        className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold outline-none transition focus:border-[#264253] focus:ring-4 focus:ring-slate-100"
      />
    </label>
  </div>
</div>
            </div>

            <div className="flex justify-end border-t border-slate-200 pt-5">
              <SubmitButton pendingText={t("savePending")}>
                {t("save")}
              </SubmitButton>
            </div>
          </form>
        </SectionCard>
      </div>
    </main>
  );
}