import Link from "next/link";
import {
  getLocale,
  getTranslations,
} from "next-intl/server";
import SectionCard from "@/components/ui/SectionCard";
import StatusPill from "@/components/ui/StatusPill";

type FinanceActivity = {
  id: string;
  title: string;
  description: string;
  meta: string;
  amount: number;
  href: string;
};

type BookingActivity = {
  id: string;
  title: string;
  description: string;
  meta: string;
  status:
    | "planned"
    | "confirmed"
    | "cancelled";
  href: string;
};

type ActivityCenterProps = {
  payments: FinanceActivity[];
  expenses: FinanceActivity[];
  bookings: BookingActivity[];
};

function getNumberLocale(locale: string) {
  return locale === "de"
    ? "de-DE"
    : "tr-TR";
}

function formatEuro(
  amount: number,
  locale: string
) {
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency: "EUR",
  }).format(amount);
}

function bookingStatusTone(
  status: BookingActivity["status"]
) {
  if (status === "confirmed") {
    return "success" as const;
  }

  if (status === "planned") {
    return "warning" as const;
  }

  return "neutral" as const;
}

type ColumnHeaderProps = {
  eyebrow: string;
  title: string;
  href: string;
  linkLabel: string;
  tone:
    | "emerald"
    | "red"
    | "violet";
};

function ColumnHeader({
  eyebrow,
  title,
  href,
  linkLabel,
  tone,
}: ColumnHeaderProps) {
  const eyebrowClassName = {
    emerald: "text-emerald-700",
    red: "text-red-700",
    violet: "text-violet-700",
  }[tone];

  return (
    <div className="flex items-end justify-between gap-4 border-b border-slate-200 pb-4">
      <div>
        <p
          className={`text-xs font-black tracking-[0.16em] ${eyebrowClassName}`}
        >
          {eyebrow}
        </p>

        <h3 className="mt-2 text-xl font-black text-slate-900">
          {title}
        </h3>
      </div>

      <Link
        href={href}
        className={`shrink-0 text-sm font-bold ${eyebrowClassName} hover:underline`}
      >
        {linkLabel} →
      </Link>
    </div>
  );
}

export default async function ActivityCenter({
  payments,
  expenses,
  bookings,
}: ActivityCenterProps) {
  const [locale, t] = await Promise.all([
    getLocale(),
    getTranslations(
      "Dashboard.activityCenter"
    ),
  ]);

  const numberLocale =
    getNumberLocale(locale);

  const bookingStatusLabels: Record<
    BookingActivity["status"],
    string
  > = {
    planned: t("status.planned"),
    confirmed: t("status.confirmed"),
    cancelled: t("status.cancelled"),
  };

  return (
    <SectionCard
      className="mb-8"
      eyebrow={t("eyebrow")}
      title={t("title")}
      description={t("description")}
    >
      <div className="grid gap-6 xl:grid-cols-3">
        <section className="rounded-2xl border border-slate-200 bg-white p-5">
          <ColumnHeader
            eyebrow={t(
              "payments.eyebrow"
            )}
            title={t("payments.title")}
            href="/odemeler"
            linkLabel={t("viewAll")}
            tone="emerald"
          />

          <div className="mt-4 space-y-3">
            {payments.length > 0 ? (
              payments.map((payment) => (
                <Link
                  key={payment.id}
                  href={payment.href}
                  className="group flex items-start justify-between gap-4 rounded-xl border border-slate-100 p-4 transition hover:-translate-y-0.5 hover:border-emerald-200 hover:bg-emerald-50/40 hover:shadow-sm motion-reduce:transform-none"
                >
                  <div className="min-w-0">
                    <p className="truncate font-bold text-slate-900 group-hover:text-emerald-800">
                      {payment.title}
                    </p>

                    <p className="mt-1 text-sm text-slate-500">
                      {payment.description}
                    </p>

                    <p className="mt-1 text-xs text-slate-400">
                      {payment.meta}
                    </p>
                  </div>

                  <p className="shrink-0 font-black text-emerald-700">
                    {formatEuro(
                      payment.amount,
                      numberLocale
                    )}
                  </p>
                </Link>
              ))
            ) : (
              <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 p-5 text-center">
                <p className="font-bold text-slate-700">
                  {t(
                    "payments.emptyTitle"
                  )}
                </p>

                <p className="mt-1 text-sm text-slate-500">
                  {t(
                    "payments.emptyDescription"
                  )}
                </p>
              </div>
            )}
          </div>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-5">
          <ColumnHeader
            eyebrow={t(
              "expenses.eyebrow"
            )}
            title={t("expenses.title")}
            href="/giderler"
            linkLabel={t("viewAll")}
            tone="red"
          />

          <div className="mt-4 space-y-3">
            {expenses.length > 0 ? (
              expenses.map((expense) => (
                <Link
                  key={expense.id}
                  href={expense.href}
                  className="group flex items-start justify-between gap-4 rounded-xl border border-slate-100 p-4 transition hover:-translate-y-0.5 hover:border-red-200 hover:bg-red-50/40 hover:shadow-sm motion-reduce:transform-none"
                >
                  <div className="min-w-0">
                    <p className="truncate font-bold text-slate-900 group-hover:text-red-800">
                      {expense.title}
                    </p>

                    <p className="mt-1 text-sm text-slate-500">
                      {expense.description}
                    </p>

                    <p className="mt-1 text-xs text-slate-400">
                      {expense.meta}
                    </p>
                  </div>

                  <p className="shrink-0 font-black text-red-700">
                    −
                    {formatEuro(
                      expense.amount,
                      numberLocale
                    )}
                  </p>
                </Link>
              ))
            ) : (
              <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 p-5 text-center">
                <p className="font-bold text-slate-700">
                  {t(
                    "expenses.emptyTitle"
                  )}
                </p>

                <p className="mt-1 text-sm text-slate-500">
                  {t(
                    "expenses.emptyDescription"
                  )}
                </p>
              </div>
            )}
          </div>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-5">
          <ColumnHeader
            eyebrow={t(
              "bookings.eyebrow"
            )}
            title={t("bookings.title")}
            href="/mekan-kullanimi/rezervasyonlar"
            linkLabel={t("viewAll")}
            tone="violet"
          />

          <div className="mt-4 space-y-3">
            {bookings.length > 0 ? (
              bookings.map((booking) => (
                <Link
                  key={booking.id}
                  href={booking.href}
                  className="group block rounded-xl border border-slate-100 p-4 transition hover:-translate-y-0.5 hover:border-violet-200 hover:bg-violet-50/40 hover:shadow-sm motion-reduce:transform-none"
                >
                  <div className="flex items-start justify-between gap-4">
                    <div className="min-w-0">
                      <p className="truncate font-bold text-slate-900 group-hover:text-violet-800">
                        {booking.title}
                      </p>

                      <p className="mt-1 text-sm text-slate-500">
                        {booking.description}
                      </p>

                      <p className="mt-1 text-xs text-slate-400">
                        {booking.meta}
                      </p>
                    </div>

                    <StatusPill
                      tone={bookingStatusTone(
                        booking.status
                      )}
                      className="shrink-0"
                    >
                      {
                        bookingStatusLabels[
                          booking.status
                        ]
                      }
                    </StatusPill>
                  </div>
                </Link>
              ))
            ) : (
              <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 p-5 text-center">
                <p className="font-bold text-slate-700">
                  {t(
                    "bookings.emptyTitle"
                  )}
                </p>

                <p className="mt-1 text-sm text-slate-500">
                  {t(
                    "bookings.emptyDescription"
                  )}
                </p>
              </div>
            )}
          </div>
        </section>
      </div>
    </SectionCard>
  );
}
