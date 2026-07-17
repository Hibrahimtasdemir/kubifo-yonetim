import Link from "next/link";
import { requireAnyRole } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";
import PageHeader from "@/components/ui/PageHeader";
import StatCard from "@/components/ui/StatCard";
import SectionCard from "@/components/ui/SectionCard";
import ToastNotification from "@/components/ui/ToastNotification";
import StatusPill from "@/components/ui/StatusPill";
import EmptyState from "@/components/ui/EmptyState";

type AssociationMember = {
  id: string;
  member_number: string | null;
  first_name: string;
  last_name: string;
  phone: string | null;
  email: string | null;
  city: string | null;
  joined_date: string;
  membership_fee_amount: number | string;
  membership_fee_period: "monthly" | "yearly";
  status: "active" | "inactive";
};

type MembersPageProps = {
  searchParams: Promise<{
    success?: string;
    error?: string;
  }>;
};

function toNumber(value: number | string | null | undefined) {
  const numberValue = Number(value ?? 0);

  return Number.isFinite(numberValue) ? numberValue : 0;
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat("tr-TR", {
    dateStyle: "medium",
  }).format(new Date(`${value}T12:00:00`));
}

function formatEuro(amount: number | string) {
  return new Intl.NumberFormat("de-DE", {
    style: "currency",
    currency: "EUR",
  }).format(toNumber(amount));
}

function periodLabel(
  period: AssociationMember["membership_fee_period"]
) {
  return period === "monthly" ? "Aylık" : "Yıllık";
}

function memberStatusLabel(status: AssociationMember["status"]) {
  return status === "active" ? "Aktif" : "Pasif";
}

function memberStatusTone(status: AssociationMember["status"]) {
  return status === "active"
    ? ("success" as const)
    : ("neutral" as const);
}

function getSuccessMessage(success?: string) {
  const messages: Record<string, string> = {
    "member-created": "Yeni üye başarıyla kaydedildi.",
    "member-deleted": "Üye kaydı tamamen silindi.",
    "member-archived":
      "Üye arşive alındı. Finansal geçmişi korundu ve aktif listeden çıkarıldı.",
  };

  return success ? messages[success] ?? null : null;
}

function getErrorMessage(error?: string) {
  const messages: Record<string, string> = {
    "member-not-found": "Üye kaydı bulunamadı.",
    "member-delete-failed":
      "Üye silinemedi. Lütfen tekrar dene.",
    "member-archive-failed":
      "Üye arşive alınamadı. Lütfen tekrar dene.",
  };

  return error
    ? messages[error] ?? "İşlem sırasında bir hata oluştu."
    : null;
}

export default async function MembersPage({
  searchParams,
}: MembersPageProps) {
  await requireAnyRole("admin", "finance");

  const { success, error: pageError } = await searchParams;

  const { data, error } = await supabaseAdmin
    .from("association_members")
    .select(
      "id, member_number, first_name, last_name, phone, email, city, joined_date, membership_fee_amount, membership_fee_period, status"
    )
    .is("deleted_at", null)
    .order("status")
    .order("last_name")
    .order("first_name");

  if (error) {
    console.error("[Üyeler alınamadı]", error);
  }

  const members = (data ?? []) as AssociationMember[];

  const activeMembers = members.filter(
    (member) => member.status === "active"
  );

  const expectedYearlyMembershipFee = activeMembers.reduce(
    (total, member) => {
      const amount = toNumber(member.membership_fee_amount);

      return (
        total +
        (member.membership_fee_period === "monthly"
          ? amount * 12
          : amount)
      );
    },
    0
  );

  const successMessage = getSuccessMessage(success);
  const errorMessage = getErrorMessage(pageError);

  return (
    <main className="min-h-screen bg-slate-100 p-6 text-slate-900 md:p-10">
      <div className="mx-auto max-w-[1500px]">
        <PageHeader
          eyebrow="ÜYELİK YÖNETİMİ"
          title="Dernek Üyeleri"
          description="Dernek üyelerini, iletişim bilgilerini ve üyelik aidatı beklentilerini takip et."
          actions={
            <Link
              href="/uyeler/yeni"
              className="rounded-xl bg-[#264253] px-5 py-3 text-center font-bold text-white transition hover:bg-[#1b3140]"
            >
              + Yeni Üye Ekle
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
            <p className="font-bold">Üyeler alınamadı.</p>

            <p className="mt-1 text-sm">
              VS Code terminalindeki hata mesajını kontrol et.
            </p>
          </div>
        )}

        <section className="mb-8 grid gap-5 md:grid-cols-3">
          <StatCard
            title="AKTİF ÜYE"
            value={activeMembers.length}
            description="Silinmemiş ve aktif üyeler"
            tone="brand"
          />

          <StatCard
            title="TOPLAM KAYIT"
            value={members.length}
            description="Silinmemiş tüm üye kayıtları"
            tone="slate"
          />

          <StatCard
            title="YILLIK BEKLENEN ÜYELİK AİDATI"
            value={formatEuro(expectedYearlyMembershipFee)}
            description="Aktif üyelerin yıllık aidat beklentisi"
            tone="emerald"
          />
        </section>

        <SectionCard
          eyebrow="ÜYE LİSTESİ"
          title="Kayıtlı Üyeler"
          description="Silinmemiş aktif ve pasif tüm üye kayıtları."
        >
          {members.length > 0 ? (
            <div className="mt-6 overflow-x-auto">
              <table className="w-full min-w-[1120px] text-left">
                <thead className="border-b border-slate-200 text-sm text-slate-500">
                  <tr>
                    <th className="px-4 py-3 font-bold">
                      Üye No
                    </th>

                    <th className="px-4 py-3 font-bold">
                      Ad Soyad
                    </th>

                    <th className="px-4 py-3 font-bold">
                      İletişim
                    </th>

                    <th className="px-4 py-3 font-bold">
                      Şehir
                    </th>

                    <th className="px-4 py-3 font-bold">
                      Başlangıç
                    </th>

                    <th className="px-4 py-3 text-right font-bold">
                      Aidat
                    </th>

                    <th className="px-4 py-3 font-bold">
                      Durum
                    </th>

                    <th className="px-4 py-3 text-right font-bold">
                      İşlem
                    </th>
                  </tr>
                </thead>

                <tbody>
                  {members.map((member) => (
                    <tr
                      key={member.id}
                      className="border-b border-slate-100 transition hover:bg-slate-50 last:border-0"
                    >
                      <td className="px-4 py-4 font-semibold">
                        {member.member_number ?? "—"}
                      </td>

                      <td className="px-4 py-4 font-bold">
                        <Link
                          href={`/uyeler/${member.id}`}
                          className="text-slate-900 hover:text-blue-600 hover:underline"
                        >
                          {member.first_name} {member.last_name}
                        </Link>
                      </td>

                      <td className="px-4 py-4 text-sm text-slate-600">
                        {member.phone && <p>{member.phone}</p>}

                        {member.email && (
                          <p className="mt-1">{member.email}</p>
                        )}

                        {!member.phone &&
                          !member.email &&
                          "—"}
                      </td>

                      <td className="px-4 py-4 text-slate-600">
                        {member.city ?? "—"}
                      </td>

                      <td className="px-4 py-4 text-slate-600">
                        {formatDate(member.joined_date)}
                      </td>

                      <td className="px-4 py-4 text-right font-bold text-emerald-700">
                        {formatEuro(
                          member.membership_fee_amount
                        )}{" "}
                        /{" "}
                        {periodLabel(
                          member.membership_fee_period
                        )}
                      </td>

                      <td className="px-4 py-4">
                        <StatusPill
                          tone={memberStatusTone(member.status)}
                          shine={member.status === "active"}
                        >
                          {memberStatusLabel(member.status)}
                        </StatusPill>
                      </td>

                      <td className="px-4 py-4 text-right">
                        <div className="flex flex-col items-end gap-2">
                          <Link
                            href={`/uyeler/${member.id}`}
                            className="text-sm font-bold text-blue-600 hover:underline"
                          >
                            Detay
                          </Link>

                          <Link
                            href={`/uyeler/${member.id}/sil`}
                            className="text-sm font-bold text-rose-700 hover:underline"
                          >
                            Sil / Kontrol Et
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
                title="Henüz üye kaydı bulunmuyor"
                description="İlk dernek üyesini kaydederek üyelik ve aidat takibini başlatabilirsin."
                action={
                  <Link
                    href="/uyeler/yeni"
                    className="inline-flex rounded-xl bg-[#264253] px-5 py-3 font-bold text-white transition hover:bg-[#1b3140]"
                  >
                    + Yeni Üye Ekle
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