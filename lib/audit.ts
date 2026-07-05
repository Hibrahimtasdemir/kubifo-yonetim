import "server-only";

import { supabaseAdmin } from "@/lib/supabase/admin";

type CreateAuditLogInput = {
  actorUserId: string | null;
  action: string;
  entityType: string;
  entityId?: string | null;
  summary: string;
  metadata?: Record<string, unknown>;
};

export async function createAuditLog({
  actorUserId,
  action,
  entityType,
  entityId = null,
  summary,
  metadata = {},
}: CreateAuditLogInput) {
  const { error } = await supabaseAdmin.from("audit_logs").insert({
    actor_user_id: actorUserId,
    action,
    entity_type: entityType,
    entity_id: entityId,
    summary,
    metadata,
  });

  if (error) {
    console.error("[Audit log kaydedilemedi]", {
      code: error.code,
      message: error.message,
      details: error.details,
    });
  }
}