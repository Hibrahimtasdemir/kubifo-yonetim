export const BOARD_MEETING_MINUTES_BUCKET = "board-meeting-minutes";

export const MAX_BOARD_MEETING_MINUTE_BYTES = 15 * 1024 * 1024;

export const BOARD_MEETING_MINUTE_MIME_TYPES = [
  "application/pdf",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
] as const;

export const BOARD_MEETING_MINUTE_ACCEPT_ATTRIBUTE = [
  ".pdf",
  ".docx",
  ...BOARD_MEETING_MINUTE_MIME_TYPES,
].join(",");

export type BoardMeetingMinuteStatus = "draft" | "final";

export function formatBoardMeetingMinuteFileSize(bytes: number | null) {
  if (!bytes || bytes < 1) {
    return "—";
  }

  if (bytes < 1024 * 1024) {
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  }

  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}