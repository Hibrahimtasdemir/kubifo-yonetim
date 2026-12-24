import Link from "next/link";
import { getLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { requirePermission } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { updateExpenseCategory } from "../../actions";
import FormDraftKeeper from "@/components/forms/FormDraftKeeper";

type ExpenseCategory = {
  id: string;
  name: string;
  description: string | null;
  sort_order: number;
  is_active: boolean;
};

type EditExpenseCategoryPageProps = {
  params: Promise<{
    id: string;
  }>;
  searchParams: Promise<{
    error?: string;
  }>;
};

export default async function EditExpenseCategoryPage({
  params,
  searchParams,
}: EditExpenseCategoryPageProps) {
  await requirePermission("finance.expenseCategories.manage");
  const locale = await getLocale();
  const isGerman = locale === "de";

  const { id } = await params;
  const { error: formError } = await searchParams;

  const { data, error } = await supabaseAdmin
    .from("expense_categories")
    .select("id, name, description, sort_order, is_active")
    .eq("id", id)
    .maybeSingle();

  if (error || !data) {
    notFound();
  }

  const category = data as ExpenseCategory;

  return (
    <main className="min-h-screen bg-slate-100 p-6 text-slate-900 md:p-10">
      <div className="mx-auto max-w-3xl">
        <header className="mb-8 rounded-3xl bg-white p-6 shadow-sm">
          <Link
            href="/giderler/kategoriler"
            className="text-sm font-semibold text-blue-600 hover:underline"
          >
            {isGerman ? "← Zurück zu Ausgabenkategorien" : "← Gider kategorilerine dön"}
          </Link>

          <p className="mt-5 text-sm font-bold tracking-widest text-violet-600">
            {isGerman ? "AUSGABENKATEGORIE" : "GİDER KATEGORİSİ"}
          </p>

          <h1 className="mt-2 text-3xl font-bold">
            {isGerman ? "Kategorie bearbeiten" : "Kategoriyi düzenle"}
          </h1>

          <p className="mt-2 text-slate-500">
            {isGerman
              ? "Kategoriename, Beschreibung und Reihenfolge können geändert werden. Bestehende Ausgabeneinträge bleiben erhalten."
              : "Kategori adı, açıklaması ve sıralama değeri güncellenebilir. Geçmiş gider kayıtları korunur."}
          </p>
        </header>

        {formError && (
          <div className="mb-6 rounded-xl border border-red-200 bg-red-50 p-4 text-red-800">
            <p className="font-bold">{isGerman ? "Kategorie konnte nicht aktualisiert werden." : "Kategori güncellenemedi."}</p>
            <p className="mt-1 text-sm">{formError}</p>
          </div>
        )}

        <form
          action={updateExpenseCategory}
          className="rounded-3xl bg-white p-6 shadow-sm"
        >
          <FormDraftKeeper hasError={Boolean(formError)} />
          <input type="hidden" name="categoryId" value={category.id} />

          <div className="grid gap-5 md:grid-cols-2">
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
                defaultValue={category.name}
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
                defaultValue={category.sort_order}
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
                rows={4}
                maxLength={500}
                defaultValue={category.description ?? ""}
                className="w-full resize-y rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-violet-500"
              />
            </div>
          </div>

          <div className="mt-8 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
            <Link
              href="/giderler/kategoriler"
              className="rounded-xl border border-slate-200 px-5 py-3 text-center font-semibold text-slate-700 transition hover:bg-slate-50"
            >
              {isGerman ? "Abbrechen" : "Vazgeç"}
            </Link>

            <button
              type="submit"
              className="rounded-xl bg-violet-600 px-5 py-3 font-bold text-white transition hover:bg-violet-700"
            >
              {isGerman ? "Änderungen speichern" : "Değişiklikleri Kaydet"}
            </button>
          </div>
        </form>
      </div>
    </main>
  );
}