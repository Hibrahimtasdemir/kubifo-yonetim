import Link from "next/link";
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
  status: "planned" | "confirmed" | "cancelled";
  href: string;
};

type ActivityCenterProps = {
  payments: FinanceActivity[];
  expenses: FinanceActivity[];
  bookings: BookingActivity[];
};

function formatEuro(amount: number) {
  return new Intl.NumberFormat("de-DE", {
    style: "currency",
    currency: "EUR",
  }).format(amount);
}

function bookingStatusLabel(
  status: BookingActivity["status"]
) {
  const labels: Record<
    BookingActivity["status"],
    string
  > = {
    planned: "Planlandı",
    confirmed: "Onaylandı",
    cancelled: "İptal",
  };

  return labels[status];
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
  tone: "emerald" | "red" | "violet";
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

export default function ActivityCenter({
  payments,
  expenses,
  bookings,
}: ActivityCenterProps) {
  return (
    <SectionCard
      className="mb-8"
      eyebrow="SON HAREKETLER"
      title="Faaliyet Merkezi"
      description="Son gelirleri, giderleri ve yaklaşan mekân rezervasyonlarını tek bölümden takip et."
    >
      <div className="grid gap-6 xl:grid-cols-3">
        <section className="rounded-2xl border border-slate-200 bg-white p-5">
          <ColumnHeader
            eyebrow="SON GELİRLER"
            title="Son 5 Ödeme"
            href="/odemeler"
            linkLabel="Tümü"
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
                    {formatEuro(payment.amount)}
                  </p>
                </Link>
              ))
            ) : (
              <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 p-5 text-center">
                <p className="font-bold text-slate-700">
                  Gelir kaydı bulunmuyor
                </p>

                <p className="mt-1 text-sm text-slate-500">
                  Kaydedilen son gelirler burada gösterilir.
                </p>
              </div>
            )}
          </div>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-5">
          <ColumnHeader
            eyebrow="SON GİDERLER"
            title="Son 5 Gider"
            href="/giderler"
            linkLabel="Tümü"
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
                    −{formatEuro(expense.amount)}
                  </p>
                </Link>
              ))
            ) : (
              <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 p-5 text-center">
                <p className="font-bold text-slate-700">
                  Gider kaydı bulunmuyor
                </p>

                <p className="mt-1 text-sm text-slate-500">
                  Kaydedilen son giderler burada gösterilir.
                </p>
              </div>
            )}
          </div>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-5">
          <ColumnHeader
            eyebrow="YAKLAŞAN REZERVASYONLAR"
            title="Mekân Kullanımı"
            href="/mekan-kullanimi/rezervasyonlar"
            linkLabel="Tümü"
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
                      {bookingStatusLabel(
                        booking.status
                      )}
                    </StatusPill>
                  </div>
                </Link>
              ))
            ) : (
              <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 p-5 text-center">
                <p className="font-bold text-slate-700">
                  Yaklaşan rezervasyon yok
                </p>

                <p className="mt-1 text-sm text-slate-500">
                  Planlanan mekân kullanımları burada gösterilir.
                </p>
              </div>
            )}
          </div>
        </section>
      </div>
    </SectionCard>
  );
}