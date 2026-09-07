export type EmailDeliveryMode = "disabled" | "test" | "production";

export type EmailProviderName = "resend";

export type EmailDeliveryErrorCode =
  | "delivery_disabled"
  | "test_recipient_not_allowed"
  | "production_domain_not_verified"
  | "configuration_error"
  | "invalid_message"
  | "provider_rejected"
  | "provider_unavailable"
  | "unexpected_error";

export type EmailTag = {
  name: string;
  value: string;
};

export type EmailMessage = {
  to: string;
  subject: string;
  text: string;
  html: string;
  idempotencyKey: string;
  tags?: EmailTag[];
};

export type EmailDeliverySuccess = {
  ok: true;
  provider: EmailProviderName;
  providerMessageId: string;
};

export type EmailDeliveryFailure = {
  ok: false;
  provider: EmailProviderName;
  code: EmailDeliveryErrorCode;
  retryable: boolean;
  providerStatus?: number;
};

export type EmailDeliveryResult =
  | EmailDeliverySuccess
  | EmailDeliveryFailure;
