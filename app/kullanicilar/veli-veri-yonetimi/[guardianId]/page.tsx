import Link from "next/link";
import { getLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { requireAnyRole } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";
import PageHeader from "@/components/ui/PageHeader";
import SectionCard from "@/components/ui/SectionCard";
import StatCard from "@/components/ui/StatCard";
import StatusPill from "@/components/ui/StatusPill";
import {
  anonymizeGuardianProfile,
  retryGuardianAuthCleanup,
} from "./actions";

type GuardianDataReviewPageProps = {
  params: Promise<{
    guardianId: string;
  }>;
  searchParams: Promise<{
    success?: string;
    error?: string;
  }>;
};

type GuardianRow = {
  id: string;
  first_name: string;
  last_name: string;
  phone: string;
  email: string | null;
  street_address: string | null;
  postal_code: string | null;
  city: string | null;
  profile_data_erased: boolean;
  profile_data_erased_at: string | null;
  profile_data_erasure_reason_code: string | null;
};

type StudentGuardianRow = {
  student_id: string;
  students: {
    is_active: boolean;
  } | null;
};

type PortalProfileRow = {
  id: string;
  full_name: string;
  role: string;
  is_active: boolean;
};

type AuthLifecycleUser = {
  id: string;
  deleted_at?: string | null;
};

function formatDateTime(
  value: string | null,
  locale: string,
) {
  if (!value) {
    return "—";
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "—";
  }

  return new Intl.DateTimeFormat(
    locale === "de" ? "de-DE" : "tr-TR",
    {
      dateStyle: "medium",
      timeStyle: "short",
      timeZone: "Europe/Berlin",
    },
  ).format(date);
}

function errorMessage(
  code: string | undefined,
  isGerman: boolean,
) {
  if (!code) {
    return null;
  }

  const messages: Record<string, [string, string]> = {
    invalid_request: [
      "Die Anfrage ist ungültig.",
      "İstek geçerli değil.",
    ],
    confirmation_required: [
      "Bitte bestätige die Anonymisierung ausdrücklich.",
      "Anonimleştirme onay kutusunu işaretlemelisin.",
    ],
    invalid_reason: [
      "Bitte wähle einen gültigen Grund.",
      "Geçerli bir işlem nedeni seçmelisin.",
    ],
    active_student: [
      "Das Elternprofil ist noch mit mindestens einem aktiven Schüler verknüpft.",
      "Veli kaydı en az bir aktif öğrenciye bağlı olduğu için anonimleştirilemez.",
    ],
    portal_integrity: [
      "Die Portalverknüpfung ist nicht eindeutig. Bitte zuerst die Benutzerverknüpfung korrigieren.",
      "Portal bağlantısı tekil ve güvenli değil. Önce kullanıcı bağlantısını düzelt.",
    ],
    already_erased: [
      "Dieses Elternprofil wurde bereits anonymisiert.",
      "Bu veli profili zaten anonimleştirilmiş.",
    ],
    anonymization_failed: [
      "Die Profilanonymisierung konnte nicht abgeschlossen werden.",
      "Profil anonimleştirme işlemi tamamlanamadı.",
    ],
    auth_cleanup_failed: [
      "Die Auth-Bereinigung konnte nicht vollständig abgeschlossen werden. Die Profildaten bleiben anonymisiert.",
      "Auth temizliği tamamlanamadı. Profil verileri anonimleştirilmiş durumda kalır.",
    ],
    auth_state_cleanup_failed: [
      "Das Auth-Konto wurde deaktiviert, aber lokale Benachrichtigungszustände konnten nicht vollständig bereinigt werden.",
      "Auth hesabı kapatıldı ancak yerel bildirim durumları tamamen temizlenemedi.",
    ],
    auth_not_ready: [
      "Für die Auth-Bereinigung wurde kein eindeutiges Elternportalprofil gefunden.",
      "Auth temizliği için tekil bir veli portal profili bulunamadı.",
    ],
  };

  const message = messages[code];

  if (!message) {
    return isGerman
      ? "Der Vorgang konnte nicht abgeschlossen werden."
      : "İşlem tamamlanamadı.";
  }

  return isGerman ? message[0] : message[1];
}

function successMessage(
  code: string | undefined,
  isGerman: boolean,
) {
  if (!code) {
    return null;
  }

  const messages: Record<string, [string, string]> = {
    profile_erased: [
      "Die Profildaten wurden anonymisiert. Es war kein Auth-Konto verknüpft.",
      "Profil verileri anonimleştirildi. Bağlı bir Auth hesabı bulunmuyordu.",
    ],
    profile_erased_auth_complete: [
      "Profildaten wurden anonymisiert und das Eltern-Auth-Konto wurde soft-gelöscht.",
      "Profil verileri anonimleştirildi ve veli Auth hesabı soft-delete ile kapatıldı.",
    ],
    profile_erased_auth_pending: [
      "Profildaten wurden anonymisiert. Die Auth-Bereinigung muss erneut versucht werden.",
      "Profil verileri anonimleştirildi. Auth temizliği yeniden denenmeli.",
    ],
    profile_erased_auth_partial: [
      "Profildaten wurden anonymisiert und das Auth-Konto wurde deaktiviert. Die lokale Benachrichtigungsbereinigung muss erneut versucht werden.",
      "Profil verileri anonimleştirildi ve Auth hesabı kapatıldı. Yerel bildirim temizliği yeniden denenmeli.",
    ],
    auth_cleanup_complete: [
      "Die Auth-Bereinigung wurde abgeschlossen.",
      "Auth temizliği tamamlandı.",
    ],
    auth_cleanup_already_complete: [
      "Das Auth-Konto war bereits soft-gelöscht; lokale Zustände sind bereinigt.",
      "Auth hesabı zaten soft-delete edilmişti; yerel durumlar temizlendi.",
    ],
  };

  const message = messages[code];

  if (!message) {
    return null;
  }

  return isGerman ? message[0] : message[1];
}

export default async function GuardianDataReviewPage({
  params,
  searchParams,
}: GuardianDataReviewPageProps) {
  const locale = await getLocale();
  const isGerman = locale === "de";

  await requireAnyRole("admin");

  const { guardianId } = await params;
  const {
    success,
    error,
  } = await searchParams;

  const [
    guardianResponse,
    studentLinksResponse,
    portalProfilesResponse,
    sepaResponse,
    activeSepaResponse,
    emailResponse,
  ] = await Promise.all([
    supabaseAdmin
      .from("guardians")
      .select(
        "id, first_name, last_name, phone, email, street_address, postal_code, city, profile_data_erased, profile_data_erased_at, profile_data_erasure_reason_code",
      )
      .eq("id", guardianId)
      .maybeSingle(),

    supabaseAdmin
      .from("student_guardians")
      .select("student_id, students(is_active)")
      .eq("guardian_id", guardianId),

    supabaseAdmin
      .from("user_profiles")
      .select("id, full_name, role, is_active")
      .eq("guardian_id", guardianId),

    supabaseAdmin
      .from("student_sepa_mandates")
      .select("id", { count: "exact", head: true })
      .eq("guardian_id", guardianId),

    supabaseAdmin
      .from("student_sepa_mandates")
      .select("id", { count: "exact", head: true })
      .eq("guardian_id", guardianId)
      .eq("is_active", true),

    supabaseAdmin
      .from("email_campaign_recipients")
      .select("id", { count: "exact", head: true })
      .eq("recipient_type", "guardian")
      .eq("guardian_id", guardianId),
  ]);

  if (
    guardianResponse.error ||
    !guardianResponse.data
  ) {
    notFound();
  }

  const guardian =
    guardianResponse.data as GuardianRow;

  const studentLinks =
    (studentLinksResponse.data ?? []) as unknown as StudentGuardianRow[];

  const portalProfiles =
    (portalProfilesResponse.data ?? []) as PortalProfileRow[];

  const activeStudentCount = studentLinks.filter(
    (link) => link.students?.is_active,
  ).length;

  const totalStudentCount = studentLinks.length;
  const sepaCount = sepaResponse.count ?? 0;
  const activeSepaCount = activeSepaResponse.count ?? 0;
  const emailCount = emailResponse.count ?? 0;

  const portalProfile =
    portalProfiles.length === 1
      ? portalProfiles[0]
      : null;

  let authUser: AuthLifecycleUser | null = null;
  let authLoadError = false;

  if (
    portalProfile &&
    portalProfile.role === "guardian"
  ) {
    const authResponse =
      await supabaseAdmin.auth.admin.getUserById(
        portalProfile.id,
      );

    if (authResponse.error) {
      authLoadError = true;
    } else {
      authUser =
        authResponse.data.user as AuthLifecycleUser | null;
    }
  }

  const [
    pushSubscriptionResponse,
    notificationStateResponse,
  ] = portalProfile
    ? await Promise.all([
        supabaseAdmin
          .from("push_subscriptions")
          .select("id", { count: "exact", head: true })
          .eq("user_id", portalProfile.id),
        supabaseAdmin
          .from("notification_user_states")
          .select("id", { count: "exact", head: true })
          .eq("user_id", portalProfile.id),
      ])
    : [
        { count: 0, error: null },
        { count: 0, error: null },
      ];

  const databaseError =
    studentLinksResponse.error ||
    portalProfilesResponse.error ||
    sepaResponse.error ||
    activeSepaResponse.error ||
    emailResponse.error ||
    pushSubscriptionResponse.error ||
    notificationStateResponse.error;

  if (databaseError || authLoadError) {
    console.error("[Veli veri yönetimi detay hatası]", {
      guardianId,
      studentLinksError: studentLinksResponse.error,
      portalProfilesError: portalProfilesResponse.error,
      sepaError: sepaResponse.error,
      activeSepaError: activeSepaResponse.error,
      emailError: emailResponse.error,
      pushSubscriptionError: pushSubscriptionResponse.error,
      notificationStateError: notificationStateResponse.error,
      authLoadError,
    });
  }

  const pushSubscriptionCount =
    pushSubscriptionResponse.count ?? 0;

  const notificationStateCount =
    notificationStateResponse.count ?? 0;

  const authSoftDeleted =
    Boolean(authUser?.deleted_at);

  const portalIntegrityOk =
    portalProfiles.length <= 1 &&
    (
      portalProfiles.length === 0 ||
      portalProfiles[0].role === "guardian"
    );

  const canAnonymize =
    !databaseError &&
    !guardian.profile_data_erased &&
    activeStudentCount === 0 &&
    portalIntegrityOk;

  const authCleanupPending =
    guardian.profile_data_erased &&
    portalProfile?.role === "guardian" &&
    (
      !authSoftDeleted ||
      pushSubscriptionCount > 0 ||
      notificationStateCount > 0
    );

  const displayName =
    guardian.profile_data_erased
      ? isGerman
        ? "Anonymisiertes Elternprofil"
        : "Anonimleştirilmiş Veli"
      : `${guardian.first_name} ${guardian.last_name}`.trim();

  const pageErrorMessage =
    errorMessage(error, isGerman);

  const pageSuccessMessage =
    successMessage(success, isGerman);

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
              ? "Prüfe die fachlichen Sperren und die getrennten Aufbewahrungsbezüge, bevor Profildaten anonymisiert werden."
              : "Profil verilerini anonimleştirmeden önce iş kurallarını ve ayrı saklama kapsamındaki bağlantıları kontrol et."
          }
          actions={
            <Link
              href="/kullanicilar/veli-veri-yonetimi"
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
            <p className="mt-1 text-sm">
              {pageSuccessMessage}
            </p>
          </div>
        )}

        {pageErrorMessage && (
          <div className="mb-6 rounded-xl border border-red-200 bg-red-50 p-4 text-red-900">
            <p className="font-black">
              {isGerman ? "Vorgang nicht abgeschlossen" : "İşlem tamamlanamadı"}
            </p>
            <p className="mt-1 text-sm">
              {pageErrorMessage}
            </p>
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
                ? "Anonymisierung und Auth-Bereinigung bleiben gesperrt, bis die fachlichen Prüfdaten vollständig geladen werden können."
                : "İş kurallarına ait kontrol verileri eksiksiz yüklenene kadar anonimleştirme ve Auth temizliği kapalı kalır."}
            </p>
          </div>
        )}

        {authLoadError && !databaseError && (
          <div className="mb-6 rounded-xl border border-amber-200 bg-amber-50 p-4 text-amber-950">
            <p className="font-black">
              {isGerman
                ? "Der Auth-Status konnte nicht geprüft werden."
                : "Auth durumu kontrol edilemedi."}
            </p>
            <p className="mt-1 text-sm">
              {isGerman
                ? "Die Profilanonymisierung kann nach erfolgreicher fachlicher Prüfung fortgesetzt werden. Die Auth-Bereinigung kann anschließend einen erneuten Versuch benötigen."
                : "İş kuralları uygunsa profil anonimleştirme devam edebilir. Auth temizliği sonrasında yeniden deneme gerektirebilir."}
            </p>
          </div>
        )}

        <section className="mb-8 grid gap-5 sm:grid-cols-2 xl:grid-cols-5">
          <StatCard
            title={isGerman ? "AKTIVE SCHÜLER" : "AKTİF ÖĞRENCİ"}
            value={activeStudentCount}
            description={
              isGerman
                ? "Muss vor Anonymisierung 0 sein"
                : "Anonimleştirme için 0 olmalı"
            }
            tone={
              activeStudentCount > 0
                ? "amber"
                : "emerald"
            }
          />

          <StatCard
            title={isGerman ? "SCHÜLERVERKNÜPFUNGEN" : "ÖĞRENCİ BAĞLANTISI"}
            value={totalStudentCount}
            description={
              isGerman
                ? "Historische Verknüpfungen bleiben erhalten"
                : "Tarihsel bağlantılar korunur"
            }
            tone="slate"
          />

          <StatCard
            title={isGerman ? "PORTALPROFILE" : "PORTAL PROFİLİ"}
            value={portalProfiles.length}
            description={
              isGerman
                ? "Maximal ein eindeutiges Elternprofil"
                : "En fazla bir tekil veli profili"
            }
            tone={
              portalProfiles.length > 1
                ? "red"
                : "violet"
            }
          />

          <StatCard
            title="SEPA"
            value={sepaCount}
            description={
              isGerman
                ? `${activeSepaCount} aktiv; finanzielle Historie bleibt erhalten`
                : `${activeSepaCount} aktif; finansal geçmiş korunur`
            }
            tone={
              activeSepaCount > 0
                ? "amber"
                : "slate"
            }
          />

          <StatCard
            title={isGerman ? "E-MAIL-HISTORIE" : "E-POSTA GEÇMİŞİ"}
            value={emailCount}
            description={
              isGerman
                ? "Empfänger-Snapshots werden anonymisiert"
                : "Alıcı snapshot verileri anonimleştirilir"
            }
            tone="blue"
          />
        </section>

        <div className="grid gap-6 lg:grid-cols-2">
          <SectionCard
            eyebrow={
              isGerman
                ? "PROFILDATEN"
                : "PROFİL VERİLERİ"
            }
            title={
              isGerman
                ? "Aktueller Datenstatus"
                : "Mevcut Veri Durumu"
            }
            description={
              guardian.profile_data_erased
                ? isGerman
                  ? "Direkte Profildaten wurden bereits anonymisiert."
                  : "Doğrudan profil verileri daha önce anonimleştirildi."
                : isGerman
                  ? "Diese Angaben dienen der eindeutigen administrativen Prüfung vor der Anonymisierung."
                  : "Bu bilgiler anonimleştirme öncesi kaydı doğru tanımlamak için yöneticiye gösterilir."
            }
          >
            <div className="space-y-3 text-sm">
              <div className="flex items-start justify-between gap-4 rounded-xl bg-slate-50 p-4">
                <span className="font-semibold text-slate-500">
                  {isGerman ? "Profilstatus" : "Profil durumu"}
                </span>
                <StatusPill
                  tone={
                    guardian.profile_data_erased
                      ? "neutral"
                      : "success"
                  }
                >
                  {guardian.profile_data_erased
                    ? isGerman
                      ? "Anonymisiert"
                      : "Anonimleştirildi"
                    : isGerman
                      ? "Personenbezogene Profildaten aktiv"
                      : "Kişisel profil verileri aktif"}
                </StatusPill>
              </div>

              <div className="rounded-xl bg-slate-50 p-4">
                <p className="text-xs font-black tracking-widest text-slate-500">
                  {isGerman ? "TELEFON" : "TELEFON"}
                </p>
                <p className="mt-2 break-words font-bold">
                  {guardian.profile_data_erased
                    ? "—"
                    : guardian.phone || "—"}
                </p>
              </div>

              <div className="rounded-xl bg-slate-50 p-4">
                <p className="text-xs font-black tracking-widest text-slate-500">
                  {isGerman ? "E-MAIL" : "E-POSTA"}
                </p>
                <p className="mt-2 break-all font-bold">
                  {guardian.profile_data_erased
                    ? "—"
                    : guardian.email ?? "—"}
                </p>
              </div>

              <div className="rounded-xl bg-slate-50 p-4">
                <p className="text-xs font-black tracking-widest text-slate-500">
                  {isGerman ? "ADRESSE" : "ADRES"}
                </p>
                <p className="mt-2 break-words font-bold">
                  {guardian.profile_data_erased
                    ? "—"
                    : [
                        guardian.street_address,
                        guardian.postal_code,
                        guardian.city,
                      ]
                        .filter(Boolean)
                        .join(" · ") || "—"}
                </p>
              </div>

              {guardian.profile_data_erased && (
                <div className="rounded-xl bg-slate-50 p-4">
                  <p className="text-xs font-black tracking-widest text-slate-500">
                    {isGerman
                      ? "ANONYMISIERT AM"
                      : "ANONİMLEŞTİRME TARİHİ"}
                  </p>
                  <p className="mt-2 font-bold">
                    {formatDateTime(
                      guardian.profile_data_erased_at,
                      locale,
                    )}
                  </p>
                  <p className="mt-2 text-xs text-slate-500">
                    {isGerman ? "Grundcode" : "Neden kodu"}:{" "}
                    {guardian.profile_data_erasure_reason_code ?? "—"}
                  </p>
                </div>
              )}
            </div>
          </SectionCard>

          <SectionCard
            eyebrow={
              isGerman
                ? "PORTAL & AUTH"
                : "PORTAL & AUTH"
            }
            title={
              isGerman
                ? "Kontozustand"
                : "Hesap Durumu"
            }
            description={
              isGerman
                ? "Auth wird erst nach erfolgreicher Profilanonymisierung soft-gelöscht. Historische Fremdschlüssel bleiben dadurch erhalten."
                : "Auth hesabı yalnız profil anonimleştirme başarılı olduktan sonra soft-delete edilir. Böylece tarihsel foreign-key ilişkileri korunur."
            }
          >
            <div className="space-y-3">
              <div className="rounded-xl bg-slate-50 p-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <span className="text-sm font-bold">
                    {isGerman ? "Portalprofil" : "Portal profili"}
                  </span>
                  {portalProfiles.length === 0 ? (
                    <StatusPill tone="neutral">
                      {isGerman ? "Nicht vorhanden" : "Yok"}
                    </StatusPill>
                  ) : portalProfiles.length > 1 ? (
                    <StatusPill tone="danger">
                      {isGerman ? "Nicht eindeutig" : "Tekil değil"}
                    </StatusPill>
                  ) : portalProfile?.role !== "guardian" ? (
                    <StatusPill tone="danger">
                      {isGerman ? "Rolle stimmt nicht" : "Rol uyuşmuyor"}
                    </StatusPill>
                  ) : (
                    <StatusPill
                      tone={
                        portalProfile.is_active
                          ? "success"
                          : "neutral"
                      }
                    >
                      {portalProfile.is_active
                        ? isGerman
                          ? "Aktiv"
                          : "Aktif"
                        : isGerman
                          ? "Inaktiv"
                          : "Pasif"}
                    </StatusPill>
                  )}
                </div>
              </div>

              <div className="rounded-xl bg-slate-50 p-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <span className="text-sm font-bold">
                    {isGerman ? "Supabase Auth" : "Supabase Auth"}
                  </span>
                  {!portalProfile ? (
                    <StatusPill tone="neutral">
                      {isGerman ? "Nicht erforderlich" : "Gerekli değil"}
                    </StatusPill>
                  ) : authLoadError ? (
                    <StatusPill tone="warning">
                      {isGerman ? "Nicht prüfbar" : "Kontrol edilemedi"}
                    </StatusPill>
                  ) : authSoftDeleted ? (
                    <StatusPill tone="success">
                      {isGerman ? "Soft-gelöscht" : "Soft-delete edildi"}
                    </StatusPill>
                  ) : (
                    <StatusPill tone="warning">
                      {isGerman ? "Bereinigung ausstehend" : "Temizlik bekliyor"}
                    </StatusPill>
                  )}
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="rounded-xl bg-slate-50 p-4">
                  <p className="text-xs font-black tracking-widest text-slate-500">
                    PUSH
                  </p>
                  <p className="mt-2 text-xl font-black tabular-nums">
                    {pushSubscriptionCount}
                  </p>
                </div>

                <div className="rounded-xl bg-slate-50 p-4">
                  <p className="text-xs font-black tracking-widest text-slate-500">
                    {isGerman ? "BENACHRICHTIGUNGSSTATUS" : "BİLDİRİM DURUMU"}
                  </p>
                  <p className="mt-2 text-xl font-black tabular-nums">
                    {notificationStateCount}
                  </p>
                </div>
              </div>

              {authCleanupPending && !databaseError && (
                <form
                  action={retryGuardianAuthCleanup}
                  className="rounded-2xl border border-amber-200 bg-amber-50 p-5"
                >
                  <input
                    type="hidden"
                    name="guardianId"
                    value={guardian.id}
                  />

                  <p className="font-black text-amber-950">
                    {isGerman
                      ? "Auth-Bereinigung ausstehend"
                      : "Auth temizliği bekliyor"}
                  </p>

                  <p className="mt-2 text-sm leading-6 text-amber-900">
                    {isGerman
                      ? "Die Profildaten sind bereits anonymisiert. Dieser Schritt soft-löscht das Auth-Konto und entfernt lokale Push-/Benachrichtigungszustände."
                      : "Profil verileri zaten anonimleştirilmiş. Bu adım Auth hesabını soft-delete eder ve yerel push/bildirim durumlarını temizler."}
                  </p>

                  <button
                    type="submit"
                    className="mt-4 inline-flex min-h-11 items-center justify-center rounded-xl bg-amber-700 px-5 py-3 text-sm font-black text-white transition hover:bg-amber-800"
                  >
                    {isGerman
                      ? "Auth-Bereinigung erneut versuchen"
                      : "Auth Temizliğini Yeniden Dene"}
                  </button>
                </form>
              )}
            </div>
          </SectionCard>
        </div>

        {!guardian.profile_data_erased && (
          <SectionCard
            className="mt-6"
            eyebrow={
              canAnonymize
                ? isGerman
                  ? "ANONYMISIERUNG MÖGLICH"
                  : "ANONİMLEŞTİRME UYGUN"
                : isGerman
                  ? "ANONYMISIERUNG GESPERRT"
                  : "ANONİMLEŞTİRME BLOKE"
            }
            title={
              canAnonymize
                ? isGerman
                  ? "Profildaten kontrolliert anonymisieren"
                  : "Profil Verilerini Kontrollü Anonimleştir"
                : isGerman
                  ? "Die Voraussetzungen sind noch nicht erfüllt"
                  : "Gerekli Koşullar Henüz Sağlanmıyor"
            }
            description={
              canAnonymize
                ? isGerman
                  ? "Schülerverknüpfungen bleiben erhalten. Finanzielle Historien werden nicht gelöscht; aktive SEPA-Mandate werden beendet."
                  : "Öğrenci bağlantıları korunur. Finansal geçmişler silinmez; aktif SEPA mandatları sonlandırılır."
                : isGerman
                  ? "Mindestens eine Sperre oder unvollständige Prüfdaten verhindern die Aktion."
                  : "En az bir blok veya eksik kontrol verisi işlemi engelliyor."
            }
          >
            {!canAnonymize ? (
              <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5 text-amber-950">
                <ul className="space-y-2 text-sm leading-6">
                  {activeStudentCount > 0 && (
                    <li>
                      • {isGerman
                        ? `${activeStudentCount} aktive Schülerverknüpfung(en) vorhanden.`
                        : `${activeStudentCount} aktif öğrenci bağlantısı bulunuyor.`}
                    </li>
                  )}
                  {!portalIntegrityOk && (
                    <li>
                      • {isGerman
                        ? "Die Portalverknüpfung ist nicht eindeutig oder hat nicht die Elternrolle."
                        : "Portal bağlantısı tekil değil veya veli rolünde değil."}
                    </li>
                  )}
                  {databaseError && (
                    <li>
                      • {isGerman
                        ? "Fachliche Prüfdaten konnten nicht vollständig geladen werden."
                        : "İş kurallarına ait kontrol verileri eksiksiz yüklenemedi."}
                    </li>
                  )}
                </ul>
              </div>
            ) : (
              <form
                action={anonymizeGuardianProfile}
                className="space-y-5"
              >
                <input
                  type="hidden"
                  name="guardianId"
                  value={guardian.id}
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
                      ? "Ich bestätige, dass ich die Prüfdaten kontrolliert habe. Die direkten Profildaten werden irreversibel anonymisiert; getrennt aufzubewahrende Finanzhistorien bleiben bestehen."
                      : "Kontrol verilerini incelediğimi onaylıyorum. Doğrudan profil verileri geri döndürülemez biçimde anonimleştirilecek; ayrı saklanması gereken finansal geçmişler korunacaktır."}
                  </span>
                </label>

                <div className="flex justify-end border-t border-slate-200 pt-5">
                  <button
                    type="submit"
                    className="inline-flex min-h-11 items-center justify-center rounded-xl bg-red-700 px-6 py-3 text-sm font-black text-white transition hover:bg-red-800"
                  >
                    {isGerman
                      ? "Profildaten anonymisieren"
                      : "Profil Verilerini Anonimleştir"}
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
