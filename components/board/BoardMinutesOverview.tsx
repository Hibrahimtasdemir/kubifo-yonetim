import Link from "next/link";
import { getCurrentAppUser } from "@/lib/auth";
import { hasPermission } from "@/lib/permissions";
import { supabaseAdmin } from "@/lib/supabase/admin";
import SectionCard from "@/components/ui/SectionCard";
import StatusPill from "@/components/ui/StatusPill";
import EmptyState from "@/components/ui/EmptyState";

type BoardMeetingMinuteOverviewRow = {
  id: string;
  meeting_date: string;
  title: string;
  meeting_number: string | null;
  status: "draft" | "final";
};

function formatDate(value: string) {
  const date = new Date(`${value}T12:00:00`);

  if (Number.isNaN(date.getTime())) {
    return value;
  }

  return new Intl.DateTimeFormat("tr-TR", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(date);
}

export default async function BoardMinutesOverview() {
  const currentUser = await getCurrentAppUser();

  if (
    !currentUser ||
    !currentUser.isActive ||
    !hasPermission(currentUser.role, "association.boardMinutes.view")
  ) {
    return null;
  }

  const canManage = hasPermission(
    currentUser.role,
    "association.boardMinutes.manage"
  );

  const { data, error } = await supabaseAdmin
    .from("board_meeting_minutes")
    .select("id, meeting_date, title, meeting_number, status")
    .order("meeting_date", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(3);

  if (error) {
    console.error("[Yönetim kurulu protokol özeti alınamadı]", {
      message: error.message,
      code: error.code,
    });
  }

  const minutes = (data ?? []) as BoardMeetingMinuteOverviewRow[];

  return (
    <SectionCard
      className="mb-6"
      eyebrow="KURUL TOPLANTILARI"
      title="Toplantı Protokolleri"
      description="Yönetim kurulu toplantılarının son protokolleri ve private dosya arşivi."
      actions={
        <div className="flex flex-wrap gap-2">
          <Link
            href="/yonetim-kurulu/protokoller"
            className="inline-flex min-h-10 items-center justify-center rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-bold text-slate-700 hover:bg-slate-50"
          >
            Tüm Protokoller
          </Link>

          {canManage && (
            <Link
              href="/yonetim-kurulu/protokoller/yeni"
              className="inline-flex min-h-10 items-center justify-center rounded-xl bg-[#264253] px-4 py-2 text-sm font-bold text-white hover:bg-[#1b3140]"
            >
              Yeni Protokol
            </Link>
          )}
        </div>
      }
    >
      {error ? (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
          Protokol özeti alınamadı.
        </div>
      ) : minutes.length === 0 ? (
        <EmptyState
          title="Henüz toplantı protokolü yok"
          description="Yönetim kurulu toplantı protokolleri eklendiğinde burada son kayıtlar görünecek."
        />
      ) : (
        <div className="grid gap-3 lg:grid-cols-3">
          {minutes.map((minute) => (
            <Link
              key={minute.id}
              href={`/yonetim-kurulu/protokoller/${minute.id}`}
              className="rounded-2xl border border-slate-200 bg-white p-4 transition hover:border-[#264253]/30 hover:bg-slate-50"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <StatusPill
                  tone={minute.status === "final" ? "success" : "warning"}
                >
                  {minute.status === "final" ? "Kesin" : "Taslak"}
                </StatusPill>

                <span className="text-xs font-semibold text-slate-500">
                  {formatDate(minute.meeting_date)}
                </span>
              </div>

              <h3 className="mt-3 break-words font-black text-slate-950">
                {minute.title}
              </h3>

              {minute.meeting_number && (
                <p className="mt-2 text-xs font-semibold text-slate-500">
                  Toplantı No: {minute.meeting_number}
                </p>
              )}
            </Link>
          ))}
        </div>
      )}
    </SectionCard>
  );
}