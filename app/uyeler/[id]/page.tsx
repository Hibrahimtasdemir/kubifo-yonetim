import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAnyRole } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";

type AssociationMember = {
  id: string;
  member_number: string | null;
  first_name: string;
  last_name: string;
  phone: string | null;
  email: string | null;
  city: string | null;
  joined_date: string;
  membership_fee_amount: number | string;
  membership_fee_period: "monthly" | "yearly";
  status: "active" | "inactive";
};

type Payment = {
  id: string;
  receipt_number: string;
  payment_type: string;
  payment_method: string;
  amount: number | string;
  payment_date: string;
  for_month: string | null;
  status: "posted" | "cancelled";
  cancelled_at: string | null;
  cancellation_reason: string | null;
  note: string | null;
};

type MemberDetailPageProps = {
  params: Promise<{
    id: string;
  }>;
};

function toNumber(value: number | string | null | undefined) {
  const numberValue = Number(value ?? 0);

  return Number.isFinite(numberValue) ? numberValue : 0;
}

function toCents(value: number | string | null | undefined) {
  return Math.round(toNumber(value) * 100);
}

function fromCents(value: number) {
  return value / 100;
}

function formatEuro(amount: number | string) {
  return new Intl.NumberFormat("de-DE", {
    style: "currency",
    currency: "EUR",
  }).format(fromCents(toCents(amount)));
}

function formatDate(value: string | null) {
  if (!value) {
    return "—";
  }

  return new Intl.DateTimeFormat("tr-TR", {
    dateStyle: "medium",
  }).format(new Date(`${value.slice(0, 10)}T12:00:00`));
}

function formatMonthLabel(value: string | null) {
  if (!value) {
    return "—";
  }

  const monthValue = value.slice(0, 7);
  const [year, month] = monthValue.split("-");

  return new Intl.DateTimeFormat("tr-TR", {
    month: "long",
    year: "numeric",
  }).format(new Date(Number(year), Number(month) - 1, 1));
}

function periodLabel(period: AssociationMember["membership_fee_period"]) {
  return period === "monthly" ? "Aylık" : "Yıllık";
}

function memberStatusLabel(status: AssociationMember["status"]) {
  return status === "active" ? "Aktif" : "Pasif";
}

function memberStatusClass(status: AssociationMember["status"]) {
  return status === "active"
    ? "bg-emerald-100 text-emerald-800"
    : "bg-slate-100 text-slate-700";
}

function paymentMethodLabel(paymentMethod: string) {
  const labels: Record<string, string> = {
    cash: "Elden",
    manual_bank: "Manuel Banka",
  };

  return labels[paymentMethod] ?? paymentMethod;
}

function paymentStatusLabel(status: Payment["status"]) {
  return status === "posted" ? "Kaydedildi" : "İptal edildi";
}

function paymentStatusClass(status: Payment["status"]) {
  return status === "posted"
    ? "bg-emerald-100 text-emerald-800"
    : "bg-red-100 text-red-800";
}

function getExpectedYearlyFee(member: AssociationMember) {
  const amount = toNumber(member.membership_fee_amount);

  return member.membership_fee_period === "monthly" ? amount * 12 : amount;
}

export default async function MemberDetailPage({
  params,
}: MemberDetailPageProps) {
  await requireAnyRole("admin", "finance");

  const { id } = await params;

  const [memberResponse, paymentsResponse] = await Promise.all([
    supabaseAdmin
      .from("association_members")
      .select(
        "id, member_number, first_name, last_name, phone, email, city, joined_date, membership_fee_amount, membership_fee_period, status"
      )
      .eq("id", id)
      .is("deleted_at", null)
      .maybeSingle(),

    supabaseAdmin
      .from("payments")
      .select(
        "id, receipt_number, payment_type, payment_method, amount, payment_date, for_month, status, cancelled_at, cancellation_reason, note"
      )
      .eq("association_member_id", id)
      .order("payment_date", { ascending: false })
      .order("receipt_number", { ascending: false }),
  ]);

  if (memberResponse.error || !memberResponse.data) {
    notFound();
  }

  if (paymentsResponse.error) {
    console.error("[Üye ödeme geçmişi alınamadı]", paymentsResponse.error);
  }

  const member = memberResponse.data as AssociationMember;
  const payments = (paymentsResponse.data ?? []) as Payment[];

  const postedPayments = payments.filter((payment) => payment.status === "posted");

  const totalPaid = fromCents(
    postedPayments.reduce(
      (total, payment) => total + toCents(payment.amount),
      0
    )
  );

  const lastPayment = postedPayments[0] ?? null;

  const memberFullName = `${member.first_name} ${member.last_name}`.trim();
  const expectedYearlyFee = getExpectedYearlyFee(member);

  return (
    <main className="min-h-screen bg-slate-100 p-6 text-slate-900 md:p-10">
      <div className="mx-auto max-w-7xl">
        <header className="mb-8 flex flex-col gap-5 rounded-3xl bg-white p-6 shadow-sm md:flex-row md:items-center md:justify-between">
          <div>
            <Link
              href="/uyeler"
              className="text-sm font-semibold text-blue-600 hover:underline"
            >
              ← Üyelere dön
            </Link>

            <p className="mt-5 text-sm font-bold tracking-widest text-[#264253]">
              ÜYE DETAYI
            </p>

            <div className="mt-2 flex flex-wrap items-center gap-3">
              <h1 className="text-3xl font-bold">{memberFullName}</h1>

              <span
                className={`rounded-full px-3 py-1 text-xs font-bold ${memberStatusClass(
                  member.status
                )}`}
              >
                {memberStatusLabel(member.status)}
              </span>
            </div>

            <p className="mt-2 max-w-3xl text-slate-500">
              Üye bilgileri, üyelik aidatı beklentisi ve ödeme geçmişi.
            </p>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row md:flex-col">
            <Link
              href="/odemeler/yeni"
              className="rounded-xl bg-emerald-600 px-5 py-3 text-center font-bold text-white transition hover:bg-emerald-700"
            >
              + Üyelik Ödemesi Kaydet
            </Link>

            <Link
              href={`/uyeler/${member.id}/sil`}
              className="rounded-xl border border-red-200 bg-red-50 px-5 py-3 text-center font-bold text-red-700 transition hover:bg-red-100"
            >
              Üyeyi Sil
            </Link>
          </div>
        </header>

        <section className="mb-8 grid gap-5 md:grid-cols-4">
          <article className="rounded-2xl bg-white p-5 shadow-sm">
            <p className="text-sm font-bold tracking-widest text-slate-500">
              ÜYE NO
            </p>

            <p className="mt-3 text-2xl font-black text-[#264253]">
              {member.member_number ?? "—"}
            </p>

            <p className="mt-2 text-sm text-slate-400">
              Dernek içi üye numarası
            </p>
          </article>

          <article className="rounded-2xl bg-white p-5 shadow-sm">
            <p className="text-sm font-bold tracking-widest text-slate-500">
              AİDAT
            </p>

            <p className="mt-3 text-2xl font-black text-emerald-700">
              {formatEuro(member.membership_fee_amount)}
            </p>

            <p className="mt-2 text-sm text-slate-400">
              {periodLabel(member.membership_fee_period)} üyelik aidatı
            </p>
          </article>

          <article className="rounded-2xl bg-white p-5 shadow-sm">
            <p className="text-sm font-bold tracking-widest text-slate-500">
              TOPLAM ÖDENEN
            </p>

            <p className="mt-3 text-2xl font-black text-blue-700">
              {formatEuro(totalPaid)}
            </p>

            <p className="mt-2 text-sm text-slate-400">
              Geçerli üyelik aidatı ödemeleri
            </p>
          </article>

          <article className="rounded-2xl bg-white p-5 shadow-sm">
            <p className="text-sm font-bold tracking-widest text-slate-500">
              SON ÖDEME
            </p>

            <p className="mt-3 text-2xl font-black text-slate-900">
              {lastPayment ? formatDate(lastPayment.payment_date) : "—"}
            </p>

            <p className="mt-2 text-sm text-slate-400">
              Son geçerli ödeme tarihi
            </p>
          </article>
        </section>

        <section className="mb-8 grid gap-6 lg:grid-cols-[1fr_1.2fr]">
          <article className="rounded-3xl bg-white p-6 shadow-sm">
            <div className="border-b border-slate-200 pb-5">
              <p className="text-sm font-bold tracking-widest text-[#264253]">
                ÜYE BİLGİLERİ
              </p>

              <h2 className="mt-2 text-2xl font-bold">Temel Bilgiler</h2>
            </div>

            <dl className="mt-6 grid gap-4">
              <div className="rounded-2xl border border-slate-200 p-4">
                <dt className="text-sm text-slate-500">Ad Soyad</dt>
                <dd className="mt-1 font-bold">{memberFullName}</dd>
              </div>

              <div className="rounded-2xl border border-slate-200 p-4">
                <dt className="text-sm text-slate-500">Telefon</dt>
                <dd className="mt-1 font-bold">{member.phone ?? "—"}</dd>
              </div>

              <div className="rounded-2xl border border-slate-200 p-4">
                <dt className="text-sm text-slate-500">E-posta</dt>
                <dd className="mt-1 font-bold">{member.email ?? "—"}</dd>
              </div>

              <div className="rounded-2xl border border-slate-200 p-4">
                <dt className="text-sm text-slate-500">Şehir</dt>
                <dd className="mt-1 font-bold">{member.city ?? "—"}</dd>
              </div>

              <div className="rounded-2xl border border-slate-200 p-4">
                <dt className="text-sm text-slate-500">Üyelik Başlangıcı</dt>
                <dd className="mt-1 font-bold">
                  {formatDate(member.joined_date)}
                </dd>
              </div>

              <div className="rounded-2xl border border-slate-200 p-4">
                <dt className="text-sm text-slate-500">
                  Yıllık Beklenen Aidat
                </dt>
                <dd className="mt-1 font-bold text-emerald-700">
                  {formatEuro(expectedYearlyFee)}
                </dd>
              </div>
            </dl>
          </article>

          <article className="rounded-3xl bg-white p-6 shadow-sm">
            <div className="flex flex-col gap-3 border-b border-slate-200 pb-5 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <p className="text-sm font-bold tracking-widest text-blue-700">
                  ÖDEME GEÇMİŞİ
                </p>

                <h2 className="mt-2 text-2xl font-bold">
                  Üyelik Aidatı Ödemeleri
                </h2>

                <p className="mt-2 text-sm text-slate-500">
                  Bu üyeye bağlı tüm ödeme kayıtları.
                </p>
              </div>

              <div className="rounded-2xl bg-blue-50 px-4 py-3 text-center">
                <p className="text-xs font-bold tracking-widest text-blue-700">
                  KAYIT
                </p>

                <p className="mt-1 text-2xl font-black text-blue-900">
                  {payments.length}
                </p>
              </div>
            </div>

            {payments.length > 0 ? (
              <div className="mt-6 overflow-x-auto">
                <table className="w-full min-w-[780px] text-left">
                  <thead className="border-b border-slate-200 text-sm text-slate-500">
                    <tr>
                      <th className="px-4 py-3 font-bold">Makbuz</th>
                      <th className="px-4 py-3 font-bold">Dönem / Ay</th>
                      <th className="px-4 py-3 font-bold">Ödeme Tarihi</th>
                      <th className="px-4 py-3 font-bold">Yöntem</th>
                      <th className="px-4 py-3 text-right font-bold">Tutar</th>
                      <th className="px-4 py-3 font-bold">Durum</th>
                      <th className="px-4 py-3 text-right font-bold">İşlem</th>
                    </tr>
                  </thead>

                  <tbody>
                    {payments.map((payment) => (
                      <tr
                        key={payment.id}
                        className="border-b border-slate-100 last:border-0"
                      >
                        <td className="px-4 py-4">
                          <Link
                            href={`/odemeler/${payment.id}`}
                            className="font-mono text-sm font-bold text-blue-600 hover:underline"
                          >
                            {payment.receipt_number}
                          </Link>

                          {payment.note && (
                            <p className="mt-1 max-w-48 truncate text-xs text-slate-500">
                              {payment.note}
                            </p>
                          )}
                        </td>

                        <td className="px-4 py-4 text-slate-700">
                          {formatMonthLabel(payment.for_month)}
                        </td>

                        <td className="px-4 py-4 text-slate-700">
                          {formatDate(payment.payment_date)}
                        </td>

                        <td className="px-4 py-4 text-slate-700">
                          {paymentMethodLabel(payment.payment_method)}
                        </td>

                        <td className="px-4 py-4 text-right font-black text-emerald-700">
                          {formatEuro(payment.amount)}
                        </td>

                        <td className="px-4 py-4">
                          <span
                            className={`rounded-full px-3 py-1 text-xs font-bold ${paymentStatusClass(
                              payment.status
                            )}`}
                          >
                            {paymentStatusLabel(payment.status)}
                          </span>

                          {payment.status === "cancelled" &&
                            payment.cancellation_reason && (
                              <p className="mt-2 max-w-52 text-xs text-red-600">
                                {payment.cancellation_reason}
                              </p>
                            )}
                        </td>

                        <td className="px-4 py-4 text-right">
                          <Link
                            href={`/odemeler/${payment.id}`}
                            className="text-sm font-bold text-blue-600 hover:underline"
                          >
                            Makbuzu Aç
                          </Link>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="mt-6 rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-10 text-center text-slate-500">
                Bu üyeye ait henüz ödeme kaydı bulunmuyor.
              </div>
            )}
          </article>
        </section>
      </div>
    </main>
  );
}