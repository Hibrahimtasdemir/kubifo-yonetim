"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { useEffect } from "react";

type RouteErrorProps = {
  error: Error & { digest?: string };
  reset: () => void;
};

export default function RouteError({ error, reset }: RouteErrorProps) {
  const t = useTranslations("FinalI18nAudit8");

  useEffect(() => {
    console.error("[KUBIFO route error]", error);
  }, [error]);

  return (
    <main className="flex min-h-[60vh] items-center bg-transparent p-4 text-slate-900 sm:p-6 md:p-8">
      <div className="mx-auto w-full max-w-2xl">
        <section
          role="alert"
          className="rounded-3xl border border-red-200 bg-white p-6 shadow-xl shadow-red-950/5 sm:p-10"
        >
          <p className="text-xs font-black tracking-[0.16em] text-red-700">
            {t("error.eyebrow")}
          </p>

          <h1 className="mt-3 text-3xl font-black tracking-tight text-slate-950 sm:text-4xl">
            {t("error.title")}
          </h1>

          <p className="mt-4 text-sm leading-7 text-slate-600 sm:text-base">
            {t("error.description")}
          </p>

          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <button
              type="button"
              onClick={() => reset()}
              className="inline-flex min-h-11 items-center justify-center rounded-xl bg-[#264253] px-5 py-3 text-sm font-black text-white transition hover:bg-[#1d3542] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#264253]/20"
            >
              {t("error.retry")}
            </button>

            <Link
              href="/dashboard"
              className="inline-flex min-h-11 items-center justify-center rounded-xl border border-slate-300 bg-white px-5 py-3 text-sm font-black text-slate-700 transition hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#264253]/15"
            >
              {t("error.dashboard")}
            </Link>
          </div>
        </section>
      </div>
    </main>
  );
}
