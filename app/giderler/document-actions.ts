"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createAuditLog } from "@/lib/audit";
import { requireAnyRole } from "@/lib/auth";
import {
  EXPENSE_DOCUMENT_BUCKET,
  getExpenseDetailUrl,
  getValidExpenseMonth,
} from "@/lib/finance/expense-documents";
import { supabaseAdmin } from "@/lib/supabase/admin";

type ExpenseDocumentForDeletion = {
  id: string;
  expense_id: string;
  storage_bucket: string;
  storage_path: string;
  content_type: string;
  size_bytes: number | string;
};

function revalidateExpenseDocumentPages(expenseId: string) {
  revalidatePath("/giderler");
  revalidatePath(`/giderler/${expenseId}`);
  revalidatePath("/finans-raporlari");
  revalidatePath("/islem-gecmisi");
}

function redirectWithDocumentError(
  expenseId: string,
  month: string | null,
  code: string
): never {
  redirect(
    getExpenseDetailUrl(expenseId, month, {
      type: "error",
      code,
    })
  );
}

export async function deleteExpenseDocument(formData: FormData) {
  const currentUser = await requireAnyRole("admin", "finance");

  const expenseIdValue = formData.get("expenseId");
  const documentIdValue = formData.get("documentId");

  const expenseId =
    typeof expenseIdValue === "string"
      ? expenseIdValue.trim()
      : "";
  const documentId =
    typeof documentIdValue === "string"
      ? documentIdValue.trim()
      : "";
  const month = getValidExpenseMonth(formData.get("month"));

  if (!expenseId || !documentId) {
    redirect("/giderler");
  }

  const { data: documentData, error: documentError } =
    await supabaseAdmin
      .from("expense_documents")
      .select(
        "id, expense_id, storage_bucket, storage_path, content_type, size_bytes"
      )
      .eq("id", documentId)
      .eq("expense_id", expenseId)
      .maybeSingle();

  const document =
    documentData as ExpenseDocumentForDeletion | null;

  if (documentError || !document) {
    console.error("[Silinecek gider belgesi alınamadı]", {
      code: documentError?.code,
      message: documentError?.message,
    });

    redirectWithDocumentError(
      expenseId,
      month,
      "document-not-found"
    );
  }

  if (document.storage_bucket !== EXPENSE_DOCUMENT_BUCKET) {
    console.error("[Gider belgesi bucket doğrulaması başarısız]", {
      expenseId,
      documentId,
    });

    redirectWithDocumentError(
      expenseId,
      month,
      "document-delete-failed"
    );
  }

  const { data: storedFile, error: downloadError } =
    await supabaseAdmin.storage
      .from(document.storage_bucket)
      .download(document.storage_path);

  if (downloadError || !storedFile) {
    console.error("[Silinecek gider belgesi indirilemedi]", {
      code: downloadError?.name,
      message: downloadError?.message,
    });

    redirectWithDocumentError(
      expenseId,
      month,
      "document-delete-failed"
    );
  }

  const backupBytes = new Uint8Array(
    await storedFile.arrayBuffer()
  );

  const { error: storageDeleteError } =
    await supabaseAdmin.storage
      .from(document.storage_bucket)
      .remove([document.storage_path]);

  if (storageDeleteError) {
    console.error("[Gider belgesi Storage üzerinden silinemedi]", {
      message: storageDeleteError.message,
    });

    redirectWithDocumentError(
      expenseId,
      month,
      "document-delete-failed"
    );
  }

  const { data: deletedDocument, error: metadataDeleteError } =
    await supabaseAdmin
      .from("expense_documents")
      .delete()
      .eq("id", document.id)
      .eq("expense_id", expenseId)
      .select("id")
      .maybeSingle();

  if (metadataDeleteError || !deletedDocument) {
    console.error("[Gider belgesi metadata kaydı silinemedi]", {
      code: metadataDeleteError?.code,
      message: metadataDeleteError?.message,
    });

    const { error: restoreError } = await supabaseAdmin.storage
      .from(document.storage_bucket)
      .upload(document.storage_path, backupBytes, {
        contentType: document.content_type,
        upsert: false,
      });

    if (restoreError) {
      console.error("[Gider belgesi silme telafisi başarısız]", {
        message: restoreError.message,
      });
    }

    redirectWithDocumentError(
      expenseId,
      month,
      "document-delete-failed"
    );
  }

  try {
    await createAuditLog({
      actorUserId: currentUser.id,
      action: "expense_document_deleted",
      entityType: "expense_document",
      entityId: document.id,
      summary: "Gider belgesi silindi.",
      metadata: {
        expense_id: expenseId,
        content_type: document.content_type,
        size_bytes: Number(document.size_bytes),
      },
    });
  } catch (auditError) {
    console.error(
      "[Gider belgesi silme audit kaydı oluşturulamadı]",
      auditError
    );
  }

  revalidateExpenseDocumentPages(expenseId);

  redirect(
    getExpenseDetailUrl(expenseId, month, {
      type: "success",
      code: "document-deleted",
    })
  );
}
