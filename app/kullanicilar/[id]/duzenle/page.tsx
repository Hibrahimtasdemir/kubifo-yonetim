import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAnyRole, roleLabel, type AppUserRole } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { updateManagedUser } from "./actions";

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

type EditManagedUserPageProps = {
  params: Promise<{
    id: string;
  }>;
  searchParams: Promise<{
    success?: string;
    error?: string;
  }>;
};

const manageableRoles = ["admin", "finance", "teacher", "guardian"] as const;

type ManageableRole = (typeof manageableRoles)[number];

function getSafeRole(value: string): ManageableRole {
  return manageableRoles.includes(value as ManageableRole)
    ? (value as ManageableRole)
    : "teacher";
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
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

export default async function EditManagedUserPage({
  params,
  searchParams,
}: EditManagedUserPageProps) {
  await requireAnyRole("admin");

  const { id } = await params;
  const { success, error: formError } = await searchParams;

  const [
    profileResponse,
    teachersResponse,
    guardiansResponse,
    authUserResponse,
  ] = await Promise.all([
      supabaseAdmin
        .from("user_profiles")
        .select("id, full_name, role, teacher_id, guardian_id, is_active, created_at")
        .eq("id", id)
        .maybeSingle(),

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

      supabaseAdmin.auth.admin.getUserById(id),
    ]);

  if (profileResponse.error || !profileResponse.data) {
    notFound();
  }

  const profile = profileResponse.data as UserProfile;
  const teachers = (teachersResponse.data ?? []) as Teacher[];
  const guardians = (guardiansResponse.data ?? []) as Guardian[];
  const authUser = authUserResponse.data?.user;

  const role = getSafeRole(profile.role);
  const email = authUser?.email ?? "E-posta bulunamadı";
  const lastSignInAt = authUser?.last_sign_in_at ?? null;

  const teachersError =
    teachersResponse.error ||
    guardiansResponse.error ||
    authUserResponse.error;

  if (teachersError) {
    console.error("[Kullanıcı düzenleme sayfası veri hatası]", {
      teachersError: teachersResponse.error,
      guardiansError: guardiansResponse.error,
      authUserError: authUserResponse.error,
    });
  }

  return (
    <main className="min-h-screen bg-slate-100 p-6 text-slate-900 md:p-10">
      <div className="mx-auto max-w-4xl">
        <header className="mb-8 rounded-3xl bg-white p-6 shadow-sm">
          <Link
            href="/kullanicilar"
            className="text-sm font-semibold text-blue-600 hover:underline"
          >
            ← Kullanıcılara dön
          </Link>

          <p className="mt-5 text-sm font-bold tracking-widest text-violet-600">
            SİSTEM YÖNETİMİ
          </p>

          <h1 className="mt-2 text-3xl font-bold">Kullanıcıyı Düzenle</h1>

          <p className="mt-2 text-slate-500">
            Rol, öğretmen bağlantısı, aktiflik durumu ve şifre ayarlarını
            buradan güncelleyebilirsin.
          </p>
        </header>

        {success === "1" && (
          <div className="mb-6 rounded-xl border border-green-200 bg-green-50 p-4 text-green-800">
            <p className="font-bold">Kullanıcı bilgileri güncellendi.</p>
            <p className="mt-1 text-sm">
              Yeni yetkiler kullanıcının bir sonraki sayfa yenilemesinde aktif
              olur.
            </p>
          </div>
        )}

        {formError && (
          <div className="mb-6 rounded-xl border border-red-200 bg-red-50 p-4 text-red-800">
            <p className="font-bold">Kullanıcı güncellenemedi.</p>
            <p className="mt-1 text-sm">{formError}</p>
          </div>
        )}

        {teachersError && (
          <div className="mb-6 rounded-xl border border-amber-200 bg-amber-50 p-4 text-amber-800">
            <p className="font-bold">
              Bazı kullanıcı bilgileri alınamadı.
            </p>
            <p className="mt-1 text-sm">
              Öğretmen listesi veya son giriş bilgisi eksik görünebilir.
            </p>
          </div>
        )}

        <section className="mb-6 grid gap-5 sm:grid-cols-3">
          <article className="rounded-2xl bg-white p-5 shadow-sm">
            <p className="text-sm font-medium text-slate-500">
              E-posta Adresi
            </p>

            <p className="mt-2 break-words font-bold text-slate-800">
              {email}
            </p>
          </article>

          <article className="rounded-2xl bg-white p-5 shadow-sm">
            <p className="text-sm font-medium text-slate-500">Mevcut Rol</p>

            <p className="mt-2 font-bold text-violet-700">
              {roleLabel(role as AppUserRole)}
            </p>
          </article>

          <article className="rounded-2xl bg-white p-5 shadow-sm">
            <p className="text-sm font-medium text-slate-500">Son Giriş</p>

            <p className="mt-2 font-bold text-slate-800">
              {formatDate(lastSignInAt)}
            </p>
          </article>
        </section>

        <form
          action={updateManagedUser}
          className="rounded-3xl bg-white p-6 shadow-sm md:p-8"
        >
          <input type="hidden" name="userId" value={profile.id} />

          <div className="grid gap-5 md:grid-cols-2">
            <div className="md:col-span-2">
              <label
                htmlFor="fullName"
                className="mb-2 block text-sm font-bold text-slate-700"
              >
                Ad Soyad
              </label>

              <input
                id="fullName"
                name="fullName"
                required
                defaultValue={profile.full_name}
                className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none transition focus:border-violet-500"
              />
            </div>

            <div>
              <label
                htmlFor="role"
                className="mb-2 block text-sm font-bold text-slate-700"
              >
                Rol
              </label>

              <select
                id="role"
                name="role"
                defaultValue={role}
                className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 outline-none transition focus:border-violet-500"
              >
                <option value="teacher">Öğretmen</option>
                <option value="guardian">Veli</option>
                <option value="finance">Kasa Sorumlusu</option>
                <option value="admin">Yönetici</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="teacherId"
                className="mb-2 block text-sm font-bold text-slate-700"
              >
                Bağlı Öğretmen
              </label>

              <select
                id="teacherId"
                name="teacherId"
                defaultValue={profile.teacher_id ?? ""}
                className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 outline-none transition focus:border-violet-500"
              >
                <option value="">Öğretmen değilse boş bırak</option>

                {teachers.map((teacher) => (
                  <option key={teacher.id} value={teacher.id}>
                    {teacher.display_name}
                  </option>
                ))}
              </select>

              <p className="mt-2 text-xs leading-5 text-slate-500">
                Rol “Öğretmen” seçilirse bu alan zorunludur.
              </p>
            </div>

            <div>
              <label
                htmlFor="guardianId"
                className="mb-2 block text-sm font-bold text-slate-700"
              >
                Bağlı Veli
              </label>

              <select
                id="guardianId"
                name="guardianId"
                defaultValue={profile.guardian_id ?? ""}
                className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 outline-none transition focus:border-violet-500"
              >
                <option value="">Veli değilse boş bırak</option>

                {guardians.map((guardian) => {
                  const contact =
                    guardian.email?.trim() || guardian.phone;

                  return (
                    <option key={guardian.id} value={guardian.id}>
                      {guardian.first_name} {guardian.last_name}
                      {contact ? ` · ${contact}` : ""}
                    </option>
                  );
                })}
              </select>

              <p className="mt-2 text-xs leading-5 text-slate-500">
                Rol “Veli” seçilirse bu alan zorunludur.
              </p>
            </div>

            <div className="md:col-span-2">
              <label
                htmlFor="newPassword"
                className="mb-2 block text-sm font-bold text-slate-700"
              >
                Yeni Şifre
              </label>

              <input
                id="newPassword"
                name="newPassword"
                type="password"
                minLength={8}
                autoComplete="new-password"
                placeholder="Şifre değişmeyecekse boş bırak"
                className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none transition focus:border-violet-500"
              />

              <p className="mt-2 text-xs leading-5 text-slate-500">
                Yeni şifre girersen kullanıcının eski şifresi geçersiz olur.
                Şifre en az 8 karakter olmalıdır.
              </p>
            </div>
          </div>

          <div className="mt-6 rounded-2xl bg-violet-50 p-5">
            <label className="flex cursor-pointer items-start gap-3">
              <input
                name="isActive"
                type="checkbox"
                defaultChecked={profile.is_active}
                className="mt-1 h-4 w-4 accent-violet-600"
              />

              <span>
                <span className="block font-bold text-violet-900">
                  Hesap aktif olsun
                </span>

                <span className="mt-1 block text-sm leading-6 text-violet-800">
                  Pasif kullanıcı giriş yapsa bile sistem ekranlarına
                  erişemez.
                </span>
              </span>
            </label>
          </div>

          <div className="mt-8 flex flex-col-reverse gap-3 border-t border-slate-200 pt-6 sm:flex-row sm:justify-end">
            <Link
              href="/kullanicilar"
              className="rounded-xl border border-slate-200 px-5 py-3 text-center font-bold text-slate-700 transition hover:bg-slate-50"
            >
              Vazgeç
            </Link>

            <button
              type="submit"
              className="rounded-xl bg-violet-600 px-5 py-3 font-bold text-white transition hover:bg-violet-700"
            >
              Değişiklikleri Kaydet
            </button>
          </div>
        </form>
      </div>
    </main>
  );
}