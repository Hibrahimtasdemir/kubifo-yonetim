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
    <div className="rounded-2xl border border-slate-200 bg-white p-5">
      <div>
        <p className="text-xs font-black tracking-[0.16em] text-slate-400">
          {t("eyebrow")}
        </p>

        <h3 className="mt-2 text-xl font-black text-slate-900">
          {t("title")}
        </h3>

        <p className="mt-1 text-sm text-slate-500">
          {t("description", {
            month: monthLabel,
          })}
        </p>
      </div>

      {totalStudentCount > 0 ? (
        <>
          <div className="relative mt-5 h-[260px] w-full">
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
                      t("studentCount", {
                        count: numericValue,
                      }),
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
                  innerRadius={70}
                  outerRadius={104}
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
              <p className="text-4xl font-black text-slate-900">
                {totalStudentCount}
              </p>

              <p className="mt-1 text-xs font-bold uppercase tracking-widest text-slate-400">
                {t("student")}
              </p>
            </div>
          </div>

          <div className="mt-2 grid gap-3 sm:grid-cols-3">
            {chartData.map((item) => (
              <div
                key={item.name}
                className="rounded-xl bg-slate-50 p-3"
                title={
                  item.description
                }
              >
                <div className="flex items-center gap-2">
                  <span
                    aria-hidden="true"
                    className="h-2.5 w-2.5 shrink-0 rounded-full"
                    style={{
                      backgroundColor:
                        item.color,
                    }}
                  />

                  <p className="text-sm font-black text-slate-800">
                    {item.name}
                  </p>
                </div>

                <p className="mt-2 text-2xl font-black text-slate-900">
                  {item.value}
                </p>

                <p className="mt-1 text-xs font-semibold text-slate-500">
                  {new Intl.NumberFormat(
                    locale,
                    {
                      style: "percent",
                      maximumFractionDigits: 0,
                    }
                  ).format(
                    calculatePercentage(
                      item.value,
                      totalStudentCount
                    ) / 100
                  )}
                </p>
              </div>
            ))}
          </div>
        </>
      ) : (
        <div className="mt-6 flex min-h-[280px] flex-col items-center justify-center rounded-2xl border border-dashed border-slate-200 bg-slate-50 p-8 text-center">
          <div className="h-24 w-24 rounded-full border-[18px] border-slate-200" />

          <p className="mt-5 font-bold text-slate-700">
            {t("empty.title")}
          </p>

          <p className="mt-1 max-w-sm text-sm text-slate-500">
            {t("empty.description")}
          </p>
        </div>
      )}
    </div>
  );
}
