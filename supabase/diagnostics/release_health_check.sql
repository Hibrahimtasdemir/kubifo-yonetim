-- KUBIFO APP
-- Release v0.1.0 - Veritabanı Sağlık ve Veri Bütünlüğü Kontrolü
--
-- AMAÇ:
-- - Bu dosya SADECE OKUMA yapar.
-- - Hiçbir veriyi eklemez, değiştirmez veya silmez.
-- - Supabase SQL Editor içinde tek parça olarak çalıştırılabilir.
--
-- SONUÇ:
-- PASS    = Sorun bulunmadı
-- WARNING = İncelenmesi önerilen veri bulundu
-- FAIL    = Release öncesi düzeltilmesi gereken sorun bulundu
-- SKIPPED = İlgili tablo henüz mevcut değil

drop table if exists pg_temp.release_health_results;

create temporary table pg_temp.release_health_results (
  sort_order integer not null,
  severity text not null,
  check_code text not null,
  area text not null,
  status text not null,
  issue_count bigint not null default 0,
  description text not null
);

-- ---------------------------------------------------------------------------
-- 1. PROGRAM VE ÜCRET TARİFESİ
-- ---------------------------------------------------------------------------

insert into pg_temp.release_health_results
select
  10,
  'critical',
  'PROGRAM_ACTIVE_COUNT',
  'Eğitim programı',
  case when count(*) = 1 then 'PASS' else 'FAIL' end,
  count(*),
  case
    when count(*) = 1
      then 'Tam olarak bir aktif eğitim programı var.'
    when count(*) = 0
      then 'Aktif eğitim programı bulunmuyor.'
    else 'Birden fazla aktif eğitim programı bulunuyor.'
  end
from public.courses
where is_active = true;

do $$
begin
  if to_regclass('public.education_fee_plans') is null then
    insert into pg_temp.release_health_results
    values (
      20,
      'critical',
      'FEE_PLAN_ACTIVE_COUNT',
      'Ücret tarifesi',
      'SKIPPED',
      0,
      'education_fee_plans tablosu bulunamadı.'
    );

    insert into pg_temp.release_health_results
    values (
      21,
      'critical',
      'FEE_PLAN_INVALID_VALUES',
      'Ücret tarifesi',
      'SKIPPED',
      0,
      'education_fee_plans tablosu bulunamadı.'
    );
  else
    execute $query$
      insert into pg_temp.release_health_results
      select
        20,
        'critical',
        'FEE_PLAN_ACTIVE_COUNT',
        'Ücret tarifesi',
        case when count(*) = 1 then 'PASS' else 'FAIL' end,
        count(*),
        case
          when count(*) = 1
            then 'Tam olarak bir aktif ücret tarifesi var.'
          when count(*) = 0
            then 'Aktif ücret tarifesi bulunmuyor.'
          else 'Birden fazla aktif ücret tarifesi bulunuyor.'
        end
      from public.education_fee_plans
      where is_active = true
    $query$;

    execute $query$
      insert into pg_temp.release_health_results
      select
        21,
        'critical',
        'FEE_PLAN_INVALID_VALUES',
        'Ücret tarifesi',
        case when count(*) = 0 then 'PASS' else 'FAIL' end,
        count(*),
        case
          when count(*) = 0
            then 'Ücret tarifelerinde geçersiz değer bulunmadı.'
          else 'Negatif ücret, geçersiz tahsilat günü veya ters tarih aralığı bulunan tarife var.'
        end
      from public.education_fee_plans
      where monthly_fee < 0
         or registration_fee < 0
         or annual_material_fee < 0
         or collection_day not between 1 and 28
         or valid_from > valid_until
         or academic_year !~ '^[0-9]{4}/[0-9]{4}$'
    $query$;
  end if;
end
$$;

-- ---------------------------------------------------------------------------
-- 2. ÖĞRENCİ VE EĞİTİM KAYDI
-- ---------------------------------------------------------------------------

insert into pg_temp.release_health_results
select
  30,
  'critical',
  'ENROLLMENT_MULTIPLE_ACTIVE',
  'Öğrenci eğitim kaydı',
  case when count(*) = 0 then 'PASS' else 'FAIL' end,
  count(*),
  case
    when count(*) = 0
      then 'Hiçbir öğrencide birden fazla aktif eğitim kaydı yok.'
    else 'Bir veya daha fazla öğrencide birden fazla aktif eğitim kaydı var.'
  end
from (
  select student_id
  from public.enrollments
  where is_active = true
  group by student_id
  having count(*) > 1
) duplicated;

insert into pg_temp.release_health_results
select
  31,
  'critical',
  'ENROLLMENT_ORPHAN_STUDENT',
  'Öğrenci eğitim kaydı',
  case when count(*) = 0 then 'PASS' else 'FAIL' end,
  count(*),
  case
    when count(*) = 0
      then 'Öğrencisi bulunmayan eğitim kaydı yok.'
    else 'Öğrencisi bulunmayan eğitim kayıtları var.'
  end
from public.enrollments e
left join public.students s on s.id = e.student_id
where s.id is null;

insert into pg_temp.release_health_results
select
  32,
  'critical',
  'ENROLLMENT_INVALID_FEE',
  'Öğrenci eğitim kaydı',
  case when count(*) = 0 then 'PASS' else 'FAIL' end,
  count(*),
  case
    when count(*) = 0
      then 'Negatif veya geçersiz aylık ücret bulunmadı.'
    else 'Negatif ya da boş aylık ücret içeren eğitim kaydı var.'
  end
from public.enrollments
where monthly_fee is null
   or monthly_fee < 0;

insert into pg_temp.release_health_results
select
  33,
  'warning',
  'INACTIVE_STUDENT_ACTIVE_ENROLLMENT',
  'Öğrenci yaşam döngüsü',
  case when count(*) = 0 then 'PASS' else 'WARNING' end,
  count(*),
  case
    when count(*) = 0
      then 'Pasif öğrencilerde aktif eğitim kaydı bulunmuyor.'
    else 'Pasif durumda olmasına rağmen aktif eğitim kaydı bulunan öğrenci var.'
  end
from public.students s
join public.enrollments e
  on e.student_id = s.id
 and e.is_active = true
where s.is_active = false;

-- ---------------------------------------------------------------------------
-- 3. VELİ VE KAYIT DETAYLARI
-- ---------------------------------------------------------------------------

insert into pg_temp.release_health_results
select
  40,
  'critical',
  'GUARDIAN_MULTIPLE_PRIMARY',
  'Veli bağlantısı',
  case when count(*) = 0 then 'PASS' else 'FAIL' end,
  count(*),
  case
    when count(*) = 0
      then 'Hiçbir öğrencide birden fazla birincil veli yok.'
    else 'Bir veya daha fazla öğrencide birden fazla birincil veli var.'
  end
from (
  select student_id
  from public.student_guardians
  where is_primary = true
  group by student_id
  having count(*) > 1
) duplicated;

insert into pg_temp.release_health_results
select
  41,
  'warning',
  'STUDENT_WITHOUT_PRIMARY_GUARDIAN',
  'Veli bağlantısı',
  case when count(*) = 0 then 'PASS' else 'WARNING' end,
  count(*),
  case
    when count(*) = 0
      then 'Tüm öğrencilerin birincil veli bağlantısı var.'
    else 'Birincil veli bağlantısı bulunmayan öğrenci var.'
  end
from public.students s
where not exists (
  select 1
  from public.student_guardians sg
  where sg.student_id = s.id
    and sg.is_primary = true
);

insert into pg_temp.release_health_results
select
  42,
  'critical',
  'GUARDIAN_LINK_ORPHAN',
  'Veli bağlantısı',
  case when count(*) = 0 then 'PASS' else 'FAIL' end,
  count(*),
  case
    when count(*) = 0
      then 'Sahipsiz öğrenci-veli bağlantısı yok.'
    else 'Öğrencisi veya velisi bulunmayan bağlantılar var.'
  end
from public.student_guardians sg
left join public.students s on s.id = sg.student_id
left join public.guardians g on g.id = sg.guardian_id
where s.id is null
   or g.id is null;

insert into pg_temp.release_health_results
select
  43,
  'critical',
  'REGISTRATION_DETAILS_DUPLICATE',
  'Kayıt detayları',
  case when count(*) = 0 then 'PASS' else 'FAIL' end,
  count(*),
  case
    when count(*) = 0
      then 'Öğrenci başına tek kayıt detayı bulunuyor.'
    else 'Aynı öğrenci için birden fazla kayıt detayı var.'
  end
from (
  select student_id
  from public.student_registration_details
  group by student_id
  having count(*) > 1
) duplicated;

insert into pg_temp.release_health_results
select
  44,
  'critical',
  'REGISTRATION_DETAILS_ORPHAN',
  'Kayıt detayları',
  case when count(*) = 0 then 'PASS' else 'FAIL' end,
  count(*),
  case
    when count(*) = 0
      then 'Öğrencisi bulunmayan kayıt detayı yok.'
    else 'Öğrencisi bulunmayan kayıt detayları var.'
  end
from public.student_registration_details rd
left join public.students s on s.id = rd.student_id
where s.id is null;

-- ---------------------------------------------------------------------------
-- 4. SEPA VE IBAN GÜVENLİĞİ
-- ---------------------------------------------------------------------------

do $$
begin
  if to_regclass('public.student_sepa_mandates') is null then
    insert into pg_temp.release_health_results
    values
      (
        50,
        'critical',
        'SEPA_MULTIPLE_ACTIVE',
        'SEPA',
        'SKIPPED',
        0,
        'student_sepa_mandates tablosu bulunamadı.'
      ),
      (
        51,
        'critical',
        'SEPA_SENSITIVE_DATA_INVALID',
        'SEPA',
        'SKIPPED',
        0,
        'student_sepa_mandates tablosu bulunamadı.'
      ),
      (
        52,
        'critical',
        'SEPA_ORPHAN_STUDENT',
        'SEPA',
        'SKIPPED',
        0,
        'student_sepa_mandates tablosu bulunamadı.'
      ),
      (
        53,
        'warning',
        'INACTIVE_STUDENT_ACTIVE_SEPA',
        'SEPA',
        'SKIPPED',
        0,
        'student_sepa_mandates tablosu bulunamadı.'
      );
  else
    execute $query$
      insert into pg_temp.release_health_results
      select
        50,
        'critical',
        'SEPA_MULTIPLE_ACTIVE',
        'SEPA',
        case when count(*) = 0 then 'PASS' else 'FAIL' end,
        count(*),
        case
          when count(*) = 0
            then 'Hiçbir öğrencide birden fazla aktif SEPA mandatı yok.'
          else 'Bir veya daha fazla öğrencide birden fazla aktif SEPA mandatı var.'
        end
      from (
        select student_id
        from public.student_sepa_mandates
        where is_active = true
        group by student_id
        having count(*) > 1
      ) duplicated
    $query$;

    execute $query$
      insert into pg_temp.release_health_results
      select
        51,
        'critical',
        'SEPA_SENSITIVE_DATA_INVALID',
        'SEPA',
        case when count(*) = 0 then 'PASS' else 'FAIL' end,
        count(*),
        case
          when count(*) = 0
            then 'Şifreli IBAN alanlarında açık veya biçimsiz veri bulunmadı.'
          else 'Şifreli IBAN, hash, ülke kodu veya son dört karakter alanında geçersiz veri var.'
        end
      from public.student_sepa_mandates
      where iban_encrypted is null
         or trim(iban_encrypted) = ''
         or iban_encrypted ~ '^[A-Z]{2}[0-9]{2}[A-Z0-9 ]{11,34}$'
         or iban_encrypted not like 'v1.%'
         or iban_hash !~ '^[a-f0-9]{64}$'
         or iban_country_code !~ '^[A-Z]{2}$'
         or iban_last4 !~ '^[0-9A-Z]{4}$'
    $query$;

    execute $query$
      insert into pg_temp.release_health_results
      select
        52,
        'critical',
        'SEPA_ORPHAN_STUDENT',
        'SEPA',
        case when count(*) = 0 then 'PASS' else 'FAIL' end,
        count(*),
        case
          when count(*) = 0
            then 'Öğrencisi bulunmayan SEPA mandatı yok.'
          else 'Öğrencisi bulunmayan SEPA mandatı var.'
        end
      from public.student_sepa_mandates sm
      left join public.students s on s.id = sm.student_id
      where s.id is null
    $query$;

    execute $query$
      insert into pg_temp.release_health_results
      select
        53,
        'warning',
        'INACTIVE_STUDENT_ACTIVE_SEPA',
        'SEPA',
        case when count(*) = 0 then 'PASS' else 'WARNING' end,
        count(*),
        case
          when count(*) = 0
            then 'Pasif öğrencilerde aktif SEPA mandatı bulunmuyor.'
          else 'Pasif öğrencide aktif SEPA mandatı bulunuyor. Bunun operasyonel olarak istenip istenmediğini kontrol edin.'
        end
      from public.student_sepa_mandates sm
      join public.students s on s.id = sm.student_id
      where sm.is_active = true
        and s.is_active = false
    $query$;
  end if;
end
$$;

-- ---------------------------------------------------------------------------
-- 5. ÖDEMELER
-- ---------------------------------------------------------------------------

insert into pg_temp.release_health_results
select
  60,
  'critical',
  'PAYMENT_NON_POSITIVE_AMOUNT',
  'Ödemeler',
  case when count(*) = 0 then 'PASS' else 'FAIL' end,
  count(*),
  case
    when count(*) = 0
      then 'Sıfır veya negatif ödeme tutarı yok.'
    else 'Sıfır, negatif veya boş ödeme tutarı bulunan kayıt var.'
  end
from public.payments
where amount is null
   or amount <= 0;

insert into pg_temp.release_health_results
select
  61,
  'critical',
  'PAYMENT_INVALID_STATUS',
  'Ödemeler',
  case when count(*) = 0 then 'PASS' else 'FAIL' end,
  count(*),
  case
    when count(*) = 0
      then 'Geçersiz ödeme durumu yok.'
    else 'posted/cancelled dışında ödeme durumu bulunan kayıt var.'
  end
from public.payments
where status is null
   or status not in ('posted', 'cancelled');

insert into pg_temp.release_health_results
select
  62,
  'critical',
  'PAYMENT_CANCEL_DATA_MISSING',
  'Ödemeler',
  case when count(*) = 0 then 'PASS' else 'FAIL' end,
  count(*),
  case
    when count(*) = 0
      then 'İptal edilmiş ödemelerin tarih ve neden bilgileri tam.'
    else 'İptal edilmiş olmasına rağmen iptal tarihi veya nedeni eksik ödeme var.'
  end
from public.payments
where status = 'cancelled'
  and (
    cancelled_at is null
    or cancellation_reason is null
    or trim(cancellation_reason) = ''
  );

insert into pg_temp.release_health_results
select
  63,
  'warning',
  'PAYMENT_POSTED_HAS_CANCEL_DATA',
  'Ödemeler',
  case when count(*) = 0 then 'PASS' else 'WARNING' end,
  count(*),
  case
    when count(*) = 0
      then 'Geçerli ödemelerde gereksiz iptal bilgisi yok.'
    else 'posted durumunda olmasına rağmen iptal bilgisi taşıyan ödeme var.'
  end
from public.payments
where status = 'posted'
  and (
    cancelled_at is not null
    or nullif(trim(cancellation_reason), '') is not null
  );

insert into pg_temp.release_health_results
select
  64,
  'critical',
  'PAYMENT_ORPHAN_STUDENT',
  'Ödemeler',
  case when count(*) = 0 then 'PASS' else 'FAIL' end,
  count(*),
  case
    when count(*) = 0
      then 'Öğrenciye bağlı ödemelerde sahipsiz kayıt yok.'
    else 'student_id içerdiği halde öğrencisi bulunmayan ödeme var.'
  end
from public.payments p
left join public.students s on s.id = p.student_id
where p.student_id is not null
  and s.id is null;

-- ---------------------------------------------------------------------------
-- 6. GİDERLER VE KASA/BANKA
-- ---------------------------------------------------------------------------

insert into pg_temp.release_health_results
select
  70,
  'critical',
  'EXPENSE_NON_POSITIVE_AMOUNT',
  'Giderler',
  case when count(*) = 0 then 'PASS' else 'FAIL' end,
  count(*),
  case
    when count(*) = 0
      then 'Sıfır veya negatif gider tutarı yok.'
    else 'Sıfır, negatif veya boş gider tutarı bulunan kayıt var.'
  end
from public.expenses
where amount is null
   or amount <= 0;

insert into pg_temp.release_health_results
select
  71,
  'critical',
  'EXPENSE_INVALID_STATUS',
  'Giderler',
  case when count(*) = 0 then 'PASS' else 'FAIL' end,
  count(*),
  case
    when count(*) = 0
      then 'Geçersiz gider durumu yok.'
    else 'posted/cancelled dışında gider durumu bulunan kayıt var.'
  end
from public.expenses
where status is null
   or status not in ('posted', 'cancelled');

insert into pg_temp.release_health_results
select
  72,
  'critical',
  'EXPENSE_CANCEL_DATA_MISSING',
  'Giderler',
  case when count(*) = 0 then 'PASS' else 'FAIL' end,
  count(*),
  case
    when count(*) = 0
      then 'İptal edilmiş giderlerin tarih ve neden bilgileri tam.'
    else 'İptal edilmiş olmasına rağmen iptal tarihi veya nedeni eksik gider var.'
  end
from public.expenses
where status = 'cancelled'
  and (
    cancelled_at is null
    or cancellation_reason is null
    or trim(cancellation_reason) = ''
  );

insert into pg_temp.release_health_results
select
  73,
  'critical',
  'OPENING_BALANCE_DUPLICATE',
  'Kasa/Banka',
  case when count(*) = 0 then 'PASS' else 'FAIL' end,
  count(*),
  case
    when count(*) = 0
      then 'Aynı hesap ve tarih için mükerrer başlangıç bakiyesi yok.'
    else 'Aynı hesap ve tarih için birden fazla başlangıç bakiyesi var.'
  end
from (
  select account_id, balance_date
  from public.finance_opening_balances
  group by account_id, balance_date
  having count(*) > 1
) duplicated;

insert into pg_temp.release_health_results
select
  74,
  'critical',
  'CASH_OPENING_BALANCE_NEGATIVE',
  'Kasa/Banka',
  case when count(*) = 0 then 'PASS' else 'FAIL' end,
  count(*),
  case
    when count(*) = 0
      then 'Nakit kasa başlangıç bakiyesinde negatif tutar yok.'
    else 'Nakit kasa hesabında negatif başlangıç bakiyesi var.'
  end
from public.finance_opening_balances ob
join public.finance_accounts fa on fa.id = ob.account_id
where fa.code = 'cash'
  and ob.amount < 0;

-- ---------------------------------------------------------------------------
-- 7. AUDIT LOG HASSAS VERİ TARAMASI
-- ---------------------------------------------------------------------------

insert into pg_temp.release_health_results
select
  80,
  'critical',
  'AUDIT_SENSITIVE_DATA',
  'Audit log',
  case when count(*) = 0 then 'PASS' else 'FAIL' end,
  count(*),
  case
    when count(*) = 0
      then 'Audit log içinde anahtar veya açık IBAN örüntüsü bulunmadı.'
    else 'Audit log içinde hassas anahtar adı veya açık IBAN olabilecek veri bulundu.'
  end
from public.audit_logs
where coalesce(summary, '') ~* 'SEPA_ENCRYPTION_KEY|SUPABASE_SERVICE_ROLE_KEY|SERVICE_ROLE_KEY'
   or coalesce(metadata::text, '') ~* 'SEPA_ENCRYPTION_KEY|SUPABASE_SERVICE_ROLE_KEY|SERVICE_ROLE_KEY'
   or coalesce(summary, '') ~* '\m[A-Z]{2}[0-9]{2}[A-Z0-9 ]{11,30}\M'
   or coalesce(metadata::text, '') ~* '\m[A-Z]{2}[0-9]{2}[A-Z0-9 ]{11,30}\M';

-- ---------------------------------------------------------------------------
-- 8. GENEL SONUÇ
-- ---------------------------------------------------------------------------

with overall as (
  select
    case
      when count(*) filter (where status = 'FAIL') > 0 then 'FAIL'
      when count(*) filter (where status = 'WARNING') > 0 then 'WARNING'
      when count(*) filter (where status = 'SKIPPED') > 0 then 'WARNING'
      else 'PASS'
    end as status,
    coalesce(
      sum(issue_count) filter (where status in ('FAIL', 'WARNING')),
      0
    )::bigint as issue_count,
    count(*) filter (where status = 'FAIL')::bigint as failed_checks,
    count(*) filter (where status = 'WARNING')::bigint as warning_checks,
    count(*) filter (where status = 'SKIPPED')::bigint as skipped_checks
  from pg_temp.release_health_results
)
select
  0 as sort_order,
  'release' as severity,
  'OVERALL_RELEASE_HEALTH' as check_code,
  'Genel durum' as area,
  status,
  issue_count,
  format(
    'Başarısız kontrol: %s · Uyarı: %s · Atlanan kontrol: %s',
    failed_checks,
    warning_checks,
    skipped_checks
  ) as description
from overall

union all

select
  sort_order,
  severity,
  check_code,
  area,
  status,
  issue_count,
  description
from pg_temp.release_health_results

order by
  sort_order,
  check_code;
