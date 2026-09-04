import Link from "next/link";
import { getLocale } from "next-intl/server";
import { requireAnyRole } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";
import PageHeader from "@/components/ui/PageHeader";
import StatCard from "@/components/ui/StatCard";
import SectionCard from "@/components/ui/SectionCard";
import EmptyState from "@/components/ui/EmptyState";
import StatusPill from "@/components/ui/StatusPill";
import ToastNotification from "@/components/ui/ToastNotification";

type PaymentStatus =
  | "posted"
  | "cancelled";

type PaymentMethod =
  | "cash"
  | "manual_bank";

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
  donor_type:
    | "person"
    | "organization";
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
    page?: string;
  }>;
};

const PAYMENTS_PER_PAGE = 20;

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

function toNumber(
  value:
    | number
    | string
    | null
    | undefined
) {
  const numberValue = Number(
    value ?? 0
  );

  return Number.isFinite(numberValue)
    ? numberValue
    : 0;
}

function toCents(
  value:
    | number
    | string
    | null
    | undefined
) {
  return Math.round(
    toNumber(value) * 100
  );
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
  }).format(
    fromCents(toCents(amount))
  );
}

function parseDateValue(
  dateValue: string
) {
  const normalizedValue =
    dateValue.includes("T")
      ? dateValue
      : `${dateValue.slice(
          0,
          10
        )}T12:00:00`;

  const date = new Date(
    normalizedValue
  );

  return Number.isNaN(date.getTime())
    ? null
    : date;
}

function formatDate(
  dateValue: string,
  locale: string
) {
  const date =
    parseDateValue(dateValue);

  if (!date) {
    return "—";
  }

  return new Intl.DateTimeFormat(
    locale === "de" ? "de-DE" : "tr-TR",
    {
      day: "2-digit",
      month: "long",
      year: "numeric",
    }
  ).format(date);
}

function formatDateTime(
  dateValue: string | null,
  locale: string
) {
  if (!dateValue) {
    return null;
  }

  const date =
    parseDateValue(dateValue);

  if (!date) {
    return null;
  }

  return new Intl.DateTimeFormat(
    locale === "de" ? "de-DE" : "tr-TR",
    {
      dateStyle: "medium",
      timeStyle: "short",
    }
  ).format(date);
}

function formatMonthLabel(
  dateValue: string | null,
  locale: string
) {
  if (
    !dateValue ||
    !/^\d{4}-(0[1-9]|1[0-2])$/.test(
      dateValue
    )
  ) {
    return "—";
  }

  const [year, month] =
    dateValue.split("-");

  return new Intl.DateTimeFormat(
    locale === "de" ? "de-DE" : "tr-TR",
    {
      month: "long",
      year: "numeric",
    }
  ).format(
    new Date(
      Number(year),
      Number(month) - 1,
      1
    )
  );
}

function isValidMonth(
  value: string | undefined
): value is string {
  return (
    typeof value === "string" &&
    /^\d{4}-(0[1-9]|1[0-2])$/.test(
      value
    )
  );
}

function normalizePaymentType(
  value: string | undefined
): PaymentType | "" {
  return PAYMENT_TYPES.includes(
    value as PaymentType
  )
    ? (value as PaymentType)
    : "";
}

function normalizePaymentMethod(
  value: string | undefined
): PaymentMethod | "" {
  return PAYMENT_METHODS.includes(
    value as PaymentMethod
  )
    ? (value as PaymentMethod)
    : "";
}

function normalizePaymentStatus(
  value: string | undefined
): PaymentStatus | "" {
  return PAYMENT_STATUSES.includes(
    value as PaymentStatus
  )
    ? (value as PaymentStatus)
    : "";
}

function normalizeSearchValue(
  value: string
) {
  return value
    .trim()
    .toLocaleLowerCase("tr-TR")
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "");
}

function normalizePage(
  value: string | undefined
) {
  if (!value || !/^\d+$/.test(value)) {
    return 1;
  }

  const parsed = Number(value);

  return Number.isSafeInteger(parsed) && parsed > 0
    ? parsed
    : 1;
}

function paymentTypeLabel(
  paymentType: string,
  isGerman: boolean
) {
  const labels: Record<
    string,
    string
  > = {
    course_fee: isGerman ? "Bildungsbeitrag" : "Eğitim Aidatı",
    membership_fee: isGerman ? "Mitgliedsbeitrag" : "Üyelik Aidatı",
    donation: isGerman ? "Spende" : "Bağış",
    other: isGerman ? "Sonstige Einnahme" : "Diğer Gelir",
  };

  return (
    labels[paymentType] ??
    paymentType
  );
}

function paymentMethodLabel(
  paymentMethod: string,
  isGerman: boolean
) {
  const labels: Record<
    string,
    string
  > = {
    cash: isGerman ? "Bar" : "Elden",
    manual_bank: isGerman ? "Manuelle Bankzahlung" : "Manuel Banka",
  };

  return (
    labels[paymentMethod] ??
    paymentMethod
  );
}

function paymentTypeTone(
  paymentType: string
) {
  const tones = {
    course_fee: "info",
    membership_fee: "violet",
    donation: "success",
    other: "neutral",
  } as const;

  return (
    tones[
      paymentType as keyof typeof tones
    ] ?? "neutral"
  );
}

function paymentMethodTone(
  paymentMethod: string
) {
  return paymentMethod === "cash"
    ? ("warning" as const)
    : ("info" as const);
}

function paymentStatusTone(
  status: PaymentStatus
) {
  return status === "posted"
    ? ("success" as const)
    : ("danger" as const);
}

function paymentStatusLabel(
  status: PaymentStatus,
  isGerman: boolean
) {
  return status === "posted"
    ? (isGerman ? "Gültig" : "Geçerli")
    : (isGerman ? "Storniert" : "İptal edildi");
}

function donorTypeLabel(
  type: DonorRow["donor_type"],
  isGerman: boolean
) {
  return type === "organization"
    ? (isGerman ? "Organisation" : "Kurum")
    : (isGerman ? "Person" : "Kişi");
}

function getSuccessMessage(
  success?: string
) {
  const messages: Record<
    string,
    {
      title: string;
      description: string;
      tone:
        | "success"
        | "warning";
    }
  > = {
    "1": {
      title:
        "Ödeme başarıyla kaydedildi.",
      description:
        "Makbuz numarası otomatik oluşturuldu ve ödeme hareketlerine eklendi.",
      tone: "success",
    },
    "payment-created": {
      title:
        "Ödeme başarıyla kaydedildi.",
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

  return success
    ? messages[success] ?? null
    : null;
}

function buildMemberName(
  member: AssociationMemberRow,
  isGerman: boolean
) {
  if (
    member.personal_data_erased
  ) {
    return isGerman ? "Gelöschtes Mitglied" : "Silinmiş Üye";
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
  isGerman,
}: {
  payment: PaymentRow;
  studentById: Map<
    string,
    string
  >;
  memberById: Map<string, string>;
  donorById: Map<string, string>;
  isGerman: boolean;
}) {
  if (
    payment.payment_type ===
    "course_fee"
  ) {
    const studentName =
      payment.student_id
        ? studentById.get(
            payment.student_id
          )
        : null;

    return {
      label: isGerman ? "Schüler" : "Öğrenci",
      name:
        studentName ??
        payment.payer_name ??
        (isGerman ? "Schüler nicht gefunden" : "Öğrenci bulunamadı"),
    };
  }

  if (
    payment.payment_type ===
    "membership_fee"
  ) {
    const memberName =
      payment.association_member_id
        ? memberById.get(
            payment.association_member_id
          )
        : null;

    return {
      label: isGerman ? "Mitglied" : "Üye",
      name:
        memberName ??
        payment.payer_name ??
        (isGerman ? "Mitglied nicht gefunden" : "Üye bulunamadı"),
    };
  }

  if (
    payment.payment_type ===
    "donation"
  ) {
    const donorName =
      payment.donor_id
        ? donorById.get(
            payment.donor_id
          )
        : null;

    return {
      label: isGerman ? "Spender" : "Bağışçı",
      name:
        donorName ??
        payment.payer_name ??
        (isGerman ? "Spender nicht gefunden" : "Bağışçı bulunamadı"),
    };
  }

  return {
    label: isGerman ? "Zahlende Person" : "Ödeyen",
    name:
      payment.payer_name ??
      (isGerman ? "Nicht angegeben" : "Belirtilmemiş"),
  };
}

function paymentDetailLinks(
  payment: PaymentRow,
  isGerman: boolean
) {
  const links = [
    {
      href: `/odemeler/${payment.id}`,
      label: isGerman ? "Belegdetails" : "Makbuz Detayı",
      className:
        "border-blue-200 bg-blue-50 text-blue-700 hover:bg-blue-100",
    },
  ];

  if (payment.student_id) {
    links.push({
      href: `/ogrenciler/${payment.student_id}`,
      label: isGerman ? "Zum Schüler" : "Öğrenciye Git",
      className:
        "border-slate-200 bg-white text-slate-700 hover:bg-slate-50",
    });
  }

  if (
    payment.association_member_id
  ) {
    links.push({
      href: `/uyeler/${payment.association_member_id}`,
      label: isGerman ? "Mitglieddetails" : "Üye Detayı",
      className:
        "border-violet-200 bg-violet-50 text-violet-700 hover:bg-violet-100",
    });
  }

  if (payment.donor_id) {
    links.push({
      href: `/bagiscilar/${payment.donor_id}`,
      label: isGerman ? "Spenderdetails" : "Bağışçı Detayı",
      className:
        "border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100",
    });
  }

  return links;
}

export default async function PaymentsPage({
  searchParams,
}: PaymentsPageProps) {
  await requireAnyRole(
    "admin",
    "finance"
  );

  const locale = await getLocale();
  const isGerman = locale === "de";

  const {
    month,
    paymentType,
    paymentMethod,
    paymentStatus,
    success,
    q,
    page,
  } = await searchParams;

  const selectedMonth =
    isValidMonth(month) ? month : "";

  const selectedPaymentType =
    normalizePaymentType(
      paymentType
    );

  const selectedPaymentMethod =
    normalizePaymentMethod(
      paymentMethod
    );

  const selectedPaymentStatus =
    normalizePaymentStatus(
      paymentStatus
    );

  const rawSearchQuery =
    q?.trim() ?? "";

  const searchQuery =
    normalizeSearchValue(
      rawSearchQuery
    );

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
      .order("payment_date", {
        ascending: false,
      })
      .order("receipt_number", {
        ascending: false,
      }),

    supabaseAdmin
      .from("students")
      .select(
        "id, first_name, last_name"
      ),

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
        paymentsError:
          paymentsResponse.error,
        studentsError:
          studentsResponse.error,
        membersError:
          membersResponse.error,
        donorsError:
          donorsResponse.error,
      }
    );
  }

  const payments =
    (paymentsResponse.data ??
      []) as PaymentRow[];

  const students =
    (studentsResponse.data ??
      []) as StudentRow[];

  const members =
    (membersResponse.data ??
      []) as AssociationMemberRow[];

  const donors =
    (donorsResponse.data ??
      []) as DonorRow[];

  const studentById = new Map(
    students.map((student) => [
      student.id,
      `${student.first_name} ${student.last_name}`.trim(),
    ])
  );

  const memberById = new Map(
    members.map((member) => [
      member.id,
      buildMemberName(member, isGerman),
    ])
  );

  const donorById = new Map(
    donors.map((donor) => [
      donor.id,
      donor.personal_data_erased
        ? (isGerman ? "Gelöschter Spender" : "Silinmiş Bağışçı")
        : `${donor.display_name} · ${donorTypeLabel(
  donor.donor_type,
  isGerman
)}`,
    ])
  );

  const filteredPayments =
    payments.filter((payment) => {
      const matchesMonth =
        !selectedMonth ||
        payment.payment_date.startsWith(
          selectedMonth
        );

      const matchesType =
        !selectedPaymentType ||
        payment.payment_type ===
          selectedPaymentType;

      const matchesMethod =
        !selectedPaymentMethod ||
        payment.payment_method ===
          selectedPaymentMethod;

      const matchesStatus =
        !selectedPaymentStatus ||
        payment.status ===
          selectedPaymentStatus;

      const payerInfo =
        getPayerDisplayInfo({
          payment,
          studentById,
          memberById,
          donorById,
          isGerman,
        });

      const searchableText =
        normalizeSearchValue(
          [
            payment.receipt_number,
            payerInfo.name,
            payerInfo.label,
            payment.payer_name ?? "",
            payment.note ?? "",
            payment.cancellation_reason ??
              "",
          ].join(" ")
        );

      const matchesSearch =
        !searchQuery ||
        searchableText.includes(
          searchQuery
        );

      return (
        matchesMonth &&
        matchesType &&
        matchesMethod &&
        matchesStatus &&
        matchesSearch
      );
    });

  const requestedPage =
    normalizePage(page);

  const totalPages = Math.max(
    1,
    Math.ceil(
      filteredPayments.length /
        PAYMENTS_PER_PAGE
    )
  );

  const currentPage = Math.min(
    requestedPage,
    totalPages
  );

  const firstPaymentIndex =
    (currentPage - 1) *
    PAYMENTS_PER_PAGE;

  const visiblePayments =
    filteredPayments.slice(
      firstPaymentIndex,
      firstPaymentIndex +
        PAYMENTS_PER_PAGE
    );

  const firstVisibleNumber =
    filteredPayments.length > 0
      ? firstPaymentIndex + 1
      : 0;

  const lastVisibleNumber =
    firstPaymentIndex +
    visiblePayments.length;

  const buildPageHref = (
    targetPage: number
  ) => {
    const params =
      new URLSearchParams();

    if (selectedMonth) {
      params.set(
        "month",
        selectedMonth
      );
    }

    if (selectedPaymentType) {
      params.set(
        "paymentType",
        selectedPaymentType
      );
    }

    if (selectedPaymentMethod) {
      params.set(
        "paymentMethod",
        selectedPaymentMethod
      );
    }

    if (selectedPaymentStatus) {
      params.set(
        "paymentStatus",
        selectedPaymentStatus
      );
    }

    if (rawSearchQuery) {
      params.set("q", rawSearchQuery);
    }

    if (targetPage > 1) {
      params.set(
        "page",
        String(targetPage)
      );
    }

    const query = params.toString();

    return query
      ? `/odemeler?${query}`
      : "/odemeler";
  };

  const postedPayments =
    filteredPayments.filter(
      (payment) =>
        payment.status === "posted"
    );

  const cancelledPayments =
    filteredPayments.filter(
      (payment) =>
        payment.status ===
        "cancelled"
    );

  const totalCollected =
    fromCents(
      postedPayments.reduce(
        (total, payment) =>
          total +
          toCents(payment.amount),
        0
      )
    );

  const courseFeePayments =
    postedPayments.filter(
      (payment) =>
        payment.payment_type ===
        "course_fee"
    );

  const membershipFeePayments =
    postedPayments.filter(
      (payment) =>
        payment.payment_type ===
        "membership_fee"
    );

  const donationPayments =
    postedPayments.filter(
      (payment) =>
        payment.payment_type ===
        "donation"
    );

  const otherIncomePayments =
    postedPayments.filter(
      (payment) =>
        payment.payment_type ===
        "other"
    );

  const courseFeeTotal =
    fromCents(
      courseFeePayments.reduce(
        (total, payment) =>
          total +
          toCents(payment.amount),
        0
      )
    );

  const membershipFeeTotal =
    fromCents(
      membershipFeePayments.reduce(
        (total, payment) =>
          total +
          toCents(payment.amount),
        0
      )
    );

  const donationTotal =
    fromCents(
      donationPayments.reduce(
        (total, payment) =>
          total +
          toCents(payment.amount),
        0
      )
    );

  const otherIncomeTotal =
    fromCents(
      otherIncomePayments.reduce(
        (total, payment) =>
          total +
          toCents(payment.amount),
        0
      )
    );

  const cashTotal =
    fromCents(
      postedPayments
        .filter(
          (payment) =>
            payment.payment_method ===
            "cash"
        )
        .reduce(
          (total, payment) =>
            total +
            toCents(payment.amount),
          0
        )
    );

  const manualBankTotal =
    fromCents(
      postedPayments
        .filter(
          (payment) =>
            payment.payment_method ===
            "manual_bank"
        )
        .reduce(
          (total, payment) =>
            total +
            toCents(payment.amount),
          0
        )
    );

  const hasActiveFilter =
    Boolean(
      selectedMonth ||
        selectedPaymentType ||
        selectedPaymentMethod ||
        selectedPaymentStatus ||
        searchQuery
    );

  const paymentSummaryCards = [
    {
      title: isGerman ? "GESAMTEINNAHMEN" : "TOPLAM TAHSİLAT",
      value: formatEuro(
        totalCollected
      ),
      description:
        isGerman ? "Summe der gültigen Zahlungen im Filter" : "Filtredeki geçerli ödemelerin toplamı",
      tone: "emerald",
    },
    {
      title: isGerman ? "GÜLTIGE EINTRÄGE" : "GEÇERLİ KAYIT",
      value:
        postedPayments.length.toString(),
      description: isGerman ? `${filteredPayments.length} Ergebnisse, davon gültige Zahlungen` : `${filteredPayments.length} sonuç içinde geçerli ödeme`,
      tone: "brand",
    },
    {
      title: isGerman ? "BARZAHLUNGEN" : "ELDEN TAHSİLAT",
      value: formatEuro(cashTotal),
      description:
        isGerman ? "Als Barzahlung erfasste Zahlungen" : "Elden ödeme yöntemiyle kaydedilenler",
      tone: "amber",
    },
    {
      title: isGerman ? "MANUELLE BANKZAHLUNGEN" : "MANUEL BANKA",
      value: formatEuro(
        manualBankTotal
      ),
      description:
        isGerman ? "Nach Prüfung der Bankbewegung erfasste Zahlungen" : "Banka hareketi kontrol edilerek kaydedilenler",
      tone: "blue",
    },
  ] as const;

  const paymentTypeSummaries = [
    {
      label: isGerman ? "Bildungsbeitrag" : "Eğitim Aidatı",
      amount: courseFeeTotal,
      count:
        courseFeePayments.length,
      tone: "info" as const,
      className:
        "border-blue-200 bg-blue-50 text-blue-900",
    },
    {
      label: isGerman ? "Mitgliedsbeitrag" : "Üyelik Aidatı",
      amount:
        membershipFeeTotal,
      count:
        membershipFeePayments.length,
      tone: "violet" as const,
      className:
        "border-violet-200 bg-violet-50 text-violet-900",
    },
    {
      label: isGerman ? "Spende" : "Bağış",
      amount: donationTotal,
      count:
        donationPayments.length,
      tone: "success" as const,
      className:
        "border-emerald-200 bg-emerald-50 text-emerald-900",
    },
    {
      label: isGerman ? "Sonstige Einnahme" : "Diğer Gelir",
      amount:
        otherIncomeTotal,
      count:
        otherIncomePayments.length,
      tone: "neutral" as const,
      className:
        "border-slate-200 bg-slate-50 text-slate-900",
    },
  ];

  const successMessage =
    getSuccessMessage(success);

  return (
    <main className="min-h-screen bg-slate-100 p-4 text-slate-900 sm:p-6 md:p-8">
      <div className="mx-auto max-w-[1500px]">
        <PageHeader
          eyebrow={isGerman ? "FINANZVERWALTUNG" : "FİNANS YÖNETİMİ"}
          title={isGerman ? "Zahlungen" : "Ödemeler"}
          description={isGerman ? "Bildungsbeiträge, Mitgliedsbeiträge, Spenden und weitere Einnahmen zentral verfolgen." : "Eğitim aidatı, üyelik aidatı, bağış ve diğer gelir kayıtlarını tek ekrandan takip et."}
          actions={
            <>
              <Link
                href={
                  selectedMonth
                    ? `/finans-raporlari?month=${selectedMonth}`
                    : "/finans-raporlari"
                }
                className="inline-flex min-h-11 items-center justify-center rounded-xl border border-[#264253]/20 bg-[#edf4f7] px-5 py-3 text-center text-sm font-bold text-[#264253] transition hover:bg-[#dfecef]"
              >
                {isGerman ? "Finanzbericht" : "Finans Raporu"}
              </Link>

              <Link
                href="/odemeler/yeni"
                className="inline-flex min-h-11 items-center justify-center rounded-xl bg-blue-600 px-5 py-3 text-center text-sm font-bold text-white transition hover:bg-blue-700"
              >
                {isGerman ? "+ Neue Zahlung" : "+ Yeni Ödeme Kaydet"}
              </Link>
            </>
          }
        />

       {successMessage && (
  <ToastNotification
    type={successMessage.tone}
    title={successMessage.title}
    description={successMessage.description}
  />
)}

        {databaseError && (
          <div
            role="alert"
            className="mb-6 rounded-2xl border border-red-200 bg-red-50 p-4 text-red-800"
          >
            <p className="font-bold">
              {isGerman ? "Zahlungsdaten konnten nicht geladen werden." : "Ödeme verileri alınamadı."}
            </p>

            <p className="mt-1 text-sm leading-6">
              {isGerman
                ? "Bitte prüfe die Fehlermeldung im Terminal."
                : "Terminaldeki hata mesajını kontrol et."}
            </p>
          </div>
        )}

        <section className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {paymentSummaryCards.map(
            (card) => (
              <StatCard
                key={card.title}
                title={card.title}
                value={card.value}
                description={
                  card.description
                }
                tone={card.tone}
              />
            )
          )}
        </section>

        <SectionCard
          className="mb-6"
          eyebrow={isGerman ? "EINNAHMENVERTEILUNG" : "TAHSİLAT DAĞILIMI"}
          title={isGerman ? "Verteilung nach Zahlungsart" : "Ödeme Türlerine Göre Dağılım"}
          description={isGerman ? "Summen der gültigen Zahlungen im aktuellen Filter nach Zahlungsart." : "Aktif filtrelerdeki geçerli ödeme kayıtlarının tür bazında toplamları."}
          actions={
            <>
              <StatusPill tone="success">
                {isGerman ? "Gültig" : "Geçerli"}:{" "}
                {postedPayments.length}
              </StatusPill>

              <StatusPill
                tone={
                  cancelledPayments.length >
                  0
                    ? "danger"
                    : "neutral"
                }
              >
                {isGerman ? "Storniert" : "İptal"}:{" "}
                {
                  cancelledPayments.length
                }
              </StatusPill>
            </>
          }
        >
          <div className="grid min-w-0 gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {paymentTypeSummaries.map(
              (summary) => (
                <article
                  key={summary.label}
                  className={`min-w-0 rounded-2xl border p-4 ${summary.className}`}
                >
                  <div className="flex min-w-0 items-start justify-between gap-3">
                    <p className="min-w-0 break-words text-xs font-black tracking-[0.14em]">
                      {summary.label.toUpperCase()}
                    </p>

                    <StatusPill
                      tone={summary.tone}
                      className="shrink-0"
                    >
                      {summary.count} {isGerman ? "Einträge" : "kayıt"}
                    </StatusPill>
                  </div>

                  <p className="mt-3 break-words text-2xl font-black tabular-nums">
                    {formatEuro(
                      summary.amount
                    )}
                  </p>
                </article>
              )
            )}
          </div>
        </SectionCard>

        <SectionCard
          className="mb-6"
          eyebrow={isGerman ? "SUCHE UND FILTER" : "ARAMA VE FİLTRELEME"}
          title={isGerman ? "Zahlungen finden" : "Ödeme kayıtlarını bul"}
          description={isGerman ? "Nach Belegnummer, Schüler, Mitglied, Spender, Datum, Zahlungsart oder Status filtern." : "Makbuz numarası, öğrenci, üye, bağışçı, tarih, ödeme türü veya durum bilgisiyle filtrele."}
        >
          <form
            action="/odemeler"
            className="grid min-w-0 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-[minmax(260px,1.5fr)_minmax(145px,0.8fr)_minmax(165px,0.9fr)_minmax(170px,1fr)_minmax(145px,0.8fr)]"
          >
            <div className="min-w-0 md:col-span-2 xl:col-span-1">
              <label
                htmlFor="q"
                className="mb-2 block text-sm font-black text-slate-700"
              >
                {isGerman ? "Beleg oder Person suchen" : "Makbuz veya kişi ara"}
              </label>

              <input
                id="q"
                name="q"
                type="search"
                defaultValue={
                  rawSearchQuery
                }
                placeholder={isGerman ? "Belegnummer, Schüler, Mitglied oder Spender" : "Makbuz no, öğrenci, üye veya bağışçı"}
                className="min-h-11 w-full min-w-0 rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10"
              />
            </div>

            <div className="min-w-0">
              <label
                htmlFor="month"
                className="mb-2 block text-sm font-black text-slate-700"
              >
                {isGerman ? "Zahlungsmonat" : "Ödeme ayı"}
              </label>

              <input
                id="month"
                name="month"
                type="month"
                defaultValue={
                  selectedMonth
                }
                className="min-h-11 w-full min-w-0 rounded-xl border border-slate-300 bg-white px-3 py-3 text-sm outline-none transition focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10"
              />
            </div>

            <div className="min-w-0">
              <label
                htmlFor="paymentType"
                className="mb-2 block text-sm font-black text-slate-700"
              >
                {isGerman ? "Zahlungsart" : "Ödeme türü"}
              </label>

              <select
                id="paymentType"
                name="paymentType"
                defaultValue={
                  selectedPaymentType
                }
                className="min-h-11 w-full min-w-0 rounded-xl border border-slate-300 bg-white px-3 py-3 text-sm outline-none transition focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10"
              >
                <option value="">
                  {isGerman ? "Alle Arten" : "Tüm türler"}
                </option>

                <option value="course_fee">
                  {isGerman ? "Bildungsbeitrag" : "Eğitim Aidatı"}
                </option>

                <option value="membership_fee">
                  {isGerman ? "Mitgliedsbeitrag" : "Üyelik Aidatı"}
                </option>

                <option value="donation">
                  {isGerman ? "Spende" : "Bağış"}
                </option>

                <option value="other">
                  {isGerman ? "Sonstige Einnahme" : "Diğer Gelir"}
                </option>
              </select>
            </div>

            <div className="min-w-0">
              <label
                htmlFor="paymentMethod"
                className="mb-2 block text-sm font-black text-slate-700"
              >
                {isGerman ? "Zahlungsmethode" : "Ödeme yöntemi"}
              </label>

              <select
                id="paymentMethod"
                name="paymentMethod"
                defaultValue={
                  selectedPaymentMethod
                }
                className="min-h-11 w-full min-w-0 rounded-xl border border-slate-300 bg-white px-3 py-3 text-sm outline-none transition focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10"
              >
                <option value="">
                  {isGerman ? "Alle Methoden" : "Tüm yöntemler"}
                </option>

                <option value="cash">
                  {isGerman ? "Bar" : "Elden"}
                </option>

                <option value="manual_bank">
                  {isGerman ? "Manuelle Bankzahlung" : "Manuel Banka"}
                </option>
              </select>
            </div>

            <div className="min-w-0">
              <label
                htmlFor="paymentStatus"
                className="mb-2 block text-sm font-black text-slate-700"
              >
                {isGerman ? "Status" : "Durum"}
              </label>

              <select
                id="paymentStatus"
                name="paymentStatus"
                defaultValue={
                  selectedPaymentStatus
                }
                className="min-h-11 w-full min-w-0 rounded-xl border border-slate-300 bg-white px-3 py-3 text-sm outline-none transition focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10"
              >
                <option value="">
                  {isGerman ? "Alle Status" : "Tüm durumlar"}
                </option>

                <option value="posted">
                  {isGerman ? "Gültig" : "Geçerli"}
                </option>

                <option value="cancelled">
                  {isGerman ? "Storniert" : "İptal edildi"}
                </option>
              </select>
            </div>

            <div className="flex min-w-0 flex-col gap-2 sm:col-span-2 sm:flex-row lg:col-span-3 xl:col-span-5 xl:justify-end">
              {hasActiveFilter && (
                <Link
                  href="/odemeler"
                  className="inline-flex min-h-11 items-center justify-center rounded-xl border border-slate-200 bg-white px-5 py-3 text-sm font-bold text-slate-700 transition hover:bg-slate-50"
                >
                  {isGerman ? "Filter zurücksetzen" : "Filtreleri Temizle"}
                </Link>
              )}

              <button
                type="submit"
                className="inline-flex min-h-11 items-center justify-center rounded-xl bg-slate-800 px-6 py-3 text-sm font-bold text-white transition hover:bg-slate-900"
              >
                {isGerman ? "Filtern" : "Filtrele"}
              </button>
            </div>
          </form>
        </SectionCard>

        <SectionCard
          eyebrow={isGerman ? "ZAHLUNGSBEWEGUNGEN" : "ÖDEME HAREKETLERİ"}
          title={isGerman ? "Alle Einträge" : "Tüm Kayıtlar"}
          description={
            filteredPayments.length > 0
              ? isGerman
                ? `${firstVisibleNumber}–${lastVisibleNumber} von ${filteredPayments.length} Zahlungen werden angezeigt.`
                : `${filteredPayments.length} kaydın ${firstVisibleNumber}–${lastVisibleNumber} arası gösteriliyor.`
              : hasActiveFilter
                ? isGerman
                  ? "Keine Zahlung entspricht den Filtern."
                  : "Filtrelere uygun ödeme kaydı bulunamadı."
                : isGerman
                  ? "Es sind noch keine Zahlungen vorhanden."
                  : "Henüz ödeme kaydı bulunmuyor."
          }
          actions={
            <StatusPill
              tone={
                hasActiveFilter
                  ? "info"
                  : "neutral"
              }
            >
              {filteredPayments.length} {isGerman ? "Einträge" : "kayıt"}
            </StatusPill>
          }
        >
          {filteredPayments.length >
          0 ? (
            <>
              <div className="grid min-w-0 gap-4 xl:grid-cols-2">
              {visiblePayments.map(
                (payment) => {
                  const payerInfo =
                    getPayerDisplayInfo({
                      payment,
                      studentById,
                      memberById,
                      donorById,
                      isGerman,
                    });

                  const cancelledAt =
                    formatDateTime(
                      payment.cancelled_at,
                      locale
                    );

                  return (
                    <article
                      key={payment.id}
                      className={`flex min-w-0 flex-col rounded-2xl border bg-white p-4 transition hover:-translate-y-0.5 hover:shadow-md motion-reduce:transform-none sm:p-5 ${
                        payment.status ===
                        "cancelled"
                          ? "border-rose-200"
                          : "border-slate-200 hover:border-blue-200"
                      }`}
                    >
                      <div className="flex min-w-0 items-start justify-between gap-3">
                        <div className="min-w-0 flex-1">
                          <Link
                            href={`/odemeler/${payment.id}`}
                            className="block break-all font-mono text-xs font-black tracking-wide text-blue-700 transition hover:underline"
                          >
                            {
                              payment.receipt_number
                            }
                          </Link>

                          <p className="mt-2 break-words text-lg font-black leading-6 text-slate-950">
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
                          shine={
                            payment.status ===
                            "posted"
                          }
                          className="shrink-0"
                        >
                          {paymentStatusLabel(
                            payment.status,
                            isGerman
                          )}
                        </StatusPill>
                      </div>

                      <div className="mt-4 flex min-w-0 flex-wrap gap-2">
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

                      <div className="mt-4 grid min-w-0 gap-3 sm:grid-cols-3">
                        <div className="min-w-0 rounded-xl bg-slate-50 p-3">
                          <p className="text-[11px] font-black tracking-[0.12em] text-slate-400">
                            {isGerman ? "ZAHLUNGSDATUM" : "ÖDEME TARİHİ"}
                          </p>

                          <p className="mt-2 break-words text-sm font-bold text-slate-800">
                            {formatDate(
                              payment.payment_date,
                              locale
                            )}
                          </p>
                        </div>

                        <div className="min-w-0 rounded-xl bg-slate-50 p-3">
                          <p className="text-[11px] font-black tracking-[0.12em] text-slate-400">
                            {isGerman ? "ZEITRAUM / MONAT" : "DÖNEM / AY"}
                          </p>

                          <p className="mt-2 break-words text-sm font-bold text-slate-800">
                            {formatMonthLabel(
                              payment.for_month,
                              locale
                            )}
                          </p>
                        </div>

                        <div className="min-w-0 rounded-xl bg-emerald-50 p-3">
                          <p className="text-[11px] font-black tracking-[0.12em] text-emerald-700">
                            {isGerman ? "BETRAG" : "TUTAR"}
                          </p>

                          <p
                            className={`mt-2 break-words text-lg font-black tabular-nums ${
                              payment.status ===
                              "posted"
                                ? "text-emerald-900"
                                : "text-slate-500 line-through"
                            }`}
                          >
                            {formatEuro(
                              payment.amount
                            )}
                          </p>
                        </div>
                      </div>

                      {payment.note && (
                        <div className="mt-3 min-w-0 rounded-xl border border-slate-200 bg-slate-50 p-3">
                          <p className="text-[11px] font-black tracking-[0.12em] text-slate-400">
                            {isGerman ? "NOTIZ" : "NOT"}
                          </p>

                          <p className="mt-1 break-words text-sm leading-6 text-slate-600">
                            {payment.note}
                          </p>
                        </div>
                      )}

                      {payment.status ===
                        "cancelled" &&
                        (payment.cancellation_reason ||
                          cancelledAt) && (
                          <div className="mt-3 min-w-0 rounded-xl border border-rose-200 bg-rose-50 p-3">
                            <p className="text-[11px] font-black tracking-[0.12em] text-rose-700">
                              {isGerman ? "STORNOINFORMATION" : "İPTAL BİLGİSİ"}
                            </p>

                            {payment.cancellation_reason && (
                              <p className="mt-1 break-words text-sm leading-6 text-rose-800">
                                {
                                  payment.cancellation_reason
                                }
                              </p>
                            )}

                            {cancelledAt && (
                              <p className="mt-1 text-xs font-semibold text-rose-600">
                                {isGerman ? "Storniert am" : "İptal zamanı"}:{" "}
                                {cancelledAt}
                              </p>
                            )}
                          </div>
                        )}

                      <div className="mt-auto flex min-w-0 flex-wrap gap-2 pt-4">
                        {paymentDetailLinks(
                          payment,
                          isGerman
                        ).map((link) => (
                          <Link
                            key={link.href}
                            href={link.href}
                            className={`inline-flex min-h-10 flex-1 items-center justify-center rounded-xl border px-3 py-2 text-center text-sm font-bold transition sm:flex-none ${link.className}`}
                          >
                            {link.label}
                          </Link>
                        ))}
                      </div>
                    </article>
                  );
                }
              )}
              </div>

              {totalPages > 1 && (
                <nav
                  aria-label={
                    isGerman
                      ? "Seitennavigation der Zahlungen"
                      : "Ödeme kayıtları sayfa navigasyonu"
                  }
                  className="mt-6 flex flex-col gap-3 border-t border-slate-200 pt-5 sm:flex-row sm:items-center sm:justify-between"
                >
                  <p className="text-sm font-semibold text-slate-500">
                    {isGerman
                      ? `Seite ${currentPage} von ${totalPages} · maximal ${PAYMENTS_PER_PAGE} Einträge pro Seite`
                      : `Sayfa ${currentPage} / ${totalPages} · her sayfada en fazla ${PAYMENTS_PER_PAGE} kayıt`}
                  </p>

                  <div className="flex items-center gap-2">
                    {currentPage > 1 ? (
                      <Link
                        href={buildPageHref(
                          currentPage - 1
                        )}
                        rel="prev"
                        className="inline-flex min-h-11 items-center justify-center rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-black text-slate-700 transition hover:bg-slate-50"
                      >
                        {isGerman
                          ? "Zurück"
                          : "Önceki"}
                      </Link>
                    ) : (
                      <span
                        aria-disabled="true"
                        className="inline-flex min-h-11 cursor-not-allowed items-center justify-center rounded-xl border border-slate-100 bg-slate-50 px-4 py-2 text-sm font-black text-slate-300"
                      >
                        {isGerman
                          ? "Zurück"
                          : "Önceki"}
                      </span>
                    )}

                    {currentPage < totalPages ? (
                      <Link
                        href={buildPageHref(
                          currentPage + 1
                        )}
                        rel="next"
                        className="inline-flex min-h-11 items-center justify-center rounded-xl bg-[#264253] px-4 py-2 text-sm font-black text-white transition hover:bg-[#1d3542]"
                      >
                        {isGerman
                          ? "Weiter"
                          : "Sonraki"}
                      </Link>
                    ) : (
                      <span
                        aria-disabled="true"
                        className="inline-flex min-h-11 cursor-not-allowed items-center justify-center rounded-xl border border-slate-100 bg-slate-50 px-4 py-2 text-sm font-black text-slate-300"
                      >
                        {isGerman
                          ? "Weiter"
                          : "Sonraki"}
                      </span>
                    )}
                  </div>
                </nav>
              )}
            </>
          ) : (
            <EmptyState
              title={isGerman ? "Keine Zahlung gefunden" : "Ödeme bulunamadı"}
              description={
                hasActiveFilter
                  ? isGerman
                    ? "Für die ausgewählten Filter wurde keine Zahlung gefunden. Setze die Filter zurück, um alle Zahlungen anzuzeigen."
                    : "Seçili filtrelere uygun ödeme kaydı bulunamadı. Filtreleri temizleyerek tüm ödemeleri tekrar görüntüleyebilirsin."
                  : isGerman
                    ? "Es sind noch keine Zahlungen vorhanden. Erfasse die erste Zahlung, um zu beginnen."
                    : "Henüz ödeme kaydı bulunmuyor. İlk ödeme kaydını oluşturarak başlayabilirsin."
              }
              action={
                hasActiveFilter ? (
                  <Link
                    href="/odemeler"
                    className="inline-flex min-h-11 items-center justify-center rounded-xl border border-slate-200 bg-white px-5 py-3 font-bold text-slate-700 transition hover:bg-slate-50"
                  >
                    {isGerman ? "Filter zurücksetzen" : "Filtreleri Temizle"}
                  </Link>
                ) : (
                  <Link
                    href="/odemeler/yeni"
                    className="inline-flex min-h-11 items-center justify-center rounded-xl bg-blue-600 px-5 py-3 font-bold text-white transition hover:bg-blue-700"
                  >
                    {isGerman ? "+ Neue Zahlung" : "+ Yeni Ödeme Kaydet"}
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
