import Link from "next/link";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { requireAnyRole } from "@/lib/auth";

type StudentRow = {
  id: string;
  is_active: boolean;
};

type EnrollmentRow = {
  student_id: string;
  class_id: string | null;
  monthly_fee: number;
  is_active: boolean;
};

type PaymentRow = {
  student_id: string | null;
  payment_type: string;
  payment_method: string;
  status: string;
  amount: number;
  for_month: string | null;
};

type ClassRoom = {
  id: string;
  name: string;
  academic_year: string;
  meeting_day: string;
  start_time: string;
  end_time: string;
  room: string | null;
  is_active: boolean;
};

type Teacher = {
  id: string;
  display_name: string;
  is_active: boolean;
};

type ClassTeacherAssignment = {
  class_id: string;
  teacher_id: string;
  assignment_role: "responsible_tdb" | "quran_teacher";
  is_active: boolean;
};

type ClassFeeSummary = {
  expectedAmount: number;
  paidAmount: number;
  outstandingAmount: number;
  studentCount: number;
  completedCount: number;
  partialCount: number;
  unpaidCount: number;
};

function formatEuro(amount: number) {
  return new Intl.NumberFormat("de-DE", {
    style: "currency",
    currency: "EUR",
  }).format(amount);
}

function formatTeacherList(teachers: string[]) {
  if (teachers.length === 0) {
    return "Henüz atanmamış";
  }

  return teachers.join(", ");
}

function getCurrentMonthStart() {
  const today = new Date();
  const year = today.getFullYear();
  const month = String(today.getMonth() + 1).padStart(2, "0");

  return `${year}-${month}-01`;
}

function formatMonthLabel(dateValue: string) {
  const [year, month] = dateValue.split("-");

  return new Intl.DateTimeFormat("tr-TR", {
    month: "long",
    year: "numeric",
  }).format(new Date(Number(year), Number(month) - 1, 1));
}

function createEmptyClassFeeSummary(): ClassFeeSummary {
  return {
    expectedAmount: 0,
    paidAmount: 0,
    outstandingAmount: 0,
    studentCount: 0,
    completedCount: 0,
    partialCount: 0,
    unpaidCount: 0,
  };
}

export default async function Home() {
  const currentUser = await requireAnyRole("admin", "finance");

  const currentMonth = getCurrentMonthStart();

  const welcomeName =
    currentUser.fullName.trim() ||
    currentUser.email.split("@")[0] ||
    "Kubifo Kullanıcısı";

  const isAdmin = currentUser.role === "admin";

  const [
    studentsResponse,
    enrollmentsResponse,
    paymentsResponse,
    classesResponse,
    teachersResponse,
    assignmentsResponse,
  ] = await Promise.all([
    supabaseAdmin
      .from("students")
      .select("id, is_active")
      .eq("is_active", true),

    supabaseAdmin
      .from("enrollments")
      .select("student_id, class_id, monthly_fee, is_active")
      .eq("is_active", true),

    supabaseAdmin
      .from("payments")
      .select(
        "student_id, payment_type, payment_method, status, amount, for_month"
      )
      .eq("payment_type", "course_fee")
      .eq("status", "posted")
      .eq("for_month", currentMonth),

    supabaseAdmin
      .from("classes")
      .select(
        "id, name, academic_year, meeting_day, start_time, end_time, room, is_active"
      )
      .eq("is_active", true)
      .order("name"),

    supabaseAdmin
      .from("teachers")
      .select("id, display_name, is_active")
      .eq("is_active", true)
      .order("display_name"),

    supabaseAdmin
      .from("class_teacher_assignments")
      .select("class_id, teacher_id, assignment_role, is_active")
      .eq("is_active", true),
  ]);

  const databaseError =
    studentsResponse.error ||
    enrollmentsResponse.error ||
    paymentsResponse.error ||
    classesResponse.error ||
    teachersResponse.error ||
    assignmentsResponse.error;

  if (databaseError) {
    console.error(
      "[Dashboard database error]",
      JSON.stringify(
        {
          studentsError: studentsResponse.error,
          enrollmentsError: enrollmentsResponse.error,
          paymentsError: paymentsResponse.error,
          classesError: classesResponse.error,
          teachersError: teachersResponse.error,
          assignmentsError: assignmentsResponse.error,
        },
        null,
        2
      )
    );
  }

  const students = (studentsResponse.data ?? []) as StudentRow[];

  const enrollments =
    (enrollmentsResponse.data ?? []) as EnrollmentRow[];

  const payments = (paymentsResponse.data ?? []) as PaymentRow[];

  const classes = (classesResponse.data ?? []) as ClassRoom[];

  const teachers = (teachersResponse.data ?? []) as Teacher[];

  const assignments =
    (assignmentsResponse.data ?? []) as ClassTeacherAssignment[];

  const teacherById = new Map(
    teachers.map((teacher) => [teacher.id, teacher.display_name])
  );

  const paymentAmountByStudentId = new Map<string, number>();

  payments.forEach((payment) => {
    if (!payment.student_id) {
      return;
    }

    const previousAmount =
      paymentAmountByStudentId.get(payment.student_id) ?? 0;

    paymentAmountByStudentId.set(
      payment.student_id,
      previousAmount + Number(payment.amount)
    );
  });

  const classIdByStudentId = new Map<string, string | null>();

  const studentCountByClassId = new Map<string, number>();

  const classFeeSummaryById = new Map<string, ClassFeeSummary>();

  let totalExpectedAmount = 0;
  let totalPaidAmount = 0;
  let totalOutstandingAmount = 0;

  let completedPaymentsCount = 0;
  let partialPaymentsCount = 0;
  let unpaidPaymentsCount = 0;

  enrollments.forEach((enrollment) => {
    const monthlyFee = Number(enrollment.monthly_fee);
    const paidAmount =
      paymentAmountByStudentId.get(enrollment.student_id) ?? 0;

    const outstandingAmount = Math.max(monthlyFee - paidAmount, 0);

    classIdByStudentId.set(enrollment.student_id, enrollment.class_id);

    totalExpectedAmount += monthlyFee;
    totalPaidAmount += paidAmount;
    totalOutstandingAmount += outstandingAmount;

    const paymentCompleted = paidAmount >= monthlyFee;
    const paymentPartial = paidAmount > 0 && paidAmount < monthlyFee;

    if (paymentCompleted) {
      completedPaymentsCount += 1;
    } else if (paymentPartial) {
      partialPaymentsCount += 1;
    } else {
      unpaidPaymentsCount += 1;
    }

    if (!enrollment.class_id) {
      return;
    }

    const currentSummary =
      classFeeSummaryById.get(enrollment.class_id) ??
      createEmptyClassFeeSummary();

    currentSummary.expectedAmount += monthlyFee;
    currentSummary.paidAmount += paidAmount;
    currentSummary.outstandingAmount += outstandingAmount;
    currentSummary.studentCount += 1;

    if (paymentCompleted) {
      currentSummary.completedCount += 1;
    } else if (paymentPartial) {
      currentSummary.partialCount += 1;
    } else {
      currentSummary.unpaidCount += 1;
    }

    classFeeSummaryById.set(enrollment.class_id, currentSummary);

    const currentStudentCount =
      studentCountByClassId.get(enrollment.class_id) ?? 0;

    studentCountByClassId.set(
      enrollment.class_id,
      currentStudentCount + 1
    );
  });

  const teacherInfoByClassId = new Map<
    string,
    {
      responsibleTeachers: string[];
      quranTeachers: string[];
    }
  >();

  assignments.forEach((assignment) => {
    const teacherName = teacherById.get(assignment.teacher_id);

    if (!teacherName) {
      return;
    }

    const currentInfo = teacherInfoByClassId.get(
      assignment.class_id
    ) ?? {
      responsibleTeachers: [],
      quranTeachers: [],
    };

    if (assignment.assignment_role === "responsible_tdb") {
      currentInfo.responsibleTeachers.push(teacherName);
    }

    if (assignment.assignment_role === "quran_teacher") {
      currentInfo.quranTeachers.push(teacherName);
    }

    teacherInfoByClassId.set(assignment.class_id, currentInfo);
  });

  const studentsWithoutClass = students.filter((student) => {
    const classId = classIdByStudentId.get(student.id);

    return !classId;
  }).length;

  const summaryCards = [
  {
    title: "Aktif Öğrenci",
    value: students.length.toString(),
    description: "Sistemde kayıtlı aktif öğrenciler",
  },
  {
    title: "Aktif Sınıf",
    value: classes.length.toString(),
    description: "Cumartesi günü devam eden sınıflar",
  },
  ...(isAdmin
    ? [
        {
          title: "Aktif Öğretmen",
          value: teachers.length.toString(),
          description: "Sınıflarda görev alan öğretmenler",
        },
      ]
    : []),
  {
    title: "Planlanan Aylık Aidat",
    value: formatEuro(totalExpectedAmount),
    description: "Aktif öğrenci kayıtlarındaki toplam aidat",
  },
];

  return (
    <main className="min-h-screen bg-slate-100 p-6 text-slate-900 md:p-10">
      <div className="mx-auto max-w-7xl">
        <header className="mb-8 flex flex-col gap-5 rounded-2xl bg-white p-6 shadow-sm md:flex-row md:items-center md:justify-between">
          <div>
            <p className="text-sm font-bold tracking-widest text-blue-600">
              KUBIFO YÖNETİM SİSTEMİ
            </p>

            <h1 className="mt-2 text-3xl font-bold">
  Hoş geldin, {welcomeName} 👋
</h1>

            <p className="mt-2 text-slate-500">
              Öğrenciler, sınıflar, öğretmenler ve ödemeler için genel bakış.
            </p>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row">
            <Link
  href="/siniflar"
  className="rounded-xl border border-violet-200 bg-violet-50 px-5 py-3 text-center font-semibold text-violet-700 transition hover:bg-violet-100"
>
  Sınıfları Gör
</Link>

<Link
  href="/ogrenciler"
  className="rounded-xl border border-slate-200 px-5 py-3 text-center font-semibold text-slate-700 transition hover:bg-slate-50"
>
  Öğrencileri Gör
</Link>

{isAdmin && (
  <Link
    href="/ogretmenler"
    className="rounded-xl border border-emerald-200 bg-emerald-50 px-5 py-3 text-center font-semibold text-emerald-700 transition hover:bg-emerald-100"
  >
    Öğretmenleri Gör
  </Link>
)}

<Link
  href="/ogrenciler/yeni"
  className="rounded-xl bg-blue-600 px-5 py-3 text-center font-semibold text-white transition hover:bg-blue-700"
>
  + Yeni Öğrenci
</Link>
          </div>
        </header>

        {databaseError && (
          <div className="mb-6 rounded-xl border border-red-200 bg-red-50 p-4 text-red-800">
            <p className="font-bold">Dashboard verileri alınamadı.</p>

            <p className="mt-1 text-sm">
              VS Code terminalindeki hata mesajını kontrol et.
            </p>
          </div>
        )}

        <section className="mb-8 grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
          {summaryCards.map((card) => (
            <article
              key={card.title}
              className="rounded-2xl bg-white p-5 shadow-sm"
            >
              <p className="text-sm font-medium text-slate-500">
                {card.title}
              </p>

              <p className="mt-3 text-3xl font-bold text-slate-900">
                {card.value}
              </p>

              <p className="mt-2 text-sm text-slate-400">
                {card.description}
              </p>
            </article>
          ))}
        </section>

        <section className="mb-8">
          <div className="mb-4">
            <p className="text-sm font-bold tracking-widest text-blue-600">
              AİDAT DURUMU
            </p>

            <h2 className="mt-1 text-2xl font-bold">
              {formatMonthLabel(currentMonth)} Özeti
            </h2>

            <p className="mt-2 text-sm text-slate-500">
              Yalnızca “Kurs Aidatı” türünde ve iptal edilmemiş ödemeler
              hesaplanır.
            </p>
          </div>

          <div className="grid gap-5 md:grid-cols-3">
            <article className="rounded-2xl bg-white p-5 shadow-sm">
              <p className="text-sm font-medium text-slate-500">
                Bu Ay Kaydedilen Aidat
              </p>

              <p className="mt-3 text-3xl font-bold text-green-700">
                {formatEuro(totalPaidAmount)}
              </p>

              <p className="mt-2 text-sm text-slate-400">
                {completedPaymentsCount} öğrencinin aidatı tamamlandı.
              </p>
            </article>

            <article className="rounded-2xl bg-white p-5 shadow-sm">
              <p className="text-sm font-medium text-slate-500">
                Açık Aidat
              </p>

              <p className="mt-3 text-3xl font-bold text-red-700">
                {formatEuro(totalOutstandingAmount)}
              </p>

              <p className="mt-2 text-sm text-slate-400">
                {unpaidPaymentsCount} öğrenci hiç ödeme yapmadı.
              </p>
            </article>

            <article className="rounded-2xl bg-white p-5 shadow-sm">
              <p className="text-sm font-medium text-slate-500">
                Kısmi Ödeme
              </p>

              <p className="mt-3 text-3xl font-bold text-amber-700">
                {partialPaymentsCount}
              </p>

              <p className="mt-2 text-sm text-slate-400">
                Öğrencinin ödediği tutar aidatın altında kaldı.
              </p>
            </article>
          </div>
        </section>

        {studentsWithoutClass > 0 && (
          <section className="mb-8 rounded-2xl border border-amber-200 bg-amber-50 p-5">
            <p className="font-bold text-amber-800">
              {studentsWithoutClass} öğrenci henüz bir sınıfa atanmamış.
            </p>

            <p className="mt-1 text-sm text-amber-700">
              Bu öğrencileri “Detay → Düzenle” ekranından uygun sınıfa
              bağlayabilirsin.
            </p>

            <Link
              href="/ogrenciler"
              className="mt-3 inline-block font-semibold text-amber-800 underline"
            >
              Öğrenci listesine git
            </Link>
          </section>
        )}

        <section className="rounded-2xl bg-white p-6 shadow-sm">
          <div className="mb-6">
            <p className="text-sm font-bold tracking-widest text-blue-600">
              SINIFLAR
            </p>

            <h2 className="mt-1 text-2xl font-bold">
              Sınıfa Göre Genel Bakış
            </h2>

            <p className="mt-2 text-sm text-slate-500">
              Bir sınıfa tıklayarak o sınıftaki öğrencileri filtrelenmiş
              şekilde görebilirsin.
            </p>
          </div>

          <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
            {classes.map((classRoom) => {
              const teacherInfo = teacherInfoByClassId.get(
                classRoom.id
              ) ?? {
                responsibleTeachers: [],
                quranTeachers: [],
              };

              const feeSummary =
                classFeeSummaryById.get(classRoom.id) ??
                createEmptyClassFeeSummary();

              const responsibleTeachers = Array.from(
                new Set(teacherInfo.responsibleTeachers)
              );

              const quranTeachers = Array.from(
                new Set(teacherInfo.quranTeachers)
              );

              return (
                <Link
                  key={classRoom.id}
                  href={`/ogrenciler?classId=${classRoom.id}`}
                  className="group rounded-2xl border border-slate-200 p-5 transition hover:-translate-y-1 hover:border-blue-300 hover:bg-blue-50 hover:shadow-md"
                >
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <p className="text-xs font-bold tracking-widest text-violet-600">
                        {classRoom.academic_year}
                      </p>

                      <h3 className="mt-2 text-xl font-bold">
                        {classRoom.name}
                      </h3>
                    </div>

                    <span className="rounded-full bg-blue-100 px-3 py-1 text-sm font-bold text-blue-700">
                      {feeSummary.studentCount} öğrenci
                    </span>
                  </div>

                  <div className="mt-5 space-y-4 text-sm">
                    <div>
                      <p className="text-slate-500">Ders Zamanı</p>

                      <p className="mt-1 font-semibold">
                        {classRoom.meeting_day}{" "}
                        {classRoom.start_time.slice(0, 5)}–
                        {classRoom.end_time.slice(0, 5)}
                      </p>
                    </div>

                    <div>
                      <p className="text-slate-500">
                        Sorumlu / Temel Dini Bilgiler
                      </p>

                      <p className="mt-1 font-semibold">
                        {formatTeacherList(responsibleTeachers)}
                      </p>
                    </div>

                    <div>
                      <p className="text-slate-500">Kur’an Öğretmeni</p>

                      <p className="mt-1 font-semibold">
                        {formatTeacherList(quranTeachers)}
                      </p>
                    </div>

                    <div className="rounded-xl bg-slate-50 p-4">
                      <p className="text-xs font-bold tracking-widest text-slate-500">
                        {formatMonthLabel(currentMonth).toUpperCase()} AİDAT
                        DURUMU
                      </p>

                      <div className="mt-3 grid grid-cols-2 gap-3">
                        <div>
                          <p className="text-xs text-slate-500">Beklenen</p>
                          <p className="mt-1 font-bold">
                            {formatEuro(feeSummary.expectedAmount)}
                          </p>
                        </div>

                        <div>
                          <p className="text-xs text-slate-500">Açık</p>
                          <p className="mt-1 font-bold text-red-600">
                            {formatEuro(feeSummary.outstandingAmount)}
                          </p>
                        </div>
                      </div>

                      <p className="mt-3 text-xs text-slate-600">
                        Tamamlandı: {feeSummary.completedCount} · Kısmi:{" "}
                        {feeSummary.partialCount} · Açık:{" "}
                        {feeSummary.unpaidCount}
                      </p>
                    </div>

                    {classRoom.room && (
                      <div>
                        <p className="text-slate-500">Derslik</p>

                        <p className="mt-1 font-semibold">
                          {classRoom.room}
                        </p>
                      </div>
                    )}
                  </div>

                  <p className="mt-6 font-semibold text-blue-600 group-hover:underline">
                    Öğrencileri görüntüle →
                  </p>
                </Link>
              );
            })}
          </div>
        </section>

        <section className="mt-8 rounded-2xl border border-blue-100 bg-blue-50 p-5">
          <p className="font-bold text-blue-900">Hesaplama mantığı</p>

          <p className="mt-1 text-sm leading-6 text-blue-800">
            Açık aidat, aktif öğrencinin aylık aidat tutarı ile seçili ay için
            kaydedilmiş kurs aidatı ödemesi arasındaki farktır. İptal edilmiş
            ödemeler bu hesaba dahil edilmez.
          </p>
        </section>
      </div>
    </main>
  );
}