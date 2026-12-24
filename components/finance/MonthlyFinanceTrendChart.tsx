"use client";

import { useLocale } from "next-intl";
import {
  Bar,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

export type MonthlyFinanceTrendPoint = {
  month: string;
  label: string;
  income: number;
  expense: number;
  net: number;
};

type MonthlyFinanceTrendChartProps = {
  data: MonthlyFinanceTrendPoint[];
};

function toSafeNumber(value: number) {
  return Number.isFinite(value) ? value : 0;
}

function formatEuro(amount: number) {
  return new Intl.NumberFormat("de-DE", {
    style: "currency",
    currency: "EUR",
  }).format(toSafeNumber(amount));
}

function formatCompactEuro(amount: number) {
  const normalizedAmount = toSafeNumber(amount);
  const absoluteAmount = Math.abs(normalizedAmount);

  if (absoluteAmount >= 1_000_000) {
    return `${new Intl.NumberFormat("de-DE", {
      maximumFractionDigits: 1,
    }).format(normalizedAmount / 1_000_000)} Mio. €`;
  }

  if (absoluteAmount >= 1000) {
    return `${new Intl.NumberFormat("de-DE", {
      maximumFractionDigits: 1,
    }).format(normalizedAmount / 1000)} Tsd. €`;
  }

  return `${new Intl.NumberFormat("de-DE", {
    maximumFractionDigits: 0,
  }).format(normalizedAmount)} €`;
}

export default function MonthlyFinanceTrendChart({
  data,
}: MonthlyFinanceTrendChartProps) {
  const isGerman = useLocale() === "de";
  const normalizedData = data.map((row) => ({
    ...row,
    income: toSafeNumber(row.income),
    expense: toSafeNumber(row.expense),
    net: toSafeNumber(row.net),
  }));

  const periodIncome = normalizedData.reduce(
    (total, row) => total + row.income,
    0
  );
  const periodExpense = normalizedData.reduce(
    (total, row) => total + row.expense,
    0
  );
  const periodNet = periodIncome - periodExpense;

  const hasMovement = normalizedData.some(
    (row) => row.income !== 0 || row.expense !== 0 || row.net !== 0
  );

  const periodLabel =
    normalizedData.length > 0
      ? `${normalizedData[0].label} – ${
          normalizedData[normalizedData.length - 1].label
        }`
      : isGerman
        ? "Letzte 6 Monate"
        : "Son 6 ay";

  return (
    <section className="min-w-0 rounded-2xl border border-slate-300 bg-white p-4 shadow-sm transition hover:border-slate-400 sm:p-5">
      <div className="flex min-w-0 flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
        <div className="min-w-0">
          <p className="break-words text-xs font-black tracking-[0.14em] text-[#264253]">
            {isGerman ? "MONATSTREND" : "AYLIK TREND"}
          </p>

          <div
            role="heading"
            aria-level={3}
            className="mt-2 break-words text-lg font-black leading-6 text-slate-900 sm:text-xl"
          >
            {isGerman
              ? "Einnahmen, Ausgaben und Nettoentwicklung"
              : "Gelir, Gider ve Net Değişim"}
          </div>

          <p className="mt-1 break-words text-sm leading-6 text-slate-500">
            {isGerman
              ? `Vergleich der Finanzbewegungen ${periodLabel}`
              : `${periodLabel} finansal hareket karşılaştırması`}
          </p>
        </div>

        <div
          className={`w-fit max-w-full rounded-full border px-3 py-1.5 text-xs font-black shadow-sm ${
            periodNet >= 0
              ? "border-emerald-300 bg-emerald-50 text-emerald-700"
              : "border-amber-300 bg-amber-50 text-amber-700"
          }`}
        >
          <span className="break-words tabular-nums">
            {isGerman ? "Netto im Zeitraum" : "Dönem neti"}: {formatEuro(periodNet)}
          </span>
        </div>
      </div>

      <p className="sr-only">
        {isGerman
          ? `Im Zeitraum ${periodLabel}: Einnahmen ${formatEuro(periodIncome)}, Ausgaben ${formatEuro(periodExpense)}, netto ${formatEuro(periodNet)}.`
          : `${periodLabel} döneminde toplam ${formatEuro(periodIncome)} gelir, ${formatEuro(periodExpense)} gider ve ${formatEuro(periodNet)} net hareket bulunmaktadır.`}
      </p>

      {hasMovement ? (
        <div className="mt-5 h-[290px] min-w-0 w-full rounded-2xl border border-slate-200 bg-slate-50/40 p-2 sm:h-[320px] sm:p-3">
          <ResponsiveContainer width="100%" height="100%" minWidth={0}>
            <ComposedChart
              data={normalizedData}
              margin={{ top: 10, right: 8, left: 0, bottom: 2 }}
            >
              <CartesianGrid
                vertical={false}
                stroke="#cbd5e1"
                strokeDasharray="4 4"
              />

              <ReferenceLine y={0} stroke="#94a3b8" strokeWidth={1} />

              <XAxis
                dataKey="label"
                axisLine={false}
                tickLine={false}
                tickMargin={8}
                interval={0}
                tick={{ fill: "#64748b", fontSize: 10, fontWeight: 700 }}
              />

              <YAxis
                axisLine={false}
                tickLine={false}
                tickMargin={6}
                width={64}
                tick={{ fill: "#64748b", fontSize: 10 }}
                tickFormatter={(value) => formatCompactEuro(Number(value))}
              />

              <Tooltip
                cursor={{ fill: "rgba(148, 163, 184, 0.08)" }}
                contentStyle={{
                  borderRadius: "14px",
                  border: "1px solid #cbd5e1",
                  backgroundColor: "rgba(255, 255, 255, 0.98)",
                  boxShadow: "0 12px 30px rgba(15, 23, 42, 0.10)",
                  maxWidth: "260px",
                }}
                labelStyle={{ color: "#0f172a", fontWeight: 800 }}
                formatter={(value, name) => [
                  formatEuro(Number(value ?? 0)),
                  String(name),
                ]}
              />

              <Legend
                verticalAlign="bottom"
                iconType="circle"
                wrapperStyle={{
                  paddingTop: "14px",
                  fontSize: "11px",
                  fontWeight: 700,
                }}
              />

              <Bar
                dataKey="income"
                name={isGerman ? "Einnahmen" : "Gelir"}
                fill="#059669"
                radius={[6, 6, 2, 2]}
                maxBarSize={34}
                isAnimationActive={false}
              />

              <Bar
                dataKey="expense"
                name={isGerman ? "Ausgaben" : "Gider"}
                fill="#dc2626"
                radius={[6, 6, 2, 2]}
                maxBarSize={34}
                isAnimationActive={false}
              />

              <Line
                type="monotone"
                dataKey="net"
                name={isGerman ? "Netto" : "Net"}
                stroke="#264253"
                strokeWidth={3}
                dot={{ r: 3, fill: "#264253", strokeWidth: 0 }}
                activeDot={{ r: 5 }}
                isAnimationActive={false}
              />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      ) : (
        <div className="mt-5 flex min-h-[230px] flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-6 text-center">
          <div aria-hidden="true" className="flex h-20 items-end gap-2">
            <span className="h-8 w-4 rounded-t-md bg-slate-200" />
            <span className="h-14 w-4 rounded-t-md bg-slate-300" />
            <span className="h-7 w-4 rounded-t-md bg-slate-200" />
            <span className="h-[68px] w-4 rounded-t-md bg-slate-300" />
          </div>

          <p className="mt-4 font-bold text-slate-700">
            {isGerman
              ? "Keine Finanzbewegungen vorhanden"
              : "Finansal hareket bulunmuyor"}
          </p>
          <p className="mt-1 max-w-md text-sm leading-6 text-slate-500">
            {isGerman
              ? "Im gewählten Zeitraum und in den Vormonaten gibt es keine Einnahmen oder Ausgaben, daher kann kein Diagramm angezeigt werden."
              : "Seçilen dönem ve önceki aylarda gelir veya gider hareketi bulunmadığı için grafik oluşturulamadı."}
          </p>
        </div>
      )}

      <div className="mt-4 grid min-w-0 gap-3 sm:grid-cols-3">
        <div className="min-w-0 rounded-xl border border-emerald-300 bg-emerald-50 p-4 shadow-sm">
          <p className="text-xs font-black tracking-wider text-emerald-700">
            {isGerman ? "EINNAHMEN IM ZEITRAUM" : "DÖNEM GELİRİ"}
          </p>
          <p className="mt-2 break-words text-lg font-black tabular-nums text-emerald-800">
            {formatEuro(periodIncome)}
          </p>
        </div>

        <div className="min-w-0 rounded-xl border border-red-300 bg-red-50 p-4 shadow-sm">
          <p className="text-xs font-black tracking-wider text-red-700">
            {isGerman ? "AUSGABEN IM ZEITRAUM" : "DÖNEM GİDERİ"}
          </p>
          <p className="mt-2 break-words text-lg font-black tabular-nums text-red-800">
            {formatEuro(periodExpense)}
          </p>
        </div>

        <div
          className={`min-w-0 rounded-xl border p-4 shadow-sm ${
            periodNet >= 0
              ? "border-[#264253]/30 bg-[#edf4f7]"
              : "border-amber-300 bg-amber-50"
          }`}
        >
          <p
            className={`text-xs font-black tracking-wider ${
              periodNet >= 0 ? "text-[#264253]" : "text-amber-700"
            }`}
          >
            {isGerman ? "NETTO IM ZEITRAUM" : "DÖNEM NETİ"}
          </p>
          <p
            className={`mt-2 break-words text-lg font-black tabular-nums ${
              periodNet >= 0 ? "text-[#264253]" : "text-amber-800"
            }`}
          >
            {formatEuro(periodNet)}
          </p>
        </div>
      </div>
    </section>
  );
}
