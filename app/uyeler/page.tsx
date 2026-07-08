import Link from "next/link";
import { requireAnyRole } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";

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

function periodLabel(period: AssociationMember["membership_fee_period"]) {
  return period === "monthly" ? "Aylık" : "Yıllık";
}

function getSuccessMessage(success?: string) {
  const messages: Record<string, string> = {
    "member-created": "Yeni üye başarıyla kaydedildi.",
    "member-deleted": "Üye kaydı silindi.",
  };

  return success ? messages[success] : null;
}

function getErrorMessage(error?: string) {
  const messages: Record<string, string> = {
    "member-not-found": "Silinecek üye kaydı bulunamadı.",
  };

  return error
    ? messages[error] ?? "İşlem sırasında bir hata oluştu."
    : null;
}

export default async function MembersPage({ searchParams }: MembersPageProps) {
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
  const activeMembers = members.filter((member) => member.status === "active");

  const expectedYearlyMembershipFee = activeMembers.reduce((total, member) => {
    const amount = toNumber(member.membership_fee_amount);

    return (
      total +
      (member.membership_fee_period === "monthly" ? amount * 12 : amount)
    );
  }, 0);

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

            <p className="mt-5 text-sm font-bold tracking-widest text-[#264253]">
              ÜYELİK YÖNETİMİ
            </p>

            <h1 className="mt-2 text-3xl font-bold">Dernek Üyeleri</h1>

            <p className="mt-2 max-w-3xl text-slate-500">
              Dernek üyelerini, iletişim bilgilerini ve üyelik aidatı
              beklentilerini takip et.
            </p>
          </div>

          <Link
            href="/uyeler/yeni"
            className="rounded-xl bg-[#264253] px-5 py-3 text-center font-bold text-white transition hover:bg-[#1b3140]"
          >
            + Yeni Üye Ekle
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
            <p className="font-bold">Üyeler alınamadı.</p>
            <p className="mt-1 text-sm">
              VS Code terminalindeki hata mesajını kontrol et.
            </p>
          </div>
        )}

        <section className="mb-8 grid gap-5 md:grid-cols-3">
          <article className="rounded-2xl bg-white p-5 shadow-sm">
            <p className="text-sm font-bold tracking-widest text-slate-500">
              AKTİF ÜYE
            </p>

            <p className="mt-3 text-3xl font-black text-[#264253]">
              {activeMembers.length}
            </p>

            <p className="mt-2 text-sm text-slate-400">
              Silinmemiş ve aktif üyeler
            </p>
          </article>

          <article className="rounded-2xl bg-white p-5 shadow-sm">
            <p className="text-sm font-bold tracking-widest text-slate-500">
              TOPLAM KAYIT
            </p>

            <p className="mt-3 text-3xl font-black text-slate-900">
              {members.length}
            </p>

            <p className="mt-2 text-sm text-slate-400">
              Silinmemiş tüm üye kayıtları
            </p>
          </article>

          <article className="rounded-2xl bg-white p-5 shadow-sm">
            <p className="text-sm font-bold tracking-widest text-slate-500">
              YILLIK BEKLENEN ÜYELİK AİDATI
            </p>

            <p className="mt-3 text-3xl font-black text-emerald-700">
              {formatEuro(expectedYearlyMembershipFee)}
            </p>

            <p className="mt-2 text-sm text-slate-400">
              Aktif üyelerin yıllık aidat beklentisi
            </p>
          </article>
        </section>

        <section className="rounded-3xl bg-white p-6 shadow-sm">
          <div className="border-b border-slate-200 pb-6">
            <p className="text-sm font-bold tracking-widest text-[#264253]">
              ÜYE LİSTESİ
            </p>

            <h2 className="mt-2 text-2xl font-bold">Kayıtlı Üyeler</h2>
          </div>

          {members.length > 0 ? (
            <div className="mt-6 overflow-x-auto">
              <table className="w-full min-w-[1120px] text-left">
                <thead className="border-b border-slate-200 text-sm text-slate-500">
                  <tr>
                    <th className="px-4 py-3 font-bold">Üye No</th>
                    <th className="px-4 py-3 font-bold">Ad Soyad</th>
                    <th className="px-4 py-3 font-bold">İletişim</th>
                    <th className="px-4 py-3 font-bold">Şehir</th>
                    <th className="px-4 py-3 font-bold">Başlangıç</th>
                    <th className="px-4 py-3 text-right font-bold">Aidat</th>
                    <th className="px-4 py-3 font-bold">Durum</th>
                    <th className="px-4 py-3 text-right font-bold">İşlem</th>
                  </tr>
                </thead>

                <tbody>
                  {members.map((member) => (
                    <tr
                      key={member.id}
                      className="border-b border-slate-100 last:border-0"
                    >
                      <td className="px-4 py-4 font-semibold">
                        {member.member_number ?? "—"}
                      </td>

                      <td className="px-4 py-4 font-bold">
                        {member.first_name} {member.last_name}
                      </td>

                      <td className="px-4 py-4 text-sm text-slate-600">
                        {member.phone && <p>{member.phone}</p>}
                        {member.email && (
                          <p className="mt-1">{member.email}</p>
                        )}
                        {!member.phone && !member.email && "—"}
                      </td>

                      <td className="px-4 py-4 text-slate-600">
                        {member.city ?? "—"}
                      </td>

                      <td className="px-4 py-4 text-slate-600">
                        {formatDate(member.joined_date)}
                      </td>

                      <td className="px-4 py-4 text-right font-bold text-emerald-700">
                        {formatEuro(member.membership_fee_amount)} /{" "}
                        {periodLabel(member.membership_fee_period)}
                      </td>

                      <td className="px-4 py-4">
                        {member.status === "active" ? (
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
                          href={`/uyeler/${member.id}/sil`}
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
              Henüz üye kaydı bulunmuyor.
            </div>
          )}
        </section>
      </div>
    </main>
  );
}