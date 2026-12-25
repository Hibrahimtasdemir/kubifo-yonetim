import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import {
  APP_USER_ROLES,
  requireAnyRole,
  type AppUserRole,
} from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";
import PageHeader from "@/components/ui/PageHeader";
import StatCard from "@/components/ui/StatCard";
import SectionCard from "@/components/ui/SectionCard";
import EmptyState from "@/components/ui/EmptyState";
import StatusPill from "@/components/ui/StatusPill";
import ToastNotification from "@/components/ui/ToastNotification";

type UserProfile = {
  id: string;
  full_name: string;
  role: string;
  teacher_id: string | null;
  guardian_id: string | null;
  is_active: boolean;
  created_at: string;
};

type Teacher = {
  id: string;
  display_name: string;
};

type Guardian = {
  id: string;
  first_name: string;
  last_name: string;
  email: string | null;
  phone: string;
};

type AuthUser = {
  id: string;
  email?: string;
  created_at: string;
  last_sign_in_at?: string | null;
};

function getSafeRole(value: string): AppUserRole {
  return APP_USER_ROLES.includes(value as AppUserRole)
    ? (value as AppUserRole)
    : "pending";
}

function formatDate(
  dateValue: string | null | undefined,
  locale: string,
  isGerman: boolean,
) {
  if (!dateValue) {
    return isGerman ? "Noch keine Anmeldung" : "Henüz giriş yapmadı";
  }

  const date = new Date(dateValue);

  if (Number.isNaN(date.getTime())) {
    return isGerman ? "Unbekannt" : "Bilinmiyor";
  }

  return new Intl.DateTimeFormat(locale === "de" ? "de-DE" : "tr-TR", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(date);
}

function localizedRoleLabel(role: AppUserRole, isGerman: boolean) {
  if (!isGerman) {
    const labels: Record<AppUserRole, string> = {
      admin: "Yönetici",
      finance: "Kasa Sorumlusu",
      teacher: "Öğretmen",
      guardian: "Veli",
      student: "Öğrenci",
      pending: "Yetki Bekliyor",
    };

    return labels[role];
  }

  const labels: Record<AppUserRole, string> = {
    admin: "Administrator",
    finance: "Finanzverantwortlicher",
    teacher: "Lehrkraft",
    guardian: "Elternteil",
    student: "Schüler/in",
    pending: "Freigabe ausstehend",
  };

  return labels[role];
}

function roleTone(role: AppUserRole) {
  if (role === "admin") {
    return "violet" as const;
  }

  if (role === "finance") {
    return "success" as const;
  }

  if (role === "teacher") {
    return "info" as const;
  }

  if (role === "guardian") {
    return "neutral" as const;
  }

  return "warning" as const;
}

function accountStatusTone(isActive: boolean) {
  return isActive
    ? ("success" as const)
    : ("neutral" as const);
}

type UsersPageProps = {
  searchParams: Promise<{
    success?: string;
  }>;
};

export default async function UsersPage({ searchParams }: UsersPageProps) {
  const [tAudit, locale, { success }] = await Promise.all([
    getTranslations("FinalI18nAudit2"),
    getLocale(),
    searchParams,
  ]);
  const isGerman = locale === "de";
  await requireAnyRole("admin");

  const [
    profilesResponse,
    teachersResponse,
    guardiansResponse,
    authUsersResponse,
    rolesResponse,
  ] = await Promise.all([
    supabaseAdmin
      .from("user_profiles")
      .select(
        "id, full_name, role, teacher_id, guardian_id, is_active, created_at"
      )
      .order("created_at", { ascending: false }),

    supabaseAdmin
      .from("teachers")
      .select("id, display_name")
      .eq("is_active", true)
      .order("display_name"),

    supabaseAdmin
      .from("guardians")
      .select("id, first_name, last_name, email, phone")
      .order("last_name")
      .order("first_name"),

    supabaseAdmin.auth.admin.listUsers({
      page: 1,
      perPage: 1000,
    }),
    supabaseAdmin.from("user_roles").select("user_id, role"),
  ]);

  const databaseError =
    profilesResponse.error ||
    teachersResponse.error ||
    guardiansResponse.error ||
    authUsersResponse.error ||
    rolesResponse.error;

  if (databaseError) {
    console.error("[Kullanıcı yönetimi veri hatası]", {
      profilesError: profilesResponse.error,
      teachersError: teachersResponse.error,
      guardiansError: guardiansResponse.error,
      authUsersError: authUsersResponse.error,
      rolesError: rolesResponse.error,
    });
  }

  const profiles =
    (profilesResponse.data ?? []) as UserProfile[];

  const teachers =
    (teachersResponse.data ?? []) as Teacher[];

  const guardians =
    (guardiansResponse.data ?? []) as Guardian[];

  const authUsers =
    (authUsersResponse.data?.users ?? []) as AuthUser[];

  const teacherNameById = new Map(
    teachers.map((teacher) => [
      teacher.id,
      teacher.display_name,
    ])
  );

  const guardianById = new Map(
    guardians.map((guardian) => [
      guardian.id,
      guardian,
    ])
  );

  const authUserById = new Map(
    authUsers.map((authUser) => [
      authUser.id,
      authUser,
    ])
  );

  const rolesByUser = new Map<string, AppUserRole[]>();
  for (const row of rolesResponse.data ?? []) {
    const r = getSafeRole(row.role);
    if (r !== "pending") rolesByUser.set(row.user_id, [...(rolesByUser.get(row.user_id) ?? []), r]);
  }

  const userRows = profiles.map((profile) => {
    const authUser = authUserById.get(profile.id);
    const role = getSafeRole(profile.role);

    const connectedTeacherName = profile.teacher_id
      ? teacherNameById.get(profile.teacher_id)
      : null;
    const connectedGuardian = profile.guardian_id
      ? guardianById.get(profile.guardian_id)
      : null;

    return {
      id: profile.id,
      fullName:
        profile.full_name.trim() ||
        (isGerman ? "Unbenannter Benutzer" : "İsimsiz kullanıcı"),
      email:
        authUser?.email ??
        (isGerman ? "Keine E-Mail gefunden" : "E-posta bulunamadı"),
      role,
      roles: rolesByUser.get(profile.id) ?? [],
      isActive: profile.is_active,
      teacherId: profile.teacher_id,
      teacherName:
        connectedTeacherName ?? null,
      hasValidTeacherConnection: Boolean(
        profile.teacher_id &&
          connectedTeacherName
      ),
      guardianId: profile.guardian_id,
      guardianName: connectedGuardian
        ? `${connectedGuardian.first_name} ${connectedGuardian.last_name}`.trim()
        : null,
      hasValidGuardianConnection: Boolean(
        profile.guardian_id &&
          connectedGuardian
      ),
      createdAt: profile.created_at,
      lastSignInAt:
        authUser?.last_sign_in_at ?? null,
    };
  });

  const activeUserCount = userRows.filter(
    (user) => user.isActive
  ).length;

  const pendingUserCount = userRows.filter(
    (user) =>
      user.role === "pending" || !user.isActive
  ).length;

  const teacherUserCount = userRows.filter(
    (user) => user.role === "teacher"
  ).length;

  const financeUserCount = userRows.filter(
    (user) => user.role === "finance"
  ).length;

  return (
    <main className="min-h-screen bg-transparent p-4 text-slate-900 sm:p-6 md:p-8">
      <div className="mx-auto max-w-[1500px]">
        <PageHeader
          eyebrow={tAudit("users.systemManagement")}
          title={isGerman ? "Benutzerverwaltung" : "Kullanıcı Yönetimi"}
          description={
            isGerman
              ? "Benutzerkonten, Rollen, Zugriffsstatus und Verknüpfungen zu Lehrkräften hier verwalten."
              : "Kullanıcı hesaplarını, rollerini, erişim durumlarını ve öğretmen bağlantılarını buradan yönetebilirsin."
          }
          actions={
            <>
              <Link
                href="/kullanicilar/veli-veri-yonetimi"
                className="inline-flex min-h-11 items-center justify-center rounded-xl border border-[#264253]/20 bg-[#edf4f7] px-5 py-3 text-center text-sm font-black text-[#264253] transition hover:bg-[#dce9ef]"
              >
                {isGerman
                  ? "Elterndaten verwalten"
                  : "Veli Veri Yönetimi"}
              </Link>

              <Link
                href="/kullanicilar/yeni"
                className="inline-flex min-h-11 items-center justify-center rounded-xl bg-gradient-to-r from-[#264253] to-[#31596f] px-5 py-3 text-center font-black text-white shadow-sm transition hover:from-[#1d3542] hover:to-[#264253]"
              >
                {isGerman ? "+ Neuer Benutzer" : "+ Yeni Kullanıcı"}
              </Link>
            </>
          }
        />

        {success === "1" && (
          <ToastNotification
            type="success"
            title={
              isGerman ? "Benutzer wurde angelegt." : "Kullanıcı oluşturuldu."
            }
          />
        )}

        {databaseError && (
          <div className="mb-6 rounded-xl border border-red-200 bg-red-50 p-4 text-red-800">
            <p className="font-bold">
              {isGerman ? "Ein Teil der Benutzerdaten konnte nicht geladen werden." : "Kullanıcı verilerinin bir kısmı alınamadı."}
            </p>

            <p className="mt-1 text-sm">
              {isGerman ? "Bitte prüfe die Fehlermeldung im VS-Code-Terminal." : "VS Code terminalindeki hata mesajını kontrol et."}
            </p>
          </div>
        )}

        <section className="mb-8 grid gap-5 sm:grid-cols-2 xl:grid-cols-5">
          <StatCard
            title={isGerman ? "BENUTZER GESAMT" : "TOPLAM KULLANICI"}
            value={userRows.length}
            description={isGerman ? "Angelegte Benutzerprofile" : "Tanımlı kullanıcı profilleri"}
            tone="slate"
          />

          <StatCard
            title={isGerman ? "AKTIVE BENUTZER" : "AKTİF KULLANICI"}
            value={activeUserCount}
            description={isGerman ? "Benutzer mit Zugriff auf die Anwendung" : "Uygulamaya erişebilen kullanıcılar"}
            tone="emerald"
          />

          <StatCard
            title={isGerman ? "PRÜFUNG / AKTION AUSSTEHEND" : "ONAY / İŞLEM BEKLEYEN"}
            value={pendingUserCount}
            description={isGerman ? "Konten mit ausstehender Rollen- oder Aktivitätsprüfung" : "Rol veya aktiflik kontrolü gerekenler"}
            tone="amber"
          />

          <StatCard
            title={isGerman ? "LEHRKRAFTKONTEN" : "ÖĞRETMEN HESABI"}
            value={teacherUserCount}
            description={isGerman ? "Konten mit zugewiesener Lehrkraftrolle" : "Öğretmen rolü atanmış hesaplar"}
            tone="blue"
          />

          <StatCard
            title={isGerman ? "FINANZVERANTWORTLICHE" : "KASA SORUMLUSU"}
            value={financeUserCount}
            description={isGerman ? "Konten mit Finanzzugriff" : "Finans erişimi bulunan hesaplar"}
            tone="emerald"
          />
        </section>

        <SectionCard
          eyebrow={tAudit("users.userList")}
          title={isGerman ? "Angelegte Konten" : "Tanımlı Hesaplar"}
          description={
            isGerman
              ? "Benutzerrollen, Zugriffsstatus und Verknüpfungen zu Lehrkräften prüfen."
              : "Kullanıcı rollerini, erişim durumlarını ve öğretmen bağlantılarını kontrol et."
          }
        >
          {userRows.length > 0 ? (
            <div className="kubifo-card-table-shell overflow-x-auto rounded-2xl border border-slate-200/80 bg-white shadow-sm">
              <table className="kubifo-sticky-action kubifo-card-table w-full min-w-[1180px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/90 text-xs font-black uppercase tracking-[0.08em] text-slate-500">
                    <th className="px-4 py-3 font-black">
                      {isGerman ? "Benutzer" : "Kullanıcı"}
                    </th>

                    <th className="px-4 py-3 font-black">
                      {isGerman ? "Rolle" : "Rol"}
                    </th>

                    <th className="px-4 py-3 font-black">
                      {isGerman ? "Verknüpfter Datensatz" : "Bağlı Kayıt"}
                    </th>

                    <th className="px-4 py-3 font-black">
                      {isGerman ? "Kontostatus" : "Hesap Durumu"}
                    </th>

                    <th className="px-4 py-3 font-black">
                      {isGerman ? "Letzte Anmeldung" : "Son Giriş"}
                    </th>

                    <th className="px-4 py-3 font-black">
                      {isGerman ? "Erstellt" : "Oluşturulma"}
                    </th>

                    <th className="px-4 py-3 font-black">
                      {isGerman ? "Aktion" : "İşlem"}
                    </th>
                  </tr>
                </thead>

                <tbody>
                  {userRows.map((user) => (
                    <tr
                      key={user.id}
                      className="border-b border-slate-100 transition hover:bg-[#edf4f7]/60 last:border-0"
                    >
                      <td data-card="title" className="px-4 py-4">
                        <p className="font-bold">
                          {user.fullName}
                        </p>

                        <p className="mt-1 text-sm text-slate-500">
                          {user.email}
                        </p>
                      </td>

                      <td
                        data-label={isGerman ? "Rolle" : "Rol"}
                        className="px-4 py-4"
                      >
                        <div className="flex flex-wrap gap-1">
                          {user.roles.map((userRole) => (
                            <StatusPill key={userRole} tone={roleTone(userRole)}>
                              {localizedRoleLabel(userRole, isGerman)}{userRole === user.role ? " ★" : ""}
                            </StatusPill>
                          ))}
                          {user.roles.length === 0 && <StatusPill tone="warning">{isGerman ? "Keine Rolle" : "Rol yok"}</StatusPill>}
                        </div>
                      </td>

                      <td
                        data-label={isGerman ? "Verknüpfter Datensatz" : "Bağlı Kayıt"}
                        className="px-4 py-4"
                      >
                        {user.roles.includes("teacher") ? (
                          user.hasValidTeacherConnection ? (
                            <StatusPill tone="info">
                              {user.teacherName}
                            </StatusPill>
                          ) : (
                            <StatusPill tone="warning">
                              {isGerman ? "Lehrkraftverknüpfung fehlt" : "Öğretmen bağlantısı eksik"}
                            </StatusPill>
                          )
                        ) : user.roles.includes("guardian") ? (
                          user.hasValidGuardianConnection ? (
                            <StatusPill tone="neutral">
                              {user.guardianName}
                            </StatusPill>
                          ) : (
                            <StatusPill tone="warning">
                              {isGerman ? "Elternverknüpfung fehlt" : "Veli bağlantısı eksik"}
                            </StatusPill>
                          )
                        ) : (
                          <span className="text-sm text-slate-500">
                            {isGerman ? "Nicht erforderlich" : "Gerekli değil"}
                          </span>
                        )}
                      </td>

                      <td
                        data-label={isGerman ? "Kontostatus" : "Hesap Durumu"}
                        className="px-4 py-4"
                      >
                        <StatusPill
                          tone={accountStatusTone(
                            user.isActive
                          )}
                        >
                          {user.isActive
                            ? isGerman
                              ? "Aktiv"
                              : "Aktif"
                            : isGerman
                              ? "Inaktiv"
                              : "Pasif"}
                        </StatusPill>
                      </td>

                      <td
                        data-label={isGerman ? "Letzte Anmeldung" : "Son Giriş"}
                        className="px-4 py-4 text-slate-600"
                      >
                        {formatDate(user.lastSignInAt, locale, isGerman)}
                      </td>

                      <td
                        data-label={isGerman ? "Erstellt" : "Oluşturulma"}
                        className="px-4 py-4 text-slate-600"
                      >
                        {formatDate(user.createdAt, locale, isGerman)}
                      </td>

                      <td data-card="action" className="px-4 py-4">
                        <Link
                          href={`/kullanicilar/${user.id}/duzenle`}
                          className="inline-flex min-h-10 items-center rounded-xl border border-[#264253]/15 bg-[#edf4f7] px-3 py-2 text-sm font-black text-[#264253] transition hover:border-[#264253]/25 hover:bg-[#dce9ef]"
                        >
                          {isGerman ? "Bearbeiten" : "Düzenle"}
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <EmptyState
              title={isGerman ? "Noch keine Benutzer vorhanden" : "Henüz kullanıcı bulunmuyor"}
              description={
                isGerman
                  ? "Lege ein neues Benutzerkonto an, um Rollen und Zugriffe zu verwalten."
                  : "Yeni bir kullanıcı hesabı oluşturarak rol ve erişim yönetimini başlatabilirsin."
              }
              action={
                <Link
                  href="/kullanicilar/yeni"
                  className="inline-flex rounded-xl bg-gradient-to-r from-[#264253] to-[#31596f] px-5 py-3 font-black text-white shadow-sm transition hover:from-[#1d3542] hover:to-[#264253]"
                >
                  {isGerman ? "+ Neuer Benutzer" : "+ Yeni Kullanıcı"}
                </Link>
              }
            />
          )}
        </SectionCard>
      </div>
    </main>
  );
}