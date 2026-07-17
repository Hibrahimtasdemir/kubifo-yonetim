"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

type FinanceOverviewChartProps = {
  income: number;
  expense: number;
  net: number;
  monthLabel: string;
};

function formatEuro(value: number) {
  return new Intl.NumberFormat("de-DE", {
    style: "currency",
    currency: "EUR",
  }).format(value);
}

function formatCompactEuro(value: number) {
  const absoluteValue = Math.abs(value);

  if (absoluteValue >= 1000) {
    const formattedValue = new Intl.NumberFormat("de-DE", {
      maximumFractionDigits: 1,
    }).format(value / 1000);

    return `${formattedValue} Tsd. €`;
  }

  return new Intl.NumberFormat("de-DE", {
    maximumFractionDigits: 0,
  }).format(value);
}

export default function FinanceOverviewChart({
  income,
  expense,
  net,
  monthLabel,
}: FinanceOverviewChartProps) {
  const chartData = [
    {
      name: "Gelir",
      amount: income,
      color: "#059669",
    },
    {
      name: "Gider",
      amount: expense,
      color: "#dc2626",
    },
    {
      name: "Net",
      amount: net,
      color: net >= 0 ? "#264253" : "#d97706",
    },
  ];

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <p className="text-xs font-black tracking-[0.16em] text-slate-400">
            AYLIK KARŞILAŞTIRMA
          </p>

          <h3 className="mt-2 text-xl font-black text-slate-900">
            Gelir ve Gider Grafiği
          </h3>

          <p className="mt-1 text-sm text-slate-500">
            {monthLabel} döneminde kaydedilen gerçek hareketler
          </p>
        </div>

        <div
          className={`w-fit rounded-full border px-3 py-1 text-xs font-black ${
            net >= 0
              ? "border-emerald-200 bg-emerald-50 text-emerald-700"
              : "border-amber-200 bg-amber-50 text-amber-700"
          }`}
        >
          {net >= 0 ? "Pozitif Net" : "Negatif Net"}
        </div>
      </div>

      <div className="mt-6 h-[280px] w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={chartData}
            margin={{
              top: 10,
              right: 10,
              left: 4,
              bottom: 0,
            }}
          >
            <CartesianGrid
              vertical={false}
              strokeDasharray="4 4"
              stroke="#e2e8f0"
            />

            <XAxis
              dataKey="name"
              axisLine={false}
              tickLine={false}
              tick={{
                fill: "#64748b",
                fontSize: 12,
                fontWeight: 700,
              }}
            />

            <YAxis
              axisLine={false}
              tickLine={false}
              width={75}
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
                fill: "rgba(148, 163, 184, 0.10)",
              }}
              contentStyle={{
                borderRadius: "14px",
                border: "1px solid #e2e8f0",
                backgroundColor: "rgba(255, 255, 255, 0.96)",
                boxShadow:
                  "0 12px 30px rgba(15, 23, 42, 0.10)",
              }}
              labelStyle={{
                color: "#0f172a",
                fontWeight: 800,
              }}
              formatter={(value) => [
                formatEuro(Number(value ?? 0)),
                monthLabel,
              ]}
            />

            <Bar
              dataKey="amount"
              radius={[9, 9, 3, 3]}
              maxBarSize={82}
              isAnimationActive={false}
            >
              {chartData.map((item) => (
                <Cell
                  key={item.name}
                  fill={item.color}
                />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>

      <div className="mt-3 grid gap-3 sm:grid-cols-3">
        {chartData.map((item) => (
          <div
            key={item.name}
            className="flex items-center gap-3 rounded-xl bg-slate-50 px-3 py-2"
          >
            <span
              aria-hidden="true"
              className="h-2.5 w-2.5 shrink-0 rounded-full"
              style={{
                backgroundColor: item.color,
              }}
            />

            <div className="min-w-0">
              <p className="text-xs font-bold text-slate-500">
                {item.name}
              </p>

              <p className="truncate text-sm font-black text-slate-900">
                {formatEuro(item.amount)}
              </p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}