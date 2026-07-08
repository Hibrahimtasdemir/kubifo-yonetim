import Link from "next/link";
import { requireAnyRole } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";
import {
  createExpenseCategory,
  setExpenseCategoryStatus,
} from "./actions";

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

function getSuccessMessage(success?: string) {
  const messages: Record<string, string> = {
    "category-created": "Yeni gider kategorisi oluşturuldu.",
    "category-updated": "Gider kategorisi güncellendi.",
    "category-activated": "Gider kategorisi yeniden aktif edildi.",
    "category-deactivated": "Gider kategorisi pasife alındı.",
  };

  return success ? messages[success] : null;
}

export default async function ExpenseCategoriesPage({
  searchParams,
}: ExpenseCategoriesPageProps) {
  await requireAnyRole("admin");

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
  const successMessage = getSuccessMessage(success);

  return (
    <main className="min-h-screen bg-slate-100 p-6 text-slate-900 md:p-10">
      <div className="mx-auto max-w-6xl">
        <header className="mb-8 flex flex-col gap-5 rounded-3xl bg-white p-6 shadow-sm md:flex-row md:items-center md:justify-between">
          <div>
            <Link
              href="/giderler"
              className="text-sm font-semibold text-blue-600 hover:underline"
            >
              ← Giderlere dön
            </Link>

            <p className="mt-5 text-sm font-bold tracking-widest text-red-700">
              FİNANS YÖNETİMİ
            </p>

            <h1 className="mt-2 text-3xl font-bold">
              Gider Kategorileri
            </h1>

            <p className="mt-2 max-w-3xl text-slate-500">
              Gider kayıtlarında kullanılacak kategori listesini buradan
              yönetebilirsin. Kullanılmış kategoriler silinmez; gerekirse
              pasife alınır.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3 text-center">
            <div className="rounded-2xl bg-emerald-50 px-5 py-3 text-emerald-800">
              <p className="text-xs font-bold tracking-widest">AKTİF</p>
              <p className="mt-1 text-2xl font-black">
                {activeCategoryCount}
              </p>
            </div>

            <div className="rounded-2xl bg-slate-100 px-5 py-3 text-slate-700">
              <p className="text-xs font-bold tracking-widest">PASİF</p>
              <p className="mt-1 text-2xl font-black">
                {passiveCategoryCount}
              </p>
            </div>
          </div>
        </header>

        {successMessage && (
          <div className="mb-6 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-emerald-800">
            <p className="font-bold">{successMessage}</p>
          </div>
        )}

        {formError && (
          <div className="mb-6 rounded-xl border border-red-200 bg-red-50 p-4 text-red-800">
            <p className="font-bold">İşlem tamamlanamadı.</p>
            <p className="mt-1 text-sm">{formError}</p>
          </div>
        )}

        {error && (
          <div className="mb-6 rounded-xl border border-red-200 bg-red-50 p-4 text-red-800">
            <p className="font-bold">Gider kategorileri alınamadı.</p>
            <p className="mt-1 text-sm">
              VS Code terminalindeki hata mesajını kontrol et.
            </p>
          </div>
        )}

        <section className="mb-8 rounded-3xl bg-white p-6 shadow-sm">
          <div className="border-b border-slate-200 pb-6">
            <p className="text-sm font-bold tracking-widest text-violet-600">
              YENİ KATEGORİ
            </p>

            <h2 className="mt-2 text-2xl font-bold">
              Gider kategorisi ekle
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
                Kategori Adı *
              </label>

              <input
                id="name"
                name="name"
                required
                maxLength={100}
                placeholder="Örn. Vergi ve Resmî Harçlar"
                className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-violet-500"
              />
            </div>

            <div>
              <label
                htmlFor="sortOrder"
                className="mb-2 block text-sm font-bold"
              >
                Sıralama *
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
                Açıklama
              </label>

              <textarea
                id="description"
                name="description"
                rows={3}
                placeholder="Bu kategoriye hangi tür giderler girilmeli?"
                className="w-full resize-y rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-violet-500"
              />
            </div>

            <div className="md:col-span-2 flex justify-end">
              <button
                type="submit"
                className="rounded-xl bg-violet-600 px-5 py-3 font-bold text-white transition hover:bg-violet-700"
              >
                Kategoriyi Kaydet
              </button>
            </div>
          </form>
        </section>

        <section className="rounded-3xl bg-white p-6 shadow-sm">
          <div className="border-b border-slate-200 pb-6">
            <p className="text-sm font-bold tracking-widest text-red-700">
              KATEGORİ LİSTESİ
            </p>

            <h2 className="mt-2 text-2xl font-bold">
              Tüm gider kategorileri
            </h2>
          </div>

          {categories.length > 0 ? (
            <div className="mt-6 overflow-x-auto">
              <table className="min-w-[940px] w-full text-left">
                <thead className="border-b border-slate-200 text-sm text-slate-500">
                  <tr>
                    <th className="px-4 py-3 font-bold">Sıra</th>
                    <th className="px-4 py-3 font-bold">Kategori</th>
                    <th className="px-4 py-3 font-bold">Açıklama</th>
                    <th className="px-4 py-3 font-bold">Durum</th>
                    <th className="px-4 py-3 text-right font-bold">İşlem</th>
                  </tr>
                </thead>

                <tbody>
                  {categories.map((category) => (
                    <tr
                      key={category.id}
                      className="border-b border-slate-100 last:border-0"
                    >
                      <td className="px-4 py-4 font-semibold text-slate-600">
                        {category.sort_order}
                      </td>

                      <td className="px-4 py-4 font-bold text-slate-900">
                        {category.name}
                      </td>

                      <td className="max-w-md px-4 py-4 text-sm text-slate-600">
                        {category.description ?? "—"}
                      </td>

                      <td className="px-4 py-4">
                        {category.is_active ? (
                          <span className="rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold text-emerald-800">
                            Aktif
                          </span>
                        ) : (
                          <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold text-slate-600">
                            Pasif
                          </span>
                        )}
                      </td>

                      <td className="px-4 py-4">
                        <div className="flex items-center justify-end gap-4">
                          <Link
                            href={`/giderler/kategoriler/${category.id}/duzenle`}
                            className="text-sm font-bold text-blue-600 hover:underline"
                          >
                            Düzenle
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
                                ? "Pasife Al"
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
              Henüz gider kategorisi bulunmuyor.
            </div>
          )}
        </section>
      </div>
    </main>
  );
}