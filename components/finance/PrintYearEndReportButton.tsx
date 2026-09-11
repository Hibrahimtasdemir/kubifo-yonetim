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
      className="inline-flex min-h-11 items-center justify-center rounded-xl border border-[#264253]/30 bg-[#edf4f7] px-5 py-3 text-center text-sm font-black text-[#264253] shadow-sm transition hover:border-[#264253]/45 hover:bg-[#dfecef] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#264253]/15 print:hidden"
    >
      {label}
    </button>
  );
}
