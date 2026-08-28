import Link from "next/link";
import { getLocale } from "next-intl/server";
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

function formatDate(value: string | null, locale: string) {
  if (!value) {
    return "—";
  }

  return new Intl.DateTimeFormat(locale === "de" ? "de-DE" : "tr-TR", {
    dateStyle: "long",
  }).format(new Date(`${value}T12:00:00`));
}

function formatDateTime(value: string | null, locale: string) {
  if (!value) {
    return "—";
  }

  return new Intl.DateTimeFormat(locale === "de" ? "de-DE" : "tr-TR", {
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

function paymentMethodLabel(paymentMethod: string, isGerman: boolean) {
  const labels: Record<string, string> = {
    cash: isGerman ? "Barzahlung" : "Elden ödeme",
    manual_bank: isGerman ? "Manuelle Bankzahlung" : "Manuel banka ödemesi",
  };

  return labels[paymentMethod] ?? paymentMethod;
}

function getUserName(
  userId: string | null,
  userNameById: Map<string, string>,
  isGerman: boolean
) {
  if (!userId) {
    return isGerman ? "Systemeintrag / unbekannt" : "Sistem kaydı / bilinmiyor";
  }

  return userNameById.get(userId) ?? (isGerman ? "Benutzerinformation nicht gefunden" : "Kullanıcı bilgisi bulunamadı");
}

export default async function ExpenseDetailPage({
  params,
  searchParams,
}: ExpenseDetailPageProps) {
  await requireAnyRole("admin", "finance");

  const locale = await getLocale();
  const isGerman = locale === "de";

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
          eyebrow={isGerman ? "AUSGABENDETAILS" : "GİDER DETAYI"}
          title={
            <div className="flex min-w-0 flex-wrap items-center gap-3">
              <span className="min-w-0 break-words">
                {expense.expense_categories?.name ?? (isGerman ? "Keine Kategorie angegeben" : "Kategori belirtilmemiş")}
              </span>

              <StatusPill
                tone={isCancelled ? "danger" : "success"}
              >
                {isCancelled ? (isGerman ? "Storniert" : "İptal edildi") : (isGerman ? "Gültig" : "Geçerli")}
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
                {isGerman ? "Zurück zu Ausgaben" : "Giderlere Dön"}
              </Link>

              {!isCancelled && (
                <Link
                  href={`/giderler/${expense.id}/duzenle${
                    isValidMonth(month) ? `?month=${month}` : ""
                  }`}
                  className="inline-flex min-h-11 items-center justify-center rounded-xl border border-violet-200 bg-violet-50 px-4 py-2 text-center text-sm font-bold text-violet-700 transition hover:bg-violet-100"
                >
                  {isGerman ? "Ausgabe bearbeiten" : "Gideri Düzenle"}
                </Link>
              )}

              {!isCancelled && (
                <Link
                  href={`/giderler/${expense.id}/iptal${
                    isValidMonth(month) ? `?month=${month}` : ""
                  }`}
                  className="inline-flex min-h-11 items-center justify-center rounded-xl border border-red-200 bg-red-50 px-4 py-2 text-center text-sm font-bold text-red-700 transition hover:bg-red-100"
                >
                  {isGerman ? "Ausgabe stornieren" : "Gideri İptal Et"}
                </Link>
              )}
            </>
          }
        />

        <section className="mb-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            title={isGerman ? "BETRAG" : "TUTAR"}
            value={formatEuro(expense.amount)}
            description={
              isCancelled
                ? "İptal edildiği için finans toplamlarına dahil değil"
                : "Geçerli gider tutarı"
            }
            tone={isCancelled ? "slate" : "red"}
          />

          <StatCard
            title={isGerman ? "AUSGABENDATUM" : "GİDER TARİHİ"}
            value={formatDate(expense.expense_date, locale)}
            description="Giderin gerçekleştiği tarih"
            tone="blue"
          />

          <StatCard
            title={isGerman ? "ZAHLUNGSMETHODE" : "ÖDEME YÖNTEMİ"}
            value={paymentMethodLabel(expense.payment_method, isGerman)}
            description="Kasa veya banka hareketinin kaynağı"
            tone={expense.payment_method === "cash" ? "amber" : "brand"}
          />

          <StatCard
            title={isGerman ? "EINTRAGSSTATUS" : "KAYIT DURUMU"}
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
            eyebrow={isGerman ? "AUSGABENINFORMATIONEN" : "GİDER BİLGİLERİ"}
            title={isGerman ? "Eintragsdetails" : "Kayıt detayları"}
            description="Giderin kategori, alıcı, belge ve açıklama bilgileri."
          >
            <dl className="grid gap-4 sm:grid-cols-2">
              <div className="min-w-0 rounded-2xl border border-slate-200 bg-slate-50 p-4">
                <dt className="text-xs font-black tracking-[0.12em] text-slate-500">
                  {isGerman ? "KATEGORIE" : "KATEGORİ"}
                </dt>
                <dd className="mt-2 break-words font-bold text-slate-900">
                  {expense.expense_categories?.name ?? (isGerman ? "Keine Kategorie" : "Kategori yok")}
                </dd>
              </div>

              <div className="min-w-0 rounded-2xl border border-slate-200 bg-slate-50 p-4">
                <dt className="text-xs font-black tracking-[0.12em] text-slate-500">
                  {isGerman ? "ZAHLUNGSMETHODE" : "ÖDEME YÖNTEMİ"}
                </dt>
                <dd className="mt-2 font-bold text-slate-900">
                  {paymentMethodLabel(expense.payment_method, isGerman)}
                </dd>
              </div>

              <div className="min-w-0 rounded-2xl border border-slate-200 bg-slate-50 p-4">
                <dt className="text-xs font-black tracking-[0.12em] text-slate-500">
                  {isGerman ? "ZAHLUNGSEMPFÄNGER / ORGANISATION" : "ÖDEME YAPILAN KİŞİ / KURUM"}
                </dt>
                <dd className="mt-2 break-words font-bold text-slate-900">
                  {expense.payee_name}
                </dd>
              </div>

              <div className="min-w-0 rounded-2xl border border-slate-200 bg-slate-50 p-4">
                <dt className="text-xs font-black tracking-[0.12em] text-slate-500">
                  {isGerman ? "RECHNUNGS- / BELEGNUMMER" : "FATURA / MAKBUZ NUMARASI"}
                </dt>
                <dd className="mt-2 break-all font-mono font-bold text-slate-900">
                  {expense.reference_number ?? (isGerman ? "Nicht angegeben" : "Belirtilmemiş")}
                </dd>
              </div>
            </dl>

            <div className="mt-5 rounded-2xl border border-slate-200 bg-white p-5">
              <p className="text-xs font-black tracking-[0.12em] text-slate-500">
                {isGerman ? "BESCHREIBUNG / NOTIZ" : "AÇIKLAMA / NOT"}
              </p>

              <p className="mt-3 whitespace-pre-wrap break-words text-sm leading-7 text-slate-700">
                {expense.note ?? (isGerman ? "Für diese Ausgabe wurde keine zusätzliche Beschreibung eingetragen." : "Bu gider için ek açıklama girilmemiş.")}
              </p>
            </div>

            {expense.expense_categories?.description && (
              <div className="mt-5 rounded-2xl border border-violet-200 bg-violet-50 p-5">
                <p className="text-xs font-black tracking-[0.12em] text-violet-700">
                  {isGerman ? "KATEGORIEBESCHREIBUNG" : "KATEGORİ AÇIKLAMASI"}
                </p>

                <p className="mt-2 break-words text-sm leading-6 text-violet-900">
                  {expense.expense_categories.description}
                </p>
              </div>
            )}
          </SectionCard>

          <div className="grid min-w-0 content-start gap-6">
            <SectionCard
              eyebrow={isGerman ? "EINTRAGSINFORMATIONEN" : "KAYIT BİLGİSİ"}
              title={isGerman ? "Vorgangsverlauf" : "İşlem geçmişi"}
            >
              <dl className="grid gap-4">
                <div className="rounded-2xl bg-slate-50 p-4">
                  <dt className="text-xs font-black tracking-[0.12em] text-slate-500">
                    {isGerman ? "ERFASSUNGSDATUM" : "KAYIT TARİHİ"}
                  </dt>
                  <dd className="mt-2 break-words text-sm font-bold text-slate-800">
                    {formatDateTime(expense.created_at, locale)}
                  </dd>
                </div>

                <div className="rounded-2xl bg-slate-50 p-4">
                  <dt className="text-xs font-black tracking-[0.12em] text-slate-500">
                    {isGerman ? "ERSTELLT VON" : "KAYDI OLUŞTURAN"}
                  </dt>
                  <dd className="mt-2 break-words text-sm font-bold text-slate-800">
                    {getUserName(
                      expense.created_by_user_id,
                      userNameById,
                      isGerman
                    )}
                  </dd>
                </div>
              </dl>
            </SectionCard>

            {isCancelled && (
              <SectionCard
                eyebrow={isGerman ? "STORNOINFORMATION" : "İPTAL BİLGİSİ"}
                title={isGerman ? "Stornierte Ausgabe" : "İptal edilen gider"}
                className="border-amber-200 bg-amber-50"
              >
                <dl className="grid gap-4">
                  <div className="rounded-2xl bg-white/70 p-4">
                    <dt className="text-xs font-black tracking-[0.12em] text-amber-700">
                      {isGerman ? "STORNODATUM" : "İPTAL TARİHİ"}
                    </dt>
                    <dd className="mt-2 text-sm font-bold text-amber-950">
                      {formatDateTime(expense.cancelled_at, locale)}
                    </dd>
                  </div>

                  <div className="rounded-2xl bg-white/70 p-4">
                    <dt className="text-xs font-black tracking-[0.12em] text-amber-700">
                      {isGerman ? "STORNIERT VON" : "İPTAL EDEN"}
                    </dt>
                    <dd className="mt-2 break-words text-sm font-bold text-amber-950">
                      {getUserName(
                        expense.cancelled_by_user_id,
                        userNameById,
                        isGerman
                      )}
                    </dd>
                  </div>

                  <div className="rounded-2xl bg-white/70 p-4">
                    <dt className="text-xs font-black tracking-[0.12em] text-amber-700">
                      {isGerman ? "STORNIERUNGSGRUND" : "İPTAL NEDENİ"}
                    </dt>
                    <dd className="mt-2 whitespace-pre-wrap break-words text-sm leading-6 text-amber-950">
                      {expense.cancellation_reason ??
                        (isGerman ? "Kein Stornierungsgrund angegeben." : "İptal nedeni belirtilmemiş.")}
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