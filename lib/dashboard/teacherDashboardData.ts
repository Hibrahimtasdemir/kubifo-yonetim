import "server-only";

import type { AppUser } from "@/lib/auth";
import {
  getLatestLessonDate,
  shiftIsoDate,
} from "@/lib/calendar/lesson-days";
import { getLessonBlockingBreaks } from "@/lib/calendar/school-breaks";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { getTeacherDashboardAnnouncementSummary } from "@/lib/dashboard/teacherAnnouncements";
import { getPendingDiaryReviewCount } from "@/lib/dashboard/teacher-diaries";
import { calculateTeacherWeeklyAssessmentSummary } from "@/lib/dashboard/teacher-weekly-assessment-summary";

export type TeacherDashboardLocale = "tr" | "de";

// Kaçırılan yoklama, dersten sonraki bir hafta boyunca hatırlatılır.
const ATTENDANCE_LOOKBACK_DAYS = 7;

export type TeacherDashboardWorkspaceItem = {
  classId: string;
  className: string;
  academicYear: string;
  meetingDay: string;
  startTime: string;
  endTime: string;
  studentCount: number;
  programTitle: string | null;
  curriculumState: "missing" | "active" | "completed";
  preparationStatus: "missing" | "draft" | "completed" | "not-applicable";
  focusWeekId: string | null;
  focusWeekNumber: number | null;
  focusWeekTheme: string | null;
  lessonDate: string | null;
  isThisWeek: boolean;
  completedCount: number;
  totalWeeks: number;
  progressPercentage: number;
  assessmentWeekId: string | null;
  assessmentWeekNumber: number | null;
  pendingAssessmentCount: number;
  reviewNeededCount: number;
  memorizationLearningCount: number;
  quranOverdueCount: number;
  attendanceDate: string | null;
  attendanceState:
    | "complete"
    | "pending"
    | "no-students"
    | "no-lesson";
  attendanceRecordedCount: number;
  attendanceExpectedCount: number;
  attentionCount: number;
};

export type TeacherDashboardAttentionItem = {
  id: string;
  kind:
    | "announcement"
    | "attendance"
    | "assessment"
    | "review"
    | "diary"
    | "quran";
  title: string;
  description: string;
  href: string;
  count: number;
  severity: "info" | "warning" | "danger";
  className?: string | null;
};

type ClassRoom = {
  id: string;
  name: string;
  academic_year: string;
  meeting_day: string;
  start_time: string;
  end_time: string;
};

type EnrollmentRow = {
  class_id: string | null;
  student_id: string;
};

type StudentRow = {
  id: string;
};

type AttendanceRecord = {
  class_id: string;
  student_id: string;
  attendance_date: string;
};

type TeacherAssignmentRow = {
  class_id: string;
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
type CurriculumPreparationRow = {
  class_curriculum_assignment_id: string;
  curriculum_week_id: string;
  status: "draft" | "completed";
};

type CurriculumAssessmentRow = {
  student_id: string;
  class_curriculum_assignment_id: string;
  curriculum_week_id: string;
  subject_area: "itikat" | "siyer" | "ahlak" | "ibadet";
  status: "developing" | "achieved" | "review_needed";
};

type MemorizationProgressRow = {
  student_id: string;
};

type QuranReadingProfileRow = {
  student_id: string;
  quran_started_at: string | null;
  last_reading_date: string | null;
};

type ReadyTeacherDashboardData = {
  status: "ready";
  attendanceDate: string;
  databaseError: boolean;
  classCount: number;
  studentCount: number;
  completedAttendanceCount: number;
  dueAttendanceCount: number;
  announcementSummary: Awaited<
    ReturnType<typeof getTeacherDashboardAnnouncementSummary>
  >;
  workspaceItems: TeacherDashboardWorkspaceItem[];
  attentionItems: TeacherDashboardAttentionItem[];
  followUpCount: number;
};

export type TeacherDashboardData =
  | {
      status: "missing-profile";
    }
  | {
      status: "no-assignment";
    }
  | {
      status: "no-active-classes";
    }
  | {
      status: "load-error";
    }
  | ReadyTeacherDashboardData;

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

function getAttendanceState(
  row:
    | {
        attendanceDate: string | null;
        expectedCount: number;
        isComplete: boolean;
      }
    | undefined,
) {
  if (!row || row.expectedCount === 0) return "no-students" as const;
  if (!row.attendanceDate) return "no-lesson" as const;

  return row.isComplete ? ("complete" as const) : ("pending" as const);
}

function formatLessonDate(
  value: string,
  locale: TeacherDashboardLocale,
) {
  return new Intl.DateTimeFormat(locale === "de" ? "de-DE" : "tr-TR", {
    day: "numeric",
    month: "long",
    timeZone: "Europe/Berlin",
  }).format(new Date(`${value}T12:00:00Z`));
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

function getDateDaysAgo(today: string, days: number) {
  const date = new Date(`${today}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() - days);
  return date.toISOString().slice(0, 10);
}

function fillAttentionText(
  template: string,
  values: Record<string, string | number>,
) {
  return Object.entries(values).reduce(
    (result, [key, value]) =>
      result.replace(`{${key}}`, String(value)),
    template,
  );
}

function getAttentionCopy(locale: TeacherDashboardLocale) {
  return locale === "de"
    ? {
        announcementTitle: "Ungelesene Mitteilungen",
        announcementDescription:
          "{count} Mitteilungen warten darauf, gelesen zu werden.",
        attendanceTitle: "Anwesenheit noch offen",
        attendanceDescription:
          "Unterricht am {date}: {recorded} von {expected} Schülern wurden erfasst.",
        assessmentTitle: "Schülerbewertungen offen",
        assessmentDescription:
          "Unterrichtswoche {week}: {count} Schüler müssen noch bewertet werden.",
        reviewTitle: "Wiederholung erforderlich",
        reviewDescription:
          "{count} Schüler benötigen laut Bewertung eine Wiederholung.",
        diaryTitle: "Lerntagebücher warten auf Bewertung",
        diaryDescription:
          "{count} von Eltern freigegebene Lerntagebücher sind noch offen.",
        quranTitle: "Koran-Kontrolle überfällig",
        quranDescription:
          "{count} Schüler wurden seit mindestens 30 Tagen nicht kontrolliert.",
      }
    : {
        announcementTitle: "Okunmamış duyurular",
        announcementDescription:
          "{count} duyuru okunmayı bekliyor.",
        attendanceTitle: "Yoklama henüz tamamlanmadı",
        attendanceDescription:
          "{date} dersi: {expected} öğrenciden {recorded} öğrencinin yoklaması kaydedildi.",
        assessmentTitle: "Öğrenci değerlendirmeleri bekliyor",
        assessmentDescription:
          "{week}. hafta dersi için {count} öğrencinin değerlendirmesi henüz tamamlanmadı.",
        reviewTitle: "Tekrar gereken öğrenciler var",
        reviewDescription:
          "Değerlendirmeye göre {count} öğrenci tekrar çalışması gerektiriyor.",
        diaryTitle: "Öğrenme günlükleri değerlendirme bekliyor",
        diaryDescription:
          "Velinin onayladığı {count} günlük henüz değerlendirilmedi.",
        quranTitle: "Kur’an kontrolü gecikmiş",
        quranDescription:
          "{count} öğrenci en az 30 gündür Kur’an kontrolünden geçmedi.",
      };
}

export async function getTeacherDashboardData({
  currentUser,
  locale,
}: {
  currentUser: AppUser;
  locale: TeacherDashboardLocale;
}): Promise<TeacherDashboardData> {
  if (!currentUser.teacherId) {
    return {
      status: "missing-profile",
    };
  }

  const assignmentsResponse = await supabaseAdmin
    .from("class_teacher_assignments")
    .select("class_id")
    .eq("teacher_id", currentUser.teacherId)
    .eq("is_active", true);

  if (assignmentsResponse.error) {
    console.error("[Teacher dashboard assignments error]", {
      assignmentsError: assignmentsResponse.error,
    });

    return {
      status: "load-error",
    };
  }

  const assignments =
    (assignmentsResponse.data ?? []) as TeacherAssignmentRow[];
  const assignedClassIds = Array.from(
    new Set(assignments.map((assignment) => assignment.class_id)),
  );

  if (assignedClassIds.length === 0) {
    return {
      status: "no-assignment",
    };
  }

  const today = getTodayInBerlin();
  const attendanceRangeStart = shiftIsoDate(
    today,
    1 - ATTENDANCE_LOOKBACK_DAYS,
  );
  const weekRange = getWeekRange(today);

  const [
    classesResponse,
    enrollmentsResponse,
    attendanceResponse,
    curriculumAssignmentsResponse,
    schoolBreaks,
  ] = await Promise.all([
    supabaseAdmin
      .from("classes")
      .select(
        "id, name, academic_year, meeting_day, start_time, end_time",
      )
      .in("id", assignedClassIds)
      .eq("is_active", true)
      .order("name"),
    supabaseAdmin
      .from("enrollments")
      .select("class_id, student_id")
      .in("class_id", assignedClassIds)
      .eq("is_active", true),
    supabaseAdmin
      .from("attendance_records")
      .select("class_id, student_id, attendance_date")
      .in("class_id", assignedClassIds)
      .gte("attendance_date", attendanceRangeStart)
      .lte("attendance_date", today),
    supabaseAdmin
      .from("class_curriculum_assignments")
      .select("id, class_id, curriculum_program_id")
      .in("class_id", assignedClassIds)
      .eq("is_active", true),
    getLessonBlockingBreaks(attendanceRangeStart, today),
  ]);

  const curriculumAssignments =
    (curriculumAssignmentsResponse.data ?? []) as CurriculumAssignmentRow[];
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
    curriculumPreparationsResponse,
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
          .select(
            "id, curriculum_program_id, week_number, main_theme",
          )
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
    curriculumAssignmentIds.length > 0
      ? supabaseAdmin
          .from("class_curriculum_week_preparations")
          .select(
            "class_curriculum_assignment_id, curriculum_week_id, status",
          )
          .in(
            "class_curriculum_assignment_id",
            curriculumAssignmentIds,
          )
      : Promise.resolve({
          data: [] as CurriculumPreparationRow[],
          error: null,
        }),
  ]);

  const enrollments =
    (enrollmentsResponse.data ?? []) as EnrollmentRow[];
  const studentIds = Array.from(
    new Set(enrollments.map((enrollment) => enrollment.student_id)),
  );

  const studentsResponse =
    studentIds.length > 0
      ? await supabaseAdmin
          .from("students")
          .select("id")
          .in("id", studentIds)
          .eq("is_active", true)
      : { data: [] as StudentRow[], error: null };

  const classes = (classesResponse.data ?? []) as ClassRoom[];

  if (classesResponse.error && classes.length === 0) {
    console.error("[Teacher dashboard classes error]", {
      classesError: classesResponse.error,
    });

    return {
      status: "load-error",
    };
  }

  if (classes.length === 0) {
    return {
      status: "no-active-classes",
    };
  }

  const students = (studentsResponse.data ?? []) as StudentRow[];
  const attendanceRecords =
    (attendanceResponse.data ?? []) as AttendanceRecord[];

  const activeStudentIds = new Set(
    students.map((student) => student.id),
  );
  const studentIdsByClassId = new Map<string, Set<string>>();

  enrollments.forEach((enrollment) => {
    if (
      !enrollment.class_id ||
      !activeStudentIds.has(enrollment.student_id)
    ) {
      return;
    }

    const currentIds =
      studentIdsByClassId.get(enrollment.class_id) ??
      new Set<string>();

    currentIds.add(enrollment.student_id);
    studentIdsByClassId.set(enrollment.class_id, currentIds);
  });

  const validAttendanceRecords = attendanceRecords.filter(
    (record) =>
      activeStudentIds.has(record.student_id) &&
      assignedClassIds.includes(record.class_id),
  );

  const classAttendanceRows = classes.map((classRoom) => {
    const expectedStudentIds =
      studentIdsByClassId.get(classRoom.id) ??
      new Set<string>();
    const attendanceDate = getLatestLessonDate({
      meetingDay: classRoom.meeting_day,
      today,
      schoolBreaks,
      lookbackDays: ATTENDANCE_LOOKBACK_DAYS,
    });
    const classRecords = validAttendanceRecords.filter(
      (record) =>
        record.class_id === classRoom.id &&
        record.attendance_date === attendanceDate &&
        expectedStudentIds.has(record.student_id),
    );
    const recordedCount = new Set(
      classRecords.map((record) => record.student_id),
    ).size;
    const expectedCount = expectedStudentIds.size;

    return {
      classRoom,
      attendanceDate,
      expectedCount,
      recordedCount,
      isComplete:
        expectedCount > 0 && recordedCount >= expectedCount,
    };
  });

  const curriculumPrograms =
    (curriculumProgramsResponse.data ?? []) as CurriculumProgramRow[];
  const curriculumWeeks =
    (curriculumWeeksResponse.data ?? []) as CurriculumWeekRow[];
  const curriculumProgressRows =
    (curriculumProgressResponse.data ?? []) as CurriculumProgressRow[];
  const curriculumScheduleRows =
    (curriculumScheduleResponse.data ?? []) as CurriculumScheduleRow[];
  const curriculumPreparationRows =
    (curriculumPreparationsResponse.data ?? []) as CurriculumPreparationRow[];

  const curriculumAssignmentByClassId = new Map(
    curriculumAssignments.map((assignment) => [
      assignment.class_id,
      assignment,
    ]),
  );
  const curriculumProgramById = new Map(
    curriculumPrograms.map((program) => [program.id, program]),
  );
  const curriculumWeekById = new Map(
    curriculumWeeks.map((week) => [week.id, week]),
  );
  const curriculumPreparationByKey = new Map(
    curriculumPreparationRows.map((preparation) => [
      preparation.class_curriculum_assignment_id + ":" +
        preparation.curriculum_week_id,
      preparation,
    ]),
  );
  const attendanceByClassId = new Map(
    classAttendanceRows.map((row) => [
      row.classRoom.id,
      row,
    ]),
  );

  const curriculumRows = classes.map((classRoom) => {
    const assignment =
      curriculumAssignmentByClassId.get(classRoom.id);
    const attendanceRow =
      attendanceByClassId.get(classRoom.id);

    if (!assignment) {
      return {
        classRoom,
        assignment: null,
        program: null,
        focusWeek: null,
        preparationStatus: "not-applicable" as const,
        lessonDate: null,
        isThisWeek: false,
        completedCount: 0,
        totalWeeks: 0,
        progressPercentage: 0,
        assessmentWeek: null,
        attendanceState: getAttendanceState(attendanceRow),
      };
    }

    const program = curriculumProgramById.get(
      assignment.curriculum_program_id,
    );
    const weeks = curriculumWeeks
      .filter(
        (week) =>
          week.curriculum_program_id ===
          assignment.curriculum_program_id,
      )
      .sort(
        (first, second) =>
          first.week_number - second.week_number,
      );
    const progressByWeekId = new Map(
      curriculumProgressRows
        .filter(
          (progress) =>
            progress.class_curriculum_assignment_id ===
            assignment.id,
        )
        .map((progress) => [
          progress.curriculum_week_id,
          progress,
        ]),
    );
    const plannedSchedules = curriculumScheduleRows
      .filter(
        (schedule) =>
          schedule.class_curriculum_assignment_id ===
            assignment.id &&
          schedule.schedule_status === "planned" &&
          Boolean(schedule.planned_date),
      )
      .sort((first, second) =>
        (first.planned_date ?? "").localeCompare(
          second.planned_date ?? "",
        ),
      );
    const thisWeekSchedule = plannedSchedules.find(
      (schedule) =>
        Boolean(schedule.planned_date) &&
        schedule.planned_date! >= weekRange.start &&
        schedule.planned_date! <= weekRange.end,
    );
    const nextScheduledLesson = plannedSchedules.find(
      (schedule) =>
        Boolean(schedule.planned_date) &&
        schedule.planned_date! >= today,
    );
    const focusSchedule =
      thisWeekSchedule ?? nextScheduledLesson ?? null;
    const firstIncompleteWeek = weeks.find(
      (week) =>
        !progressByWeekId.get(week.id)?.is_completed,
    );
    const focusWeek = focusSchedule
      ? curriculumWeekById.get(
          focusSchedule.curriculum_week_id,
        ) ?? null
      : firstIncompleteWeek ?? null;
    // Değerlendirme yalnızca işlenmiş ders için istenir. Ders takvimi yoksa
    // önceki davranış gibi sıradaki hafta kullanılır.
    const lastHeldSchedule = plannedSchedules.findLast(
      (schedule) =>
        Boolean(schedule.planned_date) &&
        schedule.planned_date! <= today,
    );
    const assessmentWeek =
      plannedSchedules.length === 0
        ? focusWeek
        : lastHeldSchedule
          ? curriculumWeekById.get(
              lastHeldSchedule.curriculum_week_id,
            ) ?? null
          : null;
    const completedCount = weeks.filter(
      (week) =>
        progressByWeekId.get(week.id)?.is_completed,
    ).length;
    const totalWeeks =
      program?.total_weeks ?? weeks.length;
    const progressPercentage =
      totalWeeks > 0
        ? Math.min(
            Math.round(
              (completedCount / totalWeeks) * 100,
            ),
            100,
          )
        : 0;

    return {
      classRoom,
      assignment,
      program: program ?? null,
      focusWeek,
      preparationStatus: focusWeek
        ? curriculumPreparationByKey.get(
            assignment.id + ":" + focusWeek.id,
          )?.status ?? "missing"
        : "not-applicable",
      lessonDate: focusSchedule?.planned_date ?? null,
      isThisWeek: Boolean(thisWeekSchedule),
      completedCount,
      totalWeeks,
      progressPercentage,
      assessmentWeek,
      attendanceState: getAttendanceState(attendanceRow),
    };
  });

  const assessmentWeekIds = Array.from(
    new Set(
      curriculumRows
        .map((row) => row.assessmentWeek?.id)
        .filter(
          (weekId): weekId is string =>
            Boolean(weekId),
        ),
    ),
  );
  const activeAssignedStudentIds =
    Array.from(activeStudentIds);

  const [
    curriculumAssessmentsResponse,
    memorizationProgressResponse,
    quranReadingProfilesResponse,
  ] = await Promise.all([
    curriculumAssignmentIds.length > 0 &&
    assessmentWeekIds.length > 0
      ? supabaseAdmin
          .from("student_curriculum_assessments")
          .select(
            "student_id, class_curriculum_assignment_id, curriculum_week_id, subject_area, status",
          )
          .in(
            "class_curriculum_assignment_id",
            curriculumAssignmentIds,
          )
          .in("curriculum_week_id", assessmentWeekIds)
      : Promise.resolve({
          data: [] as CurriculumAssessmentRow[],
          error: null,
        }),
    activeAssignedStudentIds.length > 0
      ? supabaseAdmin
          .from("student_memorization_progress")
          .select("student_id")
          .in(
            "student_id",
            activeAssignedStudentIds,
          )
          .eq("status", "learning")
      : Promise.resolve({
          data: [] as MemorizationProgressRow[],
          error: null,
        }),
    activeAssignedStudentIds.length > 0
      ? supabaseAdmin
          .from("student_quran_reading_profiles")
          .select(
            "student_id, quran_started_at, last_reading_date",
          )
          .in(
            "student_id",
            activeAssignedStudentIds,
          )
      : Promise.resolve({
          data: [] as QuranReadingProfileRow[],
          error: null,
        }),
  ]);

  const curriculumAssessments =
    (curriculumAssessmentsResponse.data ??
      []) as CurriculumAssessmentRow[];
  const memorizationProgressRows =
    (memorizationProgressResponse.data ??
      []) as MemorizationProgressRow[];
  const quranReadingProfiles =
    (quranReadingProfilesResponse.data ??
      []) as QuranReadingProfileRow[];

  const quranProfileByStudentId = new Map(
    quranReadingProfiles.map((profile) => [
      profile.student_id,
      profile,
    ]),
  );
  const quranOverdueCutoff =
    getDateDaysAgo(today, 30);

  const weeklyPriorityRows = curriculumRows.map((row) => {
    const classStudentIds =
      studentIdsByClassId.get(row.classRoom.id) ??
      new Set<string>();
    const classStudentIdList =
      Array.from(classStudentIds);
    const assessmentRows =
      row.assignment && row.assessmentWeek
        ? curriculumAssessments.filter(
            (assessment) =>
              assessment.class_curriculum_assignment_id ===
                row.assignment!.id &&
              assessment.curriculum_week_id ===
                row.assessmentWeek!.id &&
              classStudentIds.has(
                assessment.student_id,
              ),
          )
        : [];
    const weeklyAssessmentSummary = row.assessmentWeek
      ? calculateTeacherWeeklyAssessmentSummary(
          classStudentIdList,
          assessmentRows.map((assessment) => ({
            studentId: assessment.student_id,
            subjectArea: assessment.subject_area,
            status: assessment.status,
          })),
        )
      : null;

    const pendingAssessmentStudentCount =
      weeklyAssessmentSummary?.pendingAssessmentCount ?? 0;

    const reviewNeededStudentCount =
      weeklyAssessmentSummary?.reviewNeededCount ?? 0;
    const memorizationLearningStudentCount =
      new Set(
        memorizationProgressRows
          .filter((progress) =>
            classStudentIds.has(
              progress.student_id,
            ),
          )
          .map(
            (progress) => progress.student_id,
          ),
      ).size;
    const quranOverdueStudentCount =
      classStudentIdList.filter((studentId) => {
        const profile =
          quranProfileByStudentId.get(studentId);

        if (!profile?.quran_started_at) {
          return false;
        }

        return (
          !profile.last_reading_date ||
          profile.last_reading_date <
            quranOverdueCutoff
        );
      }).length;
    const attentionCount =
      (row.attendanceState === "pending" ? 1 : 0) +
      (pendingAssessmentStudentCount > 0 ? 1 : 0) +
      (reviewNeededStudentCount > 0 ? 1 : 0) +
      (quranOverdueStudentCount > 0 ? 1 : 0);

    return {
      ...row,
      studentCount: classStudentIds.size,
      pendingAssessmentStudentCount,
      reviewNeededStudentCount,
      memorizationLearningStudentCount,
      quranOverdueStudentCount,
      attentionCount,
    };
  });

  const databaseError =
    assignmentsResponse.error ||
    classesResponse.error ||
    enrollmentsResponse.error ||
    attendanceResponse.error ||
    curriculumAssignmentsResponse.error ||
    curriculumProgramsResponse.error ||
    curriculumWeeksResponse.error ||
    curriculumProgressResponse.error ||
    curriculumScheduleResponse.error ||
    curriculumPreparationsResponse.error ||
    studentsResponse.error ||
    curriculumAssessmentsResponse.error ||
    memorizationProgressResponse.error ||
    quranReadingProfilesResponse.error;

  if (databaseError) {
    console.error("[Teacher dashboard database error]", {
      assignmentsError: assignmentsResponse.error,
      classesError: classesResponse.error,
      enrollmentsError: enrollmentsResponse.error,
      attendanceError: attendanceResponse.error,
      curriculumAssignmentsError:
        curriculumAssignmentsResponse.error,
      curriculumProgramsError:
        curriculumProgramsResponse.error,
      curriculumWeeksError:
        curriculumWeeksResponse.error,
      curriculumProgressError:
        curriculumProgressResponse.error,
      curriculumScheduleError:
        curriculumScheduleResponse.error,
      studentsError: studentsResponse.error,
      curriculumAssessmentsError:
        curriculumAssessmentsResponse.error,
      memorizationProgressError:
        memorizationProgressResponse.error,
      quranReadingProfilesError:
        quranReadingProfilesResponse.error,
    });
  }

  const totalStudentCount = new Set(
    Array.from(studentIdsByClassId.values()).flatMap(
      (ids) => Array.from(ids),
    ),
  ).size;
  const dueAttendanceRows = classAttendanceRows.filter(
    (row) =>
      row.attendanceDate !== null && row.expectedCount > 0,
  );
  const completedClassCount = dueAttendanceRows.filter(
    (row) => row.isComplete,
  ).length;
  const attendanceDate =
    dueAttendanceRows.find((row) => !row.isComplete)
      ?.attendanceDate ??
    dueAttendanceRows[0]?.attendanceDate ??
    today;

  const [announcementSummary, pendingDiaryCount] = await Promise.all([
    getTeacherDashboardAnnouncementSummary({
      userId: currentUser.id,
      assignedClassIds,
      locale,
    }),
    getPendingDiaryReviewCount(
      Array.from(
        new Set(
          Array.from(studentIdsByClassId.values()).flatMap((ids) =>
            Array.from(ids),
          ),
        ),
      ),
    ),
  ]);

  const workspaceItems: TeacherDashboardWorkspaceItem[] =
    weeklyPriorityRows.map((row) => {
      const attendanceRow =
        attendanceByClassId.get(row.classRoom.id);

      return {
        classId: row.classRoom.id,
        className: row.classRoom.name,
        academicYear: row.classRoom.academic_year,
        meetingDay: row.classRoom.meeting_day,
        startTime: row.classRoom.start_time,
        endTime: row.classRoom.end_time,
        studentCount: row.studentCount,
        programTitle: row.program?.title ?? null,
        curriculumState:
          !row.assignment || !row.program
            ? "missing"
            : row.focusWeek === null &&
                row.totalWeeks > 0 &&
                row.completedCount >= row.totalWeeks
              ? "completed"
              : "active",
        focusWeekId: row.focusWeek?.id ?? null,
        focusWeekNumber:
          row.focusWeek?.week_number ?? null,
        focusWeekTheme:
          row.focusWeek?.main_theme ?? null,
        lessonDate: row.lessonDate,
        isThisWeek: row.isThisWeek,
        completedCount: row.completedCount,
        totalWeeks: row.totalWeeks,
        progressPercentage: row.progressPercentage,
        assessmentWeekId: row.assessmentWeek?.id ?? null,
        assessmentWeekNumber:
          row.assessmentWeek?.week_number ?? null,
        pendingAssessmentCount:
          row.pendingAssessmentStudentCount,
        reviewNeededCount:
          row.reviewNeededStudentCount,
        memorizationLearningCount:
          row.memorizationLearningStudentCount,
        quranOverdueCount:
          row.quranOverdueStudentCount,
        attendanceDate:
          attendanceRow?.attendanceDate ?? null,
        attendanceState: row.attendanceState,
        attendanceRecordedCount:
          attendanceRow?.recordedCount ?? 0,
        attendanceExpectedCount:
          attendanceRow?.expectedCount ?? 0,
        attentionCount: row.attentionCount,
        preparationStatus:
          row.preparationStatus === "draft"
            ? "draft"
            : row.preparationStatus === "completed"
              ? "completed"
              : row.preparationStatus === "missing"
                ? "missing"
                : "not-applicable",
      };
    });

  const attentionCopy = getAttentionCopy(locale);
  const attentionItems: TeacherDashboardAttentionItem[] =
    [];

  if (announcementSummary.unreadCount > 0) {
    attentionItems.push({
      id: "announcements",
      kind: "announcement",
      title: attentionCopy.announcementTitle,
      description: fillAttentionText(
        attentionCopy.announcementDescription,
        {
          count: announcementSummary.unreadCount,
        },
      ),
      href: "/duyurular",
      count: announcementSummary.unreadCount,
      severity: "warning",
      className: null,
    });
  }

  if (pendingDiaryCount > 0) {
    attentionItems.push({
      id: "diaries",
      kind: "diary",
      title: attentionCopy.diaryTitle,
      description: fillAttentionText(attentionCopy.diaryDescription, {
        count: pendingDiaryCount,
      }),
      href: "/ogretmen/gunlukler",
      count: pendingDiaryCount,
      severity: "info",
      className: null,
    });
  }

  workspaceItems.forEach((item) => {
    if (
      item.attendanceState === "pending" &&
      item.attendanceDate
    ) {
      attentionItems.push({
        id: `${item.classId}-attendance`,
        kind: "attendance",
        title: attentionCopy.attendanceTitle,
        description: fillAttentionText(
          attentionCopy.attendanceDescription,
          {
            date: formatLessonDate(
              item.attendanceDate,
              locale,
            ),
            recorded:
              item.attendanceRecordedCount,
            expected:
              item.attendanceExpectedCount,
          },
        ),
        href: `/yoklama?date=${item.attendanceDate}`,
        count: Math.max(
          item.attendanceExpectedCount -
            item.attendanceRecordedCount,
          0,
        ),
        severity: "warning",
        className: item.className,
      });
    }

    if (
      item.assessmentWeekId &&
      item.pendingAssessmentCount > 0
    ) {
      attentionItems.push({
        id: `${item.classId}-assessment`,
        kind: "assessment",
        title: attentionCopy.assessmentTitle,
        description: fillAttentionText(
          attentionCopy.assessmentDescription,
          {
            week: item.assessmentWeekNumber ?? "",
            count: item.pendingAssessmentCount,
          },
        ),
        href: `/siniflar/${item.classId}/mufredat/${item.assessmentWeekId}/degerlendirmeler`,
        count: item.pendingAssessmentCount,
        severity: "info",
        className: item.className,
      });
    }

    if (
      item.assessmentWeekId &&
      item.reviewNeededCount > 0
    ) {
      attentionItems.push({
        id: `${item.classId}-review`,
        kind: "review",
        title: attentionCopy.reviewTitle,
        description: fillAttentionText(
          attentionCopy.reviewDescription,
          {
            count: item.reviewNeededCount,
          },
        ),
        href: `/siniflar/${item.classId}/mufredat/${item.assessmentWeekId}/degerlendirmeler`,
        count: item.reviewNeededCount,
        severity: "danger",
        className: item.className,
      });
    }

    if (item.quranOverdueCount > 0) {
      attentionItems.push({
        id: `${item.classId}-quran`,
        kind: "quran",
        title: attentionCopy.quranTitle,
        description: fillAttentionText(
          attentionCopy.quranDescription,
          {
            count: item.quranOverdueCount,
          },
        ),
        href: `/siniflar/${item.classId}/ezber-kuran`,
        count: item.quranOverdueCount,
        severity: "warning",
        className: item.className,
      });
    }
  });

  return {
    status: "ready",
    attendanceDate,
    databaseError: Boolean(databaseError),
    classCount: classes.length,
    studentCount: totalStudentCount,
    completedAttendanceCount: completedClassCount,
    dueAttendanceCount: dueAttendanceRows.length,
    announcementSummary,
    workspaceItems,
    attentionItems,
    followUpCount: attentionItems.length,
  };
}