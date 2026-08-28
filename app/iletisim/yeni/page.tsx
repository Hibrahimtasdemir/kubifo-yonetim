import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { requirePermission } from "@/lib/auth";
import {
  filterRecipientsForAudience,
  loadCommunicationRecipientDirectory,
  type CommunicationAudienceType,
} from "@/lib/communication/recipients";
import PageHeader from "@/components/ui/PageHeader";
import SectionCard from "@/components/ui/SectionCard";
import EmptyState from "@/components/ui/EmptyState";
import StatusPill from "@/components/ui/StatusPill";
import SaveEmailDraftButton from "@/components/communication/SaveEmailDraftButton";
import RecipientSelectionPanel from "@/components/communication/RecipientSelectionPanel";
import { createEmailDraft } from "./actions";

type NewCommunicationPageProps = {
  searchParams: Promise<{
    audience?: string;
    classId?: string;
    error?: string;
  }>;
};

const AUDIENCE_TYPES: CommunicationAudienceType[] = [
  "all_guardians",
  "class_guardians",
  "selected_guardians",
  "all_members",
  "selected_members",
];

function getAudienceType(value?: string): CommunicationAudienceType {
  return AUDIENCE_TYPES.includes(value as CommunicationAudienceType)
    ? (value as CommunicationAudienceType)
    : "all_guardians";
}

export default async function NewCommunicationPage({
  searchParams,
}: NewCommunicationPageProps) {
  const tAudit = await getTranslations("FinalI18nAudit2");
  await requirePermission("communication.email.send");

  const locale = await getLocale();
  const isGerman = locale === "de";
  const { audience, classId, error } = await searchParams;
  const audienceType = getAudienceType(audience);

  const copy = isGerman
    ? {
        eyebrow: "NEUE E-MAIL",
        title: "E-Mail vorbereiten",
        description:
          "Empfängergruppe auswählen, tatsächliche Empfänger prüfen und anschließend den Nachrichtentext als Entwurf speichern.",
        back: "Zurück zum Kommunikationszentrum",
        audienceEyebrow: "SCHRITT 1",
        audienceTitle: "Empfängergruppe",
        audienceDescription:
          "Für jeden Entwurf wird eine Empfängerliste als Snapshot gespeichert. Doppelte E-Mail-Adressen werden nur einmal berücksichtigt.",
        allGuardians: "Alle Eltern",
        classGuardians: "Eltern einer Klasse",
        selectedGuardians: "Ausgewählte Eltern",
        allMembers: "Alle aktiven Mitglieder",
        selectedMembers: "Ausgewählte Mitglieder",
        classLabel: "Klasse",
        classPlaceholder: "Klasse auswählen",
        apply: "Anzeigen",
        previewEyebrow: "SCHRITT 2",
        previewTitle: "Empfängervorschau",
        previewDescription:
          "Die kompakte Übersicht zeigt die eindeutigen E-Mail-Empfänger, ohne die Seite unnötig zu verlängern.",
        recipientCount: "{count} Empfänger",
        selectHint:
          "Wähle mindestens einen Empfänger aus. Die Liste bleibt kompakt und kann durchsucht werden.",
        selectedCount: "{count} ausgewählt",
        visibleCount: "{count} sichtbar",
        searchRecipients: "Empfänger suchen",
        searchPlaceholder: "Name, E-Mail, Schüler oder Klasse",
        selectVisible: "Sichtbare auswählen",
        clearSelection: "Auswahl löschen",
        noSearchResults: "Keine Empfänger entsprechen der Suche.",
        summaryTitle: "Kompakte Empfängerübersicht",
        summaryDescription:
          "Die ersten Namen werden als Kurzfassung angezeigt. Die vollständige Liste öffnet sich nur bei Bedarf.",
        otherRecipients: "+{count} weitere",
        showAllRecipients: "Vollständige Empfängerliste anzeigen",
        fullListHint:
          "Die Liste hat eine feste Höhe und kann innerhalb des Bereichs gescrollt werden.",
        noRecipients: "Keine erreichbaren Empfänger vorhanden",
        noRecipientsDescription:
          "Für die gewählte Gruppe wurde keine verwendbare E-Mail-Adresse gefunden.",
        messageEyebrow: "SCHRITT 3",
        messageTitle: "Nachricht vorbereiten",
        messageDescription:
          "Beim Speichern werden Nachricht und aktuelle Empfängerliste gemeinsam als Entwurf gesichert. Es wird noch keine E-Mail versendet.",
        language: "Nachrichtensprache",
        subject: "Betreff",
        subjectPlaceholder: "z. B. Information zum Unterricht am Samstag",
        body: "Nachricht",
        bodyPlaceholder:
          "Schreibe hier die Information für Eltern oder Vereinsmitglieder.",
        saveDraft: "Entwurf speichern",
        savingDraft: "Entwurf wird gespeichert...",
        saveNotice:
          "Das Speichern löst keinen Versand aus. Der Entwurf kann anschließend im Kommunikationszentrum geprüft werden.",
        source: "Bezug",
        databaseErrorTitle:
          "Die Empfängerdaten konnten nicht vollständig geladen werden.",
        databaseErrorDescription:
          "Bitte prüfe die Fehlermeldung im VS-Code-Terminal.",
        errors: {
          invalidInput:
            "Betreff, Nachrichtensprache oder Nachrichtentext ist ungültig. Bitte prüfe die Eingaben.",
          recipientDataUnavailable:
            "Die Empfängerdaten konnten nicht sicher geladen werden. Der Entwurf wurde nicht gespeichert.",
          classRequired:
            "Bitte wähle zuerst eine gültige Klasse aus.",
          recipientRequired:
            "Bitte wähle mindestens einen erreichbaren Empfänger aus.",
          campaignSaveFailed:
            "Der E-Mail-Entwurf konnte nicht gespeichert werden. Bitte versuche es erneut.",
          recipientSaveFailed:
            "Die Empfängerliste konnte nicht vollständig gespeichert werden. Der unvollständige Entwurf wurde verworfen.",
        },
      }
    : {
        eyebrow: tAudit("newEmail.eyebrow"),
        title: "E-posta Hazırla",
        description:
          "Alıcı grubunu seç, gerçek alıcıları kontrol et ve mesaj içeriğini taslak olarak kaydet.",
        back: "İletişim Merkezine Dön",
        audienceEyebrow: "1. ADIM",
        audienceTitle: "Alıcı grubu",
        audienceDescription:
          "Her taslakta alıcı listesi snapshot olarak saklanır. Aynı e-posta adresi yalnızca bir kez hesaba katılır.",
        allGuardians: "Tüm Veliler",
        classGuardians: "Belirli Bir Sınıfın Velileri",
        selectedGuardians: "Seçili Veliler",
        allMembers: "Tüm Aktif Üyeler",
        selectedMembers: "Seçili Üyeler",
        classLabel: "Sınıf",
        classPlaceholder: "Sınıf seçiniz",
        apply: "Göster",
        previewEyebrow: "2. ADIM",
        previewTitle: "Alıcı önizlemesi",
        previewDescription:
          "Kompakt görünüm benzersiz e-posta alıcılarını sayfayı gereksiz uzatmadan gösterir.",
        recipientCount: "{count} alıcı",
        selectHint:
          "En az bir alıcı seç. Liste sabit yükseklikte kalır ve arama yapılabilir.",
        selectedCount: "{count} kişi seçildi",
        visibleCount: "{count} kişi gösteriliyor",
        searchRecipients: "Alıcı ara",
        searchPlaceholder: "İsim, e-posta, öğrenci veya sınıf",
        selectVisible: "Görünenleri seç",
        clearSelection: "Seçimi temizle",
        noSearchResults: "Aramaya uygun alıcı bulunamadı.",
        summaryTitle: "Kompakt alıcı özeti",
        summaryDescription:
          "İlk isimler kısa özet olarak gösterilir. Tam liste yalnızca ihtiyaç olduğunda açılır.",
        otherRecipients: "+{count} kişi daha",
        showAllRecipients: "Tüm alıcı listesini göster",
        fullListHint:
          "Liste sabit yüksekliktedir; daha fazla alıcı için alanın içinde kaydırabilirsin.",
        noRecipients: "Erişilebilir alıcı bulunmuyor",
        noRecipientsDescription:
          "Seçilen grup için kullanılabilir bir e-posta adresi bulunamadı.",
        messageEyebrow: "3. ADIM",
        messageTitle: "Mesajı hazırla",
        messageDescription:
          "Kaydettiğinde mesaj ve güncel alıcı listesi birlikte taslak olarak saklanır. Henüz hiçbir e-posta gönderilmez.",
        language: "Mesaj dili",
        subject: "E-posta konusu",
        subjectPlaceholder: "Örn. Cumartesi dersi hakkında bilgilendirme",
        body: "Mesaj",
        bodyPlaceholder:
          "Veli veya dernek üyelerine iletilecek bilgilendirmeyi buraya yazınız.",
        saveDraft: "Taslağı Kaydet",
        savingDraft: "Taslak kaydediliyor...",
        saveNotice:
          "Bu işlem e-posta göndermez. Taslak daha sonra İletişim Merkezi üzerinden kontrol edilebilir.",
        source: "Bağlantı",
        databaseErrorTitle: "Alıcı verilerinin tamamı yüklenemedi.",
        databaseErrorDescription:
          "VS Code terminalindeki hata mesajını kontrol et.",
        errors: {
          invalidInput:
            "Konu, mesaj dili veya mesaj metni geçerli değil. Alanları kontrol et.",
          recipientDataUnavailable:
            "Alıcı verileri güvenli biçimde yüklenemedi. Taslak kaydedilmedi.",
          classRequired: "Önce geçerli bir sınıf seçmelisin.",
          recipientRequired:
            "En az bir erişilebilir alıcı seçmelisin.",
          campaignSaveFailed:
            "E-posta taslağı kaydedilemedi. Lütfen tekrar dene.",
          recipientSaveFailed:
            "Alıcı listesi tamamen kaydedilemedi. Eksik taslak geri alındı.",
        },
      };

  const audienceLabels: Record<CommunicationAudienceType, string> = {
    all_guardians: copy.allGuardians,
    class_guardians: copy.classGuardians,
    selected_guardians: copy.selectedGuardians,
    all_members: copy.allMembers,
    selected_members: copy.selectedMembers,
  };

  const errorMessages: Record<string, string> = {
    "invalid-input": copy.errors.invalidInput,
    "recipient-data-unavailable": copy.errors.recipientDataUnavailable,
    "class-required": copy.errors.classRequired,
    "recipient-required": copy.errors.recipientRequired,
    "campaign-save-failed": copy.errors.campaignSaveFailed,
    "recipient-save-failed": copy.errors.recipientSaveFailed,
  };

  const errorMessage = error ? errorMessages[error] ?? null : null;
  const directory = await loadCommunicationRecipientDirectory();
  const validClassId = directory.classes.some(
    (classRoom) => classRoom.id === classId,
  )
    ? classId
    : undefined;

  const recipients = filterRecipientsForAudience({
    audienceType,
    classId: validClassId,
    guardianRecipients: directory.guardianRecipients,
    memberRecipients: directory.memberRecipients,
  });

  const selectedAudienceRequiresChoice =
    audienceType === "selected_guardians" ||
    audienceType === "selected_members";

  const saveDisabled = directory.hasError || recipients.length === 0;
  const previewRecipients = recipients.slice(0, 3);
  const remainingRecipientCount = Math.max(recipients.length - 3, 0);

  return (
    <main className="min-h-screen overflow-x-clip bg-slate-100 p-4 text-slate-900 sm:p-6 md:p-8">
      <div className="mx-auto max-w-[1350px]">
        <PageHeader
          eyebrow={copy.eyebrow}
          title={copy.title}
          description={copy.description}
          actions={
            <Link
              href="/iletisim"
              className="inline-flex min-h-11 items-center justify-center rounded-xl border border-slate-200 bg-white px-5 py-3 text-sm font-bold text-slate-700 transition hover:bg-slate-50"
            >
              ← {copy.back}
            </Link>
          }
        />

        {directory.hasError && (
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

        {errorMessage && (
          <div
            role="alert"
            className="mb-6 rounded-2xl border border-red-200 bg-red-50 p-4 text-red-800"
          >
            <p className="font-bold">{errorMessage}</p>
          </div>
        )}

        <SectionCard
          className="mb-6"
          eyebrow={copy.audienceEyebrow}
          title={copy.audienceTitle}
          description={copy.audienceDescription}
        >
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
            {AUDIENCE_TYPES.map((type) => {
              const active = audienceType === type;

              return (
                <Link
                  key={type}
                  href={`/iletisim/yeni?audience=${type}`}
                  className={`rounded-2xl border p-4 text-sm font-black transition ${
                    active
                      ? "border-[#264253] bg-[#264253] text-white shadow-sm"
                      : "border-slate-200 bg-white text-slate-700 hover:border-[#264253]/30 hover:bg-[#edf4f7] hover:text-[#264253]"
                  }`}
                >
                  {audienceLabels[type]}
                </Link>
              );
            })}
          </div>

          {audienceType === "class_guardians" && (
            <form
              method="get"
              className="mt-5 grid gap-3 rounded-2xl border border-violet-200 bg-violet-50 p-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end"
            >
              <input type="hidden" name="audience" value="class_guardians" />

              <div>
                <label
                  htmlFor="classId"
                  className="mb-2 block text-sm font-black text-violet-950"
                >
                  {copy.classLabel}
                </label>

                <select
                  id="classId"
                  name="classId"
                  defaultValue={validClassId ?? ""}
                  className="min-h-11 w-full rounded-xl border border-violet-200 bg-white px-4 py-3 text-sm font-semibold text-slate-900 outline-none transition focus:border-violet-500 focus:ring-4 focus:ring-violet-500/10"
                >
                  <option value="">{copy.classPlaceholder}</option>
                  {directory.classes.map((classRoom) => (
                    <option key={classRoom.id} value={classRoom.id}>
                      {classRoom.name}
                    </option>
                  ))}
                </select>
              </div>

              <button
                type="submit"
                className="inline-flex min-h-11 items-center justify-center rounded-xl bg-violet-600 px-5 py-3 text-sm font-bold text-white transition hover:bg-violet-700"
              >
                {copy.apply}
              </button>
            </form>
          )}
        </SectionCard>

        <form action={createEmailDraft}>
          <input type="hidden" name="audienceType" value={audienceType} />
          <input type="hidden" name="classId" value={validClassId ?? ""} />

          <SectionCard
            className="mb-6"
            eyebrow={copy.previewEyebrow}
            title={copy.previewTitle}
            description={copy.previewDescription}
            actions={
              <StatusPill tone={recipients.length > 0 ? "info" : "neutral"}>
                {copy.recipientCount.replace(
                  "{count}",
                  recipients.length.toString(),
                )}
              </StatusPill>
            }
          >
            {selectedAudienceRequiresChoice && recipients.length > 0 && (
              <div className="mb-4 rounded-xl border border-cyan-200 bg-cyan-50 p-4 text-sm leading-6 text-cyan-900">
                {copy.selectHint}
              </div>
            )}

            {recipients.length > 0 ? (
              selectedAudienceRequiresChoice ? (
                <RecipientSelectionPanel
                  recipients={recipients}
                  searchLabel={copy.searchRecipients}
                  searchPlaceholder={copy.searchPlaceholder}
                  selectedLabel={copy.selectedCount}
                  visibleLabel={copy.visibleCount}
                  selectVisibleLabel={copy.selectVisible}
                  clearSelectionLabel={copy.clearSelection}
                  sourceLabel={copy.source}
                  noResultsLabel={copy.noSearchResults}
                />
              ) : (
                <div className="grid gap-4">
                  <div className="rounded-2xl border border-blue-200 bg-blue-50 p-4">
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                      <div className="min-w-0">
                        <p className="font-black text-blue-950">
                          {copy.summaryTitle}
                        </p>
                        <p className="mt-1 text-sm leading-6 text-blue-800">
                          {copy.summaryDescription}
                        </p>
                      </div>

                      <StatusPill tone="info" className="shrink-0">
                        {copy.recipientCount.replace(
                          "{count}",
                          recipients.length.toString(),
                        )}
                      </StatusPill>
                    </div>

                    <div className="mt-4 flex flex-wrap gap-2">
                      {previewRecipients.map((recipient) => (
                        <span
                          key={`${recipient.sourceType}-${recipient.email}`}
                          className="rounded-full border border-blue-200 bg-white px-3 py-1.5 text-xs font-black text-blue-900"
                        >
                          {recipient.name}
                        </span>
                      ))}

                      {remainingRecipientCount > 0 && (
                        <span className="rounded-full bg-blue-100 px-3 py-1.5 text-xs font-black text-blue-800">
                          {copy.otherRecipients.replace(
                            "{count}",
                            remainingRecipientCount.toString(),
                          )}
                        </span>
                      )}
                    </div>
                  </div>

                  <details className="group overflow-hidden rounded-2xl border border-slate-200 bg-white">
                    <summary className="flex cursor-pointer list-none items-center justify-between gap-4 px-4 py-3 text-sm font-black text-slate-800 transition hover:bg-slate-50">
                      <span>{copy.showAllRecipients}</span>
                      <span
                        aria-hidden="true"
                        className="text-xs transition group-open:rotate-180"
                      >
                        ▼
                      </span>
                    </summary>

                    <div className="border-t border-slate-200 p-3">
                      <p className="mb-3 text-xs leading-5 text-slate-500">
                        {copy.fullListHint}
                      </p>

                      <div className="max-h-[340px] overflow-y-auto pr-1">
                        <div className="grid gap-2 md:grid-cols-2">
                          {recipients.map((recipient) => (
                            <article
                              key={`${recipient.sourceType}-${recipient.email}`}
                              className="rounded-xl border border-slate-200 bg-slate-50 p-3"
                            >
                              <p className="break-words text-sm font-black text-slate-950">
                                {recipient.name}
                              </p>
                              <p className="mt-1 break-all text-xs font-semibold text-blue-700">
                                {recipient.email}
                              </p>

                              {recipient.sourceLabels.length > 0 && (
                                <p className="mt-2 line-clamp-2 text-xs leading-5 text-slate-500">
                                  <span className="font-black text-slate-600">
                                    {copy.source}: {" "}
                                  </span>
                                  {recipient.sourceLabels.slice(0, 2).join(" · ")}
                                  {recipient.sourceLabels.length > 2
                                    ? ` +${recipient.sourceLabels.length - 2}`
                                    : ""}
                                </p>
                              )}
                            </article>
                          ))}
                        </div>
                      </div>
                    </div>
                  </details>
                </div>
              )
            ) : (
              <EmptyState
                title={copy.noRecipients}
                description={copy.noRecipientsDescription}
              />
            )}
          </SectionCard>

          <SectionCard
            eyebrow={copy.messageEyebrow}
            title={copy.messageTitle}
            description={copy.messageDescription}
          >
            <div className="grid gap-5">
              <div className="grid gap-4 sm:grid-cols-[220px_minmax(0,1fr)]">
                <div>
                  <label
                    htmlFor="language"
                    className="mb-2 block text-sm font-black text-slate-700"
                  >
                    {copy.language}
                  </label>
                  <select
                    id="language"
                    name="language"
                    defaultValue={isGerman ? "de" : "tr"}
                    required
                    className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm font-semibold outline-none transition focus:border-[#264253] focus:ring-4 focus:ring-[#264253]/10"
                  >
                    <option value="tr">{tAudit("common.turkish")}</option>
                    <option value="de">Deutsch</option>
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="subject"
                    className="mb-2 block text-sm font-black text-slate-700"
                  >
                    {copy.subject}
                  </label>
                  <input
                    id="subject"
                    name="subject"
                    type="text"
                    minLength={1}
                    maxLength={200}
                    required
                    placeholder={copy.subjectPlaceholder}
                    className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm outline-none transition placeholder:text-slate-400 focus:border-[#264253] focus:ring-4 focus:ring-[#264253]/10"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="bodyText"
                  className="mb-2 block text-sm font-black text-slate-700"
                >
                  {copy.body}
                </label>
                <textarea
                  id="bodyText"
                  name="bodyText"
                  rows={10}
                  minLength={1}
                  maxLength={20000}
                  required
                  placeholder={copy.bodyPlaceholder}
                  className="w-full resize-y rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm leading-6 outline-none transition placeholder:text-slate-400 focus:border-[#264253] focus:ring-4 focus:ring-[#264253]/10"
                />
              </div>

              <div className="flex flex-col gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-sm leading-6 text-emerald-900">
                  {copy.saveNotice}
                </p>

                <SaveEmailDraftButton
                  label={copy.saveDraft}
                  pendingLabel={copy.savingDraft}
                  disabled={saveDisabled}
                />
              </div>
            </div>
          </SectionCard>
        </form>
      </div>
    </main>
  );
}