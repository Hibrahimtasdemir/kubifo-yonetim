import Link from "next/link";
import SignOutButton from "@/components/SignOutButton";

export default function UnauthorizedPage() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-100 p-6">
      <section className="w-full max-w-lg rounded-3xl bg-white p-8 text-center shadow-sm md:p-10">
        <p className="text-sm font-bold tracking-widest text-red-600">
          ERİŞİM KISITLI
        </p>

        <h1 className="mt-4 text-3xl font-bold text-slate-900">
          Bu alana erişim yetkin yok
        </h1>

        <p className="mt-4 leading-7 text-slate-600">
          Bu sayfa için mevcut kullanıcı rolün yeterli değil. Yetki gerektiğini
          düşünüyorsan Kubifo yöneticisine haber ver.
        </p>

        <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
          <Link
            href="/"
            className="rounded-xl border border-slate-200 px-5 py-3 font-bold text-slate-700 transition hover:bg-slate-50"
          >
            Dashboard’a dön
          </Link>

          <SignOutButton />
        </div>
      </section>
    </main>
  );
}