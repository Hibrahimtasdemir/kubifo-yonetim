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

export default async function StudentDataManagementPage() {
  const locale = await getLocale();
  const isGerman = locale === "de";

  await requireAnyRole("admin");

  const [studentsResponse, enrollmentsResponse] = await Promise.all([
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
  ]);

  const databaseError =
    studentsResponse.error ||
    enrollmentsResponse.error;

  if (databaseError) {
    console.error("[Öğrenci veri yönetimi liste hatası]", {
      studentsError: studentsResponse.error,
      enrollmentsError: enrollmentsResponse.error,
    });
  }

  const students =
    (studentsResponse.data ?? []) as StudentRow[];

  const enrollments =
    (enrollmentsResponse.data ?? []) as EnrollmentRow[];

  const totalByStudent = new Map<string, number>();
  const activeByStudent = new Map<string, number>();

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
    const totalEnrollmentCount =
      totalByStudent.get(student.id) ?? 0;

    const activeEnrollmentCount =
      activeByStudent.get(student.id) ?? 0;

    return {
      student,
      totalEnrollmentCount,
      activeEnrollmentCount,
      eligible:
        !databaseError &&
        !student.profile_data_erased &&
        !student.is_active &&
        activeEnrollmentCount === 0,
    };
  });

  const activeCount =
    rows.filter((row) => row.student.is_active).length;

  const inactiveCount =
    rows.filter((row) => !row.student.is_active).length;

  const eligibleCount =
    rows.filter((row) => row.eligible).length;

  const erasedCount =
    rows.filter((row) => row.student.profile_data_erased).length;

  return (
    <main className="min-h-screen bg-slate-100 p-6 text-slate-900 md:p-10">
      <div className="mx-auto max-w-[1500px]">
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
              className="inline-flex min-h-11 items-center justify-center rounded-xl border border-slate-200 bg-white px-5 py-3 text-sm font-bold text-slate-700 transition hover:bg-slate-50"
            >
              {isGerman
                ? "Zur Schülerverwaltung"
                : "Öğrenci Yönetimine Dön"}
            </Link>
          }
        />

        {databaseError && (
          <div className="mb-6 rounded-xl border border-red-200 bg-red-50 p-4 text-red-900">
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
            <div className="overflow-x-auto">
              <table className="w-full min-w-[980px] border-collapse text-left">
                <thead>
                  <tr className="border-b border-slate-200 text-sm text-slate-500">
                    <th className="pb-3 font-semibold">
                      {isGerman ? "Schülerprofil" : "Öğrenci"}
                    </th>
                    <th className="pb-3 font-semibold">
                      {isGerman ? "Status" : "Durum"}
                    </th>
                    <th className="pb-3 font-semibold">
                      {isGerman ? "Aktive Einschreibungen" : "Aktif Enrollment"}
                    </th>
                    <th className="pb-3 font-semibold">
                      {isGerman ? "Gesamt" : "Toplam Enrollment"}
                    </th>
                    <th className="pb-3 font-semibold">
                      {isGerman ? "Datenschutzstatus" : "Veri Koruma Durumu"}
                    </th>
                    <th className="pb-3 font-semibold">
                      {isGerman ? "Aktion" : "İşlem"}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row) => {
                    const displayName =
                      row.student.profile_data_erased
                        ? isGerman
                          ? "Anonymisiertes Schülerprofil"
                          : "Anonimleştirilmiş Öğrenci"
                        : `${row.student.first_name} ${row.student.last_name}`.trim();

                    return (
                      <tr
                        key={row.student.id}
                        className="border-b border-slate-100 transition hover:bg-slate-50 last:border-0"
                      >
                        <td className="py-4 pr-4">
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
                        <td className="py-4 pr-4">
                          <StatusPill
                            tone={
                              row.student.is_active
                                ? "success"
                                : "neutral"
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
                        <td className="py-4 pr-4 tabular-nums">
                          {row.activeEnrollmentCount}
                        </td>
                        <td className="py-4 pr-4 tabular-nums">
                          {row.totalEnrollmentCount}
                        </td>
                        <td className="py-4 pr-4">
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
                        <td className="py-4">
                          <Link
                            href={`/ogrenciler/veri-yonetimi/${row.student.id}`}
                            className="inline-flex min-h-10 items-center justify-center rounded-xl border border-[#264253]/20 bg-[#edf4f7] px-4 py-2 text-sm font-black text-[#264253] transition hover:bg-[#dce9ef]"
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
          )}
        </SectionCard>
      </div>
    </main>
  );
}
