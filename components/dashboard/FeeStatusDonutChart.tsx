"use client";

import {
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
} from "recharts";
import {
  useLocale,
  useTranslations,
} from "next-intl";

type FeeStatusDonutChartProps = {
  completedCount: number;
  partialCount: number;
  unpaidCount: number;
  monthLabel: string;
};

function calculatePercentage(
  value: number,
  total: number
) {
  if (total <= 0) {
    return 0;
  }

  return Math.round(
    (value / total) * 100
  );
}

function getNumberLocale(locale: string) {
  return locale === "de"
    ? "de-DE"
    : "tr-TR";
}

function formatPercentage(
  value: number,
  total: number,
  locale: string
) {
  const percentage =
    calculatePercentage(value, total);

  return new Intl.NumberFormat(locale, {
    style: "percent",
    maximumFractionDigits: 0,
  }).format(percentage / 100);
}

export default function FeeStatusDonutChart({
  completedCount,
  partialCount,
  unpaidCount,
  monthLabel,
}: FeeStatusDonutChartProps) {
  const locale = useLocale();
  const t = useTranslations(
    "Dashboard.feeChart"
  );

  const numberLocale =
    getNumberLocale(locale);

  const chartData = [
    {
      name: t("items.paid.name"),
      value: completedCount,
      color: "#059669",
      description: t(
        "items.paid.description"
      ),
    },
    {
      name: t("items.partial.name"),
      value: partialCount,
      color: "#d97706",
      description: t(
        "items.partial.description"
      ),
    },
    {
      name: t("items.open.name"),
      value: unpaidCount,
      color: "#dc2626",
      description: t(
        "items.open.description"
      ),
    },
  ];

  const totalStudentCount =
    completedCount +
    partialCount +
    unpaidCount;

  return (
    <div
      className="min-w-0 overflow-hidden rounded-2xl border border-slate-200 bg-white p-4 sm:p-5"
      aria-label={`${t("title")}: ${monthLabel}`}
    >
      <div className="min-w-0">
        <p className="text-xs font-black tracking-[0.14em] text-slate-400">
          {t("eyebrow")}
        </p>

        <h3 className="mt-2 break-words text-lg font-black tracking-tight text-slate-950">
          {t("title")}
        </h3>

        <p className="mt-1 break-words text-sm leading-6 text-slate-500">
          {t("description", {
            month: monthLabel,
          })}
        </p>
      </div>

      {totalStudentCount > 0 ? (
        <>
          <div
            className="relative mt-3 h-[210px] w-full min-w-0 sm:h-[225px]"
            aria-hidden="true"
          >
            <ResponsiveContainer
              width="100%"
              height="100%"
            >
              <PieChart>
                <Tooltip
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
                  formatter={(
                    value,
                    name
                  ) => {
                    const numericValue =
                      Number(value ?? 0);

                    return [
                      `${t("studentCount", {
                        count: numericValue,
                      })} · ${formatPercentage(
                        numericValue,
                        totalStudentCount,
                        numberLocale
                      )}`,
                      String(name),
                    ];
                  }}
                />

                <Pie
                  data={chartData}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius="58%"
                  outerRadius="82%"
                  paddingAngle={3}
                  stroke="transparent"
                  isAnimationActive={false}
                >
                  {chartData.map((item) => (
                    <Cell
                      key={item.name}
                      fill={item.color}
                    />
                  ))}
                </Pie>
              </PieChart>
            </ResponsiveContainer>

            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
              <p className="text-3xl font-black tabular-nums text-slate-950 sm:text-4xl">
                {totalStudentCount}
              </p>

              <p className="mt-1 text-[11px] font-black uppercase tracking-[0.16em] text-slate-400">
                {t("student")}
              </p>
            </div>
          </div>

          <div className="mt-1 grid min-w-0 gap-2 sm:grid-cols-3">
            {chartData.map((item) => (
              <div
                key={item.name}
                className="min-w-0 rounded-xl bg-slate-50 p-3"
                title={
                  item.description
                }
              >
                <div className="flex min-w-0 items-center gap-2">
                  <span
                    aria-hidden="true"
                    className="h-2.5 w-2.5 shrink-0 rounded-full"
                    style={{
                      backgroundColor:
                        item.color,
                    }}
                  />

                  <p className="min-w-0 break-words text-sm font-black leading-5 text-slate-800">
                    {item.name}
                  </p>
                </div>

                <div className="mt-2 flex items-end justify-between gap-3">
                  <p className="text-2xl font-black tabular-nums text-slate-950">
                    {item.value}
                  </p>

                  <p className="shrink-0 text-xs font-black tabular-nums text-slate-500">
                    {formatPercentage(
                      item.value,
                      totalStudentCount,
                      numberLocale
                    )}
                  </p>
                </div>

                <p className="sr-only">
                  {item.description}
                </p>
              </div>
            ))}
          </div>
        </>
      ) : (
        <div className="mt-5 flex min-h-[230px] flex-col items-center justify-center rounded-2xl border border-dashed border-slate-200 bg-slate-50 p-6 text-center">
          <div
            aria-hidden="true"
            className="h-20 w-20 rounded-full border-[14px] border-slate-200"
          />

          <p className="mt-4 font-bold text-slate-700">
            {t("empty.title")}
          </p>

          <p className="mt-1 max-w-sm text-sm leading-6 text-slate-500">
            {t("empty.description")}
          </p>
        </div>
      )}
    </div>
  );
}