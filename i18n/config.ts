export const locales = ["tr", "de"] as const;

export type AppLocale = (typeof locales)[number];

export const defaultLocale: AppLocale = "tr";

export const localeCookieName = "KUBIFO_LOCALE";

export function isAppLocale(
  value: string | null | undefined
): value is AppLocale {
  return locales.includes(value as AppLocale);
}
