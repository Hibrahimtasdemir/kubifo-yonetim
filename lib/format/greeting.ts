const GREETINGS = {
  tr: { morning: "Günaydın", day: "İyi günler", evening: "İyi akşamlar" },
  de: { morning: "Guten Morgen", day: "Guten Tag", evening: "Guten Abend" },
} as const;

/**
 * Selamlamayı sunucunun değil Berlin'in saatine göre seçer.
 */
export function getGreeting(locale: "tr" | "de", now = new Date()) {
  const hour = Number(
    new Intl.DateTimeFormat("en-GB", {
      timeZone: "Europe/Berlin",
      hour: "2-digit",
      hourCycle: "h23",
    }).format(now),
  );

  if (hour >= 5 && hour < 11) return GREETINGS[locale].morning;
  if (hour >= 11 && hour < 18) return GREETINGS[locale].day;

  return GREETINGS[locale].evening;
}
