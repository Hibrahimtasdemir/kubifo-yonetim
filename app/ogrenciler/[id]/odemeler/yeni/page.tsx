import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAnyRole } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { createStudentPayment } from "./actions";

type Student = {
  id: string;
  first_name: string;
  last_name: string;
  is_active: boolean;
};

type NewPaymentPageProps = {
  params: Promise<{
    id: string;
  }>;
  searchParams: Promise<{
    error?: string;
  }>;
};

export default async function NewPaymentPage({
  params,
  searchParams,
}: NewPaymentPageProps) {
  await requireAnyRole("admin", "finance");

  const { id } = await params;
  const { error: formError } = await searchParams;

  const { data, error } = await supabaseAdmin
    .from("students")
    .select("id, first_name, last_name, is_active")
    .eq("id", id)
    .maybeSingle();

  if (error || !data) {
    notFound();
  }

  const student = data as Student;
  const today = new Date().toISOString().slice(0, 10);

  if (!student.is_active) {
    return (
      <main className="min-h-screen bg-slate-100 p-6 text-slate-900 md:p-10">
        <div className="mx-auto max-w-3xl">
          <header className="rounded-2xl bg-white p-6 shadow-sm">
            <Link
              href={`/ogrenciler/${student.id}`}
              className="text-sm font-semibold text-blue-600 hover:underline"
            >
              ← Öğrenci detayına dön
            </Link>

            <p className="mt-5 text-sm font-bold tracking-widest text-amber-700">
              PASİF ÖĞRENCİ
            </p>

            <h1 className="mt-2 text-3xl font-bold">
              Yeni ödeme kaydı oluşturulamaz
            </h1>

            <p className="mt-3 text-slate-600">
              <span className="font-semibold">
                {student.first_name} {student.last_name}
              </span>{" "}
              şu anda pasif durumda. Geçmiş ödeme ve makbuz kayıtları
              korunur; ancak yeni ödeme eklemek için önce öğrenciyi yeniden
              aktif etmelisin.
            </p>

            <div className="mt-6 flex flex-col gap-3 sm:flex-row">
              <Link
                href={`/ogrenciler/${student.id}`}
                className="rounded-xl bg-[#264253] px-5 py-3 text-center font-semibold text-white transition hover:bg-[#1b3140]"
              >
                Öğrenci Detayına Dön
              </Link>

              <Link
                href="/ogrenciler"
                className="rounded-xl border border-slate-200 px-5 py-3 text-center font-semibold text-slate-700 transition hover:bg-slate-50"
              >
                Öğrenci Listesine Git
              </Link>
            </div>
          </header>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-slate-100 p-6 text-slate-900 md:p-10">
      <div className="mx-auto max-w-4xl">
        <header className="mb-8 rounded-2xl bg-white p-6 shadow-sm">
          <Link
            href={`/ogrenciler/${student.id}`}
            className="text-sm font-semibold text-blue-600 hover:underline"
          >
            ← Öğrenci detayına dön
          </Link>

          <p className="mt-5 text-sm font-bold tracking-widest text-blue-600">
            ÖDEME KAYDI
          </p>

          <h1 className="mt-2 text-3xl font-bold">Yeni Ödeme Ekle</h1>

          <p className="mt-2 text-slate-500">
            Öğrenci:{" "}
            <span className="font-semibold text-slate-700">
              {student.first_name} {student.last_name}
            </span>
          </p>
        </header>

        {formError && (
          <div className="mb-6 rounded-xl border border-red-200 bg-red-50 p-4 text-red-800">
            <p className="font-bold">Ödeme kaydedilemedi.</p>
            <p className="mt-1 text-sm">{formError}</p>
          </div>
        )}

        <form
          action={createStudentPayment}
          className="rounded-2xl bg-white p-6 shadow-sm md:p-8"
        >
          <input type="hidden" name="studentId" value={student.id} />

          <section>
            <h2 className="text-xl font-bold">Ödeme Bilgileri</h2>

            <p className="mt-1 text-sm text-slate-500">
              Banka verisi uygulamaya aktarılmaz. Manuel banka ödemesi,
              yetkili kişinin bankada gördüğü ödemeyi sisteme elle girmesi
              anlamına gelir.
            </p>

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
                  placeholder="Örn. 40"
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
                  Kurs aidatı seçildiyse zorunludur. Örneğin Temmuz 2026.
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
              placeholder="Örn. Temmuz aidatı elden teslim alındı."
              className="w-full resize-none rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-blue-500"
            />
          </section>

          <div className="mt-8 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
            <Link
              href={`/ogrenciler/${student.id}`}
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