"use client";

import { useLocale } from "next-intl";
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

const MAXIMUM_VISIBLE_CATEGORY_COUNT = 7;
const MAXIMUM_AXIS_LABEL_LENGTH = 18;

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

function truncateCategoryLabel(value: string) {
  const normalizedValue = value.trim();

  if (normalizedValue.length <= MAXIMUM_AXIS_LABEL_LENGTH) {
    return normalizedValue;
  }

  return `${normalizedValue.slice(0, MAXIMUM_AXIS_LABEL_LENGTH - 1)}…`;
}

export default function ExpenseCategoryBarChart({
  rows,
  monthLabel,
}: ExpenseCategoryBarChartProps) {
  const isGerman = useLocale() === "de";
  const normalizedRows = rows
    .map((row) => ({
      ...row,
      totalAmount: toSafeNumber(row.totalAmount),
      count: Number.isFinite(row.count) ? row.count : 0,
    }))
    .filter((row) => row.totalAmount >= 0);

  const visibleRows = normalizedRows.slice(0, MAXIMUM_VISIBLE_CATEGORY_COUNT);
  const remainingRows = normalizedRows.slice(MAXIMUM_VISIBLE_CATEGORY_COUNT);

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
            categoryName: isGerman
              ? "Weitere Kategorien"
              : "Diğer kategoriler",
            totalAmount: remainingTotalAmount,
            count: remainingCount,
          },
        ]
      : visibleRows;

  const totalExpense = normalizedRows.reduce(
    (total, row) => total + row.totalAmount,
    0
  );

  const totalExpenseCount = normalizedRows.reduce(
    (total, row) => total + row.count,
    0
  );

  const topCategory = normalizedRows[0] ?? null;
  const entryCountLabel = (count: number) =>
    isGerman
      ? `${count} ${count === 1 ? "Eintrag" : "Einträge"}`
      : `${count} kayıt`;
  const chartHeight = Math.max(250, chartData.length * 52);

  if (normalizedRows.length === 0) {
    return null;
  }

  return (
    <section className="min-w-0 rounded-2xl border border-slate-300 bg-white p-4 shadow-sm transition hover:border-slate-400 sm:p-5">
      <div className="flex min-w-0 flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
        <div className="min-w-0">
          <p className="break-words text-xs font-black tracking-[0.14em] text-[#264253]">
            {isGerman ? "KATEGORIENVERGLEICH" : "KATEGORİ KARŞILAŞTIRMASI"}
          </p>

          <div
            role="heading"
            aria-level={3}
            className="mt-2 break-words text-lg font-black leading-6 text-slate-900 sm:text-xl"
          >
            {isGerman
              ? "Ausgaben nach Kategorien"
              : "Giderlerin Kategori Dağılımı"}
          </div>

          <p className="mt-1 break-words text-sm leading-6 text-slate-500">
            {isGerman
              ? `Gültige Ausgaben im Zeitraum ${monthLabel}`
              : `${monthLabel} dönemindeki geçerli gider hareketleri`}
          </p>
        </div>

        <div className="w-fit max-w-full rounded-full border border-red-300 bg-red-50 px-3 py-1.5 text-xs font-black text-red-700 shadow-sm">
          <span className="break-words tabular-nums">
            {isGerman ? "Gesamt" : "Toplam"}: {formatEuro(totalExpense)}
          </span>
        </div>
      </div>

      <p className="sr-only">
        {isGerman
          ? `Im Zeitraum ${monthLabel}: Ausgaben ${formatEuro(totalExpense)}, Einträge: ${totalExpenseCount}, Kategorien: ${normalizedRows.length}.`
          : `${monthLabel} döneminde toplam ${formatEuro(totalExpense)} gider, ${totalExpenseCount} kayıt ve ${normalizedRows.length} kategori bulunmaktadır.`}
      </p>

      <div
        className="mt-5 min-w-0 w-full rounded-2xl border border-slate-200 bg-slate-50/40 p-2 sm:p-3"
        style={{ height: chartHeight }}
      >
        <ResponsiveContainer width="100%" height="100%" minWidth={0}>
          <BarChart
            data={chartData}
            layout="vertical"
            margin={{ top: 4, right: 12, left: 0, bottom: 4 }}
          >
            <CartesianGrid
              horizontal={false}
              stroke="#cbd5e1"
              strokeDasharray="4 4"
            />

            <XAxis
              type="number"
              axisLine={false}
              tickLine={false}
              tickMargin={8}
              tick={{ fill: "#64748b", fontSize: 10 }}
              tickFormatter={(value) => formatCompactEuro(Number(value))}
            />

            <YAxis
              type="category"
              dataKey="categoryName"
              axisLine={false}
              tickLine={false}
              tickMargin={8}
              width={112}
              tick={{ fill: "#475569", fontSize: 11, fontWeight: 700 }}
              tickFormatter={(value) => truncateCategoryLabel(String(value))}
            />

            <Tooltip
              cursor={{ fill: "rgba(148, 163, 184, 0.08)" }}
              contentStyle={{
                borderRadius: "14px",
                border: "1px solid #cbd5e1",
                backgroundColor: "rgba(255, 255, 255, 0.98)",
                boxShadow: "0 12px 30px rgba(15, 23, 42, 0.10)",
                maxWidth: "280px",
              }}
              labelStyle={{
                color: "#0f172a",
                fontWeight: 800,
                whiteSpace: "normal",
              }}
              formatter={(value, _name, item) => {
                const count = Number(item.payload?.count ?? 0);

                return [
                  `${formatEuro(Number(value ?? 0))} · ${entryCountLabel(count)}`,
                  isGerman ? "Ausgaben" : "Gider",
                ];
              }}
            />

            <Bar
              dataKey="totalAmount"
              name={isGerman ? "Ausgaben" : "Gider"}
              fill="#dc2626"
              radius={[0, 8, 8, 0]}
              maxBarSize={28}
              isAnimationActive={false}
            />
          </BarChart>
        </ResponsiveContainer>
      </div>

      <div className="mt-4 grid min-w-0 gap-3 sm:grid-cols-3">
        <div className="min-w-0 rounded-xl border border-red-300 bg-red-50 p-4 shadow-sm">
          <p className="text-xs font-black tracking-wider text-red-700">
            {isGerman ? "AUSGABEN GESAMT" : "TOPLAM GİDER"}
          </p>
          <p className="mt-2 break-words text-lg font-black tabular-nums text-red-800">
            {formatEuro(totalExpense)}
          </p>
        </div>

        <div className="min-w-0 rounded-xl border border-slate-300 bg-slate-50 p-4 shadow-sm">
          <p className="text-xs font-black tracking-wider text-slate-500">
            {isGerman ? "AUSGABENEINTRÄGE" : "GİDER KAYDI"}
          </p>
          <p className="mt-2 break-words text-lg font-black tabular-nums text-slate-900">
            {totalExpenseCount}
          </p>
          <p className="mt-1 text-xs font-semibold text-slate-500">
            {normalizedRows.length}{" "}
            {isGerman
              ? normalizedRows.length === 1
                ? "Kategorie"
                : "Kategorien"
              : "kategori"}
          </p>
        </div>

        <div className="min-w-0 rounded-xl border border-amber-300 bg-amber-50 p-4 shadow-sm">
          <p className="text-xs font-black tracking-wider text-amber-700">
            {isGerman ? "HÖCHSTE KATEGORIE" : "EN YÜKSEK KATEGORİ"}
          </p>
          <p className="mt-2 break-words text-lg font-black leading-6 text-amber-900">
            {topCategory?.categoryName ?? "—"}
          </p>

          {topCategory && (
            <p className="mt-1 break-words text-xs font-semibold tabular-nums text-amber-700">
              {formatEuro(topCategory.totalAmount)} ·{" "}
              {entryCountLabel(topCategory.count)}
            </p>
          )}
        </div>
      </div>

      {remainingRows.length > 0 && (
        <p className="mt-4 break-words text-xs leading-5 text-slate-500">
          {isGerman
            ? `Das Diagramm zeigt die sieben höchsten Kategorien einzeln. Weitere Kategorien (${remainingRows.length}) sind unter „Weitere Kategorien“ zusammengefasst. Im detaillierten Kategorienbereich werden alle Einträge einzeln angezeigt.`
            : `Grafikte en yüksek yedi kategori ayrı gösterilir. Kalan ${remainingRows.length} kategori “Diğer kategoriler” altında birleştirilmiştir. Ayrıntılı kategori bölümünde tüm kayıtlar ayrı ayrı gösterilir.`}
        </p>
      )}
    </section>
  );
}
