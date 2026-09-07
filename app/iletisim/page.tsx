import Link from "next/link";
import { getLocale } from "next-intl/server";
import { requirePermission } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { getEmailDeliveryReadiness } from "@/lib/communication/email/config";
import { loadCommunicationRecipientDirectory } from "@/lib/communication/recipients";
import PageHeader from "@/components/ui/PageHeader";
import StatCard from "@/components/ui/StatCard";
import SectionCard from "@/components/ui/SectionCard";
import EmptyState from "@/components/ui/EmptyState";
import StatusPill from "@/components/ui/StatusPill";
import ToastNotification from "@/components/ui/ToastNotification";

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
  created_at: string;
};

function formatDateTime(value: string, locale: string) {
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

type CommunicationCenterPageProps = {
  searchParams: Promise<{
    success?: string;
  }>;
};

export default async function CommunicationCenterPage({
  searchParams,
}: CommunicationCenterPageProps) {
  await requirePermission("communication.email.view");

  const { success } = await searchParams;
  const locale = await getLocale();
  const isGerman = locale === "de";
  const deliveryReadiness = getEmailDeliveryReadiness();

  const copy = isGerman
    ? {
        headerEyebrow: "KOMMUNIKATION",
        headerTitle: "Kommunikationszentrum",
        headerDescription:
          "E-Mail-Kommunikation mit Eltern und Vereinsmitgliedern sicher vorbereiten und nachvollziehen.",
        newMessage: "Neue E-Mail vorbereiten",
        guardiansWithEmail: "ELTERN MIT E-MAIL",
        guardiansWithEmailDescription:
          "Eindeutige E-Mail-Adressen primärer Erziehungsberechtigter aktiver Schüler",
        membersWithEmail: "MITGLIEDER MIT E-MAIL",
        membersWithEmailDescription:
          "Aktive Vereinsmitglieder mit gültiger E-Mail-Adresse",
        activeClasses: "AKTIVE KLASSEN",
        activeClassesDescription: "Für klassenbezogene Elternkommunikation",
        campaignCount: "E-MAIL-VORGÄNGE",
        campaignCountDescription: "Gespeicherte Entwürfe und Versandvorgänge",
        audienceEyebrow: "EMPFÄNGERGRUPPEN",
        audienceTitle: "E-Mail-Empfänger auswählen",
        audienceDescription:
          "Die tatsächlichen Empfänger werden vor dem Speichern erneut angezeigt und bestätigt.",
        allGuardians: "Alle Eltern",
        allGuardiansDescription:
          "E-Mail an alle eindeutigen primären Erziehungsberechtigten aktiver Schüler.",
        classGuardians: "Eltern einer Klasse",
        classGuardiansDescription:
          "E-Mail an die Eltern der aktiven Schüler einer ausgewählten Klasse.",
        selectedGuardians: "Ausgewählte Eltern",
        selectedGuardiansDescription:
          "Einzelne Erziehungsberechtigte gezielt auswählen.",
        allMembers: "Alle aktiven Mitglieder",
        allMembersDescription:
          "E-Mail an aktive Vereinsmitglieder mit hinterlegter E-Mail-Adresse.",
        selectedMembers: "Ausgewählte Mitglieder",
        selectedMembersDescription:
          "Einzelne Vereinsmitglieder gezielt auswählen.",
        prepare: "Vorbereiten",
        classSummary: "Klassen mit erreichbaren Eltern",
        reachableGuardians: "{count} erreichbare Eltern",
        noClassGuardians: "Keine Klassenempfänger vorhanden",
        noClassGuardiansDescription:
          "Sobald aktive Schüler mit primären Erziehungsberechtigten und E-Mail-Adresse einer Klasse zugeordnet sind, werden sie hier angezeigt.",
        historyEyebrow: "LETZTE VORGÄNGE",
        historyTitle: "Die letzten fünf E-Mail-Vorgänge",
        historyDescription:
          "Die Startseite bleibt kompakt. Alle Entwürfe und Versandvorgänge befinden sich im Kampagnenverlauf.",
        viewAllCampaigns: "Alle Kampagnen anzeigen",
        noHistory: "Noch kein E-Mail-Entwurf vorhanden",
        noHistoryDescription:
          "Der erste Entwurf erscheint hier, nachdem eine Empfängergruppe ausgewählt und eine Nachricht gespeichert wurde.",
        recipient: "Empfänger",
        sent: "Gesendet",
        failed: "Fehlgeschlagen",
        draftCreatedTitle: "Der E-Mail-Entwurf wurde gespeichert.",
        draftCreatedDescription:
          "Nachricht und Empfängerliste wurden gemeinsam gespeichert. Es wurde noch keine E-Mail versendet.",
        providerNoticeTitle: "Der echte E-Mail-Versand ist noch deaktiviert",
        providerNoticeDescription:
          "Empfängerberechnung, Entwürfe und Versandverlauf werden zuerst eingerichtet. Der Versanddienst wird anschließend separat und kontrolliert aktiviert.",
        databaseErrorTitle:
          "Einige Kommunikationsdaten konnten nicht geladen werden.",
        databaseErrorDescription:
          "Bitte prüfe die Fehlermeldung im VS-Code-Terminal.",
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
        headerEyebrow: "İLETİŞİM",
        headerTitle: "İletişim Merkezi",
        headerDescription:
          "Veliler ve dernek üyeleriyle e-posta iletişimini güvenli biçimde hazırla ve takip et.",
        newMessage: "Yeni E-posta Hazırla",
        guardiansWithEmail: "E-POSTASI OLAN VELİ",
        guardiansWithEmailDescription:
          "Aktif öğrencilerin benzersiz birincil veli e-posta adresleri",
        membersWithEmail: "E-POSTASI OLAN ÜYE",
        membersWithEmailDescription:
          "Geçerli e-posta adresi bulunan aktif dernek üyeleri",
        activeClasses: "AKTİF SINIF",
        activeClassesDescription: "Sınıf bazlı veli iletişimi için",
        campaignCount: "E-POSTA İŞLEMİ",
        campaignCountDescription: "Kaydedilmiş taslak ve gönderim kayıtları",
        audienceEyebrow: "ALICI GRUPLARI",
        audienceTitle: "E-posta alıcılarını seç",
        audienceDescription:
          "Gerçek alıcılar kaydetmeden önce yeniden gösterilecek ve onaylanacaktır.",
        allGuardians: "Tüm Veliler",
        allGuardiansDescription:
          "Aktif öğrencilerin benzersiz birincil velilerinin tamamına e-posta hazırla.",
        classGuardians: "Belirli Bir Sınıfın Velileri",
        classGuardiansDescription:
          "Seçilecek sınıftaki aktif öğrencilerin velilerine e-posta hazırla.",
        selectedGuardians: "Seçili Veliler",
        selectedGuardiansDescription:
          "Belirli velileri tek tek seçerek hedefli iletişim kur.",
        allMembers: "Tüm Aktif Üyeler",
        allMembersDescription:
          "E-posta adresi bulunan aktif dernek üyelerinin tamamına ulaş.",
        selectedMembers: "Seçili Üyeler",
        selectedMembersDescription:
          "Belirli dernek üyelerini tek tek seçerek e-posta hazırla.",
        prepare: "Hazırla",
        classSummary: "Erişilebilir velisi bulunan sınıflar",
        reachableGuardians: "{count} erişilebilir veli",
        noClassGuardians: "Sınıf alıcısı bulunmuyor",
        noClassGuardiansDescription:
          "Aktif öğrenci, birincil veli e-postası ve aktif sınıf bağlantısı bulunduğunda sınıflar burada gösterilecektir.",
        historyEyebrow: "SON İŞLEMLER",
        historyTitle: "Son beş e-posta işlemi",
        historyDescription:
          "Ana ekran kompakt tutulur. Tüm taslak ve gönderimler kampanya geçmişinde yer alır.",
        viewAllCampaigns: "Tüm kampanyaları görüntüle",
        noHistory: "Henüz e-posta taslağı bulunmuyor",
        noHistoryDescription:
          "İlk alıcı grubunu seçip mesajı kaydettiğinde taslak burada görünecektir.",
        recipient: "Alıcı",
        sent: "Gönderilen",
        failed: "Başarısız",
        draftCreatedTitle: "E-posta taslağı kaydedildi.",
        draftCreatedDescription:
          "Mesaj ve alıcı listesi birlikte kaydedildi. Henüz hiçbir e-posta gönderilmedi.",
        providerNoticeTitle: "Gerçek e-posta gönderimi henüz kapalı",
        providerNoticeDescription:
          "Önce alıcı hesaplama, taslak ve gönderim geçmişi altyapısını tamamlıyoruz. E-posta servisi daha sonra kontrollü biçimde etkinleştirilecek.",
        databaseErrorTitle: "Bazı iletişim verileri alınamadı.",
        databaseErrorDescription:
          "VS Code terminalindeki hata mesajını kontrol et.",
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

  const providerNotice = isGerman
    ? deliveryReadiness.ok
      ? deliveryReadiness.mode === "test"
        ? {
            title: "Resend-Testmodus ist aktiv",
            description:
              "Nur freigegebene Testadressen erhalten E-Mails. Der produktive Versand bleibt weiterhin geschützt.",
          }
        : {
            title: "Resend-Produktionsversand ist bereit",
            description: `E-Mails werden über ${deliveryReadiness.fromEmail} versendet. Jede Kampagne benötigt eine manuelle Bestätigung.`,
          }
      : {
          title: copy.providerNoticeTitle,
          description: copy.providerNoticeDescription,
        }
    : deliveryReadiness.ok
      ? deliveryReadiness.mode === "test"
        ? {
            title: "Resend test modu etkin",
            description:
              "Yalnızca izin verilen test adresleri e-posta alır. Üretim gönderimi güvenlik kilidinde kalır.",
          }
        : {
            title: "Resend üretim gönderimi hazır",
            description: `E-postalar ${deliveryReadiness.fromEmail} adresinden gönderilir. Her kampanya için manuel onay gerekir.`,
          }
      : {
          title: copy.providerNoticeTitle,
          description: copy.providerNoticeDescription,
        };

  const [directory, campaignsResponse] = await Promise.all([
    loadCommunicationRecipientDirectory(),
    supabaseAdmin
      .from("email_campaigns")
      .select(
        "id, audience_type, language, subject, status, recipient_count, sent_count, failed_count, created_at",
        { count: "exact" },
      )
      .order("created_at", { ascending: false })
      .limit(5),
  ]);

  if (campaignsResponse.error) {
    console.error("[İletişim kampanyaları alınamadı]", campaignsResponse.error);
  }

  const campaigns = (campaignsResponse.data ?? []) as CampaignRow[];
  const campaignCount = campaignsResponse.count ?? campaigns.length;
  const databaseError = directory.hasError || Boolean(campaignsResponse.error);

  const audienceCards = [
    {
      title: copy.allGuardians,
      description: copy.allGuardiansDescription,
      count: directory.guardianRecipients.length,
      href: "/iletisim/yeni?audience=all_guardians",
      tone: "border-blue-200 bg-blue-50 text-blue-900",
    },
    {
      title: copy.classGuardians,
      description: copy.classGuardiansDescription,
      count: directory.classRecipientSummaries.length,
      href: "/iletisim/yeni?audience=class_guardians",
      tone: "border-violet-200 bg-violet-50 text-violet-900",
    },
    {
      title: copy.selectedGuardians,
      description: copy.selectedGuardiansDescription,
      count: directory.guardianRecipients.length,
      href: "/iletisim/yeni?audience=selected_guardians",
      tone: "border-cyan-200 bg-cyan-50 text-cyan-900",
    },
    {
      title: copy.allMembers,
      description: copy.allMembersDescription,
      count: directory.memberRecipients.length,
      href: "/iletisim/yeni?audience=all_members",
      tone: "border-emerald-200 bg-emerald-50 text-emerald-900",
    },
    {
      title: copy.selectedMembers,
      description: copy.selectedMembersDescription,
      count: directory.memberRecipients.length,
      href: "/iletisim/yeni?audience=selected_members",
      tone: "border-amber-200 bg-amber-50 text-amber-900",
    },
  ];

  return (
    <main className="min-h-screen overflow-x-clip bg-slate-100 p-4 text-slate-900 sm:p-6 md:p-8">
      <div className="mx-auto max-w-[1450px]">
        <PageHeader
          eyebrow={copy.headerEyebrow}
          title={copy.headerTitle}
          description={copy.headerDescription}
          actions={
            <Link
              href="/iletisim/yeni"
              className="inline-flex min-h-11 items-center justify-center rounded-xl bg-[#264253] px-5 py-3 text-center text-sm font-bold text-white transition hover:bg-[#1b3140]"
            >
              + {copy.newMessage}
            </Link>
          }
        />

        {success === "draft-created" && (
          <ToastNotification
            type="success"
            title={copy.draftCreatedTitle}
            description={copy.draftCreatedDescription}
          />
        )}

        {databaseError && (
          <div
            role="alert"
            className="mb-6 rounded-2xl border border-red-200 bg-red-50 p-4 text-red-800"
          >
            <p className="font-bold">{copy.databaseErrorTitle}</p>
            <p className="mt-1 text-sm leading-6">
              {copy.databaseErrorDescription}
            </p>
          </div>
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
              <p className="font-black">{providerNotice.title}</p>
              <p className="mt-1 max-w-4xl text-sm leading-6 opacity-80">
                {providerNotice.description}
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

        <section className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            title={copy.guardiansWithEmail}
            value={directory.guardianRecipients.length}
            description={copy.guardiansWithEmailDescription}
            tone="blue"
          />

          <StatCard
            title={copy.membersWithEmail}
            value={directory.memberRecipients.length}
            description={copy.membersWithEmailDescription}
            tone="emerald"
          />

          <StatCard
            title={copy.activeClasses}
            value={directory.classRecipientSummaries.length}
            description={copy.activeClassesDescription}
            tone="violet"
          />

          <StatCard
            title={copy.campaignCount}
            value={campaignCount}
            description={copy.campaignCountDescription}
            tone="slate"
          />
        </section>

        <SectionCard
          className="mb-6"
          eyebrow={copy.audienceEyebrow}
          title={copy.audienceTitle}
          description={copy.audienceDescription}
        >
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {audienceCards.map((card) => (
              <article
                key={card.title}
                className={`flex min-w-0 flex-col rounded-2xl border p-5 ${card.tone}`}
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0">
                    <h3 className="break-words text-lg font-black">
                      {card.title}
                    </h3>
                    <p className="mt-2 text-sm leading-6 opacity-80">
                      {card.description}
                    </p>
                  </div>

                  <span className="grid h-11 min-w-11 shrink-0 place-items-center rounded-xl bg-white/80 px-3 text-lg font-black shadow-sm">
                    {card.count}
                  </span>
                </div>

                <div className="mt-auto pt-5">
                  <Link
                    href={card.href}
                    className="inline-flex min-h-10 w-full items-center justify-center rounded-xl bg-white px-4 py-2 text-sm font-black text-slate-800 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md motion-reduce:transform-none"
                  >
                    {copy.prepare} →
                  </Link>
                </div>
              </article>
            ))}
          </div>
        </SectionCard>

        <div className="grid gap-6 xl:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)]">
          <SectionCard
            eyebrow={copy.activeClasses}
            title={copy.classSummary}
            description={copy.classGuardiansDescription}
          >
            {directory.classRecipientSummaries.length > 0 ? (
              <div className="grid gap-3">
                {directory.classRecipientSummaries.map((classRoom) => (
                  <div
                    key={classRoom.id}
                    className="flex min-w-0 items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-slate-50 p-4"
                  >
                    <p className="min-w-0 break-words font-black text-slate-900">
                      {classRoom.name}
                    </p>
                    <StatusPill tone="violet" className="shrink-0">
                      {copy.reachableGuardians.replace(
                        "{count}",
                        classRoom.guardianCount.toString(),
                      )}
                    </StatusPill>
                  </div>
                ))}
              </div>
            ) : (
              <EmptyState
                title={copy.noClassGuardians}
                description={copy.noClassGuardiansDescription}
              />
            )}
          </SectionCard>

          <SectionCard
            eyebrow={copy.historyEyebrow}
            title={copy.historyTitle}
            description={copy.historyDescription}
            actions={
              <Link
                href="/iletisim/kampanyalar"
                className="inline-flex min-h-10 items-center justify-center rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-black text-[#264253] transition hover:bg-slate-50"
              >
                {copy.viewAllCampaigns} →
              </Link>
            }
          >
            {campaigns.length > 0 ? (
              <div className="divide-y divide-slate-100 overflow-hidden rounded-2xl border border-slate-200 bg-white">
                {campaigns.map((campaign) => (
                  <article
                    key={campaign.id}
                    className="grid min-w-0 gap-3 p-4 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center"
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

                      <h3 className="mt-2 truncate font-black text-slate-950">
                        {campaign.subject}
                      </h3>

                      <p className="mt-1 text-xs text-slate-500">
                        {formatDateTime(campaign.created_at, locale)}
                      </p>
                    </div>

                    <dl className="flex flex-wrap gap-2 text-xs">
                      <div className="rounded-lg bg-slate-100 px-3 py-2 text-center">
                        <dt className="text-slate-500">{copy.recipient}</dt>
                        <dd className="mt-0.5 font-black text-slate-900">
                          {campaign.recipient_count}
                        </dd>
                      </div>
                      <div className="rounded-lg bg-emerald-50 px-3 py-2 text-center">
                        <dt className="text-emerald-700">{copy.sent}</dt>
                        <dd className="mt-0.5 font-black text-emerald-900">
                          {campaign.sent_count}
                        </dd>
                      </div>
                      <div className="rounded-lg bg-red-50 px-3 py-2 text-center">
                        <dt className="text-red-700">{copy.failed}</dt>
                        <dd className="mt-0.5 font-black text-red-900">
                          {campaign.failed_count}
                        </dd>
                      </div>
                    </dl>
                  </article>
                ))}
              </div>
            ) : (
              <EmptyState
                title={copy.noHistory}
                description={copy.noHistoryDescription}
              />
            )}
          </SectionCard>
        </div>
      </div>
    </main>
  );
}