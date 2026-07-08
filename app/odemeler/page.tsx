import Link from "next/link";
import { requireAnyRole } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";

type PaymentRow = {
  id: string;
  student_id: string | null;
  association_member_id: string | null;
  donor_id: string | null;
  payer_name: string | null;
  payment_type: string;
  payment_method: string;
  amount: number | string;
  payment_date: string;
  for_month: string | null;
  note: string | null;
  receipt_number: string;
  status: string;
  cancelled_at: string | null;
  cancellation_reason: string | null;
};

type StudentRow = {
  id: string;
  first_name: string;
  last_name: string;
};

type AssociationMemberRow = {
  id: string;
  member_number: string | null;
  first_name: string;
  last_name: string;
  personal_data_erased: boolean;
};

type DonorRow = {
  id: string;
  donor_type: "person" | "organization";
  display_name: string;
  personal_data_erased: boolean;
};

type PaymentsPageProps = {
  searchParams: Promise<{
    month?: string;
    paymentType?: string;
    paymentMethod?: string;
    paymentStatus?: string;
    success?: string;
    q?: string;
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

function formatDate(dateValue: string) {
  return new Intl.DateTimeFormat("tr-TR", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  }).format(new Date(`${dateValue}T12:00:00`));
}

function formatMonthLabel(dateValue: string | null) {
  if (!dateValue) {
    return "—";
  }

  const [year, month] = dateValue.split("-");

  return new Intl.DateTimeFormat("tr-TR", {
    month: "long",
    year: "numeric",
  }).format(new Date(Number(year), Number(month) - 1, 1));
}

function paymentTypeLabel(paymentType: string) {
  const labels: Record<string, string> = {
    course_fee: "Kurs Aidatı",
    membership_fee: "Üyelik Aidatı",
    donation: "Spende / Bağış",
    other: "Diğer",
  };

  return labels[paymentType] ?? paymentType;
}

function paymentMethodLabel(paymentMethod: string) {
  const labels: Record<string, string> = {
    cash: "Elden",
    manual_bank: "Manuel Banka",
  };

  return labels[paymentMethod] ?? paymentMethod;
}

function paymentTypeClass(paymentType: string) {
  const classes: Record<string, string> = {
    course_fee: "bg-blue-100 text-blue-700",
    membership_fee: "bg-violet-100 text-violet-700",
    donation: "bg-emerald-100 text-emerald-700",
    other: "bg-slate-100 text-slate-700",
  };

  return classes[paymentType] ?? "bg-slate-100 text-slate-700";
}

function paymentStatusClass(status: string) {
  return status === "posted"
    ? "bg-green-100 text-green-700"
    : "bg-red-100 text-red-700";
}

function paymentStatusLabel(status: string) {
  return status === "posted" ? "Kaydedildi" : "İptal edildi";
}

function donorTypeLabel(type: DonorRow["donor_type"]) {
  return type === "organization" ? "Kurum" : "Kişi";
}

function getSuccessMessage(success?: string) {
  const messages: Record<string, string> = {
    "1": "Ödeme başarıyla kaydedildi.",
  };

  return success ? messages[success] : null;
}

function buildMemberName(member: AssociationMemberRow) {
  const fullName = `${member.first_name} ${member.last_name}`.trim();

  if (member.personal_data_erased) {
    return "Silinmiş Üye";
  }

  return member.member_number ? `${fullName} · ${member.member_number}` : fullName;
}

function getPayerDisplayInfo({
  payment,
  studentById,
  memberById,
  donorById,
}: {
  payment: PaymentRow;
  studentById: Map<string, string>;
  memberById: Map<string, string>;
  donorById: Map<string, string>;
}) {
  if (payment.payment_type === "course_fee") {
    const studentName = payment.student_id
      ? studentById.get(payment.student_id)
      : null;

    return {
      label: "Öğrenci",
      name: studentName ?? payment.payer_name ?? "Öğrenci bulunamadı",
    };
  }

  if (payment.payment_type === "membership_fee") {
    const memberName = payment.association_member_id
      ? memberById.get(payment.association_member_id)
      : null;

    return {
      label: "Üye",
      name: memberName ?? payment.payer_name ?? "Üye bulunamadı",
    };
  }

  if (payment.payment_type === "donation") {
    const donorName = payment.donor_id
      ? donorById.get(payment.donor_id)
      : null;

    return {
      label: "Bağışçı",
      name: donorName ?? payment.payer_name ?? "Bağışçı bulunamadı",
    };
  }

  return {
    label: "Ödeyen",
    name: payment.payer_name ?? "Belirtilmemiş",
  };
}

export default async function PaymentsPage({
  searchParams,
}: PaymentsPageProps) {
  await requireAnyRole("admin", "finance");

  const { month, paymentType, paymentMethod, paymentStatus, success, q } =
    await searchParams;

  const selectedMonth = month ?? "";
  const selectedPaymentType = paymentType ?? "";
  const selectedPaymentMethod = paymentMethod ?? "";
  const selectedPaymentStatus = paymentStatus ?? "";
  const searchQuery = q?.trim().toLocaleLowerCase("tr-TR") ?? "";

  const [
    paymentsResponse,
    studentsResponse,
    membersResponse,
    donorsResponse,
  ] = await Promise.all([
    supabaseAdmin
      .from("payments")
      .select(
        "id, student_id, association_member_id, donor_id, payer_name, payment_type, payment_method, amount, payment_date, for_month, note, receipt_number, status, cancelled_at, cancellation_reason"
      )
      .order("payment_date", { ascending: false })
      .order("receipt_number", { ascending: false }),

    supabaseAdmin
      .from("students")
      .select("id, first_name, last_name"),

    supabaseAdmin
      .from("association_members")
      .select("id, member_number, first_name, last_name, personal_data_erased"),

    supabaseAdmin
      .from("donors")
      .select("id, donor_type, display_name, personal_data_erased"),
  ]);

  const databaseError =
    paymentsResponse.error ||
    studentsResponse.error ||
    membersResponse.error ||
    donorsResponse.error;

  if (databaseError) {
    console.error("[Ödemeler sayfası veritabanı hatası]", {
      paymentsError: paymentsResponse.error,
      studentsError: studentsResponse.error,
      membersError: membersResponse.error,
      donorsError: donorsResponse.error,
    });
  }

  const payments = (paymentsResponse.data ?? []) as PaymentRow[];
  const students = (studentsResponse.data ?? []) as StudentRow[];
  const members = (membersResponse.data ?? []) as AssociationMemberRow[];
  const donors = (donorsResponse.data ?? []) as DonorRow[];

  const studentById = new Map(
    students.map((student) => [
      student.id,
      `${student.first_name} ${student.last_name}`.trim(),
    ])
  );

  const memberById = new Map(
    members.map((member) => [member.id, buildMemberName(member)])
  );

  const donorById = new Map(
    donors.map((donor) => [
      donor.id,
      donor.personal_data_erased
        ? "Silinmiş Bağışçı"
        : `${donor.display_name} · ${donorTypeLabel(donor.donor_type)}`,
    ])
  );

  const filteredPayments = payments.filter((payment) => {
    const matchesMonth =
      !selectedMonth || payment.payment_date.startsWith(selectedMonth);

    const matchesType =
      !selectedPaymentType || payment.payment_type === selectedPaymentType;

    const matchesMethod =
      !selectedPaymentMethod ||
      payment.payment_method === selectedPaymentMethod;

    const matchesStatus =
      !selectedPaymentStatus || payment.status === selectedPaymentStatus;

    const payerInfo = getPayerDisplayInfo({
      payment,
      studentById,
      memberById,
      donorById,
    });

    const searchableText = [
      payment.receipt_number,
      payerInfo.name,
      payerInfo.label,
      payment.payer_name ?? "",
      payment.note ?? "",
    ]
      .join(" ")
      .toLocaleLowerCase("tr-TR");

    const matchesSearch =
      !searchQuery || searchableText.includes(searchQuery);

    return (
      matchesMonth &&
      matchesType &&
      matchesMethod &&
      matchesStatus &&
      matchesSearch
    );
  });

  const postedPayments = filteredPayments.filter(
    (payment) => payment.status === "posted"
  );

  const totalCollected = fromCents(
    postedPayments.reduce(
      (total, payment) => total + toCents(payment.amount),
      0
    )
  );

  const courseFeeTotal = fromCents(
    postedPayments
      .filter((payment) => payment.payment_type === "course_fee")
      .reduce((total, payment) => total + toCents(payment.amount), 0)
  );

  const membershipFeeTotal = fromCents(
    postedPayments
      .filter((payment) => payment.payment_type === "membership_fee")
      .reduce((total, payment) => total + toCents(payment.amount), 0)
  );

  const donationTotal = fromCents(
    postedPayments
      .filter((payment) => payment.payment_type === "donation")
      .reduce((total, payment) => total + toCents(payment.amount), 0)
  );

  const cashTotal = fromCents(
    postedPayments
      .filter((payment) => payment.payment_method === "cash")
      .reduce((total, payment) => total + toCents(payment.amount), 0)
  );

  const manualBankTotal = fromCents(
    postedPayments
      .filter((payment) => payment.payment_method === "manual_bank")
      .reduce((total, payment) => total + toCents(payment.amount), 0)
  );

  const hasActiveFilter = Boolean(
    selectedMonth ||
      selectedPaymentType ||
      selectedPaymentMethod ||
      selectedPaymentStatus ||
      searchQuery
  );

  const successMessage = getSuccessMessage(success);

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
              FİNANS YÖNETİMİ
            </p>

            <h1 className="mt-2 text-3xl font-bold">Ödemeler</h1>

            <p className="mt-2 text-slate-500">
              Kurs aidatı, üyelik aidatı, bağış ve diğer ödeme kayıtlarını tek
              ekrandan takip et.
            </p>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:justify-end">
            <Link
              href="/ogrenciler"
              className="rounded-xl border border-slate-200 px-5 py-3 text-center font-semibold text-slate-700 transition hover:bg-slate-50"
            >
              Öğrenciler
            </Link>

            <Link
              href="/uyeler"
              className="rounded-xl border border-violet-200 bg-violet-50 px-5 py-3 text-center font-semibold text-violet-700 transition hover:bg-violet-100"
            >
              Üyeler
            </Link>

            <Link
              href="/bagiscilar"
              className="rounded-xl border border-emerald-200 bg-emerald-50 px-5 py-3 text-center font-semibold text-emerald-700 transition hover:bg-emerald-100"
            >
              Bağışçılar
            </Link>

            <Link
              href="/odemeler/yeni"
              className="rounded-xl bg-blue-600 px-5 py-3 text-center font-semibold text-white transition hover:bg-blue-700"
            >
              + Yeni Ödeme Kaydet
            </Link>
          </div>
        </header>

        {successMessage && (
          <div className="mb-6 rounded-xl border border-green-200 bg-green-50 p-4 text-green-800">
            <p className="font-bold">{successMessage}</p>
            <p className="mt-1 text-sm">
              Makbuz numarası otomatik oluşturuldu ve ödeme hareketlerine
              eklendi.
            </p>
          </div>
        )}

        {databaseError && (
          <div className="mb-6 rounded-xl border border-red-200 bg-red-50 p-4 text-red-800">
            <p className="font-bold">Ödeme verileri alınamadı.</p>
            <p className="mt-1 text-sm">
              VS Code terminalindeki hata mesajını kontrol et.
            </p>
          </div>
        )}

        <section className="mb-8 grid gap-5 sm:grid-cols-2 xl:grid-cols-6">
          <article className="rounded-2xl bg-white p-5 shadow-sm">
            <p className="text-sm font-medium text-slate-500">
              Kaydedilen Tahsilat
            </p>

            <p className="mt-3 text-3xl font-bold text-green-700">
              {formatEuro(totalCollected)}
            </p>

            <p className="mt-2 text-sm text-slate-400">
              İptal edilmemiş ödeme toplamı
            </p>
          </article>

          <article className="rounded-2xl bg-white p-5 shadow-sm">
            <p className="text-sm font-medium text-slate-500">Kurs Aidatı</p>

            <p className="mt-3 text-3xl font-bold text-blue-700">
              {formatEuro(courseFeeTotal)}
            </p>

            <p className="mt-2 text-sm text-slate-400">
              Filtredeki kurs aidatı ödemeleri
            </p>
          </article>

          <article className="rounded-2xl bg-white p-5 shadow-sm">
            <p className="text-sm font-medium text-slate-500">Üyelik Aidatı</p>

            <p className="mt-3 text-3xl font-bold text-violet-700">
              {formatEuro(membershipFeeTotal)}
            </p>

            <p className="mt-2 text-sm text-slate-400">
              Filtredeki üyelik ödemeleri
            </p>
          </article>

          <article className="rounded-2xl bg-white p-5 shadow-sm">
            <p className="text-sm font-medium text-slate-500">Bağış</p>

            <p className="mt-3 text-3xl font-bold text-emerald-700">
              {formatEuro(donationTotal)}
            </p>

            <p className="mt-2 text-sm text-slate-400">
              Filtredeki bağış ödemeleri
            </p>
          </article>

          <article className="rounded-2xl bg-white p-5 shadow-sm">
            <p className="text-sm font-medium text-slate-500">Elden Tahsilat</p>

            <p className="mt-3 text-3xl font-bold text-amber-700">
              {formatEuro(cashTotal)}
            </p>

            <p className="mt-2 text-sm text-slate-400">
              Elden kaydedilmiş ödemeler
            </p>
          </article>

          <article className="rounded-2xl bg-white p-5 shadow-sm">
            <p className="text-sm font-medium text-slate-500">Manuel Banka</p>

            <p className="mt-3 text-3xl font-bold text-violet-700">
              {formatEuro(manualBankTotal)}
            </p>

            <p className="mt-2 text-sm text-slate-400">
              Bankadan kontrol edilerek kaydedilenler
            </p>
          </article>
        </section>

        <section className="rounded-2xl bg-white p-6 shadow-sm">
          <div className="mb-6">
            <div>
              <p className="text-sm font-bold tracking-widest text-blue-600">
                ÖDEME HAREKETLERİ
              </p>

              <h2 className="mt-1 text-2xl font-bold">Tüm Kayıtlar</h2>

              <p className="mt-2 text-sm text-slate-500">
                {hasActiveFilter
                  ? `Filtreye uygun ${filteredPayments.length} ödeme gösteriliyor.`
                  : `Toplam ${filteredPayments.length} ödeme kaydı gösteriliyor.`}
              </p>
            </div>

            <form
              action="/odemeler"
              className="mt-5 flex flex-wrap items-end gap-3"
            >
              <div className="min-w-60">
                <label
                  htmlFor="q"
                  className="mb-2 block text-sm font-semibold text-slate-700"
                >
                  Makbuz veya kişi ara
                </label>

                <input
                  id="q"
                  name="q"
                  type="search"
                  defaultValue={q ?? ""}
                  placeholder="Makbuz no, öğrenci, üye veya bağışçı"
                  className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-blue-500"
                />
              </div>

              <div className="min-w-44">
                <label
                  htmlFor="month"
                  className="mb-2 block text-sm font-semibold text-slate-700"
                >
                  Ödeme ayı
                </label>

                <input
                  id="month"
                  name="month"
                  type="month"
                  defaultValue={selectedMonth}
                  className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-blue-500"
                />
              </div>

              <div className="min-w-44">
                <label
                  htmlFor="paymentType"
                  className="mb-2 block text-sm font-semibold text-slate-700"
                >
                  Ödeme türü
                </label>

                <select
                  id="paymentType"
                  name="paymentType"
                  defaultValue={selectedPaymentType}
                  className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-blue-500"
                >
                  <option value="">Tüm türler</option>
                  <option value="course_fee">Kurs Aidatı</option>
                  <option value="membership_fee">Üyelik Aidatı</option>
                  <option value="donation">Spende / Bağış</option>
                  <option value="other">Diğer</option>
                </select>
              </div>

              <div className="min-w-44">
                <label
                  htmlFor="paymentMethod"
                  className="mb-2 block text-sm font-semibold text-slate-700"
                >
                  Ödeme yöntemi
                </label>

                <select
                  id="paymentMethod"
                  name="paymentMethod"
                  defaultValue={selectedPaymentMethod}
                  className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-blue-500"
                >
                  <option value="">Tüm yöntemler</option>
                  <option value="cash">Elden</option>
                  <option value="manual_bank">Manuel Banka</option>
                </select>
              </div>

              <div className="min-w-44">
                <label
                  htmlFor="paymentStatus"
                  className="mb-2 block text-sm font-semibold text-slate-700"
                >
                  Durum
                </label>

                <select
                  id="paymentStatus"
                  name="paymentStatus"
                  defaultValue={selectedPaymentStatus}
                  className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-blue-500"
                >
                  <option value="">Tüm durumlar</option>
                  <option value="posted">Kaydedildi</option>
                  <option value="cancelled">İptal edildi</option>
                </select>
              </div>

              <button
                type="submit"
                className="rounded-xl bg-slate-800 px-5 py-3 font-semibold text-white transition hover:bg-slate-900"
              >
                Filtrele
              </button>

              {hasActiveFilter && (
                <Link
                  href="/odemeler"
                  className="rounded-xl border border-slate-200 px-5 py-3 text-center font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Temizle
                </Link>
              )}
            </form>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[1250px] border-collapse text-left">
              <thead>
                <tr className="border-b border-slate-200 text-sm text-slate-500">
                  <th className="pb-3 font-semibold">Makbuz</th>
                  <th className="pb-3 font-semibold">Kişi / Kurum</th>
                  <th className="pb-3 font-semibold">Tür</th>
                  <th className="pb-3 font-semibold">Yöntem</th>
                  <th className="pb-3 font-semibold">Dönem / Ay</th>
                  <th className="pb-3 font-semibold">Tutar</th>
                  <th className="pb-3 font-semibold">Durum</th>
                  <th className="pb-3 font-semibold">Tarih</th>
                  <th className="pb-3 font-semibold">İşlem</th>
                </tr>
              </thead>

              <tbody>
                {filteredPayments.length > 0 ? (
                  filteredPayments.map((payment) => {
                    const payerInfo = getPayerDisplayInfo({
                      payment,
                      studentById,
                      memberById,
                      donorById,
                    });

                    return (
                      <tr
                        key={payment.id}
                        className="border-b border-slate-100 last:border-0"
                      >
                        <td className="py-4">
                          <Link
                            href={`/odemeler/${payment.id}`}
                            className="font-mono text-sm font-semibold text-blue-600 hover:underline"
                          >
                            {payment.receipt_number}
                          </Link>
                        </td>

                        <td className="py-4">
                          <p className="font-semibold">{payerInfo.name}</p>

                          <p className="mt-1 text-xs font-semibold text-slate-400">
                            {payerInfo.label}
                          </p>

                          {payment.note && (
                            <p className="mt-1 max-w-56 truncate text-xs text-slate-500">
                              {payment.note}
                            </p>
                          )}
                        </td>

                        <td className="py-4">
                          <span
                            className={`rounded-full px-3 py-1 text-xs font-bold ${paymentTypeClass(
                              payment.payment_type
                            )}`}
                          >
                            {paymentTypeLabel(payment.payment_type)}
                          </span>
                        </td>

                        <td className="py-4 text-slate-600">
                          {paymentMethodLabel(payment.payment_method)}
                        </td>

                        <td className="py-4 text-slate-600">
                          {formatMonthLabel(payment.for_month)}
                        </td>

                        <td className="py-4 font-bold">
                          {formatEuro(payment.amount)}
                        </td>

                        <td className="py-4">
                          <span
                            className={`rounded-full px-3 py-1 text-xs font-bold ${paymentStatusClass(
                              payment.status
                            )}`}
                          >
                            {paymentStatusLabel(payment.status)}
                          </span>

                          {payment.status === "cancelled" &&
                            payment.cancellation_reason && (
                              <p className="mt-2 max-w-48 text-xs text-red-600">
                                {payment.cancellation_reason}
                              </p>
                            )}
                        </td>

                        <td className="py-4 text-slate-600">
                          {formatDate(payment.payment_date)}
                        </td>

                        <td className="py-4">
                          <div className="flex flex-col gap-2">
                            <Link
                              href={`/odemeler/${payment.id}`}
                              className="font-semibold text-blue-600 hover:underline"
                            >
                              Makbuz Detayı
                            </Link>

                            {payment.student_id && (
                              <Link
                                href={`/ogrenciler/${payment.student_id}`}
                                className="text-sm font-semibold text-slate-600 hover:underline"
                              >
                                Öğrenciye Git
                              </Link>
                            )}

                            {payment.association_member_id && (
                              <Link
                                href="/uyeler"
                                className="text-sm font-semibold text-violet-600 hover:underline"
                              >
                                Üyeleri Gör
                              </Link>
                            )}

                            {payment.donor_id && (
                              <Link
                                href="/bagiscilar"
                                className="text-sm font-semibold text-emerald-600 hover:underline"
                              >
                                Bağışçıları Gör
                              </Link>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                ) : (
                  <tr>
                    <td
                      colSpan={9}
                      className="py-10 text-center text-slate-500"
                    >
                      Bu filtreye uygun ödeme bulunamadı.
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