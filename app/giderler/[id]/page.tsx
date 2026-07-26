import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAnyRole } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";
import PageHeader from "@/components/ui/PageHeader";
import StatCard from "@/components/ui/StatCard";
import SectionCard from "@/components/ui/SectionCard";
import StatusPill from "@/components/ui/StatusPill";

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
    <main className="min-h-screen overflow-x-clip bg-slate-100 p-4 text-slate-900 sm:p-6 md:p-10">
      <div className="mx-auto max-w-6xl">
        <PageHeader
          eyebrow="GİDER DETAYI"
          title={
            <div className="flex min-w-0 flex-wrap items-center gap-3">
              <span className="min-w-0 break-words">
                {expense.expense_categories?.name ?? "Kategori belirtilmemiş"}
              </span>

              <StatusPill
                tone={isCancelled ? "danger" : "success"}
              >
                {isCancelled ? "İptal edildi" : "Geçerli"}
              </StatusPill>
            </div>
          }
          description={`${expense.payee_name} için kaydedilen gider hareketi.`}
          actions={
            <>
              <Link
                href={returnUrl}
                className="inline-flex min-h-11 items-center justify-center rounded-xl border border-slate-200 bg-white px-4 py-2 text-center text-sm font-bold text-slate-700 transition hover:bg-slate-50"
              >
                Giderlere Dön
              </Link>

              {!isCancelled && (
                <Link
                  href={`/giderler/${expense.id}/duzenle${
                    isValidMonth(month) ? `?month=${month}` : ""
                  }`}
                  className="inline-flex min-h-11 items-center justify-center rounded-xl border border-violet-200 bg-violet-50 px-4 py-2 text-center text-sm font-bold text-violet-700 transition hover:bg-violet-100"
                >
                  Gideri Düzenle
                </Link>
              )}

              {!isCancelled && (
                <Link
                  href={`/giderler/${expense.id}/iptal${
                    isValidMonth(month) ? `?month=${month}` : ""
                  }`}
                  className="inline-flex min-h-11 items-center justify-center rounded-xl border border-red-200 bg-red-50 px-4 py-2 text-center text-sm font-bold text-red-700 transition hover:bg-red-100"
                >
                  Gideri İptal Et
                </Link>
              )}
            </>
          }
        />

        <section className="mb-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            title="TUTAR"
            value={formatEuro(expense.amount)}
            description={
              isCancelled
                ? "İptal edildiği için finans toplamlarına dahil değil"
                : "Geçerli gider tutarı"
            }
            tone={isCancelled ? "slate" : "red"}
          />

          <StatCard
            title="GİDER TARİHİ"
            value={formatDate(expense.expense_date)}
            description="Giderin gerçekleştiği tarih"
            tone="blue"
          />

          <StatCard
            title="ÖDEME YÖNTEMİ"
            value={paymentMethodLabel(expense.payment_method)}
            description="Kasa veya banka hareketinin kaynağı"
            tone={expense.payment_method === "cash" ? "amber" : "brand"}
          />

          <StatCard
            title="KAYIT DURUMU"
            value={isCancelled ? "İptal edildi" : "Geçerli"}
            description={
              isCancelled
                ? "Kayıt geçmişi korunur, toplamlar dışında tutulur"
                : "Finans hesaplamalarına dahil edilir"
            }
            tone={isCancelled ? "red" : "emerald"}
          />
        </section>

        <div className="grid gap-6 lg:grid-cols-[minmax(0,1.3fr)_minmax(280px,0.7fr)]">
          <SectionCard
            eyebrow="GİDER BİLGİLERİ"
            title="Kayıt detayları"
            description="Giderin kategori, alıcı, belge ve açıklama bilgileri."
          >
            <dl className="grid gap-4 sm:grid-cols-2">
              <div className="min-w-0 rounded-2xl border border-slate-200 bg-slate-50 p-4">
                <dt className="text-xs font-black tracking-[0.12em] text-slate-500">
                  KATEGORİ
                </dt>
                <dd className="mt-2 break-words font-bold text-slate-900">
                  {expense.expense_categories?.name ?? "Kategori yok"}
                </dd>
              </div>

              <div className="min-w-0 rounded-2xl border border-slate-200 bg-slate-50 p-4">
                <dt className="text-xs font-black tracking-[0.12em] text-slate-500">
                  ÖDEME YÖNTEMİ
                </dt>
                <dd className="mt-2 font-bold text-slate-900">
                  {paymentMethodLabel(expense.payment_method)}
                </dd>
              </div>

              <div className="min-w-0 rounded-2xl border border-slate-200 bg-slate-50 p-4">
                <dt className="text-xs font-black tracking-[0.12em] text-slate-500">
                  ÖDEME YAPILAN KİŞİ / KURUM
                </dt>
                <dd className="mt-2 break-words font-bold text-slate-900">
                  {expense.payee_name}
                </dd>
              </div>

              <div className="min-w-0 rounded-2xl border border-slate-200 bg-slate-50 p-4">
                <dt className="text-xs font-black tracking-[0.12em] text-slate-500">
                  FATURA / MAKBUZ NUMARASI
                </dt>
                <dd className="mt-2 break-all font-mono font-bold text-slate-900">
                  {expense.reference_number ?? "Belirtilmemiş"}
                </dd>
              </div>
            </dl>

            <div className="mt-5 rounded-2xl border border-slate-200 bg-white p-5">
              <p className="text-xs font-black tracking-[0.12em] text-slate-500">
                AÇIKLAMA / NOT
              </p>

              <p className="mt-3 whitespace-pre-wrap break-words text-sm leading-7 text-slate-700">
                {expense.note ?? "Bu gider için ek açıklama girilmemiş."}
              </p>
            </div>

            {expense.expense_categories?.description && (
              <div className="mt-5 rounded-2xl border border-violet-200 bg-violet-50 p-5">
                <p className="text-xs font-black tracking-[0.12em] text-violet-700">
                  KATEGORİ AÇIKLAMASI
                </p>

                <p className="mt-2 break-words text-sm leading-6 text-violet-900">
                  {expense.expense_categories.description}
                </p>
              </div>
            )}
          </SectionCard>

          <div className="grid min-w-0 content-start gap-6">
            <SectionCard
              eyebrow="KAYIT BİLGİSİ"
              title="İşlem geçmişi"
            >
              <dl className="grid gap-4">
                <div className="rounded-2xl bg-slate-50 p-4">
                  <dt className="text-xs font-black tracking-[0.12em] text-slate-500">
                    KAYIT TARİHİ
                  </dt>
                  <dd className="mt-2 break-words text-sm font-bold text-slate-800">
                    {formatDateTime(expense.created_at)}
                  </dd>
                </div>

                <div className="rounded-2xl bg-slate-50 p-4">
                  <dt className="text-xs font-black tracking-[0.12em] text-slate-500">
                    KAYDI OLUŞTURAN
                  </dt>
                  <dd className="mt-2 break-words text-sm font-bold text-slate-800">
                    {getUserName(
                      expense.created_by_user_id,
                      userNameById
                    )}
                  </dd>
                </div>
              </dl>
            </SectionCard>

            {isCancelled && (
              <SectionCard
                eyebrow="İPTAL BİLGİSİ"
                title="İptal edilen gider"
                className="border-amber-200 bg-amber-50"
              >
                <dl className="grid gap-4">
                  <div className="rounded-2xl bg-white/70 p-4">
                    <dt className="text-xs font-black tracking-[0.12em] text-amber-700">
                      İPTAL TARİHİ
                    </dt>
                    <dd className="mt-2 text-sm font-bold text-amber-950">
                      {formatDateTime(expense.cancelled_at)}
                    </dd>
                  </div>

                  <div className="rounded-2xl bg-white/70 p-4">
                    <dt className="text-xs font-black tracking-[0.12em] text-amber-700">
                      İPTAL EDEN
                    </dt>
                    <dd className="mt-2 break-words text-sm font-bold text-amber-950">
                      {getUserName(
                        expense.cancelled_by_user_id,
                        userNameById
                      )}
                    </dd>
                  </div>

                  <div className="rounded-2xl bg-white/70 p-4">
                    <dt className="text-xs font-black tracking-[0.12em] text-amber-700">
                      İPTAL NEDENİ
                    </dt>
                    <dd className="mt-2 whitespace-pre-wrap break-words text-sm leading-6 text-amber-950">
                      {expense.cancellation_reason ??
                        "İptal nedeni belirtilmemiş."}
                    </dd>
                  </div>
                </dl>
              </SectionCard>
            )}
          </div>
        </div>
      </div>
    </main>
  );
}