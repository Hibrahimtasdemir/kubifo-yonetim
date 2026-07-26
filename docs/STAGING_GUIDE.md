KUBIFO Yönetim — Staging Ortam Rehberi

Ortam Bilgileri

Vercel projesi: kubifo-yonetim-staging

Stable URL: https://kubifo-yonetim-staging.vercel.app

Deployment branch: develop

Supabase staging project ref: kfiycnrsugidadhvxxty

Supabase development project ref: hpnleybsjanddoavbrxc

Production project ref bu belgeye ancak production ortamı oluşturulduktan sonra eklenmelidir.

Amaç

Staging ortamı, develop branch’ine birleştirilen değişikliklerin production öncesi son kullanıcı kabul ve regresyon testleri için kullanılır.

Branch Akışı

feature/* veya fix/*
        ↓ Pull Request
develop
        ↓ otomatik deployment
Vercel Staging
        ↓ UAT / smoke
release tag

main veya production branch’i staging veritabanına bağlanmamalıdır.

Vercel Ortam Değişkenleri

Staging projesinde aşağıdaki değişkenler staging Supabase değerlerini kullanmalıdır:

NEXT_PUBLIC_SUPABASE_URL
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
SUPABASE_SECRET_KEY
KUBIFO_OWNER_EMAIL
SEPA_ENCRYPTION_KEY

Kontroller:

Development ve staging Supabase URL’leri farklı

Secret key yalnızca server tarafında

SEPA anahtarı tanımlı

Owner e-posta adresi yalnızca yetkili hesap

Değişiklik sonrası yeni deployment oluşturuldu

.env.local Git’e dahil değil

Supabase Staging Migration Akışı

Staging projesine bağlan:

npx supabase link --project-ref kfiycnrsugidadhvxxty

Migration listesini kontrol et:

npx supabase migration list

Yeni migration varsa önce dry-run:

npx supabase db push --dry-run

Yalnızca beklenen migration’lar görünüyorsa:

npx supabase db push

Tekrar doğrula:

npx supabase migration list

İşlem bittikten sonra development projesine geri bağlan:

npx supabase link --project-ref hpnleybsjanddoavbrxc

Bu son adım, sonraki geliştirmede yanlış veritabanına migration gönderilmesini önler.

Staging Test Verisi Politikası

Staging’de gerçek kişisel veya finansal veri kullanılmaz.

Önerilen kontrollü demo seti:

1 admin

1 finance

2 teacher

2 aktif sınıf

8–10 sahte öğrenci

Sahte veli isimleri ve iletişim bilgileri

Birkaç nakit ve manuel banka ödemesi

Birkaç gider

Bir haftalık yoklama

Geçerli formatlı ancak gerçek olmayan test IBAN verisi

Kurallar:

İsimler açık biçimde TEST veya DEMO içermelidir.

Gerçek telefon, e-posta, adres veya IBAN kullanılmamalıdır.

Test giderleri ve ödemeleri not alanında STAGING TEST olarak işaretlenmelidir.

Test verisi production’a taşınmamalıdır.

Staging temizliği hard delete yerine uygulamanın iş kurallarına uygun iptal/arşivleme ile yapılmalıdır.

Deployment Sonrası Smoke Test

Admin

Dashboard

Öğrenci listesi

Sınıf listesi

Genel yoklama

Ödemeler

Giderler

Kasa & Banka

Finans raporu

İşlem geçmişi

Finance

Ödeme

Gider

Kasa & Banka

Finans raporu

Admin ve yoklama URL engelleri

Teacher

Sınıflarım

Öğrenciler

Yoklama

Başka sınıfa URL engeli

Finans bilgilerinin görünmemesi

Genel

Türkçe / Almanca dil değişimi

Mobil menü

Toast bildirimleri

Çıkış sonrası korumalı URL engeli

Tarayıcı konsolunda kritik hata olmaması

Deployment Sorununda Kontrol Sırası

Vercel deployment durumu Ready mi?

Deployment doğru branch’ten mi oluştu?

Environment variable’lar doğru ortama mı atanmış?

Değişken güncellemesinden sonra redeploy yapıldı mı?

Supabase migration listesi local ile aynı mı?

SUPABASE_SECRET_KEY ve SEPA_ENCRYPTION_KEY mevcut mu?

Vercel Function loglarında hata var mı?

Supabase loglarında authorization veya query hatası var mı?

Staging Kabul Kriteri

Bir değişiklik ancak şu koşullarda kabul edilir:

Lint ve build temiz

Vercel deployment Ready

İlgili UAT senaryosu PASS

Rol ve doğrudan URL kontrolleri PASS

Finansal etkisi varsa rapor ve Excel doğrulandı

Migration varsa staging’de başarıyla uygulandı

Kritik console veya server hatası yok