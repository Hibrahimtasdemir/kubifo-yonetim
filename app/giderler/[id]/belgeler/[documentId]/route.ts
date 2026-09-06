import { NextRequest, NextResponse } from "next/server";
import { getCurrentAppUser } from "@/lib/auth";
import { EXPENSE_DOCUMENT_BUCKET } from "@/lib/finance/expense-documents";
import { supabaseAdmin } from "@/lib/supabase/admin";

type ExpenseDocumentDownloadRouteProps = {
  params: Promise<{
    id: string;
    documentId: string;
  }>;
};

type ExpenseDocumentDownloadRow = {
  id: string;
  expense_id: string;
  storage_bucket: string;
  storage_path: string;
  original_file_name: string;
  content_type: string;
};

function redirectToPath(request: NextRequest, path: string) {
  return NextResponse.redirect(
    new URL(path, request.url),
    303
  );
}

function getSafeAsciiFileName(fileName: string) {
  const safeName = fileName
    .normalize("NFKD")
    .replace(/[^\x20-\x7e]/g, "_")
    .replace(/["\\]/g, "_")
    .trim();

  return safeName || "gider-belgesi";
}

function encodeRfc5987Value(value: string) {
  return encodeURIComponent(value).replace(
    /['()*]/g,
    (character) =>
      `%${character
        .charCodeAt(0)
        .toString(16)
        .toUpperCase()}`
  );
}

export async function GET(
  request: NextRequest,
  { params }: ExpenseDocumentDownloadRouteProps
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

  const { id: expenseId, documentId } = await params;

  const { data: documentData, error: documentError } =
    await supabaseAdmin
      .from("expense_documents")
      .select(
        "id, expense_id, storage_bucket, storage_path, original_file_name, content_type"
      )
      .eq("id", documentId)
      .eq("expense_id", expenseId)
      .maybeSingle();

  const document =
    documentData as ExpenseDocumentDownloadRow | null;

  if (
    documentError ||
    !document ||
    document.storage_bucket !== EXPENSE_DOCUMENT_BUCKET
  ) {
    console.error("[İndirilecek gider belgesi bulunamadı]", {
      code: documentError?.code,
      message: documentError?.message,
      expenseId,
      documentId,
    });

    return new Response("Belge bulunamadı.", {
      status: 404,
    });
  }

  const { data: storedFile, error: downloadError } =
    await supabaseAdmin.storage
      .from(document.storage_bucket)
      .download(document.storage_path);

  if (downloadError || !storedFile) {
    console.error("[Gider belgesi indirilemedi]", {
      message: downloadError?.message,
      expenseId,
      documentId,
    });

    return new Response("Belge indirilemedi.", {
      status: 502,
    });
  }

  const fileBytes = await storedFile.arrayBuffer();
  const asciiFileName = getSafeAsciiFileName(
    document.original_file_name
  );
  const encodedFileName = encodeRfc5987Value(
    document.original_file_name
  );

  return new Response(fileBytes, {
    status: 200,
    headers: {
      "Cache-Control": "private, no-store, max-age=0",
      "Content-Disposition":
        `attachment; filename="${asciiFileName}"; filename*=UTF-8''${encodedFileName}`,
      "Content-Length": String(fileBytes.byteLength),
      "Content-Type": document.content_type,
      "X-Content-Type-Options": "nosniff",
    },
  });
}
