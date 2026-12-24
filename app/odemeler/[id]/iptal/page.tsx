import Link from "next/link";
import { getLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { requireAnyRole } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { getBankPaymentOrigin } from "@/lib/bank-import/get-bank-payment-origin";
import BankPaymentOriginNotice from "@/components/BankPaymentOriginNotice";
import { cancelPaymentFromOverview } from "../actions";
import CancelPaymentSubmitButton from "@/components/CancelPaymentSubmitButton";
import PageHeader from "@/components/ui/PageHeader";
import SectionCard from "@/components/ui/SectionCard";
import StatusPill from "@/components/ui/StatusPill";

type PaymentStatus = "posted" | "cancelled";
type PaymentMethod = "cash" | "manual_bank";

type Payment = {
  id: string;
  receipt_number: string;
  payer_name: string | null;
  payment_type: string;
  payment_method: PaymentMethod;
  amount: number | string;
  payment_date: string;
  for_month: string | null;
  note: string | null;
  status: PaymentStatus;
  cancellation_reason: string | null;
};

type CancelPaymentPageProps = {
  params: Promise<{
    id: string;
  }>;
  searchParams: Promise<{
    error?: string;
  }>;
};

function toNumber(
  value: number | string | null | undefined
) {
  const numberValue = Number(value ?? 0);

  return Number.isFinite(numberValue)
    ? numberValue
    : 0;
}

function formatEuro(amount: number | string) {
  return new Intl.NumberFormat("de-DE", {
    style: "currency",
    currency: "EUR",
  }).format(toNumber(amount));
}

function formatDate(dateValue: string, locale: string) {
  return new Intl.DateTimeFormat(locale === "de" ? "de-DE" : "tr-TR", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  }).format(
    new Date(`${dateValue.slice(0, 10)}T12:00:00`)
  );
}

function formatMonthLabel(dateValue: string | null, locale: string) {
  if (!dateValue) {
    return "—";
  }

  const [year, month] = dateValue.split("-");

  return new Intl.DateTimeFormat(locale === "de" ? "de-DE" : "tr-TR", {
    month: "long",
    year: "numeric",
  }).format(
    new Date(Number(year), Number(month) - 1, 1)
  );
}

function paymentTypeLabel(paymentType: string, isGerman: boolean) {
  const labels: Record<string, string> = {
    course_fee: isGerman ? "Bildungsbeitrag" : "Eğitim Aidatı",
    membership_fee: isGerman ? "Mitgliedsbeitrag" : "Üyelik Aidatı",
    donation: isGerman ? "Spende" : "Bağış",
    other: isGerman ? "Sonstige Einnahme" : "Diğer Gelir",
  };

  return labels[paymentType] ?? paymentType;
}

function paymentTypeTone(paymentType: string) {
  const tones = {
    course_fee: "info",
    membership_fee: "violet",
    donation: "success",
    other: "neutral",
  } as const;

  return (
    tones[paymentType as keyof typeof tones] ??
    "neutral"
  );
}

function paymentMethodLabel(
  paymentMethod: PaymentMethod,
  isGerman: boolean
) {
  return paymentMethod === "cash"
    ? (isGerman ? "Bar" : "Elden")
    : (isGerman ? "Manuelle Bankzahlung" : "Manuel Banka");
}

function paymentMethodTone(
  paymentMethod: PaymentMethod
) {
  return paymentMethod === "cash"
    ? ("warning" as const)
    : ("info" as const);
}

export default async function CancelPaymentPage({
  params,
  searchParams,
}: CancelPaymentPageProps) {
  await requireAnyRole("admin", "finance");

  const locale = await getLocale();
  const isGerman = locale === "de";

  const { id } = await params;
  const { error: formError } = await searchParams;

  const { data, error } = await supabaseAdmin
    .from("payments")
    .select(
      "id, receipt_number, payer_name, payment_type, payment_method, amount, payment_date, for_month, note, status, cancellation_reason"
    )
    .eq("id", id)
    .maybeSingle();

  if (error) {
    console.error(
      "[Ödeme iptal sayfası veri hatası]",
      error
    );
  }

  if (!data) {
    notFound();
  }

  const payment = data as Payment;

  const bankOrigin = await getBankPaymentOrigin(
    payment.id,
    payment.status
  );
  const isCancelled =
    payment.status === "cancelled";

  return (
    <main className="min-h-screen bg-slate-100 p-4 text-slate-900 sm:p-6 md:p-10">
      <div className="mx-auto max-w-4xl">
        <PageHeader
          eyebrow={isGerman ? "FINANZVERWALTUNG" : "FİNANS YÖNETİMİ"}
          title={isGerman ? "Zahlung stornieren" : "Ödemeyi İptal Et"}
          description={isGerman ? "Die Stornierung löscht den Zahlungseintrag nicht; Beleg und Prüfverlauf bleiben erhalten." : "İptal işlemi ödeme kaydını silmez; makbuz ve denetim geçmişi korunur."}
          actions={
            <>
              <Link
                href={`/odemeler/${payment.id}`}
                className="rounded-xl border border-slate-200 bg-white px-5 py-3 text-center font-bold text-slate-700 transition hover:bg-slate-50"
              >
                {isGerman ? "Zurück zu den Belegdetails" : "Makbuz Detayına Dön"}
              </Link>

              <StatusPill
                tone={
                  isCancelled
                    ? "danger"
                    : "success"
                }
                className="px-4 py-2 text-sm"
              >
                {isCancelled
                  ? (isGerman ? "Storniert" : "İptal edildi")
                  : (isGerman ? "Gültige Zahlung" : "Geçerli ödeme")}
              </StatusPill>
            </>
          }
        />

        {formError && (
          <div
            role="alert"
            className="mb-6 rounded-2xl border border-red-200 bg-red-50 p-4 text-red-800"
          >
            <p className="font-bold">
              {isGerman ? "Zahlung konnte nicht storniert werden." : "Ödeme iptal edilemedi."}
            </p>
            <p className="mt-1 text-sm">
              {formError}
            </p>
          </div>
        )}

        <SectionCard
          className="mb-6"
          eyebrow={isGerman ? "ZU STORNIERENDER EINTRAG" : "İPTAL EDİLECEK KAYIT"}
          title={payment.receipt_number}
          description={isGerman ? "Bitte prüfe vor dem Fortfahren die folgenden Belegdaten." : "İşleme devam etmeden önce aşağıdaki makbuz bilgilerini kontrol et."}
        >
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
              <p className="text-xs font-black tracking-wider text-slate-500">
                {isGerman ? "ZAHLENDE PERSON" : "ÖDEYEN"}
              </p>
              <p className="mt-2 font-black text-slate-900">
                {payment.payer_name ??
                  (isGerman ? "Nicht angegeben" : "Belirtilmemiş")}
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
              <p className="text-xs font-black tracking-wider text-slate-500">
                {isGerman ? "ZAHLUNGSART" : "ÖDEME TÜRÜ"}
              </p>
              <div className="mt-2">
                <StatusPill
                  tone={paymentTypeTone(
                    payment.payment_type
                  )}
                >
                  {paymentTypeLabel(
                    payment.payment_type,
                    isGerman
                  )}
                </StatusPill>
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
              <p className="text-xs font-black tracking-wider text-slate-500">
                {isGerman ? "ZAHLUNGSMETHODE" : "ÖDEME YÖNTEMİ"}
              </p>
              <div className="mt-2">
                <StatusPill
                  tone={paymentMethodTone(
                    payment.payment_method
                  )}
                >
                  {paymentMethodLabel(
                    payment.payment_method,
                    isGerman
                  )}
                </StatusPill>
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
              <p className="text-xs font-black tracking-wider text-slate-500">
                {isGerman ? "ZAHLUNGSDATUM" : "ÖDEME TARİHİ"}
              </p>
              <p className="mt-2 font-black text-slate-900">
                {formatDate(
                  payment.payment_date,
                  locale
                )}
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
              <p className="text-xs font-black tracking-wider text-slate-500">
                {isGerman ? "ZEITRAUM / MONAT" : "DÖNEM / AY"}
              </p>
              <p className="mt-2 font-black text-slate-900">
                {formatMonthLabel(
                  payment.for_month,
                  locale
                )}
              </p>
            </div>

            <div
              className={`rounded-2xl border p-4 ${
                isCancelled
                  ? "border-red-200 bg-red-50"
                  : "border-emerald-200 bg-emerald-50"
              }`}
            >
              <p
                className={`text-xs font-black tracking-wider ${
                  isCancelled
                    ? "text-red-700"
                    : "text-emerald-700"
                }`}
              >
                {isGerman ? "BETRAG" : "TUTAR"}
              </p>
              <p
                className={`mt-2 text-2xl font-black ${
                  isCancelled
                    ? "text-red-700 line-through"
                    : "text-emerald-700"
                }`}
              >
                {formatEuro(payment.amount)}
              </p>
            </div>
          </div>

          {payment.note && (
            <div className="mt-4 rounded-2xl border border-slate-200 bg-slate-50 p-4">
              <p className="text-xs font-black tracking-wider text-slate-500">
                {isGerman ? "BESCHREIBUNG / NOTIZ" : "AÇIKLAMA / NOT"}
              </p>
              <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-slate-700">
                {payment.note}
              </p>
            </div>
          )}
        </SectionCard>

        {isCancelled && bankOrigin.kind !== "none" && (
          <BankPaymentOriginNotice
            origin={bankOrigin}
            german={isGerman}
          />
        )}

        {!isCancelled && bankOrigin.kind !== "none" ? (
          <BankPaymentOriginNotice
            origin={bankOrigin}
            german={isGerman}
          />
        ) : isCancelled ? (
          <SectionCard
            eyebrow={isGerman ? "VORGANGSSTATUS" : "İŞLEM DURUMU"}
            title={isGerman ? "Diese Zahlung wurde bereits storniert" : "Bu ödeme zaten iptal edilmiş"}
            description={
              isGerman
                ? "Dieselbe Zahlung kann nicht erneut storniert werden."
                : "Aynı ödeme için yeniden iptal işlemi yapılamaz."
            }
          >
            <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5 text-amber-900">
              <p className="font-bold">
                {isGerman
                  ? "Der Beleg bleibt erhalten, wird aber nicht in die Finanzsummen einbezogen."
                  : "Makbuz kaydı korunuyor ancak finans toplamlarına dâhil edilmiyor."}
              </p>

              {payment.cancellation_reason && (
                <p className="mt-3 text-sm leading-6">
                  {isGerman ? "Stornierungsgrund" : "İptal sebebi"}:{" "}
                  {payment.cancellation_reason}
                </p>
              )}
            </div>

            <div className="mt-6 flex justify-end">
              <Link
                href={`/odemeler/${payment.id}`}
                className="rounded-xl bg-slate-800 px-5 py-3 text-center font-bold text-white transition hover:bg-slate-900"
              >
                {isGerman
                  ? "Zurück zu den Belegdetails"
                  : "Makbuz Detayına Dön"}
              </Link>
            </div>
          </SectionCard>
        ) : (
          <SectionCard
            eyebrow={isGerman ? "NICHT RÜCKGÄNGIG ZU MACHENDER VORGANG" : "GERİ ALINAMAZ İŞLEM"}
            title={isGerman ? "Stornierungsgrund eingeben" : "İptal Gerekçesini Gir"}
            description={
              isGerman
                ? "Danach wird die Zahlung aus Beiträgen, Zahlungseingängen, Kasse/Bank und Finanzberichten entfernt."
                : "Bu işlemden sonra ödeme aidat, tahsilat, kasa/banka ve finans raporlarından çıkarılır."
            }
          >
            <form
              action={cancelPaymentFromOverview}
            >
              <input
                type="hidden"
                name="paymentId"
                value={payment.id}
              />

              <div className="rounded-2xl border-2 border-red-200 bg-red-50 p-5 text-red-900">
                <p className="font-black">
                  {isGerman
                    ? "Achtung: Der Zahlungseintrag wird nicht gelöscht."
                    : "Dikkat: Ödeme kaydı silinmez."}
                </p>
                <p className="mt-2 text-sm leading-6">
                  {isGerman
                    ? "Beleg und Prüfverlauf bleiben erhalten; der Betrag zählt jedoch nicht mehr als gültiger Zahlungseingang."
                    : "Makbuz ve denetim geçmişi korunur; ancak bu tutar artık geçerli tahsilat olarak değerlendirilmez."}
                </p>
              </div>

              <div className="mt-6">
                <label
                  htmlFor="cancellationReason"
                  className="mb-2 block text-sm font-bold text-slate-800"
                >
                  {isGerman ? "Stornierungsgrund *" : "İptal Sebebi *"}
                </label>

                <textarea
                  id="cancellationReason"
                  name="cancellationReason"
                  rows={5}
                  required
                  minLength={10}
                  maxLength={500}
                  placeholder={isGerman ? "z. B. Betrag wurde falsch eingegeben; die Zahlung wird mit dem korrekten Betrag neu erfasst." : "Örn. Tutar yanlış girildi; doğru tutarla yeni ödeme kaydı oluşturulacak."}
                  className="w-full resize-y rounded-xl border border-slate-200 bg-white px-4 py-3 outline-none transition focus:border-red-500 focus:ring-2 focus:ring-red-100"
                />

                <p className="mt-2 text-xs leading-5 text-slate-500">
                  {isGerman
                    ? "Mindestens 10 und höchstens 500 Zeichen. Die Begründung wird bei der Zahlung gespeichert und auf der Belegseite angezeigt."
                    : "En az 10, en fazla 500 karakter. Gerekçe ödeme kaydında saklanır ve makbuz sayfasında görünür."}
                </p>
              </div>

              <label className="mt-6 flex cursor-pointer items-start gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-4">
                <input
                  type="checkbox"
                  name="confirmCancellation"
                  value="yes"
                  required
                  className="mt-1 h-4 w-4 rounded border-slate-300 text-red-600 focus:ring-red-500"
                />

                <span>
                  <span className="block font-bold text-slate-900">
                    {isGerman
                      ? "Ich habe Beleg und Betrag geprüft."
                      : "Makbuz ve tutar bilgilerini kontrol ettim."}
                  </span>
                  <span className="mt-1 block text-sm leading-6 text-slate-600">
                    {isGerman
                      ? "Ich bestätige, dass diese Zahlung aus den Finanzsummen entfernt wird."
                      : "Bu ödemenin finans toplamlarından çıkarılmasını onaylıyorum."}
                  </span>
                </span>
              </label>

              <div className="mt-8 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
                <Link
                  href={`/odemeler/${payment.id}`}
                  className="inline-flex min-h-12 items-center justify-center rounded-xl border border-slate-200 bg-white px-5 py-3 text-center font-bold text-slate-700 transition hover:bg-slate-50"
                >
                  {isGerman ? "Abbrechen" : "Vazgeç"}
                </Link>

                <CancelPaymentSubmitButton />
              </div>
            </form>
          </SectionCard>
        )}
      </div>
    </main>
  );
}
