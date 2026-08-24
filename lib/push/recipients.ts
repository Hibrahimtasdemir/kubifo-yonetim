import "server-only";

import { supabaseAdmin } from "@/lib/supabase/admin";

type AnnouncementTarget = {
  audience: "all" | "teachers" | "guardians";
  class_id: string | null;
};

type CampaignTarget = {
  target_type: "all_students" | "class";
  class_id: string | null;
};

type UserProfileRow = {
  id: string;
  role: string;
  teacher_id: string | null;
  guardian_id: string | null;
  is_active: boolean;
};

type TeacherAssignmentRow = {
  teacher_id: string;
  class_id: string;
};

type StudentGuardianRow = {
  guardian_id: string;
  student_id: string;
};

type EnrollmentRow = {
  student_id: string;
  class_id: string | null;
};

function unique(values: string[]) {
  return Array.from(new Set(values));
}

async function getActiveRecipientProfiles() {
  const { data, error } = await supabaseAdmin
    .from("user_profiles")
    .select(
      "id, role, teacher_id, guardian_id, is_active",
    )
    .eq("is_active", true)
    .in("role", ["teacher", "guardian"]);

  if (error) {
    throw error;
  }

  return (data ?? []) as UserProfileRow[];
}

async function getTeacherClassMap(
  profiles: UserProfileRow[],
) {
  const teacherIds = unique(
    profiles
      .filter(
        (profile) =>
          profile.role === "teacher" &&
          Boolean(profile.teacher_id),
      )
      .map(
        (profile) =>
          profile.teacher_id as string,
      ),
  );

  const result = new Map<
    string,
    Set<string>
  >();

  if (teacherIds.length === 0) {
    return result;
  }

  const { data, error } = await supabaseAdmin
    .from("class_teacher_assignments")
    .select("teacher_id, class_id")
    .in("teacher_id", teacherIds)
    .eq("is_active", true);

  if (error) {
    throw error;
  }

  for (const row of (data ??
    []) as TeacherAssignmentRow[]) {
    const set =
      result.get(row.teacher_id) ??
      new Set<string>();

    set.add(row.class_id);
    result.set(row.teacher_id, set);
  }

  return result;
}

async function getGuardianClassMap(
  profiles: UserProfileRow[],
) {
  const guardianIds = unique(
    profiles
      .filter(
        (profile) =>
          profile.role === "guardian" &&
          Boolean(profile.guardian_id),
      )
      .map(
        (profile) =>
          profile.guardian_id as string,
      ),
  );

  const result = new Map<
    string,
    Set<string>
  >();

  if (guardianIds.length === 0) {
    return result;
  }

  const guardianResponse =
    await supabaseAdmin
      .from("student_guardians")
      .select("guardian_id, student_id")
      .in("guardian_id", guardianIds);

  if (guardianResponse.error) {
    throw guardianResponse.error;
  }

  const links =
    (guardianResponse.data ??
      []) as StudentGuardianRow[];

  const studentIds = unique(
    links.map((row) => row.student_id),
  );

  if (studentIds.length === 0) {
    return result;
  }

  const enrollmentResponse =
    await supabaseAdmin
      .from("enrollments")
      .select("student_id, class_id")
      .in("student_id", studentIds)
      .eq("is_active", true)
      .not("class_id", "is", null);

  if (enrollmentResponse.error) {
    throw enrollmentResponse.error;
  }

  const enrollments =
    (enrollmentResponse.data ??
      []) as EnrollmentRow[];

  const classesByStudent = new Map<
    string,
    Set<string>
  >();

  for (const enrollment of enrollments) {
    if (!enrollment.class_id) {
      continue;
    }

    const set =
      classesByStudent.get(
        enrollment.student_id,
      ) ?? new Set<string>();

    set.add(enrollment.class_id);

    classesByStudent.set(
      enrollment.student_id,
      set,
    );
  }

  for (const link of links) {
    const studentClasses =
      classesByStudent.get(
        link.student_id,
      );

    if (!studentClasses) {
      continue;
    }

    const guardianClasses =
      result.get(link.guardian_id) ??
      new Set<string>();

    for (const classId of studentClasses) {
      guardianClasses.add(classId);
    }

    result.set(
      link.guardian_id,
      guardianClasses,
    );
  }

  return result;
}

function announcementAudienceMatchesRole(
  audience: AnnouncementTarget["audience"],
  role: string,
) {
  if (audience === "all") {
    return true;
  }

  if (
    audience === "teachers" &&
    role === "teacher"
  ) {
    return true;
  }

  if (
    audience === "guardians" &&
    role === "guardian"
  ) {
    return true;
  }

  return false;
}

function targetMatchesProfile({
  target,
  profile,
  teacherClassMap,
  guardianClassMap,
}: {
  target: AnnouncementTarget;
  profile: UserProfileRow;
  teacherClassMap: ReadonlyMap<
    string,
    ReadonlySet<string>
  >;
  guardianClassMap: ReadonlyMap<
    string,
    ReadonlySet<string>
  >;
}) {
  if (
    !announcementAudienceMatchesRole(
      target.audience,
      profile.role,
    )
  ) {
    return false;
  }

  if (!target.class_id) {
    return true;
  }

  if (
    profile.role === "teacher" &&
    profile.teacher_id
  ) {
    return (
      teacherClassMap
        .get(profile.teacher_id)
        ?.has(target.class_id) ?? false
    );
  }

  if (
    profile.role === "guardian" &&
    profile.guardian_id
  ) {
    return (
      guardianClassMap
        .get(profile.guardian_id)
        ?.has(target.class_id) ?? false
    );
  }

  return false;
}

export async function getAnnouncementPushRecipientUserIds(
  announcementId: string,
) {
  const [profiles, targetResponse] =
    await Promise.all([
      getActiveRecipientProfiles(),
      supabaseAdmin
        .from("announcement_targets")
        .select("audience, class_id")
        .eq(
          "announcement_id",
          announcementId,
        ),
    ]);

  if (targetResponse.error) {
    throw targetResponse.error;
  }

  const targets =
    (targetResponse.data ??
      []) as AnnouncementTarget[];

  if (targets.length === 0) {
    return [];
  }

  const [
    teacherClassMap,
    guardianClassMap,
  ] = await Promise.all([
    getTeacherClassMap(profiles),
    getGuardianClassMap(profiles),
  ]);

  return unique(
    profiles
      .filter((profile) =>
        targets.some((target) =>
          targetMatchesProfile({
            target,
            profile,
            teacherClassMap,
            guardianClassMap,
          }),
        ),
      )
      .map((profile) => profile.id),
  );
}

export async function getFamilyParticipationPushRecipientUserIds(
  itemId: string,
) {
  const [profiles, targetResponse] =
    await Promise.all([
      getActiveRecipientProfiles(),
      supabaseAdmin
        .from(
          "family_participation_targets",
        )
        .select("target_type, class_id")
        .eq("item_id", itemId),
    ]);

  if (targetResponse.error) {
    throw targetResponse.error;
  }

  const guardianProfiles =
    profiles.filter(
      (profile) =>
        profile.role === "guardian" &&
        Boolean(profile.guardian_id),
    );

  const targets =
    targetResponse.data ?? [];

  if (
    targets.some(
      (target) =>
        target.target_type ===
        "all_guardians",
    )
  ) {
    return unique(
      guardianProfiles.map(
        (profile) => profile.id,
      ),
    );
  }

  const targetClassIds = new Set(
    targets
      .map((target) => target.class_id)
      .filter(
        (
          classId,
        ): classId is string =>
          Boolean(classId),
      ),
  );

  if (targetClassIds.size === 0) {
    return [];
  }

  const guardianClassMap =
    await getGuardianClassMap(
      guardianProfiles,
    );

  return unique(
    guardianProfiles
      .filter((profile) => {
        if (!profile.guardian_id) {
          return false;
        }

        const classes =
          guardianClassMap.get(
            profile.guardian_id,
          );

        if (!classes) {
          return false;
        }

        return Array.from(
          targetClassIds,
        ).some((classId) =>
          classes.has(classId),
        );
      })
      .map((profile) => profile.id),
  );
}

export async function getCampaignPushRecipientUserIds(
  campaignId: string,
) {
  const [profiles, targetResponse] =
    await Promise.all([
      getActiveRecipientProfiles(),
      supabaseAdmin
        .from(
          "student_family_campaign_targets",
        )
        .select("target_type, class_id")
        .eq("campaign_id", campaignId),
    ]);

  if (targetResponse.error) {
    throw targetResponse.error;
  }

  const targets =
    (targetResponse.data ??
      []) as CampaignTarget[];

  if (targets.length === 0) {
    return [];
  }

  const [
    teacherClassMap,
    guardianClassMap,
  ] = await Promise.all([
    getTeacherClassMap(profiles),
    getGuardianClassMap(profiles),
  ]);

  const allStudents = targets.some(
    (target) =>
      target.target_type ===
      "all_students",
  );

  const targetClassIds = new Set(
    targets
      .filter(
        (target) =>
          target.target_type === "class",
      )
      .map((target) => target.class_id)
      .filter(
        (
          classId,
        ): classId is string =>
          Boolean(classId),
      ),
  );

  return unique(
    profiles
      .filter((profile) => {
        if (
          profile.role === "teacher" &&
          profile.teacher_id
        ) {
          const classes =
            teacherClassMap.get(
              profile.teacher_id,
            );

          if (!classes || classes.size === 0) {
            return false;
          }

          if (allStudents) {
            return true;
          }

          return Array.from(
            targetClassIds,
          ).some((classId) =>
            classes.has(classId),
          );
        }

        if (
          profile.role === "guardian" &&
          profile.guardian_id
        ) {
          const classes =
            guardianClassMap.get(
              profile.guardian_id,
            );

          if (!classes || classes.size === 0) {
            return false;
          }

          if (allStudents) {
            return true;
          }

          return Array.from(
            targetClassIds,
          ).some((classId) =>
            classes.has(classId),
          );
        }

        return false;
      })
      .map((profile) => profile.id),
  );
}