import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { requirePermission } from "@/lib/auth";
import { hasPermission } from "@/lib/permissions";
import { supabaseAdmin } from "@/lib/supabase/admin";
import PageHeader from "@/components/ui/PageHeader";
import StatCard from "@/components/ui/StatCard";
import SectionCard from "@/components/ui/SectionCard";
import ToastNotification from "@/components/ui/ToastNotification";
import StatusPill from "@/components/ui/StatusPill";
import EmptyState from "@/components/ui/EmptyState";

type AssociationMember = {
  id: string;
  member_number: string | null;
  first_name: string;
  last_name: string;
  phone: string | null;
  email: string | null;
  city: string | null;
  joined_date: string;
  membership_fee_amount?: number | string;
  membership_fee_period?: "monthly" | "yearly";
  status: "active" | "inactive";
};

type MemberStatusFilter = "all" | "active" | "inactive";

type MembersPageProps = {
  searchParams: Promise<{
    success?: string;
    error?: string;
    q?: string;
    status?: string;
  }>;
};

function toNumber(value: number | string | null | undefined) {
  const numberValue = Number(value ?? 0);

  return Number.isFinite(numberValue) ? numberValue : 0;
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

function formatEuro(amount: number | string) {
  return new Intl.NumberFormat("de-DE", {
    style: "currency",
    currency: "EUR",
  }).format(toNumber(amount));
}

function periodLabel(period: AssociationMember["membership_fee_period"] | undefined, isGerman: boolean) {
  return period === "monthly"
    ? (isGerman ? "Monatlich" : "Aylık")
    : (isGerman ? "Jährlich" : "Yıllık");
}

function memberStatusLabel(status: AssociationMember["status"], isGerman: boolean) {
  return status === "active"
    ? (isGerman ? "Aktiv" : "Aktif")
    : (isGerman ? "Inaktiv" : "Pasif");
}

function memberStatusTone(status: AssociationMember["status"]) {
  return status === "active" ? ("success" as const) : ("neutral" as const);
}

function getExpectedYearlyFee(member: AssociationMember) {
  const amount = toNumber(member.membership_fee_amount);

  return member.membership_fee_period === "monthly" ? amount * 12 : amount;
}

function normalizeSearchValue(value: string, locale: string) {
  return value
    .trim()
    .toLocaleLowerCase(locale === "de" ? "de-DE" : "tr-TR")
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "");
}

function getStatusFilter(value?: string): MemberStatusFilter {
  if (value === "active" || value === "inactive") {
    return value;
  }

  return "all";
}

function matchesMemberSearch(member: AssociationMember, query: string, locale: string) {
  if (!query) {
    return true;
  }

  const normalizedQuery = normalizeSearchValue(query, locale);

  const searchableValue = normalizeSearchValue(
    [
      member.member_number,
      member.first_name,
      member.last_name,
      member.phone,
      member.email,
      member.city,
    ]
      .filter(Boolean)
      .join(" "),
    locale
  );

  return searchableValue.includes(normalizedQuery);
}

function getSuccessMessage(success: string | undefined, isGerman: boolean) {
  const messages: Record<string, string> = {
    "member-created": isGerman ? "Neues Mitglied wurde erfolgreich gespeichert." : "Yeni üye başarıyla kaydedildi.",
    "member-deleted": isGerman ? "Mitgliedseintrag wurde vollständig gelöscht." : "Üye kaydı tamamen silindi.",
    "member-archived":
      isGerman ? "Das Mitglied wurde archiviert. Die Finanzhistorie bleibt erhalten und der Eintrag wurde aus der aktiven Liste entfernt." : "Üye arşive alındı. Finansal geçmişi korundu ve aktif listeden çıkarıldı.",
  };

  return success ? messages[success] ?? null : null;
}

function getErrorMessage(error: string | undefined, isGerman: boolean) {
  const messages: Record<string, string> = {
    "member-not-found": isGerman ? "Mitgliedseintrag wurde nicht gefunden." : "Üye kaydı bulunamadı.",
    "member-delete-failed": isGerman ? "Mitglied konnte nicht gelöscht werden. Bitte erneut versuchen." : "Üye silinemedi. Lütfen tekrar dene.",
    "member-archive-failed":
      isGerman ? "Mitglied konnte nicht archiviert werden. Bitte erneut versuchen." : "Üye arşive alınamadı. Lütfen tekrar dene.",
  };

  return error
    ? messages[error] ?? (isGerman ? "Beim Vorgang ist ein Fehler aufgetreten." : "İşlem sırasında bir hata oluştu.")
    : null;
}

export default async function MembersPage({
  searchParams,
}: MembersPageProps) {
  const currentUser = await requirePermission("association.members.view");
  const tAudit = await getTranslations("FinalI18nAudit");
  const locale = await getLocale();
  const isGerman = locale === "de";
  const canManageMembers = hasPermission(
    currentUser.role,
    "association.members.manage"
  );
  const canViewFinancial = hasPermission(
    currentUser.role,
    "association.members.viewFinancial"
  );

  const {
    success,
    error: pageError,
    q,
    status,
  } = await searchParams;

  const query = q?.trim() ?? "";
  const statusFilter = getStatusFilter(status);

  const selectFields = canViewFinancial
    ? "id, member_number, first_name, last_name, phone, email, city, joined_date, membership_fee_amount, membership_fee_period, status"
    : "id, member_number, first_name, last_name, phone, email, city, joined_date, status";

  const { data, error } = await supabaseAdmin
    .from("association_members")
    .select(selectFields)
    .is("deleted_at", null)
    .order("status")
    .order("last_name")
    .order("first_name");

  if (error) {
    console.error("[Üyeler alınamadı]", error);
  }

  const members = (data ?? []) as unknown as AssociationMember[];
  const activeMembers = members.filter((member) => member.status === "active");
  const inactiveMembers = members.filter(
    (member) => member.status === "inactive"
  );

  const expectedYearlyMembershipFee = canViewFinancial
    ? activeMembers.reduce(
        (total, member) => total + getExpectedYearlyFee(member),
        0
      )
    : 0;

  const cityCount = new Set(
    members
      .map((member) => member.city?.trim())
      .filter((city): city is string => Boolean(city))
  ).size;

  const filteredMembers = members.filter((member) => {
    const statusMatches =
      statusFilter === "all" || member.status === statusFilter;

    return statusMatches && matchesMemberSearch(member, query, locale);
  });

  const successMessage = getSuccessMessage(success, isGerman);
  const errorMessage = getErrorMessage(pageError, isGerman);
  const hasActiveFilters = Boolean(query) || statusFilter !== "all";

  return (
    <main className="min-h-screen bg-slate-100 p-4 text-slate-900 sm:p-6 md:p-8">
      <div className="mx-auto max-w-[1500px]">
        <PageHeader
          eyebrow={isGerman ? "VEREINSMITGLIEDER" : "DERNEK ÜYELERİ"}
          title={isGerman ? "Mitgliederliste" : "Üye Listesi"}
          description={
            canManageMembers
              ? (isGerman ? "Mitgliedseinträge, Kontaktdaten, Status und Beitragspläne zentral verwalten." : "Üye kayıtlarını, iletişim bilgilerini, durumlarını ve aidat planlarını tek ekrandan yönet.")
              : (isGerman ? "Grundlegende Kontakt- und Mitgliedschaftsdaten der Vereinsmitglieder schreibgeschützt anzeigen." : "Dernek üyelerinin temel iletişim ve üyelik durumlarını salt okunur olarak görüntüle.")
          }
          actions={
            canManageMembers ? (
              <Link
                href="/uyeler/yeni"
                className="inline-flex min-h-11 items-center justify-center rounded-xl bg-[#264253] px-5 py-3 text-center text-sm font-bold text-white transition hover:bg-[#1b3140]"
              >
                {isGerman ? "+ Neues Mitglied" : "+ Yeni Üye Ekle"}
              </Link>
            ) : (
              <StatusPill tone="info">{isGerman ? "Schreibgeschützt" : "Salt okunur"}</StatusPill>
            )
          }
        />

        {canManageMembers && successMessage && (
          <ToastNotification type="success" title={successMessage} />
        )}

        {canManageMembers && errorMessage && (
          <ToastNotification
            type="error"
            title={isGerman ? "Vorgang konnte nicht abgeschlossen werden." : "İşlem tamamlanamadı."}
            description={errorMessage}
          />
        )}

        {error && (
          <div
            role="alert"
            className="mb-6 rounded-2xl border border-red-200 bg-red-50 p-4 text-red-800"
          >
            <p className="font-bold">{isGerman ? "Mitglieder konnten nicht geladen werden." : "Üyeler alınamadı."}</p>
            <p className="mt-1 text-sm leading-6">
              {isGerman ? "Bitte prüfe die Fehlermeldung im Terminal." : "Terminaldeki hata mesajını kontrol et."}
            </p>
          </div>
        )}

        {!canManageMembers && (
          <div className="mb-6 rounded-2xl border border-blue-200 bg-blue-50 p-4 text-blue-800">
            <p className="font-bold">{isGerman ? "Schreibgeschützte Lehrkraftansicht" : "Salt okunur öğretmen görünümü"}</p>
            <p className="mt-1 text-sm leading-6">
              {isGerman ? "Beitragsbeträge und Verwaltungsaktionen werden in dieser Ansicht nicht angezeigt." : "Aidat tutarları ve yönetim işlemleri bu görünümde gösterilmez."}
            </p>
          </div>
        )}

        <section className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            title={isGerman ? "AKTIVE MITGLIEDER" : "AKTİF ÜYE"}
            value={activeMembers.length}
            description={isGerman ? "Personen mit aktiver Mitgliedschaft" : "Aktif üyelik kaydı bulunan kişiler"}
            tone="brand"
          />

          <StatCard
            title={isGerman ? "INAKTIVE MITGLIEDER" : "PASİF ÜYE"}
            value={inactiveMembers.length}
            description={isGerman ? "Inaktive Einträge mit erhaltener Historie" : "Geçmişi korunan pasif kayıtlar"}
            tone="amber"
          />

          <StatCard
            title={isGerman ? "GESAMTE EINTRÄGE" : "TOPLAM KAYIT"}
            value={members.length}
            description={isGerman ? "Alle nicht archivierten Mitgliedseinträge" : "Arşivlenmemiş tüm üye kayıtları"}
            tone="slate"
          />

          <StatCard
            title={canViewFinancial ? (isGerman ? "ERWARTETER JAHRESBEITRAG" : "YILLIK BEKLENEN AİDAT") : (isGerman ? "ANZAHL STÄDTE" : "ŞEHİR SAYISI")}
            value={
              canViewFinancial
                ? formatEuro(expectedYearlyMembershipFee)
                : cityCount
            }
            description={
              canViewFinancial
                ? (isGerman ? "Jährlicher Beitragsplan aktiver Mitglieder" : "Aktif üyelerin yıllık aidat planı")
                : (isGerman ? "Verschiedene Städte mit registrierten Mitgliedern" : "Üyelerin kayıtlı olduğu farklı şehirler")
            }
            tone={canViewFinancial ? "emerald" : "blue"}
          />
        </section>

        <SectionCard
          className="mb-6"
          eyebrow={isGerman ? "SUCHE UND FILTER" : "ARAMA VE FİLTRELEME"}
          title={isGerman ? "Mitglieder finden" : "Üye kayıtlarını bul"}
          description={isGerman ? "Nach Name, Mitgliedsnummer, Telefon, E-Mail oder Stadt suchen." : "İsim, üye numarası, telefon, e-posta veya şehir bilgisiyle arama yap."}
        >
          <form
            method="get"
            className="grid min-w-0 gap-3 lg:grid-cols-[minmax(0,1fr)_220px_auto]"
          >
            <div className="min-w-0">
              <label htmlFor="member-search" className="sr-only">
                {isGerman ? "Mitglied suchen" : "Üye ara"}
              </label>

              <input
                id="member-search"
                name="q"
                type="search"
                defaultValue={query}
                placeholder={isGerman ? "Name, Nummer, Telefon, E-Mail oder Stadt" : "Üye adı, numarası, telefon, e-posta veya şehir"}
                className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-[#264253] focus:ring-4 focus:ring-[#264253]/10"
              />
            </div>

            <div>
              <label htmlFor="member-status" className="sr-only">
                {isGerman ? "Mitgliedsstatus" : "Üye durumu"}
              </label>

              <select
                id="member-status"
                name="status"
                defaultValue={statusFilter}
                className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm font-semibold text-slate-800 outline-none transition focus:border-[#264253] focus:ring-4 focus:ring-[#264253]/10"
              >
                <option value="all">{tAudit("members.allStatuses")}</option>
                <option value="active">{tAudit("members.active")}</option>
                <option value="inactive">{tAudit("members.inactive")}</option>
              </select>
            </div>

            <div className="flex min-w-0 flex-col gap-2 sm:flex-row lg:justify-end">
              <button
                type="submit"
                className="inline-flex min-h-11 items-center justify-center rounded-xl bg-[#264253] px-5 py-3 text-sm font-bold text-white transition hover:bg-[#1b3140]"
              >
                {isGerman ? "Filtern" : "Filtrele"}
              </button>

              {hasActiveFilters && (
                <Link
                  href="/uyeler"
                  className="inline-flex min-h-11 items-center justify-center rounded-xl border border-slate-200 bg-white px-5 py-3 text-sm font-bold text-slate-700 transition hover:bg-slate-50"
                >
                  {isGerman ? "Zurücksetzen" : "Temizle"}
                </Link>
              )}
            </div>
          </form>
        </SectionCard>

        <SectionCard
          eyebrow={isGerman ? "MITGLIEDERLISTE" : "ÜYE LİSTESİ"}
          title={isGerman ? "Registrierte Mitglieder" : "Kayıtlı Üyeler"}
          description={
            hasActiveFilters
              ? (isGerman ? `${filteredMembers.length} Einträge entsprechen dem Filter.` : `${filteredMembers.length} kayıt filtreye uyuyor.`)
              : (isGerman ? "Alle nicht archivierten aktiven und inaktiven Mitgliedseinträge." : "Arşivlenmemiş aktif ve pasif tüm üye kayıtları.")
          }
          actions={
            <StatusPill tone="info">
              {filteredMembers.length} {isGerman ? "Einträge" : "kayıt"}
            </StatusPill>
          }
        >
          {filteredMembers.length > 0 ? (
            <div className="grid min-w-0 gap-4 md:grid-cols-2 2xl:grid-cols-3">
              {filteredMembers.map((member) => {
                const memberFullName =
                  `${member.first_name} ${member.last_name}`.trim();
                const expectedYearlyFee = getExpectedYearlyFee(member);

                return (
                  <article
                    key={member.id}
                    className="flex min-w-0 flex-col rounded-2xl border border-slate-200 bg-white p-4 transition hover:-translate-y-0.5 hover:border-blue-200 hover:shadow-md motion-reduce:transform-none sm:p-5"
                  >
                    <div className="flex min-w-0 items-start justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <p className="break-words font-mono text-xs font-black tracking-wider text-slate-400">
                          {member.member_number ?? (isGerman ? "KEINE MITGLIEDS-NR." : "ÜYE NO YOK")}
                        </p>

                        {canManageMembers ? (
                          <Link
                            href={`/uyeler/${member.id}`}
                            className="mt-1 block break-words text-lg font-black leading-6 text-slate-950 transition hover:text-blue-700"
                          >
                            {memberFullName}
                          </Link>
                        ) : (
                          <h3 className="mt-1 break-words text-lg font-black leading-6 text-slate-950">
                            {memberFullName}
                          </h3>
                        )}
                      </div>

                      <StatusPill
                        tone={memberStatusTone(member.status)}
                        shine={member.status === "active"}
                        className="shrink-0"
                      >
                        {memberStatusLabel(member.status, isGerman)}
                      </StatusPill>
                    </div>

                    <dl className="mt-4 grid min-w-0 gap-3 sm:grid-cols-2">
                      <div className="min-w-0 rounded-xl bg-slate-50 p-3">
                        <dt className="text-[11px] font-black tracking-[0.12em] text-slate-400">
                          {isGerman ? "KONTAKT" : "İLETİŞİM"}
                        </dt>

                        <dd className="mt-2 min-w-0 text-sm">
                          {member.phone && (
                            <a
                              href={`tel:${member.phone}`}
                              className="block break-words font-bold text-blue-700 hover:underline"
                            >
                              {member.phone}
                            </a>
                          )}

                          {member.email && (
                            <a
                              href={`mailto:${member.email}`}
                              className="mt-1 block break-all text-slate-600 hover:text-blue-700 hover:underline"
                            >
                              {member.email}
                            </a>
                          )}

                          {!member.phone && !member.email && (
                            <span className="text-slate-400">—</span>
                          )}
                        </dd>
                      </div>

                      <div className="min-w-0 rounded-xl bg-slate-50 p-3">
                        <dt className="text-[11px] font-black tracking-[0.12em] text-slate-400">
                          {isGerman ? "STADT / BEGINN" : "ŞEHİR / BAŞLANGIÇ"}
                        </dt>

                        <dd className="mt-2 break-words text-sm font-bold text-slate-800">
                          {member.city ?? "—"}
                        </dd>

                        <dd className="mt-1 text-xs text-slate-500">
                          {formatDate(member.joined_date, locale)}
                        </dd>
                      </div>
                    </dl>

                    {canViewFinancial &&
                      member.membership_fee_amount !== undefined && (
                        <div className="mt-3 rounded-xl border border-emerald-200 bg-emerald-50 p-3">
                          <div className="flex min-w-0 items-start justify-between gap-3">
                            <div className="min-w-0">
                              <p className="text-[11px] font-black tracking-[0.12em] text-emerald-700">
                                {isGerman ? "MITGLIEDSBEITRAG" : "ÜYELİK AİDATI"}
                              </p>

                              <p className="mt-1 break-words text-lg font-black tabular-nums text-emerald-900">
                                {formatEuro(member.membership_fee_amount)}
                              </p>

                              <p className="mt-1 text-xs font-semibold text-emerald-700">
                                {periodLabel(member.membership_fee_period, isGerman)}
                              </p>
                            </div>

                            <div className="min-w-0 text-right">
                              <p className="text-[11px] font-black tracking-[0.12em] text-emerald-700">
                                {isGerman ? "JAHRESPLAN" : "YILLIK PLAN"}
                              </p>

                              <p className="mt-1 break-words text-sm font-black tabular-nums text-emerald-900">
                                {formatEuro(expectedYearlyFee)}
                              </p>
                            </div>
                          </div>
                        </div>
                      )}

                    {canManageMembers && (
                      <div className="mt-auto grid gap-2 pt-4 sm:grid-cols-2">
                        <Link
                          href={`/uyeler/${member.id}`}
                          className="inline-flex min-h-10 items-center justify-center rounded-xl bg-blue-600 px-4 py-2 text-sm font-bold text-white transition hover:bg-blue-700"
                        >
                          {isGerman ? "Mitglieddetails" : "Üye Detayı"}
                        </Link>

                        <Link
                          href={`/uyeler/${member.id}/sil`}
                          className="inline-flex min-h-10 items-center justify-center rounded-xl border border-rose-200 bg-rose-50 px-4 py-2 text-sm font-bold text-rose-700 transition hover:bg-rose-100"
                        >
                          {isGerman ? "Löschen / Prüfen" : "Sil / Kontrol Et"}
                        </Link>
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          ) : (
            <EmptyState
              title={
                hasActiveFilters
                  ? (isGerman ? "Keine passenden Mitglieder gefunden" : "Filtreye uygun üye bulunamadı")
                  : (isGerman ? "Noch keine Mitglieder vorhanden" : "Henüz üye kaydı bulunmuyor")
              }
              description={
                hasActiveFilters
                  ? (isGerman ? "Ändere den Suchtext oder Statusfilter und versuche es erneut." : "Arama metnini veya durum filtresini değiştirerek tekrar deneyebilirsin.")
                  : canManageMembers
                    ? (isGerman ? "Erfasse das erste Vereinsmitglied, um Mitgliedschaft und Beitragsverfolgung zu starten." : "İlk dernek üyesini kaydederek üyelik ve aidat takibini başlatabilirsin.")
                    : (isGerman ? "Keine Mitgliedseinträge zum Anzeigen vorhanden." : "Görüntülenecek üye kaydı bulunmuyor.")
              }
              action={
                hasActiveFilters ? (
                  <Link
                    href="/uyeler"
                    className="inline-flex min-h-11 items-center justify-center rounded-xl border border-slate-200 bg-white px-5 py-3 font-bold text-slate-700 transition hover:bg-slate-50"
                  >
                    {isGerman ? "Filter zurücksetzen" : "Filtreleri Temizle"}
                  </Link>
                ) : canManageMembers ? (
                  <Link
                    href="/uyeler/yeni"
                    className="inline-flex min-h-11 items-center justify-center rounded-xl bg-[#264253] px-5 py-3 font-bold text-white transition hover:bg-[#1b3140]"
                  >
                    + Yeni Üye Ekle
                  </Link>
                ) : undefined
              }
            />
          )}
        </SectionCard>
      </div>
    </main>
  );
}