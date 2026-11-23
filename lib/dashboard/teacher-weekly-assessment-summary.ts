import {
  calculateStudentAssessmentInsights,
  type AssessmentEntry,
} from "@/lib/education/student-assessment-insights";

export type TeacherWeeklyAssessmentSummary = {
  totalStudents: number;
  pendingAssessmentCount: number;
  reviewNeededCount: number;
  developingCount: number;
  notAssessedPriorityCount: number;
  completedCount: number;
};

export function calculateTeacherWeeklyAssessmentSummary(
  studentIds: string[],
  assessments: AssessmentEntry[],
): TeacherWeeklyAssessmentSummary {
  const students = Array.from(new Set(studentIds)).map((id) => ({
    id,
    fullName: id,
  }));

  const insights = calculateStudentAssessmentInsights(
    students,
    assessments,
  );

  const pendingAssessmentCount = insights.students.filter(
    (student) =>
      Object.values(student.subjects).some(
        (status) => status === null,
      ),
  ).length;

  return {
    totalStudents: insights.totalStudents,
    pendingAssessmentCount,
    reviewNeededCount: insights.reviewNeededCount,
    developingCount: insights.developingCount,
    notAssessedPriorityCount: insights.notAssessedCount,
    completedCount: insights.completedCount,
  };
}