import Link from "next/link";
import { requireAnyRole } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";
import PageHeader from "@/components/ui/PageHeader";
import StatCard from "@/components/ui/StatCard";
import SectionCard from "@/components/ui/SectionCard";
import StatusPill from "@/components/ui/StatusPill";
import EmptyState from "@/components/ui/EmptyState";
import ToastNotification from "@/components/ui/ToastNotification";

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

function donorTypeTone(type: Donor["donor_type"]) {
  return type === "organization"
    ? ("violet" as const)
    : ("info" as const);
}

function donorStatusLabel(isActive: boolean) {
  return isActive ? "Aktif" : "Pasif";
}

function donorStatusTone(isActive: boolean) {
  return isActive
    ? ("success" as const)
    : ("neutral" as const);
}

function getSuccessMessage(success?: string) {
  const messages: Record<string, string> = {
    "donor-created": "Yeni bağışçı başarıyla kaydedildi.",
    "donor-deleted": "Bağışçı kaydı silindi.",
    "donor-updated": "Bağışçı bilgileri başarıyla güncellendi.",
    "donor-archived": "Bağışçı pasif duruma alındı.",
    "donor-restored": "Bağışçı yeniden aktif hâle getirildi.",
  };

  return success ? messages[success] ?? null : null;
}

function getErrorMessage(error?: string) {
  const messages: Record<string, string> = {
    "donor-not-found": "Bağışçı kaydı bulunamadı.",
    "donor-delete-failed":
      "Bağışçı kaydı silinemedi. Lütfen tekrar dene.",
    "donor-update-failed":
      "Bağışçı bilgileri güncellenemedi. Lütfen tekrar dene.",
  };

  return error
    ? messages[error] ?? "İşlem sırasında bir hata oluştu."
    : null;
}

export default async function DonorsPage({
  searchParams,
}: DonorsPageProps) {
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

  const activeDonors = donors.filter(
    (donor) => donor.is_active
  );

  const organizationCount = donors.filter(
    (donor) => donor.donor_type === "organization"
  ).length;

  const personCount = donors.filter(
    (donor) => donor.donor_type === "person"
  ).length;

  const successMessage = getSuccessMessage(success);
  const errorMessage = getErrorMessage(pageError);

  return (
    <main className="min-h-screen bg-slate-100 p-6 text-slate-900 md:p-10">
      <div className="mx-auto max-w-7xl">
        <PageHeader
          eyebrow="BAĞIŞ YÖNETİMİ"
          title="Bağışçılar"
          description="Bağış yapan kişi ve kurumları düzenli şekilde takip et."
          actions={
            <Link
              href="/bagiscilar/yeni"
              className="rounded-xl bg-violet-600 px-5 py-3 text-center font-bold text-white transition hover:bg-violet-700"
            >
              + Yeni Bağışçı Ekle
            </Link>
          }
        />

        {successMessage && (
          <ToastNotification
            type="success"
            title={successMessage}
          />
        )}

        {errorMessage && (
          <ToastNotification
            type="error"
            title="İşlem tamamlanamadı."
            description={errorMessage}
          />
        )}

        {error && (
          <div className="mb-6 rounded-xl border border-red-200 bg-red-50 p-4 text-red-800">
            <p className="font-bold">
              Bağışçılar alınamadı.
            </p>

            <p className="mt-1 text-sm">
              VS Code terminalindeki hata mesajını kontrol et.
            </p>
          </div>
        )}

        <section className="mb-8 grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            title="AKTİF BAĞIŞÇI"
            value={activeDonors.length}
            description="Silinmemiş ve aktif bağışçılar"
            tone="violet"
          />

          <StatCard
            title="TOPLAM KAYIT"
            value={donors.length}
            description="Silinmemiş tüm bağışçı kayıtları"
            tone="slate"
          />

          <StatCard
            title="KİŞİ BAĞIŞÇI"
            value={personCount}
            description="Bireysel bağışçı kayıtları"
            tone="brand"
          />

          <StatCard
            title="KURUM BAĞIŞÇI"
            value={organizationCount}
            description="Kurumsal bağışçı kayıtları"
            tone="blue"
          />
        </section>

        <SectionCard
          eyebrow="BAĞIŞÇI LİSTESİ"
          title="Kayıtlı Bağışçılar"
          description="Silinmemiş aktif ve pasif tüm bağışçı kayıtları."
        >
          {donors.length > 0 ? (
            <div className="mt-6 overflow-x-auto">
              <table className="w-full min-w-[1050px] text-left">
                <thead className="border-b border-slate-200 text-sm text-slate-500">
                  <tr>
                    <th className="px-4 py-3 font-bold">
                      Bağışçı
                    </th>

                    <th className="px-4 py-3 font-bold">
                      Tür
                    </th>

                    <th className="px-4 py-3 font-bold">
                      İrtibat Kişisi
                    </th>

                    <th className="px-4 py-3 font-bold">
                      İletişim
                    </th>

                    <th className="px-4 py-3 font-bold">
                      Şehir
                    </th>

                    <th className="px-4 py-3 font-bold">
                      Durum
                    </th>

                    <th className="px-4 py-3 text-right font-bold">
                      Bağışçı İşlemleri
                    </th>
                  </tr>
                </thead>

                <tbody>
                  {donors.map((donor) => (
                    <tr
                      key={donor.id}
                      className="border-b border-slate-100 transition hover:bg-slate-50 last:border-0"
                    >
                      <td className="px-4 py-4 font-bold">
                        <Link
                          href={`/bagiscilar/${donor.id}`}
                          className="text-slate-900 transition hover:text-blue-600 hover:underline"
                        >
                          {donor.display_name}
                        </Link>
                      </td>

                      <td className="px-4 py-4">
                        <StatusPill
                          tone={donorTypeTone(
                            donor.donor_type
                          )}
                        >
                          {donorTypeLabel(
                            donor.donor_type
                          )}
                        </StatusPill>
                      </td>

                      <td className="px-4 py-4 text-slate-600">
                        {donor.contact_person_name ?? "—"}
                      </td>

                      <td className="px-4 py-4 text-sm text-slate-600">
                        {donor.phone && (
                          <p>{donor.phone}</p>
                        )}

                        {donor.email && (
                          <p className="mt-1">
                            {donor.email}
                          </p>
                        )}

                        {!donor.phone &&
                          !donor.email &&
                          "—"}
                      </td>

                      <td className="px-4 py-4 text-slate-600">
                        {donor.city ?? "—"}
                      </td>

                      <td className="px-4 py-4">
                        <StatusPill
                          tone={donorStatusTone(
                            donor.is_active
                          )}
                        >
                          {donorStatusLabel(
                            donor.is_active
                          )}
                        </StatusPill>
                      </td>

                      <td className="px-4 py-4 text-right">
                        <div className="flex flex-col items-end gap-2 whitespace-nowrap">
                          <Link
                            href={`/bagiscilar/${donor.id}`}
                            className="rounded-lg bg-blue-50 px-3 py-2 text-sm font-bold text-blue-700 transition hover:bg-blue-100"
                          >
                            Bağışçı Detayı
                          </Link>

                          <Link
                            href={`/bagiscilar/${donor.id}/sil`}
                            className="rounded-lg bg-red-50 px-3 py-2 text-sm font-bold text-red-700 transition hover:bg-red-100"
                          >
                            Bağışçıyı Sil
                          </Link>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="mt-6">
              <EmptyState
                title="Henüz bağışçı kaydı bulunmuyor"
                description="İlk kişi veya kurum bağışçısını ekleyerek bağışçı takibini başlatabilirsin."
                action={
                  <Link
                    href="/bagiscilar/yeni"
                    className="inline-flex rounded-xl bg-violet-600 px-5 py-3 font-bold text-white transition hover:bg-violet-700"
                  >
                    + Yeni Bağışçı Ekle
                  </Link>
                }
              />
            </div>
          )}
        </SectionCard>
      </div>
    </main>
  );
}