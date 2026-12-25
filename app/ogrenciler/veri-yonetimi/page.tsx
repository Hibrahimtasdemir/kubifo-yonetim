import Link from "next/link";
import { getLocale } from "next-intl/server";
import { requireAnyRole } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";
import EmptyState from "@/components/ui/EmptyState";
import PageHeader from "@/components/ui/PageHeader";
import SectionCard from "@/components/ui/SectionCard";
import StatCard from "@/components/ui/StatCard";
import StatusPill from "@/components/ui/StatusPill";

type StudentRow = {
  id: string;
  first_name: string;
  last_name: string;
  is_active: boolean;
  inactive_at: string | null;
  profile_data_erased: boolean;
};

type EnrollmentRow = {
  student_id: string;
  is_active: boolean;
};

type SpecialCategoryAuthorizationStatus =
  | "review_required"
  | "active"
  | "withdrawn";

type SpecialCategoryAuthorizationRow = {
  student_id: string;
  status: SpecialCategoryAuthorizationStatus;
  created_at: string;
};

type StudentDataManagementPageProps = {
  searchParams: Promise<{
    page?: string;
  }>;
};

const SPECIAL_CATEGORY_CODE = "religious_education_progress";
const SPECIAL_CATEGORY_PURPOSE_CODE = "learning_progress_tracking";
const STUDENTS_PER_PAGE = 10;

const SPECIAL_CATEGORY_STATUS_PRIORITY: Record<
  SpecialCategoryAuthorizationStatus,
  number
> = {
  active: 3,
  review_required: 2,
  withdrawn: 1,
};

function getPageNumbers(currentPage: number, totalPages: number) {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, index) => index + 1);
  }

  const pages = new Set<number>([
    1,
    totalPages,
    currentPage - 1,
    currentPage,
    currentPage + 1,
  ]);

  return Array.from(pages)
    .filter((page) => page >= 1 && page <= totalPages)
    .sort((first, second) => first - second);
}

export default async function StudentDataManagementPage({
  searchParams,
}: StudentDataManagementPageProps) {
  const locale = await getLocale();
  const isGerman = locale === "de";
  const { page } = await searchParams;

  await requireAnyRole("admin");

  const [
    studentsResponse,
    enrollmentsResponse,
    specialCategoryResponse,
    approvedPolicyResponse,
  ] = await Promise.all([
    supabaseAdmin
      .from("students")
      .select(
        "id, first_name, last_name, is_active, inactive_at, profile_data_erased",
      )
      .order("last_name")
      .order("first_name"),

    supabaseAdmin
      .from("enrollments")
      .select("student_id, is_active"),

    supabaseAdmin
      .from("student_special_category_authorizations")
      .select("student_id, status, created_at")
      .eq("category_code", SPECIAL_CATEGORY_CODE)
      .eq("purpose_code", SPECIAL_CATEGORY_PURPOSE_CODE)
      .order("created_at", { ascending: false }),

    supabaseAdmin
      .from("special_category_processing_policies")
      .select("id", {
        count: "exact",
        head: true,
      })
      .eq("category_code", SPECIAL_CATEGORY_CODE)
      .eq("purpose_code", SPECIAL_CATEGORY_PURPOSE_CODE)
      .eq("status", "approved"),
  ]);

  const databaseError =
    studentsResponse.error ||
    enrollmentsResponse.error ||
    specialCategoryResponse.error ||
    approvedPolicyResponse.error;

  if (databaseError) {
    console.error("[Öğrenci veri yönetimi liste hatası]", {
      studentsError: studentsResponse.error,
      enrollmentsError: enrollmentsResponse.error,
      specialCategoryError: specialCategoryResponse.error,
      approvedPolicyError: approvedPolicyResponse.error,
    });
  }

  const students = (studentsResponse.data ?? []) as StudentRow[];
  const enrollments = (enrollmentsResponse.data ?? []) as EnrollmentRow[];
  const specialCategoryRows = (specialCategoryResponse.data ??
    []) as SpecialCategoryAuthorizationRow[];

  const totalByStudent = new Map<string, number>();
  const activeByStudent = new Map<string, number>();
  const specialCategoryStatusByStudent =
    new Map<string, SpecialCategoryAuthorizationStatus>();

  for (const authorization of specialCategoryRows) {
    const current = specialCategoryStatusByStudent.get(
      authorization.student_id,
    );

    if (
      !current ||
      SPECIAL_CATEGORY_STATUS_PRIORITY[authorization.status] >
        SPECIAL_CATEGORY_STATUS_PRIORITY[current]
    ) {
      specialCategoryStatusByStudent.set(
        authorization.student_id,
        authorization.status,
      );
    }
  }

  for (const enrollment of enrollments) {
    totalByStudent.set(
      enrollment.student_id,
      (totalByStudent.get(enrollment.student_id) ?? 0) + 1,
    );

    if (enrollment.is_active) {
      activeByStudent.set(
        enrollment.student_id,
        (activeByStudent.get(enrollment.student_id) ?? 0) + 1,
      );
    }
  }

  const rows = students.map((student) => {
    const totalEnrollmentCount = totalByStudent.get(student.id) ?? 0;
    const activeEnrollmentCount = activeByStudent.get(student.id) ?? 0;

    return {
      student,
      totalEnrollmentCount,
      activeEnrollmentCount,
      specialCategoryStatus:
        specialCategoryStatusByStudent.get(student.id) ?? null,
      eligible:
        !databaseError &&
        !student.profile_data_erased &&
        !student.is_active &&
        activeEnrollmentCount === 0,
    };
  });

  const activeCount = rows.filter((row) => row.student.is_active).length;
  const inactiveCount = rows.filter((row) => !row.student.is_active).length;
  const eligibleCount = rows.filter((row) => row.eligible).length;
  const erasedCount = rows.filter(
    (row) => row.student.profile_data_erased,
  ).length;

  const specialCategoryReviewCount = rows.filter(
    (row) => row.specialCategoryStatus === "review_required",
  ).length;

  const specialCategoryActiveCount = rows.filter(
    (row) => row.specialCategoryStatus === "active",
  ).length;

  const approvedPolicyCount = approvedPolicyResponse.count ?? 0;
  const totalPages = Math.max(1, Math.ceil(rows.length / STUDENTS_PER_PAGE));
  const requestedPage = Number.parseInt(page ?? "1", 10);
  const currentPage = Math.min(
    Math.max(Number.isFinite(requestedPage) ? requestedPage : 1, 1),
    totalPages,
  );
  const startIndex = (currentPage - 1) * STUDENTS_PER_PAGE;
  const visibleRows = rows.slice(startIndex, startIndex + STUDENTS_PER_PAGE);
  const firstVisibleRow = rows.length > 0 ? startIndex + 1 : 0;
  const lastVisibleRow = Math.min(startIndex + STUDENTS_PER_PAGE, rows.length);
  const pageNumbers = getPageNumbers(currentPage, totalPages);

  return (
    <main className="min-h-screen overflow-x-clip bg-transparent p-4 text-slate-900 sm:p-6 md:p-8">
      <div className="mx-auto max-w-[1320px]">
        <PageHeader
          eyebrow={
            isGerman
              ? "DATENSCHUTZ · SCHÜLERDATEN"
              : "VERİ KORUMA · ÖĞRENCİ VERİLERİ"
          }
          title={
            isGerman
              ? "Verwaltung von Schülerdaten"
              : "Öğrenci Veri Yönetimi"
          }
          description={
            isGerman
              ? "Prüfe Schülerstatus und aktive Bildungszuordnungen vor der Minimierung direkter Profildaten."
              : "Doğrudan profil verilerini minimize etmeden önce öğrenci durumunu ve aktif eğitim bağlantılarını kontrol et."
          }
          actions={
            <Link
              href="/ogrenciler"
              className="inline-flex min-h-11 items-center justify-center rounded-xl border border-slate-300 bg-white px-5 py-3 text-sm font-bold text-slate-700 shadow-sm transition hover:border-slate-400 hover:bg-slate-50"
            >
              {isGerman
                ? "Zur Schülerverwaltung"
                : "Öğrenci Yönetimine Dön"}
            </Link>
          }
        />

        {databaseError && (
          <div className="mb-6 rounded-2xl border border-red-300 bg-red-50 p-4 text-red-900 shadow-sm">
            <p className="font-black">
              {isGerman
                ? "Ein Teil der Prüfdaten konnte nicht geladen werden."
                : "Kontrol verilerinin bir kısmı alınamadı."}
            </p>
            <p className="mt-1 text-sm">
              {isGerman
                ? "Kein Datensatz wird als anonymisierbar markiert, solange Prüfdaten fehlen."
                : "Kontrol verileri eksikken hiçbir kayıt anonimleştirmeye uygun gösterilmez."}
            </p>
          </div>
        )}

        <section className="mb-8 grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            title={isGerman ? "AKTIV" : "AKTİF"}
            value={activeCount}
            description={
              isGerman
                ? "Profilminimierung gesperrt"
                : "Profil minimizasyonu blokeli"
            }
            tone="blue"
          />
          <StatCard
            title={isGerman ? "INAKTIV" : "PASİF"}
            value={inactiveCount}
            description={
              isGerman
                ? "Für Einzelfallprüfung verfügbar"
                : "Tekil incelemeye açık"
            }
            tone="slate"
          />
          <StatCard
            title={isGerman ? "JETZT PRÜFBAR" : "ŞİMDİ UYGUN"}
            value={eligibleCount}
            description={
              isGerman
                ? "Inaktiv, ohne aktive Einschreibung"
                : "Pasif, aktif enrollment yok"
            }
            tone="emerald"
          />
          <StatCard
            title={isGerman ? "PROFIL MINIMIERT" : "PROFİL MİNİMİZE"}
            value={erasedCount}
            description={
              isGerman
                ? "Direkte Profildaten entfernt"
                : "Doğrudan profil verileri kaldırılmış"
            }
            tone="violet"
          />
        </section>

        <SectionCard
          eyebrow={isGerman ? "PRÜFLISTE" : "İNCELEME LİSTESİ"}
          title={
            isGerman
              ? "Schülerprofile und Bildungsstatus"
              : "Öğrenci Profilleri ve Eğitim Durumu"
          }
          description={
            isGerman
              ? "Aufbewahrte Finanz-, Bildungs- und Beziehungsdaten werden im Detail separat angezeigt und nicht automatisch gelöscht."
              : "Saklanan finansal, eğitimsel ve ilişkisel geçmişler detayda ayrıca gösterilir ve otomatik silinmez."
          }
        >
          <div className="mb-5 grid gap-3 md:grid-cols-3">
            <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 shadow-sm">
              <p className="text-xs font-black tracking-widest text-amber-800">
                {isGerman
                  ? "ART. 9 · PRÜFUNG ERFORDERLICH"
                  : "ART. 9 · İNCELEME GEREKLİ"}
              </p>
              <p className="mt-2 text-2xl font-black tabular-nums text-amber-950">
                {specialCategoryReviewCount}
              </p>
            </div>

            <div className="rounded-xl border border-emerald-300 bg-emerald-50 p-4 shadow-sm">
              <p className="text-xs font-black tracking-widest text-emerald-800">
                {isGerman
                  ? "AKTIVE AUTORISIERUNG"
                  : "AKTİF YETKİLENDİRME"}
              </p>
              <p className="mt-2 text-2xl font-black tabular-nums text-emerald-950">
                {specialCategoryActiveCount}
              </p>
            </div>

            <div className="rounded-xl border border-slate-300 bg-slate-50 p-4 shadow-sm">
              <p className="text-xs font-black tracking-widest text-slate-600">
                {isGerman
                  ? "GENEHMIGTE GOVERNANCE-POLICY"
                  : "ONAYLI GOVERNANCE POLICY"}
              </p>
              <p className="mt-2 text-2xl font-black tabular-nums text-slate-950">
                {approvedPolicyCount}
              </p>
              {approvedPolicyCount === 0 && (
                <p className="mt-1 text-xs text-slate-500">
                  {isGerman
                    ? "Aktivierung bleibt gesperrt."
                    : "Aktivasyon kapalı kalır."}
                </p>
              )}
            </div>
          </div>

          {rows.length === 0 ? (
            <EmptyState
              title={
                isGerman
                  ? "Keine Schülerprofile gefunden"
                  : "Öğrenci kaydı bulunamadı"
              }
              description={
                isGerman
                  ? "Derzeit gibt es keinen Datensatz zur Prüfung."
                  : "Şu anda incelenecek öğrenci kaydı bulunmuyor."
              }
            />
          ) : (
            <>
              <div className="kubifo-card-table-shell overflow-x-auto rounded-2xl border border-slate-300 bg-white shadow-sm">
                <table className="kubifo-sticky-action kubifo-card-table w-full min-w-[1160px] border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-300 bg-slate-50/90 text-xs font-black uppercase tracking-[0.08em] text-slate-500">
                      <th className="px-4 py-3 font-black">
                        {isGerman ? "Schülerprofil" : "Öğrenci"}
                      </th>
                      <th className="px-4 py-3 font-black">
                        {isGerman ? "Status" : "Durum"}
                      </th>
                      <th className="px-4 py-3 font-black">
                        {isGerman
                          ? "Aktive Einschreibungen"
                          : "Aktif Enrollment"}
                      </th>
                      <th className="px-4 py-3 font-black">
                        {isGerman ? "Gesamt" : "Toplam Enrollment"}
                      </th>
                      <th className="px-4 py-3 font-black">
                        {isGerman
                          ? "Datenschutzstatus"
                          : "Veri Koruma Durumu"}
                      </th>
                      <th className="px-4 py-3 font-black">
                        {isGerman ? "Besondere Kategorie" : "Özel Kategori"}
                      </th>
                      <th className="px-4 py-3 font-black">
                        {isGerman ? "Aktion" : "İşlem"}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {visibleRows.map((row) => {
                      const displayName = row.student.profile_data_erased
                        ? isGerman
                          ? "Anonymisiertes Schülerprofil"
                          : "Anonimleştirilmiş Öğrenci"
                        : `${row.student.first_name} ${row.student.last_name}`.trim();

                      return (
                        <tr
                          key={row.student.id}
                          className="border-b border-slate-200 transition hover:bg-[#edf4f7]/60 last:border-0"
                        >
                          <td data-card="title" className="px-4 py-4">
                            <p className="font-bold text-slate-950">
                              {displayName}
                            </p>
                            {!row.student.is_active &&
                              row.student.inactive_at && (
                                <p className="mt-1 text-xs text-slate-500">
                                  {isGerman ? "Inaktiv seit" : "Pasif tarih"}{" "}
                                  {row.student.inactive_at}
                                </p>
                              )}
                          </td>
                          <td
                            data-label={isGerman ? "Status" : "Durum"}
                            className="px-4 py-4"
                          >
                            <StatusPill
                              tone={
                                row.student.is_active ? "success" : "neutral"
                              }
                            >
                              {row.student.is_active
                                ? isGerman
                                  ? "Aktiv"
                                  : "Aktif"
                                : isGerman
                                  ? "Inaktiv"
                                  : "Pasif"}
                            </StatusPill>
                          </td>
                          <td
                            data-label={isGerman ? "Aktive Einschreibungen" : "Aktif Enrollment"}
                            className="px-4 py-4 tabular-nums"
                          >
                            {row.activeEnrollmentCount}
                          </td>
                          <td
                            data-label={isGerman ? "Gesamt" : "Toplam Enrollment"}
                            className="px-4 py-4 tabular-nums"
                          >
                            {row.totalEnrollmentCount}
                          </td>
                          <td
                            data-label={isGerman ? "Datenschutzstatus" : "Veri Koruma Durumu"}
                            className="px-4 py-4"
                          >
                            {row.student.profile_data_erased ? (
                              <StatusPill tone="neutral">
                                {isGerman ? "Profil minimiert" : "Profil minimize"}
                              </StatusPill>
                            ) : row.eligible ? (
                              <StatusPill tone="success">
                                {isGerman ? "Prüfbar" : "Uygun"}
                              </StatusPill>
                            ) : (
                              <StatusPill tone="warning">
                                {isGerman ? "Gesperrt" : "Bloke"}
                              </StatusPill>
                            )}
                          </td>
                          <td
                            data-label={isGerman ? "Besondere Kategorie" : "Özel Kategori"}
                            className="px-4 py-4"
                          >
                            {row.specialCategoryStatus === "review_required" ? (
                              <StatusPill tone="warning">
                                {isGerman
                                  ? "Prüfung erforderlich"
                                  : "İnceleme Gerekli"}
                              </StatusPill>
                            ) : row.specialCategoryStatus === "active" ? (
                              <StatusPill tone="success">
                                {isGerman
                                  ? "Aktiv autorisiert"
                                  : "Aktif Yetkilendirme"}
                              </StatusPill>
                            ) : row.specialCategoryStatus === "withdrawn" ? (
                              <StatusPill tone="neutral">
                                {isGerman ? "Zurückgezogen" : "Geri Çekildi"}
                              </StatusPill>
                            ) : (
                              <StatusPill tone="neutral">
                                {isGerman ? "Kein Eintrag" : "Kayıt Yok"}
                              </StatusPill>
                            )}
                          </td>
                          <td data-card="action" className="px-4 py-4">
                            <Link
                              href={`/ogrenciler/veri-yonetimi/${row.student.id}`}
                              className="inline-flex min-h-10 items-center justify-center rounded-xl border border-[#264253]/25 bg-[#edf4f7] px-4 py-2 text-sm font-black text-[#264253] shadow-sm transition hover:border-[#264253]/40 hover:bg-[#dce9ef]"
                            >
                              {isGerman ? "Prüfen" : "İncele"}
                            </Link>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {totalPages > 1 && (
                <nav
                  aria-label={
                    isGerman
                      ? "Seitennavigation der Schülerdaten"
                      : "Öğrenci verileri sayfalama"
                  }
                  className="mt-5 flex flex-col gap-3 rounded-2xl border border-slate-300 bg-slate-50 p-4 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div>
                    <p className="text-sm font-black text-slate-700">
                      {isGerman
                        ? `Seite ${currentPage} / ${totalPages}`
                        : `Sayfa ${currentPage} / ${totalPages}`}
                    </p>
                    <p className="mt-1 text-xs font-semibold text-slate-500">
                      {isGerman
                        ? `${rows.length} Einträge · ${firstVisibleRow}–${lastVisibleRow}`
                        : `${rows.length} kayıt · ${firstVisibleRow}–${lastVisibleRow}`}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      href={`/ogrenciler/veri-yonetimi?page=${Math.max(currentPage - 1, 1)}`}
                      aria-disabled={currentPage === 1}
                      tabIndex={currentPage === 1 ? -1 : undefined}
                      className={`inline-flex min-h-10 items-center justify-center rounded-xl border px-4 py-2 text-sm font-bold transition ${
                        currentPage === 1
                          ? "pointer-events-none border-slate-200 bg-slate-100 text-slate-500"
                          : "border-slate-300 bg-white text-slate-700 hover:border-slate-400 hover:bg-slate-100"
                      }`}
                    >
                      {isGerman ? "Zurück" : "Önceki"}
                    </Link>

                    {pageNumbers.map((pageNumber, index) => {
                      const previousPageNumber = pageNumbers[index - 1];
                      const showGap =
                        previousPageNumber !== undefined &&
                        pageNumber - previousPageNumber > 1;

                      return (
                        <span key={pageNumber} className="contents">
                          {showGap && (
                            <span
                              aria-hidden="true"
                              className="px-1 text-sm font-black text-slate-500"
                            >
                              …
                            </span>
                          )}
                          <Link
                            href={`/ogrenciler/veri-yonetimi?page=${pageNumber}`}
                            aria-current={
                              pageNumber === currentPage ? "page" : undefined
                            }
                            className={`inline-flex h-10 min-w-10 items-center justify-center rounded-xl border px-3 text-sm font-black transition ${
                              pageNumber === currentPage
                                ? "border-[#264253] bg-[#264253] text-white shadow-sm"
                                : "border-slate-300 bg-white text-slate-700 hover:border-slate-400 hover:bg-slate-100"
                            }`}
                          >
                            {pageNumber}
                          </Link>
                        </span>
                      );
                    })}

                    <Link
                      href={`/ogrenciler/veri-yonetimi?page=${Math.min(currentPage + 1, totalPages)}`}
                      aria-disabled={currentPage === totalPages}
                      tabIndex={currentPage === totalPages ? -1 : undefined}
                      className={`inline-flex min-h-10 items-center justify-center rounded-xl border px-4 py-2 text-sm font-bold transition ${
                        currentPage === totalPages
                          ? "pointer-events-none border-slate-200 bg-slate-100 text-slate-500"
                          : "border-slate-300 bg-white text-slate-700 hover:border-slate-400 hover:bg-slate-100"
                      }`}
                    >
                      {isGerman ? "Weiter" : "Sonraki"}
                    </Link>
                  </div>
                </nav>
              )}
            </>
          )}
        </SectionCard>
      </div>
    </main>
  );
}
