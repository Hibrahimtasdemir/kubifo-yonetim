import Link from "next/link";
import StudentRegistrationGuardianFields from "@/components/StudentRegistrationGuardianFields";
import StudentRegistrationPaymentMethodFields from "@/components/StudentRegistrationPaymentMethodFields";
import {
  getLocale,
  getTranslations,
} from "next-intl/server";
import LocalizedDateInput from "@/components/ui/LocalizedDateInput";
import SubmitButton from "@/components/ui/SubmitButton";
import PageHeader from "@/components/ui/PageHeader";
import SectionCard from "@/components/ui/SectionCard";
import StatCard from "@/components/ui/StatCard";
import StatusPill from "@/components/ui/StatusPill";
import { requireAnyRole } from "@/lib/auth";
import { isSepaEncryptionConfigured } from "@/lib/env/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { createStudentRegistration } from "./actions";

type ClassRoom = {
  id: string;
  name: string;
  meeting_day: string;
  start_time: string;
  end_time: string;
};

type EducationFeePlan = {
  id: string;
  academic_year: string;
  monthly_fee: number | string;
  registration_fee: number | string;
  annual_material_fee: number | string;
  collection_day: number;
  valid_from: string;
  valid_until: string;
  note: string | null;
  is_active: boolean;
};

type SiblingStudentRow = {
  id: string;
  first_name: string;
  last_name: string;
};

type PrimaryGuardianLinkRow = {
  student_id: string;
};

type NewStudentPageProps = {
  searchParams: Promise<{
    error?: string;
  }>;
};

function toNumber(
  value:
    | number
    | string
    | null
    | undefined
) {
  const numberValue = Number(
    value ?? 0
  );

  return Number.isFinite(numberValue)
    ? numberValue
    : 0;
}

function getNumberLocale(
  locale: string
) {
  return locale === "de"
    ? "de-DE"
    : "tr-TR";
}

function formatEuro(
  amount:
    | number
    | string,
  locale: string
) {
  return new Intl.NumberFormat(
    locale,
    {
      style: "currency",
      currency: "EUR",
    }
  ).format(toNumber(amount));
}

function formatDate(
  value: string,
  locale: string
) {
  const date = new Date(
    `${value.slice(
      0,
      10
    )}T12:00:00`
  );

  if (
    Number.isNaN(date.getTime())
  ) {
    return "—";
  }

  return new Intl.DateTimeFormat(
    locale,
    {
      dateStyle: "medium",
    }
  ).format(date);
}

function getTodayInBerlin() {
  const now = new Date();

  const parts =
    new Intl.DateTimeFormat(
      "en-CA",
      {
        timeZone:
          "Europe/Berlin",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
      }
    ).formatToParts(now);

  const year =
    parts.find(
      (part) =>
        part.type === "year"
    )?.value ??
    String(now.getFullYear());

  const month =
    parts.find(
      (part) =>
        part.type === "month"
    )?.value ??
    String(
      now.getMonth() + 1
    ).padStart(2, "0");

  const day =
    parts.find(
      (part) =>
        part.type === "day"
    )?.value ??
    String(
      now.getDate()
    ).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

function normalizeDay(
  value: string
) {
  return value
    .trim()
    .toLocaleLowerCase("tr-TR")
    .replaceAll("ı", "i")
    .replaceAll("ş", "s")
    .replaceAll("ç", "c")
    .replaceAll("ğ", "g")
    .replaceAll("ü", "u")
    .replaceAll("ö", "o");
}

function translateMeetingDay(
  value: string,
  labels: Record<
    string,
    string
  >
) {
  const aliases: Record<
    string,
    keyof typeof labels
  > = {
    pazartesi: "monday",
    monday: "monday",
    montag: "monday",
    sali: "tuesday",
    tuesday: "tuesday",
    dienstag: "tuesday",
    carsamba: "wednesday",
    wednesday: "wednesday",
    mittwoch: "wednesday",
    persembe: "thursday",
    thursday: "thursday",
    donnerstag: "thursday",
    cuma: "friday",
    friday: "friday",
    freitag: "friday",
    cumartesi: "saturday",
    saturday: "saturday",
    samstag: "saturday",
    pazar: "sunday",
    sunday: "sunday",
    sonntag: "sunday",
  };

  const key =
    aliases[
      normalizeDay(value)
    ];

  return key
    ? labels[key]
    : value;
}

export default async function NewStudentPage({
  searchParams,
}: NewStudentPageProps) {
  const [
    ,
    locale,
    t,
    actions,
  ] = await Promise.all([
    requireAnyRole("admin"),
    getLocale(),
    getTranslations(
      "Students.new"
    ),
    getTranslations(
      "Actions"
    ),
  ]);

  const {
    error: formError,
  } = await searchParams;

  const today =
    getTodayInBerlin();

  const [
    classesResponse,
    feePlanResponse,
    siblingStudentsResponse,
    primaryGuardianLinksResponse,
  ] = await Promise.all([
    supabaseAdmin
      .from("classes")
      .select(
        "id, name, meeting_day, start_time, end_time"
      )
      .eq("is_active", true)
      .order("name"),

    supabaseAdmin
      .from(
        "education_fee_plans"
      )
      .select(
        "id, academic_year, monthly_fee, registration_fee, annual_material_fee, collection_day, valid_from, valid_until, note, is_active"
      )
      .eq("is_active", true)
      .maybeSingle(),

    supabaseAdmin
      .from("students")
      .select(
        "id, first_name, last_name"
      )
      .eq("is_active", true)
      .order("last_name")
      .order("first_name"),

    supabaseAdmin
      .from("student_guardians")
      .select("student_id")
      .eq("is_primary", true),
  ]);

  const classesError =
    classesResponse.error;

  const feePlanError =
    feePlanResponse.error;

  const siblingStudentsError =
    siblingStudentsResponse.error;

  const primaryGuardianLinksError =
    primaryGuardianLinksResponse.error;

  if (classesError) {
    console.error(
      "[Yeni öğrenci formu sınıf verisi hatası]",
      {
        code:
          classesError.code,
        message:
          classesError.message,
        details:
          classesError.details,
        hint:
          classesError.hint,
      }
    );
  }

  if (feePlanError) {
    console.error(
      "[Yeni öğrenci formu aktif ücret tarifesi hatası]",
      {
        code:
          feePlanError.code,
        message:
          feePlanError.message,
        details:
          feePlanError.details,
        hint:
          feePlanError.hint,
      }
    );
  }

  if (
    siblingStudentsError ||
    primaryGuardianLinksError
  ) {
    console.error(
      "[Yeni öğrenci formu kardeş/veli seçenekleri alınamadı]",
      {
        siblingStudentsError,
        primaryGuardianLinksError,
      }
    );
  }

  const classes =
    (classesResponse.data ??
      []) as ClassRoom[];

  const primaryGuardianCountByStudent =
    new Map<string, number>();

  for (
    const row of
    primaryGuardianLinksResponse.data ??
    []
  ) {
    const link =
      row as PrimaryGuardianLinkRow;

    primaryGuardianCountByStudent.set(
      link.student_id,
      (
        primaryGuardianCountByStudent.get(
          link.student_id
        ) ?? 0
      ) + 1
    );
  }

  const siblingStudents =
    (
      siblingStudentsResponse.data ??
      []
    )
      .filter(
        (row) =>
          primaryGuardianCountByStudent.get(
            (
              row as SiblingStudentRow
            ).id
          ) === 1
      )
      .map((row) => {
        const student =
          row as SiblingStudentRow;

        return {
          id: student.id,
          name:
            `${student.first_name} ${student.last_name}`.trim(),
        };
      });

  const activeFeePlan =
    feePlanResponse.data as
      | EducationFeePlan
      | null;

  const numberLocale =
    getNumberLocale(locale);

  const monthlyFee =
    toNumber(
      activeFeePlan?.monthly_fee
    );

  const registrationFee =
    toNumber(
      activeFeePlan?.registration_fee
    );

  const annualMaterialFee =
    toNumber(
      activeFeePlan?.annual_material_fee
    );

  const initialTotal =
    monthlyFee +
    registrationFee +
    annualMaterialFee;

  const sepaEncryptionConfigured =
    isSepaEncryptionConfigured();

  const canSubmit =
    classes.length > 0 &&
    Boolean(activeFeePlan) &&
    !classesError &&
    !feePlanError;

  const weekdayLabels = {
    monday: t(
      "weekdays.monday"
    ),
    tuesday: t(
      "weekdays.tuesday"
    ),
    wednesday: t(
      "weekdays.wednesday"
    ),
    thursday: t(
      "weekdays.thursday"
    ),
    friday: t(
      "weekdays.friday"
    ),
    saturday: t(
      "weekdays.saturday"
    ),
    sunday: t(
      "weekdays.sunday"
    ),
  };

  const ui =
    locale === "de"
      ? {
          feePlanEyebrow:
            "AKTIVER GEBÜHRENTARIF",
          feePlanTitle:
            "Gebühren für diese Anmeldung",
          feePlanDescription:
            "Die Beträge werden aus dem aktiven Tarif übernommen und bei der Anmeldung dauerhaft gespeichert.",
          academicYear:
            "Bildungsjahr",
          validity:
            "Gültigkeit",
          collectionDay:
            "SEPA-Einzug",
          collectionDayValue: (
            day: number
          ) =>
            `Monatlich am ${day}. Tag`,
          noFeePlanTitle:
            "Kein aktiver Gebührentarif",
          noFeePlanDescription:
            "Vor der Schüleranmeldung muss unter Einstellungen ein aktiver Gebührentarif festgelegt werden.",
          openFeePlans:
            "Gebührentarife öffnen",
          feePlanErrorTitle:
            "Der aktive Gebührentarif konnte nicht geladen werden.",
          feePlanErrorDescription:
            "Prüfe, ob die SQL-Migration ausgeführt wurde und kontrolliere die Fehlermeldung im Terminal.",
          totalHint:
            "Monatlicher Bildungsbeitrag + einmalige Anmeldegebühr + jährlicher Materialbeitrag",
          feePlanNote:
            "Tarifhinweis",
          immutableHint:
            "Spätere Tarifänderungen verändern diese Schüleranmeldung nicht.",
          paymentMethodEyebrow:
            "ZAHLUNGSART",
          paymentMethodTitle:
            "Wie werden die Bildungsbeiträge bezahlt?",
          paymentMethodDescription:
            "Wähle die vereinbarte Zahlungsart. Bankdaten werden nur bei SEPA-Lastschrift benötigt.",
          cashTitle:
            "Barzahlung",
          cashDescription:
            "Die Bildungsbeiträge werden persönlich bezahlt. Für die Anmeldung sind keine Bankdaten und kein SEPA-Mandat erforderlich.",
          cashBadge:
            "Keine Bankdaten erforderlich",
          sepaOptionTitle:
            "SEPA-Lastschrift",
          sepaOptionDescription:
            "KUBIFO e.V. erhält ein Mandat für die wiederkehrende Abbuchung der Bildungsbeiträge.",
          sepaUnavailable:
            "SEPA ist derzeit nicht verfügbar, weil die sichere Verschlüsselung nicht konfiguriert ist. Barzahlung bleibt möglich.",
          sepaEyebrow:
            "SEPA-BASISLASTSCHRIFTMANDAT",
          sepaTitle:
            "Bankverbindung und Einzugsermächtigung",
          sepaDescription:
            "Die Bankverbindung wird verschlüsselt gespeichert und ausschließlich für die vereinbarten wiederkehrenden Bildungsbeiträge verwendet.",
          accountHolder:
            "Kontoinhaber",
          accountHolderPlaceholder:
            "Vor- und Nachname des Kontoinhabers",
          iban:
            "IBAN",
          ibanPlaceholder:
            "DE00 0000 0000 0000 0000 00",
          bic:
            "BIC (optional)",
          bicPlaceholder:
            "GENODED1XXX",
          bankName:
            "Kreditinstitut (optional)",
          bankNamePlaceholder:
            "Name der Bank",
          mandatePlace:
            "Ort der Mandatserteilung",
          mandatePlacePlaceholder:
            "z. B. Siegburg",
          mandateDate:
            "Datum der Mandatserteilung",
          encryptedBadge:
            "IBAN verschlüsselt",
          recurringBadge:
            "Wiederkehrende Zahlung",
          sepaConsentTitle:
            "SEPA-Lastschriftmandat erteilen",
          sepaConsentText: (
            amount: string,
            day: number
          ) =>
            `Ich ermächtige KUBIFO e.V., den monatlichen Bildungsbeitrag in Höhe von ${amount} grundsätzlich am ${day}. eines Monats bzw. am folgenden Bankarbeitstag per SEPA-Basislastschrift vom angegebenen Konto einzuziehen. Zugleich weise ich mein Kreditinstitut an, die von KUBIFO e.V. gezogenen Lastschriften einzulösen.`,
          sepaSecurityNote:
            "Die vollständige IBAN wird weder im Aktivitätsprotokoll noch in Listenansichten gespeichert oder angezeigt.",
          encryptionMissingTitle:
            "SEPA-Verschlüsselung ist noch nicht konfiguriert.",
          encryptionMissingDescription:
            "Füge SEPA_ENCRYPTION_KEY in .env.local hinzu und starte den Entwicklungsserver neu. SEPA-Anmeldungen bleiben bis dahin deaktiviert; Barzahlung ist weiterhin möglich.",
        }
      : {
          feePlanEyebrow:
            "AKTİF ÜCRET TARİFESİ",
          feePlanTitle:
            "Bu kayıt için uygulanacak ücretler",
          feePlanDescription:
            "Tutarlar aktif tarifeden alınır ve öğrenci kaydı tamamlandığında geçmişi korumak için kayıt verisine kopyalanır.",
          academicYear:
            "Eğitim dönemi",
          validity:
            "Geçerlilik",
          collectionDay:
            "SEPA tahsilatı",
          collectionDayValue: (
            day: number
          ) =>
            `Her ayın ${day}. günü`,
          noFeePlanTitle:
            "Aktif ücret tarifesi bulunmuyor",
          noFeePlanDescription:
            "Öğrenci kaydı yapılmadan önce Ayarlar bölümünden aktif bir ücret tarifesi tanımlanmalıdır.",
          openFeePlans:
            "Ücret Tarifelerini Aç",
          feePlanErrorTitle:
            "Aktif ücret tarifesi alınamadı.",
          feePlanErrorDescription:
            "SQL migration dosyasının çalıştırıldığını ve terminaldeki hata mesajını kontrol et.",
          totalHint:
            "Aylık Eğitim Aidatı + bir defalık kayıt ücreti + yıllık materyal ücreti",
          feePlanNote:
            "Tarife notu",
          immutableHint:
            "Daha sonra tarifede yapılan değişiklikler bu öğrenci kaydını değiştirmez.",
          paymentMethodEyebrow:
            "ÖDEME YÖNTEMİ",
          paymentMethodTitle:
            "Eğitim aidatı nasıl ödenecek?",
          paymentMethodDescription:
            "Veliyle kararlaştırılan ödeme yöntemini seç. Banka bilgileri yalnızca SEPA otomatik tahsilat seçildiğinde istenir.",
          cashTitle:
            "Elden Ödeme",
          cashDescription:
            "Eğitim aidatı elden ödenir. Öğrenci kaydı için banka bilgisi ve SEPA talimatı gerekmez.",
          cashBadge:
            "Banka bilgisi gerekmez",
          sepaOptionTitle:
            "SEPA Otomatik Tahsilat",
          sepaOptionDescription:
            "KUBIFO e.V. eğitim aidatlarını düzenli olarak banka hesabından tahsil etmek için yetkilendirilir.",
          sepaUnavailable:
            "Güvenli şifreleme yapılandırılmadığı için SEPA şu anda kullanılamıyor. Elden ödeme ile kayıt yapılabilir.",
          sepaEyebrow:
            "SEPA OTOMATİK TAHSİLAT TALİMATI",
          sepaTitle:
            "Banka bilgileri ve tahsilat yetkisi",
          sepaDescription:
            "Banka bilgisi şifrelenerek saklanır ve yalnızca kararlaştırılan düzenli Eğitim Aidatı tahsilatlarında kullanılır.",
          accountHolder:
            "Hesap Sahibi",
          accountHolderPlaceholder:
            "Hesap sahibinin adı ve soyadı",
          iban:
            "IBAN",
          ibanPlaceholder:
            "DE00 0000 0000 0000 0000 00",
          bic:
            "BIC (isteğe bağlı)",
          bicPlaceholder:
            "GENODED1XXX",
          bankName:
            "Banka Adı (isteğe bağlı)",
          bankNamePlaceholder:
            "Banka veya kredi kuruluşu",
          mandatePlace:
            "Talimatın Verildiği Yer",
          mandatePlacePlaceholder:
            "Örn. Siegburg",
          mandateDate:
            "Talimat Tarihi",
          encryptedBadge:
            "IBAN şifreli saklanır",
          recurringBadge:
            "Düzenli tahsilat",
          sepaConsentTitle:
            "SEPA otomatik tahsilat yetkisi veriyorum",
          sepaConsentText: (
            amount: string,
            day: number
          ) =>
            `KUBIFO e.V.'yi aylık ${amount} Eğitim Aidatını, normal olarak her ayın ${day}. gününde veya takip eden ilk banka iş gününde, belirttiğim hesaptan SEPA otomatik tahsilat yöntemiyle çekmek üzere yetkilendiriyorum. Aynı zamanda bankama KUBIFO e.V. tarafından gönderilen tahsilatları ödeme talimatı veriyorum.`,
          sepaSecurityNote:
            "Tam IBAN işlem geçmişine veya liste ekranlarına yazılmaz ve bu alanlarda gösterilmez.",
          encryptionMissingTitle:
            "SEPA şifreleme anahtarı henüz yapılandırılmamış.",
          encryptionMissingDescription:
            ".env.local dosyasına SEPA_ENCRYPTION_KEY ekleyip geliştirme sunucusunu yeniden başlat. Bu yapılana kadar SEPA kayıtları devre dışıdır; Elden Ödeme ile kayıt yapılabilir.",
        };

  const guardianUi =
    locale === "de"
      ? {
          sourceLegend:
            "Quelle der erziehungsberechtigten Person",
          newTitle:
            "Neue erziehungsberechtigte Person",
          newDescription:
            "Lege für diese Familie einen neuen Datensatz mit Kontakt- und Adressdaten an.",
          siblingTitle:
            "Vorhandene Person eines Geschwisterkindes verwenden",
          siblingDescription:
            "Wähle ein bereits angemeldetes Geschwisterkind. Die vorhandene primäre erziehungsberechtigte Person wird sicher übernommen.",
          siblingLabel:
            "Geschwisterkind",
          siblingPlaceholder:
            "Geschwisterkind auswählen",
          siblingEmpty:
            "Es ist aktuell kein aktiver Schüler mit einer primären erziehungsberechtigten Person verfügbar.",
        }
      : {
          sourceLegend:
            "Veli kaynağı",
          newTitle:
            "Yeni veli kaydı",
          newDescription:
            "Bu aile için iletişim ve adres bilgileriyle yeni bir veli kaydı oluştur.",
          siblingTitle:
            "Kardeşin mevcut velisini kullan",
          siblingDescription:
            "Kayıtlı bir kardeş öğrenci seç. Kardeşin mevcut birincil velisi güvenli şekilde yeni öğrenciye bağlanır.",
          siblingLabel:
            "Kardeş öğrenci",
          siblingPlaceholder:
            "Kardeş öğrenci seçiniz",
          siblingEmpty:
            "Birincil veli bağlantısı bulunan aktif bir öğrenci henüz yok.",
        };

  return (
    <main className="min-h-screen bg-transparent p-4 text-slate-900 sm:p-6 md:p-8">
      <div className="mx-auto max-w-5xl">
        <PageHeader
          eyebrow={t(
            "header.eyebrow"
          )}
          title={t(
            "header.title"
          )}
          description={t(
            "header.description"
          )}
          actions={
            <>
              <Link
                href="/ogrenciler"
                className="inline-flex min-h-11 items-center justify-center rounded-xl border border-slate-300 bg-white px-5 py-3 text-center text-sm font-bold text-slate-700 shadow-sm transition hover:border-slate-400 hover:bg-slate-50"
              >
                ←{" "}
                {t(
                  "header.backToList"
                )}
              </Link>

              <Link
                href="/ayarlar/ucret-tarifeleri"
                className="inline-flex min-h-11 items-center justify-center rounded-xl border border-[#264253]/30 bg-[#edf4f7] px-5 py-3 text-center text-sm font-bold text-[#264253] shadow-sm transition hover:bg-[#dce9ef]"
              >
                {ui.openFeePlans}
              </Link>
            </>
          }
        />

        {formError && (
          <div
            role="alert"
            className="mb-6 rounded-2xl border border-red-300 bg-red-50 p-4 text-red-800"
          >
            <p className="font-bold">
              {t(
                "errors.registrationTitle"
              )}
            </p>

            <p className="mt-1 break-words text-sm leading-6">
              {formError}
            </p>
          </div>
        )}

        {classesError && (
          <div
            role="alert"
            className="mb-6 rounded-2xl border border-red-300 bg-red-50 p-4 text-red-800"
          >
            {t(
              "errors.classes"
            )}
          </div>
        )}

        {feePlanError && (
          <div
            role="alert"
            className="mb-6 rounded-2xl border border-red-300 bg-red-50 p-4 text-red-800"
          >
            <p className="font-bold">
              {
                ui.feePlanErrorTitle
              }
            </p>

            <p className="mt-1 text-sm leading-6">
              {
                ui.feePlanErrorDescription
              }
            </p>
          </div>
        )}

        {!activeFeePlan &&
          !feePlanError && (
          <div className="mb-6 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-amber-900">
            <p className="font-bold">
              {
                ui.noFeePlanTitle
              }
            </p>

            <p className="mt-1 text-sm leading-6">
              {
                ui.noFeePlanDescription
              }
            </p>

            <Link
              href="/ayarlar/ucret-tarifeleri"
              className="mt-3 inline-flex min-h-10 items-center justify-center rounded-xl border border-amber-300 bg-white px-4 py-2 text-sm font-bold text-amber-800 transition hover:bg-amber-100"
            >
              {ui.openFeePlans}
            </Link>
          </div>
        )}

        {!sepaEncryptionConfigured && (
          <div
            role="status"
            className="mb-6 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-amber-900"
          >
            <p className="font-black">
              {
                ui.encryptionMissingTitle
              }
            </p>

            <p className="mt-1 text-sm leading-6">
              {
                ui.encryptionMissingDescription
              }
            </p>
          </div>
        )}

        <form
          action={
            createStudentRegistration
          }
          className="space-y-6"
        >
          {activeFeePlan && (
            <input
              type="hidden"
              name="feePlanId"
              value={
                activeFeePlan.id
              }
            />
          )}

          <SectionCard
            eyebrow={t(
              "studentSection.eyebrow"
            )}
            title={t(
              "studentSection.title"
            )}
          >
            <div className="grid min-w-0 gap-4 md:grid-cols-2">
              <div className="min-w-0">
                <label
                  htmlFor="studentFirstName"
                  className="mb-2 block text-sm font-bold text-slate-700"
                >
                  {t(
                    "fields.studentFirstName.label"
                  )}{" "}
                  *
                </label>

                <input
                  id="studentFirstName"
                  name="studentFirstName"
                  required
                  maxLength={100}
                  autoComplete="given-name"
                  placeholder={t(
                    "fields.studentFirstName.placeholder"
                  )}
                  className="min-h-12 w-full rounded-xl border border-slate-300 bg-white/95 px-4 py-3 text-slate-950 shadow-sm outline-none transition focus:border-[#264253] focus:ring-4 focus:ring-[#264253]/10"
                />
              </div>

              <div className="min-w-0">
                <label
                  htmlFor="studentLastName"
                  className="mb-2 block text-sm font-bold text-slate-700"
                >
                  {t(
                    "fields.studentLastName.label"
                  )}{" "}
                  *
                </label>

                <input
                  id="studentLastName"
                  name="studentLastName"
                  required
                  maxLength={100}
                  autoComplete="family-name"
                  placeholder={t(
                    "fields.studentLastName.placeholder"
                  )}
                  className="min-h-12 w-full rounded-xl border border-slate-300 bg-white/95 px-4 py-3 text-slate-950 shadow-sm outline-none transition focus:border-[#264253] focus:ring-4 focus:ring-[#264253]/10"
                />
              </div>

              <LocalizedDateInput
                id="birthDate"
                name="birthDate"
                label={t(
                  "fields.birthDate.label"
                )}
                locale={locale}
                max={today}
              />

              <div className="min-w-0">
                <label
                  htmlFor="schoolName"
                  className="mb-2 block text-sm font-bold text-slate-700"
                >
                  {t(
                    "fields.schoolName.label"
                  )}
                </label>

                <input
                  id="schoolName"
                  name="schoolName"
                  maxLength={200}
                  placeholder={t(
                    "fields.schoolName.placeholder"
                  )}
                  className="min-h-12 w-full rounded-xl border border-slate-300 bg-white/95 px-4 py-3 text-slate-950 shadow-sm outline-none transition focus:border-[#264253] focus:ring-4 focus:ring-[#264253]/10"
                />
              </div>

              <div className="min-w-0">
                <label
                  htmlFor="schoolGrade"
                  className="mb-2 block text-sm font-bold text-slate-700"
                >
                  {t(
                    "fields.schoolGrade.label"
                  )}
                </label>

                <input
                  id="schoolGrade"
                  name="schoolGrade"
                  maxLength={50}
                  placeholder={t(
                    "fields.schoolGrade.placeholder"
                  )}
                  className="min-h-12 w-full rounded-xl border border-slate-300 bg-white/95 px-4 py-3 text-slate-950 shadow-sm outline-none transition focus:border-[#264253] focus:ring-4 focus:ring-[#264253]/10"
                />
              </div>

              <LocalizedDateInput
                id="registrationDate"
                name="registrationDate"
                label={t(
                  "fields.registrationDate.label"
                )}
                locale={locale}
                defaultValue={today}
                max={today}
                required
              />
            </div>
          </SectionCard>

          <StudentRegistrationGuardianFields
            siblingStudents={
              siblingStudents
            }
            labels={{
              sectionEyebrow:
                t(
                  "guardianSection.eyebrow"
                ),
              sectionTitle:
                t(
                  "guardianSection.title"
                ),
              sourceLegend:
                guardianUi.sourceLegend,
              newTitle:
                guardianUi.newTitle,
              newDescription:
                guardianUi.newDescription,
              siblingTitle:
                guardianUi.siblingTitle,
              siblingDescription:
                guardianUi.siblingDescription,
              siblingLabel:
                guardianUi.siblingLabel,
              siblingPlaceholder:
                guardianUi.siblingPlaceholder,
              siblingEmpty:
                guardianUi.siblingEmpty,
              firstNameLabel:
                t(
                  "fields.guardianFirstName.label"
                ),
              firstNamePlaceholder:
                t(
                  "fields.guardianFirstName.placeholder"
                ),
              lastNameLabel:
                t(
                  "fields.guardianLastName.label"
                ),
              lastNamePlaceholder:
                t(
                  "fields.guardianLastName.placeholder"
                ),
              streetAddressLabel:
                t(
                  "fields.guardianStreetAddress.label"
                ),
              streetAddressPlaceholder:
                t(
                  "fields.guardianStreetAddress.placeholder"
                ),
              postalCodeLabel:
                t(
                  "fields.guardianPostalCode.label"
                ),
              postalCodePlaceholder:
                t(
                  "fields.guardianPostalCode.placeholder"
                ),
              cityLabel:
                t(
                  "fields.guardianCity.label"
                ),
              cityPlaceholder:
                t(
                  "fields.guardianCity.placeholder"
                ),
              phoneLabel:
                t(
                  "fields.guardianPhone.label"
                ),
              phonePlaceholder:
                t(
                  "fields.guardianPhone.placeholder"
                ),
              emailLabel:
                t(
                  "fields.guardianEmail.label"
                ),
              emailPlaceholder:
                t(
                  "fields.guardianEmail.placeholder"
                ),
            }}
          />

          <SectionCard
            eyebrow={t(
              "educationSection.eyebrow"
            )}
            title={t(
              "educationSection.title"
            )}
            description={t(
              "educationSection.description"
            )}
          >
            <div className="min-w-0">
              <label
                htmlFor="classId"
                className="mb-2 block text-sm font-bold text-slate-700"
              >
                {t(
                  "fields.classId.label"
                )}{" "}
                *
              </label>

              <select
                id="classId"
                name="classId"
                required
                defaultValue=""
                className="min-h-12 w-full rounded-xl border border-slate-300 bg-white/95 px-4 py-3 text-slate-950 shadow-sm outline-none transition focus:border-[#264253] focus:ring-4 focus:ring-[#264253]/10"
              >
                <option
                  value=""
                  disabled
                >
                  {t(
                    "fields.classId.placeholder"
                  )}
                </option>

                {classes.map(
                  (classRoom) => (
                    <option
                      key={
                        classRoom.id
                      }
                      value={
                        classRoom.id
                      }
                    >
                      {classRoom.name}
                      {" · "}
                      {translateMeetingDay(
                        classRoom.meeting_day,
                        weekdayLabels
                      )}
                      {" "}
                      {classRoom.start_time.slice(
                        0,
                        5
                      )}
                      –
                      {classRoom.end_time.slice(
                        0,
                        5
                      )}
                    </option>
                  )
                )}
              </select>

              {classes.length ===
                0 &&
                !classesError && (
                  <p className="mt-3 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm font-semibold text-amber-800">
                    {t(
                      "educationSection.noClasses"
                    )}
                  </p>
                )}
            </div>
          </SectionCard>

          <SectionCard
            eyebrow={
              ui.feePlanEyebrow
            }
            title={ui.feePlanTitle}
            description={
              ui.feePlanDescription
            }
            actions={
              activeFeePlan ? (
                <StatusPill
                  tone="success"
                  shine
                >
                  {
                    activeFeePlan.academic_year
                  }
                </StatusPill>
              ) : (
                <StatusPill tone="warning">
                  {
                    ui.noFeePlanTitle
                  }
                </StatusPill>
              )
            }
          >
            {activeFeePlan ? (
              <>
                <div className="mb-4 grid min-w-0 gap-3 sm:grid-cols-3">
                  <div className="rounded-xl border border-slate-300 bg-slate-50 p-4">
                    <p className="text-xs font-black tracking-[0.12em] text-slate-400">
                      {
                        ui.academicYear
                      }
                    </p>

                    <p className="mt-2 break-words font-black text-slate-900">
                      {
                        activeFeePlan.academic_year
                      }
                    </p>
                  </div>

                  <div className="rounded-xl border border-slate-300 bg-slate-50 p-4">
                    <p className="text-xs font-black tracking-[0.12em] text-slate-400">
                      {ui.validity}
                    </p>

                    <p className="mt-2 break-words text-sm font-black text-slate-900">
                      {formatDate(
                        activeFeePlan.valid_from,
                        numberLocale
                      )}
                      {" – "}
                      {formatDate(
                        activeFeePlan.valid_until,
                        numberLocale
                      )}
                    </p>
                  </div>

                  <div className="rounded-xl border border-[#264253]/30 bg-[#edf4f7] p-4">
                    <p className="text-xs font-black tracking-[0.12em] text-[#264253]">
                      {
                        ui.collectionDay
                      }
                    </p>

                    <p className="mt-2 break-words font-black text-[#264253]">
                      {ui.collectionDayValue(
                        activeFeePlan.collection_day
                      )}
                    </p>
                  </div>
                </div>

                <div className="grid min-w-0 gap-4 md:grid-cols-3">
                  <StatCard
                    title={t(
                      "fees.monthly.title"
                    )}
                    value={formatEuro(
                      monthlyFee,
                      numberLocale
                    )}
                    description={t(
                      "fees.monthly.description"
                    )}
                    tone="emerald"
                  />

                  <StatCard
                    title={t(
                      "fees.registration.title"
                    )}
                    value={formatEuro(
                      registrationFee,
                      numberLocale
                    )}
                    description={t(
                      "fees.registration.description"
                    )}
                    tone="violet"
                  />

                  <StatCard
                    title={t(
                      "fees.material.title"
                    )}
                    value={formatEuro(
                      annualMaterialFee,
                      numberLocale
                    )}
                    description={t(
                      "fees.material.description"
                    )}
                    tone="amber"
                  />
                </div>

                <div className="mt-4 rounded-2xl border border-emerald-300 bg-emerald-50 p-4 sm:p-5">
                  <div className="flex min-w-0 flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div className="min-w-0">
                      <p className="font-bold text-emerald-900">
                        {t(
                          "fees.total.title",
                          {
                            amount:
                              formatEuro(
                                initialTotal,
                                numberLocale
                              ),
                          }
                        )}
                      </p>

                      <p className="mt-2 break-words text-sm leading-6 text-emerald-800">
                        {
                          ui.totalHint
                        }
                      </p>
                    </div>

                    <p className="shrink-0 break-words text-2xl font-black tabular-nums text-emerald-950">
                      {formatEuro(
                        initialTotal,
                        numberLocale
                      )}
                    </p>
                  </div>

                  <p className="mt-3 border-t border-emerald-300 pt-3 text-xs font-semibold leading-5 text-emerald-800">
                    {
                      ui.immutableHint
                    }
                  </p>
                </div>

                {activeFeePlan.note && (
                  <div className="mt-4 rounded-xl border border-amber-300 bg-amber-50 p-4">
                    <p className="text-xs font-black tracking-[0.12em] text-amber-700">
                      {
                        ui.feePlanNote
                      }
                    </p>

                    <p className="mt-2 break-words text-sm leading-6 text-amber-900">
                      {
                        activeFeePlan.note
                      }
                    </p>
                  </div>
                )}
              </>
            ) : (
              <div className="rounded-2xl border border-dashed border-amber-300 bg-amber-50 p-6 text-center">
                <p className="font-black text-amber-900">
                  {
                    ui.noFeePlanTitle
                  }
                </p>

                <p className="mx-auto mt-2 max-w-2xl text-sm leading-6 text-amber-800">
                  {
                    ui.noFeePlanDescription
                  }
                </p>

                <Link
                  href="/ayarlar/ucret-tarifeleri"
                  className="mt-4 inline-flex min-h-11 items-center justify-center rounded-xl border border-amber-400 bg-white px-5 py-3 font-bold text-amber-900 transition hover:bg-amber-100"
                >
                  {
                    ui.openFeePlans
                  }
                </Link>
              </div>
            )}
          </SectionCard>

          <StudentRegistrationPaymentMethodFields
            locale={locale}
            today={today}
            sepaEncryptionConfigured={
              sepaEncryptionConfigured
            }
            labels={{
              paymentEyebrow:
                ui.paymentMethodEyebrow,
              paymentTitle:
                ui.paymentMethodTitle,
              paymentDescription:
                ui.paymentMethodDescription,
              cashTitle:
                ui.cashTitle,
              cashDescription:
                ui.cashDescription,
              cashBadge:
                ui.cashBadge,
              sepaOptionTitle:
                ui.sepaOptionTitle,
              sepaOptionDescription:
                ui.sepaOptionDescription,
              sepaUnavailable:
                ui.sepaUnavailable,
              sepaEyebrow:
                ui.sepaEyebrow,
              sepaTitle:
                ui.sepaTitle,
              sepaDescription:
                ui.sepaDescription,
              accountHolder:
                ui.accountHolder,
              accountHolderPlaceholder:
                ui.accountHolderPlaceholder,
              iban:
                ui.iban,
              ibanPlaceholder:
                ui.ibanPlaceholder,
              bic:
                ui.bic,
              bicPlaceholder:
                ui.bicPlaceholder,
              bankName:
                ui.bankName,
              bankNamePlaceholder:
                ui.bankNamePlaceholder,
              mandatePlace:
                ui.mandatePlace,
              mandatePlacePlaceholder:
                ui.mandatePlacePlaceholder,
              mandateDate:
                ui.mandateDate,
              encryptedBadge:
                ui.encryptedBadge,
              recurringBadge:
                ui.recurringBadge,
              sepaConsentTitle:
                ui.sepaConsentTitle,
              sepaConsentText:
                ui.sepaConsentText(
                  formatEuro(
                    monthlyFee,
                    numberLocale
                  ),
                  activeFeePlan?.collection_day ??
                    1
                ),
              sepaSecurityNote:
                ui.sepaSecurityNote,
            }}
          />

          <SectionCard
            eyebrow={t(
              "consentSection.eyebrow"
            )}
            title={t(
              "consentSection.title"
            )}
          >
            <div className="rounded-2xl border border-slate-300 bg-slate-50 p-4 sm:p-5">
              <label className="flex cursor-pointer items-start gap-3">
                <input
                  id="gdprConsent"
                  name="gdprConsent"
                  type="checkbox"
                  required
                  className="mt-1 h-4 w-4 shrink-0 accent-[#264253]"
                />

                <span className="min-w-0">
                  <span className="font-bold text-slate-800">
                    {t(
                      "consentSection.consentTitle"
                    )}{" "}
                    *
                  </span>

                  <span className="mt-1 block break-words text-sm leading-6 text-slate-600">
                    {t(
                      "consentSection.consentDescription"
                    )}
                  </span>
                </span>
              </label>
            </div>

            <div className="mt-5">
              <label
                htmlFor="studentNotes"
                className="mb-2 block text-sm font-bold text-slate-700"
              >
                {t(
                  "fields.studentNotes.label"
                )}
              </label>

              <textarea
                id="studentNotes"
                name="studentNotes"
                rows={4}
                maxLength={2000}
                placeholder={t(
                  "fields.studentNotes.placeholder"
                )}
                className="w-full resize-y rounded-xl border border-slate-300 bg-white/95 px-4 py-3 text-slate-950 shadow-sm outline-none transition focus:border-[#264253] focus:ring-4 focus:ring-[#264253]/10"
              />
            </div>
          </SectionCard>

          <div className="flex flex-col-reverse gap-3 rounded-2xl border border-slate-300 bg-white p-4 shadow-sm sm:flex-row sm:items-center sm:justify-end">
            <Link
              href="/ogrenciler"
              className="inline-flex min-h-11 items-center justify-center rounded-xl border border-slate-300 bg-white px-5 py-3 text-center font-bold text-slate-700 transition hover:border-slate-400 hover:bg-slate-50"
            >
              {actions("cancel")}
            </Link>

            <SubmitButton
              variant="primary"
              pendingText={t(
                "form.pending"
              )}
              disabled={!canSubmit}
            >
              {t(
                "form.submit"
              )}
            </SubmitButton>
          </div>
        </form>
      </div>
    </main>
  );
}
