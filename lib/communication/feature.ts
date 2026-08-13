import { notFound } from "next/navigation";

export function isEmailCommunicationModuleEnabled() {
  return (
    process.env.EMAIL_COMMUNICATION_MODULE_ENABLED?.trim().toLowerCase() ===
    "true"
  );
}

export function requireEmailCommunicationModuleEnabled() {
  if (!isEmailCommunicationModuleEnabled()) {
    notFound();
  }
}