const UUID_PATTERN =
  /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;

type StudentAssessmentLinkParams = {
  classId: string;
  weekId: string;
  studentId: string;
};

export function createStudentAssessmentLink({
  classId,
  weekId,
  studentId,
}: StudentAssessmentLinkParams): string {
  if (
    !UUID_PATTERN.test(classId) ||
    !UUID_PATTERN.test(weekId) ||
    !UUID_PATTERN.test(studentId)
  ) {
    throw new Error(
      "Invalid class, week or student identifier.",
    );
  }

  const path =
    `/siniflar/${classId}` +
    `/mufredat/${weekId}/degerlendirmeler`;

  const query = new URLSearchParams({
    studentId,
  });

  return `${path}?${query.toString()}`;
}
