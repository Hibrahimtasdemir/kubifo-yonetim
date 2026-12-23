import Link from "next/link";
import { getLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { requireAnyRole } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { getBankPaymentOrigin } from "@/lib/bank-import/get-bank-payment-origin";
import BankPaymentOriginNotice from "@/components/BankPaymentOriginNotice";
import PrintReceiptButton from "@/components/PrintReceiptButton";
import PageHeader from "@/components/ui/PageHeader";
import StatusPill from "@/components/ui/StatusPill";
import { kubifo } from "@/lib/kubifo";

type PaymentStatus = "posted" | "cancelled";
type PaymentMethod = "cash" | "manual_bank";

type Payment = {
  id: string;
  student_id: string | null;
  association_member_id: string | null;
  donor_id: string | null;
  payer_name: string | null;
  payment_type: string;
  payment_method: PaymentMethod;
  amount: number | string;
  payment_date: string;
  for_month: string | null;
  note: string | null;
  receipt_number: string;
  status: PaymentStatus;
  cancelled_at: string | null;
  cancellation_reason: string | null;
};

type Student = {
  id: string;
  first_name: string;
  last_name: string;
};

type AssociationMember = {
  id: string;
  member_number: string | null;
  first_name: string;
  last_name: string;
  personal_data_erased: boolean;
};

type Donor = {
  id: string;
  donor_type: "person" | "organization";
  display_name: string;
  personal_data_erased: boolean;
};

type PayerInfo = {
  label: string;
  name: string;
  helperText: string;
  profileHref: string | null;
  profileLabel: string | null;
};

type PaymentDetailPageProps = {
  params: Promise<{
    id: string;
  }>;
  searchParams: Promise<{
    cancelled?: string;
    alreadyCancelled?: string;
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

function toCents(
  value: number | string | null | undefined
) {
  return Math.round(toNumber(value) * 100);
}

function fromCents(value: number) {
  return value / 100;
}

function formatEuro(amount: number | string) {
  return new Intl.NumberFormat("de-DE", {
    style: "currency",
    currency: "EUR",
  }).format(fromCents(toCents(amount)));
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

function paymentMethodLabel(
  paymentMethod: PaymentMethod,
  isGerman: boolean
) {
  const labels: Record<PaymentMethod, string> = {
    cash: isGerman ? "Bar" : "Elden",
    manual_bank: isGerman ? "Manuelle Bankzahlung" : "Manuel Banka",
  };

  return labels[paymentMethod];
}

function paymentStatusTone(status: PaymentStatus) {
  return status === "posted"
    ? ("success" as const)
    : ("danger" as const);
}

function paymentStatusLabel(status: PaymentStatus, isGerman: boolean) {
  return status === "posted"
    ? (isGerman ? "Gültig" : "Geçerli")
    : (isGerman ? "Storniert" : "İptal edildi");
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

function paymentMethodTone(
  paymentMethod: PaymentMethod
) {
  return paymentMethod === "cash"
    ? ("warning" as const)
    : ("info" as const);
}

function donorTypeLabel(
  type: Donor["donor_type"],
  isGerman: boolean
) {
  return type === "organization"
    ? (isGerman ? "Organisation" : "Kurum")
    : (isGerman ? "Person" : "Kişi");
}

function getPayerInfo({
  payment,
  student,
  associationMember,
  donor,
  isGerman,
}: {
  payment: Payment;
  student: Student | null;
  associationMember: AssociationMember | null;
  donor: Donor | null;
  isGerman: boolean;
}): PayerInfo {
  if (payment.payment_type === "course_fee") {
    const studentName = student
      ? `${student.first_name} ${student.last_name}`.trim()
      : null;

    return {
      label: isGerman ? "Schüler" : "Öğrenci",
      name:
        studentName ??
        payment.payer_name ??
        (isGerman ? "Schüler nicht gefunden" : "Öğrenci bulunamadı"),
      helperText: student
        ? (isGerman ? "Bildungsbeitragszahlung" : "Eğitim aidatı ödemesi")
        : (isGerman ? "Schülerverknüpfung nicht gefunden" : "Öğrenci bağlantısı bulunamadı"),
      profileHref: student
        ? `/ogrenciler/${student.id}`
        : null,
      profileLabel: student
        ? (isGerman ? "Zum Schülerprofil" : "Öğrenci Profiline Git")
        : null,
    };
  }

  if (payment.payment_type === "membership_fee") {
    if (associationMember) {
      const memberName =
        associationMember.personal_data_erased
          ? (isGerman ? "Gelöschtes Mitglied" : "Silinmiş Üye")
          : `${associationMember.first_name} ${associationMember.last_name}`.trim();

      return {
        label: isGerman ? "Mitglied" : "Üye",
        name: memberName,
        helperText: associationMember.member_number
          ? (isGerman ? `Mitglieds-Nr.: ${associationMember.member_number}` : `Üye No: ${associationMember.member_number}`)
          : (isGerman ? "Mitgliedsbeitragszahlung" : "Üyelik aidatı ödemesi"),
        profileHref: `/uyeler/${associationMember.id}`,
        profileLabel: isGerman ? "Zu den Mitglieddetails" : "Üye Detayına Git",
      };
    }

    return {
      label: isGerman ? "Mitglied" : "Üye",
      name:
        payment.payer_name ??
        (isGerman ? "Mitglied nicht gefunden" : "Üye bulunamadı"),
      helperText: isGerman ? "Mitgliedsverknüpfung nicht gefunden" : "Üye bağlantısı bulunamadı",
      profileHref: null,
      profileLabel: null,
    };
  }

  if (payment.payment_type === "donation") {
    if (donor) {
      return {
        label: isGerman ? "Spender" : "Bağışçı",
        name: donor.personal_data_erased
          ? (isGerman ? "Gelöschter Spender" : "Silinmiş Bağışçı")
          : donor.display_name,
        helperText: donor.personal_data_erased
          ? (isGerman ? "Spender mit gelöschten personenbezogenen Daten" : "Kişisel verileri silinmiş bağışçı")
          : donorTypeLabel(donor.donor_type, isGerman),
        profileHref: `/bagiscilar/${donor.id}`,
        profileLabel: isGerman ? "Zu den Spenderdetails" : "Bağışçı Detayına Git",
      };
    }

    return {
      label: isGerman ? "Spender" : "Bağışçı",
      name:
        payment.payer_name ??
        (isGerman ? "Spender nicht gefunden" : "Bağışçı bulunamadı"),
      helperText: isGerman ? "Spenderverknüpfung nicht gefunden" : "Bağışçı bağlantısı bulunamadı",
      profileHref: null,
      profileLabel: null,
    };
  }

  return {
    label: isGerman ? "Zahlende Person / Organisation" : "Ödeyen Kişi / Kurum",
    name:
      payment.payer_name ??
      (isGerman ? "Nicht angegeben" : "Belirtilmemiş"),
    helperText: isGerman ? "Sonstige Einnahme" : "Diğer gelir ödemesi",
    profileHref: null,
    profileLabel: null,
  };
}

export default async function PaymentDetailPage({
  params,
  searchParams,
}: PaymentDetailPageProps) {
  await requireAnyRole("admin", "finance");

  const locale = await getLocale();
  const isGerman = locale === "de";

  const { id } = await params;
  const { cancelled, alreadyCancelled } =
    await searchParams;

  const { data, error } = await supabaseAdmin
    .from("payments")
    .select(
      "id, student_id, association_member_id, donor_id, payer_name, payment_type, payment_method, amount, payment_date, for_month, note, receipt_number, status, cancelled_at, cancellation_reason"
    )
    .eq("id", id)
    .maybeSingle();

  if (error) {
    console.error(
      "[Makbuz ödeme bilgisi alınamadı]",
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

  const [
    studentResponse,
    memberResponse,
    donorResponse,
  ] = await Promise.all([
    payment.student_id
      ? supabaseAdmin
          .from("students")
          .select("id, first_name, last_name")
          .eq("id", payment.student_id)
          .maybeSingle()
      : Promise.resolve({
          data: null,
          error: null,
        }),

    payment.association_member_id
      ? supabaseAdmin
          .from("association_members")
          .select(
            "id, member_number, first_name, last_name, personal_data_erased"
          )
          .eq(
            "id",
            payment.association_member_id
          )
          .maybeSingle()
      : Promise.resolve({
          data: null,
          error: null,
        }),

    payment.donor_id
      ? supabaseAdmin
          .from("donors")
          .select(
            "id, donor_type, display_name, personal_data_erased"
          )
          .eq("id", payment.donor_id)
          .maybeSingle()
      : Promise.resolve({
          data: null,
          error: null,
        }),
  ]);

  if (studentResponse.error) {
    console.error(
      "[Makbuz öğrenci bilgisi alınamadı]",
      studentResponse.error
    );
  }

  if (memberResponse.error) {
    console.error(
      "[Makbuz üye bilgisi alınamadı]",
      memberResponse.error
    );
  }

  if (donorResponse.error) {
    console.error(
      "[Makbuz bağışçı bilgisi alınamadı]",
      donorResponse.error
    );
  }

  const student =
    studentResponse.data as Student | null;

  const associationMember =
    memberResponse.data as AssociationMember | null;

  const donor =
    donorResponse.data as Donor | null;

  const payerInfo = getPayerInfo({
    payment,
    student,
    associationMember,
    donor,
    isGerman,
  });

  const isCancelled =
    payment.status === "cancelled";

  return (
    <main className="print-page min-h-screen overflow-x-clip bg-slate-100 p-4 text-slate-900 sm:p-6 md:p-10">
      <div className="mx-auto max-w-5xl">
        <div className="no-print">
          <PageHeader
            eyebrow={isGerman ? "BELEGDETAILS" : "MAKBUZ DETAYI"}
            title={payment.receipt_number}
            description={isGerman ? "Zahlungsdaten prüfen, drucken oder den Vorgang verwalten." : "Ödeme kaydının bilgilerini incele, yazdır veya işlem geçmişini yönet."}
            actions={
              <div className="grid w-full gap-2 sm:flex sm:w-auto sm:flex-wrap sm:items-center sm:justify-end">
                <Link
                  href="/odemeler"
                  className="inline-flex min-h-11 items-center justify-center rounded-xl border border-slate-200 bg-white px-4 py-2 text-center text-sm font-bold text-slate-700 transition hover:bg-slate-50"
                >
                  {isGerman ? "Zurück zu Zahlungen" : "Ödemelere Dön"}
                </Link>

                <PrintReceiptButton />

                <StatusPill
                  tone={paymentStatusTone(
                    payment.status
                  )}
                  className="justify-center px-4 py-2 text-sm"
                >
                  {paymentStatusLabel(
                    payment.status,
                    isGerman
                  )}
                </StatusPill>
              </div>
            }
          />
        </div>

        {cancelled === "1" && (
          <div
            role="status"
            className="no-print mb-6 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-amber-900"
          >
            <p className="font-bold">
              {isGerman ? "Zahlung wurde erfolgreich storniert." : "Ödeme başarıyla iptal edildi."}
            </p>

            <p className="mt-1 text-sm">
              {isGerman
                ? "Der Eintrag wurde nicht gelöscht; für Audit und Vorgangshistorie bleibt er als storniert erhalten."
                : "Kayıt silinmedi; denetim ve işlem geçmişi için iptal edilmiş durumda korunuyor."}
            </p>
          </div>
        )}

        {alreadyCancelled === "1" && (
          <div
            role="status"
            className="no-print mb-6 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-amber-900"
          >
            <p className="font-bold">
              {isGerman ? "Diese Zahlung wurde bereits storniert." : "Bu ödeme daha önce iptal edilmiş."}
            </p>
          </div>
        )}

        <section
          aria-label={`${isGerman ? "Beleg" : "Makbuz"} ${payment.receipt_number}`}
          className="print-document receipt-shell overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm"
        >
          <div className="receipt-top border-b border-slate-200 bg-slate-50 p-5 sm:p-6 md:p-8">
            <div className="flex flex-col gap-6 sm:flex-row sm:items-start sm:justify-between">
              <div className="flex min-w-0 items-start gap-4">
                <div className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-blue-600 text-2xl font-black text-white">
                  K
                </div>

                <div className="min-w-0">
                  <p className="text-xs font-black tracking-[0.18em] text-slate-500">
                    {kubifo.shortName.toUpperCase()}
                  </p>

                  <h2 className="mt-1 break-words text-xl font-black tracking-tight text-slate-900">
                    {kubifo.legalName}
                  </h2>

                  <p className="mt-2 text-sm leading-6 text-slate-500">
                    {kubifo.addressLine1}
                    <br />
                    {kubifo.addressLine2}
                  </p>

                  <p className="mt-1 break-all text-sm text-slate-500">
                    {kubifo.email} · {kubifo.website}
                  </p>
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:min-w-56 sm:text-right">
                <p className="text-xs font-black tracking-widest text-slate-500">
                  {isGerman ? "BELEGNUMMER" : "MAKBUZ NUMARASI"}
                </p>

                <p className="mt-2 break-all font-mono text-lg font-black text-slate-900">
                  {payment.receipt_number}
                </p>

                <div className="mt-3 flex sm:justify-end">
                  <StatusPill
                    tone={paymentStatusTone(
                      payment.status
                    )}
                  >
                    {paymentStatusLabel(
                      payment.status,
                      isGerman
                    )}
                  </StatusPill>
                </div>
              </div>
            </div>
          </div>

          <div className="p-5 sm:p-6 md:p-8">
            <div className="receipt-avoid-break flex flex-col gap-6 border-b border-slate-200 pb-7 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <p className="text-sm font-black tracking-widest text-blue-600">
                  {isGerman ? "ZAHLUNGSBELEG" : "ÖDEME MAKBUZU"}
                </p>

                <h1 className="mt-2 text-3xl font-black tracking-tight text-slate-950">
                  {paymentTypeLabel(
  payment.payment_type,
  isGerman
)}
                </h1>

                <p className="mt-2 text-slate-500">
                  {isGerman ? "Zahlungsdatum" : "Ödeme tarihi"}:{" "}
                  {formatDate(payment.payment_date, locale)}
                </p>
              </div>

              <div
                className={`rounded-2xl border p-5 sm:min-w-60 sm:text-right ${
                  isCancelled
                    ? "border-red-200 bg-red-50"
                    : "border-emerald-200 bg-emerald-50"
                }`}
              >
                <p
                  className={`text-sm font-bold ${
                    isCancelled
                      ? "text-red-700"
                      : "text-emerald-700"
                  }`}
                >
                  {isCancelled
                    ? isGerman ? "Stornierter Betrag" : "İptal Edilen Tutar"
                    : isGerman ? "Erhaltener Betrag" : "Tahsil Edilen Tutar"}
                </p>

                <p
                  className={`mt-2 text-3xl font-black ${
                    isCancelled
                      ? "text-red-700 line-through"
                      : "text-emerald-700"
                  }`}
                >
                  {formatEuro(payment.amount)}
                </p>
              </div>
            </div>

            <div className="receipt-avoid-break mt-7">
              <p className="text-sm font-black tracking-widest text-slate-500">
                {isGerman ? "ZAHLUNGSINFORMATIONEN" : "ÖDEME BİLGİLERİ"}
              </p>

              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <div className="rounded-2xl border border-slate-200 p-4">
                  <p className="text-sm text-slate-500">
                    {payerInfo.label}
                  </p>

                  <p className="mt-1 break-words text-lg font-black text-slate-900">
                    {payerInfo.name}
                  </p>

                  <p className="mt-1 text-sm text-slate-500">
                    {payerInfo.helperText}
                  </p>
                </div>

                <div className="rounded-2xl border border-slate-200 p-4">
                  <p className="text-sm text-slate-500">
                    {isGerman ? "Zahlungsart" : "Ödeme Türü"}
                  </p>

                  <div className="mt-3">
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

                <div className="rounded-2xl border border-slate-200 p-4">
                  <p className="text-sm text-slate-500">
                    {isGerman ? "Zahlungsweg" : "Ödeme Yöntemi"}
                  </p>

                  <div className="mt-3">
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

                <div className="rounded-2xl border border-slate-200 p-4">
                  <p className="text-sm text-slate-500">
                    {isGerman ? "Zeitraum / Monat" : "Dönem / Ay"}
                  </p>

                  <p className="mt-1 text-lg font-black text-slate-900">
                    {formatMonthLabel(
  payment.for_month,
  locale
)}
                  </p>
                </div>
              </div>
            </div>

            {payment.note && (
              <div className="receipt-avoid-break mt-7 rounded-2xl border border-slate-200 bg-slate-50 p-5">
                <p className="text-sm font-black tracking-widest text-slate-500">
                  {isGerman ? "BESCHREIBUNG / NOTIZ" : "AÇIKLAMA / NOT"}
                </p>

                <p className="mt-3 whitespace-pre-wrap leading-7 text-slate-700">
                  {payment.note}
                </p>
              </div>
            )}

            {isCancelled && (
              <div className="receipt-avoid-break mt-7 rounded-2xl border-2 border-red-300 bg-red-50 p-5 text-red-900">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <p className="text-lg font-black tracking-wide">
                    {isGerman ? "STORNIERT" : "İPTAL EDİLDİ"}
                  </p>

                  <StatusPill tone="danger">
                    {isGerman ? "Nicht in Finanzsummen enthalten" : "Finans toplamlarına dâhil değil"}
                  </StatusPill>
                </div>

                {payment.cancelled_at && (
                  <p className="mt-3 text-sm">
  {isGerman ? "Storniert am" : "İptal tarihi"}:{" "}
  {formatDate(payment.cancelled_at, locale)}
</p>
                )}

                {payment.cancellation_reason && (
                  <p className="mt-2 text-sm leading-6">
                    {isGerman ? "Stornierungsgrund" : "İptal sebebi"}:{" "}
                    {payment.cancellation_reason}
                  </p>
                )}
              </div>
            )}

            {payment.payment_method === "cash" && (
              <div className="print-only receipt-signature-section mt-8 border-t border-slate-300 pt-6">
                <div className="grid gap-8 sm:grid-cols-2">
                  <div>
                    <div className="receipt-signature-line" />

                    <p className="mt-3 text-sm font-semibold text-slate-700">
                      {isGerman ? "Empfangen von / KUBIFO-Verantwortlicher" : "Teslim Alan / KUBIFO Yetkilisi"}
                    </p>
                  </div>

                  <div>
                    <div className="receipt-signature-line" />

                    <p className="mt-3 text-sm font-semibold text-slate-700">
                      {isGerman ? "Zahlende Person / Unterschrift Erziehungsberechtigte" : "Ödeyen Kişi / Veli İmzası"}
                    </p>
                  </div>
                </div>
              </div>
            )}

            <div className="print-only receipt-footer mt-6 border-t border-slate-300 pt-4 text-center text-xs text-slate-500">
              <p className="font-semibold">
                {kubifo.registerInfo}
              </p>

              <p className="mt-2">
                {isGerman
                  ? "Dieser Beleg wurde über das KUBIFO-Verwaltungssystem erstellt."
                  : "Bu makbuz KUBIFO Yönetim Sistemi üzerinden oluşturulmuştur."}
              </p>
            </div>

            {bankOrigin.kind !== "none" && (
              <div className="no-print mt-6">
                <BankPaymentOriginNotice
                  origin={bankOrigin}
                  german={isGerman}
                />
              </div>
            )}

            <div className="no-print mt-8 flex flex-col-reverse gap-3 border-t border-slate-200 pt-6 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap">
                <Link
                  href="/odemeler"
                  className="inline-flex min-h-11 w-full items-center justify-center rounded-xl border border-slate-200 px-5 py-3 text-center font-bold text-slate-700 transition hover:bg-slate-50 sm:w-auto"
                >
                  {isGerman ? "Zurück zu Zahlungen" : "Ödemelere Dön"}
                </Link>

                {payerInfo.profileHref &&
                  payerInfo.profileLabel && (
                    <Link
                      href={payerInfo.profileHref}
                      className="inline-flex min-h-11 w-full items-center justify-center rounded-xl border border-slate-200 px-5 py-3 text-center font-bold text-slate-700 transition hover:bg-slate-50 sm:w-auto"
                    >
                      {payerInfo.profileLabel}
                    </Link>
                  )}
              </div>

              {payment.status === "posted" &&
                bankOrigin.kind === "none" && (
                <Link
                  href={`/odemeler/${payment.id}/iptal`}
                  className="inline-flex min-h-11 w-full items-center justify-center rounded-xl border border-red-200 bg-red-50 px-5 py-3 text-center font-bold text-red-700 transition hover:bg-red-100 sm:w-auto"
                >
                  {isGerman ? "Zahlung stornieren" : "Ödemeyi İptal Et"}
                </Link>
              )}
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}
