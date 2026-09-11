import { getLocale } from "next-intl/server";
import SignOutButton from "@/components/SignOutButton";

export default async function PendingAccessPage() {
  const locale = await getLocale();
  const isGerman = locale === "de";

  const steps = isGerman
    ? [
        {
          title: "Konto erstellt",
          description: "Dein Benutzerkonto ist vorhanden und wartet auf die interne Freigabe.",
        },
        {
          title: "Rolle wird zugewiesen",
          description: "Eine berechtigte Person legt Rolle und Zugriffsrechte fest.",
        },
        {
          title: "Zugriff wird freigeschaltet",
          description: "Nach der Freigabe kannst du dich mit deinem Konto direkt anmelden.",
        },
      ]
    : [
        {
          title: "Hesap oluşturuldu",
          description: "Kullanıcı hesabın hazır ve kurum içi yetki onayını bekliyor.",
        },
        {
          title: "Rol atanacak",
          description: "Yetkili bir kullanıcı rolünü ve erişim izinlerini tanımlayacak.",
        },
        {
          title: "Erişim açılacak",
          description: "Onay tamamlandığında hesabınla doğrudan sisteme giriş yapabileceksin.",
        },
      ];

  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-gradient-to-br from-slate-50 via-white to-[#edf4f7] p-5 sm:p-6">
      <div
        aria-hidden="true"
        className="absolute -right-24 -top-24 h-72 w-72 rounded-full bg-[#264253]/8 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="absolute -bottom-24 -left-24 h-72 w-72 rounded-full bg-amber-300/15 blur-3xl"
      />

      <section className="relative w-full max-w-2xl overflow-hidden rounded-[2rem] border border-slate-300 bg-white/95 p-6 text-center shadow-[0_28px_80px_-48px_rgba(15,23,42,0.5)] ring-1 ring-white/80 backdrop-blur sm:p-8 md:p-10">
        <div className="mx-auto grid h-16 w-16 place-items-center rounded-2xl border border-amber-200 bg-amber-50 text-amber-700 shadow-sm">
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
            <circle cx="12" cy="12" r="9" />
            <path d="M12 7v5l3 2" />
          </svg>
        </div>

        <p className="mt-5 text-xs font-black tracking-[0.18em] text-[#264253]">
          KUBIFO YÖNETİM
        </p>

        <h1 className="mt-3 text-3xl font-black tracking-[-0.025em] text-slate-950 sm:text-4xl">
          {isGerman ? "Freigabe steht noch aus" : "Yetki onayı bekleniyor"}
        </h1>

        <p className="mx-auto mt-4 max-w-xl text-sm leading-7 text-slate-600 sm:text-base">
          {isGerman
            ? "Dein Konto wurde erfolgreich erstellt. Für den Zugriff auf die Anwendung müssen Rolle und Berechtigungen noch intern freigegeben werden."
            : "Hesabın başarıyla oluşturuldu. Uygulamaya erişebilmen için rol ve yetkilerinin kurum içinde tanımlanması gerekiyor."}
        </p>

        <div className="mt-8 grid gap-3 text-left sm:grid-cols-3">
          {steps.map((step, index) => (
            <article
              key={step.title}
              className="rounded-2xl border border-slate-300 bg-slate-50/80 p-4"
            >
              <div className="flex items-center gap-3">
                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-[#edf4f7] text-sm font-black text-[#264253]">
                  {index + 1}
                </span>
                <h2 className="font-black text-slate-900">{step.title}</h2>
              </div>
              <p className="mt-3 text-sm leading-6 text-slate-600">
                {step.description}
              </p>
            </article>
          ))}
        </div>

        <div className="mt-6 rounded-2xl border border-amber-200 bg-amber-50 p-5 text-left text-sm leading-6 text-amber-950">
          <div className="flex items-start gap-3">
            <span className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-white text-amber-700 shadow-sm">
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
                <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
                <circle cx="9" cy="7" r="4" />
                <path d="M19 8v6" />
                <path d="M22 11h-6" />
              </svg>
            </span>
            <div>
              <p className="font-black">
                {isGerman ? "Was wird intern geprüft?" : "Yönetici ne yapacak?"}
              </p>
              <p className="mt-1">
                {isGerman
                  ? "Es wird eine passende Rolle zugewiesen. Bei Lehrkraftkonten wird zusätzlich die Verbindung zur entsprechenden Lehrkraft bzw. Klasse geprüft."
                  : "Sana uygun kullanıcı rolü atanacak. Öğretmen hesaplarında ayrıca ilgili öğretmen ve sınıf bağlantıları kontrol edilecek."}
              </p>
            </div>
          </div>
        </div>

        <div className="mt-8 flex justify-center">
          <SignOutButton />
        </div>
      </section>
    </main>
  );
}
