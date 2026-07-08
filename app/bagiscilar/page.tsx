import Link from "next/link";
import { requireAnyRole } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";

type Donor = {
  id: string;
  donor_type: "person" | "organization";
  display_name: string;
  contact_person_name: string | null;
  phone: string | null;
  email: string | null;
  city: string | null;
  is_active: boolean;
};

type DonorsPageProps = {
  searchParams: Promise<{
    success?: string;
    error?: string;
  }>;
};

function donorTypeLabel(type: Donor["donor_type"]) {
  return type === "organization" ? "Kurum" : "Kişi";
}

function getSuccessMessage(success?: string) {
  const messages: Record<string, string> = {
    "donor-created": "Yeni bağışçı başarıyla kaydedildi.",
    "donor-deleted": "Bağışçı kaydı silindi.",
  };

  return success ? messages[success] : null;
}

function getErrorMessage(error?: string) {
  const messages: Record<string, string> = {
    "donor-not-found": "Silinecek bağışçı kaydı bulunamadı.",
  };

  return error
    ? messages[error] ?? "İşlem sırasında bir hata oluştu."
    : null;
}

export default async function DonorsPage({ searchParams }: DonorsPageProps) {
  await requireAnyRole("admin", "finance");

  const { success, error: pageError } = await searchParams;

  const { data, error } = await supabaseAdmin
    .from("donors")
    .select(
      "id, donor_type, display_name, contact_person_name, phone, email, city, is_active"
    )
    .is("deleted_at", null)
    .order("is_active", { ascending: false })
    .order("display_name");

  if (error) {
    console.error("[Bağışçılar alınamadı]", error);
  }

  const donors = (data ?? []) as Donor[];
  const activeDonors = donors.filter((donor) => donor.is_active);
  const organizationCount = donors.filter(
    (donor) => donor.donor_type === "organization"
  ).length;
  const personCount = donors.filter((donor) => donor.donor_type === "person")
    .length;

  const successMessage = getSuccessMessage(success);
  const errorMessage = getErrorMessage(pageError);

  return (
    <main className="min-h-screen bg-slate-100 p-6 text-slate-900 md:p-10">
      <div className="mx-auto max-w-7xl">
        <header className="mb-8 flex flex-col gap-5 rounded-3xl bg-white p-6 shadow-sm md:flex-row md:items-center md:justify-between">
          <div>
            <Link
              href="/"
              className="text-sm font-semibold text-blue-600 hover:underline"
            >
              ← Ana sayfaya dön
            </Link>

            <p className="mt-5 text-sm font-bold tracking-widest text-violet-700">
              BAĞIŞ YÖNETİMİ
            </p>

            <h1 className="mt-2 text-3xl font-bold">Bağışçılar</h1>

            <p className="mt-2 max-w-3xl text-slate-500">
              Bağış yapan kişi ve kurumları düzenli şekilde takip et.
            </p>
          </div>

          <Link
            href="/bagiscilar/yeni"
            className="rounded-xl bg-violet-600 px-5 py-3 text-center font-bold text-white transition hover:bg-violet-700"
          >
            + Yeni Bağışçı Ekle
          </Link>
        </header>

        {successMessage && (
          <div className="mb-6 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-emerald-800">
            <p className="font-bold">{successMessage}</p>
          </div>
        )}

        {errorMessage && (
          <div className="mb-6 rounded-xl border border-red-200 bg-red-50 p-4 text-red-800">
            <p className="font-bold">İşlem tamamlanamadı.</p>
            <p className="mt-1 text-sm">{errorMessage}</p>
          </div>
        )}

        {error && (
          <div className="mb-6 rounded-xl border border-red-200 bg-red-50 p-4 text-red-800">
            <p className="font-bold">Bağışçılar alınamadı.</p>
            <p className="mt-1 text-sm">
              VS Code terminalindeki hata mesajını kontrol et.
            </p>
          </div>
        )}

        <section className="mb-8 grid gap-5 md:grid-cols-4">
          <article className="rounded-2xl bg-white p-5 shadow-sm">
            <p className="text-sm font-bold tracking-widest text-slate-500">
              AKTİF BAĞIŞÇI
            </p>

            <p className="mt-3 text-3xl font-black text-violet-700">
              {activeDonors.length}
            </p>

            <p className="mt-2 text-sm text-slate-400">
              Silinmemiş ve aktif bağışçılar
            </p>
          </article>

          <article className="rounded-2xl bg-white p-5 shadow-sm">
            <p className="text-sm font-bold tracking-widest text-slate-500">
              TOPLAM KAYIT
            </p>

            <p className="mt-3 text-3xl font-black text-slate-900">
              {donors.length}
            </p>

            <p className="mt-2 text-sm text-slate-400">
              Silinmemiş tüm bağışçı kayıtları
            </p>
          </article>

          <article className="rounded-2xl bg-white p-5 shadow-sm">
            <p className="text-sm font-bold tracking-widest text-slate-500">
              KİŞİ BAĞIŞÇI
            </p>

            <p className="mt-3 text-3xl font-black text-[#264253]">
              {personCount}
            </p>

            <p className="mt-2 text-sm text-slate-400">
              Bireysel bağışçı kayıtları
            </p>
          </article>

          <article className="rounded-2xl bg-white p-5 shadow-sm">
            <p className="text-sm font-bold tracking-widest text-slate-500">
              KURUM BAĞIŞÇI
            </p>

            <p className="mt-3 text-3xl font-black text-[#264253]">
              {organizationCount}
            </p>

            <p className="mt-2 text-sm text-slate-400">
              Kurumsal bağışçı kayıtları
            </p>
          </article>
        </section>

        <section className="rounded-3xl bg-white p-6 shadow-sm">
          <div className="border-b border-slate-200 pb-6">
            <p className="text-sm font-bold tracking-widest text-violet-700">
              BAĞIŞÇI LİSTESİ
            </p>

            <h2 className="mt-2 text-2xl font-bold">Kayıtlı Bağışçılar</h2>
          </div>

          {donors.length > 0 ? (
            <div className="mt-6 overflow-x-auto">
              <table className="w-full min-w-[1050px] text-left">
                <thead className="border-b border-slate-200 text-sm text-slate-500">
                  <tr>
                    <th className="px-4 py-3 font-bold">Bağışçı</th>
                    <th className="px-4 py-3 font-bold">Tür</th>
                    <th className="px-4 py-3 font-bold">İrtibat Kişisi</th>
                    <th className="px-4 py-3 font-bold">İletişim</th>
                    <th className="px-4 py-3 font-bold">Şehir</th>
                    <th className="px-4 py-3 font-bold">Durum</th>
                    <th className="px-4 py-3 text-right font-bold">İşlem</th>
                  </tr>
                </thead>

                <tbody>
                  {donors.map((donor) => (
                    <tr
                      key={donor.id}
                      className="border-b border-slate-100 last:border-0"
                    >
                      <td className="px-4 py-4 font-bold">
                        {donor.display_name}
                      </td>

                      <td className="px-4 py-4 text-slate-600">
                        {donorTypeLabel(donor.donor_type)}
                      </td>

                      <td className="px-4 py-4 text-slate-600">
                        {donor.contact_person_name ?? "—"}
                      </td>

                      <td className="px-4 py-4 text-sm text-slate-600">
                        {donor.phone && <p>{donor.phone}</p>}
                        {donor.email && <p className="mt-1">{donor.email}</p>}
                        {!donor.phone && !donor.email && "—"}
                      </td>

                      <td className="px-4 py-4 text-slate-600">
                        {donor.city ?? "—"}
                      </td>

                      <td className="px-4 py-4">
                        {donor.is_active ? (
                          <span className="rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold text-emerald-800">
                            Aktif
                          </span>
                        ) : (
                          <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold text-slate-600">
                            Pasif
                          </span>
                        )}
                      </td>

                      <td className="px-4 py-4 text-right">
                        <Link
                          href={`/bagiscilar/${donor.id}/sil`}
                          className="text-sm font-bold text-red-700 hover:underline"
                        >
                          Sil
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="mt-6 rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-10 text-center text-slate-500">
              Henüz bağışçı kaydı bulunmuyor.
            </div>
          )}
        </section>
      </div>
    </main>
  );
}