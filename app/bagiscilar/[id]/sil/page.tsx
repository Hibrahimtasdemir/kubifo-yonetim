import Link from "next/link";
import { getLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import PageHeader from "@/components/ui/PageHeader";
import SectionCard from "@/components/ui/SectionCard";
import StatusPill from "@/components/ui/StatusPill";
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
  return type === "organization"
    ? isGerman
      ? "Organisation"
      : "Kurum"
    : isGerman
      ? "Person"
      : "Kişi";
}

function ReviewIcon({ type }: { type: "profile" | "history" | "shield" }) {
  if (type === "profile") {
    return (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-5 w-5" aria-hidden="true">
        <circle cx="12" cy="8" r="4" />
        <path d="M4 21v-1a8 8 0 0 1 16 0v1" />
      </svg>
    );
  }

  if (type === "history") {
    return (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-5 w-5" aria-hidden="true">
        <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
        <path d="M3 3v5h5M12 7v5l3 2" />
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-5 w-5" aria-hidden="true">
      <path d="M12 3 5 6v5c0 5 3.2 8.7 7 10 3.8-1.3 7-5 7-10V6l-7-3Z" />
      <path d="m9 12 2 2 4-4" />
    </svg>
  );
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
  const linkedPaymentCount = paymentHistoryChecked ? paymentCount ?? 0 : 0;
  const hasPayments = paymentHistoryChecked && linkedPaymentCount > 0;

  return (
    <main className="min-h-screen bg-transparent p-4 text-slate-900 sm:p-6 md:p-8">
      <div className="mx-auto max-w-4xl">
        <PageHeader
          eyebrow={isGerman ? "KRITISCHE AKTION" : "KRİTİK İŞLEM"}
          title={isGerman ? "Spendereintrag löschen" : "Bağışçı Kaydını Sil"}
          description={
            isGerman
              ? "Prüfe vor dem Löschen, welche personenbezogenen Daten entfernt werden und welche Finanzhistorie erhalten bleiben muss."
              : "Silmeden önce hangi kişisel verilerin kaldırılacağını ve hangi finans geçmişinin korunacağını kontrol et."
          }
          actions={
            <div className="flex flex-wrap gap-2">
              <Link
                href={`/bagiscilar/${donor.id}`}
                className="inline-flex min-h-11 items-center justify-center rounded-xl border border-slate-300 bg-white px-5 py-3 text-sm font-black text-slate-700 shadow-sm transition hover:bg-slate-50"
              >
                {isGerman ? "Zurück zum Spender" : "Bağışçı Detayına Dön"}
              </Link>
              <Link
                href="/bagiscilar"
                className="inline-flex min-h-11 items-center justify-center rounded-xl border border-slate-300 bg-white px-5 py-3 text-sm font-black text-slate-700 shadow-sm transition hover:bg-slate-50"
              >
                {isGerman ? "Spenderliste" : "Bağışçı Listesi"}
              </Link>
            </div>
          }
        />

        {formError && (
          <div className="mb-6 rounded-2xl border border-red-300 bg-red-50 p-4 text-red-900 shadow-sm" role="alert">
            <p className="font-black">
              {isGerman
                ? "Löschvorgang konnte nicht abgeschlossen werden."
                : "Silme işlemi tamamlanamadı."}
            </p>
            <p className="mt-1 text-sm leading-6">{formError}</p>
          </div>
        )}

        {paymentCountError && (
          <div className="mb-6 rounded-2xl border border-red-300 bg-red-50 p-4 text-red-900 shadow-sm" role="alert">
            <p className="font-black">
              {isGerman
                ? "Spendenhistorie konnte nicht geprüft werden."
                : "Bağış geçmişi kontrol edilemedi."}
            </p>
            <p className="mt-1 text-sm leading-6">
              {isGerman
                ? "Aus Sicherheitsgründen bleibt der Löschvorgang deaktiviert. Bitte versuche es erneut."
                : "Güvenlik nedeniyle silme işlemi devre dışı bırakıldı. Lütfen tekrar dene."}
            </p>
          </div>
        )}

        <section className="mb-6 grid gap-4 md:grid-cols-3">
          <article className="rounded-2xl border border-slate-300 bg-white p-5 shadow-sm">
            <span className="grid h-10 w-10 place-items-center rounded-2xl border border-[#264253]/15 bg-[#edf4f7] text-[#264253]">
              <ReviewIcon type="profile" />
            </span>
            <p className="mt-4 text-xs font-black tracking-[0.12em] text-slate-500">
              {isGerman ? "SPENDER" : "BAĞIŞÇI"}
            </p>
            <p className="mt-2 break-words text-lg font-black text-slate-950">
              {donor.display_name}
            </p>
            <p className="mt-1 text-sm text-slate-500">
              {donorTypeLabel(donor.donor_type, isGerman)} · {donor.is_active ? (isGerman ? "Aktiv" : "Aktif") : (isGerman ? "Inaktiv" : "Pasif")}
            </p>
          </article>

          <article className={`rounded-2xl border p-5 shadow-sm ${hasPayments ? "border-amber-300 bg-amber-50" : "border-emerald-300 bg-emerald-50"}`}>
            <span className={`grid h-10 w-10 place-items-center rounded-2xl border bg-white/90 ${hasPayments ? "border-amber-200 text-amber-700" : "border-emerald-200 text-emerald-700"}`}>
              <ReviewIcon type="history" />
            </span>
            <p className={`mt-4 text-xs font-black tracking-[0.12em] ${hasPayments ? "text-amber-700" : "text-emerald-700"}`}>
              {isGerman ? "FINANZHISTORIE" : "FİNANS GEÇMİŞİ"}
            </p>
            <p className={`mt-2 text-2xl font-black ${hasPayments ? "text-amber-900" : "text-emerald-900"}`}>
              {paymentHistoryChecked ? linkedPaymentCount : "—"}
            </p>
            <p className="mt-1 text-sm text-slate-600">
              {hasPayments
                ? isGerman
                  ? "Verknüpfte Zahlungsdatensätze bleiben erhalten."
                  : "Bağlı ödeme kayıtları korunacak."
                : isGerman
                  ? "Keine verknüpften Zahlungen gefunden."
                  : "Bağlı ödeme kaydı bulunmuyor."}
            </p>
          </article>

          <article className={`rounded-2xl border p-5 shadow-sm ${paymentHistoryChecked ? "border-[#264253]/25 bg-[#edf4f7]" : "border-red-300 bg-red-50"}`}>
            <span className={`grid h-10 w-10 place-items-center rounded-2xl border bg-white/90 ${paymentHistoryChecked ? "border-[#264253]/15 text-[#264253]" : "border-red-200 text-red-700"}`}>
              <ReviewIcon type="shield" />
            </span>
            <p className={`mt-4 text-xs font-black tracking-[0.12em] ${paymentHistoryChecked ? "text-[#264253]" : "text-red-700"}`}>
              {isGerman ? "SICHERHEITSPRÜFUNG" : "GÜVENLİK KONTROLÜ"}
            </p>
            <p className={`mt-2 text-lg font-black ${paymentHistoryChecked ? "text-[#264253]" : "text-red-900"}`}>
              {paymentHistoryChecked
                ? isGerman
                  ? "Prüfung abgeschlossen"
                  : "Kontrol tamamlandı"
                : isGerman
                  ? "Vorgang gesperrt"
                  : "İşlem kilitli"}
            </p>
            <p className="mt-1 text-sm text-slate-600">
              {paymentHistoryChecked
                ? isGerman
                  ? "Der Löschweg richtet sich nach der vorhandenen Finanzhistorie."
                  : "Silme yöntemi mevcut finans geçmişine göre uygulanacak."
                : isGerman
                  ? "Ohne Finanzprüfung ist keine Löschung möglich."
                  : "Finans kontrolü yapılmadan silme mümkün değil."}
            </p>
          </article>
        </section>

        <SectionCard
          className="mb-6"
          eyebrow={isGerman ? "DATENSATZ" : "KAYIT BİLGİSİ"}
          title={isGerman ? "Zu löschender Spender" : "Silinecek Bağışçı"}
          description={
            isGerman
              ? "Kontrolliere den Datensatz noch einmal, bevor du die Löschung bestätigst."
              : "Silme onayından önce bağışçı bilgilerini son kez kontrol et."
          }
          actions={
            <StatusPill tone={donor.is_active ? "success" : "neutral"}>
              {donor.is_active ? (isGerman ? "Aktiv" : "Aktif") : (isGerman ? "Inaktiv" : "Pasif")}
            </StatusPill>
          }
        >
          <dl className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-2xl border border-slate-300 bg-slate-50 p-4 sm:col-span-2">
              <dt className="text-xs font-black tracking-[0.12em] text-slate-500">
                {isGerman ? "NAME / ORGANISATION" : "AD / KURUM"}
              </dt>
              <dd className="mt-2 break-words text-lg font-black text-slate-950">{donor.display_name}</dd>
            </div>
            <div className="rounded-2xl border border-slate-300 bg-white p-4">
              <dt className="text-xs font-black tracking-[0.12em] text-slate-500">{isGerman ? "KONTAKT" : "İRTİBAT"}</dt>
              <dd className="mt-2 break-words font-bold text-slate-900">{donor.contact_person_name ?? "—"}</dd>
            </div>
            <div className="rounded-2xl border border-slate-300 bg-white p-4">
              <dt className="text-xs font-black tracking-[0.12em] text-slate-500">{isGerman ? "TELEFON / E-MAIL" : "TELEFON / E-POSTA"}</dt>
              <dd className="mt-2 space-y-1 break-words text-sm font-bold text-slate-900">
                <p>{donor.phone ?? "—"}</p>
                <p className="break-all">{donor.email ?? "—"}</p>
              </dd>
            </div>
          </dl>
        </SectionCard>

        <SectionCard
          eyebrow={isGerman ? "LÖSCHLOGIK" : "SİLME MANTIĞI"}
          title={
            !paymentHistoryChecked
              ? isGerman
                ? "Löschen derzeit nicht möglich"
                : "Silme şu anda mümkün değil"
              : hasPayments
                ? isGerman
                  ? "Personenbezogene Daten werden bereinigt"
                  : "Kişisel veriler temizlenecek"
                : isGerman
                  ? "Datensatz kann vollständig gelöscht werden"
                  : "Kayıt tamamen silinebilir"
          }
          description={
            !paymentHistoryChecked
              ? isGerman
                ? "Die verknüpfte Finanzhistorie konnte nicht sicher geprüft werden."
                : "Bağlı finans geçmişi güvenli şekilde doğrulanamadı."
              : hasPayments
                ? isGerman
                  ? "Finanz- und Belegverlauf bleibt erhalten; personenbezogene Spenderdaten werden entfernt und der Datensatz ausgeblendet."
                  : "Finans ve makbuz geçmişi korunur; bağışçının kişisel bilgileri temizlenir ve kayıt gizlenir."
                : isGerman
                  ? "Es bestehen keine verknüpften Zahlungsdatensätze."
                  : "Bağlı ödeme kaydı bulunmadığı için kayıt tamamen kaldırılabilir."
          }
          className={hasPayments ? "border-amber-300 bg-amber-50/40" : "border-red-300 bg-red-50/30"}
        >
          <form action={deleteDonor}>
            <input type="hidden" name="donorId" value={donor.id} />

            <label htmlFor="deletionReason" className="mb-2 block text-sm font-black text-slate-800">
              {isGerman ? "Löschgrund *" : "Silme Nedeni *"}
            </label>

            <textarea
              id="deletionReason"
              name="deletionReason"
              required
              rows={4}
              disabled={!paymentHistoryChecked}
              placeholder={
                isGerman
                  ? "z. B. Der Spender hat die Löschung seines Eintrags verlangt."
                  : "Örn. Bağışçı kendi talebiyle kaydının silinmesini istedi."
              }
              className="w-full resize-y rounded-xl border border-slate-300 bg-white px-4 py-3 text-slate-950 outline-none transition focus:border-red-500 focus:ring-4 focus:ring-red-500/10 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-500"
            />

            <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
              <Link
                href={`/bagiscilar/${donor.id}`}
                className="inline-flex min-h-11 items-center justify-center rounded-xl border border-slate-300 bg-white px-5 py-3 text-center font-black text-slate-700 transition hover:bg-slate-50"
              >
                {isGerman ? "Abbrechen" : "Vazgeç"}
              </Link>

              <button
                type="submit"
                disabled={!paymentHistoryChecked}
                className="inline-flex min-h-11 items-center justify-center rounded-xl bg-red-600 px-5 py-3 font-black text-white shadow-sm transition hover:bg-red-700 disabled:cursor-not-allowed disabled:bg-slate-400"
              >
                {isGerman ? "Spendereintrag löschen" : "Bağışçı Kaydını Sil"}
              </button>
            </div>
          </form>
        </SectionCard>
      </div>
    </main>
  );
}
