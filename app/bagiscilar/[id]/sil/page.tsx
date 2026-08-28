import Link from "next/link";
import { getLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { requireAnyRole } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { deleteDonor } from "../../actions";

type DeleteDonorPageProps = {
  params: Promise<{
    id: string;
  }>;
  searchParams: Promise<{
    error?: string;
  }>;
};

type Donor = {
  id: string;
  donor_type: "person" | "organization";
  display_name: string;
  contact_person_name: string | null;
  phone: string | null;
  email: string | null;
  is_active: boolean;
};

function donorTypeLabel(type: Donor["donor_type"], isGerman: boolean) {
  return type === "organization" ? (isGerman ? "Organisation" : "Kurum") : (isGerman ? "Person" : "Kişi");
}

export default async function DeleteDonorPage({
  params,
  searchParams,
}: DeleteDonorPageProps) {
  await requireAnyRole("admin", "finance");

  const locale = await getLocale();
  const isGerman = locale === "de";

  const { id } = await params;
  const { error: formError } = await searchParams;

  const { data, error } = await supabaseAdmin
    .from("donors")
    .select(
      "id, donor_type, display_name, contact_person_name, phone, email, is_active"
    )
    .eq("id", id)
    .is("deleted_at", null)
    .maybeSingle();

  if (error || !data) {
    notFound();
  }

  const donor = data as Donor;

  const {
    count: paymentCount,
    error: paymentCountError,
  } = await supabaseAdmin
    .from("payments")
    .select("id", { count: "exact", head: true })
    .eq("donor_id", donor.id);

  if (paymentCountError) {
    console.error("[Bağışçı ödeme geçmişi kontrol edilemedi]", {
      donorId: donor.id,
      message: paymentCountError.message,
      code: paymentCountError.code,
    });
  }

  const paymentHistoryChecked = !paymentCountError;
  const hasPayments = paymentHistoryChecked && (paymentCount ?? 0) > 0;

  return (
    <main className="min-h-screen bg-slate-100 p-6 text-slate-900 md:p-10">
      <div className="mx-auto max-w-3xl">
        <header className="mb-8 rounded-2xl bg-white p-6 shadow-sm">
          <Link
            href="/bagiscilar"
            className="text-sm font-semibold text-blue-600 hover:underline"
          >
            {isGerman ? "← Zurück zu Spendern" : "← Bağışçılara dön"}
          </Link>

          <p className="mt-5 text-sm font-bold tracking-widest text-red-700">
            {isGerman ? "SPENDEREINTRAG LÖSCHEN" : "BAĞIŞÇI KAYDI SİLME"}
          </p>

          <h1 className="mt-2 text-3xl font-bold">{isGerman ? "Spendereintrag löschen" : "Bağışçı kaydını sil"}</h1>

          <p className="mt-2 text-slate-500">
            Bu işlem geri alınamaz. Bağış geçmişi varsa kişisel bilgiler
            temizlenir, finans geçmişi korunur.
          </p>
        </header>

        {formError && (
          <div className="mb-6 rounded-xl border border-red-200 bg-red-50 p-4 text-red-800">
            <p className="font-bold">{isGerman ? "Löschvorgang konnte nicht abgeschlossen werden." : "Silme işlemi tamamlanamadı."}</p>
            <p className="mt-1 text-sm">{formError}</p>
          </div>
        )}

        {paymentCountError && (
          <div className="mb-6 rounded-xl border border-red-200 bg-red-50 p-4 text-red-800">
            <p className="font-bold">
              {isGerman ? "Spendenhistorie konnte nicht geprüft werden." : "Bağış geçmişi kontrol edilemedi."}
            </p>
            <p className="mt-1 text-sm">
              Güvenlik nedeniyle silme işlemi şu anda devre dışı bırakıldı.
              Lütfen tekrar dene.
            </p>
          </div>
        )}

        <section className="rounded-2xl bg-white p-6 shadow-sm">
          <div className="rounded-2xl bg-slate-50 p-5">
            <p className="text-xs font-bold tracking-widest text-slate-500">
              {isGerman ? "ZU LÖSCHENDER SPENDER" : "SİLİNECEK BAĞIŞÇI"}
            </p>

            <h2 className="mt-2 text-2xl font-black">{donor.display_name}</h2>

            <div className="mt-4 grid gap-3 text-sm text-slate-600 sm:grid-cols-2">
              <p>{isGerman ? "Typ" : "Tür"}: {donorTypeLabel(donor.donor_type, isGerman)}</p>
              <p>{isGerman ? "Status" : "Durum"}: {donor.is_active ? (isGerman ? "Aktiv" : "Aktif") : (isGerman ? "Inaktiv" : "Pasif")}</p>
              <p>{isGerman ? "Kontakt" : "İrtibat"}: {donor.contact_person_name ?? "—"}</p>
              <p>{isGerman ? "Telefon" : "Telefon"}: {donor.phone ?? "—"}</p>
              <p>{isGerman ? "E-Mail" : "E-posta"}: {donor.email ?? "—"}</p>
            </div>
          </div>

          <div
            className={`mt-6 rounded-2xl border p-5 ${
              !paymentHistoryChecked
                ? "border-red-200 bg-red-50 text-red-900"
                : hasPayments
                  ? "border-amber-200 bg-amber-50 text-amber-900"
                  : "border-red-200 bg-red-50 text-red-900"
            }`}
          >
            <p className="font-bold">
              {!paymentHistoryChecked
                ? "Bağış geçmişi doğrulanamadı."
                : hasPayments
                  ? "Bu bağışçıya bağlı bağış geçmişi var."
                  : "Bu bağışçıya bağlı bağış geçmişi yok."}
            </p>

            <p className="mt-2 text-sm leading-6">
              {!paymentHistoryChecked
                ? "Bağlı finans kayıtlarının durumu bilinmediği için silme işlemi güvenli biçimde devam ettirilemez."
                : hasPayments
                  ? "Bu nedenle kayıt tamamen silinmez. Kişisel bilgiler temizlenir ve bağışçı kaydı silinmiş olarak gizlenir."
                  : "Bu nedenle kayıt tamamen silinebilir."}
            </p>
          </div>

          <form action={deleteDonor} className="mt-8">
            <input type="hidden" name="donorId" value={donor.id} />

            <label
              htmlFor="deletionReason"
              className="mb-2 block text-sm font-semibold"
            >
              {isGerman ? "Löschgrund *" : "Silme Nedeni *"}
            </label>

            <textarea
              id="deletionReason"
              name="deletionReason"
              required
              rows={4}
              disabled={!paymentHistoryChecked}
              placeholder={isGerman ? "z. B. Der Spender hat die Löschung seines Eintrags verlangt." : "Örn. Bağışçı kendi talebiyle kaydının silinmesini istedi."}
              className="w-full resize-none rounded-xl border border-red-200 px-4 py-3 outline-none focus:border-red-500 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-500"
            />

            <div className="mt-8 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
              <Link
                href="/bagiscilar"
                className="rounded-xl border border-slate-200 px-5 py-3 text-center font-semibold text-slate-700 transition hover:bg-slate-50"
              >
                {isGerman ? "Abbrechen" : "Vazgeç"}
              </Link>

              <button
                type="submit"
                disabled={!paymentHistoryChecked}
                className="rounded-xl bg-red-600 px-5 py-3 font-bold text-white transition hover:bg-red-700 disabled:cursor-not-allowed disabled:bg-slate-400"
              >
                {isGerman ? "Spendereintrag löschen" : "Bağışçı Kaydını Sil"}
              </button>
            </div>
          </form>
        </section>
      </div>
    </main>
  );
}