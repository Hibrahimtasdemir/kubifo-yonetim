import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { requireAnyPermission } from "@/lib/auth";
import { hasPermission } from "@/lib/permissions";
import { supabaseAdmin } from "@/lib/supabase/admin";
import PrintProjectButton from "@/components/projects/PrintProjectButton";
import { PROJECT_DOCUMENT_BUCKET } from "@/lib/projects/project-documents";

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

type ProjectStatus =
  | "draft"
  | "planned"
  | "active"
  | "completed"
  | "archived"
  | "cancelled";

type ProjectDocumentType =
  | "proposal"
  | "application"
  | "budget"
  | "contract"
  | "report"
  | "photo"
  | "other";

type ProjectRow = {
  id: string;
  title: string;
  title_de: string | null;
  project_type_de: string | null;
  short_description_de: string | null;
  description_de: string | null;
  objectives_de: string | null;
  target_group_de: string | null;
  location_de: string | null;
  partner_organizations_de: string | null;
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
  project_lead_user_id: string | null;
  project_lead_association_member_id: string | null;
};

type ProjectDocumentRow = {
  id: string;
  document_type: ProjectDocumentType;
  title: string;
  original_file_name: string;
  storage_path: string;
  file_size_bytes: number;
  is_included_in_export: boolean;
  sort_order: number;
};

type Props = {
  params: Promise<{
    id: string;
  }>;
};

function formatDate(value: string | null, locale: string) {
  if (!value) {
    return null;
  }

  return new Intl.DateTimeFormat(
    locale === "de" ? "de-DE" : "tr-TR",
    {
      dateStyle: "medium",
      timeZone: "Europe/Berlin",
    },
  ).format(new Date(`${value}T12:00:00`));
}

function formatFileSize(bytes: number) {
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

function localizeProjectContent(
  project: ProjectRow,
  locale: string,
): ProjectRow {
  if (locale !== "de") {
    return project;
  }

  return {
    ...project,
    title: project.title_de?.trim() || project.title,
    project_type:
      project.project_type_de?.trim() || project.project_type,
    short_description:
      project.short_description_de?.trim() ||
      project.short_description,
    description:
      project.description_de?.trim() || project.description,
    objectives:
      project.objectives_de?.trim() || project.objectives,
    target_group:
      project.target_group_de?.trim() || project.target_group,
    location:
      project.location_de?.trim() || project.location,
    partner_organizations:
      project.partner_organizations_de?.trim() ||
      project.partner_organizations,
  };
}

function statusClassName(status: ProjectStatus) {
  if (status === "active") {
    return "border-emerald-200 bg-emerald-100 text-emerald-800";
  }

  if (status === "completed") {
    return "border-blue-200 bg-blue-100 text-blue-800";
  }

  if (status === "cancelled") {
    return "border-rose-200 bg-rose-100 text-rose-800";
  }

  if (status === "archived") {
    return "border-slate-200 bg-slate-100 text-slate-700";
  }

  return "border-amber-200 bg-amber-100 text-amber-800";
}

function ExportSectionHeading({
  number,
  eyebrow,
  title,
  description,
}: {
  number: string;
  eyebrow: string;
  title: string;
  description?: string;
}) {
  return (
    <div className="mb-5 flex gap-4">
      <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#264253] text-sm font-black text-white">
        {number}
      </div>

      <div className="min-w-0">
        <p className="text-xs font-black uppercase tracking-[0.16em] text-[#264253]">
          {eyebrow}
        </p>

        <h2 className="mt-1 text-2xl font-black tracking-tight text-slate-950">
          {title}
        </h2>

        {description && (
          <p className="mt-2 text-sm leading-6 text-slate-500">
            {description}
          </p>
        )}
      </div>
    </div>
  );
}

export default async function ProjectExportPage({ params }: Props) {
  const [{ id }, currentUser, locale, t] = await Promise.all([
    params,
    requireAnyPermission(
      "association.projects.viewAll",
      "association.projects.viewAssigned",
    ),
    getLocale(),
    getTranslations("ProjectsExportPage"),
  ]);

  if (!UUID_PATTERN.test(id)) {
    redirect("/projeler");
  }

  const canViewAll = hasPermission(
    currentUser.role,
    "association.projects.viewAll",
  );

  const projectResponse = await supabaseAdmin
    .from("projects")
    .select(
      "id, title, title_de, project_type, project_type_de, status, short_description, short_description_de, description, description_de, objectives, objectives_de, target_group, target_group_de, location, location_de, partner_organizations, partner_organizations_de, start_date, end_date, project_lead_user_id, project_lead_association_member_id",
    )
    .eq("id", id)
    .maybeSingle();

  if (projectResponse.error || !projectResponse.data) {
    notFound();
  }

  const project = localizeProjectContent(
    projectResponse.data as ProjectRow,
    locale,
  );

  if (!canViewAll) {
    const accessResponse = await supabaseAdmin
      .from("project_members")
      .select("id")
      .eq("project_id", id)
      .eq("user_id", currentUser.id)
      .eq("is_active", true)
      .maybeSingle();

    if (accessResponse.error || !accessResponse.data) {
      notFound();
    }
  }

  const [documentsResponse, leadUserResponse, leadMemberResponse] =
    await Promise.all([
      supabaseAdmin
        .from("project_documents")
        .select(
          "id, document_type, title, original_file_name, storage_path, file_size_bytes, is_included_in_export, sort_order",
        )
        .eq("project_id", id)
        .eq("is_included_in_export", true)
        .order("sort_order", { ascending: true })
        .order("created_at", { ascending: true }),

      project.project_lead_user_id
        ? supabaseAdmin
            .from("user_profiles")
            .select("full_name")
            .eq("id", project.project_lead_user_id)
            .maybeSingle()
        : Promise.resolve({ data: null, error: null }),

      project.project_lead_association_member_id
        ? supabaseAdmin
            .from("association_members")
            .select("first_name, last_name")
            .eq("id", project.project_lead_association_member_id)
            .maybeSingle()
        : Promise.resolve({ data: null, error: null }),
    ]);

  const documents = (documentsResponse.data ??
    []) as ProjectDocumentRow[];

  const documentsWithUrls = await Promise.all(
    documents.map(async (document) => {
      const signedUrlResponse = await supabaseAdmin.storage
        .from(PROJECT_DOCUMENT_BUCKET)
        .createSignedUrl(document.storage_path, 3600);

      return {
        ...document,
        signedUrl: signedUrlResponse.data?.signedUrl ?? null,
      };
    }),
  );

  const leadName = leadUserResponse.data?.full_name?.trim()
    ? leadUserResponse.data.full_name.trim()
    : leadMemberResponse.data
      ? `${leadMemberResponse.data.first_name} ${leadMemberResponse.data.last_name}`.trim()
      : t("unassigned");

  const startDate = formatDate(project.start_date, locale);
  const endDate = formatDate(project.end_date, locale);

  const statusLabels: Record<ProjectStatus, string> = {
    draft: t("statuses.draft"),
    planned: t("statuses.planned"),
    active: t("statuses.active"),
    completed: t("statuses.completed"),
    archived: t("statuses.archived"),
    cancelled: t("statuses.cancelled"),
  };

  const documentTypeLabels: Record<ProjectDocumentType, string> = {
    proposal: t("documentTypes.proposal"),
    application: t("documentTypes.application"),
    budget: t("documentTypes.budget"),
    contract: t("documentTypes.contract"),
    report: t("documentTypes.report"),
    photo: t("documentTypes.photo"),
    other: t("documentTypes.other"),
  };

  return (
    <main className="min-h-screen bg-[#edf3f6] p-4 text-slate-900 sm:p-6 md:p-8 print:bg-white print:p-0">
     <style>{`
  @page {
    size: A4;
    margin: 12mm;
  }

  @media print {
    a[href^="#"] {
      display: none !important;
    }

    .project-export-card {
      box-shadow: none !important;
    }

    .project-export-content {
      padding: 0 !important;
    }

    .project-export-section {
      break-inside: auto;
    }

    .project-export-content > section {
      margin-bottom: 12px;
    }

    .project-export-content > footer {
      display: none !important;
    }
  }
`}</style>

      <div className="mx-auto max-w-[1120px]">
        <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between print:hidden">
          <Link
            href={`/projeler/${project.id}`}
            className="inline-flex min-h-11 w-full items-center justify-center rounded-xl border border-slate-300 bg-white px-5 py-3 text-sm font-bold text-[#264253] transition hover:border-[#264253] hover:bg-slate-50 sm:w-auto"
          >
            {t("back")}
          </Link>

          <PrintProjectButton label={t("printButton")} />
        </div>

        <article className="project-export-card overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-[0_20px_60px_rgba(38,66,83,0.12)] print:rounded-none print:border-0 print:shadow-none">
          <header className="relative overflow-hidden border-b-4 border-[#264253] bg-gradient-to-br from-white via-white to-[#f8e9e7] p-6 sm:p-10">
            <div className="absolute -right-20 -top-24 h-64 w-64 rounded-full bg-[#d9695d]/10" />
            <div className="absolute -bottom-32 left-1/3 h-64 w-64 rounded-full bg-[#264253]/5" />

            <div className="relative flex flex-col gap-6 sm:flex-row sm:items-start sm:justify-between">
              <div className="min-w-0">
                <div className="inline-flex items-center gap-2 rounded-full border border-[#264253]/15 bg-white/80 px-3 py-1.5 text-xs font-black uppercase tracking-[0.16em] text-[#264253]">
                  <span className="h-2 w-2 rounded-full bg-[#d9695d]" />
                  {t("eyebrow")}
                </div>

                <h1 className="mt-5 break-words text-3xl font-black leading-tight tracking-tight text-slate-950 sm:text-5xl">
                  {project.title}
                </h1>

                <p className="mt-4 max-w-3xl break-words text-base leading-7 text-slate-600">
                  {project.short_description || t("notProvided")}
                </p>
              </div>

              <div
                className={`inline-flex w-fit shrink-0 rounded-full border px-4 py-2 text-xs font-black ${statusClassName(
                  project.status,
                )}`}
              >
                {statusLabels[project.status]}
              </div>
            </div>
          </header>

          <div className="project-export-content space-y-10 p-6 sm:p-10">
            <section className="project-export-section">
             <div className="grid gap-4 sm:grid-cols-3">
                <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5">
                  <p className="text-xs font-black uppercase tracking-[0.12em] text-slate-500">
                    {t("typeLabel")}
                  </p>

                  <p className="mt-4 break-words text-sm font-bold leading-6 text-slate-800">
                    {project.project_type || t("notProvided")}
                  </p>
                </div>

                <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5">
                  <p className="text-xs font-black uppercase tracking-[0.12em] text-slate-500">
                    {t("leadLabel")}
                  </p>

                  <p className="mt-4 break-words text-sm font-bold leading-6 text-slate-800">
                    {leadName}
                  </p>
                </div>

                <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5">
                  <p className="text-xs font-black uppercase tracking-[0.12em] text-slate-500">
                    {t("periodLabel")}
                  </p>

                  <p className="mt-4 break-words text-sm font-bold leading-6 text-slate-800">
                    {startDate || endDate
                      ? t("dateRange", {
                          start: startDate || t("unknownDate"),
                          end: endDate || t("unknownDate"),
                        })
                      : t("unknownDate")}
                  </p>
                </div>
              </div>
            </section>

            <section className="project-export-section border-t border-slate-200 pt-10">
              <ExportSectionHeading
                number="01"
                eyebrow={t("contentEyebrow")}
                title={t("contentTitle")}
              />

              <div className="grid gap-4 sm:grid-cols-3">
                <div className="rounded-2xl border border-slate-200 border-t-4 border-t-[#264253] bg-white p-5">
                  <h3 className="text-sm font-black text-slate-800">
                    {t("descriptionLabel")}
                  </h3>

                  <p className="mt-4 whitespace-pre-line break-words text-sm leading-7 text-slate-600">
                    {project.description || t("notProvided")}
                  </p>
                </div>

                <div className="rounded-2xl border border-slate-200 border-t-4 border-t-[#d9695d] bg-white p-5">
                  <h3 className="text-sm font-black text-slate-800">
                    {t("objectivesLabel")}
                  </h3>

                  <p className="mt-4 whitespace-pre-line break-words text-sm leading-7 text-slate-600">
                    {project.objectives || t("notProvided")}
                  </p>
                </div>

                <div className="rounded-2xl border border-slate-200 border-t-4 border-t-[#3f647a] bg-white p-5">
                  <h3 className="text-sm font-black text-slate-800">
                    {t("targetGroupLabel")}
                  </h3>

                  <p className="mt-4 whitespace-pre-line break-words text-sm leading-7 text-slate-600">
                    {project.target_group || t("notProvided")}
                  </p>
                </div>

                <div className="rounded-2xl border border-slate-200 border-t-4 border-t-[#00845f] bg-white p-5">
                  <h3 className="text-sm font-black text-slate-800">
                    {t("locationLabel")}
                  </h3>

                  <p className="mt-4 whitespace-pre-line break-words text-sm leading-7 text-slate-600">
                    {project.location || t("notProvided")}
                  </p>
                </div>

                <div className="rounded-2xl border border-slate-200 border-t-4 border-t-slate-400 bg-white p-5 sm:col-span-2">
                  <h3 className="text-sm font-black text-slate-800">
                    {t("partnersLabel")}
                  </h3>

                  <p className="mt-4 whitespace-pre-line break-words text-sm leading-7 text-slate-600">
                    {project.partner_organizations || t("notProvided")}
                  </p>
                </div>
              </div>
            </section>

            <section className="project-export-section border-t border-slate-200 pt-10">
              <ExportSectionHeading
                number="02"
                eyebrow={t("documentsEyebrow")}
                title={t("documentsTitle")}
                description={t("documentsDescription")}
              />

              {documentsWithUrls.length === 0 ? (
                <p className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 px-4 py-10 text-center text-sm font-semibold leading-6 text-slate-500">
                  {t("noDocuments")}
                </p>
              ) : (
                <div className="grid gap-4 sm:grid-cols-2">
                  {documentsWithUrls.map((document) => (
                    <div
                      key={document.id}
                      className="flex min-w-0 flex-col justify-between rounded-2xl border border-slate-200 bg-slate-50 p-5"
                    >
                      <div className="flex min-w-0 gap-4">
                      <div
  aria-hidden="true"
  className="relative grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-[#264253]"
>
  <span className="h-6 w-5 rounded border-2 border-white/90" />
  <span className="absolute right-[14px] top-[15px] h-1.5 w-2 rounded-full bg-white/90" />
  <span className="absolute bottom-[15px] left-[14px] h-1.5 w-3 rounded-full bg-white/60" />
</div>

                        <div className="min-w-0">
                          <p className="break-words text-sm font-black text-slate-950">
                            {document.title}
                          </p>

                          <p className="mt-2 break-words text-xs font-black uppercase tracking-[0.1em] text-[#264253]">
                            {documentTypeLabels[document.document_type]}
                          </p>

                          <p className="mt-2 break-words text-xs font-semibold text-slate-500">
                            {document.original_file_name} Â·{" "}
                            {formatFileSize(document.file_size_bytes)}
                          </p>
                        </div>
                      </div>

                      {document.signedUrl && (
                        <a
                          href={document.signedUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="mt-5 inline-flex min-h-10 w-full items-center justify-center rounded-xl bg-[#264253] px-4 py-2 text-sm font-bold text-whitetransition hover:bg-[#1b3140] print:hidden"
                        >
                          {t("openDocument")}
                        </a>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </section>

            <footer className="border-t border-slate-200 pt-6">
              <div className="flex flex-col gap-2 text-xs font-semibold text-slate-500 sm:flex-row sm:items-center sm:justify-between">
                <span>{t("eyebrow")}</span>
                <span>{project.title}</span>
              </div>
            </footer>
          </div>
        </article>
      </div>
    </main>
  );
}

