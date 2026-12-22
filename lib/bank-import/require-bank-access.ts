import "server-only";

import { redirect } from "next/navigation";

import {
  requirePermission,
} from "@/lib/auth";

import {
  getActivePortalRole,
} from "@/lib/active-portal-view";

export async function requireBankAccess() {

  const user = await requirePermission(
    "finance.bankImport.manage"
  );

  const activeRole =
    await getActivePortalRole(user);

  if (
    (activeRole !== "admin" &&
      activeRole !== "finance") ||
    !user.roles.includes(activeRole)
  ) {
    redirect("/yetkisiz");
  }

  return user;
}