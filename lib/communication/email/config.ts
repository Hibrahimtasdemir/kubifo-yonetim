import "server-only";

import {
  getEmailDeliveryServerEnv,
  isEmailCommunicationFeatureEnabled,
} from "@/lib/env/server";
import type {
  EmailDeliveryErrorCode,
  EmailDeliveryMode,
  EmailProviderName,
} from "@/lib/communication/email/types";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const DEFAULT_MAX_RECIPIENTS = 50;
const ABSOLUTE_MAX_RECIPIENTS = 200;

export type EmailDeliveryConfig = {
  provider: EmailProviderName;
  moduleEnabled: boolean;
  mode: EmailDeliveryMode;
  apiKey: string;
  fromName: string;
  fromEmail: string;
  replyTo: string;
  testRecipients: ReadonlySet<string>;
  productionDomainVerified: boolean;
  maxRecipientsPerCampaign: number;
};

export type EmailDeliveryReadiness =
  | {
      ok: true;
      provider: EmailProviderName;
      mode: Exclude<EmailDeliveryMode, "disabled">;
      fromEmail: string;
      maxRecipientsPerCampaign: number;
    }
  | {
      ok: false;
      provider: EmailProviderName;
      mode: EmailDeliveryMode;
      code: EmailDeliveryErrorCode;
      fromEmail: string;
      maxRecipientsPerCampaign: number;
    };

function optionalEnv(value: string | undefined) {
  return value?.trim() ?? "";
}

function booleanEnv(value: string | undefined) {
  return optionalEnv(value).toLowerCase() === "true";
}

function parseMode(value: string | undefined): EmailDeliveryMode {
  const mode = optionalEnv(value).toLowerCase();

  return mode === "test" || mode === "production" ? mode : "disabled";
}

function normalizeEmail(value: string) {
  return value.trim().toLowerCase();
}

function parseTestRecipients(value: string | undefined) {
  return new Set(
    optionalEnv(value)
      .split(",")
      .map(normalizeEmail)
      .filter((email) => EMAIL_PATTERN.test(email)),
  );
}

function parseRecipientLimit(value: string | undefined) {
  const parsed = Number.parseInt(optionalEnv(value), 10);

  if (!Number.isFinite(parsed) || parsed < 1) {
    return DEFAULT_MAX_RECIPIENTS;
  }

  return Math.min(parsed, ABSOLUTE_MAX_RECIPIENTS);
}

function isHeaderSafe(value: string, maxLength: number) {
  return (
    value.length > 0 &&
    value.length <= maxLength &&
    !value.includes("\n") &&
    !value.includes("\r")
  );
}

export function getEmailDeliveryConfig(): EmailDeliveryConfig {
  const env = getEmailDeliveryServerEnv();

  return {
    provider: "resend",
    moduleEnabled: isEmailCommunicationFeatureEnabled(),
    mode: parseMode(env.mode),
    apiKey: env.resendApiKey,
    fromName: env.fromName || "KUBIFO",
    fromEmail: normalizeEmail(env.fromEmail) || "info@kubifo.de",
    replyTo: normalizeEmail(env.replyTo) || "info@kubifo.de",
    testRecipients: parseTestRecipients(env.testRecipients),
    productionDomainVerified: booleanEnv(env.productionDomainVerified),
    maxRecipientsPerCampaign: parseRecipientLimit(
      env.maxRecipientsPerCampaign,
    ),
  };
}

export function getEmailDeliveryReadiness(): EmailDeliveryReadiness {
  const config = getEmailDeliveryConfig();
  const base = {
    provider: config.provider,
    mode: config.mode,
    fromEmail: config.fromEmail,
    maxRecipientsPerCampaign: config.maxRecipientsPerCampaign,
  };

  if (!config.moduleEnabled || config.mode === "disabled") {
    return { ...base, ok: false, code: "delivery_disabled" };
  }

  if (
    !config.apiKey ||
    !EMAIL_PATTERN.test(config.fromEmail) ||
    !EMAIL_PATTERN.test(config.replyTo) ||
    !isHeaderSafe(config.fromName, 100)
  ) {
    return { ...base, ok: false, code: "configuration_error" };
  }

  if (config.mode === "test" && config.testRecipients.size === 0) {
    return { ...base, ok: false, code: "configuration_error" };
  }

  if (config.mode === "production" && !config.productionDomainVerified) {
    return {
      ...base,
      ok: false,
      code: "production_domain_not_verified",
    };
  }

  return {
    ...base,
    ok: true,
    mode: config.mode,
  };
}

export function guardEmailDeliveryRecipient(
  recipientEmail: string,
):
  | { ok: true }
  | { ok: false; code: EmailDeliveryErrorCode } {
  const readiness = getEmailDeliveryReadiness();

  if (!readiness.ok) {
    return { ok: false, code: readiness.code };
  }

  const email = normalizeEmail(recipientEmail);

  if (
    readiness.mode === "test" &&
    !getEmailDeliveryConfig().testRecipients.has(email)
  ) {
    return { ok: false, code: "test_recipient_not_allowed" };
  }

  return { ok: true };
}
