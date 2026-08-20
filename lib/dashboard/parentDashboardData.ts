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

type CurriculumAssignmentRow = {
  id: string;
  class_id: string;
  curriculum_program_id: string;
};

type CurriculumProgramRow = {
  id: string;
  title: string;
  total_weeks: number;
};

type CurriculumWeekRow = {
  id: string;
  curriculum_program_id: string;
  week_number: number;
  main_theme: string;
};

type CurriculumProgressRow = {
  class_curriculum_assignment_id: string;
  curriculum_week_id: string;
  is_completed: boolean;
};

type CurriculumScheduleRow = {
  class_curriculum_assignment_id: string;
  curriculum_week_id: string;
  planned_date: string | null;
  schedule_status: "planned" | "cancelled" | "unscheduled";
};

export type ParentAttendanceStatus =
  | "present"
  | "absent"
  | "excused"
  | "late";

type AttendanceRecordRow = {
  student_id: string;
  class_id: string;
  attendance_date: string;
  status: ParentAttendanceStatus;
};

type MemorizationCatalogRow = {
  id: string;
};

type MemorizationProgressRow = {
  student_id: string;
  memorization_item_id: string;
  status: "learning" | "memorized";
};

type QuranStageRow = {
  id: string;
};

type QuranStageProgressRow = {
  student_id: string;
  quran_learning_stage_id: string;
  status: string;
};

export type ParentQuranReadingLevel =
  | "letter_by_letter"
  | "syllabic"
  | "slow_accurate"
  | "fluent"
  | "basic_tajweed"
  | "fluent_tajweed";

type QuranReadingProfileRow = {
  student_id: string;
  current_juz: number | null;
  current_page: number | null;
  current_surah: string | null;
  last_reading_date: string | null;
  reading_level: ParentQuranReadingLevel | null;
};

type TajweedTopicRow = {
  id: string;
};

type TajweedProgressRow = {
  student_id: string;
  tajweed_topic_id: string;
  status: "learning" | "completed";
};

export type ParentDashboardLessonSummary = {
  weekNumber: number;
  theme: string;
  plannedDate: string;
  isThisWeek: boolean;
};

export type ParentDashboardCurriculumSummary = {
  programTitle: string;
  completedCount: number;
  totalWeeks: number;
  progressPercentage: number;
  nextWeekNumber: number | null;
  nextWeekTheme: string | null;
  plannedLesson: ParentDashboardLessonSummary | null;
};

export type ParentDashboardAttendanceRecord = {
  classId: string;
  className: string;
  attendanceDate: string;
  status: ParentAttendanceStatus;
};

export type ParentDashboardAttendanceSummary = {
  totalRecords: number;
  presentCount: number;
  absentCount: number;
  excusedCount: number;
  lateCount: number;
  attendanceRate: number;
  latestRecord: ParentDashboardAttendanceRecord | null;
  recentRecords: ParentDashboardAttendanceRecord[];
};

export type ParentDashboardClassItem = {
  id: string;
  name: string;
  academicYear: string;
  meetingDay: string;
  startTime: string;
  endTime: string;
  room: string | null;
  curriculum: ParentDashboardCurriculumSummary | null;
};

export type ParentDashboardEducationProgress = {
  memorization: {
    memorizedCount: number;
    learningCount: number;
    totalCount: number;
  };
  quran: {
    completedStageCount: number;
    totalStageCount: number;
    currentJuz: number | null;
    currentPage: number | null;
    currentSurah: string | null;
    lastReadingDate: string | null;
    readingLevel: ParentQuranReadingLevel | null;
  };
  tajweed: {
    completedCount: number;
    learningCount: number;
    totalCount: number;
  };
};

export type ParentDashboardChildItem = {
  id: string;
  firstName: string;
  lastName: string;
  classes: ParentDashboardClassItem[];
  educationProgress: ParentDashboardEducationProgress | null;
  attendance: ParentDashboardAttendanceSummary | null;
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

function percentage(completed: number, total: number) {
  if (total <= 0) {
    return 0;
  }

  return Math.min(
    100,
    Math.max(0, Math.round((completed / total) * 100)),
  );
}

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

function getWeekRange(today: string) {
  const date = new Date(`${today}T12:00:00Z`);
  const dayOfWeek = date.getUTCDay();
  const daysSinceMonday = dayOfWeek === 0 ? 6 : dayOfWeek - 1;

  const start = new Date(date);
  start.setUTCDate(date.getUTCDate() - daysSinceMonday);

  const end = new Date(start);
  end.setUTCDate(start.getUTCDate() + 6);

  return {
    start: start.toISOString().slice(0, 10),
    end: end.toISOString().slice(0, 10),
  };
}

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

  const [
    classesResponse,
    curriculumAssignmentsResponse,
    memorizationCatalogResponse,
    memorizationProgressResponse,
    quranStagesResponse,
    quranStageProgressResponse,
    quranReadingProfilesResponse,
    tajweedTopicsResponse,
    tajweedProgressResponse,
    attendanceResponse,
  ] = await Promise.all([
    classIds.length > 0
      ? supabaseAdmin
          .from("classes")
          .select(
            "id, name, academic_year, meeting_day, start_time, end_time, room",
          )
          .in("id", classIds)
          .eq("is_active", true)
      : Promise.resolve({
          data: [] as ClassRoomRow[],
          error: null,
        }),
    classIds.length > 0
      ? supabaseAdmin
          .from("class_curriculum_assignments")
          .select("id, class_id, curriculum_program_id")
          .in("class_id", classIds)
          .eq("is_active", true)
      : Promise.resolve({
          data: [] as CurriculumAssignmentRow[],
          error: null,
        }),
    supabaseAdmin
      .from("memorization_catalog_items")
      .select("id")
      .eq("is_active", true),
    supabaseAdmin
      .from("student_memorization_progress")
      .select("student_id, memorization_item_id, status")
      .in("student_id", Array.from(activeStudentIds)),
    supabaseAdmin
      .from("quran_learning_stages")
      .select("id")
      .eq("is_active", true),
    supabaseAdmin
      .from("student_quran_stage_progress")
      .select("student_id, quran_learning_stage_id, status")
      .in("student_id", Array.from(activeStudentIds)),
    supabaseAdmin
      .from("student_quran_reading_profiles")
      .select(
        "student_id, current_juz, current_page, current_surah, last_reading_date, reading_level",
      )
      .in("student_id", Array.from(activeStudentIds)),
    supabaseAdmin
      .from("tajweed_topics")
      .select("id")
      .eq("is_active", true),
    supabaseAdmin
      .from("student_tajweed_progress")
      .select("student_id, tajweed_topic_id, status")
      .in("student_id", Array.from(activeStudentIds)),
    classIds.length > 0
      ? supabaseAdmin
          .from("attendance_records")
          .select("student_id, class_id, attendance_date, status")
          .in("student_id", Array.from(activeStudentIds))
          .in("class_id", classIds)
          .order("attendance_date", { ascending: false })
      : Promise.resolve({
          data: [] as AttendanceRecordRow[],
          error: null,
        }),
  ]);

  if (classesResponse.error) {
    console.error("[Veli dashboard sınıf verileri alınamadı]", {
      guardianId: user.guardianId,
      classesError: classesResponse.error,
    });

    return {
      status: "load-error",
    };
  }

  const educationProgressError =
    memorizationCatalogResponse.error ||
    memorizationProgressResponse.error ||
    quranStagesResponse.error ||
    quranStageProgressResponse.error ||
    quranReadingProfilesResponse.error ||
    tajweedTopicsResponse.error ||
    tajweedProgressResponse.error;

  if (educationProgressError) {
    console.error("[Veli dashboard eğitim özeti alınamadı]", {
      guardianId: user.guardianId,
      memorizationCatalogError: memorizationCatalogResponse.error,
      memorizationProgressError: memorizationProgressResponse.error,
      quranStagesError: quranStagesResponse.error,
      quranStageProgressError: quranStageProgressResponse.error,
      quranReadingProfilesError: quranReadingProfilesResponse.error,
      tajweedTopicsError: tajweedTopicsResponse.error,
      tajweedProgressError: tajweedProgressResponse.error,
    });
  }

  if (curriculumAssignmentsResponse.error) {
    console.error("[Veli dashboard müfredat atamaları alınamadı]", {
      guardianId: user.guardianId,
      curriculumAssignmentsError: curriculumAssignmentsResponse.error,
    });
  }

  if (attendanceResponse.error) {
    console.error("[Veli dashboard yoklama özeti alınamadı]", {
      guardianId: user.guardianId,
      attendanceError: attendanceResponse.error,
    });
  }

  const classRows =
    (classesResponse.data ?? []) as ClassRoomRow[];

  const curriculumAssignments =
    (curriculumAssignmentsResponse.data ??
      []) as CurriculumAssignmentRow[];

  const curriculumAssignmentIds = curriculumAssignments.map(
    (assignment) => assignment.id,
  );

  const curriculumProgramIds = Array.from(
    new Set(
      curriculumAssignments.map(
        (assignment) => assignment.curriculum_program_id,
      ),
    ),
  );

  const [
    curriculumProgramsResponse,
    curriculumWeeksResponse,
    curriculumProgressResponse,
    curriculumScheduleResponse,
  ] = await Promise.all([
    curriculumProgramIds.length > 0
      ? supabaseAdmin
          .from("curriculum_programs")
          .select("id, title, total_weeks")
          .in("id", curriculumProgramIds)
      : Promise.resolve({
          data: [] as CurriculumProgramRow[],
          error: null,
        }),
    curriculumProgramIds.length > 0
      ? supabaseAdmin
          .from("curriculum_weeks")
          .select("id, curriculum_program_id, week_number, main_theme")
          .in("curriculum_program_id", curriculumProgramIds)
          .order("week_number")
      : Promise.resolve({
          data: [] as CurriculumWeekRow[],
          error: null,
        }),
    curriculumAssignmentIds.length > 0
      ? supabaseAdmin
          .from("class_curriculum_week_progress")
          .select(
            "class_curriculum_assignment_id, curriculum_week_id, is_completed",
          )
          .in(
            "class_curriculum_assignment_id",
            curriculumAssignmentIds,
          )
      : Promise.resolve({
          data: [] as CurriculumProgressRow[],
          error: null,
        }),
    curriculumAssignmentIds.length > 0
      ? supabaseAdmin
          .from("class_curriculum_lesson_schedule")
          .select(
            "class_curriculum_assignment_id, curriculum_week_id, planned_date, schedule_status",
          )
          .in(
            "class_curriculum_assignment_id",
            curriculumAssignmentIds,
          )
      : Promise.resolve({
          data: [] as CurriculumScheduleRow[],
          error: null,
        }),
  ]);

  const curriculumDataError =
    curriculumAssignmentsResponse.error ||
    curriculumProgramsResponse.error ||
    curriculumWeeksResponse.error ||
    curriculumProgressResponse.error;

  if (curriculumDataError) {
    console.error("[Veli dashboard müfredat özeti alınamadı]", {
      guardianId: user.guardianId,
      curriculumAssignmentsError: curriculumAssignmentsResponse.error,
      curriculumProgramsError: curriculumProgramsResponse.error,
      curriculumWeeksError: curriculumWeeksResponse.error,
      curriculumProgressError: curriculumProgressResponse.error,
    });
  }

  if (curriculumScheduleResponse.error) {
    console.error("[Veli dashboard planlı ders özeti alınamadı]", {
      guardianId: user.guardianId,
      curriculumScheduleError: curriculumScheduleResponse.error,
    });
  }

  const classById = new Map(
    classRows.map((classRoom) => [
      classRoom.id,
      classRoom,
    ]),
  );

  const curriculumProgramById = new Map(
    (
      (curriculumProgramsResponse.data ??
        []) as CurriculumProgramRow[]
    ).map((program) => [program.id, program]),
  );

  const curriculumWeekById = new Map(
    (
      (curriculumWeeksResponse.data ??
        []) as CurriculumWeekRow[]
    ).map((week) => [week.id, week]),
  );

  const curriculumWeeksByProgramId = new Map<
    string,
    CurriculumWeekRow[]
  >();

  (
    (curriculumWeeksResponse.data ??
      []) as CurriculumWeekRow[]
  ).forEach((week) => {
    const current =
      curriculumWeeksByProgramId.get(
        week.curriculum_program_id,
      ) ?? [];

    current.push(week);

    curriculumWeeksByProgramId.set(
      week.curriculum_program_id,
      current,
    );
  });

  const completedWeekIdsByAssignmentId = new Map<
    string,
    Set<string>
  >();

  (
    (curriculumProgressResponse.data ??
      []) as CurriculumProgressRow[]
  ).forEach((row) => {
    if (!row.is_completed) {
      return;
    }

    const current =
      completedWeekIdsByAssignmentId.get(
        row.class_curriculum_assignment_id,
      ) ?? new Set<string>();

    current.add(row.curriculum_week_id);

    completedWeekIdsByAssignmentId.set(
      row.class_curriculum_assignment_id,
      current,
    );
  });

  const curriculumAssignmentByClassId = new Map(
    curriculumAssignments.map((assignment) => [
      assignment.class_id,
      assignment,
    ]),
  );

  const scheduleRowsByAssignmentId = new Map<
    string,
    CurriculumScheduleRow[]
  >();

  (
    (curriculumScheduleResponse.data ??
      []) as CurriculumScheduleRow[]
  ).forEach((row) => {
    const current =
      scheduleRowsByAssignmentId.get(
        row.class_curriculum_assignment_id,
      ) ?? [];

    current.push(row);
    scheduleRowsByAssignmentId.set(
      row.class_curriculum_assignment_id,
      current,
    );
  });

  const today = getTodayInBerlin();
  const weekRange = getWeekRange(today);

  const curriculumByClassId = new Map<
    string,
    ParentDashboardCurriculumSummary
  >();

  if (!curriculumDataError) {
    classRows.forEach((classRoom) => {
      const assignment =
        curriculumAssignmentByClassId.get(classRoom.id);

      if (!assignment) {
        return;
      }

      const program = curriculumProgramById.get(
        assignment.curriculum_program_id,
      );

      if (!program) {
        return;
      }

      const programWeeks = (
        curriculumWeeksByProgramId.get(program.id) ?? []
      ).sort((a, b) => a.week_number - b.week_number);

      const completedWeekIds =
        completedWeekIdsByAssignmentId.get(assignment.id) ??
        new Set<string>();

      const completedCount = programWeeks.filter((week) =>
        completedWeekIds.has(week.id),
      ).length;

      const nextWeek =
        programWeeks.find(
          (week) => !completedWeekIds.has(week.id),
        ) ?? null;

      const plannedScheduleRows = (
        scheduleRowsByAssignmentId.get(assignment.id) ?? []
      )
        .filter(
          (
            row,
          ): row is CurriculumScheduleRow & {
            planned_date: string;
          } =>
            row.schedule_status === "planned" &&
            Boolean(row.planned_date),
        )
        .sort((first, second) =>
          first.planned_date.localeCompare(second.planned_date),
        );

      const plannedSchedule =
        plannedScheduleRows.find(
          (row) =>
            row.planned_date >= weekRange.start &&
            row.planned_date <= weekRange.end,
        ) ??
        plannedScheduleRows.find(
          (row) => row.planned_date >= today,
        ) ??
        null;

      const plannedWeek = plannedSchedule
        ? curriculumWeekById.get(
            plannedSchedule.curriculum_week_id,
          )
        : null;

      curriculumByClassId.set(classRoom.id, {
        programTitle: program.title,
        completedCount,
        totalWeeks: program.total_weeks,
        progressPercentage: percentage(
          completedCount,
          program.total_weeks,
        ),
        nextWeekNumber: nextWeek?.week_number ?? null,
        nextWeekTheme: nextWeek?.main_theme ?? null,
        plannedLesson:
          plannedSchedule && plannedWeek
            ? {
                weekNumber: plannedWeek.week_number,
                theme: plannedWeek.main_theme,
                plannedDate: plannedSchedule.planned_date,
                isThisWeek:
                  plannedSchedule.planned_date >= weekRange.start &&
                  plannedSchedule.planned_date <= weekRange.end,
              }
            : null,
      });
    });
  }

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

    classIdsByStudentId.set(
      enrollment.student_id,
      current,
    );
  });

  const memorizationCatalog =
    (memorizationCatalogResponse.data ??
      []) as MemorizationCatalogRow[];

  const memorizationProgress =
    (memorizationProgressResponse.data ??
      []) as MemorizationProgressRow[];

  const quranStages =
    (quranStagesResponse.data ?? []) as QuranStageRow[];

  const quranStageProgress =
    (quranStageProgressResponse.data ??
      []) as QuranStageProgressRow[];

  const quranReadingProfiles =
    (quranReadingProfilesResponse.data ??
      []) as QuranReadingProfileRow[];

  const tajweedTopics =
    (tajweedTopicsResponse.data ?? []) as TajweedTopicRow[];

  const tajweedProgress =
    (tajweedProgressResponse.data ??
      []) as TajweedProgressRow[];

  const quranProfileByStudentId = new Map(
    quranReadingProfiles.map((profile) => [
      profile.student_id,
      profile,
    ]),
  );

  const attendanceRecords =
    (attendanceResponse.data ?? []) as AttendanceRecordRow[];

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
          curriculum:
            curriculumByClassId.get(classRoom.id) ?? null,
        }));

      let educationProgress: ParentDashboardEducationProgress | null =
        null;

      if (!educationProgressError) {
        const childMemorizationRows =
          memorizationProgress.filter(
            (row) => row.student_id === student.id,
          );

        const childQuranStageRows =
          quranStageProgress.filter(
            (row) => row.student_id === student.id,
          );

        const childTajweedRows =
          tajweedProgress.filter(
            (row) => row.student_id === student.id,
          );

        const readingProfile =
          quranProfileByStudentId.get(student.id);

        educationProgress = {
          memorization: {
            memorizedCount: childMemorizationRows.filter(
              (row) => row.status === "memorized",
            ).length,
            learningCount: childMemorizationRows.filter(
              (row) => row.status === "learning",
            ).length,
            totalCount: memorizationCatalog.length,
          },
          quran: {
            completedStageCount: childQuranStageRows.filter(
              (row) => row.status === "completed",
            ).length,
            totalStageCount: quranStages.length,
            currentJuz: readingProfile?.current_juz ?? null,
            currentPage: readingProfile?.current_page ?? null,
            currentSurah: readingProfile?.current_surah ?? null,
            lastReadingDate:
              readingProfile?.last_reading_date ?? null,
            readingLevel:
              readingProfile?.reading_level ?? null,
          },
          tajweed: {
            completedCount: childTajweedRows.filter(
              (row) => row.status === "completed",
            ).length,
            learningCount: childTajweedRows.filter(
              (row) => row.status === "learning",
            ).length,
            totalCount: tajweedTopics.length,
          },
        };
      }

      let attendance: ParentDashboardAttendanceSummary | null =
        null;

      if (!attendanceResponse.error) {
        const childAttendanceRows = attendanceRecords
          .filter((row) => row.student_id === student.id)
          .sort((first, second) =>
            second.attendance_date.localeCompare(
              first.attendance_date,
            ),
          );

        const presentCount = childAttendanceRows.filter(
          (row) => row.status === "present",
        ).length;
        const absentCount = childAttendanceRows.filter(
          (row) => row.status === "absent",
        ).length;
        const excusedCount = childAttendanceRows.filter(
          (row) => row.status === "excused",
        ).length;
        const lateCount = childAttendanceRows.filter(
          (row) => row.status === "late",
        ).length;
        const totalRecords = childAttendanceRows.length;

        const toParentRecord = (
          row: AttendanceRecordRow,
        ): ParentDashboardAttendanceRecord => ({
          classId: row.class_id,
          className:
            classById.get(row.class_id)?.name ?? "—",
          attendanceDate: row.attendance_date,
          status: row.status,
        });

        attendance = {
          totalRecords,
          presentCount,
          absentCount,
          excusedCount,
          lateCount,
          attendanceRate:
            totalRecords > 0
              ? percentage(
                  presentCount + lateCount,
                  totalRecords,
                )
              : 0,
          latestRecord:
            childAttendanceRows.length > 0
              ? toParentRecord(childAttendanceRows[0])
              : null,
          recentRecords: childAttendanceRows
            .slice(0, 8)
            .map(toParentRecord),
        };
      }

      return {
        id: student.id,
        firstName: student.first_name,
        lastName: student.last_name,
        classes: childClasses,
        educationProgress,
        attendance,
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