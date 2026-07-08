import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAnyRole } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { deleteAssociationMember } from "../../actions";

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
  status: "active" | "inactive";
};

export default async function DeleteMemberPage({
  params,
  searchParams,
}: DeleteMemberPageProps) {
  await requireAnyRole("admin", "finance");

  const { id } = await params;
  const { error: formError } = await searchParams;

  const { data, error } = await supabaseAdmin
    .from("association_members")
    .select("id, member_number, first_name, last_name, phone, email, status")
    .eq("id", id)
    .is("deleted_at", null)
    .maybeSingle();

  if (error || !data) {
    notFound();
  }

  const member = data as AssociationMember;

  const { count: paymentCount } = await supabaseAdmin
    .from("payments")
    .select("id", { count: "exact", head: true })
    .eq("association_member_id", member.id);

  const hasPayments = (paymentCount ?? 0) > 0;

  return (
    <main className="min-h-screen bg-slate-100 p-6 text-slate-900 md:p-10">
      <div className="mx-auto max-w-3xl">
        <header className="mb-8 rounded-2xl bg-white p-6 shadow-sm">
          <Link
            href="/uyeler"
            className="text-sm font-semibold text-blue-600 hover:underline"
          >
            ← Üyelere dön
          </Link>

          <p className="mt-5 text-sm font-bold tracking-widest text-red-700">
            ÜYE KAYDI SİLME
          </p>

          <h1 className="mt-2 text-3xl font-bold">Üyelik kaydını sil</h1>

          <p className="mt-2 text-slate-500">
            Bu işlem geri alınamaz. Ödeme geçmişi varsa kişisel bilgiler
            temizlenir, finans geçmişi korunur.
          </p>
        </header>

        {formError && (
          <div className="mb-6 rounded-xl border border-red-200 bg-red-50 p-4 text-red-800">
            <p className="font-bold">Silme işlemi tamamlanamadı.</p>
            <p className="mt-1 text-sm">{formError}</p>
          </div>
        )}

        <section className="rounded-2xl bg-white p-6 shadow-sm">
          <div className="rounded-2xl bg-slate-50 p-5">
            <p className="text-xs font-bold tracking-widest text-slate-500">
              SİLİNECEK ÜYE
            </p>

            <h2 className="mt-2 text-2xl font-black">
              {member.first_name} {member.last_name}
            </h2>

            <div className="mt-4 grid gap-3 text-sm text-slate-600 sm:grid-cols-2">
              <p>Üye No: {member.member_number ?? "—"}</p>
              <p>Durum: {member.status === "active" ? "Aktif" : "Pasif"}</p>
              <p>Telefon: {member.phone ?? "—"}</p>
              <p>E-posta: {member.email ?? "—"}</p>
            </div>
          </div>

          <div
            className={`mt-6 rounded-2xl border p-5 ${
              hasPayments
                ? "border-amber-200 bg-amber-50 text-amber-900"
                : "border-red-200 bg-red-50 text-red-900"
            }`}
          >
            <p className="font-bold">
              {hasPayments
                ? "Bu üyeye bağlı ödeme geçmişi var."
                : "Bu üyeye bağlı ödeme geçmişi yok."}
            </p>

            <p className="mt-2 text-sm leading-6">
              {hasPayments
                ? "Bu nedenle kayıt tamamen silinmez. Kişisel bilgiler temizlenir ve üye kaydı silinmiş olarak gizlenir."
                : "Bu nedenle kayıt tamamen silinebilir."}
            </p>
          </div>

          <form action={deleteAssociationMember} className="mt-8">
            <input type="hidden" name="memberId" value={member.id} />

            <label
              htmlFor="deletionReason"
              className="mb-2 block text-sm font-semibold"
            >
              Silme Nedeni *
            </label>

            <textarea
              id="deletionReason"
              name="deletionReason"
              required
              rows={4}
              placeholder="Örn. Üye kendi talebiyle üyelik kaydının silinmesini istedi."
              className="w-full resize-none rounded-xl border border-red-200 px-4 py-3 outline-none focus:border-red-500"
            />

            <div className="mt-8 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
              <Link
                href="/uyeler"
                className="rounded-xl border border-slate-200 px-5 py-3 text-center font-semibold text-slate-700 transition hover:bg-slate-50"
              >
                Vazgeç
              </Link>

              <button
                type="submit"
                className="rounded-xl bg-red-600 px-5 py-3 font-bold text-white transition hover:bg-red-700"
              >
                Üyelik Kaydını Sil
              </button>
            </div>
          </form>
        </section>
      </div>
    </main>
  );
}