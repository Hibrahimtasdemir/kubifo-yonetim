# Resend e-posta gönderimi

KUBIFO e-posta kampanyaları sunucu tarafında Resend HTTP API üzerinden gönderilir. Özellik varsayılan olarak kapalıdır ve hiçbir secret istemciye aktarılmaz.

## Güvenli etkinleştirme sırası

1. Resend üzerinde `kubifo.de` alan adını doğrulayın.
2. Vercel Preview ortamında aşağıdaki değerleri tanımlayın:
   - `EMAIL_COMMUNICATION_MODULE_ENABLED=true`
   - `EMAIL_DELIVERY_MODE=test`
   - `RESEND_API_KEY=<secret>`
   - `EMAIL_FROM_NAME=KUBIFO`
   - `EMAIL_FROM_EMAIL=info@kubifo.de`
   - `EMAIL_REPLY_TO=info@kubifo.de`
   - `EMAIL_TEST_RECIPIENTS=<virgülle ayrılmış kontrollü adresler>`
   - `EMAIL_PRODUCTION_DOMAIN_VERIFIED=false`
3. Preview ortamında yalnızca allowlist adresleriyle test kampanyası gönderin.
4. Resend olay kaydı ve uygulamadaki kampanya sayaçlarını karşılaştırın.
5. Production için alan adı doğrulamasını tekrar kontrol edin ve yalnızca Production ortamında:
   - `EMAIL_DELIVERY_MODE=production`
   - `EMAIL_PRODUCTION_DOMAIN_VERIFIED=true`
6. İlk gerçek gönderimi küçük bir alıcı grubuyla smoke test olarak yapın.

## Güvenlik davranışı

- `disabled` modunda sağlayıcı çağrısı yapılmaz.
- `test` modunda allowlist dışındaki alıcılar gönderilmeden `skipped` olarak işaretlenir.
- `production` modu, alan adı doğrulama bayrağı olmadan gönderime izin vermez.
- Her alıcı için kampanya ve alıcı kimliğinden türetilen sabit bir Resend idempotency anahtarı kullanılır.
- E-posta adresleri ve mesaj içerikleri uygulama loglarına veya audit metadata alanına yazılmaz.
- Aynı kampanyanın eş zamanlı iki kez başlatılması kampanya durum kilidiyle engellenir.
- Bir seferde işlenecek alıcı sayısı `EMAIL_MAX_RECIPIENTS_PER_CAMPAIGN` ile sınırlandırılır (varsayılan 50, en fazla 200).

## Operasyon notları

Gönderim sırasında süreç yarıda kesilirse kampanya `sending` durumunda kalabilir. Bu durumda yeni bir gönderim başlatmadan önce Resend kayıtları ve alıcı durumları kontrol edilmelidir. Provider message ID değerleri alıcı kayıtlarında saklanır; kişisel içerik hata loglarına yazılmaz.
