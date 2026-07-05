import Link from "next/link";
import { requireAnyRole } from "@/lib/auth";
import { createStudentRegistration } from "./actions";
import { supabaseAdmin } from "@/lib/supabase/admin";

type Course = {
  id: string;
  name: string;
  default_monthly_fee: number | null;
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

function formatEuro(amount: number | null) {
  if (amount === null) {
    return "—";
  }

  return new Intl.NumberFormat("de-DE", {
    style: "currency",
    currency: "EUR",
  }).format(Number(amount));
}

function getToday() {
  return new Date().toISOString().slice(0, 10);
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

  const coursesError = coursesResponse.error;
  const classesError = classesResponse.error;

  if (coursesError || classesError) {
    console.error("[Yeni öğrenci formu veri hatası]", {
      coursesError,
      classesError,
    });
  }

  const courses = (coursesResponse.data ?? []) as Course[];
  const classes = (classesResponse.data ?? []) as ClassRoom[];
  const today = getToday();

  return (
    <main className="min-h-screen bg-slate-100 p-6 text-slate-900 md:p-10">
      <div className="mx-auto max-w-5xl">
        <header className="mb-8 rounded-3xl bg-white p-6 shadow-sm">
          <Link
            href="/ogrenciler"
            className="text-sm font-semibold text-blue-600 hover:underline"
          >
            ← Öğrenci listesine dön
          </Link>

          <p className="mt-5 text-sm font-bold tracking-widest text-violet-600">
            KAYIT YÖNETİMİ
          </p>

          <h1 className="mt-2 text-3xl font-bold">
            Yeni Öğrenci Kaydı
          </h1>

          <p className="mt-2 max-w-3xl text-slate-500">
            Öğrenci, veli, okul, kurs ve ücret bilgilerini tek formdan
            kaydedebilirsin. Banka bilgileri sistemde saklanmaz; sadece
            yazdırılabilir kayıt formunda boş alan olarak yer alır.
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
          className="rounded-3xl bg-white p-6 shadow-sm md:p-8"
        >
          <section>
            <div>
              <p className="text-sm font-bold tracking-widest text-violet-600">
                01 · ÖĞRENCİ BİLGİLERİ
              </p>

              <h2 className="mt-2 text-2xl font-bold">
                Kişisel ve okul bilgileri
              </h2>
            </div>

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
                  required
                  placeholder="Örn. Ali Sami"
                  className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none transition focus:border-violet-500"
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
                  required
                  placeholder="Örn. Yılmaz"
                  className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none transition focus:border-violet-500"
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
                  className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none transition focus:border-violet-500"
                />
              </div>

              <div>
                <label
                  htmlFor="schoolName"
                  className="mb-2 block text-sm font-semibold"
                >
                  Okul
                </label>

                <input
                  id="schoolName"
                  name="schoolName"
                  placeholder="Örn. Gesamtschule Hennef"
                  className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none transition focus:border-violet-500"
                />
              </div>

              <div>
                <label
                  htmlFor="schoolGrade"
                  className="mb-2 block text-sm font-semibold"
                >
                  Okuldaki Sınıfı
                </label>

                <input
                  id="schoolGrade"
                  name="schoolGrade"
                  placeholder="Örn. 5. Klasse"
                  className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none transition focus:border-violet-500"
                />
              </div>

              <div>
                <label
                  htmlFor="registrationDate"
                  className="mb-2 block text-sm font-semibold"
                >
                  Kayıt Tarihi *
                </label>

                <input
                  id="registrationDate"
                  name="registrationDate"
                  type="date"
                  required
                  defaultValue={today}
                  className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none transition focus:border-violet-500"
                />
              </div>
            </div>
          </section>

          <div className="my-9 border-t border-slate-200" />

          <section>
            <div>
              <p className="text-sm font-bold tracking-widest text-blue-600">
                02 · VELİ BİLGİLERİ
              </p>

              <h2 className="mt-2 text-2xl font-bold">
                İletişim ve adres bilgileri
              </h2>
            </div>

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
                  required
                  placeholder="Örn. Mehmet"
                  className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none transition focus:border-blue-500"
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
                  required
                  placeholder="Örn. Yılmaz"
                  className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none transition focus:border-blue-500"
                />
              </div>

              <div className="md:col-span-2">
                <label
                  htmlFor="guardianStreetAddress"
                  className="mb-2 block text-sm font-semibold"
                >
                  Adres *
                </label>

                <input
                  id="guardianStreetAddress"
                  name="guardianStreetAddress"
                  required
                  placeholder="Örn. Musterstraße 12"
                  className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none transition focus:border-blue-500"
                />
              </div>

              <div>
                <label
                  htmlFor="guardianPostalCode"
                  className="mb-2 block text-sm font-semibold"
                >
                  Posta Kodu *
                </label>

                <input
                  id="guardianPostalCode"
                  name="guardianPostalCode"
                  required
                  placeholder="Örn. 53721"
                  className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none transition focus:border-blue-500"
                />
              </div>

              <div>
                <label
                  htmlFor="guardianCity"
                  className="mb-2 block text-sm font-semibold"
                >
                  Şehir *
                </label>

                <input
                  id="guardianCity"
                  name="guardianCity"
                  required
                  placeholder="Örn. Siegburg"
                  className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none transition focus:border-blue-500"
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
                  className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none transition focus:border-blue-500"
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
                  className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none transition focus:border-blue-500"
                />
              </div>
            </div>
          </section>

          <div className="my-9 border-t border-slate-200" />

          <section>
            <div>
              <p className="text-sm font-bold tracking-widest text-emerald-600">
                03 · EĞİTİM BİLGİLERİ
              </p>

              <h2 className="mt-2 text-2xl font-bold">
                Kubifo sınıfı ve kurs tercihleri
              </h2>

              <p className="mt-2 text-sm text-slate-500">
                İlk kurs zorunludur ve öğrencinin ana kurs kaydı olarak
                kullanılır. Diğer üç kurs isteğe bağlıdır.
              </p>
            </div>

            <div className="mt-6 grid gap-5 md:grid-cols-2">
              <div>
                <label
                  htmlFor="classId"
                  className="mb-2 block text-sm font-semibold"
                >
                  Kubifo Sınıfı *
                </label>

                <select
                  id="classId"
                  name="classId"
                  required
                  defaultValue=""
                  className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 outline-none transition focus:border-emerald-500"
                >
                  <option value="" disabled>
                    Sınıf seçiniz
                  </option>

                  {classes.map((classRoom) => (
                    <option key={classRoom.id} value={classRoom.id}>
                      {classRoom.name} · {classRoom.meeting_day}{" "}
                      {classRoom.start_time.slice(0, 5)}–
                      {classRoom.end_time.slice(0, 5)}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="courseId1"
                  className="mb-2 block text-sm font-semibold"
                >
                  1. Kurs *
                </label>

                <select
                  id="courseId1"
                  name="courseId1"
                  required
                  defaultValue=""
                  className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 outline-none transition focus:border-emerald-500"
                >
                  <option value="" disabled>
                    Ana kursu seçiniz
                  </option>

                  {courses.map((course) => (
                    <option key={course.id} value={course.id}>
                      {course.name} · Standart ücret:{" "}
                      {formatEuro(course.default_monthly_fee)}
                    </option>
                  ))}
                </select>
              </div>

              {[2, 3, 4].map((position) => (
                <div key={position}>
                  <label
                    htmlFor={`courseId${position}`}
                    className="mb-2 block text-sm font-semibold"
                  >
                    {position}. Kurs
                  </label>

                  <select
                    id={`courseId${position}`}
                    name={`courseId${position}`}
                    defaultValue=""
                    className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 outline-none transition focus:border-emerald-500"
                  >
                    <option value="">Ek kurs yok</option>

                    {courses.map((course) => (
                      <option key={course.id} value={course.id}>
                        {course.name}
                      </option>
                    ))}
                  </select>
                </div>
              ))}
            </div>
          </section>

          <div className="my-9 border-t border-slate-200" />

          <section>
            <div>
              <p className="text-sm font-bold tracking-widest text-amber-600">
                04 · ÜCRET VE ONAY
              </p>

              <h2 className="mt-2 text-2xl font-bold">
                Aidat, kayıt ve materyal bilgileri
              </h2>
            </div>

            <div className="mt-6 grid gap-5 md:grid-cols-3">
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
                  className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none transition focus:border-amber-500"
                />
              </div>

              <div>
                <label
                  htmlFor="registrationFee"
                  className="mb-2 block text-sm font-semibold"
                >
                  Kayıt Ücreti (€)
                </label>

                <input
                  id="registrationFee"
                  name="registrationFee"
                  type="number"
                  min="0"
                  step="0.01"
                  defaultValue="0"
                  className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none transition focus:border-amber-500"
                />
              </div>

              <div>
                <label
                  htmlFor="annualMaterialFee"
                  className="mb-2 block text-sm font-semibold"
                >
                  Yıllık Materyal Ücreti (€)
                </label>

                <input
                  id="annualMaterialFee"
                  name="annualMaterialFee"
                  type="number"
                  min="0"
                  step="0.01"
                  defaultValue="20"
                  className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none transition focus:border-amber-500"
                />
              </div>
            </div>

            <div className="mt-6 rounded-2xl bg-slate-50 p-5">
              <label className="flex cursor-pointer items-start gap-3">
                <input
                  id="gdprConsent"
                  name="gdprConsent"
                  type="checkbox"
                  required
                  className="mt-1 h-4 w-4 accent-violet-600"
                />

                <span>
                  <span className="font-bold text-slate-800">
                    Veri koruma bilgilendirmesini onaylıyorum. *
                  </span>

                  <span className="mt-1 block text-sm leading-6 text-slate-600">
                    Öğrenci ve veli bilgileri yalnızca dernek faaliyetleri,
                    kurs organizasyonu, iletişim ve üyelik süreçleri için
                    işlenir. Yazdırılabilir formda SEPA/Lastschrift alanları
                    yer alır; IBAN ve BIC bilgileri bu uygulamada saklanmaz.
                  </span>
                </span>
              </label>
            </div>
          </section>

          <div className="my-9 border-t border-slate-200" />

          <section>
            <label
              htmlFor="studentNotes"
              className="mb-2 block text-sm font-semibold"
            >
              Dahili Not
            </label>

            <textarea
              id="studentNotes"
              name="studentNotes"
              rows={4}
              placeholder="Örn. özel bilgilendirme, sınıf notu veya kayıt açıklaması"
              className="w-full resize-y rounded-xl border border-slate-200 px-4 py-3 outline-none transition focus:border-violet-500"
            />
          </section>

          <div className="mt-8 flex flex-col-reverse gap-3 border-t border-slate-200 pt-6 sm:flex-row sm:justify-end">
            <Link
              href="/ogrenciler"
              className="rounded-xl border border-slate-200 px-5 py-3 text-center font-bold text-slate-700 transition hover:bg-slate-50"
            >
              Vazgeç
            </Link>

            <button
              type="submit"
              className="rounded-xl bg-violet-600 px-5 py-3 font-bold text-white transition hover:bg-violet-700"
            >
              Kaydı Oluştur
            </button>
          </div>
        </form>
      </div>
    </main>
  );
}