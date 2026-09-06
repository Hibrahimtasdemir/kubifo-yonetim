import { revalidatePath } from "next/cache";
import { NextRequest, NextResponse } from "next/server";
import { createAuditLog } from "@/lib/audit";
import { getCurrentAppUser } from "@/lib/auth";
import {
  EXPENSE_DOCUMENT_BUCKET,
  getExpenseDetailUrl,
  getValidExpenseMonth,
  validateExpenseDocument,
} from "@/lib/finance/expense-documents";
import { supabaseAdmin } from "@/lib/supabase/admin";

type ExpenseDocumentUploadRouteProps = {
  params: Promise<{
    id: string;
  }>;
};

function redirectToPath(request: NextRequest, path: string) {
  return NextResponse.redirect(
    new URL(path, request.url),
    303
  );
}

function redirectToExpense(
  request: NextRequest,
  expenseId: string,
  month: string | null,
  type: "success" | "error",
  code: string
) {
  return redirectToPath(
    request,
    getExpenseDetailUrl(expenseId, month, {
      type,
      code,
    })
  );
}

function hasSameOrigin(request: NextRequest) {
  const origin = request.headers.get("origin");

  return (
    typeof origin === "string" &&
    origin === request.nextUrl.origin
  );
}

export async function POST(
  request: NextRequest,
  { params }: ExpenseDocumentUploadRouteProps
) {
  const currentUser = await getCurrentAppUser();

  if (!currentUser) {
    return redirectToPath(request, "/giris");
  }

  if (!currentUser.isActive || currentUser.role === "pending") {
    return redirectToPath(request, "/beklemede");
  }

  if (!["admin", "finance"].includes(currentUser.role)) {
    return redirectToPath(request, "/yetkisiz");
  }

  const { id: expenseId } = await params;

  if (!hasSameOrigin(request)) {
    return redirectToExpense(
      request,
      expenseId,
      null,
      "error",
      "invalid-request"
    );
  }

  let formData: FormData;

  try {
    formData = await request.formData();
  } catch (formDataError) {
    console.error(
      "[Gider belgesi form verisi okunamadı]",
      formDataError
    );

    return redirectToExpense(
      request,
      expenseId,
      null,
      "error",
      "invalid-document"
    );
  }

  const month = getValidExpenseMonth(formData.get("month"));
  const fileValue = formData.get("document");

  if (!(fileValue instanceof File)) {
    return redirectToExpense(
      request,
      expenseId,
      month,
      "error",
      "invalid-document"
    );
  }

  const document = await validateExpenseDocument(fileValue);

  if (!document) {
    return redirectToExpense(
      request,
      expenseId,
      month,
      "error",
      "invalid-document"
    );
  }

  const { data: expense, error: expenseError } =
    await supabaseAdmin
      .from("expenses")
      .select("id")
      .eq("id", expenseId)
      .maybeSingle();

  if (expenseError || !expense) {
    console.error("[Belge yüklenecek gider bulunamadı]", {
      code: expenseError?.code,
      message: expenseError?.message,
    });

    return redirectToExpense(
      request,
      expenseId,
      month,
      "error",
      "expense-not-found"
    );
  }

  const documentId = crypto.randomUUID();
  const storagePath =
    `${expenseId}/${documentId}.${document.extension}`;

  const { error: uploadError } =
    await supabaseAdmin.storage
      .from(EXPENSE_DOCUMENT_BUCKET)
      .upload(storagePath, document.bytes, {
        contentType: document.contentType,
        cacheControl: "3600",
        upsert: false,
      });

  if (uploadError) {
    console.error("[Gider belgesi yüklenemedi]", {
      message: uploadError.message,
    });

    return redirectToExpense(
      request,
      expenseId,
      month,
      "error",
      "document-upload-failed"
    );
  }

  const { error: metadataError } = await supabaseAdmin
    .from("expense_documents")
    .insert({
      id: documentId,
      expense_id: expenseId,
      storage_bucket: EXPENSE_DOCUMENT_BUCKET,
      storage_path: storagePath,
      original_file_name: document.originalFileName,
      content_type: document.contentType,
      size_bytes: document.bytes.byteLength,
      uploaded_by_user_id: currentUser.id,
    });

  if (metadataError) {
    console.error("[Gider belgesi metadata kaydı oluşturulamadı]", {
      code: metadataError.code,
      message: metadataError.message,
    });

    const { error: cleanupError } =
      await supabaseAdmin.storage
        .from(EXPENSE_DOCUMENT_BUCKET)
        .remove([storagePath]);

    if (cleanupError) {
      console.error("[Başarısız belge yükleme temizlenemedi]", {
        message: cleanupError.message,
      });
    }

    return redirectToExpense(
      request,
      expenseId,
      month,
      "error",
      "document-metadata-failed"
    );
  }

  try {
    await createAuditLog({
      actorUserId: currentUser.id,
      action: "expense_document_uploaded",
      entityType: "expense_document",
      entityId: documentId,
      summary: "Gider belgesi yüklendi.",
      metadata: {
        expense_id: expenseId,
        content_type: document.contentType,
        size_bytes: document.bytes.byteLength,
      },
    });
  } catch (auditError) {
    console.error(
      "[Gider belgesi yükleme audit kaydı oluşturulamadı]",
      auditError
    );
  }

  revalidatePath("/giderler");
  revalidatePath(`/giderler/${expenseId}`);
  revalidatePath("/finans-raporlari");
  revalidatePath("/islem-gecmisi");

  return redirectToExpense(
    request,
    expenseId,
    month,
    "success",
    "document-uploaded"
  );
}
