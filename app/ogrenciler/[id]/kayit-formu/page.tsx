import type { ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  getLocale,
  getTranslations,
} from "next-intl/server";
import { notFound } from "next/navigation";
import PrintStudentRegistrationButton from "@/components/PrintStudentRegistrationButton";
import PageHeader from "@/components/ui/PageHeader";
import StatusPill from "@/components/ui/StatusPill";
import { requireAnyRole } from "@/lib/auth";
import { decryptIban } from "@/lib/security/sepa";
import { kubifo } from "@/lib/kubifo";
import { supabaseAdmin } from "@/lib/supabase/admin";

type Student = {
  id: string;
  first_name: string;
  last_name: string;
  birth_date: string | null;
  created_at: string;
};

type Enrollment = {
  monthly_fee: number | string;
  start_date: string;
  courses: {
    name: string;
  } | null;
  classes: {
    name: string;
    meeting_day: string;
    start_time: string;
    end_time: string;
  } | null;
};

type GuardianLink = {
  relationship: string;
  guardians: {
    first_name: string;
    last_name: string;
    phone: string;
    email: string | null;
    street_address: string | null;
    postal_code: string | null;
    city: string | null;
  } | null;
};

type RegistrationDetails = {
  school_name: string | null;
  school_grade: string | null;
  registration_fee: number | string;
  annual_material_fee: number | string;
  gdpr_consent: boolean;
  gdpr_consent_date: string | null;
  registration_date: string;
};

type CourseSelection = {
  position: number;
  courses: {
    name: string;
  } | null;
};

type SepaMandate = {
  id: string;
  mandate_reference: string;
  account_holder: string;
  iban_encrypted: string;
  iban_last4: string;
  iban_country_code: string;
  bic: string | null;
  bank_name: string | null;
  mandate_place: string;
  mandate_signed_date: string;
  collection_day: number;
  authorization_version: string;
  is_active: boolean;
  revoked_at: string | null;
  revoked_reason: string | null;
  created_at: string;
};

type StudentRegistrationFormPageProps = {
  params: Promise<{
    id: string;
  }>;
};

type DocumentFieldProps = {
  label: string;
  value: ReactNode;
  className?: string;
};

type FeeCardProps = {
  label: string;
  value: string;
  accent?: boolean;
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

function getIntlLocale(
  locale: string
) {
  return locale === "de"
    ? "de-DE"
    : "tr-TR";
}

function formatDate(
  dateValue:
    | string
    | null
    | undefined,
  locale: string,
  unspecifiedLabel: string
) {
  if (!dateValue) {
    return unspecifiedLabel;
  }

  const datePart =
    dateValue.slice(0, 10);

  const date = new Date(
    `${datePart}T12:00:00`
  );

  if (
    Number.isNaN(date.getTime())
  ) {
    return unspecifiedLabel;
  }

  return new Intl.DateTimeFormat(
    locale,
    {
      day: "2-digit",
      month: "long",
      year: "numeric",
    }
  ).format(date);
}

function formatEuro(
  amount:
    | number
    | string
    | null
    | undefined,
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

function translateWeekday(
  value: string,
  labels: Record<string, string>
) {
  const normalized = value
    .trim()
    .toLocaleLowerCase("tr-TR");

  const aliases: Record<
    string,
    string
  > = {
    pazartesi: "monday",
    monday: "monday",
    montag: "monday",
    salı: "tuesday",
    sali: "tuesday",
    tuesday: "tuesday",
    dienstag: "tuesday",
    çarşamba: "wednesday",
    carsamba: "wednesday",
    wednesday: "wednesday",
    mittwoch: "wednesday",
    perşembe: "thursday",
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

  const canonical =
    aliases[normalized];

  return canonical
    ? labels[canonical]
    : value;
}

function formatClassTime(
  classRoom: Enrollment["classes"],
  weekdayLabels: Record<
    string,
    string
  >,
  unspecifiedLabel: string
) {
  if (!classRoom) {
    return unspecifiedLabel;
  }

  const meetingDay =
    translateWeekday(
      classRoom.meeting_day,
      weekdayLabels
    );

  const startTime =
    classRoom.start_time?.slice(
      0,
      5
    );

  const endTime =
    classRoom.end_time?.slice(
      0,
      5
    );

  if (
    !startTime ||
    !endTime
  ) {
    return meetingDay;
  }

  return `${meetingDay} ${startTime}–${endTime}`;
}

function valueOrDash(
  value:
    | string
    | null
    | undefined
) {
  return value?.trim() || "—";
}

function formatIbanForDocument(
  value: string
) {
  const normalized = value
    .replace(/\s+/g, "")
    .toUpperCase();

  return (
    normalized.match(/.{1,4}/g)
      ?.join(" ") ?? normalized
  );
}

function getRelationshipLabel(
  relationship: string,
  labels: Record<
    string,
    string
  >
) {
  return (
    labels[relationship] ??
    relationship
  );
}

function DocumentField({
  label,
  value,
  className = "",
}: DocumentFieldProps) {
  return (
    <div
      className={`min-w-0 ${className}`}
    >
      <dt className="text-[11px] font-black uppercase tracking-[0.1em] text-slate-400">
        {label}
      </dt>

      <dd className="mt-1 min-w-0 break-words text-sm font-bold leading-5 text-slate-900">
        {value}
      </dd>
    </div>
  );
}

function FeeCard({
  label,
  value,
  accent = false,
}: FeeCardProps) {
  return (
    <div
      className={`min-w-0 rounded-xl border p-3 ${
        accent
          ? "border-emerald-200 bg-emerald-50"
          : "border-slate-200 bg-slate-50"
      }`}
    >
      <p
        className={`text-[11px] font-black uppercase tracking-[0.1em] ${
          accent
            ? "text-emerald-700"
            : "text-slate-500"
        }`}
      >
        {label}
      </p>

      <p
        className={`mt-2 break-words text-lg font-black tabular-nums ${
          accent
            ? "text-emerald-900"
            : "text-slate-900"
        }`}
      >
        {value}
      </p>
    </div>
  );
}

export default async function StudentRegistrationFormPage({
  params,
}: StudentRegistrationFormPageProps) {
  const [, locale, t] =
    await Promise.all([
      requireAnyRole(
        "admin",
        "finance"
      ),
      getLocale(),
      getTranslations(
        "Students.registrationForm"
      ),
    ]);

  const { id } = await params;

  const [
    studentResponse,
    enrollmentResponse,
    guardianResponse,
    registrationDetailsResponse,
    courseSelectionsResponse,
    sepaResponse,
  ] = await Promise.all([
    supabaseAdmin
      .from("students")
      .select(
        "id, first_name, last_name, birth_date, created_at"
      )
      .eq("id", id)
      .maybeSingle(),

    supabaseAdmin
      .from("enrollments")
      .select(
        "monthly_fee, start_date, courses(name), classes(name, meeting_day, start_time, end_time)"
      )
      .eq("student_id", id)
      .eq("is_active", true)
      .order("start_date", {
        ascending: false,
      })
      .limit(1)
      .maybeSingle(),

    supabaseAdmin
      .from(
        "student_guardians"
      )
      .select(
        "relationship, guardians(first_name, last_name, phone, email, street_address, postal_code, city)"
      )
      .eq("student_id", id)
      .eq("is_primary", true)
      .maybeSingle(),

    supabaseAdmin
      .from(
        "student_registration_details"
      )
      .select(
        "school_name, school_grade, registration_fee, annual_material_fee, gdpr_consent, gdpr_consent_date, registration_date"
      )
      .eq("student_id", id)
      .maybeSingle(),

    supabaseAdmin
      .from(
        "student_course_selections"
      )
      .select(
        "position, courses(name)"
      )
      .eq("student_id", id)
      .order("position"),

    supabaseAdmin
      .from(
        "student_sepa_mandates"
      )
      .select(
        "id, mandate_reference, account_holder, iban_encrypted, iban_last4, iban_country_code, bic, bank_name, mandate_place, mandate_signed_date, collection_day, authorization_version, is_active, revoked_at, revoked_reason, created_at"
      )
      .eq("student_id", id)
      .order("is_active", {
        ascending: false,
      })
      .order("created_at", {
        ascending: false,
      })
      .limit(1)
      .maybeSingle(),
  ]);

  if (
    studentResponse.error
  ) {
    console.error(
      "[Kayıt formu öğrenci bilgisi alınamadı]",
      studentResponse.error
    );
  }

  if (
    studentResponse.error ||
    !studentResponse.data
  ) {
    notFound();
  }

  const relatedDataError =
    enrollmentResponse.error ||
    guardianResponse.error ||
    registrationDetailsResponse.error ||
    courseSelectionsResponse.error ||
    sepaResponse.error;

  if (relatedDataError) {
    console.error(
      "[Kayıt formu verileri alınamadı]",
      {
        enrollmentError:
          enrollmentResponse.error,
        guardianError:
          guardianResponse.error,
        registrationDetailsError:
          registrationDetailsResponse.error,
        courseSelectionsError:
          courseSelectionsResponse.error,
        sepaError:
          sepaResponse.error,
      }
    );
  }

  const student =
    studentResponse.data as Student;

  const enrollment =
    enrollmentResponse.data as unknown as
      | Enrollment
      | null;

  const guardianLink =
    guardianResponse.data as unknown as
      | GuardianLink
      | null;

  const registrationDetails =
    registrationDetailsResponse.data as
      | RegistrationDetails
      | null;

  const courseSelections =
    (courseSelectionsResponse.data ??
      []) as unknown as CourseSelection[];

  const sepaMandate =
    sepaResponse.data as SepaMandate | null;

  const guardian =
    guardianLink?.guardians;

  const studentFullName =
    `${student.first_name} ${student.last_name}`.trim();

  const registrationDate =
    registrationDetails?.registration_date ??
    enrollment?.start_date ??
    student.created_at;

  const selectedCourseNames =
    courseSelections
      .map(
        (selection) =>
          selection.courses?.name
            ?.trim() ?? ""
      )
      .filter(Boolean);

  const uniqueCourseNames =
    Array.from(
      new Set(
        selectedCourseNames
      )
    );

  const monthlyFee =
    toNumber(
      enrollment?.monthly_fee
    );

  const registrationFee =
    toNumber(
      registrationDetails?.registration_fee
    );

  const materialFee =
    toNumber(
      registrationDetails?.annual_material_fee
    );

  const initialTotal =
    monthlyFee +
    registrationFee +
    materialFee;

  const documentUi =
    locale === "de"
      ? {
          missingSepa:
            "SEPA-Lastschriftmandat",
          missingCreditorId:
            "Gläubiger-Identifikationsnummer",
          ibanUnavailable:
            "IBAN konnte nicht entschlüsselt werden",
          sepaEyebrow:
            "SEPA-BASISLASTSCHRIFTMANDAT",
          sepaTitle:
            "Wiederkehrende Zahlungen",
          sepaStatusActive:
            "Mandat erfasst",
          sepaStatusInactive:
            "Mandat inaktiv",
          accountHolder:
            "Kontoinhaber",
          iban:
            "IBAN",
          bic:
            "BIC",
          bankName:
            "Kreditinstitut",
          mandateReference:
            "Mandatsreferenz",
          creditorId:
            "Gläubiger-Identifikationsnummer",
          mandatePlace:
            "Ort",
          mandateDate:
            "Datum",
          collectionDay:
            "Vorgesehener Einzug",
          collectionDayValue: (
            day: number
          ) =>
            `Monatlich am ${day}. Tag bzw. am folgenden Bankarbeitstag`,
          authorizationVersion:
            "Mandatstext-Version",
          operationalNote:
            "Dieses Dokument bestätigt die erteilte Einzugsermächtigung. Die Anwendung ist nicht direkt mit einem Bankkonto verbunden; die Einrichtung und Ausführung im Banksystem erfolgt separat durch KUBIFO e.V.",
          germanMandateTitle:
            "Mandatstext (Deutsch)",
          germanMandate:
            "Ich ermächtige KUBIFO e.V., Zahlungen von meinem Konto mittels Lastschrift einzuziehen. Zugleich weise ich mein Kreditinstitut an, die von KUBIFO e.V. auf mein Konto gezogenen Lastschriften einzulösen. Hinweis: Ich kann innerhalb von acht Wochen, beginnend mit dem Belastungsdatum, die Erstattung des belasteten Betrages verlangen. Es gelten dabei die mit meinem Kreditinstitut vereinbarten Bedingungen.",
          turkishMandateTitle:
            "Türkçe açıklama",
          turkishMandate:
            "KUBIFO e.V.’yi, kararlaştırılan eğitim aidatlarını belirttiğim banka hesabından SEPA otomatik tahsilat yöntemiyle almak üzere yetkilendiriyorum. Aynı zamanda bankama KUBIFO e.V. tarafından gönderilen tahsilatları ödeme talimatı veriyorum. Hesaba yansıtılan bir SEPA tahsilatının iadesini, hesabın borçlandırıldığı tarihten itibaren sekiz hafta içinde bankamdan talep edebilirim; bankamla kararlaştırdığım koşullar geçerlidir.",
          privacyEyebrow:
            "DATENSCHUTZ / VERİ KORUMA",
          privacyGermanTitle:
            "Datenschutzhinweise",
          privacyGerman:
            "Die personenbezogenen Daten des Kindes und der erziehungsberechtigten Person werden zur Durchführung des Bildungsangebots, zur Kommunikation, zur Verwaltung der Bildungsbeiträge und zur Dokumentation des erteilten SEPA-Lastschriftmandats verarbeitet. Die Bankverbindungsdaten werden verschlüsselt gespeichert und ausschließlich für die vom Kontoinhaber autorisierte Zahlungsabwicklung verwendet. Die Anwendung ist nicht direkt mit einem Bankkonto verbunden.",
          privacyTurkishTitle:
            "Veri Koruma Bilgilendirmesi",
          privacyTurkish:
            "Çocuğa ve veliye ait kişisel veriler; eğitim programının yürütülmesi, iletişim, eğitim aidatlarının yönetimi ve verilen SEPA otomatik tahsilat yetkisinin belgelenmesi amacıyla işlenir. Banka hesap bilgileri şifrelenerek saklanır ve yalnızca hesap sahibinin yetkilendirdiği ödeme sürecinde kullanılır. Uygulama doğrudan herhangi bir banka hesabına bağlı değildir.",
          consentRecorded:
            "Datenschutzhinweise zur Kenntnis genommen",
          consentMissing:
            "Bestätigung fehlt",
          consentDate:
            "Bestätigungsdatum",
          decryptionWarningTitle:
            "IBAN konnte nicht angezeigt werden.",
          decryptionWarningDescription:
            "Prüfe SEPA_ENCRYPTION_KEY. Aus Sicherheitsgründen wurde kein verschlüsselter Wert protokolliert.",
        }
      : {
          missingSepa:
            "SEPA otomatik tahsilat talimatı",
          missingCreditorId:
            "Alacaklı Kimlik Numarası",
          ibanUnavailable:
            "IBAN çözümlenemedi",
          sepaEyebrow:
            "SEPA-BASISLASTSCHRIFTMANDAT",
          sepaTitle:
            "Düzenli tahsilat yetkisi",
          sepaStatusActive:
            "Yetki kayıtlı",
          sepaStatusInactive:
            "Yetki pasif",
          accountHolder:
            "Hesap Sahibi",
          iban:
            "IBAN",
          bic:
            "BIC",
          bankName:
            "Banka",
          mandateReference:
            "Mandat Referansı",
          creditorId:
            "Gläubiger-Identifikationsnummer / Alacaklı Kimlik No",
          mandatePlace:
            "Yer",
          mandateDate:
            "Tarih",
          collectionDay:
            "Planlanan Tahsilat",
          collectionDayValue: (
            day: number
          ) =>
            `Her ayın ${day}. günü veya takip eden ilk banka iş günü`,
          authorizationVersion:
            "Talimat Metni Sürümü",
          operationalNote:
            "Bu belge, velinin verdiği SEPA tahsilat yetkisini kayıt altına alır. Uygulama doğrudan herhangi bir banka hesabına bağlı değildir; banka sistemindeki tanımlama ve tahsilat işlemleri KUBIFO e.V. tarafından ayrıca yürütülür.",
          germanMandateTitle:
            "Mandatstext (Deutsch)",
          germanMandate:
            "Ich ermächtige KUBIFO e.V., Zahlungen von meinem Konto mittels Lastschrift einzuziehen. Zugleich weise ich mein Kreditinstitut an, die von KUBIFO e.V. auf mein Konto gezogenen Lastschriften einzulösen. Hinweis: Ich kann innerhalb von acht Wochen, beginnend mit dem Belastungsdatum, die Erstattung des belasteten Betrages verlangen. Es gelten dabei die mit meinem Kreditinstitut vereinbarten Bedingungen.",
          turkishMandateTitle:
            "Türkçe açıklama",
          turkishMandate:
            "KUBIFO e.V.’yi, kararlaştırılan eğitim aidatlarını belirttiğim banka hesabından SEPA otomatik tahsilat yöntemiyle almak üzere yetkilendiriyorum. Aynı zamanda bankama KUBIFO e.V. tarafından gönderilen tahsilatları ödeme talimatı veriyorum. Hesaba yansıtılan bir SEPA tahsilatının iadesini, hesabın borçlandırıldığı tarihten itibaren sekiz hafta içinde bankamdan talep edebilirim; bankamla kararlaştırdığım koşullar geçerlidir.",
          privacyEyebrow:
            "DATENSCHUTZ / VERİ KORUMA",
          privacyGermanTitle:
            "Datenschutzhinweise",
          privacyGerman:
            "Die personenbezogenen Daten des Kindes und der erziehungsberechtigten Person werden zur Durchführung des Bildungsangebots, zur Kommunikation, zur Verwaltung der Bildungsbeiträge und zur Dokumentation des erteilten SEPA-Lastschriftmandats verarbeitet. Die Bankverbindungsdaten werden verschlüsselt gespeichert und ausschließlich für die vom Kontoinhaber autorisierte Zahlungsabwicklung verwendet. Die Anwendung ist nicht direkt mit einem Bankkonto verbunden.",
          privacyTurkishTitle:
            "Veri Koruma Bilgilendirmesi",
          privacyTurkish:
            "Çocuğa ve veliye ait kişisel veriler; eğitim programının yürütülmesi, iletişim, eğitim aidatlarının yönetimi ve verilen SEPA otomatik tahsilat yetkisinin belgelenmesi amacıyla işlenir. Banka hesap bilgileri şifrelenerek saklanır ve yalnızca hesap sahibinin yetkilendirdiği ödeme sürecinde kullanılır. Uygulama doğrudan herhangi bir banka hesabına bağlı değildir.",
          consentRecorded:
            "Veri koruma bilgilendirmesi alındı",
          consentMissing:
            "Onay bulunmuyor",
          consentDate:
            "Onay Tarihi",
          decryptionWarningTitle:
            "IBAN görüntülenemedi.",
          decryptionWarningDescription:
            "SEPA_ENCRYPTION_KEY ayarını kontrol et. Güvenlik nedeniyle şifreli değer loglara yazılmadı.",
        };

  const creditorId =
    process.env
      .KUBIFO_SEPA_CREDITOR_ID
      ?.trim() || "";

  let decryptedIban = "";

  if (sepaMandate) {
    try {
      decryptedIban =
        decryptIban(
          sepaMandate.iban_encrypted
        );
    } catch (error) {
      console.error(
        "[Kayıt formu IBAN çözümleme hatası]",
        {
          errorName:
            error instanceof Error
              ? error.name
              : "UnknownError",
          encryptionKeyConfigured:
            Boolean(
              process.env
                .SEPA_ENCRYPTION_KEY
                ?.trim()
            ),
        }
      );
    }
  }

  const formattedIban =
    decryptedIban
      ? formatIbanForDocument(
          decryptedIban
        )
      : "—";

  const missingInformation = [
    !student.birth_date
      ? t(
          "missingInformation.birthDate"
        )
      : null,
    !guardian
      ? t(
          "missingInformation.primaryGuardian"
        )
      : null,
    !enrollment
      ? t(
          "missingInformation.activeEnrollment"
        )
      : null,
    !registrationDetails
      ? t(
          "missingInformation.registrationDetails"
        )
      : null,
    guardian &&
    (!guardian.street_address ||
      !guardian.postal_code ||
      !guardian.city)
      ? t(
          "missingInformation.guardianAddress"
        )
      : null,
    !sepaMandate
      ? documentUi.missingSepa
      : null,
    sepaMandate &&
    !decryptedIban
      ? documentUi.ibanUnavailable
      : null,
    !creditorId
      ? documentUi.missingCreditorId
      : null,
  ].filter(
    (
      item
    ): item is string =>
      Boolean(item)
  );

  const intlLocale =
    getIntlLocale(locale);

  const missingInformationText =
    new Intl.ListFormat(
      intlLocale,
      {
        style: "long",
        type: "conjunction",
      }
    ).format(
      missingInformation
    );

  const relationshipLabels = {
    mother: t(
      "relationships.mother"
    ),
    father: t(
      "relationships.father"
    ),
    parent: t(
      "relationships.parent"
    ),
    guardian: t(
      "relationships.guardian"
    ),
    other: t(
      "relationships.other"
    ),
  };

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

  const unspecifiedLabel =
    t(
      "fallbacks.unspecified"
    );

  const formattedRegistrationDate =
    formatDate(
      registrationDate,
      intlLocale,
      unspecifiedLabel
    );

  const formattedBirthDate =
    formatDate(
      student.birth_date,
      intlLocale,
      unspecifiedLabel
    );

  const formattedClassTime =
    formatClassTime(
      enrollment?.classes ?? null,
      weekdayLabels,
      unspecifiedLabel
    );

  const formattedConsentDate =
    registrationDetails?.gdpr_consent
      ? formatDate(
          registrationDetails.gdpr_consent_date,
          intlLocale,
          unspecifiedLabel
        )
      : unspecifiedLabel;

  const formattedMandateDate =
    formatDate(
      sepaMandate?.mandate_signed_date,
      intlLocale,
      unspecifiedLabel
    );

  return (
    <main className="print-page min-h-screen bg-slate-100 p-4 text-slate-900 sm:p-6 md:p-8">
      <div className="mx-auto max-w-5xl">
        <div className="no-print">
          <PageHeader
            eyebrow={t(
              "header.eyebrow"
            )}
            title={studentFullName}
            description={t(
              "header.description"
            )}
            actions={
              <>
                <Link
                  href={`/ogrenciler/${student.id}`}
                  className="inline-flex min-h-11 items-center justify-center rounded-xl border border-slate-200 bg-white px-5 py-3 text-center text-sm font-bold text-slate-700 transition hover:bg-slate-50"
                >
                  {t(
                    "actions.backToProfile"
                  )}
                </Link>

                <PrintStudentRegistrationButton />
              </>
            }
          />
        </div>

        {relatedDataError && (
          <div
            role="alert"
            className="no-print mb-6 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-amber-900"
          >
            <p className="font-bold">
              {t(
                "errors.relatedDataTitle"
              )}
            </p>

            <p className="mt-1 text-sm leading-6">
              {t(
                "errors.relatedDataDescription"
              )}
            </p>
          </div>
        )}

        {missingInformation.length >
          0 && (
          <div className="no-print mb-6 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-amber-950 sm:p-5">
            <div className="flex min-w-0 flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div className="min-w-0">
                <p className="font-black">
                  {t(
                    "missingInformation.title"
                  )}
                </p>

                <p className="mt-1 text-sm leading-6">
                  {t(
                    "missingInformation.description"
                  )}
                </p>
              </div>

              <StatusPill
                tone="warning"
                className="shrink-0"
              >
                {t(
                  "missingInformation.badge",
                  {
                    count:
                      missingInformation.length,
                  }
                )}
              </StatusPill>
            </div>

            <p className="mt-3 break-words text-sm leading-6">
              {
                missingInformationText
              }
            </p>
          </div>
        )}

        <article className="print-document student-registration-document overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <header className="registration-top border-b border-slate-200 bg-slate-50 p-5 sm:p-6">
            <div className="flex min-w-0 flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
              <div className="flex min-w-0 items-start gap-4">
                <Image
                  src="/kubifo-logo.jpg"
                  alt={t(
                    "document.logoAlt"
                  )}
                  width={72}
                  height={72}
                  priority
                  className="h-16 w-16 shrink-0 rounded-xl object-contain"
                />

                <div className="min-w-0">
                  <p className="break-words text-xs font-black tracking-[0.16em] text-[#264253]">
                    {kubifo.shortName.toUpperCase()}
                  </p>

                  <p className="mt-1 break-words text-lg font-black leading-6 text-slate-950 sm:text-xl">
                    {
                      kubifo.legalName
                    }
                  </p>

                  <p className="mt-2 break-words text-xs leading-5 text-slate-500 sm:text-sm">
                    {
                      kubifo.addressLine1
                    }
                    <br />
                    {
                      kubifo.addressLine2
                    }
                  </p>

                  <p className="mt-1 break-words text-xs text-slate-500 sm:text-sm">
                    {kubifo.email}
                    <span aria-hidden="true">
                      {" "}
                      ·{" "}
                    </span>
                    {kubifo.website}
                  </p>
                </div>
              </div>

              <div className="min-w-0 rounded-xl border border-slate-200 bg-white p-4 sm:w-64 sm:text-right">
                <p className="text-[11px] font-black uppercase tracking-[0.12em] text-slate-400">
                  {t(
                    "document.registrationDateLabel"
                  )}
                </p>

                <p className="mt-1 break-words text-base font-black text-slate-900">
                  {
                    formattedRegistrationDate
                  }
                </p>

                <p className="mt-3 text-[11px] font-black uppercase tracking-[0.12em] text-slate-400">
                  {t(
                    "document.studentNumberLabel"
                  )}
                </p>

                <p className="mt-1 break-all font-mono text-[10px] leading-4 text-slate-600">
                  {student.id}
                </p>
              </div>
            </div>
          </header>

          <div className="p-5 sm:p-6">
            <section className="registration-section border-b border-slate-200 pb-5">
              <p className="text-xs font-black tracking-[0.16em] text-blue-700">
                {t(
                  "document.formEyebrow"
                )}
              </p>

              <h1 className="mt-2 break-words text-2xl font-black leading-tight tracking-tight text-slate-950 sm:text-3xl">
                {studentFullName}
              </h1>

              <p className="mt-2 max-w-3xl break-words text-sm leading-6 text-slate-500">
                {t(
                  "document.introduction"
                )}
              </p>
            </section>

            <section className="registration-section mt-5 grid min-w-0 gap-4 sm:grid-cols-2">
              <div className="min-w-0 rounded-xl border border-slate-200 p-4">
                <p className="text-xs font-black tracking-[0.14em] text-blue-700">
                  {t(
                    "studentSection.title"
                  )}
                </p>

                <dl className="mt-4 grid min-w-0 gap-4 sm:grid-cols-2">
                  <DocumentField
                    label={t(
                      "studentSection.fullName"
                    )}
                    value={
                      studentFullName
                    }
                  />

                  <DocumentField
                    label={t(
                      "studentSection.birthDate"
                    )}
                    value={
                      formattedBirthDate
                    }
                  />

                  <DocumentField
                    label={t(
                      "studentSection.school"
                    )}
                    value={valueOrDash(
                      registrationDetails?.school_name
                    )}
                  />

                  <DocumentField
                    label={t(
                      "studentSection.schoolGrade"
                    )}
                    value={valueOrDash(
                      registrationDetails?.school_grade
                    )}
                  />
                </dl>
              </div>

              <div className="min-w-0 rounded-xl border border-slate-200 p-4">
                <div className="flex min-w-0 flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                  <p className="text-xs font-black tracking-[0.14em] text-violet-700">
                    {t(
                      "guardianSection.title"
                    )}
                  </p>

                  {guardianLink && (
                    <StatusPill tone="neutral">
                      {getRelationshipLabel(
                        guardianLink.relationship,
                        relationshipLabels
                      )}
                    </StatusPill>
                  )}
                </div>

                {guardian ? (
                  <dl className="mt-4 grid min-w-0 gap-4 sm:grid-cols-2">
                    <DocumentField
                      label={t(
                        "guardianSection.fullName"
                      )}
                      value={`${guardian.first_name} ${guardian.last_name}`.trim()}
                    />

                    <DocumentField
                      label={t(
                        "guardianSection.phone"
                      )}
                      value={valueOrDash(
                        guardian.phone
                      )}
                    />

                    <DocumentField
                      label={t(
                        "guardianSection.address"
                      )}
                      value={
                        <>
                          {valueOrDash(
                            guardian.street_address
                          )}
                          <br />
                          {valueOrDash(
                            guardian.postal_code
                          )}{" "}
                          {valueOrDash(
                            guardian.city
                          )}
                        </>
                      }
                      className="sm:col-span-2"
                    />

                    <DocumentField
                      label={t(
                        "guardianSection.email"
                      )}
                      value={
                        <span className="break-all">
                          {valueOrDash(
                            guardian.email
                          )}
                        </span>
                      }
                      className="sm:col-span-2"
                    />
                  </dl>
                ) : (
                  <p className="mt-4 text-sm leading-6 text-slate-500">
                    {t(
                      "guardianSection.notFound"
                    )}
                  </p>
                )}
              </div>
            </section>

            <section className="registration-section mt-5 rounded-xl border border-slate-200 p-4">
              <p className="text-xs font-black tracking-[0.14em] text-emerald-700">
                {t(
                  "educationSection.title"
                )}
              </p>

              <dl className="mt-4 grid min-w-0 gap-4 sm:grid-cols-3">
                <DocumentField
                  label={t(
                    "educationSection.program"
                  )}
                  value={
                    enrollment?.courses?.name ??
                    t(
                      "educationSection.defaultProgram"
                    )
                  }
                />

                <DocumentField
                  label={t(
                    "educationSection.className"
                  )}
                  value={
                    enrollment?.classes?.name ??
                    unspecifiedLabel
                  }
                />

                <DocumentField
                  label={t(
                    "educationSection.classTime"
                  )}
                  value={
                    formattedClassTime
                  }
                />
              </dl>

              {uniqueCourseNames.length >
                0 && (
                <div className="mt-4 border-t border-slate-200 pt-4">
                  <p className="text-[11px] font-black uppercase tracking-[0.1em] text-slate-400">
                    {t(
                      "educationSection.selectedAreas"
                    )}
                  </p>

                  <div className="mt-2 flex min-w-0 flex-wrap gap-2">
                    {uniqueCourseNames.map(
                      (
                        courseName
                      ) => (
                        <span
                          key={
                            courseName
                          }
                          className="max-w-full break-words rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-bold text-slate-700"
                        >
                          {
                            courseName
                          }
                        </span>
                      )
                    )}
                  </div>
                </div>
              )}
            </section>

            <section className="registration-section mt-5 rounded-xl border border-slate-200 p-4">
              <p className="text-xs font-black tracking-[0.14em] text-amber-700">
                {t(
                  "feesSection.title"
                )}
              </p>

              <div className="mt-4 grid min-w-0 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <FeeCard
                  label={t(
                    "feesSection.monthlyFee"
                  )}
                  value={formatEuro(
                    monthlyFee,
                    intlLocale
                  )}
                />

                <FeeCard
                  label={t(
                    "feesSection.registrationFee"
                  )}
                  value={formatEuro(
                    registrationFee,
                    intlLocale
                  )}
                />

                <FeeCard
                  label={t(
                    "feesSection.materialFee"
                  )}
                  value={formatEuro(
                    materialFee,
                    intlLocale
                  )}
                />

                <FeeCard
                  label={t(
                    "feesSection.initialTotal"
                  )}
                  value={formatEuro(
                    initialTotal,
                    intlLocale
                  )}
                  accent
                />
              </div>

              <p className="mt-3 break-words text-xs leading-5 text-slate-500">
                {t(
                  "feesSection.description"
                )}
              </p>
            </section>

            <section className="registration-section mt-5 rounded-xl border border-blue-200 bg-blue-50 p-4 text-sm leading-6 text-blue-950">
              <div className="flex min-w-0 flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0">
                  <p className="text-xs font-black tracking-[0.14em] text-blue-800">
                    {
                      documentUi.privacyEyebrow
                    }
                  </p>

                  <div className="mt-3 grid min-w-0 gap-4 lg:grid-cols-2">
                    <div className="min-w-0 rounded-xl border border-blue-200 bg-white/70 p-4">
                      <p className="font-black">
                        {
                          documentUi.privacyGermanTitle
                        }
                      </p>

                      <p className="mt-2 break-words text-xs leading-5">
                        {
                          documentUi.privacyGerman
                        }
                      </p>
                    </div>

                    <div className="min-w-0 rounded-xl border border-blue-200 bg-white/70 p-4">
                      <p className="font-black">
                        {
                          documentUi.privacyTurkishTitle
                        }
                      </p>

                      <p className="mt-2 break-words text-xs leading-5">
                        {
                          documentUi.privacyTurkish
                        }
                      </p>
                    </div>
                  </div>
                </div>

                <StatusPill
                  tone={
                    registrationDetails?.gdpr_consent
                      ? "success"
                      : "warning"
                  }
                  className="shrink-0"
                >
                  {registrationDetails?.gdpr_consent
                    ? documentUi.consentRecorded
                    : documentUi.consentMissing}
                </StatusPill>
              </div>

              <p className="mt-3 font-semibold">
                {
                  documentUi.consentDate
                }
                :{" "}
                {
                  formattedConsentDate
                }
              </p>
            </section>

            <section className="registration-section mt-5 rounded-xl border border-slate-300 p-4">
              <div className="flex min-w-0 flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0">
                  <p className="text-xs font-black tracking-[0.14em] text-[#264253]">
                    {
                      documentUi.sepaEyebrow
                    }
                  </p>

                  <h2 className="mt-2 break-words text-lg font-black text-slate-950">
                    {
                      documentUi.sepaTitle
                    }
                  </h2>
                </div>

                {sepaMandate && (
                  <StatusPill
                    tone={
                      sepaMandate.is_active
                        ? "success"
                        : "neutral"
                    }
                    className="shrink-0"
                  >
                    {sepaMandate.is_active
                      ? documentUi.sepaStatusActive
                      : documentUi.sepaStatusInactive}
                  </StatusPill>
                )}
              </div>

              {sepaMandate ? (
                <>
                  <dl className="mt-4 grid min-w-0 gap-4 sm:grid-cols-2">
                    <DocumentField
                      label={
                        documentUi.accountHolder
                      }
                      value={
                        sepaMandate.account_holder
                      }
                    />

                    <DocumentField
                      label={
                        documentUi.bankName
                      }
                      value={valueOrDash(
                        sepaMandate.bank_name
                      )}
                    />

                    <DocumentField
                      label={
                        documentUi.iban
                      }
                      value={
                        <span className="break-all font-mono tracking-wide">
                          {
                            formattedIban
                          }
                        </span>
                      }
                    />

                    <DocumentField
                      label={
                        documentUi.bic
                      }
                      value={
                        <span className="font-mono">
                          {valueOrDash(
                            sepaMandate.bic
                          )}
                        </span>
                      }
                    />

                    <DocumentField
                      label={
                        documentUi.mandateReference
                      }
                      value={
                        <span className="break-all font-mono text-xs">
                          {
                            sepaMandate.mandate_reference
                          }
                        </span>
                      }
                    />

                    <DocumentField
                      label={
                        documentUi.creditorId
                      }
                      value={
                        <span className="break-all font-mono text-xs">
                          {creditorId ||
                            "—"}
                        </span>
                      }
                    />

                    <DocumentField
                      label={
                        documentUi.mandatePlace
                      }
                      value={
                        sepaMandate.mandate_place
                      }
                    />

                    <DocumentField
                      label={
                        documentUi.mandateDate
                      }
                      value={
                        formattedMandateDate
                      }
                    />

                    <DocumentField
                      label={
                        documentUi.collectionDay
                      }
                      value={documentUi.collectionDayValue(
                        sepaMandate.collection_day
                      )}
                    />

                    <DocumentField
                      label={
                        documentUi.authorizationVersion
                      }
                      value={
                        sepaMandate.authorization_version
                      }
                    />
                  </dl>

                  {!decryptedIban && (
                    <div className="no-print mt-4 rounded-xl border border-red-200 bg-red-50 p-4 text-red-900">
                      <p className="font-black">
                        {
                          documentUi.decryptionWarningTitle
                        }
                      </p>

                      <p className="mt-1 text-sm leading-6">
                        {
                          documentUi.decryptionWarningDescription
                        }
                      </p>
                    </div>
                  )}

                  <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs leading-5 text-amber-950">
                    {
                      documentUi.operationalNote
                    }
                  </div>

                  <div className="mt-4 grid min-w-0 gap-4 lg:grid-cols-2">
                    <div className="min-w-0 rounded-xl border border-slate-200 bg-slate-50 p-4">
                      <p className="text-xs font-black tracking-[0.12em] text-slate-700">
                        {
                          documentUi.germanMandateTitle
                        }
                      </p>

                      <p className="mt-2 break-words text-xs leading-5 text-slate-700">
                        {
                          documentUi.germanMandate
                        }
                      </p>
                    </div>

                    <div className="min-w-0 rounded-xl border border-slate-200 bg-slate-50 p-4">
                      <p className="text-xs font-black tracking-[0.12em] text-slate-700">
                        {
                          documentUi.turkishMandateTitle
                        }
                      </p>

                      <p className="mt-2 break-words text-xs leading-5 text-slate-700">
                        {
                          documentUi.turkishMandate
                        }
                      </p>
                    </div>
                  </div>
                </>
              ) : (
                <div className="mt-4 rounded-xl border border-dashed border-amber-300 bg-amber-50 p-5 text-center text-sm font-semibold text-amber-900">
                  {
                    documentUi.missingSepa
                  }
                </div>
              )}
            </section>

            <section className="registration-signature-section mt-8 border-t border-slate-300 pt-8">
              <div className="grid min-w-0 gap-10 sm:grid-cols-2">
                <div className="min-w-0">
                  <div className="registration-signature-line" />

                  <p className="mt-3 break-words text-sm font-semibold text-slate-700">
                    {t(
                      "signatureSection.guardian"
                    )}
                  </p>
                </div>

                <div className="min-w-0">
                  <div className="registration-signature-line" />

                  <p className="mt-3 break-words text-sm font-semibold text-slate-700">
                    {t(
                      "signatureSection.kubifo"
                    )}
                  </p>
                </div>
              </div>
            </section>

            <footer className="registration-footer mt-8 border-t border-slate-300 pt-4 text-center text-xs leading-5 text-slate-500">
              <p className="font-semibold">
                {
                  kubifo.registerInfo
                }
              </p>

              <p className="mt-2">
                {t(
                  "footer.generated"
                )}
              </p>
            </footer>
          </div>
        </article>
      </div>
    </main>
  );
}