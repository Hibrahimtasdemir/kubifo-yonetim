import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAnyRole } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";

type Expense = {
  id: string;
  expense_date: string;
  amount: number | string;
  payment_method: string;
  payee_name: string;
  reference_number: string | null;
  note: string | null;
  status: "posted" | "cancelled";
  created_at: string;
  created_by_user_id: string | null;
  cancelled_at: string | null;
  cancelled_by_user_id: string | null;
  cancellation_reason: string | null;
  expense_categories: {
    name: string;
    description: string | null;
  } | null;
};

type UserProfile = {
  id: string;
  full_name: string | null;
};

type ExpenseDetailPageProps = {
  params: Promise<{
    id: string;
  }>;
  searchParams: Promise<{
    month?: string;
  }>;
};

function isValidMonth(value: string | undefined): value is string {
  return (
    typeof value === "string" &&
    /^\d{4}-(0[1-9]|1[0-2])$/.test(value)
  );
}

function formatDate(value: string | null) {
  if (!value) {
    return "—";
  }

  return new Intl.DateTimeFormat("tr-TR", {
    dateStyle: "long",
  }).format(new Date(`${value}T12:00:00`));
}

function formatDateTime(value: string | null) {
  if (!value) {
    return "—";
  }

  return new Intl.DateTimeFormat("tr-TR", {
    timeZone: "Europe/Berlin",
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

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
  const normalizedAmount = fromCents(toCents(amount));

  return new Intl.NumberFormat("de-DE", {
    style: "currency",
    currency: "EUR",
  }).format(normalizedAmount);
}

function paymentMethodLabel(paymentMethod: string) {
  const labels: Record<string, string> = {
    cash: "Elden ödeme",
    manual_bank: "Manuel banka ödemesi",
  };

  return labels[paymentMethod] ?? paymentMethod;
}

function getUserName(
  userId: string | null,
  userNameById: Map<string, string>
) {
  if (!userId) {
    return "Sistem kaydı / bilinmiyor";
  }

  return userNameById.get(userId) ?? "Kullanıcı bilgisi bulunamadı";
}

export default async function ExpenseDetailPage({
  params,
  searchParams,
}: ExpenseDetailPageProps) {
  await requireAnyRole("admin", "finance");

  const { id } = await params;
  const { month } = await searchParams;

  const returnUrl = isValidMonth(month)
    ? `/giderler?month=${month}`
    : "/giderler";

  const { data: expenseData, error: expenseError } = await supabaseAdmin
    .from("expenses")
    .select(
      "id, expense_date, amount, payment_method, payee_name, reference_number, note, status, created_at, created_by_user_id, cancelled_at, cancelled_by_user_id, cancellation_reason, expense_categories(name, description)"
    )
    .eq("id", id)
    .maybeSingle();

  if (expenseError || !expenseData) {
    notFound();
  }

  const expense = expenseData as unknown as Expense;

  const userIds = [
    expense.created_by_user_id,
    expense.cancelled_by_user_id,
  ].filter((userId): userId is string => Boolean(userId));

  const { data: userProfileData, error: userProfileError } =
    userIds.length > 0
      ? await supabaseAdmin
          .from("user_profiles")
          .select("id, full_name")
          .in("id", userIds)
      : { data: [], error: null };

  if (userProfileError) {
    console.error("[Gider detay kullanıcı bilgileri alınamadı]", userProfileError);
  }

  const userProfiles = (userProfileData ?? []) as UserProfile[];

  const userNameById = new Map<string, string>();

  userProfiles.forEach((userProfile) => {
    const name = userProfile.full_name?.trim();

    if (name) {
      userNameById.set(userProfile.id, name);
    }
  });

  const isCancelled = expense.status === "cancelled";

  return (
    <main className="min-h-screen bg-slate-100 p-6 text-slate-900 md:p-10">
      <div className="mx-auto max-w-5xl">
        <header className="mb-8 rounded-3xl bg-white p-6 shadow-sm">
          <Link
            href={returnUrl}
            className="text-sm font-semibold text-blue-600 hover:underline"
          >
            ← Gider listesine dön
          </Link>

          <div className="mt-5 flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
            <div>
              <p className="text-sm font-bold tracking-widest text-red-700">
                GİDER DETAYI
              </p>

              <h1 className="mt-2 text-3xl font-bold">
                {expense.expense_categories?.name ?? "Kategori belirtilmemiş"}
              </h1>

              <p className="mt-2 text-slate-500">
                {expense.payee_name} için kaydedilen gider hareketi.
              </p>
            </div>

            {isCancelled ? (
              <span className="w-fit rounded-full bg-slate-100 px-4 py-2 text-sm font-bold text-slate-700">
                İptal edildi
              </span>
            ) : (
              <span className="w-fit rounded-full bg-emerald-100 px-4 py-2 text-sm font-bold text-emerald-800">
                Geçerli gider kaydı
              </span>
            )}
          </div>
        </header>

        <section className="grid gap-6 lg:grid-cols-[1.4fr_0.8fr]">
          <article className="rounded-3xl bg-white p-6 shadow-sm">
            <div className="border-b border-slate-200 pb-6">
              <p className="text-sm font-bold tracking-widest text-[#264253]">
                GİDER BİLGİLERİ
              </p>

              <h2 className="mt-2 text-2xl font-bold">
                Kayıt detayları
              </h2>
            </div>

            <dl className="mt-6 grid gap-5 sm:grid-cols-2">
              <div className="rounded-2xl bg-slate-50 p-4">
                <dt className="text-xs font-bold tracking-widest text-slate-500">
                  TUTAR
                </dt>
                <dd className="mt-2 text-2xl font-black text-red-700">
                  {formatEuro(expense.amount)}
                </dd>
              </div>

              <div className="rounded-2xl bg-slate-50 p-4">
                <dt className="text-xs font-bold tracking-widest text-slate-500">
                  GİDER TARİHİ
                </dt>
                <dd className="mt-2 font-bold text-slate-900">
                  {formatDate(expense.expense_date)}
                </dd>
              </div>

              <div>
                <dt className="text-xs font-bold tracking-widest text-slate-500">
                  KATEGORİ
                </dt>
                <dd className="mt-2 font-bold text-slate-900">
                  {expense.expense_categories?.name ?? "Kategori yok"}
                </dd>
              </div>

              <div>
                <dt className="text-xs font-bold tracking-widest text-slate-500">
                  ÖDEME YÖNTEMİ
                </dt>
                <dd className="mt-2 font-semibold text-slate-800">
                  {paymentMethodLabel(expense.payment_method)}
                </dd>
              </div>

              <div>
                <dt className="text-xs font-bold tracking-widest text-slate-500">
                  ÖDEME YAPILAN KİŞİ / KURUM
                </dt>
                <dd className="mt-2 font-semibold text-slate-800">
                  {expense.payee_name}
                </dd>
              </div>

              <div>
                <dt className="text-xs font-bold tracking-widest text-slate-500">
                  FATURA / MAKBUZ NUMARASI
                </dt>
                <dd className="mt-2 font-semibold text-slate-800">
                  {expense.reference_number ?? "Belirtilmemiş"}
                </dd>
              </div>
            </dl>

            <div className="mt-6 rounded-2xl border border-slate-200 p-5">
              <p className="text-xs font-bold tracking-widest text-slate-500">
                AÇIKLAMA / NOT
              </p>

              <p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-slate-700">
                {expense.note ?? "Bu gider için ek açıklama girilmemiş."}
              </p>
            </div>

            {expense.expense_categories?.description && (
              <div className="mt-5 rounded-2xl bg-violet-50 p-5">
                <p className="text-xs font-bold tracking-widest text-violet-700">
                  KATEGORİ AÇIKLAMASI
                </p>

                <p className="mt-2 text-sm leading-6 text-violet-900">
                  {expense.expense_categories.description}
                </p>
              </div>
            )}
          </article>

          <aside className="space-y-6">
            <section className="rounded-3xl bg-white p-6 shadow-sm">
              <p className="text-sm font-bold tracking-widest text-[#264253]">
                KAYIT BİLGİSİ
              </p>

              <dl className="mt-5 space-y-5">
                <div>
                  <dt className="text-xs font-bold tracking-widest text-slate-500">
                    KAYIT TARİHİ
                  </dt>
                  <dd className="mt-2 text-sm font-semibold text-slate-800">
                    {formatDateTime(expense.created_at)}
                  </dd>
                </div>

                <div>
                  <dt className="text-xs font-bold tracking-widest text-slate-500">
                    KAYDI OLUŞTURAN
                  </dt>
                  <dd className="mt-2 text-sm font-semibold text-slate-800">
                    {getUserName(
                      expense.created_by_user_id,
                      userNameById
                    )}
                  </dd>
                </div>
              </dl>
            </section>

            {isCancelled && (
              <section className="rounded-3xl border border-amber-200 bg-amber-50 p-6">
                <p className="text-sm font-bold tracking-widest text-amber-700">
                  İPTAL BİLGİSİ
                </p>

                <dl className="mt-5 space-y-5">
                  <div>
                    <dt className="text-xs font-bold tracking-widest text-amber-700">
                      İPTAL TARİHİ
                    </dt>
                    <dd className="mt-2 text-sm font-semibold text-amber-900">
                      {formatDateTime(expense.cancelled_at)}
                    </dd>
                  </div>

                  <div>
                    <dt className="text-xs font-bold tracking-widest text-amber-700">
                      İPTAL EDEN
                    </dt>
                    <dd className="mt-2 text-sm font-semibold text-amber-900">
                      {getUserName(
                        expense.cancelled_by_user_id,
                        userNameById
                      )}
                    </dd>
                  </div>

                  <div>
                    <dt className="text-xs font-bold tracking-widest text-amber-700">
                      İPTAL NEDENİ
                    </dt>
                    <dd className="mt-2 whitespace-pre-wrap text-sm leading-6 text-amber-900">
                      {expense.cancellation_reason ??
                        "İptal nedeni belirtilmemiş."}
                    </dd>
                  </div>
                </dl>
              </section>
            )}

            <section className="rounded-3xl bg-white p-6 shadow-sm">
              <p className="text-sm font-bold tracking-widest text-violet-600">
                BELGE ARŞİVİ
              </p>

              <h2 className="mt-2 text-xl font-bold">
                Fatura / Makbuz
              </h2>

              <p className="mt-3 text-sm leading-6 text-slate-500">
                Bu gider için henüz yüklenmiş bir belge bulunmuyor. Bir sonraki
                adımda fatura veya makbuz PDF/fotoğraf yükleme özelliğini
                buraya ekleyeceğiz.
              </p>
            </section>

            {!isCancelled && (
              <Link
                href={`/giderler/${expense.id}/iptal${
                  isValidMonth(month) ? `?month=${month}` : ""
                }`}
                className="block rounded-xl bg-red-600 px-5 py-3 text-center font-bold text-white transition hover:bg-red-700"
              >
                Gideri İptal Et
              </Link>
            )}
          </aside>
        </section>
      </div>
    </main>
  );
}