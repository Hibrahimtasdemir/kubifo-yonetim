import Link from "next/link";
import { requireAnyRole } from "@/lib/auth";
import PageHeader from "@/components/ui/PageHeader";
import SectionCard from "@/components/ui/SectionCard";
import { createTeacher } from "./actions";

type NewTeacherPageProps = {
  searchParams: Promise<{
    error?: string;
  }>;
};

export default async function NewTeacherPage({
  searchParams,
}: NewTeacherPageProps) {
  await requireAnyRole("admin");

  const { error } = await searchParams;

  return (
    <main className="min-h-screen bg-slate-100 p-6 text-slate-900 md:p-10">
      <div className="mx-auto max-w-3xl">
        <PageHeader
          eyebrow="ÖĞRETMEN YÖNETİMİ"
          title="Yeni Öğretmen Ekle"
          description="Dernekte görev alacak öğretmeni sisteme ekle. Sınıf görevi daha sonra sınıf detayından tanımlanabilir."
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
            <p className="font-bold">Öğretmen kaydedilemedi.</p>
            <p className="mt-1 text-sm">{error}</p>
          </div>
        )}

        <SectionCard
          eyebrow="YENİ KAYIT"
          title="Öğretmen Bilgileri"
          description="Öğretmen adı soyadı uygulamada öğretmen kartlarında, sınıf görevlerinde ve yoklama akışında görünecek."
        >
          <form action={createTeacher} className="space-y-6">
            <div>
              <label
                htmlFor="displayName"
                className="mb-2.5 block text-sm font-black tracking-wide text-slate-700"
              >
                Öğretmen adı soyadı
              </label>

              <input
                id="displayName"
                name="displayName"
                type="text"
                required
                placeholder="Örn. Ahmet Yılmaz"
                className="h-12 w-full rounded-xl border border-slate-200 bg-white px-4 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
              />
            </div>

            <div className="rounded-2xl border border-blue-100 bg-blue-50 p-4 text-sm leading-6 text-blue-900">
              <p className="font-bold">Bilgi</p>
              <p className="mt-1">
                Bu işlem yalnızca öğretmeni oluşturur. Öğretmeni bir sınıfa
                bağlamak için sonraki adımda sınıf detayından “Öğretmen Ata”
                işlemini ekleyeceğiz.
              </p>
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
                className="inline-flex h-11 items-center justify-center rounded-xl bg-blue-600 px-6 text-sm font-bold text-white transition hover:bg-blue-700"
              >
                Öğretmeni Kaydet
              </button>
            </div>
          </form>
        </SectionCard>
      </div>
    </main>
  );
}