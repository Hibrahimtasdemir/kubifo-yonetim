import { expect, test } from "@playwright/test";
import { readFileSync } from "node:fs";

test("Guardian Server Action hat notwendige Autorisierungsprüfungen", () => {
  const source = readFileSync(
    "app/veli/gunlukler/actions.ts",
    "utf8"
  );

  expect(source).toContain('requireAnyRole("guardian")');
  expect(source).toContain('getActivePortalRole(user)');
  expect(source).toContain('getGuardianStudentIds(user)');
  expect(source).toContain('studentIds.includes(week.student_id)');
  expect(source).toContain('week.status !== "submitted"');
  expect(source).toContain(
    'rpc("review_student_learning_diary_as_guardian"'
  );
  expect(source).toContain("p_user_id: user.id");
});
