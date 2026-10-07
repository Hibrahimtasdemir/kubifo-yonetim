# KUBIFO Duyuru Push Operasyon Rehberi

Bu belge KUBIFO duyuru modülündeki planlı yayın ve Web Push
altyapısının operasyonel kurulumunu, doğrulamasını ve hata
ayıklama adımlarını açıklar.

## 1. Mimari

Planlı duyuru akışı:

Admin
→ Duyuruyu yayınlar
→ `announcements.publish_at`
→ Supabase Cron
→ `POST /api/cron/announcement-push`
→ `get_due_announcement_push_ids`
→ `notifyAnnouncementPublished`
→ hedef kullanıcıların aktif push abonelikleri
→ Web Push
→ browser service worker
→ işletim sistemi bildirimi

Cron her dakika çalışır.

Duyuru henüz yayın saatine ulaşmadıysa kullanıcıya görünmez ve push
gönderilmez.

Yayın saati geldiğinde cron worker duyuruyu işler.

Aynı duyurunun tekrar gönderilmesi
`push_delivery_events` tablosu ile engellenir.

---

## 2. Staging Ortamı

Vercel staging projesi:

`kubifo-yonetim-staging`

Stable staging URL:

`https://kubifo-yonetim-staging.vercel.app`

Deployment branch:

`develop`

Supabase staging project ref:

`kfiycnrsugidadhvxxty`

Cron endpoint:

`POST https://kubifo-yonetim-staging.vercel.app/api/cron/announcement-push`

Bu endpoint normal kullanıcı session authentication kullanmaz.

Endpoint kendi Bearer secret doğrulamasını yapar.

---

## 3. Vercel Secret

Gerekli environment variable:

`ANNOUNCEMENT_PUSH_CRON_SECRET`

Secret değeri Git repository'sine, dokümantasyona, loglara veya ekran
görüntülerine yazılmamalıdır.

Staging Vercel projesinde `develop`, staging projesinin Production
Branch'i olarak çalıştığı için secret staging Vercel projesinin
Production environment scope'unda bulunmalıdır.

Secret değiştirildiğinde ilgili deployment yeniden oluşturulmalıdır.

---

## 4. Supabase Vault

Supabase Vault secret adı:

`announcement_push_cron_secret`

Vault içindeki değer Vercel'deki
`ANNOUNCEMENT_PUSH_CRON_SECRET` ile aynı olmalıdır.

Secret değeri SQL migration içine yazılmamalıdır.

Vault'tan runtime sırasında şu şekilde okunur:

```sql
select decrypted_secret
from vault.decrypted_secrets
where name = 'announcement_push_cron_secret';