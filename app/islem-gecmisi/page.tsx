import Link from "next/link";
import { requireAnyRole } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";

type AuditLog = {
  id: string;
  occurred_at: string;
  actor_user_id: string | null;
  action: string;
  entity_type: string;
  entity_id: string | null;
  summary: string;
  metadata: Record<string, unknown>;
};

type UserProfile = {
  id: string;
  full_name: string | null;
  role: string;
};

function formatDateTime(value: string) {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "Belirtilmemiş";
  }

  return new Intl.DateTimeFormat("tr-TR", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Europe/Berlin",
  }).format(date);
}

function actionLabel(action: string) {
  const labels: Record<string, string> = {
    facility_area_created: "Mekân alanı oluşturuldu",
    facility_booking_created: "Rezervasyon oluşturuldu",
    facility_booking_updated: "Rezervasyon güncellendi",
    facility_booking_cancelled: "Rezervasyon iptal edildi",
    student_created: "Öğrenci kaydedildi",
    student_deactivated: "Öğrenci pasife alındı",
    student_restored: "Öğrenci yeniden aktifleştirildi",
    teacher_created: "Yeni öğretmen kaydedildi",
    teacher_updated: "Öğretmen güncellendi",
    teacher_deactivated: "Öğretmen pasife alındı",
    teacher_restored: "Öğretmen yeniden aktifleştirildi",
    payment_cancelled: "Ödeme iptal edildi",
    payment_created: "Yeni ödeme kaydedildi",
    announcement_published: "Duyuru yayınlandı",
    announcement_draft_created: "Duyuru taslağı oluşturuldu",
    announcement_updated: "Duyuru güncellendi",
    announcement_archived: "Duyuru arşivlendi",
    announcement_copied_from_archive: "Arşivlenmiş duyuru yeni taslak olarak kopyalandı",
    announcement_restored_to_draft: "Duyuru taslağa geri alındı",
    board_position_created: "Yönetim görevi oluşturuldu",
    board_member_created: "Yönetim kurulu üyesi eklendi",
    board_assignment_created: "Yönetim görevi atandı",
    board_assignment_ended: "Yönetim görevi sonlandırıldı",
    user_created: "Yeni kullanıcı oluşturuldu",
    user_updated: "Kullanıcı güncellendi",
    finance_report_exported: "Finans raporu Excel olarak dışa aktarıldı",
    expense_created: "Yeni gider kaydedildi",
    expense_cancelled: "Gider iptal edildi",
    expense_updated: "Gider güncellendi",
    finance_opening_balance_saved: "Kasa/Banka başlangıç bakiyesi kaydedildi",
    expense_category_created: "Gider kategorisi oluşturuldu",
    expense_category_updated: "Gider kategorisi güncellendi",
    expense_category_activated: "Gider kategorisi aktif edildi",
    expense_category_deactivated: "Gider kategorisi pasife alındı",
    association_member_created: "Yeni üye kaydedildi",
    association_member_deleted: "Üye kaydı silindi",
    donor_created: "Yeni bağışçı kaydedildi",
    donor_deleted: "Bağışçı kaydı silindi",
    class_created: "Yeni sınıf oluşturuldu",
    class_updated: "Sınıf güncellendi",
    class_archived: "Sınıf arşive alındı",
    class_restored: "Sınıf yeniden aktifleştirildi",
    class_deleted: "Sınıf tamamen silindi",
    create: "Oluşturuldu",
    update: "Güncellendi",
    submit_for_approval: "Onaya gönderildi",
    approve: "Onaylandı",
    reject: "Reddedildi",
    activate: "Aktifleştirildi",
    deactivate: "Pasife alındı",
    delete: "Silindi",
    curriculum_lesson_preparation_saved: "Ders hazırlığı kaydedildi",
    curriculum_lesson_resource_added: "Ders kaynağı eklendi",
    curriculum_lesson_resource_deleted: "Ders kaynağı silindi",
    student_curriculum_assessments_saved:
      "Öğrenci gelişim değerlendirmeleri kaydedildi",
    student_memorization_progress_saved:
      "Öğrenci ezber takibi kaydedildi",
    student_quran_stage_progress_saved:
      "Elif-Bâ ve Kur’an’a geçiş takibi kaydedildi",
    student_quran_reading_saved:
      "Kur’an yüzüne okuma takibi kaydedildi",
    student_tajweed_progress_saved:
      "Öğrenci Tecvid takibi kaydedildi",
    calendar_event_draft_created: "Takvim taslağı oluşturuldu",
    calendar_event_draft_updated: "Takvim taslağı güncellendi",
    calendar_event_published: "Takvim etkinliği yayınlandı",
    calendar_event_cancelled: "Takvim etkinliği iptal edildi",
    student_family_campaign_draft_created:
  "Kampanya taslağı oluşturuldu",
student_family_campaign_draft_updated:
  "Kampanya taslağı güncellendi",
student_family_campaign_published:
  "Kampanya yayınlandı",
student_family_campaign_completed:
  "Kampanya tamamlandı",
student_family_campaign_archived:
  "Kampanya arşivlendi",  
  };

  return labels[action] ?? action;
}

function actionClassName(action: string) {
  const classes: Record<string, string> = {
    facility_area_created: "bg-blue-100 text-blue-800",
    facility_booking_created: "bg-emerald-100 text-emerald-800",
    facility_booking_updated: "bg-violet-100 text-violet-800",
    facility_booking_cancelled: "bg-red-100 text-red-800",
    student_created: "bg-emerald-100 text-emerald-800",
    student_deactivated: "bg-amber-100 text-amber-800",
    student_restored: "bg-emerald-100 text-emerald-800",
    teacher_created: "bg-emerald-100 text-emerald-800",
    teacher_updated: "bg-blue-100 text-blue-800",
    teacher_deactivated: "bg-amber-100 text-amber-800",
    teacher_restored: "bg-emerald-100 text-emerald-800",
    payment_cancelled: "bg-red-100 text-red-800",
    payment_created: "bg-emerald-100 text-emerald-800",
    announcement_published: "bg-emerald-100 text-emerald-800",
    announcement_draft_created: "bg-amber-100 text-amber-800",
    announcement_updated: "bg-blue-100 text-blue-800",
    announcement_archived: "bg-slate-200 text-slate-700",
    announcement_copied_from_archive: "bg-violet-100 text-violet-800",
    announcement_restored_to_draft: "bg-amber-100 text-amber-800",
    board_position_created: "bg-blue-100 text-blue-800",
    board_member_created: "bg-violet-100 text-violet-800",
    board_assignment_created: "bg-emerald-100 text-emerald-800",
    board_assignment_ended: "bg-red-100 text-red-800",
    user_created: "bg-emerald-100 text-emerald-800",
    user_updated: "bg-violet-100 text-violet-800",
    finance_report_exported: "bg-cyan-100 text-cyan-800",
    expense_created: "bg-red-100 text-red-800",
    expense_cancelled: "bg-slate-200 text-slate-700",
    finance_opening_balance_saved: "bg-cyan-100 text-cyan-800",
    expense_category_created: "bg-violet-100 text-violet-800",
    expense_category_updated: "bg-blue-100 text-blue-800",
    expense_category_activated: "bg-emerald-100 text-emerald-800",
    expense_category_deactivated: "bg-slate-200 text-slate-700",
    association_member_created: "bg-[#edf4f7] text-[#264253]",
    association_member_deleted: "bg-red-100 text-red-800",
    donor_created: "bg-violet-100 text-violet-800",
    donor_deleted: "bg-red-100 text-red-800",
    class_created: "bg-violet-100 text-violet-800",
    class_updated: "bg-blue-100 text-blue-800",
    class_archived: "bg-amber-100 text-amber-800",
    class_restored: "bg-emerald-100 text-emerald-800",
    class_deleted: "bg-red-100 text-red-800",
    create: "bg-emerald-100 text-emerald-800",
    update: "bg-blue-100 text-blue-800",
    submit_for_approval: "bg-amber-100 text-amber-800",
    approve: "bg-emerald-100 text-emerald-800",
    reject: "bg-red-100 text-red-800",
    activate: "bg-emerald-100 text-emerald-800",
    deactivate: "bg-amber-100 text-amber-800",
    delete: "bg-red-100 text-red-800",
    curriculum_lesson_preparation_saved: "bg-violet-100 text-violet-800",
    curriculum_lesson_resource_added: "bg-emerald-100 text-emerald-800",
    curriculum_lesson_resource_deleted: "bg-red-100 text-red-800",
    student_curriculum_assessments_saved:
      "bg-emerald-100 text-emerald-800",
    student_memorization_progress_saved:
      "bg-violet-100 text-violet-800",
    student_quran_stage_progress_saved:
      "bg-emerald-100 text-emerald-800",
    student_quran_reading_saved:
      "bg-cyan-100 text-cyan-800",
    student_tajweed_progress_saved:
      "bg-violet-100 text-violet-800",
    calendar_event_draft_created:
      "bg-amber-100 text-amber-800",
    calendar_event_draft_updated:
      "bg-blue-100 text-blue-800",
    calendar_event_published:
      "bg-emerald-100 text-emerald-800",
    calendar_event_cancelled:
      "bg-red-100 text-red-800",
      student_family_campaign_draft_created:
  "bg-amber-100 text-amber-800",
student_family_campaign_draft_updated:
  "bg-blue-100 text-blue-800",
student_family_campaign_published:
  "bg-emerald-100 text-emerald-800",
student_family_campaign_completed:
  "bg-cyan-100 text-cyan-800",
student_family_campaign_archived:
  "bg-slate-200 text-slate-700",
  };

  return classes[action] ?? "bg-slate-100 text-slate-700";
}

function entityLabel(entityType: string) {
  const labels: Record<string, string> = {
    facility_area: "Mekân alanı",
    facility_booking: "Mekân rezervasyonu",
    student: "Öğrenci",
    teacher: "Öğretmen",
    payment: "Ödeme",
    announcement: "Duyuru",
    board_position: "Yönetim görevi",
    board_member: "Yönetim kurulu üyesi",
    board_assignment: "Yönetim görevlendirmesi",
    user: "Kullanıcı hesabı",
    finance_report: "Finans raporu",
    expense: "Gider",
    finance_opening_balance: "Kasa/Banka başlangıç bakiyesi",
    expense_category: "Gider kategorisi",
    association_member: "Dernek üyesi",
    donor: "Bağışçı",
    class: "Sınıf",
    education_resource: "Kaynak",
    family_participation_item: "Aile katılım içeriği",
    curriculum_lesson_preparation: "Ders hazırlığı",
    curriculum_lesson_resource: "Ders kaynağı",
    class_curriculum_week_assessment:
      "Haftalık öğrenci değerlendirmeleri",
    student_memorization_progress: "Öğrenci ezber takibi",
    student_quran_stage_progress: "Elif-Bâ ve Kur’an’a geçiş",
    student_quran_reading: "Kur’an yüzüne okuma",
    student_tajweed_progress: "Öğrenci Tecvid takibi",
    calendar_event: "Takvim etkinliği",
    student_family_campaign:
  "Öğrenci & Aile Kampanyası",
  };

  return labels[entityType] ?? entityType;
}

export default async function AuditLogPage() {
  await requireAnyRole("admin");

  const { data, error } = await supabaseAdmin
    .from("audit_logs")
    .select(
      "id, occurred_at, actor_user_id, action, entity_type, entity_id, summary, metadata"
    )
    .order("occurred_at", { ascending: false })
    .limit(150);

  if (error) {
    console.error("[Audit kayıtları alınamadı]", error);
  }

  const logs = (data ?? []) as AuditLog[];

  const actorIds = Array.from(
    new Set(
      logs
        .map((log) => log.actor_user_id)
        .filter((id): id is string => Boolean(id))
    )
  );

  let profiles: UserProfile[] = [];

  if (actorIds.length > 0) {
    const { data: profileData, error: profileError } = await supabaseAdmin
      .from("user_profiles")
      .select("id, full_name, role")
      .in("id", actorIds);

    if (profileError) {
      console.error("[Audit kullanıcıları alınamadı]", profileError);
    }

    profiles = (profileData ?? []) as UserProfile[];
  }

  const profileById = new Map(
    profiles.map((profile) => [profile.id, profile])
  );

  return (
    <main className="min-h-screen bg-slate-100 p-6 text-slate-900 md:p-10">
      <div className="mx-auto max-w-6xl">
        <header className="mb-8 flex flex-col gap-5 rounded-3xl bg-white p-6 shadow-sm md:flex-row md:items-center md:justify-between">
          <div>
            <Link
              href="/"
              className="text-sm font-semibold text-blue-600 hover:underline"
            >
              ← Ana sayfaya dön
            </Link>

            <p className="mt-5 text-sm font-bold tracking-widest text-[#264253]">
              SİSTEM GÜVENLİĞİ
            </p>

            <h1 className="mt-2 text-3xl font-bold">İşlem Geçmişi</h1>

            <p className="mt-2 max-w-3xl text-slate-500">
              Sistemde gerçekleştirilen kritik işlemleri, işlemi yapan kullanıcı
              ve zaman bilgisiyle takip edebilirsin.
            </p>
          </div>

          <div className="rounded-2xl bg-[#edf4f7] px-5 py-4 text-[#264253]">
            <p className="text-xs font-bold tracking-widest">
              GÖSTERİLEN KAYIT
            </p>

            <p className="mt-1 text-3xl font-black">{logs.length}</p>
          </div>
        </header>

        {error && (
          <div className="mb-6 rounded-xl border border-red-200 bg-red-50 p-4 text-red-800">
            <p className="font-bold">İşlem geçmişi alınamadı.</p>
            <p className="mt-1 text-sm">
              VS Code terminalindeki hata mesajını kontrol et.
            </p>
          </div>
        )}

        <section className="rounded-3xl bg-white p-6 shadow-sm">
          <div className="border-b border-slate-200 pb-6">
            <p className="text-sm font-bold tracking-widest text-violet-600">
              AUDIT LOG
            </p>

            <h2 className="mt-2 text-2xl font-bold">
              Son Kritik İşlemler
            </h2>
          </div>

          {logs.length > 0 ? (
            <div className="mt-6 space-y-4">
              {logs.map((log) => {
                const actor = log.actor_user_id
                  ? profileById.get(log.actor_user_id)
                  : null;

                return (
                  <article
                    key={log.id}
                    className="rounded-2xl border border-slate-200 p-5"
                  >
                    <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                      <div>
                        <div className="flex flex-wrap items-center gap-3">
                          <span
                            className={`rounded-full px-3 py-1 text-xs font-bold ${actionClassName(
                              log.action
                            )}`}
                          >
                            {actionLabel(log.action)}
                          </span>

                          <span className="text-sm font-semibold text-slate-500">
                            {entityLabel(log.entity_type)}
                          </span>
                        </div>

                        <p className="mt-4 text-lg font-bold text-slate-900">
                          {log.summary}
                        </p>
                      </div>

                      <div className="rounded-xl bg-slate-50 px-4 py-3 text-sm sm:min-w-52">
                        <p className="text-xs font-bold tracking-widest text-slate-500">
                          İŞLEMİ YAPAN
                        </p>

                        <p className="mt-1 font-bold text-slate-800">
                          {actor?.full_name ?? "Sistem / eski kayıt"}
                        </p>

                        <p className="mt-2 text-slate-500">
                          {formatDateTime(log.occurred_at)}
                        </p>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          ) : (
            <div className="mt-6 rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-10 text-center text-slate-500">
              Henüz işlem geçmişi kaydı oluşmadı. Sistemde kritik bir işlem
gerçekleştirildiğinde burada görüntülenecek.
            </div>
          )}
        </section>
      </div>
    </main>
  );
}