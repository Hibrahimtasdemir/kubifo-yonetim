import Link from "next/link";
import { getLocale } from "next-intl/server";
import { requireAnyRole } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";
import EmptyState from "@/components/ui/EmptyState";
import PageHeader from "@/components/ui/PageHeader";
import SectionCard from "@/components/ui/SectionCard";
import StatCard from "@/components/ui/StatCard";
import StatusPill from "@/components/ui/StatusPill";

type GuardianRow = {
  id: string;
  first_name: string;
  last_name: string;
  profile_data_erased: boolean;
  profile_data_erased_at: string | null;
};

type StudentGuardianRow = {
  guardian_id: string;
  student_id: string;
  students: {
    is_active: boolean;
  } | null;
};

type PortalProfileRow = {
  id: string;
  guardian_id: string | null;
  role: string;
  is_active: boolean;
};

type GuardianLinkedRow = {
  guardian_id: string | null;
};

function bump(
  map: Map<string, number>,
  key: string | null,
) {
  if (!key) {
    return;
  }

  map.set(key, (map.get(key) ?? 0) + 1);
}

export default async function GuardianDataManagementPage() {
  const locale = await getLocale();
  const isGerman = locale === "de";

  await requireAnyRole("admin");

  const [
    guardiansResponse,
    studentGuardiansResponse,
    portalProfilesResponse,
    sepaResponse,
    emailResponse,
  ] = await Promise.all([
    supabaseAdmin
      .from("guardians")
      .select(
        "id, first_name, last_name, profile_data_erased, profile_data_erased_at",
      )
      .order("last_name")
      .order("first_name"),

    supabaseAdmin
      .from("student_guardians")
      .select("guardian_id, student_id, students(is_active)"),

    supabaseAdmin
      .from("user_profiles")
      .select("id, guardian_id, role, is_active")
      .not("guardian_id", "is", null),

    supabaseAdmin
      .from("student_sepa_mandates")
      .select("guardian_id")
      .not("guardian_id", "is", null),

    supabaseAdmin
      .from("email_campaign_recipients")
      .select("guardian_id")
      .eq("recipient_type", "guardian")
      .not("guardian_id", "is", null),
  ]);

  const databaseError =
    guardiansResponse.error ||
    studentGuardiansResponse.error ||
    portalProfilesResponse.error ||
    sepaResponse.error ||
    emailResponse.error;

  if (databaseError) {
    console.error("[Veli veri yönetimi liste hatası]", {
      guardiansError: guardiansResponse.error,
      studentGuardiansError: studentGuardiansResponse.error,
      portalProfilesError: portalProfilesResponse.error,
      sepaError: sepaResponse.error,
      emailError: emailResponse.error,
    });
  }

  const guardians =
    (guardiansResponse.data ?? []) as GuardianRow[];

  const studentLinks =
    (studentGuardiansResponse.data ?? []) as unknown as StudentGuardianRow[];

  const portalProfiles =
    (portalProfilesResponse.data ?? []) as PortalProfileRow[];

  const sepaRows =
    (sepaResponse.data ?? []) as GuardianLinkedRow[];

  const emailRows =
    (emailResponse.data ?? []) as GuardianLinkedRow[];

  const totalStudentCountByGuardian = new Map<string, number>();
  const activeStudentCountByGuardian = new Map<string, number>();
  const portalCountByGuardian = new Map<string, number>();
  const sepaCountByGuardian = new Map<string, number>();
  const emailCountByGuardian = new Map<string, number>();

  for (const link of studentLinks) {
    bump(totalStudentCountByGuardian, link.guardian_id);

    if (link.students?.is_active) {
      bump(activeStudentCountByGuardian, link.guardian_id);
    }
  }

  for (const profile of portalProfiles) {
    bump(portalCountByGuardian, profile.guardian_id);
  }

  for (const row of sepaRows) {
    bump(sepaCountByGuardian, row.guardian_id);
  }

  for (const row of emailRows) {
    bump(emailCountByGuardian, row.guardian_id);
  }

  const rows = guardians.map((guardian) => {
    const activeStudentCount =
      activeStudentCountByGuardian.get(guardian.id) ?? 0;

    const totalStudentCount =
      totalStudentCountByGuardian.get(guardian.id) ?? 0;

    const portalCount =
      portalCountByGuardian.get(guardian.id) ?? 0;

    const sepaCount =
      sepaCountByGuardian.get(guardian.id) ?? 0;

    const emailCount =
      emailCountByGuardian.get(guardian.id) ?? 0;

    return {
      guardian,
      activeStudentCount,
      totalStudentCount,
      portalCount,
      sepaCount,
      emailCount,
      eligible:
        !guardian.profile_data_erased &&
        activeStudentCount === 0 &&
        portalCount <= 1,
    };
  });

  const erasedCount = rows.filter(
    (row) => row.guardian.profile_data_erased,
  ).length;

  const eligibleCount = rows.filter(
    (row) => row.eligible,
  ).length;

  const blockedByActiveStudentCount = rows.filter(
    (row) =>
      !row.guardian.profile_data_erased &&
      row.activeStudentCount > 0,
  ).length;

  const portalGuardianCount = rows.filter(
    (row) => row.portalCount > 0,
  ).length;

  return (
    <main className="min-h-screen bg-slate-100 p-6 text-slate-900 md:p-10">
      <div className="mx-auto max-w-[1500px]">
        <PageHeader
          eyebrow={
            isGerman
              ? "DATENSCHUTZ · ELTERNDATEN"
              : "VERİ KORUMA · VELİ VERİLERİ"
          }
          title={
            isGerman
              ? "Verwaltung von Elterndaten"
              : "Veli Veri Yönetimi"
          }
          description={
            isGerman
              ? "Prüfe aktive Schülerverknüpfungen, Portalzugang und aufbewahrungspflichtige Historien, bevor Profildaten anonymisiert werden."
              : "Veli profil verilerini anonimleştirmeden önce aktif öğrenci bağlantılarını, portal erişimini ve saklama kapsamındaki geçmişleri kontrol et."
          }
          actions={
            <Link
              href="/kullanicilar"
              className="inline-flex min-h-11 items-center justify-center rounded-xl border border-slate-200 bg-white px-5 py-3 text-sm font-bold text-slate-700 transition hover:bg-slate-50"
            >
              {isGerman
                ? "Zur Benutzerverwaltung"
                : "Kullanıcı Yönetimine Dön"}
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
                ? "Es werden keine Anonymisierungsaktionen angeboten, solange die Datenlage unvollständig ist."
                : "Veriler eksikken anonimleştirme işlemi sunulmaz."}
            </p>
          </div>
        )}

        <section className="mb-8 grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            title={isGerman ? "ELTERNDATENSÄTZE" : "VELİ KAYDI"}
            value={rows.length}
            description={
              isGerman
                ? "Gespeicherte Elternprofile"
                : "Kayıtlı veli profilleri"
            }
            tone="slate"
          />

          <StatCard
            title={isGerman ? "JETZT PRÜFBAR" : "ŞİMDİ İNCELENEBİLİR"}
            value={eligibleCount}
            description={
              isGerman
                ? "Keine aktive Schülerverknüpfung"
                : "Aktif öğrenci bağlantısı bulunmayanlar"
            }
            tone="emerald"
          />

          <StatCard
            title={isGerman ? "DURCH AKTIVE SCHÜLER GESPERRT" : "AKTİF ÖĞRENCİ NEDENİYLE BLOKE"}
            value={blockedByActiveStudentCount}
            description={
              isGerman
                ? "Anonymisierung ist nicht zulässig"
                : "Anonimleştirme yapılamaz"
            }
            tone="amber"
          />

          <StatCard
            title={isGerman ? "PORTALVERKNÜPFUNG" : "PORTAL BAĞLANTISI"}
            value={portalGuardianCount}
            description={
              isGerman
                ? "Elternprofile mit Benutzerkonto"
                : "Kullanıcı hesabına bağlı veliler"
            }
            tone="violet"
          />
        </section>

        <SectionCard
          eyebrow={
            isGerman
              ? "PRÜFLISTE"
              : "İNCELEME LİSTESİ"
          }
          title={
            isGerman
              ? "Elternprofile und Aufbewahrungsbezüge"
              : "Veli Profilleri ve Saklama Bağlantıları"
          }
          description={
            isGerman
              ? `${erasedCount} Datensatz/Datensätze wurden bereits auf Profilebene anonymisiert. Finanzielle Historien werden separat behandelt.`
              : `${erasedCount} kayıt profil düzeyinde anonimleştirildi. Finansal geçmişler ayrı saklama politikası kapsamında ele alınır.`
          }
        >
          {rows.length === 0 ? (
            <EmptyState
              title={
                isGerman
                  ? "Keine Elternprofile gefunden"
                  : "Veli kaydı bulunamadı"
              }
              description={
                isGerman
                  ? "Es gibt derzeit keinen zu prüfenden Elterndatensatz."
                  : "Şu anda incelenecek bir veli kaydı bulunmuyor."
              }
            />
          ) : (
            <div className="kubifo-card-table-shell overflow-x-auto">
              <table className="kubifo-sticky-action kubifo-card-table w-full min-w-[1120px] border-collapse text-left">
                <thead>
                  <tr className="border-b border-slate-200 text-sm text-slate-500">
                    <th className="pb-3 font-semibold">
                      {isGerman ? "Elternprofil" : "Veli"}
                    </th>
                    <th className="pb-3 font-semibold">
                      {isGerman ? "Aktive Schüler" : "Aktif Öğrenci"}
                    </th>
                    <th className="pb-3 font-semibold">
                      {isGerman ? "Schüler gesamt" : "Toplam Öğrenci Bağı"}
                    </th>
                    <th className="pb-3 font-semibold">
                      {isGerman ? "Portal" : "Portal"}
                    </th>
                    <th className="pb-3 font-semibold">SEPA</th>
                    <th className="pb-3 font-semibold">
                      {isGerman ? "E-Mail-Historie" : "E-posta Geçmişi"}
                    </th>
                    <th className="pb-3 font-semibold">
                      {isGerman ? "Status" : "Durum"}
                    </th>
                    <th className="pb-3 font-semibold">
                      {isGerman ? "Aktion" : "İşlem"}
                    </th>
                  </tr>
                </thead>

                <tbody>
                  {rows.map((row) => {
                    const displayName =
                      row.guardian.profile_data_erased
                        ? isGerman
                          ? "Anonymisiertes Elternprofil"
                          : "Anonimleştirilmiş Veli"
                        : `${row.guardian.first_name} ${row.guardian.last_name}`.trim();

                    return (
                      <tr
                        key={row.guardian.id}
                        className="border-b border-slate-100 transition hover:bg-slate-50 last:border-0"
                      >
                        <td data-card="title" className="py-4 pr-4">
                          <p className="font-bold text-slate-950">
                            {displayName}
                          </p>
                        </td>

                        <td
                          data-label={isGerman ? "Aktive Schüler" : "Aktif Öğrenci"}
                          className="py-4 pr-4 tabular-nums"
                        >
                          {row.activeStudentCount}
                        </td>

                        <td
                          data-label={isGerman ? "Schüler gesamt" : "Toplam Öğrenci Bağı"}
                          className="py-4 pr-4 tabular-nums"
                        >
                          {row.totalStudentCount}
                        </td>

                        <td
                          data-label={isGerman ? "Portal" : "Portal"}
                          className="py-4 pr-4 tabular-nums"
                        >
                          {row.portalCount}
                        </td>

                        <td
                          data-label="SEPA"
                          className="py-4 pr-4 tabular-nums"
                        >
                          {row.sepaCount}
                        </td>

                        <td
                          data-label={isGerman ? "E-Mail-Historie" : "E-posta Geçmişi"}
                          className="py-4 pr-4 tabular-nums"
                        >
                          {row.emailCount}
                        </td>

                        <td
                          data-label={isGerman ? "Status" : "Durum"}
                          className="py-4 pr-4"
                        >
                          {row.guardian.profile_data_erased ? (
                            <StatusPill tone="neutral">
                              {isGerman
                                ? "Profil anonymisiert"
                                : "Profil anonimleştirildi"}
                            </StatusPill>
                          ) : row.activeStudentCount > 0 ? (
                            <StatusPill tone="warning">
                              {isGerman
                                ? "Aktive Schüler"
                                : "Aktif öğrenci var"}
                            </StatusPill>
                          ) : row.portalCount > 1 ? (
                            <StatusPill tone="danger">
                              {isGerman
                                ? "Mehrere Portalprofile"
                                : "Birden fazla portal profili"}
                            </StatusPill>
                          ) : (
                            <StatusPill tone="success">
                              {isGerman
                                ? "Prüfbar"
                                : "İncelenebilir"}
                            </StatusPill>
                          )}
                        </td>

                        <td data-card="action" className="py-4">
                          <Link
                            href={`/kullanicilar/veli-veri-yonetimi/${row.guardian.id}`}
                            className="inline-flex min-h-10 items-center justify-center rounded-xl border border-[#264253]/20 bg-[#edf4f7] px-4 py-2 text-sm font-black text-[#264253] transition hover:bg-[#dce9ef]"
                          >
                            {isGerman
                              ? "Prüfen"
                              : "İncele"}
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
