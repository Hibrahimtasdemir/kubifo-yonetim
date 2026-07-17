"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

export type ExpenseCategoryChartRow = {
  categoryName: string;
  totalAmount: number;
  count: number;
};

type ExpenseCategoryBarChartProps = {
  rows: ExpenseCategoryChartRow[];
  monthLabel: string;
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

export default function ExpenseCategoryBarChart({
  rows,
  monthLabel,
}: ExpenseCategoryBarChartProps) {
  const maximumVisibleCategoryCount = 7;
  const visibleRows = rows.slice(
    0,
    maximumVisibleCategoryCount
  );

  const remainingRows = rows.slice(
    maximumVisibleCategoryCount
  );

  const remainingTotalAmount = remainingRows.reduce(
    (total, row) => total + row.totalAmount,
    0
  );

  const remainingCount = remainingRows.reduce(
    (total, row) => total + row.count,
    0
  );

  const chartData =
    remainingRows.length > 0
      ? [
          ...visibleRows,
          {
            categoryName: "Diğer kategoriler",
            totalAmount: remainingTotalAmount,
            count: remainingCount,
          },
        ]
      : visibleRows;

  const totalExpense = rows.reduce(
    (total, row) => total + row.totalAmount,
    0
  );

  const totalExpenseCount = rows.reduce(
    (total, row) => total + row.count,
    0
  );

  const topCategory = rows[0] ?? null;

  const chartHeight = Math.max(
    280,
    chartData.length * 58
  );

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div>
          <p className="text-xs font-black tracking-[0.16em] text-slate-400">
            KATEGORİ KARŞILAŞTIRMASI
          </p>

          <h3 className="mt-2 text-xl font-black text-slate-900">
            Giderlerin Kategori Dağılımı
          </h3>

          <p className="mt-1 text-sm text-slate-500">
            {monthLabel} dönemindeki geçerli gider
            hareketleri
          </p>
        </div>

        <div className="w-fit rounded-full border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-black text-red-700">
          Toplam: {formatEuro(totalExpense)}
        </div>
      </div>

      <div
        className="mt-6 w-full"
        style={{ height: chartHeight }}
      >
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={chartData}
            layout="vertical"
            margin={{
              top: 4,
              right: 24,
              left: 8,
              bottom: 4,
            }}
          >
            <CartesianGrid
              horizontal={false}
              stroke="#e2e8f0"
              strokeDasharray="4 4"
            />

            <XAxis
              type="number"
              axisLine={false}
              tickLine={false}
              tick={{
                fill: "#94a3b8",
                fontSize: 11,
              }}
              tickFormatter={(value) =>
                formatCompactEuro(Number(value))
              }
            />

            <YAxis
              type="category"
              dataKey="categoryName"
              axisLine={false}
              tickLine={false}
              width={145}
              tick={{
                fill: "#475569",
                fontSize: 12,
                fontWeight: 700,
              }}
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
              formatter={(value) => [
                formatEuro(Number(value ?? 0)),
                "Gider tutarı",
              ]}
            />

            <Bar
              dataKey="totalAmount"
              name="Gider"
              fill="#dc2626"
              radius={[0, 8, 8, 0]}
              maxBarSize={32}
              isAnimationActive={false}
            />
          </BarChart>
        </ResponsiveContainer>
      </div>

      <div className="mt-5 grid gap-3 sm:grid-cols-3">
        <div className="rounded-xl bg-red-50 p-4">
          <p className="text-xs font-black tracking-wider text-red-700">
            TOPLAM GİDER
          </p>

          <p className="mt-2 text-lg font-black text-red-800">
            {formatEuro(totalExpense)}
          </p>
        </div>

        <div className="rounded-xl bg-slate-50 p-4">
          <p className="text-xs font-black tracking-wider text-slate-500">
            GİDER KAYDI
          </p>

          <p className="mt-2 text-lg font-black text-slate-900">
            {totalExpenseCount}
          </p>
        </div>

        <div className="rounded-xl bg-amber-50 p-4">
          <p className="text-xs font-black tracking-wider text-amber-700">
            EN YÜKSEK KATEGORİ
          </p>

          <p className="mt-2 truncate text-lg font-black text-amber-900">
            {topCategory?.categoryName ?? "—"}
          </p>

          {topCategory && (
            <p className="mt-1 text-xs font-semibold text-amber-700">
              {formatEuro(topCategory.totalAmount)}
            </p>
          )}
        </div>
      </div>

      {remainingRows.length > 0 && (
        <p className="mt-4 text-xs leading-5 text-slate-500">
          Grafikte en yüksek yedi kategori ayrı
          gösterilir. Kalan {remainingRows.length} kategori
          “Diğer kategoriler” altında birleştirilmiştir.
          Ayrıntılı tabloda tüm kategoriler yer alır.
        </p>
      )}
    </div>
  );
}