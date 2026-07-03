import LoginForm from "@/components/LoginForm";

type LoginPageProps = {
  searchParams: Promise<{
    next?: string;
  }>;
};

export default async function LoginPage({
  searchParams,
}: LoginPageProps) {
  const { next } = await searchParams;

  const nextPath =
    next && next.startsWith("/") && !next.startsWith("//") ? next : "/";

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-100 p-6">
      <section className="w-full max-w-md rounded-3xl bg-white p-7 shadow-sm md:p-9">
        <p className="text-sm font-bold tracking-widest text-violet-600">
          KUBIFO YÖNETİM
        </p>

        <h1 className="mt-3 text-3xl font-bold text-slate-900">
          Hoş geldiniz
        </h1>

        <p className="mt-3 text-slate-500">
          Dernek yönetim sistemine devam etmek için giriş yapın.
        </p>

        <LoginForm nextPath={nextPath} />
      </section>
    </main>
  );
}