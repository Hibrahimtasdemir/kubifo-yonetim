import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAnyRole } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";
import PageHeader from "@/components/ui/PageHeader";
import SectionCard from "@/components/ui/SectionCard";
import StatCard from "@/components/ui/StatCard";
import {
  archiveMemberInstead,
  deleteMemberPermanently,
} from "./actions";

type DeleteMemberPageProps = {
  params: Promise<{
    id: string;
  }>;
  searchParams: Promise<{
    error?: string;
  }>;
};

type AssociationMember = {
  id: string;
  member_number: string | null;
  first_name: string;
  last_name: string;
  phone: string | null;
  email: string | null;
  city: string | null;
  status: "active" | "inactive";
};

export default async function DeleteMemberPage({
  params,
  searchParams,
}: DeleteMemberPageProps) {
  await requireAnyRole("admin", "finance");

  const { id } = await params;
  const { error: formError } = await searchParams;

  const [memberResponse, paymentsResponse] = await Promise.all([
    supabaseAdmin
      .from("association_members")
      .select(
        "id, member_number, first_name, last_name, phone, email, city, status"
      )
      .eq("id", id)
      .is("deleted_at", null)
      .maybeSingle(),

    supabaseAdmin
      .from("payments")
      .select("id", { count: "exact", head: true })
      .eq("association_member_id", id),
  ]);

  if (memberResponse.error || !memberResponse.data) {
    notFound();
  }

  const member = memberResponse.data as AssociationMember;

  const databaseError = paymentsResponse.error;

  if (databaseError) {
    console.error("[Üye silme sayfası hatası]", {
      paymentsError: paymentsResponse.error,
    });
  }

  const paymentCount = paymentsResponse.count ?? 0;
  const hasPayments = paymentCount > 0;
  const canDeletePermanently = !databaseError && !hasPayments;

  const memberName = `${member.first_name} ${member.last_name}`.trim();

  return (
    <main className="min-h-screen bg-slate-100 p-6 text-slate-900 md:p-10">
      <div className="mx-auto max-w-5xl">
        <PageHeader
          eyebrow="GÜVENLİ SİLME KONTROLÜ"
          title={memberName}
          description="Üyeyi tamamen silmeden önce ödeme ve üyelik geçmişi kontrol edilir."
          actions={
            <Link
              href="/uyeler"
              className="inline-flex h-11 items-center justify-center rounded-xl border border-slate-200 bg-white px-5 text-sm font-bold text-slate-700 transition hover:bg-slate-100"
            >
              Üyelere Dön
            </Link>
          }
        />

        {formError && (
          <div className="mb-6 rounded-xl border border-red-200 bg-red-50 p-4 text-red-800">
            <p className="font-bold">İşlem tamamlanamadı.</p>
            <p className="mt-1 text-sm">{formError}</p>
          </div>
        )}

        {databaseError && (
          <div className="mb-6 rounded-xl border border-red-200 bg-red-50 p-4 text-red-800">
            <p className="font-bold">Bağlı kayıtlar kontrol edilemedi.</p>
            <p className="mt-1 text-sm">
              VS Code terminalindeki hata mesajını kontrol et.
            </p>
          </div>
        )}

        <section className="mb-8 grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
          <StatCard
            title="ÖDEME GEÇMİŞİ"
            value={paymentCount.toString()}
            description="Üyelik aidatı, bağış veya diğer ödeme kayıtları"
            tone={paymentCount > 0 ? "red" : "emerald"}
          />

          <StatCard
            title="ÜYE DURUMU"
            value={member.status === "active" ? "Aktif" : "Pasif"}
            description={
              member.status === "active"
                ? "Üye aktif listelerde görünüyor."
                : "Üye pasif durumda."
            }
            tone={member.status === "active" ? "brand" : "slate"}
          />

          <StatCard
            title="SİLME KARARI"
            value={canDeletePermanently ? "Tam silme" : "Arşiv"}
            description={
              canDeletePermanently
                ? "Ödeme geçmişi olmadığı için tamamen silinebilir."
                : "Ödeme geçmişi korunacağı için arşive alınır."
            }
            tone={canDeletePermanently ? "emerald" : "amber"}
          />
        </section>

        <SectionCard eyebrow="ÜYE BİLGİSİ" title="Kontrol Edilen Kayıt">
          <div className="grid gap-4 text-sm text-slate-700 sm:grid-cols-2">
            <div className="rounded-2xl bg-slate-50 p-4">
              <p className="text-xs font-black tracking-widest text-slate-500">
                ÜYE NO
              </p>
              <p className="mt-2 font-bold">{member.member_number ?? "—"}</p>
            </div>

            <div className="rounded-2xl bg-slate-50 p-4">
              <p className="text-xs font-black tracking-widest text-slate-500">
                DURUM
              </p>
              <p className="mt-2 font-bold">
                {member.status === "active" ? "Aktif" : "Pasif"}
              </p>
            </div>

            <div className="rounded-2xl bg-slate-50 p-4">
              <p className="text-xs font-black tracking-widest text-slate-500">
                TELEFON
              </p>
              <p className="mt-2 font-bold">{member.phone ?? "—"}</p>
            </div>

            <div className="rounded-2xl bg-slate-50 p-4">
              <p className="text-xs font-black tracking-widest text-slate-500">
                E-POSTA
              </p>
              <p className="mt-2 font-bold">{member.email ?? "—"}</p>
            </div>

            <div className="rounded-2xl bg-slate-50 p-4 sm:col-span-2">
              <p className="text-xs font-black tracking-widest text-slate-500">
                ŞEHİR
              </p>
              <p className="mt-2 font-bold">{member.city ?? "—"}</p>
            </div>
          </div>
        </SectionCard>

        {canDeletePermanently ? (
          <SectionCard
            className="mt-8"
            eyebrow="TAM SİLME MÜMKÜN"
            title="Bu üye tamamen silinebilir"
            description="Bu üyeye bağlı ödeme geçmişi olmadığı için kayıt veritabanından tamamen kaldırılabilir."
          >
            <div className="rounded-2xl border border-red-200 bg-red-50 p-5 text-red-900">
              <p className="font-black">Dikkat</p>
              <p className="mt-2 text-sm leading-6">
                Bu işlem geri alınamaz. Üye kaydı sistemden tamamen silinir.
              </p>
            </div>

            <form action={deleteMemberPermanently} className="mt-6 space-y-5">
              <input type="hidden" name="memberId" value={member.id} />

              <label className="flex gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-4 text-sm font-semibold text-slate-700">
                <input
                  type="checkbox"
                  name="confirmDelete"
                  className="mt-1 h-4 w-4 rounded border-slate-300"
                />

                <span>
                  {memberName} adlı üyeyi tamamen silmek istediğimi
                  onaylıyorum.
                </span>
              </label>

              <div className="flex flex-col-reverse gap-3 border-t border-slate-200 pt-6 sm:flex-row sm:justify-end">
                <Link
                  href="/uyeler"
                  className="inline-flex h-11 items-center justify-center rounded-xl border border-slate-200 bg-white px-5 text-sm font-bold text-slate-700 transition hover:bg-slate-100"
                >
                  Vazgeç
                </Link>

                <button
                  type="submit"
                  className="inline-flex h-11 items-center justify-center rounded-xl bg-red-700 px-6 text-sm font-black text-white transition hover:bg-red-800"
                >
                  Üyeyi Tamamen Sil
                </button>
              </div>
            </form>
          </SectionCard>
        ) : (
          <SectionCard
            className="mt-8"
            eyebrow="TAM SİLME ENGELLENDİ"
            title="Bu üye tamamen silinemez"
            description="Ödeme geçmişi bulunan üyelerin finansal kayıtları korunur. Bu nedenle kayıt arşive alınır ve aktif listeden çıkarılır."
          >
            <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5 text-amber-950">
              <p className="font-black">Neden tam silinemez?</p>
              <p className="mt-2 text-sm leading-6">
                Bu üyeye bağlı ödeme geçmişi bulunuyor. Üyelik aidatı, bağış
                veya makbuz ilişkisi olan kayıtlar finansal takip için
                korunmalıdır.
              </p>
            </div>

            <form action={archiveMemberInstead} className="mt-6 space-y-5">
              <input type="hidden" name="memberId" value={member.id} />

              <div>
                <label
                  htmlFor="deletionReason"
                  className="mb-2.5 block text-sm font-black tracking-wide text-slate-700"
                >
                  Arşivleme / silme nedeni
                </label>

                <textarea
                  id="deletionReason"
                  name="deletionReason"
                  required
                  rows={4}
                  defaultValue="Üyelik ilişiği sona erdi."
                  className="w-full resize-none rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none transition focus:border-amber-500 focus:ring-2 focus:ring-amber-100"
                />
              </div>

              <div className="flex flex-col-reverse gap-3 border-t border-slate-200 pt-6 sm:flex-row sm:justify-end">
                <Link
                  href="/uyeler"
                  className="inline-flex h-11 items-center justify-center rounded-xl border border-slate-200 bg-white px-5 text-sm font-bold text-slate-700 transition hover:bg-slate-100"
                >
                  Vazgeç
                </Link>

                <button
                  type="submit"
                  className="inline-flex h-11 items-center justify-center rounded-xl bg-amber-600 px-6 text-sm font-black text-white transition hover:bg-amber-700"
                >
                  Üyeyi Arşive Al
                </button>
              </div>
            </form>
          </SectionCard>
        )}
      </div>
    </main>
  );
}