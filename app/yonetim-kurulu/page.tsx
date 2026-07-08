import Link from "next/link";
import { requireAnyRole } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";
import {
  createBoardAssignment,
  createBoardMember,
  createBoardPosition,
} from "./actions";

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
  return new Date().toISOString().slice(0, 10);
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

  return success ? messages[success] : null;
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
  await requireAnyRole("admin");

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

  if (
  positionsResponse.error ||
  membersResponse.error ||
  assignmentsResponse.error
) {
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
    <main className="min-h-screen bg-slate-100 p-6 text-slate-900 md:p-10">
      <div className="mx-auto max-w-7xl">
        <header className="mb-8 flex flex-col gap-5 rounded-3xl bg-white p-6 shadow-sm md:flex-row md:items-center md:justify-between">
          <div>
            <Link
              href="/"
              className="text-sm font-semibold text-blue-600 hover:underline"
            >
              ← Ana sayfaya dön
            </Link>

            <p className="mt-5 text-sm font-bold tracking-widest text-[#264253]">
              KUBIFO YÖNETİM YAPISI
            </p>

            <h1 className="mt-2 text-3xl font-bold">
              Yönetim Kurulu ve Görev Dağılımı
            </h1>

            <p className="mt-2 max-w-3xl text-slate-500">
              Yönetim kurulu üyelerini, görev alanlarını ve sorumluluklarını
              tek bir ekrandan takip edebilirsin.
            </p>
          </div>

          <div className="grid grid-cols-3 gap-3 text-center">
            <div className="rounded-2xl bg-[#edf4f7] px-4 py-3 text-[#264253]">
              <p className="text-xs font-bold tracking-widest">GÖREV</p>
              <p className="mt-1 text-2xl font-black">{positions.length}</p>
            </div>

            <div className="rounded-2xl bg-green-50 px-4 py-3 text-green-800">
              <p className="text-xs font-bold tracking-widest">DOLU</p>
              <p className="mt-1 text-2xl font-black">
                {filledPositionCount}
              </p>
            </div>

            <div className="rounded-2xl bg-amber-50 px-4 py-3 text-amber-800">
              <p className="text-xs font-bold tracking-widest">BOŞ</p>
              <p className="mt-1 text-2xl font-black">
                {vacantPositionCount}
              </p>
            </div>
          </div>
        </header>

        {successMessage && (
          <div className="mb-6 rounded-xl border border-green-200 bg-green-50 p-4 text-green-800">
            <p className="font-bold">{successMessage}</p>
          </div>
        )}

        {formError && (
          <div className="mb-6 rounded-xl border border-red-200 bg-red-50 p-4 text-red-800">
            <p className="font-bold">İşlem tamamlanamadı.</p>
            <p className="mt-1 text-sm">{formError}</p>
          </div>
        )}

        <section className="rounded-3xl bg-white p-6 shadow-sm md:p-8">
          <div className="border-b border-slate-200 pb-6">
            <p className="text-sm font-bold tracking-widest text-violet-600">
              ORGANİZASYON ŞEMASI
            </p>

            <h2 className="mt-2 text-2xl font-bold">
              Aktif Yönetim Kurulu
            </h2>
          </div>

          {positions.length === 0 ? (
            <div className="mt-6 rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-10 text-center text-slate-500">
              Henüz yönetim görevi tanımlanmadı.
            </div>
          ) : (
            <>
              <div className="mx-auto mt-8 max-w-2xl">
                {presidentPositions.map((position) => {
                  const assignment = assignmentByPositionId.get(position.id);
                  const member = assignment?.board_members;

                  return (
                    <article
                      key={position.id}
                      className="rounded-3xl border-2 border-[#264253] bg-[#edf4f7] p-6 text-center shadow-sm"
                    >
                      <p className="text-sm font-bold tracking-widest text-[#264253]">
                        {position.title.toUpperCase()}
                      </p>

                      <h3 className="mt-3 text-3xl font-black text-slate-900">
                        {member?.full_name ?? "Atama bekliyor"}
                      </h3>

                      <p className="mx-auto mt-4 max-w-xl text-sm leading-6 text-slate-600">
                        {position.responsibilities}
                      </p>

                      {member && (
                        <div className="mt-5 text-sm text-slate-600">
                          {member.phone && <p>{member.phone}</p>}
                          {member.email && <p className="mt-1">{member.email}</p>}
                          {assignment && (
  <Link
    href={`/yonetim-kurulu/atamalar/${assignment.id}/sonlandir`}
    className="mt-4 inline-block rounded-xl bg-red-600 px-4 py-2 text-sm font-bold text-white transition hover:bg-red-700"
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

              {presidentPositions.length > 0 && otherPositions.length > 0 && (
                <div className="mx-auto h-10 w-px bg-slate-300" />
              )}

              <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
                {otherPositions.map((position) => {
                  const assignment = assignmentByPositionId.get(position.id);
                  const member = assignment?.board_members;

                  return (
                    <article
                      key={position.id}
                      className="rounded-2xl border border-slate-200 p-5"
                    >
                      <p className="text-sm font-bold tracking-widest text-violet-600">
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
                            {member.email && <p className="mt-1">{member.email}</p>}
                            <p className="mt-3 text-xs text-slate-400">
                               {assignment && (
  <Link
    href={`/yonetim-kurulu/atamalar/${assignment.id}/sonlandir`}
    className="mt-4 inline-block rounded-xl bg-red-600 px-4 py-2 text-sm font-bold text-white transition hover:bg-red-700"
  >
    Görevi Sonlandır
  </Link>
)} 
                              Görev başlangıcı: {formatDate(assignment?.start_date ?? null)}
                            </p>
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
        </section>

        <section className="mt-6 grid gap-6 xl:grid-cols-[1fr_1fr]">
          <section className="rounded-3xl bg-white p-6 shadow-sm">
            <p className="text-sm font-bold tracking-widest text-blue-600">
              GÖREV VE SORUMLULUKLAR
            </p>

            <h2 className="mt-2 text-2xl font-bold">
              Görev Tanımları
            </h2>

            <div className="mt-6 space-y-4">
              {positions.map((position) => (
                <article
                  key={position.id}
                  className="rounded-2xl border border-slate-200 p-4"
                >
                  <h3 className="font-bold">{position.title}</h3>
                  <p className="mt-2 text-sm leading-6 text-slate-600">
                    {position.responsibilities}
                  </p>
                </article>
              ))}
            </div>
          </section>

          <section className="space-y-6">
            <details className="rounded-3xl bg-white p-6 shadow-sm">
              <summary className="cursor-pointer text-xl font-bold">
                Yeni Görev Tanımla
              </summary>

              <form action={createBoardPosition} className="mt-6 space-y-5">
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
            </details>

            <details className="rounded-3xl bg-white p-6 shadow-sm">
              <summary className="cursor-pointer text-xl font-bold">
                Yeni Yönetim Üyesi Ekle
              </summary>

              <form action={createBoardMember} className="mt-6 space-y-5">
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
            </details>

            <details className="rounded-3xl bg-white p-6 shadow-sm">
              <summary className="cursor-pointer text-xl font-bold">
                Görev Ataması Yap
              </summary>

              <form action={createBoardAssignment} className="mt-6 space-y-5">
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
            </details>
          </section>
        </section>
      </div>
    </main>
  );
}