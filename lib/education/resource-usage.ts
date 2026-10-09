import "server-only";

import type { AppUser } from "@/lib/auth";
import type {
  EducationResourceUsageLocation,
  EducationResourceUsageSummary,
} from "@/lib/education/resources";
import { hasPermission } from "@/lib/permissions";
import { supabaseAdmin } from "@/lib/supabase/admin";

type GlobalResourceLinkRow = {
  education_resource_id: string;
  curriculum_week_id: string;
};

type ClassResourceLinkRow = {
  education_resource_id: string;
  class_curriculum_assignment_id: string;
  curriculum_week_id: string;
};

type TeacherClassAssignmentRow = {
  class_id: string;
};

type ClassCurriculumAssignmentRow = {
  id: string;
  class_id: string;
  curriculum_program_id: string;
};

type CurriculumWeekRow = {
  id: string;
  curriculum_program_id: string;
  week_number: number;
  main_theme: string;
};

type CurriculumProgramRow = {
  id: string;
  title: string;
};

type ClassRow = {
  id: string;
  name: string;
};

type ResourceUsageResult = {
  byResourceId: Map<
    string,
    EducationResourceUsageSummary
  >;
  error: boolean;
};

function emptyUsage(
  loadError = false,
): EducationResourceUsageSummary {
  return {
    globalCount: 0,
    classCount: 0,
    totalCount: 0,
    locations: [],
    loadError,
  };
}

function uniqueStrings(
  values: string[],
) {
  return Array.from(new Set(values));
}

function sortLocations(
  first: EducationResourceUsageLocation,
  second: EducationResourceUsageLocation,
) {
  if (first.kind !== second.kind) {
    return first.kind === "global"
      ? -1
      : 1;
  }

  const programCompare =
    first.curriculumProgramTitle.localeCompare(
      second.curriculumProgramTitle,
      "tr",
    );

  if (programCompare !== 0) {
    return programCompare;
  }

  const classCompare =
    (first.className ?? "").localeCompare(
      second.className ?? "",
      "tr",
    );

  if (classCompare !== 0) {
    return classCompare;
  }

  return (
    first.weekNumber -
    second.weekNumber
  );
}

async function getTeacherAllowedAssignments(
  user: AppUser,
) {
  if (!user.teacherId) {
    return {
      rows: [] as ClassCurriculumAssignmentRow[],
      error: false,
    };
  }

  const teacherClassesResponse =
    await supabaseAdmin
      .from(
        "class_teacher_assignments",
      )
      .select("class_id")
      .eq(
        "teacher_id",
        user.teacherId,
      )
      .eq("is_active", true);

  if (teacherClassesResponse.error) {
    console.error(
      "[Kaynak kullanım öğretmen sınıfları alınamadı]",
      {
        userId: user.id,
        teacherId: user.teacherId,
        message:
          teacherClassesResponse.error
            .message,
        code:
          teacherClassesResponse.error
            .code,
      },
    );

    return {
      rows: [] as ClassCurriculumAssignmentRow[],
      error: true,
    };
  }

  const classIds = uniqueStrings(
    (
      (teacherClassesResponse.data ??
        []) as TeacherClassAssignmentRow[]
    ).map(
      (assignment) =>
        assignment.class_id,
    ),
  );

  if (classIds.length === 0) {
    return {
      rows: [] as ClassCurriculumAssignmentRow[],
      error: false,
    };
  }

  const assignmentsResponse =
    await supabaseAdmin
      .from(
        "class_curriculum_assignments",
      )
      .select(
        "id, class_id, curriculum_program_id",
      )
      .in("class_id", classIds)
      .eq("is_active", true);

  if (assignmentsResponse.error) {
    console.error(
      "[Kaynak kullanım sınıf müfredat atamaları alınamadı]",
      {
        userId: user.id,
        message:
          assignmentsResponse.error
            .message,
        code:
          assignmentsResponse.error
            .code,
      },
    );

    return {
      rows: [] as ClassCurriculumAssignmentRow[],
      error: true,
    };
  }

  return {
    rows:
      (assignmentsResponse.data ??
        []) as ClassCurriculumAssignmentRow[],
    error: false,
  };
}

export async function getEducationResourceUsageByResourceId(
  user: AppUser,
  resourceIds: string[],
): Promise<ResourceUsageResult> {
  const uniqueResourceIds =
    uniqueStrings(resourceIds);

  const byResourceId = new Map<
    string,
    EducationResourceUsageSummary
  >();

  for (const resourceId of uniqueResourceIds) {
    byResourceId.set(
      resourceId,
      emptyUsage(),
    );
  }

  if (uniqueResourceIds.length === 0) {
    return {
      byResourceId,
      error: false,
    };
  }

  let loadError = false;

  const globalLinksResponse =
    await supabaseAdmin
      .from(
        "curriculum_week_resource_links",
      )
      .select(
        "education_resource_id, curriculum_week_id",
      )
      .in(
        "education_resource_id",
        uniqueResourceIds,
      );

  let globalLinks: GlobalResourceLinkRow[] =
    [];

  if (globalLinksResponse.error) {
    loadError = true;

    console.error(
      "[Global kaynak kullanım bilgileri alınamadı]",
      {
        userId: user.id,
        message:
          globalLinksResponse.error
            .message,
        code:
          globalLinksResponse.error
            .code,
      },
    );
  } else {
    globalLinks =
      (globalLinksResponse.data ??
        []) as GlobalResourceLinkRow[];
  }

  const canManageAll = hasPermission(
    user.role,
    "education.resources.manageAll",
  );

  let allowedAssignments:
    ClassCurriculumAssignmentRow[] = [];

  if (!canManageAll) {
    const allowedResult =
      await getTeacherAllowedAssignments(
        user,
      );

    allowedAssignments =
      allowedResult.rows;

    if (allowedResult.error) {
      loadError = true;
    }
  }

  let classLinks: ClassResourceLinkRow[] =
    [];

  if (canManageAll) {
    const classLinksResponse =
      await supabaseAdmin
        .from(
          "class_curriculum_week_resource_links",
        )
        .select(
          "education_resource_id, class_curriculum_assignment_id, curriculum_week_id",
        )
        .in(
          "education_resource_id",
          uniqueResourceIds,
        );

    if (classLinksResponse.error) {
      loadError = true;

      console.error(
        "[Sınıf kaynak kullanım bilgileri alınamadı]",
        {
          userId: user.id,
          message:
            classLinksResponse.error
              .message,
          code:
            classLinksResponse.error
              .code,
        },
      );
    } else {
      classLinks =
        (classLinksResponse.data ??
          []) as ClassResourceLinkRow[];
    }
  } else {
    const allowedAssignmentIds =
      allowedAssignments.map(
        (assignment) =>
          assignment.id,
      );

    if (
      allowedAssignmentIds.length >
      0
    ) {
      const classLinksResponse =
        await supabaseAdmin
          .from(
            "class_curriculum_week_resource_links",
          )
          .select(
            "education_resource_id, class_curriculum_assignment_id, curriculum_week_id",
          )
          .in(
            "education_resource_id",
            uniqueResourceIds,
          )
          .in(
            "class_curriculum_assignment_id",
            allowedAssignmentIds,
          );

      if (
        classLinksResponse.error
      ) {
        loadError = true;

        console.error(
          "[Öğretmen sınıf kaynak kullanım bilgileri alınamadı]",
          {
            userId: user.id,
            message:
              classLinksResponse
                .error.message,
            code:
              classLinksResponse
                .error.code,
          },
        );
      } else {
        classLinks =
          (classLinksResponse.data ??
            []) as ClassResourceLinkRow[];
      }
    }
  }

  const classAssignmentIds =
    uniqueStrings(
      classLinks.map(
        (link) =>
          link.class_curriculum_assignment_id,
      ),
    );

  let classAssignments =
    allowedAssignments;

  if (
    canManageAll &&
    classAssignmentIds.length > 0
  ) {
    const assignmentsResponse =
      await supabaseAdmin
        .from(
          "class_curriculum_assignments",
        )
        .select(
          "id, class_id, curriculum_program_id",
        )
        .in(
          "id",
          classAssignmentIds,
        );

    if (assignmentsResponse.error) {
      loadError = true;

      console.error(
        "[Yönetici kaynak kullanım sınıf atamaları alınamadı]",
        {
          userId: user.id,
          message:
            assignmentsResponse.error
              .message,
          code:
            assignmentsResponse.error
              .code,
        },
      );

      classAssignments = [];
    } else {
      classAssignments =
        (assignmentsResponse.data ??
          []) as ClassCurriculumAssignmentRow[];
    }
  }

  const weekIds = uniqueStrings([
    ...globalLinks.map(
      (link) =>
        link.curriculum_week_id,
    ),
    ...classLinks.map(
      (link) =>
        link.curriculum_week_id,
    ),
  ]);

  let weeks: CurriculumWeekRow[] = [];

  if (weekIds.length > 0) {
    const weeksResponse =
      await supabaseAdmin
        .from("curriculum_weeks")
        .select(
          "id, curriculum_program_id, week_number, main_theme",
        )
        .in("id", weekIds);

    if (weeksResponse.error) {
      loadError = true;

      console.error(
        "[Kaynak kullanım müfredat haftaları alınamadı]",
        {
          userId: user.id,
          message:
            weeksResponse.error
              .message,
          code:
            weeksResponse.error.code,
        },
      );
    } else {
      weeks =
        (weeksResponse.data ??
          []) as CurriculumWeekRow[];
    }
  }

  const programIds = uniqueStrings(
    weeks.map(
      (week) =>
        week.curriculum_program_id,
    ),
  );

  let programs:
    CurriculumProgramRow[] = [];

  if (programIds.length > 0) {
    const programsResponse =
      await supabaseAdmin
        .from(
          "curriculum_programs",
        )
        .select("id, title")
        .in("id", programIds);

    if (
      programsResponse.error
    ) {
      loadError = true;

      console.error(
        "[Kaynak kullanım müfredat programları alınamadı]",
        {
          userId: user.id,
          message:
            programsResponse.error
              .message,
          code:
            programsResponse.error
              .code,
        },
      );
    } else {
      programs =
        (programsResponse.data ??
          []) as CurriculumProgramRow[];
    }
  }

  const classIds = uniqueStrings(
    classAssignments.map(
      (assignment) =>
        assignment.class_id,
    ),
  );

  let classes: ClassRow[] = [];

  if (classIds.length > 0) {
    const classesResponse =
      await supabaseAdmin
        .from("classes")
        .select("id, name")
        .in("id", classIds);

    if (classesResponse.error) {
      loadError = true;

      console.error(
        "[Kaynak kullanım sınıf adları alınamadı]",
        {
          userId: user.id,
          message:
            classesResponse.error
              .message,
          code:
            classesResponse.error
              .code,
        },
      );
    } else {
      classes =
        (classesResponse.data ??
          []) as ClassRow[];
    }
  }

  const weekById = new Map(
    weeks.map((week) => [
      week.id,
      week,
    ]),
  );

  const programById = new Map(
    programs.map((program) => [
      program.id,
      program,
    ]),
  );

  const assignmentById =
    new Map(
      classAssignments.map(
        (assignment) => [
          assignment.id,
          assignment,
        ],
      ),
    );

  const classById = new Map(
    classes.map((classRoom) => [
      classRoom.id,
      classRoom,
    ]),
  );

  const locationsByResourceId =
    new Map<
      string,
      Map<
        string,
        EducationResourceUsageLocation
      >
    >();

  function addLocation(
    resourceId: string,
    key: string,
    location: EducationResourceUsageLocation,
  ) {
    const locations =
      locationsByResourceId.get(
        resourceId,
      ) ??
      new Map<
        string,
        EducationResourceUsageLocation
      >();

    locations.set(
      key,
      location,
    );

    locationsByResourceId.set(
      resourceId,
      locations,
    );
  }

  for (const link of globalLinks) {
    const week =
      weekById.get(
        link.curriculum_week_id,
      );

    if (!week) {
      loadError = true;
      continue;
    }

    const program =
      programById.get(
        week.curriculum_program_id,
      );

    if (!program) {
      loadError = true;
      continue;
    }

    addLocation(
      link.education_resource_id,
      `global:${week.id}`,
      {
        kind: "global",

        curriculumProgramId:
          program.id,
        curriculumProgramTitle:
          program.title,

        curriculumWeekId:
          week.id,
        weekNumber:
          week.week_number,
        mainTheme:
          week.main_theme,

        classId: null,
        className: null,
      },
    );
  }

  for (const link of classLinks) {
    const assignment =
      assignmentById.get(
        link.class_curriculum_assignment_id,
      );

    const week =
      weekById.get(
        link.curriculum_week_id,
      );

    if (
      !assignment ||
      !week
    ) {
      loadError = true;
      continue;
    }

    const program =
      programById.get(
        week.curriculum_program_id,
      );

    const classRoom =
      classById.get(
        assignment.class_id,
      );

    if (
      !program ||
      !classRoom
    ) {
      loadError = true;
      continue;
    }

    addLocation(
      link.education_resource_id,
      `class:${assignment.id}:${week.id}`,
      {
        kind: "class",

        curriculumProgramId:
          program.id,
        curriculumProgramTitle:
          program.title,

        curriculumWeekId:
          week.id,
        weekNumber:
          week.week_number,
        mainTheme:
          week.main_theme,

        classId:
          classRoom.id,
        className:
          classRoom.name,
      },
    );
  }

  for (const resourceId of uniqueResourceIds) {
    const locations =
      Array.from(
        locationsByResourceId
          .get(resourceId)
          ?.values() ?? [],
      ).sort(sortLocations);

    const globalCount =
      locations.filter(
        (location) =>
          location.kind ===
          "global",
      ).length;

    const classCount =
      locations.filter(
        (location) =>
          location.kind ===
          "class",
      ).length;

    byResourceId.set(
      resourceId,
      {
        globalCount,
        classCount,
        totalCount:
          globalCount +
          classCount,
        locations,
        loadError,
      },
    );
  }

  return {
    byResourceId,
    error: loadError,
  };
}