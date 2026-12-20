export const APP_USER_ROLES = [
  "admin",
  "finance",
  "teacher",
  "guardian",
  "student",
  "pending",
] as const;

export type AppUserRole = (typeof APP_USER_ROLES)[number];

export const APP_PERMISSIONS = [
  "dashboard.view",

  "education.teachers.view",
  "education.teachers.manage",
  "education.students.viewAll",
  "education.students.viewAssigned",
  "education.classes.viewAll",
  "education.classes.viewAssigned",
  "education.term.manage",
  "education.curriculum.catalog.view",
  "education.curriculum.manageAll",
  "education.curriculum.manageAssigned",
  "education.lessonPreparations.manageAll",
  "education.lessonPreparations.manageAssigned",
  "education.resources.view",
  "education.resources.manageOwn",
  "education.resources.manageAll",
  "education.resources.approve",
  "education.studentProgress.viewAll",
  "education.studentProgress.manageAll",
  "education.studentProgress.viewAssigned",
  "education.studentProgress.manageAssigned",
  "education.quranTracking.viewAll",
  "education.quranTracking.manageAll",
  "education.quranTracking.viewAssigned",
  "education.quranTracking.manageAssigned",
  "education.attendance.manageAll",
  "education.attendance.manageAssigned",

  "education.campaigns.viewAll",
  "education.campaigns.manageAll",
  "education.campaigns.viewAssigned",
  "education.campaigns.manageAssigned",
  "education.campaigns.trackAssigned",
  "education.campaigns.viewOwnFamily",
  "education.campaigns.trackOwnFamily",

  "education.calendar.viewAll",
  "education.calendar.manageAll",
  "education.calendar.viewAssigned",
  "education.calendar.manageAssigned",
  "education.calendar.viewOwnFamily",

  "finance.payments.manage",
  "finance.expenses.manage",
  "finance.expenseCategories.manage",
  "finance.cashBank.view",
  "finance.bankImport.manage",
  "finance.feeTracking.view",
  "finance.reports.view",

  "association.board.view",
  "association.board.manage",
  "association.boardMinutes.view",
  "association.boardMinutes.manage",
  "association.members.view",
  "association.members.manage",
  "association.members.viewFinancial",
  "association.donors.view",
  "association.donors.manage",

  "association.projects.viewAll",
  "association.projects.manageAll",
  "association.projects.viewAssigned",
  "association.projects.manageAssigned",
  "association.projects.finance",
  "association.projects.create",

  "communication.notifications.view",
  "communication.announcements.view",
  "communication.announcements.manage",
  "communication.announcements.viewAnalytics",
  "communication.familyParticipation.view",
  "communication.familyParticipation.manageOwn",
  "communication.familyParticipation.manage",
  "communication.familyParticipation.approve",
  "communication.email.view",
  "communication.email.send",
  "communication.email.viewHistory",

  "venue.view",
  "venue.areas.manage",
  "venue.bookings.create",
  "venue.bookings.manageOwn",
  "venue.bookings.manageAll",

  "system.feePlans.manage",
  "system.users.manage",
  "system.audit.view",
] as const;

export type AppPermission = (typeof APP_PERMISSIONS)[number];

const ROLE_PERMISSIONS: Record<
  AppUserRole,
  ReadonlySet<AppPermission>
> = {
  admin: new Set(APP_PERMISSIONS),

  finance: new Set<AppPermission>([
    "dashboard.view",
    "communication.notifications.view",
    "communication.announcements.view",

    "education.students.viewAll",
    "education.classes.viewAll",

    "finance.payments.manage",
    "finance.expenses.manage",
    "finance.cashBank.view",
    "finance.bankImport.manage",
    "finance.feeTracking.view",
    "finance.reports.view",

    "association.members.view",
    "association.members.manage",
    "association.members.viewFinancial",
    "association.donors.view",
    "association.donors.manage",

    "association.projects.viewAll",
    "association.projects.finance",
  ]),

  teacher: new Set<AppPermission>([
    "dashboard.view",
    "communication.notifications.view",
    "communication.announcements.view",
    "communication.familyParticipation.view",
    "communication.familyParticipation.manageOwn",

    "education.teachers.view",
    "education.students.viewAssigned",
    "education.classes.viewAssigned",

    "education.curriculum.manageAssigned",
    "education.lessonPreparations.manageAssigned",
    "education.resources.view",
    "education.resources.manageOwn",

    "education.studentProgress.viewAssigned",
    "education.studentProgress.manageAssigned",
    "education.quranTracking.viewAssigned",
    "education.quranTracking.manageAssigned",
    "education.attendance.manageAssigned",

    "education.campaigns.viewAssigned",
    "education.campaigns.manageAssigned",
    "education.campaigns.trackAssigned",

    "education.calendar.viewAssigned",
    "education.calendar.manageAssigned",

    "association.projects.viewAssigned",
    "association.projects.manageAssigned",
    "association.projects.create",

    "venue.view",
    "venue.bookings.create",
    "venue.bookings.manageOwn",
  ]),

  guardian: new Set<AppPermission>([
    "dashboard.view",
    "communication.notifications.view",
    "communication.announcements.view",
    "communication.familyParticipation.view",
    "education.campaigns.viewOwnFamily",
    "education.campaigns.trackOwnFamily",
    "education.calendar.viewOwnFamily",
  ]),

  // Student data permissions are introduced only together with scoped portal routes.
  // No existing admin/teacher/guardian permission is inherited.
  student: new Set<AppPermission>(),

  pending: new Set<AppPermission>(),
};

export function isAppUserRole(value: string): value is AppUserRole {
  return APP_USER_ROLES.includes(value as AppUserRole);
}

type AppUserRoleInput =
  | AppUserRole
  | readonly AppUserRole[];

function normalizeRoles(
  roleOrRoles: AppUserRoleInput,
): readonly AppUserRole[] {
  return typeof roleOrRoles === "string"
    ? [roleOrRoles]
    : roleOrRoles;
}

export function hasRole(
  roleOrRoles: AppUserRoleInput,
  role: AppUserRole,
) {
  return normalizeRoles(roleOrRoles).includes(role);
}

export function hasAnyRole(
  roleOrRoles: AppUserRoleInput,
  roles: readonly AppUserRole[],
) {
  const currentRoles =
    normalizeRoles(roleOrRoles);

  return roles.some((role) =>
    currentRoles.includes(role),
  );
}

export function hasPermission(
  roleOrRoles: AppUserRoleInput,
  permission: AppPermission,
) {
  return normalizeRoles(roleOrRoles).some(
    (role) =>
      ROLE_PERMISSIONS[role].has(permission),
  );
}

export function hasAnyPermission(
  roleOrRoles: AppUserRoleInput,
  permissions: readonly AppPermission[],
) {
  return permissions.some((permission) =>
    hasPermission(
      roleOrRoles,
      permission,
    ),
  );
}

export function hasAllPermissions(
  roleOrRoles: AppUserRoleInput,
  permissions: readonly AppPermission[],
) {
  return permissions.every((permission) =>
    hasPermission(
      roleOrRoles,
      permission,
    ),
  );
}