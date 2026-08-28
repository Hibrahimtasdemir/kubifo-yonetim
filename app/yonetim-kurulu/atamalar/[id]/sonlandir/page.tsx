import Link from "next/link";
import { getLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { requirePermission } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { endBoardAssignment } from "../../../actions";

type EndBoardAssignmentPageProps = {
  params: Promise<{
    id: string;
  }>;
  searchParams: Promise<{
    error?: string;
  }>;
};

type BoardAssignment = {
  id: string;
  start_date: string;
  end_date: string | null;
  note: string | null;
  board_positions: {
    title: string;
  } | null;
  board_members: {
    full_name: string;
  } | null;
};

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

function formatDate(dateValue: string, locale: string) {
  const date = new Date(`${dateValue}T12:00:00`);

  return new Intl.DateTimeFormat(locale === "de" ? "de-DE" : "tr-TR", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  }).format(date);
}

export default async function EndBoardAssignmentPage({
  params,
  searchParams,
}: EndBoardAssignmentPageProps) {
  await requirePermission("association.board.manage");
  const locale = await getLocale();
  const isGerman = locale === "de";

  const { id } = await params;
  const { error: formError } = await searchParams;

  const { data, error } = await supabaseAdmin
    .from("board_assignments")
    .select(
      "id, start_date, end_date, note, board_positions(title), board_members(full_name)"
    )
    .eq("id", id)
    .maybeSingle();

  if (error || !data) {
    notFound();
  }

  const assignment = data as unknown as BoardAssignment;

  if (assignment.end_date) {
    return (
      <main className="min-h-screen bg-slate-100 p-6 text-slate-900 md:p-10">
        <div className="mx-auto max-w-2xl rounded-3xl bg-white p-8 shadow-sm">
          <p className="text-sm font-bold tracking-widest text-amber-600">
            {isGerman ? "AUFGABE BEREITS BEENDET" : "GÖREV ZATEN SONLANDIRILMIŞ"}
          </p>

          <h1 className="mt-2 text-2xl font-bold">
            {isGerman ? "Diese Aufgabe ist nicht mehr aktiv." : "Bu görev artık aktif değil."}
          </h1>

          <p className="mt-3 text-slate-600">
            {isGerman ? "Enddatum" : "Görev bitiş tarihi"}:{" "}
            <span className="font-bold">
              {formatDate(assignment.end_date, locale)}
            </span>
          </p>

          <Link
            href="/yonetim-kurulu"
            className="mt-6 inline-block rounded-xl bg-slate-800 px-5 py-3 font-bold text-white"
          >
            {isGerman ? "Zurück zum Vorstand" : "Yönetim Kuruluna Dön"}
          </Link>
        </div>
      </main>
    );
  }

  const positionTitle =
    assignment.board_positions?.title ?? (isGerman ? "Vorstandsaufgabe" : "Yönetim kurulu görevi");

  const memberName =
    assignment.board_members?.full_name ?? (isGerman ? "Zugewiesenes Mitglied" : "Görevli üye");

  return (
    <main className="min-h-screen bg-slate-100 p-6 text-slate-900 md:p-10">
      <div className="mx-auto max-w-2xl">
        <header className="rounded-3xl bg-white p-6 shadow-sm">
          <Link
            href="/yonetim-kurulu"
            className="text-sm font-semibold text-blue-600 hover:underline"
          >
            {isGerman ? "← Zurück zum Vorstand" : "← Yönetim Kuruluna dön"}
          </Link>

          <p className="mt-5 text-sm font-bold tracking-widest text-red-600">
            {isGerman ? "AUFGABE BEENDEN" : "GÖREV SONLANDIRMA"}
          </p>

          <h1 className="mt-2 text-3xl font-bold">
            {isGerman ? "Vorstandsaufgabe beenden" : "Yönetim Görevini Sonlandır"}
          </h1>

          <div className="mt-5 rounded-2xl bg-slate-50 p-5">
            <p className="text-sm text-slate-500">{isGerman ? "Aufgabe" : "Görev"}</p>
            <p className="mt-1 text-lg font-bold">{positionTitle}</p>

            <p className="mt-4 text-sm text-slate-500">{isGerman ? "Zugewiesene Person" : "Görevli kişi"}</p>
            <p className="mt-1 text-lg font-bold">{memberName}</p>

            <p className="mt-4 text-sm text-slate-500">
              {isGerman ? "Aufgabenbeginn" : "Görev başlangıç tarihi"}
            </p>
            <p className="mt-1 font-bold">
              {formatDate(assignment.start_date, locale)}
            </p>
          </div>
        </header>

        {formError && (
          <div className="mt-6 rounded-xl border border-red-200 bg-red-50 p-4 text-red-800">
            <p className="font-bold">{isGerman ? "Vorgang konnte nicht abgeschlossen werden." : "İşlem tamamlanamadı."}</p>
            <p className="mt-1 text-sm">{formError}</p>
          </div>
        )}

        <form
          action={endBoardAssignment}
          className="mt-6 rounded-3xl bg-white p-6 shadow-sm"
        >
          <input type="hidden" name="assignmentId" value={assignment.id} />

          <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5 text-sm leading-6 text-amber-900">
            {isGerman ? "Dieser Vorgang löscht die Person nicht. Die Aufgabenhistorie bleibt erhalten; nur die aktive Zuweisung wird beendet. Danach kann eine neue Person derselben Aufgabe zugewiesen werden." : "Bu işlem kişiyi silmez. Görev geçmişi saklanır; yalnızca aktif görevlendirme bitirilir. Sonrasında aynı göreve yeni kişi atayabilirsin."}
          </div>

          <div className="mt-6">
            <label
              htmlFor="endDate"
              className="mb-2 block text-sm font-bold"
            >
              {isGerman ? "Enddatum der Aufgabe *" : "Görev Bitiş Tarihi *"}
            </label>

            <input
              id="endDate"
              name="endDate"
              type="date"
              required
              min={assignment.start_date}
              defaultValue={getTodayInBerlin()}
              className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-red-500"
            />
          </div>

          <div className="mt-5">
            <label
              htmlFor="terminationNote"
              className="mb-2 block text-sm font-bold"
            >
              {isGerman ? "Austritts- / Änderungsnotiz" : "Ayrılma / Değişiklik Notu"}
            </label>

            <textarea
              id="terminationNote"
              name="terminationNote"
              rows={4}
              maxLength={500}
              placeholder={isGerman ? "z. B. Aufgabenübergabe aufgrund der Vorstandswahl für die neue Amtsperiode." : "Örn. Yeni dönem yönetim seçimi nedeniyle görev devri yapıldı."}
              className="w-full resize-y rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-red-500"
            />

            <p className="mt-2 text-xs text-slate-500">
              {isGerman ? "Maximal 500 Zeichen." : "En fazla 500 karakter."}
            </p>
          </div>

          <div className="mt-8 flex flex-col-reverse gap-3 border-t border-slate-200 pt-6 sm:flex-row sm:justify-end">
            <Link
              href="/yonetim-kurulu"
              className="rounded-xl border border-slate-200 px-5 py-3 text-center font-bold text-slate-700 hover:bg-slate-50"
            >
              {isGerman ? "Abbrechen" : "Vazgeç"}
            </Link>

            <button
              type="submit"
              className="rounded-xl bg-red-600 px-5 py-3 font-bold text-white hover:bg-red-700"
            >
              {isGerman ? "Aufgabe beenden" : "Görevi Sonlandır"}
            </button>
          </div>
        </form>
      </div>
    </main>
  );
}