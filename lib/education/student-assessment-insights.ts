
export const ASSESSMENT_SUBJECTS = [
  "itikat",
  "siyer",
  "ahlak",
  "ibadet",
] as const;

export type AssessmentSubject =
  (typeof ASSESSMENT_SUBJECTS)[number];

export type AssessmentStatus =
  | "achieved"
  | "developing"
  | "review_needed";

export type StudentPriority =
  | "review_needed"
  | "developing"
  | "not_assessed"
  | "completed";

export type AssessmentStudent = {
  id: string;
  fullName: string;
};

export type AssessmentEntry = {
  studentId: string;
  subjectArea: AssessmentSubject;
  status: AssessmentStatus;
};

export type SubjectInsight = {
  subjectArea: AssessmentSubject;
  achieved: number;
  developing: number;
  reviewNeeded: number;
  notAssessed: number;
};

export type StudentInsight = {
  id: string;
  fullName: string;
  priority: StudentPriority;
  subjects: Record<
    AssessmentSubject,
    AssessmentStatus | null
  >;
};

export type StudentAssessmentInsights = {
  totalStudents: number;
  reviewNeededCount: number;
  developingCount: number;
  notAssessedCount: number;
  completedCount: number;
  subjects: SubjectInsight[];
  students: StudentInsight[];
};

function getPriority(
  subjects: StudentInsight["subjects"],
): StudentPriority {
  const statuses = Object.values(subjects);

  if (statuses.includes("review_needed")) {
    return "review_needed";
  }

  if (statuses.includes("developing")) {
    return "developing";
  }

  if (statuses.includes(null)) {
    return "not_assessed";
  }

  return "completed";
}

export function calculateStudentAssessmentInsights(
  students: AssessmentStudent[],
  assessments: AssessmentEntry[],
): StudentAssessmentInsights {
  const assessmentMap = new Map<
    string,
    AssessmentStatus
  >();

  // Nur die gültigen Fachbereiche und eindeutigen
  // Schüler-Fach-Kombinationen berücksichtigen.
  for (const assessment of assessments) {
    if (
      !ASSESSMENT_SUBJECTS.includes(
        assessment.subjectArea,
      )
    ) {
      continue;
    }

    assessmentMap.set(
      `${assessment.studentId}:${assessment.subjectArea}`,
      assessment.status,
    );
  }

  const uniqueStudents = Array.from(
    new Map(
      students.map((student) => [
        student.id,
        student,
      ]),
    ).values(),
  );

  const studentInsights: StudentInsight[] =
    uniqueStudents.map((student) => {
      const subjects = {} as StudentInsight["subjects"];

      for (const subjectArea of ASSESSMENT_SUBJECTS) {
        subjects[subjectArea] =
          assessmentMap.get(
            `${student.id}:${subjectArea}`,
          ) ?? null;
      }

      return {
        id: student.id,
        fullName: student.fullName,
        priority: getPriority(subjects),
        subjects,
      };
    });

  const priorityOrder: Record<
    StudentPriority,
    number
  > = {
    review_needed: 0,
    developing: 1,
    not_assessed: 2,
    completed: 3,
  };

  studentInsights.sort(
    (a, b) =>
      priorityOrder[a.priority] -
        priorityOrder[b.priority] ||
      a.fullName.localeCompare(
        b.fullName,
        "tr-TR",
      ),
  );

  const subjectInsights: SubjectInsight[] =
    ASSESSMENT_SUBJECTS.map((subjectArea) => {
      const values = studentInsights.map(
        (student) =>
          student.subjects[subjectArea],
      );

      return {
        subjectArea,
        achieved: values.filter(
          (value) => value === "achieved",
        ).length,
        developing: values.filter(
          (value) => value === "developing",
        ).length,
        reviewNeeded: values.filter(
          (value) => value === "review_needed",
        ).length,
        notAssessed: values.filter(
          (value) => value === null,
        ).length,
      };
    });

  return {
    totalStudents: studentInsights.length,
    reviewNeededCount: studentInsights.filter(
      (student) =>
        student.priority === "review_needed",
    ).length,
    developingCount: studentInsights.filter(
      (student) =>
        student.priority === "developing",
    ).length,
    notAssessedCount: studentInsights.filter(
      (student) =>
        student.priority === "not_assessed",
    ).length,
    completedCount: studentInsights.filter(
      (student) =>
        student.priority === "completed",
    ).length,
    subjects: subjectInsights,
    students: studentInsights,
  };
}
