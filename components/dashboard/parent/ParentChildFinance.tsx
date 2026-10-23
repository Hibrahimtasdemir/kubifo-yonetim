import { getTranslations } from "next-intl/server";
import type {
  ParentChildFinanceData,
  ParentPaymentMethod,
  ParentPaymentStatus,
  ParentPaymentType,
} from "@/lib/dashboard/parentFinanceData";

type AppLocale = "tr" | "de";

const copy = {
  tr: {
    title: "Ödeme özeti",
    description:
      "Aktif kurs kaydına ait aylık ücret ve son ödeme kayıtlarının salt okunur özeti.",
    monthlyFee: "Aylık ücret",
    paidThisMonth: "Bu ay ödendi",
    outstanding: "Bu ay kalan",
    paid: "Ödendi",
    partial: "Kısmi ödeme",
    unpaid: "Ödeme bekliyor",
    currentMonth: "Aidat ayı",
    recentPayments: "Son ödemeler",
    noPayments: "Henüz ödeme kaydı bulunmuyor.",
    noEnrollment:
      "Aktif kurs kaydı bulunmadığı için aidat özeti gösterilemiyor.",
    loadError:
      "Ödeme özeti şu anda alınamıyor.",
    receipt: "Makbuz",
    paymentMonth: "Aidat ayı",
    types: {
      course_fee: "Kurs aidatı",
      membership_fee: "Üyelik aidatı",
      donation: "Bağış",
      other: "Diğer",
    },
    methods: {
      cash: "Nakit",
      manual_bank: "Banka",
    },
    statuses: {
      posted: "Geçerli",
      cancelled: "İptal",
    },
  },
  de: {
    title: "Zahlungsübersicht",
    description:
      "Schreibgeschützte Übersicht des monatlichen Beitrags und der letzten Zahlungen für die aktive Kursanmeldung.",
    monthlyFee: "Monatsbeitrag",
    paidThisMonth: "Diesen Monat bezahlt",
    outstanding: "Diesen Monat offen",
    paid: "Bezahlt",
    partial: "Teilzahlung",
    unpaid: "Zahlung offen",
    currentMonth: "Beitragsmonat",
    recentPayments: "Letzte Zahlungen",
    noPayments: "Noch keine Zahlungen erfasst.",
    noEnrollment:
      "Ohne aktive Kursanmeldung kann keine Beitragsübersicht angezeigt werden.",
    loadError:
      "Die Zahlungsübersicht kann derzeit nicht geladen werden.",
    receipt: "Beleg",
    paymentMonth: "Beitragsmonat",
    types: {
      course_fee: "Kursbeitrag",
      membership_fee: "Mitgliedsbeitrag",
      donation: "Spende",
      other: "Sonstiges",
    },
    methods: {
      cash: "Bar",
      manual_bank: "Bank",
    },
    statuses: {
      posted: "Gültig",
      cancelled: "Storniert",
    },
  },
} as const;

function formatCurrency(
  value: number,
  locale: AppLocale,
) {
  return new Intl.NumberFormat(
    locale === "de" ? "de-DE" : "tr-TR",
    {
      style: "currency",
      currency: "EUR",
    },
  ).format(value);
}

function formatDate(
  value: string,
  locale: AppLocale,
) {
  return new Intl.DateTimeFormat(
    locale === "de" ? "de-DE" : "tr-TR",
    {
      day: "2-digit",
      month: "short",
      year: "numeric",
      timeZone: "Europe/Berlin",
    },
  ).format(
    new Date(`${value.slice(0, 10)}T12:00:00`),
  );
}

function formatMonth(
  value: string | null,
  locale: AppLocale,
) {
  if (!value) {
    return "—";
  }

  const [year, month] = value.split("-");

  return new Intl.DateTimeFormat(
    locale === "de" ? "de-DE" : "tr-TR",
    {
      month: "long",
      year: "numeric",
    },
  ).format(
    new Date(
      Number(year),
      Number(month) - 1,
      1,
    ),
  );
}

function paymentTypeLabel(
  value: ParentPaymentType,
  locale: AppLocale,
) {
  const labels = copy[locale].types;

  return value in labels
    ? labels[value as keyof typeof labels]
    : value;
}

function paymentMethodLabel(
  value: ParentPaymentMethod,
  locale: AppLocale,
) {
  const labels = copy[locale].methods;

  return value in labels
    ? labels[value as keyof typeof labels]
    : value;
}

function statusClasses(
  status: ParentPaymentStatus,
) {
  return status === "posted"
    ? "border-emerald-200 bg-emerald-50 text-emerald-700"
    : "border-red-200 bg-red-50 text-red-700";
}

function FinanceMetric({
  label,
  value,
  detail,
  tone,
}: {
  label: string;
  value: string;
  detail?: string;
  tone: "blue" | "emerald" | "red";
}) {
  const classes = {
    blue: {
      box: "border-sky-200 bg-sky-50",
      label: "text-sky-700",
      value: "text-sky-950",
    },
    emerald: {
      box: "border-emerald-200 bg-emerald-50",
      label: "text-emerald-700",
      value: "text-emerald-950",
    },
    red: {
      box: "border-red-200 bg-red-50",
      label: "text-red-700",
      value: "text-red-950",
    },
  } as const;

  const style = classes[tone];

  return (
    <div
  className={`rounded-2xl border p-4 shadow-[0_12px_28px_-24px_rgba(15,23,42,0.38)] transition duration-300 hover:-translate-y-0.5 hover:shadow-[0_18px_34px_-22px_rgba(15,23,42,0.4)] motion-reduce:transform-none motion-reduce:transition-none ${style.box}`}
>
      <p
        className={`text-xs font-black tracking-[0.08em] ${style.label}`}
      >
        {label}
      </p>

      <p
  className={`mt-2 text-2xl font-black tracking-tight ${style.value}`}
>
        {value}
      </p>

      {detail && (
        <p
          className={`mt-1 text-xs font-semibold ${style.label}`}
        >
          {detail}
        </p>
      )}
    </div>
  );
}

export default async function ParentChildFinance({
  locale,
  data,
}: {
  locale: AppLocale;
  data: ParentChildFinanceData;
}) {
  const auditT = await getTranslations("FinalI18nAudit9.parentChildDetail");
  const t = {
    ...copy[locale],
    eyebrow: auditT("eyebrow"),
  };

  if (data.status === "load-error") {
    return (
      <div className="rounded-xl border border-dashed border-amber-200 bg-amber-50 p-4">
        <p className="text-sm font-bold text-amber-900">
          {t.loadError}
        </p>
      </div>
    );
  }

  if (data.status === "no-enrollment") {
    return (
      <div>
        <div>
          <p className="text-xs font-black tracking-[0.12em] text-violet-600">
            {t.eyebrow}
          </p>

          <h2 className="mt-1 text-lg font-black text-slate-950">
            {t.title}
          </h2>
        </div>

        <p className="mt-4 rounded-xl border border-dashed border-slate-200 bg-slate-50 p-4 text-sm font-semibold text-slate-600">
          {t.noEnrollment}
        </p>
      </div>
    );
  }

  const statusLabel =
    data.paymentState === "paid"
      ? t.paid
      : data.paymentState === "partial"
        ? t.partial
        : t.unpaid;

  const outstandingTone =
    data.outstandingThisMonth > 0
      ? "red"
      : "emerald";

  return (
    <div>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-black tracking-[0.12em] text-violet-600">
            {t.eyebrow}
          </p>

          <h2 className="mt-1 text-lg font-black text-slate-950">
            {t.title}
          </h2>

          <p className="mt-1 text-sm font-medium leading-6 text-slate-500">
            {t.description}
          </p>
        </div>

        <span
          className={`rounded-full border px-3 py-1.5 text-xs font-black ${
            data.paymentState === "paid"
              ? "border-emerald-200 bg-emerald-50 text-emerald-700"
              : data.paymentState === "partial"
                ? "border-amber-200 bg-amber-50 text-amber-700"
                : "border-red-200 bg-red-50 text-red-700"
          }`}
        >
          {statusLabel}
        </span>
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        <FinanceMetric
          label={t.monthlyFee}
          value={formatCurrency(
            data.monthlyFee,
            locale,
          )}
          detail={`${t.currentMonth}: ${formatMonth(
            data.currentMonth,
            locale,
          )}`}
          tone="blue"
        />

        <FinanceMetric
          label={t.paidThisMonth}
          value={formatCurrency(
            data.paidThisMonth,
            locale,
          )}
          tone="emerald"
        />

        <FinanceMetric
          label={t.outstanding}
          value={formatCurrency(
            data.outstandingThisMonth,
            locale,
          )}
          tone={outstandingTone}
        />
      </div>

      <div className="mt-5">
        <p className="text-sm font-black text-slate-900">
          {t.recentPayments}
        </p>

        {data.recentPayments.length > 0 ? (
          <div className="mt-3 divide-y divide-slate-100 overflow-hidden rounded-xl border border-slate-200 bg-white">
            {data.recentPayments.map(
              (payment) => (
                <div
                  key={payment.id}
                  className="flex flex-wrap items-center justify-between gap-4 px-4 py-3"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-black text-slate-900">
                      {paymentTypeLabel(
                        payment.paymentType,
                        locale,
                      )}
                    </p>

                    <p className="mt-1 text-xs font-semibold text-slate-500">
                      {formatDate(
                        payment.paymentDate,
                        locale,
                      )}
                      {" · "}
                      {paymentMethodLabel(
                        payment.paymentMethod,
                        locale,
                      )}
                    </p>

                    <p className="mt-1 text-xs font-semibold text-slate-500">
                      {t.receipt}:{" "}
                      <span className="font-mono">
                        {payment.receiptNumber}
                      </span>
                      {payment.forMonth && (
                        <>
                          {" · "}
                          {t.paymentMonth}:{" "}
                          {formatMonth(
                            payment.forMonth,
                            locale,
                          )}
                        </>
                      )}
                    </p>
                  </div>

                  <div className="flex items-center gap-3">
                    <p
                      className={`text-base font-black ${
                        payment.status === "posted"
                          ? "text-slate-950"
                          : "text-slate-400 line-through"
                      }`}
                    >
                      {formatCurrency(
                        payment.amount,
                        locale,
                      )}
                    </p>

                    <span
                      className={`rounded-full border px-2.5 py-1 text-xs font-black ${statusClasses(
                        payment.status,
                      )}`}
                    >
                      {
                        t.statuses[
                          payment.status
                        ]
                      }
                    </span>
                  </div>
                </div>
              ),
            )}
          </div>
        ) : (
          <p className="mt-3 rounded-xl border border-dashed border-slate-200 bg-slate-50 p-4 text-sm font-semibold text-slate-600">
            {t.noPayments}
          </p>
        )}
      </div>
    </div>
  );
}