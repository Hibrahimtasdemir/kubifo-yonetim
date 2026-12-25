import Link from "next/link";
import { getLocale } from "next-intl/server";
import { requireAnyRole } from "@/lib/auth";
import { hasPermission } from "@/lib/permissions";
import { supabaseAdmin } from "@/lib/supabase/admin";
import PageHeader from "@/components/ui/PageHeader";
import StatCard from "@/components/ui/StatCard";
import SectionCard from "@/components/ui/SectionCard";
import EmptyState from "@/components/ui/EmptyState";
import StatusPill from "@/components/ui/StatusPill";
import ToastNotification from "@/components/ui/ToastNotification";

type ExpenseStatus = "posted" | "cancelled";
type ExpenseStatusFilter = "all" | ExpenseStatus;
type ExpensePaymentMethodFilter = "" | "cash" | "manual_bank";

type Expense = {
  id: string;
  expense_date: string;
  amount: number | string;
  payment_method: string;
  payee_name: string;
  reference_number: string | null;
  note: string | null;
  status: ExpenseStatus;
  cancellation_reason: string | null;
  expense_categories: {
    name: string;
  } | null;
  expense_documents: {
    id: string;
  }[] | null;
};

type ExpensesPageProps = {
  searchParams: Promise<{
    month?: string;
    status?: string;
    paymentMethod?: string;
    category?: string;
    q?: string;
    success?: string;
    page?: string;
  }>;
};

const UNCATEGORIZED_FILTER = "__uncategorized__";
const EXPENSES_PER_PAGE = 5;

function getCurrentMonth() {
  const now = new Date();
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/Berlin",
    year: "numeric",
    month: "2-digit",
  }).formatToParts(now);

  const year =
    parts.find((part) => part.type === "year")?.value ??
    String(now.getFullYear());
  const month =
    parts.find((part) => part.type === "month")?.value ??
    String(now.getMonth() + 1).padStart(2, "0");

  return `${year}-${month}`;
}

function isValidMonth(value: string | undefined): value is string {
  return typeof value === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(value);
}

function isValidStatusFilter(
  value: string | undefined
): value is ExpenseStatusFilter {
  return value === "all" || value === "posted" || value === "cancelled";
}

function normalizePaymentMethod(
  value: string | undefined
): ExpensePaymentMethodFilter {
  return value === "cash" || value === "manual_bank" ? value : "";
}

function normalizePage(value: string | undefined) {
  if (!value || !/^\d+$/.test(value)) {
    return 1;
  }

  const parsed = Number(value);
  return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : 1;
}

function getMonthBounds(monthValue: string) {
  const [yearText, monthText] = monthValue.split("-");
  const year = Number(yearText);
  const month = Number(monthText);

  const firstDay = new Date(Date.UTC(year, month - 1, 1));
  const lastDay = new Date(Date.UTC(year, month, 0));

  return {
    monthStart: firstDay.toISOString().slice(0, 10),
    monthEnd: lastDay.toISOString().slice(0, 10),
  };
}

function formatMonth(monthValue: string, locale: string) {
  return new Intl.DateTimeFormat(locale === "de" ? "de-DE" : "tr-TR", {
    month: "long",
    year: "numeric",
  }).format(new Date(`${monthValue}-01T12:00:00`));
}

function formatDate(value: string, locale: string) {
  const date = new Date(`${value.slice(0, 10)}T12:00:00`);

  if (Number.isNaN(date.getTime())) {
    return "—";
  }

  return new Intl.DateTimeFormat(locale === "de" ? "de-DE" : "tr-TR", {
    dateStyle: "medium",
  }).format(date);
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
  return new Intl.NumberFormat("de-DE", {
    style: "currency",
    currency: "EUR",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(fromCents(toCents(amount)));
}

function normalizeSearchValue(value: string, locale: string) {
  return value
    .trim()
    .toLocaleLowerCase(locale === "de" ? "de-DE" : "tr-TR")
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "");
}

function paymentMethodLabel(paymentMethod: string, isGerman: boolean) {
  const labels: Record<string, string> = {
    cash: isGerman ? "Bar" : "Elden",
    manual_bank: isGerman ? "Manuelle Bankzahlung" : "Manuel Banka",
  };

  return labels[paymentMethod] ?? paymentMethod;
}

function paymentMethodTone(paymentMethod: string) {
  if (paymentMethod === "cash") {
    return "warning" as const;
  }

  if (paymentMethod === "manual_bank") {
    return "info" as const;
  }

  return "neutral" as const;
}

function expenseStatusLabel(status: ExpenseStatus, isGerman: boolean) {
  return status === "posted"
    ? isGerman
      ? "Gültig"
      : "Geçerli"
    : isGerman
      ? "Storniert"
      : "İptal edildi";
}

function expenseStatusTone(status: ExpenseStatus) {
  return status === "posted" ? ("success" as const) : ("danger" as const);
}

function filterLabel(status: ExpenseStatusFilter, isGerman: boolean) {
  const labels: Record<ExpenseStatusFilter, string> = {
    all: isGerman ? "Alle Einträge" : "Tüm kayıtlar",
    posted: isGerman ? "Gültige Ausgaben" : "Geçerli giderler",
    cancelled: isGerman ? "Stornierte Ausgaben" : "İptal edilen giderler",
  };

  return labels[status];
}

function getExpenseCategoryName(expense: Expense, isGerman: boolean) {
  return (
    expense.expense_categories?.name ??
    (isGerman ? "Keine Kategorie angegeben" : "Kategori belirtilmemiş")
  );
}

function matchesExpenseSearch(
  expense: Expense,
  query: string,
  locale: string,
  isGerman: boolean
) {
  if (!query) {
    return true;
  }

  const searchableValue = normalizeSearchValue(
    [
      expense.payee_name,
      expense.reference_number,
      expense.note,
      expense.cancellation_reason,
      getExpenseCategoryName(expense, isGerman),
      paymentMethodLabel(expense.payment_method, isGerman),
    ]
      .filter(Boolean)
      .join(" "),
    locale
  );

  return searchableValue.includes(normalizeSearchValue(query, locale));
}

function getExpenseToast(success: string | undefined, isGerman: boolean) {
  const messages: Record<
    string,
    {
      type: "success" | "error";
      title: string;
      description?: string;
    }
  > = {
    "expense-created": {
      type: "success",
      title: isGerman
        ? "Ausgabe wurde erfolgreich erfasst."
        : "Gider başarıyla kaydedildi.",
      description: isGerman
        ? "Die neue Ausgabe wurde in den Finanzsummen und im entsprechenden Kassen-/Bankkonto berücksichtigt."
        : "Yeni gider finans toplamlarına ve ilgili kasa/banka hesabına yansıtıldı.",
    },
    "expense-updated": {
      type: "success",
      title: isGerman
        ? "Ausgabe wurde erfolgreich aktualisiert."
        : "Gider başarıyla güncellendi.",
      description: isGerman
        ? "Finanzsummen, Kassen-/Banksaldo und Berichte werden anhand der neuen Angaben berechnet."
        : "Finans toplamları, kasa/banka bakiyesi ve raporlar yeni bilgilere göre hesaplanır.",
    },
    "expense-cancelled": {
      type: "success",
      title: isGerman ? "Ausgabe wurde storniert." : "Gider iptal edildi.",
      description: isGerman
        ? "Der Eintrag wurde nicht gelöscht; die Historie bleibt erhalten und die Ausgabe wurde aus den Finanzsummen entfernt."
        : "Kayıt silinmedi; işlem geçmişi korunarak finans toplamlarından çıkarıldı.",
    },
    "expense-not-found": {
      type: "error",
      title: isGerman
        ? "Ausgabeneintrag wurde nicht gefunden."
        : "Gider kaydı bulunamadı.",
      description: isGerman
        ? "Die gewünschte Ausgabe wurde möglicherweise gelöscht oder ist nicht mehr erreichbar."
        : "İşlem yapılmak istenen gider silinmiş veya artık erişilemiyor olabilir.",
    },
  };

  return success ? messages[success] ?? null : null;
}

function getPaginationPages(currentPage: number, totalPages: number) {
  const candidates = [1, currentPage - 1, currentPage, currentPage + 1, totalPages]
    .filter((page) => page >= 1 && page <= totalPages);

  return Array.from(new Set(candidates)).sort((a, b) => a - b);
}

function ExpenseCard({
  expense,
  selectedMonth,
  locale,
  isGerman,
}: {
  expense: Expense;
  selectedMonth: string;
  locale: string;
  isGerman: boolean;
}) {
  const isCancelled = expense.status === "cancelled";
  const documentCount = expense.expense_documents?.length ?? 0;

  return (
    <article
      className={`flex min-w-0 flex-col rounded-2xl border p-4 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md motion-reduce:transform-none sm:p-5 ${
        isCancelled
          ? "border-rose-300 bg-rose-50/30"
          : "border-slate-300 bg-white hover:border-[#264253]/40"
      }`}
    >
      <div className="flex min-w-0 items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <p className="text-xs font-black tracking-[0.12em] text-slate-500">
            {formatDate(expense.expense_date, locale)}
          </p>

          <h3 className="mt-2 break-words text-lg font-black leading-6 text-slate-950">
            {expense.payee_name}
          </h3>

          <p className="mt-1 break-words text-sm font-semibold text-slate-500">
            {getExpenseCategoryName(expense, isGerman)}
          </p>
        </div>

        <StatusPill
          tone={expenseStatusTone(expense.status)}
          shine={expense.status === "posted"}
          className="shrink-0"
        >
          {expenseStatusLabel(expense.status, isGerman)}
        </StatusPill>
      </div>

      <div className="mt-4 flex min-w-0 flex-wrap gap-2">
        <StatusPill tone={paymentMethodTone(expense.payment_method)}>
          {paymentMethodLabel(expense.payment_method, isGerman)}
        </StatusPill>

        {expense.reference_number && (
          <StatusPill tone="neutral">
            {isGerman ? "Beleg" : "Belge"}: {expense.reference_number}
          </StatusPill>
        )}

        <StatusPill tone={documentCount > 0 ? "success" : "warning"}>
          {documentCount > 0
            ? isGerman
              ? `Datei vorhanden: ${documentCount}`
              : `Belge var: ${documentCount}`
            : isGerman
              ? "Datei fehlt"
              : "Belge eksik"}
        </StatusPill>
      </div>

      <div className="mt-4 grid min-w-0 gap-3 sm:grid-cols-3">
        <div className="min-w-0 rounded-xl border border-slate-300 bg-slate-50 p-3 sm:col-span-2">
          <p className="text-[11px] font-black tracking-[0.12em] text-slate-500">
            {isGerman ? "BESCHREIBUNG / NOTIZ" : "AÇIKLAMA / NOT"}
          </p>
          <p className="mt-2 break-words text-sm leading-6 text-slate-700">
            {expense.note ??
              (isGerman ? "Keine Notiz vorhanden." : "Not girilmemiş.")}
          </p>
        </div>

        <div
          className={`min-w-0 rounded-xl border p-3 ${
            isCancelled
              ? "border-slate-300 bg-slate-100"
              : "border-red-300 bg-red-50"
          }`}
        >
          <p
            className={`text-[11px] font-black tracking-[0.12em] ${
              isCancelled ? "text-slate-500" : "text-red-700"
            }`}
          >
            {isGerman ? "BETRAG" : "TUTAR"}
          </p>
          <p
            className={`mt-2 break-words text-xl font-black tabular-nums ${
              isCancelled ? "text-slate-500 line-through" : "text-red-800"
            }`}
          >
            {formatEuro(expense.amount)}
          </p>
        </div>
      </div>

      {expense.cancellation_reason && (
        <div className="mt-3 min-w-0 rounded-xl border border-rose-300 bg-rose-50 p-3">
          <p className="text-[11px] font-black tracking-[0.12em] text-rose-700">
            {isGerman ? "STORNIERUNGSGRUND" : "İPTAL GEREKÇESİ"}
          </p>
          <p className="mt-1 break-words text-sm leading-6 text-rose-800">
            {expense.cancellation_reason}
          </p>
        </div>
      )}

      <div className="mt-4 grid min-w-0 gap-2 sm:grid-cols-3">
        <Link
          href={`/giderler/${expense.id}?month=${selectedMonth}`}
          className="inline-flex min-h-10 items-center justify-center rounded-xl border border-[#264253]/30 bg-[#edf4f7] px-4 py-2 text-center text-sm font-bold text-[#264253] transition hover:border-[#264253]/40 hover:bg-[#dfecef]"
        >
          {isGerman ? "Ausgabendetails" : "Gider Detayı"}
        </Link>

        {expense.status === "posted" ? (
          <>
            <Link
              href={`/giderler/${expense.id}/duzenle?month=${selectedMonth}`}
              className="inline-flex min-h-10 items-center justify-center rounded-xl border border-slate-300 bg-white px-4 py-2 text-center text-sm font-bold text-slate-700 transition hover:border-slate-400 hover:bg-slate-50"
            >
              {isGerman ? "Ausgabe bearbeiten" : "Gideri Düzenle"}
            </Link>

            <Link
              href={`/giderler/${expense.id}/iptal?month=${selectedMonth}`}
              className="inline-flex min-h-10 items-center justify-center rounded-xl border border-red-300 bg-red-50 px-4 py-2 text-center text-sm font-bold text-red-700 transition hover:border-red-400 hover:bg-red-100"
            >
              {isGerman ? "Ausgabe stornieren" : "Gideri İptal Et"}
            </Link>
          </>
        ) : (
          <>
            <span className="inline-flex min-h-10 items-center justify-center rounded-xl border border-slate-200 bg-slate-100 px-4 py-2 text-center text-sm font-semibold text-slate-400">
              {isGerman ? "Nicht bearbeitbar" : "Düzenlenemez"}
            </span>
            <span className="inline-flex min-h-10 items-center justify-center rounded-xl border border-slate-200 bg-slate-100 px-4 py-2 text-center text-sm font-semibold text-slate-400">
              {isGerman ? "Keine weitere Aktion" : "Başka işlem yok"}
            </span>
          </>
        )}
      </div>
    </article>
  );
}

export default async function ExpensesPage({
  searchParams,
}: ExpensesPageProps) {
  const currentUser = await requireAnyRole("admin", "finance");

const canManageExpenseCategories = hasPermission(
  currentUser.role,
  "finance.expenseCategories.manage",
);

  const locale = await getLocale();
  const isGerman = locale === "de";

  const {
    month,
    status,
    paymentMethod,
    category,
    q,
    success,
    page,
  } = await searchParams;

  const selectedMonth = isValidMonth(month) ? month : getCurrentMonth();
  const selectedStatus = isValidStatusFilter(status) ? status : "all";
  const selectedPaymentMethod = normalizePaymentMethod(paymentMethod);
  const rawSearchQuery = q?.trim() ?? "";

  const { monthStart, monthEnd } = getMonthBounds(selectedMonth);

  const { data, error } = await supabaseAdmin
    .from("expenses")
    .select(
      "id, expense_date, amount, payment_method, payee_name, reference_number, note, status, cancellation_reason, expense_categories(name), expense_documents(id)"
    )
    .gte("expense_date", monthStart)
    .lte("expense_date", monthEnd)
    .order("expense_date", { ascending: false })
    .order("created_at", { ascending: false });

  if (error) {
    console.error("[Gider listesi alınamadı]", error);
  }

  const expenses = (data ?? []) as unknown as Expense[];

  const categoryOptions = Array.from(
    new Set(
      expenses
        .map((expense) => expense.expense_categories?.name)
        .filter((value): value is string => Boolean(value))
    )
  ).sort((first, second) => first.localeCompare(second, "tr-TR"));

  const hasUncategorizedExpense = expenses.some(
    (expense) => !expense.expense_categories?.name
  );

  const rawSelectedCategory = category?.trim() ?? "";
  const selectedCategory =
    rawSelectedCategory === UNCATEGORIZED_FILTER && hasUncategorizedExpense
      ? UNCATEGORIZED_FILTER
      : categoryOptions.includes(rawSelectedCategory)
        ? rawSelectedCategory
        : "";

  const filteredExpenses = expenses.filter((expense) => {
    const matchesStatus =
      selectedStatus === "all" || expense.status === selectedStatus;
    const matchesMethod =
      !selectedPaymentMethod ||
      expense.payment_method === selectedPaymentMethod;
    const categoryName = expense.expense_categories?.name;
    const matchesCategory =
      !selectedCategory ||
      (selectedCategory === UNCATEGORIZED_FILTER
        ? !categoryName
        : categoryName === selectedCategory);

    return (
      matchesStatus &&
      matchesMethod &&
      matchesCategory &&
      matchesExpenseSearch(
        expense,
        rawSearchQuery,
        locale,
        isGerman
      )
    );
  });

  const requestedPage = normalizePage(page);
  const totalPages = Math.max(
    1,
    Math.ceil(filteredExpenses.length / EXPENSES_PER_PAGE)
  );
  const currentPage = Math.min(requestedPage, totalPages);
  const firstExpenseIndex = (currentPage - 1) * EXPENSES_PER_PAGE;
  const pageExpenses = filteredExpenses.slice(
    firstExpenseIndex,
    firstExpenseIndex + EXPENSES_PER_PAGE
  );
  const firstVisibleNumber =
    filteredExpenses.length > 0 ? firstExpenseIndex + 1 : 0;
  const lastVisibleNumber = firstExpenseIndex + pageExpenses.length;

  const desktopLeftExpenses = pageExpenses.filter(
    (_, index) => index % 2 === 0
  );
  const desktopRightExpenses = pageExpenses.filter(
    (_, index) => index % 2 === 1
  );

  const buildPageHref = (targetPage: number) => {
    const params = new URLSearchParams();

    params.set("month", selectedMonth);
    if (selectedStatus !== "all") params.set("status", selectedStatus);
    if (selectedPaymentMethod) params.set("paymentMethod", selectedPaymentMethod);
    if (selectedCategory) params.set("category", selectedCategory);
    if (rawSearchQuery) params.set("q", rawSearchQuery);
    if (targetPage > 1) params.set("page", String(targetPage));

    return `/giderler?${params.toString()}`;
  };

  const postedExpenses = filteredExpenses.filter(
    (expense) => expense.status === "posted"
  );
  const cancelledExpenses = filteredExpenses.filter(
    (expense) => expense.status === "cancelled"
  );

  const totalExpense = fromCents(
    postedExpenses.reduce(
      (total, expense) => total + toCents(expense.amount),
      0
    )
  );

  const cashExpenseTotal = fromCents(
    postedExpenses
      .filter((expense) => expense.payment_method === "cash")
      .reduce((total, expense) => total + toCents(expense.amount), 0)
  );

  const bankExpenseTotal = fromCents(
    postedExpenses
      .filter((expense) => expense.payment_method === "manual_bank")
      .reduce((total, expense) => total + toCents(expense.amount), 0)
  );

  const categoryCount = new Set(
    postedExpenses.map((expense) => getExpenseCategoryName(expense, isGerman))
  ).size;

  const hasActiveFilter = Boolean(
    rawSearchQuery ||
      selectedPaymentMethod ||
      selectedCategory ||
      selectedStatus !== "all"
  );

  const expenseToast = getExpenseToast(success, isGerman);
  const paginationPages = getPaginationPages(currentPage, totalPages);

  const expenseSummaryCards = [
    {
      title: isGerman ? "GESAMTAUSGABEN" : "TOPLAM GİDER",
      value: formatEuro(totalExpense),
      description: isGerman
        ? `${formatMonth(selectedMonth, locale)} Zeitraum und gültige Ausgaben in den aktiven Filtern`
        : `${formatMonth(selectedMonth, locale)} dönemi ve aktif filtrelerdeki geçerli giderler`,
      tone: "red",
    },
    {
      title: isGerman ? "GÜLTIGE EINTRÄGE" : "GEÇERLİ KAYIT",
      value: postedExpenses.length.toString(),
      description: isGerman
        ? `${categoryCount} verschiedene Ausgabenkategorien`
        : `${categoryCount} farklı gider kategorisi`,
      tone: "slate",
    },
    {
      title: isGerman ? "BAR BEZAHLT" : "ELDEN ÖDENEN",
      value: formatEuro(cashExpenseTotal),
      description: isGerman
        ? "Gültige Ausgaben aus der Kasse"
        : "Kasa üzerinden yapılan geçerli giderler",
      tone: "amber",
    },
    {
      title: isGerman ? "ÜBER BANK BEZAHLT" : "BANKADAN ÖDENEN",
      value: formatEuro(bankExpenseTotal),
      description: isGerman
        ? "Gültige Ausgaben über manuelle Bankzahlung"
        : "Manuel banka yöntemiyle yapılan geçerli giderler",
      tone: "brand",
    },
  ] as const;

  const renderExpenseCard = (expense: Expense) => (
    <ExpenseCard
      key={expense.id}
      expense={expense}
      selectedMonth={selectedMonth}
      locale={locale}
      isGerman={isGerman}
    />
  );

  return (
    <main className="min-h-screen bg-transparent p-4 text-slate-900 sm:p-6 md:p-8">
      <div className="mx-auto max-w-[1320px]">
        <PageHeader
          eyebrow={isGerman ? "FINANZVERWALTUNG" : "FİNANS YÖNETİMİ"}
          title={isGerman ? "Ausgabenverwaltung" : "Gider Yönetimi"}
          description={
            isGerman
              ? "Vereinsausgaben nach Kategorie, Zahlungsmethode, Belegdaten und Verlauf verwalten."
              : "Dernek giderlerini kategori, ödeme yöntemi, belge bilgileri ve işlem geçmişiyle takip et."
          }
          actions={
            <>
              <Link
                href={`/finans-raporlari?month=${selectedMonth}`}
                className="inline-flex min-h-11 items-center justify-center rounded-xl border border-[#264253]/30 bg-[#edf4f7] px-4 py-3 text-center text-sm font-black text-[#264253] transition hover:bg-[#dfecef]"
              >
                {isGerman ? "Finanzbericht" : "Finans Raporu"}
              </Link>

              {canManageExpenseCategories && (
  <Link
    href="/giderler/kategoriler"
    className="inline-flex min-h-11 items-center justify-center rounded-xl border border-slate-300 bg-white px-4 py-3 text-center text-sm font-bold text-slate-700 transition hover:border-slate-400 hover:bg-slate-50"
  >
    {isGerman ? "Kategorien" : "Kategoriler"}
  </Link>
)}

              <Link
                href="/giderler/yeni"
                className="inline-flex min-h-11 items-center justify-center rounded-xl bg-gradient-to-r from-[#264253] to-[#31596f] px-4 py-3 text-center text-sm font-black text-white shadow-sm transition hover:from-[#1d3542] hover:to-[#264253]"
              >
                {isGerman ? "+ Neue Ausgabe" : "+ Yeni Gider"}
              </Link>
            </>
          }
        />

        {expenseToast && (
          <ToastNotification
            type={expenseToast.type}
            title={expenseToast.title}
            description={expenseToast.description}
          />
        )}

        {error && (
          <div
            role="alert"
            className="mb-6 rounded-2xl border border-red-300 bg-red-50 p-4 text-red-800"
          >
            <p className="font-bold">
              {isGerman
                ? "Ausgabenliste konnte nicht geladen werden."
                : "Gider listesi alınamadı."}
            </p>
            <p className="mt-1 text-sm leading-6">
              {isGerman
                ? "Bitte prüfe die Fehlermeldung im Terminal."
                : "Terminaldeki hata mesajını kontrol et."}
            </p>
          </div>
        )}

        <section className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {expenseSummaryCards.map((card) => (
            <StatCard
              key={card.title}
              title={card.title}
              value={card.value}
              description={card.description}
              tone={card.tone}
            />
          ))}
        </section>

        <SectionCard
          className="mb-6"
          eyebrow={isGerman ? "SUCHE UND FILTER" : "ARAMA VE FİLTRELEME"}
          title={isGerman ? "Ausgaben finden" : "Gider kayıtlarını bul"}
          description={
            isGerman
              ? "Nach Zeitraum, Status, Zahlungsmethode, Kategorie, Zahlungsempfänger oder Belegnummer filtern."
              : "Dönem, durum, ödeme yöntemi, kategori, ödeme yapılan kişi veya belge numarasıyla filtrele."
          }
        >
          <form
            method="get"
            className="grid min-w-0 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-[minmax(250px,1.4fr)_165px_180px_minmax(190px,0.9fr)_180px]"
          >
            <div className="min-w-0">
              <label
                htmlFor="q"
                className="mb-2 block text-sm font-black text-slate-700"
              >
                {isGerman ? "Ausgabe suchen" : "Gider ara"}
              </label>
              <input
                id="q"
                name="q"
                type="search"
                defaultValue={rawSearchQuery}
                placeholder={
                  isGerman
                    ? "Empfänger, Belegnummer, Kategorie oder Notiz"
                    : "Ödeme yapılan, belge no, kategori veya not"
                }
                className="h-12 w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm outline-none transition placeholder:text-slate-500 focus:border-[#264253] focus:ring-4 focus:ring-[#264253]/10"
              />
            </div>

            <div className="min-w-0">
              <label
                htmlFor="month"
                className="mb-2 block text-sm font-black text-slate-700"
              >
                {isGerman ? "Ausgabenzeitraum" : "Gider dönemi"}
              </label>
              <input
                id="month"
                name="month"
                type="month"
                defaultValue={selectedMonth}
                className="h-12 w-full rounded-xl border border-slate-300 bg-white px-3 py-3 text-sm outline-none transition focus:border-[#264253] focus:ring-4 focus:ring-[#264253]/10"
              />
            </div>

            <div className="min-w-0">
              <label
                htmlFor="status"
                className="mb-2 block text-sm font-black text-slate-700"
              >
                {isGerman ? "Eintragsstatus" : "Kayıt durumu"}
              </label>
              <select
                id="status"
                name="status"
                defaultValue={selectedStatus}
                className="h-12 w-full rounded-xl border border-slate-300 bg-white px-3 py-3 text-sm outline-none transition focus:border-[#264253] focus:ring-4 focus:ring-[#264253]/10"
              >
                <option value="all">
                  {isGerman ? "Alle Einträge" : "Tüm kayıtlar"}
                </option>
                <option value="posted">
                  {isGerman ? "Nur gültige" : "Yalnızca geçerli"}
                </option>
                <option value="cancelled">
                  {isGerman ? "Nur stornierte" : "Yalnızca iptal edilen"}
                </option>
              </select>
            </div>

            <div className="min-w-0">
              <label
                htmlFor="category"
                className="mb-2 block text-sm font-black text-slate-700"
              >
                {isGerman ? "Kategorie" : "Kategori"}
              </label>
              <select
                id="category"
                name="category"
                defaultValue={selectedCategory}
                className="h-12 w-full rounded-xl border border-slate-300 bg-white px-3 py-3 text-sm outline-none transition focus:border-[#264253] focus:ring-4 focus:ring-[#264253]/10"
              >
                <option value="">
                  {isGerman ? "Alle Kategorien" : "Tüm kategoriler"}
                </option>
                {categoryOptions.map((categoryName) => (
                  <option key={categoryName} value={categoryName}>
                    {categoryName}
                  </option>
                ))}
                {hasUncategorizedExpense && (
                  <option value={UNCATEGORIZED_FILTER}>
                    {isGerman
                      ? "Keine Kategorie angegeben"
                      : "Kategori belirtilmemiş"}
                  </option>
                )}
              </select>
            </div>

            <div className="min-w-0">
              <label
                htmlFor="paymentMethod"
                className="mb-2 block text-sm font-black text-slate-700"
              >
                {isGerman ? "Zahlungsmethode" : "Ödeme yöntemi"}
              </label>
              <select
                id="paymentMethod"
                name="paymentMethod"
                defaultValue={selectedPaymentMethod}
                className="h-12 w-full rounded-xl border border-slate-300 bg-white px-3 py-3 text-sm outline-none transition focus:border-[#264253] focus:ring-4 focus:ring-[#264253]/10"
              >
                <option value="">
                  {isGerman ? "Alle Methoden" : "Tüm yöntemler"}
                </option>
                <option value="cash">{isGerman ? "Bar" : "Elden"}</option>
                <option value="manual_bank">
                  {isGerman ? "Manuelle Bankzahlung" : "Manuel Banka"}
                </option>
              </select>
            </div>

            <div className="flex min-w-0 flex-col gap-2 sm:col-span-2 sm:flex-row lg:col-span-3 xl:col-span-5 xl:justify-end">
              {hasActiveFilter && (
                <Link
                  href={`/giderler?month=${selectedMonth}`}
                  className="iinline-flex h-12 items-center justify-center rounded-xl border border-slate-300 bg-white px-5 py-3 text-sm font-bold text-slate-700 transition hover:border-slate-400 hover:bg-slate-50"
                >
                  {isGerman ? "Filter zurücksetzen" : "Filtreleri Temizle"}
                </Link>
              )}

              <button
                type="submit"
                className="inline-flex h-12 items-center justify-center rounded-xl bg-gradient-to-r from-[#264253] to-[#31596f] px-6 py-3 text-sm font-black text-white shadow-sm transition hover:from-[#1d3542] hover:to-[#264253]"
              >
                {isGerman ? "Filtern" : "Filtrele"}
              </button>
            </div>
          </form>
        </SectionCard>

        <SectionCard
          eyebrow={isGerman ? "AUSGABENLISTE" : "GİDER LİSTESİ"}
          title={
            isGerman
              ? `${formatMonth(selectedMonth, locale)} Ausgaben`
              : `${formatMonth(selectedMonth, locale)} Giderleri`
          }
          description={
            filteredExpenses.length > 0
              ? isGerman
                ? `${firstVisibleNumber}–${lastVisibleNumber} von ${filteredExpenses.length} Ausgaben werden angezeigt. Stornierte Ausgaben werden nicht in die Finanzsummen einbezogen.`
                : `${filteredExpenses.length} kaydın ${firstVisibleNumber}–${lastVisibleNumber} arası gösteriliyor. İptal edilmiş giderler finans toplamlarına dâhil edilmez.`
              : hasActiveFilter
                ? isGerman
                  ? "Keine Ausgabe entspricht den aktiven Filtern."
                  : "Aktif filtrelere uygun gider kaydı bulunamadı."
                : isGerman
                  ? `${filterLabel(selectedStatus, isGerman)} werden angezeigt.`
                  : `${filterLabel(selectedStatus, isGerman)} gösteriliyor.`
          }
          actions={
            <>
              <StatusPill tone="success">
                {isGerman ? "Gültig" : "Geçerli"}: {postedExpenses.length}
              </StatusPill>
              <StatusPill
                tone={cancelledExpenses.length > 0 ? "danger" : "neutral"}
              >
                {isGerman ? "Storniert" : "İptal"}: {cancelledExpenses.length}
              </StatusPill>
              <StatusPill tone="info">
                {isGerman ? "Treffer" : "Sonuç"}: {filteredExpenses.length}
              </StatusPill>
            </>
          }
        >
          {filteredExpenses.length > 0 ? (
            <>
              <div className="flex min-w-0 flex-col gap-4 xl:hidden">
                {pageExpenses.map(renderExpenseCard)}
              </div>

              <div className="hidden min-w-0 items-start gap-4 xl:grid xl:grid-cols-2">
                <div className="flex min-w-0 flex-col gap-4">
                  {desktopLeftExpenses.map(renderExpenseCard)}
                </div>
                <div className="flex min-w-0 flex-col gap-4">
                  {desktopRightExpenses.map(renderExpenseCard)}
                </div>
              </div>

              {totalPages > 1 && (
                <nav
                  aria-label={
                    isGerman ? "Seitennavigation" : "Sayfa navigasyonu"
                  }
                  className="mt-5 flex flex-col gap-3 rounded-2xl border border-slate-300 bg-slate-50 p-4 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div>
                    <p className="text-sm font-black text-slate-700">
                      {isGerman
                        ? `Seite ${currentPage} von ${totalPages}`
                        : `Sayfa ${currentPage} / ${totalPages}`}
                    </p>
                    <p className="mt-1 text-xs font-semibold text-slate-500">
                      {isGerman
                        ? `${firstVisibleNumber}–${lastVisibleNumber} von ${filteredExpenses.length} Einträgen`
                        : `${filteredExpenses.length} kaydın ${firstVisibleNumber}–${lastVisibleNumber} arası`}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      href={buildPageHref(Math.max(1, currentPage - 1))}
                      aria-disabled={currentPage === 1}
                      tabIndex={currentPage === 1 ? -1 : undefined}
                      className={`inline-flex min-h-10 items-center justify-center rounded-xl border px-4 py-2 text-sm font-bold transition ${
                        currentPage === 1
                          ? "pointer-events-none border-slate-200 bg-slate-100 text-slate-500"
                          : "border-slate-300 bg-white text-slate-700 hover:border-slate-400 hover:bg-slate-100"
                      }`}
                    >
                      {isGerman ? "Zurück" : "Önceki"}
                    </Link>

                    {paginationPages.map((pageNumber, index) => {
                      const previousPage = paginationPages[index - 1];
                      const showGap =
                        previousPage && pageNumber - previousPage > 1;

                      return (
                        <span key={pageNumber} className="contents">
                          {showGap && (
                            <span className="inline-flex h-10 min-w-6 items-center justify-center text-sm font-bold text-slate-500">
                              …
                            </span>
                          )}
                          <Link
                            href={buildPageHref(pageNumber)}
                            aria-current={
                              pageNumber === currentPage ? "page" : undefined
                            }
                            className={`inline-flex h-10 min-w-10 items-center justify-center rounded-xl border px-3 text-sm font-black transition ${
                              pageNumber === currentPage
                                ? "border-[#264253] bg-[#264253] text-white shadow-sm"
                                : "border-slate-300 bg-white text-slate-700 hover:border-slate-400 hover:bg-slate-100"
                            }`}
                          >
                            {pageNumber}
                          </Link>
                        </span>
                      );
                    })}

                    <Link
                      href={buildPageHref(
                        Math.min(totalPages, currentPage + 1)
                      )}
                      aria-disabled={currentPage === totalPages}
                      tabIndex={currentPage === totalPages ? -1 : undefined}
                      className={`inline-flex min-h-10 items-center justify-center rounded-xl border px-4 py-2 text-sm font-bold transition ${
                        currentPage === totalPages
                          ? "pointer-events-none border-slate-200 bg-slate-100 text-slate-500"
                          : "border-slate-300 bg-white text-slate-700 hover:border-slate-400 hover:bg-slate-100"
                      }`}
                    >
                      {isGerman ? "Weiter" : "Sonraki"}
                    </Link>
                  </div>
                </nav>
              )}
            </>
          ) : (
            <EmptyState
              title={
                hasActiveFilter
                  ? isGerman
                    ? "Keine passenden Ausgaben gefunden"
                    : "Filtreye uygun gider bulunamadı"
                  : isGerman
                    ? "Keine Ausgaben gefunden"
                    : "Gider kaydı bulunamadı"
              }
              description={
                hasActiveFilter
                  ? isGerman
                    ? `${formatMonth(selectedMonth, locale)} Zeitraum: Für die ausgewählten Filter sind keine Ausgaben vorhanden.`
                    : `${formatMonth(selectedMonth, locale)} dönemi ve seçilen filtreler için gösterilecek gider kaydı bulunmuyor.`
                  : isGerman
                    ? `${formatMonth(selectedMonth, locale)} Zeitraum: Noch keine Ausgaben vorhanden.`
                    : `${formatMonth(selectedMonth, locale)} dönemi için henüz gider kaydı bulunmuyor.`
              }
              action={
                hasActiveFilter ? (
                  <Link
                    href={`/giderler?month=${selectedMonth}`}
                    className="inline-flex min-h-11 items-center justify-center rounded-xl border border-slate-300 bg-white px-5 py-3 font-bold text-slate-700 transition hover:border-slate-400 hover:bg-slate-50"
                  >
                    {isGerman ? "Filter zurücksetzen" : "Filtreleri Temizle"}
                  </Link>
                ) : (
                  <Link
                    href="/giderler/yeni"
                    className="inline-flex min-h-11 items-center justify-center rounded-xl bg-gradient-to-r from-[#264253] to-[#31596f] px-5 py-3 font-black text-white shadow-sm transition hover:from-[#1d3542] hover:to-[#264253]"
                  >
                    {isGerman ? "+ Neue Ausgabe" : "+ Yeni Gider Ekle"}
                  </Link>
                )
              }
            />
          )}
        </SectionCard>
      </div>
    </main>
  );
}
