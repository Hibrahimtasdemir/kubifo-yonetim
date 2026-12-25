const GERMAN_MEETING_DAYS: Record<string, string> = {
  Pazartesi: "Montag",
  Salı: "Dienstag",
  Çarşamba: "Mittwoch",
  Perşembe: "Donnerstag",
  Cuma: "Freitag",
  Cumartesi: "Samstag",
  Pazar: "Sonntag",
  "Hafta içi": "Werktags",
};

/**
 * Ders günü veritabanında Türkçe tutulur; Almanca görünümde çevrilir.
 */
export function formatMeetingDay(value: string, isGerman: boolean) {
  return isGerman ? (GERMAN_MEETING_DAYS[value] ?? value) : value;
}
