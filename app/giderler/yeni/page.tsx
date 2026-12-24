import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { requireAnyRole } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";
import LocalizedDateInput from "@/components/ui/LocalizedDateInput";
import PageHeader from "@/components/ui/PageHeader";
import SectionCard from "@/components/ui/SectionCard";
import StatusPill from "@/components/ui/StatusPill";
import SubmitButton from "@/components/ui/SubmitButton";
import { createExpense } from "../actions";
import FormDraftKeeper from "@/components/forms/FormDraftKeeper";

type ExpenseCategory = {
  id: string;
  name: string;
  description: string | null;
};

type NewExpensePageProps = {
  searchParams: Promise<{
    error?: string;
  }>;
};

function getTodayInBerlin() {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Berlin",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());

  const year = parts.find((part) => part.type === "year")?.value;
  const month = parts.find((part) => part.type === "month")?.value;
  const day = parts.find((part) => part.type === "day")?.value;

  return `${year}-${month}-${day}`;
}

export default async function NewExpensePage({
  searchParams,
}: NewExpensePageProps) {
  const tAudit4 = await getTranslations("FinalI18nAudit4");
  await requireAnyRole("admin", "finance");

  const locale = await getLocale();
  const isGerman = locale === "de";

  const { error: formError } = await searchParams;

  const { data, error } = await supabaseAdmin
    .from("expense_categories")
    .select("id, name, description")
    .eq("is_active", true)
    .order("sort_order")
    .order("name");

  if (error) {
    console.error("[Gider kategorileri alınamadı]", error);
  }

  const categories = (data ?? []) as ExpenseCategory[];
  const today = getTodayInBerlin();

  return (
    <main className="min-h-screen bg-transparent p-4 text-slate-900 sm:p-6 lg:p-10">
      <div className="mx-auto max-w-5xl">
        <PageHeader
          eyebrow={isGerman ? "FINANZVERWALTUNG" : "FİNANS YÖNETİMİ"}
          title={isGerman ? "Neue Ausgabe erfassen" : "Yeni Gider Kaydet"}
          description={
            isGerman
              ? "Vereinsausgaben strukturiert mit Kategorie, Datum und Zahlungsinformationen dokumentieren."
              : "Dernek adına yapılan harcamayı kategori, tarih ve ödeme bilgileriyle düzenli biçimde kaydet."
          }
          actions={
            <>
              <Link
                href="/giderler"
                className="inline-flex h-11 items-center justify-center rounded-xl border border-slate-200 bg-white px-5 text-sm font-black text-slate-700 shadow-sm transition hover:border-slate-300 hover:bg-slate-50"
              >
                {isGerman ? "Zurück zu Ausgaben" : "Giderlere Dön"}
              </Link>
              <Link
                href="/giderler/kategoriler"
                className="inline-flex h-11 items-center justify-center rounded-xl border border-[#264253]/15 bg-[#edf4f7] px-5 text-sm font-black text-[#264253] transition hover:bg-[#dfecef]"
              >
                {isGerman ? "Kategorien verwalten" : "Kategorileri Yönet"}
              </Link>
            </>
          }
        />

        {formError && (
          <div role="alert" aria-live="polite" className="mb-6 rounded-2xl border border-red-200 bg-red-50 p-4 text-red-900 shadow-sm">
            <p className="font-bold">{isGerman ? "Ausgabe konnte nicht gespeichert werden." : "Gider kaydedilemedi."}</p>
            <p className="mt-1 text-sm">{formError}</p>
          </div>
        )}

        {categories.length === 0 ? (
          <SectionCard
            eyebrow={isGerman ? "NEUE AUSGABE" : "YENİ GİDER"}
            title={
              isGerman
                ? "Keine aktive Ausgabenkategorie vorhanden"
                : "Aktif gider kategorisi bulunmuyor"
            }
            description={
              isGerman
                ? "Lege zuerst mindestens eine aktive Kategorie an, damit Ausgaben eindeutig zugeordnet werden können."
                : "Giderleri doğru sınıflandırabilmek için önce en az bir aktif kategori oluştur."
            }
          >
            <Link
              href="/giderler/kategoriler"
              className="inline-flex h-11 items-center justify-center rounded-xl bg-gradient-to-r from-[#264253] to-[#31596f] px-5 text-sm font-black text-white shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
            >
              {isGerman ? "Kategorien öffnen" : "Kategorileri Aç"}
            </Link>
          </SectionCard>
        ) : (
          <form action={createExpense}>
            <FormDraftKeeper hasError={Boolean(formError)} />
            <SectionCard
              eyebrow={isGerman ? "NEUE AUSGABE" : "YENİ GİDER"}
              title={isGerman ? "Ausgabeninformationen" : "Gider Bilgileri"}
              description={
                isGerman
                  ? "Pflichtfelder sind mit einem Stern gekennzeichnet. Belege können direkt nach dem Speichern ergänzt werden."
                  : "Zorunlu alanlar yıldızla işaretlidir. Belgeyi kayıttan hemen sonra ekleyebilirsin."
              }
              actions={
                <StatusPill tone="info">
                  {categories.length}{" "}
                  {isGerman ? "aktive Kategorien" : "aktif kategori"}
                </StatusPill>
              }
            >
              <section aria-labelledby="expense-primary-heading">
                <p className="text-xs font-black tracking-[0.16em] text-[#264253]">
                  {isGerman ? "1. SCHRITT" : "1. ADIM"}
                </p>
                <h3
                  id="expense-primary-heading"
                  className="mt-2 text-xl font-black text-slate-950"
                >
                  {isGerman ? "Betrag und Zuordnung" : "Tutar ve sınıflandırma"}
                </h3>

              <div className="mt-6 grid gap-5 md:grid-cols-2">
                <div>
                  <label
                    htmlFor="categoryId"
                    className="mb-2 block text-sm font-bold text-slate-800"
                  >
                    {isGerman ? "Ausgabenkategorie *" : "Gider Kategorisi *"}
                  </label>

                  <select
                    id="categoryId"
                    name="categoryId"
                    required
                    defaultValue=""
                    className="min-h-12 w-full rounded-xl border border-slate-300 bg-white/95 px-4 py-3 text-slate-950 shadow-sm outline-none transition placeholder:text-slate-500 focus:border-[#264253] focus:ring-4 focus:ring-[#264253]/10"
                  >
                    <option value="" disabled>
                      {isGerman ? "Kategorie auswählen" : "Kategori seçiniz"}
                    </option>

                    {categories.map((category) => (
                      <option key={category.id} value={category.id}>
                        {category.name}
                      </option>
                    ))}
                  </select>
                </div>

                <LocalizedDateInput
                  id="expenseDate"
                  name="expenseDate"
                  label={isGerman ? "Ausgabendatum" : "Gider Tarihi"}
                  locale={locale}
                  required
                  defaultValue={today}
                  description={
                    isGerman
                      ? "Datum, an dem die Ausgabe tatsächlich entstanden ist."
                      : "Giderin fiilen gerçekleştiği tarihi gir."
                  }
                />

                <div>
                  <label
                    htmlFor="amount"
                    className="mb-2 block text-sm font-bold text-slate-800"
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
                    placeholder={isGerman ? "z. B. 125,50" : "Örn. 125,50"}
                    className="min-h-12 w-full rounded-xl border border-slate-300 bg-white/95 px-4 py-3 text-slate-950 shadow-sm outline-none transition placeholder:text-slate-500 focus:border-[#264253] focus:ring-4 focus:ring-[#264253]/10"
                  />
                </div>

                <div>
                  <label
                    htmlFor="paymentMethod"
                    className="mb-2 block text-sm font-bold text-slate-800"
                  >
                    {isGerman ? "Zahlungsmethode *" : "Ödeme Yöntemi *"}
                  </label>

                  <select
                    id="paymentMethod"
                    name="paymentMethod"
                    required
                    defaultValue="cash"
                    className="min-h-12 w-full rounded-xl border border-slate-300 bg-white/95 px-4 py-3 text-slate-950 shadow-sm outline-none transition placeholder:text-slate-500 focus:border-[#264253] focus:ring-4 focus:ring-[#264253]/10"
                  >
                    <option value="cash">{isGerman ? "Bar" : "Elden"}</option>
                    <option value="manual_bank">{tAudit4("expense.manualBank")}</option>
                  </select>
                </div>

                <div className="md:col-span-2">
                  <label
                    htmlFor="payeeName"
                    className="mb-2 block text-sm font-bold text-slate-800"
                  >
                    {isGerman ? "Zahlungsempfänger / Organisation *" : "Ödeme Yapılan Kişi / Kurum *"}
                  </label>

                  <input
                    id="payeeName"
                    name="payeeName"
                    required
                    placeholder={isGerman ? "z. B. Stadtwerke Bonn, REWE, Hausverwaltung ..." : "Örn. Stadtwerke Bonn, REWE, Hausverwaltung ..."}
                    className="min-h-12 w-full rounded-xl border border-slate-300 bg-white/95 px-4 py-3 text-slate-950 shadow-sm outline-none transition placeholder:text-slate-500 focus:border-[#264253] focus:ring-4 focus:ring-[#264253]/10"
                  />
                </div>

                <div className="md:col-span-2">
                  <label
                    htmlFor="referenceNumber"
                    className="mb-2 block text-sm font-bold text-slate-800"
                  >
                    {isGerman ? "Rechnungs- / Belegnummer" : "Fatura / Makbuz Numarası"}
                  </label>

                  <input
                    id="referenceNumber"
                    name="referenceNumber"
                    placeholder={isGerman ? "z. B. RE-2026-0084" : "Örn. RE-2026-0084"}
                    className="min-h-12 w-full rounded-xl border border-slate-300 bg-white/95 px-4 py-3 text-slate-950 shadow-sm outline-none transition placeholder:text-slate-500 focus:border-[#264253] focus:ring-4 focus:ring-[#264253]/10"
                  />
                </div>
              </div>
            </section>

            <div className="my-8 border-t border-slate-200" />

            <section aria-labelledby="expense-note-heading">
              <p className="text-xs font-black tracking-[0.16em] text-[#264253]">
                {isGerman ? "2. SCHRITT" : "2. ADIM"}
              </p>
              <h3
                id="expense-note-heading"
                className="mt-2 text-xl font-black text-slate-950"
              >
                {isGerman ? "Beschreibung und Beleg" : "Açıklama ve belge"}
              </h3>

              <label
                htmlFor="note"
                className="mt-6 mb-2 block text-sm font-bold text-slate-800"
              
              >
                {isGerman ? "Beschreibung / Notiz" : "Açıklama / Not"}
              </label>

              <textarea
                id="note"
                name="note"
                rows={4}
                maxLength={1000}
                placeholder={isGerman ? "z. B. Reinigungsmaterial für den Unterrichtsraum im Juli." : "Örn. Temmuz ayı sınıf temizlik malzemeleri."}
                className="min-h-12 w-full resize-y rounded-xl border border-slate-300 bg-white/95 px-4 py-3 text-slate-950 shadow-sm outline-none transition placeholder:text-slate-500 focus:border-[#264253] focus:ring-4 focus:ring-[#264253]/10"
              />
            </section>

            <div className="mt-8 rounded-2xl border border-blue-200 bg-blue-50 p-4 text-sm leading-6 text-blue-900">
              {isGerman
                ? "PDF-, JPG- oder PNG-Belege können nach dem Speichern in den Ausgabendetails sicher hinzugefügt werden."
                : "PDF, JPG veya PNG belgesini gideri kaydettikten sonra gider detayındaki özel belge arşivine güvenle ekleyebilirsin."}
            </div>

            <div className="mt-8 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
              <Link
                href="/giderler"
                className="rounded-xl border border-slate-200 px-5 py-3 text-center font-semibold text-slate-700 transition hover:bg-slate-50"
              >
                {isGerman ? "Abbrechen" : "İptal"}
              </Link>

              <SubmitButton
                pendingText={
                  isGerman
                    ? "Ausgabe wird gespeichert..."
                    : "Gider kaydediliyor..."
                }
              >
                {isGerman ? "Ausgabe speichern" : "Gideri Kaydet"}
              </SubmitButton>
            </div>
            </SectionCard>
          </form>
        )}
      </div>
    </main>
  );
}