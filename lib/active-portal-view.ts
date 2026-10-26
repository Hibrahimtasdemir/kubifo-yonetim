import "server-only";

import { cookies } from "next/headers";
import type { AppUser } from "@/lib/auth";
import type { AppUserRole } from "@/lib/permissions";

/** Preference, never an authorization source. */
export async function getActivePortalRole(user: AppUser): Promise<AppUserRole> {
  const fallback = user.roles.includes(user.role)
    ? user.role
    : user.roles.find((role) => role !== "pending") ?? "pending";

  const raw = (await cookies()).get("kubifo_active_view")?.value;
  if (!raw) return fallback;

  // Stored as <user-id>:<role>. Ignore preferences from other accounts.
  const prefix = `${user.id}:`;
  if (!raw.startsWith(prefix)) return fallback;
  const candidate = raw.slice(prefix.length);

  // The server must not trust a client-editable cookie without validation.
  if (
    candidate !== "pending" &&
    user.roles.some((role) => role === candidate)
  ) {
    return candidate as AppUserRole;
  }

  return fallback;
}
