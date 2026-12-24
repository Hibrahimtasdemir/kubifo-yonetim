export type LessonBlockingBreak = {
  starts_on: string;
  ends_on: string;
};

const WEEKDAYS_BY_MEETING_DAY: Record<string, readonly number[]> = {
  Pazar: [0],
  Pazartesi: [1],
  Salı: [2],
  Çarşamba: [3],
  Perşembe: [4],
  Cuma: [5],
  Cumartesi: [6],
  "Hafta içi": [1, 2, 3, 4, 5],
};

export function isBlockedLessonDate(
  isoDate: string,
  schoolBreaks: readonly LessonBlockingBreak[],
) {
  return schoolBreaks.some(
    (schoolBreak) =>
      isoDate >= schoolBreak.starts_on &&
      isoDate <= schoolBreak.ends_on,
  );
}

/**
 * Sınıfın verilen tarihte dersi olup olmadığını söyler.
 * Tanınmayan bir ders gününde yoklama uyarısının sessizce kaybolmaması için
 * hafta günü kontrolü atlanır; tatiller yine dikkate alınır.
 */
export function isClassLessonDate(
  meetingDay: string,
  isoDate: string,
  schoolBreaks: readonly LessonBlockingBreak[],
) {
  if (isBlockedLessonDate(isoDate, schoolBreaks)) {
    return false;
  }

  const weekdays = WEEKDAYS_BY_MEETING_DAY[meetingDay.trim()];

  return (
    !weekdays ||
    weekdays.includes(new Date(`${isoDate}T12:00:00Z`).getUTCDay())
  );
}
