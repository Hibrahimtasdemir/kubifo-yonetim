"use client";

type PrintYearEndReportButtonProps = {
  label: string;
};

export default function PrintYearEndReportButton({
  label,
}: PrintYearEndReportButtonProps) {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className="inline-flex min-h-11 items-center justify-center rounded-xl border border-violet-200 bg-violet-50 px-5 py-3 text-center text-sm font-bold text-violet-700 transition hover:bg-violet-100 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-violet-500/20 print:hidden"
    >
      {label}
    </button>
  );
}

