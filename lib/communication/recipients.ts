import "server-only";

import { supabaseAdmin } from "@/lib/supabase/admin";

export type CommunicationAudienceType =
  | "all_guardians"
  | "class_guardians"
  | "selected_guardians"
  | "all_members"
  | "selected_members";

export type CommunicationRecipient = {
  sourceId: string;
  sourceType: "guardian" | "association_member";
  name: string;
  email: string;
  sourceLabels: string[];
  classIds: string[];
};

export type CommunicationClassRecipientSummary = {
  id: string;
  name: string;
  guardianCount: number;
};

type StudentRow = {
  id: string;
  first_name: string;
  last_name: string;
};

type GuardianLinkRow = {
  student_id: string;
  guardian_id: string;
  guardians: {
    id: string;
    first_name: string;
    last_name: string;
    email: string | null;
  } | null;
};

type EnrollmentRow = {
  student_id: string;
  class_id: string | null;
};

type ClassRow = {
  id: string;
  name: string;
};

type MemberRow = {
  id: string;
  first_name: string;
  last_name: string;
  email: string | null;
};

type MutableGuardianRecipient = {
  sourceId: string;
  sourceType: "guardian";
  name: string;
  email: string;
  sourceLabels: Set<string>;
  classIds: Set<string>;
};

function normalizeEmail(value: string | null | undefined) {
  return value?.trim().toLowerCase() ?? "";
}

function isUsableEmail(value: string | null | undefined) {
  const email = normalizeEmail(value);
  const atIndex = email.indexOf("@");

  return (
    email.length >= 3 &&
    email.length <= 320 &&
    atIndex > 0 &&
    atIndex < email.length - 1
  );
}

function fullName(firstName: string, lastName: string) {
  return `${firstName} ${lastName}`.trim();
}

export async function loadCommunicationRecipientDirectory() {
  const [
    studentsResponse,
    guardianLinksResponse,
    enrollmentsResponse,
    classesResponse,
    membersResponse,
  ] = await Promise.all([
    supabaseAdmin
      .from("students")
      .select("id, first_name, last_name")
      .eq("is_active", true)
      .order("last_name")
      .order("first_name"),

    supabaseAdmin
      .from("student_guardians")
      .select(
        "student_id, guardian_id, guardians(id, first_name, last_name, email)",
      )
      .eq("is_primary", true),

    supabaseAdmin
      .from("enrollments")
      .select("student_id, class_id")
      .eq("is_active", true),

    supabaseAdmin
      .from("classes")
      .select("id, name")
      .eq("is_active", true)
      .order("name"),

    supabaseAdmin
      .from("association_members")
      .select("id, first_name, last_name, email")
      .eq("status", "active")
      .is("deleted_at", null)
      .order("last_name")
      .order("first_name"),
  ]);

  const error =
    studentsResponse.error ||
    guardianLinksResponse.error ||
    enrollmentsResponse.error ||
    classesResponse.error ||
    membersResponse.error;

  if (error) {
    console.error("[İletişim alıcı dizini alınamadı]", {
      studentsError: studentsResponse.error,
      guardianLinksError: guardianLinksResponse.error,
      enrollmentsError: enrollmentsResponse.error,
      classesError: classesResponse.error,
      membersError: membersResponse.error,
    });
  }

  const students = (studentsResponse.data ?? []) as StudentRow[];
  const guardianLinks = (guardianLinksResponse.data ?? []) as unknown as GuardianLinkRow[];
  const enrollments = (enrollmentsResponse.data ?? []) as EnrollmentRow[];
  const classes = (classesResponse.data ?? []) as ClassRow[];
  const members = (membersResponse.data ?? []) as MemberRow[];

  const studentById = new Map(
    students.map((student) => [student.id, student]),
  );

  const classById = new Map(classes.map((classRoom) => [classRoom.id, classRoom]));

  const classIdByStudentId = new Map(
    enrollments
      .filter((enrollment) => enrollment.class_id)
      .map((enrollment) => [enrollment.student_id, enrollment.class_id as string]),
  );

  const guardianRecipientByEmail = new Map<string, MutableGuardianRecipient>();

  guardianLinks.forEach((link) => {
    const student = studentById.get(link.student_id);
    const guardian = link.guardians;

    if (!student || !guardian || !isUsableEmail(guardian.email)) {
      return;
    }

    const email = normalizeEmail(guardian.email);
    const current = guardianRecipientByEmail.get(email) ?? {
      sourceId: guardian.id,
      sourceType: "guardian" as const,
      name: fullName(guardian.first_name, guardian.last_name),
      email,
      sourceLabels: new Set<string>(),
      classIds: new Set<string>(),
    };

    const classId = classIdByStudentId.get(student.id);
    const classRoom = classId ? classById.get(classId) : null;
    const studentLabel = classRoom
      ? `${fullName(student.first_name, student.last_name)} · ${classRoom.name}`
      : fullName(student.first_name, student.last_name);

    current.sourceLabels.add(studentLabel);

    if (classId) {
      current.classIds.add(classId);
    }

    guardianRecipientByEmail.set(email, current);
  });

  const guardianRecipients: CommunicationRecipient[] = Array.from(
    guardianRecipientByEmail.values(),
  )
    .map((recipient) => ({
      ...recipient,
      sourceLabels: Array.from(recipient.sourceLabels).sort(),
      classIds: Array.from(recipient.classIds),
    }))
    .sort((first, second) => first.name.localeCompare(second.name, "tr-TR"));

  const memberRecipientByEmail = new Map<string, CommunicationRecipient>();

  members.forEach((member) => {
    if (!isUsableEmail(member.email)) {
      return;
    }

    const email = normalizeEmail(member.email);

    if (!memberRecipientByEmail.has(email)) {
      memberRecipientByEmail.set(email, {
        sourceId: member.id,
        sourceType: "association_member",
        name: fullName(member.first_name, member.last_name),
        email,
        sourceLabels: [],
        classIds: [],
      });
    }
  });

  const memberRecipients = Array.from(memberRecipientByEmail.values()).sort(
    (first, second) => first.name.localeCompare(second.name, "tr-TR"),
  );

  const guardianCountByClassId = new Map<string, number>();

  guardianRecipients.forEach((recipient) => {
    recipient.classIds.forEach((classId) => {
      guardianCountByClassId.set(
        classId,
        (guardianCountByClassId.get(classId) ?? 0) + 1,
      );
    });
  });

  const classRecipientSummaries: CommunicationClassRecipientSummary[] = classes
    .map((classRoom) => ({
      id: classRoom.id,
      name: classRoom.name,
      guardianCount: guardianCountByClassId.get(classRoom.id) ?? 0,
    }))
    .filter((classRoom) => classRoom.guardianCount > 0);

  return {
    guardianRecipients,
    memberRecipients,
    classes,
    classRecipientSummaries,
    hasError: Boolean(error),
  };
}

export function filterRecipientsForAudience({
  audienceType,
  classId,
  guardianRecipients,
  memberRecipients,
}: {
  audienceType: CommunicationAudienceType;
  classId?: string;
  guardianRecipients: CommunicationRecipient[];
  memberRecipients: CommunicationRecipient[];
}) {
  if (audienceType === "all_guardians") {
    return guardianRecipients;
  }

  if (audienceType === "class_guardians") {
    return classId
      ? guardianRecipients.filter((recipient) =>
          recipient.classIds.includes(classId),
        )
      : [];
  }

  if (audienceType === "selected_guardians") {
    return guardianRecipients;
  }

  if (audienceType === "all_members" || audienceType === "selected_members") {
    return memberRecipients;
  }

  return [];
}