import "server-only";

import { supabaseAdmin } from "@/lib/supabase/admin";

export type PassportAttendanceStatus =
  | "present"
  | "absent"
  | "excused"
  | "late";

export type StudentDevelopmentPassportData = {
  student: {
    id: string;
    firstName: string;
    lastName: string;
    isActive: boolean;
    classId: string | null;
    className: string | null;
  };
  curriculum: {
    programTitle: string | null;
    completedWeeks: number;
    totalWeeks: number;
    progressPercentage: number;
    assessments: {
      achieved: number;
      developing: number;
      reviewNeeded: number;
      total: number;
    };
  };
  memorization: {
    memorized: number;
    learning: number;
    totalCatalog: number;
    progressPercentage: number;
  };
  quran: {
    completedStages: number;
    totalStages: number;
    progressPercentage: number;
    currentJuz: number | null;
    currentPage: number | null;
    currentSurah: string | null;
    lastReadingDate: string | null;
    readingLevel:
      | "letter_by_letter"
      | "syllabic"
      | "slow_accurate"
      | "fluent"
      | "basic_tajweed"
      | "fluent_tajweed"
      | null;
  };
  tajweed: {
    completed: number;
    learning: number;
    totalTopics: number;
    progressPercentage: number;
  };
  attendance: {
    total: number;
    present: number;
    absent: number;
    excused: number;
    late: number;
    attendanceRate: number;
    recent: Array<{
      date: string;
      status: PassportAttendanceStatus;
    }>;
  };
  nextTargets: {
    memorization: {
      titleTr: string;
      titleDe: string;
      state: "learning" | "next";
    } | null;
    quran: {
      titleTr: string;
      titleDe: string;
      state: "next";
    } | null;
    tajweed: {
      titleTr: string;
      titleDe: string;
      state: "learning" | "next";
    } | null;
  };
};

type StudentRow = {
  id: string;
  first_name: string;
  last_name: string;
  is_active: boolean;
};

type EnrollmentRow = {
  class_id: string | null;
  classes: {
    name: string;
  } | null;
};

type CurriculumAssignmentRow = {
  id: string;
  curriculum_program_id: string;
};

type CurriculumProgramRow = {
  title: string;
  total_weeks: number;
};

type CurriculumWeekProgressRow = {
  is_completed: boolean;
};

type AssessmentRow = {
  status: "developing" | "achieved" | "review_needed";
};

type MemorizationCatalogRow = {
  id: string;
  title_tr: string;
  title_de: string;
  sort_order: number;
};

type MemorizationProgressRow = {
  memorization_item_id: string;
  status: "learning" | "memorized";
};

type QuranStageRow = {
  id: string;
  title_tr: string;
  title_de: string;
  sort_order: number;
};

type QuranStageProgressRow = {
  quran_learning_stage_id: string;
  status: string;
};

type QuranReadingProfileRow = {
  current_juz: number | null;
  current_page: number | null;
  current_surah: string | null;
  last_reading_date: string | null;
  reading_level: StudentDevelopmentPassportData["quran"]["readingLevel"];
};

type TajweedTopicRow = {
  id: string;
  title_tr: string;
  title_de: string;
  sort_order: number;
};

type TajweedProgressRow = {
  tajweed_topic_id: string;
  status: "learning" | "completed";
};

type AttendanceRow = {
  attendance_date: string;
  status: PassportAttendanceStatus;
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

export async function getStudentDevelopmentPassport(
  studentId: string,
): Promise<StudentDevelopmentPassportData | null> {
  const [
    studentResponse,
    enrollmentResponse,
    assessmentsResponse,
    memorizationCatalogResponse,
    memorizationProgressResponse,
    quranStagesResponse,
    quranStageProgressResponse,
    quranReadingProfileResponse,
    tajweedTopicsResponse,
    tajweedProgressResponse,
    attendanceResponse,
  ] = await Promise.all([
    supabaseAdmin
      .from("students")
      .select("id, first_name, last_name, is_active")
      .eq("id", studentId)
      .maybeSingle(),

    supabaseAdmin
      .from("enrollments")
      .select("class_id, classes(name)")
      .eq("student_id", studentId)
      .eq("is_active", true)
      .order("start_date", { ascending: false })
      .limit(1)
      .maybeSingle(),

    supabaseAdmin
      .from("student_curriculum_assessments")
      .select("status")
      .eq("student_id", studentId),

    supabaseAdmin
      .from("memorization_catalog_items")
      .select("id, title_tr, title_de, sort_order")
      .eq("is_active", true)
      .order("sort_order"),

    supabaseAdmin
      .from("student_memorization_progress")
      .select("memorization_item_id, status")
      .eq("student_id", studentId),

    supabaseAdmin
      .from("quran_learning_stages")
      .select("id, title_tr, title_de, sort_order")
      .eq("is_active", true)
      .order("sort_order"),

    supabaseAdmin
      .from("student_quran_stage_progress")
      .select("quran_learning_stage_id, status")
      .eq("student_id", studentId),

    supabaseAdmin
      .from("student_quran_reading_profiles")
      .select(
        "current_juz, current_page, current_surah, last_reading_date, reading_level",
      )
      .eq("student_id", studentId)
      .maybeSingle(),

    supabaseAdmin
      .from("tajweed_topics")
      .select("id, title_tr, title_de, sort_order")
      .eq("is_active", true)
      .order("sort_order"),

    supabaseAdmin
      .from("student_tajweed_progress")
      .select("tajweed_topic_id, status")
      .eq("student_id", studentId),

    supabaseAdmin
      .from("attendance_records")
      .select("attendance_date, status")
      .eq("student_id", studentId)
      .order("attendance_date", { ascending: false })
      .limit(12),
  ]);

  if (studentResponse.error || !studentResponse.data) {
    if (studentResponse.error) {
      console.error("[Gelişim pasaportu öğrenci verisi alınamadı]", {
        studentId,
        message: studentResponse.error.message,
        code: studentResponse.error.code,
      });
    }

    return null;
  }

  const optionalErrors = [
    enrollmentResponse.error,
    assessmentsResponse.error,
    memorizationCatalogResponse.error,
    memorizationProgressResponse.error,
    quranStagesResponse.error,
    quranStageProgressResponse.error,
    quranReadingProfileResponse.error,
    tajweedTopicsResponse.error,
    tajweedProgressResponse.error,
    attendanceResponse.error,
  ].filter(Boolean);

  if (optionalErrors.length > 0) {
    console.error("[Gelişim pasaportu bazı verileri alınamadı]", {
      studentId,
      errors: optionalErrors.map((error) => ({
        message: error?.message,
        code: error?.code,
      })),
    });
  }

  const student = studentResponse.data as StudentRow;
  const enrollment =
    enrollmentResponse.data as unknown as EnrollmentRow | null;

  const classId = enrollment?.class_id ?? null;

  let curriculumAssignment: CurriculumAssignmentRow | null = null;
  let curriculumProgram: CurriculumProgramRow | null = null;
  let curriculumWeekProgress: CurriculumWeekProgressRow[] = [];

  if (classId) {
    const assignmentResponse = await supabaseAdmin
      .from("class_curriculum_assignments")
      .select("id, curriculum_program_id")
      .eq("class_id", classId)
      .eq("is_active", true)
      .limit(1)
      .maybeSingle();

    if (assignmentResponse.error) {
      console.error("[Gelişim pasaportu müfredat ataması alınamadı]", {
        studentId,
        classId,
        message: assignmentResponse.error.message,
        code: assignmentResponse.error.code,
      });
    } else if (assignmentResponse.data) {
      curriculumAssignment =
        assignmentResponse.data as CurriculumAssignmentRow;

      const [programResponse, weekProgressResponse] = await Promise.all([
        supabaseAdmin
          .from("curriculum_programs")
          .select("title, total_weeks")
          .eq(
            "id",
            curriculumAssignment.curriculum_program_id,
          )
          .maybeSingle(),
        supabaseAdmin
          .from("class_curriculum_week_progress")
          .select("is_completed")
          .eq(
            "class_curriculum_assignment_id",
            curriculumAssignment.id,
          ),
      ]);

      if (!programResponse.error && programResponse.data) {
        curriculumProgram =
          programResponse.data as CurriculumProgramRow;
      }

      if (!weekProgressResponse.error) {
        curriculumWeekProgress =
          (weekProgressResponse.data ?? []) as CurriculumWeekProgressRow[];
      }
    }
  }

  const assessments =
    (assessmentsResponse.data ?? []) as AssessmentRow[];

  const achieved = assessments.filter(
    (row) => row.status === "achieved",
  ).length;
  const developing = assessments.filter(
    (row) => row.status === "developing",
  ).length;
  const reviewNeeded = assessments.filter(
    (row) => row.status === "review_needed",
  ).length;

  const memorizationCatalog =
    (memorizationCatalogResponse.data ?? []) as MemorizationCatalogRow[];
  const memorizationProgress =
    (memorizationProgressResponse.data ?? []) as MemorizationProgressRow[];
  const memorized = memorizationProgress.filter(
    (row) => row.status === "memorized",
  ).length;
  const memorizationLearning = memorizationProgress.filter(
    (row) => row.status === "learning",
  ).length;
  const totalMemorizationCatalog = memorizationCatalog.length;

  const quranStages =
    (quranStagesResponse.data ?? []) as QuranStageRow[];
  const quranStageProgress =
    (quranStageProgressResponse.data ?? []) as QuranStageProgressRow[];
  const completedStages = quranStageProgress.filter(
    (row) => row.status === "completed",
  ).length;
  const totalQuranStages = quranStages.length;

  const readingProfile =
    quranReadingProfileResponse.data as QuranReadingProfileRow | null;

  const tajweedTopics =
    (tajweedTopicsResponse.data ?? []) as TajweedTopicRow[];
  const tajweedProgress =
    (tajweedProgressResponse.data ?? []) as TajweedProgressRow[];
  const completedTajweed = tajweedProgress.filter(
    (row) => row.status === "completed",
  ).length;
  const learningTajweed = tajweedProgress.filter(
    (row) => row.status === "learning",
  ).length;
  const totalTajweedTopics = tajweedTopics.length;

  const memorizationProgressById = new Map(
    memorizationProgress.map((row) => [
      row.memorization_item_id,
      row.status,
    ]),
  );

  const activeMemorizationItem = memorizationCatalog.find(
    (item) => memorizationProgressById.get(item.id) === "learning",
  );

  const nextMemorizationItem =
    activeMemorizationItem ??
    memorizationCatalog.find(
      (item) => memorizationProgressById.get(item.id) !== "memorized",
    ) ??
    null;

  const quranStageProgressById = new Map(
    quranStageProgress.map((row) => [
      row.quran_learning_stage_id,
      row.status,
    ]),
  );

  const nextQuranStage =
    quranStages.find(
      (stage) => quranStageProgressById.get(stage.id) !== "completed",
    ) ?? null;

  const tajweedProgressById = new Map(
    tajweedProgress.map((row) => [
      row.tajweed_topic_id,
      row.status,
    ]),
  );

  const activeTajweedTopic = tajweedTopics.find(
    (topic) => tajweedProgressById.get(topic.id) === "learning",
  );

  const nextTajweedTopic =
    activeTajweedTopic ??
    tajweedTopics.find(
      (topic) => tajweedProgressById.get(topic.id) !== "completed",
    ) ??
    null;

  const attendance =
    (attendanceResponse.data ?? []) as AttendanceRow[];

  const present = attendance.filter(
    (row) => row.status === "present",
  ).length;
  const absent = attendance.filter(
    (row) => row.status === "absent",
  ).length;
  const excused = attendance.filter(
    (row) => row.status === "excused",
  ).length;
  const late = attendance.filter(
    (row) => row.status === "late",
  ).length;

  const attended = present + late;

  const completedWeeks = curriculumWeekProgress.filter(
    (row) => row.is_completed,
  ).length;
  const totalWeeks = curriculumProgram?.total_weeks ?? 0;

  return {
    student: {
      id: student.id,
      firstName: student.first_name,
      lastName: student.last_name,
      isActive: student.is_active,
      classId,
      className: enrollment?.classes?.name ?? null,
    },
    curriculum: {
      programTitle: curriculumProgram?.title ?? null,
      completedWeeks,
      totalWeeks,
      progressPercentage: percentage(completedWeeks, totalWeeks),
      assessments: {
        achieved,
        developing,
        reviewNeeded,
        total: assessments.length,
      },
    },
    memorization: {
      memorized,
      learning: memorizationLearning,
      totalCatalog: totalMemorizationCatalog,
      progressPercentage: percentage(
        memorized,
        totalMemorizationCatalog,
      ),
    },
    quran: {
      completedStages,
      totalStages: totalQuranStages,
      progressPercentage: percentage(
        completedStages,
        totalQuranStages,
      ),
      currentJuz: readingProfile?.current_juz ?? null,
      currentPage: readingProfile?.current_page ?? null,
      currentSurah: readingProfile?.current_surah ?? null,
      lastReadingDate: readingProfile?.last_reading_date ?? null,
      readingLevel: readingProfile?.reading_level ?? null,
    },
    tajweed: {
      completed: completedTajweed,
      learning: learningTajweed,
      totalTopics: totalTajweedTopics,
      progressPercentage: percentage(
        completedTajweed,
        totalTajweedTopics,
      ),
    },
    attendance: {
      total: attendance.length,
      present,
      absent,
      excused,
      late,
      attendanceRate: percentage(attended, attendance.length),
      recent: attendance.map((row) => ({
        date: row.attendance_date,
        status: row.status,
      })),
    },
    nextTargets: {
      memorization: nextMemorizationItem
        ? {
            titleTr: nextMemorizationItem.title_tr,
            titleDe: nextMemorizationItem.title_de,
            state: activeMemorizationItem ? "learning" : "next",
          }
        : null,
      quran: nextQuranStage
        ? {
            titleTr: nextQuranStage.title_tr,
            titleDe: nextQuranStage.title_de,
            state: "next",
          }
        : null,
      tajweed: nextTajweedTopic
        ? {
            titleTr: nextTajweedTopic.title_tr,
            titleDe: nextTajweedTopic.title_de,
            state: activeTajweedTopic ? "learning" : "next",
          }
        : null,
    },
  };
}