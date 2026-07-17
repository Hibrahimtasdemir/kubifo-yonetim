import Link from "next/link";
import { requireAnyRole } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";
import PageHeader from "@/components/ui/PageHeader";
import StatCard from "@/components/ui/StatCard";
import SectionCard from "@/components/ui/SectionCard";
import EmptyState from "@/components/ui/EmptyState";
import StatusPill from "@/components/ui/StatusPill";

type PaymentStatus = "posted" | "cancelled";
type PaymentMethod = "cash" | "manual_bank";
type PaymentType =
  | "course_fee"
  | "membership_fee"
  | "donation"
  | "other";

type PaymentRow = {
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
  status: PaymentStatus;
  cancelled_at: string | null;
  cancellation_reason: string | null;
};

type StudentRow = {
  id: string;
  first_name: string;
  last_name: string;
};

type AssociationMemberRow = {
  id: string;
  member_number: string | null;
  first_name: string;
  last_name: string;
  personal_data_erased: boolean;
};

type DonorRow = {
  id: string;
  donor_type: "person" | "organization";
  display_name: string;
  personal_data_erased: boolean;
};

type PaymentsPageProps = {
  searchParams: Promise<{
    month?: string;
    paymentType?: string;
    paymentMethod?: string;
    paymentStatus?: string;
    success?: string;
    q?: string;
  }>;
};

const PAYMENT_TYPES: PaymentType[] = [
  "course_fee",
  "membership_fee",
  "donation",
  "other",
];

const PAYMENT_METHODS: PaymentMethod[] = [
  "cash",
  "manual_bank",
];

const PAYMENT_STATUSES: PaymentStatus[] = [
  "posted",
  "cancelled",
];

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

function isValidMonth(value: string | undefined): value is string {
  return (
    typeof value === "string" &&
    /^\d{4}-(0[1-9]|1[0-2])$/.test(value)
  );
}

function normalizePaymentType(
  value: string | undefined
): PaymentType | "" {
  return PAYMENT_TYPES.includes(value as PaymentType)
    ? (value as PaymentType)
    : "";
}

function normalizePaymentMethod(
  value: string | undefined
): PaymentMethod | "" {
  return PAYMENT_METHODS.includes(value as PaymentMethod)
    ? (value as PaymentMethod)
    : "";
}

function normalizePaymentStatus(
  value: string | undefined
): PaymentStatus | "" {
  return PAYMENT_STATUSES.includes(value as PaymentStatus)
    ? (value as PaymentStatus)
    : "";
}

function paymentTypeLabel(paymentType: string) {
  const labels: Record<string, string> = {
    course_fee: "Eğitim Aidatı",
    membership_fee: "Üyelik Aidatı",
    donation: "Spende / Bağış",
    other: "Diğer Gelir",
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

function paymentTypeTone(paymentType: string) {
  const tones = {
    course_fee: "info",
    membership_fee: "violet",
    donation: "success",
    other: "neutral",
  } as const;

  return tones[paymentType as keyof typeof tones] ?? "neutral";
}

function paymentMethodTone(paymentMethod: string) {
  return paymentMethod === "cash"
    ? ("warning" as const)
    : ("info" as const);
}

function paymentStatusTone(status: PaymentStatus) {
  return status === "posted"
    ? ("success" as const)
    : ("danger" as const);
}

function paymentStatusLabel(status: PaymentStatus) {
  return status === "posted"
    ? "Geçerli"
    : "İptal edildi";
}

function donorTypeLabel(type: DonorRow["donor_type"]) {
  return type === "organization" ? "Kurum" : "Kişi";
}

function getSuccessMessage(success?: string) {
  const messages: Record<
    string,
    {
      title: string;
      description: string;
      tone: "success" | "warning";
    }
  > = {
    "1": {
      title: "Ödeme başarıyla kaydedildi.",
      description:
        "Makbuz numarası otomatik oluşturuldu ve ödeme hareketlerine eklendi.",
      tone: "success",
    },
    "payment-created": {
      title: "Ödeme başarıyla kaydedildi.",
      description:
        "Makbuz numarası otomatik oluşturuldu ve ödeme hareketlerine eklendi.",
      tone: "success",
    },
    "payment-cancelled": {
      title: "Ödeme iptal edildi.",
      description:
        "Kayıt silinmedi; işlem geçmişi korunarak finans toplamlarından çıkarıldı.",
      tone: "warning",
    },
  };

  return success ? messages[success] ?? null : null;
}

function buildMemberName(member: AssociationMemberRow) {
  if (member.personal_data_erased) {
    return "Silinmiş Üye";
  }

  const fullName =
    `${member.first_name} ${member.last_name}`.trim();

  return member.member_number
    ? `${fullName} · ${member.member_number}`
    : fullName;
}

function getPayerDisplayInfo({
  payment,
  studentById,
  memberById,
  donorById,
}: {
  payment: PaymentRow;
  studentById: Map<string, string>;
  memberById: Map<string, string>;
  donorById: Map<string, string>;
}) {
  if (payment.payment_type === "course_fee") {
    const studentName = payment.student_id
      ? studentById.get(payment.student_id)
      : null;

    return {
      label: "Öğrenci",
      name:
        studentName ??
        payment.payer_name ??
        "Öğrenci bulunamadı",
    };
  }

  if (payment.payment_type === "membership_fee") {
    const memberName = payment.association_member_id
      ? memberById.get(payment.association_member_id)
      : null;

    return {
      label: "Üye",
      name:
        memberName ??
        payment.payer_name ??
        "Üye bulunamadı",
    };
  }

  if (payment.payment_type === "donation") {
    const donorName = payment.donor_id
      ? donorById.get(payment.donor_id)
      : null;

    return {
      label: "Bağışçı",
      name:
        donorName ??
        payment.payer_name ??
        "Bağışçı bulunamadı",
    };
  }

  return {
    label: "Ödeyen",
    name: payment.payer_name ?? "Belirtilmemiş",
  };
}

function paymentDetailLinks(payment: PaymentRow) {
  const links = [
    {
      href: `/odemeler/${payment.id}`,
      label: "Makbuz Detayı",
      className: "text-blue-700",
    },
  ];

  if (payment.student_id) {
    links.push({
      href: `/ogrenciler/${payment.student_id}`,
      label: "Öğrenciye Git",
      className: "text-slate-600",
    });
  }

  if (payment.association_member_id) {
    links.push({
      href: `/uyeler/${payment.association_member_id}`,
      label: "Üye Detayı",
      className: "text-violet-700",
    });
  }

  if (payment.donor_id) {
    links.push({
      href: `/bagiscilar/${payment.donor_id}`,
      label: "Bağışçı Detayı",
      className: "text-emerald-700",
    });
  }

  return links;
}

export default async function PaymentsPage({
  searchParams,
}: PaymentsPageProps) {
  await requireAnyRole("admin", "finance");

  const {
    month,
    paymentType,
    paymentMethod,
    paymentStatus,
    success,
    q,
  } = await searchParams;

  const selectedMonth = isValidMonth(month) ? month : "";
  const selectedPaymentType =
    normalizePaymentType(paymentType);
  const selectedPaymentMethod =
    normalizePaymentMethod(paymentMethod);
  const selectedPaymentStatus =
    normalizePaymentStatus(paymentStatus);
  const rawSearchQuery = q?.trim() ?? "";
  const searchQuery =
    rawSearchQuery.toLocaleLowerCase("tr-TR");

  const [
    paymentsResponse,
    studentsResponse,
    membersResponse,
    donorsResponse,
  ] = await Promise.all([
    supabaseAdmin
      .from("payments")
      .select(
        "id, student_id, association_member_id, donor_id, payer_name, payment_type, payment_method, amount, payment_date, for_month, note, receipt_number, status, cancelled_at, cancellation_reason"
      )
      .order("payment_date", { ascending: false })
      .order("receipt_number", { ascending: false }),

    supabaseAdmin
      .from("students")
      .select("id, first_name, last_name"),

    supabaseAdmin
      .from("association_members")
      .select(
        "id, member_number, first_name, last_name, personal_data_erased"
      ),

    supabaseAdmin
      .from("donors")
      .select(
        "id, donor_type, display_name, personal_data_erased"
      ),
  ]);

  const databaseError =
    paymentsResponse.error ||
    studentsResponse.error ||
    membersResponse.error ||
    donorsResponse.error;

  if (databaseError) {
    console.error(
      "[Ödemeler sayfası veritabanı hatası]",
      {
        paymentsError: paymentsResponse.error,
        studentsError: studentsResponse.error,
        membersError: membersResponse.error,
        donorsError: donorsResponse.error,
      }
    );
  }

  const payments =
    (paymentsResponse.data ?? []) as PaymentRow[];
  const students =
    (studentsResponse.data ?? []) as StudentRow[];
  const members =
    (membersResponse.data ?? []) as AssociationMemberRow[];
  const donors =
    (donorsResponse.data ?? []) as DonorRow[];

  const studentById = new Map(
    students.map((student) => [
      student.id,
      `${student.first_name} ${student.last_name}`.trim(),
    ])
  );

  const memberById = new Map(
    members.map((member) => [
      member.id,
      buildMemberName(member),
    ])
  );

  const donorById = new Map(
    donors.map((donor) => [
      donor.id,
      donor.personal_data_erased
        ? "Silinmiş Bağışçı"
        : `${donor.display_name} · ${donorTypeLabel(
            donor.donor_type
          )}`,
    ])
  );

  const filteredPayments = payments.filter((payment) => {
    const matchesMonth =
      !selectedMonth ||
      payment.payment_date.startsWith(selectedMonth);

    const matchesType =
      !selectedPaymentType ||
      payment.payment_type === selectedPaymentType;

    const matchesMethod =
      !selectedPaymentMethod ||
      payment.payment_method === selectedPaymentMethod;

    const matchesStatus =
      !selectedPaymentStatus ||
      payment.status === selectedPaymentStatus;

    const payerInfo = getPayerDisplayInfo({
      payment,
      studentById,
      memberById,
      donorById,
    });

    const searchableText = [
      payment.receipt_number,
      payerInfo.name,
      payerInfo.label,
      payment.payer_name ?? "",
      payment.note ?? "",
      payment.cancellation_reason ?? "",
    ]
      .join(" ")
      .toLocaleLowerCase("tr-TR");

    const matchesSearch =
      !searchQuery ||
      searchableText.includes(searchQuery);

    return (
      matchesMonth &&
      matchesType &&
      matchesMethod &&
      matchesStatus &&
      matchesSearch
    );
  });

  const postedPayments = filteredPayments.filter(
    (payment) => payment.status === "posted"
  );

  const cancelledPayments = filteredPayments.filter(
    (payment) => payment.status === "cancelled"
  );

  const totalCollected = fromCents(
    postedPayments.reduce(
      (total, payment) =>
        total + toCents(payment.amount),
      0
    )
  );

  const courseFeeTotal = fromCents(
    postedPayments
      .filter(
        (payment) =>
          payment.payment_type === "course_fee"
      )
      .reduce(
        (total, payment) =>
          total + toCents(payment.amount),
        0
      )
  );

  const membershipFeeTotal = fromCents(
    postedPayments
      .filter(
        (payment) =>
          payment.payment_type === "membership_fee"
      )
      .reduce(
        (total, payment) =>
          total + toCents(payment.amount),
        0
      )
  );

  const donationTotal = fromCents(
    postedPayments
      .filter(
        (payment) =>
          payment.payment_type === "donation"
      )
      .reduce(
        (total, payment) =>
          total + toCents(payment.amount),
        0
      )
  );

  const otherIncomeTotal = fromCents(
    postedPayments
      .filter(
        (payment) =>
          payment.payment_type === "other"
      )
      .reduce(
        (total, payment) =>
          total + toCents(payment.amount),
        0
      )
  );

  const cashTotal = fromCents(
    postedPayments
      .filter(
        (payment) =>
          payment.payment_method === "cash"
      )
      .reduce(
        (total, payment) =>
          total + toCents(payment.amount),
        0
      )
  );

  const manualBankTotal = fromCents(
    postedPayments
      .filter(
        (payment) =>
          payment.payment_method === "manual_bank"
      )
      .reduce(
        (total, payment) =>
          total + toCents(payment.amount),
        0
      )
  );

  const hasActiveFilter = Boolean(
    selectedMonth ||
      selectedPaymentType ||
      selectedPaymentMethod ||
      selectedPaymentStatus ||
      searchQuery
  );

  const paymentSummaryCards = [
    {
      title: "TOPLAM TAHSİLAT",
      value: formatEuro(totalCollected),
      description:
        "Filtredeki iptal edilmemiş ödeme toplamı",
      tone: "emerald",
    },
    {
      title: "GEÇERLİ KAYIT",
      value: postedPayments.length.toString(),
      description: `${filteredPayments.length} sonuç içinde geçerli ödeme`,
      tone: "brand",
    },
    {
      title: "ELDEN TAHSİLAT",
      value: formatEuro(cashTotal),
      description:
        "Elden ödeme yöntemiyle kaydedilenler",
      tone: "amber",
    },
    {
      title: "MANUEL BANKA",
      value: formatEuro(manualBankTotal),
      description:
        "Banka hareketi kontrol edilerek kaydedilenler",
      tone: "blue",
    },
  ] as const;

  const paymentTypeSummaries = [
    {
      label: "Eğitim Aidatı",
      amount: courseFeeTotal,
      count: postedPayments.filter(
        (payment) =>
          payment.payment_type === "course_fee"
      ).length,
      tone: "info" as const,
      className:
        "border-blue-200 bg-blue-50 text-blue-900",
    },
    {
      label: "Üyelik Aidatı",
      amount: membershipFeeTotal,
      count: postedPayments.filter(
        (payment) =>
          payment.payment_type === "membership_fee"
      ).length,
      tone: "violet" as const,
      className:
        "border-violet-200 bg-violet-50 text-violet-900",
    },
    {
      label: "Bağış",
      amount: donationTotal,
      count: postedPayments.filter(
        (payment) =>
          payment.payment_type === "donation"
      ).length,
      tone: "success" as const,
      className:
        "border-emerald-200 bg-emerald-50 text-emerald-900",
    },
    {
      label: "Diğer Gelir",
      amount: otherIncomeTotal,
      count: postedPayments.filter(
        (payment) =>
          payment.payment_type === "other"
      ).length,
      tone: "neutral" as const,
      className:
        "border-slate-200 bg-slate-50 text-slate-900",
    },
  ];

  const successMessage = getSuccessMessage(success);

  return (
    <main className="min-h-screen bg-slate-100 p-4 text-slate-900 sm:p-6 md:p-10">
      <div className="mx-auto max-w-[1500px]">
        <PageHeader
          eyebrow="FİNANS YÖNETİMİ"
          title="Ödemeler"
          description="Eğitim aidatı, üyelik aidatı, bağış ve diğer gelir kayıtlarını tek ekrandan takip et."
          actions={
            <>
              <Link
                href={
                  selectedMonth
                    ? `/finans-raporlari?month=${selectedMonth}`
                    : "/finans-raporlari"
                }
                className="rounded-xl border border-[#264253]/20 bg-[#edf4f7] px-5 py-3 text-center font-bold text-[#264253] transition hover:bg-[#dfecef]"
              >
                Finans Raporu
              </Link>

              <Link
                href="/odemeler/yeni"
                className="rounded-xl bg-blue-600 px-5 py-3 text-center font-bold text-white transition hover:bg-blue-700"
              >
                + Yeni Ödeme Kaydet
              </Link>
            </>
          }
        />

        {successMessage && (
          <div
            role="status"
            className={`mb-6 rounded-2xl border p-4 ${
              successMessage.tone === "success"
                ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                : "border-amber-200 bg-amber-50 text-amber-900"
            }`}
          >
            <p className="font-bold">
              {successMessage.title}
            </p>
            <p className="mt-1 text-sm">
              {successMessage.description}
            </p>
          </div>
        )}

        {databaseError && (
          <div
            role="alert"
            className="mb-6 rounded-2xl border border-red-200 bg-red-50 p-4 text-red-800"
          >
            <p className="font-bold">
              Ödeme verileri alınamadı.
            </p>
            <p className="mt-1 text-sm">
              VS Code terminalindeki hata mesajını
              kontrol et.
            </p>
          </div>
        )}

        <section className="mb-8 grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
          {paymentSummaryCards.map((card) => (
            <StatCard
              key={card.title}
              title={card.title}
              value={card.value}
              description={card.description}
              tone={card.tone}
            />
          ))}
        </section>

        <SectionCard
          className="mb-8"
          eyebrow="TAHSİLAT DAĞILIMI"
          title="Ödeme Türlerine Göre Dağılım"
          description="Aktif filtrelerdeki geçerli ödeme kayıtlarının tür bazında toplamları."
          actions={
            <div className="flex flex-wrap gap-2">
              <StatusPill tone="success">
                Geçerli: {postedPayments.length}
              </StatusPill>

              <StatusPill
                tone={
                  cancelledPayments.length > 0
                    ? "danger"
                    : "neutral"
                }
              >
                İptal: {cancelledPayments.length}
              </StatusPill>
            </div>
          }
        >
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {paymentTypeSummaries.map((summary) => (
              <article
                key={summary.label}
                className={`rounded-2xl border p-5 ${summary.className}`}
              >
                <div className="flex items-start justify-between gap-3">
                  <p className="text-xs font-black tracking-[0.14em]">
                    {summary.label.toUpperCase()}
                  </p>

                  <StatusPill tone={summary.tone}>
                    {summary.count} kayıt
                  </StatusPill>
                </div>

                <p className="mt-4 text-2xl font-black">
                  {formatEuro(summary.amount)}
                </p>
              </article>
            ))}
          </div>
        </SectionCard>

        <SectionCard
          eyebrow="ÖDEME HAREKETLERİ"
          title="Tüm Kayıtlar"
          description={
            hasActiveFilter
              ? `Filtrelere uygun ${filteredPayments.length} ödeme kaydı gösteriliyor.`
              : `Toplam ${filteredPayments.length} ödeme kaydı gösteriliyor.`
          }
          actions={
            hasActiveFilter ? (
              <StatusPill tone="info">
                Aktif filtre
              </StatusPill>
            ) : (
              <StatusPill tone="neutral">
                Tüm kayıtlar
              </StatusPill>
            )
          }
        >
          <form
            action="/odemeler"
            className="mb-6 rounded-2xl border border-slate-200 bg-slate-50 p-4"
          >
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-[minmax(260px,1.5fr)_minmax(145px,0.8fr)_minmax(165px,0.9fr)_minmax(170px,1fr)_minmax(145px,0.8fr)]">
              <div className="min-w-0 md:col-span-2 xl:col-span-1">
                <label
                  htmlFor="q"
                  className="mb-2 block text-sm font-black text-slate-700"
                >
                  Makbuz veya kişi ara
                </label>

                <input
                  id="q"
                  name="q"
                  type="search"
                  defaultValue={rawSearchQuery}
                  placeholder="Makbuz no, öğrenci, üye veya bağışçı"
                  className="h-12 w-full min-w-0 rounded-xl border border-slate-200 bg-white px-4 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                />
              </div>

              <div className="min-w-0">
                <label
                  htmlFor="month"
                  className="mb-2 block text-sm font-black text-slate-700"
                >
                  Ödeme ayı
                </label>

                <input
                  id="month"
                  name="month"
                  type="month"
                  defaultValue={selectedMonth}
                  className="h-12 w-full min-w-0 rounded-xl border border-slate-200 bg-white px-3 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                />
              </div>

              <div className="min-w-0">
                <label
                  htmlFor="paymentType"
                  className="mb-2 block text-sm font-black text-slate-700"
                >
                  Ödeme türü
                </label>

                <select
                  id="paymentType"
                  name="paymentType"
                  defaultValue={selectedPaymentType}
                  className="h-12 w-full min-w-0 rounded-xl border border-slate-200 bg-white px-3 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                >
                  <option value="">
                    Tüm türler
                  </option>
                  <option value="course_fee">
                    Eğitim Aidatı
                  </option>
                  <option value="membership_fee">
                    Üyelik Aidatı
                  </option>
                  <option value="donation">
                    Spende / Bağış
                  </option>
                  <option value="other">
                    Diğer Gelir
                  </option>
                </select>
              </div>

              <div className="min-w-0">
                <label
                  htmlFor="paymentMethod"
                  className="mb-2 block text-sm font-black text-slate-700"
                >
                  Ödeme yöntemi
                </label>

                <select
                  id="paymentMethod"
                  name="paymentMethod"
                  defaultValue={selectedPaymentMethod}
                  className="h-12 w-full min-w-0 rounded-xl border border-slate-200 bg-white px-3 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                >
                  <option value="">
                    Tüm yöntemler
                  </option>
                  <option value="cash">
                    Elden
                  </option>
                  <option value="manual_bank">
                    Manuel Banka
                  </option>
                </select>
              </div>

              <div className="min-w-0">
                <label
                  htmlFor="paymentStatus"
                  className="mb-2 block text-sm font-black text-slate-700"
                >
                  Durum
                </label>

                <select
                  id="paymentStatus"
                  name="paymentStatus"
                  defaultValue={selectedPaymentStatus}
                  className="h-12 w-full min-w-0 rounded-xl border border-slate-200 bg-white px-3 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                >
                  <option value="">
                    Tüm durumlar
                  </option>
                  <option value="posted">
                    Geçerli
                  </option>
                  <option value="cancelled">
                    İptal edildi
                  </option>
                </select>
              </div>
            </div>

            <div className="mt-4 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
              {hasActiveFilter && (
                <Link
                  href="/odemeler"
                  className="inline-flex h-11 items-center justify-center rounded-xl border border-slate-200 bg-white px-5 text-sm font-bold text-slate-700 transition hover:bg-slate-100"
                >
                  Filtreleri Temizle
                </Link>
              )}

              <button
                type="submit"
                className="inline-flex h-11 items-center justify-center rounded-xl bg-slate-800 px-6 text-sm font-bold text-white transition hover:bg-slate-900"
              >
                Filtrele
              </button>
            </div>
          </form>

          {filteredPayments.length > 0 ? (
            <>
              <div className="grid gap-4 lg:hidden">
                {filteredPayments.map((payment) => {
                  const payerInfo =
                    getPayerDisplayInfo({
                      payment,
                      studentById,
                      memberById,
                      donorById,
                    });

                  return (
                    <article
                      key={payment.id}
                      className="rounded-2xl border border-slate-200 bg-white p-5"
                    >
                      <div className="flex items-start justify-between gap-4">
                        <div className="min-w-0">
                          <Link
                            href={`/odemeler/${payment.id}`}
                            className="font-mono text-sm font-bold text-blue-700 hover:underline"
                          >
                            {payment.receipt_number}
                          </Link>

                          <p className="mt-2 truncate text-lg font-black text-slate-950">
                            {payerInfo.name}
                          </p>

                          <p className="mt-1 text-xs font-semibold text-slate-400">
                            {payerInfo.label}
                          </p>
                        </div>

                        <StatusPill
                          tone={paymentStatusTone(
                            payment.status
                          )}
                        >
                          {paymentStatusLabel(
                            payment.status
                          )}
                        </StatusPill>
                      </div>

                      <div className="mt-4 flex flex-wrap gap-2">
                        <StatusPill
                          tone={paymentTypeTone(
                            payment.payment_type
                          )}
                        >
                          {paymentTypeLabel(
                            payment.payment_type
                          )}
                        </StatusPill>

                        <StatusPill
                          tone={paymentMethodTone(
                            payment.payment_method
                          )}
                        >
                          {paymentMethodLabel(
                            payment.payment_method
                          )}
                        </StatusPill>
                      </div>

                      <div className="mt-5 grid grid-cols-2 gap-4 rounded-xl bg-slate-50 p-4">
                        <div>
                          <p className="text-xs font-semibold text-slate-500">
                            Ödeme tarihi
                          </p>
                          <p className="mt-1 text-sm font-bold text-slate-800">
                            {formatDate(
                              payment.payment_date
                            )}
                          </p>
                        </div>

                        <div>
                          <p className="text-xs font-semibold text-slate-500">
                            Dönem / Ay
                          </p>
                          <p className="mt-1 text-sm font-bold text-slate-800">
                            {formatMonthLabel(
                              payment.for_month
                            )}
                          </p>
                        </div>
                      </div>

                      {payment.note && (
                        <p className="mt-4 rounded-xl bg-slate-50 p-3 text-sm leading-6 text-slate-600">
                          {payment.note}
                        </p>
                      )}

                      {payment.status === "cancelled" &&
                        payment.cancellation_reason && (
                          <div className="mt-4 rounded-xl border border-red-200 bg-red-50 p-3">
                            <p className="text-xs font-black text-red-700">
                              İPTAL GEREKÇESİ
                            </p>
                            <p className="mt-1 text-sm text-red-800">
                              {
                                payment.cancellation_reason
                              }
                            </p>
                          </div>
                        )}

                      <div className="mt-5 flex items-end justify-between gap-4">
                        <div>
                          <p className="text-xs font-semibold text-slate-500">
                            Tutar
                          </p>
                          <p
                            className={`mt-1 text-2xl font-black ${
                              payment.status === "posted"
                                ? "text-emerald-700"
                                : "text-slate-500 line-through"
                            }`}
                          >
                            {formatEuro(payment.amount)}
                          </p>
                        </div>

                        <div className="flex flex-col items-end gap-2">
                          {paymentDetailLinks(
                            payment
                          ).map((link) => (
                            <Link
                              key={link.href}
                              href={link.href}
                              className={`text-sm font-bold hover:underline ${link.className}`}
                            >
                              {link.label}
                            </Link>
                          ))}
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>

              <div className="hidden overflow-x-auto lg:block">
                <table className="w-full min-w-[1250px] border-collapse text-left">
                  <thead>
                    <tr className="border-b border-slate-200 text-sm text-slate-500">
                      <th className="px-4 py-3 font-bold">
                        Makbuz
                      </th>
                      <th className="px-4 py-3 font-bold">
                        Kişi / Kurum
                      </th>
                      <th className="px-4 py-3 font-bold">
                        Tür
                      </th>
                      <th className="px-4 py-3 font-bold">
                        Yöntem
                      </th>
                      <th className="px-4 py-3 font-bold">
                        Dönem / Ay
                      </th>
                      <th className="px-4 py-3 text-right font-bold">
                        Tutar
                      </th>
                      <th className="px-4 py-3 font-bold">
                        Durum
                      </th>
                      <th className="px-4 py-3 font-bold">
                        Tarih
                      </th>
                      <th className="px-4 py-3 text-right font-bold">
                        İşlem
                      </th>
                    </tr>
                  </thead>

                  <tbody>
                    {filteredPayments.map((payment) => {
                      const payerInfo =
                        getPayerDisplayInfo({
                          payment,
                          studentById,
                          memberById,
                          donorById,
                        });

                      return (
                        <tr
                          key={payment.id}
                          className="border-b border-slate-100 transition hover:bg-slate-50 last:border-0"
                        >
                          <td className="px-4 py-4">
                            <Link
                              href={`/odemeler/${payment.id}`}
                              className="font-mono text-sm font-bold text-blue-700 hover:underline"
                            >
                              {payment.receipt_number}
                            </Link>
                          </td>

                          <td className="px-4 py-4">
                            <p className="font-bold text-slate-900">
                              {payerInfo.name}
                            </p>

                            <p className="mt-1 text-xs font-semibold text-slate-400">
                              {payerInfo.label}
                            </p>

                            {payment.note && (
                              <p className="mt-1 max-w-56 truncate text-xs text-slate-500">
                                {payment.note}
                              </p>
                            )}
                          </td>

                          <td className="px-4 py-4">
                            <StatusPill
                              tone={paymentTypeTone(
                                payment.payment_type
                              )}
                            >
                              {paymentTypeLabel(
                                payment.payment_type
                              )}
                            </StatusPill>
                          </td>

                          <td className="px-4 py-4">
                            <StatusPill
                              tone={paymentMethodTone(
                                payment.payment_method
                              )}
                            >
                              {paymentMethodLabel(
                                payment.payment_method
                              )}
                            </StatusPill>
                          </td>

                          <td className="px-4 py-4 text-slate-600">
                            {formatMonthLabel(
                              payment.for_month
                            )}
                          </td>

                          <td
                            className={`px-4 py-4 text-right text-lg font-black ${
                              payment.status === "posted"
                                ? "text-emerald-700"
                                : "text-slate-500 line-through"
                            }`}
                          >
                            {formatEuro(payment.amount)}
                          </td>

                          <td className="px-4 py-4">
                            <StatusPill
                              tone={paymentStatusTone(
                                payment.status
                              )}
                            >
                              {paymentStatusLabel(
                                payment.status
                              )}
                            </StatusPill>

                            {payment.status ===
                              "cancelled" &&
                              payment.cancellation_reason && (
                                <p className="mt-2 max-w-52 text-xs leading-5 text-red-600">
                                  {
                                    payment.cancellation_reason
                                  }
                                </p>
                              )}
                          </td>

                          <td className="px-4 py-4 text-slate-600">
                            {formatDate(
                              payment.payment_date
                            )}
                          </td>

                          <td className="px-4 py-4 text-right">
                            <div className="flex flex-col items-end gap-2">
                              {paymentDetailLinks(
                                payment
                              ).map((link) => (
                                <Link
                                  key={link.href}
                                  href={link.href}
                                  className={`text-sm font-bold hover:underline ${link.className}`}
                                >
                                  {link.label}
                                </Link>
                              ))}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </>
          ) : (
            <EmptyState
              title="Ödeme bulunamadı"
              description={
                hasActiveFilter
                  ? "Seçili filtrelere uygun ödeme kaydı bulunamadı. Filtreleri temizleyerek tüm ödemeleri tekrar görüntüleyebilirsin."
                  : "Henüz ödeme kaydı bulunmuyor. İlk ödeme kaydını oluşturarak başlayabilirsin."
              }
              action={
                hasActiveFilter ? (
                  <Link
                    href="/odemeler"
                    className="inline-flex rounded-xl border border-slate-200 bg-white px-5 py-3 font-bold text-slate-700 transition hover:bg-slate-100"
                  >
                    Filtreleri Temizle
                  </Link>
                ) : (
                  <Link
                    href="/odemeler/yeni"
                    className="inline-flex rounded-xl bg-blue-600 px-5 py-3 font-bold text-white transition hover:bg-blue-700"
                  >
                    + Yeni Ödeme Kaydet
                  </Link>
                )
              }
            />
          )}
        </SectionCard>
      </div>
    </main>
  );
}