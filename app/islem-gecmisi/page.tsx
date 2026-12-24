import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { requireAnyRole } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase/admin";

type AppLocale = "tr" | "de";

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

const actionLabels: Record<AppLocale, Record<string, string>> = {
  tr: {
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
    teacher_deleted: "Öğretmen tamamen silindi",
    payment_cancelled: "Ödeme iptal edildi",
    payment_created: "Yeni ödeme kaydedildi",
    announcement_published: "Duyuru yayınlandı",
    announcement_draft_created: "Duyuru taslağı oluşturuldu",
    announcement_updated: "Duyuru güncellendi",
    announcement_archived: "Duyuru arşivlendi",
    announcement_copied_from_archive:
      "Arşivlenmiş duyuru yeni taslak olarak kopyalandı",
    announcement_restored_to_draft: "Duyuru taslağa geri alındı",
    board_position_created: "Yönetim görevi oluşturuldu",
    board_member_created: "Yönetim kurulu üyesi eklendi",
    board_assignment_created: "Yönetim görevi atandı",
    board_assignment_ended: "Yönetim görevi sonlandırıldı",
    board_meeting_minute_created: "Yönetim kurulu protokolü eklendi",
    school_breaks_saved: "NRW tatilleri kaydedildi",
    academic_year_status_updated: "Eğitim yılı durumu güncellendi",
    academic_year_created: "Eğitim yılı oluşturuldu",
    school_break_updated: "Tatil kaydı güncellendi",
    education_fee_plan_created: "Ücret tarifesi oluşturuldu",
    email_test_accepted: "Test e-postası kabul edildi",
    email_test_sent: "Test e-postası gönderildi",
    email_campaign_draft_created: "E-posta kampanya taslağı oluşturuldu",
    user_created: "Yeni kullanıcı oluşturuldu",
    user_updated: "Kullanıcı güncellendi",
    finance_report_exported: "Finans raporu Excel olarak dışa aktarıldı",
    expense_created: "Yeni gider kaydedildi",
    expense_cancelled: "Gider iptal edildi",
    expense_updated: "Gider güncellendi",
    finance_opening_balance_saved: "Kasa/Banka başlangıç bakiyesi kaydedildi",
    finance_account_created: "Kasa/Banka hesabı oluşturuldu",
    finance_account_reactivated: "Kasa/Banka hesabı yeniden etkinleştirildi",
    expense_category_created: "Gider kategorisi oluşturuldu",
    expense_category_updated: "Gider kategorisi güncellendi",
    expense_category_activated: "Gider kategorisi aktif edildi",
    expense_category_deactivated: "Gider kategorisi pasife alındı",
    association_member_created: "Yeni üye kaydedildi",
    association_member_deleted: "Üye kaydı silindi",
    association_member_iban_revealed: "Üye IBAN bilgisi görüntülendi",
    donor_created: "Yeni bağışçı kaydedildi",
    donor_deleted: "Bağışçı kaydı silindi",
    class_attendance_saved: "Yoklama kaydedildi",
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
    student_quran_reading_saved: "Kur’an yüzüne okuma takibi kaydedildi",
    student_tajweed_progress_saved: "Öğrenci Tecvid takibi kaydedildi",
    calendar_event_draft_created: "Takvim taslağı oluşturuldu",
    calendar_event_draft_updated: "Takvim taslağı güncellendi",
    calendar_event_published: "Takvim etkinliği yayınlandı",
    calendar_event_cancelled: "Takvim etkinliği iptal edildi",
    student_family_campaign_draft_created: "Kampanya taslağı oluşturuldu",
    student_family_campaign_draft_updated: "Kampanya taslağı güncellendi",
    student_family_campaign_published: "Kampanya yayınlandı",
    student_family_campaign_completed: "Kampanya tamamlandı",
    student_family_campaign_archived: "Kampanya arşivlendi",
    association_project_created: "Yeni proje oluşturuldu",
association_project_updated: "Proje güncellendi",
association_project_archived: "Proje arşivlendi",
association_project_restored: "Proje yeniden aktifleştirildi",

association_project_member_added: "Proje ekip üyesi eklendi",
association_project_member_updated: "Proje ekip üyesi güncellendi",
association_project_member_deactivated: "Proje ekip üyesi pasife alındı",

association_project_document_uploaded: "Proje belgesi yüklendi",
association_project_document_updated: "Proje belgesi güncellendi",
association_project_document_deleted: "Proje belgesi silindi",
    class_teacher_assigned: "Sınıfa öğretmen atandı",
    curriculum_drive_folder_linked: "Müfredat haftasına Drive klasörü bağlandı",
    curriculum_drive_folders_bulk_linked: "Müfredat Drive klasörleri toplu bağlandı",
    curriculum_week_resource_linked:
  "Müfredat haftasına kaynak bağlandı",
curriculum_week_resource_updated:
  "Müfredat kaynak eşleştirmesi güncellendi",
curriculum_week_resource_removed:
  "Müfredat haftasından kaynak kaldırıldı",

class_curriculum_week_resource_linked:
  "Sınıfa özel kaynak bağlandı",
class_curriculum_week_resource_updated:
  "Sınıf kaynak eşleştirmesi güncellendi",
class_curriculum_week_resource_removed:
  "Sınıfa özel kaynak kaldırıldı",
    email_campaign_sent: "E-posta kampanyası gönderildi",
    expense_document_uploaded: "Gider belgesi yüklendi",
    finance_year_end_report_exported: "Yıl sonu finans raporu dışa aktarıldı",
    guardian_auth_soft_deleted: "Veli kullanıcı hesabı kapatıldı",
    guardian_profile_anonymized: "Veli profili anonimleştirildi",
    student_special_category_legacy_review_queued:
      "Özel kategori kaydı inceleme kuyruğuna alındı",
    student_special_category_write_review_queued:
      "Özel kategori yazma işlemi inceleme kuyruğuna alındı",
  },
  de: {
    facility_area_created: "Raum angelegt",
    facility_booking_created: "Reservierung erstellt",
    facility_booking_updated: "Reservierung aktualisiert",
    facility_booking_cancelled: "Reservierung storniert",
    student_created: "Schüler angelegt",
    student_deactivated: "Schüler deaktiviert",
    student_restored: "Schüler reaktiviert",
    teacher_created: "Lehrkraft angelegt",
    teacher_updated: "Lehrkraft aktualisiert",
    teacher_deactivated: "Lehrkraft deaktiviert",
    teacher_restored: "Lehrkraft reaktiviert",
    teacher_deleted: "Lehrkraft endgültig gelöscht",
    payment_cancelled: "Zahlung storniert",
    payment_created: "Zahlung erfasst",
    announcement_published: "Mitteilung veröffentlicht",
    announcement_draft_created: "Mitteilungsentwurf erstellt",
    announcement_updated: "Mitteilung aktualisiert",
    announcement_archived: "Mitteilung archiviert",
    announcement_copied_from_archive:
      "Archivierte Mitteilung als neuer Entwurf kopiert",
    announcement_restored_to_draft: "Mitteilung als Entwurf wiederhergestellt",
    board_position_created: "Vorstandsamt angelegt",
    board_member_created: "Vorstandsmitglied hinzugefügt",
    board_assignment_created: "Vorstandsaufgabe zugewiesen",
    board_assignment_ended: "Vorstandsaufgabe beendet",
    board_meeting_minute_created: "Vorstandsprotokoll hinzugefügt",
    school_breaks_saved: "NRW-Schulferien gespeichert",
    academic_year_status_updated: "Schuljahresstatus aktualisiert",
    academic_year_created: "Schuljahr angelegt",
    school_break_updated: "Schulferien-Eintrag aktualisiert",
    education_fee_plan_created: "Beitragstarif angelegt",
    email_test_accepted: "Test-E-Mail angenommen",
    email_test_sent: "Test-E-Mail gesendet",
    email_campaign_draft_created: "E-Mail-Kampagnenentwurf erstellt",
    user_created: "Benutzer angelegt",
    user_updated: "Benutzer aktualisiert",
    finance_report_exported: "Finanzbericht als Excel exportiert",
    expense_created: "Ausgabe erfasst",
    expense_cancelled: "Ausgabe storniert",
    expense_updated: "Ausgabe aktualisiert",
    finance_opening_balance_saved: "Kassen-/Bankanfangsbestand gespeichert",
    finance_account_created: "Kassen-/Bankkonto angelegt",
    finance_account_reactivated: "Kassen-/Bankkonto wieder aktiviert",
    expense_category_created: "Ausgabenkategorie angelegt",
    expense_category_updated: "Ausgabenkategorie aktualisiert",
    expense_category_activated: "Ausgabenkategorie aktiviert",
    expense_category_deactivated: "Ausgabenkategorie deaktiviert",
    association_member_created: "Mitglied angelegt",
    association_member_deleted: "Mitglied gelöscht",
    association_member_iban_revealed: "Mitglieder-IBAN angezeigt",
    donor_created: "Spender angelegt",
    donor_deleted: "Spender gelöscht",
    class_attendance_saved: "Anwesenheit gespeichert",
    class_created: "Klasse angelegt",
    class_updated: "Klasse aktualisiert",
    class_archived: "Klasse archiviert",
    class_restored: "Klasse reaktiviert",
    class_deleted: "Klasse endgültig gelöscht",
    create: "Erstellt",
    update: "Aktualisiert",
    submit_for_approval: "Zur Freigabe eingereicht",
    approve: "Freigegeben",
    reject: "Abgelehnt",
    activate: "Aktiviert",
    deactivate: "Deaktiviert",
    delete: "Gelöscht",
    curriculum_lesson_preparation_saved: "Unterrichtsvorbereitung gespeichert",
    curriculum_lesson_resource_added: "Unterrichtsmaterial hinzugefügt",
    curriculum_lesson_resource_deleted: "Unterrichtsmaterial gelöscht",
    student_curriculum_assessments_saved:
      "Schülerbewertung zum Lehrplan gespeichert",
    student_memorization_progress_saved:
      "Lernfortschritt beim Auswendiglernen gespeichert",
    student_quran_stage_progress_saved:
      "Fortschritt beim Übergang zu Elif-Bâ und Koran gespeichert",
    student_quran_reading_saved: "Koran-Lesefortschritt gespeichert",
    student_tajweed_progress_saved: "Tadschwid-Fortschritt gespeichert",
    calendar_event_draft_created: "Kalenderentwurf erstellt",
    calendar_event_draft_updated: "Kalenderentwurf aktualisiert",
    calendar_event_published: "Kalendereintrag veröffentlicht",
    calendar_event_cancelled: "Kalendereintrag abgesagt",
    student_family_campaign_draft_created: "Kampagnenentwurf erstellt",
    student_family_campaign_draft_updated: "Kampagnenentwurf aktualisiert",
    student_family_campaign_published: "Kampagne veröffentlicht",
    student_family_campaign_completed: "Kampagne abgeschlossen",
    student_family_campaign_archived: "Kampagne archiviert",
    association_project_created: "Projekt erstellt",
association_project_updated: "Projekt aktualisiert",
association_project_archived: "Projekt archiviert",
association_project_restored: "Projekt reaktiviert",

association_project_member_added: "Projektmitglied hinzugefügt",
association_project_member_updated: "Projektmitglied aktualisiert",
association_project_member_deactivated: "Projektmitglied deaktiviert",

association_project_document_uploaded: "Projektdokument hochgeladen",
association_project_document_updated: "Projektdokument aktualisiert",
association_project_document_deleted: "Projektdokument gelöscht",
    class_teacher_assigned: "Lehrkraft einer Klasse zugewiesen",
    curriculum_drive_folder_linked: "Drive-Ordner mit Lehrplanwoche verknüpft",
    curriculum_drive_folders_bulk_linked:
      "Drive-Ordner für Lehrplanwochen gesammelt verknüpft",
      curriculum_week_resource_linked:
  "Material mit Lehrplanwoche verknüpft",
curriculum_week_resource_updated:
  "Lehrplan-Materialzuordnung aktualisiert",
curriculum_week_resource_removed:
  "Material aus Lehrplanwoche entfernt",

class_curriculum_week_resource_linked:
  "Klassenspezifisches Material verknüpft",
class_curriculum_week_resource_updated:
  "Klassen-Materialzuordnung aktualisiert",
class_curriculum_week_resource_removed:
  "Klassenspezifisches Material entfernt",
    email_campaign_sent: "E-Mail-Kampagne gesendet",
    expense_document_uploaded: "Ausgabenbeleg hochgeladen",
    finance_year_end_report_exported: "Jahresfinanzbericht exportiert",
    guardian_auth_soft_deleted: "Eltern-/Erziehungsberechtigtenkonto deaktiviert",
    guardian_profile_anonymized:
      "Eltern-/Erziehungsberechtigtenprofil anonymisiert",
    student_special_category_legacy_review_queued:
      "Bestehender Spezialkategorie-Eintrag zur Prüfung vorgemerkt",
    student_special_category_write_review_queued:
      "Spezialkategorie-Schreibvorgang zur Prüfung vorgemerkt",
  },
};

const entityLabels: Record<AppLocale, Record<string, string>> = {
  tr: {
    facility_area: "Mekân alanı",
    facility_booking: "Mekân rezervasyonu",
    student: "Öğrenci",
    teacher: "Öğretmen",
    payment: "Ödeme",
    announcement: "Duyuru",
    board_position: "Yönetim görevi",
    board_member: "Yönetim kurulu üyesi",
    board_assignment: "Yönetim görevlendirmesi",
    board_meeting_minute: "Yönetim kurulu protokolü",
    academic_year: "Eğitim yılı",
    school_break: "Okul tatili",
    education_fee_plan: "Ücret tarifesi",
    email_delivery_test: "E-posta teslimat testi",
    email_campaign: "E-posta kampanyası",
    user: "Kullanıcı hesabı",
    finance_report: "Finans raporu",
    expense: "Gider",
    finance_opening_balance: "Kasa/Banka başlangıç bakiyesi",
    finance_account: "Kasa/Banka hesabı",
    expense_category: "Gider kategorisi",
    association_member: "Dernek üyesi",
    donor: "Bağışçı",
    class_attendance: "Sınıf yoklaması",
    class: "Sınıf",
    education_resource: "Kaynak",
    family_participation_item: "Aile katılım içeriği",
    curriculum_lesson_preparation: "Ders hazırlığı",
    curriculum_lesson_resource: "Ders kaynağı",
    class_curriculum_week_assessment: "Haftalık öğrenci değerlendirmeleri",
    student_memorization_progress: "Öğrenci ezber takibi",
    student_quran_stage_progress: "Elif-Bâ ve Kur’an’a geçiş",
    student_quran_reading: "Kur’an yüzüne okuma",
    student_tajweed_progress: "Öğrenci Tecvid takibi",
    calendar_event: "Takvim etkinliği",
    student_family_campaign: "Öğrenci & Aile Kampanyası",
    association_project: "Proje",
project: "Proje",
project_member: "Proje ekip üyesi",
project_document: "Proje belgesi",
    class_teacher_assignment: "Sınıf öğretmen ataması",
    curriculum_week: "Müfredat haftası",
    curriculum_program: "Müfredat programı",
    expense_document: "Gider belgesi",
    finance_year_end_report: "Yıl sonu finans raporu",
    guardian: "Veli hesabı",
    student_special_category_authorization: "Özel kategori yetkilendirmesi",
    curriculum_week_resource_link:
  "Müfredat kaynak eşleştirmesi",
class_curriculum_week_resource_link:
  "Sınıf kaynak eşleştirmesi",
  },
  de: {
    facility_area: "Raum",
    facility_booking: "Raumreservierung",
    student: "Schüler",
    teacher: "Lehrkraft",
    payment: "Zahlung",
    announcement: "Mitteilung",
    board_position: "Vorstandsamt",
    board_member: "Vorstandsmitglied",
    board_assignment: "Vorstandszuweisung",
    board_meeting_minute: "Vorstandsprotokoll",
    academic_year: "Schuljahr",
    school_break: "Schulferien",
    education_fee_plan: "Beitragstarif",
    email_delivery_test: "E-Mail-Zustellungstest",
    email_campaign: "E-Mail-Kampagne",
    user: "Benutzerkonto",
    finance_report: "Finanzbericht",
    expense: "Ausgabe",
    finance_opening_balance: "Kassen-/Bankanfangsbestand",
    finance_account: "Kassen-/Bankkonto",
    expense_category: "Ausgabenkategorie",
    association_member: "Vereinsmitglied",
    donor: "Spender",
    class_attendance: "Klassenanwesenheit",
    class: "Klasse",
    education_resource: "Material",
    family_participation_item: "Familienbeteiligung",
    curriculum_lesson_preparation: "Unterrichtsvorbereitung",
    curriculum_lesson_resource: "Unterrichtsmaterial",
    class_curriculum_week_assessment: "Wöchentliche Schülerbewertungen",
    student_memorization_progress: "Auswendiglernfortschritt",
    student_quran_stage_progress: "Elif-Bâ-/Koran-Übergang",
    student_quran_reading: "Koranlesen",
    student_tajweed_progress: "Tadschwid-Fortschritt",
    calendar_event: "Kalendereintrag",
    student_family_campaign: "Schüler- & Familienkampagne",
    association_project: "Projekt",
project: "Projekt",
project_member: "Projektmitglied",
project_document: "Projektdokument",
    class_teacher_assignment: "Klassen-Lehrkraftzuweisung",
    curriculum_week: "Lehrplanwoche",
    curriculum_program: "Lehrplanprogramm",
    expense_document: "Ausgabenbeleg",
    finance_year_end_report: "Jahresfinanzbericht",
    guardian: "Eltern-/Erziehungsberechtigtenkonto",
    student_special_category_authorization: "Spezialkategorie-Berechtigung",
    curriculum_week_resource_link:
  "Lehrplan-Materialzuordnung",
class_curriculum_week_resource_link:
  "Klassen-Materialzuordnung",
  },
};

const uiCopy = {
  tr: {
    unspecified: "Belirtilmemiş",
    back: "← Ana sayfaya dön",
    title: "İşlem Geçmişi",
    description:
      "Sistemde gerçekleştirilen kritik işlemleri, işlemi yapan kullanıcı ve zaman bilgisiyle takip edebilirsin.",
    shown: "TOPLAM KAYIT",
    pagination: "İşlem geçmişi sayfaları",
    firstPage: "İlk",
    previousPage: "Önceki",
    nextPage: "Sonraki",
    lastPage: "Son",
    loadError: "İşlem geçmişi alınamadı.",
    loadErrorDescription: "VS Code terminalindeki hata mesajını kontrol et.",
    sectionEyebrow: "AUDIT LOG",
    sectionTitle: "Son Kritik İşlemler",
    actor: "İŞLEMİ YAPAN",
    systemActor: "Sistem / eski kayıt",
    empty:
      "Henüz işlem geçmişi kaydı oluşmadı. Sistemde kritik bir işlem gerçekleştirildiğinde burada görüntülenecek.",
  },
  de: {
    unspecified: "Nicht angegeben",
    back: "← Zurück zur Startseite",
    title: "Aktivitätsverlauf",
    description:
      "Kritische Vorgänge im System mit ausführendem Benutzer und Zeitpunkt nachvollziehen.",
    shown: "EINTRÄGE GESAMT",
    pagination: "Seiten des Aktivitätsverlaufs",
    firstPage: "Erste",
    previousPage: "Zurück",
    nextPage: "Weiter",
    lastPage: "Letzte",
    loadError: "Der Aktivitätsverlauf konnte nicht geladen werden.",
    loadErrorDescription: "Bitte prüfe die Fehlermeldung im VS-Code-Terminal.",
    sectionEyebrow: "AUDIT LOG",
    sectionTitle: "Letzte kritische Vorgänge",
    actor: "AUSGEFÜHRT VON",
    systemActor: "System / älterer Eintrag",
    empty:
      "Noch keine Einträge im Aktivitätsverlauf. Kritische Vorgänge werden hier angezeigt, sobald sie im System ausgeführt werden.",
  },
} as const;

function formatDateTime(value: string, locale: AppLocale) {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return uiCopy[locale].unspecified;
  }

  return new Intl.DateTimeFormat(locale === "de" ? "de-DE" : "tr-TR", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Europe/Berlin",
  }).format(date);
}

function actionLabel(action: string, locale: AppLocale) {
  return (
    actionLabels[locale][action] ??
    (locale === "de" ? "Sonstiger Vorgang" : "Diğer işlem")
  );
}
function contextualActionLabel(
  action: string,
  entityType: string,
  locale: AppLocale,
) {
  if (entityType === "education_resource") {
    if (action === "create") {
      return locale === "de"
        ? "Material erstellt"
        : "Kaynak oluşturuldu";
    }

    if (action === "delete") {
      return locale === "de"
        ? "Material gelöscht"
        : "Kaynak silindi";
    }
  }

  return actionLabel(action, locale);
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
    teacher_deleted: "bg-red-100 text-red-800",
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
    board_meeting_minute_created: "bg-emerald-100 text-emerald-800",
    school_breaks_saved: "bg-emerald-100 text-emerald-800",
    academic_year_status_updated: "bg-blue-100 text-blue-800",
    academic_year_created: "bg-emerald-100 text-emerald-800",
    school_break_updated: "bg-blue-100 text-blue-800",
    education_fee_plan_created: "bg-cyan-100 text-cyan-800",
    email_test_accepted: "bg-emerald-100 text-emerald-800",
    email_test_sent: "bg-cyan-100 text-cyan-800",
    email_campaign_draft_created: "bg-amber-100 text-amber-800",
    user_created: "bg-emerald-100 text-emerald-800",
    user_updated: "bg-violet-100 text-violet-800",
    finance_report_exported: "bg-cyan-100 text-cyan-800",
    expense_created: "bg-red-100 text-red-800",
    expense_cancelled: "bg-slate-200 text-slate-700",
    expense_updated: "bg-blue-100 text-blue-800",
    finance_opening_balance_saved: "bg-cyan-100 text-cyan-800",
    finance_account_created: "bg-emerald-100 text-emerald-800",
    finance_account_reactivated: "bg-cyan-100 text-cyan-800",
    expense_category_created: "bg-violet-100 text-violet-800",
    expense_category_updated: "bg-blue-100 text-blue-800",
    expense_category_activated: "bg-emerald-100 text-emerald-800",
    expense_category_deactivated: "bg-slate-200 text-slate-700",
    association_member_created: "bg-[#edf4f7] text-[#264253]",
    association_member_deleted: "bg-red-100 text-red-800",
    association_member_iban_revealed: "bg-amber-100 text-amber-800",
    donor_created: "bg-violet-100 text-violet-800",
    donor_deleted: "bg-red-100 text-red-800",
    class_attendance_saved: "bg-blue-100 text-blue-800",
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
    student_curriculum_assessments_saved: "bg-emerald-100 text-emerald-800",
    student_memorization_progress_saved: "bg-violet-100 text-violet-800",
    student_quran_stage_progress_saved: "bg-emerald-100 text-emerald-800",
    student_quran_reading_saved: "bg-cyan-100 text-cyan-800",
    student_tajweed_progress_saved: "bg-violet-100 text-violet-800",
    calendar_event_draft_created: "bg-amber-100 text-amber-800",
    calendar_event_draft_updated: "bg-blue-100 text-blue-800",
    calendar_event_published: "bg-emerald-100 text-emerald-800",
    calendar_event_cancelled: "bg-red-100 text-red-800",
    student_family_campaign_draft_created: "bg-amber-100 text-amber-800",
    student_family_campaign_draft_updated: "bg-blue-100 text-blue-800",
    student_family_campaign_published: "bg-emerald-100 text-emerald-800",
    student_family_campaign_completed: "bg-cyan-100 text-cyan-800",
    student_family_campaign_archived: "bg-slate-200 text-slate-700",
    association_project_created: "bg-emerald-100 text-emerald-800",
    association_project_updated: "bg-blue-100 text-blue-800",
    association_project_archived: "bg-amber-100 text-amber-800",
    association_project_restored: "bg-emerald-100 text-emerald-800",
    association_project_member_added: "bg-emerald-100 text-emerald-800",
    association_project_member_updated: "bg-blue-100 text-blue-800",
    association_project_member_deactivated: "bg-amber-100 text-amber-800",
    association_project_document_uploaded: "bg-cyan-100 text-cyan-800",
    association_project_document_updated: "bg-blue-100 text-blue-800",
    association_project_document_deleted: "bg-red-100 text-red-800",
    class_teacher_assigned: "bg-violet-100 text-violet-800",
    curriculum_drive_folder_linked: "bg-cyan-100 text-cyan-800",
    curriculum_drive_folders_bulk_linked: "bg-cyan-100 text-cyan-800",
    email_campaign_sent: "bg-emerald-100 text-emerald-800",
    expense_document_uploaded: "bg-cyan-100 text-cyan-800",
    finance_year_end_report_exported: "bg-cyan-100 text-cyan-800",
    guardian_auth_soft_deleted: "bg-amber-100 text-amber-800",
    guardian_profile_anonymized: "bg-violet-100 text-violet-800",
    student_special_category_legacy_review_queued: "bg-amber-100 text-amber-800",
    student_special_category_write_review_queued: "bg-amber-100 text-amber-800",
    curriculum_week_resource_linked:
  "bg-emerald-100 text-emerald-800",
curriculum_week_resource_updated:
  "bg-blue-100 text-blue-800",
curriculum_week_resource_removed:
  "bg-red-100 text-red-800",

class_curriculum_week_resource_linked:
  "bg-emerald-100 text-emerald-800",
class_curriculum_week_resource_updated:
  "bg-blue-100 text-blue-800",
class_curriculum_week_resource_removed:
  "bg-red-100 text-red-800",
  };

  return classes[action] ?? "bg-slate-100 text-slate-700";
}

function entityLabel(entityType: string, locale: AppLocale) {
  return (
    entityLabels[locale][entityType] ??
    (locale === "de" ? "Sonstiger Eintrag" : "Diğer kayıt")
  );
}
function normalizeComparableText(value: string | null | undefined) {
  return (value ?? "")
    .trim()
    .replace(/[.!?]+$/g, "")
    .replace(/\s+/g, " ")
    .toLocaleLowerCase("tr-TR");
}
function isGenericSummary(summary: string | null | undefined) {
  const normalized = normalizeComparableText(summary);
  return (
    !normalized ||
    normalized === normalizeComparableText("İşlem gerçekleştirildi.") ||
    normalized === normalizeComparableText("Vorgang durchgeführt.") ||
    normalized === normalizeComparableText("Aktion durchgeführt.")
  );
}
function fallbackAuditSummary(
  action: string,
  locale: AppLocale,
) {
  const summaries: Record<
    AppLocale,
    Record<string, string>
  > = {
    tr: {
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
    },

    de: {
      curriculum_week_resource_linked:
        "Ein zentrales Material wurde mit der Lehrplanwoche verknüpft.",
      curriculum_week_resource_updated:
        "Die Materialzuordnung der Lehrplanwoche wurde aktualisiert.",
      curriculum_week_resource_removed:
        "Ein zentrales Material wurde aus der Lehrplanwoche entfernt.",

      class_curriculum_week_resource_linked:
        "Ein klassenspezifisches Material wurde mit der Woche verknüpft.",
      class_curriculum_week_resource_updated:
        "Die klassenspezifische Materialzuordnung wurde aktualisiert.",
      class_curriculum_week_resource_removed:
        "Ein klassenspezifisches Material wurde aus der Woche entfernt.",
    },
  };

  return summaries[locale][action] ?? actionLabel(action, locale);
}
const AUDIT_PAGE_SIZE = 25;

function getAttendanceLink(log: AuditLog, locale: AppLocale) {
  const attendanceDate = log.metadata?.attendance_date;

  if (
    log.action !== "class_attendance_saved" ||
    !log.entity_id ||
    typeof attendanceDate !== "string"
  ) {
    return null;
  }

  const formattedDate = new Intl.DateTimeFormat(
    locale === "de" ? "de-DE" : "tr-TR",
    { dateStyle: "long", timeZone: "Europe/Berlin" },
  ).format(new Date(`${attendanceDate}T12:00:00Z`));

  return {
    href: `/siniflar/${log.entity_id}/yoklama?date=${attendanceDate}`,
    label:
      locale === "de"
        ? `Anwesenheit vom ${formattedDate} öffnen`
        : `${formattedDate} yoklamasını aç`,
  };
}

function normalizePageNumber(value: string | string[] | undefined) {
  const parsedValue =
    typeof value === "string" ? Number.parseInt(value, 10) : 1;

  return Number.isSafeInteger(parsedValue) && parsedValue > 0
    ? parsedValue
    : 1;
}

function buildPageHref(pageNumber: number) {
  return pageNumber > 1
    ? `/islem-gecmisi?page=${pageNumber}`
    : "/islem-gecmisi";
}

function AuditPagination({
  currentPage,
  totalPages,
  totalItems,
  locale,
}: {
  currentPage: number;
  totalPages: number;
  totalItems: number;
  locale: AppLocale;
}) {
  if (totalPages <= 1) {
    return null;
  }

  const ui = uiCopy[locale];
  const firstItem = (currentPage - 1) * AUDIT_PAGE_SIZE + 1;
  const lastItem = Math.min(currentPage * AUDIT_PAGE_SIZE, totalItems);
  const links = [
    { label: ui.firstPage, page: 1, enabled: currentPage > 1 },
    { label: ui.previousPage, page: currentPage - 1, enabled: currentPage > 1 },
    { label: ui.nextPage, page: currentPage + 1, enabled: currentPage < totalPages },
    { label: ui.lastPage, page: totalPages, enabled: currentPage < totalPages },
  ];

  return (
    <nav
      aria-label={ui.pagination}
      className="mt-6 flex flex-col gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-4 sm:flex-row sm:items-center sm:justify-between"
    >
      <div>
        <p className="text-sm font-black text-slate-700">
          {locale === "de"
            ? `Seite ${currentPage} von ${totalPages}`
            : `Sayfa ${currentPage} / ${totalPages}`}
        </p>
        <p className="mt-1 text-xs font-semibold text-slate-500">
          {locale === "de"
            ? `${firstItem}–${lastItem} von ${totalItems} Einträgen`
            : `${totalItems} kaydın ${firstItem}–${lastItem} arası`}
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        {links.map((link) =>
          link.enabled ? (
            <Link
              key={link.label}
              href={buildPageHref(link.page)}
              className="inline-flex min-h-11 items-center justify-center rounded-xl border border-[#264253]/20 bg-white px-4 py-2 text-sm font-bold text-[#264253] shadow-sm transition hover:border-[#264253]/30 hover:bg-[#edf4f7] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#264253]/20"
            >
              {link.label}
            </Link>
          ) : (
            <span
              key={link.label}
              aria-disabled="true"
              className="inline-flex min-h-11 cursor-not-allowed items-center justify-center rounded-xl border border-slate-200 bg-slate-50 px-4 py-2 text-sm font-bold text-slate-400"
            >
              {link.label}
            </span>
          ),
        )}
      </div>
    </nav>
  );
}

export default async function AuditLogPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string | string[] }>;
}) {
  await requireAnyRole("admin");

  const [localeValue, auditT] = await Promise.all([
    getLocale(),
    getTranslations("FinalI18nAudit8.auditLog"),
  ]);
  const locale: AppLocale = localeValue === "de" ? "de" : "tr";
  const ui = {
    ...uiCopy[locale],
    eyebrow: auditT("eyebrow"),
  };

  const requestedPage = normalizePageNumber((await searchParams).page);

  const { count, error: countError } = await supabaseAdmin
    .from("audit_logs")
    .select("id", { count: "exact", head: true });

  if (countError) {
    console.error("[Audit kayıt sayısı alınamadı]", countError);
  }

  const totalItems = count ?? 0;
  const totalPages = Math.max(1, Math.ceil(totalItems / AUDIT_PAGE_SIZE));
  const currentPage = Math.min(requestedPage, totalPages);
  const firstIndex = (currentPage - 1) * AUDIT_PAGE_SIZE;

  const { data, error: logsError } = await supabaseAdmin
    .from("audit_logs")
    .select(
      "id, occurred_at, actor_user_id, action, entity_type, entity_id, summary, metadata",
    )
    .order("occurred_at", { ascending: false })
    .order("id", { ascending: false })
    .range(firstIndex, firstIndex + AUDIT_PAGE_SIZE - 1);

  if (logsError) {
    console.error("[Audit kayıtları alınamadı]", logsError);
  }

  const error = countError ?? logsError;

  const logs = (data ?? []) as AuditLog[];

  const actorIds = Array.from(
    new Set(
      logs
        .map((log) => log.actor_user_id)
        .filter((id): id is string => Boolean(id)),
    ),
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
    profiles.map((profile) => [profile.id, profile]),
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
              {ui.back}
            </Link>

            <p className="mt-5 text-sm font-bold tracking-widest text-[#264253]">
              {ui.eyebrow}
            </p>

            <h1 className="mt-2 text-3xl font-bold">{ui.title}</h1>

            <p className="mt-2 max-w-3xl text-slate-500">
              {ui.description}
            </p>
          </div>

          <div className="rounded-2xl bg-[#edf4f7] px-5 py-4 text-[#264253]">
            <p className="text-xs font-bold tracking-widest">
              {ui.shown}
            </p>

            <p className="mt-1 text-3xl font-black">{totalItems}</p>
          </div>
        </header>

        {error && (
          <div className="mb-6 rounded-xl border border-red-200 bg-red-50 p-4 text-red-800">
            <p className="font-bold">{ui.loadError}</p>
            <p className="mt-1 text-sm">{ui.loadErrorDescription}</p>
          </div>
        )}

        <section className="rounded-3xl bg-white p-6 shadow-sm">
          <div className="border-b border-slate-200 pb-6">
            <p className="text-sm font-bold tracking-widest text-violet-600">
              {ui.sectionEyebrow}
            </p>

            <h2 className="mt-2 text-2xl font-bold">
              {ui.sectionTitle}
            </h2>
          </div>

          {logs.length > 0 ? (
            <div className="mt-6 space-y-4">
              {logs.map((log) => {
                const actor = log.actor_user_id
                  ? profileById.get(log.actor_user_id)
                  : null;

                const resolvedActionLabel = contextualActionLabel(
  log.action,
  log.entity_type,
  locale,
);
                const attendanceLink = getAttendanceLink(log, locale);
                const resolvedEntityLabel = entityLabel(log.entity_type, locale);
                const displaySummary = isGenericSummary(log.summary)
  ? fallbackAuditSummary(log.action, locale)
  : log.summary;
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
                              log.action,
                            )}`}
                          >
                            {resolvedActionLabel}
                          </span>

                          <span className="text-sm font-semibold text-slate-500">
                            {resolvedEntityLabel}
                          </span>
                        </div>

                        <p className="mt-4 text-lg font-bold text-slate-900">
                          {displaySummary}
                        </p>

                        {attendanceLink && (
                          <Link
                            href={attendanceLink.href}
                            className="mt-2 inline-flex min-h-10 items-center text-sm font-bold text-[#264253] underline underline-offset-4"
                          >
                            {attendanceLink.label}
                          </Link>
                        )}
                      </div>

                      <div className="rounded-xl bg-slate-50 px-4 py-3 text-sm sm:min-w-52">
                        <p className="text-xs font-bold tracking-widest text-slate-500">
                          {ui.actor}
                        </p>

                        <p className="mt-1 font-bold text-slate-800">
                          {actor?.full_name ?? ui.systemActor}
                        </p>

                        <p className="mt-2 text-slate-500">
                          {formatDateTime(log.occurred_at, locale)}
                        </p>
                      </div>
                    </div>
                  </article>
                );
              })}

              <AuditPagination
                currentPage={currentPage}
                totalPages={totalPages}
                totalItems={totalItems}
                locale={locale}
              />
            </div>
          ) : (
            <div className="mt-6 rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-10 text-center text-slate-500">
              {ui.empty}
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
