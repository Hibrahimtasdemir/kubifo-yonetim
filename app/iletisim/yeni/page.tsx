import Link from "next/link";
import { getLocale } from "next-intl/server";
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

type NewCommunicationPageProps = {
  searchParams: Promise<{
    audience?: string;
    classId?: string;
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
  await requirePermission("communication.email.send");

  const locale = await getLocale();
  const isGerman = locale === "de";
  const { audience, classId } = await searchParams;
  const audienceType = getAudienceType(audience);

  const copy = isGerman
    ? {
        eyebrow: "NEUE E-MAIL",
        title: "E-Mail vorbereiten",
        description:
          "Empfängergruppe auswählen, tatsächliche Empfänger prüfen und anschließend den Nachrichtentext vorbereiten.",
        back: "Zurück zum Kommunikationszentrum",
        audienceEyebrow: "SCHRITT 1",
        audienceTitle: "Empfängergruppe",
        audienceDescription:
          "Für jeden Versand wird eine Empfängerliste als Snapshot gespeichert. Doppelte E-Mail-Adressen werden nur einmal berücksichtigt.",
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
        previewDescription: "Aktuell berechnete eindeutige E-Mail-Empfänger.",
        recipientCount: "{count} Empfänger",
        selectHint:
          "Bei ausgewählten Empfängern werden die Kontrollkästchen im nächsten Schritt mit der Speicherfunktion verbunden.",
        noRecipients: "Keine erreichbaren Empfänger vorhanden",
        noRecipientsDescription:
          "Für die gewählte Gruppe wurde keine verwendbare E-Mail-Adresse gefunden.",
        messageEyebrow: "SCHRITT 3",
        messageTitle: "Nachricht vorbereiten",
        messageDescription:
          "Die Felder sind bereits für den Entwurf vorbereitet. Das Speichern wird im nächsten Implementierungsschritt aktiviert.",
        language: "Nachrichtensprache",
        subject: "Betreff",
        subjectPlaceholder: "z. B. Information zum Unterricht am Samstag",
        body: "Nachricht",
        bodyPlaceholder:
          "Schreibe hier die Information für Eltern oder Vereinsmitglieder.",
        saveDraft: "Entwurf speichern",
        saveDisabled:
          "Die Empfängerberechnung ist aktiv. Das Speichern des Entwurfs wird als Nächstes angebunden.",
        source: "Bezug",
        databaseErrorTitle: "Die Empfängerdaten konnten nicht vollständig geladen werden.",
        databaseErrorDescription:
          "Bitte prüfe die Fehlermeldung im VS-Code-Terminal.",
      }
    : {
        eyebrow: "YENİ E-POSTA",
        title: "E-posta Hazırla",
        description:
          "Alıcı grubunu seç, gerçek alıcıları kontrol et ve ardından mesaj içeriğini hazırla.",
        back: "İletişim Merkezine Dön",
        audienceEyebrow: "1. ADIM",
        audienceTitle: "Alıcı grubu",
        audienceDescription:
          "Her gönderimde alıcı listesi snapshot olarak saklanacak. Aynı e-posta adresi yalnızca bir kez hesaba katılır.",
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
        previewDescription: "Şu anda hesaplanan benzersiz e-posta alıcıları.",
        recipientCount: "{count} alıcı",
        selectHint:
          "Seçili alıcı türlerinde kontrol kutuları bir sonraki adımda taslak kaydetme işlemiyle bağlanacaktır.",
        noRecipients: "Erişilebilir alıcı bulunmuyor",
        noRecipientsDescription:
          "Seçilen grup için kullanılabilir bir e-posta adresi bulunamadı.",
        messageEyebrow: "3. ADIM",
        messageTitle: "Mesajı hazırla",
        messageDescription:
          "Alanlar taslak için hazırlandı. Kaydetme işlemi bir sonraki implementasyon adımında etkinleştirilecek.",
        language: "Mesaj dili",
        subject: "E-posta konusu",
        subjectPlaceholder: "Örn. Cumartesi dersi hakkında bilgilendirme",
        body: "Mesaj",
        bodyPlaceholder:
          "Veli veya dernek üyelerine iletilecek bilgilendirmeyi buraya yazınız.",
        saveDraft: "Taslağı Kaydet",
        saveDisabled:
          "Alıcı hesaplama aktif. Sıradaki adımda taslak kaydetme işlemini bağlıyoruz.",
        source: "Bağlantı",
        databaseErrorTitle: "Alıcı verilerinin tamamı yüklenemedi.",
        databaseErrorDescription:
          "VS Code terminalindeki hata mesajını kontrol et.",
      };

  const audienceLabels: Record<CommunicationAudienceType, string> = {
    all_guardians: copy.allGuardians,
    class_guardians: copy.classGuardians,
    selected_guardians: copy.selectedGuardians,
    all_members: copy.allMembers,
    selected_members: copy.selectedMembers,
  };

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

        <SectionCard
          className="mb-6"
          eyebrow={copy.previewEyebrow}
          title={copy.previewTitle}
          description={copy.previewDescription}
          actions={
            <StatusPill tone={recipients.length > 0 ? "info" : "neutral"}>
              {copy.recipientCount.replace("{count}", recipients.length.toString())}
            </StatusPill>
          }
        >
          {selectedAudienceRequiresChoice && recipients.length > 0 && (
            <div className="mb-4 rounded-xl border border-cyan-200 bg-cyan-50 p-4 text-sm leading-6 text-cyan-900">
              {copy.selectHint}
            </div>
          )}

          {recipients.length > 0 ? (
            <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
              {recipients.map((recipient) => (
                <article
                  key={`${recipient.sourceType}-${recipient.email}`}
                  className="min-w-0 rounded-2xl border border-slate-200 bg-white p-4"
                >
                  <div className="flex min-w-0 items-start gap-3">
                    {selectedAudienceRequiresChoice && (
                      <input
                        type="checkbox"
                        name="recipientId"
                        value={recipient.sourceId}
                        aria-label={recipient.name}
                        className="mt-1 h-4 w-4 shrink-0 rounded border-slate-300"
                      />
                    )}

                    <div className="min-w-0">
                      <h3 className="break-words font-black text-slate-950">
                        {recipient.name}
                      </h3>
                      <p className="mt-1 break-all text-sm font-semibold text-blue-700">
                        {recipient.email}
                      </p>

                      {recipient.sourceLabels.length > 0 && (
                        <div className="mt-3 rounded-xl bg-slate-50 p-3">
                          <p className="text-[11px] font-black tracking-[0.12em] text-slate-400">
                            {copy.source}
                          </p>
                          <ul className="mt-2 space-y-1 text-xs leading-5 text-slate-600">
                            {recipient.sourceLabels.map((label) => (
                              <li key={label}>{label}</li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </div>
                  </div>
                </article>
              ))}
            </div>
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
                  className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm font-semibold outline-none transition focus:border-[#264253] focus:ring-4 focus:ring-[#264253]/10"
                >
                  <option value="tr">Türkçe</option>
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
                  maxLength={200}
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
                maxLength={20000}
                placeholder={copy.bodyPlaceholder}
                className="w-full resize-y rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm leading-6 outline-none transition placeholder:text-slate-400 focus:border-[#264253] focus:ring-4 focus:ring-[#264253]/10"
              />
            </div>

            <div className="flex flex-col gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-sm leading-6 text-amber-900">
                {copy.saveDisabled}
              </p>
              <button
                type="button"
                disabled
                className="inline-flex min-h-11 shrink-0 cursor-not-allowed items-center justify-center rounded-xl bg-slate-300 px-5 py-3 text-sm font-black text-slate-600"
              >
                {copy.saveDraft}
              </button>
            </div>
          </div>
        </SectionCard>
      </div>
    </main>
  );
}