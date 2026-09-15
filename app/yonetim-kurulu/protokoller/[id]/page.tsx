import Link from "next/link";
import { getLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { hasPermission } from "@/lib/permissions";
import { requirePermission } from "@/lib/auth";
import {
  formatBoardMeetingMinuteFileSize,
  type BoardMeetingMinuteStatus,
} from "@/lib/board/meeting-minutes";
import { supabaseAdmin } from "@/lib/supabase/admin";
import PageHeader from "@/components/ui/PageHeader";
import SectionCard from "@/components/ui/SectionCard";
import StatusPill from "@/components/ui/StatusPill";
import SubmitButton from "@/components/ui/SubmitButton";
import ToastNotification from "@/components/ui/ToastNotification";
import { finalizeBoardMeetingMinute } from "../actions";

type BoardMeetingMinute = {
  id: string;
  meeting_date: string;
  title: string;
  meeting_number: string | null;
  location: string | null;
  attendees: string | null;
  summary: string | null;
  status: BoardMeetingMinuteStatus;
  storage_bucket: string;
  storage_path: string;
  original_file_name: string;
  mime_type: string;
  file_size_bytes: number;
  finalized_at: string | null;
  created_at: string;
};

type BoardMeetingMinuteDetailPageProps = {
  params: Promise<{
    id: string;
  }>;
  searchParams: Promise<{
    success?: string;
    error?: string;
  }>;
};

function formatDate(value: string, locale: string) {
  const date = new Date(`${value}T12:00:00`);

  if (Number.isNaN(date.getTime())) {
    return value;
  }

  return new Intl.DateTimeFormat(locale === "de" ? "de-DE" : "tr-TR", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  }).format(date);
}

function formatDateTime(value: string | null, locale: string) {
  if (!value) {
    return "—";
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "—";
  }

  return new Intl.DateTimeFormat(locale === "de" ? "de-DE" : "tr-TR", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Europe/Berlin",
  }).format(date);
}

function getSuccessMessage(success: string | undefined, isGerman: boolean) {
  const messages: Record<string, string> = {
    created: isGerman ? "Sitzungsprotokoll wurde erfolgreich gespeichert." : "Toplantı protokolü başarıyla kaydedildi.",
    finalized: isGerman ? "Sitzungsprotokoll wurde finalisiert." : "Toplantı protokolü kesinleştirildi.",
    "already-final": isGerman ? "Dieses Protokoll war bereits final." : "Bu protokol zaten kesin durumdaydı.",
  };

  return success ? messages[success] ?? null : null;
}

export default async function BoardMeetingMinuteDetailPage({
  params,
  searchParams,
}: BoardMeetingMinuteDetailPageProps) {
  const currentUser = await requirePermission(
    "association.boardMinutes.view"
  );
  const locale = await getLocale();
  const isGerman = locale === "de";

  const canManage = hasPermission(
    currentUser.role,
    "association.boardMinutes.manage"
  );

  const { id } = await params;
  const { success, error: formError } = await searchParams;

  const { data, error } = await supabaseAdmin
    .from("board_meeting_minutes")
    .select(
      "id, meeting_date, title, meeting_number, location, attendees, summary, status, storage_bucket, storage_path, original_file_name, mime_type, file_size_bytes, finalized_at, created_at"
    )
    .eq("id", id)
    .maybeSingle();

  if (error || !data) {
    notFound();
  }

  const minute = data as BoardMeetingMinute;

  const signedUrlResponse = await supabaseAdmin.storage
    .from(minute.storage_bucket)
    .createSignedUrl(minute.storage_path, 300);

  if (signedUrlResponse.error) {
    console.error("[Protokol dosyası için güvenli bağlantı üretilemedi]", {
      minuteId: minute.id,
      message: signedUrlResponse.error.message,
    });
  }

  const signedUrl = signedUrlResponse.data?.signedUrl ?? null;
  const successMessage = getSuccessMessage(success, isGerman);

  return (
    <main className="min-h-screen bg-slate-100 p-4 text-slate-900 sm:p-6 md:p-8">
      <div className="mx-auto max-w-5xl">
        <PageHeader
          eyebrow={isGerman ? "VORSTANDSPROTOKOLL" : "YÖNETİM KURULU PROTOKOLÜ"}
          title={minute.title}
          description={isGerman ? `Vorstandssitzung vom ${formatDate(minute.meeting_date, locale)}.` : `${formatDate(minute.meeting_date, locale)} tarihli yönetim kurulu toplantı kaydı.`}
          actions={
            <div className="flex flex-wrap gap-3">
              <Link
                href="/yonetim-kurulu/protokoller"
                className="inline-flex min-h-12 items-center justify-center rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-bold text-slate-700 hover:bg-slate-50"
              >
                {isGerman ? "Protokollarchiv" : "Protokol Arşivi"}
              </Link>

              {signedUrl && (
                <a
                  href={signedUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex min-h-12 items-center justify-center rounded-xl bg-[#264253] px-5 py-3 text-sm font-bold text-white hover:bg-[#1b3140]"
                >
                  {isGerman ? "Datei öffnen" : "Dosyayı Aç"}
                </a>
              )}
            </div>
          }
        />

        {successMessage && (
          <ToastNotification type="success" title={successMessage} />
        )}

        {formError && (
          <ToastNotification
            type="error"
            title={isGerman ? "Vorgang konnte nicht abgeschlossen werden." : "İşlem tamamlanamadı."}
            description={formError}
          />
        )}

        <div className="grid gap-6 lg:grid-cols-[1.2fr_0.8fr]">
          <SectionCard
            eyebrow={isGerman ? "SITZUNGSINFORMATIONEN" : "TOPLANTI BİLGİLERİ"}
            title={isGerman ? "Protokollübersicht" : "Protokol Özeti"}
            description={isGerman ? "Grundlegende Angaben zur Sitzung." : "Toplantıya ait temel kayıt bilgileri."}
          >
            <dl className="grid gap-5 sm:grid-cols-2">
              <div>
                <dt className="text-xs font-black tracking-wider text-slate-500">
                  {isGerman ? "DATUM" : "TARİH"}
                </dt>
                <dd className="mt-2 font-bold">
                  {formatDate(minute.meeting_date, locale)}
                </dd>
              </div>

              <div>
                <dt className="text-xs font-black tracking-wider text-slate-500">
                  {isGerman ? "SITZUNGSNR." : "TOPLANTI NO"}
                </dt>
                <dd className="mt-2 font-bold">
                  {minute.meeting_number ?? "—"}
                </dd>
              </div>

              <div>
                <dt className="text-xs font-black tracking-wider text-slate-500">
                  {isGerman ? "SITZUNGSORT" : "TOPLANTI YERİ"}
                </dt>
                <dd className="mt-2 font-bold">
                  {minute.location ?? "—"}
                </dd>
              </div>

              <div>
                <dt className="text-xs font-black tracking-wider text-slate-500">
                  {isGerman ? "STATUS" : "DURUM"}
                </dt>
                <dd className="mt-2">
                  <StatusPill
                    tone={minute.status === "final" ? "success" : "warning"}
                  >
                    {minute.status === "final" ? (isGerman ? "Final / Genehmigt" : "Kesin / Onaylı") : (isGerman ? "Entwurf" : "Taslak")}
                  </StatusPill>
                </dd>
              </div>
            </dl>

            {minute.attendees && (
              <div className="mt-6 border-t border-slate-100 pt-5">
                <p className="text-xs font-black tracking-wider text-slate-500">
                  {isGerman ? "TEILNEHMER" : "KATILIMCILAR"}
                </p>
                <p className="mt-2 whitespace-pre-wrap text-sm leading-7 text-slate-700">
                  {minute.attendees}
                </p>
              </div>
            )}

            {minute.summary && (
              <div className="mt-6 border-t border-slate-100 pt-5">
                <p className="text-xs font-black tracking-wider text-slate-500">
                  {isGerman ? "KURZBESCHREIBUNG / NOTIZ" : "KISA AÇIKLAMA / NOT"}
                </p>
                <p className="mt-2 whitespace-pre-wrap text-sm leading-7 text-slate-700">
                  {minute.summary}
                </p>
              </div>
            )}
          </SectionCard>

          <div className="space-y-6">
            <SectionCard
              eyebrow={isGerman ? "PROTOKOLLDATEI" : "PROTOKOL DOSYASI"}
              title={isGerman ? "Archivdatei" : "Arşiv Dosyası"}
              description={isGerman ? "Die Datei wird im privaten Storage gespeichert." : "Dosya private Storage alanında tutulur."}
            >
              <dl className="space-y-4 text-sm">
                <div>
                  <dt className="font-semibold text-slate-500">{isGerman ? "Dateiname" : "Dosya adı"}</dt>
                  <dd className="mt-1 break-words font-bold text-slate-900">
                    {minute.original_file_name}
                  </dd>
                </div>

                <div>
                  <dt className="font-semibold text-slate-500">{isGerman ? "Größe" : "Boyut"}</dt>
                  <dd className="mt-1 font-bold">
                    {formatBoardMeetingMinuteFileSize(
                      Number(minute.file_size_bytes)
                    )}
                  </dd>
                </div>

                <div>
                  <dt className="font-semibold text-slate-500">
                    {isGerman ? "Erfassungszeit" : "Kayıt zamanı"}
                  </dt>
                  <dd className="mt-1 font-bold">
                    {formatDateTime(minute.created_at, locale)}
                  </dd>
                </div>

                {minute.status === "final" && (
                  <div>
                    <dt className="font-semibold text-slate-500">
                      {isGerman ? "Finalisierung" : "Kesinleştirme"}
                    </dt>
                    <dd className="mt-1 font-bold">
                      {formatDateTime(minute.finalized_at, locale)}
                    </dd>
                  </div>
                )}
              </dl>

              <div className="mt-5">
                {signedUrl ? (
                  <a
                    href={signedUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex min-h-12 w-full items-center justify-center rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 text-sm font-bold text-blue-700 hover:bg-blue-100"
                  >
                    {isGerman ? "PDF-/DOCX-Datei öffnen" : "PDF / DOCX Dosyasını Aç"}
                  </a>
                ) : (
                  <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
                    {isGerman ? "Dateilink konnte nicht erstellt werden. Bitte erneut versuchen." : "Dosya bağlantısı oluşturulamadı. Lütfen tekrar deneyin."}
                  </div>
                )}
              </div>
            </SectionCard>

            {canManage && minute.status === "draft" && (
              <SectionCard
                eyebrow={isGerman ? "PROTOKOLLSTATUS" : "PROTOKOL DURUMU"}
                title={isGerman ? "Protokoll finalisieren" : "Protokolü Kesinleştir"}
                description={isGerman ? "Nach der Finalisierung wird der Eintrag als genehmigtes Protokoll markiert." : "Kesinleştirme sonrası kayıt onaylı protokol olarak işaretlenir."}
              >
                <form action={finalizeBoardMeetingMinute}>
                  <input
                    type="hidden"
                    name="minuteId"
                    value={minute.id}
                  />

                  <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm leading-6 text-amber-900">
                    {isGerman ? "Dieser Vorgang löscht oder verändert die Datei nicht. Nur der Protokollstatus wird auf „Final / Genehmigt“ gesetzt." : "Bu işlem dosyayı silmez veya değiştirmez. Yalnızca protokol durumunu “Kesin / Onaylı” olarak işaretler."}
                  </div>

                  <div className="mt-4">
                    <SubmitButton
                      pendingText={isGerman ? "Wird finalisiert..." : "Kesinleştiriliyor..."}
                      className="w-full"
                    >
                      {isGerman ? "Protokoll finalisieren" : "Protokolü Kesinleştir"}
                    </SubmitButton>
                  </div>
                </form>
              </SectionCard>
            )}
          </div>
        </div>
      </div>
    </main>
  );
}