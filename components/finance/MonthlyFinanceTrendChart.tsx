"use client";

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
  return Number.isFinite(value)
    ? value
    : 0;
}

function formatEuro(amount: number) {
  return new Intl.NumberFormat(
    "de-DE",
    {
      style: "currency",
      currency: "EUR",
    }
  ).format(toSafeNumber(amount));
}

function formatCompactEuro(
  amount: number
) {
  const normalizedAmount =
    toSafeNumber(amount);

  const absoluteAmount =
    Math.abs(normalizedAmount);

  if (absoluteAmount >= 1_000_000) {
    return `${new Intl.NumberFormat(
      "de-DE",
      {
        maximumFractionDigits: 1,
      }
    ).format(
      normalizedAmount / 1_000_000
    )} Mio. €`;
  }

  if (absoluteAmount >= 1000) {
    return `${new Intl.NumberFormat(
      "de-DE",
      {
        maximumFractionDigits: 1,
      }
    ).format(
      normalizedAmount / 1000
    )} Tsd. €`;
  }

  return `${new Intl.NumberFormat(
    "de-DE",
    {
      maximumFractionDigits: 0,
    }
  ).format(normalizedAmount)} €`;
}

export default function MonthlyFinanceTrendChart({
  data,
}: MonthlyFinanceTrendChartProps) {
  const normalizedData =
    data.map((row) => ({
      ...row,
      income: toSafeNumber(
        row.income
      ),
      expense: toSafeNumber(
        row.expense
      ),
      net: toSafeNumber(row.net),
    }));

  const periodIncome =
    normalizedData.reduce(
      (total, row) =>
        total + row.income,
      0
    );

  const periodExpense =
    normalizedData.reduce(
      (total, row) =>
        total + row.expense,
      0
    );

  const periodNet =
    periodIncome - periodExpense;

  const hasMovement =
    normalizedData.some(
      (row) =>
        row.income !== 0 ||
        row.expense !== 0 ||
        row.net !== 0
    );

  const periodLabel =
    normalizedData.length > 0
      ? `${normalizedData[0].label} – ${
          normalizedData[
            normalizedData.length - 1
          ].label
        }`
      : "Son 6 ay";

  return (
    <section className="min-w-0 rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
      <div className="flex min-w-0 flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
        <div className="min-w-0">
          <p className="break-words text-xs font-black tracking-[0.14em] text-slate-400">
            AYLIK TREND
          </p>

          <div
            role="heading"
            aria-level={3}
            className="mt-2 break-words text-lg font-black leading-6 text-slate-900 sm:text-xl"
          >
            Gelir, Gider ve Net
            Değişim
          </div>

          <p className="mt-1 break-words text-sm leading-6 text-slate-500">
            {periodLabel} finansal
            hareket karşılaştırması
          </p>
        </div>

        <div
          className={`w-fit max-w-full rounded-full border px-3 py-1.5 text-xs font-black ${
            periodNet >= 0
              ? "border-emerald-200 bg-emerald-50 text-emerald-700"
              : "border-amber-200 bg-amber-50 text-amber-700"
          }`}
        >
          <span className="break-words tabular-nums">
            Dönem neti:{" "}
            {formatEuro(periodNet)}
          </span>
        </div>
      </div>

      <p className="sr-only">
        {periodLabel} döneminde toplam{" "}
        {formatEuro(periodIncome)} gelir,
        {formatEuro(periodExpense)} gider
        ve {formatEuro(periodNet)} net
        hareket bulunmaktadır.
      </p>

      {hasMovement ? (
        <div className="mt-5 h-[290px] min-w-0 w-full sm:h-[320px]">
          <ResponsiveContainer
            width="100%"
            height="100%"
            minWidth={0}
          >
            <ComposedChart
              data={normalizedData}
              margin={{
                top: 10,
                right: 8,
                left: 0,
                bottom: 2,
              }}
            >
              <CartesianGrid
                vertical={false}
                stroke="#e2e8f0"
                strokeDasharray="4 4"
              />

              <ReferenceLine
                y={0}
                stroke="#cbd5e1"
                strokeWidth={1}
              />

              <XAxis
                dataKey="label"
                axisLine={false}
                tickLine={false}
                tickMargin={8}
                interval={0}
                tick={{
                  fill: "#64748b",
                  fontSize: 10,
                  fontWeight: 700,
                }}
              />

              <YAxis
                axisLine={false}
                tickLine={false}
                tickMargin={6}
                width={64}
                tick={{
                  fill: "#94a3b8",
                  fontSize: 10,
                }}
                tickFormatter={(value) =>
                  formatCompactEuro(
                    Number(value)
                  )
                }
              />

              <Tooltip
                cursor={{
                  fill:
                    "rgba(148, 163, 184, 0.08)",
                }}
                contentStyle={{
                  borderRadius: "14px",
                  border:
                    "1px solid #e2e8f0",
                  backgroundColor:
                    "rgba(255, 255, 255, 0.98)",
                  boxShadow:
                    "0 12px 30px rgba(15, 23, 42, 0.10)",
                  maxWidth: "260px",
                }}
                labelStyle={{
                  color: "#0f172a",
                  fontWeight: 800,
                }}
                formatter={(
                  value,
                  name
                ) => [
                  formatEuro(
                    Number(value ?? 0)
                  ),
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
                name="Gelir"
                fill="#059669"
                radius={[
                  6,
                  6,
                  2,
                  2,
                ]}
                maxBarSize={34}
                isAnimationActive={false}
              />

              <Bar
                dataKey="expense"
                name="Gider"
                fill="#dc2626"
                radius={[
                  6,
                  6,
                  2,
                  2,
                ]}
                maxBarSize={34}
                isAnimationActive={false}
              />

              <Line
                type="monotone"
                dataKey="net"
                name="Net"
                stroke="#264253"
                strokeWidth={3}
                dot={{
                  r: 3,
                  fill: "#264253",
                  strokeWidth: 0,
                }}
                activeDot={{
                  r: 5,
                }}
                isAnimationActive={false}
              />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      ) : (
        <div className="mt-5 flex min-h-[230px] flex-col items-center justify-center rounded-2xl border border-dashed border-slate-200 bg-slate-50 p-6 text-center">
          <div
            aria-hidden="true"
            className="flex h-20 items-end gap-2"
          >
            <span className="h-8 w-4 rounded-t-md bg-slate-200" />
            <span className="h-14 w-4 rounded-t-md bg-slate-300" />
            <span className="h-7 w-4 rounded-t-md bg-slate-200" />
            <span className="h-[68px] w-4 rounded-t-md bg-slate-300" />
          </div>

          <p className="mt-4 font-bold text-slate-700">
            Finansal hareket
            bulunmuyor
          </p>

          <p className="mt-1 max-w-md text-sm leading-6 text-slate-500">
            Seçilen dönem ve önceki
            aylarda gelir veya gider
            hareketi bulunmadığı için
            grafik oluşturulamadı.
          </p>
        </div>
      )}

      <div className="mt-4 grid min-w-0 gap-3 sm:grid-cols-3">
        <div className="min-w-0 rounded-xl bg-emerald-50 p-4">
          <p className="text-xs font-black tracking-wider text-emerald-700">
            DÖNEM GELİRİ
          </p>

          <p className="mt-2 break-words text-lg font-black tabular-nums text-emerald-800">
            {formatEuro(periodIncome)}
          </p>
        </div>

        <div className="min-w-0 rounded-xl bg-red-50 p-4">
          <p className="text-xs font-black tracking-wider text-red-700">
            DÖNEM GİDERİ
          </p>

          <p className="mt-2 break-words text-lg font-black tabular-nums text-red-800">
            {formatEuro(periodExpense)}
          </p>
        </div>

        <div
          className={`min-w-0 rounded-xl p-4 ${
            periodNet >= 0
              ? "bg-[#edf4f7]"
              : "bg-amber-50"
          }`}
        >
          <p
            className={`text-xs font-black tracking-wider ${
              periodNet >= 0
                ? "text-[#264253]"
                : "text-amber-700"
            }`}
          >
            DÖNEM NETİ
          </p>

          <p
            className={`mt-2 break-words text-lg font-black tabular-nums ${
              periodNet >= 0
                ? "text-[#264253]"
                : "text-amber-800"
            }`}
          >
            {formatEuro(periodNet)}
          </p>
        </div>
      </div>
    </section>
  );
}