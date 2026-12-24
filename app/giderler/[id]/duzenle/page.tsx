import Link from "next/link";
import { getLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { requireAnyRole } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { updateExpense } from "../../actions";
import PageHeader from "@/components/ui/PageHeader";
import SectionCard from "@/components/ui/SectionCard";
import StatusPill from "@/components/ui/StatusPill";
import FormDraftKeeper from "@/components/forms/FormDraftKeeper";

type Expense = {
  id: string;
  category_id: string;
  expense_date: string;
  amount: number | string;
  payment_method: "cash" | "manual_bank";
  payee_name: string;
  reference_number: string | null;
  note: string | null;
  status: "posted" | "cancelled";
  expense_categories: {
    name: string;
  } | null;
};

type ExpenseCategory = {
  id: string;
  name: string;
  description: string | null;
  is_active: boolean;
};

type EditExpensePageProps = {
  params: Promise<{
    id: string;
  }>;
  searchParams: Promise<{
    error?: string;
    month?: string;
  }>;
};

function isValidMonth(value: string | undefined): value is string {
  return (
    typeof value === "string" &&
    /^\d{4}-(0[1-9]|1[0-2])$/.test(value)
  );
}

function formatAmountForInput(amount: number | string) {
  const numberValue = Number(amount);

  return Number.isFinite(numberValue)
    ? numberValue.toFixed(2)
    : "";
}

export default async function EditExpensePage({
  params,
  searchParams,
}: EditExpensePageProps) {
  await requireAnyRole("admin", "finance");

  const locale = await getLocale();
  const isGerman = locale === "de";

  const { id } = await params;
  const { error: formError, month } = await searchParams;

  const returnMonth = isValidMonth(month) ? month : "";
  const detailUrl = returnMonth
    ? `/giderler/${id}?month=${returnMonth}`
    : `/giderler/${id}`;

  const [expenseResponse, categoriesResponse] = await Promise.all([
    supabaseAdmin
      .from("expenses")
      .select(
        "id, category_id, expense_date, amount, payment_method, payee_name, reference_number, note, status, expense_categories(name)"
      )
      .eq("id", id)
      .maybeSingle(),

    supabaseAdmin
      .from("expense_categories")
      .select("id, name, description, is_active")
      .order("is_active", { ascending: false })
      .order("sort_order")
      .order("name"),
  ]);

  if (expenseResponse.error) {
    console.error(
      "[Düzenlenecek gider alınamadı]",
      expenseResponse.error
    );
  }

  if (expenseResponse.error || !expenseResponse.data) {
    notFound();
  }

  if (categoriesResponse.error) {
    console.error(
      "[Gider düzenleme kategorileri alınamadı]",
      categoriesResponse.error
    );
  }

  const expense = expenseResponse.data as unknown as Expense;
  const allCategories =
    (categoriesResponse.data ?? []) as ExpenseCategory[];

  const categories = allCategories.filter(
    (category) =>
      category.is_active || category.id === expense.category_id
  );

  if (expense.status !== "posted") {
    return (
      <main className="min-h-screen bg-slate-100 p-4 text-slate-900 sm:p-6 md:p-10">
        <div className="mx-auto max-w-3xl">
          <PageHeader
            eyebrow={isGerman ? "AUSGABE BEARBEITEN" : "GİDER DÜZENLEME"}
            title={isGerman ? "Stornierte Ausgabe kann nicht bearbeitet werden" : "İptal edilmiş gider düzenlenemez"}
            description="Finansal geçmişin korunması için iptal edilmiş gider kayıtları salt okunur tutulur."
            actions={
              <Link
                href={detailUrl}
                className="inline-flex min-h-11 items-center justify-center rounded-xl border border-slate-200 bg-white px-5 py-3 text-sm font-bold text-slate-700 transition hover:bg-slate-50"
              >
                {isGerman ? "Zurück zu Ausgabendetails" : "Gider Detayına Dön"}
              </Link>
            }
          />

          <SectionCard
            eyebrow={isGerman ? "EINTRAGSSTATUS" : "KAYIT DURUMU"}
            title={expense.expense_categories?.name ?? (isGerman ? "Ausgabeneintrag" : "Gider kaydı")}
            description="Bu kayıt daha önce iptal edildiği için alanları değiştirilemez."
            actions={<StatusPill tone="danger">{isGerman ? "Storniert" : "İptal edildi"}</StatusPill>}
          >
            <p className="text-sm leading-6 text-slate-600">
              Yeni ve doğru bir gider gerekiyorsa ayrı bir gider kaydı
              oluşturulmalıdır.
            </p>
          </SectionCard>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-slate-100 p-4 text-slate-900 sm:p-6 md:p-10">
      <div className="mx-auto max-w-4xl">
        <PageHeader
          eyebrow={isGerman ? "FINANZVERWALTUNG" : "FİNANS YÖNETİMİ"}
          title={isGerman ? "Ausgabe bearbeiten" : "Gideri Düzenle"}
          description="Yanlış girilmiş tutar, tarih, kategori veya ödeme bilgilerini düzelt. Değişiklikler işlem geçmişinde eski ve yeni değerlerle saklanır."
          actions={
            <Link
              href={detailUrl}
              className="inline-flex min-h-11 items-center justify-center rounded-xl border border-slate-200 bg-white px-5 py-3 text-sm font-bold text-slate-700 transition hover:bg-slate-50"
            >
              Gider Detayına Dön
            </Link>
          }
        />

        {formError && (
          <div
            role="alert"
            className="mb-6 rounded-2xl border border-red-200 bg-red-50 p-4 text-red-800"
          >
            <p className="font-bold">{isGerman ? "Ausgabe konnte nicht aktualisiert werden." : "Gider güncellenemedi."}</p>
            <p className="mt-1 break-words text-sm leading-6">
              {formError}
            </p>
          </div>
        )}

        {categoriesResponse.error && (
          <div
            role="alert"
            className="mb-6 rounded-2xl border border-red-200 bg-red-50 p-4 text-red-800"
          >
            <p className="font-bold">{isGerman ? "Ausgabenkategorien konnten nicht geladen werden." : "Gider kategorileri alınamadı."}</p>
            <p className="mt-1 text-sm leading-6">
              Kategori verileri yüklenemediği için düzenleme işlemi
              tamamlanamaz.
            </p>
          </div>
        )}

        <SectionCard
          className="mb-6"
          eyebrow={isGerman ? "AKTUELLER EINTRAG" : "MEVCUT KAYIT"}
          title={expense.expense_categories?.name ?? (isGerman ? "Keine Kategorie angegeben" : "Kategori belirtilmemiş")}
          description={`${expense.payee_name} için kaydedilmiş geçerli gider.`}
          actions={<StatusPill tone="success">{isGerman ? "Gültig" : "Geçerli"}</StatusPill>}
        >
          <div className="rounded-2xl border border-blue-200 bg-blue-50 p-4 text-sm leading-6 text-blue-900">
            Tutar, tarih veya ödeme yöntemi değiştiğinde gider listesi,
            kasa/banka bakiyesi, finans raporu ve Excel çıktısı yeni değer
            üzerinden yeniden hesaplanır.
          </div>
        </SectionCard>

        <SectionCard
          eyebrow={isGerman ? "AUSGABENINFORMATIONEN" : "GİDER BİLGİLERİ"}
          title={isGerman ? "Änderungen speichern" : "Değişiklikleri kaydet"}
          description="Zorunlu alanları kontrol ederek gider kaydını güncelle."
        >
          <form action={updateExpense} className="space-y-6">
            <FormDraftKeeper hasError={Boolean(formError)} />
            <input type="hidden" name="expenseId" value={expense.id} />
            <input type="hidden" name="month" value={returnMonth} />

            <div className="grid gap-5 md:grid-cols-2">
              <div>
                <label
                  htmlFor="categoryId"
                  className="mb-2 block text-sm font-bold text-slate-700"
                >
                  {isGerman ? "Ausgabenkategorie *" : "Gider Kategorisi *"}
                </label>

                <select
                  id="categoryId"
                  name="categoryId"
                  required
                  defaultValue={expense.category_id}
                  disabled={Boolean(categoriesResponse.error)}
                  className="min-h-12 w-full rounded-xl border border-slate-300 bg-white px-4 py-3 outline-none transition focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10 disabled:cursor-not-allowed disabled:bg-slate-100"
                >
                  {categories.map((category) => (
                    <option key={category.id} value={category.id}>
                      {category.name}
                      {!category.is_active ? (isGerman ? " (Inaktive Kategorie)" : " (Pasif kategori)") : ""}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="expenseDate"
                  className="mb-2 block text-sm font-bold text-slate-700"
                >
                  {isGerman ? "Ausgabendatum *" : "Gider Tarihi *"}
                </label>

                <input
                  id="expenseDate"
                  name="expenseDate"
                  type="date"
                  required
                  defaultValue={expense.expense_date}
                  className="min-h-12 w-full rounded-xl border border-slate-300 bg-white px-4 py-3 outline-none transition focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10"
                />
              </div>

              <div>
                <label
                  htmlFor="amount"
                  className="mb-2 block text-sm font-bold text-slate-700"
                >
                  {isGerman ? "Betrag (€) *" : "Tutar (€) *"}
                </label>

                <input
                  id="amount"
                  name="amount"
                  type="number"
                  min="0.01"
                  step="0.01"
                  required
                  defaultValue={formatAmountForInput(expense.amount)}
                  className="min-h-12 w-full rounded-xl border border-slate-300 bg-white px-4 py-3 outline-none transition focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10"
                />
              </div>

              <div>
                <label
                  htmlFor="paymentMethod"
                  className="mb-2 block text-sm font-bold text-slate-700"
                >
                  {isGerman ? "Zahlungsmethode *" : "Ödeme Yöntemi *"}
                </label>

                <select
                  id="paymentMethod"
                  name="paymentMethod"
                  required
                  defaultValue={expense.payment_method}
                  className="min-h-12 w-full rounded-xl border border-slate-300 bg-white px-4 py-3 outline-none transition focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10"
                >
                  <option value="cash">{isGerman ? "Bar" : "Elden"}</option>
                  <option value="manual_bank">
                    {isGerman ? "Manuelle Bankzahlung" : "Manuel banka ödemesi"}
                  </option>
                </select>
              </div>

              <div className="md:col-span-2">
                <label
                  htmlFor="payeeName"
                  className="mb-2 block text-sm font-bold text-slate-700"
                >
                  {isGerman ? "Zahlungsempfänger / Organisation *" : "Ödeme Yapılan Kişi / Kurum *"}
                </label>

                <input
                  id="payeeName"
                  name="payeeName"
                  required
                  maxLength={200}
                  defaultValue={expense.payee_name}
                  className="min-h-12 w-full rounded-xl border border-slate-300 bg-white px-4 py-3 outline-none transition focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10"
                />
              </div>

              <div className="md:col-span-2">
                <label
                  htmlFor="referenceNumber"
                  className="mb-2 block text-sm font-bold text-slate-700"
                >
                  {isGerman ? "Rechnungs- / Belegnummer" : "Fatura / Makbuz Numarası"}
                </label>

                <input
                  id="referenceNumber"
                  name="referenceNumber"
                  maxLength={200}
                  defaultValue={expense.reference_number ?? ""}
                  className="min-h-12 w-full rounded-xl border border-slate-300 bg-white px-4 py-3 outline-none transition focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10"
                />
              </div>

              <div className="md:col-span-2">
                <label
                  htmlFor="note"
                  className="mb-2 block text-sm font-bold text-slate-700"
                >
                  {isGerman ? "Beschreibung / Notiz" : "Açıklama / Not"}
                </label>

                <textarea
                  id="note"
                  name="note"
                  rows={5}
                  maxLength={2000}
                  defaultValue={expense.note ?? ""}
                  className="w-full resize-y rounded-xl border border-slate-300 bg-white px-4 py-3 outline-none transition focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10"
                />
              </div>
            </div>

            <div className="rounded-2xl border border-blue-200 bg-blue-50 p-4 text-sm leading-6 text-blue-900">
              <p>
                {isGerman
                  ? "Belege werden getrennt von den Finanzfeldern in den Ausgabendetails verwaltet."
                  : "Gider belgeleri finans alanlarından ayrı olarak gider detayındaki özel arşivde yönetilir."}
              </p>

              <Link
                href={detailUrl}
                className="mt-2 inline-flex font-black text-blue-700 hover:underline"
              >
                {isGerman
                  ? "Belegarchiv öffnen"
                  : "Belge arşivini aç"}
              </Link>
            </div>

            <div className="flex flex-col-reverse gap-3 border-t border-slate-200 pt-6 sm:flex-row sm:justify-end">
              <Link
                href={detailUrl}
                className="inline-flex min-h-11 items-center justify-center rounded-xl border border-slate-200 bg-white px-5 py-3 text-center font-bold text-slate-700 transition hover:bg-slate-50"
              >
                {isGerman ? "Abbrechen" : "Vazgeç"}
              </Link>

              <button
                type="submit"
                disabled={Boolean(categoriesResponse.error)}
                className="inline-flex min-h-11 items-center justify-center rounded-xl bg-blue-600 px-6 py-3 font-bold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-slate-400"
              >
                {isGerman ? "Änderungen speichern" : "Değişiklikleri Kaydet"}
              </button>
            </div>
          </form>
        </SectionCard>
      </div>
    </main>
  );
}