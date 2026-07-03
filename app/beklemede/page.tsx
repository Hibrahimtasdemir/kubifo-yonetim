import SignOutButton from "@/components/SignOutButton";

export default function PendingAccessPage() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-100 p-6">
      <section className="w-full max-w-lg rounded-3xl bg-white p-8 text-center shadow-sm md:p-10">
        <p className="text-sm font-bold tracking-widest text-amber-600">
          KUBIFO YÖNETİM
        </p>

        <h1 className="mt-4 text-3xl font-bold text-slate-900">
          Yetki onayı bekleniyor
        </h1>

        <p className="mt-4 leading-7 text-slate-600">
          Hesabın oluşturuldu. Ancak uygulamaya erişebilmen için bir yönetici
          tarafından rolünün ve yetkinin tanımlanması gerekiyor.
        </p>

        <div className="mt-7 rounded-2xl bg-amber-50 p-5 text-left text-sm text-amber-900">
          <p className="font-bold">Yönetici ne yapacak?</p>

          <p className="mt-2">
            Sana yönetici, kasa sorumlusu veya öğretmen rolü atayacak.
            Öğretmen kullanıcılarında ayrıca ilgili sınıf bağlantısı da
            yapılacak.
          </p>
        </div>

        <div className="mt-8">
          <SignOutButton />
        </div>
      </section>
    </main>
  );
}