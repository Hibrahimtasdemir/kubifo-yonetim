import "server-only";

import { supabaseAdmin } from "@/lib/supabase/admin";

export type AttentionReason =
  | "review_needed"
  | "absence"
  | "late";

export type AttentionStudent = {
  id: string;
  firstName: string;
  lastName: string;
  reasons: AttentionReason[];
};

export type ClassEducationHubSummary = {
  nextLesson: {
    date: string | null;
    weekNumber: number | null;
    theme: string | null;
  };
  curriculum: {
    currentWeekNumber: number | null;
    totalWeeks: number;
    completedWeeks: number;
    preparationStatus:
      | "not_started"
      | "in_progress"
      | "ready"
      | null;
  };
  pendingDiaryReviewCount: number | null;
  weeklyAssessment: {
    status: "ready" | "no_week" | "unavailable";
    weekId: string | null;
    weekNumber: number | null;
    studentCount: number;
    assessedCount: number;
    totalCount: number;
    completionPercentage: number;
  };
  attentionStudentCount: number;
  attentionStudents: AttentionStudent[];
};

function berlinToday() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Berlin",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

export async function getClassEducationHubSummary({
  classId,
  studentIds,
}: {
  classId: string;
  studentIds: string[];
}): Promise<ClassEducationHubSummary> {
  const empty: ClassEducationHubSummary = {
    nextLesson: {
      date: null,
      weekNumber: null,
      theme: null,
    },
    curriculum: {
      currentWeekNumber: null,
      totalWeeks: 0,
      completedWeeks: 0,
      preparationStatus: null,
    },
    pendingDiaryReviewCount: 0,
    weeklyAssessment: {
      status: "no_week",
      weekId: null,
      weekNumber: null,
      studentCount: 0,
      assessedCount: 0,
      totalCount: 0,
      completionPercentage: 0,
    },
    attentionStudentCount: 0,
    attentionStudents: [],
  };

  const assignmentResponse = await supabaseAdmin
    .from("class_curriculum_assignments")
    .select("id, curriculum_program_id")
    .eq("class_id", classId)
    .eq("is_active", true)
    .limit(1)
    .maybeSingle();

  if (assignmentResponse.error) {
    console.error(
      "[Eğitim merkezi müfredat ataması alınamadı]",
      {
        classId,
        message: assignmentResponse.error.message,
        code: assignmentResponse.error.code,
      },
    );
  }

  const assignment =
    assignmentResponse.data ?? null;

  let nextLesson = empty.nextLesson;
  let curriculum = empty.curriculum;
  let weeklyAssessment = empty.weeklyAssessment;

  if (assignment) {
    const [
      programResponse,
      weeksResponse,
      progressResponse,
      scheduleResponse,
      preparationResponse,
    ] = await Promise.all([
      supabaseAdmin
        .from("curriculum_programs")
        .select("total_weeks")
        .eq(
          "id",
          assignment.curriculum_program_id,
        )
        .maybeSingle(),

      supabaseAdmin
        .from("curriculum_weeks")
        .select(
          "id, week_number, main_theme",
        )
        .eq(
          "curriculum_program_id",
          assignment.curriculum_program_id,
        )
        .order("week_number"),

      supabaseAdmin
        .from(
          "class_curriculum_week_progress",
        )
        .select(
          "curriculum_week_id, is_completed",
        )
        .eq(
          "class_curriculum_assignment_id",
          assignment.id,
        ),

      supabaseAdmin
        .from(
          "class_curriculum_lesson_schedule",
        )
        .select(
          "curriculum_week_id, planned_date, schedule_status",
        )
        .eq(
          "class_curriculum_assignment_id",
          assignment.id,
        )
        .eq("schedule_status", "planned")
        .gte(
          "planned_date",
          berlinToday(),
        )
        .order("planned_date")
        .limit(1),

      supabaseAdmin
        .from(
          "class_curriculum_week_preparations",
        )
        .select(
          "curriculum_week_id, status",
        )
        .eq(
          "class_curriculum_assignment_id",
          assignment.id,
        ),
    ]);

    const weeks =
      weeksResponse.data ?? [];
    const progressRows =
      progressResponse.data ?? [];
    const preparationRows =
      preparationResponse.data ?? [];

    const completedWeekIds = new Set(
      progressRows
        .filter(
          (row) => row.is_completed,
        )
        .map(
          (row) =>
            row.curriculum_week_id,
        ),
    );

    const currentWeek =
      weeks.find(
        (week) =>
          !completedWeekIds.has(week.id),
      ) ?? null;

    const currentPreparation =
      currentWeek
        ? preparationRows.find(
            (row) =>
              row.curriculum_week_id ===
              currentWeek.id,
          ) ?? null
        : null;

    if (weeksResponse.error || progressResponse.error) {
      weeklyAssessment = {
        ...empty.weeklyAssessment,
        status: "unavailable",
      };
    } else if (currentWeek) {
      const activeStudentsResponse = studentIds.length
        ? await supabaseAdmin
            .from("students")
            .select("id")
            .in("id", [...new Set(studentIds)])
            .eq("is_active", true)
        : null;

      if (activeStudentsResponse?.error) {
        console.error("[Haftalik aktif ogrenciler alinamadi]", {
          classId,
          code: activeStudentsResponse.error.code,
        });
        weeklyAssessment = {
          ...empty.weeklyAssessment,
          status: "unavailable",
        };
      } else {
        const activeStudentIds = [
          ...new Set(
            (activeStudentsResponse?.data ?? []).map(
              (student) => student.id,
            ),
          ),
        ];
        const totalCount = activeStudentIds.length * 4;

        const assessmentResponse = activeStudentIds.length
          ? await supabaseAdmin
              .from("student_curriculum_assessments")
              .select("id", {
                count: "exact",
                head: true,
              })
              .eq("class_id", classId)
              .eq("class_curriculum_assignment_id", assignment.id)
              .eq("curriculum_week_id", currentWeek.id)
              .in("student_id", activeStudentIds)
          : null;

        if (
          assessmentResponse?.error ||
          (assessmentResponse &&
            assessmentResponse.count === null)
        ) {
          console.error("[Haftalik degerlendirmeler alinamadi]", {
            classId,
            code: assessmentResponse?.error?.code,
          });
          weeklyAssessment = {
            ...empty.weeklyAssessment,
            status: "unavailable",
          };
        } else {
          const assessedCount = assessmentResponse?.count ?? 0;

          weeklyAssessment = {
            status: "ready",
            weekId: currentWeek.id,
            weekNumber: currentWeek.week_number,
            studentCount: activeStudentIds.length,
            assessedCount,
            totalCount,
            completionPercentage:
              totalCount > 0
                ? Math.round((assessedCount / totalCount) * 100)
                : 0,
          };
        }
      }
    }

    curriculum = {
      currentWeekNumber:
        currentWeek?.week_number ?? null,
      totalWeeks:
        programResponse.data
          ?.total_weeks ??
        weeks.length,
      completedWeeks:
        completedWeekIds.size,
      preparationStatus:
        (currentPreparation?.status as
          | "not_started"
          | "in_progress"
          | "ready"
          | undefined) ?? null,
    };

    const schedule =
      scheduleResponse.data?.[0] ??
      null;

    if (schedule) {
      const lessonWeek =
        weeks.find(
          (week) =>
            week.id ===
            schedule.curriculum_week_id,
        ) ?? null;

      nextLesson = {
        date: schedule.planned_date,
        weekNumber:
          lessonWeek?.week_number ??
          null,
        theme:
          lessonWeek?.main_theme ??
          null,
      };
    }

    const curriculumErrors = [
      programResponse.error,
      weeksResponse.error,
      progressResponse.error,
      scheduleResponse.error,
      preparationResponse.error,
    ].filter(Boolean);

    if (
      curriculumErrors.length > 0
    ) {
      console.error(
        "[Eğitim merkezi özet verisi kısmen alınamadı]",
        {
          classId,
          errors:
            curriculumErrors.map(
              (error) => ({
                message:
                  error?.message,
                code: error?.code,
              }),
            ),
        },
      );
    }
  }

  let attentionStudents:
    AttentionStudent[] = [];

  if (studentIds.length > 0) {
    const thirtyDaysAgo =
      new Date();
    thirtyDaysAgo.setUTCDate(
      thirtyDaysAgo.getUTCDate() - 30,
    );

    const since =
      thirtyDaysAgo
        .toISOString()
        .slice(0, 10);

    const [
      studentsResponse,
      assessmentResponse,
      attendanceResponse,
    ] = await Promise.all([
      supabaseAdmin
        .from("students")
        .select(
          "id, first_name, last_name",
        )
        .in("id", studentIds),

      supabaseAdmin
        .from(
          "student_curriculum_assessments",
        )
        .select("student_id")
        .in("student_id", studentIds)
        .eq(
          "status",
          "review_needed",
        ),

      supabaseAdmin
        .from("attendance_records")
        .select(
          "student_id, status",
        )
        .in("student_id", studentIds)
        .gte(
          "attendance_date",
          since,
        )
        .in(
          "status",
          ["absent", "late"],
        ),
    ]);

    const reasonMap =
      new Map<
        string,
        Set<AttentionReason>
      >();

    for (
      const row of
      assessmentResponse.data ?? []
    ) {
      if (!row.student_id) {
        continue;
      }

      const reasons =
        reasonMap.get(
          row.student_id,
        ) ??
        new Set<AttentionReason>();

      reasons.add("review_needed");
      reasonMap.set(
        row.student_id,
        reasons,
      );
    }

    for (
      const row of
      attendanceResponse.data ?? []
    ) {
      if (!row.student_id) {
        continue;
      }

      const reasons =
        reasonMap.get(
          row.student_id,
        ) ??
        new Set<AttentionReason>();

      if (
        row.status === "absent"
      ) {
        reasons.add("absence");
      }

      if (row.status === "late") {
        reasons.add("late");
      }

      reasonMap.set(
        row.student_id,
        reasons,
      );
    }

    attentionStudents =
      (studentsResponse.data ?? [])
        .filter((student) =>
          reasonMap.has(student.id),
        )
        .map((student) => ({
          id: student.id,
          firstName:
            student.first_name,
          lastName:
            student.last_name,
          reasons: Array.from(
            reasonMap.get(
              student.id,
            ) ?? [],
          ),
        }))
        .sort((a, b) =>
          `${a.lastName} ${a.firstName}`.localeCompare(
            `${b.lastName} ${b.firstName}`,
            "tr-TR",
          ),
        );

    const studentErrors = [
      studentsResponse.error,
      assessmentResponse.error,
      attendanceResponse.error,
    ].filter(Boolean);

    if (
      studentErrors.length > 0
    ) {
      console.error(
        "[Eğitim merkezi öğrenci dikkat özeti alınamadı]",
        {
          classId,
          errors:
            studentErrors.map(
              (error) => ({
                message:
                  error?.message,
                code: error?.code,
              }),
            ),
        },
      );
    }
  }

  let pendingDiaryReviewCount: number | null = 0;

  if (studentIds.length > 0) {
    const yearsResponse = await supabaseAdmin
      .from("academic_years")
      .select("id")
      .eq("status", "active");

    if (yearsResponse.error) {
      console.error("[Bekleyen günlük dönemi alınamadı]", {
        classId,
        code: yearsResponse.error.code,
      });
      pendingDiaryReviewCount = null;
    } else {
      const activeYearIds = (yearsResponse.data ?? []).map(
        (year) => year.id,
      );

      if (activeYearIds.length > 0) {
        const pendingResponse = await supabaseAdmin
          .from("learning_diary_weeks")
          .select("id", { count: "exact", head: true })
          .in("student_id", [...new Set(studentIds)])
          .in("academic_year_id", activeYearIds)
          .eq("status", "parent_approved");

        if (
          pendingResponse.error ||
          pendingResponse.count === null
        ) {
          console.error("[Bekleyen günlük sayısı alınamadı]", {
            classId,
            code: pendingResponse.error?.code,
          });
          pendingDiaryReviewCount = null;
        } else {
          pendingDiaryReviewCount = pendingResponse.count;
        }
      }
    }
  }

  return {
    pendingDiaryReviewCount,
    weeklyAssessment,
    nextLesson,
    curriculum,
    attentionStudentCount:
      attentionStudents.length,
    attentionStudents,
  };
}