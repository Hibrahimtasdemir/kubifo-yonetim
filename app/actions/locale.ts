"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import {
  isAppLocale,
  localeCookieName,
} from "@/i18n/config";

const ONE_YEAR_IN_SECONDS = 60 * 60 * 24 * 365;

export async function setAppLocale(locale: string) {
  if (!isAppLocale(locale)) {
    throw new Error("Desteklenmeyen dil seçimi.");
  }

  const cookieStore = await cookies();

  cookieStore.set(localeCookieName, locale, {
    path: "/",
    maxAge: ONE_YEAR_IN_SECONDS,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    httpOnly: true,
  });

  revalidatePath("/", "layout");
}
