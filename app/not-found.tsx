import Link from "next/link";
import { getTranslations } from "next-intl/server";

export default async function NotFound() {
  const t = await getTranslations("FinalI18nAudit8.notFound");

  return (
    <main className="flex min-h-[60vh] items-center bg-transparent p-4 text-slate-900 sm:p-6 md:p-8">
      <section className="mx-auto w-full max-w-2xl rounded-3xl border border-slate-300 bg-white p-6 shadow-xl shadow-slate-950/5 sm:p-10">
        <p className="text-xs font-black tracking-[0.16em] text-[#264253]">
          404 · {t("eyebrow")}
        </p>

        <h1 className="mt-3 text-3xl font-black tracking-tight text-slate-950 sm:text-4xl">
          {t("title")}
        </h1>

        <p className="mt-4 text-sm leading-7 text-slate-600 sm:text-base">
          {t("description")}
        </p>

        <Link
          href="/dashboard"
          className="mt-8 inline-flex min-h-11 items-center justify-center rounded-xl bg-[#264253] px-5 py-3 text-sm font-black text-white transition hover:bg-[#1d3542] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#264253]/20"
        >
          {t("dashboard")}
        </Link>
      </section>
    </main>
  );
}
