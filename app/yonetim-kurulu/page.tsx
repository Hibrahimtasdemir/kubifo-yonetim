import Link from "next/link";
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

function formatDate(dateValue: string | null) {
  if (!dateValue) {
    return "—";
  }

  const date = new Date(`${dateValue}T12:00:00`);

  if (Number.isNaN(date.getTime())) {
    return "—";
  }

  return new Intl.DateTimeFormat("tr-TR", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  }).format(date);
}

function getSuccessMessage(success?: string) {
  const messages: Record<string, string> = {
    "position-created": "Yeni görev ve sorumluluk alanı eklendi.",
    "member-created": "Yeni yönetim kurulu üyesi eklendi.",
    "assignment-created": "Görev ataması başarıyla oluşturuldu.",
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
  const successMessage = getSuccessMessage(success);
  const today = getToday();

  return (
    <main className="min-h-screen bg-slate-100 p-4 text-slate-900 sm:p-6 md:p-8">
      <div className="mx-auto max-w-[1440px]">
        <PageHeader
          eyebrow="KUBIFO YÖNETİM YAPISI"
          title="Yönetim Kurulu ve Görev Dağılımı"
          description={
            canManageBoard
              ? "Yönetim kurulu üyelerini, görev alanlarını ve sorumluluklarını tek ekrandan yönet."
              : "Yönetim kurulu üyelerini, görev alanlarını ve sorumluluklarını salt okunur olarak görüntüle."
          }
          actions={
            canManageBoard ? (
              <Link
                href="#yonetim-islemleri"
                className="inline-flex min-h-11 items-center justify-center rounded-xl bg-[#264253] px-5 py-3 text-sm font-bold text-white transition hover:bg-[#1b3140]"
              >
                Yönetim İşlemleri
              </Link>
            ) : (
              <StatusPill tone="info">Salt okunur</StatusPill>
            )
          }
        />

        {canManageBoard && successMessage && (
          <ToastNotification type="success" title={successMessage} />
        )}

        {canManageBoard && formError && (
          <ToastNotification
            type="error"
            title="İşlem tamamlanamadı."
            description={formError}
          />
        )}

        {databaseError && (
          <div
            role="alert"
            className="mb-6 rounded-2xl border border-red-200 bg-red-50 p-4 text-red-800"
          >
            <p className="font-bold">
              Yönetim kurulu verileri alınamadı.
            </p>
            <p className="mt-1 text-sm">
              VS Code terminalindeki hata mesajını kontrol et.
            </p>
          </div>
        )}

        {!canManageBoard && (
          <div className="mb-6 rounded-2xl border border-blue-200 bg-blue-50 p-4 text-blue-800">
            <p className="font-bold">Salt okunur öğretmen görünümü</p>
            <p className="mt-1 text-sm leading-6">
              Görev tanımlama, üye ekleme, atama ve görev sonlandırma işlemleri
              bu görünümde kapalıdır.
            </p>
          </div>
        )}

        <section className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            title="AKTİF GÖREV"
            value={positions.length}
            description="Tanımlı yönetim kurulu görevleri"
            tone="brand"
          />

          <StatCard
            title="DOLU GÖREV"
            value={filledPositionCount}
            description="Aktif üye ataması bulunan görevler"
            tone="emerald"
          />

          <StatCard
            title="BOŞ GÖREV"
            value={vacantPositionCount}
            description="Henüz atama yapılmamış görevler"
            tone={vacantPositionCount > 0 ? "amber" : "slate"}
          />

          <StatCard
            title="AKTİF ÜYE"
            value={members.length}
            description="Yönetim kurulunda görev alabilecek kişiler"
            tone="violet"
          />
        </section>

        <SectionCard
          className="mb-6"
          eyebrow="ORGANİZASYON ŞEMASI"
          title="Aktif Yönetim Kurulu"
          description="Görevler hiyerarşi ve sıralama bilgisine göre gösterilir."
        >
          {positions.length === 0 ? (
            <EmptyState
              title="Henüz yönetim görevi tanımlanmadı"
              description={
                canManageBoard
                  ? "Aşağıdaki yönetim işlemleri bölümünden ilk görev tanımını oluşturabilirsin."
                  : "Görüntülenecek aktif yönetim görevi bulunmuyor."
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
                        {member?.full_name ?? "Atama bekliyor"}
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
                            Görev başlangıcı:{" "}
                            {formatDate(assignment?.start_date ?? null)}
                          </p>

                          {canManageBoard && assignment && (
                            <Link
                              href={`/yonetim-kurulu/atamalar/${assignment.id}/sonlandir`}
                              className="mt-4 inline-flex min-h-10 items-center justify-center rounded-xl bg-red-600 px-4 py-2 text-sm font-bold text-white transition hover:bg-red-700"
                            >
                              Görevi Sonlandır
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
                        {member?.full_name ?? "Atama bekliyor"}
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
                            <p className="mt-3 text-xs text-slate-400">
                              Görev başlangıcı:{" "}
                              {formatDate(assignment?.start_date ?? null)}
                            </p>

                            {canManageBoard && assignment && (
                              <Link
                                href={`/yonetim-kurulu/atamalar/${assignment.id}/sonlandir`}
                                className="mt-4 inline-flex min-h-10 items-center justify-center rounded-xl bg-red-600 px-4 py-2 text-sm font-bold text-white transition hover:bg-red-700"
                              >
                                Görevi Sonlandır
                              </Link>
                            )}
                          </>
                        ) : (
                          <p className="font-semibold text-amber-700">
                            Bu görev için henüz bir kişi atanmamış.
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
          eyebrow="GÖREV VE SORUMLULUKLAR"
          title="Görev Tanımları"
          description="Yönetim kurulundaki her görevin temel sorumluluk alanları."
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
              title="Görev tanımı bulunamadı"
              description="Görüntülenecek aktif görev tanımı bulunmuyor."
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
              eyebrow="YENİ GÖREV"
              title="Görev Tanımla"
              description="Yeni bir yönetim görevi ve sorumluluk alanı oluştur."
            >
              <form action={createBoardPosition} className="space-y-5">
                <div>
                  <label
                    htmlFor="title"
                    className="mb-2 block text-sm font-bold"
                  >
                    Görev Unvanı *
                  </label>
                  <input
                    id="title"
                    name="title"
                    required
                    placeholder="Örn. Eğitim Koordinatörü"
                    className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-violet-500"
                  />
                </div>

                <div>
                  <label
                    htmlFor="responsibilities"
                    className="mb-2 block text-sm font-bold"
                  >
                    Temel Sorumluluklar *
                  </label>
                  <textarea
                    id="responsibilities"
                    name="responsibilities"
                    required
                    rows={4}
                    placeholder="Bu görevin ana sorumluluklarını yazın."
                    className="w-full resize-y rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-violet-500"
                  />
                </div>

                <div>
                  <label
                    htmlFor="description"
                    className="mb-2 block text-sm font-bold"
                  >
                    Ek Açıklama
                  </label>
                  <textarea
                    id="description"
                    name="description"
                    rows={2}
                    placeholder="İsteğe bağlı ek açıklama"
                    className="w-full resize-y rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-violet-500"
                  />
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="hierarchyLevel"
                      className="mb-2 block text-sm font-bold"
                    >
                      Hiyerarşi Seviyesi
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
                      Sıralama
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
                  Görevi Kaydet
                </button>
              </form>
            </SectionCard>

            <SectionCard
              eyebrow="YENİ ÜYE"
              title="Yönetim Üyesi Ekle"
              description="Göreve atanabilecek yeni bir yönetim kurulu üyesi oluştur."
            >
              <form action={createBoardMember} className="space-y-5">
                <div>
                  <label
                    htmlFor="fullName"
                    className="mb-2 block text-sm font-bold"
                  >
                    Ad Soyad *
                  </label>
                  <input
                    id="fullName"
                    name="fullName"
                    required
                    placeholder="Örn. Ahmet Yılmaz"
                    className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-violet-500"
                  />
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="phone"
                      className="mb-2 block text-sm font-bold"
                    >
                      Telefon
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
                      E-posta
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
                    Dahili Not
                  </label>
                  <textarea
                    id="note"
                    name="note"
                    rows={2}
                    placeholder="İsteğe bağlı iç not"
                    className="w-full resize-y rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-violet-500"
                  />
                </div>

                <button
                  type="submit"
                  className="w-full rounded-xl bg-blue-600 px-5 py-3 font-bold text-white transition hover:bg-blue-700"
                >
                  Üyeyi Kaydet
                </button>
              </form>
            </SectionCard>

            <SectionCard
              eyebrow="GÖREV ATAMASI"
              title="Görev Ata"
              description="Aktif bir yönetim üyesini uygun göreve ata."
            >
              <form action={createBoardAssignment} className="space-y-5">
                <div>
                  <label
                    htmlFor="positionId"
                    className="mb-2 block text-sm font-bold"
                  >
                    Görev *
                  </label>
                  <select
                    id="positionId"
                    name="positionId"
                    required
                    defaultValue=""
                    className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 outline-none focus:border-emerald-500"
                  >
                    <option value="" disabled>
                      Görev seçiniz
                    </option>
                    {positions.map((position) => (
                      <option key={position.id} value={position.id}>
                        {position.title}
                        {assignmentByPositionId.has(position.id)
                          ? " — Dolu"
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
                    Yönetim Üyesi *
                  </label>
                  <select
                    id="memberId"
                    name="memberId"
                    required
                    defaultValue=""
                    className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 outline-none focus:border-emerald-500"
                  >
                    <option value="" disabled>
                      Üye seçiniz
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
                    Görev Başlangıç Tarihi *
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
                    Atama Notu
                  </label>
                  <textarea
                    id="assignmentNote"
                    name="assignmentNote"
                    rows={2}
                    placeholder="Örn. Genel kurul seçimi ile görevlendirildi."
                    className="w-full resize-y rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-emerald-500"
                  />
                </div>

                <button
                  type="submit"
                  className="w-full rounded-xl bg-emerald-600 px-5 py-3 font-bold text-white transition hover:bg-emerald-700"
                >
                  Görevi Ata
                </button>
              </form>
            </SectionCard>
          </section>
        )}
      </div>
    </main>
  );
}