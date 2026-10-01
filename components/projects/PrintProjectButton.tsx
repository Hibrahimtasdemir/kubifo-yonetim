"use client";

type Props = {
  label: string;
};

export default function PrintProjectButton({ label }: Props) {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className="inline-flex min-h-11 w-full items-center justify-center rounded-xl bg-[#264253] px-5 py-3 text-sm font-bold text-white transition hover:bg-[#1b3140] sm:w-auto print:hidden"
    >
      {label}
    </button>
  );
}