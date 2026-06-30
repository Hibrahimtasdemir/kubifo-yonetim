import Link from "next/link";

const summaryCards = [
  {
    title: "Aktif Öğrenci",
    value: "86",
    description: "Bu dönem kayıtlı öğrenciler",
  },
  {
    title: "Bu Ay Alınan Aidat",
    value: "2.340 €",
    description: "Banka ve elden ödemeler",
  },
  {
    title: "Açık Aidat",
    value: "1.125 €",
    description: "Henüz ödenmemiş aidatlar",
  },
  {
    title: "Kontrol Bekleyen Ödeme",
    value: "7",
    description: "Banka hareketi eşleştirmesi gerekli",
  },
];

const recentPayments = [
  {
    person: "Mehmet Yılmaz",
    type: "Kurs Aidatı",
    method: "Banka",
    amount: "40 €",
    status: "Eşleştirildi",
  },
  {
    person: "Ayşe Demir",
    type: "Kurs Aidatı",
    method: "Elden",
    amount: "40 €",
    status: "Makbuz oluşturuldu",
  },
  {
    person: "Ahmet Kaya",
    type: "Mitgliedschaft",
    method: "Banka",
    amount: "120 €",
    status: "Eşleştirildi",
  },
  {
    person: "Hayırsever Bağışçı",
    type: "Spende",
    method: "Banka",
    amount: "250 €",
    status: "Kontrol bekliyor",
  },
];

export default function Home() {
  return (
    <main className="min-h-screen bg-slate-100 p-6 text-slate-900 md:p-10">
      <div className="mx-auto max-w-7xl">
        <header className="mb-8 flex flex-col gap-5 rounded-2xl bg-white p-6 shadow-sm md:flex-row md:items-center md:justify-between">
          <div>
            <p className="text-sm font-bold tracking-widest text-blue-600">
              KUBIFO YÖNETİM SİSTEMİ
            </p>

            <h1 className="mt-2 text-3xl font-bold">
              Hoş geldin, Ibrahim 👋
            </h1>

            <p className="mt-2 text-slate-500">
              Öğrenci kayıtları, aidatlar ve dernek ödemeleri için genel bakış.
            </p>
          </div>

          <Link
            href="/ogrenciler"
            className="rounded-xl bg-blue-600 px-5 py-3 font-semibold text-white transition hover:bg-blue-700"
          >
            Öğrencileri Gör
          </Link>
        </header>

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

        <section className="rounded-2xl bg-white p-6 shadow-sm">
          <div className="mb-6 flex items-center justify-between">
            <div>
              <p className="text-sm font-bold tracking-widest text-blue-600">
                SON HAREKETLER
              </p>

              <h2 className="mt-1 text-2xl font-bold">Son Ödemeler</h2>
            </div>

            <button className="rounded-lg bg-slate-100 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-200">
              Tümünü Gör
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[700px] border-collapse text-left">
              <thead>
                <tr className="border-b border-slate-200 text-sm text-slate-500">
                  <th className="pb-3 font-semibold">Ödeyen</th>
                  <th className="pb-3 font-semibold">Tür</th>
                  <th className="pb-3 font-semibold">Yöntem</th>
                  <th className="pb-3 font-semibold">Tutar</th>
                  <th className="pb-3 font-semibold">Durum</th>
                </tr>
              </thead>

              <tbody>
                {recentPayments.map((payment) => (
                  <tr
                    key={`${payment.person}-${payment.type}`}
                    className="border-b border-slate-100 last:border-0"
                  >
                    <td className="py-4 font-semibold">{payment.person}</td>
                    <td className="py-4 text-slate-600">{payment.type}</td>
                    <td className="py-4 text-slate-600">{payment.method}</td>
                    <td className="py-4 font-bold">{payment.amount}</td>
                    <td className="py-4">
                      <span className="rounded-full bg-green-100 px-3 py-1 text-xs font-bold text-green-700">
                        {payment.status}
                      </span>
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