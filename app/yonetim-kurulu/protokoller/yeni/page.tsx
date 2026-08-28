import Link from "next/link";
import { getLocale } from "next-intl/server";
import { requirePermission } from "@/lib/auth";
import PageHeader from "@/components/ui/PageHeader";
import BoardMeetingMinuteUploadForm from "@/components/board/BoardMeetingMinuteUploadForm";

function getTodayInBerlin() {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Berlin",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());

  const year = parts.find((part) => part.type === "year")?.value;
  const month = parts.find((part) => part.type === "month")?.value;
  const day = parts.find((part) => part.type === "day")?.value;

  if (!year || !month || !day) {
    return new Date().toISOString().slice(0, 10);
  }

  return `${year}-${month}-${day}`;
}

export default async function NewBoardMeetingMinutePage() {
  await requirePermission("association.boardMinutes.manage");
  const locale = await getLocale();
  const isGerman = locale === "de";

  return (
    <main className="min-h-screen bg-slate-100 p-4 text-slate-900 sm:p-6 md:p-8">
      <div className="mx-auto max-w-4xl">
        <PageHeader
          eyebrow={isGerman ? "VORSTAND" : "YÖNETİM KURULU"}
          title={isGerman ? "Neues Sitzungsprotokoll" : "Yeni Toplantı Protokolü"}
          description={isGerman ? "Sitzungsdaten eingeben und die PDF- oder DOCX-Protokolldatei in das private Archiv hochladen." : "Toplantı bilgilerini gir ve PDF veya DOCX protokol dosyasını private arşive yükle."}
          actions={
            <Link
              href="/yonetim-kurulu/protokoller"
              className="inline-flex min-h-11 items-center justify-center rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-bold text-slate-700 hover:bg-slate-50"
            >
              {isGerman ? "Protokollarchiv" : "Protokol Arşivi"}
            </Link>
          }
        />

        <BoardMeetingMinuteUploadForm
          defaultMeetingDate={getTodayInBerlin()}
        />
      </div>
    </main>
  );
}