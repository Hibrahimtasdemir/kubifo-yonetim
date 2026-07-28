import Link from "next/link";
import { requireAnyRole } from "@/lib/auth";
import PageHeader from "@/components/ui/PageHeader";
import SectionCard from "@/components/ui/SectionCard";
import { createClassRoom } from "./actions";

type NewClassPageProps = {
  searchParams: Promise<{
    error?: string;
  }>;
};

export default async function NewClassPage({
  searchParams,
}: NewClassPageProps) {
  await requireAnyRole("admin");

  const { error } = await searchParams;

  return (
    <main className="min-h-screen bg-slate-100 p-6 text-slate-900 md:p-10">
      <div className="mx-auto max-w-4xl">
        <PageHeader
          eyebrow="SINIF YÖNETİMİ"
          title="Yeni Sınıf Ekle"
          description="Belirli bir ders gününde kullanılacak yeni sınıfı oluştur. Öğretmen ataması daha sonra sınıf detayından yapılabilir."
          actions={
            <Link
              href="/siniflar"
              className="inline-flex h-11 items-center justify-center rounded-xl border border-slate-200 bg-white px-5 text-sm font-bold text-slate-700 transition hover:bg-slate-100"
            >
              Sınıflara Dön
            </Link>
          }
        />

        {error && (
          <div className="mb-6 rounded-xl border border-red-200 bg-red-50 p-4 text-red-800">
            <p className="font-bold">Sınıf kaydedilemedi.</p>
            <p className="mt-1 text-sm">{error}</p>
          </div>
        )}

        <SectionCard
          eyebrow="YENİ KAYIT"
          title="Sınıf Bilgileri"
          description="Bu bilgiler sınıf listesinde, sınıf detayında ve yoklama ekranlarında kullanılacak."
        >
          <form action={createClassRoom} className="space-y-6">
            <div className="grid gap-5 md:grid-cols-2">
              <div className="md:col-span-2">
                <label
                  htmlFor="name"
                  className="mb-2.5 block text-sm font-black tracking-wide text-slate-700"
                >
                  Sınıf adı
                </label>

                <input
                  id="name"
                  name="name"
                  type="text"
                  required
                  placeholder="Örn. 8-9 Yaş Grubu"
                  className="h-12 w-full rounded-xl border border-slate-200 bg-white px-4 text-sm outline-none transition focus:border-violet-500 focus:ring-2 focus:ring-violet-100"
                />
              </div>

              <div>
                <label
                  htmlFor="academicYear"
                  className="mb-2.5 block text-sm font-black tracking-wide text-slate-700"
                >
                  Akademik yıl
                </label>

                <input
                  id="academicYear"
                  name="academicYear"
                  type="text"
                  required
                  placeholder="Örn. 2026/2027"
                  className="h-12 w-full rounded-xl border border-slate-200 bg-white px-4 text-sm outline-none transition focus:border-violet-500 focus:ring-2 focus:ring-violet-100"
                />
              </div>

              <div>
                <label
                  htmlFor="meetingDay"
                  className="mb-2.5 block text-sm font-black tracking-wide text-slate-700"
                >
                  Ders günü
                </label>

                <select
                  id="meetingDay"
                  name="meetingDay"
                  defaultValue="Cumartesi"
                  required
                  className="h-12 w-full rounded-xl border border-slate-200 bg-white px-4 text-sm outline-none transition focus:border-violet-500 focus:ring-2 focus:ring-violet-100"
                >
                  <option value="Pazartesi">Pazartesi</option>
                  <option value="Salı">Salı</option>
                  <option value="Çarşamba">Çarşamba</option>
                  <option value="Perşembe">Perşembe</option>
                  <option value="Cuma">Cuma</option>
                  <option value="Cumartesi">Cumartesi</option>
                  <option value="Pazar">Pazar</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="startTime"
                  className="mb-2.5 block text-sm font-black tracking-wide text-slate-700"
                >
                  Başlangıç saati
                </label>

                <input
                  id="startTime"
                  name="startTime"
                  type="time"
                  required
                  defaultValue="10:00"
                  className="h-12 w-full rounded-xl border border-slate-200 bg-white px-4 text-sm outline-none transition focus:border-violet-500 focus:ring-2 focus:ring-violet-100"
                />
              </div>

              <div>
                <label
                  htmlFor="endTime"
                  className="mb-2.5 block text-sm font-black tracking-wide text-slate-700"
                >
                  Bitiş saati
                </label>

                <input
                  id="endTime"
                  name="endTime"
                  type="time"
                  required
                  defaultValue="13:00"
                  className="h-12 w-full rounded-xl border border-slate-200 bg-white px-4 text-sm outline-none transition focus:border-violet-500 focus:ring-2 focus:ring-violet-100"
                />
              </div>

              <div className="md:col-span-2">
                <label
                  htmlFor="room"
                  className="mb-2.5 block text-sm font-black tracking-wide text-slate-700"
                >
                  Derslik
                </label>

                <input
                  id="room"
                  name="room"
                  type="text"
                  placeholder="Örn. Derslik 1"
                  className="h-12 w-full rounded-xl border border-slate-200 bg-white px-4 text-sm outline-none transition focus:border-violet-500 focus:ring-2 focus:ring-violet-100"
                />
              </div>

              <div className="md:col-span-2">
                <label
                  htmlFor="notes"
                  className="mb-2.5 block text-sm font-black tracking-wide text-slate-700"
                >
                  Not
                </label>

                <textarea
                  id="notes"
                  name="notes"
                  rows={4}
                  placeholder="Bu sınıfla ilgili ek bilgi varsa yazabilirsin."
                  className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none transition focus:border-violet-500 focus:ring-2 focus:ring-violet-100"
                />
              </div>
            </div>

            <div className="rounded-2xl border border-violet-100 bg-violet-50 p-4 text-sm leading-6 text-violet-900">
              <p className="font-bold">Bilgi</p>
              <p className="mt-1">
                Bu işlem yalnızca sınıfı oluşturur. Öğretmen ataması ve
                öğrencilerin bu sınıfa bağlanması ayrı adımlarla yapılır.
              </p>
            </div>

            <div className="flex flex-col-reverse gap-3 border-t border-slate-200 pt-6 sm:flex-row sm:justify-end">
              <Link
                href="/siniflar"
                className="inline-flex h-11 items-center justify-center rounded-xl border border-slate-200 bg-white px-5 text-sm font-bold text-slate-700 transition hover:bg-slate-100"
              >
                Vazgeç
              </Link>

              <button
                type="submit"
                className="inline-flex h-11 items-center justify-center rounded-xl bg-violet-600 px-6 text-sm font-bold text-white transition hover:bg-violet-700"
              >
                Sınıfı Kaydet
              </button>
            </div>
          </form>
        </SectionCard>
      </div>
    </main>
  );
}