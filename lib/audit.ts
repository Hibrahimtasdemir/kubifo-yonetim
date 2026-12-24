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

const SENSITIVE_METADATA_KEYS = new Set([
  "first_name",
  "last_name",
  "full_name",
  "display_name",
  "student_name",
  "previous_student_name",
  "payer_name",
  "recipient_name",
  "contact_person_name",
  "account_holder",
  "email",
  "email_address",
  "phone",
  "street_address",
  "postal_code",
  "city",
  "birth_date",
  "school_name",
  "member_number",
  "joined_date",
  "note",
  "notes",
  "teacher_note",
  "review_note",
  "reviewnote",
  "reason",
  "inactive_reason",
  "previous_inactive_reason",
  "deletion_reason",
  "cancellation_reason",
  "failure_message",
  "description",
  "bic",
  "bank_name",
  "mandate_place",
  "user_agent",
  "endpoint",
  "auth",
  "url",
  "original_file_name",
  "file_name",
  "filename",
  "ip",
  "ip_address",
]);

const SAFE_PERSONAL_SUMMARIES: Record<string, string> = {
  association_member_created: "Üye kaydı oluşturuldu.",
  association_member_deleted: "Üye kaydı silme veya arşivleme işlemi gerçekleştirildi.",
  association_member_iban_revealed:
    "Yetkili kullanıcı üye IBAN bilgisini görüntüledi.",
  association_member_sepa_replaced: "Üye SEPA mandatı güncellendi.",
  donor_created: "Bağışçı kaydı oluşturuldu.",
  donor_deleted: "Bağışçı kaydı silme veya arşivleme işlemi gerçekleştirildi.",
  board_member_created: "Yönetim kurulu üyesi kaydı oluşturuldu.",
  board_assignment_created: "Yönetim kurulu görevlendirmesi oluşturuldu.",
  board_assignment_ended: "Yönetim kurulu görevlendirmesi sonlandırıldı.",
  payment_created: "Ödeme kaydı oluşturuldu.",
  payment_cancelled: "Ödeme kaydı iptal edildi.",
  expense_document_uploaded: "Gider belgesi yüklendi.",
  expense_document_deleted: "Gider belgesi silindi.",
  curriculum_drive_folder_linked:
    "Müfredat haftasına resmî Drive klasörü bağlandı.",
  curriculum_drive_folder_removed:
    "Müfredat haftasının resmî Drive klasörü kaldırıldı.",
  curriculum_drive_folders_bulk_linked:
    "Müfredat haftalarının resmî Drive klasörleri toplu olarak bağlandı.",
  email_campaign_draft_created: "E-posta kampanya taslağı oluşturuldu.",
  email_campaign_sent: "E-posta kampanyası gönderildi.",
  email_campaign_partially_sent:
    "E-posta kampanyası kısmen gönderildi.",
  email_campaign_send_failed:
    "E-posta kampanyası gönderilemedi.",
  student_created: "Öğrenci kaydı oluşturuldu.",
  student_deactivated: "Öğrenci kaydı pasife alındı.",
  student_restored: "Öğrenci kaydı yeniden aktifleştirildi.",
  student_registration_updated: "Öğrenci kayıt bilgileri güncellendi.",
  student_class_updated: "Öğrencinin sınıf kaydı güncellendi.",
  student_permanently_deleted: "Öğrenci kaydı kalıcı olarak silindi.",
  student_archived_from_delete_check:
    "Öğrenci silme kontrolünden pasife alındı.",
  student_curriculum_assessments_saved:
    "Öğrenci müfredat değerlendirmeleri kaydedildi.",
  class_attendance_saved: "Sınıf yoklaması kaydedildi.",
  student_memorization_progress_saved:
    "Öğrenci ezber takibi güncellendi.",
  student_quran_stage_progress_saved:
    "Öğrenci Elif-Bâ ve Kur’an ilerleme takibi güncellendi.",
  student_quran_reading_saved:
    "Öğrenci Kur’an yüzüne okuma takibi güncellendi.",
  student_tajweed_progress_saved:
    "Öğrenci Tecvid takibi güncellendi.",
  teacher_created: "Öğretmen kaydı oluşturuldu.",
  teacher_deactivated: "Öğretmen kaydı pasife alındı.",
  teacher_restored: "Öğretmen kaydı yeniden aktifleştirildi.",
  teacher_updated: "Öğretmen kaydı güncellendi.",
  teacher_deleted: "Öğretmen kaydı silindi.",
  user_created: "Kullanıcı hesabı oluşturuldu.",
  user_updated: "Kullanıcı hesabı güncellendi.",
  association_project_created:
  "Yeni proje oluşturuldu.",

association_project_updated:
  "Proje bilgileri güncellendi.",

association_project_archived:
  "Proje arşivlendi.",

association_project_restored:
  "Proje yeniden aktifleştirildi.",

association_project_member_added:
  "Proje ekibine yeni kişi eklendi.",

association_project_member_updated:
  "Proje ekip üyesi güncellendi.",

association_project_member_deactivated:
  "Proje ekip üyesi pasife alındı.",

association_project_document_uploaded:
  "Projeye yeni belge yüklendi.",

association_project_document_updated:
  "Proje belgesi güncellendi.",

association_project_document_deleted:
  "Proje belgesi silindi.",
  curriculum_week_resource_linked:
  "Müfredat haftasına merkezi kaynak bağlandı.",
curriculum_week_resource_updated:
  "Müfredat haftasının kaynak eşleştirmesi güncellendi.",
curriculum_week_resource_removed:
  "Müfredat haftasından merkezi kaynak kaldırıldı.",

class_curriculum_week_resource_linked:
  "Sınıf haftasına özel kaynak bağlandı.",
class_curriculum_week_resource_updated:
  "Sınıf haftasının kaynak eşleştirmesi güncellendi.",
class_curriculum_week_resource_removed:
  "Sınıf haftasından özel kaynak kaldırıldı.",
};

function normalizeMetadataKey(key: string) {
  return key
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .toLowerCase();
}

function isSafeIbanMetadataKey(key: string) {
  return /(^|_)iban_(last4|country_code)$/.test(key);
}

function isSensitiveMetadataKey(key: string) {
  const normalizedKey = normalizeMetadataKey(key);

  if (isSafeIbanMetadataKey(normalizedKey)) {
    return false;
  }

  if (normalizedKey.includes("iban")) {
    return true;
  }

  if (SENSITIVE_METADATA_KEYS.has(normalizedKey)) {
    return true;
  }

  if (
    /(^|_)(name|title|note|notes|reason|description|message|email|phone|address|user_agent|endpoint|url|file_name|filename)$/.test(
      normalizedKey,
    )
  ) {
    return true;
  }

  return /(^|_)(password|secret|token)($|_)/.test(normalizedKey);
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return (
    typeof value === "object" &&
    value !== null &&
    !Array.isArray(value) &&
    Object.prototype.toString.call(value) === "[object Object]"
  );
}

function sanitizeAuditValue(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map((item) => sanitizeAuditValue(item));
  }

  if (!isPlainObject(value)) {
    return value;
  }

  return Object.fromEntries(
    Object.entries(value)
      .filter(([key]) => !isSensitiveMetadataKey(key))
      .map(([key, nestedValue]) => [
        key,
        sanitizeAuditValue(nestedValue),
      ]),
  );
}

function sanitizeAuditMetadata(metadata: Record<string, unknown>) {
  return sanitizeAuditValue(metadata) as Record<string, unknown>;
}

function sanitizeAuditSummary(
  action: string,
  entityType: string,
) {
  if (
    action === "create" &&
    entityType === "education_resource"
  ) {
    return "Kaynak oluşturuldu.";
  }

  if (
    action === "delete" &&
    entityType === "education_resource"
  ) {
    return "Kaynak silindi.";
  }

  return (
    SAFE_PERSONAL_SUMMARIES[action] ??
    "İşlem gerçekleştirildi."
  );
}

export async function createAuditLog({
  actorUserId,
  action,
  entityType,
  entityId = null,
  summary: _summary,
  metadata = {},
}: CreateAuditLogInput) {
  void _summary;

  const { error } = await supabaseAdmin.from("audit_logs").insert({
    actor_user_id: actorUserId,
    action,
    entity_type: entityType,
    entity_id: entityId,
    summary: sanitizeAuditSummary(action, entityType),
    metadata: sanitizeAuditMetadata(metadata),
  });

  if (error) {
    console.error("[Audit log kaydedilemedi]", {
      code: error.code,
      message: error.message,
      details: error.details,
    });
  }
}
