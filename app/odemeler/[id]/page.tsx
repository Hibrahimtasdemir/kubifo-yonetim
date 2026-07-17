import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAnyRole } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";
import PrintReceiptButton from "@/components/PrintReceiptButton";
import { kubifo } from "@/lib/kubifo";
import StatusPill from "@/components/ui/StatusPill";

type Payment = {
  id: string;
  student_id: string | null;
  association_member_id: string | null;
  donor_id: string | null;
  payer_name: string | null;
  payment_type: string;
  payment_method: string;
  amount: number | string;
  payment_date: string;
  for_month: string | null;
  note: string | null;
  receipt_number: string;
  status: string;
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

type PaymentDetailPageProps = {
  params: Promise<{
    id: string;
  }>;
  searchParams: Promise<{
    cancelled?: string;
    alreadyCancelled?: string;
  }>;
};

function toNumber(value: number | string | null | undefined) {
  const numberValue = Number(value ?? 0);

  return Number.isFinite(numberValue) ? numberValue : 0;
}

function toCents(value: number | string | null | undefined) {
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

function formatDate(dateValue: string) {
  return new Intl.DateTimeFormat("tr-TR", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  }).format(new Date(`${dateValue}T12:00:00`));
}

function formatMonthLabel(dateValue: string | null) {
  if (!dateValue) {
    return "—";
  }

  const [year, month] = dateValue.split("-");

  return new Intl.DateTimeFormat("tr-TR", {
    month: "long",
    year: "numeric",
  }).format(new Date(Number(year), Number(month) - 1, 1));
}

function paymentTypeLabel(paymentType: string) {
  const labels: Record<string, string> = {
    course_fee: "Eğitim Aidatı",
    membership_fee: "Üyelik Aidatı",
    donation: "Spende / Bağış",
    other: "Diğer",
  };

  return labels[paymentType] ?? paymentType;
}

function paymentMethodLabel(paymentMethod: string) {
  const labels: Record<string, string> = {
    cash: "Elden",
    manual_bank: "Manuel Banka",
  };

  return labels[paymentMethod] ?? paymentMethod;
}

function paymentStatusTone(status: string) {
  return status === "posted"
    ? ("success" as const)
    : ("danger" as const);
}

function paymentTypeTone(paymentType: string) {
  const tones = {
    course_fee: "info",
    membership_fee: "violet",
    donation: "success",
    other: "neutral",
  } as const;

  return tones[paymentType as keyof typeof tones] ?? "neutral";
}

function paymentStatusLabel(status: string) {
  return status === "posted" ? "Kaydedildi" : "İptal edildi";
}

function donorTypeLabel(type: Donor["donor_type"]) {
  return type === "organization" ? "Kurum" : "Kişi";
}

function getPayerInfo({
  payment,
  student,
  associationMember,
  donor,
}: {
  payment: Payment;
  student: Student | null;
  associationMember: AssociationMember | null;
  donor: Donor | null;
}) {
  if (payment.payment_type === "course_fee") {
    const studentName = student
      ? `${student.first_name} ${student.last_name}`.trim()
      : null;

    return {
      label: "Öğrenci",
      name: studentName ?? payment.payer_name ?? "Öğrenci bulunamadı",
      helperText: student
  ? "Eğitim aidatı ödemesi"
  : "Öğrenci kaydı bulunamadı",
      profileHref: student ? `/ogrenciler/${student.id}` : null,
      profileLabel: "Öğrenci Profiline Git",
    };
  }

  if (payment.payment_type === "membership_fee") {
    if (associationMember) {
      const memberName = associationMember.personal_data_erased
        ? "Silinmiş Üye"
        : `${associationMember.first_name} ${associationMember.last_name}`.trim();

      return {
        label: "Üye",
        name: memberName,
        helperText: associationMember.member_number
          ? `Üye No: ${associationMember.member_number}`
          : "Üyelik aidatı ödemesi",
        profileHref: "/uyeler",
        profileLabel: "Üyelere Git",
      };
    }

    return {
      label: "Üye",
      name: payment.payer_name ?? "Üye bulunamadı",
      helperText: "Üye bağlantısı bulunamadı",
      profileHref: "/uyeler",
      profileLabel: "Üyelere Git",
    };
  }

  if (payment.payment_type === "donation") {
    if (donor) {
      return {
        label: "Bağışçı",
        name: donor.personal_data_erased
          ? "Silinmiş Bağışçı"
          : donor.display_name,
        helperText: donor.personal_data_erased
          ? "Kişisel verileri silinmiş bağışçı"
          : donorTypeLabel(donor.donor_type),
        profileHref: "/bagiscilar",
        profileLabel: "Bağışçılara Git",
      };
    }

    return {
      label: "Bağışçı",
      name: payment.payer_name ?? "Bağışçı bulunamadı",
      helperText: "Bağışçı bağlantısı bulunamadı",
      profileHref: "/bagiscilar",
      profileLabel: "Bağışçılara Git",
    };
  }

  return {
    label: "Ödeyen Kişi / Kurum",
    name: payment.payer_name ?? "Belirtilmemiş",
    helperText: "Diğer ödeme",
    profileHref: null,
    profileLabel: null,
  };
}

export default async function PaymentDetailPage({
  params,
  searchParams,
}: PaymentDetailPageProps) {
  await requireAnyRole("admin", "finance");

  const { id } = await params;
  const { cancelled, alreadyCancelled } = await searchParams;

  const { data, error } = await supabaseAdmin
    .from("payments")
    .select(
      "id, student_id, association_member_id, donor_id, payer_name, payment_type, payment_method, amount, payment_date, for_month, note, receipt_number, status, cancelled_at, cancellation_reason"
    )
    .eq("id", id)
    .maybeSingle();

  if (error || !data) {
    notFound();
  }

  const payment = data as Payment;

  let student: Student | null = null;
  let associationMember: AssociationMember | null = null;
  let donor: Donor | null = null;

  if (payment.student_id) {
    const { data: studentData, error: studentError } = await supabaseAdmin
      .from("students")
      .select("id, first_name, last_name")
      .eq("id", payment.student_id)
      .maybeSingle();

    if (studentError) {
      console.error("[Makbuz öğrenci bilgisi alınamadı]", studentError);
    }

    student = studentData as Student | null;
  }

  if (payment.association_member_id) {
    const { data: memberData, error: memberError } = await supabaseAdmin
      .from("association_members")
      .select("id, member_number, first_name, last_name, personal_data_erased")
      .eq("id", payment.association_member_id)
      .maybeSingle();

    if (memberError) {
      console.error("[Makbuz üye bilgisi alınamadı]", memberError);
    }

    associationMember = memberData as AssociationMember | null;
  }

  if (payment.donor_id) {
    const { data: donorData, error: donorError } = await supabaseAdmin
      .from("donors")
      .select("id, donor_type, display_name, personal_data_erased")
      .eq("id", payment.donor_id)
      .maybeSingle();

    if (donorError) {
      console.error("[Makbuz bağışçı bilgisi alınamadı]", donorError);
    }

    donor = donorData as Donor | null;
  }

  const payerInfo = getPayerInfo({
    payment,
    student,
    associationMember,
    donor,
  });

  return (
    <main className="print-page min-h-screen bg-slate-100 p-6 text-slate-900 md:p-10">
      <div className="mx-auto max-w-4xl">
        <header className="no-print mb-8 flex flex-col gap-5 rounded-2xl bg-white p-6 shadow-sm md:flex-row md:items-center md:justify-between">
          <div>
            <Link
              href="/odemeler"
              className="text-sm font-semibold text-blue-600 hover:underline"
            >
              ← Ödemelere dön
            </Link>

            <p className="mt-5 text-sm font-bold tracking-widest text-blue-600">
              MAKBUZ DETAYI
            </p>

            <h1 className="mt-2 text-3xl font-bold">
              {payment.receipt_number}
            </h1>

            <p className="mt-2 text-slate-500">
              Ödeme kaydının tüm bilgileri ve işlem geçmişi.
            </p>
          </div>

          <div className="flex flex-col items-start gap-3 md:items-end">
            <PrintReceiptButton />

            <StatusPill
  tone={paymentStatusTone(payment.status)}
  shine={payment.status === "posted"}
  className="w-fit px-4 py-2 text-sm"
>
  {paymentStatusLabel(payment.status)}
</StatusPill>
          </div>
        </header>

        {cancelled === "1" && (
          <div className="no-print mb-6 rounded-xl border border-green-200 bg-green-50 p-4 text-green-800">
            <p className="font-bold">Ödeme başarıyla iptal edildi.</p>

            <p className="mt-1 text-sm">
              Kayıt silinmedi; geçmiş ve denetim için iptal edilmiş durumda
              saklanıyor.
            </p>
          </div>
        )}

        {alreadyCancelled === "1" && (
          <div className="no-print mb-6 rounded-xl border border-amber-200 bg-amber-50 p-4 text-amber-800">
            <p className="font-bold">Bu ödeme zaten iptal edilmiş.</p>
          </div>
        )}

        <section className="print-document receipt-shell overflow-hidden rounded-3xl bg-white shadow-sm">
          <div className="receipt-top border-b border-slate-200 bg-slate-50 p-6 md:p-8">
            <div className="flex flex-col gap-6 sm:flex-row sm:items-start sm:justify-between">
              <div className="flex items-center gap-4">
                <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-blue-600 text-2xl font-black text-white">
                  K
                </div>

                <div>
                  <p className="text-xs font-bold tracking-[0.18em] text-slate-500">
                    {kubifo.shortName.toUpperCase()}
                  </p>

                  <h2 className="mt-1 text-xl font-black tracking-tight text-slate-900">
                    {kubifo.legalName}
                  </h2>

                  <p className="mt-2 text-sm text-slate-500">
                    {kubifo.addressLine1} · {kubifo.addressLine2}
                  </p>

                  <p className="mt-1 text-sm text-slate-500">
                    {kubifo.email} · {kubifo.website}
                  </p>
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:text-right">
                <p className="text-xs font-bold tracking-widest text-slate-500">
                  MAKBUZ NUMARASI
                </p>

                <p className="mt-1 font-mono text-lg font-bold text-slate-900">
                  {payment.receipt_number}
                </p>

                <div className="mt-3 flex sm:justify-end">
  <StatusPill tone={paymentStatusTone(payment.status)}>
    {paymentStatusLabel(payment.status)}
  </StatusPill>
</div>
              </div>
            </div>
          </div>

          <div className="p-6 md:p-8">
            <div className="receipt-avoid-break flex flex-col gap-6 border-b border-slate-200 pb-7 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <p className="text-sm font-bold tracking-widest text-blue-600">
                  ÖDEME MAKBUZU
                </p>

                <h1 className="mt-2 text-3xl font-bold">
                  {paymentTypeLabel(payment.payment_type)}
                </h1>

                <p className="mt-2 text-slate-500">
                  Ödeme tarihi: {formatDate(payment.payment_date)}
                </p>
              </div>

              <div
  className={`rounded-2xl p-5 sm:min-w-[13rem] sm:text-right ${
    payment.status === "posted"
      ? "bg-green-50"
      : "border border-red-200 bg-red-50"
  }`}
>
  <p
    className={`text-sm font-semibold ${
      payment.status === "posted"
        ? "text-green-700"
        : "text-red-700"
    }`}
  >
    {payment.status === "posted"
      ? "Tahsil Edilen Tutar"
      : "İptal Edilen Tutar"}
  </p>

  <p
    className={`mt-2 text-3xl font-black ${
      payment.status === "posted"
        ? "text-green-700"
        : "text-red-700"
    }`}
  >
    {formatEuro(payment.amount)}
  </p>
</div>
            </div>

            <div className="receipt-avoid-break mt-7">
              <p className="text-sm font-bold tracking-widest text-slate-500">
                ÖDEME BİLGİLERİ
              </p>

              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                <div className="rounded-2xl border border-slate-200 p-4">
                  <p className="text-sm text-slate-500">{payerInfo.label}</p>

                  <p className="mt-1 text-lg font-bold">{payerInfo.name}</p>

                  {payerInfo.helperText && (
                    <p className="mt-1 text-sm text-slate-500">
                      {payerInfo.helperText}
                    </p>
                  )}
                </div>

                <div className="rounded-2xl border border-slate-200 p-4">
  <p className="text-sm text-slate-500">Ödeme Türü</p>

  <div className="mt-3">
    <StatusPill tone={paymentTypeTone(payment.payment_type)}>
      {paymentTypeLabel(payment.payment_type)}
    </StatusPill>
  </div>
</div>

                <div className="rounded-2xl border border-slate-200 p-4">
                  <p className="text-sm text-slate-500">Ödeme Yöntemi</p>

                  <p className="mt-1 text-lg font-bold">
                    {paymentMethodLabel(payment.payment_method)}
                  </p>
                </div>

                <div className="rounded-2xl border border-slate-200 p-4">
                 <p className="text-sm text-slate-500">Dönem / Ay</p>

                  <p className="mt-1 text-lg font-bold">
                    {formatMonthLabel(payment.for_month)}
                  </p>
                </div>
              </div>
            </div>

            {payment.note && (
              <div className="receipt-avoid-break mt-7 rounded-2xl border border-slate-200 bg-slate-50 p-5">
                <p className="text-sm font-bold tracking-widest text-slate-500">
                  AÇIKLAMA / NOT
                </p>

                <p className="mt-3 whitespace-pre-wrap leading-7 text-slate-700">
                  {payment.note}
                </p>
              </div>
            )}

            {payment.status === "cancelled" && (
              <div className="receipt-avoid-break mt-7 rounded-2xl border-2 border-red-300 bg-red-50 p-5 text-red-900">
                <p className="text-lg font-black tracking-wide">
                  İPTAL EDİLDİ
                </p>

                {payment.cancelled_at && (
                  <p className="mt-3 text-sm">
                    İptal tarihi:{" "}
                    {formatDate(payment.cancelled_at.slice(0, 10))}
                  </p>
                )}

                {payment.cancellation_reason && (
                  <p className="mt-2 text-sm">
                    İptal sebebi: {payment.cancellation_reason}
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
                      Teslim Alan / KUBIFO Yetkilisi
                    </p>
                  </div>

                  <div>
                    <div className="receipt-signature-line" />

                    <p className="mt-3 text-sm font-semibold text-slate-700">
                      Ödeyen Kişi / Veli İmzası
                    </p>
                  </div>
                </div>
              </div>
            )}

            <div className="print-only receipt-footer mt-6 border-t border-slate-300 pt-4 text-center text-xs text-slate-500">
              <p className="font-semibold">{kubifo.registerInfo}</p>

              <p className="mt-2">
                Bu makbuz KUBIFO Yönetim Sistemi üzerinden oluşturulmuştur.
              </p>
            </div>

            <div className="no-print mt-8 flex flex-col-reverse gap-3 border-t border-slate-200 pt-6 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap">
                <Link
                  href="/odemeler"
                  className="rounded-xl border border-slate-200 px-5 py-3 text-center font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Ödemelere Dön
                </Link>

                {payerInfo.profileHref && payerInfo.profileLabel && (
                  <Link
                    href={payerInfo.profileHref}
                    className="rounded-xl border border-slate-200 px-5 py-3 text-center font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    {payerInfo.profileLabel}
                  </Link>
                )}
              </div>

              {payment.status === "posted" && (
                <Link
                  href={`/odemeler/${payment.id}/iptal`}
                  className="rounded-xl bg-red-600 px-5 py-3 text-center font-semibold text-white transition hover:bg-red-700"
                >
                  Ödemeyi İptal Et
                </Link>
              )}
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}