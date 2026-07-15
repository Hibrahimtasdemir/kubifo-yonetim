import Link from "next/link";
import { requireAnyRole } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";
import PageHeader from "@/components/ui/PageHeader";
import SectionCard from "@/components/ui/SectionCard";
import EmptyState from "@/components/ui/EmptyState";
import ToastNotification from "@/components/ui/ToastNotification";
import { deleteArchivedClass, restoreArchivedClass,} from "./actions";

type ArchivedClass = {
  id: string;
  name: string;
  academic_year: string;
  meeting_day: string;
  start_time: string;
  end_time: string;
  room: string | null;
  notes: string | null;
};

type ArchivedClassesPageProps = {
  searchParams: Promise<{
    success?: string;
    error?: string;
  }>;
};
function getArchiveSuccessMessage(success?: string) {
  const messages: Record<string, string> = {
    "class-deleted": "Sınıf tamamen silindi.",
  };

  return success ? messages[success] : null;
}
function getArchiveErrorMessage(error?: string) {
  const messages: Record<string, string> = {
    "class-not-found": "Arşivlenmiş sınıf bulunamadı.",
    "class-already-active": "Bu sınıf zaten aktif durumda.",
    "class-restore-failed":
      "Sınıf yeniden aktifleştirilemedi. Lütfen tekrar dene.",
    "class-delete-confirmation-required":
      "Sınıfı tamamen silmek için onay kutusunu işaretlemelisin.",
    "class-must-be-archived":
      "Aktif sınıf doğrudan silinemez. Önce arşive almalısın.",
    "class-related-records-update-failed":
      "Sınıfa bağlı öğrenci veya öğretmen kayıtları düzenlenemedi.",
    "class-delete-failed":
      "Sınıf tamamen silinemedi. Bağlı kayıtları kontrol et.",
  };

  return error
    ? messages[error] ?? "İşlem sırasında bir hata oluştu."
    : null;
}

export default async function ArchivedClassesPage({
  searchParams,
}: ArchivedClassesPageProps) {
  await requireAnyRole("admin");

  const { success, error } = await searchParams;

const successMessage = getArchiveSuccessMessage(success);
const errorMessage = getArchiveErrorMessage(error);

  const { data, error: databaseError } = await supabaseAdmin
    .from("classes")
    .select(
      "id, name, academic_year, meeting_day, start_time, end_time, room, notes"
    )
    .eq("is_active", false)
    .order("name");

  if (databaseError) {
    console.error("[Arşivlenmiş sınıflar alınamadı]", {
      message: databaseError.message,
      code: databaseError.code,
    });
  }

  const archivedClasses = (data ?? []) as ArchivedClass[];

  return (
    <main className="min-h-screen bg-slate-100 p-6 text-slate-900 md:p-10">
      <div className="mx-auto max-w-[1200px]">
        <PageHeader
          eyebrow="SINIF YÖNETİMİ"
          title="Arşivlenmiş Sınıflar"
          description="Aktif programdan kaldırılmış sınıfları görüntüle ve gerektiğinde yeniden aktifleştir."
          actions={
            <Link
              href="/siniflar"
              className="inline-flex h-11 items-center justify-center rounded-xl border border-slate-200 bg-white px-5 text-sm font-bold text-slate-700 transition hover:bg-slate-100"
            >
              Aktif Sınıflara Dön
            </Link>
          }
        />
        {successMessage && (
  <ToastNotification
    key={success}
    type="success"
    title={successMessage}
    description="Sınıf kaydı ve bağlı sınıf bağlantıları sistemden kaldırıldı."
  />
)}

        {errorMessage && (
          <ToastNotification
            key={error}
            type="error"
            title="İşlem tamamlanamadı."
            description={errorMessage}
          />
        )}

        {databaseError && (
          <div className="mb-6 rounded-xl border border-red-200 bg-red-50 p-4 text-red-800">
            <p className="font-bold">
              Arşivlenmiş sınıflar alınamadı.
            </p>

            <p className="mt-1 text-sm">
              VS Code terminalindeki hata mesajını kontrol et.
            </p>
          </div>
        )}

        <SectionCard
          eyebrow="SINIF ARŞİVİ"
          title="Arşivdeki Sınıflar"
          description={`Toplam ${archivedClasses.length} arşivlenmiş sınıf bulunuyor.`}
        >
          {archivedClasses.length > 0 ? (
            <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
              {archivedClasses.map((classRoom) => (
                <article
                  key={classRoom.id}
                  className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm"
                >
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <p className="text-xs font-black tracking-widest text-amber-700">
                        ARŞİVLENDİ
                      </p>

                      <h2 className="mt-2 text-xl font-black">
                        {classRoom.name}
                      </h2>

                      <p className="mt-1 text-sm text-slate-500">
                        {classRoom.academic_year}
                      </p>
                    </div>

                    <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold text-slate-600">
                      Pasif
                    </span>
                  </div>

                  <div className="mt-5 space-y-4 text-sm">
                    <div>
                      <p className="text-slate-500">Ders zamanı</p>

                      <p className="mt-1 font-bold">
                        {classRoom.meeting_day}{" "}
                        {classRoom.start_time.slice(0, 5)}–
                        {classRoom.end_time.slice(0, 5)}
                      </p>
                    </div>

                    <div>
                      <p className="text-slate-500">Derslik</p>

                      <p className="mt-1 font-bold">
                        {classRoom.room ?? "Belirtilmemiş"}
                      </p>
                    </div>

                    {classRoom.notes && (
                      <div>
                        <p className="text-slate-500">Not</p>

                        <p className="mt-1 line-clamp-3 leading-6 text-slate-700">
                          {classRoom.notes}
                        </p>
                      </div>
                    )}
                  </div>

                  <form
                    action={restoreArchivedClass}
                    className="mt-6 border-t border-slate-200 pt-5"
                  >
                    <input
                      type="hidden"
                      name="classId"
                      value={classRoom.id}
                    />

                    <button
                      type="submit"
                      className="inline-flex h-11 w-full items-center justify-center rounded-xl bg-emerald-600 px-4 text-sm font-bold text-white transition hover:bg-emerald-700"
                    >
                      Yeniden Aktifleştir
                    </button>
                  </form>
                  <form
  action={deleteArchivedClass}
  className="mt-3 rounded-2xl border border-red-200 bg-red-50 p-4"
>
  <input
    type="hidden"
    name="classId"
    value={classRoom.id}
  />

  <label className="flex cursor-pointer items-start gap-3">
    <input
      type="checkbox"
      name="confirmDelete"
      className="mt-1 h-4 w-4 accent-red-600"
    />

    <span className="text-sm font-semibold leading-6 text-red-900">
      Bu sınıfı kalıcı olarak silmek istediğimi onaylıyorum.
    </span>
  </label>

  <button
    type="submit"
    className="mt-4 inline-flex h-11 w-full items-center justify-center rounded-xl bg-red-700 px-4 text-sm font-bold text-white transition hover:bg-red-800"
  >
    Tamamen Sil
  </button>
</form>
                </article>
              ))}
            </div>
          ) : (
            <EmptyState
              title="Arşivlenmiş sınıf bulunmuyor"
              description="Arşive alınan sınıflar bu sayfada görüntülenecek."
              action={
                <Link
                  href="/siniflar"
                  className="inline-flex rounded-xl bg-violet-600 px-5 py-3 font-bold text-white transition hover:bg-violet-700"
                >
                  Aktif Sınıflara Dön
                </Link>
              }
            />
          )}
        </SectionCard>
      </div>
    </main>
  );
}