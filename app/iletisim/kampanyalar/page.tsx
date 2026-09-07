import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { requirePermission } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { getEmailDeliveryReadiness } from "@/lib/communication/email/config";
import PageHeader from "@/components/ui/PageHeader";
import SectionCard from "@/components/ui/SectionCard";
import EmptyState from "@/components/ui/EmptyState";
import StatusPill from "@/components/ui/StatusPill";
import ToastNotification from "@/components/ui/ToastNotification";
import SendEmailCampaignButton from "@/components/communication/SendEmailCampaignButton";
import { sendEmailCampaign } from "./actions";

type CampaignStatus =
  | "draft"
  | "prepared"
  | "sending"
  | "sent"
  | "partially_failed"
  | "failed"
  | "cancelled";

type CampaignAudienceType =
  | "all_guardians"
  | "class_guardians"
  | "selected_guardians"
  | "all_members"
  | "selected_members";

type CampaignRow = {
  id: string;
  audience_type: CampaignAudienceType;
  language: "tr" | "de";
  subject: string;
  status: CampaignStatus;
  recipient_count: number;
  sent_count: number;
  failed_count: number;
  skipped_count: number;
  created_at: string;
  sent_at: string | null;
};

type CampaignHistoryPageProps = {
  searchParams: Promise<{
    q?: string;
    status?: string;
    audience?: string;
    language?: string;
    page?: string;
    delivery?: string;
  }>;
};

const PAGE_SIZE = 10;

const CAMPAIGN_STATUSES: CampaignStatus[] = [
  "draft",
  "prepared",
  "sending",
  "sent",
  "partially_failed",
  "failed",
  "cancelled",
];

const AUDIENCE_TYPES: CampaignAudienceType[] = [
  "all_guardians",
  "class_guardians",
  "selected_guardians",
  "all_members",
  "selected_members",
];

function isCampaignStatus(value?: string): value is CampaignStatus {
  return CAMPAIGN_STATUSES.includes(value as CampaignStatus);
}

function isAudienceType(value?: string): value is CampaignAudienceType {
  return AUDIENCE_TYPES.includes(value as CampaignAudienceType);
}

function getPageNumber(value?: string) {
  const parsed = Number.parseInt(value ?? "1", 10);

  return Number.isFinite(parsed) && parsed > 0 ? parsed : 1;
}

function formatDateTime(value: string | null, locale: string) {
  if (!value) {
    return "—";
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "—";
  }

  return new Intl.DateTimeFormat(locale === "de" ? "de-DE" : "tr-TR", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Europe/Berlin",
  }).format(date);
}

function campaignStatusTone(status: CampaignStatus) {
  if (status === "sent") {
    return "success" as const;
  }

  if (status === "failed" || status === "partially_failed") {
    return "danger" as const;
  }

  if (status === "sending") {
    return "warning" as const;
  }

  return "neutral" as const;
}

function buildPageHref({
  q,
  status,
  audience,
  language,
  page,
}: {
  q: string;
  status: string;
  audience: string;
  language: string;
  page: number;
}) {
  const params = new URLSearchParams();

  if (q) {
    params.set("q", q);
  }

  if (status) {
    params.set("status", status);
  }

  if (audience) {
    params.set("audience", audience);
  }

  if (language) {
    params.set("language", language);
  }

  if (page > 1) {
    params.set("page", page.toString());
  }

  const query = params.toString();

  return query ? `/iletisim/kampanyalar?${query}` : "/iletisim/kampanyalar";
}

export default async function CampaignHistoryPage({
  searchParams,
}: CampaignHistoryPageProps) {
  const tAudit = await getTranslations("FinalI18nAudit2");
  await requirePermission("communication.email.viewHistory");

  const locale = await getLocale();
  const isGerman = locale === "de";
  const params = await searchParams;
  const deliveryReadiness = getEmailDeliveryReadiness();

  const q = params.q?.trim().slice(0, 200) ?? "";
  const selectedStatus = isCampaignStatus(params.status) ? params.status : "";
  const selectedAudience = isAudienceType(params.audience)
    ? params.audience
    : "";
  const selectedLanguage =
    params.language === "tr" || params.language === "de"
      ? params.language
      : "";
  const currentPage = getPageNumber(params.page);
  const from = (currentPage - 1) * PAGE_SIZE;
  const to = from + PAGE_SIZE - 1;

  const copy = isGerman
    ? {
        eyebrow: "KOMMUNIKATION",
        title: "Kampagnenverlauf",
        description:
          "Alle E-Mail-Entwürfe und Versandvorgänge kompakt durchsuchen, filtern und seitenweise anzeigen.",
        back: "Zum Kommunikationszentrum",
        newMessage: "Neue E-Mail",
        filtersEyebrow: "SUCHE UND FILTER",
        filtersTitle: "Kampagnen finden",
        filtersDescription:
          "Nach Betreff, Status, Empfängergruppe oder Nachrichtensprache filtern.",
        searchLabel: "Betreff suchen",
        searchPlaceholder: "z. B. Unterricht am Samstag",
        statusLabel: "Status",
        audienceLabel: "Empfängergruppe",
        languageLabel: "Sprache",
        allStatuses: "Alle Status",
        allAudiences: "Alle Empfängergruppen",
        allLanguages: "Alle Sprachen",
        apply: "Filtern",
        clear: "Zurücksetzen",
        listEyebrow: "KAMPAGNEN",
        listTitle: "Gespeicherte E-Mail-Vorgänge",
        listDescription: "{from}–{to} von insgesamt {total} Vorgängen",
        noResults: "Keine Kampagne gefunden",
        noResultsDescription:
          "Ändere die Filter oder erstelle den ersten E-Mail-Entwurf.",
        createdAt: "Erstellt",
        sentAt: "Versendet",
        recipient: "Empfänger",
        sent: "Gesendet",
        failed: "Fehlgeschlagen",
        skipped: "Übersprungen",
        previous: "Zurück",
        next: "Weiter",
        pageLabel: "Seite {page} von {total}",
        statusLabels: {
          draft: "Entwurf",
          prepared: "Vorbereitet",
          sending: "Wird gesendet",
          sent: "Gesendet",
          partially_failed: "Teilweise fehlgeschlagen",
          failed: "Fehlgeschlagen",
          cancelled: "Abgebrochen",
        } satisfies Record<CampaignStatus, string>,
        audienceLabels: {
          all_guardians: "Alle Eltern",
          class_guardians: "Klasseneltern",
          selected_guardians: "Ausgewählte Eltern",
          all_members: "Alle Mitglieder",
          selected_members: "Ausgewählte Mitglieder",
        } satisfies Record<CampaignAudienceType, string>,
      }
    : {
        eyebrow: tAudit("campaigns.communicationEyebrow"),
        title: "Kampanya Geçmişi",
        description:
          "Tüm e-posta taslaklarını ve gönderim işlemlerini kompakt biçimde ara, filtrele ve sayfa sayfa görüntüle.",
        back: "İletişim Merkezine Dön",
        newMessage: "Yeni E-posta",
        filtersEyebrow: "ARAMA VE FİLTRELEME",
        filtersTitle: "Kampanyaları bul",
        filtersDescription:
          "Konu, durum, alıcı grubu veya mesaj diline göre filtrele.",
        searchLabel: "Konu ara",
        searchPlaceholder: "Örn. Cumartesi dersi",
        statusLabel: "Durum",
        audienceLabel: "Alıcı grubu",
        languageLabel: "Dil",
        allStatuses: "Tüm durumlar",
        allAudiences: "Tüm alıcı grupları",
        allLanguages: "Tüm diller",
        apply: "Filtrele",
        clear: "Temizle",
        listEyebrow: "KAMPANYALAR",
        listTitle: "Kayıtlı e-posta işlemleri",
        listDescription: "Toplam {total} kaydın {from}–{to} arası gösteriliyor",
        noResults: "Kampanya bulunamadı",
        noResultsDescription:
          "Filtreleri değiştir veya ilk e-posta taslağını oluştur.",
        createdAt: "Oluşturuldu",
        sentAt: "Gönderildi",
        recipient: "Alıcı",
        sent: "Gönderilen",
        failed: "Başarısız",
        skipped: "Atlanan",
        previous: "Önceki",
        next: "Sonraki",
        pageLabel: "{total} sayfanın {page}. sayfası",
        statusLabels: {
          draft: "Taslak",
          prepared: "Hazırlandı",
          sending: "Gönderiliyor",
          sent: "Gönderildi",
          partially_failed: "Kısmen başarısız",
          failed: "Başarısız",
          cancelled: "İptal edildi",
        } satisfies Record<CampaignStatus, string>,
        audienceLabels: {
          all_guardians: "Tüm Veliler",
          class_guardians: "Sınıf Velileri",
          selected_guardians: "Seçili Veliler",
          all_members: "Tüm Üyeler",
          selected_members: "Seçili Üyeler",
        } satisfies Record<CampaignAudienceType, string>,
      };

  const deliveryCopy = isGerman
    ? {
        send: "Kampagne senden",
        retry: "Fehlgeschlagene erneut senden",
        sending: "Wird sicher gesendet...",
        confirmation:
          "Die Kampagne wird jetzt an die gespeicherten Empfänger gesendet. Fortfahren?",
        readyTitle:
          deliveryReadiness.mode === "test"
            ? "Resend-Testmodus ist bereit"
            : "Resend-Produktionsversand ist bereit",
        readyDescription:
          deliveryReadiness.mode === "test"
            ? "Nur freigegebene Testadressen erhalten E-Mails; alle übrigen Empfänger werden übersprungen."
            : `E-Mails werden über ${deliveryReadiness.fromEmail} versendet.`,
        blockedTitle: "E-Mail-Versand ist geschützt",
        blockedDescription:
          !deliveryReadiness.ok &&
          deliveryReadiness.code === "production_domain_not_verified"
            ? "Der Produktionsversand bleibt gesperrt, bis die Domain-Verifizierung bestätigt ist."
            : !deliveryReadiness.ok &&
              deliveryReadiness.code === "configuration_error"
              ? "Die Resend-Konfiguration ist unvollständig. Prüfe die Server-Umgebungsvariablen."
              : "Der Versandmodus ist deaktiviert. Entwürfe können weiterhin sicher gespeichert werden.",
        results: {
          sent: ["success", "Kampagne erfolgreich gesendet."],
          "partially-sent": [
            "warning",
            "Kampagne teilweise gesendet. Fehlgeschlagene oder übersprungene Empfänger sind im Zähler sichtbar.",
          ],
          "delivery-failed": [
            "error",
            "Die Kampagne konnte nicht gesendet werden. Es wurde kein erfolgreicher Versand bestätigt.",
          ],
          "delivery-disabled": ["warning", "Der E-Mail-Versand ist deaktiviert."],
          "domain-not-verified": [
            "warning",
            "Die Absenderdomain ist noch nicht für den Produktionsversand freigegeben.",
          ],
          "configuration-error": [
            "error",
            "Die Resend-Konfiguration ist unvollständig.",
          ],
          "recipient-limit-exceeded": [
            "warning",
            "Die Empfängerzahl überschreitet das konfigurierte Sicherheitslimit.",
          ],
          "already-processing": [
            "warning",
            "Diese Kampagne wird bereits verarbeitet oder wurde zwischenzeitlich geändert.",
          ],
          "already-processed": [
            "warning",
            "Diese Kampagne kann in ihrem aktuellen Status nicht erneut gestartet werden.",
          ],
          "no-pending-recipients": [
            "warning",
            "Für diese Kampagne gibt es keine noch zu verarbeitenden Empfänger.",
          ],
          "recipient-load-failed": [
            "error",
            "Die Empfängerliste konnte nicht sicher geladen werden.",
          ],
          "campaign-not-found": ["error", "Die Kampagne wurde nicht gefunden."],
          "invalid-campaign": ["error", "Die Kampagnenkennung ist ungültig."],
        } as const,
      }
    : {
        send: "Kampanyayı Gönder",
        retry: "Başarısız Alıcıları Tekrar Gönder",
        sending: "Güvenle gönderiliyor...",
        confirmation:
          "Kampanya şimdi kayıtlı alıcılara gönderilecek. Devam edilsin mi?",
        readyTitle:
          deliveryReadiness.mode === "test"
            ? "Resend test modu hazır"
            : "Resend üretim gönderimi hazır",
        readyDescription:
          deliveryReadiness.mode === "test"
            ? "Yalnızca izin verilen test adreslerine e-posta gider; diğer alıcılar atlanır."
            : `E-postalar ${deliveryReadiness.fromEmail} adresinden gönderilir.`,
        blockedTitle: "E-posta gönderimi güvenlik kilidinde",
        blockedDescription:
          !deliveryReadiness.ok &&
          deliveryReadiness.code === "production_domain_not_verified"
            ? "Alan adı doğrulaması onaylanana kadar üretim gönderimi kapalı kalır."
            : !deliveryReadiness.ok &&
              deliveryReadiness.code === "configuration_error"
              ? "Resend ayarları eksik. Sunucu ortam değişkenlerini kontrol et."
              : "Gönderim modu kapalı. Taslaklar güvenle kaydedilmeye devam edebilir.",
        results: {
          sent: ["success", "Kampanya başarıyla gönderildi."],
          "partially-sent": [
            "warning",
            "Kampanya kısmen gönderildi. Başarısız veya atlanan alıcılar sayaçlarda gösteriliyor.",
          ],
          "delivery-failed": [
            "error",
            "Kampanya gönderilemedi. Başarılı bir teslim isteği doğrulanmadı.",
          ],
          "delivery-disabled": ["warning", "E-posta gönderimi kapalı."],
          "domain-not-verified": [
            "warning",
            "Gönderen alan adı üretim gönderimi için henüz doğrulanmadı.",
          ],
          "configuration-error": ["error", "Resend ayarları eksik."],
          "recipient-limit-exceeded": [
            "warning",
            "Alıcı sayısı yapılandırılmış güvenlik sınırını aşıyor.",
          ],
          "already-processing": [
            "warning",
            "Bu kampanya zaten işleniyor veya bu sırada durumu değişti.",
          ],
          "already-processed": [
            "warning",
            "Bu kampanya mevcut durumunda yeniden başlatılamaz.",
          ],
          "no-pending-recipients": [
            "warning",
            "Bu kampanyada işlenecek bekleyen alıcı bulunmuyor.",
          ],
          "recipient-load-failed": [
            "error",
            "Alıcı listesi güvenli biçimde yüklenemedi.",
          ],
          "campaign-not-found": ["error", "Kampanya bulunamadı."],
          "invalid-campaign": ["error", "Kampanya kimliği geçersiz."],
        } as const,
      };

  const deliveryMessage = params.delivery
    ? deliveryCopy.results[
        params.delivery as keyof typeof deliveryCopy.results
      ] ?? null
    : null;

  let campaignsQuery = supabaseAdmin
    .from("email_campaigns")
    .select(
      "id, audience_type, language, subject, status, recipient_count, sent_count, failed_count, skipped_count, created_at, sent_at",
      { count: "exact" },
    );

  if (q) {
    campaignsQuery = campaignsQuery.ilike("subject", `%${q}%`);
  }

  if (selectedStatus) {
    campaignsQuery = campaignsQuery.eq("status", selectedStatus);
  }

  if (selectedAudience) {
    campaignsQuery = campaignsQuery.eq("audience_type", selectedAudience);
  }

  if (selectedLanguage) {
    campaignsQuery = campaignsQuery.eq("language", selectedLanguage);
  }

  const campaignsResponse = await campaignsQuery
    .order("created_at", { ascending: false })
    .range(from, to);

  if (campaignsResponse.error) {
    console.error(
      "[E-posta kampanya geçmişi alınamadı]",
      campaignsResponse.error,
    );
  }

  const campaigns = (campaignsResponse.data ?? []) as CampaignRow[];
  const totalCount = campaignsResponse.count ?? 0;
  const totalPages = Math.max(Math.ceil(totalCount / PAGE_SIZE), 1);
  const visibleFrom = totalCount === 0 ? 0 : from + 1;
  const visibleTo = totalCount === 0 ? 0 : Math.min(from + campaigns.length, totalCount);
  const hasFilters = Boolean(
    q || selectedStatus || selectedAudience || selectedLanguage,
  );

  const listDescription = copy.listDescription
    .replace("{from}", visibleFrom.toString())
    .replace("{to}", visibleTo.toString())
    .replace("{total}", totalCount.toString());

  return (
    <main className="min-h-screen overflow-x-clip bg-slate-100 p-4 text-slate-900 sm:p-6 md:p-8">
      <div className="mx-auto max-w-[1350px]">
        <PageHeader
          eyebrow={copy.eyebrow}
          title={copy.title}
          description={copy.description}
          actions={
            <div className="flex flex-wrap gap-2">
              <Link
                href="/iletisim"
                className="inline-flex min-h-11 items-center justify-center rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-black text-slate-700 transition hover:bg-slate-50"
              >
                ← {copy.back}
              </Link>

              <Link
                href="/iletisim/yeni"
                className="inline-flex min-h-11 items-center justify-center rounded-xl bg-[#264253] px-4 py-3 text-sm font-black text-white transition hover:bg-[#1b3140]"
              >
                + {copy.newMessage}
              </Link>
            </div>
          }
        />

        {deliveryMessage && (
          <ToastNotification
            type={deliveryMessage[0]}
            title={deliveryMessage[1]}
          />
        )}

        <div
          className={`mb-6 rounded-2xl border p-4 ${
            deliveryReadiness.ok
              ? "border-emerald-200 bg-emerald-50 text-emerald-950"
              : "border-amber-200 bg-amber-50 text-amber-950"
          }`}
        >
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <p className="font-black">
                {deliveryReadiness.ok
                  ? deliveryCopy.readyTitle
                  : deliveryCopy.blockedTitle}
              </p>
              <p className="mt-1 text-sm leading-6 opacity-80">
                {deliveryReadiness.ok
                  ? deliveryCopy.readyDescription
                  : deliveryCopy.blockedDescription}
              </p>
            </div>
            <StatusPill
              tone={deliveryReadiness.ok ? "success" : "warning"}
              className="shrink-0"
            >
              {deliveryReadiness.mode.toUpperCase()}
            </StatusPill>
          </div>
        </div>

        <SectionCard
          className="mb-6"
          eyebrow={copy.filtersEyebrow}
          title={copy.filtersTitle}
          description={copy.filtersDescription}
        >
          <form
            method="get"
            className="grid gap-3 lg:grid-cols-[minmax(220px,1.3fr)_minmax(160px,0.75fr)_minmax(190px,0.9fr)_140px_auto_auto] lg:items-end"
          >
            <div className="min-w-0">
              <label
                htmlFor="q"
                className="mb-2 block text-sm font-black text-slate-700"
              >
                {copy.searchLabel}
              </label>
              <input
                id="q"
                name="q"
                type="search"
                defaultValue={q}
                placeholder={copy.searchPlaceholder}
                className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm outline-none transition placeholder:text-slate-400 focus:border-[#264253] focus:ring-4 focus:ring-[#264253]/10"
              />
            </div>

            <div>
              <label
                htmlFor="status"
                className="mb-2 block text-sm font-black text-slate-700"
              >
                {copy.statusLabel}
              </label>
              <select
                id="status"
                name="status"
                defaultValue={selectedStatus}
                className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 py-3 text-sm font-semibold outline-none transition focus:border-[#264253] focus:ring-4 focus:ring-[#264253]/10"
              >
                <option value="">{copy.allStatuses}</option>
                {CAMPAIGN_STATUSES.map((status) => (
                  <option key={status} value={status}>
                    {copy.statusLabels[status]}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="audience"
                className="mb-2 block text-sm font-black text-slate-700"
              >
                {copy.audienceLabel}
              </label>
              <select
                id="audience"
                name="audience"
                defaultValue={selectedAudience}
                className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 py-3 text-sm font-semibold outline-none transition focus:border-[#264253] focus:ring-4 focus:ring-[#264253]/10"
              >
                <option value="">{copy.allAudiences}</option>
                {AUDIENCE_TYPES.map((audience) => (
                  <option key={audience} value={audience}>
                    {copy.audienceLabels[audience]}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="language"
                className="mb-2 block text-sm font-black text-slate-700"
              >
                {copy.languageLabel}
              </label>
              <select
                id="language"
                name="language"
                defaultValue={selectedLanguage}
                className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 py-3 text-sm font-semibold outline-none transition focus:border-[#264253] focus:ring-4 focus:ring-[#264253]/10"
              >
                <option value="">{copy.allLanguages}</option>
                <option value="tr">{tAudit("common.turkish")}</option>
                <option value="de">Deutsch</option>
              </select>
            </div>

            <button
              type="submit"
              className="inline-flex min-h-11 items-center justify-center rounded-xl bg-[#264253] px-4 py-3 text-sm font-black text-white transition hover:bg-[#1b3140]"
            >
              {copy.apply}
            </button>

            {hasFilters && (
              <Link
                href="/iletisim/kampanyalar"
                className="inline-flex min-h-11 items-center justify-center rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-black text-slate-700 transition hover:bg-slate-50"
              >
                {copy.clear}
              </Link>
            )}
          </form>
        </SectionCard>

        <SectionCard
          eyebrow={copy.listEyebrow}
          title={copy.listTitle}
          description={listDescription}
        >
          {campaignsResponse.error ? (
            <div
              role="alert"
              className="rounded-2xl border border-red-200 bg-red-50 p-4 text-red-800"
            >
              {isGerman
                ? "Die Kampagnen konnten nicht geladen werden."
                : "Kampanyalar yüklenemedi."}
            </div>
          ) : campaigns.length > 0 ? (
            <>
              <div className="divide-y divide-slate-100 overflow-hidden rounded-2xl border border-slate-200 bg-white">
                {campaigns.map((campaign) => (
                  <article
                    key={campaign.id}
                    className="grid min-w-0 gap-4 p-4 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <StatusPill tone={campaignStatusTone(campaign.status)}>
                          {copy.statusLabels[campaign.status]}
                        </StatusPill>
                        <StatusPill tone="neutral">
                          {campaign.language.toUpperCase()}
                        </StatusPill>
                        <span className="text-xs font-bold text-slate-500">
                          {copy.audienceLabels[campaign.audience_type]}
                        </span>
                      </div>

                      <h2 className="mt-2 break-words font-black text-slate-950">
                        {campaign.subject}
                      </h2>

                      <dl className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-xs text-slate-500">
                        <div className="flex gap-1">
                          <dt className="font-bold">{copy.createdAt}:</dt>
                          <dd>{formatDateTime(campaign.created_at, locale)}</dd>
                        </div>
                        <div className="flex gap-1">
                          <dt className="font-bold">{copy.sentAt}:</dt>
                          <dd>{formatDateTime(campaign.sent_at, locale)}</dd>
                        </div>
                      </dl>
                    </div>

                    <div className="grid gap-3">
                    <dl className="grid grid-cols-2 gap-2 text-center text-xs sm:grid-cols-4">
                        <div className="rounded-xl bg-slate-100 px-3 py-2">
                          <dt className="text-slate-500">{copy.recipient}</dt>
                          <dd className="mt-1 text-base font-black text-slate-900">
                            {campaign.recipient_count}
                          </dd>
                        </div>
                        <div className="rounded-xl bg-emerald-50 px-3 py-2">
                          <dt className="text-emerald-700">{copy.sent}</dt>
                          <dd className="mt-1 text-base font-black text-emerald-900">
                            {campaign.sent_count}
                          </dd>
                        </div>
                        <div className="rounded-xl bg-red-50 px-3 py-2">
                          <dt className="text-red-700">{copy.failed}</dt>
                          <dd className="mt-1 text-base font-black text-red-900">
                            {campaign.failed_count}
                          </dd>
                        </div>
                        <div className="rounded-xl bg-amber-50 px-3 py-2">
                          <dt className="text-amber-700">{copy.skipped}</dt>
                          <dd className="mt-1 text-base font-black text-amber-900">
                            {campaign.skipped_count}
                          </dd>
                        </div>
                      </dl>

                      {(
                        [
                          "draft",
                          "prepared",
                          "partially_failed",
                          "failed",
                        ] as CampaignStatus[]
                      ).includes(campaign.status) && (
                        <form action={sendEmailCampaign}>
                          <input
                            type="hidden"
                            name="campaignId"
                            value={campaign.id}
                          />
                          <SendEmailCampaignButton
                            label={
                              campaign.status === "failed" ||
                              campaign.status === "partially_failed"
                                ? deliveryCopy.retry
                                : deliveryCopy.send
                            }
                            pendingLabel={deliveryCopy.sending}
                            confirmation={deliveryCopy.confirmation}
                            disabled={!deliveryReadiness.ok}
                          />
                        </form>
                      )}
                    </div>
                  </article>
                ))}
              </div>

              <div className="mt-5 flex flex-col gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-4 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-sm font-bold text-slate-600">
                  {copy.pageLabel
                    .replace("{page}", currentPage.toString())
                    .replace("{total}", totalPages.toString())}
                </p>

                <div className="flex gap-2">
                  {currentPage > 1 ? (
                    <Link
                      href={buildPageHref({
                        q,
                        status: selectedStatus,
                        audience: selectedAudience,
                        language: selectedLanguage,
                        page: currentPage - 1,
                      })}
                      className="inline-flex min-h-10 items-center justify-center rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-black text-slate-700 transition hover:bg-slate-100"
                    >
                      ← {copy.previous}
                    </Link>
                  ) : (
                    <span className="inline-flex min-h-10 cursor-not-allowed items-center justify-center rounded-xl border border-slate-200 bg-slate-100 px-4 py-2 text-sm font-black text-slate-400">
                      ← {copy.previous}
                    </span>
                  )}

                  {currentPage < totalPages ? (
                    <Link
                      href={buildPageHref({
                        q,
                        status: selectedStatus,
                        audience: selectedAudience,
                        language: selectedLanguage,
                        page: currentPage + 1,
                      })}
                      className="inline-flex min-h-10 items-center justify-center rounded-xl bg-[#264253] px-4 py-2 text-sm font-black text-white transition hover:bg-[#1b3140]"
                    >
                      {copy.next} →
                    </Link>
                  ) : (
                    <span className="inline-flex min-h-10 cursor-not-allowed items-center justify-center rounded-xl bg-slate-200 px-4 py-2 text-sm font-black text-slate-400">
                      {copy.next} →
                    </span>
                  )}
                </div>
              </div>
            </>
          ) : (
            <EmptyState
              title={copy.noResults}
              description={copy.noResultsDescription}
              action={
                hasFilters ? (
                  <Link
                    href="/iletisim/kampanyalar"
                    className="inline-flex min-h-11 items-center justify-center rounded-xl border border-slate-200 bg-white px-5 py-3 font-black text-slate-700 transition hover:bg-slate-50"
                  >
                    {copy.clear}
                  </Link>
                ) : (
                  <Link
                    href="/iletisim/yeni"
                    className="inline-flex min-h-11 items-center justify-center rounded-xl bg-[#264253] px-5 py-3 font-black text-white transition hover:bg-[#1b3140]"
                  >
                    + {copy.newMessage}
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