import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { requirePermission } from "@/lib/auth";
import { hasPermission } from "@/lib/permissions";
import { supabaseAdmin } from "@/lib/supabase/admin";
import PageHeader from "@/components/ui/PageHeader";
import StatCard from "@/components/ui/StatCard";
import SectionCard from "@/components/ui/SectionCard";
import StatusPill from "@/components/ui/StatusPill";
import EmptyState from "@/components/ui/EmptyState";
import ToastNotification from "@/components/ui/ToastNotification";

type Donor = {
  id: string;
  donor_type: "person" | "organization";
  display_name: string;
  contact_person_name: string | null;
  phone: string | null;
  email: string | null;
  city: string | null;
  is_active: boolean;
};

type DonorTypeFilter = "all" | Donor["donor_type"];
type DonorStatusFilter = "all" | "active" | "inactive";

type DonorsPageProps = {
  searchParams: Promise<{
    success?: string;
    error?: string;
    q?: string;
    type?: string;
    status?: string;
  }>;
};

function donorTypeLabel(type: Donor["donor_type"], isGerman: boolean) {
  return type === "organization"
    ? (isGerman ? "Organisation" : "Kurum")
    : (isGerman ? "Person" : "Kişi");
}

function donorTypeTone(type: Donor["donor_type"]) {
  return type === "organization" ? ("violet" as const) : ("info" as const);
}

function donorStatusLabel(isActive: boolean, isGerman: boolean) {
  return isActive ? (isGerman ? "Aktiv" : "Aktif") : (isGerman ? "Inaktiv" : "Pasif");
}

function donorStatusTone(isActive: boolean) {
  return isActive ? ("success" as const) : ("neutral" as const);
}

function normalizeSearchValue(value: string, locale: string) {
  return value
    .trim()
    .toLocaleLowerCase(locale === "de" ? "de-DE" : "tr-TR")
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "");
}

function matchesDonorSearch(donor: Donor, query: string, locale: string) {
  if (!query) {
    return true;
  }

  const searchableValue = normalizeSearchValue(
    [
      donor.display_name,
      donor.contact_person_name,
      donor.phone,
      donor.email,
      donor.city,
    ]
      .filter(Boolean)
      .join(" "),
    locale
  );

  return searchableValue.includes(normalizeSearchValue(query, locale));
}

function getTypeFilter(value?: string): DonorTypeFilter {
  if (value === "person" || value === "organization") {
    return value;
  }

  return "all";
}

function getStatusFilter(value?: string): DonorStatusFilter {
  if (value === "active" || value === "inactive") {
    return value;
  }

  return "all";
}

function getSuccessMessage(success: string | undefined, isGerman: boolean) {
  const messages: Record<string, string> = {
    "donor-created": isGerman ? "Neuer Spender wurde erfolgreich gespeichert." : "Yeni bağışçı başarıyla kaydedildi.",
    "donor-deleted": isGerman ? "Spendereintrag wurde gelöscht." : "Bağışçı kaydı silindi.",
    "donor-updated": isGerman ? "Spenderdaten wurden erfolgreich aktualisiert." : "Bağışçı bilgileri başarıyla güncellendi.",
    "donor-archived": isGerman ? "Spender wurde deaktiviert." : "Bağışçı pasif duruma alındı.",
    "donor-restored": isGerman ? "Spender wurde wieder aktiviert." : "Bağışçı yeniden aktif hâle getirildi.",
  };

  return success ? messages[success] ?? null : null;
}

function getErrorMessage(error: string | undefined, isGerman: boolean) {
  const messages: Record<string, string> = {
    "donor-not-found": isGerman ? "Spendereintrag wurde nicht gefunden." : "Bağışçı kaydı bulunamadı.",
    "donor-delete-failed":
      isGerman ? "Spendereintrag konnte nicht gelöscht werden. Bitte erneut versuchen." : "Bağışçı kaydı silinemedi. Lütfen tekrar dene.",
    "donor-update-failed":
      isGerman ? "Spenderdaten konnten nicht aktualisiert werden. Bitte erneut versuchen." : "Bağışçı bilgileri güncellenemedi. Lütfen tekrar dene.",
  };

  return error
    ? messages[error] ?? (isGerman ? "Beim Vorgang ist ein Fehler aufgetreten." : "İşlem sırasında bir hata oluştu.")
    : null;
}

export default async function DonorsPage({
  searchParams,
}: DonorsPageProps) {
  const currentUser = await requirePermission("association.donors.view");
  const tAudit = await getTranslations("FinalI18nAudit");
  const locale = await getLocale();
  const isGerman = locale === "de";
  const canManageDonors = hasPermission(
    currentUser.role,
    "association.donors.manage"
  );

  const {
    success,
    error: pageError,
    q,
    type,
    status,
  } = await searchParams;

  const query = q?.trim() ?? "";
  const typeFilter = getTypeFilter(type);
  const statusFilter = getStatusFilter(status);

  const { data, error } = await supabaseAdmin
    .from("donors")
    .select(
      "id, donor_type, display_name, contact_person_name, phone, email, city, is_active"
    )
    .is("deleted_at", null)
    .order("is_active", {
      ascending: false,
    })
    .order("display_name");

  if (error) {
    console.error("[Bağışçılar alınamadı]", error);
  }

  const donors = (data ?? []) as Donor[];
  const activeDonors = donors.filter((donor) => donor.is_active);
  const inactiveDonors = donors.filter((donor) => !donor.is_active);
  const organizationCount = donors.filter(
    (donor) => donor.donor_type === "organization"
  ).length;
  const personCount = donors.filter(
    (donor) => donor.donor_type === "person"
  ).length;

  const filteredDonors = donors.filter((donor) => {
    const typeMatches =
      typeFilter === "all" || donor.donor_type === typeFilter;

    const statusMatches =
      statusFilter === "all" ||
      (statusFilter === "active" ? donor.is_active : !donor.is_active);

    return (
      typeMatches &&
      statusMatches &&
      matchesDonorSearch(donor, query, locale)
    );
  });

  const successMessage = getSuccessMessage(success, isGerman);
  const errorMessage = getErrorMessage(pageError, isGerman);
  const hasActiveFilters =
    Boolean(query) || typeFilter !== "all" || statusFilter !== "all";

  return (
    <main className="min-h-screen bg-slate-100 p-4 text-slate-900 sm:p-6 md:p-8">
      <div className="mx-auto max-w-[1500px]">
        <PageHeader
          eyebrow={isGerman ? "SPENDER" : "BAĞIŞÇILAR"}
          title={isGerman ? "Spenderliste" : "Bağışçı Listesi"}
          description={
            canManageDonors
              ? (isGerman ? "Kontakt-, Typ- und Aktivitätsdaten privater und institutioneller Spender zentral verwalten." : "Bağış yapan kişi ve kurumların iletişim, tür ve aktiflik bilgilerini tek ekrandan yönet.")
              : (isGerman ? "Private und institutionelle Spender des Vereins schreibgeschützt anzeigen." : "Derneğin kişi ve kurum bağışçılarını salt okunur olarak görüntüle.")
          }
          actions={
            canManageDonors ? (
              <Link
                href="/bagiscilar/yeni"
                className="inline-flex min-h-11 items-center justify-center rounded-xl bg-violet-600 px-5 py-3 text-center text-sm font-bold text-white transition hover:bg-violet-700"
              >
                {isGerman ? "+ Neuer Spender" : "+ Yeni Bağışçı Ekle"}
              </Link>
            ) : (
              <StatusPill tone="info">{isGerman ? "Schreibgeschützt" : "Salt okunur"}</StatusPill>
            )
          }
        />

        {canManageDonors && successMessage && (
          <ToastNotification type="success" title={successMessage} />
        )}

        {canManageDonors && errorMessage && (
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
            <p className="font-bold">{isGerman ? "Spender konnten nicht geladen werden." : "Bağışçılar alınamadı."}</p>
            <p className="mt-1 text-sm leading-6">
              {isGerman ? "Bitte prüfe die Fehlermeldung im Terminal." : "Terminaldeki hata mesajını kontrol et."}
            </p>
          </div>
        )}

        {!canManageDonors && (
          <div className="mb-6 rounded-2xl border border-blue-200 bg-blue-50 p-4 text-blue-800">
            <p className="font-bold">{isGerman ? "Schreibgeschützte Lehrkraftansicht" : "Salt okunur öğretmen görünümü"}</p>
            <p className="mt-1 text-sm leading-6">
              {isGerman ? "Erstellen, Bearbeiten und Löschen von Spendern ist in dieser Ansicht deaktiviert." : "Bağışçı oluşturma, düzenleme ve silme işlemleri bu görünümde kapalıdır."}
            </p>
          </div>
        )}

        <section className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            title={isGerman ? "AKTIVE SPENDER" : "AKTİF BAĞIŞÇI"}
            value={activeDonors.length}
            description={isGerman ? "Aktive private und institutionelle Einträge" : "Aktif kişi ve kurum kayıtları"}
            tone="violet"
          />

          <StatCard
            title={isGerman ? "INAKTIVE SPENDER" : "PASİF BAĞIŞÇI"}
            value={inactiveDonors.length}
            description={isGerman ? "Inaktive Einträge mit erhaltener Historie" : "Geçmişi korunan pasif kayıtlar"}
            tone="amber"
          />

          <StatCard
            title={isGerman ? "PRIVATE SPENDER" : "KİŞİ BAĞIŞÇI"}
            value={personCount}
            description={isGerman ? "Private Spendereinträge" : "Bireysel bağışçı kayıtları"}
            tone="brand"
          />

          <StatCard
            title={isGerman ? "INSTITUTIONELLE SPENDER" : "KURUM BAĞIŞÇI"}
            value={organizationCount}
            description={isGerman ? "Institutionelle Spendereinträge" : "Kurumsal bağışçı kayıtları"}
            tone="blue"
          />
        </section>

        <SectionCard
          className="mb-6"
          eyebrow={isGerman ? "SUCHE UND FILTER" : "ARAMA VE FİLTRELEME"}
          title={isGerman ? "Spender finden" : "Bağışçı kayıtlarını bul"}
          description={isGerman ? "Nach Spendername, Kontaktperson, Telefon, E-Mail oder Stadt suchen." : "Bağışçı adı, irtibat kişisi, telefon, e-posta veya şehir bilgisiyle arama yap."}
        >
          <form
            method="get"
            className="grid min-w-0 gap-3 xl:grid-cols-[minmax(0,1fr)_190px_190px_auto]"
          >
            <div className="min-w-0">
              <label htmlFor="donor-search" className="sr-only">
                {isGerman ? "Spender suchen" : "Bağışçı ara"}
              </label>

              <input
                id="donor-search"
                name="q"
                type="search"
                defaultValue={query}
                placeholder={isGerman ? "Spender, Kontaktperson, Telefon, E-Mail oder Stadt" : "Bağışçı, irtibat kişisi, telefon, e-posta veya şehir"}
                className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-violet-500 focus:ring-4 focus:ring-violet-500/10"
              />
            </div>

            <div>
              <label htmlFor="donor-type" className="sr-only">
                {isGerman ? "Spendertyp" : "Bağışçı türü"}
              </label>

              <select
                id="donor-type"
                name="type"
                defaultValue={typeFilter}
                className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm font-semibold text-slate-800 outline-none transition focus:border-violet-500 focus:ring-4 focus:ring-violet-500/10"
              >
                <option value="all">{tAudit("donors.allTypes")}</option>
                <option value="person">{tAudit("donors.person")}</option>
                <option value="organization">{isGerman ? "Organisation" : "Kurum"}</option>
              </select>
            </div>

            <div>
              <label htmlFor="donor-status" className="sr-only">
                {isGerman ? "Spenderstatus" : "Bağışçı durumu"}
              </label>

              <select
                id="donor-status"
                name="status"
                defaultValue={statusFilter}
                className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm font-semibold text-slate-800 outline-none transition focus:border-violet-500 focus:ring-4 focus:ring-violet-500/10"
              >
                <option value="all">{tAudit("donors.allStatuses")}</option>
                <option value="active">{tAudit("donors.active")}</option>
                <option value="inactive">{tAudit("donors.inactive")}</option>
              </select>
            </div>

            <div className="flex min-w-0 flex-col gap-2 sm:flex-row xl:justify-end">
              <button
                type="submit"
                className="inline-flex min-h-11 items-center justify-center rounded-xl bg-violet-600 px-5 py-3 text-sm font-bold text-white transition hover:bg-violet-700"
              >
                {isGerman ? "Filtern" : "Filtrele"}
              </button>

              {hasActiveFilters && (
                <Link
                  href="/bagiscilar"
                  className="inline-flex min-h-11 items-center justify-center rounded-xl border border-slate-200 bg-white px-5 py-3 text-sm font-bold text-slate-700 transition hover:bg-slate-50"
                >
                  {isGerman ? "Zurücksetzen" : "Temizle"}
                </Link>
              )}
            </div>
          </form>
        </SectionCard>

        <SectionCard
          eyebrow={isGerman ? "SPENDERLISTE" : "BAĞIŞÇI LİSTESİ"}
          title={isGerman ? "Registrierte Spender" : "Kayıtlı Bağışçılar"}
          description={
            hasActiveFilters
              ? (isGerman ? `${filteredDonors.length} Einträge entsprechen dem Filter.` : `${filteredDonors.length} kayıt filtreye uyuyor.`)
              : (isGerman ? "Alle nicht archivierten aktiven und inaktiven Spendereinträge." : "Arşivlenmemiş aktif ve pasif tüm bağışçı kayıtları.")
          }
          actions={
            <StatusPill tone="violet">
              {filteredDonors.length} {isGerman ? "Einträge" : "kayıt"}
            </StatusPill>
          }
        >
          {filteredDonors.length > 0 ? (
            <div className="grid min-w-0 gap-4 md:grid-cols-2 2xl:grid-cols-3">
              {filteredDonors.map((donor) => (
                <article
                  key={donor.id}
                  className="flex min-w-0 flex-col rounded-2xl border border-slate-200 bg-white p-4 transition hover:-translate-y-0.5 hover:border-violet-200 hover:shadow-md motion-reduce:transform-none sm:p-5"
                >
                  <div className="flex min-w-0 items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <StatusPill tone={donorTypeTone(donor.donor_type)}>
                        {donorTypeLabel(donor.donor_type, isGerman)}
                      </StatusPill>

                      {canManageDonors ? (
                        <Link
                          href={`/bagiscilar/${donor.id}`}
                          className="mt-2 block break-words text-lg font-black leading-6 text-slate-950 transition hover:text-violet-700"
                        >
                          {donor.display_name}
                        </Link>
                      ) : (
                        <h3 className="mt-2 break-words text-lg font-black leading-6 text-slate-950">
                          {donor.display_name}
                        </h3>
                      )}

                      {donor.contact_person_name && (
                        <p className="mt-1 break-words text-sm text-slate-500">
                          {isGerman ? "Kontakt" : "İrtibat"}:{" "}
                          <span className="font-bold text-slate-700">
                            {donor.contact_person_name}
                          </span>
                        </p>
                      )}
                    </div>

                    <StatusPill
                      tone={donorStatusTone(donor.is_active)}
                      shine={donor.is_active}
                      className="shrink-0"
                    >
                      {donorStatusLabel(donor.is_active, isGerman)}
                    </StatusPill>
                  </div>

                  <dl className="mt-4 grid min-w-0 gap-3 sm:grid-cols-2">
                    <div className="min-w-0 rounded-xl bg-slate-50 p-3">
                      <dt className="text-[11px] font-black tracking-[0.12em] text-slate-400">
                        {isGerman ? "KONTAKT" : "İLETİŞİM"}
                      </dt>

                      <dd className="mt-2 min-w-0 text-sm">
                        {donor.phone && (
                          <a
                            href={`tel:${donor.phone}`}
                            className="block break-words font-bold text-violet-700 hover:underline"
                          >
                            {donor.phone}
                          </a>
                        )}

                        {donor.email && (
                          <a
                            href={`mailto:${donor.email}`}
                            className="mt-1 block break-all text-slate-600 hover:text-violet-700 hover:underline"
                          >
                            {donor.email}
                          </a>
                        )}

                        {!donor.phone && !donor.email && (
                          <span className="text-slate-400">—</span>
                        )}
                      </dd>
                    </div>

                    <div className="min-w-0 rounded-xl bg-slate-50 p-3">
                      <dt className="text-[11px] font-black tracking-[0.12em] text-slate-400">
                        {isGerman ? "STADT" : "ŞEHİR"}
                      </dt>

                      <dd className="mt-2 break-words text-sm font-bold text-slate-800">
                        {donor.city ?? "—"}
                      </dd>
                    </div>
                  </dl>

                  {canManageDonors && (
                    <div className="mt-auto grid gap-2 pt-4 sm:grid-cols-2">
                      <Link
                        href={`/bagiscilar/${donor.id}`}
                        className="inline-flex min-h-10 items-center justify-center rounded-xl bg-violet-600 px-4 py-2 text-sm font-bold text-white transition hover:bg-violet-700"
                      >
                        {isGerman ? "Spenderdetails" : "Bağışçı Detayı"}
                      </Link>

                      <Link
                        href={`/bagiscilar/${donor.id}/sil`}
                        className="inline-flex min-h-10 items-center justify-center rounded-xl border border-rose-200 bg-rose-50 px-4 py-2 text-sm font-bold text-rose-700 transition hover:bg-rose-100"
                      >
                        {isGerman ? "Löschen / Prüfen" : "Sil / Kontrol Et"}
                      </Link>
                    </div>
                  )}
                </article>
              ))}
            </div>
          ) : (
            <EmptyState
              title={
                hasActiveFilters
                  ? (isGerman ? "Keine passenden Spender gefunden" : "Filtreye uygun bağışçı bulunamadı")
                  : (isGerman ? "Noch keine Spender vorhanden" : "Henüz bağışçı kaydı bulunmuyor")
              }
              description={
                hasActiveFilters
                  ? (isGerman ? "Ändere Suchtext, Spendertyp oder Statusfilter und versuche es erneut." : "Arama metnini, bağışçı türünü veya durum filtresini değiştirerek tekrar deneyebilirsin.")
                  : canManageDonors
                    ? (isGerman ? "Füge den ersten privaten oder institutionellen Spender hinzu, um die Spenderverwaltung zu starten." : "İlk kişi veya kurum bağışçısını ekleyerek bağışçı takibini başlatabilirsin.")
                    : (isGerman ? "Keine Spendereinträge zum Anzeigen vorhanden." : "Görüntülenecek bağışçı kaydı bulunmuyor.")
              }
              action={
                hasActiveFilters ? (
                  <Link
                    href="/bagiscilar"
                    className="inline-flex min-h-11 items-center justify-center rounded-xl border border-slate-200 bg-white px-5 py-3 font-bold text-slate-700 transition hover:bg-slate-50"
                  >
                    {isGerman ? "Filter zurücksetzen" : "Filtreleri Temizle"}
                  </Link>
                ) : canManageDonors ? (
                  <Link
                    href="/bagiscilar/yeni"
                    className="inline-flex min-h-11 items-center justify-center rounded-xl bg-violet-600 px-5 py-3 font-bold text-white transition hover:bg-violet-700"
                  >
                    + Yeni Bağışçı Ekle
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