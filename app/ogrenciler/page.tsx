import Link from "next/link";

const students = [
  {
    id: 1,
    name: "Ali Yılmaz",
    parent: "Mehmet Yılmaz",
    course: "Kur’an Kursu 8–9 Yaş",
    paymentStatus: "Ödendi",
    monthlyFee: "40 €",
  },
  {
    id: 2,
    name: "Zeynep Demir",
    parent: "Ayşe Demir",
    course: "Kur’an Kursu 6–7 Yaş",
    paymentStatus: "Ödendi",
    monthlyFee: "40 €",
  },
  {
    id: 3,
    name: "Yusuf Kaya",
    parent: "Ahmet Kaya",
    course: "Temel Dini Bilgiler",
    paymentStatus: "Açık",
    monthlyFee: "35 €",
  },
  {
    id: 4,
    name: "Elif Şahin",
    parent: "Fatma Şahin",
    course: "Kur’an Kursu 10–11 Yaş",
    paymentStatus: "Açık",
    monthlyFee: "40 €",
  },
];

export default function StudentsPage() {
  return (
    <main className="min-h-screen bg-slate-100 p-6 text-slate-900 md:p-10">
      <div className="mx-auto max-w-7xl">
        <header className="mb-8 flex flex-col gap-5 rounded-2xl bg-white p-6 shadow-sm md:flex-row md:items-center md:justify-between">
          <div>
            <Link
              href="/"
              className="text-sm font-semibold text-blue-600 hover:underline"
            >
              ← Dashboard’a dön
            </Link>

            <p className="mt-5 text-sm font-bold tracking-widest text-blue-600">
              ÖĞRENCİ YÖNETİMİ
            </p>

            <h1 className="mt-2 text-3xl font-bold">Öğrenciler</h1>

            <p className="mt-2 text-slate-500">
              Kayıtlı öğrencileri, velileri, kursları ve aidat durumlarını
              buradan takip edeceğiz.
            </p>
          </div>

          <Link
  href="/ogrenciler/yeni"
  className="rounded-xl bg-blue-600 px-5 py-3 font-semibold text-white transition hover:bg-blue-700"
>
  + Yeni Öğrenci Ekle
</Link>
        </header>

        <section className="rounded-2xl bg-white p-6 shadow-sm">
          <div className="mb-6 flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            <div>
              <h2 className="text-2xl font-bold">Kayıtlı Öğrenciler</h2>
              <p className="mt-1 text-sm text-slate-500">
                Toplam {students.length} öğrenci gösteriliyor.
              </p>
            </div>

            <input
              type="text"
              placeholder="Öğrenci veya veli ara..."
              className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none placeholder:text-slate-400 focus:border-blue-500 md:w-72"
            />
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[850px] border-collapse text-left">
              <thead>
                <tr className="border-b border-slate-200 text-sm text-slate-500">
                  <th className="pb-3 font-semibold">Öğrenci</th>
                  <th className="pb-3 font-semibold">Veli</th>
                  <th className="pb-3 font-semibold">Kurs</th>
                  <th className="pb-3 font-semibold">Aylık Aidat</th>
                  <th className="pb-3 font-semibold">Ödeme Durumu</th>
                  <th className="pb-3 font-semibold">İşlem</th>
                </tr>
              </thead>

              <tbody>
                {students.map((student) => (
                  <tr
                    key={student.id}
                    className="border-b border-slate-100 last:border-0"
                  >
                    <td className="py-4 font-semibold">{student.name}</td>
                    <td className="py-4 text-slate-600">{student.parent}</td>
                    <td className="py-4 text-slate-600">{student.course}</td>
                    <td className="py-4 font-bold">{student.monthlyFee}</td>
                    <td className="py-4">
                      <span
                        className={`rounded-full px-3 py-1 text-xs font-bold ${
                          student.paymentStatus === "Ödendi"
                            ? "bg-green-100 text-green-700"
                            : "bg-red-100 text-red-700"
                        }`}
                      >
                        {student.paymentStatus}
                      </span>
                    </td>
                    <td className="py-4">
                      <button className="font-semibold text-blue-600 hover:underline">
                        Detay
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </main>
  );
}