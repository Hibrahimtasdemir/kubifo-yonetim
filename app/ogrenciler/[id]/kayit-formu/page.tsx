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

type RegistrationPaymentMethod =
  | "cash"
  | "sepa";

type RegistrationDetails = {
  school_name: string | null;
  school_grade: string | null;
  registration_fee: number | string;
  annual_material_fee: number | string;
  gdpr_consent: boolean;
  gdpr_consent_date: string | null;
  registration_date: string;
  fee_payment_method: RegistrationPaymentMethod | null;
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
    <div className={`min-w-0 ${className}`}>
      <dt className="registration-field-label text-[10px] font-black uppercase tracking-[0.08em] text-slate-400">
        {label}
      </dt>

      <dd className="registration-field-value mt-0.5 min-w-0 break-words text-[12px] font-bold leading-4 text-slate-900">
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
      className={`registration-fee-card min-w-0 rounded-md border px-2 py-1.5 ${
        accent
          ? "border-emerald-300 bg-emerald-50"
          : "border-slate-200 bg-slate-50"
      }`}
    >
      <p
        className={`text-[8px] font-black uppercase tracking-[0.06em] ${
          accent ? "text-emerald-700" : "text-slate-500"
        }`}
      >
        {label}
      </p>

      <p
        className={`mt-0.5 break-words text-[13px] font-black tabular-nums ${
          accent ? "text-emerald-900" : "text-slate-900"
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
        "school_name, school_grade, registration_fee, annual_material_fee, gdpr_consent, gdpr_consent_date, registration_date, fee_payment_method"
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

  const feePaymentMethod: RegistrationPaymentMethod | null =
    registrationDetails?.fee_payment_method ??
    (sepaMandate ? "sepa" : null);

  const requiresSepa =
    feePaymentMethod === "sepa";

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

  const supplementaryCourseNames = uniqueCourseNames.filter(
    (courseName) => courseName !== enrollment?.courses?.name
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
          paymentMethodEyebrow:
            "ZAHLUNGSART",
          cashTitle:
            "Barzahlung",
          cashDescription:
            "Die Bildungsbeiträge werden persönlich bezahlt. Für diese Anmeldung sind keine Bankdaten und kein SEPA-Lastschriftmandat erforderlich.",
          unknownPaymentTitle:
            "Zahlungsart nicht dokumentiert",
          unknownPaymentDescription:
            "Bei diesem älteren Datensatz wurde die Zahlungsart noch nicht separat gespeichert.",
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
            "Die personenbezogenen Daten des Kindes und der erziehungsberechtigten Person werden zur Durchführung des Bildungsangebots, zur Kommunikation und zur Verwaltung der Bildungsbeiträge verarbeitet. Bankverbindungsdaten werden nur verarbeitet, wenn ein SEPA-Lastschriftmandat erteilt wurde; sie werden verschlüsselt gespeichert und ausschließlich für die autorisierte Zahlungsabwicklung verwendet. Die Anwendung ist nicht direkt mit einem Bankkonto verbunden.",
          privacyTurkishTitle:
            "Veri Koruma Bilgilendirmesi",
          privacyTurkish:
            "Çocuğa ve veliye ait kişisel veriler; eğitim programının yürütülmesi, iletişim ve eğitim aidatlarının yönetimi amacıyla işlenir. Banka hesap bilgileri yalnızca SEPA otomatik tahsilat yetkisi verildiğinde işlenir; şifrelenerek saklanır ve yalnızca yetkilendirilen ödeme sürecinde kullanılır. Uygulama doğrudan herhangi bir banka hesabına bağlı değildir.",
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
          paymentMethodEyebrow:
            "ÖDEME YÖNTEMİ",
          cashTitle:
            "Elden Ödeme",
          cashDescription:
            "Eğitim aidatı elden ödenir. Bu kayıt için banka bilgisi ve SEPA otomatik tahsilat talimatı gerekli değildir.",
          unknownPaymentTitle:
            "Ödeme yöntemi kayıtlı değil",
          unknownPaymentDescription:
            "Bu eski kayıtta ödeme yöntemi ayrı bir alan olarak henüz kayıt altına alınmamış.",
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
            "Die personenbezogenen Daten des Kindes und der erziehungsberechtigten Person werden zur Durchführung des Bildungsangebots, zur Kommunikation und zur Verwaltung der Bildungsbeiträge verarbeitet. Bankverbindungsdaten werden nur verarbeitet, wenn ein SEPA-Lastschriftmandat erteilt wurde; sie werden verschlüsselt gespeichert und ausschließlich für die autorisierte Zahlungsabwicklung verwendet. Die Anwendung ist nicht direkt mit einem Bankkonto verbunden.",
          privacyTurkishTitle:
            "Veri Koruma Bilgilendirmesi",
          privacyTurkish:
            "Çocuğa ve veliye ait kişisel veriler; eğitim programının yürütülmesi, iletişim ve eğitim aidatlarının yönetimi amacıyla işlenir. Banka hesap bilgileri yalnızca SEPA otomatik tahsilat yetkisi verildiğinde işlenir; şifrelenerek saklanır ve yalnızca yetkilendirilen ödeme sürecinde kullanılır. Uygulama doğrudan herhangi bir banka hesabına bağlı değildir.",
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
    requiresSepa &&
    !sepaMandate
      ? documentUi.missingSepa
      : null,
    requiresSepa &&
    sepaMandate &&
    !decryptedIban
      ? documentUi.ibanUnavailable
      : null,
    requiresSepa &&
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
    <main className="print-page student-registration-print-page min-h-screen bg-slate-100 p-4 text-slate-900 sm:p-6 md:p-8">
      <div className="mx-auto max-w-5xl">
        <div className="no-print">
          <PageHeader
            eyebrow={t("header.eyebrow")}
            title={studentFullName}
            description={t("header.description")}
            actions={
              <>
                <Link
                  href={`/ogrenciler/${student.id}`}
                  className="inline-flex min-h-11 items-center justify-center rounded-xl border border-slate-200 bg-white px-5 py-3 text-center text-sm font-bold text-slate-700 transition hover:bg-slate-50"
                >
                  {t("actions.backToProfile")}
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
            <p className="font-bold">{t("errors.relatedDataTitle")}</p>
            <p className="mt-1 text-sm leading-6">
              {t("errors.relatedDataDescription")}
            </p>
          </div>
        )}

        {missingInformation.length > 0 && (
          <div className="no-print mb-6 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-amber-950 sm:p-5">
            <div className="flex min-w-0 flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div className="min-w-0">
                <p className="font-black">{t("missingInformation.title")}</p>
                <p className="mt-1 text-sm leading-6">
                  {t("missingInformation.description")}
                </p>
              </div>

              <StatusPill tone="warning" className="shrink-0">
                {t("missingInformation.badge", {
                  count: missingInformation.length,
                })}
              </StatusPill>
            </div>

            <p className="mt-3 break-words text-sm leading-6">
              {missingInformationText}
            </p>
          </div>
        )}

        <article className="print-document student-registration-document registration-a4 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <header className="registration-top border-b border-slate-300 bg-slate-50 px-4 py-3">
            <div className="registration-header-row flex min-w-0 flex-row items-start justify-between gap-3">
              <div className="flex min-w-0 items-start gap-3">
                <Image
                  src="/kubifo-logo.jpg"
                  alt={t("document.logoAlt")}
                  width={44}
                  height={44}
                  priority
                  className="registration-logo h-11 w-11 shrink-0 rounded-md object-contain"
                />

                <div className="min-w-0">
                  <p className="text-[10px] font-black uppercase tracking-[0.14em] text-[#264253]">
                    {kubifo.shortName}
                  </p>
                  <p className="mt-0.5 break-words text-base font-black leading-5 text-slate-950">
                    {kubifo.legalName}
                  </p>
                  <p className="mt-1 break-words text-[10px] leading-4 text-slate-500">
                    {kubifo.addressLine1}, {kubifo.addressLine2}
                  </p>
                  <p className="break-words text-[10px] leading-4 text-slate-500">
                    {kubifo.email} · {kubifo.website}
                  </p>
                </div>
              </div>

              <dl className="registration-meta grid w-[220px] shrink-0 grid-cols-2 gap-x-3 gap-y-1 rounded-md border border-slate-200 bg-white px-2.5 py-2 text-right">
                <DocumentField
                  label={t("document.registrationDateLabel")}
                  value={formattedRegistrationDate}
                />
                <DocumentField
                  label={t("document.studentNumberLabel")}
                  value={
                    <span className="break-all font-mono text-[9px] font-semibold">
                      {student.id}
                    </span>
                  }
                />
              </dl>
            </div>

            <div className="mt-2 flex min-w-0 items-end justify-between gap-3 border-t border-slate-200 pt-2">
              <div className="min-w-0">
                <p className="text-[10px] font-black uppercase tracking-[0.14em] text-blue-700">
                  {t("document.formEyebrow")}
                </p>
                <h1 className="mt-0.5 break-words text-xl font-black leading-tight tracking-tight text-slate-950">
                  {studentFullName}
                </h1>
              </div>
              <p className="registration-introduction max-w-[360px] text-right text-[9px] leading-3.5 text-slate-500">
                {t("document.introduction")}
              </p>
            </div>
          </header>

          <div className="registration-body p-3">
            <div className="registration-primary-grid grid min-w-0 grid-cols-[0.86fr_1.14fr] gap-2">
              <section className="registration-section min-w-0 rounded-md border border-slate-200 p-2.5">
                <p className="registration-section-title text-[10px] font-black uppercase tracking-[0.12em] text-blue-700">
                  {t("studentSection.title")}
                </p>
                <dl className="mt-2 grid min-w-0 grid-cols-2 gap-x-3 gap-y-1.5">
                  <DocumentField
                    label={t("studentSection.fullName")}
                    value={studentFullName}
                    className="col-span-2"
                  />
                  <DocumentField
                    label={t("studentSection.birthDate")}
                    value={formattedBirthDate}
                  />
                  <DocumentField
                    label={t("studentSection.schoolGrade")}
                    value={valueOrDash(registrationDetails?.school_grade)}
                  />
                  <DocumentField
                    label={t("studentSection.school")}
                    value={valueOrDash(registrationDetails?.school_name)}
                    className="col-span-2"
                  />
                </dl>
              </section>

              <section className="registration-section min-w-0 rounded-md border border-slate-200 p-2.5">
                <div className="flex min-w-0 items-center justify-between gap-2">
                  <p className="registration-section-title text-[10px] font-black uppercase tracking-[0.12em] text-violet-700">
                    {t("guardianSection.title")}
                  </p>
                  {guardianLink && (
                    <span className="rounded-full border border-slate-200 bg-slate-50 px-2 py-0.5 text-[9px] font-bold text-slate-600">
                      {getRelationshipLabel(
                        guardianLink.relationship,
                        relationshipLabels
                      )}
                    </span>
                  )}
                </div>

                {guardian ? (
                  <dl className="mt-2 grid min-w-0 grid-cols-2 gap-x-3 gap-y-1.5">
                    <DocumentField
                      label={t("guardianSection.fullName")}
                      value={`${guardian.first_name} ${guardian.last_name}`.trim()}
                      className="col-span-2"
                    />
                    <DocumentField
                      label={t("guardianSection.phone")}
                      value={valueOrDash(guardian.phone)}
                    />
                    <DocumentField
                      label={t("guardianSection.email")}
                      value={
                        <span className="break-all">
                          {valueOrDash(guardian.email)}
                        </span>
                      }
                    />
                    <DocumentField
                      label={t("guardianSection.address")}
                      value={`${valueOrDash(guardian.street_address)}, ${valueOrDash(
                        guardian.postal_code
                      )} ${valueOrDash(guardian.city)}`}
                      className="col-span-2"
                    />
                  </dl>
                ) : (
                  <p className="mt-2.5 text-[11px] leading-4 text-slate-500">
                    {t("guardianSection.notFound")}
                  </p>
                )}
              </section>
            </div>

            <div className="registration-secondary-grid mt-2 grid min-w-0 grid-cols-[1.12fr_0.88fr] gap-2">
              <section className="registration-section min-w-0 rounded-md border border-slate-200 p-2.5">
                <p className="registration-section-title text-[10px] font-black uppercase tracking-[0.12em] text-emerald-700">
                  {t("educationSection.title")}
                </p>
                <dl className="mt-2 grid min-w-0 grid-cols-3 gap-x-3 gap-y-1.5">
                  <DocumentField
                    label={t("educationSection.program")}
                    value={
                      enrollment?.courses?.name ??
                      t("educationSection.defaultProgram")
                    }
                    className="col-span-2"
                  />
                  <DocumentField
                    label={t("educationSection.className")}
                    value={enrollment?.classes?.name ?? unspecifiedLabel}
                  />
                  <DocumentField
                    label={t("educationSection.classTime")}
                    value={formattedClassTime}
                  />
                  {supplementaryCourseNames.length > 0 && (
                    <DocumentField
                      label={t("educationSection.selectedAreas")}
                      value={supplementaryCourseNames.join(", ")}
                      className="col-span-2"
                    />
                  )}
                </dl>
              </section>

              <section className="registration-section min-w-0 rounded-md border border-slate-200 p-2.5">
                <p className="registration-section-title text-[10px] font-black uppercase tracking-[0.12em] text-amber-700">
                  {t("feesSection.title")}
                </p>
                <div className="mt-2 grid min-w-0 grid-cols-4 gap-1.5">
                  <FeeCard
                    label={t("feesSection.monthlyFee")}
                    value={formatEuro(monthlyFee, intlLocale)}
                  />
                  <FeeCard
                    label={t("feesSection.registrationFee")}
                    value={formatEuro(registrationFee, intlLocale)}
                  />
                  <FeeCard
                    label={t("feesSection.materialFee")}
                    value={formatEuro(materialFee, intlLocale)}
                  />
                  <FeeCard
                    label={t("feesSection.initialTotal")}
                    value={formatEuro(initialTotal, intlLocale)}
                    accent
                  />
                </div>
              </section>
            </div>

            <div className="registration-compliance-grid mt-2 grid min-w-0 grid-cols-[0.58fr_1.42fr] gap-2">
              <section className="registration-section min-w-0 rounded-md border border-blue-200 bg-blue-50/60 p-2.5">
                <div className="flex min-w-0 items-start justify-between gap-2">
                  <p className="registration-section-title text-[10px] font-black uppercase tracking-[0.12em] text-blue-800">
                    {t("privacySection.title")}
                  </p>
                  <span
                    className={`shrink-0 rounded-full px-2 py-0.5 text-[9px] font-black ${
                      registrationDetails?.gdpr_consent
                        ? "bg-emerald-100 text-emerald-800"
                        : "bg-amber-100 text-amber-800"
                    }`}
                  >
                    {registrationDetails?.gdpr_consent
                      ? t("privacySection.consentRecorded")
                      : t("privacySection.consentMissing")}
                  </span>
                </div>
                <p className="mt-1.5 text-[9px] leading-3.5 text-blue-950">
                  {t("privacySection.description")}
                </p>
                <p className="mt-1.5 text-[9px] font-bold text-blue-950">
                  {t("privacySection.consentDate")}: {formattedConsentDate}
                </p>
              </section>

              {feePaymentMethod === "cash" ? (
                <section className="registration-section min-w-0 rounded-md border border-emerald-200 bg-emerald-50/60 p-2.5">
                  <p className="registration-section-title text-[10px] font-black uppercase tracking-[0.12em] text-emerald-800">
                    {documentUi.paymentMethodEyebrow}
                  </p>
                  <p className="mt-0.5 text-[12px] font-black text-emerald-950">
                    {documentUi.cashTitle}
                  </p>
                  <p className="mt-2 text-[9px] leading-3.5 text-emerald-900">
                    {documentUi.cashDescription}
                  </p>
                </section>
              ) : requiresSepa ? (
              <section className="registration-section min-w-0 rounded-md border border-slate-300 p-2.5">
                <div className="flex min-w-0 items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="registration-section-title text-[10px] font-black uppercase tracking-[0.12em] text-[#264253]">
                      {documentUi.sepaEyebrow}
                    </p>
                    <p className="mt-0.5 text-[12px] font-black text-slate-950">
                      {documentUi.sepaTitle}
                    </p>
                  </div>
                  {sepaMandate && (
                    <span className="shrink-0 rounded-full bg-emerald-100 px-2 py-0.5 text-[9px] font-black text-emerald-800">
                      {sepaMandate.is_active
                        ? documentUi.sepaStatusActive
                        : documentUi.sepaStatusInactive}
                    </span>
                  )}
                </div>

                {sepaMandate ? (
                  <>
                    <dl className="mt-2 grid min-w-0 grid-cols-4 gap-x-3 gap-y-1.5">
                      <DocumentField
                        label={documentUi.accountHolder}
                        value={sepaMandate.account_holder}
                        className="col-span-2"
                      />
                      <DocumentField
                        label={documentUi.bankName}
                        value={valueOrDash(sepaMandate.bank_name)}
                        className="col-span-2"
                      />
                      <DocumentField
                        label={documentUi.iban}
                        value={
                          <span className="break-all font-mono text-[11px] tracking-wide">
                            {formattedIban}
                          </span>
                        }
                        className="col-span-2"
                      />
                      <DocumentField
                        label={documentUi.bic}
                        value={
                          <span className="font-mono">
                            {valueOrDash(sepaMandate.bic)}
                          </span>
                        }
                      />
                      <DocumentField
                        label={documentUi.mandateReference}
                        value={
                          <span className="break-all font-mono text-[9px]">
                            {sepaMandate.mandate_reference}
                          </span>
                        }
                        className="col-span-2"
                      />
                      {creditorId && (
                        <DocumentField
                          label={documentUi.creditorId}
                          value={
                            <span className="break-all font-mono text-[9px]">
                              {creditorId}
                            </span>
                          }
                        />
                      )}
                      <DocumentField
                        label={documentUi.mandatePlace}
                        value={sepaMandate.mandate_place}
                      />
                      <DocumentField
                        label={documentUi.mandateDate}
                        value={formattedMandateDate}
                      />
                      <DocumentField
                        label={documentUi.collectionDay}
                        value={documentUi.collectionDayValue(
                          sepaMandate.collection_day
                        )}
                      />
                    </dl>
                    <p className="mt-1.5 border-t border-slate-200 pt-1.5 text-[8px] leading-3 text-slate-500">
                      {documentUi.operationalNote}
                    </p>
                  </>
                ) : (
                  <p className="mt-2.5 rounded-md border border-dashed border-amber-300 bg-amber-50 px-3 py-2 text-center text-[10px] font-semibold text-amber-900">
                    {documentUi.missingSepa}
                  </p>
                )}
              </section>
              ) : (
                <section className="registration-section min-w-0 rounded-md border border-slate-200 bg-slate-50 p-2.5">
                  <p className="registration-section-title text-[10px] font-black uppercase tracking-[0.12em] text-slate-500">
                    {documentUi.paymentMethodEyebrow}
                  </p>
                  <p className="mt-0.5 text-[12px] font-black text-slate-900">
                    {documentUi.unknownPaymentTitle}
                  </p>
                  <p className="mt-2 text-[9px] leading-3.5 text-slate-600">
                    {documentUi.unknownPaymentDescription}
                  </p>
                </section>
              )}
            </div>

            {requiresSepa && sepaMandate && (
              <section className="registration-section registration-mandate mt-2 rounded-md border border-slate-200 bg-slate-50 p-2.5">
                <div className="registration-mandate-grid grid min-w-0 grid-cols-2 gap-3">
                  <div className="min-w-0">
                    <p className="text-[9px] font-black uppercase tracking-[0.1em] text-slate-700">
                      {documentUi.germanMandateTitle}
                    </p>
                    <p className="mt-0.5 text-[8px] leading-[1.25] text-slate-700">
                      {documentUi.germanMandate}
                    </p>
                  </div>
                  <div className="min-w-0">
                    <p className="text-[9px] font-black uppercase tracking-[0.1em] text-slate-700">
                      {documentUi.turkishMandateTitle}
                    </p>
                    <p className="mt-0.5 text-[8px] leading-[1.25] text-slate-700">
                      {documentUi.turkishMandate}
                    </p>
                  </div>
                </div>
              </section>
            )}

            <section className="registration-signature-section mt-3 border-t border-slate-300 pt-3">
              <div className="registration-signature-grid grid min-w-0 grid-cols-2 gap-5">
                <div className="min-w-0">
                  <div className="registration-signature-space" />
                  <div className="registration-signature-line" />
                  <p className="mt-1.5 break-words text-[10px] font-semibold text-slate-700">
                    {t("signatureSection.guardian")}
                  </p>
                </div>

                <div className="min-w-0">
                  <div className="registration-signature-space" />
                  <div className="registration-signature-line" />
                  <p className="mt-1.5 break-words text-[10px] font-semibold text-slate-700">
                    {t("signatureSection.kubifo")}
                  </p>
                </div>
              </div>
            </section>

            <footer className="registration-footer mt-2.5 flex min-w-0 items-end justify-between gap-4 border-t border-slate-200 pt-2 text-[7px] leading-3 text-slate-500">
              <p className="min-w-0 font-semibold">{kubifo.registerInfo}</p>
              <p className="shrink-0 text-right">{t("footer.generated")}</p>
            </footer>
          </div>
        </article>
      </div>
    </main>
  );
}
