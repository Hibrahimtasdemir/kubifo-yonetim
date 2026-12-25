import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { requirePermission } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";
import {
  createExpenseCategory,
  setExpenseCategoryStatus,
} from "./actions";
import ToastNotification from "@/components/ui/ToastNotification";

type ExpenseCategory = {
  id: string;
  name: string;
  description: string | null;
  sort_order: number;
  is_active: boolean;
};

type ExpenseCategoriesPageProps = {
  searchParams: Promise<{
    success?: string;
    error?: string;
  }>;
};

function getSuccessMessage(success: string | undefined, isGerman: boolean) {
  const messages: Record<string, string> = {
    "category-created": isGerman
      ? "Neue Ausgabenkategorie wurde erstellt."
      : "Yeni gider kategorisi oluşturuldu.",
    "category-updated": isGerman
      ? "Ausgabenkategorie wurde aktualisiert."
      : "Gider kategorisi güncellendi.",
    "category-activated": isGerman
      ? "Ausgabenkategorie wurde wieder aktiviert."
      : "Gider kategorisi yeniden aktif edildi.",
    "category-deactivated": isGerman
      ? "Ausgabenkategorie wurde deaktiviert."
      : "Gider kategorisi pasife alındı.",
  };

  return success ? messages[success] : null;
}

export default async function ExpenseCategoriesPage({
  searchParams,
}: ExpenseCategoriesPageProps) {
  const [tAudit, locale] = await Promise.all([
    getTranslations("FinalI18nAudit2"),
    getLocale(),
  ]);
  const isGerman = locale === "de";
  await requirePermission(
  "finance.expenseCategories.manage"
);

  const { success, error: formError } = await searchParams;

  const { data, error } = await supabaseAdmin
    .from("expense_categories")
    .select("id, name, description, sort_order, is_active")
    .order("is_active", { ascending: false })
    .order("sort_order")
    .order("name");

  if (error) {
    console.error("[Gider kategorileri alınamadı]", error);
  }

  const categories = (data ?? []) as ExpenseCategory[];

  const activeCategoryCount = categories.filter(
    (category) => category.is_active
  ).length;

  const passiveCategoryCount = categories.length - activeCategoryCount;
  const successMessage = getSuccessMessage(success, isGerman);

  return (
    <main className="min-h-screen bg-slate-100 p-6 text-slate-900 md:p-10">
      <div className="mx-auto max-w-6xl">
        <header className="mb-8 flex flex-col gap-5 rounded-3xl bg-white p-6 shadow-sm md:flex-row md:items-center md:justify-between">
          <div>
            <Link
              href="/giderler"
              className="text-sm font-semibold text-blue-600 hover:underline"
            >
              {isGerman ? "← Zurück zu Ausgaben" : "← Giderlere dön"}
            </Link>

            <p className="mt-5 text-sm font-bold tracking-widest text-red-700">
              {isGerman ? "FINANZVERWALTUNG" : "FİNANS YÖNETİMİ"}
            </p>

            <h1 className="mt-2 text-3xl font-bold">
              {isGerman ? "Ausgabenkategorien" : "Gider Kategorileri"}
            </h1>

            <p className="mt-2 max-w-3xl text-slate-500">
              {isGerman
                ? "Hier verwaltest du die Kategorien für Ausgabeneinträge. Bereits verwendete Kategorien werden nicht gelöscht, sondern bei Bedarf deaktiviert."
                : "Gider kayıtlarında kullanılacak kategori listesini buradan yönetebilirsin. Kullanılmış kategoriler silinmez; gerekirse pasife alınır."}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3 text-center">
            <div className="rounded-2xl bg-emerald-50 px-5 py-3 text-emerald-800">
              <p className="text-xs font-bold tracking-widest">{isGerman ? "AKTIV" : "AKTİF"}</p>
              <p className="mt-1 text-2xl font-black">
                {activeCategoryCount}
              </p>
            </div>

            <div className="rounded-2xl bg-slate-100 px-5 py-3 text-slate-700">
              <p className="text-xs font-bold tracking-widest">{isGerman ? "INAKTIV" : "PASİF"}</p>
              <p className="mt-1 text-2xl font-black">
                {passiveCategoryCount}
              </p>
            </div>
          </div>
        </header>

        {successMessage && (
          <ToastNotification
            type="success"
            title={successMessage}
          />
        )}

        {formError && (
          <ToastNotification
            type="error"
            title={isGerman ? "Vorgang konnte nicht abgeschlossen werden." : "İşlem tamamlanamadı."}
            description={formError}
          />
        )}

        {error && (
          <div className="mb-6 rounded-xl border border-red-200 bg-red-50 p-4 text-red-800">
            <p className="font-bold">{isGerman ? "Ausgabenkategorien konnten nicht geladen werden." : "Gider kategorileri alınamadı."}</p>
            <p className="mt-1 text-sm">
              {isGerman ? "Bitte prüfe die Fehlermeldung im VS-Code-Terminal." : "VS Code terminalindeki hata mesajını kontrol et."}
            </p>
          </div>
        )}

        <section className="mb-8 rounded-3xl bg-white p-6 shadow-sm">
          <div className="border-b border-slate-200 pb-6">
            <p className="text-sm font-bold tracking-widest text-violet-600">
              {isGerman ? "NEUE KATEGORIE" : "YENİ KATEGORİ"}
            </p>

            <h2 className="mt-2 text-2xl font-bold">
              {isGerman ? "Ausgabenkategorie hinzufügen" : "Gider kategorisi ekle"}
            </h2>
          </div>

          <form
            action={createExpenseCategory}
            className="mt-6 grid gap-5 md:grid-cols-2"
          >
            <div>
              <label
                htmlFor="name"
                className="mb-2 block text-sm font-bold"
              >
                {isGerman ? "Kategoriename *" : "Kategori Adı *"}
              </label>

              <input
                id="name"
                name="name"
                required
                maxLength={100}
                placeholder={tAudit("expenseCategories.namePlaceholder")}
                className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-violet-500"
              />
            </div>

            <div>
              <label
                htmlFor="sortOrder"
                className="mb-2 block text-sm font-bold"
              >
                {isGerman ? "Reihenfolge *" : "Sıralama *"}
              </label>

              <input
                id="sortOrder"
                name="sortOrder"
                type="number"
                min="0"
                max="9999"
                required
                defaultValue="100"
                className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-violet-500"
              />
            </div>

            <div className="md:col-span-2">
              <label
                htmlFor="description"
                className="mb-2 block text-sm font-bold"
              >
                {isGerman ? "Beschreibung" : "Açıklama"}
              </label>

              <textarea
                id="description"
                name="description"
                rows={3}
                maxLength={500}
                placeholder={tAudit("expenseCategories.descriptionPlaceholder")}
                className="w-full resize-y rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-violet-500"
              />
            </div>

            <div className="md:col-span-2 flex justify-end">
              <button
                type="submit"
                className="rounded-xl bg-violet-600 px-5 py-3 font-bold text-white transition hover:bg-violet-700"
              >
                {isGerman ? "Kategorie speichern" : "Kategoriyi Kaydet"}
              </button>
            </div>
          </form>
        </section>

        <section className="rounded-3xl bg-white p-6 shadow-sm">
          <div className="border-b border-slate-200 pb-6">
            <p className="text-sm font-bold tracking-widest text-red-700">
              {isGerman ? "KATEGORIELISTE" : "KATEGORİ LİSTESİ"}
            </p>

            <h2 className="mt-2 text-2xl font-bold">
              {isGerman ? "Alle Ausgabenkategorien" : "Tüm gider kategorileri"}
            </h2>
          </div>

          {categories.length > 0 ? (
            <div className="kubifo-card-table-shell mt-6 overflow-x-auto">
              <table className="kubifo-sticky-action kubifo-card-table min-w-[940px] w-full text-left">
                <thead className="border-b border-slate-200 text-sm text-slate-500">
                  <tr>
                    <th className="px-4 py-3 font-bold">{isGerman ? "Reihenfolge" : "Sıra"}</th>
                    <th className="px-4 py-3 font-bold">{isGerman ? "Kategorie" : "Kategori"}</th>
                    <th className="px-4 py-3 font-bold">{isGerman ? "Beschreibung" : "Açıklama"}</th>
                    <th className="px-4 py-3 font-bold">{isGerman ? "Status" : "Durum"}</th>
                    <th className="px-4 py-3 text-right font-bold">{isGerman ? "Aktion" : "İşlem"}</th>
                  </tr>
                </thead>

                <tbody>
                  {categories.map((category) => (
                    <tr
                      key={category.id}
                      className="border-b border-slate-100 last:border-0"
                    >
                      <td
                        data-label={isGerman ? "Reihenfolge" : "Sıra"}
                        className="px-4 py-4 font-semibold text-slate-600"
                      >
                        {category.sort_order}
                      </td>

                      <td data-card="title" className="px-4 py-4 font-bold text-slate-900">
                        {category.name}
                      </td>

                      <td
                        data-label={isGerman ? "Beschreibung" : "Açıklama"}
                        className="max-w-md px-4 py-4 text-sm text-slate-600"
                      >
                        {category.description ?? "—"}
                      </td>

                      <td
                        data-label={isGerman ? "Status" : "Durum"}
                        className="px-4 py-4"
                      >
                        {category.is_active ? (
                          <span className="rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold text-emerald-800">
                            {isGerman ? "Aktiv" : "Aktif"}
                          </span>
                        ) : (
                          <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold text-slate-600">
                            {isGerman ? "Inaktiv" : "Pasif"}
                          </span>
                        )}
                      </td>

                      <td data-card="action" className="px-4 py-4">
                        <div className="flex items-center justify-end gap-4">
                          <Link
                            href={`/giderler/kategoriler/${category.id}/duzenle`}
                            className="text-sm font-bold text-blue-600 hover:underline"
                          >
                            {isGerman ? "Bearbeiten" : "Düzenle"}
                          </Link>

                          <form action={setExpenseCategoryStatus}>
                            <input
                              type="hidden"
                              name="categoryId"
                              value={category.id}
                            />

                            <input
                              type="hidden"
                              name="nextIsActive"
                              value={category.is_active ? "false" : "true"}
                            />

                            <button
                              type="submit"
                              className={`text-sm font-bold hover:underline ${
                                category.is_active
                                  ? "text-red-700"
                                  : "text-emerald-700"
                              }`}
                            >
                              {category.is_active
                                ? isGerman
                                  ? "Deaktivieren"
                                  : "Pasife Al"
                                : isGerman
                                  ? "Reaktivieren"
                                  : "Yeniden Aktifleştir"}
                            </button>
                          </form>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="mt-6 rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-10 text-center text-slate-500">
              {isGerman ? "Noch keine Ausgabenkategorien vorhanden." : "Henüz gider kategorisi bulunmuyor."}
            </div>
          )}
        </section>
      </div>
    </main>
  );
}