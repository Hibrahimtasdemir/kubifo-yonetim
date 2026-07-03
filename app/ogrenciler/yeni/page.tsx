import Link from "next/link";
import { createStudentRegistration } from "./actions";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { requireAnyRole } from "@/lib/auth";

type Course = {
  id: string;
  name: string;
  default_monthly_fee: number;
};
type ClassRoom = {
  id: string;
  name: string;
  meeting_day: string;
  start_time: string;
  end_time: string;
};

type NewStudentPageProps = {
  searchParams: Promise<{
    error?: string;
  }>;
};

function formatEuro(amount: number) {
  return new Intl.NumberFormat("de-DE", {
    style: "currency",
    currency: "EUR",
  }).format(amount);
}

export default async function NewStudentPage({
  searchParams,
}: NewStudentPageProps) {
  await requireAnyRole("admin");

  const { error: formError } = await searchParams;

  const [coursesResponse, classesResponse] = await Promise.all([
  supabaseAdmin
    .from("courses")
    .select("id, name, default_monthly_fee")
    .eq("is_active", true)
    .order("name"),

  supabaseAdmin
    .from("classes")
    .select("id, name, meeting_day, start_time, end_time")
    .eq("is_active", true)
    .order("name"),
]);

const courses = (coursesResponse.data ?? []) as Course[];
const classes = (classesResponse.data ?? []) as ClassRoom[];

const coursesError = coursesResponse.error;
const classesError = classesResponse.error;

  return (
    <main className="min-h-screen bg-slate-100 p-6 text-slate-900 md:p-10">
      <div className="mx-auto max-w-4xl">
        <header className="mb-8 rounded-2xl bg-white p-6 shadow-sm">
          <Link
            href="/ogrenciler"
            className="text-sm font-semibold text-blue-600 hover:underline"
          >
            ← Öğrenci listesine dön
          </Link>

          <p className="mt-5 text-sm font-bold tracking-widest text-blue-600">
            YENİ KAYIT
          </p>

          <h1 className="mt-2 text-3xl font-bold">Yeni Öğrenci Ekle</h1>

          <p className="mt-2 text-slate-500">
            Öğrenci, veli ve kurs bilgilerini girerek yeni kayıt oluştur.
          </p>
        </header>

        {formError && (
          <div className="mb-6 rounded-xl border border-red-200 bg-red-50 p-4 text-red-800">
            <p className="font-bold">Kayıt oluşturulamadı.</p>
            <p className="mt-1 text-sm">{formError}</p>
          </div>
        )}

        {coursesError && (
          <div className="mb-6 rounded-xl border border-red-200 bg-red-50 p-4 text-red-800">
            Kurslar veritabanından alınamadı. Lütfen Supabase bağlantısını
            kontrol et.
          </div>
        )}
        {classesError && (
  <div className="mb-6 rounded-xl border border-red-200 bg-red-50 p-4 text-red-800">
    Sınıflar veritabanından alınamadı. Lütfen Supabase bağlantısını
    kontrol et.
  </div>
)}

        <form
          action={createStudentRegistration}
          className="rounded-2xl bg-white p-6 shadow-sm md:p-8"
        >
          <section>
            <h2 className="text-xl font-bold">Öğrenci Bilgileri</h2>
            <p className="mt-1 text-sm text-slate-500">
              Öğrenciye ait temel kayıt bilgileri.
            </p>

            <div className="mt-6 grid gap-5 md:grid-cols-2">
              <div>
                <label
                  htmlFor="studentFirstName"
                  className="mb-2 block text-sm font-semibold"
                >
                  Ad *
                </label>

                <input
                  id="studentFirstName"
                  name="studentFirstName"
                  type="text"
                  required
                  placeholder="Örn. Ali Sami"
                  className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <label
                  htmlFor="studentLastName"
                  className="mb-2 block text-sm font-semibold"
                >
                  Soyad *
                </label>

                <input
                  id="studentLastName"
                  name="studentLastName"
                  type="text"
                  required
                  placeholder="Örn. Yılmaz"
                  className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <label
                  htmlFor="birthDate"
                  className="mb-2 block text-sm font-semibold"
                >
                  Doğum Tarihi
                </label>

                <input
                  id="birthDate"
                  name="birthDate"
                  type="date"
                  className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <label
                  htmlFor="courseId"
                  className="mb-2 block text-sm font-semibold"
                >
                  Kurs *
                </label>

                <select
                  id="courseId"
                  name="courseId"
                  required
                  defaultValue=""
                  className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-blue-500"
                >
                  <option value="" disabled>
                    Kurs seçiniz
                  </option>

                  {courses.map((course) => (
                    <option key={course.id} value={course.id}>
                      {course.name} — Standart ücret:{" "}
                      {formatEuro(course.default_monthly_fee)}
                    </option>
                  ))}
                </select>
                <div>
  <label
    htmlFor="classId"
    className="mb-2 block text-sm font-semibold"
  >
    Sınıf *
  </label>

  <select
    id="classId"
    name="classId"
    required
    defaultValue=""
    className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-blue-500"
  >
    <option value="" disabled>
      Sınıf seçiniz
    </option>

    {classes.map((classRoom) => (
      <option key={classRoom.id} value={classRoom.id}>
        {classRoom.name} — {classRoom.meeting_day}{" "}
        {classRoom.start_time.slice(0, 5)}–{classRoom.end_time.slice(0, 5)}
      </option>
    ))}
  </select>
</div>
              </div>
            </div>
          </section>

          <div className="my-8 border-t border-slate-200" />

          <section>
            <h2 className="text-xl font-bold">Veli Bilgileri</h2>
            <p className="mt-1 text-sm text-slate-500">
              Aidat ve bilgilendirme için kullanılacak iletişim bilgileri.
            </p>

            <div className="mt-6 grid gap-5 md:grid-cols-2">
              <div>
                <label
                  htmlFor="guardianFirstName"
                  className="mb-2 block text-sm font-semibold"
                >
                  Veli Adı *
                </label>

                <input
                  id="guardianFirstName"
                  name="guardianFirstName"
                  type="text"
                  required
                  placeholder="Örn. Mehmet"
                  className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <label
                  htmlFor="guardianLastName"
                  className="mb-2 block text-sm font-semibold"
                >
                  Veli Soyadı *
                </label>

                <input
                  id="guardianLastName"
                  name="guardianLastName"
                  type="text"
                  required
                  placeholder="Örn. Yılmaz"
                  className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <label
                  htmlFor="guardianPhone"
                  className="mb-2 block text-sm font-semibold"
                >
                  Telefon Numarası *
                </label>

                <input
                  id="guardianPhone"
                  name="guardianPhone"
                  type="tel"
                  required
                  placeholder="Örn. 0151 12345678"
                  className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <label
                  htmlFor="guardianEmail"
                  className="mb-2 block text-sm font-semibold"
                >
                  E-posta
                </label>

                <input
                  id="guardianEmail"
                  name="guardianEmail"
                  type="email"
                  placeholder="ornek@email.de"
                  className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <label
                  htmlFor="monthlyFee"
                  className="mb-2 block text-sm font-semibold"
                >
                  Aylık Aidat (€) *
                </label>

                <input
                  id="monthlyFee"
                  name="monthlyFee"
                  type="number"
                  min="0"
                  step="0.01"
                  required
                  placeholder="Örn. 40"
                  className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-blue-500"
                />
              </div>
            </div>
          </section>

          <div className="my-8 border-t border-slate-200" />

          <section>
            <label
              htmlFor="studentNotes"
              className="mb-2 block text-sm font-semibold"
            >
              Notlar
            </label>

            <textarea
              id="studentNotes"
              name="studentNotes"
              rows={4}
              placeholder="Kayıtla ilgili özel notlar veya açıklamalar..."
              className="w-full resize-none rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-blue-500"
            />
          </section>

          <div className="mt-8 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
            <Link
              href="/ogrenciler"
              className="rounded-xl border border-slate-200 px-5 py-3 text-center font-semibold text-slate-700 hover:bg-slate-50"
            >
              İptal
            </Link>

            <button
              type="submit"
              disabled={courses.length === 0 || classes.length === 0}
              className="rounded-xl bg-blue-600 px-5 py-3 font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-slate-400"
            >
              Kaydı Oluştur
            </button>
          </div>
        </form>
      </div>
    </main>
  );
}