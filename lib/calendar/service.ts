import "server-only";

import type { AppUser } from "@/lib/auth";
import { getCalendarAccessContext } from "@/lib/calendar/access";
import {
  isBlockedLessonDate,
  type LessonBlockingBreak,
} from "@/lib/calendar/lesson-days";
import { getLessonBlockingBreaks } from "@/lib/calendar/school-breaks";
import {
  getVisibleCampaigns,
  type CampaignListItem,
} from "@/lib/campaigns/service";
import { supabaseAdmin } from "@/lib/supabase/admin";

export type CalendarLocale = "tr" | "de";

export type CalendarItemSource =
  | "manual"
  | "campaign"
  | "class_schedule"
  | "birthday";

export type CalendarItem = {
  id: string;
  source: CalendarItemSource;
  status:
    | "draft"
    | "published"
    | "cancelled"
    | "completed"
    | null;
  category: string;
  title: string;
  description: string;
  startsAt: string;
  endsAt: string;
  isAllDay: boolean;
  location: string | null;
  href: string | null;
};

export type CalendarClassOption = {
  id: string;
  name: string;
  academicYear: string | null;
};

type EventRow = {
  id: string;
  scope: "association" | "class";
  category: string;
  status: "draft" | "published" | "cancelled";
  starts_at: string;
  ends_at: string;
  is_all_day: boolean;
  location: string | null;
};

type ContentRow = {
  event_id: string;
  locale: "tr" | "de";
  title: string;
  description: string | null;
};

type TargetRow = {
  event_id: string;
  target_type: "all" | "teachers" | "guardians" | "class";
  class_id: string | null;
};

type ClassScheduleRow = {
  id: string;
  name: string;
  academic_year: string | null;
  meeting_day: string;
  start_time: string;
  end_time: string;
  room: string | null;
};

type BirthdayClassRow = {
  id: string;
  name: string;
};

type BirthdayEnrollmentRow = {
  class_id: string | null;
  student_id: string;
};

type BirthdayStudentRow = {
  id: string;
  first_name: string;
  last_name: string;
  birth_date: string | null;
};

const WEEKDAY_INDEX: Record<string, number> = {
  Pazar: 0,
  Pazartesi: 1,
  Salı: 2,
  Çarşamba: 3,
  Perşembe: 4,
  Cuma: 5,
  Cumartesi: 6,
};

function localizedContent(
  rows: ContentRow[],
  eventId: string,
  locale: CalendarLocale,
) {
  const matches = rows.filter((row) => row.event_id === eventId);

  return (
    matches.find((row) => row.locale === locale) ??
    matches.find((row) => row.locale === "tr") ??
    matches.find((row) => row.locale === "de") ??
    null
  );
}

function targetMatches({
  targets,
  user,
  classIds,
  canViewAll,
}: {
  targets: TargetRow[];
  user: AppUser;
  classIds: ReadonlySet<string>;
  canViewAll: boolean;
}) {
  if (canViewAll) return true;

  return targets.some((target) => {
    if (target.target_type === "all") return true;

    if (
      target.target_type === "teachers" &&
      user.role === "teacher"
    ) {
      return true;
    }

    if (
      target.target_type === "guardians" &&
      user.role === "guardian"
    ) {
      return true;
    }

    return (
      target.target_type === "class" &&
      Boolean(target.class_id) &&
      classIds.has(target.class_id as string)
    );
  });
}

function berlinWallClockToIso(
  date: string,
  time: string,
) {
  const localAsUtc = Date.parse(`${date}T${time}:00Z`);
  let candidate = new Date(localAsUtc);

  for (let index = 0; index < 2; index += 1) {
    const parts = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Europe/Berlin",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    }).formatToParts(candidate);

    const get = (type: string) =>
      parts.find((part) => part.type === type)?.value ?? "";

    const representedAsUtc = Date.UTC(
      Number(get("year")),
      Number(get("month")) - 1,
      Number(get("day")),
      Number(get("hour")),
      Number(get("minute")),
    );

    candidate = new Date(
      candidate.getTime() + (localAsUtc - representedAsUtc),
    );
  }

  return candidate.toISOString();
}

function isoDateInBerlin(value: string) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Berlin",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date(value));

  const get = (type: string) =>
    parts.find((part) => part.type === type)?.value ?? "";

  return `${get("year")}-${get("month")}-${get("day")}`;
}

function* dateRange(
  startDate: string,
  endDate: string,
) {
  const current = new Date(`${startDate}T12:00:00Z`);
  const end = new Date(`${endDate}T12:00:00Z`);

  while (current <= end) {
    yield current.toISOString().slice(0, 10);
    current.setUTCDate(current.getUTCDate() + 1);
  }
}

function weekdayForDate(date: string) {
  return new Date(`${date}T12:00:00Z`).getUTCDay();
}

function birthdayDateForYear(
  year: number,
  month: number,
  day: number,
) {
  const lastDayOfMonth = new Date(
    Date.UTC(year, month, 0, 12),
  ).getUTCDate();
  const normalizedDay = Math.min(day, lastDayOfMonth);

  return `${year}-${String(month).padStart(2, "0")}-${String(
    normalizedDay,
  ).padStart(2, "0")}`;
}

function birthdayDatesInRange(
  birthDate: string,
  rangeStart: string,
  rangeEnd: string,
) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(birthDate);

  if (!match) return [];

  const month = Number(match[2]);
  const day = Number(match[3]);

  if (
    !Number.isInteger(month) ||
    !Number.isInteger(day) ||
    month < 1 ||
    month > 12 ||
    day < 1 ||
    day > 31
  ) {
    return [];
  }

  const startYear = Number(rangeStart.slice(0, 4));
  const endYear = Number(rangeEnd.slice(0, 4));
  const dates: string[] = [];

  for (let year = startYear; year <= endYear; year += 1) {
    const date = birthdayDateForYear(year, month, day);

    if (date >= rangeStart && date <= rangeEnd) {
      dates.push(date);
    }
  }

  return dates;
}

async function getVisibleBirthdayItems({
  user,
  locale,
  rangeStart,
  rangeEnd,
}: {
  user: AppUser;
  locale: CalendarLocale;
  rangeStart: string;
  rangeEnd: string;
}): Promise<CalendarItem[]> {
  if (user.role !== "admin" && user.role !== "teacher") {
    return [];
  }

  const access = await getCalendarAccessContext(user);

  let classQuery = supabaseAdmin
    .from("classes")
    .select("id, name")
    .eq("is_active", true)
    .order("name");

  if (user.role === "teacher") {
    if (access.classIds.length === 0) {
      return [];
    }

    classQuery = classQuery.in("id", access.classIds);
  }

  const classesResponse = await classQuery;

  if (classesResponse.error) {
    console.error("[Takvim doğum günü sınıfları alınamadı]", {
      classesError: classesResponse.error,
    });
    return [];
  }

  const classes = (classesResponse.data ?? []) as BirthdayClassRow[];
  const classIds = classes.map((classRoom) => classRoom.id);

  if (classIds.length === 0) {
    return [];
  }

  const enrollmentsResponse = await supabaseAdmin
    .from("enrollments")
    .select("class_id, student_id")
    .in("class_id", classIds)
    .eq("is_active", true);

  if (enrollmentsResponse.error) {
    console.error("[Takvim doğum günü kayıtları alınamadı]", {
      enrollmentsError: enrollmentsResponse.error,
    });
    return [];
  }

  const enrollments =
    (enrollmentsResponse.data ?? []) as BirthdayEnrollmentRow[];
  const studentIds = Array.from(
    new Set(enrollments.map((enrollment) => enrollment.student_id)),
  );

  if (studentIds.length === 0) {
    return [];
  }

  const studentsResponse = await supabaseAdmin
    .from("students")
    .select("id, first_name, last_name, birth_date")
    .in("id", studentIds)
    .eq("is_active", true);

  if (studentsResponse.error) {
    console.error("[Takvim doğum günü öğrencileri alınamadı]", {
      studentsError: studentsResponse.error,
    });
    return [];
  }

  const classNameById = new Map(
    classes.map((classRoom) => [classRoom.id, classRoom.name]),
  );
  const classNamesByStudentId = new Map<string, Set<string>>();

  enrollments.forEach((enrollment) => {
    if (!enrollment.class_id) return;

    const className = classNameById.get(enrollment.class_id);
    if (!className) return;

    const classNames =
      classNamesByStudentId.get(enrollment.student_id) ??
      new Set<string>();

    classNames.add(className);
    classNamesByStudentId.set(enrollment.student_id, classNames);
  });

  const startDate = isoDateInBerlin(rangeStart);
  const endDate = isoDateInBerlin(rangeEnd);
  const students = (studentsResponse.data ?? []) as BirthdayStudentRow[];
  const items: CalendarItem[] = [];

  students.forEach((student) => {
    if (!student.birth_date) return;

    const classNames = Array.from(
      classNamesByStudentId.get(student.id) ?? [],
    ).sort((first, second) => first.localeCompare(second, "tr-TR"));

    birthdayDatesInRange(student.birth_date, startDate, endDate).forEach(
      (date) => {
        const startsAt = berlinWallClockToIso(date, "00:00");
        const endsAt = berlinWallClockToIso(date, "23:59");
        const studentName = `${student.first_name} ${student.last_name}`.trim();

        items.push({
          id: `birthday-${student.id}-${date}`,
          source: "birthday",
          status: null,
          category: "student_birthday",
          title: `🎂 ${studentName}`,
          description:
            classNames.length > 0
              ? locale === "de"
                ? `Klasse: ${classNames.join(", ")}`
                : `Sınıf: ${classNames.join(", ")}`
              : locale === "de"
                ? "Schülergeburtstag"
                : "Öğrenci doğum günü",
          startsAt,
          endsAt,
          isAllDay: true,
          location: null,
          href:
            user.role === "teacher"
              ? `/ogrenciler/${student.id}/egitim-ozeti`
              : `/ogrenciler/${student.id}`,
        });
      },
    );
  });

  return items;
}

async function getVisibleClassSchedules(
  user: AppUser,
): Promise<ClassScheduleRow[]> {
  const access = await getCalendarAccessContext(user);

  let query = supabaseAdmin
    .from("classes")
    .select(
      "id, name, academic_year, meeting_day, start_time, end_time, room",
    )
    .eq("is_active", true)
    .order("name");

  if (!access.canViewAll) {
    if (access.classIds.length === 0) return [];
    query = query.in("id", access.classIds);
  }

  const { data, error } = await query;

  if (error) {
    console.error("[Takvim sınıf programları alınamadı]", error);
    return [];
  }

  return (data ?? []) as ClassScheduleRow[];
}

function createClassScheduleItems({
  classes,
  schoolBreaks,
  locale,
  rangeStart,
  rangeEnd,
  isGuardian,
}: {
  classes: ClassScheduleRow[];
  isGuardian: boolean;
  schoolBreaks: readonly LessonBlockingBreak[];
  locale: CalendarLocale;
  rangeStart: string;
  rangeEnd: string;
}): CalendarItem[] {
  const startDate = isoDateInBerlin(rangeStart);
  const endDate = isoDateInBerlin(rangeEnd);
  const items: CalendarItem[] = [];

  for (const classRoom of classes) {
    const weekday = WEEKDAY_INDEX[classRoom.meeting_day];

    if (
      weekday === undefined ||
      !/^(?:[01]\d|2[0-3]):[0-5]\d/.test(
        classRoom.start_time,
      ) ||
      !/^(?:[01]\d|2[0-3]):[0-5]\d/.test(
        classRoom.end_time,
      )
    ) {
      continue;
    }

    for (const date of dateRange(startDate, endDate)) {
      if (weekdayForDate(date) !== weekday) continue;
      if (isBlockedLessonDate(date, schoolBreaks)) continue;

      items.push({
        id: `class-${classRoom.id}-${date}`,
        source: "class_schedule",
        status: null,
        category: "class_schedule",
        title:
          locale === "de"
            ? `${classRoom.name} · Unterricht`
            : `${classRoom.name} · Ders`,
        description:
          locale === "de"
            ? classRoom.academic_year
              ? `Regelmäßiger Unterricht · Schuljahr ${classRoom.academic_year}`
              : "Regelmäßiger Unterricht"
            : classRoom.academic_year
              ? `Haftalık normal ders · ${classRoom.academic_year}`
              : "Haftalık normal ders",
        startsAt: berlinWallClockToIso(
          date,
          classRoom.start_time.slice(0, 5),
        ),
        endsAt: berlinWallClockToIso(
          date,
          classRoom.end_time.slice(0, 5),
        ),
        isAllDay: false,
        location: classRoom.room,
        // Veli sınıf sayfasını açamaz; ders bilgisi çocuğunun sayfasındadır.
        href: isGuardian ? "/veli/cocuklar" : `/siniflar/${classRoom.id}`,
      });
    }
  }

  return items;
}

function campaignMarkerItems({
  campaigns,
  locale,
}: {
  campaigns: CampaignListItem[];
  locale: CalendarLocale;
}): CalendarItem[] {
  const items: CalendarItem[] = [];

  for (const campaign of campaigns) {
    if (
      campaign.status !== "published" &&
      campaign.status !== "completed"
    ) {
      continue;
    }

    const startIso = berlinWallClockToIso(
      campaign.startsOn,
      "00:00",
    );
    const endIso = berlinWallClockToIso(
      campaign.endsOn,
      "23:59",
    );

    if (campaign.startsOn === campaign.endsOn) {
      items.push({
        id: `campaign-${campaign.id}-day`,
        source: "campaign",
        status: campaign.status,
        category: "campaign",
        title:
          locale === "de"
            ? `Kampagne: ${campaign.title}`
            : `Kampanya: ${campaign.title}`,
        description: campaign.targetLabel,
        startsAt: startIso,
        endsAt: endIso,
        isAllDay: true,
        location: null,
        href: `/kampanyalar/${campaign.id}`,
      });
      continue;
    }

    items.push(
      {
        id: `campaign-${campaign.id}-start`,
        source: "campaign",
        status: campaign.status,
        category: "campaign_start",
        title:
          locale === "de"
            ? `Kampagne startet: ${campaign.title}`
            : `Kampanya başlıyor: ${campaign.title}`,
        description: campaign.targetLabel,
        startsAt: startIso,
        endsAt: startIso,
        isAllDay: true,
        location: null,
        href: `/kampanyalar/${campaign.id}`,
      },
      {
        id: `campaign-${campaign.id}-end`,
        source: "campaign",
        status: campaign.status,
        category: "campaign_end",
        title:
          locale === "de"
            ? `Kampagne endet: ${campaign.title}`
            : `Kampanya bitiyor: ${campaign.title}`,
        description: campaign.targetLabel,
        startsAt: endIso,
        endsAt: endIso,
        isAllDay: true,
        location: null,
        href: `/kampanyalar/${campaign.id}`,
      },
    );
  }

  return items;
}

export async function getCalendarClassOptions(
  user: AppUser,
): Promise<CalendarClassOption[]> {
  const access = await getCalendarAccessContext(user);

  let query = supabaseAdmin
    .from("classes")
    .select("id, name, academic_year")
    .eq("is_active", true)
    .order("name");

  if (!access.canManageAll) {
    if (
      !access.canManageAssigned ||
      access.classIds.length === 0
    ) {
      return [];
    }

    query = query.in("id", access.classIds);
  }

  const { data, error } = await query;

  if (error) {
    console.error("[Takvim sınıfları alınamadı]", error);
    return [];
  }

  return (data ?? []).map((row) => ({
    id: row.id,
    name: row.name,
    academicYear: row.academic_year,
  }));
}

export async function getVisibleManualCalendarItems({
  user,
  locale,
  rangeStart,
  rangeEnd,
}: {
  user: AppUser;
  locale: CalendarLocale;
  rangeStart: string;
  rangeEnd: string;
}): Promise<CalendarItem[]> {
  const access = await getCalendarAccessContext(user);

  const eventResponse = await supabaseAdmin
    .from("calendar_events")
    .select(
      "id, scope, category, status, starts_at, ends_at, is_all_day, location",
    )
    .in(
      "status",
      access.canManageAll || access.canManageAssigned
        ? ["draft", "published"]
        : ["published"],
    )
    .lte("starts_at", rangeEnd)
    .gte("ends_at", rangeStart)
    .order("starts_at", { ascending: true });

  if (eventResponse.error) {
    console.error(
      "[Takvim etkinlikleri alınamadı]",
      eventResponse.error,
    );
    return [];
  }

  const events = (eventResponse.data ?? []) as EventRow[];

  if (events.length === 0) return [];

  const ids = events.map((event) => event.id);

  const [contentResponse, targetResponse] = await Promise.all([
    supabaseAdmin
      .from("calendar_event_contents")
      .select("event_id, locale, title, description")
      .in("event_id", ids),
    supabaseAdmin
      .from("calendar_event_targets")
      .select("event_id, target_type, class_id")
      .in("event_id", ids),
  ]);

  if (contentResponse.error || targetResponse.error) {
    console.error("[Takvim ilişkileri alınamadı]", {
      contentError: contentResponse.error,
      targetError: targetResponse.error,
    });
    return [];
  }

  const contents = (contentResponse.data ?? []) as ContentRow[];
  const targets = (targetResponse.data ?? []) as TargetRow[];
  const classIds = new Set(access.classIds);

  return events
    .filter((event) =>
      targetMatches({
        targets: targets.filter(
          (target) => target.event_id === event.id,
        ),
        user,
        classIds,
        canViewAll: access.canViewAll,
      }),
    )
    .map((event) => {
      const content = localizedContent(
        contents,
        event.id,
        locale,
      );

      return {
        id: event.id,
        source: "manual" as const,
        status: event.status,
        category: event.category,
        title:
          content?.title ??
          (locale === "de" ? "Termin" : "Etkinlik"),
        description: content?.description ?? "",
        startsAt: event.starts_at,
        endsAt: event.ends_at,
        isAllDay: event.is_all_day,
        location: event.location,
        href: `/takvim/etkinlikler/${event.id}`,
      };
    });
}

export async function getVisibleCalendarItems({
  user,
  locale,
  rangeStart,
  rangeEnd,
}: {
  user: AppUser;
  locale: CalendarLocale;
  rangeStart: string;
  rangeEnd: string;
}): Promise<CalendarItem[]> {
  const [
    manualItems,
    classes,
    campaigns,
    birthdayItems,
    schoolBreaks,
  ] = await Promise.all([
    getVisibleManualCalendarItems({
      user,
      locale,
      rangeStart,
      rangeEnd,
    }),
    getVisibleClassSchedules(user),
    getVisibleCampaigns({
      user,
      locale,
    }),
    getVisibleBirthdayItems({
      user,
      locale,
      rangeStart,
      rangeEnd,
    }),
    getLessonBlockingBreaks(
      isoDateInBerlin(rangeStart),
      isoDateInBerlin(rangeEnd),
    ),
  ]);

  const classItems = createClassScheduleItems({
    classes,
    schoolBreaks,
    locale,
    rangeStart,
    rangeEnd,
    isGuardian: user.role === "guardian",
  });

  const campaignItems = campaignMarkerItems({
    campaigns,
    locale,
  }).filter(
    (item) =>
      item.startsAt <= rangeEnd &&
      item.endsAt >= rangeStart,
  );

  return [
    ...manualItems,
    ...classItems,
    ...campaignItems,
    ...birthdayItems,
  ].sort((left, right) =>
    left.startsAt.localeCompare(right.startsAt),
  );
}