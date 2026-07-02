import Link from "next/link";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { createGeneralPayment } from "./actions";
import GeneralPaymentFormFields from "@/components/GeneralPaymentFormFields";
type Student = {
  id: string;
  first_name: string;
  last_name: string;
};

type NewGeneralPaymentPageProps = {
  searchParams: Promise<{
    error?: string;
  }>;
};

export default async function NewGeneralPaymentPage({
  searchParams,
}: NewGeneralPaymentPageProps) {
  const { error: formError } = await searchParams;

  const { data, error } = await supabaseAdmin
    .from("students")
    .select("id, first_name, last_name")
    .eq("is_active", true)
    .order("last_name")
    .order("first_name");

  if (error) {
    console.error("[Genel ödeme formu öğrenci hatası]", error);
  }

  const students = (data ?? []) as Student[];
  const today = new Date().toISOString().slice(0, 10);

  return (
    <main className="min-h-screen bg-slate-100 p-6 text-slate-900 md:p-10">
      <div className="mx-auto max-w-4xl">
        <header className="mb-8 rounded-2xl bg-white p-6 shadow-sm">
          <Link
            href="/odemeler"
            className="text-sm font-semibold text-blue-600 hover:underline"
          >
            ← Ödemelere dön
          </Link>

          <p className="mt-5 text-sm font-bold tracking-widest text-blue-600">
            FİNANS YÖNETİMİ
          </p>

          <h1 className="mt-2 text-3xl font-bold">Yeni Ödeme Kaydet</h1>

          <p className="mt-2 text-slate-500">
            Kurs aidatı, Mitgliedschaft, bağış veya diğer tahsilatları
            buradan kaydedebilirsin.
          </p>
        </header>

        {formError && (
          <div className="mb-6 rounded-xl border border-red-200 bg-red-50 p-4 text-red-800">
            <p className="font-bold">Ödeme kaydedilemedi.</p>
            <p className="mt-1 text-sm">{formError}</p>
          </div>
        )}

        <form
  action={createGeneralPayment}
  className="rounded-2xl bg-white p-6 shadow-sm md:p-8"
>
  <GeneralPaymentFormFields
    students={students}
    today={today}
  />
</form>
          <section>
            <h2 className="text-xl font-bold">Ödeme Bilgileri</h2>

            <div className="mt-4 rounded-xl border border-blue-100 bg-blue-50 p-4 text-sm text-blue-900">
              <p className="font-bold">Kısa kullanım notu</p>

              <p className="mt-1 leading-6">
                Kurs aidatı için öğrenci ve aidat ayı zorunludur.
                Mitgliedschaft, bağış ve diğer ödemelerde ise ödeyen kişinin
                adı yeterlidir.
              </p>
            </div>

            <div className="mt-6 grid gap-5 md:grid-cols-2">
              <div>
                <label
                  htmlFor="paymentType"
                  className="mb-2 block text-sm font-semibold"
                >
                  Ödeme Türü *
                </label>

                <select
                  id="paymentType"
                  name="paymentType"
                  required
                  defaultValue="course_fee"
                  className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-blue-500"
                >
                  <option value="course_fee">Kurs Aidatı</option>
                  <option value="membership_fee">Mitgliedschaft</option>
                  <option value="donation">Spende / Bağış</option>
                  <option value="other">Diğer</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="paymentMethod"
                  className="mb-2 block text-sm font-semibold"
                >
                  Ödeme Yöntemi *
                </label>

                <select
                  id="paymentMethod"
                  name="paymentMethod"
                  required
                  defaultValue="cash"
                  className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-blue-500"
                >
                  <option value="cash">Elden</option>
                  <option value="manual_bank">Manuel Banka Ödemesi</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="studentId"
                  className="mb-2 block text-sm font-semibold"
                >
                  Öğrenci
                </label>

                <select
                  id="studentId"
                  name="studentId"
                  defaultValue=""
                  className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-blue-500"
                >
                  <option value="">Öğrenci seçmeden devam et</option>

                  {students.map((student) => (
                    <option key={student.id} value={student.id}>
                      {student.first_name} {student.last_name}
                    </option>
                  ))}
                </select>

                <p className="mt-2 text-xs text-slate-500">
                  Kurs aidatı için zorunludur.
                </p>
              </div>

              <div>
                <label
                  htmlFor="payerName"
                  className="mb-2 block text-sm font-semibold"
                >
                  Ödeyen Kişi
                </label>

                <input
                  id="payerName"
                  name="payerName"
                  type="text"
                  placeholder="Örn. Ahmet Yılmaz"
                  className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-blue-500"
                />

                <p className="mt-2 text-xs text-slate-500">
                  Mitgliedschaft, bağış ve diğer ödemeler için zorunludur.
                </p>
              </div>

              <div>
                <label
                  htmlFor="amount"
                  className="mb-2 block text-sm font-semibold"
                >
                  Tutar (€) *
                </label>

                <input
                  id="amount"
                  name="amount"
                  type="number"
                  min="0.01"
                  step="0.01"
                  required
                  placeholder="Örn. 50"
                  className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <label
                  htmlFor="paymentDate"
                  className="mb-2 block text-sm font-semibold"
                >
                  Ödeme Tarihi *
                </label>

                <input
                  id="paymentDate"
                  name="paymentDate"
                  type="date"
                  required
                  defaultValue={today}
                  className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <label
                  htmlFor="forMonth"
                  className="mb-2 block text-sm font-semibold"
                >
                  Aidat Ayı
                </label>

                <input
                  id="forMonth"
                  name="forMonth"
                  type="month"
                  className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-blue-500"
                />

                <p className="mt-2 text-xs text-slate-500">
                  Yalnızca kurs aidatı seçildiğinde gereklidir.
                </p>
              </div>
            </div>
          </section>

          <div className="my-8 border-t border-slate-200" />

          <section>
            <label
              htmlFor="note"
              className="mb-2 block text-sm font-semibold"
            >
              Not
            </label>

            <textarea
              id="note"
              name="note"
              rows={4}
              placeholder="Örn. 2026 yılı Mitgliedschaft ödemesi."
              className="w-full resize-none rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-blue-500"
            />
          </section>

          <div className="mt-8 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
            <Link
              href="/odemeler"
              className="rounded-xl border border-slate-200 px-5 py-3 text-center font-semibold text-slate-700 hover:bg-slate-50"
            >
              İptal
            </Link>

            <button
              type="submit"
              className="rounded-xl bg-blue-600 px-5 py-3 font-semibold text-white transition hover:bg-blue-700"
            >
              Ödemeyi Kaydet
            </button>
          </div>
        </form>
      </div>
    </main>
  );
}