import { expect, test } from "@playwright/test";
import {
  calculateTeacherWeeklyAssessmentSummary,
} from "@/lib/dashboard/teacher-weekly-assessment-summary";
import type {
  AssessmentEntry,
} from "@/lib/education/student-assessment-insights";

const subjects = [
  "itikat",
  "siyer",
  "ahlak",
  "ibadet",
] as const;

function completeAssessments(
  studentId: string,
  status: AssessmentEntry["status"],
): AssessmentEntry[] {
  return subjects.map((subjectArea) => ({
    studentId,
    subjectArea,
    status,
  }));
}

test.describe("EDU-3A1 – Wöchentliche Bewertungsübersicht", () => {
  test("E3A-01 – Fehlende Fachbewertungen werden gezählt", () => {
    const result = calculateTeacherWeeklyAssessmentSummary(
      ["student-1"],
      [
        {
          studentId: "student-1",
          subjectArea: "itikat",
          status: "achieved",
        },
      ],
    );

    expect(result.pendingAssessmentCount).toBe(1);
    expect(result.notAssessedPriorityCount).toBe(1);
    expect(result.completedCount).toBe(0);
  });

  test("E3A-02 – Wiederholung und fehlende Bewertung können gleichzeitig vorliegen", () => {
    const result = calculateTeacherWeeklyAssessmentSummary(
      ["student-1"],
      [
        {
          studentId: "student-1",
          subjectArea: "itikat",
          status: "review_needed",
        },
      ],
    );

    expect(result.pendingAssessmentCount).toBe(1);
    expect(result.reviewNeededCount).toBe(1);
    expect(result.notAssessedPriorityCount).toBe(0);
  });

  test("E3A-03 – Vier erreichte Fachbereiche gelten als abgeschlossen", () => {
    const result = calculateTeacherWeeklyAssessmentSummary(
      ["student-1"],
      completeAssessments("student-1", "achieved"),
    );

    expect(result.pendingAssessmentCount).toBe(0);
    expect(result.completedCount).toBe(1);
  });

  test("E3A-04 – Entwicklung bleibt von fehlenden Bewertungen getrennt", () => {
    const result = calculateTeacherWeeklyAssessmentSummary(
      ["student-1"],
      completeAssessments("student-1", "developing"),
    );

    expect(result.pendingAssessmentCount).toBe(0);
    expect(result.developingCount).toBe(1);
    expect(result.completedCount).toBe(0);
  });

  test("E3A-05 – Fremde und doppelte Schüler werden nicht mitgezählt", () => {
    const result = calculateTeacherWeeklyAssessmentSummary(
      ["student-1", "student-1"],
      [
        ...completeAssessments("student-1", "achieved"),
        ...completeAssessments("foreign-student", "review_needed"),
      ],
    );

    expect(result.totalStudents).toBe(1);
    expect(result.reviewNeededCount).toBe(0);
    expect(result.completedCount).toBe(1);
  });

  test("E3A-06 – Leere Klasse liefert ausschließlich Nullwerte", () => {
    const result = calculateTeacherWeeklyAssessmentSummary(
      [],
      [],
    );

    expect(result).toEqual({
      totalStudents: 0,
      pendingAssessmentCount: 0,
      reviewNeededCount: 0,
      developingCount: 0,
      notAssessedPriorityCount: 0,
      completedCount: 0,
    });
  });
});