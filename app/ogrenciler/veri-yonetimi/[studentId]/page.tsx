import Link from "next/link";
import { getLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { requireAnyRole } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";
import PageHeader from "@/components/ui/PageHeader";
import SectionCard from "@/components/ui/SectionCard";
import StatCard from "@/components/ui/StatCard";
import StatusPill from "@/components/ui/StatusPill";
import { anonymizeStudentProfile } from "./actions";

type Props = {
  params: Promise<{ studentId: string }>;
  searchParams: Promise<{
    success?: string;
    error?: string;
  }>;
};

type StudentRow = {
  id: string;
  first_name: string;
  last_name: string;
  birth_date: string | null;
  is_active: boolean;
  inactive_at: string | null;
  inactive_reason: string | null;
  profile_data_erased: boolean;
  profile_data_erased_at: string | null;
  profile_data_erasure_reason_code: string | null;
};

type RegistrationRow = {
  school_name: string | null;
  school_grade: string | null;
  gdpr_consent: boolean;
  gdpr_consent_date: string | null;
  registration_date: string;
};

type SpecialCategoryAuthorizationStatus =
  | "review_required"
  | "active"
  | "withdrawn";

type SpecialCategoryAuthorizationRow = {
  id: string;
  status: SpecialCategoryAuthorizationStatus;
  category_code: string;
  purpose_code: string;
  legal_basis_code: string | null;
  evidence_version: string | null;
  authorized_by_guardian_id: string | null;
  granted_at: string | null;
  withdrawn_at: string | null;
  withdrawal_reason_code: string | null;
  created_at: string;
};

type GovernancePolicyRow = {
  id: string;
  legal_basis_code: string;
  evidence_version: string;
  requires_guardian_authorization: boolean;
  approved_at: string;
};

const SPECIAL_CATEGORY_CODE =
  "religious_education_progress";

const SPECIAL_CATEGORY_PURPOSE_CODE =
  "learning_progress_tracking";

function getSpecialCategoryLabel(isGerman: boolean) {
  return isGerman
    ? "Lernfortschritt im Religionsunterricht"
    : "Dini Eğitim Gelişim Takibi";
}

function getSpecialCategoryPurposeLabel(isGerman: boolean) {
  return isGerman
    ? "Dokumentation des Lernfortschritts"
    : "Öğrenme Gelişimi Takibi";
}

function getLegalBasisLabel(
  value: string | null,
  isGerman: boolean,
) {
  if (!value) return "—";

  const labels: Record<string, [string, string]> = {
    explicit_consent: [
      "Ausdrückliche Einwilligung · Art. 9 Abs. 2 lit. a DSGVO",
      "Açık rıza · GDPR Art. 9(2)(a)",
    ],
    art_9_2_a: [
      "Ausdrückliche Einwilligung · Art. 9 Abs. 2 lit. a DSGVO",
      "Açık rıza · GDPR Art. 9(2)(a)",
    ],
    gdpr_art_9_2_a: [
      "Ausdrückliche Einwilligung · Art. 9 Abs. 2 lit. a DSGVO",
      "Açık rıza · GDPR Art. 9(2)(a)",
    ],
  };

  const label = labels[value];

  if (label) {
    return isGerman ? label[0] : label[1];
  }

  return isGerman
    ? "Dokumentierte Rechtsgrundlage"
    : "Tanımlı hukuki dayanak";
}

function getWithdrawalReasonLabel(
  value: string | null,
  isGerman: boolean,
) {
  if (!value) return "—";

  const labels: Record<string, [string, string]> = {
    guardian_withdrawal: [
      "Durch die erziehungsberechtigte Person widerrufen",
      "Veli tarafından geri çekildi",
    ],
    consent_withdrawn: [
      "Einwilligung widerrufen",
      "Rıza geri çekildi",
    ],
    authorization_withdrawn: [
      "Autorisierung widerrufen",
      "Yetkilendirme geri çekildi",
    ],
  };

  const label = labels[value];

  if (label) {
    return isGerman ? label[0] : label[1];
  }

  return isGerman
    ? "Dokumentierter Widerrufsgrund"
    : "Kayıtlı geri çekme nedeni";
}

function getProfileErasureReasonLabel(
  value: string | null,
  isGerman: boolean,
) {
  if (!value) return "—";

  const labels: Record<string, [string, string]> = {
    data_subject_request: [
      "Antrag der betroffenen Person",
      "Veri sahibi talebi",
    ],
    relationship_ended_review: [
      "Prüfung nach Ende der Beziehung",
      "İlişik sona erme incelemesi",
    ],
    data_minimization_review: [
      "Datenminimierungs- und Governance-Prüfung",
      "Veri minimizasyonu ve yönetişim incelemesi",
    ],
  };

  const label = labels[value];

  if (label) {
    return isGerman ? label[0] : label[1];
  }

  return isGerman
    ? "Dokumentierter Minimierungsgrund"
    : "Kayıtlı profil minimizasyonu nedeni";
}

function selectCurrentSpecialCategoryAuthorization(
  rows: SpecialCategoryAuthorizationRow[],
) {
  return (
    rows.find((row) => row.status === "active") ??
    rows.find((row) => row.status === "review_required") ??
    rows.find((row) => row.status === "withdrawn") ??
    null
  );
}

function formatDate(
  value: string | null,
  locale: string,
) {
  if (!value) return "—";
  const [year, month, day] = value.split("-").map(Number);
  if (!year || !month || !day) return value;

  return new Intl.DateTimeFormat(
    locale === "de" ? "de-DE" : "tr-TR",
    { dateStyle: "medium" },
  ).format(new Date(year, month - 1, day));
}

function formatDateTime(
  value: string | null,
  locale: string,
) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";

  return new Intl.DateTimeFormat(
    locale === "de" ? "de-DE" : "tr-TR",
    {
      dateStyle: "medium",
      timeStyle: "short",
      timeZone: "Europe/Berlin",
    },
  ).format(date);
}

function getErrorMessage(
  code: string | undefined,
  isGerman: boolean,
) {
  const messages: Record<string, [string, string]> = {
    confirmation_required: [
      "Bitte bestätige die Profilminimierung ausdrücklich.",
      "Profil minimizasyonu onay kutusunu işaretlemelisin.",
    ],
    invalid_reason: [
      "Bitte wähle einen gültigen Grund.",
      "Geçerli bir işlem nedeni seçmelisin.",
    ],
    active_student: [
      "Aktive Schüler können nicht anonymisiert werden.",
      "Aktif öğrencinin profil verileri minimize edilemez.",
    ],
    active_enrollment: [
      "Es besteht noch mindestens eine aktive Einschreibung.",
      "En az bir aktif eğitim kaydı bulunduğu için işlem yapılamaz.",
    ],
    already_erased: [
      "Dieses Schülerprofil wurde bereits minimiert.",
      "Bu öğrenci profilinin doğrudan verileri zaten minimize edilmiş.",
    ],
    anonymization_failed: [
      "Die Profilminimierung konnte nicht abgeschlossen werden.",
      "Profil minimizasyonu tamamlanamadı.",
    ],
  };

  if (!code) return null;
  const message = messages[code];
  if (!message) {
    return isGerman
      ? "Der Vorgang konnte nicht abgeschlossen werden."
      : "İşlem tamamlanamadı.";
  }

  return isGerman ? message[0] : message[1];
}

export default async function StudentDataReviewPage({
  params,
  searchParams,
}: Props) {
  const locale = await getLocale();
  const isGerman = locale === "de";

  await requireAnyRole("admin");

  const { studentId } = await params;
  const { success, error } = await searchParams;

  const countQuery = (
    table:
      | "enrollments"
      | "student_guardians"
      | "payments"
      | "attendance_records"
      | "student_sepa_mandates"
      | "student_course_selections"
      | "student_curriculum_assessments"
      | "student_memorization_progress"
      | "student_quran_reading_logs"
      | "student_quran_reading_profiles"
      | "student_quran_stage_progress"
      | "student_tajweed_progress"
      | "student_family_campaign_task_progress",
  ) =>
    supabaseAdmin
      .from(table)
      .select("*", {
        count: "exact",
        head: true,
      })
      .eq("student_id", studentId);

  const [
    studentResponse,
    registrationResponse,
    totalEnrollmentsResponse,
    activeEnrollmentsResponse,
    guardianLinksResponse,
    paymentsResponse,
    attendanceResponse,
    sepaResponse,
    activeSepaResponse,
    courseSelectionsResponse,
    curriculumResponse,
    memorizationResponse,
    quranLogsResponse,
    quranProfilesResponse,
    quranStagesResponse,
    tajweedResponse,
    familyCampaignResponse,
    specialCategoryResponse,
    approvedPolicyResponse,
  ] = await Promise.all([
    supabaseAdmin
      .from("students")
      .select(
        "id, first_name, last_name, birth_date, is_active, inactive_at, inactive_reason, profile_data_erased, profile_data_erased_at, profile_data_erasure_reason_code",
      )
      .eq("id", studentId)
      .maybeSingle(),

    supabaseAdmin
      .from("student_registration_details")
      .select(
        "school_name, school_grade, gdpr_consent, gdpr_consent_date, registration_date",
      )
      .eq("student_id", studentId)
      .maybeSingle(),

    countQuery("enrollments"),

    supabaseAdmin
      .from("enrollments")
      .select("*", {
        count: "exact",
        head: true,
      })
      .eq("student_id", studentId)
      .eq("is_active", true),

    countQuery("student_guardians"),
    countQuery("payments"),
    countQuery("attendance_records"),
    countQuery("student_sepa_mandates"),

    supabaseAdmin
      .from("student_sepa_mandates")
      .select("*", {
        count: "exact",
        head: true,
      })
      .eq("student_id", studentId)
      .eq("is_active", true),

    countQuery("student_course_selections"),
    countQuery("student_curriculum_assessments"),
    countQuery("student_memorization_progress"),
    countQuery("student_quran_reading_logs"),
    countQuery("student_quran_reading_profiles"),
    countQuery("student_quran_stage_progress"),
    countQuery("student_tajweed_progress"),
    countQuery("student_family_campaign_task_progress"),

    supabaseAdmin
      .from("student_special_category_authorizations")
      .select(
        "id, status, category_code, purpose_code, legal_basis_code, evidence_version, authorized_by_guardian_id, granted_at, withdrawn_at, withdrawal_reason_code, created_at",
      )
      .eq("student_id", studentId)
      .eq("category_code", SPECIAL_CATEGORY_CODE)
      .eq("purpose_code", SPECIAL_CATEGORY_PURPOSE_CODE)
      .order("created_at", { ascending: false }),

    supabaseAdmin
      .from("special_category_processing_policies")
      .select(
        "id, legal_basis_code, evidence_version, requires_guardian_authorization, approved_at",
      )
      .eq("category_code", SPECIAL_CATEGORY_CODE)
      .eq("purpose_code", SPECIAL_CATEGORY_PURPOSE_CODE)
      .eq("status", "approved")
      .maybeSingle(),
  ]);

  if (
    studentResponse.error ||
    !studentResponse.data
  ) {
    notFound();
  }

  const student =
    studentResponse.data as StudentRow;

  const registration =
    (registrationResponse.data ?? null) as RegistrationRow | null;

  const responses = [
    registrationResponse,
    totalEnrollmentsResponse,
    activeEnrollmentsResponse,
    guardianLinksResponse,
    paymentsResponse,
    attendanceResponse,
    sepaResponse,
    activeSepaResponse,
    courseSelectionsResponse,
    curriculumResponse,
    memorizationResponse,
    quranLogsResponse,
    quranProfilesResponse,
    quranStagesResponse,
    tajweedResponse,
    familyCampaignResponse,
    specialCategoryResponse,
    approvedPolicyResponse,
  ];

  const databaseError =
    responses.some((response) => Boolean(response.error));

  if (databaseError) {
    console.error(
      "[Öğrenci veri yönetimi detay hatası]",
      { studentId },
    );
  }

  const totalEnrollmentCount =
    totalEnrollmentsResponse.count ?? 0;
  const activeEnrollmentCount =
    activeEnrollmentsResponse.count ?? 0;
  const guardianLinkCount =
    guardianLinksResponse.count ?? 0;
  const paymentCount =
    paymentsResponse.count ?? 0;
  const attendanceCount =
    attendanceResponse.count ?? 0;
  const sepaCount =
    sepaResponse.count ?? 0;
  const activeSepaCount =
    activeSepaResponse.count ?? 0;
  const courseSelectionCount =
    courseSelectionsResponse.count ?? 0;
  const curriculumCount =
    curriculumResponse.count ?? 0;
  const memorizationCount =
    memorizationResponse.count ?? 0;
  const quranLogCount =
    quranLogsResponse.count ?? 0;
  const quranProfileCount =
    quranProfilesResponse.count ?? 0;
  const quranStageCount =
    quranStagesResponse.count ?? 0;
  const tajweedCount =
    tajweedResponse.count ?? 0;
  const familyCampaignCount =
    familyCampaignResponse.count ?? 0;

  const specialCategoryRows =
    (specialCategoryResponse.data ??
      []) as SpecialCategoryAuthorizationRow[];

  const specialCategoryAuthorization =
    selectCurrentSpecialCategoryAuthorization(
      specialCategoryRows,
    );

  const approvedGovernancePolicy =
    (approvedPolicyResponse.data ??
      null) as GovernancePolicyRow | null;

  const educationHistoryCount =
    attendanceCount +
    courseSelectionCount +
    curriculumCount +
    memorizationCount +
    quranLogCount +
    quranProfileCount +
    quranStageCount +
    tajweedCount +
    familyCampaignCount;

  const canAnonymize =
    !databaseError &&
    !student.profile_data_erased &&
    !student.is_active &&
    activeEnrollmentCount === 0;

  const displayName =
    student.profile_data_erased
      ? isGerman
        ? "Anonymisiertes Schülerprofil"
        : "Anonimleştirilmiş Öğrenci"
      : `${student.first_name} ${student.last_name}`.trim();

  const pageErrorMessage =
    getErrorMessage(error, isGerman);

  const pageSuccessMessage =
    success === "profile_erased"
      ? isGerman
        ? "Die direkten Profildaten wurden minimiert. Aufbewahrte Historien wurden nicht automatisch gelöscht."
        : "Doğrudan profil verileri minimize edildi. Saklanan geçmişler otomatik olarak silinmedi."
      : null;

  const retainedItems: Array<[string, number]> = [
    [
      isGerman ? "Elternverknüpfungen" : "Veli bağlantısı",
      guardianLinkCount,
    ],
    [
      isGerman ? "Registrierungsnachweis" : "Kayıt / rıza detayı",
      registration ? 1 : 0,
    ],
    [isGerman ? "Zahlungen" : "Ödemeler", paymentCount],
    ["SEPA", sepaCount],
    [isGerman ? "Aktive SEPA" : "Aktif SEPA", activeSepaCount],
    [isGerman ? "Anwesenheit" : "Yoklama", attendanceCount],
    [isGerman ? "Kursauswahl" : "Kurs seçimleri", courseSelectionCount],
    [
      isGerman ? "Lehrplanbewertungen" : "Müfredat değerlendirmesi",
      curriculumCount,
    ],
    [isGerman ? "Auswendiglernen" : "Ezber", memorizationCount],
    [isGerman ? "Koran-Leseprotokolle" : "Kur’an okuma logları", quranLogCount],
    [isGerman ? "Koran-Leseprofile" : "Kur’an okuma profili", quranProfileCount],
    [isGerman ? "Koran-Lernstufen" : "Kur’an aşamaları", quranStageCount],
    [isGerman ? "Tadschwīd" : "Tecvid", tajweedCount],
    [isGerman ? "Familienaktionen" : "Aile katılımı", familyCampaignCount],
  ];

  return (
    <main className="min-h-screen bg-slate-100 p-6 text-slate-900 md:p-10">
      <div className="mx-auto max-w-6xl">
        <PageHeader
          eyebrow={
            isGerman
              ? "DATENSCHUTZPRÜFUNG"
              : "VERİ KORUMA İNCELEMESİ"
          }
          title={displayName}
          description={
            isGerman
              ? "Prüfe Schülerstatus und aufbewahrte Historien vor der Minimierung direkter Profildaten."
              : "Doğrudan profil verilerini minimize etmeden önce öğrenci durumunu ve saklanan geçmişleri kontrol et."
          }
          actions={
            <Link
              href="/ogrenciler/veri-yonetimi"
              className="inline-flex min-h-11 items-center justify-center rounded-xl border border-slate-200 bg-white px-5 py-3 text-sm font-bold text-slate-700 transition hover:bg-slate-50"
            >
              {isGerman
                ? "Zur Prüfliste"
                : "İnceleme Listesine Dön"}
            </Link>
          }
        />

        {pageSuccessMessage && (
          <div className="mb-6 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-emerald-900">
            <p className="font-black">
              {isGerman ? "Vorgang abgeschlossen" : "İşlem tamamlandı"}
            </p>
            <p className="mt-1 text-sm">{pageSuccessMessage}</p>
          </div>
        )}

        {pageErrorMessage && (
          <div className="mb-6 rounded-xl border border-red-200 bg-red-50 p-4 text-red-900">
            <p className="font-black">
              {isGerman
                ? "Vorgang nicht abgeschlossen"
                : "İşlem tamamlanamadı"}
            </p>
            <p className="mt-1 text-sm">{pageErrorMessage}</p>
          </div>
        )}

        {databaseError && (
          <div className="mb-6 rounded-xl border border-amber-200 bg-amber-50 p-4 text-amber-950">
            <p className="font-black">
              {isGerman
                ? "Die Prüfdaten sind unvollständig."
                : "Kontrol verileri eksik."}
            </p>
            <p className="mt-1 text-sm">
              {isGerman
                ? "Die Profilminimierung bleibt gesperrt, bis alle Prüfdaten vollständig geladen werden können."
                : "Tüm kontrol verileri eksiksiz yüklenene kadar profil minimizasyonu kapalı kalır."}
            </p>
          </div>
        )}

        <section className="mb-8 grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            title={isGerman ? "SCHÜLERSTATUS" : "ÖĞRENCİ DURUMU"}
            value={
              student.is_active
                ? isGerman
                  ? "Aktiv"
                  : "Aktif"
                : isGerman
                  ? "Inaktiv"
                  : "Pasif"
            }
            description={
              student.is_active
                ? isGerman
                  ? "Profilminimierung gesperrt"
                  : "Profil minimizasyonu blokeli"
                : isGerman
                  ? "Statusprüfung bestanden"
                  : "Durum kontrolü uygun"
            }
            tone={student.is_active ? "amber" : "emerald"}
          />

          <StatCard
            title={
              isGerman
                ? "AKTIVE EINSCHREIBUNGEN"
                : "AKTİF EĞİTİM KAYDI"
            }
            value={activeEnrollmentCount}
            description={
              isGerman
                ? `${totalEnrollmentCount} Einschreibung(en) insgesamt`
                : `Toplam ${totalEnrollmentCount} eğitim kaydı`
            }
            tone={activeEnrollmentCount > 0 ? "amber" : "emerald"}
          />

          <StatCard
            title={isGerman ? "FINANZHISTORIE" : "FİNANS GEÇMİŞİ"}
            value={paymentCount + sepaCount}
            description={
              isGerman
                ? `${paymentCount} Zahlung(en), ${sepaCount} SEPA-Mandat(e)`
                : `${paymentCount} ödeme, ${sepaCount} SEPA talimatı`
            }
            tone="slate"
          />

          <StatCard
            title={isGerman ? "BILDUNGSHISTORIE" : "EĞİTİM GEÇMİŞİ"}
            value={educationHistoryCount}
            description={
              isGerman
                ? "Aufbewahrte pädagogische Datensätze"
                : "Saklanan eğitimsel kayıt sayısı"
            }
            tone="violet"
          />
        </section>

        <div className="grid gap-6 lg:grid-cols-2">
          <SectionCard
            eyebrow={isGerman ? "PROFILDATEN" : "PROFİL VERİLERİ"}
            title={
              isGerman
                ? "Aktueller Profilstatus"
                : "Mevcut Profil Durumu"
            }
            description={
              student.profile_data_erased
                ? isGerman
                  ? "Direkte Profildaten wurden bereits minimiert."
                  : "Doğrudan profil verileri daha önce minimize edildi."
                : isGerman
                  ? "Die Angaben dienen nur der administrativen Identifikation vor der Minimierung."
                  : "Bu bilgiler yalnız minimizasyon öncesi doğru kaydı yönetimsel olarak tanımlamak için gösterilir."
            }
          >
            <div className="space-y-3 text-sm">
              <div className="flex items-start justify-between gap-4 rounded-xl bg-slate-50 p-4">
                <span className="font-semibold text-slate-500">
                  {isGerman ? "Profilstatus" : "Profil durumu"}
                </span>
                <StatusPill
                  tone={
                    student.profile_data_erased
                      ? "neutral"
                      : "success"
                  }
                >
                  {student.profile_data_erased
                    ? isGerman
                      ? "Profil minimiert"
                      : "Profil minimize"
                    : isGerman
                      ? "Direkte Profildaten aktiv"
                      : "Doğrudan profil verileri aktif"}
                </StatusPill>
              </div>

              <div className="rounded-xl bg-slate-50 p-4">
                <p className="text-xs font-black tracking-widest text-slate-500">
                  {isGerman ? "GEBURTSDATUM" : "DOĞUM TARİHİ"}
                </p>
                <p className="mt-2 font-bold">
                  {student.profile_data_erased
                    ? "—"
                    : formatDate(student.birth_date, locale)}
                </p>
              </div>

              <div className="rounded-xl bg-slate-50 p-4">
                <p className="text-xs font-black tracking-widest text-slate-500">
                  {isGerman ? "SCHULE / KLASSE" : "OKUL / SINIF"}
                </p>
                <p className="mt-2 font-bold">
                  {student.profile_data_erased
                    ? "—"
                    : [
                        registration?.school_name,
                        registration?.school_grade,
                      ]
                        .filter(Boolean)
                        .join(" · ") || "—"}
                </p>
              </div>

              <div className="rounded-xl bg-slate-50 p-4">
                <p className="text-xs font-black tracking-widest text-slate-500">
                  {isGerman ? "INAKTIVITÄT" : "PASİFLİK"}
                </p>
                <p className="mt-2 font-bold">
                  {student.is_active
                    ? isGerman
                      ? "Noch aktiv"
                      : "Hâlâ aktif"
                    : formatDate(student.inactive_at, locale)}
                </p>
                {!student.is_active &&
                  student.inactive_reason && (
                    <p className="mt-2 text-xs text-slate-500">
                      {isGerman
                        ? "Grund dokumentiert"
                        : "Pasiflik nedeni kayıtlı"}
                    </p>
                  )}
              </div>

              {student.profile_data_erased && (
                <div className="rounded-xl bg-slate-50 p-4">
                  <p className="text-xs font-black tracking-widest text-slate-500">
                    {isGerman ? "MINIMIERT AM" : "MİNİMİZASYON TARİHİ"}
                  </p>
                  <p className="mt-2 font-bold">
                    {formatDateTime(
                      student.profile_data_erased_at,
                      locale,
                    )}
                  </p>
                  <p className="mt-2 text-xs text-slate-500">
                    {isGerman ? "Grund" : "İşlem nedeni"}:{" "}
                    {getProfileErasureReasonLabel(
                      student.profile_data_erasure_reason_code,
                      isGerman,
                    )}
                  </p>
                </div>
              )}
            </div>
          </SectionCard>

          <SectionCard
            eyebrow={
              isGerman
                ? "AUFBEWAHRTE HISTORIE"
                : "SAKLANAN GEÇMİŞ"
            }
            title={
              isGerman
                ? "Beziehungen, Finanzen und Bildung"
                : "İlişkiler, Finans ve Eğitim"
            }
            description={
              isGerman
                ? "Diese Zähler zeigen Datensätze, die durch die Profilminimierung nicht automatisch gelöscht werden."
                : "Bu sayaçlar profil minimizasyonu sırasında otomatik olarak silinmeyen kayıtları gösterir."
            }
          >
            <div className="grid gap-3 sm:grid-cols-2">
              {retainedItems.map(([label, value]) => (
                <div
                  key={label}
                  className="rounded-xl bg-slate-50 p-4"
                >
                  <p className="text-xs font-black tracking-widest text-slate-500">
                    {label}
                  </p>
                  <p className="mt-2 text-xl font-black tabular-nums">
                    {value}
                  </p>
                </div>
              ))}
            </div>

            {registration && (
              <div className="mt-4 rounded-xl border border-slate-200 bg-white p-4 text-sm text-slate-600">
                <p className="font-black text-slate-800">
                  {isGerman
                    ? "Registrierungs-/Einwilligungsnachweis"
                    : "Kayıt / Rıza Kanıtı"}
                </p>
                <p className="mt-2">
                  {isGerman ? "Registrierung" : "Kayıt"}:{" "}
                  {formatDate(
                    registration.registration_date,
                    locale,
                  )}
                </p>
                <p className="mt-1">
                  GDPR:{" "}
                  {registration.gdpr_consent
                    ? isGerman
                      ? "Ja"
                      : "Evet"
                    : isGerman
                      ? "Nein"
                      : "Hayır"}
                  {registration.gdpr_consent_date
                    ? ` · ${formatDate(
                        registration.gdpr_consent_date,
                        locale,
                      )}`
                    : ""}
                </p>
              </div>
            )}
          </SectionCard>
        </div>

        <SectionCard
          className="mt-6"
          eyebrow={
            isGerman
              ? "BESONDERE KATEGORIE · ART. 9"
              : "ÖZEL KATEGORİ · ART. 9"
          }
          title={
            isGerman
              ? "Regelwerk- und Autorisierungsprüfung"
              : "Yönetişim ve Yetkilendirme İncelemesi"
          }
          description={
            isGerman
              ? "Diese Ansicht zeigt den Verarbeitungs- und Autorisierungsstatus für besonders geschützte Daten. Die allgemeine DSGVO-Einwilligung der Anmeldung ersetzt keine spezielle Art.-9-Autorisierung."
              : "Bu görünüm özel nitelikli veriler için işleme ve yetkilendirme durumunu gösterir. Kayıttaki genel GDPR onayı, özel Art. 9 yetkilendirmesinin yerine geçmez."
          }
        >
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-xl bg-slate-50 p-4">
              <p className="text-xs font-black tracking-widest text-slate-500">
                {isGerman ? "KATEGORIE" : "KATEGORİ"}
              </p>
              <p className="mt-2 break-words text-sm font-bold text-slate-900">
                {getSpecialCategoryLabel(isGerman)}
              </p>
            </div>

            <div className="rounded-xl bg-slate-50 p-4">
              <p className="text-xs font-black tracking-widest text-slate-500">
                {isGerman ? "ZWECK" : "AMAÇ"}
              </p>
              <p className="mt-2 break-words text-sm font-bold text-slate-900">
                {getSpecialCategoryPurposeLabel(isGerman)}
              </p>
            </div>

            <div className="rounded-xl bg-slate-50 p-4">
              <p className="text-xs font-black tracking-widest text-slate-500">
                {isGerman ? "AUTORISIERUNGSSTATUS" : "YETKİLENDİRME DURUMU"}
              </p>
              <div className="mt-2">
                {specialCategoryAuthorization?.status ===
                "review_required" ? (
                  <StatusPill tone="warning">
                    {isGerman
                      ? "Prüfung erforderlich"
                      : "İnceleme Gerekli"}
                  </StatusPill>
                ) : specialCategoryAuthorization?.status === "active" ? (
                  <StatusPill tone="success">
                    {isGerman
                      ? "Aktiv autorisiert"
                      : "Aktif Yetkilendirme"}
                  </StatusPill>
                ) : specialCategoryAuthorization?.status ===
                  "withdrawn" ? (
                  <StatusPill tone="neutral">
                    {isGerman ? "Zurückgezogen" : "Geri Çekildi"}
                  </StatusPill>
                ) : (
                  <StatusPill tone="neutral">
                    {isGerman ? "Kein Eintrag" : "Kayıt Yok"}
                  </StatusPill>
                )}
              </div>
            </div>

            <div className="rounded-xl bg-slate-50 p-4">
              <p className="text-xs font-black tracking-widest text-slate-500">
                {isGerman
                  ? "GENEHMIGTE VERARBEITUNGSREGEL"
                  : "ONAYLI İŞLEME KURALI"}
              </p>
              <div className="mt-2">
                <StatusPill
                  tone={
                    approvedGovernancePolicy
                      ? "success"
                      : "warning"
                  }
                >
                  {approvedGovernancePolicy
                    ? isGerman
                      ? "Vorhanden"
                      : "Mevcut"
                    : isGerman
                      ? "Nicht vorhanden"
                      : "Mevcut Değil"}
                </StatusPill>
              </div>
            </div>
          </div>

          {specialCategoryAuthorization ? (
            <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <div className="rounded-xl border border-slate-200 bg-white p-4 text-sm">
                <p className="text-xs font-black tracking-widest text-slate-500">
                  {isGerman ? "RECHTSGRUNDLAGE" : "HUKUKİ DAYANAK"}
                </p>
                <p className="mt-2 font-bold text-slate-900">
                  {getLegalBasisLabel(
                    specialCategoryAuthorization.legal_basis_code,
                    isGerman,
                  )}
                </p>
              </div>

              <div className="rounded-xl border border-slate-200 bg-white p-4 text-sm">
                <p className="text-xs font-black tracking-widest text-slate-500">
                  {isGerman ? "NACHWEISVERSION" : "KANIT SÜRÜMÜ"}
                </p>
                <p className="mt-2 font-bold text-slate-900">
                  {specialCategoryAuthorization.evidence_version ?? "—"}
                </p>
              </div>

              <div className="rounded-xl border border-slate-200 bg-white p-4 text-sm">
                <p className="text-xs font-black tracking-widest text-slate-500">
                  {isGerman ? "ELTERNNACHWEIS" : "VELİ KANITI"}
                </p>
                <p className="mt-2 font-bold text-slate-900">
                  {specialCategoryAuthorization.authorized_by_guardian_id
                    ? isGerman
                      ? "Dokumentiert"
                      : "Kayıtlı"
                    : "—"}
                </p>
              </div>

              <div className="rounded-xl border border-slate-200 bg-white p-4 text-sm">
                <p className="text-xs font-black tracking-widest text-slate-500">
                  {isGerman ? "AKTIVIERT AM" : "AKTİVASYON TARİHİ"}
                </p>
                <p className="mt-2 font-bold text-slate-900">
                  {formatDateTime(
                    specialCategoryAuthorization.granted_at,
                    locale,
                  )}
                </p>
              </div>

              <div className="rounded-xl border border-slate-200 bg-white p-4 text-sm">
                <p className="text-xs font-black tracking-widest text-slate-500">
                  {isGerman ? "ZURÜCKGEZOGEN AM" : "GERİ ÇEKİLME TARİHİ"}
                </p>
                <p className="mt-2 font-bold text-slate-900">
                  {formatDateTime(
                    specialCategoryAuthorization.withdrawn_at,
                    locale,
                  )}
                </p>
              </div>

              <div className="rounded-xl border border-slate-200 bg-white p-4 text-sm">
                <p className="text-xs font-black tracking-widest text-slate-500">
                  {isGerman ? "WIDERRUFSGRUND" : "GERİ ÇEKME NEDENİ"}
                </p>
                <p className="mt-2 font-bold text-slate-900">
                  {getWithdrawalReasonLabel(
                    specialCategoryAuthorization.withdrawal_reason_code,
                    isGerman,
                  )}
                </p>
              </div>
            </div>
          ) : (
            <div className="mt-5 rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-700">
              {isGerman
                ? "Für diesen Schüler existiert derzeit kein Art.-9-Prüfeintrag für diesen Verarbeitungsumfang."
                : "Bu öğrenci için bu işleme kapsamına ait Art. 9 inceleme kaydı bulunmuyor."}
            </div>
          )}

          {specialCategoryAuthorization?.status === "review_required" &&
            !approvedGovernancePolicy && (
              <div className="mt-5 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">
                <p className="font-black">
                  {isGerman
                    ? "Aktivierung ist gesperrt"
                    : "Aktivasyon kapalı"}
                </p>
                <p className="mt-1 leading-6">
                  {isGerman
                    ? "Für diesen Umfang wurde noch keine Verarbeitungsregel genehmigt. Deshalb wird in dieser Oberfläche bewusst keine Aktivierungsaktion angeboten."
                    : "Bu kapsam için henüz onaylı bir işleme kuralı bulunmuyor. Bu nedenle bu ekranda bilinçli olarak herhangi bir aktivasyon işlemi sunulmuyor."}
                </p>
              </div>
            )}

          {approvedGovernancePolicy && (
            <div className="mt-5 rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-700">
              <p className="font-black text-slate-900">
                {isGerman
                  ? "Genehmigte Verarbeitungsregel vorhanden"
                  : "Onaylı işleme kuralı mevcut"}
              </p>
              <p className="mt-1 leading-6">
                {isGerman
                  ? `Nachweisversion: ${approvedGovernancePolicy.evidence_version}. Diese Prüfoberfläche bleibt in diesem Schritt schreibgeschützt.`
                  : `Kanıt sürümü: ${approvedGovernancePolicy.evidence_version}. Bu inceleme ekranı bu adımda salt okunur kalır.`}
              </p>
            </div>
          )}
        </SectionCard>

        {!student.profile_data_erased && (
          <SectionCard
            className="mt-6"
            eyebrow={
              canAnonymize
                ? isGerman
                  ? "PROFILMINIMIERUNG MÖGLICH"
                  : "PROFİL MİNİMİZASYONU UYGUN"
                : isGerman
                  ? "PROFILMINIMIERUNG GESPERRT"
                  : "PROFİL MİNİMİZASYONU BLOKE"
            }
            title={
              canAnonymize
                ? isGerman
                  ? "Direkte Profildaten kontrolliert minimieren"
                  : "Doğrudan Profil Verilerini Kontrollü Minimize Et"
                : isGerman
                  ? "Die Voraussetzungen sind noch nicht erfüllt"
                  : "Gerekli Koşullar Henüz Sağlanmıyor"
            }
            description={
              canAnonymize
                ? isGerman
                  ? "Name, Geburtsdatum, Profilnotizen sowie Schulname/-klasse werden minimiert. Aufbewahrte Historien bleiben bestehen."
                  : "Ad, soyad, doğum tarihi, profil notları ile okul adı/sınıfı minimize edilir. Saklanan geçmişler korunur."
                : isGerman
                  ? "Aktiver Schülerstatus, aktive Einschreibungen oder unvollständige Prüfdaten verhindern die Aktion."
                  : "Aktif öğrenci durumu, aktif eğitim kaydı veya eksik kontrol verileri işlemi engelliyor."
            }
          >
            {!canAnonymize ? (
              <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5 text-amber-950">
                <ul className="space-y-2 text-sm leading-6">
                  {student.is_active && (
                    <li>
                      • {isGerman
                        ? "Der Schüler ist noch aktiv."
                        : "Öğrenci hâlâ aktif durumda."}
                    </li>
                  )}

                  {activeEnrollmentCount > 0 && (
                    <li>
                      • {isGerman
                        ? `${activeEnrollmentCount} aktive Einschreibung(en) vorhanden.`
                        : `${activeEnrollmentCount} aktif eğitim kaydı bulunuyor.`}
                    </li>
                  )}

                  {databaseError && (
                    <li>
                      • {isGerman
                        ? "Prüfdaten konnten nicht vollständig geladen werden."
                        : "Kontrol verileri eksiksiz yüklenemedi."}
                    </li>
                  )}
                </ul>
              </div>
            ) : (
              <form
                action={anonymizeStudentProfile}
                className="space-y-5"
              >
                <input
                  type="hidden"
                  name="studentId"
                  value={student.id}
                />

                <div>
                  <label
                    htmlFor="reasonCode"
                    className="mb-2 block text-sm font-black text-slate-700"
                  >
                    {isGerman ? "Grund" : "İşlem nedeni"}
                  </label>

                  <select
                    id="reasonCode"
                    name="reasonCode"
                    required
                    defaultValue=""
                    className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 outline-none transition focus:border-[#264253]"
                  >
                    <option value="" disabled>
                      {isGerman
                        ? "Bitte auswählen"
                        : "Lütfen seçiniz"}
                    </option>
                    <option value="data_subject_request">
                      {isGerman
                        ? "Antrag der betroffenen Person"
                        : "Veri sahibi talebi"}
                    </option>
                    <option value="relationship_ended_review">
                      {isGerman
                        ? "Prüfung nach Ende der Beziehung"
                        : "İlişik sona erme incelemesi"}
                    </option>
                    <option value="data_minimization_review">
                      {isGerman
                        ? "Datenminimierungs-/Governance-Prüfung"
                        : "Veri minimizasyonu / yönetişim incelemesi"}
                    </option>
                  </select>
                </div>

                <label className="flex gap-3 rounded-2xl border border-red-200 bg-red-50 p-5 text-sm font-semibold leading-6 text-red-950">
                  <input
                    type="checkbox"
                    name="confirmAnonymization"
                    className="mt-1 h-4 w-4 shrink-0"
                  />
                  <span>
                    {isGerman
                      ? "Ich bestätige, dass ich Schülerstatus und aufbewahrte Historien geprüft habe. Die direkten Profildaten werden irreversibel minimiert."
                      : "Öğrenci durumunu ve saklanan geçmişleri incelediğimi onaylıyorum. Doğrudan profil verileri geri döndürülemez biçimde minimize edilecektir."}
                  </span>
                </label>

                <div className="flex justify-end border-t border-slate-200 pt-5">
                  <button
                    type="submit"
                    className="inline-flex min-h-11 items-center justify-center rounded-xl bg-red-700 px-6 py-3 text-sm font-black text-white transition hover:bg-red-800"
                  >
                    {isGerman
                      ? "Profildaten minimieren"
                      : "Profil Verilerini Minimize Et"}
                  </button>
                </div>
              </form>
            )}
          </SectionCard>
        )}
      </div>
    </main>
  );
}
