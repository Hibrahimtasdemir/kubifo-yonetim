import Link from "next/link";
import { getLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { deleteExpenseDocument } from "../document-actions";
import { requireAnyRole } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";
import PageHeader from "@/components/ui/PageHeader";
import StatCard from "@/components/ui/StatCard";
import SectionCard from "@/components/ui/SectionCard";
import StatusPill from "@/components/ui/StatusPill";
import SubmitButton from "@/components/ui/SubmitButton";
import ToastNotification from "@/components/ui/ToastNotification";

type Expense = {
  id: string;
  expense_date: string;
  amount: number | string;
  payment_method: string;
  payee_name: string;
  reference_number: string | null;
  note: string | null;
  status: "posted" | "cancelled";
  created_at: string;
  created_by_user_id: string | null;
  cancelled_at: string | null;
  cancelled_by_user_id: string | null;
  cancellation_reason: string | null;
  expense_categories: {
    name: string;
    description: string | null;
  } | null;
};

type ExpenseDocument = {
  id: string;
  original_file_name: string;
  content_type: string;
  size_bytes: number | string;
  created_at: string;
  uploaded_by_user_id: string | null;
};

type UserProfile = {
  id: string;
  full_name: string | null;
};

type ExpenseDetailPageProps = {
  params: Promise<{
    id: string;
  }>;
  searchParams: Promise<{
    month?: string;
    success?: string;
    error?: string;
  }>;
};

function isValidMonth(value: string | undefined): value is string {
  return (
    typeof value === "string" &&
    /^\d{4}-(0[1-9]|1[0-2])$/.test(value)
  );
}

function formatDate(value: string | null, locale: string) {
  if (!value) {
    return "—";
  }

  return new Intl.DateTimeFormat(locale === "de" ? "de-DE" : "tr-TR", {
    dateStyle: "long",
  }).format(new Date(`${value}T12:00:00`));
}

function formatDateTime(value: string | null, locale: string) {
  if (!value) {
    return "—";
  }

  return new Intl.DateTimeFormat(locale === "de" ? "de-DE" : "tr-TR", {
    timeZone: "Europe/Berlin",
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

function toNumber(value: number | string | null | undefined) {
  const numberValue = Number(value ?? 0);

  return Number.isFinite(numberValue) ? numberValue : 0;
}

function toCents(value: number | string | null | undefined) {
  return Math.round(toNumber(value) * 100);
}

function fromCents(value: number) {
  return value / 100;
}

function formatEuro(amount: number | string) {
  const normalizedAmount = fromCents(toCents(amount));

  return new Intl.NumberFormat("de-DE", {
    style: "currency",
    currency: "EUR",
  }).format(normalizedAmount);
}

function formatFileSize(size: number | string, isGerman: boolean) {
  const bytes = Number(size);

  if (!Number.isFinite(bytes) || bytes < 0) {
    return "—";
  }

  const isMegabyte = bytes >= 1024 * 1024;
  const amount = isMegabyte
    ? bytes / (1024 * 1024)
    : bytes / 1024;

  return `${new Intl.NumberFormat(
    isGerman ? "de-DE" : "tr-TR",
    {
      maximumFractionDigits: isMegabyte ? 1 : 0,
    }
  ).format(amount)} ${isMegabyte ? "MB" : "KB"}`;
}

function documentTypeLabel(contentType: string) {
  const labels: Record<string, string> = {
    "application/pdf": "PDF",
    "image/jpeg": "JPG",
    "image/png": "PNG",
  };

  return labels[contentType] ?? "Dosya";
}

function getDocumentToast(
  success: string | undefined,
  error: string | undefined,
  isGerman: boolean
) {
  const successMessages: Record<string, string> = {
    "document-uploaded": isGerman
      ? "Beleg wurde sicher hochgeladen."
      : "Gider belgesi güvenle yüklendi.",
    "document-deleted": isGerman
      ? "Beleg wurde gelöscht."
      : "Gider belgesi silindi.",
  };

  const errorMessages: Record<string, string> = {
    "invalid-request": isGerman
      ? "Die Anfrage konnte nicht bestätigt werden."
      : "İstek güvenlik doğrulamasından geçemedi.",
    "invalid-document": isGerman
      ? "Nur gültige PDF-, JPG- oder PNG-Dateien bis 4 MB sind erlaubt."
      : "Yalnızca en fazla 4 MB boyutunda geçerli PDF, JPG veya PNG dosyaları kabul edilir.",
    "expense-not-found": isGerman
      ? "Der Ausgabeneintrag wurde nicht gefunden."
      : "Belgenin bağlanacağı gider kaydı bulunamadı.",
    "document-upload-failed": isGerman
      ? "Der Beleg konnte nicht hochgeladen werden."
      : "Gider belgesi yüklenemedi.",
    "document-metadata-failed": isGerman
      ? "Der Beleg konnte nicht vollständig archiviert werden."
      : "Gider belgesi arşiv kaydı tamamlanamadı.",
    "document-not-found": isGerman
      ? "Der ausgewählte Beleg wurde nicht gefunden."
      : "Seçilen gider belgesi bulunamadı.",
    "document-delete-failed": isGerman
      ? "Der Beleg konnte nicht gelöscht werden."
      : "Gider belgesi silinemedi.",
  };

  if (success && successMessages[success]) {
    return {
      type: "success" as const,
      title: successMessages[success],
    };
  }

  if (error && errorMessages[error]) {
    return {
      type: "error" as const,
      title: errorMessages[error],
    };
  }

  return null;
}

function paymentMethodLabel(paymentMethod: string, isGerman: boolean) {
  const labels: Record<string, string> = {
    cash: isGerman ? "Barzahlung" : "Elden ödeme",
    manual_bank: isGerman ? "Manuelle Bankzahlung" : "Manuel banka ödemesi",
  };

  return labels[paymentMethod] ?? paymentMethod;
}

function getUserName(
  userId: string | null,
  userNameById: Map<string, string>,
  isGerman: boolean
) {
  if (!userId) {
    return isGerman ? "Systemeintrag / unbekannt" : "Sistem kaydı / bilinmiyor";
  }

  return userNameById.get(userId) ?? (isGerman ? "Benutzerinformation nicht gefunden" : "Kullanıcı bilgisi bulunamadı");
}

export default async function ExpenseDetailPage({
  params,
  searchParams,
}: ExpenseDetailPageProps) {
  await requireAnyRole("admin", "finance");

  const locale = await getLocale();
  const isGerman = locale === "de";

  const { id } = await params;
  const {
    month,
    success,
    error: documentOutcomeError,
  } = await searchParams;

  const returnUrl = isValidMonth(month)
    ? `/giderler?month=${month}`
    : "/giderler";

  const { data: expenseData, error: expenseError } = await supabaseAdmin
    .from("expenses")
    .select(
      "id, expense_date, amount, payment_method, payee_name, reference_number, note, status, created_at, created_by_user_id, cancelled_at, cancelled_by_user_id, cancellation_reason, expense_categories(name, description)"
    )
    .eq("id", id)
    .maybeSingle();

  if (expenseError || !expenseData) {
    notFound();
  }

  const expense = expenseData as unknown as Expense;

  const {
    data: expenseDocumentData,
    error: expenseDocumentError,
  } = await supabaseAdmin
    .from("expense_documents")
    .select(
      "id, original_file_name, content_type, size_bytes, created_at, uploaded_by_user_id"
    )
    .eq("expense_id", expense.id)
    .order("created_at", { ascending: false });

  if (expenseDocumentError) {
    console.error("[Gider belgeleri alınamadı]", {
      code: expenseDocumentError.code,
      message: expenseDocumentError.message,
    });
  }

  const expenseDocuments =
    (expenseDocumentData ?? []) as ExpenseDocument[];

  const userIds = Array.from(
    new Set(
      [
        expense.created_by_user_id,
        expense.cancelled_by_user_id,
        ...expenseDocuments.map(
          (document) => document.uploaded_by_user_id
        ),
      ].filter((userId): userId is string => Boolean(userId))
    )
  );

  const { data: userProfileData, error: userProfileError } =
    userIds.length > 0
      ? await supabaseAdmin
          .from("user_profiles")
          .select("id, full_name")
          .in("id", userIds)
      : { data: [], error: null };

  if (userProfileError) {
    console.error("[Gider detay kullanıcı bilgileri alınamadı]", userProfileError);
  }

  const userProfiles = (userProfileData ?? []) as UserProfile[];

  const userNameById = new Map<string, string>();

  userProfiles.forEach((userProfile) => {
    const name = userProfile.full_name?.trim();

    if (name) {
      userNameById.set(userProfile.id, name);
    }
  });

  const isCancelled = expense.status === "cancelled";
  const documentToast = getDocumentToast(
    success,
    documentOutcomeError,
    isGerman
  );

  return (
    <main className="min-h-screen overflow-x-clip bg-slate-100 p-4 text-slate-900 sm:p-6 md:p-10">
      <div className="mx-auto max-w-6xl">
        {documentToast && (
          <ToastNotification
            type={documentToast.type}
            title={documentToast.title}
          />
        )}

        <PageHeader
          eyebrow={isGerman ? "AUSGABENDETAILS" : "GİDER DETAYI"}
          title={
            <div className="flex min-w-0 flex-wrap items-center gap-3">
              <span className="min-w-0 break-words">
                {expense.expense_categories?.name ?? (isGerman ? "Keine Kategorie angegeben" : "Kategori belirtilmemiş")}
              </span>

              <StatusPill
                tone={isCancelled ? "danger" : "success"}
              >
                {isCancelled ? (isGerman ? "Storniert" : "İptal edildi") : (isGerman ? "Gültig" : "Geçerli")}
              </StatusPill>
            </div>
          }
          description={`${expense.payee_name} için kaydedilen gider hareketi.`}
          actions={
            <>
              <Link
                href={returnUrl}
                className="inline-flex min-h-11 items-center justify-center rounded-xl border border-slate-200 bg-white px-4 py-2 text-center text-sm font-bold text-slate-700 transition hover:bg-slate-50"
              >
                {isGerman ? "Zurück zu Ausgaben" : "Giderlere Dön"}
              </Link>

              {!isCancelled && (
                <Link
                  href={`/giderler/${expense.id}/duzenle${
                    isValidMonth(month) ? `?month=${month}` : ""
                  }`}
                  className="inline-flex min-h-11 items-center justify-center rounded-xl border border-violet-200 bg-violet-50 px-4 py-2 text-center text-sm font-bold text-violet-700 transition hover:bg-violet-100"
                >
                  {isGerman ? "Ausgabe bearbeiten" : "Gideri Düzenle"}
                </Link>
              )}

              {!isCancelled && (
                <Link
                  href={`/giderler/${expense.id}/iptal${
                    isValidMonth(month) ? `?month=${month}` : ""
                  }`}
                  className="inline-flex min-h-11 items-center justify-center rounded-xl border border-red-200 bg-red-50 px-4 py-2 text-center text-sm font-bold text-red-700 transition hover:bg-red-100"
                >
                  {isGerman ? "Ausgabe stornieren" : "Gideri İptal Et"}
                </Link>
              )}
            </>
          }
        />

        <section className="mb-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            title={isGerman ? "BETRAG" : "TUTAR"}
            value={formatEuro(expense.amount)}
            description={
              isCancelled
                ? "İptal edildiği için finans toplamlarına dahil değil"
                : "Geçerli gider tutarı"
            }
            tone={isCancelled ? "slate" : "red"}
          />

          <StatCard
            title={isGerman ? "AUSGABENDATUM" : "GİDER TARİHİ"}
            value={formatDate(expense.expense_date, locale)}
            description="Giderin gerçekleştiği tarih"
            tone="blue"
          />

          <StatCard
            title={isGerman ? "ZAHLUNGSMETHODE" : "ÖDEME YÖNTEMİ"}
            value={paymentMethodLabel(expense.payment_method, isGerman)}
            description="Kasa veya banka hareketinin kaynağı"
            tone={expense.payment_method === "cash" ? "amber" : "brand"}
          />

          <StatCard
            title={isGerman ? "EINTRAGSSTATUS" : "KAYIT DURUMU"}
            value={isCancelled ? "İptal edildi" : "Geçerli"}
            description={
              isCancelled
                ? "Kayıt geçmişi korunur, toplamlar dışında tutulur"
                : "Finans hesaplamalarına dahil edilir"
            }
            tone={isCancelled ? "red" : "emerald"}
          />
        </section>

        <div className="grid gap-6">
          <SectionCard
            eyebrow={isGerman ? "AUSGABENINFORMATIONEN" : "GİDER BİLGİLERİ"}
            title={isGerman ? "Eintragsdetails" : "Kayıt detayları"}
            description="Giderin kategori, alıcı, belge ve açıklama bilgileri."
          >
            <dl className="grid gap-4 sm:grid-cols-2">
              <div className="min-w-0 rounded-2xl border border-slate-200 bg-slate-50 p-4">
                <dt className="text-xs font-black tracking-[0.12em] text-slate-500">
                  {isGerman ? "KATEGORIE" : "KATEGORİ"}
                </dt>
                <dd className="mt-2 break-words font-bold text-slate-900">
                  {expense.expense_categories?.name ?? (isGerman ? "Keine Kategorie" : "Kategori yok")}
                </dd>
              </div>

              <div className="min-w-0 rounded-2xl border border-slate-200 bg-slate-50 p-4">
                <dt className="text-xs font-black tracking-[0.12em] text-slate-500">
                  {isGerman ? "ZAHLUNGSMETHODE" : "ÖDEME YÖNTEMİ"}
                </dt>
                <dd className="mt-2 font-bold text-slate-900">
                  {paymentMethodLabel(expense.payment_method, isGerman)}
                </dd>
              </div>

              <div className="min-w-0 rounded-2xl border border-slate-200 bg-slate-50 p-4">
                <dt className="text-xs font-black tracking-[0.12em] text-slate-500">
                  {isGerman ? "ZAHLUNGSEMPFÄNGER / ORGANISATION" : "ÖDEME YAPILAN KİŞİ / KURUM"}
                </dt>
                <dd className="mt-2 break-words font-bold text-slate-900">
                  {expense.payee_name}
                </dd>
              </div>

              <div className="min-w-0 rounded-2xl border border-slate-200 bg-slate-50 p-4">
                <dt className="text-xs font-black tracking-[0.12em] text-slate-500">
                  {isGerman ? "RECHNUNGS- / BELEGNUMMER" : "FATURA / MAKBUZ NUMARASI"}
                </dt>
                <dd className="mt-2 break-all font-mono font-bold text-slate-900">
                  {expense.reference_number ?? (isGerman ? "Nicht angegeben" : "Belirtilmemiş")}
                </dd>
              </div>
            </dl>

            <div className="mt-5 rounded-2xl border border-slate-200 bg-white p-5">
              <p className="text-xs font-black tracking-[0.12em] text-slate-500">
                {isGerman ? "BESCHREIBUNG / NOTIZ" : "AÇIKLAMA / NOT"}
              </p>

              <p className="mt-3 whitespace-pre-wrap break-words text-sm leading-7 text-slate-700">
                {expense.note ?? (isGerman ? "Für diese Ausgabe wurde keine zusätzliche Beschreibung eingetragen." : "Bu gider için ek açıklama girilmemiş.")}
              </p>
            </div>

            {expense.expense_categories?.description && (
              <div className="mt-5 rounded-2xl border border-violet-200 bg-violet-50 p-5">
                <p className="text-xs font-black tracking-[0.12em] text-violet-700">
                  {isGerman ? "KATEGORIEBESCHREIBUNG" : "KATEGORİ AÇIKLAMASI"}
                </p>

                <p className="mt-2 break-words text-sm leading-6 text-violet-900">
                  {expense.expense_categories.description}
                </p>
              </div>
            )}

            <div className="mt-6 border-t border-slate-200 pt-6">
              <p className="text-xs font-black tracking-[0.14em] text-slate-500">
                {isGerman ? "EINTRAGSINFORMATIONEN" : "KAYIT BİLGİSİ"}
              </p>

              <h3 className="mt-2 text-lg font-black text-slate-900">
                {isGerman ? "Vorgangsverlauf" : "İşlem geçmişi"}
              </h3>

              <dl className="mt-4 grid gap-4 sm:grid-cols-2">
                <div className="rounded-2xl bg-slate-50 p-4">
                  <dt className="text-xs font-black tracking-[0.12em] text-slate-500">
                    {isGerman ? "ERFASSUNGSDATUM" : "KAYIT TARİHİ"}
                  </dt>
                  <dd className="mt-2 break-words text-sm font-bold text-slate-800">
                    {formatDateTime(expense.created_at, locale)}
                  </dd>
                </div>

                <div className="rounded-2xl bg-slate-50 p-4">
                  <dt className="text-xs font-black tracking-[0.12em] text-slate-500">
                    {isGerman ? "ERSTELLT VON" : "KAYDI OLUŞTURAN"}
                  </dt>
                  <dd className="mt-2 break-words text-sm font-bold text-slate-800">
                    {getUserName(
                      expense.created_by_user_id,
                      userNameById,
                      isGerman
                    )}
                  </dd>
                </div>
              </dl>
            </div>
          </SectionCard>

          {isCancelled && (
            <SectionCard
              eyebrow={isGerman ? "STORNOINFORMATION" : "İPTAL BİLGİSİ"}
              title={isGerman ? "Stornierte Ausgabe" : "İptal edilen gider"}
              className="border-amber-200 bg-amber-50"
            >
              <dl className="grid gap-4">
                <div className="rounded-2xl bg-white/70 p-4">
                  <dt className="text-xs font-black tracking-[0.12em] text-amber-700">
                    {isGerman ? "STORNODATUM" : "İPTAL TARİHİ"}
                  </dt>
                  <dd className="mt-2 text-sm font-bold text-amber-950">
                    {formatDateTime(expense.cancelled_at, locale)}
                  </dd>
                </div>

                <div className="rounded-2xl bg-white/70 p-4">
                  <dt className="text-xs font-black tracking-[0.12em] text-amber-700">
                    {isGerman ? "STORNIERT VON" : "İPTAL EDEN"}
                  </dt>
                  <dd className="mt-2 break-words text-sm font-bold text-amber-950">
                    {getUserName(
                      expense.cancelled_by_user_id,
                      userNameById,
                      isGerman
                    )}
                  </dd>
                </div>

                <div className="rounded-2xl bg-white/70 p-4">
                  <dt className="text-xs font-black tracking-[0.12em] text-amber-700">
                    {isGerman ? "STORNIERUNGSGRUND" : "İPTAL NEDENİ"}
                  </dt>
                  <dd className="mt-2 whitespace-pre-wrap break-words text-sm leading-6 text-amber-950">
                    {expense.cancellation_reason ??
                      (isGerman ? "Kein Stornierungsgrund angegeben." : "İptal nedeni belirtilmemiş.")}
                  </dd>
                </div>
              </dl>
            </SectionCard>
          )}
        </div>

        <SectionCard
          className="mt-6"
          eyebrow={isGerman ? "BELEGARCHIV" : "BELGE ARŞİVİ"}
          title={isGerman ? "Ausgabenbelege" : "Gider makbuzları ve belgeleri"}
          description={
            isGerman
              ? "Private PDF-, JPG- und PNG-Dateien. Direkter Zugriff ist nur für Verwaltung und Finanzen möglich."
              : "PDF, JPG ve PNG belgeleri özel alanda saklanır. Doğrudan erişim yalnızca admin ve finans kullanıcılarına açıktır."
          }
          actions={
            <StatusPill
              tone={expenseDocuments.length > 0 ? "success" : "warning"}
            >
              {expenseDocuments.length > 0
                ? isGerman
                  ? `${expenseDocuments.length} Datei(en)`
                  : `${expenseDocuments.length} belge`
                : isGerman
                  ? "Beleg fehlt"
                  : "Belge eksik"}
            </StatusPill>
          }
        >
          {expenseDocumentError && (
            <div
              role="alert"
              className="mb-5 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm font-semibold text-red-800"
            >
              {isGerman
                ? "Das Belegarchiv konnte nicht geladen werden."
                : "Gider belge arşivi yüklenemedi."}
            </div>
          )}

          <form
            action={`/giderler/${expense.id}/belgeler`}
            method="post"
            encType="multipart/form-data"
            className="rounded-2xl border border-slate-200 bg-slate-50 p-4 sm:p-5"
          >
            <input
              type="hidden"
              name="month"
              value={isValidMonth(month) ? month : ""}
            />

            <div className="min-w-0">
              <label
                htmlFor="document"
                className="block text-sm font-black text-slate-700"
              >
                {isGerman ? "Beleg auswählen" : "Belge seç"}
              </label>

              <div className="mt-2 grid min-w-0 gap-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
                <input
                  id="document"
                  name="document"
                  type="file"
                  accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
                  required
                  className="block min-h-12 w-full min-w-0 rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 file:mr-3 file:rounded-lg file:border-0 file:bg-slate-100 file:px-3 file:py-2 file:font-bold file:text-slate-700"
                />

                <button
                  type="submit"
                  className="inline-flex min-h-12 w-full items-center justify-center rounded-xl bg-[#264253] px-5 py-3 text-sm font-black text-white transition hover:bg-[#1b3140] sm:w-auto sm:min-w-40"
                >
                  {isGerman ? "Beleg hochladen" : "Belgeyi Yükle"}
                </button>
              </div>

              <p className="mt-2 text-xs leading-5 text-slate-500">
                {isGerman
                  ? "Erlaubt: PDF, JPG oder PNG · maximal 4 MB."
                  : "İzin verilen: PDF, JPG veya PNG · en fazla 4 MB."}
              </p>
            </div>
          </form>

          {expenseDocuments.length > 0 ? (
            <div className="mt-5 grid min-w-0 gap-3">
              {expenseDocuments.map((document) => (
                <article
                  key={document.id}
                  className="grid min-w-0 gap-4 rounded-2xl border border-slate-200 bg-white p-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center"
                >
                  <div className="min-w-0">
                    <div className="flex min-w-0 flex-wrap items-center gap-2">
                      <StatusPill tone="info">
                        {documentTypeLabel(document.content_type)}
                      </StatusPill>

                      <p className="min-w-0 break-all font-black text-slate-900">
                        {document.original_file_name}
                      </p>
                    </div>

                    <p className="mt-2 break-words text-xs leading-5 text-slate-500">
                      {formatFileSize(document.size_bytes, isGerman)}
                      {" · "}
                      {formatDateTime(document.created_at, locale)}
                      {" · "}
                      {getUserName(
                        document.uploaded_by_user_id,
                        userNameById,
                        isGerman
                      )}
                    </p>
                  </div>

                  <div className="grid gap-2 sm:grid-cols-2">
                    <Link
                      href={`/giderler/${expense.id}/belgeler/${document.id}`}
                      className="inline-flex min-h-11 items-center justify-center rounded-xl border border-blue-200 bg-blue-50 px-4 py-2 text-center text-sm font-bold text-blue-700 transition hover:bg-blue-100"
                    >
                      {isGerman ? "Herunterladen" : "İndir"}
                    </Link>

                    <form action={deleteExpenseDocument}>
                      <input
                        type="hidden"
                        name="expenseId"
                        value={expense.id}
                      />
                      <input
                        type="hidden"
                        name="documentId"
                        value={document.id}
                      />
                      <input
                        type="hidden"
                        name="month"
                        value={isValidMonth(month) ? month : ""}
                      />

                      <SubmitButton
                        variant="danger"
                        pendingText={
                          isGerman ? "Wird gelöscht..." : "Siliniyor..."
                        }
                        className="w-full"
                      >
                        {isGerman ? "Löschen" : "Sil"}
                      </SubmitButton>
                    </form>
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <div className="mt-5 rounded-2xl border border-dashed border-amber-300 bg-amber-50 p-5 text-sm leading-6 text-amber-900">
              {isGerman
                ? "Für diese Ausgabe wurde noch kein digitaler Beleg archiviert."
                : "Bu gider için henüz dijital belge arşivlenmedi."}
            </div>
          )}
        </SectionCard>
      </div>
    </main>
  );
}