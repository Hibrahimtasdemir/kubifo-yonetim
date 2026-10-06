import "server-only";

import {
  getPublicSupabaseEnv,
  getPublicVapidKey,
} from "@/lib/env/public";

function requireServerEnv(
  value: string | undefined,
  name: "SUPABASE_SECRET_KEY",
) {
  const normalizedValue = value?.trim();

  if (!normalizedValue) {
    throw new Error(`[KUBIFO Config] ${name} tanımlı değil.`);
  }

  return normalizedValue;
}

export function getSupabaseAdminEnv() {
  return {
    ...getPublicSupabaseEnv(),
    supabaseSecretKey: requireServerEnv(
      process.env.SUPABASE_SECRET_KEY,
      "SUPABASE_SECRET_KEY",
    ),
  };
}

function getOptionalServerEnv(
  value: string | undefined,
) {
  return value?.trim() ?? "";
}

export function getSepaEncryptionKeyRaw() {
  return getOptionalServerEnv(
    process.env.SEPA_ENCRYPTION_KEY,
  );
}

export function isSepaEncryptionConfigured() {
  return Boolean(getSepaEncryptionKeyRaw());
}

export function getKubifoOwnerEmail() {
  return getOptionalServerEnv(
    process.env.KUBIFO_OWNER_EMAIL,
  ).toLowerCase();
}

export function getVapidServerEnv() {
  return {
    publicKey: getPublicVapidKey(),
    privateKey: getOptionalServerEnv(
      process.env.VAPID_PRIVATE_KEY,
    ),
    subject:
      getOptionalServerEnv(
        process.env.VAPID_SUBJECT,
      ) || "mailto:info@kubifo.de",
  };
}

export function getAnnouncementPushCronSecret() {
  return getOptionalServerEnv(
    process.env.ANNOUNCEMENT_PUSH_CRON_SECRET,
  );
}

export function isEmailCommunicationFeatureEnabled() {
  return (
    getOptionalServerEnv(
      process.env.EMAIL_COMMUNICATION_MODULE_ENABLED,
    ).toLowerCase() === "true"
  );
}


export function getEmailDeliveryServerEnv() {
  return {
    mode: getOptionalServerEnv(process.env.EMAIL_DELIVERY_MODE),
    resendApiKey: getOptionalServerEnv(process.env.RESEND_API_KEY),
    fromName: getOptionalServerEnv(process.env.EMAIL_FROM_NAME),
    fromEmail: getOptionalServerEnv(process.env.EMAIL_FROM_EMAIL),
    replyTo: getOptionalServerEnv(process.env.EMAIL_REPLY_TO),
    testRecipients: getOptionalServerEnv(process.env.EMAIL_TEST_RECIPIENTS),
    productionDomainVerified: getOptionalServerEnv(
      process.env.EMAIL_PRODUCTION_DOMAIN_VERIFIED,
    ),
    maxRecipientsPerCampaign: getOptionalServerEnv(
      process.env.EMAIL_MAX_RECIPIENTS_PER_CAMPAIGN,
    ),
  };
}
