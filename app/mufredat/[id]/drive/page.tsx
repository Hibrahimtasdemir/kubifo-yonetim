import Link from "next/link";
import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import PageHeader from "@/components/ui/PageHeader";
import StatusPill from "@/components/ui/StatusPill";
import ToastNotification from "@/components/ui/ToastNotification";
import BulkDriveMappingForm from "./BulkDriveMappingForm";
import { requireAnyRole } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";
import {
  removeCurriculumWeekDriveLink,
  saveCurriculumWeekDriveLink,
} from "./drive-actions";

type CurriculumDrivePageProps = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ status?: string; notice?: string }>;
};

type CurriculumProgram = {
  id: string;
  title: string;
  total_weeks: number;
};

type CurriculumWeek = {
  id: string;
  week_number: number;
  main_theme: string;
  drive_folder_url: string | null;
  drive_folder_id: string | null;
  drive_folder_updated_at: string | null;
};

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const copyByLocale = {
  tr: {
    title: "Google Drive hafta eşleştirmesi",
    description:
      "Her müfredat haftasını öğretmenin derste kullanacağı resmî Google Drive klasörüne bağlayın.",
    back: "Müfredata Dön",
    linked: "Bağlı hafta",
    missing: "Eksik hafta",
    total: "Toplam hafta",
    instructionsTitle: "Nasıl çalışır?",
    instructions:
      "Drive yöneticisi öğretmenlerin Google hesaplarına erişim vermeye devam eder. Buraya her haftanın klasör bağlantısını yapıştırmanız yeterlidir; KUBIFO dosyaları kopyalamaz veya Drive izinlerini değiştirmez.",
    week: "Hafta",
    currentLink: "Mevcut klasörü aç",
    noLink: "Henüz Drive klasörü bağlanmadı.",
    urlLabel: "Google Drive klasör bağlantısı",
    urlPlaceholder: "https://drive.google.com/drive/folders/...",
    save: "Bağlantıyı Kaydet",
    update: "Bağlantıyı Güncelle",
    remove: "Bağlantıyı Kaldır",
    linkedBadge: "Drive bağlı",
    missingBadge: "Bağlantı eksik",
    lastUpdated: "Son güncelleme",
    databaseErrorTitle: "Drive eşleştirmeleri alınamadı",
    databaseErrorDescription:
      "Veritabanı bağlantısını ve migration durumunu kontrol edip yeniden deneyin.",
    statuses: {
      saved: "Drive klasörü haftaya başarıyla bağlandı.",
      removed: "Drive klasörü bağlantısı kaldırıldı.",
      "invalid-url":
        "Geçerli bir Google Drive klasör bağlantısı girin. Dosya bağlantıları kabul edilmez.",
      "save-error": "Drive bağlantısı kaydedilemedi. Lütfen yeniden deneyin.",
      "remove-error": "Drive bağlantısı kaldırılamadı. Lütfen yeniden deneyin.",
      "context-error": "Müfredat haftası doğrulanamadı.",
      "bulk-saved": "Drive klasör bağlantıları toplu olarak kaydedildi.",
      "bulk-invalid":
        "Toplu eşleştirme doğrulanamadı. Hatalı satırları düzeltip yeniden deneyin.",
      "bulk-save-error":
        "Drive bağlantıları toplu kaydedilemedi. Hiçbir hafta değiştirilmedi.",
    },
  },
  de: {
    title: "Google-Drive-Zuordnung pro Woche",
    description:
      "Verknüpfen Sie jede Lehrplanwoche mit dem offiziellen Google-Drive-Ordner für den Unterricht.",
    back: "Zurück zum Lehrplan",
    linked: "Verknüpfte Wochen",
    missing: "Fehlende Wochen",
    total: "Wochen insgesamt",
    instructionsTitle: "Wie funktioniert es?",
    instructions:
      "Die Drive-Administration verwaltet weiterhin den Zugriff der Google-Konten. Hier wird nur der jeweilige Wochenordner hinterlegt; KUBIFO kopiert keine Dateien und ändert keine Drive-Berechtigungen.",
    week: "Woche",
    currentLink: "Aktuellen Ordner öffnen",
    noLink: "Noch kein Drive-Ordner verknüpft.",
    urlLabel: "Google-Drive-Ordnerlink",
    urlPlaceholder: "https://drive.google.com/drive/folders/...",
    save: "Link speichern",
    update: "Link aktualisieren",
    remove: "Link entfernen",
    linkedBadge: "Drive verknüpft",
    missingBadge: "Link fehlt",
    lastUpdated: "Zuletzt aktualisiert",
    databaseErrorTitle: "Drive-Zuordnungen konnten nicht geladen werden",
    databaseErrorDescription:
      "Prüfen Sie die Datenbankverbindung und den Migrationsstand und versuchen Sie es erneut.",
    statuses: {
      saved: "Der Drive-Ordner wurde erfolgreich mit der Woche verknüpft.",
      removed: "Die Drive-Verknüpfung wurde entfernt.",
      "invalid-url":
        "Geben Sie einen gültigen Google-Drive-Ordnerlink ein. Dateilinks werden nicht akzeptiert.",
      "save-error":
        "Der Drive-Link konnte nicht gespeichert werden. Bitte versuchen Sie es erneut.",
      "remove-error":
        "Der Drive-Link konnte nicht entfernt werden. Bitte versuchen Sie es erneut.",
      "context-error": "Die Lehrplanwoche konnte nicht validiert werden.",
      "bulk-saved": "Die Drive-Ordnerlinks wurden gesammelt gespeichert.",
      "bulk-invalid":
        "Die Sammelzuordnung konnte nicht validiert werden. Korrigieren Sie die fehlerhaften Zeilen.",
      "bulk-save-error":
        "Die Drive-Links konnten nicht gespeichert werden. Es wurde keine Woche geändert.",
    },
  },
} as const;

function formatDate(value: string, locale: string) {
  return new Intl.DateTimeFormat(locale === "de" ? "de-DE" : "tr-TR", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

export default async function CurriculumDrivePage({
  params,
  searchParams,
}: CurriculumDrivePageProps) {
  await requireAnyRole("admin");

  const [{ id }, resolvedSearchParams, locale, auditT] = await Promise.all([
    params,
    searchParams,
    getLocale(),
    getTranslations("FinalI18nAudit9.drivePage"),
  ]);

  if (!UUID_PATTERN.test(id)) {
    notFound();
  }

  const copy = {
    ...(locale === "de" ? copyByLocale.de : copyByLocale.tr),
    eyebrow: auditT("eyebrow"),
  };

  const [programResponse, weeksResponse] = await Promise.all([
    supabaseAdmin
      .from("curriculum_programs")
      .select("id, title, total_weeks")
      .eq("id", id)
      .maybeSingle(),
    supabaseAdmin
      .from("curriculum_weeks")
      .select(
        "id, week_number, main_theme, drive_folder_url, drive_folder_id, drive_folder_updated_at",
      )
      .eq("curriculum_program_id", id)
      .order("week_number"),
  ]);

  if (!programResponse.data && !programResponse.error) {
    notFound();
  }

  const databaseError = programResponse.error || weeksResponse.error;

  if (databaseError) {
    console.error("[Müfredat Drive eşleştirmeleri alınamadı]", {
      programError: programResponse.error
        ? {
            code: programResponse.error.code,
            message: programResponse.error.message,
          }
        : null,
      weeksError: weeksResponse.error
        ? {
            code: weeksResponse.error.code,
            message: weeksResponse.error.message,
          }
        : null,
    });
  }

  const program = programResponse.data as CurriculumProgram | null;
  const weeks = (weeksResponse.data ?? []) as CurriculumWeek[];

  if (!program) {
    return (
      <main className="min-h-screen bg-slate-100 p-4 text-slate-900 sm:p-6 md:p-10">
        <div className="mx-auto max-w-[1500px]">
          <PageHeader
            eyebrow={copy.eyebrow}
            title={copy.databaseErrorTitle}
            description={copy.databaseErrorDescription}
            actions={
              <Link
                href="/mufredat"
                className="inline-flex min-h-11 items-center justify-center rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-black text-slate-700 transition hover:bg-slate-50"
              >
                {copy.back}
              </Link>
            }
          />
        </div>
      </main>
    );
  }

  const linkedCount = weeks.filter((week) => week.drive_folder_url).length;
  const missingCount = Math.max(program.total_weeks - linkedCount, 0);
  const status =
    typeof resolvedSearchParams.status === "string"
      ? resolvedSearchParams.status
      : undefined;
  const statusMessage =
    status && status in copy.statuses
      ? copy.statuses[status as keyof typeof copy.statuses]
      : null;
  const statusIsSuccess =
    status === "saved" || status === "removed" || status === "bulk-saved";
  const noticeKey =
    typeof resolvedSearchParams.notice === "string"
      ? resolvedSearchParams.notice
      : status;

  return (
    <main className="min-h-screen bg-slate-100 p-4 text-slate-900 sm:p-6 md:p-10">
      <div className="mx-auto max-w-[1500px]">
        <PageHeader
          eyebrow={copy.eyebrow}
          title={copy.title}
          description={program.title + " · " + copy.description}
          actions={
            <Link
              href={"/mufredat/" + program.id}
              className="inline-flex min-h-11 items-center justify-center rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-black text-slate-700 transition hover:border-[#264253]/30 hover:bg-slate-50 hover:text-[#264253]"
            >
              {copy.back}
            </Link>
          }
        />

        {statusMessage && (
          <ToastNotification
            key={noticeKey}
            type={statusIsSuccess ? "success" : "error"}
            title={statusMessage}
          />
        )}

        {databaseError && (
          <div className="mb-6 rounded-2xl border border-red-200 bg-red-50 p-4 text-red-800">
            <p className="font-black">{copy.databaseErrorTitle}</p>
            <p className="mt-1 text-sm leading-6">
              {copy.databaseErrorDescription}
            </p>
          </div>
        )}

        <section className="mb-6 grid gap-4 sm:grid-cols-3">
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-5">
            <p className="text-xs font-black tracking-[0.12em] text-emerald-700">
              {copy.linked}
            </p>
            <p className="mt-2 text-3xl font-black text-emerald-950">
              {linkedCount}
            </p>
          </div>
          <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5">
            <p className="text-xs font-black tracking-[0.12em] text-amber-700">
              {copy.missing}
            </p>
            <p className="mt-2 text-3xl font-black text-amber-950">
              {missingCount}
            </p>
          </div>
          <div className="rounded-2xl border border-blue-200 bg-blue-50 p-5">
            <p className="text-xs font-black tracking-[0.12em] text-blue-700">
              {copy.total}
            </p>
            <p className="mt-2 text-3xl font-black text-blue-950">
              {program.total_weeks}
            </p>
          </div>
        </section>

        <section className="mb-6 rounded-2xl border border-blue-200 bg-blue-50 p-5">
          <h2 className="font-black text-blue-950">{copy.instructionsTitle}</h2>
          <p className="mt-2 max-w-5xl text-sm font-semibold leading-6 text-blue-800">
            {copy.instructions}
          </p>
        </section>

        <BulkDriveMappingForm
          programId={program.id}
          locale={locale}
          weeks={weeks.map((week) => ({
            weekNumber: week.week_number,
            mainTheme: week.main_theme,
          }))}
        />

        <section className="grid gap-4">
          {weeks.map((week) => {
            const isLinked = Boolean(week.drive_folder_url);

            return (
              <article
                id={"week-" + week.id}
                key={week.id}
                className="scroll-mt-6 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5"
              >
                <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-lg font-black text-slate-950">
                        {copy.week} {week.week_number}
                      </h2>
                      <StatusPill tone={isLinked ? "success" : "warning"}>
                        {isLinked ? copy.linkedBadge : copy.missingBadge}
                      </StatusPill>
                    </div>
                    <p className="mt-1 break-words text-sm font-semibold text-slate-600">
                      {week.main_theme}
                    </p>
                    {week.drive_folder_updated_at && (
                      <p className="mt-2 text-xs font-semibold text-slate-500">
                        {copy.lastUpdated}:{" "}
                        {formatDate(week.drive_folder_updated_at, locale)}
                      </p>
                    )}
                  </div>

                  {week.drive_folder_url ? (
                    <a
                      href={week.drive_folder_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex h-12 shrink-0 items-center justify-center rounded-xl border border-blue-200 bg-blue-50 px-4 py-2.5 text-sm font-black text-blue-800 transition hover:bg-blue-100"
                    >
                      {copy.currentLink} ↗
                    </a>
                  ) : (
                    <p className="rounded-xl bg-slate-100 px-4 py-3 text-sm font-semibold text-slate-500">
                      {copy.noLink}
                    </p>
                  )}
                </div>

                <form
                  action={saveCurriculumWeekDriveLink}
                  className="mt-4 grid gap-3 border-t border-slate-200 pt-4 lg:grid-cols-[minmax(0,1fr)_15rem]"
                >
                  <input type="hidden" name="programId" value={program.id} />
                  <input type="hidden" name="weekId" value={week.id} />
                  <label className="grid gap-2">
                    <span className="text-xs font-black tracking-[0.08em] text-slate-600">
                      {copy.urlLabel}
                    </span>
                    <input
                      type="url"
                      name="driveFolderUrl"
                      required
                      defaultValue={week.drive_folder_url ?? ""}
                      placeholder={copy.urlPlaceholder}
                      autoComplete="off"
                      className="h-12 w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm font-semibold text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:ring-4 focus:ring-blue-100"
                    />
                  </label>
                  <button
                    type="submit"
                    className="min-h-12 w-full self-end rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-black text-white transition hover:bg-blue-700"
                  >
                    {isLinked ? copy.update : copy.save}
                  </button>
                </form>

                {isLinked && (
                  <form
                    action={removeCurriculumWeekDriveLink}
                    className="mt-3 flex justify-stretch lg:justify-end"
                  >
                    <input type="hidden" name="programId" value={program.id} />
                    <input type="hidden" name="weekId" value={week.id} />
                    <button
                      type="submit"
                      className="min-h-12 w-full rounded-xl border border-red-200 bg-red-50 px-5 py-2.5 text-sm font-black text-red-700 transition hover:bg-red-100 lg:w-60"
                    >
                      {copy.remove}
                    </button>
                  </form>
                )}
              </article>
            );
          })}
        </section>
      </div>
    </main>
  );
}
