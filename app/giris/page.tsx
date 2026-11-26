import Image from "next/image";
import LoginForm from "@/components/LoginForm";
import { getSafeLoginRedirect } from "@/lib/security/safe-login-redirect";
import DotMatrixBackground from "@/components/ui/DotMatrixBackground";

type LoginPageProps = {
  searchParams: Promise<{
    next?: string;
  }>;
};

export default async function LoginPage({
  searchParams,
}: LoginPageProps) {
  const { next } = await searchParams;

  const nextPath = getSafeLoginRedirect(next);

  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-slate-950 p-5 md:p-8">
      <DotMatrixBackground />

      <div className="relative z-10 grid w-full max-w-5xl overflow-hidden rounded-[2rem] border border-white/10 bg-white/95 shadow-2xl shadow-black/30 backdrop-blur-xl lg:grid-cols-[1.05fr_0.95fr]">
        <aside className="relative hidden overflow-hidden bg-[#264253] p-10 text-white lg:flex lg:flex-col lg:justify-between">
          <div
            aria-hidden="true"
            className="absolute -right-20 -top-20 h-72 w-72 rounded-full bg-[#D9695D]/20 blur-3xl"
          />

          <div
            aria-hidden="true"
            className="absolute -bottom-24 -left-20 h-80 w-80 rounded-full bg-violet-400/15 blur-3xl"
          />

          <div className="relative">
            <div className="flex items-center gap-4">
              <Image
                src="/kubifo-logo.jpg"
                alt="Kubifo Logo"
                width={64}
                height={64}
                priority
                className="rounded-2xl border border-white/15 shadow-lg"
              />

              <div>
                <p className="text-2xl font-black tracking-[0.12em]">
                  KUBIF
                  <span className="text-[#F08A7C]">O</span>
                </p>

                <p className="mt-1 text-sm text-white/65">
                  Kunst und Bildungsforum e.V.
                </p>
              </div>
            </div>

            <div className="mt-14">
              <p className="text-sm font-black tracking-[0.22em] text-[#F4A197]">
                DERNEK YÖNETİM SİSTEMİ
              </p>

              <h1 className="mt-5 max-w-md text-4xl font-black leading-tight">
                Eğitim ve dernek süreçleri tek merkezde.
              </h1>

              <p className="mt-5 max-w-md text-base leading-7 text-white/70">
                Öğrenci, sınıf, yoklama, aidat, gelir-gider, üye ve
                rezervasyon süreçlerini güvenli ve düzenli şekilde yönet.
              </p>
            </div>

            <div className="mt-10 flex flex-wrap gap-2">
              {[
                "Öğrenci Yönetimi",
                "Aidat Takibi",
                "Finans Raporları",
                "Sınıf ve Yoklama",
              ].map((item) => (
                <span
                  key={item}
                  className="rounded-full border border-white/10 bg-white/10 px-3 py-2 text-xs font-bold text-white/80"
                >
                  {item}
                </span>
              ))}
            </div>
          </div>

          <p className="relative mt-12 text-sm italic text-white/55">
            Wahre Kunst bleibt unvergänglich.
          </p>
        </aside>

        <section className="p-7 md:p-10 lg:p-12">
          <div className="mb-8 flex items-center gap-3 lg:hidden">
            <Image
              src="/kubifo-logo.jpg"
              alt="Kubifo Logo"
              width={52}
              height={52}
              priority
              className="rounded-xl"
            />

            <div>
              <p className="text-xl font-black tracking-[0.08em] text-[#264253]">
                KUBIF
                <span className="text-[#D9695D]">O</span>
              </p>

              <p className="mt-1 text-xs text-slate-500">
                Dernek Yönetim Sistemi
              </p>
            </div>
          </div>

          <p className="text-sm font-black tracking-[0.18em] text-violet-600">
            KUBIFO YÖNETİM
          </p>

          <h2 className="mt-4 text-3xl font-black text-slate-950">
            Hoş geldiniz
          </h2>

          <p className="mt-3 max-w-md leading-7 text-slate-500">
            Dernek yönetim sistemine devam etmek için hesabınızla giriş
            yapın.
          </p>

          <div className="mt-8">
            <LoginForm nextPath={nextPath} />
          </div>

          <div className="mt-8 border-t border-slate-200 pt-5">
            <p className="text-xs leading-5 text-slate-400">
              Bu sistem yalnızca yetkilendirilmiş KUBIFO kullanıcıları
              tarafından kullanılabilir.
            </p>
          </div>
        </section>
      </div>
    </main>
  );
}