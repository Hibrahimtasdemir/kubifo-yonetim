import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { requireAnyRole } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { createExpense } from "../actions";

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
    <main className="min-h-screen bg-slate-100 p-6 text-slate-900 md:p-10">
      <div className="mx-auto max-w-4xl">
        <header className="mb-8 rounded-2xl bg-white p-6 shadow-sm">
          <Link
            href="/giderler"
            className="text-sm font-semibold text-blue-600 hover:underline"
          >
            {isGerman ? "← Zurück zu Ausgaben" : "← Giderlere dön"}
          </Link>

          <p className="mt-5 text-sm font-bold tracking-widest text-[#264253]">
            {isGerman ? "FINANZVERWALTUNG" : "FİNANS YÖNETİMİ"}
          </p>

          <h1 className="mt-2 text-3xl font-bold">{isGerman ? "Neue Ausgabe erfassen" : "Yeni Gider Kaydet"}</h1>

          <p className="mt-2 text-slate-500">
            {isGerman ? "Ausgaben des Vereins mit Kategorie, Datum und Zahlungsinformationen erfassen." : "Dernek adına yapılan harcamayı kategori, tarih ve ödeme bilgileri ile kaydet."}
          </p>
        </header>

        {formError && (
          <div className="mb-6 rounded-xl border border-red-200 bg-red-50 p-4 text-red-800">
            <p className="font-bold">{isGerman ? "Ausgabe konnte nicht gespeichert werden." : "Gider kaydedilemedi."}</p>
            <p className="mt-1 text-sm">{formError}</p>
          </div>
        )}

        {categories.length === 0 ? (
          <div className="rounded-2xl border border-red-200 bg-white p-8 shadow-sm">
            <h2 className="text-xl font-bold text-red-700">
              {isGerman ? "Keine aktive Ausgabenkategorie gefunden" : "Aktif gider kategorisi bulunamadı"}
            </h2>

            <p className="mt-3 text-slate-600">
              {isGerman ? "Zuerst muss mindestens eine aktive Ausgabenkategorie vorhanden sein." : "Önce Supabase üzerinde en az bir aktif gider kategorisi oluşturulmalıdır."}
            </p>
          </div>
        ) : (
          <form
            action={createExpense}
            className="rounded-2xl bg-white p-6 shadow-sm md:p-8"
          >
            <section>
              <h2 className="text-xl font-bold">{isGerman ? "Ausgabeninformationen" : "Gider Bilgileri"}</h2>

              <div className="mt-6 grid gap-5 md:grid-cols-2">
                <div>
                  <label
                    htmlFor="categoryId"
                    className="mb-2 block text-sm font-semibold"
                  >
                    {isGerman ? "Ausgabenkategorie *" : "Gider Kategorisi *"}
                  </label>

                  <select
                    id="categoryId"
                    name="categoryId"
                    required
                    defaultValue=""
                    className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-blue-500"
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

                <div>
                  <label
                    htmlFor="expenseDate"
                    className="mb-2 block text-sm font-semibold"
                  >
                    {isGerman ? "Ausgabendatum *" : "Gider Tarihi *"}
                  </label>

                  <input
                    id="expenseDate"
                    name="expenseDate"
                    type="date"
                    required
                    defaultValue={today}
                    className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-blue-500"
                  />
                </div>

                <div>
                  <label
                    htmlFor="amount"
                    className="mb-2 block text-sm font-semibold"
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
                    className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-blue-500"
                  />
                </div>

                <div>
                  <label
                    htmlFor="paymentMethod"
                    className="mb-2 block text-sm font-semibold"
                  >
                    {isGerman ? "Zahlungsmethode *" : "Ödeme Yöntemi *"}
                  </label>

                  <select
                    id="paymentMethod"
                    name="paymentMethod"
                    required
                    defaultValue="cash"
                    className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-blue-500"
                  >
                    <option value="cash">{isGerman ? "Bar" : "Elden"}</option>
                    <option value="manual_bank">{tAudit4("expense.manualBank")}</option>
                  </select>
                </div>

                <div className="md:col-span-2">
                  <label
                    htmlFor="payeeName"
                    className="mb-2 block text-sm font-semibold"
                  >
                    {isGerman ? "Zahlungsempfänger / Organisation *" : "Ödeme Yapılan Kişi / Kurum *"}
                  </label>

                  <input
                    id="payeeName"
                    name="payeeName"
                    required
                    placeholder={isGerman ? "z. B. Stadtwerke Bonn, REWE, Hausverwaltung ..." : "Örn. Stadtwerke Bonn, REWE, Hausverwaltung ..."}
                    className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-blue-500"
                  />
                </div>

                <div className="md:col-span-2">
                  <label
                    htmlFor="referenceNumber"
                    className="mb-2 block text-sm font-semibold"
                  >
                    {isGerman ? "Rechnungs- / Belegnummer" : "Fatura / Makbuz Numarası"}
                  </label>

                  <input
                    id="referenceNumber"
                    name="referenceNumber"
                    placeholder={isGerman ? "z. B. RE-2026-0084" : "Örn. RE-2026-0084"}
                    className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-blue-500"
                  />
                </div>
              </div>
            </section>

            <div className="my-8 border-t border-slate-200" />

            <section>
              <label
                htmlFor="note"
                className="mb-2 block text-sm font-semibold"
              >
                {isGerman ? "Beschreibung / Notiz" : "Açıklama / Not"}
              </label>

              <textarea
                id="note"
                name="note"
                rows={4}
                placeholder={isGerman ? "z. B. Reinigungsmaterial für den Unterrichtsraum im Juli." : "Örn. Temmuz ayı sınıf temizlik malzemeleri."}
                className="w-full resize-none rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-blue-500"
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

              <button
                type="submit"
                className="rounded-xl bg-red-600 px-5 py-3 font-semibold text-white transition hover:bg-red-700"
              >
                {isGerman ? "Ausgabe speichern" : "Gideri Kaydet"}
              </button>
            </div>
          </form>
        )}
      </div>
    </main>
  );
}