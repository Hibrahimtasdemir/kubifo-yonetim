import Link from "next/link";
import {
  APP_USER_ROLES,
  requireAnyRole,
  roleLabel,
  type AppUserRole,
} from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";

type UserProfile = {
  id: string;
  full_name: string;
  role: string;
  teacher_id: string | null;
  is_active: boolean;
  created_at: string;
};

type Teacher = {
  id: string;
  display_name: string;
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

function roleBadgeClass(role: AppUserRole) {
  const classes: Record<AppUserRole, string> = {
    admin: "bg-violet-100 text-violet-700",
    finance: "bg-emerald-100 text-emerald-700",
    teacher: "bg-blue-100 text-blue-700",
    pending: "bg-amber-100 text-amber-700",
  };

  return classes[role];
}

export default async function UsersPage() {
  await requireAnyRole("admin");

  const [profilesResponse, teachersResponse, authUsersResponse] =
    await Promise.all([
      supabaseAdmin
        .from("user_profiles")
        .select("id, full_name, role, teacher_id, is_active, created_at")
        .order("created_at", { ascending: false }),

      supabaseAdmin
        .from("teachers")
        .select("id, display_name")
        .eq("is_active", true)
        .order("display_name"),

      supabaseAdmin.auth.admin.listUsers({
        page: 1,
        perPage: 1000,
      }),
    ]);

  const databaseError =
    profilesResponse.error ||
    teachersResponse.error ||
    authUsersResponse.error;

  if (databaseError) {
    console.error("[Kullanıcı yönetimi veri hatası]", {
      profilesError: profilesResponse.error,
      teachersError: teachersResponse.error,
      authUsersError: authUsersResponse.error,
    });
  }

  const profiles = (profilesResponse.data ?? []) as UserProfile[];
  const teachers = (teachersResponse.data ?? []) as Teacher[];
  const authUsers = (authUsersResponse.data?.users ?? []) as AuthUser[];

  const teacherNameById = new Map(
    teachers.map((teacher) => [teacher.id, teacher.display_name])
  );

  const authUserById = new Map(
    authUsers.map((authUser) => [authUser.id, authUser])
  );

  const userRows = profiles.map((profile) => {
    const authUser = authUserById.get(profile.id);
    const role = getSafeRole(profile.role);

    return {
      id: profile.id,
      fullName: profile.full_name || "İsimsiz kullanıcı",
      email: authUser?.email ?? "E-posta bulunamadı",
      role,
      isActive: profile.is_active,
      teacherName: profile.teacher_id
        ? teacherNameById.get(profile.teacher_id) ?? "Öğretmen bulunamadı"
        : "—",
      createdAt: profile.created_at,
      lastSignInAt: authUser?.last_sign_in_at ?? null,
    };
  });

  const activeUserCount = userRows.filter((user) => user.isActive).length;
  const teacherUserCount = userRows.filter(
    (user) => user.role === "teacher"
  ).length;
  const financeUserCount = userRows.filter(
    (user) => user.role === "finance"
  ).length;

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

            <p className="mt-5 text-sm font-bold tracking-widest text-violet-600">
              SİSTEM YÖNETİMİ
            </p>

            <h1 className="mt-2 text-3xl font-bold">Kullanıcı Yönetimi</h1>

            <p className="mt-2 max-w-2xl text-slate-500">
              Kullanıcı hesaplarını, rollerini ve öğretmen bağlantılarını buradan
              yönetebilirsin.
            </p>
          </div>

          <Link
            href="/kullanicilar/yeni"
            className="rounded-xl bg-violet-600 px-5 py-3 text-center font-bold text-white transition hover:bg-violet-700"
          >
            + Yeni Kullanıcı
          </Link>
        </header>

        {databaseError && (
          <div className="mb-6 rounded-xl border border-red-200 bg-red-50 p-4 text-red-800">
            <p className="font-bold">Kullanıcı verilerinin bir kısmı alınamadı.</p>
            <p className="mt-1 text-sm">
              VS Code terminalindeki hata mesajını kontrol et.
            </p>
          </div>
        )}

        <section className="mb-8 grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
          <article className="rounded-2xl bg-white p-5 shadow-sm">
            <p className="text-sm font-medium text-slate-500">
              Toplam Kullanıcı
            </p>
            <p className="mt-3 text-3xl font-bold">{userRows.length}</p>
          </article>

          <article className="rounded-2xl bg-white p-5 shadow-sm">
            <p className="text-sm font-medium text-slate-500">
              Aktif Kullanıcı
            </p>
            <p className="mt-3 text-3xl font-bold text-green-700">
              {activeUserCount}
            </p>
          </article>

          <article className="rounded-2xl bg-white p-5 shadow-sm">
            <p className="text-sm font-medium text-slate-500">
              Öğretmen Hesabı
            </p>
            <p className="mt-3 text-3xl font-bold text-blue-700">
              {teacherUserCount}
            </p>
          </article>

          <article className="rounded-2xl bg-white p-5 shadow-sm">
            <p className="text-sm font-medium text-slate-500">
              Kasa Sorumlusu
            </p>
            <p className="mt-3 text-3xl font-bold text-emerald-700">
              {financeUserCount}
            </p>
          </article>
        </section>

        <section className="rounded-3xl bg-white p-6 shadow-sm">
          <div className="mb-6">
            <p className="text-sm font-bold tracking-widest text-blue-600">
              KULLANICI LİSTESİ
            </p>

            <h2 className="mt-2 text-2xl font-bold">
              Tanımlı Hesaplar
            </h2>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[1160px] border-collapse text-left">
              <thead>
                <tr className="border-b border-slate-200 text-sm text-slate-500">
                  <th className="pb-3 font-semibold">Kullanıcı</th>
                  <th className="pb-3 font-semibold">Rol</th>
                  <th className="pb-3 font-semibold">Bağlı Öğretmen</th>
                  <th className="pb-3 font-semibold">Durum</th>
                  <th className="pb-3 font-semibold">Son Giriş</th>
                  <th className="pb-3 font-semibold">Oluşturulma</th>
                  <th className="pb-3 font-semibold">İşlem</th>
                </tr>
              </thead>

              <tbody>
                {userRows.length > 0 ? (
                  userRows.map((user) => (
                    <tr
                      key={user.id}
                      className="border-b border-slate-100 last:border-0"
                    >
                      <td className="py-4">
                        <p className="font-bold">{user.fullName}</p>
                        <p className="mt-1 text-sm text-slate-500">
                          {user.email}
                        </p>
                      </td>

                      <td className="py-4">
                        <span
                          className={`rounded-full px-3 py-1 text-xs font-bold ${roleBadgeClass(
                            user.role
                          )}`}
                        >
                          {roleLabel(user.role)}
                        </span>
                      </td>

                      <td className="py-4 text-slate-700">
                        {user.teacherName}
                      </td>

                      <td className="py-4">
                        <span
                          className={`rounded-full px-3 py-1 text-xs font-bold ${
                            user.isActive
                              ? "bg-green-100 text-green-700"
                              : "bg-slate-200 text-slate-700"
                          }`}
                        >
                          {user.isActive ? "Aktif" : "Pasif"}
                        </span>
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
                  ))
                ) : (
                  <tr>
                    <td
                      colSpan={7}
                      className="py-10 text-center text-slate-500"
                    >
                      Henüz kullanıcı bulunmuyor.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </main>
  );
}