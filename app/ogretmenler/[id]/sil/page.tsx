import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAnyRole } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";
import PageHeader from "@/components/ui/PageHeader";
import SectionCard from "@/components/ui/SectionCard";
import StatCard from "@/components/ui/StatCard";
import {
  archiveTeacherInstead,
  deleteTeacherPermanently,
} from "./actions";

type Teacher = {
  id: string;
  display_name: string;
  is_active: boolean;
  inactive_at: string | null;
  inactive_reason: string | null;
};

type DeleteTeacherPageProps = {
  params: Promise<{
    id: string;
  }>;
  searchParams: Promise<{
    error?: string;
  }>;
};

export default async function DeleteTeacherPage({
  params,
  searchParams,
}: DeleteTeacherPageProps) {
  await requireAnyRole("admin");

  const { id } = await params;
  const { error } = await searchParams;

  const [teacherResponse, activeAssignmentsResponse, allAssignmentsResponse] =
    await Promise.all([
      supabaseAdmin
        .from("teachers")
        .select("id, display_name, is_active, inactive_at, inactive_reason")
        .eq("id", id)
        .maybeSingle(),

      supabaseAdmin
        .from("class_teacher_assignments")
        .select("teacher_id", { count: "exact", head: true })
        .eq("teacher_id", id)
        .eq("is_active", true),

      supabaseAdmin
        .from("class_teacher_assignments")
        .select("teacher_id", { count: "exact", head: true })
        .eq("teacher_id", id),
    ]);

  if (teacherResponse.error || !teacherResponse.data) {
    notFound();
  }

  const teacher = teacherResponse.data as Teacher;

  const databaseError =
    activeAssignmentsResponse.error || allAssignmentsResponse.error;

  if (databaseError) {
    console.error("[Öğretmen silme sayfası hatası]", {
      activeAssignmentsError: activeAssignmentsResponse.error,
      allAssignmentsError: allAssignmentsResponse.error,
    });
  }

  const activeAssignmentCount = activeAssignmentsResponse.count ?? 0;
  const allAssignmentCount = allAssignmentsResponse.count ?? 0;

  const canDeletePermanently = !databaseError && allAssignmentCount === 0;

  return (
    <main className="min-h-screen bg-slate-100 p-6 text-slate-900 md:p-10">
      <div className="mx-auto max-w-5xl">
        <PageHeader
          eyebrow="GÜVENLİ SİLME KONTROLÜ"
          title={teacher.display_name}
          description="Öğretmeni tamamen silmeden önce mevcut ve geçmiş sınıf görevleri kontrol edilir."
          actions={
            <Link
              href="/ogretmenler"
              className="inline-flex h-11 items-center justify-center rounded-xl border border-slate-200 bg-white px-5 text-sm font-bold text-slate-700 transition hover:bg-slate-100"
            >
              Öğretmenlere Dön
            </Link>
          }
        />

        {error && (
          <div className="mb-6 rounded-xl border border-red-200 bg-red-50 p-4 text-red-800">
            <p className="font-bold">İşlem tamamlanamadı.</p>
            <p className="mt-1 text-sm">{error}</p>
          </div>
        )}

        {databaseError && (
          <div className="mb-6 rounded-xl border border-red-200 bg-red-50 p-4 text-red-800">
            <p className="font-bold">Bağlı görevler kontrol edilemedi.</p>
            <p className="mt-1 text-sm">
              VS Code terminalindeki hata mesajını kontrol et.
            </p>
          </div>
        )}

        <section className="mb-8 grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
          <StatCard
            title="AKTİF GÖREV"
            value={activeAssignmentCount.toString()}
            description="Şu anda devam eden sınıf görevleri"
            tone={activeAssignmentCount > 0 ? "red" : "emerald"}
          />

          <StatCard
            title="TOPLAM GÖREV GEÇMİŞİ"
            value={allAssignmentCount.toString()}
            description="Aktif veya geçmiş tüm görev kayıtları"
            tone={allAssignmentCount > 0 ? "amber" : "emerald"}
          />

          <StatCard
            title="ÖĞRETMEN DURUMU"
            value={teacher.is_active ? "Aktif" : "Pasif"}
            description={
              teacher.is_active
                ? "Öğretmen aktif listelerde görünür."
                : "Öğretmen arşivde tutuluyor."
            }
            tone={teacher.is_active ? "brand" : "slate"}
          />
        </section>

        {canDeletePermanently ? (
          <SectionCard
            eyebrow="TAM SİLME MÜMKÜN"
            title="Bu öğretmen tamamen silinebilir"
            description="Bu öğretmenin mevcut veya geçmiş sınıf görevi bulunmadığı için sistemden tamamen kaldırılabilir."
          >
            <div className="rounded-2xl border border-red-200 bg-red-50 p-5 text-red-900">
              <p className="font-black">Dikkat</p>
              <p className="mt-2 text-sm leading-6">
                Bu işlem geri alınamaz. Öğretmen kaydı sistemden tamamen
                silinir.
              </p>
            </div>

            <form action={deleteTeacherPermanently} className="mt-6 space-y-5">
              <input type="hidden" name="teacherId" value={teacher.id} />

              <label className="flex gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-4 text-sm font-semibold text-slate-700">
                <input
                  type="checkbox"
                  name="confirmDelete"
                  className="mt-1 h-4 w-4 rounded border-slate-300"
                />

                <span>
                  {teacher.display_name} adlı öğretmeni tamamen silmek
                  istediğimi onaylıyorum.
                </span>
              </label>

              <div className="flex flex-col-reverse gap-3 border-t border-slate-200 pt-6 sm:flex-row sm:justify-end">
                <Link
                  href="/ogretmenler"
                  className="inline-flex h-11 items-center justify-center rounded-xl border border-slate-200 bg-white px-5 text-sm font-bold text-slate-700 transition hover:bg-slate-100"
                >
                  Vazgeç
                </Link>

                <button
                  type="submit"
                  className="inline-flex h-11 items-center justify-center rounded-xl bg-red-700 px-6 text-sm font-black text-white transition hover:bg-red-800"
                >
                  Öğretmeni Tamamen Sil
                </button>
              </div>
            </form>
          </SectionCard>
        ) : (
          <SectionCard
            eyebrow="TAM SİLME ENGELLENDİ"
            title="Bu öğretmen tamamen silinemez"
            description="Sınıf görevi geçmişi bulunan öğretmenler sistemden tamamen kaldırılmamalıdır. Bunun yerine öğretmen pasife alınır ve geçmiş görev bilgileri korunur."
          >
            <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5 text-amber-950">
              <p className="font-black">Neden tam silinemez?</p>
              <p className="mt-2 text-sm leading-6">
                Bu öğretmenin geçmiş veya mevcut sınıf görevi bulunuyor. Bu
                bilgiler eğitim geçmişi ve görev takibi için korunmalıdır.
              </p>
            </div>

            <form action={archiveTeacherInstead} className="mt-6 space-y-5">
              <input type="hidden" name="teacherId" value={teacher.id} />

              <div>
                <label
                  htmlFor="inactiveReason"
                  className="mb-2.5 block text-sm font-black tracking-wide text-slate-700"
                >
                  Pasife alma nedeni
                </label>

                <textarea
                  id="inactiveReason"
                  name="inactiveReason"
                  rows={4}
                  defaultValue="Dönem sonu / öğretmen görevi sona erdi."
                  className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none transition focus:border-amber-500 focus:ring-2 focus:ring-amber-100"
                />
              </div>

              <div className="flex flex-col-reverse gap-3 border-t border-slate-200 pt-6 sm:flex-row sm:justify-end">
                <Link
                  href="/ogretmenler"
                  className="inline-flex h-11 items-center justify-center rounded-xl border border-slate-200 bg-white px-5 text-sm font-bold text-slate-700 transition hover:bg-slate-100"
                >
                  Vazgeç
                </Link>

                <button
                  type="submit"
                  className="inline-flex h-11 items-center justify-center rounded-xl bg-amber-600 px-6 text-sm font-black text-white transition hover:bg-amber-700"
                >
                  Öğretmeni Pasife Al
                </button>
              </div>
            </form>
          </SectionCard>
        )}
      </div>
    </main>
  );
}