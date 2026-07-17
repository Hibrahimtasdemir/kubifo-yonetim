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

function formatEuro(amount: number) {
  return new Intl.NumberFormat("de-DE", {
    style: "currency",
    currency: "EUR",
  }).format(amount);
}

function formatCompactEuro(amount: number) {
  const absoluteAmount = Math.abs(amount);

  if (absoluteAmount >= 1000) {
    return `${new Intl.NumberFormat("de-DE", {
      maximumFractionDigits: 1,
    }).format(amount / 1000)} Tsd. €`;
  }

  return `${new Intl.NumberFormat("de-DE", {
    maximumFractionDigits: 0,
  }).format(amount)} €`;
}

export default function MonthlyFinanceTrendChart({
  data,
}: MonthlyFinanceTrendChartProps) {
  const periodIncome = data.reduce(
    (total, row) => total + row.income,
    0
  );

  const periodExpense = data.reduce(
    (total, row) => total + row.expense,
    0
  );

  const periodNet = periodIncome - periodExpense;

  const hasMovement = data.some(
    (row) =>
      row.income !== 0 ||
      row.expense !== 0 ||
      row.net !== 0
  );

  const periodLabel =
    data.length > 0
      ? `${data[0].label} – ${data[data.length - 1].label}`
      : "Son 6 ay";

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div>
          <p className="text-xs font-black tracking-[0.16em] text-slate-400">
            AYLIK TREND
          </p>

          <h3 className="mt-2 text-xl font-black text-slate-900">
            Gelir, Gider ve Net Değişim
          </h3>

          <p className="mt-1 text-sm text-slate-500">
            {periodLabel} finansal hareket karşılaştırması
          </p>
        </div>

        <div
          className={`w-fit rounded-full border px-3 py-1.5 text-xs font-black ${
            periodNet >= 0
              ? "border-emerald-200 bg-emerald-50 text-emerald-700"
              : "border-amber-200 bg-amber-50 text-amber-700"
          }`}
        >
          6 aylık net: {formatEuro(periodNet)}
        </div>
      </div>

      {hasMovement ? (
        <div className="mt-6 h-[340px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart
              data={data}
              margin={{
                top: 12,
                right: 12,
                left: 4,
                bottom: 4,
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
                tick={{
                  fill: "#64748b",
                  fontSize: 11,
                  fontWeight: 700,
                }}
              />

              <YAxis
                axisLine={false}
                tickLine={false}
                width={80}
                tick={{
                  fill: "#94a3b8",
                  fontSize: 11,
                }}
                tickFormatter={(value) =>
                  formatCompactEuro(Number(value))
                }
              />

              <Tooltip
                cursor={{
                  fill: "rgba(148, 163, 184, 0.08)",
                }}
                contentStyle={{
                  borderRadius: "14px",
                  border: "1px solid #e2e8f0",
                  backgroundColor:
                    "rgba(255, 255, 255, 0.97)",
                  boxShadow:
                    "0 12px 30px rgba(15, 23, 42, 0.10)",
                }}
                labelStyle={{
                  color: "#0f172a",
                  fontWeight: 800,
                }}
                formatter={(value, name) => [
                  formatEuro(Number(value ?? 0)),
                  String(name),
                ]}
              />

              <Legend
                wrapperStyle={{
                  paddingTop: "16px",
                  fontSize: "12px",
                  fontWeight: 700,
                }}
              />

              <Bar
                dataKey="income"
                name="Gelir"
                fill="#059669"
                radius={[7, 7, 2, 2]}
                maxBarSize={42}
                isAnimationActive={false}
              />

              <Bar
                dataKey="expense"
                name="Gider"
                fill="#dc2626"
                radius={[7, 7, 2, 2]}
                maxBarSize={42}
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
        <div className="mt-6 flex min-h-[300px] flex-col items-center justify-center rounded-2xl border border-dashed border-slate-200 bg-slate-50 p-8 text-center">
          <div className="flex h-24 items-end gap-2">
            <span className="h-10 w-5 rounded-t-md bg-slate-200" />
            <span className="h-16 w-5 rounded-t-md bg-slate-300" />
            <span className="h-8 w-5 rounded-t-md bg-slate-200" />
            <span className="h-20 w-5 rounded-t-md bg-slate-300" />
          </div>

          <p className="mt-5 font-bold text-slate-700">
            Finansal hareket bulunmuyor
          </p>

          <p className="mt-1 max-w-md text-sm text-slate-500">
            Seçilen dönem ve önceki aylarda gelir veya gider
            hareketi bulunmadığı için grafik oluşturulamadı.
          </p>
        </div>
      )}

      <div className="mt-5 grid gap-3 sm:grid-cols-3">
        <div className="rounded-xl bg-emerald-50 p-4">
          <p className="text-xs font-black tracking-wider text-emerald-700">
            DÖNEM GELİRİ
          </p>

          <p className="mt-2 text-lg font-black text-emerald-800">
            {formatEuro(periodIncome)}
          </p>
        </div>

        <div className="rounded-xl bg-red-50 p-4">
          <p className="text-xs font-black tracking-wider text-red-700">
            DÖNEM GİDERİ
          </p>

          <p className="mt-2 text-lg font-black text-red-800">
            {formatEuro(periodExpense)}
          </p>
        </div>

        <div
          className={`rounded-xl p-4 ${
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
            className={`mt-2 text-lg font-black ${
              periodNet >= 0
                ? "text-[#264253]"
                : "text-amber-800"
            }`}
          >
            {formatEuro(periodNet)}
          </p>
        </div>
      </div>
    </div>
  );
}