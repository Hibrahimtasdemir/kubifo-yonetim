import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { requireAnyRole } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { restoreStudent } from "./pasife-al/actions";
import PageHeader from "@/components/ui/PageHeader";
import StatCard from "@/components/ui/StatCard";
import SectionCard from "@/components/ui/SectionCard";
import EmptyState from "@/components/ui/EmptyState";
import StatusPill from "@/components/ui/StatusPill";
import ToastNotification from "@/components/ui/ToastNotification";

type Student = {
  id: string;
  first_name: string;
  last_name: string;
  birth_date: string | null;
  notes: string | null;
  is_active: boolean;
  created_at: string;
  inactive_at: string | null;
  inactive_reason: string | null;
};

type Enrollment = {
  monthly_fee: number | string;
  start_date: string;
  end_date: string | null;
  is_active: boolean;
  courses: {
    name: string;
  } | null;
  classes: {
    id: string;
    name: string;
  } | null;
};

type GuardianLink = {
  relationship: string;
  is_primary: boolean;
  guardians: {
    first_name: string;
    last_name: string;
    phone: string;
    email: string | null;
  } | null;
};

type RegistrationPaymentMethod =
  | "cash"
  | "sepa";

type RegistrationDetails = {
  fee_payment_method: RegistrationPaymentMethod | null;
};

type SepaMandate = {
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
  created_at: string;
};

type PaymentStatus = "posted" | "cancelled";

type Payment = {
  id: string;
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

type LearningProgressSummaryRow = {
  status: "developing" | "achieved" | "review_needed";
};

type MemorizationProgressSummaryRow = {
  status: "learning" | "with_help" | "memorized" | "review_needed";
};
const PAYMENT_PREVIEW_LIMIT = 6;

type StudentDetailPageProps = {
  params: Promise<{
    id: string;
  }>;
  searchParams: Promise<{
    success?: string;
    payments?: string;
  }>;
};

type DetailCardTone =
  "slate" | "brand" | "blue" | "emerald" | "red" | "amber" | "violet";

function toNumber(value: number | string | null | undefined) {
  const numberValue = Number(value ?? 0);

  return Number.isFinite(numberValue) ? numberValue : 0;
}

function getNumberLocale(locale: string) {
  return locale === "de" ? "de-DE" : "tr-TR";
}

function formatEuro(amount: number | string, locale: string) {
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency: "EUR",
  }).format(toNumber(amount));
}

function formatDate(
  dateValue: string | null,
  locale: string,
  fallbackLabel: string,
) {
  if (!dateValue) {
    return fallbackLabel;
  }

  const datePart = dateValue.slice(0, 10);

  return new Intl.DateTimeFormat(locale, {
    day: "2-digit",
    month: "long",
    year: "numeric",
  }).format(new Date(`${datePart}T12:00:00`));
}

function formatMonth(dateValue: string | null, locale: string) {
  if (!dateValue) {
    return "—";
  }

  const [year, month] = dateValue.split("-");

  return new Intl.DateTimeFormat(locale, {
    month: "long",
    year: "numeric",
  }).format(new Date(Number(year), Number(month) - 1, 1));
}

function getCurrentMonthStartInBerlin() {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Berlin",
    year: "numeric",
    month: "2-digit",
  }).formatToParts(new Date());

  const year = parts.find((part) => part.type === "year")?.value;

  const month = parts.find((part) => part.type === "month")?.value;

  return `${year}-${month}-01`;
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
  return paymentMethod === "cash" ? ("warning" as const) : ("info" as const);
}

function paymentStatusTone(status: PaymentStatus) {
  return status === "posted" ? ("success" as const) : ("danger" as const);
}

function formatMaskedIban(countryCode: string, last4: string) {
  const safeCountryCode = countryCode.trim().toUpperCase().slice(0, 2);
  const safeLast4 = last4.trim().toUpperCase().slice(-4);

  if (!safeCountryCode || !safeLast4) {
    return "••••";
  }

  return `${safeCountryCode}•• •••• •••• •••• ${safeLast4}`;
}

function PrinterIcon({
  className = "h-5 w-5",
}: {
  className?: string;
}) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      <path d="M6 9V3h12v6" />
      <path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2" />
      <path d="M6 14h12v7H6z" />
      <path d="M18 12h.01" />
    </svg>
  );
}

export default async function StudentDetailPage({
  params,
  searchParams,
}: StudentDetailPageProps) {
  const [currentUser, locale, t, common, actions, status] = await Promise.all([
    requireAnyRole("admin", "finance"),
    getLocale(),
    getTranslations("Students.detail"),
    getTranslations("Common"),
    getTranslations("Actions"),
    getTranslations("Status"),
  ]);

  const numberLocale = getNumberLocale(locale);

  const formatCurrency = (amount: number | string) =>
    formatEuro(amount, numberLocale);

  const formatLocalizedDate = (value: string | null) =>
    formatDate(value, numberLocale, common("unspecified"));

  const formatLocalizedMonth = (value: string | null) =>
    formatMonth(value, numberLocale);

  const isAdmin = currentUser.role === "admin";

  const { id } = await params;

const {
  success,
  payments: paymentsView,
} = await searchParams;

const showAllPayments =
  paymentsView === "all";

  const successMessages: Record<
    string,
    {
      title: string;
      description?: string;
    }
  > = {
    "student-created": {
      title: t("toast.studentCreated.title"),
      description: t("toast.studentCreated.description"),
    },
    "student-updated": {
      title: t("toast.studentUpdated.title"),
      description: t("toast.studentUpdated.description"),
    },
    "class-course-updated": {
      title: t("toast.educationUpdated.title"),
      description: t("toast.educationUpdated.description"),
    },
    "student-deactivated": {
      title: t("toast.studentDeactivated.title"),
      description: t("toast.studentDeactivated.description"),
    },
    "student-archived": {
      title: t("toast.studentArchived.title"),
      description: t("toast.studentArchived.description"),
    },
    "student-restored": {
      title: t("toast.studentRestored.title"),
      description: t("toast.studentRestored.description"),
    },
    "payment-created": {
      title: t("toast.paymentCreated.title"),
      description: t("toast.paymentCreated.description"),
    },
    "payment-cancelled": {
      title: t("toast.paymentCancelled.title"),
      description: t("toast.paymentCancelled.description"),
    },
  };

  const successMessage = success ? (successMessages[success] ?? null) : null;

  const paymentTypeLabels: Record<string, string> = {
    course_fee: t("paymentTypes.courseFee"),
    membership_fee: t("paymentTypes.membershipFee"),
    donation: t("paymentTypes.donation"),
    other: t("paymentTypes.other"),
  };

  const paymentMethodLabels: Record<string, string> = {
    cash: t("paymentMethods.cash"),
    manual_bank: t("paymentMethods.bank"),
  };

  const relationshipLabels: Record<string, string> = {
    mother: t("relationships.mother"),
    father: t("relationships.father"),
    parent: t("relationships.parent"),
    guardian: t("relationships.guardian"),
    other: t("relationships.other"),
  };

  const paymentStatusLabels: Record<PaymentStatus, string> = {
    posted: status("valid"),
    cancelled: status("cancelled"),
  };

  const paymentTypeLabel = (value: string) => paymentTypeLabels[value] ?? value;

  const paymentMethodLabel = (value: string) =>
    paymentMethodLabels[value] ?? value;

  const relationshipLabel = (value: string) =>
    relationshipLabels[value] ?? value;

  const detailUi =
    locale === "de"
      ? {
          classLabel: "Klasse",
          classMissing: "Keine Klasse zugewiesen",
          openClass: "Klasse öffnen",
        }
      : {
          classLabel: "Sınıf",
          classMissing: "Sınıf atanmamış",
          openClass: "Sınıfı Aç",
        };

  const sepaUi =
    locale === "de"
      ? {
          paymentEyebrow: "ZAHLUNGSART",
          cashTitle: "Barzahlung",
          cashDescription:
            "Die Bildungsbeiträge werden persönlich bezahlt. Für diesen Schüler sind keine Bankdaten und kein SEPA-Lastschriftmandat erforderlich.",
          cashBadge: "Barzahlung",
          legacyTitle: "Zahlungsart nicht dokumentiert",
          legacyDescription:
            "Bei diesem älteren Datensatz wurde die vereinbarte Zahlungsart noch nicht separat gespeichert.",
          eyebrow: "SEPA-MANDAT",
          title: "Erfasste Einzugsermächtigung",
          description:
            "Sichere Zusammenfassung des erteilten SEPA-Mandats. Diese Anwendung ist nicht mit einer Bank verbunden und löst selbst keine Abbuchung aus.",
          mandateRecorded: "Mandat erfasst",
          mandateInactive: "Mandat inaktiv",
          noBankConnection: "Keine Bankanbindung",
          accountHolder: "Kontoinhaber",
          iban: "IBAN",
          bic: "BIC",
          bankName: "Kreditinstitut",
          mandateReference: "Mandatsreferenz",
          mandateDate: "Datum der Mandatserteilung",
          mandatePlace: "Ort der Mandatserteilung",
          collectionDay: "Vorgesehener Einzugstag",
          collectionDayValue: (day: number) => `Monatlich am ${day}. Tag`,
          bankProcessing: "Bearbeitung im Banksystem",
          bankProcessingValue: "Außerhalb der Anwendung",
          securityTitle: "Datenschutz",
          securityDescription:
            "Die vollständige IBAN wird verschlüsselt gespeichert und weder auf dieser Seite noch im Aktivitätsprotokoll angezeigt.",
          emptyTitle: "Kein SEPA-Mandat vorhanden",
          emptyDescription:
            "Für diesen Schüler wurde noch keine SEPA-Einzugsermächtigung erfasst.",
          revokedAt: "Deaktiviert am",
          revokedReason: "Grund der Deaktivierung",
        }
      : {
          paymentEyebrow: "ÖDEME YÖNTEMİ",
          cashTitle: "Elden Ödeme",
          cashDescription:
            "Eğitim aidatı elden ödenir. Bu öğrenci için banka bilgisi ve SEPA otomatik tahsilat talimatı gerekli değildir.",
          cashBadge: "Elden Ödeme",
          legacyTitle: "Ödeme yöntemi kayıtlı değil",
          legacyDescription:
            "Bu eski kayıtta veliyle kararlaştırılan ödeme yöntemi ayrı bir alan olarak henüz kayıt altına alınmamış.",
          eyebrow: "SEPA YETKİSİ",
          title: "Kayıtlı otomatik tahsilat talimatı",
          description:
            "Veli tarafından verilen SEPA yetkisinin güvenli özeti. Bu uygulama bankaya bağlı değildir ve kendi başına tahsilat başlatmaz.",
          mandateRecorded: "Yetki kayıtlı",
          mandateInactive: "Yetki pasif",
          noBankConnection: "Banka bağlantısı yok",
          accountHolder: "Hesap Sahibi",
          iban: "IBAN",
          bic: "BIC",
          bankName: "Banka",
          mandateReference: "Mandat Referansı",
          mandateDate: "Talimat Tarihi",
          mandatePlace: "Talimatın Verildiği Yer",
          collectionDay: "Planlanan Tahsilat Günü",
          collectionDayValue: (day: number) => `Her ayın ${day}. günü`,
          bankProcessing: "Banka Sistemindeki İşlem",
          bankProcessingValue: "Uygulama dışında yürütülür",
          securityTitle: "Veri güvenliği",
          securityDescription:
            "Tam IBAN şifreli saklanır; bu sayfada veya işlem geçmişinde hiçbir zaman açık biçimde gösterilmez.",
          emptyTitle: "SEPA talimatı bulunmuyor",
          emptyDescription:
            "Bu öğrenci için henüz bir SEPA otomatik tahsilat yetkisi kaydedilmemiş.",
          revokedAt: "Pasife Alınma Tarihi",
          revokedReason: "Pasife Alma Nedeni",
        };

  const [
    studentResponse,
    enrollmentResponse,
    guardianResponse,
    paymentsResponse,
    registrationDetailsResponse,
    sepaResponse,
  ] = await Promise.all([
    supabaseAdmin
      .from("students")
      .select(
        "id, first_name, last_name, birth_date, notes, is_active, inactive_at, inactive_reason, created_at",
      )
      .eq("id", id)
      .maybeSingle(),

    supabaseAdmin
      .from("enrollments")
      .select(
        "monthly_fee, start_date, end_date, is_active, courses(name), classes(id, name)",
      )
      .eq("student_id", id)
      .eq("is_active", true)
      .order("start_date", {
        ascending: false,
      })
      .limit(1)
      .maybeSingle(),

    supabaseAdmin
      .from("student_guardians")
      .select(
        "relationship, is_primary, guardians(first_name, last_name, phone, email)",
      )
      .eq("student_id", id)
      .eq("is_primary", true)
      .maybeSingle(),

    supabaseAdmin
      .from("payments")
      .select(
        "id, payment_type, payment_method, amount, payment_date, for_month, note, receipt_number, status, cancelled_at, cancellation_reason",
      )
      .eq("student_id", id)
      .order("payment_date", {
        ascending: false,
      })
      .order("created_at", {
        ascending: false,
      }),

    supabaseAdmin
      .from("student_registration_details")
      .select("fee_payment_method")
      .eq("student_id", id)
      .maybeSingle(),

    supabaseAdmin
      .from("student_sepa_mandates")
      .select(
        "id, mandate_reference, account_holder, iban_last4, iban_country_code, bic, bank_name, mandate_place, mandate_signed_date, collection_day, authorization_version, is_active, revoked_at, revoked_reason, created_at",
      )
      .eq("student_id", id)
      .order("is_active", {
        ascending: false,
      })
      .order("created_at", {
        ascending: false,
      })
      .limit(1)
      .maybeSingle(),
  ]);

  if (studentResponse.error) {
    console.error("[Öğrenci detayı alınamadı]", studentResponse.error);
  }

  if (studentResponse.error || !studentResponse.data) {
    notFound();
  }

  if (enrollmentResponse.error) {
    console.error(
      "[Öğrenci aktif eğitim kaydı alınamadı]",
      enrollmentResponse.error,
    );
  }

  if (guardianResponse.error) {
    console.error("[Öğrenci veli bilgisi alınamadı]", guardianResponse.error);
  }

  if (paymentsResponse.error) {
    console.error("[Öğrenci ödemeleri alınamadı]", paymentsResponse.error);
  }

  if (registrationDetailsResponse.error) {
    console.error(
      "[Öğrenci kayıt ödeme yöntemi alınamadı]",
      registrationDetailsResponse.error,
    );
  }

  if (sepaResponse.error) {
    console.error("[Öğrenci SEPA mandatı alınamadı]", sepaResponse.error);
  }

  let learningProgressRows: LearningProgressSummaryRow[] = [];
  let memorizationProgressRows: MemorizationProgressSummaryRow[] = [];
  let learningProgressError: unknown = null;
  let memorizationProgressError: unknown = null;

  if (isAdmin) {
    const [learningProgressResponse, memorizationProgressResponse] =
      await Promise.all([
        supabaseAdmin
          .from("student_curriculum_assessments")
          .select("status")
          .eq("student_id", id),
        supabaseAdmin
          .from("student_memorization_progress")
          .select("status")
          .eq("student_id", id),
      ]);

    if (learningProgressResponse.error) {
      console.error(
        "[Öğrenci gelişim özeti alınamadı]",
        learningProgressResponse.error,
      );
      learningProgressError = learningProgressResponse.error;
    } else {
      learningProgressRows =
        (learningProgressResponse.data ?? []) as LearningProgressSummaryRow[];
    }

    if (memorizationProgressResponse.error) {
      console.error(
        "[Öğrenci ezber özeti alınamadı]",
        memorizationProgressResponse.error,
      );
      memorizationProgressError = memorizationProgressResponse.error;
    } else {
      memorizationProgressRows =
        (memorizationProgressResponse.data ??
          []) as MemorizationProgressSummaryRow[];
    }
  }

  const relatedDataError = Boolean(
    enrollmentResponse.error ||
      guardianResponse.error ||
      paymentsResponse.error ||
      registrationDetailsResponse.error ||
      sepaResponse.error ||
      learningProgressError ||
      memorizationProgressError,
  );

  const student = studentResponse.data as Student;

  const enrollment = enrollmentResponse.data as unknown as Enrollment | null;

  const guardianLink = guardianResponse.data as unknown as GuardianLink | null;

  const guardian = guardianLink?.guardians;

  const payments = (paymentsResponse.data ?? []) as Payment[];
  const visiblePayments =
  showAllPayments
    ? payments
    : payments.slice(
        0,
        PAYMENT_PREVIEW_LIMIT
      );

const hasMorePayments =
  payments.length >
  PAYMENT_PREVIEW_LIMIT;

  const registrationDetails =
    registrationDetailsResponse.data as RegistrationDetails | null;

  const sepaMandate = sepaResponse.data as SepaMandate | null;

  const feePaymentMethod: RegistrationPaymentMethod | null =
    registrationDetails?.fee_payment_method ??
    (sepaMandate ? "sepa" : null);

  const isCashRegistration =
    feePaymentMethod === "cash";

  const hasSepaRegistration =
    feePaymentMethod === "sepa";

  const achievedLearningProgressCount = learningProgressRows.filter(
    (assessment) => assessment.status === "achieved",
  ).length;
  const developingLearningProgressCount = learningProgressRows.filter(
    (assessment) => assessment.status === "developing",
  ).length;
  const reviewNeededLearningProgressCount = learningProgressRows.filter(
    (assessment) => assessment.status === "review_needed",
  ).length;
  const memorizedCount = memorizationProgressRows.filter(
    (progress) => progress.status === "memorized",
  ).length;
  const learningMemorizationCount = memorizationProgressRows.filter(
    (progress) => progress.status === "learning",
  ).length;
  const withHelpMemorizationCount = memorizationProgressRows.filter(
    (progress) => progress.status === "with_help",
  ).length;
  const reviewNeededMemorizationCount = memorizationProgressRows.filter(
    (progress) => progress.status === "review_needed",
  ).length;

  const maskedIban = sepaMandate
    ? formatMaskedIban(
        sepaMandate.iban_country_code,
        sepaMandate.iban_last4,
      )
    : "—";

  const currentMonth = getCurrentMonthStartInBerlin();

  const monthlyFee = enrollment ? toNumber(enrollment.monthly_fee) : 0;

  const postedPayments = payments.filter(
    (payment) => payment.status === "posted",
  );

  const cancelledPayments = payments.filter(
    (payment) => payment.status === "cancelled",
  );

  const paidAmountForCurrentMonth = postedPayments
    .filter(
      (payment) =>
        payment.payment_type === "course_fee" &&
        payment.for_month === currentMonth,
    )
    .reduce((total, payment) => total + toNumber(payment.amount), 0);

  const totalPaidAmount = postedPayments.reduce(
    (total, payment) => total + toNumber(payment.amount),
    0,
  );

  const outstandingAmount = Math.max(monthlyFee - paidAmountForCurrentMonth, 0);

  const feeStatusKey: "noEnrollment" | "paid" | "partial" | "outstanding" =
    !enrollment
      ? "noEnrollment"
      : paidAmountForCurrentMonth >= monthlyFee
        ? "paid"
        : paidAmountForCurrentMonth > 0
          ? "partial"
          : "outstanding";

  const feeStatusLabels = {
    noEnrollment: t("feeStatus.noEnrollment"),
    paid: status("paid"),
    partial: status("partialPayment"),
    outstanding: status("outstanding"),
  };

  const feeStatusTone =
    feeStatusKey === "paid"
      ? ("success" as const)
      : feeStatusKey === "partial"
        ? ("warning" as const)
        : feeStatusKey === "outstanding"
          ? ("danger" as const)
          : ("neutral" as const);

  const studentFullName = `${student.first_name} ${student.last_name}`.trim();

  const canCreatePayment = student.is_active;

  const currentMonthAidatCards: {
    title: string;
    value: string;
    description: string;
    tone: DetailCardTone;
  }[] = [
    {
      title: t("feeCards.monthlyFee.title"),
      value: enrollment ? formatCurrency(monthlyFee) : "—",
      description: enrollment
        ? t("feeCards.monthlyFee.description")
        : t("feeCards.monthlyFee.noEnrollment"),
      tone: "brand",
    },
    {
      title: t("feeCards.paidThisMonth.title"),
      value: formatCurrency(paidAmountForCurrentMonth),
      description: t("feeCards.paidThisMonth.description", {
        month: formatLocalizedMonth(currentMonth),
      }),
      tone: "emerald",
    },
    {
      title: t("feeCards.outstanding.title"),
      value: enrollment ? formatCurrency(outstandingAmount) : "—",
      description: enrollment
        ? t("feeCards.outstanding.description")
        : t("feeCards.outstanding.unavailable"),
      tone: outstandingAmount > 0 ? "red" : "emerald",
    },
  ];

  const studentInfoCards: {
    title: string;
    value: string;
    description: string;
    tone: DetailCardTone;
  }[] = [
    {
      title: t("summary.studentStatus.title"),
      value: student.is_active ? status("active") : status("inactive"),
      description: student.is_active
        ? t("summary.studentStatus.activeDescription")
        : t("summary.studentStatus.inactiveDescription"),
      tone: student.is_active ? "emerald" : "slate",
    },
    {
      title: t("summary.educationStatus.title"),
      value: enrollment
        ? t("summary.educationStatus.activeValue")
        : t("summary.educationStatus.inactiveValue"),
      description:
        enrollment?.courses?.name ??
        t("summary.educationStatus.noEnrollmentDescription"),
      tone: enrollment ? "blue" : "amber",
    },
    {
      title: t("summary.validCollection.title"),
      value: formatCurrency(totalPaidAmount),
      description: t("summary.validCollection.description", {
        validCount: postedPayments.length,
        cancelledCount: cancelledPayments.length,
      }),
      tone: "violet",
    },
  ];

  return (
    <main className="min-h-screen overflow-x-clip bg-slate-100 p-4 text-slate-900 sm:p-6 md:p-8 lg:p-10">
      <div className="mx-auto max-w-[1400px]">
        <PageHeader
          eyebrow={t("header.eyebrow")}
          title={studentFullName}
          description={t("header.description")}
          actions={
            <div className="grid w-full min-w-0 gap-2 sm:grid-cols-2 lg:flex lg:w-auto lg:flex-wrap lg:justify-end">
              <Link
                href={`/ogrenciler/${student.id}/kayit-formu`}
                target="_blank"
                rel="noreferrer"
                aria-label={actions("registrationForm")}
                className="group inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-violet-200 bg-violet-50 px-4 py-2 text-sm font-bold text-violet-700 transition hover:border-violet-300 hover:bg-violet-100 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-violet-500/20"
              >
                <PrinterIcon className="h-4 w-4 shrink-0 transition group-hover:scale-110 motion-reduce:transition-none" />
                <span>{actions("registrationForm")}</span>
              </Link>

              {canCreatePayment && (
                <Link
                  href={`/ogrenciler/${student.id}/odemeler/yeni`}
                  className="inline-flex h-11 items-center justify-center rounded-xl bg-emerald-600 px-4 text-sm font-bold text-white transition hover:bg-emerald-700"
                >
                  {actions("recordPayment")}
                </Link>
              )}

              {isAdmin && (
                <Link
                  href={`/ogrenciler/${student.id}/gelisim-pasaportu`}
                  className="inline-flex h-11 items-center justify-center rounded-xl border border-emerald-200 bg-emerald-50 px-4 text-sm font-black text-emerald-700 transition hover:bg-emerald-100"
                >
                  {locale === "de"
                    ? "Entwicklungspass"
                    : "Gelişim Pasaportu"}
                </Link>
              )}

              {isAdmin && (
                <Link
                  href={`/ogrenciler/${student.id}/duzenle`}
                  className="inline-flex h-11 items-center justify-center rounded-xl bg-blue-600 px-4 text-sm font-bold text-white transition hover:bg-blue-700"
                >
                  {actions("edit")}
                </Link>
              )}

              {isAdmin && (
                <details className="relative min-w-0">
                  <summary className="inline-flex h-11 w-full cursor-pointer list-none items-center justify-center rounded-xl border border-slate-200 bg-white px-4 text-sm font-bold text-slate-700 transition hover:bg-slate-50 lg:w-auto">
                    {actions("otherActions")}
                  </summary>

                  <div className="mt-2 rounded-2xl border border-slate-200 bg-white p-3 shadow-lg lg:w-64">
                    {student.is_active && (
                      <>
                        <Link
                          href={`/ogrenciler/${student.id}/sinif-kurs`}
                          className="block rounded-xl px-4 py-3 text-sm font-bold text-sky-700 transition hover:bg-sky-50"
                        >
                          {actions("manageClassEducation")}
                        </Link>

                        <Link
                          href={`/ogrenciler/${student.id}/pasife-al`}
                          className="mt-1 block rounded-xl px-4 py-3 text-sm font-bold text-amber-700 transition hover:bg-amber-50"
                        >
                          {actions("deactivate")}
                        </Link>
                      </>
                    )}

                    {!student.is_active && (
                      <form action={restoreStudent}>
                        <input
                          type="hidden"
                          name="studentId"
                          value={student.id}
                        />

                        <button
                          type="submit"
                          className="w-full rounded-xl px-4 py-3 text-left text-sm font-bold text-emerald-700 transition hover:bg-emerald-50"
                        >
                          {actions("reactivate")}
                        </button>
                      </form>
                    )}

                    <Link
                      href={`/ogrenciler/${student.id}/sil`}
                      className="mt-1 block rounded-xl px-4 py-3 text-sm font-bold text-red-700 transition hover:bg-red-50"
                    >
                      {actions("deleteCheck")}
                    </Link>
                  </div>
                </details>
              )}
            </div>
          }
        />

        {successMessage && (
          <ToastNotification
            key={success}
            type="success"
            title={successMessage.title}
            description={successMessage.description}
          />
        )}

        {relatedDataError && (
          <div
            role="alert"
            className="mb-6 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-amber-900"
          >
            <p className="font-bold">{t("relatedDataError.title")}</p>
            <p className="mt-1 text-sm">{t("relatedDataError.description")}</p>
          </div>
        )}

        <section className="mb-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {studentInfoCards.map((card) => (
            <StatCard
              key={card.title}
              title={card.title}
              value={card.value}
              description={card.description}
              tone={card.tone}
            />
          ))}
        </section>

        {!student.is_active && (
          <section className="mb-8 rounded-3xl border border-amber-200 bg-amber-50 p-6 text-amber-950 shadow-sm">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <p className="text-sm font-black tracking-widest text-amber-700">
                  {t("inactiveBanner.eyebrow")}
                </p>

                <p className="mt-2 text-xl font-black">
                  {t("inactiveBanner.title")}
                </p>

                <p className="mt-2 text-sm leading-6 text-amber-800">
                  {t("inactiveBanner.description")}
                </p>
              </div>

              <StatusPill tone="warning">
                {t("inactiveBanner.badge")}
              </StatusPill>
            </div>

            <div className="mt-5 grid gap-3 md:grid-cols-2">
              <div className="rounded-2xl bg-white/70 p-4">
                <p className="text-sm text-amber-700">
                  {t("inactiveBanner.inactiveDate")}
                </p>
                <p className="mt-1 font-bold">
                  {formatLocalizedDate(student.inactive_at)}
                </p>
              </div>

              <div className="rounded-2xl bg-white/70 p-4">
                <p className="text-sm text-amber-700">
                  {t("inactiveBanner.reason")}
                </p>
                <p className="mt-1 font-bold">
                  {student.inactive_reason || common("unspecified")}
                </p>
              </div>
            </div>
          </section>
        )}

        {isAdmin && (
          <SectionCard
            className="mb-8"
            eyebrow={t("learningProgress.eyebrow")}
            title={t("learningProgress.title")}
            description={t("learningProgress.description")}
            actions={
              <Link
                href={`/ogrenciler/${student.id}/gelisim`}
                className="inline-flex min-h-11 items-center justify-center rounded-xl border border-violet-200 bg-violet-50 px-4 py-3 text-sm font-black text-violet-700 transition hover:bg-violet-100"
              >
                {t("learningProgress.openHistory")}
              </Link>
            }
          >
            {learningProgressRows.length > 0 ? (
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <StatCard
                  title={t("learningProgress.achieved.title")}
                  value={String(achievedLearningProgressCount)}
                  description={t("learningProgress.achieved.description")}
                  tone="emerald"
                />
                <StatCard
                  title={t("learningProgress.developing.title")}
                  value={String(developingLearningProgressCount)}
                  description={t("learningProgress.developing.description")}
                  tone="blue"
                />
                <StatCard
                  title={t("learningProgress.reviewNeeded.title")}
                  value={String(reviewNeededLearningProgressCount)}
                  description={t("learningProgress.reviewNeeded.description")}
                  tone="amber"
                />
                <StatCard
                  title={t("learningProgress.total.title")}
                  value={String(learningProgressRows.length)}
                  description={t("learningProgress.total.description")}
                  tone="violet"
                />
              </div>
            ) : (
              <EmptyState
                title={t("learningProgress.emptyTitle")}
                description={t("learningProgress.emptyDescription")}
                action={
                  <Link
                    href={`/ogrenciler/${student.id}/gelisim`}
                    className="inline-flex min-h-11 items-center justify-center rounded-xl border border-violet-200 bg-violet-50 px-5 py-3 font-black text-violet-700 transition hover:bg-violet-100"
                  >
                    {t("learningProgress.openHistory")}
                  </Link>
                }
              />
            )}
          </SectionCard>
        )}

        {isAdmin && (
          <SectionCard
            className="mb-8"
            eyebrow={t("memorizationTracking.eyebrow")}
            title={t("memorizationTracking.title")}
            description={t("memorizationTracking.description")}
            actions={
              <Link
                href={`/ogrenciler/${student.id}/ezber-kuran`}
                className="inline-flex min-h-11 items-center justify-center rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-black text-emerald-700 transition hover:bg-emerald-100"
              >
                {t("memorizationTracking.openTracking")}
              </Link>
            }
          >
            {memorizationProgressRows.length > 0 ? (
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <StatCard
                  title={t("memorizationTracking.memorized.title")}
                  value={String(memorizedCount)}
                  description={t("memorizationTracking.memorized.description")}
                  tone="emerald"
                />
                <StatCard
                  title={t("memorizationTracking.learning.title")}
                  value={String(learningMemorizationCount)}
                  description={t("memorizationTracking.learning.description")}
                  tone="blue"
                />
                <StatCard
                  title={t("memorizationTracking.withHelp.title")}
                  value={String(withHelpMemorizationCount)}
                  description={t("memorizationTracking.withHelp.description")}
                  tone="violet"
                />
                <StatCard
                  title={t("memorizationTracking.reviewNeeded.title")}
                  value={String(reviewNeededMemorizationCount)}
                  description={t(
                    "memorizationTracking.reviewNeeded.description",
                  )}
                  tone="amber"
                />
              </div>
            ) : (
              <EmptyState
                title={t("memorizationTracking.emptyTitle")}
                description={t("memorizationTracking.emptyDescription")}
                action={
                  <Link
                    href={`/ogrenciler/${student.id}/ezber-kuran`}
                    className="inline-flex min-h-11 items-center justify-center rounded-xl border border-emerald-200 bg-emerald-50 px-5 py-3 font-black text-emerald-700 transition hover:bg-emerald-100"
                  >
                    {t("memorizationTracking.openTracking")}
                  </Link>
                }
              />
            )}
          </SectionCard>
        )}

        <SectionCard
          className="mb-8"
          eyebrow={t("feeSection.eyebrow")}
          title={t("feeSection.title", {
            month: formatLocalizedMonth(currentMonth),
          })}
          description={t("feeSection.description")}
          actions={
            <StatusPill tone={feeStatusTone} className="px-4 py-2 text-sm">
              {feeStatusLabels[feeStatusKey]}
            </StatusPill>
          }
        >
          {enrollment ? (
            <div className="grid gap-5 sm:grid-cols-3">
              {currentMonthAidatCards.map((card) => (
                <StatCard
                  key={card.title}
                  title={card.title}
                  value={card.value}
                  description={card.description}
                  tone={card.tone}
                />
              ))}
            </div>
          ) : (
            <EmptyState
              title={t("feeSection.empty.title")}
              description={t("feeSection.empty.description")}
              action={
                isAdmin ? (
                  <Link
                    href={`/ogrenciler/${student.id}/sinif-kurs`}
                    className="inline-flex rounded-xl bg-blue-600 px-5 py-3 font-bold text-white transition hover:bg-blue-700"
                  >
                    {actions("createEducationRecord")}
                  </Link>
                ) : null
              }
            />
          )}
        </SectionCard>

        <div className="grid gap-6 xl:grid-cols-2">
          <SectionCard
            eyebrow={t("studentInfo.eyebrow")}
            title={t("studentInfo.title")}
          >
            <dl className="divide-y divide-slate-100">
              <div className="pb-4">
                <dt className="text-sm text-slate-500">
                  {t("studentInfo.fullName")}
                </dt>
                <dd className="mt-1 font-bold text-slate-900">
                  {studentFullName}
                </dd>
              </div>

              <div className="py-4">
                <dt className="text-sm text-slate-500">
                  {t("studentInfo.birthDate")}
                </dt>
                <dd className="mt-1 font-bold text-slate-900">
                  {formatLocalizedDate(student.birth_date)}
                </dd>
              </div>

              <div className="pt-4">
                <dt className="text-sm text-slate-500">
                  {t("studentInfo.registrationDate")}
                </dt>
                <dd className="mt-1 font-bold text-slate-900">
                  {formatLocalizedDate(student.created_at)}
                </dd>
              </div>
            </dl>
          </SectionCard>

          <SectionCard
            eyebrow={t("guardianInfo.eyebrow")}
            title={t("guardianInfo.title")}
          >
            {guardian ? (
              <dl className="divide-y divide-slate-100">
                <div className="pb-4">
                  <dt className="text-sm text-slate-500">
                    {t("guardianInfo.fullName")}
                  </dt>
                  <dd className="mt-1 font-bold text-slate-900">
                    {guardian.first_name} {guardian.last_name}
                  </dd>
                  <div className="mt-2">
                    <StatusPill tone="neutral">
                      {relationshipLabel(guardianLink.relationship)}
                    </StatusPill>
                  </div>
                </div>

                <div className="py-4">
                  <dt className="text-sm text-slate-500">
                    {t("guardianInfo.phone")}
                  </dt>
                  <dd className="mt-1">
                    <a
                      href={`tel:${guardian.phone}`}
                      className="font-bold text-blue-700 hover:underline"
                    >
                      {guardian.phone}
                    </a>
                  </dd>
                </div>

                <div className="pt-4">
                  <dt className="text-sm text-slate-500">
                    {t("guardianInfo.email")}
                  </dt>
                  <dd className="mt-1">
                    {guardian.email ? (
                      <a
                        href={`mailto:${guardian.email}`}
                        className="break-all font-bold text-blue-700 hover:underline"
                      >
                        {guardian.email}
                      </a>
                    ) : (
                      <span className="font-bold text-slate-700">
                        {common("unspecified")}
                      </span>
                    )}
                  </dd>
                </div>
              </dl>
            ) : (
              <EmptyState
                title={t("guardianInfo.empty.title")}
                description={t("guardianInfo.empty.description")}
                action={
                  isAdmin ? (
                    <Link
                      href={`/ogrenciler/${student.id}/duzenle`}
                      className="inline-flex rounded-xl bg-blue-600 px-5 py-3 font-bold text-white transition hover:bg-blue-700"
                    >
                      {actions("addGuardian")}
                    </Link>
                  ) : null
                }
              />
            )}
          </SectionCard>

          <SectionCard
            eyebrow={t("educationInfo.eyebrow")}
            title={t("educationInfo.title")}
          >
            {enrollment ? (
              <dl className="divide-y divide-slate-100">
                <div className="pb-4">
                  <dt className="text-sm text-slate-500">
                    {detailUi.classLabel}
                  </dt>
                  <dd className="mt-1 flex min-w-0 flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                    <span className="break-words font-bold text-slate-900">
                      {enrollment.classes?.name ?? detailUi.classMissing}
                    </span>

                    {enrollment.classes && (
                      <Link
                        href={`/siniflar/${enrollment.classes.id}`}
                        className="inline-flex min-h-10 shrink-0 items-center justify-center rounded-xl border border-violet-200 bg-violet-50 px-3 py-2 text-sm font-bold text-violet-700 transition hover:bg-violet-100"
                      >
                        {detailUi.openClass}
                      </Link>
                    )}
                  </dd>
                </div>

                <div className="py-4">
                  <dt className="text-sm text-slate-500">
                    {t("educationInfo.program")}
                  </dt>
                  <dd className="mt-1 font-bold text-slate-900">
                    {enrollment.courses?.name ??
                      t("educationInfo.programMissing")}
                  </dd>
                </div>

                <div className="py-4">
                  <dt className="text-sm text-slate-500">
                    {t("educationInfo.monthlyFee")}
                  </dt>
                  <dd className="mt-1 font-bold text-slate-900">
                    {formatCurrency(enrollment.monthly_fee)}
                  </dd>
                </div>

                <div className="pt-4">
                  <dt className="text-sm text-slate-500">
                    {t("educationInfo.startDate")}
                  </dt>
                  <dd className="mt-1 font-bold text-slate-900">
                    {formatLocalizedDate(enrollment.start_date)}
                  </dd>
                </div>
              </dl>
            ) : (
              <EmptyState
                title={t("educationInfo.empty.title")}
                description={t("educationInfo.empty.description")}
                action={
                  isAdmin ? (
                    <Link
                      href={`/ogrenciler/${student.id}/sinif-kurs`}
                      className="inline-flex rounded-xl bg-blue-600 px-5 py-3 font-bold text-white transition hover:bg-blue-700"
                    >
                      {actions("manageClassEducation")}
                    </Link>
                  ) : null
                }
              />
            )}
          </SectionCard>

          <SectionCard eyebrow={t("notes.eyebrow")} title={t("notes.title")}>
            {student.notes ? (
              <p className="whitespace-pre-wrap leading-7 text-slate-700">
                {student.notes}
              </p>
            ) : (
              <EmptyState
                title={t("notes.empty.title")}
                description={t("notes.empty.description")}
              />
            )}
          </SectionCard>
        </div>

        <SectionCard
          className="mt-8"
          eyebrow={
            isCashRegistration ||
            !hasSepaRegistration
              ? sepaUi.paymentEyebrow
              : sepaUi.eyebrow
          }
          title={
            isCashRegistration
              ? sepaUi.cashTitle
              : hasSepaRegistration
                ? sepaUi.title
                : sepaUi.legacyTitle
          }
          description={
            isCashRegistration
              ? sepaUi.cashDescription
              : hasSepaRegistration
                ? sepaUi.description
                : sepaUi.legacyDescription
          }
          actions={
            isCashRegistration ? (
              <StatusPill tone="success">
                {sepaUi.cashBadge}
              </StatusPill>
            ) : sepaMandate ? (
              <div className="flex flex-wrap gap-2">
                <StatusPill
                  tone={sepaMandate.is_active ? "success" : "neutral"}
                  shine={sepaMandate.is_active}
                >
                  {sepaMandate.is_active
                    ? sepaUi.mandateRecorded
                    : sepaUi.mandateInactive}
                </StatusPill>

                <StatusPill tone="warning">
                  {sepaUi.noBankConnection}
                </StatusPill>
              </div>
            ) : null
          }
        >
          {isCashRegistration ? (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-emerald-950">
              <p className="font-black">
                {sepaUi.cashTitle}
              </p>
              <p className="mt-1 text-sm leading-6">
                {sepaUi.cashDescription}
              </p>
            </div>
          ) : sepaMandate ? (
            <>
              <dl className="grid min-w-0 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <div className="min-w-0 rounded-xl border border-slate-200 bg-slate-50 p-4">
                  <dt className="text-xs font-black tracking-[0.12em] text-slate-400">
                    {sepaUi.accountHolder}
                  </dt>
                  <dd className="mt-2 break-words font-black text-slate-900">
                    {sepaMandate.account_holder}
                  </dd>
                </div>

                <div className="min-w-0 rounded-xl border border-blue-200 bg-blue-50 p-4">
                  <dt className="text-xs font-black tracking-[0.12em] text-blue-700">
                    {sepaUi.iban}
                  </dt>
                  <dd className="mt-2 break-words font-mono text-sm font-black tracking-wide text-blue-950">
                    {maskedIban}
                  </dd>
                </div>

                <div className="min-w-0 rounded-xl border border-slate-200 bg-white p-4">
                  <dt className="text-xs font-black tracking-[0.12em] text-slate-400">
                    {sepaUi.bic}
                  </dt>
                  <dd className="mt-2 break-words font-mono font-black text-slate-900">
                    {sepaMandate.bic || common("unspecified")}
                  </dd>
                </div>

                <div className="min-w-0 rounded-xl border border-slate-200 bg-white p-4">
                  <dt className="text-xs font-black tracking-[0.12em] text-slate-400">
                    {sepaUi.bankName}
                  </dt>
                  <dd className="mt-2 break-words font-black text-slate-900">
                    {sepaMandate.bank_name || common("unspecified")}
                  </dd>
                </div>

                <div className="min-w-0 rounded-xl border border-slate-200 bg-white p-4 sm:col-span-2">
                  <dt className="text-xs font-black tracking-[0.12em] text-slate-400">
                    {sepaUi.mandateReference}
                  </dt>
                  <dd className="mt-2 break-all font-mono text-sm font-black text-slate-900">
                    {sepaMandate.mandate_reference}
                  </dd>
                </div>

                <div className="min-w-0 rounded-xl border border-slate-200 bg-white p-4">
                  <dt className="text-xs font-black tracking-[0.12em] text-slate-400">
                    {sepaUi.mandateDate}
                  </dt>
                  <dd className="mt-2 font-black text-slate-900">
                    {formatLocalizedDate(sepaMandate.mandate_signed_date)}
                  </dd>
                </div>

                <div className="min-w-0 rounded-xl border border-slate-200 bg-white p-4">
                  <dt className="text-xs font-black tracking-[0.12em] text-slate-400">
                    {sepaUi.mandatePlace}
                  </dt>
                  <dd className="mt-2 break-words font-black text-slate-900">
                    {sepaMandate.mandate_place}
                  </dd>
                </div>

                <div className="min-w-0 rounded-xl border border-emerald-200 bg-emerald-50 p-4 sm:col-span-2">
                  <dt className="text-xs font-black tracking-[0.12em] text-emerald-700">
                    {sepaUi.collectionDay}
                  </dt>
                  <dd className="mt-2 break-words font-black text-emerald-950">
                    {sepaUi.collectionDayValue(sepaMandate.collection_day)}
                  </dd>
                </div>

                <div className="min-w-0 rounded-xl border border-amber-200 bg-amber-50 p-4 sm:col-span-2">
                  <dt className="text-xs font-black tracking-[0.12em] text-amber-700">
                    {sepaUi.bankProcessing}
                  </dt>
                  <dd className="mt-2 break-words font-black text-amber-950">
                    {sepaUi.bankProcessingValue}
                  </dd>
                </div>
              </dl>

              {!sepaMandate.is_active && (
                <div className="mt-4 grid gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 sm:grid-cols-2">
                  <div>
                    <p className="text-xs font-black tracking-[0.12em] text-slate-400">
                      {sepaUi.revokedAt}
                    </p>
                    <p className="mt-2 font-bold text-slate-800">
                      {formatLocalizedDate(sepaMandate.revoked_at)}
                    </p>
                  </div>

                  <div>
                    <p className="text-xs font-black tracking-[0.12em] text-slate-400">
                      {sepaUi.revokedReason}
                    </p>
                    <p className="mt-2 break-words font-bold text-slate-800">
                      {sepaMandate.revoked_reason || common("unspecified")}
                    </p>
                  </div>
                </div>
              )}

              <div className="mt-4 rounded-xl border border-blue-200 bg-blue-50 p-4 text-blue-950">
                <p className="font-black">{sepaUi.securityTitle}</p>
                <p className="mt-1 text-sm leading-6">
                  {sepaUi.securityDescription}
                </p>
              </div>
            </>
          ) : hasSepaRegistration ? (
            <EmptyState
              title={sepaUi.emptyTitle}
              description={sepaUi.emptyDescription}
            />
          ) : (
            <EmptyState
              title={sepaUi.legacyTitle}
              description={sepaUi.legacyDescription}
            />
          )}
        </SectionCard>

        <SectionCard
          className="mt-8"
          eyebrow={t("payments.eyebrow")}
          title={t("payments.title")}
          description={t("payments.description")}
          actions={
            canCreatePayment ? (
              <Link
                href={`/ogrenciler/${student.id}/odemeler/yeni`}
                className="inline-flex h-11 items-center justify-center rounded-xl bg-emerald-600 px-4 text-sm font-bold text-white transition hover:bg-emerald-700"
              >
                {actions("newPayment")}
              </Link>
            ) : (
              <StatusPill tone="neutral">
                {t("payments.inactiveBlocked")}
              </StatusPill>
            )
          }
        >
          {payments.length > 0 ? (
            
            <>
              <div className="grid gap-4 lg:hidden">
                {visiblePayments.map((payment) => (
                  <article
                    key={payment.id}
                    className="rounded-2xl border border-slate-200 bg-white p-5"
                  >
                    <div className="flex items-start justify-between gap-4">
                      <div className="min-w-0">
                        <Link
                          href={`/odemeler/${payment.id}`}
                          className="break-all font-mono text-sm font-bold text-blue-700 hover:underline"
                        >
                          {payment.receipt_number}
                        </Link>

                        <p
                          className={`mt-3 text-2xl font-black ${
                            payment.status === "posted"
                              ? "text-emerald-700"
                              : "text-slate-500 line-through"
                          }`}
                        >
                          {formatCurrency(payment.amount)}
                        </p>
                      </div>

                      <StatusPill tone={paymentStatusTone(payment.status)}>
                        {paymentStatusLabels[payment.status]}
                      </StatusPill>
                    </div>

                    <div className="mt-4 flex flex-wrap gap-2">
                      <StatusPill tone={paymentTypeTone(payment.payment_type)}>
                        {paymentTypeLabel(payment.payment_type)}
                      </StatusPill>

                      <StatusPill
                        tone={paymentMethodTone(payment.payment_method)}
                      >
                        {paymentMethodLabel(payment.payment_method)}
                      </StatusPill>
                    </div>

                    <dl className="mt-5 grid grid-cols-2 gap-4 rounded-xl bg-slate-50 p-4">
                      <div>
                        <dt className="text-xs text-slate-500">
                          {t("payments.paymentDate")}
                        </dt>
                        <dd className="mt-1 text-sm font-bold text-slate-800">
                          {formatLocalizedDate(payment.payment_date)}
                        </dd>
                      </div>

                      <div>
                        <dt className="text-xs text-slate-500">
                          {t("payments.feeMonth")}
                        </dt>
                        <dd className="mt-1 text-sm font-bold text-slate-800">
                          {formatLocalizedMonth(payment.for_month)}
                        </dd>
                      </div>
                    </dl>

                    {payment.note && (
                      <p className="mt-4 rounded-xl bg-slate-50 p-3 text-sm leading-6 text-slate-600">
                        {payment.note}
                      </p>
                    )}

                    {payment.status === "cancelled" &&
                      payment.cancellation_reason && (
                        <div className="mt-4 rounded-xl border border-red-200 bg-red-50 p-3">
                          <p className="text-xs font-black text-red-700">
                            {t("payments.cancellationReason")}
                          </p>
                          <p className="mt-1 text-sm leading-6 text-red-800">
                            {payment.cancellation_reason}
                          </p>
                        </div>
                      )}

                    <div className="mt-5 grid gap-2 sm:grid-cols-2">
                      <Link
                        href={`/odemeler/${payment.id}`}
                        className="inline-flex min-h-11 items-center justify-center rounded-xl border border-blue-200 bg-blue-50 px-4 py-2 text-center text-sm font-bold text-blue-700 transition hover:bg-blue-100"
                      >
                        {actions("openReceipt")}
                      </Link>

                      {payment.status === "posted" && (
                        <Link
                          href={`/odemeler/${payment.id}/iptal`}
                          className="inline-flex min-h-11 items-center justify-center rounded-xl border border-red-200 bg-red-50 px-4 py-2 text-center text-sm font-bold text-red-700 transition hover:bg-red-100"
                        >
                          {actions("cancelPayment")}
                        </Link>
                      )}
                    </div>
                  </article>
                ))}
              </div>

              <div className="hidden overflow-x-auto lg:block">
                <table className="w-full min-w-[1050px] border-collapse text-left">
                  <thead>
                    <tr className="border-b border-slate-200 text-sm text-slate-500">
                      <th className="px-4 py-3 font-bold">
                        {t("payments.table.date")}
                      </th>
                      <th className="px-4 py-3 font-bold">
                        {t("payments.table.type")}
                      </th>
                      <th className="px-4 py-3 font-bold">
                        {t("payments.table.method")}
                      </th>
                      <th className="px-4 py-3 font-bold">
                        {t("payments.table.feeMonth")}
                      </th>
                      <th className="px-4 py-3 text-right font-bold">
                        {t("payments.table.amount")}
                      </th>
                      <th className="px-4 py-3 font-bold">
                        {t("payments.table.receiptNumber")}
                      </th>
                      <th className="px-4 py-3 font-bold">
                        {t("payments.table.status")}
                      </th>
                      <th className="px-4 py-3 text-right font-bold">
                        {common("action")}
                      </th>
                    </tr>
                  </thead>

                  <tbody>
                    {visiblePayments.map((payment) => (
                      <tr
                        key={payment.id}
                        className="border-b border-slate-100 transition hover:bg-slate-50 last:border-0"
                      >
                        <td className="px-4 py-4 text-slate-600">
                          {formatLocalizedDate(payment.payment_date)}
                        </td>

                        <td className="px-4 py-4">
                          <StatusPill
                            tone={paymentTypeTone(payment.payment_type)}
                          >
                            {paymentTypeLabel(payment.payment_type)}
                          </StatusPill>
                        </td>

                        <td className="px-4 py-4">
                          <StatusPill
                            tone={paymentMethodTone(payment.payment_method)}
                          >
                            {paymentMethodLabel(payment.payment_method)}
                          </StatusPill>
                        </td>

                        <td className="px-4 py-4 text-slate-600">
                          {formatLocalizedMonth(payment.for_month)}
                        </td>

                        <td
                          className={`px-4 py-4 text-right text-lg font-black ${
                            payment.status === "posted"
                              ? "text-emerald-700"
                              : "text-slate-500 line-through"
                          }`}
                        >
                          {formatCurrency(payment.amount)}
                        </td>

                        <td className="px-4 py-4">
                          <Link
                            href={`/odemeler/${payment.id}`}
                            className="font-mono text-sm font-bold text-blue-700 hover:underline"
                          >
                            {payment.receipt_number}
                          </Link>
                        </td>

                        <td className="px-4 py-4">
                          <StatusPill tone={paymentStatusTone(payment.status)}>
                            {paymentStatusLabels[payment.status]}
                          </StatusPill>

                          {payment.status === "cancelled" &&
                            payment.cancellation_reason && (
                              <p className="mt-2 max-w-56 text-xs leading-5 text-red-600">
                                {payment.cancellation_reason}
                              </p>
                            )}
                        </td>

                        <td className="px-4 py-4 text-right">
                          <div className="flex flex-col items-end gap-2">
                            <Link
                              href={`/odemeler/${payment.id}`}
                              className="text-sm font-bold text-blue-700 hover:underline"
                            >
                              {actions("openReceipt")}
                            </Link>

                            {payment.status === "posted" && (
                              <Link
                                href={`/odemeler/${payment.id}/iptal`}
                                className="text-sm font-bold text-red-700 hover:underline"
                              >
                                {actions("cancelPayment")}
                              </Link>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {hasMorePayments && (
  <div className="mt-5 flex flex-col gap-3 border-t border-slate-200 pt-5 sm:flex-row sm:items-center sm:justify-between">
    <p className="text-sm font-semibold text-slate-500">
      {showAllPayments
        ? t(
            "payments.showingAll",
            {
              count:
                payments.length,
            }
          )
        : t(
            "payments.showingRecent",
            {
              visible:
                visiblePayments.length,
              total:
                payments.length,
            }
          )}
    </p>

    <Link
      href={
        showAllPayments
          ? `/ogrenciler/${student.id}`
          : `/ogrenciler/${student.id}?payments=all`
      }
      className="inline-flex min-h-11 items-center justify-center rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-bold text-slate-700 transition hover:bg-slate-50"
    >
      {showAllPayments
        ? t(
            "payments.showRecent",
            {
              count:
                PAYMENT_PREVIEW_LIMIT,
            }
          )
        : t(
            "payments.showAll",
            {
              count:
                payments.length,
            }
          )}
    </Link>
  </div>
)}
            </>
          ) : (
            <EmptyState
              title={t("payments.empty.title")}
              description={t("payments.empty.description")}
              action={
                canCreatePayment ? (
                  <Link
                    href={`/ogrenciler/${student.id}/odemeler/yeni`}
                    className="inline-flex rounded-xl bg-emerald-600 px-5 py-3 font-bold text-white transition hover:bg-emerald-700"
                  >
                    {actions("newPayment")}
                  </Link>
                ) : null
              }
            />
          )}
        </SectionCard>

        <div className="mt-8 flex justify-end">
          <Link
            href="/ogrenciler"
            className="inline-flex min-h-11 w-full items-center justify-center rounded-xl bg-slate-800 px-5 py-3 text-sm font-bold text-white transition hover:bg-slate-900 sm:w-auto"
          >
            {actions("backToStudentList")}
          </Link>
        </div>
      </div>
    </main>
  );
}