"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";

type ReportTone =
  | "slate"
  | "emerald"
  | "red"
  | "amber"
  | "violet"
  | "blue";

type CollapsibleReportBlockProps = {
  eyebrow: string;
  title: ReactNode;
  description?: ReactNode;
  summaryValue?: ReactNode;
  summaryLabel?: string;
  tone?: ReportTone;
  defaultOpen?: boolean;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
};

const STUDENT_REPORT_PAGE_SIZE = 6;

const toneClasses: Record<
  ReportTone,
  {
    eyebrow: string;
    badge: string;
    icon: string;
    accent: string;
  }
> = {
  slate: {
    eyebrow: "text-slate-600",
    badge: "border-slate-300 bg-slate-100 text-slate-700",
    icon: "border border-slate-300 bg-slate-100 text-slate-700",
    accent: "bg-slate-400",
  },
  emerald: {
    eyebrow: "text-emerald-700",
    badge: "border-emerald-300 bg-emerald-50 text-emerald-700",
    icon: "border border-emerald-300 bg-emerald-50 text-emerald-700",
    accent: "bg-emerald-500",
  },
  red: {
    eyebrow: "text-red-700",
    badge: "border-red-300 bg-red-50 text-red-700",
    icon: "border border-red-300 bg-red-50 text-red-700",
    accent: "bg-red-500",
  },
  amber: {
    eyebrow: "text-amber-700",
    badge: "border-amber-300 bg-amber-50 text-amber-700",
    icon: "border border-amber-300 bg-amber-50 text-amber-700",
    accent: "bg-amber-500",
  },
  violet: {
    eyebrow: "text-violet-700",
    badge: "border-violet-300 bg-violet-50 text-violet-700",
    icon: "border border-violet-300 bg-violet-50 text-violet-700",
    accent: "bg-violet-500",
  },
  blue: {
    eyebrow: "text-blue-700",
    badge: "border-blue-300 bg-blue-50 text-blue-700",
    icon: "border border-blue-300 bg-blue-50 text-blue-700",
    accent: "bg-blue-500",
  },
};

function isStudentCountSummary(
  summaryValue: ReactNode,
  summaryLabel: string | undefined
) {
  if (typeof summaryValue !== "number" || !summaryLabel) {
    return false;
  }

  const normalizedLabel = summaryLabel.toLocaleLowerCase("tr-TR");

  return (
    normalizedLabel.includes("öğrenci") ||
    normalizedLabel.includes("schüler")
  );
}

export default function CollapsibleReportBlock({
  eyebrow,
  title,
  description,
  summaryValue,
  summaryLabel,
  tone = "slate",
  defaultOpen = false,
  actions,
  children,
  className = "",
}: CollapsibleReportBlockProps) {
  const classes = toneClasses[tone];
  const t = useTranslations("FinalI18nAudit6");
  const [isOpen, setIsOpen] = useState(defaultOpen);
  const [currentPage, setCurrentPage] = useState(1);
  const contentRef = useRef<HTMLDivElement>(null);

  const hasStudentPagination = isStudentCountSummary(
    summaryValue,
    summaryLabel
  );

  const studentCount =
    hasStudentPagination && typeof summaryValue === "number"
      ? summaryValue
      : 0;

  const totalPages = Math.max(
    1,
    Math.ceil(studentCount / STUDENT_REPORT_PAGE_SIZE)
  );

  // State'i effect içinde senkron olarak resetlemek yerine görünür sayfayı
  // mevcut toplam sayfa sayısına göre türetiyoruz. Böylece veri azalırsa
  // pagination güvenli şekilde son geçerli sayfaya düşer ve ek render oluşmaz.
  const visiblePage = Math.min(currentPage, totalPages);

  const firstVisibleStudent =
    studentCount > 0
      ? (visiblePage - 1) * STUDENT_REPORT_PAGE_SIZE + 1
      : 0;

  const lastVisibleStudent = Math.min(
    visiblePage * STUDENT_REPORT_PAGE_SIZE,
    studentCount
  );

  useEffect(() => {
    if (!hasStudentPagination) {
      return;
    }

    const content = contentRef.current;

    if (!content) {
      return;
    }

    const studentCards = Array.from(
      content.querySelectorAll<HTMLElement>("article")
    );

    const startIndex =
      (visiblePage - 1) * STUDENT_REPORT_PAGE_SIZE;
    const endIndex = startIndex + STUDENT_REPORT_PAGE_SIZE;

    studentCards.forEach((card, index) => {
      card.hidden = index < startIndex || index >= endIndex;
    });
  }, [children, hasStudentPagination, studentCount, visiblePage]);

  function changePage(page: number) {
    const nextPage = Math.min(Math.max(page, 1), totalPages);
    setCurrentPage(nextPage);
  }

  return (
    <details
      open={isOpen}
      onToggle={(event) => setIsOpen(event.currentTarget.open)}
      className={`group relative min-w-0 overflow-hidden rounded-2xl border border-slate-300 bg-white shadow-sm transition hover:border-slate-400 ${className}`}
    >
      <span
        aria-hidden="true"
        className={`absolute inset-x-0 top-0 h-1 ${classes.accent}`}
      />

      <summary className="grid cursor-pointer list-none gap-4 p-4 pt-5 outline-none transition hover:bg-slate-50/70 focus-visible:ring-4 focus-visible:ring-inset focus-visible:ring-[#264253]/10 sm:p-5 sm:pt-6 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-start [&::-webkit-details-marker]:hidden">
        <div className="min-w-0">
          <p
            className={`break-words text-xs font-black tracking-[0.14em] sm:text-sm ${classes.eyebrow}`}
          >
            {eyebrow}
          </p>

          <div
            role="heading"
            aria-level={2}
            className="mt-2 min-w-0 break-words text-xl font-black leading-tight tracking-tight text-slate-950 sm:text-2xl"
          >
            {title}
          </div>

          {description && (
            <div className="mt-2 max-w-4xl break-words text-sm leading-6 text-slate-500">
              {description}
            </div>
          )}
        </div>

        <div className="flex min-w-0 items-center justify-between gap-3 lg:justify-end">
          {summaryValue !== undefined && (
            <div
              className={`min-w-0 max-w-full rounded-xl border px-3 py-2 shadow-sm sm:px-4 ${classes.badge}`}
            >
              {hasStudentPagination ? (
                <p className="flex min-h-7 items-center justify-center gap-2 whitespace-nowrap text-center text-sm font-black tabular-nums sm:text-base">
                  <span className="text-lg sm:text-xl">{summaryValue}</span>
                  <span>{summaryLabel}</span>
                </p>
              ) : (
                <>
                  <p className="break-words text-left text-base font-black leading-5 tabular-nums sm:text-lg lg:text-right">
                    {summaryValue}
                  </p>

                  {summaryLabel && (
                    <p className="mt-1 break-words text-left text-[11px] font-bold uppercase tracking-[0.1em] opacity-75 sm:text-[11px] lg:text-right">
                      {summaryLabel}
                    </p>
                  )}
                </>
              )}
            </div>
          )}

          <span
            aria-hidden="true"
            className={`grid h-10 w-10 shrink-0 place-items-center rounded-full text-xl font-black shadow-sm transition duration-200 group-open:rotate-45 motion-reduce:transition-none ${classes.icon}`}
          >
            +
          </span>
        </div>
      </summary>

      <div className="min-w-0 border-t border-slate-300 p-4 sm:p-5">
        {actions && (
          <div className="mb-4 flex min-w-0 flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center sm:justify-end [&>*]:w-full sm:[&>*]:w-auto">
            {actions}
          </div>
        )}

        <div ref={contentRef} className="min-w-0">
          {children}
        </div>

        {hasStudentPagination && totalPages > 1 && (
          <nav
            aria-label={t("report.paginationLabel")}
            className="mt-5 flex flex-col gap-3 rounded-2xl border border-slate-300 bg-slate-50 p-4 sm:flex-row sm:items-center sm:justify-between"
          >
            <div>
              <p className="text-sm font-black text-slate-700">
                {t("report.pageOf", { page: visiblePage, total: totalPages })}
              </p>
              <p className="mt-1 text-xs font-semibold text-slate-500">
                {t("report.recordsRange", {
                  count: studentCount,
                  start: firstVisibleStudent,
                  end: lastVisibleStudent,
                })}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => changePage(visiblePage - 1)}
                disabled={visiblePage === 1}
                className="inline-flex min-h-10 items-center justify-center rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-bold text-slate-700 transition hover:border-slate-400 hover:bg-slate-100 disabled:cursor-not-allowed disabled:border-slate-200 disabled:bg-slate-100 disabled:text-slate-500 disabled:hover:bg-slate-100"
              >
                {t("report.previous")}
              </button>

              {Array.from({ length: totalPages }, (_, index) => index + 1).map(
                (pageNumber) => (
                  <button
                    key={pageNumber}
                    type="button"
                    onClick={() => changePage(pageNumber)}
                    aria-current={
                      pageNumber === visiblePage ? "page" : undefined
                    }
                    className={`inline-flex h-10 min-w-10 items-center justify-center rounded-xl border px-3 text-sm font-black transition ${
                      pageNumber === visiblePage
                        ? "border-[#264253] bg-[#264253] text-white shadow-sm"
                        : "border-slate-300 bg-white text-slate-700 hover:border-slate-400 hover:bg-slate-100"
                    }`}
                  >
                    {pageNumber}
                  </button>
                )
              )}

              <button
                type="button"
                onClick={() => changePage(visiblePage + 1)}
                disabled={visiblePage === totalPages}
                className="inline-flex min-h-10 items-center justify-center rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-bold text-slate-700 transition hover:border-slate-400 hover:bg-slate-100 disabled:cursor-not-allowed disabled:border-slate-200 disabled:bg-slate-100 disabled:text-slate-500 disabled:hover:bg-slate-100"
              >
                {t("report.next")}
              </button>
            </div>
          </nav>
        )}
      </div>
    </details>
  );
}
