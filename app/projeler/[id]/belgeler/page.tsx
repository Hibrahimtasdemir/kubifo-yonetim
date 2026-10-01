import Link from "next/link";
import ProjectDocumentDeleteForm from "@/components/projects/ProjectDocumentDeleteForm";
import { notFound, redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { requireAnyPermission } from "@/lib/auth";
import { hasPermission } from "@/lib/permissions";
import { supabaseAdmin } from "@/lib/supabase/admin";
import PageHeader from "@/components/ui/PageHeader";
import SectionCard from "@/components/ui/SectionCard";
import SubmitButton from "@/components/ui/SubmitButton";
import ToastNotification from "@/components/ui/ToastNotification";
import { PROJECT_DOCUMENT_BUCKET } from "@/lib/projects/project-documents";
import {
  updateProjectDocument,
  uploadProjectDocument,
} from "./actions";

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

type ProjectDocumentType =
  | "proposal"
  | "application"
  | "budget"
  | "contract"
  | "report"
  | "photo"
  | "other";

type ProjectDocumentRow = {
  id: string;
  project_id: string;
  document_type: ProjectDocumentType;
  title: string;
  original_file_name: string;
  storage_path: string;
  content_type: string;
  file_size_bytes: number;
  is_included_in_export: boolean;
  sort_order: number;
  created_at: string;
};

type ProjectRow = {
  id: string;
  title: string;
};

type Props = {
  params: Promise<{
    id: string;
  }>;
  searchParams: Promise<{
    success?: string;
    error?: string;
  }>;
};

function formatFileSize(bytes: number) {
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

export default async function ProjectDocumentsPage({
  params,
  searchParams,
}: Props) {
  const [{ id }, query, currentUser, t] = await Promise.all([
    params,
    searchParams,
    requireAnyPermission(
      "association.projects.viewAll",
      "association.projects.viewAssigned",
    ),
    getTranslations("ProjectsDocumentsPage"),
  ]);

  if (!UUID_PATTERN.test(id)) {
    redirect("/projeler");
  }

  const canViewAll = hasPermission(
    currentUser.role,
    "association.projects.viewAll",
  );

  const canManageAll = hasPermission(
    currentUser.role,
    "association.projects.manageAll",
  );

  const canManageAssigned = hasPermission(
    currentUser.role,
    "association.projects.manageAssigned",
  );

  const projectResponse = await supabaseAdmin
    .from("projects")
    .select("id, title")
    .eq("id", id)
    .maybeSingle();

  if (projectResponse.error || !projectResponse.data) {
    notFound();
  }

  const project = projectResponse.data as ProjectRow;

  let assignedProjectRole: string | null = null;

  if (!canViewAll || canManageAssigned) {
    const accessResponse = await supabaseAdmin
      .from("project_members")
      .select("project_role")
      .eq("project_id", id)
      .eq("user_id", currentUser.id)
      .eq("is_active", true)
      .maybeSingle();

    if (!canViewAll && (accessResponse.error || !accessResponse.data)) {
      notFound();
    }

    assignedProjectRole = accessResponse.data?.project_role ?? null;
  }

  const canManageDocuments =
    canManageAll ||
    (canManageAssigned &&
      ["owner", "manager"].includes(assignedProjectRole ?? ""));

  const documentsResponse = await supabaseAdmin
    .from("project_documents")
    .select(
      "id, project_id, document_type, title, original_file_name, storage_path, content_type, file_size_bytes, is_included_in_export, sort_order, created_at",
    )
    .eq("project_id", id)
    .order("sort_order", { ascending: true })
    .order("created_at", { ascending: true });

  if (documentsResponse.error) {
    console.error("[Proje belgeleri alınamadı]", {
      message: documentsResponse.error.message,
      code: documentsResponse.error.code,
    });
  }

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
    <main className="min-h-screen bg-slate-100 p-4 text-slate-900 sm:p-6 md:p-8">
      <div className="mx-auto max-w-[1400px]">
        <PageHeader
          eyebrow={t("eyebrow")}
          title={project.title}
          description={t("description")}
          actions={
            <Link
              href={`/projeler/${project.id}`}
              className="inline-flex min-h-11 w-full items-center justify-center rounded-xl border border-slate-200 bg-white px-5 py-3 text-sm font-bold text-slate-700 transition hover:bg-slate-50 sm:w-auto"
            >
              {t("back")}
            </Link>
          }
        />

        <div className="space-y-3">
          {query.success === "uploaded" && (
            <ToastNotification
              type="success"
              title={t("toast.successTitle")}
              description={t("toast.uploaded")}
            />
          )}

          {query.success === "updated" && (
            <ToastNotification
              type="success"
              title={t("toast.successTitle")}
              description={t("toast.updated")}
            />
          )}

          {query.success === "deleted" && (
            <ToastNotification
              type="success"
              title={t("toast.successTitle")}
              description={t("toast.deleted")}
            />
          )}

          {query.error === "validation" && (
            <ToastNotification
              type="error"
              title={t("toast.errorTitle")}
              description={t("toast.validation")}
            />
          )}

          {query.error === "upload" && (
            <ToastNotification
              type="error"
              title={t("toast.errorTitle")}
              description={t("toast.upload")}
            />
          )}

          {query.error === "update" && (
            <ToastNotification
              type="error"
              title={t("toast.errorTitle")}
              description={t("toast.update")}
            />
          )}

          {query.error === "delete" && (
            <ToastNotification
              type="error"
              title={t("toast.errorTitle")}
              description={t("toast.delete")}
            />
          )}
        </div>

        <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)]">
          {canManageDocuments && (
            <SectionCard
              eyebrow={t("uploadEyebrow")}
              title={t("uploadTitle")}
              description={t("uploadDescription")}
            >
              <form action={uploadProjectDocument} className="space-y-5">
                <input
                  type="hidden"
                  name="projectId"
                  value={project.id}
                />

                <div>
                  <label
                    htmlFor="title"
                    className="block text-sm font-black text-slate-700"
                  >
                    {t("titleLabel")}
                  </label>

                  <input
                    id="title"
                    name="title"
                    required
                    maxLength={180}
                    className="mt-2 min-h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm font-semibold outline-none transition focus:border-[#264253] focus:ring-4 focus:ring-slate-100"
                  />
                </div>

                <div>
                  <label
                    htmlFor="documentType"
                    className="block text-sm font-black text-slate-700"
                  >
                    {t("typeLabel")}
                  </label>

                  <select
                    id="documentType"
                    name="documentType"
                    defaultValue="other"
                    className="mt-2 min-h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm font-semibold outline-none transition focus:border-[#264253] focus:ring-4 focus:ring-slate-100"
                  >
                    <option value="proposal">
                      {t("documentTypes.proposal")}
                    </option>
                    <option value="application">
                      {t("documentTypes.application")}
                    </option>
                    <option value="budget">
                      {t("documentTypes.budget")}
                    </option>
                    <option value="contract">
                      {t("documentTypes.contract")}
                    </option>
                    <option value="report">
                      {t("documentTypes.report")}
                    </option>
                    <option value="photo">
                      {t("documentTypes.photo")}
                    </option>
                    <option value="other">
                      {t("documentTypes.other")}
                    </option>
                  </select>
                </div>

                <div className="rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50 p-4 transition hover:border-[#264253] hover:bg-slate-100">
                  <label
                    htmlFor="file"
                    className="block text-sm font-black text-slate-700"
                  >
                    {t("fileLabel")}
                  </label>

                  <input
                    id="file"
                    name="file"
                    type="file"
                    required
                    accept=".pdf,.doc,.docx,.jpg,.jpeg,.png"
                    aria-describedby="file-hint"
                    className="mt-3 block min-h-11 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-700 file:mr-4 file:rounded-lg file:border-0 file:bg-[#264253] file:px-3 file:py-2 file:font-bold file:text-white hover:file:bg-[#1b3140] focus:outline-none focus:ring-2 focus:ring-[#264253]/30"
                  />

                  <p
                    id="file-hint"
                    className="mt-2 break-words text-xs leading-5 text-slate-500"
                  >
                    {t("fileHint")}
                  </p>
                </div>

                <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3 transition hover:bg-slate-100">
                  <input
                    type="checkbox"
                    name="includeInExport"
                    className="mt-1 h-5 w-5 shrink-0 rounded border-slate-300 text-[#264253] focus:ring-[#264253]"
                  />

                  <span className="break-words text-sm font-semibold leading-6 text-slate-700">
                    {t("includeInExport")}
                  </span>
                </label>

                <SubmitButton
                  fullWidth
  pendingText={t("uploadPending")}
  className="!bg-[#264253] !text-white hover:!bg-[#1b3140]"
                >
                  {t("uploadButton")}
                </SubmitButton>
              </form>
            </SectionCard>
          )}

          <SectionCard
            className={!canManageDocuments ? "lg:col-span-2" : ""}
            eyebrow={t("listEyebrow")}
            title={t("listTitle")}
            description={t("listDescription")}
          >
            {documentsWithUrls.length === 0 ? (
              <p className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 px-4 py-8 text-center text-sm font-semibold leading-6 text-slate-500">
                {t("empty")}
              </p>
            ) : (
              <div className="space-y-3">
                {documentsWithUrls.map((document) => (
                  <article
                    key={document.id}
                    className="group min-w-0 rounded-2xl border border-slate-200 bg-slate-50/70 p-4 transition hover:-translate-y-0.5 hover:border-slate-300 hover:bg-white hover:shadow-md sm:p-5"
                  >
                    <div className="flex min-w-0 flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                      <div className="min-w-0 flex-1">
                        <p className="break-words text-base font-black leading-6 text-slate-950">
                          {document.title}
                        </p>

                        <p className="mt-1 break-words text-xs font-black uppercase tracking-[0.1em] text-[#264253]">
                          {documentTypeLabels[document.document_type]}
                        </p>

                        <p className="mt-2 break-words text-sm font-semibold leading-6 text-slate-600">
                          {document.original_file_name}
                        </p>

                        <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-semibold text-slate-500">
                          <span>
                            {formatFileSize(document.file_size_bytes)}
                          </span>

                          {document.is_included_in_export && (
                            <span className="rounded-full bg-emerald-100 px-2.5 py-1 font-bold text-emerald-800">
                              {t("includedInExport")}
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="flex w-full shrink-0 flex-col gap-2 sm:w-auto sm:items-end">
                        {document.signedUrl ? (
                          <a
                            href={document.signedUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex min-h-11 w-full items-center justify-center rounded-xl bg-[#264253] px-4 py-2 text-sm font-bold text-white transition hover:bg-[#1b3140] sm:w-auto"
                          >
                            {t("open")}
                          </a>
                        ) : (
                          <span className="inline-flex min-h-11 w-full items-center justify-center rounded-xl bg-rose-50 px-4 py-2 text-center text-xs font-bold text-rose-700 sm:w-auto">
                            {t("unavailable")}
                          </span>
                        )}
                      </div>
                    </div>

                    {canManageDocuments && (
                      <details className="mt-5 border-t border-slate-200 pt-4">
                       <summary className="flex min-h-11 cursor-pointer list-none items-center rounded-xl bg-[#264253] px-4 py-2 text-sm font-bold text-white shadow-sm transition hover:bg-[#1b3140] hover:shadow-md [&::-webkit-details-marker]:hidden">
  {t("editButton")}
</summary>

                        <div className="mt-4 rounded-2xl border border-slate-200 bg-white p-4">
                          <form
                            action={updateProjectDocument}
                            className="space-y-4"
                          >
                            <input
                              type="hidden"
                              name="projectId"
                              value={project.id}
                            />

                            <input
                              type="hidden"
                              name="documentId"
                              value={document.id}
                            />

                            <div>
                              <label
                                htmlFor={`title-${document.id}`}
                                className="block text-sm font-black text-slate-700"
                              >
                                {t("titleLabel")}
                              </label>

                              <input
                                id={`title-${document.id}`}
                                name="title"
                                required
                                maxLength={180}
                                defaultValue={document.title}
                                className="mt-2 min-h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm font-semibold outline-none transition focus:border-[#264253] focus:ring-4 focus:ring-slate-100"
                              />
                            </div>

                            <div>
                              <label
                                htmlFor={`type-${document.id}`}
                                className="block text-sm font-black text-slate-700"
                              >
                                {t("typeLabel")}
                              </label>

                              <select
                                id={`type-${document.id}`}
                                name="documentType"
                                defaultValue={document.document_type}
                                className="mt-2 min-h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm font-semibold outline-none transition focus:border-[#264253] focus:ring-4 focus:ring-slate-100"
                              >
                                <option value="proposal">
                                  {t("documentTypes.proposal")}
                                </option>
                                <option value="application">
                                  {t("documentTypes.application")}
                                </option>
                                <option value="budget">
                                  {t("documentTypes.budget")}
                                </option>
                                <option value="contract">
                                  {t("documentTypes.contract")}
                                </option>
                                <option value="report">
                                  {t("documentTypes.report")}
                                </option>
                                <option value="photo">
                                  {t("documentTypes.photo")}
                                </option>
                                <option value="other">
                                  {t("documentTypes.other")}
                                </option>
                              </select>
                            </div>

                            <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3 transition hover:bg-slate-100">
                              <input
                                type="checkbox"
                                name="includeInExport"
                                defaultChecked={
                                  document.is_included_in_export
                                }
                                className="mt-1 h-5 w-5 shrink-0 rounded border-slate-300 text-[#264253] focus:ring-[#264253]"
                              />

                              <span className="break-words text-sm font-semibold leading-6 text-slate-700">
                                {t("includeInExport")}
                              </span>
                            </label>

                            <div className="flex justify-start">
                              <button
                                type="submit"
                                className="inline-flex min-h-11 w-full items-center justify-center rounded-xl bg-[#264253] px-4 py-2 text-sm font-bold text-white transition hover:bg-[#1b3140] sm:w-auto"
                              >
                                {t("saveButton")}
                              </button>
                            </div>
                          </form>

                          <div className="mt-4 border-t border-slate-200 pt-4">
                            <ProjectDocumentDeleteForm
                              projectId={project.id}
                              documentId={document.id}
                              label={t("deleteButton")}
                              pendingLabel={t("deletePending")}
                              confirmMessage={t("confirmDelete")}
                            />
                          </div>
                        </div>
                      </details>
                    )}
                  </article>
                ))}
              </div>
            )}
          </SectionCard>
        </div>
      </div>
    </main>
  );
}