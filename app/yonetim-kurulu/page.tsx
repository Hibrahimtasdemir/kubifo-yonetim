import Link from "next/link";
import { getLocale } from "next-intl/server";
import { requirePermission } from "@/lib/auth";
import { hasPermission } from "@/lib/permissions";
import { supabaseAdmin } from "@/lib/supabase/admin";
import {
  createBoardAssignment,
  createBoardMember,
  createBoardPosition,
} from "./actions";
import PageHeader from "@/components/ui/PageHeader";
import StatCard from "@/components/ui/StatCard";
import SectionCard from "@/components/ui/SectionCard";
import StatusPill from "@/components/ui/StatusPill";
import EmptyState from "@/components/ui/EmptyState";
import ToastNotification from "@/components/ui/ToastNotification";
import BoardMinutesOverview from "@/components/board/BoardMinutesOverview";

type BoardPosition = {
  id: string;
  title: string;
  responsibilities: string;
  description: string | null;
  hierarchy_level: number;
  sort_order: number;
  is_active: boolean;
};

type BoardMember = {
  id: string;
  full_name: string;
  phone: string | null;
  email: string | null;
  note: string | null;
  is_active: boolean;
};

type BoardAssignment = {
  id: string;
  start_date: string;
  end_date: string | null;
  note: string | null;
  board_positions: BoardPosition | null;
  board_members: BoardMember | null;
};

type BoardPageProps = {
  searchParams: Promise<{
    success?: string;
    error?: string;
  }>;
};

function getToday() {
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

function formatDate(dateValue: string | null, locale: string) {
  if (!dateValue) {
    return "—";
  }

  const date = new Date(`${dateValue}T12:00:00`);

  if (Number.isNaN(date.getTime())) {
    return "—";
  }

  return new Intl.DateTimeFormat(locale === "de" ? "de-DE" : "tr-TR", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  }).format(date);
}

function getSuccessMessage(success: string | undefined, isGerman: boolean) {
  const messages: Record<string, string> = {
    "position-created": isGerman ? "Neue Position und Verantwortungsbereich wurden hinzugefügt." : "Yeni görev ve sorumluluk alanı eklendi.",
    "member-created": isGerman ? "Neues Vorstandsmitglied wurde hinzugefügt." : "Yeni yönetim kurulu üyesi eklendi.",
    "assignment-created": isGerman ? "Aufgabenzuweisung wurde erfolgreich erstellt." : "Görev ataması başarıyla oluşturuldu.",
    "assignment-ended": isGerman ? "Aufgabenzuweisung wurde beendet." : "Görev ataması sonlandırıldı.",
  };

  return success ? messages[success] ?? null : null;
}

function getSupabaseErrorDetails(error: unknown) {
  if (!error) {
    return null;
  }

  if (typeof error !== "object") {
    return String(error);
  }

  const typedError = error as {
    code?: unknown;
    message?: unknown;
    details?: unknown;
    hint?: unknown;
  };

  return {
    code: typedError.code ?? null,
    message: typedError.message ?? null,
    details: typedError.details ?? null,
    hint: typedError.hint ?? null,
  };
}

export default async function BoardPage({
  searchParams,
}: BoardPageProps) {
  const currentUser = await requirePermission("association.board.view");
  const locale = await getLocale();
  const isGerman = locale === "de";
  const canManageBoard = hasPermission(
    currentUser.role,
    "association.board.manage"
  );

  const { success, error: formError } = await searchParams;

  const [positionsResponse, membersResponse, assignmentsResponse] =
    await Promise.all([
      supabaseAdmin
        .from("board_positions")
        .select(
          "id, title, responsibilities, description, hierarchy_level, sort_order, is_active"
        )
        .eq("is_active", true)
        .order("hierarchy_level")
        .order("sort_order")
        .order("title"),

      supabaseAdmin
        .from("board_members")
        .select("id, full_name, phone, email, note, is_active")
        .eq("is_active", true)
        .order("full_name"),

      supabaseAdmin
        .from("board_assignments")
        .select(
          "id, start_date, end_date, note, board_positions(id, title, responsibilities, description, hierarchy_level, sort_order, is_active), board_members(id, full_name, phone, email, note, is_active)"
        )
        .is("end_date", null),
    ]);

  const databaseError =
    positionsResponse.error ||
    membersResponse.error ||
    assignmentsResponse.error;

  if (databaseError) {
    console.error("[Yönetim kurulu verileri alınamadı]", {
      positionsError: getSupabaseErrorDetails(positionsResponse.error),
      membersError: getSupabaseErrorDetails(membersResponse.error),
      assignmentsError: getSupabaseErrorDetails(assignmentsResponse.error),
    });
  }

  const positions = (positionsResponse.data ?? []) as BoardPosition[];
  const members = (membersResponse.data ?? []) as BoardMember[];
  const assignments =
    (assignmentsResponse.data ?? []) as unknown as BoardAssignment[];

  const assignmentByPositionId = new Map(
    assignments
      .filter((assignment) => assignment.board_positions)
      .map((assignment) => [assignment.board_positions!.id, assignment])
  );

  const presidentPositions = positions.filter(
    (position) => position.hierarchy_level === 1
  );
  const otherPositions = positions.filter(
    (position) => position.hierarchy_level !== 1
  );
  const filledPositionCount = positions.filter((position) =>
    assignmentByPositionId.has(position.id)
  ).length;
  const vacantPositionCount = positions.length - filledPositionCount;
  const successMessage = getSuccessMessage(success, isGerman);
  const today = getToday();

  return (
    <main className="min-h-screen bg-slate-100 p-4 text-slate-900 sm:p-6 md:p-8">
      <div className="mx-auto max-w-[1440px]">
        <PageHeader
          eyebrow={isGerman ? "KUBIFO VORSTANDSSTRUKTUR" : "KUBIFO YÖNETİM YAPISI"}
          title={isGerman ? "Vorstand und Aufgabenverteilung" : "Yönetim Kurulu ve Görev Dağılımı"}
          description={
            canManageBoard
              ? (isGerman ? "Vorstandsmitglieder, Aufgabenbereiche und Verantwortlichkeiten zentral verwalten." : "Yönetim kurulu üyelerini, görev alanlarını ve sorumluluklarını tek ekrandan yönet.")
              : (isGerman ? "Vorstandsmitglieder, Aufgabenbereiche und Verantwortlichkeiten schreibgeschützt anzeigen." : "Yönetim kurulu üyelerini, görev alanlarını ve sorumluluklarını salt okunur olarak görüntüle.")
          }
          actions={
            canManageBoard ? (
              <Link
                href="#yonetim-islemleri"
                className="inline-flex min-h-11 items-center justify-center rounded-xl bg-[#264253] px-5 py-3 text-sm font-bold text-white transition hover:bg-[#1b3140]"
              >
                {isGerman ? "Vorstandsaktionen" : "Yönetim İşlemleri"}
              </Link>
            ) : (
              <StatusPill tone="info">{isGerman ? "Schreibgeschützt" : "Salt okunur"}</StatusPill>
            )
          }
        />

        {canManageBoard && successMessage && (
          <ToastNotification type="success" title={successMessage} />
        )}

        {canManageBoard && formError && (
          <ToastNotification
            type="error"
            title={isGerman ? "Vorgang konnte nicht abgeschlossen werden." : "İşlem tamamlanamadı."}
            description={formError}
          />
        )}

        {databaseError && (
          <div
            role="alert"
            className="mb-6 rounded-2xl border border-red-200 bg-red-50 p-4 text-red-800"
          >
            <p className="font-bold">
              {isGerman ? "Vorstandsdaten konnten nicht geladen werden." : "Yönetim kurulu verileri alınamadı."}
            </p>
            <p className="mt-1 text-sm">
              {isGerman ? "Bitte prüfe die Fehlermeldung im Terminal." : "Terminaldeki hata mesajını kontrol et."}
            </p>
          </div>
        )}

        {!canManageBoard && (
          <div className="mb-6 rounded-2xl border border-blue-200 bg-blue-50 p-4 text-blue-800">
            <p className="font-bold">{isGerman ? "Schreibgeschützte Lehrkraftansicht" : "Salt okunur öğretmen görünümü"}</p>
            <p className="mt-1 text-sm leading-6">
              {isGerman ? "Positionsdefinition, Mitgliedererfassung, Zuweisung und Aufgabenbeendigung sind in dieser Ansicht deaktiviert." : "Görev tanımlama, üye ekleme, atama ve görev sonlandırma işlemleri bu görünümde kapalıdır."}
            </p>
          </div>
        )}

        <section className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            title={isGerman ? "AKTIVE POSITIONEN" : "AKTİF GÖREV"}
            value={positions.length}
            description={isGerman ? "Definierte Vorstandspositionen" : "Tanımlı yönetim kurulu görevleri"}
            tone="brand"
          />

          <StatCard
            title={isGerman ? "BESETZTE POSITIONEN" : "DOLU GÖREV"}
            value={filledPositionCount}
            description={isGerman ? "Positionen mit aktiver Mitgliederzuweisung" : "Aktif üye ataması bulunan görevler"}
            tone="emerald"
          />

          <StatCard
            title={isGerman ? "OFFENE POSITIONEN" : "BOŞ GÖREV"}
            value={vacantPositionCount}
            description={isGerman ? "Positionen ohne aktuelle Zuweisung" : "Henüz atama yapılmamış görevler"}
            tone={vacantPositionCount > 0 ? "amber" : "slate"}
          />

          <StatCard
            title={isGerman ? "AKTIVE MITGLIEDER" : "AKTİF ÜYE"}
            value={members.length}
            description={isGerman ? "Personen, die im Vorstand eingesetzt werden können" : "Yönetim kurulunda görev alabilecek kişiler"}
            tone="violet"
          />
        </section>

        <SectionCard
          className="mb-6"
          eyebrow={isGerman ? "ORGANIGRAMM" : "ORGANİZASYON ŞEMASI"}
          title={isGerman ? "Aktiver Vorstand" : "Aktif Yönetim Kurulu"}
          description={isGerman ? "Positionen werden nach Hierarchie und Reihenfolge angezeigt." : "Görevler hiyerarşi ve sıralama bilgisine göre gösterilir."}
        >
          {positions.length === 0 ? (
            <EmptyState
              title={isGerman ? "Noch keine Vorstandsposition definiert" : "Henüz yönetim görevi tanımlanmadı"}
              description={
                canManageBoard
                  ? (isGerman ? "Im Bereich Vorstandsaktionen unten kannst du die erste Position definieren." : "Aşağıdaki yönetim işlemleri bölümünden ilk görev tanımını oluşturabilirsin.")
                  : (isGerman ? "Keine aktive Vorstandsposition zum Anzeigen vorhanden." : "Görüntülenecek aktif yönetim görevi bulunmuyor.")
              }
            />
          ) : (
            <>
              <div className="mx-auto max-w-2xl">
                {presidentPositions.map((position) => {
                  const assignment = assignmentByPositionId.get(position.id);
                  const member = assignment?.board_members;

                  return (
                    <article
                      key={position.id}
                      className="rounded-3xl border-2 border-[#264253] bg-[#edf4f7] p-6 text-center shadow-sm"
                    >
                      <p className="text-sm font-black tracking-widest text-[#264253]">
                        {position.title.toUpperCase()}
                      </p>

                      <h3 className="mt-3 text-3xl font-black text-slate-900">
                        {member?.full_name ?? (isGerman ? "Zuweisung ausstehend" : "Atama bekliyor")}
                      </h3>

                      <p className="mx-auto mt-4 max-w-xl text-sm leading-6 text-slate-600">
                        {position.responsibilities}
                      </p>

                      {position.description && (
                        <p className="mx-auto mt-3 max-w-xl text-sm text-slate-500">
                          {position.description}
                        </p>
                      )}

                      {member && (
                        <div className="mt-5 text-sm text-slate-600">
                          {member.phone && <p>{member.phone}</p>}
                          {member.email && (
                            <p className="mt-1 break-all">{member.email}</p>
                          )}
                          <p className="mt-3 text-xs text-slate-500">
                            {isGerman ? "Aufgabenbeginn" : "Görev başlangıcı"}:{" "}
                            {formatDate(assignment?.start_date ?? null, locale)}
                          </p>

                          {canManageBoard && assignment && (
                            <Link
                              href={`/yonetim-kurulu/atamalar/${assignment.id}/sonlandir`}
                              className="mt-4 inline-flex min-h-10 items-center justify-center rounded-xl bg-red-600 px-4 py-2 text-sm font-bold text-white transition hover:bg-red-700"
                            >
                              {isGerman ? "Aufgabe beenden" : "Görevi Sonlandır"}
                            </Link>
                          )}
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>

              {presidentPositions.length > 0 &&
                otherPositions.length > 0 && (
                  <div className="mx-auto h-10 w-px bg-slate-300" />
                )}

              <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
                {otherPositions.map((position) => {
                  const assignment = assignmentByPositionId.get(position.id);
                  const member = assignment?.board_members;

                  return (
                    <article
                      key={position.id}
                      className="rounded-2xl border border-slate-200 bg-white p-5"
                    >
                      <p className="text-sm font-black tracking-widest text-violet-600">
                        {position.title.toUpperCase()}
                      </p>

                      <h3 className="mt-3 text-2xl font-black">
                        {member?.full_name ??
                          (isGerman ? "Zuweisung ausstehend" : "Atama bekliyor")}
                      </h3>

                      <p className="mt-4 text-sm leading-6 text-slate-600">
                        {position.responsibilities}
                      </p>

                      {position.description && (
                        <p className="mt-3 text-sm text-slate-500">
                          {position.description}
                        </p>
                      )}

                      <div className="mt-5 border-t border-slate-100 pt-4 text-sm text-slate-600">
                        {member ? (
                          <>
                            {member.phone && <p>{member.phone}</p>}
                            {member.email && (
                              <p className="mt-1 break-all">{member.email}</p>
                            )}
                            <p className="mt-3 text-xs text-slate-500">
                              {isGerman ? "Aufgabenbeginn" : "Görev başlangıcı"}:{" "}
                              {formatDate(
  assignment?.start_date ?? null,
  locale
)}
                            </p>

                            {canManageBoard && assignment && (
                              <Link
                                href={`/yonetim-kurulu/atamalar/${assignment.id}/sonlandir`}
                                className="mt-4 inline-flex min-h-10 items-center justify-center rounded-xl bg-red-600 px-4 py-2 text-sm font-bold text-white transition hover:bg-red-700"
                              >
                                {isGerman ? "Aufgabe beenden" : "Görevi Sonlandır"}
                              </Link>
                            )}
                          </>
                        ) : (
                          <p className="font-semibold text-amber-700">
                            {isGerman ? "Für diese Position wurde noch niemand zugewiesen." : "Bu görev için henüz bir kişi atanmamış."}
                          </p>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            </>
          )}
        </SectionCard>

        <SectionCard
          className={canManageBoard ? "mb-6" : undefined}
          eyebrow={isGerman ? "AUFGABEN UND VERANTWORTLICHKEITEN" : "GÖREV VE SORUMLULUKLAR"}
          title={isGerman ? "Positionsbeschreibungen" : "Görev Tanımları"}
          description={isGerman ? "Grundlegende Verantwortungsbereiche jeder Vorstandsposition." : "Yönetim kurulundaki her görevin temel sorumluluk alanları."}
        >
          {positions.length > 0 ? (
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {positions.map((position) => (
                <article
                  key={position.id}
                  className="rounded-2xl border border-slate-200 bg-white p-4"
                >
                  <h3 className="font-black text-slate-950">
                    {position.title}
                  </h3>
                  <p className="mt-2 text-sm leading-6 text-slate-600">
                    {position.responsibilities}
                  </p>
                </article>
              ))}
            </div>
          ) : (
            <EmptyState
              title={
                isGerman
                  ? "Keine Positionsbeschreibung gefunden"
                  : "Görev tanımı bulunamadı"
              }
              description={
                isGerman
                  ? "Es gibt keine aktive Positionsbeschreibung zum Anzeigen."
                  : "Görüntülenecek aktif görev tanımı bulunmuyor."
              }
            />
          )}
        </SectionCard>
        <BoardMinutesOverview />
        {canManageBoard && (
          <section
            id="yonetim-islemleri"
            className="grid scroll-mt-24 gap-6 xl:grid-cols-3"
          >
            <SectionCard
              eyebrow={isGerman ? "NEUE POSITION" : "YENİ GÖREV"}
              title={isGerman ? "Position definieren" : "Görev Tanımla"}
              description={
                isGerman
                  ? "Eine neue Vorstandsposition mit Verantwortungsbereich anlegen."
                  : "Yeni bir yönetim görevi ve sorumluluk alanı oluştur."
              }
            >
              <form action={createBoardPosition} className="space-y-5">
                <div>
                  <label
                    htmlFor="title"
                    className="mb-2 block text-sm font-bold"
                  >
                    {isGerman ? "Positionsbezeichnung *" : "Görev Unvanı *"}
                  </label>
                  <input
                    id="title"
                    name="title"
                    required
                    placeholder={isGerman ? "z. B. Bildungskoordinator" : "Örn. Eğitim Koordinatörü"}
                    className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-violet-500"
                  />
                </div>

                <div>
                  <label
                    htmlFor="responsibilities"
                    className="mb-2 block text-sm font-bold"
                  >
                    {isGerman ? "Hauptverantwortlichkeiten *" : "Temel Sorumluluklar *"}
                  </label>
                  <textarea
                    id="responsibilities"
                    name="responsibilities"
                    required
                    rows={4}
                    placeholder={isGerman ? "Hauptverantwortlichkeiten dieser Position eingeben." : "Bu görevin ana sorumluluklarını yazın."}
                    className="w-full resize-y rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-violet-500"
                  />
                </div>

                <div>
                  <label
                    htmlFor="description"
                    className="mb-2 block text-sm font-bold"
                  >
                    {isGerman ? "Zusätzliche Beschreibung" : "Ek Açıklama"}
                  </label>
                  <textarea
                    id="description"
                    name="description"
                    rows={2}
                    placeholder={isGerman ? "Optionale zusätzliche Beschreibung" : "İsteğe bağlı ek açıklama"}
                    className="w-full resize-y rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-violet-500"
                  />
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="hierarchyLevel"
                      className="mb-2 block text-sm font-bold"
                    >
                      {isGerman ? "Hierarchiestufe" : "Hiyerarşi Seviyesi"}
                    </label>
                    <input
                      id="hierarchyLevel"
                      name="hierarchyLevel"
                      type="number"
                      min="1"
                      max="10"
                      defaultValue="2"
                      className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-violet-500"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="sortOrder"
                      className="mb-2 block text-sm font-bold"
                    >
                      {isGerman ? "Sortierung" : "Sıralama"}
                    </label>
                    <input
                      id="sortOrder"
                      name="sortOrder"
                      type="number"
                      defaultValue="10"
                      className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-violet-500"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  className="w-full rounded-xl bg-violet-600 px-5 py-3 font-bold text-white transition hover:bg-violet-700"
                >
                  {isGerman ? "Position speichern" : "Görevi Kaydet"}
                </button>
              </form>
            </SectionCard>

            <SectionCard
              eyebrow={isGerman ? "NEUES MITGLIED" : "YENİ ÜYE"}
              title={isGerman ? "Vorstandsmitglied hinzufügen" : "Yönetim Üyesi Ekle"}
              description={
                isGerman
                  ? "Ein neues Vorstandsmitglied anlegen, das einer Position zugewiesen werden kann."
                  : "Göreve atanabilecek yeni bir yönetim kurulu üyesi oluştur."
              }
            >
              <form action={createBoardMember} className="space-y-5">
                <div>
                  <label
                    htmlFor="fullName"
                    className="mb-2 block text-sm font-bold"
                  >
                    {isGerman ? "Vor- und Nachname *" : "Ad Soyad *"}
                  </label>
                  <input
                    id="fullName"
                    name="fullName"
                    required
                    placeholder={isGerman ? "z. B. Ahmet Yılmaz" : "Örn. Ahmet Yılmaz"}
                    className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-violet-500"
                  />
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="phone"
                      className="mb-2 block text-sm font-bold"
                    >
                      {isGerman ? "Telefon" : "Telefon"}
                    </label>
                    <input
                      id="phone"
                      name="phone"
                      type="tel"
                      placeholder="0151 12345678"
                      className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-violet-500"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="email"
                      className="mb-2 block text-sm font-bold"
                    >
                      {isGerman ? "E-Mail" : "E-posta"}
                    </label>
                    <input
                      id="email"
                      name="email"
                      type="email"
                      placeholder="ornek@email.de"
                      className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-violet-500"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="note"
                    className="mb-2 block text-sm font-bold"
                  >
                    {isGerman ? "Interne Notiz" : "Dahili Not"}
                  </label>
                  <textarea
                    id="note"
                    name="note"
                    rows={2}
                    placeholder={isGerman ? "Optionale interne Notiz" : "İsteğe bağlı iç not"}
                    className="w-full resize-y rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-violet-500"
                  />
                </div>

                <button
                  type="submit"
                  className="w-full rounded-xl bg-blue-600 px-5 py-3 font-bold text-white transition hover:bg-blue-700"
                >
                  {isGerman ? "Mitglied speichern" : "Üyeyi Kaydet"}
                </button>
              </form>
            </SectionCard>

            <SectionCard
              eyebrow={isGerman ? "AUFGABENZUWEISUNG" : "GÖREV ATAMASI"}
              title={isGerman ? "Position zuweisen" : "Görev Ata"}
              description={
                isGerman
                  ? "Ein aktives Vorstandsmitglied einer passenden Position zuweisen."
                  : "Aktif bir yönetim üyesini uygun göreve ata."
              }
            >
              <form action={createBoardAssignment} className="space-y-5">
                <div>
                  <label
                    htmlFor="positionId"
                    className="mb-2 block text-sm font-bold"
                  >
                    {isGerman ? "Position *" : "Görev *"}
                  </label>
                  <select
                    id="positionId"
                    name="positionId"
                    required
                    defaultValue=""
                    className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 outline-none focus:border-emerald-500"
                  >
                    <option value="" disabled>
                      {isGerman ? "Position auswählen" : "Görev seçiniz"}
                    </option>
                    {positions.map((position) => (
                      <option key={position.id} value={position.id}>
                        {position.title}
                        {assignmentByPositionId.has(position.id)
                          ? isGerman
                            ? " — Besetzt"
                            : " — Dolu"
                          : ""}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="memberId"
                    className="mb-2 block text-sm font-bold"
                  >
                    {isGerman ? "Vorstandsmitglied *" : "Yönetim Üyesi *"}
                  </label>
                  <select
                    id="memberId"
                    name="memberId"
                    required
                    defaultValue=""
                    className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 outline-none focus:border-emerald-500"
                  >
                    <option value="" disabled>
                      {isGerman ? "Mitglied auswählen" : "Üye seçiniz"}
                    </option>
                    {members.map((member) => (
                      <option key={member.id} value={member.id}>
                        {member.full_name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="startDate"
                    className="mb-2 block text-sm font-bold"
                  >
                    {isGerman ? "Beginn der Aufgabe *" : "Görev Başlangıç Tarihi *"}
                  </label>
                  <input
                    id="startDate"
                    name="startDate"
                    type="date"
                    required
                    defaultValue={today}
                    className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-emerald-500"
                  />
                </div>

                <div>
                  <label
                    htmlFor="assignmentNote"
                    className="mb-2 block text-sm font-bold"
                  >
                    {isGerman ? "Zuweisungsnotiz" : "Atama Notu"}
                  </label>
                  <textarea
                    id="assignmentNote"
                    name="assignmentNote"
                    rows={2}
                    placeholder={isGerman ? "z. B. durch Wahl in der Mitgliederversammlung beauftragt." : "Örn. Genel kurul seçimi ile görevlendirildi."}
                    className="w-full resize-y rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-emerald-500"
                  />
                </div>

                <button
                  type="submit"
                  className="w-full rounded-xl bg-emerald-600 px-5 py-3 font-bold text-white transition hover:bg-emerald-700"
                >
                  {isGerman ? "Position zuweisen" : "Görevi Ata"}
                </button>
              </form>
            </SectionCard>
          </section>
        )}
      </div>
    </main>
  );
}