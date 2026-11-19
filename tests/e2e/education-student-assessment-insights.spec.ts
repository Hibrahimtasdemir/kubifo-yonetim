import { expect, test } from "@playwright/test";
import {
  calculateStudentAssessmentInsights,
  type AssessmentEntry,
  type AssessmentStudent,
} from "../../lib/education/student-assessment-insights";

const students: AssessmentStudent[] = [
  { id: "student-a", fullName: "Öğrenci A" },
  { id: "student-b", fullName: "Öğrenci B" },
  { id: "student-c", fullName: "Öğrenci C" },
  { id: "student-d", fullName: "Öğrenci D" },
];

test.describe("EDU-2C1 – Schülerbezogene Kompetenzanalyse", () => {
  test("E2C-01 – Schüler werden nach höchstem Unterstützungsbedarf gruppiert", () => {
    const assessments: AssessmentEntry[] = [
      { studentId: "student-a", subjectArea: "itikat", status: "achieved" },
      { studentId: "student-a", subjectArea: "siyer", status: "review_needed" },
      { studentId: "student-b", subjectArea: "itikat", status: "developing" },
      { studentId: "student-c", subjectArea: "itikat", status: "achieved" },
      { studentId: "student-c", subjectArea: "siyer", status: "achieved" },
      { studentId: "student-c", subjectArea: "ahlak", status: "achieved" },
      { studentId: "student-c", subjectArea: "ibadet", status: "achieved" },
    ];

    const result = calculateStudentAssessmentInsights(
      students,
      assessments,
    );

    expect(result.totalStudents).toBe(4);
    expect(result.reviewNeededCount).toBe(1);
    expect(result.developingCount).toBe(1);
    expect(result.notAssessedCount).toBe(1);
    expect(result.completedCount).toBe(1);

    expect(result.students.map((student) => student.priority)).toEqual([
      "review_needed",
      "developing",
      "not_assessed",
      "completed",
    ]);
  });

  test("E2C-02 – Fehlende Bewertung gilt nicht als erreicht", () => {
    const result = calculateStudentAssessmentInsights(
      [{ id: "student-a", fullName: "Öğrenci A" }],
      [],
    );

    expect(result.notAssessedCount).toBe(1);
    expect(result.completedCount).toBe(0);

    for (const subject of result.subjects) {
      expect(subject.notAssessed).toBe(1);
      expect(subject.achieved).toBe(0);
    }
  });

  test("E2C-03 – Ein Schüler wird in der Klassenübersicht nur einmal gezählt", () => {
    const assessments: AssessmentEntry[] = [
      { studentId: "student-a", subjectArea: "itikat", status: "review_needed" },
      { studentId: "student-a", subjectArea: "siyer", status: "review_needed" },
      { studentId: "student-a", subjectArea: "ahlak", status: "developing" },
    ];

    const result = calculateStudentAssessmentInsights(
      [students[0], students[0]],
      assessments,
    );

    expect(result.totalStudents).toBe(1);
    expect(result.reviewNeededCount).toBe(1);
    expect(result.developingCount).toBe(0);
    expect(result.students).toHaveLength(1);
  });

  test("E2C-04 – Fremde Schüler beeinflussen die Auswertung nicht", () => {
    const result = calculateStudentAssessmentInsights(
      [{ id: "student-a", fullName: "Öğrenci A" }],
      [
        {
          studentId: "foreign-student",
          subjectArea: "ibadet",
          status: "review_needed",
        },
      ],
    );

    expect(result.totalStudents).toBe(1);
    expect(result.reviewNeededCount).toBe(0);
    expect(result.notAssessedCount).toBe(1);
  });

  test("E2C-05 – Ergebnisse werden je Fachbereich korrekt aggregiert", () => {
    const result = calculateStudentAssessmentInsights(
      students.slice(0, 2),
      [
        { studentId: "student-a", subjectArea: "itikat", status: "achieved" },
        { studentId: "student-b", subjectArea: "itikat", status: "developing" },
        { studentId: "student-a", subjectArea: "ibadet", status: "review_needed" },
      ],
    );

    expect(result.subjects.find((subject) => subject.subjectArea === "itikat"))
      .toMatchObject({
        achieved: 1,
        developing: 1,
        reviewNeeded: 0,
        notAssessed: 0,
      });

    expect(result.subjects.find((subject) => subject.subjectArea === "ibadet"))
      .toMatchObject({
        achieved: 0,
        developing: 0,
        reviewNeeded: 1,
        notAssessed: 1,
      });
  });

  test("E2C-06 – Leere Klasse erzeugt keine erfundenen Ergebnisse", () => {
    const result = calculateStudentAssessmentInsights([], []);

    expect(result.totalStudents).toBe(0);
    expect(result.students).toHaveLength(0);
    expect(result.reviewNeededCount).toBe(0);
    expect(result.developingCount).toBe(0);
    expect(result.notAssessedCount).toBe(0);
    expect(result.completedCount).toBe(0);
  });
});