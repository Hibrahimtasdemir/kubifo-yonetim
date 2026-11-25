import { expect, test } from "@playwright/test";
import {
  createStudentAssessmentLink,
} from "../../lib/education/student-assessment-link";

const CLASS_ID =
  "11111111-1111-4111-8111-111111111111";
const WEEK_ID =
  "22222222-2222-4222-8222-222222222222";
const STUDENT_ID =
  "33333333-3333-4333-8333-333333333333";

function link(
  overrides: Partial<{
    classId: string;
    weekId: string;
    studentId: string;
  }> = {},
) {
  return createStudentAssessmentLink({
    classId: CLASS_ID,
    weekId: WEEK_ID,
    studentId: STUDENT_ID,
    ...overrides,
  });
}

test.describe("EDU-3C1 - Schuelerbezogener Bewertungslink", () => {
  test("E3C-01 - Link enthaelt Klasse Woche und Schueler", () => {
    expect(link()).toBe(
      `/siniflar/${CLASS_ID}/mufredat/${WEEK_ID}/degerlendirmeler?studentId=${STUDENT_ID}`,
    );
  });

  test("E3C-02 - Schueler-ID wird als Queryparameter uebergeben", () => {
    const url = new URL(
      link(),
      "http://localhost:3000",
    );

    expect(
      url.searchParams.get("studentId"),
    ).toBe(STUDENT_ID);
  });

  test("E3C-03 - Ungueltige Klassen-ID wird abgelehnt", () => {
    expect(() =>
      link({ classId: "../admin" }),
    ).toThrow();
  });

  test("E3C-04 - Ungueltige Wochen-ID wird abgelehnt", () => {
    expect(() =>
      link({ weekId: "invalid-week" }),
    ).toThrow();
  });

  test("E3C-05 - Ungueltige Schueler-ID wird abgelehnt", () => {
    expect(() =>
      link({ studentId: "invalid-student" }),
    ).toThrow();
  });

  test("E3C-06 - Unterschiedliche Schueler erhalten unterschiedliche Links", () => {
    const otherStudent =
      "44444444-4444-4444-8444-444444444444";

    const first = link();
    const second = link({
      studentId: otherStudent,
    });

    expect(first).not.toBe(second);
    expect(second).toContain(
      `studentId=${otherStudent}`,
    );
  });
});
