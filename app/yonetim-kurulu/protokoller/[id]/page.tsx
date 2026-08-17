import Link from "next/link";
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

function formatDate(value: string) {
  const date = new Date(`${value}T12:00:00`);

  if (Number.isNaN(date.getTime())) {
    return value;
  }

  return new Intl.DateTimeFormat("tr-TR", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  }).format(date);
}

function formatDateTime(value: string | null) {
  if (!value) {
    return "—";
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "—";
  }

  return new Intl.DateTimeFormat("tr-TR", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Europe/Berlin",
  }).format(date);
}

function getSuccessMessage(success?: string) {
  const messages: Record<string, string> = {
    created: "Toplantı protokolü başarıyla kaydedildi.",
    finalized: "Toplantı protokolü kesinleştirildi.",
    "already-final": "Bu protokol zaten kesin durumdaydı.",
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
  const successMessage = getSuccessMessage(success);

  return (
    <main className="min-h-screen bg-slate-100 p-4 text-slate-900 sm:p-6 md:p-8">
      <div className="mx-auto max-w-5xl">
        <PageHeader
          eyebrow="YÖNETİM KURULU PROTOKOLÜ"
          title={minute.title}
          description={`${formatDate(minute.meeting_date)} tarihli yönetim kurulu toplantı kaydı.`}
          actions={
            <div className="flex flex-wrap gap-3">
              <Link
                href="/yonetim-kurulu/protokoller"
                className="inline-flex min-h-11 items-center justify-center rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-bold text-slate-700 hover:bg-slate-50"
              >
                Protokol Arşivi
              </Link>

              {signedUrl && (
                <a
                  href={signedUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex min-h-11 items-center justify-center rounded-xl bg-[#264253] px-5 py-3 text-sm font-bold text-white hover:bg-[#1b3140]"
                >
                  Dosyayı Aç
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
            title="İşlem tamamlanamadı."
            description={formError}
          />
        )}

        <div className="grid gap-6 lg:grid-cols-[1.2fr_0.8fr]">
          <SectionCard
            eyebrow="TOPLANTI BİLGİLERİ"
            title="Protokol Özeti"
            description="Toplantıya ait temel kayıt bilgileri."
          >
            <dl className="grid gap-5 sm:grid-cols-2">
              <div>
                <dt className="text-xs font-black tracking-wider text-slate-500">
                  TARİH
                </dt>
                <dd className="mt-2 font-bold">
                  {formatDate(minute.meeting_date)}
                </dd>
              </div>

              <div>
                <dt className="text-xs font-black tracking-wider text-slate-500">
                  TOPLANTI NO
                </dt>
                <dd className="mt-2 font-bold">
                  {minute.meeting_number ?? "—"}
                </dd>
              </div>

              <div>
                <dt className="text-xs font-black tracking-wider text-slate-500">
                  TOPLANTI YERİ
                </dt>
                <dd className="mt-2 font-bold">
                  {minute.location ?? "—"}
                </dd>
              </div>

              <div>
                <dt className="text-xs font-black tracking-wider text-slate-500">
                  DURUM
                </dt>
                <dd className="mt-2">
                  <StatusPill
                    tone={minute.status === "final" ? "success" : "warning"}
                  >
                    {minute.status === "final" ? "Kesin / Onaylı" : "Taslak"}
                  </StatusPill>
                </dd>
              </div>
            </dl>

            {minute.attendees && (
              <div className="mt-6 border-t border-slate-100 pt-5">
                <p className="text-xs font-black tracking-wider text-slate-500">
                  KATILIMCILAR
                </p>
                <p className="mt-2 whitespace-pre-wrap text-sm leading-7 text-slate-700">
                  {minute.attendees}
                </p>
              </div>
            )}

            {minute.summary && (
              <div className="mt-6 border-t border-slate-100 pt-5">
                <p className="text-xs font-black tracking-wider text-slate-500">
                  KISA AÇIKLAMA / NOT
                </p>
                <p className="mt-2 whitespace-pre-wrap text-sm leading-7 text-slate-700">
                  {minute.summary}
                </p>
              </div>
            )}
          </SectionCard>

          <div className="space-y-6">
            <SectionCard
              eyebrow="PROTOKOL DOSYASI"
              title="Arşiv Dosyası"
              description="Dosya private Storage alanında tutulur."
            >
              <dl className="space-y-4 text-sm">
                <div>
                  <dt className="font-semibold text-slate-500">Dosya adı</dt>
                  <dd className="mt-1 break-words font-bold text-slate-900">
                    {minute.original_file_name}
                  </dd>
                </div>

                <div>
                  <dt className="font-semibold text-slate-500">Boyut</dt>
                  <dd className="mt-1 font-bold">
                    {formatBoardMeetingMinuteFileSize(
                      Number(minute.file_size_bytes)
                    )}
                  </dd>
                </div>

                <div>
                  <dt className="font-semibold text-slate-500">
                    Kayıt zamanı
                  </dt>
                  <dd className="mt-1 font-bold">
                    {formatDateTime(minute.created_at)}
                  </dd>
                </div>

                {minute.status === "final" && (
                  <div>
                    <dt className="font-semibold text-slate-500">
                      Kesinleştirme
                    </dt>
                    <dd className="mt-1 font-bold">
                      {formatDateTime(minute.finalized_at)}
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
                    className="inline-flex min-h-11 w-full items-center justify-center rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 text-sm font-bold text-blue-700 hover:bg-blue-100"
                  >
                    PDF / DOCX Dosyasını Aç
                  </a>
                ) : (
                  <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
                    Dosya bağlantısı oluşturulamadı. Lütfen tekrar deneyin.
                  </div>
                )}
              </div>
            </SectionCard>

            {canManage && minute.status === "draft" && (
              <SectionCard
                eyebrow="PROTOKOL DURUMU"
                title="Protokolü Kesinleştir"
                description="Kesinleştirme sonrası kayıt onaylı protokol olarak işaretlenir."
              >
                <form action={finalizeBoardMeetingMinute}>
                  <input
                    type="hidden"
                    name="minuteId"
                    value={minute.id}
                  />

                  <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm leading-6 text-amber-900">
                    Bu işlem dosyayı silmez veya değiştirmez. Yalnızca protokol
                    durumunu “Kesin / Onaylı” olarak işaretler.
                  </div>

                  <div className="mt-4">
                    <SubmitButton
                      pendingText="Kesinleştiriliyor..."
                      className="w-full"
                    >
                      Protokolü Kesinleştir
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