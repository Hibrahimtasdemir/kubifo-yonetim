import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAnyRole } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { updateStudentRegistration } from "./actions";

type Student = {
  id: string;
  first_name: string;
  last_name: string;
  birth_date: string | null;
  notes: string | null;
};

type Enrollment = {
  id: string;
  course_id: string;
  class_id: string | null;
  monthly_fee: number;
};

type GuardianLink = {
  guardian_id: string;
  guardians: {
    first_name: string;
    last_name: string;
    phone: string;
    email: string | null;
  } | null;
};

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

type EditStudentPageProps = {
  params: Promise<{
    id: string;
  }>;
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

export default async function EditStudentPage({
  params,
  searchParams,
}: EditStudentPageProps) {
  await requireAnyRole("admin");

  const { id } = await params;
  const { error: formError } = await searchParams;

  const [
  studentResponse,
  enrollmentResponse,
  guardianResponse,
  coursesResponse,
  classesResponse,
] = await Promise.all([
    supabaseAdmin
      .from("students")
      .select("id, first_name, last_name, birth_date, notes")
      .eq("id", id)
      .maybeSingle(),

    supabaseAdmin
      .from("enrollments")
      .select("id, course_id, class_id, monthly_fee")
      .eq("student_id", id)
      .eq("is_active", true)
      .order("start_date", { ascending: false })
      .limit(1)
      .maybeSingle(),

    supabaseAdmin
      .from("student_guardians")
      .select(
        "guardian_id, guardians(first_name, last_name, phone, email)"
      )
      .eq("student_id", id)
      .eq("is_primary", true)
      .maybeSingle(),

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

  if (
  studentResponse.error ||
  !studentResponse.data ||
  enrollmentResponse.error ||
  !enrollmentResponse.data ||
  guardianResponse.error ||
  !guardianResponse.data
) {
  console.log(
    "[Edit page query result]",
    JSON.stringify(
      {
        studentError: studentResponse.error,
        studentData: studentResponse.data,
        enrollmentError: enrollmentResponse.error,
        enrollmentData: enrollmentResponse.data,
        guardianError: guardianResponse.error,
        guardianData: guardianResponse.data,
      },
      null,
      2
    )
  );

  return (
    <main className="min-h-screen bg-slate-100 p-6 text-slate-900 md:p-10">
      <div className="mx-auto max-w-3xl rounded-2xl bg-white p-8 shadow-sm">
        <h1 className="text-2xl font-bold text-red-700">
          Düzenleme verisi alınamadı
        </h1>

        <p className="mt-3 text-slate-600">
          Hangi kaydın eksik olduğunu görmek için VS Code Terminal bölümünü
          kontrol et.
        </p>

        <Link
          href={`/ogrenciler/${id}`}
          className="mt-6 inline-block font-semibold text-blue-600 hover:underline"
        >
          ← Öğrenci detayına dön
        </Link>
      </div>
    </main>
  );
}

  const student = studentResponse.data as Student;

  const enrollment =
    enrollmentResponse.data as unknown as Enrollment;

  const guardianLink =
    guardianResponse.data as unknown as GuardianLink;

  const guardian = guardianLink.guardians;

  if (!guardian) {
    notFound();
  }

  const courses = (coursesResponse.data ?? []) as Course[];
  const classes = (classesResponse.data ?? []) as ClassRoom[];

  return (
    <main className="min-h-screen bg-slate-100 p-6 text-slate-900 md:p-10">
      <div className="mx-auto max-w-4xl">
        <header className="mb-8 rounded-2xl bg-white p-6 shadow-sm">
          <Link
            href={`/ogrenciler/${student.id}`}
            className="text-sm font-semibold text-blue-600 hover:underline"
          >
            ← Öğrenci detayına dön
          </Link>

          <p className="mt-5 text-sm font-bold tracking-widest text-blue-600">
            KAYIT DÜZENLEME
          </p>

          <h1 className="mt-2 text-3xl font-bold">
            {student.first_name} {student.last_name}
          </h1>

          <p className="mt-2 text-slate-500">
            Öğrenci, veli, kurs ve aylık aidat bilgilerini güncelle.
          </p>
        </header>

        {formError && (
          <div className="mb-6 rounded-xl border border-red-200 bg-red-50 p-4 text-red-800">
            <p className="font-bold">Güncelleme yapılamadı.</p>
            <p className="mt-1 text-sm">{formError}</p>
          </div>
        )}

        <form
          action={updateStudentRegistration}
          className="rounded-2xl bg-white p-6 shadow-sm md:p-8"
        >
          <input type="hidden" name="studentId" value={student.id} />
          <input
            type="hidden"
            name="guardianId"
            value={guardianLink.guardian_id}
          />
          <input
            type="hidden"
            name="enrollmentId"
            value={enrollment.id}
          />

          <section>
            <h2 className="text-xl font-bold">Öğrenci Bilgileri</h2>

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
                  defaultValue={student.first_name}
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
                  required
                  defaultValue={student.last_name}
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
                  defaultValue={student.birth_date ?? ""}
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
                  defaultValue={enrollment.course_id}
                  className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-blue-500"
                >
                  {courses.map((course) => (
                    <option key={course.id} value={course.id}>
                      {course.name} — Standart ücret:{" "}
                      {formatEuro(course.default_monthly_fee)}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </section>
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
    defaultValue={enrollment.class_id ?? ""}
    className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-blue-500"
  >
    <option value="" disabled>
      Sınıf seçiniz
    </option>

    {classes.map((classRoom) => (
      <option key={classRoom.id} value={classRoom.id}>
        {classRoom.name} — {classRoom.meeting_day}{" "}
        {classRoom.start_time.slice(0, 5)}–
        {classRoom.end_time.slice(0, 5)}
      </option>
    ))}
  </select>
</div>
          <div className="my-8 border-t border-slate-200" />

          <section>
            <h2 className="text-xl font-bold">Veli Bilgileri</h2>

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
                  defaultValue={guardian.first_name}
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
                  required
                  defaultValue={guardian.last_name}
                  className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <label
                  htmlFor="guardianPhone"
                  className="mb-2 block text-sm font-semibold"
                >
                  Telefon *
                </label>

                <input
                  id="guardianPhone"
                  name="guardianPhone"
                  type="tel"
                  required
                  defaultValue={guardian.phone}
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
                  defaultValue={guardian.email ?? ""}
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
                  defaultValue={enrollment.monthly_fee}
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
              defaultValue={student.notes ?? ""}
              className="w-full resize-none rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-blue-500"
            />
          </section>

          <div className="mt-8 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
            <Link
              href={`/ogrenciler/${student.id}`}
              className="rounded-xl border border-slate-200 px-5 py-3 text-center font-semibold text-slate-700 hover:bg-slate-50"
            >
              İptal
            </Link>

            <button
              type="submit"
              className="rounded-xl bg-blue-600 px-5 py-3 font-semibold text-white transition hover:bg-blue-700"
            >
              Değişiklikleri Kaydet
            </button>
          </div>
        </form>
      </div>
    </main>
  );
}