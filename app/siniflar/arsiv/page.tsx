import Link from "next/link";
import { getLocale } from "next-intl/server";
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
function getArchiveSuccessMessage(success: string | undefined, isGerman: boolean) {
  const messages: Record<string, string> = {
    "class-deleted": isGerman ? "Klasse wurde vollständig gelöscht." : "Sınıf tamamen silindi.",
  };

  return success ? messages[success] : null;
}
function getArchiveErrorMessage(error: string | undefined, isGerman: boolean) {
  const messages: Record<string, string> = {
    "class-not-found": isGerman ? "Archivierte Klasse wurde nicht gefunden." : "Arşivlenmiş sınıf bulunamadı.",
    "class-already-active": isGerman ? "Diese Klasse ist bereits aktiv." : "Bu sınıf zaten aktif durumda.",
    "class-restore-failed":
      isGerman ? "Klasse konnte nicht reaktiviert werden. Bitte erneut versuchen." : "Sınıf yeniden aktifleştirilemedi. Lütfen tekrar dene.",
    "class-delete-confirmation-required":
      isGerman ? "Zum vollständigen Löschen muss das Bestätigungsfeld markiert werden." : "Sınıfı tamamen silmek için onay kutusunu işaretlemelisin.",
    "class-must-be-archived":
      isGerman ? "Eine aktive Klasse kann nicht direkt gelöscht werden. Sie muss zuerst archiviert werden." : "Aktif sınıf doğrudan silinemez. Önce arşive almalısın.",
    "class-related-records-update-failed":
      isGerman ? "Verknüpfte Schüler- oder Lehrkrafteinträge konnten nicht aktualisiert werden." : "Sınıfa bağlı öğrenci veya öğretmen kayıtları düzenlenemedi.",
    "class-delete-failed":
      isGerman ? "Klasse konnte nicht vollständig gelöscht werden. Bitte verknüpfte Einträge prüfen." : "Sınıf tamamen silinemedi. Bağlı kayıtları kontrol et.",
  };

  return error
    ? messages[error] ?? (isGerman ? "Beim Vorgang ist ein Fehler aufgetreten." : "İşlem sırasında bir hata oluştu.")
    : null;
}

export default async function ArchivedClassesPage({
  searchParams,
}: ArchivedClassesPageProps) {
  await requireAnyRole("admin");

  const locale = await getLocale();
  const isGerman = locale === "de";

  const { success, error } = await searchParams;

const successMessage = getArchiveSuccessMessage(success, isGerman);
const errorMessage = getArchiveErrorMessage(error, isGerman);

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
          eyebrow={isGerman ? "KLASSENVERWALTUNG" : "SINIF YÖNETİMİ"}
          title={isGerman ? "Archivierte Klassen" : "Arşivlenmiş Sınıflar"}
          description={isGerman ? "Aus dem aktiven Programm entfernte Klassen anzeigen und bei Bedarf reaktivieren." : "Aktif programdan kaldırılmış sınıfları görüntüle ve gerektiğinde yeniden aktifleştir."}
          actions={
            <Link
              href="/siniflar"
              className="inline-flex h-11 items-center justify-center rounded-xl border border-slate-200 bg-white px-5 text-sm font-bold text-slate-700 transition hover:bg-slate-100"
            >
              {isGerman ? "Zurück zu aktiven Klassen" : "Aktif Sınıflara Dön"}
            </Link>
          }
        />
        {successMessage && (
  <ToastNotification
    key={success}
    type="success"
    title={successMessage}
    description={isGerman ? "Klasse und zugehörige Klassenverknüpfungen wurden aus dem System entfernt." : "Sınıf kaydı ve bağlı sınıf bağlantıları sistemden kaldırıldı."}
  />
)}

        {errorMessage && (
          <ToastNotification
            key={error}
            type="error"
            title={isGerman ? "Vorgang konnte nicht abgeschlossen werden." : "İşlem tamamlanamadı."}
            description={errorMessage}
          />
        )}

        {databaseError && (
          <div className="mb-6 rounded-xl border border-red-200 bg-red-50 p-4 text-red-800">
            <p className="font-bold">
              {isGerman ? "Archivierte Klassen konnten nicht geladen werden." : "Arşivlenmiş sınıflar alınamadı."}
            </p>

            <p className="mt-1 text-sm">
              {isGerman ? "Bitte prüfe die Fehlermeldung im Terminal." : "Terminaldeki hata mesajını kontrol et."}
            </p>
          </div>
        )}

        <SectionCard
          eyebrow={isGerman ? "KLASSENARCHIV" : "SINIF ARŞİVİ"}
          title={isGerman ? "Klassen im Archiv" : "Arşivdeki Sınıflar"}
          description={isGerman ? `Insgesamt ${archivedClasses.length} archivierte Klassen.` : `Toplam ${archivedClasses.length} arşivlenmiş sınıf bulunuyor.`}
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
                        {isGerman ? "ARCHIVIERT" : "ARŞİVLENDİ"}
                      </p>

                      <h2 className="mt-2 text-xl font-black">
                        {classRoom.name}
                      </h2>

                      <p className="mt-1 text-sm text-slate-500">
                        {classRoom.academic_year}
                      </p>
                    </div>

                    <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold text-slate-600">
                      {isGerman ? "Inaktiv" : "Pasif"}
                    </span>
                  </div>

                  <div className="mt-5 space-y-4 text-sm">
                    <div>
                      <p className="text-slate-500">{isGerman ? "Unterrichtszeit" : "Ders zamanı"}</p>

                      <p className="mt-1 font-bold">
                        {classRoom.meeting_day}{" "}
                        {classRoom.start_time.slice(0, 5)}–
                        {classRoom.end_time.slice(0, 5)}
                      </p>
                    </div>

                    <div>
                      <p className="text-slate-500">{isGerman ? "Unterrichtsraum" : "Derslik"}</p>

                      <p className="mt-1 font-bold">
                        {classRoom.room ?? (isGerman ? "Nicht angegeben" : "Belirtilmemiş")}
                      </p>
                    </div>

                    {classRoom.notes && (
                      <div>
                        <p className="text-slate-500">{isGerman ? "Notiz" : "Not"}</p>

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
                      {isGerman ? "Reaktivieren" : "Yeniden Aktifleştir"}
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
      {isGerman ? "Ich bestätige, dass ich diese Klasse dauerhaft löschen möchte." : "Bu sınıfı kalıcı olarak silmek istediğimi onaylıyorum."}
    </span>
  </label>

  <button
    type="submit"
    className="mt-4 inline-flex h-11 w-full items-center justify-center rounded-xl bg-red-700 px-4 text-sm font-bold text-white transition hover:bg-red-800"
  >
    {isGerman ? "Vollständig löschen" : "Tamamen Sil"}
  </button>
</form>
                </article>
              ))}
            </div>
          ) : (
            <EmptyState
              title={isGerman ? "Keine archivierten Klassen vorhanden" : "Arşivlenmiş sınıf bulunmuyor"}
              description={isGerman ? "Archivierte Klassen werden auf dieser Seite angezeigt." : "Arşive alınan sınıflar bu sayfada görüntülenecek."}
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