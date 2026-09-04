-- KUBIFO audit-log personal-data minimization
--
-- Audit records must remain useful for accountability without becoming a
-- second copy of names, contact details, bank details or free-text notes.
--
-- This migration:
--   1. recursively removes sensitive metadata keys from existing audit rows;
--   2. replaces person-related summaries with neutral action descriptions;
--   3. keeps operational identifiers, entity IDs, timestamps, statuses,
--      counts, amounts and masked IBAN fragments where useful.
--
-- No source business records are changed.

begin;

-- The audit table is normally immutable. This controlled migration
-- temporarily disables only the immutability trigger inside the same
-- transaction. Any failure rolls the trigger state back automatically.
alter table public.audit_logs
disable trigger audit_logs_immutable;

create function public._kubifo_scrub_audit_jsonb_temp(p_value jsonb)
returns jsonb
language plpgsql
immutable
set search_path = public
as $$
declare
  result jsonb;
  entry record;
  normalized_key text;
begin
  if p_value is null then
    return null;
  end if;

  if jsonb_typeof(p_value) = 'array' then
    select coalesce(
      jsonb_agg(public._kubifo_scrub_audit_jsonb_temp(item)),
      '[]'::jsonb
    )
    into result
    from jsonb_array_elements(p_value) as items(item);

    return result;
  end if;

  if jsonb_typeof(p_value) <> 'object' then
    return p_value;
  end if;

  result := '{}'::jsonb;

  for entry in
    select key, value
    from jsonb_each(p_value)
  loop
    normalized_key := lower(
      regexp_replace(
        entry.key,
        '([a-z0-9])([A-Z])',
        '\1_\2',
        'g'
      )
    );

    if normalized_key ~ '(^|_)iban_(last4|country_code)$' then
      null;
    elsif position('iban' in normalized_key) > 0 then
      continue;
    elsif normalized_key ~ '(^|_)(name|title|note|notes|reason|description|message|email|phone|address|user_agent|endpoint|url|file_name|filename)$' then
      continue;
    elsif normalized_key = any(array[
      'first_name',
      'last_name',
      'full_name',
      'display_name',
      'student_name',
      'previous_student_name',
      'payer_name',
      'recipient_name',
      'contact_person_name',
      'account_holder',
      'email',
      'email_address',
      'phone',
      'street_address',
      'postal_code',
      'city',
      'birth_date',
      'school_name',
      'member_number',
      'joined_date',
      'note',
      'notes',
      'teacher_note',
      'review_note',
      'reviewnote',
      'reason',
      'inactive_reason',
      'previous_inactive_reason',
      'deletion_reason',
      'cancellation_reason',
      'failure_message',
      'description',
      'bic',
      'bank_name',
      'mandate_place',
      'user_agent',
      'endpoint',
      'auth',
      'url',
      'original_file_name',
      'file_name',
      'filename',
      'ip',
      'ip_address'
    ]) then
      continue;
    elsif normalized_key ~ '(^|_)(password|secret|token)($|_)' then
      continue;
    end if;

    result := result || jsonb_build_object(
      entry.key,
      public._kubifo_scrub_audit_jsonb_temp(entry.value)
    );
  end loop;

  return result;
end;
$$;

update public.audit_logs
set metadata = public._kubifo_scrub_audit_jsonb_temp(metadata);

update public.audit_logs
set summary = case action
  when 'association_member_created' then 'Üye kaydı oluşturuldu.'
  when 'association_member_deleted' then 'Üye kaydı silme veya arşivleme işlemi gerçekleştirildi.'
  when 'association_member_iban_revealed' then 'Yetkili kullanıcı üye IBAN bilgisini görüntüledi.'
  when 'association_member_sepa_replaced' then 'Üye SEPA mandatı güncellendi.'
  when 'donor_created' then 'Bağışçı kaydı oluşturuldu.'
  when 'donor_deleted' then 'Bağışçı kaydı silme veya arşivleme işlemi gerçekleştirildi.'
  when 'board_member_created' then 'Yönetim kurulu üyesi kaydı oluşturuldu.'
  when 'board_assignment_created' then 'Yönetim kurulu görevlendirmesi oluşturuldu.'
  when 'board_assignment_ended' then 'Yönetim kurulu görevlendirmesi sonlandırıldı.'
  when 'payment_created' then 'Ödeme kaydı oluşturuldu.'
  when 'payment_cancelled' then 'Ödeme kaydı iptal edildi.'
  when 'student_created' then 'Öğrenci kaydı oluşturuldu.'
  when 'student_deactivated' then 'Öğrenci kaydı pasife alındı.'
  when 'student_restored' then 'Öğrenci kaydı yeniden aktifleştirildi.'
  when 'student_registration_updated' then 'Öğrenci kayıt bilgileri güncellendi.'
  when 'student_class_updated' then 'Öğrencinin sınıf kaydı güncellendi.'
  when 'student_permanently_deleted' then 'Öğrenci kaydı kalıcı olarak silindi.'
  when 'student_archived_from_delete_check' then 'Öğrenci silme kontrolünden pasife alındı.'
  when 'student_curriculum_assessments_saved' then 'Öğrenci müfredat değerlendirmeleri kaydedildi.'
  when 'student_memorization_progress_saved' then 'Öğrenci ezber takibi güncellendi.'
  when 'student_quran_stage_progress_saved' then 'Öğrenci Elif-Bâ ve Kur’an ilerleme takibi güncellendi.'
  when 'student_quran_reading_saved' then 'Öğrenci Kur’an yüzüne okuma takibi güncellendi.'
  when 'student_tajweed_progress_saved' then 'Öğrenci Tecvid takibi güncellendi.'
  when 'teacher_created' then 'Öğretmen kaydı oluşturuldu.'
  when 'teacher_deactivated' then 'Öğretmen kaydı pasife alındı.'
  when 'teacher_restored' then 'Öğretmen kaydı yeniden aktifleştirildi.'
  when 'teacher_updated' then 'Öğretmen kaydı güncellendi.'
  when 'teacher_deleted' then 'Öğretmen kaydı silindi.'
  when 'user_created' then 'Kullanıcı hesabı oluşturuldu.'
  when 'user_updated' then 'Kullanıcı hesabı güncellendi.'
  else 'İşlem gerçekleştirildi.'
end;
drop function public._kubifo_scrub_audit_jsonb_temp(jsonb);

alter table public.audit_logs
enable trigger audit_logs_immutable;

commit;
