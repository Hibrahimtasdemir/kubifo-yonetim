import "server-only";

import type { AppUser } from "@/lib/auth";
import { guardianOwnsStudent } from "@/lib/guardian/access";
import { supabaseAdmin } from "@/lib/supabase/admin";

export type ParentAttendanceStatus =
  | "present"
  | "absent"
  | "excused"
  | "late";

type AttendanceRecordRow = {
  class_id: string;
  attendance_date: string;
  status: ParentAttendanceStatus;
};

type ClassRow = {
  id: string;
  name: string;
};

export type ParentAttendanceItem = {
  classId: string;
  className: string;
  attendanceDate: string;
  status: ParentAttendanceStatus;
};

export type ParentChildAttendanceData =
  | {
      status: "no-records";
    }
  | {
      status: "load-error";
    }
  | {
      status: "ready";
      items: ParentAttendanceItem[];
      recordedCount: number;
      presentCount: number;
      absentCount: number;
      excusedCount: number;
      lateCount: number;
      attendedCount: number;
      attendancePercentage: number;
    };

export async function getParentChildAttendanceData(
  user: AppUser,
  studentId: string,
): Promise<ParentChildAttendanceData> {
  const ownsStudent = await guardianOwnsStudent(
    user,
    studentId,
  );

  if (!ownsStudent) {
    return {
      status: "load-error",
    };
  }

  const attendanceResponse = await supabaseAdmin
    .from("attendance_records")
    .select("class_id, attendance_date, status")
    .eq("student_id", studentId)
    .order("attendance_date", { ascending: false })
    .limit(12);

  if (attendanceResponse.error) {
    console.error("[Veli çocuk yoklama özeti alınamadı]", {
      guardianId: user.guardianId,
      studentId,
      attendanceError: attendanceResponse.error,
    });

    return {
      status: "load-error",
    };
  }

  const rows =
    (attendanceResponse.data ?? []) as AttendanceRecordRow[];

  if (rows.length === 0) {
    return {
      status: "no-records",
    };
  }

  const classIds = Array.from(
    new Set(rows.map((row) => row.class_id)),
  );

  const classesResponse = await supabaseAdmin
    .from("classes")
    .select("id, name")
    .in("id", classIds);

  if (classesResponse.error) {
    console.error("[Veli yoklama sınıf bilgileri alınamadı]", {
      guardianId: user.guardianId,
      studentId,
      classesError: classesResponse.error,
    });

    return {
      status: "load-error",
    };
  }

  const classNameById = new Map(
    ((classesResponse.data ?? []) as ClassRow[]).map(
      (classRoom) => [
        classRoom.id,
        classRoom.name,
      ],
    ),
  );

  const items: ParentAttendanceItem[] = rows.map(
    (row) => ({
      classId: row.class_id,
      className:
        classNameById.get(row.class_id) ?? "—",
      attendanceDate: row.attendance_date,
      status: row.status,
    }),
  );

  const presentCount = rows.filter(
    (row) => row.status === "present",
  ).length;

  const absentCount = rows.filter(
    (row) => row.status === "absent",
  ).length;

  const excusedCount = rows.filter(
    (row) => row.status === "excused",
  ).length;

  const lateCount = rows.filter(
    (row) => row.status === "late",
  ).length;

  const attendedCount = presentCount + lateCount;
  const recordedCount = rows.length;

  return {
    status: "ready",
    items,
    recordedCount,
    presentCount,
    absentCount,
    excusedCount,
    lateCount,
    attendedCount,
    attendancePercentage:
      recordedCount > 0
        ? Math.round(
            (attendedCount / recordedCount) * 100,
          )
        : 0,
  };
}