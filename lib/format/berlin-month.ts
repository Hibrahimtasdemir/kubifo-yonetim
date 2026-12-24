/**
 * Sunucunun saat diliminden bağımsız olarak Berlin'deki yıl ve ayı verir.
 */
export function getCurrentYearMonthInBerlin(now = new Date()) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Berlin",
    year: "numeric",
    month: "2-digit",
  }).formatToParts(now);

  const get = (type: "year" | "month") =>
    parts.find((part) => part.type === type)?.value ?? "";

  return { year: Number(get("year")), month: Number(get("month")) };
}

export function getCurrentMonthStartInBerlin(now = new Date()) {
  const { year, month } = getCurrentYearMonthInBerlin(now);

  return `${year}-${String(month).padStart(2, "0")}-01`;
}

export function getTodayInBerlin(now = new Date()) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Berlin",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}
