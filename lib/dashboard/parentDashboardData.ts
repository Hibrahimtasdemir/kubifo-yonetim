import "server-only";

import type { AppUser } from "@/lib/auth";
import { getGuardianStudentIds } from "@/lib/guardian/access";
import { supabaseAdmin } from "@/lib/supabase/admin";

type StudentRow = {
  id: string;
  first_name: string;
  last_name: string;
};

type EnrollmentRow = {
  student_id: string;
  class_id: string | null;
};

type ClassRoomRow = {
  id: string;
  name: string;
  academic_year: string;
  meeting_day: string;
  start_time: string;
  end_time: string;
  room: string | null;
};

export type ParentDashboardClassItem = {
  id: string;
  name: string;
  academicYear: string;
  meetingDay: string;
  startTime: string;
  endTime: string;
  room: string | null;
};

export type ParentDashboardChildItem = {
  id: string;
  firstName: string;
  lastName: string;
  classes: ParentDashboardClassItem[];
};

export type ParentDashboardData =
  | {
      status: "missing-guardian-link";
    }
  | {
      status: "no-children";
    }
  | {
      status: "load-error";
    }
  | {
      status: "ready";
      children: ParentDashboardChildItem[];
      activeClassCount: number;
    };

export async function getParentDashboardData(
  user: AppUser,
): Promise<ParentDashboardData> {
  if (user.role !== "guardian" || !user.guardianId) {
    return {
      status: "missing-guardian-link",
    };
  }

  const studentIds = await getGuardianStudentIds(user);

  if (studentIds.length === 0) {
    return {
      status: "no-children",
    };
  }

  const [studentsResponse, enrollmentsResponse] = await Promise.all([
    supabaseAdmin
      .from("students")
      .select("id, first_name, last_name")
      .in("id", studentIds)
      .eq("is_active", true)
      .order("first_name")
      .order("last_name"),
    supabaseAdmin
      .from("enrollments")
      .select("student_id, class_id")
      .in("student_id", studentIds)
      .eq("is_active", true),
  ]);

  if (studentsResponse.error || enrollmentsResponse.error) {
    console.error("[Veli dashboard çocuk verileri alınamadı]", {
      guardianId: user.guardianId,
      studentsError: studentsResponse.error,
      enrollmentsError: enrollmentsResponse.error,
    });

    return {
      status: "load-error",
    };
  }

  const students = (studentsResponse.data ?? []) as StudentRow[];

  if (students.length === 0) {
    return {
      status: "no-children",
    };
  }

  const activeStudentIds = new Set(
    students.map((student) => student.id),
  );

  const enrollments = (
    (enrollmentsResponse.data ?? []) as EnrollmentRow[]
  ).filter((row) => activeStudentIds.has(row.student_id));

  const classIds = Array.from(
    new Set(
      enrollments
        .map((row) => row.class_id)
        .filter((classId): classId is string => Boolean(classId)),
    ),
  );

  const classesResponse =
    classIds.length > 0
      ? await supabaseAdmin
          .from("classes")
          .select(
            "id, name, academic_year, meeting_day, start_time, end_time, room",
          )
          .in("id", classIds)
          .eq("is_active", true)
      : {
          data: [] as ClassRoomRow[],
          error: null,
        };

  if (classesResponse.error) {
    console.error("[Veli dashboard sınıf verileri alınamadı]", {
      guardianId: user.guardianId,
      classesError: classesResponse.error,
    });

    return {
      status: "load-error",
    };
  }

  const classRows =
    (classesResponse.data ?? []) as ClassRoomRow[];

  const classById = new Map(
    classRows.map((classRoom) => [
      classRoom.id,
      classRoom,
    ]),
  );

  const classIdsByStudentId = new Map<
    string,
    Set<string>
  >();

  enrollments.forEach((enrollment) => {
    if (!enrollment.class_id) {
      return;
    }

    const current =
      classIdsByStudentId.get(enrollment.student_id) ??
      new Set<string>();

    current.add(enrollment.class_id);
    classIdsByStudentId.set(enrollment.student_id, current);
  });

  const children: ParentDashboardChildItem[] = students.map(
    (student) => {
      const childClassIds = Array.from(
        classIdsByStudentId.get(student.id) ??
          new Set<string>(),
      );

      const childClasses = childClassIds
        .map((classId) => classById.get(classId))
        .filter(
          (classRoom): classRoom is ClassRoomRow =>
            Boolean(classRoom),
        )
        .map((classRoom) => ({
          id: classRoom.id,
          name: classRoom.name,
          academicYear: classRoom.academic_year,
          meetingDay: classRoom.meeting_day,
          startTime: classRoom.start_time,
          endTime: classRoom.end_time,
          room: classRoom.room,
        }));

      return {
        id: student.id,
        firstName: student.first_name,
        lastName: student.last_name,
        classes: childClasses,
      };
    },
  );

  return {
    status: "ready",
    children,
    activeClassCount: new Set(
      children.flatMap((child) =>
        child.classes.map((classRoom) => classRoom.id),
      ),
    ).size,
  };
}