import { notFound } from "next/navigation";
import { isEmailCommunicationFeatureEnabled } from "@/lib/env/server";

export function isEmailCommunicationModuleEnabled() {
  return isEmailCommunicationFeatureEnabled();
}

export function requireEmailCommunicationModuleEnabled() {
  if (!isEmailCommunicationModuleEnabled()) {
    notFound();
  }
}