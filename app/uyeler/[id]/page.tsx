import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAnyRole } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";
import PageHeader from "@/components/ui/PageHeader";
import StatCard from "@/components/ui/StatCard";
import SectionCard from "@/components/ui/SectionCard";
import EmptyState from "@/components/ui/EmptyState";
import StatusPill from "@/components/ui/StatusPill";
import MemberIbanReveal from "@/components/members/MemberIbanReveal";
import {
  isMembershipSupportLevel,
  membershipSupportLevelLabel,
} from "@/lib/membership/support-levels";

type AssociationMember = {
  id: string;
  member_number: string | null;
  first_name: string;
  last_name: string;
  phone: string | null;
  email: string | null;
  street_address: string | null;
  postal_code: string | null;
  city: string | null;
  joined_date: string;
  membership_support_level: string;
membership_fee_amount: number | string;
membership_fee_period: "monthly" | "yearly";
  status: "active" | "inactive";
  inactive_at: string | null;
  inactive_reason: string | null;
  note: string | null;
};

type MemberSepaMandate = {
  id: string;
  mandate_reference: string;
  account_holder: string;
  iban_last4: string;
  iban_country_code: string;
  bic: string | null;
  bank_name: string | null;
  mandate_place: string;
  mandate_signed_date: string;
  collection_day: number;
  authorization_version: string;
  is_active: boolean;
  revoked_at: string | null;
  revoked_reason: string | null;
};

/* KUBIFO_MEMBER_SEPA_DETAIL_V3 */

type Payment = {
  id: string;
  receipt_number: string;
  payment_type: string;
  payment_method: string;
  amount: number | string;
  payment_date: string;
  for_month: string | null;
  status: "posted" | "cancelled";
  cancelled_at: string | null;
  cancellation_reason: string | null;
  note: string | null;
};

type MemberDetailPageProps = {
  params: Promise<{
    id: string;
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

function formatEuro(
  amount: number | string
) {
  return new Intl.NumberFormat("de-DE", {
    style: "currency",
    currency: "EUR",
  }).format(fromCents(toCents(amount)));
}

function formatDate(
  value: string | null
) {
  if (!value) {
    return "—";
  }

  const date = new Date(
    `${value.slice(0, 10)}T12:00:00`
  );

  if (Number.isNaN(date.getTime())) {
    return "—";
  }

  return new Intl.DateTimeFormat("tr-TR", {
    dateStyle: "medium",
  }).format(date);
}

function formatMonthLabel(
  value: string | null
) {
  if (!value) {
    return "—";
  }

  const monthValue = value.slice(0, 7);
  const [year, month] =
    monthValue.split("-");

  const numericYear = Number(year);
  const numericMonth = Number(month);

  if (
    !Number.isInteger(numericYear) ||
    !Number.isInteger(numericMonth) ||
    numericMonth < 1 ||
    numericMonth > 12
  ) {
    return "—";
  }

  return new Intl.DateTimeFormat("tr-TR", {
    month: "long",
    year: "numeric",
  }).format(
    new Date(
      numericYear,
      numericMonth - 1,
      1
    )
  );
}

function periodLabel(
  period:
    AssociationMember["membership_fee_period"]
) {
  return period === "monthly"
    ? "Aylık"
    : "Yıllık";
}

function paymentMethodLabel(
  paymentMethod: string
) {
  const labels: Record<string, string> = {
    cash: "Elden",
    manual_bank: "Manuel Banka",
  };

  return (
    labels[paymentMethod] ??
    paymentMethod
  );
}

function getCurrentPeriodInBerlin() {
  const parts = new Intl.DateTimeFormat(
    "en-CA",
    {
      timeZone: "Europe/Berlin",
      year: "numeric",
      month: "2-digit",
    }
  ).formatToParts(new Date());

  const year = Number(
    parts.find(
      (part) => part.type === "year"
    )?.value
  );

  const month = Number(
    parts.find(
      (part) => part.type === "month"
    )?.value
  );

  return {
    year,
    month,
  };
}

function getExpectedFeeToDate(
  member: AssociationMember,
  currentYear: number,
  currentMonth: number
) {
  const amount = toNumber(
    member.membership_fee_amount
  );

  const joinedDate =
    member.joined_date.slice(0, 10);

  const [joinedYearText, joinedMonthText] =
    joinedDate.split("-");

  const joinedYear = Number(
    joinedYearText
  );

  const joinedMonth = Number(
    joinedMonthText
  );

  if (
    !Number.isInteger(joinedYear) ||
    !Number.isInteger(joinedMonth) ||
    joinedYear > currentYear
  ) {
    return 0;
  }

  if (
    member.membership_fee_period ===
    "yearly"
  ) {
    return amount;
  }

  const firstDueMonth =
    joinedYear === currentYear
      ? joinedMonth
      : 1;

  const dueMonthCount = Math.max(
    currentMonth - firstDueMonth + 1,
    0
  );

  return amount * dueMonthCount;
}

function getExpectedFullYearFee(
  member: AssociationMember
) {
  const amount = toNumber(
    member.membership_fee_amount
  );

  return member.membership_fee_period ===
    "monthly"
    ? amount * 12
    : amount;
}

function isPaymentForYear(
  payment: Payment,
  year: number
) {
  const relatedYear =
    payment.for_month?.slice(0, 4);

  if (relatedYear) {
    return relatedYear === String(year);
  }

  return (
    payment.payment_date.slice(0, 4) ===
    String(year)
  );
}

function getAddress(
  member: AssociationMember
) {
  const cityLine = [
    member.postal_code,
    member.city,
  ]
    .filter(Boolean)
    .join(" ");

  return [
    member.street_address,
    cityLine,
  ].filter(Boolean);
}

function formatMaskedIban(
  countryCode: string,
  last4: string,
) {
  const safeCountryCode = countryCode
    .trim()
    .toUpperCase()
    .slice(0, 2);

  const safeLast4 = last4
    .trim()
    .toUpperCase()
    .slice(-4);

  if (!safeCountryCode || !safeLast4) {
    return "••••";
  }

  return `${safeCountryCode}•• •••• •••• •••• ${safeLast4}`;
}

export default async function MemberDetailPage({
  params,
}: MemberDetailPageProps) {
  const currentUser = await requireAnyRole(
    "admin",
    "finance"
  );

  const isAdmin = currentUser.role === "admin";

  const { id } = await params;

  const [
    memberResponse,
    paymentsResponse,
    sepaResponse,
  ] = await Promise.all([
    supabaseAdmin
      .from("association_members")
      .select(
        "id, member_number, first_name, last_name, phone, email, street_address, postal_code, city, joined_date, membership_support_level, membership_fee_amount, membership_fee_period, status, inactive_at, inactive_reason, note"
      )
      .eq("id", id)
      .is("deleted_at", null)
      .maybeSingle(),

    supabaseAdmin
      .from("payments")
      .select(
        "id, receipt_number, payment_type, payment_method, amount, payment_date, for_month, status, cancelled_at, cancellation_reason, note"
      )
      .eq(
        "association_member_id",
        id
      )
      .eq(
        "payment_type",
        "membership_fee"
      )
      .order("payment_date", {
        ascending: false,
      })
      .order("receipt_number", {
        ascending: false,
      }),
  

    supabaseAdmin
      .from("association_member_sepa_mandates")
      .select(
        "id, mandate_reference, account_holder, iban_last4, iban_country_code, bic, bank_name, mandate_place, mandate_signed_date, collection_day, authorization_version, is_active, revoked_at, revoked_reason",
      )
      .eq("association_member_id", id)
      .eq("is_active", true)
      .maybeSingle(),
  ]);

  if (
    memberResponse.error ||
    !memberResponse.data
  ) {
    notFound();
  }

  if (paymentsResponse.error) {
    console.error(
      "[Üye ödeme geçmişi alınamadı]",
      paymentsResponse.error
    );
  }
  if (sepaResponse.error) {
    console.error(
      "[Üye SEPA bilgisi alınamadı]",
      sepaResponse.error,
    );
  }



  const member =
    memberResponse.data as AssociationMember;
    const supportLevel =
  isMembershipSupportLevel(
    member.membership_support_level
  )
    ? member.membership_support_level
    : "custom";

const supportLevelLabel =
  membershipSupportLevelLabel(supportLevel);
  const sepaMandate =
    (sepaResponse.data ??
      null) as MemberSepaMandate | null;

  const maskedIban = sepaMandate
    ? formatMaskedIban(
        sepaMandate.iban_country_code,
        sepaMandate.iban_last4,
      )
    : null;



  const payments =
    (paymentsResponse.data ??
      []) as Payment[];

  const postedPayments =
    payments.filter(
      (payment) =>
        payment.status === "posted"
    );

  const cancelledPaymentCount =
    payments.filter(
      (payment) =>
        payment.status === "cancelled"
    ).length;

  const {
    year: currentYear,
    month: currentMonth,
  } = getCurrentPeriodInBerlin();

  const currentYearPayments =
    postedPayments.filter(
      (payment) =>
        isPaymentForYear(
          payment,
          currentYear
        )
    );

  const currentYearPaid =
    fromCents(
      currentYearPayments.reduce(
        (total, payment) =>
          total +
          toCents(payment.amount),
        0
      )
    );

  const lifetimePaid =
    fromCents(
      postedPayments.reduce(
        (total, payment) =>
          total +
          toCents(payment.amount),
        0
      )
    );

  const expectedFeeToDate =
    getExpectedFeeToDate(
      member,
      currentYear,
      currentMonth
    );

  const expectedFullYearFee =
    getExpectedFullYearFee(member);

  const balance =
    fromCents(
      toCents(expectedFeeToDate) -
        toCents(currentYearPaid)
    );

  const balanceAbsolute =
    Math.abs(balance);

  const balanceTone =
    balance > 0
      ? "amber"
      : "emerald";

  const balanceDescription =
    balance > 0
      ? "Bugüne kadar beklenen aidata göre eksik"
      : balance < 0
        ? "Bugüne kadar beklenen aidata göre fazla ödeme"
        : "Bugüne kadar aidat dengede";

  const lastPayment =
    postedPayments[0] ?? null;

  const memberFullName =
    `${member.first_name} ${member.last_name}`.trim();

  const addressLines =
    getAddress(member);

  return (
    <main className="min-h-screen overflow-x-clip bg-slate-100 p-4 text-slate-900 sm:p-6 md:p-10">
      <div className="mx-auto max-w-7xl">
        <PageHeader
          eyebrow="ÜYE DETAYI"
          title={
            <div className="flex flex-wrap items-center gap-3">
              <span className="min-w-0 break-words">
                {memberFullName}
              </span>

              <StatusPill
                tone={
                  member.status ===
                  "active"
                    ? "success"
                    : "neutral"
                }
              >
                {member.status === "active"
                  ? "Aktif"
                  : "Pasif"}
              </StatusPill>
            </div>
          }
          description={
            <>
              Üye bilgileri, aidat planı ve
              ödeme geçmişi tek ekranda
              yönetilir.
              {member.member_number && (
                <span className="mt-1 block font-semibold text-slate-700">
                  Üye No:{" "}
                  {member.member_number}
                </span>
              )}
            </>
          }
          actions={
            <>
              <Link
                href="/uyeler"
                className="inline-flex min-h-11 items-center justify-center rounded-xl border border-slate-200 bg-white px-5 py-3 text-center text-sm font-bold text-slate-700 transition hover:bg-slate-50"
              >
                Üyelere Dön
              </Link>
{member.status === "active" && (
  <Link
    href={`/uyeler/${member.id}/aidat-duzenle`}
    className="inline-flex min-h-11 items-center justify-center rounded-xl border border-[#264253]/20 bg-[#edf4f7] px-5 py-3 text-center text-sm font-bold text-[#264253] transition hover:bg-[#dfecef]"
  >
    Aidat Planını Düzenle
  </Link>
)}
              {member.status ===
                "active" && (
                <Link
                  href={`/odemeler/yeni?paymentType=membership_fee&memberId=${member.id}`}
                  className="inline-flex min-h-11 items-center justify-center rounded-xl bg-emerald-600 px-5 py-3 text-center text-sm font-bold text-white transition hover:bg-emerald-700"
                >
                  + Üyelik Ödemesi Kaydet
                </Link>
              )}

            </>
          }
        />

        {paymentsResponse.error && (
          <div
            role="alert"
            className="mb-6 rounded-2xl border border-amber-200 bg-amber-50 p-5 text-amber-950"
          >
            <p className="font-black">
              Ödeme geçmişi tam olarak
              görüntülenemedi.
            </p>

            <p className="mt-2 text-sm leading-6">
              Üye bilgileri açıldı ancak
              ödeme sorgusunda hata oluştu.
              Terminal mesajını kontrol et.
            </p>
          </div>
        )}

        {member.status ===
          "inactive" && (
          <div className="mb-6 rounded-2xl border border-amber-200 bg-amber-50 p-5 text-amber-950">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <p className="font-black">
                  Bu üye pasif durumda.
                </p>

                <p className="mt-2 text-sm leading-6">
                  Yeni üyelik ödemesi
                  kaydedilmeden önce üyenin
                  durumu kontrol edilmelidir.
                </p>
              </div>

              <StatusPill tone="warning">
                Pasif Üye
              </StatusPill>
            </div>

            {(member.inactive_at ||
              member.inactive_reason) && (
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                <div className="rounded-xl border border-amber-200 bg-white/70 p-4">
                  <p className="text-xs font-black tracking-wider text-amber-800">
                    PASİFE ALINMA TARİHİ
                  </p>

                  <p className="mt-2 font-bold">
                    {formatDate(
                      member.inactive_at
                    )}
                  </p>
                </div>

                <div className="rounded-xl border border-amber-200 bg-white/70 p-4">
                  <p className="text-xs font-black tracking-wider text-amber-800">
                    PASİFE ALMA NEDENİ
                  </p>

                  <p className="mt-2 font-bold">
                    {member.inactive_reason ??
                      "—"}
                  </p>
                </div>
              </div>
            )}
          </div>
        )}

        <section className="mb-8 grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
  title="AİDAT PLANI"
  value={formatEuro(
    member.membership_fee_amount
  )}
  description={`${supportLevelLabel} · ${periodLabel(
    member.membership_fee_period
  )}`}
  tone="brand"
/>

          <StatCard
            title={`${currentYear} ÖDENEN`}
            value={formatEuro(
              currentYearPaid
            )}
            description={`${currentYearPayments.length} geçerli üyelik aidatı kaydı`}
            tone="blue"
          />

          <StatCard
            title="BUGÜNE KADAR BEKLENEN"
            value={formatEuro(
              expectedFeeToDate
            )}
            description={`Üyelik başlangıcı ve ${currentMonth}. ay sonuna göre`}
            tone="slate"
          />

          <StatCard
            title="AİDAT BAKİYESİ"
            value={formatEuro(
              balanceAbsolute
            )}
            description={
              balanceDescription
            }
            tone={balanceTone}
          />
        </section>

        <section className="mb-8 grid gap-6 xl:grid-cols-[0.9fr_1.1fr]">
          <SectionCard
            eyebrow="ÜYE BİLGİLERİ"
            title="İletişim ve üyelik bilgileri"
            description="Üyenin temel iletişim bilgileri ve aidat planı."
          >
            <dl className="grid gap-4 sm:grid-cols-2">
              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                <dt className="text-xs font-black tracking-wider text-slate-500">
                  AD SOYAD
                </dt>

                <dd className="mt-2 break-words font-bold text-slate-900">
                  {memberFullName}
                </dd>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                <dt className="text-xs font-black tracking-wider text-slate-500">
                  ÜYE NUMARASI
                </dt>

                <dd className="mt-2 break-words font-mono font-bold text-slate-900">
                  {member.member_number ??
                    "—"}
                </dd>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                <dt className="text-xs font-black tracking-wider text-slate-500">
                  TELEFON
                </dt>

                <dd className="mt-2 break-words font-bold text-slate-900">
                  {member.phone ? (
                    <a
                      href={`tel:${member.phone}`}
                      className="text-blue-700 hover:underline"
                    >
                      {member.phone}
                    </a>
                  ) : (
                    "—"
                  )}
                </dd>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                <dt className="text-xs font-black tracking-wider text-slate-500">
                  E-POSTA
                </dt>

                <dd className="mt-2 break-all font-bold text-slate-900">
                  {member.email ? (
                    <a
                      href={`mailto:${member.email}`}
                      className="text-blue-700 hover:underline"
                    >
                      {member.email}
                    </a>
                  ) : (
                    "—"
                  )}
                </dd>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 sm:col-span-2">
                <dt className="text-xs font-black tracking-wider text-slate-500">
                  ADRES
                </dt>

                <dd className="mt-2 font-bold leading-6 text-slate-900">
                  {addressLines.length >
                  0
                    ? addressLines.map(
                        (line) => (
                          <span
                            key={line}
                            className="block"
                          >
                            {line}
                          </span>
                        )
                      )
                    : "—"}
                </dd>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                <dt className="text-xs font-black tracking-wider text-slate-500">
                  ÜYELİK BAŞLANGICI
                </dt>

                <dd className="mt-2 font-bold text-slate-900">
                  {formatDate(
                    member.joined_date
                  )}
                </dd>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                <dt className="text-xs font-black tracking-wider text-slate-500">
                  YILLIK AİDAT PLANI
                </dt>

                <dd className="mt-2 font-bold text-emerald-700">
                  {formatEuro(
                    expectedFullYearFee
                  )}
                </dd>
              </div>
            </dl>

            {member.note && (
              <div className="mt-5 rounded-2xl border border-blue-100 bg-blue-50 p-4">
                <p className="text-xs font-black tracking-wider text-blue-700">
                  ÜYE NOTU
                </p>

                <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-blue-950">
                  {member.note}
                </p>
              </div>
            )}
          </SectionCard>

          <SectionCard
            eyebrow="AİDAT ÖZETİ"
            title={`${currentYear} üyelik aidatı durumu`}
            description="Sadece geçerli üyelik aidatı ödemeleri hesaba katılır."
          >
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="rounded-2xl border border-slate-200 p-5">
                <p className="text-xs font-black tracking-wider text-slate-500">
                  SON GEÇERLİ ÖDEME
                </p>

                <p className="mt-3 text-xl font-black text-slate-950">
                  {lastPayment
                    ? formatDate(
                        lastPayment.payment_date
                      )
                    : "—"}
                </p>

                <p className="mt-2 text-sm text-slate-500">
                  {lastPayment
                    ? `${formatEuro(
                        lastPayment.amount
                      )} · ${lastPayment.receipt_number}`
                    : "Henüz geçerli ödeme bulunmuyor."}
                </p>
              </div>

              <div className="rounded-2xl border border-slate-200 p-5">
                <p className="text-xs font-black tracking-wider text-slate-500">
                  TÜM ZAMANLARDA ÖDENEN
                </p>

                <p className="mt-3 text-xl font-black text-blue-800">
                  {formatEuro(
                    lifetimePaid
                  )}
                </p>

                <p className="mt-2 text-sm text-slate-500">
                  {postedPayments.length} geçerli kayıt
                  {cancelledPaymentCount >
                    0 &&
                    ` · ${cancelledPaymentCount} iptal`}
                </p>
              </div>
            </div>

            <div
              className={`mt-5 rounded-2xl border p-5 ${
                balance > 0
                  ? "border-amber-200 bg-amber-50 text-amber-950"
                  : "border-emerald-200 bg-emerald-50 text-emerald-950"
              }`}
            >
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <p className="font-black">
                    {balance > 0
                      ? "Aidat bakiyesi bulunuyor"
                      : balance < 0
                        ? "Fazla ödeme bulunuyor"
                        : "Aidat dengede"}
                  </p>

                  <p className="mt-2 text-sm leading-6">
                    {balance > 0
                      ? `${currentYear} yılı için bugüne kadar beklenen aidattan ${formatEuro(
                          balanceAbsolute
                        )} eksik ödeme bulunuyor.`
                      : balance < 0
                        ? `${currentYear} yılı için bugüne kadar beklenen aidattan ${formatEuro(
                            balanceAbsolute
                          )} fazla ödeme bulunuyor.`
                        : `${currentYear} yılı için bugüne kadar beklenen aidat tamamen karşılanmış.`}
                  </p>
                </div>

                <StatusPill
                  tone={
                    balance > 0
                      ? "warning"
                      : "success"
                  }
                >
                  {balance > 0
                    ? "Eksik"
                    : balance < 0
                      ? "Fazla"
                      : "Tamamlandı"}
                </StatusPill>
              </div>
            </div>

            <p className="mt-4 text-xs leading-5 text-slate-500">
              Hesaplama takvim yılı,
              üyelik başlangıç tarihi ve
              aidat periyodu temel alınarak
              yapılır. İptal edilmiş
              ödemeler toplama dahil edilmez.
            </p>
          </SectionCard>
        </section>
        <SectionCard
          className="mb-8"
          eyebrow="SEPA / BANKA"
          title="Otomatik tahsilat bilgileri"
          description="Tam IBAN yalnızca yetkili kullanıcı istediğinde çözülür; varsayılan görünüm maskelidir."
        >
          {sepaResponse.error ? (
            <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm font-semibold text-amber-900">
              SEPA bilgisi şu anda görüntülenemedi.
            </div>
          ) : sepaMandate && maskedIban ? (
            <div className="grid gap-4 lg:grid-cols-[minmax(0,1.15fr)_minmax(280px,.85fr)]">
              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs font-black tracking-wider text-slate-500">
                      IBAN
                    </p>

                    <div className="mt-2">
                      <MemberIbanReveal
                        memberId={member.id}
                        maskedIban={maskedIban}
                      />
                    </div>
                  </div>

                  <StatusPill tone="success">
                    SEPA Aktif
                  </StatusPill>
                </div>

                <div className="mt-5 rounded-xl border border-blue-100 bg-blue-50 p-4 text-xs font-semibold leading-5 text-blue-900">
                  “IBAN&apos;ı Göster” işlemi audit log&apos;a kaydedilir. Tam IBAN normal sayfa verisine veya işlem geçmişine yazılmaz.
                </div>
              </div>

              <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-1">
                <div className="rounded-2xl border border-slate-200 bg-white p-4">
                  <dt className="text-xs font-black tracking-wider text-slate-500">
                    HESAP SAHİBİ
                  </dt>
                  <dd className="mt-2 font-bold text-slate-900">
                    {sepaMandate.account_holder}
                  </dd>
                </div>

                <div className="rounded-2xl border border-slate-200 bg-white p-4">
                  <dt className="text-xs font-black tracking-wider text-slate-500">
                    MANDAT REFERANSI
                  </dt>
                  <dd className="mt-2 break-all font-mono text-sm font-bold text-slate-900">
                    {sepaMandate.mandate_reference}
                  </dd>
                </div>

                <div className="rounded-2xl border border-slate-200 bg-white p-4">
                  <dt className="text-xs font-black tracking-wider text-slate-500">
                    BIC / BANKA
                  </dt>
                  <dd className="mt-2 font-bold text-slate-900">
                    {[sepaMandate.bic, sepaMandate.bank_name]
                      .filter(Boolean)
                      .join(" · ") || "—"}
                  </dd>
                </div>

                <div className="rounded-2xl border border-slate-200 bg-white p-4">
                  <dt className="text-xs font-black tracking-wider text-slate-500">
                    TALİMAT
                  </dt>
                  <dd className="mt-2 font-bold text-slate-900">
                    {formatDate(
                      sepaMandate.mandate_signed_date,
                    )}
                    {" · "}
                    {sepaMandate.mandate_place}
                    {" · "}
                    Her ayın {sepaMandate.collection_day}. günü
                  </dd>
                </div>
              </dl>
            </div>
          ) : (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-6">
              <p className="font-black text-slate-800">
                Bu üye için SEPA bilgisi yok.
              </p>
              <p className="mt-2 text-sm leading-6 text-slate-500">
                Üye aidatı havale, elden veya başka bir yöntemle takip edilebilir.
              </p>
            </div>
          )}
        </SectionCard>



        <SectionCard
          eyebrow="ÖDEME GEÇMİŞİ"
          title="Üyelik aidatı ödemeleri"
          description="Bu üyeye bağlı geçerli ve iptal edilmiş üyelik aidatı kayıtları."
          actions={
            <div className="rounded-2xl bg-blue-50 px-4 py-3 text-center">
              <p className="text-xs font-black tracking-widest text-blue-700">
                KAYIT
              </p>

              <p className="mt-1 text-2xl font-black text-blue-900">
                {payments.length}
              </p>
            </div>
          }
        >
          {payments.length > 0 ? (
            <div className="grid gap-4">
              {payments.map(
                (payment) => (
                  <article
                    key={payment.id}
                    className={`rounded-2xl border p-5 ${
                      payment.status ===
                      "cancelled"
                        ? "border-red-200 bg-red-50/50"
                        : "border-slate-200 bg-white"
                    }`}
                  >
                    <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-3">
                          <Link
                            href={`/odemeler/${payment.id}`}
                            className="break-all font-mono text-sm font-black text-blue-700 hover:underline"
                          >
                            {payment.receipt_number}
                          </Link>

                          <StatusPill
                            tone={
                              payment.status ===
                              "posted"
                                ? "success"
                                : "danger"
                            }
                          >
                            {payment.status ===
                            "posted"
                              ? "Kaydedildi"
                              : "İptal edildi"}
                          </StatusPill>
                        </div>

                        {payment.note && (
                          <p className="mt-2 max-w-2xl whitespace-pre-wrap text-sm leading-6 text-slate-500">
                            {payment.note}
                          </p>
                        )}
                      </div>

                      <p
                        className={`shrink-0 text-2xl font-black ${
                          payment.status ===
                          "posted"
                            ? "text-emerald-700"
                            : "text-red-700 line-through"
                        }`}
                      >
                        {formatEuro(
                          payment.amount
                        )}
                      </p>
                    </div>

                    <dl className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                      <div className="rounded-xl bg-slate-50 p-3">
                        <dt className="text-xs font-black tracking-wider text-slate-500">
                          DÖNEM / AY
                        </dt>

                        <dd className="mt-2 font-bold text-slate-900">
                          {formatMonthLabel(
                            payment.for_month
                          )}
                        </dd>
                      </div>

                      <div className="rounded-xl bg-slate-50 p-3">
                        <dt className="text-xs font-black tracking-wider text-slate-500">
                          ÖDEME TARİHİ
                        </dt>

                        <dd className="mt-2 font-bold text-slate-900">
                          {formatDate(
                            payment.payment_date
                          )}
                        </dd>
                      </div>

                      <div className="rounded-xl bg-slate-50 p-3">
                        <dt className="text-xs font-black tracking-wider text-slate-500">
                          YÖNTEM
                        </dt>

                        <dd className="mt-2 font-bold text-slate-900">
                          {paymentMethodLabel(
                            payment.payment_method
                          )}
                        </dd>
                      </div>

                      <div className="rounded-xl bg-slate-50 p-3">
                        <dt className="text-xs font-black tracking-wider text-slate-500">
                          DURUM
                        </dt>

                        <dd className="mt-2 font-bold text-slate-900">
                          {payment.status ===
                          "posted"
                            ? "Geçerli ödeme"
                            : "İptal edilmiş ödeme"}
                        </dd>
                      </div>
                    </dl>

                    {payment.status ===
                      "cancelled" && (
                      <div className="mt-4 rounded-xl border border-red-200 bg-red-50 p-4 text-red-900">
                        <p className="text-xs font-black tracking-wider">
                          İPTAL BİLGİSİ
                        </p>

                        <p className="mt-2 text-sm leading-6">
                          {payment.cancellation_reason ??
                            "İptal sebebi belirtilmemiş."}
                        </p>

                        {payment.cancelled_at && (
                          <p className="mt-2 text-xs text-red-700">
                            İptal tarihi:{" "}
                            {formatDate(
                              payment.cancelled_at
                            )}
                          </p>
                        )}
                      </div>
                    )}

                    <div className="mt-5 flex justify-end border-t border-slate-200 pt-4">
                      <Link
                        href={`/odemeler/${payment.id}`}
                        className="inline-flex min-h-11 w-full items-center justify-center rounded-xl border border-blue-200 bg-blue-50 px-4 py-2 text-sm font-bold text-blue-700 transition hover:bg-blue-100 sm:w-auto"
                      >
                        Makbuzu Aç
                      </Link>
                    </div>
                  </article>
                )
              )}
            </div>
          ) : (
            <EmptyState
              title="Henüz üyelik aidatı ödemesi bulunmuyor"
              description="Bu üyeye ait ilk üyelik aidatı kaydı oluşturulduğunda burada görüntülenecektir."
              action={
                member.status ===
                "active" ? (
                  <Link
                    href="/odemeler/yeni"
                    className="inline-flex min-h-11 items-center justify-center rounded-xl bg-emerald-600 px-5 py-3 text-sm font-bold text-white transition hover:bg-emerald-700"
                  >
                    İlk Üyelik Ödemesini Kaydet
                  </Link>
                ) : undefined
              }
            />
          )}
        </SectionCard>

        {isAdmin && (
          <SectionCard
            className="mt-8 border-red-200 bg-red-50/40"
            eyebrow="KRİTİK İŞLEMLER"
            title="Üye kaydı üzerinde dikkat gerektiren işlemler"
            description="Kalıcı silme öncesinde bağlı ödeme ve üyelik geçmişi kontrol edilir."
            actions={
              <Link
                href={`/uyeler/${member.id}/sil`}
                className="inline-flex min-h-11 items-center justify-center rounded-xl border border-red-200 bg-white px-5 py-3 text-center text-sm font-bold text-red-700 transition hover:bg-red-100"
              >
                Silme Kontrolüne Git
              </Link>
            }
          >
            <p className="text-sm leading-6 text-red-800">
              Bu alan yalnızca yönetici hesabında görünür. Üye kaydı silinmeden
              önce ödeme geçmişi ve kişisel veri etkileri ayrı onay ekranında
              gösterilir.
            </p>
          </SectionCard>
        )}
      </div>
    </main>
  );
}