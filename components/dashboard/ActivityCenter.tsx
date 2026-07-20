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

type ActivityTone =
  | "emerald"
  | "red"
  | "violet";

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

function getToneClasses(
  tone: ActivityTone
) {
  const classes = {
    emerald: {
      eyebrow: "text-emerald-700",
      count:
        "border-emerald-200 bg-emerald-50 text-emerald-800",
      item:
        "hover:border-emerald-200 hover:bg-emerald-50/50",
      title:
        "group-hover/item:text-emerald-800",
      amount: "text-emerald-700",
      viewAll:
        "border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100",
    },
    red: {
      eyebrow: "text-red-700",
      count:
        "border-red-200 bg-red-50 text-red-800",
      item:
        "hover:border-red-200 hover:bg-red-50/50",
      title:
        "group-hover/item:text-red-800",
      amount: "text-red-700",
      viewAll:
        "border-red-200 bg-red-50 text-red-800 hover:bg-red-100",
    },
    violet: {
      eyebrow: "text-violet-700",
      count:
        "border-violet-200 bg-violet-50 text-violet-800",
      item:
        "hover:border-violet-200 hover:bg-violet-50/50",
      title:
        "group-hover/item:text-violet-800",
      amount: "text-violet-700",
      viewAll:
        "border-violet-200 bg-violet-50 text-violet-800 hover:bg-violet-100",
    },
  };

  return classes[tone];
}

type ColumnHeaderProps = {
  eyebrow: string;
  title: string;
  href: string;
  linkLabel: string;
  count: number;
  tone: ActivityTone;
};

function ColumnHeader({
  eyebrow,
  title,
  href,
  linkLabel,
  count,
  tone,
}: ColumnHeaderProps) {
  const toneClasses =
    getToneClasses(tone);

  return (
    <div className="flex min-w-0 items-start justify-between gap-3 border-b border-slate-200 pb-4">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <p
            className={`text-xs font-black tracking-[0.14em] ${toneClasses.eyebrow}`}
          >
            {eyebrow}
          </p>

          <span
            className={`inline-flex min-w-7 items-center justify-center rounded-full border px-2 py-0.5 text-[11px] font-black ${toneClasses.count}`}
          >
            {count}
          </span>
        </div>

        <h3 className="mt-2 break-words text-lg font-black tracking-tight text-slate-950">
          {title}
        </h3>
      </div>

      <Link
        href={href}
        className={`inline-flex min-h-9 shrink-0 items-center justify-center rounded-xl border px-3 py-2 text-xs font-black transition ${toneClasses.viewAll}`}
      >
        {linkLabel}
        <span
          aria-hidden="true"
          className="ml-1"
        >
          →
        </span>
      </Link>
    </div>
  );
}

type FinanceActivityColumnProps = {
  eyebrow: string;
  title: string;
  href: string;
  linkLabel: string;
  activities: FinanceActivity[];
  emptyTitle: string;
  emptyDescription: string;
  tone: "emerald" | "red";
  numberLocale: string;
  showNegative?: boolean;
};

function FinanceActivityColumn({
  eyebrow,
  title,
  href,
  linkLabel,
  activities,
  emptyTitle,
  emptyDescription,
  tone,
  numberLocale,
  showNegative = false,
}: FinanceActivityColumnProps) {
  const toneClasses =
    getToneClasses(tone);

  return (
    <section className="min-w-0 rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
      <ColumnHeader
        eyebrow={eyebrow}
        title={title}
        href={href}
        linkLabel={linkLabel}
        count={activities.length}
        tone={tone}
      />

      {activities.length > 0 ? (
        <div className="mt-3 divide-y divide-slate-100">
          {activities.map(
            (activity) => (
              <Link
                key={activity.id}
                href={activity.href}
                className={`group/item flex min-w-0 items-start justify-between gap-3 rounded-xl px-2 py-3 transition motion-reduce:transform-none ${toneClasses.item}`}
              >
                <div className="min-w-0 flex-1">
                  <p
                    className={`break-words text-sm font-black leading-5 text-slate-900 transition ${toneClasses.title}`}
                  >
                    {activity.title}
                  </p>

                  <p className="mt-1 break-words text-xs leading-5 text-slate-500">
                    {activity.description}
                  </p>

                  <p className="mt-1 text-[11px] font-semibold text-slate-400">
                    {activity.meta}
                  </p>
                </div>

                <p
                  className={`shrink-0 whitespace-nowrap text-sm font-black tabular-nums ${toneClasses.amount}`}
                >
                  {showNegative && "−"}
                  {formatEuro(
                    activity.amount,
                    numberLocale
                  )}
                </p>
              </Link>
            )
          )}
        </div>
      ) : (
        <div className="mt-4 rounded-xl border border-dashed border-slate-200 bg-slate-50 p-5 text-center">
          <p className="font-bold text-slate-700">
            {emptyTitle}
          </p>

          <p className="mt-1 text-sm leading-6 text-slate-500">
            {emptyDescription}
          </p>
        </div>
      )}
    </section>
  );
}

type BookingActivityColumnProps = {
  eyebrow: string;
  title: string;
  href: string;
  linkLabel: string;
  bookings: BookingActivity[];
  emptyTitle: string;
  emptyDescription: string;
  statusLabels: Record<
    BookingActivity["status"],
    string
  >;
};

function BookingActivityColumn({
  eyebrow,
  title,
  href,
  linkLabel,
  bookings,
  emptyTitle,
  emptyDescription,
  statusLabels,
}: BookingActivityColumnProps) {
  const toneClasses =
    getToneClasses("violet");

  return (
    <section className="min-w-0 rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
      <ColumnHeader
        eyebrow={eyebrow}
        title={title}
        href={href}
        linkLabel={linkLabel}
        count={bookings.length}
        tone="violet"
      />

      {bookings.length > 0 ? (
        <div className="mt-3 divide-y divide-slate-100">
          {bookings.map(
            (booking) => (
              <Link
                key={booking.id}
                href={booking.href}
                className={`group/item block min-w-0 rounded-xl px-2 py-3 transition motion-reduce:transform-none ${toneClasses.item}`}
              >
                <div className="flex min-w-0 items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <p
                      className={`break-words text-sm font-black leading-5 text-slate-900 transition ${toneClasses.title}`}
                    >
                      {booking.title}
                    </p>

                    <p className="mt-1 break-words text-xs leading-5 text-slate-500">
                      {booking.description}
                    </p>

                    <p className="mt-1 text-[11px] font-semibold text-slate-400">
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
                      statusLabels[
                        booking.status
                      ]
                    }
                  </StatusPill>
                </div>
              </Link>
            )
          )}
        </div>
      ) : (
        <div className="mt-4 rounded-xl border border-dashed border-slate-200 bg-slate-50 p-5 text-center">
          <p className="font-bold text-slate-700">
            {emptyTitle}
          </p>

          <p className="mt-1 text-sm leading-6 text-slate-500">
            {emptyDescription}
          </p>
        </div>
      )}
    </section>
  );
}

export default async function ActivityCenter({
  payments,
  expenses,
  bookings,
}: ActivityCenterProps) {
  const [locale, t] =
    await Promise.all([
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
    confirmed: t(
      "status.confirmed"
    ),
    cancelled: t(
      "status.cancelled"
    ),
  };

  return (
    <SectionCard
      className="mb-6 overflow-hidden"
      eyebrow={t("eyebrow")}
      title={t("title")}
      description={t("description")}
    >
      <div className="grid min-w-0 gap-4 xl:grid-cols-3">
        <FinanceActivityColumn
          eyebrow={t(
            "payments.eyebrow"
          )}
          title={t("payments.title")}
          href="/odemeler"
          linkLabel={t("viewAll")}
          activities={payments}
          emptyTitle={t(
            "payments.emptyTitle"
          )}
          emptyDescription={t(
            "payments.emptyDescription"
          )}
          tone="emerald"
          numberLocale={numberLocale}
        />

        <FinanceActivityColumn
          eyebrow={t(
            "expenses.eyebrow"
          )}
          title={t("expenses.title")}
          href="/giderler"
          linkLabel={t("viewAll")}
          activities={expenses}
          emptyTitle={t(
            "expenses.emptyTitle"
          )}
          emptyDescription={t(
            "expenses.emptyDescription"
          )}
          tone="red"
          numberLocale={numberLocale}
          showNegative
        />

        <BookingActivityColumn
          eyebrow={t(
            "bookings.eyebrow"
          )}
          title={t("bookings.title")}
          href="/mekan-kullanimi/rezervasyonlar"
          linkLabel={t("viewAll")}
          bookings={bookings}
          emptyTitle={t(
            "bookings.emptyTitle"
          )}
          emptyDescription={t(
            "bookings.emptyDescription"
          )}
          statusLabels={
            bookingStatusLabels
          }
        />
      </div>
    </SectionCard>
  );
}