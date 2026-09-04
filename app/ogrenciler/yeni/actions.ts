"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import {
  getLocale,
  getTranslations,
} from "next-intl/server";
import { createAuditLog } from "@/lib/audit";
import { requireAnyRole } from "@/lib/auth";
import { isSepaEncryptionConfigured } from "@/lib/env/server";
import {
  assertValidBic,
  encryptIban,
  generateMandateReference,
} from "@/lib/security/sepa";
import { supabaseAdmin } from "@/lib/supabase/admin";

const SEPA_AUTHORIZATION_VERSION =
  "KUBIFO_SEPA_CORE_V1";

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

type RegistrationPaymentMethod = "cash" | "sepa";
type GuardianSource = "new" | "sibling";

type RegistrationWithPaymentResult = {
  student_id: string;
  payment_method: RegistrationPaymentMethod;
  mandate_id: string | null;
  mandate_reference: string | null;
  fee_plan_id: string;
  academic_year: string;
  monthly_fee: number | string;
  registration_fee: number | string;
  annual_material_fee: number | string;
  initial_total: number | string;
  collection_day: number;
  iban_last4: string | null;
  iban_country_code: string | null;
  guardian_source: GuardianSource;
};

function getTextValue(
  formData: FormData,
  fieldName: string
) {
  const value =
    formData.get(fieldName);

  return typeof value === "string"
    ? value.trim()
    : "";
}

function toNumber(
  value:
    | number
    | string
    | null
    | undefined
) {
  const numberValue =
    Number(value ?? 0);

  return Number.isFinite(
    numberValue
  )
    ? numberValue
    : 0;
}

function redirectToFormWithError(
  message: string
): never {
  redirect(
    `/ogrenciler/yeni?error=${encodeURIComponent(
      message
    )}`
  );
}

function isValidDate(
  value: string
) {
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(
      value
    )
  ) {
    return false;
  }

  const date = new Date(
    `${value}T12:00:00Z`
  );

  return (
    !Number.isNaN(
      date.getTime()
    ) &&
    date
      .toISOString()
      .slice(0, 10) ===
      value
  );
}

function isValidEmail(
  value: string
) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(
    value
  );
}

function isFeePlanAmountValid(
  value:
    | number
    | string
    | null
    | undefined
) {
  const numberValue =
    Number(
      value ??
        Number.NaN
    );

  return (
    Number.isFinite(
      numberValue
    ) &&
    numberValue >= 0 &&
    numberValue <=
      1_000_000
  );
}

function getTodayInBerlin() {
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
    ).formatToParts(
      new Date()
    );

  const year =
    parts.find(
      (part) =>
        part.type === "year"
    )?.value;

  const month =
    parts.find(
      (part) =>
        part.type === "month"
    )?.value;

  const day =
    parts.find(
      (part) =>
        part.type === "day"
    )?.value;

  return `${year}-${month}-${day}`;
}

export async function createStudentRegistration(
  formData: FormData
) {
  const [
    currentUser,
    locale,
    t,
  ] = await Promise.all([
    requireAnyRole("admin"),
    getLocale(),
    getTranslations(
      "Students.new"
    ),
  ]);

  const isGerman =
    locale === "de";

  const listFormatter =
    new Intl.ListFormat(
      isGerman
        ? "de-DE"
        : "tr-TR",
      {
        style: "long",
        type: "conjunction",
      }
    );

  const localMessages =
    isGerman
      ? {
          feePlan:
            "Aktiver Gebührentarif",
          feePlanMissing:
            "Für diese Anmeldung wurde kein aktiver Gebührentarif übermittelt.",
          feePlanUnavailable:
            "Der ausgewählte Gebührentarif ist nicht mehr aktiv oder wurde nicht gefunden. Bitte lade das Formular neu.",
          feePlanOutsideValidity:
  "Das Anmeldedatum liegt nach dem Ende des aktiven Gebührentarifs.",
registrationDateFuture:
  "Das Anmeldedatum darf nicht in der Zukunft liegen.",
          feePlanInvalidAmounts:
            "Die Gebühren im aktiven Tarif sind ungültig. Bitte prüfe den Gebührentarif.",
          feePlanLoadFailed:
            "Der aktive Gebührentarif konnte nicht geprüft werden.",
          paymentMethod:
            "Zahlungsart",
          invalidPaymentMethod:
            "Bitte wähle Barzahlung oder SEPA-Lastschrift als Zahlungsart aus.",
          guardianSource:
            "Quelle der erziehungsberechtigten Person",
          invalidGuardianSource:
            "Bitte wähle aus, ob eine neue erziehungsberechtigte Person angelegt oder die vorhandene Person eines Geschwisterkindes verwendet werden soll.",
          siblingStudent:
            "Geschwisterkind",
          accountHolder:
            "Kontoinhaber",
          iban:
            "IBAN",
          mandatePlace:
            "Ort der Mandatserteilung",
          mandateDate:
            "Datum der Mandatserteilung",
          sepaConsent:
            "SEPA-Lastschriftmandat",
          invalidIban:
            "Bitte gib eine gültige IBAN ein.",
          invalidBic:
            "Bitte gib eine gültige BIC mit 8 oder 11 Zeichen ein.",
          invalidMandateDate:
            "Bitte gib ein gültiges Mandatsdatum ein, das nicht in der Zukunft liegt.",
          sepaRequired:
            "Das SEPA-Lastschriftmandat muss bestätigt werden.",
          sepaSecurityFailed:
            "Die Bankverbindung konnte nicht sicher verschlüsselt werden. Prüfe SEPA_ENCRYPTION_KEY und versuche es erneut.",
          registrationFailed:
            "Die Schüleranmeldung konnte nicht abgeschlossen werden.",
        }
      : {
          feePlan:
            "Aktif ücret tarifesi",
          feePlanMissing:
            "Bu kayıt için aktif ücret tarifesi bilgisi gönderilmedi.",
          feePlanUnavailable:
            "Seçilen ücret tarifesi artık aktif değil veya bulunamadı. Formu yenileyerek tekrar deneyin.",
          feePlanOutsideValidity:
  "Kayıt tarihi aktif ücret tarifesinin bitiş tarihinden sonra olamaz.",
registrationDateFuture:
  "Kayıt tarihi gelecekte olamaz.",
          feePlanInvalidAmounts:
            "Aktif tarifedeki ücret tutarları geçerli değil. Ücret tarifesini kontrol edin.",
          feePlanLoadFailed:
            "Aktif ücret tarifesi doğrulanamadı.",
          paymentMethod:
            "Ödeme yöntemi",
          invalidPaymentMethod:
            "Lütfen ödeme yöntemi olarak Elden Ödeme veya SEPA otomatik tahsilatı seçin.",
          guardianSource:
            "Veli kaynağı",
          invalidGuardianSource:
            "Lütfen yeni bir veli kaydı oluşturmayı veya kardeşin mevcut velisini kullanmayı seçin.",
          siblingStudent:
            "Kardeş öğrenci",
          accountHolder:
            "Hesap Sahibi",
          iban:
            "IBAN",
          mandatePlace:
            "Talimatın Verildiği Yer",
          mandateDate:
            "Talimat Tarihi",
          sepaConsent:
            "SEPA otomatik tahsilat talimatı",
          invalidIban:
            "Lütfen geçerli bir IBAN girin.",
          invalidBic:
            "Lütfen 8 veya 11 karakterden oluşan geçerli bir BIC girin.",
          invalidMandateDate:
            "Lütfen gelecekte olmayan geçerli bir talimat tarihi girin.",
          sepaRequired:
            "SEPA otomatik tahsilat talimatı onaylanmalıdır.",
          sepaSecurityFailed:
            "Banka bilgisi güvenli biçimde şifrelenemedi. SEPA_ENCRYPTION_KEY ayarını kontrol edip tekrar deneyin.",
          registrationFailed:
            "Öğrenci kaydı tamamlanamadı.",
        };

  const studentFirstName =
    getTextValue(
      formData,
      "studentFirstName"
    );

  const studentLastName =
    getTextValue(
      formData,
      "studentLastName"
    );

  const birthDate =
    getTextValue(
      formData,
      "birthDate"
    );

  const schoolName =
    getTextValue(
      formData,
      "schoolName"
    );

  const schoolGrade =
    getTextValue(
      formData,
      "schoolGrade"
    );

  const studentNotes =
    getTextValue(
      formData,
      "studentNotes"
    );

  const guardianSourceValue =
    getTextValue(
      formData,
      "guardianSource"
    );

  const guardianSource: GuardianSource | null =
    guardianSourceValue === "new" ||
    guardianSourceValue === "sibling"
      ? guardianSourceValue
      : null;

  const isNewGuardian =
    guardianSource === "new";

  const isSiblingGuardian =
    guardianSource === "sibling";

  const siblingStudentId =
    getTextValue(
      formData,
      "siblingStudentId"
    );

  const guardianFirstName =
    getTextValue(
      formData,
      "guardianFirstName"
    );

  const guardianLastName =
    getTextValue(
      formData,
      "guardianLastName"
    );

  const guardianPhone =
    getTextValue(
      formData,
      "guardianPhone"
    );

  const guardianEmail =
    getTextValue(
      formData,
      "guardianEmail"
    );

  const guardianStreetAddress =
    getTextValue(
      formData,
      "guardianStreetAddress"
    );

  const guardianPostalCode =
    getTextValue(
      formData,
      "guardianPostalCode"
    );

  const guardianCity =
    getTextValue(
      formData,
      "guardianCity"
    );

  const classId =
    getTextValue(
      formData,
      "classId"
    );

  const feePlanId =
    getTextValue(
      formData,
      "feePlanId"
    );

  const registrationDate =
    getTextValue(
      formData,
      "registrationDate"
    );

  const feePaymentMethodValue =
    getTextValue(
      formData,
      "feePaymentMethod"
    );

  const feePaymentMethod: RegistrationPaymentMethod | null =
    feePaymentMethodValue === "cash" ||
    feePaymentMethodValue === "sepa"
      ? feePaymentMethodValue
      : null;

  const isSepa =
    feePaymentMethod === "sepa";

  const sepaAccountHolder =
    getTextValue(
      formData,
      "sepaAccountHolder"
    );

  const sepaIban =
    getTextValue(
      formData,
      "sepaIban"
    );

  const sepaBic =
    getTextValue(
      formData,
      "sepaBic"
    );

  const sepaBankName =
    getTextValue(
      formData,
      "sepaBankName"
    );

  const sepaMandatePlace =
    getTextValue(
      formData,
      "sepaMandatePlace"
    );

  const sepaMandateDate =
    getTextValue(
      formData,
      "sepaMandateDate"
    );

  const gdprConsent =
    formData.get(
      "gdprConsent"
    ) === "on";

  const sepaConsent =
    formData.get(
      "sepaConsent"
    ) === "on";

  if (
    guardianSourceValue &&
    !guardianSource
  ) {
    redirectToFormWithError(
      localMessages.invalidGuardianSource
    );
  }

  if (
    feePaymentMethodValue &&
    !feePaymentMethod
  ) {
    redirectToFormWithError(
      localMessages.invalidPaymentMethod
    );
  }

  const missingFields: string[] =
    [];

  if (!studentFirstName) {
    missingFields.push(
      t(
        "fields.studentFirstName.label"
      )
    );
  }

  if (!studentLastName) {
    missingFields.push(
      t(
        "fields.studentLastName.label"
      )
    );
  }

  if (!guardianSource) {
    missingFields.push(
      localMessages.guardianSource
    );
  }

  if (
    isNewGuardian &&
    !guardianFirstName
  ) {
    missingFields.push(
      t(
        "fields.guardianFirstName.label"
      )
    );
  }

  if (
    isNewGuardian &&
    !guardianLastName
  ) {
    missingFields.push(
      t(
        "fields.guardianLastName.label"
      )
    );
  }

  if (
    isNewGuardian &&
    !guardianPhone
  ) {
    missingFields.push(
      t(
        "fields.guardianPhone.label"
      )
    );
  }

  if (
    isNewGuardian &&
    !guardianStreetAddress
  ) {
    missingFields.push(
      t(
        "fields.guardianStreetAddress.label"
      )
    );
  }

  if (
    isNewGuardian &&
    !guardianPostalCode
  ) {
    missingFields.push(
      t(
        "fields.guardianPostalCode.label"
      )
    );
  }

  if (
    isNewGuardian &&
    !guardianCity
  ) {
    missingFields.push(
      t(
        "fields.guardianCity.label"
      )
    );
  }

  if (
    isSiblingGuardian &&
    !siblingStudentId
  ) {
    missingFields.push(
      localMessages.siblingStudent
    );
  }

  if (!classId) {
    missingFields.push(
      t(
        "fields.classId.label"
      )
    );
  }

  if (!feePlanId) {
    missingFields.push(
      localMessages.feePlan
    );
  }

  if (!feePaymentMethod) {
    missingFields.push(
      localMessages.paymentMethod
    );
  }

  if (
    isSepa &&
    !sepaAccountHolder
  ) {
    missingFields.push(
      localMessages.accountHolder
    );
  }

  if (
    isSepa &&
    !sepaIban
  ) {
    missingFields.push(
      localMessages.iban
    );
  }

  if (
    isSepa &&
    !sepaMandatePlace
  ) {
    missingFields.push(
      localMessages.mandatePlace
    );
  }

  if (
    !registrationDate ||
    !isValidDate(
      registrationDate
    )
  ) {
    missingFields.push(
      t(
        "serverErrors.validRegistrationDateField"
      )
    );
  }

  if (
    isSepa &&
    (
      !sepaMandateDate ||
      !isValidDate(
        sepaMandateDate
      )
    )
  ) {
    missingFields.push(
      localMessages.mandateDate
    );
  }

  if (
    missingFields.length > 0
  ) {
    redirectToFormWithError(
      t(
        "serverErrors.missingFields",
        {
          fields:
            listFormatter.format(
              missingFields
            ),
        }
      )
    );
  }

  if (
    studentFirstName.length >
      100 ||
    studentLastName.length >
      100 ||
    schoolName.length > 200 ||
    schoolGrade.length > 50 ||
    studentNotes.length >
      2000 ||
    (
      isNewGuardian &&
      (
        guardianFirstName.length >
          100 ||
        guardianLastName.length >
          100 ||
        guardianPhone.length >
          50 ||
        guardianEmail.length >
          250 ||
        guardianStreetAddress.length >
          250 ||
        guardianPostalCode.length >
          20 ||
        guardianCity.length >
          100
      )
    ) ||
    (
      isSepa &&
      (
        sepaAccountHolder.length >
          150 ||
        sepaBankName.length >
          150 ||
        sepaMandatePlace.length >
          150
      )
    )
  ) {
    redirectToFormWithError(
      t(
        "serverErrors.registrationFailed"
      )
    );
  }

  if (
    birthDate &&
    !isValidDate(birthDate)
  ) {
    redirectToFormWithError(
      t(
        "serverErrors.invalidBirthDate"
      )
    );
  }

  if (
    isNewGuardian &&
    guardianEmail &&
    !isValidEmail(
      guardianEmail
    )
  ) {
    redirectToFormWithError(
      t(
        "serverErrors.invalidEmail"
      )
    );
  }

  if (!gdprConsent) {
    redirectToFormWithError(
      t(
        "serverErrors.gdprRequired"
      )
    );
  }

  const today =
    getTodayInBerlin();

  if (
    registrationDate > today
  ) {
    redirectToFormWithError(
      localMessages.registrationDateFuture
    );
  }

  let normalizedBic:
    | string
    | null = null;

  let encryptedIbanData:
    | ReturnType<
        typeof encryptIban
      >
    | null = null;

  let mandateReference:
    | string
    | null = null;

  if (isSepa) {
    if (!sepaConsent) {
      redirectToFormWithError(
        localMessages.sepaRequired
      );
    }

    if (
      !isValidDate(
        sepaMandateDate
      ) ||
      sepaMandateDate > today
    ) {
      redirectToFormWithError(
        localMessages.invalidMandateDate
      );
    }

    if (
      !isSepaEncryptionConfigured()
    ) {
      redirectToFormWithError(
        localMessages.sepaSecurityFailed
      );
    }

    try {
      normalizedBic =
        assertValidBic(
          sepaBic || null
        );

      encryptedIbanData =
        encryptIban(
          sepaIban
        );

      mandateReference =
        generateMandateReference(
          randomUUID(),
          sepaMandateDate
        );
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "";

      if (
        message.includes("BIC")
      ) {
        redirectToFormWithError(
          localMessages.invalidBic
        );
      }

      if (
        message.includes(
          "IBAN"
        ) &&
        !message.includes(
          "SEPA_ENCRYPTION_KEY"
        )
      ) {
        redirectToFormWithError(
          localMessages.invalidIban
        );
      }

      console.error(
        "[SEPA banka bilgisi şifrelenemedi]",
        {
          errorName:
            error instanceof Error
              ? error.name
              : "UnknownError",
          encryptionKeyConfigured:
            isSepaEncryptionConfigured(),
        }
      );

      redirectToFormWithError(
        localMessages.sepaSecurityFailed
      );
    }
  }

  const [
    programResponse,
    classResponse,
    feePlanResponse,
  ] = await Promise.all([
    supabaseAdmin
      .from("courses")
      .select("id, name")
      .eq("is_active", true)
      .limit(2),

    supabaseAdmin
      .from("classes")
      .select("id, name")
      .eq("id", classId)
      .eq("is_active", true)
      .maybeSingle(),

    supabaseAdmin
      .from(
        "education_fee_plans"
      )
      .select(
        "id, academic_year, monthly_fee, registration_fee, annual_material_fee, collection_day, valid_from, valid_until, note, is_active"
      )
      .eq("id", feePlanId)
      .eq("is_active", true)
      .maybeSingle(),
  ]);

  if (
    programResponse.error
  ) {
    console.error(
      "[Aktif eğitim programı alınamadı]",
      {
        code:
          programResponse.error.code,
        message:
          programResponse.error.message,
        details:
          programResponse.error.details,
        hint:
          programResponse.error.hint,
      }
    );

    redirectToFormWithError(
      t(
        "serverErrors.programLoadFailed"
      )
    );
  }

  const activePrograms =
    programResponse.data ?? [];

  if (
    activePrograms.length === 0
  ) {
    redirectToFormWithError(
      t(
        "serverErrors.noActiveProgram"
      )
    );
  }

  if (
    activePrograms.length > 1
  ) {
    redirectToFormWithError(
      t(
        "serverErrors.multipleActivePrograms"
      )
    );
  }

  if (
    classResponse.error ||
    !classResponse.data
  ) {
    console.error(
      "[Seçilen sınıf bulunamadı]",
      {
        code:
          classResponse.error?.code,
        message:
          classResponse.error?.message,
        details:
          classResponse.error?.details,
        hint:
          classResponse.error?.hint,
      }
    );

    redirectToFormWithError(
      t(
        "serverErrors.classNotAvailable"
      )
    );
  }

  if (
    feePlanResponse.error
  ) {
    console.error(
      "[Aktif ücret tarifesi doğrulanamadı]",
      {
        code:
          feePlanResponse.error.code,
        message:
          feePlanResponse.error.message,
        details:
          feePlanResponse.error.details,
        hint:
          feePlanResponse.error.hint,
      }
    );

    redirectToFormWithError(
      localMessages.feePlanLoadFailed
    );
  }

  if (
    !feePlanResponse.data
  ) {
    redirectToFormWithError(
      feePlanId
        ? localMessages.feePlanUnavailable
        : localMessages.feePlanMissing
    );
  }

  const activeFeePlan =
    feePlanResponse.data as EducationFeePlan;

if (
  registrationDate >
    activeFeePlan.valid_until
) {
  redirectToFormWithError(
    localMessages.feePlanOutsideValidity
  );
}

  if (
    !isFeePlanAmountValid(
      activeFeePlan.monthly_fee
    ) ||
    !isFeePlanAmountValid(
      activeFeePlan.registration_fee
    ) ||
    !isFeePlanAmountValid(
      activeFeePlan.annual_material_fee
    )
  ) {
    redirectToFormWithError(
      localMessages.feePlanInvalidAmounts
    );
  }

  const activeProgram =
    activePrograms[0];

  const {
    data,
    error,
  } = await supabaseAdmin.rpc(
    "create_student_registration_with_payment_v2",
    {
      p_student_first_name:
        studentFirstName,
      p_student_last_name:
        studentLastName,
      p_birth_date:
        birthDate || null,
      p_student_notes:
        studentNotes || null,
      p_school_name:
        schoolName || null,
      p_school_grade:
        schoolGrade || null,
      p_guardian_first_name:
        isNewGuardian
          ? guardianFirstName
          : null,
      p_guardian_last_name:
        isNewGuardian
          ? guardianLastName
          : null,
      p_guardian_phone:
        isNewGuardian
          ? guardianPhone
          : null,
      p_guardian_email:
        isNewGuardian
          ? guardianEmail || null
          : null,
      p_guardian_street_address:
        isNewGuardian
          ? guardianStreetAddress
          : null,
      p_guardian_postal_code:
        isNewGuardian
          ? guardianPostalCode
          : null,
      p_guardian_city:
        isNewGuardian
          ? guardianCity
          : null,
      p_course_id_1:
        activeProgram.id,
      p_course_id_2: null,
      p_course_id_3: null,
      p_course_id_4: null,
      p_class_id:
        classId,
      p_fee_plan_id:
        activeFeePlan.id,
      p_fee_payment_method:
        feePaymentMethod,
      p_gdpr_consent:
        gdprConsent,
      p_registration_date:
        registrationDate,
      p_mandate_reference:
        mandateReference,
      p_account_holder:
        isSepa
          ? sepaAccountHolder
          : null,
      p_iban_encrypted:
        encryptedIbanData?.encryptedIban ??
        null,
      p_iban_last4:
        encryptedIbanData?.ibanLast4 ??
        null,
      p_iban_country_code:
        encryptedIbanData?.ibanCountryCode ??
        null,
      p_iban_hash:
        encryptedIbanData?.ibanHash ??
        null,
      p_bic:
        normalizedBic,
      p_bank_name:
        isSepa
          ? sepaBankName || null
          : null,
      p_mandate_place:
        isSepa
          ? sepaMandatePlace
          : null,
      p_mandate_signed_date:
        isSepa
          ? sepaMandateDate
          : null,
      p_authorization_version:
        isSepa
          ? SEPA_AUTHORIZATION_VERSION
          : null,
      p_sepa_consent:
        isSepa
          ? sepaConsent
          : false,
      p_created_by:
        currentUser.id,
      p_guardian_source:
        guardianSource,
      p_sibling_student_id:
        isSiblingGuardian
          ? siblingStudentId
          : null,
    }
  );

  if (
    error ||
    !data
  ) {
    console.error(
      "[Öğrenci kayıt hatası]",
      {
        code: error?.code,
        message:
          error?.message,
        details:
          error?.details,
        hint: error?.hint,
        paymentMethod:
          feePaymentMethod,
        guardianSource,
      }
    );

    redirectToFormWithError(
      localMessages.registrationFailed
    );
  }

  const result =
    data as RegistrationWithPaymentResult;

  if (
    !result.student_id ||
    result.payment_method !==
      feePaymentMethod ||
    result.guardian_source !==
      guardianSource ||
    (
      isSepa &&
      !result.mandate_id
    )
  ) {
    console.error(
      "[Öğrenci kayıt RPC geçersiz sonuç]",
      {
        hasStudentId:
          Boolean(
            result.student_id
          ),
        paymentMethodMatches:
          result.payment_method ===
          feePaymentMethod,
        guardianSourceMatches:
          result.guardian_source ===
          guardianSource,
        hasExpectedMandate:
          !isSepa ||
          Boolean(
            result.mandate_id
          ),
      }
    );

    redirectToFormWithError(
      localMessages.registrationFailed
    );
  }

  await createAuditLog({
    actorUserId:
      currentUser.id,
    action:
      "student_created",
    entityType:
      "student",
    entityId:
      result.student_id,
    summary:
      "Yeni öğrenci kaydı oluşturuldu.",
    metadata: {
      class_id:
        classId,
      program_id:
        activeProgram.id,
      fee_plan_id:
        result.fee_plan_id,
      academic_year:
        result.academic_year,
      monthly_fee:
        toNumber(
          result.monthly_fee
        ),
      registration_fee:
        toNumber(
          result.registration_fee
        ),
      annual_material_fee:
        toNumber(
          result.annual_material_fee
        ),
      initial_total:
        toNumber(
          result.initial_total
        ),
      collection_day:
        result.collection_day,
      registration_date:
        registrationDate,
      gdpr_consent:
        gdprConsent,
      fee_payment_method:
        result.payment_method,
      guardian_source:
        result.guardian_source,
      ...(isSepa
        ? {
            sepa_mandate_id:
              result.mandate_id,
            mandate_reference:
              result.mandate_reference,
            mandate_signed_date:
              sepaMandateDate,
            authorization_version:
              SEPA_AUTHORIZATION_VERSION,
            iban_country_code:
              result.iban_country_code,
            iban_last4:
              result.iban_last4,
          }
        : {}),
    },
  });

  revalidatePath("/");
  revalidatePath(
    "/dashboard"
  );
  revalidatePath(
    "/ogrenciler"
  );
  revalidatePath(
    `/ogrenciler/${result.student_id}`
  );
  revalidatePath(
    `/ogrenciler/${result.student_id}/kayit-formu`
  );
  revalidatePath(
    "/siniflar"
  );
  revalidatePath(
    "/aidat-takip"
  );
  revalidatePath(
    "/donem-yonetimi"
  );
  revalidatePath(
    "/finans-raporlari"
  );
  revalidatePath(
    "/islem-gecmisi"
  );

  redirect(
    `/ogrenciler/${result.student_id}?success=student-created`
  );
}