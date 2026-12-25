import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { requireAnyRole } from "@/lib/auth";
import PageHeader from "@/components/ui/PageHeader";
import SectionCard from "@/components/ui/SectionCard";
import SubmitButton from "@/components/ui/SubmitButton";
import { createDonor } from "../actions";
import FormDraftKeeper from "@/components/forms/FormDraftKeeper";

type NewDonorPageProps = {
  searchParams: Promise<{
    error?: string;
  }>;
};

const labelClassName =
  "mb-2 block text-sm font-bold text-slate-800";

const controlClassName =
  "min-h-12 w-full rounded-xl border border-slate-300 bg-white/95 px-4 py-3 text-slate-950 shadow-sm outline-none transition placeholder:text-slate-500 focus:border-[#264253] focus:ring-4 focus:ring-[#264253]/10";

export default async function NewDonorPage({
  searchParams,
}: NewDonorPageProps) {
  const tAudit4 = await getTranslations("FinalI18nAudit4");
  await requireAnyRole("admin", "finance");

  const locale = await getLocale();
  const isGerman = locale === "de";

  const { error: formError } = await searchParams;

  return (
    <main className="min-h-screen bg-transparent p-4 text-slate-900 sm:p-6 md:p-8">
      <div className="mx-auto max-w-5xl">
        <PageHeader
          eyebrow={isGerman ? "SPENDENVERWALTUNG" : "BAĞIŞ YÖNETİMİ"}
          title={
            isGerman
              ? "Neuen Spender hinzufügen"
              : "Yeni Bağışçı Ekle"
          }
          description={
            isGerman
              ? "Daten einer spendenden Person oder Organisation strukturiert erfassen."
              : "Bağış yapan kişi veya kurum bilgilerini düzenli ve eksiksiz şekilde kaydet."
          }
          actions={
            <Link
              href="/bagiscilar"
              className="inline-flex min-h-11 items-center justify-center rounded-xl border border-slate-200 bg-white px-5 py-3 text-center text-sm font-black text-slate-700 shadow-sm transition hover:border-slate-300 hover:bg-slate-50"
            >
              {isGerman ? "Zurück zu Spendern" : "Bağışçılara Dön"}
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
                ? "Spender konnte nicht gespeichert werden."
                : "Bağışçı kaydedilemedi."}
            </p>
            <p className="mt-1 text-sm">{formError}</p>
          </div>
        )}

        <form action={createDonor} className="space-y-6">
          <FormDraftKeeper hasError={Boolean(formError)} />
          <SectionCard
            eyebrow={isGerman ? "STAMMDATEN" : "TEMEL BİLGİLER"}
            title={isGerman ? "Spenderdaten" : "Bağışçı Bilgileri"}
            description={
              isGerman
                ? "Lege fest, ob es sich um eine Person oder Organisation handelt, und erfasse die wichtigsten Kontaktdaten."
                : "Bağışçının kişi mi kurum mu olduğunu belirle ve temel iletişim bilgilerini gir."
            }
          >
            <div className="grid gap-5 md:grid-cols-2">
              <div>
                <label htmlFor="donorType" className={labelClassName}>
                  {isGerman ? "Spendertyp *" : "Bağışçı Türü *"}
                </label>

                <select
                  id="donorType"
                  name="donorType"
                  defaultValue="person"
                  required
                  className={controlClassName}
                >
                  <option value="person">
                    {tAudit4("donor.person")}
                  </option>
                  <option value="organization">
                    {isGerman ? "Organisation" : "Kurum"}
                  </option>
                </select>
              </div>

              <div>
                <label htmlFor="displayName" className={labelClassName}>
                  {isGerman ? "Anzeigename *" : "Görünen Ad *"}
                </label>

                <input
                  id="displayName"
                  name="displayName"
                  required
                  placeholder={
                    isGerman
                      ? "z. B. Ahmet Yılmaz oder ABC GmbH"
                      : "Örn. Ahmet Yılmaz veya ABC GmbH"
                  }
                  className={controlClassName}
                />
              </div>

              <div className="md:col-span-2">
                <label
                  htmlFor="contactPersonName"
                  className={labelClassName}
                >
                  {isGerman ? "Kontaktperson" : "İrtibat Kişisi"}
                </label>

                <input
                  id="contactPersonName"
                  name="contactPersonName"
                  placeholder={
                    isGerman
                      ? "Ansprechperson bei institutionellen Spendern"
                      : "Kurum bağışçılarında yetkili kişi"
                  }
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
                ? "Adressdaten sind optional und können bei Bedarf für Korrespondenz oder Spendenbescheinigungen verwendet werden."
                : "Adres bilgileri isteğe bağlıdır; gerektiğinde yazışma veya bağış belgesi için kullanılabilir."
            }
          >
            <div className="grid gap-5 md:grid-cols-2">
              <div className="md:col-span-2">
                <label
                  htmlFor="streetAddress"
                  className={labelClassName}
                >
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
            eyebrow={isGerman ? "INTERN" : "DAHİLİ"}
            title={isGerman ? "Interne Notiz" : "Dahili Not"}
            description={
              isGerman
                ? "Optionale interne Hinweise, die nicht für den Spender bestimmt sind."
                : "Bağışçıya gösterilmeyen, yalnızca kurum içi kullanım için isteğe bağlı notlar."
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
              href="/bagiscilar"
              className="inline-flex min-h-11 items-center justify-center rounded-xl border border-slate-200 bg-white px-5 py-3 text-center text-sm font-black text-slate-700 shadow-sm transition hover:border-slate-300 hover:bg-slate-50"
            >
              {isGerman ? "Abbrechen" : "Vazgeç"}
            </Link>

            <SubmitButton
              pendingText={
                isGerman
                  ? "Spender wird gespeichert..."
                  : "Bağışçı kaydediliyor..."
              }
            >
              {isGerman ? "Spender speichern" : "Bağışçıyı Kaydet"}
            </SubmitButton>
          </div>
        </form>
      </div>
    </main>
  );
}
