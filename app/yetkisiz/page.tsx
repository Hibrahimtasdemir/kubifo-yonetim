import Link from "next/link";
import { getLocale } from "next-intl/server";
import SignOutButton from "@/components/SignOutButton";

export default async function UnauthorizedPage() {
  const locale = await getLocale();
  const isGerman = locale === "de";

  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-gradient-to-br from-slate-50 via-white to-red-50/40 p-5 sm:p-6">
      <div
        aria-hidden="true"
        className="absolute -right-24 -top-24 h-72 w-72 rounded-full bg-red-300/10 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="absolute -bottom-24 -left-24 h-72 w-72 rounded-full bg-[#264253]/8 blur-3xl"
      />

      <section className="relative w-full max-w-2xl overflow-hidden rounded-[2rem] border border-slate-300 bg-white/95 p-6 text-center shadow-[0_28px_80px_-48px_rgba(15,23,42,0.5)] ring-1 ring-white/80 backdrop-blur sm:p-8 md:p-10">
        <div className="mx-auto grid h-16 w-16 place-items-center rounded-2xl border border-red-200 bg-red-50 text-red-700 shadow-sm">
          <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            className="h-8 w-8"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z" />
            <path d="m9 9 6 6" />
            <path d="m15 9-6 6" />
          </svg>
        </div>

        <p className="mt-5 text-xs font-black tracking-[0.18em] text-red-700">
          {isGerman ? "ZUGRIFF EINGESCHRÄNKT" : "ERİŞİM KISITLI"}
        </p>

        <h1 className="mt-3 text-3xl font-black tracking-[-0.025em] text-slate-950 sm:text-4xl">
          {isGerman
            ? "Für diesen Bereich fehlt dir die Berechtigung"
            : "Bu alana erişim yetkin yok"}
        </h1>

        <p className="mx-auto mt-4 max-w-xl text-sm leading-7 text-slate-600 sm:text-base">
          {isGerman
            ? "Deine aktuelle Benutzerrolle erlaubt den Zugriff auf diese Seite nicht. Wenn du diesen Bereich für deine Aufgabe benötigst, wende dich an die KUBIFO-Administration."
            : "Mevcut kullanıcı rolün bu sayfaya erişim izni vermiyor. Bu alanı görevin için kullanman gerekiyorsa KUBIFO yöneticisine haber ver."}
        </p>

        <div className="mt-8 grid gap-3 text-left sm:grid-cols-2">
          <article className="rounded-2xl border border-slate-300 bg-slate-50/80 p-5">
            <div className="flex items-start gap-3">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-[#edf4f7] text-[#264253]">
                <svg
                  aria-hidden="true"
                  viewBox="0 0 24 24"
                  className="h-5 w-5"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M3 11.5 12 4l9 7.5" />
                  <path d="M5 10v10h14V10" />
                  <path d="M9 20v-6h6v6" />
                </svg>
              </span>
              <div>
                <h2 className="font-black text-slate-900">
                  {isGerman ? "Zurück zum Arbeitsbereich" : "Çalışma alanına dön"}
                </h2>
                <p className="mt-1 text-sm leading-6 text-slate-600">
                  {isGerman
                    ? "Gehe zurück zum Dashboard und nutze die Bereiche, die deiner Rolle freigegeben sind."
                    : "Dashboard’a dönerek rolüne açık olan modüllerden çalışmaya devam edebilirsin."}
                </p>
              </div>
            </div>
          </article>

          <article className="rounded-2xl border border-red-200 bg-red-50/70 p-5">
            <div className="flex items-start gap-3">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-white text-red-700 shadow-sm">
                <svg
                  aria-hidden="true"
                  viewBox="0 0 24 24"
                  className="h-5 w-5"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <circle cx="12" cy="12" r="9" />
                  <path d="M12 8v4" />
                  <path d="M12 16h.01" />
                </svg>
              </span>
              <div>
                <h2 className="font-black text-red-900">
                  {isGerman ? "Berechtigung fehlt?" : "Yetki eksik mi?"}
                </h2>
                <p className="mt-1 text-sm leading-6 text-red-800">
                  {isGerman
                    ? "Wenn der Zugriff fachlich erforderlich ist, muss eine berechtigte Person deine Rolle oder Rechte prüfen."
                    : "Bu erişim görevin için gerçekten gerekliyse yetkili bir kullanıcının rol ve izinlerini kontrol etmesi gerekir."}
                </p>
              </div>
            </div>
          </article>
        </div>

        <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
          <Link
            href="/"
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-[#264253]/20 bg-[#edf4f7] px-5 py-3 text-sm font-black text-[#264253] transition hover:bg-[#dfecef]"
          >
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              className="h-4 w-4"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="m15 18-6-6 6-6" />
            </svg>
            {isGerman ? "Zum Dashboard" : "Dashboard’a Dön"}
          </Link>

          <SignOutButton />
        </div>
      </section>
    </main>
  );
}
