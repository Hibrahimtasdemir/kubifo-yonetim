import { getTranslations } from "next-intl/server";

export default async function Loading() {
  const t = await getTranslations("FinalI18nAudit8");

  return (
    <main
      aria-busy="true"
      aria-live="polite"
      className="min-h-[60vh] bg-transparent p-4 text-slate-900 sm:p-6 md:p-8"
    >
      <div className="mx-auto max-w-[1320px]">
        <section className="overflow-hidden rounded-3xl border border-slate-300 bg-white p-6 shadow-sm sm:p-8">
          <p className="text-xs font-black tracking-[0.16em] text-[#264253]">
            {t("loading.eyebrow")}
          </p>

          <div className="mt-5 space-y-3" aria-hidden="true">
            <div className="h-8 w-56 animate-pulse rounded-xl bg-slate-200" />
            <div className="h-4 max-w-xl animate-pulse rounded-lg bg-slate-100" />
            <div className="h-4 max-w-md animate-pulse rounded-lg bg-slate-100" />
          </div>

          <p className="sr-only">{t("loading.label")}</p>
        </section>
      </div>
    </main>
  );
}
