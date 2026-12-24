"use client";

import { useLocale, useTranslations } from "next-intl";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { formatEuro } from "@/lib/format/euro";

type FinanceOverviewChartProps = {
  income: number;
  expense: number;
  net: number;
  monthLabel: string;
};

type SupportedLocale = "tr" | "de";

const labelsByLocale = {
  tr: {
    title: "Gelir ve Gider Grafiği",
    descriptionSuffix:
      "döneminde kaydedilen gerçek hareketler",
    positiveNet: "Pozitif Net",
    negativeNet: "Negatif Net",
    balancedNet: "Dengede",
    income: "Gelir",
    expense: "Gider",
    net: "Net",
    emptyTitle: "Bu ay hareket yok",
    emptyDescription:
      "Gelir veya gider kaydedildiğinde grafik burada görünür.",
  },
  de: {
    title: "Einnahmen- und Ausgabendiagramm",
    descriptionSuffix:
      "erfasste tatsächliche Finanzbewegungen",
    positiveNet: "Positiver Saldo",
    negativeNet: "Negativer Saldo",
    balancedNet: "Ausgeglichen",
    income: "Einnahmen",
    expense: "Ausgaben",
    net: "Saldo",
    emptyTitle: "Keine Bewegungen in diesem Monat",
    emptyDescription:
      "Sobald Einnahmen oder Ausgaben erfasst sind, erscheint hier das Diagramm.",
  },
} satisfies Record<
  SupportedLocale,
  Record<string, string>
>;

function getSupportedLocale(
  locale: string
): SupportedLocale {
  return locale === "de" ? "de" : "tr";
}

function formatCompactEuro(value: number) {
  return new Intl.NumberFormat("de-DE", {
    style: "currency",
    currency: "EUR",
    notation: "compact",
    maximumFractionDigits: 1,
  }).format(value);
}

function getNetStatusLabel(
  net: number,
  labels: (typeof labelsByLocale)[SupportedLocale]
) {
  if (net > 0) {
    return labels.positiveNet;
  }

  if (net < 0) {
    return labels.negativeNet;
  }

  return labels.balancedNet;
}

export default function FinanceOverviewChart({
  income,
  expense,
  net,
  monthLabel,
}: FinanceOverviewChartProps) {
  const locale = getSupportedLocale(
    useLocale()
  );

  const auditT = useTranslations("FinalI18nAudit9.financeChart");

  const labels = {
    ...labelsByLocale[locale],
    eyebrow: auditT("eyebrow"),
  };

  const chartData = [
    {
      name: labels.income,
      amount: income,
      color: "#059669",
    },
    {
      name: labels.expense,
      amount: expense,
      color: "#dc2626",
    },
    {
      name: labels.net,
      amount: net,
      color:
        net >= 0
          ? "#264253"
          : "#d97706",
    },
  ];

  const hasMovement = income !== 0 || expense !== 0;

  const netStatusLabel =
    getNetStatusLabel(net, labels);

  return (
    <div
      className="min-w-0 overflow-hidden rounded-2xl border border-slate-200 bg-white p-4 sm:p-5"
      aria-label={`${labels.title}: ${monthLabel}`}
    >
      <div className="flex min-w-0 flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <p className="text-xs font-black tracking-[0.14em] text-slate-500">
            {labels.eyebrow}
          </p>

          <h3 className="mt-2 break-words text-lg font-black tracking-tight text-slate-950">
            {labels.title}
          </h3>

          <p className="mt-1 break-words text-sm leading-6 text-slate-500">
            {monthLabel}{" "}
            {labels.descriptionSuffix}
          </p>
        </div>

        <div
          className={`w-fit shrink-0 rounded-full border px-3 py-1 text-xs font-black ${
            net > 0
              ? "border-emerald-200 bg-emerald-50 text-emerald-700"
              : net < 0
                ? "border-amber-200 bg-amber-50 text-amber-700"
                : "border-slate-200 bg-slate-50 text-slate-700"
          }`}
        >
          {netStatusLabel}
        </div>
      </div>

      {hasMovement ? (
        <div
          className="mt-4 h-[230px] w-full min-w-0 sm:h-[250px]"
          aria-hidden="true"
        >
          <ResponsiveContainer
            width="100%"
            height="100%"
          >
            <BarChart
              data={chartData}
              margin={{
                top: 8,
                right: 4,
                left: -12,
                bottom: 0,
              }}
            >
              <CartesianGrid
                vertical={false}
                strokeDasharray="4 4"
                stroke="#e2e8f0"
              />

              <ReferenceLine
                y={0}
                stroke="#cbd5e1"
                strokeWidth={1}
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
                width={72}
                tick={{
                  fill: "#64748b",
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
                    "rgba(148, 163, 184, 0.10)",
                }}
                contentStyle={{
                  borderRadius: "14px",
                  border:
                    "1px solid #e2e8f0",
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
                  formatEuro(
                    Number(value ?? 0)
                  ),
                  monthLabel,
                ]}
              />

              <Bar
                dataKey="amount"
                radius={[8, 8, 3, 3]}
                maxBarSize={72}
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
      ) : (
        <div className="mt-4 rounded-2xl border border-dashed border-slate-300 bg-slate-50 px-4 py-8 text-center">
          <p className="font-black text-slate-800">
            {labels.emptyTitle}
          </p>
          <p className="mt-1 text-sm leading-6 text-slate-500">
            {labels.emptyDescription}
          </p>
        </div>
      )}

      <div className="mt-2 grid min-w-0 gap-2 sm:grid-cols-3">
        {chartData.map((item) => (
          <div
            key={item.name}
            className="flex min-w-0 items-center gap-2.5 rounded-xl bg-slate-50 px-3 py-2.5"
          >
            <span
              aria-hidden="true"
              className="h-2.5 w-2.5 shrink-0 rounded-full"
              style={{
                backgroundColor: item.color,
              }}
            />

            <div className="min-w-0">
              <p className="text-[11px] font-bold text-slate-500">
                {item.name}
              </p>

              <p
                className={`break-words text-sm font-black tabular-nums ${
                  item.name === labels.net &&
                  item.amount < 0
                    ? "text-amber-700"
                    : "text-slate-900"
                }`}
              >
                {formatEuro(
                  item.amount
                )}
              </p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}