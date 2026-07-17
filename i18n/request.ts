import { cookies } from "next/headers";
import { getRequestConfig } from "next-intl/server";
import deMessages from "@/messages/de.json";
import trMessages from "@/messages/tr.json";
import {
  defaultLocale,
  isAppLocale,
  localeCookieName,
  type AppLocale,
} from "@/i18n/config";

const messagesByLocale = {
  tr: trMessages,
  de: deMessages,
} satisfies Record<AppLocale, typeof trMessages>;

export default getRequestConfig(async () => {
  const cookieStore = await cookies();
  const savedLocale = cookieStore.get(localeCookieName)?.value;

  const locale = isAppLocale(savedLocale)
    ? savedLocale
    : defaultLocale;

  return {
    locale,
    timeZone: "Europe/Berlin",
    messages: messagesByLocale[locale],
  };
});
