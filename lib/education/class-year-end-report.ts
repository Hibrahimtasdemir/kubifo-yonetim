import "server-only";

import { supabaseAdmin } from "@/lib/supabase/admin";

export type AttendanceStatus =
  | "present"
  | "late"
  | "absent"
  | "excused";

export type ClassYearEndAttendanceCounts = {
  present: number;
  late: number;
  absent: number;
  excused: number;
  total: number;
};

export type ClassYearEndStudentAttendance = {
  studentId: string;
  firstName: string;
  lastName: string;
  enrollmentStartDate: string | null;
  enrollmentEndDate: string | null;
  attendance: ClassYearEndAttendanceCounts;
};

export type ClassYearEndCurriculumWeek = {
  id: string;
  weekNumber: number;
  mainTheme: string;
  itikatContent: string;
  siyerContent: string;
  ahlakContent: string;
  ibadetContent: string;
  weeklyHadith: string | null;
  isCompleted: boolean;
  completedAt: string | null;
  teacherNote: string | null;
};

export type ClassYearEndTaughtContent = {
  mainThemes: string[];
  itikat: string[];
  siyer: string[];
  ahlak: string[];
  ibadet: string[];
  hadiths: string[];
};

export type ClassYearEndReport = {
  classRoom: {
    id: string;
    name: string;
    academicYearLabel: string;
    meetingDay: string;
    startTime: string;
    endTime: string;
    room: string | null;
    isActive: boolean;
  };

  academicYear: {
    id: string;
    label: string;
    startDate: string;
    endDate: string;
  };

  curriculum: {
    assignmentId: string | null;
    programId: string | null;
    programTitle: string | null;
    totalWeeks: number;
    definedWeeks: number;
    completedWeeks: number;
    completionRate: number;
    weeks: ClassYearEndCurriculumWeek[];
    taughtContent: ClassYearEndTaughtContent;
  };

  attendance: {
    lessonDayCount: number;
    recordCount: number;
    counts: ClassYearEndAttendanceCounts;
  };

  students: {
    count: number;
    rows: ClassYearEndStudentAttendance[];
  };
};

type ClassRow = {
  id: string;
  name: string;
  academic_year: string;
  meeting_day: string;
  start_time: string;
  end_time: string;
  room: string | null;
  is_active: boolean;
};

type AcademicYearRow = {
  id: string;
  label: string;
  association_start_date: string;
  association_end_date: string;
};

type CurriculumAssignmentRow = {
  id: string;
  curriculum_program_id: string;
  assigned_at: string;
  ended_at: string | null;
  is_active: boolean;
};

type CurriculumProgramRow = {
  id: string;
  title: string;
  total_weeks: number;
  academic_year_id: string;
};

type CurriculumWeekRow = {
  id: string;
  week_number: number;
  main_theme: string;
  itikat_content: string;
  siyer_content: string;
  ahlak_content: string;
  ibadet_content: string;
  weekly_hadith: string | null;
};

type CurriculumProgressRow = {
  curriculum_week_id: string;
  is_completed: boolean;
  completed_at: string | null;
  teacher_note: string | null;
};

type EnrollmentRow = {
  student_id: string;
  start_date: string;
  end_date: string | null;
};

type StudentRow = {
  id: string;
  first_name: string;
  last_name: string;
};

type AttendanceRow = {
  student_id: string;
  attendance_date: string;
  status: string;
};

const EMPTY_ATTENDANCE_COUNTS: ClassYearEndAttendanceCounts = {
  present: 0,
  late: 0,
  absent: 0,
  excused: 0,
  total: 0,
};

function normalizeAcademicYearLabel(
  value: string,
) {
  return value
    .trim()
    .replace(
      /\s+/g,
      "",
    )
    .replace(
      /\//g,
      "-",
    );
}

function isAttendanceStatus(
  value: string,
): value is AttendanceStatus {
  return (
    value === "present" ||
    value === "late" ||
    value === "absent" ||
    value === "excused"
  );
}

function createAttendanceCounts(): ClassYearEndAttendanceCounts {
  return {
    ...EMPTY_ATTENDANCE_COUNTS,
  };
}

function addAttendanceStatus(
  counts: ClassYearEndAttendanceCounts,
  status: string,
) {
  if (
    !isAttendanceStatus(
      status,
    )
  ) {
    return;
  }

  counts[status] += 1;
  counts.total += 1;
}

function uniqueNonEmpty(
  values: Array<string | null>,
) {
  const result: string[] = [];
  const seen =
    new Set<string>();

  for (
    const value of values
  ) {
    const normalized =
      value?.trim() ?? "";

    if (
      !normalized ||
      seen.has(
        normalized,
      )
    ) {
      continue;
    }

    seen.add(
      normalized,
    );

    result.push(
      normalized,
    );
  }

  return result;
}

async function getClassRoom(
  classId: string,
) {
  const response =
    await supabaseAdmin
      .from("classes")
      .select(
        "id, name, academic_year, meeting_day, start_time, end_time, room, is_active",
      )
      .eq(
        "id",
        classId,
      )
      .maybeSingle();

  if (response.error) {
    throw new Error(
      `Sınıf yıl sonu raporu için sınıf bilgisi alınamadı: ${response.error.message}`,
    );
  }

  return (
    response.data as
      | ClassRow
      | null
  );
}

async function getCurriculumAssignment(
  classId: string,
) {
  const response =
    await supabaseAdmin
      .from(
        "class_curriculum_assignments",
      )
      .select(
        "id, curriculum_program_id, assigned_at, ended_at, is_active",
      )
      .eq(
        "class_id",
        classId,
      )
      .order(
        "is_active",
        {
          ascending: false,
        },
      )
      .order(
        "assigned_at",
        {
          ascending: false,
        },
      )
      .limit(1);

  if (response.error) {
    throw new Error(
      `Sınıf yıl sonu raporu için müfredat ataması alınamadı: ${response.error.message}`,
    );
  }

  return (
    response.data?.[0] as
      | CurriculumAssignmentRow
      | undefined
  ) ?? null;
}

async function getCurriculumProgram(
  programId: string,
) {
  const response =
    await supabaseAdmin
      .from(
        "curriculum_programs",
      )
      .select(
        "id, title, total_weeks, academic_year_id",
      )
      .eq(
        "id",
        programId,
      )
      .maybeSingle();

  if (response.error) {
    throw new Error(
      `Sınıf yıl sonu raporu için müfredat programı alınamadı: ${response.error.message}`,
    );
  }

  return (
    response.data as
      | CurriculumProgramRow
      | null
  );
}

async function getAcademicYear({
  academicYearId,
  classAcademicYear,
}: {
  academicYearId:
    | string
    | null;
  classAcademicYear: string;
}) {
  if (
    academicYearId
  ) {
    const response =
      await supabaseAdmin
        .from(
          "academic_years",
        )
        .select(
          "id, label, association_start_date, association_end_date",
        )
        .eq(
          "id",
          academicYearId,
        )
        .maybeSingle();

    if (response.error) {
      throw new Error(
        `Sınıf yıl sonu raporu için eğitim yılı alınamadı: ${response.error.message}`,
      );
    }

    if (
      response.data
    ) {
      return response.data as AcademicYearRow;
    }
  }

  const fallbackResponse =
    await supabaseAdmin
      .from(
        "academic_years",
      )
      .select(
        "id, label, association_start_date, association_end_date",
      )
      .order(
        "association_start_date",
        {
          ascending: false,
        },
      );

  if (
    fallbackResponse.error
  ) {
    throw new Error(
      `Sınıf yıl sonu raporu için eğitim yılları alınamadı: ${fallbackResponse.error.message}`,
    );
  }

  const normalizedClassYear =
    normalizeAcademicYearLabel(
      classAcademicYear,
    );

  const academicYear =
    (
      fallbackResponse.data ??
      []
    ).find(
      (row) =>
        normalizeAcademicYearLabel(
          row.label,
        ) ===
        normalizedClassYear,
    );

  if (
    !academicYear
  ) {
    throw new Error(
      `Sınıfın eğitim yılı bulunamadı: ${classAcademicYear}`,
    );
  }

  return academicYear as AcademicYearRow;
}

async function getCurriculumWeeks(
  programId: string,
) {
  const response =
    await supabaseAdmin
      .from(
        "curriculum_weeks",
      )
      .select(
        "id, week_number, main_theme, itikat_content, siyer_content, ahlak_content, ibadet_content, weekly_hadith",
      )
      .eq(
        "curriculum_program_id",
        programId,
      )
      .order(
        "week_number",
      );

  if (response.error) {
    throw new Error(
      `Sınıf yıl sonu raporu için müfredat haftaları alınamadı: ${response.error.message}`,
    );
  }

  return (
    response.data ??
    []
  ) as CurriculumWeekRow[];
}

async function getCurriculumProgress(
  assignmentId: string,
) {
  const response =
    await supabaseAdmin
      .from(
        "class_curriculum_week_progress",
      )
      .select(
        "curriculum_week_id, is_completed, completed_at, teacher_note",
      )
      .eq(
        "class_curriculum_assignment_id",
        assignmentId,
      );

  if (response.error) {
    throw new Error(
      `Sınıf yıl sonu raporu için müfredat ilerlemesi alınamadı: ${response.error.message}`,
    );
  }

  return (
    response.data ??
    []
  ) as CurriculumProgressRow[];
}

async function getEnrollments({
  classId,
  startDate,
  endDate,
}: {
  classId: string;
  startDate: string;
  endDate: string;
}) {
  const response =
    await supabaseAdmin
      .from(
        "enrollments",
      )
      .select(
        "student_id, start_date, end_date",
      )
      .eq(
        "class_id",
        classId,
      )
      .lte(
        "start_date",
        endDate,
      )
      .order(
        "start_date",
      );

  if (response.error) {
    throw new Error(
      `Sınıf yıl sonu raporu için öğrenci kayıtları alınamadı: ${response.error.message}`,
    );
  }

  return (
    (
      response.data ??
      []
    ) as EnrollmentRow[]
  ).filter(
    (enrollment) =>
      !enrollment.end_date ||
      enrollment.end_date >=
        startDate,
  );
}

async function getAttendance({
  classId,
  startDate,
  endDate,
}: {
  classId: string;
  startDate: string;
  endDate: string;
}) {
  const response =
    await supabaseAdmin
      .from(
        "attendance_records",
      )
      .select(
        "student_id, attendance_date, status",
      )
      .eq(
        "class_id",
        classId,
      )
      .gte(
        "attendance_date",
        startDate,
      )
      .lte(
        "attendance_date",
        endDate,
      )
      .order(
        "attendance_date",
      );

  if (response.error) {
    throw new Error(
      `Sınıf yıl sonu raporu için yoklama kayıtları alınamadı: ${response.error.message}`,
    );
  }

  return (
    response.data ??
    []
  ) as AttendanceRow[];
}

async function getStudents(
  studentIds: string[],
) {
  if (
    studentIds.length === 0
  ) {
    return [] as StudentRow[];
  }

  const response =
    await supabaseAdmin
      .from(
        "students",
      )
      .select(
        "id, first_name, last_name",
      )
      .in(
        "id",
        studentIds,
      );

  if (response.error) {
    throw new Error(
      `Sınıf yıl sonu raporu için öğrenci bilgileri alınamadı: ${response.error.message}`,
    );
  }

  return (
    response.data ??
    []
  ) as StudentRow[];
}

export async function getClassYearEndReport(
  classId: string,
): Promise<ClassYearEndReport | null> {
  const classRoom =
    await getClassRoom(
      classId,
    );

  if (
    !classRoom
  ) {
    return null;
  }

  const assignment =
    await getCurriculumAssignment(
      classId,
    );

  const program =
    assignment
      ? await getCurriculumProgram(
          assignment.curriculum_program_id,
        )
      : null;

  const academicYear =
    await getAcademicYear({
      academicYearId:
        program?.academic_year_id ??
        null,
      classAcademicYear:
        classRoom.academic_year,
    });

  const [
    weeks,
    progressRows,
    enrollments,
    attendanceRows,
  ] =
    await Promise.all([
      program
        ? getCurriculumWeeks(
            program.id,
          )
        : Promise.resolve(
            [] as CurriculumWeekRow[],
          ),

      assignment
        ? getCurriculumProgress(
            assignment.id,
          )
        : Promise.resolve(
            [] as CurriculumProgressRow[],
          ),

      getEnrollments({
        classId,
        startDate:
          academicYear.association_start_date,
        endDate:
          academicYear.association_end_date,
      }),

      getAttendance({
        classId,
        startDate:
          academicYear.association_start_date,
        endDate:
          academicYear.association_end_date,
      }),
    ]);

  const progressByWeekId =
    new Map(
      progressRows.map(
        (row) => [
          row.curriculum_week_id,
          row,
        ],
      ),
    );

  const reportWeeks =
    weeks.map(
      (
        week,
      ): ClassYearEndCurriculumWeek => {
        const progress =
          progressByWeekId.get(
            week.id,
          ) ?? null;

        return {
          id: week.id,
          weekNumber:
            week.week_number,
          mainTheme:
            week.main_theme,
          itikatContent:
            week.itikat_content,
          siyerContent:
            week.siyer_content,
          ahlakContent:
            week.ahlak_content,
          ibadetContent:
            week.ibadet_content,
          weeklyHadith:
            week.weekly_hadith,
          isCompleted:
            progress?.is_completed ??
            false,
          completedAt:
            progress?.completed_at ??
            null,
          teacherNote:
            progress?.teacher_note ??
            null,
        };
      },
    );

  const completedWeeks =
    reportWeeks.filter(
      (week) =>
        week.isCompleted,
    );

  const totalWeeks =
    program?.total_weeks ??
    weeks.length;

  const completionRate =
    totalWeeks > 0
      ? completedWeeks.length /
        totalWeeks
      : 0;

  const taughtContent: ClassYearEndTaughtContent =
    {
      mainThemes:
        uniqueNonEmpty(
          completedWeeks.map(
            (week) =>
              week.mainTheme,
          ),
        ),

      itikat:
        uniqueNonEmpty(
          completedWeeks.map(
            (week) =>
              week.itikatContent,
          ),
        ),

      siyer:
        uniqueNonEmpty(
          completedWeeks.map(
            (week) =>
              week.siyerContent,
          ),
        ),

      ahlak:
        uniqueNonEmpty(
          completedWeeks.map(
            (week) =>
              week.ahlakContent,
          ),
        ),

      ibadet:
        uniqueNonEmpty(
          completedWeeks.map(
            (week) =>
              week.ibadetContent,
          ),
        ),

      hadiths:
        uniqueNonEmpty(
          completedWeeks.map(
            (week) =>
              week.weeklyHadith,
          ),
        ),
    };

  const enrollmentByStudentId =
    new Map<
      string,
      EnrollmentRow
    >();

  for (
    const enrollment of enrollments
  ) {
    const existing =
      enrollmentByStudentId.get(
        enrollment.student_id,
      );

    if (
      !existing ||
      enrollment.start_date <
        existing.start_date
    ) {
      enrollmentByStudentId.set(
        enrollment.student_id,
        enrollment,
      );
    }
  }

  const studentIds =
    Array.from(
      new Set([
        ...enrollments.map(
          (enrollment) =>
            enrollment.student_id,
        ),
        ...attendanceRows.map(
          (attendance) =>
            attendance.student_id,
        ),
      ]),
    );

  const students =
    await getStudents(
      studentIds,
    );

  const studentById =
    new Map(
      students.map(
        (student) => [
          student.id,
          student,
        ],
      ),
    );

  const attendanceByStudentId =
    new Map<
      string,
      ClassYearEndAttendanceCounts
    >();

  const classAttendance =
    createAttendanceCounts();

  const lessonDates =
    new Set<string>();

  for (
    const record of attendanceRows
  ) {
    if (
      !isAttendanceStatus(
        record.status,
      )
    ) {
      continue;
    }

    lessonDates.add(
      record.attendance_date,
    );

    addAttendanceStatus(
      classAttendance,
      record.status,
    );

    const studentCounts =
      attendanceByStudentId.get(
        record.student_id,
      ) ??
      createAttendanceCounts();

    addAttendanceStatus(
      studentCounts,
      record.status,
    );

    attendanceByStudentId.set(
      record.student_id,
      studentCounts,
    );
  }

  const studentRows =
    studentIds
      .flatMap(
        (
          studentId,
        ): ClassYearEndStudentAttendance[] => {
          const student =
            studentById.get(
              studentId,
            );

          if (
            !student
          ) {
            return [];
          }

          const enrollment =
            enrollmentByStudentId.get(
              studentId,
            ) ?? null;

          return [
            {
              studentId,
              firstName:
                student.first_name,
              lastName:
                student.last_name,
              enrollmentStartDate:
                enrollment?.start_date ??
                null,
              enrollmentEndDate:
                enrollment?.end_date ??
                null,
              attendance:
                attendanceByStudentId.get(
                  studentId,
                ) ??
                createAttendanceCounts(),
            },
          ];
        },
      )
      .sort(
        (
          first,
          second,
        ) =>
          `${first.lastName} ${first.firstName}`.localeCompare(
            `${second.lastName} ${second.firstName}`,
            "tr-TR",
          ),
      );

  return {
    classRoom: {
      id: classRoom.id,
      name: classRoom.name,
      academicYearLabel:
        classRoom.academic_year,
      meetingDay:
        classRoom.meeting_day,
      startTime:
        classRoom.start_time,
      endTime:
        classRoom.end_time,
      room:
        classRoom.room,
      isActive:
        classRoom.is_active,
    },

    academicYear: {
      id: academicYear.id,
      label:
        academicYear.label,
      startDate:
        academicYear.association_start_date,
      endDate:
        academicYear.association_end_date,
    },

    curriculum: {
      assignmentId:
        assignment?.id ??
        null,
      programId:
        program?.id ??
        null,
      programTitle:
        program?.title ??
        null,
      totalWeeks,
      definedWeeks:
        weeks.length,
      completedWeeks:
        completedWeeks.length,
      completionRate,
      weeks:
        reportWeeks,
      taughtContent,
    },

    attendance: {
      lessonDayCount:
        lessonDates.size,
      recordCount:
        classAttendance.total,
      counts:
        classAttendance,
    },

    students: {
      count:
        studentRows.length,
      rows:
        studentRows,
    },
  };
}