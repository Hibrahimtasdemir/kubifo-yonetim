import Link from "next/link";
import {
  APP_USER_ROLES,
  requireAnyRole,
  roleLabel,
  type AppUserRole,
} from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";
import PageHeader from "@/components/ui/PageHeader";
import StatCard from "@/components/ui/StatCard";
import SectionCard from "@/components/ui/SectionCard";
import EmptyState from "@/components/ui/EmptyState";
import StatusPill from "@/components/ui/StatusPill";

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

function formatDate(dateValue: string | null | undefined) {
  if (!dateValue) {
    return "Henüz giriş yapmadı";
  }

  const date = new Date(dateValue);

  if (Number.isNaN(date.getTime())) {
    return "Bilinmiyor";
  }

  return new Intl.DateTimeFormat("tr-TR", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(date);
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

export default async function UsersPage() {
  await requireAnyRole("admin");

  const [
    profilesResponse,
    teachersResponse,
    guardiansResponse,
    authUsersResponse,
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
  ]);

  const databaseError =
    profilesResponse.error ||
    teachersResponse.error ||
    guardiansResponse.error ||
    authUsersResponse.error;

  if (databaseError) {
    console.error("[Kullanıcı yönetimi veri hatası]", {
      profilesError: profilesResponse.error,
      teachersError: teachersResponse.error,
      guardiansError: guardiansResponse.error,
      authUsersError: authUsersResponse.error,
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
        profile.full_name.trim() || "İsimsiz kullanıcı",
      email:
        authUser?.email ?? "E-posta bulunamadı",
      role,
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
    <main className="min-h-screen bg-slate-100 p-6 text-slate-900 md:p-10">
      <div className="mx-auto max-w-[1500px]">
        <PageHeader
          eyebrow="SİSTEM YÖNETİMİ"
          title="Kullanıcı Yönetimi"
          description="Kullanıcı hesaplarını, rollerini, erişim durumlarını ve öğretmen bağlantılarını buradan yönetebilirsin."
          actions={
            <Link
              href="/kullanicilar/yeni"
              className="rounded-xl bg-violet-600 px-5 py-3 text-center font-bold text-white transition hover:bg-violet-700"
            >
              + Yeni Kullanıcı
            </Link>
          }
        />

        {databaseError && (
          <div className="mb-6 rounded-xl border border-red-200 bg-red-50 p-4 text-red-800">
            <p className="font-bold">
              Kullanıcı verilerinin bir kısmı alınamadı.
            </p>

            <p className="mt-1 text-sm">
              VS Code terminalindeki hata mesajını kontrol et.
            </p>
          </div>
        )}

        <section className="mb-8 grid gap-5 sm:grid-cols-2 xl:grid-cols-5">
          <StatCard
            title="TOPLAM KULLANICI"
            value={userRows.length}
            description="Tanımlı kullanıcı profilleri"
            tone="slate"
          />

          <StatCard
            title="AKTİF KULLANICI"
            value={activeUserCount}
            description="Uygulamaya erişebilen kullanıcılar"
            tone="emerald"
          />

          <StatCard
            title="ONAY / İŞLEM BEKLEYEN"
            value={pendingUserCount}
            description="Rol veya aktiflik kontrolü gerekenler"
            tone="amber"
          />

          <StatCard
            title="ÖĞRETMEN HESABI"
            value={teacherUserCount}
            description="Öğretmen rolü atanmış hesaplar"
            tone="blue"
          />

          <StatCard
            title="KASA SORUMLUSU"
            value={financeUserCount}
            description="Finans erişimi bulunan hesaplar"
            tone="emerald"
          />
        </section>

        <SectionCard
          eyebrow="KULLANICI LİSTESİ"
          title="Tanımlı Hesaplar"
          description="Kullanıcı rollerini, erişim durumlarını ve öğretmen bağlantılarını kontrol et."
        >
          {userRows.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[1180px] border-collapse text-left">
                <thead>
                  <tr className="border-b border-slate-200 text-sm text-slate-500">
                    <th className="pb-3 font-semibold">
                      Kullanıcı
                    </th>

                    <th className="pb-3 font-semibold">
                      Rol
                    </th>

                    <th className="pb-3 font-semibold">
                      Bağlı Kayıt
                    </th>

                    <th className="pb-3 font-semibold">
                      Hesap Durumu
                    </th>

                    <th className="pb-3 font-semibold">
                      Son Giriş
                    </th>

                    <th className="pb-3 font-semibold">
                      Oluşturulma
                    </th>

                    <th className="pb-3 font-semibold">
                      İşlem
                    </th>
                  </tr>
                </thead>

                <tbody>
                  {userRows.map((user) => (
                    <tr
                      key={user.id}
                      className="border-b border-slate-100 transition hover:bg-slate-50 last:border-0"
                    >
                      <td className="py-4">
                        <p className="font-bold">
                          {user.fullName}
                        </p>

                        <p className="mt-1 text-sm text-slate-500">
                          {user.email}
                        </p>
                      </td>

                      <td className="py-4">
                        <StatusPill
                          tone={roleTone(user.role)}
                        >
                          {roleLabel(user.role)}
                        </StatusPill>
                      </td>

                      <td className="py-4">
                        {user.role === "teacher" ? (
                          user.hasValidTeacherConnection ? (
                            <StatusPill tone="info">
                              {user.teacherName}
                            </StatusPill>
                          ) : (
                            <StatusPill tone="warning">
                              Öğretmen bağlantısı eksik
                            </StatusPill>
                          )
                        ) : user.role === "guardian" ? (
                          user.hasValidGuardianConnection ? (
                            <StatusPill tone="neutral">
                              {user.guardianName}
                            </StatusPill>
                          ) : (
                            <StatusPill tone="warning">
                              Veli bağlantısı eksik
                            </StatusPill>
                          )
                        ) : (
                          <span className="text-sm text-slate-400">
                            Gerekli değil
                          </span>
                        )}
                      </td>

                      <td className="py-4">
                        <StatusPill
                          tone={accountStatusTone(
                            user.isActive
                          )}
                        >
                          {user.isActive
                            ? "Aktif"
                            : "Pasif"}
                        </StatusPill>
                      </td>

                      <td className="py-4 text-slate-600">
                        {formatDate(user.lastSignInAt)}
                      </td>

                      <td className="py-4 text-slate-600">
                        {formatDate(user.createdAt)}
                      </td>

                      <td className="py-4">
                        <Link
                          href={`/kullanicilar/${user.id}/duzenle`}
                          className="inline-flex rounded-xl border border-violet-200 bg-violet-50 px-3 py-2 text-sm font-bold text-violet-700 transition hover:bg-violet-100"
                        >
                          Düzenle
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <EmptyState
              title="Henüz kullanıcı bulunmuyor"
              description="Yeni bir kullanıcı hesabı oluşturarak rol ve erişim yönetimini başlatabilirsin."
              action={
                <Link
                  href="/kullanicilar/yeni"
                  className="inline-flex rounded-xl bg-violet-600 px-5 py-3 font-bold text-white transition hover:bg-violet-700"
                >
                  + Yeni Kullanıcı
                </Link>
              }
            />
          )}
        </SectionCard>
      </div>
    </main>
  );
}