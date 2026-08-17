import Link from "next/link";
import { hasPermission } from "@/lib/permissions";
import { requirePermission } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";
import PageHeader from "@/components/ui/PageHeader";
import SectionCard from "@/components/ui/SectionCard";
import StatusPill from "@/components/ui/StatusPill";
import EmptyState from "@/components/ui/EmptyState";
import ToastNotification from "@/components/ui/ToastNotification";

type BoardMeetingMinute = {
  id: string;
  meeting_date: string;
  title: string;
  meeting_number: string | null;
  location: string | null;
  status: "draft" | "final";
  original_file_name: string;
  created_at: string;
};

type BoardMeetingMinutesPageProps = {
  searchParams: Promise<{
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

export default async function BoardMeetingMinutesPage({
  searchParams,
}: BoardMeetingMinutesPageProps) {
  const currentUser = await requirePermission(
    "association.boardMinutes.view"
  );

  const canManage = hasPermission(
    currentUser.role,
    "association.boardMinutes.manage"
  );

  const { error: formError } = await searchParams;

  const { data, error } = await supabaseAdmin
    .from("board_meeting_minutes")
    .select(
      "id, meeting_date, title, meeting_number, location, status, original_file_name, created_at"
    )
    .order("meeting_date", { ascending: false })
    .order("created_at", { ascending: false });

  if (error) {
    console.error("[Yönetim kurulu protokolleri alınamadı]", {
      message: error.message,
      code: error.code,
      details: error.details,
    });
  }

  const minutes = (data ?? []) as BoardMeetingMinute[];
  const finalCount = minutes.filter((minute) => minute.status === "final").length;
  const draftCount = minutes.length - finalCount;

  return (
    <main className="min-h-screen bg-slate-100 p-4 text-slate-900 sm:p-6 md:p-8">
      <div className="mx-auto max-w-[1200px]">
        <PageHeader
          eyebrow="YÖNETİM KURULU"
          title="Toplantı Protokolleri"
          description="Aylık yönetim kurulu toplantı protokollerini ve ilgili dosyaları güvenli bir arşivde sakla."
          actions={
            <div className="flex flex-wrap gap-3">
              <Link
                href="/yonetim-kurulu"
                className="inline-flex min-h-11 items-center justify-center rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-bold text-slate-700 hover:bg-slate-50"
              >
                Yönetim Kurulu
              </Link>

              {canManage && (
                <Link
                  href="/yonetim-kurulu/protokoller/yeni"
                  className="inline-flex min-h-11 items-center justify-center rounded-xl bg-[#264253] px-5 py-3 text-sm font-bold text-white hover:bg-[#1b3140]"
                >
                  Yeni Protokol
                </Link>
              )}
            </div>
          }
        />

        {formError && (
          <ToastNotification
            type="error"
            title="İşlem tamamlanamadı."
            description={formError}
          />
        )}

        {error && (
          <div
            role="alert"
            className="mb-6 rounded-2xl border border-red-200 bg-red-50 p-4 text-red-800"
          >
            <p className="font-bold">Protokoller alınamadı.</p>
            <p className="mt-1 text-sm">
              VS Code terminalindeki hata mesajını kontrol et.
            </p>
          </div>
        )}

        <section className="mb-6 grid gap-4 sm:grid-cols-3">
          <div className="rounded-2xl bg-white p-5 shadow-sm">
            <p className="text-xs font-black tracking-widest text-slate-500">
              TOPLAM PROTOKOL
            </p>
            <p className="mt-2 text-3xl font-black">{minutes.length}</p>
          </div>

          <div className="rounded-2xl bg-emerald-50 p-5">
            <p className="text-xs font-black tracking-widest text-emerald-700">
              KESİN / ONAYLI
            </p>
            <p className="mt-2 text-3xl font-black text-emerald-900">
              {finalCount}
            </p>
          </div>

          <div className="rounded-2xl bg-amber-50 p-5">
            <p className="text-xs font-black tracking-widest text-amber-700">
              TASLAK
            </p>
            <p className="mt-2 text-3xl font-black text-amber-900">
              {draftCount}
            </p>
          </div>
        </section>

        <SectionCard
          eyebrow="PROTOKOL ARŞİVİ"
          title="Yönetim Kurulu Toplantıları"
          description="En yeni toplantı en üstte gösterilir. Detay sayfasından private dosyayı kısa süreli güvenli bağlantı ile açabilirsin."
        >
          {minutes.length === 0 ? (
            <EmptyState
              title="Henüz protokol bulunmuyor"
              description={
                canManage
                  ? "İlk yönetim kurulu toplantı protokolünü ekleyebilirsin."
                  : "Görüntülenecek toplantı protokolü bulunmuyor."
              }
            />
          ) : (
            <div className="space-y-3">
              {minutes.map((minute) => (
                <article
                  key={minute.id}
                  className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <StatusPill
                        tone={minute.status === "final" ? "success" : "warning"}
                      >
                        {minute.status === "final" ? "Kesin" : "Taslak"}
                      </StatusPill>

                      {minute.meeting_number && (
                        <span className="text-xs font-bold text-slate-500">
                          No: {minute.meeting_number}
                        </span>
                      )}
                    </div>

                    <h2 className="mt-3 break-words text-lg font-black text-slate-950">
                      {minute.title}
                    </h2>

                    <p className="mt-2 text-sm text-slate-600">
                      {formatDate(minute.meeting_date)}
                      {minute.location ? ` · ${minute.location}` : ""}
                    </p>

                    <p className="mt-1 break-words text-xs text-slate-400">
                      {minute.original_file_name}
                    </p>
                  </div>

                  <Link
                    href={`/yonetim-kurulu/protokoller/${minute.id}`}
                    className="inline-flex min-h-10 shrink-0 items-center justify-center rounded-xl border border-blue-200 bg-blue-50 px-4 py-2 text-sm font-bold text-blue-700 hover:bg-blue-100"
                  >
                    Görüntüle
                  </Link>
                </article>
              ))}
            </div>
          )}
        </SectionCard>
      </div>
    </main>
  );
}