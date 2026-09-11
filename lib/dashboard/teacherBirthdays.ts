import "server-only";

import type { AppUser } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";

const UPCOMING_BIRTHDAY_DAYS = 30;
const DAY_IN_MS = 86_400_000;

export type TeacherBirthdayItem = {
  studentId: string;
  firstName: string;
  lastName: string;
  classNames: string[];
  nextBirthdayDate: string;
  daysUntil: number;
};

export type TeacherBirthdaySummary = {
  items: TeacherBirthdayItem[];
  hasError: boolean;
};

type TeacherAssignmentRow = {
  class_id: string;
};

type ClassRow = {
  id: string;
  name: string;
};

type EnrollmentRow = {
  class_id: string | null;
  student_id: string;
};

type StudentRow = {
  id: string;
  first_name: string;
  last_name: string;
  birth_date: string | null;
};

function getTodayInBerlin() {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Berlin",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());

  const year = parts.find((part) => part.type === "year")?.value;
  const month = parts.find((part) => part.type === "month")?.value;
  const day = parts.find((part) => part.type === "day")?.value;

  return `${year}-${month}-${day}`;
}

function buildBirthdayDate(year: number, month: number, day: number) {
  const lastDayOfMonth = new Date(
    Date.UTC(year, month, 0, 12),
  ).getUTCDate();
  const normalizedDay = Math.min(day, lastDayOfMonth);

  return new Date(
    Date.UTC(year, month - 1, normalizedDay, 12),
  );
}

function getUpcomingBirthday(
  birthDate: string,
  todayValue: string,
) {
  const birthDateMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(
    birthDate,
  );

  if (!birthDateMatch) {
    return null;
  }

  const month = Number(birthDateMatch[2]);
  const day = Number(birthDateMatch[3]);

  if (
    !Number.isInteger(month) ||
    !Number.isInteger(day) ||
    month < 1 ||
    month > 12 ||
    day < 1 ||
    day > 31
  ) {
    return null;
  }

  const today = new Date(`${todayValue}T12:00:00Z`);
  const currentYear = today.getUTCFullYear();
  let nextBirthday = buildBirthdayDate(currentYear, month, day);

  if (nextBirthday.getTime() < today.getTime()) {
    nextBirthday = buildBirthdayDate(currentYear + 1, month, day);
  }

  const daysUntil = Math.round(
    (nextBirthday.getTime() - today.getTime()) / DAY_IN_MS,
  );

  if (daysUntil < 0 || daysUntil > UPCOMING_BIRTHDAY_DAYS) {
    return null;
  }

  return {
    nextBirthdayDate: nextBirthday.toISOString().slice(0, 10),
    daysUntil,
  };
}

export async function getTeacherBirthdaySummary({
  currentUser,
}: {
  currentUser: AppUser;
}): Promise<TeacherBirthdaySummary> {
  if (!currentUser.teacherId) {
    return {
      items: [],
      hasError: false,
    };
  }

  const assignmentsResponse = await supabaseAdmin
    .from("class_teacher_assignments")
    .select("class_id")
    .eq("teacher_id", currentUser.teacherId)
    .eq("is_active", true);

  if (assignmentsResponse.error) {
    console.error("[Teacher birthdays assignments error]", {
      assignmentsError: assignmentsResponse.error,
    });

    return {
      items: [],
      hasError: true,
    };
  }

  const assignedClassIds = Array.from(
    new Set(
      ((assignmentsResponse.data ?? []) as TeacherAssignmentRow[]).map(
        (assignment) => assignment.class_id,
      ),
    ),
  );

  if (assignedClassIds.length === 0) {
    return {
      items: [],
      hasError: false,
    };
  }

  const classesResponse = await supabaseAdmin
    .from("classes")
    .select("id, name")
    .in("id", assignedClassIds)
    .eq("is_active", true)
    .order("name");

  if (classesResponse.error) {
    console.error("[Teacher birthdays classes error]", {
      classesError: classesResponse.error,
    });

    return {
      items: [],
      hasError: true,
    };
  }

  const classes = (classesResponse.data ?? []) as ClassRow[];
  const activeClassIds = classes.map((classRoom) => classRoom.id);

  if (activeClassIds.length === 0) {
    return {
      items: [],
      hasError: false,
    };
  }

  const enrollmentsResponse = await supabaseAdmin
    .from("enrollments")
    .select("class_id, student_id")
    .in("class_id", activeClassIds)
    .eq("is_active", true);

  if (enrollmentsResponse.error) {
    console.error("[Teacher birthdays enrollments error]", {
      enrollmentsError: enrollmentsResponse.error,
    });

    return {
      items: [],
      hasError: true,
    };
  }

  const enrollments =
    (enrollmentsResponse.data ?? []) as EnrollmentRow[];
  const studentIds = Array.from(
    new Set(enrollments.map((enrollment) => enrollment.student_id)),
  );

  if (studentIds.length === 0) {
    return {
      items: [],
      hasError: false,
    };
  }

  const studentsResponse = await supabaseAdmin
    .from("students")
    .select("id, first_name, last_name, birth_date")
    .in("id", studentIds)
    .eq("is_active", true);

  if (studentsResponse.error) {
    console.error("[Teacher birthdays students error]", {
      studentsError: studentsResponse.error,
    });

    return {
      items: [],
      hasError: true,
    };
  }

  const classNameById = new Map(
    classes.map((classRoom) => [classRoom.id, classRoom.name]),
  );
  const classNamesByStudentId = new Map<string, Set<string>>();

  enrollments.forEach((enrollment) => {
    if (!enrollment.class_id) {
      return;
    }

    const className = classNameById.get(enrollment.class_id);

    if (!className) {
      return;
    }

    const classNames =
      classNamesByStudentId.get(enrollment.student_id) ??
      new Set<string>();

    classNames.add(className);
    classNamesByStudentId.set(enrollment.student_id, classNames);
  });

  const today = getTodayInBerlin();
  const items = ((studentsResponse.data ?? []) as StudentRow[])
    .flatMap((student) => {
      if (!student.birth_date) {
        return [];
      }

      const upcomingBirthday = getUpcomingBirthday(
        student.birth_date,
        today,
      );

      if (!upcomingBirthday) {
        return [];
      }

      return [
        {
          studentId: student.id,
          firstName: student.first_name,
          lastName: student.last_name,
          classNames: Array.from(
            classNamesByStudentId.get(student.id) ?? [],
          ).sort((first, second) =>
            first.localeCompare(second, "tr-TR"),
          ),
          nextBirthdayDate: upcomingBirthday.nextBirthdayDate,
          daysUntil: upcomingBirthday.daysUntil,
        },
      ];
    })
    .sort(
      (first, second) =>
        first.daysUntil - second.daysUntil ||
        `${first.lastName} ${first.firstName}`.localeCompare(
          `${second.lastName} ${second.firstName}`,
          "tr-TR",
        ),
    );

  return {
    items,
    hasError: false,
  };
}
