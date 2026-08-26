import "server-only";

import type { AppUser } from "@/lib/auth";
import { getCalendarAccessContext } from "@/lib/calendar/access";
import {
  getVisibleCampaigns,
  type CampaignListItem,
} from "@/lib/campaigns/service";
import { supabaseAdmin } from "@/lib/supabase/admin";

export type CalendarLocale = "tr" | "de";

export type CalendarItemSource =
  | "manual"
  | "campaign"
  | "class_schedule";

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
  locale,
  rangeStart,
  rangeEnd,
}: {
  classes: ClassScheduleRow[];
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
        href: `/siniflar/${classRoom.id}`,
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
  const [manualItems, classes, campaigns] =
    await Promise.all([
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
    ]);

  const classItems = createClassScheduleItems({
    classes,
    locale,
    rangeStart,
    rangeEnd,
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
  ].sort((left, right) =>
    left.startsAt.localeCompare(right.startsAt),
  );
}