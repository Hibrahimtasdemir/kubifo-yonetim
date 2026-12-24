import Link from "next/link";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { requireAnyPermission } from "@/lib/auth";
import { hasPermission } from "@/lib/permissions";
import { supabaseAdmin } from "@/lib/supabase/admin";
import PageHeader from "@/components/ui/PageHeader";
import SectionCard from "@/components/ui/SectionCard";
import SubmitButton from "@/components/ui/SubmitButton";
import { updateProject } from "./actions";
import FormDraftKeeper from "@/components/forms/FormDraftKeeper";

type Props = {
  params: Promise<{
    id: string;
  }>;
  searchParams: Promise<{
    error?: string;
  }>;
};

type ProjectStatus =
  | "draft"
  | "planned"
  | "active"
  | "completed"
  | "archived"
  | "cancelled";

type ProjectRow = {
  id: string;
  title: string;
  project_type: string | null;
  status: ProjectStatus;
  short_description: string | null;
  description: string | null;
  objectives: string | null;
  target_group: string | null;
  location: string | null;
  partner_organizations: string | null;
  start_date: string | null;
  end_date: string | null;
  title_de: string | null;
  project_type_de: string | null;
  short_description_de: string | null;
  description_de: string | null;
  objectives_de: string | null;
  target_group_de: string | null;
  location_de: string | null;
  partner_organizations_de: string | null;
};

export default async function EditProjectPage({
  params,
  searchParams,
}: Props) {
  const [{ id }, query, currentUser, t, formT] =
    await Promise.all([
      params,
      searchParams,
      requireAnyPermission(
        "association.projects.manageAll",
        "association.projects.manageAssigned",
      ),
      getTranslations("ProjectsEditPage"),
      getTranslations("ProjectsCreatePage"),
    ]);

  const projectResponse = await supabaseAdmin
    .from("projects")
    .select(
  "id, title, title_de, project_type, project_type_de, status, short_description, short_description_de, description, description_de, objectives, objectives_de, target_group, target_group_de, location, location_de, partner_organizations, partner_organizations_de, start_date, end_date",
    )
    .eq("id", id)
    .maybeSingle();

  if (
    projectResponse.error ||
    !projectResponse.data
  ) {
    notFound();
  }

  const project = projectResponse.data as ProjectRow;

  const canManageAll = hasPermission(
    currentUser.role,
    "association.projects.manageAll",
  );

  if (!canManageAll) {
    const accessResponse = await supabaseAdmin
      .from("project_members")
      .select("project_role")
      .eq("project_id", id)
      .eq("user_id", currentUser.id)
      .eq("is_active", true)
      .maybeSingle();

    if (
      accessResponse.error ||
      !["owner", "manager"].includes(
        accessResponse.data?.project_role ?? "",
      )
    ) {
      notFound();
    }
  }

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
          title={project.title}
          description={t("description")}
          actions={
            <Link
              href={`/projeler/${project.id}`}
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
          <form action={updateProject} className="space-y-6">
            <FormDraftKeeper hasError={Boolean(errorMessage)} />
            <input
              type="hidden"
              name="projectId"
              value={project.id}
            />

            <div className="grid gap-5 md:grid-cols-2">
              <label className="block md:col-span-2">
                <span className="text-sm font-black text-slate-700">
                  {formT("titleLabel")}
                </span>
                <input
                  name="title"
                  required
                  maxLength={180}
                  defaultValue={project.title}
                  className="mt-2 min-h-11 w-full rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold outline-none transition focus:border-[#264253] focus:ring-4 focus:ring-slate-100"
                />
              </label>

              <label className="block">
                <span className="text-sm font-black text-slate-700">
                  {formT("typeLabel")}
                </span>
                <input
                  name="projectType"
                  defaultValue={project.project_type ?? ""}
                  className="mt-2 min-h-11 w-full rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold outline-none transition focus:border-[#264253] focus:ring-4 focus:ring-slate-100"
                />
              </label>

              <label className="block">
                <span className="text-sm font-black text-slate-700">
                  {t("statusLabel")}
                </span>
                <select
                  name="status"
                  defaultValue={project.status}
                  className="mt-2 min-h-11 w-full rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold outline-none transition focus:border-[#264253] focus:ring-4 focus:ring-slate-100"
                >
                  <option value="draft">
                    {t("statuses.draft")}
                  </option>
                  <option value="planned">
                    {t("statuses.planned")}
                  </option>
                  <option value="active">
                    {t("statuses.active")}
                  </option>
                  <option value="completed">
                    {t("statuses.completed")}
                  </option>
                  <option value="archived">
                    {t("statuses.archived")}
                  </option>
                  <option value="cancelled">
                    {t("statuses.cancelled")}
                  </option>
                </select>
              </label>

              <label className="block">
                <span className="text-sm font-black text-slate-700">
                  {formT("startDateLabel")}
                </span>
                <input
                  name="startDate"
                  type="date"
                  defaultValue={project.start_date ?? ""}
                  className="mt-2 min-h-11 w-full rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold outline-none transition focus:border-[#264253] focus:ring-4 focus:ring-slate-100"
                />
              </label>

              <label className="block">
                <span className="text-sm font-black text-slate-700">
                  {formT("endDateLabel")}
                </span>
                <input
                  name="endDate"
                  type="date"
                  defaultValue={project.end_date ?? ""}
                  className="mt-2 min-h-11 w-full rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold outline-none transition focus:border-[#264253] focus:ring-4 focus:ring-slate-100"
                />
              </label>

              <label className="block">
                <span className="text-sm font-black text-slate-700">
                  {formT("targetGroupLabel")}
                </span>
                <input
                  name="targetGroup"
                  defaultValue={project.target_group ?? ""}
                  className="mt-2 min-h-11 w-full rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold outline-none transition focus:border-[#264253] focus:ring-4 focus:ring-slate-100"
                />
              </label>

              <label className="block">
                <span className="text-sm font-black text-slate-700">
                  {formT("locationLabel")}
                </span>
                <input
                  name="location"
                  defaultValue={project.location ?? ""}
                  className="mt-2 min-h-11 w-full rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold outline-none transition focus:border-[#264253] focus:ring-4 focus:ring-slate-100"
                />
              </label>

              <label className="block md:col-span-2">
                <span className="text-sm font-black text-slate-700">
                  {formT("shortDescriptionLabel")}
                </span>
                <textarea
                  name="shortDescription"
                  rows={3}
                  defaultValue={
                    project.short_description ?? ""
                  }
                  className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold outline-none transition focus:border-[#264253] focus:ring-4 focus:ring-slate-100"
                />
              </label>

              <label className="block md:col-span-2">
                <span className="text-sm font-black text-slate-700">
                  {formT("partnersLabel")}
                </span>
                <input
                  name="partnerOrganizations"
                  defaultValue={
                    project.partner_organizations ?? ""
                  }
                  className="mt-2 min-h-11 w-full rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold outline-none transition focus:border-[#264253] focus:ring-4 focus:ring-slate-100"
                />
              </label>

              <label className="block md:col-span-2">
                <span className="text-sm font-black text-slate-700">
                  {formT("descriptionLabel")}
                </span>
                <textarea
                  name="description"
                  rows={7}
                  defaultValue={project.description ?? ""}
                  className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold outline-none transition focus:border-[#264253] focus:ring-4 focus:ring-slate-100"
                />
              </label>

              <label className="block md:col-span-2">
                <span className="text-sm font-black text-slate-700">
                  {formT("objectivesLabel")}
                </span>
                <textarea
                  name="objectives"
                  rows={6}
                  defaultValue={project.objectives ?? ""}
                  className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold outline-none transition focus:border-[#264253] focus:ring-4 focus:ring-slate-100"
                />
              </label>
                            <div className="md:col-span-2 rounded-3xl border border-sky-200 bg-sky-50/60 p-5">
                <div>
                  <p className="text-xs font-black uppercase tracking-[0.14em] text-sky-800">
                    {formT("germanContentEyebrow")}
                  </p>

                  <h3 className="mt-2 text-xl font-black text-slate-950">
                    {formT("germanContentTitle")}
                  </h3>

                  <p className="mt-2 text-sm font-semibold leading-6 text-slate-600">
                    {formT("germanContentDescription")}
                  </p>
                </div>

                <div className="mt-5 grid gap-5 md:grid-cols-2">
                  <label className="block md:col-span-2">
                    <span className="text-sm font-black text-slate-700">
                      {formT("titleDeLabel")}
                    </span>

                    <input
                      name="titleDe"
                      maxLength={180}
                      defaultValue={project.title_de ?? ""}
                      placeholder={formT("titleDePlaceholder")}
                      className="mt-2 min-h-11 w-full rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold outline-none transition focus:border-[#264253] focus:ring-4 focus:ring-slate-100"
                    />
                  </label>

                  <label className="block">
                    <span className="text-sm font-black text-slate-700">
                      {formT("typeDeLabel")}
                    </span>

                    <input
                      name="projectTypeDe"
                      defaultValue={project.project_type_de ?? ""}
                      placeholder={formT("typeDePlaceholder")}
                      className="mt-2 min-h-11 w-full rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold outline-none transition focus:border-[#264253] focus:ring-4 focus:ring-slate-100"
                    />
                  </label>

                  <label className="block">
                    <span className="text-sm font-black text-slate-700">
                      {formT("targetGroupDeLabel")}
                    </span>

                    <input
                      name="targetGroupDe"
                      defaultValue={project.target_group_de ?? ""}
                      placeholder={formT("targetGroupDePlaceholder")}
                      className="mt-2 min-h-11 w-full rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold outline-none transition focus:border-[#264253] focus:ring-4 focus:ring-slate-100"
                    />
                  </label>

                  <label className="block">
                    <span className="text-sm font-black text-slate-700">
                      {formT("locationDeLabel")}
                    </span>

                    <input
                      name="locationDe"
                      defaultValue={project.location_de ?? ""}
                      placeholder={formT("locationDePlaceholder")}
                      className="mt-2 min-h-11 w-full rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold outline-none transition focus:border-[#264253] focus:ring-4 focus:ring-slate-100"
                    />
                  </label>

                  <label className="block">
                    <span className="text-sm font-black text-slate-700">
                      {formT("partnersDeLabel")}
                    </span>

                    <input
                      name="partnerOrganizationsDe"
                      defaultValue={
                        project.partner_organizations_de ?? ""
                      }
                      placeholder={formT("partnersDePlaceholder")}
                      className="mt-2 min-h-11 w-full rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold outline-none transition focus:border-[#264253] focus:ring-4 focus:ring-slate-100"
                    />
                  </label>

                  <label className="block md:col-span-2">
                    <span className="text-sm font-black text-slate-700">
                      {formT("shortDescriptionDeLabel")}
                    </span>

                    <textarea
                      name="shortDescriptionDe"
                      rows={3}
                      defaultValue={
                        project.short_description_de ?? ""
                      }
                      placeholder={formT(
                        "shortDescriptionDePlaceholder",
                      )}
                      className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold outline-none transition focus:border-[#264253] focus:ring-4 focus:ring-slate-100"
                    />
                  </label>

                  <label className="block md:col-span-2">
                    <span className="text-sm font-black text-slate-700">
                      {formT("descriptionDeLabel")}
                    </span>

                    <textarea
                      name="descriptionDe"
                      rows={6}
                      defaultValue={project.description_de ?? ""}
                      placeholder={formT(
                        "descriptionDePlaceholder",
                      )}
                      className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold outline-none transition focus:border-[#264253] focus:ring-4 focus:ring-slate-100"
                    />
                  </label>

                  <label className="block md:col-span-2">
                    <span className="text-sm font-black text-slate-700">
                      {formT("objectivesDeLabel")}
                    </span>

                    <textarea
                      name="objectivesDe"
                      rows={5}
                      defaultValue={project.objectives_de ?? ""}
                      placeholder={formT(
                        "objectivesDePlaceholder",
                      )}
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