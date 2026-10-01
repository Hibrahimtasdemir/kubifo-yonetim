"use server";

import { redirect } from "next/navigation";
import { requireAnyPermission } from "@/lib/auth";
import { createAuditLog } from "@/lib/audit";
import { hasPermission } from "@/lib/permissions";
import { supabaseAdmin } from "@/lib/supabase/admin";
import {
  PROJECT_DOCUMENT_BUCKET,
  validateProjectDocument,
} from "@/lib/projects/project-documents";

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const PROJECT_DOCUMENT_TYPES = [
  "proposal",
  "application",
  "budget",
  "contract",
  "report",
  "photo",
  "other",
] as const;

type ProjectDocumentType =
  (typeof PROJECT_DOCUMENT_TYPES)[number];

function getString(value: FormDataEntryValue | null) {
  return typeof value === "string" ? value.trim() : "";
}

function isProjectDocumentType(
  value: string,
): value is ProjectDocumentType {
  return PROJECT_DOCUMENT_TYPES.includes(
    value as ProjectDocumentType,
  );
}

function redirectWithError(
  projectId: string,
  code: "validation" | "upload" | "update" | "delete",
): never {
  redirect(`/projeler/${projectId}/belgeler?error=${code}`);
}

async function requireProjectDocumentManager(
  projectId: string,
) {
  const currentUser = await requireAnyPermission(
    "association.projects.manageAll",
    "association.projects.manageAssigned",
  );

  if (!UUID_PATTERN.test(projectId)) {
    redirect("/projeler");
  }

  const canManageAll = hasPermission(
    currentUser.role,
    "association.projects.manageAll",
  );

  if (!canManageAll) {
    const accessResponse = await supabaseAdmin
      .from("project_members")
      .select("project_role")
      .eq("project_id", projectId)
      .eq("user_id", currentUser.id)
      .eq("is_active", true)
      .maybeSingle();

    if (
      accessResponse.error ||
      !accessResponse.data ||
      !["owner", "manager"].includes(
        accessResponse.data.project_role,
      )
    ) {
      redirect("/yetkisiz");
    }
  }

  return currentUser;
}

export async function uploadProjectDocument(
  formData: FormData,
) {
  const projectId = getString(formData.get("projectId"));
  const title = getString(formData.get("title"));
  const documentType = getString(
    formData.get("documentType"),
  );
  const fileValue = formData.get("file");
  const isIncludedInExport =
    formData.get("includeInExport") === "on";

  const currentUser =
    await requireProjectDocumentManager(projectId);

  if (
    !UUID_PATTERN.test(projectId) ||
    !title ||
    title.length > 180 ||
    !isProjectDocumentType(documentType) ||
    !(fileValue instanceof File)
  ) {
    redirectWithError(projectId, "validation");
  }

  const validatedDocument =
    await validateProjectDocument(fileValue);

  if (!validatedDocument) {
    redirectWithError(projectId, "validation");
  }

  const storagePath = [
    projectId,
    `${crypto.randomUUID()}-${validatedDocument.originalFileName}`,
  ].join("/");

  const uploadResponse = await supabaseAdmin.storage
    .from(PROJECT_DOCUMENT_BUCKET)
    .upload(storagePath, validatedDocument.bytes, {
      contentType: validatedDocument.contentType,
      cacheControl: "3600",
      upsert: false,
    });

  if (uploadResponse.error) {
    console.error("[Proje belgesi yüklenemedi]", {
      message: uploadResponse.error.message,
      name: uploadResponse.error.name,
    });

    redirectWithError(projectId, "upload");
  }

  const documentResponse = await supabaseAdmin
    .from("project_documents")
    .insert({
      project_id: projectId,
      document_type: documentType,
      title,
      original_file_name:
        validatedDocument.originalFileName,
      storage_path: storagePath,
      content_type: validatedDocument.contentType,
      file_size_bytes: validatedDocument.bytes.byteLength,
      is_included_in_export: isIncludedInExport,
      sort_order: 0,
      uploaded_by_user_id: currentUser.id,
    });

  if (documentResponse.error) {
    await supabaseAdmin.storage
      .from(PROJECT_DOCUMENT_BUCKET)
      .remove([storagePath]);

    console.error("[Proje belge kaydı oluşturulamadı]", {
      message: documentResponse.error.message,
      code: documentResponse.error.code,
    });

    redirectWithError(projectId, "upload");
  }

  await createAuditLog({
    actorUserId: currentUser.id,
    action: "association_project_document_uploaded",
    entityType: "project_document",
    entityId: projectId,
    summary: "Proje belgesi yüklendi.",
    metadata: {
      documentType,
      contentType: validatedDocument.contentType,
      fileSizeBytes: validatedDocument.bytes.byteLength,
      isIncludedInExport,
    },
  });

  redirect(
    `/projeler/${projectId}/belgeler?success=uploaded`,
  );
  
}
export async function updateProjectDocument(
  formData: FormData,
) {
  const projectId = getString(formData.get("projectId"));
  const documentId = getString(
    formData.get("documentId"),
  );
  const title = getString(formData.get("title"));
  const documentType = getString(
    formData.get("documentType"),
  );
  const isIncludedInExport =
    formData.get("includeInExport") === "on";

  const currentUser =
    await requireProjectDocumentManager(projectId);

  if (
    !UUID_PATTERN.test(projectId) ||
    !UUID_PATTERN.test(documentId) ||
    !title ||
    title.length > 180 ||
    !isProjectDocumentType(documentType)
  ) {
    redirectWithError(projectId, "validation");
  }

  const existingResponse = await supabaseAdmin
    .from("project_documents")
    .select("id")
    .eq("id", documentId)
    .eq("project_id", projectId)
    .maybeSingle();

  if (
    existingResponse.error ||
    !existingResponse.data
  ) {
    redirectWithError(projectId, "update");
  }

  const { error } = await supabaseAdmin
    .from("project_documents")
    .update({
      title,
      document_type: documentType,
      is_included_in_export: isIncludedInExport,
    })
    .eq("id", documentId)
    .eq("project_id", projectId);

  if (error) {
    console.error("[Proje belgesi güncellenemedi]", {
      message: error.message,
      code: error.code,
    });

    redirectWithError(projectId, "update");
  }

  await createAuditLog({
    actorUserId: currentUser.id,
    action: "association_project_document_updated",
    entityType: "project_document",
    entityId: documentId,
    summary: "Proje belgesi güncellendi.",
    metadata: {
      projectId,
      documentType,
      isIncludedInExport,
    },
  });

  redirect(
    `/projeler/${projectId}/belgeler?success=updated`,
  );
}

export async function deleteProjectDocument(
  formData: FormData,
) {
  const projectId = getString(formData.get("projectId"));
  const documentId = getString(
    formData.get("documentId"),
  );

  const currentUser =
    await requireProjectDocumentManager(projectId);

  if (
    !UUID_PATTERN.test(projectId) ||
    !UUID_PATTERN.test(documentId)
  ) {
    redirectWithError(projectId, "validation");
  }

  const documentResponse = await supabaseAdmin
    .from("project_documents")
    .select("id, storage_path")
    .eq("id", documentId)
    .eq("project_id", projectId)
    .maybeSingle();

  if (
    documentResponse.error ||
    !documentResponse.data
  ) {
    redirectWithError(projectId, "delete");
  }

  const storageResponse = await supabaseAdmin.storage
    .from(PROJECT_DOCUMENT_BUCKET)
    .remove([documentResponse.data.storage_path]);

  if (storageResponse.error) {
    console.error("[Proje belgesi Storage'dan silinemedi]", {
      message: storageResponse.error.message,
      name: storageResponse.error.name,
    });

    redirectWithError(projectId, "delete");
  }

  const { error } = await supabaseAdmin
    .from("project_documents")
    .delete()
    .eq("id", documentId)
    .eq("project_id", projectId);

  if (error) {
    console.error("[Proje belge kaydı silinemedi]", {
      message: error.message,
      code: error.code,
    });

    redirectWithError(projectId, "delete");
  }

  await createAuditLog({
    actorUserId: currentUser.id,
    action: "association_project_document_deleted",
    entityType: "project_document",
    entityId: documentId,
    summary: "Proje belgesi silindi.",
    metadata: {
      projectId,
    },
  });

  redirect(
    `/projeler/${projectId}/belgeler?success=deleted`,
  );
}