import Link from "next/link";
import { getLocale } from "next-intl/server";
import { requirePermission } from "@/lib/auth";
import MembershipSupportSelector from "@/components/members/MembershipSupportSelector";
import MemberSepaFields from "@/components/members/MemberSepaFields";
import LocalizedDateInput from "@/components/ui/LocalizedDateInput";
import PageHeader from "@/components/ui/PageHeader";
import SectionCard from "@/components/ui/SectionCard";
import SubmitButton from "@/components/ui/SubmitButton";
import { createAssociationMember } from "../actions";
import FormDraftKeeper from "@/components/forms/FormDraftKeeper";

type NewMemberPageProps = {
  searchParams: Promise<{
    error?: string;
  }>;
};

function getTodayInBerlin() {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Berlin",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());

  const year = parts.find((part) => part.type === "year")?.value;
  const month = parts.find((part) => part.type === "month")?.value;
  const day = parts.find((part) => part.type === "day")?.value;

  return `${year}-${month}-${day}`;
}

const labelClassName =
  "mb-2 block text-sm font-bold text-slate-800";

const controlClassName =
  "min-h-12 w-full rounded-xl border border-slate-300 bg-white/95 px-4 py-3 text-slate-950 shadow-sm outline-none transition placeholder:text-slate-500 focus:border-[#264253] focus:ring-4 focus:ring-[#264253]/10";

export default async function NewMemberPage({
  searchParams,
}: NewMemberPageProps) {
  await requirePermission("association.members.manage");

  const locale = await getLocale();
  const isGerman = locale === "de";

  const { error: formError } = await searchParams;
  const today = getTodayInBerlin();

  return (
    <main className="min-h-screen bg-transparent p-4 text-slate-900 sm:p-6 md:p-8">
      <div className="mx-auto max-w-5xl">
        <PageHeader
          eyebrow={isGerman ? "MITGLIEDSVERWALTUNG" : "ÜYELİK YÖNETİMİ"}
          title={
            isGerman
              ? "Neues Mitglied hinzufügen"
              : "Yeni Üye Ekle"
          }
          description={
            isGerman
              ? "Mitgliedsdaten erfassen, Beitragsmodell festlegen und bei Bedarf SEPA-Informationen hinterlegen."
              : "Üye bilgilerini kaydet, aidat modelini belirle ve gerekirse SEPA bilgilerini ekle."
          }
          actions={
            <Link
              href="/uyeler"
              className="inline-flex min-h-11 items-center justify-center rounded-xl border border-slate-200 bg-white px-5 py-3 text-center text-sm font-black text-slate-700 shadow-sm transition hover:border-slate-300 hover:bg-slate-50"
            >
              {isGerman ? "Zurück zu Mitgliedern" : "Üyelere Dön"}
            </Link>
          }
        />

        {formError && (
          <div
            role="alert"
            className="mb-6 rounded-2xl border border-red-200 bg-red-50 p-4 text-red-800 shadow-sm"
          >
            <p className="font-black">
              {isGerman
                ? "Mitglied konnte nicht gespeichert werden."
                : "Üye kaydedilemedi."}
            </p>
            <p className="mt-1 text-sm">{formError}</p>
          </div>
        )}

        <form action={createAssociationMember} className="space-y-6">
          <FormDraftKeeper hasError={Boolean(formError)} />
          <SectionCard
            eyebrow={isGerman ? "STAMMDATEN" : "TEMEL BİLGİLER"}
            title={isGerman ? "Mitgliedsdaten" : "Üye Bilgileri"}
            description={
              isGerman
                ? "Erfasse Mitgliedsnummer, Eintrittsdatum und persönliche Kontaktdaten."
                : "Üye numarası, üyelik başlangıç tarihi ve temel iletişim bilgilerini gir."
            }
          >
            <div className="grid gap-5 md:grid-cols-2">
              <div>
                <label htmlFor="memberNumber" className={labelClassName}>
                  {isGerman ? "Mitgliedsnummer" : "Üye Numarası"}
                </label>

                <input
                  id="memberNumber"
                  name="memberNumber"
                  placeholder={isGerman ? "z. B. KBF-001" : "Örn. KBF-001"}
                  className={controlClassName}
                />
              </div>

              <LocalizedDateInput
                id="joinedDate"
                name="joinedDate"
                label={isGerman ? "Beginn der Mitgliedschaft" : "Üyelik Başlangıç Tarihi"}
                locale={locale}
                defaultValue={today}
                required
                className="self-start"
              />

              <div>
                <label htmlFor="firstName" className={labelClassName}>
                  {isGerman ? "Vorname *" : "Ad *"}
                </label>

                <input
                  id="firstName"
                  name="firstName"
                  required
                  autoComplete="given-name"
                  className={controlClassName}
                />
              </div>

              <div>
                <label htmlFor="lastName" className={labelClassName}>
                  {isGerman ? "Nachname *" : "Soyad *"}
                </label>

                <input
                  id="lastName"
                  name="lastName"
                  required
                  autoComplete="family-name"
                  className={controlClassName}
                />
              </div>

              <div>
                <label htmlFor="phone" className={labelClassName}>
                  {isGerman ? "Telefon" : "Telefon"}
                </label>

                <input
                  id="phone"
                  name="phone"
                  type="tel"
                  autoComplete="tel"
                  className={controlClassName}
                />
              </div>

              <div>
                <label htmlFor="email" className={labelClassName}>
                  {isGerman ? "E-Mail" : "E-posta"}
                </label>

                <input
                  id="email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  className={controlClassName}
                />
              </div>
            </div>
          </SectionCard>

          <SectionCard
            eyebrow={isGerman ? "KONTAKT" : "İLETİŞİM"}
            title={isGerman ? "Adresse" : "Adres"}
            description={
              isGerman
                ? "Adressdaten sind optional und können für Vereinskorrespondenz genutzt werden."
                : "Adres bilgileri isteğe bağlıdır ve dernek yazışmalarında kullanılabilir."
            }
          >
            <div className="grid gap-5 md:grid-cols-2">
              <div className="md:col-span-2">
                <label htmlFor="streetAddress" className={labelClassName}>
                  {isGerman ? "Straße / Hausnummer" : "Cadde / Sokak"}
                </label>

                <input
                  id="streetAddress"
                  name="streetAddress"
                  autoComplete="street-address"
                  className={controlClassName}
                />
              </div>

              <div>
                <label htmlFor="postalCode" className={labelClassName}>
                  {isGerman ? "Postleitzahl" : "Posta Kodu"}
                </label>

                <input
                  id="postalCode"
                  name="postalCode"
                  autoComplete="postal-code"
                  className={controlClassName}
                />
              </div>

              <div>
                <label htmlFor="city" className={labelClassName}>
                  {isGerman ? "Stadt" : "Şehir"}
                </label>

                <input
                  id="city"
                  name="city"
                  autoComplete="address-level2"
                  className={controlClassName}
                />
              </div>
            </div>
          </SectionCard>

          <SectionCard
            eyebrow={isGerman ? "BEITRAG" : "AİDAT"}
            title={isGerman ? "Beitragsinformationen" : "Aidat Bilgisi"}
            description={
              isGerman
                ? "Der reguläre Mitgliedsbeitrag beträgt 10 € pro Monat. Höhere Unterstützungsstufen sind freiwillig und verändern die Mitgliedsrechte nicht."
                : "Temel üyelik aidatı aylık 10 € olarak belirlenmiştir. Daha yüksek destek seviyeleri gönüllüdür ve üyelik haklarını değiştirmez."
            }
          >
            <MembershipSupportSelector />
          </SectionCard>

          <SectionCard
            eyebrow={isGerman ? "ZAHLUNGSWEG" : "ÖDEME YÖNTEMİ"}
            title={isGerman ? "SEPA-Informationen" : "SEPA Bilgileri"}
            description={
              isGerman
                ? "Hinterlege bei Bedarf die Daten für den SEPA-Lastschrifteinzug."
                : "Gerekirse SEPA otomatik tahsilat bilgilerini ekle."
            }
          >
            <MemberSepaFields today={today} />
          </SectionCard>

          <SectionCard
            eyebrow={isGerman ? "INTERN" : "DAHİLİ"}
            title={isGerman ? "Interne Notiz" : "Dahili Not"}
            description={
              isGerman
                ? "Optionale interne Hinweise zur Mitgliedschaft."
                : "Üyelikle ilgili yalnızca kurum içinde görülecek isteğe bağlı notlar."
            }
          >
            <label htmlFor="note" className="sr-only">
              {isGerman ? "Interne Notiz" : "Dahili Not"}
            </label>

            <textarea
              id="note"
              name="note"
              rows={4}
              className={`${controlClassName} resize-y`}
            />
          </SectionCard>

          <div className="flex flex-col-reverse gap-3 pb-2 sm:flex-row sm:justify-end">
            <Link
              href="/uyeler"
              className="inline-flex min-h-11 items-center justify-center rounded-xl border border-slate-200 bg-white px-5 py-3 text-center text-sm font-black text-slate-700 shadow-sm transition hover:border-slate-300 hover:bg-slate-50"
            >
              {isGerman ? "Abbrechen" : "İptal"}
            </Link>

            <SubmitButton
              pendingText={
                isGerman
                  ? "Mitglied wird gespeichert..."
                  : "Üye kaydediliyor..."
              }
            >
              {isGerman ? "Mitglied speichern" : "Üyeyi Kaydet"}
            </SubmitButton>
          </div>
        </form>
      </div>
    </main>
  );
}
